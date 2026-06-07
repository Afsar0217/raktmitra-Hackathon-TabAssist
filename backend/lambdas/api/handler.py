"""
raktmitra-api — single lightweight Lambda for the refined MVP.
Routes: stats, donors, requests, score (info only), chat (Bedrock Haiku).
No SageMaker endpoint. Reads/writes DynamoDB only.
"""
import json
import logging
import os
import re
import secrets
import uuid
from datetime import datetime
from decimal import Decimal

import time

import boto3
from boto3.dynamodb.conditions import Key

from outreach import (
    handle_agent_sms,
    is_sms_intent,
    preview_outreach,
    send_onboarding_sms,
    send_outreach,
)
from impact import generate_donor_impact
from patients import (
    is_donor_record,
    list_patients,
    patient_rows_for_agent_table,
    summarize_patients,
)

logger = logging.getLogger()
logger.setLevel(logging.INFO)

REGION = "us-east-1"
DONORS_TABLE = os.environ.get("DONORS_TABLE", "raktmitra-donors")
REQUESTS_TABLE = os.environ.get("REQUESTS_TABLE", "raktmitra-requests")
# Inference profile required (direct model ID returns ValidationException on hackathon accounts)
BEDROCK_MODEL = os.environ.get(
    "BEDROCK_MODEL_ID", "us.anthropic.claude-haiku-4-5-20251001-v1:0"
)

INVALID_BLOOD_GROUPS = {"", "do not know", "unknown", "n/a", "na"}

VALID_BLOOD_GROUPS = [
    "O Positive",
    "A Positive",
    "B Positive",
    "AB Positive",
    "O Negative",
    "A Negative",
    "B Negative",
    "AB Negative",
]
VALID_ROLES = ["Emergency Donor", "Bridge Donor", "Guest", "Volunteer"]
VALID_DONOR_TYPES = ["Guest", "Regular Donor", "One Time Donor"]

CORS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
}

dynamodb = boto3.resource("dynamodb", region_name=REGION)
donors_table = dynamodb.Table(DONORS_TABLE)
requests_table = dynamodb.Table(REQUESTS_TABLE)

# Short-lived cache — avoids repeated full scans within the same warm Lambda instance
_donor_cache: dict = {"items": None, "expires_at": 0.0}
_patient_cache: dict = {"payload": None, "expires_at": 0.0, "key": ""}
_overview_cache: dict = {"payload": None, "expires_at": 0.0, "limit": 0}
CACHE_TTL_SECONDS = 120
PATIENTS_CACHE_TTL_SECONDS = 180
OVERVIEW_CACHE_TTL_SECONDS = 180
MATCH_DONOR_LIMIT = 10

MODEL_BUCKET = os.environ.get("MODEL_BUCKET", "raktmitra-data")
MODEL_METRICS_KEY = os.environ.get(
    "MODEL_METRICS_KEY", "models/xgboost-churn/training_metrics.json"
)
_metrics_cache: dict = {"data": None, "expires_at": 0.0}
METRICS_CACHE_TTL_SECONDS = 300


def _json_default(obj):
    if isinstance(obj, Decimal):
        return float(obj) if obj % 1 else int(obj)
    return str(obj)


def response(status: int, body: dict) -> dict:
    return {
        "statusCode": status,
        "headers": {**CORS, "Content-Type": "application/json"},
        "body": json.dumps(body, default=_json_default),
    }


def _parse_event(event: dict) -> tuple[str, str, dict]:
    method = (
        event.get("requestContext", {}).get("http", {}).get("method")
        or event.get("httpMethod", "GET")
    )
    path = event.get("rawPath") or event.get("path", "/")
    # HTTP API stage prefix (e.g. /prod/stats → /stats)
    for stage in ("prod", "dev", "v1"):
        prefix = f"/{stage}"
        if path == prefix:
            path = "/"
            break
        if path.startswith(prefix + "/"):
            path = path[len(prefix):]
            break
    body = {}
    if event.get("body"):
        body = json.loads(event["body"])
    return method.upper(), path, body


def has_valid_blood_group(donor: dict) -> bool:
    bg = str(donor.get("blood_group", "") or "").strip()
    if not bg:
        return False
    return bg.lower() not in INVALID_BLOOD_GROUPS


def scan_all_donors() -> list[dict]:
    items = []
    kwargs = {}
    while True:
        resp = donors_table.scan(**kwargs)
        items.extend(resp.get("Items", []))
        key = resp.get("LastEvaluatedKey")
        if not key:
            break
        kwargs["ExclusiveStartKey"] = key
    return items


def _query_index(index_name: str, key_name: str, key_value: str) -> list[dict]:
    items = []
    kwargs = {
        "IndexName": index_name,
        "KeyConditionExpression": Key(key_name).eq(key_value),
    }
    while True:
        resp = donors_table.query(**kwargs)
        items.extend(resp.get("Items", []))
        key = resp.get("LastEvaluatedKey")
        if not key:
            break
        kwargs["ExclusiveStartKey"] = key
    return items


def invalidate_donor_cache() -> None:
    _donor_cache["items"] = None
    _donor_cache["expires_at"] = 0.0


def invalidate_patient_cache() -> None:
    _patient_cache["payload"] = None
    _patient_cache["expires_at"] = 0.0
    _patient_cache["key"] = ""


def invalidate_overview_cache() -> None:
    _overview_cache["payload"] = None
    _overview_cache["expires_at"] = 0.0
    _overview_cache["limit"] = 0


def get_cached_overview(high_risk_limit: int = 10) -> dict:
    """Dashboard bundle — reuses donor + patient caches; no full table scan."""
    now = time.time()
    if (
        _overview_cache["payload"] is not None
        and _overview_cache["limit"] == high_risk_limit
        and now < _overview_cache["expires_at"]
    ):
        return _overview_cache["payload"]

    donors = get_cached_display_donors()
    high_risk = sorted(
        [d for d in donors if d.get("risk_label") == "HIGH"],
        key=lambda d: float(d.get("risk_score", 0) or 0),
        reverse=True,
    )[:high_risk_limit]
    bridge_summary = get_cached_patients(30, at_risk_only=False)["summary"]

    payload = {
        "stats": compute_stats(donors),
        "bloodGroups": blood_group_distribution(donors),
        "riskDistribution": risk_distribution(donors),
        "highRiskDonors": high_risk,
        "bridgeSummary": bridge_summary,
    }
    _overview_cache["payload"] = payload
    _overview_cache["limit"] = high_risk_limit
    _overview_cache["expires_at"] = now + OVERVIEW_CACHE_TTL_SECONDS
    return payload


def fetch_coordination_records() -> list[dict]:
    """
    Load only Patient + Bridge Donor rows (via role-index).
    Falls back to a filtered scan while the GSI is being created.
    """
    try:
        patients = _query_index("role-index", "role", "Patient")
        bridges = _query_index("role-index", "role", "Bridge Donor")
        return patients + bridges
    except Exception as exc:
        logger.warning("role-index query failed, using filtered scan: %s", exc)
        items = []
        kwargs = {
            "FilterExpression": "#r = :patient OR #r = :bridge",
            "ExpressionAttributeNames": {"#r": "role"},
            "ExpressionAttributeValues": {
                ":patient": "Patient",
                ":bridge": "Bridge Donor",
            },
        }
        while True:
            resp = donors_table.scan(**kwargs)
            items.extend(resp.get("Items", []))
            key = resp.get("LastEvaluatedKey")
            if not key:
                break
            kwargs["ExclusiveStartKey"] = key
        return items


def get_cached_patients(days_window: int, at_risk_only: bool) -> dict:
    cache_key = f"{days_window}:{at_risk_only}"
    now = time.time()
    if (
        _patient_cache["payload"] is not None
        and _patient_cache["key"] == cache_key
        and now < _patient_cache["expires_at"]
    ):
        return _patient_cache["payload"]
    records = fetch_coordination_records()
    payload = list_patients(records, days_window=days_window, at_risk_only=at_risk_only, lite=True)
    _patient_cache["payload"] = payload
    _patient_cache["key"] = cache_key
    _patient_cache["expires_at"] = now + PATIENTS_CACHE_TTL_SECONDS
    return payload


def get_cached_display_donors() -> list[dict]:
    """Full donor pool with known blood group — cached for CACHE_TTL_SECONDS."""
    now = time.time()
    if _donor_cache["items"] is not None and now < _donor_cache["expires_at"]:
        return _donor_cache["items"]
    donors = [
        d for d in scan_all_donors() if has_valid_blood_group(d) and is_donor_record(d)
    ]
    _donor_cache["items"] = donors
    _donor_cache["expires_at"] = now + CACHE_TTL_SECONDS
    return donors


def display_donors(donors: list | None = None) -> list[dict]:
    """Donors shown in UI — known blood group, never patients."""
    if donors is not None:
        return [d for d in donors if has_valid_blood_group(d) and is_donor_record(d)]
    return get_cached_display_donors()


def fetch_donors_for_list(params: dict) -> list[dict]:
    """Use GSIs when possible; fall back to cached full scan."""
    blood_group = params.get("blood_group")
    risk_label = params.get("risk_label")

    if blood_group:
        pool = [
            d
            for d in _query_index("blood-group-index", "blood_group", blood_group)
            if has_valid_blood_group(d) and is_donor_record(d)
        ]
    elif risk_label:
        pool = [
            d
            for d in _query_index("risk-label-index", "risk_label", risk_label)
            if has_valid_blood_group(d) and is_donor_record(d)
        ]
    else:
        pool = get_cached_display_donors()

    return filter_donors(pool, params)


def paginate_donors(donors: list, params: dict) -> dict:
    limit = min(max(int(params.get("limit", 50)), 1), 200)
    offset = max(int(params.get("offset", 0)), 0)
    page = donors[offset : offset + limit]
    return {"donors": page, "total": len(donors), "limit": limit, "offset": offset}


def filter_donors(donors: list, params: dict) -> list:
    result = donors
    if params.get("blood_group"):
        result = [d for d in result if d.get("blood_group") == params["blood_group"]]
    if params.get("risk_label"):
        result = [d for d in result if d.get("risk_label") == params["risk_label"]]
    if params.get("eligibility_status"):
        result = [d for d in result if d.get("eligibility_status") == params["eligibility_status"]]
    if params.get("active_status"):
        result = [
            d for d in result if d.get("user_donation_active_status") == params["active_status"]
        ]
    return result


def ranking_reason(donor: dict) -> str:
    parts = []
    score = float(donor.get("risk_score", 0) or 0)
    parts.append(f"Risk {int(score * 100)}/100")
    ratio = float(donor.get("calls_to_donations_ratio", 0) or 0)
    if ratio >= 5:
        parts.append(
            f"{donor.get('total_calls', 0)} calls, only {donor.get('donations_till_date', 0)} donations"
        )
    if donor.get("user_donation_active_status") == "Inactive":
        parts.append(
            f"Inactive: {donor.get('inactive_trigger_comment') or 'marked inactive'}"
        )
    if donor.get("last_donation_date"):
        parts.append(f"last donated {donor['last_donation_date']}")
    else:
        parts.append("no donation on record")
    return " · ".join(parts)


def match_donors(blood_type: str, donors: list | None = None, limit: int = MATCH_DONOR_LIMIT) -> list:
    if donors is not None:
        pool = display_donors(donors)
        matched = [
            d
            for d in pool
            if d.get("blood_group") == blood_type
            and d.get("eligibility_status") == "eligible"
            and is_donor_record(d)
        ]
    else:
        pool = [
            d
            for d in _query_index("blood-group-index", "blood_group", blood_type)
            if has_valid_blood_group(d) and is_donor_record(d)
        ]
        matched = [
            d
            for d in pool
            if d.get("eligibility_status") == "eligible"
            and is_donor_record(d)
        ]
    matched.sort(key=lambda d: float(d.get("risk_score", 0) or 0), reverse=True)
    out = []
    for i, d in enumerate(matched[:limit]):
        row = dict(d)
        row["rank"] = i + 1
        row["ranking_reason"] = ranking_reason(d)
        out.append(row)
    return out


def get_training_metrics() -> dict:
    """Load validation metrics written by train_local.py (cached per warm instance)."""
    now = time.time()
    if _metrics_cache["data"] is not None and now < _metrics_cache["expires_at"]:
        return _metrics_cache["data"]
    try:
        s3 = boto3.client("s3", region_name=REGION)
        obj = s3.get_object(Bucket=MODEL_BUCKET, Key=MODEL_METRICS_KEY)
        data = json.loads(obj["Body"].read())
    except Exception as exc:
        logger.warning("Could not load training metrics from S3: %s", exc)
        data = {}
    _metrics_cache["data"] = data
    _metrics_cache["expires_at"] = now + METRICS_CACHE_TTL_SECONDS
    return data


def compute_stats(donors: list) -> dict:
    high = sum(1 for d in donors if d.get("risk_label") == "HIGH")
    medium = sum(1 for d in donors if d.get("risk_label") == "MEDIUM")
    low = sum(1 for d in donors if d.get("risk_label") == "LOW")
    inactive = sum(1 for d in donors if d.get("user_donation_active_status") == "Inactive")
    active = len(donors) - inactive
    eligible = sum(1 for d in donors if d.get("eligibility_status") == "eligible")
    bridge = sum(1 for d in donors if d.get("role") == "Bridge Donor")
    emergency = sum(1 for d in donors if d.get("role") == "Emergency Donor")

    last_scored = max(
        (d.get("last_scored_at", "") for d in donors if d.get("last_scored_at")),
        default=datetime.utcnow().isoformat() + "Z",
    )

    metrics = get_training_metrics()
    auc = metrics.get("auc_roc")
    model_version = metrics.get("training_mode") or "xgboost-local-v1"

    return {
        "totalDonors": len(donors),
        "activeDonors": active,
        "inactiveDonors": inactive,
        "highRiskCount": high,
        "mediumRiskCount": medium,
        "lowRiskCount": low,
        "eligibleCount": eligible,
        "notEligibleCount": len(donors) - eligible,
        "bridgeDonors": bridge,
        "emergencyDonors": emergency,
        "modelAuc": round(float(auc), 2) if auc is not None else None,
        "modelVersion": model_version,
        "lastScoredAt": last_scored,
    }


def blood_group_distribution(donors: list) -> list:
    counts: dict[str, dict] = {}
    for d in display_donors(donors):
        bg = d.get("blood_group") or ""
        if not has_valid_blood_group(d):
            continue
        if bg not in counts:
            counts[bg] = {"group": bg, "count": 0, "eligible": 0}
        counts[bg]["count"] += 1
        if d.get("eligibility_status") == "eligible":
            counts[bg]["eligible"] += 1
    return sorted(counts.values(), key=lambda x: -x["count"])


def risk_distribution(donors: list) -> list:
    colors = {"HIGH": "#d32f2f", "MEDIUM": "#f57c00", "LOW": "#2e7d32"}
    dist = {k: 0 for k in colors}
    for d in donors:
        label = d.get("risk_label", "LOW")
        if label in dist:
            dist[label] += 1
    return [{"label": k, "count": dist[k], "fill": colors[k]} for k in dist]


def heuristic_rescore(donors: list) -> dict:
    """Lightweight re-score without XGBoost (for Run Scoring button in UI)."""
    scored_at = datetime.utcnow().isoformat() + "Z"
    high = medium = low = 0

    for d in donors:
        score = 0.0
        if d.get("user_donation_active_status") == "Inactive":
            score += 0.55
        ratio = float(d.get("calls_to_donations_ratio", 0) or 0)
        if ratio >= 10:
            score += 0.35
        elif ratio >= 3:
            score += 0.2
        calls = int(d.get("total_calls", 0) or 0)
        if calls >= 15:
            score += 0.15
        if int(d.get("donations_till_date", 0) or 0) == 0:
            score += 0.1
        score = min(round(score, 4), 0.99)

        if score >= 0.7:
            label = "HIGH"
            high += 1
        elif score >= 0.4:
            label = "MEDIUM"
            medium += 1
        else:
            label = "LOW"
            low += 1

        donors_table.update_item(
            Key={"user_id": d["user_id"]},
            UpdateExpression="SET risk_score = :rs, risk_label = :rl, last_scored_at = :ls",
            ExpressionAttributeValues={
                ":rs": Decimal(str(score)),
                ":rl": label,
                ":ls": scored_at,
            },
        )

    invalidate_donor_cache()
    return {
        "status": "completed",
        "scored": len(donors),
        "risk_distribution": {"HIGH": high, "MEDIUM": medium, "LOW": low},
        "message": "Heuristic scoring applied (use apply_scores.py for full ML model)",
    }


def _normalize_blood_query(text: str) -> str | None:
    t = text.lower().replace("donars", "donors")
    patterns = [
        (r"ab\s*\+|ab\s*positive|ab\+", "AB Positive"),
        (r"ab\s*-|ab\s*negative|ab-", "AB Negative"),
        (r"a\s*\+|a\s*positive|a\+ve|a\+", "A Positive"),
        (r"a\s*-|a\s*negative|a-", "A Negative"),
        (r"b\s*\+|b\s*positive|b\+ve|b\+", "B Positive"),
        (r"b\s*-|b\s*negative|b-", "B Negative"),
        (r"o\s*\+|o\s*positive|o\+ve|o\+", "O Positive"),
        (r"o\s*-|o\s*negative|o-", "O Negative"),
    ]
    for pattern, group in patterns:
        if re.search(pattern, t):
            return group
    return None


def _extract_limit(message: str, default: int = 5) -> int:
    m = re.search(r"\btop\s*(\d+)\b", message.lower())
    if m:
        return min(int(m.group(1)), 20)
    return default


def _sort_by_risk(pool: list, reverse: bool = True) -> list:
    return sorted(pool, key=lambda d: float(d.get("risk_score", 0) or 0), reverse=reverse)


CHAT_IN_SCOPE_TERMS = (
    "donor",
    "donors",
    "donar",
    "blood",
    "patient",
    "patients",
    "transfusion",
    "bridge",
    "risk",
    "eligible",
    "eligibility",
    "inactive",
    "churn",
    "sms",
    "message",
    "send",
    "backup",
    "critical",
    "urgent",
    "pair",
    "broken",
    "at risk",
    "at-risk",
    "warrior",
    "registry",
    "positive",
    "negative",
    "how many",
    "count",
    "show",
    "list",
    "top",
    "match",
    "request",
    "units",
    "thalassemia",
    "coordinate",
    "outreach",
    "impact",
    "high risk",
    "low risk",
    "medium risk",
    "next 7",
    "7 day",
    "countdown",
)

OFF_TOPIC_REPLY = (
    "I'm **RaktMitra**, your Blood Warriors coordinator assistant.\n\n"
    "I can help with:\n"
    "- **Donor risk & eligibility** by blood group\n"
    "- **Patient transfusion timelines** and urgency\n"
    "- **Bridge pair health** and backup coordination\n"
    "- **SMS outreach** to high-risk donors\n\n"
    "Please ask if you need help with any of these."
)


def is_chat_in_scope(message: str) -> bool:
    q = message.lower().strip()
    if not q:
        return False
    if _normalize_blood_query(message):
        return True
    if is_sms_intent(message):
        return True
    return any(term in q for term in CHAT_IN_SCOPE_TERMS)


def _table_summary(table_kind: str, row_count: int, facts: list[str]) -> str:
    headline = next((f for f in facts if f.startswith("ANSWER:")), None)
    if headline:
        detail = headline.replace("ANSWER:", "").strip()
        return (
            f"**{detail}**\n\n"
            f"Showing **{row_count}** matching "
            f"{'patient' if table_kind == 'patients' else 'donor'}"
            f"{'s' if row_count != 1 else ''} — check the **Query Results** panel on the right."
        )
    noun = "patients" if table_kind == "patients" else "donors"
    return (
        f"Found **{row_count}** matching {noun}. "
        "Check the **Query Results** panel on the right for the full table."
    )


def build_chat_analysis(message: str, donors: list) -> dict:
    """
    Query DynamoDB-derived facts first.
    Table responses go to the side panel; text-only answers are formatted in chat.
    """
    if not is_chat_in_scope(message):
        return {
            "facts": [],
            "data": None,
            "patient_data": None,
            "tools": [],
            "response_type": "off_topic",
            "table_kind": None,
            "summary": OFF_TOPIC_REPLY,
        }

    q = message.lower()
    stats = compute_stats(donors)
    blood = _normalize_blood_query(message)
    limit = _extract_limit(message)
    facts: list[str] = [
        f"Dataset: {stats['totalDonors']} donors with known blood group.",
        f"Overall: {stats['eligibleCount']} eligible, {stats['highRiskCount']} HIGH risk, "
        f"{stats['inactiveDonors']} inactive, {stats['bridgeDonors']} bridge donors.",
    ]
    data: list | None = None
    patient_data: list | None = None
    tools: list[str] = ["query-donor-stats"]

    # Per blood group breakdown (always useful context)
    if blood:
        bg_all = [d for d in donors if d.get("blood_group") == blood]
        bg_eligible = [
            d for d in bg_all
            if d.get("eligibility_status") == "eligible" and is_donor_record(d)
        ]
        bg_high = [d for d in bg_all if d.get("risk_label") == "HIGH"]
        facts.append(
            f"{blood}: {len(bg_all)} total, {len(bg_eligible)} eligible, {len(bg_high)} HIGH risk."
        )
        tools.append("query-blood-group")

        wants_list = any(
            w in q for w in ("top", "return", "show", "give", "list", "rank", "priorit")
        )
        wants_count = "how many" in q or "count" in q or "number" in q

        if wants_list or ("eligible" in q and blood):
            data = _sort_by_risk(bg_eligible)[:limit]
            facts.append(f"ANSWER: {len(bg_eligible)} eligible {blood} donors — showing top {len(data)}.")
            tools.append("query-eligible-donors")
        elif wants_count:
            facts.append(f"ANSWER: There are {len(bg_eligible)} eligible {blood} donors.")
            data = _sort_by_risk(bg_eligible)[:limit]
            tools.append("query-eligible-donors")

    elif "high risk" in q or "high-risk" in q or "high churn" in q:
        pool = [d for d in donors if d.get("risk_label") == "HIGH"]
        facts.append(f"ANSWER: {len(pool)} donors are HIGH risk.")
        data = _sort_by_risk(pool)[:limit]
        tools.append("query-high-risk")

    elif "inactive" in q:
        pool = [d for d in donors if d.get("user_donation_active_status") == "Inactive"]
        facts.append(f"ANSWER: {len(pool)} donors are marked inactive.")
        data = _sort_by_risk(pool)[:limit]
        tools.append("query-inactive")

    elif any(
        w in q
        for w in (
            "patient",
            "transfusion",
            "next 7",
            "7 day",
            "7-day",
            "countdown",
            "backup",
            "critical patient",
            "need blood",
        )
    ):
        all_records = scan_all_donors()
        days_win = 7
        m = re.search(r"\b(\d+)\s*day", q)
        if m:
            days_win = min(int(m.group(1)), 30)
        pdata = list_patients(all_records, days_window=days_win, at_risk_only=True)
        summary = pdata["summary"]
        facts.append(
            f"ANSWER: {len(pdata['patients'])} patients need attention in the next {days_win} days — "
            f"{summary['transfusions_within_7_days']} within 7 days, "
            f"{summary['overdue_transfusions']} overdue, "
            f"{summary['critical_count']} CRITICAL."
        )
        patient_data = patient_rows_for_agent_table(pdata["patients"], limit)
        tools.append("query-patient-transfusion")

    elif "bridge" in q and any(
        w in q
        for w in (
            "broken",
            "pair health",
            "pair",
            "health score",
            "at risk pair",
            "at-risk pair",
            "unreliable",
        )
    ):
        all_records = scan_all_donors()
        pdata = list_patients(all_records, at_risk_only=True)
        summary = pdata["summary"]
        facts.append(
            f"ANSWER: {summary['total_patients']} at-risk patients — "
            f"{summary['broken_bridge_pairs']} broken bridge pairs, "
            f"{summary['critical_count']} CRITICAL."
        )
        patient_data = patient_rows_for_agent_table(pdata["patients"], limit)
        tools.append("query-bridge-pair-health")

    elif "bridge" in q:
        pool = [d for d in donors if d.get("role") == "Bridge Donor"]
        high = [d for d in pool if d.get("risk_label") == "HIGH"]
        facts.append(
            f"ANSWER: {len(pool)} bridge donors, {len(high)} with HIGH churn risk."
        )
        if "risk" in q or "churn" in q:
            data = _sort_by_risk(high or pool)[:limit]
        else:
            data = pool[:limit]
        tools.append("query-bridge")

    elif "eligible" in q and "how many" in q:
        facts.append(f"ANSWER: {stats['eligibleCount']} eligible donors across all blood groups.")
        data = _sort_by_risk(
            [d for d in donors if d.get("eligibility_status") == "eligible"]
        )[:limit]

    elif "blood group" in q or "blood type" in q:
        dist = blood_group_distribution(donors)
        top3 = dist[:3]
        facts.append(
            "Top blood groups: "
            + ", ".join(f"{x['group']} ({x['count']})" for x in top3)
        )

    if data:
        response_type = "table"
        table_kind = "donors"
        summary = _table_summary("donors", len(data), facts)
    elif patient_data:
        response_type = "table"
        table_kind = "patients"
        summary = _table_summary("patients", len(patient_data), facts)
    else:
        response_type = "text"
        table_kind = None
        summary = None

    return {
        "facts": facts,
        "data": data,
        "patient_data": patient_data,
        "tools": tools,
        "response_type": response_type,
        "table_kind": table_kind,
        "summary": summary,
    }


def bedrock_chat(message: str, session_id: str | None) -> dict:
    client = boto3.client("bedrock-runtime", region_name=REGION)
    sid = session_id or str(uuid.uuid4())
    donors = display_donors()
    analysis = build_chat_analysis(message, donors)

    base = {
        "session_id": sid,
        "tool_calls": analysis["tools"],
        "data": analysis["data"],
        "patient_data": analysis["patient_data"],
        "table_kind": analysis["table_kind"],
        "response_type": analysis["response_type"],
    }

    if analysis["response_type"] in ("off_topic", "table"):
        return {**base, "reply": analysis["summary"] or OFF_TOPIC_REPLY}

    facts_text = "\n".join(f"- {f}" for f in analysis["facts"])
    system = (
        "You are RaktMitra, AI coordinator for Blood Warriors (India). "
        "Answer using ONLY the computed facts below from live DynamoDB.\n"
        "Format for readability:\n"
        "- Use **bold** for key numbers and labels\n"
        "- Use bullet points (- item) when listing 3+ facts\n"
        "- Keep answers concise (3-6 sentences)\n"
        "- Never invent phone numbers, names, or cities\n"
        "- Do NOT list individual donor/patient row details (no tables in chat)\n"
        "- Give aggregate numbers and coordinator guidance only\n\n"
        f"COMPUTED FACTS:\n{facts_text}"
    )

    payload = {
        "anthropic_version": "bedrock-2023-05-31",
        "max_tokens": 600,
        "system": system,
        "messages": [{"role": "user", "content": message}],
    }

    resp = client.invoke_model(
        modelId=BEDROCK_MODEL,
        contentType="application/json",
        accept="application/json",
        body=json.dumps(payload),
    )
    result = json.loads(resp["body"].read())
    reply = result["content"][0]["text"]

    return {**base, "reply": reply}


def create_donor(body: dict) -> dict:
    """Onboard a new donor — writes to DynamoDB and sends welcome SMS via Twilio."""
    blood_group = (body.get("blood_group") or "").strip()
    if blood_group not in VALID_BLOOD_GROUPS:
        raise ValueError(f"blood_group must be one of: {', '.join(VALID_BLOOD_GROUPS)}")

    role = (body.get("role") or "Guest").strip()
    if role == "Patient":
        raise ValueError("Patients cannot be registered as donors")
    if role not in VALID_ROLES:
        raise ValueError(f"role must be one of: {', '.join(VALID_ROLES)}")

    donor_type = (body.get("donor_type") or "Guest").strip()
    if donor_type not in VALID_DONOR_TYPES:
        raise ValueError(f"donor_type must be one of: {', '.join(VALID_DONOR_TYPES)}")

    active_status = (body.get("user_donation_active_status") or "Active").strip()
    if active_status not in ("Active", "Inactive"):
        raise ValueError("user_donation_active_status must be Active or Inactive")

    eligibility = (body.get("eligibility_status") or "eligible").strip().lower()
    if eligibility not in ("eligible", "not eligible"):
        raise ValueError("eligibility_status must be eligible or not eligible")

    today = datetime.utcnow().date().isoformat()
    now = datetime.utcnow().isoformat() + "Z"
    user_id = secrets.token_hex(32)

    donations = max(int(body.get("donations_till_date", 0) or 0), 0)
    total_calls = max(int(body.get("total_calls", 0) or 0), 0)
    ratio = Decimal("0") if donations == 0 else Decimal(str(round(total_calls / donations, 2)))

    # New active donors start LOW risk until ML batch scoring runs
    risk_score = Decimal("0.15") if active_status == "Active" else Decimal("0.55")
    risk_label = "LOW" if float(risk_score) < 0.4 else "MEDIUM"

    item = {
        "user_id": user_id,
        "blood_group": blood_group,
        "role": role,
        "donor_type": donor_type,
        "user_donation_active_status": active_status,
        "eligibility_status": eligibility,
        "donations_till_date": Decimal(str(donations)),
        "total_calls": Decimal(str(total_calls)),
        "calls_to_donations_ratio": ratio,
        "frequency_in_days": Decimal("0"),
        "cycle_of_donations": Decimal("0"),
        "donated_earlier": "true" if donations > 0 else "false",
        "registration_date": body.get("registration_date") or today,
        "last_contacted_date": today,
        "outreach_status": "onboarded",
        "risk_score": risk_score,
        "risk_label": risk_label,
        "last_scored_at": now,
        "onboarded_at": now,
        "onboarded_via": "coordinator_dashboard",
    }

    gender = (body.get("gender") or "").strip()
    if gender:
        item["gender"] = gender

    if body.get("last_donation_date"):
        item["last_donation_date"] = body["last_donation_date"]

    if eligibility == "eligible":
        item["next_eligible_date"] = body.get("next_eligible_date") or today

    if body.get("coordinator_notes"):
        item["inactive_trigger_comment"] = body["coordinator_notes"].strip()

    if body.get("latitude") is not None and body.get("longitude") is not None:
        item["latitude"] = Decimal(str(body["latitude"]))
        item["longitude"] = Decimal(str(body["longitude"]))

    donors_table.put_item(Item=item)
    invalidate_donor_cache()

    sms_result = None
    sms_error = None
    try:
        sms_result = send_onboarding_sms(item)
    except Exception as exc:
        sms_error = str(exc)
        logger.warning("Onboarding SMS failed for %s: %s", user_id[-8:], exc)

    return {
        "donor": item,
        "sms_sent": bool(sms_result and sms_result.get("sent")),
        "sms": sms_result,
        "sms_error": sms_error,
    }


def lambda_handler(event, context):
    try:
        method, path, body = _parse_event(event)

        if method == "OPTIONS":
            return response(200, {"ok": True})

        qs = event.get("queryStringParameters") or {}

        if method == "GET" and path == "/stats":
            donors = display_donors()
            return response(200, compute_stats(donors))

        if method == "GET" and path == "/stats/overview":
            limit = int(qs.get("high_risk_limit", 10))
            return response(200, get_cached_overview(limit))

        if method == "GET" and path == "/patients/at-risk":
            days = int(qs.get("days", 7))
            return response(200, get_cached_patients(days, at_risk_only=True))

        if method == "GET" and path == "/patients":
            days = int(qs.get("days", 30))
            return response(200, get_cached_patients(days, at_risk_only=False))

        if method == "GET" and path == "/stats/blood-groups":
            return response(200, blood_group_distribution(get_cached_display_donors()))

        if method == "GET" and path == "/stats/risk-distribution":
            return response(200, risk_distribution(display_donors()))

        if method == "GET" and path == "/donors":
            donors = fetch_donors_for_list(qs)
            return response(200, paginate_donors(donors, qs))

        donor_impact = re.match(r"^/donors/([^/]+)/impact$", path)
        if method == "GET" and donor_impact:
            donor_id = donor_impact.group(1)
            try:
                all_records = scan_all_donors()
                return response(200, generate_donor_impact(donor_id, all_records))
            except ValueError as exc:
                return response(404, {"error": str(exc)})

        if method == "GET" and path == "/donors/high-risk":
            limit = int(qs.get("limit", 10))
            donors = [
                d
                for d in _query_index("risk-label-index", "risk_label", "HIGH")
                if has_valid_blood_group(d) and is_donor_record(d)
            ]
            donors.sort(key=lambda d: float(d.get("risk_score", 0) or 0), reverse=True)
            return response(200, {"donors": donors[:limit]})

        if method == "POST" and path == "/donors":
            try:
                return response(201, create_donor(body))
            except ValueError as exc:
                return response(400, {"error": str(exc)})

        if method == "GET" and path == "/requests":
            items = []
            kwargs = {}
            while True:
                resp = requests_table.scan(**kwargs)
                items.extend(resp.get("Items", []))
                key = resp.get("LastEvaluatedKey")
                if not key:
                    break
                kwargs["ExclusiveStartKey"] = key
            items.sort(key=lambda x: x.get("created_at", ""), reverse=True)
            return response(200, {"requests": items})

        if method == "POST" and path == "/requests":
            request_id = f"req-{uuid.uuid4().hex[:8]}"
            item = {
                "request_id": request_id,
                "blood_type": body.get("blood_type", ""),
                "units": int(body.get("units", 1)),
                "urgency_date": body.get("urgency_date", ""),
                "priority": body.get("priority", "urgent"),
                "city": body.get("city", ""),
                "status": "open",
                "created_at": datetime.utcnow().isoformat() + "Z",
            }
            requests_table.put_item(Item=item)
            matched = match_donors(item["blood_type"])
            return response(200, {"request": item, "matched_donors": matched})

        req_donors = re.match(r"^/requests/([^/]+)/donors$", path)
        if method == "GET" and req_donors:
            req_id = req_donors.group(1)
            got = requests_table.get_item(Key={"request_id": req_id})
            req = got.get("Item")
            if not req:
                return response(404, {"error": "Request not found"})
            return response(200, {"matched_donors": match_donors(req["blood_type"])})

        if method == "POST" and path == "/score":
            metrics = get_training_metrics()
            donors = display_donors()
            last_scored = max(
                (d.get("last_scored_at", "") for d in donors if d.get("last_scored_at")),
                default=None,
            )
            auc = metrics.get("auc_roc")
            return response(200, {
                "status": "noop",
                "message": (
                    "Risk scores come from the trained XGBoost model (apply_scores.py). "
                    "This endpoint does not overwrite DynamoDB scores."
                ),
                "donor_count": len(donors),
                "modelVersion": metrics.get("training_mode") or "xgboost-local-v1",
                "modelAuc": round(float(auc), 2) if auc is not None else None,
                "lastScoredAt": last_scored,
            })

        if method == "POST" and path == "/outreach/preview":
            try:
                return response(200, preview_outreach(body))
            except ValueError as exc:
                return response(400, {"error": str(exc)})

        if method == "POST" and path == "/outreach/send":
            try:
                return response(200, send_outreach(body))
            except ValueError as exc:
                return response(400, {"error": str(exc)})

        if method == "POST" and path == "/chat":
            msg = body.get("message", "")
            if not msg:
                return response(400, {"error": "message required"})
            if is_sms_intent(msg):
                sms = handle_agent_sms(msg, body.get("context_donor_ids") or [])
                if sms.get("error"):
                    return response(200, {
                        "reply": sms["error"],
                        "session_id": body.get("session_id") or str(uuid.uuid4()),
                        "tool_calls": ["send-donor-outreach"],
                        "data": None,
                    })
                return response(200, {
                    "reply": sms["reply"],
                    "session_id": body.get("session_id") or str(uuid.uuid4()),
                    "tool_calls": sms["tool_calls"],
                    "data": None,
                    "sms_sent": True,
                })
            return response(200, bedrock_chat(msg, body.get("session_id")))

        return response(404, {"error": f"Not found: {method} {path}"})

    except Exception as exc:
        logger.exception("API error")
        return response(500, {"error": str(exc)})

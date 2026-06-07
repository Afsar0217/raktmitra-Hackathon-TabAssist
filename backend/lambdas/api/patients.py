"""
Blood Bridge patient coordination — transfusion countdown + pair health scores.
Uses live DynamoDB: Patient rows linked to Bridge Donors via bridge_id.
"""
from __future__ import annotations

import re
from datetime import date, datetime
from typing import Any

URGENCY_CRITICAL_DAYS = 5
URGENCY_WARNING_DAYS = 10
DEFAULT_WINDOW_DAYS = 7

HEALTH_BROKEN = 40
HEALTH_AT_RISK = 70


def is_donor_record(record: dict) -> bool:
    """Patients receive transfusions — they are never blood donors in this app."""
    return record.get("role") != "Patient"


def _clean_id(value: str) -> str:
    if not value:
        return ""
    cleaned = str(value).strip()
    if cleaned.startswith("\\x"):
        cleaned = cleaned[2:]
    cleaned = re.sub(r"^\\x", "", cleaned)
    return cleaned


def _parse_date(value) -> date | None:
    if not value:
        return None
    raw = str(value).strip()[:19]
    for fmt in ("%Y-%m-%d", "%Y-%m-%d %H:%M:%S.%f", "%Y-%m-%d %H:%M:%S"):
        try:
            return datetime.strptime(raw, fmt).date()
        except ValueError:
            continue
    return None


def _float(value, default: float = 0.0) -> float:
    try:
        return float(value if value is not None else default)
    except (TypeError, ValueError):
        return default


def patient_display_id(user_id: str) -> str:
    uid = _clean_id(user_id)
    suffix = uid[-3:].upper() if len(uid) >= 3 else uid.upper() or "000"
    return f"BW-P{suffix}"


def days_until_transfusion(expected_date) -> int | None:
    target = _parse_date(expected_date)
    if not target:
        return None
    return (target - date.today()).days


def urgency_label(days: int | None) -> str:
    if days is None:
        return "unknown"
    if days < 0:
        return "overdue"
    if days <= URGENCY_CRITICAL_DAYS:
        return "critical"
    if days <= URGENCY_WARNING_DAYS:
        return "warning"
    return "ok"


def urgency_display(days: int | None) -> str:
    if days is None:
        return "—"
    if days < 0:
        return f"{abs(days)}d overdue"
    if days == 0:
        return "Today"
    if days == 1:
        return "1 day"
    return f"{days} days"


def _donor_summary(d: dict) -> dict:
    uid = _clean_id(str(d.get("user_id", "")))
    return {
        "user_id": uid,
        "display_id": f"DNR-{uid[-8:].upper()}" if uid else "—",
        "blood_group": d.get("blood_group"),
        "risk_label": d.get("risk_label") or "LOW",
        "risk_score": round(_float(d.get("risk_score"), 0), 4),
        "eligibility_status": d.get("eligibility_status") or "unknown",
        "user_donation_active_status": d.get("user_donation_active_status"),
        "calls_to_donations_ratio": round(_float(d.get("calls_to_donations_ratio"), 0), 2),
        "inactive_trigger_comment": d.get("inactive_trigger_comment"),
    }


def _select_worst_bridge_donor(bridge_donors: list[dict]) -> dict | None:
    if not bridge_donors:
        return None

    def sort_key(d: dict) -> tuple:
        elig = 0 if d.get("eligibility_status") == "eligible" else 1
        inactive = 1 if d.get("user_donation_active_status") == "Inactive" else 0
        risk = _float(d.get("risk_score"), 0)
        ratio = _float(d.get("calls_to_donations_ratio"), 0)
        return (elig, inactive, -risk, -ratio)

    return max(bridge_donors, key=sort_key)


def compute_pair_health(patient: dict, bridge_donors: list[dict]) -> dict:
    """
    Bridge Pair Health Score (0–100). Higher = healthier pairing.
    Weakest linked bridge donor drives donor-side components.
    """
    days = days_until_transfusion(patient.get("expected_next_transfusion_date"))

    if not bridge_donors:
        return {
            "score": 0,
            "tier": "broken",
            "tier_label": "Broken",
            "worst_bridge_donor": None,
            "bridge_donor_count": 0,
        }

    worst = _select_worst_bridge_donor(bridge_donors)
    risk_score = _float(worst.get("risk_score"), 0.5)
    risk_pts = round((1 - min(risk_score, 1.0)) * 40, 1)

    elig_pts = 30 if worst.get("eligibility_status") == "eligible" else 0

    if days is None:
        transfusion_pts = 10
    elif days < 0:
        transfusion_pts = 0
    elif days <= URGENCY_CRITICAL_DAYS:
        transfusion_pts = 5
    elif days <= URGENCY_WARNING_DAYS:
        transfusion_pts = 12
    else:
        transfusion_pts = 20

    ratio = _float(worst.get("calls_to_donations_ratio"), 0)
    reliability_pts = round(max(0, 10 - min(ratio, 10)), 1)

    total = int(round(risk_pts + elig_pts + transfusion_pts + reliability_pts))
    total = max(0, min(100, total))

    if total < HEALTH_BROKEN:
        tier, tier_label = "broken", "Broken"
    elif total < HEALTH_AT_RISK:
        tier, tier_label = "at_risk", "At risk"
    else:
        tier, tier_label = "healthy", "Healthy"

    return {
        "score": total,
        "tier": tier,
        "tier_label": tier_label,
        "worst_bridge_donor": _donor_summary(worst),
        "bridge_donor_count": len(bridge_donors),
    }


def compute_coordination_status(patient: dict, health: dict, days: int | None) -> dict:
    """Coordinator-facing status for demo table."""
    worst = health.get("worst_bridge_donor")
    bridge_count = health.get("bridge_donor_count", 0)
    score = health.get("score", 0)
    tier = health.get("tier", "broken")

    reasons = []
    if days is not None and days < 0:
        reasons.append("transfusion overdue")
    elif days is not None and days <= URGENCY_CRITICAL_DAYS:
        reasons.append(f"transfusion in {days}d")

    if bridge_count == 0:
        reasons.append("no bridge donors linked")
    elif worst:
        if worst.get("eligibility_status") != "eligible":
            reasons.append("bridge donor ineligible")
        if worst.get("risk_label") == "HIGH":
            reasons.append("bridge donor HIGH churn risk")
        if worst.get("user_donation_active_status") == "Inactive":
            reasons.append("bridge donor inactive")

    if score < HEALTH_BROKEN:
        level = "CRITICAL"
        action = "Backup donor needed NOW"
    elif score < HEALTH_AT_RISK or (days is not None and days <= DEFAULT_WINDOW_DAYS):
        level = "WARNING"
        action = "Monitor bridge pair — consider backup outreach"
    else:
        level = "OK"
        action = "Bridge pair healthy"

    if days is not None and days < 0 and worst and worst.get("eligibility_status") != "eligible":
        level = "CRITICAL"
        action = "Backup donor needed NOW"

    return {
        "level": level,
        "action": action,
        "reasons": reasons,
        "needs_backup": level == "CRITICAL",
    }


def build_bridge_index(all_records: list[dict]) -> dict[str, list[dict]]:
    index: dict[str, list[dict]] = {}
    for d in all_records:
        if d.get("role") != "Bridge Donor":
            continue
        bid = _clean_id(str(d.get("bridge_id", "")))
        if not bid:
            continue
        index.setdefault(bid, []).append(d)
    return index


def build_patient_record(patient: dict, bridge_donors: list[dict], *, lite: bool = False) -> dict:
    uid = _clean_id(str(patient.get("user_id", "")))
    days = days_until_transfusion(patient.get("expected_next_transfusion_date"))
    health = compute_pair_health(patient, bridge_donors)
    status = compute_coordination_status(patient, health, days)

    record = {
        "user_id": uid,
        "patient_id": patient_display_id(uid),
        "blood_group": patient.get("blood_group"),
        "quantity_required": patient.get("quantity_required") or 1,
        "expected_next_transfusion_date": patient.get("expected_next_transfusion_date"),
        "days_until_transfusion": days,
        "urgency": urgency_label(days),
        "urgency_display": urgency_display(days),
        "pair_health": health,
        "coordination_status": {
            "level": status["level"],
            "action": status["action"],
            "needs_backup": status["needs_backup"],
        },
        "is_at_risk": status["level"] in ("CRITICAL", "WARNING")
        or (days is not None and days <= DEFAULT_WINDOW_DAYS and health["score"] < HEALTH_AT_RISK),
    }
    if not lite:
        record["gender"] = patient.get("gender")
        record["bridge_id"] = _clean_id(str(patient.get("bridge_id", "")))
        record["last_transfusion_date"] = patient.get("last_transfusion_date")
        record["coordination_status"]["reasons"] = status["reasons"]
        record["bridge_donors"] = [_donor_summary(d) for d in bridge_donors[:5]]
    return record


def list_patients(
    all_records: list[dict],
    *,
    days_window: int = DEFAULT_WINDOW_DAYS,
    at_risk_only: bool = False,
    lite: bool = False,
) -> dict:
    patients_raw = [d for d in all_records if d.get("role") == "Patient"]
    bridge_index = build_bridge_index(all_records)

    rows = []
    for p in patients_raw:
        bid = _clean_id(str(p.get("bridge_id", "")))
        bridge_donors = bridge_index.get(bid, []) if bid else []
        rec = build_patient_record(p, bridge_donors, lite=lite)

        if at_risk_only:
            days = rec["days_until_transfusion"]
            in_window = days is not None and days <= days_window
            overdue = days is not None and days < 0
            if not (rec["is_at_risk"] or in_window or overdue):
                continue

        rows.append(rec)

    def sort_key(r: dict) -> tuple:
        days = r["days_until_transfusion"]
        if days is None:
            day_sort = 9999
        else:
            day_sort = days
        return (day_sort, r["pair_health"]["score"])

    rows.sort(key=sort_key)

    summary = summarize_patients(rows)

    return {
        "patients": rows,
        "summary": summary,
        "window_days": days_window,
        "source": "DynamoDB Patient + Bridge Donor records (Blood Warriors Dataset)",
    }


def patient_rows_for_agent_table(patients: list[dict], limit: int = 10) -> list[dict]:
    """Flatten patient records for the Agent query-results panel."""
    out = []
    for row in patients[:limit]:
        worst = row.get("pair_health", {}).get("worst_bridge_donor") or {}
        can_donate = (
            worst.get("eligibility_status") == "eligible"
            and worst.get("user_donation_active_status") != "Inactive"
        )
        out.append(
            {
                "user_id": row.get("user_id"),
                "patient_id": row.get("patient_id"),
                "blood_group": row.get("blood_group"),
                "urgency_display": row.get("urgency_display"),
                "days_until_transfusion": row.get("days_until_transfusion"),
                "pair_health_score": row.get("pair_health", {}).get("score"),
                "pair_health_tier": row.get("pair_health", {}).get("tier"),
                "pair_health_tier_label": row.get("pair_health", {}).get("tier_label"),
                "coordination_level": row.get("coordination_status", {}).get("level"),
                "coordination_action": row.get("coordination_status", {}).get("action"),
                "bridge_donor_id": worst.get("display_id"),
                "bridge_donor_risk": worst.get("risk_label"),
                "bridge_donor_can_donate": can_donate,
            }
        )
    return out


def summarize_patients(patient_rows: list[dict] | None = None, all_records: list | None = None) -> dict:
    if patient_rows is None and all_records is not None:
        bridge_index = build_bridge_index(all_records)
        patient_rows = [
            build_patient_record(
                p,
                bridge_index.get(_clean_id(str(p.get("bridge_id", ""))), []),
            )
            for p in all_records
            if p.get("role") == "Patient"
        ]

    patient_rows = patient_rows or []
    critical = sum(1 for r in patient_rows if r["coordination_status"]["level"] == "CRITICAL")
    warning = sum(1 for r in patient_rows if r["coordination_status"]["level"] == "WARNING")
    broken_pairs = sum(1 for r in patient_rows if r["pair_health"]["tier"] == "broken")
    at_risk_pairs = sum(
        1 for r in patient_rows if r["pair_health"]["tier"] in ("broken", "at_risk")
    )
    overdue = sum(
        1 for r in patient_rows
        if r["days_until_transfusion"] is not None and r["days_until_transfusion"] < 0
    )
    within_7d = sum(
        1 for r in patient_rows
        if r["days_until_transfusion"] is not None
        and 0 <= r["days_until_transfusion"] <= DEFAULT_WINDOW_DAYS
    )

    return {
        "total_patients": len(patient_rows),
        "critical_count": critical,
        "warning_count": warning,
        "broken_bridge_pairs": broken_pairs,
        "at_risk_bridge_pairs": at_risk_pairs,
        "overdue_transfusions": overdue,
        "transfusions_within_7_days": within_7d,
    }

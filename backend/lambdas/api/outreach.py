"""
Twilio SMS outreach — demo mode sends all messages to TWILIO_TO_NUMBER (single verified recipient).
Messages are personalized via Bedrock and capped for single-segment SMS (GSM-7, 160 chars).
"""
import base64
import json
import logging
import os
import re
import urllib.error
import urllib.parse
import urllib.request
import uuid
from datetime import datetime

import boto3

logger = logging.getLogger(__name__)

REGION = "us-east-1"
SMS_MAX_LEN = 155  # single GSM segment; trial prefix may still apply on Twilio side
BEDROCK_MODEL = os.environ.get(
    "BEDROCK_MODEL_ID", "us.anthropic.claude-haiku-4-5-20251001-v1:0"
)

_dynamodb = boto3.resource("dynamodb", region_name=REGION)


def _donors_table():
    return _dynamodb.Table(os.environ.get("DONORS_TABLE", "raktmitra-donors"))


def _conversations_table():
    return _dynamodb.Table(os.environ.get("CONVERSATIONS_TABLE", "raktmitra-conversations"))


def twilio_configured() -> bool:
    keys = ("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM_NUMBER", "TWILIO_TO_NUMBER")
    return all(os.environ.get(k, "").strip() for k in keys)


def truncate_sms(text: str, limit: int = SMS_MAX_LEN) -> str:
    text = " ".join((text or "").split())
    if len(text) <= limit:
        return text
    return text[: limit - 3].rstrip() + "..."


def donor_short_id(user_id: str) -> str:
    return str(user_id or "")[-8:]


def find_donor_by_id(donor_id: str) -> dict | None:
    if not donor_id:
        return None
    donor_id = donor_id.strip()
    table = _donors_table()
    got = table.get_item(Key={"user_id": donor_id})
    if got.get("Item"):
        return got["Item"]
    # Match by short suffix (UI shows last 8 chars)
    pool = []
    kwargs = {}
    while True:
        resp = table.scan(**kwargs)
        pool.extend(resp.get("Items", []))
        key = resp.get("LastEvaluatedKey")
        if not key:
            break
        kwargs["ExclusiveStartKey"] = key
    matches = [d for d in pool if str(d.get("user_id", "")).endswith(donor_id)]
    if len(matches) == 1:
        return matches[0]
    if len(matches) > 1:
        full = [d for d in matches if d.get("user_id") == donor_id]
        return full[0] if full else matches[0]
    return None


def resolve_donors_by_ids(donor_ids: list[str]) -> list[dict]:
    from patients import is_donor_record

    seen = set()
    out = []
    for did in donor_ids or []:
        d = find_donor_by_id(did)
        if d and is_donor_record(d) and d.get("user_id") not in seen:
            seen.add(d["user_id"])
            out.append(d)
    return out


def donor_outreach_context(donor: dict) -> str:
    parts = [
        f"Donor ref …{donor_short_id(donor.get('user_id', ''))}",
        f"blood {donor.get('blood_group', 'unknown')}",
        f"risk {donor.get('risk_label', 'LOW')}",
        f"status {donor.get('user_donation_active_status', 'unknown')}",
        f"eligible {donor.get('eligibility_status', 'unknown')}",
        f"donations {donor.get('donations_till_date', 0)}",
    ]
    if donor.get("last_donation_date"):
        parts.append(f"last donation {donor['last_donation_date']}")
    else:
        parts.append("no recent donation on record")
    if donor.get("inactive_trigger_comment"):
        parts.append(f"note: {donor['inactive_trigger_comment']}")
    return ", ".join(parts)


def _request_context_line(body: dict) -> str:
    parts = []
    if body.get("blood_type"):
        parts.append(f"{body['blood_type']} blood")
    if body.get("units"):
        parts.append(f"{body['units']} unit(s)")
    if body.get("urgency_date"):
        parts.append(f"by {body['urgency_date']}")
    if body.get("priority"):
        parts.append(f"{body['priority']} priority")
    if body.get("city"):
        parts.append(f"in {body['city']}")
    return ", ".join(parts)


def bedrock_generate_sms(
    *,
    context: str,
    donors: list[dict],
    blood_type: str | None = None,
    urgency_date: str | None = None,
    units: int | None = None,
    custom_reason: str | None = None,
    request_meta: dict | None = None,
) -> str:
    client = boto3.client("bedrock-runtime", region_name=REGION)
    donor_lines = "\n".join(f"- {donor_outreach_context(d)}" for d in donors[:5])

    if context == "urgency":
        meta = request_meta or {}
        ctx_line = _request_context_line({
            "blood_type": blood_type or meta.get("blood_type"),
            "units": units or meta.get("units"),
            "urgency_date": urgency_date or meta.get("urgency_date"),
            "priority": meta.get("priority"),
            "city": meta.get("city"),
        })
        purpose = (
            f"URGENT blood donation request: {ctx_line}. "
            "Ask eligible donor to respond if they can donate. Warm, hopeful tone. "
            "Mention Blood Warriors coordinator will follow up."
        )
    elif context == "bulk":
        purpose = (
            "Outreach to multiple at-risk donors from coordinator query. "
            "Encourage re-engagement; mention Blood Warriors values lives saved."
        )
    elif context == "onboarding":
        purpose = (
            "Welcome SMS for a newly onboarded blood donor joining the Blood Warriors registry. "
            "Thank them for registering, confirm their blood type is on file, and say a coordinator "
            "will reach out when their donation can save a life. Warm, hopeful, concise."
        )
    else:
        purpose = (
            "Retention outreach: donor has not donated lately / may churn. "
            "Warm, cheerful, appreciative — no guilt. Mention they are valued by Blood Warriors."
        )

    if custom_reason:
        purpose += f" Coordinator note: {custom_reason}"

    system = (
        "You write SMS texts for Blood Warriors (India) donor coordinators. "
        f"CRITICAL: Output ONLY the SMS body, no quotes, no labels. "
        f"Maximum {SMS_MAX_LEN} characters. Use plain ASCII (no emoji). "
        "Start with Namaste or Hi. Sign off briefly as Blood Warriors / RaktMitra. "
        "Demo: message goes to coordinator test phone but references donor ref ID(s)."
    )
    user = (
        f"{purpose}\n\nDonor data:\n{donor_lines}\n\n"
        f"Include donor ref …{donor_short_id(donors[0]['user_id']) if donors else 'unknown'}."
    )

    payload = {
        "anthropic_version": "bedrock-2023-05-31",
        "max_tokens": 200,
        "system": system,
        "messages": [{"role": "user", "content": user}],
    }
    resp = client.invoke_model(
        modelId=BEDROCK_MODEL,
        contentType="application/json",
        accept="application/json",
        body=json.dumps(payload),
    )
    result = json.loads(resp["body"].read())
    raw = result["content"][0]["text"].strip()
    raw = raw.strip('"').strip("'")
    return truncate_sms(raw)


def send_twilio_sms(body: str) -> dict:
    sid = os.environ["TWILIO_ACCOUNT_SID"]
    token = os.environ["TWILIO_AUTH_TOKEN"]
    from_num = os.environ["TWILIO_FROM_NUMBER"]
    to_num = os.environ["TWILIO_TO_NUMBER"]
    body = truncate_sms(body)

    url = f"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json"
    data = urllib.parse.urlencode({"From": from_num, "To": to_num, "Body": body}).encode()
    req = urllib.request.Request(url, data=data, method="POST")
    creds = base64.b64encode(f"{sid}:{token}".encode()).decode()
    req.add_header("Authorization", f"Basic {creds}")
    req.add_header("Content-Type", "application/x-www-form-urlencoded")

    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            result = json.loads(resp.read().decode())
            return {
                "sent": True,
                "sid": result.get("sid"),
                "status": result.get("status"),
                "to": to_num,
                "char_count": len(body),
            }
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode()
        logger.error("Twilio error %s: %s", exc.code, err_body)
        raise RuntimeError(f"Twilio send failed: {err_body}") from exc


def log_outreach(donor_ids: list[str], message: str, context: str, outreach_id: str) -> None:
    now = datetime.utcnow().isoformat() + "Z"
    table = _conversations_table()
    for did in donor_ids:
        try:
            table.put_item(
                Item={
                    "user_id": did,
                    "timestamp": now,
                    "session_id": outreach_id,
                    "direction": "outbound",
                    "message": message,
                    "intent": "outreach",
                    "agent_response": "",
                    "channel": "sms",
                }
            )
        except Exception:
            logger.exception("Failed to log conversation for %s", did)

    donors_table = _donors_table()
    for did in donor_ids:
        try:
            donors_table.update_item(
                Key={"user_id": did},
                UpdateExpression="SET outreach_status = :s, last_contacted_date = :d",
                ExpressionAttributeValues={":s": "contacted", ":d": now[:10]},
            )
        except Exception:
            logger.exception("Failed to update donor %s", did)


def preview_outreach(body: dict) -> dict:
    donor_id = body.get("donor_id")
    donor_ids = body.get("donor_ids") or ([donor_id] if donor_id else [])
    donors = resolve_donors_by_ids(donor_ids)
    if not donors:
        raise ValueError("Donor not found")

    context = body.get("context", "retention")
    if len(donors) > 1:
        context = "bulk"

    message = bedrock_generate_sms(
        context=context,
        donors=donors,
        blood_type=body.get("blood_type"),
        urgency_date=body.get("urgency_date"),
        units=body.get("units"),
        custom_reason=body.get("custom_reason"),
        request_meta=body.get("request_meta") or body,
    )
    return {
        "message": message,
        "char_count": len(message),
        "max_chars": SMS_MAX_LEN,
        "donor_ids": [d["user_id"] for d in donors],
        "demo_note": "Demo SMS delivers to your single Twilio-verified number.",
    }


def send_onboarding_sms(donor: dict) -> dict:
    """Auto-send welcome SMS when a coordinator onboards a new donor (demo → verified number)."""
    if not twilio_configured():
        raise ValueError("Twilio not configured on API Lambda.")
    body = {
        "donor_id": donor["user_id"],
        "context": "onboarding",
        "custom_reason": "New donor onboarded via coordinator dashboard",
    }
    return send_outreach(body)


def send_outreach(body: dict) -> dict:
    if not twilio_configured():
        raise ValueError(
            "Twilio not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, "
            "TWILIO_FROM_NUMBER, TWILIO_TO_NUMBER on the API Lambda."
        )

    preview = preview_outreach(body)
    message = body.get("message") or preview["message"]
    message = truncate_sms(message)
    outreach_id = str(uuid.uuid4())
    twilio_result = send_twilio_sms(message)
    log_outreach(preview["donor_ids"], message, body.get("context", "retention"), outreach_id)

    return {
        **preview,
        "message": message,
        "sent": True,
        "outreach_id": outreach_id,
        "twilio": twilio_result,
    }


def extract_donor_id_from_text(text: str) -> str | None:
    t = text.lower()
    # full 64-char hex hash
    m = re.search(r"\b([a-f0-9]{64})\b", t)
    if m:
        return m.group(1)
    # short id after keywords
    m = re.search(r"(?:donor\s*(?:id)?|id)\s*[:\s]?\s*([a-f0-9]{6,64})", t)
    if m:
        return m.group(1)
    m = re.search(r"…([a-f0-9]{8})\b", text)
    if m:
        return m.group(1)
    m = re.search(r"\b([a-f0-9]{8})\b", t)
    if m:
        return m.group(1)
    return None


def is_sms_intent(message: str) -> bool:
    q = message.lower()
    return any(
        p in q
        for p in (
            "send sms",
            "send message",
            "send msg",
            "text donor",
            "sms to",
            "message donor",
        )
    )


def is_bulk_sms_intent(message: str) -> bool:
    q = message.lower()
    return any(
        p in q
        for p in (
            "all these",
            "these donors",
            "these users",
            "query result",
            "everyone",
            "all of them",
            "send to all",
        )
    )


def detect_sms_context(message: str) -> str:
    q = message.lower()
    if any(w in q for w in ("urgent", "urgency", "blood request", "patient", "need blood")):
        return "urgency"
    return "retention"


def handle_agent_sms(message: str, context_donor_ids: list[str]) -> dict:
    custom_reason = message
    if is_bulk_sms_intent(message) and context_donor_ids:
        donors = resolve_donors_by_ids(context_donor_ids)
        if not donors:
            return {"error": "No donors from last query results to message."}
        body = {
            "donor_ids": [d["user_id"] for d in donors],
            "context": "bulk",
            "custom_reason": custom_reason,
        }
    else:
        donor_id = extract_donor_id_from_text(message)
        if not donor_id and context_donor_ids:
            donor_id = context_donor_ids[0]
        if not donor_id:
            return {
                "error": "Specify a donor ID or run a query first, then ask to SMS those results."
            }
        body = {
            "donor_id": donor_id,
            "context": detect_sms_context(message),
            "custom_reason": custom_reason,
        }

    try:
        result = send_outreach(body)
        refs = ", ".join(f"…{donor_short_id(d)}" for d in result.get("donor_ids", [])[:5])
        return {
            "reply": (
                f"SMS sent to demo verified number ({result['twilio']['to']}). "
                f"Donor ref(s): {refs}. Message ({result['char_count']} chars): "
                f"\"{result['message']}\""
            ),
            "tool_calls": ["send-donor-outreach", "bedrock-sms-compose", "twilio-send"],
            "sms_result": result,
        }
    except Exception as exc:
        return {"error": str(exc)}

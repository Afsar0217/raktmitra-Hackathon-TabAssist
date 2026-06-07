"""
Donor Impact Passport — Bedrock-generated personalized impact stories from live donor + bridge data.
"""
from __future__ import annotations

import json
import logging
import os
import re
from datetime import date

import boto3

from outreach import donor_short_id, find_donor_by_id, truncate_sms
from patients import (
    _clean_id,
    build_bridge_index,
    build_patient_record,
    days_until_transfusion,
    is_donor_record,
    patient_display_id,
    urgency_display,
)

logger = logging.getLogger(__name__)

REGION = "us-east-1"
SMS_MAX_LEN = 155
BEDROCK_MODEL = os.environ.get(
    "BEDROCK_MODEL_ID", "us.anthropic.claude-haiku-4-5-20251001-v1:0"
)

TIER_THRESHOLDS = (
    (8, "GLADIATOR", "Gladiator"),
    (5, "CHAMPION", "Champion"),
    (3, "HERO", "Hero"),
    (1, "RISING_STAR", "Rising Star"),
    (0, "NEW", "New donor"),
)


def donation_tier(donations: int) -> dict:
    count = max(0, int(donations or 0))
    for minimum, code, label in TIER_THRESHOLDS:
        if count >= minimum:
            return {"code": code, "label": label, "donations": count}
    return {"code": "NEW", "label": "New donor", "donations": count}


def _int(value, default: int = 0) -> int:
    try:
        return int(value if value is not None else default)
    except (TypeError, ValueError):
        return default


def _gender_pronoun(gender: str | None) -> dict:
    g = (gender or "").strip().lower()
    if g in ("female", "f", "woman"):
        return {"subject": "She", "possessive": "Her", "object": "her"}
    if g in ("male", "m", "man"):
        return {"subject": "He", "possessive": "His", "object": "him"}
    return {"subject": "They", "possessive": "Their", "object": "them"}


def blood_group_supply_context(all_records: list[dict], blood_group: str) -> dict:
    patients = [
        p for p in all_records
        if p.get("role") == "Patient" and p.get("blood_group") == blood_group
    ]
    overdue = 0
    within_week = 0
    for p in patients:
        days = days_until_transfusion(p.get("expected_next_transfusion_date"))
        if days is None:
            continue
        if days < 0:
            overdue += 1
        elif days <= 7:
            within_week += 1
    pressure = "stable"
    if overdue >= 2 or within_week >= 5:
        pressure = "critical"
    elif overdue >= 1 or within_week >= 2:
        pressure = "elevated"
    return {
        "patients_same_blood": len(patients),
        "overdue_transfusions": overdue,
        "transfusions_within_7_days": within_week,
        "supply_pressure": pressure,
    }


def bridge_impact_for_donor(donor: dict, all_records: list[dict]) -> list[dict]:
    if donor.get("role") != "Bridge Donor":
        return []

    bid = _clean_id(str(donor.get("bridge_id", "")))
    if not bid:
        return []

    bridge_index = build_bridge_index(all_records)
    bridge_donors = bridge_index.get(bid, [])
    patients = [
        p for p in all_records
        if p.get("role") == "Patient" and _clean_id(str(p.get("bridge_id", ""))) == bid
    ]

    donor_id = _clean_id(str(donor.get("user_id", "")))
    donor_blood = donor.get("blood_group")
    out = []

    for patient in patients:
        rec = build_patient_record(patient, bridge_donors)
        same_blood = [
            d for d in bridge_donors
            if d.get("blood_group") == donor_blood
            and d.get("eligibility_status") == "eligible"
        ]
        is_linked = any(
            _clean_id(str(d.get("user_id", ""))) == donor_id for d in bridge_donors
        )
        sole_eligible_same_blood = (
            len(same_blood) == 1
            and _clean_id(str(same_blood[0].get("user_id", ""))) == donor_id
        )
        out.append({
            "patient_id": rec["patient_id"],
            "blood_group": patient.get("blood_group"),
            "days_until_transfusion": rec["days_until_transfusion"],
            "urgency_display": rec["urgency_display"],
            "pair_health_tier": rec["pair_health"]["tier_label"],
            "coordination_level": rec["coordination_status"]["level"],
            "bridge_donor_count": len(bridge_donors),
            "eligible_same_blood_count": len(same_blood),
            "is_sole_eligible_same_blood": sole_eligible_same_blood,
            "donor_linked_to_pair": is_linked,
        })
    return out


def build_impact_facts(donor: dict, all_records: list[dict]) -> dict:
    donations = _int(donor.get("donations_till_date"), 0)
    tier = donation_tier(donations)
    supply = blood_group_supply_context(all_records, donor.get("blood_group") or "")
    bridge_pairs = bridge_impact_for_donor(donor, all_records)
    pronouns = _gender_pronoun(donor.get("gender"))

    patients_supported_low = donations if donations > 0 else 0
    patients_supported_high = max(donations * 2, donations) if donations > 0 else 0

    return {
        "donor_id": donor.get("user_id"),
        "donor_ref": f"…{donor_short_id(donor.get('user_id', ''))}",
        "display_id": f"DNR-{donor_short_id(donor.get('user_id', '')).upper()}",
        "blood_group": donor.get("blood_group"),
        "role": donor.get("role"),
        "gender": donor.get("gender"),
        "pronouns": pronouns,
        "donations_till_date": donations,
        "tier": tier,
        "last_donation_date": donor.get("last_donation_date"),
        "risk_label": donor.get("risk_label"),
        "risk_score": float(donor.get("risk_score") or 0),
        "eligibility_status": donor.get("eligibility_status"),
        "user_donation_active_status": donor.get("user_donation_active_status"),
        "patients_supported_range": [patients_supported_low, patients_supported_high],
        "supply_context": supply,
        "bridge_pairs": bridge_pairs,
        "inactive_note": donor.get("inactive_trigger_comment"),
    }


def _facts_to_prompt(facts: dict) -> str:
    lines = [
        f"Donor ref: {facts['donor_ref']} ({facts['display_id']})",
        f"Blood group: {facts.get('blood_group') or 'unknown'}",
        f"Role: {facts.get('role') or 'Donor'}",
        f"Gender (for pronouns only, do not invent names): {facts.get('gender') or 'unknown'}",
        f"Donation tier: {facts['tier']['label']} ({facts['donations_till_date']} lifetime donations)",
        f"Estimated patients supported: {facts['patients_supported_range'][0]}–{facts['patients_supported_range'][1]}",
        f"Last donation: {facts.get('last_donation_date') or 'not on record'}",
        f"Risk: {facts.get('risk_label')} (score {facts.get('risk_score')})",
        f"Eligibility: {facts.get('eligibility_status')}",
        f"Active status: {facts.get('user_donation_active_status')}",
        f"Regional supply pressure for {facts.get('blood_group')}: {facts['supply_context']['supply_pressure']} "
        f"({facts['supply_context']['transfusions_within_7_days']} patient transfusions within 7 days, "
        f"{facts['supply_context']['overdue_transfusions']} overdue)",
    ]
    if facts.get("inactive_note"):
        lines.append(f"Coordinator note: {facts['inactive_note']}")
    for i, bp in enumerate(facts.get("bridge_pairs") or [], 1):
        lines.append(
            f"Bridge pair {i}: patient {bp['patient_id']}, transfusion {bp['urgency_display']}, "
            f"pair health {bp['pair_health_tier']}, coordination {bp['coordination_level']}, "
            f"{bp['eligible_same_blood_count']} eligible {bp['blood_group']} bridge donor(s), "
            f"sole eligible same-blood donor for patient: {bp['is_sole_eligible_same_blood']}"
        )
    if not facts.get("bridge_pairs"):
        lines.append("No bridge patient pairing on record for this donor.")
    return "\n".join(lines)


def bedrock_generate_impact_story(facts: dict) -> tuple[str, str]:
    """Returns (full_story, sms_snippet)."""
    client = boto3.client("bedrock-runtime", region_name=REGION)
    prompt_facts = _facts_to_prompt(facts)
    p = facts.get("pronouns") or {}

    system = (
        "You write warm, factual impact stories for Blood Warriors (India) thalassemia coordinators. "
        "Use ONLY the facts provided — never invent donor names (use 'This donor' or pronouns). "
        "Tone: grateful, specific, dignified. 3–5 sentences for the story. Plain prose only — no markdown, no headings, no bullet lists. "
        "Then on a new line write SMS_SNIPPET: followed by a single SMS under 155 chars "
        "(ASCII, no emoji) suitable for re-engaging a HIGH churn donor — mention their real impact, "
        "tier, bridge patient timeline if applicable. Sign off as Blood Warriors / RaktMitra."
    )
    user = (
        f"Write an Impact Passport story for this donor.\n\n"
        f"Use pronouns: {p.get('subject')}/{p.get('possessive')}.\n"
        f"If GLADIATOR/Champion tier, celebrate longevity. "
        f"If bridge pair data shows sole eligible donor, stress urgency for that patient. "
        f"If supply_pressure is critical/elevated and last_donation exists, note timing vs patient need.\n\n"
        f"FACTS:\n{prompt_facts}"
    )

    payload = {
        "anthropic_version": "bedrock-2023-05-31",
        "max_tokens": 500,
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

    story = raw
    sms_snippet = ""
    if "SMS_SNIPPET:" in raw:
        parts = raw.split("SMS_SNIPPET:", 1)
        story = parts[0].strip()
        sms_snippet = truncate_sms(parts[1].strip().strip('"').strip("'"))

    story = re.sub(r"^#+\s*", "", story, flags=re.MULTILINE).strip()

    if not sms_snippet:
        sms_snippet = truncate_sms(
            f"Namaste! {facts['tier']['label']} donor {facts['donor_ref']}: "
            f"{facts['donations_till_date']} donations supporting thalassemia care. "
            f"We need you — Blood Warriors"
        )

    return story, sms_snippet


def generate_donor_impact(donor_id: str, all_records: list[dict]) -> dict:
    donor = find_donor_by_id(donor_id)
    if not donor:
        raise ValueError("Donor not found")
    if not is_donor_record(donor):
        raise ValueError("Impact passport is only available for donors, not patients")

    facts = build_impact_facts(donor, all_records)
    story, sms_snippet = bedrock_generate_impact_story(facts)

    return {
        "donor_id": donor["user_id"],
        "donor_ref": facts["donor_ref"],
        "tier": facts["tier"],
        "facts": facts,
        "story": story,
        "sms_snippet": sms_snippet,
        "generated_at": date.today().isoformat(),
        "source": "Bedrock + live DynamoDB (donations, bridge pairs, patient timelines)",
    }

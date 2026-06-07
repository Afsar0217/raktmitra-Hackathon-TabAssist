"""Shared feature engineering for RaktMitra churn model."""
from __future__ import annotations

from datetime import datetime
from decimal import Decimal

FEATURE_COLUMNS = [
    "calls_to_donations_ratio",
    "total_calls",
    "donations_till_date",
    "frequency_in_days",
    "days_since_last_donation",
    "days_since_last_contacted",
    "days_until_next_eligible",
    "is_regular_donor",
    "is_bridge_donor",
    "cycle_of_donations",
    "has_donated_before",
]

TARGET_COLUMN = "is_inactive"


def _to_float(value, default: float = 0.0) -> float:
    if value is None or value == "":
        return default
    if isinstance(value, Decimal):
        return float(value)
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def _to_int(value, default: int = 0) -> int:
    return int(_to_float(value, default))


def _parse_date(value) -> datetime | None:
    if not value:
        return None
    raw = str(value).strip()
    for fmt in ("%Y-%m-%d", "%Y-%m-%d %H:%M:%S.%f", "%Y-%m-%d %H:%M:%S"):
        try:
            return datetime.strptime(raw, fmt)
        except ValueError:
            continue
    return None


def risk_label_from_score(score: float) -> str:
    if score >= 0.7:
        return "HIGH"
    if score >= 0.4:
        return "MEDIUM"
    return "LOW"


def donor_record_to_features(record: dict, today: datetime | None = None) -> list[float]:
    """Convert a DynamoDB donor item or CSV row dict into model feature vector."""
    today = today or datetime.utcnow()

    last_donation = _parse_date(record.get("last_donation_date"))
    last_contacted = _parse_date(record.get("last_contacted_date"))
    next_eligible = _parse_date(record.get("next_eligible_date"))

    days_since_last_donation = (
        (today - last_donation).days if last_donation else 999
    )
    days_since_last_contacted = (
        (today - last_contacted).days if last_contacted else 999
    )
    days_until_next_eligible = (
        (next_eligible - today).days if next_eligible else -1
    )

    donor_type = str(record.get("donor_type", "") or "")
    role = str(record.get("role", "") or "")
    donated_earlier = str(record.get("donated_earlier", "") or "").lower()

    return [
        _to_float(record.get("calls_to_donations_ratio"), 0.0),
        _to_float(record.get("total_calls"), 0.0),
        _to_float(record.get("donations_till_date"), 0.0),
        _to_float(record.get("frequency_in_days"), 0.0),
        float(days_since_last_donation),
        float(days_since_last_contacted),
        float(days_until_next_eligible),
        1.0 if donor_type == "Regular Donor" else 0.0,
        1.0 if role == "Bridge Donor" else 0.0,
        _to_float(record.get("cycle_of_donations"), 0.0),
        1.0 if donated_earlier == "true" else 0.0,
    ]


def features_to_csv_row(features: list[float]) -> str:
    return ",".join(str(v) for v in features)

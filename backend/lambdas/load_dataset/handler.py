"""
raktmitra-load-dataset
Reads Dataset.csv from S3 and loads all records into raktmitra-donors DynamoDB table.
"""
import csv
import io
import json
import logging
import os
import re
from datetime import datetime
from decimal import Decimal, InvalidOperation

import boto3
from botocore.exceptions import ClientError

logger = logging.getLogger()
logger.setLevel(logging.INFO)

S3_BUCKET = os.environ.get("S3_BUCKET", "raktmitra-data")
S3_KEY = os.environ.get("S3_KEY", "raw/Dataset.csv")
DONORS_TABLE = os.environ.get("DONORS_TABLE", "raktmitra-donors")

DATE_FIELDS = {
    "last_transfusion_date",
    "expected_next_transfusion_date",
    "registration_date",
    "last_contacted_date",
    "last_donation_date",
    "next_eligible_date",
    "last_bridge_donation_date",
}

NUMERIC_FIELDS = {
    "latitude",
    "longitude",
    "quantity_required",
    "donations_till_date",
    "cycle_of_donations",
    "total_calls",
    "frequency_in_days",
    "calls_to_donations_ratio",
}

BOOL_STRING_FIELDS = {"role_status", "bridge_status", "status_of_bridge", "status", "donated_earlier"}

CSV_TO_DYNAMO = {
    "user_id": "user_id",
    "bridge_id": "bridge_id",
    "role": "role",
    "role_status": "role_status",
    "bridge_status": "bridge_status",
    "blood_group": "blood_group",
    "gender": "gender",
    "latitude": "latitude",
    "longitude": "longitude",
    "bridge_gender": "bridge_gender",
    "bridge_blood_group": "bridge_blood_group",
    "quantity_required": "quantity_required",
    "last_transfusion_date": "last_transfusion_date",
    "expected_next_transfusion_date": "expected_next_transfusion_date",
    "registration_date": "registration_date",
    "donor_type": "donor_type",
    "last_contacted_date": "last_contacted_date",
    "last_donation_date": "last_donation_date",
    "next_eligible_date": "next_eligible_date",
    "donations_till_date": "donations_till_date",
    "eligibility_status": "eligibility_status",
    "cycle_of_donations": "cycle_of_donations",
    "total_calls": "total_calls",
    "frequency_in_days": "frequency_in_days",
    "status_of_bridge": "status_of_bridge",
    "status": "status",
    "donated_earlier": "donated_earlier",
    "last_bridge_donation_date": "last_bridge_donation_date",
    "calls_to_donations_ratio": "calls_to_donations_ratio",
    "user_donation_active_status": "user_donation_active_status",
    "inactive_trigger_comment": "inactive_trigger_comment",
}


def clean_id(value: str) -> str:
    if not value:
        return ""
    cleaned = value.strip()
    if cleaned.startswith("\\x"):
        cleaned = cleaned[2:]
    cleaned = re.sub(r"^\\x", "", cleaned)
    return cleaned


def parse_date(value: str) -> str | None:
    if not value or not str(value).strip():
        return None
    raw = str(value).strip()
    for fmt in ("%Y-%m-%d %H:%M:%S.%f", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d"):
        try:
            return datetime.strptime(raw, fmt).date().isoformat()
        except ValueError:
            continue
    return raw


def to_decimal(value) -> Decimal | None:
    if value is None or str(value).strip() == "":
        return None
    try:
        return Decimal(str(value))
    except (InvalidOperation, ValueError):
        return None


def to_int(value) -> int | None:
    dec = to_decimal(value)
    if dec is None:
        return None
    return int(dec)


def normalize_bool_string(value: str) -> str | None:
    if value is None or str(value).strip() == "":
        return None
    lowered = str(value).strip().lower()
    if lowered in {"true", "false"}:
        return lowered
    return str(value).strip()


def transform_row(row: dict) -> dict | None:
    user_id = clean_id(row.get("user_id", ""))
    if not user_id:
        return None

    item = {
        "user_id": user_id,
        "risk_score": Decimal("0"),
        "risk_label": "LOW",
        "outreach_status": "pending",
        "loaded_at": datetime.utcnow().isoformat() + "Z",
    }

    for csv_col, dynamo_col in CSV_TO_DYNAMO.items():
        if csv_col == "user_id":
            continue
        raw = row.get(csv_col, "")
        if raw is None or str(raw).strip() == "":
            continue

        if csv_col in DATE_FIELDS:
            parsed = parse_date(raw)
            if parsed:
                item[dynamo_col] = parsed
        elif csv_col in NUMERIC_FIELDS:
            if csv_col in {"latitude", "longitude", "calls_to_donations_ratio"}:
                dec = to_decimal(raw)
                if dec is not None:
                    item[dynamo_col] = dec
            else:
                num = to_int(raw)
                if num is not None:
                    item[dynamo_col] = num
        elif csv_col in BOOL_STRING_FIELDS:
            normalized = normalize_bool_string(raw)
            if normalized:
                item[dynamo_col] = normalized
        else:
            item[dynamo_col] = str(raw).strip()

    if "bridge_id" in item:
        item["bridge_id"] = clean_id(item["bridge_id"])

    return item


def load_csv_to_dynamodb(csv_text: str, table_name: str) -> int:
    dynamodb = boto3.resource("dynamodb", region_name="us-east-1")
    table = dynamodb.Table(table_name)

    reader = csv.DictReader(io.StringIO(csv_text))
    rows_processed = 0
    skipped = 0
    seen_ids: set[str] = set()
    duplicates = 0

    with table.batch_writer(overwrite_by_pkeys=["user_id"]) as batch:
        for row in reader:
            rows_processed += 1
            item = transform_row(row)
            if not item:
                skipped += 1
                continue
            uid = item["user_id"]
            if uid in seen_ids:
                duplicates += 1
            seen_ids.add(uid)
            batch.put_item(Item=item)

    unique_count = len(seen_ids)
    logger.info(
        "Processed %s rows, %s unique donors, %s duplicates, %s skipped",
        rows_processed,
        unique_count,
        duplicates,
        skipped,
    )
    return {
        "rows_processed": rows_processed,
        "unique_donors": unique_count,
        "duplicate_rows": duplicates,
        "skipped_rows": skipped,
    }


def lambda_handler(event, context):
    logger.info("Starting dataset load from s3://%s/%s", S3_BUCKET, S3_KEY)

    try:
        s3 = boto3.client("s3", region_name="us-east-1")
        response = s3.get_object(Bucket=S3_BUCKET, Key=S3_KEY)
        csv_text = response["Body"].read().decode("utf-8")

        stats = load_csv_to_dynamodb(csv_text, DONORS_TABLE)

        result = {
            "status": "success",
            **stats,
            "source": f"s3://{S3_BUCKET}/{S3_KEY}",
            "table": DONORS_TABLE,
        }
        logger.info("Load complete: %s", json.dumps(result))
        return result

    except ClientError as exc:
        logger.exception("AWS error during dataset load")
        raise RuntimeError(f"Dataset load failed: {exc.response['Error']['Message']}") from exc
    except Exception as exc:
        logger.exception("Unexpected error during dataset load")
        raise RuntimeError(f"Dataset load failed: {exc}") from exc

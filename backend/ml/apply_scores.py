"""
Apply XGBoost risk scores to all donors in DynamoDB.
Runs locally (no SageMaker / no heavy Lambda) — cost-conscious for hackathon accounts.
"""
from __future__ import annotations

import json
import sys
import tempfile
import time
from datetime import datetime
from decimal import Decimal
from pathlib import Path

import boto3
import xgboost as xgb

sys.path.insert(0, str(Path(__file__).resolve().parent))
from features import FEATURE_COLUMNS, donor_record_to_features, risk_label_from_score

REGION = "us-east-1"
BUCKET = "raktmitra-data"
MODEL_KEY = "models/xgboost-churn/xgboost-model"
TABLE = "raktmitra-donors"


def load_model() -> xgb.Booster:
    s3 = boto3.client("s3", region_name=REGION)
    path = tempfile.mktemp(suffix=".bst")
    s3.download_file(BUCKET, MODEL_KEY, path)
    booster = xgb.Booster()
    booster.load_model(path)
    return booster


def scan_donors(table) -> list[dict]:
    items = []
    scan_kwargs = {}
    while True:
        resp = table.scan(**scan_kwargs)
        items.extend(resp.get("Items", []))
        key = resp.get("LastEvaluatedKey")
        if not key:
            break
        scan_kwargs["ExclusiveStartKey"] = key
    return items


def main() -> None:
    print("Loading model from S3...")
    booster = load_model()
    dynamodb = boto3.resource("dynamodb", region_name=REGION)
    table = dynamodb.Table(TABLE)

    print("Scanning donors...")
    donors = [d for d in scan_donors(table) if d.get("role") != "Patient"]
    print(f"Scoring {len(donors)} donors (patients excluded)...")

    scored_at = datetime.utcnow().isoformat() + "Z"
    batch_size = 500
    high = medium = low = 0

    for i in range(0, len(donors), batch_size):
        batch = donors[i : i + batch_size]
        features = [donor_record_to_features(d) for d in batch]
        dmatrix = xgb.DMatrix(features, feature_names=FEATURE_COLUMNS)
        probs = booster.predict(dmatrix)

        with table.batch_writer() as writer:
            for donor, prob in zip(batch, probs):
                score = float(prob)
                label = risk_label_from_score(score)
                if label == "HIGH":
                    high += 1
                elif label == "MEDIUM":
                    medium += 1
                else:
                    low += 1
                item = dict(donor)
                item["risk_score"] = Decimal(str(round(score, 4)))
                item["risk_label"] = label
                item["last_scored_at"] = scored_at
                writer.put_item(Item=item)
        print(f"  Updated {min(i + batch_size, len(donors))}/{len(donors)}", flush=True)

    result = {
        "donors_scored": len(donors),
        "risk_distribution": {"HIGH": high, "MEDIUM": medium, "LOW": low},
        "scored_at": scored_at,
    }
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()

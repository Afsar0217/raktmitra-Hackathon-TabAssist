"""
raktmitra-score-donors
Scores all donors using XGBoost model from S3 and writes risk_score/risk_label to DynamoDB.
Supports SageMaker endpoint (SAGEMAKER_ENDPOINT set) or local model artifact fallback.
"""
import json
import logging
import os
import tempfile
from datetime import datetime
from decimal import Decimal

import boto3
from botocore.exceptions import ClientError

from features import donor_record_to_features, features_to_csv_row, risk_label_from_score

logger = logging.getLogger()
logger.setLevel(logging.INFO)

DONORS_TABLE = os.environ.get("DONORS_TABLE", "raktmitra-donors")
ENDPOINT_NAME = os.environ.get("SAGEMAKER_ENDPOINT", "")
MODEL_BUCKET = os.environ.get("MODEL_BUCKET", "raktmitra-data")
MODEL_KEY = os.environ.get("MODEL_KEY", "models/xgboost-churn/xgboost-model")
BATCH_SIZE = int(os.environ.get("SCORE_BATCH_SIZE", "500"))

_booster = None


def _deserialize_item(item: dict) -> dict:
    result = {}
    for key, value in item.items():
        if "S" in value:
            result[key] = value["S"]
        elif "N" in value:
            num = value["N"]
            result[key] = Decimal(num) if "." in num else int(num)
        elif "BOOL" in value:
            result[key] = value["BOOL"]
        else:
            result[key] = value
    return result


def scan_all_donors(table_name: str) -> list[dict]:
    dynamodb = boto3.client("dynamodb", region_name="us-east-1")
    donors = []
    params = {"TableName": table_name}

    while True:
        response = dynamodb.scan(**params)
        for item in response.get("Items", []):
            donors.append(_deserialize_item(item))
        token = response.get("LastEvaluatedKey")
        if not token:
            break
        params["ExclusiveStartKey"] = token

    return donors


def _load_booster():
    global _booster
    if _booster is not None:
        return _booster

    import xgboost as xgb

    s3 = boto3.client("s3", region_name="us-east-1")
    with tempfile.NamedTemporaryFile(suffix=".bst", delete=False) as tmp:
        s3.download_file(MODEL_BUCKET, MODEL_KEY, tmp.name)
        booster = xgb.Booster()
        booster.load_model(tmp.name)
        _booster = booster
    return _booster


def predict_scores_local(feature_rows: list[list[float]]) -> list[float]:
    import xgboost as xgb

    booster = _load_booster()
    dmatrix = xgb.DMatrix(feature_rows)
    probs = booster.predict(dmatrix)
    return [float(p) for p in probs]


def invoke_endpoint_batch(endpoint_name: str, feature_rows: list[list[float]]) -> list[float]:
    runtime = boto3.client("sagemaker-runtime", region_name="us-east-1")
    payload = "\n".join(features_to_csv_row(row) for row in feature_rows)
    response = runtime.invoke_endpoint(
        EndpointName=endpoint_name,
        ContentType="text/csv",
        Body=payload.encode("utf-8"),
    )
    body = response["Body"].read().decode("utf-8").strip()
    scores = []
    for line in body.splitlines():
        line = line.strip()
        if line:
            scores.append(float(line.split(",")[0]))
    return scores


def predict_batch(feature_rows: list[list[float]]) -> list[float]:
    if ENDPOINT_NAME:
        return invoke_endpoint_batch(ENDPOINT_NAME, feature_rows)
    return predict_scores_local(feature_rows)


def apply_scores(table_name: str, updates: list[tuple[str, float, str]]) -> None:
    dynamodb = boto3.resource("dynamodb", region_name="us-east-1")
    table = dynamodb.Table(table_name)
    scored_at = datetime.utcnow().isoformat() + "Z"

    for user_id, risk_score, risk_label in updates:
        table.update_item(
            Key={"user_id": user_id},
            UpdateExpression="SET risk_score = :rs, risk_label = :rl, last_scored_at = :ls",
            ExpressionAttributeValues={
                ":rs": Decimal(str(round(risk_score, 4))),
                ":rl": risk_label,
                ":ls": scored_at,
            },
        )


def score_donors(table_name: str) -> dict:
    donors = scan_all_donors(table_name)
    logger.info("Scoring %s donors (endpoint=%s, model=s3://%s/%s)", len(donors), ENDPOINT_NAME or "local", MODEL_BUCKET, MODEL_KEY)

    high = medium = low = 0

    for i in range(0, len(donors), BATCH_SIZE):
        batch = donors[i : i + BATCH_SIZE]
        features = [donor_record_to_features(d) for d in batch]
        scores = predict_batch(features)

        if len(scores) != len(batch):
            raise RuntimeError(f"Score mismatch: expected {len(batch)}, got {len(scores)}")

        updates = []
        for donor, score in zip(batch, scores):
            label = risk_label_from_score(score)
            if label == "HIGH":
                high += 1
            elif label == "MEDIUM":
                medium += 1
            else:
                low += 1
            updates.append((donor["user_id"], score, label))

        apply_scores(table_name, updates)

    return {
        "status": "success",
        "donors_scored": len(donors),
        "risk_distribution": {"HIGH": high, "MEDIUM": medium, "LOW": low},
        "scoring_mode": "sagemaker_endpoint" if ENDPOINT_NAME else "local_model_s3",
        "table": table_name,
    }


def lambda_handler(event, context):
    logger.info("Starting donor risk scoring")
    try:
        result = score_donors(DONORS_TABLE)
        logger.info("Scoring complete: %s", json.dumps(result))
        return result
    except ClientError as exc:
        logger.exception("AWS error during scoring")
        raise RuntimeError(exc.response["Error"]["Message"]) from exc
    except Exception as exc:
        logger.exception("Scoring failed")
        raise RuntimeError(str(exc)) from exc

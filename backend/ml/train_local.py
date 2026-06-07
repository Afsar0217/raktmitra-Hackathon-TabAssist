"""
Train XGBoost churn model locally (fallback when SageMaker training quota is 0).
Uses identical features/hyperparameters from PRD Section 7.
Uploads model artifact + metrics to S3.
"""
from __future__ import annotations

import argparse
import json
import tempfile
from pathlib import Path

import boto3
import pandas as pd
import xgboost as xgb
from sklearn.metrics import classification_report, roc_auc_score
from sklearn.model_selection import train_test_split

from features import FEATURE_COLUMNS, TARGET_COLUMN
from preprocess import clean_user_id, preprocess_dataframe

REGION = "us-east-1"
BUCKET = "raktmitra-data"


def train_and_evaluate(df: pd.DataFrame) -> tuple[xgb.Booster, dict]:
    X = df[FEATURE_COLUMNS]
    y = df[TARGET_COLUMN]

    X_train, X_val, y_train, y_val = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    dtrain = xgb.DMatrix(X_train, label=y_train)
    dval = xgb.DMatrix(X_val, label=y_val)

    params = {
        "objective": "binary:logistic",
        "eval_metric": "auc",
        "max_depth": 5,
        "eta": 0.1,
        "subsample": 0.8,
        "colsample_bytree": 0.8,
        "scale_pos_weight": round((len(y) - y.sum()) / max(y.sum(), 1), 2),
        "seed": 42,
    }

    booster = xgb.train(
        params,
        dtrain,
        num_boost_round=200,
        evals=[(dtrain, "train"), (dval, "val")],
        early_stopping_rounds=20,
        verbose_eval=False,
    )

    val_probs = booster.predict(dval)
    val_preds = (val_probs >= 0.5).astype(int)
    auc = float(roc_auc_score(y_val, val_probs))

    metrics = {
        "auc_roc": round(auc, 4),
        "classification_report": classification_report(y_val, val_preds, output_dict=True),
        "hyperparameters": params,
        "train_rows": len(X_train),
        "validation_rows": len(X_val),
        "feature_columns": FEATURE_COLUMNS,
        "training_mode": "local_xgboost",
    }
    return booster, metrics


def upload_artifacts(booster: xgb.Booster, metrics: dict, output_dir: Path) -> None:
    output_dir.mkdir(parents=True, exist_ok=True)
    model_path = output_dir / "xgboost-model"
    metrics_path = output_dir / "training_metrics.json"

    booster.save_model(str(model_path))
    metrics_path.write_text(json.dumps(metrics, indent=2))

    s3 = boto3.client("s3", region_name=REGION)
    prefix = "models/xgboost-churn"
    s3.upload_file(str(model_path), BUCKET, f"{prefix}/xgboost-model")
    s3.upload_file(str(metrics_path), BUCKET, f"{prefix}/training_metrics.json")
    print(f"Uploaded model to s3://{BUCKET}/{prefix}/xgboost-model")
    print(json.dumps(metrics, indent=2))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--input",
        default=str(Path(__file__).resolve().parents[2] / "Dataset.csv"),
    )
    parser.add_argument(
        "--output-dir",
        default=str(Path(__file__).resolve().parent / "output" / "model"),
    )
    args = parser.parse_args()

    raw = pd.read_csv(args.input)
    raw["user_id"] = raw["user_id"].map(clean_user_id)
    raw = raw.drop_duplicates(subset=["user_id"], keep="last")

    processed = preprocess_dataframe(raw)
    booster, metrics = train_and_evaluate(processed)
    upload_artifacts(booster, metrics, Path(args.output_dir))


if __name__ == "__main__":
    main()

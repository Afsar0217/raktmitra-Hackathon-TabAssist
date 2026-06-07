"""
Preprocess Blood Warriors Dataset.csv for SageMaker XGBoost training.
Outputs label-first CSVs (no header) for train and validation channels.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import pandas as pd

from features import FEATURE_COLUMNS, TARGET_COLUMN

DATE_COLS = [
    "last_donation_date",
    "last_contacted_date",
    "next_eligible_date",
]
NUMERIC_COLS = [
    "calls_to_donations_ratio",
    "total_calls",
    "donations_till_date",
    "frequency_in_days",
    "cycle_of_donations",
]


def clean_user_id(value: str) -> str:
    if not value:
        return ""
    cleaned = str(value).strip()
    if cleaned.startswith("\\x"):
        cleaned = cleaned[2:]
    return cleaned


def preprocess_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    today = pd.Timestamp.now().normalize()

    for col in DATE_COLS:
        df[col] = pd.to_datetime(df[col], errors="coerce")

    df["days_since_last_donation"] = (today - df["last_donation_date"]).dt.days.fillna(999)
    df["days_since_last_contacted"] = (today - df["last_contacted_date"]).dt.days.fillna(999)
    df["days_until_next_eligible"] = (df["next_eligible_date"] - today).dt.days.fillna(-1)

    df["is_regular_donor"] = (df["donor_type"] == "Regular Donor").astype(int)
    df["is_bridge_donor"] = (df["role"] == "Bridge Donor").astype(int)
    df["has_donated_before"] = (df["donated_earlier"].astype(str).str.lower() == "true").astype(int)
    df[TARGET_COLUMN] = (df["user_donation_active_status"] == "Inactive").astype(int)

    df[NUMERIC_COLS] = df[NUMERIC_COLS].apply(pd.to_numeric, errors="coerce").fillna(0)

    return df[FEATURE_COLUMNS + [TARGET_COLUMN]]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--input",
        default=str(Path(__file__).resolve().parents[2] / "Dataset.csv"),
    )
    parser.add_argument(
        "--output-dir",
        default=str(Path(__file__).resolve().parent / "output"),
    )
    args = parser.parse_args()

    output_dir = Path(args.output_dir)
    train_dir = output_dir / "train"
    val_dir = output_dir / "validation"
    train_dir.mkdir(parents=True, exist_ok=True)
    val_dir.mkdir(parents=True, exist_ok=True)

    raw = pd.read_csv(args.input)
    raw["user_id"] = raw["user_id"].map(clean_user_id)
    raw = raw.drop_duplicates(subset=["user_id"], keep="last")

    processed = preprocess_dataframe(raw)
    train_df, val_df = train_test_split(processed, test_size=0.2, random_state=42, stratify=processed[TARGET_COLUMN])

    # SageMaker XGBoost: label in first column, no header
    train_out = train_df[[TARGET_COLUMN] + FEATURE_COLUMNS]
    val_out = val_df[[TARGET_COLUMN] + FEATURE_COLUMNS]
    train_out.to_csv(train_dir / "train.csv", index=False, header=False)
    val_out.to_csv(val_dir / "validation.csv", index=False, header=False)

    inactive = int(processed[TARGET_COLUMN].sum())
    active = int(len(processed) - inactive)
    metadata = {
        "feature_columns": FEATURE_COLUMNS,
        "target_column": TARGET_COLUMN,
        "train_rows": len(train_out),
        "validation_rows": len(val_out),
        "unique_donors": len(processed),
        "inactive_count": inactive,
        "active_count": active,
        "scale_pos_weight": round(active / max(inactive, 1), 2),
    }
    (output_dir / "metadata.json").write_text(json.dumps(metadata, indent=2))
    print(json.dumps(metadata, indent=2))


def train_test_split(df, test_size=0.2, random_state=42, stratify=None):
    from sklearn.model_selection import train_test_split as sk_split

    return sk_split(df, test_size=test_size, random_state=random_state, stratify=stratify)


if __name__ == "__main__":
    main()

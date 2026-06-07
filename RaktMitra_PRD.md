# RaktMitra — Product Requirements Document
### AI-Powered Autonomous Blood Donor Retention & Care Coordination System
**Hackathon:** AI for Good 2.0 | Blend360 India | June 6–7, 2026  
**Team:** Hackathon-Team-02  
**AWS Account:** 209556026518 | Region: **us-east-1** (mandatory)  
**Budget:** Stay under $30 hard limit  
**Submission Deadline:** Day 2, 11:00 AM

---

## 0. CURSOR AGENT INSTRUCTIONS

You are building RaktMitra — a full-stack AI system deployed on AWS. Follow this PRD exactly. Every decision (service choice, naming, schema, architecture) is defined here. Do not deviate. When in doubt, refer back to this document. Always use the AWS MCP servers to fetch real documentation before writing AWS-specific code. All infrastructure must be deployed in **us-east-1**. All resource names must be prefixed with `raktmitra-`. Use Python 3.12 for all Lambda functions and backend code. Use React.js for the frontend. This is a 24-hour hackathon — prioritize working over perfect. Build in the order defined in Section 9 (Implementation Phases).

---

## 1. CONTEXT & BACKGROUND

### 1.1 The Organization
**Blood Warriors** is an Indian NGO connecting voluntary blood donors with Thalassemia patients across India. Over 1,00,000 patients require 500–700 transfusions in a lifetime. Their "Blood Bridge" initiative pairs specific repeat donors with specific patients for reliable, recurring transfusions.

### 1.2 The Real Problem
Today, Blood Warriors' coordination is entirely manual:
- Staff call donors one by one before each patient's transfusion
- No system predicts which donors are about to stop donating
- Donors who "quietly disappear" are only discovered during a crisis
- No memory of past interactions — every call starts from scratch
- No automated escalation when a donor doesn't respond
- No learning from failed outreach attempts

### 1.3 The Dataset We Have
**File:** `Dataset.csv` (uploaded to S3)  
**Records:** 7,033 real Blood Warriors donor/patient records  
**Key insight:** 682 donors are **already labeled as inactive** with specific churn reasons:
- "Very limited activity despite multiple calls" — 321 donors
- "Not donated in last 1 year" — 361 donors

This is real labeled training data. No other team has this. Use it.

**Dataset Schema (31 columns):**
```
user_id, bridge_id, role, role_status, bridge_status, blood_group, 
gender, latitude, longitude, bridge_gender, bridge_blood_group, 
quantity_required, last_transfusion_date, expected_next_transfusion_date, 
registration_date, donor_type, last_contacted_date, last_donation_date, 
next_eligible_date, donations_till_date, eligibility_status, 
cycle_of_donations, total_calls, frequency_in_days, status_of_bridge, 
status, donated_earlier, last_bridge_donation_date, calls_to_donations_ratio, 
user_donation_active_status, inactive_trigger_comment
```

**Role breakdown:**
- Emergency Donor: 2,385
- Bridge Donor: 2,061 (matched donor-patient pairs)
- Guest: 2,420
- Volunteer: 83
- Patient: 84

**Blood groups:** O Positive (most common), A Positive, B Positive, AB Positive, O Negative, others

---

## 2. PROBLEM STATEMENT (Official — from Blend360)

> "Build an autonomous, AI-powered blood support network that can coordinate requests, engage the right participants, and manage interactions in real time with minimal manual effort."

### 2.1 What the System MUST Do (judging criteria)
1. Handle multiple workflows through a unified intelligent AI layer
2. Automate outreach, follow-ups, and escalations for donors
3. Track and interpret donor responses to guide next steps
4. React to real-time events and updates
5. Enable **conversational interactions with memory**
6. **Systems must self-manage improvement steps and protocols via failure learning**
7. Provide admins with dashboards and insights
8. Ensure consent-aware, responsible data usage

### 2.2 Three Problem Dimensions
- **AI-Enabled Care Coordination:** Keep all stakeholders connected at the right time
- **Smart Matching & Resource Allocation:** Predict availability and willingness to participate
- **Engagement and Continuity:** Build long-term donor engagement with feedback loops

---

## 3. SOLUTION: RAKTMITRA

### 3.1 One-Line Pitch
*"An autonomous Bedrock AI Agent that predicts donor dropout, matches donors to patients, coordinates personalized outreach, escalates emergencies through an automated workflow, and learns from every failed interaction — all with zero manual effort."*

### 3.2 The Five Capabilities
| Capability | What it does | PS Requirement met |
|---|---|---|
| **PREDICT** | SageMaker churn model scores every donor weekly (0–1 risk score) | "Signals to anticipate willingness to participate" |
| **MATCH** | AI matches eligible donors to patients by blood type + eligibility + proximity | "Smart Matching and Resource Allocation" |
| **CONVERSE** | Bedrock Agent with DynamoDB memory handles multi-turn donor conversations | "Conversational interactions with memory" |
| **ESCALATE** | Step Functions workflow: outreach → wait → escalate → coordinator alert | "Automate outreach, follow-ups, and escalations" |
| **LEARN** | Failed outreach logged → EventBridge triggers weekly retraining → model improves | "Self-manage improvement via failure learning" |

### 3.3 The Core Innovation
**Donor churn prediction on real labeled data.** Instead of reacting to shortages (existing solutions), RaktMitra predicts which donors are about to leave and intervenes 7–14 days before a crisis occurs. The churn model is trained on Blood Warriors' actual 7,033 records — not synthetic data. This is unique and credible.

---

## 4. TECH STACK

### 4.1 Recommended Stack (from Blend360 official guide)
| Layer | Technology |
|---|---|
| Frontend | React.js (deployed via AWS Amplify) |
| Backend | Python 3.12 (FastAPI / Lambda functions) |
| Database | DynamoDB (primary) + S3 (data lake) |
| ML | Amazon SageMaker (XGBoost churn model) |
| AI | Amazon Bedrock — Claude 3.5 Sonnet (agent + messaging) |
| Orchestration | AWS Step Functions + Lambda + API Gateway |
| Events | Amazon EventBridge + Amazon SNS + Amazon SES |
| Monitoring | Amazon CloudWatch |
| Secrets | AWS Secrets Manager |

### 4.2 AWS Services — Full List
**Must use (core):**
- Amazon S3 — dataset storage + model artifacts + static assets
- Amazon DynamoDB — donor records, conversations, failure log
- AWS Lambda — all backend logic (4 agent tools + 3 utility functions)
- Amazon API Gateway — REST API for frontend
- Amazon Bedrock — Claude 3.5 Sonnet for agent + message generation
- Amazon SageMaker — XGBoost churn prediction model
- AWS Step Functions — escalation workflow orchestration
- Amazon EventBridge — scheduled jobs (daily scoring, weekly retraining)
- Amazon SNS — donor alert notifications
- Amazon SES — coordinator email alerts
- AWS Amplify — frontend hosting

**Supporting:**
- AWS Secrets Manager — store any API keys
- Amazon CloudWatch — logs, metrics, dashboards
- IAM — roles and permissions for all services

**NOT using (too expensive / out of scope for 24h):**
- EKS, Kinesis, Redshift, OpenSearch, MWAA, Aurora (overkill for this project)

---

## 5. AWS ARCHITECTURE

### 5.1 Data Flow
```
Dataset.csv (S3)
    ↓
SageMaker Training Job (XGBoost)
    ↓
SageMaker Endpoint: raktmitra-churn-v1
    ↓
EventBridge (daily cron, 6am UTC)
    ↓
Lambda: raktmitra-daily-scorer
    ↓
DynamoDB: raktmitra-donors (updates risk_score per donor)
    ↓
Step Functions: RaktMitra-Escalation-Flow
    ↓ (risk_score > 0.7)
Lambda: raktmitra-send-outreach
    → Bedrock Claude: generate personalized message
    → SNS: raktmitra-donor-alerts → SMS/notification to donor
    ↓ (wait 24h / demo: wait 30s)
Lambda: raktmitra-check-response
    → If responded: update DynamoDB, close loop
    → If no response: escalate to next eligible donor
        → SES email to Blood Warriors coordinator
        → Log to DynamoDB: raktmitra-failure-log
    ↓
EventBridge (weekly, Sunday 2am UTC)
    → Lambda: raktmitra-retrain
    → Read failure-log → generate new training data → SageMaker training job
    → If accuracy improves → swap endpoint
```

### 5.2 Frontend ↔ Backend Flow
```
React Dashboard (Amplify)
    ↓ HTTP
API Gateway: raktmitra-api (us-east-1)
    ↓
Lambda functions:
    - GET /donors → raktmitra-get-donors (DynamoDB scan)
    - GET /risk-scores → raktmitra-get-risk-scores
    - POST /trigger-scoring → starts Step Functions execution
    - POST /agent-chat → invokes Bedrock Agent
    - GET /failure-log → raktmitra-get-failures
    - GET /bridge-matches → raktmitra-get-bridges
```

---

## 6. DATABASE SCHEMA

### 6.1 DynamoDB Table: `raktmitra-donors`
**Partition Key:** `user_id` (String)
```json
{
  "user_id": "string (hashed from dataset)",
  "bridge_id": "string",
  "role": "Emergency Donor | Bridge Donor | Volunteer | Patient | Guest",
  "blood_group": "O Positive | A Positive | B Positive | AB Positive | ...",
  "gender": "Male | Female",
  "latitude": "number",
  "longitude": "number",
  "donor_type": "One-Time Donor | Regular Donor | Other",
  "last_donation_date": "ISO date string",
  "next_eligible_date": "ISO date string",
  "last_contacted_date": "ISO date string",
  "donations_till_date": "number",
  "total_calls": "number",
  "calls_to_donations_ratio": "number",
  "cycle_of_donations": "number",
  "frequency_in_days": "number",
  "eligibility_status": "eligible | not eligible",
  "user_donation_active_status": "Active | Inactive",
  "inactive_trigger_comment": "string",
  "risk_score": "number (0.0–1.0, output of ML model)",
  "risk_label": "HIGH | MEDIUM | LOW",
  "outreach_status": "pending | contacted | responded | escalated | matched",
  "last_scored_at": "ISO datetime string",
  "bridge_blood_group": "string",
  "quantity_required": "number",
  "last_transfusion_date": "ISO date string",
  "expected_next_transfusion_date": "ISO date string"
}
```

### 6.2 DynamoDB Table: `raktmitra-conversations`
**Partition Key:** `user_id` (String) | **Sort Key:** `timestamp` (String)
```json
{
  "user_id": "string",
  "timestamp": "ISO datetime string",
  "session_id": "string (UUID)",
  "direction": "inbound | outbound",
  "message": "string (what was said)",
  "intent": "donation_confirm | donation_decline | reschedule | unknown",
  "agent_response": "string",
  "channel": "chat | sms | email",
  "bedrock_session_id": "string (for memory continuity)"
}
```

### 6.3 DynamoDB Table: `raktmitra-failure-log`
**Partition Key:** `outreach_id` (String)
```json
{
  "outreach_id": "string (UUID)",
  "donor_id": "string",
  "attempt_date": "ISO datetime string",
  "failure_reason": "no_response | declined | ineligible | unreachable",
  "outreach_message": "string (what was sent)",
  "donor_blood_group": "string",
  "donor_risk_score_at_time": "number",
  "escalated_to": "string (next donor user_id)",
  "coordinator_alerted": "boolean",
  "used_for_retraining": "boolean",
  "retraining_batch_id": "string"
}
```

### 6.4 S3 Bucket: `raktmitra-data`
```
raktmitra-data/
├── raw/
│   └── Dataset.csv                    ← original Blood Warriors dataset
├── processed/
│   └── training_data.csv              ← cleaned, feature-engineered for ML
├── models/
│   └── xgboost-churn/                 ← SageMaker model artifacts
└── retraining/
    └── YYYY-MM-DD/                    ← weekly retraining input batches
        └── failure_augmented.csv
```

---

## 7. ML MODEL SPECIFICATION

### 7.1 Model: Donor Churn Prediction
**Algorithm:** XGBoost Binary Classifier (SageMaker built-in container)  
**Framework:** SageMaker built-in XGBoost 1.5-1 (no custom installation needed)  
**Instance:** ml.t3.medium (allowed, ~$0.05/hr)  
**Endpoint name:** `raktmitra-churn-v1`

### 7.2 Features (from Dataset.csv)
```python
FEATURE_COLUMNS = [
    'calls_to_donations_ratio',    # STRONGEST signal — high ratio = many calls, few donations
    'total_calls',                 # Total outreach attempts
    'donations_till_date',         # Total lifetime donations
    'frequency_in_days',           # Typical donation cycle
    'days_since_last_donation',    # CALCULATED: today - last_donation_date
    'days_since_last_contacted',   # CALCULATED: today - last_contacted_date
    'days_until_next_eligible',    # CALCULATED: next_eligible_date - today
    'is_regular_donor',            # ENCODED: donor_type == 'Regular Donor' → 1, else 0
    'is_bridge_donor',             # ENCODED: role == 'Bridge Donor' → 1, else 0
    'cycle_of_donations',          # Number of complete donation cycles
    'has_donated_before',          # ENCODED: donated_earlier == 'true' → 1, else 0
]

TARGET_COLUMN = 'is_inactive'  
# DERIVED: user_donation_active_status == 'Inactive' → 1, else 0
# 682 positive (inactive), ~6351 negative (active) → handle class imbalance with scale_pos_weight
```

### 7.3 Data Preprocessing
```python
import pandas as pd
from datetime import datetime

def preprocess_dataset(df):
    today = datetime.now()
    
    # Calculate derived features
    df['last_donation_date'] = pd.to_datetime(df['last_donation_date'], errors='coerce')
    df['last_contacted_date'] = pd.to_datetime(df['last_contacted_date'], errors='coerce')
    df['next_eligible_date'] = pd.to_datetime(df['next_eligible_date'], errors='coerce')
    
    df['days_since_last_donation'] = (today - df['last_donation_date']).dt.days.fillna(999)
    df['days_since_last_contacted'] = (today - df['last_contacted_date']).dt.days.fillna(999)
    df['days_until_next_eligible'] = (df['next_eligible_date'] - today).dt.days.fillna(-1)
    
    # Encode categoricals
    df['is_regular_donor'] = (df['donor_type'] == 'Regular Donor').astype(int)
    df['is_bridge_donor'] = (df['role'] == 'Bridge Donor').astype(int)
    df['has_donated_before'] = (df['donated_earlier'] == 'true').astype(int)
    
    # Target
    df['is_inactive'] = (df['user_donation_active_status'] == 'Inactive').astype(int)
    
    # Fill numeric nulls
    numeric_cols = ['calls_to_donations_ratio', 'total_calls', 'donations_till_date',
                    'frequency_in_days', 'cycle_of_donations']
    df[numeric_cols] = df[numeric_cols].apply(pd.to_numeric, errors='coerce').fillna(0)
    
    return df[FEATURE_COLUMNS + ['is_inactive']]

# Class imbalance: 682 inactive / 6351 active = ratio ~9.3
# Set scale_pos_weight = 9.3 in XGBoost hyperparameters
```

### 7.4 SageMaker Training Script
```python
# File: train.py — upload this to S3, used by SageMaker training job
import argparse, os, json
import pandas as pd
import xgboost as xgb
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, roc_auc_score

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--max-depth', type=int, default=5)
    parser.add_argument('--eta', type=float, default=0.1)
    parser.add_argument('--n-estimators', type=int, default=200)
    parser.add_argument('--scale-pos-weight', type=float, default=9.3)
    parser.add_argument('--model-dir', type=str, default=os.environ['SM_MODEL_DIR'])
    parser.add_argument('--train', type=str, default=os.environ['SM_CHANNEL_TRAIN'])
    args = parser.parse_args()

    df = pd.read_csv(os.path.join(args.train, 'training_data.csv'))
    X = df.drop('is_inactive', axis=1)
    y = df['is_inactive']
    
    X_train, X_val, y_train, y_val = train_test_split(X, y, test_size=0.2, random_state=42)
    
    model = xgb.XGBClassifier(
        max_depth=args.max_depth,
        learning_rate=args.eta,
        n_estimators=args.n_estimators,
        scale_pos_weight=args.scale_pos_weight,
        use_label_encoder=False,
        eval_metric='auc',
        random_state=42
    )
    model.fit(X_train, y_train, eval_set=[(X_val, y_val)], early_stopping_rounds=20)
    
    preds = model.predict(X_val)
    print(classification_report(y_val, preds))
    print(f"AUC-ROC: {roc_auc_score(y_val, model.predict_proba(X_val)[:, 1]):.4f}")
    
    model.save_model(os.path.join(args.model_dir, 'xgboost-model'))
```

### 7.5 Inference — Risk Scoring Lambda
When the scoring Lambda calls the endpoint, it sends donor features and receives a probability:
```python
# risk_score = probability of being inactive (0.0 = definitely active, 1.0 = definitely churning)
# risk_label assignment:
if risk_score >= 0.7:   risk_label = "HIGH"    # trigger outreach
elif risk_score >= 0.4: risk_label = "MEDIUM"  # monitor
else:                   risk_label = "LOW"     # healthy
```

---

## 8. BEDROCK AGENT SPECIFICATION

### 8.1 Agent Configuration
```
Name: RaktMitra-Agent
Model: anthropic.claude-3-5-sonnet-20241022-v2:0 (us-east-1)
```

### 8.2 Agent System Prompt
```
You are RaktMitra, the autonomous blood donation coordinator for Blood Warriors India — 
a foundation that connects voluntary donors with Thalassemia patients.

Your mission: Ensure no Thalassemia patient ever misses a transfusion due to a donor shortage.

You have access to real-time tools to:
- Score donor churn risk (who is about to stop donating)
- Match eligible donors to patients by blood group and location
- Send personalized outreach messages to at-risk donors
- Log failed outreach attempts to learn and improve

Communication style:
- Speak in English by default; switch to Hindi if the user writes in Hindi
- Be empathetic and warm — donors are volunteers, not employees
- Be urgent but not alarming when patient need is high
- Always mention the patient's blood type need, not the donor's obligation
- Keep messages under 160 characters for SMS compatibility

Memory: You remember every previous conversation. Reference past interactions naturally.
Consent: Never share patient names or personal data. Use only anonymized references.
Escalation: If no eligible donor is found within 30 minutes, alert the coordinator immediately.
```

### 8.3 Agent Action Groups (Lambda Tools)

#### Tool 1: `score-donor-risk`
```python
# Lambda: raktmitra-score-donor-risk
# Input: { "donor_id": "string" } OR { "blood_group": "string", "limit": 10 }
# Output: { "donors": [{ "donor_id", "risk_score", "risk_label", "blood_group", "next_eligible_date" }] }
# Calls: SageMaker endpoint raktmitra-churn-v1
# Also queries: DynamoDB raktmitra-donors
```

#### Tool 2: `match-donor-to-patient`
```python
# Lambda: raktmitra-match-donor
# Input: { "patient_blood_group": "string", "quantity_needed": number, "urgency": "emergency|standard" }
# Output: { "matches": [{ "donor_id", "blood_group", "eligibility_status", "next_eligible_date", "risk_score", "donations_till_date" }] }
# Logic: Query DynamoDB by blood_group + eligibility_status == 'eligible' + risk_label != 'HIGH'
# Sort by: lowest risk_score first (most reliable donors first)
```

#### Tool 3: `send-donor-outreach`
```python
# Lambda: raktmitra-send-outreach
# Input: { "donor_id": "string", "patient_blood_group": "string", "urgency": "string", "context": "string" }
# Steps:
#   1. Fetch donor details from DynamoDB
#   2. Call Bedrock Claude to generate personalized message:
#      "Generate an SMS message for a blood donor. Donor: {donor_type}, donated {donations_till_date} times,
#       last donated {days_since} days ago. Need: {blood_group} blood. Urgency: {urgency}. 
#       Keep under 160 chars. Warm, not pushy."
#   3. Publish to SNS topic raktmitra-donor-alerts
#   4. Log to raktmitra-conversations in DynamoDB
# Output: { "message_sent": true, "message": "string", "outreach_id": "uuid" }
```

#### Tool 4: `log-failed-outreach`
```python
# Lambda: raktmitra-log-failure
# Input: { "outreach_id": "string", "donor_id": "string", "failure_reason": "string" }
# Steps:
#   1. Write to DynamoDB raktmitra-failure-log
#   2. Update donor record: outreach_status = "escalated"
#   3. Publish escalation event to EventBridge
# Output: { "logged": true, "will_retrain": boolean }
```

---

## 9. STEP FUNCTIONS WORKFLOW

### 9.1 State Machine: `RaktMitra-Escalation-Flow`
```json
{
  "Comment": "RaktMitra autonomous donor outreach and escalation",
  "StartAt": "ScoreAllDonors",
  "States": {
    "ScoreAllDonors": {
      "Type": "Task",
      "Resource": "arn:aws:lambda:us-east-1:209556026518:function:raktmitra-daily-scorer",
      "Next": "FilterHighRisk"
    },
    "FilterHighRisk": {
      "Type": "Task",
      "Resource": "arn:aws:lambda:us-east-1:209556026518:function:raktmitra-filter-risk",
      "Next": "SendOutreachParallel"
    },
    "SendOutreachParallel": {
      "Type": "Map",
      "ItemsPath": "$.high_risk_donors",
      "MaxConcurrency": 5,
      "Iterator": {
        "StartAt": "SendOutreach",
        "States": {
          "SendOutreach": {
            "Type": "Task",
            "Resource": "arn:aws:lambda:us-east-1:209556026518:function:raktmitra-send-outreach",
            "Next": "WaitForResponse"
          },
          "WaitForResponse": {
            "Type": "Wait",
            "Seconds": 86400,
            "Comment": "Wait 24h (use 30 for demo mode)",
            "Next": "CheckDonorResponse"
          },
          "CheckDonorResponse": {
            "Type": "Task",
            "Resource": "arn:aws:lambda:us-east-1:209556026518:function:raktmitra-check-response",
            "Next": "DidRespond"
          },
          "DidRespond": {
            "Type": "Choice",
            "Choices": [
              {
                "Variable": "$.responded",
                "BooleanEquals": true,
                "Next": "MatchConfirmed"
              }
            ],
            "Default": "EscalateToNextDonor"
          },
          "MatchConfirmed": {
            "Type": "Task",
            "Resource": "arn:aws:lambda:us-east-1:209556026518:function:raktmitra-confirm-match",
            "End": true
          },
          "EscalateToNextDonor": {
            "Type": "Task",
            "Resource": "arn:aws:lambda:us-east-1:209556026518:function:raktmitra-escalate",
            "Comment": "Find next eligible donor, alert coordinator via SES, log failure",
            "End": true
          }
        }
      },
      "Next": "WorkflowComplete"
    },
    "WorkflowComplete": {
      "Type": "Succeed"
    }
  }
}
```

---

## 10. LAMBDA FUNCTIONS — FULL LIST

| Function Name | Trigger | Purpose |
|---|---|---|
| `raktmitra-load-dataset` | Manual (once) | Load Dataset.csv from S3 → DynamoDB |
| `raktmitra-daily-scorer` | EventBridge daily 6am | Score all donors via SageMaker |
| `raktmitra-filter-risk` | Step Functions | Return donors with risk_score > 0.7 |
| `raktmitra-send-outreach` | Step Functions + Agent | Generate message via Bedrock, publish to SNS |
| `raktmitra-check-response` | Step Functions | Check DynamoDB for donor response |
| `raktmitra-confirm-match` | Step Functions | Update donor-patient match as confirmed |
| `raktmitra-escalate` | Step Functions | Find next donor, SES alert, log failure |
| `raktmitra-retrain` | EventBridge weekly Sunday | Read failure log, trigger SageMaker training job |
| `raktmitra-score-donor-risk` | Bedrock Agent | Tool: score a specific donor or blood group |
| `raktmitra-match-donor` | Bedrock Agent | Tool: match donors to a patient need |
| `raktmitra-log-failure` | Bedrock Agent | Tool: log failed outreach |
| `raktmitra-get-donors` | API Gateway GET /donors | Dashboard: get all donor records |
| `raktmitra-get-risk-scores` | API Gateway GET /risk-scores | Dashboard: get scored donors |
| `raktmitra-get-bridges` | API Gateway GET /bridges | Dashboard: get bridge matches |
| `raktmitra-get-failures` | API Gateway GET /failures | Dashboard: get failure log |
| `raktmitra-agent-chat` | API Gateway POST /chat | Dashboard: invoke Bedrock Agent |
| `raktmitra-trigger-scoring` | API Gateway POST /trigger | Dashboard: manually start Step Functions |

**Lambda defaults for ALL functions:**
- Runtime: Python 3.12
- Architecture: arm64
- Memory: 256 MB
- Timeout: 60 seconds (NOT the default 3s)
- IAM Role: `raktmitra-lambda-role` (see Section 11)

---

## 11. IAM ROLE SPECIFICATION

### `raktmitra-lambda-role` — attach these managed policies:
```
AmazonDynamoDBFullAccess
AmazonS3FullAccess
AmazonSageMakerFullAccess
AmazonSNSFullAccess
AmazonSESFullAccess
AmazonBedrockFullAccess
AWSStepFunctionsFullAccess
CloudWatchLogsFullAccess
SecretsManagerReadWrite
AmazonEventBridgeFullAccess
```

> This is a hackathon — use FullAccess policies for speed. Scope down in production.

---

## 12. EVENTBRIDGE RULES

### Rule 1: Daily Scoring
```
Name: raktmitra-daily-scorer-rule
Schedule: cron(0 6 * * ? *)   # Every day at 6:00 AM UTC
Target: Lambda raktmitra-daily-scorer
Input: { "mode": "daily" }
```

### Rule 2: Weekly Retraining
```
Name: raktmitra-weekly-retrain-rule
Schedule: cron(0 2 ? * SUN *)  # Every Sunday at 2:00 AM UTC
Target: Lambda raktmitra-retrain
Input: { "mode": "weekly_retrain" }
```

---

## 13. SNS & SES CONFIGURATION

### SNS Topic: `raktmitra-donor-alerts`
- Type: Standard
- Used for: Donor outreach notifications (simulated SMS for demo)
- Subscription: Email (your email) for demo purposes

### SES Configuration:
- Verify sender: `raktmitra@<your-domain>` or use your personal email
- Verify recipient: coordinator's email
- Used for: Escalation alerts to Blood Warriors coordinator
- Template name: `raktmitra-escalation-alert`
  ```
  Subject: 🚨 Blood Request Escalation — {blood_group} needed
  Body: A donor did not respond to outreach. Patient needs {blood_group} blood by {date}.
        Next eligible donor has been identified: {donor_ref}.
        Action required: Confirm bridge match in RaktMitra dashboard.
        Dashboard: {dashboard_url}
  ```

---

## 14. FRONTEND SPECIFICATION

### 14.1 Setup
```
Framework: React.js (Vite + React 18)
Styling: Tailwind CSS
Hosting: AWS Amplify (connect to GitHub repo)
Charts: recharts
HTTP: axios
```

### 14.2 Color System
```css
--color-primary: #1C1C3A;      /* Dark navy — headers, sidebar */
--color-accent: #00BFA6;        /* Teal — active states, CTAs */
--color-danger: #E24B4A;        /* Red — HIGH risk donors */
--color-warning: #EF9F27;       /* Amber — MEDIUM risk */
--color-success: #1D9E75;       /* Green — LOW risk, confirmed */
--color-bg: #F8F9FC;            /* Light background */
--color-surface: #FFFFFF;       /* Cards */
--color-text: #1C1C3A;          /* Primary text */
--color-text-secondary: #64748B; /* Secondary text */
```

### 14.3 Pages & Components

#### Page 1: Dashboard `/`
- **Header:** RaktMitra logo + "AI for Good 2.0 | Blood Warriors" + "Run Scoring" button
- **Stat cards row (4 cards):**
  - Total Donors (from DynamoDB count)
  - HIGH Risk Donors (risk_score > 0.7)
  - Active Bridges (bridge matches)
  - Outreach Success Rate (responded / total contacted %)
- **Risk Distribution Chart:** Recharts bar chart — count by risk_label (HIGH/MEDIUM/LOW) broken down by blood_group
- **Donor Risk Table:** Columns: Blood Group | Donor Type | Risk Score (color-coded pill) | Last Donation | Next Eligible | Outreach Status | Action button
  - Color coding: RED pill for HIGH, AMBER for MEDIUM, GREEN for LOW
  - "Contact" button calls POST /chat with donor context
- **"Run Scoring" button:** POST /trigger → starts Step Functions execution, shows loading spinner

#### Page 2: Agent Chat `/chat`
- Split layout: left = chat interface, right = donor context panel
- Chat input with "Ask RaktMitra..." placeholder
- Suggested prompts (clickable chips):
  - "Who are the highest risk O+ donors right now?"
  - "Find eligible B+ donors for a patient needing transfusion in 5 days"
  - "Why is this donor showing high risk?"
  - "Send outreach to the top 3 A+ donors"
- Message bubbles: user (right, teal), agent (left, navy)
- Shows agent's tool calls in a collapsible section (e.g., "Called match-donor-to-patient")
- Memory indicator: shows session_id and "Memory active" badge

#### Page 3: Bridge Matches `/bridges`
- Table of all Bridge Donor records from dataset
- Columns: Bridge ID | Patient Blood Group | Donor Blood Group | Quantity | Last Transfusion | Next Transfusion | Bridge Status | Risk Score
- Filter by blood group dropdown
- "Expected Soon" filter — shows bridges with next_transfusion_date within 7 days

#### Page 4: Failure Log & Learning `/learning`
- Header: "Self-Improvement Engine"
- Table: Outreach ID | Donor | Failure Reason | Date | Escalated To | Used for Retraining
- "Trigger Retraining" button (calls raktmitra-retrain Lambda directly)
- Model Performance panel:
  - Current model: raktmitra-churn-v1
  - AUC-ROC score
  - Total failures logged
  - Last retrain date
- Timeline: shows retraining events as a vertical list

#### Page 5: CloudWatch Metrics (embed or link) `/monitoring`
- Embed CloudWatch dashboard iframe OR link to it
- Key metrics to show:
  - Lambda invocations (last 24h)
  - Bedrock token usage
  - SageMaker endpoint latency
  - Donors contacted today
  - Escalations triggered

### 14.4 API Calls from Frontend
```javascript
const API_BASE = process.env.REACT_APP_API_URL; // API Gateway invoke URL

// Get all donors with risk scores
GET  ${API_BASE}/donors
GET  ${API_BASE}/risk-scores
GET  ${API_BASE}/bridges
GET  ${API_BASE}/failures

// Actions
POST ${API_BASE}/trigger     body: { mode: "demo" }
POST ${API_BASE}/chat        body: { message: string, session_id: string }
```

---

## 15. API GATEWAY SPECIFICATION

```
API Name: raktmitra-api
Type: HTTP API (NOT REST API — cheaper, faster)
CORS: Allow origin * (for hackathon)

Routes:
GET  /donors           → Lambda: raktmitra-get-donors
GET  /risk-scores      → Lambda: raktmitra-get-risk-scores
GET  /bridges          → Lambda: raktmitra-get-bridges
GET  /failures         → Lambda: raktmitra-get-failures
POST /trigger          → Lambda: raktmitra-trigger-scoring
POST /chat             → Lambda: raktmitra-agent-chat
```

---

## 16. IMPLEMENTATION PHASES (24-HOUR PLAN)

### Phase 1 — Infrastructure Setup [Hour 0–1]
- [ ] AWS login, password change, MFA setup
- [ ] Region set to us-east-1
- [ ] Bedrock model access: enable Claude 3.5 Sonnet + Haiku
- [ ] Create S3 bucket: `raktmitra-data`
- [ ] Upload Dataset.csv to `s3://raktmitra-data/raw/Dataset.csv`
- [ ] Create IAM role: `raktmitra-lambda-role` with all policies from Section 11
- [ ] Create 3 DynamoDB tables (schema from Section 6)
- [ ] Create SNS topic: `raktmitra-donor-alerts`
- [ ] Verify SES email address

### Phase 2 — Data Loading [Hour 1–2]
- [ ] Write and deploy Lambda: `raktmitra-load-dataset`
- [ ] Run it — loads all 7,033 records from S3 CSV into DynamoDB
- [ ] Verify in DynamoDB console: records are there
- [ ] Write preprocessing script — generates `processed/training_data.csv`

### Phase 3 — SageMaker ML Model [Hour 2–5]
- [ ] Open SageMaker Studio → New notebook (ml.t3.medium, Data Science 3.0 kernel)
- [ ] Run preprocessing → save training_data.csv to S3
- [ ] Train XGBoost model (script from Section 7.4)
- [ ] Evaluate: print classification_report, AUC-ROC
- [ ] Deploy endpoint: `raktmitra-churn-v1`
- [ ] Test endpoint: send one donor's features → get probability back

### Phase 4 — Core Lambda Functions [Hour 5–8]
- [ ] `raktmitra-daily-scorer` — reads all donors, calls SageMaker, updates DynamoDB
- [ ] `raktmitra-filter-risk` — returns donors with risk_score > 0.7
- [ ] `raktmitra-send-outreach` — calls Bedrock for message, publishes to SNS
- [ ] `raktmitra-check-response` — checks DynamoDB for response
- [ ] `raktmitra-escalate` — finds next donor, SES email, logs failure
- [ ] Run `raktmitra-daily-scorer` manually — verify risk scores appear in DynamoDB

### Phase 5 — Bedrock Agent [Hour 8–11]
- [ ] Create Bedrock Agent with system prompt from Section 8.2
- [ ] Add 4 action groups (Section 8.3)
- [ ] Deploy all 4 agent tool Lambdas
- [ ] Test agent in Bedrock console: "Who are the highest risk O+ donors?"
- [ ] Test memory: ask a follow-up without restating context

### Phase 6 — Step Functions + EventBridge [Hour 11–14]
- [ ] Create state machine: `RaktMitra-Escalation-Flow` (JSON from Section 9)
- [ ] Test execution with demo mode (Wait: 30 seconds instead of 86400)
- [ ] Create EventBridge rule: daily scorer
- [ ] Create EventBridge rule: weekly retrain
- [ ] Write `raktmitra-retrain` Lambda

### Phase 7 — API Gateway [Hour 14–15]
- [ ] Create HTTP API: `raktmitra-api`
- [ ] Add all routes from Section 15
- [ ] Enable CORS
- [ ] Test each endpoint with curl / Postman
- [ ] Note down invoke URL for frontend

### Phase 8 — React Frontend [Hour 15–20]
- [ ] `npx create-vite@latest raktmitra-dashboard -- --template react`
- [ ] Install: `npm install axios recharts tailwindcss`
- [ ] Set `REACT_APP_API_URL` to API Gateway URL
- [ ] Build all 5 pages from Section 14.3
- [ ] Connect to GitHub repo
- [ ] Deploy via AWS Amplify
- [ ] Test live URL

### Phase 9 — Integration & Polish [Hour 20–22]
- [ ] End-to-end flow test: Dashboard → Run Scoring → Check DynamoDB → Chat with Agent
- [ ] Verify CloudWatch logs for each Lambda
- [ ] Set up CloudWatch alarms (Lambda errors > 3)
- [ ] Demo scenario walkthrough (Section 17)
- [ ] Cost check: stay under $30

### Phase 10 — Demo Prep [Hour 22–24]
- [ ] Prepare demo script (Section 17)
- [ ] Screenshot every working component
- [ ] Ensure GitHub repo is clean and public
- [ ] Prepare checkpoint presentation (Section 17)

---

## 17. DEMO SCRIPT

### 17.1 The 60-Second Demo Story
> "A Thalassemia patient connected to Blood Warriors needs O+ blood in 72 hours. Watch RaktMitra handle the entire coordination autonomously."

**Step 1 — Open Dashboard**
- Show stat cards: "682 donors are at high risk of churning. Our model identified this from 7,033 real Blood Warriors records."

**Step 2 — Risk Table**
- Filter by O+ blood group. Show 3 donors in RED (HIGH risk). Explain: "These donors haven't donated in 11+ months. Without intervention, they disappear."

**Step 3 — Click "Run Scoring"**
- Step Functions execution starts. Show the state machine visualization lighting up in real time.

**Step 4 — Agent Chat**
- Type: "Find the best O+ donors for a patient needing transfusion in 3 days"
- Agent responds: lists 3 eligible donors with risk scores, recommends the lowest-risk one
- Type: "Send outreach to Donor 1"
- Agent calls send-donor-outreach tool, generates personalized message, publishes to SNS
- Show SNS → email arrives in inbox with the generated message

**Step 5 — Simulate No Response (demo mode)**
- Wait 30 seconds. Escalation Lambda fires.
- SES email arrives: "🚨 Donor did not respond. Escalated to next eligible donor."

**Step 6 — Failure Log**
- Navigate to Learning page. Show the failed outreach now logged.
- "Next Sunday at 2am, EventBridge will trigger a retraining job using this failure data. The model learns. The system gets smarter."

**Step 7 — Memory Demo**
- Go back to chat. Type: "What was the last outreach we discussed?"
- Agent references the O+ donor conversation from Step 4. "This is persistent conversational memory — it remembers across sessions."

### 17.2 Checkpoint 1 (Day 1, 4:00 PM) — Show These
1. DynamoDB console: 7,033 real records loaded
2. SageMaker: training complete, accuracy/AUC metrics visible
3. Bedrock Agent: working response in console
4. Architecture diagram

### 17.3 Checkpoint 2 (Day 2, 9:00 AM) — Show These
1. Live dashboard with all donor risk scores
2. Agent chat with memory working
3. Step Functions execution (show the visual diagram running)
4. Failure log with at least 1 entry
5. Full end-to-end demo scenario

---

## 18. CURSOR AGENT PROMPTS (USE THESE DURING BUILD)

### Setup Infrastructure
```
Using the AWS IaC MCP server, help me create these resources in us-east-1:
1. S3 bucket named raktmitra-data (private, versioning enabled)
2. DynamoDB table raktmitra-donors (PK: user_id String, billing: PAY_PER_REQUEST)
3. DynamoDB table raktmitra-conversations (PK: user_id String, SK: timestamp String)
4. DynamoDB table raktmitra-failure-log (PK: outreach_id String)
5. SNS topic named raktmitra-donor-alerts (Standard type)
6. IAM role named raktmitra-lambda-role with policies: AmazonDynamoDBFullAccess, 
   AmazonS3FullAccess, AmazonSageMakerFullAccess, AmazonSNSFullAccess, 
   AmazonSESFullAccess, AmazonBedrockFullAccess, AWSStepFunctionsFullAccess,
   CloudWatchLogsFullAccess, SecretsManagerReadWrite, AmazonEventBridgeFullAccess
Show me the AWS CLI or CDK commands to create all of these.
```

### Load Dataset
```
Write a Python Lambda function named raktmitra-load-dataset that:
1. Reads Dataset.csv from S3 bucket raktmitra-data, key raw/Dataset.csv
2. Preprocesses it: parse dates, fill nulls, encode categoricals as defined in the PRD
3. Loads all 7033 records into DynamoDB table raktmitra-donors
4. Maps CSV columns to DynamoDB schema exactly as in PRD Section 6.1
5. Use batch_writer for efficiency (25 items per batch)
6. Returns count of records loaded
Use boto3, Python 3.12, handle all exceptions with CloudWatch logging.
```

### ML Model
```
In SageMaker Studio, write a complete notebook that:
1. Reads s3://raktmitra-data/raw/Dataset.csv
2. Runs preprocessing from PRD Section 7.3 — calculate days_since_last_donation, 
   days_since_last_contacted, days_until_next_eligible, encode categoricals
3. Creates target: is_inactive = 1 if user_donation_active_status == 'Inactive'
4. Trains XGBoost with scale_pos_weight=9.3 (class imbalance fix)
5. Saves training_data.csv to s3://raktmitra-data/processed/training_data.csv
6. Uses SageMaker built-in XGBoost container (no custom install)
7. Deploys endpoint named raktmitra-churn-v1 on ml.t3.medium instance
8. Tests the endpoint with 3 sample donors
9. Prints AUC-ROC score
```

### Bedrock Agent
```
Using AWS documentation MCP server, help me create a Bedrock Agent called 
RaktMitra-Agent with:
- Model: anthropic.claude-3-5-sonnet-20241022-v2:0
- System prompt from PRD Section 8.2
- 4 action groups linking to Lambda functions:
  1. score-donor-risk → raktmitra-score-donor-risk
  2. match-donor-to-patient → raktmitra-match-donor
  3. send-donor-outreach → raktmitra-send-outreach
  4. log-failed-outreach → raktmitra-log-failure
Show me the exact steps and boto3 code to create this agent and invoke it.
```

### Fix Any Error
```
I got this AWS error: [paste error here]
Using the AWS documentation MCP server, find the exact IAM permission 
or configuration fix needed. Show me the exact policy statement and code change.
```

### Frontend
```
Create a React dashboard for RaktMitra using Vite + React 18 + Tailwind CSS + recharts.
API base URL is stored in process.env.REACT_APP_API_URL.
Build all 5 pages from PRD Section 14.3:
1. Dashboard with stat cards, risk chart, donor table with color-coded risk pills
2. Agent Chat with memory session_id
3. Bridge Matches table
4. Failure Log & Learning page  
5. Monitoring page
Color scheme from PRD Section 14.2. Deploy to AWS Amplify.
```

---

## 19. COST GUARD RAILS

| Service | Estimated Cost | Action if high |
|---|---|---|
| SageMaker ml.t3.medium endpoint | ~$0.05/hr | **Delete after demo** |
| Bedrock Claude 3.5 Sonnet | ~$0.015/1000 tokens | Use Haiku for testing |
| DynamoDB (7k records) | ~$0.0001/hr | Free tier covers this |
| Lambda (all functions) | ~$0.00 | Free tier covers this |
| Amplify (frontend) | ~$0.00 | Free tier covers this |
| S3 (dataset + artifacts) | ~$0.01 | Negligible |
| SNS + SES | ~$0.01 | Negligible |

**Critical:** After demo, run this cleanup:
```python
import boto3
sm = boto3.client('sagemaker', region_name='us-east-1')
sm.delete_endpoint(EndpointName='raktmitra-churn-v1')
```

---

## 20. JUDGING CRITERIA ALIGNMENT

| Judge criterion | How RaktMitra satisfies it |
|---|---|
| Innovation & Uniqueness | Only team using churn prediction on real labeled donor data; Bedrock Agent with failure-learning loop |
| Technical Implementation | SageMaker + Bedrock Agent + Step Functions + 17 Lambda functions + EventBridge — full AWS stack |
| Problem Alignment | Explicitly maps to all 3 PS themes: Care Coordination, Smart Matching, Engagement & Continuity |
| Real Data Usage | 7,033 real Blood Warriors records, 682 pre-labeled inactive donors — no synthetic data |
| Impact on Blood Warriors | Eliminates manual coordinator calls; predicts shortages 7–14 days in advance; scales to any city |
| Demo Quality | Live dashboard + agent chat + Step Functions visual + SNS notification received on phone |

---

## 21. RESOURCE NAMING CONVENTION

All resources follow: `raktmitra-{resource-type}` pattern

| Resource | Name |
|---|---|
| S3 Bucket | `raktmitra-data` |
| DynamoDB Tables | `raktmitra-donors`, `raktmitra-conversations`, `raktmitra-failure-log` |
| Lambda Functions | `raktmitra-{function-name}` (see Section 10) |
| SageMaker Endpoint | `raktmitra-churn-v1` |
| Bedrock Agent | `RaktMitra-Agent` |
| Step Functions | `RaktMitra-Escalation-Flow` |
| API Gateway | `raktmitra-api` |
| SNS Topic | `raktmitra-donor-alerts` |
| IAM Role | `raktmitra-lambda-role` |
| Amplify App | `raktmitra-dashboard` |
| EventBridge Rules | `raktmitra-daily-scorer-rule`, `raktmitra-weekly-retrain-rule` |

---

## 22. GITHUB REPOSITORY STRUCTURE

```
raktmitra/
├── README.md                         ← Project overview + demo link
├── PRD.md                            ← This document
├── infrastructure/
│   ├── cdk_stack.py                  ← CDK stack (if using CDK)
│   └── setup_commands.sh             ← All AWS CLI setup commands
├── ml/
│   ├── preprocess.py                 ← Dataset preprocessing
│   ├── train.py                      ← SageMaker training script
│   └── sagemaker_notebook.ipynb      ← Full training notebook
├── lambdas/
│   ├── raktmitra-load-dataset/
│   │   └── lambda_function.py
│   ├── raktmitra-daily-scorer/
│   │   └── lambda_function.py
│   ├── raktmitra-send-outreach/
│   │   └── lambda_function.py
│   ├── raktmitra-match-donor/
│   │   └── lambda_function.py
│   ├── raktmitra-escalate/
│   │   └── lambda_function.py
│   ├── raktmitra-retrain/
│   │   └── lambda_function.py
│   └── [... all other lambdas]
├── step-functions/
│   └── escalation-flow.json          ← State machine definition
├── frontend/
│   ├── package.json
│   ├── src/
│   │   ├── App.jsx
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx
│   │   │   ├── AgentChat.jsx
│   │   │   ├── BridgeMatches.jsx
│   │   │   ├── FailureLog.jsx
│   │   │   └── Monitoring.jsx
│   │   └── components/
│   │       ├── DonorRiskTable.jsx
│   │       ├── RiskChart.jsx
│   │       ├── StatCard.jsx
│   │       └── ChatBubble.jsx
│   └── public/
└── docs/
    ├── architecture-diagram.png
    └── demo-screenshots/
```

---

*Last updated: June 6, 2026 | RaktMitra v1.0 | AI for Good 2.0 Hackathon*  
*Build with purpose. Ship with impact. Every donor who stays is a life that continues.*

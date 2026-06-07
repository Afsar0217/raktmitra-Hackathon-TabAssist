# RaktMitra — Blood Warriors AI Coordinator

AI-powered blood donor coordination platform for **Blood Warriors** (Thalassemia care, India). Built for the AWS Hackathon / TabAssist track.

**Live demo**
- Frontend: https://main.d2q2cp4b8ncgcz.amplifyapp.com
- API: `https://dw7ac4y4u6.execute-api.us-east-1.amazonaws.com/prod`

> Pushing this repo to GitHub does **not** change your live AWS deployment. Production runs on your AWS account until you redeploy with the scripts below.

## Features

- **Donor registry** — risk scores (XGBoost), eligibility, SMS outreach
- **Patient timeline** — transfusion countdown, bridge pair health, backup coordination
- **Blood requests** — prioritized donor matching
- **AI Agent** — Bedrock Haiku coordinator chat with query results panel
- **Impact Passport** — personalized donor impact stories

## Project structure

```
raktmitra/
├── frontend/          # React + Vite dashboard (Amplify Hosting)
├── backend/
│   ├── lambdas/api/   # Single API Lambda (handler, patients, outreach, impact)
│   ├── lambdas/load_dataset/
│   └── ml/            # XGBoost training & scoring scripts
├── infrastructure/    # Deploy scripts, CloudFormation, Twilio setup
└── design/            # UI design notes
```

## Security — what is NOT in this repo

| File | Purpose |
|------|---------|
| `infrastructure/twilio-secrets.ps1` | Real Twilio credentials (gitignored) |
| `infrastructure/lambda-env.json` | Lambda env with secrets (gitignored) |
| `frontend/.env` / `.env.production` | Local/prod API URL (gitignored) |

Use the `.example` files as templates. **Never commit real tokens.**

AWS access uses your local `aws configure` credentials — no AWS keys are stored in the codebase.

## Local development

### Frontend

```powershell
cd frontend
copy .env.example .env
# Edit VITE_API_URL to your API Gateway URL (or set VITE_USE_MOCK=true)
npm install
npm run dev
```

### Backend

The API runs as a single Lambda (`raktmitra-api`). Local testing is done against the deployed API or mock mode.

## Deploy to AWS

Prerequisites: AWS CLI configured, Node.js 18+, Python 3.12, IAM role `raktmitra-lambda-role`.

```powershell
cd infrastructure

# 1. Twilio (optional — for SMS)
Copy-Item twilio-secrets.ps1.example twilio-secrets.ps1
# Edit twilio-secrets.ps1 with your Twilio console values

# 2. API + Lambda
.\deploy-api.ps1

# 3. Frontend → Amplify
.\deploy-amplify.ps1
```

See `infrastructure/TWILIO_SETUP.md` for SMS configuration details.

## AWS services used

| Service | Use |
|---------|-----|
| DynamoDB | Donors, requests, conversations |
| Lambda | Single API handler |
| API Gateway | HTTP API (`/prod`) |
| Amplify | Frontend hosting |
| Bedrock | AI agent + SMS compose + Impact Passport |
| S3 | ML model + dataset |
| Twilio | Outbound SMS (demo) |

## Dataset

Donor/patient records are loaded from the Blood Warriors dataset into DynamoDB via `backend/lambdas/load_dataset/`. Patients (`role: Patient`) are never treated as donors in the app logic.

## License

Hackathon submission — Blood Warriors / RaktMitra.

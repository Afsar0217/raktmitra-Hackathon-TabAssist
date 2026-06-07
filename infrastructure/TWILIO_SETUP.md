# Twilio SMS Setup for RaktMitra

## Where to paste credentials

1. Copy `twilio-secrets.ps1.example` → `twilio-secrets.ps1` (same folder)
2. Fill in your four Twilio values in `twilio-secrets.ps1`
3. Run `.\deploy-api.ps1` — credentials are injected into the **API Lambda** environment (never the frontend)

```powershell
cd raktmitra\infrastructure
Copy-Item twilio-secrets.ps1.example twilio-secrets.ps1
# Edit twilio-secrets.ps1 with your values
.\deploy-api.ps1
```

**Do NOT** put Twilio secrets in `frontend/.env` — they must stay server-side only.

## Twilio trial limits

- SMS body capped at **155 characters** (single GSM segment; Twilio trial may prepend extra text)
- Trial accounts can only send to **verified** phone numbers (`TWILIO_TO_NUMBER`)
- All demo messages go to that one number regardless of donor ID

## SMS entry points

| Location | Button / command |
|----------|------------------|
| Donor Registry | **Send msg** on HIGH + eligible donors |
| Blood Requests | **Send msg** on each prioritized donor |
| AI Agent | "Send SMS to donor id …abc12345" or "Send SMS to all these donors" |

Messages are composed by **Amazon Bedrock Haiku**, then sent via **Twilio REST API**.

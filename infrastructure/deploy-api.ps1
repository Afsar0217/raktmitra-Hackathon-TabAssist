# RaktMitra — Lean MVP deploy (cost-conscious, no SageMaker)
# 1. Create requests table (if missing)
# 2. Apply ML scores locally → DynamoDB
# 3. Deploy single API Lambda + HTTP API Gateway
$ErrorActionPreference = "Stop"

$Region = "us-east-1"
$Bucket = "raktmitra-data"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$InfraDir = $PSScriptRoot
$ApiLambdaDir = Join-Path $ProjectRoot "backend\lambdas\api"
$MlDir = Join-Path $ProjectRoot "backend\ml"
$ZipPath = Join-Path $InfraDir "api-lambda.zip"

$LambdaRoleArn = "arn:aws:iam::574031549452:role/raktmitra-lambda-role"
$FunctionName = "raktmitra-api"
$ApiName = "raktmitra-api"

Write-Host "=== RaktMitra Lean MVP Deploy ===" -ForegroundColor Cyan

# 1. Requests table
Write-Host "`n[1/4] Ensuring raktmitra-requests table..." -ForegroundColor Yellow
$tables = aws dynamodb list-tables --region $Region --output json | ConvertFrom-Json
if ($tables.TableNames -notcontains "raktmitra-requests") {
    aws dynamodb create-table `
        --table-name raktmitra-requests `
        --attribute-definitions AttributeName=request_id,AttributeType=S `
        --key-schema AttributeName=request_id,KeyType=HASH `
        --billing-mode PAY_PER_REQUEST `
        --region $Region | Out-Null
    Write-Host "Created raktmitra-requests"
} else {
    Write-Host "raktmitra-requests already exists"
}

# 2. Apply ML scores (local xgboost — no SageMaker cost)
Write-Host "`n[2/4] Applying ML risk scores to DynamoDB..." -ForegroundColor Yellow
$prevEap = $ErrorActionPreference
$ErrorActionPreference = "Continue"
python (Join-Path $MlDir "apply_scores.py")
if ($LASTEXITCODE -ne 0) { Write-Host "Warning: apply_scores exited $LASTEXITCODE — re-run manually if needed" -ForegroundColor Yellow }
$ErrorActionPreference = $prevEap

# 3. Deploy API Lambda (handler + outreach module)
Write-Host "`n[3/4] Deploying API Lambda..." -ForegroundColor Yellow
if (Test-Path $ZipPath) { Remove-Item $ZipPath -Force }
$handlerPy = Join-Path $ApiLambdaDir "handler.py"
$outreachPy = Join-Path $ApiLambdaDir "outreach.py"
$patientsPy = Join-Path $ApiLambdaDir "patients.py"
$impactPy = Join-Path $ApiLambdaDir "impact.py"
if (-not (Test-Path $handlerPy)) { throw "Missing handler.py" }
if (-not (Test-Path $outreachPy)) { throw "Missing outreach.py - required for Twilio SMS" }
if (-not (Test-Path $patientsPy)) { throw "Missing patients.py - required for Blood Bridge coordination" }
if (-not (Test-Path $impactPy)) { throw "Missing impact.py - required for Impact Passport" }
Compress-Archive -LiteralPath @($handlerPy, $outreachPy, $patientsPy, $impactPy) -DestinationPath $ZipPath -Force
aws s3 cp $ZipPath "s3://$Bucket/deploy/lambdas/api.zip" --region $Region

$exists = $false
try {
    aws lambda get-function --function-name $FunctionName --region $Region | Out-Null
    $exists = $LASTEXITCODE -eq 0
} catch { $exists = $false }

$lambdaEnv = @{
    Variables = @{
        DONORS_TABLE = "raktmitra-donors"
        REQUESTS_TABLE = "raktmitra-requests"
        CONVERSATIONS_TABLE = "raktmitra-conversations"
        BEDROCK_MODEL_ID = "us.anthropic.claude-haiku-4-5-20251001-v1:0"
        MODEL_BUCKET = $Bucket
        MODEL_METRICS_KEY = "models/xgboost-churn/training_metrics.json"
        TWILIO_ACCOUNT_SID = ""
        TWILIO_AUTH_TOKEN = ""
        TWILIO_FROM_NUMBER = ""
        TWILIO_TO_NUMBER = ""
    }
}
$twilioSecrets = Join-Path $InfraDir "twilio-secrets.ps1"
if (Test-Path $twilioSecrets) {
    Write-Host "Loading Twilio credentials from twilio-secrets.ps1" -ForegroundColor Green
    . $twilioSecrets
    $lambdaEnv.Variables.TWILIO_ACCOUNT_SID = $TwilioAccountSid
    $lambdaEnv.Variables.TWILIO_AUTH_TOKEN = $TwilioAuthToken
    $lambdaEnv.Variables.TWILIO_FROM_NUMBER = $TwilioFromNumber
    $lambdaEnv.Variables.TWILIO_TO_NUMBER = $TwilioToNumber
} else {
    Write-Host "No twilio-secrets.ps1 - copy twilio-secrets.ps1.example and fill credentials" -ForegroundColor Yellow
}
$envJsonPath = Join-Path $InfraDir "lambda-env.json"
$envJson = $lambdaEnv | ConvertTo-Json -Depth 3
[System.IO.File]::WriteAllText($envJsonPath, $envJson)
$envFileUri = ($envJsonPath -replace '\\', '/')

if ($exists) {
    aws lambda update-function-code --function-name $FunctionName --s3-bucket $Bucket --s3-key deploy/lambdas/api.zip --region $Region | Out-Null
    Start-Sleep -Seconds 5
    aws lambda update-function-configuration `
        --function-name $FunctionName --runtime python3.12 --handler handler.lambda_handler `
        --timeout 90 --memory-size 512 --architectures arm64 `
        --environment "file://$envFileUri" --region $Region | Out-Null
} else {
    aws lambda create-function `
        --function-name $FunctionName --runtime python3.12 --role $LambdaRoleArn `
        --handler handler.lambda_handler --timeout 90 --memory-size 512 --architectures arm64 `
        --code S3Bucket=$Bucket,S3Key=deploy/lambdas/api.zip `
        --environment "file://$envFileUri" --region $Region | Out-Null
}

for ($i = 0; $i -lt 20; $i++) {
    $st = aws lambda get-function-configuration --function-name $FunctionName --region $Region --query State --output text
    if ($st -eq "Active") { break }
    Start-Sleep -Seconds 2
}

$LambdaArn = aws lambda get-function --function-name $FunctionName --region $Region --query "Configuration.FunctionArn" --output text

# 4. HTTP API Gateway (cheaper than REST API)
Write-Host "`n[4/4] Setting up HTTP API Gateway..." -ForegroundColor Yellow
$apiId = aws apigatewayv2 get-apis --region $Region --query "Items[?Name=='$ApiName'].ApiId" --output text
if (-not $apiId) {
    $apiId = aws apigatewayv2 create-api `
        --name $ApiName --protocol-type HTTP `
        --cors-configuration "AllowOrigins=*,AllowMethods=GET,POST,OPTIONS,AllowHeaders=Content-Type,Authorization" `
        --region $Region --query ApiId --output text
    Write-Host "Created API: $apiId"
}

$integrationId = aws apigatewayv2 get-integrations --api-id $apiId --region $Region --query "Items[0].IntegrationId" --output text
if (-not $integrationId -or $integrationId -eq "None") {
    $integrationId = aws apigatewayv2 create-integration `
        --api-id $apiId --integration-type AWS_PROXY `
        --integration-uri $LambdaArn --payload-format-version 2.0 `
        --region $Region --query IntegrationId --output text
}

$routes = @("GET /stats", "GET /stats/overview", "GET /stats/blood-groups", "GET /stats/risk-distribution",
            "GET /patients", "GET /patients/at-risk",
            "GET /donors", "POST /donors", "GET /donors/high-risk", "GET /requests",
            "POST /requests", "POST /score", "POST /chat",
            "POST /outreach/preview", "POST /outreach/send")
foreach ($route in $routes) {
    $existing = aws apigatewayv2 get-routes --api-id $apiId --region $Region --query "Items[?RouteKey=='$route'].RouteId" --output text
    if (-not $existing) {
        aws apigatewayv2 create-route --api-id $apiId --route-key $route `
            --target "integrations/$integrationId" --region $Region | Out-Null
    }
}
# Dynamic route for GET /requests/{id}/donors
$dynRoutes = @("GET /requests/{request_id}/donors", "GET /donors/{donor_id}/impact")
foreach ($dynRoute in $dynRoutes) {
    $existingDyn = aws apigatewayv2 get-routes --api-id $apiId --region $Region --query "Items[?RouteKey=='$dynRoute'].RouteId" --output text
    if (-not $existingDyn) {
        aws apigatewayv2 create-route --api-id $apiId --route-key $dynRoute `
            --target "integrations/$integrationId" --region $Region | Out-Null
    }
}

$stageName = "prod"
$stage = aws apigatewayv2 get-stages --api-id $apiId --region $Region --query "Items[?StageName=='$stageName'].StageName" --output text
if (-not $stage) {
    aws apigatewayv2 create-stage --api-id $apiId --stage-name $stageName --auto-deploy --region $Region | Out-Null
}

# Lambda permission for API Gateway
$accountId = "574031549452"
try {
    aws lambda add-permission --function-name $FunctionName --statement-id "apigw-$apiId" `
        --action lambda:InvokeFunction --principal apigateway.amazonaws.com `
        --source-arn "arn:aws:execute-api:${Region}:${accountId}:${apiId}/*" `
        --region $Region 2>$null | Out-Null
} catch { }

$ApiUrl = "https://${apiId}.execute-api.${Region}.amazonaws.com/${stageName}"
Write-Host "`nAPI URL: $ApiUrl" -ForegroundColor Green

# Write frontend env
$envContent = "VITE_USE_MOCK=false`nVITE_API_URL=$ApiUrl"
$envFile = Join-Path $ProjectRoot "frontend\.env"
$envContent | Out-File -FilePath $envFile -Encoding utf8 -NoNewline

@{
    api_url = $ApiUrl
    lambda = $FunctionName
    api_id = $apiId
    deployed_at = (Get-Date).ToUniversalTime().ToString("o")
} | ConvertTo-Json | Set-Content (Join-Path $InfraDir "deploy-result.json")

Write-Host "`nFrontend .env updated. Restart: npm run dev" -ForegroundColor Cyan
Write-Host "Deploy complete!" -ForegroundColor Green

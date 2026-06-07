# RaktMitra Block 2 - ML risk scoring (local XGBoost + Lambda scorer)
# SageMaker training quota is 0 on hackathon accounts; uses PRD-identical local training.
$ErrorActionPreference = "Stop"

$Region = "us-east-1"
$Bucket = "raktmitra-data"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$MlDir = Join-Path $ProjectRoot "backend\ml"
$InfraDir = $PSScriptRoot
$LambdaDir = Join-Path $ProjectRoot "backend\lambdas\score_donors"
$PackageDir = Join-Path $InfraDir "score-donors-package"
$ZipPath = Join-Path $InfraDir "score-donors.zip"

$LambdaRoleArn = "arn:aws:iam::574031549452:role/raktmitra-lambda-role"
$ScoreFunctionName = "raktmitra-score-donors"

Write-Host "=== RaktMitra Block 2: ML Risk Scoring ===" -ForegroundColor Cyan

# 1. Preprocess training data
Write-Host "`n[1/5] Preprocessing dataset..." -ForegroundColor Yellow
python (Join-Path $MlDir "preprocess.py") --input (Join-Path $ProjectRoot "Dataset.csv") --output-dir (Join-Path $MlDir "output")
aws s3 sync (Join-Path $MlDir "output\train") "s3://$Bucket/processed/train/" --region $Region
aws s3 sync (Join-Path $MlDir "output\validation") "s3://$Bucket/processed/validation/" --region $Region
aws s3 cp (Join-Path $MlDir "output\metadata.json") "s3://$Bucket/processed/metadata.json" --region $Region

# 2. Train XGBoost locally and upload model to S3
Write-Host "`n[2/5] Training XGBoost model (local, PRD spec)..." -ForegroundColor Yellow
python (Join-Path $MlDir "train_local.py") --input (Join-Path $ProjectRoot "Dataset.csv")

# 3. Package score-donors Lambda with xgboost for arm64
Write-Host "`n[3/5] Packaging score-donors Lambda..." -ForegroundColor Yellow
if (Test-Path $PackageDir) { Remove-Item $PackageDir -Recurse -Force }
New-Item -ItemType Directory -Path $PackageDir | Out-Null

$prevEap = $ErrorActionPreference
$ErrorActionPreference = "Continue"
python -m pip install xgboost numpy --target $PackageDir --platform manylinux2014_aarch64 --python-version 3.12 --implementation cp --only-binary=:all: --upgrade *> $null
if (-not (Test-Path (Join-Path $PackageDir "xgboost"))) {
    Write-Host "arm64 wheel unavailable, installing xgboost for current platform (Lambda x86_64)" -ForegroundColor Yellow
    python -m pip install xgboost numpy --target $PackageDir --upgrade *> $null
}
$ErrorActionPreference = $prevEap

Copy-Item (Join-Path $LambdaDir "handler.py") $PackageDir
Copy-Item (Join-Path $MlDir "features.py") $PackageDir

if (Test-Path $ZipPath) { Remove-Item $ZipPath -Force }
Compress-Archive -Path (Join-Path $PackageDir "*") -DestinationPath $ZipPath -Force
Remove-Item $PackageDir -Recurse -Force

$zipSizeMb = [math]::Round((Get-Item $ZipPath).Length / 1MB, 1)
Write-Host "Lambda package size: ${zipSizeMb} MB"

aws s3 cp $ZipPath "s3://$Bucket/deploy/lambdas/score-donors.zip" --region $Region

# 4. Deploy Lambda (x86_64 if we couldn't get arm64 wheels)
Write-Host "`n[4/5] Deploying score-donors Lambda..." -ForegroundColor Yellow
$arch = "arm64"
if ($zipSizeMb -gt 50) {
    Write-Host "Large package - using x86_64 architecture" -ForegroundColor Yellow
    $arch = "x86_64"
}

$exists = $false
try {
    aws lambda get-function --function-name $ScoreFunctionName --region $Region | Out-Null
    if ($LASTEXITCODE -eq 0) { $exists = $true }
} catch { $exists = $false }

$envVars = "Variables={DONORS_TABLE=raktmitra-donors,MODEL_BUCKET=$Bucket,MODEL_KEY=models/xgboost-churn/xgboost-model,SCORE_BATCH_SIZE=500}"
if ($exists) {
    aws lambda update-function-code --function-name $ScoreFunctionName --s3-bucket $Bucket --s3-key "deploy/lambdas/score-donors.zip" --region $Region | Out-Null
    Start-Sleep -Seconds 8
    aws lambda update-function-configuration `
        --function-name $ScoreFunctionName `
        --runtime python3.12 `
        --handler handler.lambda_handler `
        --timeout 900 `
        --memory-size 1024 `
        --architectures $arch `
        --environment $envVars `
        --region $Region | Out-Null
} else {
    aws lambda create-function `
        --function-name $ScoreFunctionName `
        --runtime python3.12 `
        --role $LambdaRoleArn `
        --handler handler.lambda_handler `
        --timeout 900 `
        --memory-size 1024 `
        --architectures $arch `
        --code "S3Bucket=$Bucket,S3Key=deploy/lambdas/score-donors.zip" `
        --environment $envVars `
        --region $Region | Out-Null
}

for ($i = 0; $i -lt 40; $i++) {
    $state = aws lambda get-function-configuration --function-name $ScoreFunctionName --region $Region --query "State" --output text
    if ($state -eq "Active") { break }
    Start-Sleep -Seconds 3
}

# 5. Score all donors
Write-Host "`n[5/5] Scoring all donors in DynamoDB..." -ForegroundColor Yellow
$ScoreResultFile = Join-Path $InfraDir "score-result.json"
aws lambda invoke `
    --function-name $ScoreFunctionName `
    --payload "{}" `
    --cli-binary-format raw-in-base64-out `
    --region $Region `
    $ScoreResultFile | Out-Null

$scoreResult = Get-Content $ScoreResultFile -Raw | ConvertFrom-Json
Write-Host "`n=== Scoring Result ===" -ForegroundColor Green
$scoreResult | ConvertTo-Json -Depth 5

$metrics = Get-Content (Join-Path $MlDir "output\model\training_metrics.json") -Raw | ConvertFrom-Json
$deployMeta = @{
    block = 2
    training_mode = "local_xgboost"
    sagemaker_note = "SageMaker training quota is 0 on hackathon account; used identical XGBoost PRD spec locally"
    model_s3 = "s3://$Bucket/models/xgboost-churn/xgboost-model"
    auc_roc = $metrics.auc_roc
    score_result = $scoreResult
    scored_at = (Get-Date).ToUniversalTime().ToString("o")
}
$deployMeta | ConvertTo-Json -Depth 5 | Set-Content (Join-Path $InfraDir "block2-result.json")

Write-Host "`nBlock 2 complete! AUC-ROC: $($metrics.auc_roc)" -ForegroundColor Cyan

# RaktMitra Block 1 - Deploy infrastructure and load dataset
# Requires: AWS CLI configured for us-east-1, account 574031549452

$ErrorActionPreference = "Stop"
$Region = "us-east-1"
$StackName = "raktmitra-block1-foundation"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$InfraDir = Join-Path $ProjectRoot "infrastructure"
$LambdaDir = Join-Path $ProjectRoot "backend\lambdas\load_dataset"
$ZipPath = Join-Path $InfraDir "load-dataset.zip"
$CfnTemplate = Join-Path $InfraDir "cloudformation\block1-foundation.yaml"
$Bucket = "raktmitra-data"
$FunctionName = "raktmitra-load-dataset"

Write-Host "=== RaktMitra Block 1 Deploy ===" -ForegroundColor Cyan
Write-Host "Region: $Region"
Write-Host "Stack:  $StackName"

# 1. Deploy CloudFormation stack
Write-Host "`n[1/5] Deploying CloudFormation stack..." -ForegroundColor Yellow
aws cloudformation deploy `
    --template-file $CfnTemplate `
    --stack-name $StackName `
    --region $Region `
    --capabilities CAPABILITY_NAMED_IAM `
    --no-fail-on-empty-changeset

if ($LASTEXITCODE -ne 0) { throw "CloudFormation deploy failed" }

$RoleArn = aws cloudformation describe-stacks `
    --stack-name $StackName `
    --region $Region `
    --query "Stacks[0].Outputs[?OutputKey=='LambdaRoleArn'].OutputValue" `
    --output text

Write-Host "Lambda role: $RoleArn"

# 2. Package Lambda
Write-Host "`n[2/5] Packaging Lambda..." -ForegroundColor Yellow
if (Test-Path $ZipPath) { Remove-Item $ZipPath -Force }
Compress-Archive -Path (Join-Path $LambdaDir "handler.py") -DestinationPath $ZipPath -Force

# 3. Upload Lambda zip to S3
Write-Host "`n[3/5] Uploading Lambda package to S3..." -ForegroundColor Yellow
aws s3 cp $ZipPath "s3://$Bucket/deploy/lambdas/load-dataset.zip" --region $Region

# 4. Create or update Lambda function
Write-Host "`n[4/5] Deploying Lambda function..." -ForegroundColor Yellow
$exists = $false
try {
    aws lambda get-function --function-name $FunctionName --region $Region | Out-Null
    if ($LASTEXITCODE -eq 0) { $exists = $true }
} catch {
    $exists = $false
}

if ($exists) {
    aws lambda update-function-code `
        --function-name $FunctionName `
        --s3-bucket $Bucket `
        --s3-key "deploy/lambdas/load-dataset.zip" `
        --region $Region | Out-Null

    Start-Sleep -Seconds 3

    aws lambda update-function-configuration `
        --function-name $FunctionName `
        --runtime python3.12 `
        --handler handler.lambda_handler `
        --timeout 300 `
        --memory-size 512 `
        --architectures arm64 `
        --environment "Variables={S3_BUCKET=$Bucket,S3_KEY=raw/Dataset.csv,DONORS_TABLE=raktmitra-donors}" `
        --region $Region | Out-Null
} else {
    aws lambda create-function `
        --function-name $FunctionName `
        --runtime python3.12 `
        --role $RoleArn `
        --handler handler.lambda_handler `
        --timeout 300 `
        --memory-size 512 `
        --architectures arm64 `
        --code "S3Bucket=$Bucket,S3Key=deploy/lambdas/load-dataset.zip" `
        --environment "Variables={S3_BUCKET=$Bucket,S3_KEY=raw/Dataset.csv,DONORS_TABLE=raktmitra-donors}" `
        --region $Region | Out-Null
}

Write-Host "Waiting for Lambda to become active..."
$ready = $false
for ($i = 0; $i -lt 30; $i++) {
    $state = aws lambda get-function-configuration `
        --function-name $FunctionName `
        --region $Region `
        --query "State" `
        --output text
    if ($state -eq "Active") { $ready = $true; break }
    Start-Sleep -Seconds 2
}
if (-not $ready) { throw "Lambda did not become Active in time" }

# 5. Invoke load-dataset Lambda
Write-Host "`n[5/5] Invoking load-dataset Lambda..." -ForegroundColor Yellow
$OutFile = Join-Path $InfraDir "load-result.json"
aws lambda invoke `
    --function-name $FunctionName `
    --payload "{}" `
    --cli-binary-format raw-in-base64-out `
    --region $Region `
    $OutFile | Out-Null

$result = Get-Content $OutFile -Raw | ConvertFrom-Json
Write-Host "`n=== Load Result ===" -ForegroundColor Green
$result | ConvertTo-Json -Depth 5

# Verify DynamoDB count (paginated)
$total = 0
$token = $null
do {
    if ($token) {
        $scan = aws dynamodb scan --table-name raktmitra-donors --region $Region --select COUNT --starting-token $token --output json | ConvertFrom-Json
    } else {
        $scan = aws dynamodb scan --table-name raktmitra-donors --region $Region --select COUNT --output json | ConvertFrom-Json
    }
    $total += $scan.Count
    $token = $scan.NextToken
} while ($token)

Write-Host "`nDynamoDB raktmitra-donors item count: $total" -ForegroundColor Green
Write-Host "`nBlock 1 deploy complete!" -ForegroundColor Cyan

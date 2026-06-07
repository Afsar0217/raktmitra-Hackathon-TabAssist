# Deploy RaktMitra frontend to AWS Amplify Hosting (manual zip deploy)
$ErrorActionPreference = "Stop"

$Region = "us-east-1"
$AppName = "raktmitra-dashboard"
$BranchName = "main"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$FrontendDir = Join-Path $ProjectRoot "frontend"
$DistDir = Join-Path $FrontendDir "dist"
$ZipPath = Join-Path $PSScriptRoot "frontend-dist.zip"
$ApiUrl = "https://dw7ac4y4u6.execute-api.us-east-1.amazonaws.com/prod"

Write-Host "=== RaktMitra Amplify Deploy ===" -ForegroundColor Cyan

# 1. Production build with live API baked in
Write-Host "`n[1/4] Building frontend..." -ForegroundColor Yellow
# UTF-8 without BOM — BOM breaks Vite's first env var (VITE_USE_MOCK stays undefined → mock mode)
$utf8NoBom = New-Object System.Text.UTF8Encoding $false
$envProdPath = Join-Path $FrontendDir ".env.production"
[System.IO.File]::WriteAllText($envProdPath, "VITE_USE_MOCK=false`nVITE_API_URL=$ApiUrl`n", $utf8NoBom)

$prevEap = $ErrorActionPreference
$ErrorActionPreference = "Continue"
Push-Location $FrontendDir
npm run build
Pop-Location
$ErrorActionPreference = $prevEap

if (-not (Test-Path (Join-Path $DistDir "index.html"))) {
    throw "Build failed: dist/index.html not found"
}

# 2. Zip dist contents with forward-slash paths (Amplify rejects Windows backslashes)
Write-Host "`n[2/4] Packaging dist..." -ForegroundColor Yellow
if (Test-Path $ZipPath) { Remove-Item $ZipPath -Force }
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open($ZipPath, [System.IO.Compression.ZipArchiveMode]::Create)
try {
    Get-ChildItem -Path $DistDir -Recurse -File | ForEach-Object {
        $entryName = $_.FullName.Substring($DistDir.Length + 1).Replace("\", "/")
        [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $entryName)
    }
} finally {
    $zip.Dispose()
}
Write-Host "Zip size: $([math]::Round((Get-Item $ZipPath).Length / 1MB, 2)) MB"

# 3. Create or reuse Amplify app
Write-Host "`n[3/4] Amplify app..." -ForegroundColor Yellow
$RulesFile = (Join-Path $PSScriptRoot "amplify-custom-rules.json") -replace '\\', '/'
$appId = aws amplify list-apps --region $Region --query "apps[?name=='$AppName'].appId" --output text
if (-not $appId -or $appId -eq "None") {
    $appId = aws amplify create-app `
        --name $AppName `
        --platform WEB `
        --custom-rules "file://$RulesFile" `
        --region $Region `
        --query "app.appId" --output text
    Write-Host "Created app: $appId"
    aws amplify create-branch --app-id $appId --branch-name $BranchName --region $Region | Out-Null
} else {
    Write-Host "Using existing app: $appId"
    aws amplify update-app --app-id $appId --custom-rules "file://$RulesFile" --region $Region | Out-Null
    $branchExists = aws amplify get-branch --app-id $appId --branch-name $BranchName --region $Region 2>$null
    if ($LASTEXITCODE -ne 0) {
        aws amplify create-branch --app-id $appId --branch-name $BranchName --region $Region | Out-Null
    }
}

# 4. Upload and deploy
Write-Host "`n[4/4] Deploying to Amplify..." -ForegroundColor Yellow
$deploy = aws amplify create-deployment --app-id $appId --branch-name $BranchName --region $Region --output json | ConvertFrom-Json
$uploadUrl = $deploy.zipUploadUrl
$jobId = $deploy.jobId

Invoke-RestMethod -Uri $uploadUrl -Method Put -InFile $ZipPath -ContentType "application/zip"
aws amplify start-deployment --app-id $appId --branch-name $BranchName --job-id $jobId --region $Region | Out-Null

Write-Host "Waiting for deployment..."
$status = "PENDING"
for ($i = 0; $i -lt 60; $i++) {
    Start-Sleep -Seconds 5
    $status = aws amplify get-job --app-id $appId --branch-name $BranchName --job-id $jobId --region $Region --query "job.summary.status" --output text
    Write-Host "  Status: $status"
    if ($status -in @("SUCCEED", "FAILED", "CANCELLED")) { break }
}

$defaultDomain = aws amplify get-app --app-id $appId --region $Region --query "app.defaultDomain" --output text
$liveUrl = "https://$BranchName.$defaultDomain"

@{
    amplify_app_id = $appId
    amplify_url = $liveUrl
    api_url = $ApiUrl
    deploy_status = $status
    deployed_at = (Get-Date).ToUniversalTime().ToString("o")
} | ConvertTo-Json | Set-Content (Join-Path $PSScriptRoot "deploy-result.json")

if ($status -eq "SUCCEED") {
    Write-Host "`nLive URL: $liveUrl" -ForegroundColor Green
} else {
    Write-Host "`nDeploy status: $status - check Amplify console" -ForegroundColor Yellow
    Write-Host "URL (when ready): $liveUrl"
}

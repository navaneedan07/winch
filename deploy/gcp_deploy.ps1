<#
.SYNOPSIS
Deploy the WINCH Backend API (Cloud Run + Vertex AI Gemma 4 + Pub/Sub) and Frontend Web App
to Google Cloud asia-south1 (Mumbai) for RBI data residency alignment.
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$ProjectId,

    [string]$Region = "asia-south1",
    [string]$ApiService = "winch-api",
    [string]$WebService = "winch-web",
    [string]$LandingService = "winch-landing",
    [string]$DatabaseUrl = "sqlite:///./winch_poc.db",
    [string]$JwtSecret = "",
    [switch]$EnablePubSub
)

$ErrorActionPreference = "Stop"

if (-not $JwtSecret) {
    $bytes = New-Object byte[] 32
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $JwtSecret = [Convert]::ToBase64String($bytes)
}

Write-Host "1. Configuring gcloud project '$ProjectId' in region '$Region'..." -ForegroundColor Cyan
gcloud config set project $ProjectId

Write-Host "2. Enabling required Google Cloud APIs (Cloud Run, Vertex AI, Pub/Sub, Cloud Build, Artifact Registry, Secret Manager)..." -ForegroundColor Cyan
gcloud services enable `
    run.googleapis.com `
    aiplatform.googleapis.com `
    pubsub.googleapis.com `
    cloudbuild.googleapis.com `
    artifactregistry.googleapis.com `
    secretmanager.googleapis.com

$pubSubFlag = if ($EnablePubSub) { "true" } else { "false" }
if ($EnablePubSub) {
    Write-Host "3. Ensuring Pub/Sub topic 'winch-risk-events' exists..." -ForegroundColor Cyan
    gcloud pubsub topics create winch-risk-events 2>$null
}

$repoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$backendDir = Join-Path $repoRoot "backend"
$frontendDir = Join-Path $repoRoot "frontend"
$landingDir = Join-Path $repoRoot "landing"

Write-Host "4. Deploying Backend ($ApiService) to Cloud Run ($Region)..." -ForegroundColor Cyan
Push-Location $backendDir
try {
    $envString = @(
        "AI_PROVIDER=vertex",
        "GCP_PROJECT_ID=$ProjectId",
        "VERTEX_LOCATION=global",
        "VERTEX_GEMMA_MODEL=google/gemma-4-26b-a4b-it-maas",
        "VERTEX_FALLBACK_MODEL=gemini-2.5-flash",
        "PUBSUB_ENABLED=$pubSubFlag",
        "PUBSUB_TOPIC_ID=winch-risk-events",
        "DATABASE_URL=$DatabaseUrl",
        "JWT_SECRET=$JwtSecret",
        "CORS_ORIGINS=*"
    ) -join ","

    gcloud run deploy $ApiService `
        --source . `
        --region $Region `
        --allow-unauthenticated `
        --memory 1Gi `
        --cpu 1 `
        --port 8080 `
        --set-env-vars $envString
} finally {
    Pop-Location
}

$apiUrl = (gcloud run services describe $ApiService --region $Region --format "value(status.url)").Trim()
Write-Host "   -> Backend live URL: $apiUrl" -ForegroundColor Green

Write-Host "5. Building & deploying Frontend ($WebService) via Cloud Build -> Cloud Run..." -ForegroundColor Cyan
Push-Location $frontendDir
try {
    $repoName = "winch-containers"
    gcloud artifacts repositories describe $repoName --location=$Region 2>$null
    if ($LASTEXITCODE -ne 0) {
        gcloud artifacts repositories create $repoName --repository-format=docker --location=$Region
    }
    $imageUri = "$Region-docker.pkg.dev/$ProjectId/$repoName/${WebService}:latest"
    $tmpBuild = [System.IO.Path]::GetTempFileName() + ".yaml"
    @"
steps:
  - name: 'gcr.io/cloud-builders/docker'
    args: ['build', '--build-arg', 'VITE_API_URL=$apiUrl', '-t', '$imageUri', '.']
images: ['$imageUri']
"@ | Set-Content -Path $tmpBuild -Encoding UTF8
    gcloud builds submit --config $tmpBuild .
    Remove-Item $tmpBuild -Force -ErrorAction SilentlyContinue

    gcloud run deploy $WebService `
        --image $imageUri `
        --region $Region `
        --allow-unauthenticated `
        --port 8080
} finally {
    Pop-Location
}

$webUrl = (gcloud run services describe $WebService --region $Region --format "value(status.url)").Trim()

Write-Host "5b. Building & deploying Landing ($LandingService) via Cloud Build -> Cloud Run..." -ForegroundColor Cyan
Push-Location $landingDir
try {
    $landingImageUri = "$Region-docker.pkg.dev/$ProjectId/$repoName/${LandingService}:latest"
    gcloud builds submit --tag $landingImageUri .
    gcloud run deploy $LandingService `
        --image $landingImageUri `
        --region $Region `
        --allow-unauthenticated `
        --port 8080
} finally {
    Pop-Location
}

$landingUrl = (gcloud run services describe $LandingService --region $Region --format "value(status.url)").Trim()

Write-Host "6. Verifying live /health endpoint..." -ForegroundColor Cyan
$health = Invoke-RestMethod -Uri "$apiUrl/health" -Method GET -TimeoutSec 15
Write-Host ($health | ConvertTo-Json -Depth 4)

Write-Host ""
Write-Host "=== WINCH GCP DEPLOYMENT COMPLETE ===" -ForegroundColor Green
Write-Host "Landing URL  : $landingUrl"
Write-Host "Frontend URL : $webUrl"
Write-Host "Backend URL  : $apiUrl"
Write-Host "Direct APK   : $apiUrl/api/v1/downloads/winch-companion.apk"
Write-Host "Tip: Paste '$apiUrl' into the Android Companion APK Backend URL box to score live from your handset."

#Requires -Version 5.1
<#
.SYNOPSIS
  Starts the local hybrid demo stack (MySQL 8.4, Qdrant, Spring Boot, Cloudflare HTTP/2 Quick Tunnel).
  Never deletes volumes or prints secrets.
#>
param(
  [ValidateRange(10, 600)]
  [int]$BackendStartTimeoutSeconds = 90,
  [ValidateRange(1, 600)]
  [int]$TunnelHealthTimeoutSeconds = 75,
  [ValidateRange(1, 60)]
  [int]$TunnelRetryIntervalSeconds = 3,
  [ValidateRange(1, 30)]
  [int]$HttpTimeoutSeconds = 5
)
$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$PidFile = Join-Path $RepoRoot ".hybrid-demo.pid.json"

Write-Host "1. Checking Docker Desktop..." -ForegroundColor Cyan
docker info --format '{{.ServerVersion}}' | Out-Null

Write-Host "2. Starting MySQL 8.4 and Qdrant..." -ForegroundColor Cyan
docker start college-enquiry-mysql college-enquiry-qdrant | Out-Null
for ($i = 0; $i -lt 30; $i++) {
  $mysqlHealth = docker inspect --format '{{.State.Health.Status}}' college-enquiry-mysql 2>$null
  if ($mysqlHealth -eq "healthy") { break }
  Start-Sleep -Seconds 2
}
if ((docker inspect --format '{{.State.Health.Status}}' college-enquiry-mysql) -ne "healthy") {
  throw "MySQL container did not become healthy."
}

$qdrantReady = $false
for ($i = 0; $i -lt 20; $i++) {
  try {
    $qr = Invoke-WebRequest -Uri "http://127.0.0.1:6333/readyz" -TimeoutSec 2 -UseBasicParsing
    if ($qr.StatusCode -eq 200) { $qdrantReady = $true; break }
  } catch { }
  Start-Sleep -Seconds 1
}
if (-not $qdrantReady) { throw "Qdrant did not become ready on http://127.0.0.1:6333/readyz." }

Write-Host "3. Checking Spring Boot backend on :8080..." -ForegroundColor Cyan
$backendUp = $false
try {
  $h = Invoke-RestMethod -Uri "http://127.0.0.1:8080/api/v1/health" -TimeoutSec 2
  if ($h.data.status -eq "UP" -or $h.status -eq "UP") { $backendUp = $true }
} catch { }

if (-not $backendUp) {
  $envFile = Join-Path $RepoRoot ".env"
  if (-not (Test-Path $envFile)) { throw "Missing .env file at $envFile" }
  Get-Content $envFile | Where-Object { $_ -match '^\s*[^#].*=' } | ForEach-Object {
    $p = $_ -split '=', 2
    [Environment]::SetEnvironmentVariable($p[0].Trim(), $p[1].Trim(), 'Process')
  }
  [Environment]::SetEnvironmentVariable('ALLOWED_ORIGINS', 'http://localhost:5173,https://ai-college-enquiry-assistant.pages.dev', 'Process')
  [Environment]::SetEnvironmentVariable('SESSION_COOKIE_SECURE', 'true', 'Process')
  [Environment]::SetEnvironmentVariable('SESSION_COOKIE_SAME_SITE', 'none', 'Process')
  [Environment]::SetEnvironmentVariable('VECTORSTORE_TYPE', 'qdrant', 'Process')
  [Environment]::SetEnvironmentVariable('QDRANT_HOST', 'localhost', 'Process')
  [Environment]::SetEnvironmentVariable('QDRANT_GRPC_PORT', '6334', 'Process')
  [Environment]::SetEnvironmentVariable('QDRANT_COLLECTION', 'college_kb_chunks_gemini', 'Process')
  [Environment]::SetEnvironmentVariable('AI_MODEL_EMBEDDING', 'gemini', 'Process')

  $backendDir = Join-Path $RepoRoot "backend"
  $outLog = Join-Path $RepoRoot ".hybrid-demo-backend.log"
  $errLog = Join-Path $RepoRoot ".hybrid-demo-backend.err.log"
  $proc = Start-Process -FilePath "cmd.exe" `
    -ArgumentList "/c .\mvnw.cmd clean spring-boot:run `"-Dspring-boot.run.profiles=local`" -q" `
    -WorkingDirectory $backendDir `
    -RedirectStandardOutput $outLog `
    -RedirectStandardError $errLog `
    -WindowStyle Minimized -PassThru

  $backendDeadline = [DateTime]::UtcNow.AddSeconds($BackendStartTimeoutSeconds)
  $lastBackendErr = $null
  $lastBackendStatus = $null
  while ([DateTime]::UtcNow -lt $backendDeadline) {
    if ($proc.HasExited) {
      $tailOut = if (Test-Path $outLog) { (Get-Content $outLog -Tail 20) -join "`n" } else { "(no stdout log)" }
      $tailErr = if (Test-Path $errLog) { (Get-Content $errLog -Tail 20) -join "`n" } else { "(no stderr log)" }
      throw "Spring Boot exited early (ExitCode=$($proc.ExitCode)).`n--- stdout ---`n$tailOut`n--- stderr ---`n$tailErr"
    }
    try {
      $h = Invoke-RestMethod -Uri "http://127.0.0.1:8080/api/v1/health" -TimeoutSec 2
      if ($h.status -eq "UP" -or $h.data.status -eq "UP") { $backendUp = $true; break }
    } catch {
      $lastBackendErr = $_.Exception.Message
      if ($_.Exception.Response) {
        $lastBackendStatus = [int]$_.Exception.Response.StatusCode
      }
    }
    $rem = ($backendDeadline - [DateTime]::UtcNow).TotalSeconds
    if ($rem -le 0) { break }
    Start-Sleep -Seconds ([Math]::Min(2, [Math]::Ceiling($rem)))
  }
  if (-not $backendUp) {
    throw "Spring Boot backend did not become healthy on :8080 within ${BackendStartTimeoutSeconds}s. LastStatus=$lastBackendStatus LastError=$lastBackendErr Logs=$outLog"
  }

  $listenConn = Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($listenConn) {
    $javaProc = Get-Process -Id $listenConn.OwningProcess -ErrorAction SilentlyContinue
    if ($javaProc) {
      @{
        pid = $javaProc.Id
        startTimeUtc = $javaProc.StartTime.ToUniversalTime().ToString("o")
        marker = "spring-boot:run"
      } | ConvertTo-Json | Set-Content -Path $PidFile -Encoding UTF8
    }
  }
} else {
  Write-Host "   Using already-running backend on :8080 (PID not recorded)." -ForegroundColor Yellow
}

Write-Host "4. Starting Cloudflare HTTP/2 Quick Tunnel..." -ForegroundColor Cyan
docker rm -f college-enquiry-tunnel 2>$null | Out-Null
docker run -d --name college-enquiry-tunnel --restart unless-stopped --add-host=host.docker.internal:host-gateway `
  cloudflare/cloudflared:latest tunnel --protocol http2 --url http://host.docker.internal:8080 | Out-Null

$tunnelUrl = $null
for ($i = 0; $i -lt 20; $i++) {
  $prevEap = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  $logs = docker logs college-enquiry-tunnel 2>&1 | Out-String
  $ErrorActionPreference = $prevEap
  if ($logs -match '(https://[a-z0-9-]+\.trycloudflare\.com)') {
    $tunnelUrl = $Matches[1]
    break
  }
  Start-Sleep -Seconds 1
}
if (-not $tunnelUrl) { throw "Failed to capture trycloudflare.com URL." }

Write-Host "5. Verifying Tunnel & Pages Function health..." -ForegroundColor Cyan
$tunnelHealthy = $false
$lastErr = $null
$lastStatus = $null
$deadline = [DateTime]::UtcNow.AddSeconds($TunnelHealthTimeoutSeconds)
while ([DateTime]::UtcNow -lt $deadline) {
  try {
    $th = Invoke-WebRequest -Uri "$tunnelUrl/api/v1/health" -TimeoutSec $HttpTimeoutSeconds -UseBasicParsing
    if ($th.StatusCode -eq 200) { $tunnelHealthy = $true; break }
    $lastStatus = $th.StatusCode
    $lastErr = "Unexpected HTTP status $($th.StatusCode)"
  } catch {
    $lastErr = $_.Exception.Message
    if ($_.Exception.Response) {
      $lastStatus = [int]$_.Exception.Response.StatusCode
    }
  }
  $remainingSeconds = ($deadline - [DateTime]::UtcNow).TotalSeconds
  if ($remainingSeconds -le 0) { break }
  $sleepSeconds = [Math]::Min($TunnelRetryIntervalSeconds, [Math]::Ceiling($remainingSeconds))
  Start-Sleep -Seconds $sleepSeconds
}
if (-not $tunnelHealthy) {
  $tunnelHost = ([Uri]$tunnelUrl).Host
  $containerRunning = (docker inspect --format '{{.State.Running}}' college-enquiry-tunnel 2>$null)
  $dnsResolved = $false
  try { $dnsResolved = [bool](Resolve-DnsName $tunnelHost -ErrorAction Stop) } catch { $dnsResolved = $false }
  throw "Backend is not reachable through tunnel: $tunnelUrl/api/v1/health | ContainerRunning=$containerRunning | DnsResolved=$dnsResolved | LastStatus=$lastStatus | LastError=$lastErr | NextStep: run 'docker logs college-enquiry-tunnel --tail 30'"
}

$pagesStatus = "UNKNOWN"
try {
  $ph = Invoke-WebRequest -Uri "https://ai-college-enquiry-assistant.pages.dev/api/v1/health" -TimeoutSec 5 -UseBasicParsing
  $pagesStatus = "HTTP $($ph.StatusCode)"
} catch {
  $pagesStatus = "UNREACHABLE / STALE BACKEND_ORIGIN"
}

Write-Host ""
Write-Host "=== Hybrid Demo Startup Report ===" -ForegroundColor Green
Write-Host "Local Backend : http://127.0.0.1:8080/api/v1/health (UP)"
Write-Host "Tunnel URL    : $tunnelUrl (UP)"
Write-Host "Pages Proxy   : https://ai-college-enquiry-assistant.pages.dev/api/v1/health ($pagesStatus)"
if ($pagesStatus -ne "HTTP 200") {
  Write-Host "ACTION: Update BACKEND_ORIGIN=$tunnelUrl in Cloudflare Pages Production env and redeploy." -ForegroundColor Yellow
}

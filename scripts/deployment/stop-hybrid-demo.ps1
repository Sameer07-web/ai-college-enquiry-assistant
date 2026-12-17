#Requires -Version 5.1
<#
.SYNOPSIS
  Gracefully stops the local hybrid demo stack without deleting Docker volumes or killing unrelated processes.
#>
$ErrorActionPreference = "SilentlyContinue"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$PidFile = Join-Path $RepoRoot ".hybrid-demo.pid.json"

Write-Host "1. Stopping Cloudflare Quick Tunnel..." -ForegroundColor Cyan
docker rm -f college-enquiry-tunnel | Out-Null

Write-Host "2. Stopping tracked Spring Boot process (if started by start-hybrid-demo.ps1)..." -ForegroundColor Cyan
if (Test-Path $PidFile) {
  try {
    $meta = Get-Content $PidFile -Raw | ConvertFrom-Json
    $proc = Get-Process -Id $meta.pid -ErrorAction Stop
    $procStart = $proc.StartTime.ToUniversalTime().ToString("o")
    if ($procStart -eq $meta.startTimeUtc) {
      Stop-Process -Id $meta.pid -Force
      Write-Host "   Stopped tracked backend PID $($meta.pid)." -ForegroundColor Green
    } else {
      Write-Host "   PID $($meta.pid) start time mismatch (possible PID reuse); leaving process untouched." -ForegroundColor Yellow
    }
  } catch {
    Write-Host "   Tracked PID is no longer running (stale PID file)." -ForegroundColor Yellow
  }
  Remove-Item $PidFile -Force
} else {
  Write-Host "   No .hybrid-demo.pid.json found; leaving port 8080 untouched." -ForegroundColor Yellow
}

Write-Host "3. Stopping MySQL and Qdrant containers (preserving volumes)..." -ForegroundColor Cyan
docker stop college-enquiry-mysql college-enquiry-qdrant | Out-Null

Write-Host "Hybrid demo stopped cleanly. All Docker volumes and PDF storage preserved." -ForegroundColor Green

# AssetSphere Clean Windows Startup Script
# Verifies MongoDB service, prevents duplicate backend/frontend processes,
# and launches Express (5000) + Vite (5173) cleanly.

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "`n=== AssetSphere Startup ===" -ForegroundColor Green

# 1. Verify MongoDB Windows service
$mongoSvc = Get-Service -Name 'MongoDB' -ErrorAction SilentlyContinue
if (-not $mongoSvc) {
  Write-Warning "Windows service 'MongoDB' not found. Verify MongoDB Server is installed."
} elseif ($mongoSvc.Status -ne 'Running') {
  Write-Host "Starting MongoDB service..." -ForegroundColor Yellow
  Start-Service -Name 'MongoDB'
} else {
  Write-Host "[OK] MongoDB service is Running." -ForegroundColor Green
}

# 2. Start Express API (port 5000) if not already listening
if (Get-NetTCPConnection -LocalPort 5000 -State Listen -ErrorAction SilentlyContinue) {
  Write-Host "[OK] Express API already listening on http://localhost:5000" -ForegroundColor Green
} else {
  Write-Host "Starting Express API on http://localhost:5000 ..." -ForegroundColor Cyan
  Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\server'; node src/server.js"
  Start-Sleep -Seconds 2
}

# 3. Start Vite frontend (port 5173) if not already listening
if (Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue) {
  Write-Host "[OK] Vite frontend already listening on http://localhost:5173" -ForegroundColor Green
} else {
  Write-Host "Starting Vite frontend on http://localhost:5173 ..." -ForegroundColor Cyan
  Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root'; npm.cmd run dev -- --port 5173 --strictPort"
}

Write-Host "`nOpen: http://localhost:5173" -ForegroundColor Green
Write-Host "Health: http://localhost:5000/api/health/ready`n" -ForegroundColor DarkGray

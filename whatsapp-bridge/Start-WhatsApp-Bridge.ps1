# Vampiee WhatsApp Bridge - Windows one-click starter for Mark.
# Double-click Start-WhatsApp-Bridge.bat. Keep this window open.
$ErrorActionPreference = 'Continue'
Set-Location $PSScriptRoot
$Host.UI.RawUI.WindowTitle = 'Vampiee WhatsApp Bridge - KEEP OPEN'

Write-Host ''
Write-Host '  Vampiee WhatsApp Bridge' -ForegroundColor Green
Write-Host '  Keep laptop ON, plugged in, internet on. Keep this window open.'
Write-Host ''

# --- Keep laptop awake while this window runs (plugged in still best) ---
try {
  Add-Type -Name Power -Namespace Win32 -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint esFlags);'
  [void][Win32.Power]::SetThreadExecutionState(0x80000003) # CONTINUOUS | SYSTEM_REQUIRED | DISPLAY_REQUIRED
  Write-Host '  Sleep paused while bridge runs. Do not close the lid.'
} catch { Write-Host '  Note: set Windows Sleep to Never while plugged in.' }

# --- Check Node.js 20+ ---
function Get-NodeMajor {
  try { $v = (& node --version) -replace '^v',''; return [int]($v.Split('.')[0]) } catch { return 0 }
}
if ((Get-NodeMajor) -lt 20) {
  Write-Host '  Node.js not found. Trying automatic install (free)...'
  try { winget install --id OpenJS.NodeJS.LTS -e --silent --accept-package-agreements --accept-source-agreements } catch {}
  $env:Path = [System.Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [System.Environment]::GetEnvironmentVariable('Path','User')
}
if ((Get-NodeMajor) -lt 20) {
  Write-Host ''
  Write-Host '  Please install Node.js LTS (free) from https://nodejs.org' -ForegroundColor Yellow
  Write-Host '  Then double-click Start-WhatsApp-Bridge.bat again.'
  Start-Process 'https://nodejs.org'
  Read-Host '  Press Enter to close'
  exit 1
}
Write-Host "  Node.js $(& node --version) OK"

# --- Install packages first time only ---
if (-not (Test-Path 'node_modules\@whiskeysockets\baileys')) {
  Write-Host '  First run: installing packages (1-2 minutes, free)...'
  & npm install --omit=dev
  if ($LASTEXITCODE -ne 0) { Write-Host '  Install failed. Check internet and try again.' -ForegroundColor Red; Read-Host '  Press Enter'; exit 1 }
}

# --- Local settings (data folder next to this script, never shared) ---
New-Item -ItemType Directory -Force -Path 'data' | Out-Null
$tokenFile = 'data\admin-token.txt'
if (-not (Test-Path $tokenFile)) {
  $bytes = New-Object byte[] 24
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  [System.IO.File]::WriteAllText((Join-Path $PSScriptRoot $tokenFile), ([Convert]::ToHexString($bytes).ToLower()))
}
$env:DATA_DIR = Join-Path $PSScriptRoot 'data'
$env:ESTATEPULSE_URL = 'https://estatepulse.vampiee001.workers.dev'
$env:BRIDGE_ADMIN_TOKEN = (Get-Content $tokenFile -Raw).Trim()
$env:PORT = '8787'

Write-Host ''
Write-Host '  Starting... a QR code will appear below (first time only).'
Write-Host '  Phone: WhatsApp > Settings > Linked devices > Link a device > scan QR.'
Write-Host '  Stop anytime: close this window, or double-click Stop-WhatsApp-Bridge.bat'
Write-Host ''

# --- Run with auto-restart ---
while ($true) {
  $proc = Start-Process -FilePath 'node' -ArgumentList 'index.mjs' -NoNewWindow -PassThru
  [System.IO.File]::WriteAllText((Join-Path $PSScriptRoot 'data\bridge.pid'), "$($proc.Id)")
  $proc.WaitForExit()
  Write-Host ''
  Write-Host '  Bridge stopped. Restarting in 5 seconds... (close window to stop for good)' -ForegroundColor Yellow
  Start-Sleep -Seconds 5
}

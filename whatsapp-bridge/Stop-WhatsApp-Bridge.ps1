# Stop the Vampiee WhatsApp Bridge.
Set-Location $PSScriptRoot
$pidFile = 'data\bridge.pid'
if (Test-Path $pidFile) {
  $bridgePid = (Get-Content $pidFile -Raw).Trim()
  try { Stop-Process -Id ([int]$bridgePid) -Force -ErrorAction Stop; Write-Host "Bridge stopped (PID $bridgePid)." }
  catch { Write-Host 'Bridge was not running.' }
  Remove-Item $pidFile -ErrorAction SilentlyContinue
} else {
  Write-Host 'Bridge was not running (no PID file).'
}
Write-Host 'Note: the Start window will auto-restart it - close that window too to stop for good.'
Start-Sleep -Seconds 3

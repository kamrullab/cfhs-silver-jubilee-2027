param(
  [Parameter(Mandatory)]
  [ValidatePattern('^[^\s@]+@[^\s@]+\.[^\s@]+$')]
  [string]$SenderEmail
)
$ErrorActionPreference = 'Stop'
$projectRef = 'wbmogzshzgjeuhbddpue'
$accessToken = $env:SUPABASE_ACCESS_TOKEN
if (-not $accessToken) {
  $accessToken = [System.Net.NetworkCredential]::new('', (Read-Host 'Supabase management access token' -AsSecureString)).Password
}
$resendKey = $env:RESEND_API_KEY
if (-not $resendKey) {
  $resendKey = [System.Net.NetworkCredential]::new('', (Read-Host 'Resend API key' -AsSecureString)).Password
}
if (-not $accessToken -or $resendKey -notmatch '^re_\S+$') { throw 'Supply a Supabase management token and a Resend API key.' }
$payload = @{
  smtp_admin_email = $SenderEmail
  smtp_host = 'smtp.resend.com'
  smtp_port = '587'
  smtp_user = 'resend'
  smtp_pass = $resendKey
  smtp_sender_name = 'CFHS Silver Jubilee 2027'
} | ConvertTo-Json -Compress
try {
  Invoke-RestMethod -Uri "https://api.supabase.com/v1/projects/$projectRef/config/auth" -Method Patch -ContentType 'application/json' -Headers @{ Authorization = "Bearer $accessToken" } -Body $payload -ErrorAction Stop | Out-Null
} catch {
  throw 'Supabase SMTP update failed. Verify project access and sender settings.'
}
Write-Output 'Resend SMTP configured for Supabase Auth.'

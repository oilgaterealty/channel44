param([string]$TvIp = "192.168.68.53", [string]$Passphrase = "")
$ErrorActionPreference = "Stop"
if (-not (Get-Command ares-package -ErrorAction SilentlyContinue)) { npm install -g @webos-tools/cli }
ares-package "$PSScriptRoot" -o "$PSScriptRoot\dist"
if ($Passphrase) {
  ares-setup-device -a livingroom -i "host=$TvIp" -i "port=9922" -i "username=prisoner"
  ares-novacom --device livingroom --getkey --passphrase $Passphrase
}
$ipk = Get-ChildItem "$PSScriptRoot\dist\*.ipk" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
ares-install --device livingroom $ipk.FullName
ares-launch --device livingroom com.channel44.app
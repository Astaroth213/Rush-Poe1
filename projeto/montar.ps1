# Monta o Rush PoE 1.exe usando o Electron que ja foi baixado (sem o electron-packager)
$ErrorActionPreference = 'Stop'
$base = $PSScriptRoot
$zip = Get-ChildItem "$env:LOCALAPPDATA\electron\Cache" -Recurse -Filter 'electron-v*-win32-x64.zip' -ErrorAction SilentlyContinue |
       Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $zip) { throw 'Nao achei o Electron baixado na pasta AppData\Local\electron\Cache.' }
$out = Join-Path $base 'dist\Rush PoE 1-win32-x64'
if (Test-Path $out) { Remove-Item $out -Recurse -Force }
New-Item -ItemType Directory -Path $out -Force | Out-Null
Write-Host "  Extraindo $($zip.Name)..."
Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::ExtractToDirectory($zip.FullName, $out)
Rename-Item (Join-Path $out 'electron.exe') 'Rush PoE 1.exe'
$res = Join-Path $out 'resources'
Remove-Item (Join-Path $res 'default_app.asar') -ErrorAction SilentlyContinue
$app = Join-Path $res 'app'
New-Item -ItemType Directory -Path $app -Force | Out-Null
foreach ($f in 'package.json','main.js','preload.js','updater.js','Rush_PoE1.html','icon.ico','LICENCA-dados-gemas.txt','LICENCA-dados-path-of-building.txt') { Copy-Item (Join-Path $base $f) $app }
$rc = Get-ChildItem (Join-Path $base 'node_modules') -Recurse -Filter 'rcedit-x64.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
if ($rc) {
  & $rc.FullName (Join-Path $out 'Rush PoE 1.exe') --set-icon (Join-Path $base 'icon.ico') --set-version-string ProductName 'Rush PoE 1' --set-version-string FileDescription 'Rush PoE 1'
  Write-Host '  Icone aplicado.'
} else {
  Write-Host '  (Icone do arquivo nao aplicado; o programa funciona normalmente.)'
}
Write-Host '  Montagem concluida.'

# Build the Windows desktop app: frontend -> PyInstaller (one folder) -> PakkaOrder-windows.zip
# Run from anywhere with the venv's requirements-desktop.txt installed:  .\desktop\build.ps1
# Native tools are checked with $LASTEXITCODE (npm writes notices to stderr, which PS 5.1 treats as errors).
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root -ErrorAction Stop
$py = if (Test-Path ".venv\Scripts\python.exe") { ".venv\Scripts\python.exe" } else { "python" }

Push-Location frontend
npm ci; if ($LASTEXITCODE) { throw "npm ci failed" }
npm run build; if ($LASTEXITCODE) { throw "npm run build failed" }
Pop-Location

& $py -m PyInstaller desktop\pakkaorder.spec --noconfirm --clean
if ($LASTEXITCODE) { throw "PyInstaller failed" }

Remove-Item PakkaOrder-windows.zip -ErrorAction SilentlyContinue
Compress-Archive -Path dist\PakkaOrder -DestinationPath PakkaOrder-windows.zip -ErrorAction Stop
"Built dist\PakkaOrder\PakkaOrder.exe and PakkaOrder-windows.zip ({0:N1} MB)" -f ((Get-Item PakkaOrder-windows.zip).Length / 1MB)

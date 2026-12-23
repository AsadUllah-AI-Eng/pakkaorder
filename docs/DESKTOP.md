# PakkaOrder desktop app (Windows)

The desktop app is the same FastAPI backend and React frontend, packaged with PyInstaller.
`desktop/run_app.py` starts the API (uvicorn) on a free `127.0.0.1` port in a background thread,
waits until `/api/health` answers, then opens a pywebview (WebView2) window on it. Closing the window
stops the server. Nothing is retrained: the app reads the committed `artifacts/`.

## Build from source

Needs Windows 10/11 64-bit, Python 3.13 and Node 24.

```powershell
py -3.13 -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements-desktop.txt   # requirements.txt + pywebview + pyinstaller
.\desktop\build.ps1
```

`build.ps1` runs `npm ci` and `npm run build` in `frontend/`, then
`pyinstaller desktop/pakkaorder.spec` (one folder, windowed, with `artifacts/` and `frontend/dist`
bundled), and zips `dist\PakkaOrder` into `PakkaOrder-windows.zip`. `build/`, `dist/` and the zip
are git-ignored.

## Check the build

```powershell
dist\PakkaOrder\PakkaOrder.exe --selftest | Out-Host
```

This starts the server, calls `/api/health` and scores Case A from the notebook. It prints the
result and exits 0 only if p = 0.726 (±0.0005), rule R2 and ADVANCE_PAYMENT. (`| Out-Host` makes
PowerShell wait for the windowed exe and show its output.)

Without building, the same launcher runs from source: `python -m desktop.run_app` (window) or
`python -m desktop.run_app --selftest`.

## Release

Pushing a tag `v*` runs `.github/workflows/release.yml` on `windows-latest`: it builds the exe the
same way, runs `--selftest` (the job fails if it fails), and attaches `PakkaOrder-windows.zip` to a
GitHub Release.

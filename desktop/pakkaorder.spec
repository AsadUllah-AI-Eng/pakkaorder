# PyInstaller spec: one-folder, windowed PakkaOrder.exe with artifacts/ and frontend/dist bundled.
# Build from the repo root:  pyinstaller desktop/pakkaorder.spec --noconfirm  (or desktop/build.ps1)
from pathlib import Path

ROOT = Path(SPECPATH).parent  # SPECPATH is set by PyInstaller

a = Analysis(
    [str(ROOT / "desktop" / "run_app.py")],
    pathex=[str(ROOT)],
    datas=[(str(ROOT / "artifacts"), "artifacts"),
           (str(ROOT / "frontend" / "dist"), "frontend/dist")],
    # The joblib models unpickle these sklearn classes by name, so static analysis cannot see them.
    hiddenimports=["sklearn.pipeline", "sklearn.compose", "sklearn.preprocessing",
                   "sklearn.linear_model", "sklearn.tree"],
    excludes=["tkinter", "matplotlib", "IPython", "pytest"],
)
pyz = PYZ(a.pure)
exe = EXE(
    pyz, a.scripts, [], exclude_binaries=True, name="PakkaOrder",
    console=False, icon=str(ROOT / "desktop" / "pakkaorder.ico"),
)
coll = COLLECT(exe, a.binaries, a.datas, name="PakkaOrder")

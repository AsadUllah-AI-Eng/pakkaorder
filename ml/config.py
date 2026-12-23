"""Project-wide constants: paths, random seed and pinned library versions."""

import sys
from pathlib import Path

# Inside the PyInstaller bundle the data files (artifacts/, frontend/dist) sit in sys._MEIPASS.
ROOT: Path = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parents[1]))
DATA_DIR: Path = ROOT / "data"
DATA_CSV: Path = DATA_DIR / "Pakistan Largest Ecommerce Dataset.csv"
ARTIFACTS_DIR: Path = ROOT / "artifacts"

SEED: int = 42

# Same versions as the Colab notebook; results are only guaranteed with these.
PYTHON_VERSION: tuple[int, int] = (3, 13)
SKLEARN_VERSION: str = "1.9.1"
PANDAS_VERSION: str = "2.2.3"
NUMPY_VERSION: str = "2.4.6"
SCIPY_VERSION: str = "1.16.3"

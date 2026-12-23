# PakkaOrder

PakkaOrder is the demo app for the MSAIDA course project *MGT16502 Introduction to AI and Programming*
(University of Lahore). For a cash-on-delivery (COD) order it predicts the risk that the order fails
(cancelled or refunded) with Logistic Regression, then a 9-rule expert system picks one action –
DISPATCH, CONFIRM_CALL or ADVANCE_PAYMENT – and shows which rule fired. Data: Kaggle
"Pakistan's Largest E-Commerce Dataset" (2016–2018).

**Honesty note:** every number the app shows is reproduced from the final notebook
`docs/MGT16502_Project_70202130_PakkaOrder_Notebook.ipynb` (Google Colab, Python 3.13). Numbers are
never invented or rounded up; tests assert them against the notebook output. Cost figures are
illustrative (assumed costs, not observed).

## Download for Windows

1. Open the [**Releases** page](https://github.com/AsadUllah-AI-Eng/pakkaorder/releases/latest) and download `PakkaOrder-windows.zip` from the latest release.
2. Unzip it anywhere (for example your Desktop).
3. Run `PakkaOrder\PakkaOrder.exe`. A window opens with the full app; closing it stops the app.

**Requirements:** Windows 10 or 11, 64-bit, with the Microsoft Edge **WebView2 runtime** (already
installed on most Windows 10/11 PCs; otherwise get it free from Microsoft). No Python, no dataset
and no internet connection are needed.

**SmartScreen:** the app is not code-signed, so Windows may show "Windows protected your PC". Click
**More info -> Run anyway**.

To build the exe yourself see [docs/DESKTOP.md](docs/DESKTOP.md).

## Folder layout

| Folder | Contents |
|---|---|
| `ml/` | Data pipeline, model training, artifact export |
| `backend/` | FastAPI service |
| `frontend/` | React + Vite + TypeScript UI |
| `desktop/` | pywebview + PyInstaller desktop build |
| `artifacts/` | Small exported model/metric files |
| `tests/` | pytest tests |
| `docs/` | Final notebook |
| `data/` | The dataset CSV (git-ignored, never committed) |
| `.github/workflows/` | CI |

## Setup (Windows)

```powershell
py -3.13 -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
```

Download the dataset from Kaggle (`zusmani/pakistans-largest-ecommerce-dataset`) and put
`Pakistan Largest Ecommerce Dataset.csv` in `data/`.

## Run the API

From the repo root (with the venv active):

```powershell
uvicorn backend.app.main:app --reload
```

Then open http://127.0.0.1:8000/docs for the interactive API docs. All routes are under `/api`
(`/api/health`, `/api/overview`, `POST /api/score`, `/api/cases`, `/api/metrics`, `/api/curves`,
`/api/coefficients`, `/api/tree`, `/api/rules`, `/api/policies`, `/api/fairness`, `/api/eda`,
`/api/cost/scenarios`, `POST /api/cost/simulate`). The API loads `artifacts/` once at startup and
never retrains; no dataset is needed. If `frontend/dist` exists it is served at `/`.

## Run tests

```powershell
ruff check .
pytest                 # all tests (data tests need the CSV in data/)
pytest -m "not data"   # what CI runs
```

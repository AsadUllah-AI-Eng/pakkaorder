# PakkaOrder

[![CI](https://github.com/AsadUllah-AI-Eng/pakkaorder/actions/workflows/ci.yml/badge.svg)](https://github.com/AsadUllah-AI-Eng/pakkaorder/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/AsadUllah-AI-Eng/pakkaorder)](https://github.com/AsadUllah-AI-Eng/pakkaorder/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**PakkaOrder** ("a confirmed order") helps a seller decide what to do with a **cash-on-delivery
(COD)** order before it ships. For each order, **Logistic Regression** estimates the risk p that it
fails (cancelled or refunded). A **9-rule expert system** then picks one action and shows the rule
that fired:

**DISPATCH** · **CONFIRM_CALL** · **ADVANCE_PAYMENT**

It is the demo app for the course research article on COD order verification in Pakistan
(*MGT16502 Introduction to AI and Programming*, The University of Lahore). It is trained on Kaggle's
*Pakistan's Largest E-Commerce Dataset* (2016–2018).

![PakkaOrder Order Check page: Case A, risk 0.726, rule R2, advance payment](docs/screenshots/03-order-check-case-a.png)

## Features

- **Order Check** – enter an order or pick one of the article's cases. You get the failure risk, the
  recommended action with its rule and reason, the five factors behind the risk, and the full rule
  path (R1–R9, forward chaining, first match fires). A single risk cut-off is shown alongside for
  comparison.
- **Overview** – the problem, the data funnel, how the system works and its headline results.
- **Models** – test metrics of Logistic Regression, Decision Tree, k-NN and two baselines;
  precision–recall curves; confusion matrix; validation tuning; coefficients; and the tree's top
  levels.
- **Rules & Policies** – how each rule performed on 2018 orders, and the rules compared with
  simpler policies.
- **Cost Simulator** – cost per order under your own assumptions (clearly labelled
  *illustrative*), with all 27 notebook scenarios.
- **Fairness** – which customer groups get checked (failed caught vs good orders burdened).
- **About** – project, data, privacy, limitations and the live check that the numbers match the
  notebook.
- Dark and light themes. Keyboard and screen-reader friendly: axe-core runs on every page in the
  tests. Runs fully offline as a Windows app.

New to the app? Read the [user guide](docs/USER_GUIDE.md). Presenting it? See the
[3-minute demo script](docs/DEMO_SCRIPT.md).

## Architecture

```mermaid
flowchart LR
    NB["Final notebook<br/>docs/*.ipynb"] --> EX["Colab export<br/>python -m ml.export<br/>(ml/, reference platform)"]
    DS[("Kaggle dataset<br/>data/ – not committed")] --> EX
    EX --> AR["artifacts/<br/>LR + DT models (joblib)<br/>JSON results, test scores"]
    AR --> API["FastAPI backend<br/>backend/app<br/>loads once, never retrains,<br/>checks 151 numbers at startup"]
    API -- "/api/*" --> UI["React UI<br/>frontend/ (Vite + TypeScript)"]
    UI --> WEB["Browser<br/>uvicorn → http://127.0.0.1:8000"]
    UI --> WIN["Windows app<br/>desktop/ (pywebview + PyInstaller)<br/>PakkaOrder.exe"]
```

The notebook is the single source of truth. `ml/` reproduces its Sections 2–8, and `ml.export` was
run in **Google Colab** to write `artifacts/`. The API and the desktop app only read those files. No
dataset is needed to run the app.

## How the numbers match the research article

Every number the app shows comes from the exported artifacts, which reproduce the final notebook's
printed output. Nothing is typed into the UI, rounded up or "improved".

- **151/151 checks.** `ml/expected.py` lists the 151 headline numbers in the article: data counts,
  split sizes, test metrics, confusion matrix, rule results, policies, costs, test cases and
  fairness. `tests/test_artifacts.py` asserts them strictly (counts exact, ratios ±0.0005). The API
  runs the same check at startup and the About page shows **151/151 checks pass**.
- **Colab is the reference platform.** The artifacts were exported in Colab (Linux, Python 3.13)
  with the pinned libraries. Rebuilding locally on Windows (`tests/test_pipeline.py`, needs the CSV)
  matches all data counts exactly. Floating-point differences can move model-derived numbers by at
  most one order at a cut-off, so that test allows ±1 order / ±0.0015 / ±0.15 pp.
- **Pinned environment:** Python 3.13, scikit-learn 1.9.1, pandas 2.2.3, numpy 2.4.6, scipy 1.16.3,
  `SEED = 42`. The API reports whether the running versions match the pins.

Headline results on the 2018 test set (31,339 orders, 36.2% failed): Logistic Regression PR-AUC
**0.541** vs **0.362** for a no-skill baseline. The expert system acts on **41.1%** of orders and
catches **56.1%** of failed orders, with **15.1%** asked for advance payment.

## Quick start

### Windows app (no installation)

1. Download `PakkaOrder-windows.zip` from the
   [latest release](https://github.com/AsadUllah-AI-Eng/pakkaorder/releases/latest).
2. Unzip it anywhere and run `PakkaOrder\PakkaOrder.exe`. Closing the window stops the app.

Needs Windows 10 or 11 (64-bit) with the Microsoft Edge **WebView2 runtime**, which most PCs already
have. No Python, dataset or internet connection is needed. The app is not code-signed, so if
SmartScreen warns, click **More info → Run anyway**. To check a download, run
`PakkaOrder\PakkaOrder.exe --selftest | Out-Host` in PowerShell.

<img src="docs/qr_release.png" alt="QR code to the latest PakkaOrder release" width="140">

### Run from source

Needs Python 3.13 and, for the UI, Node 24.

```powershell
git clone https://github.com/AsadUllah-AI-Eng/pakkaorder.git
cd pakkaorder
py -3.13 -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt

cd frontend; npm ci; npm run build; cd ..   # build the UI once
uvicorn backend.app.main:app                # open http://127.0.0.1:8000
```

- API docs: http://127.0.0.1:8000/docs. All routes are under `/api`: `health`, `overview`,
  `POST score`, `cases`, `metrics`, `curves`, `coefficients`, `tree`, `rules`, `policies`,
  `fairness`, `eda`, `cost/scenarios` and `POST cost/simulate`.
- UI development with hot reload: run `uvicorn backend.app.main:app --reload`, then
  `cd frontend; npm run dev` and open http://localhost:5173 (it proxies `/api` to port 8000).
- Desktop window from source: `pip install -r requirements-desktop.txt`, then
  `python -m desktop.run_app`. To build the exe, see [docs/DESKTOP.md](docs/DESKTOP.md).
- Rebuilding the pipeline from the data (optional): put `Pakistan Largest Ecommerce Dataset.csv`
  from Kaggle (`zusmani/pakistans-largest-ecommerce-dataset`) in `data/`.

## Tests and CI

```powershell
ruff check .
pytest -m "not data"      # what CI runs: artifacts, API, desktop self-test, versions
pytest                    # also the data tests (need the CSV in data/)
cd frontend
npm run lint
npm test -- --run         # pages, components and the axe-core accessibility check
npm run build
```

- **CI** (`.github/workflows/ci.yml`) runs on every pull request and on pushes to `main`: ruff and
  `pytest -m "not data"` on Python 3.13, and lint, tests and build of the frontend on Node 24.
- **Release** (`.github/workflows/release.yml`) runs when a tag `v*` is pushed. On Windows it builds
  the exe, runs `--selftest` (Case A must give 0.726 / R2 / ADVANCE_PAYMENT) and publishes
  `PakkaOrder-windows.zip` as a GitHub Release.

## Folder layout

| Folder | Contents |
|---|---|
| `ml/` | Data pipeline, models, expert system, artifact export |
| `backend/` | FastAPI service |
| `frontend/` | React + Vite + TypeScript UI |
| `desktop/` | pywebview launcher and PyInstaller build |
| `artifacts/` | Exported models and results (from Colab) |
| `tests/` | pytest tests (numbers asserted against the notebook) |
| `docs/` | Final notebook, user guide, demo script, desktop build notes, screenshots |
| `data/` | The dataset CSV (git-ignored, never committed) |
| `.github/workflows/` | CI and release |

## Limitations and responsible use

- **Limits:** one marketplace, data from 2016–2018, and moderate model skill (test PR-AUC 0.541 vs
  0.362 for a no-skill baseline). Behaviour and prices may have changed since, and other shops may
  differ.
- **Costs are illustrative:** the Cost Simulator uses assumed costs, not observed ones. Rupee
  amounts elsewhere are real prices from the dataset (2016–2018).
- **A recommendation, not a decision:** the seller decides. Each action comes with the rule that
  fired, so a person can check it.
- **Fairness:** the rules burden some groups more, e.g. good customers ordering above Rs 5,000 (see
  the Fairness page). The data has no gender, city or income field, but order value and category may
  act as proxies. Review these patterns and limit advance-payment requests to customers with a good
  history before real use.
- **Privacy:** the artifacts and API hold no customer IDs, order numbers, SKUs, names, phones or
  addresses. Scoring runs locally.

## Citation

Ullah, A. (2026). *PakkaOrder: Decision Tree and Logistic Regression Order-Cancellation Prediction
and a Rule-Based Order-Verification Expert System for Cash-on-Delivery E-Commerce in Pakistan*
[Course research article, MGT16502, The University of Lahore].

Dataset: Usmani, Z. *Pakistan's Largest E-Commerce Dataset* [Data set]. Kaggle.
https://www.kaggle.com/datasets/zusmani/pakistans-largest-ecommerce-dataset

## License

The code is released under the [MIT License](LICENSE). The dataset is not included and keeps its own
terms on Kaggle.

To regenerate the release QR code (`segno` is a pinned dev dependency only):
`segno --error=h --scale=12 --border=4 --output=docs/qr_release.png https://github.com/AsadUllah-AI-Eng/pakkaorder/releases/latest`

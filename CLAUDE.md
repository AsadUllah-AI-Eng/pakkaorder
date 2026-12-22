# CLAUDE.md – PakkaOrder app (permanent rules for Claude Code)

## 1. What this project is
PakkaOrder is the demo app for an MSAIDA course project (MGT16502 Introduction to AI and Programming,
University of Lahore, student Asad Ullah 70202130, instructor Dr Muhammad Umar Nasir).
Research title: "PakkaOrder: Decision Tree and Logistic Regression Order-Cancellation Prediction and a
Rule-Based Order-Verification Expert System for Cash-on-Delivery E-Commerce in Pakistan".

A cash-on-delivery (COD) order goes in → Logistic Regression gives a failure risk p → a 9-rule expert
system returns one action (DISPATCH / CONFIRM_CALL / ADVANCE_PAYMENT) plus the rule that fired.

## 2. Single source of truth
- `docs/MGT16502_Project_70202130_PakkaOrder_Notebook.ipynb` is the FINAL notebook (run in Google Colab,
  Python 3.13, 0 errors). Every number the app shows must equal this notebook's printed output.
- **Never invent, round up or "improve" a number.** If the app cannot reproduce a number, stop and report it.
- Do not change the data cleaning, features, split, model settings, seed, risk cut-offs or rules.

### Reference platform
- Colab (Linux) is the reference: the committed artifacts are exported there and `tests/test_artifacts.py` checks them strictly.
- Windows floating-point can move up to one order across a cut-off, so the local rebuild (`tests/test_pipeline.py`) allows ±1 order / ±0.0015 / ±0.15 pp on model-derived numbers only.

## 3. Environment (pinned – do not upgrade)
- Python 3.13 in `.venv` (created with `py -3.13 -m venv .venv`).
- `scikit-learn==1.9.1`, `pandas==2.2.3`, `numpy==2.4.6`, `scipy==1.16.3` exactly (same as Colab). `SEED = 42`.
- Dataset: `data/Pakistan Largest Ecommerce Dataset.csv` (Kaggle: zusmani/pakistans-largest-ecommerce-dataset).
  The notebook downloads it with kagglehub; the app reads the local file instead. `data/` is git-ignored.
- Node 24 for the frontend.

## 4. Pipeline (reproduce notebook Sections 2–8 exactly – read the notebook code, do not re-design)
1. Read CSV (1,048,575 rows × 26) → drop completely empty rows (464,051) and the 5 empty `Unnamed` columns → 584,524 × 21.
2. Keep COD: `payment_method` in {cod, cashatdoorstep} → 272,692 item rows.
3. Outcome: failed = {canceled, order_refunded, refund}; success = {complete, received}; other statuses dropped later.
4. Group item rows into orders by `increment_id`. `grand_total` is the ORDER total repeated on every line → take it once (do not sum).
5. 183,093 COD orders → 181,953 resolved → **181,059** after dropping missing customer and zero-value orders; 75,436 customers; failed 31.7%.
6. Features (13 inputs = 12 numeric + main_category), known at checkout; customer history uses orders on EARLIER days only (no leakage). Exclude `BI Status`, `MV`.
7. Time split: train Jul 2016–Dec 2017 (149,720; 30.7% failed) – fit part 106,696 – validation Jul–Dec 2017 (43,024); test Jan–Aug 2018 (31,339; 36.2% failed).
8. Models in pipelines (StandardScaler + OneHotEncoder fitted on training data only):
   Logistic Regression (C=0.1, class_weight balanced) – Decision Tree (depth 10, min 100 per leaf, balanced) – k-NN (k=75) – DummyClassifier (stratified; always "failed").
9. Risk bands from training predictions of LR: medium ≥ 0.493 (median), high ≥ 0.599 (80th percentile) – compute with the notebook's code; keep the computed floats.
10. Expert system: copy `expert_system()` from the notebook exactly (rules R1–R9, first match fires).

## 5. Expected numbers (tests must assert these; ratios ±0.0005, counts exact)
**Data:** 584,524 item rows · 272,692 COD item rows · 183,093 COD orders · 181,059 final orders · 75,436 customers · train 149,720 · validation 43,024 · test 31,339.

**Test-set metrics (cut-off 0.5):**
| Model | Accuracy | Precision | Recall | F1 | ROC-AUC | PR-AUC | Train PR-AUC | Flagged % |
|---|---|---|---|---|---|---|---|---|
| Dummy (stratified) | 0.553 | 0.361 | 0.305 | 0.330 | 0.499 | 0.362 | 0.307 | 30.547 |
| Dummy (always 'failed') | 0.362 | 0.362 | 1.000 | 0.532 | 0.500 | 0.362 | 0.307 | 100.000 |
| Logistic Regression | 0.570 | 0.443 | 0.722 | 0.549 | 0.663 | 0.541 | 0.476 | 59.035 |
| Decision Tree | 0.588 | 0.455 | 0.700 | 0.551 | 0.660 | 0.527 | 0.548 | 55.742 |
| k-NN | 0.670 | 0.612 | 0.244 | 0.349 | 0.651 | 0.526 | 0.567 | 14.455 |

LR confusion matrix (test, cut-off 0.5): TN 9,683 · FP 10,311 · FN 3,155 · TP 8,190.
Validation PR-AUC: LR C=0.1 0.5124 / C=1 0.5122; DT depth 10 0.5242; k-NN k=75 0.5147.

**Rules on 2018 test (orders, failed %):** R1 984 61.1 · R2 3,757 57.9 · R3 3,993 49.9 · R4 974 36.6 · R5 1,178 40.1 · R6 1,984 38.9 · R7 2,391 31.0 · R8 978 20.2 · R9 15,100 26.7.

**Policies (% of test orders):** Expert system – acted 41.1, failed caught 56.1, good burdened 32.5, advance payment 15.1 · Same-volume cut-off p ≥ 0.546 – 41.1, 56.2, 32.5, 0.0 · Cut-off p ≥ 0.5 – 59.0, 72.2, 51.6, 0.0 · Dispatch all – 0, 0, 0, 0.

**Cost model (ILLUSTRATIVE, assumed costs):** 27 scenarios (L ∈ {250, 400, 600}, q ∈ {0.10, 0.25, 0.40}, a ∈ {0.1, 0.2, 0.4}); rules cheapest in 15 of 27; base case L=400, q=0.25, a=0.2 → rules Rs 125.9/order, same-volume 132.7, cut-off 0.5 130.5, dispatch all 144.8.

**Test cases:** A 0.726 high R2 ADVANCE_PAYMENT · B 0.506 medium R8 DISPATCH · C 0.742 high R1 ADVANCE_PAYMENT · D 0.382 low R7 DISPATCH. Startup in action (Rs 8,500 appliance, 1 earlier order that failed) → 0.81 high R2 ADVANCE_PAYMENT.

**Fairness (rules, test):** New 16,447 orders 36.6% failed, caught 48.7%, good burdened 28.7% · Returning 14,892, 35.7%, 64.6%, 36.6% · Discounted 3,139, 22.6%, 63.8%, 46.5% · Full price 28,200, 37.7%, 55.6%, 30.6% · ≤Rs 1k 9,582, 33.0%, 38.7%, 20.2% · >Rs 5k 5,721, 55.1%, 89.3%, 81.8%.

## 6. Honesty rules for the UI
- The app never shows a number that was not computed from the model or the exported artifacts.
- Cost figures are labelled "Illustrative – assumed costs, not observed".
- Rs amounts are real rupees from the dataset (2016–2018 prices).
- Show the limitation note: one marketplace, 2016–2018, moderate model skill (PR-AUC 0.541 vs 0.362 baseline).
- No personal data: artifacts never contain customer IDs, order numbers or SKUs.

## 7. Repository rules
- Folders: `ml/` (pipeline + export), `backend/` (FastAPI), `frontend/` (React/Vite/TS), `desktop/` (pywebview + PyInstaller), `artifacts/` (small exported files), `docs/`, `data/` (ignored), `.github/workflows/`.
- One feature branch + one PR per task (`gh pr create`); never push to `main`, never merge yourself. Report the PR link and a test checklist.
- Never commit data, zips, `.env`, tokens or `kaggle.json`. Model files with `joblib compress=3`; keep artifacts small.
- Code style: Python type hints, docstrings, `ruff`-clean; TypeScript strict; small, commented functions so the student can explain them in a viva.
- Scoring uses `n_jobs=1` (deterministic).

"""PakkaOrder API: serves the Colab artifacts and scores new COD orders.

Run from the repo root:  uvicorn backend.app.main:app --reload   ->  http://127.0.0.1:8000/docs
Everything is loaded once at startup from artifacts/; nothing is ever retrained here.
"""

import json
import sys
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import scipy
import sklearn
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from backend.app import schemas as s
from ml import config
from ml import expert_system as es
from ml.expected import compare

DIST = config.ROOT / "frontend" / "dist"
LIMITATION = ("One marketplace, 2016-2018 data, moderate model skill "
              "(test PR-AUC 0.541 vs 0.362 for a no-skill baseline).")
FEATURE_LABELS = {
    "log_value": "Order value", "discount_pct": "Discount %", "n_items": "Number of items",
    "total_qty": "Total quantity", "n_categories": "Number of categories",
    "tenure_months": "Customer tenure (months)", "prior_orders": "Earlier orders",
    "prior_failed": "Earlier failed orders", "prior_fail_rate": "Earlier failure rate",
    "new_customer": "New customer", "month": "Month", "dayofweek": "Day of week",
}

# Filled once by `lifespan`; read-only afterwards.
A: dict = {}


def label(feature: str) -> str:
    """Readable name of a transformed LR feature, e.g. 'main_category_Books' -> 'Category: Books'."""
    if feature.startswith("main_category_"):
        return "Category: " + feature.removeprefix("main_category_")
    return FEATURE_LABELS[feature]


def load_artifacts(folder: Path = config.ARTIFACTS_DIR) -> dict:
    """Read every artifact file once: both models, all JSON files and the test-score table."""
    art: dict = {"files": sorted(p.name for p in folder.iterdir() if p.name != "README.md")}
    art["lr"] = joblib.load(folder / "lr_model.joblib")
    art["dt"] = joblib.load(folder / "dt_model.joblib")
    for path in folder.glob("*.json"):
        art[path.stem] = json.loads(path.read_text(encoding="utf-8"))
    # The policies need columns p and action, as in ml.expert_system.build_policies
    te = pd.read_csv(folder / "test_scores.csv.gz").rename(columns={"p_lr": "p"})
    art["te"] = te
    art["policy_actions"], _ = es.build_policies(te)
    art["categories"] = art["lr"][0].named_transformers_["cat"].categories_[0].tolist()
    # Same check as tests/test_artifacts.py: every CLAUDE.md section 5 number vs the artifacts
    art["checks"] = compare(art)
    return art


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    """Load the artifacts at startup."""
    A.update(load_artifacts())
    yield
    A.clear()


app = FastAPI(title="PakkaOrder API", version="1.0.0", lifespan=lifespan,
              description="COD order-failure risk (Logistic Regression) + 9-rule expert system. "
                          "Numbers come from the Colab notebook's exported artifacts.")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173"],
                   allow_methods=["*"], allow_headers=["*"])


# ---------- status ----------
@app.get("/api/health", response_model=s.Health)
def health() -> dict:
    """Service status, pinned library versions, loaded artifact files and notebook checks passed."""
    versions = {"python": ".".join(map(str, sys.version_info[:3])), "scikit-learn": sklearn.__version__,
                "pandas": pd.__version__, "numpy": np.__version__, "scipy": scipy.__version__}
    pins = (config.SKLEARN_VERSION, config.PANDAS_VERSION, config.NUMPY_VERSION,
            config.SCIPY_VERSION)
    match = (sys.version_info[:2] == config.PYTHON_VERSION
             and tuple(list(versions.values())[1:]) == pins)
    return {"status": "ok", "versions": versions, "versions_match_pins": match,
            "artifacts": A["files"], "checks_passed": sum(ok for *_, ok in A["checks"]),
            "checks_total": len(A["checks"])}


@app.get("/api/overview", response_model=s.Overview)
def overview() -> dict:
    """Data funnel, failure rates, split sizes, chosen models, headline test metrics, policies."""
    m, c = A["metrics"], A["metrics"]["data_counts"]
    return {
        "data_funnel": {k: v for k, v in c.items() if k != "failed_share"},
        "failed_pct": {"all": 100 * c["failed_share"],
                       **{k: 100 * v["failed_share"] for k, v in m["split"].items()}},
        "split_orders": {k: v["orders"] for k, v in m["split"].items()},
        "chosen": m["chosen"], "cutoff": m["cutoff"],
        "risk_bands": {"medium": A["risk_bands"]["medium"], "high": A["risk_bands"]["high"]},
        "test_metrics": m["test_metrics"],
        "policies": A["policies"]["policies"],
        "limitation": LIMITATION,
    }


# ---------- scoring ----------
def to_order(req: s.ScoreRequest) -> dict:
    """Turn the request into the 13 model features with the notebook's make_order."""
    return es.make_order(value=req.order_value, category=req.main_category, n_items=req.n_items,
                         tenure=req.tenure_months, prior_orders=req.prior_orders,
                         prior_failed=req.prior_failed,
                         discount=req.discount_pct * req.order_value / 100,
                         month=req.month, dayofweek=req.dayofweek,
                         total_qty=req.total_qty, n_categories=req.n_categories)


def contributions(order: dict, top: int = 5) -> list[dict]:
    """Largest |LR coefficient x transformed feature value| terms for one order."""
    pre, lr = A["lr"][0], A["lr"][-1]
    x = pre.transform(pd.DataFrame([order])[es.FEATURES])
    x = x.toarray()[0] if hasattr(x, "toarray") else np.asarray(x)[0]
    terms = lr.coef_[0] * x
    names = [n.split("__")[1] for n in pre.get_feature_names_out()]
    order_idx = np.argsort(-np.abs(terms))[:top]
    return [{"feature": names[i], "label": label(names[i]), "contribution": float(terms[i])}
            for i in order_idx]


@app.post("/api/score", response_model=s.ScoreResponse)
def score(req: s.ScoreRequest) -> dict:
    """Score one order: LR failure probability, risk band, the rule that fired and its action.

    Also returns the plain cut-off decision (p >= 0.5), the five features that moved the
    log-odds most, and the rule trace (R1..R9, each condition part, fired / not checked). `main_category` must be one of the categories in /api/rules (422 otherwise).
    """
    if req.main_category not in A["categories"]:
        raise HTTPException(422, f"main_category must be one of {A['categories']}")
    order = to_order(req)
    p = es.score_order(A["lr"], order)
    medium, high = A["risk_bands"]["medium"], A["risk_bands"]["high"]
    action, rule, band = es.expert_system(order, p, medium, high)
    return {"p": p, "band": band, "rule": rule, "action": action, "reason": es.RULE_REASONS[rule],
            "single_cutoff_0_5": "CONFIRM_CALL" if p >= 0.5 else "DISPATCH",
            "top_contributions": contributions(order),
            "trace": es.rule_trace(order, p, medium, high)}


@app.get("/api/cases", response_model=s.Cases)
def cases() -> dict:
    """Test cases A-D and the startup order: API inputs plus the result the notebook printed."""
    def case(row: dict) -> dict:
        return {**row, "inputs": {k: row["inputs"][k] for k in s.ScoreRequest.model_fields}}
    tc = A["test_cases"]
    return {"cases": [case(r) for r in tc["cases"]], "startup": case(tc["startup"])}


# ---------- analytics (exported JSON, reshaped) ----------
@app.get("/api/metrics", response_model=s.Metrics)
def metrics() -> dict:
    """Test-set metrics of every model at cut-off 0.5, LR confusion matrix, validation scores."""
    m = A["metrics"]
    keys = {"Accuracy": "accuracy", "Precision": "precision", "Recall": "recall", "F1": "f1",
            "ROC-AUC": "roc_auc", "PR-AUC": "pr_auc", "Train PR-AUC": "train_pr_auc",
            "Flagged %": "flagged_pct"}
    rows = [{"model": name, **{keys[k]: v for k, v in row.items()}}
            for name, row in m["test_metrics"].items()]
    return {"cutoff": m["cutoff"], "test_metrics": rows,
            "lr_confusion_matrix": m["lr_confusion_matrix"], "validation": m["validation"],
            "chosen": m["chosen"]}


@app.get("/api/curves", response_model=s.Curves)
def curves() -> dict:
    """Precision-recall curves of LR, Decision Tree and k-NN on the 2018 test set."""
    pc = A["pr_curves"]
    return {"no_skill": pc["no_skill"],
            "models": [{"model": name, **c} for name, c in pc["models"].items()]}


@app.get("/api/coefficients", response_model=s.Coefficients)
def coefficients() -> dict:
    """LR coefficients on standardised / one-hot features with readable labels."""
    lc = A["lr_coefficients"]
    return {"intercept": lc["intercept"],
            "coefficients": [{**c, "label": label(c["feature"])} for c in lc["coefficients"]]}


@app.get("/api/tree", response_model=s.Tree)
def tree() -> dict:
    """Top three levels of the decision tree (numeric thresholds standardised + original)."""
    return A["tree_top"]


@app.get("/api/rules", response_model=s.Rules)
def rules() -> dict:
    """The nine rules with their reason, test-set orders and failed %, and the risk cut-offs."""
    return {**A["risk_bands"], "categories": A["categories"],
            "rules": [{**r, "reason": es.RULE_REASONS[r["rule"]]} for r in A["rules"]["rules"]]}


@app.get("/api/policies", response_model=s.Policies)
def policies() -> dict:
    """Expert system vs single cut-offs vs dispatch-all on the 2018 test set."""
    return A["policies"]


@app.get("/api/fairness", response_model=s.Fairness)
def fairness() -> dict:
    """Failed orders caught vs good orders burdened, per customer / discount / value / category."""
    return A["fairness"]


@app.get("/api/eda", response_model=s.Eda)
def eda() -> dict:
    """Failure rate by category, value band, customer history and month."""
    return A["eda"]


# ---------- illustrative cost model ----------
@app.get("/api/cost/scenarios", response_model=s.Scenarios)
def cost_scenarios() -> dict:
    """The 27 assumed-cost scenarios. Illustrative - assumed costs, not observed."""
    return A["cost_scenarios"]


@app.post("/api/cost/simulate", response_model=s.SimulateResponse)
def cost_simulate(req: s.SimulateRequest) -> dict:
    """Cost per order (Rs) of each policy for your own L, q, a, on the 2018 test orders.

    Same formula as the notebook (ml.expert_system.cost_per_order). Illustrative - assumed costs,
    not observed.
    """
    cs = A["cost_scenarios"]
    call_cost, margin = cs["assumptions"]["call_cost"], cs["assumptions"]["margin"]
    costs = [{"key": k, "name": name,
              "cost_per_order": es.cost_per_order(A["te"], act, L=req.L, call_cost=call_cost,
                                                  q=req.q, a=req.a, margin=margin)}
             for k, (name, act) in A["policy_actions"].items()]
    return {"label": cs["label"], "L": req.L, "q": req.q, "a": req.a, "call_cost": call_cost,
            "margin": margin, "costs": costs,
            "cheapest": min(costs, key=lambda c: c["cost_per_order"])["key"]}


# ---------- built frontend (optional) ----------
if DIST.is_dir():
    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str) -> FileResponse:
        """Serve frontend/dist; unknown paths fall back to index.html (client-side routing)."""
        if path.startswith("api/") or path == "api":
            raise HTTPException(404)
        f = (DIST / path).resolve()
        if path and f.is_file() and f.is_relative_to(DIST.resolve()):
            return FileResponse(f)
        return FileResponse(DIST / "index.html")

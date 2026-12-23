"""API tests: run against the committed artifacts, no dataset needed (runs in CI)."""

import itertools
import json
import tomllib
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from backend.app.main import app
from ml import config
from ml import expert_system as es
from ml.expected import expected

GET_ROUTES = ["/api/health", "/api/overview", "/api/cases", "/api/metrics", "/api/curves",
              "/api/coefficients", "/api/tree", "/api/rules", "/api/policies", "/api/fairness",
              "/api/eda", "/api/cost/scenarios"]
PERSONAL_KEYS = {"customer_id", "customer id", "increment_id", "order_id", "order_number", "sku"}
BASE = {"L": 400, "q": 0.25, "a": 0.2}


@pytest.fixture(scope="module")
def client() -> Iterator[TestClient]:
    """One client for the module; `with` runs the lifespan that loads the artifacts."""
    with TestClient(app) as c:
        yield c


def test_health(client: TestClient) -> None:
    """Health is ok and lists every artifact file."""
    body = client.get("/api/health").json()
    assert body["status"] == "ok"
    assert {"lr_model.joblib", "dt_model.joblib", "test_scores.csv.gz",
            "metrics.json"} <= set(body["artifacts"])
    assert body["versions"]["scikit-learn"] == "1.9.1"
    assert body["checks_passed"] == body["checks_total"] == len(expected())


def test_overview_counts(client: TestClient) -> None:
    """Funnel and split counts equal CLAUDE.md."""
    body = client.get("/api/overview").json()
    e = expected()
    for k in ["item_rows", "cod_item_rows", "cod_orders", "resolved_orders", "final_orders",
              "customers"]:
        assert body["data_funnel"][k] == e[f"data.{k}"][0]
    for k in ["train", "fit", "validation", "test"]:
        assert body["split_orders"][k] == e[f"split.{k}"][0]
    assert abs(body["failed_pct"]["all"] - 31.7) <= 0.05
    assert body["chosen"] == {"LR": "C=0.1", "DT": "depth=10", "kNN": "k=75"}


@pytest.mark.parametrize("case", ["A", "B", "C", "D", "startup"])
def test_score_cases(client: TestClient, case: str) -> None:
    """Scoring each notebook case gives the CLAUDE.md p (+/-0.0005), band, rule and action."""
    cases = client.get("/api/cases").json()
    row = cases["startup"] if case == "startup" else next(
        c for c in cases["cases"] if c["name"].startswith(f"{case}:"))
    body = client.post("/api/score", json=row["inputs"]).json()
    e = expected()
    assert abs(body["p"] - row["p"]) <= 0.0005
    assert abs(body["p"] - e[f"case.{case}.p"][0]) <= e[f"case.{case}.p"][1]
    for f in ["band", "rule", "action"]:
        assert body[f] == e[f"case.{case}.{f}"][0]
    assert body["single_cutoff_0_5"] == row["single_cutoff_0_5"]
    assert body["reason"] and len(body["top_contributions"]) == 5


@pytest.mark.parametrize("case", ["A", "B", "C", "D", "startup"])
def test_score_trace_cases(client: TestClient, case: str) -> None:
    """The trace's fired rule is the returned rule; earlier rules failed, later ones not checked."""
    cases = client.get("/api/cases").json()
    row = cases["startup"] if case == "startup" else next(
        c for c in cases["cases"] if c["name"].startswith(f"{case}:"))
    body = client.post("/api/score", json=row["inputs"]).json()
    trace = body["trace"]
    assert [t["rule"] for t in trace] == [f"R{i}" for i in range(1, 10)]
    fired = [t for t in trace if t["status"] == "fired"]
    assert len(fired) == 1 and fired[0]["rule"] == body["rule"] == expected()[f"case.{case}.rule"][0]
    assert fired[0]["action"] == body["action"] and all(p["value"] for p in fired[0]["parts"])
    i = trace.index(fired[0])
    for t in trace[:i]:
        assert t["status"] == "not_matched" and not all(p["value"] for p in t["parts"])
    for t in trace[i + 1:]:
        assert t["status"] == "not_checked" and all(p["value"] is None for p in t["parts"])


def test_trace_never_disagrees_with_expert_system() -> None:
    """On a grid over every rule threshold, rule_trace fires the rule expert_system returns."""
    medium, high = 0.493, 0.599
    grid = itertools.product([0.2, medium, 0.55, high, 0.9],  # p: low / medium / high edges
                             [300, 500, 501, 2500, 2501, 5000, 5001],  # order value
                             [(0, 0), (1, 1), (2, 0), (2, 1), (3, 0), (3, 1), (4, 3)],
                             ["Books", "Mobiles & Tablets"])
    for p, value, (prior, failed), cat in grid:
        order = es.make_order(value, cat, 1, 0, prior, failed)
        action, rule, _ = es.expert_system(order, p, medium, high)
        fired = [t for t in es.rule_trace(order, p, medium, high) if t["status"] == "fired"]
        assert [(t["rule"], t["action"]) for t in fired] == [(rule, action)], (p, value, prior, cat)


def test_cost_simulate_base_case(client: TestClient) -> None:
    """L=400, q=0.25, a=0.2 gives the notebook's base-case costs (+/-0.05) and is illustrative."""
    body = client.post("/api/cost/simulate", json=BASE).json()
    costs = {c["key"]: c["cost_per_order"] for c in body["costs"]}
    want = {"expert_system": 125.9, "same_volume": 132.7, "cutoff_0_5": 130.5,
            "dispatch_all": 144.8}
    for k, v in want.items():
        assert abs(costs[k] - v) <= 0.05, k
    assert body["illustrative"] is True and body["cheapest"] == "expert_system"


@pytest.mark.parametrize("change", [
    {"main_category": "Cars"}, {"order_value": 0}, {"discount_pct": 101}, {"month": 13},
    {"dayofweek": 7}, {"prior_orders": 1, "prior_failed": 2}, {"n_items": 0},
])
def test_score_invalid_inputs(client: TestClient, change: dict) -> None:
    """Out-of-range or unknown inputs are rejected with 422."""
    order = {"order_value": 1000, "main_category": "Books", **change}
    assert client.post("/api/score", json=order).status_code == 422


@pytest.mark.parametrize("change", [{"L": 0}, {"q": 1.5}, {"a": -0.1}, {"L": "x"}])
def test_simulate_invalid_inputs(client: TestClient, change: dict) -> None:
    """Invalid cost assumptions are rejected with 422."""
    assert client.post("/api/cost/simulate", json={**BASE, **change}).status_code == 422


def keys(obj: object) -> Iterator[str]:
    """Every dict key in a nested JSON value."""
    if isinstance(obj, dict):
        for k, v in obj.items():
            yield k
            yield from keys(v)
    elif isinstance(obj, list):
        for v in obj:
            yield from keys(v)


def test_no_personal_data(client: TestClient) -> None:
    """No endpoint returns a customer id, order number or SKU field."""
    bodies = [client.get(r).json() for r in GET_ROUTES]
    bodies.append(client.post("/api/score", json={"order_value": 1000,
                                                  "main_category": "Books"}).json())
    bodies.append(client.post("/api/cost/simulate", json=BASE).json())
    found = {k for b in bodies for k in keys(b) if k.lower() in PERSONAL_KEYS}
    assert not found


def test_every_get_route_ok(client: TestClient) -> None:
    """Every analytics route answers 200 (its response model validates the artifact)."""
    for r in GET_ROUTES:
        assert client.get(r).status_code == 200, r


def test_versions_match() -> None:
    """One release number: pyproject.toml, the FastAPI app and the frontend package.json."""
    py = tomllib.loads((config.ROOT / "pyproject.toml").read_text(encoding="utf-8"))
    js = json.loads((config.ROOT / "frontend" / "package.json").read_text(encoding="utf-8"))
    assert py["project"]["version"] == app.version == js["version"] == "1.0.0"

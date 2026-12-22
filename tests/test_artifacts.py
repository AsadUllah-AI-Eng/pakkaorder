"""Checks the committed artifacts against CLAUDE.md section 5 (no dataset needed; runs in CI)."""

import json

import joblib
import pandas as pd
import pytest

from ml.config import ARTIFACTS_DIR
from ml.expected import compare, expected
from ml.expert_system import STARTUP_ORDER, TEST_ORDERS, expert_system, score_order

JSON_NAMES = ["metrics", "risk_bands", "pr_curves", "lr_coefficients", "tree_top", "rules",
              "policies", "cost_scenarios", "fairness", "test_cases", "eda"]


def load_payloads() -> dict[str, dict]:
    """Read every exported JSON artifact."""
    return {n: json.loads((ARTIFACTS_DIR / f"{n}.json").read_text(encoding="utf-8"))
            for n in JSON_NAMES}


def test_every_number_matches_claude_md() -> None:
    """Every CLAUDE.md section 5 number equals the exported value (ratios +/-0.0005)."""
    diffs = [r for r in compare(load_payloads()) if not r[3]]
    assert not diffs, "\n".join(f"{n}: got {g}, CLAUDE.md {w}" for n, g, w, _ in diffs)


@pytest.mark.parametrize("case", ["A", "B", "C", "D", "startup"])
def test_lr_model_scores_test_cases(case: str) -> None:
    """The saved LR model plus the rule base gives the expected p, band, rule and action."""
    lr = joblib.load(ARTIFACTS_DIR / "lr_model.joblib")
    bands = json.loads((ARTIFACTS_DIR / "risk_bands.json").read_text(encoding="utf-8"))
    order = STARTUP_ORDER if case == "startup" else next(
        o for name, o in TEST_ORDERS.items() if name.startswith(f"{case}:"))
    p = score_order(lr, order)
    action, rule, band = expert_system(order, p, bands["medium"], bands["high"])
    e = expected()
    want_p, tol = e[f"case.{case}.p"]
    assert abs(p - want_p) <= tol
    assert (band, rule, action) == tuple(e[f"case.{case}.{f}"][0]
                                         for f in ["band", "rule", "action"])


def test_test_scores_have_no_personal_data() -> None:
    """test_scores.csv.gz has one row per 2018 test order and no ids or SKUs."""
    scores = pd.read_csv(ARTIFACTS_DIR / "test_scores.csv.gz")
    assert list(scores.columns) == ["p_lr", "risk_band", "rule", "action", "failed",
                                    "order_value", "new_customer", "discounted", "main_category"]
    assert len(scores) == 31339

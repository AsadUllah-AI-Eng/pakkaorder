"""Expected numbers from CLAUDE.md section 5 and a check of exported artifacts against them.

Each value carries a tolerance of half a unit of its last printed digit (ratios to 3 decimals:
+/-0.0005, percentages to 1 decimal: +/-0.05); counts and labels must match exactly.
"""

from collections.abc import Callable

R3, R4, P1, P2 =0.0005, 0.00005, 0.05, 0.005  # half-units of 3 dp, 4 dp, 1 dp, 2 dp

_METRIC_COLS = ["Accuracy", "Precision", "Recall", "F1", "ROC-AUC", "PR-AUC", "Train PR-AUC",
                "Flagged %"]
_METRICS = {
    "Dummy (stratified)": [0.553, 0.361, 0.305, 0.330, 0.499, 0.362, 0.307, 30.547],
    "Dummy (always 'failed')": [0.362, 0.362, 1.000, 0.532, 0.500, 0.362, 0.307, 100.000],
    "Logistic Regression": [0.570, 0.443, 0.722, 0.549, 0.663, 0.541, 0.476, 59.035],
    "Decision Tree": [0.588, 0.455, 0.700, 0.551, 0.660, 0.527, 0.548, 55.742],
    "k-NN": [0.670, 0.612, 0.244, 0.349, 0.651, 0.526, 0.567, 14.455],
}
_RULES = {"R1": (984, 61.1), "R2": (3757, 57.9), "R3": (3993, 49.9), "R4": (974, 36.6),
          "R5": (1178, 40.1), "R6": (1984, 38.9), "R7": (2391, 31.0), "R8": (978, 20.2),
          "R9": (15100, 26.7)}
_POLICIES = {"expert_system": (41.1, 56.1, 32.5, 15.1), "same_volume": (41.1, 56.2, 32.5, 0.0),
             "cutoff_0_5": (59.0, 72.2, 51.6, 0.0), "dispatch_all": (0.0, 0.0, 0.0, 0.0)}
_POLICY_COLS = ["acted_pct", "failed_caught_pct", "good_burdened_pct", "advance_payment_pct"]
_BASE_COST = {"expert_system": 125.9, "same_volume": 132.7, "cutoff_0_5": 130.5,
              "dispatch_all": 144.8}
_CASES = {"A": (0.726, "high", "R2", "ADVANCE_PAYMENT"), "B": (0.506, "medium", "R8", "DISPATCH"),
          "C": (0.742, "high", "R1", "ADVANCE_PAYMENT"), "D": (0.382, "low", "R7", "DISPATCH")}
_STARTUP = (0.81, "high", "R2", "ADVANCE_PAYMENT")
_FAIRNESS = {"New": (16447, 36.6, 48.7, 28.7), "Returning": (14892, 35.7, 64.6, 36.6),
             "Discounted": (3139, 22.6, 63.8, 46.5), "Full price": (28200, 37.7, 55.6, 30.6),
             "<=Rs 1k": (9582, 33.0, 38.7, 20.2), ">Rs 5k": (5721, 55.1, 89.3, 81.8)}
_FAIR_COLS = ["orders", "failed_pct", "failed_caught_pct", "good_burdened_pct"]


def expected() -> dict[str, tuple[object, float]]:
    """All CLAUDE.md section 5 numbers as {name: (value, tolerance)}."""
    e: dict[str, tuple[object, float]] = {
        "data.item_rows": (584524, 0), "data.cod_item_rows": (272692, 0),
        "data.cod_orders": (183093, 0), "data.resolved_orders": (181953, 0),
        "data.final_orders": (181059, 0), "data.customers": (75436, 0),
        "data.failed_pct": (31.7, P1),
        "split.train": (149720, 0), "split.fit": (106696, 0), "split.validation": (43024, 0),
        "split.test": (31339, 0), "split.train_failed_pct": (30.7, P1),
        "split.test_failed_pct": (36.2, P1),
        "val.LR C=0.1": (0.5124, R4), "val.LR C=1": (0.5122, R4),
        "val.DT depth=10": (0.5242, R4), "val.kNN k=75": (0.5147, R4),
        "chosen.LR": ("C=0.1", 0), "chosen.DT": ("depth=10", 0), "chosen.kNN": ("k=75", 0),
        "cm.TN": (9683, 0), "cm.FP": (10311, 0), "cm.FN": (3155, 0), "cm.TP": (8190, 0),
        "bands.medium": (0.493, R3), "bands.high": (0.599, R3),
        "policy.same_volume_cut": (0.546, R3),
        "cost.rules_cheapest": (15, 0), "cost.n_scenarios": (27, 0),
    }
    for model, values in _METRICS.items():
        for col, v in zip(_METRIC_COLS, values):
            e[f"test.{model}.{col}"] = (v, R3)
    for rule, (n, pct) in _RULES.items():
        e[f"rule.{rule}.orders"] = (n, 0)
        e[f"rule.{rule}.failed_pct"] = (pct, P1)
    for key, values in _POLICIES.items():
        for col, v in zip(_POLICY_COLS, values):
            e[f"policy.{key}.{col}"] = (v, P1)
    for key, v in _BASE_COST.items():
        e[f"cost.base.{key}"] = (v, P1)
    for case, (p, band, rule, action) in {**_CASES, "startup": _STARTUP}.items():
        e[f"case.{case}.p"] = (p, P2 if case == "startup" else R3)
        e[f"case.{case}.band"] = (band, 0)
        e[f"case.{case}.rule"] = (rule, 0)
        e[f"case.{case}.action"] = (action, 0)
    for group, values in _FAIRNESS.items():
        for col, v in zip(_FAIR_COLS, values):
            e[f"fair.{group}.{col}"] = (v, 0 if col == "orders" else P1)
    return e


def headline(a: dict[str, dict]) -> dict[str, object]:
    """Pull the actual value of every expected number out of the artifact payloads."""
    m, c = a["metrics"], a["metrics"]["data_counts"]
    out: dict[str, object] = {f"data.{k}": c[k] for k in
                              ["item_rows", "cod_item_rows", "cod_orders", "resolved_orders",
                               "final_orders", "customers"]}
    out["data.failed_pct"] = 100 * c["failed_share"]
    for part, s in m["split"].items():
        out[f"split.{part}"] = s["orders"]
        out[f"split.{part}_failed_pct"] = 100 * s["failed_share"]
    out.update({f"val.{v['family']} {v['setting']}": v["val_pr_auc"] for v in m["validation"]})
    out.update({f"chosen.{k}": v for k, v in m["chosen"].items()})
    out.update({f"cm.{k}": v for k, v in m["lr_confusion_matrix"].items()})
    for model, row in m["test_metrics"].items():
        out.update({f"test.{model}.{col}": v for col, v in row.items()})
    out["bands.medium"] = a["risk_bands"]["medium"]
    out["bands.high"] = a["risk_bands"]["high"]
    for r in a["rules"]["rules"]:
        out[f"rule.{r['rule']}.orders"] = r["orders"]
        out[f"rule.{r['rule']}.failed_pct"] = r["failed_pct"]
    out["policy.same_volume_cut"] = a["policies"]["same_volume_cut"]
    for p in a["policies"]["policies"]:
        out.update({f"policy.{p['key']}.{col}": p[col] for col in _POLICY_COLS})
    cs = a["cost_scenarios"]
    out["cost.rules_cheapest"] = cs["rules_cheapest_count"]
    out["cost.n_scenarios"] = len(cs["scenarios"])
    out.update({f"cost.base.{k}": v for k, v in cs["base_case"]["cost"].items()})
    cases = a["test_cases"]
    for row in [*cases["cases"], cases["startup"]]:
        key = "startup" if row is cases["startup"] else row["name"][0]
        out.update({f"case.{key}.{f}": row[f] for f in ["p", "band", "rule", "action"]})
    for row in a["fairness"]["rows"]:
        out.update({f"fair.{row['group']}.{col}": row[col] for col in _FAIR_COLS})
    return out


def compare(payloads: dict[str, dict],
            widen: Callable[[str, object, float], float] | None = None
            ) -> list[tuple[str, object, object, bool]]:
    """(name, actual, expected, ok) for every expected number; missing values count as wrong.

    `widen(name, expected, tolerance)` may return a larger tolerance (used by the local rebuild).
    """
    actual = headline(payloads)
    rows = []
    for name, (want, tol) in expected().items():
        tol = widen(name, want, tol) if widen else tol
        got = actual.get(name)
        if isinstance(want, str) or got is None:
            ok = got == want
        else:
            ok = abs(float(got) - want) <= tol
        rows.append((name, got, want, ok))
    return rows

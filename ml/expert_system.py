"""Expert system and decision analysis: notebook Sections 6-8.

Risk cut-offs, the nine rules (R1-R9, first match fires), policy comparison, the illustrative cost
model, test cases A-D, the startup-in-action order and the fairness table.
"""

import numpy as np
import pandas as pd
from sklearn.pipeline import Pipeline

from ml.data import FEATURES

HIGH_FAIL_CATEGORIES = {"Mobiles & Tablets", "Entertainment", "Computing", "Others"}  # >39% failed in EDA
COST_LABEL = "Illustrative - assumed costs, not observed"


def risk_cutoffs(p_train: np.ndarray) -> tuple[float, float]:
    """Medium = median, high = 80th percentile of LR predictions on the training period (6.1)."""
    return float(np.quantile(p_train, 0.50)), float(np.quantile(p_train, 0.80))


def expert_system(order: dict, p: float, medium_risk: float, high_risk: float
                  ) -> tuple[str, str, str]:
    """Return (action, rule_id, risk_band) for one order; first matching rule wins."""
    risk = "high" if p >= high_risk else ("medium" if p >= medium_risk else "low")
    repeat_refuser = order["prior_orders"] >= 2 and order["prior_fail_rate"] >= 0.5
    if repeat_refuser and order["order_value"] > 2500:
        return "ADVANCE_PAYMENT", "R1", risk
    if risk == "high" and order["order_value"] > 5000:
        return "ADVANCE_PAYMENT", "R2", risk
    if risk == "high":
        return "CONFIRM_CALL", "R3", risk
    if repeat_refuser:
        return "CONFIRM_CALL", "R4", risk
    if risk == "medium" and order["new_customer"] == 1 and order["order_value"] > 2500:
        return "CONFIRM_CALL", "R5", risk
    if risk == "medium" and order["main_category"] in HIGH_FAIL_CATEGORIES:
        return "CONFIRM_CALL", "R6", risk
    if order["order_value"] <= 500:
        return "DISPATCH", "R7", risk
    if order["prior_orders"] >= 3 and order["prior_failed"] == 0:
        return "DISPATCH", "R8", risk
    return "DISPATCH", "R9", risk


def rule_trace(order: dict, p: float, medium_risk: float, high_risk: float) -> list[dict]:
    """Walk R1..R9 as expert_system() does and record every condition part.

    The tests below are the same expressions as in expert_system() (kept verbatim from the
    notebook); tests/test_api.py checks on a grid of orders that both always pick the same rule.
    Status: "fired" (first match, it decides), "not_matched", or "not_checked" (after the fired
    rule; its parts are None because they were never evaluated).
    """
    risk = "high" if p >= high_risk else ("medium" if p >= medium_risk else "low")
    repeat_refuser = order["prior_orders"] >= 2 and order["prior_fail_rate"] >= 0.5
    refuser = ("Repeat refuser: 2+ earlier orders, at least half failed", repeat_refuser)
    high = (f"High risk (p >= {high_risk:.3f})", risk == "high")
    medium = (f"Medium risk ({medium_risk:.3f} <= p < {high_risk:.3f})", risk == "medium")
    over_2500 = ("Order value > Rs 2,500", order["order_value"] > 2500)
    parts = {
        "R1": [refuser, over_2500],
        "R2": [high, ("Order value > Rs 5,000", order["order_value"] > 5000)],
        "R3": [high],
        "R4": [refuser],
        "R5": [medium, ("New customer (no earlier orders)", order["new_customer"] == 1), over_2500],
        "R6": [medium, ("Category with many failures", order["main_category"] in HIGH_FAIL_CATEGORIES)],
        "R7": [("Order value <= Rs 500", order["order_value"] <= 500)],
        "R8": [("3+ earlier orders", order["prior_orders"] >= 3),
               ("None of them failed", order["prior_failed"] == 0)],
        "R9": [("No earlier rule matched (default)", True)],
    }
    trace, fired = [], False
    for rule_id, conds in parts.items():
        matched = not fired and all(ok for _, ok in conds)
        trace.append({"rule": rule_id, "condition": RULE_TEXT[rule_id], "action": RULE_ACTION[rule_id],
                      "parts": [{"text": t, "value": None if fired else bool(ok)} for t, ok in conds],
                      "status": "not_checked" if fired else ("fired" if matched else "not_matched")})
        fired = fired or matched
    return trace


RULE_ACTION = {"R1": "ADVANCE_PAYMENT", "R2": "ADVANCE_PAYMENT", "R3": "CONFIRM_CALL",
               "R4": "CONFIRM_CALL", "R5": "CONFIRM_CALL", "R6": "CONFIRM_CALL",
               "R7": "DISPATCH", "R8": "DISPATCH", "R9": "DISPATCH"}

RULE_TEXT = {
    "R1": "Repeat refuser (>=2 past orders, >=50% failed) and value > Rs 2,500",
    "R2": "High risk and value > Rs 5,000",
    "R3": "High risk",
    "R4": "Repeat refuser",
    "R5": "Medium risk, new customer and value > Rs 2,500",
    "R6": "Medium risk and high-failure category",
    "R7": "Value <= Rs 500",
    "R8": "Loyal customer (>=3 past orders, none failed)",
    "R9": "Default",
}


# Plain-English reason shown to the user when a rule fires (same order as RULE_TEXT)
RULE_REASONS = {
    "R1": "Customer refused at least half of 2+ earlier orders and the order is above Rs 2,500: "
          "ask for advance payment",
    "R2": "High risk and order above Rs 5,000: ask for advance payment",
    "R3": "High risk: call the customer to confirm before dispatch",
    "R4": "Customer refused at least half of 2+ earlier orders: call to confirm before dispatch",
    "R5": "Medium risk, new customer and order above Rs 2,500: call to confirm before dispatch",
    "R6": "Medium risk in a category where many orders fail: call to confirm before dispatch",
    "R7": "Order of Rs 500 or less: a failure costs little, so dispatch",
    "R8": "Loyal customer (3+ earlier orders, none failed): dispatch",
    "R9": "No warning sign matched: dispatch",
}


def make_order(value: float, category: str, n_items: int, tenure: int, prior_orders: int,
               prior_failed: int, discount: float = 0, month: int = 3, dayofweek: int = 2,
               total_qty: int | None = None, n_categories: int = 1) -> dict:
    """Build one hand-made order with all 13 features (6.2).

    `total_qty` defaults to `n_items` and `n_categories` to 1, as in the notebook's test cases.
    """
    return {"order_value": value, "log_value": np.log1p(value), "discount_pct": 100 * discount / value,
            "n_items": n_items, "total_qty": n_items if total_qty is None else total_qty,
            "n_categories": n_categories, "tenure_months": tenure,
            "prior_orders": prior_orders, "prior_failed": prior_failed,
            "prior_fail_rate": prior_failed / prior_orders if prior_orders else 0.0,
            "new_customer": int(prior_orders == 0), "month": month, "dayofweek": dayofweek,
            "main_category": category}


TEST_ORDERS = {
    "A: new customer, Rs 45,000 phone": make_order(45000, "Mobiles & Tablets", 1, 0, 0, 0),
    "B: loyal customer, Rs 1,200 kurta, 6 past orders, none failed":
        make_order(1200, "Women's Fashion", 1, 14, 6, 0),
    "C: returning, Rs 3,500 appliance, 3 of 4 past orders failed":
        make_order(3500, "Appliances", 1, 8, 4, 3),
    "D: new customer, Rs 450 beauty item": make_order(450, "Beauty & Grooming", 1, 0, 0, 0),
}
STARTUP_NAME = "New COD order: Rs 8,500 appliance, customer with 1 earlier order that failed"
STARTUP_ORDER = make_order(value=8500, category="Appliances", n_items=1, tenure=2,
                           prior_orders=1, prior_failed=1)


def score_order(lr_pipe: Pipeline, order: dict) -> float:
    """LR failure probability for one order dict."""
    return float(lr_pipe.predict_proba(pd.DataFrame([order])[FEATURES])[:, 1][0])


def test_case_table(lr_pipe: Pipeline, medium_risk: float, high_risk: float) -> list[dict]:
    """Score test cases A-D and the startup order through the model and the rule base."""
    rows = []
    for name, order in {**TEST_ORDERS, STARTUP_NAME: STARTUP_ORDER}.items():
        p = score_order(lr_pipe, order)
        action, rule, risk = expert_system(order, p, medium_risk, high_risk)
        rows.append({"name": name, "inputs": {k: (v.item() if isinstance(v, np.generic) else v)
                                              for k, v in order.items()},
                     "p": p, "band": risk, "rule": rule, "action": action,
                     "single_cutoff_0_5": "CONFIRM_CALL" if p >= 0.5 else "DISPATCH"})
    return rows


def decide_test_set(test: pd.DataFrame, p: np.ndarray, medium_risk: float, high_risk: float
                    ) -> pd.DataFrame:
    """Run the rule base on every 2018 test order (6.3)."""
    te = test.copy()
    te["p"] = p
    decisions = [expert_system(r, q, medium_risk, high_risk)
                 for r, q in zip(te.to_dict("records"), te["p"])]
    te["action"] = [d[0] for d in decisions]
    te["rule"] = [d[1] for d in decisions]
    te["risk_band"] = [d[2] for d in decisions]
    return te


def rule_table(te: pd.DataFrame) -> list[dict]:
    """Orders, failed % and action for each rule on the 2018 test set."""
    # Same as the notebook's failure_table(te, "rule"), but failed % is kept unrounded
    tab = te.groupby("rule").agg(orders=("failed", "size"), failed=("failed", "mean"),
                                 action=("action", "first"))
    return [{"rule": r, "condition": RULE_TEXT[r], "action": row.action, "orders": int(row.orders),
             "failed_pct": float(100 * row.failed)} for r, row in tab.iterrows()]


def policy_summary(te: pd.DataFrame, action: np.ndarray) -> dict[str, float]:
    """Acted %, failed caught %, good burdened %, advance-payment % for one policy."""
    acted = action != "DISPATCH"
    failed = te.failed.values == 1
    return {"acted_pct": float(100 * acted.mean()),
            "failed_caught_pct": float(100 * (acted & failed).sum() / failed.sum()),
            "good_burdened_pct": float(100 * (acted & ~failed).sum() / (~failed).sum()),
            "advance_payment_pct": float(100 * (action == "ADVANCE_PAYMENT").mean())}


def build_policies(te: pd.DataFrame) -> tuple[dict[str, tuple[str, np.ndarray]], float]:
    """The four policies compared in 6.3, keyed by a stable id; also the same-volume cut-off."""
    same_volume_cut = float(np.quantile(te.p, 1 - (te.action != "DISPATCH").mean()))
    policies = {
        "expert_system": ("Expert system (9 rules)", te.action.values),
        "same_volume": (f"Single cut-off, same volume (p >= {same_volume_cut:.3f})",
                        np.where(te.p >= same_volume_cut, "CONFIRM_CALL", "DISPATCH")),
        "cutoff_0_5": ("Single cut-off p >= 0.5", np.where(te.p >= 0.5, "CONFIRM_CALL", "DISPATCH")),
        "dispatch_all": ("Dispatch every order", np.full(len(te), "DISPATCH")),
    }
    return policies, same_volume_cut


def cost_per_order(te: pd.DataFrame, action: np.ndarray, L: float = 400, call_cost: float = 20,
                   q: float = 0.25, a: float = 0.20, margin: float = 0.10) -> float:
    """Illustrative cost per order (Rs) of a policy under assumed costs (6.4)."""
    failed = te.failed.values == 1
    value = te.order_value.values
    dispatch, call, advance = action == "DISPATCH", action == "CONFIRM_CALL", action == "ADVANCE_PAYMENT"
    cost = (dispatch & failed).sum() * L
    cost += call.sum() * call_cost + (call & failed).sum() * (1 - q) * L
    cost += (advance & ~failed) @ (a * margin * value)
    return float(cost / len(te))


def cost_scenarios(te: pd.DataFrame, policies: dict) -> list[dict]:
    """27 assumed-cost scenarios; costs rounded to 1 decimal before the 'cheapest' test, as in 6.4."""
    rows = []
    for L in [250, 400, 600]:
        for q in [0.10, 0.25, 0.40]:
            for a in [0.10, 0.20, 0.40]:
                costs = {key: round(cost_per_order(te, act, L=L, q=q, a=a), 1)
                         for key, (_, act) in policies.items()}
                rows.append({"L": L, "q": q, "a": a, "cost": costs,
                             "rules_cheapest": bool(costs["expert_system"] == min(costs.values()))})
    return rows


def fairness_table(te: pd.DataFrame) -> list[dict]:
    """Failed caught vs good orders burdened per group (Section 8)."""
    te = te.copy()
    te["customer group"] = np.where(te.new_customer == 1, "New", "Returning")
    te["discount group"] = np.where(te.discount > 0, "Discounted", "Full price")
    te["value group"] = pd.cut(te.order_value, [0, 1000, 5000, np.inf],
                               labels=["<=Rs 1k", "Rs 1k-5k", ">Rs 5k"]).astype(str)
    rows = []
    for col in ["customer group", "discount group", "value group", "main_category"]:
        for group, g in te.groupby(col):
            failed = g.failed == 1
            acted = g.action != "DISPATCH"
            good = max((~failed).sum(), 1)
            rows.append({
                "attribute": col, "group": group, "orders": len(g),
                "failed_pct": float(100 * failed.mean()),
                "failed_caught_pct": float(100 * (acted & failed).sum() / max(failed.sum(), 1)),
                "good_burdened_pct": float(100 * (acted & ~failed).sum() / good),
                "good_prepay_pct": float(100 * ((g.action == "ADVANCE_PAYMENT") & ~failed).sum() / good),
            })
    return rows

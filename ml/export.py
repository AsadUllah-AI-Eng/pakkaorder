"""Run the whole notebook pipeline and write the app artifacts: `python -m ml.export`."""

import json
import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import average_precision_score, precision_recall_curve
from sklearn.pipeline import Pipeline

from ml import expert_system as es
from ml.config import ARTIFACTS_DIR, DATA_CSV
from ml.data import FEATURES, NUM, build_dataset, eda_tables
from ml.expected import compare
from ml.models import ML_MODELS, fit_models, lr_confusion, results_table, time_split, tune

MAX_PR_POINTS = 200
MAX_FILE_MB = 5


def pr_curve_points(y: pd.Series, p: np.ndarray) -> dict:
    """Precision-recall curve thinned to at most MAX_PR_POINTS evenly spaced points."""
    prec, rec, _ = precision_recall_curve(y, p)
    idx = np.unique(np.linspace(0, len(prec) - 1, MAX_PR_POINTS).round().astype(int))
    return {"pr_auc": float(average_precision_score(y, p)),
            "recall": rec[idx].tolist(), "precision": prec[idx].tolist()}


def lr_coefficients(lr_pipe: Pipeline) -> dict:
    """LR coefficients on standardised / one-hot features, sorted as in the notebook plot."""
    names = [n.split("__")[1] for n in lr_pipe[0].get_feature_names_out()]
    coef = pd.Series(lr_pipe[-1].coef_[0], index=names).sort_values()
    return {"intercept": float(lr_pipe[-1].intercept_[0]),
            "coefficients": [{"feature": f, "coef": float(c)} for f, c in coef.items()]}


def tree_top(dt_pipe: Pipeline, levels: int = 3) -> dict:
    """First `levels` levels of the decision tree (as in the notebook's plot_tree, max_depth=2)."""
    tree, pre = dt_pipe[-1].tree_, dt_pipe[0]
    names = [n.split("__")[1] for n in pre.get_feature_names_out()]
    scaler = pre.named_transformers_["num"]
    nodes, stack = [], [(0, 0)]
    while stack:
        node, depth = stack.pop()
        is_split = tree.children_left[node] != -1 and depth < levels - 1
        row = {"id": node, "depth": depth, "samples": int(tree.n_node_samples[node]),
               # class shares weighted by class_weight="balanced", like plot_tree(proportion=True)
               "value_success_failed": tree.value[node][0].tolist(),
               "is_leaf": bool(tree.children_left[node] == -1)}
        if tree.children_left[node] != -1:
            f = int(tree.feature[node])
            row.update(feature=names[f], threshold=float(tree.threshold[node]))
            if f < len(NUM):  # numeric: threshold back in original units for the plot
                row["threshold_original"] = float(tree.threshold[node] * scaler.scale_[f]
                                                  + scaler.mean_[f])
        if is_split:
            left, right = int(tree.children_left[node]), int(tree.children_right[node])
            row.update(left=left, right=right)
            stack += [(right, depth + 1), (left, depth + 1)]
        nodes.append(row)
    return {"levels": levels, "note": "numeric thresholds are on standardised features",
            "nodes": nodes}


def build(path: Path = DATA_CSV) -> tuple[dict[str, dict], dict, pd.DataFrame]:
    """Run Sections 2-8; return JSON payloads, the fitted models and the decided test set."""
    orders, counts = build_dataset(path)
    split = time_split(orders)
    train, test = split["train"], split["test"]
    best, validation = tune(split["fit"], split["validation"])
    models = fit_models(train, best)
    lr_pipe = models["Logistic Regression"]
    test_prob = {name: models[name].predict_proba(test[FEATURES])[:, 1] for name in ML_MODELS}

    medium, high = es.risk_cutoffs(lr_pipe.predict_proba(train[FEATURES])[:, 1])
    te = es.decide_test_set(test, test_prob["Logistic Regression"], medium, high)
    policies, same_volume_cut = es.build_policies(te)
    scenarios = es.cost_scenarios(te, policies)
    cases = es.test_case_table(lr_pipe, medium, high)

    payloads = {
        "metrics": {
            "data_counts": counts,
            "split": {k: {"orders": len(v), "failed_share": float(v.failed.mean())}
                      for k, v in split.items()},
            "validation": validation,
            "chosen": {family: b[1] for family, b in best.items()},
            "cutoff": 0.5,
            "test_metrics": results_table(models, train, test),
            "lr_confusion_matrix": lr_confusion(test_prob["Logistic Regression"], test.failed),
        },
        "risk_bands": {"medium": medium, "high": high,
                       "basis": "median / 80th percentile of LR predictions on 2016-17 training",
                       "high_fail_categories": sorted(es.HIGH_FAIL_CATEGORIES)},
        "pr_curves": {"no_skill": float(test.failed.mean()),
                      "models": {n: pr_curve_points(test.failed, p) for n, p in test_prob.items()}},
        "lr_coefficients": lr_coefficients(lr_pipe),
        "tree_top": tree_top(models["Decision Tree"]),
        "rules": {"rules": es.rule_table(te)},
        "policies": {"same_volume_cut": same_volume_cut,
                     "policies": [{"key": k, "name": name, **es.policy_summary(te, act)}
                                  for k, (name, act) in policies.items()]},
        "cost_scenarios": {
            "label": es.COST_LABEL,
            "assumptions": {"call_cost": 20, "margin": 0.10, "L": "loss per failed shipment (Rs)",
                            "q": "share of called failures prevented",
                            "a": "share of good customers lost to advance payment"},
            "policy_names": {k: name for k, (name, _) in policies.items()},
            "scenarios": scenarios,
            "rules_cheapest_count": sum(s["rules_cheapest"] for s in scenarios),
            "base_case": next(s for s in scenarios if (s["L"], s["q"], s["a"]) == (400, 0.25, 0.2)),
        },
        "fairness": {"rows": es.fairness_table(te)},
        "test_cases": {"cases": cases[:4], "startup": cases[4]},
        "eda": eda_tables(orders),
    }
    return payloads, models, te


def write(payloads: dict[str, dict], models: dict, te: pd.DataFrame, out: Path = ARTIFACTS_DIR
          ) -> list[Path]:
    """Write models (compress=3, no k-NN), JSON files and the anonymous test-score table."""
    out.mkdir(exist_ok=True)
    files = [out / "lr_model.joblib", out / "dt_model.joblib"]
    joblib.dump(models["Logistic Regression"], files[0], compress=3)
    joblib.dump(models["Decision Tree"], files[1], compress=3)
    for name, payload in payloads.items():
        path = out / f"{name}.json"
        path.write_text(json.dumps(payload, indent=1, default=lambda o: o.item()), encoding="utf-8")
        files.append(path)
    # No customer id, order number or SKU: only model output, outcome and coarse order facts
    scores = pd.DataFrame({
        "p_lr": te.p, "risk_band": te.risk_band, "rule": te.rule, "action": te.action,
        "failed": te.failed, "order_value": te.order_value, "new_customer": te.new_customer,
        "discounted": (te.discount > 0).astype(int), "main_category": te.main_category})
    files.append(out / "test_scores.csv.gz")
    scores.to_csv(files[-1], index=False, compression={"method": "gzip", "mtime": 0})
    return files


def main() -> int:
    """Build, write, print file sizes and every headline number next to CLAUDE.md."""
    payloads, models, te = build()
    files = write(payloads, models, te)
    print("\nArtifact sizes:")
    for f in files:
        mb = f.stat().st_size / 1e6
        warn = f"  WARNING: over {MAX_FILE_MB} MB" if mb > MAX_FILE_MB else ""
        print(f"  {f.name:24s} {f.stat().st_size:>10,d} bytes{warn}")
    rows = compare(payloads)
    print(f"\n{'number':45s} {'actual':>18s} {'CLAUDE.md':>16s}")
    for name, got, want, ok in rows:
        shown = f"{got:.4f}" if isinstance(got, float) else str(got)
        print(f"{name:45s} {shown:>18s} {want!s:>16s}  {'ok' if ok else 'DIFFERENT'}")
    bad = [r for r in rows if not r[3]]
    print(f"\n{len(rows) - len(bad)} of {len(rows)} numbers match CLAUDE.md")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())

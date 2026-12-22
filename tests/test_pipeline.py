"""Rebuilds everything from the CSV and checks CLAUDE.md section 5 (slow; skipped without data/).

Platform tolerance: Windows and Linux floating-point give Logistic Regression / Decision Tree scores
that differ in the last digits, which moves up to one order across a cut-off boundary (0.5, the risk
bands, tree splits). The reference numbers and the committed artifacts come from Colab (Linux), where
tests/test_artifacts.py checks them strictly. This local rebuild therefore keeps data counts, split
sizes, labels and the illustrative costs exact, and allows for model-derived numbers:
+/-1 order for counts, +/-0.0015 for ratios, +/-0.15 for percentages.
"""

import pytest

from ml.config import DATA_CSV
from ml.expected import compare
from ml.export import build

PLATFORM_COUNT, PLATFORM_RATIO, PLATFORM_PCT = 1, 0.0015, 0.15


def platform_tolerance(name: str, want: object, tol: float) -> float:
    """Widen the CLAUDE.md tolerance for model-derived numbers only (see module docstring)."""
    if isinstance(want, str) or name.startswith(("data.", "split.", "cost.")):
        return tol
    if isinstance(want, int):
        return max(tol, PLATFORM_COUNT)
    if name.endswith(("_pct", "%")):
        return max(tol, PLATFORM_PCT)
    return max(tol, PLATFORM_RATIO)


@pytest.mark.data
@pytest.mark.skipif(not DATA_CSV.exists(), reason="dataset CSV not in data/")
def test_pipeline_reproduces_notebook() -> None:
    """Data engine, models, rules, policies, costs, cases and fairness match the notebook."""
    payloads, _, _ = build()
    diffs = [r for r in compare(payloads, widen=platform_tolerance) if not r[3]]
    assert not diffs, "\n".join(f"{n}: got {g}, CLAUDE.md {w}" for n, g, w, _ in diffs)

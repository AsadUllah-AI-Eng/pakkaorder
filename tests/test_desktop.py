"""Desktop launcher: the --selftest path (server + /api/health + Case A) works from source."""

import subprocess
import sys

from ml import config


def test_selftest_from_source() -> None:
    """`python -m desktop.run_app --selftest` exits 0 and reports Case A as in the notebook."""
    r = subprocess.run([sys.executable, "-m", "desktop.run_app", "--selftest"],
                       check=False, cwd=config.ROOT,
                       capture_output=True, text=True, timeout=180)
    assert r.returncode == 0, r.stdout + r.stderr
    assert "Case A: p = 0.726 (high), rule R2, ADVANCE_PAYMENT" in r.stdout

"""PakkaOrder desktop app: the FastAPI app on a free localhost port, shown in a pywebview window.

From source (repo root):   python -m desktop.run_app [--selftest]
Built exe:                 PakkaOrder.exe [--selftest]

--selftest starts the server, checks /api/health and scores Case A (expected p = 0.726, rule R2,
ADVANCE_PAYMENT, as printed by the notebook), prints the result and exits 0, or 1 on any failure.
"""

import argparse
import json
import socket
import sys
import threading
import time
import urllib.request

import uvicorn

from backend.app.main import app

TITLE = "PakkaOrder – COD order verification"
# Case A from the notebook: new customer, Rs 45,000 phone (all other inputs at their defaults).
CASE_A = {"order_value": 45000, "main_category": "Mobiles & Tablets"}
EXPECTED_A = {"p": 0.726, "rule": "R2", "action": "ADVANCE_PAYMENT"}


def free_port() -> int:
    """Ask the OS for an unused localhost port."""
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def start_server(port: int) -> tuple[uvicorn.Server, threading.Thread]:
    """Run uvicorn in a background thread. log_config=None: a windowed exe has no console."""
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=port, log_config=None))
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    return server, thread


def call(url: str, body: dict | None = None) -> dict:
    """GET (or POST JSON when body is given) and return the decoded JSON reply."""
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(url, data, {"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=10) as r:
        return json.load(r)


def wait_healthy(base: str, thread: threading.Thread, timeout: float = 120) -> dict:
    """Poll /api/health until it answers (artifacts load at startup); fail if the server died."""
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        if not thread.is_alive():
            raise RuntimeError("server thread stopped before /api/health answered")
        try:
            return call(f"{base}/api/health")
        except OSError:
            time.sleep(0.25)
    raise TimeoutError(f"/api/health did not answer within {timeout:.0f} s")


def selftest(base: str, health: dict) -> int:
    """Score Case A and compare with the notebook. Returns the process exit code."""
    r = call(f"{base}/api/score", CASE_A)
    ok = (health["status"] == "ok" and health["checks_passed"] == health["checks_total"]
          and abs(r["p"] - EXPECTED_A["p"]) <= 0.0005
          and r["rule"] == EXPECTED_A["rule"] and r["action"] == EXPECTED_A["action"])
    print(f"health: {health['status']}, notebook checks {health['checks_passed']}/"
          f"{health['checks_total']}, versions match pins: {health['versions_match_pins']}")
    print(f"Case A: p = {r['p']:.3f} ({r['band']}), rule {r['rule']}, {r['action']}")
    print("SELFTEST PASSED" if ok else f"SELFTEST FAILED (expected {EXPECTED_A})")
    return 0 if ok else 1


def attach_console() -> None:
    """A windowed exe started from a terminal has no stdout: write to the parent console."""
    if sys.stdout is None and sys.platform == "win32":
        import ctypes
        if ctypes.windll.kernel32.AttachConsole(-1):  # -1 = the parent process's console
            # Kept open for the life of the process (it is our stdout), so no `with`.
            sys.stdout = sys.stderr = open("CONOUT$", "w", encoding="utf-8")  # noqa: SIM115


def show_window(url: str) -> None:
    """Open the app window and block until the user closes it."""
    import webview  # only needed for the window, so --selftest and CI work without it

    webview.create_window(TITLE, url, width=1360, height=860, min_size=(1024, 680))
    webview.start()


def main() -> int:
    """Start the server, then run the self-test or show the window; always stop the server."""
    ap = argparse.ArgumentParser(description=TITLE)
    ap.add_argument("--selftest", action="store_true", help="check health and Case A, then exit")
    args = ap.parse_args()
    if args.selftest:
        attach_console()
    base = f"http://127.0.0.1:{free_port()}"
    server, thread = start_server(int(base.rsplit(":", 1)[1]))
    try:
        health = wait_healthy(base, thread)
        if args.selftest:
            return selftest(base, health)
        show_window(base)
        return 0
    except Exception as e:  # noqa: BLE001 - report any failure as a non-zero exit
        print(f"SELFTEST FAILED: {e!r}" if args.selftest else f"PakkaOrder failed: {e!r}")
        return 1
    finally:
        server.should_exit = True
        thread.join(timeout=10)


if __name__ == "__main__":
    sys.exit(main())

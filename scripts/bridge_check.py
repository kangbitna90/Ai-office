"""Bridge integration: bridge serves the office, UI auto-connects, task runs through /api/task."""
import os
import subprocess
import sys
import time
import urllib.request

os.environ.setdefault(
    "LD_LIBRARY_PATH",
    "/workspace/.local/chromedeps/usr/lib/x86_64-linux-gnu:" + os.environ.get("LD_LIBRARY_PATH", ""),
)
from playwright.sync_api import sync_playwright  # noqa: E402

ROOT = "/workspace/ai-office"
NODE = "/workspace/.local/node/node-v20.18.1-linux-x64/bin"
PORT = 3456


def wait_server(url, timeout=30):
    start = time.time()
    while time.time() - start < timeout:
        try:
            with urllib.request.urlopen(url, timeout=2) as r:
                if r.status == 200:
                    return True
        except Exception:
            time.sleep(0.3)
    return False


def main():
    env = os.environ.copy()
    env["PATH"] = NODE + ":" + env.get("PATH", "")
    proc = subprocess.Popen(
        [NODE + "/node", "server.mjs", "--dry", "--port", str(PORT)],
        cwd=f"{ROOT}/bridge",
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )
    errors = []
    try:
        if not wait_server(f"http://127.0.0.1:{PORT}/api/health"):
            print("bridge did not start")
            return 1
        with sync_playwright() as p:
            browser = p.chromium.launch()
            ctx = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=2)
            page = ctx.new_page()
            page.on("console", lambda m: errors.append(f"[console.{m.type}] {m.text}") if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))
            page.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
            page.wait_for_timeout(2500)
            mode = page.get_attribute("#modeBtn", "data-mode")
            print("mode:", mode, "| label:", page.inner_text("#modeBtn .mode-label"))
            ws_ok = page.evaluate(
                """() => new Promise((res) => {
                    const ws = new WebSocket('ws://127.0.0.1:3456/ws');
                    const t = setTimeout(() => res(false), 3000);
                    ws.onmessage = (e) => { clearTimeout(t); ws.close(); res(String(e.data).includes('hello')); };
                    ws.onerror = () => { clearTimeout(t); res(false); };
                })"""
            )
            print("websocket:", ws_ok)
            page.click('.preset-chip[data-preset="bokguk"]')
            deadline = time.time() + 120
            while time.time() < deadline:
                if page.evaluate("window.aiOffice.engine.awaitingReview"):
                    break
                page.wait_for_timeout(1000)
            print("awaitingReview:", page.evaluate("window.aiOffice.engine.awaitingReview"))
            d = page.evaluate("window.aiOffice.engine.deliverable")
            print("deliverable title:", d["title"] if d else None)
            print("body has bridge sample:", "샘플 응답" in (d["body"] if d else ""))
            print("logs:", page.inner_text("#logFeed")[-300:])
            page.screenshot(path="/workspace/downloads/_bridge-review.png")
            browser.close()
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()
    print("ERRORS:", errors)
    return 0


if __name__ == "__main__":
    sys.exit(main())

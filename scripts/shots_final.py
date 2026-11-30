"""Final delivery screenshots for the 할매복국 remodel."""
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
PORT = 4173
NODE = "/workspace/.local/node/node-v20.18.1-linux-x64/bin"
OUT = "/workspace/downloads"


def wait_server(url, timeout=40):
    start = time.time()
    while time.time() - start < timeout:
        try:
            with urllib.request.urlopen(url, timeout=2) as r:
                if r.status == 200:
                    return True
        except Exception:
            time.sleep(0.4)
    return False


def main():
    env = os.environ.copy()
    env["PATH"] = NODE + ":" + env.get("PATH", "")
    proc = subprocess.Popen(
        ["./node_modules/.bin/vite", "preview", "--port", str(PORT), "--host", "127.0.0.1"],
        cwd=ROOT,
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )
    try:
        if not wait_server(f"http://127.0.0.1:{PORT}/"):
            print("preview server did not start")
            return 1
        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--force-color-profile=srgb", "--font-render-hinting=none"])

            # ── desktop ──
            ctx = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=2)
            page = ctx.new_page()
            page.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
            page.wait_for_timeout(2800)
            page.screenshot(path=f"{OUT}/ai-office-halmae-pc-idle.png")
            page.click('.preset-chip[data-preset="bokguk"]')
            for label, wait_ms in [("10s", 8000), ("18s", 8000), ("28s", 10000), ("38s", 10000)]:
                page.wait_for_timeout(wait_ms)
                page.screenshot(path=f"{OUT}/_shot-desk-{label}.png")
            # wait for the finished tray to be presented at the 연회석 table
            ok = False
            for _ in range(120):
                if page.evaluate("window.aiOffice.engine.awaitingReview"):
                    ok = True
                    break
                page.wait_for_timeout(700)
            page.wait_for_timeout(1400)
            print("review reached:", ok)
            page.screenshot(path=f"{OUT}/ai-office-halmae-pc.png")
            ctx.close()

            # ── mobile ──
            mctx = browser.new_context(
                viewport={"width": 390, "height": 844}, device_scale_factor=3, is_mobile=True, has_touch=True
            )
            mp = mctx.new_page()
            mp.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
            mp.wait_for_timeout(2800)
            mp.screenshot(path=f"{OUT}/ai-office-halmae-mobile-idle.png")
            mp.tap('.preset-chip[data-preset="kaimono"]')
            for label, wait_ms in [("9s", 9000), ("18s", 9000)]:
                mp.wait_for_timeout(wait_ms)
                mp.screenshot(path=f"{OUT}/_shot-mob-{label}.png")
            ok = False
            for _ in range(120):
                if mp.evaluate("window.aiOffice.engine.awaitingReview"):
                    ok = True
                    break
                mp.wait_for_timeout(700)
            mp.wait_for_timeout(1400)
            print("mobile review reached:", ok)
            mp.screenshot(path=f"{OUT}/ai-office-halmae-mobile.png")
            mctx.close()
            browser.close()
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()
    return 0


if __name__ == "__main__":
    sys.exit(main())

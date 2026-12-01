"""2차 리모델링 검증용 스크린샷 — 데스크톱 1280×800 / 모바일 390×844.

    python3 scripts/shots_v2.py

`downloads/ai-office-halmae-v2-pc.png` · `downloads/ai-office-halmae-v2-mobile.png` 로 저장한다.
"""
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

ROOT = "/workspace"
OUT = f"{ROOT}/downloads"
NODE = "/workspace/.local/node/node-v20.18.1-linux-x64/bin"
PORT = 4174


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


def wait_review(page, tries=140):
    for _ in range(tries):
        if page.evaluate("window.aiOffice.engine.awaitingReview"):
            return True
        page.wait_for_timeout(700)
    return False


def main():
    env = os.environ.copy()
    env["PATH"] = NODE + ":" + env.get("PATH", "")
    proc = subprocess.Popen(
        ["./node_modules/.bin/vite", "preview", "--port", str(PORT), "--host", "127.0.0.1"],
        cwd=f"{ROOT}/Ai-office",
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

            ctx = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=2)
            page = ctx.new_page()
            page.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
            page.wait_for_timeout(2600)
            page.screenshot(path=f"{OUT}/_pc-idle.png")
            page.click('.preset-chip[data-preset="bokguk"]')
            page.wait_for_timeout(9000)
            page.screenshot(path=f"{OUT}/_pc-work.png")
            print("desktop review:", wait_review(page))
            page.wait_for_timeout(1600)
            page.screenshot(path=f"{OUT}/ai-office-halmae-v2-pc.png")
            ctx.close()

            mctx = browser.new_context(
                viewport={"width": 390, "height": 844}, device_scale_factor=3, is_mobile=True, has_touch=True
            )
            mp = mctx.new_page()
            mp.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
            mp.wait_for_timeout(2600)
            mp.screenshot(path=f"{OUT}/_mobile-idle.png")
            mp.tap('.preset-chip[data-preset="kaimono"]')
            mp.wait_for_timeout(11000)
            mp.screenshot(path=f"{OUT}/_mobile-work.png")
            print("mobile review:", wait_review(mp))
            mp.wait_for_timeout(1600)
            mp.screenshot(path=f"{OUT}/ai-office-halmae-v2-mobile.png")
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

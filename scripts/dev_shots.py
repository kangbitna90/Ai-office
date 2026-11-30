"""Quick visual check: serve dist with vite preview, screenshot desktop + mobile."""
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
            print(proc.stdout.read() if proc.stdout else "")
            return 1
        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--force-color-profile=srgb", "--font-render-hinting=none"])
            errors = []
            for name, (w, h), dpr in [("desk", (1280, 800), 2), ("mob", (390, 844), 3)]:
                ctx = browser.new_context(
                    viewport={"width": w, "height": h}, device_scale_factor=dpr, is_mobile=w < 500, has_touch=w < 500
                )
                page = ctx.new_page()
                page.on("console", lambda m: errors.append(f"[console.{m.type}] {m.text}") if m.type in ("error", "warning") else None)
                page.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))
                page.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
                page.wait_for_timeout(3000)
                page.screenshot(path=f"{OUT}/_wip-{name}.png")
                print(name, "ok", page.evaluate("document.fonts.check('700 14px Pretendard')"))
                ctx.close()
            browser.close()
            print("errors:", json_dump(errors))
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()
    return 0


def json_dump(obj):
    import json

    return json.dumps(obj, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    sys.exit(main())

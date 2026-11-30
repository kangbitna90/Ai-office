"""Zoomed visual check: crop a world rectangle from the canvas and blow it up.

usage: python3 scripts/zoom_shot.py <worldX> <worldY> <worldW> <worldH> <outName> [zoom]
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
    wx, wy, ww, wh = (float(v) for v in sys.argv[1:5])
    name = sys.argv[5]
    zoom = float(sys.argv[6]) if len(sys.argv) > 6 else 3.0
    pre_js = sys.argv[7] if len(sys.argv) > 7 else None
    pre_wait = float(sys.argv[8]) if len(sys.argv) > 8 else 0.0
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
            ctx = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=2)
            page = ctx.new_page()
            page.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
            page.wait_for_timeout(2600)
            if pre_js:
                page.evaluate(pre_js)
                page.wait_for_timeout(int(pre_wait * 1000))
            url = page.evaluate(
                """([wx, wy, ww, wh, zoom]) => {
                  const cam = window.aiOffice.engine.camera;
                  const src = document.getElementById('stage');
                  const sx = (cam.x + wx * cam.scale) * (src.width / src.clientWidth);
                  const sy = (cam.y + wy * cam.scale) * (src.height / src.clientHeight);
                  const sw = ww * cam.scale * (src.width / src.clientWidth);
                  const sh = wh * cam.scale * (src.height / src.clientHeight);
                  const out = document.createElement('canvas');
                  out.width = Math.round(sw * zoom);
                  out.height = Math.round(sh * zoom);
                  out.id = 'zoom';
                  out.style.cssText = 'position:fixed;left:0;top:0;z-index:9999;';
                  out.getContext('2d').drawImage(src, sx, sy, sw, sh, 0, 0, out.width, out.height);
                  document.body.appendChild(out);
                  return out.toDataURL('image/png').length;
                }""",
                [wx, wy, ww, wh, zoom],
            )
            print("canvas px", url)
            page.locator("#zoom").screenshot(path=f"{OUT}/{name}.png")
            ctx.close()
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

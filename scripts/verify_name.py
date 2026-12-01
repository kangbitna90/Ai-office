"""이름 변경(호시 → 피쿠리) 검증용 스크린샷·텍스트 확인.

    python3 scripts/verify_name.py

- `downloads/ai-office-name-pc.png` (1280×800)
- `downloads/ai-office-name-team.png` (팀 현황 패널 확대)
- `downloads/ai-office-name-dock.png` (하단 입력창)
- `downloads/ai-office-name-canvas.png` (캐릭터 이름표 영역)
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
PORT = 4176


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
        ["./node_modules/.bin/vite", "preview", "--port", str(PORT), "--host", "127.0.0.1", "--strictPort"],
        cwd=f"{ROOT}/Ai-office",
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )
    problems = []
    try:
        if not wait_server(f"http://127.0.0.1:{PORT}/"):
            print("preview server did not start")
            return 1
        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--force-color-profile=srgb", "--font-render-hinting=none"])
            ctx = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=2)
            page = ctx.new_page()
            errors = []
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
            page.wait_for_timeout(2600)
            page.screenshot(path=f"{OUT}/ai-office-name-pc.png")

            header = page.inner_text("header .brand-text p")
            h1 = page.inner_text("header .brand-text h1").strip()
            overflow = page.evaluate (
                "() => {const b=document.querySelector('.brand-text h1');"
                "const t=document.querySelector('.topbar');"
                "return {h1:[b.scrollWidth,b.clientWidth], topbar:[t.scrollWidth,t.clientWidth],"
                " box:b.getBoundingClientRect().right, vw:innerWidth}}"
            )
            doc_title = page.title()
            dock = page.inner_text(".dock-eyebrow")
            team = page.eval_on_selector_all(
                ".team-item",
                "els => els.map(e => ({name: e.querySelector('.team-name').textContent.trim(),"
                " badge: e.querySelector('.avatar').textContent.trim()}))",
            )
            log = page.inner_text("#logFeed")
            body_text = page.inner_text("body")

            print("header:", " | ".join(header.split()))
            print("h1:", h1, "| title:", doc_title, "| overflow:", overflow)
            print("dock:", " | ".join(dock.split()))
            print("team:", team)
            print("console errors:", errors)

            if h1 != "24시간 돌아가는 막내할매집":
                problems.append(f"상단 제목이 다름: {h1!r}")
            if doc_title != "24시간 돌아가는 막내할매집":
                problems.append(f"<title>이 다름: {doc_title!r}")
            if overflow["h1"][0] > overflow["h1"][1] + 1 or overflow["box"] > overflow["vw"]:
                problems.append(f"상단 제목이 넘침: {overflow}")

            if "피쿠리 대장" not in header.replace("\n", " "):
                problems.append("헤더에 '피쿠리 대장' 없음")
            if "피쿠리 대장" not in dock.replace("\n", " "):
                problems.append("하단 입력창에 '피쿠리 대장' 없음")
            if not any(t["name"].startswith("피쿠리") and t["badge"] == "피" for t in team):
                problems.append("팀 현황에 '피쿠리'/'피' 없음")
            if "호시" in body_text:
                problems.append("DOM에 '호시' 남아 있음")
            if errors:
                problems.append(f"콘솔 오류: {errors}")

            page.locator("#teamPanel").screenshot(path=f"{OUT}/ai-office-name-team.png")
            page.locator(".dock").screenshot(path=f"{OUT}/ai-office-name-dock.png")

            # 캐릭터 이름표(캔버스) — 대장은 홀 왼쪽 위 복국상에 있다
            page.locator("#stage").screenshot(path=f"{OUT}/ai-office-name-canvas.png")

            # 주문을 넣어 진행 로그에도 이름이 찍히는지 확인
            page.fill("#cmdInput", "숏츠 주제 3개만 뽑아줘")
            page.click("#cmdSubmit")
            page.wait_for_timeout(12000)
            log_after = page.inner_text("#logFeed")
            print("log contains 피쿠리:", "피쿠리" in log_after, "| contains 호시:", "호시" in log_after)
            if "호시" in log_after:
                problems.append("진행 로그에 '호시' 남아 있음")
            page.screenshot(path=f"{OUT}/ai-office-name-work.png")
            ctx.close()

            mctx = browser.new_context(
                viewport={"width": 390, "height": 844}, device_scale_factor=3, is_mobile=True, has_touch=True
            )
            mp = mctx.new_page()
            mp.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
            mp.wait_for_timeout(2600)
            mp.screenshot(path=f"{OUT}/ai-office-name-mobile.png")
            mtext = mp.inner_text("body")
            moverflow = mp.evaluate(
                "() => {const b=document.querySelector('.brand-text h1');"
                "return {h1:[b.scrollWidth,b.clientWidth], box:b.getBoundingClientRect().right, vw:innerWidth}}"
            )
            print("mobile h1 overflow:", moverflow, "| title:", mp.title())
            if moverflow["h1"][0] > moverflow["h1"][1] + 1 or moverflow["box"] > moverflow["vw"]:
                problems.append(f"모바일 상단 제목이 넘침: {moverflow}")
            if "호시" in mtext:
                problems.append("모바일 화면에 '호시' 남아 있음")
            mctx.close()
            browser.close()
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()

    if problems:
        print("PROBLEMS:")
        for item in problems:
            print(" -", item)
        return 1
    print("ALL CHECKS PASSED")
    return 0


if __name__ == "__main__":
    sys.exit(main())

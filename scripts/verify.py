"""End-to-end verification for 빛나님 AI 사무실 (desktop 1280x800 + mobile 390x844).

Checks: build output, HiDPI canvas, office zones/team, dispatch → collaboration →
raised hand → review modal → revision → approve, 0 console/page errors.
Saves /workspace/downloads/ai-office-0*.png
"""
import json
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
results = []
errors = []


def check(name, ok, detail=""):
    results.append({"check": name, "ok": bool(ok), "detail": str(detail)[:600]})
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))
    return ok


def wait_server(url, timeout=40):
    start = time.time()
    while time.time() - start < timeout:
        try:
            with urllib.request.urlopen(url, timeout=2) as r:
                if r.status == 200:
                    return True
        except Exception:
            time.sleep(0.3)
    return False


def wait_for(page, expr, timeout=120, interval=0.7):
    start = time.time()
    while time.time() - start < timeout:
        try:
            if page.evaluate(expr):
                return True
        except Exception:
            pass
        page.wait_for_timeout(int(interval * 1000))
    return False


CANVAS_INFO = """() => {
  const c = document.getElementById('stage');
  const dpr = window.devicePixelRatio || 1;
  const capped = Math.min(dpr, 2.5);
  return { cssW: c.clientWidth, cssH: c.clientHeight, w: c.width, h: c.height, dpr,
           expected: c.clientWidth * capped, ratio: c.width / (c.clientWidth * capped) };
}"""

ZONES_JS = "() => window.aiOffice.engine.debugSnapshot().zones"
TEAM_JS = "() => document.querySelectorAll('.team-item').length"
LOGS_JS = "() => document.querySelectorAll('#logFeed .log-entry').length"


def run():
    errors.clear()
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
            check("preview server", False, "vite preview did not start")
            return 1

        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--force-color-profile=srgb"])

            # ───────────────── desktop ─────────────────
            ctx = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=2)
            page = ctx.new_page()
            page.on("console", lambda m: errors.append(f"[console.{m.type}] {m.text}") if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))
            page.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
            page.wait_for_timeout(2600)

            check("desktop title", "빛나님 AI 사무실" in page.title(), page.title())
            check("font loaded", page.evaluate("document.fonts.check('800 14px Pretendard')"))
            info = page.evaluate(CANVAS_INFO)
            check(
                "HiDPI backing store (desktop, dpr=%s)" % info["dpr"],
                abs(info["ratio"] - 1) < 0.02 and info["w"] >= info["cssW"] * 2,
                info,
            )
            zones = page.evaluate(ZONES_JS)
            check("6 office zones", len(zones) == 6, zones)
            check("4 team members", page.evaluate(TEAM_JS) == 4, page.evaluate(TEAM_JS))
            check(
                "no horizontal overflow (desktop)",
                page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"),
                page.evaluate("document.documentElement.scrollWidth"),
            )
            pixels = page.evaluate(
                """() => {
                  const c = document.getElementById('stage');
                  const g = c.getContext('2d');
                  const pts = [[0.5, 0.42], [0.2, 0.28], [0.42, 0.6], [0.6, 0.3], [0.33, 0.45]];
                  return pts.map(([x, y]) => {
                    const d = g.getImageData(Math.floor(c.width * x), Math.floor(c.height * y), 1, 1).data;
                    return [d[0], d[1], d[2], d[3]];
                  });
                }"""
            )
            check("canvas painted (non-empty pixels)", all(px[3] > 0 for px in pixels), pixels)
            page.screenshot(path=f"{OUT}/ai-office-01-main.png")

            # bridge / help modal smoke test
            page.click("#helpBtn")
            page.wait_for_timeout(400)
            check("help modal opens", page.locator(".modal").count() == 1)
            page.click(".modal .modal-close")
            page.wait_for_timeout(300)

            # 로컬 브릿지 모달 — GitHub 공용 우체통 상태 줄
            page.click("#modeBtn")
            page.wait_for_timeout(600)
            bridge_text = page.inner_text("#bridgeStatus")
            check(
                "bridge modal lists GitHub 공용 우체통",
                "GitHub 공용 우체통" in bridge_text,
                bridge_text.replace("\n", " | "),
            )
            check(
                "sync row explains it needs GITHUB_TOKEN or git",
                "브릿지 연결 후 확인" in bridge_text or "GITHUB_TOKEN" in bridge_text,
                bridge_text.replace("\n", " | "),
            )
            sync_hint = page.inner_text("#syncHint")
            check(
                "sync hint line exists",
                bool(sync_hint.strip()),
                sync_hint,
            )
            page.click(".modal .modal-close")
            page.wait_for_timeout(300)

            # dispatch a preset
            page.click('.preset-chip[data-preset="kaimono"]')
            page.wait_for_timeout(500)
            check("task dispatched (busy)", page.evaluate("window.aiOffice.engine.isBusy"))
            page.wait_for_timeout(5800)
            moved = page.evaluate(
                "() => window.aiOffice.engine.debugSnapshot().agents.some(a => a.pose === 'walk' || a.pose === 'type')"
            )
            check("manager/workers animating", moved, page.evaluate("window.aiOffice.engine.debugSnapshot().agents"))
            check("live log filling", page.evaluate(LOGS_JS) >= 2, page.evaluate(LOGS_JS))
            page.screenshot(path=f"{OUT}/_verify-collab1.png")

            handoff = wait_for(
                page,
                "() => (window.aiOffice.engine.debugSnapshot().agents.find(a => a.id === 'gemini')?.bubble || '').includes('이어서')",
                timeout=70,
            )
            check("handoff bubble shown", handoff)
            page.wait_for_timeout(260)
            page.screenshot(path=f"{OUT}/ai-office-02-collab.png")

            ok = wait_for(page, "window.aiOffice.engine.awaitingReview", timeout=110)
            check("deliverable reached review", ok)
            d = page.evaluate("window.aiOffice.engine.deliverable")
            check("deliverable body rich", d and len(d["body"]) > 800, len(d["body"]) if d else 0)
            check("raised hand badge", page.evaluate("window.aiOffice.engine.hasHand('claude')"))
            page.screenshot(path=f"{OUT}/_verify-raised.png")

            pos = page.evaluate("window.aiOffice.engine.screenPosOf('claude')")
            page.mouse.click(pos["x"], pos["y"])
            page.wait_for_timeout(700)
            check("review modal opens by clicking character", page.locator(".modal").count() == 1)
            check(
                "modal shows approve + revise",
                page.locator('.modal [data-act="approve"]').count() == 1
                and page.locator('.modal [data-act="revise"]').count() == 1,
            )
            page.screenshot(path=f"{OUT}/ai-office-03-review.png")

            # revision round
            page.click('.modal [data-act="revise"]')
            page.wait_for_timeout(300)
            page.fill("#reviseInput", "1편 훅을 더 세게, 제목 후보 5개 더")
            page.click('.modal [data-act="send"]')
            page.wait_for_timeout(1200)
            check("modal closed after revision", page.locator(".modal").count() == 0)
            ok = wait_for(page, "window.aiOffice.engine.deliverable && window.aiOffice.engine.deliverable.version >= 2", timeout=40)
            check("revision regenerated (v2)", ok)
            reopened = False
            deadline = time.time() + 25
            while time.time() < deadline:
                if page.locator(".modal").count() == 1:
                    reopened = True
                    break
                page.wait_for_timeout(600)
            check("revision modal reopens", reopened)
            check(
                "revision body keeps history",
                "수정 반영" in (page.evaluate("window.aiOffice.engine.deliverable")["body"]),
            )
            page.screenshot(path=f"{OUT}/_verify-review-v2.png")

            page.click('.modal [data-act="approve"]')
            page.wait_for_timeout(1200)
            check("approve resolves review", not page.evaluate("window.aiOffice.engine.awaitingReview"))
            check(
                "busy released after approve",
                wait_for(page, "!window.aiOffice.engine.isBusy", timeout=12),
            )
            check(
                "approval logged",
                "승인 완료" in page.inner_text("#logFeed"),
            )
            page.screenshot(path=f"{OUT}/_verify-approved.png")

            check("no console/page errors (desktop)", len(errors) == 0, errors)
            ctx.close()

            # ───────────────── Claude-off mode + 빛나는 일본어 교차검수 ─────────────────
            kctx = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=2)
            kctx.grant_permissions(["clipboard-read", "clipboard-write"], origin=f"http://127.0.0.1:{PORT}")
            kp = kctx.new_page()
            kp.on("console", lambda m: errors.append(f"[kanji console.{m.type}] {m.text}") if m.type == "error" else None)
            kp.on("pageerror", lambda e: errors.append(f"[kanji pageerror] {e}"))
            kp.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
            kp.wait_for_timeout(2200)

            preset_labels = kp.eval_on_selector_all(".preset-chip", "els => els.map(e => e.textContent.trim())")
            check("4 preset chips shown", len(preset_labels) == 4, preset_labels)
            check(
                "kanji cross-check preset exists",
                any("빛나는 일본어 교차검수" in (t or "") for t in preset_labels),
                preset_labels,
            )
            check("skip toggle exists", kp.locator("#skipClaudeBtn").count() == 1)
            check(
                "skip toggle starts off",
                kp.get_attribute("#skipClaudeBtn", "aria-checked") == "false",
                kp.get_attribute("#skipClaudeBtn", "aria-checked"),
            )
            kp.click("#skipClaudeBtn")
            kp.wait_for_timeout(450)
            check(
                "skip toggle turns on",
                kp.get_attribute("#skipClaudeBtn", "aria-checked") == "true"
                and kp.evaluate("window.aiOffice.engine.claudeSkipped"),
                kp.get_attribute("#skipClaudeBtn", "aria-checked"),
            )
            check(
                "skip setting persisted to localStorage",
                kp.evaluate("localStorage.getItem('ai-office.skipClaude')") == "1",
                kp.evaluate("localStorage.getItem('ai-office.skipClaude')"),
            )
            check(
                "Claude shown as excluded in team panel",
                "제외" in kp.inner_text('[data-agent="claude"] .team-status'),
                kp.inner_text('[data-agent="claude"] .team-status'),
            )

            # reload keeps the switch
            kp.reload(wait_until="networkidle")
            kp.wait_for_timeout(1800)
            check(
                "skip toggle survives reload",
                kp.get_attribute("#skipClaudeBtn", "aria-checked") == "true"
                and kp.evaluate("window.aiOffice.engine.claudeSkipped"),
                kp.get_attribute("#skipClaudeBtn", "aria-checked"),
            )

            kp.click('.preset-chip[data-preset="kanji"]')
            kp.wait_for_timeout(700)
            check("kanji task dispatched", kp.evaluate("window.aiOffice.engine.isBusy"))
            check(
                "kanji task logs Claude exclusion",
                "클로드 제외" in kp.inner_text("#logFeed"),
                kp.inner_text("#logFeed")[-300:],
            )
            ok = wait_for(kp, "window.aiOffice.engine.awaitingReview", timeout=120)
            check("kanji cross-check reaches review", ok)
            kd = kp.evaluate("window.aiOffice.engine.deliverable")
            body = (kd or {}).get("body", "")
            check("kanji report has 오류 후보", "오류 후보" in body)
            check("kanji report has 개선점", "개선점" in body)
            check("kanji report has 확인 필요", "확인 필요" in body)
            check(
                "kanji report has both agents' sections",
                "제미나이 —" in body and "챗지피티 —" in body,
                body[:200],
            )
            check("kanji report has no Claude section", "### 클로드" not in body)
            check("kanji author is ChatGPT (Claude skipped)", kd and kd.get("author") == "gpt", (kd or {}).get("author"))
            check("ChatGPT raises the hand", kp.evaluate("window.aiOffice.engine.hasHand('gpt')"))
            check("Claude never raises the hand", not kp.evaluate("window.aiOffice.engine.hasHand('claude')"))
            check(
                "Claude stays at desk during kanji task",
                "제외" in kp.inner_text('[data-agent="claude"] .team-status'),
                kp.inner_text('[data-agent="claude"] .team-status'),
            )
            kp.screenshot(path=f"{OUT}/_verify-kanji-waiting.png")

            kpos = kp.evaluate("window.aiOffice.engine.screenPosOf('gpt')")
            kp.mouse.click(kpos["x"], kpos["y"])
            kp.wait_for_timeout(800)
            check("kanji review modal opens", kp.locator(".modal").count() == 1)
            check(
                "review modal shows copy button",
                kp.locator('.modal [data-act="copy"]').count() == 1,
            )
            check(
                "copy button sits with revise + approve",
                kp.locator(".modal .actions button").count() == 3,
                kp.locator(".modal .actions button").count(),
            )
            kp.screenshot(path=f"{OUT}/ai-office-07-kanji-review.png")

            kp.click('.modal [data-act="copy"]')
            kp.wait_for_timeout(700)
            check(
                "copy shows confirmation toast",
                "복사" in kp.inner_text("#toastRoot"),
                kp.inner_text("#toastRoot"),
            )
            check(
                "copy button flips label",
                "복사됨" in kp.inner_text('.modal [data-act="copy"]'),
                kp.inner_text('.modal [data-act="copy"]'),
            )
            clip = kp.evaluate("navigator.clipboard.readText()")
            check(
                "clipboard holds the full Gemini + ChatGPT report",
                "오류 후보" in clip and "개선점" in clip and "확인 필요" in clip and "제미나이" in clip,
                (clip or "")[:160],
            )
            kp.screenshot(path=f"{OUT}/ai-office-08-copy.png")

            kp.click('.modal [data-act="approve"]')
            kp.wait_for_timeout(1200)
            check("kanji review approves", not kp.evaluate("window.aiOffice.engine.awaitingReview"))
            check("kanji task releases busy", wait_for(kp, "!window.aiOffice.engine.isBusy", timeout=14))

            kp.click("#skipClaudeBtn")
            kp.wait_for_timeout(400)
            check(
                "skip toggle turns back off",
                kp.get_attribute("#skipClaudeBtn", "aria-checked") == "false"
                and not kp.evaluate("window.aiOffice.engine.claudeSkipped")
                and kp.evaluate("localStorage.getItem('ai-office.skipClaude')") == "0",
                kp.get_attribute("#skipClaudeBtn", "aria-checked"),
            )
            check("no console/page errors (kanji flow)", len(errors) == 0, errors)
            kctx.close()

            # lounge / idle check
            ctx2 = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=2)
            page2 = ctx2.new_page()
            page2.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
            page2.wait_for_timeout(3000)
            lounged = wait_for(
                page2,
                "() => window.aiOffice.engine.debugSnapshot().agents.filter(a => a.pose === 'rest' || a.pose === 'coffee').length >= 2",
                timeout=45,
            )
            check("idle team moves to lounge", lounged, page2.evaluate("window.aiOffice.engine.debugSnapshot().agents"))
            page2.screenshot(path=f"{OUT}/_verify-lounge.png")
            ctx2.close()

            # free-text order
            fctx = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
            fp = fctx.new_page()
            fp.on("pageerror", lambda e: errors.append(f"[freeform pageerror] {e}"))
            fp.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
            fp.wait_for_timeout(1800)
            fp.fill("#cmdInput", "다음 주 숏츠 주제 3개만 뽑아줘")
            fp.press("#cmdInput", "Enter")
            fp.wait_for_timeout(700)
            check("free-text order dispatches", fp.evaluate("window.aiOffice.engine.isBusy"))
            check(
                "free-text logged",
                "다음 주 숏츠 주제" in fp.inner_text("#logFeed"),
                fp.inner_text("#logFeed")[:160],
            )
            fctx.close()

            # ───────────────── mobile ─────────────────
            mctx = browser.new_context(
                viewport={"width": 390, "height": 844}, device_scale_factor=3, is_mobile=True, has_touch=True
            )
            mp = mctx.new_page()
            mp.on("console", lambda m: errors.append(f"[mobile console.{m.type}] {m.text}") if m.type == "error" else None)
            mp.on("pageerror", lambda e: errors.append(f"[mobile pageerror] {e}"))
            mp.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
            mp.wait_for_timeout(2600)
            minfo = mp.evaluate(CANVAS_INFO)
            check(
                "HiDPI backing store (mobile, dpr=%s)" % minfo["dpr"],
                abs(minfo["ratio"] - 1) < 0.02 and minfo["w"] >= minfo["cssW"] * 2,
                minfo,
            )
            check(
                "no horizontal overflow (mobile)",
                mp.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 2"),
                mp.evaluate("document.documentElement.scrollWidth"),
            )
            check("mobile team strip", mp.evaluate("() => document.querySelectorAll('.team-item').length") == 4)
            check("mobile skip toggle visible", mp.locator("#skipClaudeBtn").is_visible())
            check(
                "mobile skip toggle fits without overflow",
                mp.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 2"),
            )
            mp.screenshot(path=f"{OUT}/ai-office-04-mobile.png")

            # mobile log sheet
            mp.click("#logToggle")
            mp.wait_for_timeout(500)
            check("mobile log sheet opens", mp.locator("#logSheet").is_visible())
            mp.click("#logSheetClose")
            mp.wait_for_timeout(400)

            # mobile dispatch
            mp.click('.preset-chip[data-preset="bokguk"]')
            mp.wait_for_timeout(9000)
            mp.screenshot(path=f"{OUT}/ai-office-05-mobile-collab.png")
            ok = wait_for(mp, "window.aiOffice.engine.awaitingReview", timeout=110)
            check("mobile deliverable reaches review", ok)
            author = mp.evaluate("window.aiOffice.engine.deliverable.author")
            pos = mp.evaluate(f"window.aiOffice.engine.screenPosOf('{author}')")
            mp.touchscreen.tap(pos["x"], pos["y"])
            mp.wait_for_timeout(800)
            check("mobile review sheet opens", mp.locator(".modal").count() == 1)
            box = mp.locator(".modal").bounding_box() if mp.locator(".modal").count() else None
            check(
                "mobile review fits viewport",
                box is not None and box["y"] >= -1 and box["y"] + box["height"] <= 845,
                box,
            )
            mp.screenshot(path=f"{OUT}/ai-office-06-mobile-review.png")
            mp.click('.modal [data-act="approve"]')
            mp.wait_for_timeout(1500)
            check("mobile approve works", not mp.evaluate("window.aiOffice.engine.awaitingReview"))
            check("no console/page errors (mobile)", len(errors) == 0, errors)
            mctx.close()
            browser.close()
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()

    return finish()


def main():
    try:
        return run()
    except Exception as exc:  # noqa: BLE001
        check("verification finished without exception", False, repr(exc))
        save_results()
        return 2


def save_results():
    passed = sum(1 for r in results if r["ok"])
    summary = {"passed": passed, "total": len(results), "console_errors": errors, "results": results}
    with open(f"{ROOT}/scripts/verify-results.json", "w", encoding="utf-8") as f:
        json.dump(summary, f, ensure_ascii=False, indent=2)
    print(f"\n{passed}/{len(results)} checks passed, {len(errors)} console errors")
    return passed == len(results) and not errors


def finish():
    ok = save_results()
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())

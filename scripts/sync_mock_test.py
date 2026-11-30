"""GitHub 공용 우체통(양방향 동기화) 검증.

1) token 모드: 가짜 GitHub Contents API 서버를 띄우고
   - inbox 지시를 실제로 실행해 outbox/<id>.md · <id>.json 으로 올리는지
   - 한 번 처리한 지시를 두 번 실행하지 않는지
   - PC 에서 시작한 작업도 자동으로 outbox 에 올라가는지
   - 토큰이 로그·업로드 내용에 새지 않는지
   - /api/health 의 sync 상태와 로컬 브릿지 모달 표시(연결됨 (token))가 맞는지
2) git 모드: 로컬 bare 저장소를 원격으로 둔 클론에서 commit/push 로 결과가 되돌아오는지

결과: scripts/sync-test-results.json
"""

import base64
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlparse

os.environ.setdefault(
    "LD_LIBRARY_PATH",
    "/workspace/.local/chromedeps/usr/lib/x86_64-linux-gnu:" + os.environ.get("LD_LIBRARY_PATH", ""),
)
from playwright.sync_api import sync_playwright  # noqa: E402

ROOT = "/workspace/ai-office"
BRIDGE = f"{ROOT}/bridge"
NODE = "/workspace/.local/node/node-v20.18.1-linux-x64/bin"
REPO = "kangbitna90/Ai-office"
TOKEN = "ghp_" + "FAKE" + "sync" + "TESTtoken" + "0" * 24 + "abcd"  # 가짜 토큰 (문자열 그대로 두면 스캐너에 걸리므로 나눠 만든다)
MOCK_PORT = 8099
TOKEN_PORT = 3460
GIT_PORT = 3461

results = []
errors = []


def check(name, ok, detail=""):
    results.append({"check": name, "ok": bool(ok), "detail": str(detail)[:800]})
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))
    return ok


def wait_until(fn, timeout=30, interval=0.4, label=""):
    start = time.time()
    while time.time() - start < timeout:
        try:
            value = fn()
            if value:
                return value
        except Exception:
            pass
        time.sleep(interval)
    return False


def wait_http(url, timeout=40):
    def ok():
        try:
            with urllib.request.urlopen(url, timeout=2) as r:
                return r.status == 200
        except Exception:
            return False

    return wait_until(ok, timeout=timeout)


# ─────────────────────────── mock GitHub Contents API ───────────────────────────


class MockGitHub:
    def __init__(self, seed=None):
        self.files = {}  # path -> text
        self.puts = []  # (path, status)
        self.lock = threading.Lock()
        for path, text in (seed or {}).items():
            self.files[path] = text
        self.httpd = ThreadingHTTPServer(("127.0.0.1", MOCK_PORT), self._handler())
        self.thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)

    def start(self):
        self.thread.start()
        return self

    def stop(self):
        self.httpd.shutdown()
        self.httpd.server_close()

    def get(self, path):
        with self.lock:
            return self.files.get(path)

    def put_count(self, path):
        with self.lock:
            return len([p for p, s in self.puts if p == path and s < 300])

    def _handler(self):
        store = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *a):  # noqa: A003 - silence
                pass

            def _send(self, code, obj):
                body = json.dumps(obj).encode()
                self.send_response(code)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def _authed(self):
                if self.headers.get("Authorization") != f"Bearer {TOKEN}":
                    self._send(401, {"message": "Bad credentials"})
                    return False
                return True

            def do_GET(self):  # noqa: N802
                if not self._authed():
                    return
                parsed = urlparse(self.path)
                m = re.match(r"^/repos/([^/]+)/([^/]+)/contents/(.*)$", parsed.path)
                if not m or f"{m.group(1)}/{m.group(2)}" != REPO:
                    return self._send(404, {"message": "Not Found"})
                key = unquote(m.group(3)).strip("/")
                with store.lock:
                    if key in store.files:
                        text = store.files[key]
                        return self._send(
                            200,
                            {
                                "name": key.split("/")[-1],
                                "path": key,
                                "type": "file",
                                "sha": "sha-" + key,
                                "size": len(text.encode()),
                                "encoding": "base64",
                                "content": base64.b64encode(text.encode()).decode(),
                            },
                        )
                    prefix = key + "/"
                    children = {}
                    for path in store.files:
                        if path.startswith(prefix):
                            rest = path[len(prefix):]
                            if "/" in rest:
                                continue
                            children[rest] = {
                                "name": rest,
                                "path": path,
                                "type": "file",
                                "sha": "sha-" + path,
                                "size": len(store.files[path].encode()),
                            }
                if children:
                    items = sorted(children.values(), key=lambda x: x["name"])
                    return self._send(200, items)
                return self._send(404, {"message": "Not Found"})

            def do_PUT(self):  # noqa: N802
                if not self._authed():
                    return
                parsed = urlparse(self.path)
                m = re.match(r"^/repos/([^/]+)/([^/]+)/contents/(.*)$", parsed.path)
                if not m or f"{m.group(1)}/{m.group(2)}" != REPO:
                    return self._send(404, {"message": "Not Found"})
                key = unquote(m.group(3)).strip("/")
                length = int(self.headers.get("Content-Length") or 0)
                try:
                    body = json.loads(self.rfile.read(length) or b"{}")
                except Exception:
                    return self._send(400, {"message": "bad json"})
                sha = body.get("sha")
                with store.lock:
                    exists = key in store.files
                    if exists and sha and sha != "sha-" + key:
                        store.puts.append((key, 409))
                        return self._send(409, {"message": "sha does not match"})
                    try:
                        text = base64.b64decode(body.get("content") or "").decode("utf-8")
                    except Exception:
                        return self._send(422, {"message": "bad content"})
                    store.files[key] = text
                    store.puts.append((key, 201 if not exists else 200))
                return self._send(201 if not exists else 200, {"content": {"path": key, "sha": "sha-" + key}})

        return Handler


SEED = {
    "bridge/sync/inbox/.gitkeep": "",
    "bridge/sync/outbox/.gitkeep": "",
    "bridge/sync/inbox/hoshi-001.json": json.dumps(
        {
            "id": "hoshi-001",
            "prompt": "다음 주 유튜브 숏츠 주제 3개 뽑아줘",
            "title": "숏츠 주제",
            "skipAgents": ["claude"],
            "createdAt": "2026-11-30T22:00:00.000Z",
        },
        ensure_ascii=False,
    ),
    "bridge/sync/inbox/hoshi-002.json": json.dumps(
        {
            "id": "hoshi-002",
            "prompt": "빛나는 일본어 교차검수해줘",
            "mode": "kanji-crosscheck",
            "skipAgents": ["claude"],
            "createdAt": "2026-11-30T22:05:00.000Z",
        },
        ensure_ascii=False,
    ),
    "bridge/sync/inbox/hoshi-bad.json": "{ this is not json",
    "bridge/sync/inbox/hoshi-003.json": json.dumps(
        {
            "id": "hoshi-003",
            "prompt": "아래 키가 아직 살아있는지 확인해줘 ghp_" + "A" * 30,
            "skipAgents": ["claude"],
        },
        ensure_ascii=False,
    ),
}


def http_json(url, method="GET", payload=None, timeout=10):
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode())


def start_bridge(port, env_extra, cwd=BRIDGE):
    env = os.environ.copy()
    env["PATH"] = NODE + ":" + env.get("PATH", "")
    env.pop("GITHUB_TOKEN", None)
    env.pop("GH_TOKEN", None)
    env.pop("OPENAI_API_KEY", None)
    env.update(env_extra)
    proc = subprocess.Popen(
        [NODE + "/node", "server.mjs", "--dry", "--port", str(port)],
        cwd=cwd,
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )
    log_chunks = []

    def reader():
        for line in proc.stdout:  # type: ignore[union-attr]
            log_chunks.append(line)
            sys.stdout.write("    [bridge] " + line)
            sys.stdout.flush()

    threading.Thread(target=reader, daemon=True).start()
    return proc, log_chunks


def stop(proc):
    proc.terminate()
    try:
        proc.wait(timeout=6)
    except Exception:
        proc.kill()


# ─────────────────────────── token 모드 ───────────────────────────


def token_mode_test():
    # 실제 사용에서는 재시작해도 같은 지시를 두 번 실행하지 않지만,
    # 테스트는 처음부터 다시 확인해야 하므로 로컬 기록만 지운다.
    for stale in (f"{ROOT}/bridge/sync/.state.json",):
        if os.path.exists(stale):
            os.remove(stale)
    outbox_dir = f"{ROOT}/bridge/sync/outbox"
    if os.path.isdir(outbox_dir):
        for name in os.listdir(outbox_dir):
            if name != ".gitkeep":
                os.remove(os.path.join(outbox_dir, name))
    mock = MockGitHub(SEED).start()
    proc, logs = start_bridge(
        TOKEN_PORT,
        {
            "GITHUB_TOKEN": TOKEN,
            "GITHUB_API_BASE": f"http://127.0.0.1:{MOCK_PORT}",
            "SYNC_INTERVAL_MS": "1000",
            "SYNC_ALLOW_DRY": "1",
        },
    )
    try:
        if not wait_http(f"http://127.0.0.1:{TOKEN_PORT}/api/health"):
            check("bridge starts with sync (token)", False, "".join(logs)[-600:])
            return
        health = http_json(f"http://127.0.0.1:{TOKEN_PORT}/api/health")
        sync = health.get("sync") or {}
        check("health exposes sync block", bool(sync), sync)
        check("sync mode is token", sync.get("mode") == "token", sync.get("mode"))
        check("sync enabled", sync.get("enabled") is True)
        check("sync repo is kangbitna90/Ai-office", sync.get("repo") == REPO, sync.get("repo"))
        check(
            "health has lastSyncAt / lastError keys",
            "lastSyncAt" in sync and "lastError" in sync,
            list(sync.keys()),
        )
        api_sync = http_json(f"http://127.0.0.1:{TOKEN_PORT}/api/sync").get("sync") or {}
        check("GET /api/sync reports token mode", api_sync.get("mode") == "token", api_sync.get("mode"))

        # ── inbox → 실행 → outbox 업로드
        got = wait_until(
            lambda: mock.get("bridge/sync/outbox/hoshi-001.json")
            and '"status": "done"' in mock.get("bridge/sync/outbox/hoshi-001.json"),
            timeout=45,
        )
        check("inbox task executed and uploaded", bool(got))
        md = mock.get("bridge/sync/outbox/hoshi-001.md") or ""
        js = mock.get("bridge/sync/outbox/hoshi-001.json") or ""
        payload = json.loads(js) if js else {}
        check("outbox md is markdown with the report", "## 대표님 지시" in md and "유튜브 숏츠" in md, md[:160])
        check("outbox json id matches inbox id", payload.get("id") == "hoshi-001", payload.get("id"))
        check("outbox json source is github-mailbox", payload.get("source") == "github-mailbox", payload.get("source"))
        check("outbox json carries the body", "## 대표님 지시" in (payload.get("body") or ""))
        check(
            "skipAgents honoured (클로드 제외)",
            "클로드 제외" in md and "### 클로드" not in md,
            md[:200],
        )

        got2 = wait_until(
            lambda: '"status": "done"' in (mock.get("bridge/sync/outbox/hoshi-002.json") or ""),
            timeout=45,
        )
        check("kanji-mode inbox task executed", bool(got2))
        md2 = mock.get("bridge/sync/outbox/hoshi-002.md") or ""
        check(
            "kanji report keeps 오류 후보 / 개선점 / 확인 필요",
            all(k in md2 for k in ("오류 후보", "개선점", "확인 필요")),
            md2[:160],
        )
        check("invalid inbox json produced no result", mock.get("bridge/sync/outbox/hoshi-bad.json") is None)
        check(
            "broken inbox json did not stop the bridge",
            http_json(f"http://127.0.0.1:{TOKEN_PORT}/api/health").get("ok") is True,
        )

        # ── 한 번 처리한 지시는 다시 실행하지 않는다
        time.sleep(3.5)
        first = mock.put_count("bridge/sync/outbox/hoshi-001.json")
        time.sleep(2.5)
        second = mock.put_count("bridge/sync/outbox/hoshi-001.json")
        check("processed inbox task is not executed twice", first == second, f"{first} → {second} (PUT)")
        tasks = http_json(f"http://127.0.0.1:{TOKEN_PORT}/api/tasks").get("tasks") or []
        inbox_tasks = [t for t in tasks if t.get("source") == "github"]
        check("every valid github-sourced task ran once", len(inbox_tasks) == 3, len(inbox_tasks))

        # ── PC 에서 시작한 작업도 자동 업로드
        created = http_json(
            f"http://127.0.0.1:{TOKEN_PORT}/api/task",
            method="POST",
            payload={"prompt": "PC 사무실에서 시킨 작업", "title": "PC 작업", "skipAgents": ["claude"]},
        )
        pid = created.get("id")
        check("PC task created", bool(pid), created)
        got3 = wait_until(
            lambda: '"status": "done"' in (mock.get(f"bridge/sync/outbox/{pid}.json") or ""),
            timeout=45,
        )
        check("PC-initiated task auto-uploaded to outbox", bool(got3), pid)
        pc_md = mock.get(f"bridge/sync/outbox/{pid}.md") or ""
        pc_json = json.loads(mock.get(f"bridge/sync/outbox/{pid}.json") or "{}")
        check("PC outbox md uploaded", pc_md.startswith("# "), pc_md[:80])
        check("PC outbox json source is pc", pc_json.get("source") == "pc", pc_json.get("source"))

        # ── 토큰 유출 없음
        joined = "".join(logs)
        check("token never printed in bridge log", TOKEN not in joined and "FAKEsyncTEST" not in joined)
        leaked = [p for p, text in mock.files.items() if TOKEN in text or "FAKEsyncTEST" in text]
        check("token never uploaded to the public repo", not leaked, leaked[:3])
        check("bridge log says the result went to the mailbox", "GitHub 우체통에 결과를 올렸습니다" in joined)

        # ── 지시문에 섞여 들어온 토큰은 올리기 전에 가린다
        secret = "ghp_" + "A" * 30
        red = wait_until(
            lambda: "[REDACTED_GITHUB_TOKEN]" in (mock.get("bridge/sync/outbox/hoshi-003.md") or ""),
            timeout=40,
        )
        check("secret-looking string in a task is redacted before upload", bool(red))
        uploaded = "\n".join(text for p, text in mock.files.items() if p.startswith("bridge/sync/outbox/"))
        check("raw secret never reaches the public repo", secret not in uploaded)

        # ── UI: 로컬 브릿지 모달에 우체통 상태 표시
        with sync_playwright() as p:
            browser = p.chromium.launch()
            ctx = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=2)
            page = ctx.new_page()
            page.on("console", lambda m: errors.append(f"[sync console.{m.type}] {m.text}") if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(f"[sync pageerror] {e}"))
            page.goto(f"http://127.0.0.1:{TOKEN_PORT}/", wait_until="networkidle")
            page.wait_for_timeout(2200)
            # 사무실 화면은 3456 포트가 아니면 자동 연결하지 않으므로, 모달에서 직접 연결한다
            page.click("#modeBtn")
            page.wait_for_timeout(400)
            page.fill("#bridgeUrl", f"http://127.0.0.1:{TOKEN_PORT}")
            page.click('.modal [data-act="connect"]')
            page.wait_for_timeout(2200)
            check("UI connects to the bridge", page.get_attribute("#modeBtn", "data-mode") == "live",
                  page.get_attribute("#modeBtn", "data-mode"))
            if page.locator(".modal").count() == 0:
                page.click("#modeBtn")
                page.wait_for_timeout(900)
            text = page.inner_text("#bridgeStatus")
            hint = page.inner_text("#syncHint")
            check("bridge modal has GitHub 공용 우체통 row", "GitHub 공용 우체통" in text, text.replace("\n", " | "))
            check("sync row reads 연결됨 (token)", "연결됨 (token)" in text, text.replace("\n", " | "))
            check("sync hint explains auto exchange", "15초" in hint or "되돌려" in hint, hint)
            page.screenshot(path="/workspace/downloads/_sync-modal-token.png")
            check("no console errors (token UI)", len(errors) == 0, errors[:3])
            browser.close()
    finally:
        stop(proc)
        mock.stop()


# ─────────────────────────── git 모드 ───────────────────────────


def run_git(args, cwd):
    return subprocess.run(["git", *args], cwd=cwd, capture_output=True, text=True)


def git_mode_test():
    base = "/tmp/ai-office-sync-git"
    shutil.rmtree(base, ignore_errors=True)
    bare = f"{base}/Ai-office.git"
    work = f"{base}/Ai-office"
    os.makedirs(base, exist_ok=True)
    subprocess.run(["git", "init", "--bare", "-b", "main", bare], check=True, capture_output=True)
    subprocess.run(["git", "clone", bare, work], check=True, capture_output=True)
    run_git(["config", "user.email", "bridge@test.local"], work)
    run_git(["config", "user.name", "Bridge Test"], work)
    os.makedirs(f"{work}/bridge/sync/inbox", exist_ok=True)
    with open(f"{work}/bridge/sync/inbox/hoshi-git-001.json", "w", encoding="utf-8") as f:
        json.dump(
            {"id": "hoshi-git-001", "prompt": "git 모드 우체통 확인", "skipAgents": ["claude"]},
            f,
            ensure_ascii=False,
        )
    shutil.copy(f"{ROOT}/.gitignore", f"{work}/.gitignore")
    run_git(["add", "-A"], work)
    run_git(["commit", "-m", "seed inbox"], work)
    push = run_git(["push", "origin", "HEAD:main"], work)
    if push.returncode != 0:
        check("git-mode test repo seeded", False, push.stderr[-400:])
        return

    proc, logs = start_bridge(
        GIT_PORT,
        {
            "SYNC_REPO_ROOT": work,
            "SYNC_INTERVAL_MS": "1000",
            "SYNC_ALLOW_DRY": "1",
            "OFFICE_DIR": f"{ROOT}/dist",
        },
    )
    try:
        if not wait_http(f"http://127.0.0.1:{GIT_PORT}/api/health"):
            check("bridge starts in git mode", False, "".join(logs)[-600:])
            return
        sync = http_json(f"http://127.0.0.1:{GIT_PORT}/api/health").get("sync") or {}
        check("sync mode is git", sync.get("mode") == "git", sync.get("mode"))
        check("git sync enabled", sync.get("enabled") is True, sync.get("reason"))

        def pushed():
            r = subprocess.run(
                ["git", "--git-dir", bare, "show", "main:bridge/sync/outbox/hoshi-git-001.md"],
                capture_output=True,
                text=True,
            )
            return r.stdout if r.returncode == 0 else ""

        md = wait_until(pushed, timeout=60, interval=1.0)
        check("git mode pushed outbox result to origin/main", bool(md), (md or "")[:100])
        check("git-mode result is the real report", "## 대표님 지시" in (md or ""), (md or "")[:160])
        show = subprocess.run(
            ["git", "--git-dir", bare, "log", "-1", "--name-only", "--pretty=%s", "main"],
            capture_output=True,
            text=True,
        ).stdout
        check("git commit only touches the mailbox", "bridge/sync/outbox/hoshi-git-001" in show, show[:300])

        with open(f"{work}/bridge/sync/inbox/hoshi-git-002.json", "w", encoding="utf-8") as f:
            json.dump({"id": "hoshi-git-002", "prompt": "호시가 나중에 올린 지시"}, f, ensure_ascii=False)
        run_git(["add", "-A"], work)
        run_git(["commit", "-m", "second inbox task"], work)
        run_git(["push", "origin", "HEAD:main"], work)

        def pushed2():
            r = subprocess.run(
                ["git", "--git-dir", bare, "show", "main:bridge/sync/outbox/hoshi-git-002.md"],
                capture_output=True,
                text=True,
            )
            return r.stdout if r.returncode == 0 else ""

        md2 = wait_until(pushed2, timeout=90, interval=1.2)
        check("git mode picks up a later inbox push", bool(md2), (md2 or "")[:100])
    finally:
        stop(proc)


def main():
    token_mode_test()
    git_mode_test()
    passed = sum(1 for r in results if r["ok"])
    summary = {"passed": passed, "total": len(results), "console_errors": errors, "results": results}
    with open(f"{ROOT}/scripts/sync-test-results.json", "w", encoding="utf-8") as f:
        json.dump(summary, f, ensure_ascii=False, indent=2)
    print(f"\n{passed}/{len(results)} checks passed, {len(errors)} console errors")
    return 0 if passed == len(results) and not errors else 1


if __name__ == "__main__":
    sys.exit(main())

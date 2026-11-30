"""빛나는 일본어 한자·예문 교차검수 파이프라인 검증.

브릿지의 `--kanji-selftest`(가짜 모델)로 데이터 로딩 → 레벨별 배치 → 두 모델 응답 파싱 →
합의/단독 병합 → 보고서 생성까지 전 경로를 확인한다. 실제 CLI/API는 부르지 않는다.

확인 항목
0) 윈도우 명령줄: `cmd.exe /d /s /c` 인용이 깨지지 않고, 긴·여러 줄 지시문은 인자로 넘기지 않는다
   (실제 윈도우 실행 tmx3ggx1z72c4 에서 난 `'...gemini" "-p" "너는' is not recognized` 회귀)
1) kanji_site/data 전수: N5 103 · N4 181 · N3 369 · N2 370 · N1 1,113 = 2,136자
2) 기본 배치(50자)로 46개 배치, 두 모델이 2,136자 전부 응답
3) 보고서 필수 섹션(검수 범위 / 두 모델 합의 / 한 모델만 / 레벨별 집계 / 규칙 기반 / 검수하지 못한 부분)
4) 레벨 필터(N5 N4)와 배치 크기 지시(배치 25자씩)가 실제로 반영
5) 레벨 범위(`N5~N1`, `N5-N1`, `N5 ~ N1`, `N5부터 N1`)가 다섯 레벨 전부로 펼쳐짐
6) 실패 배치가 생기면 '검수하지 못한 부분'에 남고, 커버리지 수치가 줄어듦
7) 예문·읽기 데이터가 프롬프트에 실제로 들어가는지(한자·가나·한글 혼용 라인)

결과: scripts/kanji-test-results.json
"""

import json
import os
import re
import subprocess
import sys
import time
import urllib.request

ROOT = "/workspace/ai-office"
BRIDGE = f"{ROOT}/bridge"
NODE = "/workspace/.local/node/node-v20.18.1-linux-x64/bin/node"
OUT = "/tmp/kanji-selftest"
MOCK_PORT = 8101
TOKEN_PORT = 3481
TOKEN = "ghp_" + "FAKE" + "kanji" + "OUTBOX" + "0" * 20 + "wxyz"

results = []


def check(name, ok, detail=""):
    results.append({"check": name, "ok": bool(ok), "detail": str(detail)[:800]})
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))
    return ok


def run_selftest(args, env_extra=None, timeout=300):
    env = os.environ.copy()
    env["PATH"] = os.path.dirname(NODE) + ":" + env.get("PATH", "")
    env.pop("OPENAI_API_KEY", None)
    env["KANJI_MOCK_FAIL_EVERY"] = "0"
    env.update(env_extra or {})
    os.makedirs(OUT, exist_ok=True)
    report = f"{OUT}/report-{abs(hash(tuple(args)))}.md"
    proc = subprocess.run(
        [NODE, "server.mjs", "--kanji-selftest", *args, "--report", report],
        cwd=BRIDGE,
        env=env,
        capture_output=True,
        text=True,
        timeout=timeout,
    )
    summary = None
    for line in proc.stdout.splitlines():
        if line.startswith("KANJI_SELFTEST_RESULT "):
            summary = json.loads(line[len("KANJI_SELFTEST_RESULT ") :])
    body = ""
    if os.path.exists(report):
        with open(report, encoding="utf-8") as f:
            body = f.read()
    return proc, summary, body


def run_node(args, timeout=120):
    env = os.environ.copy()
    env["PATH"] = os.path.dirname(NODE) + ":" + env.get("PATH", "")
    return subprocess.run([NODE, *args], cwd=BRIDGE, env=env, capture_output=True, text=True, timeout=timeout)


def parse_only(prompt):
    """지시문 해석만 확인한다 (데이터 로딩 없이)."""
    proc = run_node(["server.mjs", "--kanji-selftest", "--parse-only", "--prompt", prompt])
    for line in proc.stdout.splitlines():
        if line.startswith("KANJI_PARSE_RESULT "):
            return json.loads(line[len("KANJI_PARSE_RESULT ") :])
    return None


def cmd_slash_c_strip(line):
    """`cmd.exe /d /s /c` 의 /s 규칙: 첫 글자와 명령줄의 마지막 따옴표 문자를 지운다."""
    s = line[1:] if line.startswith('"') else line
    last = s.rfind('"')
    if last >= 0:
        s = s[:last] + s[last + 1 :]
    return s


def argv_from_command_line(line):
    """CommandLineToArgvW 규칙으로 명령줄을 argv 로 나눈다."""
    argv, i = [], 0
    while i < len(line):
        while i < len(line) and line[i] in " \t":
            i += 1
        if i >= len(line):
            break
        cur, in_quotes = "", False
        while i < len(line):
            ch = line[i]
            if not in_quotes and ch in " \t":
                break
            if ch == "\\":
                n = 0
                while i < len(line) and line[i] == "\\":
                    n += 1
                    i += 1
                if i < len(line) and line[i] == '"':
                    cur += "\\" * (n // 2)
                    if n % 2 == 1:
                        cur += '"'
                        i += 1
                else:
                    cur += "\\" * n
                continue
            if ch == '"':
                in_quotes = not in_quotes
                i += 1
                continue
            cur += ch
            i += 1
        argv.append(cur)
    return argv


def windows_cmdline_test():
    """윈도우에서 제미나이·클로드 호출이 깨지던 문제의 회귀 검사."""
    proc = run_node(["--test", "lib/win-cmd.test.mjs"])
    passed = re.search(r"# pass (\d+)", proc.stdout)
    failed = re.search(r"# fail (\d+)", proc.stdout)
    check(
        "win-cmd unit tests pass (6)",
        proc.returncode == 0 and passed and passed.group(1) == "6" and failed and failed.group(1) == "0",
        (proc.stdout + proc.stderr).strip().splitlines()[-1] if (proc.stdout or proc.stderr) else "",
    )

    plan_proc = run_node(["server.mjs", "--cli-plan-selftest"])
    plan = None
    for line in plan_proc.stdout.splitlines():
        if line.startswith("KANJI_CLI_PLAN_RESULT "):
            plan = json.loads(line[len("KANJI_CLI_PLAN_RESULT ") :])
    if not plan:
        check("CLI plan selftest produced JSON", False, (plan_proc.stdout + plan_proc.stderr)[-400:])
        return
    check("CLI plan selftest produced JSON", True)

    head = plan["geminiHead"]
    check("gemini -p head is single-line ASCII", "/" not in head and head.isascii() and "\n" not in head, head)
    check("gemini -p head is safe for cmd.exe", plan["headArgProblem"] == "", plan["headArgProblem"])
    stdin_attempt = plan["attempts"][0]
    check(
        "first gemini attempt passes the prompt on stdin",
        stdin_attempt["stdinChars"] == plan["promptChars"] and stdin_attempt["args"] == ["-p", head],
        stdin_attempt,
    )
    check(
        "first gemini attempt args are cmd-safe",
        all(p == "" for p in stdin_attempt["argProblems"]),
        stdin_attempt["argProblems"],
    )
    check(
        "multiline prompt is refused as a Windows argument",
        bool(plan["promptArgProblem"]) and bool(plan["attempts"][1]["argProblems"][1]),
        plan["promptArgProblem"],
    )

    bin_path = "C:\\Users\\user\\AppData\\Roaming\\npm\\gemini.cmd"
    argv = argv_from_command_line(cmd_slash_c_strip(plan["winCmdLine"]))
    check(
        "cmd /s /c keeps bin + -p + head as separate argv",
        argv == [bin_path, "-p", head],
        argv,
    )
    spaced = argv_from_command_line(cmd_slash_c_strip(plan["winCmdLineWithSpaces"]))
    check(
        "cmd /s /c keeps a spaced bin path in one piece",
        spaced == ["C:\\Program Files\\nodejs\\gemini.cmd", "-p", "Analyze stdin"],
        spaced,
    )
    # 예전 코드가 실제로 내던 명령줄 — 같은 규칙으로 따라가면 인용이 깨진다
    old_line = f'"{bin_path}" "-p" "너는"'
    broken = argv_from_command_line(cmd_slash_c_strip(old_line))
    check("old un-wrapped command line really broke quoting", broken != [bin_path, "-p", "너는"], broken)


def level_range_test():
    """`N5~N1` 같은 범위 지시가 다섯 레벨 전부로 펼쳐지는지."""
    user_prompt = (
        "빛나는 일본어(https://kangbitna90.github.io/kanji-warrior-game/kanji_site/)의 N5~N1 한자 2,136자를 "
        "교차검수해줘. kanji_site/data의 한자 표기·음독·훈독·히라가나(후리가나)·한글 뜻·예문 문법과 번역까지 전부."
    )
    cases = [
        ("N5~N1", [5, 4, 3, 2, 1], False),
        ("N5-N1", [5, 4, 3, 2, 1], False),
        ("N5 ~ N1", [5, 4, 3, 2, 1], False),
        ("N5부터 N1", [5, 4, 3, 2, 1], False),
        ("N1~N5", [5, 4, 3, 2, 1], False),
        ("N5~N3", [5, 4, 3], True),
        ("N3", [3], True),
    ]
    for text, want, filtered in cases:
        defn = parse_only(f"빛나는 일본어 교차검수 {text}")
        check(
            f"level range '{text}' → {want}",
            defn is not None and defn["levels"] == want and defn["filtered"] == filtered,
            defn,
        )
    defn = parse_only(user_prompt)
    check(
        "the real order (N5~N1 … 2,136자) expands to all five levels",
        defn is not None and defn["levels"] == [5, 4, 3, 2, 1] and defn["filtered"] is False,
        defn,
    )

    # 전수 셀프테스트를 범위 지시로도 돌려 본다 (2,136자 · 46배치 · '전수' 표기)
    proc, summary, body = run_selftest(["--levels", "N5~N1"])
    check("N5~N1 run exits 0", proc.returncode == 0, proc.stderr[-300:])
    check("N5~N1 run covers 2,136 chars", summary and summary.get("chars") == 2136, (summary or {}).get("chars"))
    check("N5~N1 run makes 46 batches", summary and summary.get("batches") == 46, (summary or {}).get("batches"))
    check("N5~N1 report says 전수, not N5·N1만", "(N5~N1 전수)" in body and "N5·N1만" not in body, body[:400])


STDIN_PORT = 3482


def stdin_call_test():
    """진짜 호출 경로: 지시문은 **표준입력**으로, `-p` 에는 짧은 한 줄만 (윈도우 회귀의 핵심)."""
    shim_dir = f"{OUT}/gemini-shim"
    os.makedirs(shim_dir, exist_ok=True)
    for name in ("argv.log",):
        try:
            os.remove(f"{shim_dir}/{name}")
        except FileNotFoundError:
            pass
    shim = f"{shim_dir}/gemini"
    shim_body = f"""#!/bin/sh
LOG="{shim_dir}"
{{
  printf 'ARGV:'
  for a in "$@"; do printf ' [%s]' "$a"; done
  printf '\\n'
}} >> "$LOG/argv.log"
if [ "$1" = "--version" ]; then echo "fake-gemini 9.9.9"; exit 0; fi
f=$(mktemp "$LOG/stdin.XXXXXX")
cat > "$f"
printf '%s\\n' '{{"checked":["日","本"],"findings":[]}}'
"""
    with open(shim, "w", encoding="utf-8") as f:
        f.write(shim_body)
    os.chmod(shim, 0o755)

    env = os.environ.copy()
    env["PATH"] = NODE + ":" + env.get("PATH", "")
    for key in ("GITHUB_TOKEN", "GH_TOKEN", "OPENAI_API_KEY", "KANJI_MOCK_AGENTS", "GEMINI_CMD", "KANJI_LEVELS"):
        env.pop(key, None)
    env["GEMINI_CMD"] = shim
    # 이 테스트는 실제 저장소와 무관하다 — git 모드 우체통이 커밋·푸시하지 않게 저장소 밖을 가리킨다
    env["SYNC_REPO_ROOT"] = shim_dir
    env["SYNC_INTERVAL_MS"] = "600000"
    proc = subprocess.Popen(
        [NODE, "server.mjs", "--port", str(STDIN_PORT)],
        cwd=BRIDGE,
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )

    def http_json(path, body=None):
        req = urllib.request.Request(
            f"http://127.0.0.1:{STDIN_PORT}{path}",
            data=json.dumps(body).encode() if body is not None else None,
            headers={"Content-Type": "application/json"},
            method="POST" if body is not None else "GET",
        )
        with urllib.request.urlopen(req, timeout=10) as r:
            return json.loads(r.read().decode())

    try:
        deadline = time.time() + 40
        ready = False
        while time.time() < deadline:
            try:
                if http_json("/api/health").get("ok"):
                    ready = True
                    break
            except Exception:
                time.sleep(0.5)
        if not check("bridge starts with a gemini shim", ready, "" if ready else "health check failed"):
            return
        health = http_json("/api/health")
        check("bridge detects the gemini CLI", bool((health.get("clis") or {}).get("gemini", {}).get("installed")), health.get("clis"))

        created = http_json(
            "/api/task",
            {
                "prompt": "빛나는 일본어 교차검수 N5 배치 120자씩",
                "mode": "kanji-crosscheck",
                "activeAgents": ["gemini"],
            },
        )
        task_id = created.get("id")
        check("kanji task accepted over HTTP", bool(task_id), created)
        detail = {}
        deadline = time.time() + 180
        while task_id and time.time() < deadline:
            detail = http_json(f"/api/task/{task_id}")
            if detail.get("status") in ("done", "error"):
                break
            time.sleep(1.0)
        check("kanji task finishes with the real call path", detail.get("status") == "done", detail.get("status"))
        body = ((detail.get("deliverable") or {}).get("body") or "")
        check("real-call report has 검수 범위", "## 검수 범위" in body, body[:200])
        check("real-call report covers N5 only", "N5만" in body, body[:400])

        argv_lines = []
        if os.path.exists(f"{shim_dir}/argv.log"):
            with open(f"{shim_dir}/argv.log", encoding="utf-8") as f:
                argv_lines = [line.rstrip("\n") for line in f if line.startswith("ARGV:")]
        calls = [line for line in argv_lines if "--version" not in line]
        check("gemini was called", bool(calls), argv_lines)
        head_line = calls[-1] if calls else ""
        check(
            "only a short single-line -p instruction is in argv",
            head_line.startswith("ARGV: [-p] [Follow the instructions") and "지시" not in head_line and "한자" not in head_line,
            head_line,
        )
        stdin_files = sorted(
            (os.path.join(shim_dir, n) for n in os.listdir(shim_dir) if n.startswith("stdin.")), key=os.path.getmtime
        )
        stdin_text = ""
        if stdin_files:
            with open(stdin_files[-1], encoding="utf-8") as f:
                stdin_text = f.read()
        check("the batch prompt arrived on stdin", "한자" in stdin_text and len(stdin_text) > 500, f"{len(stdin_text)}자")
        check("stdin prompt has no multi-KB argv", len(head_line) < 200, len(head_line))
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=6)
        except Exception:
            proc.kill()


def main():
    # ── 0. 윈도우 명령줄 인용 + 레벨 범위 해석 (데이터 없이 빠르게) ──
    windows_cmdline_test()
    level_range_test()

    # ── 1. 전수(N5~N1) 셀프테스트 ──
    proc, summary, body = run_selftest([])
    check("selftest exits 0", proc.returncode == 0, proc.stderr[-300:])
    if not summary or not summary.get("ok"):
        check("selftest produced a report", False, (summary or {}).get("error", proc.stdout[-300:]))
        return finish()
    check("covers every kanji in the data (2,136)", summary["chars"] == 2136, summary["chars"])
    check(
        "default batch = 50 → 46 batches",
        summary["batches"] == 46 and summary["batchesRun"] == 46,
        f"{summary['batches']} / {summary['batchesRun']}",
    )
    for model in ("gemini", "gpt"):
        m = summary["models"].get(model) or {}
        check(f"{model} responded for all 2,136 kanji", m.get("responded") == 2136, m)
        check(f"{model} had no failed batches", m.get("failedBatches") == 0, m)
    check("both models produced findings", summary["models"]["gemini"]["findings"] > 0 and summary["models"]["gpt"]["findings"] > 0, summary["models"])
    check("agreement (both models) rows exist", summary["agreed"] > 0, summary["agreed"])
    check("single-model rows exist", summary["single"] > 0, summary["single"])

    for section in (
        "## 검수 범위",
        "## 두 모델이 함께 지적한 오류",
        "## 한 모델만 지적한 항목",
        "## 레벨별 집계",
        "## 규칙 기반 자동 점검",
        "## 검수하지 못한 부분",
        "| N5 | 103 |",
        "| N4 | 181 |",
        "| N3 | 369 |",
        "| N2 | 370 |",
        "| N1 | 1,113 |",
    ):
        check(f"report contains {section}", section in body, body[:120])
    check("report states 2,136자 total", "2,136자" in body)
    check("report flags 枠 (empty Korean meaning)", "枠" in body)

    # ── 2. 레벨 필터 ──
    proc, summary, body = run_selftest(["--levels", "N5,N4"])
    check("level filter exits 0", proc.returncode == 0, proc.stderr[-200:])
    check("level filter keeps only N5+N4 (284자)", summary and summary["chars"] == 284, (summary or {}).get("chars"))
    check(
        "level filter batches = 7 (N5 3 + N4 4)",
        summary and summary["batches"] == 7,
        (summary or {}).get("batches"),
    )
    check("filtered report says N5·N4 only", "N5·N4만" in body, body[:200])

    # ── 3. 배치 크기 지시 ──
    proc, summary, body = run_selftest(["--levels", "N5", "--batch", "25"])
    check("batch-size instruction exits 0", proc.returncode == 0, proc.stderr[-200:])
    check("N5 103자 with 25자 배치 → 5 배치", summary and summary["batches"] == 5, (summary or {}).get("batches"))

    # ── 4. 실패 배치가 커버리지에 반영 ──
    proc, summary, body = run_selftest(["--levels", "N3", "--batch", "60"], {"KANJI_MOCK_FAIL_EVERY": "4"})
    check("failure run exits 0", proc.returncode == 0, proc.stderr[-200:])
    unanswered = sum(m.get("unanswered", 0) for m in (summary or {}).get("models", {}).values())
    failed_batches = sum(m.get("failedBatches", 0) for m in (summary or {}).get("models", {}).values())
    check("some chars end up unanswered after failures", unanswered > 0, unanswered)
    check("failed batches counted", failed_batches > 0, failed_batches)
    check("report lists unanswered kanji", "응답을 받지 못한 한자" in body, body[-600:])

    # ── 5. 실제 데이터가 프롬프트/보고서에 반영되는지 ──
    check("report shows where data was read from", "local:" in body or "github" in body or "cache" in body, body[:300])
    check("report mentions examples count", re.search(r"\| 예문 \| [\d,]+개", body) is not None, body[:600])

    # ── 6. 진짜 호출 경로: 지시문은 stdin, `-p` 는 짧은 한 줄 ──
    stdin_call_test()

    # ── 7. 우체통(GitHub) 지시 → 한자 교차검수 → outbox 업로드 ──
    outbox_test()
    return finish()


def outbox_test():
    """sync_mock_test 의 토큰 모형 서버를 빌려 실제 업로드 경로까지 확인한다."""
    sys.path.insert(0, f"{ROOT}/scripts")
    import sync_mock_test as smt  # noqa: E402

    # 이전 실행이 남긴 기록을 지운다 — `kanji-outbox-1` 을 이미 처리한 것으로 보면 테스트가 건너뛰어진다
    for stale in (
        f"{ROOT}/bridge/sync/.state.json",
        f"{ROOT}/bridge/sync/outbox/kanji-outbox-1.json",
        f"{ROOT}/bridge/sync/outbox/kanji-outbox-1.md",
    ):
        if os.path.exists(stale):
            os.remove(stale)

    smt.MOCK_PORT = MOCK_PORT
    smt.TOKEN = TOKEN
    mock = smt.MockGitHub(
        {
            "bridge/sync/inbox/.gitkeep": "",
            "bridge/sync/outbox/.gitkeep": "",
            "bridge/sync/inbox/kanji-outbox-1.json": json.dumps(
                {
                    "id": "kanji-outbox-1",
                    "prompt": "빛나는 일본어 교차검수 N5만 배치 60자씩",
                    "mode": "kanji-crosscheck",
                    "skipAgents": ["claude"],
                },
                ensure_ascii=False,
            ),
        }
    ).start()
    proc = None
    try:
        proc, logs = smt.start_bridge(
            TOKEN_PORT,
            {
                "GITHUB_TOKEN": TOKEN,
                "GITHUB_API_BASE": f"http://127.0.0.1:{MOCK_PORT}",
                "SYNC_INTERVAL_MS": "1000",
                "SYNC_ALLOW_DRY": "1",
                "KANJI_MOCK_AGENTS": "1",
            },
        )
        start = time.time()
        md = ""
        while time.time() - start < 90:
            md = mock.get("bridge/sync/outbox/kanji-outbox-1.md") or ""
            if "## 검수 범위" in md:
                break
            time.sleep(1.0)
        check("mailbox kanji task produced an outbox report", bool(md), "".join(logs)[-400:])
        check("uploaded report has 검수 범위", "## 검수 범위" in md, md[:200])
        check("uploaded report splits 합의 vs 단독", "두 모델이 함께 지적한 오류" in md and "한 모델만 지적한 항목" in md, md[:300])
        check("uploaded report covers N5 only", "(지시/설정에 따라 N5만)" in md, md[:400])
        check("uploaded report lists both models", "제미나이" in md and "챗지피티" in md)
        js = mock.get("bridge/sync/outbox/kanji-outbox-1.json") or "{}"
        payload = json.loads(js)
        check("outbox json status done", payload.get("status") == "done", payload.get("status"))
        check("outbox json keeps the kanji prompt", "N5만" in (payload.get("prompt") or ""), payload.get("prompt"))
        check("kanji result logged progress lines", "검수 중..." in "".join(logs), "".join(logs)[-300:])
    finally:
        if proc:
            smt.stop(proc)
        mock.stop()


def finish():
    passed = sum(1 for r in results if r["ok"])
    summary = {"passed": passed, "total": len(results), "results": results}
    with open(f"{ROOT}/scripts/kanji-test-results.json", "w", encoding="utf-8") as f:
        json.dump(summary, f, ensure_ascii=False, indent=2)
    print(f"\n{passed}/{len(results)} checks passed")
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    sys.exit(main())

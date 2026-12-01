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
8) GEMINI_API_KEY 가 있으면 gemini CLI 를 부르지 않고 Gemini REST API 를 fetch 로 직접 부른다
   - AI Studio 엔드포인트 · x-goog-api-key · generationConfig(JSON·temperature 0.1)
   - `AQ.` Vertex Express 키가 401/403(API_KEY_SERVICE_BLOCKED)이면 Vertex 엔드포인트로 재시도(role: user)
   - 둘 다 거절하면 어느 쪽이 어떤 본문으로 거절했는지 그대로 남김 · GOOGLE_API_KEY 별칭
   - 모델이 내려가 404 NOT_FOUND 면 다음 후보(`gemini-3.8-flash` → `gemini-3-flash` → `gemini-2.5-flash` …)로 자동 재시도
     (`GEMINI_MODEL` 을 직접 지정했을 때는 그 모델만 부른다)
9) 429(무료 티어 한도)·503(과부하) 자동 복구 — 실제로 난 3회 연속 실패로 제미나이만 멈추던 문제
   - `retryDelay`("1s")가 있으면 그만큼 **실제로 기다렸다** 같은 모델을 다시 부른다 (호출 간격 0.9초 이상)
   - 일일/모델 할당량(`per day`)·60초 넘는 대기 요구는 기다리지 않고 다음 후보 모델로 넘어간다
   - 503 은 지수 백오프(2초)로 같은 모델을 다시 부른다
   - 모든 후보가 막히면 5개 모델을 차례로 부르고 멈춘다 (끝없이 매달리지 않는다)
   - 배치 호출 사이 최소 간격(`GEMINI_MIN_INTERVAL_MS`)이 실제로 지켜진다
   - 한 배치가 429 로 막혀도 다음 배치부터 계속 검수한다 (연속 실패 허용치)

결과: scripts/kanji-test-results.json
"""

import json
import os
import re
import subprocess
import sys
import threading
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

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
    for key in ("GEMINI_API_KEY", "GOOGLE_API_KEY", "GEMINI_MODEL", "GEMINI_API_BASE", "GEMINI_VERTEX_BASE"):
        env.pop(key, None)
    for key in ("GEMINI_RETRY_ATTEMPTS", "GEMINI_RETRY_MAX_MS", "GEMINI_MIN_INTERVAL_MS"):
        env.pop(key, None)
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
    """윈도우에서 제미나이·클로드 호출이 깨지던 문제의 회귀 검사.

    실제 실패 두 건:
      · tmx3ggx1z72c4      — cmd.exe 인용이 한 겹 빠져 `'...gemini" "-p" "너는' is not recognized`
      · hoshi-ping-20261201-1 — gemini.cmd 가 종료 코드 1 로 --help 출력 (`-p` 에 값이 없었고 셔틀을 거쳤다)
    """
    proc = run_node(["--test", "lib/win-cmd.test.mjs"])
    passed = re.search(r"# pass (\d+)", proc.stdout)
    failed = re.search(r"# fail (\d+)", proc.stdout)
    check(
        "win-cmd unit tests pass (13)",
        proc.returncode == 0 and passed and passed.group(1) == "13" and failed and failed.group(1) == "0",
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
        stdin_attempt["stdinChars"] == plan["promptChars"] and stdin_attempt["args"] == ["--skip-trust", "-p", head],
        stdin_attempt,
    )
    check(
        "first gemini attempt args are cmd-safe",
        all(p == "" for p in stdin_attempt["argProblems"]),
        stdin_attempt["argProblems"],
    )
    check(
        "gemini always gets a value after -p (bare -p made the CLI print --help)",
        all(not (a["args"] and a["args"][-1] == "-p") for a in plan["attempts"]),
        [a["args"] for a in plan["attempts"]],
    )
    bare_stdin = plan["attempts"][1]
    check(
        "second gemini attempt is pure stdin without -p",
        bare_stdin["args"] == ["--skip-trust"] and bare_stdin["stdinChars"] == plan["promptChars"],
        bare_stdin,
    )
    arg_attempt = next((a for a in plan["attempts"] if a["stdinChars"] == 0), {})
    check(
        "multiline prompt is refused as a Windows argument",
        bool(plan["promptArgProblem"]) and bool((arg_attempt.get("argProblems") or ["", "", ""])[-1]),
        plan["promptArgProblem"],
    )
    # 새로 풀린 폴더(신뢰 목록에 없음)에서 headless 호출이 종료 코드 55 로 죽지 않게 — 모든 시도에 --skip-trust
    check(
        "every gemini attempt carries --skip-trust (untrusted-folder headless exit 55)",
        all(a["args"] and a["args"][0] == "--skip-trust" for a in plan["attempts"]),
        [a["args"] for a in plan["attempts"]],
    )
    check(
        "--skip-trust is cmd-safe on the fallback path too",
        all(a["argProblems"][0] == "" for a in plan["attempts"]),
        [a["argProblems"] for a in plan["attempts"]],
    )

    # npm 셔틀(.cmd) → 진입 JS 파일 → cmd.exe 없이 node 로 실행 (2026-12-01 수정의 핵심)
    entry = "C:\\Users\\user\\AppData\\Roaming\\npm\\node_modules\\@google\\gemini-cli\\bundle\\gemini.js"
    spawn = plan["winSpawn"]
    check("shim .cmd resolves to the gemini entry js", plan["shimEntry"] == entry, plan["shimEntry"])
    check(
        "windows spawn plan runs node + entry js directly (no cmd.exe)",
        spawn["kind"] == "node"
        and spawn["command"].endswith("node.exe")
        and spawn["usesCmdExe"] is False
        and spawn["args"][:4] == [entry, "--skip-trust", "-p", head],
        spawn,
    )
    spaced = plan["winSpawnWithSpaces"]
    check(
        "a shim under 'C:\\Program Files' keeps its entry path in one piece",
        spaced["kind"] == "node"
        and spaced["args"][0] == "C:\\Program Files\\nodejs\\node_modules\\@google\\gemini-cli\\bundle\\gemini.js",
        spaced,
    )
    fallback = plan["winSpawnFallback"]
    check(
        "only an unresolvable shim falls back to cmd.exe",
        fallback["kind"] == "cmd" and fallback["usesCmdExe"] is True and fallback["args"][:3] == ["/d", "/s", "/c"],
        fallback,
    )

    bin_path = "C:\\Users\\user\\AppData\\Roaming\\npm\\gemini.cmd"
    argv = argv_from_command_line(cmd_slash_c_strip(plan["winCmdLine"]))
    check(
        "cmd /s /c keeps bin + --skip-trust + -p + head as separate argv (fallback path)",
        argv == [bin_path, "--skip-trust", "-p", head],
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
WIN_PORT = 3483
GEMINI_HTTP_PORT = 3484
GEMINI_PORT = 8102


def windows_shim_test():
    """윈도우 실행 경로 그대로: `gemini.cmd` 셔틀 → 진입 JS 파일 → cmd.exe 없이 node.

    실제 윈도우가 없어도 `process.platform` 을 'win32' 로 바꿔 띄우면
    planWinSpawn → resolveShimEntry → spawn(node, [진입파일, ...]) 경로를 진짜로 지나간다.
    (2026-12-01 실제 윈도우 실패 hoshi-ping-20261201-1: gemini.cmd 종료 코드 1 + --help)
    """
    root = f"{OUT}/winshim"
    npm = f"{root}/npm"
    pkg = f"{npm}/node_modules/@google/gemini-cli"
    os.makedirs(f"{pkg}/bundle", exist_ok=True)
    argv_log = f"{root}/argv.log"
    if os.path.exists(argv_log):
        os.remove(argv_log)

    # 진짜 gemini 처럼 굴는 가짜 CLI: `-p` 에 값이 없으면 --help 를 찍고 종료 코드 1
    with open(f"{pkg}/bundle/gemini.js", "w", encoding="utf-8") as f:
        f.write(
            """import { appendFileSync } from 'node:fs';
const args = process.argv.slice(2);
const log = process.env.FAKE_ARGV_LOG || '';
if (args.includes('--version') || args.includes('-v')) { console.log('fake-gemini 9.9.9'); process.exit(0); }
if (log) appendFileSync(log, 'ARGV: ' + JSON.stringify(args) + '\\n');
// 신뢰하지 않는 폴더(새로 풀린 ZIP) + headless → 진짜 gemini 처럼 종료 코드 55
if (!args.includes('--skip-trust')) {
  console.log('Gemini CLI is not running in a trusted directory. To proceed, either use `--skip-trust`, set the `GEMINI_CLI_TRUST_WORKSPACE=true` environment variable, or trust this directory in interactive mode.');
  process.exit(55);
}
if (args.length && args[args.length - 1] === '-p') {
  console.log('Not enough arguments following: p');
  console.log('Usage: gemini [options] [command]');
  console.log('  --accept-raw-output-risk  Suppress the security warning');
  console.log('  -p, --prompt  Run in non-interactive (headless) mode');
  process.exit(1);
}
let input = '';
process.stdin.setEncoding('utf8');
for await (const chunk of process.stdin) input += chunk;
if (log) appendFileSync(log, 'STDIN_CHARS: ' + input.length + '\\n');
console.log(JSON.stringify({ checked: ['日', '本'], findings: [] }));
"""
        )
    with open(f"{pkg}/package.json", "w", encoding="utf-8") as f:
        f.write('{"name":"@google/gemini-cli","type":"module","version":"9.9.9"}\n')
    # npm 7+ 가 만드는 셔틀 그대로
    with open(f"{npm}/gemini.cmd", "w", encoding="utf-8") as f:
        f.write(
            "@ECHO off\r\n"
            "GOTO start\r\n"
            ":find_dp0\r\n"
            "SET dp0=%~dp0\r\n"
            "EXIT /b\r\n"
            ":start\r\n"
            "SETLOCAL\r\n"
            "CALL :find_dp0\r\n"
            "\r\n"
            'IF EXIST "%dp0%\\node.exe" (\r\n'
            '  SET "_prog=%dp0%\\node.exe"\r\n'
            ") ELSE (\r\n"
            '  SET "_prog=node"\r\n'
            "  SET PATHEXT=%PATHEXT:;.JS;=;%\r\n"
            ")\r\n"
            "\r\n"
            'endLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "%_prog%"  "%dp0%\\node_modules\\@google\\gemini-cli\\bundle\\gemini.js" %*\r\n'
        )

    env = os.environ.copy()
    env["PATH"] = NODE + ":" + env.get("PATH", "")
    for key in ("GITHUB_TOKEN", "GH_TOKEN", "OPENAI_API_KEY", "KANJI_MOCK_AGENTS", "KANJI_LEVELS"):
        env.pop(key, None)
    env["GEMINI_CMD"] = f"{npm}/gemini.cmd"
    env["FAKE_ARGV_LOG"] = argv_log
    env["SYNC_REPO_ROOT"] = root
    env["SYNC_INTERVAL_MS"] = "600000"
    env["PORT"] = str(WIN_PORT)
    proc = subprocess.Popen(
        [
            NODE,
            "--input-type=module",
            "-e",
            "Object.defineProperty(process,'platform',{value:'win32'}); await import('./server.mjs');",
        ],
        cwd=BRIDGE,
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )

    def http_json(path, body=None):
        req = urllib.request.Request(
            f"http://127.0.0.1:{WIN_PORT}{path}",
            data=json.dumps(body).encode() if body is not None else None,
            headers={"Content-Type": "application/json"},
            method="POST" if body is not None else "GET",
        )
        with urllib.request.urlopen(req, timeout=10) as r:
            return json.loads(r.read().decode())

    def wait_task(body):
        created = http_json("/api/task", body)
        task_id = created.get("id")
        detail = {}
        deadline = time.time() + 180
        while task_id and time.time() < deadline:
            detail = http_json(f"/api/task/{task_id}")
            if detail.get("status") in ("done", "error"):
                break
            time.sleep(0.5)
        return detail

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
        if not check("win32 bridge starts with a .cmd shim", ready, "" if ready else "health check failed"):
            return
        health = http_json("/api/health")
        gem = (health.get("clis") or {}).get("gemini") or {}
        check("win32: gemini detected through the .cmd shim", bool(gem.get("installed")), gem)
        check("win32: --version runs through the resolved entry js", "fake-gemini 9.9.9" in str(gem.get("version")), gem.get("version"))

        # 일반(사무실) 작업 — hoshi-ping-20261201-1 이 `-p` 값 없이 죽던 바로 그 경로
        office = wait_task({"prompt": "제미나이 한 줄 인사만 해줘", "activeAgents": ["gemini"]})
        check("win32: office gemini task finishes", office.get("status") == "done", office.get("status"))
        office_body = ((office.get("deliverable") or {}).get("body") or "")
        check(
            "win32: office gemini produced real output (no sample fallback)",
            "dry-run 샘플" not in office_body and "샘플 응답" not in office_body,
            office_body[:200],
        )

        # 한자 교차검수 — 20KB 지시문이 stdin 으로
        kanji = wait_task({"prompt": "빛나는 일본어 교차검수 N5 배치 120자씩", "mode": "kanji-crosscheck", "activeAgents": ["gemini"]})
        check("win32: kanji task finishes through the shim path", kanji.get("status") == "done", kanji.get("status"))
        kanji_body = ((kanji.get("deliverable") or {}).get("body") or "")
        check("win32: kanji report has 검수 범위", "## 검수 범위" in kanji_body, kanji_body[:200])
        check("win32: kanji report covers N5 only", "N5만" in kanji_body, kanji_body[:400])

        lines = []
        if os.path.exists(argv_log):
            with open(argv_log, encoding="utf-8") as f:
                lines = [line.rstrip("\n") for line in f]
        argv_lines = [line for line in lines if line.startswith("ARGV:")]
        stdin_sizes = [int(line.split(":")[1]) for line in lines if line.startswith("STDIN_CHARS:")]
        head = plan_head()
        check("win32: the resolved entry js actually ran", bool(argv_lines), lines[:4])
        check("win32: never a bare -p", not [line for line in argv_lines if line.strip() == 'ARGV: ["-p"]'], argv_lines[:4])
        check(
            "win32: every call is --skip-trust -p + the short head",
            bool(argv_lines) and all(json.loads(line[len("ARGV: ") :]) == ["--skip-trust", "-p", head] for line in argv_lines),
            argv_lines[:3],
        )
        check(
            "win32: no headless call is left without --skip-trust",
            bool(argv_lines) and all("--skip-trust" in json.loads(line[len("ARGV: ") :]) for line in argv_lines),
            argv_lines[:3],
        )
        check("win32: the batch prompt arrived on stdin", any(n > 500 for n in stdin_sizes), stdin_sizes)
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=6)
        except Exception:
            proc.kill()


def plan_head():
    proc = run_node(["server.mjs", "--cli-plan-selftest"])
    for line in proc.stdout.splitlines():
        if line.startswith("KANJI_CLI_PLAN_RESULT "):
            return json.loads(line[len("KANJI_CLI_PLAN_RESULT ") :])["geminiHead"]
    return ""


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
case " $* " in *" --skip-trust "*) ;; *) echo "Gemini CLI is not running in a trusted directory. To proceed, either use --skip-trust."; exit 55;; esac
f=$(mktemp "$LOG/stdin.XXXXXX")
cat > "$f"
printf '%s\\n' '{{"checked":["日","本"],"findings":[]}}'
"""
    with open(shim, "w", encoding="utf-8") as f:
        f.write(shim_body)
    os.chmod(shim, 0o755)

    env = os.environ.copy()
    env["PATH"] = NODE + ":" + env.get("PATH", "")
    for key in (
        "GITHUB_TOKEN",
        "GH_TOKEN",
        "OPENAI_API_KEY",
        "KANJI_MOCK_AGENTS",
        "GEMINI_CMD",
        "KANJI_LEVELS",
        "GEMINI_API_KEY",
        "GOOGLE_API_KEY",
        "GEMINI_MODEL",
        "GEMINI_API_BASE",
        "GEMINI_VERTEX_BASE",
    ):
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
            head_line.startswith("ARGV: [--skip-trust] [-p] [Follow the instructions") and "지시" not in head_line and "한자" not in head_line,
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

        # ── 일반(사무실) 작업도 `-p` 에 값이 붙어야 한다 ──
        #   hoshi-ping-20261201-1 이 바로 여기서 죽었다: bare `-p` → gemini yargs 가 --help 찍고 종료 코드 1
        before = len(calls)
        office = http_json("/api/task", {"prompt": "제미나이 한 줄 인사만 해줘", "activeAgents": ["gemini"]})
        office_id = office.get("id")
        office_detail = {}
        deadline = time.time() + 120
        while office_id and time.time() < deadline:
            office_detail = http_json(f"/api/task/{office_id}")
            if office_detail.get("status") in ("done", "error"):
                break
            time.sleep(0.5)
        check("office gemini task finishes", office_detail.get("status") == "done", office_detail.get("status"))
        argv_lines = []
        if os.path.exists(f"{shim_dir}/argv.log"):
            with open(f"{shim_dir}/argv.log", encoding="utf-8") as f:
                argv_lines = [line.rstrip("\n") for line in f if line.startswith("ARGV:")]
        office_calls = [line for line in argv_lines if "--version" not in line][before:]
        check("office gemini call happened", bool(office_calls), argv_lines[-3:])
        bare = [line for line in office_calls if line.strip() == "ARGV: [-p]"]
        check("no bare -p is ever sent to gemini", not bare, bare)
        check(
            "every gemini call carries --skip-trust",
            bool(calls) and all("--skip-trust" in line for line in calls),
            calls[-3:],
        )
        check(
            "office gemini call carries a short -p instruction",
            bool(office_calls) and office_calls[-1].startswith("ARGV: [--skip-trust] [-p] [Follow the instructions"),
            office_calls[-1] if office_calls else "",
        )
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=6)
        except Exception:
            proc.kill()


def gemini_candidates(chars, findings):
    """Gemini generateContent 응답 모양 그대로 (candidates → content.parts.text)."""
    payload = {"checked": chars, "findings": findings}
    return {
        "candidates": [
            {
                "content": {"parts": [{"text": json.dumps(payload, ensure_ascii=False)}]},
                "finishReason": "STOP",
            }
        ]
    }


GEMINI_FINDINGS = [
    {
        "c": "日",
        "field": "reading",
        "where": "음독",
        "problem": "(모의 응답) 음독 표기를 확인해야 합니다",
        "fix": "ニチ",
        "confidence": "mid",
    }
]


class MockGemini:
    """Gemini REST 엔드포인트 흉내 — 어떤 경로·헤더·본문으로 불렀는지 그대로 기록한다."""

    def __init__(self, port, responder):
        self.port = port
        self.responder = responder
        self.requests = []
        self.httpd = None
        outer = self

        class Handler(BaseHTTPRequestHandler):
            def do_POST(self):  # noqa: N802
                length = int(self.headers.get("Content-Length") or 0)
                raw = self.rfile.read(length).decode("utf-8", "replace")
                try:
                    body = json.loads(raw or "{}")
                except json.JSONDecodeError:
                    body = {"_raw": raw}
                outer.requests.append(
                    {
                        "path": self.path,
                        "headers": {k.lower(): v for k, v in self.headers.items()},
                        "body": body,
                        "t": time.time(),
                    }
                )
                status, payload = outer.responder(self.path, body)
                data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
                self.send_response(status)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)

            def log_message(self, fmt, *args):  # noqa: A003
                pass

        self.handler = Handler

    def start(self):
        self.httpd = ThreadingHTTPServer(("127.0.0.1", self.port), self.handler)
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        return self

    def stop(self):
        if self.httpd:
            self.httpd.shutdown()
            self.httpd.server_close()
            self.httpd = None


def start_live_bridge(port, env_extra, cwd=BRIDGE):
    """--dry 없이 띄우는 브릿지 — 실제 호출 경로(GEMINI_API_KEY → REST)를 지나간다."""
    env = os.environ.copy()
    env["PATH"] = NODE + ":" + env.get("PATH", "")
    for key in (
        "GITHUB_TOKEN",
        "GH_TOKEN",
        "OPENAI_API_KEY",
        "GEMINI_API_KEY",
        "GOOGLE_API_KEY",
        "GEMINI_MODEL",
        "GEMINI_API_BASE",
        "GEMINI_VERTEX_BASE",
        "GEMINI_RETRY_ATTEMPTS",
        "GEMINI_RETRY_MAX_MS",
        "GEMINI_MIN_INTERVAL_MS",
        "KANJI_MOCK_AGENTS",
        "GEMINI_CMD",
    ):
        env.pop(key, None)
    env["SYNC_REPO_ROOT"] = f"{OUT}/gemini-api-repo"
    env["SYNC_INTERVAL_MS"] = "600000"
    env.update(env_extra)
    os.makedirs(env["SYNC_REPO_ROOT"], exist_ok=True)
    proc = subprocess.Popen(
        [NODE, "server.mjs", "--port", str(port)],
        cwd=cwd,
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )
    logs = []

    def reader():
        for line in proc.stdout:  # type: ignore[union-attr]
            logs.append(line)

    th = threading.Thread(target=reader, daemon=True)
    th.start()
    proc._log_thread = th  # type: ignore[attr-defined]
    return proc, logs


def stop_bridge(proc):
    proc.terminate()
    try:
        proc.wait(timeout=8)
    except Exception:
        proc.kill()
    # stdout 이 닫힌 뒤 리더 스레드가 마지막 줄까지 담을 때까지 기다린다
    th = getattr(proc, "_log_thread", None)
    if th:
        th.join(timeout=3)


def http_json_port(port, path, body=None, timeout=15):
    req = urllib.request.Request(
        f"http://127.0.0.1:{port}{path}",
        data=json.dumps(body).encode() if body is not None else None,
        headers={"Content-Type": "application/json"},
        method="POST" if body is not None else "GET",
    )
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode())


def wait_health(port, timeout=40):
    start = time.time()
    while time.time() < start + timeout:
        try:
            if http_json_port(port, "/api/health").get("ok"):
                return True
        except Exception:
            time.sleep(0.4)
    return False


def wait_task_port(port, task_id, timeout=180):
    detail = {}
    start = time.time()
    while task_id and time.time() < start + timeout:
        detail = http_json_port(port, f"/api/task/{task_id}")
        if detail.get("status") in ("done", "error"):
            break
        time.sleep(0.7)
    return detail


def gemini_case(responder, env_extra, task_body, timeout=180):
    """모의 Gemini 서버 + 실호출 브릿지를 한 쌍 띄워 태스크를 끝까지 돌린다."""
    mock = MockGemini(GEMINI_PORT, responder).start()
    proc = None
    try:
        proc, logs = start_live_bridge(GEMINI_HTTP_PORT, env_extra)
        if not wait_health(GEMINI_HTTP_PORT):
            return {"logs": logs, "health": {}, "detail": {}, "requests": list(mock.requests)}
        health = http_json_port(GEMINI_HTTP_PORT, "/api/health")
        created = http_json_port(GEMINI_HTTP_PORT, "/api/task", task_body)
        detail = wait_task_port(GEMINI_HTTP_PORT, created.get("id"), timeout)
        return {"logs": logs, "health": health, "detail": detail, "requests": list(mock.requests)}
    finally:
        if proc:
            stop_bridge(proc)
        mock.stop()


def gemini_api_test():
    """GEMINI_API_KEY 가 있으면 gemini CLI 를 부르지 않고 Gemini REST API 를 직접 부른다."""

    def studio_ok(path, body):
        return 200, gemini_candidates(["日", "本"], GEMINI_FINDINGS)

    kanji_task = {
        "prompt": "빛나는 일본어 교차검수 N5 배치 120자씩",
        "mode": "kanji-crosscheck",
        "activeAgents": ["gemini"],
    }
    base_env = {
        "GEMINI_API_BASE": f"http://127.0.0.1:{GEMINI_PORT}",
        "GEMINI_VERTEX_BASE": f"http://127.0.0.1:{GEMINI_PORT}",
        # CLI 가 있으면 안 되는 경로 — API 로만 끝나야 한다
        "GEMINI_CMD": f"{OUT}/gemini-api-shim/gemini-not-installed",
        # 호출 간격은 따로 재는 시험에서만 켠다 (나머지 시험은 빠르게)
        "GEMINI_MIN_INTERVAL_MS": "0",
    }

    # ── 1. GEMINI_API_KEY → fetch 직접 호출 (CLI 없음) ──
    run1 = gemini_case(studio_ok, {**base_env, "GEMINI_API_KEY": "AIzaFAKE-test-key-1234"}, kanji_task)
    gem = (run1["health"].get("clis") or {}).get("gemini") or {}
    check(
        "health reports Gemini API (gemini-3.8-flash)",
        gem.get("mode") == "api" and gem.get("detail") == "Gemini API (gemini-3.8-flash)",
        gem,
    )
    check("health marks gemini ready without the CLI", gem.get("installed") is True, gem)
    check(
        "kanji task over Gemini API finishes",
        (run1["detail"] or {}).get("status") == "done",
        (run1["detail"] or {}).get("status") or "".join(run1["logs"])[-400:],
    )
    reqs = run1["requests"]
    check("exactly one Gemini REST call for one batch", len(reqs) == 1, [r["path"] for r in reqs])
    r0 = reqs[0] if reqs else {"path": "", "headers": {}, "body": {}}
    check("AI Studio generateContent endpoint is used", r0["path"] == "/v1beta/models/gemini-3.8-flash:generateContent", r0["path"])
    check("key travels in the x-goog-api-key header", r0["headers"].get("x-goog-api-key") == "AIzaFAKE-test-key-1234", r0["headers"].get("x-goog-api-key"))
    gc = r0["body"].get("generationConfig") or {}
    check("jsonMode sets responseMimeType=application/json", gc.get("responseMimeType") == "application/json", gc)
    check("kanji call keeps temperature 0.1", gc.get("temperature") == 0.1, gc.get("temperature"))
    prompt_text = (((r0["body"].get("contents") or [{}])[0].get("parts") or [{}])[0].get("text") or "")
    check("batch prompt goes in the request body (no argv limit)", "한자" in prompt_text and len(prompt_text) > 500, f"{len(prompt_text)}자")
    check(
        "system instruction tells the model to answer JSON only",
        "JSON" in json.dumps(r0["body"].get("systemInstruction") or {}, ensure_ascii=False),
        r0["body"].get("systemInstruction"),
    )
    md = (((run1["detail"] or {}).get("deliverable") or {}).get("body")) or ""
    check("report is built from the API JSON answer", "## 검수 범위" in md and "日" in md, md[:200])
    check("bridge log shows the API answer", "Gemini API (gemini-3.8-flash) 응답" in "".join(run1["logs"]), "".join(run1["logs"])[-300:])

    # ── 2. `AQ.` Vertex Express 키: AI Studio 403 → Vertex 재시도 ──
    def aq_responder(path, body):
        if path.startswith("/v1beta/models/"):
            return 403, {
                "error": {
                    "code": 403,
                    "status": "PERMISSION_DENIED",
                    "message": "Requests to this API are blocked.",
                    "details": [{"reason": "API_KEY_SERVICE_BLOCKED"}],
                }
            }
        return 200, gemini_candidates(["日"], GEMINI_FINDINGS)

    run2 = gemini_case(
        aq_responder,
        {**base_env, "GEMINI_API_KEY": "AQ.fake-vertex-express-key", "GEMINI_MODEL": "gemini-2.5-pro"},
        kanji_task,
    )
    reqs2 = run2["requests"]
    check(
        "AQ. key: AI Studio endpoint is tried first",
        bool(reqs2) and reqs2[0]["path"] == "/v1beta/models/gemini-2.5-pro:generateContent",
        [r["path"] for r in reqs2],
    )
    check(
        "AQ. key: falls back to the Vertex endpoint",
        len(reqs2) > 1 and reqs2[1]["path"] == "/v1/publishers/google/models/gemini-2.5-pro:generateContent",
        [r["path"] for r in reqs2],
    )
    contents2 = (reqs2[1]["body"].get("contents") if len(reqs2) > 1 else []) or []
    check(
        "Vertex fallback adds role: user to contents",
        bool(contents2) and contents2[0].get("role") == "user",
        {"role": contents2[0].get("role")} if contents2 else contents2,
    )
    check("GEMINI_MODEL override reaches the URL", all("gemini-2.5-pro" in r["path"] for r in reqs2), [r["path"] for r in reqs2])
    check("AQ. key: task finishes through Vertex", (run2["detail"] or {}).get("status") == "done", (run2["detail"] or {}).get("status") or "".join(run2["logs"])[-400:])
    check("bridge log says the Vertex path answered", "Vertex 경로로 응답" in "".join(run2["logs"]), "".join(run2["logs"])[-300:])

    # ── 3. 둘 다 거절 → 정확한 본문을 남긴다 · GOOGLE_API_KEY 별칭 ──
    def blocked_responder(path, body):
        if path.startswith("/v1beta/models/"):
            return 403, {
                "error": {"code": 403, "status": "PERMISSION_DENIED", "reason": "API_KEY_SERVICE_BLOCKED", "message": "studio-blocked"}
            }
        return 403, {
            "error": {"code": 403, "status": "UNAUTHENTICATED", "reason": "ACCESS_TOKEN_TYPE_UNSUPPORTED", "message": "vertex-blocked"}
        }

    run3 = gemini_case(
        blocked_responder,
        {**base_env, "GOOGLE_API_KEY": "AQ.fake-blocked-key"},
        {"prompt": "제미나이 연결 상태만 확인", "activeAgents": ["gemini"]},
    )
    gem3 = (run3["health"].get("clis") or {}).get("gemini") or {}
    check("GOOGLE_API_KEY alias turns the API path on", gem3.get("mode") == "api", gem3)
    check("both Gemini endpoints were tried", len(run3["requests"]) == 2, [r["path"] for r in run3["requests"]])
    joined3 = "".join(run3["logs"])
    check(
        "failure names AI Studio and its body",
        "Gemini API 실패 — AI Studio(" in joined3 and "studio-blocked" in joined3,
        joined3[-600:],
    )
    check(
        "failure names Vertex and its body",
        "vertex-blocked" in joined3 and "/v1/publishers/google/models" in joined3,
        joined3[-600:],
    )

    # ── 4. 모델이 내려간 경우(404 NOT_FOUND) → 다음 후보 모델로 자동 재시도 ──
    #   윈도우 터미널 실제 오류: models/gemini-2.5-flash is no longer available to new users
    def retired_model(path, body):
        if "/gemini-3.8-flash" in path:
            return 404, {
                "error": {
                    "code": 404,
                    "status": "NOT_FOUND",
                    "message": "This model models/gemini-3.8-flash is no longer available to new users.",
                }
            }
        return 200, gemini_candidates(["日"], GEMINI_FINDINGS)

    plain_task = {"prompt": "제미나이로 한 줄 요약만 해줘", "activeAgents": ["gemini"]}
    run4 = gemini_case(retired_model, {**base_env, "GEMINI_API_KEY": "AIzaFAKE-retired-key"}, plain_task)
    reqs4 = run4["requests"]
    check(
        "404 NOT_FOUND: default model (gemini-3.8-flash) is tried first",
        bool(reqs4) and reqs4[0]["path"] == "/v1beta/models/gemini-3.8-flash:generateContent",
        [r["path"] for r in reqs4],
    )
    check(
        "404 NOT_FOUND: the next model (gemini-3-flash) is tried automatically",
        len(reqs4) > 1 and reqs4[1]["path"] == "/v1beta/models/gemini-3-flash:generateContent",
        [r["path"] for r in reqs4],
    )
    check(
        "404 NOT_FOUND: task finishes on the fallback model",
        (run4["detail"] or {}).get("status") == "done",
        (run4["detail"] or {}).get("status") or "".join(run4["logs"])[-400:],
    )
    check("bridge log says it moved to the next model", "gemini-3-flash 로 다시 시도" in "".join(run4["logs"]), "".join(run4["logs"])[-400:])

    # ── 5. GEMINI_MODEL 을 직접 지정했으면 404 라도 다른 모델로 바꾸지 않는다 ──
    def all_missing(path, body):
        return 404, {"error": {"code": 404, "status": "NOT_FOUND", "message": "model not found"}}

    run5 = gemini_case(
        all_missing,
        {**base_env, "GEMINI_API_KEY": "AIzaFAKE-retired-key", "GEMINI_MODEL": "gemini-2.5-pro"},
        plain_task,
    )
    reqs5 = run5["requests"]
    check(
        "explicit GEMINI_MODEL: only that model is called",
        bool(reqs5) and all("gemini-2.5-pro" in r["path"] for r in reqs5),
        [r["path"] for r in reqs5],
    )
    check("explicit GEMINI_MODEL: no silent switch to another model", "다시 시도" not in "".join(run5["logs"]), "".join(run5["logs"])[-400:])


def gemini_retry_test():
    """429·503 을 만나도 기다렸다 다시 부르고, 기다려도 안 되면 다음 모델로 넘어간다.

    재현한 실제 오류 (2026-12-01 윈도우 PC 터미널 · 새벽 로그 tmx3m7poha449):
      429 Quota exceeded for metric: …generate_content_free_tier_requests
      503 서버 과부하
      → 배치 3개가 연속 실패해 제미나이만 통째로 중단됐다 (기다렸다 다시 부르는 길이 없었다).
    """
    base = {
        "GEMINI_API_BASE": f"http://127.0.0.1:{GEMINI_PORT}",
        "GEMINI_VERTEX_BASE": f"http://127.0.0.1:{GEMINI_PORT}",
        "GEMINI_API_KEY": "AIzaFAKE-retry-key",
        "GEMINI_CMD": f"{OUT}/gemini-api-shim/gemini-not-installed",
        "GEMINI_MIN_INTERVAL_MS": "0",
    }
    kanji_task = {
        "prompt": "빛나는 일본어 교차검수 N5 배치 120자씩",
        "mode": "kanji-crosscheck",
        "activeAgents": ["gemini"],
    }
    two_batch_task = {
        "prompt": "빛나는 일본어 교차검수 N5 배치 60자씩",
        "mode": "kanji-crosscheck",
        "activeAgents": ["gemini"],
    }

    def quota_429(delay="1s", message="Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_requests, limit: 10, model: gemini-3.8-flash"):
        return 429, {
            "error": {
                "code": 429,
                "status": "RESOURCE_EXHAUSTED",
                "message": message,
                "details": [{"@type": "type.googleapis.com/google.rpc.RetryInfo", "retryDelay": delay}],
            }
        }

    def gap(reqs, i=1):
        return round(reqs[i]["t"] - reqs[i - 1]["t"], 2) if len(reqs) > i else -1

    def model_of(req):
        return req["path"].split("/models/")[1].split(":")[0] if "/models/" in req["path"] else req["path"]

    # ── 6. 429 + retryDelay "1s" → 실제로 1초 기다렸다 같은 모델로 다시 부른다 ──
    state6 = {"n": 0}

    def busy_then_ok(path, body):
        state6["n"] += 1
        if state6["n"] == 1:
            return quota_429("1s")
        return 200, gemini_candidates(["日"], GEMINI_FINDINGS)

    run6 = gemini_case(busy_then_ok, base, kanji_task)
    reqs6 = run6["requests"]
    logs6 = "".join(run6["logs"])
    check(
        "429: the same model is called again after the told delay",
        len(reqs6) == 2 and model_of(reqs6[0]) == model_of(reqs6[1]) == "gemini-3.8-flash",
        [r["path"] for r in reqs6],
    )
    check("429: it really waits for retryDelay (1s), not 0s", gap(reqs6) >= 0.9, gap(reqs6))
    check("429: task finishes after the retry", (run6["detail"] or {}).get("status") == "done", (run6["detail"] or {}).get("status") or logs6[-400:])
    check("429: bridge log says how long it waited", "1.0초 기다렸다 다시 시도" in logs6, logs6[-400:])

    # ── 7. 일일/모델 할당량(300초 대기 요구) → 기다리지 않고 다음 모델로 ──
    def daily_quota(path, body):
        if "/gemini-3.8-flash" in path:
            return quota_429("300s", "Quota exceeded: GenerateRequestsPerDay per model limit: 250 per day")
        return 200, gemini_candidates(["日"], GEMINI_FINDINGS)

    run7 = gemini_case(daily_quota, base, kanji_task)
    reqs7 = run7["requests"]
    logs7 = "".join(run7["logs"])
    check(
        "429 daily quota: the next model is tried without a long wait",
        len(reqs7) == 2 and model_of(reqs7[0]) == "gemini-3.8-flash" and model_of(reqs7[1]) == "gemini-3-flash",
        [r["path"] for r in reqs7],
    )
    check("429 daily quota: it does not sit and wait", 0 <= gap(reqs7) < 1.0, gap(reqs7))
    check("429 daily quota: task finishes on the next model", (run7["detail"] or {}).get("status") == "done", (run7["detail"] or {}).get("status") or logs7[-400:])
    check("429 daily quota: bridge log says the model was swapped", "429·503 재시도·모델 순환" in logs7 and "gemini-3-flash 로 다시 시도" in logs7, logs7[-400:])

    # ── 8. 503(과부하) → 지수 백오프로 같은 모델을 다시 부른다 ──
    state8 = {"n": 0}

    def overloaded_then_ok(path, body):
        state8["n"] += 1
        if state8["n"] == 1:
            return 503, {"error": {"code": 503, "status": "UNAVAILABLE", "message": "The model is overloaded. Please try again later."}}
        return 200, gemini_candidates(["日"], GEMINI_FINDINGS)

    run8 = gemini_case(overloaded_then_ok, base, kanji_task)
    reqs8 = run8["requests"]
    logs8 = "".join(run8["logs"])
    check(
        "503: the same model is retried",
        len(reqs8) == 2 and model_of(reqs8[0]) == model_of(reqs8[1]) == "gemini-3.8-flash",
        [r["path"] for r in reqs8],
    )
    check("503: it backs off before retrying", gap(reqs8) >= 1.9, gap(reqs8))
    check("503: task finishes after the retry", (run8["detail"] or {}).get("status") == "done", (run8["detail"] or {}).get("status") or logs8[-400:])
    check("503: bridge log says it backed off", "지수 백오프" in logs8, logs8[-400:])

    # ── 9. 모든 후보가 막히면 5개 모델을 차례로 부르고 멈춘다 (끝없이 매달리지 않는다) ──
    def all_blocked(path, body):
        return quota_429("300s", "Quota exceeded: GenerateRequestsPerDay per model limit: 250 per day")

    run9 = gemini_case(all_blocked, base, kanji_task, timeout=240)
    reqs9 = run9["requests"]
    models9 = [model_of(r) for r in reqs9]
    logs9 = "".join(run9["logs"])
    check(
        "all models blocked: every fallback candidate is tried in order",
        models9[:5] == ["gemini-3.8-flash", "gemini-3-flash", "gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash"],
        models9,
    )
    check(
        "all models blocked: no retry loop on quota (one call per candidate)",
        set(models9) <= {"gemini-3.8-flash", "gemini-3-flash", "gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash"}
        and len(reqs9) <= 15,
        models9,
    )
    check("all models blocked: the task still ends with a report", (run9["detail"] or {}).get("status") == "done", (run9["detail"] or {}).get("status") or logs9[-400:])
    md9 = (((run9["detail"] or {}).get("deliverable") or {}).get("body")) or ""
    check("all models blocked: report says the kanji got no answer", "응답을 받지 못한" in md9, md9[-400:])

    # ── 10. 배치 호출 사이 최소 간격 (무료 티어 RPM 보호) ──
    def always_ok(path, body):
        return 200, gemini_candidates(["日"], GEMINI_FINDINGS)

    run10 = gemini_case(always_ok, {**base, "GEMINI_MIN_INTERVAL_MS": "1200"}, two_batch_task)
    reqs10 = run10["requests"]
    check("pacing: two batches make two calls", len(reqs10) == 2, [r["path"] for r in reqs10])
    check("pacing: calls are spaced by GEMINI_MIN_INTERVAL_MS", gap(reqs10) >= 1.1, gap(reqs10))

    # ── 11. 한 배치가 429 로 막혀도 제미나이는 멈추지 않는다 (연속 실패 허용치) ──
    state11 = {"n": 0}

    def first_batch_blocked(path, body):
        state11["n"] += 1
        if state11["n"] <= 5:  # 첫 배치를 모델 후보 5개가 모두 막힘
            return quota_429("300s", "Quota exceeded: GenerateRequestsPerDay per model limit: 250 per day")
        return 200, gemini_candidates(["日"], GEMINI_FINDINGS)

    small_batch_task = {
        "prompt": "빛나는 일본어 교차검수 N5 배치 10자씩",
        "mode": "kanji-crosscheck",
        "activeAgents": ["gemini"],
    }
    run11 = gemini_case(first_batch_blocked, {**base, "GEMINI_RETRY_ATTEMPTS": "1"}, small_batch_task, timeout=240)
    logs11 = "".join(run11["logs"])
    check("one blocked batch does not stop gemini", "중단합니다" not in logs11, logs11[-500:])
    check(
        "gemini keeps reviewing the next batches",
        (run11["detail"] or {}).get("status") == "done" and "제미나이 검수 마침" in logs11 and "배치 10/11" in logs11,
        logs11[-500:],
    )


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

    # ── 6b. 윈도우 경로: .cmd 셔틀 → 진입 js → cmd.exe 없이 node (platform=win32 시뮬레이션) ──
    windows_shim_test()

    # ── 6c. GEMINI_API_KEY → gemini CLI 없이 REST API 직접 호출 (모의 Gemini 서버) ──
    gemini_api_test()

    # ── 6d. 429·503 자동 대기 · 모델 순환 · 호출 간격 (모의 Gemini 서버) ──
    gemini_retry_test()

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

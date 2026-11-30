"""빛나는 일본어 한자·예문 교차검수 파이프라인 검증.

브릿지의 `--kanji-selftest`(가짜 모델)로 데이터 로딩 → 레벨별 배치 → 두 모델 응답 파싱 →
합의/단독 병합 → 보고서 생성까지 전 경로를 확인한다. 실제 CLI/API는 부르지 않는다.

확인 항목
1) kanji_site/data 전수: N5 103 · N4 181 · N3 369 · N2 370 · N1 1,113 = 2,136자
2) 기본 배치(50자)로 46개 배치, 두 모델이 2,136자 전부 응답
3) 보고서 필수 섹션(검수 범위 / 두 모델 합의 / 한 모델만 / 레벨별 집계 / 규칙 기반 / 검수하지 못한 부분)
4) 레벨 필터(N5 N4)와 배치 크기 지시(배치 25자씩)가 실제로 반영
5) 실패 배치가 생기면 '검수하지 못한 부분'에 남고, 커버리지 수치가 줄어듦
6) 예문·읽기 데이터가 프롬프트에 실제로 들어가는지(한자·가나·한글 혼용 라인)

결과: scripts/kanji-test-results.json
"""

import json
import os
import re
import subprocess
import sys
import time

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


def main():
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

    # ── 6. 우체통(GitHub) 지시 → 한자 교차검수 → outbox 업로드 ──
    outbox_test()
    return finish()


def outbox_test():
    """sync_mock_test 의 토큰 모형 서버를 빌려 실제 업로드 경로까지 확인한다."""
    sys.path.insert(0, f"{ROOT}/scripts")
    import sync_mock_test as smt  # noqa: E402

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

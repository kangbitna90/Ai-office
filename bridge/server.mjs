#!/usr/bin/env node
/**
 * 빛나님 AI 사무실 — 로컬 브릿지 (Windows / macOS / Linux)
 *
 * 실행:  node server.mjs            (기본 http://localhost:3456)
 *        node server.mjs --dry      (CLI 없이 동작 확인)
 *
 * 하는 일
 *  1) 사무실 웹앱(dist)을 같은 주소에서 서빙 (없으면 안내 페이지)
 *  2) POST /api/task 로 받은 지시를 Claude Code · Gemini CLI · OpenAI 로 실행
 *  3) tasks/inbox.json 에 적어둔 지시도 감시해서 실행
 *  4) 결과를 out/<id>.md, tasks/outbox/<id>.json 으로 저장
 *
 * 외부 패키지 없이 Node 18+ 만으로 동작합니다.
 */
import http from 'node:http';
import { spawn, execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { promises as fs, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VERSION = '1.1.0';
const argPort = (() => {
  const i = process.argv.indexOf('--port');
  return i >= 0 ? Number(process.argv[i + 1]) : NaN;
})();
const PORT = Number(process.env.PORT || argPort || 3456);
const HOST = process.env.HOST || '127.0.0.1';
const DRY = process.argv.includes('--dry');
const OFFICE_DIR = process.env.OFFICE_DIR || path.join(__dirname, '..', 'dist');
const OUT_DIR = path.join(__dirname, 'out');
const TASKS_DIR = path.join(__dirname, 'tasks');
const INBOX = path.join(TASKS_DIR, 'inbox.json');
const OUTBOX = path.join(TASKS_DIR, 'outbox');
const STATE_FILE = path.join(TASKS_DIR, '.state.json');
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';
const CLI_TIMEOUT = Number(process.env.CLI_TIMEOUT_MS || 240000);

const STAGES = ['gemini', 'gpt', 'claude'];
const AGENT_LABEL = { gemini: '제미나이', gpt: '챗지피티', claude: '클로드' };
const KANJI_SITE = 'https://kangbitna90.github.io/kanji-warrior-game/kanji_site/';
const KANJI_MODE = 'kanji-crosscheck';

const tasks = new Map();
const wsClients = new Set();
const state = { processed: [] };

/* ───────────── helpers ───────────── */

const nowIso = () => new Date().toISOString();

function log(task, agent, text) {
  if (!task) {
    console.log(`[${agent}] ${text}`);
    return;
  }
  task.logs.push({ ts: Date.now(), agent, text });
  if (task.logs.length > 400) task.logs.shift();
  task.updatedAt = Date.now();
  broadcast({ type: 'task', task: publicTask(task) });
  console.log(`[${task.id}/${agent}] ${text}`);
}

function publicTask(t) {
  return {
    id: t.id,
    status: t.status,
    prompt: t.prompt,
    title: t.title,
    logs: t.logs,
    deliverable: t.deliverable || null,
    skipped: t.skippedAgents || [],
    mode: t.mode || null,
    error: t.error || null,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}

function withTimeout(promise, ms, label) {
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} 시간 초과 (${Math.round(ms / 1000)}초)`)), ms);
    }),
  ]);
}

function quoteWin(s) {
  return `"${String(s).replace(/"/g, '""')}"`;
}

/** Claude usage / rate-limit errors must not fail the whole office task. */
function isRateLimitError(message) {
  const s = String(message || '').toLowerCase();
  if (!s) return false;
  if (/시간\s*초과|timed?\s*out|timeout/.test(s)) return false;
  return /rate[\s_-]?limit|usage[\s_-]?limit|quota|too many requests|limit reached|exceeded|한도|사용량|429/.test(s);
}

function canonicalAgent(raw) {
  const key = String(raw || '').trim().toLowerCase();
  if (!key) return null;
  if (['claude', 'claude-code', 'anthropic', '클로드'].includes(key)) return 'claude';
  if (['gemini', 'gemini-cli', 'google', '제미나이'].includes(key)) return 'gemini';
  if (['gpt', 'openai', 'chatgpt', '챗지피티'].includes(key)) return 'gpt';
  return null;
}

function normalizeMode(raw) {
  const key = String(raw || '').trim().toLowerCase();
  if (!key) return null;
  if (['kanji', 'kanji-crosscheck', 'kanji_crosscheck', '빛나는 일본어'].includes(key)) return KANJI_MODE;
  return null;
}

/** which stages to run — honours skipAgents / activeAgents / kanji mode */
function resolveStages(options = {}) {
  const skip = new Set();
  const add = (raw) => {
    const id = canonicalAgent(raw);
    if (id) skip.add(id);
  };
  if (Array.isArray(options.skipAgents)) options.skipAgents.forEach(add);
  if (Array.isArray(options.activeAgents) && options.activeAgents.length) {
    const active = new Set();
    options.activeAgents.forEach((raw) => {
      const id = canonicalAgent(raw);
      if (id) active.add(id);
    });
    if (active.size) STAGES.forEach((s) => (!active.has(s) ? skip.add(s) : null));
  }
  if (normalizeMode(options.mode) === KANJI_MODE) skip.add('claude');
  const stages = STAGES.filter((s) => !skip.has(s));
  return stages.length ? stages : ['gpt'];
}

/* ───────────── CLI detection / execution ───────────── */

const clis = {
  claude: { installed: false, version: '', path: '', detail: '' },
  gemini: { installed: false, version: '', path: '', detail: '' },
};

function which(cmd) {
  return new Promise((resolve) => {
    const isWin = process.platform === 'win32';
    const isPath = cmd.includes('/') || (isWin && cmd.includes('\\'));
    if (isPath) {
      try {
        if (existsSync(cmd)) return resolve(cmd);
      } catch {
        /* fall through */
      }
    }
    const finder = isWin ? 'where' : 'which';
    execFile(finder, [cmd], { timeout: 8000 }, (err, stdout) => {
      if (err) return resolve(manualWhich(cmd));
      const first = String(stdout)
        .split(/\r?\n/)
        .map((s) => s.trim())
        .find(Boolean);
      resolve(first || manualWhich(cmd));
    });
  });
}

/** PATH scan used when `which`/`where` is unavailable (some Linux containers) */
function manualWhich(cmd) {
  const isWin = process.platform === 'win32';
  const exts = isWin ? ['.exe', '.cmd', '.bat', ''] : [''];
  for (const dir of String(process.env.PATH || '').split(path.delimiter)) {
    if (!dir) continue;
    for (const ext of exts) {
      const full = path.join(dir, cmd + ext);
      try {
        if (existsSync(full)) return full;
      } catch {
        /* ignore */
      }
    }
  }
  return '';
}

async function detectCli(key, envName) {
  const cmd = process.env[envName] || key;
  const info = clis[key];
  if (DRY) {
    info.detail = 'dry-run 모드';
    return;
  }
  const bin = await which(cmd);
  if (!bin) {
    info.detail = `${cmd} 명령을 찾지 못했습니다`;
    return;
  }
  info.path = bin;
  info.installed = true;
  info.detail = bin;
  try {
    const v = await runCommand(bin, ['--version'], '', 12000);
    info.version = (v.stdout || v.stderr || '').split(/\r?\n/)[0].slice(0, 80);
  } catch {
    info.version = '버전 확인 실패';
  }
}

function runCommand(bin, args, input, timeoutMs = CLI_TIMEOUT) {
  return new Promise((resolve, reject) => {
    const win = process.platform === 'win32';
    const child = win
      ? spawn('cmd.exe', ['/d', '/s', '/c', `${quoteWin(bin)} ${args.map(quoteWin).join(' ')}`], {
          windowsVerbatimArguments: true,
        })
      : spawn(bin, args, { env: process.env });

    let stdout = '';
    let stderr = '';
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        child.kill();
      } catch {
        /* ignore */
      }
      reject(new Error(`시간 초과 (${Math.round(timeoutMs / 1000)}초)`));
    }, timeoutMs);

    child.stdout?.on('data', (d) => {
      stdout += d.toString();
      if (stdout.length > 2_000_000) stdout = stdout.slice(-1_500_000);
    });
    child.stderr?.on('data', (d) => {
      stderr += d.toString();
      if (stderr.length > 200_000) stderr = stderr.slice(-100_000);
    });
    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (code === 0) resolve({ stdout, stderr, code });
      else reject(new Error(`${bin} 종료 코드 ${code}${stderr ? ` — ${stderr.trim().slice(-300)}` : ''}`));
    });
    if (input && child.stdin) {
      child.stdin.write(input);
      child.stdin.end();
    } else {
      child.stdin?.end();
    }
  });
}

/** CLI에 프롬프트를 넘긴다. 표준입력 우선, 실패하면 인자 방식으로 재시도. */
async function askCli(key, prompt) {
  const bin = clis[key].path || (process.env[key === 'claude' ? 'CLAUDE_CMD' : 'GEMINI_CMD'] || key);
  const flag = key === 'claude' ? '-p' : '-p';
  try {
    const res = await runCommand(bin, [flag], prompt);
    if (res.stdout.trim()) return res.stdout.trim();
    throw new Error('빈 응답');
  } catch (firstErr) {
    const res = await runCommand(bin, [flag, prompt], '');
    const out = (res.stdout || '').trim();
    if (!out) throw firstErr;
    return out;
  }
}

async function askOpenAI(prompt) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('OPENAI_API_KEY 없음');
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      messages: [
        { role: 'system', content: '너는 한국어로 짧고 실행 가능한 결과를 쓰는 마케팅 파트너다. 마크다운으로 답한다.' },
        { role: 'user', content: prompt },
      ],
      temperature: 0.7,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`OpenAI ${res.status} ${body.slice(0, 200)}`);
  }
  const json = await res.json();
  const text = json?.choices?.[0]?.message?.content;
  if (!text) throw new Error('OpenAI 응답이 비었습니다');
  return text.trim();
}

/* ───────────── task pipeline ───────────── */

function officePrompts(prompt) {
  return {
    gemini: `너는 '빛나님 AI 사무실'의 영상·자료 분석 담당 제미나이다.
대표님 지시: ${prompt}

다음을 한국어로 정리해라.
1) 지시를 한 문장으로 요약
2) 참고할 만한 사례·패턴 3~5개 (숫자 근거가 있으면 포함)
3) 이 작업에서 조심해야 할 점 2가지
불릿 위주로 8~14줄, 인사말 없이 본론만.`,
    gpt: `너는 '빛나님 AI 사무실'의 제목·후킹·아이디어 담당 챗지피티다.
대표님 지시: ${prompt}

제목 후보 5개(각 20자 내외)와 3초 훅 문장 3개를 만들어라.
너무 광고 같지 않게, 한국어 구어체로. 마크다운 불릿으로.`,
    claude: `너는 '빛나님 AI 사무실'의 대본·집필 담당 클로드다.
대표님 지시: ${prompt}

바로 사용할 수 있는 실행 초안을 마크다운으로 작성해라.
- 제목
- 핵심 요약 3줄
- 본문(항목별, 필요한 경우 체크리스트 포함)
- 다음 단계 3개
분량은 A4 1장 이내. 인사말 없이.`,
  };
}

/** 빛나는 일본어 교차검수: Gemini = UI/UX, ChatGPT = 일본어 데이터 */
function kanjiPrompts(prompt) {
  return {
    gemini: `너는 '빛나님 AI 사무실'의 영상·자료 분석 담당 제미나이다. 오늘은 웹사이트 교차검수 담당으로 일한다.
검수 대상: 빛나는 일본어 · キラキラ日本語
URL: ${KANJI_SITE}
대표님 지시: ${prompt}

이 사이트를 모바일(390px)과 PC(1280px) 기준으로 직접 열어 보고, UI/UX와 레이아웃만 맡아 검수해라.
- 첫 화면, 상단 내비게이션, 한자 목록·상세, 검색, 테스트·랜덤, 가이드를 차례로 본다
- 깨짐·겹침·가로 스크롤·터치 영역·글자 크기·키보드 포커스·첫 로딩을 본다
- 직접 확인하지 못한 것은 [추정]이라고 표시하고, 화면 위치(예: '한자 상세 > 뜻 줄')를 함께 적는다

아래 형식 그대로, 한국어 마크다운으로만 답한다. 인사말 없이.

## 오류 후보
| # | 위치 | 증상 | 근거 | 제안 |
| --- | --- | --- | --- | --- |
(확실한 것 3~6행)

## 개선점
1. (우선순위 순 3~5개)

## 확인 필요
- (실제 기기·브라우저에서만 확인 가능한 것)`,
    gpt: `너는 '빛나님 AI 사무실'의 제목·후킹·아이디어 담당 챗지피티다. 오늘은 일본어 데이터 교차검수 담당으로 일한다.
검수 대상: 빛나는 일본어 · キラキラ日本語
URL: ${KANJI_SITE}
대표님 지시: ${prompt}

사이트의 일본어 데이터만 맡아 검수해라. 제미나이는 UI/UX를 맡으므로 겹치지 않게 데이터에 집중한다.
- 한자별 음독·훈독·훈·한국어 뜻이 KANJIDIC2 기준과 맞는지
- 후리가나 표기와 오디오(재생 버튼·파일 유무)가 짝을 이루는지
- N1 표제어 중 빠졌거나 잘못 분류된 항목이 있는지
- 직접 확인하지 못한 것은 [추정]이라고 표시한다

아래 형식 그대로, 한국어 마크다운으로만 답한다. 인사말 없이.

## 오류 후보
| # | 한자·항목 | 문제 | 근거 | 제안 |
| --- | --- | --- | --- | --- |
(확실한 것 3~6행)

## 개선점
1. (학습 효과 기준 3~5개)

## 확인 필요
- (데이터·저작권·범위 기준에서 사람이 정해야 할 것)`,
  };
}

function stagePrompts(prompt, mode) {
  if (normalizeMode(mode) === KANJI_MODE) return kanjiPrompts(prompt);
  return officePrompts(prompt);
}

function dryRunText(stage, prompt, mode) {
  if (normalizeMode(mode) === KANJI_MODE) {
    const head =
      stage === 'gemini'
        ? '## 오류 후보\n| # | 위치 | 증상 | 근거 | 제안 |\n| --- | --- | --- | --- | --- |\n| 1 | (샘플) 모바일 상단 내비 | 항목이 한 줄에 다 들어가지 않음 | dry-run | 가로 스크롤 허용 |\n\n## 개선점\n1. (샘플) 모바일 내비 정리\n\n## 확인 필요\n- 실제 기기에서 확인 필요'
        : '## 오류 후보\n| # | 한자·항목 | 문제 | 근거 | 제안 |\n| --- | --- | --- | --- | --- |\n| 1 | (샘플) 疎 | 음독 ショ 누락 후보 | dry-run | 음독 2개 표기 |\n\n## 개선점\n1. (샘플) 음·훈 누락 자동 점검\n\n## 확인 필요\n- N1 범위 기준 문서화 필요';
    return `${head}\n\n> CLI가 설치되어 있지 않거나 dry-run 모드라서 샘플 응답을 반환했습니다.\n> 지시: ${prompt}`;
  }
  const head = {
    gemini: '## 분석 (dry-run 샘플)',
    gpt: '## 제목·후킹 (dry-run 샘플)',
    claude: '## 실행 초안 (dry-run 샘플)',
  }[stage];
  return `${head}
> CLI가 설치되어 있지 않거나 dry-run 모드라서 샘플 응답을 반환했습니다. 실제 결과는 Claude Code · Gemini CLI 설치 후 나옵니다.

- 지시: ${prompt}
- 정리: 이 지시를 기준으로 ${stage === 'gemini' ? '자료 조사와 패턴 정리' : stage === 'gpt' ? '제목 후보 5개와 3초 훅 3개' : '본문 초안과 다음 단계'}를 진행합니다.
- 다음 단계: \`bridge/README.md\`의 설치 안내를 따라 CLI를 연결하세요.`;
}

async function runStage(task, stage, prompt) {
  const label = AGENT_LABEL[stage] || stage;
  log(task, stage, `${label} 작업 시작`);
  try {
    let text = '';
    if (stage === 'gemini') {
      if (DRY || !clis.gemini.installed) throw new Error(clis.gemini.detail || 'Gemini CLI 미설치');
      text = await askCli('gemini', prompt);
    } else if (stage === 'gpt') {
      if (DRY || !process.env.OPENAI_API_KEY) throw new Error(process.env.OPENAI_API_KEY ? 'dry-run' : 'OPENAI_API_KEY 없음');
      text = await askOpenAI(prompt);
    } else {
      if (DRY || !clis.claude.installed) throw new Error(clis.claude.detail || 'Claude Code 미설치');
      text = await askCli('claude', prompt);
      // some CLI versions print the limit notice on stdout and exit 0
      if (isRateLimitError(text) && text.length < 600) throw new Error(text.trim().slice(0, 200));
    }
    task.stageOutputs[stage] = text;
    log(task, stage, `${label} 작업 완료 (${text.length}자)`);
    return { ok: true, text, error: '' };
  } catch (err) {
    return { ok: false, text: '', error: String(err?.message || err) };
  }
}

function buildTitle(prompt) {
  const clean = prompt.replace(/\s+/g, ' ').trim();
  if (clean.length <= 34) return clean;
  return clean.slice(0, 33) + '…';
}

function buildBody(task) {
  const s = task.stageOutputs;
  const kanji = normalizeMode(task.mode) === KANJI_MODE;
  const labels = kanji
    ? {
        gemini: '제미나이 — 교차검수 · UI/UX',
        gpt: '챗지피티 — 교차검수 · 일본어 데이터',
      }
    : {
        gemini: '제미나이 — 분석',
        gpt: '챗지피티 — 제목·후킹',
        claude: '클로드 — 실행 초안',
      };
  const parts = [];
  for (const stage of ['gemini', 'gpt', 'claude']) {
    if (s[stage]) parts.push(`### ${labels[stage]}\n\n${s[stage]}`);
  }
  const ranClaude = Array.isArray(task.stages) ? task.stages.includes('claude') : true;
  const skipped = !s.claude && (!ranClaude || task.claudeSkipped);
  const badge = skipped
    ? `> ⚙️ **클로드 제외** — ${['gemini', 'gpt']
        .filter((x) => s[x])
        .map((x) => AGENT_LABEL[x])
        .join(' · ')} 결과로 완료했습니다. (클로드 사용량 한도 초과 대응)\n\n`
    : '';
  const warning = task.warnings.length
    ? `\n\n---\n\n> ⚠️ 일부 단계는 샘플 응답입니다: ${Array.from(new Set(task.warnings)).slice(0, 4).join(' / ')}`
    : '';
  return `## 대표님 지시\n> ${task.prompt}\n\n${badge}${parts.join('\n\n')}${warning}\n`;
}

async function persistTask(task) {
  const body = task.deliverable?.body || buildBody(task);
  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.mkdir(OUTBOX, { recursive: true });
  await fs.writeFile(path.join(OUT_DIR, `${task.id}.md`), `# ${task.deliverable?.title || task.title}\n\n${body}`, 'utf8');
  await fs.writeFile(
    path.join(OUTBOX, `${task.id}.json`),
    JSON.stringify(
      {
        id: task.id,
        prompt: task.prompt,
        title: task.deliverable?.title || task.title,
        body,
        status: task.status,
        warnings: task.warnings,
        createdAt: task.createdAt,
        finishedAt: task.finishedAt,
      },
      null,
      2,
    ),
    'utf8',
  );
}

async function executeTask(task) {
  task.status = 'running';
  broadcast({ type: 'task', task: publicTask(task) });
  const stages = Array.isArray(task.stages) && task.stages.length ? task.stages : STAGES;
  const prompts = stagePrompts(task.prompt, task.mode);
  try {
    for (const stage of stages) {
      const res = await runStage(task, stage, prompts[stage]);
      if (res.ok) {
        task.realOutputs.add(stage);
        continue;
      }

      // Claude hit its usage / rate limit: drop it and finish with the others
      if (stage === 'claude' && isRateLimitError(res.error)) {
        task.claudeSkipped = true;
        task.skippedAgents = Array.from(new Set([...(task.skippedAgents || []), 'claude']));
        log(task, 'system', '클로드 사용량 한도 초과 → 제미나이·챗지피티 결과로 완료 처리');
        continue;
      }

      // any other failure keeps the old behaviour: a labelled sample response
      const text = dryRunText(stage, task.prompt, task.mode);
      task.stageOutputs[stage] = text;
      log(task, stage, `${AGENT_LABEL[stage]} 실행 불가 — 샘플 응답으로 대체 (${res.error.slice(0, 120)})`);
      task.warnings.push(res.error);
    }
    const title = task.title || buildTitle(task.prompt);
    const ordered = [...stages].reverse();
    const author =
      ordered.find((s) => task.realOutputs.has(s)) || ordered.find((s) => task.stageOutputs[s]) || 'gpt';
    task.deliverable = {
      title,
      body: buildBody(task),
      author,
    };
    task.status = 'done';
    task.finishedAt = Date.now();
    log(task, 'system', '결과물이 준비되었습니다 (out/' + task.id + '.md)');
  } catch (err) {
    task.status = 'error';
    task.error = String(err.message || err);
    log(task, 'system', `작업 실패: ${task.error}`);
  } finally {
    try {
      await persistTask(task);
    } catch (err) {
      log(task, 'system', `결과 저장 실패: ${err.message}`);
    }
    broadcast({ type: 'task', task: publicTask(task) });
  }
}

let queue = Promise.resolve();
function enqueue(task) {
  tasks.set(task.id, task);
  queue = queue.then(() => executeTask(task)).catch(() => {});
  return task;
}

function createTask(prompt, title, options = {}) {
  const stages = resolveStages(options);
  const mode = normalizeMode(options.mode);
  const task = {
    id: `t${Date.now().toString(36)}${randomUUID().slice(0, 4)}`,
    prompt,
    title: title || buildTitle(prompt),
    status: 'queued',
    logs: [],
    stageOutputs: {},
    realOutputs: new Set(),
    warnings: [],
    stages,
    skippedAgents: STAGES.filter((s) => !stages.includes(s)),
    mode,
    claudeSkipped: false,
    deliverable: null,
    error: null,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    finishedAt: null,
  };
  log(task, 'system', `작업 접수: ${task.title}`);
  if (!stages.includes('claude')) {
    log(task, 'system', '클로드 제외 모드 — 제미나이·챗지피티 결과로 진행합니다');
  }
  if (mode === KANJI_MODE) {
    log(task, 'system', '빛나는 일본어 교차검수 — 오류 후보·개선점·확인 필요 형식으로 정리합니다');
  }
  return enqueue(task);
}

/* ───────────── websocket (최소 구현) ───────────── */

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const acceptKey = (key) => createHash('sha1').update(key + WS_GUID).digest('base64');

function wsFrame(str) {
  const payload = Buffer.from(str, 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.from([0x81, len]);
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function broadcast(obj) {
  const data = wsFrame(JSON.stringify(obj));
  for (const socket of wsClients) {
    try {
      socket.write(data);
    } catch {
      wsClients.delete(socket);
    }
  }
}

function handleUpgrade(req, socket) {
  const key = req.headers['sec-websocket-key'];
  if (!key) {
    socket.destroy();
    return;
  }
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
      'Upgrade: websocket\r\n' +
      'Connection: Upgrade\r\n' +
      `Sec-WebSocket-Accept: ${acceptKey(key)}\r\n\r\n`,
  );
  wsClients.add(socket);
  socket.on('data', (buf) => {
    // close(0x8) / ping(0x9) 최소 처리
    if (!buf.length) return;
    const opcode = buf[0] & 0x0f;
    if (opcode === 0x8) {
      wsClients.delete(socket);
      socket.end();
    } else if (opcode === 0x9) {
      socket.write(Buffer.from([0x8a, 0x00]));
    }
  });
  socket.on('close', () => wsClients.delete(socket));
  socket.on('error', () => wsClients.delete(socket));
  socket.write(wsFrame(JSON.stringify({ type: 'hello', version: VERSION })));
}

/* ───────────── HTTP ───────────── */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

function json(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => {
      data += c;
      if (data.length > 1_000_000) {
        reject(new Error('요청이 너무 큽니다'));
        req.destroy();
      }
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

const healthPayload = () => ({
  ok: true,
  version: VERSION,
  platform: process.platform,
  cwd: __dirname,
  outDir: OUT_DIR,
  inbox: INBOX,
  dryRun: DRY,
  clis: {
    claude: { installed: DRY ? false : clis.claude.installed, version: clis.claude.version, detail: clis.claude.detail },
    gemini: { installed: DRY ? false : clis.gemini.installed, version: clis.gemini.version, detail: clis.gemini.detail },
    openai: {
      installed: !DRY && !!process.env.OPENAI_API_KEY,
      model: OPENAI_MODEL,
      detail: process.env.OPENAI_API_KEY ? '키 설정됨' : 'OPENAI_API_KEY 없음',
    },
  },
});

function statusPage() {
  return `<!doctype html><html lang="ko"><meta charset="utf-8"><title>빛나님 AI 사무실 · 브릿지</title>
<body style="font-family:system-ui,'Malgun Gothic',sans-serif;background:#eef2f7;color:#1d2a3a;padding:40px;line-height:1.6">
<div style="max-width:640px;margin:0 auto;background:#fffdf9;border-radius:20px;padding:28px;box-shadow:0 20px 50px -30px rgba(0,0,0,.35)">
<h1 style="margin:0 0 6px;font-size:22px">빛나님 AI 사무실 · 로컬 브릿지</h1>
<p style="color:#5a6b82;margin:0 0 18px">브릿지가 실행 중입니다. (v${VERSION})</p>
<p>사무실 화면(<code>ai-office/dist</code>)을 찾지 못했습니다.<br>
<code>cd ai-office &amp;&amp; npm run build</code> 후 다시 실행하거나, 호스팅된 사무실에서 오른쪽 위 <b>데모 모드</b> 버튼을 눌러
<code>http://localhost:${PORT}</code> 로 연결하세요.</p>
<p>설치된 CLI</p>
<ul>
<li>Claude Code: ${clis.claude.installed ? '설치됨 ' + clis.claude.version : '미설치'}</li>
<li>Gemini CLI: ${clis.gemini.installed ? '설치됨 ' + clis.gemini.version : '미설치'}</li>
<li>OpenAI API: ${process.env.OPENAI_API_KEY ? '키 설정됨' : '키 없음'}</li>
</ul>
<p><a href="/api/health">/api/health</a> · <a href="/api/tasks">/api/tasks</a></p>
</div></body></html>`;
}

async function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/' || rel === '')
    rel = '/index.html';
  const full = path.normalize(path.join(OFFICE_DIR, rel));
  if (!full.startsWith(path.normalize(OFFICE_DIR))) {
    res.writeHead(403);
    res.end('forbidden');
    return;
  }
  try {
    const data = await fs.readFile(full);
    const ext = path.extname(full).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  } catch {
    // SPA fallback
    try {
      const html = await fs.readFile(path.join(OFFICE_DIR, 'index.html'));
      res.writeHead(200, { 'Content-Type': MIME['.html'] });
      res.end(html);
    } catch {
      res.writeHead(200, { 'Content-Type': MIME['.html'] });
      res.end(statusPage());
    }
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const { pathname } = url;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    });
    res.end();
    return;
  }

  try {
    if (pathname === '/api/health') return json(res, 200, healthPayload());
    if (pathname === '/api/tasks') {
      return json(res, 200, { ok: true, tasks: Array.from(tasks.values()).slice(-20).map(publicTask) });
    }
    if (pathname === '/api/task' && req.method === 'POST') {
      const raw = await readBody(req);
      let body = {};
      try {
        body = JSON.parse(raw || '{}');
      } catch {
        return json(res, 400, { ok: false, error: 'JSON 형식이 아닙니다' });
      }
      const prompt = String(body.prompt || '').trim();
      if (!prompt) return json(res, 400, { ok: false, error: 'prompt가 비어 있습니다' });
      const task = createTask(prompt, body.title, {
        skipAgents: body.skipAgents,
        activeAgents: body.activeAgents,
        mode: body.mode || (body.preset === 'kanji' ? KANJI_MODE : null),
      });
      return json(res, 200, { ok: true, id: task.id, stages: task.stages, skipped: task.skippedAgents });
    }
    const m = /^\/api\/task\/([\w-]+)(\/revision)?$/.exec(pathname);
    if (m) {
      const task = tasks.get(m[1]);
      if (!task) return json(res, 404, { ok: false, error: '없는 작업입니다' });
      if (m[2] && req.method === 'POST') {
        const raw = await readBody(req);
        let body = {};
        try {
          body = JSON.parse(raw || '{}');
        } catch {
          return json(res, 400, { ok: false, error: 'JSON 형식이 아닙니다' });
        }
        const instruction = String(body.instruction || '').trim();
        if (!instruction) return json(res, 400, { ok: false, error: 'instruction이 비어 있습니다' });
        const prev = task.deliverable?.body || '';
        const next = createTask(
          `${task.prompt}\n\n[수정 지시] ${instruction}\n\n[이전 결과]\n${prev.slice(0, 4000)}`,
          task.title,
          {
            skipAgents: Array.isArray(body.skipAgents) ? body.skipAgents : task.skippedAgents,
            activeAgents: body.activeAgents,
            mode: body.mode || task.mode,
          },
        );
        return json(res, 200, { ok: true, id: next.id, stages: next.stages, skipped: next.skippedAgents });
      }
      return json(res, 200, { ok: true, ...publicTask(task) });
    }
    if (pathname === '/api/inbox') {
      return json(res, 200, { ok: true, inbox: INBOX, outbox: OUTBOX });
    }
    return await serveStatic(req, res, pathname);
  } catch (err) {
    return json(res, 500, { ok: false, error: String(err.message || err) });
  }
});

server.on('upgrade', (req, socket) => {
  if ((req.url || '').startsWith('/ws')) handleUpgrade(req, socket);
  else socket.destroy();
});

/* ───────────── inbox watcher ───────────── */

let inboxMtime = 0;

async function ensureDirs() {
  await fs.mkdir(TASKS_DIR, { recursive: true });
  await fs.mkdir(OUTBOX, { recursive: true });
  await fs.mkdir(OUT_DIR, { recursive: true });
  if (!existsSync(INBOX)) {
    await fs.writeFile(
      INBOX,
      JSON.stringify({ tasks: [{ prompt: '（예시）빛나님, 이 문장을 지우고 실제 지시를 적어주세요.' }] }, null, 2),
      'utf8',
    );
  }
  try {
    const raw = await fs.readFile(STATE_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.processed)) state.processed = parsed.processed.slice(-200);
  } catch {
    /* none */
  }
}

async function saveState() {
  try {
    await fs.writeFile(STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
  } catch {
    /* ignore */
  }
}

async function pollInbox() {
  try {
    const st = await fs.stat(INBOX);
    if (st.mtimeMs <= inboxMtime) return;
    inboxMtime = st.mtimeMs;
    const raw = await fs.readFile(INBOX, 'utf8');
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      console.log('[inbox] JSON 파싱 실패 — 형식을 확인하세요');
      return;
    }
    const list = Array.isArray(data) ? data : Array.isArray(data.tasks) ? data.tasks : [];
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      const prompt = String(item?.prompt || item?.text || '').trim();
      if (!prompt || prompt.startsWith('（예시）')) continue;
      const sig = createHash('sha1').update(`${i}:${prompt}:${item?.title || ''}`).digest('hex');
      if (state.processed.includes(sig)) continue;
      state.processed.push(sig);
      await saveState();
      const task = createTask(prompt, item?.title, {
        skipAgents: item?.skipAgents,
        activeAgents: item?.activeAgents,
        mode: item?.mode,
      });
      console.log(`[inbox] 작업 등록 ${task.id} — ${task.title}`);
    }
  } catch {
    /* file missing — ignore */
  }
}

/* ───────────── boot ───────────── */

async function boot() {
  await ensureDirs();
  await detectCli('claude', 'CLAUDE_CMD');
  await detectCli('gemini', 'GEMINI_CMD');
  console.log(`빛나님 AI 사무실 브릿지 v${VERSION}`);
  console.log(`  주소      http://localhost:${PORT}`);
  console.log(`  사무실    ${existsSync(path.join(OFFICE_DIR, 'index.html')) ? OFFICE_DIR : '없음 (npm run build 필요)'}`);
  console.log(`  결과 저장 ${OUT_DIR}`);
  console.log(`  Claude    ${clis.claude.installed ? clis.claude.version || '설치됨' : '미설치'}`);
  console.log(`  Gemini    ${clis.gemini.installed ? clis.gemini.version || '설치됨' : '미설치'}`);
  console.log(`  OpenAI    ${process.env.OPENAI_API_KEY ? OPENAI_MODEL : '키 없음'}`);
  if (DRY) console.log('  모드      dry-run (실제 CLI 호출 없음)');
  server.listen(PORT, HOST, () => {
    console.log(`\n준비 완료 — 브라우저에서 http://localhost:${PORT} 를 여세요.`);
  });
  setInterval(pollInbox, 1200);
  pollInbox();
}

boot();

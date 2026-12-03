#!/usr/bin/env node
/**
 * 빛나님 AI 사무실 — 로컬 브릿지 (Windows / macOS / Linux)
 *
 * 실행:  node server.mjs            (기본 http://localhost:3456)
 *        node server.mjs --dry      (CLI 없이 동작 확인)
 *
 * 하는 일
 *  1) 사무실 웹앱(dist)을 같은 주소에서 서빙 (없으면 안내 페이지)
 *  2) POST /api/task 로 받은 지시를 Claude Code · Gemini(API/CLI) · OpenAI 로 실행
 *  3) tasks/inbox.json 에 적어둔 지시도 감시해서 실행
 *  4) 결과를 out/<id>.md, tasks/outbox/<id>.json 으로 저장
 *  5) GitHub 공용 우체통(bridge/sync/inbox → outbox)을 15초마다 확인해
 *     피쿠리(폰)가 올린 지시를 실행하고 결과를 되돌려 올림 (복붙 없이 주고받기)
 *
 * 외부 패키지 없이 Node 18+ 만으로 동작합니다.
 */
import http from 'node:http';
import { spawn, execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { promises as fs, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildWinCmdLine, cmdArgProblem, planWinSpawn, resolveShimEntry } from './lib/win-cmd.mjs';
import { GeminiPacer, geminiModelChain, isQuotaExhausted, modelUnavailable, pacificDayKey, retryPlan, runWithModelFallback } from './lib/gemini-retry.mjs';
import {
  SYNC_MODE as KANJI_SITE_SYNC_MODE,
  buildSyncMarkdown as buildKanjiSiteSyncMarkdown,
  normalizeSyncMode,
  pickSiteTargetDir,
  syncKanjiSite,
} from './lib/kanji-site-sync.mjs';
import {
  PIC_BATCH_SIZE,
  PIC_LEVEL_LABEL,
  PIC_LEVELS,
  PIC_MODE,
  buildPicBatches,
  buildPicReport,
  detectModeFromPrompt,
  detectTaskMode,
  mergePicFindings,
  parsePicAnswer,
  parsePicMap,
  picBatchPrompt,
  picFileName,
  picImageLabel,
  toDataUrl,
} from './lib/kanji-pic.mjs';
import {
  DEBATE_AGENTS,
  DEBATE_MODE,
  DEBATE_SYSTEM,
  debateLabel,
  isDebateMode,
  parseDebateOptions,
  runDebateFlow,
} from './lib/debate.mjs';
import { buildReportFiles as buildTaskReportFiles } from './lib/report-export.mjs';
import {
  CLAUDE_EXEC_MODE,
  buildClaudeArgs,
  buildExecReport,
  describeClaudeFailure,
  isClaudeExecMode,
  parseExecOptions,
  parseStreamEvent,
  resolveWorkDir,
} from './lib/claude-exec.mjs';
import { decidePickup } from './lib/mailbox-pickup.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// 1.6.0 — 토론 결과를 저장소 루트 reports/ 에 읽기 좋은 MD·HTML 로도 남긴다 (2026-12-03)
// 1.7.0 — `claude-exec` 모드: 우체통 지시를 PC 클로드에 "그대로" 넘겨 작업 폴더에서 실행한다
//         (로컬 파일 접근·파일 쓰기·ffmpeg 렌더, 제한시간 기본 3시간) (2026-12-04)
const VERSION = '1.7.0';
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
/** 시험용 주소 바꾸기 (가짜 서버로 멀티모달 요청 본문을 확인할 때) */
const OPENAI_API_BASE = String(process.env.OPENAI_API_BASE || 'https://api.openai.com').replace(/\/+$/, '');
const CLI_TIMEOUT = Number(process.env.CLI_TIMEOUT_MS || 240000);

/* Gemini REST API — `gemini.cmd` 를 거치지 않고 키만으로 직접 부른다.
 *   윈도우에서 @google/gemini-cli 셔틀이 `Warning: 256-color support not detected` 와 함께
 *   종료 코드 1 로 끝나는 문제를 없애고, 46개 배치를 도는 시간도 크게 줄인다. (2026-12-01)
 *   · GEMINI_API_KEY 또는 GOOGLE_API_KEY 가 있으면 이 경로만 쓴다 (CLI 로 되돌아가지 않는다).
 *   · `AQ.` Vertex Express 키가 AI Studio 엔드포인트에서 막히면 Vertex 로 한 번 더 부른다.
 *   · GEMINI_API_BASE/GEMINI_VERTEX_BASE 는 시험용 주소 바꾸기 (기본값은 구글 주소).
 */
const geminiApiKey = () => String(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
const geminiModel = () => String(process.env.GEMINI_MODEL || 'gemini-3.8-flash').trim();
const geminiApiBase = () =>
  String(process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '');
const geminiVertexBase = () =>
  String(process.env.GEMINI_VERTEX_BASE || 'https://aiplatform.googleapis.com').replace(/\/+$/, '');
const geminiApiReady = () => !DRY && !!geminiApiKey();
const geminiReady = () => !DRY && (!!geminiApiKey() || clis.gemini.installed);

/* 429(무료 티어 RPM/RPD)·503(과부하) 되돌이 — 배치 몇 개로 제미나이가 통째로 멈추지 않게 한다.
 *   · GEMINI_RETRY_ATTEMPTS : 같은 모델로 다시 불러 볼 횟수 (기본 3)
 *   · GEMINI_RETRY_MAX_MS   : 한 번에 기다릴 수 있는 최대 시간 (기본 65000 — 60~65초)
 *   · GEMINI_MIN_INTERVAL_MS: 배치 호출 사이 최소 간격 (기본 4000 — 무료 티어 RPM 보호, 0 이면 끔)
 */
const geminiRetryAttempts = () => {
  const v = Number(process.env.GEMINI_RETRY_ATTEMPTS || 3);
  if (!Number.isFinite(v)) return 3;
  return Math.max(1, Math.min(6, Math.round(v)));
};
const geminiRetryMaxMs = () => {
  const v = Number(process.env.GEMINI_RETRY_MAX_MS || 65000);
  if (!Number.isFinite(v) || v <= 0) return 65000;
  return Math.max(1000, Math.min(65000, Math.round(v)));
};
const geminiMinIntervalMs = () => {
  const raw = process.env.GEMINI_MIN_INTERVAL_MS;
  if (raw == null || String(raw).trim() === '') return 4000;
  const v = Number(raw);
  if (!Number.isFinite(v) || v < 0) return 4000;
  return Math.min(120000, Math.round(v));
};
const geminiPacer = new GeminiPacer();

/* GitHub 공용 우체통 — 저장소·경로·인증 방식 */
const SYNC_ALLOW_DRY = /^(1|true|yes|on)$/i.test(String(process.env.SYNC_ALLOW_DRY || ''));
const SYNC = {
  repo: String(process.env.SYNC_REPO || 'kangbitna90/Ai-office').trim(),
  branch: String(process.env.SYNC_BRANCH || 'main').trim(),
  inboxDir: 'bridge/sync/inbox',
  outboxDir: 'bridge/sync/outbox',
  // v1.5.0+: 새 모드가 준비된 뒤에 돌려야 하는 지시를 미리 두는 곳 (구버전은 이 폴더를 보지 않음)
  pendingDir: 'bridge/sync/pending',
  repoRoot: process.env.SYNC_REPO_ROOT ? path.resolve(process.env.SYNC_REPO_ROOT) : path.join(__dirname, '..'),
  api: String(process.env.GITHUB_API_BASE || 'https://api.github.com').replace(/\/+$/, ''),
  token: String(process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '').trim(),
  intervalMs: Math.max(500, Number(process.env.SYNC_INTERVAL_MS || 15000)),
};
const SYNC_STATE_FILE = path.join(__dirname, 'sync', '.state.json');
const SYNC_MIRROR_OUTBOX = path.join(SYNC.repoRoot, 'bridge', 'sync', 'outbox');

/* 「빛나는 일본어」 PC 폴더 동기화 — GitHub 최신 사이트(kirakiranihongo)를 빛나님 PC 폴더에 맞춘다.
 *   · 우체통 지시(`mode: "kanji-site-sync"`)로 한 번 실행하고,
 *   · 브릿지가 켜질 때 + 10분마다 스스로 확인해서 바뀐 게 있으면 조용히 맞춘다 (KANJI_SITE_SYNC_AUTO=off 로 끔).
 *   · PC 폴더는 새로 만들지 않는다 — 없으면 로그로만 알린다.
 */
const KANJI_SITE_SYNC = {
  repo: String(process.env.KANJI_SITE_SYNC_REPO || 'kangbitna90/kirakiranihongo').trim(),
  branch: String(process.env.KANJI_SITE_SYNC_BRANCH || 'main').trim(),
  stateFile: path.join(__dirname, 'sync', 'kanji-site-sync.state.json'),
  intervalMs: Math.max(60000, Number(process.env.KANJI_SITE_SYNC_INTERVAL_MS || 600000)),
  auto: !/^(0|false|no|off)$/i.test(String(process.env.KANJI_SITE_SYNC_AUTO ?? '1').trim()),
  busy: false,
  lastCheckAt: null,
  lastResult: null,
};

function kanjiSiteTarget() {
  return pickSiteTargetDir({ env: process.env, bridgeDir: __dirname, cwd: process.cwd(), platform: process.platform });
}

function kanjiSiteSyncStatus() {
  const picked = kanjiSiteTarget();
  return {
    mode: KANJI_SITE_SYNC_MODE,
    enabled: KANJI_SITE_SYNC.auto && !DRY,
    repo: KANJI_SITE_SYNC.repo,
    branch: KANJI_SITE_SYNC.branch,
    dir: picked.dir,
    candidates: picked.candidates,
    intervalSec: Math.round(KANJI_SITE_SYNC.intervalMs / 1000),
    lastCheckAt: KANJI_SITE_SYNC.lastCheckAt,
    lastResult: KANJI_SITE_SYNC.lastResult,
  };
}

const STAGES = ['gemini', 'gpt', 'claude'];
const AGENT_LABEL = { gemini: '제미나이', gpt: '챗지피티', claude: '클로드' };
const KANJI_SITE = 'https://kangbitna90.github.io/kirakiranihongo/';
const KANJI_MODE = 'kanji-crosscheck';
const tasks = new Map();
const wsClients = new Set();
const state = { processed: [] };

/* ───────────── helpers ───────────── */

const nowIso = () => new Date().toISOString();
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, Number(ms) || 0)));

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
    source: t.source || 'pc',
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
  // 2026-12-01: `kanji-pic-crosscheck`(연상그림 검수)가 늘어 mode 해석을 lib/kanji-pic.mjs 의
  //   detectTaskMode 하나로 모았다. 알 수 없는 값이면 null 이고, 부른 쪽이 지시문에서 한 번 더 본다.
  // 2026-12-02: `kanji-site-sync`(PC 폴더 동기화)는 AI 를 부르지 않는 별도 일이라 먼저 본다.
  const siteSync = normalizeSyncMode(raw);
  if (siteSync) return siteSync;
  // 2026-12-03: `debate` — 제미나이·챗지피티·클로드가 라운드를 돌며 서로 반박하고 의장이 합의안을 쓰는 4자 토론
  if (isDebateMode(raw)) return DEBATE_MODE;
  // 2026-12-04: `claude-exec` — 지시문을 감싸지 않고 PC 클로드가 작업 폴더에서 직접 실행 (영상 제작 등)
  if (isClaudeExecMode(raw)) return CLAUDE_EXEC_MODE;
  const mode = detectTaskMode(raw);
  if (mode) return mode;
  const key = String(raw || '').trim().toLowerCase();
  if (!key) return null;
  if (['kanji', '빛나는 일본어'].includes(key)) return KANJI_MODE;
  return null;
}

/** which stages to run — honours skipAgents / activeAgents / kanji mode */
function resolveStages(options = {}) {
  // PC 폴더 동기화는 AI 를 한 명도 부르지 않는다 (파일만 맞추는 일)
  if (normalizeMode(options.mode) === KANJI_SITE_SYNC_MODE) return [];
  // PC 클로드 실행 모드도 3단계 프롬프트를 돌지 않는다 — 전용 러너가 지시문을 그대로 넘긴다.
  //   (표시·기록에는 클로드 한 명만 참여한 것으로 남긴다 — skippedAgents 가 셋 다 되는 것을 막는다)
  if (normalizeMode(options.mode) === CLAUDE_EXEC_MODE) return ['claude'];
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
  if (normalizeMode(options.mode) === PIC_MODE) skip.add('claude');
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
      const lines = String(stdout)
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      // 윈도우 npm 설치는 `gemini`(sh) · `gemini.cmd` · `gemini.ps1` 을 함께 만든다.
      // sh 스크립트는 CreateProcess 로 실행할 수 없으니 .exe/.cmd/.bat 을 먼저 고른다.
      const runnable = lines.find((p) => /\.(exe|cmd|bat)$/i.test(p));
      resolve(runnable || lines[0] || manualWhich(cmd));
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

/**
 * CLI 실행 계획을 띄운다. 계획은 lib/win-cmd.mjs 의 planWinSpawn() 이 세운다.
 *
 *  · 윈도우에서 npm 셔틀(.cmd/.bat)을 만나면 셔틀 안의 진입 JS 파일을 찾아
 *    `node <진입파일> <인자…>` 로 **cmd.exe 없이** 바로 실행한다 (2026-12-01 수정).
 *    → 인용·줄바꿈·`%`·셔틀의 `%*` 재해석 문제가 원천적으로 사라진다.
 *  · 진입 파일을 못 찾았을 때만 cmd.exe 로 부르고, 그때는 인자 안전 검사를 한다.
 */
function spawnFor(bin, args, extra = {}) {
  const plan = planWinSpawn(bin, args);
  return spawn(plan.command, plan.args, { ...plan.options, ...extra });
}

function runCommand(bin, args, input, timeoutMs = CLI_TIMEOUT) {
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawnFor(bin, args);
    } catch (err) {
      reject(err);
      return;
    }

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
      else {
        // gemini 는 인자 해석에 실패하면 도움말을 찍고 종료 코드 1 로 끝난다 (stdout·stderr 양쪽 다 확인)
        const hint =
          code === 55
            ? ' — 폴더가 신뢰되지 않아 중단되었습니다 (--skip-trust 확인)'
            : isCliHelpOutput(`${stdout}\n${stderr}`)
              ? ' — CLI가 인자를 거부하고 도움말을 출력했습니다 (--prompt/-p 값 확인)'
              : '';
        const detail = stderr.trim() ? ` — ${stderr.trim().slice(-300)}` : stdout.trim() ? ` — ${stdout.trim().slice(-200)}` : '';
        reject(new Error(`${bin} 종료 코드 ${code}${detail}${hint}`));
      }
    });
    if (input && child.stdin) {
      child.stdin.write(input);
      child.stdin.end();
    } else {
      child.stdin?.end();
    }
  });
}

/**
 * CLI 가 도움말을 찍고 끝났는지 — `gemini -p` 처럼 값이 빠진 인자를 주면
 * yargs 가 `--help` 목록을 stdout 에 찍고 종료 코드 1 로 끝난다.
 * (2026-12-01 실제 윈도우 실행 hoshi-ping-20261201-1 에서 확인)
 */
function isCliHelpOutput(text) {
  const s = String(text || '');
  if (!s.trim() || s.length > 20000) return false;
  return /--accept-raw-output-risk/.test(s) || /Usage: gemini/.test(s) || /(?<![\w-])-p, --prompt/.test(s) && /--prompt-interactive/.test(s);
}

/**
 * CLI 에 지시를 넘기는 방식들 (순서대로 시도)
 *
 * 1) 표준입력 : 짧은 한 줄 지시만 `-p` 로 주고, 본문은 stdin 으로 보낸다.
 *    → 20KB 배치 프롬프트가 명령줄 길이(8191자)를 넘거나 줄바꿈에서 끊기는 일이 없다.
 *    → Windows cmd.exe 코드페이지에서 깨지지 않게 `-p` 지시는 **영어 한 줄(ASCII)** 만 쓴다.
 *    → gemini CLI 는 `-p` 값을 받으면 비대화형으로 돌고, stdin 내용 뒤에 그 값을 붙인다.
 * 2) 표준입력(-p 없이) : `-p` 를 거부하는 CLI 버전을 위한 예비 경로 (순수 stdin).
 * 3) 인자    : Linux/macOS 에서만 현실적. Windows 에서는 runCommand 가 미리 걸러낸다.
 */
const GEMINI_STDIN_HEAD =
  'Follow the instructions provided above exactly. Output only the format those instructions require.';

function geminiAttempts(prompt) {
  // `--skip-trust`: gemini 는 신뢰하지 않는 폴더에서 비대화형(headless) 실행을 종료 코드 55 로 끊는다
  //   (`Gemini CLI is not running in a trusted directory… use --skip-trust`).
  //   이 서버는 항상 비대화형으로 부르고, 새로 내려받아 푼 폴더(윈도우 ZIP 등)는 신뢰 목록에 없다.
  //   → 폴더를 영구 신뢰하지 않고 이 실행 한 번만 통과시키도록 매 호출에 붙인다. (2026-12-01)
  return [
    { args: ['--skip-trust', '-p', GEMINI_STDIN_HEAD], input: prompt, label: '표준입력(-p 짧은 지시)' },
    { args: ['--skip-trust'], input: prompt, label: '표준입력(-p 없이)' },
    { args: ['--skip-trust', '-p', prompt], input: '', label: '인자' },
  ];
}

/** CLI 별 시도 순서 — claude 의 `-p` 는 플래그이고, 프롬프트 인자가 없으면 stdin 을 읽는다 */
function cliAttempts(key, prompt) {
  if (key === 'claude') {
    return [
      { args: ['-p'], input: prompt, label: '표준입력' },
      { args: ['-p', prompt], input: '', label: '인자' },
    ];
  }
  return geminiAttempts(prompt);
}

/** CLI에 프롬프트를 넘긴다. 표준입력 우선, 실패하면 표준입력(-p 없이) → 인자 순으로 재시도. */
async function askCli(key, prompt) {
  const bin = clis[key].path || (process.env[key === 'claude' ? 'CLAUDE_CMD' : 'GEMINI_CMD'] || key);
  let lastError = null;
  for (const attempt of cliAttempts(key, prompt)) {
    try {
      const res = await runCommand(bin, attempt.args, attempt.input);
      const text = (res.stdout || '').trim();
      if (!text) throw new Error('빈 응답');
      if (isCliHelpOutput(text)) throw new Error('CLI가 인자를 거부하고 도움말을 출력했습니다');
      return text;
    } catch (err) {
      lastError = err;
      // 시간 초과는 방식만 바꿔 다시 걸어도 같은 시간이 또 걸린다 — 바로 알린다
      if (/시간 초과/.test(String(err?.message || ''))) throw err;
      console.log(`[${key}] ${attempt.label} 전달 실패: ${String(err?.message || err).slice(0, 140)}`);
    }
  }
  throw lastError || new Error(`${key} 응답 없음`);
}

/* ── Gemini REST API 직접 호출 ── */

const GEMINI_DEFAULT_SYSTEM =
  '너는 한국어로 짧고 실행 가능한 결과를 쓰는 마케팅 파트너다. 마크다운으로 답한다.';
const GEMINI_KANJI_SYSTEM =
  '너는 일본어·한국어 학습 데이터 검수자다. 지시한 JSON 형식만 출력하고 다른 말은 하지 않는다.';

/** `{candidates:[{content:{parts:[{text}]}}]}` 에서 텍스트만 뽑는다 */
function geminiAnswerText(raw) {
  let json = null;
  try {
    json = JSON.parse(raw);
  } catch {
    /* 본문이 JSON 이 아니면 아래에서 오류로 알린다 */
  }
  const parts = json?.candidates?.[0]?.content?.parts || [];
  const text = parts
    .map((p) => (typeof p?.text === 'string' ? p.text : ''))
    .join('')
    .trim();
  if (text) return text;
  const reason = json?.promptFeedback?.blockReason || json?.candidates?.[0]?.finishReason;
  if (reason) throw new Error(`Gemini 응답이 비었습니다 (${reason}) — ${String(raw).slice(0, 200)}`);
  throw new Error(`Gemini 응답이 비었습니다 — ${String(raw).slice(0, 200)}`);
}

/* 기본 모델이 내려가면(404 NOT_FOUND) 다음 후보로 넘어간다 — 구글의 모델 이름 변경 대응
 *   2026-12-02 새벽 2차 교차검수에서 실제로 난 오류:
 *   404 NOT_FOUND: This model models/gemini-2.0-flash is no longer available. Please update your code to use
 *   a newer model for the latest features and improvements.
 *   → 후보 목록의 꼬리(gemini-2.0-flash)가 이미 2026-06-01 에 종료된 모델이라, 앞 후보들이 한도로 막히면
 *     마지막에 이 404 만 남아 진짜 원인을 가렸다. 후보 목록은 이제 살아 있는 모델만 담는다.
 * 후보 목록·순서는 lib/gemini-retry.mjs 의 GEMINI_MODEL_FALLBACKS 하나만 고친다.
 */
const geminiModelMissing = (res) => !!res && modelUnavailable({ status: res.status, raw: res.raw });

/* 무료 티어 일일 한도가 다 된 모델은 태평양 자정까지 다시 부르지 않는다
 *   (배치마다 429 를 한 번씩 맞고 다른 모델로 넘어가면, 하루 46·109배치에서 수백 번을 헛으로 부른다) */
const geminiQuotaDead = new Map();
const geminiQuotaDeadToday = (modelName) => geminiQuotaDead.get(modelName) === pacificDayKey();

/** 이번 호출에서 시도할 모델 목록 — 첫 번째가 요청한 모델, 뒤는 막혔을 때 넘어갈 다음 후보.
 *   · GEMINI_MODEL 을 직접 지정했으면 그 모델만 쓴다 (구글이 내린 모델을 지정했을 때만 후보 순환으로 되돌린다). */
const geminiModelsFor = (requested) => geminiModelChain(requested, { explicit: process.env.GEMINI_MODEL || '' });

/**
 * Gemini 를 REST API 로 직접 부른다 (gemini.cmd · cmd.exe · TTY 없이).
 *
 * 1) `generativelanguage.googleapis.com/v1beta/models/<model>:generateContent`
 * 2) 401/403 이면서 `API_KEY_SERVICE_BLOCKED`/`ACCESS_TOKEN_TYPE_UNSUPPORTED`(또는 `AQ.` 키)면
 *    `aiplatform.googleapis.com/v1/publishers/google/models/<model>:generateContent` 로 한 번 더
 *    (이때 contents 에 `role: 'user'` 를 붙인다 — Vertex 형식)
 * 3) 둘 다 실패하면 어느 쪽이 어떤 본문으로 거절했는지 그대로 남긴다.
 * 4) 404 NOT_FOUND · 400(모델 이름이 없거나 지원하지 않음 — 모델을 가리키는 400) · 429(무료 티어 한도)
 *    · 503(과부하)이면 다음 모델로 넘어간다. 404·400 이면 기다리지 않고 바로 넘어간다.
 *    (GEMINI_MODEL 로 직접 지정한 모델도 이미 종료된 모델이면 순환으로 되돌린다)
 */
async function askGeminiApi(prompt, opts = {}) {
  const key = geminiApiKey();
  if (!key) throw new Error('GEMINI_API_KEY 없음');
  const model = opts.model || geminiModel();
  const generationConfig = { temperature: opts.temperature ?? 0.7 };
  if (opts.maxTokens) generationConfig.maxOutputTokens = opts.maxTokens;
  if (opts.jsonMode) generationConfig.responseMimeType = 'application/json';
  const system = opts.system === null ? '' : opts.system || GEMINI_DEFAULT_SYSTEM;
  const bodyFor = (withRole) => {
    // opts.parts — 연상그림 검수처럼 그림(inlineData)을 같이 보낼 때 텍스트 뒤에 이어 붙인다
    const extra = Array.isArray(opts.parts) ? opts.parts : [];
    const body = {
      contents: [{ ...(withRole ? { role: 'user' } : {}), parts: [{ text: prompt }, ...extra] }],
      generationConfig,
    };
    if (system) body.systemInstruction = { parts: [{ text: system }] };
    return body;
  };
  const boom = (message, extra = null) => {
    // 태스크 로그는 120자에서 잘린다 — 원문은 브릿지 콘솔에 그대로 남긴다
    console.log(`[gemini] ${message}`);
    const err = new Error(message);
    if (extra) Object.assign(err, extra);
    return err;
  };
  const post = async (url, withRole) => {
    // 배치 사이 최소 간격 (무료 티어 RPM 보호) — 첫 호출은 기다리지 않는다
    await geminiPacer.waitTurn(geminiMinIntervalMs());
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(bodyFor(withRole)),
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(CLI_TIMEOUT) : undefined,
    });
    const raw = await res.text().catch(() => '');
    return {
      ok: res.ok,
      status: res.status,
      raw,
      headers: { 'retry-after': (res.headers && res.headers.get && res.headers.get('retry-after')) || '' },
    };
  };

  /** 404(모델 없음) · 429·503(다음 모델로 넘기라는 표시)를 그대로 판별한다 */
  const responseFlags = (res) => {
    const extra = {};
    if (geminiModelMissing(res)) extra.modelMissing = true;
    if (res?.modelExhausted) extra.modelExhausted = true;
    if (res?.modelExhausted && res?.dailyQuota) extra.dailyQuota = true;
    if (res?.status) extra.status = res.status;
    return Object.keys(extra).length ? extra : null;
  };

  /**
   * 한 주소를 부르되 429·503 이면 구글이 알려 준 시간만큼 실제로 기다렸다 다시 부른다.
   *   · 기다리면 풀리는 것(RPM·잠깐의 과부하) → 같은 모델로 재시도
   *   · 기다려도 안 되는 것(일일 할당량·60초 넘는 요구·재시도 소진) → modelExhausted 를 달아 돌려준다
   *     (부른 쪽이 다음 모델 후보로 넘어간다)
   */
  const send = async (url, withRole, modelName) => {
    const maxAttempts = geminiRetryAttempts();
    const maxDelayMs = geminiRetryMaxMs();
    let res = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        res = await post(url, withRole);
      } catch (err) {
        throw boom(`Gemini API 연결 실패 (${url}) — ${String(err?.message || err)}`);
      }
      if (res.ok) return res;
      const plan = retryPlan({ status: res.status, headers: res.headers, raw: res.raw, attempt, maxAttempts, maxDelayMs });
      if (plan.retry) {
        console.log(
          `[gemini] ${modelName} ${res.status} — ${plan.reason === 'told' ? '구글이 알려준' : '지수 백오프'} ${(plan.delayMs / 1000).toFixed(1)}초 기다렸다 다시 시도 (${attempt + 1}/${maxAttempts})`,
        );
        await sleep(plan.delayMs);
        continue;
      }
      if (plan.failover) res.modelExhausted = true;
      // '하루치(per day)' 한도만 오늘 하루 죽은 모델로 기억한다. 분당(RPM) 429 는 잠깐 뒤에 살아난다
      if (plan.failover && plan.reason === 'quota' && isQuotaExhausted({ status: res.status, raw: res.raw })) {
        res.dailyQuota = true;
      }
      return res;
    }
    return res;
  };

  // 한 모델로 부른다: AI Studio → (권한 거절이면) Vertex — 두 주소 모두 429·503 재시도를 거친다
  const attemptModel = async (modelName) => {
    const studioUrl = `${geminiApiBase()}/v1beta/models/${modelName}:generateContent`;
    const first = await send(studioUrl, false, modelName);
    if (first.ok) {
      const text = geminiAnswerText(first.raw);
      console.log(`[gemini] Gemini API (${modelName}) 응답 ${text.length}자`);
      return text;
    }

    const blocked = /API_KEY_SERVICE_BLOCKED|ACCESS_TOKEN_TYPE_UNSUPPORTED/i.test(first.raw);
    if ((first.status === 401 || first.status === 403) && (blocked || /^AQ\./.test(key))) {
      const vertexUrl = `${geminiVertexBase()}/v1/publishers/google/models/${modelName}:generateContent`;
      const second = await send(vertexUrl, true, modelName);
      if (second.ok) {
        const text = geminiAnswerText(second.raw);
        console.log(`[gemini] Gemini API (${modelName}) Vertex 경로로 응답 ${text.length}자`);
        return text;
      }
      throw boom(
        `Gemini API 실패 — AI Studio(${studioUrl}) ${first.status}: ${first.raw.slice(0, 400)} / Vertex(${vertexUrl}) ${second.status}: ${second.raw.slice(0, 400)}`,
        responseFlags(second) || responseFlags(first),
      );
    }
    throw boom(
      `Gemini API ${first.status} (AI Studio ${studioUrl}): ${first.raw.slice(0, 400)}`,
      responseFlags(first),
    );
  };

  // 오늘 이미 일일 한도가 끝난 모델은 건너뛴다 (태평양 자정에 다시 살아난다)
  const chain = geminiModelsFor(model);
  const rest = chain.filter((m) => !geminiQuotaDeadToday(m));
  const models = rest.length ? rest : chain;
  if (rest.length < chain.length) {
    console.log(`[gemini] 오늘 한도가 끝난 모델 ${chain.length - rest.length}개는 건너뜁니다 — ${chain.filter(geminiQuotaDeadToday).join(', ')}`);
  }
  const { value } = await runWithModelFallback(models, attemptModel, {
    onSkip: ({ model: dead, reason, next, error }) => {
      if (reason === 'exhausted' && error?.dailyQuota) geminiQuotaDead.set(dead, pacificDayKey());
      console.log(
        `[gemini] ${dead} 모델을 쓸 수 없습니다 (${reason === 'missing' ? '404·400 모델 없음' : '429·503 재시도·모델 순환'}) — ${next} 로 다시 시도`,
      );
    },
  });
  return value;
}

/** Gemini 를 쓸 수 없는 이유 — 태스크 로그·보고서에 그대로 싣는다 */
function geminiUnavailableReason() {
  if (DRY) return 'dry-run 모드';
  if (geminiApiReady() || clis.gemini.installed) return '';
  return clis.gemini.detail ? `GEMINI_API_KEY 없음 · ${clis.gemini.detail}` : 'GEMINI_API_KEY 없음 · Gemini CLI 미설치';
}

async function askOpenAI(prompt, opts = {}) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('OPENAI_API_KEY 없음');
  const body = {
    model: opts.model || OPENAI_MODEL,
    messages: [
      {
        role: 'system',
        content:
          opts.system || '너는 한국어로 짧고 실행 가능한 결과를 쓰는 마케팅 파트너다. 마크다운으로 답한다.',
      },
      { role: 'user', content: opts.content || prompt },
    ],
    temperature: opts.temperature ?? 0.7,
  };
  if (opts.maxTokens) body.max_tokens = opts.maxTokens;
  if (opts.jsonMode) body.response_format = { type: 'json_object' };
  const res = await fetch(`${OPENAI_API_BASE}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
    signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(CLI_TIMEOUT) : undefined,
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

/* ───────────── 빛나는 일본어 한자·예문 교차검수 (N5~N1) ─────────────
 *
 *  kangbitna90/kirakiranihongo 의 data 를 그대로 읽어
 *  한자 표제어·음독·훈독·한국어 뜻·훈·예문·후리가나·예문 번역을
 *  제미나이(Gemini CLI)와 챗지피티(OpenAI API)에게 '같은 배치'로 보내 교차검수한다.
 *
 *  · 데이터: 로컬 클론(KANJI_DATA_DIR) → 캐시(bridge/cache/kanji) → GitHub raw 순
 *  · 배치: JLPT 레벨별로 나누고 KANJI_BATCH_SIZE(기본 50)자씩 호출 (전수 검수)
 *  · 결과: 두 모델이 함께 지적한 항목과 한쪽만 지적한 항목을 나눠 마크다운 한 장으로
 */
const KANJI_LEVEL_LABEL = { 1: 'N1', 2: 'N2', 3: 'N3', 4: 'N4', 5: 'N5' };
const KANJI_LEVEL_ORDER = [5, 4, 3, 2, 1];
const KANJI_SELFTEST = process.argv.includes('--kanji-selftest');
const KANJI_MOCK = KANJI_SELFTEST || /^(1|true|yes|on)$/i.test(String(process.env.KANJI_MOCK_AGENTS || ''));
const KANJI_DATA = {
  repo: String(process.env.KANJI_REPO || 'kangbitna90/kirakiranihongo').trim(),
  branch: String(process.env.KANJI_BRANCH || 'main').trim(),
  dataPath: 'data',
  cacheDir: process.env.KANJI_CACHE_DIR
    ? path.resolve(process.env.KANJI_CACHE_DIR)
    : path.join(__dirname, 'cache', 'kanji'),
  localDirs: /^(1|true|yes|on)$/i.test(String(process.env.KANJI_FORCE_REMOTE || ''))
    ? []
    : [
        process.env.KANJI_DATA_DIR,
        path.join(__dirname, '..', '..', 'kirakiranihongo', 'data'),
        path.join(process.cwd(), 'kirakiranihongo', 'data'),
        'C:\\클로드코드_\\kanji_site\\data',
        'C:/클로드코드_/kanji_site/data',
        path.join(__dirname, '..', '..', 'kanji-warrior-game', 'kanji_site', 'data'),
        path.join(process.cwd(), 'kanji-warrior-game', 'kanji_site', 'data'),
      ]
        .filter(Boolean)
        .map((p) => path.resolve(String(p))),
  batchSize: Math.min(120, Math.max(5, Number(process.env.KANJI_BATCH_SIZE || 50) || 50)),
  indexTtlMs: 6 * 60 * 60 * 1000,
  charTtlMs: 7 * 24 * 60 * 60 * 1000,
};

/**
 * 지시문에서 레벨 범위(`N5~N1`, `N5-N1`, `N5 ~ N1`, `N5부터 N1`)를 펼친다.
 * 범위를 먼저 처리하고, 범위에 들어가지 않은 단일 레벨(`N3`)만 따로 더한다.
 */
const KANJI_LEVEL_RANGE_RE = /N\s*([1-5])\s*(?:~|～|〜|-|‐|–|—|−|부터|에서)\s*(?:N\s*)?([1-5])(?![0-9])/gi;

function expandKanjiLevels(text) {
  const levels = new Set();
  for (const m of text.matchAll(KANJI_LEVEL_RANGE_RE)) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    for (let level = lo; level <= hi; level += 1) levels.add(level);
  }
  for (const m of text.matchAll(/\bN\s*([1-5])\b/gi)) levels.add(Number(m[1]));
  return levels;
}

/** 지시문에서 레벨 필터(N5 등)와 배치 크기(배치 40자, 40자씩)를 읽는다 */
function parseKanjiRequest(prompt) {
  const text = String(prompt || '');
  const levels = expandKanjiLevels(text);
  if (!levels.size) {
    for (const n of String(process.env.KANJI_LEVELS || '').match(/[1-5]/g) || []) levels.add(Number(n));
  }
  const batchMatch =
    /(?:배치|한\s*번에|batch)\s*([0-9]{1,3})\s*(?:자|개|건|char)?/i.exec(text) || /([0-9]{2,3})\s*자씩/.exec(text);
  const batchSize = batchMatch
    ? Math.min(120, Math.max(5, Number(batchMatch[1]) || KANJI_DATA.batchSize))
    : KANJI_DATA.batchSize;
  const list = levels.size ? KANJI_LEVEL_ORDER.filter((l) => levels.has(l)) : KANJI_LEVEL_ORDER.slice();
  // 다섯 레벨을 모두 고른 것은 좁힌 것이 아니다 (`N5~N1` → 전수)
  const filtered = levels.size > 0 && list.length < KANJI_LEVEL_ORDER.length;
  return { levels: list, batchSize, filtered };
}

const kanjiRawUrl = (rel) =>
  `https://raw.githubusercontent.com/${KANJI_DATA.repo}/${KANJI_DATA.branch}/${KANJI_DATA.dataPath}/${rel}`;

/** 문자열 안의 { } 짝을 지켜가며 첫 JSON 오브젝트를 잘라낸다 */
function extractJsonObject(text, from) {
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = from; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return text.slice(from, i + 1);
    }
  }
  return null;
}

async function fileAgeMs(full) {
  try {
    const st = await fs.stat(full);
    return Date.now() - st.mtimeMs;
  } catch {
    return Infinity;
  }
}

/** 로컬 클론 → 신선한 캐시 → GitHub raw(캐시 저장) → 오래된 캐시 순으로 읽는다 */
async function readKanjiFile(rel, ttlMs) {
  for (const dir of KANJI_DATA.localDirs) {
    const full = path.join(dir, rel);
    try {
      const text = await fs.readFile(full, 'utf8');
      if (text && text.trim()) return { text, source: `local:${full}` };
    } catch {
      /* try next */
    }
  }
  const cachePath = path.join(KANJI_DATA.cacheDir, rel);
  if ((await fileAgeMs(cachePath)) < ttlMs) {
    try {
      return { text: await fs.readFile(cachePath, 'utf8'), source: 'cache' };
    } catch {
      /* fall through */
    }
  }
  await fs.mkdir(path.dirname(cachePath), { recursive: true }).catch(() => {});
  let lastError = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(kanjiRawUrl(rel), {
        headers: { 'User-Agent': 'bna-ai-office-bridge' },
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (!text || !text.trim()) throw new Error('빈 파일');
      await fs.writeFile(cachePath, text, 'utf8').catch(() => {});
      return { text, source: 'github' };
    } catch (err) {
      lastError = String(err?.message || err);
      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
    }
  }
  try {
    return { text: await fs.readFile(cachePath, 'utf8'), source: 'cache(stale)' };
  } catch {
    return { text: null, source: `가져오기 실패: ${lastError}` };
  }
}

const KANJI_CHAR_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;

function parseKanjiIndex(text) {
  const at = text.indexOf('window.K=');
  if (at < 0) throw new Error('index.js 형식이 다릅니다 (window.K 없음)');
  const start = text.indexOf('[', at);
  const end = text.lastIndexOf(']');
  if (start < 0 || end <= start) throw new Error('index.js 에서 한자 배열을 찾지 못했습니다');
  const raw = JSON.parse(text.slice(start, end + 1));
  if (!Array.isArray(raw)) throw new Error('index.js 한자 배열이 배열이 아닙니다');
  const out = [];
  for (const e of raw) {
    if (!Array.isArray(e) || typeof e[0] !== 'string') continue;
    const level = Number(e[1]);
    if (!Number.isInteger(level) || level < 1 || level > 5) continue;
    out.push({
      c: e[0],
      level,
      strokes: Number(e[2]) || 0,
      on: Array.isArray(e[3]) ? e[3].filter(Boolean).map(String) : [],
      kun: Array.isArray(e[4]) ? e[4].filter(Boolean).map(String) : [],
      ko: Array.isArray(e[5]) ? e[5].filter(Boolean).map(String) : [],
      hun: Array.isArray(e[6]) ? e[6].filter(Boolean).map(String) : [],
      // e[7] = 그림 조각(부품) 목록 — 연상그림 검수가 '해설에 있는 조각'을 대조할 때 쓴다
      parts: Array.isArray(e[7]) ? e[7].filter(Boolean).map(String) : [],
      examples: [],
      exampleError: '',
    });
  }
  return out;
}

function normalizeKanjiExample(x) {
  const words = (Array.isArray(x?.w) ? x.w : [])
    .map((pair) => {
      if (!Array.isArray(pair)) return String(pair || '');
      const [surface, reading] = pair;
      return reading ? `${surface}(${reading})` : String(surface || '');
    })
    .filter(Boolean);
  const tokens = Array.isArray(x?.ja) ? x.ja : [];
  let missing = 0;
  const ja = tokens
    .map((pair) => {
      if (!Array.isArray(pair)) return String(pair || '');
      const [surface, reading] = pair;
      const text = String(surface || '');
      if (KANJI_CHAR_RE.test(text) && !String(reading || '').trim()) missing += 1;
      return reading ? `${text}(${reading})` : text;
    })
    .join('');
  return {
    word: words.join(''),
    type: x?.t === 'kun' ? '훈독' : '음독',
    ko: String(x?.ko || '').trim(),
    ja,
    kor: String(x?.kor || '').trim(),
    missing,
  };
}

function parseKanjiCharFile(text) {
  const brace = text.indexOf('{');
  if (brace < 0) return [];
  const json = extractJsonObject(text, brace);
  if (!json) return [];
  const obj = JSON.parse(json);
  const list = Array.isArray(obj?.x) ? obj.x : [];
  return list.map(normalizeKanjiExample).filter((ex) => ex.ja || ex.word);
}

async function loadKanjiIndex(task) {
  const res = await readKanjiFile('index.js', KANJI_DATA.indexTtlMs);
  if (!res.text) throw new Error(`한자 index.js 를 읽지 못했습니다 — ${res.source}`);
  const entries = parseKanjiIndex(res.text);
  if (!entries.length) throw new Error('index.js 에서 한자를 하나도 읽지 못했습니다');
  if (task) log(task, 'system', `한자 목록 읽음 — ${entries.length.toLocaleString('ko-KR')}자 (${res.source})`);
  return { entries, source: res.source };
}

/** 각 한자의 예문(k/<코드포인트>.js)을 6개씩 동시에 받아 붙인다. 한 번에 실패한 것은 마지막에 한 번 더 시도한다. */
async function attachKanjiExamples(items, task) {
  const total = items.length;
  let done = 0;
  let failed = 0;
  const grab = async (item) => {
    const rel = `k/${item.c.codePointAt(0).toString(16)}.js`;
    const res = await readKanjiFile(rel, KANJI_DATA.charTtlMs);
    if (!res.text) {
      item.exampleError = res.source;
      return false;
    }
    try {
      item.examples = parseKanjiCharFile(res.text);
      item.exampleError = '';
      return true;
    } catch (err) {
      item.exampleError = `예문 파싱 실패: ${String(err?.message || err).slice(0, 80)}`;
      return false;
    }
  };
  const runPool = async (list, workers) => {
    const queue = list.slice();
    await Promise.all(
      Array.from({ length: workers }, async () => {
        for (;;) {
          const item = queue.shift();
          if (!item) return;
          const ok = await grab(item);
          if (ok) done += 1;
          else failed += 1;
          if ((done + failed) % 500 === 0) log(task, 'system', `예문 데이터 준비 ${done + failed}/${total}자`);
        }
      }),
    );
  };
  await runPool(items, 6);
  const retry = items.filter((it) => it.exampleError);
  if (retry.length) {
    log(task, 'system', `예문 ${retry.length}자를 한 번 더 받아봅니다`);
    done = 0;
    failed = 0;
    await runPool(retry, 3);
    done = items.length - retry.filter((it) => it.exampleError).length;
    failed = items.length - done;
  }
  return { done, failed, total };
}

function kanjiItemText(item, idx) {
  const lines = [`### ${idx}) ${item.c} — ${KANJI_LEVEL_LABEL[item.level] || '기타'}, ${item.strokes}획`];
  lines.push(`음독: ${item.on.join(', ') || '없음'} / 훈독: ${item.kun.join(', ') || '없음'}`);
  lines.push(`한국어 뜻: ${item.ko.join(', ') || '없음'} / 훈: ${item.hun.join(', ') || '없음'}`);
  if (item.examples.length) {
    lines.push('예문:');
    item.examples.forEach((ex, n) => {
      lines.push(`${n + 1}) ${ex.word} = ${ex.ko || '(뜻 없음)'} [${ex.type}]`);
      lines.push(`   일본어: ${ex.ja}`);
      lines.push(`   한국어: ${ex.kor || '(번역 없음)'}`);
    });
  } else {
    lines.push(`예문: ${item.exampleError ? '불러오지 못함' : '없음'}`);
  }
  return lines.join('\n');
}

const KANJI_CHECK_RULES = `검수 항목
(a) 한자 표기 — 표제 한자나 예문 속 한자가 잘못된 글자이거나 다른 글자와 뒤섞인 경우
(b) 읽기 — 음독·훈독, 예문의 후리가나(괄호 안 히라가나)가 표준과 다르거나 빠진 경우
(c) 뜻·번역 — 한국어 뜻·훈, 예문의 한국어 번역이 오역이거나 어색한 경우
(d) 예문 — 문법 오류, 비문, 일본어로 부자연스러운 문장

판정 기준은 일본 상용한자표·KANJIDIC2·표준 일본어 문법이다. 확실한 것만 findings 에 넣고, 취향이나 다른 표현 제안은 넣지 않는다.
데이터에 없는 정보를 새로 만들어내지 않는다. 확인한 한자는 checked 에 빠짐없이 적는다.

출력은 아래 JSON 하나만. 코드펜스·설명·인사말 금지.
{"checked":["日"],"findings":[{"c":"日","field":"kanji|reading|meaning|example","where":"음독","problem":"틀린 내용 한 문장","fix":"고칠 값","confidence":"high|mid|low"}]}
findings 가 없으면 "findings":[] 만 출력한다.`;

function kanjiBatchPrompt(stage, items, meta) {
  const who = stage === 'gemini' ? '제미나이' : '챗지피티';
  return `너는 일본어 학습 앱 '빛나는 일본어 · キラキラ日本語'의 데이터 검수 담당 ${who}다.
아래는 앱이 실제로 보여주는 ${meta.levelLabel} 한자 데이터 ${items.length}자다. (${meta.levelLabel} ${meta.levelTotal}자 중 ${meta.index}/${meta.count}번째 묶음 · 이번 검수 전체 ${meta.total.toLocaleString('ko-KR')}자)
${KANJI_CHECK_RULES}

--- 검수 대상 데이터 ---
${items.map((it, i) => kanjiItemText(it, i + 1)).join('\n\n')}
--- 데이터 끝 ---

이제 위 ${items.length}자 전부를 검수하고 JSON 만 출력해라.`;
}

function normalizeKanjiField(value) {
  const s = String(value || '').toLowerCase();
  if (/kanji|표기|글자|character|glyph/.test(s)) return '표기';
  if (/read|reading|음독|훈독|읽|후리가나|furigana|yomi|かな/.test(s)) return '읽기';
  if (/mean|뜻|번역|의미|translat|korean/.test(s)) return '뜻·번역';
  if (/example|예문|문장|문법|grammar|sentence/.test(s)) return '예문';
  return '기타';
}

function normalizeKanjiConfidence(value) {
  const s = String(value || '').toLowerCase();
  if (/high|높|확실/.test(s)) return '높음';
  if (/low|낮|불확/.test(s)) return '낮음';
  return '중간';
}

function normalizeKanjiFinding(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const charRaw = String(raw.c ?? raw.char ?? raw.kanji ?? raw.character ?? '').trim();
  const c = [...charRaw].find((ch) => KANJI_CHAR_RE.test(ch)) || '';
  const problem = String(raw.problem ?? raw.issue ?? raw.content ?? raw.note ?? '').trim();
  if (!c || !problem) return null;
  return {
    c,
    field: normalizeKanjiField(raw.field ?? raw.category ?? raw.type),
    where: String(raw.where ?? raw.location ?? '').slice(0, 40),
    problem: problem.slice(0, 300),
    fix: String(raw.fix ?? raw.suggestion ?? raw.correct ?? '').slice(0, 200),
    confidence: normalizeKanjiConfidence(raw.confidence),
  };
}

/** 코드펜스·군더더기가 섞인 응답에서 JSON 만 뽑아 findings/checked 로 바꾼다 */
function parseKanjiAnswer(text) {
  const raw = String(text || '');
  const cleaned = raw
    .replace(/^\s*```[a-zA-Z]*\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const tryParse = (src) => {
    const at = src.indexOf('{');
    if (at < 0) return null;
    const json = extractJsonObject(src, at);
    if (!json) return null;
    try {
      return JSON.parse(json);
    } catch {
      return null;
    }
  };
  const obj = tryParse(cleaned) || tryParse(raw);
  if (!obj) throw new Error(`JSON 응답을 해석하지 못했습니다 — ${raw.replace(/\s+/g, ' ').slice(0, 120)}`);
  const findings = (Array.isArray(obj.findings) ? obj.findings : [])
    .map(normalizeKanjiFinding)
    .filter(Boolean)
    .slice(0, 200);
  const checked = (Array.isArray(obj.checked) ? obj.checked : [])
    .map((c) => String(c).trim())
    .filter((c) => c && KANJI_CHAR_RE.test(c))
    .slice(0, 500);
  return { findings, checked };
}

function buildKanjiBatches(items, size) {
  const batches = [];
  for (const level of KANJI_LEVEL_ORDER) {
    const list = items.filter((it) => it.level === level);
    const count = Math.ceil(list.length / size);
    for (let i = 0; i < list.length; i += size) {
      batches.push({
        level,
        levelLabel: KANJI_LEVEL_LABEL[level],
        items: list.slice(i, i + size),
        index: i / size + 1,
        count,
      });
    }
  }
  return batches;
}

async function runKanjiModelText(model, prompt) {
  if (model === 'gemini') {
    if (geminiApiReady()) {
      // 키가 있으면 CLI 는 부르지 않는다 — 윈도우 gemini.cmd 회귀(종료 코드 1)를 원천적으로 피한다
      const text = await askGeminiApi(prompt, {
        system: GEMINI_KANJI_SYSTEM,
        temperature: 0.1,
        maxTokens: 4000,
        jsonMode: true,
      });
      parseKanjiAnswer(text); // JSON 이 아니면 배치를 나눠 다시 시도하는 경로로 넘긴다
      return text;
    }
    const bin = clis.gemini.path || process.env.GEMINI_CMD || 'gemini';
    const attempts = geminiAttempts(prompt);
    let lastError = 'Gemini CLI 응답 없음';
    let emptyAnswer = '';
    const failures = [];
    for (const attempt of attempts) {
      try {
        const res = await runCommand(bin, attempt.args, attempt.input);
        const text = (res.stdout || '').trim();
        if (!text) throw new Error('빈 응답');
        const parsed = parseKanjiAnswer(text); // JSON 형식이 아니면 다음 방식으로
        if (parsed.checked.length || parsed.findings.length) {
          console.log(`[gemini] ${attempt.label} 방식으로 지시 전달 (${text.length}자 응답)`);
          return text;
        }
        // JSON이지만 아무것도 못 본 응답 — 다른 전달 방식으로 한 번 더 시도한다
        emptyAnswer = text;
        lastError = '내용이 빈 응답 (지시가 전달되지 않았을 수 있음)';
        failures.push(`${attempt.label}: ${lastError}`);
        console.log(`[gemini] ${attempt.label} 전달 결과가 비어 있음 — 다음 방식 시도`);
      } catch (err) {
        lastError = String(err?.message || err);
        failures.push(`${attempt.label}: ${lastError.slice(0, 200)}`);
        console.log(`[gemini] ${attempt.label} 전달 실패: ${lastError.slice(0, 120)}`);
      }
    }
    if (emptyAnswer) return emptyAnswer;
    // 마지막 오류만 보이면 첫 방식이 왜 실패했는지 알 수 없다 — 시도별 오류를 모두 남긴다
    throw new Error(failures.length ? failures.join(' / ') : lastError);
  }
  return askOpenAI(prompt, {
    system: GEMINI_KANJI_SYSTEM,
    temperature: 0.1,
    maxTokens: 4000,
    jsonMode: true,
  });
}

/** 셀프테스트용 가짜 모델 — JSON 파싱·병합·보고서 경로를 실제와 같게 지나간다 */
function mockKanjiAnswer(model, items) {
  const findings = [];
  for (const it of items) {
    const cp = it.c.codePointAt(0);
    if (cp % 7 === 0) {
      findings.push({
        c: it.c,
        field: 'reading',
        where: '음독',
        problem: '(셀프테스트) 음독 표기를 확인해야 합니다',
        fix: '-',
        confidence: 'mid',
      });
    }
    if (model === 'gpt' && cp % 11 === 0) {
      findings.push({
        c: it.c,
        field: 'meaning',
        where: '한국어 뜻',
        problem: '(셀프테스트) 한국어 뜻을 확인해야 합니다',
        fix: '-',
        confidence: 'low',
      });
    }
    if (model === 'gemini' && cp % 13 === 0) {
      findings.push({
        c: it.c,
        field: 'example',
        where: '예문',
        problem: '(셀프테스트) 예문을 확인해야 합니다',
        fix: '-',
        confidence: 'low',
      });
    }
  }
  return '```json\n' + JSON.stringify({ checked: items.map((it) => it.c), findings }) + '\n```';
}

/** 한 배치를 한 모델에 보낸다. 실패하면 큰 배치만 둘로 나눠 한 번 더 시도한다. */
let mockKanjiCalls = 0;

/** 배치 실패가 '429·503 로 막힌' 것인지 — 내부 재시도·모델 폴백을 다 지나온 오류만 여기에 걸린다 */
function kanjiBlockedError(message) {
  const s = String(message || '');
  return /\b429\b|\b503\b|RESOURCE_EXHAUSTED|UNAVAILABLE|quota|overloaded|과부하|한도/i.test(s);
}
async function runKanjiBatchOnce(model, batch, meta, task, depth = 0) {
  const requested = batch.items.map((it) => it.c);
  try {
    if (KANJI_MOCK) {
      mockKanjiCalls += 1;
      const failEvery = Number(process.env.KANJI_MOCK_FAIL_EVERY || 0);
      if (failEvery > 0 && mockKanjiCalls % failEvery === 0) throw new Error('(셀프테스트) 일부러 낸 오류');
    }
    const raw = KANJI_MOCK
      ? mockKanjiAnswer(model, batch.items)
      : await runKanjiModelText(model, kanjiBatchPrompt(model, batch.items, meta));
    const parsed = parseKanjiAnswer(raw);
    return {
      ok: true,
      findings: parsed.findings,
      checked: parsed.checked,
      charsRequested: requested,
      charsFailed: [],
      error: '',
      level: batch.levelLabel,
    };
  } catch (err) {
    const message = String(err?.message || err);
    const blocked = kanjiBlockedError(message);
    const quotaAll = !!err?.quotaAll; // 후보 모델 전부 일일 한도 소진 — 다른 배치도 같다
    if (depth < 1 && batch.items.length > 12) {
      log(task, model, `${meta.levelLabel} 배치 ${meta.index} 실패 → 둘로 나눠 다시 시도 (${message.slice(0, 90)})`);
      const mid = Math.ceil(batch.items.length / 2);
      const halves = [batch.items.slice(0, mid), batch.items.slice(mid)].filter((h) => h.length);
      const results = [];
      for (const half of halves) {
        results.push(await runKanjiBatchOnce(model, { ...batch, items: half }, meta, task, depth + 1));
      }
      const failedChars = results.flatMap((r) => (r.ok ? r.charsFailed : r.charsRequested));
      return {
        ok: results.some((r) => r.ok),
        findings: results.flatMap((r) => r.findings || []),
        checked: results.flatMap((r) => r.checked || []),
        charsRequested: requested,
        charsFailed: failedChars,
        error: message,
        // 내부 재시도·모델 폴백을 다 지나고도 429·503 이면 그때만 '막혔다'로 센다
        blocked: blocked && results.every((r) => !r.ok),
        quotaAll,
        level: batch.levelLabel,
      };
    }
    return {
      ok: false,
      findings: [],
      checked: [],
      charsRequested: requested,
      charsFailed: requested,
      error: message,
      blocked,
      quotaAll,
      level: batch.levelLabel,
    };
  }
}

/* ── 보고서 ── */

const kanjiCell = (value) =>
  String(value == null ? '' : value)
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, ' ')
    .trim();

function kanjiAutoChecks(items, exampleFailures) {
  const buckets = new Map();
  const add = (kind, item, detail = '') => {
    if (!buckets.has(kind)) buckets.set(kind, { kind, count: 0, chars: [], detail });
    const b = buckets.get(kind);
    b.count += 1;
    if (b.chars.length < 6) b.chars.push(item.c);
  };
  for (const it of items) {
    if (!it.on.length && !it.kun.length) add('음독·훈독이 모두 비어 있음', it);
    if (!it.ko.length) add('한국어 뜻이 비어 있음', it);
    if (!it.examples.length && !it.exampleError) add('예문 없음 (검수할 예문 자체가 없음)', it);
    for (const ex of it.examples) {
      if (!ex.ko) add('예문 단어의 한국어 뜻 없음', it);
      if (!ex.kor) add('예문 한국어 번역 없음', it);
      if (KANJI_CHAR_RE.test(ex.word) && !ex.word.includes('(')) add('예문 단어 후리가나 없음', it);
      if (ex.missing > 0) add('예문 문장 후리가나 누락', it);
    }
  }
  if (exampleFailures > 0) {
    buckets.set('예문 파일 불러오기 실패', {
      kind: '예문 파일 불러오기 실패',
      count: exampleFailures,
      chars: [],
      detail: '한자 뜻·읽기는 검수했지만 예문은 검수하지 못했습니다',
    });
  }
  return [...buckets.values()].sort((a, b) => b.count - a.count);
}

function buildKanjiReport(ctx) {
  const { def, idx, selected, examples, batches, state, usable, unavailable, merged, auto, elapsedMs, startedAt } =
    ctx;
  const levelInfo = (level) => KANJI_LEVEL_LABEL[level] || '기타';
  const levelRank = (level) => {
    const i = KANJI_LEVEL_ORDER.indexOf(Number(level));
    return i < 0 ? 99 : i;
  };
  const sortRows = (rows) => rows.slice().sort((a, b) => levelRank(a.level) - levelRank(b.level));
  const agreed = sortRows(merged.agreed);
  const single = sortRows(merged.single);
  const perModel = (model) => state[model] || null;
  const modelFindings = (model) => (perModel(model) ? perModel(model).findings.length : 0);
  const responded = (model) => (perModel(model) ? perModel(model).respondedChars.size : 0);
  const unanswered = (model) => (perModel(model) ? perModel(model).unansweredChars : 0);
  const totalFindings = usable.reduce((n, m) => n + modelFindings(m), 0);
  const exampleTotal = selected.reduce((n, it) => n + it.examples.length, 0);
  const withExamples = selected.filter((it) => it.examples.length).length;
  const calls = usable.reduce((n, m) => n + (perModel(m)?.calls || 0), 0);
  const startedLabel = new Date(startedAt)
    .toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' })
    .replace(' ', ' ')
    .slice(0, 16);
  const L = [];

  L.push(
    '> 제미나이(Gemini CLI)와 챗지피티(OpenAI API)가 **같은 한자 데이터 배치**를 각자 검수한 결과를 합쳤습니다. ' +
      '두 모델이 함께 지적한 항목은 **오류 확실**, 한쪽만 지적한 항목은 **확인 필요**로 나눴습니다.',
  );
  L.push('');
  if (unavailable.length) {
    const label = unavailable.map((m) => AGENT_LABEL[m]).join(' · ');
    L.push(`> ⚠️ **${label}는 이번 검수에 참여하지 못했습니다** — 교차 확인 없이 나머지 모델 단독 결과입니다. (사유는 맨 아래 "검수하지 못한 부분")`);
    L.push('');
  }
  const failedCharsAll = usable.reduce((n, m) => n + unanswered(m), 0);
  if (failedCharsAll > 0) {
    L.push(`> ⚠️ **${failedCharsAll.toLocaleString('ko-KR')}자는 모델 응답을 받지 못했습니다** — 실패 배치는 아래에 따로 적었습니다.`);
    L.push('');
  }

  L.push('## 검수 범위');
  L.push('');
  L.push('| 항목 | 내용 |');
  L.push('| --- | --- |');
  L.push(`| 데이터 | \`${KANJI_DATA.repo}\` · \`${KANJI_DATA.dataPath}\` (${KANJI_DATA.branch}) |`);
  L.push(`| 읽은 곳 | ${kanjiCell(idx.source)} |`);
  L.push(
    `| 전체 한자 | ${idx.entries.length.toLocaleString('ko-KR')}자 — ${KANJI_LEVEL_ORDER.filter((l) => idx.entries.some((e) => e.level === l))
      .map((l) => `${KANJI_LEVEL_LABEL[l]} ${idx.entries.filter((e) => e.level === l).length.toLocaleString('ko-KR')}자`)
      .join(' · ')} |`,
  );
  L.push(
    `| 이번 검수 | **${selected.length.toLocaleString('ko-KR')}자**${def.filtered ? ` (지시/설정에 따라 ${def.levels.map(levelInfo).join('·')}만)` : ' (N5~N1 전수)'} |`,
  );
  L.push(`| 예문 | ${exampleTotal.toLocaleString('ko-KR')}개 / 예문 있는 한자 ${withExamples.toLocaleString('ko-KR')}자 |`);
  L.push('| 검수 항목 | (a) 한자 표기 (b) 음독·훈독·후리가나 (c) 한국어 뜻·번역 (d) 예문 문법·자연스러움 |');
  L.push(`| 배치 | ${batches.length}개 (한자 ${def.batchSize}자씩) · 모델 호출 ${calls}회 |`);
  L.push(`| 소요 | 약 ${Math.max(0.1, Math.round((elapsedMs / 60000) * 10) / 10)}분 (${startedLabel} KST 시작) |`);
  L.push('');

  L.push('## 결과 요약');
  L.push('');
  L.push('| 모델 | 배치 완료 | 응답한 한자 | 지적 | 비고 |');
  L.push('| --- | --- | --- | --- | --- |');
  for (const m of ['gemini', 'gpt']) {
    if (!usable.includes(m)) {
      L.push(`| ${AGENT_LABEL[m]} | - | - | - | 미참여 |`);
      continue;
    }
    const st = perModel(m);
    const note = st.stopped ? `중단: ${kanjiCell(st.stopped).slice(0, 60)}` : '정상 완료';
    L.push(
      `| ${AGENT_LABEL[m]} | ${st.okBatches}/${st.batches}${st.failedBatches ? ` (실패 ${st.failedBatches})` : ''} | ${responded(m).toLocaleString('ko-KR')}자 | ${modelFindings(m)}건 | ${note} |`,
    );
  }
  L.push('');
  L.push(`- **두 모델이 함께 지적: ${agreed.length}건** (오류로 봐도 되는 항목)`);
  L.push(`- 한쪽 모델만 지적: ${single.length}건 (확인 필요)`);
  L.push(`- 같은 한자를 서로 다른 항목에서 지적: ${merged.crossField.length}건`);
  L.push(`- 모델 지적 합계: ${totalFindings}건`);
  L.push('');

  L.push('## 두 모델이 함께 지적한 오류');
  L.push('');
  if (!agreed.length) {
    L.push('없습니다. (두 모델이 같은 한자의 같은 항목을 함께 지적한 경우가 없었습니다)');
  } else {
    L.push('| # | 한자 | 레벨 | 항목 | 제미나이 지적 | 챗지피티 지적 | 제안 |');
    L.push('| --- | --- | --- | --- | --- | --- | --- |');
    agreed.slice(0, 300).forEach((row, i) => {
      const g = row.items.gemini || [];
      const p = row.items.gpt || [];
      const gText = g.map((f) => (f.where ? `${f.where}: ` : '') + f.problem).join(' / ');
      const pText = p.map((f) => (f.where ? `${f.where}: ` : '') + f.problem).join(' / ');
      const fix = [...g, ...p].map((f) => f.fix).filter(Boolean)[0] || '';
      L.push(
        `| ${i + 1} | ${row.c} | ${levelInfo(row.level)} | ${row.field} | ${kanjiCell(gText)} | ${kanjiCell(pText)} | ${kanjiCell(fix)} |`,
      );
    });
    if (agreed.length > 300) L.push('', `(위 300건까지만 표시했습니다. 나머지 ${agreed.length - 300}건은 생략)`);
  }
  L.push('');

  L.push('## 한 모델만 지적한 항목 (확인 필요)');
  L.push('');
  if (!single.length) {
    L.push('없습니다.');
  } else {
    L.push('| # | 한자 | 레벨 | 항목 | 지적한 모델 | 지적 내용 | 제안 | 확신 |');
    L.push('| --- | --- | --- | --- | --- | --- | --- | --- |');
    single.slice(0, 400).forEach((row, i) => {
      const model = row.items.gemini ? 'gemini' : 'gpt';
      const f = (row.items[model] || [])[0] || {};
      const text = (f.where ? `${f.where}: ` : '') + (f.problem || '');
      L.push(
        `| ${i + 1} | ${row.c} | ${levelInfo(row.level)} | ${row.field} | ${AGENT_LABEL[model]} | ${kanjiCell(text)} | ${kanjiCell(f.fix || '')} | ${f.confidence || ''} |`,
      );
    });
    if (single.length > 400) L.push('', `(위 400건까지만 표시했습니다. 나머지 ${single.length - 400}건은 생략)`);
  }
  L.push('');

  if (merged.crossField.length) {
    L.push('## 같은 한자를 서로 다른 항목에서 지적');
    L.push('');
    L.push('| 한자 | 레벨 | 제미나이 | 챗지피티 |');
    L.push('| --- | --- | --- | --- |');
    merged.crossField.slice(0, 120).forEach((row) => {
      const gText = row.gemini.map((f) => `${f.field} — ${f.problem}`).join(' / ');
      const pText = row.gpt.map((f) => `${f.field} — ${f.problem}`).join(' / ');
      L.push(`| ${row.c} | ${levelInfo(row.level)} | ${kanjiCell(gText)} | ${kanjiCell(pText)} |`);
    });
    L.push('');
  }

  L.push('## 레벨별 집계');
  L.push('');
  L.push('| 레벨 | 한자 | 예문 | 함께 지적 | 제미나이만 | 챗지피티만 |');
  L.push('| --- | --- | --- | --- | --- | --- |');
  for (const level of KANJI_LEVEL_ORDER) {
    const items = selected.filter((it) => it.level === level);
    if (!items.length) continue;
    const rows = merged.all.filter((r) => r.level === level);
    const both = rows.filter((r) => r.items.gemini && r.items.gpt).length;
    const onlyG = rows.filter((r) => r.items.gemini && !r.items.gpt).length;
    const onlyP = rows.filter((r) => r.items.gpt && !r.items.gemini).length;
    L.push(
      `| ${KANJI_LEVEL_LABEL[level]} | ${items.length.toLocaleString('ko-KR')} | ${items.reduce((n, it) => n + it.examples.length, 0).toLocaleString('ko-KR')} | ${both} | ${onlyG} | ${onlyP} |`,
    );
  }
  L.push('');

  L.push('## 규칙 기반 자동 점검 (모델 없이 확인한 구조 상태)');
  L.push('');
  if (!auto.length) {
    L.push('구조상 비어 있는 항목은 없습니다.');
  } else {
    L.push('| 항목 | 건수 | 예시 한자 |');
    L.push('| --- | --- | --- |');
    auto.forEach((row) => {
      L.push(`| ${kanjiCell(row.kind)} | ${row.count.toLocaleString('ko-KR')} | ${kanjiCell(row.chars.join(' '))} |`);
    });
  }
  L.push('');

  L.push('## 검수하지 못한 부분');
  L.push('');
  if (!unavailable.length && !failedCharsAll && !usable.some((m) => perModel(m)?.stopped)) {
    L.push('- 없습니다. 대상 한자 전부에 대해 두 모델 응답을 받았습니다.');
  } else {
    for (const m of unavailable) {
      const reason =
        m === 'gemini'
          ? DRY
            ? 'dry-run 모드라 제미나이를 부르지 않았습니다'
            : geminiUnavailableReason()
          : DRY
            ? 'dry-run 모드라 OpenAI API를 부르지 않았습니다'
            : 'OPENAI_API_KEY 없음';
      L.push(`- ${AGENT_LABEL[m]}: ${reason}`);
    }
    for (const m of usable) {
      const st = perModel(m);
      if (st?.stopped) L.push(`- ${AGENT_LABEL[m]}: "${kanjiCell(st.stopped).slice(0, 120)}" 로 중단 — 남은 배치 ${st.batchesLeft}개를 검수하지 못했습니다`);
      if (unanswered(m) > 0) L.push(`- ${AGENT_LABEL[m]}: 응답을 받지 못한 한자 ${unanswered(m).toLocaleString('ko-KR')}자 (${st.failedBatches}개 배치 실패)`);
    }
    for (const m of usable) {
      const st = perModel(m);
      if (st?.errors?.length) {
        L.push(`- ${AGENT_LABEL[m]} 마지막 오류: ${kanjiCell(st.errors[st.errors.length - 1]).slice(0, 160)}`);
      }
    }
  }
  L.push('');

  L.push('## 이 검수를 다시 돌리는 방법');
  L.push('');
  L.push('- 사무실에서 `🔍 빛나는 일본어 교차검수` 프리셋을 누르면 같은 방식으로 다시 돕니다.');
  L.push('- 레벨만 좁히려면 지시에 `N1`처럼 레벨을 적습니다. (예: `빛나는 일본어 교차검수 N5 N4`, 범위로는 `N5~N3`)');
  L.push('- 배치 크기는 `배치 40자`처럼 지시문에 적거나 `KANJI_BATCH_SIZE` 환경변수로 바꿉니다 (기본 50자).');
  L.push('- 데이터는 로컬 클론(`KANJI_DATA_DIR`) → `bridge/cache/kanji` → GitHub raw 순으로 읽습니다.');
  L.push('');

  return L.join('\n');
}

/** 두 모델의 findings 를 (한자 + 항목) 기준으로 묶는다 */
function mergeKanjiFindings(state, levelOf) {
  const byKey = new Map();
  for (const model of ['gemini', 'gpt']) {
    const st = state[model];
    if (!st) continue;
    for (const f of st.findings) {
      const key = `${f.c}|${f.field}`;
      const row = byKey.get(key) || { c: f.c, field: f.field, level: levelOf.get(f.c) || null, items: {} };
      if (!row.items[model]) row.items[model] = [];
      row.items[model].push(f);
      byKey.set(key, row);
    }
  }
  const all = [...byKey.values()];
  const agreed = all.filter((r) => r.items.gemini && r.items.gpt);
  const single = all.filter((r) => !r.items.gemini || !r.items.gpt);
  const byChar = new Map();
  for (const r of single) {
    const row = byChar.get(r.c) || { c: r.c, level: r.level, gemini: [], gpt: [] };
    if (r.items.gemini) row.gemini.push(...r.items.gemini);
    if (r.items.gpt) row.gpt.push(...r.items.gpt);
    byChar.set(r.c, row);
  }
  const crossField = [...byChar.values()].filter((r) => r.gemini.length && r.gpt.length);
  return { all, agreed, single, crossField };
}

async function runKanjiCrosscheck(task) {
  const startedAt = Date.now();
  const def = parseKanjiRequest(task.prompt);
  const wanted = ['gemini', 'gpt'].filter((m) => !Array.isArray(task.stages) || !task.stages.length || task.stages.includes(m));
  const available = {
    gemini: KANJI_MOCK || geminiReady(),
    gpt: KANJI_MOCK || (!DRY && !!process.env.OPENAI_API_KEY),
  };
  const usable = wanted.filter((m) => available[m]);
  const unavailable = wanted.filter((m) => !available[m]);

  if (!usable.length) {
    for (const m of wanted) {
      const reason =
        m === 'gemini'
          ? geminiUnavailableReason()
          : DRY
            ? 'dry-run 모드'
            : 'OPENAI_API_KEY 없음';
      task.stageOutputs[m] = dryRunText(m, task.prompt, KANJI_MODE);
      task.warnings.push(reason);
      log(task, m, `${AGENT_LABEL[m]} 실행 불가 — 샘플 응답으로 대체 (${reason})`);
    }
    return null;
  }
  for (const m of unavailable) {
    task.warnings.push(`${AGENT_LABEL[m]} 미참여`);
    log(task, 'system', `${AGENT_LABEL[m]}는 이번 검수에 참여하지 못했습니다 (${m === 'gemini' ? geminiUnavailableReason() : 'OPENAI_API_KEY 없음'})`);
  }

  const idx = await loadKanjiIndex(task);
  const selected = idx.entries.filter((e) => def.levels.includes(e.level));
  if (!selected.length) throw new Error('검수할 한자가 없습니다 — 레벨 지시를 확인해 주세요');
  if (def.filtered) {
    log(task, 'system', `지시/설정에 따라 ${def.levels.map((l) => KANJI_LEVEL_LABEL[l]).join('·')}만 검수합니다 — ${selected.length.toLocaleString('ko-KR')}자`);
  } else {
    log(task, 'system', `N5~N1 전수 검수 — ${selected.length.toLocaleString('ko-KR')}자`);
  }

  const examples = await attachKanjiExamples(selected, task);
  const exampleTotal = selected.reduce((n, it) => n + it.examples.length, 0);
  log(
    task,
    'system',
    `예문 준비 완료 — 예문 있는 한자 ${selected.filter((it) => it.examples.length).length.toLocaleString('ko-KR')}자 / 예문 ${exampleTotal.toLocaleString('ko-KR')}개` +
      (examples.failed ? ` (불러오기 실패 ${examples.failed}자)` : ''),
  );

  const batches = buildKanjiBatches(selected, def.batchSize);
  log(
    task,
    'system',
    `배치 ${batches.length}개 (한자 ${def.batchSize}자씩) — ${usable.map((m) => AGENT_LABEL[m]).join(' · ')} 교차검수 시작`,
  );

  const state = {};
  for (const m of usable) {
    state[m] = {
      batches: 0,
      okBatches: 0,
      failedBatches: 0,
      findings: [],
      checked: new Set(),
      respondedChars: new Set(),
      unansweredChars: 0,
      calls: 0,
      errors: [],
      stopped: '',
      consecutiveFailures: 0,
      otherFailures: 0,
      batchesLeft: 0,
    };
  }
  const absorb = (model, res) => {
    const st = state[model];
    st.batches += 1;
    st.calls += 1;
    if (res.ok) {
      st.okBatches += 1;
      st.consecutiveFailures = 0;
      st.otherFailures = 0;
    } else {
      st.failedBatches += 1;
      if (res.error) st.errors.push(res.error);
      // 429·503 은 askGeminiApi 안에서 이미 여러 번 기다렸다 다른 모델까지 다 부른 뒤다.
      //   그래도 막혔다면 진짜로 막힌 것이므로 그 연속 횟수만 센다 (단발 429·503 로는 멈추지 않는다).
      if (res.blocked) {
        st.consecutiveFailures += 1;
        st.otherFailures = 0;
      } else {
        st.otherFailures += 1;
        st.consecutiveFailures = 0;
      }
      if (st.consecutiveFailures >= 3 && !st.stopped) {
        st.stopped = res.error || '연속된 429·503 막힘';
        log(
          task,
          'system',
          `${AGENT_LABEL[model]}가 429·503 로 연속 3배치가 모두 막혀 중단합니다 (재시도·모델 순환까지 마친 뒤) — ${String(st.stopped).slice(0, 100)}`,
        );
      } else if (st.otherFailures >= 5 && !st.stopped) {
        st.stopped = res.error || '연속 실패 5회';
        log(task, 'system', `${AGENT_LABEL[model]}가 연속 5회 실패해 중단합니다 — ${String(st.stopped).slice(0, 100)}`);
      }
      // 후보 모델의 일일 한도가 전부 끝났으면 다음 배치도 같은 결과다 — 바로 멈춘다
      if (res.quotaAll && !st.stopped) {
        st.stopped = res.error || '후보 모델 전부 일일 한도 소진';
        log(task, 'system', `${AGENT_LABEL[model]}가 후보 모델 일일 한도 소진으로 중단합니다 (태평양 자정에 풀립니다) — ${String(st.stopped).slice(0, 100)}`);
      }
    }
    const failed = new Set(res.charsFailed || []);
    for (const c of res.charsRequested || []) if (!failed.has(c)) st.respondedChars.add(c);
    st.unansweredChars += failed.size;
    for (const f of res.findings || []) st.findings.push({ ...f, level: levelOfItem.get(f.c) || null });
    for (const c of res.checked || []) st.checked.add(c);
  };
  const levelOfItem = new Map(selected.map((it) => [it.c, it.level]));

  let batchesRun = 0;
  for (const batch of batches) {
    const active = usable.filter((m) => !state[m].stopped);
    if (!active.length) break;
    const meta = {
      levelLabel: batch.levelLabel,
      levelTotal: selected.filter((it) => it.level === batch.level).length,
      index: batch.index,
      count: batch.count,
      total: selected.length,
    };
    if (batch.index === 1) {
      log(task, 'system', `${batch.levelLabel} ${selected.filter((it) => it.level === batch.level).length}자 검수 중... (${batch.count}배치, ${def.batchSize}자씩)`);
    }
    log(task, 'system', `${batch.levelLabel} ${batch.items.length}자 검수 중... (배치 ${batch.index}/${batch.count})`);
    const results = await Promise.all(
      active.map(async (m) => ({ model: m, res: await runKanjiBatchOnce(m, batch, meta, task) })),
    );
    for (const { model, res } of results) absorb(model, res);
    batchesRun += 1;
    const summary = results
      .map(({ model, res }) => `${AGENT_LABEL[model]} ${res.ok ? `${res.findings.length}건` : '실패'}`)
      .join(' · ');
    log(task, 'system', `${batch.levelLabel} 배치 ${batch.index}/${batch.count} 완료 — ${summary}`);
  }
  for (const m of usable) {
    const st = state[m];
    st.batchesLeft = Math.max(0, batches.length - st.batches);
    task.realOutputs.add(m);
    log(
      task,
      m,
      `${AGENT_LABEL[m]} 검수 마침 — 배치 ${st.okBatches}/${st.batches} · 지적 ${st.findings.length}건 · 응답 ${st.respondedChars.size.toLocaleString('ko-KR')}자` +
        (st.unansweredChars ? ` · 미응답 ${st.unansweredChars}자` : ''),
    );
  }

  const merged = mergeKanjiFindings(state, levelOfItem);
  const auto = kanjiAutoChecks(selected, examples.failed);
  const body = buildKanjiReport({
    def,
    idx,
    selected,
    examples,
    batches,
    state,
    usable,
    unavailable,
    merged,
    auto,
    elapsedMs: Date.now() - startedAt,
    startedAt,
  });
  const author = usable.includes('gpt') ? 'gpt' : usable[0];
  const stats = {
    chars: selected.length,
    totalChars: idx.entries.length,
    batches: batches.length,
    batchesRun,
    models: Object.fromEntries(
      usable.map((m) => [
        m,
        {
          okBatches: state[m].okBatches,
          failedBatches: state[m].failedBatches,
          findings: state[m].findings.length,
          responded: state[m].respondedChars.size,
          unanswered: state[m].unansweredChars,
          calls: state[m].calls,
        },
      ]),
    ),
    unavailable,
    agreed: merged.agreed.length,
    single: merged.single.length,
    crossField: merged.crossField.length,
    auto: auto.map((r) => ({ kind: r.kind, count: r.count })),
  };
  log(
    task,
    'system',
    `교차검수 완료 — 함께 지적 ${merged.agreed.length}건 · 한쪽만 ${merged.single.length}건 · 대상 ${selected.length.toLocaleString('ko-KR')}자`,
  );
  return { title: '빛나는 일본어 · 한자·예문 교차검수 (N5~N1)', body, author, stats };
}

/* ── 셀프테스트: 모델 없이 데이터 로딩·배치·병합·보고서 전 경로를 확인 ── */
async function kanjiSelftest() {
  const arg = (name, fallback = null) => {
    const i = process.argv.indexOf(`--${name}`);
    return i >= 0 ? process.argv[i + 1] : fallback;
  };
  const levels = arg('levels', '');
  const batch = arg('batch', '');
  const promptArg = arg('prompt', '');
  const prompt = promptArg || ['빛나는 일본어 교차검수', levels, batch ? `배치 ${batch}자씩` : ''].filter(Boolean).join(' ');
  // 지시문 해석만 확인하고 끝난다 (데이터를 읽지 않는다) — 레벨 범위 회귀 테스트용
  if (process.argv.includes('--parse-only')) {
    const def = parseKanjiRequest(prompt);
    console.log(
      `KANJI_PARSE_RESULT ${JSON.stringify({ prompt, levels: def.levels, levelLabels: def.levels.map((l) => KANJI_LEVEL_LABEL[l]), batchSize: def.batchSize, filtered: def.filtered })}`,
    );
    process.exit(0);
  }
  const task = {
    id: 'kanji-selftest',
    prompt,
    title: '한자 교차검수 셀프테스트',
    mode: KANJI_MODE,
    stages: ['gemini', 'gpt'],
    logs: [],
    warnings: [],
    stageOutputs: {},
    realOutputs: new Set(),
    status: 'running',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  const started = Date.now();
  try {
    const res = await runKanjiCrosscheck(task);
    if (!res) throw new Error('셀프테스트가 보고서를 만들지 못했습니다');
    const outPath = arg('report', path.join(OUT_DIR, `kanji-selftest-${Date.now()}.md`));
    await fs.mkdir(path.dirname(outPath), { recursive: true });
    await fs.writeFile(outPath, `# ${res.title}\n\n${res.body}`, 'utf8');
    console.log(
      `KANJI_SELFTEST_RESULT ${JSON.stringify({ ok: true, reportPath: outPath, prompt, ...res.stats, elapsedMs: Date.now() - started })}`,
    );
    process.exit(0);
  } catch (err) {
    console.error(
      `KANJI_SELFTEST_RESULT ${JSON.stringify({ ok: false, error: String(err?.message || err), stack: String(err?.stack || '').split('\n').slice(0, 6) })}`,
    );
    process.exit(1);
  }
}

/* ───────────── 🎨 연상그림 교차검수 (N5~N3) ─────────────
 *
 *  data/index.js (window.K) + pics.js (window.PIC) + img/{hex}.webp 를 읽어
 *  한자 6자와 그림 6장을 한 묶음으로 제미나이(Gemini Vision)와 챗지피티(OpenAI Vision)에
 *  같은 내용으로 보낸다. 결과는 (한자+유형)으로 묶어 '둘 다 지적 = 합의 / 한쪽만 = 확인 필요'로 나뉜다.
 *
 *  · 데이터: 로컬 클론 → 캐시(bridge/cache/kanji) → GitHub raw
 *  · 그림   : 로컬 img → 캐시(bridge/cache/kanji/img) → GitHub Pages(img) → raw
 *  · 배치   : 6장씩 (653자면 109배치) · 그림 간격은 기존 GeminiPacer 재사용
 */
const PIC_DATA = {
  levels: PIC_LEVELS,
  batchSize: Math.min(12, Math.max(1, Number(process.env.PIC_BATCH_SIZE || PIC_BATCH_SIZE) || PIC_BATCH_SIZE)),
  siteBase: String(process.env.KANJI_SITE_BASE || KANJI_SITE).replace(/\/+$/, '/'),
  imgTtlMs: 30 * 24 * 60 * 60 * 1000,
  imgCacheDir: process.env.KANJI_IMG_CACHE_DIR
    ? path.resolve(process.env.KANJI_IMG_CACHE_DIR)
    : path.join(__dirname, 'cache', 'kanji', 'img'),
  /** 앞에서 몇 자만 먼저 검수할지 (0 = 전체 653자) — 그림을 새로 그린 뒤 일부만 확인할 때 */
  maxChars: Math.max(0, Number(process.env.PIC_MAX_CHARS || 0) || 0),
  localSiteDirs: /^(1|true|yes|on)$/i.test(String(process.env.KANJI_FORCE_REMOTE || ''))
    ? []
    : [
        process.env.KANJI_SITE_DIR,
        path.join(__dirname, '..', '..', 'kirakiranihongo'),
        path.join(process.cwd(), 'kirakiranihongo'),
        'C:\\클로드코드_\\kanji_site',
        'C:/클로드코드_/kanji_site',
        path.join(__dirname, '..', '..', 'kanji-warrior-game', 'kanji_site'),
        path.join(process.cwd(), 'kanji-warrior-game', 'kanji_site'),
      ]
        .filter(Boolean)
        .map((p) => path.resolve(String(p))),
};
const PIC_SELFTEST = process.argv.includes('--pic-selftest');
const KANJI_PIC_MOCK =
  PIC_SELFTEST || /^(1|true|yes|on)$/i.test(String(process.env.KANJI_PIC_MOCK_AGENTS || ''));
const PIC_SYSTEM =
  '너는 일본어 학습 앱의 연상그림 검수자다. 그림과 해설을 대조해 문제만 찾고, 지시한 JSON 형식만 출력한다.';
const PIC_TITLE = '빛나는 일본어 · 연상그림 교차검수 (N5~N3)';
/** 보고서·통계에 쓰는 그림 출처 표기 (절대경로는 공개 우체통에 올리지 않는다) */
const PIC_IMG_SOURCE_LABEL = {
  local: '로컬 kanji_site',
  cache: '캐시',
  'cache(stale)': '캐시(오래됨)',
  'github-pages': 'GitHub Pages',
  'github-raw': 'GitHub raw',
};
/** 셀프테스트 `--limit N` — 앞에서 N자만 검수해 빠르게 확인한다 (평소엔 0) */
let picSelftestLimit = 0;

/** 그림 파일 하나 — 로컬 → 신선한 캐시 → GitHub Pages → raw → 오래된 캐시 */
async function readPicImage(ch) {
  const file = picFileName(ch);
  if (!file) return { buf: null, source: '이름 없음' };
  for (const dir of PIC_DATA.localSiteDirs) {
    const full = path.join(dir, 'img', file);
    try {
      const buf = await fs.readFile(full);
      if (buf && buf.length) return { buf, source: 'local' };
    } catch {
      /* next */
    }
  }
  const cachePath = path.join(PIC_DATA.imgCacheDir, file);
  if ((await fileAgeMs(cachePath)) < PIC_DATA.imgTtlMs) {
    try {
      return { buf: await fs.readFile(cachePath), source: 'cache' };
    } catch {
      /* next */
    }
  }
  await fs.mkdir(PIC_DATA.imgCacheDir, { recursive: true }).catch(() => {});
  const urls = [
    `${PIC_DATA.siteBase}img/${file}`,
    `https://raw.githubusercontent.com/${KANJI_DATA.repo}/${KANJI_DATA.branch}/kanji_site/img/${file}`,
  ];
  let lastError = '';
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'bna-ai-office-bridge' },
        signal: AbortSignal.timeout(30000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (!buf.length) throw new Error('빈 파일');
      await fs.writeFile(cachePath, buf).catch(() => {});
      return { buf, source: url.startsWith(PIC_DATA.siteBase) ? 'github-pages' : 'github-raw' };
    } catch (err) {
      lastError = String(err?.message || err);
    }
  }
  try {
    return { buf: await fs.readFile(cachePath), source: 'cache(stale)' };
  } catch {
    return { buf: null, source: `가져오기 실패: ${lastError}` };
  }
}

/** 셀프테스트 `--limit N` 또는 `PIC_MAX_CHARS` 로 앞에서 몇 자만 자를지 */
function picCut() {
  const n = picSelftestLimit > 0 ? picSelftestLimit : PIC_DATA.maxChars;
  return n > 0 ? n : undefined;
}

/** N5~N3 한자 + 뜻 + 부품 + pic_ko 를 붙여 온다 */
async function loadPicItems(task) {
  const idx = await loadKanjiIndex(task);
  const picsRes = await readKanjiFile('pics.js', KANJI_DATA.indexTtlMs);
  if (!picsRes.text) throw new Error(`pics.js 를 읽지 못했습니다 — ${picsRes.source}`);
  const picMap = parsePicMap(picsRes.text);
  const pool = idx.entries.filter((e) => PIC_DATA.levels.includes(e.level));
  const withPic = pool
    .filter((e) => picMap[e.c])
    .map((e) => ({ ...e, pic_ko: picMap[e.c], file: picFileName(e.c) }));
  const selected = withPic.slice(0, picCut());
  const noPic = pool.length - withPic.length;
  if (task) {
    log(task, 'system', `연상 해설(pic_ko) 읽음 — ${Object.keys(picMap).length.toLocaleString('ko-KR')}건 (${picsRes.source})`);
    const perLevel = PIC_DATA.levels.map((l) => `${PIC_LEVEL_LABEL[l]} ${selected.filter((e) => e.level === l).length}자`).join(' · ');
    log(task, 'system', `연상그림 검수 대상 — ${perLevel} = ${selected.length.toLocaleString('ko-KR')}자`);
    if (noPic > 0) log(task, 'system', `연상 해설(pic_ko)이 없어 건너뛴 한자 ${noPic}자`);
  }
  return { idx, picMap, selected, noPic, source: { index: idx.source, pics: picsRes.source } };
}

/** 셀프테스트용 가짜 모델 — 두 모델이 겹치는 지적과 한쪽만 하는 지적을 섞어 만든다 */
function mockPicAnswer(model, items) {
  const issues = [];
  const checked = [];
  for (const it of items) {
    checked.push(it.c);
    const cp = it.c.codePointAt(0);
    if (cp % 5 === 0) {
      issues.push({
        c: it.c,
        type: 'fake_text',
        where: '그림 오른쪽 아래',
        problem: '(셀프테스트) 그림 안에 가짜 글자가 그려져 있습니다',
        evidence: '해설에는 글자 설명이 없음',
        confidence: 'high',
      });
    }
    if (model === 'gemini' && cp % 7 === 0) {
      issues.push({ c: it.c, type: 'missing_part', problem: '(셀프테스트) 해설의 조각이 그림에 없습니다', confidence: 'mid' });
    }
    if (model === 'gpt' && cp % 11 === 0) {
      issues.push({ c: it.c, type: 'mismatch', problem: '(셀프테스트) 해설과 다른 사물이 그려졌습니다', confidence: 'low' });
    }
  }
  return '```json\n' + JSON.stringify({ checked, issues }) + '\n```';
}

/** 한 배치를 한 모델에 보낸다 (6장). 실패하면 둘로 나눠 한 번 더 시도한다. */
let mockPicCalls = 0;
async function runPicBatchOnce(model, batch, meta, task, depth = 0) {
  const chars = batch.items.map((it) => it.c);
  const levelOf = (c) => meta.levelOf.get(c) || null;
  const decorate = (issue) => ({ ...issue, level: levelOf(issue.c), file: picFileName(issue.c), pic_ko: meta.picOf.get(issue.c) || '' });
  try {
    if (KANJI_PIC_MOCK) {
      mockPicCalls += 1;
      const failEvery = Number(process.env.KANJI_PIC_MOCK_FAIL_EVERY || 0);
      if (failEvery > 0 && mockPicCalls % failEvery === 0) throw new Error('(셀프테스트) 일부러 낸 오류');
    }
    let raw;
    if (KANJI_PIC_MOCK) {
      raw = mockPicAnswer(model, batch.items);
    } else if (model === 'gemini') {
      const parts = [];
      batch.items.forEach((it, i) => {
        parts.push({ text: picImageLabel(it, i + 1) });
        parts.push({ inlineData: { mimeType: 'image/webp', data: String(it.dataUrl).split(',')[1] || '' } });
      });
      raw = await askGeminiApi(picBatchPrompt('gemini', batch, meta), {
        system: PIC_SYSTEM,
        temperature: 0.1,
        maxTokens: 6000,
        jsonMode: true,
        parts,
      });
    } else {
      if (!process.env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY 없음');
      const content = [{ type: 'text', text: picBatchPrompt('gpt', batch, meta) }];
      batch.items.forEach((it, i) => {
        content.push({ type: 'text', text: picImageLabel(it, i + 1) });
        content.push({ type: 'image_url', image_url: { url: it.dataUrl, detail: 'auto' } });
      });
      raw = await askOpenAI('', {
        system: PIC_SYSTEM,
        temperature: 0.1,
        maxTokens: 6000,
        jsonMode: true,
        content,
      });
    }
    const parsed = parsePicAnswer(raw);
    const set = new Set(chars);
    return {
      ok: true,
      issues: parsed.issues.filter((f) => set.has(f.c)).map(decorate),
      checked: parsed.checked.filter((c) => set.has(c)),
      chars,
      charsFailed: [],
      error: '',
    };
  } catch (err) {
    const message = String(err?.message || err);
    const blocked = kanjiBlockedError(message);
    const quotaAll = !!err?.quotaAll;
    if (depth < 1 && batch.items.length > 1) {
      log(task, model, `연상그림 배치 ${batch.index} 실패 → 둘로 나눠 다시 시도 (${message.slice(0, 90)})`);
      const mid = Math.ceil(batch.items.length / 2);
      const halves = [batch.items.slice(0, mid), batch.items.slice(mid)].filter((h) => h.length);
      const results = [];
      for (const half of halves) results.push(await runPicBatchOnce(model, { ...batch, items: half }, meta, task, depth + 1));
      return {
        ok: results.some((r) => r.ok),
        issues: results.flatMap((r) => r.issues || []),
        checked: results.flatMap((r) => r.checked || []),
        chars,
        charsFailed: results.flatMap((r) => (r.ok ? r.charsFailed : r.chars)),
        error: message,
        blocked: blocked && results.every((r) => !r.ok),
        quotaAll,
      };
    }
    return { ok: false, issues: [], checked: [], chars, charsFailed: chars, error: message, blocked, quotaAll };
  }
}

async function runPicCrosscheck(task) {
  const startedAt = Date.now();
  const wanted = ['gemini', 'gpt'].filter((m) => !Array.isArray(task.stages) || !task.stages.length || task.stages.includes(m));
  const available = {
    gemini: KANJI_PIC_MOCK || geminiReady(),
    gpt: KANJI_PIC_MOCK || (!DRY && !!process.env.OPENAI_API_KEY),
  };
  const usable = wanted.filter((m) => available[m]);
  const unavailable = wanted.filter((m) => !available[m]);
  const modelErrors = {};
  for (const m of unavailable) {
    modelErrors[m] =
      m === 'gemini' ? geminiUnavailableReason() : DRY ? 'dry-run 모드' : 'OPENAI_API_KEY 없음';
    log(task, 'system', `${AGENT_LABEL[m]}는 이번 연상그림 검수에 참여하지 못했습니다 (${modelErrors[m]})`);
    task.warnings.push(`${AGENT_LABEL[m]} 미참여`);
  }
  if (!usable.length) {
    for (const m of wanted) {
      task.stageOutputs[m] = dryRunText(m, task.prompt, PIC_MODE);
      log(task, m, `${AGENT_LABEL[m]} 실행 불가 — 샘플 응답으로 대체 (${modelErrors[m]})`);
    }
    return null;
  }

  const { idx, selected, noPic, source } = await loadPicItems(task);
  if (!selected.length) throw new Error('검수할 연상그림이 없습니다 — pics.js 의 PIC 해설을 확인해 주세요');
  const batches = buildPicBatches(selected, PIC_DATA.batchSize);
  log(
    task,
    'system',
    `연상그림 배치 ${batches.length}개 (그림 ${PIC_DATA.batchSize}장씩) — ${usable.map((m) => AGENT_LABEL[m]).join(' · ')} 교차검수 시작 (10분~30분 걸립니다)`,
  );

  const levelOf = new Map(selected.map((it) => [it.c, it.level]));
  const picOf = new Map(selected.map((it) => [it.c, it.pic_ko]));
  const state = {};
  for (const m of usable) {
    state[m] = {
      batches: 0,
      okBatches: 0,
      failedBatches: 0,
      issues: [],
      checked: new Set(),
      errors: [],
      stopped: '',
      consecutiveFailures: 0,
      otherFailures: 0,
      unansweredChars: 0,
    };
  }
  const imgSources = new Map();
  const imgMissing = [];
  let batchesOk = 0;
  let batchesFailed = 0;

  for (const batch of batches) {
    const active = usable.filter((m) => !state[m].stopped);
    if (!active.length) break;
    const meta = { total: selected.length, index: batch.index, count: batch.count, levelOf, picOf };

    // 1) 그림 6장을 준비 (병렬로 읽고 base64 data URL 로)
    const loadImages = !KANJI_PIC_MOCK || batch.index <= Number(process.env.KANJI_PIC_MOCK_IMAGE_BATCHES || 2);
    const loaded = await Promise.all(
      batch.items.map(async (it) => {
        if (!loadImages) return { ...it, dataUrl: 'data:image/webp;base64,' };
        const img = await readPicImage(it.c);
        if (!img.buf || !img.buf.length) {
          imgMissing.push(it.c);
          return null;
        }
        imgSources.set(img.source, (imgSources.get(img.source) || 0) + 1);
        return { ...it, dataUrl: toDataUrl(img.buf, 'image/webp') };
      }),
    );
    const prepared = loaded.filter(Boolean);
    const missingHere = batch.items.length - prepared.length;
    if (missingHere > 0) log(task, 'system', `연상그림 ${missingHere}장을 읽지 못해 이번 배치에서 뺐습니다`);

    if (!prepared.length) {
      batchesFailed += 1;
      for (const m of active) {
        state[m].batches += 1;
        state[m].failedBatches += 1;
        state[m].unansweredChars += batch.items.length;
        state[m].errors.push('그림 파일을 읽지 못함');
      }
      log(task, 'system', `연상그림 배치 ${batch.index}/${batch.count} 건너뜀 — 그림 없음`);
      continue;
    }

    // 2) 두 모델이 같은 그림 묶음을 각자 본다
    if (batch.index === 1) log(task, 'system', `연상그림 배치 1/${batch.count} 시작 (그림 ${prepared.length}장)`);
    const results = await Promise.all(
      active.map(async (m) => ({ model: m, res: await runPicBatchOnce(m, { ...batch, items: prepared }, meta, task) })),
    );
    let anyOk = false;
    for (const { model, res } of results) {
      const st = state[model];
      st.batches += 1;
      if (res.ok) {
        anyOk = true;
        st.okBatches += 1;
        st.consecutiveFailures = 0;
        st.otherFailures = 0;
      } else {
        st.failedBatches += 1;
        if (res.error) st.errors.push(res.error);
        if (res.blocked) {
          st.consecutiveFailures += 1;
          st.otherFailures = 0;
        } else {
          st.otherFailures += 1;
          st.consecutiveFailures = 0;
        }
        if (st.consecutiveFailures >= 3 && !st.stopped) {
          st.stopped = res.error || '연속된 429·503 막힘';
          log(task, 'system', `${AGENT_LABEL[model]}가 429·503 로 연속 3배치 막혀 중단합니다 — ${String(st.stopped).slice(0, 90)}`);
        } else if (st.otherFailures >= 5 && !st.stopped) {
          st.stopped = res.error || '연속 실패 5회';
          log(task, 'system', `${AGENT_LABEL[model]}가 연속 5회 실패해 중단합니다 — ${String(st.stopped).slice(0, 90)}`);
        }
        // 후보 모델의 일일 한도가 전부 끝났으면 다음 배치도 같은 결과다 — 바로 멈춘다
        if (res.quotaAll && !st.stopped) {
          st.stopped = res.error || '후보 모델 전부 일일 한도 소진';
          log(task, 'system', `${AGENT_LABEL[model]}가 후보 모델 일일 한도 소진으로 중단합니다 (태평양 자정에 풀립니다) — ${String(st.stopped).slice(0, 90)}`);
        }
      }
      st.unansweredChars += (res.charsFailed || []).length + missingHere;
      for (const f of res.issues || []) st.issues.push(f);
      for (const c of res.checked || []) st.checked.add(c);
    }
    if (anyOk) batchesOk += 1;
    else batchesFailed += 1;
    const summary = results
      .map(({ model, res }) => `${AGENT_LABEL[model]} ${res.ok ? `${res.issues.length}건` : '실패'}`)
      .join(' · ');
    log(
      task,
      'system',
      `연상그림 배치 ${batch.index}/${batch.count} 완료 — ${summary} (${prepared.map((it) => it.c).join('')})` +
        (batchesFailed ? ` · 누적 실패 ${batchesFailed}` : ` · 남은 ${Math.max(0, batches.length - batch.index)}배치`),
    );
  }

  const batchesRun = Object.values(state).reduce((n, st) => Math.max(n, st.batches), 0);
  for (const m of usable) {
    task.realOutputs.add(m);
    const st = state[m];
    log(
      task,
      m,
      `${AGENT_LABEL[m]} 연상그림 검수 마침 — 배치 ${st.okBatches}/${st.batches} · 지적 ${st.issues.length}건` +
        (st.unansweredChars ? ` · 미응답 ${st.unansweredChars}자` : ''),
    );
  }

  const merged = mergePicFindings(state);
  const body = buildPicReport({
    selected,
    batches,
    state,
    usable,
    unavailable,
    merged,
    modelErrors,
    elapsedMs: Date.now() - startedAt,
    startedAt,
    batchesOk,
    batchesFailed,
    source: {
      index: source.index,
      pics: source.pics,
      img:
        [...imgSources.entries()]
          .map(([k, v]) => `${PIC_IMG_SOURCE_LABEL[k] || k} ${v}장`)
          .join(', ') || '읽지 못함',
    },
  });
  const author = usable.includes('gpt') ? 'gpt' : usable[0];
  const stats = {
    chars: selected.length,
    levels: Object.fromEntries(PIC_DATA.levels.map((l) => [PIC_LEVEL_LABEL[l], selected.filter((it) => it.level === l).length])),
    batches: batches.length,
    batchesRun,
    batchesOk,
    batchesFailed,
    images: Object.fromEntries(imgSources),
    imagesMissing: imgMissing.length,
    noPic,
    models: Object.fromEntries(
      usable.map((m) => [
        m,
        { okBatches: state[m].okBatches, failedBatches: state[m].failedBatches, issues: state[m].issues.length, unanswered: state[m].unansweredChars },
      ]),
    ),
    unavailable,
    agreed: merged.agreed.length,
    single: merged.geminiOnly.length + merged.gptOnly.length,
    geminiOnly: merged.geminiOnly.length,
    gptOnly: merged.gptOnly.length,
    elapsedMs: Date.now() - startedAt,
  };
  log(
    task,
    'system',
    `연상그림 교차검수 완료 — 합의 ${merged.agreed.length}건 · 제미나이만 ${merged.geminiOnly.length}건 · 챗지피티만 ${merged.gptOnly.length}건 · 대상 ${selected.length}자`,
  );
  return { title: PIC_TITLE, body, author, stats };
}

/* ── 셀프테스트: 모델 없이 데이터·그림·배치·병합·보고서 전 경로 ── */
async function picSelftest() {
  const arg = (name, fallback = null) => {
    const i = process.argv.indexOf(`--${name}`);
    return i >= 0 ? process.argv[i + 1] : fallback;
  };
  const limit = Math.max(0, Number(arg('limit', '0')) || 0);
  picSelftestLimit = limit;
  const task = {
    id: 'pic-selftest',
    prompt: '빛나는 일본어 연상그림 검수 N5~N3',
    title: '연상그림 교차검수 셀프테스트',
    mode: PIC_MODE,
    stages: ['gemini', 'gpt'],
    logs: [],
    warnings: [],
    stageOutputs: {},
    realOutputs: new Set(),
    status: 'running',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  // --limit N : 앞에서 N자만 (loadPicItems 가 picSelftestLimit 만큼 자른다)
  const started = Date.now();
  try {
    const res = await runPicCrosscheck(task);
    if (!res) throw new Error('셀프테스트가 보고서를 만들지 못했습니다');
    const outPath = arg('report', path.join(OUT_DIR, `pic-selftest-${Date.now()}.md`));
    await fs.mkdir(path.dirname(outPath), { recursive: true });
    await fs.writeFile(outPath, `# ${res.title}\n\n${res.body}`, 'utf8');
    console.log(
      `PIC_SELFTEST_RESULT ${JSON.stringify({ ok: true, reportPath: outPath, ...res.stats, totalElapsedMs: Date.now() - started })}`,
    );
    process.exit(0);
  } catch (err) {
    console.error(
      `PIC_SELFTEST_RESULT ${JSON.stringify({ ok: false, error: String(err?.message || err), stack: String(err?.stack || '').split('\n').slice(0, 6) })}`,
    );
    process.exit(1);
  }
}

function stagePrompts(prompt) {
  return officePrompts(prompt);
}
/**
 * CLI 실행 계획만 출력하는 셀프테스트 — 실제 CLI 를 부르지 않는다.
 * (Linux/macOS 에서 Windows 인용·인자 규칙·셔틀 우회를 회귀 검사할 수 있게 한다)
 */
function cliPlanSelftest() {
  const samplePrompt = [
    '너는 일본어 학습 데이터 검수자다.',
    '아래 한자 배치를 보고 JSON 으로만 답해라.',
    '  1. 日  N5  음독 ニチ・ジツ',
    '  2. 月  N5  음독 ゲツ・ガツ',
  ].join('\n');
  const attempts = geminiAttempts(samplePrompt);
  // npm 7+ 가 만드는 `gemini.cmd` 셔틀 모양 (실제 파일 없이 계획만 세운다)
  const shimText = [
    '@ECHO off',
    'GOTO start',
    ':find_dp0',
    'SET dp0=%~dp0',
    'EXIT /b',
    ':start',
    'SETLOCAL',
    'CALL :find_dp0',
    '',
    'IF EXIST "%dp0%\\node.exe" (',
    '  SET "_prog=%dp0%\\node.exe"',
    ') ELSE (',
    '  SET "_prog=node"',
    '  SET PATHEXT=%PATHEXT:;.JS;=;%',
    ')',
    '',
    'endLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "%_prog%"  "%dp0%\\node_modules\\@google\\gemini-cli\\bundle\\gemini.js" %*',
    '',
  ].join('\r\n');
  const shimPath = 'C:\\Users\\user\\AppData\\Roaming\\npm\\gemini.cmd';
  const spacedShim = 'C:\\Program Files\\nodejs\\gemini.cmd';
  const ioOk = { readFile: () => shimText, exists: (p) => /bundle[\\/]gemini\.js$/i.test(p) };
  const ioMissing = { readFile: () => shimText, exists: () => false };
  const winBase = { platform: 'win32', execPath: 'C:\\Program Files\\nodejs\\node.exe', env: {}, comSpec: 'C:\\Windows\\system32\\cmd.exe' };
  const spawnPlan = planWinSpawn(shimPath, attempts[0].args, { ...winBase, ...ioOk });
  const spawnPlanSpaced = planWinSpawn(spacedShim, ['-p', 'Follow the instructions provided above exactly. Output only the format those instructions require.'], { ...winBase, ...ioOk });
  const spawnPlanFallback = planWinSpawn(shimPath, attempts[0].args, { ...winBase, ...ioMissing });
  console.log(
    `KANJI_CLI_PLAN_RESULT ${JSON.stringify({
      platform: process.platform,
      geminiHead: GEMINI_STDIN_HEAD,
      headArgProblem: cmdArgProblem(GEMINI_STDIN_HEAD),
      promptChars: samplePrompt.length,
      promptHasNewline: /[\r\n]/.test(samplePrompt),
      promptArgProblem: cmdArgProblem(samplePrompt),
      attempts: attempts.map((a) => ({
        label: a.label,
        args: a.args,
        stdinChars: a.input.length,
        argProblems: a.args.map((arg) => cmdArgProblem(arg)),
      })),
      shimEntry: resolveShimEntry(shimPath, ioOk),
      winSpawn: { kind: spawnPlan.kind, command: spawnPlan.command, args: spawnPlan.args, entry: spawnPlan.entry || '', usesCmdExe: spawnPlan.kind === 'cmd' },
      winSpawnWithSpaces: { kind: spawnPlanSpaced.kind, command: spawnPlanSpaced.command, args: spawnPlanSpaced.args, entry: spawnPlanSpaced.entry || '' },
      winSpawnFallback: { kind: spawnPlanFallback.kind, command: spawnPlanFallback.command, args: spawnPlanFallback.args, usesCmdExe: spawnPlanFallback.kind === 'cmd' },
      winCmdLine: buildWinCmdLine(shimPath, attempts[0].args),
      winCmdLineWithSpaces: buildWinCmdLine(spacedShim, ['-p', 'Analyze stdin']),
    })}`,
  );
  process.exit(0);
}

function dryRunText(stage, prompt, mode) {
  if (isDebateMode(mode)) {
    const head = {
      gemini: '## 1. 안건별 제안 (dry-run 샘플)\n### 안건 1 — 사이트\n- 실행안: 오답노트 SRS·검색·모바일 UX 순으로 손본다\n- 리스크: 혼자 유지보수할 범위를 넘길 수 있음\n- 우선순위: 중',
      gpt: '## 1. 안건별 제안 (dry-run 샘플)\n### 안건 2 — 블로그\n- 실행안: 롱테일 키워드 30개 표 → 원고 초안 → 빛나님 검수 후 발행\n- 리스크: 자동 대량 발행은 정책 위반\n- 우선순위: 중',
      claude: '## 1. 안건별 제안 (dry-run 샘플)\n### 안건 3·4 — 앱·유튜브\n- 실행안: PWA → Capacitor 순서, 숏츠는 ffmpeg 배치 스크립트\n- 리스크: 심사 4.2(단순 웹 래퍼) 거절\n- 우선순위: 유튜브 상 / 앱 하',
    }[stage];
    return `${head || '## 샘플 응답'}\n\n> 4자 토론 샘플 응답입니다. dry-run 이거나 모델 키가 없어 실제 토론을 돌리지 못했습니다.\n> 지시: ${String(prompt || '').slice(0, 200)}`;
  }
  if (normalizeMode(mode) === PIC_MODE) {
    const head =
      stage === 'gemini'
        ? '## 연상그림 문제 후보\n| # | 한자 | 급수 | 유형 | 문제 | 근거 |\n| --- | --- | --- | --- | --- | --- |\n| 1 | 開(샘플) | N4 | 가짜 글자 | 그림 안에 글자처럼 보이는 획이 그려진 후보 | 해설에 글자 설명이 없음 |\n| 2 | 語(샘플) | N3 | 해설 요소 누락 | 해설의 ‘입(口)’이 그림에 없는 후보 | pic_ko의 부품 대조 |\n\n## 확인 필요\n- (샘플) N5~N3 653자 · 109배치를 실제 모델로 재검수 필요'
        : '## 연상그림 문제 후보\n| # | 한자 | 급수 | 유형 | 문제 | 근거 |\n| --- | --- | --- | --- | --- | --- |\n| 1 | 時(샘플) | N4 | 그림·해설 불일치 | 해설의 ‘해(日)’ 자리에 다른 사물이 그려진 후보 | pic_ko의 ‘해’ 구절과 대조 |\n| 2 | 議(샘플) | N3 | 가짜 글자 | 그림 오른쪽에 알파벳이 그려진 후보 | 해설에 글자 설명 없음 |\n\n## 확인 필요\n- (샘플) 그림 파일 이미지/webp 를 실제 Vision 모델로 보내야 확정';
    return `${head}\n\n> 연상그림 검수 샘플 응답입니다.\n> GEMINI_API_KEY · OPENAI_API_KEY 가 없거나 dry-run 모드라서 N5~N3 653자 그림을 실제 모델에 보내지 못했습니다.\n> 지시: ${prompt}`;
  }
  if (normalizeMode(mode) === KANJI_MODE) {
    const head =
      stage === 'gemini'
        ? '## 오류 후보\n| # | 한자·항목 | 문제 | 근거 | 제안 |\n| --- | --- | --- | --- | --- |\n| 1 | 疎(N1) | 음독 `ソ`만 있고 `ショ`가 빠진 후보 | KANJIDIC2 음독 ソ·ショ | 음독 2개 표기 |\n| 2 | 一日(N5) 예문 | 후리가나 `いちにち`가 문맥(하루)과 어긋난 후보 | 예문 뜻과 읽기 대조 | 예문 단위로 읽기 확인 |\n\n## 개선점\n1. 음독·훈독이 비어 있는 한자를 자동 점검 목록으로 뽑기\n2. 예문 후리가나를 문장 단위로 대조하는 점검 추가\n\n## 확인 필요\n- (샘플) N1 1,113자 전체를 실제 모델로 재검수 필요'
        : '## 오류 후보\n| # | 한자·항목 | 문제 | 근거 | 제안 |\n| --- | --- | --- | --- | --- |\n| 1 | 日(N5) | 한국어 뜻이 "일"만 있어 "해·날" 뜻이 빠진 후보 | 표준 뜻: 날·해·일 | 뜻 3개 표기 |\n| 2 | 勉強(N5) 예문 | 한국어 번역이 직역투로 어색한 후보 | 문장 단위 번역 대조 | 자연스러운 번역으로 수정 |\n\n## 개선점\n1. 예문 한국어 번역을 문장 단위로 다듬기\n2. 레벨별로 끊어 검수해 누락 없애기\n\n## 확인 필요\n- (샘플) 배치 크기·레벨 범위는 지시문에서 정해야 합니다';
    return `${head}\n\n> 한자 데이터(kangbitna90/kirakiranihongo · data) 검수용 샘플 응답입니다.\n> CLI가 설치되어 있지 않거나 dry-run 모드라서 실제 N5~N1 2,136자 교차검수를 돌리지 못했습니다.\n> 지시: ${prompt}`;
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
      if (DRY) throw new Error('dry-run 모드');
      if (geminiApiReady()) {
        text = await askGeminiApi(prompt);
      } else if (clis.gemini.installed) {
        text = await askCli('gemini', prompt);
      } else {
        throw new Error(geminiUnavailableReason());
      }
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

/* ───────────── 4자 토론 (debate) ─────────────
 *  제미나이·챗지피티·클로드가 1라운드에 각자 제안하고, 2라운드에 서로의 답을 읽고 반박·수정한 뒤
 *  의장(클로드 우선, 없으면 챗지피티)이 합의안을 한 장으로 정리한다.
 *  부장 피쿠리는 지시서를 쓰고 이 결과를 최종 검토하는 4번째 자리다.
 *  · 한 사람이 두 라운드 연속 실패하면 그 사람은 빼고 나머지로 끝까지 간다 (클로드 사용량 한도 대응)
 *  · 의장도 실패하면 기록은 버리지 않고 "합의안 없음 + 토론 전문" 보고서로 돌려준다
 */

async function askDebateAgent(agent, prompt) {
  if (agent === 'gemini') {
    if (geminiApiReady()) return askGeminiApi(prompt, { system: DEBATE_SYSTEM, maxTokens: 4000, temperature: 0.6 });
    if (clis.gemini.installed) return askCli('gemini', prompt);
    throw new Error(geminiUnavailableReason());
  }
  if (agent === 'gpt') {
    if (!process.env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY 없음');
    return askOpenAI(prompt, { system: DEBATE_SYSTEM, maxTokens: 4000, temperature: 0.6 });
  }
  if (!clis.claude.installed) throw new Error(clis.claude.detail || 'Claude Code 미설치');
  const text = await askCli('claude', prompt);
  // some CLI versions print the limit notice on stdout and exit 0
  if (isRateLimitError(text) && text.length < 600) throw new Error(text.trim().slice(0, 200));
  return text;
}

async function runDebate(task) {
  const agenda = String(task.prompt || '');
  const title = task.title || buildTitle(agenda);
  const participants = (Array.isArray(task.stages) && task.stages.length ? task.stages : DEBATE_AGENTS).filter((agent) =>
    DEBATE_AGENTS.includes(agent),
  );
  const { rounds } = parseDebateOptions(task.debate);

  log(task, 'system',
    `4자 토론 시작 — ${(participants.length ? participants : ['gpt']).map(debateLabel).join('·')} · ${rounds}라운드`);

  const result = await runDebateFlow({
    agenda,
    title,
    participants,
    options: task.debate,
    bridgeVersion: VERSION,
    ask: (agent, prompt) => (DRY ? dryRunText(agent, prompt, DEBATE_MODE) : askDebateAgent(agent, prompt)),
    onEvent: (event) => {
      const name = debateLabel(event.agent);
      if (event.type === 'round-start') log(task, event.agent, `${name} ${event.round}라운드 시작`);
      else if (event.type === 'round-done') log(task, event.agent, `${name} ${event.round}라운드 완료 (${event.chars}자)`);
      else if (event.type === 'round-fail') {
        log(task, event.agent, `${name} ${event.round}라운드 실패 — ${String(event.error).slice(0, 100)}`);
        if (event.agent === 'claude' && isRateLimitError(event.error)) {
          task.claudeSkipped = true;
          task.skippedAgents = Array.from(new Set([...(task.skippedAgents || []), 'claude']));
        }
      } else if (event.type === 'chair-start') log(task, event.agent, `${name} 의장 — 합의안 정리 시작`);
      else if (event.type === 'chair-done') log(task, event.agent, `${name} 합의안 완료 (${event.chars}자)`);
      else if (event.type === 'chair-fail') log(task, event.agent, `합의안 실패 — ${String(event.error).slice(0, 100)}`);
    },
  });

  // 마지막 발언을 그 사람의 최종 답으로 남긴다 (buildBody·결과 화면용)
  for (const entry of result.entries) {
    if (!entry.text) continue;
    task.stageOutputs[entry.agent] = entry.text;
    if (!DRY) task.realOutputs.add(entry.agent);
  }
  task.warnings.push(...result.warnings);

  log(task, 'system',
    result.hasConsensus
      ? `4자 토론 끝 — ${result.entries.filter((e) => e.text).length}개 발언 · 합의안 ${result.chairText.length}자`
      : `4자 토론 끝 — 합의안 없이 기록만 남겼습니다 (${String(result.chairError).slice(0, 80)})`);
  return result.report;
}

function buildTitle(prompt) {
  const clean = prompt.replace(/\s+/g, ' ').trim();
  if (clean.length <= 34) return clean;
  return clean.slice(0, 33) + '…';
}

function buildBody(task) {
  const s = task.stageOutputs;
  const kanji = normalizeMode(task.mode) === KANJI_MODE;
  const pic = normalizeMode(task.mode) === PIC_MODE;
  const labels = pic
    ? {
        gemini: '제미나이 — 연상그림 교차검수',
        gpt: '챗지피티 — 연상그림 교차검수',
      }
    : kanji
      ? {
          gemini: '제미나이 — 한자·예문 교차검수',
          gpt: '챗지피티 — 한자·예문 교차검수',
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

/* ───────────── 「빛나는 일본어」 PC 폴더 동기화 실행 ───────────── */

function kanjiSiteSyncOptions(task) {
  const o = task?.syncOptions && typeof task.syncOptions === 'object' ? task.syncOptions : {};
  return {
    repo: String(o.repo || KANJI_SITE_SYNC.repo),
    branch: String(o.branch || KANJI_SITE_SYNC.branch),
    paths: Array.isArray(o.paths) && o.paths.length ? o.paths : null,
    force: !!o.force,
    dryRun: !!o.dryRun || DRY,
  };
}

/** 우체통 지시로 들어온 `mode: "kanji-site-sync"` 작업 */
async function runKanjiSiteSyncTask(task) {
  const picked = kanjiSiteTarget();
  if (!picked.dir) {
    const tried = picked.candidates.map((c) => c.dir).join('\n- ');
    throw new Error(
      `PC 동기화 폴더를 찾지 못했습니다. 확인한 곳:\n- ${tried}\n`
        + '폴더를 새로 만들지는 않습니다. 다른 곳에 있다면 KANJI_SITE_SYNC_DIR 로 알려 주세요.',
    );
  }
  const opts = kanjiSiteSyncOptions(task);
  log(task, 'sync', `동기화 대상 폴더: ${picked.dir}`);
  if (opts.dryRun) log(task, 'sync', 'dry-run — 어떤 파일을 바꿀지 확인만 합니다');
  if (KANJI_SITE_SYNC.busy) {
    // 자동 동기화가 도는 중이면 끝날 때까지 기다린다 (같은 ZIP 을 두 번 받지 않게)
    log(task, 'sync', '자동 동기화가 끝나기를 기다립니다…');
    const deadline = Date.now() + 10 * 60 * 1000;
    while (KANJI_SITE_SYNC.busy && Date.now() < deadline) await sleep(3000);
  }
  KANJI_SITE_SYNC.busy = true;
  let report;
  try {
    report = await syncKanjiSite({
      targetDir: picked.dir,
      repo: opts.repo,
      branch: opts.branch,
      paths: opts.paths,
      force: opts.force,
      dryRun: opts.dryRun,
      token: SYNC.token,
      statePath: KANJI_SITE_SYNC.stateFile,
      log: (msg) => log(task, 'sync', msg),
    });
  } finally {
    KANJI_SITE_SYNC.busy = false;
  }
  KANJI_SITE_SYNC.lastCheckAt = nowIso();
  KANJI_SITE_SYNC.lastResult = {
    at: KANJI_SITE_SYNC.lastCheckAt,
    trigger: 'inbox',
    commit: report.head?.short || null,
    method: report.method,
    written: report.written.length,
    taskId: task.id,
  };
  const title = report.unchanged
    ? `🔄 PC 폴더 이미 최신 — kanji_site ${report.head?.short || ''}`
    : `🔄 PC 폴더 동기화 완료 — ${report.written.length}개 파일 (kanji_site ${report.head?.short || ''})`;
  return { title, body: buildKanjiSiteSyncMarkdown(report), report };
}

/** 자동 동기화가 파일을 바꿈 경우 우체통에 짧게 알린다 (한 파일을 계속 덮어씀) */
async function publishKanjiSiteSyncNotice(report) {
  if (!syncState.enabled) return;
  const key = 'kanji-site-sync-auto';
  const title = `PC 폴더 자동 동기화 — ${report.written.length}개 파일 (kanji_site ${report.head?.short || ''})`;
  const body = buildKanjiSiteSyncMarkdown(report);
  const payload = {
    id: key,
    source: 'pc-auto',
    status: 'done',
    title,
    mode: KANJI_SITE_SYNC_MODE,
    repo: report.repo,
    branch: report.branch,
    target: report.target,
    commit: report.head || null,
    written: report.written,
    removedUpstream: report.removedUpstream,
    bridgeVersion: VERSION,
    finishedAt: nowIso(),
    body,
  };
  try {
    await uploadFiles(
      [
        { path: `${SYNC.outboxDir}/${key}.md`, text: redactSecrets(`# ${title}\n\n${body}`) },
        { path: `${SYNC.outboxDir}/${key}.json`, text: redactSecrets(JSON.stringify(payload, null, 2)) },
      ],
      `sync: kanji_site auto ${report.head?.short || ''}`,
    );
  } catch (err) {
    console.log(`[kanji-sync] 우체통에 알림을 올리지 못했습니다: ${String(err?.message || err).slice(0, 160)}`);
  }
}

/** 브릿지가 켜질 때 · 10분마다 — 바뀐 게 있으면 조용히 PC 폴더를 맞춘다 */
async function kanjiSiteAutoSync(trigger = 'interval') {
  if (!KANJI_SITE_SYNC.auto || DRY || KANJI_SITE_SYNC.busy) return null;
  const picked = kanjiSiteTarget();
  if (!picked.dir) return null;
  KANJI_SITE_SYNC.busy = true;
  try {
    const report = await syncKanjiSite({
      targetDir: picked.dir,
      repo: KANJI_SITE_SYNC.repo,
      branch: KANJI_SITE_SYNC.branch,
      token: SYNC.token,
      statePath: KANJI_SITE_SYNC.stateFile,
      log: (msg) => console.log(`[kanji-sync] ${msg}`),
    });
    KANJI_SITE_SYNC.lastCheckAt = nowIso();
    KANJI_SITE_SYNC.lastResult = {
      at: KANJI_SITE_SYNC.lastCheckAt,
      trigger,
      commit: report.head?.short || null,
      method: report.method,
      written: report.written.length,
    };
    if (report.written.length) {
      console.log(`[kanji-sync] PC 폴더 ${report.written.length}개 파일을 최신본으로 맞췄습니다 (${report.head?.short || ''})`);
      await publishKanjiSiteSyncNotice(report);
    }
    return report;
  } catch (err) {
    const message = String(err?.message || err).slice(0, 200);
    KANJI_SITE_SYNC.lastResult = { at: nowIso(), trigger, error: message };
    console.log(`[kanji-sync] 자동 동기화를 마치지 못했습니다: ${message}`);
    return null;
  } finally {
    KANJI_SITE_SYNC.busy = false;
  }
}

/** 우체통 JSON 한 건을 읽어 "브릿지가 이 지시를 어떻게 해석할지"만 출력한다 — 실제 실행 없음 */
function claudeExecSelftest() {
  const fileArg = process.argv.slice(2).find((a) => a && !a.startsWith('--'));
  const out = { selftest: 'claude-exec', bridgeVersion: VERSION, ok: false };
  try {
    if (!fileArg) throw new Error('사용법: node bridge/server.mjs --claude-exec-selftest <우체통 JSON 경로>');
    out.file = fileArg;
    const raw = readFileSync(fileArg, 'utf8');
    const item = JSON.parse(raw);
    out.jsonParsed = true;
    out.id = item.id || null;
    out.title = item.title || null;
    out.promptChars = String(item.prompt || '').length;
    out.promptWithin20000 = out.promptChars > 0 && out.promptChars <= 20000;
    out.mode = normalizeMode(item.mode);
    out.modeRecognized = out.mode === CLAUDE_EXEC_MODE;
    out.exec = parseExecOptions(item.exec);
    out.stages = resolveStages({ mode: item.mode, activeAgents: item.activeAgents });
    const resolved = resolveWorkDir({
      options: out.exec,
      exists: (p) => {
        try {
          return existsSync(p);
        } catch {
          return false;
        }
      },
      listDir: (p) => {
        try {
          return readdirSync(p);
        } catch {
          return [];
        }
      },
    });
    out.workDir = { found: resolved.dir, source: resolved.source, tried: resolved.tried.slice(0, 8) };
    out.claudeArgs = buildClaudeArgs(out.exec, { stream: true });
    out.ok = out.jsonParsed && out.modeRecognized && out.promptWithin20000;
  } catch (err) {
    out.error = String(err?.message || err);
  }
  console.log(`CLAUDE_EXEC_SELFTEST_RESULT ${JSON.stringify(out)}`);
  if (!out.ok) process.exitCode = 1;
}

/* ───────────── PC 클로드 실행 모드 (v1.7.0) ─────────────
 *
 * 우체통 지시 중 `mode: "claude-exec"` 는 지시문을 "대본·집필" 틀로 감싸지 않고
 * PC 클로드에게 그대로 넘긴다. 빛나님이 `클로드코드_\두자춘` 처럼 로컬 폴더에
 * 재료(음성·그림)를 넣어 두고 "바로 제작"을 맡기는 일은 이 경로로만 돌는다.
 *
 *  · 작업 폴더: `exec.cwd` → `클로드코드_\<exec.folder>` (드라이브·바탕화면·문서 순) → 이름 검색
 *  · 권한: 파일 쓰기·명령 실행이 필요하므로 `--dangerously-skip-permissions`
 *  · 시간: `exec.timeoutMs` (기본 3시간, 2분~8시간)
 *  · 진행: stream-json 출력을 해석해 사무실 화면 로그에 남긴다 (받지 못하는 버전이면 일반 출력으로 재시도)
 *  · 결과: `output/` 산출물 목록 + 클로드 마지막 보고를 우체통 outbox 로 돌려준다
 */
const CLAUDE_EXEC_SELFTEST = process.argv.includes('--claude-exec-selftest');

/** 작업 폴더의 `output/`(필요하면 `out/`도) 안 파일 목록 — 상대 경로·크기 */
function listProducedFiles(cwd, depth = 2) {
  const out = [];
  const seen = new Set();
  const walk = (dir, rel, level) => {
    if (level > depth) return;
    let names = [];
    try {
      names = readdirSync(dir);
    } catch {
      return;
    }
    for (const name of names) {
      if (name.startsWith('.')) continue;
      const abs = path.join(dir, name);
      const relPath = rel ? path.posix.join(rel, name) : name;
      let st = null;
      try {
        st = statSync(abs);
      } catch {
        continue;
      }
      if (st.isDirectory()) {
        walk(abs, relPath, level + 1);
      } else if (!seen.has(relPath)) {
        seen.add(relPath);
        out.push({ path: relPath, size: st.size, mtime: st.mtimeMs });
      }
    }
  };
  for (const name of ['output', 'out', 'renders']) {
    walk(path.join(cwd, name), name, 1);
  }
  return out.sort((a, b) => (b.mtime || 0) - (a.mtime || 0));
}

/** 자식 프로세스와 그 자식들까지 종료 (윈도우는 taskkill /T) */
function killTree(child) {
  if (!child || !child.pid) return;
  try {
    if (process.platform === 'win32') {
      execFile('taskkill', ['/pid', String(child.pid), '/T', '/F'], () => {});
      return;
    }
  } catch {
    /* 아래 kill 로 넘어간다 */
  }
  try {
    child.kill('SIGTERM');
  } catch {
    /* 이미 끝났으면 무시 */
  }
}

/**
 * 클로드를 한 번 띄운다. 결과는 { ok, exitCode, stdout, stderr, timedOut, finalText, optionRejected }
 * - stream: `--output-format stream-json` 으로 진행을 한 줄씩 로그에 흘린다
 * - 후최 로그 파일: `bridge/out/<taskId>.claude.log` (PC에만 남는다)
 */
function spawnClaudeOnce({ task, bin, args, prompt, cwd, timeoutMs, logPath, stream }) {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawnFor(bin, args, { cwd });
    } catch (err) {
      resolve({ ok: false, exitCode: null, stdout: '', stderr: String(err?.message || err), timedOut: false, finalText: '', optionRejected: false });
      return;
    }
    let stdout = '';
    let stderr = '';
    let finalText = '';
    let lastLine = '';
    let lastLogged = '';
    let settled = false;
    let timedOut = false;
    const lineBuf = { rest: '' };
    const startedAt = Date.now();

    const timer = setTimeout(() => {
      if (settled) return;
      timedOut = true;
      killTree(child);
    }, Math.max(60000, Number(timeoutMs) || 60000));

    // 종료 신호를 받고도 자식이 안 죽는 경우(윈도우 손자 프로세스) 큐가 영원히 막히지 않게 30초 뒤 포기
    const hardStop = setTimeout(() => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearInterval(heartbeat);
      resolve({ ok: false, exitCode: null, stdout, stderr: `${stderr}\n프로세스가 끝나지 않아 중단했습니다`, timedOut: true, finalText, optionRejected: false });
    }, Math.max(60000, Number(timeoutMs) || 60000) + 30000);

    const heartbeat = setInterval(() => {
      if (settled) return;
      const line = lastLine.trim();
      if (line && line !== lastLogged) {
        lastLogged = line;
        log(task, 'claude', `… ${line.slice(0, 200)}`);
      } else {
        log(task, 'claude', `… 작업 중 (${Math.round((Date.now() - startedAt) / 60000)}분 경과)`);
      }
    }, 45000);

    const onStdout = (d) => {
      const chunk = d.toString();
      stdout += chunk;
      if (stdout.length > 4_000_000) stdout = stdout.slice(-2_000_000);
      if (stream) {
        const text = lineBuf.rest + chunk;
        const lines = text.split(/\r?\n/);
        lineBuf.rest = lines.pop() || '';
        for (const line of lines) {
          const ev = parseStreamEvent(line);
          if (!ev) continue;
          if (ev.kind === 'text' || ev.kind === 'tool') {
            lastLine = ev.text;
          } else if (ev.kind === 'result') {
            finalText = ev.text;
          }
        }
        if (lineBuf.rest.length > 1_000_000) lineBuf.rest = lineBuf.rest.slice(-200_000);
      } else {
        const trimmed = chunk.replace(/\r/g, '').split('\n').filter((s) => s.trim());
        if (trimmed.length) lastLine = trimmed[trimmed.length - 1].slice(0, 300);
      }
    };

    child.stdout?.on('data', onStdout);
    child.stderr?.on('data', (d) => {
      stderr += d.toString();
      if (stderr.length > 200_000) stderr = stderr.slice(-100_000);
    });
    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearTimeout(hardStop);
      clearInterval(heartbeat);
      resolve({ ok: false, exitCode: null, stdout, stderr: `${stderr}\n${String(err?.message || err)}`, timedOut, finalText, optionRejected: false });
    });
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearTimeout(hardStop);
      clearInterval(heartbeat);
      const combined = `${stderr}\n${stdout}`.toLowerCase();
      const optionRejected =
        !timedOut &&
        Number(code) !== 0 &&
        !stdout.trim() &&
        /unknown option|unknown argument|invalid option|unexpected argument|error: option|--output-format/.test(combined);
      resolve({
        ok: !timedOut && Number(code) === 0,
        exitCode: Number.isFinite(Number(code)) ? Number(code) : null,
        stdout,
        stderr,
        timedOut,
        finalText,
        optionRejected,
      });
    });
    try {
      child.stdin?.write(prompt);
      child.stdin?.end();
    } catch {
      /* stdin 이 이미 닫혔으면 무시 */
    }

    // 끝나면 원본 출력을 로그 파일로 남긴다 (사무실 화면에는 요약만 간다)
    child.on('close', async () => {
      try {
        await fs.writeFile(
          logPath,
          `# ${task.title || task.id}\n# 폴더 ${cwd}\n# 시작 ${nowIso()}\n\n[stdout]\n${stdout}\n\n[stderr]\n${stderr}\n`,
          'utf8',
        );
      } catch {
        /* best-effort */
      }
    });
  });
}

async function runClaudeExecTask(task) {
  const opts = task.exec || parseExecOptions(null);
  const startedAt = Date.now();
  const exists = (p) => {
    try {
      return existsSync(p);
    } catch {
      return false;
    }
  };
  const resolved = resolveWorkDir({
    options: opts,
    exists,
    listDir: (p) => {
      try {
        return readdirSync(p);
      } catch {
        return [];
      }
    },
  });
  if (!resolved.dir) {
    const near = resolved.nearby.length ? ` / 클로드코드_ 안 폴더: ${resolved.nearby.slice(0, 20).join(', ')}` : '';
    throw new Error(
      `작업 폴더를 찾지 못했습니다 — 확인한 곳: ${resolved.tried.slice(0, 14).join(' / ')}${near}`,
    );
  }
  const cwd = resolved.dir;
  log(task, 'system', `PC 클로드 실행 — 폴더 ${cwd} (제한 ${Math.round(opts.timeoutMs / 60000)}분)`);
  try {
    await fs.mkdir(path.join(cwd, 'output'), { recursive: true });
  } catch {
    /* 폴더를 못 만들면 클로드가 직접 한다 */
  }
  if (DRY) {
    task.deliverable = {
      title: task.title,
      author: 'claude',
      body: [
        '🧪 dry-run — 실제 클로드는 부르지 않았습니다.',
        '',
        `- 찾은 작업 폴더: \`${cwd}\` (${resolved.source})`,
        `- 실행 인자: \`claude ${buildClaudeArgs(opts, { stream: true }).join(' ')}\``,
        `- 지시문 길이: ${String(task.prompt || '').length}자`,
        `- 제한 시간: ${Math.round(opts.timeoutMs / 60000)}분`,
      ].join('\n'),
    };
    log(task, 'system', 'dry-run — 실행 계획만 확인했습니다');
    return;
  }

  const logPath = path.join(OUT_DIR, `${task.id}.claude.log`);
  const bin = clis.claude.path || process.env.CLAUDE_CMD || 'claude';
  let result = await spawnClaudeOnce({
    task,
    bin,
    args: buildClaudeArgs(opts, { stream: true }),
    prompt: task.prompt,
    cwd,
    timeoutMs: opts.timeoutMs,
    logPath,
    stream: true,
  });
  if (result.optionRejected) {
    log(task, 'system', '이 클로드 버전이 stream-json 출력을 받지 않아 일반 출력으로 다시 실행합니다');
    result = await spawnClaudeOnce({
      task,
      bin,
      args: buildClaudeArgs(opts, { stream: false }),
      prompt: task.prompt,
      cwd,
      timeoutMs: opts.timeoutMs,
      logPath,
      stream: false,
    });
  }

  const outputs = listProducedFiles(cwd);
  const hint = result.timedOut
    ? `제한 시간 ${Math.round(opts.timeoutMs / 60000)}분을 넘겨 중단했습니다. 남은 산출물과 진행 파일을 확인하세요.`
    : describeClaudeFailure({ exitCode: result.exitCode, stderr: result.stderr, stdout: result.stdout });
  const body = buildExecReport({
    ok: result.ok,
    cwd,
    exitCode: result.exitCode,
    durationMs: Date.now() - startedAt,
    timeoutMs: opts.timeoutMs,
    outputText: result.finalText || result.stdout,
    stderrTail: result.stderr,
    outputs: outputs.map((f) => ({ path: f.path, size: f.size })),
    notes: [
      `진행 로그: 이 PC의 \`bridge/out/${path.basename(logPath)}\``,
      `폴더를 찾은 방법: ${resolved.source === 'exec.cwd' ? '지시서에 적힌 경로' : resolved.source === 'search' ? '이름 검색' : '기본 후보 경로'}`,
    ],
    hint,
  });
  task.deliverable = { title: task.title, body, author: 'claude' };
  task.status = result.ok ? 'done' : 'error';
  if (!result.ok) task.error = hint || `클로드 종료 코드 ${result.exitCode}${result.timedOut ? ' (시간 초과)' : ''}`;
  log(task, 'system', result.ok ? `클로드 실행 완료 — 산출물 ${outputs.length}개` : `클로드 실행 실패: ${task.error}`);
}

async function executeTask(task) {
  task.status = 'running';
  broadcast({ type: 'task', task: publicTask(task) });
  const stages = Array.isArray(task.stages) && task.stages.length ? task.stages : STAGES;
  const prompts = stagePrompts(task.prompt, task.mode);
  try {
    //🔄 PC 폴더 동기화 — GitHub 최신 kanji_site 를 PC 폴더에 맞추는 파일 작업 (AI 호출 없음)
    if (normalizeMode(task.mode) === KANJI_SITE_SYNC_MODE) {
      const result = await runKanjiSiteSyncTask(task);
      task.deliverable = { title: result.title, body: result.body, author: 'claude' };
      task.status = 'done';
      task.finishedAt = Date.now();
      log(task, 'system', '결과물이 준비되었습니다 (out/' + task.id + '.md)');
      return;
    }
    //💻 PC 클로드 실행 — 지시문을 감싸지 않고 작업 폴더에서 직접 돌린다 (영상 제작 등)
    if (normalizeMode(task.mode) === CLAUDE_EXEC_MODE) {
      await runClaudeExecTask(task);
      task.finishedAt = Date.now();
      if (task.status === 'done') log(task, 'system', '결과물이 준비되었습니다 (out/' + task.id + '.md)');
      return;
    }
    //🗣️ 4자 토론 — 제미나이·챗지피티·클로드가 라운드를 돌며 서로 반박하고 의장이 합의안을 쓴다
    if (normalizeMode(task.mode) === DEBATE_MODE) {
      const report = await runDebate(task);
      task.deliverable = { title: report.title, body: report.body, author: report.author };
      task.status = 'done';
      task.finishedAt = Date.now();
      log(task, 'system', '결과물이 준비되었습니다 (out/' + task.id + '.md)');
      return;
    }
    //🎨 연상그림 검수 — 한자 6자 + 그림 6장을 두 모델의 눈(Vision)에 같은 묶음으로 보내는 전용 파이프라인
    if (normalizeMode(task.mode) === PIC_MODE) {
      const report = await runPicCrosscheck(task);
      const title = task.title || buildTitle(task.prompt);
      task.deliverable = report
        ? { title: report.title, body: report.body, author: report.author }
        : { title, body: buildBody(task), author: 'gemini' };
      task.status = 'done';
      task.finishedAt = Date.now();
      log(task, 'system', '결과물이 준비되었습니다 (out/' + task.id + '.md)');
      return;
    }
    //빛나는 일본어 교차검수 — 한자 데이터 배치를 두 모델에 같은 내용으로 보내는 전용 파이프라인
    if (normalizeMode(task.mode) === KANJI_MODE) {
      const report = await runKanjiCrosscheck(task);
      const title = task.title || buildTitle(task.prompt);
      task.deliverable = report
        ? { title: report.title, body: report.body, author: report.author }
        : { title, body: buildBody(task), author: 'gemini' };
      task.status = 'done';
      task.finishedAt = Date.now();
      log(task, 'system', '결과물이 준비되었습니다 (out/' + task.id + '.md)');
      return;
    }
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
    if (normalizeMode(task.mode) === CLAUDE_EXEC_MODE && !task.deliverable) {
      task.deliverable = {
        title: task.title,
        author: 'claude',
        body: `❌ PC 클로드 실행을 시작하지 못했습니다.\n\n${task.error}`,
      };
    }
    log(task, 'system', `작업 실패: ${task.error}`);
  } finally {
    try {
      await persistTask(task);
    } catch (err) {
      log(task, 'system', `결과 저장 실패: ${err.message}`);
    }
    try {
      // GitHub 공용 우체통에도 결과를 되돌려 올린다 (미설정이면 로그만 남기고 로컬은 그대로)
      await publishTask(task);
    } catch (err) {
      log(task, 'sync', `GitHub 우체통 업로드 실패: ${String(err?.message || err).slice(0, 200)}`);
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
  // mode 값이 없으면 지시문에서 한 번 더 본다 ("연상그림 검수 N5~N3" 처럼 글로만 온 경우)
  const mode = normalizeMode(options.mode) || detectModeFromPrompt(prompt);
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
    syncOptions: options.sync && typeof options.sync === 'object' ? options.sync : null,
    debate: options.debate && typeof options.debate === 'object' ? options.debate : null,
    exec: mode === CLAUDE_EXEC_MODE ? parseExecOptions(options.exec) : null,
    source: options.source || 'pc',
    syncId: options.syncId || null,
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
    log(task, 'system', '빛나는 일본어 한자·예문 교차검수 — N5~N1 전수 데이터를 제미나이·챗지피티에 같은 배치로 보냅니다');
  }
  if (mode === PIC_MODE) {
    log(task, 'system', '연상그림 검수 (N5~N3) — 한자 6자와 그림 6장을 제미나이·챗지피티가 함께 봅니다');
  }
  if (mode === KANJI_SITE_SYNC_MODE) {
    log(task, 'system', '「빛나는 일본어」 PC 폴더 동기화 — GitHub 최신 kanji_site 를 PC 폴더에 맞춥니다 (AI 없이 파일만)');
  }
  if (mode === DEBATE_MODE) {
    log(task, 'system', '4자 토론 — 제미나이·챗지피티·클로드가 라운드로 주고받고 의장이 합의안을 정리합니다');
  }
  if (mode === CLAUDE_EXEC_MODE) {
    const exec = task.exec || parseExecOptions(null);
    log(
      task,
      'system',
      `PC 클로드 실행 모드 — 폴더 \`${exec.cwd || `클로드코드_\\${exec.folder}`}\` 에서 지시문을 그대로 실행합니다 (제한 ${Math.round(exec.timeoutMs / 60000)}분)`,
    );
  }
  return enqueue(task);
}

/* ───────────── GitHub 공용 우체통 (피쿠리 ↔ 이 PC, 양방향) ─────────────
 *
 *  피쿠리(폰)               GitHub kangbitna90/Ai-office (main)          이 PC 브릿지
 *  지시 작성   ──▶   bridge/sync/inbox/<id>.json   ──▶   15초마다 확인 → 실행
 *  결과 확인   ◀──   bridge/sync/outbox/<id>.md ·json ◀──   모든 작업 결과 자동 업로드
 *
 *  · GITHUB_TOKEN 이 있으면 REST Contents API 사용 (git 없이 ZIP 으로 받아도 동작)
 *  · 토큰이 없고 이 폴더가 git 저장소면 git CLI 로 fetch / commit / push
 *  · 저장소가 공개(public)이므로 올리기 직전에 토큰·키 모양의 문자열을 가림
 */

const syncState = {
  mode: 'none', // 'token' | 'git' | 'none'
  enabled: false,
  reason: '',
  lastSyncAt: null,
  lastCheckAt: null,
  lastError: null,
  processed: {},
  busy: false,
};

function syncStatus() {
  const pending = Object.values(syncState.processed || {}).filter(
    (p) => p && (p.status === 'queued' || p.status === 'running' || p.status === 'uploading'),
  ).length;
  return {
    enabled: syncState.enabled,
    mode: syncState.mode,
    repo: SYNC.repo,
    branch: SYNC.branch,
    inbox: SYNC.inboxDir,
    outbox: SYNC.outboxDir,
    lastSyncAt: syncState.lastSyncAt,
    lastCheckAt: syncState.lastCheckAt,
    lastError: syncState.lastError,
    pending,
    reason: syncState.reason || null,
    intervalSec: Math.round(SYNC.intervalMs / 1000),
  };
}

/** 공개 저장소에 올리기 직전, 토큰·키 모양 문자열을 가린다 */
function redactSecrets(text) {
  return String(text)
    .replace(/gh[pousr]_[A-Za-z0-9]{20,}/g, '[REDACTED_GITHUB_TOKEN]')
    .replace(/github_pat_[A-Za-z0-9_]{20,}/g, '[REDACTED_GITHUB_TOKEN]')
    .replace(/sk-[A-Za-z0-9_-]{20,}/g, '[REDACTED_API_KEY]')
    .replace(/AKIA[0-9A-Z]{16}/g, '[REDACTED_AWS_KEY]')
    .replace(/xox[baprs]-[A-Za-z0-9-]{10,}/g, '[REDACTED_SLACK_TOKEN]')
    .replace(/(Bearer\s+)[A-Za-z0-9._-]{20,}/g, '$1[REDACTED]')
    .replace(/((?:--?|\b)token\s*[=:]\s*)[A-Za-z0-9._-]{16,}/gi, '$1[REDACTED]');
}

async function loadSyncState() {
  try {
    const data = JSON.parse(await fs.readFile(SYNC_STATE_FILE, 'utf8'));
    if (data && typeof data === 'object') {
      if (data.processed && typeof data.processed === 'object') syncState.processed = data.processed;
      if (data.lastSyncAt) syncState.lastSyncAt = data.lastSyncAt;
    }
  } catch {
    /* first run */
  }
}

async function saveSyncState() {
  try {
    await fs.mkdir(path.dirname(SYNC_STATE_FILE), { recursive: true });
    const entries = Object.entries(syncState.processed || {});
    if (entries.length > 400) syncState.processed = Object.fromEntries(entries.slice(-400));
    await fs.writeFile(
      SYNC_STATE_FILE,
      JSON.stringify({ processed: syncState.processed, lastSyncAt: syncState.lastSyncAt }, null, 2),
      'utf8',
    );
  } catch {
    /* local state is best-effort */
  }
}

/* ── git 모드 ── */

function git(args, timeoutMs = 60000) {
  return new Promise((resolve, reject) => {
    execFile('git', args, { cwd: SYNC.repoRoot, timeout: timeoutMs, maxBuffer: 8 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        const tail = String(stderr || '').trim().slice(0, 300);
        reject(new Error(`${err.message}${tail ? ` — ${tail}` : ''}`));
        return;
      }
      resolve({ stdout: String(stdout || ''), stderr: String(stderr || '') });
    });
  });
}

/** origin 이 우리 우체통 저장소를 가리키는 git 작업 폴더인지 확인 */
async function gitUsable() {
  if (!existsSync(path.join(SYNC.repoRoot, '.git'))) {
    return { ok: false, why: 'git 저장소가 아닙니다 (.git 없음)' };
  }
  try {
    await git(['rev-parse', '--is-inside-work-tree'], 15000);
    const remote = (await git(['remote', 'get-url', 'origin'], 15000)).stdout.trim();
    if (!remote) return { ok: false, why: 'git origin 원격이 없습니다' };
    const norm = remote.replace(/\.git$/i, '').replace(/^.*github\.com[/:]/i, '').toLowerCase();
    const base = path.basename(remote).replace(/\.git$/i, '').toLowerCase();
    const repoName = SYNC.repo.split('/').pop().toLowerCase();
    if (norm !== SYNC.repo.toLowerCase() && base !== repoName) {
      return { ok: false, why: `origin(${remote}) 이 ${SYNC.repo} 가 아닙니다` };
    }
    await git(['fetch', '--quiet', 'origin', SYNC.branch], 30000);
    return { ok: true, remote };
  } catch (err) {
    return { ok: false, why: `git 사용 불가: ${String(err?.message || err).split('\n')[0].slice(0, 180)}` };
  }
}

/** 우체통 파일만 골라 커밋하고 push (다른 변경은 건드리지 않음) */
async function gitCommitPush(paths, message) {
  await git(['add', '-f', '--', ...paths]);
  try {
    await git(['commit', '-m', message, '--only', '--', ...paths]);
  } catch (err) {
    const detail = String(err?.message || '').toLowerCase();
    if (!detail.includes('nothing to commit') && !detail.includes('no changes added')) throw err;
    return; // 내용이 그대로면 커밋할 것이 없다
  }
  try {
    await git(['push', '--quiet', 'origin', `HEAD:${SYNC.branch}`], 45000);
  } catch (pushErr) {
    // 피쿠리가 그사이 새 지시를 올렸을 수 있다 → 원격을 따라가고 한 번만 재시도
    await git(['fetch', '--quiet', 'origin', SYNC.branch], 30000);
    const changed = (await git(['status', '--porcelain'])).stdout
      .split('\n')
      .map((line) => line.slice(3).trim())
      .filter(Boolean)
      .filter((p) => !paths.includes(p));
    if (changed.length) {
      throw new Error(
        `원격에 새 커밋이 있고 작업 폴더에 다른 변경(${changed.length}개)이 있어 자동 병합을 멈췄습니다: ${pushErr.message.slice(0, 160)}`,
      );
    }
    await git(['rebase', `origin/${SYNC.branch}`], 45000);
    await git(['push', '--quiet', 'origin', `HEAD:${SYNC.branch}`], 45000);
  }
}

/* ── 원격 읽기 / 쓰기 (모드별) ── */

function ghHeaders() {
  return {
    Authorization: `Bearer ${SYNC.token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'bna-ai-office-bridge',
  };
}

async function ghRequest(method, remotePath, body) {
  const qs = method === 'GET' ? `?ref=${encodeURIComponent(SYNC.branch)}` : '';
  const res = await fetch(`${SYNC.api}/repos/${SYNC.repo}/contents/${remotePath}${qs}`, {
    method,
    headers: body ? { ...ghHeaders(), 'Content-Type': 'application/json' } : ghHeaders(),
    body: body ? JSON.stringify(body) : undefined,
  });
  if (method === 'GET' && res.status === 404) return { res, notFound: true };
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`GitHub ${method} ${remotePath} → ${res.status} ${text.slice(0, 160)}`);
  }
  return { res };
}

async function remoteRead(remotePath) {
  if (syncState.mode === 'token') {
    const { res, notFound } = await ghRequest('GET', remotePath);
    if (notFound) return null;
    const data = await res.json();
    if (Array.isArray(data) || data.type !== 'file') return null;
    const text = data.content
      ? Buffer.from(String(data.content).replace(/\s+/g, ''), data.encoding === 'base64' ? 'base64' : 'utf8').toString('utf8')
      : '';
    return { text, sha: data.sha };
  }
  if (syncState.mode === 'git') {
    try {
      const out = await git(['show', `origin/${SYNC.branch}:${remotePath}`], 20000);
      return { text: out.stdout, sha: '' };
    } catch {
      return null;
    }
  }
  return null;
}

async function remoteList(remoteDir) {
  if (syncState.mode === 'token') {
    const { res, notFound } = await ghRequest('GET', remoteDir);
    if (notFound) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    return data.filter((e) => e && e.type === 'file').map((e) => ({ name: e.name, path: e.path, sha: e.sha }));
  }
  if (syncState.mode === 'git') {
    await git(['fetch', '--quiet', 'origin', SYNC.branch], 30000);
    const out = await git(['ls-tree', '-r', '--name-only', `origin/${SYNC.branch}`, '--', remoteDir], 20000);
    return out.stdout
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((p) => ({ name: path.posix.basename(p), path: p }));
  }
  return [];
}

async function tokenPut(files, message) {
  for (const file of files) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const existing = await remoteRead(file.path).catch(() => null);
      if (existing && existing.text === file.text) break;
      const body = {
        message,
        content: Buffer.from(file.text, 'utf8').toString('base64'),
        branch: SYNC.branch,
      };
      if (existing?.sha) body.sha = existing.sha;
      try {
        await ghRequest('PUT', file.path, body);
        break;
      } catch (err) {
        if (attempt === 0) continue; // sha 충돌 · 일시 오류 → 한 번 더
        throw err;
      }
    }
  }
}

async function uploadFiles(files, message) {
  if (!syncState.enabled) throw new Error('GitHub 우체통이 설정되지 않았습니다');
  if (syncState.mode === 'token') return tokenPut(files, message);
  const written = [];
  for (const file of files) {
    const abs = path.join(SYNC.repoRoot, file.path);
    await fs.mkdir(path.dirname(abs), { recursive: true });
    await fs.writeFile(abs, file.text, 'utf8');
    written.push(file.path);
  }
  return gitCommitPush(written, message);
}

/** 같은 id 의 결과가 이미 완료/실패로 올라와 있으면 다시 실행하지 않는다 */
async function remoteOutboxStatus(id) {
  const found = await remoteRead(`${SYNC.outboxDir}/${id}.json`).catch(() => null);
  if (!found) return null;
  try {
    const parsed = JSON.parse(found.text);
    return {
      status: String(parsed?.status || ''),
      at: parsed?.finishedAt || parsed?.receivedAt || null,
      mode: parsed?.mode || null,
      bridgeVersion: parsed?.bridgeVersion || null,
    };
  } catch {
    return { status: 'unreadable', at: null, mode: null, bridgeVersion: null };
  }
}

/* ── 연결 판별 ── */

async function detectSync() {
  syncState.lastError = null;
  syncState.reason = '';
  if (DRY && !SYNC_ALLOW_DRY) {
    syncState.mode = 'none';
    syncState.enabled = false;
    syncState.reason = 'dry-run 모드에서는 자동 연결하지 않습니다 (start-windows.bat 로 실행하면 연결)';
    return;
  }
  if (SYNC.token) {
    syncState.mode = 'token';
    syncState.enabled = true;
    syncState.reason = 'GITHUB_TOKEN 으로 연결';
    try {
      const list = await remoteList(SYNC.inboxDir);
      syncState.reason = `GITHUB_TOKEN 으로 연결 (받은편지함 ${list.length}개)`;
    } catch (err) {
      syncState.lastError = `GitHub 확인 실패: ${String(err?.message || err).slice(0, 220)}`;
    }
    return;
  }
  const usable = await gitUsable();
  if (usable.ok) {
    syncState.mode = 'git';
    syncState.enabled = true;
    syncState.reason = `git 저장소로 연결 (${usable.remote})`;
    return;
  }
  syncState.mode = 'none';
  syncState.enabled = false;
  syncState.reason = usable.why || 'GITHUB_TOKEN 없음 · git 저장소 아님';
}

/* ── 받은편지함 확인 → 실행 ── */

async function readInboxItem(item) {
  const prompt = String(item?.prompt || item?.text || '').trim().slice(0, 20000);
  const title = item?.title ? String(item.title).slice(0, 200) : undefined;
  return {
    prompt,
    title,
    options: {
      skipAgents: Array.isArray(item?.skipAgents) ? item.skipAgents : undefined,
      activeAgents: Array.isArray(item?.activeAgents) ? item.activeAgents : undefined,
      mode: item?.mode || (item?.preset === 'kanji' ? KANJI_MODE : item?.preset === 'kanji-pic' ? PIC_MODE : null),
      sync: item?.sync && typeof item.sync === 'object' ? item.sync : null,
      debate: item?.debate && typeof item.debate === 'object' ? item.debate : null,
      exec: item?.exec && typeof item.exec === 'object' ? item.exec : null,
    },
  };
}

async function syncTick(manual = false) {
  if (!syncState.enabled || syncState.busy) return syncStatus();
  syncState.busy = true;
  try {
    const entries = (await remoteList(SYNC.inboxDir)).filter(
      (e) => e.name.endsWith('.json') && !e.name.startsWith('.') && !e.name.startsWith('_'),
    );
    // 2026-12-03: `bridge/sync/pending/` 은 "새 브릿지가 되면 돌릴 지시" 를 미리 두는 곳이다.
    //   구버전(≤v1.4.0)은 이 폴더를 아예 보지 않으므로, 모르는 mode 로 잘못 돌아가는 일이 없다.
    const pending = (await remoteList(SYNC.pendingDir).catch(() => []))
      .filter((e) => e.name.endsWith('.json') && !e.name.startsWith('.') && !e.name.startsWith('_'))
      .map((e) => ({ ...e, fromPending: true }));
    if (pending.length) entries.push(...pending);
    for (const entry of entries) {
      const id = entry.name.replace(/\.json$/i, '');
      if (!id) continue;
      const prior = syncState.processed[id];
      // 이미 처리한 id 는 건너뛴다. 다만 pending 지시는 한 번 더 확인한다 —
      //   구버전이 잘못 해석해 끝낸 경우 새 브릿지가 다시 집으려면 결과의 mode 를 봐야 한다.
      if (prior && !(entry.fromPending && !prior.rechecked)) continue;
      const file = await remoteRead(entry.path);
      if (!file) continue;
      let item = {};
      try {
        item = JSON.parse(file.text);
      } catch {
        syncState.processed[id] = { at: nowIso(), status: 'error', error: 'JSON 아님' };
        await saveSyncState();
        console.log(`[sync] ${entry.path} 를 JSON 으로 읽지 못했습니다`);
        continue;
      }
      const parsed = await readInboxItem(item);
      if (!parsed.prompt) {
        syncState.processed[id] = { at: nowIso(), status: 'error', error: 'prompt 없음' };
        await saveSyncState();
        console.log(`[sync] ${entry.path} 에 prompt 가 없습니다`);
        continue;
      }
      // 2026-12-04: 같은 id 의 결과가 이미 있어도 "다른 모드로 잘못 끝난 결과"면 다시 집는다.
      //   (예: 구버전 브릿지가 `claude-exec` 를 모른 채 일반 3단계로 돌려 done 을 찍은 경우)
      const wantMode = normalizeMode(parsed.options?.mode) || null;
      const done = await remoteOutboxStatus(id).catch(() => null);
      const runningHere = !!(prior && prior.taskId && tasks.has(prior.taskId));
      const decision = decidePickup({ prior, outbox: done, wantMode, runningHere });
      if (decision === 'run') {
        if (prior && done && (done.status === 'done' || done.status === 'error')) {
          console.log(
            `[sync] ${id} — 지난 결과가 다른 모드(${done.mode || '없음'}, 브릿지 ${done.bridgeVersion || '?'})로 끝나 다시 실행합니다`,
          );
        }
      } else if (decision === 'skip-record') {
        syncState.processed[id] = { at: nowIso(), status: done.status, taskId: null, rechecked: true };
        await saveSyncState();
        continue;
      } else if (decision === 'skip-rechecked') {
        if (prior && !prior.rechecked) {
          prior.rechecked = true;
          if (done && (done.status === 'done' || done.status === 'error')) prior.status = done.status;
          await saveSyncState();
        }
        continue;
      } else {
        continue;
      }
      // 먼저 기록해 두어 다음 주기에 두 번 실행되지 않게 한다
      syncState.processed[id] = { at: nowIso(), status: 'queued', taskId: null };
      await saveSyncState();
      const task = createTask(parsed.prompt, parsed.title, {
        ...parsed.options,
        source: 'github',
        syncId: id,
      });
      syncState.processed[id] = { at: nowIso(), status: 'running', taskId: task.id };
      await saveSyncState();
      console.log(`[sync] GitHub 우체통 지시 접수 ${id} → ${task.id} — ${task.title}`);
      try {
        await uploadFiles(
          [
            {
              path: `${SYNC.outboxDir}/${id}.json`,
              text: redactSecrets(
                JSON.stringify(
                  {
                    id,
                    source: 'github-mailbox',
                    status: 'running',
                    title: parsed.title || task.title,
                    prompt: parsed.prompt,
                    mode: task.mode || null,
                    agents: task.stages,
                    skippedAgents: task.skippedAgents || [],
                    taskId: task.id,
                    receivedAt: nowIso(),
                    bridgeVersion: VERSION,
                  },
                  null,
                  2,
                ),
              ),
            },
          ],
          `sync: picked up ${id}`,
        );
      } catch (err) {
        // 접수 표시는 실패해도 작업은 계속한다
        console.log(`[sync] 접수 표시 실패 ${id}: ${String(err?.message || err).slice(0, 160)}`);
      }
    }
    syncState.lastCheckAt = nowIso();
    if (entries.length || manual) syncState.lastSyncAt = nowIso();
    syncState.lastError = null;
  } catch (err) {
    syncState.lastError = String(err?.message || err).slice(0, 300);
    console.log(`[sync] 확인 실패: ${syncState.lastError}`);
  } finally {
    syncState.busy = false;
  }
  return syncStatus();
}

/* ── 작업 완료 → outbox 업로드 (PC 에서 시작한 작업도 포함) ── */

async function writeLocalMirror(files) {
  try {
    await fs.mkdir(SYNC_MIRROR_OUTBOX, { recursive: true });
    for (const file of files) {
      await fs.writeFile(path.join(SYNC_MIRROR_OUTBOX, path.basename(file.path)), file.text, 'utf8');
    }
  } catch {
    /* mirror is best-effort */
  }
}

/**
 * 4자 토론이면 `reports/{날짜}-{제목}.md` · `.html` 도 같이 만든다.
 * 사람이 읽는 결과만 따로 모으는 폴더다 — 빛나님이 탐색기에서 찾지 않아도 되게.
 * (어떤 작업이 대상인지는 lib/report-export.mjs 의 buildTaskReportFiles 가 정한다 — 실패·dry-run 제외)
 */
function reportFilesForTask(task, title, body) {
  try {
    return buildTaskReportFiles({
      mode: task.mode,
      status: task.status,
      title,
      body,
      finishedAt: task.finishedAt || Date.now(),
      dry: DRY,
    });
  } catch (err) {
    log(task, 'sync', `보고서 파일을 만들지 못했습니다: ${String(err?.message || err).slice(0, 160)}`);
    return [];
  }
}

/**
 * 같은 PC 폴더(탐색기)에서 바로 열 수 있게 reports/ 에도 써 둔다.
 * git 저장소(git 모드)는 uploadFiles 가 쓰기+커밋을 같이 하므로 건드리지 않는다
 * (이미 받아 둔 파일과 부딪히지 않게).
 */
async function writeLocalReports(files) {
  if (!files.length) return;
  if (existsSync(path.join(SYNC.repoRoot, '.git'))) return;
  try {
    for (const file of files) {
      const abs = path.join(SYNC.repoRoot, file.path);
      await fs.mkdir(path.dirname(abs), { recursive: true });
      await fs.writeFile(abs, file.text, 'utf8');
    }
  } catch {
    /* best-effort — 우체통 업로드는 계속한다 */
  }
}

async function publishTask(task) {
  const key = task.syncId || task.id;
  const title = task.deliverable?.title || task.title;
  const body = task.deliverable?.body || buildBody(task);
  const payload = {
    id: key,
    source: task.syncId ? 'github-mailbox' : 'pc',
    status: task.status,
    title,
    prompt: task.prompt,
    mode: task.mode || null,
    agents: task.stages,
    skippedAgents: task.skippedAgents || [],
    warnings: task.warnings,
    createdAt: task.createdAt,
    finishedAt: task.finishedAt,
    taskId: task.id,
    bridgeVersion: VERSION,
    body,
  };
  const md = `# ${title}\n\n${body}`;
  const outboxFiles = [
    { path: `${SYNC.outboxDir}/${key}.md`, text: redactSecrets(md) },
    { path: `${SYNC.outboxDir}/${key}.json`, text: redactSecrets(JSON.stringify(payload, null, 2)) },
  ];
  const reportFiles = reportFilesForTask(task, title, body).map((file) => ({
    path: file.path,
    text: redactSecrets(file.text),
  }));
  await writeLocalMirror(outboxFiles);
  await writeLocalReports(reportFiles);
  if (!syncState.enabled) {
    log(task, 'sync', 'GitHub 우체통 미설정 — 결과는 이 PC(bridge/out)에만 저장했습니다');
    if (reportFiles.length) log(task, 'sync', `보고서도 이 PC에 저장했습니다 — ${reportFiles[0].path}`);
    return;
  }
  try {
    await uploadFiles([...outboxFiles, ...reportFiles], `sync: result ${key} (${task.status})`);
    syncState.lastSyncAt = nowIso();
    syncState.lastError = null;
    if (task.syncId) syncState.processed[task.syncId] = { at: nowIso(), status: task.status, taskId: task.id };
    await saveSyncState();
    log(task, 'sync', `GitHub 우체통에 결과를 올렸습니다 — ${SYNC.outboxDir}/${key}.md`);
    if (reportFiles.length) {
      log(task, 'sync', `읽기 좋은 보고서도 함께 저장했습니다 — ${reportFiles[0].path.replace(/\.md$/, '')}`);
    }
  } catch (err) {
    syncState.lastError = String(err?.message || err).slice(0, 300);
    if (task.syncId) syncState.processed[task.syncId] = { at: nowIso(), status: 'error', taskId: task.id };
    await saveSyncState();
    log(task, 'sync', `GitHub 우체통 업로드 실패: ${syncState.lastError}`);
  }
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
    gemini: {
      // GEMINI_API_KEY 가 있으면 CLI 설치 없이도 '연결됨' — 사무실 화면의 제미나이 상태등이 켜진다
      installed: DRY ? false : !!geminiApiKey() || clis.gemini.installed,
      version: clis.gemini.version,
      mode: DRY ? 'none' : geminiApiKey() ? 'api' : clis.gemini.installed ? 'cli' : 'none',
      model: !DRY && geminiApiKey() ? geminiModel() : '',
      detail: DRY ? 'dry-run 모드' : geminiApiKey() ? `Gemini API (${geminiModel()})` : clis.gemini.detail,
    },
    openai: {
      installed: !DRY && !!process.env.OPENAI_API_KEY,
      model: OPENAI_MODEL,
      detail: process.env.OPENAI_API_KEY ? '키 설정됨' : 'OPENAI_API_KEY 없음',
    },
  },
  kanji: {
    repo: `${KANJI_DATA.repo}/${KANJI_DATA.dataPath}`,
    branch: KANJI_DATA.branch,
    batchSize: KANJI_DATA.batchSize,
    cacheDir: KANJI_DATA.cacheDir,
    localDir: KANJI_DATA.localDirs.find((d) => existsSync(path.join(d, 'index.js'))) || null,
  },
  pic: {
    mode: PIC_MODE,
    levels: PIC_DATA.levels,
    batchSize: PIC_DATA.batchSize,
    siteBase: PIC_DATA.siteBase,
    imgCacheDir: PIC_DATA.imgCacheDir,
    localSiteDir: PIC_DATA.localSiteDirs.find((d) => existsSync(path.join(d, 'img'))) || null,
  },
  sync: syncStatus(),
  kanjiSiteSync: kanjiSiteSyncStatus(),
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
<li>Gemini: ${geminiApiKey() ? `Gemini API (${geminiModel()})` : clis.gemini.installed ? 'CLI 설치됨 ' + clis.gemini.version : '미설치'}</li>
<li>OpenAI API: ${process.env.OPENAI_API_KEY ? '키 설정됨' : '키 없음'}</li>
<li>GitHub 공용 우체통: ${syncState.enabled ? `${syncState.mode === 'token' ? 'GitHub 토큰' : 'git'} 연결 (${SYNC.repo})` : `미설정 — ${syncState.reason}`}</li>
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
        mode: body.mode || (body.preset === 'kanji' ? KANJI_MODE : body.preset === 'kanji-pic' ? PIC_MODE : null),
        debate: body.debate,
        exec: body.exec,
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
            exec: body.exec || task.exec,
          },
        );
        return json(res, 200, { ok: true, id: next.id, stages: next.stages, skipped: next.skippedAgents });
      }
      return json(res, 200, { ok: true, ...publicTask(task) });
    }
    if (pathname === '/api/inbox') {
      return json(res, 200, { ok: true, inbox: INBOX, outbox: OUTBOX });
    }
    if (pathname === '/api/sync') {
      return json(res, 200, { ok: true, sync: syncStatus() });
    }
    if (pathname === '/api/sync/now' && req.method === 'POST') {
      const sync = await syncTick(true);
      return json(res, 200, { ok: true, sync });
    }
    if (pathname === '/api/kanji-site-sync' && req.method === 'GET') {
      return json(res, 200, { ok: true, kanjiSiteSync: kanjiSiteSyncStatus() });
    }
    if (pathname === '/api/kanji-site-sync/now' && req.method === 'POST') {
      const raw = await readBody(req);
      let body = {};
      try {
        body = JSON.parse(raw || '{}');
      } catch {
        body = {};
      }
      const picked = kanjiSiteTarget();
      if (!picked.dir) return json(res, 400, { ok: false, error: 'PC 동기화 폴더를 찾지 못했습니다', candidates: picked.candidates });
      try {
        const report = await syncKanjiSite({
          targetDir: picked.dir,
          repo: KANJI_SITE_SYNC.repo,
          branch: KANJI_SITE_SYNC.branch,
          paths: Array.isArray(body.paths) ? body.paths : null,
          force: !!body.force,
          dryRun: !!body.dryRun || DRY,
          token: SYNC.token,
          statePath: KANJI_SITE_SYNC.stateFile,
          log: (msg) => console.log(`[kanji-sync] ${msg}`),
        });
        KANJI_SITE_SYNC.lastCheckAt = nowIso();
        KANJI_SITE_SYNC.lastResult = {
          at: KANJI_SITE_SYNC.lastCheckAt,
          trigger: 'api',
          commit: report.head?.short || null,
          method: report.method,
          written: report.written.length,
        };
        return json(res, 200, { ok: true, report, markdown: buildKanjiSiteSyncMarkdown(report) });
      } catch (err) {
        return json(res, 500, { ok: false, error: String(err?.message || err) });
      }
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
  // GitHub 우체통 폴더는 저장소에 그대로 두어 git 모드에서도 커밋된다
  for (const dir of [
    path.join(SYNC.repoRoot, 'bridge', 'sync', 'inbox'),
    path.join(SYNC.repoRoot, 'bridge', 'sync', 'outbox'),
  ]) {
    await fs.mkdir(dir, { recursive: true }).catch(() => {});
    const keep = path.join(dir, '.gitkeep');
    if (!existsSync(keep)) await fs.writeFile(keep, '', 'utf8').catch(() => {});
  }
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
        exec: item?.exec,
      });
      console.log(`[inbox] 작업 등록 ${task.id} — ${task.title}`);
    }
  } catch {
    /* file missing — ignore */
  }
}

/* ───────────── boot ───────────── */

async function boot() {
  if (CLAUDE_EXEC_SELFTEST) {
    claudeExecSelftest();
    return;
  }
  if (process.argv.includes('--cli-plan-selftest')) {
    cliPlanSelftest();
    return;
  }
  if (KANJI_SELFTEST) {
    await ensureDirs();
    await kanjiSelftest();
    return;
  }
  if (PIC_SELFTEST) {
    await ensureDirs();
    await picSelftest();
    return;
  }
  await ensureDirs();
  await loadSyncState();
  await detectSync();
  await detectCli('claude', 'CLAUDE_CMD');
  await detectCli('gemini', 'GEMINI_CMD');
  console.log(`빛나님 AI 사무실 브릿지 v${VERSION}`);
  console.log(`  주소      http://localhost:${PORT}`);
  console.log(`  사무실    ${existsSync(path.join(OFFICE_DIR, 'index.html')) ? OFFICE_DIR : '없음 (npm run build 필요)'}`);
  console.log(`  결과 저장 ${OUT_DIR}`);
  console.log(`  Claude    ${clis.claude.installed ? clis.claude.version || '설치됨' : '미설치'}`);
  console.log(
    `  Gemini    ${
      DRY
        ? 'dry-run (호출 안 함)'
        : geminiApiKey()
          ? `Gemini API (${geminiModel()})`
          : clis.gemini.installed
            ? clis.gemini.version || '설치됨'
            : '미설치'
    }`,
  );
  console.log(`  OpenAI    ${process.env.OPENAI_API_KEY ? OPENAI_MODEL : '키 없음'}`);
  console.log(
    `  우체통    ${
      syncState.enabled
        ? `${syncState.mode === 'token' ? 'GitHub 토큰' : 'git'} 연결 · ${SYNC.repo}@${SYNC.branch} (${Math.round(SYNC.intervalMs / 1000)}초마다 확인)`
        : `미설정 — ${syncState.reason}`
    }`,
  );
  if (DRY) console.log('  모드      dry-run (실제 CLI 호출 없음)');
  server.listen(PORT, HOST, () => {
    console.log(`\n준비 완료 — 브라우저에서 http://localhost:${PORT} 를 여세요.`);
  });
  setInterval(pollInbox, 1200);
  pollInbox();
  if (syncState.enabled) {
    setInterval(() => {
      syncTick().catch(() => {});
    }, SYNC.intervalMs);
    syncTick().catch(() => {});
  }
  const siteTarget = kanjiSiteTarget();
  if (KANJI_SITE_SYNC.auto && !DRY && siteTarget.dir) {
    console.log(
      `  PC 동기화 ${siteTarget.dir} ← ${KANJI_SITE_SYNC.repo}@${KANJI_SITE_SYNC.branch}`
        + ` (켜질 때 · ${Math.round(KANJI_SITE_SYNC.intervalMs / 60000)}분마다 확인)`,
    );
    setTimeout(() => {
      kanjiSiteAutoSync('startup').catch(() => {});
    }, 4000);
    setInterval(() => {
      kanjiSiteAutoSync('interval').catch(() => {});
    }, KANJI_SITE_SYNC.intervalMs);
  } else if (KANJI_SITE_SYNC.auto && !DRY) {
    console.log(`  PC 동기화 대상 폴더 없음 — 확인한 곳: ${siteTarget.candidates.map((c) => c.dir).join(' / ')}`);
  }
}

boot();

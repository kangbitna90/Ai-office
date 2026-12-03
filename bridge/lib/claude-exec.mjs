#!/usr/bin/env node
/**
 * 빛나님 AI 사무실 · PC 클로드 실행 모드 (bridge/lib/claude-exec.mjs)
 *
 * 왜 필요한가 (2026-12-04):
 *   우체통 지시는 지금까지 `claude -p` 에 지시문만 넣고 "대본·집필 담당" 틀로 감싸
 *   A4 한 장짜리 초안을 받는 데만 썼습니다. 그런데 빛나님은 PC 의 `클로드코드_\두자춘`
 *   폴더에 단락별 AivisSpeech 음성을 넣어 두고 "영상 제작을 바로 시작"하기를 원합니다.
 *   영상 제작은 ① 작업 폴더의 음성 파일을 읽고(로컬 파일 접근) ② 코드를 쓰고 그림을 그려
 *   ③ ffmpeg 로 렌더하는 일이라, 텍스트 초안으로는 끝나지 않습니다. 게다가 기존 CLI
 *   제한시간 기본값은 4분(240초)입니다.
 *
 *   → `mode: "claude-exec"` 는 지시문을 **감싸지 않고 그대로** 클로드에 넘기고,
 *     지정한 작업 폴더에서 실행하며, 파일 쓰기·명령 실행 권한을 주고,
 *     제한시간을 길게(기본 3시간) 잡습니다. 진행 상황은 사무실 화면 로그로 흘리고,
 *     끝나면 `output/` 산출물 목록과 클로드의 마지막 보고를 우체통에 돌려줍니다.
 *
 * 지키는 것
 *   1) 지시문은 자르거나 덧붙이지 않는다 — 빛나님이 정한 제작 기준이 그대로 전달되어야 한다.
 *      (우체통 파일 자체는 server.mjs 의 20,000자 상한을 그대로 따른다)
 *   2) 작업 폴더를 찾지 못하면 **아무것도 실행하지 않고** 확인한 경로 목록을 보고한다.
 *   3) 원본 음성·자료는 읽기만 하고 지우거나 덮어쓰지 말라고 지시문에 못 박는다 (실행 쪽 책임).
 *   4) 권한 플래그는 이 모드에서만 붙는다. 다른 모드의 클로드 호출 방식은 그대로 둔다.
 *
 * 외부 패키지 없이 Node 18+ 만으로 동작합니다.
 */
import path from 'node:path';

/* ───────────── 모드 이름과 기본값 ───────────── */

export const CLAUDE_EXEC_MODE = 'claude-exec';
/** 기본 작업 폴더 이름 — `클로드코드_\두자춘` */
export const DEFAULT_FOLDER = '두자춘';
/** PC 에서 작업 폴더를 담아 두는 상위 폴더 이름 (2026-12-02 부터 `C:\클로드코드_\…`) */
export const WORK_ROOT_NAME = '클로드코드_';
export const DEFAULT_TIMEOUT_MS = 3 * 60 * 60 * 1000; // 3시간
export const MIN_TIMEOUT_MS = 2 * 60 * 1000; // 2분 — 실수로 0 을 넣어 바로 죽는 일 방지
export const MAX_TIMEOUT_MS = 8 * 60 * 60 * 1000; // 8시간

/** `claude-exec` 로 해석되는 값들 */
const MODE_ALIASES = new Set([
  CLAUDE_EXEC_MODE,
  'claude-exec-mode',
  'claude-work',
  'claude-build',
  'claude-run',
  '클로드실행',
  '클로드-실행',
]);

/**
 * @param {unknown} raw
 * @returns {boolean}
 */
export function isClaudeExecMode(raw) {
  const key = String(raw ?? '').trim().toLowerCase();
  if (!key) return false;
  return MODE_ALIASES.has(key);
}

function clampNumber(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

/**
 * 우체통 JSON 의 `exec` 블록을 안전한 옵션으로 바꾼다.
 * `exec` 가 없어도 폴더 기본값(`두자춘`)으로 동작한다.
 *
 * @param {unknown} raw
 * @returns {{ folder: string, cwd: string|null, timeoutMs: number,
 *             permission: 'skip'|'accept-edits', model: string|null }}
 */
export function parseExecOptions(raw) {
  const o = raw && typeof raw === 'object' ? raw : {};
  const folder = String(o.folder ?? DEFAULT_FOLDER).trim() || DEFAULT_FOLDER;
  const cwd = String(o.cwd ?? '').trim();
  const model = String(o.model ?? '').trim();
  const permissionKey = String(o.permission ?? '').trim().toLowerCase();
  const permission = ['accept-edits', 'acceptedits', 'accept_edits', 'edits'].includes(permissionKey)
    ? 'accept-edits'
    : 'skip';
  return {
    folder,
    cwd: cwd || null,
    timeoutMs: clampNumber(o.timeoutMs, MIN_TIMEOUT_MS, MAX_TIMEOUT_MS, DEFAULT_TIMEOUT_MS),
    permission,
    model: model || null,
  };
}

/**
 * `claude` 에 넘길 인자 (지시문은 표준입력으로 간다 — 명령줄 길이·인용 문제 회피).
 * 기본값은 무인 실행에 필요한 권한까지 넘긴다. 빛나님 PC 의 로컬 폴더에서
 * 파일을 쓰고 ffmpeg 를 돌려야 하므로 `--dangerously-skip-permissions` 를 쓴다.
 *
 * @param {ReturnType<typeof parseExecOptions>} options
 * @param {{ stream?: boolean }} [opts] stream=true 면 진행 로그용 JSON 줄 출력
 * @returns {string[]}
 */
export function buildClaudeArgs(options, opts = {}) {
  const o = options || parseExecOptions(null);
  const args = ['-p'];
  if (opts.stream) args.push('--output-format', 'stream-json', '--verbose');
  if (o.permission === 'accept-edits') args.push('--permission-mode', 'acceptEdits');
  else args.push('--dangerously-skip-permissions');
  if (o.model) args.push('--model', o.model);
  return args;
}

/* ───────────── 작업 폴더 찾기 ───────────── */

/** 폴더 이름 비교용 — 대소문자·공백·구분자 무시, 韓/中 표기 모두 */
export function folderMatches(name, folder) {
  const norm = (s) => String(s ?? '').toLowerCase().replace(/[\s_\-·.]/g, '');
  const target = norm(folder);
  if (!target) return false;
  const n = norm(name);
  if (!n) return false;
  if (n === target || n.includes(target)) return true;
  // 「杜子春」처럼 한자로 만든 폴더명, 영문 표기(doujiasun / toshishun)도 받아 준다
  const extra = ['杜子春', 'doujiasun', 'doojiasun', 'toshishun'];
  return extra.some((alias) => n.includes(norm(alias)));
}

/**
 * 확인해 볼 경로 목록. 실제 존재 확인은 resolveWorkDir 가 한다.
 * (윈도우 기준 — 드라이브 문자는 C~Z 를 훑는다)
 *
 * @param {{ folder?: string, drives?: string[], home?: string, platform?: string }} [opts]
 * @returns {string[]}
 */
export function workDirCandidates(opts = {}) {
  const folder = String(opts.folder || DEFAULT_FOLDER).trim() || DEFAULT_FOLDER;
  const platform = opts.platform || process.platform;
  const win = platform === 'win32';
  const p = win ? path.win32 : path.posix;
  const home = String(opts.home || process.env.USERPROFILE || process.env.HOME || '').trim();
  const drives = Array.isArray(opts.drives) && opts.drives.length
    ? opts.drives
    : win
      ? 'CDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((d) => `${d}:\\`)
      : ['/'];
  const out = [];
  const push = (v) => {
    const s = String(v || '').trim();
    if (s && !out.includes(s)) out.push(s);
  };

  // 1) 드라이브 루트의 `클로드코드_\<folder>` — 가장 흔한 자리
  for (const drive of drives) push(p.join(drive, WORK_ROOT_NAME, folder));

  // 2) 사용자 폴더 아래 바탕 화면·문서 (원드라이브 포함)
  if (home) {
    const bases = [
      home,
      p.join(home, 'Desktop'),
      p.join(home, 'Documents'),
      p.join(home, 'OneDrive'),
      p.join(home, 'OneDrive', 'Desktop'),
      p.join(home, 'OneDrive', '바탕 화면'),
      p.join(home, 'OneDrive', '문서'),
      p.join(home, '바탕 화면'),
      p.join(home, '문서'),
    ];
    for (const base of bases) push(p.join(base, WORK_ROOT_NAME, folder));
    // 3) `클로드코드_` 이름 없이 바로 둔 경우
    for (const base of [p.join(home, 'Desktop'), p.join(home, 'Documents'), p.join(home, 'OneDrive', '바탕 화면')]) {
      push(p.join(base, folder));
    }
  }
  return out;
}

/**
 * 작업 폴더를 찾는다.
 *   1) `exec.cwd` 가 있으면 그것만 확인 (빛나님이 직접 적어 준 경로를 먼저 믿는다)
 *   2) 아니면 후보 경로를 순서대로 확인
 *   3) 그래도 없으면 각 드라이브의 `클로드코드_` 안 폴더 이름을 훑어 비슷한 것을 찾는다
 *
 * @param {{
 *   options?: ReturnType<typeof parseExecOptions>,
 *   env?: object, platform?: string, drives?: string[],
 *   exists?: (p: string) => boolean, listDir?: (p: string) => string[]
 * }} [io]
 * @returns {{ dir: string|null, tried: string[], nearby: string[], source: string }}
 */
export function resolveWorkDir(io = {}) {
  const options = io.options || parseExecOptions(null);
  const platform = io.platform || process.platform;
  const p = platform === 'win32' ? path.win32 : path.posix;
  const exists = io.exists || (() => false);
  const listDir = io.listDir || (() => []);
  const tried = [];

  const check = (dir) => {
    if (!dir) return false;
    tried.push(dir);
    try {
      return !!exists(dir);
    } catch {
      return false;
    }
  };

  if (options.cwd) {
    if (check(options.cwd)) return { dir: options.cwd, tried, nearby: [], source: 'exec.cwd' };
  }

  const candidates = workDirCandidates({
    folder: options.folder,
    home: io.env?.USERPROFILE || io.env?.HOME || process.env.USERPROFILE || process.env.HOME,
    platform,
    drives: io.drives,
  });
  for (const dir of candidates) {
    if (check(dir)) return { dir, tried, nearby: [], source: 'candidate' };
  }

  // 마지막: `클로드코드_` 안의 폴더 이름을 훑는다 (폴더명이 조금 달라도 찾기)
  const roots = [];
  for (const dir of candidates) {
    const root = p.dirname(dir);
    if (!roots.includes(root)) roots.push(root);
  }
  const nearby = [];
  for (const root of roots) {
    if (!check(root)) continue;
    let names = [];
    try {
      names = listDir(root) || [];
    } catch {
      names = [];
    }
    for (const name of names) {
      const full = p.join(root, name);
      if (!nearby.includes(full)) nearby.push(full);
      if (folderMatches(name, options.folder) && check(full)) {
        return { dir: full, tried, nearby, source: 'search' };
      }
    }
  }
  return { dir: null, tried, nearby: nearby.slice(0, 40), source: 'none' };
}

/* ───────────── 출력 해석 ───────────── */

/** 터미널 색 제거 */
export function stripAnsi(text) {
  return String(text ?? '').replace(/\u001b\[[0-9;?]*[ -/]*[@-~]/g, '');
}

/**
 * `--output-format stream-json` 의 한 줄을 사무실 로그로 쓸 짧은 문장으로 바꾼다.
 * 모르는 형식이면 null.
 *
 * @param {string} line
 * @returns {{ kind: 'text'|'tool'|'result'|'system'|'error', text: string }|null}
 */
export function parseStreamEvent(line) {
  const raw = stripAnsi(line).trim();
  if (!raw || raw[0] !== '{') return null;
  let obj;
  try {
    obj = JSON.parse(raw);
  } catch {
    return null;
  }
  const type = String(obj?.type || '');
  if (type === 'assistant' || type === 'user') {
    const parts = obj?.message?.content;
    if (!Array.isArray(parts)) return null;
    const lines = [];
    for (const part of parts) {
      if (part?.type === 'text' && String(part.text || '').trim()) {
        lines.push(String(part.text).trim().replace(/\s+/g, ' ').slice(0, 300));
      } else if (part?.type === 'tool_use') {
        const name = String(part.name || '도구');
        const input = part.input && typeof part.input === 'object' ? part.input : {};
        const hint =
          input.file_path || input.path || input.command || input.description || input.pattern || input.url || '';
        lines.push(`🔧 ${name}${hint ? ` — ${String(hint).replace(/\s+/g, ' ').slice(0, 180)}` : ''}`);
      }
    }
    if (!lines.length) return null;
    return { kind: type === 'user' ? 'tool' : 'text', text: lines.join(' | ') };
  }
  if (type === 'result') {
    const text = String(obj?.result || obj?.error || '').trim();
    return { kind: obj?.is_error ? 'error' : 'result', text: text.slice(0, 400) };
  }
  if (type === 'system' && obj?.subtype) {
    return { kind: 'system', text: `${obj.subtype}${obj?.model ? ` (${obj.model})` : ''}` };
  }
  return null;
}

/** 긴 글의 끝부분만 (줄 경계에서 자른다) */
export function tailText(text, maxChars = 6000) {
  const s = stripAnsi(text).replace(/\r\n/g, '\n').trim();
  if (!s) return '';
  if (s.length <= maxChars) return s;
  const cut = s.slice(-maxChars);
  const nl = cut.indexOf('\n');
  return nl >= 0 && nl < 400 ? cut.slice(nl + 1) : cut;
}

/** 실패했을 때 빛나님이 바로 알 수 있는 한 줄 안내 */
export function describeClaudeFailure({ exitCode, stderr, stdout } = {}) {
  const text = `${stderr || ''}\n${stdout || ''}`.toLowerCase();
  if (/failed to authenticate|invalid api key|please run \/login|oauth token|claude auth login/.test(text)) {
    return '클로드 로그인이 풀렸습니다 — PC에서 `claude` 를 한 번 실행해 다시 로그인해 주세요.';
  }
  if (/usage limit|rate limit|quota|limit reached/.test(text)) {
    return '클로드 사용량 한도에 걸렸습니다 — 한도가 돌아온 뒤 같은 지시를 다시 실행하면 됩니다.';
  }
  if (/unknown option|unknown argument|invalid option|error: option/.test(text)) {
    return 'PC의 클로드 버전이 이 실행 옵션(`-p`/`--output-format`)을 받지 않습니다 — 버전 확인이 필요합니다.';
  }
  if (String(exitCode) === '143' || /sigterm|killed/.test(text)) {
    return '실행이 중간에 종료되었습니다 (시간 초과 또는 창 닫힘). 폴더에 남은 파일부터 확인하세요.';
  }
  return '';
}

/**
 * 우체통에 올릴 결과 본문. 산출물 파일 목록은 실행 쪽에서 넘겨 준다.
 *
 * @param {{
 *   ok: boolean, cwd: string, exitCode: number|null, durationMs: number,
 *   timeoutMs: number, outputText: string, stderrTail?: string,
 *   outputs?: { path: string, size: number }[], notes?: string[], hint?: string
 * }} r
 */
export function buildExecReport(r) {
  const secs = Math.max(0, Math.round((Number(r.durationMs) || 0) / 1000));
  const took = secs < 90 ? `약 ${Math.max(1, secs)}초` : `약 ${Math.round(secs / 60)}분`;
  const lines = [];
  lines.push(r.ok ? '✅ 클로드 실행이 끝났습니다.' : '❌ 클로드 실행이 정상 종료되지 않았습니다.');
  lines.push('');
  lines.push(`- 작업 폴더: \`${r.cwd || '확인 실패'}\``);
  lines.push(`- 걸린 시간: ${took} (제한 ${Math.round((r.timeoutMs || 0) / 60000)}분)`);
  if (r.exitCode !== null && r.exitCode !== undefined) lines.push(`- 종료 코드: ${r.exitCode}`);
  if (r.hint) lines.push(`- 안내: ${r.hint}`);
  for (const note of r.notes || []) lines.push(`- ${String(note).replace(/^-\s*/, '')}`);
  lines.push('');
  if (Array.isArray(r.outputs) && r.outputs.length) {
    lines.push('## 산출물');
    for (const f of r.outputs.slice(0, 40)) lines.push(`- \`${f.path}\` — ${formatSize(f.size)}`);
    if (r.outputs.length > 40) lines.push(`- …그 밖에 ${r.outputs.length - 40}개`);
  } else {
    lines.push('## 산출물');
    lines.push('- `output/` 에서 만든 파일을 찾지 못했습니다. 아래 클로드 보고를 확인하세요.');
  }
  lines.push('');
  lines.push('## 클로드 마지막 보고');
  const body = tailText(r.outputText, 6000);
  lines.push(body || '(출력이 비어 있습니다)');
  if (r.stderrTail && String(r.stderrTail).trim()) {
    lines.push('');
    lines.push('## 표준오류 (끝부분)');
    lines.push('```');
    lines.push(tailText(r.stderrTail, 1500));
    lines.push('```');
  }
  return lines.join('\n');
}

export function formatSize(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '0B';
  if (n < 1024) return `${n}B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)}KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)}MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)}GB`;
}

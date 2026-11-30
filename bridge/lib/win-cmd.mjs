/**
 * Windows 명령줄 인용 도우미 + npm `.cmd` 셔틀 우회 (외부 패키지 없음)
 *
 * ── 1) 왜 cmd.exe 를 거치면 안 되는가 (2026-12-01 실제 윈도우 실행에서 확인)
 *   spawn('cmd.exe', ['/d', '/s', '/c', '"C:\\...\\gemini" "-p" "너는 ..."'], { windowsVerbatimArguments: true })
 *   → 'C:\Users\user\AppData\Roaming\npm\gemini" "-p" "너는' is not recognized as an internal or external command
 *
 *   · `cmd.exe /s /c` 는 명령 문자열의 **첫 글자와 마지막 따옴표 문자를 지운다**.
 *   · `cmd.exe` 는 명령줄에 **줄바꿈**이 있으면 그 줄까지만 명령으로 읽는다.
 *   · `%`·`!`·`^`·`&`·`|`·`<`·`>` 는 따옴표 안에서도 cmd 가 해석한다.
 *   · npm 이 만든 `gemini.cmd` 셔틀은 받은 인자를 `%*` 로 **한 번 더** 펼친다.
 *
 * ── 2) 그래서 이렇게 부른다 (2026-12-01 이후)
 *   npm 전역 설치는 `%APPDATA%\npm\gemini.cmd` 같은 셔틀을 만들고, 실제 코드는
 *   `…\node_modules\@google\gemini-cli\bundle\gemini.js` 에 있다.
 *   → 셔틀(.cmd/.bat) 안에서 **진입 JS 파일 경로**를 읽어내고,
 *     `cmd.exe` 없이 `node <진입파일> <인자...>` 로 바로 실행한다 (`windowsHide: true`).
 *   → 인자는 CreateProcess 로 그대로 전달되므로 인용·줄바꿈·`%` 문제가 사라진다.
 *   → 셔틀에서 진입 파일을 못 찾을 때만 예전처럼 cmd.exe 로 부른다 (인자 안전 검사 유지).
 *
 *   buildWinCmdLine() 은 그 예비 경로(cmd.exe)용 인용 도우미로 남겨 둔다.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

/** cmd.exe 가 따옴표 안에서도 해석하는 문자 + 줄바꿈 */
const CMD_UNSAFE_RE = /[\r\n"%!^&|<>]/;

/**
 * CreateProcess/CommandLineToArgvW 규칙으로 인자 하나를 감싼다.
 * (Python subprocess.list2cmdline 과 같은 규칙)
 * @param {unknown} value
 * @param {boolean} [force] 공백이 없어도 항상 따옴표로 감쌀지
 */
export function quoteWinArg(value, force = false) {
  const s = String(value ?? '');
  if (!force && s && !/[\s"]/.test(s)) return s;
  let out = '"';
  let slashes = 0;
  for (const ch of s) {
    if (ch === '\\') {
      slashes += 1;
      continue;
    }
    if (ch === '"') {
      out += '\\'.repeat(slashes * 2 + 1) + '"';
      slashes = 0;
      continue;
    }
    if (slashes) {
      out += '\\'.repeat(slashes);
      slashes = 0;
    }
    out += ch;
  }
  if (slashes) out += '\\'.repeat(slashes * 2);
  return `${out}"`;
}

/**
 * `cmd.exe /d /s /c` 에 그대로 넘길 한 줄 명령을 만든다.
 * 실행 파일은 항상 따옴표로 감싸고, 전체를 한 겹 더 감싸서 /s 의 앞뒤 따옴표 제거를 견딘다.
 * @param {string} bin
 * @param {string[]} [args]
 */
export function buildWinCmdLine(bin, args = []) {
  const parts = [quoteWinArg(bin, true), ...args.map((a) => quoteWinArg(a))];
  return `"${parts.join(' ')}"`;
}

/**
 * cmd.exe 명령줄 인자로 넘겨도 안전한지 검사한다.
 * @param {unknown} value
 * @param {number} [maxLength] 명령줄 길이 제한(8191자)을 넘지 않게 하는 권장 상한
 * @returns {string} 문제가 없으면 '', 있으면 이유
 */
export function cmdArgProblem(value, maxLength = 7000) {
  const s = String(value ?? '');
  if (/[\r\n]/.test(s)) return '줄바꿈이 들어 있어 cmd.exe 가 한 줄만 실행합니다';
  if (/%|!|\^/.test(s)) return '%·!·^ 는 cmd.exe 가 따옴표 안에서도 해석합니다';
  if (/[&|<>]/.test(s)) return '&·|·<·> 는 cmd.exe 가 명령 연산자로 해석합니다';
  if (s.includes('"')) return '인용부호가 들어 있어 .cmd 실행 파일이 인자를 다시 해석합니다';
  if (s.length > maxLength) return `인자가 너무 깁니다 (${s.length}자 > ${maxLength}자)`;
  return '';
}

/**
 * @param {unknown} value
 * @param {number} [maxLength]
 */
export function isCmdSafeArg(value, maxLength = 7000) {
  return cmdArgProblem(value, maxLength) === '';
}

/* ───────────── npm `.cmd` / `.bat` 셔틀 → 진입 JS 파일 ───────────── */

/** `%dp0%\node_modules\...js` · `%~dp0\node_modules\...js` (npm 6/7+ 셔틀) */
const SHIM_REL_RE = /(?:"|')?(?:%dp0%|%~dp0)[\\/]+([^"'\r\n]+?\.(?:js|mjs|cjs))(?:"|')?/i;
/** 셔틀에 절대 경로로 박혀 있는 경우: "C:\...\bundle\gemini.js" */
const SHIM_ABS_RE = /["']([A-Za-z]:[\\/][^"'\r\n]+?\.(?:js|mjs|cjs))["']/;

/**
 * 셔틀(.cmd/.bat) 내용에서 진입 JS 파일의 상대/절대 경로를 뽑는다.
 * @param {unknown} shimText
 * @returns {string} 셔틀 기준 상대 경로(역슬래시) 또는 절대 경로, 못 찾으면 ''
 */
export function parseShimEntry(shimText) {
  const text = String(shimText ?? '');
  const rel = SHIM_REL_RE.exec(text);
  if (rel) return rel[1].replace(/\//g, '\\');
  const abs = SHIM_ABS_RE.exec(text);
  if (abs) return abs[1].replace(/\//g, '\\');
  return '';
}

function defaultExists(p) {
  try {
    return existsSync(p);
  } catch {
    return false;
  }
}

function defaultRead(p) {
  return readFileSync(p, 'utf8');
}

/**
 * npm 셔틀(.cmd/.bat) 파일을 읽어 실제로 실행할 JS 진입 파일의 절대 경로를 돌려준다.
 *
 * npm 7+ 셔틀:
 *   … " "%_prog%"  "%dp0%\node_modules\@google\gemini-cli\bundle\gemini.js" %*
 * npm 6 셔틀:
 *   …  "%~dp0\node_modules\@google\gemini-cli\bundle\gemini.js" %*
 *
 * @param {string} shimPath `.cmd`/`.bat` 파일 경로
 * @param {{ exists?: (p: string) => boolean, readFile?: (p: string) => string }} [io] 테스트용 주입
 * @returns {string} 존재하는 진입 파일의 절대 경로, 못 찾으면 ''
 */
export function resolveShimEntry(shimPath, io = {}) {
  const exists = io.exists || defaultExists;
  const read = io.readFile || defaultRead;
  const shim = String(shimPath ?? '');
  let text = '';
  try {
    text = read(shim);
  } catch {
    return '';
  }
  const found = parseShimEntry(text);
  if (!found) return '';
  const dir = path.win32.dirname(shim);
  const entry = path.win32.isAbsolute(found) ? path.win32.normalize(found) : path.win32.normalize(path.win32.join(dir, found));
  if (exists(entry)) return entry;
  // Linux/macOS 에서 Windows 셔틀을 그대로 시험할 때: 같은 경로를 '/' 구분자로도 확인한다
  // (Win32 API 는 '/' 도 구분자로 받으므로 윈도우에서도 해가 없다)
  const hostForm = entry.split('\\').join('/');
  if (hostForm !== entry && exists(hostForm)) return hostForm;
  return '';
}

/**
 * 실행 계획을 세운다 — 이 함수 하나가 "무엇을 어떤 인자로 어떻게 띄울지"를 정한다.
 *
 *  ▶ win32 + npm 셔틀(.cmd/.bat) + 진입 JS 파일 확인됨
 *      { kind: 'node', command: process.execPath, args: [진입파일, ...args] }   ← cmd.exe 없음
 *  ▶ win32 + .exe
 *      { kind: 'exe', command: bin, args }
 *  ▶ win32 + 셔틀인데 진입 파일을 못 찾음 / 확장자 없는 이름
 *      { kind: 'cmd', command: ComSpec, args: ['/d','/s','/c', buildWinCmdLine(...)] }
 *      (이때만 인자 안전 검사를 하고, 넘길 수 없는 인자는 Error 로 알린다)
 *  ▶ 그 외(macOS/Linux)
 *      { kind: 'direct', command: bin, args }
 *
 * @param {string} bin
 * @param {string[]} [args]
 * @param {{ platform?: string, execPath?: string, env?: object, comSpec?: string,
 *           exists?: (p: string) => boolean, readFile?: (p: string) => string }} [opts]
 * @returns {{ kind: 'node'|'exe'|'cmd'|'direct', command: string, args: string[],
 *             options: object, target: string, entry?: string }}
 */
export function planWinSpawn(bin, args = [], opts = {}) {
  const platform = opts.platform || process.platform;
  const env = opts.env || process.env;
  const list = (Array.isArray(args) ? args : []).map((a) => String(a));
  const argv0 = String(bin ?? '');

  if (platform !== 'win32') {
    return { kind: 'direct', command: argv0, args: list, options: { env }, target: argv0 };
  }

  const base = { env, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] };
  const exists = opts.exists || defaultExists;

  // npm 설치는 `gemini`(sh) · `gemini.cmd` · `gemini.ps1` 을 함께 만든다 — 확장자가 없으면 .cmd 를 찾아 쓴다
  let target = argv0;
  if (!path.win32.extname(target) && /[\\/]/.test(target)) {
    for (const ext of ['.cmd', '.exe', '.bat']) {
      if (exists(target + ext)) {
        target += ext;
        break;
      }
    }
  }

  if (/\.(js|mjs|cjs)$/i.test(target)) {
    return { kind: 'node', command: opts.execPath || process.execPath, args: [target, ...list], options: base, target, entry: target };
  }
  if (/\.exe$/i.test(target)) {
    return { kind: 'exe', command: target, args: list, options: base, target };
  }
  if (/\.(cmd|bat)$/i.test(target)) {
    const entry = resolveShimEntry(target, { exists, readFile: opts.readFile });
    if (entry) {
      if (/\.exe$/i.test(entry)) return { kind: 'exe', command: entry, args: list, options: base, target, entry };
      return { kind: 'node', command: opts.execPath || process.execPath, args: [entry, ...list], options: base, target, entry };
    }
  }

  // 예비 경로: cmd.exe (인용을 한 겹 더 감싼다)
  for (const arg of list) {
    const problem = cmdArgProblem(arg);
    if (problem) {
      throw new Error(
        `Windows 명령줄로는 이 인자를 넘길 수 없습니다 (${problem}) — 지시문은 표준입력으로 보내야 합니다`,
      );
    }
  }
  return {
    kind: 'cmd',
    command: opts.comSpec || process.env.ComSpec || 'cmd.exe',
    args: ['/d', '/s', '/c', buildWinCmdLine(target, list)],
    options: { ...base, windowsVerbatimArguments: true },
    target,
  };
}

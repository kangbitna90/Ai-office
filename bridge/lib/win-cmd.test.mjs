/**
 * win-cmd.mjs 회귀 테스트 — Linux/macOS 에서도 Windows 인용 규칙을 검사한다.
 *
 * 실행: node --test bridge/lib/win-cmd.test.mjs
 *
 * 재현하는 실제 오류 (2026-12-01 윈도우 실행):
 *   1) tmx3ggx1z72c4 : 'C:\Users\user\AppData\Roaming\npm\gemini" "-p" "너는' is not recognized
 *   2) hoshi-ping-20261201-1 : gemini.cmd 가 종료 코드 1 로 --help 를 출력
 *      → `-p` 에 값이 없었고(askCli), 셔틀(%* 재해석)을 거치는 경로도 남아 있었다.
 *   해결: 셔틀(.cmd/.bat) 안의 진입 JS 파일을 찾아 `node <진입파일> …` 로 직접 실행.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  buildWinCmdLine,
  cmdArgProblem,
  isCmdSafeArg,
  parseShimEntry,
  planWinSpawn,
  quoteWinArg,
  resolveShimEntry,
} from './win-cmd.mjs';

/** `cmd.exe /d /s /c` 의 /s 규칙: 첫 글자와 명령줄의 마지막 따옴표 문자를 지운다 */
function cmdSlashCStrip(line) {
  let s = line;
  if (s.startsWith('"')) s = s.slice(1);
  const last = s.lastIndexOf('"');
  if (last >= 0) s = s.slice(0, last) + s.slice(last + 1);
  return s;
}

/** CommandLineToArgvW 규칙으로 명령줄을 argv 로 나눈다 */
function argvFromCommandLine(line) {
  const argv = [];
  let i = 0;
  while (i < line.length) {
    while (i < line.length && (line[i] === ' ' || line[i] === '\t')) i += 1;
    if (i >= line.length) break;
    let cur = '';
    let inQuotes = false;
    while (i < line.length) {
      const ch = line[i];
      if (!inQuotes && (ch === ' ' || ch === '\t')) break;
      if (ch === '\\') {
        let n = 0;
        while (line[i] === '\\') {
          n += 1;
          i += 1;
        }
        if (line[i] === '"') {
          cur += '\\'.repeat(Math.floor(n / 2));
          if (n % 2 === 1) {
            cur += '"';
            i += 1;
          }
        } else {
          cur += '\\'.repeat(n);
        }
        continue;
      }
      if (ch === '"') {
        inQuotes = !inQuotes;
        i += 1;
        continue;
      }
      cur += ch;
      i += 1;
    }
    argv.push(cur);
  }
  return argv;
}

const GEMINI = 'C:\\Users\\user\\AppData\\Roaming\\npm\\gemini.cmd';
const SPACED = 'C:\\Program Files\\nodejs\\gemini.cmd';

test('cmd /s /c 는 새 명령줄에서 인용을 그대로 살린다', () => {
  const line = buildWinCmdLine(GEMINI, ['-p', 'Analyze stdin']);
  assert.deepEqual(argvFromCommandLine(cmdSlashCStrip(line)), [GEMINI, '-p', 'Analyze stdin']);
});

test('경로에 공백이 있어도 실행 파일 경로가 한 덩어리로 남는다', () => {
  const line = buildWinCmdLine(SPACED, ['-p', '너는 일본어 검수자다']);
  assert.deepEqual(argvFromCommandLine(cmdSlashCStrip(line)), [SPACED, '-p', '너는 일본어 검수자다']);
});

test('예전 방식(전체를 감싸지 않음)은 실제로 인용이 깨진다 — 재현', () => {
  // 기존 코드: `${quoteWin(bin)} ${args.map(quoteWin).join(' ')}` — 전체를 감싸지 않았다
  const old = `"${GEMINI}" "-p" "Analyze stdin"`;
  const broken = argvFromCommandLine(cmdSlashCStrip(old));
  assert.notDeepEqual(broken, [GEMINI, '-p', 'Analyze stdin']);
  assert.ok(String(broken[0]).startsWith(GEMINI), broken[0]); // 경로 뒤에 ` -p "Analyze stdin` 이 붙는다
});

test('인자 없음·빈 인자도 왕복한다', () => {
  assert.deepEqual(argvFromCommandLine(cmdSlashCStrip(buildWinCmdLine(GEMINI, []))), [GEMINI]);
  assert.deepEqual(argvFromCommandLine(cmdSlashCStrip(buildWinCmdLine(GEMINI, ['']))), [GEMINI, '']);
});

test('따옴표·끝 백슬래시가 든 인자도 CommandLineToArgvW 규칙으로 왕복한다', () => {
  const args = ['a "quoted" word', 'C:\\dir with space\\', 'back\\"slash'];
  const line = buildWinCmdLine(GEMINI, args);
  assert.deepEqual(argvFromCommandLine(cmdSlashCStrip(line)), [GEMINI, ...args]);
  assert.equal(quoteWinArg(''), '""');
});

test('cmd.exe 로 넘기면 깨지는 인자를 미리 걸러낸다', () => {
  assert.equal(cmdArgProblem('Analyze stdin'), '');
  assert.equal(isCmdSafeArg('--version'), true);
  assert.match(cmdArgProblem('너는 검수자다\n둘째 줄'), /줄바꿈/);
  assert.match(cmdArgProblem('100% 완료'), /%/);
  assert.match(cmdArgProblem('a!b'), /!/);
  assert.match(cmdArgProblem('a&b'), /&/);
  assert.match(cmdArgProblem('x'.repeat(7001)), /너무 깁니다/);
});

/* ───────────── npm 셔틀(.cmd) → 진입 JS 파일 → cmd.exe 없는 실행 ───────────── */

/** npm 7+ 가 만드는 셔틀 (실제 파일 내용과 같은 모양) */
const NPM7_SHIM = [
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

/** npm 6 이 만들던 셔틀 (`%~dp0` + node.exe 직접 호출) */
const NPM6_SHIM = [
  '@IF EXIST "%~dp0\\node.exe" (',
  '  "%~dp0\\node.exe"  "%~dp0\\node_modules\\@anthropic-ai\\claude-code\\cli.js" %*',
  ') ELSE (',
  '  @SETLOCAL',
  '  @SET PATHEXT=%PATHEXT:;.JS;=;%',
  '  node  "%~dp0\\node_modules\\@anthropic-ai\\claude-code\\cli.js" %*',
  ')',
].join('\r\n');

/** 테스트용 임시 폴더에 진짜 셔틀 + 진입 JS 파일을 만든다 */
function makeShimDir() {
  const root = mkdtempSync(path.join(os.tmpdir(), 'win-shim-'));
  const pkg = path.join(root, 'node_modules', '@google', 'gemini-cli', 'bundle');
  mkdirSync(pkg, { recursive: true });
  const entry = path.join(pkg, 'gemini.js');
  writeFileSync(entry, 'console.log("fake gemini");\n');
  const shim = path.join(root, 'gemini.cmd');
  writeFileSync(shim, NPM7_SHIM);
  return { root, entry, shim };
}

test('셔틀 내용에서 진입 JS 파일 경로를 뽑는다 (%dp0% · %~dp0 · 절대경로)', () => {
  assert.equal(parseShimEntry(NPM7_SHIM), 'node_modules\\@google\\gemini-cli\\bundle\\gemini.js');
  assert.equal(parseShimEntry(NPM6_SHIM), 'node_modules\\@anthropic-ai\\claude-code\\cli.js');
  assert.equal(parseShimEntry('"C:\\tools\\gemini\\dist\\index.js" %*'), 'C:\\tools\\gemini\\dist\\index.js');
  assert.equal(parseShimEntry('@echo off\r\nrem 그냥 배치 파일\r\n'), '');
});

test('셔틀 파일을 읽어 실제로 있는 진입 파일의 절대 경로를 돌려준다', () => {
  const { root, entry, shim } = makeShimDir();
  try {
    const found = resolveShimEntry(shim);
    assert.equal(found.split('\\').join('/'), entry.split(path.sep).join('/'));
    // 진입 파일이 없으면 빈 문자열 — 이때만 cmd.exe 로 물러난다
    rmSync(entry);
    assert.equal(resolveShimEntry(shim), '');
    assert.equal(resolveShimEntry(path.join(root, '없는셔틀.cmd')), '');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('윈도우 npm 셔틀은 cmd.exe 없이 node + 진입파일 로 실행된다', () => {
  const { root, entry, shim } = makeShimDir();
  try {
    const plan = planWinSpawn(shim, ['-p', 'Follow the instructions provided above exactly.'], {
      platform: 'win32',
      execPath: 'C:\\Program Files\\nodejs\\node.exe',
      env: {},
    });
    assert.equal(plan.kind, 'node');
    assert.equal(plan.command, 'C:\\Program Files\\nodejs\\node.exe');
    assert.notEqual(plan.command, 'cmd.exe');
    assert.deepEqual(plan.args, [entry, '-p', 'Follow the instructions provided above exactly.']);
    assert.equal(plan.options.windowsHide, true);
    assert.equal(plan.options.windowsVerbatimArguments, undefined); // cmd.exe 를 안 거친다
    assert.equal(plan.options.shell, undefined); // shell:true 도 쓰지 않는다
    assert.equal(plan.target, shim);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('확장자 없는 실행 파일 경로도 .cmd 셔틀을 찾아 진입 파일로 간다', () => {
  const { root, entry, shim } = makeShimDir();
  try {
    const plan = planWinSpawn(shim.replace(/\.cmd$/, ''), ['--version'], {
      platform: 'win32',
      execPath: 'C:\\Program Files\\nodejs\\node.exe',
      env: {},
    });
    assert.equal(plan.kind, 'node');
    assert.deepEqual(plan.args, [entry, '--version']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('진입 파일을 못 찾으면 예전처럼 cmd.exe 로 물러나고, 그때만 인자 검사를 한다', () => {
  const shim = 'C:\\Users\\user\\AppData\\Roaming\\npm\\npm-package-bin.cmd';
  const io = { readFile: () => 'rem 진입 파일 없음', exists: () => false };
  const plan = planWinSpawn(shim, ['-p', 'Analyze stdin'], {
    platform: 'win32',
    execPath: 'node.exe',
    env: {},
    comSpec: 'C:\\Windows\\system32\\cmd.exe',
    ...io,
  });
  assert.equal(plan.kind, 'cmd');
  assert.equal(plan.command, 'C:\\Windows\\system32\\cmd.exe');
  assert.equal(plan.args[0], '/d');
  assert.equal(plan.options.windowsVerbatimArguments, true);
  assert.throws(
    () => planWinSpawn(shim, ['-p', '너는 검수자다\n둘째 줄'], { platform: 'win32', env: {}, comSpec: 'cmd.exe', ...io }),
    /줄바꿈/,
  );
});

test('윈도우 .exe 는 그대로, macOS·Linux 는 셔틀을 거치지 않는다', () => {
  const exe = planWinSpawn('C:\\Program Files\\nodejs\\gemini.exe', ['-p', 'x'], { platform: 'win32', env: {} });
  assert.equal(exe.kind, 'exe');
  assert.deepEqual(exe.args, ['-p', 'x']);
  const posix = planWinSpawn('/usr/local/bin/gemini', ['-p', 'x'], { platform: 'linux', env: {} });
  assert.equal(posix.kind, 'direct');
  assert.equal(posix.command, '/usr/local/bin/gemini');
});

test('계획대로 띄우면 공백·따옴표·%·줄바꿈 인자가 그대로 글자 하나까지 도착한다', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'win-argv-'));
  try {
    const entry = path.join(root, 'echo-argv.mjs');
    writeFileSync(entry, 'process.stdout.write(JSON.stringify(process.argv.slice(2)));\n');
    const shimDir = path.join(root, 'npm');
    mkdirSync(shimDir, { recursive: true });
    const shim = path.join(shimDir, 'gemini.cmd');
    writeFileSync(shim, NPM7_SHIM);
    // 셔틀 옆에 진입 파일을 두고, 셔틀 내용이 그 파일을 가리키게 한다
    const listed = path.join(shimDir, 'node_modules', '@google', 'gemini-cli', 'bundle');
    mkdirSync(listed, { recursive: true });
    writeFileSync(path.join(listed, 'gemini.js'), 'process.stdout.write(JSON.stringify(process.argv.slice(2)));\n');

    const wanted = ['-p', '너는 검수자다. 100% 맞게', 'a "quoted" word', 'line1\nline2', 'C:\\dir with space\\'];
    const plan = planWinSpawn(shim, wanted, { platform: 'win32', execPath: process.execPath, env: process.env });
    assert.equal(plan.kind, 'node');
    const out = spawnSync(plan.command, plan.args, { encoding: 'utf8' });
    assert.equal(out.status, 0, out.stderr);
    assert.deepEqual(JSON.parse(out.stdout), wanted);
    rmSync(entry, { force: true });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

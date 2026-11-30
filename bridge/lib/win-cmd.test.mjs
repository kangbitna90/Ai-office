/**
 * win-cmd.mjs 회귀 테스트 — Linux/macOS 에서도 Windows 인용 규칙을 검사한다.
 *
 * 실행: node --test bridge/lib/win-cmd.test.mjs
 *
 * 재현하는 실제 오류 (2026-12-01 윈도우 실행, tmx3ggx1z72c4):
 *   'C:\Users\user\AppData\Roaming\npm\gemini" "-p" "너는' is not recognized as an internal or external command
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildWinCmdLine, cmdArgProblem, isCmdSafeArg, quoteWinArg } from './win-cmd.mjs';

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

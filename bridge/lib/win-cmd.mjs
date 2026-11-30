/**
 * Windows 명령줄 인용 도우미 (외부 패키지 없음)
 *
 * 문제 (2026-12-01 실제 윈도우 실행에서 확인):
 *   spawn('cmd.exe', ['/d', '/s', '/c', '"C:\\...\\gemini" "-p" "너는 ..."'], { windowsVerbatimArguments: true })
 *   → 'C:\Users\user\AppData\Roaming\npm\gemini" "-p" "너는' is not recognized as an internal or external command
 *
 * 원인:
 *   1) `cmd.exe /s /c` 는 명령 문자열의 **첫 글자와 마지막 따옴표 문자를 지운다**.
 *      그래서 마지막 인자의 닫는 따옴표가 사라지고, 실행 파일 경로 뒤에 `" "-p" "너는` 이 붙어버린다.
 *      → 명령 전체를 한 겹 더 감싸야(`"..."`) 인용이 살아남는다.
 *   2) `cmd.exe` 는 명령줄에 **줄바꿈**이 있으면 그 줄까지만 명령으로 읽는다.
 *   3) `%`·`!`·`^`·`&`·`|`·`<`·`>` 는 따옴표 안에서도 cmd 가 해석한다.
 *
 * 해결:
 *   · buildWinCmdLine() 이 CommandLineToArgvW 규칙으로 인자를 감싸고, 전체를 한 겹 더 감싼다.
 *   · isCmdSafeArg() 가 cmd 로 넘기면 깨지는 인자(줄바꿈·%·! 등)를 미리 걸러낸다.
 *     → 긴 지시문·여러 줄 지시문은 Windows 에서 인자로 넘기지 않고 표준입력(stdin)으로 보낸다.
 */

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

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLAUDE_EXEC_MODE,
  DEFAULT_TIMEOUT_MS,
  MAX_TIMEOUT_MS,
  MIN_TIMEOUT_MS,
  buildClaudeArgs,
  buildExecReport,
  describeClaudeFailure,
  folderMatches,
  formatSize,
  isClaudeExecMode,
  parseExecOptions,
  parseStreamEvent,
  resolveWorkDir,
  stripAnsi,
  tailText,
  workDirCandidates,
} from './claude-exec.mjs';

test('모드 이름 — claude-exec 계열만 참', () => {
  assert.equal(isClaudeExecMode('claude-exec'), true);
  assert.equal(isClaudeExecMode(' CLaude-Exec '), true);
  assert.equal(isClaudeExecMode('클로드실행'), true);
  assert.equal(isClaudeExecMode('debate'), false);
  assert.equal(isClaudeExecMode('kanji-site-sync'), false);
  assert.equal(isClaudeExecMode(undefined), false);
  assert.equal(CLAUDE_EXEC_MODE, 'claude-exec');
});

test('exec 옵션 — 기본값은 두자춘·3시간·권한 넘김', () => {
  const o = parseExecOptions(undefined);
  assert.equal(o.folder, '두자춘');
  assert.equal(o.cwd, null);
  assert.equal(o.timeoutMs, DEFAULT_TIMEOUT_MS);
  assert.equal(o.permission, 'skip');
  assert.equal(o.model, null);
});

test('exec 옵션 — 시간은 2분~8시간으로 자른다', () => {
  assert.equal(parseExecOptions({ timeoutMs: 1 }).timeoutMs, MIN_TIMEOUT_MS);
  assert.equal(parseExecOptions({ timeoutMs: 99 * 60 * 60 * 1000 }).timeoutMs, MAX_TIMEOUT_MS);
  assert.equal(parseExecOptions({ timeoutMs: '5400000' }).timeoutMs, 5400000);
  assert.equal(parseExecOptions({ timeoutMs: 'abc' }).timeoutMs, DEFAULT_TIMEOUT_MS);
});

test('exec 옵션 — 폴더·경로·모델·권한', () => {
  const o = parseExecOptions({
    folder: '  두자춘  ',
    cwd: 'D:\\클로드코드_\\두자춘',
    model: 'opus',
    permission: 'acceptEdits',
  });
  assert.equal(o.folder, '두자춘');
  assert.equal(o.cwd, 'D:\\클로드코드_\\두자춘');
  assert.equal(o.model, 'opus');
  assert.equal(o.permission, 'accept-edits');
});

test('claude 인자 — 지시문은 인자로 넣지 않고 권한을 넘긴다', () => {
  const args = buildClaudeArgs(parseExecOptions(null), { stream: false });
  assert.deepEqual(args, ['-p', '--dangerously-skip-permissions']);
  const streamed = buildClaudeArgs(parseExecOptions({ model: 'sonnet' }), { stream: true });
  assert.deepEqual(streamed, [
    '-p',
    '--output-format',
    'stream-json',
    '--verbose',
    '--dangerously-skip-permissions',
    '--model',
    'sonnet',
  ]);
  const edits = buildClaudeArgs(parseExecOptions({ permission: 'accept-edits' }), { stream: false });
  assert.deepEqual(edits, ['-p', '--permission-mode', 'acceptEdits']);
});

test('폴더 이름 비교 — 한글·한자·영문 표기', () => {
  assert.equal(folderMatches('두자춘', '두자춘'), true);
  assert.equal(folderMatches('두자춘_영상', '두자춘'), true);
  assert.equal(folderMatches('杜子春', '두자춘'), true);
  assert.equal(folderMatches('doujiasun', '두자춘'), true);
  assert.equal(folderMatches('kanji_site', '두자춘'), false);
  assert.equal(folderMatches('', '두자춘'), false);
});

test('후보 경로 — 윈도우 드라이브와 사용자 폴더', () => {
  const list = workDirCandidates({
    folder: '두자춘',
    platform: 'win32',
    drives: ['C:\\', 'D:\\'],
    home: 'C:\\Users\\user',
  });
  assert.ok(list.includes('C:\\클로드코드_\\두자춘'));
  assert.ok(list.includes('D:\\클로드코드_\\두자춘'));
  assert.ok(list.includes('C:\\Users\\user\\OneDrive\\바탕 화면\\클로드코드_\\두자춘'));
});

test('작업 폴더 — exec.cwd 를 가장 먼저 믿는다', () => {
  const options = parseExecOptions({ cwd: 'D:\\작업\\두자춘' });
  const r = resolveWorkDir({
    options,
    platform: 'win32',
    env: { USERPROFILE: 'C:\\Users\\user' },
    exists: (p) => p === 'D:\\작업\\두자춘',
  });
  assert.equal(r.dir, 'D:\\작업\\두자춘');
  assert.equal(r.source, 'exec.cwd');
});

test('작업 폴더 — 후보 경로에서 찾기', () => {
  const options = parseExecOptions(null);
  const r = resolveWorkDir({
    options,
    platform: 'win32',
    drives: ['C:\\', 'D:\\'],
    env: { USERPROFILE: 'C:\\Users\\user' },
    exists: (p) => p === 'D:\\클로드코드_\\두자춘',
  });
  assert.equal(r.dir, 'D:\\클로드코드_\\두자춘');
  assert.equal(r.source, 'candidate');
  assert.ok(r.tried.includes('C:\\클로드코드_\\두자춘'));
});

test('작업 폴더 — 이름이 달라도 클로드코드_ 안에서 찾기', () => {
  const options = parseExecOptions(null);
  const r = resolveWorkDir({
    options,
    platform: 'win32',
    drives: ['C:\\'],
    env: { USERPROFILE: 'C:\\Users\\user' },
    exists: (p) => p === 'C:\\클로드코드_' || p === 'C:\\클로드코드_\\두자춘영상',
    listDir: (p) => (p === 'C:\\클로드코드_' ? ['kanji_site', '두자춘영상'] : []),
  });
  assert.equal(r.dir, 'C:\\클로드코드_\\두자춘영상');
  assert.equal(r.source, 'search');
});

test('작업 폴더 — 없으면 실행하지 않고 확인한 곳을 돌려준다', () => {
  const r = resolveWorkDir({
    options: parseExecOptions(null),
    platform: 'win32',
    drives: ['C:\\'],
    env: { USERPROFILE: 'C:\\Users\\user' },
    exists: () => false,
  });
  assert.equal(r.dir, null);
  assert.ok(r.tried.length > 0);
});

test('stream-json — 도구·글·결과를 로그 문장으로', () => {
  const tool = parseStreamEvent(
    JSON.stringify({
      type: 'assistant',
      message: { content: [{ type: 'tool_use', name: 'Bash', input: { command: 'ffprobe -v error a.mp3' } }] },
    }),
  );
  assert.equal(tool.kind, 'text');
  assert.match(tool.text, /Bash/);
  assert.match(tool.text, /ffprobe/);

  const text = parseStreamEvent(
    JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text: '음성 12개를 확인했습니다.' }] } }),
  );
  assert.equal(text.kind, 'text');
  assert.match(text.text, /음성 12개/);

  const result = parseStreamEvent(JSON.stringify({ type: 'result', result: '완료' }));
  assert.equal(result.kind, 'result');

  assert.equal(parseStreamEvent('그냥 텍스트'), null);
  assert.equal(parseStreamEvent('{깨진 json'), null);
});

test('색 제거·끝부분 자르기', () => {
  assert.equal(stripAnsi('\u001b[31m빨강\u001b[0m'), '빨강');
  const long = `${'가'.repeat(50)}\n${'나'.repeat(50)}`;
  const cut = tailText(long, 60);
  assert.ok(cut.length <= 60);
  assert.ok(cut.endsWith('나'.repeat(10)));
  assert.equal(tailText('짧음', 100), '짧음');
});

test('실패 안내 — 로그인·한도·옵션', () => {
  assert.match(describeClaudeFailure({ stderr: 'Failed to authenticate: this login reached its time limit' }), /로그인/);
  assert.match(describeClaudeFailure({ stderr: 'Claude usage limit reached' }), /한도/);
  assert.match(describeClaudeFailure({ exitCode: 1, stderr: 'error: unknown option --output-format' }), /버전/);
  assert.equal(describeClaudeFailure({ exitCode: 1, stderr: '무언가' }), '');
});

test('결과 본문 — 산출물·보고·안내를 담는다', () => {
  const body = buildExecReport({
    ok: true,
    cwd: 'C:\\클로드코드_\\두자춘',
    exitCode: 0,
    durationMs: 42 * 60 * 1000,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    outputText: 'Scene 01·02 시범 렌더를 마쳤습니다.',
    outputs: [{ path: 'output/scene01.mp4', size: 12 * 1024 * 1024 }],
  });
  assert.match(body, /✅/);
  assert.match(body, /output\/scene01\.mp4/);
  assert.match(body, /12\.0MB/);
  assert.match(body, /Scene 01·02/);
  const quick = buildExecReport({
    ok: true,
    cwd: 'C:\\x',
    exitCode: 0,
    durationMs: 3000,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    outputText: '짧은 작업',
    notes: ['- 진행 로그: bridge/out/x.log'],
  });
  assert.match(quick, /약 3초/);
  assert.match(quick, /\n- 진행 로그: bridge\/out\/x\.log/);
  assert.match(body, /약 42분/);

  const failed = buildExecReport({
    ok: false,
    cwd: 'C:\\x',
    exitCode: 1,
    durationMs: 1000,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    outputText: '',
    hint: '클로드 사용량 한도에 걸렸습니다',
    stderrTail: 'error: boom',
  });
  assert.match(failed, /❌/);
  assert.match(failed, /한도/);
  assert.match(failed, /boom/);
});

test('크기 표기', () => {
  assert.equal(formatSize(0), '0B');
  assert.equal(formatSize(900), '900B');
  assert.equal(formatSize(2048), '2.0KB');
  assert.equal(formatSize(5 * 1024 * 1024), '5.0MB');
});

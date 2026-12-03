/**
 * bridge/auto-update.mjs 테스트 (외부 패키지 없음 — node --test)
 *
 * 실제 GitHub 대신 로컬 가짜 서버를 띄워서 확인한다:
 *   1) 처음 실행  → main.zip 을 받아 바뀐 파일만 덮어쓰고, 화면 코드가 바뀌면 dist/index.html 삭제
 *   2) 같은 sha   → 내려받지 않음 (ZIP 요청 0회)
 *   3) 브릿지만 바뀐 새 sha → 파일 갱신, 화면은 다시 빌드하지 않음
 *   4) 오프라인    → 아무것도 건드리지 않고 조용히 시작 (exit 0)
 *   5) 이상한 ZIP  → 덮어쓰지 않음, sha 기록 안 함
 *   6) ZIP 안의 ../ 경로 → 저장소 밖에 파일을 쓰지 않음
 *   7) 사용 중 데이터(bridge/out · cache · tasks · sync 편지함 · node_modules)는 보존
 *   8) git 저장소 → git pull 로 갱신하고 바뀐 파일로 다시 빌드 판단
 *   9) git pull 실패 → 조용히 시작, 파일 그대로
 *  10) start-windows.bat 이 바뀌면 → 실행 중인 파일은 건드리지 않고 .new 로 두고, 창이 끝난 뒤 교체
 *  11) start-windows.bat 정적 검사 (CRLF · 자동 업데이트 호출 위치 · goto 레이블)
 *  12) --skip-update · NO_AUTO_UPDATE=1 · --check
 *  13) 파일이 이미 같으면 아무것도 바꾸지 않고 기록만 함
 *  14) unzip · tar 가 없어도 Node 내장 해제기로 동작
 *
 * 실행: node --test bridge/auto-update.test.mjs
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(HERE, 'auto-update.mjs');
const BAT = path.join(HERE, 'start-windows.bat');
const REPO = 'kangbitna90/Ai-office';

/* ── ZIP 만들기 (저장 방식, CRC32) ──────────────────────────────────── */

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = 0 ^ -1;
  for (let i = 0; i < buf.length; i += 1) c = (c >>> 8) ^ CRC_TABLE[(c ^ buf[i]) & 0xff];
  return (c ^ -1) >>> 0;
}

/** [{ name, data }] → ZIP Buffer (압축 없이 저장) */
function makeZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;

  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8');
    const data = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data, 'utf8');
    const sum = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(sum, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(sum, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);

    locals.push(local, name, data);
    centrals.push(central, name);
    offset += local.length + name.length + data.length;
  }

  const centralBuf = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...locals, centralBuf, eocd]);
}

/* ── 설치 폴더 흉내 ─────────────────────────────────────────────────── */

const BASE_FILES = {
  'package.json': '{"name":"ai-office","version":"0.1.0"}\n',
  'index.html': '<html><body>ai office v1</body></html>\n',
  'src/main.ts': 'export const version = 1;\n',
  'bridge/server.mjs': '// bridge server v1\n',
  'bridge/start-windows.bat': '@echo off\r\nrem old launcher\r\nexit /b 0\r\n',
  'dist/index.html': '<html>built v1</html>\n',
  'bridge/out/task1.md': '# 결과 (사용자 데이터)\n',
  'bridge/cache/kanji/index.js': '// 캐시\n',
  'bridge/tasks/inbox.json': '{"tasks":[]}\n',
  'bridge/tasks/outbox/t1.json': '{"status":"done"}\n',
  'bridge/sync/.state.json': '{"done":["hoshi-1"]}\n',
  'bridge/sync/inbox/hoshi-1.json': '{"id":"hoshi-1"}\n',
  'bridge/sync/outbox/hoshi-1.md': '# 이전 결과\n',
  'node_modules/vite/index.js': '// 의존성\n',
};

/** AI 사무실 설치 폴더(AI_OFFICE_ROOT) 하나 만들기 */
async function makeInstall(files = BASE_FILES) {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'ai-office-install-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, ...rel.split('/'));
    await fsp.mkdir(path.dirname(full), { recursive: true });
    await fsp.writeFile(full, content);
  }
  return dir;
}

/** GitHub 저장소에 실제로 들어 있는 파일들(코드만 — out·cache·dist·node_modules 는 저장소에 없음) */
const REPO_FILES = {
  'package.json': '{"name":"ai-office","version":"0.1.0"}\n',
  'index.html': '<html><body>ai office v1</body></html>\n',
  'src/main.ts': 'export const version = 1;\n',
  'bridge/server.mjs': '// bridge server v1\n',
  'bridge/start-windows.bat': '@echo off\r\nrem old launcher\r\nexit /b 0\r\n',
  'README.md': '# ai office\n',
  'bridge/README.md': '# bridge\n',
};

/** GitHub 저장소 압축본 흉내 — 최상위 폴더 Ai-office-main/ */
function repoZip(overrides = {}) {
  const entries = [];
  for (const [rel, content] of Object.entries({ ...REPO_FILES, ...overrides })) {
    entries.push({ name: `Ai-office-main/${rel}`, data: content });
  }
  return makeZip(entries);
}

/* ── 가짜 GitHub 서버 ───────────────────────────────────────────────── */

async function startMock({ sha = 'a'.repeat(40), zip = repoZip(), commitStatus = 200 } = {}) {
  const hits = { commit: 0, zip: 0 };
  const state = { sha, zip, commitStatus };
  const server = http.createServer((req, res) => {
    if (req.url.startsWith(`/repos/${REPO}/commits/`)) {
      hits.commit += 1;
      if (state.commitStatus !== 200) {
        res.writeHead(state.commitStatus, { 'content-type': 'application/json' });
        res.end('{"message":"error"}');
        return;
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ sha: state.sha }));
      return;
    }
    if (req.url.startsWith('/archive/')) {
      hits.zip += 1;
      res.writeHead(200, { 'content-type': 'application/zip' });
      res.end(state.zip);
      return;
    }
    res.writeHead(404);
    res.end('not found');
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    hits,
    state,
    base: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

/** auto-update.mjs 실행 */
function runUpdater(root, env = {}, args = []) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [SCRIPT, ...args], {
      cwd: root,
      env: {
        ...process.env,
        AI_OFFICE_ROOT: root,
        AI_OFFICE_EXTRACT: 'builtin',
        AI_OFFICE_UPDATE_TIMEOUT: '3000',
        AI_OFFICE_UPDATE_DOWNLOAD_TIMEOUT: '5000',
        GITHUB_TOKEN: '',
        NO_AUTO_UPDATE: '',
        ...env,
      },
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (b) => { stdout += b.toString(); });
    child.stderr.on('data', (b) => { stderr += b.toString(); });
    child.on('close', (code) => resolve({ code, stdout, stderr }));
  });
}

const read = (root, rel) => fsp.readFile(path.join(root, ...rel.split('/')), 'utf8');
const exists = (root, rel) => fs.existsSync(path.join(root, ...rel.split('/')));

/* ── 1) 처음 실행 ───────────────────────────────────────────────────── */

test('처음 실행: 내려받아 바뀐 파일만 덮어쓰고, 화면 코드가 바뀌면 dist 를 지운다', async () => {
  const root = await makeInstall();
  const mock = await startMock({
    sha: 'b'.repeat(40),
    zip: repoZip({
      'package.json': '{"name":"ai-office","version":"0.2.0"}\n',
      'index.html': '<html><body>ai office v2</body></html>\n',
      'src/main.ts': 'export const version = 2;\n',
      'bridge/server.mjs': '// bridge server v2\n',
      'bridge/sync/inbox/hoshi-1.json': '{"id":"hoshi-1","from":"archive"}\n',
      'docs/screens/new.png': 'png',
      'scripts/verify.py': 'print("ok")\n',
      'reports/2026-12-03-토론.html': '<html>보고서</html>\n',
    }),
  });

  try {
    const out = await runUpdater(root, { AI_OFFICE_UPDATE_API: mock.base, AI_OFFICE_UPDATE_ZIP: `${mock.base}/archive/main.zip` });
    assert.equal(out.code, 0, out.stderr);
    assert.equal(mock.hits.commit, 1);
    assert.equal(mock.hits.zip, 1);

    // 바뀐 파일 반영
    assert.match(await read(root, 'bridge/server.mjs'), /v2/);
    assert.match(await read(root, 'src/main.ts'), /version = 2/);
    assert.match(await read(root, 'package.json'), /0\.2\.0/);
    assert.ok(exists(root, 'docs/screens/new.png'), '새로 추가된 파일도 들어와야 함');
    assert.ok(exists(root, 'scripts/verify.py'));
    assert.ok(exists(root, 'reports/2026-12-03-토론.html'), '토론 보고서(reports/)도 따라와야 함');

    // 화면 코드가 바뀌었으니 dist/index.html 삭제 → start-windows.bat 이 다시 빌드
    assert.equal(exists(root, 'dist/index.html'), false, 'dist/index.html 은 지워져야 함');

    // 사용 중 데이터 보존
    assert.match(await read(root, 'bridge/out/task1.md'), /사용자 데이터/);
    assert.match(await read(root, 'bridge/cache/kanji/index.js'), /캐시/);
    assert.match(await read(root, 'bridge/tasks/inbox.json'), /\{"tasks":\[\]\}/);
    assert.match(await read(root, 'bridge/tasks/outbox/t1.json'), /done/);
    assert.match(await read(root, 'bridge/sync/.state.json'), /hoshi-1/);
    assert.match(await read(root, 'bridge/sync/outbox/hoshi-1.md'), /이전 결과/);
    assert.match(await read(root, 'bridge/sync/inbox/hoshi-1.json'), /"id":"hoshi-1"\}/, '받은 편지함은 덮어쓰지 않음');
    assert.match(await read(root, 'node_modules/vite/index.js'), /의존성/);

    // 기록
    assert.match(await read(root, 'bridge/.last-update-sha'), new RegExp('b{40}'));

    // 시작 파일은 실행 중이므로 바로 덮어쓰지 않음
    assert.match(await read(root, 'bridge/start-windows.bat'), /old launcher/);
    assert.match(out.stdout, /최신 버전으로 자동 업데이트 완료/);
    assert.match(out.stdout, /다시 빌드합니다/);
  } finally {
    await mock.close();
  }
});

/* ── 2) 같은 sha ────────────────────────────────────────────────────── */

test('같은 sha 면 내려받지 않는다', async () => {
  const root = await makeInstall();
  const sha = 'c'.repeat(40);
  await fsp.writeFile(path.join(root, 'bridge', '.last-update-sha'), `${sha}\n`);
  const mock = await startMock({ sha });

  try {
    const out = await runUpdater(root, { AI_OFFICE_UPDATE_API: mock.base, AI_OFFICE_UPDATE_ZIP: `${mock.base}/archive/main.zip` });
    assert.equal(out.code, 0, out.stderr);
    assert.equal(mock.hits.commit, 1);
    assert.equal(mock.hits.zip, 0, '같은 커밋이면 ZIP 을 받지 않아야 함');
    assert.match(out.stdout, /이미 최신입니다/);
    assert.ok(exists(root, 'dist/index.html'), '아무것도 바뀌지 않아야 함');
  } finally {
    await mock.close();
  }
});

test('처음 실행이지만 파일이 이미 같으면: 아무것도 안 바꾸고 기록만 한다', async () => {
  const root = await makeInstall(REPO_FILES);
  await fsp.mkdir(path.join(root, 'dist'), { recursive: true });
  await fsp.writeFile(path.join(root, 'dist', 'index.html'), '<html>built</html>\n');
  const mock = await startMock({ sha: '9'.repeat(40), zip: repoZip() });

  try {
    const out = await runUpdater(root, { AI_OFFICE_UPDATE_API: mock.base, AI_OFFICE_UPDATE_ZIP: `${mock.base}/archive/main.zip` });
    assert.equal(out.code, 0, out.stderr);
    assert.match(out.stdout, /파일이 이미 최신입니다/);
    assert.equal(exists(root, 'dist/index.html'), true, '바뀐 파일이 없으면 다시 빌드하지 않음');
    assert.match(await read(root, 'bridge/.last-update-sha'), new RegExp('9{40}'));
  } finally {
    await mock.close();
  }
});

test('unzip · tar 가 없어도(auto) Node 내장 해제기로 업데이트한다', async () => {
  const root = await makeInstall();
  const mock = await startMock({
    sha: '8'.repeat(40),
    zip: repoZip({ 'bridge/server.mjs': '// bridge server from builtin\n' }),
  });

  try {
    const out = await runUpdater(root, {
      AI_OFFICE_UPDATE_API: mock.base,
      AI_OFFICE_UPDATE_ZIP: `${mock.base}/archive/main.zip`,
      AI_OFFICE_EXTRACT: 'auto',
    });
    assert.equal(out.code, 0, out.stderr);
    assert.match(await read(root, 'bridge/server.mjs'), /from builtin/);
    assert.match(await read(root, 'bridge/.last-update-sha'), new RegExp('8{40}'));
  } finally {
    await mock.close();
  }
});

/* ── 3) 브릿지만 바뀐 새 버전 ───────────────────────────────────────── */

test('브릿지 파일만 바뀌면 화면은 다시 빌드하지 않는다', async () => {
  const root = await makeInstall();
  await fsp.writeFile(path.join(root, 'bridge', '.last-update-sha'), `${'d'.repeat(40)}\n`);
  const mock = await startMock({
    sha: 'e'.repeat(40),
    zip: repoZip({ 'bridge/server.mjs': '// bridge server v3\n' }),
  });

  try {
    const out = await runUpdater(root, { AI_OFFICE_UPDATE_API: mock.base, AI_OFFICE_UPDATE_ZIP: `${mock.base}/archive/main.zip` });
    assert.equal(out.code, 0, out.stderr);
    assert.match(await read(root, 'bridge/server.mjs'), /v3/);
    assert.ok(exists(root, 'dist/index.html'), '화면 코드는 그대로이므로 dist 유지');
    assert.doesNotMatch(out.stdout, /다시 빌드/);
    assert.match(await read(root, 'bridge/.last-update-sha'), new RegExp('e{40}'));
  } finally {
    await mock.close();
  }
});

/* ── 4) 오프라인 ────────────────────────────────────────────────────── */

test('오프라인이면 아무것도 건드리지 않고 조용히 시작한다', async () => {
  const root = await makeInstall();
  const before = await read(root, 'bridge/server.mjs');
  // 아무도 듣지 않는 포트 (즉시 연결 거부)
  const out = await runUpdater(root, {
    AI_OFFICE_UPDATE_API: 'http://127.0.0.1:9',
    AI_OFFICE_UPDATE_ZIP: 'http://127.0.0.1:9/archive/main.zip',
    AI_OFFICE_UPDATE_TIMEOUT: '1500',
  });

  assert.equal(out.code, 0, '오프라인이라도 시작을 막지 않아야 함');
  assert.match(out.stdout, /지금 있는 파일로 시작합니다/);
  assert.equal(await read(root, 'bridge/server.mjs'), before);
  assert.equal(exists(root, 'bridge/.last-update-sha'), false, '실패했으면 기록하지 않음');
  assert.ok(exists(root, 'dist/index.html'));
});

/* ── 5) 이상한 ZIP ──────────────────────────────────────────────────── */

test('내려받은 ZIP 구조가 이상하면 덮어쓰지 않는다', async () => {
  const root = await makeInstall();
  const before = await read(root, 'bridge/server.mjs');
  const mock = await startMock({
    sha: 'f'.repeat(40),
    zip: makeZip([{ name: 'Ai-office-main/readme.txt', data: 'not the office' }]),
  });

  try {
    const out = await runUpdater(root, { AI_OFFICE_UPDATE_API: mock.base, AI_OFFICE_UPDATE_ZIP: `${mock.base}/archive/main.zip` });
    assert.equal(out.code, 0, out.stderr);
    assert.match(out.stdout, /예상과 달라/);
    assert.equal(await read(root, 'bridge/server.mjs'), before);
    assert.equal(exists(root, 'bridge/.last-update-sha'), false);
  } finally {
    await mock.close();
  }
});

test('ZIP 안에 ../ 경로가 있으면 저장소 밖에 쓰지 않는다', async () => {
  const root = await makeInstall();
  const outsideName = `evil-${Date.now()}.txt`;
  const outside = path.join(path.dirname(root), outsideName);
  const mock = await startMock({
    sha: '1'.repeat(40),
    zip: makeZip([
      { name: 'Ai-office-main/package.json', data: '{"name":"ai-office"}' },
      { name: 'Ai-office-main/index.html', data: '<html></html>' },
      { name: 'Ai-office-main/bridge/server.mjs', data: '// x' },
      { name: `Ai-office-main/../../${outsideName}`, data: 'evil' },
    ]),
  });

  try {
    const out = await runUpdater(root, { AI_OFFICE_UPDATE_API: mock.base, AI_OFFICE_UPDATE_ZIP: `${mock.base}/archive/main.zip` });
    assert.equal(out.code, 0, out.stderr);
    assert.equal(fs.existsSync(outside), false, '저장소 밖에 파일이 생기면 안 됨');
    assert.equal(exists(root, 'bridge/.last-update-sha'), false, '위험한 ZIP 은 반영하지 않음');
  } finally {
    await mock.close();
    await fsp.rm(outside, { force: true });
  }
});

/* ── 6) git 저장소 ──────────────────────────────────────────────────── */

async function git(cwd, args) {
  return new Promise((resolve) => {
    const child = spawn('git', args, {
      cwd,
      env: {
        ...process.env,
        GIT_TERMINAL_PROMPT: '0',
        GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@example.com',
        GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@example.com',
      },
    });
    let out = '';
    child.stdout.on('data', (b) => { out += b.toString(); });
    child.stderr.on('data', (b) => { out += b.toString(); });
    child.on('close', (code) => resolve({ code, out }));
  });
}

async function makeGitInstall() {
  const base = await fsp.mkdtemp(path.join(os.tmpdir(), 'ai-office-git-'));
  const origin = path.join(base, 'origin.git');
  const seed = path.join(base, 'seed');
  const install = path.join(base, 'install');

  await git(base, ['init', '--bare', '-b', 'main', origin]);
  await git(base, ['init', '-b', 'main', seed]);
  for (const [rel, content] of Object.entries(BASE_FILES)) {
    const full = path.join(seed, ...rel.split('/'));
    await fsp.mkdir(path.dirname(full), { recursive: true });
    await fsp.writeFile(full, content);
  }
  await git(seed, ['add', '-A']);
  await git(seed, ['commit', '-m', 'first']);
  await git(seed, ['remote', 'add', 'origin', origin]);
  await git(seed, ['push', '-u', 'origin', 'main']);
  await git(base, ['clone', origin, install]);
  return { base, origin, seed, install };
}

test('git 저장소면 git pull 로 갱신하고, 바뀐 파일로 다시 빌드를 판단한다', async () => {
  const { base, seed, install } = await makeGitInstall();
  try {
    await fsp.writeFile(path.join(seed, 'bridge', 'server.mjs'), '// bridge server git v2\n');
    await fsp.writeFile(path.join(seed, 'src', 'main.ts'), 'export const version = 2;\n');
    await git(seed, ['commit', '-am', 'bridge + src update']);
    await git(seed, ['push', 'origin', 'main']);

    const out = await runUpdater(install, { AI_OFFICE_EXTRACT: 'builtin' });
    assert.equal(out.code, 0, out.stderr);
    assert.match(await read(install, 'bridge/server.mjs'), /git v2/);
    assert.match(await read(install, 'src/main.ts'), /version = 2/);
    assert.equal(exists(install, 'dist/index.html'), false, 'src 가 바뀌었으니 다시 빌드');
    assert.match(out.stdout, /최신 코드로 업데이트했습니다/);
  } finally {
    await fsp.rm(base, { recursive: true, force: true });
  }
});

test('git pull 이 실패하면 파일을 건드리지 않고 시작한다', async () => {
  const { base, install } = await makeGitInstall();
  try {
    await git(install, ['remote', 'set-url', 'origin', path.join(base, 'no-such-repo.git')]);
    const before = await read(install, 'bridge/server.mjs');
    const out = await runUpdater(install);
    assert.equal(out.code, 0, out.stderr);
    assert.match(out.stdout, /git pull 을 하지 못했습니다/);
    assert.equal(await read(install, 'bridge/server.mjs'), before);
    assert.ok(exists(install, 'dist/index.html'));
  } finally {
    await fsp.rm(base, { recursive: true, force: true });
  }
});

/* ── 7) start-windows.bat 교체 ─────────────────────────────────────── */

test('start-windows.bat 이 바뀌면 실행 중인 파일은 두고 .new 로 받아 둔다', async () => {
  const root = await makeInstall();
  const mock = await startMock({
    sha: '2'.repeat(40),
    zip: repoZip({
      'bridge/server.mjs': '// bridge server v2\n',
      'bridge/start-windows.bat': '@echo off\r\nrem NEW launcher\r\nexit /b 0\r\n',
    }),
  });

  try {
    const out = await runUpdater(root, { AI_OFFICE_UPDATE_API: mock.base, AI_OFFICE_UPDATE_ZIP: `${mock.base}/archive/main.zip` });
    assert.equal(out.code, 0, out.stderr);
    assert.match(await read(root, 'bridge/start-windows.bat'), /old launcher/, '실행 중인 .bat 은 건드리지 않음');
    assert.match(await read(root, 'bridge/start-windows.bat.new'), /NEW launcher/);
    assert.match(out.stdout, /start-windows\.bat\.new/);
  } finally {
    await mock.close();
  }
});

test('교체 도우미: 창(프로세스)이 끝난 뒤 start-windows.bat 을 새 파일로 바꾼다', async () => {
  const root = await makeInstall();
  const batPath = path.join(root, 'bridge', 'start-windows.bat');
  const newPath = path.join(root, 'bridge', 'start-windows.bat.new');
  await fsp.writeFile(newPath, '@echo off\r\nrem NEW launcher\r\nexit /b 0\r\n');

  // 곧 끝나는 프로세스를 창(cmd) 대신 세워 둔다
  const brief = spawn(process.execPath, ['-e', 'setTimeout(()=>{},400)'], { stdio: 'ignore' });

  const child = spawn(process.execPath, [SCRIPT, '--apply-bat-swap', newPath, batPath, String(brief.pid)], { stdio: 'ignore' });
  const code = await new Promise((resolve) => child.on('close', resolve));

  assert.equal(code, 0);
  assert.match(await read(root, 'bridge/start-windows.bat'), /NEW launcher/);
  assert.equal(fs.existsSync(newPath), false, '교체 후 .new 는 지워짐');
});

/* ── 8) 끄기 ────────────────────────────────────────────────────────── */

test('--skip-update · NO_AUTO_UPDATE=1 이면 확인조차 하지 않는다', async () => {
  const root = await makeInstall();
  await fsp.writeFile(path.join(root, 'bridge', '.last-update-sha'), `${'3'.repeat(40)}\n`);
  const mock = await startMock({ sha: '4'.repeat(40) });

  try {
    const a = await runUpdater(root, { AI_OFFICE_UPDATE_API: mock.base }, ['--skip-update']);
    const b = await runUpdater(root, { AI_OFFICE_UPDATE_API: mock.base, NO_AUTO_UPDATE: '1' });
    assert.equal(a.code, 0);
    assert.equal(b.code, 0);
    assert.match(a.stdout, /건너뜁니다/);
    assert.equal(mock.hits.commit, 0);
    assert.equal(mock.hits.zip, 0);
    assert.match(await read(root, 'bridge/.last-update-sha'), new RegExp('3{40}'));
  } finally {
    await mock.close();
  }
});

test('--check 는 확인만 하고 파일을 바꾸지 않는다', async () => {
  const root = await makeInstall();
  await fsp.writeFile(path.join(root, 'bridge', '.last-update-sha'), `${'6'.repeat(40)}\n`);
  const mock = await startMock({ sha: '5'.repeat(40) });

  try {
    const out = await runUpdater(root, { AI_OFFICE_UPDATE_API: mock.base, AI_OFFICE_UPDATE_ZIP: `${mock.base}/archive/main.zip` }, ['--check']);
    assert.equal(out.code, 0, out.stderr);
    assert.match(out.stdout, /새 버전이 있습니다/);
    assert.equal(mock.hits.zip, 0);
    assert.match(await read(root, 'bridge/.last-update-sha'), new RegExp('6{40}'), '확인만 하면 기록은 그대로');
    assert.match(await read(root, 'bridge/server.mjs'), /v1/);
  } finally {
    await mock.close();
  }
});

/* ── 9) start-windows.bat 정적 검사 ────────────────────────────────── */

test('start-windows.bat: CRLF · 자동 업데이트 호출 위치 · goto 레이블', async () => {
  const text = await fsp.readFile(BAT, 'utf8');

  assert.doesNotMatch(text, /(^|[^\r])\n/, '모든 줄바꿈은 CRLF 여야 함');
  assert.match(text, /\r\n$/, '파일은 CRLF 로 끝나야 함');
  assert.match(text, /chcp 65001/);
  assert.match(text, /auto-update\.mjs/, '자동 업데이트를 불러야 함');

  const at = (needle) => text.indexOf(needle);
  assert.ok(at('where node') >= 0 && at('where node') < at('auto-update.mjs'), 'node 확인 뒤에 실행');
  assert.ok(at('auto-update.mjs') < at('%ROOT%\\dist\\index.html'), 'dist 확인 전에 실행');
  assert.ok(at('auto-update.mjs') < at('node server.mjs'), '브릿지 시작 전에 실행');

  // goto 대상이 모두 존재하는지
  const labels = new Set([...text.matchAll(/^:([A-Za-z0-9_]+)/gm)].map((m) => m[1].toLowerCase()));
  for (const m of text.matchAll(/goto\s+:?([A-Za-z0-9_]+)/gi)) {
    assert.ok(labels.has(m[1].toLowerCase()), `없는 레이블로 이동: ${m[1]}`);
  }

  // 괄호 짝 — 파일 전체에서 누적 균형이 0 으로 돌아와야 함 (echo·rem 줄 제외)
  let depth = 0;
  for (const line of text.split('\r\n')) {
    if (/^\s*(rem\b|::|echo)/i.test(line)) continue;
    for (const ch of line) {
      if (ch === '(') depth += 1;
      if (ch === ')') depth -= 1;
      assert.ok(depth >= 0, `닫는 괄호가 먼저 나옴: ${line}`);
    }
  }
  assert.equal(depth, 0, '괄호 짝이 맞지 않음');
});

#!/usr/bin/env node
/**
 * kanji-site-sync 테스트 — 진짜 GitHub 대신 작은 가짜 서버를 세워서
 * "바뀐 파일만 받는지 / 로컬 전용 폴더를 건드리지 않는지 / 지워진 파일을 지우지 않는지"를 확인한다.
 *
 *   node --test bridge/lib/kanji-site-sync.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import zlib from 'node:zlib';
import os from 'node:os';
import path from 'node:path';
import { promises as fsp } from 'node:fs';
import {
  SYNC_MODE,
  buildSyncMarkdown,
  extractZipBuiltin,
  isLocalOnly,
  matchInclude,
  normalizeSyncMode,
  pickSiteTargetDir,
  resolveIncludes,
  safeJoin,
  sanitizeIncludes,
  sanitizeRel,
  syncKanjiSite,
} from './kanji-site-sync.mjs';

/* ───────────── 도구: ZIP 만들기 ───────────── */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** 파일 목록으로 최소 ZIP 을 만든다 (deflate) */
function makeZip(files) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, dataRaw] of Object.entries(files)) {
    const data = Buffer.isBuffer(dataRaw) ? dataRaw : Buffer.from(String(dataRaw), 'utf8');
    const compressed = zlib.deflateRawSync(data);
    const nameBuf = Buffer.from(name, 'utf8');
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 이름
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    locals.push(local, nameBuf, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBuf);

    offset += local.length + nameBuf.length + compressed.length;
  }
  const cd = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(Object.keys(files).length, 8);
  eocd.writeUInt16LE(Object.keys(files).length, 10);
  eocd.writeUInt32LE(cd.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, eocd]);
}

/* ───────────── 도구: 가짜 GitHub ───────────── */

async function fakeGithub({ commit, files, compare = null, branch = 'main' }) {
  const requests = [];
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const p = decodeURIComponent(url.pathname);
    requests.push(p);
    const send = (code, body, type = 'application/json') => {
      res.writeHead(code, { 'Content-Type': typeof body === 'string' ? 'text/plain' : type });
      res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
    };

    if (p === '/repos/o/r/commits/main' || p === `/repos/o/r/commits/${branch}`) {
      return send(200, { sha: commit, commit: { message: 'test commit', committer: { date: '2026-12-02T13:00:00Z' } } });
    }
    if (p.startsWith('/repos/o/r/git/trees/')) {
      const tree = Object.entries(files).map(([rel, data]) => ({
        path: `kanji_site/${rel}`,
        mode: '100644',
        type: 'blob',
        size: Buffer.byteLength(data),
        sha: 'sha-' + rel,
      }));
      return send(200, { sha: 'tree-' + commit, tree, truncated: false });
    }
    if (p.startsWith('/repos/o/r/compare/')) {
      if (!compare) return send(404, { message: 'Not Found' });
      return send(200, { files: compare });
    }
    const rawMatch = /^\/o\/r\/([0-9a-f]{7,40})\/kanji_site\/(.+)$/.exec(p);
    if (rawMatch) {
      const rel = rawMatch[2];
      if (!(rel in files)) return send(404, 'not found');
      return send(200, Buffer.from(files[rel]), 'application/octet-stream');
    }
    const zipMatch = /^\/archive\/([0-9a-f]{7,40})\.zip$/.exec(p);
    if (zipMatch) {
      // 실제 GitHub ZIP 처럼 사이트 밖 파일이 먼저 오는 경우도 섞어 둔다
      const inner = { [`kanji-warrior-game-${commit}/README.md`]: 'readme' };
      for (const [rel, data] of Object.entries(files)) inner[`kanji-warrior-game-${commit}/kanji_site/${rel}`] = data;
      return send(200, makeZip(inner), 'application/zip');
    }
    return send(404, { message: 'not found' });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    base,
    requests,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

async function tempDir(prefix = 'kanji-sync-test-') {
  return fsp.mkdtemp(path.join(os.tmpdir(), prefix));
}

async function writeFiles(root, files) {
  for (const [rel, data] of Object.entries(files)) {
    const full = path.join(root, ...rel.split('/'));
    await fsp.mkdir(path.dirname(full), { recursive: true });
    await fsp.writeFile(full, data);
  }
}

async function readMaybe(root, rel) {
  try {
    return await fsp.readFile(path.join(root, ...rel.split('/')), 'utf8');
  } catch {
    return null;
  }
}

const A = 'a'.repeat(40);
const B = 'b'.repeat(40);

/* ───────────── 모드·경로 단위 테스트 ───────────── */

test('모드 이름: kanji-site-sync 계열만 동기화로 알아본다', () => {
  assert.equal(normalizeSyncMode('kanji-site-sync'), SYNC_MODE);
  assert.equal(normalizeSyncMode('kanji_site_sync'), SYNC_MODE);
  assert.equal(normalizeSyncMode('kanji site sync'), SYNC_MODE);
  assert.equal(normalizeSyncMode('사이트 동기화'), SYNC_MODE);
  assert.equal(normalizeSyncMode('kanji-crosscheck'), null);
  assert.equal(normalizeSyncMode('kanji-pic-crosscheck'), null);
  assert.equal(normalizeSyncMode(''), null);
  assert.equal(normalizeSyncMode(undefined), null);
});

test('맞출 범위: 기본은 사이트 파일이고, audio 는 PC 에 있을 때만', () => {
  assert.deepEqual(resolveIncludes({ localAudio: false }), ['index.html', 'app.js', 'style.css', 'parts.js', 'data', 'img']);
  assert.ok(resolveIncludes({ localAudio: true }).includes('audio'));
  assert.deepEqual(resolveIncludes({ paths: ['data/', 'index.html'] }), ['data', 'index.html']);
  // 위험한 경로만 주면 기본값으로 돌아간다
  assert.ok(resolveIncludes({ paths: ['../evil', 'C:/windows'] }).includes('data'));
});

test('경로 안전: 상대 경로만, 폴더 밖으로는 못 나간다', () => {
  assert.equal(sanitizeRel('data/k/0100.js'), 'data/k/0100.js');
  assert.equal(sanitizeRel('data\\k\\0100.js'), 'data/k/0100.js');
  assert.equal(sanitizeRel('./img/6016.webp'), 'img/6016.webp');
  assert.equal(sanitizeRel('../secret.txt'), null);
  assert.equal(sanitizeRel('/etc/passwd'), null);
  assert.equal(sanitizeRel('C:/Windows/win.ini'), null);
  assert.deepEqual(sanitizeIncludes(['data', '../x', 'img/']), ['data', 'img']);
  assert.throws(() => safeJoin('/tmp/site', '../outside.txt'), /쓸 수 없는 경로|밖으로/);
  assert.ok(safeJoin('/tmp/site', 'data/index.js').endsWith(path.join('data', 'index.js')));
});

test('범위 판정과 로컬 전용 폴더', () => {
  const includes = resolveIncludes({ localAudio: true });
  assert.equal(matchInclude('data/k/0100.js', includes), 'data');
  assert.equal(matchInclude('index.html', includes), 'index.html');
  assert.equal(matchInclude('indexed.html', includes), false);
  assert.equal(matchInclude('audio/a.mp3', includes), 'audio');
  assert.equal(matchInclude('app.js.map', includes), false);
  for (const dir of ['audit', 'raw', 'review', 'img_cand', 'img_new']) {
    assert.equal(isLocalOnly(`${dir}/x.txt`), true, dir);
  }
  assert.equal(isLocalOnly('data/index.js'), false);
});

test('대상 폴더: 환경변수 → C:\\클로드코드_\\kanji_site 순서', () => {
  const existsSet = new Set(['C:\\클로드코드_\\kanji_site']);
  const picked = pickSiteTargetDir({
    platform: 'win32',
    env: {},
    bridgeDir: 'C:\\ai-office\\bridge',
    exists: (dir) => existsSet.has(dir),
  });
  assert.equal(picked.dir, 'C:\\클로드코드_\\kanji_site');

  const withEnv = pickSiteTargetDir({
    platform: 'win32',
    env: { KANJI_SITE_SYNC_DIR: 'D:\\내사이트' },
    exists: (dir) => dir === path.resolve('D:\\내사이트') || dir === 'C:\\클로드코드_\\kanji_site',
  });
  assert.equal(withEnv.dir, path.resolve('D:\\내사이트'));

  const none = pickSiteTargetDir({ platform: 'win32', env: {}, exists: () => false });
  assert.equal(none.dir, null);
  assert.ok(none.candidates.length >= 2);
});

test('대상 폴더: 추측한 후보는 사이트 폴더처럼 보일 때만 쓴다 (엉뚱한 폴더 보호)', () => {
  const guess = path.join('C:\\ai-office\\bridge', '..', '..', 'kanji_site');
  const emptyGuess = pickSiteTargetDir({
    platform: 'win32',
    env: {},
    bridgeDir: 'C:\\ai-office\\bridge',
    exists: (dir) => dir === guess, // 빈 폴더만 있다
    });
  assert.equal(emptyGuess.dir, null);

  const realGuess = pickSiteTargetDir({
    platform: 'win32',
    env: {},
    bridgeDir: 'C:\\ai-office\\bridge',
    exists: (dir) => dir === guess || dir === path.join(guess, 'index.html'),
  });
  assert.equal(realGuess.dir, guess);
});

/* ───────────── 본체: 증분 동기화 ───────────── */

test('증분: 바뀐 파일만 받고, 같은 크기로 바뀐 파일도 잡고, 로컬 전용 폴더는 그대로 둔다', async (t) => {
  const root = await tempDir();
  const statePath = path.join(root, '..', `${path.basename(root)}-state.json`);
  t.after(async () => {
    await fsp.rm(root, { recursive: true, force: true });
    await fsp.rm(statePath, { force: true });
  });

  await writeFiles(root, {
    'index.html': '<html>old</html>',
    'app.js': 'const a = 1;',
    'data/index.js': 'window.K={}',
    'data/pics.js': 'AAAA', // 원격에서 'BBBB' 로 바뀐다 (크기 같음)
    'data/old.js': 'window.OLD=1', // 원격에서 지워짐 → PC 에서는 남겨야 한다
    'audit/2026-12-02.md': '내 감사 기록',
    'raw/notes.txt': 'raw 폴더',
    'review/check.json': '{"ok":true}',
    'img_cand/new.webp': Buffer.from([1, 2, 3, 4]),
  });
  await fsp.writeFile(statePath, JSON.stringify({ commit: A, target: root }), 'utf8');

  const gh = await fakeGithub({
    commit: B,
    files: {
      'index.html': '<html>old</html>',
      'app.js': 'const a = 1;',
      'data/index.js': 'window.K={}',
      'data/pics.js': 'BBBB',
      'img/6016.webp': Buffer.from([9, 9, 9]),
    },
    compare: [
      { filename: 'kanji_site/data/pics.js', status: 'modified' },
      { filename: 'kanji_site/img/6016.webp', status: 'added' },
      { filename: 'kanji_site/data/old.js', status: 'removed' },
    ],
  });
  t.after(gh.close);

  const report = await syncKanjiSite({
    targetDir: root,
    repo: 'o/r',
    statePath,
    apiBase: gh.base,
    rawBase: gh.base,
    archiveUrlTemplate: `${gh.base}/archive/{ref}.zip`,
    token: '',
  });

  const writtenRels = report.written.map((w) => w.rel).sort();
  assert.deepEqual(writtenRels, ['data/pics.js', 'img/6016.webp']);
  assert.equal(await readMaybe(root, 'data/pics.js'), 'BBBB');
  assert.equal(await readMaybe(root, 'img/6016.webp'), Buffer.from([9, 9, 9]).toString('utf8'));
  // 바뀌지 않은 파일과 로컬 전용 폴더는 그대로
  assert.equal(await readMaybe(root, 'app.js'), 'const a = 1;');
  assert.equal(await readMaybe(root, 'audit/2026-12-02.md'), '내 감사 기록');
  assert.equal(await readMaybe(root, 'raw/notes.txt'), 'raw 폴더');
  assert.equal(await readMaybe(root, 'review/check.json'), '{"ok":true}');
  assert.equal(await readMaybe(root, 'img_cand/new.webp'), Buffer.from([1, 2, 3, 4]).toString('utf8'));
  // GitHub 에서 지워진 파일은 PC 에 그대로
  assert.equal(await readMaybe(root, 'data/old.js'), 'window.OLD=1');
  assert.deepEqual(report.removedUpstream, ['data/old.js']);
  assert.deepEqual(report.localOnly.sort(), ['audit', 'img_cand', 'raw', 'review']);
  // 덮어쓴 파일은 백업
  assert.ok(report.backupDir, '백업 폴더가 있어야 한다');
  const backup = await fsp.readFile(path.join(report.backupDir, 'data', 'pics.js'), 'utf8');
  assert.equal(backup, 'AAAA');
  // 상태 저장
  const saved = JSON.parse(await fsp.readFile(statePath, 'utf8'));
  assert.equal(saved.commit, B);

  const md = buildSyncMarkdown(report);
  assert.match(md, /data\/pics\.js/);
  assert.match(md, /건드리지 않았습니다/);
  assert.match(md, /지우지 않고/);
});

test('증분: 이미 맞춘 커밋이면 아무것도 내려받지 않는다', async (t) => {
  const root = await tempDir();
  const statePath = path.join(root, '..', `${path.basename(root)}-state.json`);
  t.after(async () => {
    await fsp.rm(root, { recursive: true, force: true });
    await fsp.rm(statePath, { force: true });
  });
  await writeFiles(root, { 'index.html': '<html>same</html>', 'data/pics.js': 'BBBB' });
  await fsp.writeFile(statePath, JSON.stringify({ commit: B, target: root, fileCount: 2 }), 'utf8');

  const gh = await fakeGithub({ commit: B, files: { 'index.html': '<html>same</html>', 'data/pics.js': 'BBBB' } });
  t.after(gh.close);

  const report = await syncKanjiSite({
    targetDir: root,
    repo: 'o/r',
    statePath,
    apiBase: gh.base,
    rawBase: gh.base,
    archiveUrlTemplate: `${gh.base}/archive/{ref}.zip`,
  });
  assert.equal(report.method, 'none');
  assert.equal(report.unchanged, true);
  assert.equal(report.written.length, 0);
  // 커밋 확인 1회만 (tree·raw·zip 요청 없음)
  assert.equal(gh.requests.length, 1, gh.requests.join(', '));
});

test('첫 동기화: 상태가 없으면 PC 에 없는 파일을 모두 받는다', async (t) => {
  const root = await tempDir();
  t.after(() => fsp.rm(root, { recursive: true, force: true }));
  const gh = await fakeGithub({
    commit: B,
    files: { 'index.html': '<html>new</html>', 'style.css': 'body{}', 'data/k/0100.js': 'window.K=1' },
  });
  t.after(gh.close);

  const report = await syncKanjiSite({
    targetDir: root,
    repo: 'o/r',
    apiBase: gh.base,
    rawBase: gh.base,
    archiveUrlTemplate: `${gh.base}/archive/{ref}.zip`,
  });
  assert.equal(report.written.length, 3);
  assert.equal(await readMaybe(root, 'index.html'), '<html>new</html>');
  assert.equal(await readMaybe(root, 'data/k/0100.js'), 'window.K=1');
  assert.equal(report.method, 'file');
  assert.equal(report.previous, null);
});

test('많이 바뀌면 ZIP 하나로 받아 필요한 파일만 반영한다', async (t) => {
  const root = await tempDir();
  const statePath = path.join(root, '..', `${path.basename(root)}-state.json`);
  t.after(async () => {
    await fsp.rm(root, { recursive: true, force: true });
    await fsp.rm(statePath, { force: true });
  });
  await writeFiles(root, { 'index.html': 'old', 'audit/keep.md': '보존' });
  await fsp.writeFile(statePath, JSON.stringify({ commit: A, target: root }), 'utf8');

  const files = {};
  for (let i = 0; i < 6; i += 1) files[`data/k/${1000 + i}.js`] = `window.K${i}=1`;
  files['index.html'] = 'new html';
  const gh = await fakeGithub({ commit: B, files });
  t.after(gh.close);

  const report = await syncKanjiSite({
    targetDir: root,
    repo: 'o/r',
    statePath,
    apiBase: gh.base,
    rawBase: gh.base,
    archiveUrlTemplate: `${gh.base}/archive/{ref}.zip`,
    archiveThreshold: 3,
  });
  assert.equal(report.method, 'archive');
  assert.equal(report.written.length, 7);
  assert.equal(await readMaybe(root, 'index.html'), 'new html');
  assert.equal(await readMaybe(root, 'data/k/1003.js'), 'window.K3=1');
  assert.equal(await readMaybe(root, 'audit/keep.md'), '보존');
  assert.ok(gh.requests.some((p) => p.startsWith('/archive/')));
  assert.ok(!gh.requests.some((p) => p.includes('/kanji_site/data/k/')), 'ZIP 으로 받았으면 파일별 요청은 없어야 한다');
});

test('대상 폴더가 없으면 새로 만들지 않고 알린다', async (t) => {
  const parent = await tempDir();
  t.after(() => fsp.rm(parent, { recursive: true, force: true }));
  const gh = await fakeGithub({ commit: B, files: { 'index.html': 'x' } });
  t.after(gh.close);

  await assert.rejects(
    () => syncKanjiSite({ targetDir: path.join(parent, '없는폴더'), repo: 'o/r', apiBase: gh.base }),
    /폴더가 없습니다/,
  );
  const entries = await fsp.readdir(parent);
  assert.deepEqual(entries, []);
});

test('dry-run 은 확인만 하고 파일을 바꾸지 않는다', async (t) => {
  const root = await tempDir();
  t.after(() => fsp.rm(root, { recursive: true, force: true }));
  await writeFiles(root, { 'index.html': 'old' });
  const gh = await fakeGithub({ commit: B, files: { 'index.html': 'new', 'data/pics.js': 'p' } });
  t.after(gh.close);

  const report = await syncKanjiSite({
    targetDir: root,
    repo: 'o/r',
    apiBase: gh.base,
    rawBase: gh.base,
    archiveUrlTemplate: `${gh.base}/archive/{ref}.zip`,
    dryRun: true,
  });
  assert.equal(report.method, 'dry-run');
  assert.equal(report.written.length, 0);
  assert.equal(await readMaybe(root, 'index.html'), 'old');
});

test('ZIP 이 막히면 파일별로 받아서 끝낸다', async (t) => {
  const root = await tempDir();
  t.after(() => fsp.rm(root, { recursive: true, force: true }));
  const files = { 'index.html': 'new', 'data/a.js': 'a', 'data/b.js': 'b', 'data/c.js': 'c' };
  const gh = await fakeGithub({ commit: B, files });
  // archive 만 500 으로 막는다
  const originalFetch = globalThis.fetch;
  const brokenFetch = (url, init) => (String(url).includes('/archive/') ? Promise.resolve(new Response('nope', { status: 500 })) : originalFetch(url, init));
  t.after(gh.close);

  const report = await syncKanjiSite({
    targetDir: root,
    repo: 'o/r',
    apiBase: gh.base,
    rawBase: gh.base,
    archiveUrlTemplate: `${gh.base}/archive/{ref}.zip`,
    fetchImpl: brokenFetch,
    archiveThreshold: 1,
  });
  assert.equal(report.written.length, 4);
  assert.equal(report.method, 'file');
  assert.ok(report.warnings.some((w) => w.includes('파일별로')));
  assert.equal(await readMaybe(root, 'data/c.js'), 'c');
});

test('받지 못한 파일이 있으면 커밋을 올리지 않는다 (다음에 다시 시도)', async (t) => {
  const root = await tempDir();
  const statePath = path.join(root, '..', `${path.basename(root)}-state.json`);
  t.after(async () => {
    await fsp.rm(root, { recursive: true, force: true });
    await fsp.rm(statePath, { force: true });
  });
  await fsp.writeFile(statePath, JSON.stringify({ commit: A, target: root }), 'utf8');
  // 목록에는 있는데 내려받으면 404 가 나는 파일을 만든다
  const gh = await fakeGithub({ commit: B, files: { 'index.html': 'ok', 'data/broken.js': 'x' } });
  const originalFetch = globalThis.fetch;
  const flakyFetch = (url, init) => (String(url).includes('data/broken.js')
    ? Promise.resolve(new Response('gone', { status: 404 }))
    : originalFetch(url, init));
  t.after(gh.close);

  const report = await syncKanjiSite({
    targetDir: root,
    repo: 'o/r',
    statePath,
    apiBase: gh.base,
    rawBase: gh.base,
    archiveUrlTemplate: `${gh.base}/archive/{ref}.zip`,
    fetchImpl: flakyFetch,
  });
  assert.equal(report.ok, false);
  assert.deepEqual(report.failed.map((f) => f.rel), ['data/broken.js']);
  const saved = JSON.parse(await fsp.readFile(statePath, 'utf8'));
  assert.equal(saved.commit, A, '실패했으면 이전 커밋을 유지해야 한다');
  assert.match(String(saved.lastError), /404|실패/);
});

/* ───────────── ZIP 해제기 ───────────── */

test('내장 ZIP 해제기: 폴더 구조 그대로 풀린다', async (t) => {
  const dir = await tempDir();
  t.after(() => fsp.rm(dir, { recursive: true, force: true }));
  const zip = makeZip({
    'kanji-warrior-game-bbb/kanji_site/index.html': '<html>zipped</html>',
    'kanji-warrior-game-bbb/kanji_site/data/k/0100.js': 'window.K=1',
  });
  const zipPath = path.join(dir, 'a.zip');
  await fsp.writeFile(zipPath, zip);
  const out = path.join(dir, 'out');
  await fsp.mkdir(out);
  await extractZipBuiltin(zipPath, out);
  assert.equal(await readMaybe(out, 'kanji-warrior-game-bbb/kanji_site/index.html'), '<html>zipped</html>');
  assert.equal(await readMaybe(out, 'kanji-warrior-game-bbb/kanji_site/data/k/0100.js'), 'window.K=1');
});

test('보고서: 최신일 때와 실패가 섞였을 때 문구', () => {
  const md = buildSyncMarkdown({
    target: 'C:\\클로드코드_\\kanji_site',
    repo: 'kangbitna90/kanji-warrior-game',
    branch: 'main',
    method: 'none',
    head: { short: 'c2921b4', message: 'sync: result', date: '2026-12-02T03:45:00Z' },
    previous: 'c2921b4',
    includes: ['index.html', 'data'],
    localOnly: ['audit'],
    written: [],
    failed: [{ rel: 'data/k/1.js', error: '내려받기 실패 404' }],
    unchangedCount: 2138,
    removedUpstream: [],
    durationMs: 1200,
  });
  assert.match(md, /이미 GitHub 최신본과 같습니다/);
  assert.match(md, /받지 못한 파일/);
  assert.match(md, /audit\//);
});

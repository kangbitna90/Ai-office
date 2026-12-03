#!/usr/bin/env node
/**
 * 빛나님 AI 사무실 · 실행할 때마다 자동 업데이트 (외부 패키지 없음, Node 18+)
 *
 * 왜 필요한가:
 *   윈도우 PC 에서는 보통 GitHub 저장소를 ZIP 으로 받아 씁니다. 그러면 `git` 이 없어서
 *   새 버전이 나와도 직접 ZIP 을 다시 받아 덮어쓰지 않는 한 옛 브릿지가 계속 돕니다.
 *   그래서 start-windows.bat 이 브릿지를 켜기 전에 이 파일을 한 번 불러,
 *   GitHub 의 kangbitna90/Ai-office@main 과 이 PC 의 파일을 맞춥니다.
 *
 * 동작 (둘 중 되는 쪽):
 *   1) git 저장소(.git 있음 + git 사용 가능)
 *        → `git pull --ff-only origin main`  (실패해도 시작은 계속)
 *   2) ZIP 설치(.git 없음)
 *        → GitHub API 로 main 의 커밋 sha 확인 (8초 제한)
 *        → bridge/.last-update-sha 와 같으면 그대로 시작 (다운로드 없음)
 *        → 다르면 main.zip 을 임시 폴더에 받아 풀고, 바뀐 파일만 덮어씀
 *        → 사용 중 데이터(bridge/out · cache · tasks · sync 받은편지함/보낸편지함 · node_modules)는 보존
 *        → 화면 코드(src/ · index.html · package.json · vite.config.ts)가 바뀌면
 *          dist/index.html 을 지워서 start-windows.bat 이 npm install && npm run build 를 다시 하게 함
 *        → 새 sha 를 bridge/.last-update-sha 에 저장
 *
 * 원칙:
 *   · 오프라인이거나 GitHub 이 응답하지 않아도 **절대 시작을 막지 않는다** (항상 exit 0).
 *   · 내려받은 파일이 이상하면(구조 불일치·ZIP 손상) 아무것도 덮어쓰지 않고 그냥 시작한다.
 *   · start-windows.bat 자신이 바뀌면, 지금 cmd 가 그 파일을 읽고 있는 중이므로
 *     바로 덮어쓰지 않고 `start-windows.bat.new` 로 두었다가 이 창이 닫힌 뒤 조용히 교체한다.
 *
 * 끄는 방법:
 *   start-windows.bat --skip-update      또는      set NO_AUTO_UPDATE=1
 * 확인만 하기:
 *   node auto-update.mjs --check
 * 환경변수:
 *   AI_OFFICE_REPO / AI_OFFICE_BRANCH / AI_OFFICE_UPDATE_API / AI_OFFICE_UPDATE_ZIP
 *   AI_OFFICE_UPDATE_TIMEOUT(ms, 기본 8000) / AI_OFFICE_UPDATE_DOWNLOAD_TIMEOUT(ms, 기본 120000)
 *   AI_OFFICE_EXTRACT(auto|builtin|powershell|unzip|tar) · GITHUB_TOKEN(선택, API 한도 회피)
 *   AI_OFFICE_ROOT(테스트용 설치 폴더 지정)
 */

import { spawn, execFile } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const SELF = fileURLToPath(import.meta.url);
const SCRIPT_DIR = path.dirname(SELF);

/* ── 설정 ───────────────────────────────────────────────────────────── */

const ROOT = path.resolve(process.env.AI_OFFICE_ROOT || path.join(SCRIPT_DIR, '..'));
const BRIDGE = path.join(ROOT, 'bridge');
const REPO = (process.env.AI_OFFICE_REPO || 'kangbitna90/Ai-office').trim();
const BRANCH = (process.env.AI_OFFICE_BRANCH || 'main').trim();
const API_BASE = (process.env.AI_OFFICE_UPDATE_API || process.env.GITHUB_API_BASE || 'https://api.github.com')
  .replace(/\/+$/, '');
const ZIP_URL = process.env.AI_OFFICE_UPDATE_ZIP || `https://github.com/${REPO}/archive/refs/heads/${BRANCH}.zip`;
const META_TIMEOUT = toMs(process.env.AI_OFFICE_UPDATE_TIMEOUT, 8000);
const ZIP_TIMEOUT = toMs(process.env.AI_OFFICE_UPDATE_DOWNLOAD_TIMEOUT, 120000);
const GIT_TIMEOUT = toMs(process.env.AI_OFFICE_UPDATE_GIT_TIMEOUT, 60000);
const EXTRACT_MODE = (process.env.AI_OFFICE_EXTRACT || 'auto').trim().toLowerCase();
const TOKEN = (process.env.GITHUB_TOKEN || process.env.AI_OFFICE_UPDATE_TOKEN || '').trim();

const SHA_FILE = path.join(BRIDGE, '.last-update-sha');
const LOCK_FILE = path.join(BRIDGE, '.update.lock');
const BAT_REL = 'bridge/start-windows.bat';
const BAT_FILE = path.join(ROOT, 'bridge', 'start-windows.bat');
const BAT_NEW = path.join(ROOT, 'bridge', 'start-windows.bat.new');

/** ZIP 에서 이 PC 로 가져올 최상위 항목 (나머지 파일은 건드리지 않음) */
const UPDATE_TOPS = ['src', 'bridge', 'index.html', 'package.json', 'package-lock.json',
  'tsconfig.json', 'vite.config.ts', 'README.md', '.gitignore', 'docs', 'scripts', 'reports'];

/** 이 PC 에서만 생기는 데이터 — 업데이트가 절대 지우거나 덮어쓰지 않음 */
const PRESERVE = [
  'node_modules', 'dist', '.git', '.env', '.env.local',
  'bridge/out', 'bridge/cache', 'bridge/tasks',
  'bridge/sync/inbox', 'bridge/sync/outbox', 'bridge/sync/.state.json',
  'bridge/sync/kanji-site-sync.state.json',
  'bridge/node_modules', 'bridge/.last-update-sha', 'bridge/start-windows.bat.new', 'bridge/.update.lock',
];

/** 이 파일들이 바뀌면 사무실 화면을 다시 빌드해야 함 */
const REBUILD_FILES = ['index.html', 'package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts'];
const REBUILD_DIRS = ['src/', 'public/'];

/* ── 명령줄 ─────────────────────────────────────────────────────────── */

const ARGV = process.argv.slice(2);
const flag = (...names) => names.some((n) => ARGV.includes(n));
const SKIP = flag('--skip-update', '--no-update')
  || /^(1|true|yes|on)$/i.test(String(process.env.NO_AUTO_UPDATE || '').trim());
const FORCE = flag('--force');
const CHECK_ONLY = flag('--check', '--check-only');
const QUIET = flag('--quiet', '-q');

const log = (...parts) => { if (!QUIET) console.log('[자동 업데이트]', ...parts); };
const warn = (...parts) => console.log('[자동 업데이트]', ...parts);

/* ── 시작 ───────────────────────────────────────────────────────────── */

const action = ARGV[0];
if (action === '--apply-bat-swap') {
  // start-windows.bat 교체 도우미 (이 창이 닫힌 뒤 실행됨)
  await applyBatSwap(ARGV[1], ARGV[2], Number(ARGV[3] || 0));
  process.exit(0);
}

await main();
process.exit(0);

async function main() {
  if (SKIP) {
    log('자동 업데이트를 건너뜁니다 (--skip-update · NO_AUTO_UPDATE=1)');
    return;
  }
  if (!looksLikeInstall()) {
    warn('저장소 폴더가 아니라 자동 업데이트를 건너뜁니다 (package.json · index.html · bridge/server.mjs 확인)');
    return;
  }
  if (!(await acquireLock())) {
    log('다른 창에서 이미 업데이트를 확인하고 있습니다 — 건너뜁니다');
    return;
  }

  try {
    const doneByGit = await updateWithGit();
    if (!doneByGit) await updateWithZip();
  } catch (err) {
    warn(`업데이트를 마치지 못했습니다 — 지금 있는 파일로 시작합니다 (${oneLine(err)})`);
  } finally {
    await releaseLock();
  }
}

/* ── 1) git 저장소 ─────────────────────────────────────────────────── */

async function updateWithGit() {
  if (!fs.existsSync(path.join(ROOT, '.git'))) return false;

  const head = await run('git', ['rev-parse', '--verify', 'HEAD'], { cwd: ROOT, timeout: GIT_TIMEOUT });
  if (head.code !== 0) {
    warn(`git 을 쓸 수 없어 ZIP 방식으로 확인합니다 (${oneLine(head.stderr) || 'git 없음'})`);
    return false;
  }
  const before = head.stdout.trim();

  log(`git 저장소입니다 — git pull --ff-only origin ${BRANCH}`);
  if (CHECK_ONLY) {
    log(`확인만 합니다 (현재 커밋 ${before.slice(0, 7)})`);
    return true;
  }

  const pull = await run('git', ['pull', '--ff-only', 'origin', BRANCH], {
    cwd: ROOT,
    timeout: GIT_TIMEOUT,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });

  const afterRun = await run('git', ['rev-parse', 'HEAD'], { cwd: ROOT, timeout: 15000 });
  const after = afterRun.stdout.trim() || before;

  if (pull.code !== 0) {
    warn(`git pull 을 하지 못했습니다 — 지금 있는 코드로 시작합니다 (${oneLine(pull.stderr || pull.stdout)})`);
    return true; // ZIP 으로 덮어쓰지 않는다 (git 작업 폴더가 꼬이지 않게)
  }
  if (after === before) {
    log(`이미 최신입니다 (커밋 ${after.slice(0, 7)})`);
    return true;
  }

  const changed = await changedBetween(before, after);
  const subject = (await run('git', ['log', '-1', '--pretty=%s'], { cwd: ROOT, timeout: 15000 })).stdout.trim();
  log(`✅ 최신 코드로 업데이트했습니다 (커밋 ${after.slice(0, 7)} · 파일 ${changed.length}개 갱신)`
    + (subject ? `\n               ${subject}` : ''));
  await handleRebuild(changed);
  await writeSha(after);
  return true;
}

async function changedBetween(before, after) {
  const diff = await run('git', ['diff', '--name-only', before, after], { cwd: ROOT, timeout: 20000 });
  return diff.stdout.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
}

/* ── 2) ZIP 설치 ───────────────────────────────────────────────────── */

async function updateWithZip() {
  const localSha = await readSha();
  let remoteSha = '';
  try {
    const res = await request(`${API_BASE}/repos/${REPO}/commits/${BRANCH}`, META_TIMEOUT);
    if (!res.ok) throw new Error(`GitHub 응답 ${res.status}`);
    const info = await res.json();
    remoteSha = String(info?.sha || '').trim();
    if (!/^[0-9a-f]{7,40}$/i.test(remoteSha)) throw new Error('커밋 정보를 읽지 못했습니다');
  } catch (err) {
    warn(`업데이트를 확인하지 못했습니다 (오프라인일 수 있습니다) — 지금 있는 파일로 시작합니다 (${oneLine(err)})`);
    return;
  }

  const shortSha = remoteSha.slice(0, 7);
  if (!FORCE && localSha && localSha === remoteSha) {
    log(`이미 최신입니다 (커밋 ${shortSha})`);
    return;
  }
  if (CHECK_ONLY) {
    log(localSha
      ? `새 버전이 있습니다 — 지금 ${localSha.slice(0, 7)} → GitHub ${shortSha}`
      : `아직 한 번도 업데이트한 적이 없습니다 — GitHub ${shortSha} 로 맞출 수 있습니다`);
    return;
  }

  log(`새 버전을 받아 옵니다... (커밋 ${shortSha})`);
  const tmp = await fsp.mkdtemp(path.join(os.tmpdir(), 'ai-office-update-'));
  try {
    const zipPath = path.join(tmp, 'main.zip');
    const extractDir = path.join(tmp, 'unzipped');
    await fsp.mkdir(extractDir, { recursive: true });

    await downloadZip(zipPath);
    await extractZip(zipPath, extractDir);
    const srcRoot = await archiveRoot(extractDir);

    if (!isRepoTree(srcRoot)) {
      warn('내려받은 파일이 예상과 달라 업데이트를 건너뜁니다 (package.json · index.html · bridge/server.mjs 확인)');
      return;
    }

    const result = await applyFiles(srcRoot);
    if (!result.ok) {
      warn('파일을 바꾸지 못했습니다 — 지금 있는 파일로 시작합니다');
      return;
    }

    if (result.applied === 0 && !result.batChanged) {
      log(`파일이 이미 최신입니다 (커밋 ${shortSha})`);
    } else {
      log(`✅ 최신 버전으로 자동 업데이트 완료 (커밋 ${shortSha} · 파일 ${result.applied}개 갱신)`);
    }

    await handleRebuild(result.changed);
    await writeSha(remoteSha);

    if (result.batChanged) {
      warn('start-windows.bat 새 버전을 start-windows.bat.new 로 받아 두었습니다.');
      warn('지금 창은 그대로 두세요 — 이 창을 닫으면 다음 실행부터 새 실행 파일로 시작합니다.');
      scheduleBatSwap();
    }
  } catch (err) {
    warn(`업데이트를 마치지 못했습니다 — 지금 있는 파일로 시작합니다 (${oneLine(err)})`);
  } finally {
    await fsp.rm(tmp, { recursive: true, force: true }).catch(() => {});
  }
}

async function downloadZip(dest) {
  const res = await request(ZIP_URL, ZIP_TIMEOUT);
  if (!res.ok) throw new Error(`ZIP 내려받기 실패 (HTTP ${res.status})`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 22 || buf[0] !== 0x50 || buf[1] !== 0x4b) throw new Error('내려받은 파일이 ZIP 이 아닙니다');
  await fsp.writeFile(dest, buf);
  return buf.length;
}

/* ── 압축 풀기: PowerShell → unzip/tar → Node 내장 해제기 ───────────── */

async function extractZip(zipPath, destDir) {
  const order = EXTRACT_MODE === 'auto'
    ? (process.platform === 'win32' ? ['powershell', 'tar', 'builtin'] : ['unzip', 'tar', 'builtin'])
    : [EXTRACT_MODE, 'builtin'];

  let lastError = null;
  for (const how of [...new Set(order)]) {
    try {
      if (how === 'builtin') {
        await extractZipBuiltin(zipPath, destDir);
      } else if (how === 'powershell') {
        await psExpandArchive(zipPath, destDir);
      } else if (how === 'unzip') {
        const r = await run('unzip', ['-q', '-o', zipPath, '-d', destDir], { timeout: 180000 });
        if (r.code !== 0) throw new Error(oneLine(r.stderr) || `unzip 종료코드 ${r.code}`);
      } else if (how === 'tar') {
        const r = await run('tar', ['-xf', zipPath, '-C', destDir], { timeout: 180000 });
        if (r.code !== 0) throw new Error(oneLine(r.stderr) || `tar 종료코드 ${r.code}`);
      } else {
        throw new Error(`알 수 없는 압축 해제 방식: ${how}`);
      }
      if (await hasAnyFile(destDir)) return;
      throw new Error('압축을 풀었지만 파일이 없습니다');
    } catch (err) {
      lastError = err;
    }
  }
  throw new Error(`ZIP 압축을 풀지 못했습니다 (${oneLine(lastError)})`);
}

async function psExpandArchive(zipPath, destDir) {
  const ps = `Expand-Archive -LiteralPath ${psQuote(zipPath)} -DestinationPath ${psQuote(destDir)} -Force`;
  const r = await run('powershell', [
    '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', ps,
  ], { timeout: 180000 });
  if (r.code !== 0) throw new Error(oneLine(r.stderr) || `PowerShell 종료코드 ${r.code}`);
}

/** PowerShell 문자열 리터럴 (작은따옴표는 두 번 써서 이스케이프) */
function psQuote(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

/**
 * Node 내장 ZIP 해제기 (zlib 만 사용).
 * unzip·PowerShell·tar 가 없거나 실패해도 업데이트가 되도록 하는 마지막 수단.
 * 지원: 저장(0) · deflate(8). ZIP64 는 다루지 않는다 (저장소 ZIP 은 수 MB).
 */
async function extractZipBuiltin(zipPath, destDir) {
  const buf = await fsp.readFile(zipPath);
  const eocd = findEndOfCentralDirectory(buf);
  if (eocd < 0) throw new Error('ZIP 구조를 읽지 못했습니다 (EOCD 없음)');

  const count = buf.readUInt16LE(eocd + 10);
  let offset = buf.readUInt32LE(eocd + 16);
  if (count === 0xffff || offset === 0xffffffff) throw new Error('ZIP64 형식은 지원하지 않습니다');

  for (let i = 0; i < count; i += 1) {
    if (offset + 46 > buf.length || buf.readUInt32LE(offset) !== 0x02014b50) {
      throw new Error('ZIP 중앙 디렉터리가 손상되었습니다');
    }
    const method = buf.readUInt16LE(offset + 10);
    const compressedSize = buf.readUInt32LE(offset + 20);
    const nameLen = buf.readUInt16LE(offset + 28);
    const extraLen = buf.readUInt16LE(offset + 30);
    const commentLen = buf.readUInt16LE(offset + 32);
    const localOffset = buf.readUInt32LE(offset + 42);
    const name = buf.toString('utf8', offset + 46, offset + 46 + nameLen);
    offset += 46 + nameLen + extraLen + commentLen;

    const rel = name.replace(/\\/g, '/');
    if (rel.endsWith('/')) continue; // 폴더 항목

    const safe = path.posix.normalize(rel);
    if (safe.startsWith('..') || path.posix.isAbsolute(safe)) {
      throw new Error(`ZIP 안에 위험한 경로가 있습니다: ${name}`);
    }
    if (localOffset + 30 > buf.length || buf.readUInt32LE(localOffset) !== 0x04034b50) {
      throw new Error('ZIP 로컬 헤더가 손상되었습니다');
    }
    const localNameLen = buf.readUInt16LE(localOffset + 26);
    const localExtraLen = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const raw = buf.subarray(dataStart, dataStart + compressedSize);

    let data;
    if (method === 0) data = raw;
    else if (method === 8) data = zlib.inflateRawSync(raw);
    else throw new Error(`지원하지 않는 압축 방식입니다 (method ${method})`);

    const dest = path.join(destDir, ...safe.split('/'));
    await fsp.mkdir(path.dirname(dest), { recursive: true });
    await fsp.writeFile(dest, data);
  }
}

function findEndOfCentralDirectory(buf) {
  const min = Math.max(0, buf.length - 66_000);
  for (let i = buf.length - 22; i >= min; i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) return i;
  }
  return -1;
}

/* ── 파일 반영 ─────────────────────────────────────────────────────── */

async function applyFiles(srcRoot) {
  const files = await walkFiles(srcRoot);
  const changed = [];
  let applied = 0;
  let batChanged = false;

  for (const relRaw of files) {
    const rel = relRaw.split(path.sep).join('/');
    if (!UPDATE_TOPS.includes(rel.split('/')[0])) continue;
    if (isPreserved(rel)) continue;

    const next = await fsp.readFile(path.join(srcRoot, relRaw));
    const dest = path.join(ROOT, ...rel.split('/'));
    let prev = null;
    try { prev = await fsp.readFile(dest); } catch { /* 없던 파일 */ }
    if (prev && prev.equals(next)) continue;

    if (rel === BAT_REL) {
      await fsp.writeFile(BAT_NEW, next);
      changed.push(rel);
      batChanged = true;
      continue;
    }

    await fsp.mkdir(path.dirname(dest), { recursive: true });
    await fsp.writeFile(dest, next);
    applied += 1;
    changed.push(rel);
  }

  return { ok: true, applied, changed, batChanged };
}

function isPreserved(rel) {
  return PRESERVE.some((keep) => rel === keep || rel.startsWith(`${keep}/`));
}

async function walkFiles(dir, base = dir, out = []) {
  const entries = await fsp.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walkFiles(full, base, out);
    else if (entry.isFile()) out.push(path.relative(base, full));
  }
  return out;
}

async function archiveRoot(dir) {
  const entries = await fsp.readdir(dir, { withFileTypes: true });
  const dirs = entries.filter((e) => e.isDirectory());
  if (entries.length === 1 && dirs.length === 1) return path.join(dir, dirs[0].name);
  return dir;
}

/* ── 다시 빌드해야 하는지 ───────────────────────────────────────────── */

async function handleRebuild(changed) {
  const needs = changed.some((rel) => REBUILD_FILES.includes(rel)
    || REBUILD_DIRS.some((dir) => rel.startsWith(dir)));
  if (!needs) return false;

  const distIndex = path.join(ROOT, 'dist', 'index.html');
  if (!fs.existsSync(distIndex)) {
    log('화면 코드가 바뀌었습니다 — 사무실 화면을 새로 만듭니다 (1~3분)');
    return true;
  }
  try {
    await fsp.unlink(distIndex);
    log('화면 코드가 바뀌었습니다 — 사무실 화면을 다시 빌드합니다 (1~3분)');
  } catch (err) {
    warn(`dist/index.html 을 지우지 못했습니다 — 화면이 예전 모습일 수 있습니다 (${oneLine(err)})`);
  }
  return true;
}

/* ── start-windows.bat 교체 ─────────────────────────────────────────── */

/**
 * cmd.exe 는 start-windows.bat 을 실행하는 동안 그 파일을 계속 읽는다.
 * 실행 중에 내용을 바꾸면 뒤쪽 줄을 잘못 읽어 창이 멈출 수 있으므로,
 * 새 파일은 .new 로 두고 "이 창(cmd)이 끝난 뒤" 교체하는 도우미를 따로 띄운다.
 */
function scheduleBatSwap() {
  const pid = process.ppid || 0;
  if (!pid) return;
  try {
    const child = spawn(process.execPath, [SELF, '--apply-bat-swap', BAT_NEW, BAT_FILE, String(pid)], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child.unref();
  } catch (err) {
    warn(`start-windows.bat 자동 교체를 예약하지 못했습니다 (${oneLine(err)}) — start-windows.bat.new 를 직접 start-windows.bat 에 덮어써 주세요`);
  }
}

async function applyBatSwap(newBat, bat, pid) {
  if (!newBat || !bat || !pid) return;
  const deadline = Date.now() + 12 * 3600 * 1000;
  while (Date.now() < deadline && isAlive(pid)) await sleep(3000);
  if (!isAlive(pid) && fs.existsSync(newBat)) {
    try {
      await fsp.copyFile(newBat, bat);
      await fsp.unlink(newBat);
    } catch { /* 다음 실행 때 다시 시도 */ }
  }
}

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err?.code === 'EPERM';
  }
}

/* ── 상태 파일 · 잠금 ───────────────────────────────────────────────── */

async function readSha() {
  try {
    const text = await fsp.readFile(SHA_FILE, 'utf8');
    const first = text.split(/\r?\n/).map((s) => s.trim()).find((s) => s && !s.startsWith('#'));
    return first && /^[0-9a-f]{7,40}$/i.test(first) ? first : '';
  } catch {
    return '';
  }
}

async function writeSha(sha) {
  if (!/^[0-9a-f]{7,40}$/i.test(String(sha || ''))) return;
  try {
    await fsp.writeFile(SHA_FILE, `${sha}\n# ${new Date().toISOString()} · ${REPO}@${BRANCH}\n`);
  } catch (err) {
    warn(`업데이트 기록을 저장하지 못했습니다 (${oneLine(err)})`);
  }
}

async function acquireLock() {
  try {
    const stat = await fsp.stat(LOCK_FILE).catch(() => null);
    if (stat && Date.now() - stat.mtimeMs < 3 * 60 * 1000) return false; // 방금 다른 창이 확인 중
    await fsp.writeFile(LOCK_FILE, `${process.pid}\n${Date.now()}\n`);
    return true;
  } catch {
    return true;
  }
}

async function releaseLock() {
  await fsp.unlink(LOCK_FILE).catch(() => {});
}

/* ── 도우미 ─────────────────────────────────────────────────────────── */

function looksLikeInstall() {
  return fs.existsSync(path.join(ROOT, 'package.json'))
    && fs.existsSync(path.join(ROOT, 'index.html'))
    && fs.existsSync(path.join(ROOT, 'bridge', 'server.mjs'));
}

function isRepoTree(dir) {
  return fs.existsSync(path.join(dir, 'package.json'))
    && fs.existsSync(path.join(dir, 'index.html'))
    && fs.existsSync(path.join(dir, 'bridge', 'server.mjs'));
}

async function hasAnyFile(dir) {
  try {
    return (await walkFiles(dir)).length > 0;
  } catch {
    return false;
  }
}

function request(url, timeout) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeout);
  const headers = { 'User-Agent': 'ai-office-bridge-updater', Accept: 'application/vnd.github+json' };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
  return fetch(url, { headers, redirect: 'follow', signal: ac.signal })
    .finally(() => clearTimeout(timer));
}

function run(cmd, args, { cwd, timeout = 60000, env } = {}) {
  return new Promise((resolve) => {
    execFile(cmd, args, {
      cwd,
      timeout,
      env: env || process.env,
      windowsHide: true,
      maxBuffer: 16 * 1024 * 1024,
    }, (err, stdout, stderr) => {
      const code = err ? (typeof err.code === 'number' ? err.code : 1) : 0;
      resolve({
        code,
        stdout: String(stdout || ''),
        stderr: String(stderr || '') || (err && code !== 0 ? String(err.message || '') : ''),
      });
    });
  });
}

function oneLine(err) {
  const text = typeof err === 'string' ? err : String(err?.message || err || '');
  return text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)[0]?.slice(0, 180) || '알 수 없는 오류';
}

function toMs(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

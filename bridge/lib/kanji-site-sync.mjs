#!/usr/bin/env node
/**
 * 빛나님 AI 사무실 · 「빛나는 일본어」 PC 폴더 자동 동기화 (bridge/lib/kanji-site-sync.mjs)
 *
 * 왜 필요한가:
 *   빛나님은 PC 의 `C:\클로드코드_\kanji_site` 폴더를 따로 두고 사이트를 살펴봅니다.
 *   그런데 고친 것은 GitHub(`kangbitna90/kirakiranihongo` @ main)에만 올라가서,
 *   PC 폴더는 금방 옛날 것이 됩니다. 2026-12-02 에 "복붙 동기화를 내가 해야 하냐"고
 *   하셔서, 우체통 지시(`mode: "kanji-site-sync"`) 한 줄로 — 그리고 브릿지가 켜질 때마다 —
 *   GitHub 최신본을 PC 폴더에 자동으로 맞추도록 만들었습니다.
 *
 * 방향은 한쪽입니다: GitHub → PC 폴더. (PC → GitHub 은 「원드라이브-깃허브 동기화」가 맡습니다)
 *
 * 지키는 것
 *   1) 사이트가 쓰는 파일만 덮어씁니다 — `index.html` · `app.js` · `style.css` · `parts.js` · `data/` · `img/` (+ 있으면 `audio/`).
 *      `audit/` · `raw/` · `review/` · `img_cand/` 처럼 PC 에서만 쓰는 폴더는 **읽지도 쓰지도 않습니다.**
 *   2) GitHub 에서 지워진 파일이라도 PC 에서 지우지 않습니다. (보고서에만 적습니다)
 *   3) 덮어쓰기 전 원본은 `<대상 폴더>/.kanji-sync-backup/<시각>/` 에 남깁니다.
 *
 * 받아 오는 방법 (내려받는 양을 최소로)
 *   1) 커밋 sha 확인 (1회) → 이미 맞춰 둔 커밋이면 아무것도 받지 않습니다.
 *   2) GitHub tree 한 번(약 2MB)으로 원격 파일 목록·크기를 받아, PC 에 없거나 크기가 다른 파일만 받습니다.
 *   3) 같은 크기로 바뀐 파일은 커밋 비교(compare) 목록으로 잡아 내용까지 확인합니다.
 *   4) 바뀐 파일이 많으면(첫 동기화 등) 저장소 ZIP 하나를 받아 필요한 파일만 골라 씁니다.
 *
 * 외부 패키지 없이 Node 18+ 만으로 동작합니다. (`auto-update.mjs` 의 ZIP 해제기와 같은 방식)
 */
import path from 'node:path';
import zlib from 'node:zlib';
import { promises as fsp, existsSync } from 'node:fs';

/* ───────────── 모드 이름과 기본값 ───────────── */

export const SYNC_MODE = 'kanji-site-sync';
export const DEFAULT_REPO = 'kangbitna90/kirakiranihongo';
export const DEFAULT_BRANCH = 'main';
/** 저장소 안에서 사이트가 있는 폴더 (원격 경로 앞부분).
 *  kirakiranihongo 는 사이트가 저장소 루트에 있어서 빈 문자열입니다.
 *  (2026-12-02 이전 저장소 `kanji-warrior-game` 은 `kanji_site` 하위 폴더였습니다) */
export const REMOTE_PREFIX = '';

/** 사이트가 실제로 쓰는 파일 — 이 목록 밖은 절대 건드리지 않는다 */
export const SITE_FILES = ['index.html', 'app.js', 'style.css', 'parts.js'];
export const SITE_DIRS = ['data', 'img'];
/** 음성은 118MB·12,769개라, PC 폴더에 이미 `audio/` 가 있을 때만 함께 맞춘다 */
export const AUDIO_DIR = 'audio';

/** PC 에서만 쓰는 작업 폴더 — 동기화가 읽지도 쓰지도 않는다 (보고서에 보존 확인용으로만 씀) */
export const LOCAL_ONLY_DIRS = ['audit', 'raw', 'review', 'img_cand', 'img_new', '_bak', 'backup'];

/** 첫 동기화·큰 변경에서 ZIP 으로 받을 기준 (이보다 많으면 파일별 다운로드 대신 ZIP) */
export const ARCHIVE_THRESHOLD = 400;

/* ───────────── 모드 알아보기 ───────────── */

/** `mode` 값이 이 동기화인지 알아본다 (mode 가 비었을 때는 지시문에서 찾지 않는다 —
 *  지시문에 `kanji_site` 가 들어 있다고 해서 동기화를 시키면 위험하다) */
export function normalizeSyncMode(raw) {
  const s = String(raw ?? '').trim().toLowerCase();
  if (!s) return null;
  const key = s.replace(/[\s_-]+/g, '');
  if (key === 'kanjisitesync' || key === 'kanjisite동기화' || key === '사이트동기화' || key === 'sitesync') {
    return SYNC_MODE;
  }
  return null;
}

/* ───────────── 경로 다루기 ───────────── */

/** 원격·로컬에서 쓰는 상대 경로를 `a/b/c` 모양으로 만든다. 위험한 경로면 null */
export function sanitizeRel(raw) {
  let s = String(raw ?? '').trim().replace(/\\/g, '/');
  if (!s) return null;
  s = s.replace(/^\.\//, '').replace(/\/+$/, '');
  if (!s) return null;
  if (/^[a-zA-Z]:/.test(s) || s.startsWith('/') || s.startsWith('//')) return null;
  const parts = s.split('/').filter((p) => p && p !== '.');
  if (!parts.length) return null;
  if (parts.some((p) => p === '..' || p === '' || p.includes(':'))) return null;
  return parts.join('/');
}

/** `paths` 옵션(배열)을 안전한 상대 경로 목록으로 */
export function sanitizeIncludes(list) {
  if (!Array.isArray(list)) return null;
  const out = [];
  for (const raw of list) {
    const rel = sanitizeRel(raw);
    if (rel) out.push(rel);
  }
  return out.length ? out : null;
}

/** 이번에 맞출 파일 범위 — 기본은 index.html·app.js·style.css·parts.js·data/·img/ (+ 있으면 audio/) */
export function resolveIncludes({ localAudio = false, paths = null } = {}) {
  const explicit = sanitizeIncludes(paths);
  if (explicit) return explicit;
  const list = [...SITE_FILES, ...SITE_DIRS];
  if (localAudio) list.push(AUDIO_DIR);
  return list;
}

/** 파일 경로가 이번 범위 안인지 (정확히 같거나, 폴더 아래) */
export function matchInclude(rel, includes) {
  const s = sanitizeRel(rel);
  if (!s) return false;
  for (const inc of includes || []) {
    if (s === inc) return inc;
    if (s.startsWith(`${inc}/`)) return inc;
  }
  return false;
}

/** PC 에서만 쓰는 폴더 안인가 (동기화가 절대 건드리면 안 되는 곳) */
export function isLocalOnly(rel) {
  const s = sanitizeRel(rel);
  if (!s) return true;
  const top = s.split('/')[0].toLowerCase();
  return LOCAL_ONLY_DIRS.includes(top) || top === '.git' || top === '.kanji-sync-backup';
}

/** 대상 폴더 안의 안전한 절대 경로. 폴더를 벗어나면 던진다 */
export function safeJoin(root, rel) {
  const s = sanitizeRel(rel);
  if (!s) throw new Error(`쓸 수 없는 경로입니다: ${rel}`);
  const full = path.resolve(root, ...s.split('/'));
  const parent = path.resolve(root);
  if (full !== parent && !full.startsWith(parent + path.sep)) {
    throw new Error(`대상 폴더 밖으로 나가는 경로입니다: ${rel}`);
  }
  return full;
}

/* ───────────── 대상 폴더 찾기 ───────────── */

/** PC 폴더 후보 — 빛나님 PC 의 `C:\클로드코드_\kanji_site` 가 첫 후보다.
 *  trusted=true 인 곳(KANJI_SITE_SYNC_DIR·C:\클로드코드_\kanji_site)은 있으면 바로 쓰고,
 *  나머지(추측한 곳)는 사이트 폴더처럼 보일 때만 쓴다 — 엉뚱한 폴더를 건드리지 않게.
 */
export function candidateSiteDirs({ env = {}, bridgeDir = process.cwd(), cwd = process.cwd(), platform = process.platform } = {}) {
  const list = [];
  const custom = String(env.KANJI_SITE_SYNC_DIR || '').trim();
  if (custom) list.push({ dir: path.resolve(custom), trusted: true });
  if (platform === 'win32') list.push({ dir: 'C:\\클로드코드_\\kanji_site', trusted: true });
  list.push({ dir: path.join(bridgeDir, '..', '..', 'kirakiranihongo'), trusted: false });
  list.push({ dir: path.join(cwd, 'kirakiranihongo'), trusted: false });
  list.push({ dir: path.join(bridgeDir, '..', '..', 'kanji-warrior-game', 'kanji_site'), trusted: false });
  list.push({ dir: path.join(cwd, 'kanji-warrior-game', 'kanji_site'), trusted: false });
  const seen = new Set();
  return list.filter((c) => (seen.has(c.dir) ? false : (seen.add(c.dir), true)));
}

/** 폴더가 「빛나는 일본어」 사이트 폴더처럼 보이는지 */
function looksLikeSiteDir(dir, check) {
  for (const marker of ['index.html', 'data', 'img', 'app.js']) {
    try {
      if (check(path.join(dir, marker))) return true;
    } catch {
      /* ignore */
    }
  }
  return false;
}

/** 실제로 있는 첫 후보. 없으면 dir: null (새로 만들지 않는다) */
export function pickSiteTargetDir(opts = {}) {
  const check = opts.exists || existsSync;
  const candidates = candidateSiteDirs(opts).map((entry) => {
    let exists = false;
    try {
      exists = !!check(entry.dir);
    } catch {
      exists = false;
    }
    const looksLikeSite = exists ? looksLikeSiteDir(entry.dir, check) : false;
    return { dir: entry.dir, trusted: entry.trusted, exists, looksLikeSite };
  });
  const found = candidates.find((c) => c.exists && (c.trusted || c.looksLikeSite));
  return { dir: found ? found.dir : null, candidates };
}

/* ───────────── GitHub 에서 읽기 ───────────── */

function ghHeaders(token, url) {
  const headers = { 'User-Agent': 'bna-ai-office-bridge', Accept: 'application/vnd.github+json' };
  if (token && /(^|\.)github\.com|(^|\.)githubusercontent\.com/i.test(new URL(url).host)) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function timeoutSignal(ms) {
  const t = Math.max(1000, Number(ms) || 0);
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(t);
  const controller = new AbortController();
  setTimeout(() => controller.abort(), t).unref?.();
  return controller.signal;
}

async function getJson(url, { fetchImpl = fetch, token = '', timeoutMs = 30000 } = {}) {
  const res = await fetchImpl(url, { headers: ghHeaders(token, url), signal: timeoutSignal(timeoutMs) });
  if (!res.ok) {
    // 토큰이 만료됐거나 잘못됐어도(401·403) 공개 저장소면 토큰 없이 한 번 더 시도한다
    if (token && (res.status === 401 || res.status === 403)) {
      const retry = await fetchImpl(url, { headers: ghHeaders('', url), signal: timeoutSignal(timeoutMs) });
      if (retry.ok) return retry.json();
    }
    const text = await res.text().catch(() => '');
    throw new Error(`GitHub ${res.status} ${text.replace(/\s+/g, ' ').slice(0, 160)}`.trim());
  }
  return res.json();
}

async function getBuffer(url, { fetchImpl = fetch, token = '', timeoutMs = 180000 } = {}) {
  const res = await fetchImpl(url, { headers: ghHeaders(token, url), signal: timeoutSignal(timeoutMs) });
  if (!res.ok) {
    if (token && (res.status === 401 || res.status === 403)) {
      const retry = await fetchImpl(url, { headers: ghHeaders('', url), signal: timeoutSignal(timeoutMs) });
      if (retry.ok) return Buffer.from(await retry.arrayBuffer());
    }
    const text = await res.text().catch(() => '');
    throw new Error(`내려받기 실패 ${res.status} ${text.replace(/\s+/g, ' ').slice(0, 160)}`.trim());
  }
  return Buffer.from(await res.arrayBuffer());
}

/** HEAD 커밋 정보 */
export async function fetchHeadCommit({ repo, branch, apiBase, fetchImpl, token }) {
  const info = await getJson(`${apiBase}/repos/${repo}/commits/${encodeURIComponent(branch)}`, { fetchImpl, token });
  const sha = String(info?.sha || '').trim();
  if (!/^[0-9a-f]{7,40}$/i.test(sha)) throw new Error('커밋 정보를 읽지 못했습니다');
  return {
    sha,
    short: sha.slice(0, 7),
    message: String(info?.commit?.message || '').split('\n')[0].slice(0, 200),
    date: String(info?.commit?.committer?.date || info?.commit?.author?.date || ''),
  };
}

/** 저장소 전체 파일 목록(tree) — 사이트 폴더 안의 blob 만 */
export async function fetchTree({ repo, branch, apiBase, fetchImpl, token, remotePrefix = REMOTE_PREFIX }) {
  const data = await getJson(
    `${apiBase}/repos/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    { fetchImpl, token },
  );
  const prefix = String(remotePrefix ?? '').replace(/^\/+|\/+$/g, '');
  const entries = Array.isArray(data?.tree) ? data.tree : [];
  const files = [];
  for (const entry of entries) {
    if (!entry || entry.type !== 'blob') continue;
    const p = String(entry.path || '');
    if (prefix && !p.startsWith(`${prefix}/`)) continue;
    const rel = sanitizeRel(prefix ? p.slice(prefix.length + 1) : p);
    if (!rel) continue;
    files.push({ rel, size: Number(entry.size) || 0, sha: String(entry.sha || '') });
  }
  return { files, truncated: !!data?.truncated };
}

/** 커밋 사이에 바뀐 파일 목록 — base 가 없거나 실패하면 null */
export async function fetchCompare({ repo, base, head, apiBase, fetchImpl, token }) {
  if (!base || !/^[0-9a-f]{7,40}$/i.test(base)) return null;
  try {
    const data = await getJson(
      `${apiBase}/repos/${repo}/compare/${encodeURIComponent(base)}...${encodeURIComponent(head)}`,
      { fetchImpl, token, timeoutMs: 45000 },
    );
    const files = Array.isArray(data?.files) ? data.files : [];
    return {
      files: files.map((f) => ({
        path: String(f?.filename || ''),
        previousPath: String(f?.previous_filename || ''),
        status: String(f?.status || 'modified'),
      })),
      truncated: files.length >= 300,
    };
  } catch {
    return null;
  }
}

/* ───────────── ZIP 읽기 (zlib 만 사용, 임시 폴더 없음) ─────────────
 * GitHub 저장소 ZIP 은 150MB 안팎이고 파일이 1만 8천 개다. 통째로 풀어 두면 느리고
 * PC 임시 폴더를 크게 쓴다. 그래서 ZIP 을 메모리에서 읽어 **필요한 파일만** 풀어 낸다.
 * (ZIP64 는 다루지 않는다 — 사이트 ZIP 은 4GB·6만5천 개 훨씬 아래다)
 */

/** ZIP 중앙 디렉터리를 읽어 파일 목록을 돌려준다 */
export function listZipEntries(buf) {
  let eocd = -1;
  const min = Math.max(0, buf.length - 66000);
  for (let i = buf.length - 22; i >= min; i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('ZIP 구조를 읽지 못했습니다 (EOCD 없음)');

  const count = buf.readUInt16LE(eocd + 10);
  let offset = buf.readUInt32LE(eocd + 16);
  if (count === 0xffff || offset === 0xffffffff) throw new Error('ZIP64 형식은 지원하지 않습니다');

  const entries = [];
  for (let i = 0; i < count; i += 1) {
    if (offset + 46 > buf.length || buf.readUInt32LE(offset) !== 0x02014b50) {
      throw new Error('ZIP 중앙 디렉터리가 손상되었습니다');
    }
    const method = buf.readUInt16LE(offset + 10);
    const compressedSize = buf.readUInt32LE(offset + 20);
    const size = buf.readUInt32LE(offset + 24);
    const nameLen = buf.readUInt16LE(offset + 28);
    const extraLen = buf.readUInt16LE(offset + 30);
    const commentLen = buf.readUInt16LE(offset + 32);
    const localOffset = buf.readUInt32LE(offset + 42);
    const name = buf.toString('utf8', offset + 46, offset + 46 + nameLen);
    offset += 46 + nameLen + extraLen + commentLen;
    const rel = name.replace(/\\/g, '/');
    if (rel.endsWith('/')) continue;
    const safe = path.posix.normalize(rel);
    if (safe.startsWith('..') || path.posix.isAbsolute(safe)) {
      throw new Error(`ZIP 안에 위험한 경로가 있습니다: ${name}`);
    }
    entries.push({ name: safe, method, compressedSize, size, localOffset });
  }
  return entries;
}

/** ZIP 항목 하나의 내용을 풀어 낸다 */
export function readZipEntry(buf, entry) {
  const { localOffset, method, compressedSize } = entry;
  if (localOffset + 30 > buf.length || buf.readUInt32LE(localOffset) !== 0x04034b50) {
    throw new Error('ZIP 로컬 헤더가 손상되었습니다');
  }
  const localNameLen = buf.readUInt16LE(localOffset + 26);
  const localExtraLen = buf.readUInt16LE(localOffset + 28);
  const dataStart = localOffset + 30 + localNameLen + localExtraLen;
  const raw = buf.subarray(dataStart, dataStart + compressedSize);
  if (method === 0) return Buffer.from(raw);
  if (method === 8) return zlib.inflateRawSync(raw);
  throw new Error(`지원하지 않는 압축 방식입니다 (method ${method})`);
}

/**
 * ZIP 하나에서 `match(rel)` 에 맞는 파일만 풀어 Map(rel → Buffer) 로 돌려준다.
 * rel 은 ZIP 안 경로에서 `stripPrefix/` 를 뗀 상대 경로다.
 */
export function readZipFiles(buf, { stripPrefix = '', match = () => true } = {}) {
  const prefix = stripPrefix ? `${stripPrefix.replace(/\/+$/, '')}/` : '';
  const out = new Map();
  for (const entry of listZipEntries(buf)) {
    if (prefix && !entry.name.startsWith(prefix)) continue;
    const rel = prefix ? entry.name.slice(prefix.length) : entry.name;
    if (!rel || !match(rel)) continue;
    out.set(rel, readZipEntry(buf, entry));
  }
  return out;
}

/** 호환용: ZIP 을 폴더에 전부 푼다 (작은 ZIP 을 확인할 때만) */
export async function extractZipBuiltin(zipPath, destDir) {
  const buf = await fsp.readFile(zipPath);
  for (const entry of listZipEntries(buf)) {
    const dest = path.join(destDir, ...entry.name.split('/'));
    await fsp.mkdir(path.dirname(dest), { recursive: true });
    await fsp.writeFile(dest, readZipEntry(buf, entry));
  }
}

/* ───────────── 상태 파일 ───────────── */

async function readState(statePath) {
  if (!statePath) return null;
  try {
    const data = JSON.parse(await fsp.readFile(statePath, 'utf8'));
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
}

async function writeState(statePath, data) {
  if (!statePath) return;
  try {
    await fsp.mkdir(path.dirname(statePath), { recursive: true });
    await fsp.writeFile(statePath, JSON.stringify(data, null, 2), 'utf8');
  } catch {
    /* 상태 기록은 최선 노력 */
  }
}

/* ───────────── 파일 쓰기 ───────────── */

const MAX_BACKUP_FILES = 2000;
const MAX_BACKUP_BYTES = 300 * 1024 * 1024;

function stamp(date) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}${p(date.getSeconds())}`;
}

async function readIfExists(full) {
  try {
    return await fsp.readFile(full);
  } catch {
    return null;
  }
}

async function writeFileSafe(full, buf) {
  await fsp.mkdir(path.dirname(full), { recursive: true });
  const tmp = `${full}.kanji-sync.tmp`;
  await fsp.writeFile(tmp, buf);
  try {
    await fsp.rename(tmp, full);
  } catch {
    // 윈도우에서 파일이 열려 있으면 rename 이 막힌다 → 직접 덮어쓰기
    await fsp.writeFile(full, buf);
    await fsp.unlink(tmp).catch(() => {});
  }
}

/* ───────────── 본체 ───────────── */

/**
 * GitHub 최신 `kanji_site` 를 PC 폴더에 맞춘다.
 * @returns {Promise<object>} 보고서 객체 (buildSyncMarkdown 로 md 가 된다)
 */
export async function syncKanjiSite(options = {}) {
  const started = Date.now();
  const {
    targetDir,
    repo = DEFAULT_REPO,
    branch = DEFAULT_BRANCH,
    includes: includesOption = null,
    paths = null,
    token = '',
    statePath = '',
    fetchImpl = fetch,
    log = () => {},
    force = false,
    archiveThreshold = ARCHIVE_THRESHOLD,
    apiBase = 'https://api.github.com',
    rawBase = 'https://raw.githubusercontent.com',
    archiveUrlTemplate = 'https://github.com/{repo}/archive/{ref}.zip',
    remotePrefix = REMOTE_PREFIX,
    now = () => new Date(),
    dryRun = false,
  } = options;

  const root = path.resolve(String(targetDir || ''));
  let rootStat = null;
  try {
    rootStat = await fsp.stat(root);
  } catch {
    rootStat = null;
  }
  if (!rootStat || !rootStat.isDirectory()) {
    throw new Error(`동기화할 PC 폴더가 없습니다: ${root} (폴더를 먼저 만들어 주세요 — 새로 만들지 않습니다)`);
  }

  const warnings = [];
  const base = { ok: true, target: root, repo, branch, warnings, startedAt: now().toISOString(), dryRun };

  // PC 폴더에 audio/ 가 이미 있으면 음성까지 함께 맞춘다 (없으면 118MB 를 새로 받지 않는다)
  const localAudio = existsSync(path.join(root, AUDIO_DIR));
  const includes = includesOption || resolveIncludes({ localAudio, paths });

  const head = await fetchHeadCommit({ repo, branch, apiBase, fetchImpl, token });
  const state = await readState(statePath);
  const previous = state?.commit ? String(state.commit) : null;

  log(`GitHub ${repo}@${branch} 최신 커밋 ${head.short}${head.message ? ` — ${head.message}` : ''}`);

  // ── 1) 이미 맞춰 둔 커밋이면 아무것도 받지 않는다 ──
  if (!force && previous && previous === head.sha && state?.target === root) {
    log(`이미 최신입니다 (${head.short}) — 내려받지 않았습니다`);
    return {
      ...base,
      ok: true,
      unchanged: true,
      method: 'none',
      head,
      previous,
      includes,
      localOnly: await listLocalOnly(root),
      written: [],
      unchangedCount: Number(state?.fileCount) || 0,
      removedUpstream: [],
      backupDir: null,
      durationMs: Date.now() - started,
    };
  }

  if (dryRun) {
    return {
      ...base,
      ok: true,
      unchanged: false,
      method: 'dry-run',
      head,
      previous,
      includes,
      localOnly: await listLocalOnly(root),
      written: [],
      unchangedCount: 0,
      removedUpstream: [],
      backupDir: null,
      durationMs: Date.now() - started,
    };
  }

  // ── 2) 원격 파일 목록 + 커밋 비교 ──
  const tree = await fetchTree({ repo, branch: head.sha, apiBase, fetchImpl, token, remotePrefix });
  if (tree.truncated) warnings.push('저장소 파일 목록이 잘렸습니다 — 일부 파일이 빠질 수 있습니다');
  const remote = tree.files.filter((f) => matchInclude(f.rel, includes) && !isLocalOnly(f.rel));

  const compare = previous && previous !== head.sha ? await fetchCompare({ repo, base: previous, head: head.sha, apiBase, fetchImpl, token }) : null;
  const touched = new Set();
  const removedUpstream = [];
  if (compare) {
    for (const f of compare.files) {
      const rel = sanitizeRel(f.path.replace(new RegExp(`^${remotePrefix}/`), ''));
      if (rel && matchInclude(rel, includes) && !isLocalOnly(rel)) {
        if (f.status === 'removed') removedUpstream.push(rel);
        else touched.add(rel);
      }
      const prevRel = f.previousPath ? sanitizeRel(f.previousPath.replace(new RegExp(`^${remotePrefix}/`), '')) : null;
      if (prevRel && prevRel !== rel && matchInclude(prevRel, includes) && !isLocalOnly(prevRel) && f.status === 'renamed') {
        removedUpstream.push(prevRel);
      }
    }
    if (compare.truncated) warnings.push('바뀐 파일이 300개를 넘어 비교 목록이 잘렸습니다 — 크기가 달라진 파일만 받습니다');
  }

  // ── 3) 받아야 할 파일 고르기 (크기 비교 + 바뀐 목록) ──
  const need = [];
  let unchangedCount = 0;
  const remoteByRel = new Map(remote.map((f) => [f.rel, f]));
  for (const file of remote) {
    const full = safeJoin(root, file.rel);
    let stat = null;
    try {
      stat = await fsp.stat(full);
    } catch {
      stat = null;
    }
    const missing = !stat || !stat.isFile();
    const sizeDiff = !!stat && stat.isFile() && stat.size !== file.size;
    if (missing || sizeDiff || touched.has(file.rel)) need.push({ ...file, reason: missing ? 'missing' : sizeDiff ? 'size' : 'touched' });
    else unchangedCount += 1;
  }

  for (const rel of touched) {
    if (!remoteByRel.has(rel)) {
      // 바뀌었다는데 원격 목록에 없다 → 지워진 파일
      if (!removedUpstream.includes(rel)) removedUpstream.push(rel);
    }
  }

  log(`맞출 파일 ${need.length}개 · 그대로 둘 파일 ${unchangedCount}개 · GitHub 에서 지워진 파일 ${removedUpstream.length}개`);

  // ── 4) 받아서 쓰기 — 많으면 ZIP 하나, 적으면 파일별 ──
  const written = [];
  const failed = [];
  let backupDir = null;
  const backupLimit = { files: 0, bytes: 0, stopped: false };
  const backupStamp = stamp(now());
  const backupRoot = path.join(root, '.kanji-sync-backup', backupStamp);
  let result = null;

  if (need.length > 0) {
    if (need.length > archiveThreshold) {
      log(`바뀐 파일이 많아 ZIP 하나로 받습니다 (${need.length}개)`);
      result = await applyFromArchive({
        repo, head, remotePrefix, need, root, fetchImpl, token, log,
        archiveUrl: archiveUrlTemplate.replace('{repo}', repo).replace('{ref}', head.sha),
      });
      if (result.error) {
        // ZIP 이 막히면(용량 부족·방화벽 등) 파일별로 받는 길이 남아 있다
        warnings.push(`${result.error} — 파일별로 다시 받습니다`);
        result = null;
      }
    }
    if (!result) {
      result = await applyPerFile({
        need, root, repo, head, remotePrefix, rawBase, fetchImpl, token, log,
      });
    }

    for (const item of result.written) {
      if (item.previous) {
        await backupOld(root, item.rel, item.previous, { backupRoot, backupLimit });
        if (backupLimit.files) backupDir = backupRoot;
      }
      await writeFileSafe(safeJoin(root, item.rel), item.bytes);
      written.push({ rel: item.rel, status: item.previous ? 'updated' : 'added', bytes: item.bytes.length });
      log(`${item.previous ? '갱신' : '추가'} ${item.rel} (${formatBytes(item.bytes.length)})`);
    }
    unchangedCount += result.same;
    for (const f of result.failed) failed.push(f);
  }

  if (backupLimit.stopped) warnings.push('덮어쓴 파일이 너무 많아 일부는 백업하지 않았습니다 (보고서의 파일 목록 참고)');

  // ── 5) 상태 저장 — 다 반영했을 때만 커밋을 올린다 (실패한 파일이 있으면 다음에 다시 시도) ──
  const complete = failed.length === 0;
  await writeState(statePath, complete
    ? {
      commit: head.sha,
      commitShort: head.short,
      commitMessage: head.message,
      repo,
      branch,
      target: root,
      includes,
      fileCount: remote.length,
      syncedAt: now().toISOString(),
      written: written.length,
    }
    : {
      ...(state || {}),
      commit: previous || null,
      repo,
      branch,
      target: root,
      includes,
      fileCount: remote.length,
      lastTryAt: now().toISOString(),
      lastError: (failed[0] && failed[0].error) || warnings[0] || '동기화를 마치지 못했습니다',
    });

  const report = {
    ...base,
    ok: complete,
    unchanged: written.length === 0 && complete,
    method: result && result.method ? result.method : 'none',
    head,
    previous,
    includes,
    localOnly: await listLocalOnly(root),
    written,
    failed,
    unchangedCount,
    removedUpstream: Array.from(new Set(removedUpstream)).sort(),
    backupDir,
    durationMs: Date.now() - started,
  };
  if (written.length) log(`동기화 완료 — ${written.length}개 파일 (${formatBytes(written.reduce((s, f) => s + f.bytes, 0))})`);
  return report;
}

/** 파일별로 받기 (동시 4개). 받은 내용이 PC 와 같으면 쓰지 않는다 */
async function applyPerFile({ need, root, repo, head, remotePrefix, rawBase, fetchImpl, token, log, concurrency = 4 }) {
  const written = [];
  const failed = [];
  let same = 0;
  const queue = [...need];
  const worker = async () => {
    for (;;) {
      const file = queue.shift();
      if (!file) return;
      try {
        const relPath = file.rel.split('/').map(encodeURIComponent).join('/');
        const urlPath = [head.sha, remotePrefix, relPath].filter(Boolean).join('/');
        const url = `${rawBase}/${repo}/${urlPath}`;
        const buf = await getBuffer(url, { fetchImpl, token });
        const full = safeJoin(root, file.rel);
        const prev = await readIfExists(full);
        if (prev && prev.equals(buf)) {
          same += 1;
          continue;
        }
        written.push({ rel: file.rel, bytes: buf, previous: prev });
      } catch (err) {
        failed.push({ rel: file.rel, error: String(err?.message || err).slice(0, 200) });
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length || 1) }, worker));
  if (need.length) log(`파일별로 ${written.length}개 받았습니다`);
  return { written, failed, same, method: 'file' };
}

/** 덮어쓰기 전 원본을 백업 폴더에 남긴다 (개수·용량 상한) */
async function backupOld(root, rel, buf, { backupRoot, backupLimit }) {
  if (!buf || !buf.length) return;
  if (backupLimit.stopped) return;
  if (backupLimit.files >= MAX_BACKUP_FILES || backupLimit.bytes + buf.length > MAX_BACKUP_BYTES) {
    backupLimit.stopped = true;
    return;
  }
  try {
    const dest = safeJoin(backupRoot, rel);
    await fsp.mkdir(path.dirname(dest), { recursive: true });
    await fsp.writeFile(dest, buf);
    backupLimit.files += 1;
    backupLimit.bytes += buf.length;
  } catch {
    /* 백업은 최선 노력 */
  }
}

/** ZIP 하나를 받아 필요한 파일만 골라 돌려준다 (쓰지는 않고 내용만 모은다)
 *  · 150MB ZIP 을 임시 폴더에 풀지 않고 메모리에서 필요한 항목만 풀어 쓴다.
 */
async function applyFromArchive({ repo, head, remotePrefix, need, root, fetchImpl, token, log, archiveUrl }) {
  try {
    log(`ZIP 내려받는 중… (${repo}@${head.short})`);
    const buf = await getBuffer(archiveUrl, { fetchImpl, token, timeoutMs: 600000 });
    if (buf.length < 22 || buf[0] !== 0x50 || buf[1] !== 0x4b) throw new Error('내려받은 파일이 ZIP 이 아닙니다');

    const wanted = new Set(need.map((f) => f.rel));
    const first = listZipEntries(buf)[0];
    if (!first) throw new Error('ZIP 안에 파일이 없습니다');
    // GitHub ZIP 은 `kirakiranihongo-<sha>/...` (예전 저장소는 `kanji-warrior-game-<sha>/kanji_site/...`) 모양이다.
    // 앞부분 폴더 이름은 실행마다 달라(sha) 하드코딩하지 않고, 첫 파일에서 뽑아 본다.
    const slash = first.name.indexOf('/');
    const rootDir = slash > 0 ? first.name.slice(0, slash) : '';
    const relPrefix = String(remotePrefix ?? '').replace(/^\/+|\/+$/g, '');
    const prefixes = [];
    if (rootDir) prefixes.push(relPrefix ? `${rootDir}/${relPrefix}` : rootDir);
    prefixes.push(relPrefix);
    let files = new Map();
    for (const stripPrefix of prefixes) {
      files = readZipFiles(buf, { stripPrefix, match: (rel) => wanted.has(rel) });
      if (files.size) break;
    }
    log(`ZIP 에서 필요한 파일 ${files.size}개를 찾았습니다`);

    const written = [];
    const failed = [];
    let same = 0;
    for (const file of need) {
      const data = files.get(file.rel);
      if (!data) {
        failed.push({ rel: file.rel, error: 'ZIP 안에 없음' });
        continue;
      }
      try {
        const existing = await readIfExists(safeJoin(root, file.rel));
        if (existing && existing.equals(data)) {
          same += 1;
          continue;
        }
        written.push({ rel: file.rel, bytes: data, previous: existing });
      } catch (err) {
        failed.push({ rel: file.rel, error: `ZIP 안에서 읽지 못함: ${String(err?.message || err).slice(0, 160)}` });
      }
    }
    return { written, failed, same, error: null, method: 'archive' };
  } catch (err) {
    return {
      written: [],
      failed: [],
      same: 0,
      error: `ZIP 방식 실패 — ${String(err?.message || err).slice(0, 200)}`,
    };
  }
}

/** PC 폴더에만 있는 최상위 항목 (보고서에 "건드리지 않았다"고 적기 위해) */
async function listLocalOnly(root) {
  try {
    const entries = await fsp.readdir(root, { withFileTypes: true });
    return entries
      .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .filter((name) => isLocalOnly(name))
      .sort();
  } catch {
    return [];
  }
}

/* ───────────── 보고서 ───────────── */

export function formatBytes(n) {
  const v = Number(n) || 0;
  if (v < 1024) return `${v}B`;
  if (v < 1024 * 1024) return `${(v / 1024).toFixed(1)}KB`;
  return `${(v / (1024 * 1024)).toFixed(1)}MB`;
}

function formatWhen(iso, now) {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  try {
    return d.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short' });
  } catch {
    return d.toISOString().slice(0, 16).replace('T', ' ');
  }
}

/** 동기화 결과를 사람이 읽는 마크다운으로 */
export function buildSyncMarkdown(report = {}) {
  const r = report;
  const head = r.head || {};
  const written = Array.isArray(r.written) ? r.written : [];
  const failed = Array.isArray(r.failed) ? r.failed : [];
  const removed = Array.isArray(r.removedUpstream) ? r.removedUpstream : [];
  const localOnly = Array.isArray(r.localOnly) ? r.localOnly : [];

  const headLine = r.method === 'none'
    ? '이미 GitHub 최신본과 같습니다 — 내려받은 파일이 없습니다.'
    : written.length
      ? `${written.length}개 파일을 최신본으로 맞췄습니다${r.unchangedCount ? ` (이미 같던 파일 ${r.unchangedCount.toLocaleString()}개)` : ''}.`
      : `바뀐 파일이 없습니다 (확인한 파일 ${(r.unchangedCount || 0).toLocaleString()}개).`;

  const lines = [];
  lines.push(`**결과**: ${headLine}`);
  lines.push('');
  lines.push(`- **대상 폴더**: \`${r.target || ''}\``);
  lines.push(`- **기준**: \`${head.short || ''}\`${head.message ? ` — ${head.message}` : ''}${head.date ? ` (${formatWhen(head.date)})` : ''}`);
  lines.push(`- **저장소**: \`${r.repo || ''}\` @ \`${r.branch || ''}\`${r.previous ? ` · 직전 동기화 \`${String(r.previous).slice(0, 7)}\`` : ' · 첫 동기화'}`);
  lines.push(`- **방식**: ${methodLabel(r.method)}`);
  lines.push(`- **걸린 시간**: ${((Number(r.durationMs) || 0) / 1000).toFixed(1)}초`);
  lines.push(`- **맞춘 범위**: ${(r.includes || []).map((x) => `\`${x}\``).join(' · ')}`);
  lines.push('');

  if (written.length) {
    lines.push('## 바뀐 파일');
    lines.push('');
    lines.push('| # | 파일 | 상태 | 크기 |');
    lines.push('| --- | --- | --- | --- |');
    written.slice(0, 60).forEach((f, i) => {
      lines.push(`| ${i + 1} | \`${f.rel}\` | ${f.status === 'added' ? '새로 받음' : '덮어씀'} | ${formatBytes(f.bytes)} |`);
    });
    if (written.length > 60) lines.push(`| … | 그 밖에 ${written.length - 60}개 | | |`);
    lines.push('');
  }

  if (failed.length) {
    lines.push('## 받지 못한 파일');
    lines.push('');
    for (const f of failed.slice(0, 30)) lines.push(`- \`${f.rel}\` — ${f.error}`);
    if (failed.length > 30) lines.push(`- 그 밖에 ${failed.length - 30}개`);
    lines.push('');
  }

  lines.push('## 지킨 것');
  lines.push('');
  lines.push(`- PC 에서만 쓰는 폴더는 건드리지 않았습니다${localOnly.length ? `: ${localOnly.map((d) => `\`${d}/\``).join(' · ')}` : ' (해당 폴더 없음)'}`);
  lines.push('- 사이트가 쓰는 파일만 덮어썼습니다 (`audit/` · `raw/` · `review/` · `img_cand/` 등은 제외)');
  lines.push(removed.length
    ? `- GitHub 에서 지워진 파일 ${removed.length}개는 PC 에서 지우지 않고 그대로 두었습니다: ${removed.slice(0, 10).map((f) => `\`${f}\``).join(' · ')}${removed.length > 10 ? ' …' : ''}`
    : '- GitHub 에서 지워진 파일이 없습니다');
  lines.push(r.backupDir
    ? `- 덮어쓰기 전 원본은 \`${r.backupDir}\` 에 남겨 두었습니다`
    : written.length
      ? '- 덮어쓴 파일이 모두 새 파일이라 백업할 원본이 없었습니다'
      : '- 덮어쓴 파일이 없습니다 (PC 폴더는 그대로)');
  if (r.dryRun) lines.push('- **dry-run** 이라 실제로는 아무 파일도 바꾸지 않았습니다');
  lines.push('');

  if (Array.isArray(r.warnings) && r.warnings.length) {
    lines.push('## 확인이 필요한 점');
    lines.push('');
    for (const w of r.warnings.slice(0, 10)) lines.push(`- ${w}`);
    lines.push('');
  }
  return lines.join('\n');
}

function methodLabel(method) {
  if (method === 'none') return '이미 최신 (내려받지 않음)';
  if (method === 'archive') return 'ZIP 하나로 받아 바뀐 파일만 반영';
  if (method === 'file') return '바뀐 파일만 받기 (증분)';
  if (method === 'dry-run') return 'dry-run (확인만)';
  return String(method || '—');
}

export default { syncKanjiSite, buildSyncMarkdown, normalizeSyncMode, resolveIncludes, pickSiteTargetDir };

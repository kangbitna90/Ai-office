/**
 * 토론 보고서 내보내기 — 저장소 루트 `reports/` 폴더용 MD + 단일 HTML
 *
 * 왜 필요한가:
 *   결과가 `bridge/sync/outbox/` 안에서 .json·.ping·.md 와 섞여 있으면 빛나님이 탐색기에서
 *   찾기 어렵고, .md 를 메모장으로 열면 표가 깨져 읽기 힘들다. 그래서 사람이 읽는 결과만
 *   `reports/{날짜}-{안전한제목}.md` · `.html` 로 따로 내보낸다.
 *   HTML 은 외부 CDN·폰트·스크립트 없이 한 파일로 끝나고, 더블클릭하면 브라우저에서 열린다.
 *
 * 이 파일은 순수 함수만 담는다(네트워크·파일 접근 없음) → 단위 테스트로 확인한다.
 * 실제 업로드·커밋은 server.mjs 의 publishTask 가 한다.
 */
import { isDebateMode } from './debate.mjs';

export const REPORT_DIR = 'reports';

/** 한국 시간(KST, UTC+9) 기준 날짜 — 파일 이름이 PC 시계 시간대에 흔들리지 않게 직접 계산한다 */
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DEFAULT_TITLE_MAX = 60;

export function kstDateStamp(ms = Date.now()) {
  const t = Number(ms);
  const d = new Date((Number.isFinite(t) && t > 0 ? t : Date.now()) + KST_OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * 파일 이름으로 안전한 제목 — 윈도우에서 금지된 문자(\\ / : * ? " < > |)와 이모지·기호를 걷어낸다.
 * 공백·구두점은 '-' 하나로 합치고, 윈도우 경로 길이를 고려해 글자 수를 자른다.
 */
export function safeFileTitle(title, max = DEFAULT_TITLE_MAX) {
  let s = String(title ?? '').normalize('NFC');
  s = s.replace(/<[^>]*>/g, ' ');
  s = s.replace(/[^\p{L}\p{N}]+/gu, '-');
  s = s.replace(/-{2,}/g, '-').replace(/^-+|-+$/g, '');
  if (!s) s = '토론';
  const chars = Array.from(s);
  if (chars.length > max) s = chars.slice(0, max).join('').replace(/-+$/g, '');
  return s || '토론';
}

/** `2026-12-03-빛나는-일본어-4대-업사이클링-…` (확장자 없음) */
export function reportFileBase({ title, finishedAt = Date.now(), dir = REPORT_DIR } = {}) {
  return `${dir}/${kstDateStamp(finishedAt)}-${safeFileTitle(title)}`;
}

/* ───────────── HTML로 옮기기 (작은 마크다운 변환기) ───────────── */

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** 한 줄 안의 **굵게** · `코드` · http 링크 */
function inline(text) {
  let s = escapeHtml(text);
  s = s.replace(/`([^`]+)`/g, (_m, code) => `<code>${code}</code>`);
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(
    /(^|[\s(])(https?:\/\/[^\s)<>]+)/g,
    (_m, pre, url) => `${pre}<a href="${url}" target="_blank" rel="noopener">${url}</a>`,
  );
  return s;
}

const LIST_RE = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const HEADING_RE = /^ {0,3}(#{1,6})\s+(.+?)\s*#*\s*$/;
const HR_RE = /^ {0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/;
const QUOTE_RE = /^ {0,3}>/;

function isTableSeparator(line) {
  if (!line || !line.includes('-') || !line.includes('|')) return false;
  return /^\s*\|?[\s:|-]+\|?\s*$/.test(line) && /-/.test(line);
}

function splitRow(line) {
  let s = String(line).trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|')) s = s.slice(0, -1);
  return s.split('|').map((cell) => cell.trim());
}

function renderTable(lines, start) {
  const header = splitRow(lines[start]);
  const aligns = splitRow(lines[start + 1]).map((cell) => {
    const left = cell.startsWith(':');
    const right = cell.endsWith(':');
    if (left && right) return 'center';
    if (right) return 'right';
    if (left) return 'left';
    return '';
  });
  const rows = [];
  let i = start + 2;
  while (i < lines.length && lines[i].trim().startsWith('|')) {
    rows.push(splitRow(lines[i]));
    i += 1;
  }
  const style = (idx) => (aligns[idx] ? ` style="text-align:${aligns[idx]}"` : '');
  const head = `<tr>${header.map((cell, idx) => `<th${style(idx)}>${inline(cell)}</th>`).join('')}</tr>`;
  const body = rows
    .map((row) => `<tr>${header.map((_h, idx) => `<td${style(idx)}>${inline(row[idx] ?? '')}</td>`).join('')}</tr>`)
    .join('\n');
  const html = `<div class="table-wrap"><table>\n<thead>${head}</thead>\n<tbody>\n${body}\n</tbody>\n</table></div>`;
  return { html, next: i };
}

/** 목록 한 덩어리 모으기 — 들여쓴 줄은 앞 항목에 이어 붙인다 */
function collectListItems(lines, start) {
  const items = [];
  let i = start;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      const nextLine = lines.slice(i + 1).find((l) => l.trim());
      if (nextLine === undefined) break;
      if (!LIST_RE.test(nextLine) && !/^\s{2,}\S/.test(nextLine)) break;
      i += 1;
      continue;
    }
    const m = LIST_RE.exec(line);
    if (m) {
      items.push({
        indent: m[1].replace(/\t/g, '  ').length,
        ordered: /\d/.test(m[2]),
        lines: [m[3]],
      });
      i += 1;
      continue;
    }
    if (/^\s{2,}\S/.test(line) && items.length) {
      items[items.length - 1].lines.push(line.trim());
      i += 1;
      continue;
    }
    break;
  }
  return { items, next: i };
}

function renderListFrom(items, start, indent) {
  const ordered = items[start].ordered;
  const tag = ordered ? 'ol' : 'ul';
  let out = `<${tag}>`;
  let i = start;
  while (i < items.length && items[i].indent === indent && items[i].ordered === ordered) {
    out += `<li>${items[i].lines.map(inline).join('<br>')}`;
    i += 1;
    while (i < items.length && items[i].indent > indent) {
      const nested = renderListFrom(items, i, items[i].indent);
      out += nested.html;
      i = nested.next;
    }
    out += '</li>';
  }
  out += `</${tag}>`;
  return { html: out, next: i };
}

function renderList(lines, start) {
  const { items, next } = collectListItems(lines, start);
  if (!items.length) return { html: '', next: start + 1 };
  let out = '';
  let i = 0;
  while (i < items.length) {
    const part = renderListFrom(items, i, items[i].indent);
    out += part.html;
    i = part.next;
  }
  return { html: out, next };
}

function startsBlock(lines, i) {
  const line = lines[i];
  return HEADING_RE.test(line) || HR_RE.test(line) || QUOTE_RE.test(line) || LIST_RE.test(line) || line.trim().startsWith('|');
}

/** 마크다운 → HTML 본문 (제목·표·목록·인용·굵게·코드·링크만 지원) */
export function mdToHtml(markdown) {
  const lines = String(markdown ?? '').replace(/\r\n?/g, '\n').replace(/\t/g, '  ').split('\n');
  const html = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].replace(/\s+$/, '');
    if (!line.trim()) {
      i += 1;
      continue;
    }
    if (HR_RE.test(line)) {
      html.push('<hr>');
      i += 1;
      continue;
    }
    const heading = HEADING_RE.exec(line);
    if (heading) {
      const level = heading[1].length;
      html.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      i += 1;
      continue;
    }
    if (line.trim().startsWith('|') && isTableSeparator(lines[i + 1] || '')) {
      const table = renderTable(lines, i);
      html.push(table.html);
      i = table.next;
      continue;
    }
    if (QUOTE_RE.test(line)) {
      const buf = [];
      while (i < lines.length && QUOTE_RE.test(lines[i])) {
        buf.push(lines[i].replace(/^ {0,3}> ?/, ''));
        i += 1;
      }
      html.push(`<blockquote>${buf.map((l) => inline(l.trim())).filter(Boolean).join('<br>')}</blockquote>`);
      continue;
    }
    if (LIST_RE.test(line)) {
      const list = renderList(lines, i);
      if (list.html) html.push(list.html);
      i = list.next;
      continue;
    }
    const buf = [];
    while (i < lines.length && lines[i].trim()) {
      if (buf.length && startsBlock(lines, i)) break;
      buf.push(lines[i].trim());
      i += 1;
    }
    if (buf.length) html.push(`<p>${buf.map(inline).join('<br>')}</p>`);
    else i += 1;
  }
  return html.join('\n');
}

/* ───────────── 문서 한 장 ───────────── */

const STYLE = `
:root{--ink:#1f2328;--muted:#5b6570;--line:#e4e8ee;--soft:#f6f8fa;--accent:#0f766e;--accent-soft:#e8f6f3;--warm:#b45309;--card:#fff}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:#f2f4f7;color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif;font-size:16.5px;line-height:1.75;word-break:keep-all;overflow-wrap:anywhere}
.doc{max-width:880px;margin:0 auto;padding:28px 18px 80px}
.hero{background:linear-gradient(150deg,#0f766e,#115e59 55%,#134e4a);color:#fff;border-radius:18px;padding:28px 26px;box-shadow:0 10px 28px rgba(15,118,110,.18)}
.kicker{margin:0 0 10px;font-size:13px;letter-spacing:.06em;color:#c8f2ea;font-weight:600}
.hero h1{margin:0;font-size:clamp(21px,4.6vw,30px);line-height:1.4;font-weight:700}
.hero .meta{margin:14px 0 0;font-size:13.5px;color:#d6f5ef;display:flex;flex-wrap:wrap;gap:6px 14px}
.hero .meta span{background:rgba(255,255,255,.14);border-radius:999px;padding:3px 11px}
article{background:var(--card);border-radius:18px;padding:26px 26px 30px;margin-top:18px;box-shadow:0 1px 2px rgba(16,24,40,.06),0 8px 24px rgba(16,24,40,.05)}
article>*:first-child{margin-top:0}
h1,h2,h3,h4{line-height:1.45;font-weight:700}
article h1{font-size:26px;margin:34px 0 14px;padding-bottom:10px;border-bottom:2px solid var(--line)}
article h2{font-size:22px;margin:40px 0 14px;padding-left:12px;border-left:5px solid var(--accent)}
article h3{font-size:18.5px;margin:28px 0 10px;color:#0f4c47}
article h4{font-size:16px;margin:20px 0 8px;color:var(--muted);letter-spacing:.01em}
p{margin:10px 0}
ul,ol{margin:10px 0;padding-left:22px}
li{margin:5px 0}
li>ul,li>ol{margin:6px 0}
strong{font-weight:700;color:#0b3f3a}
code{background:#eef2f6;border-radius:5px;padding:1.5px 6px;font-family:ui-monospace,SFMono-Regular,Consolas,"D2Coding",monospace;font-size:14.5px;color:#b3306f}
blockquote{margin:16px 0;padding:12px 16px;background:var(--soft);border-left:4px solid #cfd8e3;border-radius:0 10px 10px 0;color:var(--muted);font-size:15.5px}
hr{border:0;border-top:1px dashed #cfd8e3;margin:30px 0}
.table-wrap{overflow-x:auto;margin:16px 0;border-radius:12px;border:1px solid var(--line)}
table{border-collapse:collapse;width:100%;font-size:15px;min-width:520px;word-break:keep-all;overflow-wrap:normal}
th,td{padding:10px 13px;text-align:left;vertical-align:top;border-bottom:1px solid var(--line);border-right:1px solid var(--line);word-break:keep-all;overflow-wrap:normal}
th:last-child,td:last-child{border-right:0}
thead th{background:#f3f6f8;color:#243247;font-weight:700;white-space:nowrap}
tbody tr:last-child td{border-bottom:0}
tbody tr:nth-child(even){background:#fbfcfd}
a{color:#0b6f68;text-decoration:none;border-bottom:1px solid rgba(11,111,104,.35)}
a:hover{border-bottom-color:#0b6f68}
.doc-foot{max-width:880px;margin:22px auto 0;padding:0 6px;color:#7b858f;font-size:12.5px;text-align:center}
@media (max-width:640px){
  body{font-size:16px}
  .doc{padding:14px 10px 56px}
  .hero{padding:22px 18px;border-radius:14px}
  article{padding:18px 15px 24px;border-radius:14px}
  article h1{font-size:23px}
  article h2{font-size:20px}
  table{font-size:13.5px;min-width:520px}
  th,td{padding:8px 10px}
}
@media print{
  body{background:#fff}
  .doc{max-width:none;padding:0}
  .hero{box-shadow:none}
  article{box-shadow:none;border:1px solid var(--line)}
  a{color:inherit}
}
`.trim();

/**
 * 완성된 HTML 문서 한 장 (외부 링크·폰트·스크립트 없음)
 * body 는 제목 줄을 뺀 본문 마크다운이다(publishTask 의 deliverable.body 와 같은 모양).
 */
export function buildReportHtml({ title, body = '', finishedAt = Date.now(), kicker = '빛나님 AI 사무실 · 4자 토론 보고서' } = {}) {
  const cleanTitle = String(title || '4자 토론').trim();
  const date = kstDateStamp(finishedAt);
  return [
    '<!doctype html>',
    '<html lang="ko">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    `<title>${escapeHtml(cleanTitle)}</title>`,
    `<meta name="description" content="${escapeHtml(cleanTitle)} — ${date} 4자 토론 보고서">`,
    `<style>\n${STYLE}\n</style>`,
    '</head>',
    '<body>',
    '<main class="doc">',
    '<header class="hero">',
    `<p class="kicker">${escapeHtml(kicker)}</p>`,
    `<h1>${escapeHtml(cleanTitle)}</h1>`,
    `<p class="meta"><span>${date}</span><span>HTML 보고서</span></p>`,
    '</header>',
    '<article>',
    mdToHtml(String(body ?? '').trim()),
    '</article>',
    '</main>',
    `<p class="doc-foot">빛나님 AI 사무실이 자동으로 만든 보고서입니다 · ${date}</p>`,
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

/**
 * 저장소에 올릴 파일 두 개 — `reports/{날짜}-{제목}.md` · `.html`
 * files: [{ path, text }]  (server.mjs 가 outbox 결과와 함께 커밋한다)
 */
export function buildReportFiles({ title, body = '', finishedAt = Date.now(), dir = REPORT_DIR } = {}) {
  const cleanTitle = String(title || '4자 토론').trim();
  const cleanBody = String(body ?? '').trim();
  const base = reportFileBase({ title: cleanTitle, finishedAt, dir });
  const md = `# ${cleanTitle}\n\n${cleanBody}\n`;
  return [
    { path: `${base}.md`, text: md },
    { path: `${base}.html`, text: buildReportHtml({ title: cleanTitle, body: cleanBody, finishedAt }) },
  ];
}

/**
 * 작업 하나가 끝났을 때 `reports/` 로 내보낼 파일 — 안 내보낼 때는 빈 배열.
 * · `debate` 모드만 대상이다 (다른 모드 결과는 지금처럼 outbox 만 쓴다)
 * · 실패/취소된 작업과 dry-run 은 제외한다 (빛나님 PC 의 reports/ 가 시험 기록으로 더러워지지 않게)
 */
export function buildTaskReportFiles({
  mode,
  status,
  title,
  body = '',
  finishedAt = Date.now(),
  dry = false,
  dir = REPORT_DIR,
} = {}) {
  if (dry) return [];
  if (!isDebateMode(mode)) return [];
  if (String(status || '').trim().toLowerCase() !== 'done') return [];
  return buildReportFiles({ title, body, finishedAt, dir });
}

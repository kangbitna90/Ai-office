import test from 'node:test';
import assert from 'node:assert/strict';

import {
  REPORT_DIR,
  buildReportFiles,
  buildReportHtml,
  buildTaskReportFiles,
  escapeHtml,
  kstDateStamp,
  mdToHtml,
  reportFileBase,
  safeFileTitle,
} from './report-export.mjs';

const TITLE = '🗣️ 빛나는 일본어 4대 업사이클링 — 4자 토론 (유튜브·블로그·앱·사이트)';

test('날짜는 PC 시간대와 상관없이 한국 시간으로 찍는다', () => {
  assert.equal(kstDateStamp(Date.UTC(2026, 11, 3, 10, 20)), '2026-12-03');
  assert.equal(kstDateStamp(Date.UTC(2026, 11, 3, 14, 59)), '2026-12-03');
  assert.equal(kstDateStamp(Date.UTC(2026, 11, 3, 15, 1)), '2026-12-04'); // KST 자정 넘김
  assert.equal(kstDateStamp(Date.UTC(2026, 0, 1, 0, 0)), '2026-01-01');
  assert.match(kstDateStamp(), /^\d{4}-\d{2}-\d{2}$/);
  assert.match(kstDateStamp(NaN), /^\d{4}-\d{2}-\d{2}$/);
});

test('제목을 윈도우에서 안전한 파일 이름으로 바꾼다', () => {
  assert.equal(
    safeFileTitle(TITLE),
    '빛나는-일본어-4대-업사이클링-4자-토론-유튜브-블로그-앱-사이트',
  );
  assert.equal(safeFileTitle('a/b\\c:d*e?f"g|j'), 'a-b-c-d-e-f-g-j');
  assert.equal(safeFileTitle('<b>굵은</b> 제목'), '굵은-제목');
  assert.equal(safeFileTitle('   '), '토론');
  assert.equal(safeFileTitle('!!!'), '토론');
  assert.equal(safeFileTitle('---이름---'), '이름');
  // 길이 상한 — 끝의 '-' 는 남기지 않는다
  const long = safeFileTitle('가'.repeat(200));
  assert.equal(Array.from(long).length, 60);
  assert.equal(long.endsWith('-'), false);
  assert.equal(safeFileTitle('N1 한자 검수 완료'), 'N1-한자-검수-완료');
});

test('파일 기본 이름은 reports/날짜-제목', () => {
  const base = reportFileBase({ title: TITLE, finishedAt: Date.UTC(2026, 11, 3, 10, 20) });
  assert.equal(base, 'reports/2026-12-03-빛나는-일본어-4대-업사이클링-4자-토론-유튜브-블로그-앱-사이트');
  assert.equal(REPORT_DIR, 'reports');
  assert.ok(reportFileBase({ title: TITLE, dir: 'docs' }).startsWith('docs/'));
});

test('마크다운 제목·굵게·코드를 HTML 로 옮긴다', () => {
  const html = mdToHtml(['## 1. 결론', '- **도메인**은 `kirakiranihongo.com`', '- 둘째 줄'].join('\n'));
  assert.match(html, /<h2>1\. 결론<\/h2>/);
  assert.match(html, /<ul><li><strong>도메인<\/strong>은 <code>kirakiranihongo\.com<\/code><\/li><li>둘째 줄<\/li><\/ul>/);
});

test('표는 정렬·머리글을 살리고, 좁은 화면에서 가로로 넘긴다', () => {
  const html = mdToHtml(['| 순위 | 안건 |', '| :--- | ---: |', '| 1 | 유튜브 |', '| 2 | 사이트 |'].join('\n'));
  assert.match(html, /<div class="table-wrap"><table>/);
  assert.match(html, /<th style="text-align:left">순위<\/th><th style="text-align:right">안건<\/th>/);
  assert.match(html, /<td style="text-align:left">2<\/td><td style="text-align:right">사이트<\/td>/);
});

test('목록은 한 단계 들여쓰기까지 중첩해서 그린다', () => {
  const md = ['- 실행안 3개:', '  1. 첫째', '  2. 둘째', '- 다음 항목', '  → 이어지는 줄', '', '보통 문단'].join('\n');
  const html = mdToHtml(md);
  assert.match(html, /<li>실행안 3개:<ol><li>첫째<\/li><li>둘째<\/li><\/ol><\/li>/);
  assert.match(html, /<li>다음 항목<br>→ 이어지는 줄<\/li>/);
  assert.match(html, /<p>보통 문단<\/p>/);
});

test('인용·가로줄·낯선 문자를 안전하게 처리한다', () => {
  const html = mdToHtml(['> 2라운드 · 참여 제미나이', '', '---', '', '<script>alert(1)</script>'].join('\n'));
  assert.match(html, /<blockquote>2라운드 · 참여 제미나이<\/blockquote>/);
  assert.match(html, /<hr>/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script>/);
  assert.equal(escapeHtml('a & "b" <c>'), 'a &amp; &quot;b&quot; &lt;c&gt;');
});

test('HTML 한 장은 외부 CDN·폰트·스크립트 없이 스스로 완결된다', () => {
  const html = buildReportHtml({ title: TITLE, body: '## 결론\n- 표 확인', finishedAt: Date.UTC(2026, 11, 3, 10, 20) });
  assert.match(html, /^<!doctype html>/);
  assert.match(html, /<html lang="ko">/);
  assert.match(html, /<title>🗣️ 빛나는 일본어/);
  assert.match(html, /<style>/);
  assert.match(html, /<h2>결론<\/h2>/);
  assert.match(html, /2026-12-03/);
  assert.match(html, /viewport/);
  assert.doesNotMatch(html, /<script/i);
  assert.doesNotMatch(html, /<link[^>]+href="https?:/i);
  assert.doesNotMatch(html, /@import/i);
  // 본문에 들어온 외부 링크는 살아 있어야 한다(자료 출처)
  const withLink = buildReportHtml({ title: 't', body: '사이트 https://kirakiranihongo.com/ 확인' });
  assert.match(withLink, /<a href="https:\/\/kirakiranihongo\.com\/" target="_blank" rel="noopener">/);
});

test('보고서 파일 두 개(md·html)를 같은 이름으로 만든다', () => {
  const files = buildReportFiles({
    title: TITLE,
    body: '## 0. 한 줄 결론\n- 유튜브가 1순위',
    finishedAt: Date.UTC(2026, 11, 3, 10, 20),
  });
  assert.equal(files.length, 2);
  assert.equal(
    files[0].path,
    'reports/2026-12-03-빛나는-일본어-4대-업사이클링-4자-토론-유튜브-블로그-앱-사이트.md',
  );
  assert.equal(files[1].path, files[0].path.replace(/\.md$/, '.html'));
  assert.ok(files[0].text.startsWith(`# ${TITLE}\n\n## 0. 한 줄 결론`));
  assert.match(files[1].text, /<h2>0\. 한 줄 결론<\/h2>/);
  assert.match(files[1].text, /유튜브가 1순위/);
});

test('본문이 비어도 깨지지 않는다', () => {
  const files = buildReportFiles({ title: '', body: '', finishedAt: Date.UTC(2026, 11, 3, 10, 20) });
  assert.equal(files[0].path, 'reports/2026-12-03-4자-토론.md');
  assert.ok(files[1].text.includes('<article>'));
});

test('토론이 끝났을 때만 reports/ 로 내보낸다', () => {
  const base = {
    title: TITLE,
    body: '## 0. 한 줄 결론',
    finishedAt: Date.UTC(2026, 11, 3, 10, 20),
  };
  const done = buildTaskReportFiles({ ...base, mode: 'debate', status: 'done' });
  assert.equal(done.length, 2);
  assert.ok(done[0].path.startsWith('reports/2026-12-03-'));
  // 대소문자·공백은 신경 쓰지 않는다
  assert.equal(buildTaskReportFiles({ ...base, mode: ' DEBATE ', status: 'done' }).length, 2);
  // 다른 모드 · 실패 · dry-run 은 outbox 에만 남긴다
  assert.deepEqual(buildTaskReportFiles({ ...base, mode: 'kanji-crosscheck', status: 'done' }), []);
  assert.deepEqual(buildTaskReportFiles({ ...base, mode: null, status: 'done' }), []);
  assert.deepEqual(buildTaskReportFiles({ ...base, mode: 'debate', status: 'error' }), []);
  assert.deepEqual(buildTaskReportFiles({ ...base, mode: 'debate', status: 'done', dry: true }), []);
});

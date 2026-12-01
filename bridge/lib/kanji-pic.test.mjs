/**
 * 연상그림 교차검수 로직 단위 테스트 — 네트워크 없이 배치·프롬프트·응답·병합·보고서를 확인한다.
 *   npm test  →  node --test bridge/lib/kanji-pic.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PIC_BATCH_SIZE,
  PIC_MODE,
  PIC_LEVELS,
  buildPicBatches,
  buildPicReport,
  detectModeFromPrompt,
  detectTaskMode,
  mergePicFindings,
  normalizePicIssue,
  parsePicAnswer,
  parsePicMap,
  picBatchPrompt,
  picCell,
  picFileName,
  picImageLabel,
  toDataUrl,
} from './kanji-pic.mjs';

const item = (c, level, extra = {}) => ({
  c,
  level,
  strokes: 4,
  ko: '일',
  hun: '날 일',
  parts: [],
  pic_ko: '둥근 해의 모양을 본뜬 글자 → 해, 날',
  file: picFileName(c),
  ...extra,
});

/* ── mode 감지 ── */

test('mode 문자열로 연상그림 검수를 알아본다', () => {
  for (const raw of ['kanji-pic-crosscheck', 'kanji_pic', 'KANJI-PIC-CROSSCHECK', '연상그림', '연상그림 검수', 'pic_ko']) {
    assert.equal(detectTaskMode(raw), PIC_MODE, raw);
  }
});

test('기존 한자 검수 mode 는 그대로 둔다 (연상그림으로 새지 않는다)', () => {
  for (const raw of ['kanji-crosscheck', 'kanji_crosscheck', '빛나는 일본어', 'kanji_site']) {
    assert.equal(detectTaskMode(raw), 'kanji-crosscheck', raw);
  }
  assert.equal(detectTaskMode(''), null);
  assert.equal(detectTaskMode('kaimono'), null);
});

test('프롬프트에 연상그림·N5~N3 이 있으면 연상그림 검수로 본다', () => {
  assert.equal(detectModeFromPrompt('빛나는 일본어 N5~N3 연상그림을 교차검수해줘'), PIC_MODE);
  assert.equal(detectModeFromPrompt('그림 검수 좀 해줘'), PIC_MODE);
  assert.equal(detectModeFromPrompt('pic_ko 랑 img/4e00.webp 대조해줘'), PIC_MODE);
  // 기존 한자·예문 검수 지시는 건드리지 않는다
  assert.equal(
    detectModeFromPrompt('빛나는 일본어 N5~N1 한자 2,136자를 교차검수해줘. 표기·음독·훈독·예문까지.'),
    null,
  );
})

/* ── pics.js 파싱 ── */

test('pics.js(window.PIC) 를 객체로 읽는다', () => {
  const map = parsePicMap('window.PIC={"日": "둥근 해", "明":"해와 달"}');
  assert.deepEqual(map, { 日: '둥근 해', 明: '해와 달' });
});

test('pics.js 에 문자열이 아닌 값·빈 값은 버린다', () => {
  const map = parsePicMap('window.PIC={"日":"해","月":null,"火":"","水": 3}');
  assert.deepEqual(map, { 日: '해' });
});

test('pics.js 형식이 아니면 오류를 낸다', () => {
  assert.throws(() => parsePicMap('const x = 1'), /pics\.js/);
});

/* ── 배치 ── */

test('653자를 6자씩 묶으면 109배치, 급수 순서(N5→N4→N3)를 지킨다', () => {
  const items = [];
  // 653자를 N5 103 · N4 181 · N3 369 로 만든다 (순서는 일부러 뒤섞는다)
  const levels = [
    ...Array(103).fill(5),
    ...Array(181).fill(4),
    ...Array(369).fill(3),
  ].reverse();
  levels.forEach((lv, i) => items.push(item(String.fromCharCode(0x4e00 + (i % 800)), lv)));
  const batches = buildPicBatches(items);
  assert.equal(batches.length, 109);
  assert.equal(batches[0].index, 1);
  assert.equal(batches[0].count, 109);
  assert.equal(batches[0].items.length, 6);
  // 첫 배치는 전부 N5
  assert.deepEqual(batches[0].levels, [5]);
  // 마지막 배치는 남은 5자
  assert.equal(batches.at(-1).items.length, 5);
  // 전체 글자 수가 그대로인지
  const seen = batches.flatMap((b) => b.items).length;
  assert.equal(seen, 653);
  // N5 → N4 → N3 순서 (급수가 커지거나 같다: 5 → 4 → 3)
  const seq = batches.flatMap((b) => b.items.map((it) => it.level));
  for (let i = 1; i < seq.length; i += 1) assert.ok(seq[i - 1] >= seq[i], `순서가 어긋남: ${seq[i - 1]} → ${seq[i]}`);
  assert.deepEqual([...new Set(seq)], PIC_LEVELS);
});

test('한 배치가 6장보다 적어도 index/count 가 어긋나지 않는다', () => {
  const items = [item('日', 5), item('月', 5)];
  const batches = buildPicBatches(items);
  assert.equal(batches.length, 1);
  assert.equal(batches[0].count, 1);
  assert.equal(batches[0].index, 1);
});

/* ── 프롬프트 ── */

test('배치 프롬프트에 급수·해설·그림 파일·세 가지 유형이 들어간다', () => {
  const b = buildPicBatches([item('日', 5), item('明', 5, { pic_ko: '해와 달이 함께 비춤' })])[0];
  const p = picBatchPrompt('gemini', b, { total: 653 });
  assert.match(p, /제미나이/);
  assert.match(p, /N5/);
  assert.match(p, /1\/1번째 묶음/);
  assert.match(p, /653자/);
  assert.match(p, /img\/65e5\.webp/);
  assert.match(p, /해와 달이 함께 비춤/);
  assert.match(p, /fake_text/);
  assert.match(p, /missing_part/);
  assert.match(p, /mismatch/);
  assert.match(p, /JSON 하나만/);
  // 6장씩이라는 말이 실제 배치 크기와 함께 나온다
  assert.match(p, /6자씩/);
});

test('챗지피티 프롬프트는 이름만 다르고 형식은 같다', () => {
  const b = buildPicBatches([item('日', 5)])[0];
  const g = picBatchPrompt('gemini', b, { total: 1 });
  const p = picBatchPrompt('gpt', b, { total: 1 });
  assert.match(p, /챗지피티/);
  assert.equal(g.replace('제미나이', 'X'), p.replace('챗지피티', 'X'));
});

test('그림 라벨은 순서와 한자를 함께 적는다', () => {
  assert.equal(picImageLabel(item('日', 5), 1), '— 그림 1: 日 (img/65e5.webp)');
});

test('그림 파일 이름은 코드포인트 16진 소문자 + .webp (4자리 포함)', () => {
  assert.equal(picFileName('日'), '65e5.webp');
  assert.equal(picFileName('一'), '4e00.webp');
  assert.equal(picFileName('𠮟'), '20b9f.webp');
});

test('이미지 바이트를 data URL 로 만든다 (image/webp)', () => {
  const url = toDataUrl(Buffer.from([0x52, 0x49, 0x46, 0x46]));
  assert.equal(url, 'data:image/webp;base64,UklGRg==');
});

/* ── 응답 해석 ── */

test('코드펜스가 붙은 JSON 응답을 읽는다', () => {
  const raw = '```json\n{"checked":["日","明"],"issues":[{"c":"日","type":"fake_text","where":"오른쪽 위","problem":"가짜 한자가 그려짐","evidence":"해설에 글자 설명 없음","confidence":"high"}]}\n```';
  const out = parsePicAnswer(raw);
  assert.deepEqual(out.checked, ['日', '明']);
  assert.equal(out.issues.length, 1);
  assert.deepEqual(out.issues[0], {
    c: '日',
    type: 'fake_text',
    where: '오른쪽 위',
    problem: '가짜 한자가 그려짐',
    evidence: '해설에 글자 설명 없음',
    confidence: '높음',
  });
});

test('앞뒤에 말이 섞여도 첫 JSON 오브젝트를 찾는다', () => {
  const raw = '검수 결과입니다:\n{"checked":["月"],"issues":[]}\n이상입니다.';
  const out = parsePicAnswer(raw);
  assert.deepEqual(out.checked, ['月']);
  assert.equal(out.issues.length, 0);
});

test('issues 가 없으면 빈 목록으로 본다 (정상 그림)', () => {
  assert.deepEqual(parsePicAnswer('{"checked":["一"]}'), { issues: [], checked: ['一'] });
});

test('한국어 유형 표기도 세 가지로 정규화한다', () => {
  assert.equal(normalizePicIssue({ c: '日', type: '가짜 글자', problem: 'x' }).type, 'fake_text');
  assert.equal(normalizePicIssue({ c: '日', type: '요소 누락', problem: 'x' }).type, 'missing_part');
  assert.equal(normalizePicIssue({ c: '日', type: '다른 사물', problem: 'x' }).type, 'mismatch');
});

test('한자·유형·사유가 빠진 지적은 버린다', () => {
  assert.equal(normalizePicIssue({ type: 'mismatch', problem: 'x' }), null);
  assert.equal(normalizePicIssue({ c: '日', problem: 'x' }), null);
  assert.equal(normalizePicIssue({ c: '日', type: 'mismatch' }), null);
  assert.equal(normalizePicIssue(null), null);
});

test('JSON 이 아닌 응답은 오류로 알린다', () => {
  assert.throws(() => parsePicAnswer('그림이 모두 좋습니다'), /JSON/);
});

test('problems·findings 키로 와도 받아 준다', () => {
  const out = parsePicAnswer('{"checked":[],"findings":[{"c":"火","type":"missing_part","problem":"불꽃이 없음"}]}');
  assert.equal(out.issues.length, 1);
  assert.equal(out.issues[0].type, 'missing_part');
});

/* ── 병합 ── */

test('두 모델이 같은 한자·같은 유형을 지적하면 합의, 다르면 각자 단독', () => {
  const state = {
    gemini: {
      issues: [
        { c: '日', type: 'fake_text', level: 5, problem: '가짜 글자', confidence: '높음' },
        { c: '明', type: 'missing_part', level: 5, problem: '달이 없음' },
      ],
    },
    gpt: {
      issues: [
        { c: '日', type: 'fake_text', level: 5, problem: '깨진 문자', confidence: '중간' },
        { c: '火', type: 'mismatch', level: 5, problem: '엉뚱한 사물' },
      ],
    },
  };
  const merged = mergePicFindings(state);
  assert.equal(merged.agreed.length, 1);
  assert.equal(merged.agreed[0].c, '日');
  assert.equal(merged.agreed[0].items.gemini[0].problem, '가짜 글자');
  assert.equal(merged.agreed[0].items.gpt[0].problem, '깨진 문자');
  assert.equal(merged.agreed[0].file, '65e5.webp');
  assert.deepEqual(merged.geminiOnly.map((r) => r.c), ['明']);
  assert.deepEqual(merged.gptOnly.map((r) => r.c), ['火']);
});

test('같은 한자라도 유형이 다르면 합의로 묶지 않는다', () => {
  const merged = mergePicFindings({
    gemini: { issues: [{ c: '日', type: 'fake_text', problem: 'a' }] },
    gpt: { issues: [{ c: '日', type: 'missing_part', problem: 'b' }] },
  });
  assert.equal(merged.agreed.length, 0);
  assert.equal(merged.geminiOnly.length + merged.gptOnly.length, 2);
});

test('한 모델만 돌았으면 전부 단독으로 남는다', () => {
  const merged = mergePicFindings({ gemini: { issues: [{ c: '日', type: 'fake_text', problem: 'a' }] }, gpt: null });
  assert.equal(merged.agreed.length, 0);
  assert.equal(merged.geminiOnly.length, 1);
  assert.equal(merged.gptOnly.length, 0);
});

test('합의 목록은 급수(N5→N3) 순서로 정렬한다', () => {
  const merged = mergePicFindings({
    gemini: { issues: [{ c: '語', type: 'mismatch', level: 3, problem: 'a' }, { c: '日', type: 'mismatch', level: 5, problem: 'b' }] },
    gpt: { issues: [{ c: '語', type: 'mismatch', level: 3, problem: 'c' }, { c: '日', type: 'mismatch', level: 5, problem: 'd' }] },
  });
  assert.deepEqual(merged.agreed.map((r) => r.c), ['日', '語']);
});

/* ── 보고서 ── */

test('보고서: 합의 표가 상단, 단독 표·실행 통계가 하단에 온다', () => {
  const selected = [item('日', 5), item('明', 5), item('語', 3, { pic_ko: '말씀' }), item('火', 5)];
  const batches = buildPicBatches(selected.slice(0, 1));
  const state = {
    gemini: {
      batches: 109,
      okBatches: 107,
      failedBatches: 2,
      issues: [
        { c: '日', type: 'fake_text', level: 5, problem: '가짜 글자', evidence: '해설과 무관' },
        { c: '明', type: 'missing_part', level: 5, problem: '달이 없음' },
      ],
      errors: ['Gemini API 429'],
    },
    gpt: {
      batches: 109,
      okBatches: 109,
      failedBatches: 0,
      issues: [{ c: '日', type: 'fake_text', level: 5, problem: '깨진 문자' }, { c: '火', type: 'mismatch', level: 5, problem: '엉뚱함' }],
      errors: [],
    },
  };
  const merged = mergePicFindings(state);
  const body = buildPicReport({
    selected,
    batches: Array.from({ length: 109 }, (_, i) => ({ index: i + 1, count: 109, items: [] })),
    state,
    usable: ['gemini', 'gpt'],
    unavailable: [],
    merged,
    elapsedMs: 9 * 60000 + 20000,
    startedAt: Date.UTC(2026, 11, 1, 7, 0),
    batchesOk: 109,
    batchesFailed: 2,
    source: { index: 'local:index.js', pics: 'local:pics.js', img: 'local:img' },
  });
  const agreedAt = body.indexOf('## 두 모델이 함께 지적한 문제 (합의)');
  const singleAt = body.indexOf('## 한 모델만 지적한 항목');
  const statsAt = body.indexOf('## 실행 통계');
  assert.ok(agreedAt > 0 && singleAt > 0 && statsAt > 0);
  assert.ok(agreedAt < singleAt, '합의가 단독보다 위에 와야 한다');
  assert.ok(singleAt < statsAt, '단독 표 아래에 실행 통계가 와야 한다');
  // 합의 행: 한자 · 급수 · 유형 · 양쪽 사유 · 이미지
  assert.match(body, /\| 1 \| 日 \| N5 \| 가짜 글자 \| .*가짜 글자.*\|.*깨진 문자.*\| `img\/65e5\.webp` \|/);
  assert.match(body, /N5 3자/);
  assert.match(body, /N3 1자/);
  // 공개 우체통에 절대 경로를 싣지 않는다
  assert.match(body, /한자 목록 로컬 kanji_site · 해설 로컬 kanji_site · 그림 로컬 kanji_site/);
  assert.doesNotMatch(body, /local:\/workspace/);
  assert.match(body, /109개 \(그림 6장씩\)/);
  assert.match(body, /약 9\.3분/);
  assert.match(body, /성공 109 · 실패 2/);
  assert.match(body, /제미나이 \| 107\/109 \| 2 \| 2건/);
  assert.match(body, /챗지피티 \| 109\/109 \| 0 \| 2건/);
  assert.match(body, /실패 배치 2개/);
});

test('보고서: 지적이 없으면 없다고 적는다', () => {
  const body = buildPicReport({
    selected: [item('日', 5)],
    batches: [{ index: 1, count: 1, items: [] }],
    state: { gemini: { batches: 1, okBatches: 1, failedBatches: 0, issues: [] }, gpt: { batches: 1, okBatches: 1, failedBatches: 0, issues: [] } },
    usable: ['gemini', 'gpt'],
    merged: { agreed: [], geminiOnly: [], gptOnly: [], all: [] },
    elapsedMs: 65000,
    batchesOk: 1,
    batchesFailed: 0,
  });
  assert.match(body, /두 모델이 함께 지적한 문제 \(합의\)\n\n없습니다/);
  assert.match(body, /한 모델만 지적한 항목 \(확인 필요\)\n\n없습니다/);
  assert.match(body, /없습니다\. 대상 1자를 두 모델 모두 끝까지 봤습니다/);
});

test('보고서: 미참여 모델은 경고와 사유를 남긴다', () => {
  const body = buildPicReport({
    selected: [item('日', 5)],
    batches: [{ index: 1, count: 1, items: [] }],
    state: { gpt: { batches: 1, okBatches: 1, failedBatches: 0, issues: [] } },
    usable: ['gpt'],
    unavailable: ['gemini'],
    modelErrors: { gemini: 'GEMINI_API_KEY 없음' },
    merged: { agreed: [], geminiOnly: [], gptOnly: [], all: [] },
    elapsedMs: 1000,
  });
  assert.match(body, /제미나이가 이번 검수에 참여하지 못했습니다/);
  assert.match(body, /제미나이: GEMINI_API_KEY 없음/);
  assert.match(body, /제미나이 \| - \| - \| - \| 미참여/);
});

test('보고서: 일부 배치가 실패해도 완료된 결과는 남고, 못 본 글자를 밝힌다', () => {
  const body = buildPicReport({
    selected: [item('日', 5), item('月', 5), item('火', 5)],
    batches: [{ index: 1, count: 1, items: [] }],
    state: {
      gemini: { batches: 2, okBatches: 1, failedBatches: 1, issues: [], unansweredChars: 3, errors: ['Gemini API 429'] },
      gpt: { batches: 2, okBatches: 2, failedBatches: 0, issues: [{ c: '日', type: 'mismatch', level: 5, problem: 'x' }] },
    },
    usable: ['gemini', 'gpt'],
    merged: { agreed: [], geminiOnly: [], gptOnly: [{ c: '日', type: 'mismatch', level: 5, file: '65e5.webp', items: { gpt: [{}] } }], all: [] },
    elapsedMs: 1000,
    batchesOk: 1,
    batchesFailed: 1,
  });
  assert.match(body, /제미나이 \| 1\/2 \| 1 \| 0건 \| 미응답 3자/);
  assert.match(body, /응답을 받지 못한 한자: 제미나이 3자 · 챗지피티 0자/);
  assert.match(body, /제미나이: 실패 배치 1개 · 응답을 받지 못한 한자 3자/);
  assert.match(body, /마지막 오류: Gemini API 429/);
});

test('표 안의 | 와 줄바꿈을 망가뜨리지 않는다', () => {
  assert.equal(picCell('a|b\nc'), 'a\\|b c');
});

test('보고서: 429 로 중단한 모델은 남은 배치를 밝힌다', () => {
  const body = buildPicReport({
    selected: [item('日', 5)],
    batches: Array.from({ length: 109 }, (_, i) => ({ index: i + 1, count: 109, items: [] })),
    state: {
      gemini: { batches: 12, okBatches: 9, failedBatches: 3, issues: [], stopped: '429 RESOURCE_EXHAUSTED' },
      gpt: { batches: 109, okBatches: 109, failedBatches: 0, issues: [] },
    },
    usable: ['gemini', 'gpt'],
    merged: { agreed: [], geminiOnly: [], gptOnly: [], all: [] },
    elapsedMs: 1000,
  });
  assert.match(body, /제미나이 \| 9\/12 \| 3 \| 0건 \| 중단: 429 RESOURCE_EXHAUSTED · 남은 배치 97개 미실행/);
  assert.match(body, /중단: 429 RESOURCE_EXHAUSTED · 남은 배치 97개 미실행 — 완료된 배치 결과는/);
});

/**
 * 「빛나는 일본어」 연상그림(img/{hex}.webp) + 해설(pic_ko) 교차검수 — 순수 로직만 모아 둔다.
 *
 * 배경 (2026-12-01):
 *   그림 생성기가 지시대로 그리지 않아 ① 그림 안에 가짜 글자·깨진 문자를 그려 넣은 경우,
 *   ② 해설(pic_ko)에 나온 핵심 조각이 그림에서 빠진 경우, ③ 엉뚱한 사물이 그려져 연상이 안 되는
 *   경우가 섞여 들어왔다. N5~N3 653자부터 제미나이·챗지피티 두 모델의 눈(Vision)으로 교차검수한다.
 *
 * 여기서는 네트워크·파일을 만지지 않는다 — 배치 나누기, 프롬프트 만들기, 응답 해석, 병합, 보고서만.
 * 실제 호출(이미지 base64 읽기·REST 호출·429 되돌이)은 bridge/server.mjs 가 맡는다.
 */

/** 이 검수의 mode 값 — 사무실 프리셋(🎨 연상그림 검수)과 우체통 지시가 같은 값을 쓴다 */
export const PIC_MODE = 'kanji-pic-crosscheck';
/** 기존 한자·예문 교차검수 mode */
export const KANJI_MODE = 'kanji-crosscheck';

/** 연상그림 검수 대상 급수 (N5 → N4 → N3) */
export const PIC_LEVELS = [5, 4, 3];
/** 1배치에 함께 보내는 그림 수 — 653자면 109배치 */
export const PIC_BATCH_SIZE = 6;

/** 급수 표기 */
export const PIC_LEVEL_LABEL = { 1: 'N1', 2: 'N2', 3: 'N3', 4: 'N4', 5: 'N5' };

/** 문제 유형 — 모델이 돌려준 문자열을 이 셋으로만 정규화한다 */
export const PIC_TYPES = ['fake_text', 'missing_part', 'mismatch'];

export const PIC_TYPE_LABEL = {
  fake_text: '가짜 글자',
  missing_part: '해설 요소 누락',
  mismatch: '그림·해설 불일치',
};

/**
 * 지시문 또는 mode 문자열에서 작업 종류를 정한다.
 *
 *  · mode 문자열은 그대로 받는다 (`kanji-pic-crosscheck`, `kanji_pic`, `연상그림` 등)
 *  · 프롬프트에 '연상그림'·'그림 검수'·'pic_ko'·'img/' 같은 말이 있으면 연상그림 검수로 본다
 *  · 그 밖에 '빛나는 일본어' 교차검수면 기존 한자 검수
 *
 * 연상그림 쪽을 먼저 본다 — 연상그림 지시에는 '빛나는 일본어'와 '교차검수'도 함께 들어 있기 때문이다.
 */
export function detectTaskMode(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  const key = s.toLowerCase();
  if (
    /kanji[-_ ]?pic|pic[-_ ]?cross[-_ ]?check|연상\s*그림|그림\s*검수|pics?\.js|pic_ko|img\//i.test(key) ||
    /kanji[-_ ]?pic[-_ ]?cross[-_ ]?check/.test(key)
  ) {
    return PIC_MODE;
  }
  if (/kanji[-_ ]?cross[-_ ]?check|build[-_ ]?kanji|빛나는\s*일본어|kanji_site/i.test(key)) return KANJI_MODE;
  return null;
}

/** 지시문 본문에서만 연상그림 검수를 알아본다 (mode 값이 비었을 때 서버가 부른다) */
export function detectModeFromPrompt(text) {
  const s = String(text ?? '');
  if (!s) return null;
  if (/연상\s*그림|그림\s*검수|그림\s*교차\s*검수|pic_ko|img\/[0-9a-f]{4}\.webp/i.test(s)) return PIC_MODE;
  return null;
}

/**
 * pics.js (window.PIC={...}) 를 객체로 읽는다. JSON 이므로 앞의 `window.PIC=` 만 떼면 된다.
 * 값이 문자열이 아닌 항목은 버린다.
 */
export function parsePicMap(text) {
  const src = String(text ?? '');
  const at = src.indexOf('{');
  if (at < 0) throw new Error('pics.js 형식이 다릅니다 (window.PIC 객체 없음)');
  const end = src.lastIndexOf('}');
  if (end <= at) throw new Error('pics.js 에서 객체 끝을 찾지 못했습니다');
  const raw = JSON.parse(src.slice(at, end + 1));
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('pics.js 의 PIC 가 객체가 아닙니다');
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    const ch = String(k).trim();
    if (!ch) continue;
    const desc = typeof v === 'string' ? v.trim() : '';
    if (desc) out[ch] = desc;
  }
  return out;
}

/** 그림 파일 이름 — 앱과 같은 코드포인트 16진 소문자 */
export function picFileName(ch) {
  const cp = String(ch ?? '').codePointAt(0);
  if (!Number.isFinite(cp)) return '';
  return `${cp.toString(16)}.webp`;
}

/** 이미지 바이트를 data URL 로 — OpenAI·Gemini 양쪽에 그대로 넣을 수 있는 형태 */
export function toDataUrl(buf, mime = 'image/webp') {
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf || '');
  return `data:${mime};base64,${b.toString('base64')}`;
}

/**
 * 급수 순서(N5→N4→N3)대로 6자씩 묶는다. 급수 경계를 넘어가도 그대로 이어 붙인다
 * (653자를 6자씩 → 109배치. 급수마다 끊으면 111배치가 된다).
 */
export function buildPicBatches(items, size = PIC_BATCH_SIZE) {
  const n = Math.max(1, Number(size) || PIC_BATCH_SIZE);
  const ordered = [];
  for (const level of PIC_LEVELS) {
    for (const it of items) if (Number(it.level) === level) ordered.push(it);
  }
  for (const it of items) if (!PIC_LEVELS.includes(Number(it.level))) ordered.push(it);
  const count = Math.max(1, Math.ceil(ordered.length / n));
  const batches = [];
  for (let i = 0; i < ordered.length; i += n) {
    const slice = ordered.slice(i, i + n);
    batches.push({
      index: i / n + 1,
      count,
      items: slice,
      levels: [...new Set(slice.map((it) => Number(it.level)))].sort((a, b) => b - a),
    });
  }
  return batches;
}

/** 한 한자의 검수 재료 — 그림 프롬프트에 그대로 들어간다 */
export function picItemText(item, idx) {
  const level = PIC_LEVEL_LABEL[Number(item.level)] || '기타';
  const lines = [`### ${idx}) ${item.c} — ${level}${item.strokes ? ` · ${item.strokes}획` : ''}`];
  const mean = [item.ko, item.hun].filter(Boolean).join(' · ');
  lines.push(`뜻: ${mean || '(없음)'}`);
  lines.push(`부품: ${item.parts && item.parts.length ? item.parts.join(' + ') : '(없음)'}`);
  lines.push(`연상 해설(pic_ko): ${item.pic_ko || '(해설 없음)'}`);
  lines.push(`그림 파일: img/${item.file}`);
  return lines.join('\n');
}

const PIC_RULES = `검수 기준 — 아래 세 가지 중 문제가 있을 때만 보고한다.
1) fake_text — 그림 안에 글자가 그려졌다. 가짜 한자·깨진 문자·가나·알파벳·숫자·기호가 그림의 일부로 박혀 있으면 해당한다. 해설이 '글자 모양'을 말해도, 그림에 실제 글자를 그려 넣은 것은 문제다.
2) missing_part — 해설(pic_ko)이 말한 핵심 조각·사물·동작이 그림에 없다. 부품 목록에 있는 조각이 그림에서 확인되지 않아도 해당한다.
3) mismatch — 해설과 다른 사물·장면이 그려져 연상이 되지 않는다.

정상인 그림은 아무것도 쓰지 않는다. 화풍·색감·화질·구도·여백 같은 취향은 쓰지 않는다. 확실하지 않으면 넣지 않는다.
데이터에 없는 한자를 새로 만들지 않는다. 이번에 본 한자는 checked 에 빠짐없이 적는다.

출력은 아래 JSON 하나만. 코드펜스·설명·인사말 금지.
{"checked":["日"],"issues":[{"c":"日","type":"fake_text|missing_part|mismatch","where":"그림의 어느 부분","problem":"무엇이 문제인지 한 문장","evidence":"해설의 어느 구절과 어긋나는지","confidence":"high|mid|low"}]}
문제가 없으면 "issues":[] 만 출력한다.`;

/** 한 배치 프롬프트 (텍스트 부분). 그림은 이 텍스트 뒤에 1번부터 차례로 붙는다. */
export function picBatchPrompt(stage, batch, meta = {}) {
  const who = stage === 'gemini' ? '제미나이' : '챗지피티';
  const total = Number(meta.total) || batch.items.length;
  const count = Number(batch.count) || 1;
  const index = Number(batch.index) || 1;
  const levels = (batch.levels || []).map((l) => PIC_LEVEL_LABEL[l] || '기타').join('·');
  return `너는 일본어 학습 앱 '빛나는 일본어 · キラキラ日本語'의 연상그림 검수 담당 ${who}다.
아래는 앱이 실제로 보여 주는 ${levels || 'N5~N3'} 한자 ${batch.items.length}자와, 그 한자에 붙은 연상 해설(pic_ko), 그리고 그 해설로 그린 그림 파일이다.
(이번 검수 전체 ${total}자 중 ${index}/${count}번째 묶음 · 한 묶음에 ${PIC_BATCH_SIZE}자씩)

그림은 이 텍스트 바로 뒤에 ${batch.items.length}장이 1번부터 차례로 붙는다. 위 목록의 번호와 그림 번호가 같다.

${PIC_RULES}

--- 검수 대상 ---
${batch.items.map((it, i) => picItemText(it, i + 1)).join('\n\n')}
--- 대상 끝 ---

이제 위 ${batch.items.length}자 전부를 보고 JSON 만 출력해라.`;
}

/** 모델이 붙이는 그림 라벨 — 이미지 바로 앞 텍스트로 순서를 고정한다 */
export function picImageLabel(item, idx) {
  return `— 그림 ${idx}: ${item.c} (img/${item.file})`;
}

function normalizePicType(value) {
  const s = String(value ?? '').toLowerCase();
  if (/fake|가짜|글자|깨진|broken|text|letter|char|glyph|symbol|문자/.test(s)) return 'fake_text';
  if (/missing|누락|빠|없|absent|omit/.test(s)) return 'missing_part';
  if (/mismatch|불일치|다른|엉뚱|어긋|wrong|unrelated|inconsistent|other/.test(s)) return 'mismatch';
  return '';
}

function normalizeConfidence(value) {
  const s = String(value ?? '').toLowerCase();
  if (/high|높|확실/.test(s)) return '높음';
  if (/low|낮|불확/.test(s)) return '낮음';
  return '중간';
}

const PIC_CHAR_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;

/** 모델 응답의 issues 한 건 → 내부 형식. 한자가 없거나 유형을 못 읽으면 버린다. */
export function normalizePicIssue(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const charRaw = String(raw.c ?? raw.char ?? raw.kanji ?? raw.character ?? '').trim();
  const c = [...charRaw].find((ch) => PIC_CHAR_RE.test(ch)) || '';
  const type = normalizePicType(raw.type ?? raw.category ?? raw.issue ?? raw.kind);
  const problem = String(raw.problem ?? raw.issue ?? raw.reason ?? raw.note ?? raw.description ?? '').trim();
  if (!c || !type || !problem) return null;
  return {
    c,
    type,
    where: String(raw.where ?? raw.location ?? raw.area ?? raw.position ?? '').slice(0, 60),
    problem: problem.slice(0, 300),
    evidence: String(raw.evidence ?? raw.evidence_from_pic ?? raw.basis ?? '').slice(0, 300),
    confidence: normalizeConfidence(raw.confidence ?? raw.certainty),
  };
}

/** 문자열 안의 { } 짝을 지켜가며 첫 JSON 오브젝트를 잘라낸다 (모델이 앞뒤에 말을 붙였을 때) */
function extractJsonObject(text, from) {
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = from; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return text.slice(from, i + 1);
    }
  }
  return null;
}

/**
 * 코드펜스·군더더기가 섞인 응답에서 JSON 만 뽑는다.
 * `issues` 가 없고 `problems`·`findings` 로 와도 받아 준다.
 */
export function parsePicAnswer(text) {
  const raw = String(text ?? '');
  const cleaned = raw
    .replace(/^\s*```[a-zA-Z]*\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const tryParse = (src) => {
    const at = src.indexOf('{');
    if (at < 0) return null;
    const json = extractJsonObject(src, at);
    if (!json) return null;
    try {
      return JSON.parse(json);
    } catch {
      return null;
    }
  };
  const obj = tryParse(cleaned) || tryParse(raw);
  if (!obj) throw new Error(`JSON 응답을 해석하지 못했습니다 — ${raw.replace(/\s+/g, ' ').slice(0, 120)}`);
  const list = Array.isArray(obj.issues)
    ? obj.issues
    : Array.isArray(obj.problems)
      ? obj.problems
      : Array.isArray(obj.findings)
        ? obj.findings
        : [];
  const issues = list.map(normalizePicIssue).filter(Boolean).slice(0, 200);
  const checked = (Array.isArray(obj.checked) ? obj.checked : [])
    .map((c) => String(c ?? '').trim())
    .map((c) => [...c].find((ch) => PIC_CHAR_RE.test(ch)) || '')
    .filter(Boolean)
    .slice(0, 60);
  return { issues, checked };
}

/**
 * 두 모델의 지적을 (한자 + 유형) 으로 묶는다.
 *   agreed : 두 모델이 같은 한자의 같은 유형을 함께 지적 (오류로 봐도 되는 것)
 *   geminiOnly / gptOnly : 한쪽만 지적 (확인 필요)
 */
export function mergePicFindings(state) {
  const byKey = new Map();
  const order = [];
  for (const model of ['gemini', 'gpt']) {
    const st = state?.[model];
    if (!st) continue;
    for (const f of st.issues || []) {
      const key = `${f.c}|${f.type}`;
      if (!byKey.has(key)) {
        byKey.set(key, {
          c: f.c,
          type: f.type,
          level: Number(f.level) || null,
          file: f.file || picFileName(f.c),
          pic_ko: f.pic_ko || '',
          items: {},
        });
        order.push(key);
      }
      const row = byKey.get(key);
      if (!row.items[model]) row.items[model] = [];
      row.items[model].push(f);
      if (!row.level && f.level) row.level = Number(f.level);
    }
  }
  const all = order.map((k) => byKey.get(k));
  const rank = (row) => {
    const i = PIC_LEVELS.indexOf(Number(row.level));
    return i < 0 ? 99 : i;
  };
  const typeRank = (row) => PIC_TYPES.indexOf(row.type);
  const sort = (rows) =>
    rows.slice().sort((a, b) => rank(a) - rank(b) || typeRank(a) - typeRank(b) || a.c.localeCompare(b.c));
  return {
    all,
    agreed: sort(all.filter((r) => r.items.gemini && r.items.gpt)),
    geminiOnly: sort(all.filter((r) => r.items.gemini && !r.items.gpt)),
    gptOnly: sort(all.filter((r) => r.items.gpt && !r.items.gemini)),
  };
}

/** 표 안에서 | · 줄바꿈이 표를 깨지 않게 */
export function picCell(value) {
  return String(value == null ? '' : value)
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, ' ')
    .trim();
}

const reasonText = (list) =>
  (list || [])
    .map((f) => {
      const where = f.where ? `${f.where} — ` : '';
      const ev = f.evidence ? ` (근거: ${f.evidence})` : '';
      return `${where}${f.problem}${ev}`;
    })
    .join(' / ');

/**
 * 우체통에 올릴 보고서 (마크다운 본문).
 *
 * 상단: 두 모델이 함께 지적한 합의 목록 (한자 · 급수 · 유형 · 양쪽 사유 · 이미지 파일명)
 * 하단: 한쪽만 지적한 항목 요약 표 + 실행 통계(성공 배치·실패 배치·소요 시간)
 */
export function buildPicReport(ctx) {
  const {
    selected = [],
    batches = [],
    state = {},
    usable = [],
    unavailable = [],
    merged = { agreed: [], geminiOnly: [], gptOnly: [], all: [] },
    modelErrors = {},
    elapsedMs = 0,
    startedAt = Date.now(),
    source = {},
  } = ctx || {};
  const levelCount = (level) => selected.filter((it) => Number(it.level) === level).length;
  const perModel = (m) => state[m] || null;
  const modelIssueCount = (m) => (perModel(m) ? perModel(m).issues.length : 0);
  const clampMin = (ms) => Math.max(0.1, Math.round((Number(ms) / 60000) * 10) / 10);
  /** 공개 우체통에 올라가므로 로컬 PC 경로는 감춘다 */
  const shortSource = (s) => {
    const t = String(s || '-').trim();
    if (t.startsWith('local:')) return '로컬 kanji_site';
    if (t.startsWith('cache(stale)')) return '캐시(오래됨)';
    if (t === 'cache') return '캐시';
    if (t === 'github') return 'GitHub raw';
    if (t === 'github-pages' || t === 'github-raw') return 'GitHub';
    return picCell(t);
  };
  const startedLabel = new Date(startedAt).toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' }).slice(0, 16);
  const L = [];

  L.push(
    '> 제미나이(Gemini Vision)와 챗지피티(OpenAI Vision)가 **같은 연상그림 6장 묶음**을 각자 보고 검수한 결과를 합쳤습니다. ' +
      '그림 안의 가짜 글자 · 해설에 있는데 그림에 없는 조각 · 해설과 다른 그림 셋만 봅니다.',
  );
  L.push('');
  L.push(
    '> 그림 파일은 `kanji_site/img/{한자 코드포인트 hex}.webp`, 해설은 `kanji_site/data/pics.js` 의 `PIC[한자]`(pic_ko)입니다.',
  );
  L.push('');

  L.push('## 검수 범위');
  L.push('');
  L.push('| 항목 | 내용 |');
  L.push('| --- | --- |');
  L.push(`| 데이터 | \`kangbitna90/kanji-warrior-game\` · \`kanji_site/data\` (index.js + pics.js) · \`kanji_site/img\` |`);
  if (source.index || source.pics || source.img) {
    L.push(
      `| 읽은 곳 | 한자 목록 ${shortSource(source.index)} · 해설 ${shortSource(source.pics)} · 그림 ${shortSource(source.img)} |`,
    );
  }
  L.push(
    `| 이번 검수 | **${selected.length.toLocaleString('ko-KR')}자** — ${PIC_LEVELS.map((l) => `${PIC_LEVEL_LABEL[l]} ${levelCount(l).toLocaleString('ko-KR')}자`).join(' · ')} |`,
  );
  L.push(`| 검수 항목 | (1) 가짜 글자 (2) 해설 요소 누락 (3) 그림·해설 불일치 |`);
  L.push(`| 배치 | ${batches.length}개 (그림 ${PIC_BATCH_SIZE}장씩) |`);
  L.push(`| 소요 | 약 ${clampMin(elapsedMs)}분 (${startedLabel} KST 시작) |`);
  L.push('');
  if (unavailable.length) {
    const label = unavailable.map((m) => (m === 'gemini' ? '제미나이' : '챗지피티')).join(' · ');
    L.push(`> ⚠️ **${label}가 이번 검수에 참여하지 못했습니다** — 교차 확인 없이 나머지 모델 단독 결과입니다. (사유는 맨 아래 "검수하지 못한 부분")`);
    L.push('');
  }

  // ── 상단: 합의 목록 ──
  L.push('## 두 모델이 함께 지적한 문제 (합의)');
  L.push('');
  if (!merged.agreed.length) {
    L.push('없습니다. (두 모델이 같은 한자의 같은 유형을 함께 지적한 경우가 없었습니다)');
  } else {
    L.push('| # | 한자 | 급수 | 유형 | 제미나이 사유 | 챗지피티 사유 | 이미지 |');
    L.push('| --- | --- | --- | --- | --- | --- | --- |');
    merged.agreed.slice(0, 300).forEach((row, i) => {
      L.push(
        `| ${i + 1} | ${row.c} | ${PIC_LEVEL_LABEL[row.level] || '기타'} | ${PIC_TYPE_LABEL[row.type] || row.type} | ${picCell(
          reasonText(row.items.gemini),
        )} | ${picCell(reasonText(row.items.gpt))} | \`img/${row.file}\` |`,
      );
    });
    if (merged.agreed.length > 300) {
      L.push('', `(위 300건까지만 표시했습니다. 나머지 ${merged.agreed.length - 300}건은 생략)`);
    }
  }
  L.push('');

  // ── 하단: 단독 지적 ──
  L.push('## 한 모델만 지적한 항목 (확인 필요)');
  L.push('');
  const single = [
    ...merged.geminiOnly.map((row) => ({ row, model: 'gemini' })),
    ...merged.gptOnly.map((row) => ({ row, model: 'gpt' })),
  ];
  if (!single.length) {
    L.push('없습니다.');
  } else {
    L.push('| # | 한자 | 급수 | 유형 | 지적한 모델 | 사유 | 확신 | 이미지 |');
    L.push('| --- | --- | --- | --- | --- | --- | --- | --- |');
    single.slice(0, 400).forEach(({ row, model }, i) => {
      const f = (row.items[model] || [])[0] || {};
      L.push(
        `| ${i + 1} | ${row.c} | ${PIC_LEVEL_LABEL[row.level] || '기타'} | ${PIC_TYPE_LABEL[row.type] || row.type} | ${
          model === 'gemini' ? '제미나이' : '챗지피티'
        } | ${picCell(reasonText(row.items[model]))} | ${f.confidence || ''} | \`img/${row.file}\` |`,
      );
    });
    if (single.length > 400) L.push('', `(위 400건까지만 표시했습니다. 나머지 ${single.length - 400}건은 생략)`);
  }
  L.push('');
  L.push('| 구분 | 제미나이만 | 챗지피티만 | 합계 |');
  L.push('| --- | --- | --- | --- |');
  L.push(
    `| 지적 항목 수 | ${merged.geminiOnly.length} | ${merged.gptOnly.length} | ${merged.geminiOnly.length + merged.gptOnly.length} |`,
  );
  L.push('');

  // ── 유형별 집계 ──
  L.push('## 유형별 집계');
  L.push('');
  L.push('| 유형 | 합의 | 제미나이만 | 챗지피티만 |');
  L.push('| --- | --- | --- | --- |');
  for (const type of PIC_TYPES) {
    const cnt = (rows) => rows.filter((r) => r.type === type).length;
    L.push(
      `| ${PIC_TYPE_LABEL[type]} | ${cnt(merged.agreed)} | ${cnt(merged.geminiOnly)} | ${cnt(merged.gptOnly)} |`,
    );
  }
  L.push('');

  // ── 실행 통계 ──
  L.push('## 실행 통계');
  L.push('');
  L.push('| 모델 | 성공 배치 | 실패 배치 | 지적 | 비고 |');
  L.push('| --- | --- | --- | --- | --- |');
  for (const m of ['gemini', 'gpt']) {
    if (!usable.includes(m)) {
      L.push(`| ${m === 'gemini' ? '제미나이' : '챗지피티'} | - | - | - | 미참여 |`);
      continue;
    }
    const st = perModel(m) || {};
    const left = Math.max(0, (batches.length || 0) - (st.batches || 0));
    const note = st.stopped
      ? `중단: ${picCell(st.stopped).slice(0, 50)}${left ? ` · 남은 배치 ${left}개 미실행` : ''}`
      : st.unansweredChars
        ? `미응답 ${st.unansweredChars}자`
        : '정상 완료';
    L.push(
      `| ${m === 'gemini' ? '제미나이' : '챗지피티'} | ${st.okBatches || 0}/${st.batches || 0} | ${st.failedBatches || 0} | ${modelIssueCount(m)}건 | ${note} |`,
    );
  }
  L.push('');
  L.push(`- 배치: 전체 ${batches.length}개 · 성공 ${ctx?.batchesOk ?? '-'} · 실패 ${ctx?.batchesFailed ?? '-'}`);
  const unreviewed = ['gemini', 'gpt']
    .filter((m) => usable.includes(m))
    .map((m) => `${m === 'gemini' ? '제미나이' : '챗지피티'} ${perModel(m)?.unansweredChars || 0}자`)
    .join(' · ');
  if (unreviewed) L.push(`- 응답을 받지 못한 한자: ${unreviewed}`);
  L.push(`- 소요 시간: 약 ${clampMin(elapsedMs)}분`);
  L.push(`- 합의 ${merged.agreed.length}건 · 한쪽만 ${single.length}건 · 모델 지적 합계 ${modelIssueCount('gemini') + modelIssueCount('gpt')}건`);
  L.push('');

  L.push('## 검수하지 못한 부분');
  L.push('');
  const failedModels = usable.filter(
    (m) => (perModel(m)?.failedBatches || 0) > 0 || (perModel(m)?.unansweredChars || 0) > 0 || perModel(m)?.stopped,
  );
  if (!unavailable.length && !failedModels.length) {
    L.push(`- 없습니다. 대상 ${selected.length.toLocaleString('ko-KR')}자를 두 모델 모두 끝까지 봤습니다.`);
  } else {
    for (const m of unavailable) {
      L.push(`- ${m === 'gemini' ? '제미나이' : '챗지피티'}: ${picCell(modelErrors[m] || '사용할 수 없음')}`);
    }
    for (const m of failedModels) {
      const st = perModel(m);
      const bits = [];
      if (st.failedBatches) bits.push(`실패 배치 ${st.failedBatches}개`);
      if (st.unansweredChars) bits.push(`응답을 받지 못한 한자 ${st.unansweredChars}자`);
      if (st.stopped) {
        const left = Math.max(0, (batches.length || 0) - (st.batches || 0));
        bits.push(`중단: ${picCell(st.stopped).slice(0, 100)}${left ? ` · 남은 배치 ${left}개 미실행` : ''}`);
      }
      L.push(
        `- ${m === 'gemini' ? '제미나이' : '챗지피티'}: ${bits.join(' · ')} — 완료된 배치 결과는 위에 그대로 실었습니다`,
      );
      const last = (st.errors || [])[st.errors?.length - 1];
      if (last) L.push(`  - 마지막 오류: ${picCell(last).slice(0, 180)}`);
    }
  }
  L.push('');

  L.push('## 이 검수를 다시 돌리는 방법');
  L.push('');
  L.push('- 사무실에서 `🎨 연상그림 검수 (N5~N3)` 프리셋을 누르면 같은 방식으로 다시 돕니다.');
  L.push('- 배치 크기는 `PIC_BATCH_SIZE` 환경변수(기본 6장), 그림 간격은 `GEMINI_MIN_INTERVAL_MS` 로 바꿉니다.');
  L.push('- 그림은 로컬 `kanji_site/img` → `bridge/cache/kanji/img` → GitHub Pages 순으로 읽습니다.');
  L.push('');

  return L.join('\n');
}

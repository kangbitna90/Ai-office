/**
 * 4자 토론(debate) — 제미나이·챗지피티·클로드가 라운드를 돌며 서로의 답을 읽고 반박한 뒤,
 * 의장이 합의안을 정리한다. (부장 피쿠리는 지시서를 쓰고 결과를 최종 검토하는 4번째 자리)
 *
 * 모델 호출은 server.mjs 가 하고, 이 파일은 프롬프트·기록·보고서 '모양'만 만든다.
 * → 네트워크 없이 테스트할 수 있다.
 */
export const DEBATE_MODE = 'debate';
export const DEBATE_AGENTS = ['gemini', 'gpt', 'claude'];
export const DEBATE_LABEL = { gemini: '제미나이', gpt: '챗지피티', claude: '클로드' };

export const DEBATE_SYSTEM =
  '너는 한국어로 쓰는 실무 전략가다. 빛나님(1인 크리에이터, 비개발자)의 일본어 학습 자산을 어떻게 키울지 ' +
  '동료들과 토론한다. 과장 없이, 실제로 돌아가는 것만, 표와 목록으로 답한다.';

/** 프롬프트에 넣을 때 한 사람의 답을 이 정도까지만 싣는다(모델 컨텍스트·요금 보호) */
const MAX_ENTRY_CHARS = 9000;
const MAX_ROUNDS = 3;

export function isDebateMode(value) {
  return String(value ?? '').trim().toLowerCase() === DEBATE_MODE;
}

/** inbox 지시의 `debate: { rounds, chair }` 를 안전한 값으로 */
export function parseDebateOptions(raw) {
  const roundsRaw = Number(raw?.rounds);
  const rounds = Number.isFinite(roundsRaw) ? Math.min(MAX_ROUNDS, Math.max(1, Math.round(roundsRaw))) : 2;
  const chairRaw = String(raw?.chair ?? 'auto').trim().toLowerCase();
  const chair = DEBATE_AGENTS.includes(chairRaw) ? chairRaw : 'auto';
  return { rounds, chair };
}

export function debateLabel(agent) {
  return DEBATE_LABEL[agent] || String(agent || '');
}

export function trimText(text, max = MAX_ENTRY_CHARS) {
  const s = String(text ?? '').trim();
  if (s.length <= max) return s;
  const headLen = Math.floor(max * 0.7);
  const tailLen = Math.floor(max * 0.25);
  const head = s.slice(0, headLen);
  const tail = s.slice(s.length - tailLen);
  return `${head}\n\n…(중략 ${s.length - headLen - tailLen}자)…\n\n${tail}`;
}

export function minutesBetween(startedAt, finishedAt) {
  const a = Number(startedAt);
  const b = Number(finishedAt);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return '0.1';
  return Math.max(0.1, Math.round(((b - a) / 60000) * 10) / 10).toFixed(1);
}

/** entries: [{ round, agent, text, error }] → 라운드별 마크다운 기록 */
export function formatTranscript(entries = []) {
  const byRound = new Map();
  for (const entry of entries) {
    const round = Number(entry?.round) || 1;
    if (!byRound.has(round)) byRound.set(round, []);
    byRound.get(round).push(entry);
  }
  const parts = [];
  for (const round of [...byRound.keys()].sort((a, b) => a - b)) {
    parts.push(`### ${round}라운드`);
    for (const entry of byRound.get(round)) {
      const error = String(entry?.error || '').trim();
      parts.push(`#### ${debateLabel(entry.agent)}${error ? ' — 응답 없음' : ''}`);
      parts.push(error ? `- 응답을 받지 못했습니다: ${trimText(error, 300)}` : trimText(entry?.text));
      parts.push('');
    }
  }
  return parts.join('\n').trim();
}

const DEBATE_RULES = [
  '- 지시서의 네 안건을 하나도 빠뜨리지 말고 전부 다룬다. 한 안건만 깊게 파고 나머지를 건너뛰지 않는다.',
  '- 게임(한자무사·KOTOBA QUEST)은 이번 토론 대상이 아니다. 언급하거나 게임 아이디어로 새지 않는다.',
  '- 빛나님은 개발자가 아니고 1인 운영이다. 윈도우 PC와 아이폰만 있고, 새로 배워야 하는 도구는 최소로 줄인다.',
  '- 빛나님이 정한 순서는 고정이다: 유튜브(롱폼·숏폼)가 1순위. 이 순서를 뒤집는 제안은 하지 않고, 유튜브 실행을 전제로 나머지를 배열한다.',
  '- 확인하지 않은 수치·정책(수수료, 심사 기준, 수익 조건 등)은 단정하지 말고 `확인 필요`라고 적는다.',
  '- 인사말·서론 없이 본론만. 전체 3,000자 안팎으로, 실행 단위로 쓴다.',
];

/** 1라운드 — 각자 제안 */
function firstRoundPrompt(agent, agenda) {
  return [
    `너는 '빛나님 AI 사무실'의 4자 토론에 참여한 ${debateLabel(agent)}다.`,
    '함께 토론하는 사람은 제미나이·챗지피티·클로드 세 명이고, 부장 피쿠리가 지시서를 쓰고 결과를 최종 검토한다.',
    '',
    '[[지시서]]',
    String(agenda || '').trim(),
    '',
    '지금은 1라운드다. 다른 사람의 답은 아직 없다. 네 제안만 낸다.',
    '',
    '규칙',
    ...DEBATE_RULES,
    `- 네가 가장 잘하는 관점을 우선한다 (제미나이=검색·데이터·유입 분석, 챗지피티=카피·블로그·심사 서류, 클로드=구현·자동화 설계). 그래도 네 안건별 의견은 다 낸다.`,
    '',
    '출력 형식 (마크다운)',
    '## 1. 안건별 제안',
    '### 안건 1 — 사이트(kirakiranihongo) 업사이클링',
    '- 실행안 3개: (각 한 줄 + 근거)',
    '- 반론·리스크 2개:',
    '- 우선순위: 상/중/하 — 이유',
    '### 안건 2 — 네이버 블로그 자동화',
    '### 안건 3 — iOS 앱',
    '### 안건 4 — 유튜브 롱폼·숏폼',
    '## 2. 네 안건 우선순위 (유튜브 1순위 고정)',
    '## 3. 빛나님이 결정해야 할 것 (최대 3개, 선택지 A/B와 비용·시간)',
  ].join('\n');
}

/** 2라운드 이후 — 서로의 답을 읽고 반박·수정 */
function laterRoundPrompt(agent, agenda, round, rounds, entries) {
  const others = DEBATE_AGENTS.filter((a) => a !== agent).map(debateLabel);
  return [
    `너는 '빛나님 AI 사무실'의 4자 토론에 참여한 ${debateLabel(agent)}다.`,
    '',
    '[[지시서]]',
    String(agenda || '').trim(),
    '',
    `지금은 ${round}라운드다(전체 ${rounds}라운드). 아래는 지금까지의 토론 기록이다. 읽고 반응한다.`,
    '',
    '[[토론 기록]]',
    formatTranscript(entries.filter((e) => (Number(e?.round) || 1) < round)),
    '',
    '규칙',
    ...DEBATE_RULES,
    `- ${others.join('·')}의 의견을 이름으로 직접 짚어 동의/반대를 밝힌다. (예: "제미나이의 오답노트 SRS 제안에 동의하지만, 빛나님이 혼자 운영하므로 ...")`,
    '- 반대할 때는 이유와 대안을 함께 쓴다. 같은 말 반복, 상대 비난, 결론 없는 나열은 쓰지 않는다.',
    '- 네 안을 실제로 고친다: 버린 것 / 바꾼 것 / 새로 넣은 것.',
    '',
    '출력 형식 (마크다운)',
    '## 1. 상대 의견 반응',
    `### ${others[0]}`,
    '- 동의:',
    '- 반대·수정:',
    `### ${others[1]}`,
    '- 동의:',
    '- 반대·수정:',
    '## 2. 수정한 내 실행안 (안건 1~4, 각 3줄 이내)',
    '## 3. 최종 우선순위와 그 이유',
    '## 4. 양보할 수 없는 쟁점 (있다면 1~2개, 없으면 "없음")',
  ].join('\n');
}

export function buildRoundPrompt({ agent, agenda, round = 1, rounds = 2, entries = [] }) {
  const r = Math.max(1, Number(round) || 1);
  if (r <= 1) return firstRoundPrompt(agent, agenda);
  return laterRoundPrompt(agent, agenda, r, Math.max(r, Number(rounds) || r), entries);
}

/** 의장 — 합의안 정리 */
export function buildChairPrompt({ agenda, entries = [], rounds = 2 }) {
  return [
    '너는 4자 토론의 의장이다. 부장 피쿠리를 대신해 토론을 합의안 한 장으로 정리한다.',
    '새로운 아이디어를 만들지 말고, 아래 기록에 있는 것만 골라 합의한다. 채택한 의견은 (제미나이)·(챗지피티)·(클로드)처럼 누가 낸 것인지 표시한다.',
    '',
    '[[지시서]]',
    String(agenda || '').trim(),
    '',
    `[[토론 기록 — ${rounds}라운드]]`,
    formatTranscript(entries),
    '',
    '규칙',
    '- 빛나님은 1인 운영·비개발자다. 윈도우 PC와 아이폰만 쓰고, 새 도구는 최소로 줄인다.',
    '- 게임(한자무사·KOTOBA QUEST)은 제외다. 언급하지 않는다.',
    '- 유튜브가 1순위라는 결정은 고정이다. 나머지 세 안건은 그 뒤에 어떻게 붙일지 정한다.',
    '- 합의가 안 된 쟁점은 억지로 합치지 말고 "이견" 표에 남긴다. 부장이 판단할 수 있게 쟁점·찬성·반대·필요한 정보를 적는다.',
    '- 비용은 원화로 적고, 확인하지 않은 수치·정책은 `확인 필요`라고 표시한다.',
    '',
    '출력 형식 (마크다운)',
    '# 4자 토론 합의안',
    '## 0. 한 줄 결론',
    '## 1. 합의된 우선순위',
    '| 순위 | 안건 | 왜 이 순서인가 | 첫 실행 |',
    '| --- | --- | --- | --- |',
    '## 2. 안건별 합의안',
    '### 안건 1 — 사이트(kirakiranihongo) 업사이클링',
    '- 무엇을:',
    '- 어떻게:',
    '- 도구·비용:',
    '- 기간:',
    '- 빛나님이 직접 할 일:',
    '### 안건 2 — 네이버 블로그 자동화',
    '### 안건 3 — iOS 앱',
    '### 안건 4 — 유튜브 롱폼·숏폼',
    '## 3. 이견이 남은 쟁점',
    '| 쟁점 | 찬성 | 반대 | 결론이 안 난 이유 | 부장 판단에 필요한 것 |',
    '| --- | --- | --- | --- | --- |',
    '## 4. 4주 실행 캘린더',
    '| 주 | 유튜브 | 사이트 | 블로그 | 앱 |',
    '| --- | --- | --- | --- | --- |',
    '## 5. 지금 결정해야 할 것',
    '## 6. 하지 않기로 한 것',
  ].join('\n');
}

export function buildDebateReport({
  title,
  agenda = '',
  rounds = 2,
  entries = [],
  chairAgent = '',
  chairText = '',
  chairError = '',
  startedAt = 0,
  finishedAt = 0,
  bridgeVersion = '',
  participants = DEBATE_AGENTS,
} = {}) {
  const people = (participants && participants.length ? participants : DEBATE_AGENTS).map(debateLabel).join(' · ');
  const okAgents = [...new Set(entries.filter((e) => e?.text).map((e) => e.agent))];
  const failedRounds = entries.filter((e) => e?.error);
  const headLines = [
    `> ${rounds}라운드 · 참여 ${people} · 소요 약 ${minutesBetween(startedAt, finishedAt)}분${bridgeVersion ? ` · 브릿지 ${bridgeVersion}` : ''}`,
    `> 4자 토론: 제미나이 · 챗지피티 · 클로드 + 부장 피쿠리(지시서·최종 검토)`,
    okAgents.length ? `> 실제 응답: ${okAgents.map(debateLabel).join(' · ')}` : null,
    failedRounds.length ? `> ⚠️ 응답을 받지 못한 차례 ${failedRounds.length}건 — 아래 부록에 남겼습니다.` : null,
    '',
  ];
  const head = headLines.filter((line) => line !== null).join('\n');

  const body = chairText
    ? String(chairText).trim()
    : [
        '## 합의안을 만들지 못했습니다',
        '',
        chairError ? `- 의장 응답 오류: ${trimText(chairError, 400)}` : '- 의장 모델의 응답이 비었습니다.',
        '- 아래 부록의 토론 기록은 그대로 남겨 두었습니다. 이 기록으로 합의안을 다시 만들 수 있습니다.',
      ].join('\n');

  const appendix = formatTranscript(entries);

  return {
    title: String(title || '4자 토론').trim(),
    author: chairAgent || 'gpt',
    chairAgent: chairAgent || '',
    body: [
      head,
      '',
      body,
      '',
      '---',
      '',
      '## 부록. 토론 전문',
      '',
      appendix || '(기록 없음)',
      '',
    ].join('\n'),
  };
}

/* ───────────── 진행 골격 ─────────────
 * 모델을 부르는 일은 ask() 에 맡기고, 여기서는 라운드 진행·실패 처리·의장 선출만 한다.
 * (네트워크 없이 '누가 언제 실패하면 어떻게 되는지'를 테스트할 수 있게 분리)
 *
 *   ask(agent, prompt) → 답 문자열, 실패하면 throw
 *   onEvent({ type, agent, round, chars, error })
 *     type: round-start · round-done · round-fail · chair-start · chair-done · chair-fail
 */
export async function runDebateFlow({
  agenda = '',
  title = '',
  participants = DEBATE_AGENTS,
  options = {},
  ask,
  onEvent = () => {},
  now = () => Date.now(),
  bridgeVersion = '',
} = {}) {
  if (typeof ask !== 'function') throw new Error('ask 함수가 필요합니다');

  const opts = parseDebateOptions(options);
  const rounds = opts.rounds;
  const startedAt = now();
  const entries = [];
  const failures = new Map();
  const warnings = [];

  let list = (Array.isArray(participants) && participants.length ? participants : DEBATE_AGENTS).filter((agent) =>
    DEBATE_AGENTS.includes(agent),
  );
  if (!list.length) list = ['gpt'];

  const askText = async (agent, prompt) => {
    const text = String((await ask(agent, prompt)) ?? '').trim();
    if (!text) throw new Error('빈 응답');
    return text;
  };

  for (let round = 1; round <= rounds; round += 1) {
    const speakers = list.filter((agent) => (failures.get(agent) || 0) < 2);
    if (!speakers.length) break;
    for (const agent of speakers) {
      onEvent({ type: 'round-start', agent, round });
      try {
        const text = await askText(agent, buildRoundPrompt({ agent, agenda, round, rounds, entries }));
        entries.push({ round, agent, text });
        onEvent({ type: 'round-done', agent, round, chars: text.length });
      } catch (err) {
        const error = String(err?.message || err);
        failures.set(agent, (failures.get(agent) || 0) + 1);
        entries.push({ round, agent, error });
        warnings.push(`${debateLabel(agent)} ${round}라운드: ${error}`);
        onEvent({ type: 'round-fail', agent, round, error });
      }
    }
  }

  const answered = [...new Set(entries.filter((entry) => entry.text).map((entry) => entry.agent))];
  const preferred = opts.chair === 'auto' ? ['claude', 'gpt', 'gemini'] : [opts.chair, 'claude', 'gpt', 'gemini'];
  const order = [...new Set(preferred)];
  const usable = order.filter((agent) => answered.includes(agent));

  let chairAgent = '';
  let chairText = '';
  let chairError = '';
  for (const agent of usable.length ? usable : order) {
    onEvent({ type: 'chair-start', agent });
    try {
      const text = await askText(agent, buildChairPrompt({ agenda, entries, rounds }));
      chairAgent = agent;
      chairText = text;
      onEvent({ type: 'chair-done', agent, chars: text.length });
      break;
    } catch (err) {
      chairError = String(err?.message || err);
      onEvent({ type: 'chair-fail', agent, error: chairError });
    }
  }

  const finishedAt = now();
  const report = buildDebateReport({
    title: title || '4자 토론',
    agenda,
    rounds,
    entries,
    chairAgent,
    chairText,
    chairError,
    startedAt,
    finishedAt,
    bridgeVersion,
    participants: list,
  });

  return { report, entries, rounds, warnings, chairAgent, chairText, chairError, hasConsensus: Boolean(chairText) };
}

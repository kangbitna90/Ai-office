import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEBATE_MODE,
  buildChairPrompt,
  buildDebateReport,
  buildRoundPrompt,
  formatTranscript,
  isDebateMode,
  parseDebateOptions,
  runDebateFlow,
  trimText,
} from './debate.mjs';

const AGENDA = [
  '[지시서 본문]',
  '전제 자산: 빛나는 일본어 2,136자 · 연상그림 2,136장 · 예문 6,006문장 · 음성 12,348개',
  '제외: 게임(한자무사·KOTOBA QUEST)',
  '안건 1) 사이트 업사이클링 / 안건 2) 네이버 블로그 자동화 / 안건 3) iOS 앱 / 안건 4) 유튜브',
].join('\n');

test('debate 모드 이름만 정확히 받는다', () => {
  assert.equal(isDebateMode('debate'), true);
  assert.equal(isDebateMode(' DEBATE '), true);
  assert.equal(isDebateMode(DEBATE_MODE), true);
  assert.equal(isDebateMode('kanji-crosscheck'), false);
  assert.equal(isDebateMode(undefined), false);
});

test('라운드는 1~3으로 자르고, 의장은 아는 이름만 받는다', () => {
  assert.deepEqual(parseDebateOptions(undefined), { rounds: 2, chair: 'auto' });
  assert.deepEqual(parseDebateOptions({ rounds: 5 }), { rounds: 3, chair: 'auto' });
  assert.deepEqual(parseDebateOptions({ rounds: 0 }), { rounds: 1, chair: 'auto' });
  assert.deepEqual(parseDebateOptions({ rounds: '3', chair: 'GPT' }), { rounds: 3, chair: 'gpt' });
  assert.deepEqual(parseDebateOptions({ rounds: 'abc', chair: '사장님' }), { rounds: 2, chair: 'auto' });
});

test('1라운드 프롬프트에 지시서 전문·규칙·출력 형식이 다 들어간다', () => {
  const prompt = buildRoundPrompt({ agent: 'gemini', agenda: AGENDA, round: 1, rounds: 2 });
  assert.match(prompt, /제미나이/);
  assert.match(prompt, /2,136자/);
  assert.match(prompt, /한자무사·KOTOBA QUEST/);
  assert.match(prompt, /유튜브\(롱폼·숏폼\)가 1순위/);
  for (const n of ['안건 1', '안건 2', '안건 3', '안건 4']) assert.ok(prompt.includes(n), n);
  assert.match(prompt, /1라운드/);
  // 1라운드에는 아직 남의 답이 없으므로 토론 기록을 붙이지 않는다
  assert.ok(!prompt.includes('[[토론 기록]]'));
});

test('2라운드 프롬프트에는 앞선 라운드 기록이 실리고, 자기 답은 빼고 남의 이름을 짚으라고 한다', () => {
  const entries = [
    { round: 1, agent: 'gemini', text: '제미나이 1라운드: 오답노트 SRS 제안' },
    { round: 1, agent: 'gpt', text: '챗지피티 1라운드: 블로그 롱테일 표' },
    { round: 1, agent: 'claude', text: '클로드 1라운드: ffmpeg 숏츠 파이프라인' },
  ];
  const prompt = buildRoundPrompt({ agent: 'gpt', agenda: AGENDA, round: 2, rounds: 2, entries });
  assert.match(prompt, /2라운드/);
  assert.match(prompt, /\[\[토론 기록\]\]/);
  assert.match(prompt, /제미나이 1라운드/);
  assert.match(prompt, /클로드 1라운드/);
  assert.match(prompt, /제미나이·클로드의 의견을 이름으로 직접 짚어/);
  // 반응할 상대는 둘뿐이다
  assert.ok(!prompt.includes('### 챗지피티·'), '자기 자신을 반응 대상으로 넣지 않는다');
});

test('3라운드는 1·2라운드 기록을 모두 싣는다', () => {
  const entries = [
    { round: 1, agent: 'gemini', text: '1R 제미나이' },
    { round: 1, agent: 'gpt', text: '1R 챗지피티' },
    { round: 2, agent: 'gemini', text: '2R 제미나이' },
  ];
  const prompt = buildRoundPrompt({ agent: 'claude', agenda: AGENDA, round: 3, rounds: 3, entries });
  assert.match(prompt, /1R 제미나이/);
  assert.match(prompt, /2R 제미나이/);
  assert.match(prompt, /3라운드다\(전체 3라운드\)/);
});

test('의장 프롬프트는 합의안 형식과 게임 제외·유튜브 1순위를 다시 못박는다', () => {
  const entries = [{ round: 1, agent: 'gemini', text: '제안' }];
  const prompt = buildChairPrompt({ agenda: AGENDA, entries, rounds: 2 });
  assert.match(prompt, /의장/);
  assert.match(prompt, /\[\[토론 기록 — 2라운드\]\]/);
  assert.match(prompt, /# 4자 토론 합의안/);
  assert.match(prompt, /이견이 남은 쟁점/);
  assert.match(prompt, /유튜브가 1순위/);
  assert.match(prompt, /게임\(한자무사·KOTOBA QUEST\)은 제외/);
  assert.match(prompt, /확인 필요/);
});

test('긴 답은 잘라도 머리와 꼬리를 남기고 중략 표시를 넣는다', () => {
  const long = 'A'.repeat(12000);
  const cut = trimText(long, 1000);
  assert.ok(cut.length < 12000);
  assert.match(cut, /중략/);
  assert.ok(cut.startsWith('A'));
  assert.ok(cut.endsWith('A'));
  assert.equal(trimText('짧음', 1000), '짧음');
});

test('기록은 라운드 순서대로, 실패한 차례는 이유와 함께 남긴다', () => {
  const entries = [
    { round: 2, agent: 'gpt', text: '2R 챗지피티' },
    { round: 1, agent: 'claude', error: 'Claude 사용량 한도' },
    { round: 1, agent: 'gemini', text: '1R 제미나이' },
  ];
  const md = formatTranscript(entries);
  assert.ok(md.indexOf('### 1라운드') < md.indexOf('### 2라운드'));
  assert.match(md, /#### 클로드 — 응답 없음/);
  assert.match(md, /Claude 사용량 한도/);
  assert.match(md, /2R 챗지피티/);
});

test('보고서는 합의안 + 헤더 + 부록(토론 전문)으로 완성된다', () => {
  const entries = [
    { round: 1, agent: 'gemini', text: '1R 제미나이' },
    { round: 2, agent: 'gpt', text: '2R 챗지피티' },
  ];
  const report = buildDebateReport({
    title: '🗣️ 4대 업사이클링 4자 토론',
    agenda: AGENDA,
    rounds: 2,
    entries,
    chairAgent: 'claude',
    chairText: '# 4자 토론 합의안\n\n## 0. 한 줄 결론\n유튜브부터.',
    startedAt: 0,
    finishedAt: 600000,
    bridgeVersion: '1.5.0',
  });
  assert.equal(report.title, '🗣️ 4대 업사이클링 4자 토론');
  assert.equal(report.author, 'claude');
  // 제목(H1)은 저장할 때 붙으므로 body 에는 넣지 않는다
  assert.match(report.body, /^> 2라운드/);
  assert.ok(!report.body.startsWith('# '));
  assert.match(report.body, /4라운드|2라운드/);
  assert.match(report.body, /소요 약 10\.0분/);
  assert.match(report.body, /실제 응답: 제미나이 · 챗지피티/);
  assert.match(report.body, /## 0\. 한 줄 결론/);
  assert.match(report.body, /## 부록\. 토론 전문/);
  assert.match(report.body, /1R 제미나이/);
});

test('의장이 실패해도 기록은 버리지 않고 보고서로 돌려준다', () => {
  const report = buildDebateReport({
    title: '토론',
    rounds: 2,
    entries: [{ round: 1, agent: 'gemini', text: '기록은 남는다' }],
    chairAgent: 'gpt',
    chairText: '',
    chairError: 'OpenAI 429 한도',
    startedAt: 0,
    finishedAt: 120000,
  });
  assert.match(report.body, /합의안을 만들지 못했습니다/);
  assert.match(report.body, /OpenAI 429 한도/);
  assert.match(report.body, /기록은 남는다/);
  assert.equal(report.author, 'gpt');
});

/* ── 진행 골격(runDebateFlow) — 실제 모델 없이 실패·의장 선출을 시험한다 ── */

const flowAgenda = '안건 1~4 테스트 지시서';

function recorder() {
  const events = [];
  return { events, onEvent: (event) => events.push(event), types: () => events.map((e) => `${e.type}:${e.agent}`) };
}

test('2라운드 토론: 세 사람이 두 번씩 말하고, 의장이 클로드가 되어 합의안을 쓴다', async () => {
  const calls = [];
  const rec = recorder();
  const result = await runDebateFlow({
    agenda: flowAgenda,
    title: '테스트 토론',
    options: { rounds: 2 },
    now: (() => { let t = 0; return () => (t += 60000); })(),
    bridgeVersion: '1.5.0',
    onEvent: rec.onEvent,
    ask: async (agent, prompt) => {
      calls.push({ agent, prompt });
      return `${agent} 답변 ${calls.length}`;
    },
  });
  assert.equal(result.rounds, 2);
  assert.equal(calls.length, 7, '3명 × 2라운드 + 의장 1회');
  assert.equal(result.chairAgent, 'claude');
  assert.equal(result.hasConsensus, true);
  assert.equal(result.entries.filter((e) => e.text).length, 6);
  // 2라운드 프롬프트에는 1라운드 기록이 들어 있다
  const secondRoundGpt = calls.find((c) => /2라운드다/.test(c.prompt) && c.agent === 'gpt');
  assert.ok(secondRoundGpt, '2라운드 챗지피티 호출이 있어야 한다');
  assert.match(secondRoundGpt.prompt, /gemini 답변 1/);
  // 의장은 기록 전체를 받는다
  const chairCall = calls[6];
  assert.equal(chairCall.agent, 'claude');
  assert.match(chairCall.prompt, /그 4자 토론 합의안|4자 토론 합의안/);
  assert.match(result.report.body, /## 부록\. 토론 전문/);
  assert.equal(result.warnings.length, 0);
  assert.ok(rec.types().includes('chair-done:claude'));
});

test('클로드가 사용량 한도로 두 라운드 실패하면 클로드를 빼고 챗지피티가 의장을 맡는다', async () => {
  const rec = recorder();
  const result = await runDebateFlow({
    agenda: flowAgenda,
    options: { rounds: 2 },
    onEvent: rec.onEvent,
    ask: async (agent, prompt) => {
      if (agent === 'claude') throw new Error('Claude usage limit reached');
      if (/의장이다/.test(prompt)) return `합의안 by ${agent}`;
      return `${agent} 답변`;
    },
  });
  // 클로드는 1·2라운드 모두 실패 → 의장도 못 함
  assert.equal(result.chairAgent, 'gpt');
  assert.equal(result.chairText, '합의안 by gpt');
  assert.equal(result.warnings.filter((w) => w.startsWith('클로드')).length, 2);
  assert.ok(result.report.body.includes('클로드') && result.report.body.includes('응답 없음'));
  assert.ok(rec.types().filter((t) => t === 'round-fail:claude').length >= 2);
});

test('클로드가 1라운드만 실패하면 2라운드에서 살아나 의장을 맡을 수 있다', async () => {
  let claudeCalls = 0;
  const result = await runDebateFlow({
    agenda: flowAgenda,
    options: { rounds: 2 },
    ask: async (agent, prompt) => {
      if (agent === 'claude') {
        claudeCalls += 1;
        if (claudeCalls === 1) throw new Error('일시 오류');
      }
      return /의장이다/.test(prompt) ? `합의안 by ${agent}` : `${agent} 답변`;
    },
  });
  assert.equal(result.chairAgent, 'claude');
  assert.equal(result.entries.find((e) => e.round === 1 && e.agent === 'claude').error, '일시 오류');
});

test('의장이 전부 실패해도 발언 기록은 보고서에 남는다', async () => {
  const result = await runDebateFlow({
    agenda: flowAgenda,
    options: { rounds: 1, chair: 'gpt' },
    ask: async (agent, prompt) => {
      if (/의장이다/.test(prompt)) throw new Error('의장 응답 없음');
      return `${agent} 발언`;
    },
  });
  assert.equal(result.hasConsensus, false);
  assert.match(result.chairError, /의장 응답 없음/);
  assert.match(result.report.body, /합의안을 만들지 못했습니다/);
  assert.match(result.report.body, /gemini 발언/);
});

test('세 명이 모두 없으면 빈 응답만 남기고 그래도 보고서를 돌려준다', async () => {
  const result = await runDebateFlow({
    agenda: flowAgenda,
    options: { rounds: 2 },
    ask: async () => {
      throw new Error('키 없음');
    },
  });
  assert.equal(result.hasConsensus, false);
  assert.equal(result.entries.filter((e) => e.text).length, 0);
  assert.match(result.report.body, /응답을 받지 못한 차례/);
});

test('빈 문자열 응답은 실패로 본다', async () => {
  const result = await runDebateFlow({
    agenda: flowAgenda,
    options: { rounds: 1 },
    ask: async (agent, prompt) => (/의장이다/.test(prompt) ? '합의안' : ''),
  });
  assert.equal(result.entries.filter((e) => e.text).length, 0);
  assert.ok(result.warnings.every((w) => w.includes('빈 응답')));
});

test('지정한 의장이 답을 냈으면 그 사람이 합의안을 쓴다', async () => {
  const result = await runDebateFlow({
    agenda: flowAgenda,
    options: { rounds: 1, chair: 'gemini' },
    ask: async (agent, prompt) => (/의장이다/.test(prompt) ? `합의안 by ${agent}` : `${agent} 발언`),
  });
  assert.equal(result.chairAgent, 'gemini');
});

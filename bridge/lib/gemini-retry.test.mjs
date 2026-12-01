/**
 * gemini-retry.mjs 회귀 테스트 — 429·503 되돌이와 모델 순환 결정을 네트워크 없이 확인한다.
 *
 * 실행: node --test bridge/lib/gemini-retry.test.mjs  (npm test 에 함께 들어 있다)
 *
 * 재현하는 실제 오류 (2026-12-01 윈도우 실행):
 *   429 Quota exceeded for metric: …generate_content_free_tier_requests (model: gemini-3.8-flash)
 *   → 기다렸다 다시 부르는 길이 없어 배치 3개 연속 실패로 제미나이가 통째로 중단됐다.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  GEMINI_MODEL_FALLBACKS,
  GeminiPacer,
  geminiModelChain,
  isQuotaExhausted,
  modelUnavailable,
  pacificDayKey,
  parseDelayText,
  parseRetryDelayMs,
  retryPlan,
  runWithModelFallback,
} from './gemini-retry.mjs';

const QUOTA_429 = JSON.stringify({
  error: {
    code: 429,
    message:
      'Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_requests, limit: 10, model: gemini-3.8-flash',
    status: 'RESOURCE_EXHAUSTED',
    details: [{ '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '23s' }],
  },
});

test('모델 후보는 기본 5개이고, 요청한 모델이 맨 앞에 온다', () => {
  const chain = geminiModelChain('gemini-3.8-flash');
  assert.deepEqual(chain, [
    'gemini-3.8-flash',
    'gemini-3.6-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-3-flash-preview',
  ]);
  assert.equal(GEMINI_MODEL_FALLBACKS.length, 5);
});

test('후보 목록에는 구글이 내린 모델이 없다 (2.0-flash 404 재발 방지)', () => {
  for (const dead of ['gemini-2.0-flash', 'gemini-2.0-flash-lite', 'gemini-2.5-flash', 'gemini-3-flash']) {
    assert.equal(GEMINI_MODEL_FALLBACKS.includes(dead), false, dead);
  }
});

test('중간 모델로 막혀도 후보가 겹치지 않는다', () => {
  const chain = geminiModelChain('gemini-3.5-flash-lite');
  assert.equal(chain[0], 'gemini-3.5-flash-lite');
  assert.equal(new Set(chain).size, chain.length);
  assert.ok(chain.includes('gemini-3.8-flash'));
});

test('GEMINI_MODEL 을 직접 지정했으면 그 모델만 쓴다', () => {
  assert.deepEqual(geminiModelChain('gemini-2.5-pro', { explicit: 'gemini-2.5-pro' }), ['gemini-2.5-pro']);
  assert.deepEqual(geminiModelChain('gemini-2.5-pro', { explicit: '  ' }), [
    'gemini-2.5-pro',
    'gemini-3.8-flash',
    'gemini-3.6-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-3-flash-preview',
  ]);
});

test('종료된 모델을 GEMINI_MODEL 로 지정했으면 후보 순환으로 되돌린다', () => {
  const chain = geminiModelChain('gemini-2.0-flash', { explicit: 'gemini-2.0-flash' });
  assert.equal(chain[0], 'gemini-2.0-flash');
  assert.ok(chain.length > 1);
  assert.ok(chain.includes('gemini-3.8-flash'));
});

test('404 · 모델을 가리키는 400 은 후보를 바꿀 이유다', () => {
  const gone = '{"error":{"code":404,"message":"This model models/gemini-2.0-flash is no longer available. Please update your code to use a newer model.","status":"NOT_FOUND"}}';
  assert.equal(modelUnavailable({ status: 404, raw: gone }), true);
  assert.equal(modelUnavailable({ status: 404, raw: '' }), true); // 본문이 잘려 와도 404 면 모델 문제
  const v1beta = '{"error":{"code":400,"message":"models/gemini-3-flash is not found for API version v1beta, or is not supported for generateContent."}}';
  assert.equal(modelUnavailable({ status: 400, raw: v1beta }), true);
  // 형식 오류 400 은 모델 문제가 아니다 — 다른 모델로 넘어가면 같은 400 이 반복될 뿐이다
  assert.equal(modelUnavailable({ status: 400, raw: '{"error":{"code":400,"message":"Invalid JSON payload received."}}' }), false);
  assert.equal(modelUnavailable({ status: 429, raw: 'quota' }), false);
});

test('404 는 다음 후보로 넘어가고, 마지막 후보가 살아 있으면 성공한다', async () => {
  const calls = [];
  const { model, value } = await runWithModelFallback(['dead-a', 'dead-b', 'live'], async (m) => {
    calls.push(m);
    if (m === 'live') return 'OK';
    const err = new Error(`Gemini API 404 (${m})`);
    err.modelMissing = true;
    err.status = 404;
    throw err;
  });
  assert.equal(model, 'live');
  assert.equal(value, 'OK');
  assert.deepEqual(calls, ['dead-a', 'dead-b', 'live']);
});

test('후보가 전부 막히면 마지막 404 가 아니라 전체 원인을 메시지에 담는다', async () => {
  await assert.rejects(
    () =>
      runWithModelFallback(['gemini-3.8-flash', 'gemini-2.0-flash'], async (m) => {
        const err = new Error(`Gemini API ${m === 'gemini-2.0-flash' ? 404 : 429} (AI Studio ...)`);
        err.status = m === 'gemini-2.0-flash' ? 404 : 429;
        if (m === 'gemini-2.0-flash') err.modelMissing = true;
        else err.modelExhausted = true;
        throw err;
      }),
    (err) => {
      assert.match(err.message, /Gemini API 막힘/);
      assert.match(err.message, /3\.8-flash 429\(한도\)/);
      assert.match(err.message, /2\.0-flash 404\(없음\)/);
      assert.equal(err.tried.length, 2);
      return true;
    },
  );
});

test('일일 한도 소진 + 종료된 모델이 섞이면 — 오늘은 답이 없으므로 quotaAll 로 바로 멈춘다', async () => {
  await assert.rejects(
    () =>
      runWithModelFallback(['live-but-quota', 'gone'], async (m) => {
        const err = new Error(m === 'gone' ? 'Gemini API 404 (gone)' : 'Gemini API 429 (quota per day)');
        if (m === 'gone') {
          err.status = 404;
          err.modelMissing = true;
        } else {
          err.status = 429;
          err.modelExhausted = true;
          err.dailyQuota = true;
        }
        throw err;
      }),
    (err) => {
      assert.equal(err.quotaAll, true);
      assert.match(err.message, /한도 소진/);
      return true;
    },
  );
});

test('후보가 전부 일일 한도면 quotaAll 을 달아 배치를 더 돌리지 않게 한다', async () => {
  await assert.rejects(
    () =>
      runWithModelFallback(['a', 'b'], async (m) => {
        const err = new Error(`Gemini API 429 (${m}) quota per day`);
        err.status = 429;
        err.modelExhausted = true;
        err.dailyQuota = true;
        throw err;
      }),
    (err) => {
      assert.equal(err.quotaAll, true);
      assert.equal(err.modelExhausted, true);
      assert.match(err.message, /한도 소진/);
      return true;
    },
  );
});

test('모델 문제가 아닌 오류는 다음 후보로 넘기지 않고 그대로 올린다', async () => {
  await assert.rejects(
    () =>
      runWithModelFallback(['a', 'b'], async () => {
        throw new Error('Gemini API 연결 실패 — ENOTFOUND');
      }),
    /연결 실패/,
  );
});

test('무료 티어 한도는 태평양 자정에 풀린다 — 날짜 열쇠는 UTC-8 기준', () => {
  // 2026-12-01 23:30 UTC = 2026-12-01 15:30 태평양
  assert.equal(pacificDayKey(Date.UTC(2026, 11, 1, 23, 30)), '2026-12-01');
  // 2026-12-02 08:30 UTC = 2026-12-02 00:30 태평양 (풀린 뒤)
  assert.equal(pacificDayKey(Date.UTC(2026, 11, 2, 8, 30)), '2026-12-02');
});

test('retryDelay 본문을 ms 로 읽는다', () => {
  assert.equal(parseRetryDelayMs({ raw: QUOTA_429 }), 23000);
  assert.equal(parseRetryDelayMs({ raw: '{"retryDelay":"23s"}' }), 23000);
  assert.equal(parseRetryDelayMs({ raw: '{"retry_delay": "7.5s"}' }), 7500);
});

test('Retry-After 헤더가 본문보다 먼저다', () => {
  assert.equal(parseRetryDelayMs({ headers: { 'retry-after': '12' }, raw: QUOTA_429 }), 12000);
  assert.equal(parseRetryDelayMs({ headers: new Map([['Retry-After', '3']]), raw: '' }), 3000);
});

test('"Please retry in 22.36s" 도 읽는다', () => {
  const body = 'You exceeded your current quota. Please retry in 22.363213975s.';
  assert.equal(parseRetryDelayMs({ raw: body }), 22363);
  assert.equal(parseDelayText('45s'), 45000);
  assert.equal(parseDelayText('nonsense'), null);
  assert.equal(parseRetryDelayMs({ raw: 'boom' }), null);
});

test('429 + retryDelay 23s → 23초 실제로 기다린 뒤 같은 모델 재시도', () => {
  const plan = retryPlan({ status: 429, raw: QUOTA_429, attempt: 1, maxAttempts: 3 });
  assert.equal(plan.retry, true);
  assert.equal(plan.failover, false);
  assert.equal(plan.reason, 'told');
  assert.equal(plan.delayMs, 23000);
});

test('기다리라는 시간이 65초를 넘으면 기다리지 않고 다음 모델로', () => {
  const plan = retryPlan({ status: 429, raw: '{"retryDelay":"300s"}', attempt: 1, maxAttempts: 3 });
  assert.equal(plan.retry, false);
  assert.equal(plan.failover, true);
  assert.equal(plan.reason, 'too-long');
});

test('일일·모델 할당량(per day)은 기다리지 않고 다음 모델로', () => {
  const body = '{"error":{"code":429,"status":"RESOURCE_EXHAUSTED","message":"Quota exceeded: GenerateRequestsPerDay limit: 250 per day"}}';
  assert.equal(isQuotaExhausted({ status: 429, raw: body }), true);
  const plan = retryPlan({ status: 429, raw: body, attempt: 1, maxAttempts: 3 });
  assert.equal(plan.failover, true);
  assert.equal(plan.reason, 'quota');
});

test('429 인데 대기 시간을 안 알려 주고 quota 만 말하면 다음 모델로', () => {
  const body = '{"error":{"code":429,"message":"Quota exceeded for quota metric"}}';
  const plan = retryPlan({ status: 429, raw: body, attempt: 1, maxAttempts: 3 });
  assert.equal(plan.failover, true);
  assert.equal(plan.reason, 'quota');
});

test('503 은 알려준 시간이 없으면 2초→4초 지수 백오프로 다시 부른다', () => {
  const first = retryPlan({ status: 503, raw: '{"error":{"code":503}}', attempt: 1, maxAttempts: 3 });
  assert.equal(first.retry, true);
  assert.equal(first.reason, 'backoff');
  assert.equal(first.delayMs, 2000);
  const second = retryPlan({ status: 503, raw: '{"error":{"code":503}}', attempt: 2, maxAttempts: 3 });
  assert.equal(second.delayMs, 4000);
});

test('재시도를 다 쓰면 다음 모델로 넘긴다', () => {
  const plan = retryPlan({ status: 503, raw: '{}', attempt: 3, maxAttempts: 3 });
  assert.equal(plan.retry, false);
  assert.equal(plan.failover, true);
  assert.equal(plan.reason, 'retries-used');
});

test('기다릴 시간은 최대 65초를 넘지 않는다', () => {
  const plan = retryPlan({ status: 429, headers: { 'retry-after': '60' }, raw: '', attempt: 1, maxAttempts: 3 });
  assert.equal(plan.delayMs, 60000);
  const capped = retryPlan({ status: 429, raw: '', attempt: 5, maxAttempts: 9, baseDelayMs: 90000 });
  assert.ok(capped.delayMs <= 65000, capped.delayMs);
});

test('400·404 같은 오류는 되돌이 대상이 아니다', () => {
  for (const status of [400, 401, 403, 404]) {
    const plan = retryPlan({ status, raw: '{"error":{"code":' + status + '}}' });
    assert.equal(plan.retry, false);
    assert.equal(plan.failover, false);
    assert.equal(plan.reason, 'fatal');
  }
});

test('GeminiPacer: 첫 호출은 기다리지 않고, 간격을 실제로 채운다', async () => {
  let clock = 1000000;
  const slept = [];
  const pacer = new GeminiPacer({
    now: () => clock,
    sleep: async (ms) => {
      slept.push(ms);
      clock += ms;
    },
  });
  assert.equal(await pacer.waitTurn(4000), 0);
  clock += 1000; // 1초 뒤 두 번째 호출
  assert.equal(await pacer.waitTurn(4000), 3000);
  assert.deepEqual(slept, [3000]);
  clock += 4000; // 간격을 이미 넘겼으면 기다리지 않는다
  assert.equal(await pacer.waitTurn(4000), 0);
  assert.equal(pacer.waits, 1);
});

test('GeminiPacer: 간격 0 이면 절대 기다리지 않는다', async () => {
  const slept = [];
  const pacer = new GeminiPacer({ now: () => 5000, sleep: async (ms) => slept.push(ms) });
  await pacer.waitTurn(0);
  await pacer.waitTurn(0);
  assert.deepEqual(slept, []);
});

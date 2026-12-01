/**
 * 제미나이 REST 호출의 429·503 되돌이 — 브릿지(server.mjs)가 fetch 를 부를 때의 결정만 모아 둔다.
 *
 * 실제로 난 문제 (2026-12-01, 윈도우 PC 터미널·새벽 로그 tmx3m7poha449):
 *   429 `Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_requests`
 *   503 서버 과부하
 *   → 배치 3개가 연속으로 실패하면 교차검수가 제미나이만 통째로 멈췄다. 기다렸다 다시 부르는 길이 없었다.
 *
 * 구글은 429 본문에 `"retryDelay": "23s"`(google.rpc.RetryInfo)를, 또는 `Retry-After` 헤더를 붙여
 * "몇 초 뒤에 다시 오라"고 알려 준다. 이 모듈이 그 값을 읽어
 *   · 기다리면 풀리는 것(분당 RPM·잠깐의 과부하) → 실제로 기다렸다 같은 모델로 다시 부른다
 *   · 기다려도 안 되는 것(일일/모델 할당량, 60초 넘는 대기 요구, 재시도 소진) → 다음 모델 후보로 넘긴다
 * 로 나눈다. 네트워크는 만지지 않는다 — 여기서는 '얼마나 기다릴지·어디로 넘어갈지'만 정한다.
 */

/**
 * 기본 모델이 429/503/404 로 막혔을 때 차례로 시도할 후보 (GEMINI_MODEL 을 직접 지정하면 쓰지 않는다)
 *
 * 2026-12-02 에 Google AI Studio 문서(deprecations · models)로 하나씩 확인해, 지금 실제로 살아 있는
 * 모델만 남겼다. 이전 목록의 마지막 두 개는 이미 구글이 내린 모델이라 부를 때마다 404 만 돌아왔다.
 *   · 살아 있음  gemini-3.8-flash(2026-09-02) · gemini-3.6-flash(2026-07-21) ·
 *                gemini-3.5-flash-lite(2026-07-21) · gemini-3.1-flash-lite(2027-05-07 까지) ·
 *                gemini-3-flash-preview
 *   · 2026-06-01 종료 → 404  gemini-2.0-flash · gemini-2.0-flash-lite  (이전 후보 목록의 꼬리)
 *   · 2026-12-01 종료  gemini-2.5-flash — 지금은 부르면 gemini-3.5-flash-lite 로 자동 연결된다
 *   · 별칭은 같은 할당량으로 자동 연결되므로 후보에 넣어도 한도가 늘지 않는다
 *       gemini-3.7-flash → gemini-3.8-flash · gemini-3.5-flash → gemini-3.6-flash
 *     (gemini-3-flash 라는 이름은 없다 — Gemini 3 Flash 의 실제 주소는 gemini-3-flash-preview)
 */
export const GEMINI_MODEL_FALLBACKS = [
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3-flash-preview',
];

/** 구글이 완전히 내려 버린 모델 — GEMINI_MODEL 로 지정해도 404 만 돌아오므로 후보 순환으로 되돌린다 */
export const RETIRED_MODEL_IDS = new Set([
  'gemini-2.0-flash',
  'gemini-2.0-flash-001',
  'gemini-2.0-flash-lite',
  'gemini-2.0-flash-lite-001',
]);

/** 다시 불러 볼 가치가 있는 응답 (429 무료 티어 한도 · 5xx 과부하) */
export const RETRY_STATUSES = [429, 500, 502, 503, 504];

/** 이번 호출에서 시도할 모델 목록 — 첫 번째가 요청한 모델, 뒤는 막혔을 때 넘어갈 다음 후보 */
export function geminiModelChain(requested, { explicit = '' } = {}) {
  const want = String(requested ?? '').trim();
  const pinned = String(explicit ?? '').trim();
  // 직접 지정했더라도 구글이 내린 모델이면 그대로 부르면 404 만 돌아온다 — 후보 순환으로 되돌린다
  if (pinned && !RETIRED_MODEL_IDS.has(pinned)) return [want];
  return [want, ...GEMINI_MODEL_FALLBACKS.filter((m) => m !== want)];
}

/* ── 모델이 아예 없는 응답(404 · 모델을 가리키는 400) 판별 ──
 *
 * 2026-12-02 새벽 2차 교차검수에서 실제로 난 오류:
 *   404 NOT_FOUND: This model models/gemini-2.0-flash is no longer available. Please update your code to use
 *   a newer model for the latest features and improvements.
 * 404 뿐 아니라, v1beta 에서 모델 이름이 틀리면 400 INVALID_ARGUMENT 로
 *   "models/gemini-3-flash is not found for API version v1beta …" 처럼 오기도 한다.
 */
const MODEL_GONE_RE = /NOT_FOUND|not\s*found|no longer available|not supported|shut ?down|decommissioned?|unknown model|invalid model|does not exist|unsupported model/i;

/** 실패한 응답이 '이 모델은 없다'인지 — 맞으면 대기 없이 다음 후보 모델로 넘어간다 */
export function modelUnavailable({ status = 0, raw = '' } = {}) {
  const code = Number(status);
  const body = String(raw || '');
  if (!body) return code === 404; // 본문이 잘려 왔어도 404 면 모델 문제로 본다
  if (code === 404) return MODEL_GONE_RE.test(body);
  // 400 은 요청 형식 오류가 대부분이라 '모델'을 가리키는 말이 함께 있을 때만 모델 문제로 본다
  if (code === 400) return /model/i.test(body) && MODEL_GONE_RE.test(body);
  return false;
}

/* ── 모델 후보를 차례로 시도하는 결정 ── */

const SHORT_MODEL = (m) => String(m || '').replace(/^models\//, '').replace(/^gemini-/, '');
const REASON_LABEL = { missing: '없음', exhausted: '한도', error: '오류' };

/** 시도 기록 한 줄 — 예: `3.8-flash 404(없음)` */
export function modelTrialLabel(t) {
  return `${SHORT_MODEL(t?.model)} ${t?.status ?? ''}(${REASON_LABEL[t?.reason] || '오류'})`.replace(/\s+/g, ' ');
}

/**
 * 모델 후보를 앞에서부터 시도하고, '모델 없음(404·400)'·'한도·과부하(429·503)' 로 막히면 다음 후보로 넘어간다.
 * 다른 오류(네트워크·JSON 등)는 그 자리에서 그대로 올린다.
 *
 * 마지막 후보까지 막히면, 마지막 모델의 404 가 진짜 원인(예: 일일 한도 소진)을 가리지 않도록
 * 시도한 후보를 한 줄로 모아 메시지 앞에 붙인다.
 */
export async function runWithModelFallback(models, attempt, { onSkip = () => {} } = {}) {
  const tried = [];
  let lastError = null;
  for (let i = 0; i < models.length; i += 1) {
    const model = models[i];
    try {
      return { model, value: await attempt(model), tried };
    } catch (err) {
      const reason = err?.modelMissing ? 'missing' : err?.modelExhausted ? 'exhausted' : '';
      tried.push({
        model,
        status: err?.status ?? null,
        reason: reason || 'error',
        dailyQuota: !!err?.dailyQuota,
        message: String(err?.message || err),
      });
      lastError = err;
      const next = models[i + 1];
      if (!reason || !next) break;
      onSkip({ model, reason, next, error: err });
    }
  }

  const err = lastError || new Error('Gemini API 실패');
  // '오늘은 어떻게 해도 안 된다' — 후보가 모자라거나(전부 모델 없음) 일일 한도가 꺼졌거나
  const missingAll = tried.length > 0 && tried.every((t) => t.reason === 'missing');
  const quotaAll =
    tried.length > 0 &&
    tried.some((t) => t.dailyQuota) &&
    tried.every((t) => t.dailyQuota || t.reason === 'missing');
  if (tried.length > 1) {
    const head = missingAll ? 'Gemini API 모델 없음' : quotaAll ? 'Gemini API 한도 소진' : 'Gemini API 막힘';
    err.message = `${head} — 후보 전부: ${tried.map(modelTrialLabel).join(' · ')} — 끝: ${String(err.message || '').slice(0, 180)}`;
  }
  err.tried = tried;
  if (quotaAll) {
    err.modelExhausted = true;
    err.quotaAll = true; // 일일 한도가 전부 소진됨 — 배치를 더 돌려도 같은 결과다
  }
  throw err;
}

/** 무료 티어 일일 한도는 태평양 자정에 풀린다 — 그 전까지 같은 모델을 다시 부르지 않도록 날짜 열쇠를 만든다 */
export function pacificDayKey(t = Date.now()) {
  return new Date(Number(t) - 8 * 3600 * 1000).toISOString().slice(0, 10);
}

function headerValue(headers, name) {
  if (!headers) return '';
  const lower = String(name).toLowerCase();
  if (typeof headers.get === 'function') {
    const v = headers.get(name);
    if (v != null && v !== '') return String(v);
    const v2 = headers.get(lower);
    if (v2 != null && v2 !== '') return String(v2);
  }
  if (typeof headers.forEach === 'function') {
    let found = '';
    headers.forEach((v, k) => {
      if (String(k).toLowerCase() === lower && v != null && v !== '') found = String(v);
    });
    if (found) return found;
  }
  for (const k of Object.keys(headers)) {
    if (k.toLowerCase() === lower && headers[k] != null) return String(headers[k]);
  }
  return '';
}

/** "23s" · "23.5s" · "23" → ms (해석 못 하면 null) */
export function parseDelayText(text) {
  const s = String(text ?? '').trim();
  if (!s) return null;
  const sec = s.match(/(\d+(?:\.\d+)?)\s*(?:s|sec|secs|seconds?)\b/i);
  if (sec) return Math.round(Number(sec[1]) * 1000);
  const bare = s.match(/^(\d+(?:\.\d+)?)$/);
  if (bare) return Math.round(Number(bare[1]) * 1000);
  return null;
}

/**
 * 구글이 알려 준 대기 시간 — `Retry-After` 헤더 → 본문 `retryDelay` → "Please retry in 23.4s" 순.
 * 어느 것도 없으면 null (그때는 지수 백오프로 넘어간다)
 */
export function parseRetryDelayMs({ headers = null, raw = '' } = {}) {
  const fromHeader = parseDelayText(headerValue(headers, 'retry-after'));
  if (fromHeader != null) return fromHeader;
  const body = String(raw || '');
  const delay = body.match(/"?retry[_\s-]?delay"?\s*[:=]\s*"?(\d+(?:\.\d+)?)\s*s/i);
  if (delay) return Math.round(Number(delay[1]) * 1000);
  const retryIn = body.match(/retry\s+in\s+(\d+(?:\.\d+)?)\s*s/i);
  if (retryIn) return Math.round(Number(retryIn[1]) * 1000);
  return null;
}

const DAY_QUOTA_RE = /per\s*[-_ ]?day|perday|\bdaily\b|\brpd\b|requests\s+per\s+day|generate_requests_per_day/i;
const QUOTA_RE = /quota|resource[_\s-]?exhausted|rate\s*limit|too many requests|한도|사용량/i;

/** 429 본문이 '분당'이 아니라 '하루/모델 할당량'을 말하는지 — 기다려도 오늘은 안 풀린다 */
export function isQuotaExhausted({ status = 0, raw = '' } = {}) {
  if (Number(status) !== 429) return false;
  return DAY_QUOTA_RE.test(String(raw || ''));
}

/**
 * 실패한 응답 하나를 받고 무엇을 할지 정한다.
 *
 * 돌려주는 값
 *   retry    : true 면 delayMs 만큼 실제로 기다렸다 같은 모델을 다시 부른다
 *   failover : true 면 기다리지 않고 다음 모델 후보로 넘긴다 (기다려도 안 풀리는 경우)
 *   reason   : 'told'(구글이 알려준 시간) · 'backoff'(지수 백오프) · 'quota'(일일 할당량)
 *              · 'too-long'(60초 넘는 대기 요구) · 'retries-used'(재시도 소진) · 'fatal'(되돌이 대상 아님)
 */
export function retryPlan({
  status,
  headers = null,
  raw = '',
  attempt = 1,
  maxAttempts = 3,
  maxDelayMs = 65000,
  baseDelayMs = 2000,
} = {}) {
  const code = Number(status);
  const cap = Number(maxDelayMs) > 0 ? Number(maxDelayMs) : 65000;
  if (!RETRY_STATUSES.includes(code)) return { retry: false, failover: false, delayMs: 0, reason: 'fatal', told: null };

  const body = String(raw || '');
  const told = parseRetryDelayMs({ headers, raw: body });
  const quota = isQuotaExhausted({ status: code, raw: body });
  if (quota) return { retry: false, failover: true, delayMs: 0, reason: 'quota', told };
  if (told != null && told > cap) return { retry: false, failover: true, delayMs: 0, reason: 'too-long', told };
  if (attempt >= maxAttempts) return { retry: false, failover: true, delayMs: 0, reason: 'retries-used', told };
  // 429 인데 얼마나 기다려야 하는지 알려 주지 않고 할당량 이야기만 하면 짧은 기다리기로는 안 풀린다
  if (code === 429 && told == null && QUOTA_RE.test(body)) {
    return { retry: false, failover: true, delayMs: 0, reason: 'quota', told };
  }

  const base = Math.max(1000, Number(baseDelayMs) || 2000);
  const backoff = base * 2 ** Math.max(0, attempt - 1);
  const want = told != null ? told : backoff;
  const delayMs = Math.max(1000, Math.min(cap, want));
  return { retry: true, failover: false, delayMs, reason: told != null ? 'told' : 'backoff', told };
}

/**
 * 제미나이 호출 사이 최소 간격(RPM 보호). 첫 호출은 기다리지 않고, 그 뒤로는 마지막 호출 시각에서
 * intervalMs 가 지날 때까지 실제로 기다린다. (46배치를 쉬지 않고 몰아치면 무료 티어 RPM 에 걸린다)
 */
export class GeminiPacer {
  constructor({ now = () => Date.now(), sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) } = {}) {
    this.now = now;
    this.sleep = sleep;
    this.lastAt = 0;
    this.waits = 0;
  }

  /** 간격을 채우고 호출 시각을 기록한다 — 실제로 기다린 ms 를 돌려준다 */
  async waitTurn(intervalMs = 0) {
    const gap = Number(intervalMs) > 0 ? Number(intervalMs) : 0;
    let waited = 0;
    if (gap > 0 && this.lastAt) {
      const remain = this.lastAt + gap - this.now();
      if (remain > 0) {
        waited = remain;
        await this.sleep(remain);
      }
    }
    this.lastAt = this.now();
    if (waited > 0) this.waits += 1;
    return waited;
  }
}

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

/** 기본 모델이 429/503/404 로 막혔을 때 차례로 시도할 후보 (GEMINI_MODEL 을 직접 지정하면 쓰지 않는다) */
export const GEMINI_MODEL_FALLBACKS = [
  'gemini-3.8-flash',
  'gemini-3-flash',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
];

/** 다시 불러 볼 가치가 있는 응답 (429 무료 티어 한도 · 5xx 과부하) */
export const RETRY_STATUSES = [429, 500, 502, 503, 504];

/** 이번 호출에서 시도할 모델 목록 — 첫 번째가 요청한 모델, 뒤는 막혔을 때 넘어갈 다음 후보 */
export function geminiModelChain(requested, { explicit = '' } = {}) {
  if (String(explicit ?? '').trim()) return [requested];
  return [requested, ...GEMINI_MODEL_FALLBACKS.filter((m) => m !== requested)];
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

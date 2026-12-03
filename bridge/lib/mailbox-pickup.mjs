#!/usr/bin/env node
/**
 * 우체통 지시를 "지금 집을지" 정하는 순수 함수 (bridge/lib/mailbox-pickup.mjs)
 *
 * 왜 따로 두나 (2026-12-04):
 *   브릿지 v1.7.0 부터는 `bridge/sync/pending/` 지시를, 결과가 이미 있어도
 *   **다른 모드로 잘못 끝났으면 다시 집습니다**. (구버전이 `claude-exec` 를 모른 채
 *   일반 3단계로 돌려 `done` 을 찍은 경우) 그 판단이 틀리면 3시간짜리 영상 작업이
 *   두 번 돌거나, 반대로 영원히 다시 돌지 않습니다. 그래서 판단만 떼어 시험합니다.
 *
 *  · prior   : 이 PC 의 처리 기록(`bridge/sync/.state.json` 의 processed[id])
 *  · outbox  : 원격 결과 파일의 { status, mode }
 *  · wantMode: 지시가 요구하는 모드 (normalizeMode 결과)
 *  · runningHere: 이 브릿지 프로세스가 지금 그 작업을 돌리고 있는지
 *
 * 반환값
 *  · 'run'            : 작업을 만든다
 *  · 'skip'           : 기록 없이 건너뛴다
 *  · 'skip-record'    : 결과가 이미 있다 — 처리 기록만 남기고 건너뛴다
 *  · 'skip-rechecked' : 이미 처리한 id — 한 번 더 확인했고 그대로 둔다
 */

/**
 * @param {{ prior?: {taskId?: string|null, status?: string, rechecked?: boolean}|null,
 *           outbox?: {status?: string, mode?: string|null}|null,
 *           wantMode?: string|null, runningHere?: boolean }} input
 * @returns {'run'|'skip'|'skip-record'|'skip-rechecked'}
 */
export function decidePickup({ prior, outbox, wantMode, runningHere } = {}) {
  const want = wantMode || null;
  const modeOf = (o) => (o && o.mode ? o.mode : null);
  const finished = (o) => !!o && (o.status === 'done' || o.status === 'error');

  if (!prior) {
    if (!outbox) return 'run';
    if (finished(outbox)) {
      const same = modeOf(outbox) === want;
      return same || !want ? 'skip-record' : 'run';
    }
    if (outbox.status === 'running' || outbox.status === 'queued') {
      // 이 프로세스가 돌리는 작업이 아니면 (브릿지 재시작) 다시 집는다
      return runningHere ? 'skip-record' : 'run';
    }
    return 'run';
  }

  if (!outbox) return 'skip';
  if (finished(outbox)) {
    const same = modeOf(outbox) === want;
    if (same || !want) return 'skip-rechecked';
    return 'run';
  }
  if (outbox.status === 'running' || outbox.status === 'queued') {
    return runningHere ? 'skip-rechecked' : 'run';
  }
  return 'skip';
}

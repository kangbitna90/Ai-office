import test from 'node:test';
import assert from 'node:assert/strict';
import { decidePickup } from './mailbox-pickup.mjs';

test('처음 보는 지시 — 결과가 없으면 실행', () => {
  assert.equal(decidePickup({ prior: null, outbox: null, wantMode: null }), 'run');
  assert.equal(decidePickup({ prior: null, outbox: null, wantMode: 'claude-exec' }), 'run');
});

test('처음 보는 지시 — 같은 모드로 끝난 결과가 있으면 기록만', () => {
  assert.equal(
    decidePickup({ prior: null, outbox: { status: 'done', mode: null }, wantMode: null }),
    'skip-record',
  );
  assert.equal(
    decidePickup({ prior: null, outbox: { status: 'error', mode: 'claude-exec' }, wantMode: 'claude-exec' }),
    'skip-record',
  );
});

test('처음 보는 지시 — 구버전이 다른 모드로 끝냈으면 다시 실행', () => {
  // v1.6.0 이 `claude-exec` 를 모른 채 일반 3단계로 돌린 경우: 결과 mode 는 null
  assert.equal(
    decidePickup({ prior: null, outbox: { status: 'done', mode: null }, wantMode: 'claude-exec' }),
    'run',
  );
  assert.equal(
    decidePickup({ prior: null, outbox: { status: 'done', mode: 'debate' }, wantMode: 'claude-exec' }),
    'run',
  );
});

test('이미 처리한 id — 같은 모드면 그대로 둔다', () => {
  assert.equal(
    decidePickup({ prior: { status: 'done' }, outbox: { status: 'done', mode: 'claude-exec' }, wantMode: 'claude-exec' }),
    'skip-rechecked',
  );
  // 정상 작업(모드 없음)도 그대로
  assert.equal(decidePickup({ prior: { status: 'done' }, outbox: { status: 'done', mode: null }, wantMode: null }), 'skip-rechecked');
});

test('이미 처리한 id — 모드가 다르면 다시 실행 (브릿지 재시작 뒤 복구)', () => {
  assert.equal(
    decidePickup({
      prior: { status: 'done', taskId: 't1' },
      outbox: { status: 'done', mode: null },
      wantMode: 'claude-exec',
    }),
    'run',
  );
});

test('이미 처리한 id — 결과 파일이 없으면 건드리지 않는다', () => {
  assert.equal(decidePickup({ prior: { status: 'done' }, outbox: null, wantMode: 'claude-exec' }), 'skip');
});

test('도는 중 — 이 브릿지가 돌리는 작업이면 기다린다', () => {
  assert.equal(
    decidePickup({
      prior: { status: 'running', taskId: 't1' },
      outbox: { status: 'running', mode: 'claude-exec' },
      wantMode: 'claude-exec',
      runningHere: true,
    }),
    'skip-rechecked',
  );
});

test('도는 중 — 이 프로세스에 없는 작업이면(브릿지 재시작) 다시 집는다', () => {
  assert.equal(
    decidePickup({
      prior: { status: 'running', taskId: 't1' },
      outbox: { status: 'running', mode: 'claude-exec' },
      wantMode: 'claude-exec',
      runningHere: false,
    }),
    'run',
  );
});

test('처음 보는 지시인데 원격이 running — 돌리는 곳이 없으면 다시 집는다', () => {
  assert.equal(
    decidePickup({ prior: null, outbox: { status: 'running', mode: 'claude-exec' }, wantMode: 'claude-exec' }),
    'run',
  );
  assert.equal(
    decidePickup({
      prior: null,
      outbox: { status: 'running', mode: 'claude-exec' },
      wantMode: 'claude-exec',
      runningHere: true,
    }),
    'skip-record',
  );
});

test('알 수 없는 상태는 건너뛴다', () => {
  assert.equal(
    decidePickup({ prior: { status: 'done' }, outbox: { status: 'unreadable', mode: null }, wantMode: 'claude-exec' }),
    'skip',
  );
});

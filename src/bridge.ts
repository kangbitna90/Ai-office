import type { AgentId, BridgeHealth, BridgeRunOptions, BridgeTaskResult, Deliverable } from './types';

const AGENT_IDS: AgentId[] = ['hoshi', 'gemini', 'gpt', 'claude'];

interface Endpoints {
  http: string;
  ws: string;
}

function endpointsFor(raw: string): Endpoints {
  let s = raw.trim();
  if (!s) s = 'localhost:3456';
  if (!/^[a-z]+:\/\//i.test(s)) s = `http://${s}`;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    u = new URL('http://localhost:3456');
  }
  const http = `${u.protocol === 'https:' ? 'https' : 'http'}://${u.host}`;
  const ws = `${u.protocol === 'https:' ? 'wss' : 'ws'}://${u.host}`;
  return { http, ws };
}

async function fetchJson<T>(url: string, init: RequestInit = {}, timeoutMs = 4000): Promise<T> {
  const ctl = new AbortController();
  const timer = window.setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: ctl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

export class BridgeClient {
  url: string;
  mode: 'demo' | 'connecting' | 'live' = 'demo';
  health: BridgeHealth | null = null;
  private lastError = '';

  constructor(saved?: string | null) {
    this.url = saved || BridgeClient.defaultUrl();
  }

  static defaultUrl(): string {
    if (typeof window !== 'undefined' && window.location.port === '3456') return window.location.origin;
    return 'http://localhost:3456';
  }

  get endpoints(): Endpoints {
    return endpointsFor(this.url);
  }

  get error(): string {
    return this.lastError;
  }

  async connect(raw?: string): Promise<{ ok: boolean; health?: BridgeHealth; error?: string }> {
    if (raw) this.url = raw;
    this.mode = 'connecting';
    this.lastError = '';
    try {
      const health = await fetchJson<BridgeHealth>(`${this.endpoints.http}/api/health`, {}, 3500);
      if (!health || health.ok !== true) throw new Error('브릿지 응답이 올바르지 않아요');
      this.health = health;
      this.mode = 'live';
      return { ok: true, health };
    } catch (err) {
      this.mode = 'demo';
      this.health = null;
      this.lastError = err instanceof Error ? err.message : String(err);
      return { ok: false, error: this.lastError };
    }
  }

  disconnect(): void {
    this.mode = 'demo';
    this.health = null;
  }

  /** 다시 연결하지 않고 상태만 새로 읽는다 (우체통 동기화 상태 확인용) */
  async refreshHealth(): Promise<BridgeHealth | null> {
    if (this.mode !== 'live') return this.health;
    try {
      const health = await fetchJson<BridgeHealth>(`${this.endpoints.http}/api/health`, {}, 3500);
      if (health && health.ok === true) this.health = health;
    } catch {
      /* keep the last known health */
    }
    return this.health;
  }

  async runTask(
    prompt: string,
    title?: string,
    onLog?: (agent: string, text: string) => void,
    onStep?: (text: string) => void,
    options: BridgeRunOptions = {},
  ): Promise<Deliverable> {
    const { http } = this.endpoints;
    const created = await fetchJson<{ ok: boolean; id: string }>(
      `${http}/api/task`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          title,
          skipAgents: options.skipAgents ?? [],
          activeAgents: options.activeAgents,
          mode: options.mode,
        }),
      },
      8000,
    );
    if (!created.id) throw new Error('작업 id를 받지 못했어요');
    onLog?.('system', '로컬 브릿지에서 CLI 실행을 시작했습니다');
    return this.poll(created.id, onLog, onStep);
  }

  async runRevision(
    taskId: string,
    instruction: string,
    onLog?: (agent: string, text: string) => void,
    onStep?: (text: string) => void,
    options: BridgeRunOptions = {},
  ): Promise<Deliverable> {
    const { http } = this.endpoints;
    const created = await fetchJson<{ ok: boolean; id: string }>(
      `${http}/api/task/${taskId}/revision`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instruction,
          skipAgents: options.skipAgents ?? [],
          activeAgents: options.activeAgents,
          mode: options.mode,
        }),
      },
      8000,
    );
    if (!created.id) throw new Error('수정 작업 id를 받지 못했어요');
    onLog?.('system', '수정 지시를 로컬 CLI로 다시 실행합니다');
    return this.poll(created.id, onLog, onStep);
  }

  private async poll(
    id: string,
    onLog?: (agent: string, text: string) => void,
    onStep?: (text: string) => void,
  ): Promise<Deliverable> {
    const { http } = this.endpoints;
    const started = Date.now();
    let seen = 0;
    // two CLI stages can each run up to CLI_TIMEOUT (4 min): allow 12 min
    while (Date.now() - started < 12 * 60 * 1000) {
      await new Promise((r) => window.setTimeout(r, 1300));
      const task = await fetchJson<BridgeTaskResult>(`${http}/api/task/${id}`, {}, 8000);
      for (let i = seen; i < (task.logs?.length ?? 0); i++) {
        const entry = task.logs[i];
        onLog?.(entry.agent || 'system', entry.text);
      }
      seen = task.logs?.length ?? seen;
      if (task.status === 'done') {
        const d = task.deliverable;
        if (!d) throw new Error('브릿지가 결과물을 보내지 않았어요');
        const author = AGENT_IDS.includes(d.author as AgentId) ? (d.author as AgentId) : 'claude';
        return {
          id: task.id,
          taskId: 'bridge',
          title: d.title,
          body: d.body,
          author,
          version: 1,
          createdAt: Date.now(),
          revisions: [],
        };
      }
      if (task.status === 'error') {
        throw new Error(task.error || '브릿지 작업이 실패했어요');
      }
      const running = task.logs?.[task.logs.length - 1]?.text;
      if (running) onStep?.(running);
    }
    throw new Error('브릿지 응답 시간이 초과됐어요');
  }
}

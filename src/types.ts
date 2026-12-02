export type AgentId = 'hoshi' | 'gemini' | 'gpt' | 'claude';

export type Pose =
  | 'idle'
  | 'walk'
  | 'type'
  | 'cook'
  | 'think'
  | 'listen'
  | 'talk'
  | 'rest'
  | 'coffee'
  | 'cheer'
  | 'bow'
  | 'present';

export interface Vec {
  x: number;
  y: number;
}

export interface AgentDef {
  id: AgentId;
  name: string;
  short: string;
  role: string;
  tag: string;
  emojiFallback: string;
  color: string;
  color2: string;
  home: Vec;
  desk: Vec;
  idleSpot: Vec;
  loungeSpot?: Vec;
  /** name tag width hint */
  zone: string;
}

export interface Deliverable {
  id: string;
  taskId: string;
  title: string;
  body: string;
  author: AgentId;
  version: number;
  createdAt: number;
  revisions: string[];
}

export type TaskKind = 'kanji-crosscheck' | 'kanji-pic-crosscheck' | 'debate';

export interface TaskPreset {
  id: string;
  chip: string;
  label: string;
  prompt: string;
  kind?: TaskKind;
}

export interface LogEntry {
  id: string;
  ts: number;
  agent: AgentId | 'system';
  text: string;
  key?: boolean;
}

export interface FlowStep {
  agent: AgentId;
  /** spoken when the task is handed over */
  assign: string;
  /** spoken when the piece of work is done */
  done: string;
  log: string;
  workMs: number;
  /** what the worker is doing on their screen */
  workLabel: string;
  /** work somewhere other than the desk (e.g. the meeting table) */
  seat?: Vec;
}

export interface TaskDef {
  id: string;
  label: string;
  prompt: string;
  /** Hoshi's opening line when the order arrives */
  intro: string;
  /** Hoshi's line when the finished work comes back */
  report: string;
  steps: FlowStep[];
  deliverable: { title: string; body: string };
  /** special collaboration shape (e.g. Gemini × ChatGPT cross-check) */
  kind?: TaskKind;
}

export type BridgeMode = 'demo' | 'connecting' | 'live';

export interface BridgeAgentStatus {
  installed: boolean;
  version?: string;
  detail?: string;
  /** 'api' = Gemini REST API 직접 호출, 'cli' = gemini CLI, 'none' = 없음 */
  mode?: 'api' | 'cli' | 'none';
  model?: string;
}

export interface BridgeHealth {
  ok: boolean;
  version?: string;
  platform?: string;
  cwd?: string;
  outDir?: string;
  clis?: {
    claude?: BridgeAgentStatus;
    gemini?: BridgeAgentStatus;
    openai?: { installed: boolean; model?: string; detail?: string };
  };
  /** GitHub 공용 우체통 (피쿠리 ↔ PC) 상태 */
  sync?: {
    enabled: boolean;
    mode: 'token' | 'git' | 'none';
    repo?: string;
    branch?: string;
    lastSyncAt?: string | null;
    lastCheckAt?: string | null;
    lastError?: string | null;
    pending?: number;
    reason?: string | null;
  };
}

export interface BridgeTaskResult {
  id: string;
  status: 'queued' | 'running' | 'done' | 'error';
  prompt: string;
  logs: { ts: number; agent: string; text: string }[];
  deliverable?: { title: string; body: string; author?: string };
  skipped?: string[];
  error?: string;
}

export interface BridgeRunOptions {
  /** agents the office wants left out (e.g. ['claude'] when its limit is reached) */
  skipAgents?: AgentId[];
  activeAgents?: AgentId[];
  /** cross-check preset the bridge should prompt for */
  mode?: TaskKind;
}

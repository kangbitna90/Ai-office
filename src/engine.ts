import { AGENTS, buildFreeformTask, makeDeliverable, reviseDeliverable, skipNote } from './data';
import { drawAgent, type AgentView } from './characters';
import {
  BANQUET,
  buildWorld,
  drawRoom,
  drawServingTray,
  SEATS,
  TABLES,
  WORLD_H,
  WORLD_W,
  ZONE_BY_ID,
  type WorldItem,
} from './world';
import type { AgentId, Deliverable, Pose, TaskDef, Vec } from './types';

type Ctx = CanvasRenderingContext2D;

export type StatusState = 'idle' | 'work' | 'review' | 'rest';

export interface EngineHooks {
  onLog: (agent: AgentId | 'system', text: string, key?: boolean) => void;
  onStatus: (id: AgentId, text: string, state: StatusState) => void;
  onTaskState: (state: 'idle' | 'running' | 'review' | 'done', label?: string) => void;
  onDeliverable: (d: Deliverable, reopened: boolean) => void;
  onToast: (text: string, tone?: 'good' | 'warn' | 'info') => void;
  onBusy: (busy: boolean) => void;
  onCamera: (following: boolean) => void;
}

interface Bubble {
  text: string;
  tone: 'normal' | 'assign' | 'report';
  until: number;
  shownAt: number;
}

interface AgentRt {
  id: AgentId;
  pos: Vec;
  facing: 1 | -1;
  pose: Pose;
  path: Vec[];
  speed: number;
  walkPhase: number;
  bubble: Bubble | null;
  showHand: boolean;
  seated: boolean;
  /** 1인 상차림 tray held in both hands */
  carryTray: boolean;
  statusText: string;
  statusState: StatusState;
  onArrive: (() => void) | null;
  idlePose: Pose;
}

interface ServedTray {
  owner: AgentId;
  x: number;
  y: number;
  /** draw order — just after the table it sits on */
  sort: number;
}

interface Confetti {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  color: string;
  life: number;
  size: number;
}

interface Mote {
  x: number;
  y: number;
  r: number;
  sp: number;
  ph: number;
}

const COLORS = ['#e8b34a', '#2f5bd0', '#12a594', '#d97757', '#7c6bb0', '#5f9b76', '#ffd977'];

/** where the finished tray is presented, in front of the 연회석 table */
const PRESENT_SPOT: Vec = { x: 566, y: 714 };

const XS = [120, 430, 640, 830, 1170];
const YS = [314, 470, 700, 772];

function nodePos(i: number): Vec {
  const yi = Math.floor(i / XS.length);
  const xi = i % XS.length;
  return { x: XS[xi], y: YS[yi] };
}

const NODE_COUNT = XS.length * YS.length;
const NODES = Array.from({ length: NODE_COUNT }, (_, i) => nodePos(i));

function neighbours(i: number): number[] {
  const xi = i % XS.length;
  const yi = Math.floor(i / XS.length);
  const out: number[] = [];
  if (xi > 0) out.push(i - 1);
  if (xi < XS.length - 1) out.push(i + 1);
  if (yi > 0) out.push(i - XS.length);
  if (yi < YS.length - 1) out.push(i + XS.length);
  return out;
}

const NODE_DIST: number[][] = [];
const NODE_NEXT: number[][] = [];
for (let src = 0; src < NODE_COUNT; src++) {
  const dist = new Array<number>(NODE_COUNT).fill(Infinity);
  const next = new Array<number>(NODE_COUNT).fill(-1);
  dist[src] = 0;
  const q = [src];
  while (q.length) {
    const cur = q.shift()!;
    for (const n of neighbours(cur)) {
      if (dist[n] !== Infinity) continue;
      dist[n] = dist[cur] + Math.hypot(NODES[n].x - NODES[cur].x, NODES[n].y - NODES[cur].y);
      next[n] = cur;
      q.push(n);
    }
  }
  NODE_DIST.push(dist);
  NODE_NEXT.push(next);
}

function nodePath(from: number, to: number): number[] {
  if (from === to) return [from];
  const out = [from];
  let cur = from;
  let guard = 0;
  while (cur !== to && guard++ < 40) {
    let bestN = -1;
    let bestRemain = Infinity;
    for (const n of neighbours(cur)) {
      if (NODE_DIST[n][to] + 0.001 < bestRemain) {
        bestRemain = NODE_DIST[n][to];
        bestN = n;
      }
    }
    if (bestN < 0) break;
    out.push(bestN);
    cur = bestN;
  }
  return out;
}

function bestRoute(start: Vec, via: Vec): Vec[] {
  let bestCost = Infinity;
  let bestSeq: number[] = [];
  for (let a = 0; a < NODE_COUNT; a++) {
    const da = Math.hypot(NODES[a].x - start.x, NODES[a].y - start.y);
    if (da > bestCost) continue;
    for (let b = 0; b < NODE_COUNT; b++) {
      const db = Math.hypot(NODES[b].x - via.x, NODES[b].y - via.y);
      const cost = da + NODE_DIST[a][b] + db;
      if (cost < bestCost) {
        bestCost = cost;
        bestSeq = nodePath(a, b);
      }
    }
  }
  return bestSeq.map((i) => NODES[i]);
}

let uid = 0;
const nextId = () => `d${Date.now().toString(36)}${(uid++).toString(36)}`;

export class OfficeEngine {
  private canvas: HTMLCanvasElement;
  private ctx: Ctx;
  private hooks: EngineHooks;
  private world: WorldItem[];
  private agents: Record<AgentId, AgentRt>;
  private dpr = 1;
  private cssW = 0;
  private cssH = 0;

  private scale = 1;
  private cx = WORLD_W / 2;
  private cy = WORLD_H / 2;
  private offsetX = 0;
  private offsetY = 0;
  private following = false;
  private focus: AgentId = 'hoshi';

  private last = 0;
  private timers: { at: number; res: () => void }[] = [];
  private busy = false;
  private lounging = false;
  private sceneFocus: AgentId | null = null;
  private loungeTimer = 0;
  private ambientTimer = 0;
  private motes: Mote[] = [];
  private confetti: Confetti[] = [];
  private trays: ServedTray[] = [];
  private reviewResolve: ((v: 'approve' | { revise: string }) => void) | null = null;
  private dragState: { x: number; y: number; cx: number; cy: number; moved: boolean } | null = null;
  currentDeliverable: Deliverable | null = null;
  /** leave Claude out of every collaboration (usage-limit mode) */
  private skipClaude = false;

  constructor(canvas: HTMLCanvasElement, hooks: EngineHooks) {
    this.canvas = canvas;
    this.hooks = hooks;
    const c = canvas.getContext('2d', { alpha: true });
    if (!c) throw new Error('canvas 2d context unavailable');
    this.ctx = c;
    this.world = buildWorld();
    this.agents = {} as Record<AgentId, AgentRt>;
    const starts: Record<AgentId, Vec> = {
      hoshi: { x: 253, y: 482 },
      gemini: { x: 253, y: 742 },
      gpt: { x: 953, y: 742 },
      claude: { x: 953, y: 482 },
    };
    (Object.keys(AGENTS) as AgentId[]).forEach((id) => {
      this.agents[id] = {
        id,
        pos: { ...starts[id] },
        facing: id === 'hoshi' ? 1 : id === 'claude' ? -1 : 1,
        pose: 'idle',
        path: [],
        speed: 192,
        walkPhase: 0,
        bubble: null,
        showHand: false,
        seated: false,
        carryTray: false,
        statusText: id === 'hoshi' ? '대표님 주문 대기 중' : '대기 중 · 식탁',
        statusState: 'idle',
        onArrive: null,
        idlePose: 'idle',
      };
    });
    this.motes = Array.from({ length: 26 }, (_, i) => ({
      x: 40 + Math.random() * (WORLD_W - 80),
      y: 140 + Math.random() * (WORLD_H - 220),
      r: 0.7 + Math.random() * 1.6,
      sp: 4 + Math.random() * 10,
      ph: i * 1.7,
    }));
    this.resize();
    this.bindInput();
    this.last = performance.now();
    requestAnimationFrame(this.loop);
    this.greet();
  }

  /* ── lifecycle ── */
  private greet(): void {
    this.hooks.onStatus('hoshi', '대표님 주문 대기 중', 'idle');
    window.setTimeout(() => {
      if (this.busy) return;
      this.say('hoshi', '대표님, 오늘은 어떤 주문부터 시작할까요?', 'normal', 4600);
    }, 1400);
    this.loungeTimer = performance.now() + 26000;
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.cssW = rect.width;
    this.cssH = rect.height;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.width = Math.round(this.cssW * this.dpr);
    this.canvas.height = Math.round(this.cssH * this.dpr);
    this.updateCamera(0, true);
  }

  private layout(): { x: number; y: number; w: number; h: number; mobile: boolean } {
    const mobile = window.innerWidth < 900;
    const top = mobile ? 116 : 86;
    const bottomReserve = mobile ? 158 : 134;
    const right = mobile ? 8 : 330;
    return {
      x: mobile ? 6 : 10,
      y: top,
      w: Math.max(200, this.cssW - (mobile ? 12 : right + 10)),
      h: Math.max(200, this.cssH - top - bottomReserve),
      mobile,
    };
  }

  private updateCamera(dt: number, snap = false): void {
    const box = this.layout();
    const fitW = box.w / WORLD_W;
    const fitH = box.h / WORLD_H;
    if (box.mobile) {
      const target = Math.max(0.58, Math.min(0.98, (box.h / WORLD_H) * 1.2));
      this.scale = snap ? target : this.scale + (target - this.scale) * 0.2;
      this.following = !this.manualPan;
      const f = this.agents[this.focus];
      const viewW = box.w / this.scale;
      const viewH = box.h / this.scale;
      const tx = Math.max(viewW / 2 - 20, Math.min(WORLD_W - viewW / 2 + 20, f.pos.x));
      const ty = Math.max(viewH / 2, Math.min(WORLD_H - viewH / 2, f.pos.y - 40));
      const k = snap ? 1 : Math.min(1, dt * 4);
      this.cx += (tx - this.cx) * k;
      this.cy += (ty - this.cy) * k;
    } else {
      const target = Math.min(1.18, Math.min(fitW, fitH));
      this.scale = snap ? target : this.scale + (target - this.scale) * 0.2;
      this.following = false;
      this.cx = WORLD_W / 2;
      this.cy = WORLD_H / 2;
    }
    const viewW = box.w / this.scale;
    const viewH = box.h / this.scale;
    this.cx = Math.min(WORLD_W - viewW / 2, Math.max(viewW / 2, this.cx));
    this.cy = Math.min(WORLD_H - viewH / 2, Math.max(viewH / 2, this.cy));
    this.offsetX = box.x + box.w / 2 - this.cx * this.scale;
    this.offsetY = box.y + box.h / 2 - this.cy * this.scale;
    // the room is shorter than the layout box on wide screens: nudge down a touch
    if (!box.mobile) {
      const roomH = WORLD_H * this.scale;
      this.offsetY = box.y + (box.h - roomH) / 2 - 4;
      if (this.offsetY < box.y - 2) this.offsetY = box.y;
    }
  }

  private manualPan = false;

  private bindInput(): void {
    const toWorld = (sx: number, sy: number): Vec => ({
      x: (sx - this.offsetX) / this.scale,
      y: (sy - this.offsetY) / this.scale,
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        /* touch pointers can refuse capture; dragging still works */
      }
      this.dragState = { x: e.clientX, y: e.clientY, cx: this.cx, cy: this.cy, moved: false };
    });

    this.canvas.addEventListener('pointermove', (e) => {
      const d = this.dragState;
      if (!d) return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (Math.abs(dx) + Math.abs(dy) > 7 && this.layout().mobile) {
        d.moved = true;
        this.manualPan = true;
        this.cx = d.cx - dx / this.scale;
        this.cy = d.cy - dy / this.scale;
        this.hooks.onCamera(true);
      }
    });

    const finish = (e: PointerEvent) => {
      const d = this.dragState;
      this.dragState = null;
      if (!d || d.moved) return;
      const p = toWorld(e.clientX, e.clientY);
      this.hitTest(p);
    };
    this.canvas.addEventListener('pointerup', finish);
    this.canvas.addEventListener('pointercancel', () => {
      this.dragState = null;
    });

    window.addEventListener('resize', () => this.resize());
  }

  recenter(): void {
    this.manualPan = false;
    this.hooks.onCamera(false);
  }

  private hitTest(p: Vec): void {
    let hit: AgentRt | null = null;
    let best = Infinity;
    for (const id of Object.keys(this.agents) as AgentId[]) {
      const a = this.agents[id];
      const wide = window.innerWidth < 900 ? 56 : 42;
      const top = a.pos.y - (window.innerWidth < 900 ? 190 : 172);
      if (p.x > a.pos.x - wide && p.x < a.pos.x + wide && p.y > top && p.y < a.pos.y + 14) {
        const score = Math.hypot(p.x - a.pos.x, (p.y - (a.pos.y - 64)) * 1.1) - (a.showHand ? 26 : 0);
        if (score < best) {
          best = score;
          hit = a;
        }
      }
    }
    if (!hit) return;
    if (hit.showHand && this.currentDeliverable) {
      this.hooks.onDeliverable(this.currentDeliverable, true);
    } else {
      this.say(hit.id, this.clickLine(hit), 'normal', 2400);
    }
  }

  private clickLine(a: AgentRt): string {
    if (a.statusState === 'rest') return '잠깐 쉬는 중이에요 ☕';
    if (a.statusState === 'work') return `${a.statusText}… 집중하고 있어요`;
    if (a.id === 'hoshi') return '대표님, 아래에 주문만 내려주세요!';
    return '대기 중이에요. 주문 주시면 뚝배기 바로 올릴게요.';
  }

  /* ── frame loop ── */
  private loop = (now: number): void => {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.update(dt, now);
    this.render(now);
    requestAnimationFrame(this.loop);
  };

  private update(dt: number, now: number): void {
    // timers
    if (this.timers.length) {
      const due = this.timers.filter((t) => t.at <= now);
      if (due.length) {
        this.timers = this.timers.filter((t) => t.at > now);
        due.forEach((t) => t.res());
      }
    }

    for (const id of Object.keys(this.agents) as AgentId[]) {
      const a = this.agents[id];
      if (a.path.length) {
        const target = a.path[0];
        const dx = target.x - a.pos.x;
        const dy = target.y - a.pos.y;
        const dist = Math.hypot(dx, dy);
        const step = a.speed * dt;
        if (dist <= step + 0.5) {
          a.pos = { ...target };
          a.path.shift();
          if (!a.path.length) {
            a.pose = a.idlePose;
            a.walkPhase = 0;
            const cb = a.onArrive;
            a.onArrive = null;
            cb?.();
          }
        } else {
          a.pos.x += (dx / dist) * step;
          a.pos.y += (dy / dist) * step;
          a.pose = 'walk';
          a.walkPhase += dt * 9;
          if (Math.abs(dx) > 0.5) a.facing = dx > 0 ? 1 : -1;
        }
      }
      if (a.bubble && now > a.bubble.until) a.bubble = null;
    }

    if (this.following) {
      this.focus = this.sceneFocus ?? (this.busy || this.lounging ? this.pickFocus() : 'hoshi');
    }
    this.updateCamera(dt);

    // confetti
    if (this.confetti.length) {
      this.confetti = this.confetti.filter((p) => p.life > 0);
      for (const p of this.confetti) {
        p.life -= dt;
        p.vy += 780 * dt;
        p.vx *= 1 - 0.7 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
      }
    }

    // idle → lounge
    if (!this.busy && !this.lounging && this.loungeTimer && now > this.loungeTimer) {
      this.loungeTimer = 0;
      void this.loungeRoutine();
    }

    // ambient chatter
    if (!this.busy && now > this.ambientTimer) {
      this.ambientTimer = now + 26000 + Math.random() * 16000;
      const ids: AgentId[] = ['gemini', 'gpt', 'claude'];
      const a = this.agents[ids[Math.floor(Math.random() * ids.length)]];
      if (!a.bubble && a.pose !== 'rest') {
        const lines = ['화면 정리하는 중이에요.', '자료 하나 더 찾아볼게요.', '다음 지시 기다릴게요!', '커피 한 모금 하고 올게요.'];
        this.say(a.id, lines[Math.floor(Math.random() * lines.length)], 'normal', 2600);
      }
    }
  }

  private bubbleLiftFor(a: AgentRt): number {
    let near = false;
    for (const id of Object.keys(this.agents) as AgentId[]) {
      if (id === a.id) continue;
      const o = this.agents[id];
      if (Math.abs(o.pos.x - a.pos.x) < 76 && Math.abs(o.pos.y - a.pos.y) < 30) {
        near = true;
        break;
      }
    }
    return near ? 26 : 0;
  }

  private pickFocus(): AgentId {
    const moving = (Object.keys(this.agents) as AgentId[]).find((id) => this.agents[id].pose === 'walk');
    if (moving) return moving;
    if (this.currentDeliverable) {
      const a = this.agents[this.currentDeliverable.author];
      if (a.showHand) return a.id;
    }
    const working = (Object.keys(this.agents) as AgentId[]).find((id) => this.agents[id].pose === 'type');
    return working ?? 'hoshi';
  }

  private render(now: number): void {
    const c = this.ctx;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, this.cssW, this.cssH);
    c.save();
    c.translate(this.offsetX, this.offsetY);
    c.scale(this.scale, this.scale);

    drawRoom(c, now);

    // dust motes
    c.fillStyle = 'rgba(255, 244, 214, 0.5)';
    for (const m of this.motes) {
      const x = m.x + Math.sin(now / 5200 + m.ph) * 12;
      const y = m.y - ((now / 1000) * m.sp) % 90;
      c.globalAlpha = 0.22 + Math.sin(now / 900 + m.ph) * 0.12;
      c.beginPath();
      c.arc(x, y, m.r, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;

    type Sortable = { y: number; draw: () => void };
    const overlays: { a: AgentRt; view: AgentView }[] = [];
    const list: Sortable[] = this.world.map((it) => ({
      y: it.y,
      draw: () => it.draw(c, now),
    }));

    // 1인 상차림 trays steaming on the tables
    for (const tr of this.trays) {
      list.push({ y: tr.sort, draw: () => drawServingTray(c, tr.x, tr.y, 1, now, true) });
    }

    for (const id of Object.keys(this.agents) as AgentId[]) {
      const a = this.agents[id];
      const view: AgentView = {
        def: AGENTS[a.id],
        facing: a.facing,
        pose: a.pose,
        walkPhase: a.walkPhase,
        carryTray: a.carryTray,
        bubble: a.bubble
          ? {
              text: a.bubble.text,
              tone: a.bubble.tone,
              alpha: Math.min(1, Math.min((now - a.bubble.shownAt) / 180, (a.bubble.until - now) / 420)),
            }
          : null,
        showHand: a.showHand,
        handPulse: now / 320,
        seated: a.seated,
        bubbleLift: this.bubbleLiftFor(a),
      };
      list.push({
        y: a.pos.y + (a.seated ? 2 : 0),
        draw: () => {
          c.save();
          c.translate(a.pos.x, a.pos.y);
          drawAgent(c, view, now, 'body');
          c.restore();
        },
      });
      overlays.push({ a, view });
    }

    list.sort((a, b) => a.y - b.y);
    for (const item of list) item.draw();

    // name tags & speech bubbles always on top
    overlays.sort((x, y) => x.a.pos.y - y.a.pos.y);
    for (const { a, view } of overlays) {
      c.save();
      c.translate(a.pos.x, a.pos.y);
      drawAgent(c, view, now, 'overlay');
      c.restore();
    }

    // confetti
    for (const p of this.confetti) {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.rot);
      c.globalAlpha = Math.max(0, Math.min(1, p.life * 1.4));
      c.fillStyle = p.color;
      c.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
      c.restore();
    }
    c.globalAlpha = 1;

    c.restore();
  }

  /* ── primitives used by the scenes ── */
  private wait(ms: number): Promise<void> {
    return new Promise((res) => {
      this.timers.push({ at: performance.now() + ms, res });
    });
  }

  private setPose(id: AgentId, pose: Pose, seated = false): void {
    const a = this.agents[id];
    a.pose = pose;
    a.seated = seated;
    a.idlePose = pose;
  }

  private say(id: AgentId, text: string, tone: Bubble['tone'] = 'normal', ms = 2600): void {
    const now = performance.now();
    const a = this.agents[id];
    a.bubble = { text, tone, shownAt: now, until: now + ms };
  }

  private setStatus(id: AgentId, text: string, state: StatusState): void {
    const a = this.agents[id];
    a.statusText = text;
    a.statusState = state;
    this.hooks.onStatus(id, text, state);
  }

  private log(agent: AgentId | 'system', text: string, key = false): void {
    this.hooks.onLog(agent, text, key);
  }

  private pathTo(start: Vec, target: Vec, via?: Vec): Vec[] {
    const viaP = via ?? target;
    const path = bestRoute(start, viaP);
    path.push(viaP);
    if (via) path.push(target);
    return this.dedupe([{ ...start }, ...path]);
  }

  private dedupe(path: Vec[]): Vec[] {
    const out: Vec[] = [];
    for (const p of path) {
      const last = out[out.length - 1];
      if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 2) out.push({ ...p });
    }
    if (out.length) out.shift();
    return out;
  }

  private go(id: AgentId, to: Vec, via?: Vec): Promise<void> {
    const a = this.agents[id];
    if (!a.path.length && Math.hypot(to.x - a.pos.x, to.y - a.pos.y) < 30) {
      a.pose = a.idlePose;
      return Promise.resolve();
    }
    a.seated = false;
    a.path = this.pathTo(a.pos, to, via);
    a.facing = a.path[0] && a.path[0].x < a.pos.x ? -1 : 1;
    return new Promise((res) => {
      if (!a.path.length) {
        res();
        return;
      }
      a.onArrive = res;
    });
  }

  private standNear(id: AgentId): Vec {
    const seat = TABLES[id].seat;
    return { x: seat.x + (seat.x < 640 ? 96 : -96), y: seat.y - 6 };
  }

  /** where the finished tray is presented — in front of the 연회석 table */
  private serveTray(owner: AgentId, table: { x: number; y: number; h: number }, at: Vec): void {
    this.trays = this.trays.filter((tr) => tr.owner !== owner);
    this.trays.push({ owner, x: at.x, y: at.y, sort: table.y + table.h + 30 });
  }

  private removeTrayOf(owner: AgentId): void {
    this.trays = this.trays.filter((tr) => tr.owner !== owner);
  }

  private clearTrays(): void {
    this.trays = [];
  }

  /* ── public: dispatch ── */
  async dispatchTask(
    task: TaskDef,
    resultPromise?: Promise<Deliverable>,
    revisionHandler?: (instruction: string, prev: Deliverable) => Promise<Deliverable>,
  ): Promise<void> {
    if (this.busy) {
      this.hooks.onToast('이미 주문이 들어와 있어요', 'warn');
      return;
    }
    this.busy = true;
    this.hooks.onBusy(true);
    this.lounging = false;
    this.loungeTimer = 0;
    this.currentDeliverable = null;
    this.clearTrays();
    (Object.keys(this.agents) as AgentId[]).forEach((id) => {
      this.agents[id].showHand = false;
      this.agents[id].carryTray = false;
    });

    this.hooks.onTaskState('running', task.label);
    this.setStatus('hoshi', '주문 접수 · 주방 지시', 'work');
    this.log('hoshi', `주문 접수 — ${task.label}`, true);

    // Claude excluded (usage limit mode): run with Gemini · ChatGPT only
    const skipped: AgentId[] = this.skipClaude ? ['claude'] : [];
    const steps = skipped.length ? task.steps.filter((s) => s.agent !== 'claude') : task.steps;
    if (skipped.length) {
      this.log('system', '클로드 제외 모드 — 제미나이·챗지피티 결과로 진행합니다', true);
    }

    this.say('hoshi', task.intro, 'assign', 3400);
    await this.wait(500);

    const first = steps[0];
    this.focus = 'hoshi';
    this.sceneFocus = 'hoshi';
    // 대장이 주방 패스로 먼저 가서 첫 상을 내준다
    await this.go('hoshi', SEATS.pass);
    this.setPose('hoshi', 'talk');
    this.say('hoshi', first.assign, 'assign', 3400);
    this.setStatus(first.agent, '주문 확인 중', 'work');
    this.log('hoshi', `${AGENTS[first.agent].name}에게 ${first.workLabel} 지시`);
    await this.wait(900);
    this.say(first.agent, '네, 뚝배기부터 받아 올릴게요!', 'normal', 1700);

    // 대장은 연회석에서 홀을 살핀다
    void this.go('hoshi', SEATS.host).then(() => this.setPose('hoshi', 'idle'));
    this.setStatus('hoshi', '홀 살피는 중', 'work');

    // others head back to their tables if they were resting
    for (const id of ['gemini', 'gpt', 'claude'] as AgentId[]) {
      if (!steps.some((s) => s.agent === id) && this.agents[id].statusState === 'rest') {
        void this.go(id, TABLES[id].seat).then(() => this.setPose(id, 'idle'));
      }
    }
    this.syncClaudeStatus();

    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      this.focus = step.agent;
      this.sceneFocus = step.agent;
      const table = TABLES[step.agent];
      const workSpot = step.seat ?? table.seat;
      const trayTable = step.seat ? BANQUET : table;
      const trayAt = step.seat ? { x: step.seat.x + 96, y: BANQUET.y + 52 } : table.tray;

      // 1) 주방 패스에서 1인 상차림을 받아 든다
      this.setStatus(step.agent, '주방에서 상 받는 중', 'work');
      this.log(step.agent, step.seat ? '연회석 상 받으러 주방으로' : '1인 상차림 받으러 주방으로');
      await this.go(step.agent, SEATS.pass);
      this.setPose(step.agent, 'present');
      if (i === 0) this.say(step.agent, '뚝배기 나왔습니다~', 'normal', 1500);
      await this.wait(620);
      this.agents[step.agent].carryTray = true;

      // 2) 상을 들고 식탁으로 가서 놓고 작업
      this.setStatus(step.agent, `${step.workLabel} 준비 중`, 'work');
      await this.go(step.agent, workSpot);
      this.agents[step.agent].carryTray = false;
      this.setPose(step.agent, 'cook');
      this.serveTray(step.agent, trayTable, trayAt);
      this.setStatus(step.agent, step.workLabel, 'work');
      this.log(step.agent, step.log);
      this.hooks.onToast(`${AGENTS[step.agent].name} · ${step.workLabel}`, 'info');
      await this.wait(step.workMs + 400);
      this.setPose(step.agent, 'talk');
      this.say(step.agent, step.done, 'normal', 2700);
      this.setStatus(step.agent, '한 상 완성 · 인계 준비', 'idle');
      await this.wait(1150);

      if (i < steps.length - 1) {
        const nxt = steps[i + 1];
        await this.go(step.agent, this.standNear(nxt.agent));
        this.setPose(step.agent, 'talk');
        const giver = this.agents[step.agent];
        const receiver = this.agents[nxt.agent];
        giver.facing = receiver.pos.x >= giver.pos.x ? 1 : -1;
        receiver.facing = giver.pos.x >= receiver.pos.x ? 1 : -1;
        this.setPose(nxt.agent, 'listen');
        this.say(step.agent, '한 상 나왔습니다, 이어서 부탁해요', 'normal', 3200);
        this.setStatus(nxt.agent, '인계 받는 중', 'work');
        this.log(step.agent, `${AGENTS[nxt.agent].name}에게 작업 인계`);
        await this.wait(1500);
        this.say(nxt.agent, '확인! 바로 올릴게요', 'normal', 1700);
        await this.wait(1200);
        this.setPose(step.agent, 'idle');
        void this.go(step.agent, TABLES[step.agent].seat).then(() => {
          this.setPose(step.agent, 'idle');
          this.setStatus(step.agent, '한 상 완성 · 식탁', 'idle');
        });
      }
    }

    const last = steps[steps.length - 1];
    this.focus = last.agent;
    this.sceneFocus = last.agent;

    // 마지막 담당자가 완성된 상을 연회석으로 옮겨 놓고 결과를 올린다
    this.setStatus(last.agent, '완성된 상 연회석으로 옮기는 중', 'work');
    if (!last.seat) {
      await this.go(last.agent, TABLES[last.agent].seat);
      this.removeTrayOf(last.agent);
      this.agents[last.agent].carryTray = true;
      await this.wait(320);
    } else {
      this.removeTrayOf(last.agent);
      this.agents[last.agent].carryTray = true;
    }
    await this.go(last.agent, PRESENT_SPOT);
    this.agents[last.agent].carryTray = false;
    this.serveTray(last.agent, BANQUET, BANQUET.tray);
    this.setPose(last.agent, 'talk');
    this.say(last.agent, '대장님, 결과물 나왔습니다.', 'report', 2400);
    await this.wait(1000);

    let deliverable: Deliverable;
    if (resultPromise) {
      this.setStatus(last.agent, '실제 CLI 결과 기다리는 중', 'work');
      this.log('system', '로컬 브릿지에서 실제 CLI 실행 결과를 기다리는 중…');
      try {
        deliverable = await resultPromise;
      } catch {
        this.hooks.onToast('브릿지 응답이 없어 데모 결과로 대체했어요', 'warn');
        this.log('system', '브릿지 응답 실패 — 데모 결과로 대체');
        deliverable = makeDeliverable(task, last.agent, nextId());
      }
    } else {
      deliverable = makeDeliverable(task, last.agent, nextId());
    }

    if (skipped.length && !(task.kind || '').startsWith('kanji')) {
      deliverable.body = skipNote(steps.map((s) => s.agent)) + deliverable.body;
    }

    this.currentDeliverable = deliverable;
    this.raiseHand(last.agent, deliverable);

    let approved = false;
    while (!approved) {
      const action = await this.awaitReview();
      if (action === 'approve') {
        approved = true;
        break;
      }
      const instruction = action.revise;
      this.log('system', `수정 지시 — ${instruction}`, true);
      this.agents[last.agent].showHand = false;
      this.currentDeliverable = deliverable;
      this.hooks.onTaskState('running', '수정 반영 중');
      this.setStatus('hoshi', '수정 지시 전달 중', 'work');
      this.say(last.agent, '네, 바로 한 상 더 올릴게요!', 'assign', 2400);
      await this.go(last.agent, TABLES[last.agent].seat);
      this.setPose(last.agent, 'cook');
      this.setStatus(last.agent, '수정 반영 중', 'work');
      await this.wait(2600);
      if (revisionHandler) {
        try {
          deliverable = await revisionHandler(instruction, deliverable);
        } catch {
          this.hooks.onToast('수정 실행에 실패해 데모 방식으로 반영했어요', 'warn');
          deliverable = reviseDeliverable(deliverable, instruction);
        }
      } else {
        deliverable = reviseDeliverable(deliverable, instruction);
      }
      this.currentDeliverable = deliverable;
      this.setPose(last.agent, 'talk');
      this.removeTrayOf(last.agent);
      this.agents[last.agent].carryTray = true;
      await this.go(last.agent, PRESENT_SPOT);
      this.agents[last.agent].carryTray = false;
      this.serveTray(last.agent, BANQUET, BANQUET.tray);
      await this.wait(500);
      this.raiseHand(last.agent, deliverable);
      this.hooks.onDeliverable(deliverable, true);
    }

    // approved
    this.agents[last.agent].showHand = false;
    this.spawnConfetti(this.agents[last.agent].pos);
    this.log('hoshi', '대표님 승인 완료 — 결과물 저장 준비 완료', true);
    this.setStatus(last.agent, '승인 완료 · 저장 준비', 'idle');
    this.hooks.onTaskState('done', task.label);
    this.hooks.onToast('승인 완료! 결과물을 저장할 준비가 됐어요', 'good');
    this.setStatus('hoshi', '승인 완료 · 보고 정리', 'idle');
    this.setPose(last.agent, 'cheer');
    this.say('hoshi', '고생하셨습니다! 다음 주문 기다릴게요.', 'report', 3600);
    this.say(last.agent, '감사합니다! 또 불러주세요.', 'normal', 3000);
    await this.wait(2200);
    this.setPose(last.agent, 'idle');
    this.setStatus('hoshi', '대표님 주문 대기 중', 'idle');
    for (const id of ['gemini', 'gpt', 'claude'] as AgentId[]) {
      this.setStatus(id, '대기 중 · 식탁', 'idle');
      void this.go(id, TABLES[id].seat).then(() => this.setPose(id, 'idle'));
    }
    this.syncClaudeStatus();
    this.clearTrays();
    void this.go('hoshi', TABLES.hoshi.seat).then(() => this.setPose('hoshi', 'idle'));
    this.busy = false;
    this.sceneFocus = null;
    this.hooks.onBusy(false);
    this.loungeTimer = performance.now() + 12000;
  }

  private raiseHand(id: AgentId, d: Deliverable): void {
    this.agents[id].showHand = true;
    this.setPose(id, 'present');
    this.setStatus('hoshi', '대표님 결재 대기 중', 'review');
    this.setStatus(id, '확인 필요 · 결과물 도착', 'review');
    this.hooks.onTaskState('review', d.title);
    this.log(id, `결과물 도착 — ${d.title} (v${d.version})`, true);
    this.hooks.onDeliverable(d, false);
  }

  private awaitReview(): Promise<'approve' | { revise: string }> {
    return new Promise((res) => {
      this.reviewResolve = res;
    });
  }

  approveReview(): void {
    const r = this.reviewResolve;
    this.reviewResolve = null;
    r?.('approve');
  }

  reviseReview(instruction: string): void {
    const r = this.reviewResolve;
    this.reviewResolve = null;
    r?.({ revise: instruction });
  }

  /* ── idle lounge ── */
  private async loungeRoutine(): Promise<void> {
    if (this.busy || this.lounging) return;
    this.lounging = true;
    this.log('hoshi', '잠깐 쉬는 시간 — 다들 연회석에 앉아요');
    this.setStatus('gemini', '연회석으로 이동', 'rest');
    this.setStatus('gpt', '아이스 아메리카노 타러 이동', 'rest');
    this.setStatus('claude', '연회석으로 이동', 'rest');
    await Promise.all([
      this.go('gemini', SEATS.banquet[1]).then(() => {
        this.agents.gemini.facing = -1;
        this.setPose('gemini', 'rest', true);
        this.say('gemini', '잠깐 눈 붙이고 올게요…', 'normal', 3200);
        this.setStatus('gemini', '연회석에서 쉬는 중', 'rest');
      }),
      this.go('gpt', SEATS.banquet[0]).then(() => {
        this.agents.gpt.facing = 1;
        this.setPose('gpt', 'coffee', true);
        this.say('gpt', '아아 한 잔 하고 올게요.', 'normal', 2800);
        this.setStatus('gpt', '아이스 아메리카노 타는 중', 'rest');
      }),
      this.go('claude', SEATS.banquet[3]).then(() => {
        this.agents.claude.facing = -1;
        this.setPose('claude', 'rest', true);
        this.say('claude', '국물 냄새가 좋네요…', 'normal', 3000);
        this.setStatus('claude', '연회석에서 쉬는 중', 'rest');
      }),
      this.go('hoshi', SEATS.banquet[2]).then(() => {
        this.agents.hoshi.facing = 1;
        this.setPose('hoshi', 'rest', true);
        this.setStatus('hoshi', '연회석에서 한숨 돌리는 중', 'rest');
      }),
    ]);
    this.lounging = false;
    this.loungeTimer = 0;
    this.sceneFocus = null;
  }

  private spawnConfetti(at: Vec): void {
    for (let i = 0; i < 64; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const sp = 90 + Math.random() * 230;
      this.confetti.push({
        x: at.x + (Math.random() - 0.5) * 20,
        y: at.y - 60,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 12,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        life: 1.6 + Math.random() * 1.2,
        size: 4 + Math.random() * 5,
      });
    }
  }

  /* ── helpers used by UI ── */
  get isBusy(): boolean {
    return this.busy;
  }

  /** camera transform, for zoomed visual checks */
  get camera(): { x: number; y: number; scale: number } {
    return { x: this.offsetX, y: this.offsetY, scale: this.scale };
  }

  setSkipClaude(on: boolean): void {
    this.skipClaude = on;
    this.syncClaudeStatus();
  }

  get claudeSkipped(): boolean {
    return this.skipClaude;
  }

  /** show why Claude stays at the desk while the others work */
  private syncClaudeStatus(): void {
    if (this.claudeSkipped) {
      this.setStatus('claude', '클로드 제외 중 · 한도 초과 대응', 'idle');
      const a = this.agents.claude;
      a.idlePose = 'idle';
      a.pose = 'idle';
    } else if (!this.busy) {
      this.setStatus('claude', '대기 중 · 식탁', 'idle');
    }
  }

  get deliverable(): Deliverable | null {
    return this.currentDeliverable;
  }

  screenPosOf(id: AgentId): { x: number; y: number } {
    const a = this.agents[id];
    return { x: this.offsetX + a.pos.x * this.scale, y: this.offsetY + (a.pos.y - 60) * this.scale };
  }

  getAgentStatus(id: AgentId): { text: string; state: StatusState } {
    const a = this.agents[id];
    return { text: a.statusText, state: a.statusState };
  }

  hasHand(id: AgentId): boolean {
    return this.agents[id].showHand;
  }

  openReview(): boolean {
    if (this.currentDeliverable) {
      this.hooks.onDeliverable(this.currentDeliverable, true);
      return true;
    }
    return false;
  }

  get awaitingReview(): boolean {
    return this.reviewResolve !== null;
  }

  dispatchPrompt(prompt: string, resultPromise?: Promise<Deliverable>): void {
    const task = buildFreeformTask(prompt);
    void this.dispatchTask(task, resultPromise);
  }

  zoneOf(id: AgentId): string {
    return AGENTS[id].zone;
  }

  /* debug/testing helper: dispatch by preset id */
  debugSnapshot(): Record<string, unknown> {
    return {
      busy: this.busy,
      deliverable: this.currentDeliverable,
      agents: (Object.keys(this.agents) as AgentId[]).map((id) => ({
        id,
        x: Math.round(this.agents[id].pos.x),
        y: Math.round(this.agents[id].pos.y),
        pose: this.agents[id].pose,
        hand: this.agents[id].showHand,
        bubble: this.agents[id].bubble?.text ?? null,
      })),
      zones: Object.values(ZONE_BY_ID).map((z) => z.id),
    };
  }
}

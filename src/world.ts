/* 「할매복국」 — warm hand-drawn Korean pufferfish-soup restaurant, Canvas 2D only (no image assets).
 *
 * Layout (3/4 dollhouse view, 1280×800):
 *   y 12..208   back wall — glass entrance with 복국 / 할매 / 연회석완비, wall fan, menu board, autograph frames
 *   y 208..788  terrazzo floor — kitchen pass (left-top), 4 wooden tables, center 연회석 long table,
 *               center runner mat, water dispenser / ticket counter (right)
 */

import type { AgentId, Vec } from './types';

export const WORLD_W = 1280;
export const WORLD_H = 800;
export const ROOM_X = 14;
export const ROOM_Y = 12;
export const WALL_Y = 12;
export const FLOOR_Y = 208;
export const ROOM_W = WORLD_W - 28;
export const ROOM_H = WORLD_H - 24;

export interface Zone {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rug: string;
  rugEdge: string;
  accent: string;
  /** where the little wooden sign sits, if not the top-left corner */
  labelAt?: Vec;
}

/* ── places in the restaurant (6 zones, as before) ── */
export const ZONES: Zone[] = [
  {
    id: 'kitchen',
    label: '주방 · 복국 솥',
    x: 30,
    y: 200,
    w: 436,
    h: 128,
    rug: 'transparent',
    rugEdge: 'transparent',
    accent: '#b4471f',
    labelAt: { x: 300, y: 300 },
  },
  {
    id: 'hall',
    label: '홀 · 복국상',
    x: 30,
    y: 330,
    w: 430,
    h: 452,
    rug: 'rgba(226, 184, 132, 0.20)',
    rugEdge: 'rgba(168, 118, 66, 0.22)',
    accent: '#a4622f',
  },
  {
    id: 'window',
    label: '홀 · 창가',
    x: 842,
    y: 330,
    w: 274,
    h: 452,
    rug: 'rgba(226, 184, 132, 0.20)',
    rugEdge: 'rgba(168, 118, 66, 0.22)',
    accent: '#a4622f',
  },
  {
    id: 'banquet',
    label: '연회석',
    x: 466,
    y: 520,
    w: 362,
    h: 262,
    rug: 'rgba(205, 150, 96, 0.16)',
    rugEdge: 'rgba(160, 105, 58, 0.2)',
    accent: '#8c4a24',
  },
  {
    id: 'entrance',
    label: '출입구 · 안내',
    x: 466,
    y: 206,
    w: 362,
    h: 300,
    rug: 'transparent',
    rugEdge: 'transparent',
    accent: '#41547a',
  },
  {
    id: 'counter',
    label: '계산대 · 정수기',
    x: 1122,
    y: 470,
    w: 136,
    h: 312,
    rug: 'transparent',
    rugEdge: 'transparent',
    accent: '#5a6b86',
  },
];

export const ZONE_BY_ID = Object.fromEntries(ZONES.map((z) => [z.id, z]));

/* ── wooden tables the staff work / serve at ── */
export interface DiningTable {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** where the 1인 상차림 tray sits on the tabletop */
  tray: Vec;
  /** where the worker stands in front of the table */
  seat: Vec;
}

export const TABLES: Record<AgentId, DiningTable> = {
  hoshi: { id: 't-hoshi', x: 176, y: 336, w: 228, h: 82, tray: { x: 331, y: 378 }, seat: { x: 253, y: 482 } },
  gemini: { id: 't-gemini', x: 176, y: 596, w: 228, h: 82, tray: { x: 331, y: 638 }, seat: { x: 253, y: 742 } },
  claude: { id: 't-claude', x: 876, y: 336, w: 228, h: 82, tray: { x: 1031, y: 378 }, seat: { x: 953, y: 482 } },
  gpt: { id: 't-gpt', x: 876, y: 596, w: 228, h: 82, tray: { x: 1031, y: 638 }, seat: { x: 953, y: 742 } },
};

export const TABLE_BY_ID: Record<string, DiningTable> = Object.fromEntries(
  (Object.keys(TABLES) as AgentId[]).map((id) => [TABLES[id].id, TABLES[id]]),
);

/** the long 연회석 table across the middle of the hall */
export const BANQUET: DiningTable = {
  id: 't-banquet',
  x: 500,
  y: 566,
  w: 292,
  h: 96,
  tray: { x: 646, y: 616 },
  seat: { x: 646, y: 748 },
};

export const SEATS = {
  /** in front of the kitchen pass — pick a tray up here */
  pass: { x: 420, y: 324 },
  /** the four sides of the 연회석 table */
  banquet: [
    { x: 568, y: 546 },
    { x: 724, y: 546 },
    { x: 568, y: 742 },
    { x: 724, y: 742 },
  ],
  /** where the boss stands to watch the hall */
  host: { x: 832, y: 650 },
  /** water dispenser corner */
  water: { x: 1150, y: 566 },
};

/* ───────────── tiny drawing helpers ───────────── */

type Ctx = CanvasRenderingContext2D;

export function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
}

export function fillRR(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | CanvasGradient,
): void {
  rr(c, x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
}

export function strokeRR(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  stroke: string,
  width = 1,
): void {
  rr(c, x, y, w, h, r);
  c.strokeStyle = stroke;
  c.lineWidth = width;
  c.stroke();
}

export function ellipseShadow(c: Ctx, x: number, y: number, rx: number, ry: number, a = 0.13): void {
  const g = c.createRadialGradient(x, y, 0, x, y, rx);
  g.addColorStop(0, `rgba(88, 58, 30, ${a})`);
  g.addColorStop(0.65, `rgba(88, 58, 30, ${a * 0.55})`);
  g.addColorStop(1, 'rgba(88, 58, 30, 0)');
  c.save();
  c.translate(x, y);
  c.scale(1, ry / rx);
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, rx, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

/** deterministic pseudo random */
function rnd(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const FONT = (weight: number, size: number) =>
  `${weight} ${size}px Pretendard, 'Pretendard Variable', 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif`;

function text(
  c: Ctx,
  str: string,
  x: number,
  y: number,
  size: number,
  color: string,
  weight = 700,
  align: CanvasTextAlign = 'center',
): void {
  c.font = FONT(weight, size);
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillText(str, x, y);
}

/** vertical Korean lettering, one syllable per line */
function verticalText(c: Ctx, str: string, x: number, y: number, size: number, color: string, gap = 1.06): void {
  const chars = [...str];
  const step = size * gap;
  const top = y - (step * (chars.length - 1)) / 2;
  chars.forEach((ch, i) => text(c, ch, x, top + i * step, size, color, 800));
}

export function steamWisps(c: Ctx, x: number, y: number, t: number, scale: number, count = 3): void {
  c.save();
  // soft rising haze so the steam reads even in a still frame
  const pulse = 0.82 + Math.sin(t / 900) * 0.12;
  const haze = c.createRadialGradient(x, y - 8 * scale, 2, x, y - 8 * scale, 22 * scale);
  haze.addColorStop(0, `rgba(255, 255, 255, ${0.5 * pulse})`);
  haze.addColorStop(0.55, `rgba(255, 255, 255, ${0.22 * pulse})`);
  haze.addColorStop(1, 'rgba(255, 255, 255, 0)');
  c.fillStyle = haze;
  c.beginPath();
  c.ellipse(x, y - 7 * scale, 15 * scale, 16 * scale, 0, 0, Math.PI * 2);
  c.fill();

  c.lineCap = 'round';
  c.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  for (let i = 0; i < count; i++) {
    const ph = (t / 2100 + i * (1 / count)) % 1;
    c.globalAlpha = 0.55 + Math.sin(ph * Math.PI) * 0.45;
    const bx = x + (i - (count - 1) / 2) * 7 * scale;
    const by = y - ph * 22 * scale;
    c.lineWidth = 2.4 * scale;
    c.beginPath();
    c.moveTo(bx, by);
    c.bezierCurveTo(
      bx + 6 * scale,
      by - 6 * scale,
      bx - 6 * scale,
      by - 11 * scale,
      bx + 1.5 * scale,
      by - 16 * scale,
    );
    c.stroke();
  }
  c.globalAlpha = 1;
  c.restore();
}

/* ───────────── room shell ───────────── */

export function drawRoom(ctx: Ctx, t: number): void {
  const c = ctx;
  drawShell(c);
  drawTerrazzo(c);
  drawWall(c, t);
  drawMats(c);
  drawZoneLabels(c);
  drawLightPools(c, t);
  drawBaseboard(c);
}

function drawShell(c: Ctx): void {
  c.save();
  c.shadowColor = 'rgba(58, 36, 18, 0.3)';
  c.shadowBlur = 30;
  c.shadowOffsetY = 14;
  fillRR(c, ROOM_X, ROOM_Y, ROOM_W, ROOM_H, 18, '#e7d9c2');
  c.restore();

  // back wall
  const wallG = c.createLinearGradient(0, WALL_Y, 0, FLOOR_Y);
  wallG.addColorStop(0, '#f6ecd8');
  wallG.addColorStop(0.55, '#f2e5cd');
  wallG.addColorStop(1, '#e9d8bd');
  fillRR(c, ROOM_X, ROOM_Y, ROOM_W, FLOOR_Y - ROOM_Y, 18, wallG);

  // warm wood ceiling band along the very top
  const ceil = c.createLinearGradient(0, WALL_Y, 0, WALL_Y + 34);
  ceil.addColorStop(0, '#c9a77c');
  ceil.addColorStop(1, '#e6cfa8');
  c.save();
  rr(c, ROOM_X, ROOM_Y, ROOM_W, 44, 18);
  c.clip();
  c.fillStyle = ceil;
  c.fillRect(ROOM_X, ROOM_Y, ROOM_W, 44);
  c.strokeStyle = 'rgba(150, 112, 70, 0.24)';
  c.lineWidth = 1;
  for (let x = ROOM_X; x < ROOM_X + ROOM_W; x += 46) {
    c.beginPath();
    c.moveTo(x, ROOM_Y);
    c.lineTo(x, ROOM_Y + 44);
    c.stroke();
  }
  c.restore();
}

const SPECKLES = Array.from({ length: 320 }, (_, i) => ({
  x: ROOM_X + 6 + rnd(i * 3.1) * (ROOM_W - 12),
  y: FLOOR_Y + 4 + rnd(i * 7.7 + 2) * (ROOM_Y + ROOM_H - FLOOR_Y - 14),
  r: 0.7 + rnd(i * 1.7 + 5) * 1.5,
  a: 0.1 + rnd(i * 5.3 + 9) * 0.22,
  dark: rnd(i * 2.3) > 0.55,
}));

function drawTerrazzo(c: Ctx): void {
  const top = FLOOR_Y;
  const bottom = ROOM_Y + ROOM_H - 6;
  const g = c.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, '#efe9dd');
  g.addColorStop(0.5, '#eae2d4');
  g.addColorStop(1, '#e2d8c6');
  c.save();
  rr(c, ROOM_X + 4, top - 2, ROOM_W - 8, bottom - top + 8, 12);
  c.clip();
  c.fillStyle = g;
  c.fillRect(ROOM_X, top - 2, ROOM_W, bottom - top + 10);
  for (const s of SPECKLES) {
    c.globalAlpha = s.a;
    c.fillStyle = s.dark ? '#7a6a56' : '#fffdf6';
    c.beginPath();
    c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
  // faint grout lines of big terrazzo tiles
  c.strokeStyle = 'rgba(150, 128, 96, 0.16)';
  c.lineWidth = 1;
  for (let x = ROOM_X + 300; x < ROOM_X + ROOM_W; x += 300) {
    c.beginPath();
    c.moveTo(x, top);
    c.lineTo(x, bottom);
    c.stroke();
  }
  for (let y = top + 240; y < bottom; y += 240) {
    c.beginPath();
    c.moveTo(ROOM_X, y);
    c.lineTo(ROOM_X + ROOM_W, y);
    c.stroke();
  }
  c.restore();
}

function drawBaseboard(c: Ctx): void {
  const g = c.createLinearGradient(0, FLOOR_Y - 10, 0, FLOOR_Y + 8);
  g.addColorStop(0, 'rgba(120, 82, 44, 0.3)');
  g.addColorStop(1, 'rgba(120, 82, 44, 0)');
  c.fillStyle = g;
  c.fillRect(ROOM_X + 8, FLOOR_Y - 10, ROOM_W - 16, 16);
  fillRR(c, ROOM_X + 6, FLOOR_Y - 12, ROOM_W - 12, 6, 3, '#c8a374');
  fillRR(c, ROOM_X + 6, FLOOR_Y - 12, ROOM_W - 12, 2, 1, 'rgba(255, 245, 223, 0.55)');
}

function drawMats(c: Ctx): void {
  // center runner from the doors down to the 연회석 table
  const rx = 552;
  const ry = FLOOR_Y + 4;
  const rw = 176;
  const rh = 348;
  fillRR(c, rx, ry, rw, rh, 12, 'rgba(92, 86, 78, 0.62)');
  c.save();
  rr(c, rx, ry, rw, rh, 12);
  c.clip();
  c.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  c.lineWidth = 1;
  for (let y = ry; y < ry + rh; y += 6) {
    c.beginPath();
    c.moveTo(rx, y);
    c.lineTo(rx + rw, y);
    c.stroke();
  }
  c.restore();
  strokeRR(c, rx + 5, ry + 5, rw - 10, rh - 10, 9, 'rgba(255, 240, 214, 0.26)', 1.6);
  strokeRR(c, rx + 11, ry + 11, rw - 22, rh - 22, 7, 'rgba(255, 240, 214, 0.12)', 1.2);

  // warm mat under each wooden table
  const mats: [DiningTable, number][] = [
    [TABLES.hoshi, 0.5],
    [TABLES.gemini, 0.5],
    [TABLES.claude, 0.5],
    [TABLES.gpt, 0.5],
    [BANQUET, 0.45],
  ];
  for (const [tb, a] of mats) {
    fillRR(c, tb.x - 18, tb.y - 24, tb.w + 36, tb.h + 68, 16, `rgba(214, 168, 112, ${a * 0.5})`);
    strokeRR(c, tb.x - 14, tb.y - 20, tb.w + 28, tb.h + 60, 14, `rgba(150, 100, 54, ${a * 0.32})`, 1.4);
  }
}

function drawZoneLabels(c: Ctx): void {
  for (const z of ZONES) {
    const label = z.label;
    c.font = FONT(800, 11.5);
    const w = c.measureText(label).width + 30;
    const x = z.labelAt ? z.labelAt.x : z.x + 8;
    const y = z.labelAt ? z.labelAt.y : z.y + 6;
    // little wooden sign
    c.save();
    c.shadowColor = 'rgba(80, 50, 22, 0.22)';
    c.shadowBlur = 6;
    c.shadowOffsetY = 2;
    fillRR(c, x, y, w, 20, 6, 'rgba(255, 250, 238, 0.94)');
    c.restore();
    strokeRR(c, x, y, w, 20, 6, 'rgba(176, 138, 92, 0.55)', 1);
    c.fillStyle = z.accent;
    c.beginPath();
    c.arc(x + 11, y + 10.5, 3, 0, Math.PI * 2);
    c.fill();
    text(c, label, x + 18, y + 11, 11, '#6b5238', 800, 'left');
  }
}

function drawLightPools(c: Ctx, t: number): void {
  const lamps = [
    { x: 290, y: 372, r: 210 },
    { x: 290, y: 640, r: 200 },
    { x: 990, y: 372, r: 210 },
    { x: 990, y: 640, r: 200 },
    { x: 646, y: 620, r: 230 },
  ];
  for (const l of lamps) {
    const flicker = 0.94 + Math.sin(t / 2100 + l.x) * 0.05;
    const g = c.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
    g.addColorStop(0, `rgba(255, 226, 168, ${0.24 * flicker})`);
    g.addColorStop(0.55, `rgba(255, 226, 168, ${0.09 * flicker})`);
    g.addColorStop(1, 'rgba(255, 226, 168, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(l.x, l.y, l.r, 0, Math.PI * 2);
    c.fill();
  }
}

/* ───────────── back wall ───────────── */

function drawWall(c: Ctx, t: number): void {
  // left wall: poster + clock
  drawPoster(c, 44, 60, 66, 84);
  drawPoster(c, 124, 74, 54, 66);
  // 연회석완비 glass (left of the doors)
  drawGlassPanel(c, 236, 44, 196, 156, t);
  verticalText(c, '연회석완비', 262, 122, 25, '#c62b22');
  // short notice strip on the glass
  text(c, '단체 환영', 300, 62, 8.5, 'rgba(90, 120, 150, 0.75)', 700);

  // entrance: two sliding glass doors
  drawDoors(c, 470, 42, 344, 164, t);
  // right glass panel with the pufferfish menu decal
  drawGlassPanel(c, 826, 44, 158, 156, t);
  drawPufferfish(c, 858, 92, 1.15);
  text(c, '아구찜', 930, 64, 15, '#1b4fa8', 800);
  text(c, '복 찜', 930, 88, 15, '#c62b22', 800);
  text(c, '매운탕', 930, 112, 15, '#1b4fa8', 800);
  text(c, '오늘의 복국', 906, 142, 8.5, 'rgba(70, 100, 130, 0.8)', 700);

  // menu board + autograph wall (right)
  drawMenuBoard(c, 998, 34, 212, 154);
  drawNoSmoking(c, 1216, 40);
  drawFrame(c, 1216, 86, 40, 32, 1);
  drawFrame(c, 1216, 126, 40, 30, 2);
  drawFrame(c, 1216, 164, 40, 26, 3);

  // exhaust fan (square, left of the doors)
  drawExhaustFan(c, 412, 52, 54, 44, t);
  // big wall fan that spins in front of the doors
  drawWallFan(c, 828, 52, 0.86, t);

  // pendant lamps over the tables
  drawPendant(c, 290, 26, 1);
  drawPendant(c, 990, 26, 1);
  drawPendant(c, 646, 22, 1.1);

  // wall skirting shadow
  const g = c.createLinearGradient(0, FLOOR_Y - 22, 0, FLOOR_Y);
  g.addColorStop(0, 'rgba(120, 84, 46, 0)');
  g.addColorStop(1, 'rgba(120, 84, 46, 0.14)');
  c.fillStyle = g;
  c.fillRect(ROOM_X + 8, FLOOR_Y - 22, ROOM_W - 16, 22);
}

function drawPoster(c: Ctx, x: number, y: number, w: number, h: number): void {
  fillRR(c, x, y, w, h, 3, '#fffdf3');
  strokeRR(c, x, y, w, h, 3, '#c9b191', 1.6);
  c.fillStyle = '#c62b22';
  c.fillRect(x + 5, y + 6, w - 10, 7);
  c.fillStyle = 'rgba(120, 120, 120, 0.55)';
  for (let i = 0; i < 6; i++) c.fillRect(x + 6, y + 20 + i * 9, w - 12 - (i % 3) * 8, 2.2);
  c.fillStyle = 'rgba(198, 43, 34, 0.45)';
  c.fillRect(x + 6, y + h - 12, w - 14, 5);
}

function drawGlassPanel(c: Ctx, x: number, y: number, w: number, h: number, t: number): void {
  const glass = c.createLinearGradient(x, y, x + w, y + h);
  glass.addColorStop(0, '#eef6fb');
  glass.addColorStop(0.45, '#dfeef7');
  glass.addColorStop(1, '#f4fbff');
  fillRR(c, x, y, w, h, 4, '#f7f1e3');
  fillRR(c, x + 3, y + 3, w - 6, h - 6, 3, glass);
  // street light beyond the glass
  const glow = c.createRadialGradient(x + w * 0.3, y + h * 0.4, 2, x + w * 0.3, y + h * 0.4, w * 0.7);
  glow.addColorStop(0, 'rgba(255, 246, 214, 0.55)');
  glow.addColorStop(1, 'rgba(255, 246, 214, 0)');
  c.fillStyle = glow;
  c.fillRect(x, y, w, h);
  // reflection streak
  c.save();
  rr(c, x + 3, y + 3, w - 6, h - 6, 3);
  c.clip();
  c.globalAlpha = 0.5;
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.moveTo(x + w * 0.18, y + h);
  c.lineTo(x + w * 0.42, y);
  c.lineTo(x + w * 0.52, y);
  c.lineTo(x + w * 0.28, y + h);
  c.closePath();
  c.fill();
  c.restore();
  strokeRR(c, x, y, w, h, 4, 'rgba(150, 140, 120, 0.55)', 2);
  // mullion
  c.strokeStyle = 'rgba(150, 140, 120, 0.35)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x + w * 0.5, y + 4);
  c.lineTo(x + w * 0.5, y + h - 4);
  c.stroke();
  void t;
}

function drawDoors(c: Ctx, x: number, y: number, w: number, h: number, t: number): void {
  const half = w / 2 - 3;
  drawGlassPanel(c, x, y, half, h, t);
  drawGlassPanel(c, x + half + 6, y, half, h, t);

  // big 복국 (red) on the left leaf, 할매 (blue) on the right leaf
  text(c, '복', x + half * 0.52, y + h * 0.32, 62, '#d0271d', 800);
  text(c, '국', x + half * 0.52, y + h * 0.74, 62, '#d0271d', 800);
  text(c, '할', x + half + 6 + half * 0.5, y + h * 0.32, 62, '#1b45a8', 800);
  text(c, '매', x + half + 6 + half * 0.5, y + h * 0.74, 62, '#1b45a8', 800);

  // handles in the middle
  fillRR(c, x + half - 3, y + h * 0.44, 5, h * 0.3, 2.5, '#b9bec6');
  fillRR(c, x + half + 9, y + h * 0.44, 5, h * 0.3, 2.5, '#b9bec6');

  // top rail
  fillRR(c, x - 6, y - 10, w + 12, 12, 4, '#b3a894');
  fillRR(c, x - 6, y - 10, w + 12, 4, 2, 'rgba(255, 250, 236, 0.5)');
}

function drawPufferfish(c: Ctx, x: number, y: number, s: number): void {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.fillStyle = '#1e2a3a';
  c.beginPath();
  c.ellipse(0, 0, 20, 17, 0, 0, Math.PI * 2);
  c.fill();
  // tail
  c.beginPath();
  c.moveTo(17, 0);
  c.lineTo(28, -8);
  c.lineTo(28, 8);
  c.closePath();
  c.fill();
  // fins
  c.beginPath();
  c.ellipse(-4, -16, 9, 4, -0.2, 0, Math.PI * 2);
  c.ellipse(-2, 16, 8, 4, 0.2, 0, Math.PI * 2);
  c.fill();
  // belly
  c.fillStyle = '#fffdf4';
  c.beginPath();
  c.ellipse(-4, 4, 13, 9, 0, 0, Math.PI * 2);
  c.fill();
  // spots
  c.fillStyle = '#1e2a3a';
  for (const [sx, sy, sr] of [
    [-12, -6, 2.2],
    [-4, -9, 1.8],
    [4, -6, 2],
    [-10, 2, 1.6],
    [1, -1, 1.4],
  ] as const) {
    c.beginPath();
    c.arc(sx, sy, sr, 0, Math.PI * 2);
    c.fill();
  }
  // eye + mouth
  c.fillStyle = '#fffdf4';
  c.beginPath();
  c.arc(-14, -3, 4.2, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#1e2a3a';
  c.beginPath();
  c.arc(-14.6, -3, 2, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#1e2a3a';
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(-20, 4, 3, -0.4, 1.2);
  c.stroke();
  c.restore();
}

function drawMenuBoard(c: Ctx, x: number, y: number, w: number, h: number): void {
  c.save();
  c.shadowColor = 'rgba(70, 44, 18, 0.18)';
  c.shadowBlur = 10;
  c.shadowOffsetY = 3;
  fillRR(c, x, y, w, h, 3, '#fffdf4');
  c.restore();
  strokeRR(c, x, y, w, h, 3, '#8d7458', 2.4);

  // header
  text(c, '할매복국', x + w / 2 + 6, y + 20, 21, '#232a33', 800);
  drawPufferfish(c, x + 26, y + 19, 0.62);
  strokeRR(c, x + 14, y + 32, w - 28, h - 44, 2, '#b9a88f', 1);

  const rows: [string, string, string, string][] = [
    ['복지리', '12,000', '복국', '13,000'],
    ['아구찜', '25,000', '복찜', '30,000'],
    ['매운탕', '15,000', '수육', '20,000'],
    ['아구탕', '16,000', '복껍질', '18,000'],
    ['공기밥', '1,000', '음료', '2,000'],
  ];
  rows.forEach((r, i) => {
    const ry = y + 46 + i * 21;
    text(c, r[0], x + 18, ry, 9.4, '#2b3138', 700, 'left');
    text(c, r[1], x + w / 2 - 12, ry, 9.4, '#b4471f', 800, 'right');
    text(c, r[2], x + w / 2 + 10, ry, 9.4, '#2b3138', 700, 'left');
    text(c, r[3], x + w - 16, ry, 9.4, '#b4471f', 800, 'right');
    c.strokeStyle = 'rgba(160, 140, 110, 0.18)';
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(x + 14, ry + 10);
    c.lineTo(x + w - 14, ry + 10);
    c.stroke();
  });
  // red marker underline + "연회석 완비" sticker
  c.strokeStyle = 'rgba(198, 43, 34, 0.55)';
  c.lineWidth = 2.4;
  c.beginPath();
  c.moveTo(x + 20, y + 58);
  c.lineTo(x + w / 2 - 18, y + 58);
  c.stroke();
  fillRR(c, x + w - 78, y + h - 22, 66, 16, 3, '#fdeceb');
  text(c, '연회석 완비', x + w - 45, y + h - 13.5, 8.6, '#c62b22', 800);
}

function drawFrame(c: Ctx, x: number, y: number, w: number, h: number, variant: number): void {
  fillRR(c, x, y, w, h, 2, '#fffdf5');
  strokeRR(c, x, y, w, h, 2, '#9a8468', 1.6);
  c.strokeStyle = 'rgba(60, 70, 90, 0.45)';
  c.lineWidth = 0.9;
  if (variant % 3 === 1) {
    // portrait frame
    c.fillStyle = 'rgba(150, 120, 96, 0.35)';
    c.beginPath();
    c.arc(x + w / 2, y + h * 0.38, 6, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(x + w / 2, y + h * 0.95, 10, Math.PI, 0);
    c.fill();
  } else if (variant % 3 === 2) {
    // autograph scribble
    c.beginPath();
    c.moveTo(x + 5, y + h * 0.7);
    c.bezierCurveTo(x + w * 0.3, y + h * 0.2, x + w * 0.55, y + h * 0.9, x + w - 6, y + h * 0.35);
    c.stroke();
  } else {
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.moveTo(x + 5, y + 7 + i * 6);
      c.lineTo(x + w - 8, y + 7 + i * 6);
      c.stroke();
    }
  }
}

function drawNoSmoking(c: Ctx, x: number, y: number): void {
  fillRR(c, x, y, 38, 26, 3, '#fffdf5');
  strokeRR(c, x, y, 38, 26, 3, '#c62b22', 1.4);
  c.strokeStyle = '#c62b22';
  c.lineWidth = 2;
  c.beginPath();
  c.arc(x + 12, y + 13, 7, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.moveTo(x + 7, y + 18);
  c.lineTo(x + 17, y + 8);
  c.stroke();
  text(c, '금연', x + 27, y + 13, 8.6, '#c62b22', 800);
}

function drawExhaustFan(c: Ctx, x: number, y: number, w: number, h: number, t: number): void {
  fillRR(c, x - 3, y - 3, w + 6, h + 6, 4, '#cfc7b8');
  fillRR(c, x, y, w, h, 3, '#e7e3da');
  c.strokeStyle = 'rgba(110, 100, 86, 0.4)';
  c.lineWidth = 1;
  for (let i = 1; i < 7; i++) {
    c.beginPath();
    c.moveTo(x + (i * w) / 7, y + 2);
    c.lineTo(x + (i * w) / 7, y + h - 2);
    c.stroke();
  }
  c.save();
  c.translate(x + w / 2, y + h / 2);
  c.rotate(t / 900);
  c.fillStyle = 'rgba(70, 66, 60, 0.4)';
  c.beginPath();
  c.arc(0, 0, 6, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function drawWallFan(c: Ctx, x: number, y: number, s: number, t: number): void {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  // bracket / stem
  strokeRR(c, -4, -34, 8, 16, 3, 'rgba(90, 96, 106, 0.5)', 1);
  // guard ring
  c.fillStyle = 'rgba(238, 236, 228, 0.55)';
  c.beginPath();
  c.arc(0, 0, 44, 0, Math.PI * 2);
  c.fill();
  // blades
  c.save();
  c.rotate(t / 620);
  for (let i = 0; i < 3; i++) {
    c.save();
    c.rotate((i / 3) * Math.PI * 2);
    const g = c.createLinearGradient(0, 0, 0, -40);
    g.addColorStop(0, 'rgba(170, 178, 188, 0.85)');
    g.addColorStop(1, 'rgba(219, 224, 231, 0.95)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(16, -20, 6, -40);
    c.quadraticCurveTo(-8, -26, 0, 0);
    c.fill();
    c.restore();
  }
  c.restore();
  // grille
  c.strokeStyle = 'rgba(120, 128, 138, 0.65)';
  c.lineWidth = 1.2;
  for (let r = 10; r <= 44; r += 8) {
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.stroke();
  }
  c.lineWidth = 2.4;
  c.strokeStyle = 'rgba(104, 112, 124, 0.85)';
  c.beginPath();
  c.arc(0, 0, 45, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = '#8d95a2';
  c.beginPath();
  c.arc(0, 0, 6, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function drawPendant(c: Ctx, x: number, y: number, scale: number): void {
  c.strokeStyle = 'rgba(120, 96, 66, 0.55)';
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(x, WALL_Y);
  c.lineTo(x, y);
  c.stroke();
  c.fillStyle = '#4a3a2c';
  c.beginPath();
  c.moveTo(x - 13 * scale, y + 11 * scale);
  c.quadraticCurveTo(x, y - 4 * scale, x + 13 * scale, y + 11 * scale);
  c.closePath();
  c.fill();
  const g = c.createRadialGradient(x, y + 11 * scale, 0, x, y + 11 * scale, 26 * scale);
  g.addColorStop(0, 'rgba(255, 224, 152, 0.85)');
  g.addColorStop(1, 'rgba(255, 224, 152, 0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y + 11 * scale, 26 * scale, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#fff0c4';
  c.beginPath();
  c.ellipse(x, y + 11 * scale, 5 * scale, 2.2 * scale, 0, 0, Math.PI * 2);
  c.fill();
}

/* ───────────── furniture ───────────── */

export interface WorldItem {
  y: number;
  order?: number;
  draw: (c: Ctx, t: number) => void;
}

function woodTop(c: Ctx, x: number, y: number, w: number, h: number): CanvasGradient {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#eec894');
  g.addColorStop(0.45, '#ddb078');
  g.addColorStop(1, '#c6935c');
  void x;
  void w;
  return g;
}

function drawChairBack(c: Ctx, cx: number, y: number): void {
  // far-side chair, we see the backrest above the table edge
  ellipseShadow(c, cx, y + 30, 24, 5, 0.12);
  fillRR(c, cx - 21, y - 26, 8, 44, 3, '#3b2d24');
  fillRR(c, cx + 13, y - 26, 8, 44, 3, '#3b2d24');
  fillRR(c, cx - 21, y - 26, 42, 30, 8, '#4a382c');
  fillRR(c, cx - 17, y - 22, 34, 22, 6, '#5a4535');
  fillRR(c, cx - 17, y - 22, 34, 3, 2, 'rgba(255, 232, 200, 0.22)');
}

function drawChairFront(c: Ctx, cx: number, y: number): void {
  ellipseShadow(c, cx, y + 30, 24, 6, 0.14);
  // legs
  fillRR(c, cx - 18, y + 6, 6, 24, 2, '#3a2c23');
  fillRR(c, cx + 12, y + 6, 6, 24, 2, '#3a2c23');
  // seat
  fillRR(c, cx - 20, y - 4, 40, 16, 5, '#4a382c');
  fillRR(c, cx - 17, y - 2, 34, 9, 4, '#5b4636');
  // backrest (seen from the front, behind the seat)
  fillRR(c, cx - 21, y - 30, 42, 30, 9, '#4a382c');
  fillRR(c, cx - 17, y - 26, 34, 22, 7, '#5a4535');
  fillRR(c, cx - 17, y - 26, 34, 3, 2, 'rgba(255, 232, 200, 0.2)');
}

/** a warm wooden restaurant table with chairs, condiments and a napkin box */
function drawTable(c: Ctx, tb: DiningTable, t: number, withSettings: boolean): void {
  const { x, y, w, h } = tb;
  // chairs behind
  drawChairBack(c, x + w * 0.24, y - 10);
  drawChairBack(c, x + w * 0.74, y - 10);
  ellipseShadow(c, x + w / 2, y + h + 22, w * 0.56, 16, 0.2);

  // legs
  fillRR(c, x + 12, y + h - 8, 9, 30, 3, '#8b6439');
  fillRR(c, x + w - 21, y + h - 8, 9, 30, 3, '#8b6439');
  // front rail (table thickness)
  fillRR(c, x, y + h - 10, w, 18, 7, '#a87a49');
  // tabletop
  fillRR(c, x, y, w, h, 9, woodTop(c, x, y, w, h));
  c.save();
  rr(c, x, y, w, h, 9);
  c.clip();
  c.strokeStyle = 'rgba(150, 105, 58, 0.18)';
  c.lineWidth = 1;
  for (let i = 0; i < 7; i++) {
    const gy = y + 8 + i * 11 + rnd(i) * 4;
    c.beginPath();
    c.moveTo(x, gy);
    c.bezierCurveTo(x + w * 0.3, gy + 2.5, x + w * 0.7, gy - 2.5, x + w, gy + 1);
    c.stroke();
  }
  c.restore();
  strokeRR(c, x + 2, y + 2, w - 4, h - 6, 8, 'rgba(255, 246, 226, 0.55)', 1.6);

  // condiment bottles + napkin box on the left end
  const bx = x + w * 0.12;
  const by = y + h * 0.5;
  fillRR(c, bx - 12, by - 12, 26, 20, 4, '#7a4a2c');
  fillRR(c, bx - 10, by - 14, 22, 6, 3, '#8f5a36');
  fillRR(c, bx - 6, by - 22, 6, 10, 2, '#c62b22');
  fillRR(c, bx + 4, by - 21, 6, 9, 2, '#c62b22');
  // napkin holder
  fillRR(c, bx + 18, by - 6, 18, 13, 3, '#f2e7d4');
  c.fillStyle = '#fffdf6';
  c.fillRect(bx + 21, by - 14, 12, 10);

  if (withSettings) {
    // place settings for the 연회석 table — bowl, spoon, chopsticks
    for (const px of [x + w * 0.34, x + w * 0.45, x + w * 0.56, x + w * 0.67]) {
      const py = y + h * 0.4;
      c.fillStyle = '#fffdf6';
      c.beginPath();
      c.arc(px, py, 8, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#d9c9ac';
      c.lineWidth = 1;
      c.stroke();
      c.fillStyle = 'rgba(214, 198, 168, 0.5)';
      c.beginPath();
      c.arc(px, py, 4.6, 0, Math.PI * 2);
      c.fill();
      // spoon
      c.strokeStyle = '#c9ccd2';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(px + 12, py - 4);
      c.lineTo(px + 12, py + 8);
      c.stroke();
      // chopsticks laid flat
      c.strokeStyle = '#b08a5c';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(px + 17, py + 2);
      c.lineTo(px + 32, py - 2);
      c.moveTo(px + 17, py + 5.4);
      c.lineTo(px + 32, py + 1.4);
      c.stroke();
    }
  }

  // chair in front, off to the right so the worker has room
  drawChairFront(c, x + w * 0.92, y + h + 20);
  void t;
}

/** 뚝배기 — black earthenware pot full of milky bokguk */
export function drawTtukbaegi(c: Ctx, cx: number, cy: number, s: number, t: number, steam = true): void {
  c.save();
  c.translate(cx, cy);
  c.scale(s, s);
  // handles
  fillRR(c, -24, -3, 8, 8, 3, '#2b2b2b');
  fillRR(c, 16, -3, 8, 8, 3, '#2b2b2b');
  // body
  const g = c.createRadialGradient(-4, -6, 2, 0, -2, 22);
  g.addColorStop(0, '#4a4a48');
  g.addColorStop(0.6, '#2f2f2d');
  g.addColorStop(1, '#1d1d1c');
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(0, -2, 19, 15, 0, 0, Math.PI * 2);
  c.fill();
  // rim
  c.strokeStyle = '#5c5c58';
  c.lineWidth = 2.2;
  c.beginPath();
  c.ellipse(0, -3, 17.5, 13, 0, 0, Math.PI * 2);
  c.stroke();
  // soup
  c.fillStyle = '#f6f0dc';
  c.beginPath();
  c.ellipse(0, -3, 15, 10.5, 0, 0, Math.PI * 2);
  c.fill();
  // 미나리 + 콩나물
  c.strokeStyle = '#5f9b45';
  c.lineWidth = 1.7;
  c.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const a = -0.9 + i * 0.42;
    c.beginPath();
    c.moveTo(Math.cos(a) * -9, -6 + Math.sin(a) * 4);
    c.lineTo(Math.cos(a) * 9, -1 + Math.sin(a) * 6);
    c.stroke();
  }
  c.strokeStyle = '#f3e6bd';
  c.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.moveTo(-8 + i * 5, -7);
    c.quadraticCurveTo(-5 + i * 5, -3, -7 + i * 5, 1);
    c.stroke();
  }
  c.restore();
  if (steam) steamWisps(c, cx, cy - 7 * s, t, s * 1.2, 3);
}

/** 1인 상차림 — gray tray with the 뚝배기, rice and banchan plates */
export function drawServingTray(c: Ctx, cx: number, cy: number, s: number, t: number, steam = true): void {
  c.save();
  c.translate(cx, cy);
  c.scale(s, s);
  ellipseShadow(c, 0, 24, 50, 9, 0.18);
  // tray body
  fillRR(c, -46, -30, 92, 60, 12, '#c9c9c6');
  fillRR(c, -43, -27, 86, 54, 10, '#e8e8e4');
  strokeRR(c, -43, -27, 86, 54, 10, 'rgba(255, 255, 255, 0.6)', 1.4);

  const plate = (px: number, py: number, r: number, fill: string, kind: string): void => {
    c.fillStyle = '#fffdf7';
    c.beginPath();
    c.arc(px, py, r, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#d08a4e';
    c.lineWidth = 1.4;
    c.stroke();
    c.fillStyle = fill;
    if (kind === 'cube') {
      for (let i = 0; i < 3; i++) {
        c.fillRect(px - r * 0.55 + i * r * 0.42, py - r * 0.35, r * 0.36, r * 0.36);
      }
      c.beginPath();
      c.arc(px + r * 0.3, py + r * 0.3, r * 0.42, 0, Math.PI * 2);
      c.fill();
    } else if (kind === 'leaf') {
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.ellipse(px - r * 0.3 + i * r * 0.32, py, r * 0.4, r * 0.62, 0.4 - i * 0.4, 0, Math.PI * 2);
        c.fill();
      }
    } else if (kind === 'strip') {
      for (let i = 0; i < 3; i++) {
        c.fillRect(px - r * 0.55, py - r * 0.4 + i * r * 0.36, r * 1.1, r * 0.24);
      }
    } else if (kind === 'fry') {
      c.strokeStyle = fill;
      c.lineWidth = r * 0.24;
      c.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.moveTo(px - r * 0.5 + i * r * 0.3, py - r * 0.4);
        c.quadraticCurveTo(px - r * 0.2 + i * r * 0.3, py + r * 0.1, px - r * 0.45 + i * r * 0.3, py + r * 0.45);
        c.stroke();
      }
    } else {
      c.beginPath();
      c.arc(px, py, r * 0.62, 0, Math.PI * 2);
      c.fill();
    }
  };

  plate(-28, -15, 8.4, '#e2622f', 'cube'); // 깍두기
  plate(-9, -16, 8.4, '#4f8f3a', 'leaf'); // 초록나물
  plate(10, -16, 8.4, '#8a5a2b', 'fry'); // 멸치볶음
  plate(29, -17, 5.6, '#e2521f', 'dot'); // 초장
  plate(-29, 9, 8.6, '#fffdf7', 'dot'); // 밥 (white)
  plate(-9, 4, 8, '#3f6b2f', 'strip'); // 다시마
  // rice bowl rim
  c.strokeStyle = '#e6e0d2';
  c.lineWidth = 1.2;
  c.beginPath();
  c.arc(-29, 9, 6, 0, Math.PI * 2);
  c.stroke();

  c.restore();
  drawTtukbaegi(c, cx + 20 * s, cy + 9 * s, 0.82 * s, t, steam);
}

function drawCounterTop(c: Ctx, x: number, y: number, w: number, h: number): void {
  ellipseShadow(c, x + w / 2, y + h + 12, w * 0.55, 12, 0.18);
  // cabinet front
  fillRR(c, x, y + h * 0.6, w, h * 0.5, 6, '#cbb08a');
  fillRR(c, x + 6, y + h * 0.66, w - 12, h * 0.3, 4, '#dcc09a');
  c.strokeStyle = 'rgba(120, 88, 50, 0.25)';
  c.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    c.beginPath();
    c.moveTo(x + (i * w) / 5, y + h * 0.64);
    c.lineTo(x + (i * w) / 5, y + h * 0.96);
    c.stroke();
    // handles
    fillRR(c, x + (i * w) / 5 - 12, y + h * 0.72, 12, 3, 1.5, '#9c7c52');
  }
  // stainless top
  const g = c.createLinearGradient(0, y, 0, y + h * 0.6);
  g.addColorStop(0, '#f2efe6');
  g.addColorStop(0.35, '#e6e1d3');
  g.addColorStop(0.75, '#d6d0c0');
  g.addColorStop(1, '#c3bba9');
  fillRR(c, x, y, w, h * 0.62, 5, g);
  fillRR(c, x, y, w, 2.6, 1.5, 'rgba(255, 255, 255, 0.8)');
  c.strokeStyle = 'rgba(120, 100, 70, 0.35)';
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(x + 2, y + h * 0.6);
  c.lineTo(x + w - 2, y + h * 0.6);
  c.stroke();
}

function kitchenPass(c: Ctx, t: number): void {
  const x = 40;
  const y = 216;
  const w = 420;
  const h = 74;
  drawCounterTop(c, x, y, w, h);

  // 두 개의 복국 솥
  for (const [px, s] of [
    [x + 54, 1],
    [x + 136, 0.9],
  ] as const) {
    const py = y + 26;
    // pot body
    c.fillStyle = '#2c2c29';
    c.beginPath();
    c.ellipse(px, py + 2, 33 * s, 24 * s, 0, 0, Math.PI);
    c.fill();
    c.fillStyle = '#3a3a36';
    c.beginPath();
    c.ellipse(px - 6 * s, py + 6 * s, 22 * s, 12 * s, 0, 0, Math.PI);
    c.fill();
    // rim + soup
    c.fillStyle = '#232320';
    c.beginPath();
    c.ellipse(px, py - 1, 33 * s, 19 * s, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#f7f1de';
    c.beginPath();
    c.ellipse(px, py - 2, 28 * s, 15 * s, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#5a5a55';
    c.lineWidth = 2.2;
    c.beginPath();
    c.ellipse(px, py - 1, 31 * s, 17.5 * s, 0, 0, Math.PI * 2);
    c.stroke();
    // 미나리 · 콩나물
    c.strokeStyle = '#5f9b45';
    c.lineWidth = 1.8;
    c.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(px - 12 * s + i * 6 * s, py - 6 * s);
      c.lineTo(px - 4 * s + i * 6 * s, py + 2 * s);
      c.stroke();
    }
    steamWisps(c, px, py - 22 * s, t, 1, 2);
  }

  // 쌓아 둔 뚝배기
  for (let stack = 0; stack < 2; stack++) {
    const sx = x + 200 + stack * 44;
    for (let i = 0; i < 3; i++) {
      const sy = y + 26 - i * 10;
      c.fillStyle = '#242422';
      c.beginPath();
      c.ellipse(sx, sy + 1, 15, 8, 0, 0, Math.PI);
      c.fill();
      c.fillStyle = '#33332f';
      c.beginPath();
      c.ellipse(sx, sy - 1, 15, 7, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(180, 180, 172, 0.5)';
      c.lineWidth = 1;
      c.beginPath();
      c.ellipse(sx, sy - 1, 12, 5.4, 0, 0, Math.PI * 2);
      c.stroke();
    }
  }

  // 반찬 트레이
  for (let i = 0; i < 3; i++) {
    const tx = x + 298 + (i % 2) * 58;
    const ty = y + 10 + Math.floor(i / 2) * 28;
    fillRR(c, tx, ty, 50, 24, 5, '#7c7c78');
    fillRR(c, tx + 3, ty + 3, 44, 18, 4, '#eceae2');
    const cols = ['#4f8f3a', '#c0532c', '#c8a12e'];
    c.fillStyle = cols[i];
    c.beginPath();
    c.ellipse(tx + 15, ty + 12, 9, 5, 0.2, 0, Math.PI * 2);
    c.ellipse(tx + 34, ty + 12, 8, 4.6, -0.2, 0, Math.PI * 2);
    c.fill();
  }

  // 국자
  c.strokeStyle = '#b9bec6';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(x + 176, y + 6);
  c.lineTo(x + 160, y + 26);
  c.stroke();
  c.fillStyle = '#b9bec6';
  c.beginPath();
  c.arc(x + 158, y + 29, 6, 0, Math.PI * 2);
  c.fill();
}

function waterDispenser(c: Ctx, x: number, y: number): void {
  ellipseShadow(c, x, y + 4, 26, 7, 0.14);
  fillRR(c, x - 18, y - 52, 36, 52, 5, '#eef0ef');
  fillRR(c, x - 15, y - 49, 30, 20, 3, '#dfe3e4');
  c.fillStyle = '#8fc7e0';
  c.beginPath();
  c.ellipse(x, y - 62, 12, 14, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(255, 255, 255, 0.55)';
  c.beginPath();
  c.ellipse(x - 4, y - 66, 3, 7, 0, 0, Math.PI * 2);
  c.fill();
  fillRR(c, x - 8, y - 26, 5, 7, 2, '#7d8896');
  fillRR(c, x + 3, y - 26, 5, 7, 2, '#c0532c');
  fillRR(c, x - 12, y - 14, 24, 5, 2, '#dfe3e4');
}

function ticketCounter(c: Ctx, x: number, y: number): void {
  drawCounterTop(c, x, y, 112, 62);
  // register / ticket box
  fillRR(c, x + 12, y - 26, 40, 30, 4, '#e8e3d6');
  fillRR(c, x + 16, y - 22, 32, 12, 2, '#f7f4ea');
  c.fillStyle = 'rgba(90, 100, 110, 0.4)';
  for (let i = 0; i < 3; i++) c.fillRect(x + 19, y - 19 + i * 4, 22 - i * 5, 1.6);
  // water cups + napkins
  fillRR(c, x + 62, y - 16, 20, 16, 3, '#dfe8ee');
  c.fillStyle = 'rgba(255, 255, 255, 0.7)';
  c.fillRect(x + 65, y - 13, 3, 10);
  fillRR(c, x + 88, y - 14, 16, 14, 3, '#f2e7d4');
  c.fillStyle = '#fffdf6';
  c.fillRect(x + 90, y - 20, 12, 8);
  text(c, '계산', x + 56, y + 44, 8.5, 'rgba(120, 84, 46, 0.6)', 800);
}

function fridge(c: Ctx, x: number, y: number): void {
  ellipseShadow(c, x + 45, y + 96, 44, 10, 0.16);
  fillRR(c, x, y, 90, 96, 7, '#e6eae8');
  fillRR(c, x + 4, y + 4, 82, 40, 5, '#f3f6f4');
  fillRR(c, x + 4, y + 48, 82, 44, 5, '#eef2f0');
  c.strokeStyle = 'rgba(120, 130, 128, 0.4)';
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(x + 44, y + 4);
  c.lineTo(x + 44, y + 92);
  c.stroke();
  fillRR(c, x + 36, y + 20, 4, 16, 2, '#a9b2ae');
  fillRR(c, x + 50, y + 64, 4, 16, 2, '#a9b2ae');
  text(c, '김치', x + 45, y + 26, 9, 'rgba(90, 110, 100, 0.55)', 800);
}

function boxStack(c: Ctx, x: number, y: number): void {
  const box = (bx: number, by: number, w: number, h: number, col: string): void => {
    fillRR(c, bx, by, w, h, 3, col);
    c.strokeStyle = 'rgba(120, 88, 50, 0.35)';
    c.lineWidth = 1;
    c.strokeRect(bx + 0.5, by + 0.5, w - 1, h - 1);
    c.beginPath();
    c.moveTo(bx, by + h * 0.5);
    c.lineTo(bx + w, by + h * 0.5);
    c.stroke();
  };
  ellipseShadow(c, x + 28, y + 6, 32, 7, 0.14);
  box(x, y - 34, 44, 28, '#d8b587');
  box(x + 6, y - 8, 34, 14, '#e5c9a4');
  box(x + 48, y - 24, 32, 20, '#cfa87c');
  text(c, '복', x + 55, y - 14, 9, 'rgba(120, 88, 50, 0.55)', 800);
}

function plant(c: Ctx, x: number, y: number, scale: number, t: number): void {
  const s = scale;
  ellipseShadow(c, x, y + 2, 22 * s, 7 * s, 0.14);
  c.fillStyle = '#b9754a';
  c.beginPath();
  c.moveTo(x - 13 * s, y - 26 * s);
  c.lineTo(x + 13 * s, y - 26 * s);
  c.lineTo(x + 9 * s, y);
  c.lineTo(x - 9 * s, y);
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(255, 255, 255, 0.2)';
  c.fillRect(x - 12 * s, y - 26 * s, 24 * s, 4 * s);
  const sway = Math.sin(t / 1800 + x) * 0.05;
  c.save();
  c.translate(x, y - 26 * s);
  c.rotate(sway);
  const leaves = [
    { a: -1.9, l: 28, c: '#4f8f3a' },
    { a: -1.2, l: 34, c: '#3f7b2f' },
    { a: -0.5, l: 31, c: '#5c9c46' },
    { a: 0.2, l: 35, c: '#4a8a38' },
    { a: 0.9, l: 27, c: '#66a850' },
    { a: -2.5, l: 24, c: '#5c9c46' },
  ];
  for (const lf of leaves) {
    c.save();
    c.rotate(lf.a);
    c.fillStyle = lf.c;
    c.beginPath();
    c.ellipse(0, -lf.l * 0.5 * s, 7 * s, lf.l * 0.55 * s, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  c.restore();
}

function floorSign(c: Ctx, x: number, y: number): void {
  // hand-written "1인 상차림" A-frame sign
  ellipseShadow(c, x + 26, y + 60, 30, 6, 0.12);
  c.fillStyle = '#c9a36f';
  c.fillRect(x + 22, y + 44, 5, 16);
  fillRR(c, x, y, 52, 48, 4, '#fffdf3');
  strokeRR(c, x, y, 52, 48, 4, '#b99a70', 2);
  text(c, '1인', x + 26, y + 12, 10, '#c62b22', 800);
  text(c, '상차림', x + 26, y + 26, 10, '#2b3138', 800);
  text(c, '복국 13,000', x + 26, y + 38, 7, '#6b5238', 700);
}

function coatRack(c: Ctx, x: number, y: number): void {
  ellipseShadow(c, x, y + 2, 14, 4, 0.12);
  c.strokeStyle = '#8b6a44';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x, y - 60);
  c.stroke();
  c.beginPath();
  c.moveTo(x, y - 54);
  c.lineTo(x - 14, y - 46);
  c.moveTo(x, y - 54);
  c.lineTo(x + 14, y - 46);
  c.stroke();
  // apron hanging
  fillRR(c, x - 18, y - 44, 16, 30, 4, '#3c4f80');
}

/* ───────────── world assembly ───────────── */

export function buildWorld(): WorldItem[] {
  const items: WorldItem[] = [];

  // kitchen pass along the back-left wall
  items.push({ y: 300, draw: (c, t) => kitchenPass(c, t) });

  // the four working tables
  items.push({ y: TABLES.hoshi.y + TABLES.hoshi.h + 26, draw: (c, t) => drawTable(c, TABLES.hoshi, t, false) });
  items.push({ y: TABLES.claude.y + TABLES.claude.h + 26, draw: (c, t) => drawTable(c, TABLES.claude, t, false) });
  items.push({ y: TABLES.gemini.y + TABLES.gemini.h + 26, draw: (c, t) => drawTable(c, TABLES.gemini, t, false) });
  items.push({ y: TABLES.gpt.y + TABLES.gpt.h + 26, draw: (c, t) => drawTable(c, TABLES.gpt, t, false) });

  // 연회석 long table
  items.push({ y: BANQUET.y + BANQUET.h + 26, draw: (c, t) => drawTable(c, BANQUET, t, true) });

  // right side: water dispenser + ticket counter
  items.push({ y: 566, draw: (c) => waterDispenser(c, 1204, 566) });
  items.push({ y: 706, draw: (c) => ticketCounter(c, 1140, 662) });

  // left fringe: kimchi fridge, boxes, coat rack, plants
  items.push({ y: 660, draw: (c) => fridge(c, 40, 556) });
  items.push({ y: 720, draw: (c) => boxStack(c, 40, 726) });
  items.push({ y: 700, draw: (c) => coatRack(c, 452, 470) });
  items.push({ y: 790, draw: (c, t) => plant(c, 96, 784, 0.95, t) });
  items.push({ y: 790, draw: (c, t) => plant(c, 1240, 780, 1.05, t) });
  items.push({ y: 790, draw: (c, t) => plant(c, 470, 786, 0.85, t) });

  // 1인 상차림 sign by the water corner
  items.push({ y: 650, draw: (c) => floorSign(c, 1176, 578) });

  return items.sort((a, b) => a.y - b.y);
}

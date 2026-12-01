/* 「할매복국」 — warm hand-drawn Korean pufferfish-soup restaurant, Canvas 2D (character sprites only).
 *
 * Layout (3/4 dollhouse view, 1280×800):
 *   y 12..208   back wall — 주방 배식구(왼쪽, 벽 안쪽), 복국/할매 유리문, 실제 가게 메뉴판(오른쪽),
 *               연회석완비 세로 간판, 복어 박제 모빌
 *   y 208..788  terrazzo floor — 4 wooden tables, center 연회석 long table,
 *               center runner mat, water dispenser / ticket counter (right)
 *
 * 홀 바닥에는 주방 구조물이 없다 — 주방은 벽 안쪽 배식구로만 이어진다.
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
    label: '주방 · 배식구',
    x: 30,
    y: 200,
    w: 436,
    h: 128,
    rug: 'transparent',
    rugEdge: 'transparent',
    accent: '#b4471f',
    labelAt: { x: 248, y: 214 },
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
  pass: { x: 330, y: 300 },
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

  // 배식구 앞 서빙 매트 — 주방에서 상을 받아 나오는 자리
  fillRR(c, 246, 214, 168, 112, 14, 'rgba(206, 158, 104, 0.3)');
  strokeRR(c, 250, 218, 160, 104, 12, 'rgba(150, 100, 54, 0.34)', 1.3);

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
  // 왼쪽 벽: 안내문 + 연회석완비 세로 간판 + 손님 사인 액자 · 금연 스티커
  drawPoster(c, 40, 66, 62, 82);
  drawVerticalSign(c, 110, 56, 46, 110, '연회석완비');
  drawNoSmoking(c, 166, 50);
  drawFrame(c, 164, 84, 44, 32, 1);
  drawFrame(c, 164, 120, 44, 30, 2);
  drawFrame(c, 164, 154, 44, 26, 3);

  // 안쪽 주방 — 벽에 뚫린 배식구로만 이어진다 (홀 바닥에 구조물 없음)
  drawKitchenPass(c, 228, 44, 196, 156, t);

  // 출입구: 복국 · 할매 슬라이딩 글라스 도어
  drawDoors(c, 470, 42, 344, 164, t);

  // 오른쪽 벽: 실제 할매복국 메뉴판
  drawMenuBoard(c, 892, 12, 366, 192);

  // 환풍기(문 위) · 벽걸이 선풍기(메뉴판 옆)
  drawExhaustFan(c, 424, 18, 40, 26, t);
  drawWallFan(c, 852, 44, 0.7, t);

  // 벽 상단 복어 박제 모빌
  drawPufferMobiles(c, t);

  // pendant lamps over the tables
  drawPendant(c, 290, 26, 1);
  drawPendant(c, 646, 22, 1.1);
  drawPendant(c, 862, 24, 0.78);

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

/** 벽에 붙인 세로 간판 — 흰 바탕에 빨간 글씨 */
function drawVerticalSign(c: Ctx, x: number, y: number, w: number, h: number, label: string): void {
  c.save();
  c.shadowColor = 'rgba(80, 50, 22, 0.18)';
  c.shadowBlur = 6;
  c.shadowOffsetY = 2;
  fillRR(c, x, y, w, h, 3, '#fffdf3');
  c.restore();
  strokeRR(c, x, y, w, h, 3, '#c9b191', 1.8);
  verticalText(c, label, x + w / 2, y + h / 2, Math.min(20, (h - 12) / label.length / 1.06), '#c62b22');
}

/** 주방 배식구 — 벽 안쪽에서 국과 상이 나오는 창구 (홀 바닥에는 아무것도 없다) */
function drawKitchenPass(c: Ctx, x: number, y: number, w: number, h: number, t: number): void {
  // 목재 창틀
  fillRR(c, x - 7, y - 7, w + 14, h + 14, 5, '#bd9564');
  fillRR(c, x - 7, y - 7, w + 14, 4, 2, 'rgba(255, 246, 224, 0.5)');
  strokeRR(c, x - 7, y - 7, w + 14, h + 14, 5, 'rgba(104, 72, 38, 0.45)', 1.3);

  // 안쪽 주방 — 따뜻한 불빛이 번지는 어둠
  const room = c.createLinearGradient(0, y, 0, y + h);
  room.addColorStop(0, '#5e462c');
  room.addColorStop(0.38, '#8a6237');
  room.addColorStop(1, '#40301c');
  fillRR(c, x, y, w, h, 3, room);

  c.save();
  rr(c, x, y, w, h, 3);
  c.clip();
  // 주방 안쪽 불빛 (매달린 전등)
  const lx = x + w * 0.46;
  c.strokeStyle = 'rgba(255, 226, 170, 0.5)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(lx, y);
  c.lineTo(lx, y + 12);
  c.stroke();
  const glow = c.createRadialGradient(lx, y + 15, 2, lx, y + 15, w * 0.5);
  glow.addColorStop(0, 'rgba(255, 222, 150, 0.62)');
  glow.addColorStop(0.5, 'rgba(255, 214, 140, 0.22)');
  glow.addColorStop(1, 'rgba(255, 214, 140, 0)');
  c.fillStyle = glow;
  c.fillRect(x, y, w, h);
  c.fillStyle = 'rgba(255, 240, 196, 0.95)';
  c.beginPath();
  c.ellipse(lx, y + 14, 8, 3.2, 0, 0, Math.PI * 2);
  c.fill();

  // 안쪽 타일 벽
  c.strokeStyle = 'rgba(255, 236, 206, 0.09)';
  c.lineWidth = 0.9;
  for (let gx = x + 14; gx < x + w; gx += 22) {
    c.beginPath();
    c.moveTo(gx, y);
    c.lineTo(gx, y + h * 0.6);
    c.stroke();
  }
  for (let gy = y + 8; gy < y + h * 0.62; gy += 16) {
    c.beginPath();
    c.moveTo(x, gy);
    c.lineTo(x + w, gy);
    c.stroke();
  }

  // 벽 선반 + 그릇 그림자
  c.fillStyle = 'rgba(48, 32, 16, 0.55)';
  c.fillRect(x + 10, y + 34, w - 20, 4);
  for (let i = 0; i < 5; i++) {
    const px = x + 24 + i * 18;
    c.fillStyle = 'rgba(37, 26, 14, 0.75)';
    c.beginPath();
    c.ellipse(px, y + 30, 7.5, 3.6, 0, 0, Math.PI * 2);
    c.fill();
    c.fillRect(px - 7.5, y + 24, 15, 7);
  }
  c.restore();

  // 배식대 (창틀 안쪽에만 있는 얇은 스테인리스 상판)
  const sillY = y + h * 0.63;
  const steel = c.createLinearGradient(0, sillY, 0, sillY + 14);
  steel.addColorStop(0, '#f6f2e8');
  steel.addColorStop(0.4, '#e2dccd');
  steel.addColorStop(1, '#bdb3a0');
  fillRR(c, x + 2, sillY, w - 4, 14, 2, steel);
  fillRR(c, x + 2, sillY, w - 4, 2.2, 1, 'rgba(255, 255, 255, 0.9)');
  c.strokeStyle = 'rgba(90, 74, 52, 0.4)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(x + 2, sillY + 14);
  c.lineTo(x + w - 2, sillY + 14);
  c.stroke();

  // 배식대 아래 앞판 — 홀을 향한 스테인리스
  const frontTop = sillY + 14;
  const front = c.createLinearGradient(0, frontTop, 0, y + h);
  front.addColorStop(0, '#cdc6b5');
  front.addColorStop(0.35, '#dcd6c6');
  front.addColorStop(1, '#b6ad99');
  fillRR(c, x + 2, frontTop, w - 4, y + h - frontTop - 2, 2, front);
  c.strokeStyle = 'rgba(110, 92, 66, 0.28)';
  c.lineWidth = 0.9;
  for (let px = x + 46; px < x + w - 10; px += 44) {
    c.beginPath();
    c.moveTo(px, frontTop + 2);
    c.lineTo(px, y + h - 3);
    c.stroke();
  }
  c.fillStyle = 'rgba(255, 255, 255, 0.35)';
  c.fillRect(x + 3, frontTop + 2, w - 6, 1.6);

  // 배식대 위: 뚝배기 두 개 + 쟁반 하나, 김이 피어오른다
  for (const [px, s] of [
    [x + 46, 0.62],
    [x + 94, 0.56],
  ] as const) {
    const pr = 12 * s + 7;
    // 검은 뚝배기 몸통
    c.fillStyle = '#2a2a26';
    c.beginPath();
    c.ellipse(px, sillY - 1, pr, pr * 0.62, 0, 0, Math.PI * 2);
    c.fill();
    // 손잡이
    c.fillStyle = '#1e1e1b';
    c.fillRect(px - pr - 2, sillY - 3.4, 3.4, 3.6);
    c.fillRect(px + pr - 1.4, sillY - 3.4, 3.4, 3.6);
    // 하얀 국물
    c.fillStyle = '#f7f1de';
    c.beginPath();
    c.ellipse(px, sillY - 2.4, pr * 0.78, pr * 0.44, 0, 0, Math.PI * 2);
    c.fill();
    // 미나리 한 줌
    c.strokeStyle = 'rgba(112, 150, 84, 0.85)';
    c.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.moveTo(px - pr * 0.35 + i * pr * 0.3, sillY - 3);
      c.lineTo(px - pr * 0.15 + i * pr * 0.3, sillY - 1.4);
      c.stroke();
    }
    // 테두리
    c.strokeStyle = '#5a5a54';
    c.lineWidth = 1.1;
    c.beginPath();
    c.ellipse(px, sillY - 1, pr, pr * 0.62, 0, 0, Math.PI * 2);
    c.stroke();
    steamWisps(c, px, sillY - 10, t, 0.62, 2);
  }
  fillRR(c, x + 128, sillY - 9, 42, 9, 3, '#d9d8d2');
  fillRR(c, x + 130, sillY - 8, 38, 7, 2.5, '#f0efeb');
  c.strokeStyle = '#cfcac0';
  c.lineWidth = 0.8;
  c.beginPath();
  c.arc(x + 141, sillY - 3.5, 3, 0, Math.PI * 2);
  c.arc(x + 155, sillY - 3.5, 3, 0, Math.PI * 2);
  c.stroke();

  // 유리 반사 한 줄
  c.save();
  rr(c, x, y, w, h, 3);
  c.clip();
  c.globalAlpha = 0.1;
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.moveTo(x + w * 0.08, y + h);
  c.lineTo(x + w * 0.4, y);
  c.lineTo(x + w * 0.5, y);
  c.lineTo(x + w * 0.18, y + h);
  c.closePath();
  c.fill();
  c.restore();
  c.globalAlpha = 1;

}

/* ── 벽 상단 복어 박제 모빌 ── */

interface MobileDef {
  x: number;
  /** 물고기 중심 y */
  y: number;
  s: number;
  kind: 'spiky' | 'puff';
  /** 줄이 기우는 방향 (rad) */
  lean: number;
}

const PUFFER_MOBILES: MobileDef[] = [
  { x: 74, y: 44, s: 0.8, kind: 'spiky', lean: -0.06 },
  { x: 148, y: 38, s: 0.62, kind: 'puff', lean: 0.04 },
  { x: 198, y: 42, s: 0.7, kind: 'spiky', lean: -0.04 },
  { x: 262, y: 36, s: 0.82, kind: 'puff', lean: 0.05 },
  { x: 392, y: 34, s: 0.66, kind: 'spiky', lean: -0.03 },
  { x: 508, y: 38, s: 0.86, kind: 'puff', lean: 0.06 },
  { x: 598, y: 34, s: 0.68, kind: 'spiky', lean: -0.05 },
  { x: 762, y: 38, s: 0.78, kind: 'spiky', lean: 0.04 },
];

function drawPufferMobiles(c: Ctx, t: number): void {
  PUFFER_MOBILES.forEach((m, i) => drawPufferMobile(c, m, t, i * 1.7));
}

function drawPufferMobile(c: Ctx, m: MobileDef, t: number, seed: number): void {
  const swing = Math.sin(t / 2400 + seed) * 0.045;
  c.save();
  c.translate(m.x, m.y);
  c.rotate(m.lean + swing);

  // 못에서 내려온 가는 줄
  c.strokeStyle = 'rgba(96, 84, 68, 0.5)';
  c.lineWidth = 0.8;
  c.beginPath();
  c.moveTo(0, WALL_Y - m.y);
  c.lineTo(0, 0);
  c.stroke();

  if (m.kind === 'spiky') {
    const r = 13 * m.s;
    // 가시
    c.fillStyle = '#8a7050';
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      const tip = r * 1.42;
      c.beginPath();
      c.moveTo(Math.cos(a - 0.1) * r * 0.94, Math.sin(a - 0.1) * r * 0.94);
      c.lineTo(Math.cos(a) * tip, Math.sin(a) * tip);
      c.lineTo(Math.cos(a + 0.1) * r * 0.94, Math.sin(a + 0.1) * r * 0.94);
      c.closePath();
      c.fill();
    }
    // 몸통
    const g = c.createRadialGradient(-r * 0.35, -r * 0.4, 1, 0, 0, r * 1.15);
    g.addColorStop(0, '#d9c8a6');
    g.addColorStop(0.55, '#c3b08d');
    g.addColorStop(1, '#a08a68');
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(0, 0, r, r * 0.96, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(110, 88, 60, 0.55)';
    c.lineWidth = 0.7;
    c.stroke();
    // 얼룩
    c.fillStyle = 'rgba(96, 74, 48, 0.42)';
    for (const [dx, dy, rr2] of [
      [-0.35, -0.2, 0.22],
      [0.15, -0.42, 0.18],
      [0.36, 0.12, 0.2],
      [-0.15, 0.4, 0.17],
    ] as const) {
      c.beginPath();
      c.arc(dx * r, dy * r, rr2 * r, 0, Math.PI * 2);
      c.fill();
    }
    // 눈 · 입
    c.fillStyle = '#fffdf4';
    c.beginPath();
    c.arc(-r * 0.5, -r * 0.16, r * 0.2, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#2a2118';
    c.beginPath();
    c.arc(-r * 0.53, -r * 0.16, r * 0.11, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255, 255, 255, 0.85)';
    c.beginPath();
    c.arc(-r * 0.57, -r * 0.21, r * 0.045, 0, Math.PI * 2);
    c.fill();
    // 꼬리
    c.fillStyle = '#a08a68';
    c.beginPath();
    c.moveTo(r * 0.92, -r * 0.06);
    c.lineTo(r * 1.5, -r * 0.34);
    c.lineTo(r * 1.48, r * 0.3);
    c.closePath();
    c.fill();
  } else {
    // 볼록한 복어 — 통통한 몸통에 위로 선 꼬리, 옆지느러미
    const rx = 12.5 * m.s;
    const ry = 14 * m.s;
    const g = c.createRadialGradient(-rx * 0.4, -ry * 0.45, 1, 0, 0, ry * 1.3);
    g.addColorStop(0, '#fffaea');
    g.addColorStop(0.42, '#f3e8ce');
    g.addColorStop(1, '#c9b791');
    // 꼬리 (위로)
    c.fillStyle = '#d9c9a4';
    c.beginPath();
    c.moveTo(-rx * 0.12, -ry * 0.9);
    c.quadraticCurveTo(-rx * 0.1, -ry * 1.5, rx * 0.5, -ry * 1.45);
    c.quadraticCurveTo(rx * 0.38, -ry * 1.16, rx * 0.3, -ry * 0.92);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(120, 100, 70, 0.5)';
    c.lineWidth = 0.6;
    c.stroke();
    // 몸통
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(120, 100, 70, 0.55)';
    c.lineWidth = 0.7;
    c.stroke();
    // 등 점무늬
    c.fillStyle = 'rgba(150, 126, 92, 0.42)';
    for (const [dx, dy, rr2] of [
      [-0.28, -0.34, 0.15],
      [0.22, -0.46, 0.12],
      [0.42, 0.02, 0.13],
      [-0.06, 0.16, 0.11],
      [0.2, 0.42, 0.09],
    ] as const) {
      c.beginPath();
      c.arc(dx * rx, dy * ry, rr2 * rx, 0, Math.PI * 2);
      c.fill();
    }
    // 옆지느러미
    c.fillStyle = 'rgba(224, 210, 180, 0.98)';
    c.strokeStyle = 'rgba(130, 110, 78, 0.35)';
    c.lineWidth = 0.5;
    c.beginPath();
    c.ellipse(-rx * 0.62, ry * 0.2, rx * 0.34, rx * 0.17, -0.55, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    // 입 (뾰족한 주둥이)
    c.fillStyle = '#e9dcc0';
    c.beginPath();
    c.moveTo(-rx * 0.86, ry * 0.14);
    c.quadraticCurveTo(-rx * 1.28, ry * 0.1, -rx * 1.3, ry * 0.34);
    c.quadraticCurveTo(-rx * 1.02, ry * 0.36, -rx * 0.84, ry * 0.32);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(120, 100, 70, 0.5)';
    c.lineWidth = 0.5;
    c.stroke();
    // 눈
    c.fillStyle = '#2a2118';
    c.beginPath();
    c.arc(-rx * 0.42, -ry * 0.3, rx * 0.11, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255, 255, 255, 0.85)';
    c.beginPath();
    c.arc(-rx * 0.45, -ry * 0.34, rx * 0.045, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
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

/* ── 실제 가게 메뉴판 (빛나님이 보내 준 할매복국 간판 그대로) ── */

const MENU_LEFT: [string, string][] = [
  ['참복국', '20,000'],
  ['참매운탕', '20,000'],
  ['까치복국', '18,000'],
  ['까치매운탕', '18,000'],
  ['밀복국', '15,000'],
  ['밀복매운탕', '15,000'],
  ['은복국', '10,000'],
  ['은매운탕', '10,000'],
];

const MENU_SPECIAL: [string, string][] = [
  ['참복특', '30,000'],
  ['까치특', '25,000'],
  ['밀복특', '23,000'],
];

const MENU_MIDDLE: [string, string][] = [
  ['밀복껍질무침', '20,000'],
  ['곤탕', '20,000'],
  ['소주', '4,000'],
  ['맥주', '4,000'],
  ['청하', '5,000'],
  ['막걸리', '4,000'],
  ['음료수', '2,000'],
];

const MENU_RIGHT: [string, string, string][] = [
  ['참복수육', '80,000', '70,000'],
  ['까치수육', '70,000', '60,000'],
  ['밀복수육', '70,000', '60,000'],
  ['은복수육', '50,000', '40,000'],
];

function drawMenuBoard(c: Ctx, x: number, y: number, w: number, h: number): void {
  c.save();
  c.shadowColor = 'rgba(70, 44, 18, 0.2)';
  c.shadowBlur = 12;
  c.shadowOffsetY = 3;
  fillRR(c, x, y, w, h, 3, '#fffdf4');
  c.restore();
  strokeRR(c, x, y, w, h, 3, '#7d6349', 2.6);
  // 위쪽 고정 레일
  fillRR(c, x - 4, y - 6, w + 8, 7, 3, '#b9a184');
  fillRR(c, x - 4, y - 6, w + 8, 2.2, 1, 'rgba(255, 250, 236, 0.55)');

  // 상단: 복어 두 마리 + 할매복국
  drawPufferfish(c, x + 34, y + 19, 0.68);
  c.save();
  c.translate(x + w - 32, y + 21);
  c.scale(-1, 1);
  drawPufferfish(c, 0, 0, 0.6);
  c.restore();
  text(c, '할매복국', x + w / 2 + 2, y + 20, 21, '#1e232a', 800);

  const top = y + 34;
  const bottom = y + h - 6;
  const bodyH = bottom - top;
  c.strokeStyle = 'rgba(120, 96, 64, 0.5)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(x + 9, top - 2);
  c.lineTo(x + w - 9, top - 2);
  c.stroke();

  const c1x = x + 11;
  const c1r = x + 121;
  const c2x = x + 133;
  const c2r = x + 238;
  const c3x = x + 254;
  const c3r = x + w - 10;

  // 열 구분선
  c.strokeStyle = 'rgba(160, 140, 108, 0.28)';
  c.lineWidth = 0.8;
  for (const lx of [x + 126, x + 247]) {
    c.beginPath();
    c.moveTo(lx, top + 1);
    c.lineTo(lx, bottom - 1);
    c.stroke();
  }

  // ── 왼쪽 열: 복국 · 매운탕 ──
  const pitch1 = bodyH / MENU_LEFT.length;
  MENU_LEFT.forEach(([name, price], i) => {
    const ry = top + pitch1 * (i + 0.5);
    text(c, name, c1x, ry, 10.2, '#20242a', 700, 'left');
    text(c, `\u20a9${price}`, c1r, ry, 9.6, '#1b2a48', 800, 'right');
  });

  // ── 가운데 열: 특(테두리 박스) + 나머지 ──
  const boxPitch = (bodyH * 0.28) / MENU_SPECIAL.length;
  const boxH = boxPitch * MENU_SPECIAL.length;
  fillRR(c, c2x - 6, top, c2r - c2x + 12, boxH, 2, 'rgba(255, 251, 238, 0.9)');
  strokeRR(c, c2x - 6, top, c2r - c2x + 12, boxH, 2, '#5d4a34', 1.6);
  MENU_SPECIAL.forEach(([name, price], i) => {
    const ry = top + boxPitch * (i + 0.5);
    text(c, name, c2x, ry, 8.8, '#20242a', 800, 'left');
    text(c, `\u20a9${price}`, c2r, ry, 8.4, '#1b2a48', 800, 'right');
  });
  const midTop = top + boxH + 3.5;
  const midPitch = (bottom - midTop) / MENU_MIDDLE.length;
  MENU_MIDDLE.forEach(([name, price], i) => {
    const ry = midTop + midPitch * (i + 0.5);
    const long = name.length > 4;
    text(c, name, c2x + (long ? 0 : 5), ry, long ? 7.8 : 8.6, '#20242a', 700, 'left');
    text(c, `\u20a9${price}`, c2r, ry, 8.2, '#1b2a48', 800, 'right');
  });

  // ── 오른쪽 열: 수육 大/小 · 복찜 · 김치 ──
  const rightRows = MENU_RIGHT.length * 2 + 2;
  const pitch3 = bodyH / rightRows;
  MENU_RIGHT.forEach(([name, big, small], i) => {
    const r0 = top + pitch3 * (i * 2 + 0.5);
    text(c, name, c3x, r0, 8.6, '#20242a', 700, 'left');
    const pwBig = priceWidth(c, big);
    text(c, '大', c3r - pwBig - 4, r0, 7.4, '#4a4136', 800, 'right');
    text(c, `\u20a9${big}`, c3r, r0, 8.2, '#1b2a48', 800, 'right');
    const r1 = top + pitch3 * (i * 2 + 1.5);
    const pwSmall = priceWidth(c, small);
    text(c, '小', c3r - pwSmall - 4, r1, 7.4, '#4a4136', 800, 'right');
    text(c, `\u20a9${small}`, c3r, r1, 8.2, '#1b2a48', 800, 'right');
  });
  const yBok = top + pitch3 * (MENU_RIGHT.length * 2 + 0.5);
  text(c, '복찜', c3x, yBok, 9.4, '#20242a', 800, 'left');
  const yKimchi = top + pitch3 * (MENU_RIGHT.length * 2 + 1.5);
  text(c, '김치', c3x, yKimchi, 8.2, '#20242a', 700, 'left');
  text(c, '국내산·직접담음', c3r - 3, yKimchi, 6.2, '#7a5a34', 700, 'right');
}

/** 가격 글씨 폭 — 大/小 를 겹치지 않게 배치하기 위해 */
function priceWidth(c: Ctx, price: string): number {
  c.font = FONT(800, 8.2);
  return c.measureText(`\u20a9${price}`).width;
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

/* Vector-drawn 2D office (3/4 top-down "dollhouse" view) — no image assets. */

export const WORLD_W = 1280;
export const WORLD_H = 800;
export const ROOM_X = 16;
export const ROOM_Y = 14;
export const WALL_Y = 14;
export const FLOOR_Y = 96;
export const ROOM_W = WORLD_W - 32;
export const ROOM_H = WORLD_H - 28;

export interface Zone {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rug: string;
  rugEdge: string;
  wall?: string;
  accent: string;
}

export const ZONES: Zone[] = [
  {
    id: 'boss',
    label: '부장실',
    x: 26,
    y: 104,
    w: 288,
    h: 250,
    rug: 'rgba(214, 201, 232, 0.45)',
    rugEdge: 'rgba(160, 138, 196, 0.35)',
    accent: '#7c6bb0',
  },
  {
    id: 'youtube',
    label: '유튜브 기획·제작존',
    x: 330,
    y: 104,
    w: 370,
    h: 250,
    rug: 'rgba(255, 221, 210, 0.5)',
    rugEdge: 'rgba(226, 155, 132, 0.32)',
    accent: '#d97757',
  },
  {
    id: 'game',
    label: '게임 개발존',
    x: 714,
    y: 104,
    w: 540,
    h: 250,
    rug: 'rgba(199, 219, 245, 0.5)',
    rugEdge: 'rgba(120, 158, 214, 0.3)',
    wall: '#2e3448',
    accent: '#4d6aa8',
  },
  {
    id: 'meeting',
    label: '회의 테이블',
    x: 26,
    y: 430,
    w: 404,
    h: 346,
    rug: 'rgba(206, 231, 214, 0.5)',
    rugEdge: 'rgba(126, 175, 143, 0.34)',
    accent: '#5f9b76',
  },
  {
    id: 'blog',
    label: '블로그존',
    x: 444,
    y: 430,
    w: 356,
    h: 346,
    rug: 'rgba(255, 231, 193, 0.52)',
    rugEdge: 'rgba(219, 170, 92, 0.33)',
    accent: '#c9963a',
  },
  {
    id: 'lounge',
    label: '휴게실',
    x: 814,
    y: 430,
    w: 440,
    h: 346,
    rug: 'rgba(228, 222, 240, 0.46)',
    rugEdge: 'rgba(158, 148, 190, 0.3)',
    accent: '#8878b8',
  },
];

export const ZONE_BY_ID = Object.fromEntries(ZONES.map((z) => [z.id, z]));

export const SEATS = {
  meeting: [
    { x: 126, y: 566 },
    { x: 214, y: 556 },
    { x: 302, y: 566 },
    { x: 126, y: 706 },
    { x: 214, y: 716 },
    { x: 302, y: 706 },
  ],
  sofa: [
    { x: 1000, y: 702 },
    { x: 1082, y: 702 },
    { x: 1164, y: 702 },
  ],
  coffee: { x: 1196, y: 560 },
  window: { x: 150, y: 320 },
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
  g.addColorStop(0, `rgba(60, 44, 30, ${a})`);
  g.addColorStop(0.65, `rgba(60, 44, 30, ${a * 0.55})`);
  g.addColorStop(1, 'rgba(60, 44, 30, 0)');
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

/* ───────────── room shell ───────────── */

export function drawRoom(ctx: Ctx, t: number): void {
  const c = ctx;

  // floor shadow / room base
  c.save();
  c.shadowColor = 'rgba(42, 52, 68, 0.22)';
  c.shadowBlur = 28;
  c.shadowOffsetY = 12;
  fillRR(c, ROOM_X, ROOM_Y, ROOM_W, ROOM_H, 22, '#f5ecdd');
  c.restore();

  // back wall
  const wallG = c.createLinearGradient(0, WALL_Y, 0, FLOOR_Y + 10);
  wallG.addColorStop(0, '#fdf9f1');
  wallG.addColorStop(1, '#f2eadb');
  fillRR(c, ROOM_X, ROOM_Y, ROOM_W, FLOOR_Y - ROOM_Y + 8, 22, wallG);

  // accent wall behind the game dev zone
  const gz = ZONE_BY_ID.game;
  fillRR(c, gz.x + 6, ROOM_Y + 6, gz.w - 12, FLOOR_Y - ROOM_Y - 4, 10, '#333a50');

  // floor
  const floorG = c.createLinearGradient(0, FLOOR_Y, 0, ROOM_Y + ROOM_H);
  floorG.addColorStop(0, '#f6ead9');
  floorG.addColorStop(0.55, '#f2e3cf');
  floorG.addColorStop(1, '#ecdbc4');
  fillRR(c, ROOM_X + 8, FLOOR_Y - 2, ROOM_W - 16, ROOM_H - FLOOR_Y + ROOM_Y - 6, 12, floorG);

  drawFloorPlanks(c);
  drawWalls(c, t);
  drawZoneRugs(c);
  drawAisleRunner(c);
  drawZoneLabels(c);
  drawLightPools(c, t);
  drawBaseboard(c);
}

function drawFloorPlanks(c: Ctx): void {
  const left = ROOM_X + 8;
  const right = ROOM_X + ROOM_W - 8;
  const top = FLOOR_Y - 2;
  const bottom = ROOM_Y + ROOM_H - 8;
  c.save();
  rr(c, left, top, right - left, bottom - top, 12);
  c.clip();

  for (let y = top, row = 0; y < bottom; y += 27, row++) {
    if (row % 2 === 1) {
      c.fillStyle = 'rgba(255, 250, 240, 0.34)';
      c.fillRect(left, y, right - left, 27);
    }
    c.strokeStyle = 'rgba(196, 167, 132, 0.32)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(left, y + 0.5);
    c.lineTo(right, y + 0.5);
    c.stroke();

    const offset = (row % 2) * 90;
    for (let x = left + offset; x < right; x += 182) {
      const seam = x + rnd(row * 13 + x) * 20;
      c.strokeStyle = 'rgba(196, 167, 132, 0.2)';
      c.beginPath();
      c.moveTo(seam, y + 4);
      c.lineTo(seam, y + 23);
      c.stroke();
    }
  }
  c.restore();
}

function drawBaseboard(c: Ctx): void {
  const g = c.createLinearGradient(0, FLOOR_Y - 8, 0, FLOOR_Y + 6);
  g.addColorStop(0, 'rgba(160, 134, 102, 0.22)');
  g.addColorStop(1, 'rgba(160, 134, 102, 0)');
  c.fillStyle = g;
  c.fillRect(ROOM_X + 10, FLOOR_Y - 8, ROOM_W - 20, 14);
  c.fillStyle = '#e3d6c1';
  c.fillRect(ROOM_X + 12, FLOOR_Y - 9, ROOM_W - 24, 4);
}

function drawZoneRugs(c: Ctx): void {
  for (const z of ZONES) {
    const x = z.x + 14;
    const y = z.y + 42;
    const w = z.w - 28;
    const h = z.h - 62;
    fillRR(c, x, y, w, h, 18, z.rug);
    strokeRR(c, x + 3, y + 3, w - 6, h - 6, 15, z.rugEdge, 1.5);
    // soft inner pattern
    c.save();
    rr(c, x, y, w, h, 18);
    c.clip();
    c.globalAlpha = 0.35;
    c.strokeStyle = z.rugEdge;
    c.lineWidth = 1;
    for (let i = -h; i < w; i += 26) {
      c.beginPath();
      c.moveTo(x + i, y + h);
      c.lineTo(x + i + h, y);
      c.stroke();
    }
    c.restore();
  }
}

function drawAisleRunner(c: Ctx): void {
  const x = 76;
  const y = 404;
  const w = 1128;
  const h = 46;
  fillRR(c, x, y, w, h, 18, 'rgba(255, 252, 244, 0.36)');
  c.save();
  rr(c, x, y, w, h, 18);
  c.clip();
  c.strokeStyle = 'rgba(200, 176, 140, 0.22)';
  c.lineWidth = 1;
  c.setLineDash([6, 7]);
  c.beginPath();
  c.moveTo(x + 10, y + 6);
  c.lineTo(x + w - 10, y + 6);
  c.moveTo(x + 10, y + h - 6);
  c.lineTo(x + w - 10, y + h - 6);
  c.stroke();
  c.setLineDash([]);
  for (let i = 0; i < 28; i++) {
    const dx = x + 40 + i * 40;
    c.fillStyle = 'rgba(206, 184, 150, 0.18)';
    c.beginPath();
    c.moveTo(dx, y + h / 2 - 4);
    c.lineTo(dx + 5, y + h / 2);
    c.lineTo(dx, y + h / 2 + 4);
    c.lineTo(dx - 5, y + h / 2);
    c.closePath();
    c.fill();
  }
  c.restore();
}

function drawZoneLabels(c: Ctx): void {
  for (const z of ZONES) {
    const label = z.label;
    c.font = FONT(800, 12.5);
    const w = c.measureText(label).width + 34;
    const x = z.x + 14;
    const y = z.y < 400 ? z.y + z.h - 32 : z.y + 12;
    fillRR(c, x, y, w, 22, 11, 'rgba(255, 253, 247, 0.9)');
    strokeRR(c, x, y, w, 22, 11, 'rgba(190, 178, 158, 0.45)', 1);
    c.fillStyle = z.accent;
    c.beginPath();
    c.arc(x + 12, y + 11.5, 3.2, 0, Math.PI * 2);
    c.fill();
    text(c, label, x + 20, y + 12, 12, '#5a6577', 800, 'left');
  }
}

function drawLightPools(c: Ctx, t: number): void {
  const lamps = [
    { x: 190, y: 196, r: 180 },
    { x: 520, y: 200, r: 210 },
    { x: 900, y: 196, r: 240 },
    { x: 300, y: 620, r: 210 },
    { x: 1050, y: 620, r: 200 },
  ];
  for (const l of lamps) {
    const flicker = 0.92 + Math.sin(t / 1800 + l.x) * 0.04;
    const g = c.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
    g.addColorStop(0, `rgba(255, 240, 205, ${0.2 * flicker})`);
    g.addColorStop(0.6, `rgba(255, 240, 205, ${0.07 * flicker})`);
    g.addColorStop(1, 'rgba(255, 240, 205, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(l.x, l.y, l.r, 0, Math.PI * 2);
    c.fill();
  }
}

function drawWalls(c: Ctx, t: number): void {
  const gz = ZONE_BY_ID.game;

  // windows
  drawWindow(c, 56, 26, 102, 50, t);
  drawWindow(c, 1120, 30, 104, 52, t);

  // game zone wall: whiteboard with boss sketch
  drawWhiteboard(c, 860, 24, 210, 58);

  // youtube wall: storyboard board
  drawStoryboard(c, 372, 24, 190, 58);

  // boss office: framed certificate + shelf clock
  fillRR(c, 262, 28, 40, 30, 4, '#fffdf7');
  strokeRR(c, 262, 28, 40, 30, 4, '#c9b390', 2);
  c.strokeStyle = '#b9a37e';
  c.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.moveTo(269, 38 + i * 5);
    c.lineTo(292 - i * 4, 38 + i * 5);
    c.stroke();
  }

  // wall clock (meeting area, on the wall above aisle)
  drawClock(c, 760, 52, t);

  // pendant lamps
  drawPendant(c, 190, 40, 1);
  drawPendant(c, 622, 38, 1.1);
  drawPendant(c, 806, 36, 1.12);
  drawPendant(c, 1094, 40, 0.95);

  // lounge wall shelf with mugs
  fillRR(c, 880, 22, 150, 10, 4, '#d9c3a4');
  for (let i = 0; i < 5; i++) {
    const mx = 890 + i * 27;
    const colors = ['#e8b34a', '#d97757', '#7fb2a5', '#c9b8e0', '#f0e0c0'];
    fillRR(c, mx, 30, 14, 12, 3, colors[i]);
    c.strokeStyle = 'rgba(255,255,255,0.7)';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(mx + 15, 36, 4, -Math.PI / 2, Math.PI / 2);
    c.stroke();
    c.fillStyle = 'rgba(90, 70, 50, 0.18)';
    c.beginPath();
    c.ellipse(mx + 7, 44, 10, 3, 0, 0, Math.PI * 2);
    c.fill();
  }

  // game zone accent wall glow strip
  c.fillStyle = 'rgba(120, 160, 255, 0.2)';
  c.fillRect(gz.x + 30, FLOOR_Y - 14, gz.w - 60, 3);
  c.fillStyle = 'rgba(232, 179, 74, 0.35)';
  c.fillRect(gz.x + 30, FLOOR_Y - 10, gz.w - 60, 1.5);
}

function drawWindow(c: Ctx, x: number, y: number, w: number, h: number, t: number): void {
  const sky = c.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, '#cfe6fb');
  sky.addColorStop(0.6, '#e8f3fd');
  sky.addColorStop(1, '#f6fbff');
  fillRR(c, x, y, w, h, 7, '#f8f3e8');
  fillRR(c, x + 4, y + 4, w - 8, h - 8, 4, sky);

  // clouds
  c.fillStyle = 'rgba(255, 255, 255, 0.85)';
  const drift = Math.sin(t / 6000) * 3;
  c.beginPath();
  c.ellipse(x + 26 + drift, y + 18, 13, 5, 0, 0, Math.PI * 2);
  c.ellipse(x + 36 + drift, y + 16, 8, 4, 0, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.ellipse(x + 68 + drift, y + 30, 11, 4, 0, 0, Math.PI * 2);
  c.fill();

  // sun haze
  const g = c.createRadialGradient(x + w * 0.72, y + 12, 0, x + w * 0.72, y + 12, 26);
  g.addColorStop(0, 'rgba(255, 235, 180, 0.95)');
  g.addColorStop(1, 'rgba(255, 235, 180, 0)');
  c.fillStyle = g;
  c.fillRect(x, y, w, h);

  c.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x + w / 2, y + 4);
  c.lineTo(x + w / 2, y + h - 4);
  c.moveTo(x + 4, y + h / 2);
  c.lineTo(x + w - 4, y + h / 2);
  c.stroke();

  strokeRR(c, x + 1, y + 1, w - 2, h - 2, 7, '#dcccb4', 2);
  // sill
  fillRR(c, x - 4, y + h - 1, w + 8, 5, 3, '#e4d3b9');
}

function drawStoryboard(c: Ctx, x: number, y: number, w: number, h: number): void {
  fillRR(c, x, y, w, h, 5, '#fdfaf2');
  strokeRR(c, x, y, w, h, 5, '#d8c6aa', 2);
  for (let i = 0; i < 3; i++) {
    const px = x + 8 + i * 60;
    fillRR(c, px, y + 8, 50, 34, 3, '#f1e7d4');
    c.strokeStyle = '#b9a68b';
    c.lineWidth = 1;
    c.strokeRect(px + 0.5, y + 8.5, 49, 33);
    c.fillStyle = i === 0 ? '#d97757' : i === 1 ? '#7f9fce' : '#e0b25a';
    c.globalAlpha = 0.55;
    c.beginPath();
    c.arc(px + 25, y + 24, 8, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
    text(c, ['HOOK', 'BODY', 'CTA'][i], px + 25, y + 49, 6.5, '#9a8668', 800);
  }
  // arrow marks
  c.strokeStyle = '#c8ab7f';
  c.lineWidth = 1.4;
  for (let i = 0; i < 2; i++) {
    const ax = x + 58 + i * 60;
    c.beginPath();
    c.moveTo(ax, y + 25);
    c.lineTo(ax + 10, y + 25);
    c.moveTo(ax + 7, y + 22);
    c.lineTo(ax + 10, y + 25);
    c.lineTo(ax + 7, y + 28);
    c.stroke();
  }
  text(c, '이번 주 숏츠 3편', x + w - 42, y + h - 8, 7, '#a4906f', 700);
}

function drawWhiteboard(c: Ctx, x: number, y: number, w: number, h: number): void {
  fillRR(c, x, y, w, h, 4, '#f6f8fb');
  strokeRR(c, x, y, w, h, 4, '#b9c4d4', 3);
  // boss diagram
  c.strokeStyle = '#6b83a8';
  c.lineWidth = 1.2;
  c.beginPath();
  c.arc(x + 32, y + 26, 13, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.moveTo(x + 45, y + 26);
  c.lineTo(x + 74, y + 14);
  c.moveTo(x + 45, y + 26);
  c.lineTo(x + 74, y + 38);
  c.stroke();
  c.beginPath();
  c.arc(x + 86, y + 14, 8, 0, Math.PI * 2);
  c.arc(x + 86, y + 38, 8, 0, Math.PI * 2);
  c.stroke();
  // hp bars
  c.fillStyle = '#8fb3e0';
  c.fillRect(x + 108, y + 12, 44, 6);
  c.fillStyle = '#e0b25a';
  c.fillRect(x + 108, y + 24, 30, 6);
  c.fillStyle = '#d97757';
  c.fillRect(x + 108, y + 36, 22, 3);
  text(c, 'BOSS · 3 PHASE', x + 146, y + 46, 7.2, '#7c8ea8', 800, 'left');
  // small sticky notes
  fillRR(c, x + 166, y + 8, 14, 14, 2, '#ffe58f');
  fillRR(c, x + 184, y + 8, 14, 14, 2, '#b9e3c6');
}

function drawClock(c: Ctx, x: number, y: number, t: number): void {
  c.save();
  c.translate(x, y);
  c.fillStyle = '#fffdf7';
  c.beginPath();
  c.arc(0, 0, 16, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#c4ac86';
  c.lineWidth = 2;
  c.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    c.strokeStyle = i % 3 === 0 ? '#7c6a4f' : '#cbb99b';
    c.lineWidth = i % 3 === 0 ? 1.6 : 1;
    c.beginPath();
    c.moveTo(Math.cos(a) * 11, Math.sin(a) * 11);
    c.lineTo(Math.cos(a) * 13.5, Math.sin(a) * 13.5);
    c.stroke();
  }
  const now = new Date();
  const sec = now.getSeconds() + t / 1000;
  const min = now.getMinutes() + sec / 60;
  const hr = (now.getHours() % 12) + min / 60;
  const hand = (angle: number, len: number, width: number, color: string) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(Math.sin(angle) * len, -Math.cos(angle) * len);
    c.stroke();
  };
  hand((hr / 12) * Math.PI * 2, 7.5, 2, '#4a4033');
  hand((min / 60) * Math.PI * 2, 10.5, 1.6, '#4a4033');
  hand((sec / 60) * Math.PI * 2, 11, 0.9, '#d97757');
  c.fillStyle = '#4a4033';
  c.beginPath();
  c.arc(0, 0, 1.6, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function drawPendant(c: Ctx, x: number, y: number, scale: number): void {
  c.strokeStyle = '#b3a087';
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(x, WALL_Y);
  c.lineTo(x, y);
  c.stroke();
  c.fillStyle = '#3c465c';
  c.beginPath();
  c.moveTo(x - 15 * scale, y + 12 * scale);
  c.quadraticCurveTo(x, y - 4 * scale, x + 15 * scale, y + 12 * scale);
  c.closePath();
  c.fill();
  const g = c.createRadialGradient(x, y + 12 * scale, 0, x, y + 12 * scale, 22 * scale);
  g.addColorStop(0, 'rgba(255, 236, 180, 0.95)');
  g.addColorStop(1, 'rgba(255, 236, 180, 0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y + 12 * scale, 22 * scale, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#fff3cf';
  c.beginPath();
  c.ellipse(x, y + 12 * scale, 5 * scale, 2.2 * scale, 0, 0, Math.PI * 2);
  c.fill();
}

/* ───────────── furniture ───────────── */

export interface WorldItem {
  y: number;
  order?: number;
  draw: (c: Ctx, t: number) => void;
}

function deskBase(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  top: string,
  front: string,
): void {
  ellipseShadow(c, x + w / 2, y + h + 6, w * 0.6, h * 0.24, 0.16);
  // front panel
  fillRR(c, x + 3, y + h * 0.62, w - 6, h * 0.46, 8, front);
  // top
  const g = c.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, top);
  g.addColorStop(1, top);
  fillRR(c, x, y, w, h * 0.78, 9, g);
  // edge highlight
  c.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x + 8, y + 3);
  c.lineTo(x + w - 8, y + 3);
  c.stroke();
  // drawer lines
  c.strokeStyle = 'rgba(120, 92, 62, 0.25)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(x + 12, y + h * 0.86);
  c.lineTo(x + w - 12, y + h * 0.86);
  c.stroke();
  fillRR(c, x + w / 2 - 12, y + h * 0.9, 24, 3, 2, 'rgba(110, 84, 56, 0.35)');
  // legs
  fillRR(c, x + 6, y + h, 5, 8, 2, 'rgba(120, 92, 62, 0.55)');
  fillRR(c, x + w - 11, y + h, 5, 8, 2, 'rgba(120, 92, 62, 0.55)');
}

function monitor(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  accent: string,
  t: number,
  kind: 'code' | 'video' | 'doc' | 'game' = 'doc',
): void {
  // glow
  const g = c.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, w * 1.5);
  g.addColorStop(0, `${accent}44`);
  g.addColorStop(1, 'transparent');
  c.fillStyle = g;
  c.fillRect(x - w, y - h, w * 3, h * 3);

  fillRR(c, x + 3, y + h, w * 0.45, 4, 2, '#4a5468');
  fillRR(c, x - w * 0.12, y + h + 4, w * 1.24, 5, 2, '#3c465c');
  fillRR(c, x - 2, y - 2, w + 4, h + 4, 4, '#2a3242');
  fillRR(c, x, y, w, h, 3, '#1d2534');

  c.save();
  rr(c, x, y, w, h, 3);
  c.clip();
  if (kind === 'video') {
    c.fillStyle = '#242c3f';
    c.fillRect(x, y, w, h);
    // preview
    c.fillStyle = '#3f5170';
    c.fillRect(x + 3, y + 3, w * 0.42, h * 0.52);
    c.fillStyle = accent;
    c.globalAlpha = 0.7;
    c.beginPath();
    c.arc(x + w * 0.24, y + h * 0.3, 4, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
    // timeline
    c.fillStyle = '#55617d';
    c.fillRect(x + 3, y + h * 0.62, w - 6, 1);
    for (let i = 0; i < 5; i++) {
      c.fillStyle = i === 1 ? accent : '#71809f';
      c.fillRect(x + 4 + i * 8, y + h * 0.68, 6, 5);
    }
    c.fillStyle = 'rgba(255,255,255,0.75)';
    c.fillRect(x + 3, y + h * 0.85, w * 0.5, 1);
  } else if (kind === 'code') {
    c.fillStyle = '#1b2433';
    c.fillRect(x, y, w, h);
    const colors = [accent, '#9cd2ff', '#f2c97a', '#c4b5fd', '#88d3b0'];
    for (let i = 0; i < 6; i++) {
      const ly = y + 4 + i * 4.2;
      const lw = (0.25 + rnd(i + Math.floor(t / 900)) * 0.55) * (w - 10);
      c.fillStyle = colors[i % colors.length];
      c.globalAlpha = 0.65;
      c.fillRect(x + 4 + (i % 3) * 5, ly, lw, 1.4);
    }
    c.globalAlpha = 1;
  } else if (kind === 'game') {
    c.fillStyle = '#151c2c';
    c.fillRect(x, y, w, h);
    // tiny boss
    c.fillStyle = accent;
    c.globalAlpha = 0.85;
    c.beginPath();
    c.arc(x + w / 2, y + h * 0.38, 5, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
    c.fillStyle = '#e8b34a';
    c.fillRect(x + w * 0.25, y + h * 0.8, w * 0.5, 3);
    c.fillStyle = '#4d6aa8';
    c.fillRect(x + w * 0.25, y + h * 0.8, w * 0.28, 3);
  } else {
    c.fillStyle = '#f7f3ea';
    c.fillRect(x, y, w, h);
    c.fillStyle = '#c8cfda';
    c.fillRect(x + 3, y + 4, w * 0.5, 2);
    for (let i = 0; i < 3; i++) {
      c.fillStyle = 'rgba(150, 160, 178, 0.55)';
      c.fillRect(x + 3, y + 10 + i * 4, w * (0.7 - i * 0.12), 1.4);
    }
    c.fillStyle = accent;
    c.globalAlpha = 0.75;
    c.fillRect(x + 3, y + h - 5, w * 0.3, 2.5);
    c.globalAlpha = 1;
  }
  c.restore();
}

function deskProps(c: Ctx, x: number, y: number, w: number, accent: string): void {
  // keyboard
  fillRR(c, x + w * 0.32, y + 22, w * 0.36, 9, 2, '#e9e1d3');
  c.strokeStyle = 'rgba(120, 100, 76, 0.35)';
  c.lineWidth = 0.8;
  for (let i = 1; i < 4; i++) {
    c.beginPath();
    c.moveTo(x + w * 0.32 + (i * w * 0.36) / 4, y + 23);
    c.lineTo(x + w * 0.32 + (i * w * 0.36) / 4, y + 30);
    c.stroke();
  }
  // mouse
  c.fillStyle = '#f3ecdF';
  c.beginPath();
  c.ellipse(x + w * 0.74, y + 27, 3.4, 2.4, 0, 0, Math.PI * 2);
  c.fill();
  // mug
  fillRR(c, x + w * 0.09, y + 20, 9, 10, 2, '#fffdf7');
  c.strokeStyle = accent;
  c.lineWidth = 2;
  c.beginPath();
  c.arc(x + w * 0.09 + 11, y + 25, 3.2, -Math.PI / 2, Math.PI / 2);
  c.stroke();
  // papers
  c.save();
  c.translate(x + w * 0.87, y + 18);
  c.rotate(-0.2);
  fillRR(c, 0, 0, 16, 12, 1, '#fffdf7');
  c.strokeStyle = 'rgba(150, 160, 178, 0.5)';
  c.lineWidth = 0.7;
  c.beginPath();
  c.moveTo(2, 3);
  c.lineTo(13, 3);
  c.moveTo(2, 6);
  c.lineTo(10, 6);
  c.stroke();
  c.restore();
  // sticky note
  fillRR(c, x + w * 0.62, y + 6, 10, 10, 1, '#ffe9a3');
  c.fillStyle = 'rgba(150, 120, 40, 0.4)';
  c.fillRect(x + w * 0.62 + 2, y + 10, 6, 1);
  c.fillRect(x + w * 0.62 + 2, y + 12.5, 4, 1);
}

function namePlate(c: Ctx, x: number, y: number, label: string, accent: string): void {
  c.font = FONT(800, 7.5);
  const w = c.measureText(label).width + 14;
  fillRR(c, x - w / 2, y, w, 11, 3, '#fffdf7');
  c.strokeStyle = 'rgba(120, 100, 76, 0.25)';
  c.lineWidth = 0.8;
  c.strokeRect(x - w / 2, y, w, 11);
  text(c, label, x, y + 5.8, 7.5, accent, 800);
}

function drawBossDesk(c: Ctx, x: number, y: number, t: number): void {
  const w = 160;
  const h = 62;
  deskBase(c, x, y, w, h, '#e5c39c', '#c9a072');
  monitor(c, x + 94, y + 5, 42, 25, '#e8b34a', t, 'doc');
  deskProps(c, x, y, w, '#e8b34a');
  // big chair behind
  fillRR(c, x + w / 2 - 20, y - 18, 40, 22, 9, '#3c4665');
  fillRR(c, x + w / 2 - 16, y - 12, 32, 14, 6, '#4c5878');
  // name plate
  namePlate(c, x + w * 0.18, y + h * 0.82, '호시 부장', '#1f3f97');
  // mug steam
  steam(c, x + 24, y + 18, t, 0.8);
}

function steam(c: Ctx, x: number, y: number, t: number, scale: number): void {
  c.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  c.lineWidth = 1.4;
  for (let i = 0; i < 2; i++) {
    const phase = t / 700 + i * 1.5;
    const off = Math.sin(phase) * 2;
    c.beginPath();
    c.moveTo(x + off, y - 2);
    c.bezierCurveTo(x + off + 4, y - 6 * scale, x - 3, y - 9 * scale, x + off, y - 13 * scale);
    c.stroke();
    c.globalAlpha = 0.6;
  }
  c.globalAlpha = 1;
}

function drawAnalysisDesk(c: Ctx, x: number, y: number, t: number): void {
  const w = 168;
  const h = 62;
  deskBase(c, x, y, w, h, '#e7c8a4', '#cba274');
  monitor(c, x + 12, y + 4, 58, 32, '#2fb6a4', t, 'video');
  monitor(c, x + 128, y + 8, 40, 26, '#6f8bd8', t, 'doc');
  deskProps(c, x, y, w, '#2fb6a4');
  // tablet
  fillRR(c, x + 8, y + 40, 26, 15, 2, '#f5efe2');
  c.strokeStyle = '#c9a072';
  c.lineWidth = 1.2;
  c.strokeRect(x + 8, y + 40, 26, 15);
  namePlate(c, x + w * 0.8, y + h * 0.84, '제미나이', '#157a6e');
  steam(c, x + w * 0.1, y + 18, t, 0.7);
}

function drawCodeDesk(c: Ctx, x: number, y: number, t: number): void {
  const w = 180;
  const h = 64;
  deskBase(c, x, y, w, h, '#dfc4a6', '#b98f66');
  monitor(c, x + 12, y + 3, 56, 33, '#8fb0ee', t, 'code');
  monitor(c, x + 144, y + 7, 34, 24, '#e08a63', t, 'game');
  monitor(c, x + 62, y + 10, 40, 22, '#9ad5c8', t, 'doc');
  deskProps(c, x, y, w, '#d97757');
  // gamepad
  fillRR(c, x + 10, y + 44, 20, 9, 4, '#333a50');
  c.fillStyle = '#e8b34a';
  c.beginPath();
  c.arc(x + 16, y + 48.5, 1.6, 0, Math.PI * 2);
  c.arc(x + 24, y + 48.5, 1.6, 0, Math.PI * 2);
  c.fill();
  namePlate(c, x + w * 0.84, y + h * 0.84, '클로드', '#a8522e');
}

function drawBlogDesk(c: Ctx, x: number, y: number, t: number): void {
  const w = 160;
  const h = 62;
  deskBase(c, x, y, w, h, '#edd6b8', '#cfa87c');
  // laptop (kept to the right so the worker is visible from the front)
  fillRR(c, x + 92, y + 8, 56, 32, 3, '#2c3444');
  fillRR(c, x + 96, y + 11, 48, 26, 1, '#f6f2e8');
  c.fillStyle = '#cfc7b6';
  c.fillRect(x + 100, y + 15, 26, 2);
  for (let i = 0; i < 3; i++) {
    c.fillStyle = 'rgba(140, 150, 168, 0.55)';
    c.fillRect(x + 100, y + 21 + i * 4, 36 - i * 5, 1.4);
  }
  fillRR(c, x + 88, y + 40, 64, 5, 2, '#3c465c');
  // notebook + pen
  c.save();
  c.translate(x + 26, y + 40);
  c.rotate(0.12);
  fillRR(c, 0, 0, 22, 28, 2, '#fff8e8');
  c.strokeStyle = '#d9b25e';
  c.lineWidth = 0.8;
  for (let i = 0; i < 5; i++) {
    c.beginPath();
    c.moveTo(3, 4 + i * 5);
    c.lineTo(18 - (i % 2) * 5, 4 + i * 5);
    c.stroke();
  }
  c.restore();
  c.strokeStyle = '#e8b34a';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(x + 30, y + 44);
  c.lineTo(x + 44, y + 36);
  c.stroke();
  deskProps(c, x, y, w, '#10a37f');
  namePlate(c, x + w * 0.18, y + h * 0.84, '챗지피티', '#0b7a5c');
  steam(c, x + w * 0.06, y + 20, t, 0.8);
}

function drawPlant(c: Ctx, x: number, y: number, scale: number, t: number): void {
  const s = scale;
  ellipseShadow(c, x, y + 2, 22 * s, 7 * s, 0.14);
  // pot
  c.fillStyle = '#cf9d76';
  c.beginPath();
  c.moveTo(x - 13 * s, y - 26 * s);
  c.lineTo(x + 13 * s, y - 26 * s);
  c.lineTo(x + 9 * s, y);
  c.lineTo(x - 9 * s, y);
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.22)';
  c.fillRect(x - 12 * s, y - 26 * s, 24 * s, 4 * s);
  // leaves
  const sway = Math.sin(t / 1600 + x) * 0.05;
  c.save();
  c.translate(x, y - 26 * s);
  c.rotate(sway);
  const leaves = [
    { a: -1.9, l: 30, c: '#5f9b6e' },
    { a: -1.2, l: 36, c: '#4b8a5c' },
    { a: -0.5, l: 33, c: '#6aa87a' },
    { a: 0.2, l: 37, c: '#579566' },
    { a: 0.9, l: 29, c: '#71ae80' },
    { a: -2.5, l: 26, c: '#6aa87a' },
  ];
  for (const lf of leaves) {
    c.save();
    c.rotate(lf.a);
    c.fillStyle = lf.c;
    c.beginPath();
    c.ellipse(0, -lf.l * 0.5 * s, 7 * s, lf.l * 0.55 * s, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.22)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -lf.l * 0.9 * s);
    c.stroke();
    c.restore();
  }
  c.restore();
}

function drawBookshelf(c: Ctx, x: number, y: number, w: number, h: number): void {
  ellipseShadow(c, x + w / 2, y + h + 3, w * 0.6, 8, 0.14);
  fillRR(c, x, y, w, h, 5, '#c79a6d');
  fillRR(c, x + 5, y + 5, w - 10, h - 10, 3, '#8d6544');
  const shelfH = (h - 14) / 3;
  for (let s = 0; s < 3; s++) {
    const sy = y + 7 + s * shelfH;
    fillRR(c, x + 6, sy + shelfH - 4, w - 12, 4, 1, '#b4885e');
    let bx = x + 9;
    const palette = ['#d97757', '#7f9fce', '#e0b25a', '#8fb59a', '#b79ccc', '#e7d5b5'];
    let i = 0;
    while (bx < x + w - 12) {
      const bw = 5 + rnd(s * 31 + bx) * 5;
      const bh = shelfH - 10 - rnd(bx * 7 + s) * 6;
      c.fillStyle = palette[(i + s) % palette.length];
      fillRR(c, bx, sy + shelfH - 8 - bh, bw, bh, 1, c.fillStyle as string);
      c.fillStyle = 'rgba(255,255,255,0.28)';
      c.fillRect(bx + 1, sy + shelfH - 6 - bh, 1.4, Math.max(2, bh - 4));
      bx += bw + 2.5;
      i++;
    }
  }
  text(c, '자료실', x + w / 2, y - 8, 8, '#9a8668', 800);
}

function drawSofa(c: Ctx, x: number, y: number): void {
  const w = 236;
  const h = 84;
  ellipseShadow(c, x + w / 2, y + h, w * 0.58, 12, 0.16);
  // back
  fillRR(c, x, y, w, 46, 16, '#7fa998');
  fillRR(c, x + 8, y + 6, w - 16, 34, 12, '#8fb9a7');
  // cushions
  fillRR(c, x + 12, y + 26, w / 3 - 16, 22, 9, '#a3cbb8');
  fillRR(c, x + w / 3 + 4, y + 26, w / 3 - 16, 22, 9, '#9cc4b1');
  fillRR(c, x + (w / 3) * 2 - 4, y + 26, w / 3 - 10, 22, 9, '#a3cbb8');
  // seat
  fillRR(c, x + 2, y + 42, w - 4, 30, 10, '#9cc4b1');
  fillRR(c, x + 8, y + 46, w - 16, 22, 8, '#b0d3c1');
  // arms
  fillRR(c, x - 4, y + 30, 16, 36, 8, '#7aa493');
  fillRR(c, x + w - 12, y + 30, 16, 36, 8, '#7aa493');
  // legs
  c.fillStyle = '#8a7256';
  c.fillRect(x + 14, y + h - 6, 5, 8);
  c.fillRect(x + w - 19, y + h - 6, 5, 8);
  // throw pillow
  c.save();
  c.translate(x + w - 40, y + 30);
  c.rotate(0.12);
  fillRR(c, -13, -11, 26, 22, 6, '#f2c973');
  c.strokeStyle = 'rgba(255,255,255,0.5)';
  c.lineWidth = 1;
  c.strokeRect(-9, -7, 18, 14);
  c.restore();
  text(c, '휴게실', x + 26, y + h + 12, 8, 'rgba(120, 130, 150, 0.7)', 800);
}

function drawCoffeeCorner(c: Ctx, x: number, y: number, t: number): void {
  // counter
  ellipseShadow(c, x + 40, y + 74, 58, 10, 0.14);
  fillRR(c, x, y + 40, 86, 42, 6, '#d8c3a6');
  fillRR(c, x + 2, y + 40, 82, 10, 5, '#efdfc8');
  // machine
  fillRR(c, x + 18, y, 46, 44, 6, '#3e4759');
  fillRR(c, x + 22, y + 4, 38, 12, 3, '#59647a');
  c.fillStyle = '#e8b34a';
  c.beginPath();
  c.arc(x + 33, y + 9, 3, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#7f8ba3';
  c.fillRect(x + 26, y + 19, 10, 8);
  c.fillRect(x + 46, y + 19, 10, 8);
  // cup
  fillRR(c, x + 38, y + 30, 10, 9, 2, '#fffdf7');
  // drip glow
  c.fillStyle = 'rgba(255, 220, 160, 0.6)';
  c.fillRect(x + 40, y + 29, 6, 1.5);
  steam(c, x + 43, y + 30, t, 1.1);
  // mugs on shelf
  fillRR(c, x + 24, y - 12, 42, 6, 2, '#c9ab86');
  const mugC = ['#d97757', '#7fb2a5', '#e8b34a'];
  for (let i = 0; i < 3; i++) {
    fillRR(c, x + 28 + i * 12, y - 22, 8, 9, 2, mugC[i]);
  }
  text(c, '☕ COFFEE', x + 43, y + 88, 7, '#9a8668', 800);
}

function drawMeetingTable(c: Ctx, cx: number, cy: number, t: number): void {
  const w = 254;
  const h = 118;
  const x = cx - w / 2;
  const y = cy - h / 2;
  ellipseShadow(c, cx, y + h + 10, w * 0.56, 16, 0.16);
  // chairs behind (north)
  drawChair(c, cx - 86, y - 16, 0);
  drawChair(c, cx, y - 20, 0);
  drawChair(c, cx + 86, y - 16, 0);
  // table
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#f2ddc0');
  g.addColorStop(1, '#ddbd97');
  fillRR(c, x, y, w, h, 26, g);
  strokeRR(c, x + 3, y + 3, w - 6, h - 6, 23, 'rgba(255,255,255,0.55)', 2);
  // table front
  fillRR(c, x + 8, y + h - 2, w - 16, 10, 5, 'rgba(150, 116, 78, 0.35)');
  // laptop
  fillRR(c, cx - 52, y + 22, 42, 26, 3, '#333b4d');
  fillRR(c, cx - 48, y + 25, 34, 19, 1, '#e9f0fb');
  c.fillStyle = '#9fb3d6';
  c.fillRect(cx - 44, y + 29, 20, 1.6);
  c.fillRect(cx - 44, y + 33, 26, 1.2);
  // papers
  c.save();
  c.translate(cx + 18, y + 44);
  c.rotate(0.08);
  fillRR(c, 0, 0, 40, 30, 2, '#fffdf7');
  c.strokeStyle = 'rgba(150,160,178,0.5)';
  c.lineWidth = 0.8;
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.moveTo(4, 6 + i * 5);
    c.lineTo(34 - (i % 2) * 8, 6 + i * 5);
    c.stroke();
  }
  c.restore();
  // mugs
  for (const [mx, my] of [
    [cx - 66, y + 40],
    [cx + 58, y + 74],
    [cx - 14, y + 82],
  ] as const) {
    fillRR(c, mx, my, 11, 10, 2, '#fffdf7');
    c.strokeStyle = '#c9a072';
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(mx + 12, my + 5, 3, -Math.PI / 2, Math.PI / 2);
    c.stroke();
    steam(c, mx + 5, my, t, 0.7);
  }
  // centerpiece plant
  c.fillStyle = '#fffdf7';
  c.beginPath();
  c.ellipse(cx + 40, y + 26, 12, 6, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#6aa87a';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    c.beginPath();
    c.ellipse(cx + 40 + Math.cos(a) * 5, y + 24 + Math.sin(a) * 3, 5, 3, a, 0, Math.PI * 2);
    c.fill();
  }
  // sticky notes on table
  fillRR(c, cx - 96, y + 76, 14, 14, 2, '#ffe58f');
  fillRR(c, cx + 92, y + 30, 14, 14, 2, '#bfe3cd');
  // chairs front (south)
  drawChair(c, cx - 86, y + h - 4, 1);
  drawChair(c, cx, y + h, 1);
  drawChair(c, cx + 86, y + h - 4, 1);
}

function drawChair(c: Ctx, x: number, y: number, facing: 0 | 1): void {
  // facing 0 = facing the table (away from viewer) -> back visible
  ellipseShadow(c, x, y + 20, 20, 5, 0.12);
  if (facing === 0) {
    fillRR(c, x - 16, y - 2, 32, 26, 9, '#b9c6da');
    fillRR(c, x - 12, y + 2, 24, 18, 7, '#cdd8e9');
    c.fillStyle = '#8e9cb4';
    c.fillRect(x - 14, y + 22, 4, 6);
    c.fillRect(x + 10, y + 22, 4, 6);
  } else {
    fillRR(c, x - 16, y + 4, 32, 22, 9, '#c3cfe0');
    fillRR(c, x - 12, y + 6, 24, 12, 6, '#d7e0ee');
    fillRR(c, x - 14, y - 8, 28, 12, 5, '#aebdd3');
  }
}

function drawArcade(c: Ctx, x: number, y: number, t: number): void {
  const w = 76;
  const h = 108;
  ellipseShadow(c, x + w / 2, y + h, w * 0.6, 10, 0.16);
  fillRR(c, x, y, w, h, 8, '#2b3247');
  fillRR(c, x + 5, y + 5, w - 10, h - 10, 6, '#3a4260');
  // marquee
  fillRR(c, x + 9, y + 9, w - 18, 14, 4, '#1d2437');
  text(c, 'KOTOBA', x + w / 2, y + 16.5, 8, '#ffd166', 800);
  // screen
  fillRR(c, x + 11, y + 28, w - 22, 34, 4, '#12192a');
  c.save();
  rr(c, x + 11, y + 28, w - 22, 34, 4);
  c.clip();
  c.fillStyle = '#2f4266';
  c.fillRect(x + 11, y + 28, w - 22, 34);
  // pixel duel
  const tick = Math.floor(t / 220) % 4;
  c.fillStyle = '#ffd166';
  c.fillRect(x + 20, y + 44 - tick, 5, 8);
  c.fillStyle = '#ef8a6a';
  c.fillRect(x + 48, y + 40 + tick, 6, 9);
  c.fillStyle = 'rgba(255,255,255,0.3)';
  c.fillRect(x + 17, y + 36, 3, 3);
  c.fillRect(x + 23, y + 33, 2, 2);
  c.restore();
  // controls
  fillRR(c, x + 12, y + 68, w - 24, 18, 4, '#222a3d');
  c.fillStyle = '#e46b5a';
  c.beginPath();
  c.arc(x + 24, y + 77, 3.6, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#62b6e8';
  c.beginPath();
  c.arc(x + 37, y + 77, 2.6, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#ffd166';
  c.beginPath();
  c.arc(x + 48, y + 77, 2.6, 0, Math.PI * 2);
  c.fill();
  // coin slot
  c.fillStyle = '#151b2a';
  c.fillRect(x + w / 2 - 7, y + 92, 14, 4);
  c.fillStyle = '#f2c14e';
  c.fillRect(x + w / 2 - 1.5, y + 93, 3, 2);
  // glow
  const g = c.createRadialGradient(x + w / 2, y + 45, 0, x + w / 2, y + 45, 70);
  g.addColorStop(0, 'rgba(120, 170, 255, 0.18)');
  g.addColorStop(1, 'rgba(120, 170, 255, 0)');
  c.fillStyle = g;
  c.fillRect(x - 40, y - 30, w + 80, h + 60);
}

function drawCameraRig(c: Ctx, x: number, y: number): void {
  // tripod
  c.strokeStyle = '#5a6274';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x, y - 44);
  c.lineTo(x - 12, y);
  c.moveTo(x, y - 44);
  c.lineTo(x + 12, y);
  c.moveTo(x, y - 44);
  c.lineTo(x + 1, y - 2);
  c.stroke();
  ellipseShadow(c, x, y, 18, 4, 0.1);
  // camera body
  fillRR(c, x - 11, y - 58, 22, 15, 4, '#39414f');
  fillRR(c, x - 4, y - 62, 8, 5, 2, '#4b5566');
  c.fillStyle = '#1b2230';
  c.beginPath();
  c.arc(x + 3, y - 50, 5, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#8fb0ee';
  c.lineWidth = 1.2;
  c.beginPath();
  c.arc(x + 3, y - 50, 3, 0, Math.PI * 2);
  c.stroke();
  // ring light
  c.strokeStyle = '#e6e0d4';
  c.lineWidth = 3;
  c.beginPath();
  c.arc(x + 30, y - 52, 15, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = 'rgba(255, 240, 200, 0.85)';
  c.lineWidth = 6;
  c.beginPath();
  c.arc(x + 30, y - 52, 15, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = '#9aa3b2';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(x + 30, y - 37);
  c.lineTo(x + 30, y - 6);
  c.stroke();
  c.beginPath();
  c.moveTo(x + 30, y - 6);
  c.lineTo(x + 22, y + 2);
  c.moveTo(x + 30, y - 6);
  c.lineTo(x + 38, y + 2);
  c.stroke();
}

function drawFloorLamp(c: Ctx, x: number, y: number): void {
  ellipseShadow(c, x, y + 1, 18, 5, 0.12);
  // base
  c.fillStyle = '#8a7a63';
  c.beginPath();
  c.ellipse(x, y - 1, 10, 3.4, 0, 0, Math.PI * 2);
  c.fill();
  // pole
  c.strokeStyle = '#a8977c';
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(x, y - 3);
  c.lineTo(x, y - 62);
  c.stroke();
  // shade
  const g = c.createLinearGradient(x, y - 92, x, y - 60);
  g.addColorStop(0, '#fdf1d6');
  g.addColorStop(1, '#ecd7ae');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(x - 18, y - 62);
  c.quadraticCurveTo(x, y - 66, x + 18, y - 62);
  c.lineTo(x + 11, y - 88);
  c.quadraticCurveTo(x, y - 92, x - 11, y - 88);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(170, 140, 95, 0.35)';
  c.lineWidth = 1;
  c.stroke();
  // warm glow
  const halo = c.createRadialGradient(x, y - 70, 2, x, y - 70, 40);
  halo.addColorStop(0, 'rgba(255, 236, 180, 0.3)');
  halo.addColorStop(1, 'rgba(255, 236, 180, 0)');
  c.fillStyle = halo;
  c.beginPath();
  c.arc(x, y - 70, 40, 0, Math.PI * 2);
  c.fill();
}

function drawPrinter(c: Ctx, x: number, y: number): void {
  ellipseShadow(c, x + 22, y + 30, 26, 6, 0.12);
  fillRR(c, x, y, 44, 30, 5, '#dfe3ea');
  fillRR(c, x + 4, y + 4, 36, 8, 2, '#c4cad5');
  fillRR(c, x + 8, y + 14, 28, 4, 1, '#9aa4b4');
  fillRR(c, x + 12, y + 20, 20, 2, 1, '#b3bccb');
  c.fillStyle = '#f7fafc';
  c.fillRect(x + 10, y + 24, 24, 8);
}

function drawFilingCabinet(c: Ctx, x: number, y: number): void {
  ellipseShadow(c, x + 20, y + 60, 24, 6, 0.12);
  fillRR(c, x, y, 40, 58, 4, '#c9b9a3');
  for (let i = 0; i < 3; i++) {
    fillRR(c, x + 4, y + 5 + i * 17, 32, 13, 2, '#ded0bc');
    fillRR(c, x + 15, y + 10 + i * 17, 10, 2.5, 1, '#a9977e');
  }
}

function drawWaterCooler(c: Ctx, x: number, y: number): void {
  ellipseShadow(c, x, y + 2, 14, 4, 0.1);
  fillRR(c, x - 10, y - 40, 20, 40, 4, '#e4e8ee');
  fillRR(c, x - 6, y - 58, 12, 20, 5, '#a9d6ea');
  c.fillStyle = 'rgba(255,255,255,0.55)';
  c.fillRect(x - 4, y - 54, 2, 12);
  c.fillStyle = '#7b8798';
  c.fillRect(x - 4, y - 22, 4, 4);
  c.fillRect(x + 3, y - 22, 4, 4);
}

function drawBoxStack(c: Ctx, x: number, y: number): void {
  const box = (bx: number, by: number, w: number, h: number, c1: string) => {
    fillRR(c, bx, by, w, h, 2, c1);
    c.strokeStyle = 'rgba(120, 92, 62, 0.35)';
    c.lineWidth = 1;
    c.strokeRect(bx + 0.5, by + 0.5, w - 1, h - 1);
    c.beginPath();
    c.moveTo(bx, by + h / 2);
    c.lineTo(bx + w, by + h / 2);
    c.stroke();
  };
  ellipseShadow(c, x + 22, y + 4, 28, 6, 0.12);
  box(x, y - 34, 40, 26, '#d9b98f');
  box(x + 4, y - 12, 32, 16, '#e5cba6');
  box(x + 44, y - 24, 30, 20, '#d3ae83');
  text(c, 'K', x + 20, y - 21, 8, 'rgba(120, 90, 55, 0.5)', 800);
}

function drawGlassPartition(c: Ctx, x: number, yTop: number, yBottom: number, t: number): void {
  // glass wall between 부장실 and 유튜브존
  c.save();
  c.globalAlpha = 0.55;
  fillRR(c, x - 3, yTop, 6, yBottom - yTop, 3, '#cfe3ea');
  c.globalAlpha = 1;
  c.strokeStyle = 'rgba(120, 150, 160, 0.65)';
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(x, yTop);
  c.lineTo(x, yBottom);
  c.stroke();
  c.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x + 2, yTop + 8);
  c.lineTo(x + 2, yTop + 40);
  c.stroke();
  // posts
  fillRR(c, x - 4, yTop - 2, 8, 5, 2, '#9aa8b4');
  fillRR(c, x - 4, yBottom - 4, 8, 5, 2, '#9aa8b4');
  c.restore();
  void t;
}

function drawStandingBoard(c: Ctx, x: number, y: number): void {
  const w = 68;
  const h = 88;
  ellipseShadow(c, x + w / 2, y + h + 2, w * 0.55, 7, 0.12);
  c.fillStyle = '#b9c4d4';
  c.fillRect(x + w / 2 - 2, y + h - 6, 4, 10);
  c.fillStyle = '#8d9aad';
  c.beginPath();
  c.ellipse(x + w / 2, y + h + 4, 16, 4, 0, 0, Math.PI * 2);
  c.fill();
  fillRR(c, x, y, w, h, 5, '#eef2f8');
  strokeRR(c, x, y, w, h, 5, '#aab7c9', 2.4);
  // scribbles
  c.strokeStyle = 'rgba(100, 125, 160, 0.7)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(x + 8, y + 16);
  c.lineTo(x + 58, y + 16);
  c.moveTo(x + 8, y + 24);
  c.lineTo(x + 44, y + 24);
  c.stroke();
  c.fillStyle = 'rgba(120, 160, 210, 0.45)';
  c.fillRect(x + 10, y + 38, 46, 18);
  c.fillStyle = 'rgba(232, 179, 74, 0.5)';
  c.fillRect(x + 10, y + 62, 22, 6);
  c.fillStyle = 'rgba(217, 119, 87, 0.4)';
  c.fillRect(x + 36, y + 62, 20, 6);
  text(c, '이번 주 목표', x + w / 2, y + 8, 7.5, '#7c8ea8', 800);
}

function drawCat(c: Ctx, x: number, y: number, t: number): void {
  const breathe = Math.sin(t / 900) * 0.8;
  ellipseShadow(c, x, y + 1, 26, 6, 0.12);
  // tail
  c.strokeStyle = '#d8b28a';
  c.lineWidth = 4;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x + 12, y - 6);
  c.quadraticCurveTo(x + 30, y - 8 + breathe, x + 26, y - 20 + breathe);
  c.stroke();
  // body
  const g = c.createLinearGradient(x - 18, y - 18, x + 16, y);
  g.addColorStop(0, '#f3ddc2');
  g.addColorStop(1, '#e2c39f');
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(x, y - 9, 19, 11.5, 0, 0, Math.PI * 2);
  c.fill();
  // stripes
  c.strokeStyle = 'rgba(180, 130, 85, 0.45)';
  c.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.moveTo(x - 9 + i * 7, y - 18 + i * 0.5);
    c.quadraticCurveTo(x - 6 + i * 7, y - 12, x - 9 + i * 7, y - 7);
    c.stroke();
  }
  // head
  c.fillStyle = '#f6e2c9';
  c.beginPath();
  c.arc(x - 16, y - 14, 8.4, 0, Math.PI * 2);
  c.fill();
  // ears
  c.fillStyle = '#e5c7a4';
  c.beginPath();
  c.moveTo(x - 22, y - 20);
  c.lineTo(x - 19, y - 27);
  c.lineTo(x - 15, y - 21);
  c.closePath();
  c.fill();
  c.beginPath();
  c.moveTo(x - 12, y - 21);
  c.lineTo(x - 9, y - 27);
  c.lineTo(x - 7, y - 19);
  c.closePath();
  c.fill();
  // closed eyes + nose
  c.strokeStyle = '#8a6a4c';
  c.lineWidth = 1.1;
  c.beginPath();
  c.arc(x - 19, y - 14.5, 1.9, 0.1, Math.PI - 0.1);
  c.stroke();
  c.beginPath();
  c.arc(x - 13, y - 14.5, 1.9, 0.1, Math.PI - 0.1);
  c.stroke();
  c.fillStyle = '#c98b7a';
  c.beginPath();
  c.arc(x - 16, y - 11.6, 1.1, 0, Math.PI * 2);
  c.fill();
  // zzz
  c.fillStyle = 'rgba(120, 130, 150, 0.55)';
  for (let i = 0; i < 2; i++) {
    const p = ((t / 2400 + i * 0.4) % 1);
    c.globalAlpha = Math.sin(p * Math.PI) * 0.6;
    c.font = FONT(800, 7 + i * 2);
    c.textAlign = 'center';
    c.fillText('z', x - 6 + p * 6, y - 30 - p * 10);
  }
  c.globalAlpha = 1;
}

/* ───────────── world assembly ───────────── */

export function buildWorld(): WorldItem[] {
  const items: WorldItem[] = [];

  // boss office
  items.push({ y: 252, draw: (c, t) => drawBossDesk(c, 140, 190, t) });
  items.push({ y: 300, draw: (c) => drawFilingCabinet(c, 40, 240) });
  items.push({ y: 292, draw: (c, t) => drawPlant(c, 292, 292, 0.9, t) });
  items.push({ y: 340, draw: () => {} });
  items.push({ y: 352, draw: (c, t) => drawGlassPartition(c, 322, 100, 352, t) });

  // youtube zone
  items.push({ y: 252, draw: (c, t) => drawAnalysisDesk(c, 420, 190, t) });
  items.push({ y: 320, draw: (c) => drawCameraRig(c, 606, 320) });
  items.push({ y: 342, draw: (c, t) => drawPlant(c, 668, 342, 0.85, t) });
  items.push({ y: 566, draw: (c) => drawWaterCooler(c, 60, 566) });

  // game zone
  items.push({ y: 254, draw: (c, t) => drawCodeDesk(c, 782, 190, t) });
  items.push({ y: 410, draw: (c, t) => drawArcade(c, 1130, 300, t) });
  items.push({ y: 300, draw: (c) => drawBoxStack(c, 728, 300) });
  items.push({ y: 342, draw: (c, t) => drawPlant(c, 1232, 342, 0.9, t) });
  items.push({ y: 330, draw: (c) => drawFloorLamp(c, 980, 330) });

  // meeting zone
  items.push({ y: 660, draw: (c, t) => drawMeetingTable(c, 214, 600, t) });

  // blog zone
  items.push({ y: 624, draw: (c, t) => drawBlogDesk(c, 556, 562, t) });
  items.push({ y: 748, draw: (c) => drawBookshelf(c, 470, 640, 74, 108) });
  items.push({ y: 492, draw: (c, t) => drawPlant(c, 764, 492, 0.95, t) });
  items.push({ y: 620, draw: (c) => drawFloorLamp(c, 780, 620) });

  // lounge
  items.push({ y: 692, draw: (c) => drawSofa(c, 946, 606) });
  items.push({ y: 610, draw: (c, t) => drawCoffeeCorner(c, 1150, 506, t) });
  items.push({ y: 610, draw: (c) => drawPrinter(c, 846, 560) });
  items.push({ y: 784, draw: (c, t) => drawPlant(c, 1232, 780, 1.05, t) });
  items.push({ y: 748, draw: (c) => drawCoffeeTable(c, 1010, 736) });

  // shared space details
  items.push({ y: 600, draw: (c) => drawStandingBoard(c, 388, 510) });
  items.push({ y: 660, draw: (c, t) => drawCat(c, 1214, 648, t) });
  items.push({ y: 770, draw: (c, t) => drawPlant(c, 62, 768, 0.9, t) });
  items.push({ y: 500, draw: (c, t) => drawPlant(c, 660, 470, 0.8, t) });

  return items.sort((a, b) => a.y - b.y);
}

function drawCoffeeTable(c: Ctx, x: number, y: number): void {
  ellipseShadow(c, x + 70, y + 34, 76, 10, 0.12);
  fillRR(c, x, y, 140, 30, 12, '#d9c09c');
  fillRR(c, x + 5, y + 3, 130, 14, 8, '#ecd9bb');
  c.fillStyle = 'rgba(150, 116, 78, 0.4)';
  c.fillRect(x + 16, y + 28, 5, 9);
  c.fillRect(x + 119, y + 28, 5, 9);
  // magazine
  c.save();
  c.translate(x + 32, y + 6);
  c.rotate(-0.1);
  fillRR(c, 0, 0, 34, 22, 2, '#fff6e6');
  c.fillStyle = '#e08a63';
  c.fillRect(3, 3, 12, 16);
  c.fillStyle = 'rgba(150,150,160,0.4)';
  c.fillRect(18, 5, 12, 2);
  c.fillRect(18, 9, 10, 2);
  c.restore();
  // mug
  fillRR(c, x + 94, y + 6, 12, 11, 2, '#fffdf7');
  c.strokeStyle = '#d9b25e';
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(x + 107, y + 11, 3, -Math.PI / 2, Math.PI / 2);
  c.stroke();
}

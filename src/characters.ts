/* 할매복국 staff sprites — hand-drawn storybook style, Canvas 2D, HiDPI crisp.
 *
 *   #1 호시   — 왕 뽀글머리 · 무늬 두건 · 남색 「대장」 앞치마
 *   #2 클로드 — 키가 제일 큰 · 물결 머리 + 머리망 · 흰/초록 「좋은데이」 앞치마
 *   #3 제미나이 — 가장 통통하고 작은 · 적갈색 단발 + 꽃 손수건 · 파란 「대선」 앞치마
 *   #4 챗지피티 — 20대 직원 · 검정 두건 · 카키 앞치마 · 아이스 아메리카노
 */

import type { AgentDef, AgentId, Pose } from './types';
import { drawServingTray } from './world';

type Ctx = CanvasRenderingContext2D;

export interface BubbleView {
  text: string;
  tone: 'normal' | 'assign' | 'report';
  /** 0..1 */
  alpha: number;
}

export interface AgentView {
  def: AgentDef;
  facing: 1 | -1;
  pose: Pose;
  walkPhase: number;
  bubble: BubbleView | null;
  showHand: boolean;
  handPulse: number;
  seated: boolean;
  /** 1인 상차림 tray in both hands */
  carryTray: boolean;
  /** bubble lift when someone stands close by */
  bubbleLift?: number;
}

const SKIN = '#f7d9bd';
const SKIN_SHADE = '#eec2a0';
const INK = '#3a2a22';
const FONT = (weight: number, size: number) =>
  `${weight} ${size}px Pretendard, 'Pretendard Variable', 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif`;

interface Look {
  key: AgentId;
  /** vertical stretch — 클로드 is the tallest, 제미나이 the smallest */
  h: number;
  /** body roundness */
  r: number;
  headR: number;
  hair: string;
  hairDark: string;
  apron: string;
  apronDark: string;
  apronText: string;
  apronTextColor: string;
  shirt: string;
}

const LOOKS: Record<AgentId, Look> = {
  hoshi: {
    key: 'hoshi',
    h: 1.0,
    r: 1.1,
    headR: 16.8,
    hair: '#4a3423',
    hairDark: '#33220f',
    apron: '#2b3f74',
    apronDark: '#1e2e57',
    apronText: '대장',
    apronTextColor: '#fffdf4',
    shirt: '#fdfbf3',
  },
  claude: {
    key: 'claude',
    h: 1.12,
    r: 0.97,
    headR: 16.2,
    hair: '#8c5a33',
    hairDark: '#6d421f',
    apron: '#fdfcf6',
    apronDark: '#e7e4d6',
    apronText: '좋은데이',
    apronTextColor: '#2f8a3e',
    shirt: '#fdfbf3',
  },
  gemini: {
    key: 'gemini',
    h: 0.9,
    r: 1.18,
    headR: 17.4,
    hair: '#8b3a45',
    hairDark: '#6d2833',
    apron: '#2f63bd',
    apronDark: '#224a92',
    apronText: '대선',
    apronTextColor: '#fffdf4',
    shirt: '#fdfbf3',
  },
  gpt: {
    key: 'gpt',
    h: 1.04,
    r: 0.94,
    headR: 16.2,
    hair: '#6b4a30',
    hairDark: '#4d3320',
    apron: '#8b8452',
    apronDark: '#6d6740',
    apronText: '',
    apronTextColor: '#fffdf4',
    shirt: '#fdfbf3',
  },
};

/* ── primitives ── */

function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
}

function fillRR(c: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string): void {
  rr(c, x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
}

function capsule(c: Ctx, x1: number, y1: number, x2: number, y2: number, w: number, fill: string): void {
  c.strokeStyle = fill;
  c.lineWidth = w;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
}

function shadow(c: Ctx, seated: boolean): void {
  const g = c.createRadialGradient(0, 1, 0, 0, 1, 30);
  g.addColorStop(0, 'rgba(70, 44, 22, 0.3)');
  g.addColorStop(0.6, 'rgba(70, 44, 22, 0.12)');
  g.addColorStop(1, 'rgba(70, 44, 22, 0)');
  c.save();
  c.scale(1, seated ? 0.34 : 0.38);
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 1, 30, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

/* ── body ── */

function drawLegs(c: Ctx, look: Look, pose: Pose, walk: number, seated: boolean): void {
  const hip = -19;
  if (seated) {
    // thighs forward (we only see the knees + shoes from the front)
    fillRR(c, -14, hip - 2, 28, 15, 6, '#3c4350');
    c.fillStyle = '#2b2f38';
    c.beginPath();
    c.ellipse(-9, hip + 13, 8, 4, 0, 0, Math.PI * 2);
    c.ellipse(9, hip + 13, 8, 4, 0, 0, Math.PI * 2);
    c.fill();
    return;
  }
  const swing = pose === 'walk' ? Math.sin(walk) * 0.62 : 0;
  for (const side of [-1, 1] as const) {
    c.save();
    c.translate(side * 6.4 * look.r, hip);
    c.rotate(side * swing * 0.9);
    fillRR(c, -4.8, 0, 9.6, 20, 4.4, side < 0 ? '#3c4350' : '#454d5c');
    fillRR(c, -6.2, 16, 13, 6.4, 3, '#2b2f38');
    c.restore();
  }
}

function drawTorso(c: Ctx, look: Look, seated: boolean): void {
  const top = seated ? -40 : -52 * look.h;
  const bottom = seated ? -14 : -18;
  const halfW = 14.5 * look.r;

  // white tee under the apron
  c.fillStyle = look.shirt;
  rr(c, -halfW, top, halfW * 2, bottom - top + 4, 9);
  c.fill();
  // collar
  c.fillStyle = SKIN_SHADE;
  c.beginPath();
  c.ellipse(0, top + 1.6, 5.2, 3.4, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = look.shirt;
  c.beginPath();
  c.moveTo(-5.4, top);
  c.lineTo(0, top + 7);
  c.lineTo(5.4, top);
  c.closePath();
  c.fill();

  // apron bib + skirt
  const apronW = halfW - 4.4;
  const bibTop = top + 5.5;
  c.fillStyle = look.apron;
  c.beginPath();
  c.moveTo(-apronW * 0.62, bibTop);
  c.lineTo(apronW * 0.62, bibTop);
  c.quadraticCurveTo(apronW, bibTop + 8, apronW, bottom + 1);
  c.lineTo(-apronW, bottom + 1);
  c.quadraticCurveTo(-apronW, bibTop + 8, -apronW * 0.62, bibTop);
  c.closePath();
  c.fill();
  // apron sheen + straps
  c.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(-apronW * 0.34, bibTop + 3);
  c.lineTo(-apronW * 0.34, bottom - 2);
  c.stroke();
  c.strokeStyle = look.apronDark;
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(-apronW * 0.5, bibTop + 1);
  c.lineTo(-apronW * 0.5, top + 1);
  c.moveTo(apronW * 0.5, bibTop + 1);
  c.lineTo(apronW * 0.5, top + 1);
  c.stroke();

  if (look.apronText) {
    const big = look.apronText.length <= 2;
    c.font = FONT(800, big ? 7.6 : 5.9);
    c.fillStyle = look.apronTextColor;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const ly = bibTop + (bottom - bibTop) * 0.62;
    if (look.key === 'claude') {
      // 좋은데이 — green lettering on the white apron, two lines
      fillRR(c, -apronW * 0.74, ly - 8.6, apronW * 1.48, 17, 3, 'rgba(255, 255, 255, 0.9)');
      c.fillStyle = look.apronTextColor;
      c.font = FONT(800, 6.4);
      c.fillText('좋은', 0, ly - 4);
      c.fillText('데이', 0, ly + 4);
    } else {
      c.fillText(look.apronText, 0, ly);
    }
  }

  // hem
  c.strokeStyle = look.apronDark;
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(-apronW, bottom + 1);
  c.lineTo(apronW, bottom + 1);
  c.stroke();
}

function armAngle(pose: Pose, side: -1 | 1, t: number, walk: number): number {
  const rest = 0.12;
  switch (pose) {
    case 'walk':
      return rest + Math.sin(walk + (side > 0 ? Math.PI : 0)) * 0.5;
    case 'cook':
      return side > 0 ? 1.02 + Math.sin(t / 150) * 0.18 : 0.42;
    case 'type':
      return 1.16 + Math.sin(t / 120 + side) * 0.08;
    case 'think':
      return side > 0 ? 1.9 + Math.sin(t / 720) * 0.05 : rest;
    case 'talk':
      return side > 0 ? 0.95 + Math.sin(t / 260) * 0.26 : rest + 0.06;
    case 'present':
      return side > 0 ? 1.12 : rest;
    case 'cheer':
      return 2.5 + Math.sin(t / 240 + side) * 0.14;
    case 'coffee':
      return side > 0 ? 1.5 : rest;
    case 'rest':
      return side > 0 ? 0.95 : 0.82;
    case 'bow':
      return 0.42;
    default:
      return rest + Math.sin(t / 1600 + side) * 0.03;
  }
}

function drawArm(c: Ctx, look: Look, side: -1 | 1, angle: number, seated: boolean): void {
  const shoulderY = seated ? -37 : -47 * look.h;
  const sx = side * 13.4 * look.r;
  const len = 19 * look.h;
  const ex = sx + Math.sin(angle) * len * side * 0.95;
  const ey = shoulderY + Math.cos(angle) * len;
  capsule(c, sx, shoulderY, (sx + ex) / 2, (shoulderY + ey) / 2, 8.6, look.shirt);
  capsule(c, (sx + ex) / 2, (shoulderY + ey) / 2, ex, ey, 6.6, look.shirt);
  // apron strap over the shoulder
  c.strokeStyle = look.apronDark;
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(sx - side * 2.4, shoulderY - 1.6);
  c.lineTo(sx - side * 2.4, shoulderY + 3.4);
  c.stroke();
  c.fillStyle = SKIN;
  c.beginPath();
  c.arc(ex, ey, 4.1, 0, Math.PI * 2);
  c.fill();
}

/* ── head ── */

function drawFace(c: Ctx, look: Look, t: number, pose: Pose): void {
  const closed = pose === 'rest' || pose === 'coffee' || pose === 'bow';
  const blink = !closed && (t + look.h * 1300) % 4300 < 120;
  const eyeY = 1.4;

  // brows
  c.strokeStyle = 'rgba(90, 60, 40, 0.55)';
  c.lineWidth = 1.1;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-9.2, -4.4);
  c.quadraticCurveTo(-6.8, -6.2, -4.4, -4.9);
  c.moveTo(4.4, -4.9);
  c.quadraticCurveTo(6.8, -6.2, 9.2, -4.4);
  c.stroke();

  if (look.key === 'hoshi') {
    // warm laughing eyes ^ ^
    c.strokeStyle = INK;
    c.lineWidth = 1.9;
    c.beginPath();
    c.arc(-6, eyeY + 1.6, 3.3, Math.PI * 1.12, Math.PI * 1.88);
    c.stroke();
    c.beginPath();
    c.arc(6, eyeY + 1.6, 3.3, Math.PI * 1.12, Math.PI * 1.88);
    c.stroke();
  } else if (closed || blink) {
    c.strokeStyle = INK;
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(-8, eyeY);
    c.quadraticCurveTo(-6, eyeY + 2, -4, eyeY);
    c.moveTo(4, eyeY);
    c.quadraticCurveTo(6, eyeY + 2, 8, eyeY);
    c.stroke();
  } else {
    const big = look.key === 'gpt' ? 1.12 : 1;
    for (const sx of [-6, 6] as const) {
      c.fillStyle = INK;
      c.beginPath();
      c.ellipse(sx, eyeY, 2.7 * big, 3.5 * big, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(255, 255, 255, 0.95)';
      c.beginPath();
      c.arc(sx - 0.8, eyeY - 1.2, 1.1, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(255, 255, 255, 0.55)';
      c.beginPath();
      c.arc(sx + 0.9, eyeY + 1.4, 0.6, 0, Math.PI * 2);
      c.fill();
    }
  }

  // blush
  c.fillStyle = 'rgba(233, 122, 106, 0.32)';
  c.beginPath();
  c.ellipse(-10.4, 6.4, 3.6, 2.2, 0, 0, Math.PI * 2);
  c.ellipse(10.4, 6.4, 3.6, 2.2, 0, 0, Math.PI * 2);
  c.fill();

  // mouth
  c.strokeStyle = '#a4472f';
  c.fillStyle = '#a4472f';
  c.lineWidth = 1.3;
  c.lineCap = 'round';
  if (look.key === 'hoshi' && pose !== 'rest') {
    // big warm laugh
    c.beginPath();
    c.moveTo(-3.6, 8.2);
    c.quadraticCurveTo(0, 13.4, 3.6, 8.2);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(255, 255, 255, 0.9)';
    c.fillRect(-2.4, 8.6, 4.8, 1.4);
  } else if (pose === 'talk' || pose === 'cheer') {
    const open = 1.5 + Math.abs(Math.sin(t / 180)) * 1.6;
    c.beginPath();
    c.ellipse(0, 9, 2.5, open, 0, 0, Math.PI * 2);
    c.fill();
  } else if (look.key === 'gpt') {
    c.beginPath();
    c.moveTo(-3, 8);
    c.quadraticCurveTo(0, 11.6, 3, 8);
    c.closePath();
    c.fill();
  } else {
    c.beginPath();
    c.moveTo(-2.6, 8.4);
    c.quadraticCurveTo(0, 10.4, 2.6, 8.4);
    c.stroke();
  }
}

function drawHairBack(c: Ctx, look: Look): void {
  if (look.key === 'gemini') {
    // bob volume behind the head
    c.fillStyle = look.hair;
    c.beginPath();
    c.ellipse(0, 2, 19, 18, 0, 0, Math.PI * 2);
    c.fill();
  } else if (look.key === 'claude') {
    c.fillStyle = look.hair;
    c.beginPath();
    c.ellipse(0, 1, 18, 17, 0, 0, Math.PI * 2);
    c.fill();
  } else if (look.key === 'gpt') {
    // small ponytail at the side/back
    c.fillStyle = look.hairDark;
    c.beginPath();
    c.ellipse(16.5, 6.5, 5.4, 7.4, -0.35, 0, Math.PI * 2);
    c.fill();
  }
}

function drawHairFront(c: Ctx, look: Look): void {
  if (look.key === 'hoshi') {
    // 왕 뽀글머리 — a cloud of curls
    c.fillStyle = look.hair;
    const curls: [number, number, number][] = [
      [-14, -9, 7.4],
      [-8.5, -14.5, 7.6],
      [-1.5, -16.5, 7.4],
      [5.5, -15.5, 7.2],
      [12, -11, 7],
      [15, -4, 6.2],
      [-15.5, -1.5, 6],
      [13.5, 3, 5.4],
      [-13.5, 4.5, 4.6],
    ];
    for (const [cx, cy, cr] of curls) {
      c.beginPath();
      c.arc(cx, cy, cr, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = 'rgba(255, 230, 200, 0.16)';
    for (const [cx, cy, cr] of curls.slice(0, 5)) {
      c.beginPath();
      c.arc(cx - 1.2, cy - 1.6, cr * 0.42, 0, Math.PI * 2);
      c.fill();
    }
  } else if (look.key === 'gemini') {
    // burgundy bob with straight bangs
    c.fillStyle = look.hair;
    c.beginPath();
    c.moveTo(-17.6, 4);
    c.bezierCurveTo(-18.6, -14, -9, -21, 0, -21);
    c.bezierCurveTo(9, -21, 18.6, -14, 17.6, 4);
    c.bezierCurveTo(17, 10, 16, 13, 14.4, 14.6);
    c.bezierCurveTo(15.2, 6, 14, 0, 11.6, -4.4);
    c.bezierCurveTo(5, -8.6, -5, -8.6, -11.6, -4.4);
    c.bezierCurveTo(-14, 0, -15.2, 6, -14.4, 14.6);
    c.bezierCurveTo(-16, 13, -17, 10, -17.6, 4);
    c.closePath();
    c.fill();
    // bangs
    c.beginPath();
    c.moveTo(-11.8, -4);
    c.bezierCurveTo(-6, -10.4, 6, -10.4, 11.8, -4);
    c.bezierCurveTo(6, -6.4, -6, -6.4, -11.8, -4);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(255, 210, 200, 0.2)';
    c.beginPath();
    c.ellipse(-6, -12.5, 6.4, 3.2, -0.3, 0, Math.PI * 2);
    c.fill();
  } else if (look.key === 'claude') {
    // wavy shoulder-length brown hair
    c.fillStyle = look.hair;
    c.beginPath();
    c.moveTo(-17.4, 6);
    c.bezierCurveTo(-19.4, -13, -9.6, -21.4, 0, -21.2);
    c.bezierCurveTo(9.6, -21, 19.4, -13, 17.4, 6);
    c.bezierCurveTo(17, 12, 18, 15, 15.6, 18.4);
    c.bezierCurveTo(14, 14.4, 13.6, 10.4, 13.4, 5.4);
    c.bezierCurveTo(9.4, -2.2, -9.4, -2.2, -13.4, 5.4);
    c.bezierCurveTo(-13.6, 10.4, -14, 14.4, -15.6, 18.4);
    c.bezierCurveTo(-18, 15, -17, 12, -17.4, 6);
    c.closePath();
    c.fill();
    // wave texture
    c.strokeStyle = 'rgba(255, 236, 214, 0.22)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(-12.6, -3);
    c.quadraticCurveTo(-15, 5, -13.6, 13);
    c.moveTo(12.6, -1);
    c.quadraticCurveTo(14, 7, 13.4, 14);
    c.stroke();
    // fringe
    c.fillStyle = look.hairDark;
    c.beginPath();
    c.moveTo(-12.4, -4.6);
    c.bezierCurveTo(-4.6, -12.6, 6, -12.2, 12.4, -4.2);
    c.bezierCurveTo(6, -7.4, -4.6, -7.6, -12.4, -4.6);
    c.closePath();
    c.fill();
  } else {
    // gpt — brown hair, short with side sweep
    c.fillStyle = look.hair;
    c.beginPath();
    c.moveTo(-16.6, -0.4);
    c.bezierCurveTo(-17.6, -13.4, -9.4, -20.4, 0, -20.2);
    c.bezierCurveTo(9.8, -20, 17.2, -13, 15.8, -0.6);
    c.bezierCurveTo(12.4, -6.6, 8.2, -8.6, 3.8, -7.8);
    c.bezierCurveTo(1.8, -10.6, -2, -10.4, -3.8, -7.4);
    c.bezierCurveTo(-8.2, -8.2, -12.6, -5.8, -16.6, -0.4);
    c.closePath();
    c.fill();
    c.fillStyle = look.hairDark;
    c.beginPath();
    c.moveTo(-12, -5.6);
    c.bezierCurveTo(-4, -12.6, 7, -12, 12, -4.6);
    c.bezierCurveTo(6, -8, -4, -8.2, -12, -5.6);
    c.closePath();
    c.fill();
  }
}

function drawHeadwear(c: Ctx, look: Look, t: number): void {
  if (look.key === 'hoshi') {
    // dark patterned bandana tied across the top, knot on the left
    c.save();
    c.beginPath();
    c.ellipse(0, -12.6, 17.4, 8.6, 0, Math.PI * 1.03, Math.PI * 1.97);
    c.lineTo(-16.4, -9.4);
    c.lineTo(16.4, -9.4);
    c.closePath();
    c.fillStyle = '#2b2b33';
    c.fill();
    c.restore();
    // small white dots pattern
    c.fillStyle = 'rgba(255, 253, 244, 0.82)';
    for (let i = 0; i < 16; i++) {
      const a = Math.PI * 1.06 + (i / 15) * Math.PI * 0.88;
      const px = Math.cos(a) * 15.6;
      const py = -12.2 + Math.sin(a) * 7.4;
      c.beginPath();
      c.arc(px, py, 1.1, 0, Math.PI * 2);
      c.fill();
    }
    // knot
    c.fillStyle = '#23232a';
    c.beginPath();
    c.ellipse(-16, -9.4, 3.6, 3, 0.3, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(-17.6, -8.6);
    c.lineTo(-22, -3.4);
    c.lineTo(-17.4, -4.6);
    c.closePath();
    c.fill();
    void t;
  } else if (look.key === 'gemini') {
    // floral kerchief
    c.fillStyle = '#fffdf6';
    c.beginPath();
    c.moveTo(-17.4, -7.6);
    c.quadraticCurveTo(0, -26, 17.4, -7.6);
    c.quadraticCurveTo(0, -4.4, -17.4, -7.6);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(190, 160, 150, 0.5)';
    c.lineWidth = 0.9;
    c.stroke();
    // little pink flowers
    const flowers: [number, number][] = [
      [-10, -13],
      [-2.5, -17],
      [5.5, -16],
      [12, -11.4],
      [-15, -9.6],
    ];
    for (const [fx, fy] of flowers) {
      c.fillStyle = '#e58ba4';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        c.beginPath();
        c.arc(fx + Math.cos(a) * 1.7, fy + Math.sin(a) * 1.5, 1.3, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = '#f7e07a';
      c.beginPath();
      c.arc(fx, fy, 0.9, 0, Math.PI * 2);
      c.fill();
    }
  } else if (look.key === 'claude') {
    // plaid hairnet cap over the crown
    c.fillStyle = 'rgba(252, 250, 243, 0.94)';
    c.beginPath();
    c.ellipse(0, -10.5, 17.6, 10.4, 0, Math.PI, Math.PI * 2);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(150, 132, 112, 0.55)';
    c.lineWidth = 0.7;
    for (let i = -3; i <= 3; i++) {
      c.beginPath();
      c.moveTo(i * 5, -20.4);
      c.lineTo(i * 5.6, -1.2);
      c.stroke();
    }
    for (let i = 0; i <= 3; i++) {
      c.beginPath();
      c.ellipse(0, -10.5, 16 - i * 3.4, 9.8 - i * 2.4, 0, Math.PI, Math.PI * 2);
      c.stroke();
    }
    c.strokeStyle = 'rgba(160, 140, 118, 0.7)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.ellipse(0, -10.2, 17.6, 10.2, 0, Math.PI * 1.02, Math.PI * 1.98);
    c.stroke();
  } else {
    // black bandana (gpt) tied at the back-left
    c.fillStyle = '#2c2c30';
    c.beginPath();
    c.moveTo(-16.8, -6.2);
    c.quadraticCurveTo(-4, -22.4, 16.4, -6.6);
    c.quadraticCurveTo(2, -12.6, -16.8, -6.2);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(-16.6, -7.2);
    c.quadraticCurveTo(-19.4, -3, -23.4, -3.4);
    c.quadraticCurveTo(-20, -6.6, -18.6, -9.6);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(-13, -9.4);
    c.quadraticCurveTo(-2, -17.6, 12, -8.6);
    c.stroke();
  }
}

function drawHead(c: Ctx, look: Look, t: number, pose: Pose, seated: boolean): void {
  const cy = seated ? -56 * look.h : -70 * look.h;
  c.save();
  c.translate(0, cy);
  c.rotate(pose === 'bow' ? 0.12 : 0);

  // ears
  c.fillStyle = SKIN_SHADE;
  c.beginPath();
  c.arc(-look.headR * 0.98, 2, 3.4, 0, Math.PI * 2);
  c.arc(look.headR * 0.98, 2, 3.4, 0, Math.PI * 2);
  c.fill();

  drawHairBack(c, look);

  // face
  const grd = c.createLinearGradient(-12, -14, 10, 16);
  grd.addColorStop(0, '#fde6d2');
  grd.addColorStop(1, SKIN);
  c.fillStyle = grd;
  c.beginPath();
  c.ellipse(0, 0, look.headR, look.headR * 1.04, 0, 0, Math.PI * 2);
  c.fill();

  drawFace(c, look, t, pose);
  drawHairFront(c, look);
  drawHeadwear(c, look, t);
  c.restore();
}

/* ── accessories ── */

function drawAmericano(c: Ctx, x: number, y: number, t: number, s = 1): void {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  // cup
  fillRR(c, -5.4, -8, 10.8, 17, 2.4, 'rgba(244, 246, 248, 0.94)');
  c.strokeStyle = 'rgba(190, 198, 206, 0.8)';
  c.lineWidth = 0.8;
  rr(c, -5.4, -8, 10.8, 17, 2.4);
  c.stroke();
  // coffee
  fillRR(c, -4.4, -4.6, 8.8, 12.4, 1.6, '#6d3f1f');
  fillRR(c, -4.4, -1.6, 8.8, 7.4, 1.4, '#8c5228');
  // ice cubes
  c.fillStyle = 'rgba(255, 255, 255, 0.55)';
  c.fillRect(-2.8, -3.4, 3.4, 3.2);
  c.fillRect(1, 0.8, 3, 2.8);
  // lid
  fillRR(c, -6.2, -10, 12.4, 3.6, 1.8, 'rgba(250, 252, 253, 0.98)');
  // red straw
  c.strokeStyle = '#d8342c';
  c.lineWidth = 2;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(1.6, -9.4);
  c.lineTo(3.6, -20);
  c.stroke();
  // condensation
  c.fillStyle = 'rgba(255, 255, 255, 0.45)';
  c.beginPath();
  c.arc(-3.4 + Math.sin(t / 700) * 0.6, 4, 1, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function drawPaper(c: Ctx, seated: boolean): void {
  const y = seated ? -40 : -48;
  c.save();
  c.translate(13, y);
  c.rotate(0.12);
  fillRR(c, 0, 0, 21, 27, 2, '#fffdf7');
  c.strokeStyle = '#d8cbb6';
  c.lineWidth = 0.8;
  c.strokeRect(0.4, 0.4, 20.2, 26.2);
  c.fillStyle = 'rgba(120, 140, 170, 0.6)';
  for (let i = 0; i < 5; i++) c.fillRect(3, 4 + i * 4, 14 - (i % 2) * 4, 1.2);
  c.fillStyle = '#c62b22';
  c.fillRect(3, 24, 8, 1.6);
  c.restore();
}

/* ── overlays: name tag, bubble, badge, zzz ── */

function drawNameTag(c: Ctx, def: AgentDef, y: number, review: boolean): void {
  c.font = FONT(800, 11.6);
  const nameW = c.measureText(def.name).width;
  c.font = FONT(600, 7.4);
  const roleW = c.measureText(def.role).width;
  const w = Math.max(nameW, roleW) + 18;
  const h = 26;
  const x = -w / 2;

  c.save();
  c.shadowColor = 'rgba(60, 36, 16, 0.24)';
  c.shadowBlur = 9;
  c.shadowOffsetY = 3;
  fillRR(c, x, y, w, h, 8, 'rgba(255, 251, 240, 0.97)');
  c.restore();
  c.strokeStyle = review ? 'rgba(214, 160, 40, 0.95)' : 'rgba(186, 152, 110, 0.6)';
  c.lineWidth = review ? 1.8 : 1;
  rr(c, x, y, w, h, 8);
  c.stroke();

  c.fillStyle = review ? '#e0a12f' : 'rgba(150, 120, 84, 0.85)';
  c.beginPath();
  c.arc(x + 7, y + 8.2, 2.1, 0, Math.PI * 2);
  c.fill();
  if (review) {
    c.strokeStyle = 'rgba(224, 161, 47, 0.45)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(x + 7, y + 8.2, 4.2, 0, Math.PI * 2);
    c.stroke();
  }

  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = FONT(800, 11.6);
  c.fillStyle = '#3a2a1c';
  c.fillText(def.name, 2, y + 9.2);
  c.font = FONT(600, 7.4);
  c.fillStyle = '#95805f';
  c.fillText(def.role, 2, y + 19.4);
}

function wrapText(c: Ctx, str: string, maxW: number): string[] {
  const words = str.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (c.measureText(test).width > maxW && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  const out: string[] = [];
  for (const l of lines) {
    if (c.measureText(l).width <= maxW) {
      out.push(l);
      continue;
    }
    let chunk = '';
    for (const ch of l) {
      if (c.measureText(chunk + ch).width > maxW && chunk) {
        out.push(chunk);
        chunk = ch;
      } else {
        chunk += ch;
      }
    }
    if (chunk) out.push(chunk);
  }
  return out;
}

function drawBubble(c: Ctx, bubble: BubbleView, topY: number): void {
  c.save();
  c.globalAlpha = bubble.alpha;
  c.font = FONT(600, 13);
  const maxW = 196;
  const lines = wrapText(c, bubble.text, maxW);
  const lineH = 17;
  const padX = 10;
  const padY = 8;
  let w = 0;
  for (const l of lines) w = Math.max(w, c.measureText(l).width);
  w = Math.min(maxW, w) + padX * 2;
  const h = lines.length * lineH + padY * 2 - 2;
  const x = -w / 2;
  const y = topY - h;

  const border =
    bubble.tone === 'assign'
      ? 'rgba(198, 43, 34, 0.5)'
      : bubble.tone === 'report'
        ? 'rgba(224, 161, 47, 0.8)'
        : 'rgba(176, 148, 112, 0.45)';

  c.shadowColor = 'rgba(60, 36, 16, 0.2)';
  c.shadowBlur = 10;
  c.shadowOffsetY = 3;
  fillRR(c, x, y, w, h, 9, 'rgba(255, 252, 244, 0.98)');
  c.shadowColor = 'transparent';

  c.fillStyle = 'rgba(255, 252, 244, 0.98)';
  c.beginPath();
  c.moveTo(-5, y + h - 0.5);
  c.lineTo(0, y + h + 7);
  c.lineTo(5, y + h - 0.5);
  c.closePath();
  c.fill();
  c.strokeStyle = border;
  c.lineWidth = 1;
  rr(c, x, y, w, h, 9);
  c.stroke();

  c.fillStyle = '#3c2c1e';
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.font = FONT(600, 13);
  lines.forEach((l, i) => {
    c.fillText(l, x + padX, y + padY + lineH / 2 - 1 + i * lineH);
  });

  if (bubble.tone === 'assign') {
    c.fillStyle = '#c62b22';
    c.beginPath();
    c.arc(x + w - 6, y + 6, 2.2, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

function drawHandBadge(c: Ctx, y: number, pulse: number): void {
  const s = 1 + Math.sin(pulse) * 0.03;
  const w = 86;
  const h = 26;
  c.save();
  c.translate(0, y);
  c.scale(s, s);
  c.shadowColor = 'rgba(180, 118, 10, 0.45)';
  c.shadowBlur = 14;
  c.shadowOffsetY = 3;
  fillRR(c, -w / 2, -h, w, h, 13, '#e6a92c');
  c.shadowColor = 'transparent';
  fillRR(c, -w / 2 + 1.2, -h + 1.2, w - 2.4, h - 2.4, 12, '#ffd977');
  c.fillStyle = '#6b4a06';
  c.save();
  c.translate(-w / 2 + 16, -h / 2);
  c.beginPath();
  c.ellipse(0, 2.4, 5, 4, 0, 0, Math.PI * 2);
  c.fill();
  rr(c, -4.4, -5.6, 2.2, 8, 1.1);
  c.fill();
  rr(c, -1.4, -7.4, 2.2, 10, 1.1);
  c.fill();
  rr(c, 1.6, -6.6, 2.2, 9, 1.1);
  c.fill();
  rr(c, 4.4, -4.2, 2, 7, 1);
  c.fill();
  c.restore();
  c.font = FONT(800, 10.5);
  c.fillStyle = '#5c3f05';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('확인 필요', 9, -h / 2 + 0.5);
  c.restore();
}

function drawZzz(c: Ctx, t: number, seated: boolean): void {
  const baseY = seated ? -78 : -104;
  c.fillStyle = 'rgba(110, 96, 130, 0.9)';
  c.textAlign = 'center';
  for (let i = 0; i < 3; i++) {
    const p = (t / 1500 + i * 0.33) % 1;
    c.globalAlpha = Math.sin(p * Math.PI) * 0.85;
    c.font = FONT(800, 8 + i * 3.2);
    c.fillText('z', 16 + p * 10 + i * 2, baseY - p * 20 + i * 7);
  }
  c.globalAlpha = 1;
}

/* ── main ── */

export function drawAgent(c: Ctx, a: AgentView, t: number, layer: 'all' | 'body' | 'overlay' = 'all'): void {
  if (layer === 'overlay') {
    drawOverlay(c, a, t);
    return;
  }
  const look = LOOKS[a.def.id];
  const seated = a.seated;
  const bob =
    a.pose === 'walk'
      ? Math.abs(Math.sin(a.walkPhase)) * 1.7
      : a.pose === 'cheer'
        ? Math.abs(Math.sin(t / 220)) * 3.4
        : Math.sin(t / 1200 + a.def.home.x) * 0.6;

  c.save();
  c.scale(1.45, 1.45);

  if (a.showHand) {
    const g = c.createRadialGradient(0, -6, 2, 0, -6, 36);
    g.addColorStop(0, 'rgba(255, 210, 100, 0.34)');
    g.addColorStop(1, 'rgba(255, 210, 100, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, -6, 36, 0, Math.PI * 2);
    c.fill();
  }

  shadow(c, seated);
  c.save();
  c.translate(0, -bob + (seated ? 8 : 0));
  if (a.pose === 'bow') {
    c.rotate(0.07);
  }
  c.scale(a.facing, 1);

  const carryingTray = a.carryTray;
  if (carryingTray) {
    // both arms forward around the tray
    drawArm(c, look, -1, 1.42, seated);
    drawArm(c, look, 1, 1.42, seated);
  } else {
    drawArm(c, look, -1, armAngle(a.pose, -1, t, a.walkPhase), seated);
    drawArm(c, look, 1, armAngle(a.pose, 1, t, a.walkPhase), seated);
  }
  drawLegs(c, look, a.pose, a.walkPhase, seated);
  drawTorso(c, look, seated);
  drawHead(c, look, t, a.pose === 'walk' ? 'talk' : a.pose, seated);

  if (carryingTray) {
    c.save();
    c.translate(0, (seated ? -28 : -34) + Math.sin(t / 420) * 0.6);
    c.rotate(-0.04);
    drawServingTray(c, 0, 0, 0.6, t, true);
    c.restore();
    // hands at the tray edges
    c.fillStyle = SKIN;
    c.beginPath();
    c.arc(-22, seated ? -26 : -32, 4, 0, Math.PI * 2);
    c.arc(22, seated ? -26 : -32, 4, 0, Math.PI * 2);
    c.fill();
  } else if (a.def.id === 'gpt' && (a.pose === 'coffee' || a.pose === 'rest' || a.pose === 'idle' || a.pose === 'talk')) {
    drawAmericano(c, 21, seated ? -34 : -40, t, 1);
  } else if (a.pose === 'coffee') {
    drawHeldMug(c, seated);
  }
  if (a.pose === 'present') drawPaper(c, seated);

  c.restore();
  c.restore();
}

function drawHeldMug(c: Ctx, seated: boolean): void {
  const y = seated ? -36 : -42;
  fillRR(c, 14, y, 10, 10, 2, '#fffdf7');
  c.strokeStyle = '#c99a6b';
  c.lineWidth = 1.3;
  c.beginPath();
  c.arc(24.5, y + 5, 2.8, -Math.PI / 2, Math.PI / 2);
  c.stroke();
}

function drawOverlay(c: Ctx, a: AgentView, t: number): void {
  const seated = a.seated;
  const tagY = seated ? -98 : -116;
  c.save();
  c.scale(1.45, 1.45);
  if (a.showHand) {
    drawHandBadge(c, tagY - 8, a.handPulse);
    drawNameTag(c, a.def, tagY, true);
  } else {
    drawNameTag(c, a.def, tagY, false);
  }

  if (a.pose === 'rest') drawZzz(c, t, seated);
  if (a.pose === 'think') {
    c.fillStyle = 'rgba(120, 108, 140, 0.8)';
    for (let i = 0; i < 3; i++) {
      const p = (t / 900 + i * 0.25) % 1;
      c.globalAlpha = Math.sin(p * Math.PI) * 0.8;
      c.beginPath();
      c.arc(22 + i * 5, tagY - 12 - p * 8, 1.8, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  if (a.bubble) {
    drawBubble(c, a.bubble, (a.showHand ? tagY - 46 : tagY - 6) - (a.bubbleLift ?? 0));
  }
  c.restore();
}

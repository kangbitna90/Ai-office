import type { AgentDef, Pose } from './types';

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
  /** extra lift for the speech bubble when someone stands close by */
  bubbleLift?: number;
}

const SKIN = '#f8dcc2';
const SKIN_SHADE = '#eec3a1';
const INK = '#2b3141';
const FONT = (weight: number, size: number) =>
  `${weight} ${size}px Pretendard, 'Pretendard Variable', 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif`;

interface Look {
  hair: string;
  hairDark: string;
  suit: string;
  suitDark: string;
  shirt: string;
  accent: string;
  style: 'hoshi' | 'gemini' | 'gpt' | 'claude';
}

const LOOKS: Record<string, Look> = {
  hoshi: {
    hair: '#343e59',
    hairDark: '#252d43',
    suit: '#2f4472',
    suitDark: '#243459',
    shirt: '#f8f5ee',
    accent: '#e8b34a',
    style: 'hoshi',
  },
  gemini: {
    hair: '#2f6f6b',
    hairDark: '#22524f',
    suit: '#2c8b81',
    suitDark: '#1f6b63',
    shirt: '#f6fbf9',
    accent: '#7fe0d2',
    style: 'gemini',
  },
  gpt: {
    hair: '#2e3446',
    hairDark: '#202533',
    suit: '#1b9b78',
    suitDark: '#12785c',
    shirt: '#f5fbf8',
    accent: '#8ef0cf',
    style: 'gpt',
  },
  claude: {
    hair: '#a9552f',
    hairDark: '#823f22',
    suit: '#d97757',
    suitDark: '#b45a3c',
    shirt: '#fdf6ef',
    accent: '#ffd9c4',
    style: 'claude',
  },
};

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

function fillRR(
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
  const g = c.createRadialGradient(0, 1, 0, 0, 1, 27);
  g.addColorStop(0, 'rgba(52, 40, 28, 0.26)');
  g.addColorStop(0.62, 'rgba(52, 40, 28, 0.1)');
  g.addColorStop(1, 'rgba(52, 40, 28, 0)');
  c.save();
  c.scale(1, seated ? 0.32 : 0.36);
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 1, 27, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function drawLegs(c: Ctx, pose: Pose, walk: number, seated: boolean): void {
  if (seated) {
    c.fillStyle = '#3b4358';
    rr(c, -16, -24, 13, 21, 6);
    c.fill();
    rr(c, 3, -24, 13, 21, 6);
    c.fill();
    c.fillStyle = '#2b3242';
    c.beginPath();
    c.ellipse(-10, -4, 8, 4.4, 0, 0, Math.PI * 2);
    c.ellipse(10, -4, 8, 4.4, 0, 0, Math.PI * 2);
    c.fill();
    return;
  }
  const swing = pose === 'walk' ? Math.sin(walk) * 0.55 : 0;
  c.save();
  c.translate(-6, -24);
  c.rotate(swing);
  c.fillStyle = '#3b4358';
  rr(c, -4.5, 0, 9, 22, 4.2);
  c.fill();
  c.fillStyle = '#2b3242';
  rr(c, -6, 17, 13, 7, 3);
  c.fill();
  c.restore();

  c.save();
  c.translate(6, -24);
  c.rotate(-swing);
  c.fillStyle = '#434b63';
  rr(c, -4.5, 0, 9, 22, 4.2);
  c.fill();
  c.fillStyle = '#2b3242';
  rr(c, -6, 17, 13, 7, 3);
  c.fill();
  c.restore();
}

function drawTorso(c: Ctx, look: Look, def: AgentDef, seated: boolean): void {
  const top = seated ? -38 : -52;
  const bottom = seated ? -14 : -22;
  c.fillStyle = look.suit;
  rr(c, -15, top, 30, bottom - top, 10);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.12)';
  rr(c, -13, top + 2, 26, 7, 4);
  c.fill();

  c.fillStyle = look.shirt;
  c.beginPath();
  c.moveTo(-6.5, top + 1);
  c.lineTo(0, top + 10);
  c.lineTo(6.5, top + 1);
  c.closePath();
  c.fill();

  if (def.id === 'hoshi') {
    c.fillStyle = look.accent;
    c.beginPath();
    c.moveTo(-3, top + 7);
    c.lineTo(3, top + 7);
    c.lineTo(2, top + 21);
    c.lineTo(0, top + 24);
    c.lineTo(-2, top + 21);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.4)';
    c.fillRect(-1.3, top + 9, 1.2, 11);
  } else {
    c.fillStyle = look.accent;
    c.globalAlpha = 0.85;
    rr(c, -4, top + 8, 8, 4, 2);
    c.fill();
    c.globalAlpha = 1;
  }

  // pocket badge
  c.save();
  c.translate(-9.5, top + 18);
  c.fillStyle = def.id === 'hoshi' ? '#f2c14e' : look.accent;
  rr(c, -4.6, -4.6, 9.2, 9.2, 3);
  c.fill();
  c.fillStyle = def.id === 'hoshi' ? '#5a3c07' : '#134e45';
  c.font = FONT(800, 6.4);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(
    def.id === 'hoshi' ? 'ㅎ' : def.id === 'gemini' ? '✦' : def.id === 'gpt' ? '✳' : '✎',
    0,
    0.4,
  );
  c.restore();

  // belt
  c.fillStyle = 'rgba(20, 28, 45, 0.35)';
  rr(c, -14, bottom - 5, 28, 3.5, 1.5);
  c.fill();
}

function drawArm(c: Ctx, look: Look, side: -1 | 1, angle: number, seated: boolean): void {
  const top = seated ? -35 : -47;
  const sx = side * 12;
  const len = 21;
  const ex = sx + Math.sin(angle) * len * side * 0.92;
  const ey = top + Math.cos(angle) * len;
  capsule(c, sx, top, (sx + ex) / 2, (top + ey) / 2 + 0.5, 8.4, look.suitDark);
  capsule(c, (sx + ex) / 2, (top + ey) / 2 + 0.5, ex, ey, 7.4, look.suitDark);
  c.fillStyle = SKIN;
  c.beginPath();
  c.arc(ex, ey, 4, 0, Math.PI * 2);
  c.fill();
}

function armAngle(pose: Pose, side: -1 | 1, t: number, walk: number): number {
  const base = 0.16;
  switch (pose) {
    case 'walk':
      return base + Math.sin(walk + (side > 0 ? Math.PI : 0)) * 0.55;
    case 'type':
      return 1.18 + Math.sin(t / 110 + side) * 0.07;
    case 'think':
      return side > 0 ? 1.85 + Math.sin(t / 700) * 0.05 : base;
    case 'talk':
      return side > 0 ? 1.15 + Math.sin(t / 260) * 0.4 : base + 0.08;
    case 'present':
      return 1.25;
    case 'cheer':
      return 2.55 + Math.sin(t / 220 + side) * 0.12;
    case 'coffee':
      return side > 0 ? 1.55 : base;
    case 'rest':
      return side > 0 ? 1.0 : 0.85;
    case 'bow':
      return 0.4;
    default:
      return base + Math.sin(t / 1500 + side) * 0.03;
  }
}

function drawHair(c: Ctx, look: Look, def: AgentDef): void {
  const style = look.style;
  c.fillStyle = look.hair;

  if (style === 'hoshi') {
    c.beginPath();
    c.moveTo(-15.4, -2);
    c.bezierCurveTo(-16.4, -15, -8, -20, 0.5, -19.6);
    c.bezierCurveTo(10, -19.2, 16.2, -12, 15.6, -1.5);
    c.bezierCurveTo(11, -7, 6.5, -9.5, 1.5, -8.6);
    c.bezierCurveTo(-4, -7.6, -9, -4.5, -11.5, -1.2);
    c.closePath();
    c.fill();
    // side-swept fringe
    c.fillStyle = look.hairDark;
    c.beginPath();
    c.moveTo(-11, -6);
    c.bezierCurveTo(-4, -11, 5, -12, 11.5, -6.5);
    c.bezierCurveTo(6, -8.6, -1, -8, -11, -6);
    c.closePath();
    c.fill();
    // part line
    c.strokeStyle = 'rgba(255,255,255,0.22)';
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(-2, -16.5);
    c.quadraticCurveTo(-4, -12, -7, -8.5);
    c.stroke();
  } else if (style === 'gemini') {
    // bob
    c.beginPath();
    c.moveTo(-15.8, 2);
    c.bezierCurveTo(-17.4, -12, -9, -20, 0, -20);
    c.bezierCurveTo(9.5, -20, 17.4, -12, 15.8, 2);
    c.bezierCurveTo(15.4, 8, 14.2, 11, 12.6, 12.4);
    c.bezierCurveTo(13.4, 6, 12.6, 1, 10.6, -2.5);
    c.bezierCurveTo(5.5, -7.5, -3.5, -8.5, -9, -5);
    c.bezierCurveTo(-13, -2.6, -14.6, 3, -13, 11);
    c.bezierCurveTo(-15, 8.5, -15.6, 6, -15.8, 2);
    c.closePath();
    c.fill();
    // fringe highlight
    c.fillStyle = 'rgba(255,255,255,0.16)';
    c.beginPath();
    c.ellipse(-3, -13, 8, 4.4, -0.35, 0, Math.PI * 2);
    c.fill();
    // sparkle clip
    drawSparkle(c, 11.5, -8, 4.4, '#ffe9a8');
  } else if (style === 'gpt') {
    c.beginPath();
    c.moveTo(-15.4, -1);
    c.bezierCurveTo(-16.6, -13, -9, -19.6, 0, -19.4);
    c.bezierCurveTo(9.6, -19.2, 16.4, -12.6, 15.2, -0.6);
    c.bezierCurveTo(12, -6.4, 8, -8.4, 3.6, -7.6);
    c.bezierCurveTo(1.6, -10.2, -2, -10, -3.6, -7.2);
    c.bezierCurveTo(-8, -8, -12, -5.6, -15.4, -1);
    c.closePath();
    c.fill();
    // tuft
    c.beginPath();
    c.ellipse(-6, -18.4, 4.2, 3.4, -0.4, 0, Math.PI * 2);
    c.ellipse(2.5, -19.4, 3.6, 3, 0.2, 0, Math.PI * 2);
    c.fill();
    // green streak
    c.strokeStyle = '#5be0b3';
    c.lineWidth = 1.7;
    c.beginPath();
    c.moveTo(6, -18);
    c.quadraticCurveTo(10, -13.5, 11.5, -8.6);
    c.stroke();
    // headphones
    c.strokeStyle = '#243b38';
    c.lineWidth = 2.6;
    c.beginPath();
    c.arc(0, -7, 16.2, Math.PI * 1.06, Math.PI * 1.94);
    c.stroke();
    c.fillStyle = '#1f6f5c';
    rr(c, -19.6, -3, 6.4, 10, 3);
    c.fill();
    rr(c, 13.2, -3, 6.4, 10, 3);
    c.fill();
    c.fillStyle = '#5be0b3';
    c.beginPath();
    c.arc(-16.4, 2, 1.6, 0, Math.PI * 2);
    c.fill();
  } else {
    // wavy shoulder length
    c.beginPath();
    c.moveTo(-15.6, 3);
    c.bezierCurveTo(-18, -13, -9, -20.4, 0, -20.2);
    c.bezierCurveTo(9.4, -20, 18, -13, 15.6, 3);
    c.bezierCurveTo(15.2, 10, 16.6, 14, 14.4, 17.6);
    c.bezierCurveTo(13, 14, 12.4, 10, 12.4, 5.4);
    c.bezierCurveTo(9, -1.4, -8, -1.8, -12.2, 5);
    c.bezierCurveTo(-12.4, 10.4, -13, 14.6, -14.6, 18);
    c.bezierCurveTo(-16.6, 14, -15.2, 9.4, -15.6, 3);
    c.closePath();
    c.fill();
    // wave highlight
    c.strokeStyle = 'rgba(255,255,255,0.2)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(-12, -6);
    c.quadraticCurveTo(-13.5, 4, -12.6, 13);
    c.stroke();
    c.beginPath();
    c.moveTo(12.6, -2);
    c.quadraticCurveTo(13.6, 7, 13, 14);
    c.stroke();
    // fringe
    c.fillStyle = look.hairDark;
    c.beginPath();
    c.moveTo(-11.6, -6);
    c.bezierCurveTo(-4, -12.4, 6, -12, 11.6, -5.4);
    c.bezierCurveTo(6, -8.4, -4, -8.6, -11.6, -6);
    c.closePath();
    c.fill();
  }
}

function drawSparkle(c: Ctx, x: number, y: number, r: number, color: string): void {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.32;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fill();
}

function drawFace(c: Ctx, look: Look, t: number, pose: Pose): void {
  const closed = pose === 'rest' || pose === 'coffee' || pose === 'bow';
  const blink = !closed && (t + (look.style.length * 913)) % 4200 < 130;

  // brows
  c.strokeStyle = 'rgba(70, 55, 45, 0.55)';
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(-8.6, -4.6);
  c.quadraticCurveTo(-6.4, -6, -4.2, -5);
  c.moveTo(4.2, -5);
  c.quadraticCurveTo(6.4, -6, 8.6, -4.6);
  c.stroke();

  if (closed || blink) {
    c.strokeStyle = INK;
    c.lineWidth = 1.7;
    c.lineCap = 'round';
    c.beginPath();
    if (closed) {
      c.arc(-5.6, 0.4, 2.6, Math.PI * 0.15, Math.PI * 0.85);
      c.stroke();
      c.beginPath();
      c.arc(5.6, 0.4, 2.6, Math.PI * 0.15, Math.PI * 0.85);
    } else {
      c.moveTo(-8, 0.6);
      c.lineTo(-3.4, 0.6);
      c.moveTo(3.4, 0.6);
      c.lineTo(8, 0.6);
    }
    c.stroke();
  } else {
    for (const sx of [-5.6, 5.6] as const) {
      c.fillStyle = INK;
      c.beginPath();
      c.ellipse(sx, 1, 2.9, 3.9, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(255, 255, 255, 0.92)';
      c.beginPath();
      c.arc(sx - 0.9, -0.4, 1.05, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(255, 255, 255, 0.5)';
      c.beginPath();
      c.arc(sx + 0.8, 2.1, 0.55, 0, Math.PI * 2);
      c.fill();
    }
  }

  // blush
  c.fillStyle = 'rgba(240, 145, 130, 0.3)';
  c.beginPath();
  c.ellipse(-9.4, 5.6, 3.4, 2, 0, 0, Math.PI * 2);
  c.ellipse(9.4, 5.6, 3.4, 2, 0, 0, Math.PI * 2);
  c.fill();

  // mouth
  c.strokeStyle = '#a4523f';
  c.lineWidth = 1.4;
  c.lineCap = 'round';
  if (pose === 'talk' || pose === 'cheer') {
    const open = 1.4 + Math.abs(Math.sin(t / 170)) * 1.5;
    c.fillStyle = '#a4523f';
    c.beginPath();
    c.ellipse(0, 8.2, 2.4, open, 0, 0, Math.PI * 2);
    c.fill();
  } else if (pose === 'rest' || pose === 'coffee') {
    c.beginPath();
    c.arc(0, 7, 2.6, Math.PI * 0.15, Math.PI * 0.85);
    c.stroke();
  } else {
    c.beginPath();
    c.moveTo(-2.8, 7.4);
    c.quadraticCurveTo(0, 9.6, 2.8, 7.4);
    c.stroke();
  }
}

function drawGlasses(c: Ctx, color: string, alpha = 1): void {
  c.save();
  c.globalAlpha = alpha;
  c.strokeStyle = color;
  c.lineWidth = 1.3;
  rr(c, -10.4, -3.6, 8.8, 7.4, 2.4);
  c.stroke();
  rr(c, 1.6, -3.6, 8.8, 7.4, 2.4);
  c.stroke();
  c.beginPath();
  c.moveTo(-1.6, -0.6);
  c.quadraticCurveTo(0, -1.8, 1.6, -0.6);
  c.stroke();
  c.fillStyle = 'rgba(200, 230, 255, 0.18)';
  rr(c, -10.4, -3.6, 8.8, 7.4, 2.4);
  c.fill();
  rr(c, 1.6, -3.6, 8.8, 7.4, 2.4);
  c.fill();
  c.restore();
}

function drawHead(c: Ctx, look: Look, def: AgentDef, t: number, pose: Pose, seated: boolean): void {
  const cy = seated ? -54 : -66;
  c.save();
  c.translate(0, cy);

  // ears
  c.fillStyle = SKIN_SHADE;
  c.beginPath();
  c.arc(-15, 1.5, 3.5, 0, Math.PI * 2);
  c.arc(15, 1.5, 3.5, 0, Math.PI * 2);
  c.fill();

  // face
  const g = c.createLinearGradient(-12, -14, 10, 16);
  g.addColorStop(0, '#fee9d5');
  g.addColorStop(1, SKIN);
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(0, 0, 15.3, 15.7, 0, 0, Math.PI * 2);
  c.fill();

  drawFace(c, look, t, pose);
  drawHair(c, look, def);

  if (def.id === 'hoshi') {
    drawGlasses(c, 'rgba(150, 120, 60, 0.85)', 0.9);
  } else if (def.id === 'claude') {
    drawGlasses(c, 'rgba(90, 62, 45, 0.8)', 0.8);
  }

  c.restore();
}

function drawNameTag(c: Ctx, def: AgentDef, y: number, working: boolean, review: boolean): void {
  c.font = FONT(800, 14);
  const nameW = c.measureText(def.name).width;
  c.font = FONT(600, 8.6);
  const roleW = c.measureText(def.role).width;
  const w = Math.max(nameW, roleW) + 22;
  const h = 31;
  const x = -w / 2;

  c.save();
  c.shadowColor = 'rgba(40, 50, 65, 0.18)';
  c.shadowBlur = 8;
  c.shadowOffsetY = 3;
  fillRR(c, x, y, w, h, 9, 'rgba(255, 253, 249, 0.97)');
  c.restore();
  c.strokeStyle = review ? 'rgba(232, 179, 74, 0.9)' : 'rgba(190, 180, 165, 0.45)';
  c.lineWidth = review ? 1.6 : 1;
  rr(c, x, y, w, h, 9);
  c.stroke();

  // status dot
  c.fillStyle = review ? '#e8b34a' : working ? '#2f5bd0' : '#b9c4d2';
  c.beginPath();
  c.arc(x + 8.5, y + 9.5, 2.4, 0, Math.PI * 2);
  c.fill();
  if (review) {
    c.strokeStyle = 'rgba(232, 179, 74, 0.4)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(x + 8.5, y + 9.5, 4.6, 0, Math.PI * 2);
    c.stroke();
  }

  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = FONT(800, 14);
  c.fillStyle = '#26303f';
  c.fillText(def.name, 0, y + 11);
  c.font = FONT(600, 8.6);
  c.fillStyle = '#8a96a6';
  c.fillText(def.role, 0, y + 23);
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
  // very long single tokens (Korean without spaces) — hard break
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
  c.font = FONT(600, 13.5);
  const maxW = 190;
  const lines = wrapText(c, bubble.text, maxW);
  const lineH = 17.5;
  const padX = 10;
  const padY = 8;
  let w = 0;
  for (const l of lines) w = Math.max(w, c.measureText(l).width);
  w = Math.min(maxW, w) + padX * 2;
  const h = lines.length * lineH + padY * 2 - 2;
  const x = -w / 2;
  const y = topY - h;

  const border =
    bubble.tone === 'assign' ? 'rgba(47, 91, 208, 0.5)' : bubble.tone === 'report' ? 'rgba(232, 179, 74, 0.75)' : 'rgba(160, 150, 135, 0.35)';

  c.shadowColor = 'rgba(40, 50, 65, 0.16)';
  c.shadowBlur = 10;
  c.shadowOffsetY = 3;
  fillRR(c, x, y, w, h, 10, 'rgba(255, 253, 248, 0.98)');
  c.shadowColor = 'transparent';

  // tail
  c.fillStyle = 'rgba(255, 253, 248, 0.98)';
  c.beginPath();
  c.moveTo(-5, y + h - 0.5);
  c.lineTo(0, y + h + 7);
  c.lineTo(5, y + h - 0.5);
  c.closePath();
  c.fill();
  c.strokeStyle = border;
  c.lineWidth = 1;
  rr(c, x, y, w, h, 10);
  c.stroke();

  c.fillStyle = '#2d3646';
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.font = FONT(600, 13.5);
  lines.forEach((l, i) => {
    c.fillText(l, x + padX, y + padY + lineH / 2 - 1 + i * lineH);
  });

  if (bubble.tone === 'assign') {
    c.fillStyle = '#2f5bd0';
    c.beginPath();
    c.arc(x + w - 6, y + 6, 2.2, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

function drawHandBadge(c: Ctx, y: number, pulse: number): void {
  const s = 1 + Math.sin(pulse) * 0.03;
  const w = 84;
  const h = 26;
  c.save();
  c.translate(0, y);
  c.scale(s, s);
  c.shadowColor = 'rgba(190, 130, 20, 0.4)';
  c.shadowBlur = 14;
  c.shadowOffsetY = 3;
  fillRR(c, -w / 2, -h, w, h, 13, '#f6c14f');
  c.shadowColor = 'transparent';
  fillRR(c, -w / 2 + 1.2, -h + 1.2, w - 2.4, h - 2.4, 12, '#ffd977');
  // hand icon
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
  const baseY = seated ? -84 : -108;
  c.fillStyle = 'rgba(110, 125, 150, 0.9)';
  c.textAlign = 'center';
  for (let i = 0; i < 3; i++) {
    const p = ((t / 1500 + i * 0.33) % 1);
    const alpha = Math.sin(p * Math.PI) * 0.85;
    const size = 8 + i * 3.4;
    c.globalAlpha = alpha;
    c.font = FONT(800, size);
    c.fillText('z', 16 + p * 10 + i * 2, baseY - p * 20 + i * 7);
  }
  c.globalAlpha = 1;
}

function drawHeldCup(c: Ctx, seated: boolean): void {
  const y = seated ? -38 : -46;
  fillRR(c, 13, y, 9, 9, 2, '#fffdf7');
  c.strokeStyle = '#c99a6b';
  c.lineWidth = 1.3;
  c.beginPath();
  c.arc(22.5, y + 4.5, 2.6, -Math.PI / 2, Math.PI / 2);
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.7)';
  c.lineWidth = 1.1;
  for (let i = 0; i < 2; i++) {
    const ph = Math.sin(canvasT + i) * 1.6;
    c.beginPath();
    c.moveTo(16 + i * 3 + ph, y - 2);
    c.bezierCurveTo(20 + ph, y - 6, 14, y - 8, 17 + ph, y - 12);
    c.stroke();
  }
}

function drawPaper(c: Ctx, seated: boolean): void {
  const y = seated ? -40 : -48;
  c.save();
  c.translate(13, y);
  c.rotate(0.12);
  fillRR(c, 0, 0, 20, 26, 2, '#fffdf7');
  c.strokeStyle = '#d8cbb6';
  c.lineWidth = 0.8;
  c.strokeRect(0.4, 0.4, 19.2, 25.2);
  c.fillStyle = 'rgba(120, 140, 170, 0.6)';
  for (let i = 0; i < 5; i++) c.fillRect(3, 4 + i * 4, 13 - (i % 2) * 4, 1.2);
  c.restore();
}

let canvasT = 0;

export function drawAgent(c: Ctx, a: AgentView, t: number, layer: 'all' | 'body' | 'overlay' = 'all'): void {
  canvasT = t;
  const look = LOOKS[a.def.id];
  const seated = a.seated;
  const bob =
    a.pose === 'walk'
      ? Math.abs(Math.sin(a.walkPhase)) * 1.6
      : a.pose === 'cheer'
        ? Math.abs(Math.sin(t / 220)) * 3.4
        : Math.sin(t / 1100 + a.def.home.x) * 0.7;

  if (layer === 'overlay') {
    drawOverlay(c, a, t);
    return;
  }

  c.save();
  c.scale(1.1, 1.1);

  // review glow
  if (a.showHand) {
    const g = c.createRadialGradient(0, -4, 2, 0, -4, 34);
    g.addColorStop(0, 'rgba(255, 210, 100, 0.32)');
    g.addColorStop(1, 'rgba(255, 210, 100, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, -4, 34, 0, Math.PI * 2);
    c.fill();
  }

  shadow(c, seated || a.pose === 'rest');

  c.save();
  c.translate(0, -bob);
  if (a.pose === 'bow') {
    c.translate(0, 2);
    c.rotate(0.08);
  }
  c.scale(a.facing, 1);

  // back arm
  drawArm(c, look, -1, armAngle(a.pose, -1, t, a.walkPhase), seated);
  drawLegs(c, a.pose, a.walkPhase, seated);
  drawTorso(c, look, a.def, seated);
  drawArm(c, look, 1, armAngle(a.pose, 1, t, a.walkPhase), seated);
  drawHead(c, look, a.def, t, a.pose === 'walk' ? 'talk' : a.pose, seated);

  if (a.pose === 'coffee') drawHeldCup(c, seated);
  if (a.pose === 'present') drawPaper(c, seated);

  c.restore();
  c.restore();
}

function drawOverlay(c: Ctx, a: AgentView, t: number): void {
  const seated = a.seated;
  const tagY = seated ? -100 : -114;
  c.save();
  c.scale(1.1, 1.1);
  if (a.showHand) {
    drawHandBadge(c, tagY - 8, a.handPulse);
    drawNameTag(c, a.def, tagY, false, true);
  } else {
    drawNameTag(c, a.def, tagY, false, false);
  }

  if (a.pose === 'rest') drawZzz(c, t, seated);
  if (a.pose === 'think') {
    c.fillStyle = 'rgba(110, 130, 160, 0.8)';
    for (let i = 0; i < 3; i++) {
      const p = ((t / 900 + i * 0.25) % 1);
      c.globalAlpha = Math.sin(p * Math.PI) * 0.8;
      c.beginPath();
      c.arc(20 + i * 5, tagY - 12 - p * 8, 1.8, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  if (a.bubble) {
    drawBubble(c, a.bubble, (a.showHand ? tagY - 46 : tagY - 6) - (a.bubbleLift ?? 0));
  }
  c.restore();
}

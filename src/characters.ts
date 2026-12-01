/* 할매복국 staff — 빛나님이 처음 보내 준 일러스트 시트를 인물별 투명 PNG 로 잘라
 * Canvas 에 그대로 얹는다(배경 제거 · 좌우 반전 · 걷기 바운스 · 쟁반 오버레이).
 *
 *   #1 피쿠리   — 왕 뽀글머리 · 무늬 두건 · 남색 「대장」 앞치마
 *   #2 클로드 — 키가 제일 큰 · 물결 머리 + 머리망 · 흰/초록 「좋은데이」 앞치마
 *   #3 제미나이 — 가장 통통하고 작은 · 적갈색 단발 + 꽃 손수건 · 파란 「대선」 앞치마
 *   #4 챗지피티 — 20대 직원 · 검정 두건 · 카키 앞치마 · 아이스 아메리카노
 */

import type { AgentDef, Pose } from './types';
import { drawServingTray } from './world';
import { sprite, spriteSize } from './sprites';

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

const FONT = (weight: number, size: number) =>
  `${weight} ${size}px Pretendard, 'Pretendard Variable', 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif`;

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

function shadow(c: Ctx, width: number, seated: boolean): void {
  const r = width * 0.52;
  const g = c.createRadialGradient(0, 1, 0, 0, 1, r);
  g.addColorStop(0, 'rgba(70, 44, 22, 0.32)');
  g.addColorStop(0.6, 'rgba(70, 44, 22, 0.13)');
  g.addColorStop(1, 'rgba(70, 44, 22, 0)');
  c.save();
  c.scale(1, seated ? 0.3 : 0.34);
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 1, r, 0, Math.PI * 2);
  c.fill();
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

function drawZzz(c: Ctx, t: number, baseY: number): void {
  c.fillStyle = 'rgba(110, 96, 130, 0.9)';
  c.textAlign = 'center';
  for (let i = 0; i < 3; i++) {
    const p = (t / 1500 + i * 0.33) % 1;
    c.globalAlpha = Math.sin(p * Math.PI) * 0.85;
    c.font = FONT(800, 8 + i * 3.2);
    c.fillText('z', 22 + p * 10 + i * 2, baseY - p * 20 + i * 7);
  }
  c.globalAlpha = 1;
}

/* ── accessories that sit with the illustrated body ── */

function drawPaper(c: Ctx, x: number, y: number): void {
  c.save();
  c.translate(x, y);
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

function drawHeldMug(c: Ctx, y: number): void {
  fillRR(c, 14, y, 10, 10, 2, '#fffdf7');
  c.strokeStyle = '#c99a6b';
  c.lineWidth = 1.3;
  c.beginPath();
  c.arc(24.5, y + 5, 2.8, -Math.PI / 2, Math.PI / 2);
  c.stroke();
}

/* ── main ── */

export function drawAgent(c: Ctx, a: AgentView, t: number, layer: 'all' | 'body' | 'overlay' = 'all'): void {
  if (layer === 'overlay') {
    drawOverlay(c, a, t);
    return;
  }
  const { w, h } = spriteSize(a.def.id);
  const art = sprite(a.def.id);
  const seated = a.seated;

  // 걷기 바운스 · 만세 · 숨쉬기
  const walking = a.pose === 'walk';
  const bob = walking
    ? Math.abs(Math.sin(a.walkPhase)) * 2.6
    : a.pose === 'cheer'
      ? Math.abs(Math.sin(t / 220)) * 4.2
      : Math.sin(t / 1200 + a.def.home.x) * 0.7;
  const sway = walking ? Math.sin(a.walkPhase * 0.5) * 0.022 : Math.sin(t / 1700 + a.def.home.y) * 0.006;

  shadow(c, w, seated);

  if (a.showHand) {
    const g = c.createRadialGradient(0, -h * 0.6, 4, 0, -h * 0.6, h * 0.62);
    g.addColorStop(0, 'rgba(255, 210, 100, 0.3)');
    g.addColorStop(1, 'rgba(255, 210, 100, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, -h * 0.6, h * 0.62, 0, Math.PI * 2);
    c.fill();
  }

  c.save();
  c.translate(0, -bob + (seated ? 5 : 0));
  c.rotate(sway + (a.pose === 'bow' ? 0.08 : 0));
  c.scale(a.facing, 1);
  if (seated) c.scale(1, 0.9);

  if (art) {
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    c.drawImage(art.img, -w / 2, -h, w, h);
  } else {
    // 그림이 도착하기 전 아주 잠깐 — 부드러운 실루엣만
    c.fillStyle = 'rgba(96, 74, 52, 0.18)';
    c.beginPath();
    c.ellipse(0, -h * 0.5, w * 0.34, h * 0.46, 0, 0, Math.PI * 2);
    c.fill();
  }

  if (a.carryTray) {
    // 두 손으로 든 1인 상차림 — 가슴 아래 높이에서 살짝 흔들린다
    const ty = -h * 0.42 + Math.sin(t / 420) * 0.7;
    c.save();
    c.translate(0, ty);
    c.rotate(-0.03);
    drawServingTray(c, 0, 0, 0.58, t, true);
    c.restore();
    c.fillStyle = SKIN;
    c.beginPath();
    c.arc(-w * 0.43, ty - 1, 4, 0, Math.PI * 2);
    c.arc(w * 0.43, ty - 1, 4, 0, Math.PI * 2);
    c.fill();
  } else if (a.pose === 'coffee' && a.def.id !== 'gpt') {
    drawHeldMug(c, -h * 0.44);
  }
  if (a.pose === 'present') drawPaper(c, w * 0.36, -h * 0.52);
  c.restore();
}

function drawOverlay(c: Ctx, a: AgentView, t: number): void {
  const { h } = spriteSize(a.def.id);
  const tagY = -h * (a.seated ? 0.9 : 1) - (a.seated ? 10 : 16);

  if (a.showHand) {
    drawHandBadge(c, tagY - 8, a.handPulse);
    drawNameTag(c, a.def, tagY, true);
  } else {
    drawNameTag(c, a.def, tagY, false);
  }

  if (a.pose === 'rest') drawZzz(c, t, tagY - 22);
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
}

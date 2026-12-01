/* 일러스트 스프라이트 로더 — 빛나님이 처음 보내 준 원본 캐릭터 시트에서
 * 배경을 지우고(투명 PNG) 인물별로 잘라 낸 파일을 Canvas 에 그대로 얹는다.
 *
 *   #1 피쿠리   — 왕 뽀글머리 · 무늬 두건 · 남색 「대장」 앞치마
 *   #2 클로드 — 키가 제일 큰 · 물결 머리 + 머리망 · 흰/초록 「좋은데이」 앞치마
 *   #3 제미나이 — 가장 통통하고 작은 · 적갈색 단발 + 꽃 손수건 · 파란 「대선」 앞치마
 *   #4 챗지피티 — 20대 직원 · 검정 두건 · 카키 앞치마 · 아이스 아메리카노
 *
 * 각 PNG 는 원본에서 인물의 비율(키 차이)을 유지한 채 같은 배율로 줄여 두었다.
 */

import hoshiUrl from './assets/chars/hoshi.png';
import claudeUrl from './assets/chars/claude.png';
import geminiUrl from './assets/chars/gemini.png';
import gptUrl from './assets/chars/gpt.png';
import type { AgentId } from './types';

export interface Sprite {
  img: HTMLImageElement;
  /** 이 인물의 키 ÷ 가장 큰 인물(클로드)의 키 */
  ratio: number;
  /** 너비 ÷ 높이 */
  aspect: number;
}

const SOURCES: Record<AgentId, { url: string; ratio: number }> = {
  hoshi: { url: hoshiUrl, ratio: 0.8424 },
  claude: { url: claudeUrl, ratio: 1.0 },
  gemini: { url: geminiUrl, ratio: 0.7597 },
  gpt: { url: gptUrl, ratio: 0.8463 },
};

/** 가장 큰 인물(클로드)의 화면 키 — world 단위(px) */
export const SPRITE_MAX_H = 152;

const cache = {} as Record<AgentId, Sprite>;

for (const id of Object.keys(SOURCES) as AgentId[]) {
  const img = new Image();
  img.src = SOURCES[id].url;
  img.decoding = 'async';
  cache[id] = { img, ratio: SOURCES[id].ratio, aspect: 1 };
}

/** 그림이 아직 도착하지 않았으면 null */
export function sprite(id: AgentId): Sprite | null {
  const s = cache[id];
  if (!s.img.complete || s.img.naturalWidth === 0) return null;
  s.aspect = s.img.naturalWidth / s.img.naturalHeight;
  return s;
}

/** 화면에 그릴 크기(world px) */
export function spriteSize(id: AgentId): { w: number; h: number } {
  const s = cache[id];
  const h = SPRITE_MAX_H * s.ratio;
  const aspect = s.img.naturalWidth ? s.img.naturalWidth / s.img.naturalHeight : 0.45;
  return { w: h * aspect, h };
}

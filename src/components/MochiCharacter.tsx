import React, { useId, useSyncExternalStore } from 'react';
import { useLumiOutfit, type LumiOutfit } from '../utils/lumiPlus';

/**
 * ============================================================================
 * 🍡 루미 '모찌' 캐릭터 (흰색 찹쌀떡 형태)
 * ============================================================================
 * - 몸 색: 기본 우유색(흰색) → 클릭할 때마다 파스텔 색으로 바뀜 (모든 루미가 같은 색을 공유)
 * - 표정: 기본·기쁨·윙크·진지·졸림·신남·놀람·하트·부끄·뿌듯 (10종)
 * - 눈동자는 마우스를 따라가고, 말할 때는 입이 오물오물 움직입니다.
 */

export type MochiFace =
  | 'normal'
  | 'happy'
  | 'wink'
  | 'serious'
  | 'sleepy'
  | 'excited'
  | 'surprised'
  | 'love'
  | 'shy'
  | 'proud'
  | 'shush'
  | 'dizzy';

export interface MochiTint {
  id: string;
  label: string;
  /** 몸 밝은 쪽 / 어두운 쪽 */
  light: string;
  dark: string;
  /** 볼터치 / 바닥 그림자·후광 */
  blush: string;
  glow: string;
}

export const MOCHI_TINTS: MochiTint[] = [
  { id: 'milk', label: '우유', light: '#FFFFFF', dark: '#EEF0F6', blush: '#FFB3C7', glow: '#C7D2FE' },
  { id: 'strawberry', label: '딸기', light: '#FFF5F8', dark: '#FFD6E2', blush: '#FF8FB0', glow: '#FBCFE8' },
  { id: 'peach', label: '복숭아', light: '#FFF8F1', dark: '#FFDCC4', blush: '#FF9E80', glow: '#FED7AA' },
  { id: 'lemon', label: '레몬', light: '#FFFEF2', dark: '#FFF1A8', blush: '#FFB38A', glow: '#FEF08A' },
  { id: 'matcha', label: '말차', light: '#F7FFF6', dark: '#CFF2D2', blush: '#FFAFBF', glow: '#BBF7D0' },
  { id: 'soda', label: '소다', light: '#F4FCFF', dark: '#C9ECFB', blush: '#FFAFC8', glow: '#BAE6FD' },
  { id: 'lavender', label: '라벤더', light: '#FAF7FF', dark: '#E2D6FF', blush: '#FFA8CF', glow: '#DDD6FE' },
];

// ── 색상 상태 공유 (localStorage 보관 + 모든 루미 동기화) ──
const TINT_KEY = 'lumi_mochi_tint';
const listeners = new Set<() => void>();
let tintIndex = (() => {
  try {
    const i = MOCHI_TINTS.findIndex((t) => t.id === localStorage.getItem(TINT_KEY));
    return i >= 0 ? i : 0;
  } catch {
    return 0;
  }
})();

export function setMochiTint(index: number) {
  tintIndex = ((index % MOCHI_TINTS.length) + MOCHI_TINTS.length) % MOCHI_TINTS.length;
  try {
    localStorage.setItem(TINT_KEY, MOCHI_TINTS[tintIndex].id);
  } catch {}
  listeners.forEach((l) => l());
}
export const cycleMochiTint = () => setMochiTint(tintIndex + 1);
export function useMochiTint(): [MochiTint, number] {
  const i = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => tintIndex,
    () => 0
  );
  return [MOCHI_TINTS[i], i];
}

const INK = '#3B2F3A';

interface MochiBodyProps {
  face: MochiFace;
  tint: MochiTint;
  /** 눈동자 이동량 (viewBox 단위, ±5 정도) */
  eye?: { x: number; y: number };
  blinking?: boolean;
  speaking?: boolean;
  squish?: boolean;
  glow?: 'low' | 'med' | 'high';
  /** 계절·행사 옷차림 */
  outfit?: LumiOutfit;
  className?: string;
}

/** 표정별 눈 */
const Eyes: React.FC<{ face: MochiFace; blinking?: boolean; blush: string }> = ({ face, blinking, blush }) => {
  const L = 38;
  const R = 62;
  const Y = 55;
  const stroke = { stroke: INK, strokeWidth: 3.2, strokeLinecap: 'round' as const, fill: 'none' };

  const dotEye = (cx: number, big = false) => (
    <g key={cx}>
      <ellipse cx={cx} cy={Y} rx={big ? 4.4 : 3.5} ry={big ? 5.6 : 4.6} fill={INK} />
      <circle cx={cx + 1.2} cy={Y - 1.8} r={big ? 1.6 : 1.25} fill="#fff" />
      <circle cx={cx - 1.1} cy={Y + 1.9} r={0.6} fill="#fff" opacity={0.8} />
    </g>
  );
  const closedSmile = (cx: number) => <path key={cx} d={`M${cx - 5} ${Y + 1.5} Q${cx} ${Y - 5} ${cx + 5} ${Y + 1.5}`} {...stroke} />;
  const closedDown = (cx: number) => <path key={cx} d={`M${cx - 5} ${Y} Q${cx} ${Y + 3.6} ${cx + 5} ${Y}`} {...stroke} />;

  if (blinking && (face === 'normal' || face === 'surprised' || face === 'serious')) {
    return <>{[L, R].map(closedDown)}</>;
  }

  switch (face) {
    case 'happy':
    case 'proud':
      return <>{[L, R].map(closedSmile)}</>;
    case 'wink':
      return (
        <>
          {dotEye(L)}
          <path d={`M${R - 5} ${Y - 3} L${R + 3} ${Y} L${R - 5} ${Y + 3}`} {...stroke} />
        </>
      );
    case 'serious':
      return (
        <>
          <ellipse cx={L} cy={Y + 1} rx={4.2} ry={3.4} fill={INK} />
          <ellipse cx={R} cy={Y + 1} rx={4.2} ry={3.4} fill={INK} />
          <path d={`M${L - 6} ${Y - 7} L${L + 4} ${Y - 4.5}`} {...stroke} strokeWidth={2.6} />
          <path d={`M${R + 6} ${Y - 7} L${R - 4} ${Y - 4.5}`} {...stroke} strokeWidth={2.6} />
        </>
      );
    case 'sleepy':
      return <>{[L, R].map(closedDown)}</>;
    case 'shush':
      // 🤫 조용히: 한쪽 눈 찡긋 + 반대쪽 눈썹 살짝
      return (
        <>
          {closedDown(L)}
          {dotEye(R)}
          <path d={`M${R - 5} ${Y - 9} Q${R} ${Y - 11} ${R + 5} ${Y - 9}`} {...stroke} strokeWidth={2.4} />
        </>
      );
    case 'dizzy':
      // 🌀 어지러워: 소용돌이 눈
      return (
        <>
          {[L, R].map((cx) => (
            <path key={cx} d={`M${cx} ${Y} m-1 0 a1 1 0 1 1 2 0 a2.5 2.5 0 1 1 -5 0 a4 4 0 1 1 8 0`} {...stroke} strokeWidth={2.2} />
          ))}
        </>
      );
    case 'excited':
      return (
        <>
          {[L, R].map((cx) => (
            <path
              key={cx}
              d={`M${cx} ${Y - 7} Q${cx + 1.2} ${Y - 1.2} ${cx + 7} ${Y} Q${cx + 1.2} ${Y + 1.2} ${cx} ${Y + 7} Q${cx - 1.2} ${Y + 1.2} ${cx - 7} ${Y} Q${cx - 1.2} ${Y - 1.2} ${cx} ${Y - 7} Z`}
              fill="#FFC53D"
              stroke={INK}
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
          ))}
        </>
      );
    case 'surprised':
      return (
        <>
          {[L, R].map((cx) => (
            <g key={cx}>
              <circle cx={cx} cy={Y} r={5.6} fill="#fff" stroke={INK} strokeWidth={2.6} />
              <circle cx={cx} cy={Y} r={2.4} fill={INK} />
            </g>
          ))}
        </>
      );
    case 'love':
      return (
        <>
          {[L, R].map((cx) => (
            <path
              key={cx}
              d={`M${cx} ${Y + 5.5} C${cx - 9} ${Y - 1} ${cx - 4.5} ${Y - 8} ${cx} ${Y - 3.2} C${cx + 4.5} ${Y - 8} ${cx + 9} ${Y - 1} ${cx} ${Y + 5.5} Z`}
              fill="#FF5C8A"
            />
          ))}
        </>
      );
    case 'shy':
      return (
        <>
          <path d={`M${L - 5} ${Y - 3.5} L${L + 3} ${Y} L${L - 5} ${Y + 3.5}`} {...stroke} />
          <path d={`M${R + 5} ${Y - 3.5} L${R - 3} ${Y} L${R + 5} ${Y + 3.5}`} {...stroke} />
          {/* 부끄러움 빗금 */}
          {[22, 26, 30, 70, 74, 78].map((x) => (
            <path key={x} d={`M${x} ${Y + 6} l-2 4`} stroke={blush} strokeWidth={1.6} strokeLinecap="round" />
          ))}
        </>
      );
    default:
      return <>{[L, R].map((cx) => dotEye(cx))}</>;
  }
};

/** 표정별 입 */
const Mouth: React.FC<{ face: MochiFace; speaking?: boolean }> = ({ face, speaking }) => {
  const Y = 61;
  const s = { stroke: INK, strokeWidth: 2.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  if (speaking) {
    return (
      <g className="lumi-mochi-talk" style={{ transformOrigin: `50px ${Y + 2}px` }}>
        <ellipse cx={50} cy={Y + 2} rx={4.2} ry={3.6} fill="#7A2E43" />
        <ellipse cx={50} cy={Y + 3.6} rx={2.6} ry={1.4} fill="#FF8FA8" />
      </g>
    );
  }
  switch (face) {
    case 'happy':
    case 'excited':
    case 'love':
      return (
        <g>
          <path d={`M43 ${Y - 1} Q50 ${Y - 1} 57 ${Y - 1} Q56 ${Y + 8} 50 ${Y + 8} Q44 ${Y + 8} 43 ${Y - 1} Z`} fill="#7A2E43" />
          <path d={`M46 ${Y + 5.5} Q50 ${Y + 2.8} 54 ${Y + 5.5} Q52 ${Y + 7.6} 50 ${Y + 7.6} Q48 ${Y + 7.6} 46 ${Y + 5.5} Z`} fill="#FF8FA8" />
        </g>
      );
    case 'surprised':
      return <ellipse cx={50} cy={Y + 2} rx={3.2} ry={4} fill="#7A2E43" />;
    case 'serious':
      return <path d={`M45 ${Y + 1} L55 ${Y + 1}`} {...s} />;
    case 'sleepy':
      return <ellipse cx={50} cy={Y + 1.5} rx={2.2} ry={2.6} fill="none" stroke={INK} strokeWidth={2.2} />;
    case 'shush':
      return <ellipse cx={50} cy={Y + 1.5} rx={2.4} ry={2} fill="#7A2E43" />;
    case 'dizzy':
      return <path d={`M44 ${Y + 2} q1.5 -2.5 3 0 t3 0 t3 0 t3 0`} {...s} strokeWidth={2.2} />;
    case 'shy':
      return <path d={`M44 ${Y + 1} q2 -2.4 4 0 t4 0 t4 0`} {...s} strokeWidth={2.2} />;
    case 'proud':
    case 'wink':
      return <path d={`M43.5 ${Y - 0.5} Q46.75 ${Y + 4} 50 ${Y} Q53.25 ${Y + 4} 56.5 ${Y - 0.5}`} {...s} />;
    default:
      return <path d={`M46.4 ${Y} Q48.2 ${Y + 2.6} 50 ${Y} Q51.8 ${Y + 2.6} 53.6 ${Y}`} {...s} strokeWidth={2.2} />;
  }
};

/** 🧣 계절·행사 옷 (몸과 같은 100×100 좌표) — 첨부 시안의 봄·여름·가을·겨울 복장 */
const MINT = '#9ED9C3';
const MINT_D = '#6FBF9F';
/** 목을 두껍게 감싼 목도리 + 길게 늘어진 끝 + 술 (볼은 가리지 않아요) */
const Scarf: React.FC<{ c: string; d: string }> = ({ c, d }) => (
  <g>
    {/* 늘어진 끝 (몸 앞 왼쪽) */}
    <path d="M22 74 C20 82 18 90 17 97 L28 98 C29 90 31 82 33 76 Z" fill={c} stroke={d} strokeWidth="1" />
    <path d="M18.5 97.5 l-.6 4.5 M21.5 98 l-.3 4.5 M24.5 98 v4.5 M27.5 98 l.3 4.5" stroke={d} strokeWidth="1.8" strokeLinecap="round" />
    <path d="M19.5 86 h10 M18.8 91 h10" stroke={d} strokeWidth=".9" opacity=".5" />
    {/* 두꺼운 감은 부분 */}
    <path d="M10.5 66 C28 75 72 75 89.5 66 C91 70 91 75 90 79 C72 89 28 89 10 79 C9 75 9 70 10.5 66 Z" fill={c} stroke={d} strokeWidth="1.1" />
    <path d="M12 72 C30 80 70 80 88 72" fill="none" stroke={d} strokeWidth=".9" opacity=".45" />
    {[18, 26, 34, 42, 50, 58, 66, 74, 82].map((x) => (
      <path key={x} d={`M${x} ${x < 50 ? 69 + (50 - x) * -0.08 + 2 : 69 + (x - 50) * -0.08 + 2} v7`} stroke={d} strokeWidth=".8" opacity=".35" strokeLinecap="round" />
    ))}
    {/* 매듭 */}
    <ellipse cx="27" cy="77" rx="6" ry="5" fill={c} stroke={d} strokeWidth="1" />
  </g>
);
/** 폭신한 귀마개 (머리띠는 숨기고 양옆 귀마개만) */
const Earmuffs: React.FC = () => (
  <g>
    {[8.5, 91.5].map((x) => (
      <g key={x}>
        <circle cx={x} cy="52" r="9.5" fill="#fff" stroke="#dde3ec" strokeWidth="1.2" />
        {Array.from({ length: 12 }).map((_, i) => {
          const a = (i / 12) * Math.PI * 2;
          return <circle key={i} cx={x + Math.cos(a) * 8.6} cy={52 + Math.sin(a) * 8.6} r="2.4" fill="#fff" stroke="#e5e9f0" strokeWidth=".6" />;
        })}
        <circle cx={x} cy="52" r="5.4" fill={MINT} opacity=".5" />
        <circle cx={x - 2} cy="49.5" r="1.6" fill="#fff" opacity=".9" />
      </g>
    ))}
  </g>
);
/** 뾰족한 끝이 한쪽으로 늘어진 산타 모자 + 흰 테두리 + 큰 방울 */
const SantaHat: React.FC = () => (
  <g>
    <path d="M22 31 C23 14 38 4 56 4 C70 4 81 11 86 22 C87 25 85 27 82 26 C78 20 72 16 66 17 C72 21 77 27 79 32 Z" fill="#E0313F" stroke="#B9222F" strokeWidth="1" strokeLinejoin="round" />
    <path d="M36 12 C46 8 58 7 68 10" fill="none" stroke="#fff" strokeWidth="1.6" opacity=".25" strokeLinecap="round" />
    <rect x="17" y="27" width="66" height="11" rx="5.5" fill="#fff" stroke="#e2e8f0" strokeWidth="1" />
    {[22, 30, 38, 46, 54, 62, 70, 78].map((x) => (
      <circle key={x} cx={x} cy="32.5" r="2.2" fill="#f8fafc" opacity=".9" />
    ))}
    <circle cx="86" cy="28" r="7.5" fill="#fff" stroke="#e2e8f0" strokeWidth="1" />
    <circle cx="84" cy="26" r="2.2" fill="#f1f5f9" />
  </g>
);
/** 알아볼 수 있는 단풍잎 (다섯 갈래 + 잎맥 + 꼭지) */
const Maple: React.FC<{ x: number; y: number; r?: number; s?: number }> = ({ x, y, r = 0, s = 1 }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
    <path
      d="M0 -11 L2 -6.5 L4.6 -8.2 L4 -3.6 L9.4 -5.6 L7.6 -1.6 L10.8 0 L6 1.6 L7.6 5 L2.4 3.6 L1 7.4 L0 6 L-1 7.4 L-2.4 3.6 L-7.6 5 L-6 1.6 L-10.8 0 L-7.6 -1.6 L-9.4 -5.6 L-4 -3.6 L-4.6 -8.2 L-2 -6.5 Z"
      fill="#F07F2E"
      stroke="#C25E17"
      strokeWidth=".8"
      strokeLinejoin="round"
    />
    <path d="M0 6.5 V-8 M0 2 L7 -3.5 M0 2 L-7 -3.5 M0 3.5 L5 3.6 M0 3.5 L-5 3.6" stroke="#C25E17" strokeWidth=".7" strokeLinecap="round" opacity=".8" />
    <path d="M0 6.5 q.6 3 2.4 5" stroke="#8B4513" strokeWidth="1.3" fill="none" strokeLinecap="round" />
  </g>
);
const Blossom: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`}>
    <ellipse cx="-8" cy="4" rx="4.5" ry="2.2" fill="#8CCB7E" transform="rotate(-30 -8 4)" />
    <ellipse cx="8" cy="5" rx="4.5" ry="2.2" fill="#8CCB7E" transform="rotate(30 8 5)" />
    {[0, 72, 144, 216, 288].map((a) => (
      <ellipse key={a} cx="0" cy="-5" rx="3.6" ry="5" fill="#FFC1D6" stroke="#F49AB7" strokeWidth=".7" transform={`rotate(${a})`} />
    ))}
    <circle r="2.3" fill="#FFD54F" />
  </g>
);

const MochiOutfit: React.FC<{ outfit: LumiOutfit }> = ({ outfit }) => {
  switch (outfit) {
    case 'spring':
      // 🌸 봄: 몸에 입힌 민트 가디건 (앞여밈·단추 · 하얀 배와 볼은 보여요) + 벚꽃 머리핀
      return (
        <g data-lumi-outfit="spring">
          <path d="M10 64 C10 75 16 84 28 87.4 L39 88 L39.5 68 C31 67.5 19 66.5 10 64 Z" fill={MINT} stroke={MINT_D} strokeWidth="1" />
          <path d="M90 64 C90 75 84 84 72 87.4 L61 88 L60.5 68 C69 67.5 81 66.5 90 64 Z" fill={MINT} stroke={MINT_D} strokeWidth="1" />
          {/* 앞여밈 · 밑단 골 */}
          <path d="M39.5 68 L39 88 M60.5 68 L61 88" stroke={MINT_D} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M14 79 C20 84 30 86.5 39 87 M86 79 C80 84 70 86.5 61 87" stroke={MINT_D} strokeWidth="2.2" opacity=".55" fill="none" strokeLinecap="round" />
          <circle cx="36.6" cy="73" r="1.5" fill="#fff" stroke={MINT_D} strokeWidth=".6" />
          <circle cx="36.6" cy="80" r="1.5" fill="#fff" stroke={MINT_D} strokeWidth=".6" />
          {/* 짧은 소매 (팔은 작게) */}
          <path d="M10.2 63.5 C8 66 8 70 10.5 72 L14.5 70 L13.5 64.5 Z" fill={MINT} stroke={MINT_D} strokeWidth="1" />
          <path d="M89.8 63.5 C92 66 92 70 89.5 72 L85.5 70 L86.5 64.5 Z" fill={MINT} stroke={MINT_D} strokeWidth="1" />
          <Blossom x={67} y={25} />
        </g>
      );
    case 'summer':
      // 👒 여름: 챙 넓은 밀짚모자 + 머리 위 선글라스
      return (
        <g data-lumi-outfit="summer">
          <g transform="rotate(-9 52 24)">
            <ellipse cx="52" cy="26" rx="44" ry="10.5" fill="#E7BF73" stroke="#C49343" strokeWidth="1" />
            <ellipse cx="52" cy="25" rx="36" ry="7" fill="none" stroke="#C49343" strokeWidth=".7" opacity=".5" />
            <path d="M31 25 C31 7 73 7 73 25 Z" fill="#EFCB82" stroke="#C49343" strokeWidth="1" />
            <path d="M31.3 20 C42 23.5 62 23.5 72.7 20 L73 25 C62 28.6 42 28.6 31 25 Z" fill="#8EC3EC" />
            <path d="M31 22 l-7 -3 l1 6 z M31 23 l-6 6 l5 1 z" fill="#8EC3EC" stroke="#6AA7D6" strokeWidth=".6" />
          </g>
          <g transform="rotate(-7 52 33)">
            <rect x="34" y="28" width="15" height="9" rx="4.5" fill="#1f2328" />
            <rect x="55" y="28" width="15" height="9" rx="4.5" fill="#1f2328" />
            <path d="M49 31 h6 M34 31 l-6 -2 M70 31 l6 -2" stroke="#1f2328" strokeWidth="2" strokeLinecap="round" />
            <ellipse cx="39" cy="30.5" rx="3" ry="1.3" fill="#fff" opacity=".35" />
          </g>
        </g>
      );
    case 'autumn':
      // 🍁 가을: 두껍게 감은 주황 목도리 + 단풍잎
      return (
        <g data-lumi-outfit="autumn">
          <Scarf c="#F2893A" d="#C9621C" />
          <Maple x={64} y={22} r={16} s={1.15} />
        </g>
      );
    case 'winter':
      // 🧣 겨울: 두꺼운 민트 목도리 + 폭신한 귀마개
      return (
        <g data-lumi-outfit="winter">
          <Earmuffs />
          <Scarf c={MINT} d={MINT_D} />
        </g>
      );
    case 'christmas':
      // 🎅 크리스마스: 늘어진 산타 모자 + 귀마개 + 민트 목도리
      return (
        <g data-lumi-outfit="christmas">
          <Earmuffs />
          <Scarf c={MINT} d={MINT_D} />
          <SantaHat />
        </g>
      );
    case 'headband':
      return (
        <g data-lumi-outfit="headband">
          <path d="M14 34 C30 23 70 23 86 34 L85 41 C70 31 30 31 15 41 Z" fill="#fff" stroke="#E0313F" strokeWidth="1.2" />
          <circle cx="50" cy="31.5" r="4.6" fill="#E0313F" />
          <path d="M85 36 L97 31 L95 39 Z M85 39 L96 44 L91 47 Z" fill="#fff" stroke="#E0313F" strokeWidth="1.1" strokeLinejoin="round" />
        </g>
      );
    case 'pumpkin':
      return (
        <g data-lumi-outfit="pumpkin" transform="translate(50 11)">
          <ellipse cx="-6" cy="0" rx="8" ry="7.5" fill="#FF9A2E" />
          <ellipse cx="6" cy="0" rx="8" ry="7.5" fill="#FF9A2E" />
          <ellipse cx="0" cy="0" rx="7" ry="8" fill="#FFAD4D" stroke="#E07B16" strokeWidth="0.8" />
          <path d="M0 -8 q1 -5 4 -6" stroke="#4E7A2E" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </g>
      );
    default:
      return null;
  }
};

export const MochiBody: React.FC<MochiBodyProps> = ({ face, tint, eye = { x: 0, y: 0 }, blinking, speaking, squish, glow = 'med', outfit: outfitProp, className = '' }) => {
  // 옷을 따로 정하지 않으면 날짜(계절)에 맞춰 자동으로 입어요 — 대시보드·접기·위젯·보조화면 모두 같은 루미
  const autoWear = useLumiOutfit();
  const outfit = outfitProp ?? autoWear;
  const uid = useId().replace(/:/g, '');
  const glowOpacity = glow === 'low' ? 0.35 : glow === 'high' ? 0.9 : 0.6;
  const blushBig = face === 'shy' || face === 'love';
  // 눈이 아닌 표정(감은 눈 등)은 시선 이동을 줄여 자연스럽게
  const eyeMove = face === 'normal' || face === 'surprised' || face === 'wink' ? 1 : 0.4;

  return (
    <svg viewBox="0 0 100 100" className={`lumi-mochi ${squish ? 'is-squish' : ''} ${className}`} aria-hidden>
      <defs>
        <radialGradient id={`mb-${uid}`} cx="36%" cy="28%" r="82%">
          <stop offset="0%" stopColor="#fff" />
          <stop offset="45%" stopColor={tint.light} />
          <stop offset="82%" stopColor={tint.dark} />
          <stop offset="100%" stopColor={tint.dark} stopOpacity="0.95" />
        </radialGradient>
        <linearGradient id={`ms-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.55" stopColor="#8a7fa6" stopOpacity="0" />
          <stop offset="1" stopColor="#8a7fa6" stopOpacity="0.16" />
        </linearGradient>
        <radialGradient id={`mg-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={tint.glow} stopOpacity={glowOpacity} />
          <stop offset="100%" stopColor={tint.glow} stopOpacity={0} />
        </radialGradient>
      </defs>

      {/* 후광 + 바닥 그림자 */}
      <circle cx="50" cy="56" r="48" fill={`url(#mg-${uid})`} className="lumi-mochi-halo" />
      <ellipse cx="50" cy="95" rx="30" ry="3.8" fill="#1e1b4b" opacity="0.14" className="lumi-mochi-shadow" />

      <g className="lumi-mochi-body">
        {/* 작은 발 두 개 */}
        <ellipse cx="38" cy="88.5" rx="7" ry="4.6" fill={tint.light} stroke="rgba(120,110,140,0.24)" strokeWidth="1" />
        <ellipse cx="62" cy="88.5" rx="7" ry="4.6" fill={tint.light} stroke="rgba(120,110,140,0.24)" strokeWidth="1" />
        {/* 짧은 팔 (몸 옆에 작게) */}
        <ellipse cx="10.5" cy="69" rx="4.6" ry="6.2" fill={tint.light} stroke="rgba(120,110,140,0.24)" strokeWidth="1" transform="rotate(16 10.5 69)" className="lumi-mochi-hand-l" />
        <ellipse cx="89.5" cy="69" rx="4.6" ry="6.2" fill={tint.light} stroke="rgba(120,110,140,0.24)" strokeWidth="1" transform="rotate(-16 89.5 69)" className="lumi-mochi-hand-r" />
        {/* 낮고 통통한 동글 몸 (가로가 세로보다 조금 넓어요) */}
        <path
          d="M50 20 C76 20 91 37 90.5 58 C90 77 75 88 50 88 C25 88 10 77 9.5 58 C9 37 24 20 50 20 Z"
          fill={`url(#mb-${uid})`}
          stroke="rgba(120,110,140,0.22)"
          strokeWidth="1.2"
          style={{ transition: 'fill 0.5s ease' }}
        />
        {/* 아래쪽 부드러운 그늘 (볼륨감) */}
        <path d="M50 20 C76 20 91 37 90.5 58 C90 77 75 88 50 88 C25 88 10 77 9.5 58 C9 37 24 20 50 20 Z" fill={`url(#ms-${uid})`} />
        {/* 윤기 하이라이트 */}
        <ellipse cx="33" cy="33" rx="11" ry="6" fill="#fff" opacity="0.85" transform="rotate(-24 33 33)" />
        <circle cx="46" cy="26" r="1.8" fill="#fff" opacity="0.8" />

        {/* 볼터치 (어떤 옷을 입어도 보여요) */}
        <ellipse cx="28" cy="62" rx={blushBig ? 7 : 5.4} ry={blushBig ? 4 : 3.1} fill={tint.blush} opacity={blushBig ? 0.75 : 0.6} />
        <ellipse cx="72" cy="62" rx={blushBig ? 7 : 5.4} ry={blushBig ? 4 : 3.1} fill={tint.blush} opacity={blushBig ? 0.75 : 0.6} />

        {/* 얼굴 (눈은 시선 추적) */}
        <g style={{ transform: `translate(${eye.x * eyeMove}px, ${eye.y * eyeMove}px)`, transition: 'transform 90ms linear' }}>
          <Eyes face={face} blinking={blinking} blush={tint.blush} />
        </g>
        <g style={{ transform: `translate(${eye.x * 0.35}px, ${eye.y * 0.25}px)` }}>
          <Mouth face={face} speaking={speaking} />
        </g>

        {/* 🤫 조용히: 손가락을 입에 */}
        {face === 'shush' && (
          <g className="lumi-mochi-shush">
            <rect x="53.5" y="55" width="5.2" height="13" rx="2.6" fill={tint.light} stroke="rgba(120,110,140,0.45)" strokeWidth="1" />
            <ellipse cx="57" cy="72" rx="6" ry="4.6" fill={tint.light} stroke="rgba(120,110,140,0.35)" strokeWidth="1" />
          </g>
        )}

        <MochiOutfit outfit={outfit} />
      </g>
    </svg>
  );
};

export default MochiBody;

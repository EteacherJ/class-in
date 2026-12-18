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
  const L = 36;
  const R = 63;
  const Y = 51;
  const stroke = { stroke: INK, strokeWidth: 3.2, strokeLinecap: 'round' as const, fill: 'none' };

  const dotEye = (cx: number, big = false) => (
    <g key={cx}>
      <ellipse cx={cx} cy={Y} rx={big ? 5 : 4.1} ry={big ? 6.6 : 5.6} fill={INK} />
      <circle cx={cx + 1.6} cy={Y - 2.2} r={big ? 2 : 1.6} fill="#fff" />
      <circle cx={cx - 1.4} cy={Y + 2.2} r={0.8} fill="#fff" opacity={0.8} />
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
  const Y = 60;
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
      return <path d={`M45 ${Y} Q47.5 ${Y + 3.4} 50 ${Y} Q52.5 ${Y + 3.4} 55 ${Y}`} {...s} />;
  }
};

/** 🧣 계절·행사 옷 (몸과 같은 100×100 좌표) — 첨부 시안의 봄·여름·가을·겨울 복장 */
const MINT = '#9ED9C3';
const MINT_D = '#6FBF9F';
const Scarf: React.FC<{ c: string; d: string }> = ({ c, d }) => (
  <g>
    <path d="M13 60 C30 71 70 71 87 60 L88 69 C70 81 30 81 12 69 Z" fill={c} stroke={d} strokeWidth="1" />
    <path d="M20 66 l1 6 M30 70 l.5 6 M42 72 v6 M54 72 v6 M66 70 l-.5 6 M78 66 l-1 6" stroke={d} strokeWidth="1.1" strokeLinecap="round" opacity=".55" />
    <path d="M20 70 L16 92 L26 93 L29 73 Z" fill={c} stroke={d} strokeWidth="1" />
    <path d="M17 92 l-.5 4 M20 93 l-.3 4 M23 93 v4 M26 93 l.3 4" stroke={d} strokeWidth="1.6" strokeLinecap="round" />
  </g>
);
const Earmuffs: React.FC = () => (
  <g>
    <path d="M16 44 C16 4 84 4 84 44" fill="none" stroke={MINT_D} strokeWidth="3.2" strokeLinecap="round" />
    <circle cx="14.5" cy="47" r="8" fill="#fff" stroke="#d8dee8" strokeWidth="1.4" />
    <circle cx="14.5" cy="47" r="4.6" fill={MINT} opacity=".55" />
    <circle cx="85.5" cy="47" r="8" fill="#fff" stroke="#d8dee8" strokeWidth="1.4" />
    <circle cx="85.5" cy="47" r="4.6" fill={MINT} opacity=".55" />
  </g>
);
const SantaHat: React.FC = () => (
  <g>
    <path d="M27 24 C32 4 60 -3 76 8 C82 12 84 19 82 24 Z" fill="#E0313F" />
    <path d="M70 6 C80 8 88 16 86 28" fill="none" stroke="#E0313F" strokeWidth="7" strokeLinecap="round" />
    <circle cx="86" cy="30" r="6" fill="#fff" stroke="rgba(120,110,140,0.25)" />
    <rect x="22" y="19" width="62" height="10" rx="5" fill="#fff" stroke="rgba(120,110,140,0.25)" />
  </g>
);
const Maple: React.FC<{ x: number; y: number; r?: number; s?: number }> = ({ x, y, r = 0, s = 1 }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
    <path d="M0 -9 L2.2 -3.5 L7 -6 L5 -0.8 L9 1 L4 2.6 L5 6 L1 4 L0 9 L-1 4 L-5 6 L-4 2.6 L-9 1 L-5 -0.8 L-7 -6 L-2.2 -3.5 Z" fill="#F0883A" stroke="#C9621C" strokeWidth=".8" strokeLinejoin="round" />
    <path d="M0 2 v9" stroke="#C9621C" strokeWidth="1.2" strokeLinecap="round" />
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
      // 🌸 봄: 민트 가디건 + 벚꽃 머리핀
      return (
        <g data-lumi-outfit="spring">
          <path d="M14 55 C13 66 16 78 25 84 L37 85 L39 58 C33 53 21 52 14 55 Z" fill={MINT} stroke={MINT_D} strokeWidth="1" />
          <path d="M86 55 C87 66 84 78 75 84 L63 85 L61 58 C67 53 79 52 86 55 Z" fill={MINT} stroke={MINT_D} strokeWidth="1" />
          <path d="M25 83 L37 84 M63 84 L75 83" stroke={MINT_D} strokeWidth="2" strokeLinecap="round" />
          <circle cx="36.5" cy="66" r="1.4" fill="#fff" stroke={MINT_D} strokeWidth=".5" />
          <circle cx="36.5" cy="74" r="1.4" fill="#fff" stroke={MINT_D} strokeWidth=".5" />
          <ellipse cx="13" cy="65" rx="6" ry="8" fill={MINT} stroke={MINT_D} strokeWidth="1" transform="rotate(18 13 65)" />
          <ellipse cx="87" cy="65" rx="6" ry="8" fill={MINT} stroke={MINT_D} strokeWidth="1" transform="rotate(-18 87 65)" />
          <Blossom x={68} y={17} />
        </g>
      );
    case 'summer':
      // 👒 여름: 밀짚모자 + 머리 위 선글라스
      return (
        <g data-lumi-outfit="summer">
          <g transform="rotate(-8 52 20)">
            <ellipse cx="52" cy="22" rx="36" ry="8.5" fill="#E9C27A" stroke="#C99A48" strokeWidth="1" />
            <path d="M32 21 C33 4 71 4 72 21 Z" fill="#F0CF8A" stroke="#C99A48" strokeWidth="1" />
            <path d="M32.5 17 C42 20 62 20 71.5 17 L72 21 C62 24.5 42 24.5 32 21 Z" fill="#7DB7E8" />
            <path d="M33 20 l-6 4 l4 1 z" fill="#7DB7E8" />
          </g>
          <g transform="rotate(-6 52 30)">
            <rect x="35" y="25" width="14" height="9" rx="4.5" fill="#1f2328" />
            <rect x="55" y="25" width="14" height="9" rx="4.5" fill="#1f2328" />
            <path d="M49 28 h6" stroke="#1f2328" strokeWidth="2" />
            <ellipse cx="40" cy="27.5" rx="3" ry="1.3" fill="#fff" opacity=".35" />
          </g>
        </g>
      );
    case 'autumn':
      // 🍁 가을: 주황 목도리 + 단풍잎
      return (
        <g data-lumi-outfit="autumn">
          <Scarf c="#F2893A" d="#C9621C" />
          <Maple x={62} y={14} r={18} />
        </g>
      );
    case 'winter':
      // 🧣 겨울: 민트 목도리 + 귀마개
      return (
        <g data-lumi-outfit="winter">
          <Earmuffs />
          <Scarf c={MINT} d={MINT_D} />
        </g>
      );
    case 'christmas':
      // 🎅 크리스마스: 산타 모자 + 귀마개 + 민트 목도리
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
        <radialGradient id={`mb-${uid}`} cx="38%" cy="30%" r="78%">
          <stop offset="0%" stopColor={tint.light} />
          <stop offset="62%" stopColor={tint.light} />
          <stop offset="100%" stopColor={tint.dark} />
        </radialGradient>
        <radialGradient id={`mg-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={tint.glow} stopOpacity={glowOpacity} />
          <stop offset="100%" stopColor={tint.glow} stopOpacity={0} />
        </radialGradient>
      </defs>

      {/* 후광 + 바닥 그림자 */}
      <circle cx="50" cy="56" r="48" fill={`url(#mg-${uid})`} className="lumi-mochi-halo" />
      <ellipse cx="50" cy="94" rx="27" ry="3.8" fill="#1e1b4b" opacity="0.14" className="lumi-mochi-shadow" />

      <g className="lumi-mochi-body">
        {/* 작은 발 두 개 (몸 뒤에서 살짝) */}
        <ellipse cx="38" cy="87" rx="7.5" ry="5" fill={tint.light} stroke="rgba(120,110,140,0.24)" strokeWidth="1" />
        <ellipse cx="62" cy="87" rx="7.5" ry="5" fill={tint.light} stroke="rgba(120,110,140,0.24)" strokeWidth="1" />
        {/* 동글동글 달걀 몸 (위는 둥글고 아래가 살짝 넓어요) */}
        <path
          d="M50 12 C72 12 86 30 87 53 C88 73 79 86 50 86 C21 86 12 73 13 53 C14 30 28 12 50 12 Z"
          fill={`url(#mb-${uid})`}
          stroke="rgba(120,110,140,0.22)"
          strokeWidth="1.2"
          style={{ transition: 'fill 0.5s ease' }}
        />
        {/* 윤기 하이라이트 */}
        <ellipse cx="35" cy="27" rx="10" ry="5.5" fill="#fff" opacity="0.9" transform="rotate(-28 35 27)" />
        <circle cx="47" cy="20" r="2" fill="#fff" opacity="0.85" />

        {/* 볼터치 */}
        <ellipse cx="27" cy="60" rx={blushBig ? 7.5 : 5.8} ry={blushBig ? 4.4 : 3.4} fill={tint.blush} opacity={blushBig ? 0.75 : 0.55} />
        <ellipse cx="73" cy="60" rx={blushBig ? 7.5 : 5.8} ry={blushBig ? 4.4 : 3.4} fill={tint.blush} opacity={blushBig ? 0.75 : 0.55} />

        {/* 얼굴 (눈은 시선 추적) */}
        <g style={{ transform: `translate(${eye.x * eyeMove}px, ${eye.y * eyeMove}px)`, transition: 'transform 90ms linear' }}>
          <Eyes face={face} blinking={blinking} blush={tint.blush} />
        </g>
        <g style={{ transform: `translate(${eye.x * 0.35}px, ${eye.y * 0.25}px)` }}>
          <Mouth face={face} speaking={speaking} />
        </g>

        {/* 짧고 동그란 팔 */}
        <ellipse cx="13.5" cy="64" rx="4.8" ry="7" fill={tint.light} stroke="rgba(120,110,140,0.24)" strokeWidth="1" transform="rotate(18 13.5 64)" className="lumi-mochi-hand-l" />
        <ellipse cx="86.5" cy="64" rx="4.8" ry="7" fill={tint.light} stroke="rgba(120,110,140,0.24)" strokeWidth="1" transform="rotate(-18 86.5 64)" className="lumi-mochi-hand-r" />

        {/* 🤫 조용히: 손가락을 입에 */}
        {face === 'shush' && (
          <g className="lumi-mochi-shush">
            <rect x="53.5" y="53" width="5.6" height="14" rx="2.8" fill={tint.light} stroke="rgba(120,110,140,0.45)" strokeWidth="1" />
            <ellipse cx="57" cy="71" rx="6.4" ry="5" fill={tint.light} stroke="rgba(120,110,140,0.35)" strokeWidth="1" />
          </g>
        )}

        <MochiOutfit outfit={outfit} />
      </g>
    </svg>
  );
};

export default MochiBody;

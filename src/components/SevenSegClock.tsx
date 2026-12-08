/**
 * 🕗 7-세그먼트 디지털 시계 (v1.1.69)
 *  숫자 칸(획 7개)이 있고, 필요한 획에만 불이 들어오는 LED 탁상시계 모양.
 *  꺼진 획도 희미하게 보여서 '숫자 칸'이 늘 보여요.
 */
import React from 'react';

const T = 14; // 획 두께 (굵게 — LED 탁상시계처럼)
const H = (x1: number, x2: number, yc: number) =>
  `${x1},${yc} ${x1 + T / 2},${yc - T / 2} ${x2 - T / 2},${yc - T / 2} ${x2},${yc} ${x2 - T / 2},${yc + T / 2} ${x1 + T / 2},${yc + T / 2}`;
const V = (xc: number, y1: number, y2: number) =>
  `${xc},${y1} ${xc + T / 2},${y1 + T / 2} ${xc + T / 2},${y2 - T / 2} ${xc},${y2} ${xc - T / 2},${y2 - T / 2} ${xc - T / 2},${y1 + T / 2}`;

// 숫자 한 칸: 가로 64 × 세로 108
const SEG: Record<string, string> = {
  a: H(10, 54, 8),
  b: V(56, 10, 52),
  c: V(56, 56, 98),
  d: H(10, 54, 100),
  e: V(8, 56, 98),
  f: V(8, 10, 52),
  g: H(10, 54, 54),
};
const DIGIT: Record<string, string> = {
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abged',
  '3': 'abgcd',
  '4': 'fgbc',
  '5': 'afgcd',
  '6': 'afgedc',
  '7': 'abc',
  '8': 'abcdefg',
  '9': 'abcdfg',
};

const Digit: React.FC<{ ch: string; x: number }> = ({ ch, x }) => {
  const on = DIGIT[ch] || '';
  return (
    <g transform={`translate(${x} 0)`}>
      {Object.entries(SEG).map(([k, pts]) => (
        <polygon key={k} points={pts} className={on.includes(k) ? 'seg-on' : 'seg-off'} />
      ))}
    </g>
  );
};

export const SevenSegClock: React.FC<{ hours: string; minutes: string; seconds?: string; className?: string }> = ({ hours, minutes, seconds, className = '' }) => {
  const hh = String(hours).padStart(2, '0').slice(-2);
  const mm = String(minutes).padStart(2, '0').slice(-2);
  const ss = seconds != null ? String(seconds).padStart(2, '0').slice(-2) : '';
  const blink = ss ? Number(ss) % 2 === 0 : true;
  // 배치: [H][H] : [M][M]   (초는 오른쪽에 작게)
  const W = 64, G = 12, COLON = 30;
  const xs = [0, W + G, 2 * (W + G) + COLON, 3 * (W + G) + COLON];
  const mainW = xs[3] + W;
  const secScale = 0.46;
  const secX = mainW + 14;
  const totalW = ss ? secX + (2 * W + G) * secScale : mainW;
  return (
    <svg
      className={`seg-clock ${className}`}
      viewBox={`-4 -4 ${totalW + 8} 116`}
      role="img"
      aria-label={`${hh}시 ${mm}분${ss ? ` ${ss}초` : ''}`}
      data-seg-clock
    >
      <Digit ch={hh[0]} x={xs[0]} />
      <Digit ch={hh[1]} x={xs[1]} />
      <g className={blink ? 'seg-on' : 'seg-off'}>
        <rect x={2 * (W + G) + COLON / 2 - 6} y={30} width={13} height={13} rx={1.5} />
        <rect x={2 * (W + G) + COLON / 2 - 6} y={66} width={13} height={13} rx={1.5} />
      </g>
      <Digit ch={mm[0]} x={xs[2]} />
      <Digit ch={mm[1]} x={xs[3]} />
      {ss && (
        <g transform={`translate(${secX} ${108 * (1 - secScale)}) scale(${secScale})`} className="seg-sec">
          <Digit ch={ss[0]} x={0} />
          <Digit ch={ss[1]} x={W + G} />
        </g>
      )}
    </svg>
  );
};

export default SevenSegClock;

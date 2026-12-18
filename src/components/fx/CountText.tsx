import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { fxReduced } from '../../utils/fx';

/**
 * 🔢 숫자가 바뀌면 카운트업. 기능·데이터는 그대로, 보이는 글자만 잠깐 세어 올라가요.
 *  - text: 글자 속 숫자만 움직이고 나머지(D-, /, 명)는 그대로
 *  - value + format: 한 개의 값을 세고 모양은 format 으로 (예: 타이머 초 → 05:00)
 *  - 1씩 바뀌면(타이머 1초, 1명) 짧게 "톡" 효과만, 크게 바뀌면 0.45초 동안 세기
 *  - React 다시 그리기 없이 textContent 만 바꿔서 가벼워요. 읽기 프로그램에는 최종 값만.
 */
const SPLIT = /(\d+)/;

type Props = {
  text?: string | number;
  value?: number;
  format?: (n: number) => string;
  className?: string;
  duration?: number;
  /** 처음 나타날 때 0부터 세기 (기본 켬) */
  fromZero?: boolean;
};

export const CountText: React.FC<Props> = ({ text, value, format, className, duration = 450, fromZero = true }) => {
  const numeric = typeof value === 'number' && Number.isFinite(value);
  const fmt = format || ((n: number) => String(n));
  const str = numeric ? fmt(value as number) : String(text ?? '');
  const ref = useRef<HTMLSpanElement>(null);
  const prevStr = useRef<string | null>(null);
  const prevVal = useRef<number | null>(null);
  const raf = useRef(0);
  const fmtRef = useRef(fmt);
  fmtRef.current = fmt;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const beforeStr = prevStr.current;
    const beforeVal = prevVal.current;
    prevStr.current = str;
    prevVal.current = numeric ? (value as number) : null;
    cancelAnimationFrame(raf.current);

    const tick = () => {
      el.textContent = str;
      el.classList.remove('fx-tick');
      void el.offsetWidth; // 같은 효과 다시 시작
      el.classList.add('fx-tick');
    };
    const run = (paint: (e: number) => string) => {
      el.textContent = paint(0);
      const t0 = performance.now();
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / duration);
        const e = 1 - Math.pow(1 - k, 3);
        if (k < 1) {
          el.textContent = paint(e);
          raf.current = requestAnimationFrame(step);
        } else el.textContent = str;
      };
      raf.current = requestAnimationFrame(step);
    };

    if (beforeStr === str || fxReduced()) {
      el.textContent = str;
      return;
    }

    if (numeric) {
      const to = value as number;
      const from = beforeVal ?? (fromZero ? 0 : to);
      const d = Math.abs(to - from);
      if (d === 0) return void (el.textContent = str);
      if (d === 1 || d > 100000) return beforeVal === null ? void (el.textContent = str) : tick();
      return run((e) => fmtRef.current(Math.round(from + (to - from) * e)));
    }

    const parts = str.split(SPLIT);
    const old = (beforeStr ?? (fromZero ? str.replace(/\d+/g, '0') : str)).split(SPLIT);
    if (old.length !== parts.length) return void (el.textContent = str);
    const from = parts.map((_, i) => (i % 2 ? Number(old[i]) || 0 : 0));
    const to = parts.map((p, i) => (i % 2 ? Number(p) : 0));
    const d = Math.max(0, ...to.map((v, i) => (i % 2 ? Math.abs(v - from[i]) : 0)));
    if (d === 0) return void (el.textContent = str);
    if (d === 1 || d > 100000) return beforeStr === null ? void (el.textContent = str) : tick();
    const pad = parts.map((p, i) => (i % 2 && p.length > 1 && p.startsWith('0') ? p.length : 0));
    run((e) =>
      parts
        .map((p, i) => {
          if (!(i % 2)) return p;
          const v = Math.round(from[i] + (to[i] - from[i]) * e);
          return pad[i] ? String(v).padStart(pad[i], '0') : String(v);
        })
        .join('')
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [str]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  return <span ref={ref} className={`fx-count ${className || ''}`} aria-label={str} />;
};

export default CountText;

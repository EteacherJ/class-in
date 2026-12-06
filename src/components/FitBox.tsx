/**
 * 🔠 FitBox: 정해진 칸 크기 안에서 글자를 '들어가는 만큼 가장 크게' 맞춰요 (TV · 전자칠판용)
 *  - 칸 크기는 바깥 레이아웃이 정하고, 안쪽 글자가 많아져도 칸이 커지지 않아요
 *    → 한 칸(전달사항 등)의 글이 길어져도 다른 칸 글자가 작아지지 않아요
 *  - 안쪽 글자 크기는 em 으로 적어 두면 이 칸의 글자 크기에 맞춰 함께 커지고 작아져요
 */
import React, { useLayoutEffect, useRef } from 'react';

interface Props {
  /** 가장 작은 · 가장 큰 기준 글자 크기(px) */
  min?: number;
  max?: number;
  className?: string;
  children: React.ReactNode;
  'data-testid'?: string;
}

export const FitBox: React.FC<Props> = ({ min = 12, max = 40, className = '', children, ...rest }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const inner = innerRef.current;
    if (!box || !inner) return;
    let raf = 0;
    let last = '';
    const fit = () => {
      const bw = box.clientWidth;
      const bh = box.clientHeight;
      if (bw < 20 || bh < 10) return;
      const sig = `${bw}x${bh}|${inner.textContent?.length || 0}|${inner.childElementCount}|${min}|${max}`;
      const fits = (px: number) => {
        inner.style.fontSize = `${px}px`;
        return inner.scrollHeight <= bh + 0.5 && inner.scrollWidth <= bw + 0.5;
      };
      let lo = min;
      let hi = max;
      if (fits(hi)) lo = hi;
      else {
        for (let i = 0; i < 9 && hi - lo > 0.5; i++) {
          const mid = (lo + hi) / 2;
          if (fits(mid)) lo = mid;
          else hi = mid;
        }
      }
      inner.style.fontSize = `${Math.floor(lo * 2) / 2}px`;
      box.classList.toggle('is-overflow', !fits(Math.floor(lo * 2) / 2));
      last = sig;
    };
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(fit);
    };
    fit();
    const ro = new ResizeObserver(() => schedule());
    ro.observe(box);
    const mo = new MutationObserver(() => schedule());
    mo.observe(inner, { childList: true, subtree: true, characterData: true });
    // 글꼴이 늦게 들어오면 다시
    const t = window.setTimeout(schedule, 350);
    void last;
    return () => {
      ro.disconnect();
      mo.disconnect();
      cancelAnimationFrame(raf);
      window.clearTimeout(t);
    };
  }, [min, max]);

  return (
    <div ref={boxRef} className={`dm-fit ${className}`} {...rest}>
      <div ref={innerRef} className="dm-fit-inner">
        {children}
      </div>
    </div>
  );
};

export default FitBox;

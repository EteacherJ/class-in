import React, { useEffect, useRef, useState } from 'react';
import { MochiBody, useMochiTint } from './MochiCharacter';

/**
 * ⏰ 미니 시계 위젯 (대시보드를 접었을 때 떠 있는 작은 창 / 웹에서는 화면 위 떠 있는 위젯)
 * - 위쪽 캔디바 왼쪽에 오늘 날씨(예: 맑음 21°)
 * - 시계와 '눌러서 펼치기' 글자 사이를 계절 옷 입은 루미가 걸어 다님 (비: 우산 · 눈: 눈송이)
 * - 끌면 원하는 곳으로 이동 (위치 기억), 누르면 대시보드가 다시 펼쳐짐
 */
type WxKind = 'sun' | 'cloud' | 'rain' | 'snow';
function readMiniWx(): { kind: WxKind; label: string } {
  try {
    const v = JSON.parse(localStorage.getItem('smart_dashboard_realtime_weather') || 'null');
    const st = String(v?.statusText || '');
    const wt = String(v?.weatherType || '');
    const kind: WxKind = wt === 'snow' ? 'snow' : wt === 'rain' || wt === 'thunder' ? 'rain' : /눈|snow/i.test(st) ? 'snow' : /비|소나기|rain|drizzle|뇌우/i.test(st) ? 'rain' : /흐|구름|cloud|안개/i.test(st) ? 'cloud' : 'sun';
    const name = st.replace(/\s+/g, ' ').trim().split(' ')[0] || ({ sun: '맑음', cloud: '흐림', rain: '비', snow: '눈' } as const)[kind];
    const t = typeof v?.temp === 'number' && !v?.isFallback ? `${Math.round(v.temp)}°` : '';
    return { kind, label: `${v && !v.isFallback ? name : '날씨'}${t ? ' ' + t : ''}` };
  } catch {
    return { kind: 'sun', label: '날씨' };
  }
}
const pad2 = (n: number) => String(n).padStart(2, '0');
interface Props {
  /** 웹 브라우저(앱이 아닐 때) 화면 안에서 띄우는 경우 */
  inPage?: boolean;
  onRestore?: (from: { x: number; y: number }) => void;
}

const POS_KEY = 'class_mini_inpage_pos';

export const MiniLumiWindow: React.FC<Props> = ({ inPage = false, onRestore }) => {
  const api = (window as any).electronAPI?.mini;
  const [hover, setHover] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [wx, setWx] = useState(readMiniWx);
  const [tint] = useMochiTint();
  const drag = useRef<{ sx: number; sy: number; wx: number; wy: number; moved: boolean } | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    try {
      const p = JSON.parse(localStorage.getItem(POS_KEY) || 'null');
      if (p && Number.isFinite(p.x)) return p;
    } catch {}
    return { x: window.innerWidth - 300, y: 20 };
  });

  useEffect(() => {
    const tick = window.setInterval(() => setNow(new Date()), 1000);
    const wxt = window.setInterval(() => setWx(readMiniWx()), 60000);
    const onStore = (e: StorageEvent) => e.key === 'smart_dashboard_realtime_weather' && setWx(readMiniWx());
    window.addEventListener('storage', onStore);
    const off = api?.onShown?.(() => {
      setLeaving(false);
      setWx(readMiniWx());
    });
    if (!inPage) document.documentElement.classList.add('mini-mode');
    return () => {
      clearInterval(tick);
      clearInterval(wxt);
      window.removeEventListener('storage', onStore);
      off?.();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const restore = () => {
    setLeaving(true);
    window.setTimeout(() => {
      if (onRestore) onRestore({ x: pos.x + 130, y: pos.y + 70 });
      else api?.restore?.();
    }, 260);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    const [wx, wy] = inPage ? [pos.x, pos.y] : api?.getPosition?.() || [0, 0];
    drag.current = { sx: e.screenX, sy: e.screenY, wx, wy, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.screenX - d.sx;
    const dy = e.screenY - d.sy;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    d.moved = true;
    if (inPage) setPos({ x: Math.max(0, Math.min(window.innerWidth - 270, d.wx + dx)), y: Math.max(0, Math.min(window.innerHeight - 150, d.wy + dy)) });
    else api?.moveTo?.(d.wx + dx, d.wy + dy);
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.moved) {
      if (inPage) {
        try {
          localStorage.setItem(POS_KEY, JSON.stringify(pos));
        } catch {}
      } else api?.moveEnd?.();
      return;
    }
    restore();
  };

  const h = now.getHours();
  const h12 = h % 12 || 12;
  const body = (
    <div
      className={`${inPage ? 'cl-mini-inpage' : 'mini-window'}${leaving ? ' is-leaving' : ''}`}
      style={inPage ? { left: pos.x, top: pos.y } : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      title="누르면 대시보드가 펼쳐져요 · 끌어서 옮길 수 있어요"
      role="button"
      aria-label="Class in 대시보드 펼치기"
      data-mini-clock
    >
      <div className={`cl-miniclock wx-${wx.kind}`}>
        <div className="cl-miniclock-bar">
          <span className="cl-miniclock-wx" data-mini-weather>{wx.label}</span>
          <span className="cl-miniclock-ap">{h < 12 ? 'AM' : 'PM'}</span>
        </div>
        <div className="cl-miniclock-time" data-mini-time>
          {h12}:{pad2(now.getMinutes())}
          <span className="cl-miniclock-sec">{pad2(now.getSeconds())}</span>
        </div>
        <div className="cl-miniclock-lane" aria-hidden>
          {wx.kind === 'snow' && (
            <span className="cl-miniclock-flakes">
              {Array.from({ length: 7 }).map((_, i) => (
                <i key={i} style={{ left: `${8 + i * 13}%`, animationDelay: `${(i * 0.37) % 2}s` }}>❄</i>
              ))}
            </span>
          )}
          <span className="cl-miniclock-walker" data-mini-walker>
            <span className="cl-miniclock-step">
              {wx.kind === 'rain' && (
                <svg className="cl-miniclock-umbrella" viewBox="0 0 40 40" data-mini-umbrella>
                  <path d="M3 18 C4 7 36 7 37 18 C33 15 29 15 26.5 18 C24 15 16 15 13.5 18 C11 15 7 15 3 18 Z" fill="#7cc4ff" stroke="#3b8fd6" strokeWidth="1.2" />
                  <path d="M20 9 V31 q0 4 -4 3" fill="none" stroke="#475569" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              )}
              <MochiBody face={hover ? 'happy' : 'normal'} tint={tint} glow="low" />
            </span>
          </span>
        </div>
        <div className="cl-miniclock-neon" data-mini-neon>눌러서 펼치기</div>
      </div>
    </div>
  );
  return body;
};

export default MiniLumiWindow;

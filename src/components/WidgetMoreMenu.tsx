/**
 * ⋯ 더보기 메뉴 (v1.1.65)
 *  - 위젯 머리 부분의 버튼을 1~3개만 남기고, 자주 안 쓰는 기능은 여기로 모아요
 *  - 카드가 overflow:hidden 이어도 잘리지 않게 body 에 띄워요
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal } from 'lucide-react';

export interface WidgetMoreItem {
  key: string;
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  /** 켜져 있는 상태(체크 표시) */
  active?: boolean;
  danger?: boolean;
  hidden?: boolean;
}

export const WidgetMoreMenu: React.FC<{ items: WidgetMoreItem[]; label?: string; className?: string }> = ({ items, label = '더보기', className = '' }) => {
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const shown = items.filter((i) => !i.hidden);

  useLayoutEffect(() => {
    if (!open || !btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    const mw = 208;
    const mh = 12 + shown.length * 38;
    let left = r.right - mw;
    if (left < 8) left = 8;
    let top = r.bottom + 6;
    if (top + mh > window.innerHeight - 8) top = Math.max(8, r.top - mh - 6);
    setPos({ top, left });
  }, [open, shown.length]);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      const t = e.target as Node;
      if (menuRef.current?.contains(t) || btnRef.current?.contains(t)) return;
      setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', close, true);
    window.addEventListener('keydown', esc);
    window.addEventListener('resize', () => setOpen(false), { once: true });
    return () => {
      window.removeEventListener('pointerdown', close, true);
      window.removeEventListener('keydown', esc);
    };
  }, [open]);

  if (shown.length === 0) return null;
  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={`cl-more-btn ${open ? 'is-open' : ''} ${className}`}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        title={label}
        data-more-btn
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
      >
        <MoreHorizontal className="w-4 h-4" strokeWidth={2.4} />
      </button>
      {open &&
        pos &&
        createPortal(
          <div ref={menuRef} className="cl-more-menu" role="menu" style={{ top: pos.top, left: pos.left }} data-more-menu onPointerDown={(e) => e.stopPropagation()}>
            {shown.map((it) => (
              <button
                key={it.key}
                type="button"
                role="menuitem"
                className={`cl-more-item ${it.danger ? 'is-danger' : ''} ${it.active ? 'is-active' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(false);
                  it.onClick();
                }}
              >
                <span className="cl-more-ic" aria-hidden>
                  {it.icon}
                </span>
                <span className="cl-more-label">{it.label}</span>
                {it.active && <span className="cl-more-check" aria-hidden>✓</span>}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
};

export default WidgetMoreMenu;

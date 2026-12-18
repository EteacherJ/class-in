/**
 * ✨ Class in 디자인 효과(Fx) — 기능·데이터는 건드리지 않고 "보이는 반응"만 더해요.
 *  - 아이콘 통통 튀기 (누르는 순간)
 *  - 터치 기기 감지 → html.fx-touch (호버 전용 버튼을 항상 보이게)
 *  - 움직임 줄이기 → html.fx-reduce (애니메이션 최소화)
 *  - 작은 축하 효과 fxCelebrate()  /  상태 반짝임 fxFlash()
 * 성능: transform·opacity 만 움직이고, 입자는 최대 3묶음·0.8초 뒤 바로 지워요.
 */

let inited = false;
let lastPt = { x: -1, y: -1 };
let reduceMq: MediaQueryList | null = null;
let activeBursts = 0;

export const fxReduced = (): boolean =>
  typeof document !== 'undefined' &&
  (document.documentElement.classList.contains('fx-reduce') || !!reduceMq?.matches);

const POP_SEL = 'button, [role="button"], a, .cl-fx-bar, [data-dock-btn]';

export function initFx() {
  if (inited || typeof window === 'undefined') return;
  inited = true;
  const root = document.documentElement;
  root.classList.add('fx-on');

  // 🧘 움직임 줄이기
  try {
    reduceMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => root.classList.toggle('fx-reduce', !!reduceMq?.matches);
    apply();
    reduceMq.addEventListener?.('change', apply);
  } catch {
    /* noop */
  }

  // 👆 터치 기기: 거친 포인터가 하나라도 있거나, 실제로 손가락·펜 입력이 들어오면
  try {
    if (window.matchMedia('(any-pointer: coarse)').matches || window.matchMedia('(hover: none)').matches) root.classList.add('fx-touch');
  } catch {
    /* noop */
  }

  window.addEventListener(
    'pointerdown',
    (e) => {
      lastPt = { x: e.clientX, y: e.clientY };
      if (e.pointerType === 'touch' || e.pointerType === 'pen') root.classList.add('fx-touch');
      if (fxReduced()) return;
      const t = e.target as Element | null;
      const btn = t?.closest?.(POP_SEL) as HTMLElement | null;
      if (!btn || btn.closest('[data-fx-nopop], canvas, input, textarea, select')) return;
      const ic = btn.querySelector(':scope > svg, :scope > span > svg, :scope > i, .cl-fx-ic') as Element | null;
      const target = ic;
      if (!target) return;
      target.classList.remove('fx-pop');
      // 다시 시작하려면 한 프레임 뒤에 클래스를 붙여요 (강제 레이아웃 없이)
      requestAnimationFrame(() => {
        target.classList.add('fx-pop');
        const done = () => target.classList.remove('fx-pop');
        target.addEventListener('animationend', done, { once: true });
        setTimeout(done, 600);
      });
    },
    { passive: true, capture: true }
  );
}

type Anchor = Element | DOMRect | { x: number; y: number } | null | undefined;

const centerOf = (a: Anchor): { x: number; y: number } => {
  if (!a) return lastPt.x >= 0 ? lastPt : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  if (a instanceof Element) {
    const r = a.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  if ('width' in a) return { x: a.left + a.width / 2, y: a.top + a.height / 2 };
  return a;
};

const COLORS = ['#F59E0B', '#F97316', '#10B981', '#3B82F6', '#EC4899', '#8B5CF6'];

/**
 * 🎉 작은 축하 효과. size 'sm' = 입자 6개(한 명 완료), 'md' = 입자 12개 + 고리(전원 완료).
 * 움직임 줄이기에서는 고리 한 번만 은은하게.
 */
export function fxCelebrate(anchor?: Anchor, size: 'sm' | 'md' = 'sm') {
  if (typeof document === 'undefined') return;
  if (activeBursts >= 3) return;
  const { x, y } = centerOf(anchor);
  if (x < 0 || y < 0) return;
  activeBursts++;
  const host = document.createElement('div');
  host.className = `fx-burst is-${size}`;
  host.setAttribute('aria-hidden', 'true');
  host.style.left = `${x}px`;
  host.style.top = `${y}px`;
  const reduce = fxReduced();
  const ring = document.createElement('i');
  ring.className = 'fx-ring';
  host.appendChild(ring);
  if (!reduce) {
    const n = size === 'md' ? 12 : 6;
    const dist = size === 'md' ? 46 : 28;
    for (let i = 0; i < n; i++) {
      const p = document.createElement('b');
      const ang = (Math.PI * 2 * i) / n + (i % 2 ? 0.25 : 0);
      const d = dist * (0.75 + ((i * 37) % 10) / 20);
      p.style.setProperty('--dx', `${Math.cos(ang) * d}px`);
      p.style.setProperty('--dy', `${Math.sin(ang) * d}px`);
      p.style.background = COLORS[i % COLORS.length];
      if (i % 3 === 0) p.className = 'is-dot';
      host.appendChild(p);
    }
  }
  document.body.appendChild(host);
  setTimeout(() => {
    host.remove();
    activeBursts--;
  }, reduce ? 500 : 820);
}

/** 💡 상태가 바뀐 요소를 한 번 은은하게 반짝여요 */
export function fxFlash(el?: Element | null) {
  if (!el || fxReduced()) return;
  el.classList.remove('fx-flash');
  requestAnimationFrame(() => {
    el.classList.add('fx-flash');
    setTimeout(() => el.classList.remove('fx-flash'), 700);
  });
}

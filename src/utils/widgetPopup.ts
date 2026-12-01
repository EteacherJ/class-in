/**
 * 🔍 위젯 빈 영역 클릭 → 팝업 크게 보기 (자유 모드 · 고정 모드 공용)
 *  - 버튼 · 입력칸 · 링크 · 눌러서 쓰는 곳(손가락 커서)은 "빈 영역"이 아니에요
 *  - 끌어서 옮긴 경우(5px 이상 움직임)는 클릭으로 보지 않아요
 */

const INTERACTIVE =
  'button,a,input,textarea,select,label,option,summary,iframe,video,audio,canvas,' +
  '[contenteditable="true"],[role="button"],[role="slider"],[role="tab"],[role="switch"],' +
  '[role="checkbox"],[role="radio"],[role="menuitem"],[role="option"],[draggable="true"],' +
  '.resize-handle,[data-widget-ctl],.no-popup,.cl-fx-handle';

/** 클릭 위치가 위젯 안의 '빈 곳'인지 (root = 위젯 바깥 틀) */
export function isBlankWidgetClick(target: EventTarget | null, root: HTMLElement): boolean {
  const el = target as HTMLElement | null;
  if (!el || !root.contains(el)) return false;
  if (el.closest(INTERACTIVE)) return false;
  try {
    const sel = window.getSelection();
    if (sel && sel.toString().trim().length > 0) return false;
  } catch {
    /* 무시 */
  }
  let n: HTMLElement | null = el;
  while (n && n !== root) {
    const cur = getComputedStyle(n).cursor;
    if (cur === 'pointer' || cur === 'text' || n.isContentEditable) return false;
    if (n.onclick) return false;
    n = n.parentElement;
  }
  return true;
}

export type PopRect = { x: number; y: number; w: number; h: number };

/** 팝업 자리 계산: 위젯 영역(data-popup-region)의 가운데에 크게 (위젯의 기준 틀 좌표 · 줌 보정) */
export function computePopupRects(el: HTMLElement): { rect: PopRect; back: PopRect } | null {
  const parent = (el.offsetParent as HTMLElement | null) || el.parentElement;
  const regionEl = el.closest('[data-popup-region]') as HTMLElement | null;
  if (!parent || !regionEl) return null;
  const er = el.getBoundingClientRect();
  const z = el.offsetWidth > 0 ? er.width / el.offsetWidth || 1 : 1;
  const pr = parent.getBoundingClientRect();
  const rr = regionEl.getBoundingClientRect();
  const w = Math.min(rr.width * 0.88, 1400);
  const h = rr.height * 0.88;
  const vx = rr.left + (rr.width - w) / 2;
  const vy = rr.top + (rr.height - h) / 2;
  return {
    rect: { x: (vx - pr.left) / z, y: (vy - pr.top) / z, w: w / z, h: h / z },
    back: { x: (rr.left - pr.left) / z, y: (rr.top - pr.top) / z, w: rr.width / z, h: rr.height / z },
  };
}

/** FLIP 애니메이션: 처음 자리(first) → 지금 자리로 부드럽게 */
export function flipFrom(el: HTMLElement, first: DOMRect, opts: { duration?: number; fade?: boolean } = {}) {
  const last = el.getBoundingClientRect();
  if (!last.width || !last.height) return;
  const z = el.offsetWidth > 0 ? last.width / el.offsetWidth || 1 : 1;
  const dx = (first.left - last.left) / z;
  const dy = (first.top - last.top) / z;
  const sx = first.width / last.width;
  const sy = first.height / last.height;
  if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) return;
  try {
    el.animate(
      [
        { transformOrigin: '0 0', transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, ...(opts.fade ? { opacity: 0.6 } : {}) },
        { transformOrigin: '0 0', transform: 'none', ...(opts.fade ? { opacity: 1 } : {}) },
      ],
      { duration: opts.duration ?? 340, easing: 'cubic-bezier(.22,1,.36,1)' }
    );
  } catch {
    /* 애니메이션을 못 해도 동작은 그대로 */
  }
}

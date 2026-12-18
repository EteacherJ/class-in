/**
 * 📌 고정 모드 위젯 영역 (v1.1.59)
 *  - 스크롤 없이 화면에 딱 맞게 고정
 *  - 왼쪽: 모든 위젯이 캔디바로 접혀 세로로 정렬 (개수가 많으면 막대 높이가 줄어들어 한 화면에 유지)
 *  - 캔디바에 마우스를 올리면 [펼치기/접기] · [전체 화면] 아이콘
 *      · 펼치기: 오른쪽 위젯 영역의 1/4 크기로 빈 칸에 펼쳐짐 (영역 안에서만 옮기기·크기 조절)
 *      · 전체 화면: 오른쪽 위젯 영역 전체 크기로 펼쳐짐
 *  - 🧲 자석 정렬 버튼: 펼친 위젯들을 일정한 간격으로 다시 1/4 칸에 맞춰요
 *  - 사용 중인 위젯의 캔디바는 색이 바뀌고 테두리가 반짝여요
 */
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { fxReduced } from '../utils/fx';
import {
  ChevronsLeft,
  ChevronsRight,
  Maximize2,
  Minimize2,
  Eye,
  CalendarDays,
  Timer,
  ListOrdered,
  Volume2,
  Dices,
  Utensils,
  Armchair,
  ClipboardCheck,
  Users,
  NotebookPen,
  CalendarRange,
  Pin,
  Target,
  PlayCircle,
  Link2,
  School,
  BookOpen,
  StickyNote,
  Lightbulb,
  Mail,
  Image as ImageIcon,
  FileText,
  ClipboardList,
  Clock,
} from 'lucide-react';
import type { PopRect } from '../utils/widgetPopup';

export const FIXED_LAYOUT_KEY = 'class_fixed_layout_v1';
export const FIXED_MAGNET_EVENT = 'classin:fixed-magnet';

type FRect = { x: number; y: number; w: number; h: number }; // 오른쪽 영역 대비 비율(0~1)
type FixedLayout = { open: Record<string, FRect>; z: string[]; full: string | null };

// v1.1.65: 왼쪽 목록 — 같은 모양의 선 아이콘 + 수업 / 학생 / 기록 묶음
const RAIL_ICON: Record<string, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  timetable: CalendarDays,
  'subject-timetable': CalendarDays,
  timer: Timer,
  clock: Clock,
  seqtimer: ListOrdered,
  noise: Volume2,
  picker: Dices,
  meal: Utensils,
  seating: Armchair,
  attendance: ClipboardCheck,
  roles: Users,
  'subject-roster': Users,
  homework: ClipboardList,
  observation: NotebookPen,
  'subject-journal': NotebookPen,
  calendar: CalendarRange,
  agenda: Pin,
  dday: Target,
  youtube: PlayCircle,
  bookmarks: Link2,
  schoolInfo: School,
  quote: BookOpen,
  postit: StickyNote,
  ideanote: Lightbulb,
  messenger: Mail,
  photo: ImageIcon,
  drafting: FileText,
};
const RAIL_GROUP: Record<string, string> = {
  timetable: '수업', 'subject-timetable': '수업', timer: '수업', clock: '수업', seqtimer: '수업', noise: '수업', picker: '수업', youtube: '수업', meal: '수업',
  seating: '학생', attendance: '학생', roles: '학생', homework: '학생', 'subject-roster': '학생',
  observation: '기록', 'subject-journal': '기록', agenda: '기록', ideanote: '기록', postit: '기록', quote: '기록', messenger: '기록', calendar: '기록', dday: '기록', drafting: '기록',
};
const GROUP_ORDER = ['수업', '학생', '기록', '기타'];
const baseId = (id: string) => (id.startsWith('postit-') || id.startsWith('memo-') ? 'postit' : id);
const groupOf = (id: string) => RAIL_GROUP[baseId(id)] || '기타';

const EMPTY: FixedLayout = { open: {}, z: [], full: null };
const GAP = 12; // 위젯 사이 간격(px)
const MIN_W = 220;
const MIN_H = 150;

export function readFixedLayout(): FixedLayout {
  try {
    const v = JSON.parse(localStorage.getItem(FIXED_LAYOUT_KEY) || 'null');
    if (v && typeof v === 'object' && v.open && Array.isArray(v.z)) return { open: v.open, z: v.z, full: v.full ?? null };
  } catch {
    /* 기본값 */
  }
  return EMPTY;
}
export function clearFixedLayout() {
  try {
    localStorage.setItem(FIXED_LAYOUT_KEY, JSON.stringify(EMPTY));
  } catch {
    /* 무시 */
  }
}

/** 1/4 칸 4개 (px → 비율) */
function quarterSlots(W: number, H: number): FRect[] {
  const w = (W - GAP) / 2;
  const h = (H - GAP) / 2;
  const xs = [0, (W + GAP) / 2];
  const ys = [0, (H + GAP) / 2];
  const out: FRect[] = [];
  for (const y of ys) for (const x of xs) out.push({ x: x / W, y: y / H, w: w / W, h: h / H });
  return out;
}
/** n개를 겹치지 않게 같은 크기로 (4개 이하는 1/4 칸) */
function tileSlots(n: number, W: number, H: number): FRect[] {
  if (n <= 4) return quarterSlots(W, H).slice(0, n);
  const cols = Math.ceil(Math.sqrt(n));
  const rows = Math.ceil(n / cols);
  const w = (W - GAP * (cols - 1)) / cols;
  const h = (H - GAP * (rows - 1)) / rows;
  const out: FRect[] = [];
  for (let i = 0; i < n; i++) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    out.push({ x: (c * (w + GAP)) / W, y: (r * (h + GAP)) / H, w: w / W, h: h / H });
  }
  return out;
}
const overlapArea = (a: FRect, b: FRect) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

interface Props {
  ids: string[];
  getTitle: (id: string) => string;
  getEmoji: (id: string) => string;
  /** 위젯 카드 (fillParent 로 틀을 꽉 채움). onFold = 캔디바로 접기 */
  renderCard: (id: string, onFold: () => void) => React.ReactNode;
  onToast?: (msg: string) => void;
  /** 빈 영역 클릭 팝업 */
  popup: { id: string; rect: PopRect; back: PopRect } | null;
  onFramePointerDownCapture: (e: React.PointerEvent) => void;
  onFrameClick: (e: React.MouseEvent<HTMLDivElement>, id: string) => void;
  onClosePopup: () => void;
}

export const FixedWidgetStage: React.FC<Props> = ({
  ids,
  getTitle,
  getEmoji,
  renderCard,
  onToast,
  popup,
  onFramePointerDownCapture,
  onFrameClick,
  onClosePopup,
}) => {
  const [layout, setLayoutState] = useState<FixedLayout>(readFixedLayout);
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const setLayout = useCallback((fn: (l: FixedLayout) => FixedLayout) => {
    setLayoutState((prev) => {
      const next = fn(prev);
      try {
        localStorage.setItem(FIXED_LAYOUT_KEY, JSON.stringify(next));
      } catch {
        /* 무시 */
      }
      return next;
    });
  }, []);

  const stageRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ W: 0, H: 0 });
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const upd = () => setSize({ W: el.clientWidth, H: el.clientHeight });
    upd();
    const ro = new ResizeObserver(upd);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 사라진 위젯(숨김 · 보관)은 열린 목록에서 정리
  useEffect(() => {
    const alive = new Set(ids);
    const l = layoutRef.current;
    if (Object.keys(l.open).some((id) => !alive.has(id)) || (l.full && !alive.has(l.full))) {
      setLayout((p) => {
        const open: Record<string, FRect> = {};
        for (const [k, v] of Object.entries(p.open)) if (alive.has(k)) open[k] = v;
        return { open, z: p.z.filter((k) => alive.has(k)), full: p.full && alive.has(p.full) ? p.full : null };
      });
    }
  }, [ids, setLayout]);

  const [animating, setAnimating] = useState(false);
  const animTimer = useRef<number | undefined>(undefined);
  const pulseAnim = () => {
    setAnimating(true);
    window.clearTimeout(animTimer.current);
    animTimer.current = window.setTimeout(() => setAnimating(false), 420);
  };

  const bringFront = (id: string) =>
    setLayout((p) => (p.z[p.z.length - 1] === id ? p : { ...p, z: [...p.z.filter((k) => k !== id), id] }));

  const openQuarter = (id: string) => {
    const { W, H } = size;
    if (!W || !H) return;
    setLayout((p) => {
      const slots = quarterSlots(W, H);
      const others = Object.entries(p.open).filter(([k]) => k !== id).map(([, r]) => r);
      let slot = slots.find((s) => others.every((r) => overlapArea(s, r) < s.w * s.h * 0.2));
      if (!slot) {
        // 빈 칸이 없으면 살짝 비켜서 겹쳐 놓아요
        const k = others.length;
        const base = slots[k % 4];
        const off = (24 * (Math.floor(k / 4) + 1));
        slot = { ...base, x: Math.min(base.x + off / W, 1 - base.w), y: Math.min(base.y + off / H, 1 - base.h) };
      }
      return { open: { ...p.open, [id]: slot }, z: [...p.z.filter((k) => k !== id), id], full: p.full === id ? null : p.full };
    });
  };
  const fold = (id: string) =>
    setLayout((p) => {
      const open = { ...p.open };
      delete open[id];
      return { open, z: p.z.filter((k) => k !== id), full: p.full === id ? null : p.full };
    });
  const toggleOpen = (id: string) => {
    const l = layoutRef.current;
    if (popup?.id === id) onClosePopup();
    if (l.open[id] || l.full === id) fold(id);
    else openQuarter(id);
  };
  const lastClickRef = useRef<{ id: string; wasOn: boolean } | null>(null);
  const toggleFull = (id: string) => {
    if (popup?.id === id) onClosePopup();
    pulseAnim();
    setLayout((p) => (p.full === id ? { ...p, full: null } : { ...p, full: id, z: [...p.z.filter((k) => k !== id), id] }));
  };

  // 🧲 자석 정렬: 펼친 위젯을 일정한 간격으로 다시 1/4 칸에
  useEffect(() => {
    const on = () => {
      const { W, H } = size;
      const l = layoutRef.current;
      const openIds = ids.filter((id) => l.open[id] || l.full === id);
      if (!openIds.length) {
        onToast?.('🧲 펼친 위젯이 없어요. 왼쪽 캔디바를 눌러 위젯을 펼쳐 보세요.');
        return;
      }
      if (!W || !H) return;
      const slots = tileSlots(openIds.length, W, H);
      pulseAnim();
      setLayout((p) => {
        const open: Record<string, FRect> = {};
        openIds.forEach((id, i) => (open[id] = slots[i]));
        return { open, z: openIds, full: null };
      });
      onToast?.(
        openIds.length <= 4
          ? `🧲 펼친 위젯 ${openIds.length}개를 1/4 칸에 같은 간격으로 맞췄어요.`
          : `🧲 펼친 위젯이 ${openIds.length}개라 겹치지 않게 같은 크기로 나눠 맞췄어요.`
      );
    };
    window.addEventListener(FIXED_MAGNET_EVENT, on);
    return () => window.removeEventListener(FIXED_MAGNET_EVENT, on);
  }, [ids, size, setLayout, onToast]);

  // ── 옮기기 · 크기 조절 (영역 밖으로 못 나가요) ──
  const [live, setLive] = useState<{ id: string; r: FRect } | null>(null);
  const startDrag = (e: React.PointerEvent, id: string, mode: 'move' | 'e' | 's' | 'se') => {
    if (e.button !== 0) return;
    const { W, H } = size;
    const base = layoutRef.current.open[id];
    if (!base || !W || !H || layoutRef.current.full === id) return;
    if (mode === 'move') {
      const t = e.target as HTMLElement;
      if (t.closest('button,a,input,textarea,select,label,[contenteditable="true"],[role="button"],[role="slider"],.resize-handle,[data-widget-ctl]')) return;
      if (t.isContentEditable) return;
    } else {
      e.preventDefault();
      e.stopPropagation();
    }
    bringFront(id);
    const sx = e.clientX;
    const sy = e.clientY;
    const px = { x: base.x * W, y: base.y * H, w: base.w * W, h: base.h * H };
    let moved = false;
    let cur: FRect = base;
    const slots = quarterSlots(W, H).map((s) => ({ x: s.x * W, y: s.y * H }));
    const snap = (v: number, cands: number[]) => {
      for (const c of cands) if (Math.abs(v - c) <= 14) return c;
      return v;
    };
    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - sx;
      const dy = ev.clientY - sy;
      if (!moved && Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
      moved = true;
      let { x, y, w, h } = px;
      if (mode === 'move') {
        x = Math.min(Math.max(0, px.x + dx), W - w);
        y = Math.min(Math.max(0, px.y + dy), H - h);
        x = snap(x, [...slots.map((s) => s.x), W - w]);
        y = snap(y, [...slots.map((s) => s.y), H - h]);
      } else {
        if (mode === 'e' || mode === 'se') w = Math.min(Math.max(MIN_W, px.w + dx), W - px.x);
        if (mode === 's' || mode === 'se') h = Math.min(Math.max(MIN_H, px.h + dy), H - px.y);
        const half = (W - GAP) / 2;
        const halfH = (H - GAP) / 2;
        w = snap(w, [half, W - px.x]);
        h = snap(h, [halfH, H - px.y]);
      }
      cur = { x: x / W, y: y / H, w: w / W, h: h / H };
      setLive({ id, r: cur });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      document.body.style.userSelect = '';
      setLive(null);
      if (moved) setLayout((p) => ({ ...p, open: { ...p.open, [id]: cur } }));
    };
    if (mode !== 'move') document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  // 화면에 펼친 위젯: DOM 순서는 그대로 두고(클릭이 끊기지 않게) 겹침 순서는 zIndex 로만
  const { shownIds, zOf } = useMemo(() => {
    const set = new Set([...Object.keys(layout.open), ...(layout.full ? [layout.full] : [])]);
    const shown = ids.filter((k) => set.has(k));
    const z = layout.z.filter((k) => set.has(k));
    for (const k of shown) if (!z.includes(k)) z.push(k);
    const zOf = (k: string) => z.indexOf(k);
    return { shownIds: shown, zOf };
  }, [layout, ids]);

  const activeSet = new Set(shownIds);
  // ✨ 접을 때 바로 사라지지 않고 0.22초 동안 부드럽게 작아지며 사라져요
  //    (같은 위젯 화면을 그대로 잠깐 더 두었다가 지워요 — 다시 만들지 않아서 기능에 영향 없음)
  const prevShownRef = useRef<string[]>(shownIds);
  const leavingRef = useRef<Map<string, number>>(new Map());
  const lastStyleRef = useRef<Record<string, React.CSSProperties>>({});
  const [, fxRerender] = useState(0);
  {
    const now = Date.now();
    for (const k of prevShownRef.current) {
      if (!activeSet.has(k) && ids.includes(k) && lastStyleRef.current[k] && !fxReduced()) leavingRef.current.set(k, now + 230);
    }
    for (const [k, until] of leavingRef.current) if (until <= now || activeSet.has(k)) leavingRef.current.delete(k);
    prevShownRef.current = shownIds;
  }
  const leavingCount = leavingRef.current.size;
  useEffect(() => {
    if (!leavingCount) return;
    const t = window.setTimeout(() => fxRerender((n) => n + 1), 240);
    return () => window.clearTimeout(t);
  });
  const renderIds = leavingCount ? ids.filter((k) => activeSet.has(k) || leavingRef.current.has(k)) : shownIds;
  const railGroups = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const id of ids) {
      const g = groupOf(id);
      if (!m.has(g)) m.set(g, []);
      m.get(g)!.push(id);
    }
    return GROUP_ORDER.filter((g) => m.has(g)).map((g) => [g, m.get(g)!] as [string, string[]]);
  }, [ids]);
  const { W, H } = size;

  return (
    <div className="cl-fixed" data-fixed-area data-popup-region>
      {/* 🍬 왼쪽 캔디바 */}
      <nav className="cl-fx-rail" aria-label="위젯 목록" data-fx-rail style={{ ['--fx-n' as any]: Math.max(1, ids.length) }}>
        {railGroups.map(([g, gIds]) => (
          <React.Fragment key={g}>
            {railGroups.length > 1 && <span className="cl-fx-group">{g}</span>}
        {gIds.map((id) => {
          const on = activeSet.has(id);
          const isFull = layout.full === id;
          return (
            <div
              key={id}
              className={`cl-fx-bar ${on ? 'is-on' : ''} ${isFull ? 'is-full' : ''}`}
              data-fx-bar={id}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              title={`${on ? `${getTitle(id)} 접기` : `${getTitle(id)} 펼치기 (1/4 크기)`} · 두 번 누르면 크게 보기`}
              onClick={(e) => {
                if (e.detail > 1) return; // 두 번째 누름은 아래 더블클릭에서 처리
                lastClickRef.current = { id, wasOn: on };
                toggleOpen(id);
              }}
              onDoubleClick={(e) => {
                // v1.1.66: 두 번 누르면 오른쪽 영역 전체로 크게 (다시 두 번 누르면 원래대로)
                e.preventDefault();
                const lc = lastClickRef.current;
                if (lc && lc.id === id && lc.wasOn) toggleOpen(id); // 첫 번째 누름으로 접힌 것을 되돌려요
                lastClickRef.current = null;
                toggleFull(id);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  toggleOpen(id);
                }
              }}
            >
              <span className="cl-fx-bar-label">
                {(() => {
                  const Ic = RAIL_ICON[baseId(id)];
                  return Ic ? <Ic className="cl-fx-ic" strokeWidth={2} /> : <i aria-hidden>{getEmoji(id)}</i>;
                })()}
                <b>{getTitle(id)}</b>
              </span>
              <span className="cl-fx-bar-tools">
                <button
                  type="button"
                  className="cl-fx-tool"
                  data-fx-toggle={id}
                  title={on ? '접기' : '펼치기 (오른쪽 1/4 크기)'}
                  aria-label={on ? `${getTitle(id)} 접기` : `${getTitle(id)} 펼치기`}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleOpen(id);
                  }}
                >
                  {on ? <ChevronsLeft className="w-4 h-4" strokeWidth={2.4} /> : <ChevronsRight className="w-4 h-4" strokeWidth={2.4} />}
                </button>
                <button
                  type="button"
                  className="cl-fx-tool"
                  data-fx-full={id}
                  title={isFull ? '전체 화면 끝내기' : '전체 화면 (오른쪽 영역 가득)'}
                  aria-label={isFull ? `${getTitle(id)} 전체 화면 끝내기` : `${getTitle(id)} 전체 화면`}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFull(id);
                  }}
                >
                  {isFull ? <Minimize2 className="w-3.5 h-3.5" strokeWidth={2.4} /> : <Maximize2 className="w-3.5 h-3.5" strokeWidth={2.4} />}
                </button>
              </span>
              {on && <Eye className="cl-fx-eye" strokeWidth={2.2} aria-label="화면에 펼침" />}
            </div>
          );
        })}
          </React.Fragment>
        ))}
        {ids.length === 0 && <p className="cl-fx-empty">켜 둔 위젯이 없어요</p>}
      </nav>

      {/* 🖼 오른쪽 위젯 영역 (스크롤 없음) */}
      <div className={`cl-fx-stage ${animating ? 'is-anim' : ''}`} ref={stageRef} data-fx-stage>
        {shownIds.length === 0 && (
          <div className="cl-fx-hint">
            <b>📌 고정 모드</b>
            <span>왼쪽 캔디바를 누르면 이 자리에 1/4 크기로 펼쳐져요.</span>
            <span>⛶ 아이콘을 누르면 이 영역 전체로 크게 볼 수 있어요.</span>
          </div>
        )}
        {popup && shownIds.includes(popup.id) && (
          <div
            className="cl-wpop-back"
            data-wpop-back
            style={{ left: popup.back.x, top: popup.back.y, width: popup.back.w, height: popup.back.h }}
            onClick={onClosePopup}
          />
        )}
        {W > 0 &&
          renderIds.map((id) => {
            const isLeaving = !activeSet.has(id);
            if (isLeaving) {
              return (
                <div key={id} className="cl-fx-frame is-leaving" data-fx-leaving={id} style={lastStyleRef.current[id]} aria-hidden>
                  {renderCard(id, () => {})}
                </div>
              );
            }
            const i = zOf(id);
            const isFull = layout.full === id;
            const r = live?.id === id ? live.r : layout.open[id];
            const isPop = popup?.id === id;
            const style: React.CSSProperties = isPop
              ? { left: popup!.rect.x, top: popup!.rect.y, width: popup!.rect.w, height: popup!.rect.h, zIndex: 2000 }
              : isFull || !r
              ? { left: 0, top: 0, width: W, height: H, zIndex: 100 + i }
              : { left: r.x * W, top: r.y * H, width: r.w * W, height: r.h * H, zIndex: 10 + i };
            if (!isPop) lastStyleRef.current[id] = style;
            return (
              <div
                key={id}
                className={`cl-fx-frame ${isFull ? 'is-full' : ''} ${isPop ? 'is-pop' : ''} ${live?.id === id ? 'is-live' : ''}`}
                data-fx-frame={id}
                data-wpop-frame={id}
                style={style}
                onPointerDownCapture={onFramePointerDownCapture}
                onPointerDown={(e) => !isPop && startDrag(e, id, 'move')}
                onClick={(e) => onFrameClick(e, id)}
              >
                {renderCard(id, () => fold(id))}
                {!isFull && !isPop && (
                  <>
                    <span className="cl-fx-handle is-e" onPointerDown={(e) => startDrag(e, id, 'e')} aria-hidden />
                    <span className="cl-fx-handle is-s" onPointerDown={(e) => startDrag(e, id, 's')} aria-hidden />
                    <span className="cl-fx-handle is-se" onPointerDown={(e) => startDrag(e, id, 'se')} title="끌어서 크기 조절" aria-hidden />
                  </>
                )}
              </div>
            );
          })}
      </div>
    </div>
  );
};

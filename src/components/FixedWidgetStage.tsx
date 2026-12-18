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
  CalendarClock,
  Hand,
  UserStar,
  BookCheck,
  Flag,
  X as XIcon,
} from 'lucide-react';
import { useSeq } from '../utils/seqTimer';
import type { Student } from '../types';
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
type IconC = React.ComponentType<{ className?: string; strokeWidth?: number }>;
/** 목록 + 타이머 (순차 타이머) — 루시드 아이콘과 같은 선 규격 */
const ListTimerIcon: IconC = ({ className, strokeWidth = 2 }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M3 5h8M3 10h6M3 15h4M3 20h4" />
    <circle cx="16.5" cy="14.5" r="5.5" />
    <path d="M16.5 11.8v2.9l1.9 1.2M15 7h3" />
  </svg>
);
/** v1.1.74 · 아이콘 레일: 16개 대표 아이콘 (선 아이콘 통일 · 서로 헷갈리지 않게) */
const RAIL_ICON2: Record<string, IconC> = {
  ...RAIL_ICON,
  timetable: CalendarClock,
  'subject-timetable': CalendarClock,
  noise: Volume2,
  picker: Hand,
  meal: Utensils,
  seqtimer: ListTimerIcon,
  attendance: ClipboardCheck,
  seating: Armchair,
  roles: UserStar,
  homework: BookCheck,
  postit: Flag,
  calendar: CalendarDays,
  agenda: Pin,
  dday: Target,
  observation: NotebookPen,
  ideanote: Lightbulb,
  schoolInfo: School,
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
  /** 알림 점(출결 미완료) 계산용 */
  students?: Student[];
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
  students,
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

  // ── 🧭 아이콘 레일 + 슬라이드 패널 (v1.1.74) ──
  const railRef = useRef<HTMLElement>(null);
  // 가장 긴 제목 막대 너비 → 패널이 그 바로 오른쪽에서 열려요 (선택한 제목 막대가 패널과 이어지는 손잡이)
  const [tabW, setTabW] = useState(200);
  useLayoutEffect(() => {
    const labels = railRef.current?.querySelectorAll<HTMLElement>('.cl-rail-label');
    if (!labels?.length) return;
    let m = 0;
    labels.forEach((l) => (m = Math.max(m, l.scrollWidth)));
    if (m && Math.abs(m - tabW) > 1) setTabW(Math.min(260, Math.max(150, m)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);
  const [panelId, setPanelId] = useState<string | null>(null);
  // 새로 붙인 패널도 미끄러져 나오게: 한 프레임 뒤에 열림 상태를 켜요
  const [shownPanel, setShownPanel] = useState<string | null>(null);
  useEffect(() => {
    if (!panelId) {
      setShownPanel(null);
      return;
    }
    let r2 = 0;
    const r1 = requestAnimationFrame(() => (r2 = requestAnimationFrame(() => setShownPanel(panelId))));
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
    };
  }, [panelId]);
  // 한 번 연 위젯은 패널을 닫아도 화면 뒤에 살아 있어요 (상태 유지 · 타이머·소음 측정 계속)
  const [kept, setKept] = useState<string[]>([]);
  const keepIds = kept.filter((k) => ids.includes(k) && !activeSet.has(k));
  const dropKeep = (id: string) => setKept((k) => k.filter((x) => x !== id));
  const closePanel = (focusIcon = false) => {
    setPanelId((cur) => {
      if (cur && focusIcon) window.setTimeout(() => railRef.current?.querySelector<HTMLElement>(`[data-rail-btn="${cur}"]`)?.focus(), 0);
      return null;
    });
  };
  const flashStage = (id: string) => {
    bringFront(id);
    const el = stageRef.current?.querySelector<HTMLElement>(`[data-fx-frame="${id}"]`);
    if (!el) return;
    el.classList.remove('is-flash');
    void el.offsetWidth;
    el.classList.add('is-flash');
    window.setTimeout(() => el.classList.remove('is-flash'), 900);
  };
  const onRailClick = (id: string) => {
    if (activeSet.has(id)) {
      // 이미 본문에 펼쳐 둔 위젯: 새로 만들지 않고 본문의 그 위젯을 반짝 보여 줘요
      closePanel();
      flashStage(id);
      onToast?.(`📌 ${getTitle(id)}은(는) 본문에 펼쳐져 있어요`);
      return;
    }
    if (panelId === id) return closePanel();
    if (popup) onClosePopup();
    setKept((k) => (k.includes(id) ? k : [...k, id]));
    setPanelId(id);
  };
  // 위젯이 본문으로 옮겨지거나 꺼지면 패널도 정리
  useEffect(() => {
    if (panelId && (!ids.includes(panelId) || activeSet.has(panelId))) setPanelId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, layout, panelId]);
  // 닫기: Esc · 바깥 누르기 (위젯이 띄운 팝업·모달 안을 누를 때는 그대로)
  useEffect(() => {
    if (!panelId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('[aria-modal="true"]:not([data-fx-panel])')) return;
      e.preventDefault();
      closePanel(true);
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (!t || !t.isConnected) return;
      if (t.closest('[data-fx-panel], [data-rail]')) return;
      if (t.closest('[role="dialog"], [aria-modal="true"], .fixed, [data-radix-popper-content-wrapper], [data-teacher-only]')) return;
      closePanel();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panelId]);
  // 키보드: ↑↓ 로 아이콘 사이 이동, Home/End
  const onRailKey = (e: React.KeyboardEvent) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    const list = Array.from(railRef.current?.querySelectorAll<HTMLElement>('[data-rail-btn]') || []);
    const i = list.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    e.preventDefault();
    const n = e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : Math.max(0, Math.min(list.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)));
    list[n]?.focus();
  };

  // ── 알림 점: 동작 중(타이머·소음) · 확인할 일(출결 미완료 · 임박한 D-Day) ──
  const seq = useSeq();
  const [noiseOn, setNoiseOn] = useState<boolean>(() => !!(window as any).__classinNoiseOn);
  useEffect(() => {
    const on = (e: Event) => setNoiseOn(!!(e as CustomEvent<boolean>).detail);
    window.addEventListener('classin:noise-state', on);
    return () => window.removeEventListener('classin:noise-state', on);
  }, []);
  const [ddaySoon, setDdaySoon] = useState<number | null>(null);
  useEffect(() => {
    const calc = () => {
      try {
        const list = JSON.parse(localStorage.getItem('class_dday_items') || '[]');
        const d0 = new Date();
        d0.setHours(0, 0, 0, 0);
        let best: number | null = null;
        for (const it of list || []) {
          if (!it?.targetDate) continue;
          const d = new Date(String(it.targetDate).slice(0, 10) + 'T00:00:00');
          const days = Math.round((d.getTime() - d0.getTime()) / 86400000);
          if (days >= 0 && days <= 3 && (best === null || days < best)) best = days;
        }
        setDdaySoon(best);
      } catch {
        setDdaySoon(null);
      }
    };
    calc();
    const t = window.setInterval(calc, 60000);
    window.addEventListener('storage', calc);
    return () => {
      window.clearInterval(t);
      window.removeEventListener('storage', calc);
    };
  }, []);
  const unchecked = useMemo(() => {
    if (!students?.length) return 0;
    const day = new Date().getDay();
    if (day === 0 || day === 6) return 0;
    return students.filter((st: any) => st.attendance === 'absent' && !st.reasonCategory && !st.attendanceReasonCategory && !st.longTermRange).length;
  }, [students]);
  const badgeOf = (id: string): { kind: string; tone: 'run' | 'todo' | 'soon'; text?: string; label: string } | null => {
    const b = baseId(id);
    if (b === 'seqtimer' && seq.running) return { kind: 'run', tone: 'run', label: '동작 중' };
    if (b === 'noise' && noiseOn) return { kind: 'run', tone: 'run', label: '측정 중' };
    if (b === 'attendance' && unchecked > 0) return { kind: 'todo', tone: 'todo', text: unchecked > 99 ? '99+' : String(unchecked), label: `출결 미확인 ${unchecked}명` };
    if (b === 'dday' && ddaySoon !== null) return { kind: 'soon', tone: 'soon', label: ddaySoon === 0 ? '오늘 D-Day' : `D-${ddaySoon} 임박` };
    return null;
  };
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
    <div className="cl-fixed" data-fixed-area data-popup-region style={{ ['--rail-tab' as any]: `${tabW}px` }}>
      {/* 🧭 v1.1.74 · 아이콘 레일: 평소엔 아이콘만, 올리거나 포커스하면 엣지 핸들처럼 제목이 펼쳐져요 */}
      <nav className="cl-rail" aria-label="위젯 목록" data-fx-rail data-rail ref={railRef} onKeyDown={onRailKey}>
        <div className="cl-rail-scroll">
        {railGroups.map(([g, gIds], gi) => (
          <div key={g} className="cl-rail-group" role="group" aria-label={`${g} 위젯`}>
            {gi > 0 && <span className="cl-rail-sep" aria-hidden />}
            {gIds.map((id) => {
              const Ic = RAIL_ICON2[baseId(id)];
              const title = getTitle(id).replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '');
              const selected = panelId === id;
              const onStage = activeSet.has(id);
              const bd = badgeOf(id);
              return (
                <button
                  key={id}
                  type="button"
                  className={`cl-rail-btn ${selected ? 'is-sel' : ''} ${onStage ? 'is-stage' : ''}`}
                  data-fx-bar={id}
                  data-rail-btn={id}
                  aria-label={title + (bd ? ` · ${bd.label}` : '') + (onStage ? ' · 본문에 펼쳐져 있어요' : '')}
                  aria-expanded={selected}
                  aria-controls={selected ? 'cl-rail-panel' : undefined}
                  onClick={() => onRailClick(id)}
                  onDoubleClick={(e) => {
                    // 예전처럼 두 번 누르면 본문 전체로 크게 (패널은 닫아요)
                    e.preventDefault();
                    closePanel();
                    toggleFull(id);
                  }}
                >
                  <span className="cl-rail-ic" aria-hidden>
                    {Ic ? <Ic className="cl-rail-svg" strokeWidth={1.9} /> : <i>{getEmoji(id)}</i>}
                  </span>
                  <span className="cl-rail-label" aria-hidden>
                    {title}
                  </span>
                  {bd && (
                    <span className={`cl-rail-badge is-${bd.tone} ${bd.text ? 'has-num' : ''}`} data-rail-badge={bd.kind} aria-hidden>
                      {bd.text}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
        {ids.length === 0 && <p className="cl-fx-empty">켜 둔 위젯이 없어요</p>}
        </div>
      </nav>

      {/* 📂 슬라이드 패널: 레일 오른쪽에서 펼쳐져요 (본문 위에 겹쳐 뜸 · 한 번에 하나) */}
      <div className={`cl-rail-panels ${panelId ? 'is-open' : ''}`} aria-hidden={!panelId}>
        {keepIds.map((id) => {
          const open = panelId === id;
          const slid = shownPanel === id;
          return (
            <section
              key={id}
              id={open ? 'cl-rail-panel' : undefined}
              className={`cl-rail-panel ${open ? 'is-mounted' : ''} ${slid ? 'is-open' : ''}`}
              data-fx-panel={id}
              role="dialog"
              aria-modal="false"
              aria-label={`${getTitle(id)} 패널`}
              aria-hidden={!open}
              inert={!open ? ('' as any) : undefined}
            >
              <header className="cl-rail-panel-head">
                <b>{getTitle(id)}</b>
                <span className="cl-rail-panel-tools">
                  <button type="button" className="cl-rail-tool" data-panel-pin={id} onClick={() => { closePanel(); dropKeep(id); openQuarter(id); }} title="본문 1/4 칸에 펼쳐 두기">
                    <ChevronsRight className="w-4 h-4" strokeWidth={2.2} /> 본문에
                  </button>
                  <button type="button" className="cl-rail-tool" onClick={() => { closePanel(); dropKeep(id); toggleFull(id); }} title="본문 전체로 크게 보기" aria-label="본문 전체로 크게 보기">
                    <Maximize2 className="w-3.5 h-3.5" strokeWidth={2.2} />
                  </button>
                  <button type="button" className="cl-rail-tool is-close" data-panel-close onClick={() => closePanel(true)} aria-label="패널 닫기" title="닫기 (Esc)">
                    <XIcon className="w-4 h-4" strokeWidth={2.4} />
                  </button>
                </span>
              </header>
              <div className="cl-rail-panel-body">{renderCard(id, () => closePanel(true))}</div>
            </section>
          );
        })}
      </div>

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

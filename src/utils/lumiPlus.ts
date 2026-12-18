/**
 * 🍡 루미 플러스 — 표정 반응 · 말풍선 · 옷차림 · 음성 안내 (AI 없음, 모두 정해진 규칙과 교사 문구)
 *  - 설정은 이 컴퓨터(localStorage)에만 저장돼요: 'lumi_plus_v1'
 *  - 다른 위젯은 lumiEvent()로 "무슨 일이 있었는지"만 알려 주고, 루미가 표정·말풍선으로 반응해요
 */
import { useSyncExternalStore } from 'react';
import { playSelectedChime } from './audio';
import type { ChimeSoundType } from '../types';

export type LumiOutfit = 'none' | 'spring' | 'summer' | 'autumn' | 'winter' | 'christmas' | 'headband' | 'pumpkin';
/** 예전 저장값 → 새 계절 복장 */
const LEGACY_OUTFIT: Record<string, LumiOutfit> = { scarf: 'winter', santa: 'christmas', blossom: 'spring', sunhat: 'summer' };
export type LumiOutfitMode = 'auto' | LumiOutfit;

export interface LumiPlusSettings {
  bubbles: { greeting: boolean; meal: boolean; dday: boolean; praise: boolean };
  phrases: {
    morning: string;
    lunch: string;
    afternoon: string;
    evening: string;
    /** {메뉴} 자리에 오늘 급식 메뉴가 들어가요 */
    meal: string;
    /** {행사} · {남은날} 자리가 바뀌어요 */
    dday: string;
    /** 줄마다 하나씩, {이름} 자리에 칭찬받은 학생·모둠 이름 */
    praise: string;
  };
  outfit: LumiOutfitMode;
  /** 운동회 날짜 (YYYY-MM-DD, 비우면 D-Day·일정 이름에서 '운동회·체육대회'를 찾아요) */
  sportsDay: string;
  voice: boolean;
  chime: boolean;
  chimeSound: ChimeSoundType;
}

export const DEFAULT_LUMI_PLUS: LumiPlusSettings = {
  bubbles: { greeting: true, meal: true, dday: true, praise: true },
  phrases: {
    morning: '좋은 아침이에요! 오늘도 반가워요 ☀️',
    lunch: '맛있는 점심시간이에요! 꼭꼭 씹어 먹어요 🍚',
    afternoon: '오후도 힘내요! 조금만 더 집중해 볼까요? 💪',
    evening: '오늘 하루도 수고 많았어요 🌙',
    meal: '오늘 급식은 {메뉴}예요! 😋',
    dday: '{행사}까지 {남은날} 남았어요! 📅',
    praise: '{이름}, 정말 멋져요! 👏\n{이름} 최고예요! 반짝반짝 ✨\n{이름} 덕분에 교실이 환해졌어요 🌟',
  },
  outfit: 'auto',
  sportsDay: '',
  voice: false,
  chime: true,
  chimeSound: 'bell_ding',
};

const KEY = 'lumi_plus_v1';
const EVT = 'classin:lumi-plus';
let mem: LumiPlusSettings = load();

function load(): LumiPlusSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_LUMI_PLUS;
    const p = JSON.parse(raw);
    if (p && typeof p.outfit === 'string' && LEGACY_OUTFIT[p.outfit]) p.outfit = LEGACY_OUTFIT[p.outfit];
    return {
      ...DEFAULT_LUMI_PLUS,
      ...p,
      bubbles: { ...DEFAULT_LUMI_PLUS.bubbles, ...(p.bubbles || {}) },
      phrases: { ...DEFAULT_LUMI_PLUS.phrases, ...(p.phrases || {}) },
    };
  } catch {
    return DEFAULT_LUMI_PLUS;
  }
}

export const getLumiPlus = () => mem;
export function setLumiPlus(next: LumiPlusSettings) {
  mem = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  window.dispatchEvent(new Event(EVT));
}
export function useLumiPlus(): [LumiPlusSettings, (p: Partial<LumiPlusSettings>) => void] {
  const s = useSyncExternalStore(
    (cb) => {
      const st = (e: StorageEvent) => {
        if (e.key === KEY) {
          mem = load();
          cb();
        }
      };
      window.addEventListener(EVT, cb);
      window.addEventListener('storage', st);
      return () => {
        window.removeEventListener(EVT, cb);
        window.removeEventListener('storage', st);
      };
    },
    () => mem,
    () => DEFAULT_LUMI_PLUS
  );
  return [s, (p) => setLumiPlus({ ...mem, ...p })];
}

// ── 사건 알리기 ────────────────────────────────────────────────────────────
export type LumiPlusEvent =
  | { type: 'attendance-done'; total?: number }
  | { type: 'timer-end'; label?: string }
  | { type: 'noise-loud' }
  | { type: 'noise-calm' }
  | { type: 'praise'; name: string; delta?: number };

export const LUMI_PLUS_EVENT = 'classin:lumi-event';
const lastAt: Record<string, number> = {};
/** 위젯 → 루미. 같은 종류는 3초 안에 한 번만 (타이머 여러 개가 동시에 끝나도 한 번) */
export function lumiEvent(ev: LumiPlusEvent) {
  const now = Date.now();
  if (lastAt[ev.type] && now - lastAt[ev.type] < 3000) return;
  lastAt[ev.type] = now;
  try {
    window.dispatchEvent(new CustomEvent(LUMI_PLUS_EVENT, { detail: ev }));
  } catch {}
}

// ── 음성 안내 ───────────────────────────────────────────────────────────────
/** 차임벨 → 짧은 음성 (둘 다 설정에서 켜고 끌 수 있어요). 이모지는 읽지 않아요. */
export function lumiAnnounce(text: string, opts: { chime?: boolean } = {}) {
  const s = mem;
  const wantChime = s.chime && opts.chime !== false;
  if (wantChime) {
    try {
      playSelectedChime(s.chimeSound);
    } catch {}
  }
  if (!s.voice) return;
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    const clean = text
      .replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, '')
      .replace(/[\[\]()]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 60);
    if (!clean) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = 'ko-KR';
    u.rate = 1.02;
    u.pitch = 1.25;
    const ko = synth.getVoices().find((v) => /ko/i.test(v.lang));
    if (ko) u.voice = ko;
    window.setTimeout(() => synth.speak(u), wantChime ? 900 : 0);
  } catch {}
}

// ── 시간대 인사 ─────────────────────────────────────────────────────────────
export type DaySlot = 'morning' | 'lunch' | 'afternoon' | 'evening';
export function daySlot(d = new Date()): DaySlot {
  const m = d.getHours() * 60 + d.getMinutes();
  if (m < 11 * 60 + 40) return 'morning';
  if (m < 13 * 60 + 20) return 'lunch';
  if (m < 17 * 60) return 'afternoon';
  return 'evening';
}

export const ymdLocal = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** 오늘 이미 보여 준 말풍선인지 (하루 한 번) */
export function onceToday(tag: string): boolean {
  const k = `lumi_plus_seen_${tag}`;
  try {
    if (localStorage.getItem(k) === ymdLocal()) return false;
    localStorage.setItem(k, ymdLocal());
  } catch {}
  return true;
}

// ── 급식 · D-Day 문구 ───────────────────────────────────────────────────────
export function todayMealText(): string | null {
  try {
    const c = JSON.parse(localStorage.getItem('class_school_meal_cache_v2') || 'null');
    const t = c?.today;
    if (!t || t.date !== ymdLocal() || !Array.isArray(t.menuItems) || !t.menuItems.length) return null;
    const names: string[] = t.menuItems
      .map((m: any) => String(m?.name || '').replace(/\([\d.\s]*\)|[\d.]+$/g, '').trim())
      .filter(Boolean)
      .slice(0, 4);
    return names.length ? names.join(', ') : null;
  } catch {
    return null;
  }
}

export function nearestDDay(fallback: { title: string; targetDate: string }[] = []): { title: string; days: number } | null {
  let list: { title: string; targetDate: string }[] = fallback;
  try {
    const saved = localStorage.getItem('class_dday_items');
    if (saved) list = JSON.parse(saved);
  } catch {}
  const today = new Date(ymdLocal() + 'T00:00:00');
  let best: { title: string; days: number } | null = null;
  for (const it of list || []) {
    if (!it?.targetDate) continue;
    const d = new Date(String(it.targetDate).slice(0, 10) + 'T00:00:00');
    const days = Math.round((d.getTime() - today.getTime()) / 86400000);
    if (days < 0) continue;
    if (!best || days < best.days) best = { title: it.title, days };
  }
  return best;
}

export const fill = (tpl: string, vars: Record<string, string>) =>
  tpl.replace(/\{(메뉴|행사|남은날|이름)\}/g, (_, k) => vars[k] ?? '');

export function pickPraise(name: string): string {
  const lines = mem.phrases.praise
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  const tpl = lines.length ? lines[Math.floor(Math.random() * lines.length)] : DEFAULT_LUMI_PLUS.phrases.praise.split('\n')[0];
  return fill(tpl, { 이름: name });
}

// ── 계절 · 행사 옷차림 ─────────────────────────────────────────────────────
export const OUTFITS: { id: LumiOutfit; label: string; emoji: string }[] = [
  { id: 'none', label: '옷 없음', emoji: '🍡' },
  { id: 'spring', label: '봄 (민트 가디건·벚꽃 핀)', emoji: '🌸' },
  { id: 'summer', label: '여름 (밀짚모자·선글라스)', emoji: '👒' },
  { id: 'autumn', label: '가을 (주황 목도리·단풍잎)', emoji: '🍁' },
  { id: 'winter', label: '겨울 (민트 목도리·귀마개)', emoji: '🧣' },
  { id: 'christmas', label: '크리스마스 (산타 모자)', emoji: '🎅' },
  { id: 'headband', label: '운동회 머리띠', emoji: '🏃' },
  { id: 'pumpkin', label: '핼러윈 호박', emoji: '🎃' },
];

function isSportsDay(d: Date, s: LumiPlusSettings): boolean {
  const ymd = ymdLocal(d);
  if (s.sportsDay && s.sportsDay === ymd) return true;
  try {
    const items = JSON.parse(localStorage.getItem('class_dday_items') || '[]');
    if (items.some((x: any) => /운동회|체육대회|체육 대회|스포츠 ?데이/.test(String(x?.title || '')) && String(x?.targetDate || '').slice(0, 10) === ymd)) return true;
  } catch {}
  return false;
}

/** 날짜에 맞는 옷: 운동회 > 크리스마스(12/15~12/25) > 계절 (봄 3~5월 · 여름 6~8월 · 가을 9~11월 · 겨울 12~2월) */
export function autoOutfit(d = new Date(), s: LumiPlusSettings = mem): LumiOutfit {
  if (s.outfit !== 'auto') return (LEGACY_OUTFIT[s.outfit as string] as LumiOutfit) || s.outfit;
  const m = d.getMonth() + 1;
  const day = d.getDate();
  if (isSportsDay(d, s)) return 'headband';
  if (m === 12 && day >= 15 && day <= 25) return 'christmas';
  if (m >= 3 && m <= 5) return 'spring';
  if (m >= 6 && m <= 8) return 'summer';
  if (m >= 9 && m <= 11) return 'autumn';
  return 'winter';
}

export function useLumiOutfit(): LumiOutfit {
  const [s] = useLumiPlus();
  return autoOutfit(new Date(), s);
}

/**
 * ⏱️ 루미 타이머 저장소 (v1.1.72)
 *  판서 모드의 루미 타이머를 화면(탭)과 상관없이 계속 흐르게 하려고 상태를 한곳에 모아요.
 *  - 판서 탭을 떠나도 끝나는 시각(endAt) 기준으로 계속 흘러가요
 *  - 끝나는 순간 소리 · 상태 변경은 여기 한 곳에서만 해요 (창이 닫혀 있어도)
 */
import { useEffect, useState } from 'react';
import { playTimerFinishAlarm } from './audio';
import { lumiEvent } from './lumiPlus';

export interface LumiTimerState {
  total: number; // 맞춘 시간(초)
  left: number; // 멈춰 있을 때 남은 시간(초)
  endAt: number | null; // 흐르는 중이면 끝나는 시각
  done: boolean;
}

const KEY = 'class_lumi_timer_v1';
const EVT = 'class-lumi-timer';
const DEFAULT: LumiTimerState = { total: 180, left: 180, endAt: null, done: false };

let mem: LumiTimerState = (() => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (v && typeof v.total === 'number') return { ...DEFAULT, ...v };
  } catch {
    /* 무시 */
  }
  return { ...DEFAULT };
})();

export const getLumiTimer = () => mem;
export function setLumiTimer(next: LumiTimerState) {
  mem = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* 무시 */
  }
  window.dispatchEvent(new Event(EVT));
  ensureTicker();
}
export const lumiLeft = (st: LumiTimerState, now = Date.now()) => (st.endAt !== null ? Math.max(0, (st.endAt - now) / 1000) : st.left);

// 끝 감지: 흐르는 동안에만 도는 하나의 타이머
let ticker = 0;
function ensureTicker() {
  if (mem.endAt === null) {
    if (ticker) {
      window.clearInterval(ticker);
      ticker = 0;
    }
    return;
  }
  if (ticker) return;
  ticker = window.setInterval(() => {
    if (mem.endAt === null) return ensureTicker();
    if (Date.now() >= mem.endAt) {
      setLumiTimer({ ...mem, left: 0, endAt: null, done: true });
      lumiEvent({ type: 'timer-end', label: '루미 타이머가' });
      try {
        playTimerFinishAlarm('standard');
      } catch {
        /* 무시 */
      }
    }
  }, 250);
}
// 앱을 다시 열었을 때: 이미 지난 타이머는 끝난 상태로
if (typeof window !== 'undefined') {
  if (mem.endAt !== null && Date.now() >= mem.endAt) mem = { ...mem, left: 0, endAt: null, done: true };
  ensureTicker();
}

export function useLumiTimer(): LumiTimerState {
  const [v, setV] = useState(mem);
  useEffect(() => {
    const re = () => setV(mem);
    window.addEventListener(EVT, re);
    return () => window.removeEventListener(EVT, re);
  }, []);
  return v;
}

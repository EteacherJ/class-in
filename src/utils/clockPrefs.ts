/**
 * ⏰ 헤더 시계 표시 설정 (이 컴퓨터에 저장)
 *  - candybar: 숫자 아래 날짜·요일·주차 캔디바 보이기 (기본 켬)
 */
import { useSyncExternalStore } from 'react';

const KEY = 'class_clock_candybar';
const EVT = 'classin:clock-prefs';

export const getClockCandybar = () => {
  try {
    return localStorage.getItem(KEY) !== 'false';
  } catch {
    return true;
  }
};
export function setClockCandybar(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? 'true' : 'false');
  } catch {}
  window.dispatchEvent(new Event(EVT));
}
export function useClockCandybar(): [boolean, (v: boolean) => void] {
  const v = useSyncExternalStore(
    (cb) => {
      const st = (e: StorageEvent) => e.key === KEY && cb();
      window.addEventListener(EVT, cb);
      window.addEventListener('storage', st);
      return () => {
        window.removeEventListener(EVT, cb);
        window.removeEventListener('storage', st);
      };
    },
    getClockCandybar,
    () => true
  );
  return [v, setClockCandybar];
}

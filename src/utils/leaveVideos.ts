/**
 * 🎬 퇴근 영상 — 계절·날씨에 맞는 영상 고르기
 *  - 우선순위: 비(뇌우 포함) → 비 영상 / 눈 → 겨울 눈 영상 / 그 밖(맑음·흐림·날씨 모름) → 계절 기본 영상
 *  - 겨울의 기본 영상은 '겨울 눈' 영상이에요 (겨울 영상이 하나라서)
 *  - 영상 파일은 public/leave-videos/ 에 있어요 (앱 안에 함께 들어가요)
 */
export type LeaveVideoId = 'spring' | 'summer' | 'autumn' | 'winter' | 'rain';
export type LeaveSeason = '봄' | '여름' | '가을' | '겨울';

export const LEAVE_VIDEOS: Record<LeaveVideoId, { file: string; label: string; emoji: string }> = {
  spring: { file: 'class-in-spring-sunny-leaving.mp4', label: '봄 맑음', emoji: '🌸' },
  summer: { file: 'class-in-summer-sunny-leaving-lookback.mp4', label: '여름 맑음', emoji: '🌻' },
  autumn: { file: 'class-in-autumn-sunny-leaving.mp4', label: '가을 맑음', emoji: '🍁' },
  winter: { file: 'class-in-winter-snow-leaving-lookback.mp4', label: '겨울 눈', emoji: '❄️' },
  rain: { file: 'class-in-rainy-leaving-lookback.mp4', label: '비', emoji: '🌧️' },
};
export const LEAVE_VIDEO_IDS = Object.keys(LEAVE_VIDEOS) as LeaveVideoId[];

export const leaveVideoSrc = (id: LeaveVideoId) => `${import.meta.env.BASE_URL || './'}leave-videos/${LEAVE_VIDEOS[id].file}`;

/** 3~5월 봄 · 6~8월 여름 · 9~11월 가을 · 12~2월 겨울 */
export function seasonOfMonth(m: number): LeaveSeason {
  if (m >= 3 && m <= 5) return '봄';
  if (m >= 6 && m <= 8) return '여름';
  if (m >= 9 && m <= 11) return '가을';
  return '겨울';
}
const SEASON_VIDEO: Record<LeaveSeason, LeaveVideoId> = { 봄: 'spring', 여름: 'summer', 가을: 'autumn', 겨울: 'winter' };

export type LeaveWeather = 'rain' | 'snow' | 'clear' | null;

/** 헤더가 받아 둔 실제 날씨 (못 받아온 임시 값이면 null = 날씨 모름) */
export function readLeaveWeather(): LeaveWeather {
  try {
    const w = JSON.parse(localStorage.getItem('smart_dashboard_realtime_weather') || 'null');
    if (!w || w.isFallback || !w.weatherType) return null;
    const t = String(w.weatherType);
    if (t === 'rain' || t === 'thunder' || /비|소나기|뇌우|천둥/.test(String(w.statusText || ''))) return 'rain';
    if (t === 'snow' || /눈/.test(String(w.statusText || ''))) return 'snow';
    return 'clear';
  } catch {
    return null;
  }
}

export function pickLeaveVideo(date: Date, weather: LeaveWeather): { id: LeaveVideoId; reason: string } {
  const season = seasonOfMonth(date.getMonth() + 1);
  if (weather === 'rain') return { id: 'rain', reason: '오늘 비' };
  if (weather === 'snow') return { id: 'winter', reason: '오늘 눈' };
  return { id: SEASON_VIDEO[season], reason: weather === null ? `${season} 기본 (날씨 모름)` : `${season} 맑음` };
}

/** 퇴근 영상 켜기/끄기 (끄면 예전 수채화 퇴근 장면) */
const KEY = 'class_leave_video_enabled';
export const isLeaveVideoEnabled = () => {
  try {
    return localStorage.getItem(KEY) !== 'false';
  } catch {
    return true;
  }
};
export const setLeaveVideoEnabled = (v: boolean) => {
  try {
    localStorage.setItem(KEY, v ? 'true' : 'false');
  } catch {}
};

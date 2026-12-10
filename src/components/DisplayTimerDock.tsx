/**
 * ⏱️ 보조화면 미니 타이머 (v1.1.72)
 *  타이머가 흐르는 중에 다른 탭으로 옮기면, 오른쪽 아래에 작은 창으로
 *  "어떤 타이머인지 · 남은 시간"을 보여 줘요. 그 타이머가 있는 탭으로 돌아가면 사라져요.
 *  누르면 그 탭으로 바로 돌아가요.
 */
import React, { useEffect, useState } from 'react';
import { useSeq, position } from '../utils/seqTimer';
import { useLumiTimer, lumiLeft } from '../utils/lumiTimer';

type Kind = 'timer' | 'stopwatch' | 'seq';
export interface DockProps {
  activeTab: string;
  timerKind: Kind;
  countdown: { sec: number; running: boolean };
  stopwatch: { running: boolean; elapsedMs: () => number };
  breakTimer: { sec: number; running: boolean };
  cleanTimer: { sec: number; running: boolean };
  onGo: (tab: string, kind?: Kind) => void;
}

const mmss = (sec: number) => {
  const s = Math.max(0, Math.ceil(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const p = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(s % 60)}` : `${p(m)}:${p(s % 60)}`;
};

export const DisplayTimerDock: React.FC<DockProps> = ({ activeTab, timerKind, countdown, stopwatch, breakTimer, cleanTimer, onGo }) => {
  const seq = useSeq();
  const lumi = useLumiTimer();
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 250);
    return () => window.clearInterval(id);
  }, []);

  const items: { key: string; tab: string; kind?: Kind; icon: string; label: string; time: string; hot?: boolean }[] = [];
  const onTimerTab = (k: Kind) => activeTab === 'timer' && timerKind === k;

  if (countdown.running && countdown.sec > 0 && !onTimerTab('timer'))
    items.push({ key: 'cd', tab: 'timer', kind: 'timer', icon: '⏱️', label: '타이머', time: mmss(countdown.sec), hot: countdown.sec <= 10 });
  if (stopwatch.running && !onTimerTab('stopwatch'))
    items.push({ key: 'sw', tab: 'timer', kind: 'stopwatch', icon: '⏲️', label: '스톱워치', time: mmss(stopwatch.elapsedMs() / 1000) });
  if (seq.running && !seq.done && !onTimerTab('seq')) {
    const pos = position(seq);
    if (pos.idx < seq.stages.length) {
      const stg = seq.stages[pos.idx];
      items.push({ key: 'seq', tab: 'timer', kind: 'seq', icon: stg.emoji || '🪜', label: `순차 · ${stg.name}`, time: mmss(pos.remainMs / 1000), hot: pos.remainMs <= 10000 });
    }
  }
  if (breakTimer.running && breakTimer.sec > 0 && activeTab !== 'break')
    items.push({ key: 'br', tab: 'break', icon: '☕', label: '쉬는 시간', time: mmss(breakTimer.sec), hot: breakTimer.sec <= 60 });
  if (cleanTimer.running && cleanTimer.sec > 0 && activeTab !== 'clean')
    items.push({ key: 'cl', tab: 'clean', icon: '🧹', label: '청소·종례', time: mmss(cleanTimer.sec), hot: cleanTimer.sec <= 30 });
  if (lumi.endAt !== null && activeTab !== 'drawing') {
    const l = lumiLeft(lumi);
    items.push({ key: 'lumi', tab: 'drawing', icon: '✏️', label: '판서 · 루미 타이머', time: mmss(l), hot: l <= 10 });
  }

  if (items.length === 0) return null;
  return (
    <div className="dm-tdock" role="status" aria-live="polite" data-dm-timer-dock>
      {items.map((it) => (
        <button
          key={it.key}
          type="button"
          className={`dm-tdock-item ${it.hot ? 'is-hot' : ''}`}
          onClick={() => onGo(it.tab, it.kind)}
          title={`${it.label} 화면으로 돌아가기`}
          data-dm-tdock-item={it.key}
        >
          <span className="dm-tdock-ic" aria-hidden>
            {it.icon}
          </span>
          <span className="dm-tdock-label">{it.label}</span>
          <b className="dm-tdock-time">{it.time}</b>
        </button>
      ))}
    </div>
  );
};

export default DisplayTimerDock;

/**
 * ⏱️ 판서 모드 루미 타이머 팝업 (v1.1.71)
 *  - 판서 툴바의 [타이머]를 누르면 판서 위에 떠 있는 작은 창으로 열려요 (끌어서 옮기기)
 *  - 루미가 시간 고리 안에 들어 있고, 남은 시간에 따라 표정과 말풍선이 바뀌어요
 *  - [_]로 작게 접으면 시간만 보이는 알약 모양이 되고, 타이머는 계속 흘러가요
 */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Minus, Play, Pause, RotateCcw, X, Plus } from 'lucide-react';
import { MochiBody, useMochiTint, type MochiFace } from './MochiCharacter';
import { playTimerFinishAlarm } from '../utils/audio';

const PRESETS = [1, 3, 5, 10];
const fmt = (sec: number) => {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

export const LumiTimerPopup: React.FC<{ onClose: () => void }> = (props) => createPortal(<LumiTimerInner {...props} />, document.body);

const LumiTimerInner: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [tint] = useMochiTint();
  const [total, setTotal] = useState(180);
  const [left, setLeft] = useState(180);
  const [endAt, setEndAt] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const [mini, setMini] = useState(false);
  const [pos, setPos] = useState(() => ({ x: Math.max(16, window.innerWidth - 340), y: Math.min(180, Math.max(16, window.innerHeight - 480)) }));
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);
  const running = endAt !== null;

  // 시간 흐름: 끝나는 시각을 기준으로 계산해서 창이 가려져도 정확해요
  useEffect(() => {
    if (endAt === null) return;
    const tick = () => {
      const l = (endAt - Date.now()) / 1000;
      if (l <= 0) {
        setLeft(0);
        setEndAt(null);
        setDone(true);
        setMini(false);
        try {
          playTimerFinishAlarm('standard');
        } catch {}
      } else setLeft(l);
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [endAt]);

  const setMinutes = (m: number) => {
    const sec = Math.max(10, Math.min(99 * 60, Math.round(m * 60)));
    setTotal(sec);
    setLeft(sec);
    setDone(false);
    if (running) setEndAt(Date.now() + sec * 1000);
  };
  const addSec = (d: number) => {
    const nl = Math.max(10, Math.min(99 * 60, Math.ceil(left) + d));
    setLeft(nl);
    setTotal((t) => Math.max(t, nl));
    setDone(false);
    if (running) setEndAt(Date.now() + nl * 1000);
  };
  const toggle = () => {
    if (running) {
      setEndAt(null);
      return;
    }
    if (done || left <= 0) {
      setLeft(total);
      setDone(false);
      setEndAt(Date.now() + total * 1000);
      return;
    }
    setEndAt(Date.now() + left * 1000);
  };
  const reset = () => {
    setEndAt(null);
    setLeft(total);
    setDone(false);
  };

  // 끌어서 옮기기
  const onDragStart = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragRef.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onDragMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const w = mini ? 200 : 300;
    setPos({ x: Math.min(window.innerWidth - w + 40, Math.max(-40, e.clientX - d.dx)), y: Math.min(window.innerHeight - 60, Math.max(0, e.clientY - d.dy)) });
  };
  const onDragEnd = () => {
    dragRef.current = null;
  };

  const ratio = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
  const urgentAt = total >= 180 ? 60 : Math.max(10, Math.round(total * 0.2));
  const urgent = running && left <= urgentAt;
  const face: MochiFace = done ? 'excited' : urgent ? 'surprised' : running ? (left / total > 0.5 ? 'happy' : 'serious') : 'normal';
  const bubble = done
    ? '끝! 모두 잘했어요 🎉'
    : running
      ? urgent
        ? left <= 10
          ? '곧 끝나요! 마무리해요'
          : urgentAt >= 60
            ? '1분 남았어요! 서둘러요'
            : '조금 남았어요! 서둘러요'
        : '집중 시간이에요 💪'
      : left < total
        ? '잠깐 멈췄어요'
        : '몇 분 동안 할까요?';
  const R = 74;
  const C = 2 * Math.PI * R;

  if (mini) {
    return (
      <div
        className={`lumi-timer is-mini ${urgent ? 'is-urgent' : ''} ${done ? 'is-done' : ''}`}
        style={{ left: pos.x, top: pos.y }}
        onPointerDown={onDragStart}
        onPointerMove={onDragMove}
        onPointerUp={onDragEnd}
        data-lumi-timer="mini"
      >
        <span className="lt-mini-face">
          <MochiBody face={face} tint={tint} glow="low" className="w-full h-full" />
        </span>
        <b className="lt-mini-time">{fmt(left)}</b>
        <button type="button" className="lt-ic" onClick={toggle} title={running ? '잠깐 멈추기' : '시작'} aria-label={running ? '잠깐 멈추기' : '시작'}>
          {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
        </button>
        <button type="button" className="lt-ic" onClick={() => setMini(false)} title="크게 보기" aria-label="크게 보기">
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div
      className={`lumi-timer ${urgent ? 'is-urgent' : ''} ${done ? 'is-done' : ''} ${running ? 'is-running' : ''}`}
      style={{ left: pos.x, top: pos.y }}
      role="dialog"
      aria-label="루미 타이머"
      data-lumi-timer="full"
    >
      <div className="lt-head" onPointerDown={onDragStart} onPointerMove={onDragMove} onPointerUp={onDragEnd} title="끌어서 옮기기">
        <span className="lt-title">⏱️ 루미 타이머</span>
        <button type="button" className="lt-ic" onClick={() => setMini(true)} title="작게 접기 (타이머는 계속 흘러가요)" aria-label="작게 접기">
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button type="button" className="lt-ic" onClick={onClose} title="타이머 닫기" aria-label="타이머 닫기">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="lt-bubble" data-lt-bubble>
        {bubble}
      </div>

      <div className="lt-stage">
        <svg className="lt-ring" viewBox="0 0 172 172" aria-hidden>
          <circle cx="86" cy="86" r={R} className="lt-ring-bg" />
          <circle cx="86" cy="86" r={R} className="lt-ring-fg" strokeDasharray={C} strokeDashoffset={C * (1 - ratio)} transform="rotate(-90 86 86)" />
        </svg>
        <div className={`lt-lumi ${running ? 'is-bob' : ''} ${done ? 'is-jump' : ''}`}>
          <MochiBody face={face} tint={tint} glow={done ? 'high' : 'low'} speaking={running && urgent} className="w-full h-full" />
        </div>
      </div>

      <div className="lt-time" data-lt-time>
        {fmt(left)}
      </div>

      <div className="lt-adjust">
        <button type="button" onClick={() => addSec(-60)} disabled={left <= 70} title="1분 빼기">
          −1분
        </button>
        {PRESETS.map((m) => (
          <button key={m} type="button" className={total === m * 60 ? 'is-on' : ''} onClick={() => setMinutes(m)} title={`${m}분으로 맞추기`}>
            {m}분
          </button>
        ))}
        <button type="button" onClick={() => addSec(60)} title="1분 더하기">
          +1분
        </button>
      </div>

      <div className="lt-actions">
        <button type="button" className="lt-reset" onClick={reset} title="처음으로" aria-label="처음으로">
          <RotateCcw className="w-4 h-4" />
        </button>
        <button type="button" className="lt-go" onClick={toggle} data-lt-go>
          {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          <span>{running ? '잠깐 멈추기' : done ? '다시 시작' : left < total ? '이어서' : '시작'}</span>
        </button>
      </div>
    </div>
  );
};

export default LumiTimerPopup;

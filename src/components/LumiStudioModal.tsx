import React, { useState } from 'react';
import { X } from 'lucide-react';
import { MochiBody, useMochiTint, type MochiFace } from './MochiCharacter';
import {
  useLumiPlus,
  autoOutfit,
  OUTFITS,
  DEFAULT_LUMI_PLUS,
  lumiAnnounce,
  fill,
  pickPraise,
  todayMealText,
  nearestDDay,
  type LumiOutfitMode,
  type LumiPlusSettings,
} from '../utils/lumiPlus';
import type { ChimeSoundType } from '../types';

/**
 * 🧣 루미 꾸미기 — 옷차림 · 말풍선 문구 · 차임벨/음성 안내
 * (AI 대화 없음: 교사가 정한 문구만 말해요)
 */
const CHIMES: { id: ChimeSoundType; label: string }[] = [
  { id: 'bell_ding', label: '띵동 벨' },
  { id: 'xylophone', label: '실로폰' },
  { id: 'marimba', label: '마림바' },
  { id: 'music_box', label: '오르골' },
  { id: 'school_4tone', label: '학교 4음' },
];

const PHRASE_FIELDS: { key: keyof LumiPlusSettings['phrases']; label: string; hint?: string; multi?: boolean; bubble?: keyof LumiPlusSettings['bubbles'] }[] = [
  { key: 'morning', label: '🌅 아침 인사 (~11:40)', bubble: 'greeting' },
  { key: 'lunch', label: '🍚 점심 인사 (~13:20)', bubble: 'greeting' },
  { key: 'afternoon', label: '☀️ 오후 인사 (~17:00)', bubble: 'greeting' },
  { key: 'evening', label: '🌙 저녁 인사', bubble: 'greeting' },
  { key: 'meal', label: '🍱 급식 소개', hint: '{메뉴} 자리에 오늘 메뉴가 들어가요', bubble: 'meal' },
  { key: 'dday', label: '📅 D-Day 안내', hint: '{행사} · {남은날} 자리가 바뀌어요 (30일 안의 가장 가까운 D-Day)', bubble: 'dday' },
  { key: 'praise', label: '👏 칭찬 문구', hint: '한 줄에 하나씩 · {이름} 자리에 칭찬받은 학생(모둠) 이름', multi: true, bubble: 'praise' },
];

const say = (message: string, expression: string = 'happy') =>
  window.dispatchEvent(new CustomEvent('ttime-lumi-trigger', { detail: { type: 'custom', message, expression } }));

export const LumiStudioModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [s, patch] = useLumiPlus();
  const [tint] = useMochiTint();
  const [face, setFace] = useState<MochiFace>('normal');
  const wear = autoOutfit(new Date(), s);
  const setPhrase = (k: keyof LumiPlusSettings['phrases'], v: string) => patch({ phrases: { ...s.phrases, [k]: v } });
  const setBubble = (k: keyof LumiPlusSettings['bubbles'], v: boolean) => patch({ bubbles: { ...s.bubbles, [k]: v } });

  const preview = (key: keyof LumiPlusSettings['phrases']) => {
    let msg = s.phrases[key];
    if (key === 'meal') msg = fill(msg, { 메뉴: todayMealText() || '김치볶음밥, 계란국, 깍두기' });
    if (key === 'dday') {
      const d = nearestDDay();
      msg = fill(msg, { 행사: d?.title || '겨울방학', 남은날: d ? (d.days === 0 ? '오늘 (D-Day)' : `${d.days}일`) : '7일' });
    }
    if (key === 'praise') msg = pickPraise('김루미');
    say(msg);
    lumiAnnounce(msg);
  };

  return (
    <div data-teacher-only="true" data-lumi-studio className="teacher-only-layer fixed inset-0 z-[10050] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="루미 꾸미기"
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#0c1424] rounded-3xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-2xl relative text-slate-800 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" onClick={onClose} className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer" aria-label="닫기">
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-4 mb-5">
          <div className="w-24 h-24 shrink-0" data-lumi-studio-preview={wear}>
            <MochiBody face={face} tint={tint} outfit={wear} className="w-full h-full overflow-visible" />
          </div>
          <div className="min-w-0">
            <h3 className="text-lg font-black">루미 꾸미기</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">옷차림 · 말풍선 문구 · 차임벨과 음성 안내를 정해요. 이 컴퓨터에 저장돼요.</p>
            <div className="flex flex-wrap gap-1 mt-2">
              {(['normal', 'happy', 'excited', 'surprised', 'shush', 'love', 'dizzy'] as MochiFace[]).map((f) => (
                <button key={f} type="button" onClick={() => setFace(f)} className={`px-2 py-0.5 rounded-full text-[11px] font-bold border cursor-pointer ${face === f ? 'bg-slate-800 text-white border-slate-800' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'}`} aria-pressed={face === f}>
                  {{ normal: '🙂 기본', happy: '😊 기쁨', excited: '🤩 신남', surprised: '😮 알림', shush: '🤫 조용히', love: '🥰 칭찬', dizzy: '🌀 어질' }[f as string]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 옷차림 */}
        <section className="mb-5">
          <h4 className="text-sm font-black mb-2">🧣 계절·행사 옷차림</h4>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
            {([{ id: 'auto', label: '자동', emoji: '📅' }, ...OUTFITS] as { id: LumiOutfitMode; label: string; emoji: string }[]).map((o) => (
              <button
                key={o.id}
                type="button"
                data-lumi-outfit-btn={o.id}
                aria-pressed={s.outfit === o.id}
                onClick={() => patch({ outfit: o.id })}
                className={`flex flex-col items-center gap-0.5 p-2 rounded-xl border text-[11px] font-bold cursor-pointer ${s.outfit === o.id ? 'border-pink-400 bg-pink-50 dark:bg-pink-950/40 text-pink-700 dark:text-pink-300' : 'border-slate-200 dark:border-slate-700'}`}
              >
                <span className="text-lg" aria-hidden>{o.emoji}</span>
                {o.label}
                {s.outfit === o.id && <span className="sr-only">(선택됨)</span>}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-slate-500 mt-1.5">
            자동: 봄(3~5월) 민트 가디건·벚꽃 핀 · 여름(6~8월) 밀짚모자·선글라스 · 가을(9~11월) 주황 목도리·단풍잎 · 겨울(12~2월) 민트 목도리·귀마개 · 크리스마스(12/15~25) 산타 모자 · 운동회 날 머리띠. 지금은{' '}
            <b>{OUTFITS.find((o) => o.id === wear)?.label}</b>
          </p>
          <label className="flex items-center gap-2 mt-2 text-xs font-bold">
            🏃 운동회 날짜
            <input type="date" value={s.sportsDay} onChange={(e) => patch({ sportsDay: e.target.value })} className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            <span className="font-normal text-slate-500">(비우면 D-Day 이름의 '운동회·체육대회'로 찾아요)</span>
          </label>
        </section>

        {/* 말풍선 */}
        <section className="mb-5">
          <h4 className="text-sm font-black mb-2">💬 말풍선 (하루 한 번씩, 순서대로)</h4>
          <div className="flex flex-wrap gap-2 mb-3">
            {([
              ['greeting', '시간대 인사'],
              ['meal', '급식 소개'],
              ['dday', 'D-Day 안내'],
              ['praise', '칭찬 문구'],
            ] as [keyof LumiPlusSettings['bubbles'], string][]).map(([k, label]) => (
              <label key={k} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer">
                <input type="checkbox" checked={s.bubbles[k]} onChange={(e) => setBubble(k, e.target.checked)} data-lumi-bubble-toggle={k} />
                {label} {s.bubbles[k] ? '켬' : '끔'}
              </label>
            ))}
          </div>
          <div className="space-y-2.5">
            {PHRASE_FIELDS.map((f) => (
              <div key={f.key} className={s.bubbles[f.bubble!] ? '' : 'opacity-50'}>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label htmlFor={`lumi-ph-${f.key}`} className="text-xs font-bold">
                    {f.label}
                  </label>
                  <button type="button" onClick={() => preview(f.key)} className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 cursor-pointer" data-lumi-preview={f.key}>
                    ▶ 루미가 말하기
                  </button>
                </div>
                {f.multi ? (
                  <textarea id={`lumi-ph-${f.key}`} rows={3} value={s.phrases[f.key]} onChange={(e) => setPhrase(f.key, e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
                ) : (
                  <input id={`lumi-ph-${f.key}`} type="text" value={s.phrases[f.key]} onChange={(e) => setPhrase(f.key, e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
                )}
                {f.hint && <p className="text-[11px] text-slate-500 mt-0.5">{f.hint}</p>}
              </div>
            ))}
          </div>
        </section>

        {/* 음성 안내 */}
        <section className="mb-4">
          <h4 className="text-sm font-black mb-2">🔔 차임벨 · 음성 안내</h4>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer">
              <input type="checkbox" checked={s.chime} onChange={(e) => patch({ chime: e.target.checked })} data-lumi-chime-toggle />
              차임벨 {s.chime ? '켬' : '끔'}
            </label>
            <select value={s.chimeSound} onChange={(e) => patch({ chimeSound: e.target.value as ChimeSoundType })} className="px-2 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold" aria-label="차임벨 소리">
              {CHIMES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer">
              <input type="checkbox" checked={s.voice} onChange={(e) => patch({ voice: e.target.checked })} data-lumi-voice-toggle />
              🗣️ 음성 안내 {s.voice ? '켬' : '끔'}
            </label>
            <button type="button" onClick={() => lumiAnnounce('안녕하세요! 루미예요. 오늘도 즐거운 하루 보내요.')} className="px-2.5 py-1.5 rounded-xl bg-slate-800 text-white text-xs font-bold cursor-pointer">
              ▶ 들어보기
            </button>
          </div>
          <p className="text-[11px] text-slate-500 mt-1.5">출결 완료 · 타이머 종료 · 소음 · 칭찬 · 첫 인사 때 차임벨 뒤에 짧게 말해요. 음성은 컴퓨터에 깔린 한국어 목소리를 써요.</p>
        </section>

        <div className="flex justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={() => window.confirm('루미 꾸미기 설정을 처음 상태로 되돌릴까요?') && patch({ ...DEFAULT_LUMI_PLUS })} className="px-3 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            ↺ 처음 문구로
          </button>
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-pink-500 hover:bg-pink-600 text-white text-xs font-black cursor-pointer" data-lumi-studio-done>
            다 했어요
          </button>
        </div>
      </div>
    </div>
  );
};

export default LumiStudioModal;

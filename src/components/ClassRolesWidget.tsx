import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Sparkles,
  Shuffle,
  Settings,
  Printer,
  Calendar,
  Award,
  CheckCircle2,
  Sliders,
  X,
  Check,
  ClipboardCheck,
  Monitor,
} from 'lucide-react';
import { ClassRole, Student, RolePeriodInfo } from '../types';
import { WidgetMoreMenu } from './WidgetMoreMenu';
import { isCheckDay, isStrictRole, scheduleLabel, WEEK_DAYS } from '../utils/roleSchedule';


interface ClassRolesWidgetProps {
  roles: ClassRole[];
  onUpdateRoles?: (newRoles: ClassRole[]) => void;
  students: Student[];
  periodInfo: RolePeriodInfo;
  onOpenRolesModal: (initialTab?: 'roles' | 'assign' | 'eval' | 'daily' | 'print' | 'settings') => void;
  onAutoAssign: (smart: boolean) => void;
  onOpenStudentDisplay?: (tab: 'roles') => void;
  onShowToast: (msg: string) => void;
}

export const ClassRolesWidget: React.FC<ClassRolesWidgetProps> = ({
  roles,
  onUpdateRoles,
  students,
  periodInfo,
  onOpenRolesModal,
  onAutoAssign,
  onOpenStudentDisplay,
  onShowToast,
}) => {
  // Statistics
  const assignedStudentIds = new Set(roles.flatMap((r) => r.currentStudentIds));
  const totalStudents = students.length;
  const assignedCount = assignedStudentIds.size;
  const unassignedCount = Math.max(0, totalStudents - assignedCount);
  const assignPercent = totalStudents > 0 ? Math.round((assignedCount / totalStudents) * 100) : 0;

  // 📅 오늘 요일 식별 ('월' ~ '금')
  const getTodayDayName = (): '월' | '화' | '수' | '목' | '금' => {
    const d = new Date().getDay();
    if (d === 1) return '월';
    if (d === 2) return '화';
    if (d === 3) return '수';
    if (d === 4) return '목';
    if (d === 5) return '금';
    return '월';
  };
  const todayDayName = getTodayDayName();
  const todayFull = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();
  const isWeekday = new Date().getDay() >= 1 && new Date().getDay() <= 5;
  const checksToday = (r: ClassRole) => isWeekday && (WEEK_DAYS as string[]).includes(todayDayName) && isCheckDay(r, todayDayName as any, todayFull);

  // 🔄 일일 실천 기록 상태 (보조화면 및 모달 양방향 실시간 동기화)
  const [dailyChecks, setDailyChecks] = useState<Record<string, Record<string, 'O' | '△' | 'X'>>>(() => {
    try {
      const saved = localStorage.getItem('class_roles_daily_checks');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // 📡 실시간 동기화 리스너 (BroadcastChannel + storage + CustomEvent)
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        channel = new BroadcastChannel('class_display_sync_channel');
        channel.onmessage = (event) => {
          if (event.data?.type === 'UPDATE_ROLES_DATA') {
            if (Array.isArray(event.data.roles) && onUpdateRoles) {
              onUpdateRoles(event.data.roles);
            }
            if (event.data.dailyChecks) {
              setDailyChecks(event.data.dailyChecks);
            } else {
              try {
                const saved = localStorage.getItem('class_roles_daily_checks');
                if (saved) setDailyChecks(JSON.parse(saved));
              } catch {}
            }
          }
        };
      }
    } catch {}

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'class_roles_daily_checks' && e.newValue) {
        try {
          setDailyChecks(JSON.parse(e.newValue));
        } catch {}
      }
      if (e.key === 'class_dashboard_roles' && e.newValue && onUpdateRoles) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) onUpdateRoles(parsed);
        } catch {}
      }
    };

    const handleCustomSync = (e: any) => {
      if (e.detail?.dailyChecks) {
        setDailyChecks(e.detail.dailyChecks);
      }
      if (Array.isArray(e.detail?.roles) && onUpdateRoles) {
        onUpdateRoles(e.detail.roles);
      }
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('class_roles_updated', handleCustomSync as EventListener);

    return () => {
      try { channel?.close(); } catch {}
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('class_roles_updated', handleCustomSync as EventListener);
    };
  }, [onUpdateRoles]);

  // 오늘 실천 완료 학생 수 계산
  const todayCompletedCount = roles.reduce((acc, r) => {
    return (
      acc +
      r.currentStudentIds.filter((sid) => {
        const check = dailyChecks[sid]?.[todayDayName];
        return check === 'O' || (check !== 'X' && r.performanceScores?.[sid] === 100);
      }).length
    );
  }, 0);

  // Selected role for quick performance evaluation popup (요구사항 9)
  const [evalRole, setEvalRole] = useState<ClassRole | null>(null);

  // 1인 1역 학생 클릭 시 오늘 실천 완료(O) / 미실천(X) 토글 및 전체 동기화
  const handleToggleStudentRoleCheck = (roleId: string, studentId: number) => {
    const targetRole = roles.find((r) => r.id === roleId);
    const checkVal = dailyChecks[studentId]?.[todayDayName];
    const isCurrentlyDone = checkVal === 'O' || (checkVal !== 'X' && targetRole?.performanceScores?.[studentId] === 100);
    const nextIsCompleted = !isCurrentlyDone;
    const nextScore = nextIsCompleted ? 100 : 40;
    const nextCheck: 'O' | 'X' = nextIsCompleted ? 'O' : 'X';

    const updatedRoles = roles.map((r) => {
      if (r.id === roleId) {
        return {
          ...r,
          performanceScores: {
            ...(r.performanceScores || {}),
            [studentId]: nextScore,
          },
        };
      }
      return r;
    });

    if (onUpdateRoles) onUpdateRoles(updatedRoles);
    try {
      localStorage.setItem('class_dashboard_roles', JSON.stringify(updatedRoles));
    } catch {}

    const updatedDailyChecks: Record<string, Record<string, 'O' | '△' | 'X'>> = {
      ...dailyChecks,
      [studentId]: {
        ...(dailyChecks[studentId] || {}),
        [todayDayName]: nextCheck,
      },
    };
    setDailyChecks(updatedDailyChecks);
    try {
      localStorage.setItem('class_roles_daily_checks', JSON.stringify(updatedDailyChecks));
    } catch {}

    // 📡 BroadcastChannel 전송 (위젯/보조화면/모달 실시간 동기화)
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        const ch = new BroadcastChannel('class_display_sync_channel');
        ch.postMessage({
          type: 'UPDATE_ROLES_DATA',
          roles: updatedRoles,
          dailyChecks: updatedDailyChecks,
          studentId,
          day: todayDayName,
          isCompleted: nextIsCompleted,
        });
        setTimeout(() => { try { ch.close(); } catch {} }, 1000);
      }
      window.dispatchEvent(new CustomEvent('class_roles_updated', {
        detail: { roles: updatedRoles, dailyChecks: updatedDailyChecks, studentId, day: todayDayName, isCompleted: nextIsCompleted }
      }));
      window.dispatchEvent(new Event('storage'));
    } catch {}

    const st = students.find((s) => s.id === studentId);
    onShowToast(`${st?.name || '학생'} (${todayDayName}요일): ${nextIsCompleted ? '👏 실천 완료 (O)' : '미실천 (X)'}`);
  };

  const handleUpdateStudentPerformance = (roleId: string, studentId: number, score: number) => {
    if (!onUpdateRoles) return;
    const updated = roles.map((r) => {
      if (r.id === roleId) {
        return {
          ...r,
          performanceScores: {
            ...(r.performanceScores || {}),
            [studentId]: score,
          },
        };
      }
      return r;
    });
    onUpdateRoles(updated);
    if (evalRole && evalRole.id === roleId) {
      setEvalRole({
        ...evalRole,
        performanceScores: {
          ...(evalRole.performanceScores || {}),
          [studentId]: score,
        },
      });
    }
    onShowToast(`🎯 실천 수준이 ${score}점으로 반영되었습니다.`);
  };

  return (
    <div className="wg-shell w-full h-full p-4 sm:p-5 flex flex-col relative group">
      {/* Header — v1.1.65: 공통 머리 (주요 버튼 1개 + ⋯) */}
      <div className="wg-head">
        <div className="wg-ic" aria-hidden>
          <Sparkles className="w-4 h-4" />
        </div>
        <div className="wg-titles">
          <h3 className="wg-title">1인 1역</h3>
          <span className="wg-sub">{periodInfo.name || '활동 기간'}</span>
        </div>
        <div className="wg-actions">
          <button type="button" className="wg-btn is-primary" onClick={() => onOpenRolesModal('daily')} title="오늘의 1인 1역 실천 여부(O, △, X)를 확인하고 점검합니다">
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>오늘 점검</span>
          </button>
          <WidgetMoreMenu
            items={[
              { key: 'auto', label: '자동 배정', icon: <Sparkles className="w-4 h-4" />, onClick: () => onAutoAssign(true) },
              { key: 'eval', label: '기간 평가', icon: <Award className="w-4 h-4" />, onClick: () => onOpenRolesModal('eval') },
              {
                key: 'tv',
                label: 'TV로 현황표 송출',
                icon: <Monitor className="w-4 h-4" />,
                hidden: !onOpenStudentDisplay,
                onClick: () => onOpenStudentDisplay && onOpenStudentDisplay('roles'),
              },
              {
                key: 'print',
                label: 'A4 인쇄',
                icon: <Printer className="w-4 h-4" />,
                onClick: () => {
                  onOpenRolesModal('print');
                  onShowToast('🖨️ 1인 1역할표 및 평가표 A4 인쇄 화면으로 이동합니다.');
                },
              },
              { key: 'roles', label: '역할 관리 · 배정', icon: <Settings className="w-4 h-4" />, onClick: () => onOpenRolesModal('roles') },
            ]}
          />
        </div>
      </div>

      {/* 현황: 진행 막대 + 숫자 4개를 한 줄로 */}
      <div className="wg-stats">
        <div className="wg-stat"><span>학생</span><b>{totalStudents}</b></div>
        <div className="wg-stat"><span>배정</span><b>{assignedCount}</b></div>
        <div className={`wg-stat ${unassignedCount > 0 ? 'is-warn' : ''}`}><span>대기</span><b>{unassignedCount}</b></div>
        <div className="wg-stat is-ok"><span>오늘 실천</span><b>{todayCompletedCount}</b></div>
      </div>
      <div className="wg-progress" title={`배정 ${assignPercent}%`}>
        <i style={{ width: `${assignPercent}%` }} />
      </div>

      {/* Role list summary: Boxed Name Shapes inside Role Container + Red-to-Blue Performance Bar (요구사항 9) */}
      <div className="bg-slate-50/80 dark:!bg-[#070c18] rounded-2xl p-2.5 flex-1 min-h-0 overflow-y-auto custom-scroll border border-slate-100 dark:!border-[#1e2c44] space-y-2">
        {roles.map((role) => {
          const assignedMembers = role.currentStudentIds
            .map((sid) => students.find((s) => s.id === sid))
            .filter((s): s is Student => !!s);

          const isFull = role.currentStudentIds.length >= role.maxCount;
          const restDay = !checksToday(role);

          return (
            <div
              key={role.id}
              onClick={() => setEvalRole(role)}
              className="p-3 bg-white dark:!bg-[#0c1424] rounded-2xl border border-slate-200/80 dark:!border-[#1e2c44] hover:border-pink-300 dark:hover:border-pink-500/50 hover:shadow-xs transition-all flex flex-col gap-2 cursor-pointer group/role"
              title="클릭하여 학생별 실천 수준(상/중/하 점수)을 평가하세요"
            >
              {/* Role Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-black text-slate-800 dark:text-slate-100 break-keep group-hover/role:text-pink-600 dark:group-hover/role:text-pink-400 transition-colors">
                    {role.title}
                  </span>
                  <span
                    className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md border ${
                      isStrictRole(role)
                        ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
                        : 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                    }`}
                  >
                    {scheduleLabel(role, true)}
                  </span>
                  {restDay && (
                    <span className="text-[9px] bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold px-1.5 py-0.5 rounded-md" title="오늘은 검사하지 않는 날이에요">
                      오늘 쉬는 날
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] text-pink-500 dark:text-pink-400 font-bold opacity-0 group-hover/role:opacity-100 transition-opacity">
                    수준 평가 ✎
                  </span>
                  <span
                    className={`text-[10px] font-black px-2 py-0.5 rounded-full tabular-nums border ${
                      isFull
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                        : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60'
                    }`}
                  >
                    {role.currentStudentIds.length}/{role.maxCount}
                  </span>
                </div>
              </div>

              {/* Boxed Name Shapes placed INSIDE Role Container (요구사항 9) */}
              <div className="flex flex-wrap gap-2 pt-0.5">
                {assignedMembers.length === 0 ? (
                  <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium italic">
                    담당 학생 없음 (클릭하여 배정)
                  </span>
                ) : (
                  assignedMembers.map((student) => {
                    const score = role.performanceScores?.[student.id];
                    const checkVal = dailyChecks[student.id]?.[todayDayName];
                    const isCompleted = checkVal === 'O' || (checkVal !== 'X' && score === 100);

                    return (
                      <div
                        key={student.id}
                        className="flex flex-col min-w-[72px] max-w-[115px]"
                      >
                        {/* Boxed Text Shape (네모 박스형) - 보조화면 터치 시 실시간 동기화 및 직접 클릭 토글 지원 */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleStudentRoleCheck(role.id, student.id);
                          }}
                          className={`px-2 py-1 rounded-lg text-xs font-black flex items-center justify-between gap-1 shadow-2xs transition-all cursor-pointer active:scale-95 text-left select-none ${
                            isCompleted
                              ? 'bg-emerald-50 dark:bg-emerald-950/80 border-2 border-emerald-400 dark:border-emerald-500 text-emerald-950 dark:text-emerald-100 ring-2 ring-emerald-300/50'
                              : 'bg-slate-100 hover:bg-slate-200 dark:bg-[#101a2d] dark:hover:bg-[#16233b] border border-slate-300 dark:border-[#1e2c44] text-slate-800 dark:text-slate-200'
                          }`}
                          title={`${student.name} 클릭 시 오늘 1인 1역 실천 완료(O)/미실천(X) 토글`}
                        >
                          <span className="truncate">{student.name}</span>
                          {isCompleted ? (
                            <span className="text-[9px] font-black bg-emerald-500 text-white px-1.5 py-0.2 rounded-md shrink-0 flex items-center gap-0.5 shadow-2xs">
                              ✓ 완료
                            </span>
                          ) : (
                            <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 shrink-0">
                              미실천(X)
                            </span>
                          )}
                        </button>

                        {/* Performance Bar under Name Box */}
                        <div
                          className="w-full bg-slate-200 dark:bg-[#070c18] border border-transparent dark:border-[#1e2c44] h-1.5 rounded-full mt-1 overflow-hidden"
                          title={`${student.name} ${isCompleted ? '오늘 실천 완료 (100%)' : '오늘 미실천 (X)'}`}
                        >
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              isCompleted
                                ? 'bg-emerald-500 w-full'
                                : 'bg-slate-300 dark:bg-slate-700 w-[15%]'
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal / Popup: Performance Level Selection Dialog (격자모드 카드 갇힘 방지: createPortal로 전체 화면 최상단 레이어 송출) */}
      {evalRole && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 dark:bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white dark:bg-[#0c1424] w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-[#1e2c44] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#1e2c44]">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-pink-600 dark:text-pink-400" />
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                    [{evalRole.title}] 실천 수준 평가
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    학생별 실천 여부를 선택하면 이름 하단 바(빨강~파랑)에 즉시 반영됩니다.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEvalRole(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-xs font-bold cursor-pointer"
              >
                닫기 ✕
              </button>
            </div>

            {/* Quick Batch Action */}
            {evalRole.currentStudentIds.length > 0 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    evalRole.currentStudentIds.forEach((sid) => {
                      handleUpdateStudentPerformance(evalRole.id, sid, 100);
                    });
                    onShowToast(`👏 [${evalRole.title}] 학생 전원이 'O (우수)'로 평가되었습니다.`);
                  }}
                  className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-[#101a2d] dark:hover:bg-[#16233b] text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-[#1e2c44] rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer shadow-2xs"
                >
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>전원 O (우수) 일괄 적용</span>
                </button>
              </div>
            )}

            {/* Students List in this role */}
            <div className="space-y-3">
              {evalRole.currentStudentIds.length === 0 ? (
                <div className="p-4 bg-slate-50 dark:bg-[#070c18] rounded-2xl text-center text-xs text-slate-500 dark:text-slate-400 border border-slate-100 dark:border-[#1e2c44]">
                  현재 이 역할에 배정된 학생이 없습니다. [설정]에서 학생을 먼저 배정해주세요.
                </div>
              ) : (
                evalRole.currentStudentIds.map((sid) => {
                  const st = students.find((s) => s.id === sid);
                  if (!st) return null;
                  const currentScore = evalRole.performanceScores?.[sid] ?? 80;

                  return (
                    <div
                      key={sid}
                      className="p-3.5 bg-slate-50 dark:bg-[#070c18] rounded-2xl border border-slate-200 dark:border-[#1e2c44] space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 bg-white dark:bg-[#101a2d] border border-slate-300 dark:border-[#1e2c44] rounded-lg font-black text-xs text-slate-800 dark:text-slate-200 shadow-2xs">
                            {st.name}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-bold">
                            번호: {st.number}번
                          </span>
                        </div>
                        <span
                          className={`font-mono text-xs font-black px-2 py-0.5 rounded-lg border ${
                            currentScore >= 85
                              ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                              : currentScore >= 60
                              ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
                              : 'bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800/60'
                          }`}
                        >
                          {currentScore >= 85
                            ? 'O (우수 · 100점)'
                            : currentScore >= 60
                            ? '△ (보통 · 70점)'
                            : 'X (노력 · 40점)'}
                        </span>
                      </div>

                      {/* Performance Bar Preview (Red to Blue) */}
                      <div className="w-full bg-slate-200 dark:bg-[#101a2d] border border-transparent dark:border-[#1e2c44] h-2 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-red-500 via-amber-400 to-blue-600 rounded-full transition-all duration-300"
                          style={{ width: `${currentScore}%` }}
                        />
                      </div>

                      {/* Three Primary Action Buttons: O (우수) / △ (보통) / X (노력) (요구사항 10) */}
                      <div className="grid grid-cols-3 gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => handleUpdateStudentPerformance(evalRole.id, sid, 100)}
                          className={`py-2 px-2 rounded-xl border text-xs font-black transition cursor-pointer flex items-center justify-center gap-1 ${
                            currentScore >= 85
                              ? 'bg-emerald-500 text-white border-emerald-600 ring-2 ring-emerald-300 shadow-sm'
                              : 'bg-emerald-50 hover:bg-emerald-100 dark:bg-[#101a2d] dark:hover:bg-[#16233b] text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-[#1e2c44]'
                          }`}
                        >
                          <Check className="w-3 h-3" />
                          <span>O (우수)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleUpdateStudentPerformance(evalRole.id, sid, 70)}
                          className={`py-2 px-2 rounded-xl border text-xs font-black transition cursor-pointer flex items-center justify-center gap-1 ${
                            currentScore >= 60 && currentScore < 85
                              ? 'bg-amber-500 text-white border-amber-600 ring-2 ring-amber-300 shadow-sm'
                              : 'bg-amber-50 hover:bg-amber-100 dark:bg-[#101a2d] dark:hover:bg-[#16233b] text-amber-800 dark:text-amber-300 border-amber-200 dark:border-[#1e2c44]'
                          }`}
                        >
                          <span>△ (보통)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleUpdateStudentPerformance(evalRole.id, sid, 40)}
                          className={`py-2 px-2 rounded-xl border text-xs font-black transition cursor-pointer flex items-center justify-center gap-1 ${
                            currentScore < 60
                              ? 'bg-rose-500 text-white border-rose-600 ring-2 ring-rose-300 shadow-sm'
                              : 'bg-rose-50 hover:bg-rose-100 dark:bg-[#101a2d] dark:hover:bg-[#16233b] text-rose-700 dark:text-rose-300 border-rose-200 dark:border-[#1e2c44]'
                          }`}
                        >
                          <X className="w-3 h-3" />
                          <span>X (노력)</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-[#1e2c44] flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setEvalRole(null);
                  onOpenRolesModal('daily');
                }}
                className="text-xs font-bold text-amber-700 dark:text-amber-400 hover:underline"
              >
                📅 일일 실천표 전체 보기 →
              </button>
              <button
                type="button"
                onClick={() => setEvalRole(null)}
                className="px-4 py-1.5 bg-slate-900 dark:bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-slate-800 dark:hover:bg-indigo-700 cursor-pointer shadow-xs"
              >
                완료
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

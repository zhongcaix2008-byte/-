import React, { Component, useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Calendar, History, Music, Play, Video, X } from 'lucide-react';
import { AthleteContext } from './context/AthleteContext';
import { EXERCISES } from './data/exercises';
import { createScheduleFromTemplate, getDefaultWeeklySchedule } from './data/templates';
import {
  ActiveSession,
  AppView,
  DayPlan,
  Exercise,
  SplitTemplate,
  UserAthleteProfile,
  WeeklySchedule,
  WorkoutLog,
} from './types/fitness';
import {
  computePhysiqueEvolution,
  getLastReferenceSets,
  getTodayDayIndex,
  loadActiveSession,
  loadAthleteProfile,
  loadCustomExercises,
  loadWeeklySchedule,
  loadWorkoutLogs,
  saveActiveSession,
  saveAthleteProfile,
  saveCustomExercises,
  saveWeeklySchedule,
  saveWorkoutLogs,
} from './utils/storage';
import { ActiveWorkoutView } from './components/ActiveWorkoutView';
import { AthleteProfileModal } from './components/AthleteProfileModal';
import { CustomExerciseModal } from './components/CustomExerciseModal';
import { DayEditorModal } from './components/DayEditorModal';
import { ExerciseGuideDrawer } from './components/ExerciseGuideDrawer';
import { ExerciseLibraryView } from './components/ExerciseLibraryView';
import { HistoryView } from './components/HistoryView';
import { LiveCoachView } from './components/LiveCoachView';
import { MusicPlayer } from './components/MusicPlayer';
import { ScheduleView } from './components/ScheduleView';

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#090B0E] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#12161C] border border-white/10 p-6 text-center space-y-4">
            <h1 className="text-xl font-bold">界面渲染出现异常</h1>
            <p className="text-sm text-slate-400">
              你的本地训练数据依然安全保存在浏览器中，请刷新页面继续使用。
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 rounded-xl bg-[#C6F600] text-[#090B0E] text-sm font-bold cursor-pointer"
            >
              重新加载应用
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const NAV_ITEMS: Array<{
  key: AppView;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'schedule', label: '本周日程', mobileLabel: '日程', icon: Calendar },
  { key: 'workout', label: '开始跟练', mobileLabel: '跟练', icon: Play },
  { key: 'coach', label: '实时私教', mobileLabel: '私教', icon: Video },
  { key: 'library', label: '动作库', mobileLabel: '动作', icon: BookOpen },
  { key: 'history', label: '训练记录', mobileLabel: '记录', icon: History },
];

export default function App() {
  const [view, setView] = useState<AppView>('schedule');
  const [schedule, setSchedule] = useState<WeeklySchedule>(() => loadWeeklySchedule());
  const [logs, setLogs] = useState<WorkoutLog[]>(() => loadWorkoutLogs());
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(() =>
    loadActiveSession()
  );
  const [customExercises, setCustomExercises] = useState<Exercise[]>(() =>
    loadCustomExercises()
  );
  const [athleteProfile, setAthleteProfile] = useState<UserAthleteProfile>(() =>
    loadAthleteProfile()
  );

  // Global drawers & modals
  const [inspectedExercise, setInspectedExercise] = useState<Exercise | null>(null);
  const [coachExerciseId, setCoachExerciseId] = useState<string | null>(null);
  const [editingDay, setEditingDay] = useState<DayPlan | null>(null);
  const [quickAddExercise, setQuickAddExercise] = useState<Exercise | null>(null);
  const [showAthleteModal, setShowAthleteModal] = useState(false);
  const [showCustomExerciseModal, setShowCustomExerciseModal] = useState(false);
  const [musicOpen, setMusicOpen] = useState(false);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const allExercises = useMemo(
    () => [...EXERCISES, ...customExercises],
    [customExercises]
  );

  const exerciseMap = useMemo<Record<string, Exercise>>(
    () => Object.fromEntries(allExercises.map((ex) => [ex.id, ex])),
    [allExercises]
  );

  const physique = useMemo(
    () => computePhysiqueEvolution(logs, athleteProfile, false),
    [logs, athleteProfile]
  );

  const realPhysique = useMemo(
    () => computePhysiqueEvolution(logs, athleteProfile, true),
    [logs, athleteProfile]
  );

  const notify = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  const handleOpenProfileModal = useCallback(() => {
    setShowAthleteModal(true);
  }, []);

  const athleteContextValue = useMemo(
    () => ({
      profile: athleteProfile,
      physique,
      realPhysique,
      onUpdateProfile: setAthleteProfile,
      onOpenProfileModal: handleOpenProfileModal,
    }),
    [athleteProfile, physique, realPhysique, handleOpenProfileModal]
  );

  const handleLaunchCoach = useCallback((exercise: Exercise) => {
    setCoachExerciseId(exercise.id);
    setInspectedExercise(null);
    setView('coach');
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const id = window.setTimeout(() => setToastMsg(null), 3200);
    return () => window.clearTimeout(id);
  }, [toastMsg]);

  // Persist schedule, logs, activeSession, customExercises, athleteProfile locally
  useEffect(() => {
    saveWeeklySchedule(schedule);
  }, [schedule]);

  useEffect(() => {
    saveWorkoutLogs(logs);
  }, [logs]);

  useEffect(() => {
    saveActiveSession(activeSession);
  }, [activeSession]);

  useEffect(() => {
    saveCustomExercises(customExercises);
  }, [customExercises]);

  useEffect(() => {
    saveAthleteProfile(athleteProfile);
  }, [athleteProfile]);

  // Close overlays on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInspectedExercise(null);
        setQuickAddExercise(null);
        setShowCustomExerciseModal(false);
        setMusicOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleStartDayWorkout = useCallback(
    (day: DayPlan) => {
      const session: ActiveSession = {
        id: `session-${Date.now()}`,
        dayIndex: day.dayIndex,
        title: day.title,
        startedAt: Date.now(),
        exercises: day.exercises
          .filter((item) => Boolean(exerciseMap[item.exerciseId]))
          .map((item) => {
            const lastRef = getLastReferenceSets(logs, item.exerciseId);
            const fallbackRep = parseInt(item.targetReps, 10) || 10;
            return {
              instanceId: `${item.instanceId}-${Date.now()}`,
              exerciseId: item.exerciseId,
              restSeconds: item.restSeconds,
              targetReps: item.targetReps,
              sets: Array.from({ length: item.sets }, (_, idx) => ({
                id: `set-${idx}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                weight: lastRef?.[idx]?.weight ?? lastRef?.[0]?.weight ?? item.targetWeight,
                reps: lastRef?.[idx]?.reps ?? fallbackRep,
                rpe: 8,
                completed: false,
                isWarmup: false,
              })),
            };
          }),
      };
      setActiveSession(session);
      setView('workout');
      notify(`已开启跟练：${day.title}`);
    },
    [exerciseMap, logs, notify]
  );

  const handleStartBlankWorkout = useCallback(() => {
    const session: ActiveSession = {
      id: `session-${Date.now()}`,
      dayIndex: getTodayDayIndex(),
      title: '自由力量训练',
      startedAt: Date.now(),
      exercises: [],
    };
    setActiveSession(session);
    setView('workout');
    notify('已新建自由力量训练，请添加动作开始打卡');
  }, [notify]);

  const handleHeaderPrimaryCta = () => {
    if (activeSession) {
      setView('workout');
      return;
    }
    const todayPlan = schedule.days[getTodayDayIndex()];
    if (todayPlan && !todayPlan.isRestDay && todayPlan.exercises.length > 0) {
      handleStartDayWorkout(todayPlan);
    } else {
      setView('workout');
    }
  };

  const handleSaveDayPlan = (updatedDay: DayPlan) => {
    setSchedule((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      days: prev.days.map((d) => (d.dayIndex === updatedDay.dayIndex ? updatedDay : d)),
    }));
    setEditingDay(null);
    notify(`已保存 ${updatedDay.dayLabel} 的训练计划`);
  };

  const handleApplyTemplate = (template: SplitTemplate) => {
    setSchedule(createScheduleFromTemplate(template));
    notify(`已应用模板：${template.name}`);
  };

  const handleAddExerciseToDay = (dayIndex: number, exercise: Exercise) => {
    setSchedule((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      days: prev.days.map((d) => {
        if (d.dayIndex !== dayIndex) return d;
        const wasRest = d.isRestDay;
        return {
          ...d,
          isRestDay: false,
          title: wasRest ? `${d.dayLabel}自定义力量训练` : d.title,
          exercises: [
            ...d.exercises,
            {
              instanceId: `added-${Date.now()}-${exercise.id}`,
              exerciseId: exercise.id,
              sets: exercise.recommendedSets,
              targetReps: exercise.recommendedReps,
              targetWeight: exercise.defaultWeight,
              restSeconds: exercise.restSeconds,
            },
          ],
        };
      }),
    }));
    setQuickAddExercise(null);
    const dayName = schedule.days[dayIndex]?.dayLabel ?? '该日';
    notify(`已将「${exercise.name}」加入 ${dayName} 排期`);
  };

  const handleCreateCustomExercise = (exercise: Exercise) => {
    setCustomExercises((prev) => [exercise, ...prev]);
    notify(`已新建自定义动作「${exercise.name}」`);
  };

  const handleDeleteCustomExercise = (id: string) => {
    const target = customExercises.find((ex) => ex.id === id);
    setCustomExercises((prev) => prev.filter((ex) => ex.id !== id));
    if (inspectedExercise?.id === id) {
      setInspectedExercise(null);
    }
    notify(`已删除自定义动作${target ? `「${target.name}」` : ''}`);
  };

  const handleCompleteSession = (log: WorkoutLog) => {
    setLogs((prev) => [log, ...prev]);
    setActiveSession(null);
    setView('history');
    notify('训练记录已保存至本地档案');
  };

  const handleDeleteLog = (logId: string) => {
    setLogs((prev) => prev.filter((l) => l.id !== logId));
    notify('已删除该条训练记录');
  };

  const handleImportBackup = (
    nextSchedule: WeeklySchedule,
    nextLogs: WorkoutLog[],
    nextCustomExercises?: Exercise[],
    nextAthleteProfile?: UserAthleteProfile
  ) => {
    setSchedule(nextSchedule);
    setLogs(nextLogs);
    if (Array.isArray(nextCustomExercises)) {
      setCustomExercises(nextCustomExercises);
    }
    if (nextAthleteProfile) {
      setAthleteProfile((prev) => ({ ...prev, ...nextAthleteProfile }));
    }
  };

  const handleResetDefaults = () => {
    setSchedule(getDefaultWeeklySchedule());
    notify('已恢复默认推拉腿（PPL）周排期');
  };

  return (
    <AppErrorBoundary>
      <AthleteContext.Provider value={athleteContextValue}>
        <div className="min-h-screen bg-[#090B0E] text-[#F4F6F8] flex flex-col">
          {/* Desktop 3-Zone Top Bar Contract + Compact Mobile Header with Music Trigger */}
          <header className="sticky top-0 z-30 h-14 md:h-16 bg-[#090B0E]/92 backdrop-blur-md border-b border-white/8">
            <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 md:gap-8">
              {/* Zone 1: Single-element Wordmark */}
              <button
                type="button"
                onClick={() => setView('schedule')}
                className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                铁纪 <span className="text-[#C6F600]">IronLog</span>
              </button>

              {/* Zone 2: Clean Single-Line Nav Links (Desktop) */}
              <nav
                aria-label="主导航"
                className="hidden md:flex items-center gap-7 text-sm font-medium"
              >
                {NAV_ITEMS.map((item) => {
                  const isActive = view === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setView(item.key)}
                      className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive ? 'text-white font-semibold' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <span>{item.label}</span>
                      {isActive && (
                        <span className="absolute inset-x-0 -bottom-[19px] h-[2px] bg-[#C6F600]" />
                      )}
                    </button>
                  );
                })}
              </nav>

              {/* Zone 3: Mobile Music Trigger + Primary Action Button (Desktop keeps strictly 1 CTA) */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setMusicOpen((v) => !v)}
                  aria-label="打开训练背景音乐控制"
                  aria-expanded={musicOpen}
                  className={`md:hidden min-w-[40px] min-h-[40px] rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                    musicPlaying || musicOpen
                      ? 'bg-[#191F27] border-[#C6F600]/50 text-[#C6F600]'
                      : 'bg-[#12161C] border-white/10 text-slate-300'
                  }`}
                >
                  <Music className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={handleHeaderPrimaryCta}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-[#C6F600] text-[#090B0E] text-xs font-bold hover:bg-[#D4FF26] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {activeSession ? '返回跟练' : '开始训练'}
                </button>
              </div>
            </div>
          </header>

          {/* Main Content Viewport */}
          <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 pt-4 sm:pt-6 pb-24 md:pb-16">
            {view === 'schedule' && (
              <ScheduleView
                schedule={schedule}
                exerciseMap={exerciseMap}
                activeSession={activeSession}
                onStartDayWorkout={handleStartDayWorkout}
                onResumeWorkout={() => setView('workout')}
                onEditDay={(d) => setEditingDay(d)}
                onApplyTemplate={handleApplyTemplate}
                onInspectExercise={(ex) => setInspectedExercise(ex)}
                onLaunchCoach={handleLaunchCoach}
              />
            )}

            {view === 'workout' && (
              <ActiveWorkoutView
                allExercises={allExercises}
                exerciseMap={exerciseMap}
                schedule={schedule}
                activeSession={activeSession}
                logs={logs}
                onStartDayWorkout={handleStartDayWorkout}
                onStartBlankWorkout={handleStartBlankWorkout}
                onUpdateSession={setActiveSession}
                onDiscardSession={() => {
                  setActiveSession(null);
                  notify('已放弃本次进行中的训练');
                }}
                onCompleteSession={handleCompleteSession}
                onInspectExercise={(ex) => setInspectedExercise(ex)}
                onLaunchCoach={handleLaunchCoach}
                onNotify={notify}
              />
            )}

            {view === 'coach' && (
              <LiveCoachView
                allExercises={allExercises}
                exerciseMap={exerciseMap}
                initialExerciseId={coachExerciseId}
                activeSession={activeSession}
                onReturnToWorkout={() => setView('workout')}
                onSelectExerciseId={setCoachExerciseId}
                onOpenExerciseGuide={(ex) => setInspectedExercise(ex)}
              />
            )}

            {view === 'library' && (
              <ExerciseLibraryView
                allExercises={allExercises}
                onInspectExercise={(ex) => setInspectedExercise(ex)}
                onQuickAddExercise={(ex) => setQuickAddExercise(ex)}
                onLaunchCoach={handleLaunchCoach}
                onCreateCustomExercise={() => setShowCustomExerciseModal(true)}
                onDeleteCustomExercise={handleDeleteCustomExercise}
              />
            )}

            {view === 'history' && (
              <HistoryView
                schedule={schedule}
                logs={logs}
                exerciseMap={exerciseMap}
                customExercises={customExercises}
                onDeleteLog={handleDeleteLog}
                onImportBackup={handleImportBackup}
                onResetDefaults={handleResetDefaults}
                onInspectExercise={(ex) => setInspectedExercise(ex)}
                onGoSchedule={() => setView('schedule')}
                onNotify={notify}
              />
            )}
          </main>

          {/* Quiet Desktop Footer */}
          <footer className="hidden md:block border-t border-white/6 py-6">
            <div className="max-w-7xl mx-auto px-6 flex items-center justify-between text-xs text-slate-500">
              <span>铁纪 IronLog · 健身房力量训练与增肌本地管理工具</span>
              <span>纯本地离线存储 · 录像与照片仅存本地设备</span>
            </div>
          </footer>

          {/* Mobile Fixed Bottom Tab Bar (56px height, 5 concise tabs) */}
          <nav
            aria-label="移动端底部导航"
            className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-[#090B0E]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-5"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = view === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setView(item.key)}
                  className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                    isActive ? 'text-[#C6F600]' : 'text-slate-400'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] font-medium whitespace-nowrap">{item.mobileLabel}</span>
                </button>
              );
            })}
          </nav>

          {/* Global Interactive Exercise Animated Guide Drawer */}
          <ExerciseGuideDrawer
            exercise={inspectedExercise}
            onClose={() => setInspectedExercise(null)}
            days={schedule.days}
            onAddToDay={handleAddExerciseToDay}
            onLaunchCoach={handleLaunchCoach}
          />

          {/* Day Schedule Editor Modal */}
          {editingDay && (
            <DayEditorModal
              day={editingDay}
              allExercises={allExercises}
              exerciseMap={exerciseMap}
              onClose={() => setEditingDay(null)}
              onSave={handleSaveDayPlan}
            />
          )}

          {/* User Camera Avatar & Physique Evolution Modal */}
          <AthleteProfileModal
            open={showAthleteModal}
            onClose={() => setShowAthleteModal(false)}
            onNotify={notify}
          />

          {/* Custom Local Exercise Creator Modal */}
          <CustomExerciseModal
            open={showCustomExerciseModal}
            onClose={() => setShowCustomExerciseModal(false)}
            onCreate={handleCreateCustomExercise}
          />

          {/* Quick Add Exercise to Day Modal (from Library Card) */}
          {quickAddExercise && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
              role="dialog"
              aria-modal="true"
              aria-label={`将 ${quickAddExercise.name} 加入日程`}
              onClick={() => setQuickAddExercise(null)}
            >
              <div
                className="w-full max-w-md rounded-2xl bg-[#12161C] border border-white/10 p-5 space-y-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-white">加入到本周日程</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      选择要添加「{quickAddExercise.name}」的日期
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setQuickAddExercise(null)}
                    className="min-w-[40px] min-h-[40px] rounded-lg bg-[#191F27] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2">
                  {schedule.days.map((d) => (
                    <button
                      key={d.dayIndex}
                      type="button"
                      onClick={() => handleAddExerciseToDay(d.dayIndex, quickAddExercise)}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#191F27] border border-white/8 hover:border-[#C6F600]/60 flex items-center justify-between text-left transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <span className="text-sm font-bold text-[#C6F600] mr-2.5">{d.dayLabel}</span>
                        <span className="text-sm text-white truncate">
                          {d.isRestDay ? '恢复休息日（添加后转为训练日）' : d.title}
                        </span>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0 ml-2">
                        {d.exercises.length} 项
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Workout Background Music Controller (mobile top-right popover, desktop bottom-right dock) */}
          <MusicPlayer
            expanded={musicOpen}
            onExpandedChange={setMusicOpen}
            onPlayingChange={setMusicPlaying}
            onNotify={notify}
          />

          {/* Lightweight Toast Notification */}
          {toastMsg && (
            <div
              role="status"
              aria-live="polite"
              className="fixed bottom-20 md:bottom-20 right-4 sm:right-6 z-50 max-w-sm px-4 py-3 rounded-xl bg-[#191F27] border border-[#C6F600]/45 text-sm font-medium text-white shadow-xl"
            >
              {toastMsg}
            </div>
          )}
        </div>
      </AthleteContext.Provider>
    </AppErrorBoundary>
  );
}

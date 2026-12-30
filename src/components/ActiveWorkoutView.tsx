import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Film,
  Minus,
  Pause,
  Play,
  Plus,
  Search,
  SkipForward,
  Timer,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  EQUIPMENT_LABELS,
  EXERCISES,
  EXERCISE_MAP,
  MUSCLE_LABELS,
} from '../data/exercises';
import {
  ActiveSession,
  DayPlan,
  Exercise,
  ExerciseSessionItem,
  WeeklySchedule,
  WorkoutLog,
} from '../types/fitness';
import {
  computePersonalRecords,
  formatDuration,
  getLastReferenceSets,
  playRestCompleteTone,
} from '../utils/storage';

interface ActiveWorkoutViewProps {
  schedule: WeeklySchedule;
  activeSession: ActiveSession | null;
  logs: WorkoutLog[];
  onStartDayWorkout: (day: DayPlan) => void;
  onStartBlankWorkout: () => void;
  onUpdateSession: (session: ActiveSession) => void;
  onDiscardSession: () => void;
  onCompleteSession: (log: WorkoutLog) => void;
  onInspectExercise: (exercise: Exercise) => void;
  onNotify: (msg: string) => void;
}

interface SummaryResult {
  log: WorkoutLog;
  newPrNames: string[];
}

export const ActiveWorkoutView: React.FC<ActiveWorkoutViewProps> = ({
  schedule,
  activeSession,
  logs,
  onStartDayWorkout,
  onStartBlankWorkout,
  onUpdateSession,
  onDiscardSession,
  onCompleteSession,
  onInspectExercise,
  onNotify,
}) => {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Rest countdown state
  const [restTotal, setRestTotal] = useState(90);
  const [restRemaining, setRestRemaining] = useState(0);
  const [restRunning, setRestRunning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // UI modals inside workout
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [showAddPicker, setShowAddPicker] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [summaryModal, setSummaryModal] = useState<SummaryResult | null>(null);

  // Elapsed workout timer
  useEffect(() => {
    if (!activeSession) {
      setElapsedSeconds(0);
      return;
    }
    const update = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - activeSession.startedAt) / 1000)));
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [activeSession?.id, activeSession?.startedAt]);

  // Rest countdown tick
  useEffect(() => {
    if (!restRunning) return;
    const id = window.setInterval(() => {
      setRestRemaining((prev) => {
        if (prev <= 1) {
          setRestRunning(false);
          if (soundEnabled) {
            playRestCompleteTone();
          }
          onNotify('组间休息结束，准备开始下一组');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [restRunning, soundEnabled, onNotify]);

  const startRestTimer = (seconds: number) => {
    const safe = Math.max(15, seconds);
    setRestTotal(safe);
    setRestRemaining(safe);
    setRestRunning(true);
  };

  const adjustRest = (delta: number) => {
    setRestRemaining((prev) => {
      const next = Math.max(0, prev + delta);
      if (next > restTotal) setRestTotal(next);
      if (next === 0) setRestRunning(false);
      return next;
    });
  };

  // Compute live workout stats
  const stats = useMemo(() => {
    if (!activeSession) {
      return { completedSets: 0, totalSets: 0, totalVolume: 0 };
    }
    let completedSets = 0;
    let totalSets = 0;
    let totalVolume = 0;

    for (const ex of activeSession.exercises) {
      for (const s of ex.sets) {
        totalSets += 1;
        if (s.completed) {
          completedSets += 1;
          const effWeight = s.weight > 0 ? s.weight : 0;
          totalVolume += effWeight * Math.max(0, s.reps);
        }
      }
    }
    return { completedSets, totalSets, totalVolume: Math.round(totalVolume) };
  }, [activeSession]);

  const existingPrMap = useMemo(() => {
    const prs = computePersonalRecords(logs);
    return new Map(prs.map((p) => [p.exerciseId, p.maxWeight]));
  }, [logs]);

  const filteredPickerExercises = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return EXERCISES.filter(
      (ex) =>
        !q ||
        ex.name.toLowerCase().includes(q) ||
        ex.englishName.toLowerCase().includes(q) ||
        ex.primaryMuscles.some((m) => m.toLowerCase().includes(q))
    );
  }, [pickerSearch]);

  // Handlers for set mutations
  const handleToggleSet = (exInstanceId: string, setId: string, restSec: number) => {
    if (!activeSession) return;
    let justCompleted = false;
    const nextExercises = activeSession.exercises.map((item) => {
      if (item.instanceId !== exInstanceId) return item;
      return {
        ...item,
        sets: item.sets.map((s) => {
          if (s.id !== setId) return s;
          justCompleted = !s.completed;
          return { ...s, completed: !s.completed };
        }),
      };
    });
    onUpdateSession({ ...activeSession, exercises: nextExercises });
    if (justCompleted) {
      startRestTimer(restSec);
    }
  };

  const handleUpdateSetValue = (
    exInstanceId: string,
    setId: string,
    field: 'weight' | 'reps' | 'rpe',
    value: number
  ) => {
    if (!activeSession) return;
    const clamped =
      field === 'weight'
        ? Math.max(0, Math.min(500, Math.round(value * 10) / 10))
        : field === 'reps'
          ? Math.max(0, Math.min(100, Math.round(value)))
          : Math.max(5, Math.min(10, Math.round(value * 2) / 2));

    const nextExercises = activeSession.exercises.map((item) => {
      if (item.instanceId !== exInstanceId) return item;
      return {
        ...item,
        sets: item.sets.map((s) => (s.id === setId ? { ...s, [field]: clamped } : s)),
      };
    });
    onUpdateSession({ ...activeSession, exercises: nextExercises });
  };

  const handleAddSet = (exInstanceId: string) => {
    if (!activeSession) return;
    const nextExercises = activeSession.exercises.map((item) => {
      if (item.instanceId !== exInstanceId) return item;
      const last = item.sets[item.sets.length - 1];
      return {
        ...item,
        sets: [
          ...item.sets,
          {
            id: `set-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            weight: last?.weight ?? 20,
            reps: last?.reps ?? 10,
            rpe: last?.rpe ?? 8,
            completed: false,
          },
        ],
      };
    });
    onUpdateSession({ ...activeSession, exercises: nextExercises });
  };

  const handleDeleteSet = (exInstanceId: string, setId: string) => {
    if (!activeSession) return;
    const nextExercises = activeSession.exercises.map((item) => {
      if (item.instanceId !== exInstanceId || item.sets.length <= 1) return item;
      return { ...item, sets: item.sets.filter((s) => s.id !== setId) };
    });
    onUpdateSession({ ...activeSession, exercises: nextExercises });
  };

  const handleRemoveExerciseFromSession = (exInstanceId: string) => {
    if (!activeSession) return;
    onUpdateSession({
      ...activeSession,
      exercises: activeSession.exercises.filter((e) => e.instanceId !== exInstanceId),
    });
  };

  const handleAddExerciseToSession = (ex: Exercise) => {
    if (!activeSession) return;
    const lastRef = getLastReferenceSets(logs, ex.id);
    const defaultRep = parseInt(ex.recommendedReps, 10) || 10;
    const newItem: ExerciseSessionItem = {
      instanceId: `live-${Date.now()}-${ex.id}`,
      exerciseId: ex.id,
      restSeconds: ex.restSeconds,
      targetReps: ex.recommendedReps,
      sets: Array.from({ length: ex.recommendedSets }, (_, idx) => ({
        id: `s-${Date.now()}-${idx}`,
        weight: lastRef?.[idx]?.weight ?? lastRef?.[0]?.weight ?? ex.defaultWeight,
        reps: lastRef?.[idx]?.reps ?? defaultRep,
        rpe: 8,
        completed: false,
      })),
    };
    onUpdateSession({
      ...activeSession,
      exercises: [...activeSession.exercises, newItem],
    });
    setShowAddPicker(false);
    setPickerSearch('');
    onNotify(`已临时加入动作：${ex.name}`);
  };

  const handleFinishWorkout = () => {
    if (!activeSession) return;
    if (stats.completedSets === 0) {
      onNotify('请先勾选至少 1 组已完成的训练后再保存');
      return;
    }

    const loggedExercises = activeSession.exercises
      .map((item) => {
        const meta = EXERCISE_MAP[item.exerciseId];
        const doneSets = item.sets
          .filter((s) => s.completed && s.reps > 0)
          .map((s) => ({ weight: s.weight, reps: s.reps, rpe: s.rpe }));
        if (!meta || doneSets.length === 0) return null;
        return {
          exerciseId: item.exerciseId,
          exerciseName: meta.name,
          muscleGroup: meta.muscleGroup,
          sets: doneSets,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const newPrNames: string[] = [];
    for (const ex of loggedExercises) {
      const prevBest = existingPrMap.get(ex.exerciseId) ?? 0;
      const sessionMax = Math.max(...ex.sets.map((s) => s.weight));
      if (sessionMax > 0 && sessionMax > prevBest) {
        newPrNames.push(`${ex.exerciseName} (${sessionMax}kg)`);
      }
    }

    const newLog: WorkoutLog = {
      id: `log-${Date.now()}`,
      dateIso: new Date().toISOString(),
      title: activeSession.title,
      durationSeconds: Math.max(60, elapsedSeconds),
      totalVolume: stats.totalVolume,
      totalSets: stats.completedSets,
      exercises: loggedExercises,
    };

    setRestRunning(false);
    setSummaryModal({ log: newLog, newPrNames });
  };

  const handleConfirmSummary = () => {
    if (!summaryModal) return;
    const finalized = summaryModal.log;
    setSummaryModal(null);
    onCompleteSession(finalized);
  };

  // Launcher State when no active session
  if (!activeSession && !summaryModal) {
    const trainDays = schedule.days.filter((d) => !d.isRestDay && d.exercises.length > 0);
    return (
      <div className="space-y-6">
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white">开始沉浸式跟练</h1>
            <p className="text-sm text-slate-400 mt-1">
              选择本周计划中的任意训练日即刻进入计时与组数打卡，或新建自由力量训练
            </p>
          </div>
          <button
            type="button"
            onClick={onStartBlankWorkout}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#191F27] border border-white/10 text-sm font-semibold text-[#C6F600] hover:border-[#C6F600]/40 inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>新建自由力量训练</span>
          </button>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {trainDays.map((day) => {
            const totalSets = day.exercises.reduce((s, e) => s + e.sets, 0);
            return (
              <div
                key={day.dayIndex}
                className="rounded-2xl bg-[#12161C] border border-white/8 p-5 flex flex-col justify-between gap-5 hover:border-white/20 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                    <span className="text-[#C6F600] font-semibold">{day.dayLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{day.exercises.length} 项动作</span>
                    <span aria-hidden="true">·</span>
                    <span>{totalSets} 总组数</span>
                  </div>
                  <h2 className="text-xl font-bold text-white">{day.title}</h2>
                  <p className="text-xs text-slate-400 leading-relaxed">{day.focusSummary}</p>
                  <div className="pt-2 space-y-1 text-xs text-slate-300">
                    {day.exercises.slice(0, 4).map((e) => {
                      const ex = EXERCISE_MAP[e.exerciseId];
                      return ex ? (
                        <div key={e.instanceId} className="flex items-center justify-between gap-2">
                          <span className="truncate">{ex.name}</span>
                          <span className="font-mono tabular-nums text-slate-400 shrink-0">
                            {e.sets}×{e.targetReps}
                          </span>
                        </div>
                      ) : null;
                    })}
                    {day.exercises.length > 4 && (
                      <div className="text-slate-500">
                        等共 {day.exercises.length} 项动作
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onStartDayWorkout(day)}
                  className="w-full min-h-[44px] rounded-xl bg-[#C6F600] text-[#090B0E] text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#D4FF26] transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>开启此训练日</span>
                </button>
              </div>
            );
          })}
        </section>
      </div>
    );
  }

  const progressPct =
    stats.totalSets > 0 ? Math.round((stats.completedSets / stats.totalSets) * 100) : 0;
  const restPct =
    restTotal > 0 ? Math.max(0, Math.min(100, Math.round((restRemaining / restTotal) * 100))) : 0;

  return (
    <div className="space-y-6">
      {activeSession && (
        <>
          {/* Live Workout Header Telemetry */}
          <section className="rounded-2xl bg-[#12161C] border border-white/8 p-5 sm:p-6 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span className="text-[#C6F600] font-semibold">训练进行中</span>
                  <span aria-hidden="true">·</span>
                  <span>本地实时防刷新暂存</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight mt-1">
                  {activeSession.title}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {confirmDiscard ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-red-400">确认放弃本次进度？</span>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDiscard(false);
                        setRestRunning(false);
                        onDiscardSession();
                      }}
                      className="min-h-[40px] px-3.5 rounded-lg bg-red-500/20 border border-red-500/40 text-xs font-semibold text-red-300 hover:bg-red-500/30 cursor-pointer"
                    >
                      确认放弃
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDiscard(false)}
                      className="min-h-[40px] px-3 rounded-lg bg-[#191F27] text-xs text-slate-300 cursor-pointer"
                    >
                      取消
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDiscard(true)}
                    className="min-h-[44px] px-4 rounded-xl bg-[#191F27] border border-white/10 text-xs font-medium text-slate-300 hover:text-red-400 hover:border-red-500/30 transition-colors cursor-pointer"
                  >
                    放弃本次
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleFinishWorkout}
                  className="min-h-[44px] px-5 rounded-xl bg-[#C6F600] text-[#090B0E] text-sm font-bold flex items-center gap-2 hover:bg-[#D4FF26] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>完成并保存训练</span>
                </button>
              </div>
            </div>

            {/* 3 Metrics Row + Progress Bar */}
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/8">
              <div>
                <div className="text-xs text-slate-400">训练总耗时</div>
                <div className="text-2xl sm:text-3xl font-mono font-bold tabular-nums text-white mt-0.5">
                  {formatDuration(elapsedSeconds)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">已完成容量</div>
                <div className="text-2xl sm:text-3xl font-mono font-bold tabular-nums text-[#C6F600] mt-0.5">
                  {stats.totalVolume.toLocaleString()}
                  <span className="text-xs text-slate-400 font-sans ml-1">kg</span>
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">完成组数</div>
                <div className="text-2xl sm:text-3xl font-mono font-bold tabular-nums text-white mt-0.5">
                  {stats.completedSets}
                  <span className="text-base text-slate-500"> / {stats.totalSets}</span>
                </div>
              </div>
            </div>

            <div className="h-1.5 w-full rounded-full bg-[#191F27] overflow-hidden">
              <div
                className="h-full bg-[#C6F600] transition-transform duration-200 origin-left"
                style={{ transform: `scaleX(${progressPct / 100})` }}
              />
            </div>
          </section>

          {/* Smart Rest Countdown Timer Panel */}
          <section className="rounded-2xl bg-[#12161C] border border-white/8 p-4 sm:p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-[#191F27] border border-white/10 flex items-center justify-center shrink-0">
                  <Timer className={`w-5 h-5 ${restRunning ? 'text-[#C6F600]' : 'text-slate-400'}`} />
                </div>
                <div>
                  <div className="text-xs text-slate-400">
                    组间休息倒计时 · 勾选完成一组后自动触发
                  </div>
                  <div className="flex items-baseline gap-2.5 mt-0.5">
                    <span
                      className={`text-2xl font-mono font-bold tabular-nums ${
                        restRunning ? 'text-[#C6F600]' : 'text-white'
                      }`}
                    >
                      {formatDuration(restRemaining)}
                    </span>
                    <span className="text-xs text-slate-400">
                      {restRunning
                        ? '倒计时运行中'
                        : restRemaining > 0
                          ? '已暂停'
                          : '就绪 · 点击右侧预设快速计时'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Quick Presets */}
                {[60, 90, 120, 180].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => startRestTimer(sec)}
                    className={`min-h-[40px] px-3 rounded-lg font-mono tabular-nums text-xs font-semibold transition-colors cursor-pointer ${
                      restRunning && restTotal === sec
                        ? 'bg-[#C6F600] text-[#090B0E]'
                        : 'bg-[#191F27] border border-white/8 text-slate-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}

                {restRemaining > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => adjustRest(-15)}
                      className="min-h-[40px] px-2.5 rounded-lg bg-[#191F27] border border-white/8 font-mono tabular-nums text-xs text-slate-300 hover:text-white cursor-pointer"
                    >
                      -15s
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustRest(15)}
                      className="min-h-[40px] px-2.5 rounded-lg bg-[#191F27] border border-white/8 font-mono tabular-nums text-xs text-slate-300 hover:text-white cursor-pointer"
                    >
                      +15s
                    </button>
                    <button
                      type="button"
                      onClick={() => setRestRunning((r) => !r)}
                      aria-label={restRunning ? '暂停休息计时' : '继续休息计时'}
                      className="min-w-[40px] min-h-[40px] rounded-lg bg-[#191F27] border border-white/10 text-white hover:border-[#C6F600] flex items-center justify-center cursor-pointer"
                    >
                      {restRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRestRunning(false);
                        setRestRemaining(0);
                      }}
                      aria-label="跳过休息"
                      className="min-w-[40px] min-h-[40px] rounded-lg bg-[#191F27] border border-white/10 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setSoundEnabled((s) => !s)}
                  aria-label={soundEnabled ? '关闭提示音' : '开启提示音'}
                  title={soundEnabled ? '提示音已开启' : '提示音已静音'}
                  className="min-w-[40px] min-h-[40px] rounded-lg bg-[#191F27] border border-white/8 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                >
                  {soundEnabled ? <Volume2 className="w-4 h-4 text-[#C6F600]" /> : <VolumeX className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {restRemaining > 0 && (
              <div className="h-1 w-full rounded-full bg-[#191F27] overflow-hidden">
                <div
                  className="h-full bg-[#C6F600] transition-transform duration-200 origin-left"
                  style={{ transform: `scaleX(${restPct / 100})` }}
                />
              </div>
            )}
          </section>

          {/* Exercise Set Cards */}
          <section className="space-y-4">
            {activeSession.exercises.length === 0 ? (
              <div className="rounded-2xl bg-[#12161C] border border-dashed border-white/15 p-10 text-center space-y-3">
                <div className="text-base font-bold text-white">当前训练尚未加入动作</div>
                <p className="text-xs text-slate-400">
                  点击下方按钮随时从力量动作库添加你想练的动作。
                </p>
              </div>
            ) : (
              activeSession.exercises.map((item, exIdx) => {
                const ex = EXERCISE_MAP[item.exerciseId];
                if (!ex) return null;
                const lastRef = getLastReferenceSets(logs, ex.id);
                const doneInEx = item.sets.filter((s) => s.completed).length;

                return (
                  <article
                    key={item.instanceId}
                    className="rounded-2xl bg-[#12161C] border border-white/8 overflow-hidden"
                  >
                    {/* Exercise Header */}
                    <div className="px-5 py-4 border-b border-white/8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                          <span className="text-[#C6F600] font-semibold">
                            {String(exIdx + 1).padStart(2, '0')}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>目标 {item.targetReps} 次</span>
                          <span aria-hidden="true">·</span>
                          <span>休 {item.restSeconds}s</span>
                          <span aria-hidden="true">·</span>
                          <span>节拍 {ex.tempo.join('-')}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            进度 {doneInEx}/{item.sets.length}
                          </span>
                        </div>
                        <h2 className="mt-1 text-xl font-bold text-white">{ex.name}</h2>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onInspectExercise(ex)}
                          className="min-h-[40px] px-3.5 rounded-lg bg-[#191F27] border border-white/10 text-xs font-semibold text-[#C6F600] hover:border-[#C6F600]/50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Film className="w-3.5 h-3.5" />
                          <span>动画与动作规范</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveExerciseFromSession(item.instanceId)}
                          aria-label={`移除 ${ex.name}`}
                          className="min-w-[40px] min-h-[40px] rounded-lg bg-[#191F27] border border-white/8 text-slate-400 hover:text-red-400 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Sets Table */}
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-white/6 text-[11px] text-slate-400">
                            <th className="py-2.5 pl-5 pr-2 font-medium w-12">组</th>
                            <th className="py-2.5 px-2 font-medium hidden sm:table-cell">上次参考</th>
                            <th className="py-2.5 px-2 font-medium">重量 (kg)</th>
                            <th className="py-2.5 px-2 font-medium w-24">次数</th>
                            <th className="py-2.5 px-2 font-medium w-20 hidden md:table-cell">RPE</th>
                            <th className="py-2.5 pl-2 pr-5 font-medium text-right w-28">打卡</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/6">
                          {item.sets.map((s, sIdx) => {
                            const ref = lastRef?.[sIdx] ?? lastRef?.[0];
                            return (
                              <tr
                                key={s.id}
                                className={`transition-colors ${
                                  s.completed ? 'bg-[#C6F600]/[0.06]' : 'hover:bg-white/[0.015]'
                                }`}
                              >
                                <td className="py-3 pl-5 pr-2 font-mono tabular-nums text-xs font-bold text-slate-300">
                                  {sIdx + 1}
                                </td>
                                <td className="py-3 px-2 font-mono tabular-nums text-xs text-slate-500 hidden sm:table-cell whitespace-nowrap">
                                  {ref ? `${ref.weight}kg × ${ref.reps}` : '首次记录'}
                                </td>
                                <td className="py-2.5 px-2">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleUpdateSetValue(
                                          item.instanceId,
                                          s.id,
                                          'weight',
                                          s.weight - 2.5
                                        )
                                      }
                                      aria-label="减少 2.5kg"
                                      className="min-w-[34px] min-h-[38px] rounded-md bg-[#191F27] border border-white/8 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <input
                                      type="number"
                                      min={0}
                                      max={500}
                                      step={2.5}
                                      value={s.weight}
                                      onChange={(e) =>
                                        handleUpdateSetValue(
                                          item.instanceId,
                                          s.id,
                                          'weight',
                                          Number(e.target.value)
                                        )
                                      }
                                      aria-label={`第 ${sIdx + 1} 组重量`}
                                      className="w-18 min-h-[38px] px-2 rounded-md bg-[#090B0E] border border-white/10 text-center font-mono tabular-nums text-sm font-semibold text-white focus:outline-none focus:border-[#C6F600]"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleUpdateSetValue(
                                          item.instanceId,
                                          s.id,
                                          'weight',
                                          s.weight + 2.5
                                        )
                                      }
                                      aria-label="增加 2.5kg"
                                      className="min-w-[34px] min-h-[38px] rounded-md bg-[#191F27] border border-white/8 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                                <td className="py-2.5 px-2">
                                  <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    value={s.reps}
                                    onChange={(e) =>
                                      handleUpdateSetValue(
                                        item.instanceId,
                                        s.id,
                                        'reps',
                                        Number(e.target.value)
                                      )
                                    }
                                    aria-label={`第 ${sIdx + 1} 组次数`}
                                    className="w-16 min-h-[38px] px-2 rounded-md bg-[#090B0E] border border-white/10 text-center font-mono tabular-nums text-sm font-semibold text-white focus:outline-none focus:border-[#C6F600]"
                                  />
                                </td>
                                <td className="py-2.5 px-2 hidden md:table-cell">
                                  <select
                                    value={s.rpe}
                                    onChange={(e) =>
                                      handleUpdateSetValue(
                                        item.instanceId,
                                        s.id,
                                        'rpe',
                                        Number(e.target.value)
                                      )
                                    }
                                    aria-label={`第 ${sIdx + 1} 组 RPE`}
                                    className="min-h-[38px] px-2 rounded-md bg-[#090B0E] border border-white/10 font-mono tabular-nums text-xs text-slate-200 focus:outline-none focus:border-[#C6F600]"
                                  >
                                    {[6, 7, 7.5, 8, 8.5, 9, 9.5, 10].map((v) => (
                                      <option key={v} value={v}>
                                        {v}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                <td className="py-2.5 pl-2 pr-5 text-right">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleToggleSet(item.instanceId, s.id, item.restSeconds)
                                      }
                                      aria-label={s.completed ? '取消完成标记' : '勾选完成此组'}
                                      className={`min-w-[44px] min-h-[44px] px-3 rounded-lg font-semibold text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                                        s.completed
                                          ? 'bg-[#C6F600] text-[#090B0E]'
                                          : 'bg-[#191F27] border border-white/15 text-slate-300 hover:border-[#C6F600]'
                                      }`}
                                    >
                                      <Check className="w-4 h-4 stroke-[2.5]" />
                                    </button>
                                    {item.sets.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteSet(item.instanceId, s.id)}
                                        aria-label="删除此组"
                                        className="min-w-[34px] min-h-[38px] rounded-md text-slate-500 hover:text-red-400 flex items-center justify-center cursor-pointer"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className="px-5 py-3 border-t border-white/6 bg-[#0E1218]">
                      <button
                        type="button"
                        onClick={() => handleAddSet(item.instanceId)}
                        className="min-h-[38px] px-3.5 rounded-lg text-xs font-medium text-slate-300 hover:text-[#C6F600] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>追加一组</span>
                      </button>
                    </div>
                  </article>
                );
              })
            )}

            {/* Add Temporary Exercise CTA */}
            <button
              type="button"
              onClick={() => setShowAddPicker(true)}
              className="w-full min-h-[48px] rounded-xl bg-[#12161C] border border-dashed border-white/15 text-sm font-semibold text-slate-300 hover:border-[#C6F600]/50 hover:text-[#C6F600] flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>临时追加一个训练动作</span>
            </button>
          </section>
        </>
      )}

      {/* Add Exercise Modal */}
      {showAddPicker && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="临时追加训练动作"
          onClick={() => setShowAddPicker(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-[#12161C] border border-white/10 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/8">
              <h3 className="text-lg font-bold text-white">临时追加动作到本次跟练</h3>
              <button
                type="button"
                onClick={() => setShowAddPicker(false)}
                className="min-w-[40px] min-h-[40px] rounded-lg bg-[#191F27] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="搜索动作名称或肌群..."
                  className="w-full min-h-[42px] pl-9 pr-3 rounded-lg bg-[#090B0E] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#C6F600]"
                />
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-white/6 rounded-xl border border-white/8 bg-[#0E1218]">
                {filteredPickerExercises.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => handleAddExerciseToSession(ex)}
                    className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-white/[0.03] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{ex.name}</div>
                      <div className="text-xs text-slate-400">
                        {MUSCLE_LABELS[ex.muscleGroup]} · {EQUIPMENT_LABELS[ex.equipment]}
                      </div>
                    </div>
                    <Plus className="w-4 h-4 text-[#C6F600] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Workout Completion Summary Modal */}
      {summaryModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="本次训练完成结算"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#12161C] border border-white/10 p-6 space-y-6">
            <div className="space-y-1.5 text-center">
              <div className="w-12 h-12 rounded-xl bg-[#C6F600]/15 border border-[#C6F600]/30 text-[#C6F600] mx-auto flex items-center justify-center">
                <Trophy className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-bold text-white pt-1">训练完成！</h2>
              <p className="text-sm text-slate-400">{summaryModal.log.title}</p>
            </div>

            <div className="grid grid-cols-3 gap-3 p-4 rounded-xl bg-[#191F27] border border-white/8 text-center">
              <div>
                <div className="text-[11px] text-slate-400">总时长</div>
                <div className="text-lg font-mono font-bold tabular-nums text-white mt-0.5">
                  {formatDuration(summaryModal.log.durationSeconds)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">总容量</div>
                <div className="text-lg font-mono font-bold tabular-nums text-[#C6F600] mt-0.5">
                  {summaryModal.log.totalVolume.toLocaleString()}kg
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">完成组数</div>
                <div className="text-lg font-mono font-bold tabular-nums text-white mt-0.5">
                  {summaryModal.log.totalSets} 组
                </div>
              </div>
            </div>

            {summaryModal.newPrNames.length > 0 && (
              <div className="p-4 rounded-xl bg-[#191F27] border border-[#C6F600]/35 space-y-1.5">
                <div className="text-xs font-semibold text-[#C6F600]">刷新个人最佳重量（PR）</div>
                <ul className="text-xs text-slate-200 space-y-1">
                  {summaryModal.newPrNames.map((name, i) => (
                    <li key={i} className="font-mono tabular-nums">
                      · {name}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <button
              type="button"
              onClick={handleConfirmSummary}
              className="w-full min-h-[48px] rounded-xl bg-[#C6F600] text-[#090B0E] text-sm font-bold hover:bg-[#D4FF26] transition-colors cursor-pointer"
            >
              保存到本地档案并查看记录
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

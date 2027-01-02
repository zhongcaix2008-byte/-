import React, { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  Check,
  CheckCircle2,
  Film,
  Flame,
  Minus,
  Pause,
  Play,
  Plus,
  Search,
  SkipForward,
  Timer,
  Trash2,
  Trophy,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { EQUIPMENT_LABELS, MUSCLE_LABELS } from '../data/exercises';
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
import { PlateCalculatorModal } from './PlateCalculatorModal';

interface ActiveWorkoutViewProps {
  allExercises: Exercise[];
  exerciseMap: Record<string, Exercise>;
  schedule: WeeklySchedule;
  activeSession: ActiveSession | null;
  logs: WorkoutLog[];
  onStartDayWorkout: (day: DayPlan) => void;
  onStartBlankWorkout: () => void;
  onUpdateSession: (session: ActiveSession) => void;
  onDiscardSession: () => void;
  onCompleteSession: (log: WorkoutLog) => void;
  onInspectExercise: (exercise: Exercise) => void;
  onLaunchCoach: (exercise: Exercise) => void;
  onNotify: (msg: string) => void;
}

interface SummaryResult {
  log: WorkoutLog;
  newPrNames: string[];
}

export const ActiveWorkoutView: React.FC<ActiveWorkoutViewProps> = ({
  allExercises,
  exerciseMap,
  schedule,
  activeSession,
  logs,
  onStartDayWorkout,
  onStartBlankWorkout,
  onUpdateSession,
  onDiscardSession,
  onCompleteSession,
  onInspectExercise,
  onLaunchCoach,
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
  const [plateCalcTarget, setPlateCalcTarget] = useState<{
    open: boolean;
    weight: number;
    exInstanceId?: string;
    exName?: string;
  }>({ open: false, weight: 60 });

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

  // Compute live workout stats (warm-up sets excluded from official working volume & working sets)
  const stats = useMemo(() => {
    if (!activeSession) {
      return { completedSets: 0, totalSets: 0, totalVolume: 0, completedWarmups: 0 };
    }
    let completedSets = 0;
    let totalSets = 0;
    let totalVolume = 0;
    let completedWarmups = 0;

    for (const ex of activeSession.exercises) {
      for (const s of ex.sets) {
        if (s.isWarmup) {
          if (s.completed) completedWarmups += 1;
          continue;
        }
        totalSets += 1;
        if (s.completed) {
          completedSets += 1;
          const effWeight = s.weight > 0 ? s.weight : 0;
          totalVolume += effWeight * Math.max(0, s.reps);
        }
      }
    }
    return { completedSets, totalSets, totalVolume: Math.round(totalVolume), completedWarmups };
  }, [activeSession]);

  const existingPrMap = useMemo(() => {
    const prs = computePersonalRecords(logs);
    return new Map(prs.map((p) => [p.exerciseId, p.maxWeight]));
  }, [logs]);

  const filteredPickerExercises = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return allExercises.filter(
      (ex) =>
        !q ||
        ex.name.toLowerCase().includes(q) ||
        ex.englishName.toLowerCase().includes(q) ||
        ex.primaryMuscles.some((m) => m.toLowerCase().includes(q))
    );
  }, [pickerSearch, allExercises]);

  // Handlers for set mutations
  const handleToggleSet = (exInstanceId: string, setId: string, restSec: number) => {
    if (!activeSession) return;
    let justCompleted = false;
    let wasWarmup = false;
    const nextExercises = activeSession.exercises.map((item) => {
      if (item.instanceId !== exInstanceId) return item;
      return {
        ...item,
        sets: item.sets.map((s) => {
          if (s.id !== setId) return s;
          justCompleted = !s.completed;
          wasWarmup = Boolean(s.isWarmup);
          return { ...s, completed: !s.completed };
        }),
      };
    });
    onUpdateSession({ ...activeSession, exercises: nextExercises });
    if (justCompleted) {
      startRestTimer(wasWarmup ? Math.min(45, restSec) : restSec);
    }
  };

  const handleToggleWarmup = (exInstanceId: string, setId: string) => {
    if (!activeSession) return;
    const nextExercises = activeSession.exercises.map((item) => {
      if (item.instanceId !== exInstanceId) return item;
      return {
        ...item,
        sets: item.sets.map((s) => (s.id === setId ? { ...s, isWarmup: !s.isWarmup } : s)),
      };
    });
    onUpdateSession({ ...activeSession, exercises: nextExercises });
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

  const handleAddSet = (exInstanceId: string, asWarmup = false) => {
    if (!activeSession) return;
    const nextExercises = activeSession.exercises.map((item) => {
      if (item.instanceId !== exInstanceId) return item;
      const workingSets = item.sets.filter((s) => !s.isWarmup);
      const refSet = asWarmup
        ? workingSets[0] ?? item.sets[0]
        : item.sets[item.sets.length - 1];
      const suggestedWeight = asWarmup
        ? Math.max(0, Math.round(((refSet?.weight ?? 40) * 0.5) / 2.5) * 2.5)
        : refSet?.weight ?? 20;

      const newSet = {
        id: `set-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        weight: suggestedWeight,
        reps: asWarmup ? 8 : refSet?.reps ?? 10,
        rpe: asWarmup ? 6 : refSet?.rpe ?? 8,
        completed: false,
        isWarmup: asWarmup,
      };

      // Insert warm-up sets right after existing warm-up sets (before working sets)
      if (asWarmup) {
        const firstWorkingIdx = item.sets.findIndex((s) => !s.isWarmup);
        const insertIdx = firstWorkingIdx === -1 ? item.sets.length : firstWorkingIdx;
        const nextSets = [...item.sets];
        nextSets.splice(insertIdx, 0, newSet);
        return { ...item, sets: nextSets };
      }

      return { ...item, sets: [...item.sets, newSet] };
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

  const handleApplyPlateWeight = (exInstanceId: string, weight: number) => {
    if (!activeSession) return;
    const nextExercises = activeSession.exercises.map((item) => {
      if (item.instanceId !== exInstanceId) return item;
      return {
        ...item,
        sets: item.sets.map((s) =>
          !s.completed && !s.isWarmup ? { ...s, weight } : s
        ),
      };
    });
    onUpdateSession({ ...activeSession, exercises: nextExercises });
    onNotify(`已将 ${weight}kg 填入该动作未完成正式组`);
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
    if (stats.completedSets === 0 && stats.completedWarmups === 0) {
      onNotify('请先勾选至少 1 组已完成的训练后再保存');
      return;
    }

    const loggedExercises = activeSession.exercises
      .map((item) => {
        const meta = exerciseMap[item.exerciseId];
        const doneSets = item.sets
          .filter((s) => s.completed && s.reps > 0)
          .map((s) => ({
            weight: s.weight,
            reps: s.reps,
            rpe: s.rpe,
            isWarmup: s.isWarmup ? true : undefined,
          }));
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
      const workingSets = ex.sets.filter((s) => !s.isWarmup);
      if (workingSets.length === 0) continue;
      const prevBest = existingPrMap.get(ex.exerciseId) ?? 0;
      const sessionMax = Math.max(...workingSets.map((s) => s.weight));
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
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">开始沉浸式跟练</h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              选择本周计划中的任意训练日即刻进入计时与组数打卡，支持热身组标记与杠铃配片计算
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPlateCalcTarget({ open: true, weight: 60 })}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#191F27] border border-white/10 text-xs font-semibold text-slate-200 hover:border-white/25 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Calculator className="w-4 h-4 text-[#C6F600]" />
              <span>配片计算器</span>
            </button>
            <button
              type="button"
              onClick={onStartBlankWorkout}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#191F27] border border-white/10 text-sm font-semibold text-[#C6F600] hover:border-[#C6F600]/40 inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>新建自由训练</span>
            </button>
          </div>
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
                      const ex = exerciseMap[e.exerciseId];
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
                      <div className="text-slate-500">等共 {day.exercises.length} 项动作</div>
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

        <PlateCalculatorModal
          open={plateCalcTarget.open}
          initialWeight={plateCalcTarget.weight}
          exerciseName={plateCalcTarget.exName}
          onClose={() => setPlateCalcTarget((p) => ({ ...p, open: false }))}
        />
      </div>
    );
  }

  const progressPct =
    stats.totalSets > 0 ? Math.round((stats.completedSets / stats.totalSets) * 100) : 0;
  const restPct =
    restTotal > 0 ? Math.max(0, Math.min(100, Math.round((restRemaining / restTotal) * 100))) : 0;

  return (
    <div className="space-y-5">
      {activeSession && (
        <>
          {/* Live Workout Header Telemetry */}
          <section className="rounded-2xl bg-[#12161C] border border-white/8 p-4 sm:p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span className="text-[#C6F600] font-semibold">训练进行中</span>
                  <span aria-hidden="true">·</span>
                  <span>点击组号可切换热身组 (W)</span>
                </div>
                <h1 className="text-xl sm:text-3xl font-bold text-white tracking-tight mt-0.5">
                  {activeSession.title}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPlateCalcTarget({ open: true, weight: 60 })}
                  className="min-h-[42px] px-3.5 rounded-xl bg-[#191F27] border border-white/10 text-xs font-semibold text-slate-200 hover:border-[#C6F600]/45 hover:text-[#C6F600] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  <span>配片</span>
                </button>

                {confirmDiscard ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-red-400">确认放弃？</span>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDiscard(false);
                        setRestRunning(false);
                        onDiscardSession();
                      }}
                      className="min-h-[40px] px-3 rounded-lg bg-red-500/20 border border-red-500/40 text-xs font-semibold text-red-300 cursor-pointer"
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
                    className="min-h-[42px] px-3.5 rounded-xl bg-[#191F27] border border-white/10 text-xs font-medium text-slate-300 hover:text-red-400 hover:border-red-500/30 transition-colors cursor-pointer"
                  >
                    放弃本次
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleFinishWorkout}
                  className="min-h-[42px] px-4 sm:px-5 rounded-xl bg-[#C6F600] text-[#090B0E] text-xs sm:text-sm font-bold flex items-center gap-1.5 hover:bg-[#D4FF26] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>完成并保存</span>
                </button>
              </div>
            </div>

            {/* 3 Metrics Row + Progress Bar */}
            <div className="grid grid-cols-3 gap-3 pt-3.5 border-t border-white/8">
              <div>
                <div className="text-[11px] sm:text-xs text-slate-400">训练耗时</div>
                <div className="text-xl sm:text-3xl font-mono font-bold tabular-nums text-white mt-0.5">
                  {formatDuration(elapsedSeconds)}
                </div>
              </div>
              <div>
                <div className="text-[11px] sm:text-xs text-slate-400">正式组容量</div>
                <div className="text-xl sm:text-3xl font-mono font-bold tabular-nums text-[#C6F600] mt-0.5">
                  {stats.totalVolume.toLocaleString()}
                  <span className="text-xs text-slate-400 font-sans ml-0.5">kg</span>
                </div>
              </div>
              <div>
                <div className="text-[11px] sm:text-xs text-slate-400">正式完成组</div>
                <div className="text-xl sm:text-3xl font-mono font-bold tabular-nums text-white mt-0.5">
                  {stats.completedSets}
                  <span className="text-sm sm:text-base text-slate-500"> / {stats.totalSets}</span>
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
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#191F27] border border-white/10 flex items-center justify-center shrink-0">
                  <Timer className={`w-5 h-5 ${restRunning ? 'text-[#C6F600]' : 'text-slate-400'}`} />
                </div>
                <div>
                  <div className="text-[11px] sm:text-xs text-slate-400">
                    组间休息倒计时 · 打卡后自动启动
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
                          : '就绪'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {[60, 90, 120, 180].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => startRestTimer(sec)}
                    className={`min-h-[38px] px-2.5 rounded-lg font-mono tabular-nums text-xs font-semibold transition-colors cursor-pointer ${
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
                      className="min-h-[38px] px-2.5 rounded-lg bg-[#191F27] border border-white/8 font-mono tabular-nums text-xs text-slate-300 hover:text-white cursor-pointer"
                    >
                      -15s
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustRest(15)}
                      className="min-h-[38px] px-2.5 rounded-lg bg-[#191F27] border border-white/8 font-mono tabular-nums text-xs text-slate-300 hover:text-white cursor-pointer"
                    >
                      +15s
                    </button>
                    <button
                      type="button"
                      onClick={() => setRestRunning((r) => !r)}
                      aria-label={restRunning ? '暂停休息计时' : '继续休息计时'}
                      className="min-w-[38px] min-h-[38px] rounded-lg bg-[#191F27] border border-white/10 text-white hover:border-[#C6F600] flex items-center justify-center cursor-pointer"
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
                      className="min-w-[38px] min-h-[38px] rounded-lg bg-[#191F27] border border-white/10 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setSoundEnabled((s) => !s)}
                  aria-label={soundEnabled ? '关闭提示音' : '开启提示音'}
                  className="min-w-[38px] min-h-[38px] rounded-lg bg-[#191F27] border border-white/8 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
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
                const ex = exerciseMap[item.exerciseId];
                if (!ex) return null;
                const lastRef = getLastReferenceSets(logs, ex.id);
                const workingSets = item.sets.filter((s) => !s.isWarmup);
                const doneInEx = workingSets.filter((s) => s.completed).length;
                const firstActiveWeight =
                  workingSets.find((s) => !s.completed)?.weight ??
                  workingSets[0]?.weight ??
                  ex.defaultWeight;

                let workingCounter = 0;

                return (
                  <article
                    key={item.instanceId}
                    className="rounded-2xl bg-[#12161C] border border-white/8 overflow-hidden"
                  >
                    {/* Exercise Header */}
                    <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-white/8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400 font-mono tabular-nums">
                          <span className="text-[#C6F600] font-semibold">
                            {String(exIdx + 1).padStart(2, '0')}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>目标 {item.targetReps} 次</span>
                          <span aria-hidden="true">·</span>
                          <span>休 {item.restSeconds}s</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            正式 {doneInEx}/{workingSets.length} 组
                          </span>
                        </div>
                        <h2 className="mt-0.5 text-lg sm:text-xl font-bold text-white">{ex.name}</h2>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {ex.equipment === 'barbell' && (
                          <button
                            type="button"
                            onClick={() =>
                              setPlateCalcTarget({
                                open: true,
                                weight: firstActiveWeight || 60,
                                exInstanceId: item.instanceId,
                                exName: ex.name,
                              })
                            }
                            className="min-h-[38px] px-2.5 rounded-lg bg-[#191F27] border border-white/10 text-xs font-medium text-slate-200 hover:text-[#C6F600] hover:border-[#C6F600]/45 flex items-center gap-1 whitespace-nowrap cursor-pointer"
                            title="计算杠铃单侧装片"
                          >
                            <Calculator className="w-3.5 h-3.5" />
                            <span>配片</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onInspectExercise(ex)}
                          className="min-h-[38px] px-3 rounded-lg bg-[#191F27] border border-white/10 text-xs font-semibold text-[#C6F600] hover:border-[#C6F600]/50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Film className="w-3.5 h-3.5" />
                          <span>动画</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onLaunchCoach(ex)}
                          className="min-h-[38px] px-3 rounded-lg bg-[#191F27] border border-white/10 text-xs font-semibold text-slate-200 hover:text-[#C6F600] hover:border-[#C6F600]/50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Video className="w-3.5 h-3.5" />
                          <span>私教</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveExerciseFromSession(item.instanceId)}
                          aria-label={`移除 ${ex.name}`}
                          className="min-w-[38px] min-h-[38px] rounded-lg bg-[#191F27] border border-white/8 text-slate-400 hover:text-red-400 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Responsive Zero-Overflow Set Grid with ±1 Reps Steppers & Mobile Sub-Row */}
                    <div>
                      <div className="grid grid-cols-[34px_minmax(0,1fr)_minmax(0,0.88fr)_46px] sm:grid-cols-[44px_88px_minmax(0,1fr)_minmax(0,0.9fr)_68px_86px] items-center gap-2 px-3 sm:px-5 py-2 border-b border-white/6 text-[11px] text-slate-400">
                        <div>组</div>
                        <div className="hidden sm:block">上次参考</div>
                        <div className="text-center sm:text-left">重量 (kg)</div>
                        <div className="text-center">次数</div>
                        <div className="hidden sm:block text-center">RPE</div>
                        <div className="text-right">打卡</div>
                      </div>

                      <div className="divide-y divide-white/6">
                        {item.sets.map((s) => {
                          if (!s.isWarmup) workingCounter += 1;
                          const displayNum = s.isWarmup ? 'W' : String(workingCounter);
                          const ref = !s.isWarmup
                            ? lastRef?.[workingCounter - 1] ?? lastRef?.[0]
                            : null;

                          return (
                            <div
                              key={s.id}
                              className={`px-3 sm:px-5 py-2.5 transition-colors ${
                                s.completed
                                  ? s.isWarmup
                                    ? 'bg-amber-400/[0.06]'
                                    : 'bg-[#C6F600]/[0.06]'
                                  : 'hover:bg-white/[0.015]'
                              }`}
                            >
                              {/* Main Set Controls Row */}
                              <div className="grid grid-cols-[34px_minmax(0,1fr)_minmax(0,0.88fr)_46px] sm:grid-cols-[44px_88px_minmax(0,1fr)_minmax(0,0.9fr)_68px_86px] items-center gap-1.5 sm:gap-2">
                                {/* Set Number / Warm-up Toggle */}
                                <button
                                  type="button"
                                  onClick={() => handleToggleWarmup(item.instanceId, s.id)}
                                  title={s.isWarmup ? '当前为热身组，点击切换为正式组' : '点击切换为热身组 (W)'}
                                  className={`w-8 h-9 rounded-md font-mono tabular-nums text-xs font-bold flex items-center justify-center border transition-colors cursor-pointer ${
                                    s.isWarmup
                                      ? 'bg-amber-400/15 border-amber-400/40 text-amber-300'
                                      : 'bg-[#191F27] border-white/10 text-slate-200 hover:border-[#C6F600]/50'
                                  }`}
                                >
                                  {displayNum}
                                </button>

                                {/* Desktop Last Reference */}
                                <div className="hidden sm:block font-mono tabular-nums text-xs text-slate-500 truncate">
                                  {s.isWarmup ? '热身组' : ref ? `${ref.weight}×${ref.reps}` : '首次'}
                                </div>

                                {/* Weight ±2.5kg */}
                                <div className="flex items-center gap-1 min-w-0">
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
                                    className="w-7 sm:w-8 h-9 rounded-md bg-[#191F27] border border-white/8 text-slate-300 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                                  >
                                    <Minus className="w-3 h-3" />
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
                                    aria-label={`第 ${displayNum} 组重量`}
                                    className="w-full min-w-0 h-9 px-1 rounded-md bg-[#090B0E] border border-white/10 text-center font-mono tabular-nums text-sm font-semibold text-white focus:outline-none focus:border-[#C6F600]"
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
                                    className="w-7 sm:w-8 h-9 rounded-md bg-[#191F27] border border-white/8 text-slate-300 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>

                                {/* Reps ±1 Stepper */}
                                <div className="flex items-center gap-1 min-w-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateSetValue(
                                        item.instanceId,
                                        s.id,
                                        'reps',
                                        s.reps - 1
                                      )
                                    }
                                    aria-label="减少 1 次"
                                    className="w-7 sm:w-8 h-9 rounded-md bg-[#191F27] border border-white/8 text-slate-300 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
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
                                    aria-label={`第 ${displayNum} 组次数`}
                                    className="w-full min-w-0 h-9 px-1 rounded-md bg-[#090B0E] border border-white/10 text-center font-mono tabular-nums text-sm font-semibold text-white focus:outline-none focus:border-[#C6F600]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateSetValue(
                                        item.instanceId,
                                        s.id,
                                        'reps',
                                        s.reps + 1
                                      )
                                    }
                                    aria-label="增加 1 次"
                                    className="w-7 sm:w-8 h-9 rounded-md bg-[#191F27] border border-white/8 text-slate-300 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>

                                {/* Desktop RPE Selector */}
                                <div className="hidden sm:block">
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
                                    aria-label={`第 ${displayNum} 组 RPE`}
                                    className="w-full h-9 px-1.5 rounded-md bg-[#090B0E] border border-white/10 font-mono tabular-nums text-xs text-slate-200 focus:outline-none focus:border-[#C6F600]"
                                  >
                                    {[6, 7, 7.5, 8, 8.5, 9, 9.5, 10].map((v) => (
                                      <option key={v} value={v}>
                                        {v}
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                {/* Check + Desktop Delete */}
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleToggleSet(item.instanceId, s.id, item.restSeconds)
                                    }
                                    aria-label={s.completed ? '取消完成标记' : '勾选完成此组'}
                                    className={`min-w-[44px] min-h-[40px] rounded-lg font-semibold text-xs flex items-center justify-center transition-colors cursor-pointer ${
                                      s.completed
                                        ? s.isWarmup
                                          ? 'bg-amber-400 text-[#090B0E]'
                                          : 'bg-[#C6F600] text-[#090B0E]'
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
                                      className="hidden sm:flex min-w-[30px] min-h-[36px] rounded-md text-slate-500 hover:text-red-400 items-center justify-center cursor-pointer"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Mobile-Only Compact Sub-Row: Last Ref + RPE + Delete Set */}
                              <div className="sm:hidden mt-2 pt-1.5 border-t border-white/5 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                                <span className="font-mono tabular-nums truncate">
                                  {s.isWarmup
                                    ? '热身组（不计入正式容量/PR）'
                                    : ref
                                      ? `上次: ${ref.weight}kg × ${ref.reps}`
                                      : '上次: 首次记录'}
                                </span>

                                <div className="flex items-center gap-2 shrink-0">
                                  <label className="inline-flex items-center gap-1">
                                    <span className="text-slate-500">RPE</span>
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
                                      className="h-7 px-1.5 rounded bg-[#090B0E] border border-white/10 font-mono tabular-nums text-[11px] text-slate-200"
                                    >
                                      {[6, 7, 7.5, 8, 8.5, 9, 9.5, 10].map((v) => (
                                        <option key={v} value={v}>
                                          {v}
                                        </option>
                                      ))}
                                    </select>
                                  </label>

                                  {item.sets.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteSet(item.instanceId, s.id)}
                                      className="px-2 py-1 rounded text-[11px] text-slate-400 hover:text-red-400 cursor-pointer"
                                    >
                                      删组
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="px-4 sm:px-5 py-2.5 border-t border-white/6 bg-[#0E1218] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleAddSet(item.instanceId, false)}
                          className="min-h-[38px] px-3 rounded-lg text-xs font-medium text-slate-300 hover:text-[#C6F600] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>追加正式组</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddSet(item.instanceId, true)}
                          className="min-h-[38px] px-3 rounded-lg text-xs font-medium text-amber-300/90 hover:text-amber-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Flame className="w-3.5 h-3.5" />
                          <span>加一组热身</span>
                        </button>
                      </div>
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

      {/* Barbell Plate Calculator Modal */}
      <PlateCalculatorModal
        open={plateCalcTarget.open}
        initialWeight={plateCalcTarget.weight}
        exerciseName={plateCalcTarget.exName}
        onApplyWeight={
          plateCalcTarget.exInstanceId
            ? (w) => handleApplyPlateWeight(plateCalcTarget.exInstanceId!, w)
            : undefined
        }
        onClose={() => setPlateCalcTarget((p) => ({ ...p, open: false }))}
      />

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
                <div className="text-[11px] text-slate-400">正式容量</div>
                <div className="text-lg font-mono font-bold tabular-nums text-[#C6F600] mt-0.5">
                  {summaryModal.log.totalVolume.toLocaleString()}kg
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">正式组数</div>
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
              保存到本地档案并查看体格成长
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

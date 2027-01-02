import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  Film,
  History,
  RotateCcw,
  Sparkles,
  Trash2,
  TrendingUp,
  Trophy,
  Upload,
  UserRound,
} from 'lucide-react';
import { useAthlete } from '../context/AthleteContext';
import { MUSCLE_LABELS } from '../data/exercises';
import {
  Exercise,
  UserAthleteProfile,
  WeeklySchedule,
  WorkoutLog,
} from '../types/fitness';
import {
  computePersonalRecords,
  estimate1RM,
  exportLocalBackup,
  formatDuration,
  formatShortDate,
  parseLocalBackup,
} from '../utils/storage';

interface HistoryViewProps {
  schedule: WeeklySchedule;
  logs: WorkoutLog[];
  exerciseMap: Record<string, Exercise>;
  customExercises: Exercise[];
  onDeleteLog: (logId: string) => void;
  onImportBackup: (
    schedule: WeeklySchedule,
    logs: WorkoutLog[],
    customExercises?: Exercise[],
    athleteProfile?: UserAthleteProfile
  ) => void;
  onResetDefaults: () => void;
  onInspectExercise: (exercise: Exercise) => void;
  onGoSchedule: () => void;
  onNotify: (msg: string) => void;
}

function formatAxisDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  schedule,
  logs,
  exerciseMap,
  customExercises,
  onDeleteLog,
  onImportBackup,
  onResetDefaults,
  onInspectExercise,
  onGoSchedule,
  onNotify,
}) => {
  const { profile, realPhysique, onOpenProfileModal } = useAthlete();
  const [expandedId, setExpandedId] = useState<string | null>(logs[0]?.id ?? null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const personalRecords = useMemo(() => computePersonalRecords(logs), [logs]);

  const totals = useMemo(() => {
    const sessions = logs.length;
    const totalVolume = logs.reduce((sum, l) => sum + l.totalVolume, 0);
    const totalSets = logs.reduce((sum, l) => sum + l.totalSets, 0);
    return { sessions, totalVolume, totalSets };
  }, [logs]);

  // Recent 10 sessions volume trend (chronological left -> right)
  const volumeTrend = useMemo(() => {
    return [...logs]
      .slice(0, 10)
      .reverse()
      .map((l) => ({
        id: l.id,
        label: formatAxisDate(l.dateIso),
        volume: l.totalVolume,
        title: l.title,
      }));
  }, [logs]);

  // All logged exercises sorted by appearance frequency for 1RM selector
  const loggedExercises = useMemo(() => {
    const counts = new Map<string, { id: string; name: string; count: number }>();
    for (const log of logs) {
      for (const ex of log.exercises) {
        const hasWeightedWorking = ex.sets.some((s) => !s.isWarmup && s.weight > 0 && s.reps > 0);
        if (!hasWeightedWorking) continue;
        const prev = counts.get(ex.exerciseId);
        if (prev) {
          prev.count += 1;
        } else {
          counts.set(ex.exerciseId, {
            id: ex.exerciseId,
            name: ex.exerciseName,
            count: 1,
          });
        }
      }
    }
    return Array.from(counts.values()).sort((a, b) => b.count - a.count);
  }, [logs]);

  const [selectedTrendExId, setSelectedTrendExId] = useState<string>(
    loggedExercises[0]?.id ?? ''
  );

  useEffect(() => {
    if (
      loggedExercises.length > 0 &&
      !loggedExercises.some((item) => item.id === selectedTrendExId)
    ) {
      setSelectedTrendExId(loggedExercises[0].id);
    }
  }, [loggedExercises, selectedTrendExId]);

  // Epley 1RM progression points for selected exercise (chronological left -> right)
  const rmSeries = useMemo(() => {
    if (!selectedTrendExId) return [];
    const points: Array<{ id: string; label: string; est1RM: number; detail: string }> = [];
    const chronological = [...logs].reverse();
    for (const log of chronological) {
      const ex = log.exercises.find((e) => e.exerciseId === selectedTrendExId);
      if (!ex) continue;
      let best = 0;
      let bestDetail = '';
      for (const s of ex.sets) {
        if (s.isWarmup || s.weight <= 0 || s.reps <= 0) continue;
        const est = estimate1RM(s.weight, s.reps);
        if (est > best) {
          best = est;
          bestDetail = `${s.weight}kg×${s.reps}`;
        }
      }
      if (best > 0) {
        points.push({
          id: log.id,
          label: formatAxisDate(log.dateIso),
          est1RM: best,
          detail: bestDetail,
        });
      }
    }
    return points.slice(-10);
  }, [logs, selectedTrendExId]);

  const handleExport = () => {
    exportLocalBackup(schedule, logs, customExercises, profile);
    onNotify('已导出本地 JSON 备份文件（含自定义动作与替身配置）');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const backup = parseLocalBackup(text);
      onImportBackup(
        backup.schedule,
        backup.logs,
        backup.customExercises,
        backup.athleteProfile
      );
      onNotify(`已成功恢复备份（含 ${backup.logs.length} 条训练记录）`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '导入失败，请检查备份文件格式');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const maxVolumeBar = Math.max(100, ...volumeTrend.map((v) => v.volume));

  // SVG coordinates for 1RM chart
  const rmChartMetrics = useMemo(() => {
    if (rmSeries.length === 0) return null;
    const width = 420;
    const height = 148;
    const padX = 28;
    const padTop = 20;
    const padBottom = 26;
    const values = rmSeries.map((p) => p.est1RM);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const span = Math.max(5, maxVal - minVal);
    const yFloor = Math.max(0, minVal - span * 0.25);
    const yCeil = maxVal + span * 0.2;
    const innerW = width - padX * 2;
    const innerH = height - padTop - padBottom;

    const coords = rmSeries.map((pt, idx) => {
      const x =
        rmSeries.length === 1
          ? width / 2
          : padX + (idx / (rmSeries.length - 1)) * innerW;
      const ratio = (pt.est1RM - yFloor) / Math.max(1, yCeil - yFloor);
      const y = padTop + (1 - ratio) * innerH;
      return { ...pt, x, y };
    });

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const areaPath =
      coords.length >= 2
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(height - padBottom).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(height - padBottom).toFixed(1)} Z`
        : '';

    return { width, height, padBottom, coords, linePath, areaPath, latest: coords[coords.length - 1] };
  }, [rmSeries]);

  return (
    <div className="space-y-7">
      {/* Header + Local Backup Utility Bar */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">训练历史与 PR 档案</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            所有排期、打卡数据、自定义动作与本人替身均存本地设备，支持一键导出 JSON 迁移
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="min-h-[42px] px-4 rounded-xl bg-[#191F27] border border-white/10 text-xs font-semibold text-white hover:border-[#C6F600]/50 hover:text-[#C6F600] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>导出 JSON 备份</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[42px] px-4 rounded-xl bg-[#191F27] border border-white/10 text-xs font-semibold text-slate-200 hover:border-white/25 hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>导入恢复备份</span>
          </button>

          {confirmReset ? (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(false);
                  onResetDefaults();
                }}
                className="min-h-[42px] px-3.5 rounded-xl bg-red-500/20 border border-red-500/40 text-xs font-semibold text-red-300 cursor-pointer"
              >
                确认重置排期
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[42px] px-3 rounded-xl bg-[#191F27] text-xs text-slate-300 cursor-pointer"
              >
                取消
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[42px] px-3.5 rounded-xl bg-[#12161C] border border-white/8 text-xs font-medium text-slate-400 hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>重置默认排期</span>
            </button>
          )}
        </div>
      </section>

      {/* Physique Evolution Milestone Card */}
      <section className="rounded-2xl bg-[#12161C] border border-white/8 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-14 h-14 rounded-full bg-[#191F27] border-2 border-[#C6F600]/60 overflow-hidden flex items-center justify-center shrink-0">
            {profile.avatarDataUrl ? (
              <img
                src={profile.avatarDataUrl}
                alt="个人示范头像"
                className="w-full h-full object-cover"
              />
            ) : (
              <UserRound className="w-7 h-7 text-[#C6F600]" />
            )}
          </div>
          <div className="min-w-0 space-y-1 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono font-bold text-[#C6F600]">
                Lv.{realPhysique.levelNumber}
              </span>
              <h2 className="text-base sm:text-lg font-bold text-white truncate">
                {profile.displayName || '我的示范替身'} · {realPhysique.title}
              </h2>
            </div>
            <p className="text-xs text-slate-400">{realPhysique.nextTierHint}</p>
            <div className="pt-1 flex items-center gap-3 max-w-md">
              <div className="flex-1 h-2 rounded-full bg-[#191F27] overflow-hidden">
                <div
                  className="h-full bg-[#C6F600] rounded-full transition-all duration-300"
                  style={{ width: `${Math.max(5, Math.round(realPhysique.nextTierProgress * 100))}%` }}
                />
              </div>
              <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                {Math.round(realPhysique.nextTierProgress * 100)}%
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenProfileModal}
          className="min-h-[44px] px-4 rounded-xl bg-[#191F27] border border-[#C6F600]/40 text-xs font-semibold text-[#C6F600] hover:bg-[#C6F600] hover:text-[#090B0E] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {profile.avatarDataUrl ? (
            <Sparkles className="w-4 h-4" />
          ) : (
            <Camera className="w-4 h-4" />
          )}
          <span>{profile.avatarDataUrl ? '查看体格蜕变 / 调整替身' : '相机导入本人替身'}</span>
        </button>
      </section>

      {/* 4-Column Summary KPI Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="rounded-2xl bg-[#12161C] border border-white/8 p-4 sm:p-5">
          <div className="text-xs text-slate-400">累计完成训练</div>
          <div className="mt-1.5 text-2xl sm:text-3xl font-mono font-bold tabular-nums text-white">
            {totals.sessions}
            <span className="text-xs font-sans text-slate-400 ml-1">次</span>
          </div>
        </div>
        <div className="rounded-2xl bg-[#12161C] border border-white/8 p-4 sm:p-5">
          <div className="text-xs text-slate-400">累计正式组总容量</div>
          <div className="mt-1.5 text-2xl sm:text-3xl font-mono font-bold tabular-nums text-[#C6F600]">
            {totals.totalVolume.toLocaleString()}
            <span className="text-xs font-sans text-slate-400 ml-1">kg</span>
          </div>
        </div>
        <div className="rounded-2xl bg-[#12161C] border border-white/8 p-4 sm:p-5">
          <div className="text-xs text-slate-400">累计有效正式组</div>
          <div className="mt-1.5 text-2xl sm:text-3xl font-mono font-bold tabular-nums text-white">
            {totals.totalSets}
            <span className="text-xs font-sans text-slate-400 ml-1">组</span>
          </div>
        </div>
        <div className="rounded-2xl bg-[#12161C] border border-white/8 p-4 sm:p-5">
          <div className="text-xs text-slate-400">已建立 PR 动作</div>
          <div className="mt-1.5 text-2xl sm:text-3xl font-mono font-bold tabular-nums text-white">
            {personalRecords.length}
            <span className="text-xs font-sans text-slate-400 ml-1">项</span>
          </div>
        </div>
      </section>

      {/* Pure SVG Data Trend Charts (Shown once at least 1 workout is logged) */}
      {logs.length >= 1 && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
          {/* Chart 1: Recent Working Volume Bar Chart */}
          <div className="rounded-2xl bg-[#12161C] border border-white/8 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#C6F600]" />
                <h2 className="text-base font-bold text-white">近期训练容量趋势</h2>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                近 {volumeTrend.length} 次（kg）
              </span>
            </div>

            <div className="h-[160px] flex items-end gap-2 pt-4">
              {volumeTrend.map((item, idx) => {
                const heightPct = Math.max(10, Math.round((item.volume / maxVolumeBar) * 100));
                const isLatest = idx === volumeTrend.length - 1;
                return (
                  <div
                    key={item.id}
                    className="flex-1 min-w-0 h-full flex flex-col items-center justify-end gap-1.5"
                    title={`${item.title} · ${item.volume.toLocaleString()}kg`}
                  >
                    <span className="text-[10px] font-mono tabular-nums text-slate-400 truncate max-w-full">
                      {item.volume >= 1000
                        ? `${(item.volume / 1000).toFixed(1)}k`
                        : item.volume}
                    </span>
                    <div className="w-full flex-1 flex items-end">
                      <div
                        className={`w-full rounded-t-md transition-all duration-300 ${
                          isLatest
                            ? 'bg-[#C6F600]'
                            : 'bg-[#253041] hover:bg-[#3A4A63]'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-mono tabular-nums text-slate-500">
                      {item.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Chart 2: Selectable Exercise 1RM Progression Curve */}
          <div className="rounded-2xl bg-[#12161C] border border-white/8 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#C6F600]" />
                <h2 className="text-base font-bold text-white">动作估算 1RM 进步曲线</h2>
              </div>

              {loggedExercises.length > 0 && (
                <select
                  value={selectedTrendExId}
                  onChange={(e) => setSelectedTrendExId(e.target.value)}
                  aria-label="选择查看 1RM 趋势的动作"
                  className="max-w-[190px] h-8 px-2.5 rounded-lg bg-[#191F27] border border-white/10 text-xs text-white focus:outline-none focus:border-[#C6F600]"
                >
                  {loggedExercises.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {rmChartMetrics ? (
              <div className="space-y-1">
                <svg
                  viewBox={`0 0 ${rmChartMetrics.width} ${rmChartMetrics.height}`}
                  className="w-full h-[148px] overflow-visible"
                  role="img"
                  aria-label="动作估算 1RM 变化趋势图"
                >
                  <defs>
                    <linearGradient id="ironlog1rmFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#C6F600" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#C6F600" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>

                  {/* Subtle horizontal reference lines */}
                  {[0.25, 0.55, 0.85].map((ratio) => (
                    <line
                      key={ratio}
                      x1="16"
                      x2={rmChartMetrics.width - 16}
                      y1={rmChartMetrics.height * ratio - 12}
                      y2={rmChartMetrics.height * ratio - 12}
                      stroke="rgba(255,255,255,0.06)"
                      strokeDasharray="3 4"
                    />
                  ))}

                  {rmChartMetrics.areaPath && (
                    <path d={rmChartMetrics.areaPath} fill="url(#ironlog1rmFill)" />
                  )}

                  {rmChartMetrics.coords.length >= 2 && (
                    <path
                      d={rmChartMetrics.linePath}
                      fill="none"
                      stroke="#C6F600"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}

                  {rmChartMetrics.coords.map((pt, idx) => {
                    const isLast = idx === rmChartMetrics.coords.length - 1;
                    return (
                      <g key={pt.id}>
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isLast ? 4.8 : 3.5}
                          fill={isLast ? '#C6F600' : '#090B0E'}
                          stroke="#C6F600"
                          strokeWidth="2"
                        />
                        <text
                          x={pt.x}
                          y={pt.y - 9}
                          textAnchor="middle"
                          fill={isLast ? '#C6F600' : '#CBD5E1'}
                          fontSize="10"
                          fontFamily="monospace"
                          fontWeight={isLast ? '700' : '500'}
                        >
                          {pt.est1RM}
                        </text>
                        <text
                          x={pt.x}
                          y={rmChartMetrics.height - 6}
                          textAnchor="middle"
                          fill="#64748B"
                          fontSize="9.5"
                          fontFamily="monospace"
                        >
                          {pt.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono tabular-nums pt-0.5">
                  <span>最新最佳组：{rmChartMetrics.latest.detail}</span>
                  <span className="text-[#C6F600] font-semibold">
                    最新估算 1RM：{rmChartMetrics.latest.est1RM}kg
                  </span>
                </div>
              </div>
            ) : (
              <div className="h-[148px] flex items-center justify-center text-xs text-slate-500">
                记录带有负重的正式组后，这里将自动绘制估算 1RM 进步曲线
              </div>
            )}
          </div>
        </section>
      )}

      {/* Main Content Split: PR Table + Chronological Logs */}
      {logs.length === 0 ? (
        <section className="rounded-2xl bg-[#12161C] border border-white/8 p-10 sm:p-12 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#191F27] border border-white/8 text-[#C6F600] mx-auto flex items-center justify-center">
            <History className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-xl font-bold text-white">暂无本地训练记录</h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              完成一次跟练并点击「完成并保存训练」后，这里会自动沉淀训练趋势图、历史最佳重量（PR）并推动你的体格示范等级进化。
            </p>
          </div>
          <button
            type="button"
            onClick={onGoSchedule}
            className="min-h-[44px] px-6 rounded-xl bg-[#C6F600] text-[#090B0E] text-sm font-bold hover:bg-[#D4FF26] transition-colors cursor-pointer"
          >
            前往本周日程开始首次训练
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Personal Records Table */}
          <section className="xl:col-span-5 rounded-2xl bg-[#12161C] border border-white/8 overflow-hidden">
            <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#C6F600]" />
                <h2 className="text-lg font-bold text-white">个人最佳重量（PR）</h2>
              </div>
              <span className="text-xs text-slate-400 font-mono tabular-nums">
                估算 1RM（Epley）
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/6 text-[11px] text-slate-400">
                    <th className="py-2.5 pl-5 pr-2 font-medium">动作</th>
                    <th className="py-2.5 px-2 font-medium text-right">最佳组</th>
                    <th className="py-2.5 pl-2 pr-5 font-medium text-right">估算 1RM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  {personalRecords.map((pr) => {
                    const exMeta = exerciseMap[pr.exerciseId];
                    return (
                      <tr key={pr.exerciseId} className="hover:bg-white/[0.02]">
                        <td className="py-3 pl-5 pr-2">
                          <div className="flex items-center gap-2">
                            {exMeta ? (
                              <button
                                type="button"
                                onClick={() => onInspectExercise(exMeta)}
                                className="text-sm font-semibold text-white hover:text-[#C6F600] text-left cursor-pointer"
                              >
                                {pr.exerciseName}
                              </button>
                            ) : (
                              <span className="text-sm font-semibold text-white">
                                {pr.exerciseName}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {MUSCLE_LABELS[pr.muscleGroup]} · {formatShortDate(pr.achievedDateIso)}
                          </div>
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-xs text-slate-200 whitespace-nowrap">
                          {pr.maxWeight > 0 ? `${pr.maxWeight}kg × ${pr.repsAtMax}` : `自重 × ${pr.repsAtMax}`}
                        </td>
                        <td className="py-3 pl-2 pr-5 text-right font-mono tabular-nums text-sm font-bold text-[#C6F600] whitespace-nowrap">
                          {pr.estimated1RM > 0 ? `${pr.estimated1RM}kg` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Right: Chronological Workout Logs */}
          <section className="xl:col-span-7 space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-lg font-bold text-white">历次打卡明细</h2>
              <span className="text-xs text-slate-400 font-mono tabular-nums">
                共 {logs.length} 条记录
              </span>
            </div>

            {logs.map((log) => {
              const isOpen = expandedId === log.id;
              return (
                <article
                  key={log.id}
                  className="rounded-2xl bg-[#12161C] border border-white/8 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : log.id)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                        <span>{formatShortDate(log.dateIso)}</span>
                        <span aria-hidden="true">·</span>
                        <span>耗时 {formatDuration(log.durationSeconds)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{log.totalSets} 正式组</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#C6F600] font-semibold">
                          容量 {log.totalVolume.toLocaleString()}kg
                        </span>
                      </div>
                      <h3 className="mt-1 text-base font-bold text-white truncate">{log.title}</h3>
                    </div>

                    {isOpen ? (
                      <ChevronUp className="w-5 h-5 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-4 pt-2 border-t border-white/6 space-y-4">
                      <div className="space-y-3">
                        {log.exercises.map((ex, i) => {
                          const meta = exerciseMap[ex.exerciseId];
                          let workingCounter = 0;
                          return (
                            <div
                              key={`${log.id}-${ex.exerciseId}-${i}`}
                              className="p-3.5 rounded-xl bg-[#191F27] border border-white/6 space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-semibold text-white">
                                  {ex.exerciseName}
                                </span>
                                {meta && (
                                  <button
                                    type="button"
                                    onClick={() => onInspectExercise(meta)}
                                    className="text-xs text-[#C6F600] hover:underline inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Film className="w-3 h-3" />
                                    <span>看规范</span>
                                  </button>
                                )}
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono tabular-nums text-xs">
                                {ex.sets.map((s, sIdx) => {
                                  if (!s.isWarmup) workingCounter += 1;
                                  return (
                                    <div
                                      key={sIdx}
                                      className={`px-2.5 py-1.5 rounded-md flex items-center justify-between ${
                                        s.isWarmup
                                          ? 'bg-amber-400/8 border border-amber-400/20 text-amber-200/90'
                                          : 'bg-[#12161C] text-slate-300'
                                      }`}
                                    >
                                      <span className={s.isWarmup ? 'text-amber-400 font-semibold' : 'text-slate-500'}>
                                        {s.isWarmup ? '热身' : `#${workingCounter}`}
                                      </span>
                                      <span>
                                        {s.weight > 0 ? `${s.weight}kg` : '自重'} × {s.reps}
                                      </span>
                                      <span className="text-slate-500">R{s.rpe}</span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex justify-end pt-1">
                        {confirmDeleteId === log.id ? (
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-red-400">确认删除此条记录？</span>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteLog(log.id);
                                setConfirmDeleteId(null);
                              }}
                              className="min-h-[36px] px-3 rounded-lg bg-red-500/20 text-xs font-semibold text-red-300 cursor-pointer"
                            >
                              确认删除
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[36px] px-3 rounded-lg bg-[#191F27] text-xs text-slate-300 cursor-pointer"
                            >
                              取消
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(log.id)}
                            className="min-h-[36px] px-3 rounded-lg text-xs text-slate-400 hover:text-red-400 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>删除记录</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        </div>
      )}
    </div>
  );
};

import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Film,
  History,
  RotateCcw,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import { EXERCISE_MAP, MUSCLE_LABELS } from '../data/exercises';
import { Exercise, WeeklySchedule, WorkoutLog } from '../types/fitness';
import {
  computePersonalRecords,
  exportLocalBackup,
  formatDuration,
  formatShortDate,
  parseLocalBackup,
} from '../utils/storage';

interface HistoryViewProps {
  schedule: WeeklySchedule;
  logs: WorkoutLog[];
  onDeleteLog: (logId: string) => void;
  onImportBackup: (schedule: WeeklySchedule, logs: WorkoutLog[]) => void;
  onResetDefaults: () => void;
  onInspectExercise: (exercise: Exercise) => void;
  onGoSchedule: () => void;
  onNotify: (msg: string) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  schedule,
  logs,
  onDeleteLog,
  onImportBackup,
  onResetDefaults,
  onInspectExercise,
  onGoSchedule,
  onNotify,
}) => {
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

  const handleExport = () => {
    exportLocalBackup(schedule, logs);
    onNotify('已导出本地 JSON 备份文件');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const backup = parseLocalBackup(text);
      onImportBackup(backup.schedule, backup.logs);
      onNotify(`已成功恢复备份（含 ${backup.logs.length} 条训练记录）`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '导入失败，请检查备份文件格式');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="space-y-8">
      {/* Header + Local Backup Utility Bar */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">训练历史与 PR 档案</h1>
          <p className="text-sm text-slate-400 mt-1">
            所有训练排期与打卡数据均存储于当前设备浏览器本地，支持随时导出 JSON 文件备份迁移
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

      {/* 4-Column Summary KPI Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#12161C] border border-white/8 p-5">
          <div className="text-xs text-slate-400">累计完成训练</div>
          <div className="mt-1.5 text-3xl font-mono font-bold tabular-nums text-white">
            {totals.sessions}
            <span className="text-xs font-sans text-slate-400 ml-1">次</span>
          </div>
        </div>
        <div className="rounded-2xl bg-[#12161C] border border-white/8 p-5">
          <div className="text-xs text-slate-400">累计举起总容量</div>
          <div className="mt-1.5 text-3xl font-mono font-bold tabular-nums text-[#C6F600]">
            {totals.totalVolume.toLocaleString()}
            <span className="text-xs font-sans text-slate-400 ml-1">kg</span>
          </div>
        </div>
        <div className="rounded-2xl bg-[#12161C] border border-white/8 p-5">
          <div className="text-xs text-slate-400">累计有效完成组</div>
          <div className="mt-1.5 text-3xl font-mono font-bold tabular-nums text-white">
            {totals.totalSets}
            <span className="text-xs font-sans text-slate-400 ml-1">组</span>
          </div>
        </div>
        <div className="rounded-2xl bg-[#12161C] border border-white/8 p-5">
          <div className="text-xs text-slate-400">已建立 PR 动作</div>
          <div className="mt-1.5 text-3xl font-mono font-bold tabular-nums text-white">
            {personalRecords.length}
            <span className="text-xs font-sans text-slate-400 ml-1">项</span>
          </div>
        </div>
      </section>

      {/* Main Content Split: PR Table + Chronological Logs */}
      {logs.length === 0 ? (
        <section className="rounded-2xl bg-[#12161C] border border-white/8 p-12 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#191F27] border border-white/8 text-[#C6F600] mx-auto flex items-center justify-center">
            <History className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-xl font-bold text-white">暂无本地训练记录</h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              完成一次跟练并点击「完成并保存训练」后，这里会自动沉淀你的每次训练明细、总容量与各动作历史最佳重量（PR）。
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
                    const exMeta = EXERCISE_MAP[pr.exerciseId];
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
                        <span>{log.totalSets} 组</span>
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
                          const meta = EXERCISE_MAP[ex.exerciseId];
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
                                {ex.sets.map((s, sIdx) => (
                                  <div
                                    key={sIdx}
                                    className="px-2.5 py-1.5 rounded-md bg-[#12161C] text-slate-300 flex items-center justify-between"
                                  >
                                    <span className="text-slate-500">#{sIdx + 1}</span>
                                    <span>
                                      {s.weight > 0 ? `${s.weight}kg` : '自重'} × {s.reps}
                                    </span>
                                    <span className="text-slate-500">R{s.rpe}</span>
                                  </div>
                                ))}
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

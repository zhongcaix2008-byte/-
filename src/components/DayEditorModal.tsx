import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Search, Trash2, X } from 'lucide-react';
import {
  EQUIPMENT_LABELS,
  MUSCLE_LABELS,
} from '../data/exercises';
import { DayPlan, Exercise, MuscleGroup, PlannedExercise } from '../types/fitness';

interface DayEditorModalProps {
  day: DayPlan | null;
  allExercises: Exercise[];
  exerciseMap: Record<string, Exercise>;
  onClose: () => void;
  onSave: (updatedDay: DayPlan) => void;
}

const MUSCLE_FILTER_OPTIONS: Array<{ key: MuscleGroup | 'all'; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'chest', label: '胸' },
  { key: 'back', label: '背' },
  { key: 'legs', label: '腿臀' },
  { key: 'shoulders', label: '肩' },
  { key: 'arms', label: '手臂' },
  { key: 'core', label: '核心' },
];

export const DayEditorModal: React.FC<DayEditorModalProps> = ({
  day,
  allExercises,
  exerciseMap,
  onClose,
  onSave,
}) => {
  const [isRestDay, setIsRestDay] = useState(day?.isRestDay ?? false);
  const [title, setTitle] = useState(day?.title ?? '');
  const [focusSummary, setFocusSummary] = useState(day?.focusSummary ?? '');
  const [items, setItems] = useState<PlannedExercise[]>(
    day ? day.exercises.map((e) => ({ ...e })) : []
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | 'all'>('all');

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allExercises.filter((ex) => {
      if (muscleFilter !== 'all' && ex.muscleGroup !== muscleFilter) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.englishName.toLowerCase().includes(q) ||
        ex.primaryMuscles.some((m) => m.toLowerCase().includes(q))
      );
    });
  }, [allExercises, searchQuery, muscleFilter]);

  if (!day) return null;

  const handleAddExercise = (exerciseId: string) => {
    const ex = exerciseMap[exerciseId];
    if (!ex) return;
    setIsRestDay(false);
    if (title.trim() === '' || title === '恢复休息日') {
      setTitle(`${day.dayLabel}力量训练`);
    }
    setItems((prev) => [
      ...prev,
      {
        instanceId: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        exerciseId: ex.id,
        sets: ex.recommendedSets,
        targetReps: ex.recommendedReps,
        targetWeight: ex.defaultWeight,
        restSeconds: ex.restSeconds,
      },
    ]);
  };

  const handleMove = (index: number, dir: -1 | 1) => {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    setItems((prev) => {
      const clone = [...prev];
      const temp = clone[index];
      clone[index] = clone[nextIdx];
      clone[nextIdx] = temp;
      return clone;
    });
  };

  const handleRemove = (instanceId: string) => {
    setItems((prev) => prev.filter((item) => item.instanceId !== instanceId));
  };

  const handleUpdateField = (
    instanceId: string,
    field: keyof PlannedExercise,
    value: number | string
  ) => {
    setItems((prev) =>
      prev.map((item) => (item.instanceId === instanceId ? { ...item, [field]: value } : item))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedTitle = title.trim() || (isRestDay ? '恢复休息日' : `${day.dayLabel}力量训练`);
    onSave({
      ...day,
      isRestDay,
      title: cleanedTitle,
      focusSummary: focusSummary.trim(),
      exercises: isRestDay
        ? []
        : items.map((item) => ({
            ...item,
            sets: Math.max(1, Math.min(12, Math.round(Number(item.sets) || 3))),
            targetWeight: Math.max(0, Math.min(500, Number(item.targetWeight) || 0)),
            restSeconds: Math.max(15, Math.min(360, Math.round(Number(item.restSeconds) || 90))),
            targetReps: item.targetReps.trim() || '8-12',
          })),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`编辑 ${day.dayLabel} 训练计划`}
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[92vh] rounded-2xl bg-[#12161C] border border-white/10 flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/8 shrink-0">
          <div>
            <h2 className="text-xl font-bold text-white">编辑 {day.dayLabel} 训练计划</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              自由编排当日肌群主题、调整动作顺序、设定目标组数与休息秒数
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭编辑器"
            className="min-w-[44px] min-h-[44px] rounded-lg bg-[#191F27] border border-white/10 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body: 2-column on desktop */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-white/8">
          {/* Left Column: Day Settings & Planned Exercises */}
          <div className="lg:col-span-7 p-5 space-y-5">
            {/* Rest vs Train Mode */}
            <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-[#191F27] border border-white/8">
              <div>
                <div className="text-sm font-semibold text-white">当日安排类型</div>
                <div className="text-xs text-slate-400">可随时切换为力量训练日或恢复休息日</div>
              </div>
              <div className="flex items-center p-1 rounded-lg bg-[#090B0E] border border-white/8">
                <button
                  type="button"
                  onClick={() => setIsRestDay(false)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    !isRestDay ? 'bg-[#C6F600] text-[#090B0E]' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  训练日
                </button>
                <button
                  type="button"
                  onClick={() => setIsRestDay(true)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    isRestDay ? 'bg-[#C6F600] text-[#090B0E]' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  休息日
                </button>
              </div>
            </div>

            {/* Title & Summary Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">当日主题名称</span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={40}
                  placeholder="例如：推日 A · 胸 / 肩 / 三头"
                  className="w-full min-h-[42px] px-3.5 rounded-lg bg-[#090B0E] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#C6F600]"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">训练侧重点备注</span>
                <input
                  type="text"
                  value={focusSummary}
                  onChange={(e) => setFocusSummary(e.target.value)}
                  maxLength={80}
                  placeholder="例如：卧推力量主项 + 上胸容量"
                  className="w-full min-h-[42px] px-3.5 rounded-lg bg-[#090B0E] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#C6F600]"
                />
              </label>
            </div>

            {/* Exercise Sequence List */}
            {!isRestDay && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-white">
                    已排期动作（{items.length}）
                  </span>
                  <span className="text-xs text-slate-400">从右侧动作库点击「+」添加</span>
                </div>

                {items.length === 0 ? (
                  <div className="p-6 rounded-xl border border-dashed border-white/15 text-center text-sm text-slate-400">
                    尚未选择动作，请在右侧检索并添加力量训练动作。
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {items.map((item, idx) => {
                      const ex = exerciseMap[item.exerciseId];
                      if (!ex) return null;
                      return (
                        <div
                          key={item.instanceId}
                          className="p-3.5 rounded-xl bg-[#191F27] border border-white/8 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="font-mono tabular-nums text-xs text-slate-500">
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              <span className="text-sm font-semibold text-white truncate">
                                {ex.name}
                              </span>
                              <span className="text-xs text-slate-400 shrink-0">
                                {MUSCLE_LABELS[ex.muscleGroup]}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleMove(idx, -1)}
                                disabled={idx === 0}
                                aria-label="上移"
                                className="min-w-[34px] min-h-[34px] rounded-md bg-[#12161C] text-slate-300 hover:text-white disabled:opacity-30 flex items-center justify-center cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMove(idx, 1)}
                                disabled={idx === items.length - 1}
                                aria-label="下移"
                                className="min-w-[34px] min-h-[34px] rounded-md bg-[#12161C] text-slate-300 hover:text-white disabled:opacity-30 flex items-center justify-center cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemove(item.instanceId)}
                                aria-label="删除动作"
                                className="min-w-[34px] min-h-[34px] rounded-md bg-[#12161C] text-slate-400 hover:text-red-400 flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-4 gap-2">
                            <label className="space-y-1">
                              <span className="text-[11px] text-slate-400">目标组数</span>
                              <input
                                type="number"
                                min={1}
                                max={12}
                                value={item.sets}
                                onChange={(e) =>
                                  handleUpdateField(item.instanceId, 'sets', Number(e.target.value))
                                }
                                className="w-full h-9 px-2.5 rounded-md bg-[#090B0E] border border-white/10 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#C6F600]"
                              />
                            </label>
                            <label className="space-y-1">
                              <span className="text-[11px] text-slate-400">目标次数</span>
                              <input
                                type="text"
                                value={item.targetReps}
                                maxLength={12}
                                onChange={(e) =>
                                  handleUpdateField(item.instanceId, 'targetReps', e.target.value)
                                }
                                className="w-full h-9 px-2.5 rounded-md bg-[#090B0E] border border-white/10 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#C6F600]"
                              />
                            </label>
                            <label className="space-y-1">
                              <span className="text-[11px] text-slate-400">参考重量(kg)</span>
                              <input
                                type="number"
                                min={0}
                                max={500}
                                step={2.5}
                                value={item.targetWeight}
                                onChange={(e) =>
                                  handleUpdateField(
                                    item.instanceId,
                                    'targetWeight',
                                    Number(e.target.value)
                                  )
                                }
                                className="w-full h-9 px-2.5 rounded-md bg-[#090B0E] border border-white/10 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#C6F600]"
                              />
                            </label>
                            <label className="space-y-1">
                              <span className="text-[11px] text-slate-400">组间休息(秒)</span>
                              <input
                                type="number"
                                min={15}
                                max={360}
                                step={15}
                                value={item.restSeconds}
                                onChange={(e) =>
                                  handleUpdateField(
                                    item.instanceId,
                                    'restSeconds',
                                    Number(e.target.value)
                                  )
                                }
                                className="w-full h-9 px-2.5 rounded-md bg-[#090B0E] border border-white/10 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#C6F600]"
                              />
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Searchable Exercise Picker */}
          <div className="lg:col-span-5 p-5 bg-[#0D1117] flex flex-col gap-3">
            <div className="text-sm font-semibold text-white">从动作库添加动作</div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索动作或目标肌群..."
                className="w-full min-h-[40px] pl-9 pr-3 rounded-lg bg-[#12161C] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#C6F600]"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {MUSCLE_FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setMuscleFilter(opt.key)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    muscleFilter === opt.key
                      ? 'bg-[#C6F600] text-[#090B0E] font-semibold'
                      : 'bg-[#191F27] text-slate-300 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto max-h-[380px] lg:max-h-[440px] divide-y divide-white/6 border border-white/8 rounded-xl bg-[#12161C]">
              {filteredCatalog.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  未找到匹配的动作
                </div>
              ) : (
                filteredCatalog.map((ex) => (
                  <div
                    key={ex.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-white/[0.02]"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">{ex.name}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {MUSCLE_LABELS[ex.muscleGroup]} · {EQUIPMENT_LABELS[ex.equipment]} · {ex.recommendedSets}×{ex.recommendedReps}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddExercise(ex.id)}
                      className="min-w-[36px] min-h-[36px] rounded-lg bg-[#191F27] border border-white/10 text-[#C6F600] hover:bg-[#C6F600] hover:text-[#090B0E] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                      aria-label={`添加 ${ex.name}`}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-5 py-3.5 border-t border-white/8 bg-[#0D1117] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 rounded-lg bg-[#191F27] border border-white/10 text-sm font-medium text-slate-300 hover:text-white cursor-pointer"
          >
            取消
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-6 rounded-lg bg-[#C6F600] text-[#090B0E] text-sm font-bold hover:bg-[#D4FF26] transition-colors cursor-pointer"
          >
            保存 {day.dayLabel} 排期
          </button>
        </div>
      </form>
    </div>
  );
};

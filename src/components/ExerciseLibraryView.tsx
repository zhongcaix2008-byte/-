import React, { useMemo, useState } from 'react';
import { CalendarPlus, Film, RotateCcw, Search } from 'lucide-react';
import {
  DIFFICULTY_LABELS,
  EQUIPMENT_LABELS,
  EXERCISES,
  MUSCLE_LABELS,
} from '../data/exercises';
import { Equipment, Exercise, MuscleGroup } from '../types/fitness';
import { MuscleMiniPreview } from './MuscleMiniPreview';

interface ExerciseLibraryViewProps {
  onInspectExercise: (exercise: Exercise) => void;
  onQuickAddExercise: (exercise: Exercise) => void;
}

const MUSCLE_TABS: Array<{ key: MuscleGroup | 'all'; label: string }> = [
  { key: 'all', label: '全部肌群' },
  { key: 'chest', label: '胸部' },
  { key: 'back', label: '背部' },
  { key: 'legs', label: '腿臀' },
  { key: 'shoulders', label: '肩部' },
  { key: 'arms', label: '手臂' },
  { key: 'core', label: '核心' },
];

const EQUIPMENT_TABS: Array<{ key: Equipment | 'all'; label: string }> = [
  { key: 'all', label: '全部器械' },
  { key: 'barbell', label: '杠铃' },
  { key: 'dumbbell', label: '哑铃' },
  { key: 'cable', label: '绳索' },
  { key: 'machine', label: '固定器械' },
  { key: 'bodyweight', label: '自重' },
];

export const ExerciseLibraryView: React.FC<ExerciseLibraryViewProps> = ({
  onInspectExercise,
  onQuickAddExercise,
}) => {
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup | 'all'>('all');
  const [equipment, setEquipment] = useState<Equipment | 'all'>('all');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXERCISES.filter((ex) => {
      if (muscle !== 'all' && ex.muscleGroup !== muscle) return false;
      if (equipment !== 'all' && ex.equipment !== equipment) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.englishName.toLowerCase().includes(q) ||
        ex.primaryMuscles.some((m) => m.toLowerCase().includes(q)) ||
        ex.secondaryMuscles.some((m) => m.toLowerCase().includes(q))
      );
    });
  }, [query, muscle, equipment]);

  const handleReset = () => {
    setQuery('');
    setMuscle('all');
    setEquipment('all');
  };

  return (
    <div className="space-y-6">
      {/* Header + Search */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">标准动作规范与动画库</h1>
          <p className="text-sm text-slate-400 mt-1">
            涵盖 {EXERCISES.length} 项健身房核心增肌动作，全部配备生物力学动态轨迹动画、呼吸节拍与常见错误纠正
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索动作名称、英文或肌群..."
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-[#12161C] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#C6F600]"
          />
        </div>
      </section>

      {/* Segmented Filters */}
      <section className="space-y-3 pb-4 border-b border-white/8">
        <div className="flex flex-wrap items-center gap-1.5">
          {MUSCLE_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setMuscle(tab.key)}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                muscle === tab.key
                  ? 'bg-[#C6F600] text-[#090B0E]'
                  : 'bg-[#12161C] border border-white/8 text-slate-300 hover:border-white/20 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#12161C] border border-white/8">
            {EQUIPMENT_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setEquipment(tab.key)}
                className={`min-h-[34px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  equipment === tab.key
                    ? 'bg-[#191F27] text-[#C6F600] font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="text-xs text-slate-400 font-mono tabular-nums">
            已筛选 {filtered.length} / {EXERCISES.length} 项动作
          </div>
        </div>
      </section>

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#12161C] border border-white/8 p-12 text-center space-y-4">
          <div className="text-lg font-bold text-white">未找到符合条件的动作</div>
          <p className="text-sm text-slate-400">
            请尝试更换肌群、器械筛选条件或清空搜索关键词。
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#191F27] border border-white/10 text-xs font-semibold text-[#C6F600] inline-flex items-center gap-1.5 hover:border-[#C6F600]/40 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>重置全部筛选</span>
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((ex) => {
            const hasValidPhoto = Boolean(ex.referenceImage && !brokenImages[ex.id]);

            return (
              <article
                key={ex.id}
                className="rounded-2xl bg-[#12161C] border border-white/8 hover:border-white/20 transition-colors flex flex-col justify-between overflow-hidden"
              >
                <div>
                  {/* Optional Studio Reference Banner for Flagship Compound Lifts */}
                  {hasValidPhoto && ex.referenceImage ? (
                    <button
                      type="button"
                      onClick={() => onInspectExercise(ex)}
                      className="relative w-full aspect-16/9 overflow-hidden bg-[#0D1117] block text-left group cursor-pointer"
                    >
                      <img
                        src={ex.referenceImage}
                        alt={`${ex.name} 标准体态示范`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [ex.id]: true }))
                        }
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#12161C] via-[#12161C]/20 to-transparent" />
                      <span className="absolute bottom-3 left-4 text-[11px] font-mono tabular-nums text-[#C6F600]">
                        动态轨迹动画 · 实拍参考 · 节拍 {ex.tempo.join('-')}
                      </span>
                    </button>
                  ) : null}

                  <div className="p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                          <span>{MUSCLE_LABELS[ex.muscleGroup]}</span>
                          <span aria-hidden="true">·</span>
                          <span>{EQUIPMENT_LABELS[ex.equipment]}</span>
                          <span aria-hidden="true">·</span>
                          <span>{DIFFICULTY_LABELS[ex.difficulty]}</span>
                        </div>
                        <h2 className="mt-1 text-lg font-bold text-white leading-snug">
                          {ex.name}
                        </h2>
                        <p className="text-xs text-slate-500 truncate">{ex.englishName}</p>
                      </div>
                      <MuscleMiniPreview
                        muscleGroup={ex.muscleGroup}
                        primaryMuscles={ex.primaryMuscles}
                        secondaryMuscles={ex.secondaryMuscles}
                        size="sm"
                      />
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-300">
                      <div>
                        <span className="text-slate-500">主练肌群：</span>
                        <span>{ex.primaryMuscles.join('、')}</span>
                      </div>
                      <div className="font-mono tabular-nums text-slate-400">
                        推荐 {ex.recommendedSets} 组 × {ex.recommendedReps} 次 · 休 {ex.restSeconds}s · 节拍 {ex.tempo.join('-')}
                      </div>
                    </div>

                    <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                      常见避坑：{ex.mistakes[0]?.wrong}
                    </p>
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-white/6 bg-[#0E1218] flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onInspectExercise(ex)}
                    className="flex-1 min-h-[42px] px-3.5 rounded-lg bg-[#191F27] border border-white/10 text-xs font-semibold text-[#C6F600] hover:bg-[#C6F600] hover:text-[#090B0E] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>动画与规范</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickAddExercise(ex)}
                    className="min-h-[42px] px-3.5 rounded-lg bg-[#191F27] border border-white/10 text-xs font-medium text-slate-200 hover:border-white/25 hover:text-white flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    <span>加入日程</span>
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
};

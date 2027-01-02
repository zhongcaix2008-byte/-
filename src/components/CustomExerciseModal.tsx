import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { DIFFICULTY_LABELS, EQUIPMENT_LABELS, MUSCLE_LABELS } from '../data/exercises';
import {
  AnimationPattern,
  Difficulty,
  Equipment,
  Exercise,
  MuscleGroup,
} from '../types/fitness';

interface CustomExerciseModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (exercise: Exercise) => void;
}

const DEFAULT_PATTERN_BY_MUSCLE: Record<MuscleGroup, AnimationPattern> = {
  chest: 'bench_press',
  back: 'barbell_row',
  legs: 'back_squat',
  shoulders: 'overhead_press',
  arms: 'bicep_curl',
  core: 'dead_bug',
};

const ANIMATION_TEMPLATE_OPTIONS: Array<{ value: AnimationPattern; label: string }> = [
  { value: 'bench_press', label: '卧推 / 平板推举轨迹' },
  { value: 'incline_press', label: '上斜推举轨迹' },
  { value: 'chest_fly', label: '夹胸 / 飞鸟轨迹' },
  { value: 'parallel_dips', label: '双杠臂屈伸轨迹' },
  { value: 'barbell_row', label: '俯身划船轨迹' },
  { value: 'single_arm_row', label: '单臂哑铃划船轨迹' },
  { value: 'lat_pulldown', label: '高位下拉轨迹' },
  { value: 'pull_up', label: '引体向上轨迹' },
  { value: 'cable_row', label: '坐姿划船轨迹' },
  { value: 'back_squat', label: '深蹲轨迹' },
  { value: 'bulgarian_split_squat', label: '保加利亚分腿蹲轨迹' },
  { value: 'barbell_hip_thrust', label: '臀推轨迹' },
  { value: 'leg_press', label: '腿举轨迹' },
  { value: 'conventional_deadlift', label: '硬拉轨迹' },
  { value: 'rdl_deadlift', label: '罗马尼亚硬拉轨迹' },
  { value: 'leg_extension', label: '坐姿腿屈伸轨迹' },
  { value: 'leg_curl', label: '俯卧腿弯举轨迹' },
  { value: 'overhead_press', label: '站姿推举轨迹' },
  { value: 'seated_db_press', label: '坐姿推举轨迹' },
  { value: 'lateral_raise', label: '侧平举轨迹' },
  { value: 'face_pull', label: '面拉轨迹' },
  { value: 'bicep_curl', label: '弯举轨迹' },
  { value: 'incline_curl', label: '上斜弯举轨迹' },
  { value: 'tricep_pushdown', label: '三头下压轨迹' },
  { value: 'overhead_tricep', label: '颈后臂屈伸轨迹' },
  { value: 'core_crunch', label: '卷腹轨迹' },
  { value: 'hanging_leg_raise', label: '悬垂举腿轨迹' },
  { value: 'dead_bug', label: '死虫式核心稳定轨迹' },
];

const CONCENTRIC_FIRST_PATTERNS = new Set<AnimationPattern>([
  'conventional_deadlift',
  'barbell_hip_thrust',
  'leg_extension',
  'leg_curl',
  'barbell_row',
  'lat_pulldown',
  'pull_up',
  'cable_row',
  'single_arm_row',
  'overhead_press',
  'seated_db_press',
  'lateral_raise',
  'face_pull',
  'bicep_curl',
  'incline_curl',
  'tricep_pushdown',
  'core_crunch',
  'hanging_leg_raise',
]);

export const CustomExerciseModal: React.FC<CustomExerciseModalProps> = ({
  open,
  onClose,
  onCreate,
}) => {
  const [name, setName] = useState('');
  const [englishName, setEnglishName] = useState('');
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup>('chest');
  const [equipment, setEquipment] = useState<Equipment>('dumbbell');
  const [difficulty, setDifficulty] = useState<Difficulty>('intermediate');
  const [primaryText, setPrimaryText] = useState('');
  const [recommendedSets, setRecommendedSets] = useState(4);
  const [recommendedReps, setRecommendedReps] = useState('8-12');
  const [restSeconds, setRestSeconds] = useState(90);
  const [defaultWeight, setDefaultWeight] = useState(20);
  const [animationPattern, setAnimationPattern] = useState<AnimationPattern>('bench_press');
  const [cue1, setCue1] = useState('');
  const [cue2, setCue2] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleMuscleChange = (nextMuscle: MuscleGroup) => {
    setMuscleGroup(nextMuscle);
    setAnimationPattern(DEFAULT_PATTERN_BY_MUSCLE[nextMuscle]);
  };

  const resetForm = () => {
    setName('');
    setEnglishName('');
    setMuscleGroup('chest');
    setEquipment('dumbbell');
    setDifficulty('intermediate');
    setPrimaryText('');
    setRecommendedSets(4);
    setRecommendedReps('8-12');
    setRestSeconds(90);
    setDefaultWeight(20);
    setAnimationPattern('bench_press');
    setCue1('');
    setCue2('');
    setErrorMsg(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = name.trim();
    if (!cleanedName) {
      setErrorMsg('请输入动作中文名称');
      return;
    }

    const parsedPrimary = primaryText
      .split(/[、,，/\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const executionSteps = [cue1.trim(), cue2.trim()].filter(Boolean);

    const customExercise: Exercise = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanedName,
      englishName: englishName.trim() || 'Custom Strength Exercise',
      muscleGroup,
      primaryMuscles:
        parsedPrimary.length > 0 ? parsedPrimary : [MUSCLE_LABELS[muscleGroup]],
      secondaryMuscles: ['核心稳定肌'],
      equipment,
      difficulty,
      recommendedSets: Math.max(1, Math.min(12, Math.round(Number(recommendedSets) || 3))),
      recommendedReps: recommendedReps.trim() || '8-12',
      restSeconds: Math.max(15, Math.min(360, Math.round(Number(restSeconds) || 90))),
      defaultWeight:
        equipment === 'bodyweight'
          ? 0
          : Math.max(0, Math.min(500, Number(defaultWeight) || 0)),
      tempo: [2, 1, 1, 1],
      concentricFirst: CONCENTRIC_FIRST_PATTERNS.has(animationPattern),
      animationPattern,
      setup: ['保持核心收紧与脊柱中立位，调整好器械握距与身体稳定支撑。'],
      execution:
        executionSteps.length > 0
          ? executionSteps
          : ['发力阶段专注目标肌群收缩，离心阶段慢速受控回落。'],
      breathing: '发力阶段缓慢呼气，离心回落阶段吸气维持腹压稳定。',
      mistakes: [
        {
          wrong: '使用惯性借力或核心松垮导致代偿',
          fix: '降低重量至可全程控制的负荷，确保动作末端保持稳定停顿。',
        },
      ],
      isCustom: true,
    };

    onCreate(customExercise);
    resetForm();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="新建自定义动作"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[92vh] rounded-2xl bg-[#12161C] border border-white/10 flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-lg font-bold text-white">新建自定义训练动作</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              保存于本地设备，可直接排入每周日程、跟练打卡并随 JSON 备份迁移
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭新建动作弹窗"
            className="min-w-[40px] min-h-[40px] rounded-lg bg-[#191F27] border border-white/10 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {errorMsg && (
            <div className="px-3.5 py-2.5 rounded-xl bg-red-500/12 border border-red-500/35 text-xs text-red-300">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-slate-300">
                动作中文名称 <span className="text-[#C6F600]">*</span>
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                maxLength={32}
                placeholder="如：哈克深蹲 / 绳索下拉"
                className="w-full min-h-[42px] px-3.5 rounded-lg bg-[#090B0E] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#C6F600]"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-medium text-slate-300">英文名称（选填）</span>
              <input
                type="text"
                value={englishName}
                onChange={(e) => setEnglishName(e.target.value)}
                maxLength={48}
                placeholder="如：Hack Squat"
                className="w-full min-h-[42px] px-3.5 rounded-lg bg-[#090B0E] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#C6F600]"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-slate-300">目标肌群</span>
              <select
                value={muscleGroup}
                onChange={(e) => handleMuscleChange(e.target.value as MuscleGroup)}
                className="w-full min-h-[42px] px-2.5 rounded-lg bg-[#090B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#C6F600]"
              >
                {(Object.keys(MUSCLE_LABELS) as MuscleGroup[]).map((m) => (
                  <option key={m} value={m}>
                    {MUSCLE_LABELS[m]}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-medium text-slate-300">使用器械</span>
              <select
                value={equipment}
                onChange={(e) => setEquipment(e.target.value as Equipment)}
                className="w-full min-h-[42px] px-2.5 rounded-lg bg-[#090B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#C6F600]"
              >
                {(Object.keys(EQUIPMENT_LABELS) as Equipment[]).map((eq) => (
                  <option key={eq} value={eq}>
                    {EQUIPMENT_LABELS[eq]}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-medium text-slate-300">难度等级</span>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                className="w-full min-h-[42px] px-2.5 rounded-lg bg-[#090B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#C6F600]"
              >
                {(Object.keys(DIFFICULTY_LABELS) as Difficulty[]).map((diff) => (
                  <option key={diff} value={diff}>
                    {DIFFICULTY_LABELS[diff]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-slate-300">主练肌群（空格或逗号分隔）</span>
              <input
                type="text"
                value={primaryText}
                onChange={(e) => setPrimaryText(e.target.value)}
                maxLength={48}
                placeholder="如：股四头肌 臀大肌"
                className="w-full min-h-[42px] px-3.5 rounded-lg bg-[#090B0E] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#C6F600]"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-medium text-slate-300">参考示范动画模板</span>
              <select
                value={animationPattern}
                onChange={(e) => setAnimationPattern(e.target.value as AnimationPattern)}
                className="w-full min-h-[42px] px-2.5 rounded-lg bg-[#090B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#C6F600]"
              >
                {ANIMATION_TEMPLATE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">推荐组数</span>
              <input
                type="number"
                min={1}
                max={12}
                value={recommendedSets}
                onChange={(e) => setRecommendedSets(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-lg bg-[#090B0E] border border-white/10 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#C6F600]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">推荐次数</span>
              <input
                type="text"
                value={recommendedReps}
                maxLength={12}
                onChange={(e) => setRecommendedReps(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#090B0E] border border-white/10 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#C6F600]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">组间休息(秒)</span>
              <input
                type="number"
                min={15}
                max={360}
                step={15}
                value={restSeconds}
                onChange={(e) => setRestSeconds(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-lg bg-[#090B0E] border border-white/10 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#C6F600]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">默认重量(kg)</span>
              <input
                type="number"
                min={0}
                max={500}
                step={2.5}
                disabled={equipment === 'bodyweight'}
                value={equipment === 'bodyweight' ? 0 : defaultWeight}
                onChange={(e) => setDefaultWeight(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-lg bg-[#090B0E] border border-white/10 text-xs font-mono tabular-nums text-white disabled:opacity-45 focus:outline-none focus:border-[#C6F600]"
              />
            </label>
          </div>

          <div className="space-y-2.5 pt-1 border-t border-white/8">
            <div className="text-xs font-semibold text-slate-300">个人发力要点备注（选填）</div>
            <input
              type="text"
              value={cue1}
              onChange={(e) => setCue1(e.target.value)}
              maxLength={80}
              placeholder="要点 1：例如 下放时膝盖对准脚尖，底端停顿 1 秒"
              className="w-full min-h-[40px] px-3.5 rounded-lg bg-[#090B0E] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#C6F600]"
            />
            <input
              type="text"
              value={cue2}
              onChange={(e) => setCue2(e.target.value)}
              maxLength={80}
              placeholder="要点 2：例如 发力时肩胛骨下沉固定，避免耸肩代偿"
              className="w-full min-h-[40px] px-3.5 rounded-lg bg-[#090B0E] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#C6F600]"
            />
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-white/8 bg-[#0D1117] flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl bg-[#191F27] border border-white/10 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
          >
            取消
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-5 rounded-xl bg-[#C6F600] text-[#090B0E] text-xs font-bold hover:bg-[#D4FF26] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>保存到本地动作库</span>
          </button>
        </div>
      </form>
    </div>
  );
};

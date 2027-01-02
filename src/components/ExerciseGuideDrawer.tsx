import React, { useState } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  Dumbbell,
  Play,
  Video,
  Wind,
  X,
} from 'lucide-react';
import {
  DIFFICULTY_LABELS,
  EQUIPMENT_LABELS,
  MUSCLE_LABELS,
} from '../data/exercises';
import { DayPlan, Exercise } from '../types/fitness';
import { BiomechanicalAnimator } from './BiomechanicalAnimator';
import { MuscleMiniPreview } from './MuscleMiniPreview';

interface ExerciseGuideDrawerProps {
  exercise: Exercise | null;
  onClose: () => void;
  days?: DayPlan[];
  onAddToDay?: (dayIndex: number, exercise: Exercise) => void;
  onLaunchCoach?: (exercise: Exercise) => void;
}

export const ExerciseGuideDrawer: React.FC<ExerciseGuideDrawerProps> = ({
  exercise,
  onClose,
  days,
  onAddToDay,
  onLaunchCoach,
}) => {
  const [visualMode, setVisualMode] = useState<'animation' | 'photo'>('animation');
  const [imgError, setImgError] = useState(false);
  const [showDayPicker, setShowDayPicker] = useState(false);
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);

  if (!exercise) return null;

  const hasPhoto = Boolean(exercise.referenceImage);
  const activeVisual = hasPhoto ? visualMode : 'animation';

  const handleConfirmAdd = () => {
    if (!onAddToDay) return;
    onAddToDay(selectedDayIndex, exercise);
    setShowDayPicker(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`${exercise.name} 动作规范与动画导引`}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl h-full bg-[#12161C] border-l border-white/10 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Drawer Header */}
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-white/8 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>{MUSCLE_LABELS[exercise.muscleGroup]}</span>
              <span aria-hidden="true">·</span>
              <span>{EQUIPMENT_LABELS[exercise.equipment]}</span>
              <span aria-hidden="true">·</span>
              <span>{DIFFICULTY_LABELS[exercise.difficulty]}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                推荐 {exercise.recommendedSets} 组 × {exercise.recommendedReps} 次
              </span>
            </div>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-white">
              {exercise.name}
            </h2>
            <p className="text-xs text-slate-400">{exercise.englishName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭动作规范面板"
            className="min-w-[44px] min-h-[44px] rounded-lg border border-white/10 bg-[#191F27] text-slate-300 hover:text-white hover:border-white/20 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Visual Guide Section: Animated Biomechanics + Optional Studio Photo Toggle */}
          <section className="space-y-3">
            {hasPhoto && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-400">动作演示视图</span>
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#090B0E] border border-white/8">
                  <button
                    type="button"
                    onClick={() => setVisualMode('animation')}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      activeVisual === 'animation'
                        ? 'bg-[#C6F600] text-[#090B0E] font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    动态轨迹动画
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setImgError(false);
                      setVisualMode('photo');
                    }}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      activeVisual === 'photo'
                        ? 'bg-[#C6F600] text-[#090B0E] font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    实拍体态参考
                  </button>
                </div>
              </div>
            )}

            {activeVisual === 'animation' ? (
              <BiomechanicalAnimator exercise={exercise} />
            ) : (
              <div className="relative rounded-xl overflow-hidden border border-white/10 bg-[#0D1117] aspect-4/3">
                {!imgError && exercise.referenceImage ? (
                  <>
                    <img
                      src={exercise.referenceImage}
                      alt={`${exercise.name} 标准实拍体态示范`}
                      referrerPolicy="no-referrer"
                      onError={() => setImgError(true)}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-[#090B0E]/90 via-[#090B0E]/40 to-transparent">
                      <p className="text-xs text-slate-200">
                        标准体态示范 · 切换回「动态轨迹动画」可查看 0.5× 慢放与发力节拍
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-400 p-6">
                    <Dumbbell className="w-8 h-8 text-[#C6F600]" />
                    <span className="text-sm font-medium text-slate-200">{exercise.name}</span>
                    <button
                      type="button"
                      onClick={() => setVisualMode('animation')}
                      className="mt-1 px-3 py-1.5 rounded-lg bg-[#191F27] text-xs text-[#C6F600] hover:bg-[#222A35] cursor-pointer"
                    >
                      查看动态轨迹动画
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Target Muscle Breakdown */}
          <section className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-[#191F27] border border-white/8">
            <MuscleMiniPreview
              muscleGroup={exercise.muscleGroup}
              primaryMuscles={exercise.primaryMuscles}
              secondaryMuscles={exercise.secondaryMuscles}
              size="md"
            />
            <div className="space-y-2.5 min-w-0 flex-1">
              <div>
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <span className="inline-block w-2 h-2 rounded-xs bg-[#C6F600]" />
                  <span>主动发力肌群（主练）</span>
                </div>
                <div className="text-sm font-semibold text-white mt-0.5">
                  {exercise.primaryMuscles.join(' · ')}
                </div>
              </div>
              {exercise.secondaryMuscles.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <span className="inline-block w-2 h-2 rounded-xs bg-[#F59E0B]" />
                    <span>协同稳定肌群（辅助）</span>
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5">
                    {exercise.secondaryMuscles.join(' · ')}
                  </div>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-400 font-mono tabular-nums">
                <span>建议组间休息 {exercise.restSeconds}s</span>
                <span aria-hidden="true">·</span>
                <span>标准节拍 {exercise.tempo.join('-')}</span>
              </div>
            </div>
          </section>

          {/* Setup Posture */}
          <section className="space-y-2.5">
            <h3 className="text-lg font-bold text-white tracking-tight">01. 准备姿势</h3>
            <ol className="space-y-2">
              {exercise.setup.map((item, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm text-slate-300 leading-relaxed">
                  <span className="font-mono tabular-nums text-xs font-semibold text-[#C6F600] mt-1 shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ol>
          </section>

          {/* Execution Steps */}
          <section className="space-y-2.5 pt-2 border-t border-white/8">
            <h3 className="text-lg font-bold text-white tracking-tight">02. 发力执行步骤</h3>
            <ol className="space-y-2">
              {exercise.execution.map((item, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm text-slate-300 leading-relaxed">
                  <Play className="w-3.5 h-3.5 text-[#C6F600] mt-1 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ol>
          </section>

          {/* Breathing Rhythm */}
          <section className="p-4 rounded-xl bg-[#191F27] border border-white/8 space-y-1.5">
            <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold">
              <Wind className="w-4 h-4" />
              <span>呼吸节奏与核心支撑</span>
            </div>
            <p className="text-sm text-slate-200 leading-relaxed">{exercise.breathing}</p>
          </section>

          {/* Common Mistakes & Fixes */}
          <section className="space-y-3 pt-2 border-t border-white/8">
            <h3 className="text-lg font-bold text-white tracking-tight">03. 常见错误与纠正方案</h3>
            <div className="space-y-3">
              {exercise.mistakes.map((m, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl bg-[#191F27] border border-white/8 space-y-2.5"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
                    <div className="text-sm text-slate-200 leading-relaxed">
                      <span className="font-semibold text-red-400 mr-1.5">常见错误：</span>
                      {m.wrong}
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 pt-2 border-t border-white/6">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                    <div className="text-sm text-slate-300 leading-relaxed">
                      <span className="font-semibold text-emerald-400 mr-1.5">纠正方案：</span>
                      {m.fix}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Sticky Footer: Quick Coach + Add to Schedule */}
        {((days && onAddToDay) || onLaunchCoach) && (
          <div className="px-5 py-3.5 border-t border-white/8 bg-[#0D1117] shrink-0">
            {showDayPicker && days && onAddToDay ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span>选择要加入的训练日：</span>
                  <button
                    type="button"
                    onClick={() => setShowDayPicker(false)}
                    className="text-slate-400 hover:text-white cursor-pointer"
                  >
                    取消
                  </button>
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {days.map((d) => (
                    <button
                      key={d.dayIndex}
                      type="button"
                      onClick={() => setSelectedDayIndex(d.dayIndex)}
                      className={`min-h-[40px] rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        selectedDayIndex === d.dayIndex
                          ? 'bg-[#C6F600] text-[#090B0E] font-bold'
                          : 'bg-[#191F27] text-slate-300 hover:bg-[#222A35]'
                      }`}
                    >
                      {d.dayLabel.replace('周', '')}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleConfirmAdd}
                  className="w-full min-h-[44px] rounded-lg bg-[#C6F600] text-[#090B0E] text-sm font-semibold hover:bg-[#D4FF26] transition-colors cursor-pointer"
                >
                  确认加入到 {days[selectedDayIndex]?.dayLabel}（{days[selectedDayIndex]?.isRestDay ? '转为训练日' : days[selectedDayIndex]?.title}）
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {onLaunchCoach && (
                  <button
                    type="button"
                    onClick={() => onLaunchCoach(exercise)}
                    className="min-h-[44px] px-4 rounded-lg bg-[#191F27] border border-white/12 text-white text-sm font-semibold flex items-center justify-center gap-2 hover:border-[#C6F600]/50 hover:text-[#C6F600] transition-colors cursor-pointer"
                  >
                    <Video className="w-4 h-4 text-[#C6F600]" />
                    <span>摄像头实时指导</span>
                  </button>
                )}
                {days && onAddToDay && (
                  <button
                    type="button"
                    onClick={() => setShowDayPicker(true)}
                    className="min-h-[44px] px-4 rounded-lg bg-[#C6F600] text-[#090B0E] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#D4FF26] transition-colors cursor-pointer"
                  >
                    <CalendarPlus className="w-4 h-4" />
                    <span>加入本周日程</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

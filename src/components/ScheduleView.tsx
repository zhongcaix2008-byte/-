import React, { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Camera,
  Coffee,
  Dumbbell,
  Edit3,
  Film,
  Layers,
  Play,
  Video,
  X,
} from 'lucide-react';
import { useAthlete } from '../context/AthleteContext';
import {
  EQUIPMENT_LABELS,
  HERO_GYM_IMAGE,
  MUSCLE_LABELS,
} from '../data/exercises';
import { SPLIT_TEMPLATES } from '../data/templates';
import {
  ActiveSession,
  DayPlan,
  Exercise,
  SplitTemplate,
  WeeklySchedule,
} from '../types/fitness';
import { getTodayDayIndex } from '../utils/storage';
import { MuscleMiniPreview } from './MuscleMiniPreview';

interface ScheduleViewProps {
  schedule: WeeklySchedule;
  exerciseMap: Record<string, Exercise>;
  activeSession: ActiveSession | null;
  onStartDayWorkout: (day: DayPlan) => void;
  onResumeWorkout: () => void;
  onEditDay: (day: DayPlan) => void;
  onApplyTemplate: (template: SplitTemplate) => void;
  onInspectExercise: (exercise: Exercise) => void;
  onLaunchCoach: (exercise: Exercise) => void;
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  schedule,
  exerciseMap,
  activeSession,
  onStartDayWorkout,
  onResumeWorkout,
  onEditDay,
  onApplyTemplate,
  onInspectExercise,
  onLaunchCoach,
}) => {
  const { profile, realPhysique, onOpenProfileModal } = useAthlete();
  const todayIdx = getTodayDayIndex();
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(todayIdx);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const todayPlan = schedule.days[todayIdx] ?? schedule.days[0];
  const selectedDay = schedule.days[selectedDayIdx] ?? schedule.days[0];

  const trainingDaysCount = schedule.days.filter((d) => !d.isRestDay).length;
  const weeklyTotalSets = schedule.days.reduce(
    (sum, d) => sum + d.exercises.reduce((s, ex) => s + ex.sets, 0),
    0
  );

  const selectedDaySets = selectedDay.exercises.reduce((s, ex) => s + ex.sets, 0);
  const estimatedMinutes = selectedDay.isRestDay
    ? 0
    : Math.max(
        20,
        Math.round(
          selectedDay.exercises.reduce(
            (sec, ex) => sec + ex.sets * (45 + ex.restSeconds),
            0
          ) / 60
        )
      );

  const handleConfirmTemplate = (template: SplitTemplate) => {
    onApplyTemplate(template);
    setShowTemplateModal(false);
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Hero Focus Banner — Streamlined on Mobile, 2-Column Balanced Split on Desktop */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-stretch">
        <div className="lg:col-span-7 rounded-2xl bg-[#12161C] border border-white/8 p-5 sm:p-7 flex flex-col justify-between gap-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
              <span>{schedule.templateName}</span>
              <span aria-hidden="true">·</span>
              <span>今日（{todayPlan.dayLabel}）</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                本周 {trainingDaysCount} 练 / {weeklyTotalSets} 组
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
              {todayPlan.isRestDay ? '今日为恢复休息日' : todayPlan.title}
            </h1>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
              {todayPlan.focusSummary ||
                (todayPlan.isRestDay
                  ? '肌纤维在休息中完成超量恢复，建议保证优质蛋白与充足睡眠。'
                  : '专注标准轨迹与渐进超负荷，每组记录重量与次数。')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {activeSession ? (
              <button
                type="button"
                onClick={onResumeWorkout}
                className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#C6F600] text-[#090B0E] text-sm font-bold flex items-center gap-2 hover:bg-[#D4FF26] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>继续训练（{activeSession.title}）</span>
              </button>
            ) : !todayPlan.isRestDay && todayPlan.exercises.length > 0 ? (
              <button
                type="button"
                onClick={() => onStartDayWorkout(todayPlan)}
                className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#C6F600] text-[#090B0E] text-sm font-bold flex items-center gap-2 hover:bg-[#D4FF26] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>开始今日训练</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onEditDay(todayPlan)}
                className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#C6F600] text-[#090B0E] text-sm font-bold flex items-center gap-2 hover:bg-[#D4FF26] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                <span>安排今日动作</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowTemplateModal(true)}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#191F27] border border-white/10 text-slate-200 text-sm font-medium flex items-center gap-2 hover:border-white/20 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <Layers className="w-4 h-4 text-slate-400" />
              <span>切换模板</span>
            </button>

            <button
              type="button"
              onClick={onOpenProfileModal}
              className="min-h-[46px] px-3.5 py-2 rounded-xl bg-[#191F27] border border-white/10 hover:border-[#C6F600]/45 text-slate-200 hover:text-white text-xs sm:text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              {profile.avatarDataUrl ? (
                <img
                  src={profile.avatarDataUrl}
                  alt="个人示范头像"
                  className="w-6 h-6 rounded-full object-cover border border-[#C6F600]/70 shrink-0"
                />
              ) : (
                <Camera className="w-4 h-4 text-[#C6F600] shrink-0" />
              )}
              <span>
                {profile.avatarDataUrl ? '专属替身' : '导入本人替身'}
              </span>
              <span className="font-mono tabular-nums text-[11px] font-bold text-[#C6F600]">
                Lv.{realPhysique.levelNumber}
              </span>
            </button>
          </div>
        </div>

        {/* Hero Visual Anchor (shown on tablet/desktop to keep mobile first screen focused on actions) */}
        <div className="hidden md:block lg:col-span-5 relative rounded-2xl overflow-hidden border border-white/8 bg-[#12161C] min-h-[210px]">
          {!heroImgFailed ? (
            <>
              <img
                src={HERO_GYM_IMAGE}
                alt="力量训练区与标准奥林匹克杠铃"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover lg:absolute lg:inset-0"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#090B0E]/90 via-[#090B0E]/25 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-5 flex items-end justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-300">科学增肌原则</div>
                  <div className="text-lg font-bold text-white tracking-tight">
                    规范轨迹 · 控制离心 · 渐进超负荷
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums shrink-0">
                  <div className="text-2xl font-bold text-[#C6F600]">
                    {todayPlan.isRestDay ? 'REST' : `${todayPlan.exercises.length} 项`}
                  </div>
                  <div className="text-[11px] text-slate-300">今日规划</div>
                </div>
              </div>
            </>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#161C24] to-[#0B0E13]">
              <Dumbbell className="w-10 h-10 text-[#C6F600] mb-3" />
              <div className="text-lg font-bold text-white">铁纪 IronLog 力量训练台</div>
              <p className="text-xs text-slate-400 mt-1">规范轨迹 · 渐进超负荷</p>
            </div>
          )}
        </div>
      </section>

      {/* Weekly 7-Day Selector — Zero Horizontal Overflow on Mobile */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg sm:text-2xl font-bold text-white tracking-tight">每周分化排期</h2>
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-400 font-mono tabular-nums">
            <Calendar className="w-3.5 h-3.5 text-slate-500" />
            <span>本地自动保存</span>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {schedule.days.map((day) => {
            const isSelected = day.dayIndex === selectedDay.dayIndex;
            const isToday = day.dayIndex === todayIdx;
            const daySets = day.exercises.reduce((s, e) => s + e.sets, 0);
            const mobileChar = day.dayLabel.replace('周', '');

            return (
              <button
                key={day.dayIndex}
                type="button"
                onClick={() => setSelectedDayIdx(day.dayIndex)}
                className={`min-h-[64px] md:min-h-[84px] p-1.5 sm:p-3 rounded-xl border text-center md:text-left transition-colors flex flex-col justify-between items-center md:items-stretch cursor-pointer ${
                  isSelected
                    ? 'bg-[#191F27] border-[#C6F600]'
                    : 'bg-[#12161C] border-white/8 hover:border-white/20'
                }`}
              >
                <div className="w-full flex items-center justify-center md:justify-between gap-1">
                  <span
                    className={`text-xs sm:text-sm font-bold whitespace-nowrap ${
                      isSelected ? 'text-[#C6F600]' : 'text-white'
                    }`}
                  >
                    <span className="md:hidden">{mobileChar}</span>
                    <span className="hidden md:inline">{day.dayLabel}</span>
                  </span>
                  {isToday && (
                    <span className="hidden md:inline text-[11px] font-medium text-[#C6F600] whitespace-nowrap">
                      今日
                    </span>
                  )}
                </div>

                {/* Mobile compact indicator */}
                <div className="md:hidden mt-1 text-center">
                  <div
                    className={`text-[10px] font-medium leading-tight ${
                      isToday
                        ? 'text-[#C6F600]'
                        : day.isRestDay
                          ? 'text-slate-500'
                          : 'text-slate-300'
                    }`}
                  >
                    {isToday ? '今日' : day.isRestDay ? '休' : `${day.exercises.length}项`}
                  </div>
                </div>

                {/* Desktop rich summary */}
                <div className="hidden md:block mt-2">
                  <div
                    className={`text-xs font-medium truncate ${
                      day.isRestDay ? 'text-slate-500' : 'text-slate-200'
                    }`}
                  >
                    {day.isRestDay ? '休息恢复' : day.title.split('·')[0].trim()}
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                    {day.isRestDay ? '0 组' : `${day.exercises.length} 动作 · ${daySets} 组`}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Day Detailed Plan */}
      <section className="rounded-2xl bg-[#12161C] border border-white/8 overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-white/8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>{selectedDay.dayLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedDay.isRestDay ? '恢复休息日' : '力量训练日'}</span>
              {!selectedDay.isRestDay && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {selectedDay.exercises.length} 动作 / {selectedDaySets} 组 / 约 {estimatedMinutes} 分钟
                  </span>
                </>
              )}
            </div>
            <h3 className="text-2xl font-bold text-white tracking-tight">
              {selectedDay.title}
            </h3>
            {selectedDay.focusSummary && (
              <p className="text-sm text-slate-400">{selectedDay.focusSummary}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onEditDay(selectedDay)}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-[#191F27] border border-white/10 text-slate-200 text-xs font-semibold flex items-center gap-1.5 hover:border-white/25 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>编辑本日计划</span>
            </button>

            {!selectedDay.isRestDay && selectedDay.exercises.length > 0 && (
              <button
                type="button"
                onClick={() => onStartDayWorkout(selectedDay)}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-[#C6F600] text-[#090B0E] text-xs font-bold flex items-center gap-1.5 hover:bg-[#D4FF26] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>开启本日跟练</span>
              </button>
            )}
          </div>
        </div>

        {/* Exercise Rows or Rest Day State */}
        {selectedDay.isRestDay || selectedDay.exercises.length === 0 ? (
          <div className="p-8 sm:p-12 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-[#191F27] border border-white/8 mx-auto flex items-center justify-center">
              <Coffee className="w-6 h-6 text-[#C6F600]" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h4 className="text-lg font-bold text-white">
                {selectedDay.isRestDay ? '本日为系统恢复休息日' : '本日暂未添加训练动作'}
              </h4>
              <p className="text-sm text-slate-400 leading-relaxed">
                {selectedDay.isRestDay
                  ? '建议进行 15–20 分钟筋膜放松或低强度步行，补充每公斤体重 1.6–2.0g 优质蛋白。'
                  : '点击下方按钮从 28+ 项标准与自定义力量动作库中添加你的训练组合。'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onEditDay(selectedDay)}
              className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#191F27] border border-white/10 text-sm font-semibold text-[#C6F600] hover:border-[#C6F600]/40 transition-colors cursor-pointer"
            >
              {selectedDay.isRestDay ? '调整为训练日并编排动作' : '添加训练动作'}
            </button>
          </div>
        ) : (
          <div className="divide-y divide-white/6">
            {selectedDay.exercises.map((item, idx) => {
              const ex = exerciseMap[item.exerciseId];
              if (!ex) return null;

              return (
                <div
                  key={item.instanceId}
                  className="px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span className="font-mono tabular-nums text-sm font-bold text-slate-500 w-6 shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <MuscleMiniPreview
                      muscleGroup={ex.muscleGroup}
                      primaryMuscles={ex.primaryMuscles}
                      secondaryMuscles={ex.secondaryMuscles}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onInspectExercise(ex)}
                        className="text-base font-semibold text-white hover:text-[#C6F600] transition-colors text-left cursor-pointer"
                      >
                        {ex.name}
                      </button>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                        <span>{MUSCLE_LABELS[ex.muscleGroup]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{EQUIPMENT_LABELS[ex.equipment]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{ex.primaryMuscles.join(' / ')}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">节拍 {ex.tempo.join('-')}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2.5 pl-10 sm:pl-0 shrink-0">
                    <div className="font-mono tabular-nums text-xs text-left sm:text-right mr-1">
                      <div className="text-white font-semibold">
                        {item.sets} 组 × {item.targetReps}
                      </div>
                      <div className="text-slate-400">
                        {item.targetWeight > 0 ? `${item.targetWeight}kg` : '自重'} · 休 {item.restSeconds}s
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onInspectExercise(ex)}
                        className="min-h-[40px] px-3 py-2 rounded-lg bg-[#191F27] border border-white/10 text-xs font-medium text-slate-200 hover:text-[#C6F600] hover:border-[#C6F600]/40 flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Film className="w-3.5 h-3.5" />
                        <span>动画</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onLaunchCoach(ex)}
                        className="min-h-[40px] px-3 py-2 rounded-lg bg-[#191F27] border border-white/10 text-xs font-medium text-slate-200 hover:text-[#C6F600] hover:border-[#C6F600]/40 flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                        title="开启摄像头实时动作指导"
                      >
                        <Video className="w-3.5 h-3.5" />
                        <span>私教</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Split Template Chooser Modal */}
      {showTemplateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="选择经典增肌分化模板"
          onClick={() => setShowTemplateModal(false)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-[#12161C] border border-white/10 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/8">
              <div>
                <h3 className="text-xl font-bold text-white">切换科学增肌分化模板</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  应用模板将替换当前的 7 天日程排期，已保存的训练历史与 PR 记录不受影响
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                aria-label="关闭模板弹窗"
                className="min-w-[44px] min-h-[44px] rounded-lg bg-[#191F27] border border-white/10 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-3 max-h-[75vh] overflow-y-auto">
              {SPLIT_TEMPLATES.map((tpl) => {
                const isCurrent = tpl.id === schedule.templateId;
                return (
                  <div
                    key={tpl.id}
                    className={`p-5 rounded-xl border transition-colors ${
                      isCurrent
                        ? 'bg-[#191F27] border-[#C6F600]/60'
                        : 'bg-[#161B22] border-white/8 hover:border-white/20'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                          <span className="text-[#C6F600] font-semibold">{tpl.frequency}</span>
                          <span aria-hidden="true">·</span>
                          <span>{tpl.audience}</span>
                          {isCurrent && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-white">当前使用中</span>
                            </>
                          )}
                        </div>
                        <h4 className="text-lg font-bold text-white">{tpl.name}</h4>
                        <p className="text-xs text-slate-400 leading-relaxed">{tpl.subtitle}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleConfirmTemplate(tpl)}
                        className="min-h-[44px] px-4 py-2 rounded-lg bg-[#C6F600] text-[#090B0E] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#D4FF26] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>{isCurrent ? '重置为此模板' : '应用此模板'}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

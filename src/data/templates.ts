import { DayPlan, SplitTemplate, WeeklySchedule } from '../types/fitness';
import { EXERCISE_MAP } from './exercises';

const DAY_META = [
  { dayIndex: 0, dayLabel: '周一', shortLabel: '一' },
  { dayIndex: 1, dayLabel: '周二', shortLabel: '二' },
  { dayIndex: 2, dayLabel: '周三', shortLabel: '三' },
  { dayIndex: 3, dayLabel: '周四', shortLabel: '四' },
  { dayIndex: 4, dayLabel: '周五', shortLabel: '五' },
  { dayIndex: 5, dayLabel: '周六', shortLabel: '六' },
  { dayIndex: 6, dayLabel: '周日', shortLabel: '日' },
];

function makePlanItem(
  prefix: string,
  idx: number,
  exerciseId: string,
  overrides?: Partial<{ sets: number; targetReps: string; targetWeight: number; restSeconds: number }>
) {
  const ex = EXERCISE_MAP[exerciseId];
  return {
    instanceId: `${prefix}-${idx}-${exerciseId}`,
    exerciseId,
    sets: overrides?.sets ?? ex.recommendedSets,
    targetReps: overrides?.targetReps ?? ex.recommendedReps,
    targetWeight: overrides?.targetWeight ?? ex.defaultWeight,
    restSeconds: overrides?.restSeconds ?? ex.restSeconds,
  };
}

function makeRestDay(dayIndex: number, note = '主动恢复 · 轻度拉伸与营养补充'): DayPlan {
  return {
    ...DAY_META[dayIndex],
    isRestDay: true,
    title: '恢复休息日',
    focusSummary: note,
    exercises: [],
  };
}

export const SPLIT_TEMPLATES: SplitTemplate[] = [
  {
    id: 'ppl-6',
    name: '推拉腿三分化（PPL）',
    subtitle: '每周 5 练 · 经典高效增肌循环，兼顾复合力量与孤立塑形',
    frequency: '5 练 2 休',
    audience: '进阶增肌首选',
    days: [
      {
        ...DAY_META[0],
        isRestDay: false,
        title: '推日 A · 胸 / 前中束 / 三头',
        focusSummary: '平板卧推力量主导 + 上胸与肩中束容量',
        exercises: [
          makePlanItem('ppl-d0', 0, 'barbell-bench-press', { sets: 4, targetReps: '6-8' }),
          makePlanItem('ppl-d0', 1, 'incline-dumbbell-press', { sets: 4, targetReps: '8-12' }),
          makePlanItem('ppl-d0', 2, 'cable-chest-fly', { sets: 3, targetReps: '12-15' }),
          makePlanItem('ppl-d0', 3, 'dumbbell-lateral-raise', { sets: 4, targetReps: '12-16' }),
          makePlanItem('ppl-d0', 4, 'cable-tricep-pushdown', { sets: 3, targetReps: '10-15' }),
        ],
      },
      {
        ...DAY_META[1],
        isRestDay: false,
        title: '拉日 A · 背部厚度 / 后束 / 二头',
        focusSummary: '划船厚度与高位下拉宽度均衡发展',
        exercises: [
          makePlanItem('ppl-d1', 0, 'bent-over-barbell-row', { sets: 4, targetReps: '8-10' }),
          makePlanItem('ppl-d1', 1, 'lat-pulldown', { sets: 4, targetReps: '8-12' }),
          makePlanItem('ppl-d1', 2, 'seated-cable-row', { sets: 3, targetReps: '10-12' }),
          makePlanItem('ppl-d1', 3, 'cable-face-pull', { sets: 3, targetReps: '15-20' }),
          makePlanItem('ppl-d1', 4, 'ez-bar-bicep-curl', { sets: 3, targetReps: '8-12' }),
        ],
      },
      {
        ...DAY_META[2],
        isRestDay: false,
        title: '腿日 A · 股四主导 / 臀腿与核心',
        focusSummary: '高杠深蹲核心大项 + 下肢全面刺激',
        exercises: [
          makePlanItem('ppl-d2', 0, 'barbell-back-squat', { sets: 4, targetReps: '6-8' }),
          makePlanItem('ppl-d2', 1, 'romanian-deadlift', { sets: 4, targetReps: '8-10' }),
          makePlanItem('ppl-d2', 2, 'angled-leg-press', { sets: 3, targetReps: '10-12' }),
          makePlanItem('ppl-d2', 3, 'lying-leg-curl', { sets: 3, targetReps: '12-15' }),
          makePlanItem('ppl-d2', 4, 'kneeling-cable-crunch', { sets: 3, targetReps: '12-15' }),
        ],
      },
      makeRestDay(3, '中周恢复 · 泡沫轴放松与 20 分钟低强度步行'),
      {
        ...DAY_META[4],
        isRestDay: false,
        title: '推日 B · 上胸与肩部强化',
        focusSummary: '站姿推举与上斜卧推双核心推进',
        exercises: [
          makePlanItem('ppl-d4', 0, 'overhead-barbell-press', { sets: 4, targetReps: '6-10' }),
          makePlanItem('ppl-d4', 1, 'incline-dumbbell-press', { sets: 4, targetReps: '8-12' }),
          makePlanItem('ppl-d4', 2, 'parallel-bar-dips', { sets: 3, targetReps: '8-12' }),
          makePlanItem('ppl-d4', 3, 'dumbbell-lateral-raise', { sets: 4, targetReps: '12-16' }),
          makePlanItem('ppl-d4', 4, 'overhead-cable-extension', { sets: 3, targetReps: '10-14' }),
        ],
      },
      {
        ...DAY_META[5],
        isRestDay: false,
        title: '拉日 B · 硬拉后链与手臂雕塑',
        focusSummary: '传统硬拉 + 引体向上 + 长头弯举',
        exercises: [
          makePlanItem('ppl-d5', 0, 'conventional-deadlift', { sets: 4, targetReps: '5-6' }),
          makePlanItem('ppl-d5', 1, 'pull-ups', { sets: 4, targetReps: '6-10' }),
          makePlanItem('ppl-d5', 2, 'seated-cable-row', { sets: 3, targetReps: '10-12' }),
          makePlanItem('ppl-d5', 3, 'incline-dumbbell-curl', { sets: 3, targetReps: '10-12' }),
          makePlanItem('ppl-d5', 4, 'hanging-leg-raise', { sets: 3, targetReps: '10-15' }),
        ],
      },
      makeRestDay(6, '完整休息 · 充足睡眠与碳水糖原回补'),
    ],
  },
  {
    id: 'upper-lower-4',
    name: '上下肢四分化（Upper / Lower）',
    subtitle: '每周 4 练 · 大肌群每周双频刺激，适合上班族高效增肌',
    frequency: '4 练 3 休',
    audience: '高性价比增肌',
    days: [
      {
        ...DAY_META[0],
        isRestDay: false,
        title: '上肢 A · 水平推拉力量',
        focusSummary: '卧推与杠铃划船主项推进',
        exercises: [
          makePlanItem('ul-d0', 0, 'barbell-bench-press', { sets: 4, targetReps: '6-8' }),
          makePlanItem('ul-d0', 1, 'bent-over-barbell-row', { sets: 4, targetReps: '8-10' }),
          makePlanItem('ul-d0', 2, 'seated-dumbbell-press', { sets: 3, targetReps: '8-12' }),
          makePlanItem('ul-d0', 3, 'lat-pulldown', { sets: 3, targetReps: '10-12' }),
          makePlanItem('ul-d0', 4, 'ez-bar-bicep-curl', { sets: 3, targetReps: '10-12' }),
          makePlanItem('ul-d0', 5, 'cable-tricep-pushdown', { sets: 3, targetReps: '10-15' }),
        ],
      },
      {
        ...DAY_META[1],
        isRestDay: false,
        title: '下肢 A · 深蹲与股四主导',
        focusSummary: '深蹲力量 + 腿举与腿屈伸泵感',
        exercises: [
          makePlanItem('ul-d1', 0, 'barbell-back-squat', { sets: 4, targetReps: '6-8' }),
          makePlanItem('ul-d1', 1, 'romanian-deadlift', { sets: 3, targetReps: '8-10' }),
          makePlanItem('ul-d1', 2, 'angled-leg-press', { sets: 3, targetReps: '10-12' }),
          makePlanItem('ul-d1', 3, 'leg-extension', { sets: 3, targetReps: '12-15' }),
          makePlanItem('ul-d1', 4, 'kneeling-cable-crunch', { sets: 3, targetReps: '12-15' }),
        ],
      },
      makeRestDay(2, '主动恢复 · 胸椎与髋关节灵活性拉伸'),
      {
        ...DAY_META[3],
        isRestDay: false,
        title: '上肢 B · 垂直推拉与塑形',
        focusSummary: '站姿推举与引体向上为核心',
        exercises: [
          makePlanItem('ul-d3', 0, 'overhead-barbell-press', { sets: 4, targetReps: '6-10' }),
          makePlanItem('ul-d3', 1, 'pull-ups', { sets: 4, targetReps: '6-10' }),
          makePlanItem('ul-d3', 2, 'incline-dumbbell-press', { sets: 3, targetReps: '8-12' }),
          makePlanItem('ul-d3', 3, 'seated-cable-row', { sets: 3, targetReps: '10-12' }),
          makePlanItem('ul-d3', 4, 'dumbbell-lateral-raise', { sets: 4, targetReps: '12-16' }),
          makePlanItem('ul-d3', 5, 'cable-face-pull', { sets: 3, targetReps: '15-20' }),
        ],
      },
      {
        ...DAY_META[4],
        isRestDay: false,
        title: '下肢 B · 硬拉与后链强化',
        focusSummary: '传统硬拉 + 腘绳肌深度孤立',
        exercises: [
          makePlanItem('ul-d4', 0, 'conventional-deadlift', { sets: 4, targetReps: '5-8' }),
          makePlanItem('ul-d4', 1, 'angled-leg-press', { sets: 4, targetReps: '10-12' }),
          makePlanItem('ul-d4', 2, 'lying-leg-curl', { sets: 4, targetReps: '10-15' }),
          makePlanItem('ul-d4', 3, 'leg-extension', { sets: 3, targetReps: '12-15' }),
          makePlanItem('ul-d4', 4, 'hanging-leg-raise', { sets: 3, targetReps: '10-15' }),
        ],
      },
      makeRestDay(5, '周末休息 · 放松肌筋膜与补充蛋白质'),
      makeRestDay(6, '完整休息 · 备战下周一轮渐进超负荷'),
    ],
  },
  {
    id: 'bro-split-5',
    name: '经典五分化（胸背肩腿臂）',
    subtitle: '每周 5 练 · 单日单部位深度轰炸，打造饱满肌群细节',
    frequency: '5 练 2 休',
    audience: '健美塑形专精',
    days: [
      {
        ...DAY_META[0],
        isRestDay: false,
        title: '胸部专练日',
        focusSummary: '中束、上束、下束与中缝全方位覆盖',
        exercises: [
          makePlanItem('bro-d0', 0, 'barbell-bench-press', { sets: 4, targetReps: '6-10' }),
          makePlanItem('bro-d0', 1, 'incline-dumbbell-press', { sets: 4, targetReps: '8-12' }),
          makePlanItem('bro-d0', 2, 'parallel-bar-dips', { sets: 3, targetReps: '8-12' }),
          makePlanItem('bro-d0', 3, 'cable-chest-fly', { sets: 4, targetReps: '12-15' }),
        ],
      },
      {
        ...DAY_META[1],
        isRestDay: false,
        title: '背部专练日',
        focusSummary: '硬拉厚度 + 背阔肌宽度全面雕刻',
        exercises: [
          makePlanItem('bro-d1', 0, 'conventional-deadlift', { sets: 4, targetReps: '5-8' }),
          makePlanItem('bro-d1', 1, 'lat-pulldown', { sets: 4, targetReps: '8-12' }),
          makePlanItem('bro-d1', 2, 'bent-over-barbell-row', { sets: 4, targetReps: '8-10' }),
          makePlanItem('bro-d1', 3, 'seated-cable-row', { sets: 3, targetReps: '10-12' }),
        ],
      },
      {
        ...DAY_META[2],
        isRestDay: false,
        title: '肩部与核心日',
        focusSummary: '前中后三束立体三角肌 + 负重腹直肌',
        exercises: [
          makePlanItem('bro-d2', 0, 'overhead-barbell-press', { sets: 4, targetReps: '6-10' }),
          makePlanItem('bro-d2', 1, 'seated-dumbbell-press', { sets: 3, targetReps: '8-12' }),
          makePlanItem('bro-d2', 2, 'dumbbell-lateral-raise', { sets: 5, targetReps: '12-16' }),
          makePlanItem('bro-d2', 3, 'cable-face-pull', { sets: 4, targetReps: '15-20' }),
          makePlanItem('bro-d2', 4, 'kneeling-cable-crunch', { sets: 3, targetReps: '12-15' }),
        ],
      },
      {
        ...DAY_META[3],
        isRestDay: false,
        title: '下肢腿臀日',
        focusSummary: '股四头肌与腘绳肌平衡发展',
        exercises: [
          makePlanItem('bro-d3', 0, 'barbell-back-squat', { sets: 4, targetReps: '6-10' }),
          makePlanItem('bro-d3', 1, 'romanian-deadlift', { sets: 4, targetReps: '8-12' }),
          makePlanItem('bro-d3', 2, 'angled-leg-press', { sets: 4, targetReps: '10-12' }),
          makePlanItem('bro-d3', 3, 'leg-extension', { sets: 3, targetReps: '12-15' }),
          makePlanItem('bro-d3', 4, 'lying-leg-curl', { sets: 3, targetReps: '12-15' }),
        ],
      },
      {
        ...DAY_META[4],
        isRestDay: false,
        title: '手臂与下腹精雕日',
        focusSummary: '肱二头肌与肱三头肌超级充血日',
        exercises: [
          makePlanItem('bro-d4', 0, 'ez-bar-bicep-curl', { sets: 4, targetReps: '8-12' }),
          makePlanItem('bro-d4', 1, 'cable-tricep-pushdown', { sets: 4, targetReps: '10-15' }),
          makePlanItem('bro-d4', 2, 'incline-dumbbell-curl', { sets: 3, targetReps: '10-12' }),
          makePlanItem('bro-d4', 3, 'overhead-cable-extension', { sets: 3, targetReps: '10-14' }),
          makePlanItem('bro-d4', 4, 'hanging-leg-raise', { sets: 3, targetReps: '10-15' }),
        ],
      },
      makeRestDay(5, '周末休息 · 肌纤维超量恢复'),
      makeRestDay(6, '完整休息 · 调整状态迎接新周期'),
    ],
  },
];

export function createScheduleFromTemplate(template: SplitTemplate): WeeklySchedule {
  return {
    templateId: template.id,
    templateName: template.name,
    updatedAt: new Date().toISOString(),
    days: template.days.map((day) => ({
      ...day,
      exercises: day.exercises.map((ex) => ({ ...ex })),
    })),
  };
}

export function getDefaultWeeklySchedule(): WeeklySchedule {
  return createScheduleFromTemplate(SPLIT_TEMPLATES[0]);
}

import { Difficulty, Equipment, Exercise, MuscleGroup } from '../types/fitness';

export const HERO_GYM_IMAGE = '/src/assets/images/hero_strength_gym_1798633065900.jpg';

export const MUSCLE_LABELS: Record<MuscleGroup, string> = {
  chest: '胸部',
  back: '背部',
  legs: '腿臀',
  shoulders: '肩部',
  arms: '手臂',
  core: '核心',
};

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  barbell: '杠铃',
  dumbbell: '哑铃',
  cable: '绳索',
  machine: '固定器械',
  bodyweight: '自重',
};

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  beginner: '入门',
  intermediate: '进阶',
  advanced: '高阶',
};

export const EXERCISES: Exercise[] = [
  // ==================== 胸部 CHEST ====================
  {
    id: 'barbell-bench-press',
    name: '平板杠铃卧推',
    englishName: 'Flat Barbell Bench Press',
    muscleGroup: 'chest',
    primaryMuscles: ['胸大肌中束'],
    secondaryMuscles: ['三角肌前束', '肱三头肌'],
    equipment: 'barbell',
    difficulty: 'intermediate',
    recommendedSets: 4,
    recommendedReps: '6-10',
    restSeconds: 120,
    defaultWeight: 60,
    tempo: [3, 1, 1, 0],
    animationPattern: 'bench_press',
    referenceImage: '/src/assets/images/form_bench_press_1798633067436.jpg',
    setup: [
      '仰卧在平凳上，双目位于杠铃杆正下方，双脚全脚掌踩实地面产生腿部驱动。',
      '肩胛骨向后下方收紧并紧贴凳面，胸椎自然微拱，臀部全程不离凳。',
      '采用略宽于肩（约 1.4 倍肩宽）的全握方式，手腕保持中立，杠铃落在掌根处。',
    ],
    execution: [
      '出杠后将杠铃稳定至肩关节正上方，确认肩胛骨未前引松脱。',
      '肘关节向身体内收约 45°–60°，以 3 秒可控离心下放至下胸缘轻触。',
      '底端短暂停顿 1 秒消除反弹惯性，随后沿轻微斜向头部的 J 型轨迹爆发推起至顶。',
    ],
    breathing: '出杠前深吸一口气收紧腹腔（瓦式核心支撑），下放与过粘滞点时保持屏气稳定，推至中上段后顺势呼气。',
    mistakes: [
      {
        wrong: '大臂外展呈 90°「T 字型」下放，导致肩峰撞击与前束代偿。',
        fix: '主动让手肘向斜下方 45°–60° 收拢，想象将杠铃杆向两侧「掰弯」以激活背阔肌稳定肩关节。',
      },
      {
        wrong: '杠铃砸胸借反弹推起，或推起时屁股离开凳面借力。',
        fix: '放慢离心至 3 秒并在触胸瞬间停顿 1 秒；脚跟向前下方蹬地而非向上顶起臀部。',
      },
      {
        wrong: '手腕过度向后翻折，重量压迫腕关节韧带。',
        fix: '将杠铃杆放置于靠近小臂延长线的掌根肉垫上，拳眼朝向天花板。',
      },
    ],
  },
  {
    id: 'incline-dumbbell-press',
    name: '上斜哑铃卧推',
    englishName: 'Incline Dumbbell Press',
    muscleGroup: 'chest',
    primaryMuscles: ['胸大肌上束'],
    secondaryMuscles: ['三角肌前束', '肱三头肌'],
    equipment: 'dumbbell',
    difficulty: 'beginner',
    recommendedSets: 4,
    recommendedReps: '8-12',
    restSeconds: 90,
    defaultWeight: 22.5,
    tempo: [3, 1, 1, 0],
    animationPattern: 'incline_press',
    setup: [
      '将可调训练凳角度设为 30°（过高会过多转移至三角肌前束）。',
      '坐稳后借助大腿顺势上顶将哑铃送至肩侧，肩胛骨后缩下沉贴紧靠背。',
      '双脚稳踏地面，小臂与地面始终保持垂直。',
    ],
    execution: [
      '肘部略微内收 45°，缓慢下放哑铃至锁骨下方外侧，充分感受上胸纤维拉伸。',
      '底端停顿 1 秒后由上胸发力向中线微微聚拢推起，顶端保持肘部微屈不锁死。',
      '保持哑铃彼此留出 5–10cm 间距，避免顶端相互碰撞丢失持续张力。',
    ],
    breathing: '下放拉伸阶段平稳吸气，向上推起发力至顶峰阶段匀速呼气。',
    mistakes: [
      {
        wrong: '靠背角度调至 45°–60°，变成肩推主导。',
        fix: '将椅背控制在 25°–30° 之间，同时挺起上胸使锁骨面向斜上方。',
      },
      {
        wrong: '哑铃下放过浅或小臂向内/向外倾斜。',
        fix: '始终保持手腕在手肘正上方（小臂垂直地面），下放至大臂略低于身体平面。',
      },
    ],
  },
  {
    id: 'cable-chest-fly',
    name: '龙门架绳索夹胸',
    englishName: 'Standing Cable Chest Fly',
    muscleGroup: 'chest',
    primaryMuscles: ['胸大肌中束', '胸大肌内侧缘'],
    secondaryMuscles: ['三角肌前束'],
    equipment: 'cable',
    difficulty: 'beginner',
    recommendedSets: 3,
    recommendedReps: '12-15',
    restSeconds: 60,
    defaultWeight: 15,
    tempo: [3, 0, 1, 1],
    concentricFirst: true,
    animationPattern: 'chest_fly',
    setup: [
      '将龙门架两侧滑轮调至与肩同高或略高于肩，双手握紧 D 型把手。',
      '向前迈出半步呈前后弓箭步稳定重心，躯干微倾 15°，挺胸沉肩。',
      '双臂向两侧打开，肘关节保持约 15°–20° 固定微屈角度。',
    ],
    execution: [
      '以肩关节水平内收为主导，想象环抱一棵大树，将双手沿弧线聚拢至胸前。',
      '在胸前双手相触位置挤压胸大肌停顿 1 秒，感受充分顶峰收缩。',
      '用 3 秒时间有控制地沿原弧线向两侧展开还原，直至大臂与躯干平齐。',
    ],
    breathing: '向前夹胸聚拢时呼气挤压，缓慢展开离心拉伸时深吸气。',
    mistakes: [
      {
        wrong: '借用弯肘与推举动作完成，变成「绳索卧推」。',
        fix: '全程锁死肘关节微屈角度不变，仅围绕肩关节画弧线内收。',
      },
      {
        wrong: '还原时手臂过度向后甩过肩平面，拉伤肩前囊。',
        fix: '展开至大臂与背部成一条直线、胸部出现明显拉伸感即停止并启动下次收缩。',
      },
    ],
  },
  {
    id: 'parallel-bar-dips',
    name: '双杠臂屈伸（偏胸）',
    englishName: 'Chest-Focused Parallel Bar Dips',
    muscleGroup: 'chest',
    primaryMuscles: ['胸大肌下束'],
    secondaryMuscles: ['肱三头肌', '三角肌前束'],
    equipment: 'bodyweight',
    difficulty: 'intermediate',
    recommendedSets: 3,
    recommendedReps: '8-12',
    restSeconds: 90,
    defaultWeight: 0,
    tempo: [3, 1, 1, 0],
    animationPattern: 'parallel_dips',
    setup: [
      '双手撑于略宽于肩的双杠上，双臂伸直支撑，主动下压肩胛骨远离耳朵。',
      '躯干向前倾斜约 25°–30°，双膝微屈并轻微向后收腿以维持前倾重心。',
    ],
    execution: [
      '保持身体前倾，手肘略微向外张开，3 秒匀速下放至大臂与地面平行。',
      '底部稍作控制后由下胸与三头合力推起，顶部微屈肘保持胸肌张力。',
    ],
    breathing: '控制下放时吸气，向上支撑推起时呼气。',
    mistakes: [
      {
        wrong: '耸肩塌陷导致锁骨和肩前侧刺痛。',
        fix: '撑起全程用力「沉肩」，让胸口略高于双肩水平线。',
      },
      {
        wrong: '下放过深超出肩关节伸展活动度。',
        fix: '以大臂平行于地面或略低于平行面 1–2cm 为安全下限。',
      },
    ],
  },

  // ==================== 背部 BACK ====================
  {
    id: 'conventional-deadlift',
    name: '传统杠铃硬拉',
    englishName: 'Conventional Barbell Deadlift',
    muscleGroup: 'back',
    primaryMuscles: ['竖脊肌', '臀大肌', '腘绳肌'],
    secondaryMuscles: ['背阔肌', '斜方肌', '前臂屈肌'],
    equipment: 'barbell',
    difficulty: 'advanced',
    recommendedSets: 4,
    recommendedReps: '5-8',
    restSeconds: 180,
    defaultWeight: 100,
    tempo: [2, 1, 1, 1],
    concentricFirst: true,
    animationPattern: 'conventional_deadlift',
    referenceImage: '/src/assets/images/form_deadlift_1798633068669.jpg',
    setup: [
      '双脚与髋同宽站立，杠铃杆正位于脚掌正中（足弓中点）上方，距小腿约 2–3cm。',
      '屈髋俯身在腿外侧正握杠铃，随后微屈膝让小腿轻触杠铃杆，切勿将杠铃踢离中线。',
      '挺胸拉长脊柱，主动下压肩胛骨夹紧腋窝（如夹住橘子），预先拉紧杠铃杆间隙（Pull the slack）。',
    ],
    execution: [
      '想象双脚用力将地面向下踩穿，同步伸膝伸髋垂直贴腿拉起杠铃。',
      '杠铃过膝后由臀大肌向前积极推髋锁定，站直挺胸但不要过度向后仰腰。',
      '原路径先向后推髋，杠铃过膝后再屈膝可控下放回地面重置。',
    ],
    breathing: '拉起前腹式深吸气锁紧核心（360°腹内压），整个离地至锁定过程保持张力，站稳锁定后或放回地面再换气。',
    mistakes: [
      {
        wrong: '离地瞬间屁股先抬高，导致下背弓起（猫背）硬拉。',
        fix: '启动前先拉紧杆身张力，保持胸口与髋部同速上升，强化腿部蹬地感。',
      },
      {
        wrong: '杠铃远离小腿与大腿前移，增加腰椎剪切力。',
        fix: '全程调动背阔肌将杠铃杆向后「贴近」腿部拉动。',
      },
    ],
  },
  {
    id: 'bent-over-barbell-row',
    name: '俯身杠铃划船',
    englishName: 'Bent-Over Barbell Row',
    muscleGroup: 'back',
    primaryMuscles: ['背阔肌', '菱形肌', '斜方肌中下束'],
    secondaryMuscles: ['三角肌后束', '肱二头肌', '竖脊肌'],
    equipment: 'barbell',
    difficulty: 'intermediate',
    recommendedSets: 4,
    recommendedReps: '8-10',
    restSeconds: 120,
    defaultWeight: 60,
    tempo: [2, 0, 1, 1],
    concentricFirst: true,
    animationPattern: 'barbell_row',
    referenceImage: '/src/assets/images/form_barbell_row_1798633067853.jpg',
    setup: [
      '双脚与肩同宽，双手略宽于肩正握杠铃，微屈膝并以髋关节为轴俯身约 45°。',
      '保持颈椎、胸椎与腰椎呈自然一条直线，核心全程收紧对抗重力。',
      '双臂自然垂于肩正下方，沉肩避免耸起。',
    ],
    execution: [
      '想象用手肘向髋部后上方拉动，将杠铃贴近大腿前侧拉向肚脐/下腹位置。',
      '在顶峰用力向脊柱中线夹紧肩胛骨停顿 1 秒，感受整个中背部挤压。',
      '用 2 秒可控下放伸直双臂，保持躯干角度全程稳定不上下晃动。',
    ],
    breathing: '向上拉起挤压背部时呼气，控制下放还原时吸气，全程保持腹部核心张力。',
    mistakes: [
      {
        wrong: '躯干站得太直（超过 70°）并猛力甩腰借力，刺激转移到上斜方肌。',
        fix: '减轻重量，坚定维持 45° 俯身姿态并锁死下肢与躯干角度。',
      },
      {
        wrong: '用手臂硬拽而非由手肘引导，导致二头肌过早力竭。',
        fix: '采用虚握/助力带思路把双手当作挂钩，专注让手肘贴近身体向后画弧。',
      },
    ],
  },
  {
    id: 'lat-pulldown',
    name: '高位宽握下拉',
    englishName: 'Wide-Grip Lat Pulldown',
    muscleGroup: 'back',
    primaryMuscles: ['背阔肌上外侧', '大圆肌'],
    secondaryMuscles: ['菱形肌', '肱二头肌', '三角肌后束'],
    equipment: 'cable',
    difficulty: 'beginner',
    recommendedSets: 4,
    recommendedReps: '8-12',
    restSeconds: 90,
    defaultWeight: 50,
    tempo: [3, 0, 1, 1],
    concentricFirst: true,
    animationPattern: 'lat_pulldown',
    setup: [
      '调整大腿压垫高度使双腿紧紧卡稳，双脚平踏地面。',
      '采用约 1.3–1.5 倍肩宽正握长杆，躯干轻微后仰约 10°–15°，挺起上胸。',
    ],
    execution: [
      '第一步先做「肩胛骨下沉」启动（而非直接屈肘），随后双肘向下并略微向内收拉动横杆。',
      '将横杆拉至锁骨上胸位置，停顿 1 秒挤压背阔肌。',
      '以 3 秒时间有控制地向上还原至双臂完全伸直、背阔肌充分延展，但保持微张力不脱肩。',
    ],
    breathing: '向下发力下拉时呼气，控制横杆上升拉伸背阔肌时深吸气。',
    mistakes: [
      {
        wrong: '身体大幅度向后躺倒（接近 45°）用体重硬拽。',
        fix: '将躯干后倾固定在 10°–15° 以内，专注于竖直平面上的背阔肌下拉。',
      },
      {
        wrong: '拉到底部时耸肩含胸，手肘向后翻导致肩前侧不适。',
        fix: '保持挺胸沉肩，手肘始终指向正下方并略微朝前对准绳索方向。',
      },
    ],
  },
  {
    id: 'seated-cable-row',
    name: '坐姿窄握绳索划船',
    englishName: 'Seated V-Bar Cable Row',
    muscleGroup: 'back',
    primaryMuscles: ['背阔肌中下部', '菱形肌', '斜方肌中束'],
    secondaryMuscles: ['肱二头肌', '三角肌后束'],
    equipment: 'cable',
    difficulty: 'beginner',
    recommendedSets: 4,
    recommendedReps: '10-12',
    restSeconds: 90,
    defaultWeight: 45,
    tempo: [3, 0, 1, 1],
    concentricFirst: true,
    animationPattern: 'cable_row',
    setup: [
      '双脚踩稳踏板，膝盖保持轻微弯曲（切忌完全锁直），挺直腰背坐稳。',
      '双手握紧 V 型窄握把手，双臂向前充分伸展让肩胛骨自然前引打开。',
    ],
    execution: [
      '保持躯干竖直稳定，先向后收拢肩胛骨，再带动大臂紧贴躯干两侧将把手拉向肚脐上方。',
      '顶峰位置用力夹紧中背停顿 1 秒，胸口微挺但下背不反弓。',
      '用 3 秒时间缓慢送出把手还原，充分拉伸背阔肌与中背纤维。',
    ],
    breathing: '向后拉动收紧背部时呼气，缓慢向前还原拉伸时吸气。',
    mistakes: [
      {
        wrong: '前后大幅摆动躯干像「划龙舟」，腰椎反复屈伸代偿。',
        fix: '保持骨盆与脊柱像雕像一样稳定，躯干摆动幅度控制在 5° 以内。',
      },
    ],
  },
  {
    id: 'pull-ups',
    name: '标准正握引体向上',
    englishName: 'Strict Overhand Pull-Up',
    muscleGroup: 'back',
    primaryMuscles: ['背阔肌', '大圆肌'],
    secondaryMuscles: ['肱二头肌', '肱肌', '前臂', '核心'],
    equipment: 'bodyweight',
    difficulty: 'intermediate',
    recommendedSets: 4,
    recommendedReps: '6-10',
    restSeconds: 120,
    defaultWeight: 0,
    tempo: [3, 0, 1, 1],
    concentricFirst: true,
    animationPattern: 'pull_up',
    setup: [
      '略宽于肩正握单杠，自然悬垂，双脚微交叉并收紧腹部与臀部呈「空心躯干（Hollow Body）」姿态。',
    ],
    execution: [
      '先做肩胛骨下沉启动，想象将双肘向下插进裤兜，同时挺胸将上胸迎向单杠。',
      '拉至下巴清晰过杠（进阶可触上胸），顶峰短暂停顿 1 秒。',
      '全程控制 3 秒慢速离心下放回完全伸臂悬垂，严禁自由落体下坠。',
    ],
    breathing: '向上拉起时呼气，3 秒慢速下放时平稳吸气。',
    mistakes: [
      {
        wrong: '下放只做一半（「半程引体」）或靠双腿猛烈摆荡甩上杠。',
        fix: '若自重无法标准完成 6 次，优先使用辅助弹力带或器械助力保持全程标准幅度。',
      },
    ],
  },

  // ==================== 腿臀 LEGS ====================
  {
    id: 'barbell-back-squat',
    name: '杠铃颈后深蹲',
    englishName: 'Barbell Back Squat',
    muscleGroup: 'legs',
    primaryMuscles: ['股四头肌', '臀大肌'],
    secondaryMuscles: ['腘绳肌', '内收肌', '竖脊肌', '核心'],
    equipment: 'barbell',
    difficulty: 'intermediate',
    recommendedSets: 4,
    recommendedReps: '6-10',
    restSeconds: 150,
    defaultWeight: 80,
    tempo: [3, 1, 1, 0],
    animationPattern: 'back_squat',
    referenceImage: '/src/assets/images/form_back_squat_1798633068062.jpg',
    setup: [
      '将杠铃稳稳放置在斜方肌上束肉垫处（高杠位），双手尽可能紧凑握杆，收紧上背形成坚实「肌肉搁板」。',
      '出杠后退两步，双脚略宽于肩，脚尖自然向外打开约 15°–30°。',
      '重心均匀分布在全脚掌三点（大脚趾根、小脚趾根、脚后跟），目视前方偏下稳定点。',
    ],
    execution: [
      '同步屈髋与屈膝下蹲，膝盖始终顺着脚尖方向稳定外展，3 秒匀速控制下降。',
      '下蹲至髋关节折痕低于膝关节水平（大腿平行或略低于地面），底部保持核心张力停顿 1 秒。',
      '全脚掌发力蹬地，驱动胸部与臀部同速垂直起身，站起至顶部微屈膝锁定。',
    ],
    breathing: '每次下蹲前在顶端做一次 360° 腹式深吸气绷紧核心，下蹲及起身过最难粘滞点时屏气稳定脊柱，起身过半后再呼气。',
    mistakes: [
      {
        wrong: '起身发力时双膝向内扣（膝内扣 Valgus），增大前交叉韧带压力。',
        fix: '下蹲与起身全程主动想象用双脚向两侧「撕开地板」，让膝盖始终对准第二、三脚趾。',
      },
      {
        wrong: '脚后跟离地重心前倾，或底部出现明显骨盆后倾（「屁股眨眼」）。',
        fix: '可尝试垫小杠片或穿举重鞋改善踝背屈活动度，并在保持腰椎中立的深度停止下蹲。',
      },
    ],
  },
  {
    id: 'romanian-deadlift',
    name: '罗马尼亚硬拉（RDL）',
    englishName: 'Barbell Romanian Deadlift',
    muscleGroup: 'legs',
    primaryMuscles: ['腘绳肌', '臀大肌'],
    secondaryMuscles: ['竖脊肌', '背阔肌', '核心'],
    equipment: 'barbell',
    difficulty: 'intermediate',
    recommendedSets: 4,
    recommendedReps: '8-12',
    restSeconds: 120,
    defaultWeight: 70,
    tempo: [3, 1, 1, 0],
    animationPattern: 'rdl_deadlift',
    setup: [
      '站姿双手正握杠铃（与肩同宽），双脚与髋同宽、脚尖朝正前方。',
      '挺胸沉肩，背阔肌向后收紧使杠铃杆紧紧贴靠在大腿前侧，膝关节微屈 15° 并锁定该角度。',
    ],
    execution: [
      '以髋关节为唯一铰链轴心，刻意将臀部向正后方「关车门式」平移推送，3 秒缓慢离心下降。',
      '杠铃紧贴大腿与小腿向下滑行，下放到小腿中上部、大腿后侧腘绳肌出现强烈紧绷拉伸感时停顿 1 秒。',
      '由臀大肌与腘绳肌强力收缩将髋部向前推回直立，全程腰背如钢板般平直。',
    ],
    breathing: '推髋下放拉伸大腿后侧时吸气并锁紧核心，向上推髋站直时呼气。',
    mistakes: [
      {
        wrong: '为了把杠铃放得更低而弯腰塌背，或膝盖越屈越多变成深蹲。',
        fix: '当臀部无法再继续向后移动时即为动作底点（通常在膝下 5–10cm），切勿靠弯腰换取额外幅度。',
      },
    ],
  },
  {
    id: 'angled-leg-press',
    name: '45° 倒蹬机腿举',
    englishName: '45-Degree Angled Leg Press',
    muscleGroup: 'legs',
    primaryMuscles: ['股四头肌', '臀大肌'],
    secondaryMuscles: ['腘绳肌', '内收肌'],
    equipment: 'machine',
    difficulty: 'beginner',
    recommendedSets: 4,
    recommendedReps: '10-12',
    restSeconds: 120,
    defaultWeight: 120,
    tempo: [3, 1, 1, 0],
    animationPattern: 'leg_press',
    setup: [
      '臀部与下背部完全紧贴靠垫，双手紧握座椅两侧固定手柄将身体牢牢锁在座位上。',
      '双脚与肩同宽置于踏板中下部（偏低更侧重股四，偏高更侧重臀腿后链），脚尖微外展。',
    ],
    execution: [
      '推开安全锁后，以 3 秒可控离心弯曲双膝，让膝盖朝胸口外侧方向顺畅下放。',
      '下放至大腿与躯干接近 90° 且下背部刚好不离垫的位置，短暂停顿 1 秒。',
      '全脚掌均匀发力向上蹬推，顶端保持膝关节微屈绝不超伸锁死。',
    ],
    breathing: '控制踏板下落时深吸气，发力向上蹬起过半程后呼气。',
    mistakes: [
      {
        wrong: '顶端将双膝完全打直锁死，存在极高膝关节反弓受伤风险。',
        fix: '推至约 90% 伸展即留有微屈缓冲，同时保持股四头肌持续紧张。',
      },
      {
        wrong: '下放太深导致尾骨和下背部翘离靠垫，腰椎承受巨大压力。',
        fix: '双手死死向下拉住座椅握把，在臀部即将卷起前停止下放。',
      },
    ],
  },
  {
    id: 'leg-extension',
    name: '坐姿器械腿屈伸',
    englishName: 'Seated Leg Extension',
    muscleGroup: 'legs',
    primaryMuscles: ['股四头肌（股直肌/股内外侧肌）'],
    secondaryMuscles: [],
    equipment: 'machine',
    difficulty: 'beginner',
    recommendedSets: 3,
    recommendedReps: '12-15',
    restSeconds: 60,
    defaultWeight: 45,
    tempo: [3, 0, 1, 1],
    concentricFirst: true,
    animationPattern: 'leg_extension',
    setup: [
      '调节靠背位置使膝关节转动中心与器械转轴完全对齐，脚踝挡垫贴合于小腿下端脚背上方。',
      '双手抓紧座椅两侧握把防止发力时臀部抬离座椅。',
    ],
    execution: [
      '勾起脚尖，由股四头肌集中发力将小腿向前上方伸直。',
      '在顶端完全伸展位停顿 1 秒用力挤压股四头肌。',
      '用 3 秒时间有控制地缓慢下放还原，保持配重片不完全撞底丢失张力。',
    ],
    breathing: '向上伸腿顶峰收缩时呼气，3 秒慢速下放时吸气。',
    mistakes: [
      {
        wrong: '猛甩小腿借惯性踢起配重，底部直接松手砸片。',
        fix: '降低配重重量，把注意力集中在顶峰 1 秒停顿与 3 秒可控离心上。',
      },
    ],
  },
  {
    id: 'lying-leg-curl',
    name: '俯卧器械腿弯举',
    englishName: 'Lying Machine Leg Curl',
    muscleGroup: 'legs',
    primaryMuscles: ['腘绳肌（股二头肌/半腱肌）'],
    secondaryMuscles: ['腓肠肌'],
    equipment: 'machine',
    difficulty: 'beginner',
    recommendedSets: 3,
    recommendedReps: '10-15',
    restSeconds: 75,
    defaultWeight: 35,
    tempo: [3, 0, 1, 1],
    concentricFirst: true,
    animationPattern: 'leg_curl',
    setup: [
      '俯卧在器械垫上，膝盖刚好位于软垫边缘外侧且与转轴齐平，滚筒压在小腿跟腱上方。',
      '双手抓紧前端手柄，主动收紧臀部与核心将髋部紧压在软垫上。',
    ],
    execution: [
      '保持骨盆与髋部紧贴软垫不翘起，由大腿后侧发力将脚跟向臀部方向弯举拉起。',
      '在最高点挤压腘绳肌停顿 1 秒。',
      '用 3 秒缓慢可控下放至双腿接近伸直（留微屈防过度拉扯膝后）。',
    ],
    breathing: '向上弯举发力时呼气，缓慢伸展下放时吸气。',
    mistakes: [
      {
        wrong: '发力拉起时屁股高高翘起离垫，借下背反弓代偿。',
        fix: '全程有意识地把耻骨和髋部向下压紧垫面，宁轻勿借力。',
      },
    ],
  },

  // ==================== 肩部 SHOULDERS ====================
  {
    id: 'overhead-barbell-press',
    name: '站姿杠铃推举（OHP）',
    englishName: 'Standing Barbell Overhead Press',
    muscleGroup: 'shoulders',
    primaryMuscles: ['三角肌前束', '三角肌中束'],
    secondaryMuscles: ['肱三头肌', '斜方肌上束', '核心'],
    equipment: 'barbell',
    difficulty: 'intermediate',
    recommendedSets: 4,
    recommendedReps: '6-10',
    restSeconds: 120,
    defaultWeight: 40,
    tempo: [2, 0, 1, 1],
    concentricFirst: true,
    animationPattern: 'overhead_press',
    setup: [
      '双脚与肩同宽站立，收紧臀部与腹部避免腰椎反弓。',
      '双手略宽于肩全握杠铃架于锁骨前侧，手肘略微向前探出于杠铃杆前方，小臂垂直地面。',
    ],
    execution: [
      '头微微后让为杠铃留出垂直通道，将杠铃贴近鼻尖直线垂直向上推起。',
      '杠铃越过额头后头部顺势前探「穿过窗口」，在头顶正上方稳定锁定 1 秒。',
      '头微后收，沿原垂直直线 2 秒可控下放回锁骨上方。',
    ],
    breathing: '启动前深吸气收紧腹臀核心，向上推过头顶后呼气，下放回肩前再次吸气。',
    mistakes: [
      {
        wrong: '为推起大重量极度挺腹后仰，把站姿推举变成「站姿上斜卧推」伤腰。',
        fix: '全程用力夹紧臀部并下压肋骨，保持躯干竖直中立。',
      },
      {
        wrong: '杠铃向前绕弧线避开脸部，力矩变长导致肩关节压力剧增。',
        fix: '杠铃走直线、头微让路，推过头顶立即回归中立线。',
      },
    ],
  },
  {
    id: 'dumbbell-lateral-raise',
    name: '哑铃侧平举',
    englishName: 'Dumbbell Lateral Raise',
    muscleGroup: 'shoulders',
    primaryMuscles: ['三角肌中束'],
    secondaryMuscles: ['斜方肌上束', '冈上肌'],
    equipment: 'dumbbell',
    difficulty: 'beginner',
    recommendedSets: 4,
    recommendedReps: '12-16',
    restSeconds: 60,
    defaultWeight: 10,
    tempo: [3, 0, 1, 1],
    concentricFirst: true,
    animationPattern: 'lateral_raise',
    setup: [
      '双脚与肩同宽，躯干微前倾 5°–10°，双手自然持哑铃于体侧偏前。',
      '沉肩放松斜方肌，肘部保持约 15° 固定微屈，沿肩胛骨平面（向前偏约 25°–30°）抬举。',
    ],
    execution: [
      '想象将哑铃向两侧墙壁「远远甩出」而非单纯向上提拉，由手肘引领抬至与肩同高。',
      '在水平位停顿 1 秒感受中束灼烧收缩，保持手肘略高于或齐平于手腕，大拇指微朝上或保持水平。',
      '用 3 秒缓慢可控下放至距大腿 10cm 处（保留张力不完全贴腿放松）。',
    ],
    breathing: '向两侧平举抬起时呼气，缓慢离心下放时吸气。',
    mistakes: [
      {
        wrong: '斜方肌过度耸肩借力，或用「倒水姿势」大幅内旋肩关节引起肩峰夹挤。',
        fix: '选用轻中重量，主动沉肩并将大臂放在身体斜前方 30° 的肩胛平面自然抬起。',
      },
    ],
  },
  {
    id: 'cable-face-pull',
    name: '龙门架绳索面拉',
    englishName: 'Rope Cable Face Pull',
    muscleGroup: 'shoulders',
    primaryMuscles: ['三角肌后束', '冈下肌', '小圆肌'],
    secondaryMuscles: ['斜方肌中下束', '菱形肌'],
    equipment: 'cable',
    difficulty: 'beginner',
    recommendedSets: 3,
    recommendedReps: '15-20',
    restSeconds: 60,
    defaultWeight: 15,
    tempo: [2, 0, 1, 1],
    concentricFirst: true,
    animationPattern: 'face_pull',
    setup: [
      '将滑轮调至额头至上胸高度，安装双头麻绳，双手采用大拇指朝向自己的中性握法抓住绳结。',
      '后退两步拉紧绳索，双脚前后微错站稳，沉肩挺胸。',
    ],
    execution: [
      '将绳索朝眉心/额头方向水平拉回，同时向两侧拉开绳尾并伴随肩关节外旋（末端呈「双二头展示」姿势）。',
      '顶峰停顿 1 秒，确保拳头位于手肘正上方或略靠后，充分挤压后束与上背。',
      '控制 2 秒缓慢送回原位，全程不耸肩。',
    ],
    breathing: '拉向面部并外旋挤压时呼气，缓慢还原时吸气。',
    mistakes: [
      {
        wrong: '重量过大导致身体后仰，手肘拉得比拳头更靠后（失去外旋刺激）。',
        fix: '大幅减轻重量，确保每次拉回终点时手腕和拳头先于手肘向后展开。',
      },
    ],
  },
  {
    id: 'seated-dumbbell-press',
    name: '坐姿哑铃推举',
    englishName: 'Seated Dumbbell Shoulder Press',
    muscleGroup: 'shoulders',
    primaryMuscles: ['三角肌前束', '三角肌中束'],
    secondaryMuscles: ['肱三头肌', '上胸'],
    equipment: 'dumbbell',
    difficulty: 'beginner',
    recommendedSets: 4,
    recommendedReps: '8-12',
    restSeconds: 90,
    defaultWeight: 17.5,
    tempo: [3, 0, 1, 0],
    concentricFirst: true,
    animationPattern: 'seated_db_press',
    setup: [
      '椅背调至 80°–85°（微倾一格比完全 90° 更符合肩胛力学），背部与臀部贴实靠背。',
      '将哑铃举至耳侧，大臂向斜前方内收约 30°（肩胛平面），小臂垂直地面。',
    ],
    execution: [
      '保持核心收紧腰部不过度拱起，顺着肩胛平面将哑铃向上推起至头顶上方。',
      '顶端保持肘部微屈且哑铃不碰撞，随后 3 秒平稳下放至耳垂平齐位置。',
    ],
    breathing: '向上推起发力时呼气，缓慢下放至耳侧时吸气。',
    mistakes: [
      {
        wrong: '双肘完全向正两侧张开 180° 推举，易造成肩前侧紧绷弹响。',
        fix: '将大臂微微向前收拢 25°–30°，推举轨迹会立刻变得顺畅且安全。',
      },
    ],
  },

  // ==================== 手臂 ARMS ====================
  {
    id: 'ez-bar-bicep-curl',
    name: '曲杆杠铃二头弯举',
    englishName: 'EZ-Bar Standing Bicep Curl',
    muscleGroup: 'arms',
    primaryMuscles: ['肱二头肌', '肱肌'],
    secondaryMuscles: ['肱桡肌', '前臂屈肌'],
    equipment: 'barbell',
    difficulty: 'beginner',
    recommendedSets: 3,
    recommendedReps: '8-12',
    restSeconds: 75,
    defaultWeight: 25,
    tempo: [3, 0, 1, 1],
    concentricFirst: true,
    animationPattern: 'bicep_curl',
    setup: [
      '双脚与肩同宽自然站立，双手顺着曲杆（EZ-Bar）斜角舒适反握，减轻手腕内翻压力。',
      '挺胸沉肩，双大臂自然贴紧身体两侧并保持相对固定。',
    ],
    execution: [
      '锁定手肘位置，由肱二头肌收缩发力将曲杆沿弧线弯举至上胸前方。',
      '顶峰位置用力挤压肱二头肌停顿 1 秒，切忌继续将手肘前抬借前束代偿。',
      '以 3 秒慢速离心彻底控制下放至手臂接近伸直。',
    ],
    breathing: '向上弯举挤压二头时呼气，3 秒慢速下放时吸气。',
    mistakes: [
      {
        wrong: '靠晃动腰背向后甩起重量，离心阶段直接自由落体。',
        fix: '收紧臀腹锁死躯干，或背靠墙面训练以彻底消除惯性借力。',
      },
    ],
  },
  {
    id: 'incline-dumbbell-curl',
    name: '上斜哑铃长头弯举',
    englishName: 'Incline Dumbbell Bicep Curl',
    muscleGroup: 'arms',
    primaryMuscles: ['肱二头肌长头'],
    secondaryMuscles: ['肱肌', '前臂'],
    equipment: 'dumbbell',
    difficulty: 'intermediate',
    recommendedSets: 3,
    recommendedReps: '10-12',
    restSeconds: 75,
    defaultWeight: 10,
    tempo: [3, 1, 1, 1],
    concentricFirst: true,
    animationPattern: 'incline_curl',
    setup: [
      '将训练凳调至 45°–60° 上斜，仰靠凳面使双肩充分放松后垂，大臂自然垂直地面位于躯干后方。',
    ],
    execution: [
      '保持大臂垂直向下固定不动，掌心朝前同步或交替将哑铃弯举至肩前。',
      '顶峰挤压 1 秒后，以 3 秒慢速下放并在底部完全伸展位停顿 1 秒，最大化长头拉伸肥大刺激。',
    ],
    breathing: '向上弯举时呼气，慢速下放拉伸时吸气。',
    mistakes: [
      {
        wrong: '弯举时手肘大幅向前甩出，丢失了大臂在体后的拉伸优势。',
        fix: '始终保持大臂指正下方不前移，选用比常规弯举轻 20% 的哑铃精雕细琢。',
      },
    ],
  },
  {
    id: 'cable-tricep-pushdown',
    name: '龙门架绳索三头下压',
    englishName: 'Rope Cable Tricep Pushdown',
    muscleGroup: 'arms',
    primaryMuscles: ['肱三头肌外侧头', '肱三头肌内侧头'],
    secondaryMuscles: ['肱三头肌长头'],
    equipment: 'cable',
    difficulty: 'beginner',
    recommendedSets: 3,
    recommendedReps: '10-15',
    restSeconds: 60,
    defaultWeight: 20,
    tempo: [3, 0, 1, 1],
    concentricFirst: true,
    animationPattern: 'tricep_pushdown',
    setup: [
      '将滑轮调至最高点安装双头麻绳，面对龙门架站稳，躯干微前倾 10°。',
      '双肘紧紧夹在身体两侧（约在肋骨前侧），沉肩防止耸肩压迫。',
    ],
    execution: [
      '保持大臂完全固定如铰链，由肱三头肌发力将前臂向下压直，至底端顺势向两侧轻微掰开绳尾。',
      '在底端完全伸肘位挤压停顿 1 秒。',
      '用 3 秒时间有控制地向上屈肘还原至前臂略高于水平位，大臂全程纹丝不动。',
    ],
    breathing: '向下伸肘压直时呼气，控制向上还原时吸气。',
    mistakes: [
      {
        wrong: '还原时手肘跟着向上飞起，下压时再用整个上身压下去。',
        fix: '想象双肘被钢钉固定在身体两侧，整个动作只有肘关节做单关节屈伸。',
      },
    ],
  },
  {
    id: 'overhead-cable-extension',
    name: '过顶绳索三头臂屈伸',
    englishName: 'Overhead Rope Tricep Extension',
    muscleGroup: 'arms',
    primaryMuscles: ['肱三头肌长头'],
    secondaryMuscles: ['肱三头肌外侧头', '内侧头'],
    equipment: 'cable',
    difficulty: 'intermediate',
    recommendedSets: 3,
    recommendedReps: '10-14',
    restSeconds: 75,
    defaultWeight: 17.5,
    tempo: [3, 1, 1, 0],
    concentricFirst: true,
    animationPattern: 'overhead_tricep',
    setup: [
      '滑轮调至低位或中低位，背对龙门架呈弓箭步站稳，躯干前倾 30°，双手抓麻绳举过头顶。',
      '大臂贴近双耳固定指向斜前方，充分拉伸三头肌长头。',
    ],
    execution: [
      '锁死大臂角度，由三头肌长头发力向前上方彻底伸直肘关节。',
      '顶端挤压后用 3 秒缓慢屈肘回放至脑后深处，底端停顿 1 秒感受充分长头拉伸。',
    ],
    breathing: '向前上方伸直推起时呼气，回放拉伸长头时吸气。',
    mistakes: [
      {
        wrong: '腰部过度反弓借力，或双肘外翻过宽。',
        fix: '收紧核心维持弓步稳定，双肘始终保持朝前收紧不外撇。',
      },
    ],
  },

  // ==================== 核心 CORE ====================
  {
    id: 'kneeling-cable-crunch',
    name: '跪姿绳索负重卷腹',
    englishName: 'Kneeling Rope Cable Crunch',
    muscleGroup: 'core',
    primaryMuscles: ['腹直肌'],
    secondaryMuscles: ['腹外斜肌'],
    equipment: 'cable',
    difficulty: 'intermediate',
    recommendedSets: 3,
    recommendedReps: '12-15',
    restSeconds: 60,
    defaultWeight: 25,
    tempo: [2, 0, 1, 1],
    concentricFirst: true,
    animationPattern: 'core_crunch',
    setup: [
      '滑轮调至高位装麻绳，距龙门架约半米双膝跪垫，双手抓绳结稳稳固定在双耳/太阳穴两侧。',
      '髋部角度固定在约 90°（臀部不要坐回脚跟），全程把双手与头部绑定为一个整体。',
    ],
    execution: [
      '想象将胸骨向下卷向耻骨（脊柱屈曲而非鞠躬屈髋），带动双肘向大腿中上部方向卷缩。',
      '卷曲到底部用力吐净气息挤压腹直肌停顿 1 秒。',
      '用 2 秒可控伸展还原至背部略微平直，保持腹部持续张力。',
    ],
    breathing: '向下卷腹挤压时大力彻底呼气收紧腹壁，缓慢展开还原时吸气。',
    mistakes: [
      {
        wrong: '背部直直地像「磕头鞠躬」一样来回坐屁股，练到的全是髋屈肌。',
        fix: '牢记核心口诀：「屁股定死在半空，只卷胸椎与腰椎」，让上身像卷地毯一样向下收拢。',
      },
    ],
  },
  {
    id: 'hanging-leg-raise',
    name: '悬垂举腿（骨盆后倾）',
    englishName: 'Hanging Posterior-Tilt Leg Raise',
    muscleGroup: 'core',
    primaryMuscles: ['腹直肌下部', '腹直肌整体'],
    secondaryMuscles: ['髂腰肌', '前臂握力'],
    equipment: 'bodyweight',
    difficulty: 'advanced',
    recommendedSets: 3,
    recommendedReps: '10-15',
    restSeconds: 75,
    defaultWeight: 0,
    tempo: [2, 0, 1, 1],
    concentricFirst: true,
    animationPattern: 'hanging_leg_raise',
    setup: [
      '双手与肩同宽正握单杠稳定悬垂（可配合助力带避免前臂先力竭），沉肩控制身体不前后摇摆。',
    ],
    execution: [
      '先启动骨盆后倾（将尾骨向前上方卷起），再由下腹发力将双膝或双腿向上抬高过水平线。',
      '在最高点挤压下腹停顿 1 秒。',
      '以 2 秒慢速有控制地放下双腿，全程抵消惯性晃动。',
    ],
    breathing: '向上卷起骨盆与抬腿时呼气，控制下放时吸气。',
    mistakes: [
      {
        wrong: '只抬腿到 90° 但下背完全未卷动，几乎全由髋屈肌代偿。',
        fix: '进阶者可将膝盖拉向胸口方向，确保骨盆确实发生明显向上翻转。',
      },
    ],
  },
  // ==================== 新增单侧 / 臀部 / 核心强化 ====================
  {
    id: 'bulgarian-split-squat',
    name: '保加利亚分腿蹲',
    englishName: 'Bulgarian Split Squat',
    muscleGroup: 'legs',
    primaryMuscles: ['股四头肌', '臀大肌'],
    secondaryMuscles: ['臀中肌', '腘绳肌', '核心稳定肌'],
    equipment: 'dumbbell',
    difficulty: 'intermediate',
    recommendedSets: 3,
    recommendedReps: '8-12/侧',
    restSeconds: 90,
    defaultWeight: 15,
    tempo: [3, 1, 1, 0],
    animationPattern: 'bulgarian_split_squat',
    setup: [
      '背对平凳站立约两步半距离，后脚脚背轻搭凳面，仅作平衡支撑。',
      '双手持哑铃自然垂于体侧，上身略微前倾约 10°–15°（前倾略多更侧重臀部）。',
      '前脚全脚掌踩实，膝盖方向始终对准第二脚趾。',
    ],
    execution: [
      '吸气屈髋屈膝垂直略向后下方坐下，直到前腿大腿平行地面或略低于水平。',
      '底端停顿 1 秒感受前侧臀腿张力，避免后腿过度借力蹬起。',
      '前脚掌中心与脚跟发力垂直推起，完成一侧全部次数后再换腿。',
    ],
    breathing: '控制下蹲阶段平稳吸气，前腿发力站起至中上段呼气。',
    mistakes: [
      {
        wrong: '前后脚站距过窄导致前脚跟离地，或前膝剧烈内扣。',
        fix: '适当向前挪动半脚距离，下蹲时主动轻微外展膝盖对齐脚尖方向。',
      },
      {
        wrong: '后腿脚背拼命发力推蹬，重心全部落在后脚。',
        fix: '将 80% 以上体重集中在支撑前腿，把后脚仅当成轻触平衡点。',
      },
    ],
  },
  {
    id: 'barbell-hip-thrust',
    name: '杠铃臀推',
    englishName: 'Barbell Hip Thrust',
    muscleGroup: 'legs',
    primaryMuscles: ['臀大肌'],
    secondaryMuscles: ['腘绳肌', '核心腹横肌'],
    equipment: 'barbell',
    difficulty: 'beginner',
    recommendedSets: 4,
    recommendedReps: '8-12',
    restSeconds: 90,
    defaultWeight: 60,
    tempo: [2, 0, 1, 1],
    concentricFirst: true,
    animationPattern: 'barbell_hip_thrust',
    setup: [
      '上背肩胛骨下缘靠稳在平凳边缘，杠铃套上厚护垫稳放于髋折痕处。',
      '双脚与肩同宽踩实，顶起时确保小腿与地面呈 90° 垂直。',
      '下巴微收（目光看向前方），保持肋骨下沉避免腰椎超伸。',
    ],
    execution: [
      '脚跟发力配合骨盆轻微后倾，以臀大肌主导将髋部爆发顶起至躯干与大腿呈水平直线。',
      '顶峰用力夹紧臀部停顿 1 秒，确保腰部无反弓挤压感。',
      '保持躯干整体刚性以 2 秒可控下放，下放到底部后继续下一次顶髋。',
    ],
    breathing: '顶髋向上发力至顶峰用力呼气挤压臀部，下放还原时吸气。',
    mistakes: [
      {
        wrong: '过度挺腰仰头顶起，导致下背部酸痛而臀部无感。',
        fix: '全程保持下巴微收、肋骨锁紧，将胸腔与骨盆视作一整块刚性木板同步起落。',
      },
      {
        wrong: '双脚离臀部过近或过远（过近偏股四头肌，过远偏腘绳肌抽筋）。',
        fix: '微调脚距使顶峰位置小腿严格垂直于地面。',
      },
    ],
  },
  {
    id: 'single-arm-dumbbell-row',
    name: '单臂哑铃划船',
    englishName: 'Single-Arm Dumbbell Row',
    muscleGroup: 'back',
    primaryMuscles: ['背阔肌单侧', '大圆肌'],
    secondaryMuscles: ['菱形肌', '三角肌后束', '肱二头肌'],
    equipment: 'dumbbell',
    difficulty: 'beginner',
    recommendedSets: 3,
    recommendedReps: '10-12/侧',
    restSeconds: 75,
    defaultWeight: 22.5,
    tempo: [2, 0, 1, 1],
    concentricFirst: true,
    animationPattern: 'single_arm_row',
    setup: [
      '一手与同侧膝盖稳支撑于平凳，另一侧脚向外后方踩稳，躯干近乎平行地面。',
      '脊柱保持中立不塌腰、不旋转骨盆，持铃侧肩膀自然下沉打开背阔肌。',
    ],
    execution: [
      '以手肘为引导，沿着弧线将哑铃向「同侧髋部口袋」方向拉起（非垂直向上拉向胸口）。',
      '拉至大臂与躯干齐平后顶峰挤压背阔肌停顿 1 秒。',
      '以 2 秒缓慢下放至背阔肌充分拉伸，避免耸肩或躯干剧烈拧转借力。',
    ],
    breathing: '后拉发力至顶峰呼气，可控下放充分拉伸背阔肌时吸气。',
    mistakes: [
      {
        wrong: '将哑铃笔直向上拉到腋下，导致肱二头肌与斜方肌上束接管发力。',
        fix: '记住「拉向裤兜」弧线轨迹，让手肘贴近体侧斜向后上方滑动。',
      },
    ],
  },
  {
    id: 'dead-bug-core',
    name: '死虫核心抗伸展',
    englishName: 'Dead Bug Anti-Extension',
    muscleGroup: 'core',
    primaryMuscles: ['腹横肌', '腹直肌'],
    secondaryMuscles: ['腹内斜肌', '髋屈肌稳定'],
    equipment: 'bodyweight',
    difficulty: 'beginner',
    recommendedSets: 3,
    recommendedReps: '12-16',
    restSeconds: 60,
    defaultWeight: 0,
    tempo: [3, 1, 2, 0],
    animationPattern: 'dead_bug',
    setup: [
      '仰卧于瑜伽垫，双臂垂直指向天花板，双腿抬起使髋膝各呈 90°（桌面位）。',
      '骨盆轻微后倾，让整个下腰部严密压贴垫面，消除腰下空隙。',
    ],
    execution: [
      '缓慢呼气的同时，将对侧手臂向头顶后方延伸、对侧腿向前下方伸直离地约 10cm。',
      '全程死锁下腰部不离垫，在最大伸展位停顿 1 秒感受深层腹壁绷紧。',
      '吸气控制还原至桌面位，交替完成另一侧对角伸展。',
    ],
    breathing: '手脚向外伸展时缓慢拉长呼气（像吹熄蜡烛），收紧肋骨与下腹，还原时吸气。',
    mistakes: [
      {
        wrong: '腿放得太低导致下腰拱起离开地面，腰椎承受剪切压力。',
        fix: '一旦感觉下腰要离开垫面就停止下放角度，优先保住「下腰贴地」而非追求腿贴地。',
      },
    ],
  },
];

export const EXERCISE_MAP: Record<string, Exercise> = Object.fromEntries(
  EXERCISES.map((ex) => [ex.id, ex])
);

export function getRecommendedCameraAngle(exercise: Exercise): string {
  switch (exercise.animationPattern) {
    case 'back_squat':
    case 'conventional_deadlift':
    case 'rdl_deadlift':
    case 'bulgarian_split_squat':
    case 'barbell_hip_thrust':
      return '侧前方 45° 或正侧面约 2 米全身入镜，清晰展示脊柱中立、膝踝轨迹与髋角';
    case 'bench_press':
    case 'incline_press':
    case 'parallel_dips':
      return '平凳斜前方 45°（略高于胸线）入镜，观察杠铃/哑铃轨迹与手肘内收角度';
    case 'barbell_row':
    case 'cable_row':
    case 'single_arm_row':
      return '正侧面 1.8 米全身入镜，重点观察背部平直度、躯干倾角与肘部后拉路线';
    case 'lat_pulldown':
    case 'pull_up':
    case 'lateral_raise':
    case 'chest_fly':
    case 'overhead_press':
    case 'seated_db_press':
      return '正前方或正后方 1.8–2.2 米上半身入镜，便于评估双肩对称性、沉肩与肘部高度';
    case 'face_pull':
    case 'bicep_curl':
    case 'incline_curl':
    case 'tricep_pushdown':
    case 'overhead_tricep':
      return '侧前方 45° 上半身入镜，清晰观察大臂固定与肘关节稳定度';
    case 'leg_press':
    case 'leg_extension':
    case 'leg_curl':
      return '器械正侧面 1.5–2 米入镜，观察膝关节行程与骨盆贴靠稳定性';
    case 'core_crunch':
    case 'hanging_leg_raise':
    case 'dead_bug':
      return '正侧面 1.8 米全身入镜，清晰评估脊柱卷曲幅度或下腰贴地稳定性';
    default:
      return '侧前方 45° 全身入镜，保证光线充足且主体居中';
  }
}

export type MuscleGroup = 'chest' | 'back' | 'legs' | 'shoulders' | 'arms' | 'core';

export type Equipment = 'barbell' | 'dumbbell' | 'cable' | 'machine' | 'bodyweight';

export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

export type AnimationPattern =
  | 'bench_press'
  | 'incline_press'
  | 'chest_fly'
  | 'parallel_dips'
  | 'back_squat'
  | 'leg_press'
  | 'conventional_deadlift'
  | 'rdl_deadlift'
  | 'leg_extension'
  | 'leg_curl'
  | 'bulgarian_split_squat'
  | 'barbell_hip_thrust'
  | 'barbell_row'
  | 'lat_pulldown'
  | 'pull_up'
  | 'cable_row'
  | 'single_arm_row'
  | 'overhead_press'
  | 'seated_db_press'
  | 'lateral_raise'
  | 'face_pull'
  | 'bicep_curl'
  | 'incline_curl'
  | 'tricep_pushdown'
  | 'overhead_tricep'
  | 'core_crunch'
  | 'hanging_leg_raise'
  | 'dead_bug';

export interface ExerciseMistake {
  wrong: string;
  fix: string;
}

export interface Exercise {
  id: string;
  name: string;
  englishName: string;
  muscleGroup: MuscleGroup;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  equipment: Equipment;
  difficulty: Difficulty;
  recommendedSets: number;
  recommendedReps: string;
  restSeconds: number;
  defaultWeight: number;
  /** [eccentricSec, bottomPauseSec, concentricSec, topPauseSec] */
  tempo: [number, number, number, number];
  /** Whether the movement starts with concentric pull/raise (e.g., deadlift, row, curl, pulldown) */
  concentricFirst?: boolean;
  animationPattern: AnimationPattern;
  referenceImage?: string;
  setup: string[];
  execution: string[];
  breathing: string;
  mistakes: ExerciseMistake[];
  /** True when created locally by the user */
  isCustom?: boolean;
}

export interface PlannedExercise {
  instanceId: string;
  exerciseId: string;
  sets: number;
  targetReps: string;
  targetWeight: number;
  restSeconds: number;
}

export interface DayPlan {
  /** 0 = Mon, 1 = Tue, ..., 6 = Sun */
  dayIndex: number;
  dayLabel: string;
  shortLabel: string;
  isRestDay: boolean;
  title: string;
  focusSummary: string;
  exercises: PlannedExercise[];
}

export interface WeeklySchedule {
  templateId: string;
  templateName: string;
  updatedAt: string;
  days: DayPlan[];
}

export interface SplitTemplate {
  id: string;
  name: string;
  subtitle: string;
  frequency: string;
  audience: string;
  days: DayPlan[];
}

export interface SetLog {
  id: string;
  weight: number;
  reps: number;
  rpe: number;
  completed: boolean;
  isWarmup?: boolean;
}

export interface ExerciseSessionItem {
  instanceId: string;
  exerciseId: string;
  restSeconds: number;
  targetReps: string;
  sets: SetLog[];
}

export interface ActiveSession {
  id: string;
  dayIndex: number;
  title: string;
  startedAt: number;
  exercises: ExerciseSessionItem[];
}

export interface WorkoutLogExercise {
  exerciseId: string;
  exerciseName: string;
  muscleGroup: MuscleGroup;
  sets: {
    weight: number;
    reps: number;
    rpe: number;
    isWarmup?: boolean;
  }[];
}

export interface WorkoutLog {
  id: string;
  dateIso: string;
  title: string;
  durationSeconds: number;
  totalVolume: number;
  totalSets: number;
  exercises: WorkoutLogExercise[];
}

export interface PersonalRecord {
  exerciseId: string;
  exerciseName: string;
  muscleGroup: MuscleGroup;
  maxWeight: number;
  repsAtMax: number;
  estimated1RM: number;
  achievedDateIso: string;
}

export type BodyBuildGoal = 'lean' | 'athletic' | 'muscular';

export interface UserAthleteProfile {
  displayName: string;
  /** Circular face portrait captured via camera or photo upload (JPEG dataURL) */
  avatarDataUrl?: string;
  /** Optional upper-body snapshot captured via camera for body reference & tone matching */
  bodyPhotoDataUrl?: string;
  /** Whether to apply sampled/custom skin tone onto the animated body figure */
  useCustomSkinTone: boolean;
  /** Base skin highlight hex sampled from camera or selected */
  skinToneHex: string;
  /** Starting physique baseline */
  baseBuild: BodyBuildGoal;
  /** Optional preview tier override (0-4) to preview future physique transformation; null uses real logs */
  previewTierOverride: number | null;
  updatedAt: string;
}

export interface PhysiqueEvolutionState {
  /** 0..4 corresponding to Lv.1..Lv.5 */
  tierIndex: number;
  levelNumber: number;
  title: string;
  subtitle: string;
  /** Limb & muscle belly thickness multiplier (0.90 -> 1.34) */
  muscleScale: number;
  /** Torso/chest depth & shoulder width multiplier (0.92 -> 1.36) */
  torsoScale: number;
  /** Muscle striation contrast & vascularity emphasis (0.2 -> 1.0) */
  definition: number;
  /** Progress 0..1 towards next tier */
  nextTierProgress: number;
  nextTierHint: string;
  totalSessions: number;
  totalVolume: number;
  muscleSets: Record<MuscleGroup, number>;
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  schedule: WeeklySchedule;
  logs: WorkoutLog[];
  customExercises?: Exercise[];
  athleteProfile?: UserAthleteProfile;
}

export type CoachPostureStatus = 'good' | 'adjust' | 'warning' | 'not_visible';

export interface CoachAnalysisResult {
  postureStatus: CoachPostureStatus;
  score: number;
  headline: string;
  goodPoints: string[];
  corrections: string[];
  voiceCue: string;
}

export interface CoachFeedbackEntry extends CoachAnalysisResult {
  id: string;
  timestamp: string;
  exerciseId: string;
  exerciseName: string;
  frameCount?: number;
}

export type AppView = 'schedule' | 'workout' | 'coach' | 'library' | 'history';

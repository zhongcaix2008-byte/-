export type MuscleGroup = 'chest' | 'back' | 'legs' | 'shoulders' | 'arms' | 'core';

export type Equipment = 'barbell' | 'dumbbell' | 'cable' | 'machine' | 'bodyweight';

export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

export type AnimationPattern =
  | 'bench_press'
  | 'incline_press'
  | 'chest_fly'
  | 'back_squat'
  | 'leg_press'
  | 'rdl_deadlift'
  | 'leg_extension'
  | 'leg_curl'
  | 'barbell_row'
  | 'lat_pulldown'
  | 'cable_row'
  | 'overhead_press'
  | 'lateral_raise'
  | 'bicep_curl'
  | 'tricep_pushdown'
  | 'core_crunch';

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

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  schedule: WeeklySchedule;
  logs: WorkoutLog[];
}

export type AppView = 'schedule' | 'workout' | 'library' | 'history';

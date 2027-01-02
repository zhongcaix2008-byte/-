import { getDefaultWeeklySchedule } from '../data/templates';
import {
  ActiveSession,
  BackupPayload,
  BodyBuildGoal,
  Exercise,
  MuscleGroup,
  PersonalRecord,
  PhysiqueEvolutionState,
  UserAthleteProfile,
  WeeklySchedule,
  WorkoutLog,
} from '../types/fitness';
import { gymMusicEngine } from './musicEngine';

const STORAGE_KEYS = {
  SCHEDULE: 'ironlog_weekly_plan_v1',
  LOGS: 'ironlog_workout_logs_v1',
  ACTIVE_SESSION: 'ironlog_active_session_v1',
  CUSTOM_EXERCISES: 'ironlog_custom_exercises_v1',
  ATHLETE_PROFILE: 'ironlog_athlete_profile_v1',
};

export function loadWeeklySchedule(): WeeklySchedule {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SCHEDULE);
    if (!raw) return getDefaultWeeklySchedule();
    const parsed = JSON.parse(raw) as WeeklySchedule;
    if (parsed && Array.isArray(parsed.days) && parsed.days.length === 7) {
      return parsed;
    }
  } catch {
    // Fallback to default schedule if localStorage is corrupted
  }
  return getDefaultWeeklySchedule();
}

export function saveWeeklySchedule(schedule: WeeklySchedule): void {
  try {
    localStorage.setItem(
      STORAGE_KEYS.SCHEDULE,
      JSON.stringify({ ...schedule, updatedAt: new Date().toISOString() })
    );
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadWorkoutLogs(): WorkoutLog[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.LOGS);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as WorkoutLog[];
    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    // Ignore parse failures
  }
  return [];
}

export function saveWorkoutLogs(logs: WorkoutLog[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(logs));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadActiveSession(): ActiveSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ACTIVE_SESSION);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveSession;
    if (parsed && parsed.id && Array.isArray(parsed.exercises)) {
      return parsed;
    }
  } catch {
    // Ignore parse failures
  }
  return null;
}

export function saveActiveSession(session: ActiveSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(STORAGE_KEYS.ACTIVE_SESSION);
    } else {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_SESSION, JSON.stringify(session));
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadCustomExercises(): Exercise[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CUSTOM_EXERCISES);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Exercise[];
    if (Array.isArray(parsed)) {
      return parsed.filter((item) => item && typeof item.id === 'string' && typeof item.name === 'string');
    }
  } catch {
    // Ignore parse failures
  }
  return [];
}

export function saveCustomExercises(exercises: Exercise[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.CUSTOM_EXERCISES, JSON.stringify(exercises));
  } catch {
    // Ignore storage quota errors
  }
}

export function getDefaultAthleteProfile(): UserAthleteProfile {
  return {
    displayName: '我的示范替身',
    avatarDataUrl: undefined,
    bodyPhotoDataUrl: undefined,
    useCustomSkinTone: false,
    skinToneHex: '#C89B7B',
    baseBuild: 'athletic',
    previewTierOverride: null,
    updatedAt: new Date().toISOString(),
  };
}

export function loadAthleteProfile(): UserAthleteProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ATHLETE_PROFILE);
    if (!raw) return getDefaultAthleteProfile();
    const parsed = JSON.parse(raw) as Partial<UserAthleteProfile>;
    return {
      ...getDefaultAthleteProfile(),
      ...parsed,
      baseBuild:
        parsed.baseBuild === 'lean' ||
        parsed.baseBuild === 'athletic' ||
        parsed.baseBuild === 'muscular'
          ? parsed.baseBuild
          : 'athletic',
      previewTierOverride:
        typeof parsed.previewTierOverride === 'number' &&
        parsed.previewTierOverride >= 0 &&
        parsed.previewTierOverride <= 4
          ? parsed.previewTierOverride
          : null,
    };
  } catch {
    return getDefaultAthleteProfile();
  }
}

export function saveAthleteProfile(profile: UserAthleteProfile): void {
  try {
    localStorage.setItem(
      STORAGE_KEYS.ATHLETE_PROFILE,
      JSON.stringify({ ...profile, updatedAt: new Date().toISOString() })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export const PHYSIQUE_TIERS = [
  {
    level: 1,
    title: '初启力量',
    subtitle: '动作模式建立期 · 基础骨骼与肌群线条',
    minSessions: 0,
    minVolume: 0,
    muscleScale: 0.9,
    torsoScale: 0.92,
    definition: 0.22,
  },
  {
    level: 2,
    title: '神经募集',
    subtitle: '力量唤醒期 · 肌肉线条初显与姿态挺拔',
    minSessions: 3,
    minVolume: 12000,
    muscleScale: 1.0,
    torsoScale: 1.02,
    definition: 0.44,
  },
  {
    level: 3,
    title: '肌肥大进阶',
    subtitle: '围度增长期 · 胸肩背厚度与四肢饱满提升',
    minSessions: 8,
    minVolume: 40000,
    muscleScale: 1.12,
    torsoScale: 1.14,
    definition: 0.66,
  },
  {
    level: 4,
    title: '钢铁体格',
    subtitle: '倒三角塑形期 · 立体分离度与核心紧致显著',
    minSessions: 18,
    minVolume: 110000,
    muscleScale: 1.24,
    torsoScale: 1.26,
    definition: 0.86,
  },
  {
    level: 5,
    title: '巅峰竞技',
    subtitle: '长期自律蜕变 · 刀刻般肌丝纹理与强悍围度',
    minSessions: 35,
    minVolume: 240000,
    muscleScale: 1.35,
    torsoScale: 1.38,
    definition: 1.0,
  },
] as const;

const BUILD_OFFSET: Record<BodyBuildGoal, { muscle: number; torso: number }> = {
  lean: { muscle: -0.05, torso: -0.05 },
  athletic: { muscle: 0, torso: 0 },
  muscular: { muscle: 0.08, torso: 0.08 },
};

/** Compute real or previewed physique evolution from local workout logs + user baseline */
export function computePhysiqueEvolution(
  logs: WorkoutLog[],
  profile: UserAthleteProfile,
  ignorePreviewOverride = false
): PhysiqueEvolutionState {
  const totalSessions = logs.length;
  const totalVolume = logs.reduce((sum, l) => sum + (l.totalVolume || 0), 0);

  const muscleSets: Record<MuscleGroup, number> = {
    chest: 0,
    back: 0,
    legs: 0,
    shoulders: 0,
    arms: 0,
    core: 0,
  };

  for (const log of logs) {
    for (const ex of log.exercises) {
      const workingCount = ex.sets.filter((s) => !s.isWarmup).length;
      if (muscleSets[ex.muscleGroup] !== undefined) {
        muscleSets[ex.muscleGroup] += workingCount;
      }
    }
  }

  // Real unlocked tier index based on consistency (sessions) OR cumulative tonnage
  let realTierIndex = 0;
  for (let i = PHYSIQUE_TIERS.length - 1; i >= 0; i--) {
    const t = PHYSIQUE_TIERS[i];
    if (totalSessions >= t.minSessions || totalVolume >= t.minVolume) {
      realTierIndex = i;
      break;
    }
  }

  const effectiveIndex =
    !ignorePreviewOverride && profile.previewTierOverride !== null
      ? Math.max(0, Math.min(PHYSIQUE_TIERS.length - 1, profile.previewTierOverride))
      : realTierIndex;

  const currentTier = PHYSIQUE_TIERS[effectiveIndex];
  const nextTier = PHYSIQUE_TIERS[Math.min(PHYSIQUE_TIERS.length - 1, realTierIndex + 1)];

  let nextTierProgress = 1;
  let nextTierHint = '已达最高「巅峰竞技」形态，继续保持周训练节奏！';
  if (realTierIndex < PHYSIQUE_TIERS.length - 1) {
    const curMinS = PHYSIQUE_TIERS[realTierIndex].minSessions;
    const curMinV = PHYSIQUE_TIERS[realTierIndex].minVolume;
    const sessionProg =
      nextTier.minSessions > curMinS
        ? (totalSessions - curMinS) / (nextTier.minSessions - curMinS)
        : 0;
    const volProg =
      nextTier.minVolume > curMinV
        ? (totalVolume - curMinV) / (nextTier.minVolume - curMinV)
        : 0;
    nextTierProgress = Math.max(0, Math.min(1, Math.max(sessionProg, volProg)));
    const remSessions = Math.max(0, nextTier.minSessions - totalSessions);
    const remVolume = Math.max(0, nextTier.minVolume - totalVolume);
    nextTierHint = `再完成 ${remSessions} 次训练（或再举起 ${remVolume.toLocaleString()}kg）即可蜕变为「Lv.${nextTier.level} ${nextTier.title}」`;
  }

  const offset = BUILD_OFFSET[profile.baseBuild] ?? BUILD_OFFSET.athletic;

  return {
    tierIndex: effectiveIndex,
    levelNumber: currentTier.level,
    title: currentTier.title,
    subtitle: currentTier.subtitle,
    muscleScale: Number(Math.max(0.82, currentTier.muscleScale + offset.muscle).toFixed(2)),
    torsoScale: Number(Math.max(0.84, currentTier.torsoScale + offset.torso).toFixed(2)),
    definition: currentTier.definition,
    nextTierProgress,
    nextTierHint,
    totalSessions,
    totalVolume,
    muscleSets,
  };
}

/** Epley estimated 1RM formula */
export function estimate1RM(weight: number, reps: number): number {
  if (weight <= 0) return 0;
  if (reps <= 1) return Math.round(weight * 10) / 10;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}

export function computePersonalRecords(logs: WorkoutLog[]): PersonalRecord[] {
  const bestByExercise = new Map<string, PersonalRecord>();

  for (const log of logs) {
    for (const ex of log.exercises) {
      for (const s of ex.sets) {
        if (s.isWarmup || s.reps <= 0) continue;
        const est = estimate1RM(s.weight, s.reps);
        const current = bestByExercise.get(ex.exerciseId);
        const isBetter =
          !current ||
          s.weight > current.maxWeight ||
          (s.weight === current.maxWeight && s.reps > current.repsAtMax);

        if (isBetter) {
          bestByExercise.set(ex.exerciseId, {
            exerciseId: ex.exerciseId,
            exerciseName: ex.exerciseName,
            muscleGroup: ex.muscleGroup,
            maxWeight: s.weight,
            repsAtMax: s.reps,
            estimated1RM: est,
            achievedDateIso: log.dateIso,
          });
        }
      }
    }
  }

  return Array.from(bestByExercise.values()).sort((a, b) => b.estimated1RM - a.estimated1RM);
}

/** Get the most recent logged working sets for an exercise to show as "上次参考" */
export function getLastReferenceSets(
  logs: WorkoutLog[],
  exerciseId: string
): { weight: number; reps: number }[] | null {
  for (const log of logs) {
    const match = log.exercises.find((e) => e.exerciseId === exerciseId);
    if (match) {
      const workingSets = match.sets.filter((s) => !s.isWarmup);
      if (workingSets.length > 0) {
        return workingSets.map((s) => ({ weight: s.weight, reps: s.reps }));
      }
    }
  }
  return null;
}

export function getTodayDayIndex(): number {
  const jsDay = new Date().getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  return jsDay === 0 ? 6 : jsDay - 1;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const month = d.getMonth() + 1;
  const day = d.getDate();
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${month}月${day}日 ${hours}:${minutes}`;
}

export function exportLocalBackup(
  schedule: WeeklySchedule,
  logs: WorkoutLog[],
  customExercises?: Exercise[],
  athleteProfile?: UserAthleteProfile
): void {
  const payload: BackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    schedule,
    logs,
    customExercises: customExercises && customExercises.length > 0 ? customExercises : undefined,
    athleteProfile,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `ironlog-backup-${dateStamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseLocalBackup(jsonText: string): BackupPayload {
  const parsed = JSON.parse(jsonText) as Partial<BackupPayload>;
  if (
    !parsed ||
    parsed.version !== 1 ||
    !parsed.schedule ||
    !Array.isArray(parsed.schedule.days) ||
    parsed.schedule.days.length !== 7 ||
    !Array.isArray(parsed.logs)
  ) {
    throw new Error('备份文件格式不正确，请选择有效的 IronLog JSON 备份文件。');
  }
  return parsed as BackupPayload;
}

/** Synthesize a crisp double chime via Web Audio API for rest timer completion (with music ducking) */
export function playRestCompleteTone(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    gymMusicEngine.setDucking(true, 0.25);
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    [880, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.16);
      gain.gain.setValueAtTime(0.001, now + i * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.18, now + i * 0.16 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.16 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.16);
      osc.stop(now + i * 0.16 + 0.3);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
      gymMusicEngine.setDucking(false);
    }, 850);
  } catch {
    gymMusicEngine.setDucking(false);
  }
}

/** Subtle countdown beep for 5-second solo filming timer */
export function playCountdownBeep(isFinal = false): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isFinal ? 1046.5 : 660, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isFinal ? 0.24 : 0.12));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (isFinal ? 0.26 : 0.14));
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 400);
  } catch {
    // Ignore audio errors
  }
}

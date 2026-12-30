import { getDefaultWeeklySchedule } from '../data/templates';
import {
  ActiveSession,
  BackupPayload,
  PersonalRecord,
  WeeklySchedule,
  WorkoutLog,
} from '../types/fitness';

const STORAGE_KEYS = {
  SCHEDULE: 'ironlog_weekly_plan_v1',
  LOGS: 'ironlog_workout_logs_v1',
  ACTIVE_SESSION: 'ironlog_active_session_v1',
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
        if (s.reps <= 0) continue;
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

/** Get the most recent logged sets for an exercise to show as "上次参考" */
export function getLastReferenceSets(
  logs: WorkoutLog[],
  exerciseId: string
): { weight: number; reps: number }[] | null {
  for (const log of logs) {
    const match = log.exercises.find((e) => e.exerciseId === exerciseId);
    if (match && match.sets.length > 0) {
      return match.sets.map((s) => ({ weight: s.weight, reps: s.reps }));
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

export function exportLocalBackup(schedule: WeeklySchedule, logs: WorkoutLog[]): void {
  const payload: BackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    schedule,
    logs,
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

/** Synthesize a crisp double chime via Web Audio API for rest timer completion */
export function playRestCompleteTone(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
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
    }, 800);
  } catch {
    // Audio playback blocked or unavailable
  }
}

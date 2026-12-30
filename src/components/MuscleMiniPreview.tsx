import React from 'react';
import { MuscleGroup } from '../types/fitness';

interface MuscleMiniPreviewProps {
  muscleGroup: MuscleGroup;
  primaryMuscles?: string[];
  secondaryMuscles?: string[];
  size?: 'sm' | 'md';
}

type MuscleZone =
  | 'chest'
  | 'frontDelt'
  | 'rearDelt'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'abs'
  | 'quads'
  | 'calves'
  | 'traps'
  | 'lats'
  | 'erectors'
  | 'glutes'
  | 'hamstrings';

function matchZones(names: string[] | undefined): Set<MuscleZone> {
  const zones = new Set<MuscleZone>();
  if (!names) return zones;
  const joined = names.join(' ');
  if (/胸/.test(joined)) zones.add('chest');
  if (/三角肌前|三角肌中|三角肌(?!后)/.test(joined)) zones.add('frontDelt');
  if (/后束|冈下|小圆/.test(joined)) zones.add('rearDelt');
  if (/二头|肱肌/.test(joined)) zones.add('biceps');
  if (/三头/.test(joined)) zones.add('triceps');
  if (/前臂|肱桡/.test(joined)) zones.add('forearms');
  if (/腹|核心/.test(joined)) zones.add('abs');
  if (/股四/.test(joined)) zones.add('quads');
  if (/腓肠|小腿/.test(joined)) zones.add('calves');
  if (/斜方|菱形/.test(joined)) zones.add('traps');
  if (/背阔|大圆/.test(joined)) zones.add('lats');
  if (/竖脊/.test(joined)) zones.add('erectors');
  if (/臀/.test(joined)) zones.add('glutes');
  if (/腘绳|股二头/.test(joined)) zones.add('hamstrings');
  return zones;
}

function defaultZonesForGroup(group: MuscleGroup): Set<MuscleZone> {
  switch (group) {
    case 'chest':
      return new Set(['chest']);
    case 'back':
      return new Set(['lats', 'traps', 'erectors']);
    case 'legs':
      return new Set(['quads', 'glutes', 'hamstrings']);
    case 'shoulders':
      return new Set(['frontDelt', 'rearDelt']);
    case 'arms':
      return new Set(['biceps', 'triceps']);
    case 'core':
      return new Set(['abs']);
  }
}

export const MuscleMiniPreview: React.FC<MuscleMiniPreviewProps> = ({
  muscleGroup,
  primaryMuscles,
  secondaryMuscles,
  size = 'sm',
}) => {
  const primarySet =
    primaryMuscles && primaryMuscles.length > 0
      ? matchZones(primaryMuscles)
      : defaultZonesForGroup(muscleGroup);
  const secondarySet = matchZones(secondaryMuscles);

  const colorFor = (zone: MuscleZone) => {
    if (primarySet.has(zone)) return '#C6F600';
    if (secondarySet.has(zone)) return '#F59E0B';
    return '#222B38';
  };

  const opacityFor = (zone: MuscleZone) => {
    if (primarySet.has(zone)) return 0.92;
    if (secondarySet.has(zone)) return 0.72;
    return 1;
  };

  // Large dual Front + Back anatomical muscle map (for drawer)
  if (size === 'md') {
    return (
      <div className="shrink-0 rounded-xl bg-[#0D1117] border border-white/8 p-2.5 flex items-center gap-2">
        {/* FRONT VIEW */}
        <div className="flex flex-col items-center">
          <svg viewBox="0 0 84 156" className="w-[62px] h-[112px]" aria-label="正面肌群发力图">
            {/* Silhouette outline */}
            <ellipse cx="42" cy="14" rx="8.5" ry="10" fill="#2A3443" stroke="#475569" strokeWidth="1" />
            <rect x="38" y="23" width="8" height="7" rx="2" fill="#2A3443" />
            {/* Torso base */}
            <path d="M 24 32 L 60 32 L 55 76 L 29 76 Z" fill="#18202B" stroke="#334155" strokeWidth="1" />
            {/* Delts */}
            <path d="M 18 35 C 19 29 27 29 28 36 L 26 46 C 21 46 17 42 18 35 Z" fill={colorFor('frontDelt')} opacity={opacityFor('frontDelt')} />
            <path d="M 66 35 C 65 29 57 29 56 36 L 58 46 C 63 46 67 42 66 35 Z" fill={colorFor('frontDelt')} opacity={opacityFor('frontDelt')} />
            {/* Pecs */}
            <path d="M 28 34 C 33 32 40 34 41 38 L 41 50 C 35 52 28 49 27 43 Z" fill={colorFor('chest')} opacity={opacityFor('chest')} />
            <path d="M 56 34 C 51 32 44 34 43 38 L 43 50 C 49 52 56 49 57 43 Z" fill={colorFor('chest')} opacity={opacityFor('chest')} />
            {/* Biceps */}
            <path d="M 18 46 L 25 47 L 23 64 L 16 62 Z" fill={colorFor('biceps')} opacity={opacityFor('biceps')} />
            <path d="M 66 46 L 59 47 L 61 64 L 68 62 Z" fill={colorFor('biceps')} opacity={opacityFor('biceps')} />
            {/* Forearms */}
            <path d="M 16 64 L 22 65 L 18 82 L 13 80 Z" fill={colorFor('forearms')} opacity={opacityFor('forearms')} />
            <path d="M 68 64 L 62 65 L 66 82 L 71 80 Z" fill={colorFor('forearms')} opacity={opacityFor('forearms')} />
            {/* Abs 6-pack */}
            <rect x="35" y="52" width="6" height="6" rx="1.5" fill={colorFor('abs')} opacity={opacityFor('abs')} />
            <rect x="43" y="52" width="6" height="6" rx="1.5" fill={colorFor('abs')} opacity={opacityFor('abs')} />
            <rect x="35" y="60" width="6" height="6" rx="1.5" fill={colorFor('abs')} opacity={opacityFor('abs')} />
            <rect x="43" y="60" width="6" height="6" rx="1.5" fill={colorFor('abs')} opacity={opacityFor('abs')} />
            <rect x="35.5" y="68" width="5.5" height="6" rx="1.5" fill={colorFor('abs')} opacity={opacityFor('abs')} />
            <rect x="43" y="68" width="5.5" height="6" rx="1.5" fill={colorFor('abs')} opacity={opacityFor('abs')} />
            {/* Quads */}
            <path d="M 28 79 L 40 79 L 38 114 L 28 112 C 26 98 26 88 28 79 Z" fill={colorFor('quads')} opacity={opacityFor('quads')} />
            <path d="M 56 79 L 44 79 L 46 114 L 56 112 C 58 98 58 88 56 79 Z" fill={colorFor('quads')} opacity={opacityFor('quads')} />
            {/* Calves front */}
            <path d="M 29 117 L 37 117 L 35 148 L 30 148 Z" fill={colorFor('calves')} opacity={opacityFor('calves')} />
            <path d="M 55 117 L 47 117 L 49 148 L 54 148 Z" fill={colorFor('calves')} opacity={opacityFor('calves')} />
          </svg>
          <span className="text-[10px] text-slate-500 mt-0.5">正面</span>
        </div>

        {/* BACK VIEW */}
        <div className="flex flex-col items-center">
          <svg viewBox="0 0 84 156" className="w-[62px] h-[112px]" aria-label="背面肌群发力图">
            <ellipse cx="42" cy="14" rx="8.5" ry="10" fill="#2A3443" stroke="#475569" strokeWidth="1" />
            <rect x="38" y="23" width="8" height="7" rx="2" fill="#2A3443" />
            <path d="M 24 32 L 60 32 L 55 76 L 29 76 Z" fill="#18202B" stroke="#334155" strokeWidth="1" />
            {/* Traps / Rhomboids */}
            <path d="M 33 28 L 42 25 L 51 28 L 56 38 L 42 54 L 28 38 Z" fill={colorFor('traps')} opacity={opacityFor('traps')} />
            {/* Rear Delts */}
            <path d="M 18 35 C 19 29 27 29 28 36 L 26 45 C 21 45 17 42 18 35 Z" fill={colorFor('rearDelt')} opacity={opacityFor('rearDelt')} />
            <path d="M 66 35 C 65 29 57 29 56 36 L 58 45 C 63 45 67 42 66 35 Z" fill={colorFor('rearDelt')} opacity={opacityFor('rearDelt')} />
            {/* Lats V-taper */}
            <path d="M 26 41 L 40 53 L 38 69 L 29 64 Z" fill={colorFor('lats')} opacity={opacityFor('lats')} />
            <path d="M 58 41 L 44 53 L 46 69 L 55 64 Z" fill={colorFor('lats')} opacity={opacityFor('lats')} />
            {/* Erectors */}
            <rect x="37" y="55" width="4" height="19" rx="1.5" fill={colorFor('erectors')} opacity={opacityFor('erectors')} />
            <rect x="43" y="55" width="4" height="19" rx="1.5" fill={colorFor('erectors')} opacity={opacityFor('erectors')} />
            {/* Triceps */}
            <path d="M 18 46 L 25 47 L 23 64 L 16 62 Z" fill={colorFor('triceps')} opacity={opacityFor('triceps')} />
            <path d="M 66 46 L 59 47 L 61 64 L 68 62 Z" fill={colorFor('triceps')} opacity={opacityFor('triceps')} />
            {/* Forearms */}
            <path d="M 16 64 L 22 65 L 18 82 L 13 80 Z" fill={colorFor('forearms')} opacity={opacityFor('forearms')} />
            <path d="M 68 64 L 62 65 L 66 82 L 71 80 Z" fill={colorFor('forearms')} opacity={opacityFor('forearms')} />
            {/* Glutes */}
            <path d="M 28 76 L 41 76 L 41 91 C 34 93 28 89 28 82 Z" fill={colorFor('glutes')} opacity={opacityFor('glutes')} />
            <path d="M 56 76 L 43 76 L 43 91 C 50 93 56 89 56 82 Z" fill={colorFor('glutes')} opacity={opacityFor('glutes')} />
            {/* Hamstrings */}
            <path d="M 28 92 L 40 93 L 38 115 L 29 114 Z" fill={colorFor('hamstrings')} opacity={opacityFor('hamstrings')} />
            <path d="M 56 92 L 44 93 L 46 115 L 55 114 Z" fill={colorFor('hamstrings')} opacity={opacityFor('hamstrings')} />
            {/* Calves */}
            <path d="M 29 118 L 37 118 C 38 128 36 138 34 148 L 30 148 C 28 136 28 126 29 118 Z" fill={colorFor('calves')} opacity={opacityFor('calves')} />
            <path d="M 55 118 L 47 118 C 46 128 48 138 50 148 L 54 148 C 56 136 56 126 55 118 Z" fill={colorFor('calves')} opacity={opacityFor('calves')} />
          </svg>
          <span className="text-[10px] text-slate-500 mt-0.5">背面</span>
        </div>
      </div>
    );
  }

  // Compact single anatomical silhouette for list/cards
  const showBackCompact = muscleGroup === 'back';

  return (
    <div
      className="w-12 h-12 shrink-0 rounded-lg bg-[#0D1117] border border-white/8 flex items-center justify-center p-1"
      aria-hidden="true"
    >
      <svg viewBox="0 0 84 156" className="w-full h-full">
        <ellipse cx="42" cy="15" rx="8.5" ry="10" fill="#2A3443" />
        <path d="M 24 32 L 60 32 L 55 76 L 29 76 Z" fill="#1A222E" />
        {showBackCompact ? (
          <>
            <path d="M 33 28 L 42 25 L 51 28 L 56 38 L 42 54 L 28 38 Z" fill={colorFor('traps')} />
            <path d="M 26 41 L 40 53 L 38 69 L 29 64 Z" fill={colorFor('lats')} />
            <path d="M 58 41 L 44 53 L 46 69 L 55 64 Z" fill={colorFor('lats')} />
            <rect x="37" y="55" width="4" height="19" rx="1.5" fill={colorFor('erectors')} />
            <rect x="43" y="55" width="4" height="19" rx="1.5" fill={colorFor('erectors')} />
            <path d="M 18 35 C 19 29 27 29 28 36 L 26 45 L 18 44 Z" fill={colorFor('rearDelt')} />
            <path d="M 66 35 C 65 29 57 29 56 36 L 58 45 L 66 44 Z" fill={colorFor('rearDelt')} />
            <path d="M 17 46 L 24 47 L 20 78 L 14 77 Z" fill={colorFor('triceps')} />
            <path d="M 67 46 L 60 47 L 64 78 L 70 77 Z" fill={colorFor('triceps')} />
            <path d="M 28 77 L 41 77 L 41 91 L 28 89 Z" fill={colorFor('glutes')} />
            <path d="M 56 77 L 43 77 L 43 91 L 56 89 Z" fill={colorFor('glutes')} />
            <path d="M 28 93 L 40 93 L 36 146 L 29 146 Z" fill={colorFor('hamstrings')} />
            <path d="M 56 93 L 44 93 L 48 146 L 55 146 Z" fill={colorFor('hamstrings')} />
          </>
        ) : (
          <>
            <path d="M 18 35 C 19 29 27 29 28 36 L 26 46 L 18 44 Z" fill={colorFor('frontDelt')} />
            <path d="M 66 35 C 65 29 57 29 56 36 L 58 46 L 66 44 Z" fill={colorFor('frontDelt')} />
            <path d="M 28 34 C 33 32 40 34 41 38 L 41 50 C 35 52 28 49 27 43 Z" fill={colorFor('chest')} />
            <path d="M 56 34 C 51 32 44 34 43 38 L 43 50 C 49 52 56 49 57 43 Z" fill={colorFor('chest')} />
            <path d="M 17 46 L 24 47 L 20 78 L 14 77 Z" fill={colorFor('biceps')} />
            <path d="M 67 46 L 60 47 L 64 78 L 70 77 Z" fill={colorFor('biceps')} />
            <rect x="35" y="52" width="14" height="22" rx="2.5" fill={colorFor('abs')} />
            <path d="M 28 79 L 40 79 L 36 146 L 29 146 Z" fill={colorFor('quads')} />
            <path d="M 56 79 L 44 79 L 48 146 L 55 146 Z" fill={colorFor('quads')} />
          </>
        )}
      </svg>
    </div>
  );
};

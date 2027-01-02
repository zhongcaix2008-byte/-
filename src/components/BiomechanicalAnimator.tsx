import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, Pause, Play, User } from 'lucide-react';
import { useAthlete } from '../context/AthleteContext';
import { AnimationPattern, Exercise } from '../types/fitness';

interface BiomechanicalAnimatorProps {
  exercise: Exercise;
  compact?: boolean;
  hideAvatarButton?: boolean;
}

type StageKey = 'start' | 'mid' | 'peak';

interface RenderAppearance {
  avatarDataUrl?: string;
  muscleScale: number;
  torsoScale: number;
  definition: number;
  skinGradUrl: string;
  skinDarkGradUrl: string;
  clipPrefix: string;
}

let activeAppearance: RenderAppearance = {
  avatarDataUrl: undefined,
  muscleScale: 1,
  torsoScale: 1,
  definition: 0.5,
  skinGradUrl: 'url(#bodySkinGrad)',
  skinDarkGradUrl: 'url(#bodySkinDarkGrad)',
  clipPrefix: 'anim',
};

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return [204, 160, 125];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return [204, 160, 125];
  return [r, g, b];
}

function shadeHex(hex: string, factor: number): string {
  const [r, g, b] = hexToRgb(hex);
  const nr = Math.max(12, Math.min(248, Math.round(r * factor)));
  const ng = Math.max(12, Math.min(248, Math.round(g * factor)));
  const nb = Math.max(12, Math.min(248, Math.round(b * factor)));
  return `#${[nr, ng, nb].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

interface Vec2 {
  x: number;
  y: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec(a: Vec2, b: Vec2, t: number): Vec2 {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

function easeInOutSine(x: number): number {
  return -(Math.cos(Math.PI * Math.max(0, Math.min(1, x))) - 1) / 2;
}

/** 2-bone analytical inverse kinematics for natural elbow/knee bending */
function solve2BoneIK(
  root: Vec2,
  target: Vec2,
  len1: number,
  len2: number,
  bendDir: 1 | -1
): Vec2 {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const rawDist = Math.hypot(dx, dy);
  const minD = Math.abs(len1 - len2) + 2;
  const maxD = len1 + len2 - 1;
  const dist = Math.max(minD, Math.min(maxD, rawDist));

  const baseAngle = Math.atan2(dy, dx);
  const cosAngle = (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist);
  const clampedCos = Math.max(-1, Math.min(1, cosAngle));
  const offsetAngle = Math.acos(clampedCos) * bendDir;
  const jointAngle = baseAngle + offsetAngle;

  return {
    x: root.x + Math.cos(jointAngle) * len1,
    y: root.y + Math.sin(jointAngle) * len1,
  };
}

/**
 * Generates an anatomically contoured limb silhouette path between joint A and joint B.
 * Allows asymmetric bulging on the anterior/posterior muscle belly (e.g. bicep, quad, calf).
 */
function buildSculptedLimbPath(
  a: Vec2,
  b: Vec2,
  rStart: number,
  rEnd: number,
  bellyPos: number,
  bulgeLeft: number,
  bulgeRight: number
): string {
  const ms = 1 + (activeAppearance.muscleScale - 1) * 0.72;
  const rs = rStart * ms;
  const re = rEnd * ms;
  const bl = bulgeLeft * activeAppearance.muscleScale;
  const br = bulgeRight * activeAppearance.muscleScale;

  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  // Normal vector (left side of A->B)
  const nx = -uy;
  const ny = ux;

  const aL = { x: a.x + nx * rs, y: a.y + ny * rs };
  const aR = { x: a.x - nx * rs, y: a.y - ny * rs };
  const bL = { x: b.x + nx * re, y: b.y + ny * re };
  const bR = { x: b.x - nx * re, y: b.y - ny * re };

  const mid = lerpVec(a, b, bellyPos);
  const ctrlL = { x: mid.x + nx * (lerp(rs, re, bellyPos) + bl), y: mid.y + ny * (lerp(rs, re, bellyPos) + bl) };
  const ctrlR = { x: mid.x - nx * (lerp(rs, re, bellyPos) + br), y: mid.y - ny * (lerp(rs, re, bellyPos) + br) };

  // Rounded caps at ends
  const capA = { x: a.x - ux * (rs * 0.7), y: a.y - uy * (rs * 0.7) };
  const capB = { x: b.x + ux * (re * 0.7), y: b.y + uy * (re * 0.7) };

  return [
    `M ${aL.x.toFixed(1)} ${aL.y.toFixed(1)}`,
    `Q ${ctrlL.x.toFixed(1)} ${ctrlL.y.toFixed(1)} ${bL.x.toFixed(1)} ${bL.y.toFixed(1)}`,
    `Q ${capB.x.toFixed(1)} ${capB.y.toFixed(1)} ${bR.x.toFixed(1)} ${bR.y.toFixed(1)}`,
    `Q ${ctrlR.x.toFixed(1)} ${ctrlR.y.toFixed(1)} ${aR.x.toFixed(1)} ${aR.y.toFixed(1)}`,
    `Q ${capA.x.toFixed(1)} ${capA.y.toFixed(1)} ${aL.x.toFixed(1)} ${aL.y.toFixed(1)}`,
    'Z',
  ].join(' ');
}

/**
 * Generates an anatomical muscle-patch overlay along one side of a bone segment (A -> B),
 * returning both the outer muscle belly path and 3 inner fiber striation curves.
 */
function buildMuscleOverlay(
  a: Vec2,
  b: Vec2,
  startT: number,
  endT: number,
  side: 1 | -1,
  baseOffset: number,
  thickness: number
): { bodyPath: string; fibers: string[] } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * side;
  const ny = (dx / len) * side;

  const p0 = lerpVec(a, b, startT);
  const p1 = lerpVec(a, b, endT);
  const pm = lerpVec(a, b, (startT + endT) / 2);

  const s0 = { x: p0.x + nx * baseOffset, y: p0.y + ny * baseOffset };
  const s1 = { x: p1.x + nx * baseOffset, y: p1.y + ny * baseOffset };
  const outerMid = {
    x: pm.x + nx * (baseOffset + thickness),
    y: pm.y + ny * (baseOffset + thickness),
  };
  const innerMid = {
    x: pm.x + nx * (baseOffset - thickness * 0.28),
    y: pm.y + ny * (baseOffset - thickness * 0.28),
  };

  const bodyPath = [
    `M ${s0.x.toFixed(1)} ${s0.y.toFixed(1)}`,
    `Q ${outerMid.x.toFixed(1)} ${outerMid.y.toFixed(1)} ${s1.x.toFixed(1)} ${s1.y.toFixed(1)}`,
    `Q ${innerMid.x.toFixed(1)} ${innerMid.y.toFixed(1)} ${s0.x.toFixed(1)} ${s0.y.toFixed(1)}`,
    'Z',
  ].join(' ');

  const fibers = [0.22, 0.52, 0.78].map((f) => {
    const fm = {
      x: pm.x + nx * (baseOffset + thickness * f),
      y: pm.y + ny * (baseOffset + thickness * f),
    };
    const fStart = lerpVec(s0, fm, 0.16);
    const fEnd = lerpVec(s1, fm, 0.16);
    return `M ${fStart.x.toFixed(1)} ${fStart.y.toFixed(1)} Q ${fm.x.toFixed(1)} ${fm.y.toFixed(1)} ${fEnd.x.toFixed(1)} ${fEnd.y.toFixed(1)}`;
  });

  return { bodyPath, fibers };
}

/** Realistic side-profile athletic head + jawline + neck (or user camera avatar) */
function SculptedHeadSide({
  pos,
  facing = 1,
  angleDeg = 0,
}: {
  pos: Vec2;
  facing?: 1 | -1;
  angleDeg?: number;
}) {
  const { avatarDataUrl, skinGradUrl, clipPrefix } = activeAppearance;
  const clipId = `${clipPrefix}-head-side`;

  return (
    <g transform={`translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}) rotate(${angleDeg}) scale(${facing}, 1)`}>
      {/* Neck sternocleidomastoid */}
      <path
        d="M -6 8 L 5 7 L 7 19 L -7 19 Z"
        fill={skinGradUrl}
        stroke="#475569"
        strokeWidth="1"
      />
      {avatarDataUrl ? (
        <>
          <defs>
            <clipPath id={clipId}>
              <circle cx="0.5" cy="-1.5" r="14" />
            </clipPath>
          </defs>
          <circle cx="0.5" cy="-1.5" r="14.6" fill="#0F172A" stroke="#C6F600" strokeWidth="1.5" />
          <image
            href={avatarDataUrl}
            x="-13.5"
            y="-15.5"
            width="28"
            height="28"
            preserveAspectRatio="xMidYMid slice"
            clipPath={`url(#${clipId})`}
          />
        </>
      ) : (
        <>
          {/* Cranium + brow + nose + jaw */}
          <path
            d="M -11 -2 C -12 -12 -3 -16 5 -14 C 11 -12 12 -6 12 -2 L 14 2 L 11 4 L 11 8 C 9 11 4 12 -1 11 L -7 9 C -10 7 -11 3 -11 -2 Z"
            fill={skinGradUrl}
            stroke="#64748B"
            strokeWidth="1.15"
          />
          {/* Athletic short hair contour */}
          <path
            d="M -11 -2 C -12 -12 -3 -16 6 -14 C 9 -13 11 -10 10 -8 C 4 -10 -4 -8 -7 -2 C -8 1 -9 3 -10 2 Z"
            fill="#0F172A"
            opacity="0.85"
          />
          {/* Subtle ear */}
          <path d="M -2 0 C -4 0 -4 5 -1 5" fill="none" stroke="#64748B" strokeWidth="1" />
        </>
      )}
    </g>
  );
}

/** Realistic front/back athletic head & neck (renders user avatar on front views) */
function SculptedHeadFront({ pos, isBack = false }: { pos: Vec2; isBack?: boolean }) {
  const { avatarDataUrl, skinGradUrl, clipPrefix } = activeAppearance;
  const clipId = `${clipPrefix}-head-front`;

  return (
    <g transform={`translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})`}>
      {/* Neck & upper traps */}
      <path
        d="M -7 9 L 7 9 L 11 20 L -11 20 Z"
        fill={skinGradUrl}
        stroke="#475569"
        strokeWidth="1"
      />
      {avatarDataUrl && !isBack ? (
        <>
          <defs>
            <clipPath id={clipId}>
              <circle cx="0" cy="-2" r="14" />
            </clipPath>
          </defs>
          <circle cx="0" cy="-2" r="14.6" fill="#0F172A" stroke="#C6F600" strokeWidth="1.5" />
          <image
            href={avatarDataUrl}
            x="-14"
            y="-16"
            width="28"
            height="28"
            preserveAspectRatio="xMidYMid slice"
            clipPath={`url(#${clipId})`}
          />
        </>
      ) : (
        <>
          {/* Sculpted head oval with jawline */}
          <path
            d="M -10 -3 C -10 -13 -5 -16 0 -16 C 5 -16 10 -13 10 -3 C 10 4 6 11 0 12 C -6 11 -10 4 -10 -3 Z"
            fill={skinGradUrl}
            stroke="#64748B"
            strokeWidth="1.15"
          />
          {isBack ? (
            <path
              d="M -10 -4 C -10 -13 -5 -16 0 -16 C 5 -16 10 -13 10 -4 C 10 1 7 4 0 4 C -7 4 -10 1 -10 -4 Z"
              fill="#0F172A"
              opacity="0.85"
            />
          ) : (
            <path
              d="M -10 -4 C -10 -13 -5 -16 0 -16 C 5 -16 10 -13 10 -4 C 7 -9 -7 -9 -10 -4 Z"
              fill="#0F172A"
              opacity="0.85"
            />
          )}
        </>
      )}
    </g>
  );
}

/** Realistic athletic lifting shoe */
function SculptedShoe({ ankle, facing = 1, angleDeg = 0 }: { ankle: Vec2; facing?: 1 | -1; angleDeg?: number }) {
  return (
    <g transform={`translate(${ankle.x.toFixed(1)}, ${ankle.y.toFixed(1)}) rotate(${angleDeg}) scale(${facing}, 1)`}>
      <path
        d="M -9 -2 L 4 -2 L 15 3 C 18 4 19 6 18 8 L -10 8 C -11 6 -10 1 -9 -2 Z"
        fill="#1E293B"
        stroke="#64748B"
        strokeWidth="1.2"
      />
      <line x1="-10" y1="7" x2="18" y2="7" stroke="#C6F600" strokeWidth="1.5" opacity="0.65" />
    </g>
  );
}

/** Sculpted side-view torso polygon (ribcage, chest/back contour, waist, glute) */
function buildSculptedTorsoSide(
  hip: Vec2,
  shoulder: Vec2,
  facing: 1 | -1,
  chestArch = 0
): string {
  const ts = 1 + (activeAppearance.torsoScale - 1) * 0.78;
  const dx = shoulder.x - hip.x;
  const dy = shoulder.y - hip.y;
  const len = Math.hypot(dx, dy) || 1;
  // Normal pointing toward chest/front of athlete
  const nx = (-dy / len) * facing;
  const ny = (dx / len) * facing;

  const hipFront = { x: hip.x + nx * (10 * ts), y: hip.y + ny * (10 * ts) };
  const hipBack = { x: hip.x - nx * (13 * ts), y: hip.y - ny * (13 * ts) };
  const waistFront = {
    x: lerp(hip.x, shoulder.x, 0.38) + nx * (9.8 * (1 + (ts - 1) * 0.35)),
    y: lerp(hip.y, shoulder.y, 0.38) + ny * (9.8 * (1 + (ts - 1) * 0.35)),
  };
  const chestFront = {
    x: lerp(hip.x, shoulder.x, 0.78) + nx * ((15 + chestArch) * ts),
    y: lerp(hip.y, shoulder.y, 0.78) + ny * ((15 + chestArch) * ts),
  };
  const shFront = { x: shoulder.x + nx * (9 * ts), y: shoulder.y + ny * (9 * ts) };
  const shBack = { x: shoulder.x - nx * (11 * ts), y: shoulder.y - ny * (11 * ts) };
  const upperBack = {
    x: lerp(hip.x, shoulder.x, 0.74) - nx * (13.5 * ts),
    y: lerp(hip.y, shoulder.y, 0.74) - ny * (13.5 * ts),
  };
  const lowerBack = {
    x: lerp(hip.x, shoulder.x, 0.34) - nx * (9 * (1 + (ts - 1) * 0.4)),
    y: lerp(hip.y, shoulder.y, 0.34) - ny * (9 * (1 + (ts - 1) * 0.4)),
  };

  return [
    `M ${hipFront.x.toFixed(1)} ${hipFront.y.toFixed(1)}`,
    `Q ${waistFront.x.toFixed(1)} ${waistFront.y.toFixed(1)} ${chestFront.x.toFixed(1)} ${chestFront.y.toFixed(1)}`,
    `Q ${shFront.x.toFixed(1)} ${shFront.y.toFixed(1)} ${shBack.x.toFixed(1)} ${shBack.y.toFixed(1)}`,
    `Q ${upperBack.x.toFixed(1)} ${upperBack.y.toFixed(1)} ${lowerBack.x.toFixed(1)} ${lowerBack.y.toFixed(1)}`,
    `Q ${hipBack.x.toFixed(1)} ${hipBack.y.toFixed(1)} ${hipFront.x.toFixed(1)} ${hipFront.y.toFixed(1)}`,
    'Z',
  ].join(' ');
}

/** Muscle layer renderer with striated muscle fibers & glowing contraction */
function ActiveMusclePatch({
  bodyPath,
  fibers,
  role,
  intensity,
  filterId,
}: {
  bodyPath: string;
  fibers: string[];
  role: 'primary' | 'secondary';
  intensity: number;
  filterId: string;
}) {
  const defBoost = 0.78 + activeAppearance.definition * 0.42;
  const fillColor = role === 'primary' ? '#C6F600' : '#F59E0B';
  const strokeColor = role === 'primary' ? '#ECFF99' : '#FCD34D';
  const fillOpacity = Math.min(
    0.92,
    (role === 'primary' ? 0.34 + intensity * 0.46 : 0.2 + intensity * 0.24) * defBoost
  );
  const fiberOpacity = Math.min(
    1,
    (role === 'primary' ? 0.38 + intensity * 0.52 : 0.22 + intensity * 0.3) * defBoost
  );

  return (
    <g>
      <path
        d={bodyPath}
        fill={fillColor}
        opacity={fillOpacity}
        filter={`url(#${filterId})`}
      />
      <path
        d={bodyPath}
        fill={fillColor}
        opacity={fillOpacity * 0.72}
        stroke={strokeColor}
        strokeWidth="0.9"
        strokeOpacity={fiberOpacity}
      />
      {fibers.map((d, idx) => (
        <path
          key={idx}
          d={d}
          fill="none"
          stroke={strokeColor}
          strokeWidth="0.85"
          strokeLinecap="round"
          opacity={fiberOpacity}
        />
      ))}
    </g>
  );
}

/** Clean anatomical leader-line callout annotation inside SVG */
function MuscleCallout({
  anchor,
  labelPos,
  text,
  role,
  align = 'left',
}: {
  anchor: Vec2;
  labelPos: Vec2;
  text: string;
  role: 'primary' | 'secondary';
  align?: 'left' | 'right';
}) {
  const color = role === 'primary' ? '#C6F600' : '#F59E0B';
  const elbowX = align === 'left' ? labelPos.x - 6 : labelPos.x + 6;
  const textX = align === 'left' ? labelPos.x : labelPos.x;

  return (
    <g className="pointer-events-none">
      <polyline
        points={`${anchor.x.toFixed(1)},${anchor.y.toFixed(1)} ${elbowX.toFixed(1)},${labelPos.y.toFixed(1)} ${textX.toFixed(1)},${labelPos.y.toFixed(1)}`}
        fill="none"
        stroke={color}
        strokeWidth="1.1"
        opacity="0.8"
      />
      <circle cx={anchor.x} cy={anchor.y} r="2.6" fill={color} />
      <text
        x={align === 'left' ? textX + 3 : textX - 3}
        y={labelPos.y + 3.5}
        textAnchor={align === 'left' ? 'start' : 'end'}
        fill={color}
        fontSize="10"
        fontWeight="600"
        fontFamily="Noto Sans SC, Plus Jakarta Sans, sans-serif"
      >
        {text}
      </text>
    </g>
  );
}

interface PhaseInfo {
  progress: number;
  phaseIndex: 0 | 1 | 2 | 3;
  phaseTitle: string;
  breathCue: string;
  tension: number;
  phaseRemainingSec: number;
}

function computePhaseState(
  elapsedSec: number,
  tempo: [number, number, number, number],
  concentricFirst: boolean
): PhaseInfo {
  const [ecc, botPause, conc, topPause] = tempo;
  const safeEcc = Math.max(0.6, ecc);
  const safeConc = Math.max(0.6, conc);
  const safeBot = Math.max(0.35, botPause);
  const safeTop = Math.max(0.35, topPause);

  const total = safeEcc + safeBot + safeConc + safeTop;
  const mod = ((elapsedSec % total) + total) % total;

  if (!concentricFirst) {
    if (mod < safeEcc) {
      const f = mod / safeEcc;
      return {
        progress: 1 - easeInOutSine(f),
        phaseIndex: 0,
        phaseTitle: '离心控制下放',
        breathCue: '鼻吸气 · 核心收紧',
        tension: lerp(0.45, 0.9, f),
        phaseRemainingSec: Math.max(0, safeEcc - mod),
      };
    }
    if (mod < safeEcc + safeBot) {
      return {
        progress: 0,
        phaseIndex: 1,
        phaseTitle: '底端控制停顿',
        breathCue: '保持张力 · 拒绝借力反弹',
        tension: 0.95,
        phaseRemainingSec: Math.max(0, safeEcc + safeBot - mod),
      };
    }
    if (mod < safeEcc + safeBot + safeConc) {
      const f = (mod - safeEcc - safeBot) / safeConc;
      return {
        progress: easeInOutSine(f),
        phaseIndex: 2,
        phaseTitle: '向心发力推起',
        breathCue: '口呼气 · 沿轨道稳定发力',
        tension: lerp(1.0, 0.78, f),
        phaseRemainingSec: Math.max(0, safeEcc + safeBot + safeConc - mod),
      };
    }
    return {
      progress: 1,
      phaseIndex: 3,
      phaseTitle: '顶端稳定锁定',
      breathCue: '微屈关节 · 准备下一次离心',
      tension: 0.42,
      phaseRemainingSec: Math.max(0, total - mod),
    };
  } else {
    if (mod < safeConc) {
      const f = mod / safeConc;
      return {
        progress: easeInOutSine(f),
        phaseIndex: 2,
        phaseTitle: '向心主动收缩',
        breathCue: '口呼气 · 目标肌群发力',
        tension: lerp(0.55, 1.0, f),
        phaseRemainingSec: Math.max(0, safeConc - mod),
      };
    }
    if (mod < safeConc + safeTop) {
      return {
        progress: 1,
        phaseIndex: 3,
        phaseTitle: '顶峰挤压停顿',
        breathCue: '短暂停顿 · 强化神经募集',
        tension: 1.0,
        phaseRemainingSec: Math.max(0, safeConc + safeTop - mod),
      };
    }
    if (mod < safeConc + safeTop + safeEcc) {
      const f = (mod - safeConc - safeTop) / safeEcc;
      return {
        progress: 1 - easeInOutSine(f),
        phaseIndex: 0,
        phaseTitle: '慢速离心还原',
        breathCue: '鼻吸气 · 对抗重力延展',
        tension: lerp(0.86, 0.46, f),
        phaseRemainingSec: Math.max(0, safeConc + safeTop + safeEcc - mod),
      };
    }
    return {
      progress: 0,
      phaseIndex: 1,
      phaseTitle: '起始拉伸准备',
      breathCue: '稳固姿态 · 保持基础张力',
      tension: 0.36,
      phaseRemainingSec: Math.max(0, total - mod),
    };
  }
}

function renderPatternScene(
  pattern: AnimationPattern,
  p: number,
  tension: number,
  showLabels: boolean,
  glowId: string,
  appearance: RenderAppearance
) {
  activeAppearance = appearance;
  const skinFill = appearance.skinGradUrl;
  const skinBack = appearance.skinDarkGradUrl;
  const bodyEdge = '#64748B';
  const shortsFill = '#161E29';
  const equipmentStroke = '#94A3B8';
  const benchFill = '#18202B';
  const volt = '#C6F600';

  switch (pattern) {
    case 'bench_press': {
      // Sculpted athlete lying supine on competition flat bench
      const shoulder = { x: 168, y: 158 };
      const hip = { x: 256, y: 163 };
      const knee = { x: 304, y: 174 };
      const ankle = { x: 310, y: 218 };
      const head = { x: 132, y: 154 };
      const handBottom = { x: 190, y: 132 };
      const handTop = { x: 168, y: 66 };
      const hand = lerpVec(handBottom, handTop, p);
      const elbow = solve2BoneIK(shoulder, hand, 46, 44, 1);

      const pecOverlay = buildMuscleOverlay(shoulder, hip, 0.04, 0.44, -1, 7, 10 + p * 2.5);
      const tricepOverlay = buildMuscleOverlay(shoulder, elbow, 0.14, 0.84, 1, 3.5, 5.5 + tension * 1.5);
      const frontDeltOverlay = buildMuscleOverlay(shoulder, elbow, 0.0, 0.36, -1, 3.5, 5.5);

      return (
        <g>
          {/* Floor & Competition Bench */}
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          <line x1="114" y1="68" x2="114" y2="228" stroke="#2C3747" strokeWidth="6" />
          <line x1="106" y1="88" x2="122" y2="88" stroke="#475569" strokeWidth="3" />
          <rect x="114" y="172" width="164" height="12" rx="4" fill={benchFill} stroke="#334155" strokeWidth="1.5" />
          <line x1="138" y1="184" x2="138" y2="228" stroke="#475569" strokeWidth="6" strokeLinecap="round" />
          <line x1="258" y1="184" x2="258" y2="228" stroke="#475569" strokeWidth="6" strokeLinecap="round" />

          {/* Ideal J-curve bar trajectory */}
          <path
            d={`M ${handBottom.x} ${handBottom.y} Q 190 98 ${handTop.x} ${handTop.y}`}
            fill="none"
            stroke={volt}
            strokeWidth="1.8"
            strokeDasharray="4 4"
            opacity="0.7"
          />

          {/* Sculpted Legs & Shorts */}
          <path d={buildSculptedLimbPath(knee, ankle, 8.5, 5, 0.38, 1.5, 4)} fill={skinBack} stroke={bodyEdge} strokeWidth="1" />
          <path d={buildSculptedLimbPath(hip, knee, 12.5, 8.5, 0.44, 4, 2.5)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />
          <SculptedShoe ankle={ankle} facing={1} />

          {/* Sculpted Supine Torso & Head */}
          <SculptedHeadSide pos={head} facing={1} angleDeg={-86} />
          <path d={buildSculptedTorsoSide(hip, shoulder, 1, 2.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />

          {/* Primary Active Muscle: Pectoralis Major */}
          <ActiveMusclePatch
            bodyPath={pecOverlay.bodyPath}
            fibers={pecOverlay.fibers}
            role="primary"
            intensity={tension}
            filterId={glowId}
          />

          {/* Sculpted Arm */}
          <path d={buildSculptedLimbPath(shoulder, elbow, 8.5, 6.5, 0.45, 2.5, 3)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(elbow, hand, 6.8, 4.5, 0.32, 2.2, 1.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />

          {/* Secondary Muscles: Front Delt & Triceps */}
          <ActiveMusclePatch
            bodyPath={frontDeltOverlay.bodyPath}
            fibers={frontDeltOverlay.fibers}
            role="secondary"
            intensity={tension}
            filterId={glowId}
          />
          <ActiveMusclePatch
            bodyPath={tricepOverlay.bodyPath}
            fibers={tricepOverlay.fibers}
            role="secondary"
            intensity={tension}
            filterId={glowId}
          />

          {/* Calibrated Olympic Barbell Plate (Side View) */}
          <circle cx={hand.x} cy={hand.y} r="23" fill="#111720" stroke={volt} strokeWidth="2.4" />
          <circle cx={hand.x} cy={hand.y} r="15" fill="none" stroke="#334155" strokeWidth="1.5" />
          <circle cx={hand.x} cy={hand.y} r="5" fill="#CBD5E1" stroke="#0F172A" strokeWidth="1.2" />

          {showLabels && (
            <>
              <MuscleCallout anchor={{ x: 192, y: 147 }} labelPos={{ x: 248, y: 98 }} text="主发力 · 胸大肌" role="primary" align="left" />
              <MuscleCallout anchor={lerpVec(shoulder, elbow, 0.55)} labelPos={{ x: 248, y: 122 }} text="协同 · 肱三头肌/前束" role="secondary" align="left" />
            </>
          )}
        </g>
      );
    }

    case 'incline_press': {
      const hip = { x: 242, y: 174 };
      const shoulder = { x: 174, y: 132 };
      const head = { x: 149, y: 112 };
      const knee = { x: 292, y: 175 };
      const ankle = { x: 302, y: 218 };
      const handBottom = { x: 188, y: 116 };
      const handTop = { x: 180, y: 50 };
      const hand = lerpVec(handBottom, handTop, p);
      const elbow = solve2BoneIK(shoulder, hand, 44, 42, 1);

      const upperPec = buildMuscleOverlay(shoulder, hip, 0.02, 0.38, -1, 7, 9.5 + p * 2);
      const tricep = buildMuscleOverlay(shoulder, elbow, 0.16, 0.82, 1, 3, 5 + tension * 1.4);

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          {/* 30 deg Incline Bench */}
          <line x1="138" y1="126" x2="232" y2="184" stroke="#334155" strokeWidth="12" strokeLinecap="round" />
          <line x1="232" y1="184" x2="278" y2="184" stroke="#334155" strokeWidth="12" strokeLinecap="round" />
          <line x1="172" y1="150" x2="164" y2="228" stroke="#475569" strokeWidth="6" />
          <line x1="252" y1="186" x2="258" y2="228" stroke="#475569" strokeWidth="6" />

          {/* Vertical Trajectory */}
          <line x1={handBottom.x} y1={handBottom.y} x2={handTop.x} y2={handTop.y} stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.7" />

          {/* Lower Body */}
          <path d={buildSculptedLimbPath(knee, ankle, 8.5, 5, 0.38, 1.5, 4)} fill={skinBack} stroke={bodyEdge} strokeWidth="1" />
          <path d={buildSculptedLimbPath(hip, knee, 12.5, 8.5, 0.44, 4, 2.5)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />
          <SculptedShoe ankle={ankle} facing={1} />

          {/* Torso & Head */}
          <SculptedHeadSide pos={head} facing={1} angleDeg={-52} />
          <path d={buildSculptedTorsoSide(hip, shoulder, 1, 2)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />

          {/* Upper Pectoralis Active */}
          <ActiveMusclePatch bodyPath={upperPec.bodyPath} fibers={upperPec.fibers} role="primary" intensity={tension} filterId={glowId} />

          {/* Sculpted Arm */}
          <path d={buildSculptedLimbPath(shoulder, elbow, 8.5, 6.5, 0.45, 2.5, 3)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(elbow, hand, 6.5, 4.5, 0.32, 2, 1.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />
          <ActiveMusclePatch bodyPath={tricep.bodyPath} fibers={tricep.fibers} role="secondary" intensity={tension} filterId={glowId} />

          {/* Sculpted Hex Dumbbell */}
          <g transform={`translate(${hand.x.toFixed(1)}, ${hand.y.toFixed(1)})`}>
            <rect x="-15" y="-11" width="30" height="22" rx="4" fill="#111720" stroke={volt} strokeWidth="2.2" />
            <line x1="-11" y1="-5" x2="11" y2="-5" stroke="#334155" strokeWidth="1.2" />
            <line x1="-11" y1="5" x2="11" y2="5" stroke="#334155" strokeWidth="1.2" />
          </g>

          {showLabels && (
            <>
              <MuscleCallout anchor={{ x: 192, y: 130 }} labelPos={{ x: 256, y: 86 }} text="主发力 · 上胸肌束" role="primary" align="left" />
              <MuscleCallout anchor={lerpVec(shoulder, elbow, 0.55)} labelPos={{ x: 256, y: 112 }} text="协同 · 三头肌/前束" role="secondary" align="left" />
            </>
          )}
        </g>
      );
    }

    case 'chest_fly': {
      // Sculpted Front-Facing Athletic Standing Cable Fly (dramatically shows paired chest contraction!)
      const leftSh = { x: 180, y: 92 };
      const rightSh = { x: 240, y: 92 };
      const leftHand = lerpVec({ x: 100, y: 112 }, { x: 202, y: 134 }, p);
      const rightHand = lerpVec({ x: 320, y: 112 }, { x: 218, y: 134 }, p);
      // Natural foreshortened 3D hugging-arc elbow path (stays flared outside chest)
      const leftElbow = lerpVec({ x: 138, y: 112 }, { x: 162, y: 128 }, p);
      const rightElbow = lerpVec({ x: 282, y: 112 }, { x: 258, y: 128 }, p);

      const pecScale = 1 + p * 0.08;
      const pecOpacity = 0.4 + tension * 0.48;

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          {/* Dual Cable Towers */}
          <rect x="34" y="42" width="16" height="186" rx="3" fill={benchFill} stroke="#334155" strokeWidth="1.5" />
          <rect x="370" y="42" width="16" height="186" rx="3" fill={benchFill} stroke="#334155" strokeWidth="1.5" />
          <line x1="50" y1="92" x2={leftHand.x} y2={leftHand.y} stroke={equipmentStroke} strokeWidth="2" />
          <line x1="370" y1="92" x2={rightHand.x} y2={rightHand.y} stroke={equipmentStroke} strokeWidth="2" />

          {/* Sweeping Arc Trajectory */}
          <path d="M 102 110 Q 144 148 202 134" fill="none" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.65" />
          <path d="M 318 110 Q 276 148 218 134" fill="none" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.65" />

          {/* Sculpted Legs & Shorts */}
          <path d={buildSculptedLimbPath({ x: 194, y: 170 }, { x: 188, y: 222 }, 12, 7.5, 0.45, 3, 2)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />
          <path d={buildSculptedLimbPath({ x: 226, y: 170 }, { x: 232, y: 222 }, 12, 7.5, 0.45, 2, 3)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />

          {/* Sculpted Front Athletic Torso */}
          <SculptedHeadFront pos={{ x: 210, y: 60 }} />
          <path
            d="M 176 86 C 184 78 236 78 244 86 L 246 108 C 242 128 232 146 232 168 L 188 168 C 188 146 178 128 174 108 Z"
            fill={skinFill}
            stroke={bodyEdge}
            strokeWidth="1.2"
          />
          {/* Subtle Abs Outline */}
          <path d="M 200 132 L 200 160 M 220 132 L 220 160 M 210 128 L 210 162" stroke="#334155" strokeWidth="1" opacity="0.7" />

          {/* Primary Active Muscles: Sculpted Left & Right Pectoralis Major with Fan Striations */}
          <g transform={`translate(210, 108) scale(${pecScale}, 1) translate(-210, -108)`}>
            {/* Left Pec */}
            <path
              d="M 180 94 C 190 88 205 90 208 98 L 208 121 C 196 125 182 120 179 110 Z"
              fill={volt}
              opacity={pecOpacity}
              filter={`url(#${glowId})`}
            />
            <path
              d="M 180 94 C 190 88 205 90 208 98 L 208 121 C 196 125 182 120 179 110 Z"
              fill={volt}
              opacity={pecOpacity * 0.72}
              stroke="#ECFF99"
              strokeWidth="0.9"
            />
            {/* Right Pec */}
            <path
              d="M 240 94 C 230 88 215 90 212 98 L 212 121 C 224 125 238 120 241 110 Z"
              fill={volt}
              opacity={pecOpacity}
              filter={`url(#${glowId})`}
            />
            <path
              d="M 240 94 C 230 88 215 90 212 98 L 212 121 C 224 125 238 120 241 110 Z"
              fill={volt}
              opacity={pecOpacity * 0.72}
              stroke="#ECFF99"
              strokeWidth="0.9"
            />
            {/* Fan muscle fibers */}
            <path d="M 183 100 L 206 102 M 182 108 L 206 110 M 185 116 L 206 118" stroke="#ECFF99" strokeWidth="0.9" opacity={0.5 + tension * 0.45} />
            <path d="M 237 100 L 214 102 M 238 108 L 214 110 M 235 116 L 214 118" stroke="#ECFF99" strokeWidth="0.9" opacity={0.5 + tension * 0.45} />
          </g>

          {/* Secondary: Anterior Deltoids */}
          <ellipse cx="177" cy="94" rx="7" ry="10" fill="#F59E0B" opacity={0.28 + tension * 0.3} />
          <ellipse cx="243" cy="94" rx="7" ry="10" fill="#F59E0B" opacity={0.28 + tension * 0.3} />

          {/* Sculpted Arms */}
          <path d={buildSculptedLimbPath(leftSh, leftElbow, 8.5, 6.5, 0.45, 2.5, 2.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(leftElbow, leftHand, 6.5, 4.5, 0.35, 2, 1.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />
          <path d={buildSculptedLimbPath(rightSh, rightElbow, 8.5, 6.5, 0.45, 2.5, 2.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(rightElbow, rightHand, 6.5, 4.5, 0.35, 1.5, 2)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />

          {/* D-Handles */}
          <circle cx={leftHand.x} cy={leftHand.y} r="5.5" fill="#111720" stroke={volt} strokeWidth="2.2" />
          <circle cx={rightHand.x} cy={rightHand.y} r="5.5" fill="#111720" stroke={volt} strokeWidth="2.2" />

          {showLabels && (
            <>
              <MuscleCallout anchor={{ x: 226, y: 108 }} labelPos={{ x: 274, y: 66 }} text="主发力 · 胸大肌中缝" role="primary" align="left" />
              <MuscleCallout anchor={{ x: 174, y: 92 }} labelPos={{ x: 138, y: 66 }} text="协同 · 三角肌前束" role="secondary" align="right" />
            </>
          )}
        </g>
      );
    }

    case 'parallel_dips': {
      // Sculpted side-view athlete on parallel bars with ~28 deg forward lean (chest focus)
      const hand = { x: 196, y: 114 };
      const shoulder = lerpVec({ x: 216, y: 108 }, { x: 200, y: 54 }, p);
      const elbow = solve2BoneIK(shoulder, hand, 33, 33, 1);
      const hip = lerpVec({ x: 184, y: 164 }, { x: 170, y: 112 }, p);
      const knee = lerpVec({ x: 192, y: 202 }, { x: 178, y: 150 }, p);
      const ankle = lerpVec({ x: 160, y: 210 }, { x: 146, y: 158 }, p);
      const head = { x: shoulder.x + 14, y: shoulder.y - 18 };

      const lowerPec = buildMuscleOverlay(hip, shoulder, 0.56, 0.94, 1, 6, 9 + tension * 2.2);
      const tricepOverlay = buildMuscleOverlay(shoulder, elbow, 0.14, 0.86, 1, 3.5, 5.5 + tension * 1.6);

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          {/* Dip Station Stanchions & Parallel Bar */}
          <line x1="138" y1="114" x2="138" y2="228" stroke="#334155" strokeWidth="6" strokeLinecap="round" />
          <line x1="264" y1="114" x2="264" y2="228" stroke="#334155" strokeWidth="6" strokeLinecap="round" />
          <line x1="126" y1="114" x2="276" y2="114" stroke="#64748B" strokeWidth="6" strokeLinecap="round" />

          {/* Vertical Dip Depth Guide */}
          <line x1="208" y1="54" x2="208" y2="114" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.65" />

          {/* Suspended Sculpted Legs (knees bent & tucked) */}
          <path d={buildSculptedLimbPath(knee, ankle, 8, 5, 0.36, 1.5, 4.5)} fill={skinBack} stroke={bodyEdge} strokeWidth="1" />
          <path d={buildSculptedLimbPath(hip, knee, 13, 8.5, 0.45, 4, 3)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />
          <SculptedShoe ankle={ankle} facing={1} angleDeg={32} />

          {/* Forward-Leaning Torso & Head */}
          <path d={buildSculptedTorsoSide(hip, shoulder, 1, 2)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />
          <SculptedHeadSide pos={head} facing={1} angleDeg={24} />

          {/* Primary Active Muscle: Lower Pectoralis */}
          <ActiveMusclePatch bodyPath={lowerPec.bodyPath} fibers={lowerPec.fibers} role="primary" intensity={tension} filterId={glowId} />

          {/* Sculpted Supporting Arm */}
          <path d={buildSculptedLimbPath(shoulder, elbow, 8.5, 6.5, 0.45, 2.5, 3)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(elbow, hand, 6.5, 4.5, 0.34, 2, 1.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />
          <ActiveMusclePatch bodyPath={tricepOverlay.bodyPath} fibers={tricepOverlay.fibers} role="secondary" intensity={tension} filterId={glowId} />

          {/* Grip Handle Accent */}
          <circle cx={hand.x} cy={hand.y} r="5.5" fill="#111720" stroke={volt} strokeWidth="2.2" />

          {showLabels && (
            <>
              <MuscleCallout anchor={lerpVec(hip, shoulder, 0.78)} labelPos={{ x: 266, y: 74 }} text="主发力 · 下胸肌束" role="primary" align="left" />
              <MuscleCallout anchor={lerpVec(shoulder, elbow, 0.55)} labelPos={{ x: 118, y: 76 }} text="协同 · 肱三头肌/前束" role="secondary" align="right" />
            </>
          )}
        </g>
      );
    }

    case 'back_squat': {
      const ankle = { x: 208, y: 218 };
      const knee = lerpVec({ x: 248, y: 162 }, { x: 212, y: 162 }, p);
      const hip = lerpVec({ x: 166, y: 166 }, { x: 202, y: 112 }, p);
      const shoulder = lerpVec({ x: 214, y: 108 }, { x: 208, y: 56 }, p);
      const head = { x: shoulder.x + 12, y: shoulder.y - 16 };
      const bar = { x: shoulder.x - 5, y: shoulder.y - 2 };
      const elbow = { x: shoulder.x - 16, y: shoulder.y + 28 };

      const quadOverlay = buildMuscleOverlay(hip, knee, 0.1, 0.88, -1, 5, 9 + (1 - p) * 2.5);
      const gluteOverlay = buildMuscleOverlay(hip, knee, 0.0, 0.42, 1, 7, 10.5 + (1 - p) * 2.5);
      const erectorOverlay = buildMuscleOverlay(hip, shoulder, 0.12, 0.72, -1, 5, 6);

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          {/* Power rack frame hint */}
          <line x1="128" y1="28" x2="128" y2="228" stroke="#222B38" strokeWidth="5" />
          <line x1="294" y1="28" x2="294" y2="228" stroke="#222B38" strokeWidth="5" />
          {/* Mid-foot bar plumb line */}
          <line x1="206" y1="36" x2="206" y2="228" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.65" />
          {/* Parallel depth line */}
          <line x1="142" y1="164" x2="266" y2="164" stroke="#475569" strokeWidth="1" strokeDasharray="3 3" opacity="0.55" />

          {/* Sculpted Calf + Shoe */}
          <path d={buildSculptedLimbPath(knee, ankle, 8.5, 5, 0.34, 1.5, 5.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <SculptedShoe ankle={ankle} facing={1} />

          {/* Sculpted Thigh */}
          <path d={buildSculptedLimbPath(hip, knee, 14.5, 9, 0.45, 5, 4)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />

          {/* Primary Muscles: Quadriceps & Gluteus Maximus */}
          <ActiveMusclePatch bodyPath={quadOverlay.bodyPath} fibers={quadOverlay.fibers} role="primary" intensity={tension} filterId={glowId} />
          <ActiveMusclePatch bodyPath={gluteOverlay.bodyPath} fibers={gluteOverlay.fibers} role="primary" intensity={tension} filterId={glowId} />

          {/* Sculpted Torso & Head */}
          <path d={buildSculptedTorsoSide(hip, shoulder, 1, 1)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />
          <SculptedHeadSide pos={head} facing={1} angleDeg={lerp(14, 0, p)} />

          {/* Secondary Muscle: Erector Spinae / Core */}
          <ActiveMusclePatch bodyPath={erectorOverlay.bodyPath} fibers={erectorOverlay.fibers} role="secondary" intensity={tension} filterId={glowId} />

          {/* Arm holding bar */}
          <path d={buildSculptedLimbPath(shoulder, elbow, 7.5, 5.5, 0.45, 2, 2)} fill={skinBack} stroke={bodyEdge} strokeWidth="1" />
          <path d={buildSculptedLimbPath(elbow, bar, 5.5, 4, 0.4, 1.5, 1)} fill={skinBack} stroke={bodyEdge} strokeWidth="1" />

          {/* Olympic Barbell Plate */}
          <circle cx={bar.x} cy={bar.y} r="23" fill="#111720" stroke={volt} strokeWidth="2.4" />
          <circle cx={bar.x} cy={bar.y} r="15" fill="none" stroke="#334155" strokeWidth="1.5" />
          <circle cx={bar.x} cy={bar.y} r="5" fill="#CBD5E1" />

          {showLabels && (
            <>
              <MuscleCallout anchor={lerpVec(hip, knee, 0.55)} labelPos={{ x: 274, y: 146 }} text="主发力 · 股四头肌" role="primary" align="left" />
              <MuscleCallout anchor={{ x: hip.x - 10, y: hip.y + 4 }} labelPos={{ x: 118, y: 162 }} text="主发力 · 臀大肌" role="primary" align="right" />
              <MuscleCallout anchor={lerpVec(hip, shoulder, 0.45)} labelPos={{ x: 118, y: 98 }} text="稳定 · 核心与竖脊肌" role="secondary" align="right" />
            </>
          )}
        </g>
      );
    }

    case 'conventional_deadlift': {
      // Conventional barbell deadlift starting from the FLOOR (plate r=24 rests on y=228 -> bar.y=204)
      const ankle = { x: 210, y: 218 };
      const knee = lerpVec({ x: 230, y: 170 }, { x: 212, y: 166 }, p);
      const hip = lerpVec({ x: 160, y: 156 }, { x: 208, y: 118 }, p);
      const shoulder = lerpVec({ x: 222, y: 116 }, { x: 210, y: 58 }, p);
      const head = { x: shoulder.x + lerp(16, 4, p), y: shoulder.y - lerp(8, 17, p) };
      const bar = lerpVec({ x: 222, y: 204 }, { x: 218, y: 138 }, p);

      const erectorOverlay = buildMuscleOverlay(hip, shoulder, 0.08, 0.84, -1, 5.5, 8 + tension * 2.2);
      const gluteOverlay = buildMuscleOverlay(hip, knee, 0.0, 0.42, 1, 7, 10 + tension * 2);
      const hamOverlay = buildMuscleOverlay(hip, knee, 0.24, 0.86, 1, 5, 7.5 + tension * 1.5);
      const quadOverlay = buildMuscleOverlay(hip, knee, 0.14, 0.82, -1, 5, 6.5);

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          {/* Mid-foot Vertical Pull Path from Floor */}
          <line x1="220" y1="128" x2="220" y2="228" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.7" />

          {/* Lower Leg & Shoe */}
          <path d={buildSculptedLimbPath(knee, ankle, 8.5, 5, 0.34, 1.5, 5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <SculptedShoe ankle={ankle} facing={1} />

          {/* Sculpted Thigh */}
          <path d={buildSculptedLimbPath(hip, knee, 14.5, 9, 0.45, 5, 4)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />

          {/* Active Posterior Chain + Floor Drive Quads */}
          <ActiveMusclePatch bodyPath={gluteOverlay.bodyPath} fibers={gluteOverlay.fibers} role="primary" intensity={tension} filterId={glowId} />
          <ActiveMusclePatch bodyPath={hamOverlay.bodyPath} fibers={hamOverlay.fibers} role="primary" intensity={tension} filterId={glowId} />
          <ActiveMusclePatch bodyPath={quadOverlay.bodyPath} fibers={quadOverlay.fibers} role="secondary" intensity={tension} filterId={glowId} />

          {/* Sculpted Torso & Head */}
          <path d={buildSculptedTorsoSide(hip, shoulder, 1, 0.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />
          <SculptedHeadSide pos={head} facing={1} angleDeg={lerp(42, 0, p)} />
          <ActiveMusclePatch bodyPath={erectorOverlay.bodyPath} fibers={erectorOverlay.fibers} role="primary" intensity={tension} filterId={glowId} />

          {/* Straight Vertical Arm Pulling Slack */}
          <path d={buildSculptedLimbPath(shoulder, bar, 8, 5, 0.38, 2, 2)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />

          {/* Full 450mm Bumper Plate Resting on Floor at p=0 */}
          <circle cx={bar.x} cy={bar.y} r="24" fill="#111720" stroke={volt} strokeWidth="2.4" />
          <circle cx={bar.x} cy={bar.y} r="15" fill="none" stroke="#334155" strokeWidth="1.5" />
          <circle cx={bar.x} cy={bar.y} r="5" fill="#CBD5E1" />

          {showLabels && (
            <>
              <MuscleCallout anchor={lerpVec(hip, shoulder, 0.48)} labelPos={{ x: 112, y: 92 }} text="主发力 · 竖脊肌/臀大肌" role="primary" align="right" />
              <MuscleCallout anchor={lerpVec(hip, knee, 0.58)} labelPos={{ x: 112, y: 172 }} text="主发力 · 腘绳肌/蹬地" role="primary" align="right" />
            </>
          )}
        </g>
      );
    }

    case 'rdl_deadlift': {
      // Romanian Deadlift: pure hip-hinge, slight ~15 deg locked knee, plumb arms under shoulder, bar stops mid-shin
      const ankle = { x: 214, y: 218 };
      const knee = lerpVec({ x: 222, y: 168 }, { x: 216, y: 166 }, p);
      const hip = lerpVec({ x: 152, y: 140 }, { x: 208, y: 114 }, p);
      const shoulder = lerpVec({ x: 224, y: 106 }, { x: 210, y: 56 }, p);
      const head = { x: shoulder.x + lerp(16, 4, p), y: shoulder.y - lerp(7, 17, p) };
      const bar = { x: lerp(224, 218, p), y: lerp(182, 134, p) };

      const hamOverlay = buildMuscleOverlay(hip, knee, 0.14, 0.88, 1, 5, 9 + tension * 2);
      const gluteOverlay = buildMuscleOverlay(hip, knee, 0.0, 0.36, 1, 7, 10);
      const erectorOverlay = buildMuscleOverlay(hip, shoulder, 0.08, 0.82, -1, 5.5, 7 + tension * 1.8);

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          {/* Vertical Bar Path close to shins (stops mid-shin) */}
          <line x1="222" y1="126" x2="222" y2="196" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.65" />

          {/* Lower Leg & Shoe */}
          <path d={buildSculptedLimbPath(knee, ankle, 8.5, 5, 0.34, 1.5, 5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <SculptedShoe ankle={ankle} facing={1} />

          {/* Sculpted Thigh */}
          <path d={buildSculptedLimbPath(hip, knee, 14, 9, 0.45, 4.5, 4)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />

          {/* Primary Posterior Chain: Hamstrings + Glutes */}
          <ActiveMusclePatch bodyPath={hamOverlay.bodyPath} fibers={hamOverlay.fibers} role="primary" intensity={tension} filterId={glowId} />
          <ActiveMusclePatch bodyPath={gluteOverlay.bodyPath} fibers={gluteOverlay.fibers} role="primary" intensity={tension} filterId={glowId} />

          {/* Sculpted Torso & Head */}
          <path d={buildSculptedTorsoSide(hip, shoulder, 1, 0.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />
          <SculptedHeadSide pos={head} facing={1} angleDeg={lerp(48, 0, p)} />

          {/* Erector Spinae / Lats */}
          <ActiveMusclePatch bodyPath={erectorOverlay.bodyPath} fibers={erectorOverlay.fibers} role="secondary" intensity={tension} filterId={glowId} />

          {/* Straight Plumb Arm */}
          <path d={buildSculptedLimbPath(shoulder, bar, 8, 5, 0.38, 2, 2)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />

          {/* Barbell Plate */}
          <circle cx={bar.x} cy={bar.y} r="22" fill="#111720" stroke={volt} strokeWidth="2.4" />
          <circle cx={bar.x} cy={bar.y} r="14" fill="none" stroke="#334155" strokeWidth="1.5" />
          <circle cx={bar.x} cy={bar.y} r="4.5" fill="#CBD5E1" />

          {showLabels && (
            <>
              <MuscleCallout anchor={lerpVec(hip, knee, 0.55)} labelPos={{ x: 112, y: 172 }} text="主发力 · 腘绳肌/臀大肌" role="primary" align="right" />
              <MuscleCallout anchor={lerpVec(hip, shoulder, 0.5)} labelPos={{ x: 112, y: 98 }} text="协同 · 竖脊肌/背阔肌" role="secondary" align="right" />
            </>
          )}
        </g>
      );
    }

    case 'leg_press': {
      const hip = { x: 158, y: 186 };
      const shoulder = { x: 108, y: 144 };
      const head = { x: 92, y: 128 };
      const foot = lerpVec({ x: 222, y: 124 }, { x: 278, y: 72 }, p);
      const knee = solve2BoneIK(hip, foot, 64, 58, -1);

      const quad = buildMuscleOverlay(hip, knee, 0.1, 0.88, -1, 5.5, 9.5 + tension * 2);
      const glute = buildMuscleOverlay(hip, knee, 0.0, 0.38, 1, 6.5, 9);

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          {/* 45-deg rails */}
          <line x1="176" y1="214" x2="330" y2="60" stroke="#2C3747" strokeWidth="6" />
          <line x1="196" y1="214" x2="350" y2="60" stroke="#334155" strokeWidth="3" />
          {/* Seat */}
          <line x1="94" y1="150" x2="154" y2="196" stroke="#334155" strokeWidth="12" strokeLinecap="round" />
          <line x1="154" y1="196" x2="188" y2="196" stroke="#334155" strokeWidth="10" strokeLinecap="round" />

          {/* Trajectory */}
          <line x1="222" y1="124" x2="278" y2="72" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.7" />

          {/* Torso & Head */}
          <SculptedHeadSide pos={head} facing={1} angleDeg={-45} />
          <path d={buildSculptedTorsoSide(hip, shoulder, 1, 0)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />

          {/* Sculpted Leg */}
          <path d={buildSculptedLimbPath(hip, knee, 14.5, 9, 0.45, 5, 4)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />
          <path d={buildSculptedLimbPath(knee, foot, 8.5, 5.5, 0.35, 1.5, 5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <SculptedShoe ankle={foot} facing={1} angleDeg={-45} />

          {/* Active Muscles */}
          <ActiveMusclePatch bodyPath={quad.bodyPath} fibers={quad.fibers} role="primary" intensity={tension} filterId={glowId} />
          <ActiveMusclePatch bodyPath={glute.bodyPath} fibers={glute.fibers} role="secondary" intensity={tension} filterId={glowId} />

          {/* Sled Footplate & Plates */}
          <line x1={foot.x - 16} y1={foot.y - 16} x2={foot.x + 20} y2={foot.y + 20} stroke={volt} strokeWidth="6.5" strokeLinecap="round" />
          <circle cx={foot.x + 19} cy={foot.y - 12} r="17" fill="#111720" stroke="#94A3B8" strokeWidth="2" />

          {showLabels && (
            <>
              <MuscleCallout anchor={lerpVec(hip, knee, 0.52)} labelPos={{ x: 158, y: 72 }} text="主发力 · 股四头肌" role="primary" align="right" />
              <MuscleCallout anchor={{ x: hip.x + 6, y: hip.y + 6 }} labelPos={{ x: 268, y: 186 }} text="协同 · 臀大肌" role="secondary" align="left" />
            </>
          )}
        </g>
      );
    }

    case 'leg_extension': {
      const hip = { x: 158, y: 150 };
      const shoulder = { x: 146, y: 88 };
      const head = { x: 144, y: 62 };
      const knee = { x: 218, y: 150 };
      const angle = lerp(Math.PI / 2, 0.05, p);
      const shinLen = 60;
      const foot = {
        x: knee.x + Math.cos(angle) * shinLen,
        y: knee.y + Math.sin(angle) * shinLen,
      };
      const quad = buildMuscleOverlay(hip, knee, 0.08, 0.9, -1, 6, 9.5 + p * 3);

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          <line x1="132" y1="82" x2="144" y2="162" stroke="#334155" strokeWidth="12" strokeLinecap="round" />
          <line x1="144" y1="162" x2="218" y2="162" stroke="#334155" strokeWidth="11" strokeLinecap="round" />
          <line x1="162" y1="166" x2="162" y2="228" stroke="#475569" strokeWidth="6" />

          {/* Arc Path */}
          <path d={`M ${knee.x} ${knee.y + shinLen} A ${shinLen} ${shinLen} 0 0 0 ${knee.x + shinLen} ${knee.y}`} fill="none" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.65" />

          {/* Sculpted Body */}
          <SculptedHeadSide pos={head} facing={1} />
          <path d={buildSculptedTorsoSide(hip, shoulder, 1, 0)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />
          <path d={buildSculptedLimbPath(hip, knee, 14, 9, 0.48, 5.5, 3.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />
          <path d={buildSculptedLimbPath(knee, foot, 8.5, 5, 0.35, 1.5, 5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <SculptedShoe ankle={foot} facing={1} angleDeg={(angle - Math.PI / 2) * (180 / Math.PI)} />

          {/* Primary Quadriceps */}
          <ActiveMusclePatch bodyPath={quad.bodyPath} fibers={quad.fibers} role="primary" intensity={tension} filterId={glowId} />

          {/* Roller Pad hugging anterior lower shin cleanly across full arc */}
          {(() => {
            const padBase = lerpVec(knee, foot, 0.82);
            const nx = Math.sin(angle);
            const ny = -Math.cos(angle);
            const padCenter = { x: padBase.x + nx * 9, y: padBase.y + ny * 9 };
            return (
              <>
                <line x1={knee.x} y1={knee.y + 6} x2={padCenter.x} y2={padCenter.y} stroke={equipmentStroke} strokeWidth="3.5" />
                <circle cx={padCenter.x} cy={padCenter.y} r="8" fill="#111720" stroke={volt} strokeWidth="2.4" />
              </>
            );
          })()}

          {showLabels && (
            <MuscleCallout anchor={lerpVec(hip, knee, 0.52)} labelPos={{ x: 244, y: 84 }} text="主发力 · 股四头肌孤立" role="primary" align="left" />
          )}
        </g>
      );
    }

    case 'leg_curl': {
      const head = { x: 106, y: 138 };
      const shoulder = { x: 136, y: 148 };
      const hip = { x: 202, y: 152 };
      const knee = { x: 262, y: 156 };
      const angle = lerp(0.12, -Math.PI * 0.62, p);
      const shinLen = 60;
      const foot = {
        x: knee.x + Math.cos(angle) * shinLen,
        y: knee.y + Math.sin(angle) * shinLen,
      };
      const ham = buildMuscleOverlay(hip, knee, 0.1, 0.9, -1, 5.5, 9 + p * 3);
      const calf = buildMuscleOverlay(knee, foot, 0.1, 0.62, -1, 3.5, 5);

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          <line x1="122" y1="164" x2="256" y2="168" stroke="#334155" strokeWidth="12" strokeLinecap="round" />
          <line x1="150" y1="170" x2="150" y2="228" stroke="#475569" strokeWidth="6" />
          <line x1="240" y1="172" x2="240" y2="228" stroke="#475569" strokeWidth="6" />

          <path d={`M ${knee.x + 58} ${knee.y + 7} A ${shinLen} ${shinLen} 0 0 0 ${knee.x - 22} ${knee.y - 54}`} fill="none" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.65" />

          {/* Prone Athlete (head faces forward-down along bench pad) */}
          <SculptedHeadSide pos={head} facing={-1} angleDeg={-62} />
          <path d={buildSculptedTorsoSide(hip, shoulder, -1, 0)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />
          <path d={buildSculptedLimbPath(hip, knee, 14, 9, 0.45, 4, 5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />
          <path d={buildSculptedLimbPath(knee, foot, 8.5, 5, 0.34, 5, 1.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <SculptedShoe ankle={foot} facing={-1} angleDeg={(angle * 180) / Math.PI - 90} />

          <ActiveMusclePatch bodyPath={ham.bodyPath} fibers={ham.fibers} role="primary" intensity={tension} filterId={glowId} />
          <ActiveMusclePatch bodyPath={calf.bodyPath} fibers={calf.fibers} role="secondary" intensity={tension} filterId={glowId} />

          {/* Roller Pad behind Achilles tendon across full curl arc */}
          {(() => {
            const padBase = lerpVec(knee, foot, 0.8);
            const nx = Math.sin(angle);
            const ny = -Math.cos(angle);
            const padCenter = { x: padBase.x + nx * 9, y: padBase.y + ny * 9 };
            return (
              <>
                <line x1={knee.x} y1={knee.y + 6} x2={padCenter.x} y2={padCenter.y} stroke={equipmentStroke} strokeWidth="3" />
                <circle cx={padCenter.x} cy={padCenter.y} r="8" fill="#111720" stroke={volt} strokeWidth="2.4" />
              </>
            );
          })()}

          {showLabels && (
            <>
              <MuscleCallout anchor={lerpVec(hip, knee, 0.52)} labelPos={{ x: 186, y: 86 }} text="主发力 · 腘绳肌" role="primary" align="right" />
              <MuscleCallout anchor={lerpVec(knee, foot, 0.35)} labelPos={{ x: 306, y: 94 }} text="协同 · 腓肠肌" role="secondary" align="left" />
            </>
          )}
        </g>
      );
    }

    case 'barbell_row': {
      const ankle = { x: 196, y: 218 };
      const knee = { x: 210, y: 164 };
      const hip = { x: 166, y: 126 };
      const shoulder = { x: 230, y: 88 };
      const head = { x: 252, y: 74 };
      const handBottom = { x: 230, y: 172 };
      const handTop = { x: 196, y: 128 };
      const hand = lerpVec(handBottom, handTop, p);
      // Elbow drives UP and BACK behind torso during row pull
      const elbow = solve2BoneIK(shoulder, hand, 44, 42, 1);

      const latOverlay = buildMuscleOverlay(hip, shoulder, 0.25, 0.88, -1, 5, 10 + p * 2.5);
      const rearDelt = buildMuscleOverlay(shoulder, elbow, 0.0, 0.42, 1, 3, 5.5);
      const bicep = buildMuscleOverlay(shoulder, elbow, 0.22, 0.82, -1, 3, 4.5);

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          <line x1={handBottom.x} y1={handBottom.y} x2={handTop.x} y2={handTop.y} stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.7" />

          {/* Sculpted Stance */}
          <path d={buildSculptedLimbPath(knee, ankle, 8.5, 5, 0.34, 1.5, 5)} fill={skinBack} stroke={bodyEdge} strokeWidth="1" />
          <path d={buildSculptedLimbPath(hip, knee, 13.5, 9, 0.45, 4.5, 3.5)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />
          <SculptedShoe ankle={ankle} facing={1} />

          {/* Bent-Over Torso & Head */}
          <path d={buildSculptedTorsoSide(hip, shoulder, 1, 1)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />
          <SculptedHeadSide pos={head} facing={1} angleDeg={42} />

          {/* Primary Back Lats / Rhomboids */}
          <ActiveMusclePatch bodyPath={latOverlay.bodyPath} fibers={latOverlay.fibers} role="primary" intensity={tension} filterId={glowId} />

          {/* Sculpted Arm */}
          <path d={buildSculptedLimbPath(shoulder, elbow, 8.5, 6.5, 0.45, 2.5, 2.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(elbow, hand, 6.5, 4.5, 0.35, 2, 1.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />
          <ActiveMusclePatch bodyPath={rearDelt.bodyPath} fibers={rearDelt.fibers} role="secondary" intensity={tension} filterId={glowId} />
          <ActiveMusclePatch bodyPath={bicep.bodyPath} fibers={bicep.fibers} role="secondary" intensity={tension} filterId={glowId} />

          {/* Barbell */}
          <circle cx={hand.x} cy={hand.y} r="21" fill="#111720" stroke={volt} strokeWidth="2.4" />
          <circle cx={hand.x} cy={hand.y} r="13" fill="none" stroke="#334155" strokeWidth="1.4" />
          <circle cx={hand.x} cy={hand.y} r="4.5" fill="#CBD5E1" />

          {showLabels && (
            <>
              <MuscleCallout anchor={lerpVec(hip, shoulder, 0.6)} labelPos={{ x: 132, y: 66 }} text="主发力 · 背阔肌/菱形肌" role="primary" align="right" />
              <MuscleCallout anchor={lerpVec(shoulder, elbow, 0.4)} labelPos={{ x: 282, y: 112 }} text="协同 · 后束/二头肌" role="secondary" align="left" />
            </>
          )}
        </g>
      );
    }

    case 'lat_pulldown': {
      // Sculpted Rear-View V-Taper Athlete pulling wide bar down
      const leftSh = { x: 178, y: 116 };
      const rightSh = { x: 242, y: 116 };
      const barY = lerp(46, 114, p);
      const leftHand = { x: 140, y: barY };
      const rightHand = { x: 280, y: barY };
      const leftElbow = solve2BoneIK(leftSh, leftHand, 44, 42, -1);
      const rightElbow = solve2BoneIK(rightSh, rightHand, 44, 42, 1);

      const latOp = 0.4 + tension * 0.48;
      const trapOp = 0.22 + tension * 0.3;

      return (
        <g>
          {/* Overhead Beam & Cable */}
          <line x1="86" y1="20" x2="334" y2="20" stroke="#334155" strokeWidth="5" strokeLinecap="round" />
          <line x1="210" y1="20" x2="210" y2={barY} stroke={equipmentStroke} strokeWidth="2" />

          {/* Vertical Pull Guides */}
          <line x1="140" y1="46" x2="140" y2="114" stroke={volt} strokeWidth="1.6" strokeDasharray="4 4" opacity="0.55" />
          <line x1="280" y1="46" x2="280" y2="114" stroke={volt} strokeWidth="1.6" strokeDasharray="4 4" opacity="0.55" />

          {/* Bench Seat */}
          <rect x="172" y="190" width="76" height="12" rx="4" fill={benchFill} stroke="#334155" strokeWidth="1.5" />
          <line x1="210" y1="202" x2="210" y2="234" stroke="#475569" strokeWidth="6" />

          {/* Sculpted Rear Torso (V-Taper) & Head */}
          <SculptedHeadFront pos={{ x: 210, y: 84 }} isBack />
          <path
            d="M 174 110 C 186 102 234 102 246 110 C 248 130 236 156 230 188 L 190 188 C 184 156 172 130 174 110 Z"
            fill={skinFill}
            stroke={bodyEdge}
            strokeWidth="1.2"
          />
          {/* Spine center groove */}
          <line x1="210" y1="106" x2="210" y2="184" stroke="#0F172A" strokeWidth="1.4" opacity="0.7" />

          {/* Primary Active Muscles: Paired V-Taper Latissimus Dorsi Wings with Fiber Striations */}
          <g>
            {/* Left Lat */}
            <path
              d={`M 177 120 C 184 118 202 132 206 146 L 204 176 C 192 170 178 148 177 120 Z`}
              fill={volt}
              opacity={latOp}
              filter={`url(#${glowId})`}
            />
            <path
              d={`M 177 120 C 184 118 202 132 206 146 L 204 176 C 192 170 178 148 177 120 Z`}
              fill={volt}
              opacity={latOp * 0.72}
              stroke="#ECFF99"
              strokeWidth="0.9"
            />
            {/* Right Lat */}
            <path
              d={`M 243 120 C 236 118 218 132 214 146 L 216 176 C 228 170 242 148 243 120 Z`}
              fill={volt}
              opacity={latOp}
              filter={`url(#${glowId})`}
            />
            <path
              d={`M 243 120 C 236 118 218 132 214 146 L 216 176 C 228 170 242 148 243 120 Z`}
              fill={volt}
              opacity={latOp * 0.72}
              stroke="#ECFF99"
              strokeWidth="0.9"
            />
            {/* Diagonal Lat Fiber Lines */}
            <path d="M 181 128 L 203 148 M 183 140 L 202 160 M 188 154 L 201 170" stroke="#ECFF99" strokeWidth="0.85" opacity={0.5 + tension * 0.45} />
            <path d="M 239 128 L 217 148 M 237 140 L 218 160 M 232 154 L 219 170" stroke="#ECFF99" strokeWidth="0.85" opacity={0.5 + tension * 0.45} />
          </g>

          {/* Secondary: Rhomboids & Mid Traps */}
          <path d="M 194 108 L 210 102 L 226 108 L 210 134 Z" fill="#F59E0B" opacity={trapOp} stroke="#FCD34D" strokeWidth="0.8" />

          {/* Sculpted Arms */}
          <path d={buildSculptedLimbPath(leftSh, leftElbow, 8.5, 6.5, 0.45, 2.5, 2.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(leftElbow, leftHand, 6.5, 4.5, 0.35, 2, 1.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />
          <path d={buildSculptedLimbPath(rightSh, rightElbow, 8.5, 6.5, 0.45, 2.5, 2.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(rightElbow, rightHand, 6.5, 4.5, 0.35, 1.5, 2)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />

          {/* Lat Bar */}
          <path d={`M 122 ${barY + 8} L 146 ${barY} L 274 ${barY} L 298 ${barY + 8}`} fill="none" stroke={volt} strokeWidth="4.5" strokeLinecap="round" />

          {showLabels && (
            <>
              <MuscleCallout anchor={{ x: 234, y: 146 }} labelPos={{ x: 288, y: 162 }} text="主发力 · 背阔肌" role="primary" align="left" />
              <MuscleCallout anchor={{ x: 210, y: 118 }} labelPos={{ x: 118, y: 162 }} text="协同 · 菱形肌/二头" role="secondary" align="right" />
            </>
          )}
        </g>
      );
    }

    case 'pull_up': {
      // Rear-view athlete hanging from FIXED overhead bar; entire body rises cleanly until chin clears bar
      const barY = 34;
      const bodyRise = lerp(0, 68, p);
      const leftSh = { x: 178, y: 118 - bodyRise };
      const rightSh = { x: 242, y: 118 - bodyRise };
      const leftHand = { x: 152, y: barY };
      const rightHand = { x: 268, y: barY };
      const leftElbow = solve2BoneIK(leftSh, leftHand, 46, 44, -1);
      const rightElbow = solve2BoneIK(rightSh, rightHand, 46, 44, 1);

      const latOp = 0.42 + tension * 0.48;
      const trapOp = 0.22 + tension * 0.3;

      return (
        <g>
          {/* Fixed Power Rack Pull-Up Bar */}
          <line x1="88" y1="228" x2="88" y2="28" stroke="#26303D" strokeWidth="5" />
          <line x1="332" y1="228" x2="332" y2="28" stroke="#26303D" strokeWidth="5" />
          <line x1="82" y1={barY} x2="338" y2={barY} stroke={volt} strokeWidth="5" strokeLinecap="round" />

          {/* Vertical Body Rise Trajectory */}
          <line x1="210" y1="42" x2="210" y2="122" stroke={volt} strokeWidth="1.6" strokeDasharray="4 4" opacity="0.5" />

          {/* Suspended Hollow-Body Legs (move upward with bodyRise) */}
          <g transform={`translate(0, ${(-bodyRise).toFixed(1)})`}>
            <path d={buildSculptedLimbPath({ x: 196, y: 184 }, { x: 198, y: 234 }, 11, 7, 0.45, 2.5, 2)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />
            <path d={buildSculptedLimbPath({ x: 224, y: 184 }, { x: 222, y: 234 }, 11, 7, 0.45, 2, 2.5)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />

            {/* Sculpted Rear Torso (V-Taper) & Head */}
            <SculptedHeadFront pos={{ x: 210, y: 88 }} isBack />
            <path
              d="M 174 112 C 186 104 234 104 246 112 C 248 132 236 158 230 186 L 190 186 C 184 158 172 132 174 112 Z"
              fill={skinFill}
              stroke={bodyEdge}
              strokeWidth="1.2"
            />
            <line x1="210" y1="108" x2="210" y2="182" stroke="#0F172A" strokeWidth="1.4" opacity="0.7" />

            {/* Primary Active V-Taper Lats */}
            <path d="M 177 122 C 184 120 202 134 206 148 L 204 176 C 192 170 178 150 177 122 Z" fill={volt} opacity={latOp} filter={`url(#${glowId})`} />
            <path d="M 177 122 C 184 120 202 134 206 148 L 204 176 C 192 170 178 150 177 122 Z" fill={volt} opacity={latOp * 0.72} stroke="#ECFF99" strokeWidth="0.9" />
            <path d="M 243 122 C 236 120 218 134 214 148 L 216 176 C 228 170 242 150 243 122 Z" fill={volt} opacity={latOp} filter={`url(#${glowId})`} />
            <path d="M 243 122 C 236 120 218 134 214 148 L 216 176 C 228 170 242 150 243 122 Z" fill={volt} opacity={latOp * 0.72} stroke="#ECFF99" strokeWidth="0.9" />
            <path d="M 181 130 L 203 150 M 183 142 L 202 162 M 188 156 L 201 172" stroke="#ECFF99" strokeWidth="0.85" opacity={0.5 + tension * 0.45} />
            <path d="M 239 130 L 217 150 M 237 142 L 218 162 M 232 156 L 219 172" stroke="#ECFF99" strokeWidth="0.85" opacity={0.5 + tension * 0.45} />

            {/* Secondary: Rhomboids & Mid Traps */}
            <path d="M 194 110 L 210 104 L 226 110 L 210 136 Z" fill="#F59E0B" opacity={trapOp} stroke="#FCD34D" strokeWidth="0.8" />
          </g>

          {/* Sculpted Pulling Arms (anchored to fixed bar) */}
          <path d={buildSculptedLimbPath(leftSh, leftElbow, 8.5, 6.5, 0.45, 2.5, 2.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(leftElbow, leftHand, 6.5, 4.5, 0.35, 2, 1.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />
          <path d={buildSculptedLimbPath(rightSh, rightElbow, 8.5, 6.5, 0.45, 2.5, 2.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(rightElbow, rightHand, 6.5, 4.5, 0.35, 1.5, 2)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />

          {/* Overhand Grips on Bar */}
          <circle cx={leftHand.x} cy={leftHand.y} r="5" fill="#111720" stroke={volt} strokeWidth="2" />
          <circle cx={rightHand.x} cy={rightHand.y} r="5" fill="#111720" stroke={volt} strokeWidth="2" />

          {showLabels && (
            <>
              <MuscleCallout anchor={{ x: 234, y: 146 - bodyRise }} labelPos={{ x: 292, y: 120 }} text="主发力 · 背阔肌/大圆肌" role="primary" align="left" />
              <MuscleCallout anchor={lerpVec(leftSh, leftElbow, 0.5)} labelPos={{ x: 118, y: 120 }} text="协同 · 肱二头肌/核心" role="secondary" align="right" />
            </>
          )}
        </g>
      );
    }

    case 'cable_row': {
      const hip = { x: 242, y: 170 };
      const shoulder = { x: 248, y: 106 };
      const head = { x: 248, y: 78 };
      const knee = { x: 182, y: 168 };
      const ankle = { x: 132, y: 178 };
      const hand = lerpVec({ x: 164, y: 124 }, { x: 226, y: 136 }, p);
      // Elbow drives cleanly BACK behind torso when facing left
      const elbow = solve2BoneIK(shoulder, hand, 44, 42, -1);

      const midBack = buildMuscleOverlay(hip, shoulder, 0.25, 0.88, 1, 5.5, 9.5 + p * 2.5);
      const rearDelt = buildMuscleOverlay(shoulder, elbow, 0.0, 0.45, -1, 3, 5);

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          <rect x="66" y="54" width="18" height="174" rx="3" fill={benchFill} stroke="#334155" strokeWidth="1.5" />
          <line x1="84" y1="128" x2={hand.x} y2={hand.y} stroke={equipmentStroke} strokeWidth="2" />
          <rect x="208" y="182" width="76" height="11" rx="4" fill={benchFill} stroke="#334155" strokeWidth="1.5" />
          <line x1="120" y1="158" x2="120" y2="206" stroke="#475569" strokeWidth="6" strokeLinecap="round" />

          <line x1="164" y1="124" x2="226" y2="134" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.7" />

          {/* Legs */}
          <path d={buildSculptedLimbPath(knee, ankle, 8.5, 5, 0.35, 1.5, 4.5)} fill={skinBack} stroke={bodyEdge} strokeWidth="1" />
          <path d={buildSculptedLimbPath(hip, knee, 13, 8.5, 0.45, 4, 3)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />
          <SculptedShoe ankle={ankle} facing={-1} angleDeg={62} />

          {/* Upright Torso & Head (facing left) */}
          <SculptedHeadSide pos={head} facing={-1} />
          <path d={buildSculptedTorsoSide(hip, shoulder, -1, 1)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />

          {/* Primary Back */}
          <ActiveMusclePatch bodyPath={midBack.bodyPath} fibers={midBack.fibers} role="primary" intensity={tension} filterId={glowId} />

          {/* Sculpted Arm */}
          <path d={buildSculptedLimbPath(shoulder, elbow, 8.5, 6.5, 0.45, 2.5, 2.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(elbow, hand, 6.5, 4.5, 0.35, 2, 1.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />
          <ActiveMusclePatch bodyPath={rearDelt.bodyPath} fibers={rearDelt.fibers} role="secondary" intensity={tension} filterId={glowId} />

          <circle cx={hand.x} cy={hand.y} r="6" fill="#111720" stroke={volt} strokeWidth="2.4" />

          {showLabels && (
            <>
              <MuscleCallout anchor={{ x: 258, y: 130 }} labelPos={{ x: 294, y: 112 }} text="主发力 · 背阔/菱形肌" role="primary" align="left" />
              <MuscleCallout anchor={lerpVec(shoulder, elbow, 0.35)} labelPos={{ x: 294, y: 138 }} text="协同 · 后束/二头肌" role="secondary" align="left" />
            </>
          )}
        </g>
      );
    }

    case 'overhead_press': {
      const ankle = { x: 204, y: 218 };
      const knee = { x: 206, y: 170 };
      const hip = { x: 204, y: 126 };
      const shoulder = { x: 204, y: 76 };
      const head = { x: lerp(196, 208, p), y: 50 };
      const handBottom = { x: 222, y: 74 };
      const handTop = { x: 206, y: 20 };
      const hand = lerpVec(handBottom, handTop, p);
      const elbow = solve2BoneIK(shoulder, hand, 30, 30, 1);

      const deltCap = buildMuscleOverlay(shoulder, elbow, 0.0, 0.46, -1, 3.5, 7 + p * 2);
      const tricep = buildMuscleOverlay(shoulder, elbow, 0.25, 0.88, 1, 3, 5.5);

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          <line x1="215" y1="16" x2="215" y2="88" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.7" />

          {/* Legs */}
          <path d={buildSculptedLimbPath(knee, ankle, 8, 5, 0.34, 1.5, 4.5)} fill={skinBack} stroke={bodyEdge} strokeWidth="1" />
          <path d={buildSculptedLimbPath(hip, knee, 12.5, 8.5, 0.45, 4, 3)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />
          <SculptedShoe ankle={ankle} facing={1} />

          {/* Upright Torso & Head */}
          <SculptedHeadSide pos={head} facing={1} />
          <path d={buildSculptedTorsoSide(hip, shoulder, 1, 1)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />

          {/* Sculpted Arm */}
          <path d={buildSculptedLimbPath(shoulder, elbow, 8, 6, 0.45, 2.5, 2.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(elbow, hand, 6, 4.2, 0.35, 1.8, 1.2)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />

          {/* Active Deltoid + Tricep */}
          <ActiveMusclePatch bodyPath={deltCap.bodyPath} fibers={deltCap.fibers} role="primary" intensity={tension} filterId={glowId} />
          <ActiveMusclePatch bodyPath={tricep.bodyPath} fibers={tricep.fibers} role="secondary" intensity={tension} filterId={glowId} />

          {/* Barbell Plate */}
          <circle cx={hand.x} cy={hand.y} r="16" fill="#111720" stroke={volt} strokeWidth="2.4" />
          <circle cx={hand.x} cy={hand.y} r="4" fill="#CBD5E1" />

          {showLabels && (
            <>
              <MuscleCallout anchor={{ x: shoulder.x, y: shoulder.y - 2 }} labelPos={{ x: 266, y: 66 }} text="主发力 · 三角肌前中束" role="primary" align="left" />
              <MuscleCallout anchor={lerpVec(shoulder, elbow, 0.6)} labelPos={{ x: 266, y: 92 }} text="协同 · 肱三头肌/核心" role="secondary" align="left" />
            </>
          )}
        </g>
      );
    }

    case 'seated_db_press': {
      // Front-view athlete seated on 80-deg upright bench pressing paired dumbbells smoothly overhead
      const leftSh = { x: 180, y: 112 };
      const rightSh = { x: 240, y: 112 };
      const leftHand = lerpVec({ x: 146, y: 86 }, { x: 182, y: 26 }, p);
      const rightHand = lerpVec({ x: 274, y: 86 }, { x: 238, y: 26 }, p);
      const leftElbow = solve2BoneIK(leftSh, leftHand, 38, 36, -1);
      const rightElbow = solve2BoneIK(rightSh, rightHand, 38, 36, 1);

      const leftDelt = buildMuscleOverlay(leftSh, leftElbow, 0.0, 0.48, 1, 3.5, 7.5 + p * 2);
      const rightDelt = buildMuscleOverlay(rightSh, rightElbow, 0.0, 0.48, -1, 3.5, 7.5 + p * 2);

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          {/* Seated Upright Bench Backrest & Cushion */}
          <rect x="188" y="92" width="44" height="94" rx="8" fill={benchFill} stroke="#334155" strokeWidth="1.5" />
          <rect x="166" y="184" width="88" height="12" rx="4" fill={benchFill} stroke="#334155" strokeWidth="1.5" />
          <line x1="184" y1="196" x2="180" y2="228" stroke="#475569" strokeWidth="5" />
          <line x1="236" y1="196" x2="240" y2="228" stroke="#475569" strokeWidth="5" />

          {/* Converging Press Trajectories */}
          <path d="M 146 86 Q 158 50 182 26" fill="none" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.65" />
          <path d="M 274 86 Q 262 50 238 26" fill="none" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.65" />

          {/* Seated Legs */}
          <path d={buildSculptedLimbPath({ x: 186, y: 182 }, { x: 164, y: 224 }, 12, 7, 0.45, 3, 2)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />
          <path d={buildSculptedLimbPath({ x: 234, y: 182 }, { x: 256, y: 224 }, 12, 7, 0.45, 2, 3)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />

          {/* Front Athletic Torso & Head */}
          <SculptedHeadFront pos={{ x: 210, y: 80 }} />
          <path
            d="M 176 106 C 186 98 234 98 244 106 L 244 128 C 238 148 230 166 230 184 L 190 184 C 190 166 182 148 176 128 Z"
            fill={skinFill}
            stroke={bodyEdge}
            strokeWidth="1.2"
          />

          {/* Sculpted Arms */}
          <path d={buildSculptedLimbPath(leftSh, leftElbow, 8.5, 6.5, 0.45, 2.5, 2.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(leftElbow, leftHand, 6.5, 4.5, 0.35, 2, 1.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />
          <path d={buildSculptedLimbPath(rightSh, rightElbow, 8.5, 6.5, 0.45, 2.5, 2.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(rightElbow, rightHand, 6.5, 4.5, 0.35, 1.5, 2)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />

          {/* Active Primary Deltoids */}
          <ActiveMusclePatch bodyPath={leftDelt.bodyPath} fibers={leftDelt.fibers} role="primary" intensity={tension} filterId={glowId} />
          <ActiveMusclePatch bodyPath={rightDelt.bodyPath} fibers={rightDelt.fibers} role="primary" intensity={tension} filterId={glowId} />

          {/* Paired Hex Dumbbells */}
          <g transform={`translate(${leftHand.x.toFixed(1)}, ${leftHand.y.toFixed(1)})`}>
            <rect x="-15" y="-7" width="30" height="14" rx="3" fill="#111720" stroke={volt} strokeWidth="2.2" />
          </g>
          <g transform={`translate(${rightHand.x.toFixed(1)}, ${rightHand.y.toFixed(1)})`}>
            <rect x="-15" y="-7" width="30" height="14" rx="3" fill="#111720" stroke={volt} strokeWidth="2.2" />
          </g>

          {showLabels && (
            <>
              <MuscleCallout anchor={{ x: rightSh.x + 4, y: rightSh.y - 2 }} labelPos={{ x: 288, y: 120 }} text="主发力 · 三角肌前中束" role="primary" align="left" />
              <MuscleCallout anchor={lerpVec(leftSh, leftElbow, 0.6)} labelPos={{ x: 118, y: 144 }} text="协同 · 肱三头肌" role="secondary" align="right" />
            </>
          )}
        </g>
      );
    }

    case 'lateral_raise': {
      const leftSh = { x: 180, y: 98 };
      const rightSh = { x: 240, y: 98 };
      const angleL = lerp(Math.PI * 0.56, Math.PI * 0.98, p);
      const angleR = lerp(Math.PI * 0.44, Math.PI * 0.02, p);
      const armLen = 68;
      const leftHand = { x: leftSh.x + Math.cos(angleL) * armLen, y: leftSh.y + Math.sin(angleL) * armLen };
      const rightHand = { x: rightSh.x + Math.cos(angleR) * armLen, y: rightSh.y + Math.sin(angleR) * armLen };
      const leftElbow = solve2BoneIK(leftSh, leftHand, 36, 35, 1);
      const rightElbow = solve2BoneIK(rightSh, rightHand, 36, 35, -1);

      const leftDelt = buildMuscleOverlay(leftSh, leftElbow, 0.0, 0.46, 1, 3, 7 + p * 2.5);
      const rightDelt = buildMuscleOverlay(rightSh, rightElbow, 0.0, 0.46, -1, 3, 7 + p * 2.5);

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          <path d="M 168 166 A 68 68 0 0 1 112 100" fill="none" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.6" />
          <path d="M 252 166 A 68 68 0 0 0 308 100" fill="none" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.6" />

          {/* Sculpted Legs */}
          <path d={buildSculptedLimbPath({ x: 196, y: 168 }, { x: 192, y: 222 }, 11.5, 6.5, 0.42, 3, 2)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />
          <path d={buildSculptedLimbPath({ x: 224, y: 168 }, { x: 228, y: 222 }, 11.5, 6.5, 0.42, 2, 3)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />

          {/* Front Athletic Torso & Head */}
          <SculptedHeadFront pos={{ x: 210, y: 66 }} />
          <path
            d="M 176 92 C 186 84 234 84 244 92 L 244 114 C 238 134 230 150 230 168 L 190 168 C 190 150 182 134 176 114 Z"
            fill={skinFill}
            stroke={bodyEdge}
            strokeWidth="1.2"
          />

          {/* Secondary Upper Traps */}
          <path d="M 196 86 L 210 80 L 224 86 L 236 94 L 184 94 Z" fill="#F59E0B" opacity={0.22 + tension * 0.25} />

          {/* Sculpted Arms */}
          <path d={buildSculptedLimbPath(leftSh, leftElbow, 8.5, 6.5, 0.45, 2.5, 2.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(leftElbow, leftHand, 6.5, 4.5, 0.35, 2, 1.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />
          <path d={buildSculptedLimbPath(rightSh, rightElbow, 8.5, 6.5, 0.45, 2.5, 2.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(rightElbow, rightHand, 6.5, 4.5, 0.35, 1.5, 2)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />

          {/* Primary Active Lateral Deltoids */}
          <ActiveMusclePatch bodyPath={leftDelt.bodyPath} fibers={leftDelt.fibers} role="primary" intensity={tension} filterId={glowId} />
          <ActiveMusclePatch bodyPath={rightDelt.bodyPath} fibers={rightDelt.fibers} role="primary" intensity={tension} filterId={glowId} />

          {/* Dumbbells */}
          <rect x={leftHand.x - 9} y={leftHand.y - 8} width="18" height="16" rx="3" fill="#111720" stroke={volt} strokeWidth="2.2" />
          <rect x={rightHand.x - 9} y={rightHand.y - 8} width="18" height="16" rx="3" fill="#111720" stroke={volt} strokeWidth="2.2" />

          {showLabels && (
            <>
              <MuscleCallout anchor={{ x: rightSh.x + 6, y: rightSh.y - 2 }} labelPos={{ x: 276, y: 66 }} text="主发力 · 三角肌中束" role="primary" align="left" />
              <MuscleCallout anchor={{ x: 204, y: 86 }} labelPos={{ x: 146, y: 66 }} text="稳定 · 上斜方肌" role="secondary" align="right" />
            </>
          )}
        </g>
      );
    }

    case 'face_pull': {
      // Standing staggered stance facing LEFT high-pulley tower, pulling rope to forehead with external rotation
      const ankle = { x: 232, y: 218 };
      const knee = { x: 234, y: 172 };
      const hip = { x: 236, y: 132 };
      const shoulder = { x: 240, y: 80 };
      const head = { x: 236, y: 54 };
      const elbow = lerpVec({ x: 200, y: 78 }, { x: 268, y: 82 }, p);
      const hand = lerpVec({ x: 156, y: 74 }, { x: 234, y: 54 }, p);

      const rearDelt = buildMuscleOverlay(shoulder, elbow, 0.0, 0.56, -1, 4, 7.5 + p * 2.5);
      const midTrap = buildMuscleOverlay(hip, shoulder, 0.52, 0.94, 1, 5, 8 + p * 2);

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          {/* Cable Tower & Eye-Level Pulley */}
          <rect x="64" y="28" width="16" height="200" rx="3" fill={benchFill} stroke="#334155" strokeWidth="1.5" />
          <circle cx="80" cy="64" r="5" fill="#1E293B" stroke="#64748B" strokeWidth="1.5" />
          <line x1="80" y1="64" x2={hand.x} y2={hand.y} stroke={equipmentStroke} strokeWidth="2" />

          {/* Pull-to-Forehead External Rotation Path */}
          <path d="M 156 74 Q 198 62 234 54" fill="none" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.7" />

          {/* Staggered Legs */}
          <path d={buildSculptedLimbPath(knee, ankle, 8, 5, 0.34, 4.5, 1.5)} fill={skinBack} stroke={bodyEdge} strokeWidth="1" />
          <path d={buildSculptedLimbPath(hip, knee, 12.5, 8.5, 0.45, 3, 4)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />
          <SculptedShoe ankle={ankle} facing={-1} />

          {/* Upright Torso & Head */}
          <SculptedHeadSide pos={head} facing={-1} />
          <path d={buildSculptedTorsoSide(hip, shoulder, -1, 1)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />

          {/* Secondary Mid Traps / Rhomboids */}
          <ActiveMusclePatch bodyPath={midTrap.bodyPath} fibers={midTrap.fibers} role="secondary" intensity={tension} filterId={glowId} />

          {/* Sculpted Arm with External Rotation */}
          <path d={buildSculptedLimbPath(shoulder, elbow, 8.5, 6.5, 0.45, 2.5, 2.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(elbow, hand, 6.5, 4.5, 0.35, 1.5, 2)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />

          {/* Primary Active Rear Deltoid */}
          <ActiveMusclePatch bodyPath={rearDelt.bodyPath} fibers={rearDelt.fibers} role="primary" intensity={tension} filterId={glowId} />

          {/* Rope Knot */}
          <circle cx={hand.x} cy={hand.y} r="5.5" fill="#111720" stroke={volt} strokeWidth="2.2" />

          {showLabels && (
            <>
              <MuscleCallout anchor={{ x: shoulder.x + 8, y: shoulder.y - 2 }} labelPos={{ x: 294, y: 66 }} text="主发力 · 三角肌后束" role="primary" align="left" />
              <MuscleCallout anchor={lerpVec(hip, shoulder, 0.72)} labelPos={{ x: 294, y: 96 }} text="协同 · 中下斜方肌" role="secondary" align="left" />
            </>
          )}
        </g>
      );
    }

    case 'bicep_curl': {
      const ankle = { x: 200, y: 218 };
      const knee = { x: 202, y: 172 };
      const hip = { x: 200, y: 132 };
      const shoulder = { x: 200, y: 76 };
      const head = { x: 202, y: 50 };
      const elbow = { x: 204, y: 122 };
      const angle = lerp(Math.PI * 0.45, -Math.PI * 0.42, p);
      const forearmLen = 44;
      const hand = {
        x: elbow.x + Math.cos(angle) * forearmLen,
        y: elbow.y + Math.sin(angle) * forearmLen,
      };

      // Bicep belly visibly peaks on ANTERIOR (right/front, side=-1) of upper arm!
      const bicepOverlay = buildMuscleOverlay(shoulder, elbow, 0.14, 0.86, -1, 3.5, 6.5 + p * 4);
      const forearmOverlay = buildMuscleOverlay(elbow, hand, 0.08, 0.68, -1, 2.5, 4.5);

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          <path d={`M ${elbow.x + 8} ${elbow.y + 44} A ${forearmLen} ${forearmLen} 0 0 0 ${elbow.x + 12} ${elbow.y - 42}`} fill="none" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.7" />

          {/* Lower Body */}
          <path d={buildSculptedLimbPath(knee, ankle, 8, 5, 0.34, 1.5, 4.5)} fill={skinBack} stroke={bodyEdge} strokeWidth="1" />
          <path d={buildSculptedLimbPath(hip, knee, 12.5, 8.5, 0.45, 4, 3)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />
          <SculptedShoe ankle={ankle} facing={1} />

          {/* Torso & Head */}
          <SculptedHeadSide pos={head} facing={1} />
          <path d={buildSculptedTorsoSide(hip, shoulder, 1, 1)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />

          {/* Sculpted Upper Arm (with dynamic anterior bicep peak bulge on right side!) & Forearm */}
          <path d={buildSculptedLimbPath(shoulder, elbow, 9, 6.8, 0.48, 2.5, 3.5 + p * 2.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(elbow, hand, 6.8, 4.5, 0.32, 2.5, 1.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />

          {/* Active Bicep & Forearm */}
          <ActiveMusclePatch bodyPath={bicepOverlay.bodyPath} fibers={bicepOverlay.fibers} role="primary" intensity={tension} filterId={glowId} />
          <ActiveMusclePatch bodyPath={forearmOverlay.bodyPath} fibers={forearmOverlay.fibers} role="secondary" intensity={tension} filterId={glowId} />

          {/* EZ-Bar / Dumbbell */}
          <circle cx={hand.x} cy={hand.y} r="13" fill="#111720" stroke={volt} strokeWidth="2.4" />
          <circle cx={hand.x} cy={hand.y} r="4" fill="#CBD5E1" />

          {showLabels && (
            <>
              <MuscleCallout anchor={{ x: 211, y: 100 }} labelPos={{ x: 274, y: 80 }} text="主发力 · 肱二头肌" role="primary" align="left" />
              <MuscleCallout anchor={lerpVec(elbow, hand, 0.45)} labelPos={{ x: 274, y: 110 }} text="协同 · 肱桡肌/前臂" role="secondary" align="left" />
            </>
          )}
        </g>
      );
    }

    case 'incline_curl': {
      // 50-deg incline bench with upper arm hanging VERTICALLY behind torso plane for maximal long-head stretch
      const hip = { x: 226, y: 174 };
      const shoulder = { x: 178, y: 112 };
      const head = { x: 162, y: 84 };
      const knee = { x: 276, y: 176 };
      const ankle = { x: 286, y: 218 };
      const elbow = { x: 176, y: 158 };
      const angle = lerp(Math.PI * 0.48, -Math.PI * 0.36, p);
      const forearmLen = 42;
      const hand = {
        x: elbow.x + Math.cos(angle) * forearmLen,
        y: elbow.y + Math.sin(angle) * forearmLen,
      };

      const bicepLongHead = buildMuscleOverlay(shoulder, elbow, 0.12, 0.88, -1, 3.5, 7 + p * 3.8);
      const forearm = buildMuscleOverlay(elbow, hand, 0.1, 0.68, -1, 2.5, 4);

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          {/* 50-deg Incline Bench */}
          <line x1="156" y1="98" x2="220" y2="184" stroke="#334155" strokeWidth="12" strokeLinecap="round" />
          <line x1="220" y1="184" x2="264" y2="184" stroke="#334155" strokeWidth="11" strokeLinecap="round" />
          <line x1="180" y1="132" x2="164" y2="228" stroke="#475569" strokeWidth="6" />
          <line x1="246" y1="186" x2="254" y2="228" stroke="#475569" strokeWidth="6" />

          {/* Vertical Plumb Upper-Arm Reference & Curl Arc */}
          <path d={`M ${elbow.x + 4} ${elbow.y + forearmLen} A ${forearmLen} ${forearmLen} 0 0 0 ${elbow.x + 18} ${elbow.y - 38}`} fill="none" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.7" />

          {/* Lower Body */}
          <path d={buildSculptedLimbPath(knee, ankle, 8.5, 5, 0.36, 1.5, 4.5)} fill={skinBack} stroke={bodyEdge} strokeWidth="1" />
          <path d={buildSculptedLimbPath(hip, knee, 13, 8.5, 0.45, 4, 3)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />
          <SculptedShoe ankle={ankle} facing={1} />

          {/* Reclined Torso & Head */}
          <SculptedHeadSide pos={head} facing={1} angleDeg={-38} />
          <path d={buildSculptedTorsoSide(hip, shoulder, 1, 1)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />

          {/* Vertical Hanging Upper Arm & Curling Forearm */}
          <path d={buildSculptedLimbPath(shoulder, elbow, 8.5, 6.5, 0.48, 2.5, 3.5 + p * 2.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(elbow, hand, 6.5, 4.5, 0.34, 2.2, 1.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />

          <ActiveMusclePatch bodyPath={bicepLongHead.bodyPath} fibers={bicepLongHead.fibers} role="primary" intensity={tension} filterId={glowId} />
          <ActiveMusclePatch bodyPath={forearm.bodyPath} fibers={forearm.fibers} role="secondary" intensity={tension} filterId={glowId} />

          {/* Hex Dumbbell */}
          <circle cx={hand.x} cy={hand.y} r="10.5" fill="#111720" stroke={volt} strokeWidth="2.3" />
          <circle cx={hand.x} cy={hand.y} r="3.5" fill="#CBD5E1" />

          {showLabels && (
            <>
              <MuscleCallout anchor={{ x: 184, y: 136 }} labelPos={{ x: 256, y: 82 }} text="主发力 · 肱二头肌长头" role="primary" align="left" />
              <MuscleCallout anchor={lerpVec(elbow, hand, 0.45)} labelPos={{ x: 256, y: 110 }} text="协同 · 肱肌/前臂" role="secondary" align="left" />
            </>
          )}
        </g>
      );
    }

    case 'tricep_pushdown': {
      const ankle = { x: 236, y: 218 };
      const knee = { x: 238, y: 172 };
      const hip = { x: 238, y: 132 };
      const shoulder = { x: 226, y: 76 };
      const head = { x: 222, y: 50 };
      const elbow = { x: 218, y: 120 };
      const angle = lerp(-Math.PI * 0.72, Math.PI * 0.56, p);
      const forearmLen = 44;
      const hand = {
        x: elbow.x + Math.cos(angle) * forearmLen,
        y: elbow.y + Math.sin(angle) * forearmLen,
      };

      const tricepOverlay = buildMuscleOverlay(shoulder, elbow, 0.14, 0.88, -1, 3.5, 6.5 + p * 3.5);

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          <rect x="130" y="26" width="16" height="202" rx="3" fill={benchFill} stroke="#334155" strokeWidth="1.5" />
          <line x1="146" y1="34" x2={hand.x} y2={hand.y} stroke={equipmentStroke} strokeWidth="2" />

          <path d={`M ${elbow.x - 28} ${elbow.y - 34} A ${forearmLen} ${forearmLen} 0 0 0 ${elbow.x - 8} ${elbow.y + 44}`} fill="none" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.7" />

          {/* Legs */}
          <path d={buildSculptedLimbPath(knee, ankle, 8, 5, 0.34, 4.5, 1.5)} fill={skinBack} stroke={bodyEdge} strokeWidth="1" />
          <path d={buildSculptedLimbPath(hip, knee, 12.5, 8.5, 0.45, 3, 4)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />
          <SculptedShoe ankle={ankle} facing={-1} />

          {/* Torso & Head */}
          <SculptedHeadSide pos={head} facing={-1} angleDeg={-8} />
          <path d={buildSculptedTorsoSide(hip, shoulder, -1, 1)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />

          {/* Sculpted Arm */}
          <path d={buildSculptedLimbPath(shoulder, elbow, 9, 6.8, 0.46, 2.5, 3.5 + p * 2)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(elbow, hand, 6.5, 4.5, 0.34, 1.5, 2.2)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />

          {/* Primary Active Triceps */}
          <ActiveMusclePatch bodyPath={tricepOverlay.bodyPath} fibers={tricepOverlay.fibers} role="primary" intensity={tension} filterId={glowId} />

          <circle cx={hand.x} cy={hand.y} r="6" fill="#111720" stroke={volt} strokeWidth="2.4" />

          {showLabels && (
            <MuscleCallout anchor={{ x: 230, y: 98 }} labelPos={{ x: 274, y: 86 }} text="主发力 · 肱三头肌" role="primary" align="left" />
          )}
        </g>
      );
    }

    case 'overhead_tricep': {
      // Staggered stance facing AWAY from left low-mid cable tower, extending rope forward-overhead
      const ankleFront = { x: 244, y: 218 };
      const kneeFront = { x: 238, y: 174 };
      const hip = { x: 204, y: 136 };
      const shoulder = { x: 228, y: 84 };
      const head = { x: 242, y: 64 };
      const elbow = { x: 244, y: 44 };
      const forearmLen = 42;
      const angle = lerp(Math.PI * 0.94, -Math.PI * 0.16, p);
      const hand = {
        x: elbow.x + Math.cos(angle) * forearmLen,
        y: elbow.y + Math.sin(angle) * forearmLen,
      };

      // Posterior/inferior side of overhead arm = Tricep Long Head
      const tricepLong = buildMuscleOverlay(shoulder, elbow, 0.1, 0.9, 1, 3.5, 7 + p * 3);

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          {/* Cable Tower behind athlete */}
          <rect x="64" y="28" width="16" height="200" rx="3" fill={benchFill} stroke="#334155" strokeWidth="1.5" />
          <circle cx="80" cy="148" r="5" fill="#1E293B" stroke="#64748B" strokeWidth="1.5" />
          <line x1="80" y1="148" x2={hand.x} y2={hand.y} stroke={equipmentStroke} strokeWidth="2" />

          {/* Overhead Extension Arc */}
          <path d={`M ${elbow.x - 40} ${elbow.y + 8} A ${forearmLen} ${forearmLen} 0 0 1 ${elbow.x + 38} ${elbow.y - 18}`} fill="none" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.7" />

          {/* Rear & Front Split Stance */}
          <path d={buildSculptedLimbPath(hip, { x: 172, y: 218 }, 11, 5.5, 0.48, 3, 2)} fill={skinBack} stroke={bodyEdge} strokeWidth="1" opacity="0.75" />
          <path d={buildSculptedLimbPath(kneeFront, ankleFront, 8.5, 5, 0.34, 1.5, 4.5)} fill={skinBack} stroke={bodyEdge} strokeWidth="1" />
          <path d={buildSculptedLimbPath(hip, kneeFront, 13, 8.5, 0.45, 4, 3)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />
          <SculptedShoe ankle={ankleFront} facing={1} />

          {/* Forward-Leaning Torso & Head */}
          <path d={buildSculptedTorsoSide(hip, shoulder, 1, 1)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />
          <SculptedHeadSide pos={head} facing={1} angleDeg={22} />

          {/* Overhead Locked Upper Arm & Extending Forearm */}
          <path d={buildSculptedLimbPath(shoulder, elbow, 8.5, 6.5, 0.46, 2, 3.5 + p * 2)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(elbow, hand, 6.5, 4.5, 0.34, 1.5, 2)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />

          {/* Primary Tricep Long Head */}
          <ActiveMusclePatch bodyPath={tricepLong.bodyPath} fibers={tricepLong.fibers} role="primary" intensity={tension} filterId={glowId} />

          <circle cx={hand.x} cy={hand.y} r="5.5" fill="#111720" stroke={volt} strokeWidth="2.2" />

          {showLabels && (
            <MuscleCallout anchor={lerpVec(shoulder, elbow, 0.55)} labelPos={{ x: 288, y: 78 }} text="主发力 · 肱三头肌长头" role="primary" align="left" />
          )}
        </g>
      );
    }

    case 'core_crunch': {
      const knee = { x: 242, y: 214 };
      const foot = { x: 298, y: 216 };
      const hip = { x: 248, y: 150 };
      const shoulder = lerpVec({ x: 212, y: 96 }, { x: 182, y: 146 }, p);
      const head = lerpVec({ x: 198, y: 76 }, { x: 168, y: 162 }, p);
      const hand = lerpVec({ x: 192, y: 88 }, { x: 174, y: 150 }, p);

      const absOverlay = buildMuscleOverlay(hip, shoulder, 0.12, 0.84, -1, 5.5, 9 + p * 2.5);
      const obliqueOverlay = buildMuscleOverlay(hip, shoulder, 0.18, 0.72, 1, 2, 5.5);

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          <rect x="112" y="26" width="16" height="202" rx="3" fill={benchFill} stroke="#334155" strokeWidth="1.5" />
          <line x1="128" y1="38" x2={hand.x} y2={hand.y} stroke={equipmentStroke} strokeWidth="2" />

          <path d="M 212 96 Q 186 116 182 146" fill="none" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.7" />

          {/* Kneeling Lower Body */}
          <path d={buildSculptedLimbPath(knee, foot, 8, 5, 0.34, 4, 1.5)} fill={skinBack} stroke={bodyEdge} strokeWidth="1" />
          <path d={buildSculptedLimbPath(hip, knee, 13.5, 9, 0.45, 3.5, 4)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />

          {/* Flexing Torso & Head */}
          <path d={buildSculptedTorsoSide(hip, shoulder, -1, -2 * p)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />
          <SculptedHeadSide pos={head} facing={-1} angleDeg={lerp(-25, -85, p)} />

          {/* Primary Active Rectus Abdominis & Obliques */}
          <ActiveMusclePatch bodyPath={absOverlay.bodyPath} fibers={absOverlay.fibers} role="primary" intensity={tension} filterId={glowId} />
          <ActiveMusclePatch bodyPath={obliqueOverlay.bodyPath} fibers={obliqueOverlay.fibers} role="secondary" intensity={tension} filterId={glowId} />

          {/* Arm holding rope at temples */}
          <path d={buildSculptedLimbPath(shoulder, hand, 7.5, 5, 0.45, 2, 2)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <circle cx={hand.x} cy={hand.y} r="5.5" fill="#111720" stroke={volt} strokeWidth="2.2" />

          {showLabels && (
            <>
              <MuscleCallout anchor={lerpVec(hip, shoulder, 0.45)} labelPos={{ x: 274, y: 98 }} text="主发力 · 腹直肌卷缩" role="primary" align="left" />
              <MuscleCallout anchor={{ x: hip.x - 14, y: hip.y - 20 }} labelPos={{ x: 274, y: 124 }} text="协同 · 腹外斜肌" role="secondary" align="left" />
            </>
          )}
        </g>
      );
    }

    case 'hanging_leg_raise': {
      // Side-view athlete hanging from overhead bar performing posterior-pelvic-tilt leg raise
      const hand = { x: 184, y: 26 };
      const elbow = { x: 184, y: 56 };
      const shoulder = { x: 184, y: 84 };
      const head = { x: 194, y: 68 };
      const hip = lerpVec({ x: 184, y: 138 }, { x: 196, y: 128 }, p);
      const knee = lerpVec({ x: 188, y: 182 }, { x: 244, y: 112 }, p);
      const ankle = lerpVec({ x: 184, y: 218 }, { x: 286, y: 98 }, p);

      const lowerAbs = buildMuscleOverlay(hip, shoulder, 0.06, 0.82, 1, 5.5, 9 + p * 3);
      const hipFlexor = buildMuscleOverlay(hip, knee, 0.02, 0.45, -1, 4.5, 6);

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          {/* Overhead Pull-Up Bar & Vertical Post */}
          <line x1="126" y1="26" x2="126" y2="228" stroke="#2C3747" strokeWidth="5" />
          <line x1="120" y1="26" x2="248" y2="26" stroke="#64748B" strokeWidth="5.5" strokeLinecap="round" />

          {/* Leg-Raise Sweeping Arc Path */}
          <path d="M 184 218 A 96 96 0 0 0 286 98" fill="none" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.65" />

          {/* Hanging Straight Arms */}
          <path d={buildSculptedLimbPath(shoulder, elbow, 8, 6, 0.45, 2, 2)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(elbow, hand, 6, 4.5, 0.35, 1.5, 1.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />
          <circle cx={hand.x} cy={hand.y} r="5" fill="#111720" stroke={volt} strokeWidth="2" />

          {/* Torso & Head */}
          <SculptedHeadSide pos={head} facing={1} />
          <path d={buildSculptedTorsoSide(hip, shoulder, 1, -2.5 * p)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />

          {/* Raising Legs */}
          <path d={buildSculptedLimbPath(hip, knee, 13.5, 9, 0.45, 4.5, 3.5)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(knee, ankle, 8.5, 5, 0.34, 1.5, 4.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <SculptedShoe ankle={ankle} facing={1} angleDeg={lerp(18, -76, p)} />

          {/* Primary Active Lower & Full Abs + Secondary Hip Flexors */}
          <ActiveMusclePatch bodyPath={lowerAbs.bodyPath} fibers={lowerAbs.fibers} role="primary" intensity={tension} filterId={glowId} />
          <ActiveMusclePatch bodyPath={hipFlexor.bodyPath} fibers={hipFlexor.fibers} role="secondary" intensity={tension} filterId={glowId} />

          {showLabels && (
            <>
              <MuscleCallout anchor={lerpVec(hip, shoulder, 0.38)} labelPos={{ x: 112, y: 122 }} text="主发力 · 下腹/腹直肌" role="primary" align="right" />
              <MuscleCallout anchor={lerpVec(hip, knee, 0.35)} labelPos={{ x: 288, y: 174 }} text="协同 · 骨盆后倾/髂腰肌" role="secondary" align="left" />
            </>
          )}
        </g>
      );
    }

    case 'bulgarian_split_squat': {
      // Side-view unilateral Bulgarian split squat (rear foot elevated on bench, dumbbells at sides)
      const frontAnkle = { x: 256, y: 218 };
      const rearAnkle = { x: 126, y: 166 };
      const hip = lerpVec({ x: 196, y: 162 }, { x: 210, y: 116 }, p);
      const shoulder = lerpVec({ x: 216, y: 100 }, { x: 222, y: 54 }, p);
      const head = { x: shoulder.x + 8, y: shoulder.y - 20 };
      const frontKnee = solve2BoneIK(hip, frontAnkle, 52, 50, -1);
      const rearKnee = solve2BoneIK(hip, rearAnkle, 52, 50, -1);
      const hand = { x: shoulder.x - 4, y: shoulder.y + 62 };
      const elbow = { x: shoulder.x - 2, y: shoulder.y + 32 };

      const quad = buildMuscleOverlay(hip, frontKnee, 0.14, 0.86, -1, 5.5, 9 + tension * 2.5);
      const glute = buildMuscleOverlay(hip, frontKnee, 0.0, 0.38, 1, 7.5, 9.5 + tension * 2);

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          {/* Rear Support Bench */}
          <rect x="74" y="168" width="66" height="12" rx="4" fill={benchFill} stroke="#334155" strokeWidth="1.5" />
          <line x1="88" y1="180" x2="88" y2="228" stroke="#475569" strokeWidth="5" />
          <line x1="126" y1="180" x2="126" y2="228" stroke="#475569" strokeWidth="5" />

          {/* Vertical Hip Drive Path */}
          <line x1="204" y1="112" x2="196" y2="164" stroke={volt} strokeWidth="1.6" strokeDasharray="4 4" opacity="0.65" />

          {/* Rear Elevated Leg */}
          <path d={buildSculptedLimbPath(hip, rearKnee, 12, 8.5, 0.45, 3, 3)} fill={skinBack} stroke="#334155" strokeWidth="1" />
          <path d={buildSculptedLimbPath(rearKnee, rearAnkle, 8, 5, 0.36, 2, 3)} fill={skinBack} stroke="#334155" strokeWidth="1" />
          <SculptedShoe ankle={rearAnkle} facing={1} angleDeg={24} />

          {/* Torso & Head */}
          <SculptedHeadSide pos={head} facing={1} />
          <path d={buildSculptedTorsoSide(hip, shoulder, 1, 1.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />

          {/* Working Front Leg */}
          <path d={buildSculptedLimbPath(hip, frontKnee, 14.5, 9.5, 0.45, 5.5, 4.5)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(frontKnee, frontAnkle, 9, 5.5, 0.32, 2, 5.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <SculptedShoe ankle={frontAnkle} facing={1} />

          {/* Primary Active Quad & Glute */}
          <ActiveMusclePatch bodyPath={quad.bodyPath} fibers={quad.fibers} role="primary" intensity={tension} filterId={glowId} />
          <ActiveMusclePatch bodyPath={glute.bodyPath} fibers={glute.fibers} role="primary" intensity={tension} filterId={glowId} />

          {/* Dumbbell Hanging at Side */}
          <path d={buildSculptedLimbPath(shoulder, elbow, 7.5, 5.5, 0.45, 2, 2)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />
          <path d={buildSculptedLimbPath(elbow, hand, 5.5, 4.2, 0.35, 1.5, 1.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1" />
          <rect x={hand.x - 13} y={hand.y - 6} width="26" height="12" rx="3" fill="#0F172A" stroke={volt} strokeWidth="1.8" />

          {showLabels && (
            <>
              <MuscleCallout anchor={lerpVec(hip, frontKnee, 0.52)} labelPos={{ x: 294, y: 120 }} text="主发力 · 股四头肌" role="primary" align="left" />
              <MuscleCallout anchor={{ x: hip.x - 10, y: hip.y + 8 }} labelPos={{ x: 118, y: 110 }} text="主发力 · 单侧臀大肌" role="primary" align="right" />
            </>
          )}
        </g>
      );
    }

    case 'barbell_hip_thrust': {
      // Side-view barbell hip thrust with upper back anchored on flat bench
      const benchEdge = { x: 136, y: 152 };
      const ankle = { x: 294, y: 218 };
      const shoulder = lerpVec({ x: 142, y: 146 }, { x: 140, y: 144 }, p);
      const hip = lerpVec({ x: 194, y: 198 }, { x: 204, y: 144 }, p);
      const knee = lerpVec({ x: 280, y: 168 }, { x: 292, y: 144 }, p);
      const head = lerpVec({ x: 120, y: 128 }, { x: 112, y: 134 }, p);
      const hand = { x: hip.x + 2, y: hip.y - 10 };
      const elbow = solve2BoneIK(shoulder, hand, 36, 34, 1);

      const glute = buildMuscleOverlay(hip, knee, 0.0, 0.36, 1, 7, 11 + p * 3);
      const hamstring = buildMuscleOverlay(hip, knee, 0.3, 0.85, 1, 5, 7 + tension * 1.5);

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          {/* Support Bench Behind Upper Back */}
          <rect x="64" y="152" width="76" height="14" rx="4" fill={benchFill} stroke="#334155" strokeWidth="1.5" />
          <line x1="78" y1="166" x2="78" y2="228" stroke="#475569" strokeWidth="6" />
          <line x1="128" y1="166" x2="128" y2="228" stroke="#475569" strokeWidth="6" />
          <circle cx={benchEdge.x} cy={benchEdge.y} r="3" fill="#475569" />

          {/* Vertical Hip Thrust Path */}
          <line x1="202" y1="142" x2="196" y2="198" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.65" />

          {/* Torso & Head */}
          <SculptedHeadSide pos={head} facing={1} angleDeg={lerp(-24, -46, p)} />
          <path d={buildSculptedTorsoSide(hip, shoulder, 1, 1)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />

          {/* Legs */}
          <path d={buildSculptedLimbPath(hip, knee, 14.5, 9.5, 0.45, 5, 5.5)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(knee, ankle, 9, 5.5, 0.34, 2, 5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <SculptedShoe ankle={ankle} facing={1} />

          {/* Primary Glute & Secondary Hamstring */}
          <ActiveMusclePatch bodyPath={glute.bodyPath} fibers={glute.fibers} role="primary" intensity={tension} filterId={glowId} />
          <ActiveMusclePatch bodyPath={hamstring.bodyPath} fibers={hamstring.fibers} role="secondary" intensity={tension} filterId={glowId} />

          {/* Arms Stabilizing Barbell on Hip Crease */}
          <path d={buildSculptedLimbPath(shoulder, elbow, 7.5, 5.5, 0.45, 2, 2)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />
          <path d={buildSculptedLimbPath(elbow, hand, 5.5, 4.2, 0.35, 1.5, 1.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1" />

          {/* Padded Olympic Barbell Plate on Hip */}
          <circle cx={hand.x} cy={hand.y} r="22" fill="#0F172A" stroke={volt} strokeWidth="2.6" />
          <circle cx={hand.x} cy={hand.y} r="10" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.2" />
          <circle cx={hand.x} cy={hand.y} r="4" fill={equipmentStroke} />

          {showLabels && (
            <>
              <MuscleCallout anchor={{ x: hip.x + 8, y: hip.y + 14 }} labelPos={{ x: 248, y: 84 }} text="主发力 · 臀大肌顶峰夹紧" role="primary" align="left" />
              <MuscleCallout anchor={lerpVec(hip, knee, 0.58)} labelPos={{ x: 316, y: 120 }} text="协同 · 腘绳肌" role="secondary" align="left" />
            </>
          )}
        </g>
      );
    }

    case 'single_arm_row': {
      // Side-view single-arm dumbbell row supported on a flat bench
      const supportHand = { x: 256, y: 168 };
      const supportKnee = { x: 166, y: 168 };
      const supportAnkle = { x: 112, y: 170 };
      const standAnkle = { x: 144, y: 218 };
      const hip = { x: 166, y: 116 };
      const shoulder = { x: 252, y: 110 };
      const head = { x: 284, y: 102 };
      const standKnee = solve2BoneIK(hip, standAnkle, 52, 52, -1);

      // Pulling arm sweeps in a subtle arc toward hip pocket
      const pullHand = lerpVec({ x: 252, y: 196 }, { x: 204, y: 144 }, p);
      const pullElbow = solve2BoneIK(shoulder, pullHand, 46, 42, -1);

      const latOverlay = buildMuscleOverlay(hip, shoulder, 0.2, 0.84, -1, 5.5, 9.5 + p * 2.5);
      const rearDelt = buildMuscleOverlay(shoulder, pullElbow, 0.0, 0.42, -1, 4, 6);

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          {/* Flat Support Bench */}
          <rect x="116" y="170" width="164" height="12" rx="4" fill={benchFill} stroke="#334155" strokeWidth="1.5" />
          <line x1="138" y1="182" x2="138" y2="228" stroke="#475569" strokeWidth="5" />
          <line x1="262" y1="182" x2="262" y2="228" stroke="#475569" strokeWidth="5" />

          {/* Sweeping Row Arc toward Hip Pocket */}
          <path d="M 252 196 Q 232 164 204 144" fill="none" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.7" />

          {/* Support Arm & Bench Knee (far side) */}
          <path d={buildSculptedLimbPath(shoulder, supportHand, 7, 4.5, 0.45, 1.5, 1.5)} fill={skinBack} stroke="#334155" strokeWidth="1" />
          <path d={buildSculptedLimbPath(hip, supportKnee, 12.5, 8.5, 0.45, 3, 3)} fill={skinBack} stroke="#334155" strokeWidth="1" />
          <path d={buildSculptedLimbPath(supportKnee, supportAnkle, 8, 5, 0.36, 2, 2)} fill={skinBack} stroke="#334155" strokeWidth="1" />

          {/* Grounded Standing Leg */}
          <path d={buildSculptedLimbPath(hip, standKnee, 14, 9.5, 0.45, 4.5, 4)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(standKnee, standAnkle, 9, 5.5, 0.35, 2, 4.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <SculptedShoe ankle={standAnkle} facing={1} />

          {/* Neutral Horizontal Torso & Head */}
          <SculptedHeadSide pos={head} facing={1} angleDeg={64} />
          <path d={buildSculptedTorsoSide(hip, shoulder, 1, 0)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />

          {/* Primary Single-Side Lat & Secondary Rear Delt */}
          <ActiveMusclePatch bodyPath={latOverlay.bodyPath} fibers={latOverlay.fibers} role="primary" intensity={tension} filterId={glowId} />
          <ActiveMusclePatch bodyPath={rearDelt.bodyPath} fibers={rearDelt.fibers} role="secondary" intensity={tension} filterId={glowId} />

          {/* Working Rowing Arm & Dumbbell */}
          <path d={buildSculptedLimbPath(shoulder, pullElbow, 8.5, 6.5, 0.45, 2.5, 3)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(pullElbow, pullHand, 6.5, 4.5, 0.35, 2, 2)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />
          <rect x={pullHand.x - 14} y={pullHand.y - 6} width="28" height="12" rx="3" fill="#0F172A" stroke={volt} strokeWidth="2" />

          {showLabels && (
            <>
              <MuscleCallout anchor={lerpVec(hip, shoulder, 0.56)} labelPos={{ x: 162, y: 66 }} text="主发力 · 单侧背阔肌" role="primary" align="right" />
              <MuscleCallout anchor={pullElbow} labelPos={{ x: 294, y: 146 }} text="轨迹 · 肘部拉向髋部" role="secondary" align="left" />
            </>
          )}
        </g>
      );
    }

    case 'dead_bug': {
      // Side-view supine Dead Bug anti-extension core drill on mat
      const head = { x: 118, y: 196 };
      const shoulder = { x: 154, y: 204 };
      const hip = { x: 238, y: 206 };

      // Stationary opposite arm & tabletop leg
      const stillHand = { x: 154, y: 126 };
      const stillKnee = { x: 238, y: 152 };
      const stillAnkle = { x: 286, y: 152 };

      // Moving diagonal arm (overhead extension) & leg (forward extension)
      const moveHand = lerpVec({ x: 156, y: 126 }, { x: 76, y: 196 }, 1 - p);
      const moveElbow = lerpVec({ x: 155, y: 164 }, { x: 114, y: 200 }, 1 - p);
      const moveKnee = lerpVec({ x: 240, y: 152 }, { x: 294, y: 196 }, 1 - p);
      const moveAnkle = lerpVec({ x: 288, y: 152 }, { x: 344, y: 202 }, 1 - p);

      const coreAbs = buildMuscleOverlay(shoulder, hip, 0.16, 0.9, -1, 5.5, 9 + tension * 2.5);
      const deepCore = buildMuscleOverlay(shoulder, hip, 0.42, 0.94, 1, 3, 5.5);

      return (
        <g>
          {/* Exercise Mat */}
          <rect x="44" y="218" width="332" height="10" rx="5" fill="#18202B" stroke="#334155" strokeWidth="1.5" />

          {/* Diagonal Extension Guides */}
          <path d="M 156 126 A 80 80 0 0 0 76 196" fill="none" stroke={volt} strokeWidth="1.5" strokeDasharray="4 4" opacity="0.6" />
          <path d="M 288 152 Q 324 166 344 202" fill="none" stroke={volt} strokeWidth="1.5" strokeDasharray="4 4" opacity="0.6" />

          {/* Stationary Far-Side Limbs (Tabletop) */}
          <path d={buildSculptedLimbPath(shoulder, stillHand, 7, 4.5, 0.45, 1.5, 1.5)} fill={skinBack} stroke="#334155" strokeWidth="1" />
          <path d={buildSculptedLimbPath(hip, stillKnee, 12.5, 8.5, 0.45, 3, 3)} fill={skinBack} stroke="#334155" strokeWidth="1" />
          <path d={buildSculptedLimbPath(stillKnee, stillAnkle, 8, 5, 0.35, 2, 3)} fill={skinBack} stroke="#334155" strokeWidth="1" />

          {/* Supine Torso & Head (Lumbar Pressed Firmly to Mat) */}
          <SculptedHeadSide pos={head} facing={1} angleDeg={-86} />
          <path d={buildSculptedTorsoSide(hip, shoulder, -1, 0)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />

          {/* Active Deep Core & Lower-Back Lock */}
          <ActiveMusclePatch bodyPath={coreAbs.bodyPath} fibers={coreAbs.fibers} role="primary" intensity={tension} filterId={glowId} />
          <ActiveMusclePatch bodyPath={deepCore.bodyPath} fibers={deepCore.fibers} role="secondary" intensity={tension} filterId={glowId} />

          {/* Moving Diagonal Arm & Leg */}
          <path d={buildSculptedLimbPath(shoulder, moveElbow, 7.5, 5.5, 0.45, 2, 2)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.05" />
          <path d={buildSculptedLimbPath(moveElbow, moveHand, 5.5, 4.2, 0.35, 1.5, 1.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1" />
          <path d={buildSculptedLimbPath(hip, moveKnee, 13.5, 9, 0.45, 4.5, 3.5)} fill={shortsFill} stroke="#334155" strokeWidth="1.1" />
          <path d={buildSculptedLimbPath(moveKnee, moveAnkle, 8.5, 5, 0.35, 2, 4.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
          <SculptedShoe ankle={moveAnkle} facing={1} angleDeg={lerp(-78, -14, p)} />

          {showLabels && (
            <>
              <MuscleCallout anchor={lerpVec(shoulder, hip, 0.56)} labelPos={{ x: 204, y: 82 }} text="主发力 · 腹横肌抗伸展" role="primary" align="left" />
              <MuscleCallout anchor={lerpVec(shoulder, hip, 0.72)} labelPos={{ x: 108, y: 112 }} text="要点 · 下腰全程压贴垫面" role="secondary" align="right" />
            </>
          )}
        </g>
      );
    }
  }
}

export const BiomechanicalAnimator: React.FC<BiomechanicalAnimatorProps> = ({
  exercise,
  compact = false,
  hideAvatarButton = false,
}) => {
  const { profile, physique, onOpenProfileModal } = useAthlete();
  const rawUid = useId();
  const uid = rawUid.replace(/:/g, '');
  const prefersReducedMotion = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const [isPlaying, setIsPlaying] = useState(!prefersReducedMotion);
  const [speed, setSpeed] = useState<0.5 | 1>(1);
  const [manualStage, setManualStage] = useState<StageKey | null>(
    prefersReducedMotion ? 'start' : null
  );
  const [showLabels, setShowLabels] = useState(true);
  const [elapsed, setElapsed] = useState(0);

  const lastTimeRef = useRef<number | null>(null);

  useEffect(() => {
    setElapsed(0);
    setManualStage(prefersReducedMotion ? 'start' : null);
    setIsPlaying(!prefersReducedMotion);
    lastTimeRef.current = null;
  }, [exercise.id, prefersReducedMotion]);

  useEffect(() => {
    if (!isPlaying || manualStage !== null) {
      lastTimeRef.current = null;
      return;
    }

    let rafId = 0;
    const tick = (now: number) => {
      if (lastTimeRef.current !== null) {
        const dt = Math.min(0.1, (now - lastTimeRef.current) / 1000);
        setElapsed((prev) => prev + dt * speed);
      }
      lastTimeRef.current = now;
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, speed, manualStage]);

  const concentricFirst = Boolean(exercise.concentricFirst);

  const phaseState: PhaseInfo = useMemo(() => {
    if (manualStage !== null) {
      if (manualStage === 'start') {
        return {
          progress: concentricFirst ? 0 : 1,
          phaseIndex: concentricFirst ? 1 : 3,
          phaseTitle: '起始准备姿态',
          breathCue: '核心收紧 · 关节对齐就位',
          tension: 0.45,
          phaseRemainingSec: 0,
        };
      }
      if (manualStage === 'mid') {
        return {
          progress: 0,
          phaseIndex: 1,
          phaseTitle: '离心最低点 / 充分拉伸',
          breathCue: '保持张力 · 严禁松懈反弹',
          tension: 0.92,
          phaseRemainingSec: 0,
        };
      }
      return {
        progress: 1,
        phaseIndex: 3,
        phaseTitle: '顶峰收缩 / 锁定位置',
        breathCue: '呼气挤压目标肌群',
        tension: 1.0,
        phaseRemainingSec: 0,
      };
    }

    return computePhaseState(elapsed, exercise.tempo, concentricFirst);
  }, [elapsed, exercise.tempo, concentricFirst, manualStage]);

  const handleTogglePlay = () => {
    if (manualStage !== null) {
      setManualStage(null);
      setIsPlaying(true);
    } else {
      setIsPlaying((prev) => !prev);
    }
  };

  const handleSelectStage = (stage: StageKey) => {
    setManualStage(stage);
    setIsPlaying(false);
  };

  const tempoLabel = exercise.tempo.join('-');
  const activationPct = Math.round(phaseState.tension * 100);
  const glowId = `muscle-glow-${uid}`;
  const skinGradId = `bodySkinGrad-${uid}`;
  const skinDarkGradId = `bodySkinDarkGrad-${uid}`;
  const gridId = `grid-${uid}`;
  const spotId = `studioSpot-${uid}`;

  const skinStops = profile.useCustomSkinTone
    ? {
        light: shadeHex(profile.skinToneHex, 1.08),
        mid: shadeHex(profile.skinToneHex, 0.84),
        dark: shadeHex(profile.skinToneHex, 0.56),
        farLight: shadeHex(profile.skinToneHex, 0.7),
        farDark: shadeHex(profile.skinToneHex, 0.42),
      }
    : {
        light: '#475569',
        mid: '#2A3443',
        dark: '#161D28',
        farLight: '#334155',
        farDark: '#111827',
      };

  const renderAppearance: RenderAppearance = {
    avatarDataUrl: profile.avatarDataUrl,
    muscleScale: physique.muscleScale,
    torsoScale: physique.torsoScale,
    definition: physique.definition,
    skinGradUrl: `url(#${skinGradId})`,
    skinDarkGradUrl: `url(#${skinDarkGradId})`,
    clipPrefix: uid,
  };

  return (
    <div className="rounded-xl border border-white/10 bg-[#0D1117] overflow-hidden">
      {/* Live Phase & Muscle Activation Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-white/8 bg-[#12161C]">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>生物力学发力动画</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-300">节拍 {tempoLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#C6F600]">
              Lv.{physique.levelNumber} {physique.title}
            </span>
          </div>
          <div className="mt-0.5 flex items-baseline gap-2.5">
            <span className="text-sm font-semibold text-[#C6F600]">{phaseState.phaseTitle}</span>
            <span className="text-xs text-slate-300 truncate">{phaseState.breathCue}</span>
          </div>
        </div>

        {/* Live Muscle Recruitment Intensity Readout */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <div className="text-[11px] text-slate-400">肌群募集度</div>
            <div className="flex items-center gap-2 mt-0.5">
              <div className="w-16 h-1.5 rounded-full bg-[#1E2631] overflow-hidden">
                <div
                  className="h-full bg-[#C6F600] transition-transform duration-100 origin-left"
                  style={{ transform: `scaleX(${phaseState.tension})` }}
                />
              </div>
              <span className="font-mono tabular-nums text-xs font-semibold text-[#C6F600] w-9 text-right">
                {activationPct}%
              </span>
            </div>
          </div>
          {manualStage === null && (
            <div className="font-mono tabular-nums text-xs text-slate-400 pl-2 border-l border-white/10">
              {phaseState.phaseRemainingSec.toFixed(1)}s
            </div>
          )}
        </div>
      </div>

      {/* SVG Sculpted Anatomical Motion Stage */}
      <div className={`relative w-full ${compact ? 'h-56' : 'h-72'} bg-[#0B0E13]`}>
        <svg
          viewBox="0 0 420 245"
          className="w-full h-full"
          role="img"
          aria-label={`${exercise.name} 真实比例人体与发力肌群动态导引`}
        >
          <defs>
            <pattern id={gridId} width="28" height="28" patternUnits="userSpaceOnUse">
              <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#161E29" strokeWidth="0.8" />
            </pattern>
            {/* Studio rim-lit body gradients (metallic slate or user-sampled skin tone) */}
            <linearGradient id={skinGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={skinStops.light} />
              <stop offset="48%" stopColor={skinStops.mid} />
              <stop offset="100%" stopColor={skinStops.dark} />
            </linearGradient>
            <linearGradient id={skinDarkGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={skinStops.farLight} />
              <stop offset="100%" stopColor={skinStops.farDark} />
            </linearGradient>
            {/* Soft anatomical glow for active muscle fibers */}
            <filter id={glowId} x="-35%" y="-35%" width="170%" height="170%">
              <feGaussianBlur stdDeviation="3.8" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <radialGradient id={spotId} cx="50%" cy="15%" r="65%">
              <stop offset="0%" stopColor="#1E293B" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#0B0E13" stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect width="420" height="245" fill={`url(#${gridId})`} />
          <rect width="420" height="245" fill={`url(#${spotId})`} />

          {renderPatternScene(
            exercise.animationPattern,
            phaseState.progress,
            phaseState.tension,
            showLabels,
            glowId,
            renderAppearance
          )}
        </svg>

        {/* Legend bottom-left */}
        <div className="absolute bottom-2 left-3.5 right-3.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pointer-events-none">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-slate-200">
              <span className="inline-block w-2.5 h-2.5 rounded-xs bg-[#C6F600]" />
              主发力肌群
            </span>
            <span className="flex items-center gap-1.5 text-slate-300">
              <span className="inline-block w-2.5 h-2.5 rounded-xs bg-[#F59E0B]" />
              协同稳定肌
            </span>
            <span className="hidden sm:flex items-center gap-1.5">
              <span className="inline-block w-3.5 border-t border-dashed border-[#C6F600]" />
              发力轨迹
            </span>
          </div>
          <span className="font-mono tabular-nums">
            {speed === 0.5 ? '0.5× 慢放' : '1.0× 标准'}
          </span>
        </div>
      </div>

      {/* Interactive Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 border-t border-white/8 bg-[#12161C]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleTogglePlay}
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#C6F600] text-[#090B0E] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#D4FF26] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isPlaying && manualStage === null ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>暂停</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>播放动画</span>
              </>
            )}
          </button>

          <div className="flex items-center bg-[#090B0E] p-1 rounded-lg border border-white/8">
            <button
              type="button"
              onClick={() => {
                setSpeed(0.5);
                setManualStage(null);
                setIsPlaying(true);
              }}
              className={`min-h-[32px] px-2.5 rounded-md text-xs font-mono tabular-nums transition-colors whitespace-nowrap cursor-pointer ${
                speed === 0.5 && manualStage === null
                  ? 'bg-[#1F2733] text-[#C6F600] font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              0.5× 慢放
            </button>
            <button
              type="button"
              onClick={() => {
                setSpeed(1);
                setManualStage(null);
                setIsPlaying(true);
              }}
              className={`min-h-[32px] px-2.5 rounded-md text-xs font-mono tabular-nums transition-colors whitespace-nowrap cursor-pointer ${
                speed === 1 && manualStage === null
                  ? 'bg-[#1F2733] text-[#C6F600] font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              1.0× 标准
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            className={`min-h-[40px] px-2.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              showLabels
                ? 'bg-[#191F27] border-white/15 text-slate-200'
                : 'bg-[#090B0E] border-white/8 text-slate-400 hover:text-slate-200'
            }`}
          >
            {showLabels ? <Eye className="w-3.5 h-3.5 text-[#C6F600]" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>标注</span>
          </button>

          {!hideAvatarButton && (
            <button
              type="button"
              onClick={onOpenProfileModal}
              className="min-h-[40px] px-2.5 rounded-lg border border-white/12 bg-[#191F27] text-xs font-medium text-slate-200 hover:border-[#C6F600]/50 hover:text-[#C6F600] flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              title="导入本人头像并查看坚持训练后的体格进化"
            >
              {profile.avatarDataUrl ? (
                <img
                  src={profile.avatarDataUrl}
                  alt="本人头像"
                  className="w-5 h-5 rounded-full object-cover border border-[#C6F600]"
                />
              ) : (
                <User className="w-3.5 h-3.5 text-[#C6F600]" />
              )}
              <span>{profile.avatarDataUrl ? '本人替身' : '换上本人头像'}</span>
            </button>
          )}
        </div>

        {/* 3-Stage Freeze Frame Scrubber */}
        <div className="flex items-center gap-1 bg-[#090B0E] p-1 rounded-lg border border-white/8">
          {(
            [
              { key: 'start', label: '起始' },
              { key: 'mid', label: '最低点' },
              { key: 'peak', label: '顶峰' },
            ] as const
          ).map((st) => (
            <button
              key={st.key}
              type="button"
              onClick={() => handleSelectStage(st.key)}
              className={`min-h-[32px] px-2.5 rounded-md text-xs transition-colors whitespace-nowrap cursor-pointer ${
                manualStage === st.key
                  ? 'bg-[#C6F600] text-[#090B0E] font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

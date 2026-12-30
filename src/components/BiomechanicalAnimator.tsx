import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, Pause, Play } from 'lucide-react';
import { AnimationPattern, Exercise } from '../types/fitness';

interface BiomechanicalAnimatorProps {
  exercise: Exercise;
  compact?: boolean;
}

type StageKey = 'start' | 'mid' | 'peak';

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
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  // Normal vector (left side of A->B)
  const nx = -uy;
  const ny = ux;

  const aL = { x: a.x + nx * rStart, y: a.y + ny * rStart };
  const aR = { x: a.x - nx * rStart, y: a.y - ny * rStart };
  const bL = { x: b.x + nx * rEnd, y: b.y + ny * rEnd };
  const bR = { x: b.x - nx * rEnd, y: b.y - ny * rEnd };

  const mid = lerpVec(a, b, bellyPos);
  const ctrlL = { x: mid.x + nx * (lerp(rStart, rEnd, bellyPos) + bulgeLeft), y: mid.y + ny * (lerp(rStart, rEnd, bellyPos) + bulgeLeft) };
  const ctrlR = { x: mid.x - nx * (lerp(rStart, rEnd, bellyPos) + bulgeRight), y: mid.y - ny * (lerp(rStart, rEnd, bellyPos) + bulgeRight) };

  // Rounded caps at ends
  const capA = { x: a.x - ux * (rStart * 0.7), y: a.y - uy * (rStart * 0.7) };
  const capB = { x: b.x + ux * (rEnd * 0.7), y: b.y + uy * (rEnd * 0.7) };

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

/** Realistic side-profile athletic head + jawline + neck */
function SculptedHeadSide({
  pos,
  facing = 1,
  angleDeg = 0,
}: {
  pos: Vec2;
  facing?: 1 | -1;
  angleDeg?: number;
}) {
  return (
    <g transform={`translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}) rotate(${angleDeg}) scale(${facing}, 1)`}>
      {/* Neck sternocleidomastoid */}
      <path
        d="M -6 8 L 5 7 L 7 19 L -7 19 Z"
        fill="url(#bodySkinGrad)"
        stroke="#475569"
        strokeWidth="1"
      />
      {/* Cranium + brow + nose + jaw */}
      <path
        d="M -11 -2 C -12 -12 -3 -16 5 -14 C 11 -12 12 -6 12 -2 L 14 2 L 11 4 L 11 8 C 9 11 4 12 -1 11 L -7 9 C -10 7 -11 3 -11 -2 Z"
        fill="url(#bodySkinGrad)"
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
    </g>
  );
}

/** Realistic front/back athletic head & neck */
function SculptedHeadFront({ pos, isBack = false }: { pos: Vec2; isBack?: boolean }) {
  return (
    <g transform={`translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})`}>
      {/* Neck & upper traps */}
      <path
        d="M -7 9 L 7 9 L 11 20 L -11 20 Z"
        fill="url(#bodySkinGrad)"
        stroke="#475569"
        strokeWidth="1"
      />
      {/* Sculpted head oval with jawline */}
      <path
        d="M -10 -3 C -10 -13 -5 -16 0 -16 C 5 -16 10 -13 10 -3 C 10 4 6 11 0 12 C -6 11 -10 4 -10 -3 Z"
        fill="url(#bodySkinGrad)"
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
  const dx = shoulder.x - hip.x;
  const dy = shoulder.y - hip.y;
  const len = Math.hypot(dx, dy) || 1;
  // Normal pointing toward chest/front of athlete
  const nx = (-dy / len) * facing;
  const ny = (dx / len) * facing;

  const hipFront = { x: hip.x + nx * 10, y: hip.y + ny * 10 };
  const hipBack = { x: hip.x - nx * 13, y: hip.y - ny * 13 };
  const waistFront = {
    x: lerp(hip.x, shoulder.x, 0.38) + nx * 10,
    y: lerp(hip.y, shoulder.y, 0.38) + ny * 10,
  };
  const chestFront = {
    x: lerp(hip.x, shoulder.x, 0.78) + nx * (15 + chestArch),
    y: lerp(hip.y, shoulder.y, 0.78) + ny * (15 + chestArch),
  };
  const shFront = { x: shoulder.x + nx * 9, y: shoulder.y + ny * 9 };
  const shBack = { x: shoulder.x - nx * 11, y: shoulder.y - ny * 11 };
  const upperBack = {
    x: lerp(hip.x, shoulder.x, 0.74) - nx * 13.5,
    y: lerp(hip.y, shoulder.y, 0.74) - ny * 13.5,
  };
  const lowerBack = {
    x: lerp(hip.x, shoulder.x, 0.34) - nx * 9,
    y: lerp(hip.y, shoulder.y, 0.34) - ny * 9,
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
  const fillColor = role === 'primary' ? '#C6F600' : '#F59E0B';
  const strokeColor = role === 'primary' ? '#ECFF99' : '#FCD34D';
  const fillOpacity =
    role === 'primary' ? 0.38 + intensity * 0.48 : 0.22 + intensity * 0.26;
  const fiberOpacity =
    role === 'primary' ? 0.45 + intensity * 0.5 : 0.25 + intensity * 0.3;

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
  glowId: string
) {
  const skinFill = 'url(#bodySkinGrad)';
  const skinBack = 'url(#bodySkinDarkGrad)';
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

      const pecOverlay = buildMuscleOverlay(shoulder, hip, 0.04, 0.42, 1, 7, 10 + p * 2.5);
      const tricepOverlay = buildMuscleOverlay(shoulder, elbow, 0.14, 0.84, -1, 3.5, 5.5 + tension * 1.5);
      const frontDeltOverlay = buildMuscleOverlay(shoulder, elbow, 0.0, 0.34, 1, 3.5, 5.5);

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

      const upperPec = buildMuscleOverlay(shoulder, hip, 0.02, 0.36, 1, 7, 9.5 + p * 2);
      const tricep = buildMuscleOverlay(shoulder, elbow, 0.16, 0.82, -1, 3, 5 + tension * 1.4);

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
      const leftHand = lerpVec({ x: 102, y: 110 }, { x: 202, y: 134 }, p);
      const rightHand = lerpVec({ x: 318, y: 110 }, { x: 218, y: 134 }, p);
      const leftElbow = solve2BoneIK(leftSh, leftHand, 44, 42, -1);
      const rightElbow = solve2BoneIK(rightSh, rightHand, 44, 42, 1);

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

    case 'rdl_deadlift': {
      const ankle = { x: 214, y: 218 };
      const knee = lerpVec({ x: 226, y: 166 }, { x: 214, y: 164 }, p);
      const hip = lerpVec({ x: 156, y: 142 }, { x: 208, y: 112 }, p);
      const shoulder = lerpVec({ x: 228, y: 108 }, { x: 210, y: 56 }, p);
      const head = { x: shoulder.x + lerp(16, 4, p), y: shoulder.y - lerp(7, 17, p) };
      const bar = lerpVec({ x: 232, y: 186 }, { x: 222, y: 126 }, p);

      const hamOverlay = buildMuscleOverlay(hip, knee, 0.14, 0.88, 1, 5, 8.5 + tension * 2);
      const gluteOverlay = buildMuscleOverlay(hip, knee, 0.0, 0.36, 1, 7, 10);
      const erectorOverlay = buildMuscleOverlay(hip, shoulder, 0.08, 0.82, -1, 5.5, 7 + tension * 1.8);

      return (
        <g>
          <line x1="24" y1="228" x2="396" y2="228" stroke="#26303D" strokeWidth="2" />
          {/* Vertical Bar Path close to shins */}
          <line x1="228" y1="118" x2="228" y2="210" stroke={volt} strokeWidth="1.8" strokeDasharray="4 4" opacity="0.65" />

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

          {/* Straight Sculpted Arm */}
          <path d={buildSculptedLimbPath(shoulder, bar, 8, 5, 0.38, 2, 2)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />

          {/* Barbell Plate */}
          <circle cx={bar.x} cy={bar.y} r="24" fill="#111720" stroke={volt} strokeWidth="2.4" />
          <circle cx={bar.x} cy={bar.y} r="15" fill="none" stroke="#334155" strokeWidth="1.5" />
          <circle cx={bar.x} cy={bar.y} r="5" fill="#CBD5E1" />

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

          {/* Roller Pad */}
          <line x1={knee.x} y1={knee.y + 8} x2={foot.x} y2={foot.y} stroke={equipmentStroke} strokeWidth="3.5" />
          <circle cx={foot.x + 4} cy={foot.y - 3} r="8" fill="#111720" stroke={volt} strokeWidth="2.4" />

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

          {/* Prone Athlete */}
          <SculptedHeadSide pos={head} facing={-1} angleDeg={65} />
          <path d={buildSculptedTorsoSide(hip, shoulder, -1, 0)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />
          <path d={buildSculptedLimbPath(hip, knee, 14, 9, 0.45, 4, 5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.15" />
          <path d={buildSculptedLimbPath(knee, foot, 8.5, 5, 0.34, 5, 1.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />

          <ActiveMusclePatch bodyPath={ham.bodyPath} fibers={ham.fibers} role="primary" intensity={tension} filterId={glowId} />
          <ActiveMusclePatch bodyPath={calf.bodyPath} fibers={calf.fibers} role="secondary" intensity={tension} filterId={glowId} />

          <line x1={knee.x} y1={knee.y + 6} x2={foot.x} y2={foot.y} stroke={equipmentStroke} strokeWidth="3" />
          <circle cx={foot.x} cy={foot.y - 6} r="8" fill="#111720" stroke={volt} strokeWidth="2.4" />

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
      const handBottom = { x: 232, y: 174 };
      const handTop = { x: 196, y: 128 };
      const hand = lerpVec(handBottom, handTop, p);
      const elbow = solve2BoneIK(shoulder, hand, 44, 42, -1);

      const latOverlay = buildMuscleOverlay(hip, shoulder, 0.25, 0.88, -1, 5, 10 + p * 2.5);
      const rearDelt = buildMuscleOverlay(shoulder, elbow, 0.0, 0.42, -1, 3, 5.5);
      const bicep = buildMuscleOverlay(shoulder, elbow, 0.22, 0.82, 1, 3, 4.5);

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

    case 'cable_row': {
      const hip = { x: 242, y: 170 };
      const shoulder = { x: 248, y: 106 };
      const head = { x: 248, y: 78 };
      const knee = { x: 182, y: 168 };
      const ankle = { x: 132, y: 178 };
      const hand = lerpVec({ x: 164, y: 124 }, { x: 226, y: 134 }, p);
      const elbow = solve2BoneIK(shoulder, hand, 44, 42, 1);

      const midBack = buildMuscleOverlay(hip, shoulder, 0.25, 0.88, 1, 5.5, 9.5 + p * 2.5);
      const rearDelt = buildMuscleOverlay(shoulder, elbow, 0.0, 0.45, 1, 3, 5);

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
      const ankle = { x: 208, y: 218 };
      const knee = { x: 210, y: 170 };
      const hip = { x: 208, y: 126 };
      const shoulder = { x: 208, y: 74 };
      const head = { x: lerp(200, 212, p), y: 50 };
      const handBottom = { x: 220, y: 78 };
      const handTop = { x: 210, y: 22 };
      const hand = lerpVec(handBottom, handTop, p);
      const elbow = solve2BoneIK(shoulder, hand, 34, 34, 1);

      const deltCap = buildMuscleOverlay(shoulder, elbow, 0.0, 0.44, -1, 3.5, 7 + p * 2);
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

      // Bicep belly visibly peaks as p -> 1!
      const bicepOverlay = buildMuscleOverlay(shoulder, elbow, 0.14, 0.86, 1, 3.5, 6.5 + p * 4);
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

          {/* Sculpted Upper Arm (with dynamic bicep peak bulge!) & Forearm */}
          <path d={buildSculptedLimbPath(shoulder, elbow, 9, 6.8, 0.48, 3.5 + p * 2.5, 2.5)} fill={skinFill} stroke={bodyEdge} strokeWidth="1.1" />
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
  }
}

export const BiomechanicalAnimator: React.FC<BiomechanicalAnimatorProps> = ({
  exercise,
  compact = false,
}) => {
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
  const glowId = `muscle-glow-${exercise.id}`;

  return (
    <div className="rounded-xl border border-white/10 bg-[#0D1117] overflow-hidden">
      {/* Live Phase & Muscle Activation Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-white/8 bg-[#12161C]">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>生物力学发力动画</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-300">节拍 {tempoLabel}</span>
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
            <pattern id={`grid-${exercise.id}`} width="28" height="28" patternUnits="userSpaceOnUse">
              <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#161E29" strokeWidth="0.8" />
            </pattern>
            {/* Sculpted studio rim-lit body gradients */}
            <linearGradient id="bodySkinGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="48%" stopColor="#2A3443" />
              <stop offset="100%" stopColor="#161D28" />
            </linearGradient>
            <linearGradient id="bodySkinDarkGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor="#111827" />
            </linearGradient>
            {/* Soft anatomical glow for active muscle fibers */}
            <filter id={glowId} x="-35%" y="-35%" width="170%" height="170%">
              <feGaussianBlur stdDeviation="3.8" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <rect width="420" height="245" fill={`url(#grid-${exercise.id})`} />

          {/* Subtle overhead gym studio rim spotlight */}
          <radialGradient id="studioSpot" cx="50%" cy="15%" r="65%">
            <stop offset="0%" stopColor="#1E293B" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#0B0E13" stopOpacity="0" />
          </radialGradient>
          <rect width="420" height="245" fill="url(#studioSpot)" />

          {renderPatternScene(
            exercise.animationPattern,
            phaseState.progress,
            phaseState.tension,
            showLabels,
            glowId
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
            <span>肌群标注</span>
          </button>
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

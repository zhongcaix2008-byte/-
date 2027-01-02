import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Check,
  FlipHorizontal2,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import { useAthlete } from '../context/AthleteContext';
import { EXERCISES, MUSCLE_LABELS } from '../data/exercises';
import { BodyBuildGoal, MuscleGroup } from '../types/fitness';
import { PHYSIQUE_TIERS } from '../utils/storage';
import { BiomechanicalAnimator } from './BiomechanicalAnimator';

interface AthleteProfileModalProps {
  open: boolean;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

const SKIN_PRESETS = [
  { label: '白皙', hex: '#E3C2A8' },
  { label: '自然暖调', hex: '#CCA07D' },
  { label: '健康小麦', hex: '#B4825E' },
  { label: '古铜深邃', hex: '#8F5E3F' },
];

const BUILD_OPTIONS: Array<{ key: BodyBuildGoal; label: string; desc: string }> = [
  { key: 'lean', label: '精瘦型', desc: '纤细流线轮廓' },
  { key: 'athletic', label: '运动均衡', desc: '标准力量体格' },
  { key: 'muscular', label: '健硕力量', desc: '厚重围度起步' },
];

const PREVIEW_EXERCISES = [
  EXERCISES.find((e) => e.id === 'barbell-bench-press') ?? EXERCISES[0],
  EXERCISES.find((e) => e.id === 'barbell-back-squat') ?? EXERCISES[0],
  EXERCISES.find((e) => e.id === 'standing-barbell-curl') ?? EXERCISES[0],
  EXERCISES.find((e) => e.id === 'barbell-hip-thrust') ?? EXERCISES[0],
];

/** Sample an average natural skin tone from the center of a captured canvas */
function sampleCenterSkinTone(ctx: CanvasRenderingContext2D, width: number, height: number): string {
  try {
    const sx = Math.floor(width * 0.34);
    const sy = Math.floor(height * 0.36);
    const sw = Math.max(4, Math.floor(width * 0.32));
    const sh = Math.max(4, Math.floor(height * 0.28));
    const imgData = ctx.getImageData(sx, sy, sw, sh).data;
    let r = 0;
    let g = 0;
    let b = 0;
    let count = 0;
    for (let i = 0; i < imgData.length; i += 16) {
      const cr = imgData[i];
      const cg = imgData[i + 1];
      const cb = imgData[i + 2];
      // Exclude extreme dark/bright background pixels
      const lum = 0.299 * cr + 0.587 * cg + 0.114 * cb;
      if (lum > 45 && lum < 235) {
        r += cr;
        g += cg;
        b += cb;
        count += 1;
      }
    }
    if (count === 0) return '#CCA07D';
    const avgR = Math.min(235, Math.max(95, Math.round(r / count)));
    const avgG = Math.min(210, Math.max(70, Math.round(g / count)));
    const avgB = Math.min(185, Math.max(55, Math.round(b / count)));
    return `#${[avgR, avgG, avgB].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  } catch {
    return '#CCA07D';
  }
}

export const AthleteProfileModal: React.FC<AthleteProfileModalProps> = ({
  open,
  onClose,
  onNotify,
}) => {
  const { profile, physique, realPhysique, onUpdateProfile } = useAthlete();

  const [captureTarget, setCaptureTarget] = useState<'avatar' | 'body'>('avatar');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [mirrorView, setMirrorView] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [previewExIdx, setPreviewExIdx] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    if (!open) {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [open, stopCamera]);

  const startCamera = useCallback(
    async (targetFacing: 'user' | 'environment' = facingMode) => {
      setCameraError(null);
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraError('当前浏览器不支持调用摄像头，请改用「相册导入照片」。');
        return;
      }
      setCameraLoading(true);
      try {
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: targetFacing },
            width: { ideal: 720 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setFacingMode(targetFacing);
        setMirrorView(targetFacing === 'user');
        setCameraActive(true);
      } catch {
        setCameraError('未能开启摄像头，请检查浏览器权限或改用「从相册导入」。');
        setCameraActive(false);
      } finally {
        setCameraLoading(false);
      }
    },
    [facingMode]
  );

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || video.videoWidth === 0) return;

    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const side = Math.min(vw, vh);
    const sx = (vw - side) / 2;
    const sy = (vh - side) / 2;

    const outSize = captureTarget === 'avatar' ? 240 : 360;
    const canvas = document.createElement('canvas');
    canvas.width = outSize;
    canvas.height = outSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (mirrorView) {
      ctx.translate(outSize, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, sx, sy, side, side, 0, 0, outSize, outSize);

    const sampledHex = sampleCenterSkinTone(ctx, outSize, outSize);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.84);

    if (captureTarget === 'avatar') {
      onUpdateProfile({
        ...profile,
        avatarDataUrl: dataUrl,
        skinToneHex: sampledHex,
        useCustomSkinTone: true,
      });
      onNotify('已导入你的专属动作示范头像，并自动匹配肤色');
    } else {
      onUpdateProfile({
        ...profile,
        bodyPhotoDataUrl: dataUrl,
        skinToneHex: sampledHex,
        useCustomSkinTone: true,
      });
      onNotify('已保存你的体态基线照，并同步体格肤色');
    }
    stopCamera();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        const outSize = captureTarget === 'avatar' ? 240 : 360;
        const canvas = document.createElement('canvas');
        canvas.width = outSize;
        canvas.height = outSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, outSize, outSize);
        const sampledHex = sampleCenterSkinTone(ctx, outSize, outSize);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);

        if (captureTarget === 'avatar') {
          onUpdateProfile({
            ...profile,
            avatarDataUrl: dataUrl,
            skinToneHex: sampledHex,
            useCustomSkinTone: true,
          });
          onNotify('已从相册导入专属动作示范头像');
        } else {
          onUpdateProfile({
            ...profile,
            bodyPhotoDataUrl: dataUrl,
            skinToneHex: sampledHex,
            useCustomSkinTone: true,
          });
          onNotify('已从相册保存体态基线照');
        }
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  if (!open) return null;

  const isPreviewMode = profile.previewTierOverride !== null;
  const previewExercise = PREVIEW_EXERCISES[previewExIdx] ?? PREVIEW_EXERCISES[0];

  const muscleList: MuscleGroup[] = ['chest', 'back', 'legs', 'shoulders', 'arms', 'core'];
  const maxMuscleSets = Math.max(10, ...muscleList.map((m) => realPhysique.muscleSets[m]));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="专属示范替身与体格进化中心"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] rounded-2xl bg-[#12161C] border border-white/10 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-white">专属动作示范替身 · 体格进化</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              用摄像头或相册导入本人头像与体态，28 项示范动画将实时换上你的形象并随训练坚持成长
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭替身面板"
            className="min-w-[44px] min-h-[44px] rounded-lg bg-[#191F27] border border-white/10 text-slate-300 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Camera / Photo Import + Skin & Build */}
          <div className="lg:col-span-5 space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />

            {/* Target Mode Tabs: Face Avatar vs Body Reference */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#090B0E] border border-white/8">
              <button
                type="button"
                onClick={() => setCaptureTarget('avatar')}
                className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  captureTarget === 'avatar'
                    ? 'bg-[#C6F600] text-[#090B0E]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                1. 导入头像（渲染到人偶）
              </button>
              <button
                type="button"
                onClick={() => setCaptureTarget('body')}
                className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  captureTarget === 'body'
                    ? 'bg-[#C6F600] text-[#090B0E]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                2. 拍摄体态基线照
              </button>
            </div>

            {/* Camera / Preview Viewport */}
            <div className="rounded-xl border border-white/10 bg-[#090B0E] overflow-hidden">
              <div className="relative aspect-square max-h-[250px] w-full mx-auto flex items-center justify-center bg-[#0B0E13] overflow-hidden">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${mirrorView ? '-scale-x-100' : ''} ${
                    cameraActive ? 'block' : 'hidden'
                  }`}
                />

                {cameraActive && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    {captureTarget === 'avatar' ? (
                      <div className="w-40 h-40 rounded-full border-2 border-dashed border-[#C6F600]/80 shadow-[0_0_0_999px_rgba(9,11,14,0.45)]" />
                    ) : (
                      <div className="w-44 h-52 rounded-2xl border-2 border-dashed border-[#C6F600]/80 shadow-[0_0_0_999px_rgba(9,11,14,0.4)]" />
                    )}
                  </div>
                )}

                {!cameraActive && (
                  <div className="flex flex-col items-center justify-center p-5 text-center gap-3">
                    {captureTarget === 'avatar' ? (
                      profile.avatarDataUrl ? (
                        <img
                          src={profile.avatarDataUrl}
                          alt="我的专属示范头像"
                          className="w-28 h-28 rounded-full object-cover border-2 border-[#C6F600]"
                        />
                      ) : (
                        <div className="w-24 h-24 rounded-full bg-[#12161C] border border-white/10 flex items-center justify-center text-slate-400">
                          <User className="w-10 h-10" />
                        </div>
                      )
                    ) : profile.bodyPhotoDataUrl ? (
                      <img
                        src={profile.bodyPhotoDataUrl}
                        alt="我的体态基线记录照"
                        className="w-36 h-36 rounded-xl object-cover border border-white/15"
                      />
                    ) : (
                      <div className="w-28 h-28 rounded-xl bg-[#12161C] border border-white/10 flex items-center justify-center text-slate-400">
                        <Camera className="w-9 h-9" />
                      </div>
                    )}
                    <p className="text-xs text-slate-400 max-w-[220px]">
                      {captureTarget === 'avatar'
                        ? '将面部对准取景框拍照或从相册导入，将自动融合到所有动画示范人物头像中'
                        : '记录当前体态作为起点，同时自动采集你的肤色应用到示范人偶身体'}
                    </p>
                  </div>
                )}
              </div>

              {cameraError && (
                <div className="px-3 py-2 bg-red-500/10 border-t border-red-500/20 text-[11px] text-red-200">
                  {cameraError}
                </div>
              )}

              {/* Camera Controls */}
              <div className="p-2.5 bg-[#12161C] border-t border-white/8 flex flex-wrap items-center gap-2">
                {cameraActive ? (
                  <>
                    <button
                      type="button"
                      onClick={handleCapturePhoto}
                      className="flex-1 min-h-[42px] px-3 rounded-lg bg-[#C6F600] text-[#090B0E] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#D4FF26] cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>立即抓拍应用</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void startCamera(facingMode === 'user' ? 'environment' : 'user')}
                      className="min-h-[42px] px-2.5 rounded-lg bg-[#191F27] border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                      aria-label="切换前后摄像头"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setMirrorView((v) => !v)}
                      className="min-h-[42px] px-2.5 rounded-lg bg-[#191F27] border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                      aria-label="镜像切换"
                    >
                      <FlipHorizontal2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="min-h-[42px] px-2.5 rounded-lg bg-[#191F27] border border-white/10 text-slate-400 hover:text-red-300 cursor-pointer"
                      aria-label="关闭摄像头"
                    >
                      <CameraOff className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => void startCamera(facingMode)}
                      disabled={cameraLoading}
                      className="flex-1 min-h-[42px] px-3 rounded-lg bg-[#C6F600] text-[#090B0E] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#D4FF26] cursor-pointer"
                    >
                      {cameraLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Camera className="w-4 h-4" />
                      )}
                      <span>摄像头拍摄</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex-1 min-h-[42px] px-3 rounded-lg bg-[#191F27] border border-white/10 text-xs font-semibold text-white hover:border-[#C6F600]/45 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>相册导入</span>
                    </button>
                    {((captureTarget === 'avatar' && profile.avatarDataUrl) ||
                      (captureTarget === 'body' && profile.bodyPhotoDataUrl)) && (
                      <button
                        type="button"
                        onClick={() => {
                          if (captureTarget === 'avatar') {
                            onUpdateProfile({ ...profile, avatarDataUrl: undefined });
                            onNotify('已清除自定义头像');
                          } else {
                            onUpdateProfile({ ...profile, bodyPhotoDataUrl: undefined });
                            onNotify('已清除体态基线照');
                          }
                        }}
                        aria-label="清除照片"
                        className="min-w-[42px] min-h-[42px] rounded-lg bg-[#191F27] border border-white/10 text-slate-400 hover:text-red-400 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Complexion & Baseline Build Controls */}
            <div className="rounded-xl border border-white/8 bg-[#191F27] p-3.5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">示范人偶肤色模式</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProfile({
                      ...profile,
                      useCustomSkinTone: !profile.useCustomSkinTone,
                    })
                  }
                  className={`min-h-[30px] px-2.5 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                    profile.useCustomSkinTone
                      ? 'bg-[#C6F600]/15 border-[#C6F600]/50 text-[#C6F600]'
                      : 'bg-[#12161C] border-white/10 text-slate-300'
                  }`}
                >
                  {profile.useCustomSkinTone ? '已同步自然肤色' : '暗黑雕塑质感'}
                </button>
              </div>

              {profile.useCustomSkinTone && (
                <div className="flex items-center gap-2">
                  {SKIN_PRESETS.map((tone) => (
                    <button
                      key={tone.hex}
                      type="button"
                      onClick={() =>
                        onUpdateProfile({
                          ...profile,
                          skinToneHex: tone.hex,
                          useCustomSkinTone: true,
                        })
                      }
                      className={`flex-1 py-1.5 px-2 rounded-lg border text-[11px] flex items-center justify-center gap-1.5 cursor-pointer ${
                        profile.skinToneHex.toLowerCase() === tone.hex.toLowerCase()
                          ? 'border-[#C6F600] bg-[#12161C] text-white'
                          : 'border-white/8 bg-[#12161C]/60 text-slate-400'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0 border border-white/20"
                        style={{ backgroundColor: tone.hex }}
                      />
                      <span className="truncate">{tone.label}</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-1.5 pt-2 border-t border-white/6">
                <span className="text-xs font-semibold text-white">初始体型基线</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {BUILD_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => onUpdateProfile({ ...profile, baseBuild: opt.key })}
                      className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                        profile.baseBuild === opt.key
                          ? 'bg-[#12161C] border-[#C6F600]/60 text-[#C6F600]'
                          : 'bg-[#12161C]/60 border-white/8 text-slate-300 hover:border-white/20'
                      }`}
                    >
                      <div className="text-xs font-semibold">{opt.label}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{opt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="text-[11px] text-slate-500">
                隐私说明：所有照片仅保存在本设备浏览器本地，绝不上传云端。
              </div>
            </div>
          </div>

          {/* Right Column: Live Animated Physique Evolution Preview */}
          <div className="lg:col-span-7 space-y-4">
            {/* Real Progress Summary Banner */}
            <div className="rounded-xl border border-white/10 bg-[#191F27] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Sparkles className="w-3.5 h-3.5 text-[#C6F600]" />
                    <span>坚持训练体格成长系统</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      已打卡 {realPhysique.totalSessions} 次 / {realPhysique.totalVolume.toLocaleString()}kg
                    </span>
                  </div>
                  <div className="mt-1 flex items-baseline gap-2.5">
                    <span className="text-lg font-bold text-white">
                      当前真实形态：Lv.{realPhysique.levelNumber} {realPhysique.title}
                    </span>
                    {isPreviewMode && (
                      <span className="text-xs font-semibold text-amber-300">
                        （正在预览 Lv.{physique.levelNumber} {physique.title}）
                      </span>
                    )}
                  </div>
                </div>
                {isPreviewMode && (
                  <button
                    type="button"
                    onClick={() => onUpdateProfile({ ...profile, previewTierOverride: null })}
                    className="min-h-[34px] px-3 rounded-lg bg-[#12161C] border border-white/12 text-xs text-[#C6F600] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>恢复真实形态</span>
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="h-2 w-full rounded-full bg-[#090B0E] overflow-hidden">
                  <div
                    className="h-full bg-[#C6F600] transition-transform duration-300 origin-left"
                    style={{ transform: `scaleX(${Math.max(0.04, realPhysique.nextTierProgress)})` }}
                  />
                </div>
                <p className="text-xs text-slate-400">{realPhysique.nextTierHint}</p>
              </div>

              {/* Interactive Tier Preview Stepper (Lv.1 -> Lv.5) */}
              <div className="pt-2 border-t border-white/8 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200">点击预览坚持训练后的体型蜕变</span>
                  <span className="font-mono tabular-nums text-[#C6F600]">
                    围度 ×{physique.muscleScale.toFixed(2)} · 线条 {Math.round(physique.definition * 100)}%
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {PHYSIQUE_TIERS.map((tier, idx) => {
                    const isSelected = physique.tierIndex === idx;
                    const isUnlocked = idx <= realPhysique.tierIndex;
                    return (
                      <button
                        key={tier.level}
                        type="button"
                        onClick={() =>
                          onUpdateProfile({
                            ...profile,
                            previewTierOverride: idx === realPhysique.tierIndex ? null : idx,
                          })
                        }
                        className={`p-2 rounded-lg border text-center transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#C6F600] border-[#C6F600] text-[#090B0E]'
                            : isUnlocked
                              ? 'bg-[#12161C] border-[#C6F600]/30 text-white hover:border-[#C6F600]'
                              : 'bg-[#12161C]/70 border-white/8 text-slate-400 hover:text-white'
                        }`}
                      >
                        <div className="font-mono tabular-nums text-xs font-bold">Lv.{tier.level}</div>
                        <div className="text-[10px] truncate mt-0.5">{tier.title}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Live Animator Showing User Face + Current/Previewed Physique */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300">实时动作示范效果预览</span>
                <div className="flex items-center gap-1">
                  {PREVIEW_EXERCISES.map((ex, i) => (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => setPreviewExIdx(i)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                        previewExIdx === i
                          ? 'bg-[#C6F600] text-[#090B0E] font-semibold'
                          : 'bg-[#191F27] text-slate-400 hover:text-white'
                      }`}
                    >
                      {ex.name.replace(/平板杠铃|杠铃|站姿杠铃/, '')}
                    </button>
                  ))}
                </div>
              </div>
              <BiomechanicalAnimator exercise={previewExercise} compact hideAvatarButton />
            </div>

            {/* Per-Muscle Cumulative Working Sets Balance */}
            <div className="rounded-xl border border-white/8 bg-[#0D1117] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-300">各肌群累计有效正式组</span>
                <span className="text-[11px] text-slate-500">持续打卡驱动各部位均衡成长</span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {muscleList.map((m) => {
                  const sets = realPhysique.muscleSets[m];
                  const pct = Math.min(100, Math.round((sets / maxMuscleSets) * 100));
                  return (
                    <div key={m} className="rounded-lg bg-[#12161C] border border-white/6 p-2 text-center">
                      <div className="text-[11px] text-slate-400">{MUSCLE_LABELS[m]}</div>
                      <div className="font-mono tabular-nums text-sm font-bold text-white mt-0.5">
                        {sets}
                      </div>
                      <div className="mt-1.5 h-1 rounded-full bg-[#191F27] overflow-hidden">
                        <div
                          className="h-full bg-[#C6F600] origin-left"
                          style={{ transform: `scaleX(${Math.max(0.08, pct / 100)})` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

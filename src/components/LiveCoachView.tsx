import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CameraOff,
  CheckCircle2,
  Circle,
  Compass,
  Download,
  FlipHorizontal2,
  Grid2x2,
  Loader2,
  Play,
  Radio,
  RefreshCw,
  Sparkles,
  Square,
  Timer,
  Trash2,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { getRecommendedCameraAngle, MUSCLE_LABELS } from '../data/exercises';
import {
  ActiveSession,
  CoachAnalysisResult,
  CoachFeedbackEntry,
  CoachPostureStatus,
  Exercise,
  MuscleGroup,
} from '../types/fitness';
import { gymMusicEngine } from '../utils/musicEngine';
import { playCountdownBeep } from '../utils/storage';
import { BiomechanicalAnimator } from './BiomechanicalAnimator';

interface LiveCoachViewProps {
  allExercises: Exercise[];
  exerciseMap: Record<string, Exercise>;
  initialExerciseId?: string | null;
  activeSession?: ActiveSession | null;
  onReturnToWorkout?: () => void;
  onSelectExerciseId?: (exerciseId: string) => void;
  onOpenExerciseGuide: (exercise: Exercise) => void;
}

const MUSCLE_ORDER: MuscleGroup[] = ['chest', 'back', 'legs', 'shoulders', 'arms', 'core'];

const STATUS_META: Record<
  CoachPostureStatus,
  { label: string; colorClass: string; bgClass: string; borderClass: string }
> = {
  good: {
    label: '动作标准',
    colorClass: 'text-[#C6F600]',
    bgClass: 'bg-[#C6F600]/10',
    borderClass: 'border-[#C6F600]/30',
  },
  adjust: {
    label: '建议微调',
    colorClass: 'text-amber-300',
    bgClass: 'bg-amber-400/10',
    borderClass: 'border-amber-400/30',
  },
  warning: {
    label: '注意代偿风险',
    colorClass: 'text-red-300',
    bgClass: 'bg-red-500/10',
    borderClass: 'border-red-500/30',
  },
  not_visible: {
    label: '请调整机位',
    colorClass: 'text-slate-300',
    bgClass: 'bg-white/5',
    borderClass: 'border-white/15',
  },
};

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function pickSupportedRecorderMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4',
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export const LiveCoachView: React.FC<LiveCoachViewProps> = ({
  allExercises,
  exerciseMap,
  initialExerciseId,
  activeSession,
  onReturnToWorkout,
  onSelectExerciseId,
  onOpenExerciseGuide,
}) => {
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>(
    initialExerciseId && exerciseMap[initialExerciseId]
      ? initialExerciseId
      : allExercises[0].id
  );

  useEffect(() => {
    if (initialExerciseId && exerciseMap[initialExerciseId]) {
      setSelectedExerciseId(initialExerciseId);
    }
  }, [initialExerciseId, exerciseMap]);

  const exercise = exerciseMap[selectedExerciseId] ?? allExercises[0];
  const cameraAngleHint = useMemo(() => getRecommendedCameraAngle(exercise), [exercise]);

  // Network / Offline detection (helpful in standalone Android APK or gym basement)
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Camera state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [mirrorView, setMirrorView] = useState(true);
  const [showGuideGrid, setShowGuideGrid] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Solo 5-second delay countdown state
  const [delay5sEnabled, setDelay5sEnabled] = useState(true);
  const [countdownSec, setCountdownSec] = useState<number | null>(null);
  const [pendingAction, setPendingAction] = useState<'record' | 'analyze' | null>(null);

  // Recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);
  const [recordedMime, setRecordedMime] = useState<string>('video/webm');

  // AI Coach state (3-frame sequential capture)
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [captureStatusText, setCaptureStatusText] = useState<string>('');
  const [autoCoach, setAutoCoach] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [coachError, setCoachError] = useState<string | null>(null);
  const [latestFeedback, setLatestFeedback] = useState<CoachFeedbackEntry | null>(null);
  const [feedbackHistory, setFeedbackHistory] = useState<CoachFeedbackEntry[]>([]);
  const [showReferenceAnim, setShowReferenceAnim] = useState(false);

  // Refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const analyzingRef = useRef(false);
  const recordedUrlRef = useRef<string | null>(null);
  const duckFallbackTimerRef = useRef<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);

  const groupedExercises = useMemo(() => {
    return MUSCLE_ORDER.map((group) => ({
      group,
      label: MUSCLE_LABELS[group],
      items: allExercises.filter((ex) => ex.muscleGroup === group),
    })).filter((g) => g.items.length > 0);
  }, [allExercises]);

  const clearDuckTimer = useCallback(() => {
    if (duckFallbackTimerRef.current !== null) {
      window.clearTimeout(duckFallbackTimerRef.current);
      duckFallbackTimerRef.current = null;
    }
  }, []);

  /** Speak Chinese coaching cue with automatic background music ducking */
  const speakCue = useCallback(
    (text: string, force = false) => {
      if (!force && !voiceEnabled) return;
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      const trimmed = text.trim();
      if (!trimmed) return;
      try {
        window.speechSynthesis.cancel();
        clearDuckTimer();
        const utterance = new SpeechSynthesisUtterance(trimmed);
        utterance.lang = 'zh-CN';
        utterance.rate = 1.05;
        utterance.pitch = 1.0;

        const restoreAudio = () => {
          clearDuckTimer();
          gymMusicEngine.setDucking(false);
        };

        utterance.onstart = () => {
          gymMusicEngine.setDucking(true, 0.18);
        };
        utterance.onend = restoreAudio;
        utterance.onerror = restoreAudio;

        // Safety fallback in case browser speechSynthesis misses onend
        gymMusicEngine.setDucking(true, 0.18);
        duckFallbackTimerRef.current = window.setTimeout(restoreAudio, 7000);
        window.speechSynthesis.speak(utterance);
      } catch {
        gymMusicEngine.setDucking(false);
      }
    },
    [voiceEnabled, clearDuckTimer]
  );

  const cancelCountdown = useCallback(() => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setCountdownSec(null);
    setPendingAction(null);
  }, []);

  const stopStream = useCallback(() => {
    cancelCountdown();
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setIsRecording(false);
    setAutoCoach(false);
  }, [cancelCountdown]);

  const startCamera = useCallback(
    async (targetFacing: 'user' | 'environment' = facingMode) => {
      setCameraError(null);
      setCoachError(null);

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraError('当前浏览器环境不支持摄像头调用，请使用现代浏览器或在 HTTPS 环境下打开。');
        return;
      }

      setCameraLoading(true);
      try {
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: targetFacing },
            width: { ideal: 1280 },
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
      } catch (err: unknown) {
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setCameraError('未获得摄像头权限，请在浏览器地址栏或系统设置中允许摄像头访问后重试。');
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setCameraError('未检测到可用摄像头设备，请确认设备已连接摄像头。');
        } else {
          setCameraError('无法开启摄像头，请检查是否被其他应用占用后重试。');
        }
        setCameraActive(false);
      } finally {
        setCameraLoading(false);
      }
    },
    [facingMode]
  );

  useEffect(() => {
    return () => {
      stopStream();
      clearDuckTimer();
      gymMusicEngine.setDucking(false);
      if (recordedUrlRef.current) {
        URL.revokeObjectURL(recordedUrlRef.current);
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [stopStream, clearDuckTimer]);

  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecordingSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  const handleToggleCamera = () => {
    if (cameraActive) {
      stopStream();
    } else {
      void startCamera(facingMode);
    }
  };

  const handleSwitchCamera = () => {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    if (cameraActive) {
      void startCamera(nextFacing);
    } else {
      setFacingMode(nextFacing);
      setMirrorView(nextFacing === 'user');
    }
  };

  const startRecordingNow = useCallback(() => {
    if (!cameraActive || !streamRef.current) return;

    if (typeof MediaRecorder === 'undefined') {
      setCameraError('当前浏览器暂不支持本地视频录制功能。');
      return;
    }

    try {
      const mimeType = pickSupportedRecorderMime();
      const recorder = mimeType
        ? new MediaRecorder(streamRef.current, { mimeType })
        : new MediaRecorder(streamRef.current);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const finalMime = recorder.mimeType || mimeType || 'video/webm';
        const blob = new Blob(chunksRef.current, { type: finalMime });
        if (blob.size > 0) {
          if (recordedUrlRef.current) {
            URL.revokeObjectURL(recordedUrlRef.current);
          }
          const url = URL.createObjectURL(blob);
          recordedUrlRef.current = url;
          setRecordedMime(finalMime);
          setRecordedVideoUrl(url);
        }
        chunksRef.current = [];
        setIsRecording(false);
      };

      recorderRef.current = recorder;
      setRecordingSec(0);
      recorder.start(500);
      setIsRecording(true);
    } catch {
      setCameraError('启动本地录像失败，请稍后重试。');
    }
  }, [cameraActive]);

  /** Helper: grab one compressed JPEG base64 frame from the active video element */
  const grabSingleFrameBase64 = useCallback((): string | null => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || video.videoWidth === 0) return null;
    const targetWidth = Math.min(540, video.videoWidth);
    const scale = targetWidth / video.videoWidth;
    const targetHeight = Math.max(1, Math.round(video.videoHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    if (mirrorView) {
      ctx.translate(targetWidth, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.74);
    return dataUrl.split(',')[1] || null;
  }, [mirrorView]);

  /** Capture a 3-frame dynamic sequence (~1.1s span) and request AI biomechanical critique */
  const captureAndAnalyze = useCallback(async () => {
    if (analyzingRef.current) return;
    if (!cameraActive || !videoRef.current || videoRef.current.readyState < 2) return;

    if (!isOnline) {
      setCoachError('当前设备处于离线状态：本地录像与回放仍可正常使用，在线 AI 姿态分析需联网后重试。');
      setAutoCoach(false);
      return;
    }

    analyzingRef.current = true;
    setIsAnalyzing(true);
    setCoachError(null);

    try {
      const frames: Array<{ imageBase64: string; mimeType: string; label: string }> = [];
      const labels = ['第1帧·起始/前半程', '第2帧·中段/底部', '第3帧·发力/后半程'];

      for (let i = 0; i < 3; i++) {
        if (!streamRef.current) break;
        setCaptureStatusText(`采样轨迹 ${i + 1}/3...`);
        const base64 = grabSingleFrameBase64();
        if (base64) {
          frames.push({ imageBase64: base64, mimeType: 'image/jpeg', label: labels[i] });
        }
        if (i < 2) {
          await waitMs(550);
        }
      }

      if (frames.length === 0) {
        throw new Error('未能采集到有效摄像头画面帧，请确认摄像头处于开启状态。');
      }

      setCaptureStatusText('AI 教练分析动作轨迹中...');

      const res = await fetch('/api/coach/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          frames,
          exerciseName: exercise.name,
          englishName: exercise.englishName,
          cameraAngleHint,
          primaryMuscles: exercise.primaryMuscles,
          keyCues: [...exercise.setup.slice(0, 2), ...exercise.execution.slice(0, 3)],
          commonMistakes: exercise.mistakes.map((m) => `${m.wrong} -> ${m.fix}`),
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          '当前为纯本地离线运行环境（如独立 APK），本地录像与复盘可照常使用；AI 实时姿态分析需要连接在线服务端。'
        );
      }

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof payload?.error === 'string' && payload.error
            ? payload.error
            : `教练分析请求失败 (${res.status})`
        );
      }

      const result = payload as CoachAnalysisResult;
      const entry: CoachFeedbackEntry = {
        ...result,
        id: `coach-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-CN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        exerciseId: exercise.id,
        exerciseName: exercise.name,
        frameCount: frames.length,
      };

      setLatestFeedback(entry);
      setFeedbackHistory((prev) => [entry, ...prev].slice(0, 8));
      if (entry.voiceCue) {
        speakCue(entry.voiceCue);
      }
    } catch (err: unknown) {
      const rawMsg = err instanceof Error ? err.message : '';
      const msg =
        rawMsg.includes('Failed to fetch') || rawMsg.includes('NetworkError')
          ? '无法连接到在线私教服务（离线或独立安装包环境）。本地摄像头录像与回放仍可正常使用。'
          : rawMsg || '分析画面失败，请稍后重试。';
      setCoachError(msg);
      setAutoCoach(false);
    } finally {
      analyzingRef.current = false;
      setIsAnalyzing(false);
      setCaptureStatusText('');
    }
  }, [cameraActive, exercise, cameraAngleHint, grabSingleFrameBase64, isOnline, speakCue]);

  /** Trigger a 5-second solo countdown before starting recording or 3-frame analysis */
  const runWithOptionalCountdown = useCallback(
    (action: 'record' | 'analyze') => {
      if (!delay5sEnabled) {
        if (action === 'record') startRecordingNow();
        else void captureAndAnalyze();
        return;
      }
      cancelCountdown();
      setPendingAction(action);
      setCountdownSec(5);
      playCountdownBeep(false);

      let remaining = 5;
      countdownTimerRef.current = window.setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          cancelCountdown();
          playCountdownBeep(true);
          if (action === 'record') startRecordingNow();
          else void captureAndAnalyze();
        } else {
          setCountdownSec(remaining);
          playCountdownBeep(false);
        }
      }, 1000);
    },
    [delay5sEnabled, cancelCountdown, startRecordingNow, captureAndAnalyze]
  );

  const handleToggleRecording = () => {
    if (!cameraActive || !streamRef.current) return;
    if (countdownSec !== null) {
      cancelCountdown();
      return;
    }
    if (isRecording && recorderRef.current) {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
      setIsRecording(false);
      return;
    }
    runWithOptionalCountdown('record');
  };

  const handleAnalyzeClick = () => {
    if (!cameraActive || isAnalyzing) return;
    if (countdownSec !== null) {
      cancelCountdown();
      return;
    }
    runWithOptionalCountdown('analyze');
  };

  // Real-time auto-coaching loop every 7 seconds when enabled
  useEffect(() => {
    if (!autoCoach || !cameraActive) return;
    void captureAndAnalyze();
    const id = window.setInterval(() => {
      void captureAndAnalyze();
    }, 7000);
    return () => window.clearInterval(id);
  }, [autoCoach, cameraActive, captureAndAnalyze]);

  const handleDownloadRecording = () => {
    if (!recordedVideoUrl) return;
    const ext = recordedMime.includes('mp4') ? 'mp4' : 'webm';
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    const a = document.createElement('a');
    a.href = recordedVideoUrl;
    a.download = `ironlog-${exercise.id}-${stamp}.${ext}`;
    a.click();
  };

  const handleClearRecording = () => {
    if (recordedUrlRef.current) {
      URL.revokeObjectURL(recordedUrlRef.current);
      recordedUrlRef.current = null;
    }
    setRecordedVideoUrl(null);
  };

  const handleExerciseChange = (newId: string) => {
    setSelectedExerciseId(newId);
    onSelectExerciseId?.(newId);
    setCoachError(null);
  };

  const statusMeta = latestFeedback
    ? STATUS_META[latestFeedback.postureStatus] ?? STATUS_META.adjust
    : null;

  return (
    <div className="space-y-4">
      {/* Slim Quick-Return Banner when an Active Workout is in Progress */}
      {activeSession && onReturnToWorkout && (
        <div className="rounded-xl border border-[#C6F600]/35 bg-[#C6F600]/8 px-3.5 py-2.5 flex items-center justify-between gap-3">
          <div className="min-w-0 text-xs text-slate-200 truncate">
            <span className="text-[#C6F600] font-semibold">跟练进行中</span>
            <span className="mx-1.5 text-slate-500">·</span>
            <span>{activeSession.title}</span>
          </div>
          <button
            type="button"
            onClick={onReturnToWorkout}
            className="min-h-[36px] px-3 rounded-lg bg-[#C6F600] text-[#090B0E] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#D4FF26] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>返回继续打卡</span>
          </button>
        </div>
      )}

      {/* Offline Mode Hint */}
      {!isOnline && (
        <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-amber-200">
          <WifiOff className="w-4 h-4 text-amber-300 shrink-0" />
          <span>当前离线模式：摄像头本地录像与复盘可照常使用；在线 AI 姿态分析需联网后启用。</span>
        </div>
      )}

      {/* Compact Top Exercise Selector & Recommended Camera Angle */}
      <section className="rounded-xl border border-white/10 bg-[#12161C] p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <label
              htmlFor="coach-exercise-select"
              className="block text-[11px] font-medium text-slate-400 mb-1"
            >
              当前指导动作 · 3 帧连续轨迹诊断 · 录像仅存本地
            </label>
            <select
              id="coach-exercise-select"
              value={exercise.id}
              onChange={(e) => handleExerciseChange(e.target.value)}
              className="w-full sm:max-w-md min-h-[44px] px-3 py-2 rounded-lg bg-[#090B0E] border border-white/12 text-sm font-medium text-white focus:outline-none focus:border-[#C6F600]/60"
            >
              {groupedExercises.map((grp) => (
                <optgroup key={grp.group} label={grp.label}>
                  {grp.items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}（{item.primaryMuscles.slice(0, 2).join('/')}）
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowReferenceAnim((v) => !v)}
              className={`min-h-[44px] px-3.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                showReferenceAnim
                  ? 'bg-[#191F27] border-[#C6F600]/50 text-[#C6F600]'
                  : 'bg-[#090B0E] border-white/10 text-slate-200 hover:bg-[#191F27]'
              }`}
            >
              {showReferenceAnim ? '收起标准动画' : '对照标准动画'}
            </button>
            <button
              type="button"
              onClick={() => onOpenExerciseGuide(exercise)}
              className="min-h-[44px] px-3.5 rounded-lg border border-white/10 bg-[#090B0E] text-xs font-medium text-slate-200 hover:bg-[#191F27] transition-colors whitespace-nowrap cursor-pointer"
            >
              动作详解
            </button>
          </div>
        </div>

        {/* Recommended Camera Placement Hint per Exercise */}
        <div className="flex items-start gap-2 rounded-lg bg-[#090B0E] border border-white/6 px-3 py-2 text-xs text-slate-300">
          <Compass className="w-3.5 h-3.5 text-[#C6F600] shrink-0 mt-0.5" />
          <span>
            <strong className="text-white font-semibold">推荐机位：</strong>
            {cameraAngleHint}
          </span>
        </div>

        {showReferenceAnim && (
          <div className="pt-2 border-t border-white/8">
            <BiomechanicalAnimator exercise={exercise} compact />
          </div>
        )}
      </section>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Live Viewfinder + Recording Controls */}
        <div className="lg:col-span-7 space-y-3">
          <div className="rounded-xl border border-white/10 bg-[#0D1117] overflow-hidden">
            <div className="relative aspect-[4/3] sm:aspect-video w-full bg-[#090B0E] flex items-center justify-center overflow-hidden">
              <video
                ref={videoRef}
                playsInline
                muted
                className={`w-full h-full object-cover ${mirrorView ? '-scale-x-100' : ''} ${
                  cameraActive ? 'block' : 'hidden'
                }`}
              />

              {/* Idle State */}
              {!cameraActive && (
                <div className="px-6 py-8 text-center max-w-sm">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-[#12161C] border border-white/10 flex items-center justify-center text-[#C6F600]">
                    <Camera className="w-7 h-7" />
                  </div>
                  <h2 className="mt-4 text-base font-semibold text-white">
                    3 帧轨迹私教 · 实时录像
                  </h2>
                  <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                    {cameraAngleHint}。已默认开启 5 秒自拍倒计时，方便你放好手机后从容就位。
                  </p>
                  <button
                    type="button"
                    onClick={() => void startCamera(facingMode)}
                    disabled={cameraLoading}
                    className="mt-5 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#C6F600] text-[#090B0E] text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#D4FF26] transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {cameraLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>正在开启摄像头...</span>
                      </>
                    ) : (
                      <>
                        <Camera className="w-4 h-4" />
                        <span>开启摄像头</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* 5-Second Solo Countdown Overlay */}
              {cameraActive && countdownSec !== null && (
                <div className="absolute inset-0 z-20 bg-black/55 backdrop-blur-[2px] flex flex-col items-center justify-center gap-3">
                  <div className="font-mono tabular-nums text-7xl font-bold text-[#C6F600] drop-shadow">
                    {countdownSec}
                  </div>
                  <div className="text-xs font-medium text-white">
                    {pendingAction === 'record' ? '即将开始录像，请走到器械就位' : '即将连续采集 3 帧动作，请准备发力'}
                  </div>
                  <button
                    type="button"
                    onClick={cancelCountdown}
                    className="min-h-[38px] px-4 rounded-lg bg-[#191F27] border border-white/15 text-xs text-slate-200 hover:text-white cursor-pointer"
                  >
                    取消倒计时
                  </button>
                </div>
              )}

              {/* Posture Alignment Grid */}
              {cameraActive && showGuideGrid && (
                <div className="pointer-events-none absolute inset-0">
                  <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 border-l border-dashed border-[#C6F600]/35" />
                  <div className="absolute inset-x-0 top-1/3 border-t border-white/15" />
                  <div className="absolute inset-x-0 top-2/3 border-t border-white/15" />
                </div>
              )}

              {/* Live Overlay Indicators */}
              {cameraActive && (
                <>
                  <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
                    {isRecording && (
                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-600/90 text-white text-xs font-mono tabular-nums font-semibold">
                        <Circle className="w-2.5 h-2.5 fill-white" />
                        <span>REC {formatDuration(recordingSec)}</span>
                      </div>
                    )}
                    {autoCoach && (
                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#090B0E]/85 border border-[#C6F600]/40 text-[#C6F600] text-xs font-medium">
                        <Radio className="w-3.5 h-3.5" />
                        <span>连续巡检中</span>
                      </div>
                    )}
                    {isAnalyzing && captureStatusText && (
                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#090B0E]/85 border border-white/15 text-white text-xs font-medium">
                        <Loader2 className="w-3.5 h-3.5 text-[#C6F600] animate-spin" />
                        <span>{captureStatusText}</span>
                      </div>
                    )}
                  </div>

                  {latestFeedback && (
                    <div className="absolute bottom-3 left-3 right-3 rounded-lg bg-[#090B0E]/85 backdrop-blur-sm border border-white/12 px-3 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-[11px]">
                          <span className={`font-semibold ${statusMeta?.colorClass}`}>
                            {statusMeta?.label}
                          </span>
                          {latestFeedback.score > 0 && (
                            <span className="font-mono tabular-nums text-slate-300">
                              {latestFeedback.score} 分
                            </span>
                          )}
                          {latestFeedback.frameCount && latestFeedback.frameCount > 1 && (
                            <span className="text-slate-400">· {latestFeedback.frameCount} 帧轨迹</span>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm font-medium text-white truncate">
                          {latestFeedback.headline}
                        </p>
                      </div>
                      {isAnalyzing && (
                        <Loader2 className="w-4 h-4 text-[#C6F600] animate-spin shrink-0" />
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {cameraError && (
              <div className="px-4 py-3 bg-red-500/10 border-t border-red-500/25 flex items-start gap-2.5 text-xs text-red-200">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{cameraError}</span>
              </div>
            )}

            {/* Action Bar */}
            <div className="p-3 bg-[#12161C] border-t border-white/8 space-y-2.5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={handleToggleRecording}
                  disabled={!cameraActive}
                  className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 cursor-pointer ${
                    isRecording
                      ? 'bg-red-500 text-white hover:bg-red-600'
                      : 'bg-[#191F27] text-white border border-white/12 hover:bg-[#222A35]'
                  }`}
                >
                  {isRecording ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>停止录像</span>
                    </>
                  ) : (
                    <>
                      <Circle className="w-3.5 h-3.5 text-red-400 fill-red-400" />
                      <span>{delay5sEnabled ? '5秒后录像' : '开始录像'}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleAnalyzeClick}
                  disabled={!cameraActive || isAnalyzing}
                  className="min-h-[44px] px-3 rounded-lg bg-[#C6F600] text-[#090B0E] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#D4FF26] transition-colors disabled:opacity-45 cursor-pointer"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{captureStatusText || '分析中...'}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>3 帧轨迹分析</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setAutoCoach((prev) => !prev)}
                  disabled={!cameraActive}
                  className={`col-span-2 sm:col-span-1 min-h-[44px] px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 cursor-pointer ${
                    autoCoach
                      ? 'bg-[#C6F600]/15 border-[#C6F600]/50 text-[#C6F600]'
                      : 'bg-[#090B0E] border-white/10 text-slate-200 hover:bg-[#191F27]'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5" />
                  <span>{autoCoach ? '停止自动巡检' : '自动巡检 (7秒)'}</span>
                </button>
              </div>

              {/* Row 2: Utility Toggles */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/6">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleToggleCamera}
                    className="min-h-[38px] px-2.5 rounded-lg bg-[#090B0E] border border-white/10 text-xs text-slate-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    {cameraActive ? (
                      <>
                        <CameraOff className="w-3.5 h-3.5" />
                        <span>关闭</span>
                      </>
                    ) : (
                      <>
                        <Camera className="w-3.5 h-3.5 text-[#C6F600]" />
                        <span>开启</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleSwitchCamera}
                    className="min-h-[38px] px-2.5 rounded-lg bg-[#090B0E] border border-white/10 text-xs text-slate-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>切换镜头</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDelay5sEnabled((v) => !v)}
                    className={`min-h-[38px] px-2.5 rounded-lg border text-xs flex items-center gap-1.5 cursor-pointer ${
                      delay5sEnabled
                        ? 'bg-[#C6F600]/12 border-[#C6F600]/35 text-[#C6F600]'
                        : 'bg-[#090B0E] border-white/10 text-slate-400'
                    }`}
                  >
                    <Timer className="w-3.5 h-3.5" />
                    <span>5秒倒计时</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMirrorView((v) => !v)}
                    className={`min-h-[38px] px-2.5 rounded-lg border text-xs flex items-center gap-1.5 cursor-pointer ${
                      mirrorView
                        ? 'bg-[#191F27] border-white/20 text-white'
                        : 'bg-[#090B0E] border-white/10 text-slate-400'
                    }`}
                  >
                    <FlipHorizontal2 className="w-3.5 h-3.5" />
                    <span>镜像</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowGuideGrid((v) => !v)}
                    className={`min-h-[38px] px-2.5 rounded-lg border text-xs flex items-center gap-1.5 cursor-pointer ${
                      showGuideGrid
                        ? 'bg-[#191F27] border-white/20 text-white'
                        : 'bg-[#090B0E] border-white/10 text-slate-400'
                    }`}
                  >
                    <Grid2x2 className="w-3.5 h-3.5" />
                    <span>参考线</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setVoiceEnabled((v) => !v)}
                  title="语音播报时将自动压低背景音乐音量"
                  className={`min-h-[38px] px-2.5 rounded-lg border text-xs flex items-center gap-1.5 cursor-pointer ${
                    voiceEnabled
                      ? 'bg-[#C6F600]/12 border-[#C6F600]/35 text-[#C6F600]'
                      : 'bg-[#090B0E] border-white/10 text-slate-400'
                  }`}
                >
                  {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  <span>语音口令</span>
                </button>
              </div>
            </div>
          </div>

          {/* Local Recorded Video Replay & Download */}
          {recordedVideoUrl && (
            <div className="rounded-xl border border-white/10 bg-[#12161C] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-medium text-white">
                  <Play className="w-3.5 h-3.5 text-[#C6F600]" />
                  <span>本地录像复盘 · {exercise.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadRecording}
                    className="min-h-[36px] px-3 rounded-lg bg-[#C6F600] text-[#090B0E] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#D4FF26] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>保存到本地</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleClearRecording}
                    className="min-h-[36px] px-2.5 rounded-lg bg-[#090B0E] border border-white/10 text-xs text-slate-400 hover:text-red-300 cursor-pointer"
                    aria-label="删除录像"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <video
                src={recordedVideoUrl}
                controls
                playsInline
                className="w-full max-h-64 rounded-lg bg-black"
              />
            </div>
          )}
        </div>

        {/* Right: Coach Feedback & Self-Check Cues */}
        <div className="lg:col-span-5 space-y-3">
          {coachError && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 flex items-start gap-2.5 text-xs text-red-200">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-red-100">实时分析暂时不可用</div>
                <p className="mt-1 leading-relaxed">{coachError}</p>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-white/10 bg-[#12161C] p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-300">私教轨迹诊断</span>
              {latestFeedback && (
                <button
                  type="button"
                  onClick={() => speakCue(latestFeedback.voiceCue, true)}
                  className="text-xs text-[#C6F600] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>播报口令</span>
                </button>
              )}
            </div>

            {latestFeedback && statusMeta ? (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold border ${statusMeta.bgClass} ${statusMeta.borderClass} ${statusMeta.colorClass}`}
                  >
                    {statusMeta.label}
                  </span>
                  <div className="text-right">
                    <span className="font-mono tabular-nums text-2xl font-bold text-white">
                      {latestFeedback.score > 0 ? latestFeedback.score : '--'}
                    </span>
                    <span className="text-xs text-slate-400 ml-1">/ 100</span>
                  </div>
                </div>

                <div className="rounded-lg bg-[#090B0E] border border-white/8 px-3.5 py-2.5">
                  <div className="text-sm font-semibold text-white">{latestFeedback.headline}</div>
                  {latestFeedback.voiceCue && (
                    <p className="mt-1 text-xs text-slate-400">
                      语音提示：「{latestFeedback.voiceCue}」
                    </p>
                  )}
                </div>

                {latestFeedback.corrections.length > 0 && (
                  <div>
                    <div className="text-xs font-semibold text-amber-300 mb-1.5">针对性纠错建议</div>
                    <ul className="space-y-1.5">
                      {latestFeedback.corrections.map((item, idx) => (
                        <li
                          key={idx}
                          className="text-xs text-slate-200 leading-relaxed flex items-start gap-2"
                        >
                          <span className="font-mono tabular-nums text-amber-400 shrink-0">
                            {idx + 1}.
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {latestFeedback.goodPoints.length > 0 && (
                  <div>
                    <div className="text-xs font-semibold text-[#C6F600] mb-1.5">动作亮点</div>
                    <ul className="space-y-1.5">
                      {latestFeedback.goodPoints.map((item, idx) => (
                        <li
                          key={idx}
                          className="text-xs text-slate-300 leading-relaxed flex items-start gap-2"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#C6F600] shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-lg bg-[#090B0E] border border-white/8 p-3.5 space-y-2">
                <div className="text-xs font-medium text-white">
                  等待采集「{exercise.name}」动作序列
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  开启摄像头后，点击「3 帧轨迹分析」将在 1.1 秒内连续采样 3 帧动态画面，评估膝踝稳定、脊柱中立与发力节奏；播报语音时会自动压低背景音乐。
                </p>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-white/10 bg-[#12161C] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-white">本动作自检要点</h3>
              <span className="text-[11px] text-slate-400">
                {exercise.primaryMuscles.join(' · ')}
              </span>
            </div>
            <ul className="space-y-1.5">
              {exercise.execution.map((step, i) => (
                <li key={i} className="text-xs text-slate-300 leading-relaxed flex items-start gap-2">
                  <span className="font-mono tabular-nums text-[#C6F600] shrink-0">0{i + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ul>
          </div>

          {feedbackHistory.length > 1 && (
            <div className="rounded-xl border border-white/10 bg-[#12161C] p-4 space-y-2.5">
              <div className="text-xs font-semibold text-slate-300">本次指导记录</div>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {feedbackHistory.slice(1).map((entry) => {
                  const meta = STATUS_META[entry.postureStatus] ?? STATUS_META.adjust;
                  return (
                    <div
                      key={entry.id}
                      className="rounded-lg bg-[#090B0E] border border-white/6 px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-[11px]">
                          <span className="font-mono tabular-nums text-slate-500">
                            {entry.timestamp}
                          </span>
                          <span className={meta.colorClass}>{meta.label}</span>
                        </div>
                        <p className="text-xs text-slate-200 truncate mt-0.5">{entry.headline}</p>
                      </div>
                      {entry.score > 0 && (
                        <span className="font-mono tabular-nums text-xs font-semibold text-slate-300 shrink-0">
                          {entry.score}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

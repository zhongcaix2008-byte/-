import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Music,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BUILTIN_TRACKS, gymMusicEngine, MusicTrack } from '../utils/musicEngine';

interface MusicPlayerProps {
  expanded: boolean;
  onExpandedChange: (next: boolean) => void;
  onPlayingChange?: (playing: boolean) => void;
  onNotify: (msg: string) => void;
}

const PREF_KEY = 'ironlog_music_pref_v1';

interface MusicPref {
  volume: number;
  trackId: string;
}

function loadMusicPref(): MusicPref {
  try {
    const raw = localStorage.getItem(PREF_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<MusicPref>;
      return {
        volume: typeof p.volume === 'number' ? Math.max(0, Math.min(1, p.volume)) : 0.45,
        trackId: typeof p.trackId === 'string' ? p.trackId : BUILTIN_TRACKS[0].id,
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return { volume: 0.45, trackId: BUILTIN_TRACKS[0].id };
}

export const MusicPlayer: React.FC<MusicPlayerProps> = ({
  expanded,
  onExpandedChange,
  onPlayingChange,
  onNotify,
}) => {
  const initialPref = useRef<MusicPref>(loadMusicPref());

  const [tracks, setTracks] = useState<MusicTrack[]>(BUILTIN_TRACKS);
  const [activeIndex, setActiveIndex] = useState<number>(() => {
    const found = BUILTIN_TRACKS.findIndex((t) => t.id === initialPref.current.trackId);
    return found >= 0 ? found : 0;
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(initialPref.current.volume);
  const [muted, setMuted] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const customUrlsRef = useRef<string[]>([]);

  const currentTrack = tracks[activeIndex] ?? tracks[0];

  useEffect(() => {
    gymMusicEngine.setVolume(volume);
    gymMusicEngine.setTrack(currentTrack);
  }, []);

  useEffect(() => {
    onPlayingChange?.(isPlaying);
  }, [isPlaying, onPlayingChange]);

  useEffect(() => {
    try {
      const persistId =
        currentTrack.kind === 'builtin' ? currentTrack.id : BUILTIN_TRACKS[0].id;
      localStorage.setItem(PREF_KEY, JSON.stringify({ volume, trackId: persistId }));
    } catch {
      // Ignore storage write errors
    }
  }, [volume, currentTrack]);

  useEffect(() => {
    return () => {
      gymMusicEngine.pause();
      customUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const handleTogglePlay = () => {
    if (isPlaying) {
      gymMusicEngine.pause();
      setIsPlaying(false);
    } else {
      gymMusicEngine.setVolume(volume);
      gymMusicEngine.setMuted(muted);
      gymMusicEngine.setTrack(currentTrack);
      gymMusicEngine.play();
      setIsPlaying(true);
    }
  };

  const handleSelectTrack = (index: number) => {
    const safeIdx = ((index % tracks.length) + tracks.length) % tracks.length;
    const nextTrack = tracks[safeIdx];
    setActiveIndex(safeIdx);
    gymMusicEngine.setTrack(nextTrack);
    if (!isPlaying) {
      gymMusicEngine.setVolume(volume);
      gymMusicEngine.setMuted(muted);
      gymMusicEngine.play();
      setIsPlaying(true);
    }
  };

  const handleVolumeChange = (nextVol: number) => {
    setVolume(nextVol);
    if (muted && nextVol > 0) {
      setMuted(false);
      gymMusicEngine.setMuted(false);
    }
    gymMusicEngine.setVolume(nextVol);
  };

  const handleToggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    gymMusicEngine.setMuted(nextMuted);
  };

  const handleImportAudio = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    customUrlsRef.current.push(url);
    const cleanName = file.name.replace(/\.[^/.]+$/, '');
    const customTrack: MusicTrack = {
      id: `local-${Date.now()}`,
      title: cleanName,
      subtitle: '本地导入音频 · 单曲循环',
      kind: 'custom',
      objectUrl: url,
    };
    const nextIndex = tracks.length;
    setTracks((prev) => [...prev, customTrack]);
    setActiveIndex(nextIndex);
    gymMusicEngine.setTrack(customTrack);
    gymMusicEngine.setVolume(volume);
    gymMusicEngine.setMuted(muted);
    gymMusicEngine.play();
    setIsPlaying(true);
    onNotify(`已加载本地背景音乐：${cleanName}`);

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        onChange={handleImportAudio}
        className="hidden"
      />

      {/* Mobile click-away backdrop when music panel is open */}
      {expanded && (
        <div
          className="md:hidden fixed inset-0 z-30 bg-black/45"
          onClick={() => onExpandedChange(false)}
          aria-hidden="true"
        />
      )}

      {/* Expanded panel: opens from mobile top-right header; opens from desktop bottom-right dock */}
      {expanded ? (
        <div
          role="region"
          aria-label="训练背景音乐控制台"
          className="fixed top-16 right-3 left-3 sm:left-auto sm:w-[332px] md:top-auto md:bottom-5 md:right-6 z-40 rounded-2xl bg-[#12161C]/96 backdrop-blur-md border border-white/12 shadow-2xl overflow-hidden"
        >
          {/* Panel Header */}
          <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Music className="w-4 h-4 text-[#C6F600] shrink-0" />
              <span className="text-xs font-semibold text-white truncate">
                训练背景音乐（语音自动避让）
              </span>
            </div>
            <button
              type="button"
              onClick={() => onExpandedChange(false)}
              aria-label="收起音乐面板"
              className="min-w-[34px] min-h-[34px] rounded-lg bg-[#191F27] text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>

          {/* Now Playing + Transport Controls */}
          <div className="p-4 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-bold text-white truncate">{currentTrack.title}</div>
                <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                  {currentTrack.subtitle}
                  {currentTrack.kind === 'builtin' ? ` · ${currentTrack.bpm} BPM` : ''}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleSelectTrack(activeIndex - 1)}
                  aria-label="上一曲"
                  className="min-w-[36px] min-h-[36px] rounded-lg bg-[#191F27] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label={isPlaying ? '暂停背景音乐' : '播放背景音乐'}
                  className="min-w-[40px] min-h-[40px] rounded-lg bg-[#C6F600] text-[#090B0E] hover:bg-[#D4FF26] flex items-center justify-center transition-colors cursor-pointer"
                >
                  {isPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectTrack(activeIndex + 1)}
                  aria-label="下一曲"
                  className="min-w-[36px] min-h-[36px] rounded-lg bg-[#191F27] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Volume Control */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? '取消静音' : '静音'}
                className="min-w-[34px] min-h-[34px] rounded-lg bg-[#191F27] text-slate-300 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                {muted || volume === 0 ? (
                  <VolumeX className="w-4 h-4 text-slate-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#C6F600]" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                aria-label="背景音乐音量"
                className="flex-1 accent-[#C6F600] h-1.5 bg-[#1F2733] rounded-lg cursor-pointer"
              />
              <span className="font-mono tabular-nums text-[11px] text-slate-400 w-8 text-right">
                {Math.round((muted ? 0 : volume) * 100)}%
              </span>
            </div>

            {/* Track Selector List */}
            <div className="space-y-1 max-h-40 overflow-y-auto pt-2 border-t border-white/8">
              {tracks.map((track, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => handleSelectTrack(idx)}
                    className={`w-full px-3 py-2 rounded-lg flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#191F27] text-[#C6F600]'
                        : 'text-slate-300 hover:bg-white/[0.03] hover:text-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{track.title}</div>
                      <div className="text-[10px] text-slate-500 truncate">{track.subtitle}</div>
                    </div>
                    <span className="font-mono tabular-nums text-[10px] text-slate-400 shrink-0">
                      {track.kind === 'builtin' ? `${track.bpm} BPM` : '本地'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Local Audio Import */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[38px] px-3 rounded-lg bg-[#191F27] border border-white/10 text-xs font-medium text-slate-200 hover:border-[#C6F600]/45 hover:text-[#C6F600] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>导入本地音乐（MP3 / WAV）</span>
            </button>
          </div>
        </div>
      ) : (
        /* Desktop-only Compact Docked Mini Controller (mobile uses header trigger so zero bottom overlap) */
        <div className="hidden md:flex fixed bottom-5 right-6 z-40 items-center gap-1 p-1 rounded-xl bg-[#12161C]/95 backdrop-blur-md border border-white/12 shadow-xl">
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={isPlaying ? '暂停背景音乐' : '播放训练背景音乐'}
            className={`min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
              isPlaying
                ? 'bg-[#C6F600] text-[#090B0E]'
                : 'bg-[#191F27] text-slate-200 hover:text-[#C6F600]'
            }`}
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onExpandedChange(true)}
            className="min-h-[40px] px-2.5 pr-3 rounded-lg hover:bg-white/[0.04] flex items-center gap-2 text-left transition-colors cursor-pointer"
          >
            <span className="flex items-end gap-[2px] h-3.5 w-3.5 shrink-0" aria-hidden="true">
              <span
                className={`w-[3px] rounded-xs bg-[#C6F600] transition-transform duration-200 ${
                  isPlaying ? 'h-full animate-bounce' : 'h-1.5 bg-slate-500'
                }`}
                style={{ animationDuration: '0.65s' }}
              />
              <span
                className={`w-[3px] rounded-xs bg-[#C6F600] transition-transform duration-200 ${
                  isPlaying ? 'h-2.5 animate-bounce' : 'h-2.5 bg-slate-500'
                }`}
                style={{ animationDuration: '0.5s', animationDelay: '0.15s' }}
              />
              <span
                className={`w-[3px] rounded-xs bg-[#C6F600] transition-transform duration-200 ${
                  isPlaying ? 'h-3 animate-bounce' : 'h-2 bg-slate-500'
                }`}
                style={{ animationDuration: '0.75s', animationDelay: '0.28s' }}
              />
            </span>
            <div className="max-w-[136px]">
              <div className="text-xs font-semibold text-white truncate">
                {currentTrack.title.split('·')[0].trim()}
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                {isPlaying ? '播放中 · 点击切歌' : '背景音乐 · 已暂停'}
              </div>
            </div>
          </button>
        </div>
      )}
    </>
  );
};

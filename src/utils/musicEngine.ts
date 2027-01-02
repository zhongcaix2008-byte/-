export interface BuiltInTrack {
  id: string;
  title: string;
  subtitle: string;
  bpm: number;
  kind: 'builtin';
}

export interface CustomAudioTrack {
  id: string;
  title: string;
  subtitle: string;
  kind: 'custom';
  objectUrl: string;
}

export type MusicTrack = BuiltInTrack | CustomAudioTrack;

export const BUILTIN_TRACKS: BuiltInTrack[] = [
  {
    id: 'iron-pulse',
    title: '重铁节拍 · Iron Pulse',
    subtitle: '力量训练驱动电音',
    bpm: 126,
    kind: 'builtin',
  },
  {
    id: 'heavy-phonk',
    title: '爆发重低音 · Heavy Phonk',
    subtitle: '大重量冲刺 808 律动',
    bpm: 138,
    kind: 'builtin',
  },
  {
    id: 'deep-focus',
    title: '专注律动 · Deep Focus',
    subtitle: '热身拉伸与排期氛围',
    bpm: 98,
    kind: 'builtin',
  },
];

// Musical note frequencies (Hz) in D minor / A minor
const NOTE: Record<string, number> = {
  D1: 36.71,
  F1: 43.65,
  G1: 49.0,
  A1: 55.0,
  Bb1: 58.27,
  C2: 65.41,
  D2: 73.42,
  E2: 82.41,
  F2: 87.31,
  G2: 98.0,
  A2: 110.0,
  Bb2: 116.54,
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  Bb3: 233.08,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
};

/**
 * Self-contained Web Audio API workout groove synthesizer + HTML5 local audio file bridge.
 * Uses lookahead scheduling on AudioContext.currentTime for rock-solid timing with zero external CDN dependencies.
 */
class GymMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private schedulerTimer: number | null = null;
  private nextNoteTime = 0;
  private currentStep = 0;
  private activeTrack: MusicTrack = BUILTIN_TRACKS[0];
  private isPlaying = false;
  private volume = 0.45;
  private muted = false;
  private duckFactor = 1;

  private audioEl: HTMLAudioElement | null = null;

  private getEffectiveVolume(): number {
    return this.muted ? 0 : Math.max(0, Math.min(1, this.volume * this.duckFactor));
  }

  private applyGain(rampSeconds = 0.05): void {
    const target = this.getEffectiveVolume();
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, rampSeconds);
    }
    if (this.audioEl) {
      this.audioEl.volume = target;
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      compressor.ratio.setValueAtTime(4, this.ctx.currentTime);
      compressor.attack.setValueAtTime(0.005, this.ctx.currentTime);
      compressor.release.setValueAtTime(0.18, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.getEffectiveVolume(), this.ctx.currentTime);

      compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.compressorNode = compressor;

      // Pre-generate 1s white noise buffer for crisp percussion
      const bufSize = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private compressorNode: DynamicsCompressorNode | null = null;

  private getOutputNode(): AudioNode | null {
    this.ensureContext();
    return this.compressorNode ?? this.masterGain;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    this.applyGain(0.04);
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyGain(0.03);
  }

  /** Smoothly lower background music while AI coach voice cues or timer chimes play */
  public setDucking(active: boolean, factor = 0.2): void {
    this.duckFactor = active ? Math.max(0.05, Math.min(1, factor)) : 1;
    this.applyGain(active ? 0.06 : 0.14);
  }

  public setTrack(track: MusicTrack): void {
    const wasPlaying = this.isPlaying;
    this.stopInternal();
    this.activeTrack = track;
    if (wasPlaying) {
      this.play();
    }
  }

  public play(): void {
    if (this.isPlaying) return;
    this.isPlaying = true;

    if (this.activeTrack.kind === 'custom') {
      if (!this.audioEl) {
        this.audioEl = new Audio();
        this.audioEl.loop = true;
      }
      if (this.audioEl.src !== this.activeTrack.objectUrl) {
        this.audioEl.src = this.activeTrack.objectUrl;
      }
      this.audioEl.volume = this.getEffectiveVolume();
      this.audioEl.play().catch(() => {
        this.isPlaying = false;
      });
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) {
      this.isPlaying = false;
      return;
    }

    this.currentStep = 0;
    this.nextNoteTime = ctx.currentTime + 0.05;
    this.schedulerTimer = window.setInterval(() => this.scheduler(), 25);
  }

  public pause(): void {
    this.stopInternal();
  }

  private stopInternal(): void {
    this.isPlaying = false;
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.audioEl) {
      this.audioEl.pause();
    }
  }

  private scheduler(): void {
    if (!this.ctx || !this.isPlaying || this.activeTrack.kind !== 'builtin') return;
    const lookahead = 0.12;
    const secondsPer16th = 60 / this.activeTrack.bpm / 4;

    while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
      this.scheduleStep(this.activeTrack.id, this.currentStep, this.nextNoteTime);
      this.nextNoteTime += secondsPer16th;
      this.currentStep = (this.currentStep + 1) % 32;
    }
  }

  private scheduleStep(trackId: string, step: number, time: number): void {
    const stepInBar = step % 16;
    const bar = Math.floor(step / 16);

    if (trackId === 'iron-pulse') {
      // Driving 126 BPM Dark Electro-Gym House
      if (stepInBar % 4 === 0) this.triggerKick(time, 0.72, 138, 44);
      if (stepInBar === 4 || stepInBar === 12) this.triggerSnare(time, 0.26);
      if (stepInBar % 2 === 1) this.triggerHiHat(time, stepInBar % 4 === 3 ? 0.12 : 0.07, 0.045);

      // Rolling D-minor dark synth bassline
      const bassBar0: Record<number, number> = {
        0: NOTE.D2,
        2: NOTE.D2,
        3: NOTE.F2,
        6: NOTE.D2,
        8: NOTE.A1,
        10: NOTE.C2,
        12: NOTE.D2,
        14: NOTE.G2,
      };
      const bassBar1: Record<number, number> = {
        0: NOTE.Bb1,
        2: NOTE.Bb1,
        4: NOTE.C2,
        6: NOTE.D2,
        8: NOTE.A1,
        10: NOTE.A1,
        12: NOTE.C2,
        14: NOTE.A1,
      };
      const note = bar === 0 ? bassBar0[stepInBar] : bassBar1[stepInBar];
      if (note) {
        this.triggerBass(time, note, 0.19, 0.22, 620);
      }

      // Atmospheric dark chord stab on bar downbeats & syncopation
      if (stepInBar === 0 || stepInBar === 10) {
        const chord =
          bar === 0
            ? [NOTE.D3, NOTE.F3, NOTE.A3]
            : [NOTE.Bb2, NOTE.D3, NOTE.F3];
        this.triggerPadChord(time, chord, 0.07, 0.42, 1150);
      }
      return;
    }

    if (trackId === 'heavy-phonk') {
      // 138 BPM Gym Phonk / Trap (Half-time heavy groove)
      if (
        stepInBar === 0 ||
        stepInBar === 3 ||
        stepInBar === 10 ||
        (bar === 1 && stepInBar === 14)
      ) {
        this.triggerKick(time, 0.85, 160, 38);
      }
      if (stepInBar === 8) {
        this.triggerSnare(time, 0.36);
      }
      // Crisp trap hi-hat pattern with occasional roll
      if (stepInBar % 2 === 0 || (bar === 1 && stepInBar >= 12)) {
        this.triggerHiHat(time, stepInBar % 4 === 0 ? 0.1 : 0.06, 0.035);
      }
      // Deep 808 Sub-bass
      const subMap: Record<number, number> =
        bar === 0
          ? { 0: NOTE.D2, 10: NOTE.F2 }
          : { 0: NOTE.Bb1, 10: NOTE.A1 };
      if (subMap[stepInBar]) {
        this.triggerSub808(time, subMap[stepInBar], 0.36, 0.52);
      }
      // Dark metallic bell/lead riff
      const leadNotes: Record<number, number> =
        bar === 0
          ? { 0: NOTE.D4, 3: NOTE.F4, 6: NOTE.E4, 10: NOTE.D4, 14: NOTE.A3 }
          : { 0: NOTE.D4, 3: NOTE.G4, 6: NOTE.F4, 10: NOTE.E4, 14: NOTE.C4 };
      if (leadNotes[stepInBar]) {
        this.triggerPluck(time, leadNotes[stepInBar], 0.1, 0.18);
      }
      return;
    }

    // deep-focus: 98 BPM Warm Dark Lo-Fi / Focus Rhythm
    if (stepInBar === 0 || stepInBar === 10) {
      this.triggerKick(time, 0.52, 115, 46);
    }
    if (stepInBar === 4 || stepInBar === 12) {
      this.triggerSnare(time, 0.14);
    }
    if (stepInBar % 2 === 0) {
      this.triggerHiHat(time, 0.045, 0.04);
    }
    if (stepInBar === 0) {
      const chord =
        bar === 0
          ? [NOTE.D3, NOTE.F3, NOTE.A3, NOTE.C4]
          : [NOTE.G3, NOTE.Bb3, NOTE.D4, NOTE.F4];
      this.triggerPadChord(time, chord, 0.075, 1.85, 860);
      this.triggerSub808(time, bar === 0 ? NOTE.D2 : NOTE.G1, 0.18, 1.2);
    }
  }

  private triggerKick(time: number, amp: number, startHz: number, endHz: number): void {
    const out = this.getOutputNode();
    if (!this.ctx || !out) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, time);
    osc.frequency.exponentialRampToValueAtTime(endHz, time + 0.095);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(amp, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.24);

    osc.connect(gain);
    gain.connect(out);
    osc.start(time);
    osc.stop(time + 0.26);
  }

  private triggerSnare(time: number, amp: number): void {
    const out = this.getOutputNode();
    if (!this.ctx || !out || !this.noiseBuffer) return;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1850, time);
    filter.Q.setValueAtTime(0.9, time);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(amp, time);
    nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    noise.start(time);
    noise.stop(time + 0.16);

    // Subtle drum body
    const body = this.ctx.createOscillator();
    const bGain = this.ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(195, time);
    body.frequency.exponentialRampToValueAtTime(110, time + 0.07);
    bGain.gain.setValueAtTime(amp * 0.55, time);
    bGain.gain.exponentialRampToValueAtTime(0.001, time + 0.09);
    body.connect(bGain);
    bGain.connect(out);
    body.start(time);
    body.stop(time + 0.1);
  }

  private triggerHiHat(time: number, amp: number, duration: number): void {
    const out = this.getOutputNode();
    if (!this.ctx || !out || !this.noiseBuffer) return;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(7600, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(amp, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    noise.connect(hp);
    hp.connect(gain);
    gain.connect(out);
    noise.start(time);
    noise.stop(time + duration + 0.02);
  }

  private triggerBass(
    time: number,
    freq: number,
    duration: number,
    amp: number,
    cutoff: number
  ): void {
    const out = this.getOutputNode();
    if (!this.ctx || !out) return;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(cutoff, time);
    lp.frequency.exponentialRampToValueAtTime(180, time + duration);
    lp.Q.setValueAtTime(2.5, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(amp, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(out);
    osc.start(time);
    osc.stop(time + duration + 0.03);
  }

  private triggerSub808(time: number, freq: number, amp: number, duration: number): void {
    const out = this.getOutputNode();
    if (!this.ctx || !out) return;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(220, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(amp, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(out);
    osc.start(time);
    osc.stop(time + duration + 0.04);
  }

  private triggerPluck(time: number, freq: number, amp: number, duration: number): void {
    const out = this.getOutputNode();
    if (!this.ctx || !out) return;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'lowpass';
    bp.frequency.setValueAtTime(2200, time);
    bp.frequency.exponentialRampToValueAtTime(520, time + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(amp, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(bp);
    bp.connect(gain);
    gain.connect(out);
    osc.start(time);
    osc.stop(time + duration + 0.03);
  }

  private triggerPadChord(
    time: number,
    freqs: number[],
    amp: number,
    duration: number,
    cutoff: number
  ): void {
    const out = this.getOutputNode();
    if (!this.ctx || !out) return;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(cutoff, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(amp, time + Math.min(0.18, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    lp.connect(gain);
    gain.connect(out);

    freqs.forEach((f) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, time);
      osc.connect(lp);
      osc.start(time);
      osc.stop(time + duration + 0.05);
    });
  }
}

export const gymMusicEngine = new GymMusicEngine();

/**
 * Dual-mode Soundtrack Controller:
 * 1. Official YouTube IFrame Player API playing the user's exact track (IlWlQ-NxNK0) at 100% volume.
 * 2. Automatic high-output Web Audio API fallback (132 BPM Le Mans '66 theme with DynamicsCompressor)
 *    if YouTube embedding is disabled, offline, or still initializing.
 */

interface YTPlayer {
  playVideo: () => void;
  pauseVideo: () => void;
  unMute: () => void;
  setVolume: (vol: number) => void;
  getVideoData?: () => { title?: string };
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        elId: string,
        opts: {
          height?: string;
          width?: string;
          videoId: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: () => void;
            onStateChange?: (e: { data: number }) => void;
            onError?: () => void;
          };
        }
      ) => YTPlayer;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

const YOUTUBE_VIDEO_ID = 'IlWlQ-NxNK0';

export class EngineSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private v8Osc1: OscillatorNode | null = null;
  private v8Osc2: OscillatorNode | null = null;
  private v8Filter: BiquadFilterNode | null = null;
  private stepTimer: number | null = null;
  private isPlaying = false;
  private stepIndex = 0;

  // YouTube IFrame API state
  private ytPlayer: YTPlayer | null = null;
  private ytReady = false;
  private ytFailed = false;
  private ytPlayRequested = false;
  private onTrackTitle?: (title: string) => void;

  // Dedicated Tipo F120A Twin-Turbo V8 Rev Engine state
  private revHeld = false;
  private rpmNorm = 0; // 0 = idle (1000 rpm), 1 = redline (8000 rpm)
  private revGain: GainNode | null = null;
  private revOscFund: OscillatorNode | null = null;
  private revOscHarm: OscillatorNode | null = null;
  private revOscSub: OscillatorNode | null = null;
  private revTurboOsc: OscillatorNode | null = null;
  private revTurboGain: GainNode | null = null;
  private revFilter: BiquadFilterNode | null = null;
  private revPeakReached = 0;

  constructor(onTrackTitle?: (title: string) => void) {
    this.onTrackTitle = onTrackTitle;
    this.initYouTubeAPI();
  }

  private initYouTubeAPI(): void {
    const container = document.getElementById('yt-audio-player');
    if (!container) return;

    const createPlayer = () => {
      if (!window.YT?.Player || this.ytPlayer) return;
      this.ytPlayer = new window.YT.Player('yt-audio-player', {
        height: '200',
        width: '200',
        videoId: YOUTUBE_VIDEO_ID,
        playerVars: {
          autoplay: 0,
          controls: 0,
          loop: 1,
          playlist: YOUTUBE_VIDEO_ID,
          playsinline: 1,
          enablejsapi: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: () => {
            this.ytReady = true;
            this.ytPlayer?.unMute();
            this.ytPlayer?.setVolume(100);
            if (this.isPlaying && this.ytPlayRequested) {
              this.stopSynth();
              this.ytPlayer?.playVideo();
            }
          },
          onStateChange: (e) => {
            // 1 = PLAYING
            if (e.data === 1) {
              const title = this.ytPlayer?.getVideoData?.()?.title;
              if (title && this.onTrackTitle) {
                this.onTrackTitle(title);
              }
            }
          },
          onError: () => {
            this.ytFailed = true;
            if (this.isPlaying) {
              this.startSynth();
            }
          },
        },
      });
    };

    if (window.YT?.Player) {
      createPlayer();
      return;
    }

    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevCallback?.();
      createPlayer();
    };

    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.onerror = () => {
        this.ytFailed = true;
      };
      document.head.appendChild(tag);
    }
  }

  toggle(): boolean {
    if (this.isPlaying) {
      this.stop();
    } else {
      this.start();
    }
    return this.isPlaying;
  }

  start(): void {
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.ytPlayRequested = true;

    if (this.ytReady && !this.ytFailed && this.ytPlayer) {
      this.ytPlayer.unMute();
      this.ytPlayer.setVolume(100);
      this.ytPlayer.playVideo();
      const title = this.ytPlayer.getVideoData?.()?.title;
      if (title && this.onTrackTitle) {
        this.onTrackTitle(title);
      }
      return;
    }

    // Immediate high-volume Web Audio playback while YouTube loads or if embed is blocked
    this.startSynth();
  }

  private buildImpulseResponse(ctx: AudioContext, seconds = 2.0, decay = 2.5): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.55;
      }
    }
    return impulse;
  }

  private createTubeCurve(): Float32Array<ArrayBuffer> {
    const samples = 256;
    const buffer = new ArrayBuffer(samples * Float32Array.BYTES_PER_ELEMENT);
    const curve = new Float32Array(buffer);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((3 + 15) * x * 20 * (Math.PI / 180)) / (Math.PI + 15 * Math.abs(x));
    }
    return curve;
  }

  private playGuitarNote(freq: number, accent: boolean, duration: number): void {
    if (!this.ctx || !this.masterGain || !this.reverbNode) return;
    const t = this.ctx.currentTime;

    const oscMain = this.ctx.createOscillator();
    const oscOct = this.ctx.createOscillator();
    oscMain.type = 'sawtooth';
    oscOct.type = 'triangle';
    oscMain.frequency.setValueAtTime(freq, t);
    oscOct.frequency.setValueAtTime(freq * 2, t);

    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this.createTubeCurve();

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(accent ? 3.5 : 2.0, t);
    filter.frequency.setValueAtTime(accent ? 2600 : 1450, t);
    filter.frequency.exponentialRampToValueAtTime(380, t + duration);

    const gain = this.ctx.createGain();
    const peak = accent ? 0.34 : 0.21;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peak, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    oscMain.connect(shaper);
    oscOct.connect(shaper);
    shaper.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    gain.connect(this.reverbNode);

    oscMain.start(t);
    oscOct.start(t);
    oscMain.stop(t + duration + 0.04);
    oscOct.stop(t + duration + 0.04);
  }

  private playKick(strong: boolean): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(strong ? 122 : 94, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.14);

    g.gain.setValueAtTime(strong ? 0.62 : 0.34, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  private playBrush(accent: boolean): void {
    if (!this.ctx || !this.masterGain || !this.reverbNode) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.08);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.32));
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(accent ? 3200 : 5400, t);
    hp.Q.setValueAtTime(1.1, t);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(accent ? 0.18 : 0.075, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);

    src.connect(hp);
    hp.connect(g);
    g.connect(this.masterGain);
    g.connect(this.reverbNode);
    src.start(t);
  }

  private playStringChord(freqs: number[], duration: number): void {
    if (!this.ctx || !this.masterGain || !this.reverbNode) return;
    const t = this.ctx.currentTime;

    for (const f of freqs) {
      for (const detune of [-7, 7]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, t);
        osc.detune.setValueAtTime(detune, t);

        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(620, t);
        lp.frequency.linearRampToValueAtTime(1750, t + duration * 0.55);
        lp.frequency.linearRampToValueAtTime(720, t + duration);

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.05, t + duration * 0.35);
        g.gain.exponentialRampToValueAtTime(0.0001, t + duration);

        osc.connect(lp);
        lp.connect(g);
        g.connect(this.reverbNode);
        osc.start(t);
        osc.stop(t + duration + 0.05);
      }
    }
  }

  private startSynth(): void {
    if (this.stepTimer !== null) return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.setValueAtTime(-16, now);
    this.compressor.knee.setValueAtTime(14, now);
    this.compressor.ratio.setValueAtTime(6, now);
    this.compressor.attack.setValueAtTime(0.005, now);
    this.compressor.release.setValueAtTime(0.18, now);
    this.compressor.connect(this.ctx.destination);

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.0001, now);
    this.masterGain.gain.exponentialRampToValueAtTime(0.92, now + 0.5);
    this.masterGain.connect(this.compressor);

    this.reverbNode = this.ctx.createConvolver();
    this.reverbNode.buffer = this.buildImpulseResponse(this.ctx, 2.0, 2.5);
    const wetGain = this.ctx.createGain();
    wetGain.gain.setValueAtTime(0.45, now);
    this.reverbNode.connect(wetGain);
    wetGain.connect(this.masterGain);

    this.v8Filter = this.ctx.createBiquadFilter();
    this.v8Filter.type = 'lowpass';
    this.v8Filter.frequency.setValueAtTime(160, now);
    this.v8Filter.Q.setValueAtTime(2.0, now);

    const v8Gain = this.ctx.createGain();
    v8Gain.gain.setValueAtTime(0.22, now);
    this.v8Filter.connect(v8Gain);
    v8Gain.connect(this.masterGain);

    this.v8Osc1 = this.ctx.createOscillator();
    this.v8Osc1.type = 'sawtooth';
    this.v8Osc1.frequency.setValueAtTime(41.2, now);

    this.v8Osc2 = this.ctx.createOscillator();
    this.v8Osc2.type = 'triangle';
    this.v8Osc2.frequency.setValueAtTime(61.8, now);

    this.v8Osc1.connect(this.v8Filter);
    this.v8Osc2.connect(this.v8Filter);
    this.v8Osc1.start();
    this.v8Osc2.start();

    const guitarBarPatterns: number[][] = [
      [82.41, 82.41, 164.81, 196.0, 82.41, 185.0, 164.81, 123.47],
      [65.41, 65.41, 130.81, 164.81, 65.41, 196.0, 164.81, 146.83],
      [98.0, 98.0, 196.0, 246.94, 98.0, 220.0, 196.0, 146.83],
      [73.42, 73.42, 146.83, 220.0, 185.0, 220.0, 246.94, 196.0],
    ];

    const stringChords: number[][] = [
      [164.81, 246.94, 329.63, 392.0],
      [130.81, 196.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 392.0],
      [146.83, 220.0, 293.66, 369.99],
    ];

    this.stepIndex = 0;
    const tick = () => {
      if (!this.isPlaying) return;
      const bar = Math.floor(this.stepIndex / 8) % 4;
      const beatStep = this.stepIndex % 8;

      const freq = guitarBarPatterns[bar][beatStep];
      const isAccent = beatStep === 0 || beatStep === 3 || beatStep === 6;
      this.playGuitarNote(freq, isAccent, isAccent ? 0.42 : 0.24);

      if (beatStep === 0 || beatStep === 4) {
        this.playKick(beatStep === 0);
      }
      this.playBrush(beatStep === 2 || beatStep === 6);

      if (beatStep === 0) {
        this.playStringChord(stringChords[bar], 1.85);
      }

      this.stepIndex++;
    };

    tick();
    this.stepTimer = window.setInterval(tick, 227);
  }

  private stopSynth(): void {
    if (this.stepTimer !== null) {
      clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.14);
    }
    setTimeout(() => {
      try {
        this.v8Osc1?.stop();
        this.v8Osc2?.stop();
      } catch {
        // already stopped
      }
      this.v8Osc1 = null;
      this.v8Osc2 = null;
    }, 220);
  }

  setScrollIntensity(intensity: number): void {
    if (!this.ctx || !this.isPlaying || !this.v8Osc1 || !this.v8Osc2 || !this.v8Filter) return;
    const clamped = Math.min(1, Math.max(0, intensity));
    const now = this.ctx.currentTime;
    this.v8Osc1.frequency.setTargetAtTime(41.2 + clamped * 36, now, 0.12);
    this.v8Osc2.frequency.setTargetAtTime(61.8 + clamped * 54, now, 0.12);
    this.v8Filter.frequency.setTargetAtTime(160 + clamped * 340, now, 0.12);
  }

  stop(): void {
    this.isPlaying = false;
    this.ytPlayRequested = false;
    if (this.ytReady && this.ytPlayer) {
      this.ytPlayer.pauseVideo();
    }
    this.stopSynth();
  }

  private ensureRevGraph(): void {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.revGain) return;

    const now = this.ctx.currentTime;
    this.revGain = this.ctx.createGain();
    this.revGain.gain.setValueAtTime(0.0001, now);
    this.revGain.connect(this.ctx.destination);

    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this.createTubeCurve();

    this.revFilter = this.ctx.createBiquadFilter();
    this.revFilter.type = 'lowpass';
    this.revFilter.frequency.setValueAtTime(280, now);
    this.revFilter.Q.setValueAtTime(3.2, now);

    shaper.connect(this.revFilter);
    this.revFilter.connect(this.revGain);

    // Flat-plane crank V8 firing frequencies (1st, 2nd, 0.5x rumble)
    this.revOscFund = this.ctx.createOscillator();
    this.revOscFund.type = 'sawtooth';
    this.revOscFund.frequency.setValueAtTime(55, now);

    this.revOscHarm = this.ctx.createOscillator();
    this.revOscHarm.type = 'sawtooth';
    this.revOscHarm.frequency.setValueAtTime(110, now);

    this.revOscSub = this.ctx.createOscillator();
    this.revOscSub.type = 'triangle';
    this.revOscSub.frequency.setValueAtTime(27.5, now);

    const harmGain = this.ctx.createGain();
    harmGain.gain.setValueAtTime(0.65, now);

    this.revOscFund.connect(shaper);
    this.revOscHarm.connect(harmGain);
    harmGain.connect(shaper);
    this.revOscSub.connect(shaper);

    // Twin IHI turbocharger whistle
    this.revTurboOsc = this.ctx.createOscillator();
    this.revTurboOsc.type = 'sine';
    this.revTurboOsc.frequency.setValueAtTime(2400, now);

    this.revTurboGain = this.ctx.createGain();
    this.revTurboGain.gain.setValueAtTime(0.0001, now);
    this.revTurboOsc.connect(this.revTurboGain);
    this.revTurboGain.connect(this.ctx.destination);

    this.revOscFund.start();
    this.revOscHarm.start();
    this.revOscSub.start();
    this.revTurboOsc.start();
  }

  private playBlowOffFlutter(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.34);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.exp(-i / (len * 0.38));
      // Wastegate chatter pulses
      const flutter = 0.55 + 0.45 * Math.sin((i / this.ctx.sampleRate) * Math.PI * 38);
      data[i] = (Math.random() * 2 - 1) * env * flutter;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3600, t);
    bp.frequency.exponentialRampToValueAtTime(1350, t + 0.32);
    bp.Q.setValueAtTime(2.6, t);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.ctx.destination);
    src.start(t);
  }

  setRevHeld(held: boolean): void {
    if (held) {
      this.ensureRevGraph();
      this.revHeld = true;
    } else if (this.revHeld) {
      this.revHeld = false;
      if (this.revPeakReached > 0.35) {
        this.playBlowOffFlutter();
      }
      this.revPeakReached = 0;
    }
  }

  /** Updates RPM sweep (0..1) and returns current normalized RPM & boost state. */
  updateRev(dt: number): number {
    if (this.revHeld) {
      // Fast twin-turbo spool climb toward 8,000 RPM with slight limiter bounce at top
      this.rpmNorm = Math.min(1, this.rpmNorm + dt * 1.18);
      this.revPeakReached = Math.max(this.revPeakReached, this.rpmNorm);
    } else {
      this.rpmNorm = Math.max(0, this.rpmNorm - dt * 0.92);
    }

    if (
      this.ctx &&
      this.revGain &&
      this.revOscFund &&
      this.revOscHarm &&
      this.revOscSub &&
      this.revFilter &&
      this.revTurboOsc &&
      this.revTurboGain
    ) {
      const now = this.ctx.currentTime;
      const active = this.revHeld || this.rpmNorm > 0.01;
      const limiterMod = this.rpmNorm > 0.96 ? Math.sin(now * 68) * 0.035 : 0;
      const eff = Math.max(0, Math.min(1, this.rpmNorm + limiterMod));

      // 1,000 RPM (~45 Hz) -> 8,000 RPM (~270 Hz)
      const f = 45 + Math.pow(eff, 1.15) * 225;
      this.revOscFund.frequency.setTargetAtTime(f, now, 0.025);
      this.revOscHarm.frequency.setTargetAtTime(f * 2.02, now, 0.025);
      this.revOscSub.frequency.setTargetAtTime(f * 0.5, now, 0.025);
      this.revFilter.frequency.setTargetAtTime(240 + eff * 1950, now, 0.03);
      this.revGain.gain.setTargetAtTime(active ? 0.14 + eff * 0.38 : 0.0001, now, 0.04);

      // Turbo whistle rises steeply past 3,500 RPM (eff > 0.32)
      const boost = Math.max(0, (eff - 0.28) / 0.72);
      this.revTurboOsc.frequency.setTargetAtTime(2200 + boost * 4200, now, 0.035);
      this.revTurboGain.gain.setTargetAtTime(active && this.revHeld ? boost * 0.055 : 0.0001, now, 0.04);
    }

    return this.rpmNorm;
  }
}

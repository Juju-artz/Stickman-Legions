type AudioContextWithWebkit = typeof AudioContext;
type NavigatorWithAudioSession = Navigator & {
  audioSession?: { type: string };
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private unlocked = false;
  private listenersAttached = false;
  public muted = false;

  private getOutputNode(ctx: AudioContext): AudioNode {
    if (!this.masterGain) {
      const gain = ctx.createGain();
      // Boost subtle game foley so it is clearly audible on phone speakers
      gain.gain.value = 1.9;
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-12, ctx.currentTime);
      compressor.knee.setValueAtTime(18, ctx.currentTime);
      compressor.ratio.setValueAtTime(6, ctx.currentTime);
      compressor.attack.setValueAtTime(0.005, ctx.currentTime);
      compressor.release.setValueAtTime(0.12, ctx.currentTime);
      gain.connect(compressor);
      compressor.connect(ctx.destination);
      this.masterGain = gain;
    }
    return this.masterGain;
  }

  private trySetPlaybackSession() {
    try {
      const nav = navigator as NavigatorWithAudioSession;
      if (nav.audioSession && nav.audioSession.type !== 'playback') {
        // Allows game audio to play on iOS Safari 17+ even when Ring/Silent switch is on
        nav.audioSession.type = 'playback';
      }
    } catch {
      // unsupported browser
    }
  }

  private ensureContext(force = false): AudioContext | null {
    if (this.muted && !force) return null;
    if (typeof window === 'undefined') return null;
    this.trySetPlaybackSession();
    if (!this.ctx) {
      const w = window as unknown as { AudioContext?: AudioContextWithWebkit; webkitAudioContext?: AudioContextWithWebkit };
      const AudioCtx = w.AudioContext || w.webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
        } catch {
          return null;
        }
      }
    }
    if (!this.ctx) return null;
    const state = this.ctx.state as string;
    if (state === 'suspended' || state === 'interrupted') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(force = false) {
    const ctx = this.ensureContext(force);
    if (!ctx) return;
    if (ctx.state !== 'running') {
      ctx.resume().catch(() => {});
    }
    // iOS Safari requires playing a silent buffer inside a real touch/click gesture
    if (!this.unlocked) {
      try {
        const buffer = ctx.createBuffer(1, 1, 22050);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start(0);
        this.unlocked = true;
      } catch {
        // retry on next gesture
      }
    }
  }

  public attachGlobalUnlock(): () => void {
    if (typeof window === 'undefined' || this.listenersAttached) return () => {};
    this.listenersAttached = true;

    const handleGesture = () => {
      this.unlock(true);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && this.ctx && !this.muted) {
        const state = this.ctx.state as string;
        if (state === 'suspended' || state === 'interrupted') {
          this.ctx.resume().catch(() => {});
        }
      }
    };

    window.addEventListener('touchstart', handleGesture, { passive: true, capture: true });
    window.addEventListener('touchend', handleGesture, { passive: true, capture: true });
    window.addEventListener('pointerdown', handleGesture, { passive: true, capture: true });
    window.addEventListener('click', handleGesture, { passive: true, capture: true });
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      this.listenersAttached = false;
      window.removeEventListener('touchstart', handleGesture, { capture: true });
      window.removeEventListener('touchend', handleGesture, { capture: true });
      window.removeEventListener('pointerdown', handleGesture, { capture: true });
      window.removeEventListener('click', handleGesture, { capture: true });
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }

  public playTestChime() {
    this.unlock(true);
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(523.25, t);
    osc.frequency.exponentialRampToValueAtTime(659.25, t + 0.08);
    gain.gain.setValueAtTime(0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc.stop(t + 0.17);
  }

  public playRecruit() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(392, t);
    osc.frequency.exponentialRampToValueAtTime(523.25, t + 0.08);
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc.stop(t + 0.17);
  }

  public playSword() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(920 + Math.random() * 180, t);
    osc.frequency.exponentialRampToValueAtTime(220, t + 0.09);
    gain.gain.setValueAtTime(0.035, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc.stop(t + 0.11);
  }

  public playBow() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520 + Math.random() * 70, t);
    osc.frequency.exponentialRampToValueAtTime(160, t + 0.09);
    gain.gain.setValueAtTime(0.04, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc.stop(t + 0.12);
  }

  public playSpear() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(340 + Math.random() * 60, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.08);
    gain.gain.setValueAtTime(0.03, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc.stop(t + 0.1);
  }

  public playCharge() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(65, t + 0.18);
    gain.gain.setValueAtTime(0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc.stop(t + 0.21);
  }

  public playCatapultFire() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.22);
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc.stop(t + 0.25);
  }

  public playBoulderImpact() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Low boom
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 0.34);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc.stop(t + 0.38);

    // Filtered noise burst for rubble
    const bufferSize = Math.floor(ctx.sampleRate * 0.2);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, t);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.09, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    noise.connect(filter);
    filter.connect(ng);
    ng.connect(this.getOutputNode(ctx));
    noise.start(t);
  }

  public playDagger() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1400 + Math.random() * 300, t);
    osc.frequency.exponentialRampToValueAtTime(380, t + 0.06);
    gain.gain.setValueAtTime(0.032, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc.stop(t + 0.08);
  }

  public playBlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(180, t + 0.08);
    gain.gain.setValueAtTime(0.04, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc.stop(t + 0.1);
  }

  public playIceCast() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, t);
    osc.frequency.exponentialRampToValueAtTime(1320, t + 0.11);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.22);
    gain.gain.setValueAtTime(0.045, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc.stop(t + 0.25);
  }

  public playFireBomb() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.24);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, t);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    noise.start(t);
  }

  public playHealPulse() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    [523.25, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + i * 0.05);
      gain.gain.setValueAtTime(0.032, t + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.05 + 0.25);
      osc.connect(gain);
      gain.connect(this.getOutputNode(ctx));
      osc.start(t + i * 0.05);
      osc.stop(t + i * 0.05 + 0.26);
    });
  }

  public playSkillUnlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    [440, 554.37, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.06);
      gain.gain.setValueAtTime(0.08, t + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.06 + 0.28);
      osc.connect(gain);
      gain.connect(this.getOutputNode(ctx));
      osc.start(t + i * 0.06);
      osc.stop(t + i * 0.06 + 0.3);
    });
  }

  public playPickaxe() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1600 + Math.random() * 250, t);
    osc.frequency.exponentialRampToValueAtTime(640, t + 0.05);
    gain.gain.setValueAtTime(0.02, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc.stop(t + 0.065);
  }

  public playRallyHorn() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    [293.66, 440, 587.33].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(950, t);
      const st = t + i * 0.08;
      osc.frequency.setValueAtTime(freq, st);
      gain.gain.setValueAtTime(0.045, st);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.42);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.getOutputNode(ctx));
      osc.start(st);
      osc.stop(st + 0.44);
    });
  }

  public playMeteor() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(24, t + 0.55);
    gain.gain.setValueAtTime(0.24, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc.stop(t + 0.6);
  }

  public playPromote() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    [587.33, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const st = t + i * 0.06;
      osc.frequency.setValueAtTime(freq, st);
      gain.gain.setValueAtTime(0.06, st);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.24);
      osc.connect(gain);
      gain.connect(this.getOutputNode(ctx));
      osc.start(st);
      osc.stop(st + 0.26);
    });
  }

  public playFortressCollapse() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Deep structural rumble
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(105, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 0.65);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, t);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.68);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc.stop(t + 0.7);

    // Timber splintering crackle bursts
    [0, 0.11, 0.24].forEach((offset, idx) => {
      const dur = 0.22;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 1.4);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(520 - idx * 90, t + offset);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.14 - idx * 0.025, t + offset);
      ng.gain.exponentialRampToValueAtTime(0.001, t + offset + dur);
      noise.connect(filt);
      filt.connect(ng);
      ng.connect(this.getOutputNode(ctx));
      noise.start(t + offset);
    });
  }

  public playWoodHit() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165 + Math.random() * 45, t);
    osc.frequency.exponentialRampToValueAtTime(62, t + 0.08);
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc.stop(t + 0.1);

    const bufSize = Math.floor(ctx.sampleRate * 0.06);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(760 + Math.random() * 220, t);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.045, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    noise.connect(filt);
    filt.connect(ng);
    ng.connect(this.getOutputNode(ctx));
    noise.start(t);
  }

  public playStoneHit() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125 + Math.random() * 25, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.11);
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc.stop(t + 0.13);

    const bufSize = Math.floor(ctx.sampleRate * 0.09);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 1.3);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(480, t);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.06, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    noise.connect(filt);
    filt.connect(ng);
    ng.connect(this.getOutputNode(ctx));
    noise.start(t);
  }

  public playStatueCollapse() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, t);
    osc.frequency.exponentialRampToValueAtTime(22, t + 1.05);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(290, t);
    gain.gain.setValueAtTime(0.24, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc.stop(t + 1.12);

    [0, 0.18, 0.36, 0.56].forEach((offset, idx) => {
      const dur = 0.28;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 1.25);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(420 - idx * 55, t + offset);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.16 - idx * 0.025, t + offset);
      ng.gain.exponentialRampToValueAtTime(0.001, t + offset + dur);
      noise.connect(filt);
      filt.connect(ng);
      ng.connect(this.getOutputNode(ctx));
      noise.start(t + offset);
    });
  }

  public playVictoryFanfare() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    // Heroic rising brass trumpet melody in D major
    const melody = [
      { f: 293.66, d: 0.0, len: 0.14 },
      { f: 369.99, d: 0.13, len: 0.14 },
      { f: 440.0, d: 0.26, len: 0.16 },
      { f: 587.33, d: 0.42, len: 0.55 },
      { f: 587.33, d: 0.62, len: 0.14 },
      { f: 739.99, d: 0.76, len: 0.85 },
    ];
    melody.forEach((n) => {
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc2.type = 'triangle';
      osc.frequency.setValueAtTime(n.f, t + n.d);
      osc2.frequency.setValueAtTime(n.f * 1.004, t + n.d);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(1650, t + n.d);
      gain.gain.setValueAtTime(0.001, t + n.d);
      gain.gain.linearRampToValueAtTime(0.07, t + n.d + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, t + n.d + n.len);
      osc.connect(filt);
      osc2.connect(filt);
      filt.connect(gain);
      gain.connect(this.getOutputNode(ctx));
      osc.start(t + n.d);
      osc2.start(t + n.d);
      osc.stop(t + n.d + n.len + 0.04);
      osc2.stop(t + n.d + n.len + 0.04);
    });

    // Warm golden triumphant chord shimmer (D4 + F#4 + A4 + D5)
    [293.66, 369.99, 440, 587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 4 ? 'sine' : 'triangle';
      const st = t + 0.76;
      osc.frequency.setValueAtTime(freq, st);
      gain.gain.setValueAtTime(0.001, st);
      gain.gain.linearRampToValueAtTime(idx === 4 ? 0.04 : 0.055, st + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 1.25);
      osc.connect(gain);
      gain.connect(this.getOutputNode(ctx));
      osc.start(st);
      osc.stop(st + 1.3);
    });

    // Celebratory timpani / drum taps
    [0, 0.26, 0.76].forEach((off, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 2 ? 120 : 95, t + off);
      osc.frequency.exponentialRampToValueAtTime(42, t + off + 0.22);
      g.gain.setValueAtTime(idx === 2 ? 0.16 : 0.09, t + off);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.24);
      osc.connect(g);
      g.connect(this.getOutputNode(ctx));
      osc.start(t + off);
      osc.stop(t + off + 0.26);
    });
  }

  public playDefeatSting() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    // Somber descending minor brass lament (D4 -> C4 -> Bb3 -> A3 -> D3)
    const notes = [
      { f: 293.66, d: 0.0, len: 0.34 },
      { f: 261.63, d: 0.32, len: 0.34 },
      { f: 233.08, d: 0.64, len: 0.38 },
      { f: 220.0, d: 0.98, len: 0.65 },
      { f: 146.83, d: 1.2, len: 1.25 },
    ];
    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(n.f, t + n.d);
      osc.frequency.exponentialRampToValueAtTime(n.f * 0.97, t + n.d + n.len);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(520, t + n.d);
      gain.gain.setValueAtTime(0.001, t + n.d);
      gain.gain.linearRampToValueAtTime(0.075, t + n.d + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, t + n.d + n.len);
      osc.connect(filt);
      filt.connect(gain);
      gain.connect(this.getOutputNode(ctx));
      osc.start(t + n.d);
      osc.stop(t + n.d + n.len + 0.05);
    });

    // Deep somber gong toll at end
    const gong = ctx.createOscillator();
    const gg = ctx.createGain();
    gong.type = 'sine';
    gong.frequency.setValueAtTime(78, t + 0.98);
    gong.frequency.exponentialRampToValueAtTime(42, t + 2.3);
    gg.gain.setValueAtTime(0.18, t + 0.98);
    gg.gain.exponentialRampToValueAtTime(0.001, t + 2.35);
    gong.connect(gg);
    gg.connect(this.getOutputNode(ctx));
    gong.start(t + 0.98);
    gong.stop(t + 2.4);
  }

  public playArcaneOrb() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(210, t + 0.24);
    osc2.frequency.setValueAtTime(780, t);
    osc2.frequency.exponentialRampToValueAtTime(340, t + 0.2);
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc2.start(t);
    osc.stop(t + 0.26);
    osc2.stop(t + 0.26);
  }

  public playCurseBolt() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, t);
    osc.frequency.exponentialRampToValueAtTime(92, t + 0.28);
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(640, t);
    gain.gain.setValueAtTime(0.075, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.29);
    osc.connect(filt);
    filt.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc.stop(t + 0.3);
  }

  public playLightningStrike() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.24);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filt = ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.setValueAtTime(900, t);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    noise.connect(filt);
    filt.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    noise.start(t);

    const crack = ctx.createOscillator();
    const cg = ctx.createGain();
    crack.type = 'sawtooth';
    crack.frequency.setValueAtTime(420, t);
    crack.frequency.exponentialRampToValueAtTime(55, t + 0.19);
    cg.gain.setValueAtTime(0.09, t);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    crack.connect(cg);
    cg.connect(this.getOutputNode(ctx));
    crack.start(t);
    crack.stop(t + 0.22);
  }

  public playAchievementUnlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const st = t + i * 0.085;
      osc.frequency.setValueAtTime(freq, st);
      gain.gain.setValueAtTime(0.001, st);
      gain.gain.linearRampToValueAtTime(0.085, st + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.36);
      osc.connect(gain);
      gain.connect(this.getOutputNode(ctx));
      osc.start(st);
      osc.stop(st + 0.38);
    });
  }

  public playFanfare(victory: boolean) {
    if (victory) {
      this.playVictoryFanfare();
    } else {
      this.playDefeatSting();
    }
  }
}

export const soundEngine = new SoundEngine();

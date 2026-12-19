import type { UnitId } from './types';

type AudioContextWithWebkit = typeof AudioContext;
type NavigatorWithAudioSession = Navigator & {
  audioSession?: { type: string };
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private unlocked = false;
  private listenersAttached = false;
  private lastStepAt: Record<string, number> = {};
  private lastAtkAt: Record<string, number> = {};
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
      compressor.release.setValueAtTime(0.14, ctx.currentTime);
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
      const w = window as unknown as {
        AudioContext?: AudioContextWithWebkit;
        webkitAudioContext?: AudioContextWithWebkit;
      };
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

  private canPlay(map: Record<string, number>, key: string, minGapMs: number): boolean {
    const now = performance.now();
    const prev = map[key] ?? 0;
    if (now - prev < minGapMs) return false;
    map[key] = now;
    return true;
  }

  private clampVol(vol: number): number {
    if (!Number.isFinite(vol)) return 1;
    return Math.max(0, Math.min(1.25, vol));
  }

  private playNoise(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    filterType: BiquadFilterType,
    freq: number,
    q: number,
    peakGain: number,
    decayPow = 1.4,
    freqEnd?: number
  ) {
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decayPow);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, startTime);
    filter.frequency.setValueAtTime(freq, startTime);
    if (freqEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.0005, peakGain), startTime);
    gain.gain.exponentialRampToValueAtTime(0.0005, startTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    noise.start(startTime);
    noise.stop(startTime + duration + 0.01);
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

  // ---- Per-Unit Footstep / Movement Foley ----

  public playFootstep(unitId: UnitId, charging = false, carryingGold = false, vol = 1) {
    const v = this.clampVol(vol);
    if (v <= 0.05) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    switch (unitId) {
      case 'thunderhoof': {
        // Fast rhythmic galloping horse hooves (hollow clip-clop-clop dirt knocks)
        if (!this.canPlay(this.lastStepAt, 'horse', charging ? 175 : 230)) return;
        const beats = charging ? [0, 0.068, 0.128] : [0, 0.095];
        beats.forEach((off, idx) => {
          const pitch = (idx === 0 ? 290 : idx === 1 ? 375 : 330) + Math.random() * 55;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(pitch, t + off);
          osc.frequency.exponentialRampToValueAtTime(95, t + off + 0.042);
          const pk = (charging ? 0.048 : 0.032) * v * (idx === 1 ? 0.86 : 1);
          gain.gain.setValueAtTime(pk, t + off);
          gain.gain.exponentialRampToValueAtTime(0.0008, t + off + 0.052);
          osc.connect(gain);
          gain.connect(this.getOutputNode(ctx));
          osc.start(t + off);
          osc.stop(t + off + 0.058);
          this.playNoise(ctx, t + off, 0.04, 'bandpass', 780 + Math.random() * 240, 2.1, pk * 0.85, 2.2);
        });
        break;
      }

      case 'boulderbreaker': {
        // Rolling heavy timber siege wheels + subtle wooden axle creak
        if (!this.canPlay(this.lastStepAt, 'cart', 340)) return;
        this.playNoise(ctx, t, 0.19, 'lowpass', 220, 1.5, 0.036 * v, 1.1, 140);
        const creak = ctx.createOscillator();
        const cg = ctx.createGain();
        creak.type = 'sawtooth';
        const cf = 185 + Math.random() * 45;
        creak.frequency.setValueAtTime(cf, t);
        creak.frequency.exponentialRampToValueAtTime(cf * 0.82, t + 0.11);
        const filt = ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.Q.setValueAtTime(4.5, t);
        filt.frequency.setValueAtTime(420, t);
        cg.gain.setValueAtTime(0.0005, t);
        cg.gain.linearRampToValueAtTime(0.015 * v, t + 0.035);
        cg.gain.exponentialRampToValueAtTime(0.0005, t + 0.13);
        creak.connect(filt);
        filt.connect(cg);
        cg.connect(this.getOutputNode(ctx));
        creak.start(t);
        creak.stop(t + 0.14);
        break;
      }

      case 'iron_golem':
      case 'warlord': {
        // Heavy seismic giant stomp
        if (!this.canPlay(this.lastStepAt, unitId, 420)) return;
        const thud = ctx.createOscillator();
        const tg = ctx.createGain();
        thud.type = 'sine';
        const base = unitId === 'iron_golem' ? 88 : 74;
        thud.frequency.setValueAtTime(base + Math.random() * 12, t);
        thud.frequency.exponentialRampToValueAtTime(24, t + 0.19);
        tg.gain.setValueAtTime(0.075 * v, t);
        tg.gain.exponentialRampToValueAtTime(0.0008, t + 0.22);
        thud.connect(tg);
        tg.connect(this.getOutputNode(ctx));
        thud.start(t);
        thud.stop(t + 0.23);
        this.playNoise(ctx, t, 0.11, 'lowpass', unitId === 'iron_golem' ? 520 : 380, 1.2, 0.032 * v, 1.7);
        break;
      }

      case 'aegiswall': {
        // Heavy plated shield-bearer step + faint armor clink
        if (!this.canPlay(this.lastStepAt, 'aegis', 290)) return;
        this.playNoise(ctx, t, 0.065, 'lowpass', 360, 1.2, 0.026 * v, 1.9);
        const clink = ctx.createOscillator();
        const cg = ctx.createGain();
        clink.type = 'square';
        clink.frequency.setValueAtTime(640 + Math.random() * 90, t + 0.015);
        clink.frequency.exponentialRampToValueAtTime(420, t + 0.055);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1400, t);
        bp.Q.setValueAtTime(3.2, t);
        cg.gain.setValueAtTime(0.012 * v, t + 0.015);
        cg.gain.exponentialRampToValueAtTime(0.0005, t + 0.06);
        clink.connect(bp);
        bp.connect(cg);
        cg.connect(this.getOutputNode(ctx));
        clink.start(t + 0.015);
        clink.stop(t + 0.065);
        break;
      }

      case 'ironblade':
      case 'pikeguard': {
        // Crisp infantry march step + faint mail rattle
        if (!this.canPlay(this.lastStepAt, 'infantry', 220)) return;
        this.playNoise(ctx, t, 0.052, 'bandpass', 430 + Math.random() * 110, 1.5, 0.02 * v, 2.0);
        if (Math.random() < 0.55) {
          this.playNoise(ctx, t + 0.01, 0.04, 'highpass', 3400, 1.0, 0.007 * v, 2.5);
        }
        break;
      }

      case 'swiftshot':
      case 'shadowblade': {
        // Light nimble footsteps on packed dirt
        if (!this.canPlay(this.lastStepAt, unitId, unitId === 'shadowblade' ? 200 : 250)) return;
        const pk = unitId === 'shadowblade' ? 0.011 * v : 0.015 * v;
        this.playNoise(ctx, t, 0.04, 'bandpass', 950 + Math.random() * 320, 1.6, pk, 2.4);
        break;
      }

      case 'miner': {
        // Soft boot step + cheerful gold sack jingle when hauling ore back!
        if (!this.canPlay(this.lastStepAt, 'miner', 270)) return;
        this.playNoise(ctx, t, 0.048, 'bandpass', 480 + Math.random() * 90, 1.4, 0.016 * v, 2.1);
        if (carryingGold) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          const f = 1950 + Math.random() * 480;
          osc.frequency.setValueAtTime(f, t + 0.01);
          osc.frequency.exponentialRampToValueAtTime(f * 1.18, t + 0.05);
          gain.gain.setValueAtTime(0.012 * v, t + 0.01);
          gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.075);
          osc.connect(gain);
          gain.connect(this.getOutputNode(ctx));
          osc.start(t + 0.01);
          osc.stop(t + 0.08);
        }
        break;
      }

      case 'cinderbrew': {
        // Quick step + faint glass bottle slosh/clink
        if (!this.canPlay(this.lastStepAt, 'cinder', 310)) return;
        this.playNoise(ctx, t, 0.045, 'bandpass', 560, 1.6, 0.014 * v, 2.0);
        const glass = ctx.createOscillator();
        const gg = ctx.createGain();
        glass.type = 'sine';
        glass.frequency.setValueAtTime(2400 + Math.random() * 400, t);
        gg.gain.setValueAtTime(0.008 * v, t);
        gg.gain.exponentialRampToValueAtTime(0.0004, t + 0.045);
        glass.connect(gg);
        gg.connect(this.getOutputNode(ctx));
        glass.start(t);
        glass.stop(t + 0.05);
        break;
      }

      case 'sunherald': {
        // Soft robe step + tiny radiant chime
        if (!this.canPlay(this.lastStepAt, 'sun', 420)) return;
        const chime = ctx.createOscillator();
        const cg = ctx.createGain();
        chime.type = 'sine';
        chime.frequency.setValueAtTime(1180 + Math.random() * 120, t);
        cg.gain.setValueAtTime(0.007 * v, t);
        cg.gain.exponentialRampToValueAtTime(0.0004, t + 0.1);
        chime.connect(cg);
        cg.connect(this.getOutputNode(ctx));
        chime.start(t);
        chime.stop(t + 0.11);
        break;
      }

      case 'frostcaster': {
        // Delicate crystalline crunch on frosted earth
        if (!this.canPlay(this.lastStepAt, 'frost', 360)) return;
        this.playNoise(ctx, t, 0.055, 'highpass', 3200, 1.5, 0.012 * v, 2.0);
        break;
      }

      case 'arcanist': {
        // Gentle arcane glide hum
        if (!this.canPlay(this.lastStepAt, 'arcane', 440)) return;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(420, t);
        osc.frequency.exponentialRampToValueAtTime(510, t + 0.08);
        g.gain.setValueAtTime(0.008 * v, t);
        g.gain.exponentialRampToValueAtTime(0.0004, t + 0.1);
        osc.connect(g);
        g.connect(this.getOutputNode(ctx));
        osc.start(t);
        osc.stop(t + 0.11);
        break;
      }

      case 'necromancer': {
        // Faint eerie shadow whisper drift
        if (!this.canPlay(this.lastStepAt, 'necro', 460)) return;
        this.playNoise(ctx, t, 0.11, 'bandpass', 620, 4.0, 0.011 * v, 1.6, 360);
        break;
      }

      case 'storm_caller': {
        // Subtle electric static footstep crackle
        if (!this.canPlay(this.lastStepAt, 'storm', 380)) return;
        this.playNoise(ctx, t, 0.045, 'highpass', 4200, 1.8, 0.013 * v, 2.6);
        break;
      }
    }
  }

  // ---- Per-Unit Attack Dispatcher ----

  public playUnitAttack(unitId: UnitId, vol = 1) {
    switch (unitId) {
      case 'ironblade':
        this.playSword(vol);
        break;
      case 'aegiswall':
        this.playShieldClang(vol);
        break;
      case 'pikeguard':
        this.playSpear(vol);
        break;
      case 'shadowblade':
        this.playDagger(vol);
        break;
      case 'thunderhoof':
        this.playSpear(vol * 0.9);
        break;
      case 'swiftshot':
        this.playBow(vol);
        break;
      case 'frostcaster':
        this.playIceCast(vol);
        break;
      case 'cinderbrew':
        this.playFireBomb(vol);
        break;
      case 'boulderbreaker':
        this.playCatapultFire(vol);
        break;
      case 'sunherald':
        this.playHealPulse(vol);
        break;
      case 'warlord':
        this.playWarlordSlam(vol);
        break;
      case 'iron_golem':
        this.playIronGolemSlam(vol);
        break;
      case 'arcanist':
        this.playArcaneOrb(vol);
        break;
      case 'necromancer':
        this.playCurseBolt(vol);
        break;
      case 'storm_caller':
        this.playLightningStrike(vol);
        break;
      case 'miner':
        this.playPickaxe(vol);
        break;
    }
  }

  public playSword(vol = 1) {
    const v = this.clampVol(vol);
    if (v <= 0.05 || !this.canPlay(this.lastAtkAt, 'sword', 55)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    // Sharp steel clash scrape burst
    this.playNoise(ctx, t, 0.085, 'bandpass', 2700 + Math.random() * 800, 2.4, 0.055 * v, 1.8, 1200);

    // Metallic blade ring harmonics (two slightly detuned high frequencies)
    const base = 1320 + Math.random() * 260;
    [base, base * 1.47].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.78, t + 0.14);
      gain.gain.setValueAtTime((i === 0 ? 0.038 : 0.022) * v, t);
      gain.gain.exponentialRampToValueAtTime(0.0005, t + (i === 0 ? 0.15 : 0.19));
      osc.connect(gain);
      gain.connect(this.getOutputNode(ctx));
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  public playShieldClang(vol = 1) {
    const v = this.clampVol(vol);
    if (v <= 0.05 || !this.canPlay(this.lastAtkAt, 'shield', 65)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    // Deep shield body thump
    const thump = ctx.createOscillator();
    const tg = ctx.createGain();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(210 + Math.random() * 35, t);
    thump.frequency.exponentialRampToValueAtTime(68, t + 0.12);
    tg.gain.setValueAtTime(0.085 * v, t);
    tg.gain.exponentialRampToValueAtTime(0.0006, t + 0.13);
    thump.connect(tg);
    tg.connect(this.getOutputNode(ctx));
    thump.start(t);
    thump.stop(t + 0.14);

    // Thick iron rim clang
    const ring = ctx.createOscillator();
    const rg = ctx.createGain();
    ring.type = 'square';
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(980 + Math.random() * 140, t);
    bp.Q.setValueAtTime(4.2, t);
    ring.frequency.setValueAtTime(760 + Math.random() * 90, t);
    ring.frequency.exponentialRampToValueAtTime(430, t + 0.14);
    rg.gain.setValueAtTime(0.055 * v, t);
    rg.gain.exponentialRampToValueAtTime(0.0005, t + 0.16);
    ring.connect(bp);
    bp.connect(rg);
    rg.connect(this.getOutputNode(ctx));
    ring.start(t);
    ring.stop(t + 0.17);
  }

  public playBow(vol = 1) {
    const v = this.clampVol(vol);
    if (v <= 0.05 || !this.canPlay(this.lastAtkAt, 'bow', 65)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    // Taut bowstring twang
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420 + Math.random() * 55, t);
    osc.frequency.exponentialRampToValueAtTime(118, t + 0.11);
    gain.gain.setValueAtTime(0.055 * v, t);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.12);
    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc.stop(t + 0.13);

    // Arrow fletching air whoosh
    this.playNoise(ctx, t, 0.09, 'bandpass', 1800, 1.8, 0.025 * v, 1.6, 680);
  }

  public playSpear(vol = 1) {
    const v = this.clampVol(vol);
    if (v <= 0.05 || !this.canPlay(this.lastAtkAt, 'spear', 60)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    // Rapid shaft thrust whoosh
    this.playNoise(ctx, t, 0.075, 'bandpass', 1100, 1.9, 0.036 * v, 1.6, 360);

    // Crisp iron tip puncture/clang
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(460 + Math.random() * 80, t + 0.015);
    osc.frequency.exponentialRampToValueAtTime(140, t + 0.085);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, t);
    gain.gain.setValueAtTime(0.036 * v, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.095);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t + 0.015);
    osc.stop(t + 0.1);
  }

  public playCharge(vol = 1) {
    const v = this.clampVol(vol);
    if (v <= 0.05) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    // Thunderous cavalry impact boom
    const boom = ctx.createOscillator();
    const bg = ctx.createGain();
    boom.type = 'sawtooth';
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, t);
    boom.frequency.setValueAtTime(195, t);
    boom.frequency.exponentialRampToValueAtTime(46, t + 0.25);
    bg.gain.setValueAtTime(0.13 * v, t);
    bg.gain.exponentialRampToValueAtTime(0.0008, t + 0.27);
    boom.connect(lp);
    lp.connect(bg);
    bg.connect(this.getOutputNode(ctx));
    boom.start(t);
    boom.stop(t + 0.28);

    // Spirited warhorse snort/exhale
    this.playNoise(ctx, t, 0.14, 'bandpass', 1100, 2.6, 0.055 * v, 1.5, 420);

    // Steel lance impact ring
    this.playSword(v * 0.7);
  }

  public playCatapultFire(vol = 1) {
    const v = this.clampVol(vol);
    if (v <= 0.05) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    // Wooden tension winch creak
    const creak = ctx.createOscillator();
    const cg = ctx.createGain();
    creak.type = 'sawtooth';
    creak.frequency.setValueAtTime(115, t);
    creak.frequency.linearRampToValueAtTime(190, t + 0.08);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(480, t);
    bp.Q.setValueAtTime(3.0, t);
    cg.gain.setValueAtTime(0.05 * v, t);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    creak.connect(bp);
    bp.connect(cg);
    cg.connect(this.getOutputNode(ctx));
    creak.start(t);
    creak.stop(t + 0.11);

    // Heavy timber arm release thwack
    const arm = ctx.createOscillator();
    const ag = ctx.createGain();
    arm.type = 'triangle';
    arm.frequency.setValueAtTime(155, t + 0.04);
    arm.frequency.exponentialRampToValueAtTime(46, t + 0.26);
    ag.gain.setValueAtTime(0.14 * v, t + 0.04);
    ag.gain.exponentialRampToValueAtTime(0.0008, t + 0.28);
    arm.connect(ag);
    ag.connect(this.getOutputNode(ctx));
    arm.start(t + 0.04);
    arm.stop(t + 0.29);

    // Deep sling air whoosh
    this.playNoise(ctx, t + 0.03, 0.22, 'bandpass', 520, 1.3, 0.075 * v, 1.3, 180);
  }

  public playBoulderImpact(vol = 1) {
    const v = this.clampVol(vol);
    if (v <= 0.05) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    // 1. Massive sub-bass earth-shaking drop
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(102, t);
    sub.frequency.exponentialRampToValueAtTime(22, t + 0.56);
    sg.gain.setValueAtTime(0.32 * v, t);
    sg.gain.exponentialRampToValueAtTime(0.0008, t + 0.6);
    sub.connect(sg);
    sg.connect(this.getOutputNode(ctx));
    sub.start(t);
    sub.stop(t + 0.62);

    // 2. Heavy seismic ground punch (low sawtooth filtered)
    const quake = ctx.createOscillator();
    const qlp = ctx.createBiquadFilter();
    const qg = ctx.createGain();
    quake.type = 'sawtooth';
    quake.frequency.setValueAtTime(68, t);
    quake.frequency.exponentialRampToValueAtTime(26, t + 0.42);
    qlp.type = 'lowpass';
    qlp.frequency.setValueAtTime(240, t);
    qg.gain.setValueAtTime(0.15 * v, t);
    qg.gain.exponentialRampToValueAtTime(0.0008, t + 0.46);
    quake.connect(qlp);
    qlp.connect(qg);
    qg.connect(this.getOutputNode(ctx));
    quake.start(t);
    quake.stop(t + 0.48);

    // 3. Initial boulder crunch & rock shatter crack
    this.playNoise(ctx, t, 0.28, 'lowpass', 980, 1.0, 0.22 * v, 1.5, 220);
    this.playNoise(ctx, t, 0.08, 'highpass', 1100, 1.2, 0.095 * v, 2.2);

    // 4. Cascading tumbling rubble & pebble echoes
    [0.09, 0.19, 0.31, 0.44].forEach((offset, idx) => {
      this.playNoise(
        ctx,
        t + offset,
        0.13 + idx * 0.03,
        'bandpass',
        640 - idx * 95 + Math.random() * 140,
        1.8,
        (0.085 - idx * 0.015) * v,
        1.6
      );
    });
  }

  public playIronGolemSlam(vol = 1) {
    const v = this.clampVol(vol);
    if (v <= 0.05) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    this.playBoulderImpact(v * 0.85);
    // Add resonant granite/iron harmonic ring
    const ring = ctx.createOscillator();
    const g = ctx.createGain();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(340, t);
    ring.frequency.exponentialRampToValueAtTime(110, t + 0.28);
    g.gain.setValueAtTime(0.075 * v, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.3);
    ring.connect(g);
    g.connect(this.getOutputNode(ctx));
    ring.start(t);
    ring.stop(t + 0.31);
  }

  public playWarlordSlam(vol = 1) {
    const v = this.clampVol(vol);
    if (v <= 0.05) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    this.playBoulderImpact(v * 0.95);
    // Titanic warlord club grunt/roar rumble
    const roar = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    roar.type = 'sawtooth';
    roar.frequency.setValueAtTime(115, t);
    roar.frequency.exponentialRampToValueAtTime(48, t + 0.34);
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(310, t);
    filt.Q.setValueAtTime(2.6, t);
    g.gain.setValueAtTime(0.095 * v, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.36);
    roar.connect(filt);
    filt.connect(g);
    g.connect(this.getOutputNode(ctx));
    roar.start(t);
    roar.stop(t + 0.38);
  }

  public playDagger(vol = 1) {
    const v = this.clampVol(vol);
    if (v <= 0.05 || !this.canPlay(this.lastAtkAt, 'dagger', 55)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    // Rapid twin blade slashes
    [0, 0.052].forEach((off, idx) => {
      this.playNoise(
        ctx,
        t + off,
        0.048,
        'bandpass',
        3200 + idx * 700 + Math.random() * 450,
        2.0,
        0.042 * v,
        1.9,
        1100
      );
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1650 + idx * 320 + Math.random() * 180, t + off);
      osc.frequency.exponentialRampToValueAtTime(420, t + off + 0.055);
      gain.gain.setValueAtTime(0.028 * v, t + off);
      gain.gain.exponentialRampToValueAtTime(0.0005, t + off + 0.06);
      osc.connect(gain);
      gain.connect(this.getOutputNode(ctx));
      osc.start(t + off);
      osc.stop(t + off + 0.065);
    });
  }

  public playBlock(vol = 1) {
    this.playShieldClang(vol * 0.85);
  }

  public playIceCast(vol = 1) {
    const v = this.clampVol(vol);
    if (v <= 0.05 || !this.canPlay(this.lastAtkAt, 'ice', 85)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, t);
    osc.frequency.exponentialRampToValueAtTime(1320, t + 0.11);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.22);
    gain.gain.setValueAtTime(0.048 * v, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc.stop(t + 0.25);
    this.playNoise(ctx, t, 0.16, 'highpass', 3600, 1.8, 0.02 * v, 1.8);
  }

  public playFireBomb(vol = 1) {
    const v = this.clampVol(vol);
    if (v <= 0.05 || !this.canPlay(this.lastAtkAt, 'fire', 80)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.playNoise(ctx, t, 0.26, 'bandpass', 460, 1.2, 0.13 * v, 1.2, 180);
    // Warm pop thump
    const pop = ctx.createOscillator();
    const pg = ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(180, t);
    pop.frequency.exponentialRampToValueAtTime(55, t + 0.14);
    pg.gain.setValueAtTime(0.09 * v, t);
    pg.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    pop.connect(pg);
    pg.connect(this.getOutputNode(ctx));
    pop.start(t);
    pop.stop(t + 0.17);
  }

  public playHealPulse(vol = 1) {
    const v = this.clampVol(vol);
    if (v <= 0.05) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + i * 0.045);
      gain.gain.setValueAtTime(0.032 * v, t + i * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.045 + 0.28);
      osc.connect(gain);
      gain.connect(this.getOutputNode(ctx));
      osc.start(t + i * 0.045);
      osc.stop(t + i * 0.045 + 0.3);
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

  public playPickaxe(vol = 1) {
    const v = this.clampVol(vol);
    if (v <= 0.05 || !this.canPlay(this.lastAtkAt, 'pickaxe', 95)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1650 + Math.random() * 320, t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.055);
    gain.gain.setValueAtTime(0.025 * v, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc.stop(t + 0.07);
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
    // Deep earth-shaking meteor impact
    this.playBoulderImpact(1.15);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, t);
    osc.frequency.exponentialRampToValueAtTime(22, t + 0.65);
    gain.gain.setValueAtTime(0.26, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.68);
    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc.stop(t + 0.7);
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

    [0, 0.11, 0.24].forEach((offset, idx) => {
      this.playNoise(ctx, t + offset, 0.22, 'bandpass', 520 - idx * 90, 1.4, 0.14 - idx * 0.025, 1.4);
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
    this.playNoise(ctx, t, 0.06, 'bandpass', 760 + Math.random() * 220, 1.6, 0.045, 1.4);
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
    this.playNoise(ctx, t, 0.09, 'lowpass', 480, 1.2, 0.06, 1.3);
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
      this.playNoise(ctx, t + offset, 0.28, 'lowpass', 420 - idx * 55, 1.2, 0.16 - idx * 0.025, 1.25);
    });
  }

  public playVictoryFanfare() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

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

  public playArcaneOrb(vol = 1) {
    const v = this.clampVol(vol);
    if (v <= 0.05 || !this.canPlay(this.lastAtkAt, 'arcane', 90)) return;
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
    gain.gain.setValueAtTime(0.08 * v, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc2.start(t);
    osc.stop(t + 0.26);
    osc2.stop(t + 0.26);
  }

  public playCurseBolt(vol = 1) {
    const v = this.clampVol(vol);
    if (v <= 0.05 || !this.canPlay(this.lastAtkAt, 'curse', 95)) return;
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
    gain.gain.setValueAtTime(0.075 * v, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.29);
    osc.connect(filt);
    filt.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(t);
    osc.stop(t + 0.3);
  }

  public playLightningStrike(vol = 1) {
    const v = this.clampVol(vol);
    if (v <= 0.05 || !this.canPlay(this.lastAtkAt, 'lightning', 95)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.playNoise(ctx, t, 0.28, 'highpass', 900, 1.0, 0.16 * v, 1.8);

    const crack = ctx.createOscillator();
    const cg = ctx.createGain();
    crack.type = 'sawtooth';
    crack.frequency.setValueAtTime(420, t);
    crack.frequency.exponentialRampToValueAtTime(48, t + 0.22);
    cg.gain.setValueAtTime(0.095 * v, t);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    crack.connect(cg);
    cg.connect(this.getOutputNode(ctx));
    crack.start(t);
    crack.stop(t + 0.25);

    // Distant rolling thunder tail
    this.playNoise(ctx, t + 0.08, 0.36, 'lowpass', 340, 1.0, 0.075 * v, 1.4, 140);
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

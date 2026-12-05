// 100% Procedural Web Audio API Engine: zone ambience, footsteps, combat, shields, spells & UI SFX

export type AudioElement =
  | 'physical'
  | 'fire'
  | 'water'
  | 'ice'
  | 'lightning'
  | 'wind'
  | 'earth'
  | 'holy'
  | 'poison'
  | 'shadow'
  | 'arcane';

export type AmbientZoneKey = 'village' | 'forest' | 'volcanic' | 'tundra' | 'ruins' | 'dungeon';
export type FootstepSurface = 'stone' | 'grass' | 'snow' | 'wood';

const VILLAGE_CHORDS = [
  [261.63, 329.63, 392.0, 523.25], // C major
  [220.0, 261.63, 329.63, 440.0],  // A minor
  [174.61, 220.0, 261.63, 349.23], // F major
  [196.0, 246.94, 293.66, 392.0],  // G major
];

export class ProceduralSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;

  private _enabled = true;
  private _volume = 0.72;
  private unlocked = false;

  // Continuous ambient loop nodes
  private currentZone: AmbientZoneKey | null = null;
  private ambientBedNodes: {
    source?: AudioBufferSourceNode;
    osc?: OscillatorNode;
    lfo?: OscillatorNode;
    filter?: BiquadFilterNode;
    gain?: GainNode;
  } | null = null;
  private ambientEventAcc = 0;
  private nextAmbientEventDelay = 1.4;
  private chordStep = 0;

  // Rising cast hum while reciting
  private castHumNodes: {
    osc1: OscillatorNode;
    osc2: OscillatorNode;
    filter: BiquadFilterNode;
    gain: GainNode;
    startTime: number;
  } | null = null;
  private sfxCooldowns = new Map<string, number>();

  private canPlaySfx(key: string, minGapMs: number): boolean {
    if (!this._enabled) return false;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.sfxCooldowns.get(key) ?? -1e9;
    if (now - prev < minGapMs) return false;
    this.sfxCooldowns.set(key, now);
    return true;
  }

  constructor() {
    try {
      const savedVol = typeof window !== 'undefined' ? window.localStorage.getItem('rpg_audio_volume') : null;
      if (savedVol !== null) {
        const parsed = Number(savedVol);
        if (Number.isFinite(parsed)) this._volume = Math.max(0, Math.min(1, parsed));
      }
    } catch {
      // ignore storage errors
    }
  }

  public get enabled(): boolean {
    return this._enabled;
  }

  public set enabled(val: boolean) {
    this._enabled = Boolean(val);
    this.syncMasterGain();
    if (!this._enabled) {
      this.stopCastHum();
    }
  }

  public get volume(): number {
    return this._volume;
  }

  public setVolume(vol: number): void {
    this._volume = Math.max(0, Math.min(1, Number.isFinite(vol) ? vol : 0.72));
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('rpg_audio_volume', String(this._volume));
      }
    } catch {
      // ignore
    }
    this.syncMasterGain();
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public unlock(): void {
    this.unlocked = true;
    const ctx = this.ensureCtx(true);
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  private syncMasterGain(): void {
    if (!this.ctx || !this.masterGain) return;
    const target = this._enabled ? this._volume : 0;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
  }

  private ensureCtx(allowWhenMuted = false): AudioContext | null {
    if (!this._enabled && !allowWhenMuted) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this._enabled ? this._volume : 0;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.92;
      this.sfxGain.connect(this.masterGain);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.55;
      this.ambientGain.connect(this.masterGain);
    }

    if (this.unlocked && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.whiteNoiseBuffer) {
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 2.0);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.whiteNoiseBuffer = buf;
    }

    if (!this.pinkNoiseBuffer) {
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 3.0);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }
      this.pinkNoiseBuffer = buf;
    }

    return this.ctx;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume = 0.08,
    delay = 0,
    bus: 'sfx' | 'ambient' = 'sfx'
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.sfxGain || !this.ambientGain) return;
    if (ctx.state === 'suspended') return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, freq), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + Math.max(0.01, duration));

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.02, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0005, now + duration);

    osc.connect(gain);
    gain.connect(bus === 'ambient' ? this.ambientGain : this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playFilteredNoise(
    startFreq: number,
    endFreq: number,
    duration: number,
    filterType: BiquadFilterType,
    volume = 0.09,
    q = 2.0,
    delay = 0,
    usePink = false,
    bus: 'sfx' | 'ambient' = 'sfx'
  ): void {
    const ctx = this.ensureCtx();
    const buf = usePink ? this.pinkNoiseBuffer : this.whiteNoiseBuffer;
    if (!ctx || !buf || !this.sfxGain || !this.ambientGain) return;
    if (ctx.state === 'suspended') return;

    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = duration > 1.5;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(40, startFreq), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + Math.max(0.01, duration));

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.03, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0005, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(bus === 'ambient' ? this.ambientGain : this.sfxGain);
    src.start(now, Math.random() * 0.4);
    src.stop(now + duration + 0.02);
  }

  // ==================== CONTINUOUS ZONE AMBIENCE ====================
  public setZone(zone: AmbientZoneKey): void {
    if (this.currentZone === zone && this.ambientBedNodes) return;
    this.currentZone = zone;
    this.ambientEventAcc = 0;
    this.nextAmbientEventDelay = zone === 'village' ? 0.5 : 0.9;
    this.rebuildAmbientBed(zone);
  }

  public stopAmbience(): void {
    this.currentZone = null;
    this.teardownAmbientBed(0.25);
  }

  private teardownAmbientBed(fadeSec = 0.6): void {
    const old = this.ambientBedNodes;
    this.ambientBedNodes = null;
    if (!old || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (old.gain) {
      try {
        old.gain.gain.cancelScheduledValues(now);
        old.gain.gain.setValueAtTime(old.gain.gain.value, now);
        old.gain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
      } catch {
        // ignore
      }
    }
    const stopAt = now + fadeSec + 0.06;
    try { old.source?.stop(stopAt); } catch { /* ignore */ }
    try { old.osc?.stop(stopAt); } catch { /* ignore */ }
    try { old.lfo?.stop(stopAt); } catch { /* ignore */ }
  }

  private rebuildAmbientBed(zone: AmbientZoneKey): void {
    this.teardownAmbientBed(0.55);
    const ctx = this.ensureCtx();
    if (!ctx || !this.ambientGain || !this.pinkNoiseBuffer || !this.whiteNoiseBuffer) return;
    if (ctx.state === 'suspended') return;

    const now = ctx.currentTime;
    const bedGain = ctx.createGain();
    bedGain.gain.setValueAtTime(0.0001, now);
    bedGain.connect(this.ambientGain);

    const nodes: NonNullable<typeof this.ambientBedNodes> = { gain: bedGain };

    if (zone === 'village') {
      // Soft breeze bed
      const src = ctx.createBufferSource();
      src.buffer = this.pinkNoiseBuffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      src.connect(filter);
      filter.connect(bedGain);
      src.start(now);
      bedGain.gain.linearRampToValueAtTime(0.045, now + 1.2);
      nodes.source = src;
      nodes.filter = filter;
    } else if (zone === 'forest') {
      // Gentle rustling wind through leaves
      const src = ctx.createBufferSource();
      src.buffer = this.pinkNoiseBuffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 460;
      filter.Q.value = 1.4;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.16;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      src.connect(filter);
      filter.connect(bedGain);
      src.start(now);
      lfo.start(now);
      bedGain.gain.linearRampToValueAtTime(0.08, now + 1.2);
      nodes.source = src;
      nodes.filter = filter;
      nodes.lfo = lfo;
    } else if (zone === 'volcanic') {
      // Deep magma rumble
      const src = ctx.createBufferSource();
      src.buffer = this.pinkNoiseBuffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 135;
      filter.Q.value = 2.6;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 48;
      const oscGain = ctx.createGain();
      oscGain.gain.value = 0.25;
      osc.connect(oscGain);
      oscGain.connect(bedGain);
      src.connect(filter);
      filter.connect(bedGain);
      src.start(now);
      osc.start(now);
      bedGain.gain.linearRampToValueAtTime(0.16, now + 1.1);
      nodes.source = src;
      nodes.filter = filter;
      nodes.osc = osc;
    } else if (zone === 'tundra') {
      // High icy howling wind
      const src = ctx.createBufferSource();
      src.buffer = this.whiteNoiseBuffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1050;
      filter.Q.value = 4.2;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.24;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 390;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      src.connect(filter);
      filter.connect(bedGain);
      src.start(now);
      lfo.start(now);
      bedGain.gain.linearRampToValueAtTime(0.075, now + 1.1);
      nodes.source = src;
      nodes.filter = filter;
      nodes.lfo = lfo;
    } else if (zone === 'ruins') {
      // Hollow eerie dusk wind
      const src = ctx.createBufferSource();
      src.buffer = this.pinkNoiseBuffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 310;
      filter.Q.value = 3.2;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.12;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 95;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      src.connect(filter);
      filter.connect(bedGain);
      src.start(now);
      lfo.start(now);
      bedGain.gain.linearRampToValueAtTime(0.085, now + 1.1);
      nodes.source = src;
      nodes.filter = filter;
      nodes.lfo = lfo;
    } else {
      // Dungeon: low tense drone
      const src = ctx.createBufferSource();
      src.buffer = this.pinkNoiseBuffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 180;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = 58;
      const oscGain = ctx.createGain();
      oscGain.gain.value = 0.18;
      osc.connect(oscGain);
      oscGain.connect(bedGain);
      src.connect(filter);
      filter.connect(bedGain);
      src.start(now);
      osc.start(now);
      bedGain.gain.linearRampToValueAtTime(0.13, now + 1.0);
      nodes.source = src;
      nodes.filter = filter;
      nodes.osc = osc;
    }

    this.ambientBedNodes = nodes;
  }

  public updateAmbience(dt: number, zone?: AmbientZoneKey): void {
    if (!this._enabled) return;
    if (zone && zone !== this.currentZone) {
      this.setZone(zone);
    } else if (zone && !this.ambientBedNodes && this.unlocked) {
      this.rebuildAmbientBed(zone);
    }

    if (!this.currentZone || !this.ctx || this.ctx.state === 'suspended') return;
    this.ambientEventAcc += dt;
    if (this.ambientEventAcc < this.nextAmbientEventDelay) return;
    this.ambientEventAcc = 0;

    if (this.currentZone === 'village') {
      // Medieval harp/lute arpeggio chord progression
      const chord = VILLAGE_CHORDS[this.chordStep % VILLAGE_CHORDS.length];
      this.chordStep++;
      chord.forEach((note, idx) => {
        this.playTone(note, note * 0.997, 1.35, 'triangle', 0.032, idx * 0.24, 'ambient');
        this.playTone(note * 2, note * 1.995, 0.7, 'sine', 0.012, idx * 0.24, 'ambient');
      });
      this.nextAmbientEventDelay = 3.2 + Math.random() * 1.2;
    } else if (this.currentZone === 'forest') {
      // Occasional bird chirps
      const base = 1650 + Math.random() * 850;
      const chirps = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < chirps; i++) {
        const d = i * 0.13;
        this.playTone(base, base * (1.2 + Math.random() * 0.25), 0.075, 'sine', 0.026, d, 'ambient');
      }
      this.nextAmbientEventDelay = 2.8 + Math.random() * 3.8;
    } else if (this.currentZone === 'volcanic') {
      // Fire crackles & magma pops
      const pops = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < pops; i++) {
        const d = Math.random() * 0.45;
        this.playFilteredNoise(
          1600 + Math.random() * 1800,
          450,
          0.045,
          'bandpass',
          0.055,
          4.5,
          d,
          false,
          'ambient'
        );
      }
      if (Math.random() < 0.35) {
        this.playTone(85, 36, 0.5, 'sine', 0.06, 0, 'ambient');
      }
      this.nextAmbientEventDelay = 0.65 + Math.random() * 1.1;
    } else if (this.currentZone === 'tundra') {
      // Crystal frost chime gust
      this.playFilteredNoise(1800, 900, 1.1, 'bandpass', 0.04, 6.0, 0, false, 'ambient');
      this.nextAmbientEventDelay = 2.4 + Math.random() * 2.5;
    } else if (this.currentZone === 'ruins') {
      // Distant spectral chime
      const pitch = [392, 440, 523.25, 329.63][Math.floor(Math.random() * 4)];
      this.playTone(pitch, pitch * 0.99, 1.6, 'sine', 0.028, 0, 'ambient');
      this.nextAmbientEventDelay = 3.5 + Math.random() * 3.0;
    } else if (this.currentZone === 'dungeon') {
      // Reverberant water drip or distant metallic echo
      if (Math.random() < 0.65) {
        const f = 920 + Math.random() * 420;
        this.playTone(f, f * 1.48, 0.08, 'sine', 0.036, 0, 'ambient');
        this.playTone(f, f * 1.44, 0.07, 'sine', 0.016, 0.22, 'ambient');
      } else {
        this.playTone(210, 195, 1.2, 'triangle', 0.025, 0, 'ambient');
        this.playFilteredNoise(1200, 600, 0.35, 'bandpass', 0.022, 6.0, 0.05, false, 'ambient');
      }
      this.nextAmbientEventDelay = 1.8 + Math.random() * 2.6;
    }
  }

  // ==================== FOOTSTEPS ====================
  public playFootstep(surface: FootstepSurface = 'stone'): void {
    const jitter = 0.9 + Math.random() * 0.2;
    if (surface === 'snow') {
      this.playFilteredNoise(2100 * jitter, 3800 * jitter, 0.085, 'highpass', 0.045, 2.2);
      this.playTone(130 * jitter, 80, 0.055, 'triangle', 0.025);
    } else if (surface === 'grass') {
      this.playFilteredNoise(1400 * jitter, 520, 0.08, 'bandpass', 0.045, 1.6, 0, true);
      this.playTone(95 * jitter, 55, 0.05, 'sine', 0.028);
    } else if (surface === 'wood') {
      this.playTone(175 * jitter, 98, 0.06, 'triangle', 0.05);
      this.playFilteredNoise(650 * jitter, 280, 0.045, 'bandpass', 0.032, 2.4);
    } else {
      // Stone tap
      this.playTone(195 * jitter, 85, 0.048, 'triangle', 0.042);
      this.playFilteredNoise(1900 * jitter, 850, 0.04, 'bandpass', 0.038, 2.8);
    }
  }

  // ==================== COMBAT, SHIELD & SPELL CAST HUM ====================
  public playBasicSwing(classId?: string): void {
    if (classId === 'vanguard') {
      this.playFilteredNoise(1400, 260, 0.16, 'bandpass', 0.09, 1.4);
      this.playTone(180, 65, 0.13, 'triangle', 0.055);
    } else if (classId === 'mage' || classId === 'healer') {
      this.playFilteredNoise(2200, 680, 0.12, 'bandpass', 0.065, 2.2);
      this.playTone(360, 190, 0.1, 'sine', 0.04);
    } else {
      this.playFilteredNoise(2400, 420, 0.12, 'bandpass', 0.085, 1.6);
      this.playTone(250, 95, 0.1, 'triangle', 0.05);
    }
  }

  public playShieldBlock(heavy = false): void {
    if (!this.canPlaySfx('block', 50)) return;
    const base = heavy ? 540 : 720;
    this.playTone(base, base * 0.88, 0.2, 'triangle', 0.1);
    this.playTone(base * 1.62, base * 1.5, 0.24, 'sine', 0.075, 0.01);
    this.playTone(135, 55, 0.12, 'sine', 0.11);
    this.playFilteredNoise(2600, 750, 0.12, 'bandpass', 0.08, 3.0);
  }

  public playGearBreak(): void {
    // Metallic + crystalline shatter
    this.playTone(1180, 240, 0.34, 'sawtooth', 0.11);
    this.playTone(1840, 620, 0.28, 'triangle', 0.09, 0.03);
    this.playFilteredNoise(4600, 520, 0.36, 'highpass', 0.14, 1.6);
    this.playTone(140, 42, 0.28, 'sine', 0.12, 0.02);
  }

  public playResisted(): void {
    if (!this.canPlaySfx('resist', 65)) return;
    this.playTone(320, 480, 0.1, 'sine', 0.055);
    this.playTone(480, 290, 0.12, 'triangle', 0.045, 0.04);
  }

  public playHit(): void {
    if (!this.canPlaySfx('hit', 45)) return;
    this.playTone(210, 75, 0.09, 'sawtooth', 0.075);
    this.playFilteredNoise(900, 220, 0.07, 'lowpass', 0.065, 1.5);
  }

  public playCrit(): void {
    if (!this.canPlaySfx('crit', 55)) return;
    this.playTone(340, 95, 0.14, 'sawtooth', 0.095);
    this.playTone(880, 1320, 0.12, 'triangle', 0.075);
    this.playFilteredNoise(2400, 500, 0.12, 'bandpass', 0.095, 2.0);
  }

  public startCastHum(element: AudioElement = 'arcane'): void {
    if (!this._enabled) return;
    const ctx = this.ensureCtx();
    if (!ctx || !this.sfxGain || ctx.state === 'suspended') return;
    if (this.castHumNodes) return;

    const now = ctx.currentTime;
    const baseFreq =
      element === 'fire'
        ? 145
        : element === 'ice'
        ? 290
        : element === 'lightning'
        ? 230
        : element === 'holy'
        ? 260
        : element === 'poison'
        ? 165
        : 210;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(baseFreq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(baseFreq * 1.5, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.032, now + 0.25);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc1.start(now);
    osc2.start(now);

    this.castHumNodes = { osc1, osc2, filter, gain, startTime: now };
  }

  public updateCastHum(active: boolean, element: AudioElement = 'arcane'): void {
    if (!active || !this._enabled) {
      if (this.castHumNodes) this.stopCastHum();
      return;
    }
    if (!this.castHumNodes) {
      this.startCastHum(element);
      return;
    }
    const ctx = this.ctx;
    if (!ctx) return;
    const elapsed = Math.min(8, Math.max(0, ctx.currentTime - this.castHumNodes.startTime));
    const rise = 1 + elapsed * 0.085;
    const base =
      element === 'fire'
        ? 145
        : element === 'ice'
        ? 290
        : element === 'lightning'
        ? 230
        : element === 'holy'
        ? 260
        : element === 'poison'
        ? 165
        : 210;
    this.castHumNodes.osc1.frequency.setTargetAtTime(base * rise, ctx.currentTime, 0.08);
    this.castHumNodes.osc2.frequency.setTargetAtTime(base * 1.5 * rise, ctx.currentTime, 0.08);
    this.castHumNodes.filter.frequency.setTargetAtTime(620 + elapsed * 140, ctx.currentTime, 0.08);
  }

  public stopCastHum(): void {
    const hum = this.castHumNodes;
    this.castHumNodes = null;
    if (!hum || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      hum.gain.gain.cancelScheduledValues(now);
      hum.gain.gain.setValueAtTime(hum.gain.gain.value, now);
      hum.gain.gain.linearRampToValueAtTime(0.0001, now + 0.12);
      hum.osc1.stop(now + 0.14);
      hum.osc2.stop(now + 0.14);
    } catch {
      // ignore
    }
  }

  public playCast(): void {
    this.playCastStart('arcane');
  }

  public playCastStart(element: AudioElement = 'arcane'): void {
    if (element === 'fire') {
      this.playFilteredNoise(260, 1400, 0.26, 'bandpass', 0.08, 3.2);
      this.playTone(190, 420, 0.24, 'sawtooth', 0.05);
    } else if (element === 'ice') {
      this.playTone(620, 1280, 0.22, 'sine', 0.06);
      this.playTone(930, 1860, 0.2, 'triangle', 0.04, 0.04);
    } else if (element === 'lightning') {
      this.playFilteredNoise(1800, 4200, 0.18, 'highpass', 0.07, 4.0);
      this.playTone(460, 920, 0.18, 'square', 0.04);
    } else if (element === 'holy') {
      this.playTone(440, 660, 0.25, 'sine', 0.06);
      this.playTone(660, 880, 0.26, 'triangle', 0.045, 0.03);
    } else if (element === 'poison') {
      this.playFilteredNoise(700, 1800, 0.24, 'bandpass', 0.07, 5.0);
      this.playTone(220, 310, 0.22, 'triangle', 0.045);
    } else if (element === 'physical') {
      this.playTone(150, 260, 0.16, 'triangle', 0.07);
      this.playFilteredNoise(600, 1500, 0.15, 'bandpass', 0.06, 1.8);
    } else {
      this.playTone(360, 720, 0.22, 'sine', 0.055);
      this.playTone(540, 1080, 0.24, 'triangle', 0.045, 0.03);
    }
  }

  public playCastReady(): void {
    this.playTone(587, 880, 0.14, 'triangle', 0.07);
    this.playTone(1174, 1480, 0.22, 'sine', 0.06, 0.05);
  }

  public playSkillLaunch(skillKind?: string, element: AudioElement = 'arcane'): void {
    this.stopCastHum();
    this.playTone(155, 48, 0.22, 'sine', 0.11);

    if (skillKind === 'shield' || skillKind === 'team_shield' || skillKind === 'channel_aegis') {
      this.playShield();
      return;
    }
    if (skillKind === 'heal' || skillKind === 'purify' || skillKind === 'sanctuary' || skillKind === 'revive_nova') {
      this.playHeal(skillKind === 'revive_nova');
      return;
    }

    if (element === 'fire' || skillKind === 'fireball' || skillKind === 'meteor') {
      this.playFilteredNoise(1400, 180, 0.38, 'lowpass', 0.14, 1.6);
      this.playTone(260, 58, 0.34, 'sawtooth', 0.085);
    } else if (element === 'ice' || skillKind === 'lance') {
      this.playFilteredNoise(3800, 900, 0.24, 'bandpass', 0.11, 3.8);
      this.playTone(1240, 480, 0.22, 'triangle', 0.075);
    } else if (element === 'lightning' || skillKind === 'chain') {
      this.playFilteredNoise(4600, 650, 0.22, 'highpass', 0.12, 2.2);
      this.playTone(760, 140, 0.19, 'sawtooth', 0.075);
    } else if (element === 'poison') {
      this.playFilteredNoise(2200, 450, 0.28, 'bandpass', 0.1, 4.5);
      this.playTone(320, 110, 0.24, 'triangle', 0.06);
    } else if (
      element === 'physical' ||
      skillKind === 'slash' ||
      skillKind === 'slam' ||
      skillKind === 'whirl' ||
      skillKind === 'dash_strike'
    ) {
      this.playFilteredNoise(2200, 350, 0.22, 'bandpass', 0.12, 1.4);
      this.playTone(280, 75, 0.18, 'sawtooth', 0.08);
    } else {
      this.playFilteredNoise(2600, 420, 0.28, 'bandpass', 0.11, 2.4);
      this.playTone(580, 190, 0.26, 'triangle', 0.08);
    }
  }

  public playChannelTick(element: AudioElement = 'arcane'): void {
    const freq = element === 'fire' ? 190 : element === 'ice' ? 760 : element === 'holy' ? 520 : 410;
    this.playTone(freq, freq * 1.12, 0.11, 'sine', 0.032);
  }

  public playShield(): void {
    this.playTone(330, 660, 0.2, 'triangle', 0.08);
    this.playTone(495, 990, 0.28, 'sine', 0.07, 0.04);
    this.playFilteredNoise(1800, 900, 0.18, 'bandpass', 0.06, 4.0);
  }

  public playHeal(epic = false): void {
    this.playTone(523.25, 659.25, 0.2, 'sine', 0.075);
    this.playTone(659.25, 783.99, 0.24, 'sine', 0.075, 0.06);
    this.playTone(783.99, 1046.5, epic ? 0.42 : 0.28, 'triangle', 0.075, 0.12);
  }

  public playPotion(): void {
    this.playTone(380, 640, 0.09, 'sine', 0.075);
    this.playTone(580, 960, 0.13, 'triangle', 0.065, 0.07);
  }

  // ==================== UI, INVENTORY & ECONOMY SFX ====================
  public playEquip(): void {
    this.playTone(240, 430, 0.08, 'triangle', 0.075);
    this.playFilteredNoise(1600, 580, 0.06, 'bandpass', 0.065, 2.4, 0.02);
  }

  public playCoins(): void {
    if (!this.canPlaySfx('coins', 55)) return;
    this.playTone(1568, 1760, 0.08, 'sine', 0.065);
    this.playTone(2093, 2349, 0.11, 'sine', 0.055, 0.05);
    this.playTone(2637, 2637, 0.14, 'triangle', 0.04, 0.09);
  }

  public playCraft(): void {
    // Blacksmith anvil ring + quench hiss
    this.playTone(1320, 1260, 0.22, 'triangle', 0.09);
    this.playTone(1980, 1910, 0.26, 'sine', 0.06, 0.01);
    this.playTone(165, 65, 0.1, 'sine', 0.08);
    this.playFilteredNoise(3200, 1100, 0.22, 'highpass', 0.05, 1.8, 0.1);
  }

  public playRepair(): void {
    // Crisp anvil clink + whetstone slide
    this.playTone(1480, 1420, 0.16, 'triangle', 0.08);
    this.playTone(2220, 2140, 0.18, 'sine', 0.05, 0.03);
    this.playFilteredNoise(2400, 4200, 0.14, 'bandpass', 0.045, 3.0, 0.05);
  }

  public playLevelUp(): void {
    this.playTone(440, 660, 0.16, 'triangle', 0.08);
    this.playTone(660, 880, 0.2, 'triangle', 0.08, 0.1);
    this.playTone(880, 1320, 0.36, 'sine', 0.085, 0.2);
  }

  public playPickup(): void {
    if (!this.canPlaySfx('pickup', 45)) return;
    this.playTone(580, 920, 0.09, 'sine', 0.06);
  }

  public playWeakCrit(): void {
    if (!this.canPlaySfx('weak_crit', 55)) return;
    this.playTone(620, 1240, 0.14, 'triangle', 0.085);
    this.playTone(930, 1560, 0.18, 'sine', 0.075, 0.03);
    this.playFilteredNoise(2400, 900, 0.16, 'bandpass', 0.07, 2.5);
  }

  public playAbsorb(): void {
    if (!this.canPlaySfx('absorb', 60)) return;
    this.playTone(320, 560, 0.22, 'sine', 0.06);
    this.playTone(480, 720, 0.24, 'triangle', 0.045, 0.04);
  }

  public playChestUnlock(): void {
    // Crisp lock-release click followed by radiant golden chest chord
    this.playFilteredNoise(2600, 1200, 0.08, 'bandpass', 0.075, 2.2);
    this.playTone(523.25, 587.33, 0.16, 'triangle', 0.085, 0.04);
    this.playTone(659.25, 783.99, 0.22, 'triangle', 0.085, 0.11);
    this.playTone(1046.5, 1318.5, 0.42, 'sine', 0.09, 0.18);
  }

  public playChestLocked(): void {
    // Heavy iron chain rattle / sealed padlock thud
    this.playTone(145, 92, 0.14, 'sawtooth', 0.065);
    this.playTone(110, 78, 0.16, 'triangle', 0.07, 0.05);
    this.playFilteredNoise(950, 420, 0.12, 'bandpass', 0.06, 3.0, 0.02);
  }
}

export const soundEngine = new ProceduralSoundEngine();

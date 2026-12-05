import type { SettingsState } from '../../shared/types';

class HorrorSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private ambientOsc1: OscillatorNode | null = null;
  private ambientOsc2: OscillatorNode | null = null;
  private isAmbientRunning = false;
  private settings: SettingsState = {
    masterVolume: 0.7,
    voiceVolume: 0.85,
    sfxVolume: 0.75,
    horrorIntensity: 'NORMAL',
    graphicsQuality: 'MEDIUM',
    brightness: 1.15,
    showNoiseRing: true,
    mouseSensitivity: 1.0,
    invertY: false,
    railMode: false,
    jumpscaresEnabled: true,
    flashingEffects: true,
    reducedMotion: false,
    subtitlesEnabled: true,
    untimedMode: false,
  };

  public updateSettings(next: SettingsState) {
    this.settings = next;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        Math.min(0.85, next.masterVolume),
        this.ctx.currentTime,
        0.1
      );
    }
  }

  public initAudio() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = Math.min(0.8, this.settings.masterVolume);

      // Master bus limiter so jumpscare peaks stay controlled and never clip
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -8;
      limiter.knee.value = 12;
      limiter.ratio.value = 12;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.15;

      this.masterGain.connect(limiter);
      limiter.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public startAmbient() {
    this.initAudio();
    if (!this.ctx || !this.masterGain || this.isAmbientRunning) return;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    this.ambientFilter = filter;

    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0.08 * this.settings.sfxVolume;

    this.ambientOsc1 = this.ctx.createOscillator();
    this.ambientOsc1.type = 'sawtooth';
    this.ambientOsc1.frequency.value = 54;

    this.ambientOsc2 = this.ctx.createOscillator();
    this.ambientOsc2.type = 'sine';
    this.ambientOsc2.frequency.value = 55.3; // eerie slow beating

    this.ambientOsc1.connect(filter);
    this.ambientOsc2.connect(filter);
    filter.connect(this.ambientGain);
    this.ambientGain.connect(this.masterGain);

    this.ambientOsc1.start();
    this.ambientOsc2.start();
    this.isAmbientRunning = true;
  }

  /** Mute all procedural audio while an ending video plays (the video has its own soundtrack). */
  public setCutsceneMute(muted: boolean) {
    this.stopEcho();
    this.stopDangerMusic();
    if (!this.ctx || !this.masterGain) return;
    const target = muted ? 0 : Math.min(0.8, this.settings.masterVolume);
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.15);
  }

  public setThreatTension(threatLevel: number) {
    if (!this.ctx || !this.ambientGain || !this.ambientOsc2) return;
    const normalized = Math.max(0, Math.min(1, threatLevel / 100));
    const targetGain = (0.06 + normalized * 0.1) * this.settings.sfxVolume;
    this.ambientGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.5);
    this.ambientOsc2.frequency.setTargetAtTime(
      55.3 + normalized * 3.2,
      this.ctx.currentTime,
      0.5
    );
  }

  private getSfxGain(scale: number): number {
    return Math.min(0.65, scale * this.settings.sfxVolume);
  }

  public playClick() {
    this.initAudio();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.045);
    gain.gain.setValueAtTime(this.getSfxGain(0.08), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playGlitch() {
    this.initAudio();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 0.16;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (i % 90 < 45 ? 1 : 0.2);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(this.getSfxGain(0.18), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
  }

  public playKnock() {
    this.initAudio();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [0, 0.24, 0.52].forEach((offset) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(115, now + offset);
      osc.frequency.exponentialRampToValueAtTime(42, now + offset + 0.12);
      gain.gain.setValueAtTime(this.getSfxGain(0.28), now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.15);
    });
  }

  public playDoorCreak() {
    this.initAudio();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.linearRampToValueAtTime(340, now + 0.35);
    osc.frequency.linearRampToValueAtTime(160, now + 0.7);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(this.getSfxGain(0.1), now + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.75);
  }

  public playBreachAlarm() {
    this.initAudio();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [0, 0.45, 0.9].forEach((offset) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(440, now + offset);
      osc.frequency.linearRampToValueAtTime(280, now + offset + 0.36);
      gain.gain.setValueAtTime(this.getSfxGain(0.2), now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.38);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.4);
    });
  }

  public playScanComplete() {
    this.initAudio();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [330, 495, 660].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(this.getSfxGain(0.11), now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.25);
    });
  }

  public playStingerImpact() {
    this.initAudio();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Low sub thump + metallic clang
    [62, 185, 412].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i === 0 ? 'sine' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.45, now + 0.45);
      gain.gain.setValueAtTime(this.getSfxGain(i === 0 ? 0.34 : 0.12), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.52);
    });
  }

  public playRisingScreech() {
    this.initAudio();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.95);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.Q.value = 3.5;
    gain.gain.setValueAtTime(0.005, now);
    gain.gain.linearRampToValueAtTime(this.getSfxGain(0.18), now + 0.85);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.08);
  }

  public playLungeScream() {
    this.initAudio();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [98, 233, 523, 740].forEach((f) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.52, now + 1.15);
      gain.gain.setValueAtTime(this.getSfxGain(0.14), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.25);
    });
  }

  public playWindowSlam() {
    this.playStingerImpact();
    this.playGlitch();
  }

  public playStaticBurst() {
    this.initAudio();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.38);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(this.getSfxGain(0.18), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    src.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  public playJumpscare() {
    this.initAudio();
    if (!this.ctx || !this.masterGain) return;
    if (!this.settings.jumpscaresEnabled || this.settings.horrorIntensity === 'LOW') {
      this.playGlitch();
      return;
    }

    const now = this.ctx.currentTime;
    // Controlled, dissonant chord + filtered noise burst (strictly capped below max volume)
    const freqs = [92, 131, 277, 587];
    freqs.forEach((f) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.65, now + 0.75);
      gain.gain.setValueAtTime(this.getSfxGain(0.12), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.85);
    });

    this.playGlitch();
  }

  public updateListener(x: number, y: number, z: number, fwdX: number, fwdZ: number) {
    if (!this.ctx) return;
    const l = this.ctx.listener;
    if (l.positionX) {
      l.positionX.value = x;
      l.positionY.value = y;
      l.positionZ.value = z;
      l.forwardX.value = fwdX;
      l.forwardY.value = 0;
      l.forwardZ.value = fwdZ;
      l.upX.value = 0;
      l.upY.value = 1;
      l.upZ.value = 0;
    }
  }

  public playFootstep(sprinting: boolean, crouching: boolean) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = sprinting ? 105 : crouching ? 65 : 85;
    osc.frequency.setValueAtTime(baseFreq + Math.random() * 14, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.08);
    const vol = sprinting ? 0.14 : crouching ? 0.035 : 0.075;
    gain.gain.setValueAtTime(this.getSfxGain(vol), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  /**
   * THE SOAKER absorbs sound: as it gets closer (< 12m), ambience muffles down via lowpass.
   * Sudden muffled silence warns the player it is right near them.
   */
  // ---------------------------------------------------------------------------
  // DANGER MUSIC — procedural score that swells as the Soaker gets closer.
  // Layers: dissonant low drone, heartbeat (speeds up with proximity), shrill
  // tremolo strings (close range), and a pounding pulse while it is chasing.
  // ---------------------------------------------------------------------------
  private dangerBus: GainNode | null = null;
  private dangerFilter: BiquadFilterNode | null = null;
  private droneGain: GainNode | null = null;
  private stringsGain: GainNode | null = null;
  private dangerNodes: AudioScheduledSourceNode[] = [];
  private dangerTimer: ReturnType<typeof setInterval> | null = null;
  private nextBeatAt = 0;
  private nextPulseAt = 0;
  private dangerLevel = 0; // 0..1 proximity
  private dangerChasing = false;
  private noiseBuffer: AudioBuffer | null = null;

  private getNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    if (!this.noiseBuffer) {
      const len = Math.floor(this.ctx.sampleRate * 0.5);
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    return this.noiseBuffer;
  }

  private ensureDangerMusic() {
    if (!this.ctx || !this.masterGain || this.dangerBus) return;
    const ctx = this.ctx;

    this.dangerBus = ctx.createGain();
    this.dangerBus.gain.value = 0;
    this.dangerFilter = ctx.createBiquadFilter();
    this.dangerFilter.type = 'lowpass';
    this.dangerFilter.frequency.value = 600;
    this.dangerFilter.connect(this.dangerBus);
    this.dangerBus.connect(this.masterGain);

    // 1. Dissonant low drone: root + minor second + tritone, slowly beating.
    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0;
    this.droneGain.connect(this.dangerFilter);
    for (const [freq, detune] of [[55, -6], [58.27, 5], [77.78, -3]] as const) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.detune.value = detune;
      const g = ctx.createGain();
      g.gain.value = 0.22;
      osc.connect(g);
      g.connect(this.droneGain);
      osc.start();
      this.dangerNodes.push(osc);
    }

    // 2. Shrill tremolo strings (minor second up high), only at close range.
    this.stringsGain = ctx.createGain();
    this.stringsGain.gain.value = 0;
    const tremolo = ctx.createGain();
    tremolo.gain.value = 0.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 7.5;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0.5;
    lfo.connect(lfoDepth);
    lfoDepth.connect(tremolo.gain);
    lfo.start();
    this.dangerNodes.push(lfo);
    for (const freq of [880, 932.33, 1244.5]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const vib = ctx.createOscillator();
      vib.frequency.value = 5 + Math.random() * 2;
      const vibDepth = ctx.createGain();
      vibDepth.gain.value = 6;
      vib.connect(vibDepth);
      vibDepth.connect(osc.detune);
      osc.connect(tremolo);
      osc.start();
      vib.start();
      this.dangerNodes.push(osc, vib);
    }
    tremolo.connect(this.stringsGain);
    // Strings bypass the lowpass so they cut through when it's on top of you.
    this.stringsGain.connect(this.dangerBus);

    // 3 + 4. Heartbeat and chase pulse are scheduled just ahead of time.
    this.nextBeatAt = ctx.currentTime + 0.1;
    this.nextPulseAt = ctx.currentTime + 0.1;
    this.dangerTimer = setInterval(() => this.scheduleDangerHits(), 60);
  }

  private scheduleDangerHits() {
    if (!this.ctx || !this.dangerFilter || !this.dangerBus) return;
    const ctx = this.ctx;
    const horizon = ctx.currentTime + 0.25;
    if (this.dangerLevel < 0.03) {
      this.nextBeatAt = Math.max(this.nextBeatAt, ctx.currentTime);
      this.nextPulseAt = Math.max(this.nextPulseAt, ctx.currentTime);
      return;
    }

    // Heartbeat: 55 bpm far away -> ~150 bpm on top of you / while chased.
    const bpm = 55 + this.dangerLevel * 80 + (this.dangerChasing ? 20 : 0);
    while (this.nextBeatAt < horizon) {
      const vol = 0.35 + this.dangerLevel * 0.65;
      this.playHeartThump(this.nextBeatAt, vol);
      this.playHeartThump(this.nextBeatAt + 0.17, vol * 0.65);
      this.nextBeatAt += 60 / bpm;
    }

    // Chase pulse: pounding low hits + noise ticks on eighth notes.
    if (this.dangerChasing) {
      const step = 60 / 150 / 2;
      let i = 0;
      while (this.nextPulseAt < horizon) {
        this.playChaseHit(this.nextPulseAt, i % 2 === 0);
        this.nextPulseAt += step;
        i++;
      }
    } else {
      this.nextPulseAt = Math.max(this.nextPulseAt, ctx.currentTime);
    }
  }

  private playHeartThump(at: number, vol: number) {
    if (!this.ctx || !this.dangerFilter) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(72, at);
    osc.frequency.exponentialRampToValueAtTime(38, at + 0.14);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.9 * vol, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
    osc.connect(g);
    g.connect(this.dangerFilter);
    osc.start(at);
    osc.stop(at + 0.22);
  }

  private playChaseHit(at: number, accent: boolean) {
    if (!this.ctx || !this.dangerBus) return;
    const buf = this.getNoiseBuffer();
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = accent ? 180 : 2400;
    bp.Q.value = accent ? 1.2 : 6;
    const g = this.ctx.createGain();
    const peak = accent ? 0.5 : 0.12;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, at + (accent ? 0.18 : 0.05));
    src.connect(bp);
    bp.connect(g);
    g.connect(this.dangerBus);
    src.start(at);
    src.stop(at + 0.2);
  }

  /**
   * Call every frame with the monster's distance. Music fades in from ~18 m,
   * is full on within ~3 m, and is silenced while paused or during a jumpscare
   * (the jumpscare has its own sound design and needs silence before it).
   */
  public setMonsterThreat(
    distanceMeters: number,
    opts: { chasing: boolean; paused: boolean; ducked: boolean }
  ) {
    if (!this.ctx || !this.masterGain) return;
    this.ensureDangerMusic();
    if (!this.dangerBus || !this.droneGain || !this.stringsGain || !this.dangerFilter) return;

    const raw = Math.max(0, Math.min(1, (18 - distanceMeters) / 15));
    const level = opts.paused || opts.ducked ? 0 : Math.max(raw, opts.chasing ? 0.6 : 0);
    this.dangerLevel = level;
    this.dangerChasing = opts.chasing && !opts.paused && !opts.ducked;

    const now = this.ctx.currentTime;
    const fade = opts.ducked ? 0.05 : 0.6;
    const vol = Math.min(1, this.settings.sfxVolume);
    this.dangerBus.gain.setTargetAtTime(level > 0 ? 0.55 * vol : 0, now, fade);
    this.droneGain.gain.setTargetAtTime(level * 0.35, now, fade);
    this.stringsGain.gain.setTargetAtTime(Math.max(0, (level - 0.45) / 0.55) * 0.09, now, fade);
    this.dangerFilter.frequency.setTargetAtTime(300 + level * 1500, now, 0.4);
  }

  /** Silence and tear down the danger music (leaving the 3D level). */
  public stopDangerMusic() {
    if (this.dangerTimer) {
      clearInterval(this.dangerTimer);
      this.dangerTimer = null;
    }
    const nodes = this.dangerNodes;
    const bus = this.dangerBus;
    this.dangerNodes = [];
    this.dangerBus = null;
    this.dangerFilter = null;
    this.droneGain = null;
    this.stringsGain = null;
    this.dangerLevel = 0;
    this.dangerChasing = false;
    if (this.ctx && bus) {
      bus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
      setTimeout(() => {
        nodes.forEach((n) => {
          try {
            n.stop();
          } catch {
            /* already stopped */
          }
        });
        bus.disconnect();
      }, 1200);
    }
  }

  public setSoundAbsorption(distanceMeters: number) {
    if (!this.ctx || !this.ambientFilter || !this.ambientGain) return;
    const proximity = Math.max(0, Math.min(1, 1 - distanceMeters / 12));
    const cutoff = 320 - proximity * 250; // drops to 70Hz muffled silence when close
    this.ambientFilter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.25);
  }

  public playSpatialMonsterCue(x: number, y: number, z: number) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const panner = this.ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 2.0;
    panner.maxDistance = 22.0;
    panner.positionX.value = x;
    panner.positionY.value = y;
    panner.positionZ.value = z;

    // Wet squelch / waterlogged sponge gurgle
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(125, now + 0.34);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(780, now + 0.25);
    filter.Q.value = 4.2;

    gain.gain.setValueAtTime(this.getSfxGain(0.18), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(panner);
    panner.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  private cachedFemaleVoice: SpeechSynthesisVoice | null = null;

  private pickFemaleVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;

    const maleBlacklist = /david|mark|guy|george|daniel|male|ryan|andrew|brian|christopher|eric|roger|steffan|james|richard/i;
    const enVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en') && !maleBlacklist.test(v.name));

    const priorityPatterns = [
      /jenny|aria|ava|emma|sonia|libby/i,             // Natural Edge/Windows neural female voices
      /google uk english female/i,                    // Smooth Chrome UK female
      /samantha|victoria|karen|moira|tessa|fiona/i,   // Natural macOS/iOS female voices
      /zira|hazel|susan|catherine|heera|linda/i,      // Windows female voices
      /google us english/i,                           // Chrome default (female)
      /female|woman/i,
    ];

    for (const pattern of priorityPatterns) {
      const match = enVoices.find((v) => pattern.test(v.name));
      if (match) {
        this.cachedFemaleVoice = match;
        return match;
      }
    }

    if (enVoices.length > 0) {
      this.cachedFemaleVoice = enVoices[0];
      return enVoices[0];
    }
    return null;
  }

  private echoQueue: { text: string; show?: (text: string) => void; done?: () => void }[] = [];
  private activeEcho: SpeechSynthesisUtterance | null = null;

  public stopEcho() {
    this.echoQueue = [];
    if (!this.activeEcho) return;
    this.activeEcho.onstart = null;
    this.activeEcho = null;
    window.speechSynthesis.cancel();
  }

  public speakEcho(text: string, show?: (text: string) => void, done?: () => void) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) ||
        this.settings.voiceVolume <= 0.01 || this.settings.masterVolume <= 0.01) {
      show?.(text);
      done?.();
      return;
    }

    const chunks = text.trim().match(/\S.{0,88}(?=\s|$)|\S+/gu) ?? [];
    if (!chunks.length) {
      done?.();
      return;
    }
    this.echoQueue.push(...chunks.map((chunk, index) => ({
      text: chunk,
      show,
      done: index === chunks.length - 1 ? done : undefined,
    })));
    this.playNextEcho();
  }

  private playNextEcho() {
    if (this.activeEcho) return;
    const chunk = this.echoQueue.shift();
    if (!chunk) return;

    let shown = false;
    const show = () => {
      if (shown) return;
      shown = true;
      chunk.show?.(chunk.text);
    };

    const play = (usePreferredVoice: boolean) => {
      const utter = new SpeechSynthesisUtterance(chunk.text);
      // Warm, natural, pleasant female speaking cadence (not deep/robotic)
      utter.rate = 0.96;
      utter.pitch = 1.08;
      utter.volume = Math.min(1, this.settings.voiceVolume * this.settings.masterVolume);

      const voice = usePreferredVoice ? this.cachedFemaleVoice || this.pickFemaleVoice() : null;
      if (voice) {
        utter.voice = voice;
      }
      const finish = (retry: boolean) => {
        if (this.activeEcho !== utter) return;
        this.activeEcho = null;
        if (retry && voice) {
          play(false);
          return;
        }
        show();
        chunk.done?.();
        this.playNextEcho();
      };
      utter.onstart = show;
      utter.onend = () => finish(false);
      utter.onerror = (event) => finish(event.error !== 'not-allowed');
      this.activeEcho = utter;
      try {
        window.speechSynthesis.speak(utter);
      } catch {
        finish(true);
      }
    };
    play(true);
  }
}

export const soundEngine = new HorrorSoundEngine();

// Preload browser speech voices as soon as they become available
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    window.speechSynthesis.getVoices();
  };
}

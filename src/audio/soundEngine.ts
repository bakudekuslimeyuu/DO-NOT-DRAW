import type { SettingsState } from '../../shared/types';

class HorrorSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientOsc1: OscillatorNode | null = null;
  private ambientOsc2: OscillatorNode | null = null;
  private isAmbientRunning = false;
  private settings: SettingsState = {
    masterVolume: 0.7,
    voiceVolume: 0.85,
    sfxVolume: 0.75,
    horrorIntensity: 'NORMAL',
    graphicsQuality: 'MEDIUM',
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
      this.masterGain.gain.value = Math.min(0.85, this.settings.masterVolume);
      this.masterGain.connect(this.ctx.destination);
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
    filter.frequency.value = 140;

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

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(68, now);
    osc.frequency.linearRampToValueAtTime(46, now + 0.42);
    gain.gain.setValueAtTime(this.getSfxGain(0.16), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

    osc.connect(gain);
    gain.connect(panner);
    panner.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  public speakEcho(text: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (this.settings.voiceVolume <= 0.01 || this.settings.masterVolume <= 0.01) return;

    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 0.88;
      utter.pitch = 0.72;
      utter.volume = Math.min(1, this.settings.voiceVolume * this.settings.masterVolume);
      const voices = window.speechSynthesis.getVoices();
      const preferred = voices.find(
        (v) =>
          v.lang.startsWith('en') &&
          (v.name.includes('Google') || v.name.includes('Microsoft') || v.name.includes('David') || v.name.includes('Zira'))
      );
      if (preferred) utter.voice = preferred;
      window.speechSynthesis.speak(utter);
    } catch {
      // Speech synthesis optional fallback
    }
  }
}

export const soundEngine = new HorrorSoundEngine();

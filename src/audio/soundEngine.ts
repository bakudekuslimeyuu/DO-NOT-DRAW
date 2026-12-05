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

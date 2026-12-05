import * as THREE from 'three';
import type { HorrorIntensity } from '../../shared/types';
import { soundEngine } from '../audio/soundEngine';

export type ScareSequenceType = 'MAIN_LUNGE' | 'WINDOW_SLAM' | 'BEHIND_YOU';

export interface ScareFrameOutput {
  active: boolean;
  sequence: ScareSequenceType | null;
  fadeBlack: number;       // 0..1 blackout overlay
  staticBurst: number;     // 0..1 static noise burst
  cameraShake: number;     // 0..1 shake amplitude
  cameraRoll: number;      // radians roll (inside throat)
  chromaticSpike: number;  // 0..1 extra CA + glitch
  flashlightMult: number;  // 0..1 flashlight stutter/fail
  monsterDistance: number; // meters in front of camera
  jawOpen: number;         // 0..1 mouth split amount
  lockCamera: boolean;
  windowCrackAlpha: number;
}

const IDLE_FRAME: ScareFrameOutput = {
  active: false,
  sequence: null,
  fadeBlack: 0,
  staticBurst: 0,
  cameraShake: 0,
  cameraRoll: 0,
  chromaticSpike: 0,
  flashlightMult: 1,
  monsterDistance: 3.5,
  jawOpen: 0,
  lockCamera: false,
  windowCrackAlpha: 0,
};

export class JumpscareDirector {
  private active = false;
  private sequence: ScareSequenceType | null = null;
  private t = 0; // Timeline clock (starts at -4.0 for MAIN_LUNGE, 0 for others)
  private intensity: HorrorIntensity = 'NORMAL';
  private reducedMotion = false;
  private flashing = true;
  private lastLungeEndAt = 0;

  private playedImpact = false;
  private playedScreech = false;
  private playedScream = false;
  private playedStatic = false;
  private onCompleteCb: ((applyDamage: boolean) => void) | null = null;

  public isActive(): boolean {
    return this.active;
  }

  public start(
    seq: ScareSequenceType,
    opts: {
      intensity: HorrorIntensity;
      jumpscaresEnabled: boolean;
      flashingEffects: boolean;
      reducedMotion: boolean;
      scripted?: boolean;
      onComplete?: (applyDamage: boolean) => void;
    }
  ): boolean {
    if (this.active) return false;
    if (!opts.jumpscaresEnabled) return false;

    const now = Date.now();
    // Enforce minimum 75s cooldown between non-scripted lunges
    if (!opts.scripted && seq !== 'WINDOW_SLAM' && now - this.lastLungeEndAt < 75000) {
      return false;
    }

    this.active = true;
    this.sequence = seq;
    this.intensity = opts.intensity;
    this.flashing = opts.flashingEffects;
    this.reducedMotion = opts.reducedMotion;
    this.t = seq === 'MAIN_LUNGE' ? -4.0 : 0.0;
    this.playedImpact = false;
    this.playedScreech = false;
    this.playedScream = false;
    this.playedStatic = false;
    this.onCompleteCb = opts.onComplete ?? null;
    return true;
  }

  public cancel() {
    this.active = false;
    this.sequence = null;
    this.onCompleteCb = null;
  }

  public update(dt: number, paused: boolean): ScareFrameOutput {
    if (!this.active || !this.sequence) return IDLE_FRAME;
    if (paused) {
      // Hold current frame cleanly while ESC pause menu is open
      return this.evaluateCurrentFrame();
    }

    this.t += dt;
    const frame = this.evaluateCurrentFrame();

    // Check completion
    if (this.sequence === 'WINDOW_SLAM' && this.t >= 2.2) {
      this.finish(false);
    } else if (this.sequence === 'MAIN_LUNGE') {
      if (this.intensity === 'LOW' && this.t >= 1.35) {
        // LOW intensity: reveal + split only, vanishes in darkness, NO lunge
        this.finish(false);
      } else if (this.t >= 2.8) {
        this.finish(true);
      }
    } else if (this.sequence === 'BEHIND_YOU') {
      if (this.intensity === 'LOW' && this.t >= 0.85) {
        this.finish(false);
      } else if (this.t >= 1.65) {
        this.finish(true);
      }
    }

    return frame;
  }

  private finish(applyDamage: boolean) {
    const cb = this.onCompleteCb;
    if (this.sequence !== 'WINDOW_SLAM') {
      this.lastLungeEndAt = Date.now();
    }
    this.active = false;
    this.sequence = null;
    this.onCompleteCb = null;
    cb?.(applyDamage);
  }

  private evaluateCurrentFrame(): ScareFrameOutput {
    const t = this.t;
    const shakeScale = this.reducedMotion ? 0 : 1;

    if (this.sequence === 'WINDOW_SLAM') {
      if (!this.playedImpact && t >= 0.05) {
        this.playedImpact = true;
        soundEngine.playWindowSlam();
      }
      const slamT = Math.min(1, t / 0.25);
      const slideOut = t > 1.3 ? Math.min(1, (t - 1.3) / 0.8) : 0;
      return {
        ...IDLE_FRAME,
        active: true,
        sequence: 'WINDOW_SLAM',
        cameraShake: t < 0.45 ? 0.55 * shakeScale : 0,
        chromaticSpike: t < 0.5 ? 0.65 : 0.15,
        monsterDistance: 3.2 - slamT * 1.1 + slideOut * 3.5,
        jawOpen: Math.min(0.65, t * 0.8),
        windowCrackAlpha: Math.max(0, 1 - slideOut),
      };
    }

    // MAIN_LUNGE or BEHIND_YOU timeline
    const isBehind = this.sequence === 'BEHIND_YOU';
    const splitDur = isBehind ? 0.36 : 1.0;
    const lungeDuration = isBehind ? 0.5 : 1.0;
    const lungeEnd = splitDur + lungeDuration;
    const throatEnd = lungeEnd + 0.4;

    // 1. BUILD-UP (-4.0 -> -2.0s)
    if (t < -2.0) {
      const stutter = this.flashing && Math.sin(t * 24) > 0.7 ? 0.15 : 1.0;
      return {
        ...IDLE_FRAME,
        active: true,
        sequence: this.sequence,
        flashlightMult: stutter,
      };
    }

    // 2. FADE TO BLACK (-2.0 -> 0.0s, silence last 0.5s)
    if (t < 0.0) {
      const p = (t + 2.0) / 2.0; // 0 -> 1
      return {
        ...IDLE_FRAME,
        active: true,
        sequence: this.sequence,
        fadeBlack: Math.min(0.98, p * 1.1),
        flashlightMult: Math.max(0, 1 - p * 1.4),
      };
    }

    // 3. REVEAL (0.00s) + PAUSE & SPLIT (0.00 -> splitDur)
    if (t < splitDur) {
      if (!this.playedImpact) {
        this.playedImpact = true;
        soundEngine.playStingerImpact();
      }
      if (!this.playedScreech && t > 0.12) {
        this.playedScreech = true;
        soundEngine.playRisingScreech();
      }
      const p = t / splitDur;
      const easedJaw = p * p * (3 - 2 * p); // smoothstep
      return {
        ...IDLE_FRAME,
        active: true,
        sequence: this.sequence,
        fadeBlack: this.intensity === 'LOW' && p > 0.82 ? (p - 0.82) * 5 : 0,
        cameraShake: (0.08 + p * 0.14) * shakeScale,
        chromaticSpike: 0.25 + p * 0.35,
        monsterDistance: isBehind ? 1.7 : 3.5,
        jawOpen: easedJaw,
        lockCamera: true,
      };
    }

    // LOW intensity fades out right after split without lunging
    if (this.intensity === 'LOW') {
      return {
        ...IDLE_FRAME,
        active: true,
        sequence: this.sequence,
        fadeBlack: Math.min(1, (t - splitDur) * 3.0),
        monsterDistance: 3.5,
        jawOpen: 1.0,
        lockCamera: true,
      };
    }

    // 4. Rapid approach, followed by a close-up before the blackout.
    if (t < lungeEnd) {
      if (!this.playedScream) {
        this.playedScream = true;
        soundEngine.playLungeScream();
      }
      const p = (t - splitDur) / lungeDuration;
      const easeIn = p * p;
      const startDist = isBehind ? 1.7 : 3.5;
      const dist = THREE.MathUtils.lerp(startDist, 0.22, easeIn);
      return {
        ...IDLE_FRAME,
        active: true,
        sequence: this.sequence,
        cameraShake: (0.35 + easeIn * 0.65) * shakeScale,
        cameraRoll: this.reducedMotion ? 0 : Math.sin(t * 28) * 0.08 * p,
        chromaticSpike: 0.55 + easeIn * 0.45,
        monsterDistance: dist,
        jawOpen: 1.0,
        lockCamera: true,
      };
    }

    // 5. INSIDE THE THROAT (lungeEnd -> throatEnd: 0.4s)
    if (t < throatEnd) {
      const p = (t - lungeEnd) / 0.4;
      return {
        ...IDLE_FRAME,
        active: true,
        sequence: this.sequence,
        fadeBlack: 0.32,
        cameraShake: 0.4 * shakeScale,
        cameraRoll: this.reducedMotion ? 0 : 0.14 * Math.sin(p * Math.PI),
        chromaticSpike: 0.9,
        monsterDistance: 0.14,
        jawOpen: 1.0,
        lockCamera: true,
      };
    }

    // 6. HARD CUT TO BLACK + STATIC BURST (0.4s)
    if (!this.playedStatic) {
      this.playedStatic = true;
      soundEngine.playStaticBurst();
    }
    return {
      ...IDLE_FRAME,
      active: true,
      sequence: this.sequence,
      fadeBlack: 1.0,
      staticBurst: this.flashing ? 0.85 : 0.25,
      monsterDistance: 6.0,
      jawOpen: 0,
      lockCamera: true,
    };
  }
}

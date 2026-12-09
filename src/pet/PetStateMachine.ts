import type { EmotionAction, ExpressionId } from "../shared/types";

export interface PetStateSnapshot {
  expression: ExpressionId;
  activeEmotion: EmotionAction | null;
  emotionProgress: number;
  breathPhase: number;
  headAngleRad: number;
  headOffsetY: number;
  eyeGazeX: number;
  eyeGazeY: number;
  leftArmPress: number;
  rightArmPress: number;
  mousePress: number;
  sleeping: boolean;
  musicLevel: number;
  confettiActive: boolean;
  birthdayMode: boolean;
}

const EMOTION_DURATIONS_MS: Record<EmotionAction, number> = {
  happy: 2200,
  love: 2600,
  angry: 2400,
  boop: 1500,
  dizzy: 2800,
  sleep: 0,
};

export class PetStateMachine {
  private activeEmotion: EmotionAction | null = null;
  private emotionStartedAt = 0;
  private lastActivityAt = performance.now();
  private sleepTimeoutMs = 300_000;
  private eyeTrackingEnabled = true;
  private musicSyncEnabled = true;

  private nextBlinkAt = performance.now() + 3200;
  private blinkUntil = 0;

  private targetGazeX = 0;
  private targetGazeY = 0;
  private gazeX = 0;
  private gazeY = 0;

  private leftKeyDown = false;
  private rightKeyDown = false;
  private mouseDown = false;
  private leftArmPress = 0;
  private rightArmPress = 0;
  private mousePress = 0;
  private leftTapPulseUntil = 0;
  private rightTapPulseUntil = 0;

  private targetMusicLevel = 0;
  private musicLevel = 0;
  private lastBeatAt = 0;
  private confettiUntil = 0;
  private birthdayMode = false;

  private pokeTimestamps: number[] = [];
  private petStrokeAccum = 0;
  private lastHeadMoveX = 0;
  private shakeSamples: Array<{ t: number; x: number }> = [];
  private typingCombo = 0;
  private lastTypingAt = 0;

  public onEmotionChange?: (emotion: EmotionAction) => void;

  public configure(opts: {
    sleepTimeoutSec: number;
    eyeTracking: boolean;
    musicSync?: boolean;
    birthdayMode?: boolean;
  }) {
    this.sleepTimeoutMs = opts.sleepTimeoutSec > 0 ? opts.sleepTimeoutSec * 1000 : 0;
    this.eyeTrackingEnabled = opts.eyeTracking;
    if (opts.musicSync !== undefined) this.musicSyncEnabled = opts.musicSync;
    if (opts.birthdayMode !== undefined) this.birthdayMode = opts.birthdayMode;
    if (this.sleepTimeoutMs === 0 && this.activeEmotion === "sleep") {
      this.activeEmotion = null;
    }
  }

  public triggerCelebration(durationMs = 3600) {
    this.confettiUntil = performance.now() + durationMs;
    this.triggerEmotion("happy");
  }

  public onBeat(level: number, beat: boolean) {
    if (!this.musicSyncEnabled) return;
    this.targetMusicLevel = Math.max(0, Math.min(1, level));
    if (beat) {
      this.lastBeatAt = performance.now();
    }
  }

  public triggerEmotion(emotion: EmotionAction, emitCallback = true) {
    const now = performance.now();
    this.activeEmotion = emotion;
    this.emotionStartedAt = now;
    if (emotion !== "sleep") {
      this.lastActivityAt = now;
    }
    if (emitCallback && this.onEmotionChange) {
      this.onEmotionChange(emotion);
    }
  }

  public onGlobalInput(kind: "key_down" | "key_up" | "mouse_down" | "mouse_up", side: "left" | "right") {
    const now = performance.now();
    this.lastActivityAt = now;
    if (this.activeEmotion === "sleep") {
      this.activeEmotion = null;
    }

    if (kind === "key_down") {
      if (side === "left") {
        this.leftKeyDown = true;
        this.leftTapPulseUntil = now + 110;
      } else {
        this.rightKeyDown = true;
        this.rightTapPulseUntil = now + 110;
      }
      if (now - this.lastTypingAt < 450) {
        this.typingCombo += 1;
        if (this.typingCombo === 36 && !this.activeEmotion) {
          this.triggerEmotion("happy");
          this.typingCombo = 0;
        }
      } else {
        this.typingCombo = 1;
      }
      this.lastTypingAt = now;
    } else if (kind === "key_up") {
      if (side === "left") this.leftKeyDown = false;
      else this.rightKeyDown = false;
    } else if (kind === "mouse_down") {
      this.mouseDown = true;
      this.rightTapPulseUntil = now + 120;
    } else if (kind === "mouse_up") {
      this.mouseDown = false;
    }
  }

  public onGlobalCursor(normX: number, normY: number) {
    this.targetGazeX = Math.max(-1, Math.min(1, normX));
    this.targetGazeY = Math.max(-1, Math.min(1, normY));
  }

  public onLocalClick(nx: number, ny: number, clickCount: number) {
    const now = performance.now();
    this.lastActivityAt = now;
    if (this.activeEmotion === "sleep") {
      this.activeEmotion = null;
      return;
    }

    if (clickCount >= 2) {
      this.triggerEmotion("love");
      this.pokeTimestamps = [];
      return;
    }

    if (nx >= 0.43 && nx <= 0.59 && ny >= 0.46 && ny <= 0.60) {
      this.triggerEmotion("boop");
      return;
    }

    if (nx >= 0.25 && nx <= 0.78 && ny >= 0.22 && ny <= 0.66) {
      this.pokeTimestamps.push(now);
      this.pokeTimestamps = this.pokeTimestamps.filter((t) => now - t < 2200);
      if (this.pokeTimestamps.length >= 4) {
        this.triggerEmotion("angry");
        this.pokeTimestamps = [];
      }
    }
  }

  public onLocalHoverMove(nx: number, ny: number) {
    if (nx >= 0.28 && nx <= 0.74 && ny >= 0.08 && ny <= 0.28) {
      if (this.lastHeadMoveX > 0) {
        this.petStrokeAccum += Math.abs(nx - this.lastHeadMoveX);
        if (this.petStrokeAccum > 0.65 && !this.activeEmotion) {
          this.triggerEmotion("happy");
          this.petStrokeAccum = 0;
        }
      }
      this.lastHeadMoveX = nx;
    } else {
      this.lastHeadMoveX = 0;
      this.petStrokeAccum *= 0.9;
    }
  }

  public onWindowMoved(screenX: number) {
    const now = performance.now();
    this.lastActivityAt = now;
    this.shakeSamples.push({ t: now, x: screenX });
    this.shakeSamples = this.shakeSamples.filter((s) => now - s.t < 750);
    if (this.shakeSamples.length < 5) return;

    let directionChanges = 0;
    let prevSign = 0;
    let totalTravel = 0;
    for (let i = 1; i < this.shakeSamples.length; i++) {
      const dx = this.shakeSamples[i].x - this.shakeSamples[i - 1].x;
      totalTravel += Math.abs(dx);
      if (Math.abs(dx) >= 12) {
        const sign = dx > 0 ? 1 : -1;
        if (prevSign !== 0 && sign !== prevSign) {
          directionChanges += 1;
        }
        prevSign = sign;
      }
    }
    if (directionChanges >= 3 && totalTravel >= 180) {
      this.triggerEmotion("dizzy");
      this.shakeSamples = [];
    }
  }

  public tick(now: number, dtSec: number): PetStateSnapshot {
    if (this.activeEmotion && this.activeEmotion !== "sleep") {
      const dur = EMOTION_DURATIONS_MS[this.activeEmotion];
      if (now - this.emotionStartedAt >= dur) {
        this.activeEmotion = null;
      }
    }

    if (
      !this.activeEmotion &&
      this.sleepTimeoutMs > 0 &&
      now - this.lastActivityAt >= this.sleepTimeoutMs
    ) {
      this.triggerEmotion("sleep");
    }

    if (now >= this.nextBlinkAt) {
      this.blinkUntil = now + 135;
      this.nextBlinkAt = now + 2600 + Math.random() * 3400;
    }

    const gazeLerp = Math.min(1, dtSec * 12);
    const gx = this.eyeTrackingEnabled ? this.targetGazeX : 0;
    const gy = this.eyeTrackingEnabled ? this.targetGazeY : 0;
    this.gazeX += (gx - this.gazeX) * gazeLerp;
    this.gazeY += (gy - this.gazeY) * gazeLerp;

    const armLerp = Math.min(1, dtSec * 24);
    const leftTarget = this.leftKeyDown || now < this.leftTapPulseUntil ? 1 : 0;
    const rightTarget = this.rightKeyDown || now < this.rightTapPulseUntil ? 1 : 0;
    const mouseTarget = this.mouseDown ? 1 : 0;
    this.leftArmPress += (leftTarget - this.leftArmPress) * armLerp;
    this.rightArmPress += (rightTarget - this.rightArmPress) * armLerp;
    this.mousePress += (mouseTarget - this.mousePress) * armLerp;

    if (now - this.lastBeatAt > 600) {
      this.targetMusicLevel *= Math.max(0, 1 - dtSec * 4);
    }
    const musicLerp = Math.min(1, dtSec * 16);
    this.musicLevel += (this.targetMusicLevel - this.musicLevel) * musicLerp;

    const breathPhase = (now * 0.0022) % (Math.PI * 2);
    let expression: ExpressionId = "idle";
    let headAngleRad = Math.sin(breathPhase * 0.5) * 0.014;
    let headOffsetY = 0;
    let emotionProgress = 0;

    if (this.musicSyncEnabled && this.musicLevel > 0.08 && this.activeEmotion !== "sleep") {
      headAngleRad += Math.sin(now * 0.007) * 0.055 * this.musicLevel;
      headOffsetY += this.musicLevel * 4.2;
    }

    if (this.activeEmotion) {
      const elapsed = now - this.emotionStartedAt;
      const dur = EMOTION_DURATIONS_MS[this.activeEmotion] || 3000;
      emotionProgress = Math.min(1, elapsed / dur);

      switch (this.activeEmotion) {
        case "happy":
        case "love":
          expression = "happy";
          headAngleRad = Math.sin(elapsed * 0.011) * 0.065;
          headOffsetY = -Math.abs(Math.sin(elapsed * 0.01)) * 4.5;
          break;
        case "angry":
          expression = "angry";
          headAngleRad = Math.sin(elapsed * 0.032) * 0.075 * (1 - emotionProgress * 0.5);
          headOffsetY = 1.5;
          break;
        case "boop":
          expression = "boop";
          headAngleRad = -0.09 * Math.sin(emotionProgress * Math.PI);
          headOffsetY = -5 * Math.sin(emotionProgress * Math.PI);
          break;
        case "dizzy":
          expression = "dizzy";
          headAngleRad = Math.sin(elapsed * 0.018) * 0.175 * (1 - emotionProgress * 0.35);
          headOffsetY = Math.cos(elapsed * 0.018) * 2.0;
          break;
        case "sleep":
          expression = "sleep";
          headAngleRad = 0.06 + Math.sin(elapsed * 0.0018) * 0.045;
          headOffsetY = 3.5 + Math.sin(elapsed * 0.0018) * 2.2;
          break;
      }
    } else if (now < this.blinkUntil) {
      expression = "blink";
    }

    return {
      expression,
      activeEmotion: this.activeEmotion,
      emotionProgress,
      breathPhase,
      headAngleRad,
      headOffsetY,
      eyeGazeX: this.gazeX,
      eyeGazeY: this.gazeY,
      leftArmPress: this.leftArmPress,
      rightArmPress: this.rightArmPress,
      mousePress: this.mousePress,
      sleeping: this.activeEmotion === "sleep",
      musicLevel: this.musicSyncEnabled ? this.musicLevel : 0,
      confettiActive: now < this.confettiUntil || this.birthdayMode,
      birthdayMode: this.birthdayMode,
    };
  }
}

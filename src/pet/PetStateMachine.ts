import type { EmotionAction, ExpressionId } from "../shared/types";

export interface KeyBubbleState {
  id: number;
  keyId: string;
  label: string;
  createdAt: number;
  lifetime: number;
  jitterX: number;
  rot: number;
  isSpace: boolean;
}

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
  mouseLeftPress: number;
  mouseRightPress: number;
  mouseMiddlePress: number;
  mouseActiveAt: number;
  mouseNX: number;
  mouseNY: number;
  lastKeyAt: number;
  lastLeftKeyId: string | null;
  lastLeftKeyAt: number;
  lastRightKeyId: string | null;
  lastRightKeyAt: number;
  leftHeldCount: number;
  rightHeldCount: number;
  keyPressMap: ReadonlyMap<string, number>;
  bubbles: readonly KeyBubbleState[];
  sleeping: boolean;
  musicLevel: number;
  confettiActive: boolean;
  birthdayMode: boolean;
  isIdle: boolean;
}

const EMOTION_DURATIONS_MS: Record<EmotionAction, number> = {
  happy: 2200,
  love: 2600,
  angry: 2400,
  boop: 1500,
  dizzy: 2800,
  sleep: 0,
};

const STALE_KEY_MS = 10_000;

export class PetStateMachine {
  private activeEmotion: EmotionAction | null = null;
  private emotionStartedAt = 0;
  private lastActivityAt = performance.now();
  private sleepTimeoutMs = 300_000;
  private eyeTrackingEnabled = true;
  private musicSyncEnabled = true;

  private nextBlinkAt = performance.now() + 3200;
  private blinkUntil = 0;
  private breathPhase = 0;

  private targetGazeX = 0;
  private targetGazeY = 0;
  private gazeX = 0;
  private gazeY = 0;

  private leftHeldKeys = new Map<string, number>();
  private rightHeldKeys = new Map<string, number>();
  private keyPressMap = new Map<string, number>();
  private keyDownAt = new Map<string, number>();
  private lastLeftKeyId: string | null = null;
  private lastLeftKeyAt = -10000;
  private lastRightKeyId: string | null = null;
  private lastRightKeyAt = -10000;
  private lastKeyAt = -10000;

  private mouseLeftDown = false;
  private mouseRightDown = false;
  private mouseMiddleDown = false;
  private mouseDownAt = 0;
  private mouseLeftPress = 0;
  private mouseRightPress = 0;
  private mouseMiddlePress = 0;
  private mouseActiveAt = -10000;
  private mouseNX = 0.5;
  private mouseNY = 0.5;

  private leftArmPress = 0;
  private rightArmPress = 0;
  private leftTapPulseUntil = 0;
  private rightTapPulseUntil = 0;

  private bubbles: KeyBubbleState[] = [];
  private nextBubbleId = 1;

  private targetMusicLevel = 0;
  private musicLevel = 0;
  private lastMusicPacketAt = 0;
  private confettiUntil = 0;
  private birthdayMode = false;

  private pokeTimestamps: number[] = [];
  private petStrokeAccum = 0;
  private lastHeadMoveX = 0;

  // High-polling-rate resilient shake detector
  private shakeLastX: number | null = null;
  private shakeAccumDx = 0;
  private shakeDir = 0;
  private shakeReversals: number[] = [];
  private shakeTotalTravel = 0;
  private shakeWindowStart = 0;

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
    if (opts.musicSync !== undefined) {
      this.musicSyncEnabled = opts.musicSync;
      if (!opts.musicSync) {
        this.targetMusicLevel = 0;
      }
    }
    if (opts.birthdayMode !== undefined) this.birthdayMode = opts.birthdayMode;
    if (this.sleepTimeoutMs === 0 && this.activeEmotion === "sleep") {
      this.activeEmotion = null;
    }
  }

  public triggerCelebration(durationMs = 3600) {
    this.confettiUntil = performance.now() + durationMs;
    this.triggerEmotion("happy");
  }

  public onBeat(level: number, _beat: boolean) {
    if (!this.musicSyncEnabled) return;
    this.lastMusicPacketAt = performance.now();
    this.targetMusicLevel = Math.max(0, Math.min(1, level));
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

  public onGlobalInput(
    kind: "key_down" | "key_up" | "mouse_down" | "mouse_up",
    side: "left" | "right",
    keyId?: string | null,
    button?: "left" | "right" | "middle" | null,
    bubbleLabel?: string | null,
    resolvedKeyId?: string | null,
  ) {
    const now = performance.now();
    this.lastActivityAt = now;
    if (this.activeEmotion === "sleep") {
      this.activeEmotion = null;
    }

    const effectiveKeyId = resolvedKeyId || keyId || (side === "left" ? "a" : "j");

    if (kind === "key_down") {
      const isRepeat = this.leftHeldKeys.has(effectiveKeyId) || this.rightHeldKeys.has(effectiveKeyId);
      this.lastKeyAt = now;
      this.keyDownAt.set(effectiveKeyId, now);
      this.keyPressMap.set(effectiveKeyId, 1);

      if (side === "left") {
        this.leftHeldKeys.set(effectiveKeyId, now);
        this.lastLeftKeyId = effectiveKeyId;
        this.lastLeftKeyAt = now;
        this.leftTapPulseUntil = now + 115;
      } else {
        this.rightHeldKeys.set(effectiveKeyId, now);
        this.lastRightKeyId = effectiveKeyId;
        this.lastRightKeyAt = now;
        this.rightTapPulseUntil = now + 115;
      }

      if (!isRepeat && bubbleLabel) {
        this.bubbles.push({
          id: this.nextBubbleId++,
          keyId: effectiveKeyId,
          label: bubbleLabel,
          createdAt: now,
          lifetime: 720,
          jitterX: (Math.random() - 0.5) * 14,
          rot: (Math.random() - 0.5) * 0.14,
          isSpace: effectiveKeyId === "space",
        });
        if (this.bubbles.length > 6) {
          this.bubbles.shift();
        }
      }

      if (!isRepeat) {
        if (now - this.lastTypingAt < 450) {
          this.typingCombo += 1;
          if (this.typingCombo >= 36 && !this.activeEmotion) {
            this.triggerEmotion("happy");
            this.typingCombo = 0;
          }
        } else {
          this.typingCombo = 1;
        }
        this.lastTypingAt = now;
      }
    } else if (kind === "key_up") {
      this.leftHeldKeys.delete(effectiveKeyId);
      this.rightHeldKeys.delete(effectiveKeyId);
      this.keyDownAt.delete(effectiveKeyId);
    } else if (kind === "mouse_down") {
      this.mouseActiveAt = now;
      this.mouseDownAt = now;
      const btn = button ?? "left";
      if (btn === "right") {
        this.mouseRightDown = true;
        this.mouseRightPress = 1;
      } else if (btn === "middle") {
        this.mouseMiddleDown = true;
        this.mouseMiddlePress = 1;
      } else {
        this.mouseLeftDown = true;
        this.mouseLeftPress = 1;
      }
    } else if (kind === "mouse_up") {
      const btn = button ?? "left";
      if (btn === "right") this.mouseRightDown = false;
      else if (btn === "middle") this.mouseMiddleDown = false;
      else this.mouseLeftDown = false;
    }
  }

  public onGlobalCursor(normX: number, normY: number, screenNormX?: number, screenNormY?: number) {
    const now = performance.now();
    this.targetGazeX = Math.max(-1, Math.min(1, normX));
    this.targetGazeY = Math.max(-1, Math.min(1, normY));
    if (screenNormX !== undefined && screenNormY !== undefined) {
      const dx = Math.abs(screenNormX - this.mouseNX);
      const dy = Math.abs(screenNormY - this.mouseNY);
      this.mouseNX = Math.max(0, Math.min(1, screenNormX));
      this.mouseNY = Math.max(0, Math.min(1, screenNormY));
      if (dx + dy > 0.008) {
        this.mouseActiveAt = now;
        this.lastActivityAt = now;
        if (this.activeEmotion === "sleep") {
          this.activeEmotion = null;
        }
      }
    }
  }

  public onLocalClick(nx: number, ny: number, clickCount: number) {
    const now = performance.now();
    this.lastActivityAt = now;
    if (this.activeEmotion === "sleep") {
      this.activeEmotion = null;
      return;
    }

    const inNoseZone = nx >= 0.43 && nx <= 0.59 && ny >= 0.36 && ny <= 0.50;
    const inFaceZone = nx >= 0.24 && nx <= 0.78 && ny >= 0.14 && ny <= 0.58;

    if (inFaceZone) {
      this.pokeTimestamps.push(now);
      this.pokeTimestamps = this.pokeTimestamps.filter((t) => now - t < 2200);
      if (this.pokeTimestamps.length >= 4) {
        this.triggerEmotion("angry");
        this.pokeTimestamps = [];
        return;
      }
    }

    if (inNoseZone && clickCount === 1) {
      this.triggerEmotion("boop");
      return;
    }

    if (clickCount >= 2) {
      this.triggerEmotion("love");
      return;
    }
  }

  public onLocalHoverMove(nx: number, ny: number) {
    if (nx >= 0.28 && nx <= 0.74 && ny >= 0.06 && ny <= 0.26) {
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

    if (this.activeEmotion === "dizzy") {
      this.shakeLastX = screenX;
      return;
    }

    if (this.shakeLastX === null || now - this.shakeWindowStart > 900) {
      this.shakeLastX = screenX;
      this.shakeAccumDx = 0;
      this.shakeDir = 0;
      this.shakeReversals = [];
      this.shakeTotalTravel = 0;
      this.shakeWindowStart = now;
      return;
    }

    const dx = screenX - this.shakeLastX;
    this.shakeLastX = screenX;
    this.shakeTotalTravel += Math.abs(dx);
    this.shakeAccumDx += dx;

    if (Math.abs(this.shakeAccumDx) >= 24) {
      const nextDir = this.shakeAccumDx > 0 ? 1 : -1;
      if (this.shakeDir !== 0 && nextDir !== this.shakeDir) {
        this.shakeReversals.push(now);
      }
      this.shakeDir = nextDir;
      this.shakeAccumDx = 0;
    }

    this.shakeReversals = this.shakeReversals.filter((t) => now - t < 750);
    if (this.shakeReversals.length >= 3 && this.shakeTotalTravel >= 160) {
      this.triggerEmotion("dizzy");
      this.shakeReversals = [];
      this.shakeTotalTravel = 0;
      this.shakeAccumDx = 0;
      this.shakeDir = 0;
    }
  }

  public tick(now: number, dtSec: number): PetStateSnapshot {
    const safeDt = Math.max(0.001, Math.min(0.1, dtSec));

    // Auto-release stale keys/buttons (e.g. if key_up was missed during UAC prompt)
    for (const [k, ts] of this.leftHeldKeys) {
      if (now - ts > STALE_KEY_MS) {
        this.leftHeldKeys.delete(k);
        this.keyDownAt.delete(k);
      }
    }
    for (const [k, ts] of this.rightHeldKeys) {
      if (now - ts > STALE_KEY_MS) {
        this.rightHeldKeys.delete(k);
        this.keyDownAt.delete(k);
      }
    }
    if ((this.mouseLeftDown || this.mouseRightDown || this.mouseMiddleDown) && now - this.mouseDownAt > STALE_KEY_MS) {
      this.mouseLeftDown = false;
      this.mouseRightDown = false;
      this.mouseMiddleDown = false;
    }

    // Decay per-key press highlights
    for (const [k, val] of this.keyPressMap) {
      const held = this.leftHeldKeys.has(k) || this.rightHeldKeys.has(k);
      if (held) {
        this.keyPressMap.set(k, Math.min(1, val + safeDt * 18));
      } else {
        const next = val - safeDt * 7.5;
        if (next <= 0.01) this.keyPressMap.delete(k);
        else this.keyPressMap.set(k, next);
      }
    }

    // Expire floating keycap bubbles
    while (this.bubbles.length > 0 && now - this.bubbles[0].createdAt >= this.bubbles[0].lifetime) {
      this.bubbles.shift();
    }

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

    const gazeLerp = Math.min(1, safeDt * 12);
    const gx = this.eyeTrackingEnabled ? this.targetGazeX : 0;
    const gy = this.eyeTrackingEnabled ? this.targetGazeY : 0;
    this.gazeX += (gx - this.gazeX) * gazeLerp;
    this.gazeY += (gy - this.gazeY) * gazeLerp;

    const armLerp = Math.min(1, safeDt * 24);
    const leftTarget = this.leftHeldKeys.size > 0 || now < this.leftTapPulseUntil ? 1 : 0;
    const rightTarget = this.rightHeldKeys.size > 0 || now < this.rightTapPulseUntil ? 1 : 0;
    this.leftArmPress += (leftTarget - this.leftArmPress) * armLerp;
    this.rightArmPress += (rightTarget - this.rightArmPress) * armLerp;

    const mDecay = safeDt * 6.5;
    this.mouseLeftPress = this.mouseLeftDown ? 1 : Math.max(0, this.mouseLeftPress - mDecay);
    this.mouseRightPress = this.mouseRightDown ? 1 : Math.max(0, this.mouseRightPress - mDecay);
    this.mouseMiddlePress = this.mouseMiddleDown ? 1 : Math.max(0, this.mouseMiddlePress - mDecay);

    // Smooth music decay only when audio packets stop arriving
    if (now - this.lastMusicPacketAt > 350) {
      this.targetMusicLevel *= Math.max(0, 1 - safeDt * 4.5);
      if (this.targetMusicLevel < 0.005) this.targetMusicLevel = 0;
    }
    const musicLerp = Math.min(1, safeDt * 14);
    this.musicLevel += (this.targetMusicLevel - this.musicLevel) * musicLerp;

    // Continuous phase accumulation so sin(breathPhase * 0.5) oscillates smoothly in [-1, 1]
    this.breathPhase = (this.breathPhase + safeDt * 2.2) % (Math.PI * 200);
    let expression: ExpressionId = "idle";
    let headAngleRad = Math.sin(this.breathPhase * 0.5) * 0.014;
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

    const isIdle =
      !this.activeEmotion &&
      this.keyPressMap.size === 0 &&
      this.bubbles.length === 0 &&
      this.leftArmPress < 0.02 &&
      this.rightArmPress < 0.02 &&
      this.mouseLeftPress < 0.02 &&
      this.mouseRightPress < 0.02 &&
      this.mouseMiddlePress < 0.02 &&
      this.musicLevel < 0.02 &&
      now >= this.confettiUntil &&
      !this.birthdayMode &&
      Math.hypot(gx - this.gazeX, gy - this.gazeY) < 0.03 &&
      now - this.lastKeyAt > 2000 &&
      now - this.mouseActiveAt > 1200;

    return {
      expression,
      activeEmotion: this.activeEmotion,
      emotionProgress,
      breathPhase: this.breathPhase,
      headAngleRad,
      headOffsetY,
      eyeGazeX: this.gazeX,
      eyeGazeY: this.gazeY,
      leftArmPress: this.leftArmPress,
      rightArmPress: this.rightArmPress,
      mouseLeftPress: this.mouseLeftPress,
      mouseRightPress: this.mouseRightPress,
      mouseMiddlePress: this.mouseMiddlePress,
      mouseActiveAt: this.mouseActiveAt,
      mouseNX: this.mouseNX,
      mouseNY: this.mouseNY,
      lastKeyAt: this.lastKeyAt,
      lastLeftKeyId: this.lastLeftKeyId,
      lastLeftKeyAt: this.lastLeftKeyAt,
      lastRightKeyId: this.lastRightKeyId,
      lastRightKeyAt: this.lastRightKeyAt,
      leftHeldCount: this.leftHeldKeys.size,
      rightHeldCount: this.rightHeldKeys.size,
      keyPressMap: this.keyPressMap,
      bubbles: this.bubbles,
      sleeping: this.activeEmotion === "sleep",
      musicLevel: this.musicSyncEnabled ? this.musicLevel : 0,
      confettiActive: now < this.confettiUntil || this.birthdayMode,
      birthdayMode: this.birthdayMode,
      isIdle,
    };
  }
}

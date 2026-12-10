import {
  getKeyboardLayout,
  normalizeKeyboardLayout,
  type KeySpec,
} from "../shared/keyboardLayout";
import type {
  CharacterLayerUrls,
  CharacterMeta,
  ExpressionId,
  KeyboardLayoutId,
  KeyboardOrientation,
} from "../shared/types";
import type { PetStateSnapshot } from "./PetStateMachine";

interface LoadedImages {
  headBack: HTMLImageElement;
  torso: HTMLImageElement;
  heads: Record<ExpressionId, HTMLImageElement>;
  headIdleBase: HTMLImageElement;
  headIdleEyes: HTMLImageElement;
  headIdleTop: HTMLImageElement;
}

interface HandMotionState {
  lx: number;
  ly: number;
  rx: number;
  ry: number;
  initialized: boolean;
  lastKey: string;
}

interface CharacterSlot {
  meta: CharacterMeta;
  images: LoadedImages;
  hands: HandMotionState;
}

interface StageMetrics {
  logicalW: number;
  logicalH: number;
  charX: number;
  baseCharY: number;
  drawW: number;
  drawH: number;
  kbCenterX: number;
  kbCenterY: number;
  kbWidth: number;
  kbHeight: number;
  kbTiltRad: number;
  mouseBaseX: number;
  mouseBaseY: number;
  maxMouseReach: number;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

async function loadCharacterImages(urls: CharacterLayerUrls): Promise<LoadedImages> {
  const [
    headBack,
    torso,
    headIdle,
    headBlink,
    headHappy,
    headAngry,
    headBoop,
    headDizzy,
    headSleep,
    headIdleBase,
    headIdleEyes,
    headIdleTop,
  ] = await Promise.all([
    loadImage(urls.headBack),
    loadImage(urls.torso),
    loadImage(urls.headIdle),
    loadImage(urls.headBlink),
    loadImage(urls.headHappy),
    loadImage(urls.headAngry),
    loadImage(urls.headBoop),
    loadImage(urls.headDizzy),
    loadImage(urls.headSleep),
    loadImage(urls.headIdleBase),
    loadImage(urls.headIdleEyes),
    loadImage(urls.headIdleTop),
  ]);

  return {
    headBack,
    torso,
    heads: {
      idle: headIdle,
      blink: headBlink,
      happy: headHappy,
      angry: headAngry,
      boop: headBoop,
      dizzy: headDizzy,
      sleep: headSleep,
    },
    headIdleBase,
    headIdleEyes,
    headIdleTop,
  };
}

function darkenHex(hex: string, factor = 0.72): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return "#007788";
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

export class PetRenderer {
  private ctx: CanvasRenderingContext2D;
  private primarySlot: CharacterSlot | null = null;
  private partnerSlot: CharacterSlot | null = null;
  private dualMode = false;
  private showKeyboard = true;
  private showMouse = true;
  private showKeyBubbles = true;
  private keyboardLayout: KeyboardLayoutId = "65";
  private keyboardOrientation: KeyboardOrientation = "cat";

  private kbCacheCanvas: HTMLCanvasElement | null = null;
  private kbCacheKey = "";
  private lastRenderNow = performance.now();

  private readonly SPRITE_W = 448;
  private readonly SPRITE_H = 556;

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable");
    this.ctx = ctx;
  }

  public setShowKeyboard(show: boolean) {
    this.showKeyboard = show;
  }

  public setShowMouse(show: boolean) {
    this.showMouse = show;
  }

  public setShowKeyBubbles(show: boolean) {
    this.showKeyBubbles = show;
  }

  public setKeyboardConfig(layout: KeyboardLayoutId, orientation: KeyboardOrientation) {
    const norm = normalizeKeyboardLayout(layout);
    if (this.keyboardLayout !== norm || this.keyboardOrientation !== orientation) {
      this.keyboardLayout = norm;
      this.keyboardOrientation = orientation;
      this.kbCacheKey = "";
    }
  }

  public setDualMode(enabled: boolean) {
    this.dualMode = enabled;
  }

  public async loadCharacter(
    meta: CharacterMeta,
    urls: CharacterLayerUrls,
    slot: "primary" | "partner" = "primary",
  ) {
    const images = await loadCharacterImages(urls);
    const charSlot: CharacterSlot = {
      meta,
      images,
      hands: { lx: 74, ly: 320, rx: 280, ry: 330, initialized: false, lastKey: "" },
    };
    if (slot === "partner") {
      this.partnerSlot = charSlot;
    } else {
      this.primarySlot = charSlot;
    }
  }

  private getStageMetrics(layoutId: KeyboardLayoutId): StageMetrics {
    const aspect = this.SPRITE_H / this.SPRITE_W;
    const headroom = 136;
    if (layoutId === "108") {
      const kbCenterY = 356 + headroom;
      const kbHeight = 96;
      const kbTop = kbCenterY - kbHeight * 0.5;
      const drawW = 254;
      return {
        logicalW: 540,
        logicalH: 460 + headroom,
        charX: this.showMouse ? 274 : 270,
        baseCharY: kbTop + 27,
        drawW,
        drawH: drawW * aspect,
        kbCenterX: this.showMouse ? 290 : 270,
        kbCenterY,
        kbWidth: 398,
        kbHeight,
        kbTiltRad: (2.4 * Math.PI) / 180,
        mouseBaseX: 54,
        mouseBaseY: 332 + headroom,
        maxMouseReach: 168,
      };
    }
    if (layoutId === "98") {
      const kbCenterY = 355 + headroom;
      const kbHeight = 96;
      const kbTop = kbCenterY - kbHeight * 0.5;
      const drawW = 252;
      return {
        logicalW: 480,
        logicalH: 450 + headroom,
        charX: this.showMouse ? 236 : 240,
        baseCharY: kbTop + 25,
        drawW,
        drawH: drawW * aspect,
        kbCenterX: this.showMouse ? 264 : 240,
        kbCenterY,
        kbWidth: 342,
        kbHeight,
        kbTiltRad: (2.8 * Math.PI) / 180,
        mouseBaseX: 74,
        mouseBaseY: 326 + headroom,
        maxMouseReach: 150,
      };
    }
    const kbCenterY = 353 + headroom;
    const kbHeight = 74;
    const kbTop = kbCenterY - kbHeight * 0.5;
    const drawW = 246;
    return {
      logicalW: 420,
      logicalH: 440 + headroom,
      charX: this.showMouse ? 204 : 210,
      baseCharY: kbTop + 26,
      drawW,
      drawH: drawW * aspect,
      kbCenterX: this.showMouse ? 234 : 210,
      kbCenterY,
      kbWidth: 266,
      kbHeight,
      kbTiltRad: (3.4 * Math.PI) / 180,
      mouseBaseX: 72,
      mouseBaseY: 322 + headroom,
      maxMouseReach: 136,
    };
  }

  private deskWidthScale(y: number, kbHeight: number): number {
    return 0.94 + ((y + kbHeight * 0.5) / kbHeight) * 0.09;
  }

  private projectKeyboardPoint(
    m: StageMetrics,
    layoutId: KeyboardLayoutId,
    uCol: number,
    rowPos: number,
  ): { x: number; y: number } {
    const layout = getKeyboardLayout(layoutId);
    const isCatFacing = this.keyboardOrientation === "cat";
    const screenU = isCatFacing ? layout.totalUnits - uCol : uCol;
    const screenRow = isCatFacing ? layout.totalRows - rowPos : rowPos;

    const padX = 7;
    const padY = 6;
    const innerW = m.kbWidth - padX * 2;
    const innerH = m.kbHeight - padY * 2;
    const localX = -innerW / 2 + (screenU / layout.totalUnits) * innerW;
    const localY = -innerH / 2 + (screenRow / layout.totalRows) * innerH;
    const depthFactor = 0.94 + (screenRow / layout.totalRows) * 0.09;
    const px = localX * depthFactor;
    const py = localY;

    const cos = Math.cos(m.kbTiltRad);
    const sin = Math.sin(m.kbTiltRad);
    return {
      x: m.kbCenterX + px * cos - py * sin,
      y: m.kbCenterY + px * sin + py * cos,
    };
  }

  private getKeyWorldCenter(
    m: StageMetrics,
    layoutId: KeyboardLayoutId,
    spec: KeySpec,
  ): { x: number; y: number } {
    const layout = getKeyboardLayout(layoutId);
    const isCatFacing = this.keyboardOrientation === "cat";
    const uClamped = Math.max(
      0.65,
      Math.min(layout.totalUnits - 0.65, spec.uStart + spec.uWidth * 0.5),
    );
    const rY = spec.rowY ?? spec.row;
    const rSpan = spec.rowSpan ?? 1;
    let rowPos = rY + rSpan * 0.5;
    if (isCatFacing && rY <= 0.1) {
      rowPos = rY + 0.68;
    } else if (!isCatFacing && rY + rSpan >= layout.totalRows - 0.1) {
      rowPos = rY + rSpan - (rSpan < 1 ? rSpan / 2 : 0.68);
    }
    return this.projectKeyboardPoint(m, layoutId, uClamped, rowPos);
  }

  public render(
    primaryState: PetStateSnapshot,
    now: number,
    partnerState?: PetStateSnapshot | null,
  ) {
    const dtSec = Math.max(0.001, Math.min(0.05, (now - this.lastRenderNow) / 1000));
    this.lastRenderNow = now;

    const dpr = window.devicePixelRatio || 1;
    const cssW = this.canvas.clientWidth || 420;
    const cssH = this.canvas.clientHeight || 576;
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssW, cssH);

    if (this.dualMode && this.primarySlot && this.partnerSlot && partnerState) {
      const halfW = cssW * 0.5;
      this.renderSlot(ctx, this.primarySlot, primaryState, now, dtSec, 0, halfW, cssH, "65", dpr);
      this.renderSlot(ctx, this.partnerSlot, partnerState, now, dtSec, halfW, halfW, cssH, "65", dpr);
    } else if (this.primarySlot) {
      this.renderSlot(
        ctx,
        this.primarySlot,
        primaryState,
        now,
        dtSec,
        0,
        cssW,
        cssH,
        this.keyboardLayout,
        dpr,
      );
    }

    ctx.restore();
  }

  private renderSlot(
    ctx: CanvasRenderingContext2D,
    slot: CharacterSlot,
    state: PetStateSnapshot,
    now: number,
    dtSec: number,
    regionX: number,
    regionW: number,
    regionH: number,
    layoutId: KeyboardLayoutId,
    dpr: number,
  ) {
    const { meta, images } = slot;
    const m = this.getStageMetrics(layoutId);
    const fitScale = Math.min(regionW / m.logicalW, regionH / m.logicalH);
    const offsetX = regionX + (regionW - m.logicalW * fitScale) * 0.5;
    const offsetY = (regionH - m.logicalH * fitScale) * 0.5;

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(fitScale, fitScale);

    const breathY = Math.sin(state.breathPhase) * 1.6;
    const isWideSprite = images.torso.naturalWidth > images.torso.naturalHeight;
    const drawH = isWideSprite ? m.drawH * (540 / 495) : m.drawH;
    const drawW = isWideSprite
      ? drawH * (images.torso.naturalWidth / Math.max(1, images.torso.naturalHeight))
      : m.drawW;
    const drawX = m.charX - drawW * 0.5;
    const drawY = m.baseCharY - drawH + breathY;
    const kbTop = m.kbCenterY - m.kbHeight * 0.5;

    const [pivotNx, pivotNy] = isWideSprite
      ? meta.neckPivot
      : ([0.521, 0.695] as [number, number]);
    const pivotX = drawX + drawW * pivotNx;
    const pivotY = drawY + drawH * pivotNy;

    // 1) Character body & head (clipped behind keyboard top edge so torso never covers keys)
    ctx.save();
    if (this.showKeyboard) {
      ctx.beginPath();
      ctx.rect(0, 0, m.logicalW, m.kbCenterY + 6);
      ctx.clip();
    }

    // 1a. Back hair (rotates around neckPivot)
    ctx.save();
    ctx.translate(pivotX, pivotY + state.headOffsetY);
    ctx.rotate(state.headAngleRad);
    ctx.drawImage(images.headBack, drawX - pivotX, drawY - pivotY, drawW, drawH);
    ctx.restore();

    // 1b. Steady torso & neck
    ctx.drawImage(images.torso, drawX, drawY, drawW, drawH);

    // 1c. Head front (rotates synchronously with back hair around neckPivot)
    ctx.save();
    ctx.translate(pivotX, pivotY + state.headOffsetY);
    ctx.rotate(state.headAngleRad);
    const relX = drawX - pivotX;
    const relY = drawY - pivotY;

    if (state.expression === "idle") {
      ctx.drawImage(images.headIdleBase, relX, relY, drawW, drawH);
      const maxEyeShiftX = drawW * (isWideSprite ? 0.0105 : 0.017);
      const maxEyeShiftY = drawH * (isWideSprite ? 0.011 : 0.012);
      ctx.drawImage(
        images.headIdleEyes,
        relX + state.eyeGazeX * maxEyeShiftX,
        relY + state.eyeGazeY * maxEyeShiftY,
        drawW,
        drawH,
      );
      ctx.drawImage(images.headIdleTop, relX, relY, drawW, drawH);
    } else {
      ctx.drawImage(images.heads[state.expression], relX, relY, drawW, drawH);
    }
    ctx.restore();
    ctx.restore(); // end body clip

    // 2) Desk mouse (left side) & 3D trapezoid mechanical keyboard
    const mouseOffX = (state.mouseNX - 0.5) * 14;
    const mouseOffY = (state.mouseNY - 0.5) * 10;
    const mouseX = m.mouseBaseX + mouseOffX;
    const mouseY = m.mouseBaseY + mouseOffY;

    if (this.showMouse) {
      this.drawDeskMouse(ctx, mouseX, mouseY, meta.color, state);
    }
    if (this.showKeyboard) {
      this.drawMechanicalKeyboard(ctx, m, layoutId, meta.color, state, fitScale * dpr);
    }

    // 3) Smooth cel-shaded anime arms & 5-finger chibi hands
    const shLX = drawX + drawW * (isWideSprite ? 0.446 : 0.411);
    const shLY = drawY + drawH * (isWideSprite ? 0.818 : 0.783);
    const shRX = drawX + drawW * (isWideSprite ? 0.565 : 0.608);
    const shRY = drawY + drawH * (isWideSprite ? 0.822 : 0.787);

    const { lTargetX, lTargetY, rTargetX, rTargetY, leftPose, rightPose, leftPressed, rightPressed } =
      this.computeHandTargets(m, layoutId, shLX, shLY, shRX, shRY, mouseX, mouseY, state, now);

    const handKey = `${layoutId}|${this.keyboardOrientation}|${this.showMouse ? 1 : 0}`;
    if (!slot.hands.initialized || slot.hands.lastKey !== handKey) {
      slot.hands.initialized = true;
      slot.hands.lastKey = handKey;
      slot.hands.lx = lTargetX;
      slot.hands.ly = lTargetY;
      slot.hands.rx = rTargetX;
      slot.hands.ry = rTargetY;
    } else {
      const hLerp = 1 - Math.exp(-26 * dtSec);
      slot.hands.lx += (lTargetX - slot.hands.lx) * hLerp;
      slot.hands.ly += (lTargetY - slot.hands.ly) * hLerp;
      slot.hands.rx += (rTargetX - slot.hands.rx) * hLerp;
      slot.hands.ry += (rTargetY - slot.hands.ry) * hLerp;
    }

    this.drawCelArmAndHand(
      ctx,
      shLX,
      shLY,
      slot.hands.lx,
      slot.hands.ly,
      "left",
      leftPose,
      state.leftArmPress,
      leftPose === "mouse" ? m.maxMouseReach : 152,
      leftPressed,
      meta,
    );
    this.drawCelArmAndHand(
      ctx,
      shRX,
      shRY,
      slot.hands.rx,
      slot.hands.ry,
      "right",
      rightPose,
      state.rightArmPress,
      152,
      rightPressed,
      meta,
    );

    // 4) Clipped shoulder overlay mask (tucks arm roots cleanly without EVER overlapping keyboard!)
    const [bandTop, bandBottom] = isWideSprite
      ? meta.shoulderOverlayBand
      : ([0.76, 0.94] as [number, number]);
    const srcY = Math.round(images.torso.height * bandTop);
    const srcH = Math.max(1, Math.round(images.torso.height * (bandBottom - bandTop)));
    const dstY = drawY + drawH * bandTop;
    const dstH = drawH * (bandBottom - bandTop);
    ctx.save();
    if (this.showKeyboard) {
      ctx.beginPath();
      ctx.rect(0, 0, m.logicalW, kbTop + 2);
      ctx.clip();
    }
    ctx.drawImage(images.torso, 0, srcY, images.torso.width, srcH, drawX, dstY, drawW, dstH);
    ctx.restore();

    // 5) Floating keycap bubbles & emotion / music / birthday particles
    if (this.showKeyBubbles && this.showKeyboard && state.bubbles.length > 0) {
      this.drawKeyBubbles(ctx, m, layoutId, state, now);
    }

    this.drawParticles(ctx, meta, drawX, drawY, drawW, drawH, state, now);

    ctx.restore();
  }

  private computeHandTargets(
    m: StageMetrics,
    layoutId: KeyboardLayoutId,
    shLX: number,
    shLY: number,
    shRX: number,
    shRY: number,
    mouseX: number,
    mouseY: number,
    state: PetStateSnapshot,
    now: number,
  ): {
    lTargetX: number;
    lTargetY: number;
    rTargetX: number;
    rTargetY: number;
    leftPose: "mouse" | "key" | "cheer";
    rightPose: "key" | "cheer";
    leftPressed: boolean;
    rightPressed: boolean;
  } {
    const isHappy = state.activeEmotion === "happy" || state.activeEmotion === "love";
    if (isHappy) {
      const cheer = Math.sin(now * 0.012) * 4.5;
      return {
        lTargetX: shLX - 42,
        lTargetY: shLY + 22 + cheer,
        rTargetX: shRX + 42,
        rTargetY: shRY + 22 - cheer,
        leftPose: "cheer",
        rightPose: "cheer",
        leftPressed: false,
        rightPressed: false,
      };
    }

    const layout = getKeyboardLayout(layoutId);
    const isCatFacing = this.keyboardOrientation === "cat";
    const splitFrac = isCatFacing ? 1 - 6.75 / layout.totalUnits : 6.75 / layout.totalUnits;
    const splitX = m.kbCenterX + (splitFrac - 0.5) * m.kbWidth;

    const findKeyCenter = (keyId: string | null) => {
      if (!keyId) return null;
      const spec = layout.keys.find((k) => k.id === keyId);
      if (!spec) return null;
      return this.getKeyWorldCenter(m, layoutId, spec);
    };

    // Route left/right hand targets according to visual keyboard X position
    // In cat-facing orientation (default), W/A/S/D are on viewer-right (+X) -> character's right hand;
    // Enter/J/K/L & mouse are on viewer-left (-X) -> character's left hand.
    let viewerLeftPt: { x: number; y: number } | null = null;
    let viewerRightPt: { x: number; y: number } | null = null;
    let viewerLeftActiveAt = -10000;
    let viewerRightActiveAt = -10000;
    let viewerLeftHeld = false;
    let viewerRightHeld = false;

    const considerKey = (keyId: string | null, at: number, held: boolean) => {
      const pt = findKeyCenter(keyId);
      if (!pt) return;
      if (pt.x < splitX) {
        if (at >= viewerLeftActiveAt) {
          viewerLeftPt = pt;
          viewerLeftActiveAt = at;
          viewerLeftHeld = viewerLeftHeld || held;
        }
      } else {
        if (at >= viewerRightActiveAt) {
          viewerRightPt = pt;
          viewerRightActiveAt = at;
          viewerRightHeld = viewerRightHeld || held;
        }
      }
    };

    considerKey(state.lastLeftKeyId, state.lastLeftKeyAt, state.leftHeldCount > 0);
    considerKey(state.lastRightKeyId, state.lastRightKeyAt, state.rightHeldCount > 0);

    const mouseClicked = state.mouseLeftPress > 0.1 || state.mouseRightPress > 0.1 || state.mouseMiddlePress > 0.1;
    const mouseMode =
      this.showMouse &&
      (mouseClicked ||
        (now - state.mouseActiveAt < 800 && state.lastKeyAt <= state.mouseActiveAt + 40));

    const inTypingSession =
      !mouseMode &&
      (now - state.lastKeyAt < 1800 || state.leftHeldCount > 0 || state.rightHeldCount > 0);

    const leftTyping = !mouseMode && (now - viewerLeftActiveAt < 550 || viewerLeftHeld);
    const rightTyping = now - viewerRightActiveAt < 550 || viewerRightHeld;

    const kbMinX = m.kbCenterX - m.kbWidth * 0.44;
    const kbMaxX = m.kbCenterX + m.kbWidth * 0.44;
    const kbHomeY = m.kbCenterY - m.kbHeight * 0.14;

    let lTargetX: number;
    let lTargetY: number;
    let leftPose: "mouse" | "key" = "key";

    if (mouseMode) {
      leftPose = "mouse";
      const pressOff = mouseClicked ? 2.5 : 0;
      lTargetX = mouseX + 2;
      lTargetY = mouseY - 4 + pressOff;
    } else if (leftTyping && viewerLeftPt) {
      const pt = viewerLeftPt as { x: number; y: number };
      lTargetX = Math.max(kbMinX, Math.min(kbMaxX, pt.x));
      lTargetY = Math.max(m.kbCenterY - m.kbHeight * 0.42, Math.min(m.kbCenterY + m.kbHeight * 0.30, pt.y));
    } else if (inTypingSession || !this.showMouse) {
      lTargetX = Math.max(kbMinX, Math.min(splitX - 24, shLX - 18));
      lTargetY = kbHomeY;
    } else {
      leftPose = "mouse";
      lTargetX = mouseX + 2;
      lTargetY = mouseY - 5;
    }

    let rTargetX: number;
    let rTargetY: number;
    if (rightTyping && viewerRightPt) {
      const pt = viewerRightPt as { x: number; y: number };
      rTargetX = Math.max(kbMinX, Math.min(kbMaxX, pt.x));
      rTargetY = Math.max(m.kbCenterY - m.kbHeight * 0.42, Math.min(m.kbCenterY + m.kbHeight * 0.30, pt.y));
    } else if (inTypingSession) {
      rTargetX = Math.min(kbMaxX, Math.max(splitX + 24, shRX + 22));
      rTargetY = kbHomeY;
    } else {
      rTargetX = shRX + 36;
      rTargetY = m.kbCenterY - m.kbHeight * 0.16;
    }

    return {
      lTargetX,
      lTargetY,
      rTargetX,
      rTargetY,
      leftPose,
      rightPose: "key",
      leftPressed: leftPose === "mouse" ? mouseClicked : leftTyping && (state.leftArmPress > 0.2 || viewerLeftHeld),
      rightPressed: rightTyping && (state.rightArmPress > 0.2 || viewerRightHeld),
    };
  }

  private drawDeskMouse(
    ctx: CanvasRenderingContext2D,
    mx: number,
    my: number,
    accentColor: string,
    state: PetStateSnapshot,
  ) {
    const rx = 18.5;
    const ry = 25.5;
    const lPress = state.mouseLeftPress;
    const rPress = state.mouseRightPress;
    const mPress = state.mouseMiddlePress;

    ctx.save();
    ctx.translate(mx, my);

    // Soft drop shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
    ctx.beginPath();
    ctx.ellipse(0, 4.2, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Base shell
    const grad = ctx.createLinearGradient(0, -ry, 0, ry);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.55, "#f3f4f6");
    grad.addColorStop(1, "#e2e5ea");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Clipped button highlights & seams
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, rx - 0.6, ry - 0.6, 0, 0, Math.PI * 2);
    ctx.clip();

    // LMB (+X inner, cat-facing mouse)
    if (lPress > 0.08) {
      ctx.fillStyle = accentColor;
      ctx.globalAlpha = 0.68 * lPress;
      ctx.fillRect(0, 0, rx + 2, ry + 2);
      ctx.globalAlpha = 1;
    }
    // RMB (-X outer)
    if (rPress > 0.08) {
      ctx.fillStyle = "#f4a524";
      ctx.globalAlpha = 0.68 * rPress;
      ctx.fillRect(-rx - 2, 0, rx + 2, ry + 2);
      ctx.globalAlpha = 1;
    }

    // Seams
    ctx.strokeStyle = "rgba(42, 46, 56, 0.42)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-rx, 0);
    ctx.quadraticCurveTo(0, 2.2, rx, 0);
    ctx.moveTo(0, 1.0);
    ctx.lineTo(0, ry);
    ctx.stroke();

    // Scroll wheel
    ctx.fillStyle = "#2d3038";
    this.roundRect(ctx, -2.6, 4.8, 5.2, 9.6, 2.5);
    ctx.fill();
    ctx.fillStyle = mPress > 0.12 ? accentColor : "#7d8494";
    this.roundRect(ctx, -1.7, 5.6 + mPress * 0.7, 3.4, 7.6, 1.6);
    ctx.fill();

    // L / R legends
    ctx.font = '800 7.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = lPress > 0.16 ? "#111214" : "rgba(54, 58, 68, 0.58)";
    ctx.fillText("L", 7.4, 13.4 + lPress * 0.8);
    ctx.fillStyle = rPress > 0.16 ? "#ffffff" : "rgba(54, 58, 68, 0.58)";
    ctx.fillText("R", -7.4, 13.4 + rPress * 0.8);

    ctx.restore();

    // Crisp outline
    ctx.strokeStyle = "#2b2e36";
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  private drawMechanicalKeyboard(
    ctx: CanvasRenderingContext2D,
    m: StageMetrics,
    layoutId: KeyboardLayoutId,
    accentColor: string,
    state: PetStateSnapshot,
    pixelScale: number,
  ) {
    const layout = getKeyboardLayout(layoutId);
    const isCatFacing = this.keyboardOrientation === "cat";
    const isDenseLayout = layoutId === "108" || layoutId === "98";
    const padX = 7;
    const padY = 6;
    const innerW = m.kbWidth - padX * 2;
    const innerH = m.kbHeight - padY * 2;
    const topHalfW = (m.kbWidth * this.deskWidthScale(-m.kbHeight * 0.5, m.kbHeight)) * 0.5;
    const botHalfW = (m.kbWidth * this.deskWidthScale(m.kbHeight * 0.5, m.kbHeight)) * 0.5;
    const halfH = m.kbHeight * 0.5;
    const rowH = innerH / layout.totalRows;
    const unitW = innerW / layout.totalUnits;
    const gap = isDenseLayout ? 0.85 : 0.9;
    const accentSide = darkenHex(accentColor, 0.72);

    const drawSingleKey = (targetCtx: CanvasRenderingContext2D, key: KeySpec, press: number) => {
      const rY = key.rowY ?? key.row;
      const rSpan = key.rowSpan ?? 1;
      const screenRowTop = isCatFacing ? layout.totalRows - (rY + rSpan) : rY;
      const screenUStart = isCatFacing
        ? layout.totalUnits - (key.uStart + key.uWidth)
        : key.uStart;
      const rowCenterFrac = (screenRowTop + rSpan * 0.5) / layout.totalRows;
      const depthScale = 0.94 + rowCenterFrac * 0.09;

      const rawX = -innerW / 2 + screenUStart * unitW + gap * 0.5;
      const rawW = key.uWidth * unitW - gap;
      const x = rawX * depthScale;
      const w = rawW * depthScale;
      const y = -innerH / 2 + screenRowTop * rowH + gap * 0.5 + press * 2.0;
      const h = rSpan * rowH - gap - 0.8;

      let topColor = "#f8f8f5";
      let sideColor = "#d0d2cc";
      if (press > 0.14) {
        topColor = accentColor;
        sideColor = accentSide;
      } else if (key.accent === "orange") {
        topColor = "#f4a524";
        sideColor = "#c27a10";
      } else if (key.accent === "mod") {
        topColor = "#efefeb";
        sideColor = "#c7c9c3";
      }

      if (press > 0.01) {
        targetCtx.fillStyle = "#d4d6d1";
        targetCtx.fillRect(
          x - 0.4,
          -innerH / 2 + screenRowTop * rowH + gap * 0.5 - 0.4,
          w + 0.8,
          h + 3.8,
        );
      }

      targetCtx.fillStyle = sideColor;
      this.roundRect(targetCtx, x, y + 1.4, w, h, 1.8);
      targetCtx.fill();

      targetCtx.fillStyle = topColor;
      this.roundRect(targetCtx, x, y, w, h - 0.9, 1.8);
      targetCtx.fill();

      const legend = key.id === "space" ? "" : key.label;
      if (legend) {
        const isWideWord = legend.length >= 3;
        const fontSize = isDenseLayout
          ? isWideWord
            ? 5.0
            : legend.length === 2
              ? 5.8
              : 7.2
          : isWideWord
            ? 5.6
            : legend.length === 2
              ? 6.4
              : 7.8;
        targetCtx.save();
        targetCtx.translate(x + w * 0.5, y + (h - 0.9) * 0.5);
        if (isCatFacing) targetCtx.rotate(Math.PI);
        targetCtx.font = `700 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
        targetCtx.fillStyle =
          press > 0.14 ? "#111214" : key.accent === "orange" ? "#ffffff" : "#2c2f36";
        targetCtx.textAlign = "center";
        targetCtx.textBaseline = "middle";
        targetCtx.fillText(legend, 0, 0);
        targetCtx.restore();
      }
    };

    const cacheScale = Math.min(2.5, Math.max(1.5, Math.ceil(pixelScale * 2) / 2));
    const padMargin = 18;
    const cacheLogW = Math.ceil(botHalfW * 2 + padMargin * 2);
    const cacheLogH = Math.ceil(m.kbHeight + padMargin * 2);
    const nextKey = `${layoutId}|${this.keyboardOrientation}|${m.kbWidth}|${m.kbHeight}|${cacheScale}`;

    if (!this.kbCacheCanvas || this.kbCacheKey !== nextKey) {
      if (!this.kbCacheCanvas) this.kbCacheCanvas = document.createElement("canvas");
      this.kbCacheCanvas.width = Math.round(cacheLogW * cacheScale);
      this.kbCacheCanvas.height = Math.round(cacheLogH * cacheScale);
      const cg = this.kbCacheCanvas.getContext("2d");
      if (cg) {
        cg.clearRect(0, 0, this.kbCacheCanvas.width, this.kbCacheCanvas.height);
        cg.save();
        cg.scale(cacheScale, cacheScale);
        cg.translate(cacheLogW * 0.5, cacheLogH * 0.5);

        // Chassis shadow & bottom bevel
        cg.save();
        cg.shadowColor = "rgba(0, 0, 0, 0.34)";
        cg.shadowBlur = 10;
        cg.shadowOffsetY = 5;
        cg.fillStyle = "#191a1e";
        this.trapezoidPath(cg, topHalfW, botHalfW, -halfH + 3.5, halfH + 5.5, 6.5);
        cg.fill();
        cg.restore();

        // Main dark charcoal bezel
        cg.fillStyle = "#24262c";
        cg.strokeStyle = "#363840";
        cg.lineWidth = 1.1;
        this.trapezoidPath(cg, topHalfW, botHalfW, -halfH, halfH, 6.5);
        cg.fill();
        cg.stroke();

        // Inner keybed plate
        cg.fillStyle = "#d4d6d1";
        this.trapezoidPath(cg, topHalfW - 5, botHalfW - 5, -halfH + 4, halfH - 4, 3.5);
        cg.fill();

        for (const key of layout.keys) {
          drawSingleKey(cg, key, 0);
        }
        cg.restore();
        this.kbCacheKey = nextKey;
      }
    }

    ctx.save();
    ctx.translate(m.kbCenterX, m.kbCenterY);
    ctx.rotate(m.kbTiltRad);

    if (this.kbCacheCanvas) {
      ctx.drawImage(this.kbCacheCanvas, -cacheLogW * 0.5, -cacheLogH * 0.5, cacheLogW, cacheLogH);
    }

    // Overdraw only actively pressed keys
    if (state.keyPressMap.size > 0) {
      for (const key of layout.keys) {
        const press = state.keyPressMap.get(key.id) ?? 0;
        if (press > 0.01) {
          drawSingleKey(ctx, key, press);
        }
      }
    }
    ctx.restore();
  }

  private drawCelArmAndHand(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    tx: number,
    ty: number,
    side: "left" | "right",
    pose: "mouse" | "key" | "cheer",
    squash: number,
    maxReach: number,
    isPressed: boolean,
    meta: CharacterMeta,
  ) {
    const outline = "#5A423C";
    const skin = meta.skinColor;
    const sleeve = meta.sleeveColor;

    const dx = tx - sx;
    const dy = ty - sy;
    const rawLen = Math.hypot(dx, dy) || 1;
    const len = Math.min(rawLen, maxReach);
    const ux = dx / rawLen;
    const uy = dy / rawLen;
    const hx = sx + ux * len;
    const hy = sy + uy * len;

    const wristBack = pose === "mouse" ? 11 : 12;
    const wristDist = Math.max(10, len - wristBack);
    const wx = sx + ux * wristDist;
    const wy = sy + uy * wristDist;

    const nx = -uy;
    const ny = ux;
    const bendSign = side === "left" ? -1 : 1;
    const elbowOut = bendSign * Math.min(7.5, len * 0.085);
    const midX = (sx + wx) * 0.5 + nx * elbowOut;
    const midY = (sy + wy) * 0.5 + ny * elbowOut - 1.5;

    const rSh = 7.2;
    const rMid = 6.6;
    const rWrist = 5.8;

    ctx.save();

    // Tapered cel-shaded arm fill
    const grad = ctx.createLinearGradient(sx, sy, wx, wy);
    grad.addColorStop(0.0, sleeve);
    grad.addColorStop(0.55, sleeve);
    grad.addColorStop(1.0, sleeve);

    ctx.beginPath();
    ctx.moveTo(sx + nx * rSh, sy + ny * rSh);
    ctx.quadraticCurveTo(midX + nx * rMid, midY + ny * rMid, wx + nx * rWrist, wy + ny * rWrist);
    ctx.lineTo(wx - nx * rWrist, wy - ny * rWrist);
    ctx.quadraticCurveTo(midX - nx * rMid, midY - ny * rMid, sx - nx * rSh, sy - ny * rSh);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Subtle cel-shading inner shadow along arm edge
    ctx.save();
    ctx.clip();
    const shadeSign = ny < 0 ? -1 : 1;
    ctx.strokeStyle = "rgba(180, 140, 130, 0.28)";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(sx + nx * (rSh * 0.58 * shadeSign), sy + ny * (rSh * 0.58 * shadeSign));
    ctx.quadraticCurveTo(
      midX + nx * (rMid * 0.58 * shadeSign),
      midY + ny * (rMid * 0.58 * shadeSign),
      wx + nx * (rWrist * 0.58 * shadeSign),
      wy + ny * (rWrist * 0.58 * shadeSign),
    );
    ctx.stroke();
    ctx.restore();

    // Crisp cel outline
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.95;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(sx + nx * rSh, sy + ny * rSh);
    ctx.quadraticCurveTo(midX + nx * rMid, midY + ny * rMid, wx + nx * rWrist, wy + ny * rWrist);
    ctx.moveTo(sx - nx * rSh, sy - ny * rSh);
    ctx.quadraticCurveTo(midX - nx * rMid, midY - ny * rMid, wx - nx * rWrist, wy - ny * rWrist);
    ctx.stroke();

    // Cuff line (if sleeve differs from skin)
    if (sleeve.toLowerCase() !== skin.toLowerCase()) {
      ctx.beginPath();
      ctx.moveTo(wx + nx * rWrist, wy + ny * rWrist);
      ctx.quadraticCurveTo(wx + ux * 2.2, wy + uy * 2.2, wx - nx * rWrist, wy - ny * rWrist);
      ctx.stroke();
    }

    const tapDip = squash * 2.2 + (isPressed ? 1.2 : 0);

    // 5-finger chibi hand
    if (pose === "cheer") {
      ctx.save();
      ctx.translate(hx, hy - 1.5);
      ctx.scale(side === "right" ? 1.14 : -1.14, 1.14);
      ctx.rotate(-0.18);
      ctx.fillStyle = skin;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-6.8, -4.8);
      ctx.quadraticCurveTo(0.8, -9.2, 8.6, -4.8);
      ctx.quadraticCurveTo(12.6, -1.8, 12.6, 4.2);
      ctx.quadraticCurveTo(10.6, 6.2, 8.2, 3.0);
      ctx.quadraticCurveTo(7.8, 7.6, 4.8, 7.8);
      ctx.quadraticCurveTo(2.4, 7.6, 1.8, 3.2);
      ctx.quadraticCurveTo(0.8, 8.4, -2.2, 8.6);
      ctx.quadraticCurveTo(-4.8, 8.2, -5.0, 3.2);
      ctx.quadraticCurveTo(-7.0, 5.4, -9.2, 4.2);
      ctx.quadraticCurveTo(-10.8, 2.6, -8.8, -1.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (pose === "mouse") {
      ctx.save();
      ctx.translate(wx + ux * 4.2, wy + uy * 4.2 + tapDip * 0.5);
      ctx.scale(1.16, 1.16);
      ctx.fillStyle = skin;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.85;
      ctx.beginPath();
      ctx.moveTo(6.8, -5.2);
      ctx.quadraticCurveTo(0.0, -9.8, -8.8, -5.6);
      ctx.quadraticCurveTo(-13.8, -2.5, -13.6, 5.2 + (isPressed ? 1.5 : 0));
      ctx.quadraticCurveTo(-11.2, 7.6 + (isPressed ? 1.5 : 0), -8.8, 3.8);
      ctx.quadraticCurveTo(-8.4, 8.8 + (isPressed ? 2.0 : 0), -5.0, 9.2 + (isPressed ? 2.0 : 0));
      ctx.quadraticCurveTo(-2.6, 9.0 + (isPressed ? 1.8 : 0), -1.8, 3.8);
      ctx.quadraticCurveTo(-0.4, 8.2 + (isPressed ? 1.6 : 0), 2.8, 7.8 + (isPressed ? 1.6 : 0));
      ctx.quadraticCurveTo(5.6, 7.2, 6.2, 1.8);
      ctx.quadraticCurveTo(9.4, 1.4, 9.6, -2.4);
      ctx.quadraticCurveTo(9.2, -5.0, 6.8, -5.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(242, 166, 158, 0.28)";
      ctx.beginPath();
      ctx.ellipse(-2.5, -2.2, 6.5, 3.2, -0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(hx, hy - 3.5 + tapDip * 0.45);
      ctx.scale((side === "right" ? 1 : -1) * 1.16, 1.16);
      ctx.fillStyle = skin;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.85;
      const pressReach = isPressed || squash > 0.15 ? 2.6 : 0;
      ctx.beginPath();
      ctx.moveTo(-7.2, -5.4);
      ctx.quadraticCurveTo(0.8, -10.2, 9.0, -5.4);
      ctx.quadraticCurveTo(13.2, -2.4, 13.4, 4.4);
      ctx.quadraticCurveTo(11.4, 6.8, 8.8, 3.4);
      ctx.quadraticCurveTo(8.4, 8.2, 5.4, 8.6);
      ctx.quadraticCurveTo(3.0, 8.4, 2.2, 3.6);
      ctx.quadraticCurveTo(1.2, 9.6 + pressReach, -2.0, 10.2 + pressReach);
      ctx.quadraticCurveTo(-4.8, 9.8 + pressReach, -5.2, 3.6);
      ctx.quadraticCurveTo(-7.2, 6.4, -9.6, 5.2);
      ctx.quadraticCurveTo(-11.4, 3.6, -9.4, -1.2);
      ctx.quadraticCurveTo(-8.8, -4.4, -7.2, -5.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(242, 166, 158, 0.26)";
      ctx.beginPath();
      ctx.ellipse(1.5, -2.2, 6.2, 3.0, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.beginPath();
      ctx.ellipse(-1.5, -5.0, 3.2, 1.4, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  private drawKeyBubbles(
    ctx: CanvasRenderingContext2D,
    m: StageMetrics,
    layoutId: KeyboardLayoutId,
    state: PetStateSnapshot,
    now: number,
  ) {
    const layout = getKeyboardLayout(layoutId);
    for (let i = 0; i < state.bubbles.length; i++) {
      const b = state.bubbles[i];
      const age = now - b.createdAt;
      const t = Math.min(1, age / b.lifetime);
      if (t >= 1) continue;

      let scale = 1;
      if (t < 0.12) {
        const p = t / 0.12;
        scale = 0.62 + Math.sin(p * Math.PI * 0.65) * 0.44;
      } else if (t > 0.76) {
        scale = 1 - ((t - 0.76) / 0.24) * 0.1;
      }
      const alpha = t < 0.72 ? 1 : Math.max(0, 1 - (t - 0.72) / 0.28);

      const spec = layout.keys.find((k) => k.id === b.keyId);
      const basePt = spec
        ? this.getKeyWorldCenter(m, layoutId, spec)
        : { x: m.kbCenterX, y: m.kbCenterY - m.kbHeight * 0.4 };
      const bxWorld = Math.max(30, Math.min(m.logicalW - 30, basePt.x + b.jitterX));
      const byWorld = m.kbCenterY - m.kbHeight * 0.5 - 22 - t * 44 - (state.bubbles.length - 1 - i) * 6;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(bxWorld, byWorld);
      ctx.rotate(b.rot);
      ctx.scale(scale, scale);

      ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
      const textW = ctx.measureText(b.label).width;
      const boxW = b.isSpace ? 40 : Math.max(24, textW + 13);
      const boxH = 24;
      const bx = -boxW / 2;
      const by = -boxH / 2;

      ctx.fillStyle = "#c8cac6";
      this.roundRect(ctx, bx, by + 2.2, boxW, boxH, 5.5);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "rgba(38, 40, 46, 0.42)";
      ctx.lineWidth = 1.05;
      this.roundRect(ctx, bx, by, boxW, boxH - 1.3, 5.5);
      ctx.fill();
      ctx.stroke();

      if (b.isSpace) {
        ctx.strokeStyle = "#222429";
        ctx.lineWidth = 1.55;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(-9, -1);
        ctx.lineTo(-9, 2.0);
        ctx.lineTo(9, 2.0);
        ctx.lineTo(9, -1);
        ctx.stroke();
      } else {
        ctx.fillStyle = "#1e2025";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(b.label, 0, -0.5);
      }

      ctx.restore();
    }
  }

  private drawParticles(
    ctx: CanvasRenderingContext2D,
    meta: CharacterMeta,
    drawX: number,
    drawY: number,
    drawW: number,
    drawH: number,
    state: PetStateSnapshot,
    now: number,
  ) {
    ctx.save();

    if (state.musicLevel > 0.12 && !state.sleeping) {
      const notes = ["♪", "♫"];
      for (let i = 0; i < 2; i++) {
        const p = (now * 0.00085 + i * 0.5) % 1;
        const x = drawX + drawW * (i === 0 ? 0.14 : 0.86) + Math.sin(p * Math.PI * 2) * 7;
        const y = drawY + drawH * (0.36 - p * 0.24);
        ctx.globalAlpha = Math.sin(p * Math.PI) * Math.min(1, state.musicLevel * 1.4);
        ctx.fillStyle = meta.color;
        ctx.font = `700 ${Math.round(14 + state.musicLevel * 5)}px system-ui, sans-serif`;
        ctx.fillText(notes[i], x, y);
      }
      ctx.globalAlpha = 1;
    }

    if (state.confettiActive) {
      const colors = [meta.color, "#FFD43B", "#FF6B9D", "#74C0FC"];
      for (let i = 0; i < 6; i++) {
        const p = (now * 0.00055 + i * 0.17) % 1;
        const x = drawX + drawW * (0.14 + (i / 5) * 0.72) + Math.sin(p * 6 + i) * 8;
        const y = drawY + drawH * (0.04 + p * 0.34);
        ctx.globalAlpha = Math.sin(p * Math.PI) * 0.85;
        ctx.fillStyle = colors[i % colors.length];
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p * Math.PI * 3 + i);
        ctx.fillRect(-3.5, -2, 7, 4);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    if (!state.activeEmotion) {
      ctx.restore();
      return;
    }

    if (state.activeEmotion === "love") {
      const hearts = [
        { ox: 0.24, phase: 0 },
        { ox: 0.52, phase: 0.25 },
        { ox: 0.78, phase: 0.5 },
      ];
      for (const h of hearts) {
        const p = (state.emotionProgress * 1.4 + h.phase) % 1;
        const x = drawX + drawW * h.ox + Math.sin(p * Math.PI * 3) * 6;
        const y = drawY + drawH * (0.34 - p * 0.26);
        const alpha = Math.sin(p * Math.PI);
        ctx.globalAlpha = Math.max(0, alpha);
        this.drawHeart(ctx, x, y, 9 + p * 4, h.phase === 0.25 ? meta.color : "#FF6B9D");
      }
    } else if (state.activeEmotion === "dizzy") {
      const cx = drawX + drawW * 0.51;
      const cy = drawY + drawH * 0.11;
      for (let i = 0; i < 3; i++) {
        const angle = now * 0.0055 + (i * Math.PI * 2) / 3;
        const sx = cx + Math.cos(angle) * (drawW * 0.23);
        const sy = cy + Math.sin(angle) * (drawH * 0.045);
        this.drawStar(ctx, sx, sy, 8, "#FFD43B", "#C28B00");
      }
    } else if (state.activeEmotion === "angry") {
      const vx = drawX + drawW * 0.76;
      const vy = drawY + drawH * 0.21;
      const pulse = 1 + Math.sin(now * 0.025) * 0.14;
      ctx.translate(vx, vy);
      ctx.scale(pulse, pulse);
      ctx.strokeStyle = "#E03131";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(3, 3);
        ctx.quadraticCurveTo(5, 8, 10, 10);
        ctx.stroke();
      }
    } else if (state.activeEmotion === "sleep") {
      const t = (now * 0.00055) % 1;
      for (let i = 0; i < 3; i++) {
        const p = (t + i * 0.33) % 1;
        const x = drawX + drawW * (0.72 + p * 0.14);
        const y = drawY + drawH * (0.30 - p * 0.20);
        ctx.globalAlpha = Math.sin(p * Math.PI) * 0.85;
        ctx.fillStyle = meta.color;
        ctx.font = `700 ${Math.round(12 + p * 8)}px system-ui, sans-serif`;
        ctx.fillText("Z", x, y);
      }
    }

    ctx.restore();
  }

  private drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.35);
    ctx.bezierCurveTo(-size, -size * 0.35, -size * 0.55, -size, 0, -size * 0.35);
    ctx.bezierCurveTo(size * 0.55, -size, size, -size * 0.35, 0, size * 0.35);
    ctx.fill();
    ctx.restore();
  }

  private drawStar(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    fill: string,
    stroke: string,
  ) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a1 = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const a2 = a1 + Math.PI / 5;
      if (i === 0) ctx.moveTo(Math.cos(a1) * r, Math.sin(a1) * r);
      else ctx.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
      ctx.lineTo(Math.cos(a2) * r * 0.45, Math.sin(a2) * r * 0.45);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = stroke;
    ctx.stroke();
    ctx.restore();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  private trapezoidPath(
    ctx: CanvasRenderingContext2D,
    topHalfW: number,
    botHalfW: number,
    topY: number,
    botY: number,
    r: number,
  ) {
    ctx.beginPath();
    ctx.moveTo(-topHalfW + r, topY);
    ctx.lineTo(topHalfW - r, topY);
    ctx.quadraticCurveTo(topHalfW, topY, topHalfW + 1, topY + r);
    ctx.lineTo(botHalfW, botY - r);
    ctx.quadraticCurveTo(botHalfW, botY, botHalfW - r, botY);
    ctx.lineTo(-botHalfW + r, botY);
    ctx.quadraticCurveTo(-botHalfW, botY, -botHalfW, botY - r);
    ctx.lineTo(-topHalfW - 1, topY + r);
    ctx.quadraticCurveTo(-topHalfW, topY, -topHalfW + r, topY);
    ctx.closePath();
  }
}

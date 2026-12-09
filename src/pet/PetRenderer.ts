import type { CharacterLayerUrls, CharacterMeta, ExpressionId } from "../shared/types";
import type { PetStateSnapshot } from "./PetStateMachine";

interface LoadedImages {
  headBack: HTMLImageElement;
  torso: HTMLImageElement;
  heads: Record<ExpressionId, HTMLImageElement>;
  headIdleBase: HTMLImageElement;
  headIdleEyes: HTMLImageElement;
  headIdleTop: HTMLImageElement;
}

interface CharacterSlot {
  meta: CharacterMeta;
  images: LoadedImages;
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

export class PetRenderer {
  private ctx: CanvasRenderingContext2D;
  private primarySlot: CharacterSlot | null = null;
  private partnerSlot: CharacterSlot | null = null;
  private dualMode = false;
  private showKeyboard = true;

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

  public setDualMode(enabled: boolean) {
    this.dualMode = enabled;
  }

  public async loadCharacter(meta: CharacterMeta, urls: CharacterLayerUrls, slot: "primary" | "partner" = "primary") {
    const images = await loadCharacterImages(urls);
    if (slot === "partner") {
      this.partnerSlot = { meta, images };
    } else {
      this.primarySlot = { meta, images };
    }
  }

  public render(
    primaryState: PetStateSnapshot,
    now: number,
    partnerState?: PetStateSnapshot | null,
  ) {
    const dpr = window.devicePixelRatio || 1;
    const cssW = this.canvas.clientWidth || 300;
    const cssH = this.canvas.clientHeight || 360;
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
      this.renderSlot(ctx, this.primarySlot, primaryState, now, 0, halfW, cssH);
      this.renderSlot(ctx, this.partnerSlot, partnerState, now, halfW, halfW, cssH);
    } else if (this.primarySlot) {
      this.renderSlot(ctx, this.primarySlot, primaryState, now, 0, cssW, cssH);
    }

    ctx.restore();
  }

  private renderSlot(
    ctx: CanvasRenderingContext2D,
    slot: CharacterSlot,
    state: PetStateSnapshot,
    now: number,
    regionX: number,
    regionW: number,
    regionH: number,
  ) {
    const { meta, images } = slot;
    const drawH = regionH * 0.86;
    const drawW = drawH * (this.SPRITE_W / this.SPRITE_H);
    const drawX = regionX + (regionW - drawW) * 0.5;
    const drawY = regionH * 0.06;

    const breathY = Math.sin(state.breathPhase) * 1.6;
    const [pivotNx, pivotNy] = meta.neckPivot;
    const pivotX = drawX + drawW * pivotNx;
    const pivotY = drawY + drawH * pivotNy + breathY;

    ctx.save();
    ctx.translate(pivotX, pivotY + state.headOffsetY);
    ctx.rotate(state.headAngleRad);
    ctx.drawImage(images.headBack, drawX - pivotX, drawY + breathY - pivotY, drawW, drawH);
    ctx.restore();

    ctx.drawImage(images.torso, drawX, drawY + breathY, drawW, drawH);

    ctx.save();
    ctx.translate(pivotX, pivotY + state.headOffsetY);
    ctx.rotate(state.headAngleRad);
    const relX = drawX - pivotX;
    const relY = drawY + breathY - pivotY;

    if (state.expression === "idle") {
      ctx.drawImage(images.headIdleBase, relX, relY, drawW, drawH);
      const maxEyeShiftX = drawW * 0.015;
      const maxEyeShiftY = drawH * 0.011;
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

    if (this.showKeyboard) {
      this.drawMiniDesk(ctx, meta, drawX, drawY, drawW, drawH, state);
    }

    this.drawTypingArms(ctx, meta, drawX, drawY + breathY, drawW, drawH, state);

    const [bandTop, bandBottom] = meta.shoulderOverlayBand;
    const srcY = Math.round(images.torso.height * bandTop);
    const srcH = Math.round(images.torso.height * (bandBottom - bandTop));
    const dstY = drawY + breathY + drawH * bandTop;
    const dstH = drawH * (bandBottom - bandTop);
    ctx.drawImage(images.torso, 0, srcY, images.torso.width, srcH, drawX, dstY, drawW, dstH);

    this.drawParticles(ctx, meta, drawX, drawY, drawW, drawH, state, now);
  }

  private drawMiniDesk(
    ctx: CanvasRenderingContext2D,
    meta: CharacterMeta,
    drawX: number,
    drawY: number,
    drawW: number,
    drawH: number,
    state: PetStateSnapshot,
  ) {
    const kbW = drawW * 0.72;
    const kbH = drawH * 0.115;
    const kbX = drawX + drawW * 0.14;
    const kbY = drawY + drawH * 0.895;

    ctx.save();
    ctx.fillStyle = "rgba(18, 22, 34, 0.18)";
    this.roundRect(ctx, kbX + 2, kbY + 4, kbW, kbH, 10);
    ctx.fill();

    ctx.fillStyle = "#F7F8FA";
    ctx.strokeStyle = "#5B4A4A";
    ctx.lineWidth = 2.2;
    this.roundRect(ctx, kbX, kbY, kbW, kbH, 10);
    ctx.fill();
    ctx.stroke();

    const cols = 8;
    const rows = 2;
    const padX = kbW * 0.08;
    const padY = kbH * 0.22;
    const gap = 3.5;
    const keyW = (kbW - padX * 2 - gap * (cols - 1)) / cols;
    const keyH = (kbH - padY * 2 - gap * (rows - 1)) / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const isLeft = c < 4;
        const active = isLeft ? state.leftArmPress > 0.35 : state.rightArmPress > 0.35;
        ctx.fillStyle = active && (c === 1 || c === 2 || c === 5 || c === 6) ? meta.color : "#E4E8F0";
        this.roundRect(
          ctx,
          kbX + padX + c * (keyW + gap),
          kbY + padY + r * (keyH + gap),
          keyW,
          keyH,
          2.5,
        );
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawTypingArms(
    ctx: CanvasRenderingContext2D,
    meta: CharacterMeta,
    drawX: number,
    drawY: number,
    drawW: number,
    drawH: number,
    state: PetStateSnapshot,
  ) {
    const outline = "#5B4A4A";
    const skin = meta.skinColor;
    const sleeve = meta.sleeveColor;

    const lShoulderX = drawX + drawW * 0.415;
    const lShoulderY = drawY + drawH * 0.79;
    const lHandX = drawX + drawW * 0.29;
    const lHandY = drawY + drawH * (0.905 + state.leftArmPress * 0.032);
    this.drawSingleArm(ctx, lShoulderX, lShoulderY, lHandX, lHandY, sleeve, skin, outline, drawW * 0.052);

    const rShoulderX = drawX + drawW * 0.605;
    const rShoulderY = drawY + drawH * 0.79;
    const rPress = Math.max(state.rightArmPress, state.mousePress);
    const rHandX = drawX + drawW * 0.71;
    const rHandY = drawY + drawH * (0.905 + rPress * 0.032);
    this.drawSingleArm(ctx, rShoulderX, rShoulderY, rHandX, rHandY, sleeve, skin, outline, drawW * 0.052);
  }

  private drawSingleArm(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    hx: number,
    hy: number,
    sleeveColor: string,
    skinColor: string,
    outlineColor: string,
    thickness: number,
  ) {
    const midX = sx + (hx - sx) * 0.55;
    const midY = sy + (hy - sy) * 0.48;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(midX, midY + 4, hx, hy);
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = thickness + 4.2;
    ctx.stroke();

    ctx.strokeStyle = skinColor;
    ctx.lineWidth = thickness;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(midX, midY);
    ctx.strokeStyle = sleeveColor;
    ctx.lineWidth = thickness + 1.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(hx, hy, thickness * 0.62, 0, Math.PI * 2);
    ctx.fillStyle = skinColor;
    ctx.fill();
    ctx.lineWidth = 2.1;
    ctx.strokeStyle = outlineColor;
    ctx.stroke();

    ctx.restore();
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
        const p = ((now * 0.00085) + i * 0.5) % 1;
        const x = drawX + drawW * (i === 0 ? 0.16 : 0.84) + Math.sin(p * Math.PI * 2) * 7;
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
        const p = ((now * 0.00055) + i * 0.17) % 1;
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
}

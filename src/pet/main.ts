import "./style.css";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { CHARACTER_BY_ID } from "../shared/characters";
import { resolveCharacterLayerUrls } from "../shared/assetLoader";
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type CursorMoveEvent,
  type EmotionAction,
  type GlobalInputEvent,
  type InstalledCharacterInfo,
} from "../shared/types";
import { PetRenderer } from "./PetRenderer";
import { PetStateMachine } from "./PetStateMachine";

const EMOTION_CYCLE: EmotionAction[] = ["happy", "love", "angry", "boop", "dizzy", "sleep"];

async function bootstrap() {
  const canvas = document.getElementById("pet-canvas") as HTMLCanvasElement;
  const btnEmotion = document.getElementById("btn-emotion") as HTMLButtonElement;
  const btnSettings = document.getElementById("btn-settings") as HTMLButtonElement;

  const renderer = new PetRenderer(canvas);
  const stateMachine = new PetStateMachine();
  const appWindow = getCurrentWindow();

  let settings: AppSettings = { ...DEFAULT_SETTINGS };
  let installedMap: Record<string, InstalledCharacterInfo> = {};
  let cycleIndex = 0;

  async function refreshInstalled() {
    try {
      const list = await invoke<InstalledCharacterInfo[]>("get_installed_characters");
      installedMap = Object.fromEntries(list.map((item) => [item.id, item]));
    } catch {
      installedMap = {};
    }
  }

  async function applyCharacter(charId: string) {
    const meta = CHARACTER_BY_ID[charId] ?? CHARACTER_BY_ID["gbp-017"];
    const installed = installedMap[meta.id];
    const urls =
      resolveCharacterLayerUrls(meta.id, installed?.localDir ?? null) ??
      resolveCharacterLayerUrls("gbp-017", null);
    if (urls) {
      await renderer.loadCharacter(meta, urls);
    }
  }

  async function applySettings(next: AppSettings) {
    const charChanged = next.activeCharacterId !== settings.activeCharacterId;
    settings = next;
    renderer.setShowKeyboard(settings.showKeyboard);
    stateMachine.configure({
      sleepTimeoutSec: settings.sleepTimeoutSec,
      eyeTracking: settings.eyeTracking,
    });
    if (charChanged) {
      await refreshInstalled();
      await applyCharacter(settings.activeCharacterId);
    }
  }

  try {
    const loaded = await invoke<AppSettings>("get_settings");
    settings = { ...DEFAULT_SETTINGS, ...loaded };
  } catch {
    settings = { ...DEFAULT_SETTINGS };
  }
  await refreshInstalled();
  renderer.setShowKeyboard(settings.showKeyboard);
  stateMachine.configure({
    sleepTimeoutSec: settings.sleepTimeoutSec,
    eyeTracking: settings.eyeTracking,
  });
  await applyCharacter(settings.activeCharacterId);

  await listen<GlobalInputEvent>("bandori:input", (event) => {
    stateMachine.onGlobalInput(event.payload.kind, event.payload.side);
  });

  await listen<CursorMoveEvent>("bandori:cursor", async (event) => {
    try {
      const pos = await appWindow.outerPosition();
      const size = await appWindow.outerSize();
      const centerX = pos.x + size.width * 0.5;
      const centerY = pos.y + size.height * 0.42;
      const normX = (event.payload.x - centerX) / 420;
      const normY = (event.payload.y - centerY) / 340;
      stateMachine.onGlobalCursor(normX, normY);
    } catch {
      // Ignore if window is minimized or hidden
    }
  });

  await listen<AppSettings>("bandori:settings-updated", (event) => {
    void applySettings(event.payload);
  });

  await listen<EmotionAction>("bandori:trigger-emotion", (event) => {
    stateMachine.triggerEmotion(event.payload);
  });

  await appWindow.onMoved((event) => {
    stateMachine.onWindowMoved(event.payload.x);
  });

  let pointerDownX = 0;
  let pointerDownY = 0;
  let dragged = false;

  canvas.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    pointerDownX = e.clientX;
    pointerDownY = e.clientY;
    dragged = false;
  });

  canvas.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    if (e.buttons === 1 && !dragged) {
      const dist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (dist > 6) {
        dragged = true;
        void appWindow.startDragging();
      }
      return;
    }

    stateMachine.onLocalHoverMove(nx, ny);
  });

  canvas.addEventListener("click", (e) => {
    if (dragged) return;
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    stateMachine.onLocalClick(nx, ny, e.detail);
  });

  btnEmotion.addEventListener("click", (e) => {
    e.stopPropagation();
    const next = EMOTION_CYCLE[cycleIndex % EMOTION_CYCLE.length];
    cycleIndex += 1;
    stateMachine.triggerEmotion(next);
  });

  btnSettings.addEventListener("click", (e) => {
    e.stopPropagation();
    void invoke("open_settings_window");
  });

  let lastTime = performance.now();
  function frame(now: number) {
    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    if (!document.hidden) {
      const snapshot = stateMachine.tick(now, dt);
      renderer.render(snapshot, now);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

void bootstrap();

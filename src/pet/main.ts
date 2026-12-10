import "./style.css";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { CHARACTER_BY_ID } from "../shared/characters";
import { resolveCharacterLayerUrls, resolveVoiceAudioUrl } from "../shared/assetLoader";
import { findPairEasterEgg, isCharacterBirthday } from "../shared/easterEggs";
import { normalizeKeyboardLayout, resolveKeyInLayout } from "../shared/keyboardLayout";
import { buildSubtitle, getTimeGreetingEvent, type VoiceEvent } from "../shared/voiceLines";
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type BeatEvent,
  type CharacterMeta,
  type CursorMoveEvent,
  type EmotionAction,
  type GlobalInputEvent,
  type InstalledCharacterInfo,
  type SubtitlePayload,
} from "../shared/types";
import { PetRenderer } from "./PetRenderer";
import { PetStateMachine } from "./PetStateMachine";
import { WellnessManager } from "./WellnessManager";

const EMOTION_CYCLE: EmotionAction[] = ["happy", "love", "angry", "boop", "dizzy", "sleep"];

async function bootstrap() {
  const canvas = document.getElementById("pet-canvas") as HTMLCanvasElement;
  const btnPomodoro = document.getElementById("btn-pomodoro") as HTMLButtonElement;
  const btnEmotion = document.getElementById("btn-emotion") as HTMLButtonElement;
  const btnSettings = document.getElementById("btn-settings") as HTMLButtonElement;
  const bubbleEl = document.getElementById("pet-bubble") as HTMLDivElement;
  const speakerEl = document.getElementById("bubble-speaker") as HTMLSpanElement;
  const jaEl = document.getElementById("bubble-ja") as HTMLDivElement;
  const zhEl = document.getElementById("bubble-zh") as HTMLDivElement;
  const pomoBadge = document.getElementById("pomodoro-badge") as HTMLDivElement;

  const renderer = new PetRenderer(canvas);
  const primaryMachine = new PetStateMachine();
  const partnerMachine = new PetStateMachine();
  const appWindow = getCurrentWindow();

  let settings: AppSettings = { ...DEFAULT_SETTINGS };
  let installedList: InstalledCharacterInfo[] = [];
  let cycleIndex = 0;
  let bubbleTimer: number | null = null;
  let activeAudio: HTMLAudioElement | null = null;

  // Cached window geometry so cursor tracking doesn't fire 60 async IPC calls/sec
  let cachedWinX = 0;
  let cachedWinY = 0;
  let cachedWinW = 420;
  let cachedWinH = 576;
  let savePosTimer: number | null = null;

  async function syncWindowGeometry() {
    try {
      const [pos, size] = await Promise.all([appWindow.outerPosition(), appWindow.outerSize()]);
      cachedWinX = pos.x;
      cachedWinY = pos.y;
      cachedWinW = size.width;
      cachedWinH = size.height;
    } catch {
      // Ignore if window is hidden or not yet realized
    }
  }

  function findInstalledInfo(charId: string): InstalledCharacterInfo | null {
    const preferredCostume = settings.activeCostumes?.[charId] ?? "casual";
    const exact = installedList.find((i) => i.id === charId && i.costumeId === preferredCostume);
    if (exact) return exact;
    // If the user explicitly wants bundled "casual" for a bundled character, don't fall back to another costume
    if (preferredCostume === "casual" && CHARACTER_BY_ID[charId]?.bundled) {
      return null;
    }
    return installedList.find((i) => i.id === charId) ?? null;
  }

  function buildEffectiveMeta(base: CharacterMeta, installed: InstalledCharacterInfo | null): CharacterMeta {
    return {
      ...base,
      neckPivot: installed?.neckPivot ?? base.neckPivot,
      shoulderOverlayBand: installed?.shoulderOverlayBand ?? base.shoulderOverlayBand,
    };
  }

  function showSubtitle(payload: SubtitlePayload, durationMs = 4200) {
    if (settings.voiceEnabled && payload.audioUrl) {
      try {
        if (activeAudio) {
          activeAudio.pause();
        }
        const audio = new Audio(payload.audioUrl);
        audio.volume = Math.max(0, Math.min(1, settings.voiceVolume));
        activeAudio = audio;
        void audio.play().catch(() => {});
      } catch {
        // Ignore audio playback errors
      }
    }

    if (!settings.showSubtitles) return;
    speakerEl.textContent = payload.speaker;
    speakerEl.style.color = payload.accentColor;
    jaEl.textContent = payload.ja;
    zhEl.textContent = payload.zh;
    bubbleEl.classList.remove("hidden");
    if (bubbleTimer !== null) window.clearTimeout(bubbleTimer);
    bubbleTimer = window.setTimeout(() => {
      bubbleEl.classList.add("hidden");
    }, durationMs);
  }

  bubbleEl.addEventListener("click", () => {
    bubbleEl.classList.add("hidden");
  });

  function speakEvent(charId: string, event: VoiceEvent, durationMs = 4200) {
    const sub = buildSubtitle(charId, event);
    const info = findInstalledInfo(charId);
    sub.audioUrl = resolveVoiceAudioUrl(charId, info?.localDir, event, info?.hasVoiceDir);
    showSubtitle(sub, durationMs);
  }

  function handleTogglePomodoro() {
    const running = wellness.togglePomodoro();
    if (running) {
      const meta = CHARACTER_BY_ID[settings.activeCharacterId] ?? CHARACTER_BY_ID["gbp-017"];
      showSubtitle(
        {
          speaker: meta.nameZh,
          accentColor: meta.color,
          ja: `${settings.pomodoroMinutes}分間、一緒に集中しようね！`,
          zh: `开始 ${settings.pomodoroMinutes} 分钟番茄钟专注，我陪着你！`,
        },
        3200,
      );
    }
  }

  async function refreshInstalled() {
    try {
      installedList = await invoke<InstalledCharacterInfo[]>("get_installed_characters");
    } catch {
      installedList = [];
    }
  }

  async function loadSingleSlot(
    charId: string,
    fallbackId: string,
    slot: "primary" | "partner",
  ): Promise<string> {
    const targetMeta = CHARACTER_BY_ID[charId] ?? CHARACTER_BY_ID[fallbackId];
    const installed = findInstalledInfo(targetMeta.id);
    const targetUrls = resolveCharacterLayerUrls(targetMeta.id, installed?.localDir ?? null);

    if (targetUrls) {
      try {
        await renderer.loadCharacter(buildEffectiveMeta(targetMeta, installed), targetUrls, slot);
        return targetMeta.id;
      } catch (err) {
        console.warn(`[BandoriDesk] Failed to load ${targetMeta.id}, falling back to ${fallbackId}:`, err);
      }
    }

    const fbMeta = CHARACTER_BY_ID[fallbackId];
    const fbUrls = resolveCharacterLayerUrls(fbMeta.id, null);
    if (fbUrls) {
      try {
        await renderer.loadCharacter(fbMeta, fbUrls, slot);
        return fbMeta.id;
      } catch (err) {
        console.error(`[BandoriDesk] Fallback character ${fbMeta.id} failed to load:`, err);
      }
    }
    return fbMeta.id;
  }

  async function loadCharacters() {
    const loadedPrimaryId = await loadSingleSlot(settings.activeCharacterId, "gbp-017", "primary");

    renderer.setDualMode(settings.dualMode);
    let loadedPartnerId = settings.partnerCharacterId;
    if (settings.dualMode) {
      loadedPartnerId = await loadSingleSlot(settings.partnerCharacterId, "gbp-022", "partner");
    }

    primaryMachine.configure({
      sleepTimeoutSec: settings.sleepTimeoutSec,
      eyeTracking: settings.eyeTracking,
      musicSync: settings.musicSync,
      birthdayMode: isCharacterBirthday(loadedPrimaryId),
    });

    partnerMachine.configure({
      sleepTimeoutSec: settings.sleepTimeoutSec,
      eyeTracking: settings.eyeTracking,
      musicSync: settings.musicSync,
      birthdayMode: settings.dualMode && isCharacterBirthday(loadedPartnerId),
    });
  }

  function applyRendererDisplaySettings() {
    renderer.setShowKeyboard(settings.showKeyboard);
    renderer.setShowMouse(settings.showMouse);
    renderer.setShowKeyBubbles(settings.showKeyBubbles);
    renderer.setKeyboardConfig(
      normalizeKeyboardLayout(settings.keyboardLayout),
      settings.keyboardOrientation === "viewer" ? "viewer" : "cat",
    );
  }

  const wellness = new WellnessManager({
    onSedentaryReminder: () => {
      primaryMachine.triggerEmotion("happy", false);
      speakEvent(settings.activeCharacterId, "sedentary", 6000);
    },
    onPomodoroComplete: () => {
      btnPomodoro.classList.remove("active");
      primaryMachine.triggerCelebration(4000);
      if (settings.dualMode) partnerMachine.triggerCelebration(4000);
      speakEvent(settings.activeCharacterId, "pomodoro_done", 6000);
    },
    onMilestoneReached: () => {
      primaryMachine.triggerCelebration(3200);
      speakEvent(settings.activeCharacterId, "milestone", 4500);
    },
    onPomodoroTick: (remainingSec) => {
      if (remainingSec === null) {
        pomoBadge.classList.add("hidden");
        btnPomodoro.classList.remove("active");
        return;
      }
      const m = String(Math.floor(remainingSec / 60)).padStart(2, "0");
      const s = String(remainingSec % 60).padStart(2, "0");
      pomoBadge.textContent = `专注 ${m}:${s}`;
      pomoBadge.classList.remove("hidden");
      btnPomodoro.classList.add("active");
    },
  });

  primaryMachine.onEmotionChange = (emotion) => {
    speakEvent(settings.activeCharacterId, emotion, 3600);
    if (settings.dualMode) {
      if (emotion === "dizzy" || emotion === "boop") {
        partnerMachine.triggerEmotion("boop", false);
      } else if (emotion === "love" || emotion === "happy") {
        partnerMachine.triggerEmotion("happy", false);
      } else if (emotion === "sleep") {
        partnerMachine.triggerEmotion("sleep", false);
      }
    }
  };

  partnerMachine.onEmotionChange = (emotion) => {
    speakEvent(settings.partnerCharacterId, emotion, 3600);
    if (emotion === "dizzy" || emotion === "boop") {
      primaryMachine.triggerEmotion("boop", false);
    }
  };

  async function applySettings(next: AppSettings) {
    const prev = settings;
    settings = { ...DEFAULT_SETTINGS, ...next };
    applyRendererDisplaySettings();
    wellness.configure({
      sedentaryReminderMin: settings.sedentaryReminderMin,
      pomodoroMinutes: settings.pomodoroMinutes,
    });

    const reloadNeeded =
      prev.activeCharacterId !== settings.activeCharacterId ||
      prev.dualMode !== settings.dualMode ||
      prev.partnerCharacterId !== settings.partnerCharacterId ||
      JSON.stringify(prev.activeCostumes) !== JSON.stringify(settings.activeCostumes);

    if (reloadNeeded) {
      await refreshInstalled();
      await loadCharacters();
      const pairChanged =
        settings.dualMode &&
        (!prev.dualMode ||
          prev.activeCharacterId !== settings.activeCharacterId ||
          prev.partnerCharacterId !== settings.partnerCharacterId);
      if (pairChanged) {
        const pairEgg = findPairEasterEgg(settings.activeCharacterId, settings.partnerCharacterId);
        if (pairEgg) {
          const meta = CHARACTER_BY_ID[settings.activeCharacterId] ?? CHARACTER_BY_ID["gbp-017"];
          showSubtitle(
            { speaker: pairEgg.title, accentColor: meta.color, ja: pairEgg.ja, zh: pairEgg.zh },
            5200,
          );
          primaryMachine.triggerEmotion("happy", false);
          partnerMachine.triggerEmotion("happy", false);
        }
      }
    } else {
      primaryMachine.configure({
        sleepTimeoutSec: settings.sleepTimeoutSec,
        eyeTracking: settings.eyeTracking,
        musicSync: settings.musicSync,
      });
      partnerMachine.configure({
        sleepTimeoutSec: settings.sleepTimeoutSec,
        eyeTracking: settings.eyeTracking,
        musicSync: settings.musicSync,
      });
    }

    window.setTimeout(() => void syncWindowGeometry(), 80);
  }

  try {
    const loaded = await invoke<AppSettings>("get_settings");
    settings = { ...DEFAULT_SETTINGS, ...loaded };
  } catch {
    settings = { ...DEFAULT_SETTINGS };
  }
  await refreshInstalled();
  applyRendererDisplaySettings();
  wellness.configure({
    sedentaryReminderMin: settings.sedentaryReminderMin,
    pomodoroMinutes: settings.pomodoroMinutes,
  });
  wellness.start();
  await loadCharacters();
  await syncWindowGeometry();

  if (isCharacterBirthday(settings.activeCharacterId)) {
    primaryMachine.triggerCelebration(5000);
    speakEvent(settings.activeCharacterId, "birthday", 5500);
  } else if (settings.dualMode) {
    const pairEgg = findPairEasterEgg(settings.activeCharacterId, settings.partnerCharacterId);
    if (pairEgg) {
      const meta = CHARACTER_BY_ID[settings.activeCharacterId] ?? CHARACTER_BY_ID["gbp-017"];
      showSubtitle(
        { speaker: pairEgg.title, accentColor: meta.color, ja: pairEgg.ja, zh: pairEgg.zh },
        5000,
      );
    } else {
      speakEvent(settings.activeCharacterId, getTimeGreetingEvent(), 4200);
    }
  } else {
    speakEvent(settings.activeCharacterId, getTimeGreetingEvent(), 4200);
  }

  await listen<GlobalInputEvent>("bandori:input", (event) => {
    const { kind, side, keyId, button } = event.payload;
    const layoutId = settings.dualMode ? "65" : normalizeKeyboardLayout(settings.keyboardLayout);
    const resolved = keyId ? resolveKeyInLayout(keyId, layoutId) : null;
    const resolvedKeyId = resolved?.spec.id ?? keyId ?? null;
    const bubbleLabel = resolved?.bubble ?? null;

    primaryMachine.onGlobalInput(kind, side, keyId, button, bubbleLabel, resolvedKeyId);
    if (settings.dualMode) {
      partnerMachine.onGlobalInput(kind, side, keyId, button, null, resolvedKeyId);
    }
    if (kind === "key_down" || kind === "mouse_down") {
      wellness.recordActivity(kind === "key_down");
    }
  });

  await listen<CursorMoveEvent>("bandori:cursor", (event) => {
    wellness.recordCursorActivity();
    const dpr = window.devicePixelRatio || 1;
    const screenW = Math.max(1, window.screen.width * dpr);
    const screenH = Math.max(1, window.screen.height * dpr);
    const screenNX = event.payload.x / screenW;
    const screenNY = event.payload.y / screenH;
    const rangeX = 420 * dpr;
    const rangeY = 340 * dpr;
    const centerY = cachedWinY + cachedWinH * 0.40;

    if (settings.dualMode) {
      const leftCenterX = cachedWinX + cachedWinW * 0.25;
      const rightCenterX = cachedWinX + cachedWinW * 0.75;
      primaryMachine.onGlobalCursor(
        (event.payload.x - leftCenterX) / rangeX,
        (event.payload.y - centerY) / rangeY,
        screenNX,
        screenNY,
      );
      partnerMachine.onGlobalCursor(
        (event.payload.x - rightCenterX) / rangeX,
        (event.payload.y - centerY) / rangeY,
        screenNX,
        screenNY,
      );
    } else {
      const centerX = cachedWinX + cachedWinW * 0.5;
      primaryMachine.onGlobalCursor(
        (event.payload.x - centerX) / rangeX,
        (event.payload.y - centerY) / rangeY,
        screenNX,
        screenNY,
      );
    }
  });

  await listen<BeatEvent>("bandori:beat", (event) => {
    primaryMachine.onBeat(event.payload.level, event.payload.beat);
    if (settings.dualMode) {
      partnerMachine.onBeat(event.payload.level, event.payload.beat);
    }
  });

  await listen<AppSettings>("bandori:settings-updated", (event) => {
    void applySettings(event.payload);
  });

  await listen<EmotionAction>("bandori:trigger-emotion", (event) => {
    primaryMachine.triggerEmotion(event.payload);
  });

  await listen<string>("bandori:action", (event) => {
    if (event.payload === "toggle_pomodoro") {
      handleTogglePomodoro();
    } else if (event.payload === "greet") {
      speakEvent(settings.activeCharacterId, getTimeGreetingEvent(), 4200);
    }
  });

  await appWindow.onMoved((event) => {
    cachedWinX = event.payload.x;
    cachedWinY = event.payload.y;
    primaryMachine.onWindowMoved(event.payload.x);
    if (settings.dualMode) {
      partnerMachine.onWindowMoved(event.payload.x);
    }
    if (savePosTimer !== null) window.clearTimeout(savePosTimer);
    savePosTimer = window.setTimeout(() => {
      void invoke("save_window_position", { x: cachedWinX, y: cachedWinY }).catch(() => {});
    }, 500);
  });

  await appWindow.onResized((event) => {
    cachedWinW = event.payload.width;
    cachedWinH = event.payload.height;
  });

  let pointerDownX = 0;
  let pointerDownY = 0;
  let pointerDownInsideCanvas = false;
  let dragged = false;

  canvas.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    pointerDownX = e.clientX;
    pointerDownY = e.clientY;
    pointerDownInsideCanvas = true;
    dragged = false;
  });

  window.addEventListener("mouseup", () => {
    pointerDownInsideCanvas = false;
  });
  window.addEventListener("blur", () => {
    pointerDownInsideCanvas = false;
  });

  canvas.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    if (e.buttons === 1 && pointerDownInsideCanvas && !dragged) {
      const dist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (dist > 6) {
        dragged = true;
        pointerDownInsideCanvas = false;
        void appWindow.startDragging();
      }
      return;
    }

    const headroomRatio = 136 / 576;
    const stageNy = (ny - headroomRatio) / (1 - headroomRatio);
    if (stageNy < 0) return;

    if (settings.dualMode) {
      if (nx < 0.5) {
        primaryMachine.onLocalHoverMove(nx * 2, stageNy);
      } else {
        partnerMachine.onLocalHoverMove((nx - 0.5) * 2, stageNy);
      }
    } else {
      primaryMachine.onLocalHoverMove(nx, stageNy);
    }
  });

  canvas.addEventListener("click", (e) => {
    if (dragged) return;
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const headroomRatio = 136 / 576;
    const stageNy = (ny - headroomRatio) / (1 - headroomRatio);
    if (stageNy < 0) return;
    if (settings.dualMode) {
      if (nx < 0.5) {
        primaryMachine.onLocalClick(nx * 2, stageNy, e.detail);
      } else {
        partnerMachine.onLocalClick((nx - 0.5) * 2, stageNy, e.detail);
      }
    } else {
      primaryMachine.onLocalClick(nx, stageNy, e.detail);
    }
  });

  btnPomodoro.addEventListener("click", (e) => {
    e.stopPropagation();
    handleTogglePomodoro();
  });

  btnEmotion.addEventListener("click", (e) => {
    e.stopPropagation();
    const next = EMOTION_CYCLE[cycleIndex % EMOTION_CYCLE.length];
    cycleIndex += 1;
    primaryMachine.triggerEmotion(next);
  });

  btnSettings.addEventListener("click", (e) => {
    e.stopPropagation();
    void invoke("open_settings_window").catch((err) => {
      console.error("[BandoriDesk] Failed to open settings window:", err);
    });
  });

  let lastTime = performance.now();
  let lastDrawAt = 0;
  function frame(now: number) {
    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    if (!document.hidden) {
      const s1 = primaryMachine.tick(now, dt);
      const s2 = settings.dualMode ? partnerMachine.tick(now, dt) : null;
      const idle = s1.isIdle && (!s2 || s2.isIdle);
      if (!idle || now - lastDrawAt >= 48) {
        renderer.render(s1, now, s2);
        lastDrawAt = now;
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

void bootstrap();

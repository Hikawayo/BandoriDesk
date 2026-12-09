import "./style.css";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { CHARACTER_BY_ID } from "../shared/characters";
import { resolveCharacterLayerUrls, resolveVoiceAudioUrl } from "../shared/assetLoader";
import { findPairEasterEgg, isCharacterBirthday } from "../shared/easterEggs";
import { buildSubtitle, getTimeGreetingEvent, type VoiceEvent } from "../shared/voiceLines";
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type BeatEvent,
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

  function findLocalDir(charId: string): string | null {
    const preferredCostume = settings.activeCostumes?.[charId] ?? "casual";
    const exact = installedList.find((i) => i.id === charId && i.costumeId === preferredCostume);
    if (exact) return exact.localDir;
    const fallback = installedList.find((i) => i.id === charId);
    return fallback?.localDir ?? null;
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
        // Ignore audio errors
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
    const localDir = findLocalDir(charId);
    sub.audioUrl = resolveVoiceAudioUrl(localDir, event);
    showSubtitle(sub, durationMs);
  }

  async function refreshInstalled() {
    try {
      installedList = await invoke<InstalledCharacterInfo[]>("get_installed_characters");
    } catch {
      installedList = [];
    }
  }

  async function loadCharacters() {
    const primaryMeta = CHARACTER_BY_ID[settings.activeCharacterId] ?? CHARACTER_BY_ID["gbp-017"];
    const primaryUrls =
      resolveCharacterLayerUrls(primaryMeta.id, findLocalDir(primaryMeta.id)) ??
      resolveCharacterLayerUrls("gbp-017", null);
    if (primaryUrls) {
      await renderer.loadCharacter(primaryMeta, primaryUrls, "primary");
    }

    renderer.setDualMode(settings.dualMode);
    if (settings.dualMode) {
      const partnerMeta = CHARACTER_BY_ID[settings.partnerCharacterId] ?? CHARACTER_BY_ID["gbp-022"];
      const partnerUrls =
        resolveCharacterLayerUrls(partnerMeta.id, findLocalDir(partnerMeta.id)) ??
        resolveCharacterLayerUrls("gbp-022", null);
      if (partnerUrls) {
        await renderer.loadCharacter(partnerMeta, partnerUrls, "partner");
      }
    }

    primaryMachine.configure({
      sleepTimeoutSec: settings.sleepTimeoutSec,
      eyeTracking: settings.eyeTracking,
      musicSync: settings.musicSync,
      birthdayMode: isCharacterBirthday(primaryMeta.id),
    });

    partnerMachine.configure({
      sleepTimeoutSec: settings.sleepTimeoutSec,
      eyeTracking: settings.eyeTracking,
      musicSync: settings.musicSync,
      birthdayMode: settings.dualMode && isCharacterBirthday(settings.partnerCharacterId),
    });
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
    renderer.setShowKeyboard(settings.showKeyboard);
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
      if (settings.dualMode && (!prev.dualMode || prev.partnerCharacterId !== settings.partnerCharacterId)) {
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
  }

  try {
    const loaded = await invoke<AppSettings>("get_settings");
    settings = { ...DEFAULT_SETTINGS, ...loaded };
  } catch {
    settings = { ...DEFAULT_SETTINGS };
  }
  await refreshInstalled();
  renderer.setShowKeyboard(settings.showKeyboard);
  wellness.configure({
    sedentaryReminderMin: settings.sedentaryReminderMin,
    pomodoroMinutes: settings.pomodoroMinutes,
  });
  wellness.start();
  await loadCharacters();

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
    primaryMachine.onGlobalInput(event.payload.kind, event.payload.side);
    if (settings.dualMode) {
      partnerMachine.onGlobalInput(event.payload.kind, event.payload.side);
    }
    if (event.payload.kind === "key_down" || event.payload.kind === "mouse_down") {
      wellness.recordActivity(event.payload.kind === "key_down");
    }
  });

  await listen<CursorMoveEvent>("bandori:cursor", async (event) => {
    try {
      const pos = await appWindow.outerPosition();
      const size = await appWindow.outerSize();
      const centerX = pos.x + size.width * 0.5;
      const centerY = pos.y + size.height * 0.42;
      const normX = (event.payload.x - centerX) / 420;
      const normY = (event.payload.y - centerY) / 340;
      primaryMachine.onGlobalCursor(normX, normY);
      if (settings.dualMode) {
        partnerMachine.onGlobalCursor(normX, normY);
      }
    } catch {
      // Ignore when hidden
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
      wellness.togglePomodoro();
    } else if (event.payload === "greet") {
      speakEvent(settings.activeCharacterId, getTimeGreetingEvent(), 4200);
    }
  });

  await appWindow.onMoved((event) => {
    primaryMachine.onWindowMoved(event.payload.x);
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

    if (settings.dualMode) {
      if (nx < 0.5) {
        primaryMachine.onLocalHoverMove(nx * 2, ny);
      } else {
        partnerMachine.onLocalHoverMove((nx - 0.5) * 2, ny);
      }
    } else {
      primaryMachine.onLocalHoverMove(nx, ny);
    }
  });

  canvas.addEventListener("click", (e) => {
    if (dragged) return;
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    if (settings.dualMode) {
      if (nx < 0.5) {
        primaryMachine.onLocalClick(nx * 2, ny, e.detail);
      } else {
        partnerMachine.onLocalClick((nx - 0.5) * 2, ny, e.detail);
      }
    } else {
      primaryMachine.onLocalClick(nx, ny, e.detail);
    }
  });

  btnPomodoro.addEventListener("click", (e) => {
    e.stopPropagation();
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
  });

  btnEmotion.addEventListener("click", (e) => {
    e.stopPropagation();
    const next = EMOTION_CYCLE[cycleIndex % EMOTION_CYCLE.length];
    cycleIndex += 1;
    primaryMachine.triggerEmotion(next);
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
      const s1 = primaryMachine.tick(now, dt);
      const s2 = settings.dualMode ? partnerMachine.tick(now, dt) : null;
      renderer.render(s1, now, s2);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

void bootstrap();

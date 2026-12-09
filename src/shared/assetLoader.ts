import { convertFileSrc } from "@tauri-apps/api/core";
import type { CharacterLayerUrls } from "./types";
import { CHARACTER_BY_ID } from "./characters";

const bundledGlob = import.meta.glob("../assets/bundled/*/*.webp", {
  eager: true,
  import: "default",
}) as Record<string, string>;

const bundledVoiceGlob = import.meta.glob("../assets/bundled/*/voice/*.mp3", {
  eager: true,
  import: "default",
}) as Record<string, string>;

function getBundledUrl(slug: string, filename: string): string | null {
  const suffix = `/bundled/${slug}/${filename}`;
  for (const [path, url] of Object.entries(bundledGlob)) {
    if (path.endsWith(suffix)) {
      return url;
    }
  }
  return null;
}

function getBundledVoiceUrl(slug: string, clipName: string): string | undefined {
  const suffix = `/bundled/${slug}/voice/${clipName}.mp3`;
  for (const [path, url] of Object.entries(bundledVoiceGlob)) {
    if (path.endsWith(suffix)) {
      return url;
    }
  }
  return undefined;
}

function mapEventToVoiceClip(event: string): string {
  if (event.startsWith("greeting")) return "greeting";
  if (event === "happy" || event === "milestone" || event === "pomodoro_done") return "happy";
  if (event === "love" || event === "birthday") return "love";
  if (event === "boop" || event === "angry" || event === "dizzy") return "react";
  if (event === "sleep" || event === "sedentary") return "rest";
  return "greeting";
}

export function resolveCharacterLayerUrls(
  charId: string,
  localDir?: string | null,
): CharacterLayerUrls | null {
  if (localDir) {
    const cleanDir = localDir.replace(/\\/g, "/").replace(/\/+$/, "");
    const toSrc = (file: string) => convertFileSrc(`${cleanDir}/${file}`);
    return {
      headBack: toSrc("head_back.webp"),
      torso: toSrc("torso.webp"),
      headIdle: toSrc("head_idle.webp"),
      headBlink: toSrc("head_blink.webp"),
      headHappy: toSrc("head_happy.webp"),
      headAngry: toSrc("head_angry.webp"),
      headBoop: toSrc("head_boop.webp"),
      headDizzy: toSrc("head_dizzy.webp"),
      headSleep: toSrc("head_sleep.webp"),
      headIdleBase: toSrc("head_idle_base.webp"),
      headIdleEyes: toSrc("head_idle_eyes.webp"),
      headIdleTop: toSrc("head_idle_top.webp"),
    };
  }

  const meta = CHARACTER_BY_ID[charId];
  if (!meta) return null;

  const get = (file: string) => getBundledUrl(meta.slug, file);
  const headBack = get("head_back.webp");
  const torso = get("torso.webp");
  const headIdle = get("head_idle.webp");
  if (!headBack || !torso || !headIdle) return null;

  return {
    headBack,
    torso,
    headIdle,
    headBlink: get("head_blink.webp") ?? headIdle,
    headHappy: get("head_happy.webp") ?? headIdle,
    headAngry: get("head_angry.webp") ?? headIdle,
    headBoop: get("head_boop.webp") ?? headIdle,
    headDizzy: get("head_dizzy.webp") ?? headIdle,
    headSleep: get("head_sleep.webp") ?? headIdle,
    headIdleBase: get("head_idle_base.webp") ?? headIdle,
    headIdleEyes: get("head_idle_eyes.webp") ?? headIdle,
    headIdleTop: get("head_idle_top.webp") ?? headIdle,
  };
}

export function resolveVoiceAudioUrl(
  charId: string,
  localDir: string | null | undefined,
  event: string,
  hasVoiceDir?: boolean,
): string | undefined {
  const clip = mapEventToVoiceClip(event);
  if (localDir && hasVoiceDir) {
    const cleanDir = localDir.replace(/\\/g, "/").replace(/\/+$/, "");
    return convertFileSrc(`${cleanDir}/voice/${clip}.mp3`);
  }
  const meta = CHARACTER_BY_ID[charId];
  if (meta) {
    return getBundledVoiceUrl(meta.slug, clip);
  }
  return undefined;
}

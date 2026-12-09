export type BandId =
  | "popipa"
  | "afterglow"
  | "hhw"
  | "pasupa"
  | "roselia"
  | "morfonica"
  | "ras"
  | "mygo";

export type ExpressionId =
  | "idle"
  | "blink"
  | "happy"
  | "angry"
  | "boop"
  | "dizzy"
  | "sleep";

export type EmotionAction =
  | "happy"
  | "love"
  | "angry"
  | "boop"
  | "dizzy"
  | "sleep";

export interface BandMeta {
  id: BandId;
  bestdoriBandId: number;
  name: string;
  shortName: string;
  color: string;
}

export interface CharacterMeta {
  id: string;
  bestdoriId: string;
  slug: string;
  bandId: BandId;
  nameZh: string;
  nameJa: string;
  color: string;
  sleeveColor: string;
  skinColor: string;
  neckPivot: [number, number];
  shoulderOverlayBand: [number, number];
  bundled?: boolean;
}

export interface CharacterLayerUrls {
  headBack: string;
  torso: string;
  headIdle: string;
  headBlink: string;
  headHappy: string;
  headAngry: string;
  headBoop: string;
  headDizzy: string;
  headSleep: string;
  headIdleBase: string;
  headIdleEyes: string;
  headIdleTop: string;
}

export interface CatalogCharacterEntry {
  id: string;
  bestdoriId: string;
  slug: string;
  bandId: string;
  nameZh: string;
  nameJa: string;
  color: string;
  costumeId: string;
  costumeName?: string;
  version: string;
  sha256: string;
  sizeBytes: number;
  downloadUrl: string;
  neckPivot: [number, number];
  shoulderOverlayBand: [number, number];
}

export interface RemoteCatalog {
  schemaVersion: number;
  generatedAt: string;
  characters: CatalogCharacterEntry[];
}

export type KeyboardLayoutId = "65" | "98" | "108";
export type KeyboardOrientation = "cat" | "viewer";

export interface InstalledCharacterInfo {
  id: string;
  costumeId: string;
  version: string;
  localDir: string;
  neckPivot?: [number, number] | null;
  shoulderOverlayBand?: [number, number] | null;
  hasVoiceDir?: boolean;
}

export interface AppSettings {
  activeCharacterId: string;
  dualMode: boolean;
  partnerCharacterId: string;
  activeCostumes: Record<string, string>;
  scale: number;
  alwaysOnTop: boolean;
  clickThrough: boolean;
  autoStart: boolean;
  showKeyboard: boolean;
  keyboardLayout: KeyboardLayoutId;
  keyboardOrientation: KeyboardOrientation;
  showMouse: boolean;
  showKeyBubbles: boolean;
  eyeTracking: boolean;
  sleepTimeoutSec: number;
  musicSync: boolean;
  voiceEnabled: boolean;
  voiceVolume: number;
  showSubtitles: boolean;
  sedentaryReminderMin: number;
  pomodoroMinutes: number;
  catalogUrl: string;
  mirrorPrefix: string;
  windowX?: number | null;
  windowY?: number | null;
}

export interface AppUpdateInfo {
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  releaseNotes: string;
  releaseUrl: string;
  installerUrl?: string | null;
}

export interface GlobalInputEvent {
  kind: "key_down" | "key_up" | "mouse_down" | "mouse_up";
  side: "left" | "right";
  keyId?: string | null;
  button?: "left" | "right" | "middle" | null;
}

export interface CursorMoveEvent {
  x: number;
  y: number;
}

export interface BeatEvent {
  level: number;
  beat: boolean;
}

export interface SubtitlePayload {
  speaker: string;
  accentColor: string;
  ja: string;
  zh: string;
  audioUrl?: string;
}

export const DEFAULT_CATALOG_URL =
  "https://github.com/Hikawayo/BandoriDesk/releases/download/assets-v1/catalog.json";

export const DEFAULT_SETTINGS: AppSettings = {
  activeCharacterId: "gbp-017",
  dualMode: false,
  partnerCharacterId: "gbp-022",
  activeCostumes: {},
  scale: 1.0,
  alwaysOnTop: true,
  clickThrough: false,
  autoStart: false,
  showKeyboard: true,
  keyboardLayout: "65",
  keyboardOrientation: "cat",
  showMouse: true,
  showKeyBubbles: true,
  eyeTracking: true,
  sleepTimeoutSec: 300,
  musicSync: true,
  voiceEnabled: true,
  voiceVolume: 0.7,
  showSubtitles: true,
  sedentaryReminderMin: 45,
  pomodoroMinutes: 25,
  catalogUrl: DEFAULT_CATALOG_URL,
  mirrorPrefix: "",
  windowX: null,
  windowY: null,
};

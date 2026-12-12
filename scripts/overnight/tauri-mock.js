(() => {
  const cfg = window.__BANDORI_MOCK_CONFIG__ || {};
  const pagePath = (window.location && window.location.pathname) || "/";
  const inferredLabel = pagePath.includes("settings") ? "settings" : "main";
  const windowLabel = cfg.windowLabel || inferredLabel;

  const DEFAULT_SETTINGS = {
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
    catalogUrl: "https://hikawayo.site/bandoridesk/assets/catalog.json",
    mirrorPrefix: "",
    windowX: null,
    windowY: null,
  };

  const CHARACTER_CATALOG_SEEDS = [
    ["gbp-001", "00001", "kasumi", "popipa", "户山香澄", "戸山 香澄", "#FF5522"],
    ["gbp-002", "00002", "tae", "popipa", "花园多惠", "花園 たえ", "#0077DD"],
    ["gbp-003", "00003", "rimi", "popipa", "牛込里美", "牛込 りみ", "#FF55BB"],
    ["gbp-004", "00004", "saaya", "popipa", "山吹沙绫", "山吹 沙綾", "#FFCC11"],
    ["gbp-005", "00005", "arisa", "popipa", "市谷有咲", "市ヶ谷 有咲", "#AA66DD"],
    ["gbp-006", "00006", "ran", "afterglow", "美竹兰", "美竹 蘭", "#EE0022"],
    ["gbp-007", "00007", "moca", "afterglow", "青叶摩卡", "青葉 モカ", "#00CCAA"],
    ["gbp-008", "00008", "himari", "afterglow", "上原绯玛丽", "上原 ひまり", "#FF9999"],
    ["gbp-009", "00009", "tomoe", "afterglow", "宇田川巴", "宇田川 巴", "#BB0033"],
    ["gbp-010", "00010", "tsugumi", "afterglow", "羽泽鸫", "羽沢 つぐみ", "#FFEE88"],
    ["gbp-011", "00011", "kokoro", "hhw", "弦卷心", "弦巻 こころ", "#FFEE22"],
    ["gbp-012", "00012", "kaoru", "hhw", "濑田薰", "瀬田 薫", "#AA33CC"],
    ["gbp-013", "00013", "hagumi", "hhw", "北泽育美", "北沢 はぐみ", "#FF9922"],
    ["gbp-014", "00014", "kanon", "hhw", "松原花音", "松原 花音", "#44DDFF"],
    ["gbp-015", "00015", "misaki", "hhw", "奥泽美咲", "奥沢 美咲", "#006699"],
    ["gbp-016", "00016", "aya", "pasupa", "丸山彩", "丸山 彩", "#FF88BB"],
    ["gbp-017", "00017", "hina", "pasupa", "冰川日菜", "氷川 日菜", "#55DDEE"],
    ["gbp-018", "00018", "chisato", "pasupa", "白鹭千圣", "白鷺 千聖", "#FFEEAA"],
    ["gbp-019", "00019", "maya", "pasupa", "大和麻弥", "大和 麻弥", "#99DD88"],
    ["gbp-020", "00020", "eve", "pasupa", "若宫伊芙", "若宮 イヴ", "#DDBBFF"],
    ["gbp-021", "00021", "yukina", "roselia", "凑友希那", "湊 友希那", "#881188"],
    ["gbp-022", "00022", "sayo", "roselia", "冰川纱夜", "氷川 紗夜", "#00AABB"],
    ["gbp-023", "00023", "lisa", "roselia", "今井莉莎", "今井 リサ", "#DD2200"],
    ["gbp-024", "00024", "ako", "roselia", "宇田川亚子", "宇田川 あこ", "#DD0088"],
    ["gbp-025", "00025", "rinko", "roselia", "白金燐子", "白金 燐子", "#BBBBBB"],
    ["gbp-026", "00026", "mashiro", "morfonica", "仓田真白", "倉田 ましろ", "#6677CC"],
    ["gbp-027", "00027", "touko", "morfonica", "桐谷透子", "桐ヶ谷 透子", "#EE6666"],
    ["gbp-028", "00028", "nanami", "morfonica", "广町七深", "広町 七深", "#EE7744"],
    ["gbp-029", "00029", "tsukushi", "morfonica", "二叶筑紫", "二葉 つくし", "#EE7788"],
    ["gbp-030", "00030", "rui", "morfonica", "八潮瑠唯", "八潮 瑠唯", "#669988"],
    ["gbp-031", "00031", "layer", "ras", "和奏瑞依", "レイヤ", "#CC0000"],
    ["gbp-032", "00032", "lock", "ras", "朝日六花", "ロック", "#AAEE22"],
    ["gbp-033", "00033", "masking", "ras", "佐藤益木", "マスキング", "#EEBB44"],
    ["gbp-034", "00034", "pareo", "ras", "鳰原令王那", "パレオ", "#FF99BB"],
    ["gbp-035", "00035", "chu2", "ras", "珠手知由", "チュチュ", "#00BBFF"],
    ["gbp-036", "00036", "tomori", "mygo", "高松灯", "高松 燈", "#77BBDD"],
    ["gbp-037", "00037", "anon", "mygo", "千早爱音", "千早 愛音", "#FF8899"],
    ["gbp-038", "00038", "raana", "mygo", "要乐奈", "要 楽奈", "#77DD77"],
    ["gbp-039", "00039", "soyo", "mygo", "长崎爽世", "長崎 そよ", "#FFDD88"],
    ["gbp-040", "00040", "taki", "mygo", "椎名立希", "椎名 立希", "#7777AA"],
  ];

  function buildDefaultCatalog() {
    return CHARACTER_CATALOG_SEEDS.map(([id, bestdoriId, slug, bandId, nameZh, nameJa, color]) => ({
      id,
      bestdoriId,
      slug,
      bandId,
      nameZh,
      nameJa,
      color,
      costumeId: "casual",
      costumeName: "日常便服",
      version: "2.0.0",
      sha256: `mock-${id}`,
      sizeBytes: 245760,
      downloadUrl: `https://hikawayo.site/bandoridesk/assets/${id}_casual_v2.zip`,
      neckPivot: [0.513, 0.737],
      shoulderOverlayBand: [0.796, 0.961],
    }));
  }

  let settingsState = {
    ...DEFAULT_SETTINGS,
    ...(cfg.initialSettings || {}),
    activeCostumes: { ...((cfg.initialSettings && cfg.initialSettings.activeCostumes) || {}) },
  };

  let installedState = Array.isArray(cfg.installedCharacters)
    ? cfg.installedCharacters.map((item) => ({ ...item }))
    : [];

  let catalogState = Array.isArray(cfg.catalogCharacters)
    ? cfg.catalogCharacters.map((item) => ({ ...item }))
    : buildDefaultCatalog();

  let catalogError = cfg.catalogError || null;
  let downloadMode = cfg.downloadMode || "normal";
  let downloadAttempts = 0;
  let pauseAfterDownloads =
    typeof cfg.pauseAfterDownloads === "number" ? cfg.pauseAfterDownloads : null;
  let gateReleaseResolver = null;

  let updateInfoState = cfg.updateInfo || {
    currentVersion: "0.2.0",
    latestVersion: "0.2.1",
    hasUpdate: true,
    releaseNotes: "Mock release notes for BandoriDesk",
    releaseUrl: "https://github.com/Hikawayo/BandoriDesk/releases/tag/v0.2.1",
    installerUrl: "https://github.com/Hikawayo/BandoriDesk/releases/download/v0.2.1/BandoriDesk_0.2.1_x64-setup.exe",
  };

  const invokeLog = [];
  const callbacks = new Map();
  const listeners = new Map();
  let nextCallbackId = 1000;

  function registerCallback(callback, once = false) {
    const id = nextCallbackId++;
    callbacks.set(id, (data) => {
      if (once) {
        callbacks.delete(id);
      }
      return typeof callback === "function" ? callback(data) : undefined;
    });
    return id;
  }

  function unregisterCallback(id) {
    callbacks.delete(id);
  }

  function runCallback(id, data) {
    const fn = callbacks.get(id);
    if (fn) {
      return fn(data);
    }
    return undefined;
  }

  function removeEventListenerById(event, id) {
    const list = listeners.get(event);
    if (list) {
      const idx = list.findIndex((entry) => entry.handlerId === id);
      if (idx !== -1) {
        list.splice(idx, 1);
      }
    }
    unregisterCallback(id);
  }

  function matchesTarget(target) {
    if (!target || target.kind === "Any") return true;
    if (target.kind === "AnyLabel" || target.kind === "Window" || target.kind === "Webview") {
      return !target.label || target.label === windowLabel;
    }
    return true;
  }

  function emitEvent(event, payload, target) {
    const list = listeners.get(event) || [];
    for (const entry of [...list]) {
      if (target && !matchesTarget(target)) continue;
      if (!matchesTarget(entry.target)) continue;
      runCallback(entry.handlerId, {
        event,
        id: entry.handlerId,
        payload,
      });
    }
  }

  function computeLogicalSize(s) {
    const scale = Math.max(0.5, Math.min(2.0, Number(s.scale) || 1.0));
    let baseW = 420;
    let baseH = 576;
    if (s.dualMode) {
      baseW = 720;
      baseH = 576;
    } else if (s.keyboardLayout === "108") {
      baseW = 540;
      baseH = 596;
    } else if (s.keyboardLayout === "98") {
      baseW = 480;
      baseH = 586;
    }
    return {
      width: Math.round(baseW * scale),
      height: Math.round(baseH * scale),
    };
  }

  function currentPhysicalSize() {
    const dpr = window.devicePixelRatio || 1;
    const cssW = window.innerWidth || computeLogicalSize(settingsState).width;
    const cssH = window.innerHeight || computeLogicalSize(settingsState).height;
    return {
      width: Math.round(cssW * dpr),
      height: Math.round(cssH * dpr),
    };
  }

  function upsertInstalled(entry) {
    const info = {
      id: entry.id,
      costumeId: entry.costumeId || "casual",
      version: entry.version || "2.0.0",
      localDir: `C:/BandoriDesk/assets/${entry.id}/${entry.costumeId || "casual"}`,
      neckPivot: entry.neckPivot || [0.513, 0.737],
      shoulderOverlayBand: entry.shoulderOverlayBand || [0.796, 0.961],
      hasVoiceDir: false,
    };
    const idx = installedState.findIndex(
      (item) => item.id === info.id && item.costumeId === info.costumeId,
    );
    if (idx >= 0) {
      installedState[idx] = info;
    } else {
      installedState.push(info);
    }
    return info;
  }

  async function handleDownloadPack(entry) {
    downloadAttempts += 1;
    if (downloadMode === "fail_all") {
      throw new Error("Mock network timeout");
    }
    if (downloadMode === "partial_fail") {
      await new Promise((r) => setTimeout(r, 8));
      if (downloadAttempts % 3 === 0) {
        throw new Error(`Mock download failed for ${entry.id}`);
      }
      return upsertInstalled(entry);
    }
    if (downloadMode === "pause_at_half") {
      const limit =
        pauseAfterDownloads !== null
          ? pauseAfterDownloads
          : Math.max(1, Math.floor(catalogState.length / 2));
      if (downloadAttempts <= limit) {
        await new Promise((r) => setTimeout(r, 4));
        return upsertInstalled(entry);
      }
      await new Promise((resolve) => {
        gateReleaseResolver = resolve;
      });
      gateReleaseResolver = null;
      return upsertInstalled(entry);
    }
    await new Promise((r) => setTimeout(r, 8));
    return upsertInstalled(entry);
  }

  async function invoke(cmd, args = {}) {
    invokeLog.push({ cmd, args: args ? JSON.parse(JSON.stringify(args)) : {} });

    switch (cmd) {
      case "plugin:event|listen": {
        if (!listeners.has(args.event)) {
          listeners.set(args.event, []);
        }
        listeners.get(args.event).push({
          handlerId: args.handler,
          target: args.target || { kind: "Any" },
        });
        return args.handler;
      }
      case "plugin:event|unlisten": {
        removeEventListenerById(args.event, args.eventId);
        return null;
      }
      case "plugin:event|emit": {
        emitEvent(args.event, args.payload);
        return null;
      }
      case "plugin:event|emit_to": {
        emitEvent(args.event, args.payload, args.target);
        return null;
      }
      case "plugin:window|outer_position":
      case "plugin:window|inner_position": {
        return cfg.outerPosition || { x: 120, y: 80 };
      }
      case "plugin:window|outer_size":
      case "plugin:window|inner_size": {
        return cfg.outerSize || currentPhysicalSize();
      }
      case "plugin:window|scale_factor": {
        return window.devicePixelRatio || 1;
      }
      case "plugin:window|is_minimized": {
        return false;
      }
      case "plugin:window|is_focused": {
        return true;
      }
      case "plugin:window|get_all_windows": {
        return ["main", "settings"];
      }
      case "plugin:window|start_dragging":
      case "plugin:window|set_size":
      case "plugin:window|set_position":
      case "plugin:window|unminimize":
      case "plugin:window|show":
      case "plugin:window|set_focus":
      case "plugin:window|set_always_on_top":
      case "plugin:window|set_ignore_cursor_events": {
        return null;
      }
      case "get_settings": {
        return { ...settingsState, activeCostumes: { ...settingsState.activeCostumes } };
      }
      case "save_settings": {
        const next = {
          ...settingsState,
          ...(args.settings || {}),
          activeCostumes: {
            ...settingsState.activeCostumes,
            ...((args.settings && args.settings.activeCostumes) || {}),
          },
        };
        settingsState = next;
        emitEvent("bandori:settings-updated", {
          ...settingsState,
          activeCostumes: { ...settingsState.activeCostumes },
        });
        return null;
      }
      case "save_window_position": {
        settingsState.windowX = args.x;
        settingsState.windowY = args.y;
        return null;
      }
      case "trigger_emotion": {
        emitEvent("bandori:trigger-emotion", args.emotion);
        return null;
      }
      case "trigger_action": {
        emitEvent("bandori:action", args.action);
        return null;
      }
      case "open_settings_window":
      case "open_external_url":
      case "download_and_install_update": {
        return null;
      }
      case "get_installed_characters": {
        return installedState.map((item) => ({ ...item }));
      }
      case "fetch_remote_catalog": {
        if (catalogError) {
          throw new Error(catalogError);
        }
        return {
          schemaVersion: 2,
          generatedAt: "2026-12-12T00:00:00Z",
          characters: catalogState.map((item) => ({ ...item })),
        };
      }
      case "download_character_pack": {
        return await handleDownloadPack(args.entry);
      }
      case "check_app_update": {
        return { ...updateInfoState };
      }
      default: {
        if (cmd.startsWith("plugin:")) {
          return null;
        }
        throw new Error(`Unmocked Tauri command: ${cmd}`);
      }
    }
  }

  window.__TAURI_INTERNALS__ = {
    metadata: {
      currentWindow: { label: windowLabel },
      currentWebview: { windowLabel, label: windowLabel },
    },
    callbacks,
    transformCallback: registerCallback,
    unregisterCallback,
    runCallback,
    convertFileSrc(filePath, protocol = "asset") {
      const encoded = encodeURIComponent(String(filePath));
      return `http://${protocol}.localhost/${encoded}`;
    },
    invoke,
  };

  window.__TAURI_EVENT_PLUGIN_INTERNALS__ = {
    unregisterListener(event, id) {
      removeEventListenerById(event, id);
    },
  };

  window.__BANDORI_MOCK__ = {
    emit(event, payload) {
      emitEvent(event, payload);
    },
    setSettings(patch) {
      settingsState = {
        ...settingsState,
        ...patch,
        activeCostumes: {
          ...settingsState.activeCostumes,
          ...(patch && patch.activeCostumes ? patch.activeCostumes : {}),
        },
      };
      emitEvent("bandori:settings-updated", {
        ...settingsState,
        activeCostumes: { ...settingsState.activeCostumes },
      });
      return settingsState;
    },
    setDownloadMode(mode, pauseAfter) {
      downloadMode = mode;
      downloadAttempts = 0;
      pauseAfterDownloads = typeof pauseAfter === "number" ? pauseAfter : null;
    },
    releaseDownloadGate() {
      if (typeof gateReleaseResolver === "function") {
        gateReleaseResolver();
      }
    },
    getState() {
      return {
        windowLabel,
        settings: settingsState,
        installedCount: installedState.length,
        catalogCount: catalogState.length,
        downloadMode,
        downloadAttempts,
      };
    },
    getCalls() {
      return invokeLog;
    },
  };
})();

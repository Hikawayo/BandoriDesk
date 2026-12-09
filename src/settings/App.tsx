import React, { useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { BANDS, CHARACTERS, CHARACTER_BY_ID } from "../shared/characters";
import { findPairEasterEgg, getTodayBirthdayCharacters } from "../shared/easterEggs";
import {
  DEFAULT_CATALOG_URL,
  DEFAULT_SETTINGS,
  type AppSettings,
  type AppUpdateInfo,
  type BandId,
  type CatalogCharacterEntry,
  type EmotionAction,
  type InstalledCharacterInfo,
  type KeyboardLayoutId,
  type KeyboardOrientation,
  type RemoteCatalog,
} from "../shared/types";

type TabId = "characters" | "companion" | "behavior" | "updates";

const EMOTION_BUTTONS: Array<{ id: EmotionAction; label: string }> = [
  { id: "happy", label: "开心" },
  { id: "love", label: "爱心" },
  { id: "angry", label: "生气" },
  { id: "boop", label: "戳鼻" },
  { id: "dizzy", label: "晃晕" },
  { id: "sleep", label: "瞌睡" },
];

export const App: React.FC = () => {
  const [tab, setTab] = useState<TabId>("characters");
  const [selectedBand, setSelectedBand] = useState<"all" | BandId>("all");
  const [pickTarget, setPickTarget] = useState<"primary" | "partner">("primary");
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [installedList, setInstalledList] = useState<InstalledCharacterInfo[]>([]);
  const [catalogList, setCatalogList] = useState<CatalogCharacterEntry[]>([]);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [installingUpdate, setInstallingUpdate] = useState(false);

  const installedByChar = useMemo(() => {
    const map: Record<string, InstalledCharacterInfo[]> = {};
    for (const item of installedList) {
      if (!map[item.id]) map[item.id] = [];
      map[item.id].push(item);
    }
    return map;
  }, [installedList]);

  const catalogByChar = useMemo(() => {
    const map: Record<string, CatalogCharacterEntry[]> = {};
    for (const item of catalogList) {
      if (!map[item.id]) map[item.id] = [];
      map[item.id].push(item);
    }
    return map;
  }, [catalogList]);

  const saveTimerRef = useRef<number | null>(null);
  const settingsRef = useRef<AppSettings>(DEFAULT_SETTINGS);
  settingsRef.current = settings;

  async function loadInitial() {
    try {
      const s = await invoke<AppSettings>("get_settings");
      setSettings({ ...DEFAULT_SETTINGS, ...s });
    } catch {
      // fallback
    }
    await refreshInstalled();
    await refreshCatalog(false);
  }

  async function refreshInstalled() {
    try {
      const list = await invoke<InstalledCharacterInfo[]>("get_installed_characters");
      setInstalledList(list);
    } catch {
      setInstalledList([]);
    }
  }

  async function refreshCatalog(showFeedback = true): Promise<CatalogCharacterEntry[]> {
    setCatalogLoading(true);
    try {
      const remote = await invoke<RemoteCatalog>("fetch_remote_catalog");
      setCatalogList(remote.characters);
      if (showFeedback) {
        setStatusMsg(`已同步远端清单（共 ${remote.characters.length} 套角色/衣装包）`);
      }
      return remote.characters;
    } catch (err) {
      if (showFeedback) {
        setStatusMsg(`清单获取失败：${String(err)}`);
      }
      return [];
    } finally {
      setCatalogLoading(false);
    }
  }

  useEffect(() => {
    void loadInitial();
    let unlisten: (() => void) | null = null;
    void listen<AppSettings>("bandori:settings-updated", (event) => {
      setSettings({ ...DEFAULT_SETTINGS, ...event.payload });
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      if (unlisten) unlisten();
    };
  }, []);

  async function updateSettings(patch: Partial<AppSettings>, debounceMs = 0) {
    const next = { ...settingsRef.current, ...patch };
    settingsRef.current = next;
    setSettings(next);

    const commit = async () => {
      try {
        await invoke("save_settings", { settings: settingsRef.current });
      } catch (err) {
        setStatusMsg(`保存设置失败：${String(err)}`);
      }
    };

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    if (debounceMs > 0) {
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        void commit();
      }, debounceMs);
    } else {
      await commit();
    }
  }

  async function ensureInstalledAndSelect(charId: string, costumeId = "casual", isBundled?: boolean) {
    const localPacks = installedByChar[charId] ?? [];
    const localMatch = localPacks.find((p) => p.costumeId === costumeId);
    let remotePacks = catalogByChar[charId] ?? [];
    let remoteMatch = remotePacks.find((p) => p.costumeId === costumeId) ?? remotePacks[0];
    const needsUpdate = Boolean(localMatch && remoteMatch && localMatch.version !== remoteMatch.version);

    const applyChoice = async () => {
      const nextCostumes = { ...settingsRef.current.activeCostumes, [charId]: costumeId };
      if (pickTarget === "partner") {
        await updateSettings({
          dualMode: true,
          partnerCharacterId: charId,
          activeCostumes: nextCostumes,
        });
        setStatusMsg("已切换双人同屏搭档");
      } else {
        await updateSettings({
          activeCharacterId: charId,
          activeCostumes: nextCostumes,
        });
        setStatusMsg("已切换主角色");
      }
    };

    if ((isBundled && costumeId === "casual" && !needsUpdate) || (localMatch && !needsUpdate)) {
      await applyChoice();
      return;
    }

    if (!remoteMatch) {
      setStatusMsg("正在同步远端清单，请稍候…");
      const synced = await refreshCatalog(false);
      remotePacks = synced.filter((item) => item.id === charId);
      remoteMatch = remotePacks.find((p) => p.costumeId === costumeId) ?? remotePacks[0];
      if (!remoteMatch) {
        setStatusMsg("未在远端清单中找到该角色资源包，请检查网络或镜像前缀");
        return;
      }
    }

    const dlKey = `${charId}:${remoteMatch.costumeId}`;
    setDownloadingKey(dlKey);
    setStatusMsg(`正在下载 ${remoteMatch.nameZh}（${remoteMatch.costumeId}）资源包…`);
    try {
      await invoke<InstalledCharacterInfo>("download_character_pack", { entry: remoteMatch });
      await refreshInstalled();
      await applyChoice();
      setStatusMsg(`${remoteMatch.nameZh} 已下载并启用`);
    } catch (err) {
      setStatusMsg(`下载失败：${String(err)}`);
    } finally {
      setDownloadingKey(null);
    }
  }

  async function handleCheckUpdate() {
    setCheckingUpdate(true);
    try {
      const info = await invoke<AppUpdateInfo>("check_app_update");
      setUpdateInfo(info);
      setStatusMsg(info.hasUpdate ? `发现新版本 v${info.latestVersion}` : "当前已是最新版本");
    } catch (err) {
      setStatusMsg(`检查更新失败：${String(err)}`);
    } finally {
      setCheckingUpdate(false);
    }
  }

  async function handleOneClickUpdate() {
    if (!updateInfo?.installerUrl) return;
    setInstallingUpdate(true);
    setStatusMsg("正在后台下载新版安装包并准备自动覆盖安装…");
    try {
      await invoke("download_and_install_update", { installerUrl: updateInfo.installerUrl });
    } catch (err) {
      setStatusMsg(`自动下载安装失败：${String(err)}`);
      setInstallingUpdate(false);
    }
  }

  const filteredChars = useMemo(() => {
    if (selectedBand === "all") return CHARACTERS;
    return CHARACTERS.filter((c) => c.bandId === selectedBand);
  }, [selectedBand]);

  const birthdayIds = useMemo(() => getTodayBirthdayCharacters(), []);
  const activePairEgg = useMemo(
    () =>
      settings.dualMode
        ? findPairEasterEgg(settings.activeCharacterId, settings.partnerCharacterId)
        : null,
    [settings.dualMode, settings.activeCharacterId, settings.partnerCharacterId],
  );

  const activeCostumesForCurrent = useMemo(() => {
    const id = pickTarget === "partner" ? settings.partnerCharacterId : settings.activeCharacterId;
    const remote = catalogByChar[id] ?? [];
    const seen = new Set<string>(["casual"]);
    const list: Array<{ id: string; label: string }> = [{ id: "casual", label: "日常便服" }];
    for (const r of remote) {
      if (!seen.has(r.costumeId)) {
        seen.add(r.costumeId);
        list.push({ id: r.costumeId, label: r.costumeName || r.costumeId });
      }
    }
    return { charId: id, list };
  }, [pickTarget, settings.activeCharacterId, settings.partnerCharacterId, catalogByChar]);

  return (
    <div className="shell">
      <header className="topbar">
        <div>
          <h1>BandoriDesk</h1>
          <p className="subtitle">极简邦邦桌面陪伴 · 40 人 · 听歌律动 · 双人同屏 · 语音气泡</p>
        </div>
        <nav className="tabs" role="tablist">
          <button
            className={tab === "characters" ? "tab active" : "tab"}
            onClick={() => setTab("characters")}
            type="button"
          >
            角色与衣装
          </button>
          <button
            className={tab === "companion" ? "tab active" : "tab"}
            onClick={() => setTab("companion")}
            type="button"
          >
            陪伴体验
          </button>
          <button
            className={tab === "behavior" ? "tab active" : "tab"}
            onClick={() => setTab("behavior")}
            type="button"
          >
            交互与外观
          </button>
          <button
            className={tab === "updates" ? "tab active" : "tab"}
            onClick={() => setTab("updates")}
            type="button"
          >
            更新与镜像
          </button>
        </nav>
      </header>

      {statusMsg && <div className="status-banner">{statusMsg}</div>}

      <main className="content">
        {tab === "characters" && (
          <section>
            <div className="filter-bar">
              <div className="band-pills">
                <button
                  className={pickTarget === "primary" ? "pill active" : "pill"}
                  onClick={() => setPickTarget("primary")}
                  type="button"
                >
                  设置主角色
                </button>
                <button
                  className={pickTarget === "partner" ? "pill active" : "pill"}
                  onClick={() => setPickTarget("partner")}
                  type="button"
                >
                  设置双人搭档
                </button>
              </div>
              <div className="band-pills">
                {activeCostumesForCurrent.list.map((cos) => {
                  const curCos = settings.activeCostumes?.[activeCostumesForCurrent.charId] ?? "casual";
                  return (
                    <button
                      key={cos.id}
                      className={curCos === cos.id ? "pill active" : "pill"}
                      onClick={() =>
                        void ensureInstalledAndSelect(
                          activeCostumesForCurrent.charId,
                          cos.id,
                          CHARACTER_BY_ID[activeCostumesForCurrent.charId]?.bundled,
                        )
                      }
                      type="button"
                    >
                      衣装：{cos.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="filter-bar">
              <div className="band-pills">
                <button
                  className={selectedBand === "all" ? "pill active" : "pill"}
                  onClick={() => setSelectedBand("all")}
                  type="button"
                >
                  全部 (40)
                </button>
                {BANDS.map((band) => (
                  <button
                    key={band.id}
                    className={selectedBand === band.id ? "pill active" : "pill"}
                    onClick={() => setSelectedBand(band.id)}
                    type="button"
                  >
                    <span className="dot" style={{ backgroundColor: band.color }} />
                    {band.shortName}
                  </button>
                ))}
              </div>
              <button
                className="btn-secondary"
                disabled={catalogLoading}
                onClick={() => void refreshCatalog(true)}
                type="button"
              >
                {catalogLoading ? "同步中…" : "刷新清单"}
              </button>
            </div>

            <div className="char-grid">
              {filteredChars.map((ch) => {
                const isPrimary = settings.activeCharacterId === ch.id;
                const isPartner = settings.dualMode && settings.partnerCharacterId === ch.id;
                const activeCos = settings.activeCostumes?.[ch.id] ?? "casual";
                const localList = installedByChar[ch.id] ?? [];
                const remoteList = catalogByChar[ch.id] ?? [];
                const local = localList.find((p) => p.costumeId === activeCos) ?? localList[0];
                const remote = remoteList.find((p) => p.costumeId === activeCos) ?? remoteList[0];
                const isDownloading = downloadingKey?.startsWith(`${ch.id}:`) ?? false;
                const hasUpdate = Boolean(local && remote && local.version !== remote.version);

                let badge = "可下载";
                let badgeClass = "badge muted";
                if (isDownloading) {
                  badge = "下载中…";
                  badgeClass = "badge accent";
                } else if (isPrimary) {
                  badge = "主角色";
                  badgeClass = "badge ok";
                } else if (isPartner) {
                  badge = "搭档中";
                  badgeClass = "badge accent";
                } else if (hasUpdate) {
                  badge = "可更新";
                  badgeClass = "badge warn";
                } else if (ch.bundled) {
                  badge = "内置";
                  badgeClass = "badge ok";
                } else if (local) {
                  badge = "已缓存";
                  badgeClass = "badge ok";
                }

                return (
                  <button
                    key={ch.id}
                    className={isPrimary || isPartner ? "char-card active" : "char-card"}
                    disabled={isDownloading}
                    onClick={() => void ensureInstalledAndSelect(ch.id, "casual", ch.bundled)}
                    style={{ "--char-color": ch.color } as React.CSSProperties}
                    type="button"
                  >
                    <div className="char-swatch" style={{ backgroundColor: ch.color }}>
                      {ch.nameZh.slice(-1)}
                    </div>
                    <div className="char-info">
                      <div className="char-name">{ch.nameZh}</div>
                      <div className="char-ja">{ch.nameJa}</div>
                    </div>
                    <span className={badgeClass}>{badge}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {tab === "companion" && (
          <section className="panel-stack">
            <div className="card">
              <h2>双人同屏与彩蛋</h2>
              <label className="setting-row">
                <span>开启双人同屏模式</span>
                <input
                  type="checkbox"
                  checked={settings.dualMode}
                  onChange={(e) => void updateSettings({ dualMode: e.target.checked })}
                />
              </label>
              <div className="action-row" style={{ marginTop: 10 }}>
                <button
                  className="btn-secondary"
                  onClick={() =>
                    void updateSettings({
                      dualMode: true,
                      activeCharacterId: "gbp-017",
                      partnerCharacterId: "gbp-022",
                    })
                  }
                  type="button"
                >
                  一键召唤：冰川日菜 + 冰川纱夜
                </button>
              </div>
              {activePairEgg && (
                <div className="update-box">
                  <strong>已触发组合彩蛋：{activePairEgg.title}</strong>
                  <span>{activePairEgg.zh}</span>
                </div>
              )}
              {birthdayIds.length > 0 && (
                <div className="update-box">
                  <strong>今日寿星彩蛋：</strong>
                  <span>
                    {birthdayIds.map((id) => CHARACTER_BY_ID[id]?.nameZh).join("、")} 生日快乐！
                  </span>
                </div>
              )}
            </div>

            <div className="card">
              <h2>听歌律动与语音字幕</h2>
              <label className="setting-row">
                <span>听歌律动（WASAPI 系统音频节拍同步）</span>
                <input
                  type="checkbox"
                  checked={settings.musicSync}
                  onChange={(e) => void updateSettings({ musicSync: e.target.checked })}
                />
              </label>
              <label className="setting-row">
                <span>显示角色中日双语字幕气泡</span>
                <input
                  type="checkbox"
                  checked={settings.showSubtitles}
                  onChange={(e) => void updateSettings({ showSubtitles: e.target.checked })}
                />
              </label>
              <label className="setting-row">
                <span>启用角色语音播放（需对应语音包）</span>
                <input
                  type="checkbox"
                  checked={settings.voiceEnabled}
                  onChange={(e) => void updateSettings({ voiceEnabled: e.target.checked })}
                />
              </label>
              <label className="setting-row">
                <span>语音音量（{Math.round(settings.voiceVolume * 100)}%）</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.voiceVolume}
                  onChange={(e) => void updateSettings({ voiceVolume: Number(e.target.value) })}
                />
              </label>
              <div className="action-row" style={{ marginTop: 8 }}>
                <button
                  className="btn-secondary"
                  onClick={() => void invoke("trigger_action", { action: "greet" })}
                  type="button"
                >
                  测试问候气泡
                </button>
              </div>
            </div>

            <div className="card">
              <h2>久坐提醒与番茄钟专注</h2>
              <label className="setting-row">
                <span>连续工作久坐 / 喝水提醒</span>
                <select
                  value={settings.sedentaryReminderMin}
                  onChange={(e) =>
                    void updateSettings({ sedentaryReminderMin: Number(e.target.value) })
                  }
                >
                  <option value={30}>每 30 分钟</option>
                  <option value={45}>每 45 分钟（默认）</option>
                  <option value={60}>每 60 分钟</option>
                  <option value={0}>关闭提醒</option>
                </select>
              </label>
              <label className="setting-row">
                <span>番茄钟单轮专注时长</span>
                <select
                  value={settings.pomodoroMinutes}
                  onChange={(e) => void updateSettings({ pomodoroMinutes: Number(e.target.value) })}
                >
                  <option value={15}>15 分钟</option>
                  <option value={25}>25 分钟（默认）</option>
                  <option value={45}>45 分钟</option>
                </select>
              </label>
              <div className="action-row" style={{ marginTop: 8 }}>
                <button
                  className="btn-primary"
                  onClick={() => void invoke("trigger_action", { action: "toggle_pomodoro" })}
                  type="button"
                >
                  开始 / 停止番茄钟
                </button>
              </div>
            </div>
          </section>
        )}

        {tab === "behavior" && (
          <section className="panel-stack">
            <div className="card">
              <h2>表情快捷测试</h2>
              <div className="emotion-row">
                {EMOTION_BUTTONS.map((btn) => (
                  <button
                    key={btn.id}
                    className="btn-secondary"
                    onClick={() => void invoke("trigger_emotion", { emotion: btn.id })}
                    type="button"
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="card">
              <h2>外观与窗口</h2>
              <label className="setting-row">
                <span>缩放比例（{Math.round(settings.scale * 100)}%）</span>
                <input
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.05}
                  value={settings.scale}
                  onChange={(e) => void updateSettings({ scale: Number(e.target.value) })}
                />
              </label>

              <label className="setting-row">
                <span>窗口始终置顶</span>
                <input
                  type="checkbox"
                  checked={settings.alwaysOnTop}
                  onChange={(e) => void updateSettings({ alwaysOnTop: e.target.checked })}
                />
              </label>

              <label className="setting-row">
                <span>鼠标穿透模式（可从系统托盘解除）</span>
                <input
                  type="checkbox"
                  checked={settings.clickThrough}
                  onChange={(e) => void updateSettings({ clickThrough: e.target.checked })}
                />
              </label>

              <label className="setting-row">
                <span>显示机械键盘</span>
                <input
                  type="checkbox"
                  checked={settings.showKeyboard}
                  onChange={(e) => void updateSettings({ showKeyboard: e.target.checked })}
                />
              </label>

              <label className="setting-row">
                <span>键盘布局</span>
                <select
                  value={settings.keyboardLayout}
                  onChange={(e) =>
                    void updateSettings({ keyboardLayout: e.target.value as KeyboardLayoutId })
                  }
                >
                  <option value="65">65% 紧凑配列（默认）</option>
                  <option value="98">98 配列（含数字区）</option>
                  <option value="108">108 全尺寸配列</option>
                </select>
              </label>

              <label className="setting-row">
                <span>键盘朝向</span>
                <select
                  value={settings.keyboardOrientation}
                  onChange={(e) =>
                    void updateSettings({
                      keyboardOrientation: e.target.value as KeyboardOrientation,
                    })
                  }
                >
                  <option value="cat">面向角色（原版视角）</option>
                  <option value="viewer">面向屏幕（正向字符）</option>
                </select>
              </label>

              <label className="setting-row">
                <span>显示桌面鼠标</span>
                <input
                  type="checkbox"
                  checked={settings.showMouse}
                  onChange={(e) => void updateSettings({ showMouse: e.target.checked })}
                />
              </label>

              <label className="setting-row">
                <span>显示按键悬浮气泡</span>
                <input
                  type="checkbox"
                  checked={settings.showKeyBubbles}
                  onChange={(e) => void updateSettings({ showKeyBubbles: e.target.checked })}
                />
              </label>

              <label className="setting-row">
                <span>Live2D 眼神跟随鼠标</span>
                <input
                  type="checkbox"
                  checked={settings.eyeTracking}
                  onChange={(e) => void updateSettings({ eyeTracking: e.target.checked })}
                />
              </label>

              <label className="setting-row">
                <span>无操作进入瞌睡时长</span>
                <select
                  value={settings.sleepTimeoutSec}
                  onChange={(e) => void updateSettings({ sleepTimeoutSec: Number(e.target.value) })}
                >
                  <option value={60}>1 分钟</option>
                  <option value={180}>3 分钟</option>
                  <option value={300}>5 分钟（默认）</option>
                  <option value={600}>10 分钟</option>
                  <option value={1800}>30 分钟</option>
                  <option value={0}>关闭自动瞌睡</option>
                </select>
              </label>

              <label className="setting-row">
                <span>开机自动启动</span>
                <input
                  type="checkbox"
                  checked={settings.autoStart}
                  onChange={(e) => void updateSettings({ autoStart: e.target.checked })}
                />
              </label>
            </div>
          </section>
        )}

        {tab === "updates" && (
          <section className="panel-stack">
            <div className="card">
              <h2>程序本体一键更新</h2>
              <p className="hint">
                检测到新版本后可直接在应用内一键下载并启动覆盖安装，无需手动打开浏览器前往 Releases 页面。
              </p>
              <div className="action-row">
                <button
                  className="btn-primary"
                  disabled={checkingUpdate}
                  onClick={() => void handleCheckUpdate()}
                  type="button"
                >
                  {checkingUpdate ? "检查中…" : "检查程序更新"}
                </button>
                {updateInfo?.hasUpdate && updateInfo.installerUrl && (
                  <button
                    className="btn-primary"
                    disabled={installingUpdate}
                    onClick={() => void handleOneClickUpdate()}
                    type="button"
                  >
                    {installingUpdate ? "正在下载安装…" : `一键更新至 v${updateInfo.latestVersion}`}
                  </button>
                )}
              </div>
              {updateInfo && (
                <div className="update-box">
                  <div>
                    当前版本：<strong>v{updateInfo.currentVersion}</strong> · 最新版本：
                    <strong>v{updateInfo.latestVersion}</strong>
                  </div>
                  {updateInfo.hasUpdate && (
                    <button
                      className="btn-secondary"
                      onClick={() =>
                        void invoke("open_external_url", { url: updateInfo.releaseUrl }).catch(
                          (err) => setStatusMsg(`打开链接失败：${String(err)}`),
                        )
                      }
                      type="button"
                    >
                      查看本次 Release 更新说明
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="card">
              <h2>角色与衣装资源热更新源</h2>
              <p className="hint">
                40 名角色的基础便服、新衣装与后续新乐队均通过远端清单按需热更新，免重装程序。
              </p>
              <label className="field-block">
                <span>清单地址（catalog.json）</span>
                <input
                  type="text"
                  value={settings.catalogUrl}
                  onChange={(e) => void updateSettings({ catalogUrl: e.target.value }, 400)}
                  placeholder={DEFAULT_CATALOG_URL}
                />
              </label>
              <label className="field-block">
                <span>加速镜像前缀（留空为直连 GitHub）</span>
                <input
                  type="text"
                  value={settings.mirrorPrefix}
                  onChange={(e) => void updateSettings({ mirrorPrefix: e.target.value }, 400)}
                  placeholder="例如：https://gh-proxy.com/"
                />
              </label>
            </div>
          </section>
        )}
      </main>
    </div>
  );
};

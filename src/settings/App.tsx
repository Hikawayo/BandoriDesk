import React, { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { BANDS, CHARACTERS } from "../shared/characters";
import {
  DEFAULT_CATALOG_URL,
  DEFAULT_SETTINGS,
  type AppSettings,
  type AppUpdateInfo,
  type BandId,
  type CatalogCharacterEntry,
  type EmotionAction,
  type InstalledCharacterInfo,
  type RemoteCatalog,
} from "../shared/types";

type TabId = "characters" | "behavior" | "updates";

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
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [installed, setInstalled] = useState<Record<string, InstalledCharacterInfo>>({});
  const [catalog, setCatalog] = useState<Record<string, CatalogCharacterEntry>>({});
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  async function loadInitial() {
    try {
      const s = await invoke<AppSettings>("get_settings");
      setSettings({ ...DEFAULT_SETTINGS, ...s });
    } catch {
      // fallback to defaults
    }
    await refreshInstalled();
    await refreshCatalog(false);
  }

  async function refreshInstalled() {
    try {
      const list = await invoke<InstalledCharacterInfo[]>("get_installed_characters");
      setInstalled(Object.fromEntries(list.map((i) => [i.id, i])));
    } catch {
      setInstalled({});
    }
  }

  async function refreshCatalog(showFeedback = true) {
    setCatalogLoading(true);
    try {
      const remote = await invoke<RemoteCatalog>("fetch_remote_catalog");
      setCatalog(Object.fromEntries(remote.characters.map((c) => [c.id, c])));
      if (showFeedback) {
        setStatusMsg(`已同步远端角色清单（共 ${remote.characters.length} 名角色）`);
      }
    } catch (err) {
      if (showFeedback) {
        setStatusMsg(`清单获取失败：${String(err)}`);
      }
    } finally {
      setCatalogLoading(false);
    }
  }

  useEffect(() => {
    void loadInitial();
  }, []);

  async function updateSettings(patch: Partial<AppSettings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    try {
      await invoke("save_settings", { settings: next });
    } catch (err) {
      setStatusMsg(`保存设置失败：${String(err)}`);
    }
  }

  async function handleSelectCharacter(charId: string, isBundled?: boolean) {
    const local = installed[charId];
    const remote = catalog[charId];
    const needsUpdate = Boolean(local && remote && local.version !== remote.version);

    if (isBundled && !needsUpdate) {
      await updateSettings({ activeCharacterId: charId });
      setStatusMsg("已切换角色");
      return;
    }

    if (local && !needsUpdate) {
      await updateSettings({ activeCharacterId: charId });
      setStatusMsg("已切换角色");
      return;
    }

    if (!remote) {
      setStatusMsg("正在同步远端角色清单，请稍候重试…");
      await refreshCatalog(true);
      return;
    }

    setDownloadingId(charId);
    setStatusMsg(`正在下载 ${remote.nameZh} 资源包…`);
    try {
      await invoke<InstalledCharacterInfo>("download_character_pack", { entry: remote });
      await refreshInstalled();
      await updateSettings({ activeCharacterId: charId });
      setStatusMsg(`${remote.nameZh} 已下载并启用`);
    } catch (err) {
      setStatusMsg(`下载失败：${String(err)}`);
    } finally {
      setDownloadingId(null);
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

  const filteredChars = useMemo(() => {
    if (selectedBand === "all") return CHARACTERS;
    return CHARACTERS.filter((c) => c.bandId === selectedBand);
  }, [selectedBand]);

  return (
    <div className="shell">
      <header className="topbar">
        <div>
          <h1>BandoriDesk</h1>
          <p className="subtitle">极简邦邦桌面陪伴 · 40 人基础便服与核心交互</p>
        </div>
        <nav className="tabs" role="tablist">
          <button
            className={tab === "characters" ? "tab active" : "tab"}
            onClick={() => setTab("characters")}
            type="button"
          >
            角色库 (40)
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
                const isActive = settings.activeCharacterId === ch.id;
                const local = installed[ch.id];
                const remote = catalog[ch.id];
                const isDownloading = downloadingId === ch.id;
                const hasUpdate = Boolean(local && remote && local.version !== remote.version);

                let badge = "可下载";
                let badgeClass = "badge muted";
                if (isDownloading) {
                  badge = "下载中…";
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
                    className={isActive ? "char-card active" : "char-card"}
                    disabled={isDownloading}
                    onClick={() => void handleSelectCharacter(ch.id, ch.bundled)}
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
                    <span className={badgeClass}>{isActive ? "使用中" : badge}</span>
                  </button>
                );
              })}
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
                <span>显示迷你桌面键盘</span>
                <input
                  type="checkbox"
                  checked={settings.showKeyboard}
                  onChange={(e) => void updateSettings({ showKeyboard: e.target.checked })}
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
              <h2>程序本体更新</h2>
              <p className="hint">
                支持从 GitHub Releases 自动检查新版本；配置签名密钥后即可启用应用内一键静默更新重启。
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
              </div>
              {updateInfo && (
                <div className="update-box">
                  <div>
                    当前版本：<strong>v{updateInfo.currentVersion}</strong> · 最新版本：
                    <strong>v{updateInfo.latestVersion}</strong>
                  </div>
                  {updateInfo.hasUpdate && (
                    <a href={updateInfo.releaseUrl} target="_blank" rel="noreferrer">
                      前往 Release 查看或下载最新版
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="card">
              <h2>角色资源包热更新源</h2>
              <p className="hint">
                40 名角色的基础便服与后续新角色/衣装均通过远端清单按需热更新，无需重装程序。
              </p>
              <label className="field-block">
                <span>清单地址（catalog.json）</span>
                <input
                  type="text"
                  value={settings.catalogUrl}
                  onChange={(e) => void updateSettings({ catalogUrl: e.target.value })}
                  placeholder={DEFAULT_CATALOG_URL}
                />
              </label>
              <label className="field-block">
                <span>加速镜像前缀（留空为直连 GitHub）</span>
                <input
                  type="text"
                  value={settings.mirrorPrefix}
                  onChange={(e) => void updateSettings({ mirrorPrefix: e.target.value })}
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

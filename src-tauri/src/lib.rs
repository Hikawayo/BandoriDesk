use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::fs;
use std::io::Cursor;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::menu::{IsMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{
    AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, Position, Size, WebviewUrl,
    WebviewWindowBuilder,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};

const DEFAULT_CATALOG_URL: &str =
    "https://hikawayo.site/bandoridesk/assets/catalog.json";
const GITHUB_CATALOG_URL: &str =
    "https://github.com/Hikawayo/BandoriDesk/releases/download/assets-v1/catalog.json";
const TENCENT_ASSET_BASE: &str = "https://hikawayo.site/bandoridesk/assets";
const GITHUB_ASSET_BASE: &str =
    "https://github.com/Hikawayo/BandoriDesk/releases/download/assets-v1";
const FALLBACK_MIRRORS: &[&str] = &[
    "https://gh-proxy.com/",
    "https://ghproxy.net/",
    "https://ghfast.top/",
];
const RELEASES_API_URL: &str =
    "https://api.github.com/repos/Hikawayo/BandoriDesk/releases/latest";

static SETTINGS_CREATING: AtomicBool = AtomicBool::new(false);
static MUSIC_SYNC_ENABLED: AtomicBool = AtomicBool::new(true);

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct AppSettings {
    pub active_character_id: String,
    pub dual_mode: bool,
    pub partner_character_id: String,
    pub active_costumes: HashMap<String, String>,
    pub scale: f64,
    pub always_on_top: bool,
    pub click_through: bool,
    pub auto_start: bool,
    pub show_keyboard: bool,
    pub keyboard_layout: String,
    pub keyboard_orientation: String,
    pub show_mouse: bool,
    pub show_key_bubbles: bool,
    pub eye_tracking: bool,
    pub sleep_timeout_sec: u64,
    pub music_sync: bool,
    pub voice_enabled: bool,
    pub voice_volume: f64,
    pub show_subtitles: bool,
    pub sedentary_reminder_min: u64,
    pub pomodoro_minutes: u64,
    pub catalog_url: String,
    pub mirror_prefix: String,
    pub window_x: Option<i32>,
    pub window_y: Option<i32>,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            active_character_id: "gbp-017".to_string(),
            dual_mode: false,
            partner_character_id: "gbp-022".to_string(),
            active_costumes: HashMap::new(),
            scale: 1.0,
            always_on_top: true,
            click_through: false,
            auto_start: false,
            show_keyboard: true,
            keyboard_layout: "65".to_string(),
            keyboard_orientation: "cat".to_string(),
            show_mouse: true,
            show_key_bubbles: true,
            eye_tracking: true,
            sleep_timeout_sec: 300,
            music_sync: true,
            voice_enabled: true,
            voice_volume: 0.7,
            show_subtitles: true,
            sedentary_reminder_min: 45,
            pomodoro_minutes: 25,
            catalog_url: DEFAULT_CATALOG_URL.to_string(),
            mirror_prefix: String::new(),
            window_x: None,
            window_y: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CatalogCharacterEntry {
    pub id: String,
    pub bestdori_id: String,
    pub slug: String,
    pub band_id: String,
    pub name_zh: String,
    pub name_ja: String,
    pub color: String,
    pub costume_id: String,
    #[serde(default)]
    pub costume_name: Option<String>,
    pub version: String,
    pub sha256: String,
    pub size_bytes: u64,
    pub download_url: String,
    pub neck_pivot: [f64; 2],
    pub shoulder_overlay_band: [f64; 2],
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RemoteCatalog {
    pub schema_version: u32,
    pub generated_at: String,
    pub characters: Vec<CatalogCharacterEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstalledCharacterInfo {
    pub id: String,
    pub costume_id: String,
    pub version: String,
    pub local_dir: String,
    #[serde(default)]
    pub neck_pivot: Option<[f64; 2]>,
    #[serde(default)]
    pub shoulder_overlay_band: Option<[f64; 2]>,
    #[serde(default)]
    pub has_voice_dir: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct LocalManifest {
    id: String,
    costume_id: String,
    version: String,
    #[serde(default)]
    neck_pivot: Option<[f64; 2]>,
    #[serde(default)]
    shoulder_overlay_band: Option<[f64; 2]>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppUpdateInfo {
    pub current_version: String,
    pub latest_version: String,
    pub has_update: bool,
    pub release_notes: String,
    pub release_url: String,
    pub installer_url: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct GlobalInputEvent {
    kind: &'static str,
    side: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    key_id: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    button: Option<&'static str>,
}

#[derive(Debug, Clone, Serialize)]
struct CursorMoveEvent {
    x: f64,
    y: f64,
}

#[derive(Debug, Clone, Serialize)]
struct BeatEvent {
    level: f32,
    beat: bool,
}

struct SettingsState(Mutex<AppSettings>);

struct ResetFlag(&'static AtomicBool);
impl Drop for ResetFlag {
    fn drop(&mut self) {
        self.0.store(false, Ordering::Release);
    }
}

fn settings_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("settings.json"))
}

fn assets_root(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("assets");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir)
}

fn load_settings_from_disk(app: &AppHandle) -> AppSettings {
    if let Ok(path) = settings_path(app) {
        if let Ok(raw) = fs::read_to_string(path) {
            if let Ok(mut parsed) = serde_json::from_str::<AppSettings>(&raw) {
                if parsed.catalog_url.trim().is_empty()
                    || parsed.catalog_url.trim() == GITHUB_CATALOG_URL
                {
                    parsed.catalog_url = DEFAULT_CATALOG_URL.to_string();
                }
                return parsed;
            }
        }
    }
    AppSettings::default()
}

fn write_settings_to_disk(app: &AppHandle, settings: &AppSettings) -> Result<(), String> {
    let path = settings_path(app)?;
    let raw = serde_json::to_string_pretty(settings).map_err(|e| e.to_string())?;
    fs::write(path, raw).map_err(|e| e.to_string())
}

fn compute_window_logical_size(s: &AppSettings) -> (f64, f64) {
    let scale = s.scale.clamp(0.5, 2.0);
    let (base_w, base_h) = if s.dual_mode {
        (720.0, 576.0)
    } else {
        match s.keyboard_layout.as_str() {
            "108" => (540.0, 596.0),
            "98" => (480.0, 586.0),
            _ => (420.0, 576.0),
        }
    };
    ((base_w * scale).round(), (base_h * scale).round())
}

fn apply_window_settings(app: &AppHandle, prev: Option<&AppSettings>, next: &AppSettings) {
    MUSIC_SYNC_ENABLED.store(next.music_sync, Ordering::Relaxed);

    if let Some(win) = app.get_webview_window("main") {
        let should_apply_top = prev.map_or(true, |p| p.always_on_top != next.always_on_top);
        if should_apply_top {
            let _ = win.set_always_on_top(next.always_on_top);
        }

        let should_apply_click = prev.map_or(true, |p| p.click_through != next.click_through);
        if should_apply_click {
            let _ = win.set_ignore_cursor_events(next.click_through);
        }

        let next_size = compute_window_logical_size(next);
        let prev_size = prev.map(compute_window_logical_size);
        if prev_size != Some(next_size) {
            let _ = win.set_size(Size::Logical(LogicalSize::new(next_size.0, next_size.1)));
        }

        if prev.is_none() {
            if let (Some(x), Some(y)) = (next.window_x, next.window_y) {
                if (-4000..=12000).contains(&x) && (-2000..=8000).contains(&y) {
                    let _ = win.set_position(Position::Physical(PhysicalPosition::new(x, y)));
                }
            }
        }
    }

    let should_apply_autostart = prev.map_or(true, |p| p.auto_start != next.auto_start);
    if should_apply_autostart {
        let autostart = app.autolaunch();
        if next.auto_start {
            let _ = autostart.enable();
        } else {
            let _ = autostart.disable();
        }
    }
}

fn apply_mirror(url: &str, mirror_prefix: &str) -> String {
    let prefix = mirror_prefix.trim();
    if prefix.is_empty() {
        return url.to_string();
    }
    let is_github = url.starts_with("https://github.com/")
        || url.starts_with("https://objects.githubusercontent.com/")
        || url.starts_with("https://raw.githubusercontent.com/");
    if !is_github {
        return url.to_string();
    }
    if prefix.ends_with('/') {
        format!("{prefix}{url}")
    } else {
        format!("{prefix}/{url}")
    }
}

fn parse_semver(raw: &str) -> Option<(u64, u64, u64)> {
    let clean = raw.trim().trim_start_matches('v').split('-').next()?;
    let mut parts = clean.split('.');
    let major = parts.next()?.parse().ok()?;
    let minor = parts.next().unwrap_or("0").parse().ok()?;
    let patch = parts.next().unwrap_or("0").parse().ok()?;
    Some((major, minor, patch))
}

fn is_newer_version(latest: &str, current: &str) -> bool {
    match (parse_semver(latest), parse_semver(current)) {
        (Some(l), Some(c)) => l > c,
        _ => latest != current,
    }
}

#[tauri::command]
fn get_settings(state: tauri::State<SettingsState>) -> AppSettings {
    state.0.lock().unwrap().clone()
}

#[tauri::command]
fn save_settings(
    app: AppHandle,
    state: tauri::State<SettingsState>,
    settings: AppSettings,
) -> Result<(), String> {
    let prev = {
        let mut guard = state.0.lock().unwrap();
        let old = guard.clone();
        // Preserve stored window position if frontend didn't include it
        let mut merged = settings;
        if merged.window_x.is_none() {
            merged.window_x = old.window_x;
        }
        if merged.window_y.is_none() {
            merged.window_y = old.window_y;
        }
        *guard = merged.clone();
        (old, merged)
    };
    write_settings_to_disk(&app, &prev.1)?;
    apply_window_settings(&app, Some(&prev.0), &prev.1);
    let _ = app.emit("bandori:settings-updated", &prev.1);
    Ok(())
}

#[tauri::command]
fn save_window_position(
    app: AppHandle,
    state: tauri::State<SettingsState>,
    x: i32,
    y: i32,
) -> Result<(), String> {
    let next = {
        let mut guard = state.0.lock().unwrap();
        if guard.window_x == Some(x) && guard.window_y == Some(y) {
            return Ok(());
        }
        guard.window_x = Some(x);
        guard.window_y = Some(y);
        guard.clone()
    };
    write_settings_to_disk(&app, &next)
}

#[tauri::command]
fn trigger_emotion(app: AppHandle, emotion: String) -> Result<(), String> {
    if let Some(win) = app.get_webview_window("main") {
        win.emit("bandori:trigger-emotion", emotion)
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn trigger_action(app: AppHandle, action: String) -> Result<(), String> {
    if let Some(win) = app.get_webview_window("main") {
        win.emit("bandori:action", action)
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// IMPORTANT: Must be `async fn` so Tauri executes it off the Windows UI main thread.
/// Calling `WebviewWindowBuilder::build()` inside a synchronous command or tray event
/// handler deadlocks Windows WebView2 initialization and produces a permanent white screen.
#[tauri::command]
async fn open_settings_window(app: AppHandle) -> Result<(), String> {
    if let Some(win) = app.get_webview_window("settings") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
        return Ok(());
    }

    if SETTINGS_CREATING
        .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
        .is_err()
    {
        return Ok(());
    }
    let _reset = ResetFlag(&SETTINGS_CREATING);

    if let Some(win) = app.get_webview_window("settings") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
        return Ok(());
    }

    WebviewWindowBuilder::new(&app, "settings", WebviewUrl::App("settings.html".into()))
        .title("BandoriDesk 设置与角色库")
        .inner_size(900.0, 660.0)
        .min_inner_size(680.0, 480.0)
        .center()
        .resizable(true)
        .additional_browser_args("--autoplay-policy=no-user-gesture-required")
        .build()
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    let trimmed = url.trim();
    if !trimmed.starts_with("https://") && !trimmed.starts_with("http://") {
        return Err("仅支持打开 http/https 链接".to_string());
    }
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("cmd")
            .args(["/C", "start", "", trimmed])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(trimmed)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        std::process::Command::new("xdg-open")
            .arg(trimmed)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn get_installed_characters(app: AppHandle) -> Result<Vec<InstalledCharacterInfo>, String> {
    let root = assets_root(&app)?;
    let mut list = Vec::new();
    let entries = fs::read_dir(&root).map_err(|e| e.to_string())?;
    for char_entry in entries.flatten() {
        let char_path = char_entry.path();
        if !char_path.is_dir() {
            continue;
        }
        if let Ok(costumes) = fs::read_dir(&char_path) {
            for cos_entry in costumes.flatten() {
                let costume_dir = cos_entry.path();
                if !costume_dir.is_dir() {
                    continue;
                }
                let manifest_path = costume_dir.join("manifest.json");
                if let Ok(raw) = fs::read_to_string(&manifest_path) {
                    if let Ok(m) = serde_json::from_str::<LocalManifest>(&raw) {
                        let has_voice_dir = costume_dir.join("voice").is_dir();
                        list.push(InstalledCharacterInfo {
                            id: m.id,
                            costume_id: m.costume_id,
                            version: m.version,
                            local_dir: costume_dir.to_string_lossy().to_string(),
                            neck_pivot: m.neck_pivot,
                            shoulder_overlay_band: m.shoulder_overlay_band,
                            has_voice_dir,
                        });
                    }
                }
            }
        }
    }
    Ok(list)
}

fn describe_error_chain(err: &dyn std::error::Error) -> String {
    let mut parts = vec![err.to_string()];
    let mut cur = err.source();
    while let Some(src) = cur {
        let s = src.to_string();
        if !parts.last().map_or(false, |prev| prev.contains(&s)) {
            parts.push(s);
        }
        cur = src.source();
    }
    parts.join(" -> ")
}

fn build_http_clients(timeout_secs: u64) -> Result<(reqwest::Client, reqwest::Client), String> {
    let direct = reqwest::Client::builder()
        .user_agent("BandoriDesk/2.0")
        .no_proxy()
        .timeout(Duration::from_secs(timeout_secs))
        .build()
        .map_err(|e| e.to_string())?;
    let system = reqwest::Client::builder()
        .user_agent("BandoriDesk/2.0")
        .timeout(Duration::from_secs(timeout_secs))
        .build()
        .map_err(|e| e.to_string())?;
    Ok((direct, system))
}

#[tauri::command]
async fn fetch_remote_catalog(
    state: tauri::State<'_, SettingsState>,
) -> Result<RemoteCatalog, String> {
    let (catalog_url, mirror_prefix) = {
        let s = state.0.lock().unwrap();
        (s.catalog_url.trim().to_string(), s.mirror_prefix.trim().to_string())
    };

    let (direct_client, system_client) = build_http_clients(15)?;

    // (url, prefer_direct_first)
    let mut candidates: Vec<(String, bool)> = Vec::new();
    let push_unique = |list: &mut Vec<(String, bool)>, url: String, prefer_direct: bool| {
        if !url.is_empty() && !list.iter().any(|(u, _)| u == &url) {
            list.push((url, prefer_direct));
        }
    };

    if !catalog_url.is_empty() {
        let resolved = apply_mirror(&catalog_url, &mirror_prefix);
        let is_cn = resolved.contains("hikawayo.site");
        push_unique(&mut candidates, resolved, is_cn);
    }
    push_unique(&mut candidates, DEFAULT_CATALOG_URL.to_string(), true);
    if !mirror_prefix.is_empty() {
        push_unique(
            &mut candidates,
            apply_mirror(GITHUB_CATALOG_URL, &mirror_prefix),
            true,
        );
    }
    push_unique(&mut candidates, GITHUB_CATALOG_URL.to_string(), false);
    for mirror in FALLBACK_MIRRORS {
        push_unique(&mut candidates, apply_mirror(GITHUB_CATALOG_URL, mirror), true);
    }

    let mut errors: Vec<String> = Vec::new();
    for (url, prefer_direct) in candidates {
        let clients: [(&str, &reqwest::Client); 2] = if prefer_direct {
            [("直连", &direct_client), ("系统代理", &system_client)]
        } else {
            [("系统代理", &system_client), ("直连", &direct_client)]
        };

        for (mode, client) in clients {
            match client.get(&url).send().await {
                Ok(resp) if resp.status().is_success() => match resp.json::<RemoteCatalog>().await {
                    Ok(cat) if !cat.characters.is_empty() => return Ok(cat),
                    Ok(_) => errors.push(format!("[{}] {} 返回空清单", mode, url)),
                    Err(e) => errors.push(format!(
                        "[{}] {} JSON 解析失败: {}",
                        mode,
                        url,
                        describe_error_chain(&e)
                    )),
                },
                Ok(resp) => errors.push(format!("[{}] {} HTTP {}", mode, url, resp.status())),
                Err(e) => errors.push(format!(
                    "[{}] {} -> {}",
                    mode,
                    url,
                    describe_error_chain(&e)
                )),
            }
        }
    }

    let primary_err = errors
        .first()
        .cloned()
        .unwrap_or_else(|| "未知网络错误".to_string());
    Err(format!("清单源均不可达（主源错误：{}）", primary_err))
}

#[tauri::command]
async fn download_character_pack(
    app: AppHandle,
    state: tauri::State<'_, SettingsState>,
    entry: CatalogCharacterEntry,
) -> Result<InstalledCharacterInfo, String> {
    let mirror_prefix = { state.0.lock().unwrap().mirror_prefix.trim().to_string() };
    let zip_name = entry
        .download_url
        .rsplit('/')
        .next()
        .filter(|s| s.ends_with(".zip"))
        .map(|s| s.to_string())
        .unwrap_or_else(|| format!("{}.zip", entry.id));

    let (direct_client, system_client) = build_http_clients(45)?;

    let mut candidates: Vec<(String, bool)> = Vec::new();
    let push_unique = |list: &mut Vec<(String, bool)>, url: String, prefer_direct: bool| {
        if !url.is_empty() && !list.iter().any(|(u, _)| u == &url) {
            list.push((url, prefer_direct));
        }
    };

    let primary_url = apply_mirror(&entry.download_url, &mirror_prefix);
    let primary_is_cn = primary_url.contains("hikawayo.site");
    push_unique(&mut candidates, primary_url, primary_is_cn);
    push_unique(
        &mut candidates,
        format!("{}/{}", TENCENT_ASSET_BASE, zip_name),
        true,
    );
    let gh_zip = format!("{}/{}", GITHUB_ASSET_BASE, zip_name);
    if !mirror_prefix.is_empty() {
        push_unique(&mut candidates, apply_mirror(&gh_zip, &mirror_prefix), true);
    }
    push_unique(&mut candidates, gh_zip.clone(), false);
    for mirror in FALLBACK_MIRRORS {
        push_unique(&mut candidates, apply_mirror(&gh_zip, mirror), true);
    }

    let mut downloaded_bytes: Option<Vec<u8>> = None;
    let mut errors: Vec<String> = Vec::new();
    'outer: for (url, prefer_direct) in candidates {
        let clients: [(&str, &reqwest::Client); 2] = if prefer_direct {
            [("直连", &direct_client), ("系统代理", &system_client)]
        } else {
            [("系统代理", &system_client), ("直连", &direct_client)]
        };
        for (mode, client) in clients {
            match client.get(&url).send().await {
                Ok(resp) if resp.status().is_success() => match resp.bytes().await {
                    Ok(b) => {
                        if !entry.sha256.is_empty() {
                            let digest = hex::encode(Sha256::digest(&b));
                            if digest != entry.sha256.to_lowercase() {
                                errors.push(format!("[{}] {} SHA-256 校验不匹配", mode, url));
                                continue;
                            }
                        }
                        downloaded_bytes = Some(b.to_vec());
                        break 'outer;
                    }
                    Err(e) => errors.push(format!(
                        "[{}] {} 读取失败: {}",
                        mode,
                        url,
                        describe_error_chain(&e)
                    )),
                },
                Ok(resp) => errors.push(format!("[{}] {} HTTP {}", mode, url, resp.status())),
                Err(e) => errors.push(format!(
                    "[{}] {} -> {}",
                    mode,
                    url,
                    describe_error_chain(&e)
                )),
            }
        }
    }

    let bytes = downloaded_bytes.ok_or_else(|| {
        let primary_err = errors
            .first()
            .cloned()
            .unwrap_or_else(|| "未知网络错误".to_string());
        format!("所有下载源均失败（主源错误：{}）", primary_err)
    })?;

    let char_root = assets_root(&app)?.join(&entry.id);
    fs::create_dir_all(&char_root).map_err(|e| e.to_string())?;
    let stage_dir = char_root.join(format!(".{}.staging", entry.costume_id));
    if stage_dir.exists() {
        let _ = fs::remove_dir_all(&stage_dir);
    }
    fs::create_dir_all(&stage_dir).map_err(|e| e.to_string())?;

    let mut archive = zip::ZipArchive::new(Cursor::new(bytes)).map_err(|e| e.to_string())?;
    for i in 0..archive.len() {
        let mut file = archive.by_index(i).map_err(|e| e.to_string())?;
        let Some(rel_path) = file.enclosed_name().map(|p| p.to_path_buf()) else {
            continue;
        };
        let out_path = stage_dir.join(&rel_path);
        if file.is_dir() {
            fs::create_dir_all(&out_path).map_err(|e| e.to_string())?;
            continue;
        }
        if let Some(parent) = out_path.parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        let mut out_file = fs::File::create(&out_path).map_err(|e| e.to_string())?;
        std::io::copy(&mut file, &mut out_file).map_err(|e| e.to_string())?;
    }

    let target_dir = char_root.join(&entry.costume_id);
    if target_dir.exists() {
        let _ = fs::remove_dir_all(&target_dir);
    }
    fs::rename(&stage_dir, &target_dir).map_err(|e| e.to_string())?;

    let has_voice_dir = target_dir.join("voice").is_dir();
    Ok(InstalledCharacterInfo {
        id: entry.id,
        costume_id: entry.costume_id,
        version: entry.version,
        local_dir: target_dir.to_string_lossy().to_string(),
        neck_pivot: Some(entry.neck_pivot),
        shoulder_overlay_band: Some(entry.shoulder_overlay_band),
        has_voice_dir,
    })
}

#[tauri::command]
async fn check_app_update() -> Result<AppUpdateInfo, String> {
    let current = env!("CARGO_PKG_VERSION").to_string();
    let client = reqwest::Client::builder()
        .user_agent("BandoriDesk/2.0")
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|e| e.to_string())?;

    let resp = client
        .get(RELEASES_API_URL)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !resp.status().is_success() {
        return Err(format!("检查更新失败（HTTP {}），请稍后重试", resp.status()));
    }

    let json: serde_json::Value = resp.json().await.map_err(|e| e.to_string())?;
    let tag = json["tag_name"]
        .as_str()
        .unwrap_or(&current)
        .trim_start_matches('v')
        .to_string();
    let notes = json["body"].as_str().unwrap_or("").to_string();
    let url = json["html_url"]
        .as_str()
        .unwrap_or("https://github.com/Hikawayo/BandoriDesk/releases")
        .to_string();

    let installer_url = json["assets"].as_array().and_then(|assets| {
        assets.iter().find_map(|a| {
            let name = a["name"].as_str()?;
            if name.to_lowercase().ends_with(".exe") {
                a["browser_download_url"].as_str().map(|s| s.to_string())
            } else {
                None
            }
        })
    });

    Ok(AppUpdateInfo {
        has_update: is_newer_version(&tag, &current),
        current_version: current,
        latest_version: tag,
        release_notes: notes,
        release_url: url,
        installer_url,
    })
}

#[tauri::command]
async fn download_and_install_update(
    app: AppHandle,
    state: tauri::State<'_, SettingsState>,
    installer_url: String,
) -> Result<(), String> {
    let mirror_prefix = { state.0.lock().unwrap().mirror_prefix.clone() };
    let final_url = apply_mirror(&installer_url, &mirror_prefix);

    let client = reqwest::Client::builder()
        .user_agent("BandoriDesk/2.0")
        .timeout(Duration::from_secs(180))
        .build()
        .map_err(|e| e.to_string())?;

    let bytes = client
        .get(&final_url)
        .send()
        .await
        .map_err(|e| e.to_string())?
        .error_for_status()
        .map_err(|e| e.to_string())?
        .bytes()
        .await
        .map_err(|e| e.to_string())?;

    if bytes.len() < 1024 || &bytes[..2] != b"MZ" {
        return Err("下载的安装包格式异常（可能被镜像源拦截），请检查镜像前缀后重试".to_string());
    }

    let installer_path = std::env::temp_dir().join("BandoriDesk-Update-Setup.exe");
    fs::write(&installer_path, &bytes).map_err(|e| e.to_string())?;

    std::process::Command::new(&installer_path)
        .spawn()
        .map_err(|e| e.to_string())?;

    app.exit(0);
    Ok(())
}

/// Maps `rdev::Key` to canonical keycap ID and hand side (for visual key highlight only;
/// no typed text or keystroke logs are ever stored or transmitted).
fn map_rdev_key(key: rdev::Key) -> (Option<&'static str>, &'static str) {
    use rdev::Key;
    match key {
        Key::Escape => (Some("esc"), "left"),
        Key::F1 => (Some("f1"), "left"),
        Key::F2 => (Some("f2"), "left"),
        Key::F3 => (Some("f3"), "left"),
        Key::F4 => (Some("f4"), "left"),
        Key::F5 => (Some("f5"), "left"),
        Key::F6 => (Some("f6"), "right"),
        Key::F7 => (Some("f7"), "right"),
        Key::F8 => (Some("f8"), "right"),
        Key::F9 => (Some("f9"), "right"),
        Key::F10 => (Some("f10"), "right"),
        Key::F11 => (Some("f11"), "right"),
        Key::F12 => (Some("f12"), "right"),
        Key::PrintScreen => (Some("prt"), "right"),
        Key::ScrollLock => (Some("scr"), "right"),
        Key::Pause => (Some("pau"), "right"),

        Key::BackQuote => (Some("grave"), "left"),
        Key::Num1 => (Some("1"), "left"),
        Key::Num2 => (Some("2"), "left"),
        Key::Num3 => (Some("3"), "left"),
        Key::Num4 => (Some("4"), "left"),
        Key::Num5 => (Some("5"), "left"),
        Key::Num6 => (Some("6"), "right"),
        Key::Num7 => (Some("7"), "right"),
        Key::Num8 => (Some("8"), "right"),
        Key::Num9 => (Some("9"), "right"),
        Key::Num0 => (Some("0"), "right"),
        Key::Minus => (Some("minus"), "right"),
        Key::Equal => (Some("equal"), "right"),
        Key::Backspace => (Some("bs"), "right"),

        Key::Tab => (Some("tab"), "left"),
        Key::KeyQ => (Some("q"), "left"),
        Key::KeyW => (Some("w"), "left"),
        Key::KeyE => (Some("e"), "left"),
        Key::KeyR => (Some("r"), "left"),
        Key::KeyT => (Some("t"), "left"),
        Key::KeyY => (Some("y"), "right"),
        Key::KeyU => (Some("u"), "right"),
        Key::KeyI => (Some("i"), "right"),
        Key::KeyO => (Some("o"), "right"),
        Key::KeyP => (Some("p"), "right"),
        Key::LeftBracket => (Some("lb"), "right"),
        Key::RightBracket => (Some("rb"), "right"),
        Key::BackSlash => (Some("bslash"), "right"),

        Key::CapsLock => (Some("caps"), "left"),
        Key::KeyA => (Some("a"), "left"),
        Key::KeyS => (Some("s"), "left"),
        Key::KeyD => (Some("d"), "left"),
        Key::KeyF => (Some("f"), "left"),
        Key::KeyG => (Some("g"), "left"),
        Key::KeyH => (Some("h"), "right"),
        Key::KeyJ => (Some("j"), "right"),
        Key::KeyK => (Some("k"), "right"),
        Key::KeyL => (Some("l"), "right"),
        Key::SemiColon => (Some("semi"), "right"),
        Key::Quote => (Some("quote"), "right"),
        Key::Return => (Some("enter"), "right"),

        Key::ShiftLeft => (Some("lshift"), "left"),
        Key::KeyZ => (Some("z"), "left"),
        Key::KeyX => (Some("x"), "left"),
        Key::KeyC => (Some("c"), "left"),
        Key::KeyV => (Some("v"), "left"),
        Key::KeyB => (Some("b"), "left"),
        Key::KeyN => (Some("n"), "right"),
        Key::KeyM => (Some("m"), "right"),
        Key::Comma => (Some("comma"), "right"),
        Key::Dot => (Some("dot"), "right"),
        Key::Slash => (Some("slash"), "right"),
        Key::ShiftRight => (Some("rshift"), "right"),

        Key::ControlLeft => (Some("lctrl"), "left"),
        Key::MetaLeft => (Some("lwin"), "left"),
        Key::Alt => (Some("lalt"), "left"),
        Key::Space => (Some("space"), "left"),
        Key::AltGr => (Some("ralt"), "right"),
        Key::MetaRight => (Some("rwin"), "right"),
        Key::Function => (Some("fn"), "right"),
        Key::ControlRight => (Some("rctrl"), "right"),

        Key::Insert => (Some("ins"), "right"),
        Key::Delete => (Some("del"), "right"),
        Key::Home => (Some("home"), "right"),
        Key::End => (Some("end"), "right"),
        Key::PageUp => (Some("pgup"), "right"),
        Key::PageDown => (Some("pgdn"), "right"),
        Key::UpArrow => (Some("up"), "right"),
        Key::DownArrow => (Some("down"), "right"),
        Key::LeftArrow => (Some("left"), "right"),
        Key::RightArrow => (Some("right"), "right"),

        Key::NumLock => (Some("numlk"), "right"),
        Key::KpDivide => (Some("np_div"), "right"),
        Key::KpMultiply => (Some("np_mul"), "right"),
        Key::KpMinus => (Some("np_sub"), "right"),
        Key::KpPlus => (Some("np_add"), "right"),
        Key::KpReturn => (Some("np_ent"), "right"),
        Key::KpDelete => (Some("np_dot"), "right"),
        Key::Kp0 => (Some("np_0"), "right"),
        Key::Kp1 => (Some("np_1"), "right"),
        Key::Kp2 => (Some("np_2"), "right"),
        Key::Kp3 => (Some("np_3"), "right"),
        Key::Kp4 => (Some("np_4"), "right"),
        Key::Kp5 => (Some("np_5"), "right"),
        Key::Kp6 => (Some("np_6"), "right"),
        Key::Kp7 => (Some("np_7"), "right"),
        Key::Kp8 => (Some("np_8"), "right"),
        Key::Kp9 => (Some("np_9"), "right"),

        _ => (None, "right"),
    }
}

fn map_rdev_button(btn: rdev::Button) -> &'static str {
    match btn {
        rdev::Button::Left => "left",
        rdev::Button::Right => "right",
        rdev::Button::Middle => "middle",
        _ => "left",
    }
}

enum HookMsg {
    Input(GlobalInputEvent),
    Cursor(CursorMoveEvent),
}

fn spawn_global_input_listener(app: AppHandle) {
    // Decouple OS low-level hook callback from Tauri IPC via a bounded non-blocking channel
    // so Windows never drops the WH_KEYBOARD_LL / WH_MOUSE_LL hook under load.
    let (tx, rx) = std::sync::mpsc::sync_channel::<HookMsg>(256);

    std::thread::spawn(move || {
        while let Ok(msg) = rx.recv() {
            match msg {
                HookMsg::Input(ev) => {
                    let _ = app.emit_to("main", "bandori:input", ev);
                }
                HookMsg::Cursor(ev) => {
                    let _ = app.emit_to("main", "bandori:cursor", ev);
                }
            }
        }
    });

    std::thread::spawn(move || {
        let mut last_cursor = Instant::now();
        let _ = rdev::listen(move |event| match event.event_type {
            rdev::EventType::KeyPress(key) => {
                let (key_id, side) = map_rdev_key(key);
                let _ = tx.try_send(HookMsg::Input(GlobalInputEvent {
                    kind: "key_down",
                    side,
                    key_id,
                    button: None,
                }));
            }
            rdev::EventType::KeyRelease(key) => {
                let (key_id, side) = map_rdev_key(key);
                let _ = tx.try_send(HookMsg::Input(GlobalInputEvent {
                    kind: "key_up",
                    side,
                    key_id,
                    button: None,
                }));
            }
            rdev::EventType::ButtonPress(btn) => {
                let _ = tx.try_send(HookMsg::Input(GlobalInputEvent {
                    kind: "mouse_down",
                    side: "left",
                    key_id: None,
                    button: Some(map_rdev_button(btn)),
                }));
            }
            rdev::EventType::ButtonRelease(btn) => {
                let _ = tx.try_send(HookMsg::Input(GlobalInputEvent {
                    kind: "mouse_up",
                    side: "left",
                    key_id: None,
                    button: Some(map_rdev_button(btn)),
                }));
            }
            rdev::EventType::MouseMove { x, y } => {
                if last_cursor.elapsed() >= Duration::from_millis(33) {
                    last_cursor = Instant::now();
                    let _ = tx.try_send(HookMsg::Cursor(CursorMoveEvent { x, y }));
                }
            }
            _ => {}
        });
    });
}

#[cfg(target_os = "windows")]
fn spawn_music_beat_listener(app: AppHandle) {
    use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
    use std::sync::Arc;

    std::thread::spawn(move || loop {
        if !MUSIC_SYNC_ENABLED.load(Ordering::Relaxed) {
            std::thread::sleep(Duration::from_millis(800));
            continue;
        }

        let host = cpal::default_host();
        let Some(device) = host.default_output_device() else {
            std::thread::sleep(Duration::from_secs(3));
            continue;
        };
        let Ok(config) = device.default_output_config() else {
            std::thread::sleep(Duration::from_secs(3));
            continue;
        };

        let last_emit = Mutex::new(Instant::now());
        let avg_energy = Mutex::new(0.05_f32);
        let was_active = AtomicBool::new(false);
        let stream_broken = Arc::new(AtomicBool::new(false));
        let broken_cb = stream_broken.clone();
        let app_clone = app.clone();

        let process_rms = move |rms: f32| {
            if !MUSIC_SYNC_ENABLED.load(Ordering::Relaxed) {
                return;
            }
            let mut last = last_emit.lock().unwrap();
            if last.elapsed() < Duration::from_millis(50) {
                return;
            }
            *last = Instant::now();
            if rms < 0.015 {
                if was_active.swap(false, Ordering::Relaxed) {
                    let _ = app_clone.emit_to(
                        "main",
                        "bandori:beat",
                        BeatEvent {
                            level: 0.0,
                            beat: false,
                        },
                    );
                }
                return;
            }
            was_active.store(true, Ordering::Relaxed);
            let mut avg = avg_energy.lock().unwrap();
            let beat = rms > *avg * 1.32 && rms > 0.04;
            *avg = *avg * 0.88 + rms * 0.12;
            let level = (rms * 4.2).clamp(0.0, 1.0);
            let _ = app_clone.emit_to("main", "bandori:beat", BeatEvent { level, beat });
        };

        let sample_format = config.sample_format();
        let stream_config: cpal::StreamConfig = config.into();
        let err_fn = move |_| {
            broken_cb.store(true, Ordering::Release);
        };

        let stream_result = match sample_format {
            cpal::SampleFormat::F32 => device.build_input_stream(
                &stream_config,
                move |data: &[f32], _| {
                    if data.is_empty() {
                        return;
                    }
                    let sum: f32 = data.iter().map(|s| s * s).sum();
                    process_rms((sum / data.len() as f32).sqrt());
                },
                err_fn,
                None,
            ),
            cpal::SampleFormat::I16 => device.build_input_stream(
                &stream_config,
                move |data: &[i16], _| {
                    if data.is_empty() {
                        return;
                    }
                    let sum: f32 = data
                        .iter()
                        .map(|&s| {
                            let f = s as f32 / i16::MAX as f32;
                            f * f
                        })
                        .sum();
                    process_rms((sum / data.len() as f32).sqrt());
                },
                err_fn,
                None,
            ),
            cpal::SampleFormat::I32 => device.build_input_stream(
                &stream_config,
                move |data: &[i32], _| {
                    if data.is_empty() {
                        return;
                    }
                    let sum: f32 = data
                        .iter()
                        .map(|&s| {
                            let f = s as f32 / i32::MAX as f32;
                            f * f
                        })
                        .sum();
                    process_rms((sum / data.len() as f32).sqrt());
                },
                err_fn,
                None,
            ),
            cpal::SampleFormat::U16 => device.build_input_stream(
                &stream_config,
                move |data: &[u16], _| {
                    if data.is_empty() {
                        return;
                    }
                    let sum: f32 = data
                        .iter()
                        .map(|&s| {
                            let f = (s as f32 - 32768.0) / 32768.0;
                            f * f
                        })
                        .sum();
                    process_rms((sum / data.len() as f32).sqrt());
                },
                err_fn,
                None,
            ),
            _ => {
                std::thread::sleep(Duration::from_secs(5));
                continue;
            }
        };

        if let Ok(stream) = stream_result {
            if stream.play().is_ok() {
                while !stream_broken.load(Ordering::Acquire)
                    && MUSIC_SYNC_ENABLED.load(Ordering::Relaxed)
                {
                    std::thread::sleep(Duration::from_secs(1));
                }
            }
        }
        std::thread::sleep(Duration::from_secs(2));
    });
}

#[cfg(not(target_os = "windows"))]
fn spawn_music_beat_listener(_app: AppHandle) {}

fn setup_tray(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    let open_settings = MenuItem::with_id(app, "open_settings", "角色库与设置", true, None::<&str>)?;
    let toggle_dual = MenuItem::with_id(app, "toggle_dual", "切换双人同屏", true, None::<&str>)?;
    let toggle_pomo = MenuItem::with_id(app, "toggle_pomo", "开始 / 停止番茄钟", true, None::<&str>)?;
    let toggle_click = MenuItem::with_id(app, "toggle_click_through", "切换鼠标穿透", true, None::<&str>)?;
    let toggle_vis = MenuItem::with_id(app, "toggle_visibility", "显示 / 隐藏桌宠", true, None::<&str>)?;

    let emo_happy = MenuItem::with_id(app, "emo_happy", "开心", true, None::<&str>)?;
    let emo_love = MenuItem::with_id(app, "emo_love", "爱心", true, None::<&str>)?;
    let emo_angry = MenuItem::with_id(app, "emo_angry", "生气", true, None::<&str>)?;
    let emo_boop = MenuItem::with_id(app, "emo_boop", "戳鼻", true, None::<&str>)?;
    let emo_dizzy = MenuItem::with_id(app, "emo_dizzy", "晃晕", true, None::<&str>)?;
    let emo_sleep = MenuItem::with_id(app, "emo_sleep", "瞌睡", true, None::<&str>)?;
    let emotions_menu = Submenu::with_items(
        app,
        "表情互动",
        true,
        &[&emo_happy, &emo_love, &emo_angry, &emo_boop, &emo_dizzy, &emo_sleep],
    )?;

    let quit = MenuItem::with_id(app, "quit", "退出 BandoriDesk", true, None::<&str>)?;
    let sep = PredefinedMenuItem::separator(app)?;
    let menu = Menu::with_items(
        app,
        &[
            &open_settings as &dyn IsMenuItem<_>,
            &emotions_menu,
            &toggle_dual,
            &toggle_pomo,
            &toggle_click,
            &toggle_vis,
            &sep,
            &quit,
        ],
    )?;

    TrayIconBuilder::new()
        .icon(app.default_window_icon().unwrap().clone())
        .tooltip("BandoriDesk")
        .menu(&menu)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open_settings" => {
                let handle = app.clone();
                tauri::async_runtime::spawn(async move {
                    let _ = open_settings_window(handle).await;
                });
            }
            "toggle_dual" => {
                let state = app.state::<SettingsState>();
                let (prev, next) = {
                    let mut guard = state.0.lock().unwrap();
                    let old = guard.clone();
                    guard.dual_mode = !guard.dual_mode;
                    (old, guard.clone())
                };
                let _ = write_settings_to_disk(app, &next);
                apply_window_settings(app, Some(&prev), &next);
                let _ = app.emit("bandori:settings-updated", &next);
            }
            "toggle_pomo" => {
                let _ = trigger_action(app.clone(), "toggle_pomodoro".to_string());
            }
            "toggle_click_through" => {
                let state = app.state::<SettingsState>();
                let (prev, next) = {
                    let mut guard = state.0.lock().unwrap();
                    let old = guard.clone();
                    guard.click_through = !guard.click_through;
                    (old, guard.clone())
                };
                let _ = write_settings_to_disk(app, &next);
                apply_window_settings(app, Some(&prev), &next);
                let _ = app.emit("bandori:settings-updated", &next);
            }
            "toggle_visibility" => {
                if let Some(win) = app.get_webview_window("main") {
                    if win.is_visible().unwrap_or(true) {
                        let _ = win.hide();
                    } else {
                        let _ = win.show();
                    }
                }
            }
            id if id.starts_with("emo_") => {
                let emo = id.trim_start_matches("emo_").to_string();
                let _ = trigger_emotion(app.clone(), emo);
            }
            "quit" => {
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let handle = tray.app_handle().clone();
                tauri::async_runtime::spawn(async move {
                    let _ = open_settings_window(handle).await;
                });
            }
        })
        .build(app)?;

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            None,
        ))
        .setup(|app| {
            let handle = app.handle().clone();
            let initial = load_settings_from_disk(&handle);
            apply_window_settings(&handle, None, &initial);
            app.manage(SettingsState(Mutex::new(initial)));
            setup_tray(&handle)?;
            spawn_global_input_listener(handle.clone());
            spawn_music_beat_listener(handle);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_settings,
            save_settings,
            save_window_position,
            trigger_emotion,
            trigger_action,
            open_settings_window,
            open_external_url,
            get_installed_characters,
            fetch_remote_catalog,
            download_character_pack,
            check_app_update,
            download_and_install_update,
        ])
        .run(tauri::generate_context!())
        .expect("error while running BandoriDesk");
}

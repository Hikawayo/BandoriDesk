use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::fs;
use std::io::Cursor;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::menu::{IsMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, LogicalSize, Manager, Size, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};

const DEFAULT_CATALOG_URL: &str =
    "https://github.com/Hikawayo/BandoriDesk/releases/download/assets-v1/catalog.json";
const RELEASES_API_URL: &str =
    "https://api.github.com/repos/Hikawayo/BandoriDesk/releases/latest";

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
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct LocalManifest {
    id: String,
    costume_id: String,
    version: String,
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
struct GlobalInputEvent {
    kind: &'static str,
    side: &'static str,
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
            if let Ok(parsed) = serde_json::from_str::<AppSettings>(&raw) {
                return parsed;
            }
        }
    }
    AppSettings::default()
}

fn apply_window_settings(app: &AppHandle, s: &AppSettings) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.set_always_on_top(s.always_on_top);
        let _ = win.set_ignore_cursor_events(s.click_through);
        let scale = s.scale.clamp(0.5, 2.0);
        let base_w = if s.dual_mode { 560.0 } else { 300.0 };
        let w = (base_w * scale).round();
        let h = (360.0 * scale).round();
        let _ = win.set_size(Size::Logical(LogicalSize::new(w, h)));
    }
    let autostart = app.autolaunch();
    if s.auto_start {
        let _ = autostart.enable();
    } else {
        let _ = autostart.disable();
    }
}

fn apply_mirror(url: &str, mirror_prefix: &str) -> String {
    let prefix = mirror_prefix.trim();
    if prefix.is_empty() {
        return url.to_string();
    }
    if prefix.ends_with('/') {
        format!("{prefix}{url}")
    } else {
        format!("{prefix}/{url}")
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
    {
        let mut guard = state.0.lock().unwrap();
        *guard = settings.clone();
    }
    let path = settings_path(&app)?;
    let raw = serde_json::to_string_pretty(&settings).map_err(|e| e.to_string())?;
    fs::write(path, raw).map_err(|e| e.to_string())?;
    apply_window_settings(&app, &settings);
    let _ = app.emit("bandori:settings-updated", &settings);
    Ok(())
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

#[tauri::command]
fn open_settings_window(app: AppHandle) -> Result<(), String> {
    if let Some(win) = app.get_webview_window("settings") {
        let _ = win.show();
        let _ = win.set_focus();
        return Ok(());
    }
    WebviewWindowBuilder::new(&app, "settings", WebviewUrl::App("settings.html".into()))
        .title("BandoriDesk 设置与角色库")
        .inner_size(880.0, 640.0)
        .min_inner_size(680.0, 480.0)
        .center()
        .resizable(true)
        .build()
        .map_err(|e| e.to_string())?;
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
                        list.push(InstalledCharacterInfo {
                            id: m.id,
                            costume_id: m.costume_id,
                            version: m.version,
                            local_dir: costume_dir.to_string_lossy().to_string(),
                        });
                    }
                }
            }
        }
    }
    Ok(list)
}

#[tauri::command]
async fn fetch_remote_catalog(
    state: tauri::State<'_, SettingsState>,
) -> Result<RemoteCatalog, String> {
    let (catalog_url, mirror_prefix) = {
        let s = state.0.lock().unwrap();
        (s.catalog_url.clone(), s.mirror_prefix.clone())
    };
    let final_url = apply_mirror(&catalog_url, &mirror_prefix);
    let client = reqwest::Client::builder()
        .user_agent("BandoriDesk/2.0")
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|e| e.to_string())?;
    let resp = client
        .get(&final_url)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if !resp.status().is_success() {
        return Err(format!("HTTP {}", resp.status()));
    }
    resp.json::<RemoteCatalog>().await.map_err(|e| e.to_string())
}

#[tauri::command]
async fn download_character_pack(
    app: AppHandle,
    state: tauri::State<'_, SettingsState>,
    entry: CatalogCharacterEntry,
) -> Result<InstalledCharacterInfo, String> {
    let mirror_prefix = { state.0.lock().unwrap().mirror_prefix.clone() };
    let final_url = apply_mirror(&entry.download_url, &mirror_prefix);

    let client = reqwest::Client::builder()
        .user_agent("BandoriDesk/2.0")
        .timeout(Duration::from_secs(60))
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

    if !entry.sha256.is_empty() {
        let digest = hex::encode(Sha256::digest(&bytes));
        if digest != entry.sha256.to_lowercase() {
            return Err("资源包 SHA-256 校验失败，请重试".to_string());
        }
    }

    let target_dir = assets_root(&app)?.join(&entry.id).join(&entry.costume_id);
    fs::create_dir_all(&target_dir).map_err(|e| e.to_string())?;

    let mut archive = zip::ZipArchive::new(Cursor::new(bytes)).map_err(|e| e.to_string())?;
    for i in 0..archive.len() {
        let mut file = archive.by_index(i).map_err(|e| e.to_string())?;
        let Some(name) = file.enclosed_name().and_then(|p| p.file_name().map(|n| n.to_owned())) else {
            continue;
        };
        let out_path = target_dir.join(name);
        let mut out_file = fs::File::create(&out_path).map_err(|e| e.to_string())?;
        std::io::copy(&mut file, &mut out_file).map_err(|e| e.to_string())?;
    }

    Ok(InstalledCharacterInfo {
        id: entry.id,
        costume_id: entry.costume_id,
        version: entry.version,
        local_dir: target_dir.to_string_lossy().to_string(),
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
        return Ok(AppUpdateInfo {
            current_version: current.clone(),
            latest_version: current,
            has_update: false,
            release_notes: String::new(),
            release_url: "https://github.com/Hikawayo/BandoriDesk/releases".to_string(),
            installer_url: None,
        });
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
        has_update: tag != current,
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

    let installer_path = std::env::temp_dir().join("BandoriDesk-Update-Setup.exe");
    fs::write(&installer_path, &bytes).map_err(|e| e.to_string())?;

    std::process::Command::new(&installer_path)
        .spawn()
        .map_err(|e| e.to_string())?;

    app.exit(0);
    Ok(())
}

fn is_left_key(key: rdev::Key) -> bool {
    matches!(
        key,
        rdev::Key::Escape
            | rdev::Key::BackQuote
            | rdev::Key::Num1
            | rdev::Key::Num2
            | rdev::Key::Num3
            | rdev::Key::Num4
            | rdev::Key::Num5
            | rdev::Key::Tab
            | rdev::Key::KeyQ
            | rdev::Key::KeyW
            | rdev::Key::KeyE
            | rdev::Key::KeyR
            | rdev::Key::KeyT
            | rdev::Key::CapsLock
            | rdev::Key::KeyA
            | rdev::Key::KeyS
            | rdev::Key::KeyD
            | rdev::Key::KeyF
            | rdev::Key::KeyG
            | rdev::Key::ShiftLeft
            | rdev::Key::KeyZ
            | rdev::Key::KeyX
            | rdev::Key::KeyC
            | rdev::Key::KeyV
            | rdev::Key::KeyB
            | rdev::Key::ControlLeft
            | rdev::Key::Alt
    )
}

fn spawn_global_input_listener(app: AppHandle) {
    std::thread::spawn(move || {
        let mut last_cursor = Instant::now();
        let _ = rdev::listen(move |event| match event.event_type {
            rdev::EventType::KeyPress(key) => {
                let side = if is_left_key(key) { "left" } else { "right" };
                let _ = app.emit("bandori:input", GlobalInputEvent { kind: "key_down", side });
            }
            rdev::EventType::KeyRelease(key) => {
                let side = if is_left_key(key) { "left" } else { "right" };
                let _ = app.emit("bandori:input", GlobalInputEvent { kind: "key_up", side });
            }
            rdev::EventType::ButtonPress(_) => {
                let _ = app.emit(
                    "bandori:input",
                    GlobalInputEvent {
                        kind: "mouse_down",
                        side: "right",
                    },
                );
            }
            rdev::EventType::ButtonRelease(_) => {
                let _ = app.emit(
                    "bandori:input",
                    GlobalInputEvent {
                        kind: "mouse_up",
                        side: "right",
                    },
                );
            }
            rdev::EventType::MouseMove { x, y } => {
                if last_cursor.elapsed() >= Duration::from_millis(33) {
                    last_cursor = Instant::now();
                    let _ = app.emit("bandori:cursor", CursorMoveEvent { x, y });
                }
            }
            _ => {}
        });
    });
}

#[cfg(target_os = "windows")]
fn spawn_music_beat_listener(app: AppHandle) {
    use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};

    std::thread::spawn(move || {
        let host = cpal::default_host();
        let Some(device) = host.default_output_device() else {
            return;
        };
        let Ok(config) = device.default_output_config() else {
            return;
        };

        let last_emit = Mutex::new(Instant::now());
        let avg_energy = Mutex::new(0.05_f32);
        let app_clone = app.clone();

        let process_rms = move |rms: f32| {
            let mut last = last_emit.lock().unwrap();
            if last.elapsed() < Duration::from_millis(50) {
                return;
            }
            *last = Instant::now();
            if rms < 0.015 {
                return;
            }
            let mut avg = avg_energy.lock().unwrap();
            let beat = rms > *avg * 1.32 && rms > 0.04;
            *avg = *avg * 0.88 + rms * 0.12;
            let level = (rms * 4.2).clamp(0.0, 1.0);
            let _ = app_clone.emit("bandori:beat", BeatEvent { level, beat });
        };

        let sample_format = config.sample_format();
        let stream_config: cpal::StreamConfig = config.into();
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
                |_| {},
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
                |_| {},
                None,
            ),
            _ => return,
        };

        if let Ok(stream) = stream_result {
            if stream.play().is_ok() {
                loop {
                    std::thread::sleep(Duration::from_secs(60));
                }
            }
        }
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
                let _ = open_settings_window(app.clone());
            }
            "toggle_dual" => {
                let state = app.state::<SettingsState>();
                let next = {
                    let mut guard = state.0.lock().unwrap();
                    guard.dual_mode = !guard.dual_mode;
                    guard.clone()
                };
                apply_window_settings(app, &next);
                let _ = app.emit("bandori:settings-updated", &next);
            }
            "toggle_pomo" => {
                let _ = trigger_action(app.clone(), "toggle_pomodoro".to_string());
            }
            "toggle_click_through" => {
                let state = app.state::<SettingsState>();
                let next = {
                    let mut guard = state.0.lock().unwrap();
                    guard.click_through = !guard.click_through;
                    guard.clone()
                };
                apply_window_settings(app, &next);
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
                let _ = open_settings_window(tray.app_handle().clone());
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
            apply_window_settings(&handle, &initial);
            app.manage(SettingsState(Mutex::new(initial)));
            setup_tray(&handle)?;
            spawn_global_input_listener(handle.clone());
            spawn_music_beat_listener(handle);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_settings,
            save_settings,
            trigger_emotion,
            trigger_action,
            open_settings_window,
            get_installed_characters,
            fetch_remote_catalog,
            download_character_pack,
            check_app_update,
            download_and_install_update,
        ])
        .run(tauri::generate_context!())
        .expect("error while running BandoriDesk");
}

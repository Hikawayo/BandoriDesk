# BandoriDesk 项目记忆与变更记录

> 与 Google Drive 文档《BandoriDesk 项目记忆与交接文档（给 Antigravity）》保持同步，便于离线检索。

## 已知问题与待办清单

- [x] 合入 [PR #1](https://github.com/Hikawayo/BandoriDesk/pull/1) 并通过 `Release App CI/CD`（`v0.2.0`）与 `Publish 40-Character Asset Catalog`（`assets-v1` 40 人资源包）。
- [x] 修复点击设置窗口纯白屏死锁问题（`open_settings_window` 异步化 + 托盘异步拉起 + `unminimize()` + 防重入锁）。
- [x] 重构桌面机械键盘（65% 默认 / 98% / 108%，3D 梯形透视 + 离屏缓存）、桌面鼠标、按键悬浮气泡与长比例赛璐璐手臂/五指手型，修复 `shoulderOverlayBand` 未裁剪覆盖键盘与手臂截断问题。
- [x] 修复排查清单中的高/中/低优先级 Bug（贴图加载容错、戳脸愤怒与双击冲突、高回报率鼠标晃晕、ZIP 子目录解压、非阻塞 `rdev` 通道、托盘落盘与设置页事件同步、WASAPI 开关与断线重连、语义化版本比较、`assetProtocol` 通配符等）。
- [x] 修复全 40 人角色切层与截断问题（补齐 Morfonica / RAS / MyGO 乐队专属 Spine 4.0 骨架、拓宽至 `550×450` 无裁切画布、恢复麻弥眼镜与香澄星星耳）、修复 Windows CI 编码崩溃导致纱夜内置资源缺失、为全 40 人打包官方语音包并解除 WebView2 自动播放限制、新增一键全量下载与实时进度条、去除双人同屏预设 CP 偏好与顶栏副标题、统一设置页圆润开关/下拉框/滑块样式。
- [ ] 在 Windows 实机上验证本轮修复（重点核实设置窗秒开、纱夜主角色切换、PAREO/Ako/CHU² 等全 40 人切层完整度、语音包发声与一键全量下载进度）。
- [ ] 扩展规划：补充各角色官方衣装变体（`casual_summer`、`casual_winter`、校服）；提供外部语音包导入指引；预留第 9 支乐队 *Our Notes* 扩展接口。

## 变更日志与验证记录

### 2026-12-09（全 40 人切层与语音包修复、纱夜内置修复、一键下载全量角色与设置页圆润化）

* **改动文件**：
  * `pipeline/build_assets.py`、`.github/workflows/release.yml`、`.github/workflows/publish-assets.yml`
  * `src-tauri/tauri.conf.json`、`src-tauri/src/lib.rs`
  * `src/shared/assetLoader.ts`、`src/shared/characters.ts`、`src/pet/PetRenderer.ts`、`src/pet/main.ts`
  * `src/settings/App.tsx`、`src/settings/style.css`
* **核心修复**：
  1. **全 40 人角色切层与裁切审计修复（v2.0.0 资源包）**：
     * 补齐 Bestdori 4 套 Spine 4.0 骨架（`default`、`morfonica`、`s000_templete_RAS.skel`、`s000_templete_MyGO.skel`），彻底修复 PAREO 缺失刘海/长双马尾及 RAS/Morfonica 专属槽位缺失问题；恢复麻弥眼镜与香澄星星耳并跳过 Morfonica 多余小提琴/手臂槽位。
     * 渲染画布扩宽为 `800×950`（`oy=800`）并采用 `(70, 10, 730, 550)` -> `550×450` 宽幅裁切，`PetRenderer` 自动兼容 v2.0.0 宽幅与旧版 v1.0.0 贴图；经全 40 人可视化拼图核验，Ako、Arisa、PAREO、CHU² 等 40/40 角色均零边缘截断。
  2. **修复纱夜主角色一直显示日菜**：定位原因为 Windows CI 中 `build_assets.py` 在打印中文名时触发 cp1252 `UnicodeEncodeError` 导致日菜构建完即中止、纱夜未被打包。已为脚本启用 UTF-8 stdout + ASCII 安全日志，并将 `release.yml` 构建步骤改为 `shell: bash` + `PYTHONUTF8=1`。
  3. **修复语音包无声**：为 40/40 角色在 `build_assets.py` 中打包 Bestdori 官方系统语音 MP3（`greeting`/`happy`/`love`/`react`/`rest`），在 `assetLoader.ts` 同时支持内置与热下载角色语音映射，并在主窗与设置窗统一添加 `--autoplay-policy=no-user-gesture-required` 避免 WebView2 拦截自动播放。
  4. **设置页体验与视觉统一**：新增「一键下载全部」按钮、实时进度条与停止按钮（自动识别并升级旧版 v1.0.0 资源包）；删除顶栏副标题与双人同屏硬编码冰川双子快捷按钮；将原生方形复选框、下拉框与滑块全部替换为圆润胶囊开关、自定义圆角下拉框与圆润滑块。
* **本地编译与可视化校验**：
  * 全 40 人拼图审计 + CHU² 边界检测：40/40 零截断（CHU² bbox `(94, 7, 522, 450)`）。
  * `python3 pipeline/build_assets.py --chars 00017 00022 --bundled`：日菜与纱夜均成功产出 18 文件（12 WebP + `manifest.json` + 5 MP3）。
  * `npm run build`（`tsc && vite build`）：**通过（0 报错）**。
  * `cargo check --target x86_64-pc-windows-gnu --manifest-path src-tauri/Cargo.toml`：**通过（0 报错、0 警告）**。

### 2026-12-09（设置白屏修复、键鼠与手臂重构、全量缺陷排查修复）

* **改动文件**：
  * `src-tauri/src/lib.rs`、`src-tauri/tauri.conf.json`、`src-tauri/capabilities/default.json`
  * `src/shared/keyboardLayout.ts`、`src/shared/types.ts`、`src/shared/characters.ts`、`src/shared/assetLoader.ts`、`src/shared/voiceLines.ts`
  * `src/pet/PetRenderer.ts`、`src/pet/PetStateMachine.ts`、`src/pet/WellnessManager.ts`、`src/pet/main.ts`、`src/pet/style.css`
  * `src/settings/App.tsx`
* **核心修复**：
  1. **设置窗口白屏死锁**：将 `open_settings_window` 改为 `async fn`，托盘菜单与左键事件改为 `tauri::async_runtime::spawn` 异步调起，补充 `AtomicBool` 防重入与 `unminimize()`。
  2. **机械键盘、鼠标与自然长手臂重构**：在 `BandoriDesk` 内独立实现 65%（默认）/ 98% / 108% 3D 梯形透视机械键盘（离屏静态缓存 + 实时按压高亮）、左侧桌面鼠标、按键悬浮气泡与五指 Q 版长手臂；严格按 `kbTop` 裁剪躯干与 `shoulderOverlayBand` 遮罩，彻底解决躯干盖键盘、手臂过短与日菜袖色偏差问题；Rust 侧通过非阻塞 `sync_channel` 上报完整键位 `keyId` 与鼠标左右中键，主窗默认基准尺寸调整为 `420×440`。
  3. **稳定性与体验全量修复**：
     * 角色加载 `try/catch` 自动回退内置角色，避免启动瘫痪；修正内置角色切回 `casual` 时的目录查找逻辑；应用本地 `manifest.json` 骨骼参数并仅在存在 `voice/` 目录时请求语音文件。
     * 修复连戳 4 次愤怒（`angry`）被双击爱心拦截、高回报率鼠标难触发晃晕（`dizzy`）、多键同时按下误释放、呼吸相位单侧折角、WASAPI 音频无开关控制与设备切换失灵、托盘设置不落盘及设置页未监听同步、输入框高频写盘、60 IPC/s 眼动轮询、ZIP 解压拍平子目录、`check_app_update` 降级误判与外链打开等问题；补齐窗口位置记忆与空闲降帧。
* **本地编译校验**：
  * `npm run build`（`tsc && vite build`，含内置日菜/纱夜 WebP）：**通过（0 报错）**。
  * `cargo check --target x86_64-pc-windows-gnu --manifest-path src-tauri/Cargo.toml`：**通过（0 报错、0 警告）**。

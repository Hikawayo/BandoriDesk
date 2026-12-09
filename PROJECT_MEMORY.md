# BandoriDesk 项目记忆与变更记录

> 与 Google Drive 文档《BandoriDesk 项目记忆与交接文档（给 Antigravity）》保持同步，便于离线检索。

## 已知问题与待办清单

- [x] 合入 [PR #1](https://github.com/Hikawayo/BandoriDesk/pull/1) 并通过 `Release App CI/CD`（`v0.2.0`）与 `Publish 40-Character Asset Catalog`（`assets-v1` 40 人资源包）。
- [x] 修复点击设置窗口纯白屏死锁问题（`open_settings_window` 异步化 + 托盘异步拉起 + `unminimize()` + 防重入锁）。
- [x] 重构桌面机械键盘（65% 默认 / 98% / 108%，3D 梯形透视 + 离屏缓存）、桌面鼠标、按键悬浮气泡与长比例赛璐璐手臂/五指手型，修复 `shoulderOverlayBand` 未裁剪覆盖键盘与手臂截断问题。
- [x] 修复排查清单中的高/中/低优先级 Bug（贴图加载容错、戳脸愤怒与双击冲突、高回报率鼠标晃晕、ZIP 子目录解压、非阻塞 `rdev` 通道、托盘落盘与设置页事件同步、WASAPI 开关与断线重连、语义化版本比较、`assetProtocol` 通配符等）。
- [ ] 在 Windows 实机上验证本轮修复（重点核实设置窗秒开、65%/98%/108% 键鼠同步手感、热下载角色切换、WASAPI 听歌律动与一键更新）。
- [ ] 扩展规划：补充各角色官方衣装变体（`casual_summer`、`casual_winter`、校服）；提供外部语音包导入指引；预留第 9 支乐队 *Our Notes* 扩展接口。

## 变更日志与验证记录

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

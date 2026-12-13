# BandoriDesk Overnight Polish Scripts

这套脚本用于在浏览器沙盒中自动巡检 BandoriDesk 前端体验（`index.html` 与 `settings.html`），并配合 `program.md` 在独立分支上执行自动编译、像素防回归与回滚循环。

## 文件说明

- `program.md`：过夜巡检与修改规范（Writable Scope / Read-Only / 红线 / 硬门禁）。
- `tauri-mock.js`：注入 `window.__TAURI_INTERNALS__` 与 `window.__TAURI_EVENT_PLUGIN_INTERNALS__` 的前端 IPC Mock，支持 40 人模拟清单、50% 暂停/取消下载、部分失败、全量最新、实时事件注入与状态查询。
- `inspect_ui.py`：自动拉起临时 Vite 服务、使用 Playwright 截取主窗与设置窗状态矩阵、收集 `console.error` / `pageerror`，并内置 `#pet-canvas` 像素扫描检测气泡底边与角色头部是否存在像素遮挡。
- `run-overnight.sh`：Linux / macOS / Git Bash 过夜自动循环与自动回滚脚本。
- `run-overnight.ps1`：Windows PowerShell 过夜自动循环与自动回滚脚本。

## 前置准备

```bash
npm install
python3 pipeline/build_assets.py --chars 00017 00022 --bundled
pip install playwright
playwright install chromium
```

## 单独运行巡检与像素门禁

```bash
python3 scripts/overnight/inspect_ui.py --out-dir .overnight/inspect --gate
```

只跑桌宠主窗或只跑设置窗：

```bash
python3 scripts/overnight/inspect_ui.py --only pet --out-dir .overnight/pet --gate
python3 scripts/overnight/inspect_ui.py --only settings --out-dir .overnight/settings --gate
```

## 启动过夜自动循环

### Windows PowerShell

```powershell
# 仅跑一轮巡检截图（不改动代码）
.\scripts\overnight\run-overnight.ps1 -InspectOnly

# 最多 6 轮过夜循环，自动切换 auto-polish/YYYYMMDD 分支并启用硬门禁
.\scripts\overnight\run-overnight.ps1 -MaxRounds 6 -RequireCargo -AgentCmd "claude --print"
```

### Bash (Linux / macOS / Git Bash)

```bash
chmod +x scripts/overnight/run-overnight.sh
./scripts/overnight/run-overnight.sh --inspect-only
./scripts/overnight/run-overnight.sh --max-rounds 6 --agent-cmd "claude --print"
```

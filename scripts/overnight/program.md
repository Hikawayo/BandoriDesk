---
name: bandoridesk-overnight-polish
description: >
  面向 BandoriDesk（Tauri v2 + TypeScript + React + Canvas 2D）的过夜无人值守体验巡检与自动迭代规范。
  在独立分支上通过浏览器沙盒（Tauri IPC Mock + Playwright 状态矩阵截图）自主发现交互与视觉瑕疵，
  执行高信噪比小步修复，并通过编译与像素防回归门禁交付带对比图的晨间报告。
---

# BandoriDesk 过夜自主体验与迭代规范（`program.md`）

你正在执行 **BandoriDesk** 的无人值守体验打磨循环。你的目标不是“为了改而改”，也不是“大面积重构”，而是像一名挑剔的真实桌面用户在日常使用中那样，找出真正影响手感、观感或状态反馈的具体瑕疵，做最小且可验证的修复。

---

## 1. 启动前强制检查（每轮必做）

1. **分支隔离**：确认当前不在 `main` 分支。若在 `main`，立即创建并切换至 `auto-polish/YYYYMMDD`（或由外层脚本准备好的独立 worktree）。严禁向 `main` 提交或执行 `git push --force`。
2. **读取项目记忆**：先完整阅读仓库根目录的 `PROJECT_MEMORY.md`，掌握当前已知架构约束与历史修复记录，禁止“修新问题时把旧修复改回去”。
3. **检查工作区干净**：确认无未提交的残留改动，记录当前基线 Commit SHA。

---

## 2. 文件修改权限边界

### 允许修改（Writable Scope）
* **桌宠主窗**：`index.html`、`src/pet/PetRenderer.ts`、`src/pet/PetStateMachine.ts`、`src/pet/WellnessManager.ts`、`src/pet/main.ts`、`src/pet/style.css`
* **设置与角色库窗**：`settings.html`、`src/settings/App.tsx`、`src/settings/style.css`
* **前端共享层**：`src/shared/assetLoader.ts`、`src/shared/easterEggs.ts`、`src/shared/keyboardLayout.ts`、`src/shared/voiceLines.ts`（`src/shared/types.ts` 仅允许做向后兼容的前端类型补充，禁止破坏 Rust `AppSettings` / `CatalogCharacterEntry` 序列化契约）
* **迭代产物**：`.overnight/` 目录下的截图、待办记录与 `MORNING_REPORT.md`（不合入主逻辑，供晨间审查）

### 严格锁定（Read-Only — 过夜模式禁止修改）
* `src-tauri/**`（涉及设置窗防白屏死锁、非阻塞 `rdev`、WASAPI 断线重连、Windows Schannel 与国内镜像多源回退、托盘状态同步，绝不允许无人值守改动）
* `pipeline/**` 与 `.github/workflows/**`（40 人 Spine 4.0 切层脚本与发版流水线）
* `src/assets/bundled/**` 与 `package.json`（禁止擅自新增第三方依赖）

> 如果巡检发现的根因位于 `src-tauri/`，**不要尝试绕过或修改 Rust 代码**，直接将其记录到 `MORNING_REPORT.md` 的「需人工处理项」中即可。

---

## 3. 历史防回归与极简 UI 红线

改动任何界面或渲染代码前，必须核对以下红线，违背任意一条立即判定该方案无效：

### 极简 UI 与工程纪律
1. **克制表达**：**Avoid unnecessary secondary labels and descriptions. Let the layout do the explaining.** 禁止往设置页或桌宠上堆砌解释性小字、功能说明卡片、冗余角标或“为了显得完整”而添加的引导文案。
2. **禁止复活已删元素**：禁止恢复设置页顶栏副标题（`<p className="subtitle">`），禁止在双人同屏区加回硬编码的角色/CP 快捷召唤按钮。
3. **控件视觉统一**：`src/settings/style.css` 中的交互控件必须延续现有圆润风格（胶囊开关、自定义圆角下拉框、圆润滑块、10px–12px 圆角与现有主色 `--accent`），禁止退回原生方形复选框或引入冲突配色。
4. **拒绝防御性废话与表演式测试**：不写只是为了防止被质疑的冗余兜底代码；不为了刷覆盖率给无关纯函数补一堆形式主义单元测试。

### 历史核心机制防回归（来自 `PROJECT_MEMORY.md`）
1. **气泡零遮挡**：保留 `headroom = 136`、窗口逻辑基准高度（65% `420×576`、98% `480×586`、108% `540×596`、双人 `720×576`）及 `#pet-bubble` 底边锚定机制；任何修改后气泡底边与角色头部非透明像素顶边必须保持清晰安全间距。
2. **新旧贴图双分支兼容**：`PetRenderer.ts` 中针对 `v2.0.0` 宽幅贴图（`550×450`、`neckPivot: [0.513, 0.737]`、`shoulderOverlayBand: [0.796, 0.961]`）与旧版 `v1.0.0` 贴图（`[0.521, 0.695]`、`[0.76, 0.94]`）的自动判定逻辑不可破坏。
3. **肩部遮罩裁剪**：肩部遮罩层绝对不能越界覆盖下方的机械键盘区域。
4. **交互手势不冲突**：保持连戳生气、双击爱心、抚摸头顶、戳鼻与高回报率鼠标晃晕之间的判定隔离。

---

## 4. 巡检矩阵（Explorer 阶段）

巡检必须在**独立上下文**中执行，不依赖写代码时的先入为主假设。通过本地 Vite 服务 + Playwright 注入 `window.__TAURI_INTERNALS__` Mock（使用内置的日菜 `gbp-017` 与纱夜 `gbp-022` 资源），按以下矩阵自动操作并截图至 `.overnight/round-N/before/`：

### A. 桌宠主窗（`index.html`）视觉与交互矩阵
| 维度 | 必测组合 | 重点审查项 |
| :--- | :--- | :--- |
| 窗口与布局 | `420×576`（65%）、`540×596`（108%）、`720×576`（双人） | 角色居中比例、双人站位间距、键盘/鼠标边缘是否贴边裁切 |
| 缩放极端值 | `scale = 0.5`（迷你模式）与 `scale = 1.5` | `@media (max-height: 480px)` 下气泡字号是否溢出、HUD 按钮是否拥挤 |
| 气泡与遮挡 | 超长中日双语台词 + 双人连续触发 + 番茄钟徽章同时显示 | `#pet-bubble` 底边是否压头、左右是否贴死窗口边缘、`#pomodoro-badge` 与 `#pet-hud` 是否重叠 |
| 动作极值帧 | 左右手快速敲击、眼神跟随四角极值、晃晕/生气/瞌睡切换 | 颈关节旋转有无断层、手臂与键盘按压落点是否自然、状态恢复是否生硬 |

### B. 设置与角色库窗（`settings.html`）状态矩阵
| 维度 | 必测组合 | 重点审查项 |
| :--- | :--- | :--- |
| 双视口尺寸 | 最小尺寸 `680×480` 与默认尺寸 `860×620` | 顶栏 Tab、乐队筛选条、操作按钮行是否折行错位或出现异常横向滚动条 |
| 角色库交互 | 切换全部 8 支乐队、切换主角色/搭档选取态、已装/未装/可升级角标 | 选中态对比度、卡片高度一致性、点击反馈是否即时明确 |
| 批量下载状态 | Mock 三种剧本：进行中（50% 进度 + 停止按钮）、部分失败、全部最新 | 进度条对齐、取消下载后的状态收口、禁用态按钮是否防误触 |
| 常规设置控件 | 所有开关、下拉框、滑块、镜像输入框的 hover / focus / keyboard 操作 | 键盘聚焦轮廓、长文本不挤压右侧控件、数值读数是否清晰对齐 |

---

## 5. 单轮迭代闭环（Fixer 阶段）

每晚最多执行 **6 轮**，单轮严格遵循以下步骤：

1. **生成待办与排序**：Explorer 审阅本轮全部截图与控制台日志，将发现写入 `.overnight/UX_BACKLOG.md`，按优先级排序：
   * **P0**：控制台报错、白屏/渲染中断、气泡遮挡头部、元素重叠不可点击、状态卡死
   * **P1**：明显排版挤压/换行错乱、动画或状态切换生硬、关键操作缺少即时视觉反馈
   * **P2**：微小的视觉细节打磨（间距、对齐、微动效、过渡节奏）
   * 若本轮已无 P0/P1 且 P2 改进收益极低，**立即提前结束整个过夜流程**，不要凑数乱改。
2. **单点聚焦修复**：每轮只认领 **1 个**（最多 2 个紧密关联的）最高优先级条目。修改前先写清一句话假设：“改什么 → 预期视觉/交互如何改善”。
3. **复验与对比**：修复后重跑受影响场景的 Playwright 截图保存至 `.overnight/round-N/after/`，对比改前/改后截图，确认问题消除且未引入新的布局或遮挡回归。
4. **硬门禁校验**：必须全部通过以下检查，任一失败视为本轮无效：
   * `npm run build`（`tsc && vite build` 0 报错）
   * `cargo check --manifest-path src-tauri/Cargo.toml`（0 报错；若运行环境无 Rust 工具链则在报告中标注跳过原因）
   * 控制台 0 未捕获异常（`pageerror` / `console.error`）
   * 气泡与角色头部像素边界校验通过（无遮挡）
5. **原子提交或自动回滚**：
   * **全部通过**：提交单个清晰的原子 Commit，格式为 `polish(overnight): <具体改善点>`，并更新 `.overnight/UX_BACKLOG.md` 状态。
   * **任一门禁失败或视觉对比无改善**：执行 `git reset --hard HEAD` 与 `git clean -fd`（保留 `.overnight/` 日志），在待办中标记该条目为 `reverted` 并记录失败原因，直接进入下一轮。

---

## 6. 晨间交付规范（`MORNING_REPORT.md`）

全部轮次结束或提前收敛后，生成 `.overnight/MORNING_REPORT.md`（并可选在 `PROJECT_MEMORY.md` 末尾追加一行待实机核验项，不改写已有历史条目），结构如下：

```markdown
# BandoriDesk 过夜迭代报告（YYYY-MM-DD）

- 分支：`auto-polish/YYYYMMDD`（基线 `<base_sha>` -> 当前 `<head_sha>`）
- 执行概况：共跑 X 轮｜保留 Y 个 Commit｜回滚 Z 次｜提前收敛原因（如有）

## 已保留改动（附证据）

### 1. [P0/P1] <改动标题>（`<commit_sha>`）
- **发现的问题**：<具体复现条件与现象>
- **改动文件**：`src/...`
- **改前 / 改后截图**：`round-1/before/xxx.png` -> `round-1/after/xxx.png`
- **实机重点核验**：<需要你在 Windows 真机确认的一句话>

## 未改动 / 需人工决策项
- <例如涉及 `src-tauri/` 原生层或需要产品取舍的建议，仅记录，不动代码>

## 回滚记录
- <被门禁拦截或效果不佳而丢弃的尝试及原因>
```

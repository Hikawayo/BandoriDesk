# BandoriDesk

从零独立开发的 *BanG Dream! Girls Band Party!*（GBP）极简轻量桌面陪伴宠物（Tauri v2 + Rust + TypeScript + Canvas 2D）。

## v1.0 核心特性

- **全 8 支乐队 40 名角色**：内置冰川日菜与冰川纱夜开箱即用，其余 38 名角色通过远端 `catalog.json` 清单按需热下载与增量更新，无需重装安装包。
- **Spine 4.0 真头身分离渲染**：按 `head_back -> 固定 torso -> head_front / Live2D 三层眼神跟随` 渲染，晃晕、生气、戳鼻、瞌睡时头部与长发绕真实颈关节同步转动，无下巴或头发横切。
- **完整 7+1 基础交互**：待机呼吸眨眼、眼神跟随鼠标、左右手打字/鼠标联动、抚摸头顶开心、双击爱心、连戳生气、戳鼻、晃动窗口晃晕、无操作自动瞌睡。
- **隐私与低占用**：全局键鼠监听仅区分左右键区，绝不记录明文按键内容；窗口隐藏自动暂停渲染。

## 本地开发

```bash
# 1. 生成内置默认角色素材（日菜 & 纱夜）与应用图标
python3 pipeline/build_assets.py --chars 00017 00022 --bundled
python3 pipeline/generate_icons.py

# 2. 安装前端依赖并启动开发模式
npm install
npm run tauri dev
```

## 免责声明

本项目为非商业同人开源工具，仓库中不包含任何游戏官方素材或音频文件。角色与相关素材版权归属 Bushiroad / Craft Egg / BanG Dream! Project。

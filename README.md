# BandoriDesk

基于 BanG Dream! Girls Band Party!（GBP）的极简轻量 Windows 桌面陪伴宠物。

## 📥 下载与安装（Windows）

> **直达最新安装包**：👉 [**点击前往 Releases 最新版本页面**](https://github.com/Hikawayo/BandoriDesk/releases/latest)

1. 打开上方 [**Latest Release**](https://github.com/Hikawayo/BandoriDesk/releases/latest) 页面（也可在仓库右侧栏点击 **Releases**）。
2. 在页面下方展开 **Assets**，下载 **`BandoriDesk_x.x.x_x64-setup.exe`** 安装程序。
3. 双击运行安装（如 Windows SmartScreen 提示「已保护你的电脑」，点击 **更多信息 → 仍要运行** 即可）。
4. 安装后开箱自带 **冰川日菜** 与 **冰川纱夜** 角色及语音；如需使用其余 38 名角色，**无需手动下载 `assets-v1` 压缩包**，直接右键托盘图标打开 **设置 → 角色**，点击 **「一键下载全部」** 或单点心仪角色即可自动热下载。

> 系统要求：Windows 10 / 11（64 位，内置或自动使用 WebView2 运行时）。

## 核心特性

- **全 8 支乐队 40 名角色**：内置冰川日菜与冰川纱夜开箱即用，其余 38 名角色及官方语音包通过应用内设置页按需热下载或一键全量下载，无需重装安装包。
- **Spine 4.0 真头身分离渲染**：按 `head_back -> 固定 torso -> head_front / Live2D 三层眼神跟随` 渲染，晃晕、生气、戳鼻、瞌睡时头部与长发绕真实颈关节同步转动，无下巴或头发横切。
- **完整交互与桌面陪伴**：待机呼吸眨眼、眼神跟随鼠标、65%/98%/108% 机械键盘与鼠标实时联动、抚摸头顶开心、双击爱心、连戳生气、戳鼻、晃动窗口晃晕、无操作自动瞌睡、双人同屏、WASAPI 听歌律动与语音气泡。
- **隐私与低占用**：全局键鼠监听仅用于驱动动画与按键气泡，绝不记录或上传明文按键内容；窗口隐藏自动暂停渲染。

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

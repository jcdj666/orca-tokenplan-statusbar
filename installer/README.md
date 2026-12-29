# Orca 左下角腾讯云 Token Plan 用量（原生 UI 补丁）v1.0.1

直接在 **Orca 窗口左下角状态栏** 渲染原生图形组件（修改 Orca 源码/渲染产物，**不是插件，
也不是文字进度条**）：

- 腾讯云官方三色云形 Logo
- 蓝色渐变 "腾讯云" 品牌文字
- `已用 <当月已用量> / <总量>` 数字
- 圆角渐变图形进度条（蓝 → 青；≥70% 橙黄；≥90% 红）
- 圆角百分比胶囊，例如 `4.52%`
- 悬停显示白色 Tooltip：可用额度、周期进度、周期到期、Token 用量、更新时间（深色文字清晰可见）
- 点击立即刷新；每 30 秒自动刷新；窗口重新聚焦时刷新

效果示例（状态栏）：

```
☁ 腾讯云  已用 89.58 / 1980  ██████░░░░░░░░░░  4.52%
```

## 安装 / 更新

双击运行 **`Orca-TokenPlan-UI-Setup-1.0.1.exe`**：

- **安装 / 更新**：自动定位 Orca 安装目录，备份原始文件，把状态栏 UI 组件与
  main/preload 桥接补丁写入 Orca 安装目录：
  - `resources/app.asar`（头部：`main/index.js`、`preload/index.js` 标记为 unpacked；
    更新 `StatusBar-*.js` 文件大小）
  - `resources/app.asar.unpacked/out/main/index.js`（注入腾讯云额度查询 IPC）
  - `resources/app.asar.unpacked/out/preload/index.js`（暴露 `window.api.tokenplanQuota`）
  - `resources/app.asar.unpacked/out/renderer/assets/StatusBar-*.js`（注入原生 UI 组件）
- **安装完成后必须完全退出 Orca（包括托盘/所有窗口）并重新启动**，新状态栏才会生效。
- **还原原版**：从备份恢复 `app.asar` 和 `StatusBar-*.js`，移除补丁文件；重启 Orca 后恢复原版。
- 安装程序会把自己复制为
  `%LOCALAPPDATA%\OrcaTokenPlanUsage\OrcaTokenPlanUsage-Manager.exe`，之后可随时更新或还原。
- 静默命令行：
  - `Orca-TokenPlan-UI-Setup-1.0.1.exe --silent-install`
  - `Orca-TokenPlan-UI-Setup-1.0.1.exe --silent-restore`
  - `Orca-TokenPlan-UI-Setup-1.0.1.exe --silent-install --orca "D:\Program Files\Orca"`
  - 日志：`%LOCALAPPDATA%\OrcaTokenPlanUsage\core-install.log`

> 安装程序未做代码签名，Windows SmartScreen 如提示未知发布者，选择“更多信息 → 仍要运行”。
> 需要 Orca 桌面版 `>= 1.4.300`；已在 Orca 1.4.326 上完整验证。请先退出正在运行的 Orca 再
> 安装可避免文件占用（安装程序也支持在运行中写入，但必须重启 Orca 才会加载新界面）。

## 凭据

额度查询调用腾讯云 TokenHub 控制面 API `DescribeTokenPlanPersonalPackage`（TC3-HMAC-SHA256
签名），需要腾讯云 SecretId / SecretKey（`QcloudTokenHubReadOnlyAccess` 即可）。套餐 API Key
（`sk-tp-…`）本身没有额度查询接口。

凭据只保留在 Orca 主进程，解析顺序：

1. 环境变量 `TENCENTCLOUD_SECRET_ID` / `TENCENTCLOUD_SECRET_KEY` / `TENCENTCLOUD_SESSION_TOKEN` / `TENCENTCLOUD_REGION`
2. `~/.pi/agent/auth.json` 中 `tencent-tokenplan` 的 `env`（本机已有，安装后无需再填）
3. `~/.pi/agent/tokenplan.json` 的 `secretId` / `secretKey`
4. `%LOCALAPPDATA%\OrcaTokenPlanUsage\credentials.json`（可手动创建：`{ "secretId": "...", "secretKey": "...", "region": "ap-guangzhou" }`）

## 解耦与 Orca 更新

- 不安装任何 Orca 插件，不依赖插件系统；组件与凭据桥接都是 Orca 自身的源码级改动。
- 安装前会备份原始 `app.asar` 与 `StatusBar-*.js` 到
  `%LOCALAPPDATA%\OrcaTokenPlanUsage\backup`。
- Orca 官方更新会覆盖 `app.asar` 和 `StatusBar-*.js`，更新后重新运行本安装程序即可重新应用；
  若新版本改动了入口或状态栏编译结构，安装程序会报告锚点变化，此时对照
  `source/` 中的 Orca 源码改动文件调整 `patched/*.js` 注入锚点后重建安装包即可（通常只需
  改动少量锚点字符串）。

## 包内容

- `Orca-TokenPlan-UI-Setup-1.0.1.exe` — 安装/更新/还原程序
- `source/` — Orca 源码级改动文件（React 组件、主进程额度模块、preload 桥接、修改后的
  `StatusBarSurface.tsx`）
- `patched/` — 安装程序实际注入到已编译 Orca 的等价片段
- `README.md` — 本说明

## 文件位置与日志

- 备份：`%LOCALAPPDATA%\OrcaTokenPlanUsage\backup\`
- 管理/还原程序：`%LOCALAPPDATA%\OrcaTokenPlanUsage\OrcaTokenPlanUsage-Manager.exe`
- 安装日志：`%LOCALAPPDATA%\OrcaTokenPlanUsage\core-install.log`

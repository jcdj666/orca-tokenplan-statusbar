# Orca 增强补丁：腾讯云 Token Plan 状态栏 + 每轮对话 Token/耗时统计 v1.2.2

直接在 **Orca 窗口左下角状态栏** 渲染原生图形组件（修改 Orca 源码/渲染产物，**不是插件，
也不是文字进度条**）：

- 腾讯云官方三色云形 Logo
- 蓝色渐变 "腾讯云" 品牌文字
- `已用 <当月已用量> / <总量>` 数字
- 圆角渐变图形进度条（蓝 → 青；≥70% 橙黄；≥90% 红）
- 彩色百分比数字（无外框胶囊）
- 悬停显示白底深色文字 Tooltip：可用额度、周期进度、周期到期、Token 用量、更新时间
- 点击立即刷新；每 30 秒自动刷新；窗口重新聚焦时刷新

### 每轮对话 Token / 时间统计（v1.2.0 新增，v1.2.2 修正耗时口径）

每条助手回复操作栏时间戳右侧显示 `4.84M Tokens · 131.0 Token/秒` 统计芯片；悬停或点击
弹出 Cherry Studio 风格白色明细卡片：Token 使用（输入 / 文本输出 / 推理）、输入构成
（未缓存 / 缓存读取 / 缓存写入）、模型生成 TPS、端到端吞吐、端到端耗时、阶段耗时
（模型 / 工具 / 审批 / 其他）以及模型 / 工具调用次数。数据来自 pi 会话转录
`~/.pi/agent/sessions/**/*.jsonl` 的 `usage` 与 `durationMs`，由主进程按轮聚合，
仅通过 IPC 返回数值。

效果示例（状态栏）：

```
☁ 腾讯云  已用 127.68 / 1980  ██████░░░░░░░░  6.45%
```

## 安装 / 更新

双击运行 **`Orca-TokenPlan-UI-Setup-1.2.2.exe`**：

- **安装 / 更新**：自动定位 Orca 安装目录，备份原始文件，把状态栏 UI 组件、设置页
  「腾讯云」凭据卡片与 main/preload 桥接补丁写入 Orca 安装目录：
  - `resources/app.asar`（头部：`main/index.js`、`preload/index.js` 标记为 unpacked；
    更新 `StatusBar-*.js` 与设置页 bundle 文件大小）
  - `resources/app.asar.unpacked/out/main/index.js`（注入腾讯云额度与凭据查询 IPC）
  - `resources/app.asar.unpacked/out/preload/index.js`（暴露 `window.api.tokenplanQuota` 与
    `window.api.tokenplanCredentials`）
  - `resources/app.asar.unpacked/out/renderer/assets/StatusBar-*.js`（注入原生 UI 组件）
  - `resources/app.asar.unpacked/out/renderer/assets/Settings-*.js`（在「设置 → AI 提供商账户」
    最下方添加「腾讯云」子项，参考 DeepSeek API 卡片）
  - `resources/app.asar.unpacked/out/renderer/assets/structured-agent-session-delivery-notices-*.js`
    （在对话消息操作栏时间戳后插入 `TpTurnStats` 组件）
- **安装完成后必须完全退出 Orca（包括托盘/所有窗口）并重新启动**，新状态栏与设置项才会生效。
- **还原原版**：从备份恢复 `app.asar`、`StatusBar-*.js`、设置页与对话渲染 bundle，移除补丁文件；重启
  Orca 后恢复原版。
- 安装程序会把自己复制为
  `%LOCALAPPDATA%\OrcaTokenPlanUsage\OrcaTokenPlanUsage-Manager.exe`，之后可随时更新或还原。
- 静默命令行：
  - `Orca-TokenPlan-UI-Setup-1.2.2.exe --silent-install`
  - `Orca-TokenPlan-UI-Setup-1.2.2.exe --silent-restore`
  - `Orca-TokenPlan-UI-Setup-1.2.2.exe --silent-install --orca "D:\Program Files\Orca"`
  - 日志：`%LOCALAPPDATA%\OrcaTokenPlanUsage\core-install.log`

> 安装程序未做代码签名，Windows SmartScreen 如提示未知发布者，选择“更多信息 → 仍要运行”。
> 需要 Orca 桌面版 `>= 1.4.300`；已在 Orca 1.4.326 / 1.4.327 上验证。请先退出正在运行的 Orca 再
> 安装可避免文件占用（安装程序也支持在运行中写入，但必须重启 Orca 才会加载新界面）。

## 凭据（已与 pi 解耦）

额度查询调用腾讯云 TokenHub 控制面 API `DescribeTokenPlanPersonalPackage`（TC3-HMAC-SHA256
签名），需要腾讯云 SecretId / SecretKey（`QcloudTokenHubReadOnlyAccess` 即可）。套餐 API Key
（`sk-tp-…`）本身没有额度查询接口。

打开 **设置 → AI 提供商账户 → 腾讯云**，填写 SecretId / SecretKey 并点击「保存」。凭据由
Orca 主进程加密保存到 `%LOCALAPPDATA%\OrcaTokenPlanUsage\credentials.json`（Electron `safeStorage`，
Windows 下为 DPAPI 按当前用户加密；旧版明文文件首次读取时自动迁移为密文）。

解析顺序：

1. Orca 设置页保存的 `%LOCALAPPDATA%\OrcaTokenPlanUsage\credentials.json`（safeStorage / DPAPI 加密）
2. 环境变量 `TENCENTCLOUD_SECRET_ID` / `TENCENTCLOUD_SECRET_KEY` / `TENCENTCLOUD_SESSION_TOKEN` / `TENCENTCLOUD_REGION`（可选覆盖）

不再读取 `~/.pi/agent/auth.json` 或 `~/.pi/agent/tokenplan.json`。SecretKey 始终留在主进程，
不会回传渲染进程；保存/清除凭据后左下角状态栏立即刷新。

## 解耦与 Orca 更新

- 不安装任何 Orca 插件，不依赖插件系统；组件与凭据桥接都是 Orca 自身的源码级改动。
- 安装前会备份原始 `app.asar`、`StatusBar-*.js`、设置页 bundle 与对话渲染 bundle 到
  `%LOCALAPPDATA%\OrcaTokenPlanUsage\backup`。
- Orca 官方更新会覆盖 `app.asar`、`StatusBar-*.js`、设置页与对话渲染 bundle，更新后重新运行本安装程序
  即可重新应用；若新版本改动了入口、状态栏、设置页或对话渲染编译结构，安装程序会报告锚点变化，此时对照
  `source/` 中的 Orca 源码改动文件调整 `patched/*.js` 注入锚点后重建安装包即可。

## 包内容

- `Orca-TokenPlan-UI-Setup-1.2.2.exe` — 安装/更新/还原程序
- `source/` — Orca 源码级改动文件（React 组件、主进程额度模块、turn-stats 聚合模块、preload 桥接、设置页腾讯云子项、对话统计芯片）
- `patched/` — 安装程序实际注入到已编译 Orca 的等价片段（含 `turnstats-*.js`）
- `README.md` — 本说明

## 文件位置与日志

- 备份：`%LOCALAPPDATA%\OrcaTokenPlanUsage\backup\`
- 管理/还原程序：`%LOCALAPPDATA%\OrcaTokenPlanUsage\OrcaTokenPlanUsage-Manager.exe`
- 安装日志：`%LOCALAPPDATA%\OrcaTokenPlanUsage\core-install.log`

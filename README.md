# Orca 增强补丁：腾讯云 Token Plan 状态栏 + 每轮对话 Token/耗时统计 v1.0.1

直接在 **Orca 窗口左下角状态栏** 渲染原生图形组件（修改 Orca 源码/渲染产物，**不是插件，
也不是文字进度条**）：

- 腾讯云官方三色云形 Logo
- 蓝色渐变 "腾讯云" 品牌文字
- `已用 <当月已用量> / <总量>` 数字
- 圆角渐变图形进度条（蓝 → 青；≥70% 橙黄；≥90% 红）
- 彩色百分比数字，例如 `6.45%`（无胶囊底色）
- 悬停显示**白底深色文字** Tooltip：可用额度、周期进度、周期到期、
  Token 用量（自动换算 `K` / `M` / `B` / `T`）、更新时间
- 点击立即刷新；每 30 秒自动刷新；窗口重新聚焦时刷新

效果示例：

![状态栏效果示例](docs/images/statusbar-example.png)

### 每轮对话 Token / 时间统计

在每条助手回复操作栏的时间戳右侧显示本轮统计，例如 `4.84M Tokens · 131.0 Token/秒`；
悬停或点击弹出 **Cherry Studio 风格** 的白色明细卡片：

- **Token 使用**：输入（含缓存）/ 文本输出 / 推理 的堆叠条与数值
- **输入构成**：未缓存 / 缓存读取 / 缓存写入 的堆叠条与数值
- **模型生成 TPS**、**端到端吞吐（pi）**、**框架耗时（pi）**、输出 / 推理 Token 数
- **厂家 Logo**：弹窗头部按模型名 / provider 自动显示模型厂家官方彩色 Logo（内置 48 家，离线内联 SVG）
- **阶段耗时**：模型 / 工具 / 审批 / 其他 的占比条与耗时
- **模型调用次数 / 工具调用次数**

数据来源：Orca 主进程读取 pi 会话转录（`~/.pi/agent/sessions/**/*.jsonl`）中每轮对话的
`usage`（input / output / cacheRead / cacheWrite / reasoning / totalTokens）与
`durationMs`，按用户消息到最终回复聚合；渲染进程只通过 `turnstats:get` IPC
获取聚合后的统计数值。时间统计包含端到端耗时、模型生成耗时（sum `durationMs`）、
工具执行耗时（sum toolResult `durationMs`）与其余等待时间；所有耗时仅统计 pi 框架内时间（从本轮第一条助手消息开始到最后一条助手消息结束），不含 Orca 发送到 pi 的延迟。

## 安装 / 更新 / 还原

从 [Releases](../../releases) 下载最新的 `Orca-TokenPlan-UI-Setup-1.0.1.exe` 并双击运行：

- **安装 / 更新**：自动定位 Orca 安装目录，备份原始文件，把状态栏 UI 组件与
  main/preload 桥接补丁写入 Orca 安装目录：
  - `resources/app.asar`（头部：`main/index.js`、`preload/index.js` 标记为 unpacked；
    更新 `StatusBar-*.js` 文件大小）
  - `resources/app.asar.unpacked/out/main/index.js`（注入腾讯云额度查询 IPC）
  - `resources/app.asar.unpacked/out/preload/index.js`（暴露 `window.api.tokenplanQuota`）
  - `resources/app.asar.unpacked/out/renderer/assets/StatusBar-*.js`（注入原生 UI 组件）
  - `resources/app.asar.unpacked/out/renderer/assets/Settings-*.js`（在「设置 → AI 提供商账户」最下方添加「腾讯云」子项，参考 DeepSeek API 卡片）
  - `resources/app.asar.unpacked/out/renderer/assets/structured-agent-session-delivery-notices-*.js`（在 `NativeChatAgentControls` 操作栏时间戳后插入 `TpTurnStats` 组件并保存原始备份）
- **安装完成后必须完全退出 Orca（包括托盘/所有窗口）并重新启动**，新状态栏才会生效。
- **还原原版**：从备份恢复 `app.asar`、`StatusBar-*.js`、设置页与对话渲染文件，移除补丁文件；重启 Orca 后恢复原版。
- 安装程序会把自己复制为
  `%LOCALAPPDATA%\OrcaTokenPlanUsage\OrcaTokenPlanUsage-Manager.exe`，之后可随时更新或还原。
- 静默命令行：
  - `Orca-TokenPlan-UI-Setup-1.0.1.exe --silent-install`
  - `Orca-TokenPlan-UI-Setup-1.0.1.exe --silent-restore`
  - `Orca-TokenPlan-UI-Setup-1.0.1.exe --silent-install --orca "D:\Program Files\Orca"`
  - 日志：`%LOCALAPPDATA%\OrcaTokenPlanUsage\core-install.log`

> 安装程序未做代码签名，Windows SmartScreen 如提示未知发布者，选择“更多信息 → 仍要运行”。
> 需要 Orca 桌面版 `>= 1.4.300`；已在 Orca 1.4.326 / 1.4.327 / 1.4.328 上验证。

## 凭据（已与 pi 解耦）

额度查询调用腾讯云 TokenHub 控制面 API `DescribeTokenPlanPersonalPackage`（TC3-HMAC-SHA256
签名），需要腾讯云 SecretId / SecretKey（`QcloudTokenHubReadOnlyAccess` 即可）。套餐 API Key
（`sk-tp-…`）本身没有额度查询接口。

打开 **设置 → AI 提供商账户 → 腾讯云**（位于最下方，参考 DeepSeek API 卡片），填写
SecretId / SecretKey 并点击「保存」即可。凭据由 Orca 主进程保存到
`%LOCALAPPDATA%\OrcaTokenPlanUsage\credentials.json`（**加密存储**）：
使用 Electron `safeStorage`（Windows 下为 DPAPI，按当前 Windows 用户加密）保存，
文件内容为密文 `{ "version": 2, "encrypted": true, "algorithm": "electron-safeStorage", "data": "<base64>" }`；
旧版明文凭据文件在首次读取时会自动迁移为密文。
**不再读取 `~/.pi/agent/auth.json` 或 `~/.pi/agent/tokenplan.json`**。

解析顺序：

1. Orca 设置页保存的 `%LOCALAPPDATA%\OrcaTokenPlanUsage\credentials.json`（safeStorage / DPAPI 加密）
2. 环境变量 `TENCENTCLOUD_SECRET_ID` / `TENCENTCLOUD_SECRET_KEY` / `TENCENTCLOUD_SESSION_TOKEN` / `TENCENTCLOUD_REGION`（可选覆盖）

凭据只保留在 Orca 主进程，渲染进程仅通过 `tokenplan:credentials:*` 与 `tokenplan:quota` IPC
获取状态（SecretId 脱敏）与额度数值，且不会回传 SecretKey。保存/清除凭据后左下角状态栏立即刷新。

## 解耦与 Orca 更新

- 不安装任何 Orca 插件，不依赖插件系统；组件与凭据桥接都是 Orca 自身的源码级改动。
- 安装前会备份原始 `app.asar`、`StatusBar-*.js`、设置页 bundle 与对话渲染 bundle 到
  `%LOCALAPPDATA%\OrcaTokenPlanUsage\backup`。
- Orca 官方更新会覆盖 `app.asar`、`StatusBar-*.js`、设置页与对话渲染 bundle，更新后重新运行本安装程序即可重新应用；
  若新版本改动了入口或状态栏编译结构，安装程序会报告锚点变化，此时对照 `src/` 中的 Orca
  源码改动文件调整 `patched/*.js` 注入锚点后重建安装包即可（通常只需改动少量锚点字符串）。

## 源码结构

```
src/
  renderer/src/components/status-bar/
    TencentTokenPlanStatusSegment.tsx   状态栏原生 UI 组件（React + Tailwind + SVG + Tooltip）
    StatusBarSurface.tsx                修改后的 Orca 状态栏（最左侧插入该组件）
  main/tokenplan-usage/
    tokenplan-quota.ts                  主进程额度查询与凭据存储（TC3 签名 + 缓存）
    register-tokenplan-usage-ipc.ts     主进程注册入口
  preload/tokenplan-usage-bridge.ts     preload 暴露 window.api.tokenplanQuota / tokenplanCredentials
  renderer/src/components/settings/accounts/usage/
    TencentCloudAccountsSection.tsx     设置页「AI 提供商账户 → 腾讯云」子项（源码参考）
  renderer/src/components/native-chat/messages/actions/
    TurnStatsChip.tsx                   每轮对话 Token / 耗时统计芯片与弹窗（源码参考）
    vendor-logos.ts                     模型厂家 Logo 内联表与识别规则（48 家）
  main/turn-stats/
    turn-stats.ts                       读取 pi 会话转录并聚合每轮 usage / 耗时（源码参考）
patched/                                安装器注入到已编译 Orca 的等价片段
  settings-snippet.js                    设置页「腾讯云」卡片注入片段
  turnstats-snippet.js                   主进程 `turnstats:get` IPC 片段
  turnstats-renderer-snippet.js          对话操作栏统计芯片、Cherry Studio 风格弹窗与厂家 Logo
installer/Installer.cs                  C# WinForms 安装/还原程序
scripts/build.mjs                       一键重建安装包
scripts/generate-vendor-logos.mjs       生成内联厂家 Logo 表（更新 Logo 时使用）
scripts/patch-orca-runtime.mjs          Node 版参考补丁脚本
docs-source-patch.md                    Orca 源码改动与补丁锚点对应关系
CHANGELOG.md                            更新日志
```

## 分支与发布约定

- `dev`：日常开发分支，所有功能开发与小改动都提交到 `dev`。
- `main`：仅存放正式发布版本（当前为 `v1.0.1`）；只有明确要求“发布到 main”时，才把 `dev` 的发布内容同步到 `main`、打 tag 并创建对应 Release。
- 更早的开发版本记录（原 v1.0.1 ~ v1.2.2）仅保留在 `dev` 的提交历史中，不再单独发布 Release。

## 本地重新构建

```powershell
node scripts/build.mjs
```

产物输出到 `output/`（包含 `Orca-TokenPlan-UI-Setup-<version>.exe`、便携 zip 与 `SHA256SUMS.txt`）。

> **版本约定：`dev` 分支上的小改动递增 `VERSION` 并更新 `CHANGELOG.md`；只有明确发布 `main` 时才同步 `main`、打 tag 并创建 GitHub Release。**

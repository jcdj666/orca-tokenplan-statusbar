# 更新日志

## v1.0.1 (2026-12-31)

适配 Orca 1.4.328 更新：

- 状态栏锚点改为基于 `data-orca-status-bar` 动态定位其根元素子节点列表，不再依赖压缩变量名，适配 1.4.328 的 `children:[S,w,N,P,F,I]`。
- 状态栏导出锚点改为正则匹配 `export{<alias> as StatusBar}`，适配 1.4.328 的 `export{dh as StatusBar,...}`。
- 设置页、对话操作栏与 main/preload 锚点在 1.4.328 上验证通过。
- 安装包更新为 `Orca-TokenPlan-UI-Setup-1.0.1.exe`。

## v1.0.0 (2026-12-30)

首个正式版本：Orca 原生状态栏腾讯云 Token Plan 额度组件 + 每轮对话 Token / 耗时统计 + 模型厂家 Logo。

### 腾讯云 Token Plan 状态栏
- 直接修改 Orca 源码 / 渲染产物，在窗口左下角状态栏渲染原生图形组件（不是插件，也不是纯文字进度条）。
- 腾讯云官方三色云形 Logo、蓝色渐变「腾讯云」文字、`已用 <已用量> / <总量>`、圆角渐变图形进度条（≥70% 橙黄，≥90% 红）、彩色百分比数字，无外框胶囊。
- 悬停白底深色文字 Tooltip：当月已用 / 使用百分比 / 可用额度 / 周期进度 / 周期到期 / Token 用量（自动 K/M/B/T 换算）/ 更新时间；点击立即刷新，每 30 秒自动刷新，窗口重新聚焦时刷新。
- 凭据与 pi 解耦：在「设置 → AI 提供商账户 → 腾讯云」卡片填写 SecretId / SecretKey；凭据由主进程保存到 `%LOCALAPPDATA%\OrcaTokenPlanUsage\credentials.json`，使用 Electron `safeStorage`（Windows DPAPI）加密存储并自动迁移旧版明文；环境变量可作为可选覆盖。
- 主进程实现腾讯云 TokenHub `DescribeTokenPlanPersonalPackage`（TC3-HMAC-SHA256）查询，密钥不进入渲染进程；preload 通过 `window.api.tokenplanQuota` / `window.api.tokenplanCredentials` 暴露 IPC。

### 每轮对话 Token / 耗时统计
- 每条助手回复操作栏时间戳右侧显示统计芯片，例如 `4.84M Tokens · 131.0 Token/秒`；悬停或点击弹出 Cherry Studio 风格白色明细卡片。
- 弹窗内容：Token 使用（输入 / 文本输出 / 推理）、输入构成（未缓存 / 缓存读取 / 缓存写入）、模型生成 TPS、端到端吞吐（pi）、框架耗时（pi）、输出 / 推理 Token、阶段耗时（模型 / 工具 / 审批 / 其他）、模型调用 / 工具调用次数。
- 数据来自 pi 会话转录 `~/.pi/agent/sessions/**/*.jsonl` 的 `usage` 与 `durationMs`，按最近一条用户消息到目标助手回复聚合；所有耗时仅统计 pi 框架内时间（第一条助手消息开始到最后一条助手消息结束），不含 Orca 发送到 pi 的延迟。
- 弹窗头部按模型名 / provider 自动显示模型厂家官方彩色 Logo，内置 48 家常见厂商（DeepSeek、腾讯混元、腾讯云、OpenAI、Claude/Anthropic、Gemini/Google、通义千问、智谱 GLM、Kimi、豆包、文心、MiniMax、Meta Llama、Mistral、Grok、Cohere、百川、阶跃星辰、讯飞星火、Yi、AWS/Bedrock/Nova、微软 Copilot、NVIDIA、华为、商汤、昆仑万维、InternLM、360、ModelScope、硅基流动、OpenRouter、Ollama 等），SVG 内联打包、离线可用；未知厂家回退默认星标。Logo 来自 Lobe Icons (MIT) 与 Simple Icons (CC0)。

### 安装器
- 自动定位 Orca 安装目录，备份原始文件后写入补丁；支持一键还原原版。
- 自动适配 Orca 1.4.326 / 1.4.327（渲染 bundle 压缩变量与锚点动态提取）；支持状态栏、设置页与对话渲染 bundle 的备份 / 还原。
- 安装程序复制自身为 `%LOCALAPPDATA%\OrcaTokenPlanUsage\OrcaTokenPlanUsage-Manager.exe`；支持 `--silent-install` / `--silent-restore` / `--orca <dir>`，日志位于 `%LOCALAPPDATA%\OrcaTokenPlanUsage\core-install.log`。
- 安装完成后需完全退出并重新启动 Orca 生效。

> 分支约定：`dev` 为日常开发分支，`main` 仅存放明确发布的版本；更早的开发版本（原 v1.0.1 ~ v1.2.2）仅保留在 `dev` 分支历史中。

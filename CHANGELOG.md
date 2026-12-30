# 更新日志

## v1.2.2 (2026-12-30)

- **弹窗头部换成模型厂家官方 Logo**：按模型名 / provider 自动识别并展示厂家彩色 Logo（内置 48 个：DeepSeek、腾讯混元、腾讯云、OpenAI、Claude/Anthropic、Gemini/Google、通义千问、智谱 GLM、Kimi/月之暗面、豆包/字节、文心/百度、MiniMax、Meta Llama、Mistral、Grok/xAI、Cohere、百川、阶跃星辰、讯飞星火、零一万物 Yi、AWS/Bedrock/Nova、微软 Copilot、NVIDIA、华为、商汤、昆仑万维、InternLM、360、ModelScope、硅基流动、OpenRouter、Ollama 等），未知厂家回退到默认星标。
- Logo 来源：Lobe Icons (MIT) 与 Simple Icons (CC0)，SVG 内联打包，离线可用，不依赖外部网络。
- 同步新增 `src/renderer/src/components/native-chat/messages/actions/vendor-logos.ts` 参考源码与 `scripts/generate-vendor-logos.mjs` 生成脚本。

## v1.2.1 (2026-12-30)

- **修正 Token 速度 / 耗时口径**：端到端耗时与吞吐现在只按 **pi 框架内时间** 计算（本轮第一条助手消息开始 → 最后一条助手消息结束），不再把 Orca 发送提示到 pi 的发送/排队延迟计入；模型生成 TPS 仍按 pi 助手消息 `durationMs` 聚合计算。
- 弹窗标签改为「端到端吞吐（pi）」「框架耗时（pi）」，并注明耗时仅统计 pi 框架内时间。
- 同步更新 `src/main/turn-stats/turn-stats.ts` 与 `TurnStatsChip.tsx` 参考源码。

## v1.2.0 (2026-12-30)

- **每轮对话 Token / 耗时统计**：在每条助手回复操作栏时间戳右侧显示本轮统计芯片（如 `4.84M Tokens · 131.0 Token/秒`），悬停或点击弹出 Cherry Studio 风格白色明细卡片。
  - Token 使用：输入（含缓存）/ 文本输出 / 推理 堆叠条与数值。
  - 输入构成：未缓存 / 缓存读取 / 缓存写入 堆叠条与数值。
  - 性能：模型生成 TPS、端到端吞吐、端到端耗时、输出 / 推理 Token 数。
  - 阶段耗时：模型 / 工具 / 审批 / 其他 占比条与耗时；模型调用 / 工具调用次数。
- **数据来源**：主进程新增 `turnstats:get` IPC，读取 pi 会话转录 `~/.pi/agent/sessions/**/*.jsonl` 中每轮对话的 `usage` 与 `durationMs`（按用户消息到最终回复聚合）；preload 暴露 `window.api.turnStats({ timestamp, messageId })`，按 Orca 消息 id 中的 pi 时间戳精确匹配。
- **渲染补丁**：在 `structured-agent-session-delivery-notices-*.js` 的 `NativeChatAgentControls` 操作栏末尾插入 `TpTurnStats` 组件，样式与弹窗独立注入，不依赖 Orca 打包的 Tooltip 变量。
- **安装器**：自动备份 / 还原对话渲染 bundle；适配 Orca 1.4.327 压缩变量（timestamp=i, messageId=r）；版本号升至 1.2.0。

## v1.1.5 (2026-12-30)

- **凭据加密存储**：`%LOCALAPPDATA%\OrcaTokenPlanUsage\credentials.json` 改用 Electron `safeStorage` 加密（Windows 下为 DPAPI，按当前 Windows 用户加密），文件中不再出现明文 SecretId / SecretKey。
- **自动迁移**：已有明文 `credentials.json` 在首次读取时自动重写为密文格式；系统加密不可用时拒绝保存并提示，无法解密时在设置页提示重新填写。
- 设置页「腾讯云」卡片显示「（系统加密）」，并展示解密失败提示。

## v1.1.4 (2026-12-30)

- **修复悬停 Tooltip 不显示与悬停阴影异常**：状态栏 `overflow-clip` 会裁切内部绝对定位面板，改为在 `onMouseEnter` 时把 Tooltip 以 `position:fixed` 挂到 `document.body`，移出时移除；组件直接返回单个 button，并显式抑制全局 hover 阴影/边框/下划线。

## v1.1.3 (2026-12-30)

- **彻底修复状态栏白框与错位**：Orca 1.4.327 的 `StatusBar-*.js` 中 `ce`/`oe`/`se` 指向 DropdownMenu 而非 Tooltip，导致按钮被包进带白底边框的菜单触发器。改为自带 `.tpq-host` + 原生 hover Tooltip 面板，不再依赖 Orca 打包后的压缩变量名。

## v1.1.2 (2026-12-30)

- **修复状态栏白框/错位**：`.tpq-root` 关键样式加 `!important`，避免被 Orca 1.4.327 全局按钮样式覆盖出白底边框；同步更新未配置提示文案。
- **修复腾讯云设置卡片误注入聊天页**：`settings-snippet.js` 改为仅在「设置 → AI 提供商账户」页面注入，且精确插在 DeepSeek API 卡片之后，不再用聊天文本里也会出现的共同祖先定位。

## v1.1.1 (2026-12-30)

- **适配 Orca 1.4.327**：preload 暴露的 `window.api` 对象变量名由 `g2` 变为 `a3`，安装器现按正则动态提取该变量名替换 `__API_OBJ__`；状态栏 `children` 锚点由 `[S,C,M,N,P,F]` 变为 `[x,C,M,P,F,I]`，同时兼容 1.4.326 与 1.4.327。

## v1.1.0 (2026-12-30)

- **凭据与 pi 解耦**：不再读取 `~/.pi/agent/auth.json` 或 `~/.pi/agent/tokenplan.json`；改由 Orca 自身保存凭据到 `%LOCALAPPDATA%\OrcaTokenPlanUsage\credentials.json`，环境变量作为可选覆盖。
- **「设置 → AI 提供商账户 → 腾讯云」子项**：参考 Orca 源码最下方的 DeepSeek API 卡片，在设置页新增腾讯云卡片，可填写并保存 SecretId / SecretKey（及可选地域），支持刷新用量与清除凭据；保存后左下角状态栏立即刷新。
- 主进程新增 `tokenplan:credentials:get` / `save` / `clear` IPC，preload 暴露 `window.api.tokenplanCredentials`；SecretKey 不回传渲染进程。
- 安装器同步备份/还原设置页 bundle，并更新 `app.asar` 头部对应条目。

## v1.0.2 (2026-12-30)

- **去掉外圈边框**：移除状态栏组件外层的圆角胶囊边框与背景，改为与 Orca 状态栏融为一体的无边框布局；百分比也去掉胶囊底色，仅保留彩色数字，整体更简洁。
- 悬停时仅显示轻微底色反馈，不改变状态栏原本的视觉节奏。

## v1.0.1 (2026-12-30)

- **修复还原原版**：还原逻辑现在只在 `app.asar` 确实被本补丁修改时才覆盖启动脚本，并在状态栏文件未被补丁修改时跳过覆盖，避免误伤官方更新后的原版文件。
- **修复 Tooltip 配色**：悬停信息面板改为白底深色文字（`#ffffff` / `#111827`），数值加粗、浅灰边框与阴影，在浅色和深色主题下都清晰可读。
- **Token 用量自动单位换算**：Tooltip 中的输入 / 输出 / 缓存 Token 数按大小自动显示为 `K` / `M` / `B` / `T`（如 `2.61M / 342.3K / 92.47M`），不再显示超长原始整数。
- **安装程序健壮性**：静默模式增加未处理异常捕获并写入 `%LOCALAPPDATA%\OrcaTokenPlanUsage\core-install.log`；日志改用无 BOM UTF-8。
- **快捷方式修复**：还原/安装时不再受临时验证副本影响，开始菜单快捷方式指向正式 Orca 安装目录。

## v1.0.0 (2026-12-29)

- 首次发布：以 **Orca 源码级修改** 方式在窗口左下角状态栏渲染原生 UI 组件（不是 Orca 插件、不是纯文本进度条）。
- 组件内容：腾讯云官方三色云形 Logo、蓝色渐变“腾讯云”文字、`已用 <已用量> / <总量>`、圆角渐变图形进度条（蓝→青；≥70% 橙黄；≥90% 红）、圆角百分比胶囊。
- 悬停 Tooltip：当月已用、使用百分比、可用额度、周期进度、周期到期、Token 用量、更新时间。
- 点击立即刷新，每 30 秒自动刷新，窗口重新聚焦时刷新。
- 主进程实现腾讯云 TokenHub `DescribeTokenPlanPersonalPackage`（TC3-HMAC-SHA256）查询与 5 秒缓存；密钥保留在主进程，渲染进程仅通过 IPC 获取额度数值。
- 凭据解析顺序：环境变量 → `~/.pi/agent/auth.json` → `~/.pi/agent/tokenplan.json` → `%LOCALAPPDATA%\OrcaTokenPlanUsage\credentials.json`。
- 安装程序自动备份原 `app.asar` 与 `StatusBar-*.js`，提供“还原原版”按钮；支持 `--silent-install` / `--silent-restore` / `--orca <dir>`。

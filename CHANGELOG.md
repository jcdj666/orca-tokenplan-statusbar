# 更新日志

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

# Orca 源码级修改说明（腾讯云 Token Plan 状态栏）

本次二次开发基于 Orca 1.4.326（仓库 `stablyai/orca`，main @
`eb705e99b2572d4e369c8a826ea4783aa64b2d41`），目标是在 **Orca 窗口左下角状态栏** 中渲染
原生 UI 组件，而不是 Orca 插件或纯文本进度条：

- 腾讯云 Logo（官方三色云形 SVG）
- "腾讯云" 渐变品牌文字
- `已用 <当月已用> / <总量>` 数字
- 圆角渐变图形进度条（蓝 → 青；≥70% 橙黄；≥90% 红）
- 彩色百分比数字（无胶囊底色）
- 悬停 Tooltip：可用额度、周期进度、周期到期、Token 用量、更新时间
- 点击立即刷新；每 30 秒自动刷新；窗口重新聚焦时刷新

## 源码改动文件

- `src/renderer/src/components/status-bar/TencentTokenPlanStatusSegment.tsx`
  新增状态栏 UI 组件（React + Tailwind + SVG + Tooltip）。
- `src/renderer/src/components/status-bar/StatusBarSurface.tsx`
  修改：在状态栏左侧最前方插入 `<TencentTokenPlanStatusSegment />`
  （位于 `<PluginStatusBarItems alignment="left" />` 之前）。
- `src/main/tokenplan-usage/tokenplan-quota.ts`
  新增主进程模块：解析并保存腾讯云凭据（与 pi 解耦）、TC3-HMAC-SHA256 签名调用
  `DescribeTokenPlanPersonalPackage`、缓存与归一化额度数据，注册
  `tokenplan:credentials:get` / `save` / `clear` 与 `tokenplan:quota` IPC。
- `src/main/index.ts`
  修改：启动时调用 `registerTokenplanUsageIpc(ipcMain)`
  （参考 `register-tokenplan-usage-ipc.ts`）。
- `src/preload/index.ts`
  修改：向 `window.api` 增加 `tokenplanQuota(options)` 与
  `tokenplanCredentials(action, payload)`（参考 `src/preload/tokenplan-usage-bridge.ts`）。
- `src/renderer/src/components/settings/accounts/usage/TencentCloudAccountsSection.tsx`
  新增设置页「AI 提供商账户 → 腾讯云」子项，结构参考 Orca 源码
  `settings/accounts/usage/DeepSeekAccountsSection.tsx`（`AccountProvider` +
  `SearchableSetting` + 凭据状态行 + 保存/清除按钮），在
  `accounts-pane-usage-sections.tsx` 的 `renderAccountsUsageSections` 末尾追加。

## 与安装补丁的对应关系

由于 Orca 官方安装包是已编译的 Electron 产物，本次交付的安装程序在运行时把上述源码改动
等价地应用到已安装的 Orca 中：

1. 从 `resources/app.asar` 提取当前的 `out/main/index.js` 与 `out/preload/index.js`，
   注入对应的 `main-snippet.js` / `preload-snippet.js`，写入
   `resources/app.asar.unpacked/out/{main,preload}/index.js`，并把 `app.asar` 头部这两项
   标记为 `unpacked`。
2. 定位 `resources/app.asar.unpacked/out/renderer/assets/StatusBar-*.js`，在导出前注入
   `renderer-snippet.js`（与 `TencentTokenPlanStatusSegment.tsx` 等价的编译版组件），并把
   状态栏左侧子节点从 `children:[S,C,M,N,P,F]` 改为
   `children:[$.jsx(TpQuotaWidget,{}),S,C,M,N,P,F]`，同时更新 `app.asar` 头部中的文件大小。
3. 定位设置页 bundle（`assets/*.js` 中含 `DeepSeek API` 与 `Paste your DeepSeek API key` 的文件），
   在其末尾注入 `settings-snippet.js`：以 DeepSeek API 卡片 DOM 为模板，在其后追加等价的
   「腾讯云」卡片，绑定 `window.api.tokenplanCredentials`；并更新 `app.asar` 头部该文件大小与 unpacked 标记。
4. 安装前备份原始 `app.asar`、`StatusBar-*.js` 与设置页 bundle 到
   `%LOCALAPPDATA%\OrcaTokenPlanUsage\backup`，安装程序的“还原原版”可回滚。

## 凭据解析顺序（已与 pi 解耦）

1. Orca 设置页保存的 `%LOCALAPPDATA%\OrcaTokenPlanUsage\credentials.json`
   （由 `tokenplan:credentials:save` 经 Electron `safeStorage` 加密后写入，Windows 下为 DPAPI；
   明文 payload 字段为 `secretId` / `secretKey` / `region`；旧版明文文件首次读取时自动迁移为密文）
2. 环境变量 `TENCENTCLOUD_SECRET_ID` / `TENCENTCLOUD_SECRET_KEY`（及可选 SESSION_TOKEN / REGION）

不再读取 `~/.pi/agent/auth.json` 或 `~/.pi/agent/tokenplan.json`。凭据只留在主进程，
渲染进程只通过 IPC 获取状态（SecretId 脱敏）与额度数值，SecretKey 不回传。

## Orca 更新后的适配

Orca 官方更新会覆盖 `app.asar` 与 `StatusBar-*.js`，因此更新后需要重新运行安装程序：

- 安装程序发现 `app.asar` 是新的原版文件时会自动重新提取并重新注入补丁；
- 若新版本改动了 `main-runtime`、preload 暴露点或 `StatusBarSurface` 的编译结构，
  安装程序会报告锚点未找到；此时对照上述源码文件修改 `work/patched/*.js` 中的注入锚点
  后重新构建安装包即可（通常只需改很少的行）。

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

namespace OrcaTokenPlanStatusBarSetup
{
    public class MainForm : Form
    {
        private const string AppTitle = "Orca Token Plan 状态栏补丁安装程序";
        private const string MainMarker = "ORCA_TOKENPLAN_PATCH";
        private const string WidgetMarker = "ORCA_TOKENPLAN_WIDGET_V1";
        private const string SettingsMarker = "ORCA_TOKENPLAN_PATCH v2";
        private const string SettingsBackupPrefix = "settings-";
        private const string TurnStatsMarker = "ORCA_TURNSTATS_PATCH_V1";
        private const string TurnStatsBackupPrefix = "turnstats-";

        private TextBox logBox;
        private Label statusLabel;
        private ProgressBar progress;
        private Button installButton;
        private Button restoreButton;
        private Button closeButton;
        private bool busy;
        private bool silent;
        private bool lastSuccess;
        private string logFile;
        private string forcedOrcaDir;

        public MainForm() : this(null, false, null)
        {
        }

        public MainForm(string logFile, bool silent, string forcedOrcaDir)
        {
            this.logFile = logFile;
            this.silent = silent;
            this.forcedOrcaDir = forcedOrcaDir;
            Text = AppTitle;
            ClientSize = new Size(660, 480);
            StartPosition = FormStartPosition.CenterScreen;
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false;
            Font = new Font("Microsoft YaHei UI", 9F, FontStyle.Regular);
            BackColor = Color.White;

            Label title = new Label();
            title.Text = "Orca 增强补丁 · Token Plan 状态栏 + 对话 Token/耗时统计";
            title.Font = new Font("Microsoft YaHei UI", 13F, FontStyle.Bold);
            title.AutoSize = true;
            title.Location = new Point(20, 18);
            Controls.Add(title);

            Label subtitle = new Label();
            subtitle.Text = "修改 Orca 渲染源码：左下角腾讯云额度组件 + 每条回复的 Token 与耗时统计弹窗";
            subtitle.ForeColor = Color.FromArgb(100, 100, 100);
            subtitle.AutoSize = true;
            subtitle.Location = new Point(22, 48);
            Controls.Add(subtitle);

            statusLabel = new Label();
            statusLabel.Text = "就绪：点击“安装 / 更新”写入补丁；安装后请完全退出并重新打开 Orca。";
            statusLabel.AutoSize = false;
            statusLabel.Location = new Point(22, 80);
            statusLabel.Size = new Size(616, 22);
            Controls.Add(statusLabel);

            progress = new ProgressBar();
            progress.Location = new Point(22, 106);
            progress.Size = new Size(616, 8);
            progress.Style = ProgressBarStyle.Continuous;
            Controls.Add(progress);

            logBox = new TextBox();
            logBox.Multiline = true;
            logBox.ReadOnly = true;
            logBox.ScrollBars = ScrollBars.Vertical;
            logBox.Location = new Point(22, 126);
            logBox.Size = new Size(616, 286);
            logBox.BackColor = Color.FromArgb(248, 249, 250);
            logBox.Font = new Font("Consolas", 9F, FontStyle.Regular);
            Controls.Add(logBox);

            installButton = new Button();
            installButton.Text = "安装 / 更新";
            installButton.Location = new Point(350, 430);
            installButton.Size = new Size(110, 32);
            installButton.Click += delegate { StartWork(1); };
            Controls.Add(installButton);

            restoreButton = new Button();
            restoreButton.Text = "还原原版";
            restoreButton.Location = new Point(470, 430);
            restoreButton.Size = new Size(92, 32);
            restoreButton.Click += delegate { StartWork(2); };
            Controls.Add(restoreButton);

            closeButton = new Button();
            closeButton.Text = "关闭";
            closeButton.Location = new Point(572, 430);
            closeButton.Size = new Size(66, 32);
            closeButton.Click += delegate { Close(); };
            Controls.Add(closeButton);

            FormClosing += delegate(object sender, FormClosingEventArgs e)
            {
                if (busy)
                {
                    e.Cancel = true;
                    Log("操作进行中，请等待完成。");
                }
            };

            Log("本程序修改 Orca 安装目录中的状态栏与对话渲染代码（app.asar 与 app.asar.unpacked），不安装任何 Orca 插件。");
            Log("安装前会自动备份原文件；可用“还原原版”回滚。安装完成后需要完全退出并重新启动 Orca。");
        }

        public bool LastSuccess { get { return lastSuccess; } }

        public void RunSilent(int action)
        {
            if (action == 2) DoRestore();
            else DoInstall();
        }

        private void Log(string message)
        {
            if (logFile != null)
            {
                try
                {
                    File.AppendAllText(logFile, "[" + DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + "] " + message + Environment.NewLine, new UTF8Encoding(false));
                }
                catch { }
            }
            if (silent) return;
            if (InvokeRequired)
            {
                BeginInvoke(new Action<string>(Log), message);
                return;
            }
            logBox.AppendText("[" + DateTime.Now.ToString("HH:mm:ss") + "] " + message + Environment.NewLine);
            logBox.SelectionStart = logBox.TextLength;
            logBox.ScrollToCaret();
        }

        private void SetStatus(string message)
        {
            if (silent) return;
            if (InvokeRequired)
            {
                BeginInvoke(new Action<string>(SetStatus), message);
                return;
            }
            statusLabel.Text = message;
        }

        private void SetBusy(bool value)
        {
            if (silent) return;
            if (InvokeRequired)
            {
                BeginInvoke(new Action<bool>(SetBusy), value);
                return;
            }
            busy = value;
            installButton.Enabled = !value;
            restoreButton.Enabled = !value;
            closeButton.Enabled = !value;
            progress.Style = value ? ProgressBarStyle.Marquee : ProgressBarStyle.Continuous;
        }

        private void StartWork(int action)
        {
            if (busy) return;
            if (action == 2)
            {
                DialogResult answer = MessageBox.Show(
                    this,
                    "确定要还原 Orca 原版状态栏并移除腾讯云 Token Plan 用量组件及对话 Token 统计吗？\r\nOrca 需要重新启动后生效。",
                    AppTitle,
                    MessageBoxButtons.YesNo,
                    MessageBoxIcon.Question);
                if (answer != DialogResult.Yes) return;
            }
            SetBusy(true);
            Thread thread = new Thread(delegate() { Worker(action); });
            thread.IsBackground = true;
            thread.Start();
        }

        private void Worker(int action)
        {
            try
            {
                if (action == 2) DoRestore();
                else DoInstall();
            }
            catch (Exception ex)
            {
                Log("发生异常: " + ex.Message);
                SetStatus("操作失败，请查看日志。");
            }
            finally
            {
                SetBusy(false);
            }
        }

        private string ExtractExePath(string value)
        {
            if (string.IsNullOrEmpty(value)) return null;
            string s = value.Trim();
            int firstQuote = s.IndexOf('"');
            if (firstQuote >= 0)
            {
                int secondQuote = s.IndexOf('"', firstQuote + 1);
                if (secondQuote > firstQuote) return s.Substring(firstQuote + 1, secondQuote - firstQuote - 1);
            }
            int comma = s.LastIndexOf(',');
            if (comma > 0 && comma == s.Length - 2 && char.IsDigit(s[s.Length - 1])) s = s.Substring(0, comma);
            int exeIndex = s.IndexOf(".exe", StringComparison.OrdinalIgnoreCase);
            if (exeIndex > 0) return s.Substring(0, exeIndex + 4).Trim();
            return s;
        }

        private bool IsOrcaRoot(string dir)
        {
            if (string.IsNullOrEmpty(dir)) return false;
            try
            {
                return File.Exists(Path.Combine(dir, @"resources\app.asar"));
            }
            catch { return false; }
        }

        private string FindOrcaRoot()
        {
            if (!string.IsNullOrEmpty(forcedOrcaDir))
            {
                if (IsOrcaRoot(forcedOrcaDir)) return forcedOrcaDir;
                throw new Exception("指定的 Orca 目录不是有效安装目录: " + forcedOrcaDir);
            }

            RegistryHive[] hives = new RegistryHive[] { RegistryHive.CurrentUser, RegistryHive.LocalMachine };
            RegistryView[] views = new RegistryView[] { RegistryView.Registry64, RegistryView.Registry32 };
            foreach (RegistryHive hive in hives)
            {
                foreach (RegistryView view in views)
                {
                    try
                    {
                        using (RegistryKey baseKey = RegistryKey.OpenBaseKey(hive, view))
                        using (RegistryKey uninstall = baseKey.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall"))
                        {
                            if (uninstall == null) continue;
                            foreach (string subName in uninstall.GetSubKeyNames())
                            {
                                try
                                {
                                    using (RegistryKey key = uninstall.OpenSubKey(subName))
                                    {
                                        if (key == null) continue;
                                        string displayName = key.GetValue("DisplayName") as string;
                                        if (string.IsNullOrEmpty(displayName)) continue;
                                        if (displayName.IndexOf("Orca", StringComparison.OrdinalIgnoreCase) < 0) continue;
                                        if (displayName.IndexOf("Token Plan", StringComparison.OrdinalIgnoreCase) >= 0) continue;
                                        string exe = ExtractExePath(key.GetValue("DisplayIcon") as string);
                                        if (string.IsNullOrEmpty(exe)) exe = ExtractExePath(key.GetValue("UninstallString") as string);
                                        if (string.IsNullOrEmpty(exe)) continue;
                                        string dir = Path.GetDirectoryName(exe);
                                        if (IsOrcaRoot(dir)) return dir;
                                    }
                                }
                                catch { }
                            }
                        }
                    }
                    catch { }
                }
            }

            try
            {
                foreach (Process process in Process.GetProcessesByName("Orca"))
                {
                    try
                    {
                        string path = process.MainModule.FileName;
                        if (!string.IsNullOrEmpty(path))
                        {
                            string dir = Path.GetDirectoryName(path);
                            if (IsOrcaRoot(dir)) return dir;
                        }
                    }
                    catch { }
                    finally { process.Dispose(); }
                }
            }
            catch { }

            List<string> candidates = new List<string>();
            candidates.Add(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Programs\Orca"));
            candidates.Add(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Orca"));
            candidates.Add(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Orca"));
            candidates.Add(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Programs\orca"));
            foreach (string dir in candidates)
            {
                if (IsOrcaRoot(dir)) return dir;
            }
            return null;
        }

        private string ReadResource(string name)
        {
            using (Stream stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
            {
                if (stream == null) throw new Exception("安装包缺少内置资源: " + name);
                using (StreamReader reader = new StreamReader(stream, Encoding.UTF8))
                {
                    return reader.ReadToEnd();
                }
            }
        }

        private static int CountOccurrences(string text, string needle)
        {
            if (string.IsNullOrEmpty(text) || string.IsNullOrEmpty(needle)) return 0;
            int count = 0;
            int index = 0;
            while ((index = text.IndexOf(needle, index, StringComparison.Ordinal)) >= 0)
            {
                count++;
                index += needle.Length;
            }
            return count;
        }

        private string FindStatusBarFile(string assetsDir, out string statusName, out string statusText)
        {
            statusName = null;
            statusText = null;
            string[] files = Directory.GetFiles(assetsDir, "StatusBar-*.js");
            foreach (string file in files)
            {
                string text = File.ReadAllText(file, Encoding.UTF8);
                if (text.IndexOf("data-orca-status-bar", StringComparison.Ordinal) >= 0)
                {
                    statusName = Path.GetFileName(file);
                    statusText = text;
                    return file;
                }
            }
            throw new Exception("未找到 Orca 状态栏渲染文件（assets/StatusBar-*.js），当前 Orca 版本可能已改变打包结构。");
        }

        private bool IsAsarPatched(string headerStr)
        {
            return Regex.IsMatch(headerStr, "\"preload\":\\{\"files\":\\{\"index\\.js\":\\{\"size\":\\d+,\"unpacked\":true");
        }

        private string FindSettingsFile(string assetsDir, out string settingsName, out string settingsText)
        {
            settingsName = null;
            settingsText = null;
            foreach (string file in Directory.GetFiles(assetsDir, "*.js"))
            {
                string text = File.ReadAllText(file, Encoding.UTF8);
                if (text.IndexOf("DeepSeek API", StringComparison.Ordinal) >= 0 &&
                    text.IndexOf("Paste your DeepSeek API key", StringComparison.Ordinal) >= 0)
                {
                    settingsName = Path.GetFileName(file);
                    settingsText = text;
                    return file;
                }
            }
            throw new Exception("未找到 Orca 设置页（AI 提供商账户）渲染文件，当前 Orca 版本可能已改变打包结构。");
        }

        private string FindTurnStatsFile(string assetsDir, out string turnName, out string turnText)
        {
            turnName = null;
            turnText = null;
            string[] candidates = Directory.GetFiles(assetsDir, "structured-agent-session-delivery-notices-*.js");
            List<string> files = new List<string>(candidates);
            if (files.Count == 0) files.AddRange(Directory.GetFiles(assetsDir, "*.js"));
            foreach (string file in files)
            {
                string text = File.ReadAllText(file, Encoding.UTF8);
                if (text.IndexOf("data-native-chat-reply-actions", StringComparison.Ordinal) >= 0 &&
                    text.IndexOf("components.native-chat.scrollMessageToTop", StringComparison.Ordinal) >= 0)
                {
                    turnName = Path.GetFileName(file);
                    turnText = text;
                    return file;
                }
            }
            throw new Exception("未找到 Orca 对话消息操作栏渲染文件（data-native-chat-reply-actions），当前 Orca 版本可能已改变打包结构。");
        }

        private void ReplaceAsarEntrySize(ref string headerStr, string fileName, int patchedSize)
        {
            string escapedName = Regex.Escape(fileName);
            Match unpacked = Regex.Match(headerStr,
                "\"" + escapedName + "\":\\{\"size\":(\\d+),\"unpacked\":true");
            if (unpacked.Success)
            {
                string oldPrefix = unpacked.Value;
                string newPrefix = "\"" + fileName + "\":{\"size\":" + patchedSize + ",\"unpacked\":true";
                headerStr = headerStr.Replace(oldPrefix, newPrefix);
                return;
            }
            Match packed = Regex.Match(headerStr,
                "\"" + escapedName + "\":\\{\"size\":(\\d+),\"offset\":\"(\\d+)\"");
            if (!packed.Success)
                throw new Exception("app.asar 头部未找到文件条目: " + fileName);
            string oldPacked = packed.Value;
            string newPacked = "\"" + fileName + "\":{\"size\":" + patchedSize + ",\"unpacked\":true";
            headerStr = headerStr.Replace(oldPacked, newPacked);
        }

        private void DoInstall()
        {
            lastSuccess = false;
            SetStatus("正在查找 Orca 安装目录...");
            string orcaRoot = FindOrcaRoot();
            if (orcaRoot == null)
            {
                Log("未找到 Orca 安装目录。请确认已安装 Orca 1.4.300 或更高版本。");
                SetStatus("未找到 Orca。");
                return;
            }
            Log("Orca 目录: " + orcaRoot);

            string resourcesDir = Path.Combine(orcaRoot, "resources");
            string asarPath = Path.Combine(resourcesDir, "app.asar");
            string unpackedDir = Path.Combine(resourcesDir, "app.asar.unpacked");
            string assetsDir = Path.Combine(unpackedDir, @"out\renderer\assets");
            string unpackedMain = Path.Combine(unpackedDir, @"out\main\index.js");
            string unpackedPreload = Path.Combine(unpackedDir, @"out\preload\index.js");

            string localRoot = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "OrcaTokenPlanUsage");
            string backupDir = Path.Combine(localRoot, "backup");
            Directory.CreateDirectory(backupDir);
            string backupAsar = Path.Combine(backupDir, "app.asar");

            // Backup app.asar, or restore it first if this installation was already patched.
            try
            {
                string currentHeader = ReadHeaderJson(asarPath);
                bool alreadyPatched = IsAsarPatched(currentHeader);
                if (alreadyPatched)
                {
                    if (!File.Exists(backupAsar))
                    {
                        Log("当前 Orca 已经被补丁修改，但缺少原始 app.asar 备份，无法安全更新。");
                        SetStatus("缺少备份，安装中止。");
                        return;
                    }
                    Log("检测到已安装旧补丁，先恢复原始 app.asar 再重新应用最新补丁。");
                    File.Copy(backupAsar, asarPath, true);
                }
                else
                {
                    File.Copy(asarPath, backupAsar, true);
                    Log("已备份原始 app.asar 到: " + backupAsar);
                }
            }
            catch (Exception ex)
            {
                Log("读取/备份 app.asar 失败: " + ex.Message);
                SetStatus("安装失败。");
                return;
            }

            SetStatus("正在修改 Orca 启动脚本（main / preload）...");
            byte[] asar = File.ReadAllBytes(asarPath);
            int headerJsonLen = (int)BitConverter.ToUInt32(asar, 12);
            int headerPickleSize = (int)BitConverter.ToUInt32(asar, 4);
            int dataBase = 8 + headerPickleSize;
            string headerStr = Encoding.UTF8.GetString(asar, 16, headerJsonLen);

            Match preloadMatch = Regex.Match(headerStr,
                "\"preload\":\\{\"files\":\\{\"index\\.js\":\\{\"size\":(\\d+),\"offset\":\"(\\d+)\"");
            Match mainMatch = Regex.Match(headerStr,
                "\"main\":\\{\"files\":\\{[\\s\\S]*?\"index\\.js\":\\{\"size\":(\\d+),\"offset\":\"(\\d+)\"");
            if (!preloadMatch.Success || !mainMatch.Success)
            {
                Log("未在 app.asar 头部找到 main/preload 入口；当前 Orca 版本结构可能已变化，需要重构补丁。");
                SetStatus("补丁不适用当前 Orca 版本。");
                return;
            }
            int preloadSize = int.Parse(preloadMatch.Groups[1].Value);
            int preloadOffset = int.Parse(preloadMatch.Groups[2].Value);
            int mainSize = int.Parse(mainMatch.Groups[1].Value);
            int mainOffset = int.Parse(mainMatch.Groups[2].Value);

            string originalMain = Encoding.UTF8.GetString(asar, dataBase + mainOffset, mainSize);
            string originalPreload = Encoding.UTF8.GetString(asar, dataBase + preloadOffset, preloadSize);

            string mainSnippet = ReadResource("main-snippet.js");
            string preloadSnippet = ReadResource("preload-snippet.js");
            string widgetSnippet = ReadResource("renderer-snippet.js");
            string settingsSnippet = ReadResource("settings-snippet.js");
            string turnStatsSnippet = ReadResource("turnstats-snippet.js");
            string turnStatsRendererSnippet = ReadResource("turnstats-renderer-snippet.js");

            string mainAnchor = "module.exports = require('./main-runtime.js')";
            string preloadAnchor = "if(process.contextIsolated)try{e.contextBridge.exposeInMainWorld(`api`,";
            Match apiObjMatch = Regex.Match(originalPreload,
                "exposeInMainWorld\\(`api\\`,([A-Za-z0-9_$]+)");
            if (CountOccurrences(originalMain, mainAnchor) != 1 ||
                CountOccurrences(originalPreload, preloadAnchor) != 1 || !apiObjMatch.Success)
            {
                Log("Orca 的 main/preload 入口锚点已变化，需要更新补丁。");
                SetStatus("补丁不适用当前 Orca 版本。");
                return;
            }
            string apiObj = apiObjMatch.Groups[1].Value;
            string patchedMain = originalMain.Replace(mainAnchor, mainSnippet + "\n" + turnStatsSnippet + "\n" + mainAnchor);
            string patchedPreload = originalPreload.Replace(
                preloadAnchor,
                preloadSnippet.Replace("__API_OBJ__", apiObj) + "\n" + preloadAnchor);
            Log("已适配 preload API 对象变量名: " + apiObj);
            UTF8Encoding utf8NoBom = new UTF8Encoding(false);
            Directory.CreateDirectory(Path.GetDirectoryName(unpackedMain));
            Directory.CreateDirectory(Path.GetDirectoryName(unpackedPreload));
            File.WriteAllText(unpackedMain, patchedMain, utf8NoBom);
            File.WriteAllText(unpackedPreload, patchedPreload, utf8NoBom);
            int patchedMainSize = utf8NoBom.GetByteCount(patchedMain);
            int patchedPreloadSize = utf8NoBom.GetByteCount(patchedPreload);

            SetStatus("正在修改状态栏 UI 组件（腾讯云 Logo + 渐变进度条）...");
            string statusName;
            string statusText;
            string statusFile = FindStatusBarFile(assetsDir, out statusName, out statusText);
            string backupStatus = Path.Combine(backupDir, statusName);
            if (statusText.IndexOf(WidgetMarker, StringComparison.Ordinal) >= 0)
            {
                if (!File.Exists(backupStatus))
                {
                    Log("状态栏文件已被修改但缺少原始备份: " + backupStatus);
                    SetStatus("缺少备份，安装中止。");
                    return;
                }
                statusText = File.ReadAllText(backupStatus, Encoding.UTF8);
                Log("检测到状态栏旧补丁，已从备份恢复原始文件后重新应用。");
            }
            else
            {
                File.Copy(statusFile, backupStatus, true);
                Log("已备份原始状态栏文件: " + backupStatus);
            }

            // Locate the status bar root element (data-orca-status-bar) and its direct children list,
            // so the patch does not depend on minified variable names that change between Orca builds.
            int statusBarAttrIndex = statusText.IndexOf("data-orca-status-bar", StringComparison.Ordinal);
            int statusChildrenIndex = statusBarAttrIndex >= 0
                ? statusText.IndexOf("children:[", statusBarAttrIndex, StringComparison.Ordinal)
                : -1;
            int statusChildrenEnd = statusChildrenIndex >= 0
                ? statusText.IndexOf(']', statusChildrenIndex)
                : -1;
            if (statusBarAttrIndex < 0 || statusChildrenIndex < 0 || statusChildrenEnd < 0 ||
                statusChildrenIndex - statusBarAttrIndex > 800)
            {
                Log("状态栏渲染文件锚点已变化，需要更新补丁。");
                SetStatus("补丁不适用当前 Orca 版本。");
                return;
            }
            string childrenAnchor = statusText.Substring(statusChildrenIndex, statusChildrenEnd - statusChildrenIndex + 1);
            int exportIndex = statusText.LastIndexOf("export{", StringComparison.Ordinal);
            Match statusExportMatch = exportIndex >= 0
                ? Regex.Match(statusText.Substring(exportIndex), "^export\\{[A-Za-z0-9_$]+ as StatusBar\\b")
                : Match.Empty;
            if (exportIndex < 0 || !statusExportMatch.Success)
            {
                Log("状态栏渲染文件导出锚点已变化，需要更新补丁。");
                SetStatus("补丁不适用当前 Orca 版本。");
                return;
            }
            string patchedStatus = statusText.Substring(0, exportIndex) + "\n" + widgetSnippet + "\n" + statusText.Substring(exportIndex);
            string childrenReplacement = childrenAnchor.Replace("children:[", "children:[$.jsx(TpQuotaWidget,{}),");
            patchedStatus = patchedStatus.Replace(childrenAnchor, childrenReplacement);
            Log("已适配状态栏锚点: " + childrenAnchor);
            int patchedStatusSize = utf8NoBom.GetByteCount(patchedStatus);
            File.WriteAllText(statusFile, patchedStatus, utf8NoBom);

            SetStatus("正在添加设置页「腾讯云」凭据子项...");
            string settingsName;
            string settingsText;
            string settingsFile = FindSettingsFile(assetsDir, out settingsName, out settingsText);
            string backupSettings = Path.Combine(backupDir, SettingsBackupPrefix + settingsName);
            if (settingsText.IndexOf(SettingsMarker, StringComparison.Ordinal) >= 0)
            {
                if (!File.Exists(backupSettings))
                {
                    Log("设置页文件已被修改但缺少原始备份: " + backupSettings);
                    SetStatus("缺少备份，安装中止。");
                    return;
                }
                settingsText = File.ReadAllText(backupSettings, Encoding.UTF8);
                Log("检测到设置页旧补丁，已从备份恢复原始文件后重新应用。");
            }
            else
            {
                File.Copy(settingsFile, backupSettings, true);
                Log("已备份原始设置页文件: " + settingsName);
            }
            string patchedSettings = settingsText.TrimEnd() + "\n" + settingsSnippet + "\n";
            int patchedSettingsSize = utf8NoBom.GetByteCount(patchedSettings);
            File.WriteAllText(settingsFile, patchedSettings, utf8NoBom);

            SetStatus("正在添加对话每轮 Token / 耗时统计组件...");
            string turnName;
            string turnText;
            string turnFile = FindTurnStatsFile(assetsDir, out turnName, out turnText);
            string backupTurn = Path.Combine(backupDir, TurnStatsBackupPrefix + turnName);
            if (turnText.IndexOf(TurnStatsMarker, StringComparison.Ordinal) >= 0)
            {
                if (!File.Exists(backupTurn))
                {
                    Log("对话统计文件已被修改但缺少原始备份: " + backupTurn);
                    SetStatus("缺少备份，安装中止。");
                    return;
                }
                turnText = File.ReadAllText(backupTurn, Encoding.UTF8);
                Log("检测到对话统计旧补丁，已从备份恢复原始文件后重新应用。");
            }
            else
            {
                File.Copy(turnFile, backupTurn, true);
                Log("已备份原始对话渲染文件: " + turnName);
            }
            int replyAttrIndex = turnText.IndexOf("\"data-native-chat-reply-actions\"", StringComparison.Ordinal);
            int childrenIndex = replyAttrIndex >= 0 ? turnText.IndexOf("children:[", replyAttrIndex, StringComparison.Ordinal) : -1;
            int childrenEnd = childrenIndex >= 0 ? turnText.IndexOf("]", childrenIndex, StringComparison.Ordinal) : -1;
            int funcStart = replyAttrIndex >= 0 ? turnText.LastIndexOf("function ", replyAttrIndex, StringComparison.Ordinal) : -1;
            if (replyAttrIndex < 0 || childrenIndex < 0 || childrenEnd < 0 || funcStart < 0 || childrenIndex - replyAttrIndex > 400)
            {
                Log("对话消息操作栏锚点已变化，需要更新补丁。");
                SetStatus("补丁不适用当前 Orca 版本。");
                return;
            }
            string funcHead = turnText.Substring(funcStart, replyAttrIndex - funcStart);
            Match propsMatch = Regex.Match(funcHead, "\\{markdown:[^}]*?messageId:([A-Za-z0-9_$]+),timestamp:([A-Za-z0-9_$]+)");
            string messageIdVar = propsMatch.Success ? propsMatch.Groups[1].Value : "r";
            string timestampVar = propsMatch.Success ? propsMatch.Groups[2].Value : "i";
            string childrenInner = turnText.Substring(childrenIndex + "children:[".Length, childrenEnd - childrenIndex - "children:[".Length);
            string childrenPatched = "children:[" + childrenInner + ",$.jsx(TpTurnStats,{timestamp:" + timestampVar + ",messageId:" + messageIdVar + "})]";
            string patchedTurn = turnText.Substring(0, childrenIndex) + childrenPatched + turnText.Substring(childrenEnd + 1);
            int turnExportIndex = patchedTurn.LastIndexOf("export{", StringComparison.Ordinal);
            if (turnExportIndex < 0)
            {
                Log("对话渲染文件导出锚点缺失，需要更新补丁。");
                SetStatus("补丁不适用当前 Orca 版本。");
                return;
            }
            patchedTurn = patchedTurn.Substring(0, turnExportIndex) + "\n" + turnStatsRendererSnippet + "\n" + patchedTurn.Substring(turnExportIndex);
            Log("已适配对话统计锚点: timestamp=" + timestampVar + ", messageId=" + messageIdVar);
            int patchedTurnSize = utf8NoBom.GetByteCount(patchedTurn);
            File.WriteAllText(turnFile, patchedTurn, utf8NoBom);

            // Rewrite app.asar header: mark main/preload unpacked and update StatusBar/Settings entry sizes.
            string mainOld = "\"size\":" + mainSize + ",\"offset\":\"" + mainOffset + "\"";
            string preloadOld = "\"size\":" + preloadSize + ",\"offset\":\"" + preloadOffset + "\"";
            if (CountOccurrences(headerStr, mainOld) != 1 || CountOccurrences(headerStr, preloadOld) != 1)
            {
                Log("app.asar 头部入口字段定位失败，需要更新补丁。");
                SetStatus("补丁不适用当前 Orca 版本。");
                return;
            }
            string newHeaderStr = headerStr.Replace(mainOld, "\"size\":" + patchedMainSize + ",\"unpacked\":true");
            newHeaderStr = newHeaderStr.Replace(preloadOld, "\"size\":" + patchedPreloadSize + ",\"unpacked\":true");

            try
            {
                ReplaceAsarEntrySize(ref newHeaderStr, statusName, patchedStatusSize);
                ReplaceAsarEntrySize(ref newHeaderStr, settingsName, patchedSettingsSize);
                ReplaceAsarEntrySize(ref newHeaderStr, turnName, patchedTurnSize);
            }
            catch (Exception ex)
            {
                Log(ex.Message);
                SetStatus("补丁不适用当前 Orca 版本。");
                return;
            }

            byte[] newHeaderBytes = utf8NoBom.GetBytes(newHeaderStr);
            if (newHeaderBytes.Length > headerJsonLen)
            {
                Log("新头部超过原头部长度（" + newHeaderBytes.Length + " > " + headerJsonLen + "），无法原位写入。");
                SetStatus("安装失败。");
                return;
            }
            Array.Clear(asar, 16, headerJsonLen);
            for (int i = 0; i < headerJsonLen; i++) asar[16 + i] = 0x20;
            Buffer.BlockCopy(newHeaderBytes, 0, asar, 16, newHeaderBytes.Length);
            File.WriteAllBytes(asarPath, asar);
            Log("已更新 app.asar 头部与 main/preload 桥接。");

            try
            {
                string self = Assembly.GetExecutingAssembly().Location;
                string manager = Path.Combine(localRoot, "OrcaTokenPlanUsage-Manager.exe");
                if (!string.IsNullOrEmpty(self) && File.Exists(self) &&
                    !string.Equals(Path.GetFullPath(self), Path.GetFullPath(manager), StringComparison.OrdinalIgnoreCase))
                {
                    File.Copy(self, manager, true);
                }
            }
            catch { }

            bool running = Process.GetProcessesByName("Orca").Length > 0;
            if (running)
            {
                Log("检测到 Orca 正在运行：请完全退出 Orca（包括托盘/所有窗口）后重新启动，新状态栏才会显示。");
            }
            else
            {
                Log("未检测到 Orca 正在运行，下次启动 Orca 即可看到新状态栏。");
            }
            Log("安装完成：左下角显示腾讯云额度组件；每条回复操作栏显示本轮 Token 与耗时。");
            Log("悬停或点击每条回复后的 Token 统计可查看 Token 构成、TPS、端到端耗时与模型/工具阶段耗时。");
            Log("凭据已与 pi 解耦：请在「设置 → AI 提供商账户 → 腾讯云」中填写 SecretId / SecretKey 并保存。");
            lastSuccess = true;
            SetStatus("安装完成：请重启 Orca 生效。");
        }

        private string ReadHeaderJson(string asarPath)
        {
            using (FileStream stream = File.OpenRead(asarPath))
            {
                byte[] prefix = new byte[16];
                if (stream.Read(prefix, 0, 16) != 16) throw new Exception("app.asar 头部不完整");
                int headerJsonLen = (int)BitConverter.ToUInt32(prefix, 12);
                byte[] headerBytes = new byte[headerJsonLen];
                if (stream.Read(headerBytes, 0, headerJsonLen) != headerJsonLen) throw new Exception("app.asar 头部读取失败");
                return Encoding.UTF8.GetString(headerBytes);
            }
        }

        private void DoRestore()
        {
            lastSuccess = false;
            SetStatus("正在查找 Orca 安装目录...");
            string orcaRoot = FindOrcaRoot();
            if (orcaRoot == null)
            {
                Log("未找到 Orca 安装目录。");
                SetStatus("未找到 Orca。");
                return;
            }
            Log("Orca 目录: " + orcaRoot);
            string resourcesDir = Path.Combine(orcaRoot, "resources");
            string asarPath = Path.Combine(resourcesDir, "app.asar");
            string unpackedDir = Path.Combine(resourcesDir, "app.asar.unpacked");
            string assetsDir = Path.Combine(unpackedDir, @"out\renderer\assets");
            string unpackedMain = Path.Combine(unpackedDir, @"out\main\index.js");
            string unpackedPreload = Path.Combine(unpackedDir, @"out\preload\index.js");
            string backupDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"OrcaTokenPlanUsage\backup");
            string backupAsar = Path.Combine(backupDir, "app.asar");

            try
            {
                string currentHeader = ReadHeaderJson(asarPath);
                if (IsAsarPatched(currentHeader))
                {
                    if (File.Exists(backupAsar))
                    {
                        File.Copy(backupAsar, asarPath, true);
                        Log("已还原 app.asar。");
                    }
                    else
                    {
                        Log("未找到 app.asar 备份，无法还原启动脚本。");
                    }
                }
                else
                {
                    Log("当前 app.asar 未被本补丁修改，跳过启动脚本还原。");
                }
                if (File.Exists(unpackedMain) && File.ReadAllText(unpackedMain, Encoding.UTF8).IndexOf(MainMarker, StringComparison.Ordinal) >= 0)
                {
                    File.Delete(unpackedMain);
                    Log("已移除补丁 main/index.js。");
                }
                if (File.Exists(unpackedPreload) && File.ReadAllText(unpackedPreload, Encoding.UTF8).IndexOf("ORCA_TOKENPLAN_PATCH", StringComparison.Ordinal) >= 0)
                {
                    File.Delete(unpackedPreload);
                    Log("已移除补丁 preload/index.js。");
                }
                if (Directory.Exists(backupDir))
                {
                    foreach (string backupStatus in Directory.GetFiles(backupDir, "StatusBar-*.js"))
                    {
                        string target = Path.Combine(assetsDir, Path.GetFileName(backupStatus));
                        if (File.Exists(target) && File.ReadAllText(target, Encoding.UTF8).IndexOf(WidgetMarker, StringComparison.Ordinal) >= 0)
                        {
                            File.Copy(backupStatus, target, true);
                            Log("已还原状态栏文件: " + Path.GetFileName(backupStatus));
                        }
                    }
                    foreach (string backupSettings in Directory.GetFiles(backupDir, SettingsBackupPrefix + "*.js"))
                    {
                        string originalName = Path.GetFileName(backupSettings).Substring(SettingsBackupPrefix.Length);
                        string target = Path.Combine(assetsDir, originalName);
                        if (File.Exists(target) && File.ReadAllText(target, Encoding.UTF8).IndexOf(SettingsMarker, StringComparison.Ordinal) >= 0)
                        {
                            File.Copy(backupSettings, target, true);
                            Log("已还原设置页文件: " + originalName);
                        }
                    }
                    foreach (string backupTurn in Directory.GetFiles(backupDir, TurnStatsBackupPrefix + "*.js"))
                    {
                        string originalName = Path.GetFileName(backupTurn).Substring(TurnStatsBackupPrefix.Length);
                        string target = Path.Combine(assetsDir, originalName);
                        if (File.Exists(target) && File.ReadAllText(target, Encoding.UTF8).IndexOf(TurnStatsMarker, StringComparison.Ordinal) >= 0)
                        {
                            File.Copy(backupTurn, target, true);
                            Log("已还原对话渲染文件: " + originalName);
                        }
                    }
                }
                if (Process.GetProcessesByName("Orca").Length > 0)
                {
                    Log("检测到 Orca 正在运行：请完全退出并重新启动 Orca 使还原生效。");
                }
                Log("还原完成。");
                lastSuccess = true;
                SetStatus("还原完成：请重启 Orca 生效。");
            }
            catch (Exception ex)
            {
                Log("还原失败: " + ex.Message);
                SetStatus("还原失败，请查看日志。");
            }
        }
    }

    static class Program
    {
        [STAThread]
        static int Main(string[] args)
        {
            bool silent = false;
            int action = 1;
            string orcaDir = null;
            for (int i = 0; i < args.Length; i++)
            {
                string arg = args[i];
                if (string.Equals(arg, "--silent-install", StringComparison.OrdinalIgnoreCase)) { silent = true; action = 1; }
                else if (string.Equals(arg, "--silent-restore", StringComparison.OrdinalIgnoreCase) || string.Equals(arg, "--silent-uninstall", StringComparison.OrdinalIgnoreCase)) { silent = true; action = 2; }
                else if (string.Equals(arg, "--orca", StringComparison.OrdinalIgnoreCase) && i + 1 < args.Length) { orcaDir = args[++i]; }
                else if (arg.StartsWith("--orca=", StringComparison.OrdinalIgnoreCase)) { orcaDir = arg.Substring("--orca=".Length); }
            }
            if (silent)
            {
                string root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "OrcaTokenPlanUsage");
                Directory.CreateDirectory(root);
                string logPath = Path.Combine(root, "core-install.log");
                try
                {
                    MainForm form = new MainForm(logPath, true, orcaDir);
                    form.RunSilent(action);
                    return form.LastSuccess ? 0 : 1;
                }
                catch (Exception ex)
                {
                    try { File.AppendAllText(logPath, "[" + DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + "] 未处理异常: " + ex.Message + Environment.NewLine, new UTF8Encoding(false)); } catch { }
                    return 1;
                }
            }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new MainForm(null, false, orcaDir));
            return 0;
        }
    }
}

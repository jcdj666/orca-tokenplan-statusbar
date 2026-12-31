#!/usr/bin/env node
// Reference runtime patcher: applies the compiled Tencent Token Plan status-bar patch to an
// installed Orca directory. The shipping installer re-implements the same steps in C#.
//
// Usage: node work/scripts/patch-orca-runtime.mjs --orca <OrcaDir> --backup <BackupDir> [--restore]
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDir = dirname(fileURLToPath(import.meta.url))
const workDir = join(scriptDir, '..')
const patchDir = join(workDir, 'patched')

const args = process.argv.slice(2)
function arg(name) {
  const index = args.indexOf(name)
  return index >= 0 ? args[index + 1] : undefined
}
const orcaDir = arg('--orca')
const backupDir = arg('--backup')
const restore = args.includes('--restore')
if (!orcaDir || !backupDir) {
  console.error('usage: patch-orca-runtime.mjs --orca <dir> --backup <dir> [--restore]')
  process.exit(2)
}

const resourcesDir = join(orcaDir, 'resources')
const asarPath = join(resourcesDir, 'app.asar')
const unpackedDir = join(resourcesDir, 'app.asar.unpacked')
const assetsDir = join(unpackedDir, 'out', 'renderer', 'assets')
const unpackedMain = join(unpackedDir, 'out', 'main', 'index.js')
const unpackedPreload = join(unpackedDir, 'out', 'preload', 'index.js')
const backupAsar = join(backupDir, 'app.asar')

function findStatusBarFile() {
  const files = readdirSync(assetsDir).filter((name) => /^StatusBar-.*\.js$/.test(name))
  for (const name of files) {
    const full = join(assetsDir, name)
    const text = readFileSync(full, 'utf8')
    if (text.includes('data-orca-status-bar')) return { name, full, text }
  }
  throw new Error('StatusBar asset not found')
}

function findTurnStatsFile() {
  const candidates = readdirSync(assetsDir).filter((n) => /^structured-agent-session-delivery-notices-.*\.js$/.test(n))
  const files = candidates.length > 0 ? candidates : readdirSync(assetsDir).filter((n) => n.endsWith('.js'))
  for (const name of files) {
    const full = join(assetsDir, name)
    const text = readFileSync(full, 'utf8')
    if (text.includes('data-native-chat-reply-actions') && text.includes('components.native-chat.scrollMessageToTop')) {
      return { name, full, text }
    }
  }
  throw new Error('Turn stats asset not found')
}

function findSettingsFile() {
  for (const name of readdirSync(assetsDir).filter((n) => n.endsWith('.js'))) {
    const full = join(assetsDir, name)
    const text = readFileSync(full, 'utf8')
    if (text.includes('DeepSeek API') && text.includes('Paste your DeepSeek API key')) {
      return { name, full, text }
    }
  }
  throw new Error('Settings asset not found')
}

if (restore) {
  if (existsSync(backupAsar)) copyFileSync(backupAsar, asarPath)
  for (const name of readdirSync(backupDir).filter((n) => /^StatusBar-.*\.js$/.test(n))) {
    copyFileSync(join(backupDir, name), join(assetsDir, name))
  }
  for (const name of readdirSync(backupDir).filter((n) => n.startsWith('settings-'))) {
    copyFileSync(join(backupDir, name), join(assetsDir, name.slice('settings-'.length)))
  }
  for (const name of readdirSync(backupDir).filter((n) => n.startsWith('turnstats-'))) {
    copyFileSync(join(backupDir, name), join(assetsDir, name.slice('turnstats-'.length)))
  }
  console.log('restored')
  process.exit(0)
}

mkdirSync(backupDir, { recursive: true })
const mainSnippet = readFileSync(join(patchDir, 'main-snippet.js'), 'utf8')
const preloadSnippet = readFileSync(join(patchDir, 'preload-snippet.js'), 'utf8')
const widgetSnippet = readFileSync(join(patchDir, 'renderer-snippet.js'), 'utf8')
const settingsSnippet = readFileSync(join(patchDir, 'settings-snippet.js'), 'utf8')
const turnStatsSnippet = readFileSync(join(patchDir, 'turnstats-snippet.js'), 'utf8')
const turnStatsRendererSnippet = readFileSync(join(patchDir, 'turnstats-renderer-snippet.js'), 'utf8')

// 1. Restore originals first when this installation was already patched.
const hadMainPatch = existsSync(unpackedMain) && readFileSync(unpackedMain, 'utf8').includes('ORCA_TOKENPLAN_PATCH')
if (hadMainPatch) {
  if (!existsSync(backupAsar)) throw new Error('app.asar is already patched but backup is missing')
  copyFileSync(backupAsar, asarPath)
  console.log('restored app.asar from backup before re-patching')
}

// 2. Patch app.asar: extract original main/preload from the archive, inject snippets, mark both
//    entries unpacked, write them under app.asar.unpacked and rewrite header in place.
if (!existsSync(backupAsar)) copyFileSync(asarPath, backupAsar)
const asar = readFileSync(asarPath)
const headerJsonLen = asar.readUInt32LE(12)
const headerPickleSize = asar.readUInt32LE(4)
const dataBase = 8 + headerPickleSize
const headerStr = asar.subarray(16, 16 + headerJsonLen).toString('utf8')
const header = JSON.parse(headerStr)
const mainEntry = header.files.out.files.main.files['index.js']
const preloadEntry = header.files.out.files.preload.files['index.js']
if (mainEntry.unpacked || preloadEntry.unpacked) {
  throw new Error('app.asar already has unpacked main/preload entries and no backup was restored')
}

const readEntry = (entry) => asar.subarray(dataBase + Number(entry.offset), dataBase + Number(entry.offset) + entry.size)
const originalMain = readEntry(mainEntry).toString('utf8')
const originalPreload = readEntry(preloadEntry).toString('utf8')

const mainAnchor = "module.exports = require('./main-runtime.js')"
if (originalMain.split(mainAnchor).length !== 2) throw new Error('main anchor not unique')
const patchedMain = originalMain.replace(mainAnchor, mainSnippet + '\n' + turnStatsSnippet + '\n' + mainAnchor)

const preloadAnchor = 'if(process.contextIsolated)try{e.contextBridge.exposeInMainWorld(`api`,'
const apiObjMatch = /exposeInMainWorld\(`api`,([A-Za-z0-9_$]+)/.exec(originalPreload)
if (originalPreload.split(preloadAnchor).length !== 2 || !apiObjMatch) throw new Error('preload anchor not unique')
const apiObj = apiObjMatch[1]
const patchedPreload = originalPreload.replace(
  preloadAnchor,
  preloadSnippet.replaceAll('__API_OBJ__', apiObj) + '\n' + preloadAnchor
)

mkdirSync(dirname(unpackedMain), { recursive: true })
mkdirSync(dirname(unpackedPreload), { recursive: true })
writeFileSync(unpackedMain, patchedMain, 'utf8')
writeFileSync(unpackedPreload, patchedPreload, 'utf8')


// 3. Prepare renderer StatusBar bundle (backup/restore, then patch in memory).
const statusBar = findStatusBarFile()
const backupStatus = join(backupDir, statusBar.name)
let patchedStatus
if (statusBar.text.includes('ORCA_TOKENPLAN_WIDGET_V1')) {
  if (!existsSync(backupStatus)) throw new Error('StatusBar is already patched but backup is missing')
  statusBar.text = readFileSync(backupStatus, 'utf8')
} else {
  copyFileSync(statusBar.full, backupStatus)
}
// Locate the status bar root element (data-orca-status-bar) and its direct children list,
// so the patch does not depend on minified variable names that change between Orca builds.
const statusBarAttrIndex = statusBar.text.indexOf('data-orca-status-bar')
const statusChildrenIndex =
  statusBarAttrIndex >= 0 ? statusBar.text.indexOf('children:[', statusBarAttrIndex) : -1
const statusChildrenEnd =
  statusChildrenIndex >= 0 ? statusBar.text.indexOf(']', statusChildrenIndex) : -1
if (
  statusBarAttrIndex < 0 ||
  statusChildrenIndex < 0 ||
  statusChildrenEnd < 0 ||
  statusChildrenIndex - statusBarAttrIndex > 800
) {
  throw new Error('StatusBar children anchor changed; update patch')
}
const statusChildrenAnchor = statusBar.text.slice(statusChildrenIndex, statusChildrenEnd + 1)
const exportIndex = statusBar.text.lastIndexOf('export{')
if (exportIndex < 0 || !/^export\{[A-Za-z0-9_$]+ as StatusBar\b/.test(statusBar.text.slice(exportIndex))) {
  throw new Error('StatusBar export anchor not found')
}
patchedStatus =
  statusBar.text.slice(0, exportIndex) + '\n' + widgetSnippet + '\n' + statusBar.text.slice(exportIndex)
patchedStatus = patchedStatus.replace(
  statusChildrenAnchor,
  statusChildrenAnchor.replace('children:[', 'children:[$.jsx(TpQuotaWidget,{}),')
)

// 4. Prepare renderer Settings bundle (Tencent Cloud credentials card).
const settings = findSettingsFile()
const backupSettings = join(backupDir, 'settings-' + settings.name)
let patchedSettings
if (settings.text.includes('ORCA_TOKENPLAN_PATCH v2')) {
  if (!existsSync(backupSettings)) throw new Error('Settings is already patched but backup is missing')
  settings.text = readFileSync(backupSettings, 'utf8')
} else {
  copyFileSync(settings.full, backupSettings)
}
patchedSettings = settings.text.trimEnd() + '\n' + settingsSnippet + '\n'

// 5. Prepare chat action-bar bundle (per-turn token/timing chip + popover).
const turnStats = findTurnStatsFile()
const backupTurn = join(backupDir, 'turnstats-' + turnStats.name)
let turnText = turnStats.text
if (turnText.includes('ORCA_TURNSTATS_PATCH_V1')) {
  if (!existsSync(backupTurn)) throw new Error('Turn stats is already patched but backup is missing')
  turnText = readFileSync(backupTurn, 'utf8')
} else {
  copyFileSync(turnStats.full, backupTurn)
}
const replyAttrIndex = turnText.indexOf('"data-native-chat-reply-actions"')
const childrenIndex = replyAttrIndex >= 0 ? turnText.indexOf('children:[', replyAttrIndex) : -1
const childrenEnd = childrenIndex >= 0 ? turnText.indexOf(']', childrenIndex) : -1
const funcStart = replyAttrIndex >= 0 ? turnText.lastIndexOf('function ', replyAttrIndex) : -1
if (replyAttrIndex < 0 || childrenIndex < 0 || childrenEnd < 0 || funcStart < 0 || childrenIndex - replyAttrIndex > 400) {
  throw new Error('Chat reply actions anchor changed; update patch')
}
const funcHead = turnText.slice(funcStart, replyAttrIndex)
const propsMatch = /\{markdown:[^}]*?messageId:([A-Za-z0-9_$]+),timestamp:([A-Za-z0-9_$]+)/.exec(funcHead)
const messageIdVar = propsMatch ? propsMatch[1] : 'r'
const timestampVar = propsMatch ? propsMatch[2] : 'i'
const childrenInner = turnText.slice(childrenIndex + 'children:['.length, childrenEnd)
const childrenPatched = 'children:[' + childrenInner + ',$.jsx(TpTurnStats,{timestamp:' + timestampVar + ',messageId:' + messageIdVar + '})]'
let patchedTurn = turnText.slice(0, childrenIndex) + childrenPatched + turnText.slice(childrenEnd + 1)
const turnExportIndex = patchedTurn.lastIndexOf('export{')
if (turnExportIndex < 0) throw new Error('Turn stats export anchor not found')
patchedTurn = patchedTurn.slice(0, turnExportIndex) + '\n' + turnStatsRendererSnippet + '\n' + patchedTurn.slice(turnExportIndex)
console.log('patched chat bundle anchors', timestampVar, messageIdVar)

let newHeaderStr = headerStr
const mainOld = `"size":${mainEntry.size},"offset":"${mainEntry.offset}"`
const preloadOld = `"size":${preloadEntry.size},"offset":"${preloadEntry.offset}"`
if (newHeaderStr.split(mainOld).length !== 2) throw new Error('main header entry not unique')
if (newHeaderStr.split(preloadOld).length !== 2) throw new Error('preload header entry not unique')
newHeaderStr = newHeaderStr.replace(mainOld, `"size":${Buffer.byteLength(patchedMain)},"unpacked":true`)
newHeaderStr = newHeaderStr.replace(preloadOld, `"size":${Buffer.byteLength(patchedPreload)},"unpacked":true`)

const statusBarEntry = header.files.out.files.renderer.files.assets.files[statusBar.name]
const statusOld = `"${statusBar.name}":{"size":${statusBarEntry.size},"unpacked":true`
if (newHeaderStr.split(statusOld).length !== 2) throw new Error('StatusBar header entry not unique')
newHeaderStr = newHeaderStr.replace(
  statusOld,
  `"${statusBar.name}":{"size":${Buffer.byteLength(patchedStatus)},"unpacked":true`
)

const settingsEntry = header.files.out.files.renderer.files.assets.files[settings.name]
const settingsOld = `"${settings.name}":{"size":${settingsEntry.size},"unpacked":true}`
if (newHeaderStr.split(settingsOld).length !== 2) {
  const settingsPacked = `"${settings.name}":{"size":${settingsEntry.size},"offset":"${settingsEntry.offset}"}`
  if (newHeaderStr.split(settingsPacked).length !== 2) throw new Error('Settings header entry not unique')
  newHeaderStr = newHeaderStr.replace(
    settingsPacked,
    `"${settings.name}":{"size":${Buffer.byteLength(patchedSettings)},"unpacked":true}`
  )
} else {
  newHeaderStr = newHeaderStr.replace(
    settingsOld,
    `"${settings.name}":{"size":${Buffer.byteLength(patchedSettings)},"unpacked":true}`
  )
}

const turnEntry = header.files.out.files.renderer.files.assets.files[turnStats.name]
const turnOld = `"${turnStats.name}":{"size":${turnEntry.size},"unpacked":true}`
if (newHeaderStr.split(turnOld).length !== 2) {
  const turnPacked = `"${turnStats.name}":{"size":${turnEntry.size},"offset":"${turnEntry.offset}"}`
  if (newHeaderStr.split(turnPacked).length !== 2) throw new Error('Turn stats header entry not unique')
  newHeaderStr = newHeaderStr.replace(
    turnPacked,
    `"${turnStats.name}":{"size":${Buffer.byteLength(patchedTurn)},"unpacked":true}`
  )
} else {
  newHeaderStr = newHeaderStr.replace(
    turnOld,
    `"${turnStats.name}":{"size":${Buffer.byteLength(patchedTurn)},"unpacked":true}`
  )
}

let newHeaderBuf = Buffer.from(newHeaderStr, 'utf8')
if (newHeaderBuf.length > headerJsonLen) {
  throw new Error(`new asar header is larger than original (${newHeaderBuf.length} > ${headerJsonLen})`)
}
if (newHeaderBuf.length < headerJsonLen) {
  const padded = Buffer.alloc(headerJsonLen, 0x20)
  newHeaderBuf.copy(padded)
  newHeaderBuf = padded
}
writeFileSync(asarPath, Buffer.concat([asar.subarray(0, 16), newHeaderBuf, asar.subarray(16 + headerJsonLen)]))
console.log('patched app.asar main/preload bridge')
writeFileSync(statusBar.full, patchedStatus, 'utf8')
console.log(`patched renderer ${statusBar.name} (${statusBar.text.length} -> ${patchedStatus.length} bytes)`)
writeFileSync(settings.full, patchedSettings, 'utf8')
console.log(`patched settings ${settings.name} (${settings.text.length} -> ${patchedSettings.length} bytes)`)
writeFileSync(turnStats.full, patchedTurn, 'utf8')
console.log(`patched chat turnstats ${turnStats.name} (${turnText.length} -> ${patchedTurn.length} bytes)`)

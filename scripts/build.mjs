#!/usr/bin/env node
// Build the Orca Token Plan status-bar UI patcher installer and portable package.
// Usage: node work/scripts/build.mjs
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDir = dirname(fileURLToPath(import.meta.url))
const workDir = resolve(scriptDir, '..')
const buildDir = join(workDir, 'build')
const outDir = join(workDir, 'output')
const installerDir = join(workDir, 'installer')
const patchDir = join(workDir, 'patched')
const sourcePatchDir = join(workDir, 'src')
const VERSION = '1.0.0'
const SETUP_NAME = `Orca-TokenPlan-UI-Setup-${VERSION}.exe`
const ZIP_NAME = `orca-tokenplan-ui-${VERSION}.zip`

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options })
  if (result.status !== 0) throw new Error(`${command} exited with ${result.status}`)
}

function powershell(command) {
  run('powershell.exe', ['-NoProfile', '-Command', command])
}

function zipFolder(sourceGlob, destination) {
  powershell(
    `Compress-Archive -Path '${sourceGlob.replace(/'/g, "''")}' -DestinationPath '${destination.replace(/'/g, "''")}' -Force`
  )
}

function sha256(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}

for (const dir of [buildDir]) {
  if (existsSync(dir)) rmSync(dir, { recursive: true, force: true })
}
mkdirSync(buildDir, { recursive: true })
mkdirSync(outDir, { recursive: true })

// 1. Compile the C# installer with the three injection snippets embedded as resources.
const csc = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe'
if (!existsSync(csc)) throw new Error('csc.exe not found; .NET Framework 4.x is required to build the installer')
const setupExe = join(outDir, SETUP_NAME)
run(csc, [
  '-nologo',
  '-codepage:65001',
  '-target:winexe',
  `-out:${setupExe}`,
  `-resource:${join(patchDir, 'main-snippet.js')},main-snippet.js`,
  `-resource:${join(patchDir, 'preload-snippet.js')},preload-snippet.js`,
  `-resource:${join(patchDir, 'renderer-snippet.js')},renderer-snippet.js`,
  `-resource:${join(patchDir, 'settings-snippet.js')},settings-snippet.js`,
  `-resource:${join(patchDir, 'turnstats-snippet.js')},turnstats-snippet.js`,
  `-resource:${join(patchDir, 'turnstats-renderer-snippet.js')},turnstats-renderer-snippet.js`,
  '-r:System.Windows.Forms.dll',
  '-r:System.Drawing.dll',
  join(installerDir, 'Installer.cs')
])
console.log(`Built installer: ${setupExe}`)

// 2. Validate snippet syntax before shipping.
for (const snippet of ['main-snippet.js', 'preload-snippet.js', 'renderer-snippet.js', 'settings-snippet.js', 'turnstats-snippet.js', 'turnstats-renderer-snippet.js']) {
  const file = join(patchDir, snippet)
  const temp = join(buildDir, `${snippet}.mjs`)
  copyFileSync(file, temp)
  const check = spawnSync(process.execPath, ['--check', temp], { stdio: 'inherit' })
  if (check.status !== 0) throw new Error(`snippet syntax check failed: ${snippet}`)
}
console.log('Snippet syntax checks: OK')

// 3. Assemble portable package.
const portableRoot = join(buildDir, 'portable', `orca-tokenplan-ui-${VERSION}`)
mkdirSync(portableRoot, { recursive: true })
copyFileSync(setupExe, join(portableRoot, SETUP_NAME))
copyFileSync(join(installerDir, 'README.md'), join(portableRoot, 'README.md'))
cpSync(patchDir, join(portableRoot, 'patched'), { recursive: true })
cpSync(sourcePatchDir, join(portableRoot, 'source'), { recursive: true })
copyFileSync(join(workDir, 'docs-source-patch.md'), join(portableRoot, 'source', 'README.md'))
copyFileSync(join(workDir, 'CHANGELOG.md'), join(portableRoot, 'CHANGELOG.md'))
mkdirSync(join(portableRoot, 'scripts'), { recursive: true })
copyFileSync(join(scriptDir, 'patch-orca-runtime.mjs'), join(portableRoot, 'scripts', 'patch-orca-runtime.mjs'))

const portableZip = join(outDir, ZIP_NAME)
zipFolder(join(portableRoot, '*'), portableZip)
console.log(`Built portable zip: ${portableZip}`)

// 4. Top-level README + checksums.
copyFileSync(join(installerDir, 'README.md'), join(outDir, 'README.md'))
const checksums = [setupExe, portableZip]
  .map((file) => `${sha256(file)}  ${file.split(/[\\/]/).pop()}`)
  .join('\n')
writeFileSync(join(outDir, 'SHA256SUMS.txt'), `${checksums}\n`, 'utf8')
console.log(`Wrote ${join(outDir, 'SHA256SUMS.txt')}`)

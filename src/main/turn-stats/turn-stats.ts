import { ipcMain } from 'electron'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/**
 * Per-turn Token / timing statistics for Orca native chat (pi sessions).
 *
 * Data source: pi's session transcript JSONL (`~/.pi/agent/sessions/**\/*.jsonl`), which records
 * every assistant message with `usage { input, output, cacheRead, cacheWrite, reasoning,
 * totalTokens }` and provider `durationMs`, plus each tool result's `durationMs` and timestamps.
 *
 * Orca's own journal DB intentionally does not persist per-message usage, so reading the pi
 * transcript from the main process is the most accurate source. The renderer only receives
 * aggregated numbers.
 */

type PiUsage = {
  input?: number
  output?: number
  cacheRead?: number
  cacheWrite?: number
  reasoning?: number
  totalTokens?: number
}

type PiRecord = {
  role: string
  timestamp: number | null
  durationMs: number | null
  model: string | null
  provider: string | null
  usage: PiUsage | null
  stopReason: string | null
  toolCallId: string | null
  toolName: string | null
}

export type TurnStats = {
  status: 'ok'
  startedAt: number | null
  endedAt: number | null
  durationMs: number
  model: string
  provider: string
  tokens: {
    input: number
    output: number
    cacheRead: number
    cacheWrite: number
    reasoning: number
    total: number
  }
  timing: { modelMs: number; toolMs: number; approvalMs: number; otherMs: number }
  counts: { modelCalls: number; toolCalls: number }
  tpsModel: number
  tpsEndToEnd: number
  fetchedAt: string
}

type FileInfo = { file: string; mtimeMs: number; size: number }
type FileCache = { mtimeMs: number; size: number; records: PiRecord[] }

const sessionsRoot = path.join(os.homedir(), '.pi', 'agent', 'sessions')
const fileCache = new Map<string, FileCache>()
const resultCache = new Map<number, TurnStats>()
let lastScanAt = 0
let sessionFiles: FileInfo[] = []

function walk(dir: string, out: string[]): void {
  let entries: fs.Dirent[]
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full, out)
    else if (entry.name.endsWith('.jsonl')) out.push(full)
  }
}

function scanFiles(force: boolean): FileInfo[] {
  const now = Date.now()
  if (!force && now - lastScanAt < 1500 && sessionFiles.length > 0) return sessionFiles
  const files: string[] = []
  walk(sessionsRoot, files)
  const stats: FileInfo[] = []
  for (const file of files) {
    try {
      const st = fs.statSync(file)
      stats.push({ file, mtimeMs: st.mtimeMs, size: st.size })
    } catch {
      // ignore disappearing files
    }
  }
  stats.sort((a, b) => b.mtimeMs - a.mtimeMs)
  sessionFiles = stats
  lastScanAt = now
  return sessionFiles
}

function parseRecord(obj: any): PiRecord | null {
  if (!obj || obj.type !== 'message' || !obj.message || typeof obj.message !== 'object') return null
  const m = obj.message as Record<string, any>
  const role = typeof m.role === 'string' ? m.role : ''
  if (!role) return null
  let timestamp: number | null = null
  if (typeof m.timestamp === 'number' && Number.isFinite(m.timestamp)) timestamp = m.timestamp
  else if (typeof obj.timestamp === 'string') {
    const parsed = Date.parse(obj.timestamp)
    if (Number.isFinite(parsed)) timestamp = parsed
  }
  return {
    role,
    timestamp,
    durationMs:
      typeof m.durationMs === 'number' && Number.isFinite(m.durationMs) && m.durationMs >= 0
        ? m.durationMs
        : null,
    model: typeof m.model === 'string' ? m.model : null,
    provider: typeof m.provider === 'string' ? m.provider : null,
    usage: m.usage && typeof m.usage === 'object' ? (m.usage as PiUsage) : null,
    stopReason: typeof m.stopReason === 'string' ? m.stopReason : null,
    toolCallId: typeof m.toolCallId === 'string' ? m.toolCallId : null,
    toolName: typeof m.toolName === 'string' ? m.toolName : null
  }
}

function loadFile(info: FileInfo): PiRecord[] {
  const cached = fileCache.get(info.file)
  if (cached && cached.mtimeMs === info.mtimeMs && cached.size === info.size) return cached.records
  const records: PiRecord[] = []
  try {
    for (const line of fs.readFileSync(info.file, 'utf8').split('\n')) {
      if (!line || line.trim().length === 0) continue
      try {
        const rec = parseRecord(JSON.parse(line))
        if (rec) records.push(rec)
      } catch {
        // skip malformed lines
      }
    }
  } catch {
    // unreadable file
  }
  fileCache.set(info.file, { mtimeMs: info.mtimeMs, size: info.size, records })
  return records
}

function computeTurn(records: PiRecord[], targetIndex: number): TurnStats {
  let userIndex = -1
  for (let i = targetIndex - 1; i >= 0; i--) {
    if (records[i].role === 'user') {
      userIndex = i
      break
    }
  }
  const startIndex = userIndex >= 0 ? userIndex : targetIndex
  const slice = records.slice(startIndex, targetIndex + 1)
  let input = 0
  let output = 0
  let cacheRead = 0
  let cacheWrite = 0
  let reasoning = 0
  let total = 0
  let modelMs = 0
  let toolMs = 0
  let modelCalls = 0
  let toolCalls = 0
  let model: string | null = null
  let provider: string | null = null
  // pi framework time boundaries: from the first assistant message's start to the last
  // assistant message's end. Excludes Orca -> pi prompt delivery / queueing latency.
  let piStart: number | null = null
  let piEnd: number | null = null
  for (const rec of slice) {
    if (rec.role === 'assistant') {
      modelCalls += 1
      if (rec.model) model = rec.model
      if (rec.provider) provider = rec.provider
      if (typeof rec.timestamp === 'number') {
        if (piStart === null) piStart = rec.timestamp
        const recEnd = rec.timestamp + (typeof rec.durationMs === 'number' ? rec.durationMs : 0)
        if (piEnd === null || recEnd > piEnd) piEnd = recEnd
      }
      if (typeof rec.durationMs === 'number') modelMs += rec.durationMs
      const u = rec.usage
      if (u) {
        input += Number(u.input) || 0
        output += Number(u.output) || 0
        cacheRead += Number(u.cacheRead) || 0
        cacheWrite += Number(u.cacheWrite) || 0
        reasoning += Number(u.reasoning) || 0
        total += Number(u.totalTokens) || 0
      }
    } else if (rec.role === 'toolResult') {
      toolCalls += 1
      if (typeof rec.durationMs === 'number') toolMs += rec.durationMs
    }
  }
  const durationMs = piStart != null && piEnd != null ? Math.max(0, piEnd - piStart) : modelMs + toolMs
  const approvalMs = 0
  const otherMs = Math.max(0, durationMs - modelMs - toolMs - approvalMs)
  const finalTotal = total > 0 ? total : input + output + cacheRead + cacheWrite
  return {
    status: 'ok',
    startedAt: piStart,
    endedAt: piEnd,
    durationMs,
    model: model ?? 'unknown',
    provider: provider ?? '',
    tokens: { input, output, cacheRead, cacheWrite, reasoning, total: finalTotal },
    timing: { modelMs, toolMs, approvalMs, otherMs },
    counts: { modelCalls, toolCalls },
    tpsModel: modelMs > 0 ? output / (modelMs / 1000) : 0,
    tpsEndToEnd: durationMs > 0 ? output / (durationMs / 1000) : 0,
    fetchedAt: new Date().toISOString()
  }
}

/** Orca row ids encode pi's own timestamp: `...message%253Ats%253A<ms>...assistant`. */
function resolveTimestamp(payload: unknown): number {
  if (typeof payload === 'number' && Number.isFinite(payload)) return payload
  if (!payload || typeof payload !== 'object') return NaN
  const { messageId, timestamp } = payload as { messageId?: string; timestamp?: number }
  if (typeof messageId === 'string' && messageId) {
    let decoded = messageId
    for (let i = 0; i < 2; i++) {
      try {
        decoded = decodeURIComponent(decoded)
      } catch {
        break
      }
    }
    const match = /(?:^|:)ts:(\d{10,})/.exec(decoded)
    if (match) return Number(match[1])
  }
  return typeof timestamp === 'number' && Number.isFinite(timestamp) ? timestamp : NaN
}

function findTurnStats(timestamp: number): TurnStats | { status: 'missing' } {
  if (!Number.isFinite(timestamp)) return { status: 'missing' }
  const cached = resultCache.get(timestamp)
  if (cached) return cached
  for (let pass = 0; pass < 2; pass++) {
    for (const info of scanFiles(pass > 0)) {
      const records = loadFile(info)
      for (let i = records.length - 1; i >= 0; i--) {
        const rec = records[i]
        if (rec.role === 'assistant' && rec.timestamp === timestamp) {
          const result = computeTurn(records, i)
          if (resultCache.size > 800) resultCache.clear()
          resultCache.set(timestamp, result)
          return result
        }
      }
    }
  }
  return { status: 'missing' }
}

export function registerTurnStatsIpc(): void {
  ipcMain.handle('turnstats:get', (_event, payload) => {
    try {
      return findTurnStats(resolveTimestamp(payload))
    } catch (error) {
      return {
        status: 'error',
        message: error instanceof Error ? error.message : String(error)
      }
    }
  })
}

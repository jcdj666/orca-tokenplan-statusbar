/* ORCA_TOKENPLAN_PATCH: per-turn token & timing stats IPC (source: src/main/turn-stats) */
;(() => {
  try {
    const { ipcMain } = require('electron')
    const fs = require('node:fs')
    const os = require('node:os')
    const path = require('node:path')

    const sessionsRoot = path.join(os.homedir(), '.pi', 'agent', 'sessions')
    /** @type {Map<string, {mtimeMs:number,size:number,records:any[]}>} */
    const fileCache = new Map()
    /** @type {Map<number, any>} */
    const resultCache = new Map()
    let lastScanAt = 0
    let sessionFiles = []

    function walk(dir, out) {
      let entries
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

    function scanFiles(force) {
      const now = Date.now()
      if (!force && now - lastScanAt < 1500 && sessionFiles.length > 0) return sessionFiles
      const files = []
      walk(sessionsRoot, files)
      const stats = []
      for (const file of files) {
        try {
          const st = fs.statSync(file)
          stats.push({ file, mtimeMs: st.mtimeMs, size: st.size })
        } catch {}
      }
      stats.sort((a, b) => b.mtimeMs - a.mtimeMs)
      sessionFiles = stats
      lastScanAt = now
      return sessionFiles
    }

    function parseRecord(obj) {
      if (!obj || obj.type !== 'message' || !obj.message) return null
      const m = obj.message
      const isObj = m && typeof m === 'object'
      if (!isObj) return null
      const role = typeof m.role === 'string' ? m.role : ''
      if (!role) return null
      let timestamp = null
      if (typeof m.timestamp === 'number' && Number.isFinite(m.timestamp)) timestamp = m.timestamp
      else if (typeof obj.timestamp === 'string') {
        const parsed = Date.parse(obj.timestamp)
        if (Number.isFinite(parsed)) timestamp = parsed
      }
      const usage = m.usage && typeof m.usage === 'object' ? m.usage : null
      return {
        role,
        timestamp,
        durationMs:
          typeof m.durationMs === 'number' && Number.isFinite(m.durationMs) && m.durationMs >= 0
            ? m.durationMs
            : null,
        model: typeof m.model === 'string' ? m.model : null,
        provider: typeof m.provider === 'string' ? m.provider : null,
        usage,
        stopReason: typeof m.stopReason === 'string' ? m.stopReason : null,
        toolCallId: typeof m.toolCallId === 'string' ? m.toolCallId : null,
        toolName: typeof m.toolName === 'string' ? m.toolName : null
      }
    }

    function loadFile(info) {
      const cached = fileCache.get(info.file)
      if (cached && cached.mtimeMs === info.mtimeMs && cached.size === info.size) return cached.records
      let records = []
      try {
        const text = fs.readFileSync(info.file, 'utf8')
        for (const line of text.split('\n')) {
          if (!line || line.trim().length === 0) continue
          let obj
          try {
            obj = JSON.parse(line)
          } catch {
            continue
          }
          const rec = parseRecord(obj)
          if (rec) records.push(rec)
        }
      } catch {
        records = []
      }
      fileCache.set(info.file, { mtimeMs: info.mtimeMs, size: info.size, records })
      return records
    }

    function computeTurn(records, targetIndex) {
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
      let model = null
      let provider = null
      /** pi 框架内的时间边界：从本轮第一条助手消息开始到最后一条助手消息结束。
       *  不含 Orca → pi 的发送/排队时间（user 消息到首条 assistant 之间）。 */
      let piStart = null
      let piEnd = null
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
      // 只统计 pi 框架内耗时；Orca 发送提示到 pi 的这段时间不计入。
      const durationMs = piStart != null && piEnd != null ? Math.max(0, piEnd - piStart) : modelMs + toolMs
      const approvalMs = 0
      const otherMs = Math.max(0, durationMs - modelMs - toolMs - approvalMs)
      const computedTotal = input + output + cacheRead + cacheWrite
      const finalTotal = total > 0 ? total : computedTotal
      return {
        status: 'ok',
        startedAt: piStart,
        endedAt: piEnd,
        durationMs,
        model: model || 'unknown',
        provider: provider || '',
        tokens: {
          input,
          output,
          cacheRead,
          cacheWrite,
          reasoning,
          total: finalTotal
        },
        timing: { modelMs, toolMs, approvalMs, otherMs },
        counts: { modelCalls, toolCalls },
        tpsModel: modelMs > 0 ? output / (modelMs / 1000) : 0,
        tpsEndToEnd: durationMs > 0 ? output / (durationMs / 1000) : 0,
        fetchedAt: new Date().toISOString()
      }
    }

    function findTurnStats(timestamp) {
      if (typeof timestamp !== 'number' || !Number.isFinite(timestamp)) {
        return { status: 'missing' }
      }
      if (resultCache.has(timestamp)) return resultCache.get(timestamp)
      for (let pass = 0; pass < 2; pass++) {
        const files = scanFiles(pass > 0)
        for (const info of files) {
          const records = loadFile(info)
          let targetIndex = -1
          for (let i = records.length - 1; i >= 0; i--) {
            const rec = records[i]
            if (rec.role === 'assistant' && rec.timestamp === timestamp) {
              targetIndex = i
              break
            }
          }
          if (targetIndex >= 0) {
            const result = computeTurn(records, targetIndex)
            if (resultCache.size > 800) resultCache.clear()
            resultCache.set(timestamp, result)
            return result
          }
        }
      }
      return { status: 'missing' }
    }

    function resolveTimestamp(payload) {
      if (typeof payload === 'number' && Number.isFinite(payload)) return payload
      if (!payload || typeof payload !== 'object') return NaN
      const messageId = typeof payload.messageId === 'string' ? payload.messageId : ''
      if (messageId) {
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
      return typeof payload.timestamp === 'number' && Number.isFinite(payload.timestamp)
        ? payload.timestamp
        : NaN
    }

    ipcMain.handle('turnstats:get', (_event, payload) => {
      try {
        return findTurnStats(resolveTimestamp(payload))
      } catch (error) {
        return {
          status: 'error',
          message: String(error && error.message ? error.message : error)
        }
      }
    })
  } catch (error) {
    try {
      require('electron').ipcMain.handle('turnstats:get', async () => ({
        status: 'error',
        message: 'Turn stats 桥接初始化失败: ' + String(error && error.message ? error.message : error)
      }))
    } catch {}
  }
})();

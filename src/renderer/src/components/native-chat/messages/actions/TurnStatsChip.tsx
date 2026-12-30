import React, { useCallback, useEffect, useRef, useState } from 'react'
import { vendorLogo } from './vendor-logos'

/**
 * Per-turn Token & timing chip rendered beside Orca's message action bar.
 * Source-level counterpart of `patched/turnstats-renderer-snippet.js`.
 *
 * Data comes from `window.api.turnStats({ timestamp, messageId })`, implemented in
 * `src/main/turn-stats/turn-stats.ts`. The message id encodes pi's assistant message timestamp
 * (`...message%253Ats%253A<ms>...assistant`), which is what the main process indexes.
 */

type TurnStats = {
  status: 'ok' | 'missing' | 'error'
  startedAt: number | null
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
}

const cache = new Map<number, TurnStats | null>()

const compact = (value: number): string => {
  const n = Math.max(0, Number(value) || 0)
  if (n >= 1e9) return `${(n / 1e9).toFixed(2).replace(/\.?0+$/, '')}B`
  if (n >= 1e6) return `${(n / 1e6).toFixed(2).replace(/\.?0+$/, '')}M`
  if (n >= 1e4) return `${(n / 1e3).toFixed(1).replace(/\.0$/, '')}K`
  return Math.round(n).toLocaleString('en-US')
}
const full = (value: number): string => Math.round(Number(value) || 0).toLocaleString('en-US')
const speed = (value: number): string => {
  const n = Number(value) || 0
  if (!Number.isFinite(n) || n <= 0) return '0.0'
  return n >= 1000 ? String(Math.round(n)) : n.toFixed(1)
}
const duration = (ms: number): string => {
  const n = Math.max(0, Number(ms) || 0)
  if (n < 1000) return `${Math.round(n)}毫秒`
  if (n < 10000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}秒`
  if (n < 60000) return `${Math.round(n / 1000)}秒`
  const total = Math.round(n / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return s > 0 ? `${m}分 ${s}秒` : `${m}分钟`
}

function derive(tokens: TurnStats['tokens']) {
  const input = Math.max(0, tokens.input || 0)
  const cacheRead = Math.max(0, tokens.cacheRead || 0)
  const cacheWrite = Math.max(0, tokens.cacheWrite || 0)
  const output = Math.max(0, tokens.output || 0)
  const reasoning = Math.min(Math.max(0, tokens.reasoning || 0), output)
  const textOutput = Math.max(0, output - reasoning)
  const inputTotal = input + cacheRead + cacheWrite
  return { input, cacheRead, cacheWrite, inputTotal, output, reasoning, textOutput, total: inputTotal + output }
}

function Legend({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums">
      <span className="size-[7px] rounded-full" style={{ background: color }} />
      {label}
      <span className="text-slate-400"> {value}</span>
    </span>
  )
}

function Popover({ data }: { data: TurnStats }) {
  const d = derive(data.tokens)
  const total = d.total || 1
  const inputTotal = d.inputTotal || 1
  const pct = (part: number, whole: number) => `${Math.max(0, Math.min(100, (part / whole) * 100))}%`
  const phases = [
    ['模型', data.timing.modelMs, '#5b8def'],
    ['工具', data.timing.toolMs, '#22c1c3'],
    ['审批', data.timing.approvalMs, '#f59e0b'],
    ['其他', data.timing.otherMs, '#94a3b8']
  ] as const
  const phaseTotal = Math.max(data.durationMs, 1)
  return (
    <div className="w-[348px] rounded-[14px] border border-black/10 bg-white p-4 text-xs text-slate-800 shadow-[0_18px_40px_rgba(15,23,42,.18)]">
      <div className="mb-3 flex items-center gap-2.5">
        {(() => {
          const logo = vendorLogo(data.provider, data.model)
          return (
            <div
              className={`flex size-[38px] shrink-0 items-center justify-center rounded-full border ${
                logo ? 'border-black/[0.08] bg-white' : 'border-0 bg-gradient-to-br from-indigo-500 via-violet-500 to-sky-400 text-white'
              }`}
              dangerouslySetInnerHTML={{ __html: logo || '✦' }}
            />
          )
        })()}
        <div className="min-w-0">
          <div className="truncate text-[13.5px] font-semibold text-slate-900">{data.model}</div>
          <div className="truncate text-[11.5px] text-slate-500">
            {[data.provider, data.startedAt ? new Date(data.startedAt).toLocaleString('zh-CN') : '']
              .filter(Boolean)
              .join(' · ')}
          </div>
        </div>
      </div>

      <div className="mb-1.5 flex justify-between text-slate-500">
        <span>Token 使用</span>
        <b className="text-slate-700">{full(d.total)} Tokens</b>
      </div>
      <div className="flex h-[9px] overflow-hidden rounded-full bg-slate-100">
        <span style={{ width: pct(d.inputTotal, total), background: '#4f8df7' }} />
        <span style={{ width: pct(d.textOutput, total), background: '#9254de' }} />
        <span style={{ width: pct(d.reasoning, total), background: '#e64db8' }} />
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1.5 text-[11.5px] text-slate-600">
        <Legend color="#4f8df7" label="输入" value={compact(d.inputTotal)} />
        <Legend color="#9254de" label="文本输出" value={compact(d.textOutput)} />
        <Legend color="#e64db8" label="推理" value={compact(d.reasoning)} />
      </div>

      <div className="mt-3">
        <div className="mb-1.5 flex justify-between text-slate-500">
          <span>输入构成</span>
          <b className="text-slate-700">{full(d.inputTotal)} Tokens</b>
        </div>
        <div className="flex h-[9px] overflow-hidden rounded-full bg-slate-100">
          <span style={{ width: pct(d.input, inputTotal), background: '#4f8df7' }} />
          <span style={{ width: pct(d.cacheRead, inputTotal), background: '#22c1c3' }} />
          <span style={{ width: pct(d.cacheWrite, inputTotal), background: '#f59e0b' }} />
        </div>
        <div className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1.5 text-[11.5px] text-slate-600">
          <Legend color="#4f8df7" label="未缓存" value={compact(d.input)} />
          <Legend color="#22c1c3" label="缓存读取" value={compact(d.cacheRead)} />
          <Legend color="#f59e0b" label="缓存写入" value={compact(d.cacheWrite)} />
        </div>
      </div>

      <div className="mt-3 space-y-1.5">
        {[
          ['模型生成 TPS', `${speed(data.tpsModel)} Token/秒`],
          ['端到端吞吐（pi）', `${speed(data.tpsEndToEnd)} Token/秒`],
          ['框架耗时（pi）', duration(data.durationMs)],
          ['输出 / 推理', `${compact(d.output)} / ${compact(d.reasoning)} Tokens`]
        ].map(([label, value]) => (
          <div key={label} className="flex justify-between text-slate-600">
            <span>{label}</span>
            <b className="font-semibold tabular-nums text-slate-900">{value}</b>
          </div>
        ))}
      </div>

      <div className="mt-3 space-y-2 border-t border-slate-100 pt-2.5">
        {phases.map(([label, ms, color]) => (
          <div key={label} className="flex items-center gap-2 text-[11.5px] text-slate-500">
            <span className="w-8 shrink-0">{label}</span>
            <span className="h-[7px] flex-1 overflow-hidden rounded-full bg-slate-100">
              <span
                className="block h-full rounded-full"
                style={{ width: `${Math.min(100, (ms / phaseTotal) * 100)}%`, background: color }}
              />
            </span>
            <span className="w-14 shrink-0 text-right tabular-nums">{duration(ms)}</span>
          </div>
        ))}
      </div>

      <div className="mt-2.5 flex justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-400">
        <span>
          模型调用 {data.counts.modelCalls} 次 · 工具调用 {data.counts.toolCalls} 次
        </span>
        <span>耗时仅统计 pi 框架内时间 · 点击可固定</span>
      </div>
    </div>
  )
}

export function TurnStatsChip({
  timestamp,
  messageId
}: {
  timestamp: number | null
  messageId?: string
}): React.JSX.Element | null {
  const [data, setData] = useState<TurnStats | null>(timestamp != null ? (cache.get(timestamp) ?? null) : null)
  const [open, setOpen] = useState(false)
  const anchorRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (timestamp == null || !Number.isFinite(timestamp)) return
    if (cache.has(timestamp)) {
      setData(cache.get(timestamp) ?? null)
      return
    }
    let alive = true
    const api = window.api?.turnStats
    if (typeof api !== 'function') return
    void Promise.resolve(api({ timestamp, messageId }))
      .then((result: TurnStats) => {
        if (!alive) return
        cache.set(timestamp, result?.status === 'ok' ? result : null)
        setData(result?.status === 'ok' ? result : null)
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [timestamp, messageId])

  const close = useCallback(() => setOpen(false), [])
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && close()
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open, close])

  if (timestamp == null || !Number.isFinite(timestamp) || !data) return null
  const d = derive(data.tokens)
  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        ref={anchorRef}
        type="button"
        className="inline-flex h-5 items-center gap-1.5 rounded-md px-1.5 text-[11px] tabular-nums text-muted-foreground transition-colors hover:bg-foreground/[0.07] hover:text-foreground"
        onClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
          setOpen((value) => !value)
        }}
      >
        <span className="size-[5px] rounded-full bg-gradient-to-br from-indigo-500 to-sky-400" />
        {compact(d.total)} Tokens · {speed(data.tpsModel)} Token/秒
      </button>
      {open ? (
        <div className="absolute bottom-full left-1/2 z-[90] mb-2 -translate-x-1/2">
          <Popover data={data} />
        </div>
      ) : null}
    </span>
  )
}

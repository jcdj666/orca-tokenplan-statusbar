import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

/**
 * Tencent Token Plan usage widget for Orca's bottom-left status bar.
 * Source-level counterpart of the compiled widget injected into StatusBar-*.js.
 */

const TENCENT_CLOUD_LOGO = (
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden focusable="false">
    <path
      d="M20.0483 17.1416C19.6945 17.4914 18.987 18.0161 17.7488 18.0161C17.2182 18.0161 16.5991 18.0161 16.3338 18.0161C15.98 18.0161 13.3268 18.0161 10.143 18.0161C12.4424 15.8298 14.3881 13.9932 14.565 13.8183C14.7419 13.6434 15.1841 13.2061 15.6263 12.8563C16.5107 12.0692 17.2182 11.9817 17.8373 11.9817C18.7217 11.9817 19.4292 12.3316 20.0483 12.8563C21.2864 13.9932 21.2864 16.0047 20.0483 17.1416ZM21.5518 11.457C20.6674 10.495 19.3408 9.88281 17.9257 9.88281C16.6875 9.88281 15.6263 10.3201 14.6534 11.0197C14.2997 11.3695 13.769 11.7194 13.3268 12.2441C12.9731 12.5939 5.36719 19.9401 5.36719 19.9401C5.80939 20.0276 6.34003 20.0276 6.78223 20.0276C7.22443 20.0276 16.0685 20.0276 16.4222 20.0276C17.1298 20.0276 17.6604 20.0276 18.191 19.9401C19.3408 19.8527 20.4905 19.4154 21.4633 18.5409C23.4975 16.6168 23.4975 13.381 21.5518 11.457Z"
      fill="#00A3FF"
    />
    <path
      d="M9.1701 10.9323C8.19726 10.2326 7.22442 9.88281 6.07469 9.88281C4.65965 9.88281 3.33304 10.495 2.44864 11.457C0.502952 13.4685 0.502952 16.6168 2.53708 18.6283C3.42148 19.4154 4.30589 19.8527 5.36717 19.9401L7.4013 18.0161C7.04754 18.0161 6.60533 18.0161 6.25157 18.0161C5.10185 17.9287 4.39433 17.5789 3.95212 17.1416C2.71396 15.9172 2.71396 13.9932 3.86368 12.7688C4.48277 12.1566 5.19029 11.8943 6.07469 11.8943C6.60533 11.8943 7.4013 11.9817 8.19726 12.7688C8.55102 13.1186 9.52386 13.8183 9.87763 14.1681H9.96607L11.2927 12.8563V12.7688C10.6736 12.1566 9.70075 11.3695 9.1701 10.9323Z"
      fill="#00C8DC"
    />
    <path
      d="M18.4564 8.74536C17.4836 6.12171 14.9188 4.28516 12.0003 4.28516C8.5511 4.28516 5.80945 6.82135 5.27881 9.96973C5.54413 9.96973 5.80945 9.88228 6.16321 9.88228C6.51697 9.88228 6.95917 9.96973 7.31294 9.96973C7.75514 7.78336 9.70082 6.20917 12.0003 6.20917C13.946 6.20917 15.6263 7.34608 16.4223 9.00773C16.4223 9.00773 16.5107 9.09518 16.5107 9.00773C17.1298 8.92027 17.8373 8.74536 18.4564 8.74536C18.4564 8.83282 18.4564 8.83282 18.4564 8.74536Z"
      fill="#006EFF"
    />
  </svg>
)

type QuotaResult = {
  seriesLabel?: string
  monthUsed: number
  monthTotal: number
  monthAvailable: number
  percent: number
  currentCycle?: number
  totalCycles?: number
  remainCycles?: number
  periodEndDate?: string
  inputTokens?: number
  outputTokens?: number
  cacheTokens?: number
}

type QuotaState =
  | { status: 'loading' }
  | { status: 'unconfigured'; message: string }
  | { status: 'error'; message: string }
  | { status: 'ok'; results: QuotaResult[]; fetchedAt: string; staleError?: string }

const fmt = (value: number): string => {
  if (!Number.isFinite(value)) return '-'
  if (Math.abs(value) >= 1000) return value.toFixed(2).replace(/\.00$/, '')
  return Number(value.toFixed(2)).toString()
}

const fmtTokens = (value: number): string => {
  const abs = Math.abs(value)
  if (abs < 1000) return String(Math.round(value))
  const units: [string, number][] = [
    ['T', 1e12],
    ['B', 1e9],
    ['M', 1e6],
    ['K', 1e3]
  ]
  for (const [unit, size] of units) {
    if (abs >= size) {
      const scaled = value / size
      return `${(scaled >= 100 ? scaled.toFixed(1) : scaled.toFixed(2)).replace(/\.?0+$/, '')}${unit}`
    }
  }
  return String(Math.round(value))
}

const fmtTime = (iso: string): string => {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso || '-'
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

async function loadQuota(force: boolean): Promise<QuotaState> {
  const api = window.api?.tokenplanQuota
  if (!api) throw new Error('缺少 tokenplanQuota 桥接')
  return (await api({ force })) as QuotaState
}

function TipRow({ label, value }: { label: string; value: string }): React.JSX.Element {
  return (
    <div className="flex justify-between gap-4 text-slate-500">
      <span>{label}</span>
      <b className="font-semibold tabular-nums text-slate-900">{value}</b>
    </div>
  )
}

export function TencentTokenPlanStatusSegment(): React.JSX.Element {
  const [quota, setQuota] = useState<QuotaState>({ status: 'loading' })
  const [busy, setBusy] = useState(false)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    const refresh = (force: boolean) =>
      loadQuota(force)
        .then((next) => alive.current && setQuota(next))
        .catch((error) =>
          alive.current && setQuota({ status: 'error', message: String(error?.message ?? error) })
        )
    void refresh(false)
    const timer = window.setInterval(() => void refresh(false), 30_000)
    return () => {
      alive.current = false
      window.clearInterval(timer)
    }
  }, [])

  const refresh = useCallback(() => {
    if (busy) return
    setBusy(true)
    loadQuota(true)
      .then((next) => alive.current && setQuota(next))
      .catch((error) =>
        alive.current && setQuota({ status: 'error', message: String(error?.message ?? error) })
      )
      .finally(() => alive.current && setBusy(false))
  }, [busy])

  const result = quota.status === 'ok' ? quota.results[0] : undefined
  const percent = result ? Math.max(0, Math.min(100, Number(result.percent) || 0)) : 0
  const tone = percent >= 90 ? 'danger' : percent >= 70 ? 'warning' : 'normal'

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={refresh}
          aria-label={
            result
              ? `腾讯云 Token Plan 已用 ${fmt(result.monthUsed)} / ${fmt(result.monthTotal)}，${percent.toFixed(2)}%`
              : '腾讯云 Token Plan'
          }
          className={`inline-flex h-[21px] shrink-0 items-center gap-1.5 rounded-full border border-border/70 bg-foreground/[0.035] px-1.5 text-xs transition-colors hover:bg-foreground/[0.07] ${busy ? 'opacity-90' : ''}`}
        >
          <span className="inline-flex size-[15px] shrink-0 items-center justify-center">{TENCENT_CLOUD_LOGO}</span>
          <span className="bg-gradient-to-r from-[#006EFF] to-[#00A3FF] bg-clip-text text-[11px] font-semibold text-transparent">
            腾讯云
          </span>
          {result ? (
            <>
              <span className="inline-flex items-baseline gap-0.5 text-[11px] tabular-nums">
                <span className="text-muted-foreground">已用</span>
                <span className="font-semibold">{fmt(result.monthUsed)}</span>
                <span className="text-muted-foreground/60">/</span>
                <span className="text-muted-foreground">{fmt(result.monthTotal)}</span>
              </span>
              <span className="relative h-[7px] w-24 overflow-hidden rounded-full bg-foreground/[0.12] shadow-[inset_0_1px_1.5px_rgba(0,0,0,0.12)]">
                <span
                  className={`relative block h-full rounded-full transition-[width] duration-500 ease-out ${
                    tone === 'danger'
                      ? 'bg-gradient-to-r from-[#DC2626] via-[#F43F5E] to-[#FB7185]'
                      : tone === 'warning'
                        ? 'bg-gradient-to-r from-[#D97706] via-[#F59E0B] to-[#FBBF24]'
                        : 'bg-gradient-to-r from-[#0052D9] via-[#00A3FF] to-[#22D3FF]'
                  }`}
                  style={{ width: `${percent}%`, minWidth: percent > 0 ? 4 : 0 }}
                />
              </span>
              <span
                className={`rounded-full px-1.5 text-[11px] font-semibold tabular-nums ${
                  tone === 'danger'
                    ? 'bg-red-500/15 text-red-600'
                    : tone === 'warning'
                      ? 'bg-amber-500/15 text-amber-700'
                      : 'bg-blue-500/10 text-[#006EFF]'
                }`}
              >
                {percent.toFixed(2)}%
              </span>
            </>
          ) : (
            <span className="text-[11px] text-muted-foreground">
              {quota.status === 'loading' ? '连接中…' : quota.status === 'unconfigured' ? '未配置凭据' : '查询失败'}
            </span>
          )}
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={8} className="border border-slate-200 bg-white px-3 py-2.5 text-slate-900 shadow-xl">
        {result && quota.status === 'ok' ? (
          <div className="flex min-w-[232px] flex-col gap-0.5 text-[11px] leading-relaxed">
            <div className="mb-0.5 flex items-center gap-1.5 text-xs font-semibold">
              <span className="inline-flex size-[15px] items-center justify-center">{TENCENT_CLOUD_LOGO}</span>
              腾讯云 Token Plan · {result.seriesLabel ?? '个人版'}
            </div>
            <TipRow label="当月已用" value={`${fmt(result.monthUsed)} / ${fmt(result.monthTotal)} 积分`} />
            <TipRow label="使用百分比" value={`${percent.toFixed(2)}%`} />
            <TipRow label="可用额度" value={`${fmt(result.monthAvailable)} 积分`} />
            {result.currentCycle != null && result.totalCycles != null ? (
              <TipRow
                label="周期进度"
                value={`${result.currentCycle}/${result.totalCycles}${result.remainCycles != null ? `（剩余 ${result.remainCycles}）` : ''}`}
              />
            ) : null}
            {result.periodEndDate ? <TipRow label="当前周期到期" value={result.periodEndDate} /> : null}
            {result.inputTokens != null || result.outputTokens != null || result.cacheTokens != null ? (
              <TipRow
                label="Token 用量"
                value={`输入 ${fmtTokens(result.inputTokens ?? 0)} / 输出 ${fmtTokens(result.outputTokens ?? 0)} / 缓存 ${fmtTokens(result.cacheTokens ?? 0)}`}
              />
            ) : null}
            <TipRow label="更新时间" value={fmtTime(quota.fetchedAt)} />
            {quota.staleError ? (
              <div className="mt-1 border-t border-border pt-1 text-destructive">
                刷新失败（显示上次结果）：{quota.staleError}
              </div>
            ) : null}
            <div className="mt-1 border-t border-border pt-1 text-muted-foreground">
              点击立即刷新 · 每 30 秒自动刷新
            </div>
          </div>
        ) : (
          <div className="flex max-w-72 flex-col gap-1 text-[11px]">
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <span className="inline-flex size-[15px] items-center justify-center">{TENCENT_CLOUD_LOGO}</span>
              腾讯云 Token Plan
            </div>
            <div>
              {quota.status === 'loading'
                ? '正在获取腾讯云 Token Plan 额度…'
                : quota.status === 'unconfigured'
                  ? quota.message
                  : `查询失败：${quota.status === 'error' ? quota.message : ''}`}
            </div>
            <div className="text-muted-foreground">
              凭据可配置在 ~/.pi/agent/auth.json 或 %LOCALAPPDATA%\OrcaTokenPlanUsage\credentials.json
            </div>
          </div>
        )}
      </TooltipContent>
    </Tooltip>
  )
}

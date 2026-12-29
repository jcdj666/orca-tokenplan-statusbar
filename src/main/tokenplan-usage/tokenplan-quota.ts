import { createHash, createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { IpcMain } from 'electron'

/**
 * Tencent Token Plan quota backend for Orca's main process.
 * Source-level counterpart of the snippet injected by the installer into out/main/index.js.
 *
 * Security: credentials stay in the main process. The renderer only asks for
 * normalized quota numbers through the `tokenplan:quota` IPC channel.
 */

const TC_HOST = 'tokenhub.tencentcloudapi.com'
const TC_SERVICE = 'tokenhub'
const TC_VERSION = '2026-03-22'
const SECRET_ID = 'TENCENTCLOUD_SECRET_ID'
const SECRET_KEY = 'TENCENTCLOUD_SECRET_KEY'
const SESSION_TOKEN = 'TENCENTCLOUD_SESSION_TOKEN'
const REGION = 'TENCENTCLOUD_REGION'
const DEFAULT_REGION = 'ap-guangzhou'

type CloudCredential = {
  secretId: string
  secretKey: string
  sessionToken?: string
  region: string
  source: string
}

export type QuotaResult = {
  ok: true
  series: 'common' | 'hy'
  seriesLabel: string
  productType: string
  monthUsed: number
  monthTotal: number
  monthAvailable: number
  percent: number
  currentCycle?: number
  totalCycles?: number
  remainCycles?: number
  periodEndDate?: string
  expireTime?: string
  inputTokens?: number
  outputTokens?: number
  cacheTokens?: number
  fetchedAt: string
}

export type QuotaResponse =
  | { status: 'ok'; results: QuotaResult[]; fetchedAt: string; source: string; staleError?: string }
  | { status: 'unconfigured'; message: string }
  | { status: 'error'; message: string }

type Raw = Record<string, any>

const clean = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

const readJson = (file: string): Raw | undefined => {
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'))
    return parsed && typeof parsed === 'object' ? (parsed as Raw) : undefined
  } catch {
    return undefined
  }
}

const num = (value: unknown): number => {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

function resolveCredentials(): CloudCredential | null {
  const envId = clean(process.env[SECRET_ID])
  const envKey = clean(process.env[SECRET_KEY])
  if (envId && envKey) {
    return {
      secretId: envId,
      secretKey: envKey,
      sessionToken: clean(process.env[SESSION_TOKEN]),
      region: clean(process.env[REGION]) ?? DEFAULT_REGION,
      source: 'environment'
    }
  }

  const agentDir = clean(process.env.PI_CODING_AGENT_DIR) ?? join(homedir(), '.pi', 'agent')
  const auth = readJson(join(agentDir, 'auth.json'))
  if (auth) {
    const candidates: Raw[] = []
    if (auth['tencent-tokenplan'] && typeof auth['tencent-tokenplan'] === 'object') {
      candidates.push(auth['tencent-tokenplan'] as Raw)
    }
    for (const [key, value] of Object.entries(auth)) {
      if (key === 'tencent-tokenplan') continue
      const entry = value as Raw
      if (entry && typeof entry === 'object' && entry.env && entry.env[SECRET_ID]) {
        candidates.push(entry)
      }
    }
    for (const entry of candidates) {
      const env = entry.env && typeof entry.env === 'object' ? (entry.env as Raw) : {}
      const secretId = clean(env[SECRET_ID]) ?? clean(entry.secretId)
      const secretKey = clean(env[SECRET_KEY]) ?? clean(entry.secretKey)
      if (!secretId || !secretKey) continue
      return {
        secretId,
        secretKey,
        sessionToken: clean(env[SESSION_TOKEN]) ?? clean(entry.secretToken),
        region: clean(env[REGION]) ?? DEFAULT_REGION,
        source: 'pi-auth'
      }
    }
  }

  const planConfig = readJson(join(agentDir, 'tokenplan.json'))
  if (planConfig) {
    const secretId = clean(planConfig.secretId)
    const secretKey = clean(planConfig.secretKey)
    if (secretId && secretKey) {
      return {
        secretId,
        secretKey,
        sessionToken: clean(planConfig.secretToken),
        region: clean(planConfig.region) ?? DEFAULT_REGION,
        source: 'pi-config'
      }
    }
  }

  const localDir = clean(process.env.LOCALAPPDATA) ?? join(homedir(), 'AppData', 'Local')
  const credentials = readJson(join(localDir, 'OrcaTokenPlanUsage', 'credentials.json'))
  if (credentials) {
    const secretId = clean(credentials.secretId)
    const secretKey = clean(credentials.secretKey)
    if (secretId && secretKey) {
      return {
        secretId,
        secretKey,
        sessionToken: clean(credentials.sessionToken),
        region: clean(credentials.region) ?? DEFAULT_REGION,
        source: 'credentials-file'
      }
    }
  }
  return null
}

const sha256Hex = (data: string): string => createHash('sha256').update(data).digest('hex')
const hmac = (key: Buffer | string, data: string): Buffer =>
  createHmac('sha256', key).update(data).digest()

async function callTokenHubApi(
  cred: CloudCredential,
  action: string,
  payload: Raw,
  timeoutMs = 15000
): Promise<Raw> {
  const body = JSON.stringify(payload)
  const timestamp = Math.floor(Date.now() / 1000)
  const date = new Date(timestamp * 1000).toISOString().slice(0, 10)
  const contentType = 'application/json; charset=utf-8'
  const canonicalHeaders =
    `content-type:${contentType}\nhost:${TC_HOST}\nx-tc-action:${action.toLowerCase()}\n`
  const signedHeaders = 'content-type;host;x-tc-action'
  const canonicalRequest = [
    'POST',
    '/',
    '',
    canonicalHeaders,
    signedHeaders,
    sha256Hex(body)
  ].join('\n')
  const credentialScope = `${date}/${TC_SERVICE}/tc3_request`
  const stringToSign = [
    'TC3-HMAC-SHA256',
    String(timestamp),
    credentialScope,
    sha256Hex(canonicalRequest)
  ].join('\n')
  const secretDate = hmac(`TC3${cred.secretKey}`, date)
  const secretService = hmac(secretDate, TC_SERVICE)
  const secretSigning = hmac(secretService, 'tc3_request')
  const signature = createHmac('sha256', secretSigning).update(stringToSign).digest('hex')
  const authorization =
    `TC3-HMAC-SHA256 Credential=${cred.secretId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`
  const headers: Record<string, string> = {
    Authorization: authorization,
    'Content-Type': contentType,
    'X-TC-Action': action,
    'X-TC-Timestamp': String(timestamp),
    'X-TC-Version': TC_VERSION,
    'X-TC-Region': cred.region
  }
  if (cred.sessionToken) headers['X-TC-Token'] = cred.sessionToken
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(`https://${TC_HOST}/`, {
      method: 'POST',
      headers,
      body,
      signal: controller.signal
    })
    const text = await response.text()
    let json: Raw
    try {
      json = JSON.parse(text) as Raw
    } catch {
      throw new Error(`腾讯云 API 返回非 JSON（HTTP ${response.status}）`)
    }
    if (json.Response?.Error) {
      const err = json.Response.Error
      throw new Error(`腾讯云 API 错误 ${err.Code ?? ''}: ${err.Message ?? '未知错误'}`)
    }
    if (!response.ok) throw new Error(`腾讯云 API HTTP ${response.status}`)
    return (json.Response ?? {}) as Raw
  } finally {
    clearTimeout(timeout)
  }
}

function buildQuotaResult(
  productType: string,
  pkg: Raw,
  fetchedAt: string
): QuotaResult | undefined {
  const status = String(pkg.PackageStatus ?? '')
  if (!status || status.toLowerCase() === 'unpurchased') return undefined
  const cycleCredits = num(pkg.CycleCredits)
  const totalCredits = num(pkg.TotalCredits)
  const total = cycleCredits > 0 ? cycleCredits : totalCredits
  const usedRaw = num(pkg.TotalUsed)
  const used = total > 0 ? Math.min(Math.max(usedRaw, 0), total) : Math.max(usedRaw, 0)
  const available = Math.max(total - used, 0)
  const percent = total > 0 ? Math.min(Math.max((used / total) * 100, 0), 100) : 0
  const series: 'common' | 'hy' = productType === 'personal-hunyuan' ? 'hy' : 'common'
  const result: QuotaResult = {
    ok: true,
    series,
    seriesLabel: series === 'hy' ? 'Hy Token Plan' : '通用 Token Plan',
    productType,
    monthUsed: used,
    monthTotal: total,
    monthAvailable: available,
    percent,
    fetchedAt
  }
  if (typeof pkg.CurrentCycle === 'number') result.currentCycle = pkg.CurrentCycle
  if (typeof pkg.TotalCycles === 'number') result.totalCycles = pkg.TotalCycles
  if (typeof pkg.RemainCycles === 'number') result.remainCycles = pkg.RemainCycles
  if (pkg.PeriodEndDate) result.periodEndDate = String(pkg.PeriodEndDate)
  if (pkg.ExpireTime) result.expireTime = String(pkg.ExpireTime)
  if (pkg.InputToken != null || pkg.OutputToken != null || pkg.CacheToken != null) {
    result.inputTokens = num(pkg.InputToken)
    result.outputTokens = num(pkg.OutputToken)
    result.cacheTokens = num(pkg.CacheToken)
  }
  return result
}

async function fetchQuota(cred: CloudCredential): Promise<{ results: QuotaResult[]; fetchedAt: string }> {
  const fetchedAt = new Date().toISOString()
  const results: QuotaResult[] = []
  const errors: string[] = []
  for (const productType of ['personal', 'personal-hunyuan']) {
    try {
      const pkg = await callTokenHubApi(cred, 'DescribeTokenPlanPersonalPackage', {
        ProductType: productType
      })
      const result = buildQuotaResult(productType, pkg, fetchedAt)
      if (result) results.push(result)
    } catch (error) {
      errors.push(`${productType}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  if (results.length === 0) {
    if (errors.length > 0) throw new Error(errors.join('\n'))
    throw new Error('未查询到可用额度（该腾讯云账号下没有已购买的 Token Plan 个人版套餐）')
  }
  return { results, fetchedAt }
}

/** Register the IPC handler from src/main/index.ts: registerTokenPlanQuotaIpc(ipcMain). */
export function registerTokenPlanQuotaIpc(ipcMain: IpcMain): void {
  let cache: Extract<QuotaResponse, { status: 'ok' }> | null = null
  let cachedAt = 0
  let inFlight: Promise<QuotaResponse> | null = null

  ipcMain.handle('tokenplan:quota', async (_event, options?: { force?: boolean }) => {
    const force = Boolean(options?.force)
    const cred = resolveCredentials()
    if (!cred) {
      return {
        status: 'unconfigured',
        message:
          '未找到腾讯云 SecretId / SecretKey。可配置 ~/.pi/agent/auth.json（tencent-tokenplan 的 env），或 %LOCALAPPDATA%\\OrcaTokenPlanUsage\\credentials.json。'
      } satisfies QuotaResponse
    }
    const now = Date.now()
    if (!force && cache && now - cachedAt < 5000) return cache
    if (!inFlight) {
      inFlight = fetchQuota(cred)
        .then((data): QuotaResponse => {
          const payload = {
            status: 'ok' as const,
            results: data.results,
            fetchedAt: data.fetchedAt,
            source: cred.source
          }
          cache = payload
          cachedAt = Date.now()
          return payload
        })
        .finally(() => {
          inFlight = null
        })
    }
    try {
      return await inFlight
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      if (cache) return { ...cache, staleError: message }
      return { status: 'error', message } satisfies QuotaResponse
    }
  })
}

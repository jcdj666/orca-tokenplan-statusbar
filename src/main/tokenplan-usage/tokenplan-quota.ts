import { createHash, createHmac } from 'node:crypto'
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { IpcMain } from 'electron'

/**
 * Tencent Token Plan quota backend for Orca's main process.
 * Source-level counterpart of the snippet injected by the installer into out/main/index.js.
 *
 * Security: credentials are stored by Orca itself (%LOCALAPPDATA%\OrcaTokenPlanUsage\credentials.json),
 * completely decoupled from pi config files. They stay in the main process; the renderer
 * only asks for normalized quota numbers and masked credential status over IPC.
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

const localDir = (): string =>
  clean(process.env.LOCALAPPDATA) ?? join(homedir(), 'AppData', 'Local')

const credentialsFile = (): string =>
  join(localDir(), 'OrcaTokenPlanUsage', 'credentials.json')

/** Orca 设置页保存的凭据（唯一持久化来源，与 pi 配置文件完全解耦）。 */
function resolveCredentials(): CloudCredential | null {
  const credentials = readJson(credentialsFile())
  if (credentials) {
    const secretId = clean(credentials.secretId)
    const secretKey = clean(credentials.secretKey)
    if (secretId && secretKey) {
      return {
        secretId,
        secretKey,
        sessionToken: clean(credentials.sessionToken),
        region: clean(credentials.region) ?? DEFAULT_REGION,
        source: 'orca-settings'
      }
    }
  }

  // 环境变量作为高级用户的可选覆盖，不读取 ~/.pi/agent 下的任何文件。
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
  return null
}

export type CredentialsStatus = {
  configured: boolean
  secretIdMasked?: string
  region: string
  source: string | null
}

const maskSecretId = (value: string): string =>
  value.length <= 8 ? `${value.slice(0, 2)}***` : `${value.slice(0, 4)}***${value.slice(-4)}`

function getCredentialsStatus(): CredentialsStatus {
  const cred = resolveCredentials()
  if (!cred) return { configured: false, region: DEFAULT_REGION, source: null }
  return {
    configured: true,
    secretIdMasked: maskSecretId(cred.secretId),
    region: cred.region,
    source: cred.source
  }
}

function saveCredentials(input: unknown): CredentialsStatus {
  const payload = (input ?? {}) as Raw
  const secretId = clean(payload.secretId)
  const secretKey = clean(payload.secretKey)
  if (!secretId || !secretKey) throw new Error('请填写 SecretId 和 SecretKey')
  const file = credentialsFile()
  mkdirSync(join(file, '..'), { recursive: true })
  const stored = {
    secretId,
    secretKey,
    region: clean(payload.region) ?? DEFAULT_REGION
  }
  writeFileSync(file, JSON.stringify(stored, null, 2), { mode: 0o600, encoding: 'utf8' })
  return getCredentialsStatus()
}

function clearCredentials(): CredentialsStatus {
  try {
    unlinkSync(credentialsFile())
  } catch (error) {
    if ((error as { code?: string })?.code !== 'ENOENT') throw error
  }
  return getCredentialsStatus()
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

  const invalidateCache = (): void => {
    cache = null
    cachedAt = 0
  }

  ipcMain.handle('tokenplan:credentials:get', () => getCredentialsStatus())

  ipcMain.handle('tokenplan:credentials:save', (_event, payload: unknown) => {
    const status = saveCredentials(payload)
    invalidateCache()
    return status
  })

  ipcMain.handle('tokenplan:credentials:clear', () => {
    const status = clearCredentials()
    invalidateCache()
    return status
  })

  ipcMain.handle('tokenplan:quota', async (_event, options?: { force?: boolean }) => {
    const force = Boolean(options?.force)
    const cred = resolveCredentials()
    if (!cred) {
      return {
        status: 'unconfigured',
        message:
          '未找到腾讯云 SecretId / SecretKey。请在「设置 → AI 提供商账户 → 腾讯云」中填写并保存。'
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

/* === ORCA_TOKENPLAN_PATCH v1: Tencent Token Plan quota IPC (source: src/main/tokenplan-usage) === */
;(() => {
  try {
    const electron = require('electron')
    const { ipcMain } = electron
    const fs = require('node:fs')
    const os = require('node:os')
    const path = require('node:path')
    const crypto = require('node:crypto')

    const TC_HOST = 'tokenhub.tencentcloudapi.com'
    const TC_SERVICE = 'tokenhub'
    const TC_VERSION = '2026-03-22'
    const SECRET_ID = 'TENCENTCLOUD_SECRET_ID'
    const SECRET_KEY = 'TENCENTCLOUD_SECRET_KEY'
    const SESSION_TOKEN = 'TENCENTCLOUD_SESSION_TOKEN'
    const REGION = 'TENCENTCLOUD_REGION'
    const DEFAULT_REGION = 'ap-guangzhou'

    const clean = (value) => {
      if (typeof value !== 'string') return undefined
      const trimmed = value.trim()
      return trimmed.length > 0 ? trimmed : undefined
    }

    const readJson = (file) => {
      try {
        return JSON.parse(fs.readFileSync(file, 'utf8'))
      } catch {
        return undefined
      }
    }

    const num = (value) => {
      const n = Number(value)
      return Number.isFinite(n) ? n : 0
    }

    const fmtNum = (value) => {
      if (!Number.isFinite(value)) return '-'
      if (Math.abs(value) >= 1000) return value.toFixed(2).replace(/\.00$/, '')
      return Number(value.toFixed(2)).toString()
    }

    const localDir = () =>
      clean(process.env.LOCALAPPDATA) || path.join(os.homedir(), 'AppData', 'Local')
    const credentialsFile = () =>
      path.join(localDir(), 'OrcaTokenPlanUsage', 'credentials.json')

    // ---------------------------------------------------------------------
    // 凭据加密存储（Electron safeStorage：Windows 下为 DPAPI，按当前 Windows 用户加密）
    // 文件仍为 %LOCALAPPDATA%\OrcaTokenPlanUsage\credentials.json，但内容为密文：
    //   { "version": 2, "encrypted": true, "algorithm": "electron-safeStorage", "data": "<base64>" }
    // ---------------------------------------------------------------------
    let credentialsReadError = null
    let credentialsEncrypted = false

    const safeStorageApi = () => {
      try {
        const electron = require('electron')
        return electron && electron.safeStorage ? electron.safeStorage : null
      } catch {
        return null
      }
    }

    const encryptionAvailable = () => {
      const ss = safeStorageApi()
      if (!ss) return false
      try {
        return typeof ss.isEncryptionAvailable === 'function'
          ? ss.isEncryptionAvailable()
          : typeof ss.encryptString === 'function'
      } catch {
        return false
      }
    }

    const isEncryptedRecord = (record) =>
      Boolean(record && record.encrypted === true && typeof record.data === 'string')

    function encryptCredentialsRecord(payload) {
      const ss = safeStorageApi()
      if (!ss || typeof ss.encryptString !== 'function' || !encryptionAvailable()) {
        throw new Error('系统加密不可用（Electron safeStorage），无法保存腾讯云凭据')
      }
      const cipher = ss.encryptString(JSON.stringify(payload))
      return {
        version: 2,
        encrypted: true,
        algorithm: 'electron-safeStorage',
        data: Buffer.from(cipher).toString('base64')
      }
    }

    function decryptCredentialsRecord(record) {
      const ss = safeStorageApi()
      if (!ss || typeof ss.decryptString !== 'function') {
        throw new Error('系统加密不可用（Electron safeStorage）')
      }
      const plain = ss.decryptString(Buffer.from(record.data, 'base64'))
      const parsed = JSON.parse(plain)
      if (!parsed || typeof parsed !== 'object') throw new Error('凭据内容格式无效')
      return parsed
    }

    function writeEncryptedCredentials(payload) {
      const file = credentialsFile()
      fs.mkdirSync(path.dirname(file), { recursive: true })
      const record = encryptCredentialsRecord(payload)
      fs.writeFileSync(file, JSON.stringify(record, null, 2), { mode: 0o600, encoding: 'utf8' })
    }

    /** 读取凭据文件：支持新版密文与旧版明文，旧版明文会在加密可用时自动迁移为密文。 */
    function readStoredCredentials() {
      const raw = readJson(credentialsFile())
      if (!raw || typeof raw !== 'object') return { state: 'missing' }
      if (isEncryptedRecord(raw)) {
        try {
          return { state: 'ok', data: decryptCredentialsRecord(raw), encrypted: true }
        } catch (error) {
          return {
            state: 'error',
            error: '已保存的腾讯云凭据无法解密（可能已更换 Windows 用户或系统密钥环），请在「设置 → AI 提供商账户 → 腾讯云」中重新填写。'
          }
        }
      }
      // 旧版明文文件（secretId/secretKey 直接暴露）：返回数据，并在可能时立即迁移为密文。
      return { state: 'ok', data: raw, encrypted: false, legacy: true }
    }

    /** Orca 设置页保存的凭据（唯一持久化来源，与 pi 配置文件完全解耦）。 */
    function resolveCredentials() {
      credentialsReadError = null
      credentialsEncrypted = false
      const stored = readStoredCredentials()
      if (stored.state === 'error') {
        credentialsReadError = stored.error
        return null
      }
      if (stored.state === 'ok') {
        const credentials = stored.data || {}
        const secretId = clean(credentials.secretId)
        const secretKey = clean(credentials.secretKey)
        if (secretId && secretKey) {
          const region = clean(credentials.region) || DEFAULT_REGION
          const sessionToken = clean(credentials.sessionToken)
          if (stored.legacy && encryptionAvailable()) {
            try {
              writeEncryptedCredentials({ secretId, secretKey, region, ...(sessionToken ? { sessionToken } : {}) })
              credentialsEncrypted = true
            } catch {
              // 迁移失败不影响本次读取，下次再试
            }
          } else {
            credentialsEncrypted = stored.encrypted === true
          }
          return {
            secretId,
            secretKey,
            sessionToken,
            region,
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
          region: clean(process.env[REGION]) || DEFAULT_REGION,
          source: 'environment'
        }
      }
      return null
    }

    const maskSecretId = (value) => value.length <= 8
      ? value.slice(0, 2) + '***'
      : value.slice(0, 4) + '***' + value.slice(-4)

    function getCredentialsStatus() {
      const cred = resolveCredentials()
      if (!cred) {
        return {
          configured: false,
          region: DEFAULT_REGION,
          source: null,
          ...(credentialsReadError ? { error: credentialsReadError } : {})
        }
      }
      return {
        configured: true,
        secretIdMasked: maskSecretId(cred.secretId),
        region: cred.region,
        source: cred.source,
        encrypted: credentialsEncrypted
      }
    }

    function saveCredentials(input) {
      const payload = input && typeof input === 'object' ? input : {}
      const secretId = clean(payload.secretId)
      const secretKey = clean(payload.secretKey)
      if (!secretId || !secretKey) throw new Error('请填写 SecretId 和 SecretKey')
      const stored = {
        secretId,
        secretKey,
        region: clean(payload.region) || DEFAULT_REGION
      }
      const sessionToken = clean(payload.sessionToken)
      if (sessionToken) stored.sessionToken = sessionToken
      writeEncryptedCredentials(stored)
      return getCredentialsStatus()
    }

    function clearCredentials() {
      try {
        fs.unlinkSync(credentialsFile())
      } catch (error) {
        if (!error || error.code !== 'ENOENT') throw error
      }
      return getCredentialsStatus()
    }

    const sha256Hex = (data) => crypto.createHash('sha256').update(data).digest('hex')
    const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest()

    async function callTokenHubApi(cred, action, payload, timeoutMs = 15000) {
      const body = JSON.stringify(payload)
      const timestamp = Math.floor(Date.now() / 1000)
      const date = new Date(timestamp * 1000).toISOString().slice(0, 10)
      const contentType = 'application/json; charset=utf-8'
      const canonicalHeaders =
        'content-type:' + contentType + '\n' + 'host:' + TC_HOST + '\n' + 'x-tc-action:' + action.toLowerCase() + '\n'
      const signedHeaders = 'content-type;host;x-tc-action'
      const canonicalRequest = ['POST', '/', '', canonicalHeaders, signedHeaders, sha256Hex(body)].join('\n')
      const credentialScope = date + '/' + TC_SERVICE + '/tc3_request'
      const stringToSign = [
        'TC3-HMAC-SHA256',
        String(timestamp),
        credentialScope,
        sha256Hex(canonicalRequest)
      ].join('\n')
      const secretDate = hmac('TC3' + cred.secretKey, date)
      const secretService = hmac(secretDate, TC_SERVICE)
      const secretSigning = hmac(secretService, 'tc3_request')
      const signature = crypto.createHmac('sha256', secretSigning).update(stringToSign).digest('hex')
      const authorization =
        'TC3-HMAC-SHA256 Credential=' + cred.secretId + '/' + credentialScope +
        ', SignedHeaders=' + signedHeaders + ', Signature=' + signature
      const headers = {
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
        const doFetch = typeof fetch === 'function' ? fetch : electron.net.fetch
        const response = await doFetch('https://' + TC_HOST + '/', {
          method: 'POST',
          headers,
          body,
          signal: controller.signal
        })
        const text = await response.text()
        let json
        try {
          json = JSON.parse(text)
        } catch {
          throw new Error('腾讯云 API 返回非 JSON（HTTP ' + response.status + '）: ' + text.slice(0, 200))
        }
        if (json.Response && json.Response.Error) {
          const err = json.Response.Error
          throw new Error('腾讯云 API 错误 ' + (err.Code || '') + ': ' + (err.Message || '未知错误'))
        }
        if (!response.ok) throw new Error('腾讯云 API HTTP ' + response.status + ': ' + text.slice(0, 200))
        return json.Response || {}
      } finally {
        clearTimeout(timeout)
      }
    }

    function buildQuotaResult(productType, pkg, fetchedAt) {
      const status = String(pkg.PackageStatus || '')
      if (!status || status.toLowerCase() === 'unpurchased') return undefined
      const cycleCredits = num(pkg.CycleCredits)
      const totalCredits = num(pkg.TotalCredits)
      const total = cycleCredits > 0 ? cycleCredits : totalCredits
      const usedRaw = num(pkg.TotalUsed)
      const used = total > 0 ? Math.min(Math.max(usedRaw, 0), total) : Math.max(usedRaw, 0)
      const available = Math.max(total - used, 0)
      const percent = total > 0 ? Math.min(Math.max((used / total) * 100, 0), 100) : 0
      const series = productType === 'personal-hunyuan' ? 'hy' : 'common'
      const result = {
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
      if (pkg.CurrentCycle != null && typeof pkg.CurrentCycle === 'number') result.currentCycle = pkg.CurrentCycle
      if (pkg.TotalCycles != null && typeof pkg.TotalCycles === 'number') result.totalCycles = pkg.TotalCycles
      if (pkg.RemainCycles != null && typeof pkg.RemainCycles === 'number') result.remainCycles = pkg.RemainCycles
      if (pkg.PeriodEndDate) result.periodEndDate = String(pkg.PeriodEndDate)
      if (pkg.ExpireTime) result.expireTime = String(pkg.ExpireTime)
      if (pkg.InputToken != null || pkg.OutputToken != null || pkg.CacheToken != null) {
        result.inputTokens = num(pkg.InputToken)
        result.outputTokens = num(pkg.OutputToken)
        result.cacheTokens = num(pkg.CacheToken)
      }
      return result
    }

    async function fetchQuota(cred) {
      const fetchedAt = new Date().toISOString()
      const results = []
      const errors = []
      for (const productType of ['personal', 'personal-hunyuan']) {
        try {
          const pkg = await callTokenHubApi(cred, 'DescribeTokenPlanPersonalPackage', { ProductType: productType })
          const result = buildQuotaResult(productType, pkg, fetchedAt)
          if (result) results.push(result)
        } catch (error) {
          errors.push(productType + ': ' + String(error && error.message ? error.message : error))
        }
      }
      if (results.length === 0) {
        if (errors.length > 0) throw new Error(errors.join('\n'))
        throw new Error('未查询到可用额度（该腾讯云账号下没有已购买的 Token Plan 个人版套餐）')
      }
      return { results, fetchedAt }
    }

    let cache = null
    let cachedAt = 0
    let inFlight = null

    const invalidateCache = () => {
      cache = null
      cachedAt = 0
    }

    ipcMain.handle('tokenplan:credentials:get', () => getCredentialsStatus())
    ipcMain.handle('tokenplan:credentials:save', (_event, payload) => {
      const status = saveCredentials(payload)
      invalidateCache()
      return status
    })
    ipcMain.handle('tokenplan:credentials:clear', () => {
      const status = clearCredentials()
      invalidateCache()
      return status
    })

    ipcMain.handle('tokenplan:quota', async (_event, options) => {
      const force = !!(options && options.force)
      const cred = resolveCredentials()
      if (!cred) {
        return {
          status: 'unconfigured',
          message:
            credentialsReadError ||
            '未找到腾讯云 SecretId / SecretKey。请在「设置 → AI 提供商账户 → 腾讯云」中填写并保存。'
        }
      }
      const now = Date.now()
      if (!force && cache && now - cachedAt < 5000) return cache
      if (!inFlight) {
        inFlight = fetchQuota(cred)
          .then((data) => {
            const payload = {
              status: 'ok',
              results: data.results,
              fetchedAt: data.fetchedAt,
              source: cred.source,
              fetchedAtMs: Date.now()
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
        const message = String(error && error.message ? error.message : error)
        if (cache) return { ...cache, staleError: message }
        return { status: 'error', message }
      }
    })
  } catch (error) {
    try {
      require('electron').ipcMain.handle('tokenplan:quota', async () => ({
        status: 'error',
        message: 'Token Plan 桥接初始化失败: ' + String(error && error.message ? error.message : error)
      }))
    } catch {}
  }
})();

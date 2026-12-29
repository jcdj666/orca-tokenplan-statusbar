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

    function resolveCredentials() {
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

      const home = os.homedir()
      const agentDir = clean(process.env.PI_CODING_AGENT_DIR) || path.join(home, '.pi', 'agent')

      const auth = readJson(path.join(agentDir, 'auth.json'))
      if (auth && typeof auth === 'object') {
        const entries = []
        if (auth['tencent-tokenplan'] && typeof auth['tencent-tokenplan'] === 'object') {
          entries.push(auth['tencent-tokenplan'])
        }
        for (const key of Object.keys(auth)) {
          if (key === 'tencent-tokenplan') continue
          const entry = auth[key]
          if (entry && typeof entry === 'object' && entry.env && entry.env[SECRET_ID]) entries.push(entry)
        }
        for (const entry of entries) {
          const env = entry.env && typeof entry.env === 'object' ? entry.env : {}
          const secretId = clean(env[SECRET_ID]) || clean(entry.secretId)
          const secretKey = clean(env[SECRET_KEY]) || clean(entry.secretKey)
          if (secretId && secretKey) {
            return {
              secretId,
              secretKey,
              sessionToken: clean(env[SESSION_TOKEN]) || clean(entry.secretToken),
              region: clean(env[REGION]) || DEFAULT_REGION,
              source: 'pi-auth'
            }
          }
        }
      }

      const planConfig = readJson(path.join(agentDir, 'tokenplan.json'))
      if (planConfig && typeof planConfig === 'object') {
        const secretId = clean(planConfig.secretId)
        const secretKey = clean(planConfig.secretKey)
        if (secretId && secretKey) {
          return {
            secretId,
            secretKey,
            sessionToken: clean(planConfig.secretToken),
            region: clean(planConfig.region) || DEFAULT_REGION,
            source: 'pi-config'
          }
        }
      }

      const localDir = clean(process.env.LOCALAPPDATA) || path.join(home, 'AppData', 'Local')
      const credentials = readJson(path.join(localDir, 'OrcaTokenPlanUsage', 'credentials.json'))
      if (credentials && typeof credentials === 'object') {
        const secretId = clean(credentials.secretId)
        const secretKey = clean(credentials.secretKey)
        if (secretId && secretKey) {
          return {
            secretId,
            secretKey,
            sessionToken: clean(credentials.sessionToken),
            region: clean(credentials.region) || DEFAULT_REGION,
            source: 'credentials-file'
          }
        }
      }
      return null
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

    ipcMain.handle('tokenplan:quota', async (_event, options) => {
      const force = !!(options && options.force)
      const cred = resolveCredentials()
      if (!cred) {
        return {
          status: 'unconfigured',
          message:
            '未找到腾讯云 SecretId / SecretKey。可配置 ~/.pi/agent/auth.json（tencent-tokenplan 的 env），或 %LOCALAPPDATA%\\OrcaTokenPlanUsage\\credentials.json。'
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

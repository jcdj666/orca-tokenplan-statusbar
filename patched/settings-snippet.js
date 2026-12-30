/* === ORCA_TOKENPLAN_PATCH v2: Tencent Cloud settings card (source: src/renderer/src/components/settings/accounts/usage/TencentCloudAccountsSection.tsx) === */
/* 注入到设置页 bundle：在「AI 提供商账户」列表最下方（DeepSeek API 之后）追加「腾讯云」子项。 */
;(() => {
  const MARKER = 'data-orca-tencent-cloud-settings'
  const CONSOLE_URL = 'https://console.cloud.tencent.com/cam/capi'
  const DEFAULT_REGION = 'ap-guangzhou'

  let status = { configured: false, region: DEFAULT_REGION, source: null }
  let refreshStatus = () => {}

  const api = () => (typeof window !== 'undefined' ? window.api : null) || {}
  const credsApi = () => api().tokenplanCredentials

  /** 找最内层的纯文本标题元素（中文界面下 DeepSeek API 标题仍为英文）。 */
  function findTitle(text) {
    if (!document.body) return null
    const exact = Array.from(document.querySelectorAll('*')).find(
      (el) => el.children.length === 0 && (el.textContent || '').trim() === text
    )
    if (exact) return exact
    return Array.from(document.querySelectorAll('*')).find(
      (el) => el.children.length === 0 && (el.textContent || '').includes(text)
    ) || null
  }

  /** 只在「设置 → AI 提供商账户」页面注入，避免聊天内容里出现模型名时误插入。 */
  function isAccountsSettingsPage() {
    const text = document.body ? (document.body.textContent || '') : ''
    const hasNav = text.includes('AI 提供商账户') || text.includes('AI Provider Accounts')
    const hasSearch = Boolean(document.querySelector(
      'input[placeholder*="搜索设置"], input[placeholder*="Search settings"]'
    ))
    return hasNav && hasSearch
  }

  /** 从 DeepSeek API 标题向上定位它自己的 AccountProvider 卡片根节点。 */
  function findDeepSeekCard(deepseekTitle) {
    let node = deepseekTitle
    while (node && node !== document.body) {
      if (node.querySelectorAll && node.querySelectorAll('button[aria-controls]').length === 1 &&
          /仅用量|Usage only|获取 API 密钥|Get API key|使用量不可用/.test(node.textContent || '')) {
        return node
      }
      node = node.parentElement
    }
    return null
  }

  function readStatus() {
    const fn = credsApi()
    if (!fn) return
    Promise.resolve()
      .then(() => fn('get'))
      .then((next) => {
        if (next && typeof next === 'object') {
          status = next
          refreshStatus()
        }
      })
      .catch(() => {})
  }

  const LOGO_SVG =
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true" style="flex:none">' +
    '<path d="M20.0483 17.1416C19.6945 17.4914 18.987 18.0161 17.7488 18.0161C17.2182 18.0161 16.5991 18.0161 16.3338 18.0161C15.98 18.0161 13.3268 18.0161 10.143 18.0161C12.4424 15.8298 14.3881 13.9932 14.565 13.8183C14.7419 13.6434 15.1841 13.2061 15.6263 12.8563C16.5107 12.0692 17.2182 11.9817 17.8373 11.9817C18.7217 11.9817 19.4292 12.3316 20.0483 12.8563C21.2864 13.9932 21.2864 16.0047 20.0483 17.1416ZM21.5518 11.457C20.6674 10.495 19.3408 9.88281 17.9257 9.88281C16.6875 9.88281 15.6263 10.3201 14.6534 11.0197C14.2997 11.3695 13.769 11.7194 13.3268 12.2441C12.9731 12.5939 5.36719 19.9401 5.36719 19.9401C5.80939 20.0276 6.34003 20.0276 6.78223 20.0276C7.22443 20.0276 16.0685 20.0276 16.4222 20.0276C17.1298 20.0276 17.6604 20.0276 18.191 19.9401C19.3408 19.8527 20.4905 19.4154 21.4633 18.5409C23.4975 16.6168 23.4975 13.381 21.5518 11.457Z" fill="#00A3FF"/>' +
    '<path d="M9.1701 10.9323C8.19726 10.2326 7.22442 9.88281 6.07469 9.88281C4.65965 9.88281 3.33304 10.495 2.44864 11.457C0.502952 13.4685 0.502952 16.6168 2.53708 18.6283C3.42148 19.4154 4.30589 19.8527 5.36717 19.9401L7.4013 18.0161C7.04754 18.0161 6.60533 18.0161 6.25157 18.0161C5.10185 17.9287 4.39433 17.5789 3.95212 17.1416C2.71396 15.9172 2.71396 13.9932 3.86368 12.7688C4.48277 12.1566 5.19029 11.8943 6.07469 11.8943C6.60533 11.8943 7.4013 11.9817 8.19726 12.7688C8.55102 13.1186 9.52386 13.8183 9.87763 14.1681H9.96607L11.2927 12.8563V12.7688C10.6736 12.1566 9.70075 11.3695 9.1701 10.9323Z" fill="#00C8DC"/>' +
    '<path d="M18.4564 8.74536C17.4836 6.12171 14.9188 4.28516 12.0003 4.28516C8.5511 4.28516 5.80945 6.82135 5.27881 9.96973C5.54413 9.96973 5.80945 9.88228 6.16321 9.88228C6.51697 9.88228 6.95917 9.96973 7.31294 9.96973C7.75514 7.78336 9.70082 6.20917 12.0003 6.20917C13.946 6.20917 15.6263 7.34608 16.4223 9.00773C16.4223 9.00773 16.5107 9.09518 16.5107 9.00773C17.1298 8.92027 17.8373 8.74536 18.4564 8.74536C18.4564 8.83282 18.4564 8.83282 18.4564 8.74536Z" fill="#006EFF"/>' +
    '</svg>'

  function buildCard(deepseekTitle) {
    // 复用页面上原生输入框与按钮的样式类
    let sampleInput = null
    let sampleButton = null
    let headerRow = deepseekTitle
    for (let i = 0; i < 6 && headerRow.parentElement; i++) {
      headerRow = headerRow.parentElement
      if (!sampleInput) sampleInput = headerRow.querySelector('input')
      if (!sampleButton) sampleButton = headerRow.querySelector('button')
      if (sampleInput && sampleButton) break
    }
    const inputClass = sampleInput ? sampleInput.className : ''
    const buttonClass = sampleButton ? sampleButton.className : ''

    const card = document.createElement('div')
    card.setAttribute(MARKER, '1')
    card.setAttribute('id', 'tencent-cloud')
    card.style.borderTop = '1px solid var(--border, #e5e7eb)'
    card.style.padding = '6px 4px 12px'

    // 表头行（与 DeepSeek API 折叠行一致）
    const header = document.createElement('div')
    header.style.display = 'flex'
    header.style.alignItems = 'center'
    header.style.minHeight = '44px'
    header.style.gap = '8px'
    header.style.cursor = 'pointer'
    header.innerHTML = LOGO_SVG + '<span style="font-weight:600;font-size:14px">腾讯云</span>' +
      '<span style="margin-left:auto;color:var(--muted-foreground,#6b7280);font-size:12px">仅用量</span>'
    card.append(header)

    const body = document.createElement('div')
    body.style.padding = '4px 0 0 24px'

    const desc = document.createElement('div')
    desc.style.display = 'flex'
    desc.style.flexWrap = 'wrap'
    desc.style.justifyContent = 'space-between'
    desc.style.gap = '8px'
    desc.style.paddingBottom = '10px'
    desc.style.color = 'var(--muted-foreground, #6b7280)'
    desc.style.fontSize = '12px'
    desc.innerHTML = '<span>在左下角状态栏查看你的腾讯云 Token Plan 用量</span>' +
      '<a href="' + CONSOLE_URL + '" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:4px">获取 API 密钥 ↗</a>'
    body.append(desc)

    const statusLine = document.createElement('p')
    statusLine.style.fontSize = '12px'
    statusLine.style.fontWeight = '500'
    statusLine.style.margin = '0 0 4px'
    const helpLine = document.createElement('p')
    helpLine.style.fontSize = '12px'
    helpLine.style.color = 'var(--muted-foreground, #6b7280)'
    helpLine.style.margin = '0 0 10px'
    helpLine.textContent = '在下方保存 SecretId / SecretKey，或设置 TENCENTCLOUD_SECRET_ID / TENCENTCLOUD_SECRET_KEY'

    const refreshButton = document.createElement('button')
    refreshButton.type = 'button'
    refreshButton.textContent = '刷新用量'
    refreshButton.className = buttonClass
    refreshButton.style.marginBottom = '10px'
    refreshButton.addEventListener('click', (event) => {
      event.stopPropagation()
      refreshButton.disabled = true
      Promise.resolve(api().tokenplanQuota && api().tokenplanQuota({ force: true }))
        .then(readStatus)
        .catch(() => {})
        .finally(() => { refreshButton.disabled = !status.configured })
    })
    body.append(statusLine, helpLine, refreshButton)

    const makeInput = (id, type, placeholder, value) => {
      const inp = document.createElement('input')
      inp.id = id
      inp.type = type
      inp.placeholder = placeholder
      inp.className = inputClass
      inp.spellCheck = false
      inp.autocomplete = 'off'
      inp.value = value
      inp.style.flex = '1 1 200px'
      return inp
    }
    const secretIdInput = makeInput('tencent-secret-id', 'text', '粘贴你的腾讯云 SecretId', '')
    const secretKeyInput = makeInput('tencent-secret-key', 'password', '粘贴你的腾讯云 SecretKey', '')
    const regionInput = makeInput('tencent-region', 'text', '地域（默认 ap-guangzhou）', status.region || DEFAULT_REGION)
    const formRow = document.createElement('div')
    formRow.style.display = 'flex'
    formRow.style.flexWrap = 'wrap'
    formRow.style.alignItems = 'center'
    formRow.style.gap = '8px'
    formRow.append(secretIdInput, secretKeyInput, regionInput)

    const saveButton = document.createElement('button')
    saveButton.type = 'button'
    saveButton.textContent = '保存'
    saveButton.className = buttonClass
    saveButton.style.flex = 'none'
    const clearButton = document.createElement('button')
    clearButton.type = 'button'
    clearButton.textContent = '清除凭据'
    clearButton.className = buttonClass
    clearButton.style.flex = 'none'
    formRow.append(saveButton, clearButton)
    body.append(formRow)

    const errorLine = document.createElement('p')
    errorLine.style.fontSize = '12px'
    errorLine.style.color = 'var(--muted-foreground, #6b7280)'
    errorLine.style.marginTop = '6px'
    body.append(errorLine)
    const report = (message) => { errorLine.textContent = message || '' }
    const setBusy = (value) => { saveButton.disabled = value; clearButton.disabled = value }

    saveButton.addEventListener('click', (event) => {
      event.stopPropagation()
      const fn = credsApi()
      if (!fn) return report('缺少 tokenplanCredentials 桥接')
      const secretId = secretIdInput.value.trim()
      const secretKey = secretKeyInput.value.trim()
      if (!secretId || !secretKey) return report('请填写 SecretId 和 SecretKey')
      setBusy(true)
      report('')
      Promise.resolve()
        .then(() => fn('save', { secretId, secretKey, region: regionInput.value.trim() || DEFAULT_REGION }))
        .then((next) => {
          status = next || status
          secretIdInput.value = ''
          secretKeyInput.value = ''
          report('凭据已保存，状态栏用量将立即刷新。')
          refreshStatus()
          if (api().tokenplanQuota) api().tokenplanQuota({ force: true }).catch(() => {})
        })
        .catch((err) => report(String(err && err.message ? err.message : err)))
        .finally(() => setBusy(false))
    })

    clearButton.addEventListener('click', (event) => {
      event.stopPropagation()
      const fn = credsApi()
      if (!fn) return
      setBusy(true)
      report('')
      Promise.resolve()
        .then(() => fn('clear'))
        .then((next) => {
          status = next || status
          report('凭据已清除。')
          refreshStatus()
        })
        .catch((err) => report(String(err && err.message ? err.message : err)))
        .finally(() => setBusy(false))
    })

    refreshStatus = () => {
      statusLine.textContent = status.configured
        ? status.source === 'environment'
          ? '已从环境变量读取腾讯云凭据'
          : '已关联腾讯云账号 ' + (status.secretIdMasked || '') + (status.encrypted === false ? '' : '（系统加密）')
        : '尚未关联腾讯云账号'
      if (status.error && !errorLine.textContent) {
        errorLine.textContent = status.error
        errorLine.style.color = 'var(--destructive, #dc2626)'
      }
      clearButton.style.display = status.configured && status.source !== 'environment' ? '' : 'none'
      refreshButton.disabled = !status.configured
    }
    refreshStatus()

    let expanded = true
    header.addEventListener('click', (event) => {
      event.stopPropagation()
      expanded = !expanded
      body.style.display = expanded ? '' : 'none'
    })
    card.append(body)
    return card
  }

  function sync() {
    if (!document.body) return
    const existing = document.querySelector('[' + MARKER + ']')
    if (!isAccountsSettingsPage()) {
      if (existing) existing.remove()
      return
    }
    if (existing) return
    const deepseekTitle = findTitle('DeepSeek API')
    if (!deepseekTitle) return
    const card = findDeepSeekCard(deepseekTitle)
    if (!card) return
    try {
      card.after(buildCard(deepseekTitle))
    } catch (error) {
      console.warn('[tokenplan] failed to inject Tencent Cloud settings card', error)
    }
  }

  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-orca-tokenplan-settings', '1')
    readStatus()
    new MutationObserver(() => sync()).observe(document.documentElement || document.body, {
      childList: true,
      subtree: true
    })
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', sync, { once: true })
    } else {
      sync()
    }
  }
})();

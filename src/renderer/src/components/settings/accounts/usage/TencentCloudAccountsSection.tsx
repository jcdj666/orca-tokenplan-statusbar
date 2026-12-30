import React, { useCallback, useEffect, useState } from 'react'
import { ExternalLink, Loader2, Lock, LockOpen, RefreshCw, ShieldCheck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useTranslate } from '@/i18n/use-translate'
import { SearchableSetting } from '../../section-layout/SearchableSetting'
import { AccountProvider } from '../account-provider'

/**
 * Orca 源码级改动参考：在「设置 → AI 提供商账户」最下方（DeepSeek API 之后）添加腾讯云子项。
 * 凭据保存在 Orca 主进程 (%LOCALAPPDATA%\OrcaTokenPlanUsage\credentials.json)，
 * 与 pi 配置文件完全解耦，供左下角 Token Plan 用量组件查询使用。
 */

const TENCENT_CLOUD_LOGO = (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden focusable="false">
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

const CAM_CAPI_URL = 'https://console.cloud.tencent.com/cam/capi'

type CredentialsStatus = {
  configured: boolean
  secretIdMasked?: string
  region: string
  source: 'orca-settings' | 'environment' | null
  encrypted?: boolean
  error?: string
}

export function TencentCloudAccountsSection(): React.JSX.Element {
  const t = useTranslate()
  const [status, setStatus] = useState<CredentialsStatus | null>(null)
  const [secretId, setSecretId] = useState('')
  const [secretKey, setSecretKey] = useState('')
  const [region, setRegion] = useState('ap-guangzhou')
  const [busy, setBusy] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const loadStatus = useCallback(async () => {
    const api = window.api?.tokenplanCredentials
    if (!api) return
    try {
      const next = (await api('get')) as CredentialsStatus
      setStatus(next)
      if (next.region) setRegion(next.region)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    }
  }, [])

  useEffect(() => {
    void loadStatus()
  }, [loadStatus])

  const handleSave = async () => {
    const api = window.api?.tokenplanCredentials
    if (!api) return
    setError(null)
    setSaved(false)
    if (!secretId.trim() || !secretKey.trim()) {
      setError('请填写 SecretId 和 SecretKey')
      return
    }
    setBusy(true)
    try {
      const next = (await api('save', {
        secretId: secretId.trim(),
        secretKey: secretKey.trim(),
        region: region.trim() || 'ap-guangzhou'
      })) as CredentialsStatus
      setStatus(next)
      setSecretId('')
      setSecretKey('')
      setSaved(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setBusy(false)
    }
  }

  const handleClear = async () => {
    const api = window.api?.tokenplanCredentials
    if (!api) return
    setError(null)
    setSaved(false)
    setBusy(true)
    try {
      setStatus((await api('clear')) as CredentialsStatus)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setBusy(false)
    }
  }

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      await window.api?.tokenplanQuota?.({ force: true })
      await loadStatus()
    } finally {
      setRefreshing(false)
    }
  }

  const configured = status?.configured === true
  const envOnly = configured && status?.source === 'environment'

  return (
    <AccountProvider
      id="tencent-cloud"
      usageOnly
      name="腾讯云"
      configured={configured}
      title={
        <span className="flex items-center gap-2">
          {TENCENT_CLOUD_LOGO}
          {t('auto.components.settings.TencentCloudAccountsSection.title', '腾讯云')}
        </span>
      }
      description={t(
        'auto.components.settings.TencentCloudAccountsSection.subtitle',
        '在左下角状态栏查看你的腾讯云 Token Plan 用量'
      )}
      action={
        <a
          href={CAM_CAPI_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          {t('auto.components.settings.TencentCloudAccountsSection.consoleLink', '获取 API 密钥')}
          <ExternalLink className="size-3" />
        </a>
      }
    >
      <div className="flex items-start gap-3 py-3">
        <ShieldCheck className={`mt-0.5 size-4 shrink-0 ${configured ? 'text-foreground' : 'text-muted-foreground'}`} />
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="text-xs font-medium">
            {configured
              ? envOnly
                ? '已从环境变量读取腾讯云凭据'
                : `已关联腾讯云账号 ${status?.secretIdMasked ?? ''}${status?.encrypted === false ? '' : '（系统加密）'}`
              : '尚未关联腾讯云账号'}
          </p>
          <p className="text-xs text-muted-foreground">
            在下方保存 SecretId / SecretKey，或在环境变量中设置 TENCENTCLOUD_SECRET_ID / TENCENTCLOUD_SECRET_KEY
          </p>
          {error || status?.error ? <p className="text-xs text-destructive">{error || status?.error}</p> : null}
          {saved ? <p className="text-xs text-green-600">凭据已保存，状态栏用量将立即刷新。</p> : null}
        </div>
        <Button
          variant="outline"
          size="xs"
          disabled={refreshing || !configured}
          onClick={() => void handleRefresh()}
          className="shrink-0"
        >
          {refreshing ? <Loader2 className="size-3 animate-spin" /> : <RefreshCw className="size-3" />}
          {t('auto.components.settings.TencentCloudAccountsSection.refreshQuota', '刷新用量')}
        </Button>
      </div>

      <SearchableSetting
        title={t('auto.components.settings.TencentCloudAccountsSection.keyTitle', 'API 密钥')}
        description="仅以只读方式调用腾讯云 TokenHub DescribeTokenPlanPersonalPackage，用于显示 Token Plan 剩余额度。"
        keywords={['腾讯云', 'tencent', 'secretid', 'secretkey', 'token plan', 'tokenhub']}
        className="space-y-2 py-3"
      >
        <div className="flex items-center gap-2">
          <Label htmlFor="tencent-secret-id">SecretId</Label>
          <Badge variant={configured ? 'secondary' : 'outline'}>
            {configured ? <Lock className="size-3" /> : <LockOpen className="size-3" />}
            {configured ? '已保存' : '未保存'}
          </Badge>
        </div>
        <Input
          id="tencent-secret-id"
          type="text"
          value={secretId}
          onChange={(event) => setSecretId(event.target.value)}
          placeholder="粘贴你的腾讯云 SecretId"
          spellCheck={false}
          autoComplete="off"
        />
        <Label htmlFor="tencent-secret-key">SecretKey</Label>
        <Input
          id="tencent-secret-key"
          type="password"
          value={secretKey}
          onChange={(event) => setSecretKey(event.target.value)}
          placeholder="粘贴你的腾讯云 SecretKey"
          spellCheck={false}
          autoComplete="off"
        />
        <Label htmlFor="tencent-region">地域（可选）</Label>
        <Input
          id="tencent-region"
          type="text"
          value={region}
          onChange={(event) => setRegion(event.target.value)}
          placeholder="ap-guangzhou"
          spellCheck={false}
        />
        <div className="flex gap-2">
          <Button size="xs" disabled={busy} onClick={() => void handleSave()} className="shrink-0">
            {busy ? <Loader2 className="size-3 animate-spin" /> : null}
            {configured ? '替换' : '保存'}
          </Button>
          {configured && !envOnly ? (
            <Button variant="ghost" size="xs" disabled={busy} onClick={() => void handleClear()} className="shrink-0">
              清除凭据
            </Button>
          ) : null}
        </div>
      </SearchableSetting>
    </AccountProvider>
  )
}

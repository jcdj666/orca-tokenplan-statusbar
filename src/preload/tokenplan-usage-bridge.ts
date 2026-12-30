import { ipcRenderer } from 'electron'

/**
 * Preload bridge for the status bar widget and the Tencent Cloud settings card.
 * Add to the object exposed as `window.api` in src/preload/index.ts:
 *
 *   tokenplanQuota: (options?: { force?: boolean }) =>
 *     ipcRenderer.invoke('tokenplan:quota', options ?? {}),
 *   tokenplanCredentials: (action: 'get' | 'save' | 'clear', payload?: unknown) =>
 *     ipcRenderer.invoke(
 *       action === 'save' ? 'tokenplan:credentials:save'
 *         : action === 'clear' ? 'tokenplan:credentials:clear'
 *         : 'tokenplan:credentials:get',
 *       payload
 *     )
 */
export const tokenplanQuota = (options?: { force?: boolean }): Promise<unknown> =>
  ipcRenderer.invoke('tokenplan:quota', options ?? {})

export const tokenplanCredentials = (
  action: 'get' | 'save' | 'clear',
  payload?: { secretId?: string; secretKey?: string; region?: string }
): Promise<unknown> =>
  ipcRenderer.invoke(
    action === 'save'
      ? 'tokenplan:credentials:save'
      : action === 'clear'
        ? 'tokenplan:credentials:clear'
        : 'tokenplan:credentials:get',
    payload
  )

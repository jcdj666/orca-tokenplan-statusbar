import { ipcRenderer } from 'electron'

/**
 * Preload bridge for the status bar widget.
 * Add to the object exposed as `window.api` in src/preload/index.ts:
 *
 *   tokenplanQuota: (options?: { force?: boolean }) =>
 *     ipcRenderer.invoke('tokenplan:quota', options ?? {})
 */
export const tokenplanQuota = (options?: { force?: boolean }): Promise<unknown> =>
  ipcRenderer.invoke('tokenplan:quota', options ?? {})

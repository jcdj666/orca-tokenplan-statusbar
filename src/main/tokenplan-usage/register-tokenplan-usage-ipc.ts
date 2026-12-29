import type { IpcMain } from 'electron'
import { registerTokenPlanQuotaIpc } from './tokenplan-quota'

/**
 * Call once during main-process startup, e.g. in src/main/index.ts next to
 * registerMainProcessIpcHandlers(ipcMain).
 */
export function registerTokenplanUsageIpc(ipcMain: IpcMain): void {
  registerTokenPlanQuotaIpc(ipcMain)
}

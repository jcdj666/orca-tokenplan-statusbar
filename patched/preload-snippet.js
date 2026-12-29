/* ORCA_TOKENPLAN_PATCH v1: preload bridge */
g2.tokenplanQuota = function (options) {
  return e.ipcRenderer.invoke('tokenplan:quota', options || {})
};

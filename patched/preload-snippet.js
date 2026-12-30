/* ORCA_TOKENPLAN_PATCH v2: preload bridge */
/* __API_OBJ__ 由安装器按 Orca 版本替换为 window.api 暴露的对象变量名 */
__API_OBJ__.tokenplanQuota = function (options) {
  return e.ipcRenderer.invoke('tokenplan:quota', options || {})
};
__API_OBJ__.tokenplanCredentials = function (action, payload) {
  var channel = action === 'save' ? 'tokenplan:credentials:save'
    : action === 'clear' ? 'tokenplan:credentials:clear'
    : 'tokenplan:credentials:get';
  return e.ipcRenderer.invoke(channel, payload)
};
__API_OBJ__.turnStats = function (timestamp) {
  return e.ipcRenderer.invoke('turnstats:get', timestamp)
};

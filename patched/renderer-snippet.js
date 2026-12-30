/* ORCA_TOKENPLAN_WIDGET_V1 */
var TPQ_LOGO_SVG =
  '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">' +
  '<path d="M20.0483 17.1416C19.6945 17.4914 18.987 18.0161 17.7488 18.0161C17.2182 18.0161 16.5991 18.0161 16.3338 18.0161C15.98 18.0161 13.3268 18.0161 10.143 18.0161C12.4424 15.8298 14.3881 13.9932 14.565 13.8183C14.7419 13.6434 15.1841 13.2061 15.6263 12.8563C16.5107 12.0692 17.2182 11.9817 17.8373 11.9817C18.7217 11.9817 19.4292 12.3316 20.0483 12.8563C21.2864 13.9932 21.2864 16.0047 20.0483 17.1416ZM21.5518 11.457C20.6674 10.495 19.3408 9.88281 17.9257 9.88281C16.6875 9.88281 15.6263 10.3201 14.6534 11.0197C14.2997 11.3695 13.769 11.7194 13.3268 12.2441C12.9731 12.5939 5.36719 19.9401 5.36719 19.9401C5.80939 20.0276 6.34003 20.0276 6.78223 20.0276C7.22443 20.0276 16.0685 20.0276 16.4222 20.0276C17.1298 20.0276 17.6604 20.0276 18.191 19.9401C19.3408 19.8527 20.4905 19.4154 21.4633 18.5409C23.4975 16.6168 23.4975 13.381 21.5518 11.457Z" fill="#00A3FF"/>' +
  '<path d="M9.1701 10.9323C8.19726 10.2326 7.22442 9.88281 6.07469 9.88281C4.65965 9.88281 3.33304 10.495 2.44864 11.457C0.502952 13.4685 0.502952 16.6168 2.53708 18.6283C3.42148 19.4154 4.30589 19.8527 5.36717 19.9401L7.4013 18.0161C7.04754 18.0161 6.60533 18.0161 6.25157 18.0161C5.10185 17.9287 4.39433 17.5789 3.95212 17.1416C2.71396 15.9172 2.71396 13.9932 3.86368 12.7688C4.48277 12.1566 5.19029 11.8943 6.07469 11.8943C6.60533 11.8943 7.4013 11.9817 8.19726 12.7688C8.55102 13.1186 9.52386 13.8183 9.87763 14.1681H9.96607L11.2927 12.8563V12.7688C10.6736 12.1566 9.70075 11.3695 9.1701 10.9323Z" fill="#00C8DC"/>' +
  '<path d="M18.4564 8.74536C17.4836 6.12171 14.9188 4.28516 12.0003 4.28516C8.5511 4.28516 5.80945 6.82135 5.27881 9.96973C5.54413 9.96973 5.80945 9.88228 6.16321 9.88228C6.51697 9.88228 6.95917 9.96973 7.31294 9.96973C7.75514 7.78336 9.70082 6.20917 12.0003 6.20917C13.946 6.20917 15.6263 7.34608 16.4223 9.00773C16.4223 9.00773 16.5107 9.09518 16.5107 9.00773C17.1298 8.92027 17.8373 8.74536 18.4564 8.74536C18.4564 8.83282 18.4564 8.83282 18.4564 8.74536Z" fill="#006EFF"/>' +
  '</svg>';

(function () {
  if (document.getElementById('tpq-quota-style')) return;
  var style = document.createElement('style');
  style.id = 'tpq-quota-style';
  style.textContent =
    '.tpq-root{display:inline-flex!important;align-items:center!important;gap:6px!important;height:21px!important;' +
    'padding:0 4px 0 2px!important;border:0!important;background:transparent!important;box-shadow:none!important;' +
    'color:var(--foreground);cursor:pointer;font-family:inherit;flex-shrink:0;user-select:none;' +
    'transition:background .16s,transform .12s;outline:none;min-height:0!important;text-decoration:none!important;}' +
    '.tpq-root:hover{background:color-mix(in oklab,var(--foreground) 6%,transparent)!important;' +
    'border:0!important;box-shadow:none!important;text-decoration:none!important;border-radius:4px;}' +
    '.tpq-root:active{transform:translateY(.5px);}' +
    '.tpq-root:focus-visible{box-shadow:0 0 0 1px var(--ring,var(--foreground));border-radius:4px;}' +
    '.tpq-logo{display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;flex-shrink:0;}' +
    '.tpq-logo svg{display:block;width:15px;height:15px;}' +
    '.tpq-brand{font-size:11px;font-weight:600;letter-spacing:.01em;white-space:nowrap;' +
    'background:linear-gradient(90deg,#006EFF,#00A3FF);-webkit-background-clip:text;background-clip:text;color:transparent;}' +
    '.tpq-nums{display:inline-flex;align-items:baseline;gap:2px;font-size:11px;font-variant-numeric:tabular-nums;white-space:nowrap;line-height:1;}' +
    '.tpq-muted{color:var(--muted-foreground);}' +
    '.tpq-used{font-weight:650;color:var(--foreground);}' +
    '.tpq-sep{color:var(--muted-foreground);opacity:.55;}' +
    '.tpq-total{color:var(--muted-foreground);}' +
    '.tpq-bar{position:relative;width:96px;height:7px;border-radius:999px;overflow:hidden;flex-shrink:0;' +
    'background:color-mix(in oklab,var(--foreground) 12%,transparent);box-shadow:inset 0 1px 1.5px rgba(0,0,0,.12);}' +
    '.tpq-bar-fill{position:relative;display:block;height:100%;border-radius:999px;' +
    'background:linear-gradient(90deg,#0052D9 0%,#00A3FF 62%,#22D3FF 100%);' +
    'box-shadow:0 0 7px rgba(0,130,255,.38);transition:width .55s cubic-bezier(.22,1,.36,1),background .25s;}' +
    '.tpq-bar-fill:after{content:"";position:absolute;inset:0;border-radius:inherit;background:linear-gradient(180deg,rgba(255,255,255,.40),rgba(255,255,255,0) 60%);}' +
    '.tpq-root.tpq-warning .tpq-bar-fill{background:linear-gradient(90deg,#D97706,#F59E0B 65%,#FBBF24);box-shadow:0 0 7px rgba(245,158,11,.38);}' +
    '.tpq-root.tpq-danger .tpq-bar-fill{background:linear-gradient(90deg,#DC2626,#F43F5E 65%,#FB7185);box-shadow:0 0 7px rgba(244,63,94,.42);}' +
    '.tpq-root.tpq-loading .tpq-bar-fill{animation:tpq-pulse 1s ease-in-out infinite;}' +
    '@keyframes tpq-pulse{0%,100%{filter:brightness(1);opacity:1}50%{filter:brightness(1.22);opacity:.85}}' +
    '.tpq-pct{font-size:11px;font-weight:650;font-variant-numeric:tabular-nums;line-height:1;' +
    'color:#006EFF;white-space:nowrap;}' +
    '.tpq-root.tpq-warning .tpq-pct{color:#D97706;}' +
    '.tpq-root.tpq-danger .tpq-pct{color:#DC2626;}' +
    '.tpq-state{font-size:11px;color:var(--muted-foreground);white-space:nowrap;}' +
    '.tpq-root.tpq-error .tpq-state{color:var(--destructive,#dc2626);}' +
    '.tpq-tip{display:flex;flex-direction:column;gap:2px;font-size:11px;line-height:1.55;min-width:232px;}' +
    '.tpq-tip-title{display:flex;align-items:center;gap:5px;font-size:12px;font-weight:650;margin-bottom:3px;}' +
    '.tpq-tip-row{display:flex;justify-content:space-between;gap:18px;color:var(--muted-foreground);}' +
    '.tpq-tip-row b{color:var(--popover-foreground,var(--foreground));font-weight:600;font-variant-numeric:tabular-nums;}' +
    '.tpq-tip-note{margin-top:4px;padding-top:4px;border-top:1px solid color-mix(in oklab,var(--foreground) 10%,transparent);color:var(--muted-foreground);opacity:.9;}' +
    '.tpq-tip-error{color:var(--destructive,#dc2626);}' +
    '.tpq-tooltip-content{background:#ffffff!important;color:#111827!important;border:1px solid rgba(15,23,42,.12)!important;' +
    'box-shadow:0 12px 32px rgba(15,23,42,.16),0 2px 8px rgba(15,23,42,.08)!important;border-radius:10px!important;padding:10px 12px!important;}' +
    '.tpq-tooltip-content .tpq-tip{color:#111827!important;}' +
    '.tpq-tooltip-content .tpq-tip-title{color:#0f172a!important;}' +
    '.tpq-tooltip-content .tpq-tip-row{color:#6b7280!important;}' +
    '.tpq-tooltip-content .tpq-tip-row b{color:#111827!important;font-weight:650!important;}' +
    '.tpq-tooltip-content .tpq-tip-note{color:#6b7280!important;border-top-color:rgba(15,23,42,.10)!important;}' +
    '.tpq-tooltip-content .tpq-tip-error{color:#dc2626!important;}' +
    '.tpq-tooltip-content [data-slot="tooltip-arrow"]{background:#ffffff!important;fill:#ffffff!important;border-color:rgba(15,23,42,.12)!important;}' +
    '.tpq-tooltip-content .tpq-tip-row b, .tpq-tip-row b{color:#111827;}';
  document.head.appendChild(style);
})();

function tpqFmt(value) {
  if (!Number.isFinite(value)) return '-';
  if (Math.abs(value) >= 1000) return value.toFixed(2).replace(/\.00$/, '');
  return Number(value.toFixed(2)).toString();
}

function tpqTokens(value) {
  var n = Number(value) || 0;
  var abs = Math.abs(n);
  if (abs < 1000) return String(Math.round(n));
  var units = [['T', 1e12], ['B', 1e9], ['M', 1e6], ['K', 1e3]];
  for (var i = 0; i < units.length; i++) {
    if (abs >= units[i][1]) {
      var v = n / units[i][1];
      var str = v >= 100 ? v.toFixed(1) : v.toFixed(2);
      str = str.replace(/\.?0+$/, '');
      return str + units[i][0];
    }
  }
  return String(Math.round(n));
}

function tpqTime(iso) {
  var d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso || '-');
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' +
    pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
}

function tpqLoad(force) {
  var api = window.api && window.api.tokenplanQuota;
  if (typeof api !== 'function') return Promise.reject(new Error('缺少 tokenplanQuota 桥接'));
  return Promise.resolve(api({ force: !!force }));
}

function tpqEsc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function tpqRowHtml(label, value) {
  return '<div class="tpq-tip-row"><span>' + tpqEsc(label) + '</span><b>' + tpqEsc(value) + '</b></div>';
}

/** Tooltip 挂到 document.body（position:fixed），避免被状态栏的 overflow-clip 裁切。 */
var tpqActiveTip = null;
function tpqHideTip() {
  if (tpqActiveTip && tpqActiveTip.parentNode) tpqActiveTip.parentNode.removeChild(tpqActiveTip);
  tpqActiveTip = null;
}
function tpqShowTip(anchor, html) {
  tpqHideTip();
  if (!anchor || !document.body || !document.documentElement) return;
  var node = document.createElement('div');
  node.className = 'tpq-tooltip-content tpq-tip';
  node.innerHTML = html;
  node.style.cssText = 'position:fixed;z-index:99999;pointer-events:none;display:flex;flex-direction:column;gap:2px;';
  document.body.appendChild(node);
  var rect = anchor.getBoundingClientRect();
  var width = node.offsetWidth || 240;
  var left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
  node.style.left = left + 'px';
  node.style.bottom = (window.innerHeight - rect.top + 8) + 'px';
  tpqActiveTip = node;
}

function tpqTipHtml(state, result, pct) {
  var title = '<div class="tpq-tip-title"><span class="tpq-logo">' + TPQ_LOGO_SVG + '</span><span>' +
    tpqEsc('腾讯云 Token Plan · ' + (result && result.seriesLabel ? result.seriesLabel : '个人版')) + '</span></div>';
  if (result) {
    var rows = [];
    rows.push(tpqRowHtml('当月已用', tpqFmt(result.monthUsed) + ' / ' + tpqFmt(result.monthTotal) + ' 积分'));
    rows.push(tpqRowHtml('使用百分比', pct.toFixed(2) + '%'));
    rows.push(tpqRowHtml('可用额度', tpqFmt(result.monthAvailable) + ' 积分'));
    if (result.currentCycle != null && result.totalCycles != null) {
      rows.push(tpqRowHtml('周期进度', result.currentCycle + '/' + result.totalCycles +
        (result.remainCycles != null ? '（剩余 ' + result.remainCycles + '）' : '')));
    }
    if (result.periodEndDate) rows.push(tpqRowHtml('当前周期到期', result.periodEndDate));
    if (result.inputTokens != null || result.outputTokens != null || result.cacheTokens != null) {
      rows.push(tpqRowHtml('Token 用量', '输入 ' + tpqTokens(result.inputTokens || 0) + ' / 输出 ' +
        tpqTokens(result.outputTokens || 0) + ' / 缓存 ' + tpqTokens(result.cacheTokens || 0)));
    }
    rows.push(tpqRowHtml('更新时间', tpqTime(state.fetchedAt)));
    if (state.staleError) {
      rows.push('<div class="tpq-tip-note tpq-tip-error">刷新失败（显示上次结果）：' + tpqEsc(state.staleError) + '</div>');
    }
    rows.push('<div class="tpq-tip-note">点击立即刷新 · 每 30 秒自动刷新</div>');
    return title + rows.join('');
  }
  var msg = !state || state.status === 'loading'
    ? '正在获取腾讯云 Token Plan 额度…'
    : state.status === 'unconfigured'
      ? state.message
      : ('查询失败：' + state.message);
  return title + '<div class="' + (state && state.status === 'error' ? 'tpq-tip-error' : '') + '">' +
    tpqEsc(msg) + '</div>' +
    '<div class="tpq-tip-note">点击重试 · 凭据可在「设置 → AI 提供商账户 → 腾讯云」中填写</div>';
}

function TpQuotaWidget() {
  var stateHook = Z.useState({ status: 'loading' });
  var state = stateHook[0];
  var setState = stateHook[1];
  var busyHook = Z.useState(false);
  var busy = busyHook[0];
  var setBusy = busyHook[1];
  var aliveRef = Z.useRef(true);

  Z.useEffect(function () {
    aliveRef.current = true;
    var timer = null;
    function load(force) {
      return tpqLoad(force).then(function (result) {
        if (aliveRef.current && result) setState(result);
      }).catch(function (error) {
        if (aliveRef.current) setState({ status: 'error', message: String(error && error.message ? error.message : error) });
      });
    }
    load(false);
    timer = setInterval(function () { load(false); }, 30000);
    function onFocus() { load(false); }
    window.addEventListener('focus', onFocus);
    return function () {
      aliveRef.current = false;
      if (timer) clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  function onClick() {
    if (busy) return;
    setBusy(true);
    tpqLoad(true).then(function (result) {
      if (aliveRef.current && result) setState(result);
    }).catch(function (error) {
      if (aliveRef.current) setState({ status: 'error', message: String(error && error.message ? error.message : error) });
    }).then(function () {
      if (aliveRef.current) setBusy(false);
    });
  }

  var ok = state && state.status === 'ok' && state.results && state.results.length > 0;
  var result = ok ? state.results[0] : null;
  var pct = result ? Math.max(0, Math.min(100, Number(result.percent) || 0)) : 0;
  var tone = pct >= 90 ? 'danger' : pct >= 70 ? 'warning' : 'normal';
  var rootClass = 'tpq-root' + (tone === 'normal' ? '' : ' tpq-' + tone) +
    (state && state.status === 'error' ? ' tpq-error' : '') + (busy ? ' tpq-loading' : '');

  var brand = $.jsx('span', { className: 'tpq-logo', dangerouslySetInnerHTML: { __html: TPQ_LOGO_SVG } }, 'logo');
  var heading = $.jsx('span', { className: 'tpq-brand', children: '腾讯云' }, 'brand');

  var body;
  if (ok) {
    var fillStyle = { width: pct + '%' };
    if (pct > 0) fillStyle.minWidth = '4px';
    body = [
      $.jsxs('span', { className: 'tpq-nums', children: [
        $.jsx('span', { className: 'tpq-muted', children: '已用' }, 't'),
        $.jsx('span', { className: 'tpq-used', children: tpqFmt(result.monthUsed) }, 'u'),
        $.jsx('span', { className: 'tpq-sep', children: '/' }, 's'),
        $.jsx('span', { className: 'tpq-total', children: tpqFmt(result.monthTotal) }, 'a')
      ] }, 'nums'),
      $.jsx('span', { className: 'tpq-bar', children: [
        $.jsx('span', { className: 'tpq-bar-fill', style: fillStyle }, 'fill')
      ] }, 'bar'),
      $.jsxs('span', { className: 'tpq-pct', children: [pct.toFixed(2), '%'] }, 'pct')
    ];
  } else {
    var labelText = !state || state.status === 'loading' ? '连接中…' : state.status === 'unconfigured' ? '未配置凭据' : '查询失败';
    body = [$.jsx('span', { className: 'tpq-state', children: labelText }, 'state')];
  }

  var children = [brand, heading].concat(body);
  var ariaLabel = ok
    ? '腾讯云 Token Plan 已用 ' + tpqFmt(result.monthUsed) + ' / ' + tpqFmt(result.monthTotal) + '，' + pct.toFixed(2) + '%'
    : '腾讯云 Token Plan ' + (!state || state.status === 'loading' ? '连接中' : state.status === 'unconfigured' ? '未配置凭据' : '查询失败');
  var btnRef = Z.useRef(null);
  var button = $.jsxs('button', {
    type: 'button',
    ref: btnRef,
    className: rootClass,
    onClick: onClick,
    onMouseEnter: function () { tpqShowTip(btnRef.current, tpqTipHtml(state, result, pct)); },
    onMouseLeave: tpqHideTip,
    'aria-label': ariaLabel,
    children: children
  });

  // 直接返回单个 button，不套任何外层容器；Tooltip 由 tpqShowTip 挂到 document.body。
  return button;
}

/* ORCA_TURNSTATS_PATCH_V1: per-turn Token & timing chip + detail popover */
var TPSTATS_LOGO_SVG =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">' +
  '<path d="M12 2.8l2.1 5.1 5.1 2.1-5.1 2.1L12 17.2l-2.1-5.1L4.8 10l5.1-2.1L12 2.8z" fill="#ffffff"/>' +
  '<path d="M18.6 15.6l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1 1-2.4z" fill="#ffffff" opacity=".85"/>' +
  '</svg>';

(function () {
  if (document.getElementById('tpstats-quota-style')) return;
  var style = document.createElement('style');
  style.id = 'tpstats-quota-style';
  style.textContent =
    '.tpstats-chip{display:inline-flex;align-items:center;gap:5px;height:20px;padding:0 6px;margin-left:2px;border:0;border-radius:6px;' +
    'background:transparent;color:var(--muted-foreground,#71717a);font-family:inherit;font-size:11px;line-height:1;' +
    'font-variant-numeric:tabular-nums;white-space:nowrap;cursor:pointer;user-select:none;flex-shrink:0;' +
    'transition:background .15s,color .15s;outline:none;}' +
    '.tpstats-chip:hover,.tpstats-chip[data-open="true"]{background:color-mix(in oklab,var(--foreground,#111) 7%,transparent);color:var(--foreground,#111827);}' +
    '.tpstats-chip:focus-visible{box-shadow:0 0 0 1px var(--ring,#3b82f6);}' +
    '.tpstats-chip-dot{width:5px;height:5px;border-radius:999px;background:linear-gradient(135deg,#6366f1,#38bdf8);flex-shrink:0;align-self:center;}' +
    '.tpstats-pop{position:fixed;z-index:2147483000;width:348px;max-width:calc(100vw - 16px);box-sizing:border-box;' +
    'background:#ffffff;color:#111827;border:1px solid rgba(15,23,42,.10);border-radius:14px;padding:16px 16px 14px;' +
    'box-shadow:0 18px 40px rgba(15,23,42,.18),0 3px 10px rgba(15,23,42,.08);' +
    'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei UI","PingFang SC",sans-serif;font-size:12px;line-height:1.45;text-align:left;}' +
    '.tpstats-pop *{box-sizing:border-box;}' +
    '.tpstats-head{display:flex;align-items:center;gap:10px;margin-bottom:12px;}' +
    '.tpstats-avatar{width:38px;height:38px;border-radius:999px;flex-shrink:0;display:flex;align-items:center;justify-content:center;' +
    'background:linear-gradient(135deg,#6366f1 0%,#8b5cf6 45%,#38bdf8 100%);box-shadow:0 3px 10px rgba(99,102,241,.30);}' +
    '.tpstats-avatar svg{display:block;width:20px;height:20px;}' +
    '.tpstats-head-text{min-width:0;flex:1;}' +
    '.tpstats-title{font-size:13.5px;font-weight:650;color:#111827;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
    '.tpstats-sub{font-size:11.5px;color:#6b7280;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
    '.tpstats-sec{margin-top:12px;}' +
    '.tpstats-sec-head{display:flex;align-items:center;justify-content:space-between;font-size:12px;color:#6b7280;margin-bottom:7px;}' +
    '.tpstats-sec-head b{font-weight:600;color:#374151;font-variant-numeric:tabular-nums;}' +
    '.tpstats-track{display:flex;width:100%;height:9px;border-radius:999px;overflow:hidden;background:#eef2f7;}' +
    '.tpstats-seg{height:100%;min-width:0;transition:width .3s ease;}' +
    '.tpstats-seg-input{background:#4f8df7;}' +
    '.tpstats-seg-text{background:#9254de;}' +
    '.tpstats-seg-reason{background:#e64db8;}' +
    '.tpstats-seg-uncached{background:#4f8df7;}' +
    '.tpstats-seg-cache-read{background:#22c1c3;}' +
    '.tpstats-seg-cache-write{background:#f59e0b;}' +
    '.tpstats-legend{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:8px;font-size:11.5px;color:#4b5563;}' +
    '.tpstats-legend-item{display:inline-flex;align-items:center;gap:5px;white-space:nowrap;font-variant-numeric:tabular-nums;}' +
    '.tpstats-legend-dot{width:7px;height:7px;border-radius:999px;flex-shrink:0;}' +
    '.tpstats-kv{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:3px 0;font-size:12px;color:#4b5563;}' +
    '.tpstats-kv b{font-weight:600;color:#111827;font-variant-numeric:tabular-nums;white-space:nowrap;}' +
    '.tpstats-phases{margin-top:12px;padding-top:10px;border-top:1px solid #eef0f4;display:flex;flex-direction:column;gap:8px;}' +
    '.tpstats-phase{display:flex;align-items:center;gap:9px;font-size:11.5px;color:#4b5563;}' +
    '.tpstats-phase-label{width:32px;flex-shrink:0;color:#6b7280;}' +
    '.tpstats-phase-track{flex:1;height:7px;border-radius:999px;background:#f1f4f8;overflow:hidden;}' +
    '.tpstats-phase-fill{display:block;height:100%;border-radius:999px;min-width:0;}' +
    '.tpstats-phase-val{width:56px;flex-shrink:0;text-align:right;color:#6b7280;font-variant-numeric:tabular-nums;font-size:11px;}' +
    '.tpstats-footer{margin-top:10px;padding-top:9px;border-top:1px solid #eef0f4;display:flex;justify-content:space-between;gap:12px;' +
    'font-size:11px;color:#9ca3af;}' +
    '.tpstats-footer span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
    '.tpstats-chip-loading{opacity:.55;pointer-events:none;}';
  document.head.appendChild(style);
})();

var tpstatsCache = new Map();
var tpstatsPopover = null;
var tpstatsAnchorEl = null;
var tpstatsCurrentData = null;
var tpstatsPinned = false;
var tpstatsShowTimer = null;
var tpstatsHideTimer = null;

function tpstatsEl(tag, className, text) {
  var el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  return el;
}

function tpstatsDerived(data) {
  var tokens = (data && data.tokens) || {};
  var input = Math.max(0, Number(tokens.input) || 0);
  var cacheRead = Math.max(0, Number(tokens.cacheRead) || 0);
  var cacheWrite = Math.max(0, Number(tokens.cacheWrite) || 0);
  var output = Math.max(0, Number(tokens.output) || 0);
  var reasoning = Math.min(Math.max(0, Number(tokens.reasoning) || 0), output);
  var textOutput = Math.max(0, output - reasoning);
  var inputTotal = input + cacheRead + cacheWrite;
  var total = inputTotal + output;
  return {
    input: input,
    cacheRead: cacheRead,
    cacheWrite: cacheWrite,
    inputTotal: inputTotal,
    output: output,
    reasoning: reasoning,
    textOutput: textOutput,
    total: total
  };
}

function tpstatsCompact(value) {
  var n = Number(value) || 0;
  if (n >= 1e9) return (n / 1e9).toFixed(2).replace(/\.?0+$/, '') + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
  return Math.round(n).toLocaleString('en-US');
}

function tpstatsFull(value) {
  return Math.round(Number(value) || 0).toLocaleString('en-US');
}

function tpstatsSpeed(value) {
  var n = Number(value) || 0;
  if (!isFinite(n) || n <= 0) return '0.0';
  if (n >= 1000) return String(Math.round(n));
  return n.toFixed(1);
}

function tpstatsDuration(ms) {
  var n = Math.max(0, Number(ms) || 0);
  if (n < 1000) return Math.round(n) + '毫秒';
  if (n < 10000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + '秒';
  if (n < 60000) return Math.round(n / 1000) + '秒';
  var totalSec = Math.round(n / 1000);
  var m = Math.floor(totalSec / 60);
  var s = totalSec % 60;
  return s > 0 ? m + '分 ' + s + '秒' : m + '分钟';
}

function tpstatsPhaseDuration(ms) {
  var n = Math.max(0, Number(ms) || 0);
  if (n <= 0) return '0秒';
  if (n < 1000) return (n / 1000).toFixed(1) + '秒';
  if (n < 10000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + '秒';
  if (n < 60000) return Math.round(n / 1000) + '秒';
  var totalSec = Math.round(n / 1000);
  return Math.floor(totalSec / 60) + '分 ' + (totalSec % 60) + '秒';
}

function tpstatsDateTime(ms) {
  var date = new Date(Number(ms) || 0);
  if (isNaN(date.getTime())) return '';
  var pad = function (v) { return v < 10 ? '0' + v : String(v); };
  return date.getFullYear() + '年' + (date.getMonth() + 1) + '月' + date.getDate() + '日 ' +
    pad(date.getHours()) + ':' + pad(date.getMinutes()) + ':' + pad(date.getSeconds());
}

function tpstatsLegendItem(colorClass, label, value) {
  var item = tpstatsEl('span', 'tpstats-legend-item');
  var dot = tpstatsEl('span', 'tpstats-legend-dot');
  dot.style.background = colorClass;
  item.appendChild(dot);
  item.appendChild(document.createTextNode(label));
  if (value != null) {
    var val = tpstatsEl('span', '', ' ' + value);
    val.style.color = '#9ca3af';
    item.appendChild(val);
  }
  return item;
}

function tpstatsAddSegment(track, className, percent) {
  if (!(percent > 0)) return;
  var seg = tpstatsEl('span', 'tpstats-seg ' + className);
  seg.style.width = Math.max(0, Math.min(100, percent)) + '%';
  track.appendChild(seg);
}

function tpstatsBuildPopover(data) {
  var pop = tpstatsPopover;
  while (pop.firstChild) pop.removeChild(pop.firstChild);
  var d = tpstatsDerived(data);
  var timing = (data && data.timing) || {};
  var counts = (data && data.counts) || {};

  var head = tpstatsEl('div', 'tpstats-head');
  var avatar = tpstatsEl('div', 'tpstats-avatar');
  avatar.innerHTML = TPSTATS_LOGO_SVG;
  var headText = tpstatsEl('div', 'tpstats-head-text');
  var title = tpstatsEl('div', 'tpstats-title', data.model || '未知模型');
  var subParts = [];
  if (data.provider) subParts.push(data.provider);
  if (data.startedAt) subParts.push(tpstatsDateTime(data.startedAt));
  var sub = tpstatsEl('div', 'tpstats-sub', subParts.join(' · '));
  headText.appendChild(title);
  headText.appendChild(sub);
  head.appendChild(avatar);
  head.appendChild(headText);
  pop.appendChild(head);

  // Token usage
  var tokenSec = tpstatsEl('div', 'tpstats-sec');
  var tokenHead = tpstatsEl('div', 'tpstats-sec-head');
  tokenHead.appendChild(tpstatsEl('span', '', 'Token 使用'));
  tokenHead.appendChild(tpstatsEl('b', '', tpstatsFull(d.total) + ' Tokens'));
  tokenSec.appendChild(tokenHead);
  var tokenTrack = tpstatsEl('div', 'tpstats-track');
  var denom = d.total > 0 ? d.total : 1;
  tpstatsAddSegment(tokenTrack, 'tpstats-seg-input', (d.inputTotal / denom) * 100);
  tpstatsAddSegment(tokenTrack, 'tpstats-seg-text', (d.textOutput / denom) * 100);
  tpstatsAddSegment(tokenTrack, 'tpstats-seg-reason', (d.reasoning / denom) * 100);
  tokenSec.appendChild(tokenTrack);
  var tokenLegend = tpstatsEl('div', 'tpstats-legend');
  tokenLegend.appendChild(tpstatsLegendItem('#4f8df7', '输入', tpstatsCompact(d.inputTotal)));
  tokenLegend.appendChild(tpstatsLegendItem('#9254de', '文本输出', tpstatsCompact(d.textOutput)));
  tokenLegend.appendChild(tpstatsLegendItem('#e64db8', '推理', tpstatsCompact(d.reasoning)));
  tokenSec.appendChild(tokenLegend);
  pop.appendChild(tokenSec);

  // Input composition
  var inputSec = tpstatsEl('div', 'tpstats-sec');
  var inputHead = tpstatsEl('div', 'tpstats-sec-head');
  inputHead.appendChild(tpstatsEl('span', '', '输入构成'));
  inputHead.appendChild(tpstatsEl('b', '', tpstatsFull(d.inputTotal) + ' Tokens'));
  inputSec.appendChild(inputHead);
  var inputTrack = tpstatsEl('div', 'tpstats-track');
  var inputDenom = d.inputTotal > 0 ? d.inputTotal : 1;
  tpstatsAddSegment(inputTrack, 'tpstats-seg-uncached', (d.input / inputDenom) * 100);
  tpstatsAddSegment(inputTrack, 'tpstats-seg-cache-read', (d.cacheRead / inputDenom) * 100);
  tpstatsAddSegment(inputTrack, 'tpstats-seg-cache-write', (d.cacheWrite / inputDenom) * 100);
  inputSec.appendChild(inputTrack);
  var inputLegend = tpstatsEl('div', 'tpstats-legend');
  inputLegend.appendChild(tpstatsLegendItem('#4f8df7', '未缓存', tpstatsCompact(d.input)));
  inputLegend.appendChild(tpstatsLegendItem('#22c1c3', '缓存读取', tpstatsCompact(d.cacheRead)));
  inputLegend.appendChild(tpstatsLegendItem('#f59e0b', '缓存写入', tpstatsCompact(d.cacheWrite)));
  inputSec.appendChild(inputLegend);
  pop.appendChild(inputSec);

  // Speed & duration
  var perfSec = tpstatsEl('div', 'tpstats-sec');
  var perfRows = [
    ['模型生成 TPS', tpstatsSpeed(data.tpsModel) + ' Token/秒'],
    ['端到端吞吐（pi）', tpstatsSpeed(data.tpsEndToEnd) + ' Token/秒'],
    ['框架耗时（pi）', tpstatsDuration(data.durationMs)],
    ['输出 / 推理', tpstatsCompact(d.output) + ' / ' + tpstatsCompact(d.reasoning) + ' Tokens']
  ];
  for (var i = 0; i < perfRows.length; i++) {
    var row = tpstatsEl('div', 'tpstats-kv');
    row.appendChild(tpstatsEl('span', '', perfRows[i][0]));
    row.appendChild(tpstatsEl('b', '', perfRows[i][1]));
    perfSec.appendChild(row);
  }
  pop.appendChild(perfSec);

  // Phase breakdown
  var phases = tpstatsEl('div', 'tpstats-phases');
  var duration = Math.max(Number(data.durationMs) || 0, 1);
  var phaseRows = [
    ['模型', Number(timing.modelMs) || 0, '#5b8def'],
    ['工具', Number(timing.toolMs) || 0, '#22c1c3'],
    ['审批', Number(timing.approvalMs) || 0, '#f59e0b'],
    ['其他', Number(timing.otherMs) || 0, '#94a3b8']
  ];
  for (var j = 0; j < phaseRows.length; j++) {
    var pRow = tpstatsEl('div', 'tpstats-phase');
    pRow.appendChild(tpstatsEl('span', 'tpstats-phase-label', phaseRows[j][0]));
    var pTrack = tpstatsEl('span', 'tpstats-phase-track');
    var pFill = tpstatsEl('span', 'tpstats-phase-fill');
    pFill.style.width = Math.max(0, Math.min(100, (phaseRows[j][1] / duration) * 100)) + '%';
    pFill.style.background = phaseRows[j][2];
    pTrack.appendChild(pFill);
    pRow.appendChild(pTrack);
    pRow.appendChild(tpstatsEl('span', 'tpstats-phase-val', tpstatsPhaseDuration(phaseRows[j][1])));
    phases.appendChild(pRow);
  }
  pop.appendChild(phases);

  var footer = tpstatsEl('div', 'tpstats-footer');
  footer.appendChild(tpstatsEl('span', '', '模型调用 ' + (Number(counts.modelCalls) || 0) + ' 次 · 工具调用 ' + (Number(counts.toolCalls) || 0) + ' 次'));
  footer.appendChild(tpstatsEl('span', '', '点击可固定 · 悬停查看'));
  pop.appendChild(footer);
}

function tpstatsEnsurePopover() {
  if (tpstatsPopover && document.body.contains(tpstatsPopover)) return tpstatsPopover;
  var pop = document.createElement('div');
  pop.className = 'tpstats-pop';
  pop.setAttribute('data-tpstats-popover', '');
  pop.style.display = 'none';
  pop.addEventListener('mouseenter', function () {
    if (tpstatsHideTimer) { clearTimeout(tpstatsHideTimer); tpstatsHideTimer = null; }
  });
  pop.addEventListener('mouseleave', function () {
    if (!tpstatsPinned) tpstatsScheduleHide();
  });
  pop.addEventListener('click', function (ev) { ev.stopPropagation(); });
  document.body.appendChild(pop);
  tpstatsPopover = pop;
  return pop;
}

function tpstatsPosition(anchor, pop) {
  if (!anchor || !document.body.contains(anchor)) return;
  var rect = anchor.getBoundingClientRect();
  var popRect = pop.getBoundingClientRect();
  var width = popRect.width || 348;
  var height = popRect.height || 300;
  var margin = 10;
  var left = rect.left + rect.width / 2 - width / 2;
  left = Math.max(margin, Math.min(left, window.innerWidth - width - margin));
  var top = rect.top - height - 10;
  if (top < margin) {
    top = rect.bottom + 10;
    if (top + height > window.innerHeight - margin && rect.top > margin) {
      top = Math.max(margin, window.innerHeight - height - margin);
    }
  }
  pop.style.left = Math.round(left) + 'px';
  pop.style.top = Math.round(top) + 'px';
}

function tpstatsShow(anchor, data, pinned) {
  if (!anchor || !data) return;
  var pop = tpstatsEnsurePopover();
  tpstatsAnchorEl = anchor;
  tpstatsCurrentData = data;
  if (pinned !== undefined) tpstatsPinned = !!pinned;
  tpstatsBuildPopover(data);
  pop.style.display = 'block';
  tpstatsPosition(anchor, pop);
  if (anchor.setAttribute) anchor.setAttribute('data-open', 'true');
  requestAnimationFrame(function () { tpstatsPosition(anchor, pop); });
}

function tpstatsHide(force) {
  if (tpstatsPinned && !force) return;
  if (tpstatsPopover) tpstatsPopover.style.display = 'none';
  if (tpstatsAnchorEl && tpstatsAnchorEl.removeAttribute) tpstatsAnchorEl.removeAttribute('data-open');
  tpstatsAnchorEl = null;
  tpstatsPinned = false;
  tpstatsCurrentData = null;
}

function tpstatsScheduleHide() {
  if (tpstatsHideTimer) clearTimeout(tpstatsHideTimer);
  tpstatsHideTimer = setTimeout(function () {
    tpstatsHideTimer = null;
    tpstatsHide(false);
  }, 180);
}

function tpstatsCancelHide() {
  if (tpstatsHideTimer) { clearTimeout(tpstatsHideTimer); tpstatsHideTimer = null; }
}

window.addEventListener('keydown', function (ev) {
  if (ev.key === 'Escape') tpstatsHide(true);
}, true);
document.addEventListener('click', function (ev) {
  if (!tpstatsPopover || tpstatsPopover.style.display === 'none') return;
  var target = ev.target;
  if (tpstatsPopover.contains(target)) return;
  if (target && target.closest && target.closest('[data-tpstats-chip]')) return;
  tpstatsHide(true);
}, true);
window.addEventListener('scroll', function () { tpstatsHide(true); }, true);
window.addEventListener('resize', function () { tpstatsHide(true); });

function tpstatsToggle(anchor, data) {
  tpstatsCancelHide();
  if (tpstatsPopover && tpstatsPopover.style.display !== 'none' && tpstatsPinned && tpstatsAnchorEl === anchor) {
    tpstatsHide(true);
    return;
  }
  tpstatsShow(anchor, data, true);
}

function tpstatsHoverIn(anchor, data) {
  tpstatsCancelHide();
  if (tpstatsPinned) return;
  if (tpstatsShowTimer) clearTimeout(tpstatsShowTimer);
  tpstatsShowTimer = setTimeout(function () {
    tpstatsShowTimer = null;
    if (!tpstatsPinned) tpstatsShow(anchor, data, false);
  }, 140);
}

function tpstatsHoverOut() {
  if (tpstatsShowTimer) { clearTimeout(tpstatsShowTimer); tpstatsShowTimer = null; }
  if (!tpstatsPinned) tpstatsScheduleHide();
}

function TpTurnStats(props) {
  var ts = props && props.timestamp;
  var cached = typeof ts === 'number' && isFinite(ts) ? tpstatsCache.get(ts) : undefined;
  var stateHook = Z.useState(cached || null);
  var data = stateHook[0];
  var setData = stateHook[1];
  var anchorRef = Z.useRef(null);

  Z.useEffect(function () {
    if (typeof ts !== 'number' || !isFinite(ts)) return;
    var alive = true;
    if (tpstatsCache.has(ts)) {
      setData(tpstatsCache.get(ts) || null);
      return;
    }
    var api = typeof window !== 'undefined' && window.api && window.api.turnStats;
    if (typeof api !== 'function') return;
    var retryTimer = null;
    var request = { timestamp: ts, messageId: props && props.messageId ? props.messageId : '' };
    function load(allowRetry) {
      Promise.resolve(api(request)).then(function (res) {
        if (!alive) return;
        if (res && res.status === 'ok') {
          tpstatsCache.set(ts, res);
          setData(res);
          return;
        }
        if (res && res.status === 'missing' && allowRetry) {
          retryTimer = setTimeout(function () { load(false); }, 1200);
          return;
        }
        tpstatsCache.set(ts, null);
      }).catch(function () {
        if (alive && allowRetry) retryTimer = setTimeout(function () { load(false); }, 1500);
      });
    }
    load(true);
    return function () {
      alive = false;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [ts]);

  Z.useEffect(function () {
    return function () {
      if (tpstatsAnchorEl === anchorRef.current) tpstatsHide(true);
    };
  }, []);

  if (typeof ts !== 'number' || !isFinite(ts) || !data) return null;
  var d = tpstatsDerived(data);
  var summary = tpstatsCompact(d.total) + ' Tokens · ' + tpstatsSpeed(data.tpsModel) + ' Token/秒';
  return $.jsx('button', {
    ref: anchorRef,
    type: 'button',
    className: 'tpstats-chip',
    'data-tpstats-chip': String(ts),
    title: '查看本轮对话 Token 与耗时明细',
    onClick: function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      tpstatsToggle(anchorRef.current, data);
    },
    onMouseEnter: function () { tpstatsHoverIn(anchorRef.current, data); },
    onMouseLeave: function () { tpstatsHoverOut(); },
    children: [
      $.jsx('span', { className: 'tpstats-chip-dot' }, 'dot'),
      $.jsx('span', { children: summary }, 'text')
    ]
  }, 'tpstats-chip');
}

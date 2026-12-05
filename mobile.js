/* mobile.js - 手機橫/直屏適配、掌機按鍵配置、防斷觸 */
(function () {
  'use strict';
  var BTN = ['btnBlock','btnDodgeLeft','btnDodgeRight','btnJab','btnHeavy','btnSub','btnUlt'];
  var de = document.documentElement;

  /* ---- 1. 事件改為 pointer 立即觸發（需在遊戲綁定前載入；之後綁定的才會被轉換） ---- */
  var MAP = { mousedown:'pointerdown', mouseup:'pointerup', mouseleave:'pointerleave', mouseout:'pointerout',
              touchstart:'pointerdown', touchend:'pointerup', touchcancel:'pointercancel', click:'pointerdown' };
  var orig = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (type, fn, opt) {
    if (this && this.nodeType === 1 && BTN.indexOf(this.id) >= 0 && MAP[type]) type = MAP[type];
    return orig.call(this, type, fn, opt);
  };

  /* ---- 防縮放 ---- */
  var vp = document.querySelector('meta[name=viewport]');
  if (!vp) { vp = document.createElement('meta'); vp.name = 'viewport'; document.head.appendChild(vp); }
  vp.content = 'width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover';
  ['gesturestart','gesturechange','gestureend','contextmenu','selectstart','dblclick'].forEach(function (t) {
    document.addEventListener(t, function (e) { e.preventDefault(); }, { passive: false });
  });

  /* ---- 2. CSS ---- */
  var css = [
  'html.mb-on,html.mb-on body{touch-action:manipulation;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;overscroll-behavior:none;overflow:hidden;height:100%}',
  'html.mb-on canvas{touch-action:none}',
  'html.mb-on .ctrl-cluster{display:contents!important}',
  'html.mb-on .mb-flat{display:contents!important}',
  'html.mb-on .mb-hide{display:none!important}',
  'html.mb-on{--u:min(26vh,15vw);--m:max(2vw,env(safe-area-inset-left));--mr:max(2vw,env(safe-area-inset-right));--b:max(3vh,env(safe-area-inset-bottom))}',
  'html.mb-port{--u:min(17vw,12vh)}',
  BTN.map(function (i) { return 'html.mb-on #' + i; }).join(',') + '{position:fixed!important;z-index:30;margin:0!important;box-sizing:border-box;touch-action:none!important;-webkit-user-select:none;user-select:none;display:flex!important;flex-direction:column;align-items:center;justify-content:center;text-align:center;overflow:hidden;line-height:1.15;padding:2px!important;font-size:clamp(10px,calc(var(--u)*.16),17px)!important;min-width:0!important;min-height:0!important;border-radius:calc(var(--u)*.18)!important}',
  'html.mb-on .ctrl-cluster button span{font-size:.8em;white-space:normal}',
  /* 左手 */
  'html.mb-on #btnBlock{left:var(--m)!important;right:auto!important;top:auto!important;bottom:calc(var(--b) + var(--u)*1.0)!important;width:calc(var(--u)*2.1)!important;height:calc(var(--u)*1.1)!important}',
  'html.mb-on #btnDodgeLeft{left:var(--m)!important;right:auto!important;top:auto!important;bottom:var(--b)!important;width:calc(var(--u)*1.0)!important;height:calc(var(--u)*.9)!important}',
  'html.mb-on #btnDodgeRight{left:calc(var(--m) + var(--u)*1.1)!important;right:auto!important;top:auto!important;bottom:var(--b)!important;width:calc(var(--u)*1.0)!important;height:calc(var(--u)*.9)!important}',
  /* 右手 */
  'html.mb-on #btnHeavy,html.mb-on #btnJab,html.mb-on #btnUlt,html.mb-on #btnSub{left:auto!important;top:auto!important;width:calc(var(--u)*1.3)!important;height:calc(var(--u)*1.1)!important}',
  'html.mb-on #btnHeavy{right:var(--mr)!important;bottom:var(--b)!important}',
  'html.mb-on #btnJab{right:calc(var(--mr) + var(--u)*1.4)!important;bottom:var(--b)!important}',
  'html.mb-on #btnUlt{right:var(--mr)!important;bottom:calc(var(--b) + var(--u)*1.2)!important}',
  'html.mb-on #btnSub{right:calc(var(--mr) + var(--u)*1.4)!important;bottom:calc(var(--b) + var(--u)*1.2)!important}',
  /* 橫屏：擂台全螢幕，HUD 疊在上方 */
  'html.mb-land .mb-stage{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;height:100dvh!important;max-width:none!important;max-height:none!important;margin:0!important;padding:0!important;z-index:0}',
  'html.mb-land .mb-stage canvas{width:100%!important;height:100%!important;display:block}',
  'html.mb-land .mb-hudbox{position:fixed!important;top:0;left:0;right:0;z-index:20;pointer-events:none;transform-origin:top center;margin:0!important;padding-top:env(safe-area-inset-top)!important}',
  'html.mb-land .mb-hudbox *{pointer-events:none}',
  /* 直立：預留底部操作區 */
  'html.mb-port body{padding-bottom:calc(var(--u)*2.4 + var(--b))!important;box-sizing:border-box}',
  '#mbHint{position:fixed;right:6px;top:calc(env(safe-area-inset-top) + 4px);z-index:60;pointer-events:none;font:11px/1.3 sans-serif;color:#fff;background:rgba(0,0,0,.45);padding:3px 7px;border-radius:10px;opacity:.75;display:none}',
  'html.mb-port #mbHint{display:block}'
  ].join('\n');
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var hint = document.createElement('div');
  hint.id = 'mbHint'; hint.textContent = '📱 建議橫放手機獲得最佳操作手感';

  /* ---- 3. 佈局偵測 ---- */
  function branchTop(el, canvas) { // 找出與 canvas 不同分支的最上層容器
    while (el.parentElement && !el.parentElement.contains(canvas)) el = el.parentElement;
    return el;
  }
  function tagLayout() {
    var canvas = document.querySelector('canvas'); if (!canvas) return;
    var stage = branchTop(canvas, document.body.contains(canvas) ? document.body : canvas);
    var s = canvas; while (s.parentElement && s.parentElement !== document.body) s = s.parentElement;
    s.classList.add('mb-stage');
    var hp = document.getElementById('playerHpBar');
    if (hp) { var h = branchTop(hp, canvas); if (h !== s && !h.contains(canvas)) h.classList.add('mb-hudbox'); }
    var cl = document.querySelector('.ctrl-cluster');
    if (cl) {
      Array.prototype.forEach.call(cl.querySelectorAll('*'), function (n) {
        if (n.tagName !== 'BUTTON' && n.querySelector('button')) n.classList.add('mb-flat');
      });
      Array.prototype.forEach.call(cl.children, function (n) {
        if (n.tagName !== 'BUTTON' && !n.querySelector('button') && BTN.indexOf(n.id) < 0) n.classList.add('mb-hide');
      });
    }
  }
  var timer;
  function apply() {
    var coarse = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
    var w = window.innerWidth, h = window.innerHeight;
    var land = w > h;
    var on = coarse || (land && h <= 500);
    de.classList.toggle('mb-on', on);
    de.classList.toggle('mb-land', on && land);
    de.classList.toggle('mb-port', on && !land);
    if (on) tagLayout();
    if (!hint.parentNode && document.body) document.body.appendChild(hint);
    clearTimeout(timer);
    timer = setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 120);
  }
  window.addEventListener('resize', function (e) { if (e.isTrusted) apply(); });
  window.addEventListener('orientationchange', function () { setTimeout(apply, 250); });
  if (window.visualViewport) visualViewport.addEventListener('resize', function () { apply(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply); else apply();
  setTimeout(apply, 600);

  /* ---- 4. 防斷觸：按住時手指滑動不中斷 ---- */
  var held = {};
  document.addEventListener('pointerdown', function (e) {
    var b = e.target.closest && e.target.closest('button');
    if (!b || BTN.indexOf(b.id) < 0) return;
    try { b.setPointerCapture(e.pointerId); } catch (_) {}
    held[e.pointerId] = b;
  }, true);
  function clr(e) { delete held[e.pointerId]; }
  document.addEventListener('pointerup', clr, true);
  document.addEventListener('lostpointercapture', clr, true);
  ['pointerleave','pointerout','mouseleave','mouseout','touchmove'].forEach(function (t) {
    document.addEventListener(t, function (e) {
      var b = e.target.closest && e.target.closest('button');
      if (b && BTN.indexOf(b.id) >= 0 && (e.pointerId === undefined || held[e.pointerId] || t === 'touchmove')) {
        e.stopImmediatePropagation();
        if (t === 'touchmove' && e.cancelable) e.preventDefault();
      }
    }, { capture: true, passive: false });
  });
})();

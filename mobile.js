/* mobile.js - 手機版：大廳可捲動、緊湊掌機按鍵、迷你血條、防斷觸/防縮放（不需修改 index.html） */
(function () {
  'use strict';
  var BTN = ['btnBlock','btnDodgeLeft','btnDodgeRight','btnJab','btnHeavy','btnSub','btnUlt'];
  var de = document.documentElement;
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- 防縮放 / 防反白 ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('meta[name=viewport]'), function (m) {
    m.content = 'width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover';
  });
  ['gesturestart','gesturechange','gestureend','selectstart','dblclick'].forEach(function (t) {
    document.addEventListener(t, function (e) { e.preventDefault(); }, { passive: false });
  });
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* ---------- CSS ---------- */
  var P = 'html.mb-on ';
  var css = [
  /* 基本 */
  P + '{--u:min(14vh,9vw);--fs:clamp(10px,calc(var(--u)*.22),13px);--m:max(8px,env(safe-area-inset-left));--mr:max(8px,env(safe-area-inset-right));--b:max(8px,env(safe-area-inset-bottom));-webkit-text-size-adjust:100%}',
  'html.mb-port{--u:min(14vw,9vh)}',
  P + 'body{-webkit-tap-highlight-color:transparent;overscroll-behavior:none}',
  P + '#gameCanvas{touch-action:none}',

  /* ===== 1/2. 大廳 / 商店 / 結算：可捲動、不再被垂直置中切掉 ===== */
  P + '.overlay-screen{inset:auto!important;top:0!important;left:0!important;right:0!important;bottom:auto!important;width:100%!important;height:100vh!important;height:100dvh!important;align-items:flex-start!important;justify-content:center!important;overflow-y:auto!important;overflow-x:hidden!important;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;touch-action:pan-y!important;padding:max(6px,env(safe-area-inset-top)) max(6px,env(safe-area-inset-right)) calc(max(10px,env(safe-area-inset-bottom)) + 14px) max(6px,env(safe-area-inset-left))!important}',
  P + '.overlay-screen>.lobby-card,' + P + '.overlay-screen>.shop-card,' + P + '.overlay-screen>.result-card{margin:auto!important;max-height:none!important}',
  P + '.lobby-card{padding:10px 10px!important;border-radius:14px!important}',
  P + '.lobby-header{padding-bottom:6px!important;margin-bottom:8px!important;gap:6px!important}',
  P + '.lobby-title{font-size:clamp(14px,4.2vw,19px)!important}',
  P + '.coin-pill{padding:4px 10px!important;font-size:12px!important}',
  P + '.lobby-header .hud-mini-btn{min-height:34px}',
  P + '.lobby-grid{gap:8px!important}',
  P + '.panel-box{padding:9px!important;border-radius:12px!important;justify-content:flex-start!important;gap:8px}',
  P + '.panel-heading{font-size:13px!important;margin-bottom:6px!important}',
  P + '.style-grid{gap:5px!important}',
  P + '.style-btn{padding:6px 3px!important;border-radius:10px!important;min-height:44px}',
  P + '.style-btn .st-name{font-size:12px!important}',
  P + '.style-btn .st-tag{font-size:9px!important;line-height:1.2}',
  P + '.style-preview-box{margin-top:6px!important;padding:8px!important;font-size:11px!important}',
  P + '.stat-bars-grid{gap:5px 10px!important;padding:6px 8px!important}',
  P + '.form-group{margin-bottom:8px!important}',
  P + '.custom-select{padding:10px 10px!important;font-size:14px!important}',
  P + '.diff-btn{padding:10px 4px!important}',
  P + '.equipped-banner{padding:6px 10px!important;margin-bottom:8px!important}',
  P + '.primary-cta{padding:12px!important;font-size:16px!important;margin-bottom:8px!important}',
  P + '.store-cta{padding:10px!important;font-size:13px!important}',
  P + '.shop-card{padding:10px!important;border-radius:14px!important}',
  P + '.glove-grid{grid-template-columns:repeat(auto-fill,minmax(130px,1fr))!important;gap:6px!important}',
  P + '.chest-slot{padding:8px!important}',
  P + '.chest-stage{padding:10px!important}',
  /* 橫放：左右雙欄各自捲動，開始按鈕固定在右欄底部 */
  'html.mb-land .overlay-screen>.lobby-card{height:calc(100dvh - 12px - env(safe-area-inset-top) - env(safe-area-inset-bottom))!important;margin:0 auto!important;display:flex!important;flex-direction:column;max-width:none!important}',
  'html.mb-land .lobby-header{flex-wrap:nowrap!important;flex:0 0 auto}',
  'html.mb-land #lobbyScreen .lobby-grid{display:grid!important;grid-template-columns:1.3fr 1fr!important;flex:1 1 auto;min-height:0}',
  'html.mb-land #lobbyScreen .panel-box{min-height:0;max-height:100%;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;touch-action:pan-y}',
  'html.mb-land #lobbyScreen .panel-box:last-child>div:last-child{position:sticky;bottom:-9px;background:#090e1a;padding-top:6px;margin-top:auto;z-index:2}',
  'html.mb-land #lobbyScreen .primary-cta{padding:10px!important;margin-bottom:6px!important}',

  /* ===== 3. 戰鬥按鈕：緊湊半透明、貼齊左右下角 ===== */
  P + '.ctrl-cluster{display:contents!important}',
  P + '.ctrl-row{display:contents!important}',
  P + '#combatControls{padding:0!important}',
  BTN.map(function (i) { return P + '#' + i; }).join(',') + '{position:fixed!important;z-index:30;margin:0!important;padding:2px!important;box-sizing:border-box;pointer-events:auto;touch-action:none!important;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;min-width:0!important;min-height:0!important;line-height:1.1;text-align:center;overflow:hidden;font-size:var(--fs)!important;border-radius:calc(var(--u)*.22)!important;border-width:1.5px!important}',
  BTN.map(function (i) { return P + '#' + i + ':not(.disabled)'; }).join(',') + '{opacity:.78}',
  P + '.act-btn:active:not(.disabled),' + P + '.act-btn.pressed:not(.disabled){opacity:1!important}',
  P + '.act-btn small{display:none!important}',
  P + '#btnHeavy small,' + P + '#btnDodgeLeft small,' + P + '#btnDodgeRight small{display:none!important}',
  /* 左手：格擋 + 左右閃 */
  P + '#btnBlock{left:var(--m)!important;right:auto!important;top:auto!important;bottom:calc(var(--b) + var(--u)*1.0)!important;width:calc(var(--u)*2.1)!important;height:calc(var(--u)*.95)!important}',
  P + '#btnDodgeLeft{left:var(--m)!important;right:auto!important;top:auto!important;bottom:var(--b)!important;width:calc(var(--u)*1.0)!important;height:calc(var(--u)*.9)!important}',
  P + '#btnDodgeRight{left:calc(var(--m) + var(--u)*1.1)!important;right:auto!important;top:auto!important;bottom:var(--b)!important;width:calc(var(--u)*1.0)!important;height:calc(var(--u)*.9)!important}',
  /* 橫屏左手微調：格擋移到左側中間偏下；左右閃加寬並拉開間距 */
  "html.mb-land #btnBlock{left:max(2px,env(safe-area-inset-left))!important;top:calc(58% - var(--u)*.475)!important;bottom:auto!important}",
  "html.mb-land #btnDodgeLeft,html.mb-land #btnDodgeRight{width:calc(var(--u)*1.22)!important}",
  "html.mb-land #btnDodgeRight{left:calc(var(--m) + var(--u)*1.22 + 12px)!important}",
  /* 右手：重拳 輕拳 / 大招 副技 */
  P + '#btnHeavy,' + P + '#btnJab,' + P + '#btnUlt,' + P + '#btnSub{left:auto!important;top:auto!important;width:calc(var(--u)*1.3)!important;height:calc(var(--u)*1.0)!important}',
  P + '#btnHeavy{right:var(--mr)!important;bottom:var(--b)!important}',
  P + '#btnJab{right:calc(var(--mr) + var(--u)*1.4)!important;bottom:var(--b)!important}',
  P + '#btnUlt{right:var(--mr)!important;bottom:calc(var(--b) + var(--u)*1.1)!important}',
  P + '#btnSub{right:calc(var(--mr) + var(--u)*1.4)!important;bottom:calc(var(--b) + var(--u)*1.1)!important}',

  /* ===== 4. HUD 迷你化 / 隱藏 ===== */
  P + '#combatHud{padding:max(4px,env(safe-area-inset-top)) var(--mr) 0 var(--m)!important;gap:6px!important}',
  P + '.hud-box{padding:3px 6px!important;border-radius:8px!important;opacity:.88}',
  P + '.hud-top-row{margin-bottom:2px!important;font-size:10px!important;gap:4px!important}',
  P + '#hudPlayerName,' + P + '#hudAiName{display:none!important}',
  P + '.role-tag{font-size:9px!important;padding:0 4px!important;margin-right:0!important}',
  P + '#hudPlayerHpNum,' + P + '#hudAiHpNum{font-size:10px!important}',
  P + '.kd-dot{width:7px!important;height:7px!important}',
  P + '.bar-track{height:6px!important}',
  P + '.bar-track.mini{height:3px!important}',
  P + '.sub-bars-row{margin-top:2px!important;gap:4px!important}',
  P + '.hud-box .bar-track.mini[style]{margin-top:2px!important}',
  P + '.hawk-gauge-wrap{margin-top:2px!important}',
  P + '.hawk-stage-tag{font-size:8px!important;min-width:0!important}',
  P + '.round-badge{font-size:10px!important;padding:2px 8px!important}',
  P + '#hudStatusBanner{font-size:10px!important;min-height:12px!important}',
  P + '.hud-center{gap:2px!important}',
  P + '.hud-mini-btn{padding:3px 7px!important;font-size:10px!important}',
  'html.mb-on.mb-hud-off #combatHud .hud-box{display:none!important}',

  /* 角落小按鈕 */
  '#mbHudBtn{position:fixed;left:50%;transform:translateX(-50%);bottom:max(4px,env(safe-area-inset-bottom));z-index:45;display:none;font:700 10px/1 sans-serif;color:#e2e8f0;background:rgba(30,41,59,.72);border:1px solid #475569;border-radius:999px;padding:6px 9px;touch-action:manipulation;-webkit-user-select:none;user-select:none}',
  'html.mb-on #mbHudBtn.show{display:block}',
  '#mbHint{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(max(4px,env(safe-area-inset-bottom)) + 26px);z-index:44;pointer-events:none;font:10px/1.2 sans-serif;color:#fff;background:rgba(0,0,0,.4);padding:2px 8px;border-radius:999px;opacity:.65;display:none;white-space:nowrap}',
  '#mbHint.show{display:block}'
  ].join('\n');
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* ---------- UI 元件 ---------- */
  var hudBtn = document.createElement('button');
  hudBtn.type = 'button'; hudBtn.id = 'mbHudBtn';
  var hint = document.createElement('div');
  hint.id = 'mbHint'; hint.textContent = '建議橫放手機';
  function hudOff() { return de.classList.contains('mb-hud-off'); }
  function paintBtn() { hudBtn.textContent = hudOff() ? '血條：隱藏' : '血條：精簡'; }
  try { if (localStorage.getItem('mbHudOff') === '1') de.classList.add('mb-hud-off'); } catch (e) {}
  hudBtn.addEventListener('click', function () {
    de.classList.toggle('mb-hud-off');
    try { localStorage.setItem('mbHudOff', hudOff() ? '1' : '0'); } catch (e) {}
    paintBtn();
  });
  function mount() { document.body.appendChild(hudBtn); document.body.appendChild(hint); paintBtn(); }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);

  /* ---------- 佈局偵測 ---------- */
  var fighting = false, hintTimer;
  function apply() {
    var coarse = (window.matchMedia && matchMedia('(pointer:coarse)').matches) || 'ontouchstart' in window;
    var w = window.innerWidth, h = window.innerHeight, land = w > h;
    var on = coarse || (land && h <= 500);
    de.classList.toggle('mb-on', on);
    de.classList.toggle('mb-land', on && land);
    de.classList.toggle('mb-port', on && !land);
  }
  function tick() {
    var ctl = $('combatControls');
    var f = !!ctl && !ctl.classList.contains('hidden') && de.classList.contains('mb-on');
    hudBtn.classList.toggle('show', f);
    if (f && !fighting && de.classList.contains('mb-port')) {
      hint.classList.add('show'); clearTimeout(hintTimer);
      hintTimer = setTimeout(function () { hint.classList.remove('show'); }, 4000);
    }
    if (!f) hint.classList.remove('show');
    fighting = f;
  }
  window.addEventListener('resize', apply);
  window.addEventListener('orientationchange', function () {
    apply(); setTimeout(function () { apply(); window.dispatchEvent(new Event('resize')); }, 300);
  });
  if (window.visualViewport) visualViewport.addEventListener('resize', apply);
  apply(); setInterval(tick, 400);

  /* ---------- 防斷觸：按住（重拳蓄力/格擋）時手指滑出也不中斷 ---------- */
  var held = {};
  function btnOf(e) { var b = e.target && e.target.closest && e.target.closest('button'); return b && BTN.indexOf(b.id) >= 0 ? b : null; }
  document.addEventListener('pointerdown', function (e) {
    var b = btnOf(e); if (!b) return;
    try { b.setPointerCapture(e.pointerId); } catch (_) {}
    held[e.pointerId] = true;
  }, true);
  function clr(e) { delete held[e.pointerId]; }
  document.addEventListener('pointerup', clr, true);
  document.addEventListener('pointercancel', clr, true);
  ['pointerleave','pointerout','mouseleave','mouseout'].forEach(function (t) {
    document.addEventListener(t, function (e) {
      if (btnOf(e) && held[e.pointerId]) e.stopImmediatePropagation();
    }, true);
  });
  document.addEventListener('touchmove', function (e) {
    if (btnOf(e) && e.cancelable) e.preventDefault();
  }, { capture: true, passive: false });
  /* ================= 技能 / 大招：注水充能 + 滿格單次柔和閃光（電腦版與手機版皆適用） ================= */
  var fxCss = [
  '#btnSub,#btnUlt{position:relative;overflow:hidden;isolation:isolate}',
  '#btnSub>span,#btnSub>small,#btnUlt>span,#btnUlt>small{position:relative;z-index:2;text-shadow:0 1px 2px rgba(0,0,0,.65)}',
  '.mb-fx{position:absolute;inset:0;border-radius:inherit;overflow:hidden;pointer-events:none;z-index:0;--mb-c1:#f59e0b;--mb-c2:#fde047;--mb-ws:24px;--mb-wd:2.4s;--mb-ta:mbTexY;--mb-td:3s;--mb-tex:none}',
  '.mb-fill{position:absolute;left:0;right:0;bottom:0;height:0;transition:height .14s linear;pointer-events:none}',
  '.mb-fill::after{content:"";position:absolute;inset:0;background:linear-gradient(to top,var(--mb-c1) 0%,var(--mb-c2) 100%);-webkit-mask-image:linear-gradient(to top,rgba(0,0,0,.85),rgba(0,0,0,.2));mask-image:linear-gradient(to top,rgba(0,0,0,.85),rgba(0,0,0,.2));box-shadow:inset 0 0 12px 1px var(--mb-c2)}',
  '.mb-burst{position:absolute;inset:0;opacity:0;pointer-events:none;z-index:2;mix-blend-mode:screen;background:radial-gradient(circle at 50% 60%,#fff 0,var(--mb-c2) 40%,transparent 75%)}',
  '.mb-flash .mb-burst{animation:mbBurst .75s ease-out 1}',
  '@keyframes mbBurst{0%{opacity:0;transform:scale(.6)}12%{opacity:.95;transform:scale(1)}100%{opacity:0;transform:scale(1.25)}}',
  '.mb-fill::before{content:"";position:absolute;left:0;right:0;top:0;height:1.5px;z-index:1;background:var(--mb-c2);box-shadow:0 0 6px 1px var(--mb-c2),0 -1px 10px var(--mb-c2);transition:opacity .2s}',
  '.mb-empty .mb-fill::before,.mb-ready .mb-fill::before{opacity:0}',
  '.mb-ult .mb-fill::after{filter:saturate(1.35) brightness(1.15)}',
  '.mb-sheen{position:absolute;top:0;bottom:0;left:-70%;width:60%;opacity:0;background:linear-gradient(105deg,transparent,rgba(255,255,255,.55),transparent);pointer-events:none}',
  '.mb-ready .mb-fx{box-shadow:inset 0 0 0 1.5px var(--mb-c2),inset 0 0 8px rgba(255,255,255,.16)}',
  '.mb-flash .mb-fx{animation:mbRing .55s ease-out 1}',
  '.mb-flash .mb-sheen{animation:mbSheen .5s ease-out 1}',
  '.mb-pct{position:absolute;top:2px;right:4px;z-index:3;font:900 11px/1 sans-serif;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.8);pointer-events:none;letter-spacing:.02em}',
  'html.mb-on .mb-pct{font-size:9px;top:1px;right:3px}',
  '@keyframes mbTexY{to{background-position:0 -48px}}',
  '@keyframes mbTexX{to{background-position:60px 0}}',
  '@keyframes mbSheen{0%{left:-70%;opacity:0}20%{opacity:.95}100%{left:120%;opacity:0}}',
  '@keyframes mbRing{0%{box-shadow:inset 0 0 0 0 transparent}35%{box-shadow:inset 0 0 14px 2px var(--mb-c2)}100%{box-shadow:inset 0 0 0 1.5px var(--mb-c2),inset 0 0 8px rgba(255,255,255,.16)}}'
  ].join('\n');
  var st2 = document.createElement('style'); st2.textContent = fxCss; document.head.appendChild(st2);

  /* 9 種流派專屬配色與質感（以 data.js 的流派 id 對應） */
  var DOTS = 'radial-gradient(circle at 30% 70%,rgba(255,255,255,.45) 0 2px,transparent 3px) 0 0/16px 16px';
  var FX = {
    ghost:    { c1:'#6d28d9', c2:'#2dd4bf', ws:26, wd:2.8, ta:'mbTexY', td:3.2, tex:DOTS },
    chronos:  { c1:'#d97706', c2:'#fde047', ws:30, wd:3.0, ta:'mbTexX', td:2.2, tex:'repeating-linear-gradient(90deg,rgba(255,255,255,.3) 0 2px,transparent 2px 9px)' },
    slugger:  { c1:'#dc2626', c2:'#fb923c', ws:14, wd:.9,  ta:'mbTexY', td:.9,  tex:'radial-gradient(circle at 50% 100%,rgba(255,240,150,.6) 0 3px,transparent 4px) 0 0/12px 14px' },
    counter:  { c1:'#1d4ed8', c2:'#67e8f9', ws:20, wd:1.1, ta:'mbTexX', td:.7,  tex:'repeating-linear-gradient(115deg,transparent 0 6px,rgba(255,255,255,.5) 6px 7px,transparent 7px 14px)' },
    hitman:   { c1:'#9333ea', c2:'#a855f7', ws:22, wd:1.8, ta:'mbTexX', td:1.8, tex:'linear-gradient(105deg,transparent 40%,rgba(255,255,255,.6) 50%,transparent 60%) 0 0/60px 100%' },
    hawk:     { c1:'#047857', c2:'#5eead4', ws:18, wd:.8,  ta:'mbTexX', td:.8,  tex:'repeating-linear-gradient(100deg,transparent 0 10px,rgba(255,255,255,.4) 10px 12px,transparent 12px 28px)' },
    ironfist: { c1:'#92400e', c2:'#fcd34d', ws:34, wd:4.0, ta:'none',   td:1,   tex:'repeating-linear-gradient(0deg,rgba(255,255,255,.22) 0 1px,rgba(0,0,0,.18) 1px 3px)' },
    handslow: { c1:'#475569', c2:'#bae6fd', ws:28, wd:2.2, ta:'mbTexX', td:2.4, tex:'linear-gradient(90deg,transparent,rgba(255,255,255,.5),transparent) 0 0/40px 100%' },
    wolf:     { c1:'#0284c7', c2:'#e0f2fe', ws:24, wd:2.4, ta:'mbTexY', td:2.0, tex:'radial-gradient(circle,rgba(255,255,255,.9) 0 1px,transparent 2px) 0 0/14px 14px' }
  };

  function makeFx(btn, isUlt) {
    var fx = document.createElement('i'); fx.className = 'mb-fx' + (isUlt ? ' mb-ult' : '');
    var fill = document.createElement('i'); fill.className = 'mb-fill';
    var sheen = document.createElement('i'); sheen.className = 'mb-sheen';
    var burst = document.createElement('i'); burst.className = 'mb-burst';
    fx.appendChild(fill); fx.appendChild(sheen); fx.appendChild(burst);
    var pct = document.createElement('b'); pct.className = 'mb-pct'; pct.textContent = '0%';
    btn.insertBefore(fx, btn.firstChild); btn.appendChild(pct);
    return { btn: btn, fx: fx, fill: fill, pct: pct, last: -1, ready: false, ft: 0 };
  }
  var meters = {};
  function ensure() {
    var out = [];
    [['btnSub', false], ['btnUlt', true]].forEach(function (d) {
      var b = $(d[0]); if (!b) return;
      var m = meters[d[0]];
      if (!m || !b.contains(m.fx)) m = meters[d[0]] = makeFx(b, d[1]);
      out.push(m);
    });
    return out;
  }
  function mixHex(hex, k) {
    var h = String(hex).replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&');
    var n = parseInt(h, 16); if (isNaN(n)) return '#f59e0b';
    function c(v) { return ('0' + Math.max(0, Math.min(255, Math.round(v * k))).toString(16)).slice(-2); }
    return '#' + c((n >> 16) & 255) + c((n >> 8) & 255) + c(n & 255);
  }
  function styleFx(m, id, sd) {
    var f = FX[id];
    if (!f) { var c = (sd && sd.color) || '#f59e0b'; f = { c1: c, c2: '#ffffff', ws: 24, wd: 2.4, ta: 'mbTexY', td: 3, tex: DOTS }; }
    var s = m.fx.style;
    /* 依流派主色 (STYLES[id].color) 自動換色 */
    var c2 = (sd && sd.color) ? sd.color : f.c2;
    var c1 = (sd && sd.color) ? mixHex(sd.color, 0.55) : f.c1;
    s.setProperty('--mb-c1', c1); s.setProperty('--mb-c2', c2);
    s.setProperty('--mb-ws', f.ws + 'px'); s.setProperty('--mb-wd', f.wd + 's');
    s.setProperty('--mb-ta', f.ta); s.setProperty('--mb-td', f.td + 's'); s.setProperty('--mb-tex', f.tex);
  }
  var subTxt = null, ultBarW = null;
  function pctOfSub() {
    var t = ($('btnSubSub') || {}).textContent || '';
    if (t.indexOf('就緒') >= 0) return 100;
    var m = /(\d+)\s*%/.exec(t); return m ? +m[1] : 0;
  }
  function pctOfUlt() {
    var bar = $('playerUltBar');
    if (bar && bar.style.width) { var v = parseFloat(bar.style.width); if (!isNaN(v)) return Math.floor(v); }
    var t = ($('btnUltLabel') || {}).textContent || '';
    if (/時停|霸體/.test(t)) return 100;
    var m = /(\d+)\s*%/.exec(t); return m ? +m[1] : 0;
  }
  function detectStyle(ms) {
    var lab = ($('btnSubLabel') || {}).textContent || '';
    if (lab === subTxt) return; subTxt = lab;
    var S = (window.GAME_DATA && window.GAME_DATA.STYLES) || {}, hit = null;
    Object.keys(S).forEach(function (k) { if (S[k].subName && lab.indexOf(S[k].subName) >= 0) hit = S[k]; });
    ms.forEach(function (m) { styleFx(m, hit && hit.id, hit); });
  }
  function update(m, p) {
    p = Math.max(0, Math.min(100, p));
    if (p !== m.last) {
      m.fill.style.height = p + '%';
      m.pct.textContent = p + '%';
      m.fx.classList.toggle('mb-empty', p <= 0);
    }
    var ready = p >= 100;
    if (ready !== m.ready) {
      m.btn.classList.toggle('mb-ready', ready);
      if (ready) {
        m.btn.classList.remove('mb-flash'); void m.btn.offsetWidth; m.btn.classList.add('mb-flash');
        clearTimeout(m.ft); m.ft = setTimeout(function () { m.btn.classList.remove('mb-flash'); }, 650);
      } else m.btn.classList.remove('mb-flash');
      m.ready = ready;
    }
    m.last = p;
  }
  function loop() {
    var ms = ensure();
    if (ms.length === 2) {
      detectStyle(ms);
      update(ms[0], pctOfSub());
      update(ms[1], pctOfUlt());
    }
    requestAnimationFrame(loop);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loop); else loop();
})();

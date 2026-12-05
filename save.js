/* save.js - 自動存檔 + 跨裝置存檔碼 */
window.initSave = function (game) {
  'use strict';
  var KEY = 'untitledBoxingSave';
  var SALT = 'UBD#wolf-fang#7391';
  var profile = game.playerProfile;
  var sfx = game.sfx;
  var last = '';

  function hash(text) {
    var s = SALT + text + SALT, a = 0x811c9dc5, b = 0x01000193;
    for (var i = 0; i < s.length; i++) {
      a = Math.imul(a ^ s.charCodeAt(i), 16777619);
      b = Math.imul(b ^ s.charCodeAt(s.length - 1 - i), 2246822519);
    }
    return (a >>> 0).toString(36) + '-' + (b >>> 0).toString(36);
  }

  function encode() {
    var body = btoa(JSON.stringify({
      c: profile.coins,
      u: profile.unlockedGloves,
      e: profile.equippedGloveId,
      m: sfx.muted ? 1 : 0,
      v: Math.round((typeof sfx.volume === 'number' ? sfx.volume : 1) * 100)
    }));
    return 'UBD1.' + body + '.' + hash(body);
  }

  function decode(code) {
    try {
      var p = String(code).replace(/\s/g, '').split('.');
      if (p.length !== 3 || p[0] !== 'UBD1' || hash(p[1]) !== p[2]) return null;
      var d = JSON.parse(atob(p[1]));
      if (!Number.isInteger(d.c) || d.c < 0 || !Array.isArray(d.u)) return null;
      if (!d.u.every(function (id) { return typeof id === 'string' && /^\w+$/.test(id); })) return null;
      if (d.v === undefined) d.v = 100;
      if (!Number.isInteger(d.v) || d.v < 0 || d.v > 100) return null;
      return d;
    } catch (_) { return null; }
  }

  function updateScreen() {
    game.refresh();
    document.getElementById('btnMute').textContent = sfx.muted ? '🔇' : '🔊';
    document.getElementById('btnMuteLobby').textContent = sfx.muted ? '🔇 音效關' : '🔊 音效開';
  }

  function apply(d) {
    profile.coins = d.c;
    profile.unlockedGloves = d.u.slice();
    if (profile.unlockedGloves.indexOf('classic_red') < 0) profile.unlockedGloves.unshift('classic_red');
    profile.equippedGloveId = profile.unlockedGloves.indexOf(d.e) >= 0 ? d.e : 'classic_red';
    sfx.setVolume(d.v / 100);
    sfx.setMuted(!!d.m);
    if (sfx.syncVolumeUI) sfx.syncVolumeUI();
    updateScreen();
  }

  function save() {
    try {
      var code = encode();
      if (code === last) return;
      localStorage.setItem(KEY, code);
      last = code;
    } catch (err) { console.warn('存檔失敗', err); }
  }

  /* 讀取本機存檔；驗證失敗時另存備份，改用初始進度 */
  try {
    var stored = localStorage.getItem(KEY);
    if (stored) {
      var data = decode(stored);
      if (data) apply(data);
      else localStorage.setItem(KEY + '_bad', stored);
    }
  } catch (err) { console.warn('讀檔失敗', err); }
  save();

  /* 資料一有變動就存檔 */
  setInterval(save, 300);
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', save);

  function exportCode() {
    var code = encode();
    if (navigator.clipboard) navigator.clipboard.writeText(code).catch(function () {});
    window.prompt('請全選並複製這串存檔碼：', code);
  }

  function importCode() {
    var code = window.prompt('請貼上存檔碼：');
    if (!code) return;
    var d = decode(code);
    if (!d) { window.alert('❌ 存檔碼無效（不完整或被修改過）'); return; }
    if (!window.confirm('匯入後會覆蓋目前進度（金幣 ' + d.c + '），確定嗎？')) return;
    apply(d);
    save();
    window.alert('✅ 匯入成功！');
  }

  /* 在大廳加入兩個按鈕 */
  var row = document.createElement('div');
  row.style.cssText = 'display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:8px;';
  [['btnExportSave', '📤 匯出存檔碼', exportCode], ['btnImportSave', '📥 匯入存檔碼', importCode]].forEach(function (b) {
    var el = document.createElement('button');
    el.type = 'button';
    el.id = b[0];
    el.className = 'hud-mini-btn';
    el.style.cssText = 'padding:9px; font-size:12px;';
    el.textContent = b[1];
    el.addEventListener('click', b[2]);
    row.appendChild(el);
  });
  document.getElementById('btnOpenShop').insertAdjacentElement('afterend', row);
};

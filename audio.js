/* audio.js - 音效合成模組
 * 只替換原 sfx 物件的「函式」，不換掉物件本身，
 * 因此 sfx.muted、音訊狀態與 save.js 的參照都維持不變。
 * 掛鉤必須放在 initSave 之前。
 */
(function () {
  'use strict';


  /* ---- iPhone 風格音量條 ---- */
  function mountVolumeSlider(sfx) {
    var tries = 0;
    function findBtn() {
      return document.getElementById('btnMuteLobby') || document.getElementById('btnMute');
    }
    function build(btn) {
      if (document.getElementById('sfxVolumeBar')) return;
      var bar = document.createElement('div');
      bar.id = 'sfxVolumeBar';
      bar.style.cssText = 'position:relative; display:inline-block; vertical-align:middle; width:120px; height:34px;' +
        'margin-left:8px; border-radius:17px; overflow:hidden; cursor:pointer; user-select:none; -webkit-user-select:none;' +
        'touch-action:none; background:rgba(255,255,255,0.18); border:1px solid rgba(255,255,255,0.28);' +
        '-webkit-backdrop-filter:blur(14px) saturate(160%); backdrop-filter:blur(14px) saturate(160%);' +
        'box-shadow:0 2px 10px rgba(0,0,0,0.25);';
      var fill = document.createElement('div');
      fill.style.cssText = 'position:absolute; left:0; top:0; bottom:0; width:100%; background:rgba(255,255,255,0.85);';
      var label = document.createElement('div');
      label.style.cssText = 'position:absolute; inset:0; display:flex; align-items:center; justify-content:space-between;' +
        'padding:0 12px; font:600 13px/1 -apple-system,BlinkMacSystemFont,sans-serif; color:#fff;' +
        'mix-blend-mode:difference; pointer-events:none;';
      var icon = document.createElement('span');
      var pct = document.createElement('span');
      label.appendChild(icon);
      label.appendChild(pct);
      bar.appendChild(fill);
      bar.appendChild(label);
      btn.insertAdjacentElement('afterend', bar);

      sfx.syncVolumeUI = function () {
        var p = Math.round(sfx.volume * 100);
        var shown = sfx.muted ? 0 : p;
        fill.style.width = shown + '%';
        pct.textContent = shown + '%';
        icon.textContent = shown === 0 ? '🔇' : shown < 50 ? '🔉' : '🔊';
        var b1 = document.getElementById('btnMute');
        var b2 = document.getElementById('btnMuteLobby');
        if (b1) b1.textContent = sfx.muted ? '🔇' : '🔊';
        if (b2) b2.textContent = sfx.muted ? '🔇 音效關' : '🔊 音效開';
      };

      var dragging = false;
      function setFromEvent(e) {
        var r = bar.getBoundingClientRect();
        var v = (e.clientX - r.left) / r.width;
        v = Math.max(0, Math.min(1, v));
        v = Math.round(v * 100) / 100;
        sfx.setVolume(v);
      }
      bar.addEventListener('pointerdown', function (e) {
        dragging = true;
        try { bar.setPointerCapture(e.pointerId); } catch (_) {}
        try { sfx.init(); } catch (_) {}
        setFromEvent(e);
        e.preventDefault();
      });
      bar.addEventListener('pointermove', function (e) {
        if (dragging) { setFromEvent(e); e.preventDefault(); }
      });
      function end() {
        if (!dragging) return;
        dragging = false;
        try { sfx.click(); } catch (_) {}
      }
      bar.addEventListener('pointerup', end);
      bar.addEventListener('pointercancel', end);
      sfx.syncVolumeUI();
    }
    function tryMount() {
      var btn = findBtn();
      if (btn) { build(btn); return; }
      if (++tries < 40) setTimeout(tryMount, 250);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tryMount);
    else tryMount();
  }

  window.applyAudio = function (deps) {
    var sfx = deps && deps.sfx;
    if (!sfx) return;
    var bumpHype = deps.bumpHype || function () {};

    Object.assign(sfx, {
        init() {
          try {
            if (!this.ctx) {
              const AC = window.AudioContext || window.webkitAudioContext;
              if (AC) {
                this.ctx = new AC();
                const comp = this.ctx.createDynamicsCompressor();
                comp.threshold.value = -16;
                comp.ratio.value = 6;
                this.master = this.ctx.createGain();
                this.master.gain.value = this.muted ? 0 : 0.85 * this.volume;
                this.master.connect(comp);
                comp.connect(this.ctx.destination);
                const len = Math.floor(this.ctx.sampleRate * 2);
                const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
                const d = buf.getChannelData(0);
                for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
                this.noiseBuf = buf;
              }
            }
            if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
          } catch (_) {}
        },

        /* ---- 全局音量倍率 (0.0 ~ 1.0) ---- */
        applyGain() {
          if (!this.master) return;
          const g = this.muted ? 0 : 0.85 * this.volume;
          try { this.master.gain.setTargetAtTime(g, this.ctx.currentTime, 0.015); }
          catch (_) { this.master.gain.value = g; }
        },

        setVolume(v) {
          v = Number(v);
          if (!isFinite(v)) v = 1;
          this.volume = Math.max(0, Math.min(1, v));
          this.muted = this.volume === 0;
          this.applyGain();
          if (this.muted) this.chargeStop();
          if (this.syncVolumeUI) this.syncVolumeUI();
        },

        setMuted(m) {
          this.muted = !!m;
          if (!this.muted && this.volume === 0) this.volume = 1;
          this.applyGain();
          if (this.muted) this.chargeStop();
          if (this.syncVolumeUI) this.syncVolumeUI();
        },

        /* ---- building blocks ---- */
        // oscillator with pitch sweep + attack/decay envelope
        tone(f1, f2, dur, type = 'sine', vol = 0.16, delay = 0) {
          if (!this.ctx || this.muted) return;
          try {
            const t0 = this.ctx.currentTime + delay;
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(Math.max(20, f1), t0);
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.004);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
            osc.connect(g);
            g.connect(this.master);
            osc.start(t0);
            osc.stop(t0 + dur + 0.03);
          } catch (_) {}
        },

        // filtered noise with a sweeping cutoff (whooshes, cracks, shatters)
        noise(dur, vol, filt = 'bandpass', f1 = 1200, f2 = 1200, q = 1, delay = 0) {
          if (!this.ctx || this.muted || !this.noiseBuf) return;
          try {
            const t0 = this.ctx.currentTime + delay;
            const src = this.ctx.createBufferSource();
            src.buffer = this.noiseBuf;
            src.loop = true;
            const bq = this.ctx.createBiquadFilter();
            bq.type = filt;
            bq.Q.value = q;
            bq.frequency.setValueAtTime(Math.max(30, f1), t0);
            bq.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t0 + dur);
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + Math.min(0.012, dur * 0.3));
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
            src.connect(bq);
            bq.connect(g);
            g.connect(this.master);
            src.start(t0, Math.random() * 1.5);
            src.stop(t0 + dur + 0.03);
          } catch (_) {}
        },

        thud(power = 1) {
          this.tone(170, 42, 0.16 * (0.8 + power * 0.4), 'sine', 0.30 * power);
          this.noise(0.09, 0.22 * power, 'lowpass', 1800, 220, 0.7);
        },
        crack(power = 1) {
          this.noise(0.05, 0.20 * power, 'highpass', 2600, 1800, 0.8);
        },

        /* ---- punches: swing (air) + hit (impact) with a signature per style ---- */
        swing(sid, kind, charge = 0) {
          if (!this.ctx) return;
          if (kind === 'sub' && sid === 'ghost') return; // 無影刺拳：完全無聲
          const heavy = kind === 'heavy' || kind === 'ult';
          const v = heavy ? 1 : 0.6;
          this.noise(heavy ? 0.22 : 0.09, 0.12 * v, 'bandpass', heavy ? 500 : 1400, heavy ? 1800 : 3200, 1.2);
          switch (sid) {
            case 'hitman':
              // 死神鐮刀劃破空氣：高頻鋸齒波掃頻 + 清脆金屬刀鋒鳴響
              this.tone(3400, 700, heavy ? 0.16 : 0.09, 'sawtooth', 0.06 * v);
              this.noise(heavy ? 0.16 : 0.08, 0.07 * v, 'highpass', 4500, 7500, 0.9);
              this.tone(4200, 3900, 0.18, 'sine', 0.03 * v, 0.03);
              this.tone(6300, 5900, 0.12, 'sine', 0.015 * v, 0.035);
              break;
            case 'slugger':
              this.tone(95, 48, heavy ? 0.3 : 0.12, 'sawtooth', 0.12 * v + charge * 0.12);
              break;
            case 'counter':
              this.tone(1500, 1000, 0.06, 'triangle', 0.06 * v);
              break;
            case 'hawk':
              this.tone(900, 2200, 0.1, 'sawtooth', 0.045 * v);
              break;
            case 'ghost':
              this.tone(1200, 1700, 0.1, 'sine', 0.035 * v);
              break;
            case 'chronos':
              this.tone(880, 880, 0.04, 'sine', 0.05 * v);
              this.tone(1320, 1320, 0.05, 'sine', 0.035 * v, 0.05);
              break;
            case 'ironfist':
              this.tone(70, 38, 0.25, 'square', 0.09 * v);
              break;
            case 'handslow':
              this.noise(0.05, 0.08, 'bandpass', 2600, 4200, 1.5, 0.045);
              break;
            case 'wolf':
              this.tone(210, 110, 0.14, 'sawtooth', 0.06 * v);
              this.tone(160, 90, 0.12, 'sawtooth', 0.05 * v, 0.07);
              break;
          }
        },

        hit(sid, kind, power = 1) {
          const heavy = kind === 'heavy';
          const p = (heavy ? 1.1 : 0.7) * power;
          this.thud(p);
          if (sid !== 'hawk') this.crack(p * 0.8);
          switch (sid) {
            case 'hitman':
              // 鐮刃入肉：鋸齒下滑 + 金屬刀鋒餘鳴
              this.tone(2600, 350, 0.14, 'sawtooth', 0.08 * p);
              this.noise(0.1, 0.09 * p, 'highpass', 5000, 3000);
              this.tone(3900, 3700, 0.22, 'sine', 0.04 * p, 0.02);
              this.tone(5900, 5600, 0.15, 'sine', 0.02 * p, 0.025);
              break;
            case 'slugger':
              if (heavy) this.tone(80, 28, 0.4, 'sine', 0.32 * p);
              break;
            case 'counter':
              this.tone(1760, 1760, 0.22, 'sine', 0.08 * p);
              this.tone(2637, 2637, 0.18, 'sine', 0.04 * p, 0.01);
              break;
            case 'hawk':
              // 打沙包：皮革拍擊 + 填充物吸震的沉悶低頻重擊
              this.tone(95, 38, 0.26, 'sine', 0.34 * p);
              this.tone(60, 32, 0.32, 'sine', 0.22 * p, 0.02);
              this.noise(0.09, 0.2 * p, 'lowpass', 1100, 260, 0.9);
              this.noise(0.05, 0.1 * p, 'bandpass', 1800, 900, 1.2);
              this.noise(0.22, 0.1 * p, 'lowpass', 420, 120, 0.7, 0.03);
              break;
            case 'ghost':
              this.tone(1320, 880, 0.3, 'sine', 0.07 * p);
              this.tone(1980, 1320, 0.3, 'sine', 0.04 * p, 0.03);
              break;
            case 'chronos':
              this.tone(1046, 1046, 0.35, 'sine', 0.07 * p);
              this.tone(1568, 1568, 0.3, 'sine', 0.04 * p, 0.02);
              this.noise(0.03, 0.08, 'highpass', 4000, 4000);
              break;
            case 'ironfist':
              this.tone(220, 215, 0.5, 'triangle', 0.14 * p);
              this.tone(342, 340, 0.45, 'triangle', 0.1 * p);
              this.tone(60, 30, 0.35, 'sine', 0.22 * p);
              break;
            case 'handslow':
              this.noise(0.04, 0.12 * p, 'highpass', 3500, 3500);
              break;
            case 'wolf':
              this.noise(0.03, 0.14 * p, 'highpass', 3000, 3000);
              this.noise(0.03, 0.14 * p, 'highpass', 3000, 3000, 1, 0.06);
              this.tone(180, 90, 0.15, 'sawtooth', 0.07 * p);
              break;
          }
          if (heavy) this.cheer(0.25 * power);
        },

        preview(sid) {
          this.swing(sid, 'jab');
          this.hit(sid, 'jab', 0.5);
        },

        // legacy helpers
        jab() { this.thud(0.5); this.crack(0.5); },
        heavy(r = 0) { this.thud(1.0 + r * 0.5); this.tone(90, 35, 0.3, 'sawtooth', 0.16 + r * 0.08); },
        barragePunch(step = 1) {
          const k = Math.min(1, step / 14);
          this.thud(0.45 + k * 0.25);
          this.tone(520 + k * 700, 260 + k * 300, 0.06, 'square', 0.05);
          this.noise(0.05, 0.08, 'highpass', 2500, 2500);
        },

        /* ---- defence ---- */
        block() {
          this.tone(1250, 1180, 0.16, 'square', 0.06);
          this.tone(1870, 1700, 0.12, 'square', 0.04);
          this.tone(420, 300, 0.1, 'triangle', 0.14);
          this.noise(0.05, 0.14, 'highpass', 3000, 3000);
        },
        guardBreak() {
          this.noise(0.5, 0.26, 'highpass', 7000, 1800, 0.6);
          this.tone(300, 40, 0.5, 'sawtooth', 0.22);
          this.tone(1800, 500, 0.3, 'square', 0.06);
          for (let i = 0; i < 5; i++) this.tone(2400 + i * 430, 1400, 0.09, 'triangle', 0.045, 0.04 * i);
          this.cheer(0.5);
        },
        dodge() {
          this.noise(0.14, 0.1, 'bandpass', 600, 2400, 1.0);
          this.tone(300, 160, 0.1, 'sine', 0.04);
        },
        perfectDodge() {
          [880, 1175, 1568, 2093].forEach((f, i) => this.tone(f, f * 1.01, 0.26, 'sine', 0.09, i * 0.045));
          this.noise(0.3, 0.07, 'highpass', 3000, 8000);
          this.cheer(0.4);
        },
        counter() {
          this.crack(1.2);
          this.tone(900, 240, 0.2, 'sawtooth', 0.1);
          this.tone(1800, 900, 0.12, 'triangle', 0.08);
          this.thud(0.9);
        },

        /* ---- Counter 命中：原始 Counter 音效 ---- */
        counterHit(sid) {
          this.counter();
        },

        /* ---- skills / ultimates ---- */
        skill(sid) {
          switch (sid) {
            case 'hitman':
              // 靈魂收割共鳴：低沉泛音顫鳴 + 三道疾風鐮刃破空
              this.tone(78, 70, 0.7, 'sine', 0.16);
              this.tone(156, 140, 0.65, 'triangle', 0.07);
              this.tone(234, 210, 0.6, 'sine', 0.04);
              for (let i = 0; i < 6; i++) this.tone(110 + (i % 2) * 6, 104 + (i % 2) * 6, 0.1, 'sine', 0.05, i * 0.1);
              for (let i = 0; i < 3; i++) {
                const t = 0.08 + i * 0.12;
                this.tone(3200 - i * 300, 600, 0.09, 'sawtooth', 0.06, t);
                this.noise(0.09, 0.09, 'highpass', 4000, 7000, 0.9, t);
                this.tone(4400, 4100, 0.14, 'sine', 0.025, t + 0.02);
              }
              break;
            case 'slugger':
              this.tone(60, 200, 0.3, 'sawtooth', 0.14);
              this.noise(0.3, 0.1, 'lowpass', 400, 1200);
              break;
            case 'counter':
              this.tone(660, 1320, 0.2, 'sine', 0.1);
              this.tone(1320, 1980, 0.2, 'sine', 0.07, 0.1);
              break;
            case 'hawk':
              this.tone(700, 2400, 0.3, 'sawtooth', 0.09);
              this.tone(500, 1800, 0.3, 'sawtooth', 0.06, 0.08);
              break;
            case 'ironfist':
              this.tone(55, 40, 0.5, 'square', 0.15);
              this.tone(110, 80, 0.4, 'triangle', 0.12);
              break;
            case 'handslow':
              this.noise(0.2, 0.1, 'bandpass', 800, 5000, 1.4);
              break;
            case 'wolf':
              this.tone(240, 140, 0.3, 'sawtooth', 0.1);
              this.tone(190, 100, 0.35, 'sawtooth', 0.08, 0.05);
              break;
          }
        },
        timeStop() {
          this.tone(200, 1600, 0.4, 'sine', 0.12);
          this.tone(1600, 60, 0.7, 'sawtooth', 0.07, 0.3);
          for (let i = 0; i < 6; i++) this.tone(1400, 1300, 0.04, 'square', 0.05, 0.15 * i);
        },
        ultCharge(sid) {
          this.tone(120, 900, 0.85, 'sawtooth', 0.09);
          this.noise(0.85, 0.1, 'bandpass', 300, 3500, 1.5);
        },
        ult(sid) {
          this.tone(80, 1200, 0.65, 'sawtooth', 0.1);
          this.noise(0.65, 0.12, 'bandpass', 200, 5000, 1.2);
          const motifs = {
            hitman: [], slugger: [110, 98, 82], counter: [784, 988, 1175],
            hawk: [659, 880, 1319], ghost: [440, 523, 659], chronos: [392, 392, 392],
            ironfist: [147, 196, 147], handslow: [880, 1047, 1319], wolf: [330, 392, 494]
          };
          if (sid === 'hitman') {
            // 冥界喪鐘：低沉鐘聲（基音 + 不和諧泛音）+ 密集電弧鐮嘯
            [[98, 0.0], [98, 0.55]].forEach(([f, t]) => {
              this.tone(f, f * 0.98, 0.9, 'sine', 0.2, t);
              this.tone(f * 2.76, f * 2.7, 0.6, 'sine', 0.07, t);
              this.tone(f * 5.4, f * 5.3, 0.35, 'sine', 0.035, t);
            });
            for (let i = 0; i < 9; i++) {
              const t = 0.25 + i * 0.12;
              this.tone(3800 - (i % 3) * 400, 900, 0.08, 'sawtooth', 0.045, t);
              this.noise(0.06, 0.07, 'highpass', 5000, 8000, 1, t);
              if (i % 2 === 0) this.tone(1500 + i * 120, 400, 0.05, 'square', 0.025, t + 0.02);
            }
          }
          (motifs[sid] || [440, 550, 660]).forEach((f, i) => this.tone(f, f, 0.22, 'triangle', 0.08, 0.15 + i * 0.14));
        },
        ultHit(sid) {
          this.thud(2.0);
          this.tone(70, 25, 0.8, 'sine', 0.4);
          this.noise(0.7, 0.28, 'lowpass', 3000, 150, 0.7);
          this.noise(0.25, 0.2, 'highpass', 4000, 1500);
          switch (sid) {
            case 'hitman':
              // 巨鐮斷頭台斬擊：高頻刃鳴 → 深沉重低音 → 幽魂迴響
              this.tone(3200, 250, 0.35, 'sawtooth', 0.11);
              this.noise(0.3, 0.14, 'highpass', 6000, 2500, 0.9);
              this.tone(52, 24, 1.3, 'sine', 0.45, 0.04);
              this.tone(104, 40, 0.7, 'triangle', 0.18, 0.04);
              this.noise(0.9, 0.2, 'lowpass', 900, 90, 0.7, 0.05);
              [0.35, 0.65, 0.95].forEach((t, i) => {
                const g = 0.08 / (i + 1);
                this.tone(440 - i * 60, 330 - i * 50, 0.5, 'sine', g, t);
                this.tone(466 - i * 60, 350 - i * 50, 0.5, 'sine', g * 0.8, t + 0.01);
              });
              break;
            case 'slugger': this.tone(55, 22, 1.0, 'sine', 0.35); break;
            case 'counter': this.tone(2093, 2093, 0.5, 'sine', 0.1); break;
            case 'hawk': this.tone(1000, 3000, 0.4, 'sawtooth', 0.08); break;
            case 'ghost': this.tone(1568, 784, 0.7, 'sine', 0.1); break;
            case 'chronos': for (let i = 0; i < 8; i++) this.tone(2600 - i * 200, 1800, 0.12, 'triangle', 0.06, i * 0.035); break;
            case 'ironfist': this.tone(220, 215, 0.9, 'triangle', 0.18); this.tone(342, 340, 0.8, 'triangle', 0.12); break;
            case 'handslow': for (let i = 0; i < 9; i++) this.noise(0.05, 0.14, 'highpass', 3500, 3500, 1, i * 0.06); break;
            case 'wolf': this.noise(0.04, 0.2, 'highpass', 3000, 3000); this.tone(300, 80, 0.4, 'sawtooth', 0.12); break;
          }
          this.cheer(1);
        },

        /* ---- match flow ---- */
        bell(n = 2) {
          for (let i = 0; i < n; i++) {
            const d = i * 0.34;
            this.tone(1180, 1170, 1.0, 'sine', 0.12, d);
            this.tone(2360, 2340, 0.7, 'sine', 0.06, d);
            this.tone(3540, 3500, 0.45, 'sine', 0.035, d);
            this.tone(590, 585, 1.1, 'sine', 0.07, d);
          }
        },
        ko() {
          this.thud(1.6);
          this.tone(200, 30, 0.8, 'sawtooth', 0.2);
          this.noise(0.6, 0.1, 'bandpass', 900, 300, 0.8);
          this.cheer(1);
          setTimeout(() => this.bell(3), 500);
        },
        heartbeat() {
          this.tone(62, 40, 0.14, 'sine', 0.26);
          this.tone(58, 38, 0.12, 'sine', 0.2, 0.16);
        },
        click() { this.tone(900, 1400, 0.05, 'triangle', 0.08); },

        /* ---- charged heavy (Slugger) hum（原始版本） ---- */
        startCharge() {
          if (!this.ctx || this.muted) return;
          this.stopCharge();
          try {
            const t0 = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(70, t0);
            osc.frequency.exponentialRampToValueAtTime(420, t0 + 2.0);
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(0.07, t0 + 0.15);
            g.gain.setValueAtTime(0.07, t0 + 1.95);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.1);
            osc.connect(g);
            g.connect(this.master);
            osc.start(t0);
            osc.stop(t0 + 2.15);
            this.chargeNode = { osc, g };
          } catch (_) {}
        },
        stopCharge() {
          if (!this.chargeNode) return;
          try {
            const t = this.ctx.currentTime;
            const g = this.chargeNode.g;
            g.gain.cancelScheduledValues(t);
            g.gain.setValueAtTime(0.05, t);
            g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
            this.chargeNode.osc.stop(t + 0.06);
          } catch (_) {}
          this.chargeNode = null;
        },
        chargeStart() { this.startCharge(); },
        chargeStop() { this.stopCharge(); },

        /* ---- crowd ---- */
        cheer(level = 0.5) {
          bumpHype(level);
          if (!this.ctx || this.muted) return;
          const now = this.ctx.currentTime;
          if (now - this.lastCheer < 0.25) return;
          this.lastCheer = now;
          this.noise(0.5 + level * 0.9, 0.04 + level * 0.09, 'bandpass', 600, 950, 0.7);
        },
        crowdStart() {
          if (!this.ctx || !this.noiseBuf || this.crowdNodes) return;
          try {
            const src = this.ctx.createBufferSource();
            src.buffer = this.noiseBuf;
            src.loop = true;
            const bp = this.ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.value = 650;
            bp.Q.value = 0.6;
            const g = this.ctx.createGain();
            g.gain.value = 0.045;
            const lfo = this.ctx.createOscillator();
            lfo.frequency.value = 0.23;
            const lg = this.ctx.createGain();
            lg.gain.value = 0.02;
            lfo.connect(lg);
            lg.connect(g.gain);
            src.connect(bp);
            bp.connect(g);
            g.connect(this.master);
            src.start();
            lfo.start();
            this.crowdNodes = { src, lfo };
          } catch (_) {}
        },
        crowdStop() {
          if (!this.crowdNodes) return;
          try {
            this.crowdNodes.src.stop();
            this.crowdNodes.lfo.stop();
          } catch (_) {}
          this.crowdNodes = null;
        }
    });

    if (typeof sfx.volume !== 'number') sfx.volume = 1;
    mountVolumeSlider(sfx);
  };
})();

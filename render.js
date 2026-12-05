/* render.js - 畫面繪製模組（由 index.html 的 initGame 掛鉤啟動） */
(function () {
  'use strict';

  window.applyRender = function (api) {
      const { ctx, canvas, game, STYLE_FX, crowd, getEquippedGlove, bumpHype,
              getHawkStage, isChronosZeroCost, getJabCost, getHeavyCost } = api;
      let W = 0, H = 0;
      let bgCache = null, vigCache = null;
      let dust = [];
      const CROWD_COLS = ['#1b2437', '#222c44', '#2a2540', '#33263a', '#1f3238', '#2b2f45'];
      const CROWD_HEADS = ['#3a3350', '#443a52', '#3b4358', '#4a3f4d'];

      function addPopup(text, x, y, color = '#fbbf24', scale = 1.0) {
        game.popups.push({ text, x, y, vy: -68, color, scale, life: 1.05, maxLife: 1.05 });
      }

      function addParticles(x, y, color, count = 14, speed = 260) {
        for (let i = 0; i < count; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = (0.3 + Math.random() * 0.7) * speed;
          game.particles.push({
            x, y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 35,
            size: 3 + Math.random() * 4.5,
            color,
            life: 0.45,
            maxLife: 0.45
          });
        }
      }

      function shake(mag, dur = 0.2) {
        game.shakeMag = Math.max(game.shakeMag, mag);
        game.shakeTime = Math.max(game.shakeTime, dur);
      }

      function drawMangaSpeedLines(cx, cy, color, intensity) {
        ctx.save();
        ctx.translate(cx, cy);
        const rays = 36;
        const innerR = Math.min(W, H) * (0.28 - intensity * 0.08);
        const outerR = Math.max(W, H) * 0.85;
        for (let i = 0; i < rays; i++) {
          const ang = (Math.PI * 2 * i) / rays + Math.sin(i * 7 + intensity * 12) * 0.03;
          const spread = 0.02 + (i % 3) * 0.012;
          ctx.fillStyle = i % 2 === 0 ? color : 'rgba(255,255,255,0.22)';
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * innerR, Math.sin(ang) * innerR);
          ctx.lineTo(Math.cos(ang - spread) * outerR, Math.sin(ang - spread) * outerR);
          ctx.lineTo(Math.cos(ang + spread) * outerR, Math.sin(ang + spread) * outerR);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      function drawSpecialUltEffect(cs) {
        const t = cs.timer;
        const prog = Math.min(1, t / cs.duration);
        const sid = cs.styleId;
        const cx = W * 0.5;
        const cy = H * 0.48;
        const rBase = Math.min(W, H) * 0.25;
        const stCol = cs.att.style.color;

        const vig = ctx.createRadialGradient(cx, cy, rBase * 0.3, cx, cy, Math.max(W, H) * 0.75);
        if (sid === 'hawk') {
          vig.addColorStop(0, 'rgba(127, 29, 29, 0.38)');
          vig.addColorStop(1, 'rgba(18, 2, 6, 0.94)');
        } else {
          vig.addColorStop(0, 'rgba(15, 23, 42, 0.25)');
          vig.addColorStop(1, 'rgba(3, 6, 14, 0.90)');
        }
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, W, H);
        drawMangaSpeedLines(cx, cy, sid === 'hawk' ? 'rgba(220, 38, 38, 0.44)' : (stCol + '44'), Math.sin(prog * Math.PI));

        ctx.save();
        ctx.translate(cx, cy);
        ctx.shadowBlur = 28;
        ctx.shadowColor = sid === 'hawk' ? '#dc2626' : stCol;

        if (sid === 'hitman') {
          const T = t;
          const R = rBase;
          const PI2 = Math.PI * 2;
          const scythePath = (sz) => {
            ctx.beginPath();
            ctx.moveTo(0, -sz * 1.25);
            ctx.quadraticCurveTo(sz * 1.15, -sz * 1.35, sz * 1.05, -sz * 0.2);
            ctx.quadraticCurveTo(sz * 0.62, -sz * 0.9, 0, -sz * 0.98);
            ctx.closePath();
          };
          const drawScythe = (sz, alpha, glow) => {
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.shadowColor = glow;
            ctx.shadowBlur = 36;
            ctx.strokeStyle = '#6b21a8';
            ctx.lineWidth = Math.max(4, sz * 0.07);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(0, -sz * 1.2);
            ctx.lineTo(0, sz * 1.1);
            ctx.stroke();
            const bg = ctx.createLinearGradient(-sz * 0.2, -sz * 1.35, sz * 1.1, -sz * 0.2);
            bg.addColorStop(0, '#a855f7');
            bg.addColorStop(0.6, '#e879f9');
            bg.addColorStop(1, '#fbbf24');
            ctx.fillStyle = bg;
            scythePath(sz);
            ctx.fill();
            ctx.strokeStyle = '#fef3c7';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
          };
          const jag = (x0, y0, x1, y1, seed, amp, n) => {
            const dx = x1 - x0, dy = y1 - y0;
            const len = Math.hypot(dx, dy) || 1;
            const nx = -dy / len, ny = dx / len;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            for (let k = 1; k < n; k++) {
              const u = k / n;
              const o = Math.sin(k * 12.9898 + seed * 4.1) * amp;
              ctx.lineTo(x0 + dx * u + nx * o, y0 + dy * u + ny * o);
            }
            ctx.lineTo(x1, y1);
            ctx.stroke();
          };

          // 暗紫冥界領域 + 旋轉符文環
          ctx.save();
          const dom = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, Math.max(W, H) * 0.8);
          dom.addColorStop(0, 'rgba(126, 34, 206, 0.35)');
          dom.addColorStop(0.5, 'rgba(59, 7, 100, 0.55)');
          dom.addColorStop(1, 'rgba(8, 0, 20, 0.80)');
          ctx.fillStyle = dom;
          ctx.fillRect(-cx, -cy, W, H);
          ctx.rotate(T * 0.5);
          ctx.setLineDash([16, 10]);
          ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(0, 0, R * 1.45, 0, PI2); ctx.stroke();
          ctx.rotate(-T * 1.1);
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.4)';
          ctx.beginPath(); ctx.arc(0, 0, R * 1.12, 0, PI2); ctx.stroke();
          ctx.restore();

          // 背景巨大發光紫金死神鐮刀虛影
          ctx.save();
          ctx.translate(0, -R * 0.1);
          ctx.rotate(-0.25 + Math.sin(T * 2) * 0.03);
          drawScythe(R * 1.7, Math.min(0.42, prog * 1.3), '#a855f7');
          ctx.restore();

          // 上升靈魂火光
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let k = 0; k < 16; k++) {
            const ph = (T * 0.45 + k * 0.137) % 1;
            const px = (((k * 53) % 100) / 100 - 0.5) * W * 0.95;
            const py = H * 0.5 - ph * H * 1.0;
            const rr = (5 + (k % 4) * 2.5) * (0.8 + 0.2 * Math.sin(T * 18 + k));
            const al = Math.sin(ph * Math.PI) * 0.85;
            const gold = k % 3 === 0;
            const sg = ctx.createRadialGradient(px, py, 0, px, py, rr * 2.4);
            sg.addColorStop(0, gold ? `rgba(253,230,138,${al})` : `rgba(216,180,254,${al})`);
            sg.addColorStop(1, gold ? 'rgba(251,191,36,0)' : 'rgba(147,51,234,0)');
            ctx.fillStyle = sg;
            ctx.beginPath();
            ctx.ellipse(px, py, rr * 1.2, rr * 2.4, 0, 0, PI2);
            ctx.fill();
          }
          ctx.restore();

          // 前段：6 道紫電鐮光交錯撕裂
          for (let i = 0; i < 6; i++) {
            const lt = (T - i * 0.19) / 0.26;
            if (lt < 0 || lt > 1) continue;
            const ang = (i % 2 === 0 ? -1 : 1) * (0.45 + i * 0.2);
            const L = Math.max(W, H) * 0.62;
            const grow = Math.min(1, lt * 4);
            const fade = 1 - lt;
            const x0 = -Math.cos(ang) * L, y0 = -Math.sin(ang) * L;
            const x1 = x0 + (Math.cos(ang) * L * 2) * grow, y1 = y0 + (Math.sin(ang) * L * 2) * grow;
            ctx.save();
            ctx.globalAlpha = Math.max(0, fade);
            ctx.lineCap = 'round';
            [['rgba(147,51,234,0.55)', 16], ['#e879f9', 7], ['#ffffff', 2.5]].forEach(([col, lw]) => {
              ctx.strokeStyle = col;
              ctx.lineWidth = lw * (0.6 + fade * 0.6);
              jag(x0, y0, x1, y1, i + 1, 18 * fade + 4, 14);
            });
            ctx.strokeStyle = '#c084fc';
            ctx.lineWidth = 9 * fade;
            ctx.beginPath();
            ctx.arc(0, 0, R * (1.0 + i * 0.04), ang - 0.7, ang - 0.7 + 1.4 * grow);
            ctx.stroke();
            ctx.restore();
          }

          // 後段：巨型死神鐮刀從天而降重劈
          const FALL0 = 0.92, HIT_T = 1.32;
          if (T >= FALL0) {
            const fp = Math.min(1, (T - FALL0) / (HIT_T - FALL0));
            const ease = fp * fp;
            const sy = -H * 0.85 * (1 - ease);
            const afterHit = T >= HIT_T ? Math.min(1, (T - HIT_T) / 0.43) : 0;
            if (T < HIT_T) {
              const tg = ctx.createLinearGradient(0, -cy, 0, sy);
              tg.addColorStop(0, 'rgba(168,85,247,0)');
              tg.addColorStop(1, 'rgba(192,132,252,0.55)');
              ctx.fillStyle = tg;
              ctx.fillRect(-R * 0.18, -cy, R * 0.36, sy + cy);
            }
            ctx.save();
            ctx.translate(0, sy);
            ctx.rotate(-0.12 + fp * 0.12);
            drawScythe(R * 2.1, 1 - afterHit * 0.7, '#fbbf24');
            ctx.restore();
          }

          // 重劈瞬間：全螢幕白閃 + 十字裂痕 + 衝擊環
          if (T >= HIT_T) {
            const it = (T - HIT_T) / 0.43;
            const flashA = Math.max(0, 1 - it * 2.6) * 0.95;
            if (flashA > 0) {
              ctx.fillStyle = `rgba(255,255,255,${flashA.toFixed(3)})`;
              ctx.fillRect(-cx, -cy, W, H);
            }
            const grow = Math.min(1, it * 5);
            const ca = Math.max(0, 1 - Math.max(0, it - 0.4) / 0.6);
            const L = Math.max(W, H);
            ctx.save();
            ctx.globalAlpha = ca;
            ctx.lineCap = 'round';
            ctx.shadowColor = '#c084fc';
            ctx.shadowBlur = 24;
            [[0, 1], [Math.PI / 2, 2], [Math.PI / 4, 3], [-Math.PI / 4, 4]].forEach(([ag, sd], idx) => {
              const reach = L * (idx < 2 ? 0.75 : 0.45) * grow;
              [[-1, 0], [1, 0]].forEach(([dir]) => {
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = idx < 2 ? 5 : 3;
                jag(0, 0, Math.cos(ag) * reach * dir, Math.sin(ag) * reach * dir, sd + dir, 16, 16);
                ctx.strokeStyle = 'rgba(232,121,249,0.8)';
                ctx.lineWidth = idx < 2 ? 2 : 1.5;
                jag(0, 0, Math.cos(ag) * reach * dir, Math.sin(ag) * reach * dir, sd + 9 + dir, 22, 16);
              });
            });
            ctx.strokeStyle = '#fef3c7';
            ctx.lineWidth = 8 * (1 - it * 0.7);
            ctx.beginPath();
            ctx.arc(0, 0, R * (0.3 + Math.min(1, it * 1.6) * 1.6), 0, PI2);
            ctx.stroke();
            ctx.restore();
          }

          ctx.save();
          ctx.font = `900 ${Math.min(34, Math.round(W * 0.045))}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.strokeStyle = '#04060c';
          ctx.lineWidth = 5;
          const reaperText = T >= HIT_T ? '💀 REAPER GUILLOTINE!'
            : (T >= FALL0 ? '💀 DEATH DESCENDS...' : `☠ ${Math.min(6, Math.floor(T / 0.19) + 1)} REAPER SLASH!`);
          ctx.strokeText(reaperText, 0, R * 1.08);
          ctx.fillStyle = '#e879f9';
          ctx.fillText(reaperText, 0, R * 1.08);
          ctx.restore();
        } else if (sid === 'slugger') {
          const expand = Math.min(1.65, 0.2 + prog * 1.75);
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 14 * (1 - prog * 0.4);
          ctx.beginPath();
          ctx.arc(0, 0, rBase * expand, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.arc(0, 0, rBase * expand * 0.68, 0, Math.PI * 2);
          ctx.stroke();

          for (let k = 0; k < 10; k++) {
            const a = (Math.PI * 2 * k) / 10 + t;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * rBase * 0.3, Math.sin(a) * rBase * 0.3);
            ctx.lineTo(Math.cos(a) * rBase * expand * 1.15, Math.sin(a) * rBase * expand * 1.15);
            ctx.stroke();
          }
        } else if (sid === 'counter') {
          const lockScale = Math.max(0.75, 1.5 - prog * 0.8);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(0, 0, rBase * lockScale, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, rBase * lockScale * 0.55, 0, Math.PI * 2);
          ctx.stroke();

          if (prog > 0.3) {
            const s = rBase * 1.35 * Math.min(1, (prog - 0.3) * 2.5);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 9;
            ctx.beginPath();
            ctx.moveTo(-s, -s); ctx.lineTo(s, s);
            ctx.moveTo(s, -s); ctx.lineTo(-s, s);
            ctx.stroke();
          }
        } else if (sid === 'hawk') {
          const pulseR = rBase * (0.35 + prog * 1.15);
          ctx.strokeStyle = 'rgba(220, 38, 38, 0.72)';
          ctx.lineWidth = 12 * (1 - prog * 0.45);
          ctx.beginPath();
          ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = '#991b1b';
          ctx.lineWidth = 14;
          for (let i = -2; i <= 2; i++) {
            const slide = Math.min(1, Math.max(0, prog * 2.2 - Math.abs(i) * 0.14));
            ctx.beginPath();
            ctx.moveTo(-rBase * 1.25, i * 28 + 26);
            ctx.lineTo(-rBase * 1.25 + rBase * 2.5 * slide, i * 28 - 42);
            ctx.stroke();
          }
          ctx.strokeStyle = '#f43f5e';
          ctx.lineWidth = 6;
          for (let i = -2; i <= 2; i++) {
            const slide = Math.min(1, Math.max(0, prog * 2.2 - Math.abs(i) * 0.14));
            ctx.beginPath();
            ctx.moveTo(-rBase * 1.22, i * 28 + 24);
            ctx.lineTo(-rBase * 1.22 + rBase * 2.45 * slide, i * 28 - 40);
            ctx.stroke();
          }

          ctx.strokeStyle = '#fca5a5';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(0, 0, rBase * (0.45 + prog * 0.78), 0.12 * Math.PI, 0.88 * Math.PI);
          ctx.stroke();
        } else if (sid === 'ghost') {
          for (let i = -2; i <= 2; i++) {
            const converge = 1 - Math.sin(prog * Math.PI) * 0.72;
            const ox = i * rBase * 0.52 * converge;
            const oy = Math.cos(t * 16 + i * 1.4) * 22 * converge;
            ctx.fillStyle = i === 0 ? 'rgba(52, 211, 153, 0.52)' : 'rgba(16, 185, 129, 0.28)';
            ctx.beginPath();
            ctx.arc(ox, oy, rBase * (0.42 - Math.abs(i) * 0.04), 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#a7f3d0';
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }
        } else if (sid === 'chronos') {
          if (cs.isChronosBarrage) {
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.arc(0, 0, rBase * 1.22, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = '#818cf8';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(0, 0, rBase * 0.92, 0, Math.PI * 2);
            ctx.stroke();

            for (let m = 0; m < 12; m++) {
              const a = (Math.PI * 2 * m) / 12 + t * 1.2;
              ctx.beginPath();
              ctx.moveTo(Math.cos(a) * rBase * 1.02, Math.sin(a) * rBase * 1.02);
              ctx.lineTo(Math.cos(a) * rBase * 1.20, Math.sin(a) * rBase * 1.20);
              ctx.stroke();
            }

            const fistPairs = 12;
            for (let fIdx = 0; fIdx < fistPairs; fIdx++) {
              const phase = (t * 14 + fIdx * 0.52) % 1;
              const side = fIdx % 2 === 0 ? -1 : 1;
              const spreadY = ((fIdx * 37) % 130) - 65;
              const startX = side * rBase * 1.15;
              const endX = side * 18;
              const fx = startX + (endX - startX) * phase;
              const fy = spreadY * (1 - phase * 0.45);
              const fRad = 14 + phase * 12;

              ctx.strokeStyle = fIdx % 2 === 0 ? 'rgba(129, 140, 248, 0.55)' : 'rgba(250, 204, 21, 0.55)';
              ctx.lineWidth = 6;
              ctx.beginPath();
              ctx.moveTo(fx - side * 42, fy);
              ctx.lineTo(fx, fy);
              ctx.stroke();

              ctx.fillStyle = fIdx % 2 === 0 ? '#6366f1' : '#f59e0b';
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.arc(fx, fy, fRad, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }

            ctx.save();
            ctx.font = `900 ${Math.min(34, Math.round(W * 0.045))}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.strokeStyle = '#04060c';
            ctx.lineWidth = 5;
            const rushText = `⚡ ${cs.barrageCount} HITS RUSH!`;
            ctx.strokeText(rushText, 0, rBase * 1.05);
            ctx.fillStyle = '#38bdf8';
            ctx.fillText(rushText, 0, rBase * 1.05);
            ctx.restore();
          } else {
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.arc(0, 0, rBase * 1.1, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = '#818cf8';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, rBase * 0.82, 0, Math.PI * 2);
            ctx.stroke();

            for (let m = 0; m < 12; m++) {
              const a = (Math.PI * 2 * m) / 12;
              ctx.beginPath();
              ctx.moveTo(Math.cos(a) * rBase * 0.92, Math.sin(a) * rBase * 0.92);
              ctx.lineTo(Math.cos(a) * rBase * 1.08, Math.sin(a) * rBase * 1.08);
              ctx.stroke();
            }
            ctx.save();
            ctx.rotate(t * 7);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.moveTo(0, 0); ctx.lineTo(0, -rBase * 0.92);
            ctx.moveTo(0, 0); ctx.lineTo(rBase * 0.65, 0);
            ctx.stroke();
            ctx.restore();
          }
        } else if (sid === 'ironfist') {
          for (let k = 1; k <= 4; k++) {
            const pulse = ((prog * 1.6 + k * 0.22) % 1);
            ctx.strokeStyle = k % 2 === 0 ? '#fef08a' : '#eab308';
            ctx.lineWidth = (9 - k * 1.5) * (1 - pulse * 0.5);
            ctx.beginPath();
            ctx.arc(0, 0, rBase * (0.25 + pulse * 1.25), 0, Math.PI * 2);
            ctx.stroke();
          }
        } else if (sid === 'handslow') {
          for (let i = 0; i < 9; i++) {
            const y = -rBase * 0.95 + i * (rBase * 0.24);
            const offset = Math.sin(t * 24 + i * 2) * rBase * 0.35;
            ctx.strokeStyle = i % 2 === 0 ? '#f472b6' : '#ffffff';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(-rBase * 1.25 + offset, y);
            ctx.lineTo(rBase * 1.25 + offset, y);
            ctx.stroke();
          }
        } else if (sid === 'wolf') {
          const snap = Math.max(0, 1 - Math.pow(Math.min(1, prog * 1.6), 2)) * 58;
          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 8;
          ctx.beginPath();
          ctx.arc(0, -18 - snap, rBase * 0.95, 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 18 + snap, rBase * 0.95, 1.15 * Math.PI, 1.85 * Math.PI);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          [-0.45, 0.45].forEach((fx) => {
            ctx.beginPath();
            ctx.moveTo(fx * rBase - 12, -10 - snap);
            ctx.lineTo(fx * rBase + 12, -10 - snap);
            ctx.lineTo(fx * rBase, 26 - snap);
            ctx.closePath();
            ctx.fill();
          });
        }

        ctx.restore();

        ctx.save();
        ctx.font = `900 ${Math.min(40, Math.round(W * 0.055))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#04060c';
        ctx.lineWidth = 6;
        const title = cs.isChronosBarrage
          ? '⏳ 時停奧義・無限高速連打！'
          : (cs.isHitmanExec ? '💀🔥 冥界審判・死神降臨處決！' : `🔥 ${cs.att.style.name}・終極奧義！`);
        ctx.strokeText(title, W * 0.5, H * 0.23);
        ctx.fillStyle = sid === 'hawk' ? '#fca5a5' : '#fef08a';
        ctx.fillText(title, W * 0.5, H * 0.23);
        ctx.restore();
      }

      function drawStyleUltimateEffect(cs) {
        if (cs.isHitmanExec || cs.isChronosBarrage) { drawSpecialUltEffect(cs); return; }
        const t = cs.timer;
        const sid = cs.styleId;
        const col = (STYLE_FX[sid] || STYLE_FX.ghost).trail;
        const cx = W * 0.5;
        const cy = H * 0.48;
        const rBase = Math.min(W, H) * 0.22;
        const p = Math.min(1, t / 0.88);                       // 蓄力 0..1
        const impact = t >= 0.88;
        const q = Math.max(0, Math.min(1, (t - 0.88) / 0.6));  // 命中後 0..1
        const e = easeOut(q);
        const TAU = Math.PI * 2;

        // 放射速度線（依風格上色）
        ctx.save();
        ctx.translate(cx, cy);
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.10 + 0.25 * p * (1 - q);
        const maxR = Math.hypot(W, H) * 0.6;
        for (let i = 0; i < 36; i++) {
          const a = hash01(i) * TAU;
          const r0 = rBase * (0.9 + hash01(i + 50) * 0.8) + p * 60;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
          ctx.lineTo(Math.cos(a) * maxR, Math.sin(a) * maxR);
          ctx.stroke();
        }
        ctx.restore();

        ctx.save();
        ctx.translate(cx, cy);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.shadowColor = col;
        ctx.shadowBlur = 18;

        if (sid === 'hitman') {
          // 死神鐮刀：三道紫色弧刃螺旋收束 → 對角閃電斬
          if (!impact) {
            ctx.strokeStyle = '#c084fc';
            for (let i = 0; i < 3; i++) {
              const ang = -0.7 + i * 2.1 + t * 7;
              const rr = rBase * (1.5 - p * 0.7 + i * 0.1);
              ctx.lineWidth = 3 + p * 5;
              ctx.globalAlpha = 0.4 + 0.6 * p;
              ctx.beginPath();
              ctx.arc(0, 0, rr, ang - 0.9, ang + 0.9);
              ctx.stroke();
            }
          } else {
            const L = Math.hypot(W, H) * 0.55;
            const steps = Math.ceil(10 * Math.min(1, q * 4 + 0.3));
            ctx.globalAlpha = 1 - q * 0.9;
            for (let k = 0; k < 2; k++) {
              const dir = k === 0 ? 1 : -1;
              ctx.lineWidth = 9 * (1 - q) + 2;
              ctx.strokeStyle = k === 0 ? '#e9d5ff' : '#a855f7';
              ctx.beginPath();
              for (let s = 0; s <= steps; s++) {
                const u = s / 10;
                const x = (u * 2 - 1) * L * 0.7 * dir + (hash01(s + k * 20) - 0.5) * 40;
                const y = (u * 2 - 1) * L * 0.45 + (hash01(s + k * 20 + 7) - 0.5) * 40;
                if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
              }
              ctx.stroke();
            }
          }
        } else if (sid === 'slugger') {
          // 隕石轟擊：火球墜落 → 衝擊波＋地裂
          if (!impact) {
            const my = -H * 0.55 * (1 - easeOut(p));
            const mr = rBase * (0.35 + 0.5 * p);
            const g = ctx.createRadialGradient(0, my, 2, 0, my, mr);
            g.addColorStop(0, '#fff7ed');
            g.addColorStop(0.35, '#fb923c');
            g.addColorStop(1, 'rgba(239,68,68,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(0, my, mr, 0, TAU);
            ctx.fill();
            ctx.strokeStyle = '#f97316';
            ctx.lineWidth = mr * 0.5;
            ctx.globalAlpha = 0.5;
            ctx.beginPath();
            ctx.moveTo(0, my);
            ctx.lineTo(0, my - mr * 3);
            ctx.stroke();
          } else {
            ctx.globalAlpha = 1 - q * 0.8;
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 12 * (1 - q) + 2;
            ctx.beginPath();
            ctx.arc(0, 0, rBase * (0.3 + 1.6 * e), 0, TAU);
            ctx.stroke();
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.arc(0, 0, rBase * (0.2 + 1.1 * e), 0, TAU);
            ctx.stroke();
            ctx.strokeStyle = '#fde68a';
            ctx.lineWidth = 3;
            for (let i = 0; i < 10; i++) {
              const a = (i / 10) * TAU + hash01(i) * 0.4;
              const r1 = rBase * (0.2 + 1.8 * e) * (0.6 + hash01(i + 9) * 0.6);
              ctx.beginPath();
              ctx.moveTo(Math.cos(a) * rBase * 0.2, Math.sin(a) * rBase * 0.2);
              ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
              ctx.stroke();
            }
          }
        } else if (sid === 'counter') {
          // 雷射鎖定：準星收束 → 十字閃斬
          ctx.strokeStyle = '#38bdf8';
          const lr = impact ? rBase * 0.25 : rBase * (1.6 - 1.35 * p);
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, lr, 0, TAU);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, lr * 0.5, 0, TAU);
          ctx.stroke();
          const tl = lr + 40;
          ctx.beginPath();
          ctx.moveTo(-tl, 0); ctx.lineTo(-lr * 0.4, 0);
          ctx.moveTo(tl, 0); ctx.lineTo(lr * 0.4, 0);
          ctx.moveTo(0, -tl); ctx.lineTo(0, -lr * 0.4);
          ctx.moveTo(0, tl); ctx.lineTo(0, lr * 0.4);
          ctx.stroke();
          if (impact) {
            ctx.globalAlpha = 1 - q;
            ctx.strokeStyle = '#e0f2fe';
            ctx.lineWidth = 8 * (1 - q) + 1;
            const s = rBase * 1.6;
            ctx.beginPath();
            ctx.moveTo(-s, -s); ctx.lineTo(s, s);
            ctx.moveTo(s, -s); ctx.lineTo(-s, s);
            ctx.stroke();
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.arc(0, 0, rBase * (0.3 + 1.2 * e), 0, TAU);
            ctx.stroke();
          }
        } else if (sid === 'hawk') {
          // 猛禽俯衝：雙翼拍動 → 五爪撕裂
          ctx.strokeStyle = '#f97316';
          if (!impact) {
            const flap = Math.sin(t * 18) * 0.25;
            const grow = 0.4 + p * 0.6;
            ctx.fillStyle = 'rgba(249,115,22,0.35)';
            ctx.lineWidth = 3;
            [-1, 1].forEach((sg) => {
              ctx.save();
              ctx.scale(sg, 1);
              ctx.rotate(-0.35 + flap);
              ctx.beginPath();
              ctx.moveTo(10, 0);
              ctx.quadraticCurveTo(rBase * grow, -rBase * 0.9, rBase * 1.9 * grow, -rBase * 0.1);
              ctx.quadraticCurveTo(rBase * 1.1 * grow, rBase * 0.1, 10, rBase * 0.45);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              ctx.restore();
            });
          } else {
            ctx.globalAlpha = 1 - q * 0.85;
            ctx.strokeStyle = '#fed7aa';
            const prog = Math.min(1, q * 3.5);
            for (let i = -2; i <= 2; i++) {
              ctx.lineWidth = 7 * (1 - q) + 1;
              const x0 = -rBase * 1.1 + i * 10;
              const y0 = -rBase * 0.9 + i * 34;
              ctx.beginPath();
              ctx.moveTo(x0, y0);
              ctx.lineTo(x0 + rBase * 2.2 * prog, y0 + rBase * 1.5 * prog);
              ctx.stroke();
            }
          }
        } else if (sid === 'ghost') {
          // 三道幽影：環繞收束 → 同時撲向目標
          const drawGhost = (x, y, sc, a) => {
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(sc, sc);
            ctx.globalAlpha = Math.max(0, a);
            ctx.fillStyle = 'rgba(45,212,191,0.55)';
            ctx.strokeStyle = '#99f6e4';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, -20, 34, Math.PI, 0);
            ctx.lineTo(34, 40);
            for (let i = 0; i < 4; i++) {
              ctx.quadraticCurveTo(34 - (i + 0.5) * 17, 58, 34 - (i + 1) * 17, 40);
            }
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#042f2e';
            ctx.beginPath();
            ctx.ellipse(-12, -22, 5, 8, 0, 0, TAU);
            ctx.ellipse(12, -22, 5, 8, 0, 0, TAU);
            ctx.fill();
            ctx.beginPath();
            ctx.ellipse(0, -4, 6, 9, 0, 0, TAU);
            ctx.fill();
            ctx.restore();
          };
          for (let i = 0; i < 3; i++) {
            const a = i * 2.094 + t * 5;
            const rad = impact ? rBase * 0.2 * (1 - q) : rBase * (1.5 - 1.2 * p);
            drawGhost(
              Math.cos(a) * rad,
              Math.sin(a) * rad * 0.7 + Math.sin(t * 10 + i) * 8,
              1.0 + (impact ? 1.6 * q : 0.2 * p),
              impact ? 1 - q * 0.8 : 0.5 + 0.4 * p
            );
          }
          if (impact) {
            ctx.globalAlpha = 1 - q;
            ctx.strokeStyle = '#ccfbf1';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.arc(0, 0, rBase * (0.3 + 1.3 * e), 0, TAU);
            ctx.stroke();
          }
        } else if (sid === 'chronos') {
          // 時鐘加速 → 時間碎裂
          ctx.strokeStyle = '#facc15';
          ctx.fillStyle = 'rgba(30,27,75,0.45)';
          const rr = rBase * (1.0 + (impact ? 0.4 * e : 0));
          if (!impact) {
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.arc(0, 0, rr, 0, TAU);
            ctx.fill();
            ctx.stroke();
            for (let i = 0; i < 12; i++) {
              const a = (i / 12) * TAU;
              ctx.lineWidth = i % 3 === 0 ? 5 : 2.5;
              ctx.beginPath();
              ctx.moveTo(Math.cos(a) * rr * 0.88, Math.sin(a) * rr * 0.88);
              ctx.lineTo(Math.cos(a) * rr * 0.98, Math.sin(a) * rr * 0.98);
              ctx.stroke();
            }
            const hand = t * t * 38;
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(hand) * rr * 0.75, Math.sin(hand) * rr * 0.75);
            ctx.stroke();
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(hand / 12) * rr * 0.5, Math.sin(hand / 12) * rr * 0.5);
            ctx.stroke();
          } else {
            ctx.globalAlpha = 1 - q;
            for (let i = 0; i < 14; i++) {
              const a = (i / 14) * TAU + hash01(i) * 0.3;
              const r0 = rr * (0.1 + 0.4 * e);
              const r1 = rr * (0.5 + 1.3 * e);
              ctx.lineWidth = 6 * (1 - q) + 1;
              ctx.beginPath();
              ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
              ctx.lineTo(Math.cos(a + 0.05) * r1, Math.sin(a + 0.05) * r1);
              ctx.stroke();
            }
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(0, 0, rr * (1 + e * 0.5), 0, TAU);
            ctx.stroke();
          }
        } else if (sid === 'ironfist') {
          // 帝王天降鐵拳 → 音爆環＋金色裂紋
          ctx.strokeStyle = '#eab308';
          ctx.fillStyle = 'rgba(234,179,8,0.55)';
          if (!impact) {
            const fy = -H * 0.5 * (1 - easeOut(p));
            const fw = rBase * (0.5 + 0.35 * p);
            ctx.save();
            ctx.translate(0, fy);
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.roundRect(-fw, -fw * 0.9, fw * 2, fw * 1.8, fw * 0.35);
            ctx.fill();
            ctx.stroke();
            for (let i = 0; i < 4; i++) {
              ctx.beginPath();
              ctx.arc(-fw * 0.72 + i * fw * 0.48, fw * 0.75, fw * 0.26, 0, TAU);
              ctx.fill();
              ctx.stroke();
            }
            ctx.restore();
          } else {
            ctx.globalAlpha = 1 - q * 0.85;
            for (let k = 1; k <= 3; k++) {
              ctx.lineWidth = (8 - k * 1.6) * (1 - q) + 1;
              ctx.beginPath();
              ctx.arc(0, 0, rBase * (0.25 * k + 1.1 * e * k * 0.6), 0, TAU);
              ctx.stroke();
            }
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 3;
            for (let i = 0; i < 8; i++) {
              const a = (i / 8) * TAU + 0.2;
              ctx.beginPath();
              ctx.moveTo(0, 0);
              for (let s = 1; s <= 5; s++) {
                const r = rBase * 0.4 * s * (0.4 + e);
                const j = (hash01(i * 7 + s) - 0.5) * 0.35;
                ctx.lineTo(Math.cos(a + j) * r, Math.sin(a + j) * r);
              }
              ctx.stroke();
            }
          }
        } else if (sid === 'handslow') {
          // 音速盲點：橫向殘影掃線 → 九連打閃光
          ctx.strokeStyle = '#ec4899';
          if (!impact) {
            ctx.lineWidth = 3;
            ctx.globalAlpha = 0.35 + 0.5 * p;
            for (let i = 0; i < 9; i++) {
              const y = -rBase * 0.9 + i * rBase * 0.22;
              const off = ((t * 1400 + i * 173) % (W * 1.4)) - W * 0.7;
              ctx.beginPath();
              ctx.moveTo(off, y);
              ctx.lineTo(off + 170, y);
              ctx.stroke();
            }
          } else {
            const n = 9;
            const since = t - 0.88;
            const cur = Math.min(n, Math.floor(since / 0.06) + 1);
            for (let k = 0; k < cur; k++) {
              const age = since - k * 0.06;
              const a = Math.max(0, 1 - age / 0.22);
              const x = (hash01(k * 3.3) - 0.5) * rBase * 1.4;
              const y = (hash01(k * 7.1) - 0.5) * rBase * 1.0;
              ctx.globalAlpha = a;
              ctx.fillStyle = '#fbcfe8';
              ctx.beginPath();
              ctx.arc(x, y, 24 * a + 8, 0, TAU);
              ctx.fill();
              ctx.lineWidth = 3;
              for (let r = 0; r < 6; r++) {
                const aa = (r / 6) * TAU;
                ctx.beginPath();
                ctx.moveTo(x + Math.cos(aa) * 20, y + Math.sin(aa) * 20);
                ctx.lineTo(x + Math.cos(aa) * (40 + 30 * (1 - a)), y + Math.sin(aa) * (40 + 30 * (1 - a)));
                ctx.stroke();
              }
            }
          }
        } else if (sid === 'wolf') {
          // 白牙雙顎：上下獠牙合攏 → 咬合閃光
          ctx.strokeStyle = '#f8fafc';
          const gap = impact ? rBase * 0.05 : rBase * (1.1 - 0.9 * p);
          const jw = rBase * 1.5;
          const teeth = 7;
          const drawJaw = (sg) => {
            ctx.save();
            ctx.scale(1, sg);
            ctx.translate(0, gap);
            ctx.fillStyle = 'rgba(148,163,184,0.35)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(-jw, 0);
            ctx.quadraticCurveTo(0, rBase * 1.1, jw, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = 'rgba(248,250,252,0.95)';
            const tw = (2 * jw) / teeth;
            for (let i = 0; i < teeth; i++) {
              const x = -jw + (i + 0.5) * tw;
              ctx.beginPath();
              ctx.moveTo(x - tw * 0.42, 0);
              ctx.lineTo(x + tw * 0.42, 0);
              ctx.lineTo(x, -rBase * (i % 2 === 0 ? 0.42 : 0.3));
              ctx.closePath();
              ctx.fill();
            }
            ctx.restore();
          };
          drawJaw(1);
          drawJaw(-1);
          if (impact) {
            ctx.globalAlpha = 1 - q;
            ctx.lineWidth = 7 * (1 - q) + 1;
            ctx.beginPath();
            ctx.arc(0, 0, rBase * (0.4 + 1.3 * e), 0, TAU);
            ctx.stroke();
          }
        }

        ctx.restore();

        // 命中瞬間的白閃
        if (impact && q < 0.18) {
          ctx.save();
          ctx.globalAlpha = (1 - q / 0.18) * 0.75;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, W, H);
          ctx.restore();
        }
      }

      /* ---------- shared visual helpers ---------- */
      function hash01(n) {
        const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
        return x - Math.floor(x);
      }

      function easeOut(x) {
        x = Math.max(0, Math.min(1, x));
        return 1 - Math.pow(1 - x, 3);
      }

      function hexA(hex, a) {
        const n = parseInt(hex.slice(1), 16);
        return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
      }

      function shadeHex(hex, amt) {
        const n = parseInt(hex.slice(1), 16);
        const c = (v) => Math.max(0, Math.min(255, v + amt));
        return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
      }

      function arenaGeom() {
        return {
          topW: Math.min(W * 0.68, Math.max(640, H * 1.25)),
          botW: Math.min(W * 1.15, Math.max(1180, H * 2.3)),
          matTopY: H * 0.42,
          matBotY: H * 0.88,
          postH: H * 0.16
        };
      }

      function buildStaticLayers() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const mk = () => {
          const c = document.createElement('canvas');
          c.width = canvas.width;
          c.height = canvas.height;
          const x = c.getContext('2d');
          x.setTransform(dpr, 0, 0, dpr, 0, 0);
          return { c, x };
        };
        const a = mk();
        paintStaticArena(a.x);
        bgCache = a.c;
        const v = mk();
        paintVignette(v.x);
        vigCache = v.c;
        api.setLayers(bgCache, vigCache);

        // 觀眾席（後排→前排）
        crowd.length = 0;
        const sc = Math.min(W, H) / 700;
        const rows = [
          { y: H * 0.200, r: 5 * sc, gap: 13 * sc, sh: 2 },
          { y: H * 0.245, r: 6 * sc, gap: 15 * sc, sh: 4 },
          { y: H * 0.290, r: 7 * sc, gap: 17 * sc, sh: 8 },
          { y: H * 0.335, r: 8 * sc, gap: 19 * sc, sh: 0 }
        ];
        rows.forEach((row, ri) => {
          for (let x = -row.gap + row.sh * sc; x < W + row.gap; x += row.gap) {
            crowd.push({
              x: x + (hash01(x * 0.37 + ri) - 0.5) * 4,
              y: row.y,
              r: row.r * (0.9 + hash01(x + ri * 5) * 0.25),
              col: CROWD_COLS[Math.floor(hash01(x * 1.7 + ri * 9) * CROWD_COLS.length)],
              head: CROWD_HEADS[Math.floor(hash01(x * 2.3 + ri * 4) * CROWD_HEADS.length)],
              ph: hash01(x * 3.1 + ri) * 6.28,
              amp: 0.8 + hash01(x + ri * 2) * 1.4,
              cheerer: hash01(x * 5.7 + ri * 11) > 0.55
            });
          }
        });

        // 聚光燈下漂浮的塵埃
        dust = [];
        for (let i = 0; i < 26; i++) {
          dust.push({
            x: Math.random() * W,
            y: Math.random() * H * 0.8,
            vx: (Math.random() - 0.5) * 8,
            vy: -3 - Math.random() * 6,
            r: 0.8 + Math.random() * 1.6,
            a: 0.15 + Math.random() * 0.3
          });
        }
      }

      function paintVignette(c) {
        const g = c.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.35, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.62);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(0,0,0,0.62)');
        c.fillStyle = g;
        c.fillRect(0, 0, W, H);
      }

      function paintStaticArena(c) {
        const { topW, botW, matTopY, matBotY, postH } = arenaGeom();
        const cx = W * 0.5;
        const lx = cx - topW * 0.5, rx = cx + topW * 0.5;
        const blx = cx - botW * 0.5, brx = cx + botW * 0.5;
        const TAU = Math.PI * 2;

        // 場館背景
        const bg = c.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#04060d');
        bg.addColorStop(0.4, '#101a31');
        bg.addColorStop(1, '#03050a');
        c.fillStyle = bg;
        c.fillRect(0, 0, W, H);

        // 看台階層
        for (let i = 0; i < 4; i++) {
          const y0 = H * (0.17 + i * 0.05);
          c.fillStyle = `rgba(${18 + i * 7},${26 + i * 8},${46 + i * 9},0.9)`;
          c.fillRect(0, y0, W, H * 0.055);
          c.fillStyle = 'rgba(255,255,255,0.05)';
          c.fillRect(0, y0, W, 2);
        }

        // 吊掛橫幅
        const bw = Math.min(W * 0.2, 220);
        const banners = [
          { x: cx, w: bw, c1: '#7f1d1d', c2: '#450a0a', txt: '無名拳擊' },
          { x: cx - bw * 1.7, w: bw * 0.7, c1: '#1e3a8a', c2: '#172554', txt: 'DUEL' },
          { x: cx + bw * 1.7, w: bw * 0.7, c1: '#1e3a8a', c2: '#172554', txt: 'DUEL' }
        ];
        banners.forEach((b) => {
          const y0 = H * 0.065, hh = H * 0.1;
          const g = c.createLinearGradient(0, y0, 0, y0 + hh);
          g.addColorStop(0, b.c1);
          g.addColorStop(1, b.c2);
          c.fillStyle = g;
          c.fillRect(b.x - b.w / 2, y0, b.w, hh);
          c.strokeStyle = '#fbbf24';
          c.lineWidth = 2;
          c.strokeRect(b.x - b.w / 2 + 3, y0 + 3, b.w - 6, hh - 6);
          c.fillStyle = '#fde68a';
          c.font = `900 ${Math.round(Math.min(hh * 0.3, b.w * 0.16))}px sans-serif`;
          c.textAlign = 'center';
          c.fillText(b.txt, b.x, y0 + hh * 0.6);
        });

        // 頂部燈架
        c.fillStyle = '#1b2236';
        c.fillRect(0, H * 0.04, W, 6);
        const bulbs = Math.max(6, Math.floor(W / 46));
        for (let i = 0; i <= bulbs; i++) {
          const x = (i * W) / bulbs;
          const g = c.createRadialGradient(x, H * 0.047, 0, x, H * 0.047, 14);
          g.addColorStop(0, 'rgba(255,240,200,0.95)');
          g.addColorStop(0.3, 'rgba(255,210,120,0.4)');
          g.addColorStop(1, 'rgba(255,200,100,0)');
          c.fillStyle = g;
          c.beginPath();
          c.arc(x, H * 0.047, 14, 0, TAU);
          c.fill();
        }

        // 擂台外地板
        const floor = c.createLinearGradient(0, matTopY - 6, 0, H);
        floor.addColorStop(0, '#0b1224');
        floor.addColorStop(1, '#04060c');
        c.fillStyle = floor;
        c.fillRect(0, matTopY - 6, W, H);

        // 圍裙（擂台前緣）
        const ap = c.createLinearGradient(0, matBotY, 0, H);
        ap.addColorStop(0, '#7f1d1d');
        ap.addColorStop(0.08, '#1e1b4b');
        ap.addColorStop(1, '#04060c');
        c.fillStyle = ap;
        c.beginPath();
        c.moveTo(blx, matBotY);
        c.lineTo(brx, matBotY);
        c.lineTo(brx + 40, H + 10);
        c.lineTo(blx - 40, H + 10);
        c.closePath();
        c.fill();

        // 擂台地墊
        const matGrad = c.createLinearGradient(0, matTopY, 0, matBotY);
        matGrad.addColorStop(0, '#1e3a5f');
        matGrad.addColorStop(0.5, '#1d4ed8');
        matGrad.addColorStop(1, '#172554');
        c.fillStyle = matGrad;
        c.beginPath();
        c.moveTo(lx, matTopY);
        c.lineTo(rx, matTopY);
        c.lineTo(brx, matBotY);
        c.lineTo(blx, matBotY);
        c.closePath();
        c.fill();

        // 透視地板線
        c.strokeStyle = 'rgba(255,255,255,0.06)';
        c.lineWidth = 1.5;
        for (let i = 1; i < 8; i++) {
          const u = i / 8;
          c.beginPath();
          c.moveTo(lx + (rx - lx) * u, matTopY);
          c.lineTo(blx + (brx - blx) * u, matBotY);
          c.stroke();
        }
        for (let j = 1; j < 6; j++) {
          const v = Math.pow(j / 6, 1.6);
          const y = matTopY + (matBotY - matTopY) * v;
          const xl = lx + (blx - lx) * v;
          const xr = rx + (brx - rx) * v;
          c.beginPath();
          c.moveTo(xl, y);
          c.lineTo(xr, y);
          c.stroke();
        }

        // 邊界條紋
        c.strokeStyle = '#ef4444';
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(blx, matBotY);
        c.lineTo(lx, matTopY);
        c.lineTo(rx, matTopY);
        c.lineTo(brx, matBotY);
        c.stroke();

        // 中央圓形標誌
        const midY = matTopY + (matBotY - matTopY) * 0.52;
        const midW = (topW + botW) * 0.5;
        c.save();
        c.translate(cx, midY);
        c.scale(1, 0.3);
        c.strokeStyle = 'rgba(251,191,36,0.38)';
        c.lineWidth = 6;
        c.beginPath();
        c.arc(0, 0, midW * 0.2, 0, TAU);
        c.stroke();
        c.lineWidth = 3;
        c.beginPath();
        c.arc(0, 0, midW * 0.15, 0, TAU);
        c.stroke();
        c.fillStyle = 'rgba(251,191,36,0.28)';
        c.font = `900 ${Math.round(midW * 0.09)}px sans-serif`;
        c.textAlign = 'center';
        c.fillText('無名', 0, midW * 0.03);
        c.restore();

        // 繩索 / 角柱 / 緩衝墊
        const ropeCols = ['#ef4444', '#f8fafc', '#3b82f6'];
        c.lineCap = 'round';
        c.lineJoin = 'round';
        [[lx, matTopY, 9, 0.95], [rx, matTopY, 9, 0.95], [blx, matBotY, 14, 1.18], [brx, matBotY, 14, 1.18]].forEach(([px, py, wd, hk]) => {
          const g = c.createLinearGradient(px - wd, 0, px + wd, 0);
          g.addColorStop(0, '#475569');
          g.addColorStop(0.5, '#cbd5e1');
          g.addColorStop(1, '#475569');
          c.strokeStyle = g;
          c.lineWidth = wd;
          c.beginPath();
          c.moveTo(px, py);
          c.lineTo(px, py - postH * hk);
          c.stroke();
        });
        for (let r = 0; r < 3; r++) {
          const ratio = (r + 1) / 3.6;
          const yb = matTopY - postH * ratio;
          const yf = matBotY - postH * ratio * 1.25;
          const path = () => {
            c.beginPath();
            c.moveTo(blx, yf);
            c.lineTo(lx, yb);
            c.lineTo(rx, yb);
            c.lineTo(brx, yf);
          };
          c.save();
          c.translate(0, 4);
          path();
          c.strokeStyle = 'rgba(0,0,0,0.35)';
          c.lineWidth = 6;
          c.stroke();
          c.restore();
          path();
          c.strokeStyle = ropeCols[r];
          c.lineWidth = 3.5;
          c.stroke();
          c.save();
          c.translate(0, -1);
          path();
          c.strokeStyle = 'rgba(255,255,255,0.35)';
          c.lineWidth = 1;
          c.stroke();
          c.restore();
          // 角柱上的緩衝墊
          c.fillStyle = ropeCols[r];
          [[lx, yb], [rx, yb]].forEach(([px, py]) => {
            c.beginPath();
            c.roundRect(px - 7, py - 9, 14, 18, 4);
            c.fill();
          });
        }
      }

      function showBanner(text, sub, color) {
        game.banner = { text, sub: sub || '', color: color || '#f59e0b', t: 0, dur: 1.7 };
      }

      // 命中特效：擴散環 + 星芒 + 粒子 + 觀眾反應
      function addImpact(x, y, color, size = 1, kind = 'hit') {
        const push = (extra) => {
          const o = { x, y, color, life: 0.32, maxLife: 0.32, max: 46 * size, w: 6 * size, kind: 'ring' };
          game.rings.push(Object.assign(o, extra || {}));
        };
        push();
        if (kind === 'heavy' || kind === 'break' || kind === 'cross') {
          push({ max: 90 * size, w: 4 * size, life: 0.45, maxLife: 0.45 });
          push({ color: '#ffffff', life: 0.22, maxLife: 0.22, max: 70 * size, w: 3, kind: 'star' });
        }
        if (kind === 'block') push({ color: '#99f6e4', max: 60 * size, w: 3, kind: 'star', life: 0.2, maxLife: 0.2 });
        addParticles(x, y, color, Math.round(8 + size * 8), 200 + size * 140);
        bumpHype(kind === 'heavy' || kind === 'break' || kind === 'cross' ? 0.3 : 0.1);
      }

      function drawArena() {
        const t = game.time;
        const hype = game.crowdHype;
        const vdt = game.visDt || 0.016;

        if (bgCache) {
          ctx.drawImage(bgCache, 0, 0, W, H);
        } else {
          ctx.fillStyle = '#070b14';
          ctx.fillRect(0, 0, W, H);
        }

        // 觀眾（歡呼時跳動、舉手）
        for (const h of crowd) {
          const bob = Math.sin(t * (2.2 + hype * 5) + h.ph) * h.amp * (1 + hype * 2.2);
          const jump = hype > 0.45 && h.cheerer ? hype * h.r * 0.9 * (0.5 + 0.5 * Math.sin(t * 9 + h.ph)) : 0;
          const y = h.y - bob - jump;
          if (hype > 0.5 && h.cheerer) {
            ctx.strokeStyle = h.col;
            ctx.lineWidth = h.r * 0.5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(h.x + h.r * 1.0, y + h.r * 1.9);
            ctx.lineTo(h.x + h.r * 1.5, y - h.r * (1.2 + 0.4 * Math.sin(t * 10 + h.ph)));
            ctx.stroke();
          }
          ctx.fillStyle = h.col;
          ctx.beginPath();
          ctx.arc(h.x, y + h.r * 2.1, h.r * 1.3, Math.PI, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = h.head;
          ctx.beginPath();
          ctx.arc(h.x, y, h.r * 0.8, 0, Math.PI * 2);
          ctx.fill();
        }

        // 閃光燈
        if (crowd.length && Math.random() < 0.02 + hype * 0.1) {
          const h = crowd[Math.floor(Math.random() * crowd.length)];
          const l = 0.1 + Math.random() * 0.1;
          game.flashes.push({ x: h.x, y: h.y, life: l, maxLife: l });
        }
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = game.flashes.length - 1; i >= 0; i--) {
          const f = game.flashes[i];
          f.life -= vdt;
          if (f.life <= 0) {
            game.flashes.splice(i, 1);
            continue;
          }
          const a = f.life / f.maxLife;
          const rr = 5 + 8 * a;
          const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, rr * 2.4);
          g.addColorStop(0, `rgba(255,255,255,${0.9 * a})`);
          g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(f.x, f.y, rr * 2.4, 0, Math.PI * 2);
          ctx.fill();
        }

        // 聚光燈光束
        const { matTopY, matBotY } = arenaGeom();
        for (let i = 0; i < 3; i++) {
          const sx = W * (0.2 + i * 0.3);
          const sw = Math.sin(t * 0.5 + i * 2) * W * 0.03;
          const tx = W * 0.5 + (i - 1) * W * 0.12 + sw * 0.5;
          const g = ctx.createLinearGradient(sx, 0, tx, H * 0.7);
          g.addColorStop(0, 'rgba(255,240,210,0.16)');
          g.addColorStop(1, 'rgba(255,240,210,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(sx - 8, 0);
          ctx.lineTo(sx + 8, 0);
          ctx.lineTo(tx + W * 0.11, H * 0.7);
          ctx.lineTo(tx - W * 0.11, H * 0.7);
          ctx.closePath();
          ctx.fill();
        }
        // 地墊光暈
        const midY = (matTopY + matBotY) / 2;
        const pool = ctx.createRadialGradient(W / 2, midY, 10, W / 2, midY, W * 0.42);
        pool.addColorStop(0, 'rgba(255,240,210,0.16)');
        pool.addColorStop(1, 'rgba(255,240,210,0)');
        ctx.fillStyle = pool;
        ctx.fillRect(0, matTopY - 20, W, matBotY - matTopY + 80);
        ctx.restore();

        // 塵埃
        ctx.save();
        for (const d of dust) {
          d.x += d.vx * vdt;
          d.y += d.vy * vdt;
          if (d.y < -4) { d.y = H * 0.85; d.x = Math.random() * W; }
          if (d.x < -4) d.x = W + 4;
          if (d.x > W + 4) d.x = -4;
          ctx.globalAlpha = d.a * (0.6 + 0.4 * Math.sin(t * 2 + d.x));
          ctx.fillStyle = '#fff6dc';
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // 時間停止：靛色濾鏡
        if (game.player && game.ai && (game.player.timeStopTimer > 0 || game.ai.timeStopTimer > 0)) {
          ctx.fillStyle = 'rgba(99, 102, 241, 0.24)';
          ctx.fillRect(0, 0, W, H);
        }
      }

      function drawHexShield(f, scale) {
        const sy = -94 * scale;
        if (!f.isBlocking && f.blockRaiseTimer > 0) {
          ctx.save();
          ctx.translate(0, sy);
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
          ctx.setLineDash([5 * scale, 4 * scale]);
          ctx.lineWidth = 2.5 * scale;
          ctx.beginPath();
          ctx.arc(0, 0, 32 * scale, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          return;
        }
        if (!f.isBlocking) return;

        const ratio = Math.max(0, Math.min(1, f.shield / f.maxShield));
        const rad = (32 + ratio * 28) * scale;
        let col = '#2dd4bf';
        let fill = 'rgba(45, 212, 191, 0.22)';
        if (ratio <= 0.30) {
          col = '#f43f5e';
          fill = 'rgba(244, 63, 94, 0.28)';
        } else if (ratio <= 0.60) {
          col = '#fbbf24';
          fill = 'rgba(251, 191, 36, 0.24)';
        }

        ctx.save();
        ctx.translate(0, sy);
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i - Math.PI / 6;
          const hx = Math.cos(a) * rad;
          const hy = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = (2.5 + ratio * 2) * scale;
        ctx.stroke();

        if (ratio < 0.72) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2 * scale;
          ctx.beginPath();
          ctx.moveTo(-rad * 0.4, -rad * 0.3);
          ctx.lineTo(0, 0);
          ctx.lineTo(-rad * 0.2, rad * 0.35);
          ctx.stroke();
        }

        ctx.font = `900 ${Math.round(12 * scale)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = col;
        ctx.fillText(`🛡️ ${Math.round(ratio * 100)}%`, 0, rad + 14 * scale);
        ctx.restore();
      }

      /* ---------- boxer rendering ---------- */
      function drawHead(f, fx, s, front, white, droop) {
        const r = 24 * s;
        const t = game.time;
        const TAU = Math.PI * 2;
        const skin = white ? '#ffffff' : fx.skin;
        const hair = white ? '#ffffff' : (fx.hair || fx.skin);
        const hood = fx.hairKind === 'hood';
        const rx = hood && front ? r * 0.78 : r * 0.92;

        ctx.save();
        ctx.translate(0, -154 * s + droop);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // --- 頭後方的裝飾 ---
        if (fx.gear === 'clock' && !white) {
          ctx.strokeStyle = hexA(fx.gearCol, 0.7);
          ctx.lineWidth = 2.5 * s;
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.75, 0, TAU);
          ctx.stroke();
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * TAU;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * r * 1.6, Math.sin(a) * r * 1.6);
            ctx.lineTo(Math.cos(a) * r * 1.75, Math.sin(a) * r * 1.75);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(t * 2 - 1.57) * r * 1.4, Math.sin(t * 2 - 1.57) * r * 1.4);
          ctx.stroke();
        }
        if (fx.gear === 'ears') {
          [-1, 1].forEach((sg) => {
            ctx.fillStyle = white ? '#ffffff' : '#f1f5f9';
            ctx.beginPath();
            ctx.moveTo(sg * 6 * s, -16 * s);
            ctx.lineTo(sg * 18 * s, -46 * s);
            ctx.lineTo(sg * 27 * s, -10 * s);
            ctx.closePath();
            ctx.fill();
            if (!white) {
              ctx.fillStyle = '#fda4af';
              ctx.beginPath();
              ctx.moveTo(sg * 11 * s, -17 * s);
              ctx.lineTo(sg * 18 * s, -36 * s);
              ctx.lineTo(sg * 23 * s, -14 * s);
              ctx.closePath();
              ctx.fill();
            }
          });
        }
        if (fx.hairKind === 'mohawk') {
          ctx.fillStyle = hair;
          for (let i = -2; i <= 2; i++) {
            const h = (26 - Math.abs(i) * 5 + Math.sin(t * 8 + i) * 1.5) * s;
            ctx.beginPath();
            ctx.moveTo(i * 6 * s - 5 * s, -r * 0.8);
            ctx.lineTo(i * 6 * s, -r - h * 0.85);
            ctx.lineTo(i * 6 * s + 5 * s, -r * 0.8);
            ctx.closePath();
            ctx.fill();
          }
        }
        if (hood) {
          ctx.fillStyle = white ? '#ffffff' : '#115e59';
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.14, 0, TAU);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(-r * 0.6, -r * 0.9);
          ctx.lineTo(0, -r * 1.75);
          ctx.lineTo(r * 0.6, -r * 0.9);
          ctx.closePath();
          ctx.fill();
        }

        // --- 頭 ---
        if (!(hood && !front)) {
          ctx.fillStyle = skin;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, r, 0, 0, TAU);
          ctx.fill();
          if (front && fx.gear !== 'ears' && !hood) {
            ctx.beginPath();
            ctx.arc(-rx, 3 * s, 4.5 * s, 0, TAU);
            ctx.arc(rx, 3 * s, 4.5 * s, 0, TAU);
            ctx.fill();
          }
        }

        // --- 頭髮 ---
        const hk = fx.hairKind;
        if (hk !== 'bald' && hk !== 'hood' && hk !== 'mohawk') {
          ctx.fillStyle = hair;
          if (front) {
            ctx.save();
            ctx.beginPath();
            ctx.ellipse(0, 0, rx, r, 0, 0, TAU);
            ctx.clip();
            ctx.beginPath();
            ctx.ellipse(0, -r * 0.8, r * 1.15, r * 0.52, 0, 0, TAU);
            ctx.fill();
            if (hk === 'mane' || hk === 'silver') {
              const sw = rx * (hk === 'mane' ? 0.32 : 0.22);
              ctx.fillRect(-rx, -r * 0.5, sw, r * 1.3);
              ctx.fillRect(rx - sw, -r * 0.5, sw, r * 1.3);
            }
            ctx.restore();
          } else {
            ctx.beginPath();
            ctx.ellipse(0, 0, rx, r, 0, 0, TAU);
            ctx.fill();
            if (hk === 'mane') {
              ctx.beginPath();
              ctx.ellipse(0, r * 0.65, rx * 0.95, r * 0.5, 0, 0, TAU);
              ctx.fill();
            }
          }
        } else if (hk === 'mohawk' && !front) {
          ctx.fillStyle = hair;
          ctx.fillRect(-4 * s, -r, 8 * s, r * 1.5);
        }

        // --- 臉部（只有面向觀眾的對手才看得到）---
        const ey = 3 * s;
        const ex = 9.5 * s;
        if (front) {
          const st = f.state;
          if (st === 'knocked_down') {
            ctx.strokeStyle = '#111827';
            ctx.lineWidth = 2 * s;
            [-1, 1].forEach((sg) => {
              ctx.beginPath();
              ctx.moveTo(sg * ex - 4 * s, ey - 4 * s); ctx.lineTo(sg * ex + 4 * s, ey + 4 * s);
              ctx.moveTo(sg * ex + 4 * s, ey - 4 * s); ctx.lineTo(sg * ex - 4 * s, ey + 4 * s);
              ctx.stroke();
            });
          } else if (st === 'stunned') {
            ctx.strokeStyle = '#111827';
            ctx.lineWidth = 2 * s;
            [-1, 1].forEach((sg) => {
              ctx.beginPath();
              ctx.arc(sg * ex, ey, 4.5 * s, t * 8, t * 8 + Math.PI * 1.6);
              ctx.stroke();
            });
          } else if (st === 'hurt') {
            ctx.strokeStyle = '#111827';
            ctx.lineWidth = 2.4 * s;
            ctx.beginPath();
            ctx.moveTo(-ex - 4 * s, ey - 3 * s); ctx.lineTo(-ex + 3 * s, ey);  ctx.lineTo(-ex - 4 * s, ey + 3 * s);
            ctx.moveTo(ex + 4 * s, ey - 3 * s);  ctx.lineTo(ex - 3 * s, ey);   ctx.lineTo(ex + 4 * s, ey + 3 * s);
            ctx.stroke();
          } else {
            ctx.fillStyle = '#f8fafc';
            ctx.beginPath();
            ctx.ellipse(-ex, ey, 5.2 * s, 3.4 * s, 0, 0, TAU);
            ctx.ellipse(ex, ey, 5.2 * s, 3.4 * s, 0, 0, TAU);
            ctx.fill();
            ctx.fillStyle = fx.ghostly ? '#14b8a6' : '#0f172a';
            ctx.beginPath();
            ctx.arc(-ex, ey + 0.8 * s, 2.1 * s, 0, TAU);
            ctx.arc(ex, ey + 0.8 * s, 2.1 * s, 0, TAU);
            ctx.fill();
            ctx.strokeStyle = '#1f2937';
            ctx.lineWidth = 3 * s;
            ctx.beginPath();
            ctx.moveTo(-ex - 6 * s, ey - 8 * s); ctx.lineTo(-ex + 5 * s, ey - 4.5 * s);
            ctx.moveTo(ex + 6 * s, ey - 8 * s);  ctx.lineTo(ex - 5 * s, ey - 4.5 * s);
            ctx.stroke();
          }
          ctx.strokeStyle = 'rgba(0,0,0,0.25)';
          ctx.lineWidth = 1.8 * s;
          ctx.beginPath();
          ctx.moveTo(0, ey + 1 * s);
          ctx.lineTo(-2 * s, ey + 9 * s);
          ctx.lineTo(2 * s, ey + 9 * s);
          ctx.stroke();
          const shout = (st === 'windup' || st === 'active') && (f.attackType === 'heavy' || f.attackType === 'ult');
          if (shout) {
            ctx.fillStyle = '#450a0a';
            ctx.beginPath();
            ctx.ellipse(0, 15 * s, 6 * s, 4.5 * s, 0, 0, TAU);
            ctx.fill();
          } else if (st === 'hurt' || st === 'stunned') {
            ctx.fillStyle = '#7f1d1d';
            ctx.beginPath();
            ctx.ellipse(0, 15 * s, 3.5 * s, 3 * s, 0, 0, TAU);
            ctx.fill();
          } else {
            ctx.fillStyle = '#f8fafc';
            ctx.beginPath();
            ctx.roundRect(-6 * s, 12.5 * s, 12 * s, 4.5 * s, 2 * s);
            ctx.fill();
          }
        }

        // --- 頭部裝備 ---
        const g = fx.gear;
        if (g === 'headband' || g === 'band' || g === 'bandana') {
          const th = (g === 'band' ? 3.2 : g === 'bandana' ? 6.5 : 5) * s;
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, r, 0, 0, TAU);
          ctx.clip();
          ctx.fillStyle = white ? '#fff' : fx.gearCol;
          ctx.fillRect(-r, -11 * s, r * 2, th);
          ctx.restore();
          if (g !== 'band') {
            ctx.strokeStyle = white ? '#fff' : fx.gearCol;
            ctx.lineWidth = 3 * s;
            for (let i = 0; i < 2; i++) {
              ctx.beginPath();
              ctx.moveTo(rx * 0.95, -9 * s + i * 3 * s);
              ctx.quadraticCurveTo(r * 1.5, -9 * s + Math.sin(t * 9 + i) * 6 * s, r * 2.0, -4 * s + i * 5 * s + Math.sin(t * 9 + i * 1.5) * 8 * s);
              ctx.stroke();
            }
          }
        } else if (g === 'visor') {
          ctx.fillStyle = white ? '#fff' : 'rgba(56,189,248,0.5)';
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 8 * s;
          ctx.fillRect(-rx * 0.9, ey - 5 * s, rx * 1.8, 9 * s);
          ctx.shadowBlur = 0;
        } else if (g === 'helmet') {
          ctx.strokeStyle = white ? '#fff' : fx.gearCol;
          ctx.lineWidth = 6 * s;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.98, Math.PI * 1.08, Math.PI * 1.92);
          ctx.stroke();
          ctx.fillStyle = white ? '#fff' : fx.gearCol;
          ctx.fillRect(-rx - 2 * s, -2 * s, 5 * s, 14 * s);
          ctx.fillRect(rx - 3 * s, -2 * s, 5 * s, 14 * s);
        } else if (g === 'scar' && front && !white) {
          ctx.strokeStyle = '#b91c1c';
          ctx.lineWidth = 2 * s;
          ctx.beginPath();
          ctx.moveTo(8 * s, -14 * s);
          ctx.lineTo(14 * s, 2 * s);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.45)';
          ctx.lineWidth = 2 * s;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.7, Math.PI * 1.15, Math.PI * 1.45);
          ctx.stroke();
        }

        ctx.restore();
      }

      function drawArm(sx, sy, gx, gy, s, color, outline, sideSign, thick) {
        const len = Math.hypot(gx - sx, gy - sy) || 1;
        const slack = Math.max(0, 1 - len / (96 * s));
        const ex = (sx + gx) / 2 + sideSign * 32 * s * slack;
        const ey = (sy + gy) / 2 + 26 * s * slack;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = outline;
        ctx.lineWidth = thick * s + 3;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(ex, ey, gx, gy);
        ctx.stroke();
        ctx.strokeStyle = color;
        ctx.lineWidth = thick * s;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(ex, ey, gx, gy);
        ctx.stroke();
      }

      // 拳套：球體 + 拇指 + 護腕束帶 + 高光（angle 讓護腕朝向手臂）
      function drawGlove(x, y, rad, primary, trim, aura, angle = 0) {
        const TAU = Math.PI * 2;
        ctx.save();
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(x, y, rad * 1.35, 0, TAU);
        ctx.fill();

        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.fillStyle = trim;
        ctx.beginPath();
        ctx.roundRect(-rad * 0.72, rad * 0.55, rad * 1.44, rad * 0.62, rad * 0.18);
        ctx.fill();

        ctx.fillStyle = primary;
        ctx.strokeStyle = trim;
        ctx.lineWidth = Math.max(2, rad * 0.15);
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(rad * 0.78, rad * 0.1, rad * 0.34, rad * 0.5, 0.4, 0, TAU);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = Math.max(1.5, rad * 0.1);
        ctx.beginPath();
        ctx.arc(0, 0, rad * 0.65, Math.PI * 1.1, Math.PI * 1.6);
        ctx.stroke();
        ctx.restore();
      }

      // 拳風軌跡：每種風格造型不同
      function drawTrail(f, fx) {
        const tr = f.trail;
        if (!tr || !tr.length) return;
        const dt = game.visDt || 0.016;
        for (let i = tr.length - 1; i >= 0; i--) {
          tr[i].life -= dt;
          if (tr[i].life <= 0) tr.splice(i, 1);
        }
        if (tr.length < 2) return;
        const col = fx.trail;
        const TAU = Math.PI * 2;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < tr.length; i++) {
          const a = tr[i - 1];
          const b = tr[i];
          if (b.brk) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const len = Math.hypot(dx, dy);
          if (len < 0.5 || len > 260) continue;
          const nx = -dy / len;
          const ny = dx / len;
          const k = Math.max(0, Math.min(1, b.life / 0.22));
          const r = b.r;
          ctx.globalAlpha = k * 0.85;
          ctx.strokeStyle = col;
          switch (fx.trailKind) {
            case 'fat':
              ctx.lineWidth = r * 2.0 * k + 1;
              ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
              ctx.strokeStyle = '#fff7ed';
              ctx.lineWidth = r * 0.7 * k;
              ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
              break;
            case 'bolt': {
              const jx = (hash01(i * 3.1 + b.x) - 0.5) * 14;
              const jy = (hash01(i * 5.3 + b.y) - 0.5) * 14;
              const mx = (a.x + b.x) / 2 + jx;
              const my = (a.y + b.y) / 2 + jy;
              ctx.lineWidth = r * 0.5 * k + 1;
              ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mx, my); ctx.lineTo(b.x, b.y); ctx.stroke();
              ctx.strokeStyle = '#f5f3ff';
              ctx.lineWidth = Math.max(1, r * 0.16 * k);
              ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mx, my); ctx.lineTo(b.x, b.y); ctx.stroke();
              break;
            }
            case 'claw':
              ctx.lineWidth = Math.max(1, r * 0.3 * k);
              for (let c = -1; c <= 1; c++) {
                const o = c * r * 0.75;
                ctx.beginPath(); ctx.moveTo(a.x + nx * o, a.y + ny * o); ctx.lineTo(b.x + nx * o, b.y + ny * o); ctx.stroke();
              }
              break;
            case 'ghost':
              ctx.globalAlpha = k * 0.35;
              ctx.fillStyle = col;
              ctx.beginPath(); ctx.arc(b.x, b.y, r * (0.5 + 0.6 * k), 0, TAU); ctx.fill();
              break;
            case 'clock':
              ctx.lineWidth = Math.max(1, r * 0.5 * k);
              ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
              if (i % 3 === 0) {
                ctx.lineWidth = 2;
                ctx.beginPath(); ctx.arc(b.x, b.y, r * (0.6 + 1.2 * (1 - k)), 0, TAU); ctx.stroke();
              }
              break;
            case 'speed':
              ctx.lineWidth = Math.max(1, r * 0.16 * k);
              for (let c = -2; c <= 2; c++) {
                const o = c * r * 0.42;
                ctx.beginPath(); ctx.moveTo(a.x + nx * o, a.y + ny * o); ctx.lineTo(b.x + nx * o, b.y + ny * o); ctx.stroke();
              }
              break;
            case 'jaw': {
              const o = r * 0.9 * (0.4 + 0.6 * k);
              ctx.lineWidth = Math.max(1, r * 0.32 * k);
              ctx.beginPath(); ctx.moveTo(a.x + nx * o, a.y + ny * o); ctx.lineTo(b.x + nx * o * 0.5, b.y + ny * o * 0.5); ctx.stroke();
              ctx.beginPath(); ctx.moveTo(a.x - nx * o, a.y - ny * o); ctx.lineTo(b.x - nx * o * 0.5, b.y - ny * o * 0.5); ctx.stroke();
              break;
            }
            default:
              ctx.lineWidth = Math.max(1, r * 0.9 * k);
              ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
        ctx.restore();
      }

      // 狀態特效：霸體、彈反、狂熱、完美閃避、眩暈、疲勞、時停、禁閃
      function drawStatusFx(f, fx, isOpp, s, bx, by) {
        const t = game.time;
        const cy = by - 100 * s;
        const TAU = Math.PI * 2;
        ctx.save();
        ctx.translate(bx, 0);

        if (f.dodgeLockTimer > 0) {
          ctx.save();
          ctx.strokeStyle = '#f43f5e';
          ctx.setLineDash([6 * s, 5 * s]);
          ctx.lineWidth = 3 * s;
          ctx.beginPath();
          ctx.ellipse(0, by + 8 * s, 64 * s, 20 * s, 0, 0, TAU);
          ctx.stroke();
          ctx.restore();
        }
        if (f.hyperArmorTimer > 0) {
          ctx.save();
          ctx.strokeStyle = 'rgba(250,204,21,0.85)';
          ctx.lineWidth = 4 * s;
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 18;
          ctx.beginPath();
          ctx.ellipse(0, cy, 62 * s, 88 * s, 0, 0, TAU);
          ctx.stroke();
          ctx.restore();
        }
        if (f.parryTimer > 0) {
          ctx.save();
          ctx.strokeStyle = 'rgba(56,189,248,0.9)';
          ctx.lineWidth = 3 * s;
          ctx.setLineDash([10 * s, 8 * s]);
          ctx.lineDashOffset = -t * 80;
          ctx.beginPath();
          ctx.arc(0, cy, 74 * s, 0, TAU);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.arc(0, cy, 58 * s, t * 3, t * 3 + Math.PI * 1.2);
          ctx.stroke();
          ctx.restore();
        }
        const hSt = getHawkStage(f);
        if (hSt >= 1) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = hSt === 2 ? 'rgba(244,63,94,0.85)' : 'rgba(220,38,38,0.55)';
          ctx.lineWidth = (hSt === 2 ? 4.5 : 3) * s;
          ctx.shadowColor = '#dc2626';
          ctx.shadowBlur = 16;
          ctx.setLineDash([14 * s, 8 * s]);
          ctx.lineDashOffset = -t * 90;
          ctx.beginPath();
          ctx.ellipse(0, cy, (52 + hSt * 8) * s, (86 + hSt * 8) * s, 0, 0, TAU);
          ctx.stroke();
          ctx.restore();
        }
        if (f.phantomTimer > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 5; i++) {
            const fy = (t * 0.9 + i * 0.2) % 1;
            ctx.fillStyle = `rgba(225,29,72,${0.5 * (1 - fy)})`;
            ctx.beginPath();
            ctx.ellipse((i - 2) * 20 * s + Math.sin(t * 3 + i) * 6 * s, by - 40 * s - fy * 150 * s, 5 * s, 11 * s * (1 - fy) + 2, 0, 0, TAU);
            ctx.fill();
          }
          ctx.restore();
        }
        if (f.frenzyTimer > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 7; i++) {
            const fy = (t * 1.4 + i * 0.37) % 1;
            const x = (i - 3) * 16 * s;
            ctx.fillStyle = `rgba(249,115,22,${0.6 * (1 - fy)})`;
            ctx.beginPath();
            ctx.ellipse(x, by - 50 * s - fy * 140 * s, 7 * s * (1 - fy) + 2, 14 * s * (1 - fy) + 3, 0, 0, TAU);
            ctx.fill();
          }
          ctx.restore();
        }
        if (f.pdWindow > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 6; i++) {
            const a = t * 3 + (i / 6) * TAU;
            const x = Math.cos(a) * 80 * s;
            const y = cy + Math.sin(a) * 60 * s;
            const sz = (4 + 2 * Math.sin(t * 9 + i)) * s;
            ctx.fillStyle = '#7dd3fc';
            ctx.beginPath();
            ctx.moveTo(x, y - sz * 2); ctx.lineTo(x + sz * 0.6, y - sz * 0.6); ctx.lineTo(x + sz * 2, y);
            ctx.lineTo(x + sz * 0.6, y + sz * 0.6); ctx.lineTo(x, y + sz * 2); ctx.lineTo(x - sz * 0.6, y + sz * 0.6);
            ctx.lineTo(x - sz * 2, y); ctx.lineTo(x - sz * 0.6, y - sz * 0.6);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }
        if (f.state === 'stunned') {
          ctx.save();
          ctx.font = `900 ${Math.round(18 * s)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fde047';
          for (let i = 0; i < 3; i++) {
            const a = t * 5 + (i / 3) * TAU;
            ctx.fillText('★', Math.cos(a) * 34 * s, by - 190 * s + Math.sin(a) * 9 * s);
          }
          if (f.stunReason === 'exhausted') {
            ctx.fillStyle = '#7dd3fc';
            for (let i = 0; i < 3; i++) {
              const fall = (t * 1.6 + i * 0.33) % 1;
              ctx.fillText('💧', (i - 1) * 30 * s, by - 170 * s + fall * 50 * s);
            }
          }
          ctx.restore();
        }
        if (f.timeStopTimer > 0) {
          ctx.save();
          ctx.strokeStyle = '#818cf8';
          ctx.lineWidth = 4 * s;
          ctx.beginPath();
          ctx.arc(0, cy - 8 * s, 72 * s, 0, TAU);
          ctx.stroke();
          ctx.fillStyle = 'rgba(129,140,248,0.22)';
          ctx.beginPath();
          ctx.ellipse(0, cy, 56 * s, 96 * s, 0, 0, TAU);
          ctx.fill();
          ctx.lineWidth = 3 * s;
          ctx.beginPath();
          ctx.arc(0, by - 214 * s, 16 * s, 0, TAU);
          ctx.moveTo(0, by - 214 * s);
          ctx.lineTo(Math.cos(t * 6) * 11 * s, by - 214 * s + Math.sin(t * 6) * 11 * s);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }

      function drawFigure(f, fx, isOpp, s, bx, by, alpha, main) {
        const white = main && f.hurtFlash > 0;
        const front = isOpp;
        const dirSign = isOpp ? 1 : -1;
        const b = fx.build;
        const t = game.time;
        const TAU = Math.PI * 2;
        const stealth = fx.ghostly && f.attackType === 'sub' && (f.state === 'windup' || f.state === 'active');

        let a = alpha * (stealth ? 0.5 : 1);
        if (fx.ghostly && main) a *= 0.9 + 0.1 * Math.sin(t * 22);

        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(bx, by);

        // 被擊倒：向後倒地
        if (f.state === 'knocked_down') {
          const k = easeOut(game.koTime / 0.55);
          ctx.rotate((isOpp ? -1 : 1) * 1.42 * k);
          ctx.translate(0, 14 * s * k);
        }

        const skin = white ? '#ffffff' : fx.skin;
        const skinDk = white ? '#ffffff' : shadeHex(fx.skin, -34);
        const outline = white ? '#ffffff' : shadeHex(fx.skin, -70);
        const calm = f.state === 'idle' || f.state === 'recovery';
        const legOff = Math.sin(f.bobPhase * 0.5) * 4.5 * s * (calm ? 1 : 0.25);

        // 腿 + 鞋（步伐輪流抬腳）
        for (let i = 0; i < 2; i++) {
          const sg = i === 0 ? -1 : 1;
          const lift = Math.max(0, sg * legOff) * 0.9;
          const lx0 = sg * 19 * b * s;
          ctx.fillStyle = skin;
          ctx.beginPath();
          ctx.roundRect(lx0 - 10 * b * s, -48 * s - lift, 20 * b * s, 50 * s, 6 * s);
          ctx.fill();
          ctx.fillStyle = white ? '#ffffff' : '#0f172a';
          ctx.beginPath();
          ctx.ellipse(lx0, 2 * s - lift, 15 * s, 7 * s, 0, 0, TAU);
          ctx.fill();
          if (!white) {
            ctx.fillStyle = fx.gearCol;
            ctx.fillRect(lx0 - 12 * s, -1 * s - lift, 24 * s, 2.5 * s);
          }
        }

        // 短褲
        ctx.fillStyle = white ? '#ffffff' : f.style.shorts;
        ctx.beginPath();
        ctx.roundRect(-36 * b * s, -76 * s, 72 * b * s, 38 * s, 9 * s);
        ctx.fill();
        if (!white) {
          ctx.fillStyle = fx.gearCol;
          ctx.fillRect(-36 * b * s, -76 * s, 72 * b * s, 7 * s);
          ctx.fillStyle = 'rgba(255,255,255,0.8)';
          ctx.fillRect(-36 * b * s + 3 * s, -66 * s, 4 * s, 26 * s);
          ctx.fillRect(36 * b * s - 7 * s, -66 * s, 4 * s, 26 * s);
        }

        // 以髖部為軸的身體傾斜（閃避、出拳扭腰、受擊後仰、眩暈搖晃）
        let lean = f.xOffset * 0.17;
        const side = f.incomingSide || 1;
        if (f.state === 'windup') {
          lean += -side * 0.07 * Math.min(1, f.stateTimer / Math.max(0.01, f.stateDuration));
        } else if (f.state === 'active' || (f.state === 'recovery' && f.zPunch > 0.2)) {
          lean += side * 0.08 * Math.min(1, f.zPunch);
        } else if (f.state === 'hurt') {
          lean += (isOpp ? 1 : -1) * 0.16 * Math.sin(Math.min(1, f.stateTimer / Math.max(0.01, f.stateDuration)) * Math.PI);
        } else if (f.state === 'stunned') {
          lean += Math.sin(t * 5) * 0.13;
        }
        if (f.state === 'sway') lean += (isOpp ? 1 : -1) * 0.26 * (f.leanBackOffset || 0);
        if (f.isBlocking) lean *= 0.5;
        const shakeX = f.state === 'hurt' ? (Math.random() - 0.5) * 4 * s : 0;

        ctx.save();
        ctx.translate(shakeX, -70 * s);
        ctx.rotate(lean);
        ctx.translate(0, 70 * s);

        // 軀幹
        const tg = ctx.createLinearGradient(-44 * b * s, 0, 44 * b * s, 0);
        tg.addColorStop(0, skinDk);
        tg.addColorStop(0.5, skin);
        tg.addColorStop(1, skinDk);
        ctx.fillStyle = white ? '#ffffff' : tg;
        ctx.beginPath();
        ctx.moveTo(-32 * b * s, -136 * s);
        ctx.lineTo(32 * b * s, -136 * s);
        ctx.quadraticCurveTo(48 * b * s, -134 * s, 43 * b * s, -110 * s);
        ctx.lineTo(31 * b * s, -68 * s);
        ctx.lineTo(-31 * b * s, -68 * s);
        ctx.lineTo(-43 * b * s, -110 * s);
        ctx.quadraticCurveTo(-48 * b * s, -134 * s, -32 * b * s, -136 * s);
        ctx.closePath();
        ctx.fill();

        if (!white) {
          ctx.strokeStyle = 'rgba(0,0,0,0.2)';
          ctx.lineWidth = 2 * s;
          ctx.lineCap = 'round';
          ctx.beginPath();
          if (front) {
            [-1, 1].forEach((sg) => {
              ctx.moveTo(sg * 15 * b * s + 13 * b * s * Math.cos(0.15 * Math.PI), -114 * s + 13 * b * s * Math.sin(0.15 * Math.PI));
              ctx.arc(sg * 15 * b * s, -114 * s, 13 * b * s, 0.15 * Math.PI, 0.85 * Math.PI);
            });
            ctx.moveTo(0, -98 * s); ctx.lineTo(0, -72 * s);
            [-94, -84, -74].forEach((yy) => { ctx.moveTo(-9 * b * s, yy * s); ctx.lineTo(9 * b * s, yy * s); });
          } else {
            ctx.moveTo(0, -132 * s); ctx.lineTo(0, -72 * s);
            [-1, 1].forEach((sg) => {
              ctx.moveTo(sg * 17 * b * s + 15 * b * s * Math.cos(1.15 * Math.PI), -108 * s + 15 * b * s * Math.sin(1.15 * Math.PI));
              ctx.arc(sg * 17 * b * s, -108 * s, 15 * b * s, 1.15 * Math.PI, 1.85 * Math.PI);
            });
          }
          ctx.stroke();

          // 風格肩部裝飾
          if (fx.gear === 'helmet') {
            ctx.fillStyle = fx.gearCol;
            [-1, 1].forEach((sg) => {
              ctx.beginPath();
              ctx.ellipse(sg * 40 * b * s, -126 * s, 13 * s, 9 * s, sg * 0.5, 0, TAU);
              ctx.fill();
            });
          } else if (fx.gear === 'ears') {
            ctx.fillStyle = '#f1f5f9';
            for (let i = -3; i <= 3; i++) {
              ctx.beginPath();
              ctx.arc(i * 9 * s, -139 * s + Math.abs(i) * 1.2 * s, 6.5 * s, 0, TAU);
              ctx.fill();
            }
          } else if (fx.gear === 'band') {
            ctx.fillStyle = fx.gearCol;
            [-1, 1].forEach((sg) => {
              for (let i = 0; i < 3; i++) {
                ctx.beginPath();
                ctx.moveTo(sg * (30 + i * 7) * b * s, -136 * s);
                ctx.lineTo(sg * (34 + i * 8) * b * s, -150 * s - i * 2 * s + Math.sin(t * 8 + i) * 2 * s);
                ctx.lineTo(sg * (38 + i * 7) * b * s, -134 * s);
                ctx.closePath();
                ctx.fill();
              }
            });
          }
        }

        // 脖子 + 頭
        ctx.fillStyle = skin;
        ctx.fillRect(-9 * s, -146 * s, 18 * s, 14 * s);
        drawHead(f, fx, s, front, white, f.state === 'stunned' ? 6 * s : 0);

        // ===== 拳套位置 =====
        const guardX = fx.spread * s;
        const idleBob = Math.sin(f.bobPhase + 1.2) * 3 * s;
        let lx = -guardX, ly = fx.guardY * s + idleBob, lSc = 1;
        let rx = guardX, ry = fx.guardY * s - idleBob, rSc = 1;
        let punchHand = null;

        if (f.isBlocking) {
          lx = -18 * s; rx = 18 * s;
          ly = -116 * s; ry = -116 * s;
        } else if (f.state === 'windup') {
          const isLeft = f.incomingSide === -1;
          const cRatio = f.heavyChargeRatio || 0;
          const jit = Math.sin(t * 60) * cRatio * 2.5 * s;
          if (isLeft) {
            lx = (-68 - cRatio * 20) * s + jit;
            ly = (-104 - cRatio * 16) * s;
            lSc = 1.15 + cRatio * 0.25;
          } else {
            rx = (68 + cRatio * 20) * s + jit;
            ry = (-104 - cRatio * 16) * s;
            rSc = 1.15 + cRatio * 0.25;
          }
        } else if (f.zPunch > 0.02) {
          const isLeft = f.incomingSide === -1;
          const sgn = isLeft ? -1 : 1;
          const act = f.state === 'active';
          const apE = act ? easeOut(f.stateTimer / Math.max(0.01, f.stateDuration * 0.6)) : 1;
          const wgt = act ? apE : Math.min(1, f.zPunch);
          const cRatio = f.heavyChargeRatio || 0;
          const fromX = act ? sgn * (68 + cRatio * 20) * s : sgn * guardX;
          const fromY = act ? (-104 - cRatio * 16) * s : fx.guardY * s;
          const heavyish = f.attackType === 'heavy' || f.attackType === 'sub';
          const hookAmt = fx.hook && heavyish ? fx.hook * 62 : (f.attackType === 'heavy' ? 14 : 0);
          const toX = sgn * 10 * s + sgn * hookAmt * s * Math.sin(wgt * Math.PI);
          const toY = fx.guardY * s + f.zPunch * 76 * s * dirSign * fx.reach;
          const gx = fromX + (toX - fromX) * wgt;
          const gy = fromY + (toY - fromY) * wgt;
          const sc = Math.max(0.68, 1 + wgt * Math.min(1.05, f.zPunch) * (isOpp ? 0.5 : -0.2));
          if (isLeft) { lx = gx; ly = gy; lSc = sc; }
          else { rx = gx; ry = gy; rSc = sc; }
          punchHand = { x: gx, y: gy, r: 20 * s * sc };
        }

        // 手臂
        const shX = (36 * b + 2) * s;
        const shY = -126 * s;
        drawArm(-shX, shY, lx, ly, s, skin, outline, -1, 14 * b);
        drawArm(shX, shY, rx, ry, s, skin, outline, 1, 14 * b);

        // 起手預警（保留原本的黃/紅光提示；幽靈無影刺拳不顯示）
        const isGhostStealth = f.attackType === 'sub' && f.style.id === 'ghost';
        if (main && f.state === 'windup' && !isGhostStealth) {
          const isLeft = f.incomingSide === -1;
          const gx = isLeft ? lx : rx;
          const gy = isLeft ? ly : ry;
          const isHeavyOrUlt = f.attackType === 'heavy' || f.attackType === 'ult' || f.attackType === 'sub';
          ctx.save();
          ctx.fillStyle = isHeavyOrUlt ? 'rgba(239, 68, 68, 0.55)' : 'rgba(250, 204, 21, 0.45)';
          ctx.beginPath();
          ctx.arc(gx, gy, (isHeavyOrUlt ? 32 : 18) * s, 0, TAU);
          ctx.fill();

          if (f.style.canChargeHeavy && f.isChargingHeavy) {
            const cr = f.heavyChargeRatio || 0;
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 4 * s;
            ctx.beginPath();
            ctx.arc(gx, gy, 38 * s, -Math.PI * 0.5, -Math.PI * 0.5 + TAU * cr);
            ctx.stroke();
            ctx.font = `900 ${Math.round(14 * s)}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillStyle = '#fef08a';
            ctx.fillText(`🔥 蓄力 ${Math.round(cr * 100)}%`, gx, gy - 42 * s);
          } else if (isOpp && isHeavyOrUlt) {
            ctx.font = `900 ${Math.round(15 * s)}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillStyle = '#fef08a';
            ctx.fillText(isLeft ? '◀ 左側' : '右側 ▶', gx, gy - 28 * s);
          }
          ctx.restore();
        }

        // 拳套
        const gc = f.isPlayer ? getEquippedGlove() : null;
        const gPrimary = gc ? gc.primary : f.style.color;
        const gTrim = gc ? gc.trim : '#ffffff';
        const gAura = gc ? gc.aura : 'rgba(255,255,255,0.18)';
        const angL = Math.atan2(-(-shX - lx), (shY - ly));
        const angR = Math.atan2(-(shX - rx), (shY - ry));
        drawGlove(lx, ly, 20 * s * lSc, gPrimary, gTrim, gAura, angL);
        drawGlove(rx, ry, 20 * s * rSc, gPrimary, gTrim, gAura, angR);

        // 軌跡取樣（用世界座標，近似忽略傾斜）
        if (main) {
          if (punchHand && punchHand.r > 0) {
            const last = f.trail[f.trail.length - 1];
            const wx = bx + punchHand.x;
            const wy = by + punchHand.y;
            if (!last || Math.hypot(last.x - wx, last.y - wy) > 1) {
              f.trail.push({ x: wx, y: wy, r: punchHand.r, life: 0.22, brk: !f.trailOn });
              if (f.trail.length > 16) f.trail.shift();
            }
            f.trailOn = true;
          } else {
            f.trailOn = false;
          }
        }

        ctx.restore(); // lean

        if (main && (f.isBlocking || f.blockRaiseTimer > 0)) drawHexShield(f, s);

        ctx.restore(); // figure
      }

      function drawBoxer(f, isOpponent) {
        if (!f) return;
        const fx = STYLE_FX[f.style.id] || STYLE_FX.ghost;
        const s = isOpponent ? Math.min(W, H) / 760 : Math.min(W, H) / 560;
        const dirSign = isOpponent ? 1 : -1;
        const TAU = Math.PI * 2;
        const bobY = Math.sin(f.bobPhase) * fx.amp * s;
        const calm = f.state === 'idle' || f.state === 'recovery';
        const sway = calm ? Math.sin(f.bobPhase * 0.5) * fx.sway * s : 0;
        const lungeAmt = (f.attackType === 'heavy' || f.attackType === 'ult' || f.attackType === 'sub') ? 15 : 7;
        const lunge = lungeAmt * Math.max(0, Math.min(1.1, f.zPunch)) * s * dirSign;
        const bx = W * 0.5 + f.xOffset * (isOpponent ? 75 : 105) + sway;
        const leanY = (f.leanBackOffset || 0) * (isOpponent ? -22 : 30) * s;
        const by0 = (isOpponent ? H * 0.43 : H * 0.72) + bobY + lunge;
        const by = by0 + leanY;
        const hawkSt = getHawkStage(f);

        drawTrail(f, fx);

        // 腳下風格光環 + 影子
        ctx.save();
        ctx.translate(bx, by0);
        const pulse = 0.5 + 0.5 * Math.sin(game.time * 3 + (isOpponent ? 1 : 0));
        const gg = ctx.createRadialGradient(0, 10 * s, 4, 0, 10 * s, 86 * s);
        gg.addColorStop(0, hexA(fx.trail, 0.3 + 0.1 * pulse));
        gg.addColorStop(1, hexA(fx.trail, 0));
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.ellipse(0, 10 * s, 86 * s, 26 * s, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.ellipse(0, 12 * s, 54 * s, 15 * s, 0, 0, TAU);
        ctx.fill();
        ctx.restore();

        // 殘影：閃避 / 狂熱 / 幽靈出招
        if (f.state === 'dodge') {
          for (let k = 1; k <= 3; k++) {
            drawFigure(f, fx, isOpponent, s, bx - f.dodgeDir * 20 * s * k, by, 0.17 - k * 0.04, false);
          }
        }
        if (f.phantomTimer > 0) {
          const pa = f.state === 'sway' ? 0.30 : 0.14;
          drawFigure(f, fx, isOpponent, s, bx - 26 * s, by, pa, false);
          drawFigure(f, fx, isOpponent, s, bx + 26 * s, by, pa, false);
        }
        if (f.frenzyTimer > 0 || hawkSt >= 1) {
          for (let k = 1; k <= 2; k++) {
            drawFigure(f, fx, isOpponent, s, bx + (k === 1 ? -1 : 1) * (10 + 6 * k) * s, by + 3 * s * k, 0.12, false);
          }
        }
        if (fx.ghostly && (f.state === 'windup' || f.state === 'active') && f.attackType !== 'sub') {
          drawFigure(f, fx, isOpponent, s, bx - f.incomingSide * 22 * s, by, 0.16, false);
        }

        drawFigure(f, fx, isOpponent, s, bx, by, 1, true);
        drawStatusFx(f, fx, isOpponent, s, bx, by);
      }

      /* ---------- particles / rings / banner / cutscene overlay ---------- */
      function drawEffects(dt) {
        const TAU = Math.PI * 2;

        // 暈影
        if (vigCache) ctx.drawImage(vigCache, 0, 0, W, H);

        // 玩家血量過低：紅色脈動
        const pl = game.player;
        if (pl && game.mode === 'fight' && pl.hp > 0 && pl.hp / pl.maxHp < 0.28) {
          const a = 0.10 + 0.08 * Math.sin(game.time * 6);
          const g = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.3, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.6);
          g.addColorStop(0, 'rgba(239,68,68,0)');
          g.addColorStop(1, `rgba(239,68,68,${a * 3})`);
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, W, H);
        }

        // 大招演出：背景暗化 + 風格主題（放在粒子之前，讓粒子與文字浮在上面）
        const cs = game.mode === 'cutscene' ? game.cutscene : null;
        const csSpecial = !!(cs && (cs.isHitmanExec || cs.isChronosBarrage));
        if (cs && !csSpecial) {
          const fxs = STYLE_FX[cs.styleId] || STYLE_FX.ghost;
          ctx.save();
          ctx.fillStyle = cs.styleId === 'hawk' ? 'rgba(18, 2, 6, 0.74)' : 'rgba(4, 6, 12, 0.72)';
          ctx.fillRect(0, 0, W, H);
          const tg = ctx.createRadialGradient(W / 2, H * 0.48, H * 0.1, W / 2, H * 0.48, H * 0.8);
          tg.addColorStop(0, hexA(fxs.trail, 0));
          tg.addColorStop(1, hexA(fxs.trail, 0.35));
          ctx.fillStyle = tg;
          ctx.fillRect(0, 0, W, H);
          ctx.restore();
          drawStyleUltimateEffect(cs);
        } else if (cs) {
          drawStyleUltimateEffect(cs);
        }

        // 粒子
        for (let i = game.particles.length - 1; i >= 0; i--) {
          const p = game.particles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt;
          if (p.life <= 0) {
            game.particles.splice(i, 1);
            continue;
          }
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, TAU);
          ctx.fill();
          ctx.restore();
        }

        // 衝擊環 / 星芒
        for (let i = game.rings.length - 1; i >= 0; i--) {
          const r = game.rings[i];
          r.life -= dt;
          if (r.life <= 0) {
            game.rings.splice(i, 1);
            continue;
          }
          const k = 1 - r.life / r.maxLife;
          const e = easeOut(k);
          ctx.save();
          ctx.globalAlpha = (1 - k) * 0.9;
          ctx.strokeStyle = r.color;
          ctx.lineWidth = r.w * (1 - k) + 1;
          ctx.shadowColor = r.color;
          ctx.shadowBlur = 12;
          ctx.lineCap = 'round';
          if (r.kind === 'star') {
            for (let j = 0; j < 8; j++) {
              const a = (j / 8) * TAU + 0.2;
              ctx.beginPath();
              ctx.moveTo(r.x + Math.cos(a) * r.max * 0.25 * e, r.y + Math.sin(a) * r.max * 0.25 * e);
              ctx.lineTo(r.x + Math.cos(a) * r.max * e, r.y + Math.sin(a) * r.max * e);
              ctx.stroke();
            }
          } else {
            ctx.beginPath();
            ctx.arc(r.x, r.y, r.max * e, 0, TAU);
            ctx.stroke();
          }
          ctx.restore();
        }

        // 浮動文字
        for (let i = game.popups.length - 1; i >= 0; i--) {
          const pop = game.popups[i];
          pop.y += pop.vy * dt;
          pop.vy *= 0.94;
          pop.life -= dt;
          if (pop.life <= 0) {
            game.popups.splice(i, 1);
            continue;
          }
          ctx.save();
          ctx.globalAlpha = Math.min(1, (pop.life / pop.maxLife) * 1.5);
          ctx.font = `900 ${Math.round(19 * pop.scale)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.strokeStyle = '#04060c';
          ctx.lineWidth = 4.5;
          ctx.strokeText(pop.text, pop.x, pop.y);
          ctx.fillStyle = pop.color;
          ctx.fillText(pop.text, pop.x, pop.y);
          ctx.restore();
        }

        // 大招：黑邊 + 標題
        if (cs) {
          const fxs = STYLE_FX[cs.styleId] || STYLE_FX.ghost;
          const bar = H * 0.1 * easeOut(Math.min(cs.timer / 0.18, 1, (cs.duration - cs.timer) / 0.12 + 0.001));
          ctx.save();
          ctx.fillStyle = '#000';
          ctx.fillRect(0, 0, W, bar);
          ctx.fillRect(0, H - bar, W, bar);
          const pop = easeOut(cs.timer / 0.25);
          if (csSpecial) { ctx.restore(); } else {
          ctx.translate(W * 0.5, H * 0.24);
          ctx.scale(0.7 + 0.3 * pop, 0.7 + 0.3 * pop);
          ctx.globalAlpha = pop;
          ctx.font = `900 ${Math.min(42, Math.round(W * 0.06))}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.lineWidth = 7;
          ctx.strokeStyle = 'rgba(0,0,0,0.8)';
          const title = `🔥 ${cs.att.style.name}・終極奧義！`;
          ctx.strokeText(title, 0, 0);
          ctx.shadowColor = fxs.trail;
          ctx.shadowBlur = 20;
          ctx.fillStyle = '#fef08a';
          ctx.fillText(title, 0, 0);
          ctx.restore();
          }
        }

        // 回合 / KO 字幕
        if (game.banner) {
          const bn = game.banner;
          bn.t += dt;
          if (bn.t >= bn.dur) {
            game.banner = null;
          } else {
            const k = bn.t / bn.dur;
            const pop = k < 0.15 ? easeOut(k / 0.15) : 1;
            const al = k > 0.75 ? (1 - k) / 0.25 : 1;
            const m = Math.min(W, H);
            ctx.save();
            ctx.globalAlpha = al;
            ctx.translate(W * 0.5, H * 0.3);
            ctx.scale(0.6 + 0.4 * pop, 0.6 + 0.4 * pop);
            ctx.font = `900 ${Math.round(m * 0.1)}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineWidth = 10;
            ctx.strokeStyle = 'rgba(0,0,0,0.75)';
            ctx.strokeText(bn.text, 0, 0);
            const g = ctx.createLinearGradient(0, -m * 0.05, 0, m * 0.05);
            g.addColorStop(0, '#fef08a');
            g.addColorStop(1, bn.color);
            ctx.fillStyle = g;
            ctx.fillText(bn.text, 0, 0);
            if (bn.sub) {
              ctx.font = `800 ${Math.round(m * 0.035)}px sans-serif`;
              ctx.lineWidth = 5;
              ctx.strokeText(bn.sub, 0, m * 0.085);
              ctx.fillStyle = '#e2e8f0';
              ctx.fillText(bn.sub, 0, m * 0.085);
            }
            ctx.restore();
          }
        }

        // 重砲蓄力：四周漸暗（出拳或被打斷立即恢復）
        let chargeRatio = 0;
        [game.player, game.ai].forEach((sf) => {
          if (sf && sf.style.canChargeHeavy && sf.isChargingHeavy && sf.state === 'windup') {
            chargeRatio = Math.max(chargeRatio, Math.min(1, sf.heavyChargeRatio || 0));
          }
        });
        if (chargeRatio > 0) {
          ctx.save();
          const cg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.58);
          cg.addColorStop(0, 'rgba(0,0,0,0)');
          cg.addColorStop(1, `rgba(0,0,0,${(0.28 * chargeRatio).toFixed(3)})`);
          ctx.fillStyle = cg;
          ctx.fillRect(0, 0, W, H);
          ctx.restore();
        }

        // 狂鷹階段：持續性邊緣紅光（一階段鮮紅 / 二階段暗血紅，微呼吸）
        let hawkStage = 0;
        [game.player, game.ai].forEach((hf) => {
          if (hf && hf.style.id === 'hawk') hawkStage = Math.max(hawkStage, getHawkStage(hf));
        });
        if (hawkStage >= 1) {
          const pulse = 0.5 + 0.5 * Math.sin(game.time * (hawkStage === 2 ? 3.2 : 2.4));
          const rgb = hawkStage === 2 ? '120,0,12' : '255,36,44';
          const a0 = hawkStage === 2 ? 0.36 + 0.1 * pulse : 0.26 + 0.08 * pulse;
          ctx.save();
          const eg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.34, W / 2, H / 2, Math.hypot(W, H) * 0.56);
          eg.addColorStop(0, `rgba(${rgb},0)`);
          eg.addColorStop(1, `rgba(${rgb},${a0.toFixed(3)})`);
          ctx.fillStyle = eg;
          ctx.fillRect(0, 0, W, H);
          ctx.restore();
        }
      }

      function updateHudDots() {
        const pDots = document.querySelectorAll('#playerKdDots .kd-dot');
        const aDots = document.querySelectorAll('#aiKdDots .kd-dot');
        pDots.forEach((d, idx) => d.classList.toggle('won', idx < game.playerWins));
        aDots.forEach((d, idx) => d.classList.toggle('won', idx < game.aiWins));
      }

      function syncCombatHud() {
        const p = game.player;
        const a = game.ai;
        if (!p || !a) return;

        document.getElementById('playerHpBar').style.width = `${(p.hp / p.maxHp) * 100}%`;
        document.getElementById('playerGrayHpBar').style.width = `${Math.min(100, ((p.hp + p.grayHp) / p.maxHp) * 100)}%`;
        document.getElementById('playerShieldBar').style.width = `${(p.shield / p.maxShield) * 100}%`;
        document.getElementById('playerStamBar').style.width = `${p.stamina}%`;
        document.getElementById('playerUltBar').style.width = `${p.ult}%`;
        document.getElementById('hudPlayerHpNum').textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;

        const pHawkWrap = document.getElementById('playerHawkWrap');
        if (p.style.id === 'hawk') {
          pHawkWrap.classList.remove('hidden');
          const pHawkBar = document.getElementById('playerHawkBar');
          const pStage = getHawkStage(p);
          pHawkBar.style.width = `${p.hawkFrenzy}%`;
          pHawkBar.classList.toggle('stage-1', pStage === 1);
          pHawkBar.classList.toggle('stage-2', pStage === 2);
          document.getElementById('playerHawkTag').textContent = `狂熱 Lv.${pStage}`;
        } else {
          pHawkWrap.classList.add('hidden');
        }

        document.getElementById('aiHpBar').style.width = `${(a.hp / a.maxHp) * 100}%`;
        document.getElementById('aiGrayHpBar').style.width = `${Math.min(100, ((a.hp + a.grayHp) / a.maxHp) * 100)}%`;
        document.getElementById('aiShieldBar').style.width = `${(a.shield / a.maxShield) * 100}%`;
        document.getElementById('aiStamBar').style.width = `${a.stamina}%`;
        document.getElementById('aiUltBar').style.width = `${a.ult}%`;
        document.getElementById('hudAiHpNum').textContent = `${Math.ceil(a.hp)} / ${a.maxHp}`;

        const aHawkWrap = document.getElementById('aiHawkWrap');
        if (a.style.id === 'hawk') {
          aHawkWrap.classList.remove('hidden');
          const aHawkBar = document.getElementById('aiHawkBar');
          const aStage = getHawkStage(a);
          aHawkBar.style.width = `${a.hawkFrenzy}%`;
          aHawkBar.classList.toggle('stage-1', aStage === 1);
          aHawkBar.classList.toggle('stage-2', aStage === 2);
          document.getElementById('aiHawkTag').textContent = `狂熱 Lv.${aStage}`;
        } else {
          aHawkWrap.classList.add('hidden');
        }

        const banner = document.getElementById('hudStatusBanner');
        if (isChronosZeroCost(p)) {
          banner.textContent = `⏳ 時停領域：出拳 0 耗體 (${a.timeStopTimer.toFixed(1)}s)`;
        } else if (p.phantomTimer > 0) {
          banner.textContent = `👻🦅 幻影狀態：禁格檔・按防禦鍵極限後仰全向閃避 (${p.phantomTimer.toFixed(1)}s)`;
        } else if (p.pdWindow > 0) {
          banner.textContent = `⚡ 完美閃避優勢！重拳/大招必中 (${p.pdWindow.toFixed(1)}s)`;
        } else if (p.dodgeLockTimer > 0) {
          banner.textContent = `🔒 失衡禁閃禁防 (${p.dodgeLockTimer.toFixed(1)}s)`;
        } else {
          banner.textContent = '';
        }

        const btnJab = document.getElementById('btnJab');
        const btnJabLabel = document.getElementById('btnJabLabel');
        const btnJabSub = document.getElementById('btnJabSub');
        if (p.jabLockoutTimer > 0) {
          btnJab.classList.add('disabled');
          btnJabLabel.textContent = '🔒 受擊硬直';
          btnJabSub.textContent = `${p.jabLockoutTimer.toFixed(1)}s`;
        } else {
          btnJab.classList.remove('disabled');
          btnJabLabel.textContent = '👊 次拳';
          btnJabSub.textContent = `[ J ] 耗體 ${getJabCost(p)}`;
        }

        const btnHeavy = document.getElementById('btnHeavy');
        const btnHeavyLabel = document.getElementById('btnHeavyLabel');
        const btnHeavySub = document.getElementById('btnHeavySub');
        if (p.isChargingHeavy) {
          btnHeavy.classList.add('charging');
          btnHeavyLabel.textContent = `🔥 蓄力 ${Math.round(p.heavyChargeRatio * 100)}%`;
          btnHeavySub.textContent = '鬆開揮出！';
        } else {
          btnHeavy.classList.remove('charging');
          btnHeavyLabel.textContent = '💥 重拳';
          btnHeavySub.textContent = p.style.canChargeHeavy
            ? `[ K ] 長按蓄力 (${getHeavyCost(p)})`
            : `[ K ] 耗體 ${getHeavyCost(p)}`;
        }

        const btnBlock = document.getElementById('btnBlock');
        const btnBlockLabel = document.getElementById('btnBlockLabel');
        btnBlock.classList.toggle('active-guard', p.isBlocking && p.phantomTimer <= 0);
        btnBlock.classList.toggle('phantom-mode', p.phantomTimer > 0);
        if (p.phantomTimer > 0) {
          btnBlockLabel.textContent = `👻 幻影後仰閃避 (${p.phantomTimer.toFixed(1)}s)`;
        } else if (p.isBlocking) {
          btnBlockLabel.textContent = `🛡️ 護盾展開 (${Math.round((p.shield / p.maxShield) * 100)}%)`;
        } else if (p.blockRaiseTimer > 0) {
          btnBlockLabel.textContent = '⏳ 舉盾中...';
        } else {
          btnBlockLabel.textContent = '🛡️ 按住格檔';
        }

        const btnDodgeL = document.getElementById('btnDodgeLeft');
        const btnDodgeR = document.getElementById('btnDodgeRight');
        const dodgeBlocked = p.dodgeLockTimer > 0 || p.dodgeCdTimer > 0;
        btnDodgeL.classList.toggle('disabled', dodgeBlocked);
        btnDodgeR.classList.toggle('disabled', dodgeBlocked);

        if (p.dodgeLockTimer > 0) {
          document.getElementById('btnDodgeLeftSub').textContent = `失衡 ${p.dodgeLockTimer.toFixed(1)}s`;
          document.getElementById('btnDodgeRightSub').textContent = `失衡 ${p.dodgeLockTimer.toFixed(1)}s`;
        } else if (p.dodgeCdTimer > 0) {
          document.getElementById('btnDodgeLeftSub').textContent = `冷卻 ${p.dodgeCdTimer.toFixed(2)}s`;
          document.getElementById('btnDodgeRightSub').textContent = `冷卻 ${p.dodgeCdTimer.toFixed(2)}s`;
        } else {
          document.getElementById('btnDodgeLeftSub').textContent = '[ A / ← ]';
          document.getElementById('btnDodgeRightSub').textContent = '[ D / → ]';
        }

        const btnSub = document.getElementById('btnSub');
        const subPct = Math.floor(p.subCharge);
        btnSub.classList.toggle('ready', subPct >= 100);
        document.getElementById('btnSubLabel').textContent = `✨ ${p.style.subName}`;
        document.getElementById('btnSubSub').textContent = subPct >= 100 ? '[ E ] 已就緒！' : `[ E ] ${subPct}%`;

        const btnUlt = document.getElementById('btnUlt');
        const ultPct = Math.floor(p.ult);
        const isChronosReadyBarrage = p.style.id === 'chronos' && a.timeStopTimer > 0;
        const isSpecialReady = ultPct >= 100 && (p.pdWindow > 0 || isChronosReadyBarrage);
        btnUlt.classList.toggle('ready', ultPct >= 100 && !isSpecialReady);
        btnUlt.classList.toggle('guaranteed', isSpecialReady);
        if (ultPct >= 100 && isChronosReadyBarrage) {
          document.getElementById('btnUltLabel').textContent = '⏳ 時停連打奧義！';
        } else if (ultPct >= 100 && p.pdWindow > 0) {
          document.getElementById('btnUltLabel').textContent = '👑 霸體必中！';
        } else {
          document.getElementById('btnUltLabel').textContent = `🔥 大招 (${ultPct}%)`;
        }
        document.getElementById('btnUltSub').textContent = ultPct >= 100 ? '[ R / Enter ] 已就緒！' : '[ R / Enter ]';
      }

      // 每次呼叫前同步最新畫面尺寸
      const synced = (f) => (...args) => {
        ({ W, H } = api.size());
        return f(...args);
      };

      api.override({
        addPopup: synced(addPopup),
        addParticles: synced(addParticles),
        shake: synced(shake),
        showBanner: synced(showBanner),
        addImpact: synced(addImpact),
        buildStaticLayers: synced(buildStaticLayers),
        drawArena: synced(drawArena),
        drawBoxer: synced(drawBoxer),
        drawEffects: synced(drawEffects),
        updateHudDots: synced(updateHudDots),
        syncCombatHud: synced(syncCombatHud)
      });
  };
})();

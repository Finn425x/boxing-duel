/* combat.js - 戰鬥邏輯（輕/重拳、格擋、閃避、反擊、副技能、大招、血量/體力/氣勢、KO） */
(function () {
  'use strict';
  window.applyCombat = function (ctx) {
    const { game, sfx, STYLES, STYLE_FX, DIFFICULTIES, playerProfile,
      GUARD_RAISE_TIME, GUARD_RELEASE_TIME, JAB_LOCKOUT_TIME, GRAY_REGEN_DELAY, GRAY_REGEN_RATE } = ctx;
    // 這些函式可能被 render.js 覆寫過，所以用即時轉呼叫
    const addPopup = (...a) => ctx.addPopup(...a);
    const addParticles = (...a) => ctx.addParticles(...a);
    const shake = (...a) => ctx.shake(...a);
    const showBanner = (...a) => ctx.showBanner(...a);
    const addImpact = (...a) => ctx.addImpact(...a);
    const updateHudDots = (...a) => ctx.updateHudDots(...a);
    const refreshCoinsUI = (...a) => ctx.refreshCoinsUI(...a);
    const showResultModal = (...a) => ctx.showResultModal(...a);
    const W_ = () => ctx.size().W, H_ = () => ctx.size().H;
    const selDiff = () => ctx.getDiff();

      function isChronosZeroCost(f) {
        if (!f || f.style.id !== 'chronos') return false;
        const opp = f.isPlayer ? game.ai : game.player;
        return Boolean(opp && opp.timeStopTimer > 0);
      }

      function getHawkStage(f) {
        if (!f || f.style.id !== 'hawk') return 0;
        if (f.hawkFrenzy >= 85) return 2;
        if (f.hawkFrenzy >= 55) return 1;
        return 0;
      }

      function addHawkFrenzy(f, amount) {
        if (!f || f.style.id !== 'hawk' || amount <= 0) return;
        const prevStage = getHawkStage(f);
        f.hawkFrenzy = Math.min(100, f.hawkFrenzy + amount);
        f.hawkDecayDelay = 1.5;
        const newStage = getHawkStage(f);
        if (newStage > prevStage) {
          const py = f.isPlayer ? H_() * 0.52 : H_() * 0.32;
          sfx.perfectDodge();
          if (newStage === 1) {
            addPopup('🦅🔥 狂熱第一階段覺醒！(攻速 1.35x / 回血 2.0x / 耗體 -25%)', W_() * 0.5, py, '#f87171', 1.22);
          } else if (newStage === 2) {
            addPopup('🦅🩸 狂熱第二階段完全解放！(攻速 1.55x / 回血 3.0x / 耗體 -35%)', W_() * 0.5, py, '#fef08a', 1.30);
          }
          addParticles(W_() * 0.5, py, '#dc2626', 24, 320);
        }
      }

      function getJabCost(f) {
        if (isChronosZeroCost(f)) return 0;
        const stage = getHawkStage(f);
        if (stage === 2) return Math.max(1, Math.round(f.style.jabCost * 0.65));
        if (stage === 1) return Math.max(1, Math.round(f.style.jabCost * 0.75));
        return f.style.jabCost;
      }

      function getHeavyCost(f) {
        if (isChronosZeroCost(f)) return 0;
        const stage = getHawkStage(f);
        if (stage === 2) return Math.max(1, Math.round(f.style.heavyCost * 0.65));
        if (stage === 1) return Math.max(1, Math.round(f.style.heavyCost * 0.75));
        return f.style.heavyCost;
      }

      function sfxCounterHit(sid) {
        if (typeof sfx.counterHit === 'function') sfx.counterHit(sid); else sfx.counter();
      }
      function sfxStartCharge() {
        if (typeof sfx.startCharge === 'function') sfx.startCharge(); else sfx.chargeStart();
      }
      function sfxStopCharge() {
        if (typeof sfx.stopCharge === 'function') sfx.stopCharge(); else if (typeof sfx.chargeStop === 'function') sfx.chargeStop();
      }

      function forceExhaust(f) {
        sfx.guardBreak();
        if (f.isChargingHeavy) sfxStopCharge();
        f.exhaustPending = false;
        f.wantsBlock = false;
        f.isBlocking = false;
        f.blockRaiseTimer = 0;
        f.blockReleaseTimer = 0;
        f.isChargingHeavy = false;
        f.isReleasingCharge = false;
        f.state = 'stunned';
        f.stunReason = 'exhausted';
        f.stateDuration = 1.40;
        f.stateTimer = 0;
        f.zPunch = 0;
        f.attackType = null;
        const py = f.isPlayer ? H_() * 0.56 : H_() * 0.34;
        addImpact(W_() * 0.5, py, '#f43f5e', 1.4, 'break');
        addPopup('💥 力竭破防硬直 (1.4s)！', W_() * 0.5, py - 16, '#f43f5e', 1.25);
      }

      function spendStamina(f, amount) {
        if (amount <= 0) return true;
        f.stamina = Math.max(0, f.stamina - amount);
        if (f.stamina <= 0) {
          forceExhaust(f);
          return false;
        }
        return true;
      }

      function setWantsBlock(f, wants) {
        if (!f) return;
        if (wants) {
          if (f.phantomTimer > 0) {
            startPhantomSway(f);
            return;
          }
          if (f.timeStopTimer > 0 || f.pdStunTimer > 0 || f.guaranteedUlt) return;
          if (f.state === 'stunned' || f.state === 'knocked_down' || f.state === 'dodge' || f.state === 'sway') return;
          if (f.state === 'windup' || f.state === 'active') return;
          if (!f.wantsBlock && !f.isBlocking && f.blockRaiseTimer <= 0) {
            f.blockRaiseTimer = GUARD_RAISE_TIME;
            f.blockReleaseTimer = 0;
          }
          f.wantsBlock = true;
        } else {
          if (f.isBlocking) {
            f.blockReleaseTimer = GUARD_RELEASE_TIME;
          }
          f.wantsBlock = false;
          f.isBlocking = false;
          f.blockRaiseTimer = 0;
        }
      }

      function startPhantomSway(f) {
        if (!f || f.phantomTimer <= 0 || f.timeStopTimer > 0 || f.guaranteedUlt) return;
        if (f.state === 'stunned' || f.state === 'dodge' || f.state === 'sway' || f.state === 'knocked_down' || f.state === 'active') return;

        if (f.dodgeLockTimer > 0) {
          if (f.isPlayer) {
            addPopup(`🔒 失衡無法後仰 (${f.dodgeLockTimer.toFixed(1)}s)`, W_() * 0.5, H_() * 0.58, '#f43f5e', 1.0);
          }
          return;
        }

        if (f.stamina < 10) {
          if (f.isPlayer) addPopup('體力不足!', W_() * 0.5, H_() * 0.56, '#38bdf8', 0.95);
          return;
        }

        f.wantsBlock = false;
        f.isBlocking = false;
        f.blockRaiseTimer = 0;
        f.state = 'sway';
        f.dodgeDir = 0;
        f.isPerfectDodge = false;
        f.stateDuration = 0.42;
        f.stateTimer = 0;
        if (!spendStamina(f, 10)) return;

        const opp = f.isPlayer ? game.ai : game.player;
        const isInvisibleGhostSub = opp && opp.attackType === 'sub' && opp.style.id === 'ghost';
        const isOpponentHoldingCharge = opp && opp.attackType === 'heavy' && opp.isChargingHeavy;

        if (opp && !opp.guaranteedUlt && !isInvisibleGhostSub && !isOpponentHoldingCharge && (opp.state === 'windup' || opp.state === 'active')) {
          const prog = opp.stateTimer / Math.max(0.01, opp.stateDuration);
          if (opp.state === 'active' || prog >= 0.14) {
            f.isPerfectDodge = true;
            triggerPerfectDodge(f, opp, true);
          }
        }
      }

      function canAct(f) {
        if (f.timeStopTimer > 0 || f.pdStunTimer > 0 || f.blockReleaseTimer > 0) return false;
        if (f.state === 'idle') return true;
        if (f.state === 'recovery') {
          const cancelThreshold = f.attackType === 'jab' ? 0.35 : 0.72;
          return f.stateTimer >= f.stateDuration * cancelThreshold;
        }
        return false;
      }

      function startAttack(f, type, isHold = false) {
        if (f.timeStopTimer > 0 || f.pdStunTimer > 0 || f.guaranteedUlt) return;
        if (f.state === 'stunned' || f.state === 'knocked_down' || f.blockReleaseTimer > 0) return;

        if (type === 'jab' && f.jabLockoutTimer > 0) {
          if (f.isPlayer) {
            addPopup(`🔒 受擊硬直！無法反出次拳 (${f.jabLockoutTimer.toFixed(1)}s)`, W_() * 0.5, H_() * 0.58, '#94a3b8', 0.95);
          }
          return;
        }

        const isPdHeavy = (type === 'heavy' && f.pdWindow > 0 && (f.state === 'dodge' || f.state === 'sway' || f.state === 'recovery' || f.state === 'idle'));
        if (!isPdHeavy && !canAct(f)) {
          if (f.isPlayer && (f.state === 'active' || f.state === 'recovery' || (f.state === 'windup' && f.stateTimer >= f.stateDuration * 0.5))) {
            f.bufferedAction = { type, isHold };
            f.bufferTimer = 0.22;
          }
          return;
        }

        f.bufferedAction = null;
        f.bufferTimer = 0;

        const cost = type === 'jab' ? getJabCost(f) : getHeavyCost(f);
        if (cost > 0 && f.stamina <= 0) {
          if (f.isPlayer) addPopup('體力耗盡!', W_() * 0.5, H_() * 0.56, '#38bdf8', 0.95);
          return;
        }

        if (f.isBlocking) {
          setWantsBlock(f, false);
          return;
        }

        f.wantsBlock = false;
        f.blockRaiseTimer = 0;
        f.state = 'windup';
        f.attackType = type;
        f.hasDealtHit = false;
        f.xOffset = 0;
        f.dodgeDir = 0;
        f.guaranteedHeavy = isPdHeavy;

        if (type === 'jab') {
          f.incomingSide = f.nextJabSide;
          f.nextJabSide = -f.nextJabSide;
          f.isChargingHeavy = false;
          f.isReleasingCharge = false;
          f.isPdChargedHeavy = false;
          f.heavyChargeTime = 0;
          f.heavyChargeRatio = 0;
        } else {
          f.incomingSide = f.nextHeavySide;
          f.nextHeavySide = -f.nextHeavySide;
          if (f.style.canChargeHeavy && isHold) {
            f.isChargingHeavy = true;
            sfxStartCharge();
            f.isReleasingCharge = false;
            f.isPdChargedHeavy = isPdHeavy;
            f.heavyChargeTime = isPdHeavy ? 0.25 : 0;
            f.heavyChargeRatio = Math.min(1, f.heavyChargeTime / 1.1);
            if (!f.isPlayer) f.aiChargeTarget = 0.30 + Math.random() * 0.75;
            if (isPdHeavy && f.isPlayer) {
              addPopup('🔥 完美閃避瞬間蓄力！', W_() * 0.5, H_() * 0.55, '#fbbf24', 1.08);
            }
          } else {
            f.isChargingHeavy = false;
            f.isReleasingCharge = false;
            f.isPdChargedHeavy = false;
            f.heavyChargeTime = 0;
            f.heavyChargeRatio = 0;
          }
        }

        const hawkStage = getHawkStage(f);
        const speedMult = hawkStage === 2 ? 1.55 : (hawkStage === 1 ? 1.35 : (f.frenzyTimer > 0 ? 1.22 : 1.0));
        let windup = (type === 'jab' ? f.style.jabWindup : f.style.heavyWindup) / speedMult;
        if (isPdHeavy) {
          f.pdWindow = 0;
          if (!f.isChargingHeavy) {
            f.heavyChargeRatio = 0.35;
            windup = Math.min(0.36, windup * 0.60);
          }
        }

        f.stateDuration = windup;
        f.stateTimer = 0;
        if (cost > 0 && f.stamina - cost <= 0) {
          // 體力透支：強行揮拳，揮完後力竭硬直
          f.stamina = 0;
          f.exhaustPending = true;
          if (f.isPlayer) addPopup('⚠ 體力透支出拳！', W_() * 0.5, H_() * 0.56, '#f59e0b', 1.0);
        } else {
          f.exhaustPending = false;
          spendStamina(f, cost);
        }
      }

      function releaseHeavyCharge(f) {
        if (!f || !f.isChargingHeavy) return;
        f.isChargingHeavy = false;
        sfxStopCharge();
        f.isReleasingCharge = true;
        if (f.isPdChargedHeavy) {
          f.heavyChargeRatio = Math.max(0.35, f.heavyChargeRatio);
          f.isPdChargedHeavy = false;
        }
        if (f.state === 'windup' && f.attackType === 'heavy') {
          f.stateDuration = 0.15;
          f.stateTimer = 0;
        }
      }

      function startDodge(f, dir) {
        if (f.timeStopTimer > 0 || f.guaranteedUlt) return;
        if (f.state === 'stunned' || f.state === 'dodge' || f.state === 'sway' || f.state === 'knocked_down' || f.state === 'active') return;
        if (f.blockReleaseTimer > 0) return;

        if (f.dodgeLockTimer > 0) {
          if (f.isPlayer) {
            addPopup(`🔒 失衡無法閃避 (${f.dodgeLockTimer.toFixed(1)}s)`, W_() * 0.5, H_() * 0.58, '#f43f5e', 1.0);
          }
          return;
        }

        if (f.dodgeCdTimer > 0) {
          if (f.isPlayer) {
            addPopup(`⏳ 閃避冷卻中 (${f.dodgeCdTimer.toFixed(2)}s)`, W_() * 0.5, H_() * 0.58, '#60a5fa', 0.95);
          }
          return;
        }

        if (f.stamina < 14) {
          if (f.isPlayer) addPopup('體力不足!', W_() * 0.5, H_() * 0.56, '#38bdf8', 0.95);
          return;
        }

        f.wantsBlock = false;
        f.isBlocking = false;
        f.blockRaiseTimer = 0;
        f.state = 'dodge';
        sfx.dodge();
        f.dodgeDir = dir;
        f.isPerfectDodge = false;
        f.stateDuration = 0.24;
        f.stateTimer = 0;
        if (!spendStamina(f, 14)) return;

        if (f.style.id === 'counter' || f.style.id === 'handslow' || f.style.id === 'hitman') {
          f.subCharge = Math.min(100, f.subCharge + 14);
        } else if (f.style.id === 'hawk') {
          f.subCharge = Math.min(100, f.subCharge + 12);
        }

        const opp = f.isPlayer ? game.ai : game.player;
        const isInvisibleGhostSub = opp && opp.attackType === 'sub' && opp.style.id === 'ghost';
        const isOpponentHoldingCharge = opp && opp.attackType === 'heavy' && opp.isChargingHeavy;

        if (opp && !opp.guaranteedUlt && !isInvisibleGhostSub && !isOpponentHoldingCharge && (opp.state === 'windup' || opp.state === 'active')) {
          const prog = opp.stateTimer / Math.max(0.01, opp.stateDuration);
          const inWindow = opp.state === 'active' || prog >= 0.24;
          if (inWindow && dir === opp.incomingSide) {
            f.isPerfectDodge = true;
            triggerPerfectDodge(f, opp, false);
          }
        }
      }

      function triggerPerfectDodge(dodger, attacker, isPhantomSway = false) {
        sfx.perfectDodge();
        sfx.cheer(0.5);
        dodger.stamina = Math.min(100, dodger.stamina + 25);
        dodger.ult = Math.min(100, dodger.ult + 12);
        dodger.pdWindow = 1.55;
        dodger.dodgeLockTimer = 0;
        dodger.dodgeCdTimer = 0;
        dodger.pdStunTimer = 0;

        if (dodger.style.id === 'chronos') {
          dodger.subCharge = Math.min(100, dodger.subCharge + 50);
        } else if (dodger.style.id === 'counter' || dodger.style.id === 'handslow' || dodger.style.id === 'hitman') {
          dodger.subCharge = Math.min(100, dodger.subCharge + 24);
        } else if (dodger.style.id === 'hawk') {
          dodger.subCharge = Math.min(100, dodger.subCharge + 18);
          addHawkFrenzy(dodger, 15);
        }

        attacker.pdStunTimer = 1.45;
        attacker.dodgeLockTimer = 1.45;
        attacker.wantsBlock = false;
        attacker.isBlocking = false;
        attacker.blockRaiseTimer = 0;
        if (attacker.isChargingHeavy) sfxStopCharge();
        attacker.isChargingHeavy = false;
        attacker.isReleasingCharge = false;
        attacker.state = 'stunned';
        attacker.stunReason = 'pd_stun';
        attacker.stateDuration = 1.45;
        attacker.stateTimer = 0;
        attacker.zPunch = 0;
        attacker.attackType = null;

        game.slowMo = 0.22;
        const px = dodger.isPlayer ? W_() * 0.44 : W_() * 0.56;
        const py = dodger.isPlayer ? H_() * 0.52 : H_() * 0.34;
        const label = isPhantomSway
          ? '👻🦅 幻影後仰・完美閃避！對手失衡 1.45s'
          : '⚡ PERFECT DODGE! 對手失衡禁閃禁防 1.45s！';
        addPopup(label, px, py, isPhantomSway ? '#fb7185' : '#38bdf8', 1.24);
        addParticles(px, py, isPhantomSway ? '#f43f5e' : '#38bdf8', 20, 300);
        addImpact(px, py, isPhantomSway ? '#f43f5e' : '#7dd3fc', 1.3, 'cross');
      }

      function startSubSkill(f) {
        if (f.subCharge < 100 || f.timeStopTimer > 0 || f.state === 'stunned' || f.state === 'knocked_down') return;
        f.subCharge = 0;
        sfx.skill(f.style.id);
        f.wantsBlock = false;
        f.isBlocking = false;
        f.blockRaiseTimer = 0;

        const opp = f.isPlayer ? game.ai : game.player;
        const sid = f.style.id;
        const py = f.isPlayer ? H_() * 0.54 : H_() * 0.32;

        if (sid === 'chronos') {
          sfx.timeStop();
          opp.timeStopTimer = 1.55;
          opp.wantsBlock = false;
          opp.isBlocking = false;
          opp.blockRaiseTimer = 0;
          addPopup('⏳ 時空暫停領域！(1.55s 出拳 0 耗體)', W_() * 0.5, py, '#818cf8', 1.28);
          addParticles(W_() * 0.5, H_() * 0.45, '#818cf8', 26, 320);
          return;
        }
        if (sid === 'counter') {
          f.parryTimer = 1.45;
          sfx.perfectDodge();
          addPopup('🎯 看穿彈反架式展開 (1.45s)!', W_() * 0.5, py, '#38bdf8', 1.24);
          addParticles(W_() * 0.5, H_() * 0.48, '#38bdf8', 16, 220);
          return;
        }
        if (sid === 'hawk') {
          sfx.perfectDodge();
          f.phantomTimer = 5.0;
          f.wantsBlock = false;
          f.isBlocking = false;
          f.blockRaiseTimer = 0;
          f.stamina = Math.min(100, f.stamina + 20);
          addPopup('👻🦅 幻影後仰 (5s)！自動後仰・按防禦鍵極限後仰閃避強化', W_() * 0.5, py, '#f43f5e', 1.22);
          addParticles(W_() * 0.5, H_() * 0.48, '#dc2626', 26, 320);
          return;
        }
        if (sid === 'ironfist') {
          f.hyperArmorTimer = 1.4;
          const heal = Math.round(f.grayHp * 0.45);
          f.grayHp -= heal;
          f.hp = Math.min(f.maxHp, f.hp + heal);
          f.state = 'windup';
          f.attackType = 'sub';
          f.hasDealtHit = false;
          f.incomingSide = 1;
          f.stateDuration = 0.24;
          f.stateTimer = 0;
          addPopup(`🦾 帝王霸體重錘 (回復 ${heal} 實血)!`, W_() * 0.5, py, '#facc15', 1.22);
          return;
        }

        if (sid === 'hitman') {
          f.reaperArmorTimer = 0.6; // 半霸體：可壓制刺拳，但會被重拳打斷
          f.reaperHeal = 0;
          addPopup('💀 死神鐮影・魂魄收割！抗刺拳姿態（怕重拳）', W_() * 0.5, py, '#c084fc', 1.28);
          addParticles(W_() * 0.5, H_() * 0.48, '#a855f7', 22, 300);
        }
        f.state = 'windup';
        f.attackType = 'sub';
        f.hasDealtHit = false;
        f.incomingSide = f.nextJabSide;
        f.subHitsLeft = sid === 'hitman' ? 3 : (sid === 'wolf' ? 2 : 1);
        f.stateDuration = sid === 'ghost' ? 0.11 : (sid === 'hitman' ? 0.10 : (sid === 'handslow' ? 0.13 : 0.20));
        f.stateTimer = 0;
      }

      function startUltimate(f) {
        if (f.ult < 100 || f.timeStopTimer > 0 || f.state === 'knocked_down') return;
        const opp = f.isPlayer ? game.ai : game.player;
        const isChronosTimeStopUlt = Boolean(f.style.id === 'chronos' && opp && opp.timeStopTimer > 0);
        const isPdCombo = f.pdWindow > 0 || isChronosTimeStopUlt;
        if (!isPdCombo && f.state === 'stunned') return;

        f.ult = 0;
        f.pdWindow = 0;
        f.guaranteedUlt = isPdCombo;
        f.wantsBlock = false;
        f.isBlocking = false;
        f.blockRaiseTimer = 0;

        if (isChronosTimeStopUlt) {
          sfx.perfectDodge();
          triggerUltCutscene(f, opp, true);
          return;
        }

        f.state = 'windup';
        f.attackType = 'ult';
        f.hasDealtHit = false;
        f.incomingSide = f.nextHeavySide;
        f.stateDuration = isPdCombo ? 0.24 : 0.88;
        f.stateTimer = 0;

        const py = f.isPlayer ? H_() * 0.54 : H_() * 0.32;
        if (isPdCombo) {
          sfx.perfectDodge();
          addPopup('👑 完美閃避霸體必中大招！', W_() * 0.5, py, '#facc15', 1.32);
        } else {
          sfx.ultCharge(f.style.id);
          addPopup(`🔥 大招前搖 (${f.incomingSide === -1 ? '◀ 左側' : '右側 ▶'})！`, W_() * 0.5, py, '#e879f9', 1.18);
        }
      }

      function applyVirtualDamage(defender, rawDmg, permRatio) {
        const perm = Math.max(1, Math.round(rawDmg * permRatio));
        const gray = Math.max(0, Math.round(rawDmg - perm));
        defender.hp = Math.max(0, defender.hp - perm);
        defender.grayHp = Math.min(defender.maxHp - defender.hp, defender.grayHp + gray);
        defender.grayRegenDelay = GRAY_REGEN_DELAY;
        defender.hurtFlash = 0.18;
        return { perm, gray };
      }

      function shatterGrayHp(defender, ratio, px, py) {
        if (ratio <= 0 || defender.grayHp <= 0) return;
        const cut = Math.max(1, Math.round(defender.grayHp * ratio));
        defender.grayHp = Math.max(0, defender.grayHp - cut);
        addPopup(`💔 虛血粉碎 -${cut}`, px, py - 42, '#fb7185', 1.08);
      }

      function resolveHit(att, def) {
        if (att.hasDealtHit) return;
        att.hasDealtHit = true;

        const tx = W_() * 0.5 + def.xOffset * (def.isPlayer ? 95 : 70);
        const ty = def.isPlayer ? H_() * 0.62 : H_() * 0.35;

        if (def.guaranteedUlt) {
          addPopup('🛡️ 大招霸體無效化！', tx, ty - 20, '#facc15', 1.1);
          return;
        }

        if (att.attackType === 'ult' && att.guaranteedUlt) {
          att.guaranteedUlt = false;
          triggerUltCutscene(att, def, false);
          return;
        }

        // Counter Style Parry Execution
        if (def.parryTimer > 0 && def.timeStopTimer <= 0) {
          def.parryTimer = 0;
          sfxCounterHit(def.style.id);
          sfx.heavy(0.75);
          addImpact(tx, ty, '#38bdf8', 1.6, 'cross');
          att.wantsBlock = false;
          att.isBlocking = false;
          att.blockRaiseTimer = 0;
          if (att.isChargingHeavy) sfxStopCharge();
          att.isChargingHeavy = false;
          att.isReleasingCharge = false;
          att.exhaustPending = false;
          att.dodgeLockTimer = 1.30;
          att.state = 'stunned';
          att.stunReason = 'parry';
          att.stateDuration = 1.30;
          att.stateTimer = 0;
          att.zPunch = 0;
          att.attackType = null;
          const pDmg = 28;
          applyVirtualDamage(att, pDmg, 0.75);
          shatterGrayHp(att, 0.80, tx, ty);
          def.stamina = Math.min(100, def.stamina + 35);
          def.shield = Math.min(def.maxShield, def.shield + 20);
          def.ult = Math.min(100, def.ult + 22);
          addPopup(`🎯 完美彈反處決 -${pDmg}！(暈眩鎖閃1.3s/回體回盾)`, W_() * 0.5, H_() * 0.44, '#38bdf8', 1.38);
          addParticles(tx, ty, '#38bdf8', 28, 360);
          shake(20, 0.30);
          checkKnockdown();
          return;
        }

        // Hawk 幻影：自動後仰（每 1.2s 一次）
        if (def.phantomTimer > 0 && def.state === 'idle' && !(def.autoSwayCd > 0) && def.timeStopTimer <= 0
          && !att.guaranteedUlt && !(att.attackType === 'sub' && att.style.id === 'ghost')) {
          startPhantomSway(def);
          if (def.state === 'sway') {
            def.autoSwayCd = 1.2;
            if (!def.isPerfectDodge) { def.isPerfectDodge = true; triggerPerfectDodge(def, att, true); }
            addPopup('👻 自動後仰閃避！', tx, ty - 20, '#fb7185', 1.1);
            return;
          }
        }

        // Dodge & Hawk Phantom Lean-Back Sway Evasion
        const isInvisibleGhostSub = att.attackType === 'sub' && att.style.id === 'ghost';
        if (def.timeStopTimer <= 0 && (def.state === 'dodge' || def.state === 'sway') && def.stateTimer <= (def.state === 'sway' ? 0.40 : 0.23) && !isInvisibleGhostSub && !att.guaranteedUlt) {
          if (def.state === 'sway' && !def.isPerfectDodge) {
            def.isPerfectDodge = true;
            triggerPerfectDodge(def, att, true);
            return;
          }
          if (def.isPerfectDodge) {
            addPopup(def.state === 'sway' ? '👻 幻影後仰迴避！' : '⚡ PERFECT MISS!', tx, ty - 20, '#fb7185', 1.04);
          } else {
            addPopup('💨 DODGE! (規避傷害)', tx, ty - 20, '#94a3b8', 0.95);
          }
          return;
        }

        let isCounter = false;
        if (def.state === 'windup' && !def.guaranteedUlt && def.hyperArmorTimer <= 0 && !(def.reaperArmorTimer > 0 && att.attackType !== 'heavy') && def.timeStopTimer <= 0) {
          isCounter = true;
          if (def.isChargingHeavy) sfxStopCharge();
          def.isChargingHeavy = false;
          def.isReleasingCharge = false;
          def.isPdChargedHeavy = false;
          def.heavyChargeTime = 0;
          def.heavyChargeRatio = 0;
          def.exhaustPending = false;
          sfxCounterHit(att.style.id);
          addPopup('⚡ COUNTER!', tx, ty - 44, '#fbbf24', 1.3);
          game.hitStop = Math.max(game.hitStop || 0, 0.06);
          def.state = 'hurt';
          def.stateDuration = def.attackType === 'ult' ? 0.45 : 0.26;
          def.stateTimer = 0;
          def.zPunch = 0;
          def.attackType = null;
        }

        if (att.attackType === 'sub') {
          const sid = att.style.id;
          if (sid === 'ghost') {
            sfx.hit('ghost', 'sub', 1.1);
            addImpact(tx, ty, '#2dd4bf', 1.3, 'cross');
            if (isCounter) {
              applyVirtualDamage(def, 18, 0.68);
              shatterGrayHp(def, 0.35, tx, ty);
              def.wantsBlock = false;
              def.isBlocking = false;
              def.state = 'stunned';
              def.stunReason = 'sub_stun';
              def.stateDuration = 1.15;
              def.stateTimer = 0;
              def.zPunch = 0;
              def.attackType = null;
              att.ult = Math.min(100, att.ult + 18);
              shake(12, 0.2);
              addPopup('⚡👻 幽靈暗影反擊 COUNTER -18！眩暈 1.15s', tx, ty - 28, '#fbbf24', 1.32);
            } else {
              applyVirtualDamage(def, 11, 0.55);
              def.wantsBlock = false;
              def.isBlocking = false;
              def.state = 'stunned';
              def.stunReason = 'sub_stun';
              def.stateDuration = 0.95;
              def.stateTimer = 0;
              def.zPunch = 0;
              def.attackType = null;
              att.ult = Math.min(100, att.ult + 12);
              addPopup('👻 無影幽靈刺拳 -11！眩暈 0.95s', tx, ty - 25, '#2dd4bf', 1.25);
            }
            checkKnockdown();
            return;
          }
          if (sid === 'handslow') {
            sfx.hit('handslow', 'sub', 1.0);
            addImpact(tx, ty, '#f472b6', 1.3, 'cross');
            applyVirtualDamage(def, 10, 0.45);
            att.stamina = Math.min(100, att.stamina + 35);
            def.dodgeLockTimer = 0.85;
            att.ult = Math.min(100, att.ult + 10);
            addPopup('💨 音速盲點突襲 (+35體力/鎖閃避)', tx, ty - 25, '#ec4899', 1.2);
            checkKnockdown();
            return;
          }
          if (sid === 'hitman') {
            const isFinalWhip = att.subHitsLeft === 1;
            const sDmg = isFinalWhip ? 10 : 5;
            addImpact(tx, ty, isFinalWhip ? '#fbbf24' : '#a855f7', isFinalWhip ? 1.6 : 1.0, isFinalWhip ? 'heavy' : 'hit');
            if (isFinalWhip) {
              sfx.heavy(0.6);
              shake(16, 0.22);
            } else {
              sfx.jab();
              shake(7, 0.09);
            }
            def.dodgeLockTimer = Math.max(def.dodgeLockTimer, isFinalWhip ? 0.40 : 0.45);
            let dealt = 0;
            if (def.isBlocking && def.shield > 0) {
              const sCut = isFinalWhip ? 16 : 9;
              const chip = isFinalWhip ? 5 : 2.5;
              def.shield = Math.max(0, def.shield - sCut);
              applyVirtualDamage(def, chip, 0.70);
              dealt = chip;
              addPopup(isFinalWhip ? '💀 死神重鐮貫穿削盾!' : `⚡ 死神鐮氣貫穿削盾 -${sCut}!`, tx, ty - 20, '#c084fc', isFinalWhip ? 1.2 : 1.0);
              if (def.shield <= 0) {
                sfx.guardBreak();
                def.isBlocking = false;
                def.wantsBlock = false;
                def.state = 'stunned';
                def.stunReason = 'guard_break';
                def.stateDuration = 1.0;
                def.stateTimer = 0;
                addPopup('💥 鐮影破防暈眩！', tx, ty - 34, '#f43f5e', 1.28);
              }
            } else {
              applyVirtualDamage(def, sDmg, isFinalWhip ? 0.55 : 0.40);
              dealt = sDmg;
              addPopup(isFinalWhip ? `💀 死神重鐮 -${sDmg}！` : `⚡ 死神鐮氣 -${sDmg}`, tx, ty - 22, isFinalWhip ? '#fbbf24' : '#c084fc', isFinalWhip ? 1.3 : 1.05);
            }
            if (isFinalWhip) shatterGrayHp(def, 0.65, tx, ty);
            addParticles(tx, ty, isFinalWhip ? '#fbbf24' : '#a855f7', isFinalWhip ? 22 : 9, 280);
            att.ult = Math.min(100, att.ult + (isFinalWhip ? 6 : 3.5));
            checkKnockdown();
            return;
          }
          if (sid === 'slugger' || sid === 'ironfist' || sid === 'wolf') {
            sfx.hit(sid, 'heavy', 1.3);
            addImpact(tx, ty, att.style.color, 1.6, 'heavy');
            const dmg = sid === 'wolf' ? 11 : 19;
            applyVirtualDamage(def, dmg, 0.80);
            shatterGrayHp(def, att.style.grayShatter, tx, ty);
            def.shield = Math.max(0, def.shield - def.maxShield * 0.40);
            att.ult = Math.min(100, att.ult + 10);
            addPopup(`💥 ${att.style.subName} -${dmg}!`, tx, ty - 24, '#fbbf24', 1.25);
            shake(15, 0.24);
            checkKnockdown();
            return;
          }
        }

        if (att.attackType === 'ult') {
          if (!isCounter && def.state !== 'stunned' && def.timeStopTimer <= 0 && def.isBlocking && def.shield > 0) {
            sfx.block();
            addImpact(tx, ty, '#2dd4bf', 1.4, 'block');
            def.shield = Math.max(0, def.shield - def.maxShield * 0.25);
            applyVirtualDamage(def, Math.round(att.style.ultDmg * 0.15), 1.0);
            if (def.shield <= 0) {
              sfx.guardBreak();
              def.isBlocking = false;
              def.wantsBlock = false;
              def.state = 'stunned';
              def.stunReason = 'guard_break';
              def.stateDuration = 1.45;
              def.stateTimer = 0;
              addImpact(tx, ty, '#f43f5e', 1.6, 'break');
              addPopup('💥 大招破盾暈眩！', tx, ty - 28, '#f43f5e', 1.3);
            } else {
              addPopup('🛡️ 大招被格檔！削盾 25%', tx, ty - 26, '#2dd4bf', 1.2);
            }
            checkKnockdown();
            return;
          }
          triggerUltCutscene(att, def, false);
          return;
        }

        const isHeavy = att.attackType === 'heavy';
        let rawDmg = isHeavy ? att.style.heavyDmg : att.style.jabDmg;
        if (isHeavy && att.style.canChargeHeavy && att.heavyChargeRatio > 0) {
          rawDmg = att.style.heavyDmg + ((att.style.heavyMaxDmg || att.style.heavyDmg * 1.75) - att.style.heavyDmg) * att.heavyChargeRatio;
        }
        if (att.frenzyTimer > 0) rawDmg *= 1.12;
        if (isCounter) {
          const counterMult = att.style.id === 'counter' ? 1.55 : 1.42;
          rawDmg *= counterMult;
          if (att.style.id === 'hawk') {
            addHawkFrenzy(att, isHeavy ? 34 : 24);
            const hStage = getHawkStage(att);
            if (hStage >= 1 && att.grayHp > 0) {
              const healAmt = Math.min(att.grayHp, hStage === 2 ? 2.5 : 1.5);
              att.grayHp -= healAmt;
              att.hp = Math.min(att.maxHp, att.hp + healAmt);
            }
          }
        } else if (att.style.id === 'hawk') {
          addHawkFrenzy(att, 1.5);
        }

        let isStunPunish = false;
        if (def.state === 'stunned' || def.timeStopTimer > 0) {
          rawDmg *= 1.12;
          isStunPunish = true;
          def.pdStunTimer = 0;
          def.timeStopTimer = 0;
          def.state = 'hurt';
          def.stateDuration = 0.24;
          def.stateTimer = 0;
        }

        const canBlock = !isCounter && !isStunPunish && !att.guaranteedHeavy
          && def.timeStopTimer <= 0 && def.pdStunTimer <= 0
          && def.isBlocking && def.shield > 0;

        if (canBlock) {
          let shieldDmg = isHeavy ? 25 : 11;
          if (isHeavy && att.style.canChargeHeavy && att.heavyChargeRatio > 0) {
            shieldDmg = 25 + att.heavyChargeRatio * 36;
          }
          def.shield = Math.max(0, def.shield - shieldDmg);
          const chip = Math.max(1, Math.round(rawDmg * 0.15));
          def.hp = Math.max(0, def.hp - chip);
          att.ult = Math.min(100, att.ult + (isHeavy ? 4.5 : 2.0));
          def.ult = Math.min(100, def.ult + 2.5);
          if (def.style.id === 'counter') {
            def.subCharge = Math.min(100, def.subCharge + 10);
          }

          if (def.shield <= 0) {
            sfx.guardBreak();
            def.wantsBlock = false;
            def.isBlocking = false;
            def.state = 'stunned';
            def.stunReason = 'guard_break';
            def.stateDuration = 1.45;
            def.stateTimer = 0;
            shake(16, 0.3);
            addImpact(tx, ty, '#f43f5e', 1.6, 'break');
            addPopup('💥 GUARD BREAK! 破防暈眩！', tx, ty - 28, '#f43f5e', 1.32);
          } else {
            sfx.block();
            addImpact(tx, ty, '#2dd4bf', 0.8, 'block');
            addPopup(`🛡️ 格檔 -${chip}`, tx, ty - 20, '#2dd4bf', 0.95);
          }
          checkKnockdown();
          return;
        }

        const totalDmg = Math.max(1, Math.round(rawDmg));
        if (isHeavy) {
          sfx.hit(att.style.id, 'heavy', 0.8 + (att.heavyChargeRatio || 0) * 0.7);
          addImpact(tx, ty, att.style.color, 1.2 + (att.heavyChargeRatio || 0), 'heavy');
          applyVirtualDamage(def, totalDmg, 0.78);
          shatterGrayHp(def, att.style.grayShatter, tx, ty);
          const cTag = (att.style.canChargeHeavy && att.heavyChargeRatio > 0.15)
            ? ` (蓄力${Math.round(att.heavyChargeRatio * 100)}%)` : '';
          addPopup(`💥 重擊${cTag} -${totalDmg}`, tx, ty - 24, '#f87171', 1.22);
          shake(12 + (att.heavyChargeRatio || 0) * 10, 0.22);
          game.hitStop = 0.04;
        } else {
          sfx.hit(att.style.id, isCounter ? 'heavy' : 'jab', isCounter ? 0.8 : 1);
          addImpact(tx, ty, att.style.color, isCounter ? 1.1 : 0.6, isCounter ? 'heavy' : 'hit');
          def.jabLockoutTimer = Math.max(def.jabLockoutTimer, JAB_LOCKOUT_TIME);
          const permRatio = isCounter ? att.style.counterPermRatio : att.style.jabPermRatio;
          const { perm, gray } = applyVirtualDamage(def, totalDmg, permRatio);
          const label = isCounter ? `⚡ COUNTER -${perm}實/+${gray}虛` : `刺拳 -${perm}實/+${gray}虛`;
          addPopup(label, tx, ty - 18, isCounter ? '#fbbf24' : '#ffffff', isCounter ? 1.18 : 0.95);
          shake(isCounter ? 11 : 4, 0.1);
        }

        if (!isCounter && def.state !== 'stunned' && def.timeStopTimer <= 0 && def.hyperArmorTimer <= 0 && !(def.reaperArmorTimer > 0 && att.attackType !== 'heavy')) {
          def.state = 'hurt';
          def.stateDuration = isHeavy ? 0.24 : 0.12;
          def.stateTimer = 0;
        }

        att.guaranteedHeavy = false;
        att.heavyChargeRatio = 0;
        att.ult = Math.min(100, att.ult + (isHeavy ? 8.5 : 4.2) + (isCounter ? 5 : 0));
        def.ult = Math.min(100, def.ult + (isHeavy ? 5.0 : 3.0));

        const aId = att.style.id;
        const dId = def.style.id;
        if (aId === 'ghost' || aId === 'hitman' || aId === 'handslow') {
          att.subCharge = Math.min(100, att.subCharge + (isHeavy ? 22 : 16));
        } else if (aId === 'hawk') {
          att.subCharge = Math.min(100, att.subCharge + (isHeavy ? 16 : 10) + (isCounter ? 16 : 0));
        }
        if ((aId === 'slugger' || aId === 'ironfist' || aId === 'wolf') && isHeavy) {
          att.subCharge = Math.min(100, att.subCharge + 28);
        }
        if (aId === 'counter' && isCounter) {
          att.subCharge = Math.min(100, att.subCharge + 35);
        }
        if ((dId === 'slugger' || dId === 'ironfist') && isHeavy) {
          def.subCharge = Math.min(100, def.subCharge + 24);
        }

        checkKnockdown();
      }

      /* =========================================================================
       * 7. CINEMATIC ULTIMATE CUTSCENE (ALL 9 STYLES ENHANCED!)
       * ========================================================================= */
      function triggerUltCutscene(att, def, isChronosBarrage = false) {
        sfx.ult(att.style.id);
        att.guaranteedUlt = false;
        def.timeStopTimer = 0;
        def.dodgeLockTimer = 0;
        game.mode = 'cutscene';
        const isHitmanExec = att.style.id === 'hitman';
        const baseUltDmg = isChronosBarrage ? 46 : (isHitmanExec ? 50 : att.style.ultDmg);
        const isExecute = Boolean(isHitmanExec && def.hp / Math.max(1, def.maxHp) < 0.30);
        const totalDmg = isExecute ? Math.round(baseUltDmg * 1.12) : baseUltDmg;
        game.cutscene = {
          att,
          def,
          styleId: att.style.id,
          isChronosBarrage,
          isHitmanExec,
          isExecute,
          totalDmg,
          dealtSoFar: 0,
          barrageTimer: 0,
          barrageCount: 0,
          preHp: def.hp,
          timer: 0,
          duration: isChronosBarrage ? 2.0 : (isHitmanExec ? 1.75 : 1.55),
          hitCount: 0
        };
        if (isChronosBarrage) {
          addPopup('⏳ 時停奧義・高速連打啟動！(2.0s)', W_() * 0.5, H_() * 0.34, '#818cf8', 1.35);
        } else if (isHitmanExec) {
          addPopup('💀🔥 冥界審判・死神降臨處決！', W_() * 0.5, H_() * 0.34, '#c084fc', 1.35);
          if (isExecute) addPopup('☠ 死神斬殺線！處決暴擊 +12%', W_() * 0.5, H_() * 0.40, '#f43f5e', 1.3);
        }
        shake(20, 0.45);
      }

      function updateCutscene(dt) {
        const cs = game.cutscene;
        if (!cs) return;
        cs.timer += dt;

        if (cs.isHitmanExec) {
          if (cs.timer < 1.32) {
            cs.barrageTimer += dt;
            const interval = 0.19;
            while (cs.barrageTimer >= interval && cs.hitCount < 6) {
              cs.barrageTimer -= interval;
              cs.hitCount += 1;
              sfx.barragePunch(cs.hitCount + 2);
              const chip = 3;
              if (cs.def.hp > 1) {
                const actual = Math.min(chip, cs.def.hp - 1);
                cs.def.hp -= actual;
                cs.dealtSoFar += actual;
              }
              cs.def.hurtFlash = 0.08;
              shake(11, 0.1);
              const rx = W_() * 0.5 + (cs.hitCount % 2 === 0 ? -65 : 65);
              const ry = H_() * 0.45 + ((cs.hitCount - 4) * 18);
              addParticles(rx, ry, '#c084fc', 10, 300);
            }
          } else if (cs.hitCount < 8) {
            cs.hitCount = 8;
            const remDmg = Math.max(1, cs.totalDmg - cs.dealtSoFar);
            cs.def.hp = Math.max(0, cs.def.hp - remDmg);
            cs.dealtSoFar += remDmg;
            cs.def.hurtFlash = 0.32;
            sfx.heavy(0.95);
            sfx.guardBreak();
            addImpact(W_() * 0.5, H_() * 0.45, '#fbbf24', 2.4, 'heavy');
            shake(38, 0.62);
            addPopup(`${cs.isExecute ? '☠ 斬殺處決 ' : ''}💀 死神降臨重劈 -${remDmg} (總計 ${cs.totalDmg})!`, W_() * 0.5, H_() * 0.38, '#fbbf24', 1.45);
            addParticles(W_() * 0.5, H_() * 0.46, '#e879f9', 42, 460);
          }
        } else if (cs.isChronosBarrage) {
          if (cs.timer < 1.78) {
            cs.barrageTimer += dt;
            const interval = 0.066;
            while (cs.barrageTimer >= interval && cs.timer < 1.78) {
              cs.barrageTimer -= interval;
              cs.barrageCount += 1;
              sfx.barragePunch(cs.barrageCount);

              const maxChipTotal = Math.max(0, cs.totalDmg - 12);
              if (cs.dealtSoFar < maxChipTotal && cs.def.hp > 1) {
                cs.def.hp = Math.max(1, cs.def.hp - 1);
                cs.dealtSoFar += 1;
              }
              cs.def.hurtFlash = 0.06;
              shake(8, 0.08);
              const rx = W_() * 0.5 + (Math.random() - 0.5) * 120;
              const ry = H_() * 0.46 + (Math.random() - 0.5) * 90;
              addParticles(rx, ry, cs.barrageCount % 2 === 0 ? '#818cf8' : '#facc15', 5, 240);
            }
          } else if (cs.hitCount === 0) {
            cs.hitCount = 1;
            const remDmg = Math.max(1, cs.totalDmg - cs.dealtSoFar);
            cs.def.hp = Math.max(0, cs.def.hp - remDmg);
            cs.dealtSoFar += remDmg;
            cs.def.hurtFlash = 0.32;
            sfx.heavy(1.0);
            sfx.guardBreak();
            addImpact(W_() * 0.5, H_() * 0.45, '#fbbf24', 2.2, 'heavy');
            shake(28, 0.48);
            addPopup(`⏳ 時停崩解・終結爆擊 -${remDmg} (總計 ${cs.totalDmg})!`, W_() * 0.5, H_() * 0.38, '#fbbf24', 1.45);
            addParticles(W_() * 0.5, H_() * 0.46, '#fbbf24', 44, 480);
          }
        } else {
          if (cs.hitCount === 0 && cs.timer >= 0.28) {
            cs.hitCount = 1;
            sfx.jab();
            shake(14, 0.2);
            addParticles(W_() * 0.5, H_() * 0.46, cs.att.style.color, 22, 340);
          } else if (cs.hitCount === 1 && cs.timer >= 0.56) {
            cs.hitCount = 2;
            sfx.counter();
            shake(18, 0.25);
            addParticles(W_() * 0.5, H_() * 0.46, '#ffffff', 26, 380);
          } else if (cs.hitCount === 2 && cs.timer >= 0.88) {
            cs.hitCount = 3;
            const dmg = cs.totalDmg;
            cs.def.hp = Math.max(0, cs.def.hp - dmg);
            cs.def.hurtFlash = 0.30;
            sfx.ultHit(cs.styleId);
            addImpact(W_() * 0.5, H_() * 0.45, (STYLE_FX[cs.styleId] || STYLE_FX.ghost).trail, 2.2, 'heavy');
            shake(28, 0.5);
            const isHawkUlt = cs.styleId === 'hawk';
            addPopup(
              isHawkUlt ? `🦅🩸 狂鷹腥紅血爪奧義 -${dmg}!` : `💥 ${cs.att.style.name}終極奧義 -${dmg}!`,
              W_() * 0.5,
              H_() * 0.40,
              isHawkUlt ? '#f43f5e' : '#fbbf24',
              1.48
            );
            addParticles(W_() * 0.5, H_() * 0.46, isHawkUlt ? '#dc2626' : '#fbbf24', 44, 470);
          }
        }

        if (cs.timer >= cs.duration) {
          if (cs.def.hp > 0) {
            const desiredGray = Math.round(cs.totalDmg * cs.att.style.ultGrayRatio);
            const maxGray = Math.max(0, cs.preHp - cs.def.hp);
            const grant = Math.min(desiredGray, maxGray);
            if (grant > 0) {
              cs.def.grayHp = Math.min(cs.def.maxHp - cs.def.hp, cs.def.grayHp + grant);
              cs.def.grayRegenDelay = GRAY_REGEN_DELAY;
            }
            if (cs.isHitmanExec && cs.def.grayHp > 0) {
              shatterGrayHp(cs.def, cs.isExecute ? 1.0 : 0.50, W_() * 0.5, H_() * 0.42);
            }
          }
          cs.att.state = 'idle';
          cs.att.zPunch = 0;
          cs.att.attackType = null;
          cs.def.state = 'recovery';
          cs.def.stateDuration = 0.40;
          cs.def.stateTimer = 0;
          game.cutscene = null;
          game.mode = 'fight';
          checkKnockdown();
        }
      }

      function checkKnockdown() {
        if (game.mode === 'knockdown' || game.mode === 'gameover') return;
        if (game.player.hp <= 0 || game.ai.hp <= 0) {
          const playerScored = game.ai.hp <= 0;
          const loser = playerScored ? game.ai : game.player;
          loser.state = 'knocked_down';
          loser.isBlocking = false;
          loser.wantsBlock = false;

          if (playerScored) game.playerWins++;
          else game.aiWins++;
          updateHudDots();

          sfx.ko();
          game.koTime = 0;
          showBanner('K.O.!', playerScored ? '漂亮擊倒對手' : '遭到擊倒', '#ef4444');
          shake(22, 0.5);

          if (game.playerWins >= 3 || game.aiWins >= 3) {
            game.mode = 'gameover';
            const won = game.playerWins >= 3;
            const reward = won ? DIFFICULTIES[selDiff()].reward : 150;
            playerProfile.coins += reward;
            refreshCoinsUI();
            setTimeout(() => showResultModal(won, reward), 750);
            return;
          }

          game.mode = 'knockdown';
          game.kdTimer = 0;
          addPopup(playerScored ? '💥 漂亮擊倒對手！準備下一回合...' : '😵 遭到擊倒！準備下一回合...', W_() * 0.5, H_() * 0.44, '#fbbf24', 1.3);
        }
      }

      function resetRoundEntity(f) {
        f.hp = f.maxHp;
        f.grayHp = 0;
        f.grayRegenDelay = 0;
        f.shield = f.maxShield;
        f.stamina = 100;
        f.staminaRefillTimer = 0;
        f.shieldRefillTimer = 0;
        f.stunReason = null;
        f.wantsBlock = false;
        f.isBlocking = false;
        f.blockRaiseTimer = 0;
        f.blockReleaseTimer = 0;
        f.jabLockoutTimer = 0;
        if (f.isChargingHeavy) sfxStopCharge();
        f.isChargingHeavy = false;
        f.isReleasingCharge = false;
        f.isPdChargedHeavy = false;
        f.heavyChargeTime = 0;
        f.heavyChargeRatio = 0;
        f.bufferedAction = null;
        f.bufferTimer = 0;
        f.timeStopTimer = 0;
        f.parryTimer = 0;
        f.frenzyTimer = 0;
        f.phantomTimer = 0;
        f.hawkFrenzy = 0;
        f.hawkDecayDelay = 0;
        f.leanBackOffset = 0;
        f.hyperArmorTimer = 0;
        f.reaperArmorTimer = 0;
        f.exhaustPending = false;
        f.autoSwayCd = 0;
        f.pdWindow = 0;
        f.pdStunTimer = 0;
        f.dodgeLockTimer = 0;
        f.dodgeCdTimer = 0;
        f.guaranteedUlt = false;
        f.guaranteedHeavy = false;
        f.state = 'idle';
        f.stateTimer = 0;
        f.attackType = null;
        f.xOffset = 0;
        f.zPunch = 0;
      }

      /* =========================================================================
       * 8. FIGHTER PHYSICS & AI UPDATE
       * ========================================================================= */
      function updateFighter(f, opp, dt) {
        if (f.staminaRefillTimer > 0) {
          f.staminaRefillTimer = Math.max(0, f.staminaRefillTimer - dt);
          f.stamina = Math.min(100, f.stamina + (100 / 0.15) * dt);
          if (f.staminaRefillTimer === 0) f.stamina = 100;
        }
        if (f.shieldRefillTimer > 0) {
          f.shieldRefillTimer = Math.max(0, f.shieldRefillTimer - dt);
          f.shield = Math.min(f.maxShield, f.shield + (f.maxShield / 0.15) * dt);
          if (f.shieldRefillTimer === 0) f.shield = f.maxShield;
        }

        if (f.timeStopTimer > 0) {
          f.timeStopTimer = Math.max(0, f.timeStopTimer - dt);
          if (f.hurtFlash > 0) f.hurtFlash = Math.max(0, f.hurtFlash - dt);
          return;
        }

        f.bobPhase += dt * (STYLE_FX[f.style.id] ? STYLE_FX[f.style.id].bob : 5.8);
        if (f.hurtFlash > 0) f.hurtFlash = Math.max(0, f.hurtFlash - dt);
        if (f.jabLockoutTimer > 0) f.jabLockoutTimer = Math.max(0, f.jabLockoutTimer - dt);
        if (f.parryTimer > 0) {
          f.parryTimer = Math.max(0, f.parryTimer - dt);
          if (f.parryTimer === 0 && f.style.id === 'counter') {
            f.subCharge = Math.min(100, f.subCharge + 40);
            if (f.isPlayer) {
              addPopup('🎯 彈反架式結束（返還 40% 技能能量）', W_() * 0.5, H_() * 0.56, '#7dd3fc', 0.98);
            }
          }
        }
        if (f.frenzyTimer > 0) f.frenzyTimer = Math.max(0, f.frenzyTimer - dt);
        if (f.phantomTimer > 0) f.phantomTimer = Math.max(0, f.phantomTimer - dt);
        if (f.autoSwayCd > 0) f.autoSwayCd = Math.max(0, f.autoSwayCd - dt);
        if (f.style.id === 'hawk' && f.hawkFrenzy > 0) {
          if (f.hawkDecayDelay > 0) {
            f.hawkDecayDelay = Math.max(0, f.hawkDecayDelay - dt);
          } else {
            f.hawkFrenzy = Math.max(0, f.hawkFrenzy - 4.5 * dt);
          }
        }
        if (f.hyperArmorTimer > 0) f.hyperArmorTimer = Math.max(0, f.hyperArmorTimer - dt);
        if (f.reaperArmorTimer > 0) f.reaperArmorTimer = Math.max(0, f.reaperArmorTimer - dt);
        if (f.pdWindow > 0) f.pdWindow = Math.max(0, f.pdWindow - dt);
        if (f.pdStunTimer > 0) f.pdStunTimer = Math.max(0, f.pdStunTimer - dt);
        if (f.dodgeLockTimer > 0) f.dodgeLockTimer = Math.max(0, f.dodgeLockTimer - dt);
        if (f.dodgeCdTimer > 0) f.dodgeCdTimer = Math.max(0, f.dodgeCdTimer - dt);

        if (f.bufferTimer > 0) {
          f.bufferTimer = Math.max(0, f.bufferTimer - dt);
          if (f.bufferTimer === 0) f.bufferedAction = null;
        }

        if (f.bufferedAction && canAct(f)) {
          const act = f.bufferedAction;
          f.bufferedAction = null;
          f.bufferTimer = 0;
          if (!(act.type === 'jab' && f.jabLockoutTimer > 0)) {
            startAttack(f, act.type, act.isHold);
          }
        }

        if (f.blockRaiseTimer > 0) {
          f.blockRaiseTimer = Math.max(0, f.blockRaiseTimer - dt);
          if (f.blockRaiseTimer === 0 && f.wantsBlock) f.isBlocking = true;
        }
        if (f.blockReleaseTimer > 0) {
          f.blockReleaseTimer = Math.max(0, f.blockReleaseTimer - dt);
        }

        if (f.grayHp > 0 && f.hp > 0) {
          const hStage = getHawkStage(f);
          const delayMult = hStage === 2 ? 0.35 : (hStage === 1 ? 0.60 : 1.0);
          const effectiveDelay = Math.max(0, f.grayRegenDelay - GRAY_REGEN_DELAY * (1 - delayMult));
          if (effectiveDelay > 0) {
            f.grayRegenDelay = Math.max(0, f.grayRegenDelay - dt);
          } else {
            const rateMult = hStage === 2 ? 3.4 : (hStage === 1 ? 2.0 : 1.0);
            const heal = Math.min(f.grayHp, GRAY_REGEN_RATE * rateMult * dt);
            f.grayHp -= heal;
            f.hp = Math.min(f.maxHp, f.hp + heal);
          }
        }

        if ((f.state === 'idle' || f.state === 'recovery') && f.staminaRefillTimer <= 0) {
          const hStage = getHawkStage(f);
          const baseRegen = (f.style.stamRegen || 26) * (hStage === 2 ? 1.30 : (hStage === 1 ? 1.20 : 1.0));
          const regen = (f.isBlocking || f.blockRaiseTimer > 0) ? baseRegen * 0.45 : baseRegen;
          f.stamina = Math.min(100, f.stamina + regen * dt);
        }
        if (!f.isBlocking && f.blockRaiseTimer <= 0 && f.state !== 'stunned' && f.shieldRefillTimer <= 0) {
          f.shield = Math.min(f.maxShield, f.shield + 9.0 * dt);
        }

        if (f.state !== 'dodge') {
          f.xOffset += (0 - f.xOffset) * Math.min(1, dt * 14);
        }
        if (f.state !== 'sway') {
          f.leanBackOffset += (0 - f.leanBackOffset) * Math.min(1, dt * 16);
        }

        if (f.state !== 'idle' && f.state !== 'knocked_down') {
          f.stateTimer += dt;
          const prog = Math.min(1, f.stateTimer / Math.max(0.001, f.stateDuration));

          if (f.state === 'windup') {
            f.zPunch = -0.22 * Math.sin(prog * Math.PI * 0.5);
            if (f.attackType === 'heavy' && f.style.canChargeHeavy && f.isChargingHeavy) {
              f.heavyChargeTime += dt;
              f.heavyChargeRatio = Math.min(1, f.heavyChargeTime / 1.1);
              if (!f.isPlayer && f.heavyChargeTime >= f.aiChargeTarget) {
                releaseHeavyCharge(f);
              } else if (f.heavyChargeTime >= 1.1) {
                releaseHeavyCharge(f);
              }
            } else if (f.stateTimer >= f.stateDuration) {
              sfx.swing(f.style.id, f.attackType, f.heavyChargeRatio || 0);
              f.state = 'active';
              f.stateDuration = f.attackType === 'heavy' ? 0.12 : 0.05;
              f.stateTimer = 0;
            }
          } else if (f.state === 'active') {
            f.zPunch = 1.05 + (f.heavyChargeRatio || 0) * 0.25;
            resolveHit(f, opp);

            if (f.state === 'active' && f.stateTimer >= f.stateDuration) {
              if (f.attackType === 'sub' && f.subHitsLeft > 1) {
                f.subHitsLeft -= 1;
                f.hasDealtHit = false;
                f.incomingSide = (f.style.id === 'hitman' && f.subHitsLeft === 1) ? 1 : -f.incomingSide;
                f.state = 'windup';
                f.stateDuration = f.style.id === 'hitman' ? 0.10 : 0.13;
                f.stateTimer = 0;
                return;
              }
              f.state = 'recovery';
              f.guaranteedUlt = false;
              f.isChargingHeavy = false;
              f.isReleasingCharge = false;
              f.stateDuration = f.attackType === 'heavy' ? 0.28 : 0.09;
              f.stateTimer = 0;
              if (f.exhaustPending) forceExhaust(f);
            }
          } else if (f.state === 'recovery') {
            f.zPunch = Math.max(0, 1 - prog);
            if (f.stateTimer >= f.stateDuration) {
              f.state = 'idle';
              f.attackType = null;
              f.zPunch = 0;
              if (f.wantsBlock && !f.isBlocking && f.blockRaiseTimer <= 0) {
                f.blockRaiseTimer = GUARD_RAISE_TIME;
              }
            }
          } else if (f.state === 'dodge') {
            f.xOffset = f.dodgeDir * Math.sin(prog * Math.PI);
            if (f.stateTimer >= f.stateDuration) {
              const wasPd = f.isPerfectDodge;
              f.state = 'idle';
              f.dodgeDir = 0;
              f.isPerfectDodge = false;
              f.dodgeCdTimer = wasPd ? 0 : (f.style.dodgeCd || 0.45);
              if (f.wantsBlock && !f.isBlocking && f.blockRaiseTimer <= 0) {
                f.blockRaiseTimer = GUARD_RAISE_TIME;
              }
            }
          } else if (f.state === 'sway') {
            f.leanBackOffset = Math.sin(prog * Math.PI);
            if (f.stateTimer >= f.stateDuration) {
              f.state = 'idle';
              f.leanBackOffset = 0;
              f.isPerfectDodge = false;
            }
          } else if (f.state === 'hurt' || f.state === 'stunned') {
            f.zPunch = 0;
            if (f.stateTimer >= f.stateDuration) {
              const reason = f.stunReason;
              f.state = 'idle';
              f.stunReason = null;
              f.pdStunTimer = 0;
              const py = f.isPlayer ? H_() * 0.56 : H_() * 0.34;

              if (reason === 'exhausted' || f.stamina <= 0.5) {
                f.staminaRefillTimer = 0.15;
                addPopup('⚡ 體力瞬間補滿 100%!', W_() * 0.5, py, '#38bdf8', 1.15);
              }
              if (reason === 'guard_break' || f.shield <= 0) {
                f.shieldRefillTimer = 0.15;
                addPopup('🛡️ 護盾完全修復 100%!', W_() * 0.5, py - 18, '#2dd4bf', 1.15);
              }
              if (f.wantsBlock && !f.isBlocking && f.blockRaiseTimer <= 0) {
                f.blockRaiseTimer = GUARD_RAISE_TIME;
              }
            }
          }
        } else {
          f.zPunch = 0;
        }
      }


    ctx.override({ addHawkFrenzy, applyVirtualDamage, canAct, checkKnockdown, getHawkStage, getHeavyCost, getJabCost, isChronosZeroCost, releaseHeavyCharge, resetRoundEntity, resolveHit, setWantsBlock, shatterGrayHp, spendStamina, startAttack, startDodge, startPhantomSway, startSubSkill, startUltimate, triggerPerfectDodge, triggerUltCutscene, updateCutscene, updateFighter });
  };
})();

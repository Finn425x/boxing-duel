/* ai.js — 對手 AI 決策（由 index.html 的 updateAi 原樣搬出）
 * 透過 window.applyAi(ctx) 接收封閉函式內的狀態與動作，並覆寫 updateAi。
 * 所有動作都用 (...a) => fn(...a) 延遲呼叫，因此會自動使用已被 combat.js 接管的版本。 */
(function () {
  'use strict';

  window.applyAi = function (c) {
    const game = c.game;
    const DIFFICULTIES = c.DIFFICULTIES;

    function updateAi(dt) {
      const ai = game.ai;
      const p = game.player;
      const diff = DIFFICULTIES[c.getDiff()];

      if (ai.timeStopTimer > 0 || ai.guaranteedUlt || ai.state === 'stunned' || ai.state === 'knocked_down') return;

      // 反擊窗口：大招滿能量立刻施放
      if (ai.pdWindow > 0 && ai.ult >= 100) {
        c.startUltimate(ai);
        return;
      }

      // 副技能集氣滿
      if (ai.subCharge >= 100 && c.canAct(ai)) {
        c.startSubSkill(ai);
        return;
      }

      // 格擋持續計時
      if (ai.aiBlockTimer > 0) {
        ai.aiBlockTimer -= dt;
        if (ai.aiBlockTimer <= 0) c.setWantsBlock(ai, false);
      }

      // 防守反應：玩家重擊/大招前搖
      if (p.state === 'windup' && !p.guaranteedUlt && !p.isChargingHeavy && c.canAct(ai) && p.stateTimer >= diff.reactionDelay) {
        if (p.attackType === 'heavy' || p.attackType === 'ult') {
          const roll = Math.random();
          if (ai.phantomTimer > 0 && roll < (diff.dodgeChance + 0.25) * dt * 5.0 && ai.dodgeLockTimer <= 0 && ai.stamina >= 12) {
            c.startPhantomSway(ai);
            return;
          } else if (roll < diff.dodgeChance * dt * 4.5 && ai.dodgeLockTimer <= 0 && ai.dodgeCdTimer <= 0 && ai.stamina >= 16) {
            c.startDodge(ai, Math.random() < 0.78 ? p.incomingSide : -p.incomingSide);
            return;
          } else if (ai.phantomTimer <= 0 && roll < (diff.dodgeChance + diff.blockChance) * dt * 4.2 && ai.shield > 18) {
            c.setWantsBlock(ai, true);
            ai.aiBlockTimer = 0.55;
            return;
          }
        }
      }

      // AI 思考計時
      ai.aiThinkTimer -= dt;
      if (ai.aiThinkTimer > 0 || !c.canAct(ai)) return;
      ai.aiThinkTimer = (0.34 + Math.random() * 0.32) / diff.aggro;

      // 大招
      if (ai.ult >= 100 && p.state !== 'dodge') {
        c.startUltimate(ai);
        return;
      }

      // 趁隙猛攻（玩家時停 / 暈眩 / 閃避硬直）
      if (p.timeStopTimer > 0 || p.state === 'stunned' || p.dodgeLockTimer > 0.5) {
        c.setWantsBlock(ai, false);
        c.startAttack(ai, ai.stamina >= c.getHeavyCost(ai) ? 'heavy' : 'jab', Boolean(ai.style.canChargeHeavy));
        return;
      }

      // 體力不足：喘息或舉盾
      if (ai.stamina < 24 && !c.isChronosZeroCost(ai)) {
        if (ai.phantomTimer <= 0 && ai.shield > 22 && Math.random() < 0.45) {
          c.setWantsBlock(ai, true);
          ai.aiBlockTimer = 0.5;
        }
        return;
      }

      // 常規出招：刺拳 / 重拳(可蓄力) / 閃避 / 格擋
      const r = Math.random();
      if (r < 0.55 && ai.jabLockoutTimer <= 0) {
        c.startAttack(ai, 'jab');
      } else if (r < 0.82 && ai.stamina >= c.getHeavyCost(ai) + 4) {
        c.startAttack(ai, 'heavy', Boolean(ai.style.canChargeHeavy));
      } else if (r < 0.92 && ai.dodgeLockTimer <= 0 && ai.dodgeCdTimer <= 0 && ai.stamina >= 18) {
        c.startDodge(ai, Math.random() < 0.5 ? -1 : 1);
      } else if (ai.phantomTimer <= 0 && ai.shield > 20) {
        c.setWantsBlock(ai, true);
        ai.aiBlockTimer = 0.48;
      }
    }

    c.override({ updateAi });
  };
})();

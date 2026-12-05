/* data.js - 流派、技能文字、難度、拳套資料（改數字後存檔，重新整理網頁即生效）
 * 注意：技能的實際效果寫在戰鬥程式裡，改 subDesc / passiveDesc 只會改說明文字。 */
window.GAME_DATA = {
  RARITIES: {
    common:    { label: '普通', color: '#94a3b8', weight: 42 },
    rare:      { label: '稀有', color: '#38bdf8', weight: 28 },
    epic:      { label: '史詩', color: '#c084fc', weight: 18 },
    legendary: { label: '傳說', color: '#fbbf24', weight: 9 },
    mythic:    { label: '神話', color: '#f43f5e', weight: 3 }
  },

  GLOVES_DATA: [
    { id: 'classic_red',   name: '經典紅革拳套',     rarity: 'common',    primary: '#dc2626', trim: '#f8fafc', aura: 'rgba(220,38,38,0.28)' },
    { id: 'azure_bolt',    name: '幽藍閃電拳套',     rarity: 'common',    primary: '#2563eb', trim: '#93c5fd', aura: 'rgba(37,99,235,0.28)' },
    { id: 'emerald_viper', name: '翡翠毒蛇拳套',     rarity: 'rare',      primary: '#059669', trim: '#6ee7b7', aura: 'rgba(16,185,129,0.36)' },
    { id: 'magma_breaker', name: '熔岩裂甲拳套',     rarity: 'rare',      primary: '#ea580c', trim: '#fde047', aura: 'rgba(249,115,22,0.38)' },
    { id: 'amethyst_mist', name: '紫晶幻影拳套',     rarity: 'epic',      primary: '#7e22ce', trim: '#e9d5ff', aura: 'rgba(168,85,247,0.45)' },
    { id: 'frost_zero',    name: '寒霜零度拳套',     rarity: 'epic',      primary: '#0891b2', trim: '#cffafe', aura: 'rgba(34,211,238,0.45)' },
    { id: 'golden_emperor',name: '黃金帝王拳套',     rarity: 'legendary', primary: '#d97706', trim: '#fef08a', aura: 'rgba(251,191,36,0.55)' },
    { id: 'blood_hawk',    name: '血月狂鷹拳套',     rarity: 'legendary', primary: '#9f1239', trim: '#fda4af', aura: 'rgba(244,63,94,0.55)' },
    { id: 'chrono_nebula', name: '時空星雲拳套',     rarity: 'mythic',    primary: '#4338ca', trim: '#38bdf8', aura: 'rgba(129,140,248,0.68)' },
    { id: 'genesis_fang',  name: '創世白牙龍息拳套', rarity: 'mythic',    primary: '#f8fafc', trim: '#f59e0b', aura: 'rgba(253,224,71,0.72)' }
  ],

  STYLES: {
    hitman: {
      id: 'hitman', icon: '⚡', name: '殺手', en: 'Hitman',
      tag: '冥界鐮影・收割', color: '#a855f7', shorts: '#3b0764',
      maxHp: 96, maxShield: 52, jabCost: 10, heavyCost: 22, stamRegen: 29, dodgeCd: 0.42,
      jabWindup: 0.19, heavyWindup: 0.48,
      jabDmg: 9.5, heavyDmg: 15.5, ultDmg: 50,
      jabPermRatio: 0.34, counterPermRatio: 0.58, grayShatter: 0.30, ultGrayRatio: 0.44,
      subName: '死神鐮影・魂魄收割', subDesc: '造成傷害與閃避皆可累積能量；施放 0.6s 抗刺拳姿態（可壓制次拳，但會被重拳打斷），揮出 3 道鐮氣（前兩斬各 5 傷並鎖閃 0.45s，第 3 斬重鐮 10 傷並 65% 粉碎虛血，無吸血），格檔時小幅削盾、破盾暈眩 1.0s',
      passiveDesc: '純技術型刺客：刺拳 0.19s 前搖耗體僅 10，閃避冷卻 0.42s，大招「冥界審判・死神降臨處決」(50 傷)，對手生命低於 30% 時處決暴擊 +12% 並粉碎全部虛血。無任何被動加成（無吸血）'
    },
    slugger: {
      id: 'slugger', icon: '💥', name: '重砲', en: 'Slugger',
      tag: '1.1秒長按蓄力', color: '#ef4444', shorts: '#450a0a',
      maxHp: 112, maxShield: 50, jabCost: 16, heavyCost: 26, stamRegen: 25, dodgeCd: 0.64,
      jabWindup: 0.24, heavyWindup: 0.50, canChargeHeavy: true,
      jabDmg: 9.5, heavyDmg: 15, heavyMaxDmg: 27, ultDmg: 52,
      jabPermRatio: 0.42, counterPermRatio: 0.68, grayShatter: 1.00, ultGrayRatio: 0.40,
      subName: '碎甲核爆轟擊', subDesc: '重擊與受擊充能；霸體轟出重砲並 100% 粉碎對手虛血',
      passiveDesc: '重拳可長按蓄力最多 1.1s（傷害 15→27，完美閃避後瞬間即可蓄力），閃避冷卻 0.64s'
    },
    counter: {
      id: 'counter', icon: '🎯', name: '反擊', en: 'Counter',
      tag: '精準反擊', color: '#38bdf8', shorts: '#0c4a6e',
      maxHp: 100, maxShield: 76, jabCost: 11, heavyCost: 20, stamRegen: 29, dodgeCd: 0.56,
      jabWindup: 0.24, heavyWindup: 0.52,
      jabDmg: 7.5, heavyDmg: 12.5, ultDmg: 44,
      jabPermRatio: 0.38, counterPermRatio: 0.65, grayShatter: 0.50, ultGrayRatio: 0.46,
      subName: '看穿彈反架式', subDesc: '閃避、格檔與反擊充能；開啟 1.45s 彈反姿態，成功彈反造成 28 暴擊＋暈眩鎖閃 1.30s 並回體回盾回大招（未觸發返還 40% 能量）',
      passiveDesc: '最高 76 護盾與高回體(29/s)，閃避冷卻 0.56s，反擊暴擊倍率極高'
    },
    hawk: {
      id: 'hawk', icon: '🦅', name: '狂鷹', en: 'Hawk',
      tag: '狂熱進化・幻影閃避', color: '#dc2626', shorts: '#450a0a',
      maxHp: 104, maxShield: 42, jabCost: 18, heavyCost: 30, stamRegen: 18, dodgeCd: 0.42,
      jabWindup: 0.36, heavyWindup: 0.74,
      jabDmg: 9.0, heavyDmg: 16.0, ultDmg: 48,
      jabPermRatio: 0.38, counterPermRatio: 0.65, grayShatter: 0.70, ultGrayRatio: 0.42,
      subName: '幻影', subDesc: '反擊與閃避充能；開啟後 5 秒內進入後仰狀態：受擊瞬間自動後仰閃避（每 1.2s 一次），按防禦鍵可主動極限後仰（判定窗口加長），時機精準必判完美閃避！',
      passiveDesc: '初始出拳極慢(0.36s/0.74s)，隨打出 COUNTER 累積紅色狂熱條（體力回復偏慢）：55% 進入一階段(攻速1.35x/回血2x/耗體-25%)，85% 進入二階段(攻速1.55x/耗體-35%)；非反擊命中僅得少量怒氣，怒氣衰減快！'
    },
    ghost: {
      id: 'ghost', icon: '👻', name: '幽靈', en: 'Ghost',
      tag: '無影眩暈刺', color: '#10b981', shorts: '#064e3b',
      maxHp: 106, maxShield: 58, jabCost: 11, heavyCost: 20, stamRegen: 28, dodgeCd: 0.38,
      jabWindup: 0.21, heavyWindup: 0.55,
      jabDmg: 8.0, heavyDmg: 12.5, ultDmg: 40,
      jabPermRatio: 0.32, counterPermRatio: 0.56, grayShatter: 0.25, ultGrayRatio: 0.50,
      subName: '無影幽靈刺拳', subDesc: '造成傷害充能；0.11s 無提示刺拳，命中出拳對手算 COUNTER 並延長眩暈',
      passiveDesc: '靈活步法(閃避冷卻 0.38s)，刺拳耗體僅 11、重拳 12.5，附技能抓出拳必觸發 COUNTER'
    },
    chronos: {
      id: 'chronos', icon: '⏳', name: '時間領主', en: 'Chronos',
      tag: '時停無限連打', color: '#818cf8', shorts: '#1e1b4b',
      maxHp: 96, maxShield: 68, jabCost: 11, heavyCost: 20, stamRegen: 30, dodgeCd: 0.36,
      jabWindup: 0.17, heavyWindup: 0.54,
      jabDmg: 7.5, heavyDmg: 12, ultDmg: 38,
      jabPermRatio: 0.30, counterPermRatio: 0.56, grayShatter: 0.00, ultGrayRatio: 0.52,
      subName: '時空暫停領域', subDesc: '僅能透過完美閃避充能(每次+50%)；凍結對手 1.55s 且出拳 0 耗體',
      passiveDesc: '高機動閃避(冷卻 0.36s)、極速刺拳(0.17s)，時停內開大招觸發 2 秒高速連打奧義(46傷害)！'
    },
    ironfist: {
      id: 'ironfist', icon: '🦾', name: '鐵拳', en: 'Iron Fist',
      tag: '音爆重錘', color: '#eab308', shorts: '#422006',
      maxHp: 114, maxShield: 42, jabCost: 17, heavyCost: 30, stamRegen: 24, dodgeCd: 0.72,
      jabWindup: 0.29, heavyWindup: 0.64,
      jabDmg: 10.0, heavyDmg: 18.5, ultDmg: 56,
      jabPermRatio: 0.45, counterPermRatio: 0.70, grayShatter: 1.00, ultGrayRatio: 0.38,
      subName: '帝王霸體重錘', subDesc: '受擊與重拳充能；獲得霸體、回復 45% 自身虛血並轟出重直拳',
      passiveDesc: '全場最高基礎重拳(18.5)與大招(56)傷害，重裝步法閃避冷卻 0.72s，100% 粉碎虛血'
    },
    handslow: {
      id: 'handslow', icon: '💨', name: '低手位', en: 'Hands Low',
      tag: '極速低耗', color: '#ec4899', shorts: '#500724',
      maxHp: 96, maxShield: 45, jabCost: 9, heavyCost: 16, stamRegen: 32, dodgeCd: 0.30,
      jabWindup: 0.15, heavyWindup: 0.53,
      jabDmg: 7.5, heavyDmg: 11.5, ultDmg: 36,
      jabPermRatio: 0.28, counterPermRatio: 0.54, grayShatter: 0.00, ultGrayRatio: 0.55,
      subName: '音速盲點突襲', subDesc: '閃避與刺拳充能；突進刺拳回復 35 體力並鎖定對手閃避 0.85s',
      passiveDesc: '低防護自由風格：閃避冷卻僅 0.30s、刺拳 0.15s 極速且耗體僅 9，體力回復 32/s'
    },
    wolf: {
      id: 'wolf', icon: '🐺', name: '白牙野狼', en: 'White Fang',
      tag: '雙顎咬合', color: '#e2e8f0', shorts: '#1e293b',
      maxHp: 104, maxShield: 54, jabCost: 14, heavyCost: 24, stamRegen: 26, dodgeCd: 0.44,
      jabWindup: 0.25, heavyWindup: 0.55,
      jabDmg: 8.5, heavyDmg: 14.5, ultDmg: 48,
      jabPermRatio: 0.38, counterPermRatio: 0.62, grayShatter: 0.80, ultGrayRatio: 0.42,
      subName: '白牙雙顎連擊', subDesc: '重拳與破盾充能；高低雙顎快速二連重擊並粉碎 80% 虛血',
      passiveDesc: '反架右手前刺，閃避冷卻 0.44s，重拳 14.5 粉碎 80% 虛血'
    }
  },

  DIFFICULTIES: {
    easy:   { label: '簡單', reactionDelay: 0.45, dodgeChance: 0.22, blockChance: 0.32, aggro: 0.55, reward: 650 },
    normal: { label: '普通', reactionDelay: 0.30, dodgeChance: 0.42, blockChance: 0.48, aggro: 0.78, reward: 800 },
    hard:   { label: '困難', reactionDelay: 0.19, dodgeChance: 0.62, blockChance: 0.62, aggro: 0.96, reward: 950 }
  },
};

/* 以下請勿修改：把上面的資料安全覆蓋到遊戲裡（不重新宣告任何變數） */
window.applyGameData = function (game) {
  try {
    var d = window.GAME_DATA;
    ['RARITIES', 'STYLES', 'DIFFICULTIES'].forEach(function (name) {
      Object.keys(d[name] || {}).forEach(function (key) {
        if (game[name][key]) Object.assign(game[name][key], d[name][key]);
        else game[name][key] = Object.assign({}, d[name][key]);
      });
    });
    if (d.GLOVES_DATA && d.GLOVES_DATA.length) {
      game.GLOVES_DATA.splice.apply(game.GLOVES_DATA, [0, game.GLOVES_DATA.length].concat(d.GLOVES_DATA));
    }
    console.log('data.js 已套用');
  } catch (err) {
    console.error('data.js 套用失敗，沿用原數值：', err);
  }
};

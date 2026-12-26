// 8.0「归途」数值与 buff 总闸（单一事实源，纯函数、无依赖）。
//
// 8.0 变更摘要：
//   - 剧情与伙伴营地回归：COMBAT_ONLY = false、STORY_ENABLED = true、PARTNER_CAMP_ONLY = true（伙伴只在营地里交谈，不参战、不助力、不三段跳）；
//   - 遭遇战封锁（7.0 ARENA_LOCKS）关闭：改为「路段（Segment）」持续推进——穿越路段即陆续出现该段敌人，不封锁走位；
//   - 终章枯寂改为「三位守护者连战」（寂影 → 黯潮 → 枯寂），各自独立生命与出招节奏；
//   - 难度曲线：关卡 1.00 → 1.70（终章上调到 1.70，试炼 Lv.5 时 2.975 仍 ≤ 3.0），路段威胁系数 1.00 → 1.16，三段相乘后统一夹到硬上限。
//
// 9.1「心火」变更摘要：
//   - 营地祝福（CAMP_BLESSING = true）：与营地伙伴互动（首次相遇或闲聊）后，本关获得该伙伴的「助力」作为营地祝福
//     （苔苔·生命之叶 / 霜霜·霜晶庇护 / 焰焰·余烬援护 / 云云·风之托举），只在本关生效、离关即清；
//     伙伴仍然不出战、不入队（PARTNER_CAMP_ONLY 保持 true），基础二段跳上限仍为 2（只有云云的营地祝福让本关多一段跳跃）。
//
// 设计约束（防止数值崩坏）：
//   1. 敌人生命 = 基础生命 × 关卡曲线 × 试炼倍率(1 + 0.15 × tier) × 路段系数(1 + 0.04 × (tier - 1))，总倍率硬上限 3.0；
//   2. Boss 单只生命上限 120，终章三位守护者合计上限 270；精英上限 24，小怪上限 20；
//   3. 精英只按固定倍率（2.2 倍生命 / 1.12 倍移速 / 0.86 倍冷却 / 3 倍掉落）强化，不随机、不与其它乘区叠加；
//   4. 玩家侧没有战斗伙伴（不出战、不入队）；生存来自原生生命、果实、检查点、Boss 击破 +1、路段肃清掉落与商店纯收藏品；
//      9.1 起与营地伙伴互动后本关可获得其营地祝福（复用原有助力冷却：治疗 / 庇护 / 余烬援护 / 风之托举），数值不变；
//   5. 试炼奖励倍率（金币，不影响战斗）由 Progression.tierRewardMul 管理。
export const COMBAT_ONLY = false;
export const STORY_ENABLED = true;
/** 伙伴只出现在关卡的「伙伴营地」平台上，负责对话与收录；不出战、不入队。 */
export const PARTNER_CAMP_ONLY = true;
/** 9.1：与营地伙伴互动后，本关获得该伙伴的「营地祝福」（其助力在本关生效；只在本关、重开或换关即清）。 */
export const CAMP_BLESSING = true;
/** 7.0 的遭遇战封锁关闭（保留 CombatWaves.js 与旧代码以便回退）。 */
export const ARENA_LOCKS = false;
/** 终章守护者连战人数。 */
export const FINAL_BOSS_COUNT = 3;

export const LEVEL_ORDER = Object.freeze(['forest', 'ice', 'volcano', 'sky', 'genesis']);

/** 关卡生命曲线：第 1 关为基准，逐关 +15%，终章为最高难度上调到 1.70。 */
export const LEVEL_HP_MUL = Object.freeze({
  forest: 1.0,
  ice: 1.15,
  volcano: 1.3,
  sky: 1.45,
  genesis: 1.7,
});

/** 试炼（通关后重玩）每级 +15% 敌人生命，最高 Lv.5（1.75 倍）。 */
export const TRIAL_HP_STEP = 0.15;
export const MAX_TRIAL_TIER = 5;
/** 关卡曲线 × 试炼倍率 × 路段系数 的硬上限。 */
export const MAX_TOTAL_HP_MUL = 3.0;
/** 路段威胁等级 1..5：每升 1 级 +4%，满级 1.16。 */
export const SEGMENT_HP_STEP = 0.04;
export const MAX_SEGMENT_TIER = 5;
export const MAX_SEGMENT_MUL = 1.16;
/** 单个 Boss 生命上限。 */
export const MAX_BOSS_HP = 120;
/** 终章三位守护者合计生命上限。 */
export const MAX_BOSS_TOTAL_HP = 270;
/** 单个小怪生命上限。 */
export const MAX_MOB_HP = 20;
/** 单个精英生命上限。 */
export const MAX_ELITE_HP = 24;

/** 精英强化个体：固定倍率，不与任何其他乘区叠加。 */
export const ELITE = Object.freeze({
  hpMul: 2.2,
  speedMul: 1.12,
  cooldownMul: 0.86,
  dropMul: 3,
});

/** 终章三位守护者：基础生命与身份（显示名 / 台词代号）。 */
export const FINAL_BOSSES = Object.freeze([
  Object.freeze({ tier: 1, key: 'shade', name: '回响守卫 · 寂影', baseHp: 24, en: 'ECHO WARDEN' }),
  Object.freeze({ tier: 2, key: 'eclipse', name: '枯蚀使徒 · 黯潮', baseHp: 30, en: 'ECLIPSE HERALD' }),
  Object.freeze({ tier: 3, key: 'wither', name: '枯寂 · THE WITHERING', baseHp: 36, en: 'THE WITHERING' }),
]);

/** 路段（替代遭遇战封锁）：突破奖励与节奏参数。 */
export const SEGMENT = Object.freeze({
  clearXpBase: 10,
  clearXpPerTier: 4,
  clearCoinsBase: 1,
  clearCoinsPerTier: 1,
  killXp: 6,
});

/** 7.0 遭遇战参数（已停用，仅保留旧字段供调试面板与回退参考）。 */
export const ARENA = Object.freeze({
  telegraph: 0.9,
  gap: 0.8,
  clearHeal: 1,
  clearCoinsBase: 6,
  clearCoinsPerLevel: 2,
  lockMargin: 0,
});

/** 玩家基础二段跳上限固定为 2（9.1 起只有「云云 · 风之托举」营地祝福能让本关临时多一段跳跃）。 */
export const MAX_JUMPS = 2;
/** 伙伴营地交互半径（玩家与伙伴的水平距离）。 */
export const CAMP_TALK_RANGE = 74;

/** 玩家数值只来自进化与金币升级（Progression.getPlayerMods），这里给出上限用于自检。 */
export const PLAYER_CAP = Object.freeze({
  maxHpCap: 7, // 5 + 生命强化 Lv.2
  fireDamageCap: 4, // 2 + 吐息强化 Lv.2
  dashCooldownMin: 0.67, // 1.0 × 0.82²
  attackDamage: 2,
});

function clamp(n, min, max) {
  return Math.min(Math.max(n, min), max);
}

export function round2(n) {
  return Math.round(n * 100) / 100;
}

export function levelHpMul(levelId) {
  return LEVEL_HP_MUL[levelId] ?? 1;
}

/** 试炼生命倍率（仅敌人生命，不影响玩家与奖励）。 */
export function trialHpMul(tier) {
  return round2(1 + TRIAL_HP_STEP * clamp(Number(tier) || 0, 0, MAX_TRIAL_TIER));
}

/** 路段威胁系数（1.00 → 1.16）。 */
export function segmentMul(tier) {
  return round2(1 + SEGMENT_HP_STEP * (clamp(Math.round(Number(tier) || 1), 1, MAX_SEGMENT_TIER) - 1));
}

/** 关卡基础倍率 = 关卡曲线 × 试炼倍率，夹到 MAX_TOTAL_HP_MUL。 */
export function enemyHpMul(levelId, tier = 0) {
  return Math.min(MAX_TOTAL_HP_MUL, round2(levelHpMul(levelId) * trialHpMul(tier)));
}

/** 路段敌人的总倍率 = 关卡曲线 × 试炼倍率 × 路段系数，夹到 MAX_TOTAL_HP_MUL。 */
export function segmentHpMul(levelId, trialTier = 0, segTier = 1) {
  return Math.min(MAX_TOTAL_HP_MUL, round2(levelHpMul(levelId) * trialHpMul(trialTier) * segmentMul(segTier)));
}

export function finalBossDef(tier) {
  return FINAL_BOSSES[clamp(Math.round(Number(tier) || 1), 1, FINAL_BOSS_COUNT) - 1];
}

/** 终章第 tier 位守护者的基础生命。 */
export function finalBossBaseHp(tier) {
  return finalBossDef(tier).baseHp;
}

/** 终章第 tier 位守护者的实际生命（基础 × 倍率，夹到 MAX_BOSS_HP）。 */
export function finalBossHp(tier, hpMul) {
  return scaleEnemyHp(finalBossBaseHp(tier), hpMul, { boss: true });
}

/**
 * 计算一只敌人的实际生命：基础 × 总倍率（× 精英 2.2），再夹到对应上限。
 * 关卡初始敌人 / 路段敌人 / Boss 都必须走这里（Enemy 生成处统一调用）。
 */
export function scaleEnemyHp(baseHp, hpMul, { elite = false, boss = false } = {}) {
  const base = Math.max(1, Number(baseHp) || 1);
  const mul = Math.max(0.25, Number(hpMul) || 1);
  const raw = base * mul * (elite ? ELITE.hpMul : 1);
  const cap = boss ? MAX_BOSS_HP : elite ? MAX_ELITE_HP : MAX_MOB_HP;
  return Math.max(1, Math.min(cap, Math.round(raw)));
}

/** 路段肃清奖励：金币 = 1 + 路段威胁等级（1 → 6 枚）。 */
export function segmentClearCoins(tier) {
  const t = clamp(Math.round(Number(tier) || 1), 1, MAX_SEGMENT_TIER);
  return SEGMENT.clearCoinsBase + SEGMENT.clearCoinsPerTier * t;
}

/** 路段肃清经验：10 + 4 × 威胁等级。 */
export function segmentClearXp(tier) {
  const t = clamp(Math.round(Number(tier) || 1), 1, MAX_SEGMENT_TIER);
  return SEGMENT.clearXpBase + SEGMENT.clearXpPerTier * t;
}

/** 7.0 遭遇战奖励（停用后仅保留函数避免旧引用报错）。 */
export function arenaClearCoins(levelId) {
  const idx = Math.max(0, LEVEL_ORDER.indexOf(levelId));
  return ARENA.clearCoinsBase + ARENA.clearCoinsPerLevel * idx;
}

/**
 * 自检：返回不变量问题列表（空数组 = 通过）。供自动化测试与发版前核对使用。
 */
export function checkBalanceInvariants() {
  const issues = [];
  const levels = LEVEL_ORDER;
  // 关卡曲线必须严格递增
  for (let i = 1; i < levels.length; i += 1) {
    if (!(levelHpMul(levels[i]) > levelHpMul(levels[i - 1]))) issues.push(`关卡生命曲线未递增：${levels[i]}`);
  }
  for (const id of levels) {
    for (let tier = 0; tier <= MAX_TRIAL_TIER; tier += 1) {
      const mul = enemyHpMul(id, tier);
      if (mul > MAX_TOTAL_HP_MUL + 1e-9) issues.push(`总倍率越界：${id} Lv.${tier} = ${mul}`);
      const bossHp = scaleEnemyHp(40, mul, { boss: true });
      if (bossHp > MAX_BOSS_HP) issues.push(`Boss 生命越界：${id} Lv.${tier}`);
      for (let st = 1; st <= MAX_SEGMENT_TIER; st += 1) {
        const sm = segmentHpMul(id, tier, st);
        if (sm > MAX_TOTAL_HP_MUL + 1e-9) issues.push(`路段倍率越界：${id} Lv.${tier} 段${st} = ${sm}`);
        if (sm + 1e-9 < mul) issues.push(`路段倍率应不低于关卡基础倍率：${id} Lv.${tier} 段${st}`);
      }
    }
    if (Math.abs(enemyHpMul(id, 0) - levelHpMul(id)) > 1e-9) issues.push(`Lv.0 倍率应等于关卡曲线：${id}`);
    if (enemyHpMul(id, MAX_TRIAL_TIER + 5) !== enemyHpMul(id, MAX_TRIAL_TIER)) issues.push(`试炼等级未封顶：${id}`);
  }
  // 越界输入必须被夹住
  if (scaleEnemyHp(9999, 99, { boss: true }) !== MAX_BOSS_HP) issues.push('Boss 生命上限未生效');
  if (scaleEnemyHp(9999, 99, { elite: true }) !== MAX_ELITE_HP) issues.push('精英生命上限未生效');
  if (scaleEnemyHp(9999, 99) !== MAX_MOB_HP) issues.push('小怪生命上限未生效');
  // 终章三守护者：每一位 ≤ MAX_BOSS_HP，合计 ≤ MAX_BOSS_TOTAL_HP（按最坏倍率校验）
  const worstMul = Math.min(MAX_TOTAL_HP_MUL, round2(LEVEL_HP_MUL.genesis * trialHpMul(MAX_TRIAL_TIER)));
  let sum = 0;
  for (let t = 1; t <= FINAL_BOSS_COUNT; t += 1) {
    const hp = finalBossHp(t, worstMul);
    sum += hp;
    if (hp > MAX_BOSS_HP) issues.push(`终章守护者生命越界：第 ${t} 位 = ${hp}`);
    // 基础生命必须严格递增
    if (t > 1 && !(finalBossBaseHp(t) > finalBossBaseHp(t - 1))) issues.push(`终章守护者基础生命未递增：第 ${t} 位`);
  }
  if (sum > MAX_BOSS_TOTAL_HP) issues.push(`终章守护者合计生命越界：${sum} > ${MAX_BOSS_TOTAL_HP}`);
  if (!(MAX_SEGMENT_MUL >= segmentMul(MAX_SEGMENT_TIER))) issues.push('路段系数上限未生效');
  // 路段奖励线性递增
  for (let t = 2; t <= MAX_SEGMENT_TIER; t += 1) {
    if (segmentClearCoins(t) <= segmentClearCoins(t - 1)) issues.push(`路段金币未递增：${t}`);
    if (segmentClearXp(t) <= segmentClearXp(t - 1)) issues.push(`路段经验未递增：${t}`);
  }
  return issues;
}

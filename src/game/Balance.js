// 7.0「纯战斗」数值与 buff 总闸（单一事实源，纯函数、无依赖）。
//
// 设计约束（防止数值崩坏）：
//   1. 敌人生命 = 基础生命 × 关卡曲线(1.00 → 1.60) × 试炼倍率(1 + 0.15 × tier)，三段相乘后再夹到硬上限 3.0 倍；
//   2. Boss 单只生命上限 120，小怪上限 20，精英上限 24 —— 任何组合都不得超过；
//   3. 精英只出现在遭遇战（CombatWaves.js）定义的最后一波，倍率固定 2.2 倍生命 / 1.12 倍移速 / 0.86 倍冷却，不随机、不叠加；
//   4. 玩家侧不再有伙伴治疗 / 护盾 / 余烬援护 / 三段跳；生存只来自原生生命、果实、检查点、Boss 击破 +1 与遭遇战突破 +1；
//   5. 试炼奖励倍率（金币，不影响战斗）仍由 Progression.tierRewardMul 管理。
export const COMBAT_ONLY = true;

export const LEVEL_ORDER = Object.freeze(['forest', 'ice', 'volcano', 'sky', 'genesis']);

/** 关卡生命曲线：第 1 关为基准，逐关 +15%。 */
export const LEVEL_HP_MUL = Object.freeze({
  forest: 1.0,
  ice: 1.15,
  volcano: 1.3,
  sky: 1.45,
  genesis: 1.6,
});

/** 试炼（通关后重玩）每级 +15% 敌人生命，最高 Lv.5（1.75 倍）。 */
export const TRIAL_HP_STEP = 0.15;
export const MAX_TRIAL_TIER = 5;
/** 关卡曲线 × 试炼倍率 的硬上限。 */
export const MAX_TOTAL_HP_MUL = 3.0;
/** 单个 Boss 生命上限。 */
export const MAX_BOSS_HP = 120;
/** 单个小怪生命上限。 */
export const MAX_MOB_HP = 20;
/** 单个精英生命上限。 */
export const MAX_ELITE_HP = 24;

/** 精英强化个体：只在遭遇战最后一波出现，固定倍率，不与任何其他乘区叠加。 */
export const ELITE = Object.freeze({
  hpMul: 2.2,
  speedMul: 1.12,
  cooldownMul: 0.86,
  dropMul: 3,
});

/** 遭遇战（延长关卡时长的主要手段）。 */
export const ARENA = Object.freeze({
  telegraph: 0.9, // 封锁与预警时间
  gap: 0.8, // 波次间隔
  clearHeal: 1, // 每场遭遇战突破回复 1 点生命（上限 = 生命上限）
  clearCoinsBase: 6,
  clearCoinsPerLevel: 2,
  lockMargin: 0,
});

/** 玩家二段跳上限固定为 2（伙伴「风之托举」已移除）。 */
export const MAX_JUMPS = 2;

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

/** 敌人总生命倍率 = 关卡曲线 × 试炼倍率，夹到 MAX_TOTAL_HP_MUL。 */
export function enemyHpMul(levelId, tier = 0) {
  return Math.min(MAX_TOTAL_HP_MUL, round2(levelHpMul(levelId) * trialHpMul(tier)));
}

/**
 * 计算一只敌人的实际生命：基础 × 总倍率（× 精英 2.2），再夹到对应上限。
 * 所有生成敌人的地方（关卡初始敌人 / Boss / 遭遇战）都必须走这里。
 */
export function scaleEnemyHp(baseHp, hpMul, { elite = false, boss = false } = {}) {
  const base = Math.max(1, Number(baseHp) || 1);
  const mul = Math.max(0.25, Number(hpMul) || 1);
  const raw = base * mul * (elite ? ELITE.hpMul : 1);
  const cap = boss ? MAX_BOSS_HP : elite ? MAX_ELITE_HP : MAX_MOB_HP;
  return Math.max(1, Math.min(cap, Math.round(raw)));
}

/** 每场遭遇战突破奖励金币：第 1 关 6，逐关 +2。 */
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
    }
    if (Math.abs(enemyHpMul(id, 0) - levelHpMul(id)) > 1e-9) issues.push(`Lv.0 倍率应等于关卡曲线：${id}`);
    if (enemyHpMul(id, MAX_TRIAL_TIER + 5) !== enemyHpMul(id, MAX_TRIAL_TIER)) issues.push(`试炼等级未封顶：${id}`);
  }
  // 越界输入必须被夹住
  if (scaleEnemyHp(9999, 99, { boss: true }) !== MAX_BOSS_HP) issues.push('Boss 生命上限未生效');
  if (scaleEnemyHp(9999, 99, { elite: true }) !== MAX_ELITE_HP) issues.push('精英生命上限未生效');
  if (scaleEnemyHp(9999, 99) !== MAX_MOB_HP) issues.push('小怪生命上限未生效');
  // 价格/奖励不随倍率变化：遭遇战金币只随关卡序号线性增长
  for (let i = 1; i < levels.length; i += 1) {
    if (arenaClearCoins(levels[i]) <= arenaClearCoins(levels[i - 1])) issues.push(`遭遇战金币未递增：${levels[i]}`);
  }
  return issues;
}

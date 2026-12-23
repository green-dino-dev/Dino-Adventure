// 连续冒险成长系统：世界路线、关卡解锁、星级、恐龙进化、技能与金币经济。
// 纯数据 + 纯函数，不依赖 DOM / Canvas，方便测试与后续扩展。

export const MAX_EVO = 3;

/** 四个冒险世界（长期方向）。未完成的世界如实标记为 wip，不伪造可玩内容。 */
export const WORLDS = Object.freeze([
  {
    id: 'forest',
    order: 1,
    chapter: '第一章',
    name: '微光森林',
    en: 'GLIMMER FOREST',
    desc: '穿过阳光森林、蘑菇山谷与古老遗迹，击败遗迹守卫·苔藓巨像。',
    levelId: 'forest',
    status: 'ready',
    tint: '#63cf5c',
    unlock: null,
  },
  {
    id: 'ice',
    order: 2,
    chapter: '第二章',
    name: '冰雪洞穴',
    en: 'FROST CAVERN',
    desc: '在会打滑的冰面上稳住脚步，躲开冰柱与冰霜哨兵，击败冰霜巨兽。',
    levelId: 'ice',
    status: 'ready',
    tint: '#5fc8f0',
    unlock: { type: 'level', levelId: 'forest', text: '通关微光森林后解锁' },
  },
  {
    id: 'volcano',
    order: 3,
    chapter: '第三章',
    name: '远古火山',
    en: 'EMBER VOLCANO',
    desc: '穿越熔岩裂谷与烈焰喷口，躲开落石与火灵，在火山口击败熔岩巨龙。',
    levelId: 'volcano',
    status: 'ready',
    tint: '#ff8a4c',
    unlock: { type: 'level', levelId: 'ice', text: '通关冰雪洞穴后解锁' },
  },
  {
    id: 'sky',
    order: 4,
    chapter: '第四章',
    name: '天空遗迹',
    en: 'SKY RUINS',
    desc: '浮空平台、风场与高空跳跃，天空守卫守护着失落的遗迹。',
    levelId: null,
    status: 'wip',
    tint: '#c9a0ff',
    unlock: { type: 'wip', text: '开发中 · 通关远古火山后开放' },
  },
]);

export function getWorldDef(worldId) {
  return WORLDS.find((w) => w.id === worldId) || null;
}

export function getWorldByLevel(levelId) {
  return WORLDS.find((w) => w.levelId === levelId) || null;
}

// ------------------------------------------------------------------ 进度判定

export function isLevelCleared(save, levelId) {
  if (!save || !levelId) return false;
  if (levelId === 'forest') {
    return Boolean(save.best) || save.levels?.forest?.cleared === true;
  }
  const rec = save.levels?.[levelId];
  return Boolean(rec && rec.cleared === true);
}

export function getLevelStars(save, levelId) {
  if (!save || !levelId || !isLevelCleared(save, levelId)) return 0;
  if (levelId === 'forest' && save.best) {
    return Math.max(1, Math.min(3, Math.round(Number(save.levels?.forest?.stars) || 1)));
  }
  return Math.max(1, Math.min(3, Math.round(Number(save.levels?.[levelId]?.stars) || 1)));
}

export function getBestRecord(save, levelId) {
  if (!save) return null;
  if (levelId === 'forest') return save.best || save.levels?.forest?.best || null;
  return save.levels?.[levelId]?.best || null;
}

export function isWorldUnlocked(save, worldId) {
  const world = getWorldDef(worldId);
  if (!world || world.status !== 'ready' || !world.levelId) return false;
  if (world.id === 'forest') return true;
  if (world.id === 'ice') {
    // 顺序解锁：先通关第一章；同时兼容 2.0 老存档（曾在冰洞游玩/通关）
    const legacyIce = Boolean(save?.levels?.ice?.cleared) || Boolean(save?.levels?.ice?.best);
    return isLevelCleared(save, 'forest') || legacyIce;
  }
  if (world.id === 'volcano') return isLevelCleared(save, 'ice');
  return false;
}

export function isLevelUnlocked(save, levelId) {
  const world = getWorldByLevel(levelId);
  if (!world) return false;
  return isWorldUnlocked(save, world.id);
}

/** 首页「开始冒险」与继续冒险的默认目标关卡：按顺序推进，全部通关后停留在最后一关。 */
export function currentAdventureLevel(save) {
  if (!isLevelCleared(save, 'forest')) return 'forest';
  if (!isLevelCleared(save, 'ice')) return 'ice';
  if (!isLevelCleared(save, 'volcano')) return 'volcano';
  return 'volcano';
}

export function nextLevelId(levelId) {
  if (levelId === 'forest') return 'ice';
  if (levelId === 'ice') return 'volcano';
  return null;
}

export function unlockedLevelIds(save) {
  return ['forest', 'ice', 'volcano'].filter((id) => isLevelUnlocked(save, id));
}

// ------------------------------------------------------------------ 进化与技能

export const EVOLUTIONS = Object.freeze([
  {
    level: 1,
    id: 'hatchling',
    name: '幼龙豆豆',
    en: 'HATCHLING',
    desc: '刚踏上冒险的小恐龙，勇敢又好奇。',
    cost: 0,
    requires: null,
    unlockSkill: null,
    perk: '掌握二段跳、冲刺与火焰吐息。',
    palette: { body: '#5fcf5a', spike: '#ffb84d' },
  },
  {
    level: 2,
    id: 'wyvern',
    name: '翼影龙',
    en: 'WIND WYVERN',
    desc: '长出风之翼膜，背刺染上天空的青色，能在空中滑翔。',
    cost: 120,
    requires: { levelId: 'forest', text: '通关第一章「微光森林」' },
    unlockSkill: 'glide',
    perk: '解锁「滑翔」：空中长按跳跃键缓缓滑翔，跨越宽阔地形与高台；背刺与体色进化为羽青色。',
    palette: { body: '#4fd39a', spike: '#7fe3ff' },
  },
  {
    level: 3,
    id: 'frostflare',
    name: '霜焰龙',
    en: 'FROSTFLARE',
    desc: '霜晶与火焰在体内共鸣，尾焰与吐息化作冰蓝外焰、金色焰心，可唤出能量护盾。',
    cost: 300,
    requires: { levelId: 'ice', text: '通关第二章「冰雪洞穴」' },
    unlockSkill: 'shield',
    perk: '解锁「能量护盾」：按 L（触屏护盾键）展开护盾吸收一次伤害，冷却 12 秒；体色进化为霜青色，翼膜凝冰、金刺覆霜、尾焰燃起冰蓝外焰与金色焰心，吐息化为霜焰弹。',
    palette: { body: '#3fb7c9', spike: '#ffd166' },
  },
]);

export function getEvolution(level) {
  return EVOLUTIONS.find((e) => e.level === level) || EVOLUTIONS[0];
}

export function getNextEvolution(save) {
  const cur = Math.min(MAX_EVO, Math.max(1, Math.round(Number(save?.evo) || 1)));
  if (cur >= MAX_EVO) return null;
  return getEvolution(cur + 1);
}

export const SKILLS = Object.freeze([
  {
    id: 'doubleJump',
    name: '二段跳',
    key: '空格 ×2',
    desc: '空中再次跳跃，进入更高平台与隐藏区域。',
    unlockEvo: 1,
  },
  {
    id: 'dash',
    name: '冲刺',
    key: 'Shift',
    desc: '朝面朝方向快速冲刺，冲刺中短暂无敌；可穿过攻击与冰晶弹。',
    unlockEvo: 1,
  },
  {
    id: 'fire',
    name: '火焰吐息',
    key: 'K',
    desc: '发射火球远程攻击敌人，也能融化冰雪洞穴的冰块。',
    unlockEvo: 1,
  },
  {
    id: 'glide',
    name: '滑翔',
    key: '空中长按跳跃',
    desc: '下降速度大幅减慢，可跨越宽阔地形、抵达高处的隐藏金币。',
    unlockEvo: 2,
  },
  {
    id: 'shield',
    name: '能量护盾',
    key: 'L',
    desc: '展开能量护盾吸收一次伤害，持续 3 秒，冷却 12 秒。',
    unlockEvo: 3,
  },
]);

export function isSkillUnlocked(save, skillId) {
  const skill = SKILLS.find((s) => s.id === skillId);
  if (!skill) return false;
  return (Number(save?.evo) || 1) >= skill.unlockEvo;
}

/** 金币升级项：只强化数值，不替代核心挑战。 */
export const UPGRADES = Object.freeze([
  {
    id: 'vitality',
    name: '生命强化',
    desc: '最大生命 +1 / 级',
    max: 2,
    costs: [60, 120],
    effect: (lv) => `最大生命 ${5 + lv}`,
  },
  {
    id: 'dash',
    name: '冲刺精通',
    desc: '冲刺冷却 -18% / 级',
    max: 2,
    costs: [50, 100],
    effect: (lv) => `冲刺冷却 ${(1.0 * Math.pow(0.82, lv)).toFixed(2)}s`,
  },
  {
    id: 'breath',
    name: '吐息强化',
    desc: '火焰吐息伤害 +1 / 级',
    max: 2,
    costs: [50, 100],
    effect: (lv) => `吐息伤害 ${2 + lv}`,
  },
]);

export function getUpgradeDef(id) {
  return UPGRADES.find((u) => u.id === id) || null;
}

export function getUpgradeLevel(save, id) {
  const def = getUpgradeDef(id);
  if (!def) return 0;
  const lv = Math.round(Number(save?.upgrades?.[id]) || 0);
  return Math.min(def.max, Math.max(0, lv));
}

export function getUpgradeCost(save, id) {
  const def = getUpgradeDef(id);
  if (!def) return null;
  const lv = getUpgradeLevel(save, id);
  if (lv >= def.max) return null;
  return def.costs[lv];
}

function sanitizeWallet(save) {
  const n = Number(save?.wallet);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}

export function buyUpgrade(save, id) {
  const def = getUpgradeDef(id);
  if (!def) return { ok: false, reason: '没有这个升级项' };
  const lv = getUpgradeLevel(save, id);
  if (lv >= def.max) return { ok: false, reason: '已经满级' };
  const cost = def.costs[lv];
  if (sanitizeWallet(save) < cost) return { ok: false, reason: `金币不足（需要 ${cost}）` };
  save.wallet = sanitizeWallet(save) - cost;
  save.upgrades = { ...(save.upgrades || {}), [id]: lv + 1 };
  return { ok: true, cost, level: lv + 1 };
}

export function evolveDino(save) {
  const next = getNextEvolution(save);
  if (!next) return { ok: false, reason: '已经达到最高进化' };
  if (next.requires && !isLevelCleared(save, next.requires.levelId)) {
    return { ok: false, reason: `进化条件未满足：${next.requires.text}` };
  }
  if (sanitizeWallet(save) < next.cost) return { ok: false, reason: `金币不足（需要 ${next.cost}）` };
  save.wallet = sanitizeWallet(save) - next.cost;
  save.evo = next.level;
  return { ok: true, cost: next.cost, level: next.level, evo: next };
}

/** 由存档推导出的玩家能力（升级与进化的真实效果都从这里生效）。 */
export function getPlayerMods(save) {
  const evo = Math.min(MAX_EVO, Math.max(1, Math.round(Number(save?.evo) || 1)));
  const vitality = getUpgradeLevel(save, 'vitality');
  const dashLv = getUpgradeLevel(save, 'dash');
  const breathLv = getUpgradeLevel(save, 'breath');
  return {
    evo,
    maxHp: 5 + vitality,
    dashCooldown: Math.round(1.0 * Math.pow(0.82, dashLv) * 100) / 100,
    fireDamage: 2 + breathLv,
    glide: evo >= 2,
    shield: evo >= 3,
    shieldCooldown: 12,
    shieldDuration: 3,
  };
}

// ------------------------------------------------------------------ 星级与挑战

/** 星级：通关 1 星 + 集齐果实 1 星 + 限时通关 1 星。 */
export function starsFor(levelDef, { fruits = 0, time = 0, fruitTotal = 8 } = {}) {
  let stars = 1;
  if (fruits >= fruitTotal) stars += 1;
  if (Number.isFinite(time) && time <= (levelDef?.parTime ?? 120)) stars += 1;
  return stars;
}

export function starBreakdown(levelDef, { fruits = 0, time = 0, fruitTotal = 8 } = {}) {
  return {
    clear: true,
    fruits: fruits >= fruitTotal,
    time: Number.isFinite(time) && time <= (levelDef?.parTime ?? 120),
  };
}

// ------------------------------------------------------------------ 收集图鉴与徽章

export const ENEMY_CODEX = Object.freeze([
  { id: 'slime', name: '苔藓史莱姆', desc: '在固定范围来回巡逻的基础敌人。' },
  { id: 'bat', name: '林间小蝙蝠', desc: '按 8 字轨迹飞行的空中敌人。' },
  { id: 'frost', name: '冰霜哨兵', desc: '原地蓄力后发射追踪冰晶弹的冰洞守卫。' },
  { id: 'boss_moss', name: '遗迹守卫 · 苔藓巨像', desc: '第一章 Boss：跳砸与落点冲击。' },
  { id: 'boss_frost', name: '冰霜巨兽', desc: '第二章 Boss：跳砸、冲锋与扇形冰晶弹幕。' },
  { id: 'ember', name: '余烬火灵', desc: '飘浮在火山半空的火灵，靠近后会吐出追踪的余烬火弹。' },
  { id: 'magma', name: '熔岩甲虫', desc: '披着熔岩背甲的火山爬虫，发现入侵者会一路横冲直撞。' },
  { id: 'boss_lava', name: '熔岩巨龙', desc: '第三章 Boss：跳砸、冲锋、烈焰吐息、熔岩弹幕与地脉喷发。' },
]);

export const BADGES = Object.freeze([
  { id: 'first_clear', name: '初次通关', desc: '首次通关任意一章。' },
  { id: 'all_fruits', name: '果实猎人', desc: '单次通关集齐 8 颗星星果实。' },
  { id: 'no_hit', name: '毫发无伤', desc: '不损失任何生命通关任意一章。' },
  { id: 'speed_runner', name: '极速探险家', desc: '在限定时间内通关任意一章。' },
  { id: 'boss_slayer', name: '巨兽克星', desc: '击败任意章节 Boss。' },
  { id: 'world_traveler', name: '双界旅人', desc: '通关微光森林与冰雪洞穴。' },
  { id: 'volcano_clear', name: '熔心征服者', desc: '击败熔岩巨龙，通关远古火山。' },
]);

export function hasBadge(save, id) {
  return Array.isArray(save?.collection?.badges) && save.collection.badges.includes(id);
}

export function hasCodexEntry(save, id) {
  return Array.isArray(save?.collection?.enemies) && save.collection.enemies.includes(id);
}

// ------------------------------------------------------------------ 通关奖励

export const REWARDS = Object.freeze({
  clearBonus: { forest: 40, ice: 60, volcano: 90 },
  starBonus: 15,
  firstClearBonus: 30,
  parTime: { forest: 120, ice: 180, volcano: 240 },
});

/**
 * 计算一次通关的星级、金币奖励与新解锁内容（纯函数，不修改 save）。
 * 传入的 save 应为“通关结算前”的状态。
 */
export function computeVictoryRewards(save, result = {}) {
  const levelId = ['ice', 'volcano'].includes(result.levelId) ? result.levelId : 'forest';
  const levelDef = { parTime: REWARDS.parTime[levelId] };
  const fruits = Math.max(0, Math.round(Number(result.fruits) || 0));
  const fruitTotal = Math.max(1, Math.round(Number(result.fruitTotal) || 8));
  const time = Math.max(0, Number(result.time) || 0);
  const coins = Math.max(0, Math.round(Number(result.coins) || 0));
  const stars = starsFor(levelDef, { fruits, time, fruitTotal });
  const detail = starBreakdown(levelDef, { fruits, time, fruitTotal });
  const firstClear = !isLevelCleared(save, levelId);
  const clearBonus = REWARDS.clearBonus[levelId] || 0;
  const starBonus = stars * REWARDS.starBonus;
  const firstClearBonus = firstClear ? REWARDS.firstClearBonus : 0;
  const totalReward = coins + clearBonus + starBonus + firstClearBonus;

  // 徽章
  const owned = new Set(Array.isArray(save?.collection?.badges) ? save.collection.badges : []);
  const earned = [];
  const award = (id) => {
    if (!owned.has(id)) {
      owned.add(id);
      earned.push(id);
    }
  };
  if ((Number(save?.stats?.wins) || 0) === 0) award('first_clear');
  if (fruits >= fruitTotal) award('all_fruits');
  if ((Number(result.damageTaken) || 0) === 0) award('no_hit');
  if (time <= levelDef.parTime) award('speed_runner');
  if (result.bossDefeated) award('boss_slayer');
  const forestDone = levelId === 'forest' ? true : isLevelCleared(save, 'forest');
  const iceDone = levelId === 'ice' ? true : isLevelCleared(save, 'ice');
  if (forestDone && iceDone) award('world_traveler');
  if (levelId === 'volcano') award('volcano_clear');

  const next = nextLevelId(levelId);
  const nextUnlocked = Boolean(next) && (levelId === 'forest' || levelId === 'ice' ? true : isLevelUnlocked(save, next));

  return {
    levelId,
    stars,
    detail,
    firstClear,
    coins,
    clearBonus,
    starBonus,
    firstClearBonus,
    totalReward,
    badges: earned,
    nextLevelId: next,
    nextUnlocked,
    parTime: levelDef.parTime,
  };
}

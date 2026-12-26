// 连续冒险成长系统：世界路线、关卡解锁、星级、恐龙进化、技能与金币经济。
// 纯数据 + 纯函数，不依赖 DOM / Canvas，方便测试与后续扩展。

import { COMBAT_ONLY, TRIAL_HP_STEP } from './Balance.js';

export const MAX_EVO = 3;

/**
 * 3.0 世界观 Canon：PRIMORDIA 初生纪元 · 创世源核释放的四种原初之力
 * 对应四大生态世界（VERDANTIA / GLACIERA / IGNISIA / AETHERIA）与终章「生命源境」。
 * 4.0 起终章「生命源境」正式开放：通关四大世界后解锁，与四位守护者并肩面对枯寂 · THE WITHERING，让归寂 EON 归位。
 */
export const WORLDS = Object.freeze([
  {
    id: 'forest',
    order: 1,
    chapter: '第一章',
    name: '远古翡翠森林',
    en: 'VERDANTIA',
    force: '生命',
    theme: '萌芽 · 希望 · 好奇',
    desc: '穿过微光森林、低语溪流与根系遗迹，寻找失落的生命之种，击败遗迹守卫·苔藓巨像。',
    levelName: '微光森林',
    levelId: 'forest',
    status: 'ready',
    tint: '#63cf5c',
    unlock: null,
  },
  {
    id: 'ice',
    order: 2,
    chapter: '第二章',
    name: '永冻冰川',
    en: 'GLACIERA',
    force: '寒冰',
    theme: '沉淀 · 坚韧 · 记忆',
    desc: '在冰封平原与冰晶洞穴间滑行，寻找冰封的记忆，了解世界曾经繁荣的历史。',
    levelName: '冰雪洞穴',
    levelId: 'ice',
    status: 'ready',
    tint: '#5fc8f0',
    unlock: { type: 'level', levelId: 'forest', text: '通关微光森林后解锁' },
  },
  {
    id: 'volcano',
    order: 3,
    chapter: '第三章',
    name: '烈焰火山',
    en: 'IGNISIA',
    force: '火焰',
    theme: '勇气 · 力量 · 蜕变',
    desc: '穿越灰烬山谷、岩浆河与黑曜石悬崖，寻找熔岩之心，在火山口击败熔岩巨龙。',
    levelName: '远古火山',
    levelId: 'volcano',
    status: 'ready',
    tint: '#ff8a4c',
    unlock: { type: 'level', levelId: 'ice', text: '通关冰雪洞穴后解锁' },
  },
  {
    id: 'sky',
    order: 4,
    chapter: '第四章',
    name: '苍穹之境',
    en: 'AETHERIA',
    force: '天空',
    theme: '自由 · 梦想 · 突破',
    desc: '乘着气流飞越云海、漂浮群岛与天空瀑布，在苍穹遗迹击败苍穹巨鹏，寻找天空之心。',
    levelName: '苍穹之境',
    levelId: 'sky',
    status: 'ready',
    tint: '#8fd3ff',
    unlock: { type: 'level', levelId: 'volcano', text: '通关远古火山后解锁' },
  },
  {
    id: 'genesis',
    order: 5,
    chapter: '终章',
    name: '生命源境',
    en: 'GENESIS SANCTUARY',
    force: '共生',
    theme: '联结 · 重生',
    // 7.0 纯战斗：终章不再有同行伙伴与守护者助阵，改为独自迎战三阶段枯寂
    // 8.0：终章改为三位守护者连战（寂影 → 黯潮 → 枯寂），沿途还有伙伴营地与归寂尖刺
    desc: '穿过寂静回廊与回响之径，在源核之心连续迎战三位守护者——回响守卫 · 寂影、枯蚀使徒 · 黯潮与枯寂 · THE WITHERING，让四力重归循环。',
    levelName: '生命源境',
    levelId: 'genesis',
    status: 'ready',
    tint: '#ffd166',
    unlock: { type: 'level', levelId: 'sky', text: '通关苍穹之境后解锁' },
  },
]);

/** 四种自然共鸣：主角对世界的理解，随通关对应世界而点亮（不拆分主角，不改变核心操作）。 */
export const RESONANCES = Object.freeze([
  { id: 'verdant', worldId: 'forest', name: '翠绿共鸣', en: 'VERDANT RESONANCE', force: '生命', color: '#63cf5c', desc: '理解萌芽与生长：生命从不放弃任何一寸土地。' },
  { id: 'glacia', worldId: 'ice', name: '霜寒共鸣', en: 'GLACIA RESONANCE', force: '寒冰', color: '#5fc8f0', desc: '理解沉淀与坚韧：冰封的记忆仍在等待被记起。' },
  { id: 'ignis', worldId: 'volcano', name: '炽焰共鸣', en: 'IGNIS RESONANCE', force: '火焰', color: '#ff8a4c', desc: '理解勇气与蜕变：火焰既能焚毁，也能孕育新生。' },
  { id: 'aether', worldId: 'sky', name: '天风共鸣', en: 'AETHER RESONANCE', force: '天空', color: '#8fd3ff', desc: '理解自由与突破：风会托起敢于跃向云海的人。' },
]);

export function getResonanceState(save) {
  return RESONANCES.map((r) => ({
    ...r,
    lit: isLevelCleared(save, r.worldId),
  }));
}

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

// ------------------------------------------------------------------ 6.0 试炼难度（每一关之后难度增加）
// 规则：首次挑战按关卡标准难度；通关一次后该关进入「试炼 Lv.1」，之后每再通关一次试炼等级 +1（上限 5）。
// 试炼中：敌人与 Boss 的生命按 tierHpMul 提升、金币与通关奖励按 tierRewardMul 提升。

export const MAX_TRIAL_TIER = 5;

/** 某关当前的试炼等级：未通关为 0；已通关按累计通关次数计算（老存档只有 cleared 记录时视为 1）。 */
export function getTrialTier(save, levelId) {
  const rec = save?.levels?.[levelId];
  if (!rec || rec.cleared !== true) return 0;
  const clears = Math.max(1, Number(rec.clears) || 1);
  return Math.min(MAX_TRIAL_TIER, clears);
}

/** 试炼生命倍率：Lv.1 起每级 +15%（与 Balance.TRIAL_HP_STEP 同源），Lv.5 为 1.75 倍；实战总倍率还需乘关卡曲线并封顶。 */
export function tierHpMul(tier) {
  const t = Math.min(MAX_TRIAL_TIER, Math.max(0, Number(tier) || 0));
  return Math.round((1 + TRIAL_HP_STEP * t) * 100) / 100;
}

/** 试炼奖励倍率：Lv.1 +30%，每级 +30%。 */
export function tierRewardMul(tier) {
  return 1 + 0.3 * Math.max(0, Number(tier) || 0);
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
  if (world.id === 'sky') return isLevelCleared(save, 'volcano');
  if (world.id === 'genesis') return isLevelCleared(save, 'sky');
  return false;
}

export function isLevelUnlocked(save, levelId) {
  const world = getWorldByLevel(levelId);
  if (!world) return false;
  return isWorldUnlocked(save, world.id);
}

/** 首页「开始冒险」与继续冒险的默认目标关卡：按顺序推进，全部通关后停留在终章。 */
export function currentAdventureLevel(save) {
  if (!isLevelCleared(save, 'forest')) return 'forest';
  if (!isLevelCleared(save, 'ice')) return 'ice';
  if (!isLevelCleared(save, 'volcano')) return 'volcano';
  if (!isLevelCleared(save, 'sky')) return 'sky';
  return 'genesis';
}

export function nextLevelId(levelId) {
  if (levelId === 'forest') return 'ice';
  if (levelId === 'ice') return 'volcano';
  if (levelId === 'volcano') return 'sky';
  if (levelId === 'sky') return 'genesis';
  return null;
}

export function unlockedLevelIds(save) {
  return ['forest', 'ice', 'volcano', 'sky', 'genesis'].filter((id) => isLevelUnlocked(save, id));
}

// ------------------------------------------------------------------ 进化与技能

export const EVOLUTIONS = Object.freeze([
  {
    level: 1,
    id: 'hatchling',
    stage: 'Stage 01 · HATCHLING',
    name: '幼龙豆豆',
    en: 'THE LITTLE ONE',
    desc: '在翡翠森林诞生的小恐龙，没有传奇的身世，却能感知生命之间的联系。',
    cost: 0,
    requires: null,
    unlockSkill: null,
    perk: '掌握二段跳、冲刺与火焰吐息。',
    palette: { body: '#5fcf5a', spike: '#ffb84d' },
  },
  {
    level: 2,
    id: 'wyvern',
    stage: 'Stage 02 · JUVENILE',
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
    stage: 'Stage 03 · ADOLESCENT',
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

/** 进化谱系目标（3.0 世界观）：现有三阶对应 Stage 01–03，ADULT / LEGENDARY 预留给后续版本。 */
export const EVOLUTION_LINEAGE = Object.freeze([
  { stage: 'Stage 01', id: 'HATCHLING', name: '初生', state: 'ready' },
  { stage: 'Stage 02', id: 'JUVENILE', name: '幼年', state: 'ready' },
  { stage: 'Stage 03', id: 'ADOLESCENT', name: '少年', state: 'ready' },
  { stage: 'Stage 04', id: 'ADULT', name: '成熟', state: 'planned' },
  { stage: 'Stage 05', id: 'LEGENDARY', name: '传奇', state: 'planned' },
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
    desc: '朝面朝方向快速冲刺，冲刺中短暂无敌，途中撞到敌人还会造成冲撞伤害。',
    unlockEvo: 1,
  },
  {
    id: 'fire',
    name: '火焰吐息',
    key: 'K',
    desc: '发射火球远程攻击敌人，进化后化作碧焰弹 / 霜焰弹。',
    unlockEvo: 1,
  },
  {
    id: 'glide',
    name: '滑翔',
    key: '空中长按跳跃',
    desc: '下降速度大幅减慢，可跨越宽阔地形、乘着气流抵达高空浮岛。',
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
  { id: 'gale', name: '风灵', desc: '乘着气流飘行的天空精灵，靠近后会射出两道追踪风刃。' },
  { id: 'storm', name: '雷云', desc: '悬停在云海间的雷暴云，蓄力后会在你头顶劈下闪电。' },
  { id: 'boss_sky', name: '苍穹巨鹏', desc: '第四章 Boss：俯冲、羽刃、飓风冲锋、雷击与旋风。' },
  { id: 'echo', name: '残响之灵', desc: '游荡在生命源境回廊里的归寂残响，蓄力后吐出追踪的残响弹。' },
  { id: 'wisp', name: '蚀魂幽火', desc: '终章回廊里游荡的紫色幽火，发现豆豆后会不紧不慢地贴上来；引开它再回头解决。' },
  { id: 'sentry', name: '源核哨兵', desc: '钉在地上的源核机关塔，蓄力后朝豆豆射出一枚紫色弹；不吃击退，绕开或冲刺穿越。' },
  { id: 'boss_shade', name: '回响守卫 · 寂影', desc: '终章第一位守护者：归寂坠击、归寂回响、归寂横扫三招循环，节奏最容易读。' },
  { id: 'boss_eclipse', name: '枯蚀使徒 · 黯潮', desc: '终章第二位守护者：速度更快，并会在连招中加入侵蚀领域。' },
  { id: 'boss_eon', name: '枯寂 · THE WITHERING', desc: '终章第三位、也是最后一位守护者：四招全开，前摇更短、落地硬直更短——把前两场学会的全部用上。' },
]);

export const BADGES = Object.freeze([
  { id: 'first_clear', name: '初次通关', desc: '首次通关任意一章。' },
  { id: 'all_fruits', name: '果实猎人', desc: '单次通关集齐 8 颗星星果实。' },
  { id: 'no_hit', name: '毫发无伤', desc: '不损失任何生命通关任意一章。' },
  { id: 'speed_runner', name: '极速探险家', desc: '在限定时间内通关任意一章。' },
  { id: 'boss_slayer', name: '巨兽克星', desc: '击败任意章节 Boss。' },
  { id: 'world_traveler', name: '双界旅人', desc: '通关微光森林与冰雪洞穴。' },
  { id: 'volcano_clear', name: '熔心征服者', desc: '击败熔岩巨龙，通关远古火山。' },
  { id: 'sky_clear', name: '苍穹征服者', desc: '击败苍穹巨鹏，通关苍穹之境。' },
  { id: 'four_forces', name: '四力共鸣', desc: '通关四大世界，让生命循环重新流动。' },
  { id: 'genesis_clear', name: '归寂回响', desc: '连续击败寂影、黯潮与枯寂三位守护者，通关终章「生命源境」，让归寂 EON 归位。' },
  { id: 'souvenir_8', name: '拾光者', desc: '在旅途中拾取 8 件纪念品。' },
  { id: 'souvenir_all', name: '纪念堂主人', desc: '集齐五关全部 15 件纪念品。' },
  { id: 'shop_4', name: '小小收藏家', desc: '在纪念商店购买 4 件纪念品 / 奖品。' },
  { id: 'shop_10', name: '陈列室主人', desc: '在纪念商店购买 10 件纪念品 / 奖品。' },
  { id: 'shop_all', name: '归途收藏家', desc: '把纪念商店的全部商品带回家。' },
]);

export function hasBadge(save, id) {
  return Array.isArray(save?.collection?.badges) && save.collection.badges.includes(id);
}

export function hasCodexEntry(save, id) {
  return Array.isArray(save?.collection?.enemies) && save.collection.enemies.includes(id);
}

// ------------------------------------------------------------------ 通关奖励

export const REWARDS = Object.freeze({
  clearBonus: { forest: 40, ice: 60, volcano: 90, sky: 120, genesis: 180 },
  starBonus: 15,
  firstClearBonus: 30,
  // 7.0：加入遭遇战后各关时长上限整体延长 60 秒（与 Levels.js parTime 保持一致）
  parTime: { forest: 180, ice: 240, volcano: 300, sky: 360, genesis: 420 },
});

/**
 * 计算一次通关的星级、金币奖励与新解锁内容（纯函数，不修改 save）。
 * 传入的 save 应为“通关结算前”的状态。
 */
export function computeVictoryRewards(save, result = {}) {
  const levelId = ['ice', 'volcano', 'sky', 'genesis'].includes(result.levelId) ? result.levelId : 'forest';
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
  if (levelId === 'sky') award('sky_clear');
  const volcanoDone = levelId === 'volcano' ? true : isLevelCleared(save, 'volcano');
  const skyDone = levelId === 'sky' ? true : isLevelCleared(save, 'sky');
  if (forestDone && iceDone && volcanoDone && skyDone) award('four_forces');
  if (levelId === 'genesis') award('genesis_clear');

  const next = nextLevelId(levelId);
  // 每章通关后，下一章的解锁条件正好由本次通关满足（森林→冰洞、冰洞→火山、火山→天空、天空→终章）
  const nextUnlocked = Boolean(next);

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

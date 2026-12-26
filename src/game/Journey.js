// 8.0「归途」旅途内容包：路段遭遇（替代 7.0 封锁式遭遇战）、伙伴营地、纪念品、终章机关与关卡微调。
//
// 设计目标（对应 8.0 需求）：
//   1. 不封锁走位：关卡被切成 10~12 个「路段」，踏入新路段时该段的敌人会陆续出现，玩家可以一路向前推进；
//      路段越深，威胁等级越高（1 → 5 星），敌人生命系数 1.00 → 1.16（见 Balance.segmentHpMul，仍受总倍率 3.0 与单怪上限约束）。
//   2. 伙伴营地：每关有一座安全平台，周围没有任何敌人与机关；伙伴只站在营地里，按 E 交谈（首次相遇 + 日常闲聊）。
//   3. 收藏与体量：每关 3 件纪念品（共 15 件）散落在沿途高台 / 石台上，拾取后永久收录进「纪念堂」；
//      路段敌人让敌人总量相比 7.0 提升约一倍（7.0 遭遇战 64 只 → 8.0 路段 100+ 只）。
//   4. 终章强化：新增「蚀魂幽火 wisp」「源核哨兵 sentry」两种敌人与「归寂尖刺」定时机关，守护者改为三位连战
//      （回响守卫 · 寂影 → 枯蚀使徒 · 黯潮 → 枯寂 · THE WITHERING）。

import { WORLD } from './config.js';
import { drawCompanion } from './Companions.js';

const GROUND_TOP = WORLD.groundY;

// ------------------------------------------------------------------ 敌人构造辅助（与各关 buildEnemies 字段一致）

const slime = (x, minX, maxX, hp = 2, opts = {}) => ({
  type: 'slime', x, y: GROUND_TOP - 30, minX, maxX, speed: opts.speed ?? 50, hp, drop: opts.drop ?? 2, ...(opts.elite ? { elite: true } : {}),
});
const bat = (cx, cy, hp = 1, opts = {}) => ({
  type: 'bat', cx, cy, ampX: opts.ampX ?? 60, ampY: opts.ampY ?? 18, speed: opts.speed ?? 1.9, hp, drop: opts.drop ?? 1, ...(opts.elite ? { elite: true } : {}),
});
const frost = (x, hp = 3, elite = false) => ({
  type: 'frost', x, y: 426, hp, drop: 3, range: 340, cooldown: 2.4, ...(elite ? { elite: true } : {}),
});
const ember = (cx, cy = 228, hp = 2, elite = false) => ({
  type: 'ember', cx, cy, range: 330, cooldown: 2.2, hp, drop: 3, ...(elite ? { elite: true } : {}),
});
const magma = (x, minX, maxX, hp = 3, opts = {}) => ({
  type: 'magma', x, y: GROUND_TOP - 32, minX, maxX, speed: opts.speed ?? 74, hp, drop: opts.drop ?? 3, ...(opts.elite ? { elite: true } : {}),
});
const gale = (cx, cy = 232, hp = 2, elite = false) => ({
  type: 'gale', cx, cy, range: 330, cooldown: 2.2, hp, drop: 3, ...(elite ? { elite: true } : {}),
});
const storm = (cx, cy = 128, hp = 3, elite = false) => ({
  type: 'storm', cx, cy, range: 330, cooldown: 2.7, hp, drop: 3, ...(elite ? { elite: true } : {}),
});
const wisp = (cx, cy = 232, speed = 56, hp = 2, opts = {}) => ({
  type: 'wisp', cx, cy, speed, range: opts.range ?? 220, hp, drop: opts.drop ?? 2, ...(opts.elite ? { elite: true } : {}),
});
const sentry = (x, y = GROUND_TOP - 44, hp = 3, range = 380, cooldown = 2.4, elite = false) => ({
  type: 'sentry', x, y, range, cooldown, hp, drop: 3, ...(elite ? { elite: true } : {}),
});

// ------------------------------------------------------------------ 路段编排

function buildSegments(levelId, names, startX, endX, enemyRows) {
  const count = names.length;
  const step = (endX - startX) / count;
  return names.map((name, i) => {
    const start = Math.round(startX + i * step);
    const end = Math.round(startX + (i + 1) * step);
    const tier = Math.min(5, 1 + Math.floor((i * 5) / count));
    return Object.freeze({
      id: `${levelId}_s${i + 1}`,
      levelId,
      index: i,
      name,
      startX: start,
      endX: end,
      tier,
      enemies: Object.freeze((enemyRows[i] || []).map((e) => Object.freeze(e))),
    });
  });
}

const FOREST_SEGMENTS = buildSegments(
  'forest',
  ['林缘小径', '萤火草坡', '菌菇林荫', '荆棘岔路', '溪谷浅滩', '倒木栈道', '古树根脉', '苔石阶地', '迷雾洼地', '遗迹前庭'],
  0,
  6040,
  [
    [slime(300, 280, 560, 2), bat(450, 230, 1)],
    [slime(760, 620, 1100, 2), bat(900, 220, 1)],
    [bat(1350, 230, 1), slime(1560, 1430, 1780, 2)],
    [slime(2050, 1850, 2300, 2), bat(2200, 215, 1)],
    [bat(2550, 230, 2), slime(2900, 2700, 3200, 2)],
    [bat(3350, 225, 1), slime(3040, 2900, 3230, 3)],
    [slime(3700, 3620, 3760, 3), bat(3690, 215, 2)],
    [bat(4420, 220, 2), bat(4650, 200, 2)],
    [slime(4900, 4840, 5080, 3), bat(5200, 210, 2)],
    [slime(5660, 5560, 5700, 4, { elite: true }), bat(5800, 205, 2)],
  ]
);

const ICE_SEGMENTS = buildSegments(
  'ice',
  ['霜风入口', '冰晶回廊', '雪松小径', '冻湖栈道', '冰柱高台', '霜语长廊', '冰晶哨塔', '雪崩斜坡', '寒潭边沿', '圣殿阶梯'],
  0,
  4400,
  [
    [bat(260, 225, 1)],
    [slime(600, 480, 860, 2)],
    [bat(1080, 220, 1)],
    [slime(1400, 1280, 1480, 2), bat(1560, 210, 1)],
    [bat(1900, 215, 1), slime(2230, 2000, 2350, 2)],
    [bat(2480, 220, 2), slime(2600, 2560, 2620, 2)],
    [],
    [slime(3320, 3260, 3400, 3), bat(3460, 205, 2)],
    [bat(3650, 215, 2), bat(3820, 200, 2)],
    [frost(4260, 4, true), slime(4020, 3880, 4140, 3)],
  ]
);

const VOLCANO_SEGMENTS = buildSegments(
  'volcano',
  ['焦土边境', '熔岩栈道', '灰烬裂谷', '火脉回廊', '喷口前沿', '赤石高台', '硫磺洼地', '龙息山道', '岩浆吊桥', '火山口前'],
  0,
  4290,
  [
    [bat(250, 220, 1)],
    [slime(650, 500, 820, 2)],
    [bat(1180, 215, 1)],
    [slime(1420, 1300, 1530, 2), bat(1650, 210, 2)],
    [magma(1950, 1760, 2080, 3), bat(1850, 205, 2)],
    [slime(2260, 2200, 2540, 3), bat(2530, 215, 2)],
    [bat(2800, 210, 2), magma(2950, 2780, 3100, 3)],
    [ember(3260, 222, 2), bat(3380, 200, 2)],
    [bat(3460, 205, 2), bat(3700, 195, 2)],
    // 9.1：精英熔岩甲虫左移出营地安全区（营地从 4800–5040 挪到巨龙前面的 4400–4640）
    [magma(4090, 4020, 4200, 4, { elite: true }), bat(4050, 200, 2)],
  ]
);

const SKY_SEGMENTS = buildSegments(
  'sky',
  ['云海渡口', '风铃浮岛', '气流回廊', '雷云边缘', '羽翼高台', '碎云栈道', '风暴前哨', '浮空遗迹', '天光穹顶', '圣境前庭'],
  0,
  4470,
  [
    [bat(300, 215, 1)],
    [bat(560, 205, 1)],
    [slime(1200, 1050, 1450, 2), bat(1000, 210, 1)],
    [gale(1600, 225, 2), bat(1500, 200, 2)],
    [slime(2050, 1800, 2350, 2), bat(2200, 215, 2)],
    [gale(2500, 225, 2), bat(2450, 195, 2)],
    [slime(3050, 2900, 3200, 3), storm(2900, 128, 3)],
    [gale(3350, 220, 3), bat(3450, 200, 2)],
    [slime(3660, 3500, 3740, 3), storm(3610, 128, 3)],
    [],
  ]
);

const GENESIS_SEGMENTS = buildSegments(
  'genesis',
  ['寂静回廊·一', '回廊残响', '根须初径', '回响之径·一', '回响之径·二', '回响之径·三', '根须长阶', '源核外廊', '源核前庭', '源核大门', '源核之心·前', '源核之心·深'],
  0,
  3900,
  [
    [wisp(260, 238, 50, 2)],
    [wisp(480, 242, 52, 2)],
    [slime(760, 680, 860, 2), wisp(640, 224, 54, 2)],
    [sentry(1230, GROUND_TOP - 44, 3, 360, 2.6), wisp(1100, 214, 56, 2)],
    [wisp(1420, 216, 58, 2), wisp(1500, 240, 58, 2)],
    [wisp(1760, 220, 60, 3), sentry(1870, GROUND_TOP - 44, 3, 360, 2.5)],
    [slime(2000, 1880, 2300, 3), sentry(2120, GROUND_TOP - 44, 3, 380, 2.4)],
    [wisp(2300, 232, 62, 3), wisp(2360, 206, 62, 3)],
    [],
    [],
    [wisp(3400, 226, 66, 4), wisp(3470, 208, 66, 4), sentry(3520, GROUND_TOP - 44, 4, 390, 2.0)],
    [wisp(3620, 236, 68, 4), wisp(3680, 220, 68, 4, { elite: true }), sentry(3820, GROUND_TOP - 44, 4, 400, 2.0)],
  ]
);

export const SEGMENTS = Object.freeze({
  forest: Object.freeze(FOREST_SEGMENTS),
  ice: Object.freeze(ICE_SEGMENTS),
  volcano: Object.freeze(VOLCANO_SEGMENTS),
  sky: Object.freeze(SKY_SEGMENTS),
  genesis: Object.freeze(GENESIS_SEGMENTS),
});

export function getSegments(levelId) {
  return SEGMENTS[levelId] || [];
}

export function segmentIndexAt(levelId, x) {
  const list = getSegments(levelId);
  if (!list.length) return 0;
  for (let i = list.length - 1; i >= 0; i -= 1) {
    if (x >= list[i].startX) return i;
  }
  return 0;
}

// ------------------------------------------------------------------ 伙伴营地（安全平台：周围没有任何敌人与机关）

export const CAMPS = Object.freeze({
  forest: Object.freeze({ id: 'camp_forest', levelId: 'forest', partnerId: 'moss', x: 3940, y: 404, w: 240, partnerX: 4060, first: 'meet_forest', repeat: 'camp_forest', theme: '#7bd66b' }),
  ice: Object.freeze({ id: 'camp_ice', levelId: 'ice', partnerId: 'frost', x: 2820, y: 404, w: 240, partnerX: 2940, first: 'meet_ice', repeat: 'camp_ice', theme: '#7fd8f2' }),
  // 9.1：火山营地（焰焰）挪到熔岩巨龙前面（4400–4640，伙伴 4520）：先遇见焰焰，再迎战巨龙
  volcano: Object.freeze({ id: 'camp_volcano', levelId: 'volcano', partnerId: 'ember', x: 4400, y: 404, w: 240, partnerX: 4520, first: 'meet_volcano', repeat: 'camp_volcano', theme: '#ff9a4f' }),
  sky: Object.freeze({ id: 'camp_sky', levelId: 'sky', partnerId: 'aeri', x: 4200, y: 402, w: 240, partnerX: 4320, first: 'meet_sky', repeat: 'camp_sky', theme: '#9adfff' }),
  genesis: Object.freeze({ id: 'camp_genesis', levelId: 'genesis', partnerId: 'moss', x: 2760, y: 404, w: 240, partnerX: 2880, first: 'camp_genesis', repeat: 'camp_genesis', theme: '#c9a0ff' }),
});

export function getCamp(levelId) {
  return CAMPS[levelId] || null;
}

/** 营地安全半径（伙伴到最近敌人威胁范围 / 机关的最小距离）。 */
export const CAMP_SAFE_RADIUS = 220;

// ------------------------------------------------------------------ 纪念品（每关 3 件，共 15 件）

export const SOUVENIRS = Object.freeze([
  Object.freeze({ id: 'forest_memento_1', levelId: 'forest', name: '苔藓琥珀', desc: '封存着一片会呼吸的苔藓，贴在耳边能听见林间的风。', x: 3800, y: 330 }),
  Object.freeze({ id: 'forest_memento_2', levelId: 'forest', name: '林间明信片', desc: '画着阳光穿过树冠的样子，背面写着：慢慢走，别错过光。', x: 4905, y: 250 }),
  Object.freeze({ id: 'forest_memento_3', levelId: 'forest', name: '巨像徽记', desc: '遗迹守卫卸下的旧徽章，裂纹里长出了一小簇新芽。', x: 6100, y: 310 }),
  Object.freeze({ id: 'ice_memento_1', levelId: 'ice', name: '霜花书签', desc: '一片不会融化的六角霜花，夹在记忆的书页之间。', x: 1125, y: 322 }),
  Object.freeze({ id: 'ice_memento_2', levelId: 'ice', name: '冻湖冰晶', desc: '冻湖最深处的一枚冰晶，映得出早已过去的夏天。', x: 2680, y: 332 }),
  Object.freeze({ id: 'ice_memento_3', levelId: 'ice', name: '雪鸮羽毛', desc: '雪鸮换羽时落下的绒羽，轻得几乎没有重量。', x: 4040, y: 222 }),
  Object.freeze({ id: 'volcano_memento_1', levelId: 'volcano', name: '熔心火种', desc: '一小簇不会熄灭的火苗，暖手，也暖心。', x: 820, y: 282 }),
  Object.freeze({ id: 'volcano_memento_2', levelId: 'volcano', name: '火山琉璃', desc: '熔岩冷却后凝成的琉璃，里面裹着半道彩虹。', x: 1860, y: 332 }),
  Object.freeze({ id: 'volcano_memento_3', levelId: 'volcano', name: '龙鳞拓片', desc: '巨龙褪下的鳞片拓印，纹路像一座安静的山。', x: 4680, y: 272 }),
  Object.freeze({ id: 'sky_memento_1', levelId: 'sky', name: '云海邮戳', desc: '盖着「云端邮局」的邮戳，寄往任何想去的地方。', x: 1120, y: 312 }),
  Object.freeze({ id: 'sky_memento_2', levelId: 'sky', name: '风铃羽管', desc: '轻轻一摇，就会响起四面八方的风。', x: 2725, y: 262 }),
  Object.freeze({ id: 'sky_memento_3', levelId: 'sky', name: '星图罗盘', desc: '指针不指北，只指向心里最亮的那颗星。', x: 5135, y: 328 }),
  Object.freeze({ id: 'genesis_memento_1', levelId: 'genesis', name: '回响留声石', desc: '贴近它，能听见四位守护者刚刚找回的初心。', x: 1150, y: 332 }),
  Object.freeze({ id: 'genesis_memento_2', levelId: 'genesis', name: '源核露珠', desc: '生命源核上的一滴露水，清澈得能照见新生。', x: 2970, y: 268 }),
  Object.freeze({ id: 'genesis_memento_3', levelId: 'genesis', name: '新生之芽', desc: '归寂之后的第一颗新芽，握在掌心里还是温的。', x: 5290, y: 268 }),
]);

export function getSouvenirs(levelId) {
  return SOUVENIRS.filter((s) => s.levelId === levelId);
}

// ------------------------------------------------------------------ 终章机关：归寂尖刺（定时升降，只出现在生命源境）

export const GENESIS_SPIKES = Object.freeze([
  Object.freeze({ id: 'spike_1', x: 880, w: 80, up: 1.5, down: 1.3, offset: 0.0 }),
  Object.freeze({ id: 'spike_2', x: 1720, w: 80, up: 1.4, down: 1.4, offset: 0.6 }),
  Object.freeze({ id: 'spike_3', x: 2380, w: 80, up: 1.4, down: 1.3, offset: 0.2 }),
  Object.freeze({ id: 'spike_4', x: 3540, w: 80, up: 1.5, down: 1.2, offset: 0.0 }),
  Object.freeze({ id: 'spike_5', x: 4120, w: 70, up: 1.3, down: 1.4, offset: 0.4 }),
  Object.freeze({ id: 'spike_6', x: 4470, w: 70, up: 1.3, down: 1.4, offset: 0.9 }),
  Object.freeze({ id: 'spike_7', x: 4760, w: 80, up: 1.4, down: 1.3, offset: 0.2 }),
  Object.freeze({ id: 'spike_8', x: 5300, w: 80, up: 1.5, down: 1.3, offset: 0.5 }),
]);

/** 归寂尖刺的升降状态：周期 = up + down；周期开头 up 秒为升起状态。 */
export function spikePhase(spike, time) {
  const period = spike.up + spike.down;
  let t = (time + (spike.offset || 0)) % period;
  if (t < 0) t += period;
  const up = t < spike.up;
  // rise：0 → 1 表示尖刺从地面升起的动画进度
  let rise = 0;
  if (t < spike.up) rise = Math.min(1, t / 0.16, (spike.up - t) / 0.16 + 0.25);
  else if (t > period - 0.14) rise = Math.max(0, (period - t) / 0.14) * 0.5;
  return { up, rise: Math.max(0, Math.min(1, rise)), warn: !up && t > period - 0.4 };
}

// ------------------------------------------------------------------ 关卡微调（为营地 / 路段让出安全区）

/** 对关卡初始敌人 / 机关的少量位置修正，保证伙伴营地周围没有任何敌人与机关，且不产生重叠。 */
export const ENEMY_TWEAKS = Object.freeze({
  forest: { slime_3: { x: 3670, minX: 3620, maxX: 3730 } },
  ice: { frost_2: { x: 3760 }, slime_2: { x: 3320, minX: 3250, maxX: 3390 } },
  volcano: { boss: { maxX: 5100 } },
  sky: { gale_5: { cx: 3660 }, bat_3: { cx: 3700 } },
  genesis: { echo_4: { cx: 1980 }, echo_5: { cx: 2200 }, echo_6: { cx: 3620 }, slime_g2: { x: 3330, minX: 3200, maxX: 3460 } },
});

/** 机关位置修正：ice 的第二组尖刺从 2700 挪到 2540，给冰原营地让位。 */
export const HAZARD_TWEAKS = Object.freeze({
  ice: [{ from: 2700, to: 2540 }],
});

/**
 * 把关卡运行时数据按 8.0 规则微调（在生成 Enemy 实例之前调用）：
 *   - 应用 ENEMY_TWEAKS / HAZARD_TWEAKS；
 *   - 清理营地安全半径内的初始敌人（理论上为 0，兜底防御）。
 */
export function applyLevelTweaks(level, levelId) {
  const tweaks = ENEMY_TWEAKS[levelId] || {};
  for (const e of level.enemies || []) {
    const patch = tweaks[e.id];
    if (patch) Object.assign(e, patch);
  }
  const hz = HAZARD_TWEAKS[levelId];
  if (hz && Array.isArray(level.hazards)) {
    for (const shift of hz) {
      const h = level.hazards.find((x) => Math.round(x.x) === shift.from);
      if (h) h.x = shift.to;
    }
  }
  const camp = getCamp(levelId);
  if (camp) {
    const partnerX = camp.partnerX;
    level.enemies = (level.enemies || []).filter((e) => {
      if (e.id === 'boss' || e.type === 'boss') return true;
      return enemyReachDistance(e, partnerX) >= CAMP_SAFE_RADIUS;
    });
    // 营地安全区内的可破坏冰块 / 冰锥 / 落石一并清除（ground 与普通石块保留）
    level.solids = (level.solids || []).filter((s) => {
      if (s.kind === 'ground' || s.id === undefined) return true;
      const inside = s.x + s.w > camp.x - 40 && s.x < camp.x + camp.w + 40;
      return !(inside && (s.breakable || String(s.id).startsWith('ice_block')));
    });
    if (Array.isArray(level.icicles)) {
      level.icicles = level.icicles.filter((ic) => {
        const cx = ic.x + (ic.w || 0) / 2;
        return cx < camp.x - 70 || cx > camp.x + camp.w + 70;
      });
    }
    // 冰原雪球巡逻起点挪到营地右侧
    if (levelId === 'ice' && Array.isArray(level.movers)) {
      const snowball = level.movers.find((m) => m.id === 'snowball_1');
      if (snowball) {
        snowball.minX = Math.max(snowball.minX ?? 0, camp.x + camp.w + 60);
        if (snowball.x < snowball.minX) snowball.x = snowball.minX;
      }
    }
  }
  return level;
}

/** 敌人到某点的「威胁距离」：水平方向上敌人能覆盖到的最远位置与 x 的间距（<0 表示覆盖到 x）。 */
export function enemyReachDistance(e, x) {
  if (e.type === 'slime' || e.type === 'magma') {
    const reachR = e.maxX + 80;
    const reachL = e.minX - 80;
    return x < reachL ? reachL - x : x > reachR ? x - reachR : -1;
  }
  if (e.type === 'bat') {
    const reach = (e.ampX ?? 60) + 70;
    const d = Math.abs(x - e.cx);
    return d > reach ? d - reach : -(reach - d);
  }
  if (e.type === 'ember' || e.type === 'frost' || e.type === 'gale' || e.type === 'storm' || e.type === 'echo') {
    const reach = (e.range ?? 300) + 60;
    const d = Math.abs(x - (e.cx ?? e.x));
    return d > reach ? d - reach : -(reach - d);
  }
  if (e.type === 'wisp') {
    const reach = (e.range ?? 220) + 50;
    const d = Math.abs(x - e.cx);
    return d > reach ? d - reach : -(reach - d);
  }
  if (e.type === 'sentry') {
    const reach = (e.range ?? 380) + 40;
    const d = Math.abs(x - (e.x + 19));
    return d > reach ? d - reach : -(reach - d);
  }
  return 999;
}

// ------------------------------------------------------------------ 汇总（文档 / 测试 / 平衡核对）

export function journeySummary(levelId) {
  const segs = getSegments(levelId);
  let enemies = 0;
  let elites = 0;
  for (const s of segs) {
    enemies += s.enemies.length;
    elites += s.enemies.filter((e) => e.elite).length;
  }
  return {
    segments: segs.length,
    enemies,
    elites,
    souvenirs: getSouvenirs(levelId).length,
    spikes: levelId === 'genesis' ? GENESIS_SPIKES.length : 0,
    camp: Boolean(getCamp(levelId)),
  };
}

export function totalJourneySummary() {
  const out = { segments: 0, enemies: 0, elites: 0, souvenirs: 0, spikes: 0 };
  for (const id of ['forest', 'ice', 'volcano', 'sky', 'genesis']) {
    const s = journeySummary(id);
    out.segments += s.segments;
    out.enemies += s.enemies;
    out.elites += s.elites;
    out.souvenirs += s.souvenirs;
    out.spikes += s.spikes;
  }
  return out;
}

// ------------------------------------------------------------------ 绘制（Canvas 2D，纯函数）

/** 绘制伙伴营地：安全平台（木/石台）、灯串、伙伴本体与交互气泡。 */
export function drawCamp(ctx, camp, time, near = false, met = true) {
  if (!camp) return;
  const { x, y, w } = camp;
  ctx.save();
  // 平台台面
  const grd = ctx.createLinearGradient(0, y, 0, y + 18);
  grd.addColorStop(0, '#ffe9b0');
  grd.addColorStop(0.35, '#e7b866');
  grd.addColorStop(1, '#8a5a32');
  ctx.fillStyle = grd;
  ctx.fillRect(x, y, w, 18);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(x + 4, y, w - 8, 2);
  // 台面下装饰垂布（营地旗）
  const banners = 4;
  for (let i = 0; i < banners; i += 1) {
    const bx = x + 16 + i * ((w - 44) / (banners - 1));
    ctx.fillStyle = i % 2 === 0 ? camp.theme : '#fff3c4';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(bx, y + 18);
    ctx.lineTo(bx + 20, y + 18);
    ctx.lineTo(bx + 10, y + 34 + Math.sin(time * 2 + i) * 2);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // 两侧小灯柱
  for (const lx of [x + 10, x + w - 10]) {
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(lx - 2, y - 46, 4, 46);
    const glow = 0.6 + Math.sin(time * 3 + lx) * 0.25;
    ctx.fillStyle = `rgba(255, 226, 122, ${0.35 + glow * 0.35})`;
    ctx.beginPath();
    ctx.arc(lx, y - 50, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(lx, y - 50, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // 营地小旗（安全区标识）
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.ellipse(camp.partnerX, y - 2, 74, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 伙伴本体（站在台面上，面向左侧来路）
  ctx.save();
  drawCompanion(ctx, camp.partnerId, camp.partnerX, y, time, -1, 2, { phase: 0 });
  if (!met) {
    // 未相遇时头顶留一个淡淡的光点，提示这里有人
    const a = 0.5 + Math.sin(time * 2.4) * 0.3;
    ctx.fillStyle = `rgba(255, 243, 196, ${a})`;
    ctx.beginPath();
    ctx.arc(camp.partnerX, y - 62, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // 交互气泡
  if (near) {
    const bob = Math.sin(time * 4) * 2;
    const label = met ? 'E 交谈' : 'E 打招呼';
    ctx.font = 'bold 13px "Microsoft YaHei", "PingFang SC", sans-serif';
    const tw = ctx.measureText(label).width;
    const bw = tw + 22;
    const bx = camp.partnerX - bw / 2;
    const by = y - 92 + bob;
    ctx.fillStyle = 'rgba(22, 28, 24, 0.86)';
    roundRect(ctx, bx, by, bw, 24, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 226, 122, 0.9)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, bx, by, bw, 24, 8);
    ctx.stroke();
    ctx.fillStyle = '#ffe27a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, camp.partnerX, by + 13);
  }
  ctx.restore();
}

/** 绘制纪念品：悬浮的菱形徽章 + 光晕 + 已拾取下方的环形台座。 */
export function drawSouvenir(ctx, s, time) {
  const bob = Math.sin(time * 2.4 + s.x * 0.01) * 4;
  ctx.save();
  const glow = 0.45 + Math.sin(time * 3 + s.x) * 0.2;
  const grd = ctx.createRadialGradient(s.x, s.y + bob, 2, s.x, s.y + bob, 30);
  grd.addColorStop(0, `rgba(255, 236, 168, ${0.75 + glow * 0.2})`);
  grd.addColorStop(1, 'rgba(255, 214, 102, 0)');
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.arc(s.x, s.y + bob, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(s.x, s.y + bob);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-9, -9, 18, 18);
  ctx.fillStyle = '#fff7d6';
  ctx.fillRect(-6, -6, 12, 12);
  ctx.fillStyle = '#c98a2b';
  ctx.fillRect(-2.5, -2.5, 5, 5);
  ctx.rotate(-Math.PI / 4);
  // 小星芒
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  const tw = 0.5 + Math.sin(time * 5 + s.x) * 0.5;
  ctx.fillRect(-1, -24 - tw * 4, 2, 6);
  ctx.fillRect(-1, 18 + tw * 4, 2, 6);
  ctx.restore();
}

/** 绘制归寂尖刺：底座 + 升起时的尖刺（rise 0..1 控制高度）。 */
export function drawSpikes(ctx, spikes, time) {
  if (!spikes || !spikes.length) return;
  for (const sp of spikes) {
    const f = spikePhase(sp, time);
    ctx.save();
    // 底座警示条
    ctx.fillStyle = 'rgba(20, 14, 28, 0.72)';
    ctx.fillRect(sp.x - 4, GROUND_TOP - 6, sp.w + 8, 7);
    ctx.fillStyle = f.up ? 'rgba(255, 122, 200, 0.85)' : f.warn ? 'rgba(255, 220, 130, 0.85)' : 'rgba(150, 120, 200, 0.55)';
    for (let i = 0; i < sp.w; i += 16) ctx.fillRect(sp.x + i, GROUND_TOP - 5, 8, 2);
    // 尖刺
    const h = 30 * Math.max(0.06, f.rise);
    const count = Math.max(2, Math.round(sp.w / 20));
    for (let i = 0; i < count; i += 1) {
      const cx = sp.x + 10 + i * ((sp.w - 20) / Math.max(1, count - 1));
      const grad = ctx.createLinearGradient(cx, GROUND_TOP - h, cx, GROUND_TOP);
      grad.addColorStop(0, '#f2e6ff');
      grad.addColorStop(0.5, '#b98cff');
      grad.addColorStop(1, '#4d2c78');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx - 8, GROUND_TOP - 2);
      ctx.lineTo(cx, GROUND_TOP - 4 - h);
      ctx.lineTo(cx + 8, GROUND_TOP - 2);
      ctx.closePath();
      ctx.fill();
    }
    if (f.up) {
      ctx.fillStyle = 'rgba(230, 200, 255, 0.35)';
      ctx.fillRect(sp.x, GROUND_TOP - 10, sp.w, 3);
    }
    ctx.restore();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

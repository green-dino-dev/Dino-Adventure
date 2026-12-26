// 8.0「归途」成长与收藏：旅者经验等级（XU）+ 纪念商店（金币购买纪念品 / 奖品）。
// 纯数据 + 纯函数，方便存档清洗与自动化测试。

export const XP = Object.freeze({
  kill: 6,
  eliteKill: 14,
  bossTier: 26,
  souvenir: 20,
  firstMeeting: 15,
  clearBase: 40,
  clearPerStar: 18,
  firstClear: 30,
  newMaxComboPer10: 8,
});

export const MAX_PROFILE_LEVEL = 30;

/** 旅者称号（按等级段）。 */
export const PROFILE_TITLES = Object.freeze([
  Object.freeze({ min: 1, title: '初行旅者', en: 'WANDERER' }),
  Object.freeze({ min: 3, title: '林间旅人', en: 'TRAILBLAZER' }),
  Object.freeze({ min: 6, title: '四力行者', en: 'FORCE WALKER' }),
  Object.freeze({ min: 10, title: '归途守望', en: 'WAY KEEPER' }),
  Object.freeze({ min: 15, title: '星辉旅者', en: 'STARLIT ROAMER' }),
  Object.freeze({ min: 20, title: '源核贤者', en: 'GENESIS SAGE' }),
  Object.freeze({ min: 26, title: '传奇旅者', en: 'LEGEND OF THE TRAIL' }),
]);

/** 升到 level 级所需的累计经验：Lv.1 = 0，Lv.n = 50 × (n-1) × n / 2 … 采用温和的二次曲线。 */
export function xpForLevel(level) {
  const n = Math.max(1, Math.min(MAX_PROFILE_LEVEL, Math.round(Number(level) || 1)));
  if (n <= 1) return 0;
  return 30 * (n - 1) * (n - 1) + 30 * (n - 1); // 60, 180, 360, 600, 900 …
}

export function levelForXp(xp) {
  const total = Math.max(0, Math.round(Number(xp) || 0));
  let level = 1;
  while (level < MAX_PROFILE_LEVEL && total >= xpForLevel(level + 1)) level += 1;
  return level;
}

export function titleForLevel(level) {
  let out = PROFILE_TITLES[0];
  for (const t of PROFILE_TITLES) if (level >= t.min) out = t;
  return out;
}

/** 档案快照：{ xp, level, title, titleEn, cur, need, progress, maxed }。 */
export function profileInfo(xp) {
  const total = Math.max(0, Math.round(Number(xp) || 0));
  const level = levelForXp(total);
  const title = titleForLevel(level);
  const base = xpForLevel(level);
  const next = level >= MAX_PROFILE_LEVEL ? base : xpForLevel(level + 1);
  const need = Math.max(1, next - base);
  const cur = Math.min(need, total - base);
  return {
    xp: total,
    level,
    title: title.title,
    titleEn: title.en,
    cur,
    need,
    progress: level >= MAX_PROFILE_LEVEL ? 1 : Math.max(0, Math.min(1, cur / need)),
    maxed: level >= MAX_PROFILE_LEVEL,
  };
}

/** 增加经验（直接修改 save.xp）。返回 { gain, xp, level, prevLevel, leveledUp, title, info }。 */
export function addXp(save, amount) {
  const gain = Math.max(0, Math.round(Number(amount) || 0));
  if (!save || !gain) {
    const info = profileInfo(save?.xp || 0);
    return { gain: 0, xp: info.xp, level: info.level, prevLevel: info.level, leveledUp: false, title: info.title, info };
  }
  const prevXp = Math.max(0, Math.round(Number(save.xp) || 0));
  const prevLevel = levelForXp(prevXp);
  const xp = Math.min(xpForLevel(MAX_PROFILE_LEVEL) + 99999, prevXp + gain);
  save.xp = xp;
  const info = profileInfo(xp);
  return { gain, xp, level: info.level, prevLevel, leveledUp: info.level > prevLevel, title: info.title, info };
}

// ------------------------------------------------------------------ 纪念商店

/**
 * 商店商品：纪念品（装饰收藏）、奖品（通关荣誉）、补给纪念（小额代币）。
 * 价格只影响收藏，不卖数值——避免破坏战斗平衡。
 */
export const SHOP_ITEMS = Object.freeze([
  Object.freeze({ id: 'souv_forest_pin', name: '新芽胸针', kind: '纪念品', price: 40, world: 'forest', glyph: '芽', desc: '一枚嫩绿的新芽胸针，别在背包上，像把整片森林带在身边。' }),
  Object.freeze({ id: 'souv_ice_snowglobe', name: '霜语水晶球', kind: '纪念品', price: 40, world: 'ice', glyph: '霜', desc: '轻摇一下就会落雪的迷你水晶球，里面的冰晶宫殿永远亮着灯。' }),
  Object.freeze({ id: 'souv_volcano_emberjar', name: '余烬小火罐', kind: '纪念品', price: 50, world: 'volcano', glyph: '焰', desc: '一盏不会烫手的小火罐，夜里会自己哼歌。' }),
  Object.freeze({ id: 'souv_sky_windchime', name: '云海风铃', kind: '纪念品', price: 50, world: 'sky', glyph: '云', desc: '四根长短不同的羽管，风一吹就叮当作响。' }),
  Object.freeze({ id: 'souv_genesis_seed', name: '源核种子', kind: '纪念品', price: 60, world: 'genesis', glyph: '核', desc: '一颗半透明的种子，放在耳边能听见「新的开始」。' }),
  Object.freeze({ id: 'prize_first_step', name: '初行奖杯', kind: '奖品', price: 80, world: 'forest', glyph: '杯', desc: '第一届「林间小径杯」纪念奖杯，底座刻着：慢慢走，别错过光。' }),
  Object.freeze({ id: 'prize_frost_badge', name: '寒霜荣誉章', kind: '奖品', price: 110, world: 'ice', glyph: '章', desc: '给敢在冰面上稳住脚步的旅者的荣誉章。' }),
  Object.freeze({ id: 'prize_flame_medal', name: '炉心勋章', kind: '奖品', price: 140, world: 'volcano', glyph: '勋', desc: '熔金色的勋章，摸上去是温的。' }),
  Object.freeze({ id: 'prize_sky_wings', name: '苍穹翼饰', kind: '奖品', price: 170, world: 'sky', glyph: '翼', desc: '洁白的羽翼胸饰，据说戴上它做梦见到的都是天空。' }),
  Object.freeze({ id: 'prize_genesis_crown', name: '归寂桂冠', kind: '奖品', price: 220, world: 'genesis', glyph: '冠', desc: '献给见证四力重归循环的旅者——结束之后，总有新的开始。' }),
  Object.freeze({ id: 'deco_lantern', name: '营火小灯', kind: '装饰', price: 35, glyph: '灯', desc: '营地风格的暖黄小灯，摆在纪念堂里会轻轻摇晃。' }),
  Object.freeze({ id: 'deco_compass', name: '四力罗盘', kind: '装饰', price: 45, glyph: '盘', desc: '四色指针分别指向四力，永远找得到回家的路。' }),
  Object.freeze({ id: 'deco_gramophone', name: '回声留声机', kind: '装饰', price: 65, glyph: '声', desc: '会循环播放八音盒版世界主题曲的小留声机。' }),
  Object.freeze({ id: 'deco_flowerpot', name: '林间花盆', kind: '装饰', price: 55, glyph: '花', desc: '种着一株不知名的小花，每天都会朝你点头。' }),
  Object.freeze({ id: 'deco_starjar', name: '星屑罐', kind: '装饰', price: 70, glyph: '星', desc: '装满旅途里收集到的星星碎屑，倒过来会下流星雨。' }),
  Object.freeze({ id: 'deco_banner', name: '归途旗帜', kind: '装饰', price: 90, glyph: '旗', desc: '写着「THE WAY HOME」的小旗，插在哪里，哪里就是营地。' }),
]);

export function getShopItem(id) {
  return SHOP_ITEMS.find((it) => it.id === id) || null;
}

export function ownedShopItems(save) {
  const owned = Array.isArray(save?.shopOwned) ? save.shopOwned : [];
  return SHOP_ITEMS.filter((it) => owned.includes(it.id));
}

/** 购买商品：校验 id / 是否已拥有 / 金币是否足够；成功后扣款并写入 save.shopOwned。 */
export function buyShopItem(save, id) {
  const item = getShopItem(id);
  if (!item) return { ok: false, reason: 'missing' };
  if (!save) return { ok: false, reason: 'nosave' };
  if (!Array.isArray(save.shopOwned)) save.shopOwned = [];
  if (save.shopOwned.includes(id)) return { ok: false, reason: 'owned', item };
  const wallet = Math.max(0, Math.round(Number(save.wallet) || 0));
  if (wallet < item.price) return { ok: false, reason: 'poor', item };
  save.wallet = wallet - item.price;
  save.shopOwned.push(id);
  return { ok: true, item, wallet: save.wallet };
}

/** 已购商品分类计数：{ souvenir, prize, deco, total }。 */
export function shopSummary(save) {
  const owned = ownedShopItems(save);
  const count = (kind) => owned.filter((it) => it.kind === kind).length;
  return { souvenir: count('纪念品'), prize: count('奖品'), deco: count('装饰'), total: owned.length, all: SHOP_ITEMS.length };
}

/** 纪念品 / 收藏总进度：{ souvenirs: have/total, shop: have/total, dialogue... } 便于手册展示。 */
export function addShopPurchaseBadges(save) {
  if (!save.collection) save.collection = { badges: [], enemies: [] };
  const badges = new Set(save.collection.badges || []);
  const gained = [];
  const award = (id) => {
    if (!badges.has(id)) {
      badges.add(id);
      gained.push(id);
    }
  };
  const owned = Array.isArray(save.shopOwned) ? save.shopOwned.length : 0;
  if (owned >= 4) award('shop_4');
  if (owned >= 10) award('shop_10');
  if (owned >= SHOP_ITEMS.length) award('shop_all');
  save.collection.badges = Array.from(badges);
  return gained;
}

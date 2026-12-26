// 存档系统：localStorage 持久化 + 严格容错。
// 任何字段缺失、类型错误或 JSON 损坏都会安全地回退到默认值，绝不让游戏崩溃。

import {
  BOSS_MAX_HP,
  CHECKPOINT_COUNT,
  FRUIT_TOTAL,
  PLAYER,
  SAVE_KEY,
} from './config.js';
import { getArenas } from './CombatWaves.js';
import { SHOP_ITEMS } from './Meta.js';
import { SOUVENIRS, getCamp } from './Journey.js';

const LEVEL_RECORD_IDS = ['forest', 'ice', 'volcano', 'sky', 'genesis'];
const COMPANION_IDS = ['moss', 'frost', 'ember', 'aeri'];
const MAX_EVO = 3;
const MAX_UPGRADE_LEVEL = 2;
const BOSS_HP_CAP = 120;

export function createDefaultSave() {
  return {
    version: 1,
    settings: { sfx: 0.7, music: 0.35, muted: false },
    stats: { totalCoins: 0, wins: 0, runsStarted: 0 },
    completed: false,
    best: null,
    // 2.0：关卡进度与各关最佳纪录（森林仍沿用上面的 best，避免破坏既有存档与测试口径）
    // 2.1：每关增加 stars（0~3），并按顺序解锁；森林额外记录 cleared 以便统一判断
    levels: {
      forest: { cleared: false, best: null, stars: 0, clears: 0 },
      ice: { cleared: false, best: null, stars: 0, clears: 0 },
      volcano: { cleared: false, best: null, stars: 0, clears: 0 },
      sky: { cleared: false, best: null, stars: 0, clears: 0 },
      genesis: { cleared: false, best: null, stars: 0, clears: 0 },
    },
    // 2.2：序章故事是否已观看（首次进入首页时播放一次）
    storySeen: false,
    // 3.0：开场动画（创世源核 → 四力 → 枯寂 → 豆豆诞生）是否已播放；可从「故事」重播
    openingSeen: false,
    // 9.0：开场动画回归——首次进入 9.0 首页时自动重播一次（之后可在首页「开场动画」随时重播）
    openingSeenV2: false,
    // 4.0：伙伴同行（苔苔 / 霜霜 / 焰焰 / 云云，通关对应世界后加入）与终章结局是否已观看
    companions: [],
    // 5.0：出战伙伴（最多 2 位同行）与已收录的对话 / 故事（心声回响）
    party: [],
    dialogSeen: [],
    endingSeen: false,
    // 2.1 成长系统：金币钱包、进化等级、金币升级、收藏徽章与敌人图鉴
    wallet: 0,
    evo: 1,
    upgrades: { vitality: 0, dash: 0, breath: 0 },
    // 8.0：旅者经验（等级由 Meta.profileInfo 推导）、纪念商店已购商品、纪念品收藏
    xp: 0,
    shopOwned: [],
    collection: { badges: [], enemies: [], souvenirs: [] },
    run: null,
  };
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function toInt(value, fallback = 0) {
  return Math.round(num(value, fallback));
}

function clampInt(value, min, max, fallback = min) {
  return clamp(toInt(value, fallback), min, max);
}

function stringList(value, limit = 400) {
  if (!Array.isArray(value)) return [];
  const result = [];
  const seen = new Set();
  for (const item of value) {
    if (typeof item !== 'string' || item.length > 40) continue;
    if (seen.has(item)) continue;
    seen.add(item);
    result.push(item);
    if (result.length >= limit) break;
  }
  return result;
}

function sanitizeSettings(raw) {
  const defaults = createDefaultSave().settings;
  if (!isPlainObject(raw)) return defaults;
  return {
    sfx: clamp(num(raw.sfx, defaults.sfx), 0, 1),
    music: clamp(num(raw.music, defaults.music), 0, 1),
    muted: Boolean(raw.muted),
  };
}

function sanitizeBest(raw) {
  if (!isPlainObject(raw)) return null;
  const score = num(raw.score, NaN);
  if (!Number.isFinite(score) || score < 0) return null;
  return {
    score: Math.round(score),
    time: Math.max(0, num(raw.time, 0)),
    coins: Math.max(0, toInt(raw.coins, 0)),
    fruits: clampInt(raw.fruits, 0, FRUIT_TOTAL, 0),
    fruitTotal: FRUIT_TOTAL,
    completedAt: Math.max(0, toInt(raw.completedAt, 0)),
  };
}

function sanitizeRun(raw) {
  // 只有“进行中”的存档才可继续。格式错误一律丢弃，不影响其他存档数据。
  if (!isPlainObject(raw) || raw.active !== true) return null;

  const maxHp = clampInt(raw.maxHp, PLAYER.maxHp, PLAYER.maxHp + MAX_UPGRADE_LEVEL, PLAYER.maxHp);
  const hp = clampInt(raw.hp, 1, maxHp, maxHp);
  const bossDefeated = Boolean(raw.bossDefeated);
  const bossHp = bossDefeated
    ? 0
    : clampInt(raw.bossHp, 1, Math.max(BOSS_MAX_HP, BOSS_HP_CAP), Math.max(BOSS_MAX_HP, BOSS_HP_CAP));
  const collected = stringList(raw.collected);
  const defeated = stringList(raw.defeated);
  // 果实数量以实际已收集的果实编号为准，避免极端脏数据造成 HUD 与地图不一致。
  const fruitCount = Math.min(FRUIT_TOTAL, collected.filter((id) => id.startsWith('fruit_')).length);
  const levelId = ['ice', 'volcano', 'sky', 'genesis'].includes(raw.levelId) ? raw.levelId : 'forest';
  const crystals = stringList(raw.crystals, 16);
  // 7.0：已突破的遭遇战（仅保留本关真实存在的场次 id）
  const validArenas = getArenas(levelId).map((a) => a.id);
  const arenas = stringList(raw.arenas, 16).filter((id) => validArenas.includes(id));
  // 8.0：已激活的路段（仅保留本关真实存在的路段 id）、已肃清路段与终章守护者进度（1..3）
  const segments = stringList(raw.segments, 20).filter((id) => id.startsWith(levelId + '_s'));
  const segmentsDone = stringList(raw.segmentsDone, 20).filter((id) => id.startsWith(levelId + '_s'));
  const bossTier = clampInt(raw.bossTier, 1, 3, 1);
  // 9.1：本关营地祝福只接受「本关营地伙伴」的合法 id，其余一律清空（不跨关、不继承脏数据）
  const campDef = getCamp(levelId);
  const campBuff = campDef && raw.campBuff === campDef.partnerId ? raw.campBuff : null;

  return {
    active: true,
    levelId,
    campBuff,
    checkpointIndex: clampInt(raw.checkpointIndex, 0, CHECKPOINT_COUNT - 1, 0),
    coins: Math.max(0, toInt(raw.coins, 0)),
    fruits: fruitCount,
    hp,
    maxHp,
    time: Math.max(0, num(raw.time, 0)),
    collected,
    defeated,
    crystals,
    // 6.0：本关内已相遇的同行伙伴（guest，离开关卡后清空；正式加入仍以 save.companions 为准）
    guests: stringList(raw.guests).filter((id) => COMPANION_IDS.includes(id)).slice(0, 4),
    arenas,
    segments,
    segmentsDone,
    bossTier,
    feathers: clampInt(raw.feathers, 0, 3, 0),
    chestOpened: Boolean(raw.chestOpened),
    bossHp,
    bossDefeated,
    damageTaken: clampInt(raw.damageTaken, 0, 99, 0),
    updatedAt: Math.max(0, toInt(raw.updatedAt, 0)),
  };
}

function sanitizeLevelRecord(raw, fallbackCleared = false) {
  const rec = isPlainObject(raw) ? raw : null;
  const cleared = rec ? rec.cleared === true || fallbackCleared : fallbackCleared;
  // 6.0：clears = 累计通关次数（首次通关记 1；之后每次通关 +1，用于「试炼」难度递增）
  const rawClears = rec ? clampInt(rec.clears, 0, 99, 0) : 0;
  return {
    cleared,
    best: rec ? sanitizeBest(rec.best) : null,
    stars: rec ? clampInt(rec.stars, 0, 3, 0) : 0,
    clears: cleared ? Math.max(1, rawClears) : 0,
  };
}

function sanitizeLevels(raw) {
  const src = isPlainObject(raw) ? raw : {};
  const out = {};
  for (const id of LEVEL_RECORD_IDS) out[id] = sanitizeLevelRecord(src[id]);
  return out;
}

function sanitizeUpgrades(raw) {
  const src = isPlainObject(raw) ? raw : {};
  return {
    vitality: clampInt(src.vitality, 0, MAX_UPGRADE_LEVEL, 0),
    dash: clampInt(src.dash, 0, MAX_UPGRADE_LEVEL, 0),
    breath: clampInt(src.breath, 0, MAX_UPGRADE_LEVEL, 0),
  };
}

function sanitizeCollection(raw) {
  const src = isPlainObject(raw) ? raw : {};
  const validSouvenirs = new Set(SOUVENIRS.map((s) => s.id));
  return {
    badges: stringList(src.badges, 24),
    enemies: stringList(src.enemies, 32),
    // 8.0：纪念品只保留真实存在的 id，避免脏数据把 HUD 计数 / 纪念堂进度撑大
    souvenirs: stringList(src.souvenirs, 24).filter((id) => validSouvenirs.has(id)),
  };
}

/** 把任意未知数据整理成合法存档；返回 null 表示整体不可用。 */
export function sanitizeSave(raw) {
  if (!isPlainObject(raw)) return null;
  const best = sanitizeBest(raw.best);
  const levels = sanitizeLevels(raw.levels);
  // 旧版存档只有 save.best 表示已通关森林：升级时同步写入 levels.forest，并至少记 1 星
  if (best) {
    levels.forest.cleared = true;
    if (levels.forest.stars < 1) levels.forest.stars = 1;
  }
  // 4.0 伙伴：按固定顺序去重清洗
  const companions = COMPANION_IDS.filter((id) => stringList(raw.companions, 8).includes(id));
  // 5.0 出战伙伴：最多 2 位且必须已拥有；老存档（无 party 字段或为空）默认取最近加入的两位
  const rawParty = stringList(raw.party, 4).filter((id) => companions.includes(id)).slice(0, 2);
  const party = rawParty.length ? rawParty : companions.slice(-2);
  // 5.0 已收录对话（心声回响）
  const dialogSeen = stringList(raw.dialogSeen, 120).filter((id) => /^[a-z0-9_]{3,32}$/.test(id));
  return {
    version: 1,
    settings: sanitizeSettings(raw.settings),
    stats: {
      totalCoins: Math.max(0, toInt(raw.stats?.totalCoins, 0)),
      wins: Math.max(0, toInt(raw.stats?.wins, 0)),
      runsStarted: Math.max(0, toInt(raw.stats?.runsStarted, 0)),
    },
    completed: Boolean(raw.completed),
    best,
    levels,
    wallet: Math.max(0, toInt(raw.wallet, 0)),
    xp: clampInt(raw.xp, 0, 999999, 0),
    shopOwned: stringList(raw.shopOwned, 32).filter((id) => SHOP_ITEMS.some((it) => it.id === id)),
    evo: clampInt(raw.evo, 1, MAX_EVO, 1),
    upgrades: sanitizeUpgrades(raw.upgrades),
    collection: sanitizeCollection(raw.collection),
    storySeen: Boolean(raw.storySeen),
    // 3.0 开场动画：新存档默认未看；从 2.x 升级上来的老存档（已有冒险痕迹）视为已看，避免突然重播打断回访玩家
    openingSeen:
      raw.openingSeen === undefined
        ? Boolean(raw.storySeen || raw.best || raw.completed || raw.run || (raw.stats && (raw.stats.runsStarted || raw.stats.wins)))
        : Boolean(raw.openingSeen),
    // 9.0 开场动画回归：老存档（8.0 及更早）没有该字段时视为未看——首次进入 9.0 自动重播一次，之后不再打扰
    openingSeenV2: Boolean(raw.openingSeenV2),
    // 4.0 伙伴与结局：老存档（3.0 及更早）没有这两个字段时安全补全为默认值
    companions,
    party,
    dialogSeen,
    endingSeen: Boolean(raw.endingSeen),
    run: sanitizeRun(raw.run),
  };
}

export class SaveSystem {
  constructor(key = SAVE_KEY) {
    this.key = key;
    this.available = true;
    this.corrupted = false;
    this.memory = null; // localStorage 不可用时的内存兜底
    this.data = this.load();
    // 存档损坏时立即把清洗后的默认存档写回，避免坏数据一直残留。
    if (this.corrupted) this.save(this.data);
  }

  load() {
    let raw = null;
    try {
      raw = window.localStorage.getItem(this.key);
    } catch {
      this.available = false;
      if (this.memory) {
        try {
          const parsed = JSON.parse(this.memory);
          return sanitizeSave(parsed) || createDefaultSave();
        } catch {
          return createDefaultSave();
        }
      }
      return createDefaultSave();
    }

    if (raw === null || raw === undefined) return createDefaultSave();

    try {
      const parsed = JSON.parse(raw);
      const clean = sanitizeSave(parsed);
      if (!clean) {
        this.corrupted = true;
        return createDefaultSave();
      }
      return clean;
    } catch {
      this.corrupted = true;
      return createDefaultSave();
    }
  }

  save(data) {
    this.data = data;
    try {
      const json = JSON.stringify(data);
      this.memory = json;
      window.localStorage.setItem(this.key, json);
      this.available = true;
      return true;
    } catch {
      this.available = false;
      try {
        this.memory = JSON.stringify(data);
      } catch {
        /* 忽略无法序列化的极端情况 */
      }
      return false;
    }
  }

  /** 清空全部存档（累计金币、最佳纪录、进行中的冒险、设置）。 */
  resetAll() {
    const fresh = createDefaultSave();
    this.corrupted = false;
    try {
      window.localStorage.removeItem(this.key);
    } catch {
      /* 忽略 */
    }
    this.memory = null;
    this.save(fresh);
    return fresh;
  }
}

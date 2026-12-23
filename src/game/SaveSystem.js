// 存档系统：localStorage 持久化 + 严格容错。
// 任何字段缺失、类型错误或 JSON 损坏都会安全地回退到默认值，绝不让游戏崩溃。

import {
  BOSS_MAX_HP,
  CHECKPOINT_COUNT,
  FRUIT_TOTAL,
  PLAYER,
  SAVE_KEY,
} from './config.js';

export function createDefaultSave() {
  return {
    version: 1,
    settings: { sfx: 0.7, music: 0.35, muted: false },
    stats: { totalCoins: 0, wins: 0, runsStarted: 0 },
    completed: false,
    best: null,
    // 2.0：关卡进度与各关最佳纪录（森林仍沿用上面的 best，避免破坏既有存档与测试口径）
    levels: { ice: { cleared: false, best: null } },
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

  const hp = clampInt(raw.hp, 1, PLAYER.maxHp, PLAYER.maxHp);
  const bossDefeated = Boolean(raw.bossDefeated);
  const bossHp = bossDefeated
    ? 0
    : clampInt(raw.bossHp, 1, BOSS_MAX_HP, BOSS_MAX_HP);
  const collected = stringList(raw.collected);
  const defeated = stringList(raw.defeated);
  // 果实数量以实际已收集的果实编号为准，避免极端脏数据造成 HUD 与地图不一致。
  const fruitCount = Math.min(FRUIT_TOTAL, collected.filter((id) => id.startsWith('fruit_')).length);
  const levelId = raw.levelId === 'ice' ? 'ice' : 'forest';
  const crystals = stringList(raw.crystals, 16);

  return {
    active: true,
    levelId,
    checkpointIndex: clampInt(raw.checkpointIndex, 0, CHECKPOINT_COUNT - 1, 0),
    coins: Math.max(0, toInt(raw.coins, 0)),
    fruits: fruitCount,
    hp,
    maxHp: PLAYER.maxHp,
    time: Math.max(0, num(raw.time, 0)),
    collected,
    defeated,
    crystals,
    chestOpened: Boolean(raw.chestOpened),
    bossHp,
    bossDefeated,
    updatedAt: Math.max(0, toInt(raw.updatedAt, 0)),
  };
}

function sanitizeLevels(raw) {
  const fresh = createDefaultSave().levels;
  if (!isPlainObject(raw)) return fresh;
  const ice = isPlainObject(raw.ice) ? raw.ice : null;
  return {
    ice: {
      cleared: ice ? ice.cleared === true : false,
      best: ice ? sanitizeBest(ice.best) : null,
    },
  };
}

/** 把任意未知数据整理成合法存档；返回 null 表示整体不可用。 */
export function sanitizeSave(raw) {
  if (!isPlainObject(raw)) return null;
  const defaults = createDefaultSave();
  return {
    version: 1,
    settings: sanitizeSettings(raw.settings),
    stats: {
      totalCoins: Math.max(0, toInt(raw.stats?.totalCoins, 0)),
      wins: Math.max(0, toInt(raw.stats?.wins, 0)),
      runsStarted: Math.max(0, toInt(raw.stats?.runsStarted, 0)),
    },
    completed: Boolean(raw.completed),
    best: sanitizeBest(raw.best),
    levels: sanitizeLevels(raw.levels),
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

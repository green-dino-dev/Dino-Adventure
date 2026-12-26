// 游戏主控制器：状态机、关卡运行、战斗判定、收集、存档与界面联动。
// 状态：menu → playing ⇄ paused → dying/victory → result → menu/playing

import {
  BOSS,
  FRUIT_TOTAL,
  PLAYER,
  VIEW,
  WORLD,
} from './config.js';
import { GameLoop } from './GameLoop.js';
import { Camera } from './Camera.js';
import { Renderer } from './Renderer.js';
import {
  GROUND_TOP,
} from './levels/ForestLevel.js';
import { DEFAULT_LEVEL_ID, getLevelDef } from './levels/Levels.js';
import {
  computeVictoryRewards,
  getPlayerMods,
  getTrialTier,
  isLevelUnlocked,
  isLevelCleared,
  getWorldByLevel,
  tierHpMul,
  tierRewardMul,
} from './Progression.js';
import { ENCOUNTER_RANGE, getEncounter } from './Encounters.js';
import {
  COMPANION_IDS,
  COMPANION_SLOTS,
  PARTY_LIMIT,
  addCompanionToParty,
  companionForWorld,
  getCompanionDef,
  getParty,
  hasCompanion,
  joinedCompanionIds,
  setParty as setPartyInSave,
} from './Companions.js';
import {
  ALL_DIALOGUE_IDS,
  DIALOGUE_TOTAL,
  getDialogue,
  lineDuration,
  speakerOf,
} from './Dialogues.js';
import { Dinosaur } from './entities/Dinosaur.js';
import { Enemy } from './entities/Enemy.js';
import { Projectile } from './entities/Projectile.js';
import { ventActiveHeight } from './levels/VolcanoLevel.js';
import { CINEMATIC_DURATION } from './Cinematic.js';
import { getArenas } from './CombatWaves.js';
import {
  ARENA,
  ARENA_LOCKS,
  CAMP_BLESSING,
  CAMP_TALK_RANGE,
  COMBAT_ONLY,
  ELITE,
  FINAL_BOSSES,
  FINAL_BOSS_COUNT,
  LEVEL_HP_MUL,
  MAX_BOSS_HP,
  MAX_BOSS_TOTAL_HP,
  MAX_ELITE_HP,
  MAX_JUMPS,
  MAX_MOB_HP,
  MAX_SEGMENT_MUL,
  MAX_SEGMENT_TIER,
  MAX_TOTAL_HP_MUL,
  MAX_TRIAL_TIER,
  PARTNER_CAMP_ONLY,
  PLAYER_CAP,
  SEGMENT,
  SEGMENT_HP_STEP,
  STORY_ENABLED,
  TRIAL_HP_STEP,
  arenaClearCoins,
  checkBalanceInvariants,
  enemyHpMul,
  finalBossDef,
  finalBossHp,
  levelHpMul,
  scaleEnemyHp,
  segmentClearCoins,
  segmentClearXp,
  segmentHpMul,
  segmentMul,
} from './Balance.js';
import {
  CAMP_SAFE_RADIUS,
  GENESIS_SPIKES,
  SOUVENIRS,
  applyLevelTweaks,
  getCamp,
  getSegments,
  getSouvenirs,
  segmentIndexAt,
  spikePhase,
} from './Journey.js';
import {
  MAX_PROFILE_LEVEL,
  SHOP_ITEMS,
  XP,
  addShopPurchaseBadges,
  addXp,
  buyShopItem as shopBuyItem,
  getShopItem,
  ownedShopItems,
  profileInfo,
  shopSummary,
  xpForLevel,
} from './Meta.js';

const RESULT_COLORS = ['#ff7c93', '#ffd44f', '#63cf5c', '#7fd6ff', '#ff9f5c', '#c9a0ff', '#ffffff'];
const HIT_COLORS = ['#fff3b0', '#ffd34d', '#ffffff', '#ffe27a'];
const FIRE_COLORS = ['#ff7b3a', '#ffb347', '#ffd75e', '#fff1a8'];
// Lv.3 霜焰龙：冰蓝与金色交织的霜焰粒子
const FROST_COLORS = ['#7fe3ff', '#a6f0ff', '#ffd75e', '#ffb347'];
// Lv.2 碧焰龙：青绿与金色交织的升级吐息粒子
const TEAL_COLORS = ['#7ff0d0', '#b8f7e4', '#ffd75e', '#ffb347'];
// 火山：熔岩弹 / 熔岩喷发用的橙红粒子
const LAVA_COLORS = ['#ff6a2f', '#ffb347', '#ffd166', '#fff3c4'];
const DUST_COLORS = ['#d9c7a0', '#c4aa7c', '#efe2c4'];
const ICE_DUST_COLORS = ['#eaf9ff', '#bfe8f7', '#ffffff'];
const VOLCANO_DUST_COLORS = ['#6b4a44', '#4a2a2a', '#c98a5a'];
// 3.0 苍穹之境：风刃 / 雷击 / 旋风 / 风之羽的云青与金白粒子
const WIND_COLORS = ['#d8fbff', '#7fe3ff', '#ffffff', '#ffe9a8'];
const SKY_DUST_COLORS = ['#eef8ff', '#cfe8fb', '#ffffff'];
const THUNDER_COLORS = ['#fff8c4', '#ffe27a', '#c9c2ff', '#ffffff'];
// 4.0 终章「生命源境」：枯寂（THE WITHERING）的暗金紫黑、残响之灵的淡紫与伙伴助力的四色粒子
const VOID_COLORS = ['#c9a0ff', '#ffd166', '#8a63d6', '#ffffff'];
const ECHO_COLORS = ['#b79be8', '#ffd166', '#e8dcff', '#5a3a8c'];
const EROSION_COLORS = ['#c9a0ff', '#6b3fb0', '#2a1a44', '#ffe6a8'];
const HEAL_COLORS = ['#b6f5a8', '#63cf5c', '#ffffff'];
const SHIELD_AID_COLORS = ['#d5f4ff', '#5fc8f0', '#ffffff'];
const EMBER_AID_COLORS = ['#ff8a4c', '#ffe1a1', '#fff3c4'];
const GENESIS_DUST_COLORS = ['#e6dcc4', '#c9b9e0', '#8a6a9a'];

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function aabb(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function rectsOverlap(a, b, pad = 0) {
  return a.x - pad < b.x + b.w && a.x + a.w + pad > b.x && a.y - pad < b.y + b.h && a.y + a.h + pad > b.y;
}

export class Game {
  constructor({ canvas, input, audio, saveSystem }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = input;
    this.audio = audio;
    this.saveSystem = saveSystem;
    this.save = saveSystem.data;
    this.ui = null;

    this.camera = new Camera({ width: WORLD.width, height: WORLD.height }, VIEW);
    this.renderer = new Renderer(this);
    this.loop = new GameLoop((dt, now) => this.tick(dt, now));

    this.state = 'menu';
    this.resultType = null;
    this.menuTime = 0;
    // 3.0 开场动画：首次进入时播放一次（可跳过），记录在 save.openingSeen
    this.cinematic = { active: false, time: 0, duration: CINEMATIC_DURATION };
    this.worldTime = 0;
    this.runTime = 0;
    this.level = null;
    this.dino = null;
    this.run = null;

    // 多关卡：当前关卡定义（默认微光森林，保持既有行为）
    this.levelId = DEFAULT_LEVEL_ID;
    this.levelDef = getLevelDef(DEFAULT_LEVEL_ID);
    this.worldWidth = WORLD.width;
    // 4.0：启动时即按通关进度补齐伙伴（兼容 3.0 老存档：已通关世界对应的伙伴自动加入队伍）
    this._syncCompanions();

    // 2.1 成长系统：由存档推导出的能力（最大生命 / 冲刺冷却 / 吐息伤害 / 滑翔 / 护盾）
    this.mods = getPlayerMods(this.save);
    this.maxHp = this.mods.maxHp;
    this.hp = this.mods.maxHp;
    this.damageTaken = 0;
    this.coins = 0;
    this.fruits = 0;
    this.feathers = 0;
    this.checkpointIndex = 0;
    this.zoneIndex = 0;
    this.bossDefeated = false;
    this.bossHpCache = BOSS.maxHp;

    this.collectedIds = new Set();
    this.defeatedIds = new Set();
    this.meleeHitIds = new Set();
    this.dropCounter = 0;
    this.projectileSerial = 0;

    this.projectiles = [];
    this.particles = [];
    this.ghosts = [];
    this.floatingTexts = [];
    this.shockwaves = [];
    this.enemyProjectiles = [];
    this.hitStop = 0;

    // 4.0 终章：同行的伙伴、伙伴助力计时与余烬弹；maxJumps 由云云的「风之托举」提升为 3
    this.activeCompanions = [];
    this.companionTimers = {};
    this.companionBolts = [];
    this.maxJumps = 2;
    // 5.0 心声回响：对话队列（非阻塞，自动推进；玩家可按 E / 点击对话框继续）
    this.dialog = { queue: [], active: null, index: 0, time: 0, duration: 0 };
    this.bossPhase2Announced = false;
    this.combatTimer = 0; // 6.2：最近一次战斗行为后的计时（伙伴安全互动判定）
    // 6.0 同行之心：关卡内相遇的同行伙伴（guest）、相遇点、连击与试炼难度
    this.guestCompanions = [];
    this.encounter = null;
    this.pendingGuest = null;
    this.combo = { count: 0, timer: 0, best: 0 };
    this.trialTier = 0;
    this.enemyHpMul = 1;
    // 7.0 遭遇战（8.0 已停用，仅保留状态字段供旧调试接口读取）
    this.arenas = [];
    this.clearedArenaIds = new Set();
    // 8.0 路段 / 伙伴营地 / 纪念品 / 归寂尖刺 / 终章三守护者连战
    this.segments = [];
    this.runSegments = new Set();
    this.clearedSegments = new Set();
    this.camp = null;
    this.nearCamp = false;
    // 9.1：营地祝福——与营地伙伴互动后记录其 id，本关内其助力生效（离开关卡 / 重开即清）
    this.campBuff = null;
    this.souvenirs = [];
    this.spikes = [];
    this.bossTier = 1;
    this.bossPending = null;
    this.xpGained = 0;

    this.dyingTimer = 0;
    this.victoryTimer = 0;
    this.confettiTimer = 0;
    this.autosaveTimer = 0;
    this.lastBarrierHintAt = -99;
    this.lastResult = null;

    this.audio.applySettings(this.save.settings);
    this._createDebugApi();
  }

  setUI(ui) {
    this.ui = ui;
  }

  start() {
    this.loop.start();
  }

  // ================================================================== 主循环

  tick(dt, now) {
    if (this.state === 'playing') {
      if (this.input.consumePressed('pause')) {
        this.pause();
      } else {
        // 8.0：E 推进对话；在伙伴营地且正在播放区域见闻/瞬时台词时，第一下 E 直接与伙伴交谈
        if (this.input.consumePressed('dialog')) {
          const atCamp = Boolean(this.camp && this.camp.near);
          const filler = this._isFillerDialogue(this.dialog.active);
          if (this.dialog.active && !(atCamp && filler)) {
            this.advanceDialog();
          } else {
            if (filler) this._dismissActiveFiller();
            this.talkToPartner();
          }
        }
        // 8.0：X 跳过当前及排队中的全部剧情对话
        if (this.input.consumePressed('skip')) this.skipStory();
        this._updateDialog(dt);
        if (this.hitStop > 0) {
          // 命中顿帧：短暂放慢世界时间，但不吞掉任何输入（输入仍在 updatePlaying 中处理）
          this.hitStop = Math.max(0, this.hitStop - dt);
          this.updatePlaying(dt * 0.18);
        } else {
          this.updatePlaying(dt);
        }
      }
    } else if (this.state === 'paused') {
      if (this.input.consumePressed('pause')) this.resume();
    } else if (this.state === 'menu') {
      if (this.cinematic && this.cinematic.active) {
        // 8.0：开场动画可按 X / Esc 跳过
        if (this.input.consumePressed('skip') || this.input.consumePressed('pause')) {
          this.skipCinematic();
        } else {
          this.cinematic.time += dt;
          if (this.cinematic.time >= this.cinematic.duration) this.finishCinematic();
        }
      } else {
        this.menuTime += dt;
      }
    } else if (this.state === 'dying') {
      this.updateDying(dt);
    } else if (this.state === 'victory') {
      this.updateVictory(dt);
    } else if (this.state === 'result') {
      this.updateResult(dt);
    }

    this.input.clearFrame();
    this.render(now);
  }

  render() {
    if (this.state === 'menu' || !this.level) {
      if (this.cinematic && this.cinematic.active) {
        this.renderer.renderCinematic(this.cinematic.time);
      } else {
        this.renderer.renderMenu(this.menuTime);
      }
    } else {
      this.renderer.renderGame();
    }
  }

  // ================================================================== 开场动画（Cinematic）

  /** 播放开场动画（仅首页状态；首次进入自动播放，已看过的玩家也可从首页「开场动画」随时重播）。 */
  startCinematic() {
    if (this.state !== 'menu') return false;
    // 9.0：开场动画回归——8.0 误留的 COMBAT_ONLY 早退已移除，首页与首次进入都会正常播放
    this.cinematic.active = true;
    this.cinematic.time = 0;
    this.ui?.showCinematic?.();
    return true;
  }

  /** 跳过开场动画：视为已观看并回到首页。 */
  skipCinematic() {
    if (!this.cinematic || !this.cinematic.active) return false;
    this.finishCinematic();
    return true;
  }

  finishCinematic() {
    if (!this.cinematic) return;
    const wasActive = this.cinematic.active;
    this.cinematic.active = false;
    this.cinematic.time = 0;
    if (wasActive) {
      this.menuTime = 0;
      this.save.openingSeen = true;
      this.save.openingSeenV2 = true;
      this.saveSystem.save(this.save);
    }
    this.ui?.hideCinematic?.();
  }

  // ================================================================== 开始 / 继续 / 暂停 / 重开 / 返回首页

  /** 新开一局（会覆盖进行中的存档，但保留累计金币、最佳纪录与设置）。levelId 缺省为森林。 */
  newGame(levelId = DEFAULT_LEVEL_ID) {
    if (this.state !== 'menu') return false;
    const def = getLevelDef(levelId);
    // 2.1：关卡按顺序解锁；未解锁时不进入，并提示条件
    if (!isLevelUnlocked(this.save, def.id)) {
      const world = getWorldByLevel(def.id);
      this.ui?.toast(`关卡尚未解锁：${world?.unlock?.text || '先通关上一章'}`, 'warn', 2400);
      return false;
    }
    this.audio.unlock();
    this._startFreshRun(def.id);
    return true;
  }

  /**
   * 4.0：按通关进度补齐伙伴（兼容 3.0 老存档：已通关某世界但尚未记录伙伴时自动加入）。
   * 伙伴在通关对应世界后加入队伍：森林→苔苔、冰洞→霜霜、火山→焰焰、天空→云云。
   */
  _syncCompanions() {
    // 8.0：伙伴只驻守关卡里的「伙伴营地」，不参战、不助力、不三段跳；已拥有伙伴与对话收录保持原样
    if (PARTNER_CAMP_ONLY) {
      if (!Array.isArray(this.save.companions)) this.save.companions = [];
      if (!Array.isArray(this.save.dialogSeen)) this.save.dialogSeen = [];
      this.save.party = [];
      return [];
    }
    if (COMBAT_ONLY) {
      this.save.party = [];
      this.save.companions = [];
      this.save.dialogSeen = [];
      return [];
    }
    if (!Array.isArray(this.save.companions)) this.save.companions = [];
    const added = [];
    for (const worldId of ['forest', 'ice', 'volcano', 'sky']) {
      const comp = companionForWorld(worldId);
      if (!comp) continue;
      if (!this.save.companions.includes(comp.id) && isLevelCleared(this.save, worldId)) {
        this.save.companions.push(comp.id);
        added.push(comp.id);
        addCompanionToParty(this.save, comp.id);
      }
    }
    // 5.0：确保出战队伍始终合法（最多 2 位已拥有伙伴；缺失时回退到最近加入的两位）
    this.save.party = getParty(this.save);
    return added;
  }

  _refreshMods() {
    this.mods = getPlayerMods(this.save);
    return this.mods;
  }

  /** 首页进化 / 升级后同步玩家能力（供 UI 在菜单状态调用）。 */
  refreshMods() {
    return this._refreshMods();
  }

  continueGame() {
    this.audio.unlock();
    const saved = this.save.run;
    if (!saved || !saved.active) {
      this.ui?.syncHome();
      return;
    }
    if (this.state !== 'menu') return;
    this.levelId = saved.levelId === 'ice' ? 'ice' : saved.levelId === 'volcano' ? 'volcano' : saved.levelId === 'sky' ? 'sky' : saved.levelId === 'genesis' ? 'genesis' : DEFAULT_LEVEL_ID;
    this.levelDef = getLevelDef(this.levelId);
    this._syncCompanions();
    this._refreshMods();
    const copy = {
      ...saved,
      collected: [...saved.collected],
      defeated: [...saved.defeated],
      crystals: [...(saved.crystals || [])],
    };
    this.run = copy;
    this.save.run = copy;
    this._beginGame(true);
    this.audio.startMusic(this.levelDef.music);
  }

  /** 结算界面「继续冒险」：进入刚刚解锁的下一关。 */
  startLevelFromResult(levelId) {
    if (this.state !== 'result') return false;
    const def = getLevelDef(levelId);
    if (!isLevelUnlocked(this.save, def.id)) return false;
    this.audio.unlock();
    this._startFreshRun(def.id);
    return true;
  }

  _startFreshRun(levelId = DEFAULT_LEVEL_ID) {
    const def = getLevelDef(levelId);
    this.levelId = def.id;
    this.levelDef = def;
    this._syncCompanions();
    this._refreshMods();
    // 6.0：已通关的关卡再次挑战时自动进入「试炼」难度（每通关一次试炼等级 +1）
    const tier = getTrialTier(this.save, def.id);
    const baseBossHp = def.hasBoss ? (def.id === 'genesis' ? finalBossDef(1).baseHp : def.bossHp || BOSS.maxHp) : 0;
    const hpMul = enemyHpMul(def.id, tier);
    const freshRun = {
      active: true,
      levelId: def.id,
      guests: [],
      // 9.1：本关营地祝福（与伙伴互动后写入，读档恢复；新一局从空开始）
      campBuff: null,
      arenas: [],
      segments: [],
      segmentsDone: [],
      bossTier: 1,
      checkpointIndex: 0,
      coins: 0,
      fruits: 0,
      feathers: 0,
      hp: this.mods.maxHp,
      maxHp: this.mods.maxHp,
      time: 0,
      collected: [],
      defeated: [],
      crystals: [],
      chestOpened: false,
      bossHp: def.hasBoss ? scaleEnemyHp(baseBossHp, hpMul, { boss: true }) : 0,
      bossDefeated: false,
      damageTaken: 0,
      updatedAt: Date.now(),
    };
    this.run = freshRun;
    this.save.run = freshRun;
    this.save.stats.runsStarted = (this.save.stats.runsStarted || 0) + 1;
    this._beginGame(false);
    this.audio.startMusic(def.music);
  }

  _beginGame(isContinue) {
    const run = this.run;
    const def = this.levelDef;

    this.state = 'playing';
    this.resultType = null;
    this.lastResult = null;
    this.level = def.createState();
    this.level.regions = def.regions;
    this.level.getRegionIndex = def.getRegionIndex;
    // 8.0：关卡微调（为伙伴营地让出安全区、修正个别敌人 / 机关位置）
    applyLevelTweaks(this.level, def.id);
    this.worldWidth = def.worldWidth;
    this.camera.bounds = { width: def.worldWidth, height: WORLD.height };

    this._refreshMods();
    this.collectedIds = new Set(run.collected);
    this.defeatedIds = new Set(run.defeated);
    this.maxHp = this.mods.maxHp;
    this.hp = clamp(Math.round(run.hp), 1, this.maxHp);
    this.damageTaken = Math.max(0, Math.round(run.damageTaken || 0));
    this.coins = Math.max(0, run.coins || 0);
    this.fruits = clamp(run.fruits || 0, 0, FRUIT_TOTAL);
    this.checkpointIndex = clamp(run.checkpointIndex || 0, 0, this.level.checkpoints.length - 1);
    this.bossDefeated = def.hasBoss ? Boolean(run.bossDefeated) : false;
    // 6.0：试炼难度——已通关的关卡再次挑战时敌人与 Boss 的生命按试炼等级提升
    this.trialTier = getTrialTier(this.save, def.id);
    // 7.0：敌人生命倍率统一走 Balance（关卡曲线 × 试炼），总倍率上限 3.0、Boss 上限 120
    this.enemyHpMul = enemyHpMul(def.id, this.trialTier);
    // 8.0：终章三位守护者连战——bossTier 记录当前第几位（1 寂影 → 2 黯潮 → 3 枯寂）
    this.bossTier = def.id === 'genesis' ? clamp(Math.round(Number(run.bossTier) || 1), 1, FINAL_BOSS_COUNT) : 1;
    const bossMaxHp = !def.hasBoss
      ? 0
      : def.id === 'genesis'
        ? finalBossHp(this.bossTier, this.enemyHpMul)
        : scaleEnemyHp(def.bossHp || BOSS.maxHp, this.enemyHpMul, { boss: true });
    this.bossHpCache = def.hasBoss
      ? this.bossDefeated
        ? 0
        : clamp(run.bossHp || bossMaxHp, 1, bossMaxHp)
      : 0;
    this.runTime = Math.max(0, run.time || 0);
    this.worldTime = 0;

    // 根据存档过滤已收集的收集物 / 已击败的敌人，并恢复宝箱、屏障和 Boss 血量
    this.level.coins = this.level.coins.filter((c) => !this.collectedIds.has(c.id));
    this.level.fruits = this.level.fruits.filter((f) => !this.collectedIds.has(f.id));
    this.level.chest.opened = Boolean(run.chestOpened);
    if (this.level.feathers) {
      // 风之羽：已拾取的过滤掉，数量按剩余未拾取反推（兼容旧存档）
      const featherTotal = this.level.featherTotal || this.level.feathers.length;
      this.level.feathers = this.level.feathers.filter((f) => !this.collectedIds.has(f.id));
      this.feathers = clamp(featherTotal - this.level.feathers.length, 0, featherTotal);
    } else {
      this.feathers = 0;
    }
    if (this.level.crystals) {
      // 冰晶钥匙：已拾取的过滤掉；已融化冰块从碰撞体移除
      this.level.crystals = this.level.crystals.filter((c) => !this.collectedIds.has(c.id));
      this.level.solids = this.level.solids.filter((s) => !(s.breakable && this.collectedIds.has(s.id)));
    }
    const barrierOpen = def.hasBoss ? this.bossDefeated : Boolean(this.level.crystals && this.level.crystals.length === 0);
    this.level.barrier.open = barrierOpen;
    if (this.level.gate) this.level.gate.open = barrierOpen;

    this.level.enemies = this.level.enemies
      .filter((def) => {
        if (def.id === 'boss') {
          if (this.bossDefeated) return false;
          return !this.defeatedIds.has('boss');
        }
        return !this.defeatedIds.has(def.id);
      })
      .map((d) => {
        const scaled = d.type === 'boss'
          ? {
              ...d,
              hp: bossMaxHp,
              ...(def.id === 'genesis' ? { eonTier: this.bossTier, baseHp: finalBossDef(this.bossTier).baseHp } : {}),
            }
          : { ...d, hp: scaleEnemyHp(d.hp, this.enemyHpMul) };
        return new Enemy(scaled, { bossHp: d.id === 'boss' ? this.bossHpCache : undefined });
      });

    // 检查点：恢复已点亮的灯笼
    for (let i = 0; i < this.level.checkpoints.length; i += 1) {
      this.level.checkpoints[i].active = i <= this.checkpointIndex;
    }
    const cp = this.level.checkpoints[this.checkpointIndex];
    const spawnX = cp.x - PLAYER.width / 2;
    const spawnY = GROUND_TOP - PLAYER.height;

    this.dino = new Dinosaur({ x: spawnX, y: spawnY });
    this.dino.onGround = true;
    this.dino.coyoteTimer = PLAYER.coyoteTime;
    if (isContinue) this.dino.invulnTimer = 0.9;

    this.zoneIndex = this.level.getRegionIndex(this.dino.centerX);
    this.projectiles = [];
    this.particles = [];
    this.ghosts = [];
    this.floatingTexts = [];
    this.shockwaves = [];
    this.meleeSlashes = [];
    this.enemyProjectiles = [];
    this.hitStop = 0;
    this.meleeHitIds.clear();
    this.dashHitIds = new Set();
    this.dropCounter = 0;
    this.combatTimer = 0;
    this.dyingTimer = 0;
    this.victoryTimer = 0;
    this.confettiTimer = 0;
    this.autosaveTimer = 1.2;
    this.lastBarrierHintAt = -99;

    // 5.0 心声回响：出战伙伴（save.party，最多 2 位）在所有世界跟随豆豆；
    // 同行助力（治疗 / 庇护 / 余烬援护 / 三段跳）在终章「生命源境」与云云同行时生效。
    // 7.0 纯战斗：伙伴系统整体关闭（不出战、不助力、不三段跳、无相遇点）
    this.activeCompanions = [];
    this.companionTimers = {};
    this.companionBolts = [];
    this.campBuff = null;
    this._eonEvents = [];
    this.guestCompanions = [];
    this.pendingGuest = null;
    this.encounter = null;
    this.combo = { count: 0, timer: 0, best: 0 };
    this.maxJumps = MAX_JUMPS;
    this.bossPending = null;
    this.xpGained = 0;
    // 7.0 遭遇战停用（ARENA_LOCKS=false）：8.0 改用路段推进 + 伙伴营地 + 纪念品 + 归寂尖刺
    this.arenas = [];
    this.clearedArenaIds = new Set();
    this.runSegments = new Set();
    this.clearedSegments = new Set();
    this._initJourney(def.id, run);
    if (this.level.erosions) this.level.erosions = [];
    // Boss 阶段播报：从存档恢复时若已过半血则视为已播报，避免重复触发
    const bossAtStart = this.level.enemies.find((e) => e.id === 'boss');
    this.bossPhase2Announced = Boolean(bossAtStart && bossAtStart.phase2);
    // 清空上一局残留的对话队列
    this.resetDialogue();

    this.camera.bounds = { width: def.worldWidth, height: WORLD.height };
    this.camera.snapTo(this.dino);

    this.ui?.enterGameplay();
    this.ui?.updateHUD(this.getHudInfo());
    this.ui?.showZoneBanner(this.level.regions[this.zoneIndex], true);
    if (isContinue) {
      this.ui?.toast('已恢复上次的冒险进度，继续出发吧！', 'success', 2200);
    }
    // 5.0：踏入世界 / 带上伙伴时的开场对话（每个世界、每位伙伴的对话只自动触发一次）
    this._queueLevelIntroDialogues();

    this._syncRun();
    this.persist();
  }

  // ================================================================== 8.0 归途：路段 / 营地 / 纪念品 / 尖刺

  /**
   * 初始化本关的 8.0 旅途内容：路段状态、伙伴营地（安全平台）、纪念品、归寂尖刺。
   * 读档时已激活但尚未清空的路段会立即补出剩余敌人（已击败的按 defeatedIds 跳过）。
   */
  _initJourney(levelId, run) {
    const saved = new Set(Array.isArray(run && run.segments) ? run.segments : []);
    const done = new Set(Array.isArray(run && run.segmentsDone) ? run.segmentsDone : []);
    this.segments = getSegments(levelId).map((s) => ({ ...s, activated: saved.has(s.id), cleared: done.has(s.id), spawned: false }));
    this.runSegments = new Set(saved);
    this.clearedSegments = new Set(done);
    // 伙伴营地（安全平台：周围没有任何敌人与机关）
    const campDef = getCamp(levelId);
    if (campDef) {
      this.camp = { ...campDef, met: false, near: false };
      const deckId = `${campDef.id}_deck`;
      if (!this.level.platforms.some((p) => p.id === deckId)) {
        this.level.platforms.push({ id: deckId, x: campDef.x, y: campDef.y, w: campDef.w, h: 16, style: 'camp', camp: true });
      }
      this.camp.met = this._hasSeenDialogue(campDef.first) || (Array.isArray(this.save.companions) && this.save.companions.includes(campDef.partnerId));
      // 9.1：恢复本关已获得的营地祝福（读档继续时；仅接受与本关营地伙伴一致的 id）
      this.campBuff = CAMP_BLESSING && run && typeof run.campBuff === 'string' && run.campBuff === campDef.partnerId ? campDef.partnerId : null;
      this._refreshMaxJumps();
    } else {
      this.camp = null;
      this.campBuff = null;
    }
    this.nearCamp = false;
    // 纪念品：只保留尚未收录的
    const owned = new Set(Array.isArray(this.save.collection?.souvenirs) ? this.save.collection.souvenirs : []);
    this.souvenirs = getSouvenirs(levelId).filter((s) => !owned.has(s.id)).map((s) => ({ ...s, taken: false }));
    this.level.souvenirs = this.souvenirs;
    // 归寂尖刺（仅终章）：按世界时间循环升降。注意：spec.up 是「升起时长（秒）」，运行期布尔状态另存为 raised，不能覆盖 up
    this.spikes = levelId === 'genesis' ? GENESIS_SPIKES.map((s) => ({ ...s, raised: false, rise: 0 })) : [];
    this.level.spikes = this.spikes;
    // 出生点所在路段立即激活（检查点越过路段起点也算）
    const startX = this.dino ? this.dino.centerX : 0;
    for (const seg of this.segments) {
      if (!seg.activated && seg.startX <= startX + 20) seg.activated = true;
    }
    // 9.0：全部路段的敌人开局就在场景里就位（未激活路段处于沉睡状态，远远就能看见），
    // 踏入路段只是把它们唤醒——不再凭空冒出来偷袭玩家。
    for (const seg of this.segments) {
      if (seg.activated) this.runSegments.add(seg.id);
      if (seg.cleared) {
        seg.spawned = true;
        continue;
      }
      if (seg.activated) this._spawnJourneySegment(seg);
      else this._spawnJourneySegment(seg, { dormant: true });
    }
  }

  /**
   * 预生成某个路段的敌人（不封锁走位；已击败或已存在的不重复生成）。
   * dormant = true 时敌人以「沉睡」姿态直接站在场景里（不行动、不伤人、不可被攻击），
   * 等玩家踏入该路段时由 `_wakeJourneySegment` 唤醒。
   */
  _spawnJourneySegment(seg, opts = {}) {
    if (!seg || seg.cleared) return 0;
    const dormant = Boolean(opts && opts.dormant);
    if (!dormant) {
      seg.activated = true;
      if (!this.runSegments.has(seg.id)) this.runSegments.add(seg.id);
    }
    const mul = segmentHpMul(this.levelId, this.trialTier || 0, seg.tier);
    let spawned = 0;
    seg.enemies.forEach((spec, idx) => {
      const id = `${seg.id}_e${idx + 1}`;
      if (this.defeatedIds.has(id)) return;
      if (this.level.enemies.some((e) => e.id === id)) return;
      const elite = Boolean(spec.elite);
      const def = {
        ...spec,
        id,
        segmentId: seg.id,
        drop: Math.round((spec.drop ?? 1) * (elite ? ELITE.dropMul : 1)),
        hp: scaleEnemyHp(spec.hp ?? 1, mul, { elite }),
      };
      const enemy = new Enemy(def);
      enemy.elite = elite;
      enemy.segmentId = seg.id;
      enemy.dormant = dormant;
      this.level.enemies.push(enemy);
      spawned += 1;
    });
    seg.spawned = true;
    return spawned;
  }

  /** 9.0：唤醒某个路段里沉睡的敌人（已在场，只是睁眼开战——不再有突兀的凭空出现特效）。 */
  _wakeJourneySegment(seg) {
    if (!seg) return 0;
    let woken = 0;
    for (const e of this.level.enemies) {
      if (e.segmentId === seg.id && e.alive && e.dormant) {
        e.awakeFromDormant();
        woken += 1;
        // 苏醒的小提示：头顶「!」+ 少量星屑，让玩家一眼看出它醒了
        this.addFloatingText(e.centerX, e.y - 18, '!', e.elite ? '#ffd166' : '#ffe9a8', e.elite ? 20 : 16);
        this.spawnBurst(e.centerX, e.centerY, e.elite ? 10 : 5, e.elite ? ['#ffd166', '#fff3c4', '#ffffff'] : ['#fff3c4', '#ffffff'], 90, {
          gravity: -30,
          lifeMin: 0.18,
          lifeMax: 0.38,
          sizeMin: 2,
          sizeMax: e.elite ? 5 : 3,
          glow: true,
        });
      }
    }
    return woken;
  }

  /** 每帧推进：伙伴营地靠近判定、路段激活 / 肃清、归寂尖刺、纪念品拾取、终章下一任守护者登场。 */
  _updateJourney(dt) {
    const d = this.dino;
    if (!d || !this.level) return;
    // 伙伴营地靠近判定
    if (this.camp) {
      const onDeck = Math.abs(d.y + d.height - this.camp.y) <= 28;
      const near = onDeck && Math.abs(d.centerX - this.camp.partnerX) <= CAMP_TALK_RANGE + 40;
      this.camp.near = near;
      this.nearCamp = near;
    } else {
      this.nearCamp = false;
    }
    // 路段推进：踏入新路段即激活（不封锁、不停步）；该段敌人早已沉睡在场景中，此处只是唤醒它们
    if (this.segments.length) {
      const idx = segmentIndexAt(this.levelId, d.centerX);
      for (const seg of this.segments) {
        if (seg.cleared || seg.activated) continue;
        if (seg.index <= idx) {
          seg.activated = true;
          if (!this.runSegments.has(seg.id)) this.runSegments.add(seg.id);
          // 兼容性兜底：若该段敌人未预先就位（如异常旧存档），补生成
          if (!seg.spawned) this._spawnJourneySegment(seg);
          else this._wakeJourneySegment(seg);
          this.ui?.toast(`路段 ${seg.index + 1}/${this.segments.length} · ${seg.name}（威胁 ${'★'.repeat(seg.tier)}）`, 'info', 1700);
          // 唤醒瞬间给一个短暂的顿帧与镜头反馈，强调「它们醒了」而不是「它们来了」
          this.camera.addShake(2, 0.1);
        }
      }
      for (const seg of this.segments) {
        if (!seg.activated || seg.cleared) continue;
        const alive = this.level.enemies.some((e) => e.alive && e.segmentId === seg.id);
        if (alive) continue;
        // 路段清空（不含营地等 0 敌人路段）：给金币与经验，不封锁、不强制停留
        seg.cleared = true;
        this.clearedSegments.add(seg.id);
        if (seg.enemies.length > 0) {
          const coins = segmentClearCoins(seg.tier);
          this.coins += coins;
          this.addFloatingText(d.centerX, d.y - 22, `路段肃清 +${coins} 金币`, '#ffe27a', 16);
          this._gainXp(segmentClearXp(seg.tier), d.centerX, d.y - 40, true);
          this.audio.coinPickup?.();
        }
      }
    }
    // 归寂尖刺：定时升降；升起时碰到扣 1 点生命（走位 / 跳跃 / 冲刺均可躲）
    if (this.spikes.length) {
      for (const sp of this.spikes) {
        const f = spikePhase(sp, this.worldTime);
        sp.raised = f.up;
        sp.rise = f.rise;
        if (f.up && f.rise > 0.55) {
          const body = { x: d.x + 4, y: d.y + 4, w: d.width - 8, h: d.height - 6 };
          const box = { x: sp.x + 2, y: GROUND_TOP - 30, w: sp.w - 4, h: 30 };
          if (aabb(body, box)) this.damagePlayer(1, sp.x + sp.w / 2, 'spike');
        }
      }
    }
    // 纪念品：靠近即收录（永久保存到 save.collection.souvenirs）
    for (const s of this.souvenirs) {
      if (s.taken) continue;
      if (Math.abs(d.centerX - s.x) <= 28 && Math.abs(d.y + d.height / 2 - s.y) <= 36) {
        this._collectSouvenir(s);
      }
    }
    // 终章：下一位守护者登场（换场 1.5 秒，给玩家喘息与整理站位的时机）
    if (this.bossPending) {
      this.bossPending.timer -= dt;
      if (this.bossPending.timer <= 0 && this.state === 'playing' && !this.isDialoguePhase()) {
        this._spawnNextFinalBoss();
      }
    }
  }

  _collectSouvenir(s) {
    if (!s || s.taken) return false;
    s.taken = true;
    this.save.collection = this.save.collection || { badges: [], enemies: [], souvenirs: [] };
    if (!Array.isArray(this.save.collection.souvenirs)) this.save.collection.souvenirs = [];
    const isNew = !this.save.collection.souvenirs.includes(s.id);
    if (isNew) this.save.collection.souvenirs.push(s.id);
    this.addFloatingText(s.x, s.y - 14, `纪念品 · ${s.name}`, '#ffe27a', 18);
    this.ui?.toast(`获得纪念品「${s.name}」——已收录进冒险手册的纪念堂！`, 'success', 2600);
    this.spawnBurst(s.x, s.y, 16, ['#ffd166', '#fff3c4', '#ffffff', '#ffb347'], 180, {
      gravity: 140,
      lifeMin: 0.28,
      lifeMax: 0.6,
      sizeMin: 2,
      sizeMax: 5,
      glow: true,
    });
    if (isNew) {
      this._gainXp(XP.souvenir, s.x, s.y - 34, true);
      const total = this.save.collection.souvenirs.length;
      if (total >= 8) this._awardBadge('souvenir_8');
      if (total >= SOUVENIRS.length) this._awardBadge('souvenir_all');
    }
    this._syncRun();
    this.persist();
    return isNew;
  }

  /** 增加旅者经验；upToasts 控制是否弹等级提升提示。 */
  _gainXp(amount, fx, fy, silent = false) {
    const res = addXp(this.save, amount);
    if (res.gain <= 0) return res;
    this.xpGained = (this.xpGained || 0) + res.gain;
    if (!silent && fx !== undefined && fy !== undefined) {
      this.addFloatingText(fx, fy, `+${res.gain} 经验`, '#c9a0ff', 14);
    }
    if (res.leveledUp) {
      this.audio.victory?.();
      this.ui?.toast(`旅者等级提升！Lv.${res.level} · ${res.title}`, 'success', 2800);
      if (this.dino) this.addFloatingText(this.dino.centerX, this.dino.y - 34, `Lv.${res.level} · ${res.title}`, '#ffe27a', 20);
      this.spawnBurst(this.dino ? this.dino.centerX : 0, this.dino ? this.dino.centerY : 0, 22, ['#ffd166', '#c9a0ff', '#fff3c4', '#ffffff'], 220, {
        gravity: -60,
        lifeMin: 0.4,
        lifeMax: 0.9,
        sizeMin: 3,
        sizeMax: 6,
        glow: true,
      });
    }
    return res;
  }

  /** 授予徽章（去重）。 */
  _awardBadge(id) {
    if (!id) return false;
    this.save.collection = this.save.collection || { badges: [], enemies: [], souvenirs: [] };
    if (!Array.isArray(this.save.collection.badges)) this.save.collection.badges = [];
    if (this.save.collection.badges.includes(id)) return false;
    this.save.collection.badges.push(id);
    return true;
  }

  /** 区域见闻 / 瞬时台词：不阻塞、不占「剧情」优先级（营地按 E 时直接让位给伙伴对话）。 */
  _isFillerDialogue(def) {
    return Boolean(def && (def.transient || def.category === 'lore'));
  }

  /** 收起当前正在播放的见闻 / 瞬时台词（若有排队则接着播下一条）。 */
  _dismissActiveFiller() {
    const d = this.dialog;
    if (!d || !this._isFillerDialogue(d.active)) return false;
    d.active = null;
    d.index = 0;
    d.time = 0;
    d.duration = 0;
    if (d.queue.length) this._advanceDialogQueue();
    else this.ui?.hideDialog?.();
    return true;
  }

  /** 8.0：在伙伴营地与伙伴交谈（第一次是正式相遇，之后是闲聊，可重复）。 */
  talkToPartner() {
    const camp = this.camp;
    if (!camp || this.state !== 'playing' || !this.dino) return false;
    if (this.dialog && this.dialog.active) {
      if (!this._isFillerDialogue(this.dialog.active)) return false;
      this._dismissActiveFiller();
    }
    if (!camp.near) return false;
    // 首次相遇以「营地是否已结识」为准：跳过相遇对话后再次按 E 进入闲聊，不重复同一段相遇
    const firstTime = !camp.met && !this._hasSeenDialogue(camp.first);
    const id = firstTime && getDialogue(camp.first) ? camp.first : camp.repeat;
    if (!getDialogue(id)) return false;
    let metNow = false;
    if (!Array.isArray(this.save.companions)) this.save.companions = [];
    if (!this.save.companions.includes(camp.partnerId)) {
      this.save.companions.push(camp.partnerId);
      metNow = true;
    }
    if (!camp.met) {
      camp.met = true;
      if (metNow) {
        this._gainXp(XP.firstMeeting, camp.partnerX, camp.y - 70, false);
        this.ui?.toast(`在营地遇见了${getCompanionDef(camp.partnerId)?.name || '伙伴'}！按 E 可以随时找 TA 聊天。`, 'success', 2400);
      }
    }
    // 9.1：与营地伙伴互动（首次相遇或日常闲聊）后，本关获得该伙伴的「营地祝福」
    this._grantCampBlessing(camp);
    const def = getDialogue(id);
    // 重复闲聊允许再次播放（onlyOnce: false）；首次相遇对话按已收录去重
    const queued = firstTime ? this.queueDialog(def) : this.queueDialog({ ...def, onlyOnce: false });
    this._prioritizeDialogue();
    this.audio.click?.();
    this._syncRun();
    this.persist();
    return queued || Boolean(this.dialog && this.dialog.active);
  }

  /**
   * 9.1：营地祝福——与营地伙伴互动后，本关获得该伙伴的「助力」（生命之叶 / 霜晶庇护 / 余烬援护 / 风之托举）。
   * 伙伴仍然不出战、不入队；祝福只在本关生效（记录在 run.campBuff，重开 / 换关即清）。
   */
  _grantCampBlessing(camp) {
    if (!CAMP_BLESSING || !camp) return false;
    const def = getCompanionDef(camp.partnerId);
    const aid = def && def.aid;
    if (!def || !aid) return false;
    if (this.campBuff === def.id) return false;
    this.campBuff = def.id;
    if (!this.companionTimers) this.companionTimers = {};
    // 首次触发留一点余量：刚道别就能带进接下来的战斗（治疗在满血时会自留 0.8s 余量）
    this.companionTimers[def.id] = aid.key === 'heal' ? 1.2 : 0.8;
    if (aid.key === 'jump') this._refreshMaxJumps();
    this._eonEvent?.(`blessing:${def.id}`);
    this.audio[aid.key === 'heal' ? 'companionHeal' : aid.key === 'shield' ? 'companionShield' : aid.key === 'bolt' ? 'companionBolt' : 'doubleJump']?.();
    this.addFloatingText(camp.partnerX, camp.y - 78, `${aid.name}！`, def.glow || '#ffe27a', 18);
    this.spawnBurst(camp.partnerX, camp.y - 56, 18, [def.color, def.glow, '#fff3c4'], 135, {
      gravity: -40,
      lifeMin: 0.35,
      lifeMax: 0.78,
      sizeMin: 3,
      sizeMax: 6,
      glow: true,
    });
    this.ui?.toast(`获得${def.name}的营地祝福「${aid.name}」！本关内持续生效。`, 'success', 2800);
    this._syncRun();
    this._updateHud();
    return true;
  }

  /** 9.1：当前营地祝福（供 HUD / 快照读取；未获得时返回 null）。 */
  _blessingHud() {
    if (!this.campBuff) return null;
    const def = getCompanionDef(this.campBuff);
    const aid = def && def.aid;
    if (!def || !aid) return null;
    return {
      partnerId: def.id,
      partnerName: def.name,
      key: aid.key,
      name: aid.name,
      cooldown: aid.cooldown,
      desc: aid.desc,
      left: Math.max(0, Math.round(((this.companionTimers && this.companionTimers[def.id]) || 0) * 10) / 10),
    };
  }

  /**
   * 8.0：跳过剧情（键盘 X / 触屏「跳过剧情」）。
   * 结束当前对话，并清空队列里所有剧情 / 伙伴 / 守护者对话（保留区域见闻与瞬时台词），直接回到战斗。
   */
  skipStory() {
    const d = this.dialog;
    if (!d) return false;
    const isStory = (q) => q && !q.transient && q.category !== 'lore';
    d.queue = (d.queue || []).filter((q) => !isStory(q));
    if (d.active && isStory(d.active)) {
      this.skipActiveDialogue();
      return true;
    }
    if (!d.active && d.queue.length) {
      this._advanceDialogQueue();
      return true;
    }
    return false;
  }

  // ================================================================== 7.0 遭遇战（CombatWaves，8.0 停用）

  _initArenas(levelId, run) {
    const saved = new Set(Array.isArray(run.arenas) ? run.arenas : []);
    this.clearedArenaIds = new Set(saved);
    const cp = this.level.checkpoints[this.checkpointIndex];
    this.arenas = getArenas(levelId).map((a) => {
      let cleared = saved.has(a.id);
      if (!cleared && cp && a.lockX <= cp.x) cleared = true; // 读档点已在封锁线之后
      if (cleared) this.clearedArenaIds.add(a.id);
      return {
        id: a.id,
        name: a.name,
        triggerX: a.triggerX,
        lockX: a.lockX,
        waves: a.waves,
        state: cleared ? 'cleared' : 'idle',
        waveIndex: -1,
        timer: 0,
      };
    });
    run.arenas = Array.from(this.clearedArenaIds);
  }

  _activeArena() {
    return (this.arenas || []).find((a) => a.state === 'telegraph' || a.state === 'active') || null;
  }

  _arenaHud() {
    const a = this._activeArena();
    if (!a) return null;
    const total = a.waves.length;
    const alive = this.level ? this.level.enemies.filter((e) => e.alive && e.arenaId === a.id).length : 0;
    return {
      name: a.name,
      state: a.state,
      wave: a.state === 'telegraph' ? 1 : Math.min(total, Math.max(1, a.waveIndex + 1)),
      waves: total,
      alive,
      done: (this.arenas || []).filter((x) => x.state === 'cleared').length,
      total: (this.arenas || []).length,
    };
  }

  _startArena(a) {
    a.state = 'telegraph';
    a.timer = ARENA.telegraph;
    a.waveIndex = -1;
    this.addFloatingText(this.dino.centerX, this.dino.y - 26, '遭遇战！', '#ffd166', 22);
    this.ui?.toast(`遭遇战 · ${a.name}：击败所有敌人才能继续前进！`, 'warn', 2400);
    this._updateHud();
  }

  _spawnArenaWave(a, waveIdx) {
    a.state = 'active';
    a.waveIndex = waveIdx;
    a.timer = ARENA.gap;
    const wave = a.waves[waveIdx] || [];
    const eliteColors = ['#ffd166', '#ffb347', '#fff3c4', '#ffffff'];
    for (let i = 0; i < wave.length; i += 1) {
      const spec = wave[i];
      const elite = Boolean(spec.elite);
      const def = {
        ...spec,
        id: `${a.id}_w${waveIdx}_${i}`,
        drop: Math.round((spec.drop ?? 1) * (elite ? ELITE.dropMul : 1)),
        hp: scaleEnemyHp(spec.hp ?? 1, this.enemyHpMul, { elite }),
      };
      if (elite) {
        if (typeof spec.speed === 'number') def.speed = Math.round(spec.speed * ELITE.speedMul * 10) / 10;
        if (typeof spec.cooldown === 'number') def.cooldown = Math.round(spec.cooldown * ELITE.cooldownMul * 100) / 100;
      }
      const enemy = new Enemy(def);
      enemy.arenaId = a.id;
      enemy.elite = elite;
      this.level.enemies.push(enemy);
      const ex = enemy.centerX;
      const ey = enemy.centerY;
      this.spawnBurst(ex, ey, elite ? 16 : 9, elite ? eliteColors : ['#e8f7ff', '#9beaff', '#ffffff'], elite ? 190 : 150, {
        gravity: 40,
        lifeMin: 0.28,
        lifeMax: 0.6,
        sizeMin: 3,
        sizeMax: elite ? 7 : 5,
        glow: true,
      });
      if (elite) this.addFloatingText(ex, ey - 26, '精英！', '#ffd166', 18);
    }
    if (waveIdx > 0) {
      this.addFloatingText(this.dino.centerX, this.dino.y - 30, `第 ${waveIdx + 1} 波！`, '#ffd166', 18);
    }
    this.camera.addShake(3, 0.12);
    this._updateHud();
  }

  _finishArena(a) {
    a.state = 'cleared';
    a.cleared = true;
    a.timer = 0;
    this.clearedArenaIds.add(a.id);
    const coins = arenaClearCoins(this.levelId);
    this.coins += coins;
    let healed = false;
    if (this.hp < this.maxHp) {
      this.hp = Math.min(this.maxHp, this.hp + ARENA.clearHeal);
      healed = true;
    }
    const d = this.dino;
    this.shockwaves.push({ x: d.centerX, y: Math.min(GROUND_TOP, d.y + d.height), age: 0, life: 0.42, maxRadius: 96, color: '#ffd166' });
    this.spawnBurst(d.centerX, d.y + 10, 22, ['#ffd166', '#fff3c4', '#b6f5a8', '#ffffff'], 210, {
      gravity: -30,
      lifeMin: 0.35,
      lifeMax: 0.8,
      sizeMin: 3,
      sizeMax: 6,
      glow: true,
    });
    this.addFloatingText(d.centerX, d.y - 30, '突破遭遇战！', '#ffe27a', 22);
    if (healed) this.addFloatingText(d.centerX, d.y - 6, '生命 +1', '#9ff5a8', 16);
    this.ui?.toast(`遭遇战突破！金币 +${coins}${healed ? ' · 生命 +1' : ''}`, 'success', 2400);
    this.audio.barrierBreak?.();
    this._syncRun();
    this.persist();
  }

  _updateArenas(dt) {
    if (!this.arenas || !this.arenas.length || !this.dino || !this.level) return;
    const d = this.dino;
    const active = this._activeArena();
    if (!active) {
      const next = this.arenas.find((a) => a.state === 'idle' && d.centerX >= a.triggerX && d.x <= a.lockX - 8);
      if (next) this._startArena(next);
      return;
    }
    // 封锁线：本场遭遇战清空前不能越过 lockX
    const limit = active.lockX - ARENA.lockMargin - d.width;
    if (d.x > limit) {
      d.x = limit;
      if (d.vx > 0) d.vx = 0;
    }
    if (active.state === 'telegraph') {
      active.timer -= dt;
      if (active.timer <= 0) {
        active.state = 'active';
        this._spawnArenaWave(active, 0);
      }
      return;
    }
    const alive = this.level.enemies.some((e) => e.alive && e.arenaId === active.id);
    if (alive) return;
    active.timer -= dt;
    if (active.timer > 0) return;
    if (active.waveIndex + 1 < active.waves.length) {
      this._spawnArenaWave(active, active.waveIndex + 1);
    } else {
      this._finishArena(active);
    }
  }

  // ================================================================== 5.0 心声回响：对话系统

  /** 清空对话队列并收起对话框。 */
  resetDialogue() {
    if (!this.dialog) this.dialog = { queue: [], active: null, index: 0, time: 0, duration: 0 };
    this.dialog.queue = [];
    this.dialog.active = null;
    this.dialog.index = 0;
    this.dialog.time = 0;
    this.dialog.duration = 0;
    this.ui?.hideDialog?.();
  }

  /**
   * 6.0：当前是否处于「对话阶段」——剧情 / 伙伴 / 守护者对话播放期间，敌人 / Boss / 机关停手、计时暂停。
   * 瞬时鼓励台词（transient）与自动播放的区域见闻（lore）不冻结战斗：见闻只是氛围卡片，不打断战斗节奏。
   */
  isDialoguePhase() {
    if (COMBAT_ONLY) return false;
    const active = this.dialog && this.dialog.active;
    return Boolean(this.state === 'playing' && active && !active.transient && active.category !== 'lore');
  }

  /**
   * 6.2「旅途之心」：统一的游戏状态（Gameplay First —— 由状态决定输入权限，而不是各处各自判断）。
   *   menu / combat（探索与战斗）/ dialogue（剧情对话，世界停手）/ cutscene（开场演出）/ paused / victory / defeat
   */
  getGameState() {
    if (this.cinematic && this.cinematic.active) return 'cutscene';
    if (this.state === 'menu') return 'menu';
    if (this.state === 'paused') return 'paused';
    if (this.state === 'playing') return this.isDialoguePhase() ? 'dialogue' : 'combat';
    if (this.state === 'dying') return 'defeat';
    if (this.state === 'victory' || this.state === 'result') return 'victory';
    return 'transition';
  }

  /**
   * 6.2：当前是否允许玩家出手（尾巴横扫 / 冲刺 / 吐息 / 护盾 / 技能按钮）。
   * 对话阶段敌人与机关全部停手，玩家同样不能出手——堵住「借剧情时间无风险消耗敌人」的漏洞。
   * 键盘、鼠标、触屏按钮最终都走 InputManager 与 Dinosaur.update，因此只需在这里统一收口。
   */
  canPlayerAttack() {
    if (this.state !== 'playing') return false;
    if (this.cinematic && this.cinematic.active) return false;
    return !this.isDialoguePhase();
  }

  /**
   * 6.2：豆豆是否正处在「激烈战斗」中（最近 2.5 秒内造成或受到过伤害，或 Boss 正在交战）。
   * 伙伴的非关键互动（途中相遇、鼓励）会等到脱离战斗后再触发，避免把玩家拽进对话里挨打。
   */
  _inHotCombat() {
    if (this.combatTimer > 0) return true;
    const list = this.level && this.level.enemies ? this.level.enemies : [];
    const boss = list.find((e) => e.id === 'boss');
    return Boolean(boss && boss.alive && boss.state === 'active');
  }

  /**
   * 6.0：让剧情 / 伙伴 / 守护者对话优先于区域见闻（lore）。
   * 队列中非 lore 对话排到最前；若此刻正在播见闻，则立刻收起见闻并接上排在最前的剧情对话。
   */
  _prioritizeDialogue() {
    const d = this.dialog;
    if (!d) return;
    if (d.queue.length) {
      const nonLore = d.queue.filter((q) => q && q.category !== 'lore');
      if (nonLore.length) {
        const lore = d.queue.filter((q) => !q || q.category === 'lore');
        d.queue = [...nonLore, ...lore];
      }
    }
    if (d.active && d.active.category === 'lore' && d.queue.length && d.queue[0] && d.queue[0].category !== 'lore') {
      this._finishActiveDialog();
    }
  }

  /** 当前生效助力的伙伴：终章为出战队伍；其他世界为本关相遇的同行伙伴（guest）；
   *  9.1 起在营地与伙伴互动后，本关获得该伙伴的「营地祝福」，其助力单独生效（伙伴仍不出战、不入队）。 */
  _aidList() {
    if (COMBAT_ONLY) return [];
    if (PARTNER_CAMP_ONLY) {
      return CAMP_BLESSING && this.campBuff ? [this.campBuff] : [];
    }
    if (this.levelId === 'genesis') return this.activeCompanions || [];
    return this.guestCompanions || [];
  }

  /**
   * 云云的「风之托举」——与云云同行（出战伙伴，或本关途中相遇的同行伙伴）时，豆豆可以三段跳。
   * 9.1：营地伙伴不出战；但与本关营地的云云互动后获得营地祝福「风之托举」，本关内 maxJumps = 3。
   * 其余情况下基础跳跃上限固定为 2。
   */
  _refreshMaxJumps() {
    if (COMBAT_ONLY) {
      this.maxJumps = MAX_JUMPS;
      return this.maxJumps;
    }
    if (PARTNER_CAMP_ONLY) {
      const aeriBlessed = CAMP_BLESSING && this.campBuff === 'aeri';
      this.maxJumps = MAX_JUMPS + (aeriBlessed ? 1 : 0);
      return this.maxJumps;
    }
    const hasAeri = (this.activeCompanions || []).includes('aeri') || (this.guestCompanions || []).includes('aeri');
    this.maxJumps = 2 + (hasAeri ? 1 : 0);
    return this.maxJumps;
  }

  _dialogSeenSet() {
    if (!Array.isArray(this.save.dialogSeen)) this.save.dialogSeen = [];
    return new Set(this.save.dialogSeen);
  }

  _hasSeenDialogue(id) {
    return Array.isArray(this.save.dialogSeen) && this.save.dialogSeen.includes(id);
  }

  _markDialogueSeen(id) {
    if (!id) return;
    if (!Array.isArray(this.save.dialogSeen)) this.save.dialogSeen = [];
    if (!this.save.dialogSeen.includes(id)) {
      this.save.dialogSeen.push(id);
      this.saveSystem.save(this.save);
    }
  }

  /**
   * 把一段对话加入队列。id 可以是 Dialogues.js 里的对话 id，也可以直接传入 { id, title, category, lines }。
   * 同一时间只显示一段对话中的一行；队列依次播放，不阻塞游戏世界。
   */
  queueDialog(defOrId) {
    if (COMBAT_ONLY) return false;
    const def = typeof defOrId === 'string' ? getDialogue(defOrId) : defOrId;
    if (!def || !Array.isArray(def.lines) || !def.lines.length) return false;
    const d = this.dialog;
    if (d.active && d.active.id && def.id && d.active.id === def.id) return false;
    if (d.queue.some((q) => q.id && def.id && q.id === def.id && q.onlyOnce !== false)) return false;
    d.queue.push(def);
    if (!d.active) {
      this._advanceDialogQueue();
    } else if (!this._isFillerDialogue(def) && this._isFillerDialogue(d.active)) {
      // 8.0：正式剧情（守护者初醒 / 和解 / 伙伴对话 / 世界旁白）优先于正在播放的区域见闻：收起见闻（不计入已读），把新剧情插到队首立即播放
      const idx = d.queue.indexOf(def);
      if (idx >= 0) d.queue.splice(idx, 1);
      d.queue.unshift(def);
      d.active = null;
      d.index = 0;
      d.time = 0;
      d.duration = 0;
      this._advanceDialogQueue();
    }
    return true;
  }

  /** 只在「尚未收录」时自动触发（已收录的对话可在故事册里回看）。 */
  _queueDialogIfNew(id) {
    if (this._hasSeenDialogue(id) || !getDialogue(id)) return false;
    return this.queueDialog(id);
  }

  /** 伙伴在 Boss 二阶段的鼓励台词：每次战斗都可以听到，但不重复收录。 */
  _queueCheerLine(companionId, bossCode) {
    if (COMBAT_ONLY) return;
    const def = getCompanionDef(companionId);
    if (!def || !def.cheer) return false;
    return this.queueDialog({
      id: `cheer_${bossCode}_${companionId}`,
      category: 'companion',
      title: `${def.name} · 鼓励`,
      lines: [{ who: companionId, text: def.cheer }],
      onlyOnce: false,
      transient: true,
    });
  }

  _advanceDialogQueue() {
    const d = this.dialog;
    if (d.active) return;
    const next = d.queue.shift();
    if (!next) {
      this.ui?.hideDialog?.();
      return;
    }
    d.active = next;
    d.index = 0;
    d.time = 0;
    this._showCurrentDialogLine();
  }

  _showCurrentDialogLine() {
    const d = this.dialog;
    const def = d.active;
    if (!def) return;
    const line = def.lines[d.index];
    if (!line) {
      this._finishActiveDialog();
      return;
    }
    d.time = 0;
    d.duration = lineDuration(line.text);
    const speaker = speakerOf(line.who);
    this.ui?.showDialogLine?.({
      ...speaker,
      text: line.text,
      index: d.index,
      total: def.lines.length,
      dialogId: def.id || '',
      title: def.title || '',
      category: def.category || 'story',
      transient: Boolean(def.transient),
      // 6.0：当前这句是否处于「对话阶段」（区域见闻 lore 与瞬时鼓励台词不冻结战斗，不显示对话阶段提示）
      phase: this.isDialoguePhase(),
    });
    this.audio.dialogBlip?.(speaker.kind);
  }

  /** 玩家主动推进：还有下一句就显示下一句，否则结束当前对话、播放队列里的下一段。 */
  advanceDialog() {
    const d = this.dialog;
    if (!d.active) {
      if (d.queue.length) {
        this._advanceDialogQueue();
        return true;
      }
      return false;
    }
    if (d.index < d.active.lines.length - 1) {
      d.index += 1;
      this._showCurrentDialogLine();
    } else {
      this._finishActiveDialog();
    }
    return true;
  }

  /** 6.0：跳过当前整段对话（触屏「跳过本段」按钮）：未读的台词不收录，直接结束当前对话并接上队列里的下一段。 */
  skipActiveDialogue() {
    const d = this.dialog;
    if (!d || !d.active) return false;
    const def = d.active;
    d.active = null;
    d.index = 0;
    d.time = 0;
    d.duration = 0;
    // 相遇对话被跳过时同样让伙伴加入同行
    if (def && this.pendingGuest && this.encounter && def.id === this.encounter.dialogueId) this._joinGuest(this.pendingGuest);
    if (d.queue.length) {
      this._advanceDialogQueue();
    } else {
      this.ui?.hideDialog?.();
      if (this.state === 'playing' && this.dino) this.dino.invulnTimer = Math.max(this.dino.invulnTimer, 0.7);
    }
    return true;
  }

  /** 6.0：移除队列中（以及正在播放的）指定对话，不记入已收录——用于 Boss 被击败时让「和解」立刻接上。 */
  _skipDialogues(ids) {
    const d = this.dialog;
    if (!d) return false;
    const set = new Set(ids || []);
    let changed = false;
    for (let i = d.queue.length - 1; i >= 0; i -= 1) {
      if (d.queue[i] && set.has(d.queue[i].id)) {
        d.queue.splice(i, 1);
        changed = true;
      }
    }
    if (d.active && set.has(d.active.id)) {
      d.active = null;
      d.index = 0;
      d.time = 0;
      d.duration = 0;
      changed = true;
      if (d.queue.length) this._advanceDialogQueue();
      else this.ui?.hideDialog?.();
    }
    return changed;
  }

  _finishActiveDialog() {
    const d = this.dialog;
    const def = d.active;
    d.active = null;
    d.index = 0;
    d.time = 0;
    d.duration = 0;
    if (def && !def.transient && def.id && getDialogue(def.id)) this._markDialogueSeen(def.id);
    // 6.0：相遇对话结束 → 伙伴以「同行伙伴（guest）」身份陪豆豆走完本关
    if (def && this.pendingGuest && this.encounter && def.id === this.encounter.dialogueId) this._joinGuest(this.pendingGuest);
    if (d.queue.length) {
      this._advanceDialogQueue();
    } else {
      this.ui?.hideDialog?.();
      // 对话阶段结束：给豆豆一小段无敌缓冲，避免恢复战斗的瞬间被偷袭
      if (this.state === 'playing' && this.dino) this.dino.invulnTimer = Math.max(this.dino.invulnTimer, 0.7);
    }
  }

  _updateDialog(dt) {
    const d = this.dialog;
    if (!d) return;
    if (d.active) {
      d.time += dt;
      if (d.time >= d.duration) this.advanceDialog();
    } else if (d.queue.length) {
      this._advanceDialogQueue();
    }
  }

  /** 踏入世界时：旁白 + 每位同行伙伴在该世界的专属对话（均已收录的不会重复弹出）。 */
  _queueLevelIntroDialogues() {
    if (COMBAT_ONLY) return;
    if (!this.level) return;
    this._queueDialogIfNew(`world_${this.levelId}`);
    for (const cid of this.activeCompanions || []) {
      this._queueDialogIfNew(`travel_${this.levelId}_${cid}`);
    }
  }

  /** 玩家 / 测试：立即播完全部排队的对话（全部记入已收录，不触发音效）。 */
  flushDialogues() {
    const d = this.dialog;
    const done = [];
    let guard = 0;
    while ((d.active || d.queue.length) && guard < 120) {
      guard += 1;
      if (d.active) {
        done.push(d.active.id || 'line');
        const def = d.active;
        d.active = null;
        d.index = 0;
        d.time = 0;
        if (def && !def.transient && def.id && getDialogue(def.id)) this._markDialogueSeen(def.id);
        if (!d.queue.length) continue;
      }
      this._advanceDialogQueue();
    }
    d.active = null;
    d.queue.length = 0;
    this.ui?.hideDialog?.();
    if (this.pendingGuest && this.encounter) this._joinGuest(this.pendingGuest);
    if (this.state === 'playing' && this.dino) this.dino.invulnTimer = Math.max(this.dino.invulnTimer, 0.7);
    return done;
  }

  // ================================================================== 6.0 同行之心：关卡内相遇与同行伙伴

  /** 豆豆走近等待中的伙伴时触发相遇对话（对话阶段内敌人停手；对话结束后伙伴临时同行）。 */
  _updateEncounter() {
    if (PARTNER_CAMP_ONLY || COMBAT_ONLY) return;
    const enc = this.encounter;
    const d = this.dino;
    if (!enc || !d || enc.state !== 'waiting') return;
    if (Math.abs(d.centerX - enc.x) > ENCOUNTER_RANGE) return;
    // 6.2：激烈战斗中不强制触发相遇对话——等豆豆脱离战斗、站到安全处再聊
    if (this._inHotCombat()) return;
    enc.state = 'talking';
    this.pendingGuest = enc.companionId;
    this.queueDialog(enc.dialogueId);
    this._prioritizeDialogue();
  }

  /** 相遇对话结束（或跳过）后，伙伴以「同行伙伴（guest）」身份陪豆豆走完本关：跟随 + 同行助力。 */
  _joinGuest(cid) {
    if (PARTNER_CAMP_ONLY || COMBAT_ONLY) return;
    if (!cid || !COMPANION_IDS.includes(cid)) return false;
    this.pendingGuest = null;
    if (this.encounter && this.encounter.companionId === cid) this.encounter.state = 'joined';
    if (!Array.isArray(this.guestCompanions)) this.guestCompanions = [];
    if (!this.guestCompanions.includes(cid) && !(this.activeCompanions || []).includes(cid)) {
      this.guestCompanions.push(cid);
      const def = getCompanionDef(cid);
      const aid = def?.aid;
      if (!this.companionTimers) this.companionTimers = {};
      this.companionTimers[cid] = aid && aid.cooldown > 0 ? aid.cooldown : 0;
      this._refreshMaxJumps();
      if (this.dino) {
        this.addFloatingText(this.dino.centerX, this.dino.y - 18, `${def?.name || ''}加入了同行！`, '#ffe27a', 18);
        this.spawnBurst(this.dino.centerX, this.dino.y + 12, 18, ['#ffe27a', '#ffffff', '#b6f5a8', '#d5f4ff'], 150, {
          gravity: -50,
          lifeMin: 0.3,
          lifeMax: 0.7,
          sizeMin: 3,
          sizeMax: 6,
          glow: true,
        });
      }
      this.ui?.toast(
        `${def?.name || '伙伴'}加入了同行！本关内它会一直陪着你${cid === 'aeri' ? '——现在可以三段跳了！' : '，并为你提供助力。'}`,
        'success',
        2800
      );
      this._syncRun();
      this.persist();
      this._updateHud();
    }
    return true;
  }

  /** 5.0：切换出战伙伴并立即生效（测试与界面共用；界面会先写入 save 再调用 refreshParty）。 */
  applyParty(ids) {
    if (PARTNER_CAMP_ONLY) {
      this.save.party = [];
      this.activeCompanions = [];
      return [];
    }
    if (COMBAT_ONLY) return [];
    const next = setPartyInSave(this.save, ids);
    this.companionTimers = this.companionTimers || {};
    const prev = new Set(this.activeCompanions || []);
    this.activeCompanions = [...next];
    // 离队伙伴的助力冷却不再保留，避免回营火的伙伴继续占用计时器
    for (const cid of Object.keys(this.companionTimers)) {
      if (!this.activeCompanions.includes(cid)) delete this.companionTimers[cid];
    }
    for (const cid of this.activeCompanions) {
      if (!prev.has(cid) || this.companionTimers[cid] === undefined) {
        const aid = getCompanionDef(cid)?.aid;
        this.companionTimers[cid] = aid && aid.cooldown > 0 ? aid.cooldown : 0;
      }
    }
    this._refreshMaxJumps();
    this.saveSystem.save(this.save);
    this._updateHud();
    return [...this.activeCompanions];
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.audio.pauseMusic();
    this._syncRun();
    this.persist();
    this.ui?.hideDialog?.();
    this.ui?.showPause();
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.audio.resumeMusic();
    this.ui?.hidePause();
    if (this.dialog && this.dialog.active) this._showCurrentDialogLine();
    this.audio.uiClick?.();
  }

  /** 重新开始（暂停界面 / 结算界面）：保留当前关卡。 */
  restart() {
    if (!['paused', 'result', 'victory', 'dying'].includes(this.state)) return;
    this.audio.unlock();
    this._startFreshRun(this.levelId);
  }

  returnToHome() {
    if (this.state === 'playing') return;
    if (this.state === 'paused') this.persist();
    this.state = 'menu';
    this.resultType = null;
    this.level = null;
    this.dino = null;
    this.run = null;
    this.projectiles = [];
    this.particles = [];
    this.ghosts = [];
    this.floatingTexts = [];
    this.shockwaves = [];
    this.meleeSlashes = [];
    this.enemyProjectiles = [];
    this.hitStop = 0;
    this.meleeHitIds.clear();
    if (this.dashHitIds) this.dashHitIds.clear();
    this.companionBolts = [];
    this.activeCompanions = [];
    this.companionTimers = {};
    this.campBuff = null;
    this.arenas = [];
    this.clearedArenaIds = new Set();
    this._eonEvents = [];
    this.resetDialogue();
    this.audio.stopMusic();
    if (this.audio.ctx) this.audio.startMusic('menu');
    this.ui?.enterMenu();
  }

  // ================================================================== 每帧更新

  updatePlaying(dt) {
    const d = this.dino;
    const level = this.level;
    // 6.0：剧情对话阶段——世界照常绘制、豆豆照常行动，但敌人 / Boss / 机关 / 敌方弹幕全部停手，计时暂停
    const story = this.isDialoguePhase();

    this.worldTime += dt;
    if (!story) this.runTime += dt;

    // 1) 主角
    d.update(dt, this.input, this);

    // 1b) 天空关卡机制：上升气流托举、移动云台带着站在上面的角色一起移动（对话阶段暂停）
    if (this.state === 'playing' && !story) {
      this._updateUpdrafts(dt);
      this._updateSkyPlatforms(dt);
    }

    // 2) 被封死的藤蔓屏障挡住去路（Boss 未击败时不可通过）
    if (this.state === 'playing' && !level.barrier.open) {
      const limit = level.barrier.x - d.width;
      if (d.x > limit) {
        d.x = limit;
        if (d.vx > 0) d.vx = 0;
        if (this.worldTime - this.lastBarrierHintAt > 2.6) {
          this.lastBarrierHintAt = this.worldTime;
          this.ui?.toast(level.barrier.hint || '藤蔓封印挡住了去路，先击败遗迹守卫！', 'warn', 2000);
        }
      }
    }

    this.camera.update(dt, d);

    if (this.state !== 'playing') {
      this._updateEffects(dt);
      return;
    }

    // 3) 唤醒 Boss（森林：越过石门；冰洞：取得冰晶钥匙后踏入圣殿竞技场；火山：踏入火山口竞技场）
    const boss = level.enemies.find((e) => e.id === 'boss');
    if (boss && boss.alive && boss.state === 'sleep' && !story) {
      const iceBoss = boss.variant === 'frost';
      const lavaBoss = boss.variant === 'lava';
      const skyBoss = boss.variant === 'sky';
      const eonBoss = boss.variant === 'eon';
      const shouldWake = iceBoss
        ? d.x + d.width > 4400 && Boolean(level.crystals) && level.crystals.length === 0
        : lavaBoss || skyBoss || eonBoss
          ? d.x + d.width > (level.bossTriggerX ?? (skyBoss ? 4470 : eonBoss ? 3900 : 4290))
          : d.x + d.width > BOSS.triggerX;
      if (shouldWake && boss.wake()) this._onBossWake(boss);
    }

    // 4) 尾巴横扫命中 + 冲刺冲撞
    this._updateMelee();
    this._updateDashHit();

    // 5) 火球
    this._updateProjectiles(dt);
    if (this.state !== 'playing') {
      this._updateEffects(dt);
      this._updateHud();
      return;
    }

    // 6) 敌人 AI、接触伤害、敌方弹幕与机关（对话阶段全部停手：敌人与 Boss 不会攻击，机关不会伤人）
    //    唤醒 Boss / 触发二阶段对话的那一帧起就进入对话阶段（Boss 醒来先说话，不会偷袭）
    if (!story && !this.isDialoguePhase()) {
      for (const enemy of level.enemies) {
        if (enemy.alive) enemy.update(dt, this);
      }
      // 5.0：守护者生命降到一半进入二阶段时，说出「执念」台词（每个 Boss 每场战斗一次）
      // 8.0：连战守护者（eonFixed）没有阶段转换，只在半血时补一句「执念」台词
      const phase2Ready = boss && boss.alive && boss.state === 'active' && (boss.eonFixed ? boss.hp <= boss.maxHp * 0.5 : boss.phase2);
      if (this.state === 'playing' && phase2Ready && !this.bossPhase2Announced) {
        this.bossPhase2Announced = true;
        this._onBossPhase2(boss);
      }
      if (this.state === 'playing') this._checkEnemyContacts();
      if (this.state === 'playing') this._updateEnemyProjectiles(dt);
      // 终章：侵蚀领域（枯寂）与伙伴余烬弹
      if (this.state === 'playing') this._updateEonFields(dt);
      // 9.1：营地祝福的助力计时（治疗 / 庇护 / 余烬援护）与余烬弹飞行
      if (this.state === 'playing') this._updateCompanions(dt);
      if (this.state === 'playing') this._updateCompanionBolts(dt);
      if (this.state !== 'playing') {
        this._updateEffects(dt);
        this._updateHud();
        return;
      }

      // 7) 移动荆棘球/雪球/熔岩巨石、尖刺与熔岩池、坠落冰柱/落石、地脉喷口与 Boss 地脉喷发
      this._updateMovers(dt);
      if (this.state === 'playing') this._checkHazards();
      if (this.state === 'playing') this._updateIcicles(dt);
      if (this.state === 'playing') this._updateVents(dt);
      if (this.state === 'playing') this._updateEruptions(dt);
      if (this.state === 'playing') this._updateSkyBolts(dt);
      if (this.state === 'playing') this._updateCyclones(dt);
      // 8.0：路段推进 / 伙伴营地 / 纪念品 / 归寂尖刺 / 终章连战换场
      if (this.state === 'playing') this._updateJourney(dt);
      if (this.state !== 'playing') {
        this._updateEffects(dt);
        this._updateHud();
        return;
      }

      // 6.0 连击计时：2.4 秒内没有新的命中就清零
      if (this.combo && this.combo.count > 0) {
        this.combo.timer -= dt;
        if (this.combo.timer <= 0) {
          this.combo.count = 0;
          this.combo.timer = 0;
        }
      }
    }

    // 7b) 6.2：战斗计时衰减（用于伙伴安全互动）
    if (this.combatTimer > 0) this.combatTimer = Math.max(0, this.combatTimer - dt);

    // 8) 收集物、冰晶钥匙、风之羽、检查点、区域、终点
    this._updateCollectibles(dt);
    this._updateCrystals();
    this._updateFeathers();
    this._updateCheckpoints();
    this._updateZone();
    this._updateGate();
    if (this.state !== 'playing') {
      this._updateEffects(dt);
      return;
    }

    // 9) 特效、界面、自动存档
    this._updateEffects(dt);
    this._updateHud();

    this.autosaveTimer -= dt;
    if (this.autosaveTimer <= 0) {
      this.autosaveTimer = 1.6;
      this._syncRun();
      this.persist();
    }
  }

  updateDying(dt) {
    this.worldTime += dt;
    this.dyingTimer -= dt;
    const d = this.dino;
    d.update(dt, null, this);
    this.camera.update(dt, d);
    this._updateEffects(dt);
    if (this.dyingTimer <= 0) {
      this.state = 'result';
      this.resultType = 'lose';
      this.ui?.showResult(this.lastResult);
      this.audio.gameover();
    }
  }

  updateVictory(dt) {
    this.worldTime += dt;
    this.victoryTimer -= dt;
    const d = this.dino;
    d.update(dt, null, this);
    this.camera.update(dt, d);
    this._updateEffects(dt);
    this.confettiTimer -= dt;
    if (this.confettiTimer <= 0) {
      this.confettiTimer = 0.12;
      this._spawnConfetti(5, false);
    }
    if (this.victoryTimer <= 0) {
      this.state = 'result';
      this.resultType = 'win';
      this.ui?.showResult(this.lastResult);
    }
  }

  updateResult(dt) {
    if (this.resultType !== 'win') return;
    // 胜利结算界面背后继续保持庆祝动画
    this.worldTime += dt;
    const d = this.dino;
    if (d) {
      d.update(dt, null, this);
      this.camera.update(dt, d);
    }
    this._updateEffects(dt);
    this.confettiTimer -= dt;
    if (this.confettiTimer <= 0) {
      this.confettiTimer = 0.16;
      this._spawnConfetti(3, false);
    }
  }

  // ================================================================== 战斗

  _updateMelee() {
    const d = this.dino;
    if (!this.canPlayerAttack()) return;
    if (d.attackTimer <= 0.04) return;
    const facing = d.facing;
    const hitbox = {
      x: facing > 0 ? d.x + d.width - 4 : d.x - PLAYER.meleeWidth + 4,
      y: d.y - 2,
      w: PLAYER.meleeWidth,
      h: PLAYER.meleeHeight,
    };
    for (const enemy of this.level.enemies) {
      if (!enemy.alive || enemy.dormant || this.meleeHitIds.has(enemy.id)) continue;
      if (aabb(hitbox, enemy.getHitRect())) {
        this.meleeHitIds.add(enemy.id);
        this._hitEnemy(enemy, PLAYER.attackDamage, facing, 'melee');
        if (this.state !== 'playing') return;
      }
    }
  }

  /** 冲刺冲撞：冲刺途中撞到敌人时造成一次撞击伤害与强反馈（每个敌人每次冲刺只结算一次）。 */
  _updateDashHit() {
    const d = this.dino;
    if (!this.canPlayerAttack()) return;
    if (d.dashTimer <= 0) return;
    const body = { x: d.x + 2, y: d.y + 2, w: d.width - 4, h: d.height - 4 };
    for (const enemy of this.level.enemies) {
      if (!enemy.alive || enemy.dormant || this.dashHitIds.has(enemy.id)) continue;
      if (enemy.type === 'boss' && enemy.state === 'sleep') continue;
      if (aabb(body, enemy.getHitRect())) {
        this.dashHitIds.add(enemy.id);
        const dashDamage = 2;
        this._hitEnemy(enemy, dashDamage, d.dashDir, 'dash');
        if (this.state !== 'playing') return;
      }
    }
  }

  _updateProjectiles(dt) {
    const level = this.level;
    for (const p of this.projectiles) {
      if (p.dead) continue;
      p.update(dt, this);
      if (p.dead) continue;
      const rect = p.getHitRect();

      // 撞地形（可融化冰块会被吐息逐步融化）
      let hitSolid = false;
      let hitIce = null;
      for (const solid of level.solids) {
        if (!aabb(rect, solid)) continue;
        if (solid.breakable && solid.hp > 0) hitIce = solid;
        else hitSolid = true;
        break;
      }
      if (hitIce) {
        this._meltIceBlock(hitIce, p);
        continue;
      }
      if (hitSolid) {
        this._explodeFire(p, false);
        continue;
      }

      // 撞屏障
      if (!level.barrier.open) {
        const barrierRect = { x: level.barrier.x - 18, y: 0, w: 50, h: GROUND_TOP };
        if (aabb(rect, barrierRect)) {
          this._explodeFire(p, false);
          continue;
        }
      }

      // 撞敌人（6.2：对话阶段玩家不能出手，已在空中的弹体也只会穿过，不结算伤害）
      for (const enemy of level.enemies) {
        if (!enemy.alive || enemy.dormant || !this.canPlayerAttack()) continue;
        if (aabb(rect, enemy.getHitRect())) {
          this._explodeFire(p, true);
          this._hitEnemy(enemy, p.damage ?? this.mods?.fireDamage ?? PLAYER.fireDamage, p.dir, 'fire');
          break;
        }
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  _explodeFire(p, hitEnemy) {
    if (p.dead) return;
    p.dead = true;
    const style = p.style || (p.frost ? 'frost' : 'fire');
    const colors = style === 'frost' ? FROST_COLORS : style === 'teal' ? TEAL_COLORS : FIRE_COLORS;
    const upgraded = style !== 'fire';
    this.spawnBurst(p.x, p.y, hitEnemy ? (upgraded ? 14 : 10) : upgraded ? 9 : 6, colors, hitEnemy ? 175 : 125, {
      gravity: 160,
      lifeMin: 0.2,
      lifeMax: upgraded ? 0.52 : 0.45,
      sizeMin: 3,
      sizeMax: upgraded ? 7 : 6,
      glow: true,
      floor: GROUND_TOP,
    });
    if (hitEnemy && upgraded) {
      // 升级吐息命中：附加一圈小型冲击环，强化命中感
      this.shockwaves.push({
        x: p.x,
        y: p.y,
        age: 0,
        life: 0.24,
        maxRadius: style === 'frost' ? 34 : 28,
        color: style === 'frost' ? '#9beaff' : '#9af5dc',
      });
    }
  }

  /** 吐息命中可融化冰块：削减耐久，归零后从碰撞体与画面中移除。 */
  _meltIceBlock(solid, p) {
    this._explodeFire(p, false);
    solid.hp = Math.max(0, (solid.hp ?? 1) - 1);
    const cx = solid.x + solid.w / 2;
    const cy = solid.y + solid.h / 2;
    this.spawnBurst(cx, cy, 10, ['#d9fbff', '#9be6fa', '#ffffff', '#6cc4e8'], 150, {
      gravity: 240,
      lifeMin: 0.25,
      lifeMax: 0.55,
      sizeMin: 3,
      sizeMax: 6,
      floor: GROUND_TOP,
      shape: 'square',
    });
    if (solid.hp <= 0) {
      const idx = this.level.solids.indexOf(solid);
      if (idx >= 0) this.level.solids.splice(idx, 1);
      this.collectedIds.add(solid.id);
      this.audio.iceMelt();
      this.camera.addShake(4, 0.16);
      this.addFloatingText(cx, solid.y - 8, '冰块融化！', '#d9fbff', 16);
      this._syncRun();
      this.persist();
    } else {
      this.audio.iceShard();
      this.addFloatingText(cx, solid.y - 8, '继续融化…', '#d9fbff', 14);
    }
  }

  _hitEnemy(enemy, damage, dir, source) {
    if (!enemy.alive) return;
    if (enemy.type === 'boss' && enemy.state === 'sleep') return;
    // 9.0：沉睡中的路段敌人不会受到伤害（只有踏入路段被唤醒后才能交战）；调试接口除外
    if (enemy.dormant && source !== 'debug') return;
    // 6.2：对话阶段玩家造成的伤害一律不结算（含剧情开始瞬间已经挥出的横扫 / 冲刺 / 弹体）
    if (this.isDialoguePhase() && source !== 'debug') return;
    if (source !== 'debug') this.combatTimer = 2.5;
    const died = enemy.takeDamage(damage, dir);
    const cx = enemy.centerX;
    const cy = enemy.centerY;
    const heavy = source === 'melee' || source === 'dash';
    // 6.0 战斗手感：连击计数（2.4 秒内连续命中累积）+ 尾击 / 冲撞命中返还少量冷却，让连段更顺手
    if (source !== 'debug') {
      if (!this.combo) this.combo = { count: 0, timer: 0, best: 0 };
      this.combo.count += 1;
      this.combo.timer = 2.4;
      this.combo.best = Math.max(this.combo.best || 0, this.combo.count);
      if (this.dino && heavy) this.dino.attackCooldown = Math.max(0, this.dino.attackCooldown - 0.09);
      const praise = this.combo.count === 5 ? '好手感！' : this.combo.count === 10 ? '连击不断！' : this.combo.count === 20 ? '势不可挡！' : this.combo.count === 35 ? '传说级连击！' : '';
      if (praise) {
        this.addFloatingText(cx, enemy.y - 30, `${praise} ×${this.combo.count}`, '#ffe27a', 20);
        this.camera.addShake(4, 0.12);
      }
      if (enemy.isBoss && (enemy.stunTimer > 0 || enemy.state === 'stunned' || enemy.state === 'recover')) {
        this.addFloatingText(cx + 12, cy - 24, '破绽！', '#ffd166', 16);
      }
    }
    const groundY = Math.min(GROUND_TOP, enemy.y + enemy.h);
    if (heavy) {
      // 打击感：顿帧 + 更快更重的屏震
      this.hitStop = Math.max(this.hitStop, source === 'dash' ? 0.07 : enemy.isBoss ? 0.03 : 0.065);
      this.camera.addShake(enemy.isBoss ? 6.5 : 5.5, 0.14);
      // 命中冲击波（贴地扩散）
      this.shockwaves.push({
        x: cx,
        y: groundY,
        age: 0,
        life: 0.34,
        maxRadius: enemy.isBoss ? 62 : 40,
        color: source === 'dash' ? '#ffb347' : enemy.isBoss ? '#ffd166' : '#fff1a8',
      });
    }
    const burstColors = source === 'dash' ? ['#ffe9a8', '#ffb347', '#ffffff', '#fff3c4'] : HIT_COLORS;
    this.spawnBurst(cx, cy, enemy.isBoss ? 8 : heavy ? 12 : 6, burstColors, heavy ? 190 : 150, {
      gravity: 120,
      lifeMin: 0.2,
      lifeMax: 0.45,
      sizeMin: 3,
      sizeMax: heavy ? 6 : 5,
      glow: true,
      sparkle: source === 'melee' || source === 'dash',
    });
    this.addFloatingText(
      cx,
      enemy.y - 6,
      `-${damage}`,
      source === 'melee' || source === 'dash' ? '#fff1a8' : '#ffd0a0',
      enemy.isBoss ? 20 : heavy ? 18 : 15
    );
    if (enemy.isBoss && !heavy) this.camera.addShake(4.5, 0.12);
    if (source === 'dash') this.audio.crash?.();
    else if (enemy.isBoss) this.audio.bossHit();
    else this.audio.hit();

    if (died) this._onEnemyDefeated(enemy, dir);
  }

  _bossCode(boss) {
    if (boss && boss.variant === 'eon' && boss.eonTier) {
      const key = finalBossDef(boss.eonTier).key;
      return key === 'shade' ? 'shade' : key === 'eclipse' ? 'eclipse' : 'eon';
    }
    return (boss && boss.variant) || 'moss';
  }

  _isInterimFinalBoss(boss) {
    return Boolean(boss && boss.type === 'boss' && boss.variant === 'eon' && this.levelId === 'genesis' && (boss.eonTier || 0) > 0 && this.bossTier < FINAL_BOSS_COUNT);
  }

  _onEnemyDefeated(enemy, dir) {
    // 8.0：终章前两位守护者倒下后还会有下一位登场，此时不把 'boss' 记入已击败
    if (!this._isInterimFinalBoss(enemy)) this.defeatedIds.add(enemy.id);
    // 收藏图鉴：记录首次击败的敌人 / Boss
    const codexId = enemy.type === 'boss'
      ? (enemy.variant === 'frost' ? 'boss_frost' : enemy.variant === 'lava' ? 'boss_lava' : enemy.variant === 'sky' ? 'boss_sky' : enemy.variant === 'eon' ? (enemy.eonTier === 1 ? 'boss_shade' : enemy.eonTier === 2 ? 'boss_eclipse' : 'boss_eon') : 'boss_moss')
      : enemy.type;
    if (codexId) {
      this.save.collection = this.save.collection || { badges: [], enemies: [] };
      const seen = new Set(this.save.collection.enemies || []);
      seen.add(codexId);
      this.save.collection.enemies = Array.from(seen);
    }
    this.audio.enemyDie();
    this.camera.addShake(enemy.isBoss ? 16 : 5, enemy.isBoss ? 0.55 : 0.22);
    if (!enemy.isBoss) {
      // 6.0：小怪击败的收尾顿帧与扩散冲击波，让每一次击破都更有回馈
      this.hitStop = Math.max(this.hitStop || 0, 0.035);
      this.shockwaves.push({ x: enemy.centerX, y: Math.min(GROUND_TOP, enemy.y + enemy.h), age: 0, life: 0.28, maxRadius: 52, color: '#fff1a8' });
    }

    const burstColors = enemy.isBoss
      ? enemy.variant === 'lava'
        ? ['#ff6a2f', '#ffd166', '#3a1a20', '#ffffff', '#fff3c4']
        : enemy.variant === 'sky'
          ? ['#8fd3ff', '#ffd166', '#ffffff', '#e8f7ff', '#b28cff']
          : enemy.variant === 'eon'
            ? ['#c9a0ff', '#ffd166', '#8a63d6', '#ffffff', '#5fc8f0']
            : ['#8ff4ff', '#ffd36a', '#a8b3ab', '#ffffff', '#61bf5a']
      : enemy.type === 'bat'
        ? ['#b79bf0', '#ffe066', '#ffffff']
        : enemy.type === 'frost'
          ? ['#c9f4ff', '#7fd8f2', '#5f7bf0', '#ffffff']
          : enemy.type === 'ember'
            ? ['#ff9a3f', '#ffd166', '#fff3c4', '#ff6a2f']
            : enemy.type === 'magma'
              ? ['#ff6a2f', '#3a2326', '#ffb347', '#ffd166']
              : enemy.type === 'gale'
                ? ['#d8fbff', '#7fe3ff', '#ffffff', '#ffe9a8']
                : enemy.type === 'storm'
                  ? ['#c3bdf0', '#8e86c9', '#fff3a8', '#ffffff']
                  : enemy.type === 'echo'
                    ? ['#b79be8', '#ffd166', '#e8dcff', '#5a3a8c', '#ffffff']
                    : ['#93f0ea', '#45bfc7', '#ffffff', '#b6f5ee'];
    this.spawnBurst(enemy.centerX, enemy.centerY, enemy.isBoss ? 34 : 12, burstColors, enemy.isBoss ? 260 : 160, {
      gravity: enemy.isBoss ? 420 : 300,
      lifeMin: 0.35,
      lifeMax: enemy.isBoss ? 1.1 : 0.65,
      sizeMin: 4,
      sizeMax: enemy.isBoss ? 9 : 6,
      floor: GROUND_TOP,
      shape: 'square',
    });

    this.addFloatingText(
      enemy.centerX,
      enemy.y - 14,
      enemy.isBoss
        ? (enemy.variant === 'lava' ? '巨龙倒下！' : enemy.variant === 'sky' ? '巨鹏坠落！' : enemy.variant === 'eon' ? (enemy.eonTier ? finalBossDef(enemy.eonTier).name.split(' · ')[0] + ' 退场！' : '枯寂散去！') : '守卫倒下！')
        : '击败！',
      '#ffe27a',
      enemy.isBoss ? 24 : 16
    );

    this._spawnDrops(enemy);

    if (enemy.isBoss) {
      this._onBossDefeated(enemy);
    } else {
      this._gainXp(enemy.elite ? XP.eliteKill : XP.kill);
      this._syncRun();
      this.persist();
    }
  }

  _spawnDrops(enemy) {
    const count = enemy.drop || 1;
    let groundTop = GROUND_TOP;
    if (enemy.type === 'slime') groundTop = enemy.y + enemy.h;
    const restY = groundTop - 10;
    for (let i = 0; i < count; i += 1) {
      this.dropCounter += 1;
      const spread = enemy.isBoss ? 190 : 70;
      this.level.coins.push({
        id: `drop_${this.dropCounter}`,
        x: clamp(enemy.centerX + (Math.random() - 0.5) * spread, 12, this.worldWidth - 12),
        y: enemy.centerY,
        taken: false,
        dropped: true,
        age: 0,
        vx: (Math.random() - 0.5) * (enemy.isBoss ? 260 : 150),
        vy: -140 - Math.random() * (enemy.isBoss ? 200 : 110),
        restY,
      });
    }
  }

  _onBossWake(boss) {
    const iceBoss = boss.variant === 'frost';
    const lavaBoss = boss.variant === 'lava';
    const skyBoss = boss.variant === 'sky';
    const eonBoss = boss.variant === 'eon';
    this.audio.bossWake?.();
    if (lavaBoss) this.audio.dragonRoar?.();
    if (skyBoss) this.audio.windRoar?.();
    if (eonBoss) this.audio.eonWake?.();
    this.camera.addShake(lavaBoss ? 12 : skyBoss ? 11 : eonBoss ? 13 : 10, lavaBoss ? 0.6 : skyBoss ? 0.5 : eonBoss ? 0.62 : 0.45);
    this.ui?.toast(
      lavaBoss
        ? '熔岩巨龙苏醒了！看准前摇：跳砸 / 烈焰吐息 / 冲锋 / 熔岩弹幕 / 地脉喷发，趁硬直用尾击与火球反击！'
        : skyBoss
          ? '苍穹巨鹏苏醒了！看准前摇：俯冲 / 羽刃 / 飓风冲锋 / 雷击 / 旋风，趁硬直用尾击与火球反击！'
          : eonBoss
            ? `第 ${boss.eonTier || 1}/${FINAL_BOSS_COUNT} 位守护者「${finalBossDef(boss.eonTier || 1).name}」苏醒了！看准前摇，趁硬直用尾击与火球反击！`
            : iceBoss
              ? '冰霜巨兽苏醒了！看准前摇：跳砸 / 冲锋 / 弹幕，趁硬直用尾击与火球反击！'
              : '遗迹守卫苏醒了！躲开落点，用尾击与火球反击！',
      'warn',
      3400
    );
    this.addFloatingText(boss.centerX, boss.y - 24, '!', lavaBoss ? '#ff9a3f' : skyBoss ? '#bfeaff' : eonBoss ? '#d8c2ff' : '#ffef9a', 30);
    this.spawnDust(boss.x + 24, GROUND_TOP, 8, 1);
    this.spawnDust(boss.x + boss.w - 24, GROUND_TOP, 8, -1);
    if (eonBoss) {
      // 枯寂苏醒：一圈暗紫归寂涟漪扩散
      this.shockwaves.push({ x: boss.centerX, y: boss.y + boss.h / 2, age: 0, life: 0.6, maxRadius: 150, color: '#c9a0ff' });
      this.spawnBurst(boss.centerX, boss.y + boss.h / 2, 26, VOID_COLORS, 220, {
        gravity: -20,
        lifeMin: 0.3,
        lifeMax: 0.8,
        sizeMin: 3,
        sizeMax: 7,
        glow: true,
      });
    }
    if (skyBoss) {
      // 苏醒瞬间振翅：卷起一圈云气
      this.spawnBurst(boss.centerX, boss.y + 30, 18, WIND_COLORS, 210, {
        gravity: -40,
        lifeMin: 0.3,
        lifeMax: 0.7,
        sizeMin: 3,
        sizeMax: 6,
        glow: true,
      });
    }
    // 5.0 心声回响：守护者「初醒」的自白——它不是恶，只是把自己的执念攥得太紧、忘了为何而守
    this.bossPhase2Announced = false;
    if (!COMBAT_ONLY) {
      this._queueDialogIfNew(`boss_${this._bossCode(boss)}_intro`);
      this._prioritizeDialogue();
    }
    this._syncRun();
    this.persist();
  }

  /** 5.0：守护者（或枯寂）生命降到一半，进入二阶段——说出「执念」，同行伙伴回以鼓励。 */
  _onBossPhase2(boss) {
    const code = this._bossCode(boss);
    const color = code === 'lava' ? '#ffd166' : code === 'sky' ? '#bfeaff' : code === 'eon' ? '#e6d6ff' : code === 'shade' ? '#d9d2ff' : code === 'eclipse' ? '#e8d4ff' : code === 'frost' ? '#bfeaff' : '#f0dcff';
    const cry = code === 'lava' ? '巨龙震怒！' : code === 'sky' ? '巨鹏振翅！' : code === 'eon' ? '枯寂·最后回响！' : code === 'shade' ? '寂影分身！' : code === 'eclipse' ? '黯潮汹涌！' : code === 'frost' ? '风雪骤起！' : '巨像暴走！';
    this.camera.addShake(boss.variant === 'eon' || boss.variant === 'lava' ? 10 : 8, 0.4);
    this.addFloatingText(boss.centerX, boss.y - 20, cry, color, 24);
    if (!COMBAT_ONLY) {
      this._queueDialogIfNew(`boss_${code}_phase2`);
      for (const cid of this.activeCompanions || []) this._queueCheerLine(cid, code);
      this._prioritizeDialogue();
    }
    this._syncRun();
    this.persist();
  }

  /** 8.0：终章非最终守护者倒下——回血、清弹、播「退场」对话，并安排下一位守护者登场。 */
  _onInterimFinalBossDefeated(boss) {
    const code = this._bossCode(boss);
    const nextTier = this.bossTier + 1;
    const cur = finalBossDef(this.bossTier);
    const next = finalBossDef(nextTier);
    this.bossHpCache = 0;
    this.bossPhase2Announced = false;
    this.enemyProjectiles = [];
    if (Array.isArray(this.level.erosions)) this.level.erosions = this.level.erosions.filter((f) => f.state !== 'warn');
    if (this.hp < this.maxHp) this.hp += 1;
    if (this.dino) this.dino.invulnTimer = Math.max(this.dino.invulnTimer, 1.4);
    this._gainXp(XP.bossTier, boss.centerX, boss.y - 16, false);
    this.ui?.toast(`第 ${this.bossTier}/${FINAL_BOSS_COUNT} 位守护者「${cur.name}」倒下了！生命 +1 · 「${next.name}」即将应召而来，留意地面法阵！`, 'success', 3400);
    const outroCode = code;
    if (!COMBAT_ONLY) {
      this._skipDialogues([`boss_${outroCode}_intro`, `boss_${outroCode}_phase2`]);
      this._queueDialogIfNew(`boss_${outroCode}_outro`);
      this._prioritizeDialogue();
    }
    this.bossTier = nextTier;
    // 9.0：下一位守护者不再凭空现身——先在地面亮起 2.2 秒「归寂法阵」预警（Renderer 绘制），法阵聚拢后守护者才降临
    this.bossPending = { tier: nextTier, timer: 2.2, total: 2.2 };
    this.camera.addShake(18, 0.7);
    this._syncRun();
    this.persist();
    this._updateHud();
  }

  /** 8.0：唤出终章下一位守护者（满血、独立登场）。 */
  _spawnNextFinalBoss() {
    const tier = this.bossTier;
    const def = finalBossDef(tier);
    const hp = finalBossHp(tier, this.enemyHpMul);
    this.bossPending = null;
    this.level.enemies = this.level.enemies.filter((e) => !(e.id === 'boss' && !e.alive));
    const enemy = new Enemy(
      { id: 'boss', type: 'boss', variant: 'eon', eonTier: tier, baseHp: def.baseHp, x: 4320, y: GROUND_TOP - 144, w: 124, h: 100, hp, minX: 4000, maxX: 4700, drop: 20 },
      { bossHp: hp }
    );
    this.level.enemies.push(enemy);
    this.bossHpCache = hp;
    this.bossPhase2Announced = false;
    this.enemyProjectiles = [];
    this.audio.eonWake?.();
    // 9.0：法阵收束 → 守护者现身的汇聚特效（位置与原法阵一致，玩家有充分预期）
    this.spawnBurst(4382, GROUND_TOP - 70, 24, VOID_COLORS, 230, {
      gravity: -40,
      lifeMin: 0.3,
      lifeMax: 0.7,
      sizeMin: 3,
      sizeMax: 7,
      glow: true,
    });
    this.shockwaves.push({ x: 4382, y: GROUND_TOP - 70, age: 0, life: 0.5, maxRadius: 120, color: '#c9a0ff' });
    this.ui?.toast(`第 ${tier}/${FINAL_BOSS_COUNT} 位守护者「${def.name}」应召降临！`, 'warn', 2600);
    enemy.wake();
    this._onBossWake(enemy);
    this._syncRun();
    this.persist();
  }

  _onBossDefeated(boss) {
    const iceBoss = boss.variant === 'frost';
    const lavaBoss = boss.variant === 'lava';
    const skyBoss = boss.variant === 'sky';
    const eonBoss = boss.variant === 'eon';
    // 8.0：终章前两位守护者退场 → 换场后下一位登场（不解除屏障、不结算）
    if (this._isInterimFinalBoss(boss)) {
      this._onInterimFinalBossDefeated(boss);
      return;
    }
    this.bossDefeated = true;
    this.bossHpCache = 0;
    this.level.barrier.open = true;
    if (this.level.gate) this.level.gate.open = true;
    this.defeatedIds.add('boss');

    this.audio.barrierBreak();
    this.camera.addShake(lavaBoss || eonBoss ? 16 : 14, 0.55);
    this.addFloatingText(
      this.level.barrier.x,
      250,
      lavaBoss ? '熔岩封印解除' : skyBoss ? '风暴屏障解除' : eonBoss ? '归寂屏障解除' : iceBoss ? '结界解除' : '封印解除',
      lavaBoss ? '#ffd166' : skyBoss ? '#bfeaff' : eonBoss ? '#e6d6ff' : '#f0dcff',
      24
    );

    // 屏障消散粒子
    for (let i = 0; i < 30; i += 1) {
      this._addParticle({
        x: this.level.barrier.x + (Math.random() - 0.5) * 46,
        y: 110 + Math.random() * 350,
        vx: (Math.random() - 0.5) * 90,
        vy: -40 - Math.random() * 150,
        gravity: -30,
        life: 0.6 + Math.random() * 0.8,
        maxLife: 1.4,
        size: 3 + Math.random() * 4,
        color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? (lavaBoss ? '#ffb347' : skyBoss ? '#7fe3ff' : eonBoss ? '#c9a0ff' : iceBoss ? '#9be6ff' : '#d8b4ff') : lavaBoss ? '#ff6a2f' : skyBoss ? '#ffe9a8' : eonBoss ? '#ffd166' : '#9af7ff',
        shape: 'square',
        glow: true,
        fade: 0.5,
        floor: GROUND_TOP,
      });
    }

    if (lavaBoss) {
      if (this.hp < this.maxHp) this.hp += 1;
      this.ui?.toast('熔岩巨龙倒下了！熔岩屏障解除，向右穿过熔心之门！', 'success', 3400);
    } else if (skyBoss) {
      if (this.hp < this.maxHp) this.hp += 1;
      this.ui?.toast('苍穹巨鹏倒下了！风暴屏障解除，向右穿过天空圣境之门！', 'success', 3400);
    } else if (eonBoss) {
      if (this.hp < this.maxHp) this.hp += 1;
      this.ui?.toast('枯寂散去了！归寂屏障消散，向右穿过新生之门！', 'success', 3600);
    } else if (iceBoss) {
      if (this.hp < this.maxHp) this.hp += 1;
      this.ui?.toast('冰霜巨兽倒下了！晶柱结界解除，向右穿过霜之门！', 'success', 3200);
    } else if (this.hp < this.maxHp) {
      this.hp += 1;
      this.ui?.toast('遗迹守卫被击败！生命 +1，藤蔓屏障消失了！向右前往森林之门！', 'success', 3400);
    } else {
      this.ui?.toast('遗迹守卫被击败！藤蔓屏障消失了，向右前往森林之门！', 'success', 3400);
    }

    // 5.0 心声回响：守护者「和解」——卸下执念、重归平静（非阻塞对话框；终章为枯寂退回循环）
    // 6.0：若它的「初醒 / 执念」对话还没播完（玩家抢先击败），跳过剩余台词，让「和解」立刻接上
    const outroCode = this._bossCode(boss);
    if (!COMBAT_ONLY) {
      this._skipDialogues([`boss_${outroCode}_intro`, `boss_${outroCode}_phase2`]);
      this._queueDialogIfNew(`boss_${outroCode}_outro`);
      this._prioritizeDialogue();
    }
    this._gainXp(XP.bossTier, boss.centerX, boss.y - 18, false);
    this._syncRun();
    this.persist();
  }

  onBossJump(boss) {
    this.audio.bossJump();
    this.spawnDust(boss.centerX, GROUND_TOP, 6, 0);
  }

  onBossLand(boss) {
    this.audio.bossSlam();
    this.camera.addShake(13, 0.38);
    this.shockwaves.push({
      x: boss.centerX,
      y: GROUND_TOP,
      age: 0,
      life: 0.55,
      maxRadius: boss.variant === 'frost' ? 104 : boss.variant === 'lava' ? 112 : boss.variant === 'sky' ? 108 : boss.variant === 'eon' ? 128 : 120,
      color: boss.variant === 'frost' ? '#a9ecff' : boss.variant === 'lava' ? '#ffb347' : boss.variant === 'sky' ? '#bfeaff' : boss.variant === 'eon' ? '#c9a0ff' : null,
    });
    if (boss.variant === 'lava') {
      // 熔岩巨龙落地：地面溅起大圈火星
      this.spawnBurst(boss.centerX, GROUND_TOP - 4, 18, LAVA_COLORS, 210, {
        gravity: 420,
        lifeMin: 0.25,
        lifeMax: 0.6,
        sizeMin: 3,
        sizeMax: 7,
        glow: true,
        floor: GROUND_TOP,
      });
    } else if (boss.variant === 'sky') {
      // 苍穹巨鹏俯冲落地：掀起一圈云浪
      this.spawnBurst(boss.centerX, GROUND_TOP - 6, 18, WIND_COLORS, 215, {
        gravity: 140,
        lifeMin: 0.28,
        lifeMax: 0.66,
        sizeMin: 3,
        sizeMax: 7,
        glow: true,
        floor: GROUND_TOP,
      });
    } else if (boss.variant === 'eon') {
      // 枯寂坠击落地：地面炸开暗紫涟漪
      this.spawnBurst(boss.centerX, GROUND_TOP - 6, 22, VOID_COLORS, 235, {
        gravity: 300,
        lifeMin: 0.28,
        lifeMax: 0.7,
        sizeMin: 3,
        sizeMax: 8,
        glow: true,
        floor: GROUND_TOP,
      });
    }
    this.spawnDust(boss.centerX - 34, GROUND_TOP, 8, -1);
    this.spawnDust(boss.centerX + 34, GROUND_TOP, 8, 1);
    // 落地砸击：站在地面且靠近落点的玩家会受到伤害；站在高台上可以躲开
    const d = this.dino;
    if (!d) return;
    const nearGround = d.y + d.height > GROUND_TOP - 18;
    const dx = Math.abs(d.centerX - boss.centerX);
    const slamRange = boss.variant === 'eon' ? 104 : 96;
    if (nearGround && dx < slamRange) {
      this.damagePlayer(1, boss.centerX, 'bossSlam');
    }
  }

  // ================================================================== 冰霜巨兽事件回调

  onIceBossTelegraph(boss, attack) {
    const label = attack === 'slam' ? '跳砸！' : attack === 'charge' ? '冲锋！' : '冰晶弹幕！';
    this.addFloatingText(boss.centerX, boss.y - 16, label, '#ffe27a', 18);
    this.audio.iceShard?.();
  }

  onIceBossCharge(boss) {
    this.camera.addShake(5, 0.16);
    this.audio.bossSlam?.();
    this.spawnDust(boss.centerX - boss.facing * 28, GROUND_TOP, 7, -boss.facing);
  }

  onIceBossVolley(boss) {
    this.audio.iceShard?.();
    this.spawnBurst(boss.centerX + boss.facing * 36, boss.y + 24, 9, ['#d9fbff', '#8fe3f7', '#ffffff'], 130, {
      gravity: -20,
      lifeMin: 0.2,
      lifeMax: 0.42,
      sizeMin: 3,
      sizeMax: 5,
      glow: true,
    });
  }

  onIceBossLand(boss) {
    this.camera.addShake(8, 0.22);
    this.spawnBurst(boss.centerX, GROUND_TOP - 4, 16, ['#eaf9ff', '#bfe8f7', '#ffffff', '#7fd8f2'], 190, {
      gravity: 420,
      lifeMin: 0.25,
      lifeMax: 0.55,
      sizeMin: 3,
      sizeMax: 6,
      shape: 'square',
      floor: GROUND_TOP,
    });
  }

  // ================================================================== 熔岩巨龙事件回调（第三章 Boss）

  onLavaBossTelegraph(boss, attack) {
    const labels = {
      slam: '跳砸！',
      breath: '烈焰吐息！',
      charge: '冲锋！',
      volley: '熔岩弹幕！',
      eruption: '地脉喷发！',
    };
    const label = labels[attack] || '！';
    this.addFloatingText(boss.centerX, boss.y - 22, label, '#ffb347', 19);
    if (attack === 'breath' || attack === 'eruption') this.audio.dragonRoar?.();
    else this.audio.bossJump?.();
  }

  onLavaBossLand(boss) {
    this.camera.addShake(9, 0.24);
    this.spawnBurst(boss.centerX, GROUND_TOP - 4, 16, LAVA_COLORS, 200, {
      gravity: 420,
      lifeMin: 0.25,
      lifeMax: 0.6,
      sizeMin: 3,
      sizeMax: 6,
      glow: true,
      floor: GROUND_TOP,
    });
  }

  onLavaBossWallCrash(boss) {
    this.audio.crash?.();
    this.spawnBurst(boss.centerX + boss.facing * 36, GROUND_TOP - 30, 14, LAVA_COLORS, 190, {
      gravity: 320,
      lifeMin: 0.25,
      lifeMax: 0.55,
      sizeMin: 3,
      sizeMax: 6,
      glow: true,
      floor: GROUND_TOP,
    });
  }

  onLavaBossBreathStart(boss) {
    this.audio.fire();
    this.audio.dragonRoar?.();
    this.camera.addShake(4, 0.18);
    this.spawnBurst(boss.centerX + boss.facing * 60, boss.y + 34, 10, LAVA_COLORS, 150, {
      gravity: -20,
      lifeMin: 0.2,
      lifeMax: 0.42,
      sizeMin: 3,
      sizeMax: 6,
      glow: true,
    });
  }

  /** 烈焰吐息进行中：每帧生成火柱粒子并判定正面长条范围伤害。 */
  onLavaBossBreath(boss, dt) {
    const dir = boss.facing;
    const ox = boss.centerX + dir * 62;
    const oy = boss.y + 36;
    const len = 200;
    const zone = {
      x: dir > 0 ? boss.centerX + 18 : boss.centerX - 18 - len,
      y: GROUND_TOP - 64,
      w: len,
      h: 64,
    };
    // 火舌粒子
    for (let i = 0; i < 3; i += 1) {
      const k = Math.random();
      this._addParticle({
        x: ox + dir * k * 150,
        y: oy + (Math.random() - 0.5) * 26 + k * 18,
        vx: dir * (260 + Math.random() * 180),
        vy: -30 + (Math.random() - 0.5) * 70,
        gravity: -50,
        life: 0.18 + Math.random() * 0.14,
        maxLife: 0.32,
        size: 4 + Math.random() * 4 + k * 3,
        color: i % 3 === 0 ? '#ff6a2f' : i % 3 === 1 ? '#ffb347' : '#ffd166',
        shape: 'square',
        glow: true,
        fade: 0.18,
      });
    }
    if (this.state !== 'playing') return;
    const d = this.dino;
    if (!d) return;
    const body = { x: d.x + 2, y: d.y + 3, w: d.width - 4, h: d.height - 4 };
    if (aabb(body, zone)) {
      const hurt = this.damagePlayer(1, boss.centerX, 'lavaBreath');
      if (hurt) {
        this.spawnBurst(d.centerX, d.y + 18, 8, LAVA_COLORS, 140, {
          gravity: 120,
          lifeMin: 0.2,
          lifeMax: 0.45,
          sizeMin: 3,
          sizeMax: 5,
          glow: true,
        });
      }
    }
  }

  onLavaBossCharge(boss) {
    this.camera.addShake(6, 0.18);
    this.audio.bossSlam?.();
    this.audio.dragonRoar?.();
    this.spawnDust(boss.centerX - boss.facing * 34, GROUND_TOP, 9, -boss.facing);
    this.spawnBurst(boss.centerX - boss.facing * 30, GROUND_TOP - 10, 8, LAVA_COLORS, 120, {
      gravity: 260,
      lifeMin: 0.2,
      lifeMax: 0.42,
      sizeMin: 3,
      sizeMax: 5,
      glow: true,
      floor: GROUND_TOP,
    });
  }

  onLavaBossVolley(boss) {
    this.audio.lavaShot?.();
    this.spawnBurst(boss.centerX + boss.facing * 48, boss.y + 34, 10, LAVA_COLORS, 140, {
      gravity: -20,
      lifeMin: 0.2,
      lifeMax: 0.44,
      sizeMin: 3,
      sizeMax: 5,
      glow: true,
    });
  }

  /** 地脉喷发：在玩家脚下与场地两侧布置喷发预警。 */
  onLavaBossEruption(boss) {
    this.audio.dragonRoar?.();
    this.camera.addShake(9, 0.3);
    const d = this.dino;
    const xs = [];
    if (d) xs.push(d.centerX);
    xs.push(boss.centerX - 170, boss.centerX + 170);
    if (boss.phase2 && d) xs.push(d.centerX - 120, d.centerX + 120);
    // 去重（避免两个喷发完全重叠）
    const used = [];
    for (const rawX of xs) {
      const x = clamp(rawX, boss.minX - 30, boss.maxX + 30);
      if (used.some((u) => Math.abs(u - x) < 46)) continue;
      used.push(x);
      this.spawnLavaEruption(x, Math.max(46, boss.minX - 20), Math.min(4960, boss.maxX + 20));
    }
    this.addFloatingText(boss.centerX, boss.y - 8, '地脉喷发！', '#ff8a4c', 17);
  }

  spawnLavaEruption(x, minX = 3840, maxX = 5000) {
    this.level.eruptions.push({
      x: clamp(x, minX, maxX),
      state: 'warn',
      timer: 0.82,
      warnTime: 0.82,
      burstTime: 0.52,
      hit: false,
      done: false,
    });
    if (this.level.eruptions.length > 16) this.level.eruptions.shift();
  }

  _updateEruptions(dt) {
    const list = this.level.eruptions;
    if (!list || !list.length) return;
    const d = this.dino;
    const body = { x: d.x + 2, y: d.y + 3, w: d.width - 4, h: d.height - 4 };
    for (const e of list) {
      if (e.done) continue;
      e.timer -= dt;
      if (e.state === 'warn' && e.timer <= 0) {
        e.state = 'burst';
        e.timer = e.burstTime;
        this.audio.lavaErupt?.();
        this.camera.addShake(6, 0.2);
        this.spawnBurst(e.x, GROUND_TOP - 8, 16, LAVA_COLORS, 230, {
          gravity: 300,
          lifeMin: 0.3,
          lifeMax: 0.7,
          sizeMin: 3,
          sizeMax: 7,
          glow: true,
          angle: -Math.PI / 2,
          spread: 1.4,
          floor: GROUND_TOP,
        });
      } else if (e.state === 'burst' && e.timer <= 0) {
        e.done = true;
      }
      if (e.state === 'burst' && !e.hit && this.state === 'playing') {
        const zone = { x: e.x - 22, y: GROUND_TOP - 140, w: 44, h: 140 };
        if (aabb(body, zone)) {
          e.hit = true;
          const hurt = this.damagePlayer(1, e.x, 'eruption');
          if (this.state !== 'playing') return;
          if (hurt) this.addFloatingText(d.centerX, d.y - 10, '地脉灼烧！', '#ffb347', 15);
        }
      }
      if (e.state === 'burst' && Math.random() < 0.5) {
        this._addParticle({
          x: e.x + (Math.random() - 0.5) * 34,
          y: GROUND_TOP - 10 - Math.random() * 80,
          vx: (Math.random() - 0.5) * 50,
          vy: -90 - Math.random() * 80,
          gravity: -40,
          life: 0.25 + Math.random() * 0.2,
          maxLife: 0.45,
          size: 3 + Math.random() * 3,
          color: Math.random() < 0.5 ? '#ffb347' : '#ff6a2f',
          shape: 'square',
          glow: true,
          fade: 0.2,
        });
      }
    }
    this.level.eruptions = list.filter((e) => !e.done);
  }

  // ================================================================== 苍穹之境：气流 / 云台 / 风刃 / 雷击 / 旋风 / 风之羽

  /** 上升气流：主角进入气柱范围后持续获得升力（可以乘气流腾空摘取高处的风之羽）。 */
  _updateUpdrafts(dt) {
    const list = this.level.updrafts;
    if (!list || !list.length) return;
    const d = this.dino;
    if (!d) return;
    const cx = d.centerX;
    for (const up of list) {
      if (cx < up.x || cx > up.x + up.w) continue;
      if (d.y + d.height <= up.top || d.y >= up.bottom) continue;
      // 气流托举：把向下速度快速抬升为向上的稳定升力
      const lift = 4300 * dt;
      d.vy = Math.min(d.vy - lift, -430);
      if (d.onGround && d.y + d.height >= GROUND_TOP - 4) {
        d.onGround = false;
        d.coyoteTimer = 0;
        d.jumpsUsed = 0;
      }
      d.onGround = false;
      d.gliding = false;
      if (Math.random() < 0.4) {
        this._addParticle({
          x: cx + (Math.random() - 0.5) * up.w * 0.7,
          y: d.y + d.height - Math.random() * 36,
          vx: (Math.random() - 0.5) * 30,
          vy: -170 - Math.random() * 130,
          gravity: -80,
          life: 0.3 + Math.random() * 0.25,
          maxLife: 0.55,
          size: 2 + Math.random() * 2.5,
          color: Math.random() < 0.5 ? '#d8fbff' : '#ffffff',
          shape: 'square',
          glow: true,
          fade: 0.25,
        });
      }
      break;
    }
  }

  /** 移动云台：水平 / 垂直往返，并带着站在上面的角色一起移动。 */
  _updateSkyPlatforms(dt) {
    const plats = this.level.platforms;
    if (!plats || !plats.length) return;
    const d = this.dino;
    for (const pl of plats) {
      if (!pl.move) continue;
      const prevX = pl.x;
      const prevY = pl.y;
      pl.dir = pl.dir || 1;
      if (pl.move.axis === 'x') {
        pl.x += pl.dir * pl.move.speed * dt;
        if (pl.x >= pl.move.max) {
          pl.x = pl.move.max;
          pl.dir = -1;
        } else if (pl.x <= pl.move.min) {
          pl.x = pl.move.min;
          pl.dir = 1;
        }
      } else {
        pl.y += pl.dir * pl.move.speed * dt;
        if (pl.y >= pl.move.max) {
          pl.y = pl.move.max;
          pl.dir = -1;
        } else if (pl.y <= pl.move.min) {
          pl.y = pl.move.min;
          pl.dir = 1;
        }
      }
      const dx = pl.x - prevX;
      const dy = pl.y - prevY;
      if (!d || !d.onGround) continue;
      const feet = d.y + d.height;
      const onTop = d.x + d.width > prevX + 2 && d.x < prevX + pl.w - 2 && Math.abs(feet - prevY) < 3;
      if (onTop) {
        d.x = clamp(d.x + dx, 0, this.worldWidth - d.width);
        d.y += dy;
      }
    }
  }

  /** 风灵蓄力：准备射出双发风刃 */
  onGaleCharge(enemy) {
    this.audio.staticCharge?.();
    this.addFloatingText(enemy.centerX, enemy.y - 12, '风刃！', '#bfeaff', 14);
  }

  /** 雷云蓄力：准备劈下落雷 */
  onStormCharge(enemy) {
    this.audio.staticCharge?.();
    this.addFloatingText(enemy.centerX, enemy.y - 14, '落雷！', '#fff3a8', 14);
  }

  /** 风灵 / 巨鹏：双发风刃 */
  spawnWindBlades(enemy) {
    this.audio.windShot?.();
    this.spawnBurst(enemy.centerX + enemy.facing * 12, enemy.centerY, 6, WIND_COLORS, 110, {
      gravity: -20,
      lifeMin: 0.18,
      lifeMax: 0.36,
      sizeMin: 2,
      sizeMax: 4,
      glow: true,
      angle: enemy.facing > 0 ? 0 : Math.PI,
      spread: 0.9,
    });
    this.spawnEnemyShard(enemy, -0.1);
    this.spawnEnemyShard(enemy, 0.1);
  }

  // ---------------------------------------------------------------- 苍穹巨鹏事件回调（第四章 Boss）

  onSkyBossTelegraph(boss, attack) {
    const labels = {
      dive: '俯冲！',
      plume: '羽刃！',
      gust: '飓风冲锋！',
      bolt: '雷击！',
      cyclone: '旋风！',
    };
    const label = labels[attack] || '！';
    this.addFloatingText(boss.centerX, boss.y - 20, label, '#bfeaff', 19);
    if (attack === 'bolt' || attack === 'cyclone') this.audio.windRoar?.();
    else if (attack === 'dive') this.audio.bossJump?.();
    else this.audio.staticCharge?.();
  }

  onSkyBossDive(boss) {
    this.camera.addShake(4, 0.18);
    this.spawnBurst(boss.centerX, boss.y + 32, 10, WIND_COLORS, 150, {
      gravity: -30,
      lifeMin: 0.2,
      lifeMax: 0.42,
      sizeMin: 3,
      sizeMax: 5,
      glow: true,
    });
  }

  onSkyBossLand(boss) {
    this.camera.addShake(9, 0.24);
    this.spawnBurst(boss.centerX, GROUND_TOP - 4, 16, WIND_COLORS, 205, {
      gravity: 180,
      lifeMin: 0.25,
      lifeMax: 0.58,
      sizeMin: 3,
      sizeMax: 6,
      glow: true,
      floor: GROUND_TOP,
    });
  }

  onSkyBossWallCrash(boss) {
    this.audio.crash?.();
    this.spawnBurst(boss.centerX + boss.facing * 36, GROUND_TOP - 30, 14, WIND_COLORS, 190, {
      gravity: 300,
      lifeMin: 0.25,
      lifeMax: 0.55,
      sizeMin: 3,
      sizeMax: 6,
      glow: true,
      floor: GROUND_TOP,
    });
  }

  onSkyBossGust(boss) {
    this.camera.addShake(6, 0.18);
    this.audio.bossSlam?.();
    this.audio.whirlwind?.();
    this.spawnDust(boss.centerX - boss.facing * 34, GROUND_TOP, 9, -boss.facing);
    this.spawnBurst(boss.centerX - boss.facing * 30, GROUND_TOP - 10, 8, WIND_COLORS, 120, {
      gravity: 200,
      lifeMin: 0.2,
      lifeMax: 0.42,
      sizeMin: 3,
      sizeMax: 5,
      glow: true,
      floor: GROUND_TOP,
    });
  }

  onSkyBossPlume(boss) {
    this.audio.windRoar?.();
    this.spawnBurst(boss.centerX + boss.facing * 50, boss.y + 30, 10, WIND_COLORS, 150, {
      gravity: -20,
      lifeMin: 0.2,
      lifeMax: 0.44,
      sizeMin: 3,
      sizeMax: 5,
      glow: true,
    });
  }

  /** 雷击：在玩家附近与场地两侧布置落雷预警。 */
  onSkyBossBolt(boss) {
    this.audio.thunder?.();
    this.camera.addShake(8, 0.28);
    const d = this.dino;
    const xs = [];
    if (d) xs.push(d.centerX);
    xs.push(boss.centerX - 160, boss.centerX + 160);
    if (boss.phase2 && d) xs.push(d.centerX - 95, d.centerX + 95);
    const used = [];
    for (const rawX of xs) {
      const x = clamp(rawX, boss.minX - 60, Math.min(this.worldWidth - 90, boss.maxX + 140));
      if (used.some((u) => Math.abs(u - x) < 52)) continue;
      used.push(x);
      this.spawnSkyBolt(x);
    }
    this.addFloatingText(boss.centerX, boss.y - 10, '雷击！', '#fff3a8', 17);
  }

  spawnSkyBolt(x) {
    if (!this.level.skyBolts) this.level.skyBolts = [];
    this.level.skyBolts.push({
      x: clamp(x, 80, this.worldWidth - 80),
      state: 'warn',
      timer: 0.6,
      warnTime: 0.6,
      strikeTime: 0.22,
      hit: false,
      done: false,
    });
    if (this.level.skyBolts.length > 14) this.level.skyBolts.shift();
    this.audio.staticCharge?.();
  }

  _updateSkyBolts(dt) {
    const list = this.level.skyBolts;
    if (!list || !list.length) return;
    const d = this.dino;
    const body = { x: d.x + 2, y: d.y + 3, w: d.width - 4, h: d.height - 4 };
    for (const e of list) {
      if (e.done) continue;
      e.timer -= dt;
      if (e.state === 'warn' && e.timer <= 0) {
        e.state = 'strike';
        e.timer = e.strikeTime;
        this.audio.thunder?.();
        this.camera.addShake(5, 0.2);
        this.spawnBurst(e.x, GROUND_TOP - 12, 18, THUNDER_COLORS, 230, {
          gravity: 260,
          lifeMin: 0.25,
          lifeMax: 0.55,
          sizeMin: 3,
          sizeMax: 6,
          glow: true,
          angle: -Math.PI / 2,
          spread: 1.3,
          floor: GROUND_TOP,
        });
      } else if (e.state === 'strike' && e.timer <= 0) {
        e.done = true;
      }
      if (e.state === 'strike' && !e.hit && this.state === 'playing') {
        const zone = { x: e.x - 17, y: 60, w: 34, h: GROUND_TOP - 60 };
        if (aabb(body, zone)) {
          e.hit = true;
          const hurt = this.damagePlayer(1, e.x, 'thunder');
          if (this.state !== 'playing') return;
          if (hurt) {
            d.vy = Math.min(d.vy, -180);
            this.addFloatingText(d.centerX, d.y - 10, '雷击！', '#fff3a8', 15);
          }
        }
      }
    }
    this.level.skyBolts = list.filter((e) => !e.done);
  }

  /** 旋风：在玩家附近与场地两侧生成旋转气柱，短暂成形后缓慢移动并卷起碰到的角色。 */
  onSkyBossCyclone(boss) {
    this.audio.whirlwind?.();
    this.camera.addShake(7, 0.26);
    const d = this.dino;
    const xs = [];
    if (d) xs.push(d.centerX);
    xs.push(boss.centerX - 180, boss.centerX + 180);
    if (boss.phase2 && d) xs.push(d.centerX - 110, d.centerX + 110);
    const used = [];
    for (const rawX of xs) {
      const x = clamp(rawX, boss.minX - 80, Math.min(this.worldWidth - 110, boss.maxX + 220));
      if (used.some((u) => Math.abs(u - x) < 66)) continue;
      used.push(x);
      this.spawnCyclone(x);
    }
    this.addFloatingText(boss.centerX, boss.y - 10, '旋风！', '#bfeaff', 17);
  }

  spawnCyclone(x) {
    if (!this.level.cyclones) this.level.cyclones = [];
    const dir = Math.random() < 0.5 ? -1 : 1;
    this.level.cyclones.push({
      x: clamp(x, 80, this.worldWidth - 80),
      vx: dir * 88,
      timer: 2.3,
      life: 2.3,
      grace: 0.46,
      height: 104,
      used: false,
      done: false,
    });
    if (this.level.cyclones.length > 8) this.level.cyclones.shift();
    this.spawnBurst(x, GROUND_TOP - 10, 10, WIND_COLORS, 130, {
      gravity: -30,
      lifeMin: 0.2,
      lifeMax: 0.42,
      sizeMin: 3,
      sizeMax: 5,
      glow: true,
    });
  }

  _updateCyclones(dt) {
    const list = this.level.cyclones;
    if (!list || !list.length) return;
    const d = this.dino;
    const body = { x: d.x + 3, y: d.y + 3, w: d.width - 6, h: d.height - 4 };
    for (const c of list) {
      if (c.done) continue;
      c.timer -= dt;
      if (c.grace > 0) {
        c.grace = Math.max(0, c.grace - dt);
      } else {
        c.x = clamp(c.x + c.vx * dt, 80, this.worldWidth - 80);
      }
      if (c.timer <= 0) {
        c.done = true;
        continue;
      }
      if (Math.random() < 0.45) {
        this._addParticle({
          x: c.x + (Math.random() - 0.5) * 36,
          y: GROUND_TOP - 10 - Math.random() * 70,
          vx: (Math.random() - 0.5) * 60 + c.vx * 0.5,
          vy: -100 - Math.random() * 90,
          gravity: -30,
          life: 0.24 + Math.random() * 0.2,
          maxLife: 0.44,
          size: 2 + Math.random() * 2.5,
          color: Math.random() < 0.5 ? '#e2faff' : '#a0e0ff',
          shape: 'square',
          glow: true,
          fade: 0.22,
        });
      }
      if (c.grace <= 0 && !c.used && this.state === 'playing') {
        const zone = { x: c.x - 24, y: GROUND_TOP - (c.height || 104), w: 48, h: c.height || 104 };
        if (aabb(body, zone)) {
          c.used = true;
          const hurt = this.damagePlayer(1, c.x, 'cyclone');
          if (this.state !== 'playing') return;
          if (hurt) {
            // 被旋风卷起并抛向一侧
            d.vx = (d.centerX >= c.x ? 1 : -1) * 230;
            d.vy = -420;
            d.onGround = false;
            this.addFloatingText(d.centerX, d.y - 10, '被旋风卷起！', '#bfeaff', 15);
          }
        }
      }
    }
    this.level.cyclones = list.filter((c) => !c.done);
  }

  /** 风之羽：天空关卡专属收集物（共 3 枚，藏在高处与气流旁）。 */
  _updateFeathers() {
    const list = this.level.feathers;
    if (!list || !list.length) return;
    const d = this.dino;
    const body = { x: d.x, y: d.y, w: d.width, h: d.height };
    let picked = false;
    for (const f of list) {
      if (f.taken) continue;
      if (rectsOverlap(body, { x: f.x - 16, y: f.y - 16, w: 32, h: 32 }, 4)) {
        f.taken = true;
        this.collectedIds.add(f.id);
        this.feathers = (this.feathers || 0) + 1;
        picked = true;
        this.audio.fruit();
        this.audio.checkpoint?.();
        this.camera.addShake(3.5, 0.2);
        this.spawnBurst(f.x, f.y, 22, WIND_COLORS, 190, {
          gravity: -40,
          lifeMin: 0.35,
          lifeMax: 0.8,
          sizeMin: 3,
          sizeMax: 6,
          glow: true,
          sparkle: true,
        });
        const total = this.level.featherTotal || 3;
        this.addFloatingText(f.x, f.y - 22, `风之羽 ${this.feathers}/${total}`, '#dff6ff', 17);
        this.ui?.toast(`获得风之羽！(${this.feathers}/${total})`, 'success', 1900);
      }
    }
    if (!picked) return;
    this.level.feathers = list.filter((f) => !f.taken);
    this._syncRun();
    this.persist();
    this._updateHud();
  }

  // ================================================================== 火山地脉喷口

  _updateVents(dt) {
    const vents = this.level.vents;
    if (!vents || !vents.length) return;
    const d = this.dino;
    const body = { x: d.x + 3, y: d.y + 3, w: d.width - 6, h: d.height - 4 };
    for (const vent of vents) {
      const h = ventActiveHeight(vent, this.worldTime);
      if (h <= 0) continue;
      // 喷发时向上飞溅的火星
      if (Math.random() < 0.4) {
        this._addParticle({
          x: vent.x + vent.w / 2 + (Math.random() - 0.5) * 20,
          y: GROUND_TOP - h * (0.3 + Math.random() * 0.7),
          vx: (Math.random() - 0.5) * 60,
          vy: -120 - Math.random() * 140,
          gravity: -40,
          life: 0.22 + Math.random() * 0.2,
          maxLife: 0.42,
          size: 3 + Math.random() * 3,
          color: Math.random() < 0.5 ? '#ffd166' : '#ff8a3a',
          shape: 'square',
          glow: true,
          fade: 0.2,
        });
      }
      if (this.state !== 'playing') continue;
      const rect = { x: vent.x + 2, y: GROUND_TOP - h, w: vent.w - 4, h };
      if (aabb(body, rect)) {
        this.damagePlayer(1, vent.x + vent.w / 2, 'vent');
        if (this.state !== 'playing') return;
      }
    }
  }

  // ================================================================== 终章「生命源境」：枯寂 · THE WITHERING / 残响之灵 / 侵蚀领域 / 伙伴同行

  /** 记录终章事件（供调试快照与测试观察 Boss 招式与伙伴助力）。 */
  _eonEvent(name) {
    if (!Array.isArray(this._eonEvents)) this._eonEvents = [];
    this._eonEvents.push(name);
    if (this._eonEvents.length > 80) this._eonEvents.shift();
  }

  /** 残响之灵蓄力：即将射出追踪残响弹。 */
  onEchoCharge(enemy) {
    this.audio.echoShot?.();
    this.addFloatingText(enemy.centerX, enemy.y - 8, '残响弹！', '#d9c8ff', 14);
  }

  /**
   * 6.2：枯寂终局三阶段转换——阶段间恢复（回复 1 点生命、清掉残留弹幕与侵蚀预警、1.2 秒缓冲无敌）
   * 加上清晰的阶段反馈（飘字 / 震屏 / 音效 / toast），让玩家知道「它变强了」，也有喘息与调整站位的机会。
   */
  onEonBossStage(boss, stage) {
    this._eonEvent(`stage:${stage}`);
    const names = { 2: '双影共鸣！', 3: '源核真形 · 归寂降临！' };
    this.camera.addShake(stage === 3 ? 16 : 12, 0.5);
    this.audio.barrierBreak?.();
    this.addFloatingText(boss.centerX, boss.y - 34, names[stage] || '枯寂变强了！', stage === 3 ? '#ffd166' : '#d8c2ff', stage === 3 ? 26 : 22);
    this.enemyProjectiles = [];
    if (Array.isArray(this.level.erosions)) this.level.erosions = this.level.erosions.filter((f) => f.state !== 'warn');
    if (this.hp < this.maxHp) this.hp += 1;
    if (this.dino) this.dino.invulnTimer = Math.max(this.dino.invulnTimer, 1.2);
    this.spawnBurst(boss.centerX, boss.y + boss.h / 2, 26, VOID_COLORS, 240, {
      gravity: -30,
      lifeMin: 0.3,
      lifeMax: 0.8,
      sizeMin: 3,
      sizeMax: 7,
      glow: true,
    });
    this.ui?.toast(
      stage === 2 ? '枯寂分出两道回响——双影共鸣！躲开交叉火力，先稳住脚步。' : '源核真形显现！枯寂陷入最后的疯狂，盯紧坠击与侵蚀领域的前摇。',
      stage === 3 ? 'warn' : 'info',
      3200
    );
    this._updateHud();
  }

  onEonBossTelegraph(boss, attack) {
    const labels = {
      slam: '归寂坠击！',
      burst: '归寂回响！',
      strike: '归寂横扫！',
      field: '侵蚀领域！',
    };
    if ((boss.bossStage || 1) >= 3 && labels[attack]) labels[attack] = `真形·${labels[attack]}`;
    this._eonEvent(`telegraph:${attack}`);
    this.addFloatingText(boss.centerX, boss.y - 22, labels[attack] || '！', attack === 'field' || attack === 'burst' ? '#d8c2ff' : '#ffb08a', 20);
    if (attack === 'burst') this.audio.staticCharge?.();
    else if (attack === 'field') this.audio.windRoar?.();
    else if (attack === 'slam') this.audio.bossJump?.();
    else this.audio.eonStrike?.();
  }

  onEonBossDive(boss) {
    this._eonEvent('dive');
    this.camera.addShake(5, 0.18);
    this.spawnBurst(boss.centerX, boss.y + boss.h, 10, VOID_COLORS, 150, {
      gravity: -20,
      lifeMin: 0.2,
      lifeMax: 0.42,
      sizeMin: 3,
      sizeMax: 5,
      glow: true,
    });
  }

  onEonBossSlam(boss) {
    // 落地冲击波、屏震与范围伤害由 onBossLand 统一处理；这里补充音效与额外反馈
    this._eonEvent('slam');
    this.audio.eonSlam?.();
    this.spawnBurst(boss.centerX, GROUND_TOP - 10, 12, ['#ffe6a8', '#c9a0ff', '#ffffff'], 260, {
      gravity: 240,
      lifeMin: 0.22,
      lifeMax: 0.5,
      sizeMin: 2,
      sizeMax: 5,
      glow: true,
      floor: GROUND_TOP,
    });
  }

  onEonBossWallCrash(boss) {
    this._eonEvent('crash');
    this.audio.crash?.();
    this.spawnBurst(boss.centerX + boss.facing * 36, GROUND_TOP - 34, 16, VOID_COLORS, 200, {
      gravity: 300,
      lifeMin: 0.25,
      lifeMax: 0.6,
      sizeMin: 3,
      sizeMax: 7,
      glow: true,
      floor: GROUND_TOP,
    });
    this.addFloatingText(boss.centerX, boss.y - 14, '撞晕了！', '#ffe27a', 17);
  }

  onEonBossStrike(boss) {
    this._eonEvent('strike');
    this.audio.eonStrike?.();
    this.camera.addShake(6, 0.2);
    this.spawnDust(boss.centerX - boss.facing * 40, GROUND_TOP, 10, -boss.facing);
    this.spawnBurst(boss.centerX, GROUND_TOP - 20, 10, VOID_COLORS, 160, {
      gravity: 120,
      lifeMin: 0.2,
      lifeMax: 0.44,
      sizeMin: 3,
      sizeMax: 6,
      glow: true,
      floor: GROUND_TOP,
    });
  }

  /** 归寂回响：向豆豆方向扇形射出残响弹，二阶段弹数更多、扇面更宽。 */
  onEonBossBurst(boss) {
    this._eonEvent('burst');
    this.audio.eonBurst?.();
    this.camera.addShake(5, 0.16);
    const p2 = Boolean(boss.phase2);
    const stage = boss.bossStage || (p2 ? 2 : 1);
    const count = stage >= 3 ? 11 : p2 ? 9 : 7;
    const spread = stage >= 3 ? 0.3 : p2 ? 0.26 : 0.24;
    for (let i = 0; i < count; i += 1) {
      const offset = (i - (count - 1) / 2) * spread;
      this.spawnEnemyShard(boss, offset);
    }
    this.spawnBurst(boss.centerX + boss.facing * 40, boss.y + 54, 14, VOID_COLORS, 150, {
      gravity: -20,
      lifeMin: 0.2,
      lifeMax: 0.46,
      sizeMin: 3,
      sizeMax: 6,
      glow: true,
    });
  }

  /** 侵蚀领域：在豆豆脚下与场地两侧降下预警圈，短暂延迟后喷发侵蚀柱。 */
  onEonBossField(boss) {
    this._eonEvent('field');
    this.audio.eonField?.();
    this.camera.addShake(4, 0.2);
    const d = this.dino;
    const xs = [];
    if (d) xs.push(d.centerX);
    xs.push(boss.centerX - 190, boss.centerX + 190);
    if (boss.phase2 && d) xs.push(d.centerX - 110, d.centerX + 110);
    if ((boss.bossStage || 1) >= 3 && d) xs.push(d.centerX - 190, d.centerX + 190);
    const used = [];
    for (const rawX of xs) {
      const x = clamp(rawX, boss.minX - 120, Math.min(this.worldWidth - 120, boss.maxX + 200));
      if (used.some((u) => Math.abs(u - x) < 60)) continue;
      used.push(x);
      this.spawnErosion(x);
    }
    this.addFloatingText(boss.centerX, boss.y - 8, '侵蚀领域！', '#d8c2ff', 17);
  }

  spawnErosion(x) {
    if (!this.level.erosions) this.level.erosions = [];
    this.level.erosions.push({
      x: clamp(x, 80, this.worldWidth - 80),
      w: 68,
      state: 'warn',
      timer: 0.72,
      warnTime: 0.72,
      activeTime: 0.9,
      hit: false,
      done: false,
    });
    if (this.level.erosions.length > 12) this.level.erosions.shift();
  }

  /** 侵蚀领域：预警圈（warn）→ 侵蚀柱喷发（active，柱内受伤一次）→ 消散（done）。 */
  _updateEonFields(dt) {
    const list = this.level.erosions;
    if (!list || !list.length) return;
    const d = this.dino;
    for (const f of list) {
      if (f.done) continue;
      f.timer -= dt;
      if (f.state === 'warn') {
        if (Math.random() < 0.3) {
          this._addParticle({
            x: f.x + (Math.random() - 0.5) * f.w,
            y: GROUND_TOP - Math.random() * 6,
            vx: (Math.random() - 0.5) * 30,
            vy: -40 - Math.random() * 70,
            gravity: -30,
            life: 0.3 + Math.random() * 0.25,
            maxLife: 0.55,
            size: 2 + Math.random() * 2.5,
            color: Math.random() < 0.5 ? '#c9a0ff' : '#ffe6a8',
            shape: 'square',
            glow: true,
            fade: 0.3,
          });
        }
        if (f.timer <= 0) {
          f.state = 'active';
          f.timer = f.activeTime;
          f.hit = false;
          this.audio.eonField?.();
          this.camera.addShake(5, 0.16);
          this.spawnBurst(f.x, GROUND_TOP - 8, 16, EROSION_COLORS, 230, {
            gravity: -60,
            lifeMin: 0.3,
            lifeMax: 0.7,
            sizeMin: 3,
            sizeMax: 7,
            glow: true,
            floor: GROUND_TOP,
          });
        }
        continue;
      }
      // active：柱体持续期间补充上冲的侵蚀粒子
      if (Math.random() < 0.7) {
        this._addParticle({
          x: f.x + (Math.random() - 0.5) * f.w * 0.8,
          y: GROUND_TOP - Math.random() * 40,
          vx: (Math.random() - 0.5) * 24,
          vy: -220 - Math.random() * 160,
          gravity: -40,
          life: 0.35 + Math.random() * 0.3,
          maxLife: 0.65,
          size: 3 + Math.random() * 4,
          color: EROSION_COLORS[Math.floor(Math.random() * EROSION_COLORS.length)],
          shape: 'square',
          glow: true,
          fade: 0.35,
        });
      }
      if (!f.hit && d && this.state === 'playing') {
        const zone = { x: f.x - f.w / 2 + 8, y: GROUND_TOP - 68, w: f.w - 16, h: 68 };
        const body = { x: d.x + 3, y: d.y + 3, w: d.width - 6, h: d.height - 4 };
        if (aabb(body, zone)) {
          f.hit = true;
          this.damagePlayer(1, f.x, 'erosion');
          this.addFloatingText(d.centerX, d.y - 10, '侵蚀！', '#d8c2ff', 15);
          if (this.state !== 'playing') return;
        }
      }
      if (f.timer <= 0) {
        f.done = true;
        f.state = 'done';
      }
    }
    this.level.erosions = list.filter((f) => !f.done);
  }

  /** 伙伴助力 / 9.1 营地祝福：伙伴本身不出战，但因营地祝福在本关生效时，按各自冷却提供治疗 / 庇护 / 余烬援护（云云为 maxJumps）。 */
  _updateCompanions(dt) {
    if (COMBAT_ONLY) {
      this.activeCompanions = [];
      this.guestCompanions = [];
      return;
    }
    if (PARTNER_CAMP_ONLY) {
      // 伙伴不入队、不出战；营地祝福走 _aidList() 单独结算
      this.activeCompanions = [];
      this.guestCompanions = [];
    }
    const aidList = this._aidList();
    if (!aidList.length) return;
    const d = this.dino;
    if (!d) return;
    if (!this.companionTimers) this.companionTimers = {};
    for (const id of aidList) {
      const def = getCompanionDef(id);
      if (!def || !def.aid) continue;
      const aid = def.aid;
      if (aid.key === 'jump') continue; // 云云：常驻三段跳（由 maxJumps 控制）
      if (this.companionTimers[id] === undefined) this.companionTimers[id] = aid.cooldown;
      this.companionTimers[id] = Math.max(0, this.companionTimers[id] - dt);
      if (this.companionTimers[id] > 0) continue;
      const slot = COMPANION_SLOTS[id] || { dx: 0, dy: 0 };
      if (aid.key === 'heal') {
        if (this.hp >= this.maxHp) {
          // 满血时保留少量冷却余量，受伤后很快就能得到治疗
          this.companionTimers[id] = 0.8;
          continue;
        }
        this.hp = Math.min(this.maxHp, this.hp + 1);
        this.companionTimers[id] = aid.cooldown;
        this._eonEvent(`aid:${id}`);
        this.audio.companionHeal?.();
        this.addFloatingText(d.centerX, d.y - 16, '苔苔的治疗 +1', '#b6f5a8', 16);
        this.spawnBurst(d.centerX, d.y + 14, 14, HEAL_COLORS, 130, {
          gravity: -70,
          lifeMin: 0.35,
          lifeMax: 0.8,
          sizeMin: 3,
          sizeMax: 6,
          glow: true,
          sparkle: true,
        });
        this._updateHud();
      } else if (aid.key === 'shield') {
        if (d.shieldTimer > 0 || d.invulnTimer > 0) {
          this.companionTimers[id] = 0.6;
          continue;
        }
        d.shieldTimer = Math.max(d.shieldTimer, 1.2);
        this.companionTimers[id] = aid.cooldown;
        this._eonEvent(`aid:${id}`);
        this.audio.companionShield?.();
        this.addFloatingText(d.centerX, d.y - 16, '霜晶庇护！', '#d5f4ff', 16);
        this.spawnBurst(d.centerX, d.y + 16, 14, SHIELD_AID_COLORS, 130, {
          gravity: -50,
          lifeMin: 0.3,
          lifeMax: 0.7,
          sizeMin: 3,
          sizeMax: 6,
          glow: true,
        });
        this._updateHud();
      } else if (aid.key === 'bolt') {
        const target = this._nearestCompanionTarget(d);
        if (!target) {
          // 没有可攻击的目标时留一点余量，进入战斗后很快开火
          this.companionTimers[id] = 1.2;
          continue;
        }
        this.companionTimers[id] = aid.cooldown;
        this._eonEvent(`aid:${id}`);
        const ox = d.centerX + slot.dx;
        const oy = d.y + 20 + (slot.dy || 0);
        const dx = target.centerX - ox;
        const dy = target.centerY - oy;
        const len = Math.hypot(dx, dy) || 1;
        const speed = 430;
        this.companionBolts.push({
          x: ox,
          y: oy,
          vx: (dx / len) * speed,
          vy: (dy / len) * speed,
          speed,
          life: 1.8,
          dead: false,
          targetId: target.id,
        });
        this.audio.companionBolt?.();
        this.addFloatingText(ox, oy - 16, '余烬援护！', '#ffd08a', 15);
        this.spawnBurst(ox, oy, 8, EMBER_AID_COLORS, 110, {
          gravity: -30,
          lifeMin: 0.2,
          lifeMax: 0.4,
          sizeMin: 2,
          sizeMax: 5,
          glow: true,
        });
      }
    }
  }

  /** 伙伴余烬援护的目标：最近的已苏醒敌人，守护者 / Boss 的优先级更高。 */
  _nearestCompanionTarget(d) {
    if (!this.level || !this.level.enemies) return null;
    let best = null;
    let bestWeight = Infinity;
    for (const e of this.level.enemies) {
      if (!e.alive || e.dormant) continue;
      if (e.type === 'boss' && e.state === 'sleep') continue;
      const dist = Math.hypot(e.centerX - d.centerX, e.centerY - (d.y + 20));
      if (!e.isBoss && dist > 460) continue;
      const weight = e.isBoss ? dist * 0.5 : dist;
      if (weight < bestWeight) {
        bestWeight = weight;
        best = e;
      }
    }
    return best;
  }

  /** 伙伴余烬弹：轻微追踪目标、命中敌人造成 1 点伤害、越界或超时消散（9.1：营地祝福「余烬援护」也走这里）。 */
  _updateCompanionBolts(dt) {
    if (COMBAT_ONLY) return;
    const bolts = this.companionBolts;
    if (!bolts || !bolts.length) return;
    for (const b of bolts) {
      if (b.dead) continue;
      b.life -= dt;
      if (b.life <= 0) {
        b.dead = true;
        continue;
      }
      // 追踪：每帧把速度方向朝目标旋转，速度大小保持不变（保证余烬援护不会轻易落空）
      if (b.targetId) {
        const target = this.level.enemies.find((e) => e.id === b.targetId && e.alive && !(e.type === 'boss' && e.state === 'sleep'));
        if (target) {
          const speed = b.speed || Math.hypot(b.vx, b.vy) || 430;
          const cur = Math.atan2(b.vy, b.vx);
          const want = Math.atan2(target.centerY - b.y, target.centerX - b.x);
          let diff = want - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const maxTurn = 7.5 * dt;
          const next = cur + clamp(diff, -maxTurn, maxTurn);
          b.vx = Math.cos(next) * speed;
          b.vy = Math.sin(next) * speed;
        }
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const rect = { x: b.x - 7, y: b.y - 7, w: 14, h: 14 };
      for (const e of this.level.enemies) {
        if (!e.alive || e.dormant) continue;
        if (e.type === 'boss' && e.state === 'sleep') continue;
        if (aabb(rect, e.getHitRect())) {
          b.dead = true;
          const dir = b.vx >= 0 ? 1 : -1;
          this.spawnBurst(b.x, b.y, 10, EMBER_AID_COLORS, 150, {
            gravity: 120,
            lifeMin: 0.2,
            lifeMax: 0.45,
            sizeMin: 2,
            sizeMax: 5,
            glow: true,
          });
          this._hitEnemy(e, 1, dir, 'companion');
          break;
        }
      }
      if (b.dead) continue;
      if (b.x < this.camera.x - 120 || b.x > this.camera.x + 1080 || b.y < -60 || b.y > 620) {
        b.dead = true;
      }
    }
    this.companionBolts = bolts.filter((b) => !b.dead);
  }

  // ================================================================== 主角事件回调

  onShieldStart(dino) {
    this.audio.checkpoint?.();
    this.camera.addShake(3, 0.12);
    this.addFloatingText(dino.centerX, dino.y - 12, '能量护盾', '#9beaff', 15);
    this.spawnBurst(dino.centerX, dino.y + 18, 16, ['#9beaff', '#d9fbff', '#ffffff'], 140, {
      gravity: -30,
      lifeMin: 0.25,
      lifeMax: 0.5,
      sizeMin: 3,
      sizeMax: 5,
      glow: true,
    });
  }

  onGlide(dino) {
    this._addParticle({
      x: dino.centerX - dino.facing * 14 + (Math.random() - 0.5) * 18,
      y: dino.y + 12 + Math.random() * 12,
      vx: -dino.facing * (20 + Math.random() * 30),
      vy: 10 + Math.random() * 26,
      gravity: 20,
      life: 0.3 + Math.random() * 0.18,
      maxLife: 0.48,
      size: 3 + Math.random() * 2,
      color: Math.random() < 0.5 ? '#d9fbff' : '#ffffff',
      shape: 'square',
      glow: true,
      fade: 0.2,
    });
  }

  onPlayerJump(dino, isDouble) {
    const footX = dino.centerX;
    const footY = dino.bottom;
    if (isDouble) {
      this.audio.doubleJump();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        this._addParticle({
          x: footX + Math.cos(a) * 12,
          y: footY - 4 + Math.sin(a) * 5,
          vx: Math.cos(a) * 70,
          vy: Math.sin(a) * 30 + 20,
          gravity: 30,
          life: 0.34,
          maxLife: 0.34,
          size: 4,
          color: i % 2 ? '#d6fbff' : '#ffffff',
          shape: 'square',
          glow: true,
          fade: 0.2,
        });
      }
    } else {
      this.audio.jump();
      this.spawnDust(footX, footY, 4, 0);
    }
  }

  onPlayerLand(dino, impact) {
    this.audio.land();
    // 落地冲击越大，尘土越多；冰面上换成飞溅的冰屑
    const count = Math.min(12, 5 + Math.floor(impact / 130));
    this.spawnDust(dino.centerX, dino.bottom, count, 0);
    if (dino.onIce || this.level?.isIceAt?.(dino)) this._spawnIceChips(dino.centerX, dino.bottom, Math.min(8, 4 + Math.floor(impact / 180)));
    this.camera.addShake(Math.min(3.4, impact * 0.0055), 0.1);
  }

  /** 奔跑 / 滑行时的脚步反馈：森林踢起小尘土，冰面擦出冰屑。 */
  onPlayerStep(dino, onIce) {
    if (onIce) {
      if (Math.abs(dino.vx) > 120) this._spawnIceChips(dino.centerX - dino.facing * 8, dino.bottom, 1);
    } else if (Math.abs(dino.vx) > 160) {
      this.spawnDust(dino.centerX - dino.facing * 9, dino.bottom, 1, -dino.facing);
    }
  }

  _spawnIceChips(x, y, count) {
    for (let i = 0; i < count; i += 1) {
      this._addParticle({
        x: x + (Math.random() - 0.5) * 16,
        y: y - 2 - Math.random() * 3,
        vx: (Math.random() - 0.5) * 120,
        vy: -30 - Math.random() * 80,
        gravity: 260,
        life: 0.22 + Math.random() * 0.22,
        maxLife: 0.44,
        size: 2 + Math.random() * 2,
        color: i % 2 ? '#e6fbff' : '#9fe6f7',
        shape: 'square',
        glow: i % 2 === 0,
        fade: 0.2,
      });
    }
  }

  onDashStart(dino) {
    this.audio.dash();
    this.camera.addShake(3.4, 0.12);
    const dir = dino.facing;
    // 起步冲撞：脚下一圈向前扩散的冲击环 + 前冲尘浪
    this.shockwaves.push({
      x: dino.centerX - dir * 4,
      y: dino.bottom,
      age: 0,
      life: 0.26,
      maxRadius: 30,
      color: '#ffe9a8',
    });
    this.spawnDust(dino.centerX - dir * 10, dino.bottom, 6, -dir);
    for (let i = 0; i < 6; i += 1) {
      this._addParticle({
        x: dino.centerX + dir * (6 + i * 4),
        y: dino.y + 8 + Math.random() * 26,
        vx: -dir * (120 + Math.random() * 160),
        vy: (Math.random() - 0.5) * 60,
        gravity: 0,
        life: 0.16 + Math.random() * 0.1,
        maxLife: 0.26,
        size: 3 + Math.random() * 3,
        color: i % 2 ? '#fff3c4' : '#ffe27a',
        shape: 'square',
        glow: true,
        fade: 0.14,
      });
    }
    this.dashHitIds.clear();
    this.onDashGhost(dino);
  }

  onDashGhost(dino) {
    this.ghosts.push({
      footX: dino.centerX,
      footY: dino.bottom,
      facing: dino.facing,
      state: 'dash',
      runPhase: dino.runPhase,
      life: 0.22,
      maxLife: 0.22,
      alphaBase: 0.42,
      alpha: 0.42,
      evo: this.mods?.evo || 1,
    });
    if (this.ghosts.length > 24) this.ghosts.shift();
  }

  onMeleeStart(dino) {
    this.meleeHitIds.clear();
    this.audio.attack();
    const dir = dino.facing;
    // 甩尾弧光：Renderer 绘制的新月形扩散弧
    this.meleeSlashes.push({
      x: dino.centerX + dir * 6,
      y: dino.y + 22,
      dir,
      age: 0,
      life: 0.24,
      maxRadius: 50,
    });
    if (this.meleeSlashes.length > 8) this.meleeSlashes.shift();
    // 尾击起手的气流
    for (let i = 0; i < 7; i += 1) {
      this._addParticle({
        x: dino.centerX + dir * (16 + i * 7),
        y: dino.y + 8 + i * 5,
        vx: dir * (100 + i * 26),
        vy: -12 - i * 8,
        gravity: 0,
        life: 0.22,
        maxLife: 0.22,
        size: 4.5 - i * 0.4,
        color: i % 2 ? '#f2ffd9' : '#bff2a8',
        shape: 'square',
        glow: i % 3 === 0,
        fade: 0.12,
      });
    }
  }

  onFireBreath(dino) {
    const dir = dino.facing;
    const x = dino.centerX + dir * 30;
    const y = dino.y + dino.height - 34;
    const evo = this.mods?.evo ?? 1;
    // 进化升级吐息：Lv.1 普通火球 → Lv.2 碧焰弹 → Lv.3 霜焰弹
    const style = evo >= 3 ? 'frost' : evo === 2 ? 'teal' : 'fire';
    const colors = style === 'frost' ? FROST_COLORS : style === 'teal' ? TEAL_COLORS : FIRE_COLORS;
    this.projectileSerial += 1;
    const shot = new Projectile(x, y, dir, this.projectileSerial * 1.91, style);
    shot.damage = this.mods?.fireDamage ?? PLAYER.fireDamage;
    this.projectiles.push(shot);
    this.audio.fire();
    this.camera.addShake(2.2 + (evo - 1) * 0.5, 0.09);
    // 嘴边的火星：进化越高越密、越大
    const count = evo >= 3 ? 11 : evo === 2 ? 8 : 5;
    for (let i = 0; i < count; i += 1) {
      this._addParticle({
        x: x - dir * 8,
        y: y + (Math.random() - 0.5) * 12,
        vx: dir * (90 + Math.random() * (110 + evo * 30)),
        vy: (Math.random() - 0.5) * (60 + evo * 16),
        gravity: -30,
        life: 0.22 + Math.random() * 0.14,
        maxLife: 0.36,
        size: 3 + Math.random() * (2.5 + evo * 0.6),
        color: colors[i % colors.length],
        shape: 'square',
        glow: true,
        fade: 0.2,
      });
    }
    // 升级后的吐息附带枪口火光爆散
    if (evo >= 2) {
      this.spawnBurst(x, y, evo >= 3 ? 8 : 5, colors, 125, {
        gravity: -30,
        lifeMin: 0.18,
        lifeMax: 0.34,
        sizeMin: 3,
        sizeMax: 5,
        glow: true,
        angle: dir > 0 ? 0 : Math.PI,
        spread: 1.0,
      });
    }
  }

  spawnFireTrail(x, y, dir, style = 'fire') {
    if (style === true) style = 'frost';
    const palette = style === 'frost' ? FROST_COLORS : style === 'teal' ? TEAL_COLORS : FIRE_COLORS;
    const upgraded = style === 'frost' || style === 'teal';
    this._addParticle({
      x: x - dir * (8 + Math.random() * 9),
      y: y + (Math.random() - 0.5) * (10 + (upgraded ? 3 : 0)),
      vx: -dir * (24 + Math.random() * 70),
      vy: (Math.random() - 0.5) * 46,
      gravity: -70,
      life: 0.24 + Math.random() * (upgraded ? 0.3 : 0.22),
      maxLife: 0.52,
      size: 3 + Math.random() * (upgraded ? 5 : 4),
      color: palette[Math.floor(Math.random() * palette.length)],
      shape: 'square',
      glow: true,
      fade: 0.22,
    });
  }

  // ================================================================== 伤害与死亡

  damagePlayer(amount, sourceX, source = 'enemy') {
    if (this.state !== 'playing') return false;
    // 6.0：剧情对话阶段豆豆不会受伤（敌人与机关都在停手）
    if (this.isDialoguePhase()) return false;
    const d = this.dino;
    if (!d || d.isInvulnerable()) return false;
    this.combatTimer = 2.5;

    // 能量护盾（进化 Lv.3）：优先吸收一次伤害，不扣血、不进入受伤硬直
    if (d.shieldTimer > 0) {
      d.shieldTimer = 0;
      d.invulnTimer = Math.max(d.invulnTimer, 0.75);
      d.shieldFlash = 0.3;
      this.addFloatingText(d.centerX, d.y - 10, '护盾抵挡！', '#9beaff', 16);
      this.spawnBurst(d.centerX, d.y + 18, 18, ['#9beaff', '#d9fbff', '#ffffff'], 175, {
        gravity: 60,
        lifeMin: 0.25,
        lifeMax: 0.55,
        sizeMin: 3,
        sizeMax: 6,
        glow: true,
      });
      this.audio.iceShard?.();
      this.camera.addShake(5, 0.16);
      this._updateHud();
      return false;
    }

    this.damageTaken += amount;
    this.hp = Math.max(0, this.hp - amount);
    // 6.0：受伤会中断连击
    if (this.combo) { this.combo.count = 0; this.combo.timer = 0; }
    this.addFloatingText(d.centerX, d.y - 8, `-${amount}`, '#ff8f8f', 18);
    this.spawnBurst(d.centerX, d.y + 16, 8, ['#ff8f8f', '#ffd0c2', '#ffffff'], 150, {
      gravity: 260,
      lifeMin: 0.25,
      lifeMax: 0.5,
      sizeMin: 3,
      sizeMax: 6,
    });
    this.audio.hurt();
    this.camera.addShake(10, 0.28);
    this.ui?.flashDamage();

    if (this.hp <= 0) {
      if (source === 'pit') {
        d.hurtTimer = 0.9;
      } else {
        d.knockback(sourceX);
        d.hurtTimer = Math.max(d.hurtTimer, 0.95);
      }
      this._handleDeath(source);
      return true;
    }

    d.knockback(sourceX);
    this.autosaveTimer = Math.min(this.autosaveTimer, 0.4);
    this._updateHud();
    return true;
  }

  respawnFromPit() {
    if (this.state !== 'playing') return;
    const d = this.dino;
    const cp = this.level.checkpoints[this.checkpointIndex];
    const spawn = { x: cp.x - d.width / 2, y: GROUND_TOP - d.height };
    // 8.0：剧情对话阶段豆豆不会受伤（与 damagePlayer 同口径）——落坑照常送回检查点，但不扣生命、不打断对话
    const canHurt = !this.isDialoguePhase();
    if (canHurt) {
      this.hp = Math.max(0, this.hp - 1);
      this.damageTaken += 1;
      this.audio.hurt();
      this.camera.addShake(11, 0.35);
      this.ui?.flashDamage();
      this.spawnBurst(d.centerX, 560, 12, ['#9fd6d0', '#ffffff', '#5cae8c'], 140, {
        gravity: -40,
        lifeMin: 0.3,
        lifeMax: 0.6,
        sizeMin: 3,
        sizeMax: 6,
      });

      if (this.hp <= 0) {
        d.x = spawn.x;
        d.y = spawn.y;
        d.vx = 0;
        d.vy = 0;
        d.onGround = true;
        d.hurtTimer = 0.9;
        this.camera.snapTo(d);
        this._handleDeath('pit');
        return;
      }
    }

    d.teleportSafe(spawn, PLAYER.respawnInvuln);
    d.onGround = true;
    d.coyoteTimer = PLAYER.coyoteTime;
    this.camera.snapTo(d);
    if (canHurt) {
      this.camera.addShake(5, 0.2);
      this.ui?.toast('掉进深坑了！生命 -1，已回到最近的检查点', 'warn', 2200);
      this.addFloatingText(d.centerX, d.y - 8, '-1', '#ff8f8f', 18);
    } else {
      this.ui?.toast('已回到最近的检查点', 'info', 1800);
    }
    this._syncRun();
    this.persist();
    this._updateHud();
  }

  _handleDeath(source = 'enemy') {
    if (this.state !== 'playing') return;
    this.state = 'dying';
    this.dyingTimer = 0.95;
    this.audio.stopMusic();
    this.resetDialogue();
    const d = this.dino;
    d.victoryPose = false;
    d.dashTimer = 0;
    d.attackTimer = 0;
    if (d.hurtTimer <= 0) d.hurtTimer = 0.95;

    // 失败也保留本次拾取的金币（不强迫刷关，也不让努力白费）
    const walletBefore = Math.max(0, Number(this.save.wallet) || 0);
    this.save.wallet = Math.min(999999, walletBefore + Math.max(0, this.coins || 0));

    this.lastResult = {
      won: false,
      levelId: this.levelId,
      levelName: this.levelDef.name,
      coins: this.coins,
      fruits: this.fruits,
      fruitTotal: FRUIT_TOTAL,
      time: this.runTime,
      score: 0,
      source,
      walletGained: Math.max(0, this.coins || 0),
      zoneName: this.level.regions[this.zoneIndex]?.name || '',
      stars: 0,
      nextLevelId: null,
      nextUnlocked: false,
    };

    // 失败后本次冒险结束：清除“进行中”存档，但保留累计金币、最佳纪录与设置
    this.run = null;
    this.save.run = null;
    this.autosaveTimer = 99;
    this.ui?.setTouchVisible(false);
    this._updateHud();
    this.saveSystem.save(this.save);
  }

  _triggerVictory() {
    if (this.state !== 'playing') return;
    this.state = 'victory';
    this.victoryTimer = 1.75;
    this.resetDialogue();
    this.confettiTimer = 0.1;
    this.audio.stopMusic();
    this.audio.victory();

    const d = this.dino;
    d.victoryPose = true;
    d.vx = 0;
    d.attackTimer = 0;
    d.dashTimer = 0;
    d.hurtTimer = 0;
    d.invulnTimer = 0;
    d.facing = 1;

    this.camera.addShake(4, 0.3);
    this._spawnConfetti(46, true);

    const time = this.runTime;
    const coins = this.coins;
    const fruits = this.fruits;
    const timeBonus = Math.max(0, Math.floor((this.levelDef.parTime || 240) - time)) * 3;
    const score = coins * 10 + fruits * 120 + 150 + timeBonus;
    const levelId = this.levelId;
    const regions = this.level.regions;
    const record = { score, time, coins, fruits, fruitTotal: FRUIT_TOTAL, completedAt: Date.now() };

    // 2.1：星级、金币奖励、徽章与解锁（基于通关前的存档状态计算）
    const rewards = computeVictoryRewards(this.save, {
      levelId,
      coins,
      fruits,
      fruitTotal: FRUIT_TOTAL,
      time,
      damageTaken: this.damageTaken,
      bossDefeated: this.bossDefeated,
    });

    // 森林关沿用 save.best（兼容既有存档与测试口径）；其他关卡写入 save.levels[id]
    const prevBest = levelId === 'forest' ? this.save.best : this.save.levels?.[levelId]?.best || null;
    const isNewBest = !prevBest || score > prevBest.score || (score === prevBest.score && time < prevBest.time);
    this.save.levels = this.save.levels || {};
    const prevLevelRec = this.save.levels[levelId] || {};
    this.save.levels[levelId] = {
      ...prevLevelRec,
      cleared: true,
      stars: Math.max(Number(prevLevelRec.stars) || 0, rewards.stars),
      best: isNewBest ? record : prevLevelRec.best || prevBest || record,
    };
    if (levelId === 'forest' && isNewBest) this.save.best = record;

    // 6.0 试炼难度：已通关的关卡再次通关时，按试炼等级追加奖励；并累计通关次数（下一次试炼等级 +1）
    const trialTier = this.trialTier || 0;
    const trialBonus = trialTier > 0 ? Math.round(rewards.totalReward * (tierRewardMul(trialTier) - 1)) : 0;
    const totalReward = rewards.totalReward + trialBonus;
    const clears = (Number(prevLevelRec.clears) || 0) + 1;
    this.save.levels[levelId] = { ...this.save.levels[levelId], clears };
    // 金币经济：本次拾取金币 + 通关奖励 + 星级奖励 + 首通奖励（+ 试炼奖励）
    const walletBefore = Math.max(0, Number(this.save.wallet) || 0);
    this.save.wallet = Math.min(999999, walletBefore + totalReward);
    // 徽章收藏
    this.save.collection = this.save.collection || { badges: [], enemies: [] };
    const badges = new Set(this.save.collection.badges || []);
    for (const id of rewards.badges) badges.add(id);
    this.save.collection.badges = Array.from(badges);
    // 击败 Boss 记入图鉴（兜底：防止测试/特殊路径跳过 _onEnemyDefeated）
    if (this.bossDefeated) {
      const bossId = levelId === 'ice' ? 'boss_frost' : levelId === 'volcano' ? 'boss_lava' : levelId === 'sky' ? 'boss_sky' : levelId === 'genesis' ? 'boss_eon' : 'boss_moss';
      const seen = new Set(this.save.collection.enemies || []);
      seen.add(bossId);
      this.save.collection.enemies = Array.from(seen);
    }

    // 8.0：旅者经验——通关基础 + 星级 + 首通（路上的击杀 / 路段 / 纪念品经验已在获得时入账）
    const prevProfile = profileInfo(this.save.xp);
    const clearXp = XP.clearBase + XP.clearPerStar * rewards.stars + (rewards.firstClear ? XP.firstClear : 0);
    const xpRes = addXp(this.save, clearXp);
    // 4.0 / 5.0：首次通关某个世界后，该世界的伙伴加入队伍（8.0 改为伙伴只驻守营地，不参战、不自动入队）
    const newCompanion = COMBAT_ONLY || PARTNER_CAMP_ONLY ? null : companionForWorld(levelId);
    let companionJoined = false;
    if (newCompanion) {
      if (!Array.isArray(this.save.companions)) this.save.companions = [];
      if (!this.save.companions.includes(newCompanion.id)) {
        this.save.companions.push(newCompanion.id);
        companionJoined = true;
        addCompanionToParty(this.save, newCompanion.id);
      }
    }
    this.save.party = COMBAT_ONLY || PARTNER_CAMP_ONLY ? [] : getParty(this.save);
    const party = COMBAT_ONLY || PARTNER_CAMP_ONLY ? [] : [...this.save.party];
    // 5.0：companions 表示本次出战伙伴（最多 2 位），companionOwned 才是全部已相遇伙伴
    const companions = [...party];
    const isFinale = levelId === 'genesis';
    if (isFinale) this.save.endingSeen = COMBAT_ONLY ? true : false;

    const bestScore = levelId === 'forest' ? this.save.best.score : this.save.levels[levelId].best.score;
    this.save.completed = true;
    this.save.stats.wins = (this.save.stats.wins || 0) + 1;

    this.lastResult = {
      won: true,
      levelId,
      levelName: this.levelDef.name,
      coins,
      fruits,
      fruitTotal: FRUIT_TOTAL,
      time,
      score,
      timeBonus,
      isNewBest,
      bestScore,
      chestOpened: this.level.chest.opened,
      zoneName: regions[regions.length - 1]?.name || '',
      crystalTotal: this.level.crystalTotal || 0,
      crystalsUsed: this.level.crystalTotal ? this.level.crystalTotal - (this.level.crystals?.length || 0) : 0,
      featherTotal: this.level.featherTotal || 0,
      feathers: this.feathers || 0,
      stars: rewards.stars,
      starDetail: rewards.detail,
      parTime: rewards.parTime,
      clearBonus: rewards.clearBonus,
      starBonus: rewards.starBonus,
      firstClearBonus: rewards.firstClearBonus,
      rewardTotal: totalReward,
      trialTier,
      trialBonus,
      clears,
      maxCombo: this.combo?.best || 0,
      wallet: this.save.wallet,
      badgesEarned: rewards.badges,
      nextLevelId: rewards.nextLevelId,
      nextUnlocked: rewards.nextUnlocked,
      damageTaken: this.damageTaken,
      bossDefeated: this.bossDefeated,
      // 4.0 终章与伙伴同行；5.0 起 companions 表示本次出战伙伴（最多 2 位），companionOwned 表示已相遇的全部伙伴
      isFinale,
      companions,
      party,
      companionOwned: COMBAT_ONLY ? [] : COMPANION_IDS.filter((id) => this.save.companions.includes(id)),
      // 8.0：旅者经验与成长
      xpGained: (this.xpGained || 0) + clearXp,
      clearXp,
      previousLevel: prevProfile.level,
      leveledUp: xpRes.level > prevProfile.level,
      profile: xpRes.info,
      souvenirs: Array.isArray(this.save.collection.souvenirs) ? this.save.collection.souvenirs.length : 0,
      bossTier: this.bossTier || 1,
      segmentsCleared: (this.clearedSegments && this.clearedSegments.size) || 0,
      companion: newCompanion
        ? {
            id: newCompanion.id,
            name: newCompanion.name,
            en: newCompanion.en,
            title: newCompanion.title,
            force: newCompanion.force,
            color: newCompanion.color,
            joined: companionJoined,
            inParty: party.includes(newCompanion.id),
            story: newCompanion.story,
            quote: newCompanion.quote,
          }
        : null,
    };

    this.run = null;
    this.save.run = null;
    this.autosaveTimer = 99;
    this.ui?.setTouchVisible(false);
    this.saveSystem.save(this.save);
  }

  // ================================================================== 障碍与收集

  _updateMovers(dt) {
    const level = this.level;
    const d = this.dino;
    const body = { x: d.x + 2, y: d.y + 2, w: d.width - 4, h: d.height - 4 };
    for (const mover of level.movers) {
      mover.x += mover.dir * mover.speed * dt;
      if (mover.x >= mover.maxX) {
        mover.x = mover.maxX;
        mover.dir = -1;
      } else if (mover.x <= mover.minX) {
        mover.x = mover.minX;
        mover.dir = 1;
      }
      const hazardRect = { x: mover.x + 4, y: mover.y + 4, w: mover.w - 8, h: mover.h - 8 };
      if (aabb(hazardRect, body) && this.state === 'playing') {
        const beforeHp = this.hp;
        this.damagePlayer(1, mover.x + mover.w / 2, 'mover');
        if (this.state !== 'playing') return;
        if (this.hp < beforeHp) {
          // 被巨石撞到后弹开，避免连续受伤
          d.vx = (d.centerX >= mover.x + mover.w / 2 ? 1 : -1) * 260;
          d.vy = -300;
          d.onGround = false;
        }
      }
    }
  }

  _checkHazards() {
    const d = this.dino;
    const dRect = { x: d.x + 3, y: d.y + 3, w: d.width - 6, h: d.height - 4 };
    for (const spike of this.level.hazards) {
      if (spike.kind === 'lava') {
        // 熔岩池：踩入受伤并被弹回最近的岸边
        const lavaRect = { x: spike.x, y: spike.y - 42, w: spike.w, h: spike.h + 42 };
        if (aabb(dRect, lavaRect)) {
          const hurt = this.damagePlayer(1, spike.x + spike.w / 2, 'lava');
          if (this.state !== 'playing') return;
          if (hurt) {
            const leftEdge = spike.x;
            const rightEdge = spike.x + spike.w;
            const goLeft = d.centerX - leftEdge <= rightEdge - d.centerX;
            const landX = goLeft ? leftEdge - 30 : rightEdge + 30;
            d.x = clamp(landX, 0, this.worldWidth - d.width);
            d.y = GROUND_TOP - d.height - 8;
            d.vx = 0;
            d.vy = -280;
            d.onGround = false;
            this.camera.addShake(8, 0.24);
            this.spawnBurst(d.centerX, GROUND_TOP - 4, 16, LAVA_COLORS, 200, {
              gravity: 320,
              lifeMin: 0.25,
              lifeMax: 0.6,
              sizeMin: 3,
              sizeMax: 6,
              glow: true,
              floor: GROUND_TOP,
            });
            this.addFloatingText(d.centerX, d.y - 12, '熔岩烫伤！', '#ffb347', 16);
          }
        }
        continue;
      }
      const spikeRect = { x: spike.x + 3, y: spike.y + 5, w: spike.w - 6, h: spike.h - 5 };
      if (aabb(dRect, spikeRect)) {
        this.damagePlayer(1, spike.x + spike.w / 2, 'spike');
        if (this.state !== 'playing') return;
      }
    }
  }

  _checkEnemyContacts() {
    const d = this.dino;
    const dRect = { x: d.x + 2, y: d.y + 3, w: d.width - 4, h: d.height - 4 };
    for (const enemy of this.level.enemies) {
      if (!enemy.alive || enemy.dormant) continue;
      // 沉睡中的 Boss 不参与接触伤害（冰霜巨兽在取得冰晶钥匙并踏入竞技场后才会苏醒）
      if (enemy.type === 'boss' && enemy.state === 'sleep') continue;
      if (aabb(dRect, enemy.getHitRect())) {
        this.damagePlayer(1, enemy.centerX, enemy.type);
        if (this.state !== 'playing') return;
      }
    }
  }

  // ================================================================== 冰洞 / 火山共用的敌方弹幕与机关

  /** 冰霜哨兵 / 余烬火灵 / 风灵 / Boss 发射弹幕：冰晶弹（ice）、熔岩弹（lava）或风刃（wind）。 */
  spawnEnemyShard(enemy, angleOffset = 0) {
    const d = this.dino;
    const boss = enemy.isBoss;
    const lava = enemy.variant === 'lava' || enemy.type === 'ember';
    const wind = enemy.variant === 'sky' || enemy.type === 'gale';
    const voidBoss = enemy.variant === 'eon';
    const echo = enemy.type === 'echo';
    const ox = echo ? enemy.centerX : enemy.centerX + enemy.facing * (boss ? (lava ? 46 : wind ? 44 : voidBoss ? 44 : 38) : 14);
    const oy = echo ? enemy.centerY : enemy.y + (boss ? (lava ? 36 : wind ? 30 : voidBoss ? 54 : 26) : enemy.type === 'gale' ? 14 : 16);
    let tx = enemy.facing;
    let ty = 0;
    if (d) {
      const dx = d.centerX - ox;
      const dy = d.y + d.height * 0.5 - oy;
      const len = Math.hypot(dx, dy) || 1;
      tx = dx / len;
      ty = dy / len;
    }
    if (angleOffset) {
      const c = Math.cos(angleOffset);
      const sn = Math.sin(angleOffset);
      const rx = tx * c - ty * sn;
      const ry = tx * sn + ty * c;
      tx = rx;
      ty = ry;
    }
    const speed = voidBoss ? 228 : echo ? 205 : lava ? (boss ? 255 : 230) : wind ? (boss ? 250 : 232) : boss ? 235 : 245;
    this.enemyProjectiles.push({
      x: ox,
      y: oy,
      vx: tx * speed,
      vy: ty * speed,
      life: 2.8,
      dead: false,
      kind: voidBoss ? 'eon' : echo ? 'echo' : lava ? 'lava' : wind ? 'wind' : 'ice',
    });
    if (this.enemyProjectiles.length > 32) this.enemyProjectiles.shift();
    if (voidBoss || echo) {
      if (echo) this.audio.echoShot?.();
      else this.audio.eonBurst?.();
      this.spawnBurst(ox, oy, 5, echo ? ['#b79be8', '#ffd166', '#e8dcff', '#ffffff'] : VOID_COLORS, 100, {
        gravity: -20,
        lifeMin: 0.18,
        lifeMax: 0.36,
        sizeMin: 2,
        sizeMax: 4,
        glow: true,
      });
    } else if (lava) {
      this.audio.lavaShot();
      this.spawnBurst(ox, oy, 5, LAVA_COLORS, 100, {
        gravity: -20,
        lifeMin: 0.18,
        lifeMax: 0.36,
        sizeMin: 2,
        sizeMax: 4,
        glow: true,
      });
    } else if (wind) {
      this.audio.windShot?.();
      this.spawnBurst(ox, oy, 5, WIND_COLORS, 95, {
        gravity: -20,
        lifeMin: 0.18,
        lifeMax: 0.36,
        sizeMin: 2,
        sizeMax: 4,
        glow: true,
      });
    } else {
      this.audio.iceShard();
      this.spawnBurst(ox, oy, 5, ['#c9f4ff', '#7fd8f2', '#ffffff'], 95, {
        gravity: -20,
        lifeMin: 0.18,
        lifeMax: 0.36,
        sizeMin: 2,
        sizeMax: 4,
        glow: true,
      });
    }
  }

  _updateEnemyProjectiles(dt) {
    if (!this.enemyProjectiles.length) return;
    const d = this.dino;
    const body = { x: d.x + 4, y: d.y + 4, w: d.width - 8, h: d.height - 6 };
    for (const p of this.enemyProjectiles) {
      if (p.dead) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.dead = true;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const pr = { x: p.x - 5, y: p.y - 5, w: 10, h: 10 };
      for (const solid of this.level.solids) {
        if (aabb(pr, solid)) {
          p.dead = true;
          this.spawnBurst(
            p.x,
            p.y,
            4,
            p.kind === 'lava'
              ? ['#ffb347', '#ff6a2f', '#fff3c4']
              : p.kind === 'wind'
                ? ['#d8fbff', '#7fe3ff', '#ffffff']
                : p.kind === 'eon'
                  ? ['#c9a0ff', '#8a63d6', '#ffe6a8']
                  : p.kind === 'echo'
                    ? ['#b79be8', '#e8dcff', '#ffd166']
                    : ['#c9f4ff', '#ffffff'],
            70,
            { gravity: 180, lifeMin: 0.15, lifeMax: 0.3, sizeMin: 2, sizeMax: 3, glow: p.kind === 'lava' || p.kind === 'wind' || p.kind === 'eon' || p.kind === 'echo' }
          );
          break;
        }
      }
      if (p.dead) continue;
      if (p.x < this.camera.x - 80 || p.x > this.camera.x + 1040 || p.y < -40 || p.y > 600) {
        p.dead = true;
        continue;
      }
      if (aabb(pr, body)) {
        p.dead = true;
        this.damagePlayer(
          1,
          p.x,
          p.kind === 'lava' ? 'lavaOrb' : p.kind === 'wind' ? 'windblade' : p.kind === 'eon' ? 'eonOrb' : p.kind === 'echo' ? 'echoOrb' : 'iceshard'
        );
        if (this.state !== 'playing') break;
      }
    }
    this.enemyProjectiles = this.enemyProjectiles.filter((p) => !p.dead);
  }

  /** 头顶冰柱：靠近触发 → 抖动预警 → 加速坠落 → 落地碎裂；下落时碰到玩家造成伤害。 */
  _updateIcicles(dt) {
    const icicles = this.level.icicles;
    if (!icicles || !icicles.length) return;
    const d = this.dino;
    const body = { x: d.x + 3, y: d.y + 3, w: d.width - 6, h: d.height - 4 };
    for (const ic of icicles) {
      if (ic.state === 'gone') continue;
      if (ic.state === 'hang') {
        const cx = ic.x + ic.w / 2;
        if (Math.abs(d.centerX - cx) < 46 && d.y > ic.y + 60) {
          ic.state = 'warn';
          ic.timer = 0.42;
        }
      } else if (ic.state === 'warn') {
        ic.timer -= dt;
        if (ic.timer <= 0) {
          ic.state = 'fall';
          ic.vy = 70;
        }
      } else if (ic.state === 'fall') {
        ic.vy = Math.min(760, ic.vy + 1750 * dt);
        ic.y += ic.vy * dt;
        // 落点：正下方的地面 / 平台 / 冰块顶面；若下方是深坑则直接坠入坑中
        const icx = ic.x + ic.w / 2;
        let landY = Infinity;
        for (const s of this.level.solids) {
          if (icx >= s.x && icx <= s.x + s.w && s.y > ic.y) landY = Math.min(landY, s.y);
        }
        for (const pl of this.level.platforms || []) {
          if (icx >= pl.x && icx <= pl.x + pl.w && pl.y > ic.y) landY = Math.min(landY, pl.y);
        }
        if (ic.y + ic.h >= landY) {
          ic.state = 'gone';
          this.camera.addShake(3, 0.1);
          this.spawnBurst(ic.x + ic.w / 2, landY - 8, 10, this.level.theme === 'volcano' ? LAVA_COLORS : ['#d9fbff', '#8fe3f7', '#ffffff'], 150, {
            gravity: 420,
            lifeMin: 0.25,
            lifeMax: 0.5,
            sizeMin: 3,
            sizeMax: 5,
            floor: landY,
            shape: 'square',
          });
          continue;
        }
        if (ic.y > 560) {
          ic.state = 'gone';
          continue;
        }
        if (this.state === 'playing') {
          const rect = { x: ic.x + 2, y: ic.y + 2, w: ic.w - 4, h: ic.h - 2 };
          if (aabb(rect, body)) {
            this.damagePlayer(1, ic.x + ic.w / 2, 'icicle');
            if (this.state !== 'playing') return;
          }
        }
      }
    }
  }

  /** 冰晶钥匙：拾取后解除晶柱结界（打开屏障与终点门）。 */
  _updateCrystals() {
    const list = this.level.crystals;
    if (!list || !list.length) return;
    const d = this.dino;
    const body = { x: d.x, y: d.y, w: d.width, h: d.height };
    let picked = false;
    for (const c of list) {
      if (c.taken) continue;
      if (rectsOverlap(body, { x: c.x - 18, y: c.y - 18, w: 36, h: 36 }, 4)) {
        c.taken = true;
        this.collectedIds.add(c.id);
        picked = true;
        this.audio.fruit();
        this.camera.addShake(4, 0.22);
        this.spawnBurst(c.x, c.y, 22, ['#9ff0ff', '#ffffff', '#5fc8f0', '#ffe27a'], 200, {
          gravity: 120,
          lifeMin: 0.35,
          lifeMax: 0.8,
          sizeMin: 3,
          sizeMax: 6,
          glow: true,
          sparkle: true,
        });
        this.addFloatingText(c.x, c.y - 26, '获得冰晶钥匙！', '#bff3ff', 18);
      }
    }
    if (!picked) return;
    this.level.crystals = list.filter((c) => !c.taken);

    const barrier = this.level.barrier;
    const bossPending = Boolean(this.levelDef.hasBoss && !this.bossDefeated);
    if (bossPending) {
      // 冰洞：冰晶钥匙先唤醒冰霜巨兽；击败它之后结界才会解除
      this.ui?.toast('冰晶钥匙到手！但冰霜巨兽挡住了圣殿……进入竞技场迎战！', 'warn', 3200);
    } else if (barrier && !barrier.open) {
      barrier.open = true;
      if (this.level.gate) this.level.gate.open = true;
      this.audio.barrierBreak();
      this.camera.addShake(11, 0.45);
      this.addFloatingText(barrier.x + barrier.width / 2, 250, '结界解除', '#bff3ff', 24);
      for (let i = 0; i < 26; i += 1) {
        this._addParticle({
          x: barrier.x + (Math.random() - 0.5) * 44,
          y: 90 + Math.random() * 350,
          vx: (Math.random() - 0.5) * 100,
          vy: -40 - Math.random() * 140,
          gravity: -30,
          life: 0.6 + Math.random() * 0.8,
          maxLife: 1.4,
          size: 3 + Math.random() * 4,
          color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#9ff0ff' : '#5f7bf0',
          shape: 'square',
          glow: true,
          fade: 0.5,
          floor: GROUND_TOP,
        });
      }
      this.ui?.toast('晶柱结界解除了！向右前往霜之门', 'success', 3000);
    }
    this._syncRun();
    this.persist();
  }

  _updateCollectibles(dt) {
    const d = this.dino;
    const body = { x: d.x, y: d.y, w: d.width, h: d.height };

    // ---- 金币
    for (const coin of this.level.coins) {
      if (coin.taken) continue;
      if (coin.dropped) {
        coin.age += dt;
        coin.vy += 900 * dt;
        coin.vx *= Math.max(0, 1 - 0.9 * dt);
        coin.x += coin.vx * dt;
        coin.y += coin.vy * dt;
        if (coin.x < 12) {
          coin.x = 12;
          coin.vx = Math.abs(coin.vx) * 0.5;
        } else if (coin.x > this.worldWidth - 12) {
          coin.x = this.worldWidth - 12;
          coin.vx = -Math.abs(coin.vx) * 0.5;
        }
        if (coin.y >= coin.restY) {
          coin.y = coin.restY;
          if (coin.vy > 150) {
            coin.vy = -coin.vy * 0.42;
          } else {
            coin.vy = 0;
            coin.vx *= 0.55;
            if (Math.abs(coin.vx) < 12) coin.vx = 0;
          }
        }
        if (coin.age < 0.32) continue;
      }
      const coinRect = { x: coin.x - 10, y: coin.y - 10, w: 20, h: 20 };
      if (rectsOverlap(body, coinRect, 4)) {
        coin.taken = true;
        this.coins += 1;
        this.save.stats.totalCoins = (this.save.stats.totalCoins || 0) + 1;
        if (!coin.id.startsWith('drop_')) this.collectedIds.add(coin.id);
        this.addFloatingText(coin.x, coin.y - 12, '+1', '#ffe27a', 13);
        this.audio.coin();
        for (let i = 0; i < 4; i += 1) {
          this._addParticle({
            x: coin.x,
            y: coin.y,
            vx: (Math.random() - 0.5) * 130,
            vy: -40 - Math.random() * 110,
            gravity: 280,
            life: 0.3 + Math.random() * 0.2,
            maxLife: 0.5,
            size: 3,
            color: i % 2 ? '#fff2a6' : '#ffd34d',
            shape: 'square',
            glow: true,
            sparkle: true,
            fade: 0.2,
          });
        }
      }
    }
    this.level.coins = this.level.coins.filter((c) => !c.taken);

    // ---- 星星果实
    for (const fruit of this.level.fruits) {
      if (fruit.taken) continue;
      const fruitRect = { x: fruit.x - 14, y: fruit.y - 14, w: 28, h: 28 };
      if (rectsOverlap(body, fruitRect, 4)) {
        fruit.taken = true;
        this.fruits = Math.min(FRUIT_TOTAL, this.fruits + 1);
        this.collectedIds.add(fruit.id);
        this.audio.fruit();
        this.camera.addShake(3, 0.18);
        this.spawnBurst(fruit.x, fruit.y, 16, ['#fff3a6', '#ffd34d', '#ff9f5c', '#ffffff'], 200, {
          gravity: 90,
          lifeMin: 0.4,
          lifeMax: 0.8,
          sizeMin: 3,
          sizeMax: 6,
          glow: true,
          sparkle: true,
        });
        this.addFloatingText(fruit.x, fruit.y - 22, `星星果实 ${this.fruits}/${FRUIT_TOTAL}`, '#fff1a8', 17);
        this.ui?.toast(`收集到星星果实！(${this.fruits}/${FRUIT_TOTAL})`, 'success', 1800);
        this._syncRun();
        this.persist();
        this._updateHud();
      }
    }
    this.level.fruits = this.level.fruits.filter((f) => !f.taken);

    // ---- 隐藏宝箱
    const chest = this.level.chest;
    if (!chest.opened) {
      const chestRect = { x: chest.x, y: chest.y, w: chest.w, h: chest.h };
      if (rectsOverlap(body, chestRect, 4)) {
        chest.opened = true;
        this.coins += 8;
        this.save.stats.totalCoins = (this.save.stats.totalCoins || 0) + 8;
        this.audio.chest();
        this.camera.addShake(4, 0.2);
        this.spawnBurst(chest.x + chest.w / 2, chest.y + 8, 22, ['#ffe27a', '#fff8d0', '#ffc94d', '#ffffff'], 190, {
          gravity: 220,
          lifeMin: 0.45,
          lifeMax: 0.95,
          sizeMin: 3,
          sizeMax: 6,
          glow: true,
          sparkle: true,
          floor: GROUND_TOP + 10,
        });
        this.addFloatingText(chest.x + chest.w / 2, chest.y - 14, '+8 金币', '#ffe27a', 18);
        this.ui?.toast('发现隐藏宝箱！金币 +8', 'success', 2200);
        this._syncRun();
        this.persist();
        this._updateHud();
      }
    }
  }

  _updateCheckpoints() {
    const d = this.dino;
    const cx = d.centerX;
    const checkpoints = this.level.checkpoints;
    while (this.checkpointIndex + 1 < checkpoints.length && cx >= checkpoints[this.checkpointIndex + 1].x) {
      this.checkpointIndex += 1;
      const cp = checkpoints[this.checkpointIndex];
      cp.active = true;
      this.audio.checkpoint();
      this.camera.addShake(2.5, 0.12);
      this.spawnBurst(cp.x, cp.y - 56, 14, ['#ffe27a', '#fff3c4', '#ffffff'], 120, {
        gravity: -30,
        lifeMin: 0.45,
        lifeMax: 0.85,
        sizeMin: 3,
        sizeMax: 5,
        glow: true,
        sparkle: true,
      });
      this.addFloatingText(cp.x, cp.y - 100, '检查点已点亮', '#ffe27a', 16);
      this.ui?.toast(`检查点已点亮 (${this.checkpointIndex}/${checkpoints.length - 1})`, 'success', 1600);
      this._syncRun();
      this.persist();
    }
  }

  _updateZone() {
    const regions = this.level.regions;
    const zone = this.level.getRegionIndex(this.dino.centerX);
    if (zone !== this.zoneIndex) {
      this.zoneIndex = zone;
      this.ui?.showZoneBanner(regions[zone], false);
      // 5.0 心声回响：第一次踏入某个区域时，旁白会讲一段关于这里的世界观见闻（只触发一次）
      if (regions[zone]?.id) this._queueDialogIfNew(`lore_${this.levelId}_${regions[zone].id}`);
      this._syncRun();
      this.persist();
    }
  }

  _updateGate() {
    const open = this.levelDef.hasBoss ? this.bossDefeated : Boolean(this.level.barrier && this.level.barrier.open);
    if (!open) return;
    if (this.dino.centerX >= this.level.gate.triggerX) {
      this._triggerVictory();
    }
  }

  // ================================================================== 特效

  _addParticle(particle) {
    this.particles.push(particle);
    if (this.particles.length > 640) this.particles.splice(0, this.particles.length - 640);
  }

  spawnBurst(x, y, count, colors, speed = 140, options = {}) {
    for (let i = 0; i < count; i += 1) {
      const angle = options.angle !== undefined ? options.angle + (Math.random() - 0.5) * (options.spread ?? 0.6) : Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      const life = (options.lifeMin ?? 0.3) + Math.random() * ((options.lifeMax ?? 0.6) - (options.lifeMin ?? 0.3));
      const size = (options.sizeMin ?? 3) + Math.random() * ((options.sizeMax ?? 6) - (options.sizeMin ?? 3));
      this._addParticle({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - (options.upBias ?? speed * 0.22),
        gravity: options.gravity ?? 300,
        life,
        maxLife: life,
        size,
        color: colors[Math.floor(Math.random() * colors.length)],
        shape: options.shape || 'square',
        glow: Boolean(options.glow),
        sparkle: Boolean(options.sparkle),
        rot: options.shape === 'confetti' ? Math.random() * Math.PI * 2 : 0,
        vr: options.shape === 'confetti' ? (Math.random() - 0.5) * 12 : 0,
        floor: options.floor,
        fade: options.fade ?? 0.25,
      });
    }
  }

  spawnDust(x, y, count, dir = 0) {
    const theme = this.level?.theme;
    const palette = theme === 'ice' ? ICE_DUST_COLORS : theme === 'volcano' ? VOLCANO_DUST_COLORS : theme === 'sky' ? SKY_DUST_COLORS : DUST_COLORS;
    for (let i = 0; i < count; i += 1) {
      const side = dir !== 0 ? dir : Math.random() < 0.5 ? -1 : 1;
      this._addParticle({
        x: x + (Math.random() - 0.5) * 18,
        y: y - 2 - Math.random() * 4,
        vx: side * (24 + Math.random() * 80) + (Math.random() - 0.5) * 30,
        vy: -18 - Math.random() * 55,
        gravity: 120,
        life: 0.26 + Math.random() * 0.26,
        maxLife: 0.52,
        size: 3 + Math.random() * 4,
        color: palette[Math.floor(Math.random() * palette.length)],
        shape: 'square',
        glow: false,
        fade: 0.25,
      });
    }
  }

  _spawnConfetti(count, burst = true) {
    const cam = this.camera;
    for (let i = 0; i < count; i += 1) {
      if (burst) {
        this._addParticle({
          x: cam.x + 140 + Math.random() * 680,
          y: 170 + Math.random() * 150,
          vx: (Math.random() - 0.5) * 420,
          vy: -140 - Math.random() * 260,
          gravity: 360,
          life: 1.8 + Math.random() * 1.6,
          maxLife: 3.4,
          size: 6 + Math.random() * 5,
          color: RESULT_COLORS[Math.floor(Math.random() * RESULT_COLORS.length)],
          shape: 'confetti',
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 14,
          floor: GROUND_TOP - 4,
          fade: 0.9,
        });
      } else {
        this._addParticle({
          x: cam.x + Math.random() * 960,
          y: cam.y - 16 - Math.random() * 30,
          vx: (Math.random() - 0.5) * 90,
          vy: 50 + Math.random() * 90,
          gravity: 90,
          life: 3.2 + Math.random() * 1.2,
          maxLife: 4.4,
          size: 6 + Math.random() * 5,
          color: RESULT_COLORS[Math.floor(Math.random() * RESULT_COLORS.length)],
          shape: 'confetti',
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 9,
          floor: GROUND_TOP - 4,
          fade: 0.9,
        });
      }
    }
  }

  addFloatingText(x, y, text, color = '#fff3c4', size = 16) {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      size,
      vy: -42,
      life: 0.9,
      maxLife: 0.9,
    });
    if (this.floatingTexts.length > 40) this.floatingTexts.shift();
  }

  _updateEffects(dt) {
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      p.vy += (p.gravity ?? 300) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (typeof p.rot === 'number') p.rot += (p.vr || 0) * dt;
      if (p.floor !== undefined && p.y > p.floor) {
        p.y = p.floor;
        p.vy *= -0.34;
        p.vx *= 0.72;
        p.vr = (p.vr || 0) * 0.6;
      }
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const wave of this.shockwaves) wave.age += dt;
    this.shockwaves = this.shockwaves.filter((w) => w.age < w.life);

    for (const slash of this.meleeSlashes || []) slash.age += dt;
    this.meleeSlashes = (this.meleeSlashes || []).filter((s) => s.age < s.life);

    for (const ft of this.floatingTexts) {
      ft.life -= dt;
      ft.y += ft.vy * dt;
      ft.vy *= Math.max(0, 1 - 1.8 * dt);
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.life > 0);

    for (const ghost of this.ghosts) {
      ghost.life -= dt;
      ghost.alpha = (ghost.alphaBase ?? 0.42) * Math.max(0, ghost.life / ghost.maxLife);
    }
    this.ghosts = this.ghosts.filter((g) => g.life > 0);
  }

  // ================================================================== 存档

  _syncRun() {
    if (!this.run || !this.level) return;
    const run = this.run;
    run.active = true;
    run.levelId = this.levelId;
    run.checkpointIndex = this.checkpointIndex;
    run.coins = this.coins;
    run.fruits = this.fruits;
    run.hp = this.hp;
    run.maxHp = this.maxHp;
    run.time = this.runTime;
    run.collected = Array.from(this.collectedIds);
    run.defeated = Array.from(this.defeatedIds);
    run.crystals = this.level.crystalTotal
      ? Array.from(this.collectedIds).filter((id) => id.startsWith('crystal_'))
      : [];
    run.feathers = this.feathers || 0;
    run.guests = [];
    // 9.1：本关营地祝福（读档恢复；仅接受与本关营地伙伴一致的 id，由 _initJourney / sanitizeRun 校验）
    run.campBuff = CAMP_BLESSING ? this.campBuff || null : null;
    run.arenas = Array.from(this.clearedArenaIds || []);
    // 8.0：路段进度与终章守护者连战进度
    run.segments = Array.from(this.runSegments || []);
    run.segmentsDone = Array.from(this.clearedSegments || []);
    run.bossTier = this.bossTier || 1;
    run.chestOpened = Boolean(this.level.chest.opened);
    run.damageTaken = this.damageTaken;
    run.bossDefeated = Boolean(this.bossDefeated);
    if (this.bossDefeated) {
      run.bossHp = 0;
    } else {
      const boss = this.level.enemies.find((e) => e.id === 'boss');
      if (this.bossPending) run.bossHp = finalBossHp(this.bossTier, this.enemyHpMul);
      else run.bossHp = boss && boss.alive ? Math.max(1, boss.hp) : this.bossHpCache || finalBossHp(this.bossTier || 1, this.enemyHpMul);
    }
    run.updatedAt = Date.now();
  }

  persist() {
    if (this.run && this.level && (this.state === 'playing' || this.state === 'paused')) {
      this._syncRun();
    }
    this.saveSystem.save(this.save);
  }

  handlePageHide() {
    if (this.state === 'playing' || this.state === 'paused') {
      this.persist();
    }
  }

  setMuted(muted) {
    this.save.settings.muted = Boolean(muted);
    this.audio.applySettings(this.save.settings);
    this.persist();
    this.ui?.syncMuteButtons?.();
  }

  /** 设置界面点击“重置存档”后由 UI 调用。 */
  handleSaveReset() {
    this.save = this.saveSystem.data;
    this._refreshMods();
    this.audio.applySettings(this.save.settings);
    this.run = null;
    this.level = null;
    this.dino = null;
    this.state = 'menu';
    this.audio.stopMusic();
    this.ui?.enterMenu();
  }

  // ================================================================== HUD 数据

  /** 8.0：当前路段进度（第 n/总 段 · 名称 · 威胁星级 · 剩余敌人）。 */
  _segmentHud() {
    if (!this.segments || !this.segments.length || !this.dino) return null;
    const idx = segmentIndexAt(this.levelId, this.dino.centerX);
    const seg = this.segments[Math.max(0, Math.min(this.segments.length - 1, idx))];
    if (!seg) return null;
    const alive = seg.activated ? this.level.enemies.filter((e) => e.alive && !e.dormant && e.segmentId === seg.id).length : 0;
    return {
      index: seg.index + 1,
      total: this.segments.length,
      name: seg.name,
      tier: seg.tier,
      cleared: Boolean(seg.cleared),
      alive,
    };
  }

  getHudInfo() {
    const d = this.dino;
    const boss = this.level?.enemies.find((e) => e.id === 'boss');
    const showBossBar = Boolean(boss && boss.alive && boss.state === 'active' && !this.bossDefeated);
    const regions = this.level?.regions || [];
    return {
      hp: this.hp,
      maxHp: this.maxHp,
      coins: this.coins,
      fruits: this.fruits,
      fruitTotal: FRUIT_TOTAL,
      time: this.runTime,
      zoneIndex: this.zoneIndex,
      zoneName: regions[this.zoneIndex]?.name || '',
      levelId: this.levelId,
      levelName: this.levelDef?.name || '',
      crystal:
        this.level && this.level.crystalTotal
          ? { have: this.level.crystalTotal - (this.level.crystals?.length || 0), total: this.level.crystalTotal }
          : null,
      feather:
        this.level && this.level.featherTotal
          ? { have: this.feathers || 0, total: this.level.featherTotal }
          : null,
      dash: d
        ? { cd: d.dashCooldown, max: this.mods?.dashCooldown ?? PLAYER.dashCooldown, active: d.dashTimer > 0 }
        : { cd: 0, max: this.mods?.dashCooldown ?? PLAYER.dashCooldown, active: false },
      attack: d
        ? { cd: d.attackCooldown, max: PLAYER.attackCooldown, active: d.attackTimer > 0 }
        : { cd: 0, max: PLAYER.attackCooldown, active: false },
      fire: d
        ? { cd: d.fireCooldown, max: PLAYER.fireCooldown, active: d.breathTimer > 0 }
        : { cd: 0, max: PLAYER.fireCooldown, active: false },
      shield: d
        ? {
            cd: d.shieldCooldown,
            max: this.mods?.shieldCooldown ?? 12,
            active: d.shieldTimer > 0,
            unlocked: Boolean(this.mods?.shield),
          }
        : { cd: 0, max: 12, active: false, unlocked: false },
      glide: Boolean(this.mods?.glide),
      gliding: Boolean(d && d.gliding),
      boss: showBossBar
        ? {
            hp: boss.hp,
            maxHp: boss.maxHp,
            name:
              this.levelId === 'genesis' && boss.eonTier
                ? `守护者 ${boss.eonTier}/${FINAL_BOSS_COUNT} · ${finalBossDef(boss.eonTier).name}`
                : this.levelDef?.bossName || '遗迹守卫 · 苔藓巨像',
            tier: this.levelId === 'genesis' ? boss.eonTier || 1 : 0,
            total: this.levelId === 'genesis' ? FINAL_BOSS_COUNT : 0,
          }
        : null,
      companions: (this.activeCompanions || []).map((id) => ({
        id,
        ready: (this.companionTimers?.[id] ?? 0) <= 0,
        left: Math.max(0, this.companionTimers?.[id] ?? 0),
      })),
      // 6.0：试炼等级、连击、对话阶段与本关同行伙伴
      trial: this.trialTier || 0,
      combo: this.combo ? { count: this.combo.count, timer: this.combo.timer, best: this.combo.best } : { count: 0, timer: 0, best: 0 },
      dialogPhase: this.isDialoguePhase(),
      guest: [...(this.guestCompanions || [])],
      // 7.0 遭遇战 HUD（8.0 已停用）与试炼总倍率
      arena: this._arenaHud(),
      trialHpMul: Math.round((this.enemyHpMul || 1) * 100) / 100,
      // 8.0：路段进度、伙伴营地、纪念品、旅者经验；9.1：营地祝福
      segment: this._segmentHud(),
      camp: this.camp ? { near: Boolean(this.camp.near), partnerId: this.camp.partnerId, met: Boolean(this.camp.met), partnerX: this.camp.partnerX, y: this.camp.y } : null,
      blessing: this._blessingHud(),
      souvenirs: {
        have: Array.isArray(this.save.collection?.souvenirs) ? this.save.collection.souvenirs.length : 0,
        total: SOUVENIRS.length,
        level: this.souvenirs.filter((x) => !x.taken).length,
      },
      profile: profileInfo(this.save.xp),
      xpGained: this.xpGained || 0,
    };
  }

  _updateHud() {
    if (!this.ui) return;
    this.ui.updateHUD(this.getHudInfo());
  }

  // ================================================================== 8.0 纪念商店

  /** 在纪念商店用金币（save.wallet）购买商品；不卖数值，只做收藏与纪念。 */
  buyShopItem(id) {
    const res = shopBuyItem(this.save, id);
    if (!res.ok) {
      if (res.reason === 'poor') this.ui?.toast(`金币不足：还需要 ${res.item.price - (Number(this.save.wallet) || 0)} 金币`, 'warn', 2000);
      else if (res.reason === 'owned') this.ui?.toast('这件纪念品已经收藏过了', 'info', 1600);
      return res;
    }
    const gained = addShopPurchaseBadges(this.save);
    const item = res.item;
    this.audio.coinPickup?.();
    this.ui?.toast(`购得【${item.kind}】${item.name}！已收入纪念堂。`, 'success', 2400);
    if (gained.includes('shop_4')) this.ui?.toast('徽章解锁：小小收藏家（已购 4 件）', 'success', 2400);
    if (gained.includes('shop_10')) this.ui?.toast('徽章解锁：陈列室主人（已购 10 件）', 'success', 2400);
    if (gained.includes('shop_all')) this.ui?.toast('徽章解锁：归途收藏家（全部购齐）', 'success', 2600);
    this.persist();
    this._updateHud();
    return { ...res, badges: gained };
  }

  // ================================================================== 调试 / 自动化测试接口

  _createDebugApi() {
    this.debug = {
      /** 8.0：数值与 buff 总闸快照（含不变量自检结果，空数组 = 通过）。 */
      balance: () => {
        const mul = this.enemyHpMul || LEVEL_HP_MUL[this.levelId || 'forest'] || 1;
        const hpMulAt = (levelId, tier) => enemyHpMul(levelId, tier);
        return {
          combatOnly: COMBAT_ONLY,
          storyEnabled: STORY_ENABLED,
          partnerCampOnly: PARTNER_CAMP_ONLY,
          campBlessing: CAMP_BLESSING,
          arenaLocks: ARENA_LOCKS,
          invariants: checkBalanceInvariants(),
          caps: {
            totalHpMul: MAX_TOTAL_HP_MUL,
            bossHp: MAX_BOSS_HP,
            bossTotalHp: MAX_BOSS_TOTAL_HP,
            eliteHp: MAX_ELITE_HP,
            mobHp: MAX_MOB_HP,
            player: { ...PLAYER_CAP },
            maxJumps: MAX_JUMPS,
            segmentMul: MAX_SEGMENT_MUL,
            segmentTier: MAX_SEGMENT_TIER,
            trialTier: MAX_TRIAL_TIER,
            profileLevel: MAX_PROFILE_LEVEL,
          },
          levelHpMul: { ...LEVEL_HP_MUL },
          elite: { ...ELITE },
          arena: { ...ARENA },
          segment: {
            ...SEGMENT,
            hpStep: SEGMENT_HP_STEP,
            maxTier: MAX_SEGMENT_TIER,
            maxMul: MAX_SEGMENT_MUL,
            trialStep: TRIAL_HP_STEP,
            maxTrialTier: MAX_TRIAL_TIER,
            clearCoinsByTier: [1, 2, 3, 4, 5].map((t) => segmentClearCoins(t)),
            clearXpByTier: [1, 2, 3, 4, 5].map((t) => segmentClearXp(t)),
            mulByTier: [1, 2, 3, 4, 5].map((t) => segmentMul(t)),
          },
          finalBossCount: FINAL_BOSS_COUNT,
          finalBosses: FINAL_BOSSES.map((b) => ({ tier: b.tier, key: b.key, name: b.name, baseHp: b.baseHp, en: b.en })),
          xpRules: { ...XP },
          shopCount: SHOP_ITEMS.length,
          // 运行时（测试跨关卡验证倍率时用 hpMulAt）
          runtime: {
            levelId: this.levelId || null,
            tier: this.trialTier || 0,
            enemyHpMul: mul,
            maxJumps: this.maxJumps || MAX_JUMPS,
            levelMul: levelHpMul(this.levelId || 'forest'),
            bossTier: this.bossTier || 1,
            finalBossHp: [1, 2, 3].map((t) => finalBossHp(t, mul)),
            bossTotalHp: [1, 2, 3].reduce((sum, t) => sum + finalBossHp(t, mul), 0),
            maxMobHp: Math.max(...['slime', 'bat'].map(() => scaleEnemyHp(4, mul))),
            maxEliteHp: scaleEnemyHp(4, mul, { elite: true }),
            hpMulAt,
          },
        };
      },
      /** 8.0：旅者经验 / 等级 / 商店便捷接口（测试与调试用）。 */
      gainXp: (amount = 10) => this._gainXp(Math.max(0, Math.round(Number(amount) || 0)), undefined, undefined, true),
      addWallet: (amount = 100) => {
        this.save.wallet = clamp((Number(this.save.wallet) || 0) + Math.round(Number(amount) || 0), 0, 999999);
        this.persist();
        this._updateHud();
        return this.save.wallet;
      },
      buyItem: (id) => this.buyShopItem(id),
      shop: () => ({
        wallet: Number(this.save.wallet) || 0,
        owned: ownedShopItems(this.save).map((it) => it.id),
        summary: shopSummary(this.save),
        items: SHOP_ITEMS.map((it) => ({ id: it.id, name: it.name, kind: it.kind, price: it.price, owned: (this.save.shopOwned || []).includes(it.id) })),
      }),
      /** 8.0：与营地伙伴交谈（等同按 E）。 */
      talkPartner: () => this.talkToPartner(),
      /** 8.0：跳过剧情（等同按 X）。 */
      skipStory: () => this.skipStory(),
      /** 8.0：生成一只指定敌人（调试 wisp / sentry 行为）。 */
      spawnEnemy: (spec = {}) => {
        if (!this.level) return null;
        const def = { type: 'slime', x: 300, y: GROUND_TOP - 30, minX: 200, maxX: 400, hp: 2, drop: 1, ...spec };
        if (def.id === undefined) def.id = `dbg_${def.type}_${Math.round(def.x ?? def.cx ?? 0)}_${this.level.enemies.length}`;
        const enemy = new Enemy(def);
        this.level.enemies.push(enemy);
        return enemy.id;
      },
      removeEnemy: (id) => {
        if (!this.level) return false;
        const before = this.level.enemies.length;
        this.level.enemies = this.level.enemies.filter((e) => e.id !== id);
        return this.level.enemies.length !== before;
      },
      cinematic: () => ({
        active: Boolean(this.cinematic && this.cinematic.active),
        time: this.cinematic ? Math.round(this.cinematic.time * 100) / 100 : 0,
        duration: this.cinematic?.duration || 0,
        seen: Boolean(this.save && this.save.openingSeen),
        seenV2: Boolean(this.save && this.save.openingSeenV2),
      }),
      startCinematic: () => this.startCinematic(),
      skipCinematic: () => this.skipCinematic(),
      teleport: (x, y) => {
        if (!this.dino || !this.level) return false;
        this.dino.x = clamp(x, 0, this.worldWidth - this.dino.width);
        this.dino.y = y === undefined ? GROUND_TOP - this.dino.height : y;
        this.dino.vx = 0;
        this.dino.vy = 0;
        this.dino.onGround = true;
        this.dino.coyoteTimer = PLAYER.coyoteTime;
        this.camera.snapTo(this.dino);
        return true;
      },
      setHp: (hp) => {
        this.hp = clamp(Math.round(hp), 0, this.maxHp);
        this._updateHud();
      },
      clearInvuln: () => {
        if (!this.dino) return false;
        this.dino.invulnTimer = 0;
        return true;
      },
      hurtEnemy: (id, amount = 99) => {
        if (!this.level) return false;
        const enemy = this.level.enemies.find((e) => e.id === id && e.alive && e.type !== 'boss');
        if (!enemy) return false;
        this._hitEnemy(enemy, Math.max(1, Math.round(amount)), 1, 'debug');
        this._updateHud();
        return true;
      },
      hurtBoss: (amount = 999) => {
        if (!this.level) return false;
        const boss = this.level.enemies.find((e) => e.id === 'boss' && e.alive);
        if (!boss) return false;
        this._hitEnemy(boss, Math.max(1, Math.round(amount)), 1, 'debug');
        this._updateHud();
        return true;
      },
      /** 4.0：直接推进伙伴助力计时（用于验证治疗 / 庇护 / 余烬援护）。 */
      companionTick: (seconds = 1) => {
        if (!this.dino || this.state !== 'playing') return false;
        const total = Math.max(0, Number(seconds) || 0);
        const steps = Math.max(1, Math.ceil(total / 0.05));
        const step = total / steps || 0.05;
        for (let i = 0; i < steps; i += 1) this._updateCompanions(step);
        this._updateHud();
        return true;
      },
      /** 4.0：设置某位伙伴的助力剩余冷却。 */
      setCompanionTimer: (id, seconds = 0) => {
        if (!this.companionTimers) this.companionTimers = {};
        this.companionTimers[id] = Math.max(0, Number(seconds) || 0);
        return true;
      },
      /** 5.0：查看 / 设置出战伙伴（最多 2 位；立即生效，用于同伴对话与助力验证）。 */
      party: () => getParty(this.save),
      setParty: (ids) => this.applyParty(ids),
      /** 5.0：当前对话框状态（active / queued / 已收录列表）。 */
      dialog: () => {
        const d = this.dialog;
        const def = d && d.active;
        const line = def ? def.lines[d.index] : null;
        const seen = Array.isArray(this.save.dialogSeen) ? this.save.dialogSeen : [];
        return {
          active: def
            ? {
                id: def.id || '',
                title: def.title || '',
                category: def.category || 'story',
                index: d.index,
                total: def.lines.length,
                who: line?.who || '',
                name: line ? speakerOf(line.who).name : '',
                kind: line ? speakerOf(line.who).kind : '',
                text: line?.text || '',
                remaining: Math.max(0, Math.round((d.duration - d.time) * 100) / 100),
              }
            : null,
          queued: d ? d.queue.map((q) => q.id || '').filter(Boolean) : [],
          seen: [...seen],
          seenCount: ALL_DIALOGUE_IDS.filter((id) => seen.includes(id)).length,
          total: DIALOGUE_TOTAL,
        };
      },
      /** 5.0：立即推进一句（等同按 E / 点击对话框）。 */
      advanceDialog: () => this.advanceDialog(),
      /** 6.0：跳过当前整段对话（等同触屏「跳过本段」按钮）。 */
      skipDialog: () => this.skipActiveDialogue(),
      /** 5.0：立即播完全部排队对话并全部收录（测试用于跳过叙事、继续流程）。 */
      flushDialog: () => this.flushDialogues(),
      /** 5.0：手动触发一段对话（用于回放 / 测试）。 */
      startDialog: (id) => this.queueDialog(id),
      /** 5.0：直接设置已收录对话（测试用）。 */
      markDialogSeen: (ids) => {
        if (!Array.isArray(this.save.dialogSeen)) this.save.dialogSeen = [];
        for (const id of Array.isArray(ids) ? ids : [ids]) {
          if (getDialogue(id) && !this.save.dialogSeen.includes(id)) this.save.dialogSeen.push(id);
        }
        return this.save.dialogSeen.length;
      },
      /** 4.0：推进侵蚀领域计时（用于验证预警 → 喷发 → 消散）。 */
      erosionTick: (seconds = 1) => {
        if (!this.level || !this.level.erosions) return false;
        const total = Math.max(0, Number(seconds) || 0);
        const steps = Math.max(1, Math.ceil(total / 0.05));
        const step = total / steps || 0.05;
        for (let i = 0; i < steps; i += 1) {
          if (this.state !== 'playing') break;
          this._updateEonFields(step);
        }
        return true;
      },
      setPlayerPosition: (x, y, options = {}) => {
        if (!this.dino) return false;
        if (x !== undefined) this.dino.x = x;
        if (y !== undefined) this.dino.y = y;
        if (options.vx !== undefined) this.dino.vx = options.vx;
        if (options.vy !== undefined) this.dino.vy = options.vy;
        if (options.facing !== undefined) this.dino.facing = options.facing;
        if (options.onGround !== undefined) this.dino.onGround = options.onGround;
        this.camera.snapTo(this.dino);
        return true;
      },
      snapshot: () => {
        const d = this.dino;
        const level = this.level;
        const boss = level?.enemies.find((e) => e.id === 'boss');
        return {
          state: this.state,
          resultType: this.resultType,
          levelId: this.levelId,
          levelName: this.levelDef?.name || '',
          levelTheme: this.level?.theme || this.levelDef?.theme || 'forest',
          worldWidth: this.worldWidth,
          hp: this.hp,
          maxHp: this.maxHp,
          coins: this.coins,
          fruits: this.fruits,
          fruitTotal: FRUIT_TOTAL,
          time: this.runTime,
          zoneIndex: this.zoneIndex,
          zoneName: this.level?.regions?.[this.zoneIndex]?.name || '',
          checkpointIndex: this.checkpointIndex,
          bossDefeated: this.bossDefeated,
          bossHp: boss ? boss.hp : 0,
          bossState: boss ? boss.state : 'none',
          bossAwake: Boolean(boss && boss.state === 'active'),
          barrierOpen: level?.barrier.open ?? false,
          gateOpen: Boolean(level?.gate?.open),
          chestOpened: level?.chest.opened ?? false,
          collectedIds: Array.from(this.collectedIds),
          defeatedIds: Array.from(this.defeatedIds),
          enemiesAlive: level
            ? level.enemies
                .filter((e) => e.alive)
                .map((e) => ({
                  id: e.id,
                  type: e.type,
                  variant: e.variant || null,
                  hp: e.hp,
                  maxHp: e.maxHp || e.hp,
                  elite: Boolean(e.elite),
                  arenaId: e.arenaId || null,
                  segmentId: e.segmentId || null,
                  dormant: Boolean(e.dormant),
                  eonTier: e.eonTier || 0,
                  stage: e.bossStage || null,
                  speed: e.speed ?? null,
                  cooldown: e.def?.cooldown ?? null,
                  drop: e.drop ?? null,
                  x: Math.round(e.x),
                  y: Math.round(e.y),
                  charge: e.charge || 0,
                  state: e.state || 'active',
                  attack: e.attack || 'idle',
                  telegraph: e.telegraph || 0,
                  stunned: Boolean(e.stunTimer > 0),
                  phase2: Boolean(e.phase2),
                  mode: e.mode || null,
                  breathLeft: e.breathLeft || 0,
                }))
            : [],
          vents: level?.vents
            ? level.vents.map((v) => ({ id: v.id, x: v.x, activeHeight: Math.round(ventActiveHeight(v, this.worldTime)) }))
            : [],
          eruptions: level?.eruptions
            ? level.eruptions.map((e) => ({ x: Math.round(e.x), state: e.state, timer: Math.round(e.timer * 100) / 100 }))
            : [],
          skyBolts: level?.skyBolts
            ? level.skyBolts.map((e) => ({ x: Math.round(e.x), state: e.state, timer: Math.round(e.timer * 100) / 100 }))
            : [],
          cyclones: level?.cyclones
            ? level.cyclones.map((c) => ({ x: Math.round(c.x), grace: Math.round((c.grace || 0) * 100) / 100, used: Boolean(c.used) }))
            : [],
          updrafts: level?.updrafts ? level.updrafts.map((u) => ({ id: u.id, x: u.x, w: u.w, top: u.top })) : [],
          skyPlatforms: level?.platforms
            ? level.platforms.filter((p) => p.move).map((p) => ({ id: p.id, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 }))
            : [],
          feathersOnMap: level?.feathers ? level.feathers.filter((f) => !f.taken).length : 0,
          featherTotal: level?.featherTotal || 0,
          feathers: this.feathers || 0,
          meleeSlashes: this.meleeSlashes ? this.meleeSlashes.length : 0,
          shockwaves: this.shockwaves ? this.shockwaves.length : 0,
          coinsOnMap: level ? level.coins.length : 0,
          fruitsOnMap: level ? level.fruits.filter((f) => !f.taken).length : 0,
          projectiles: this.projectiles.length,
          projectileStyles: this.projectiles.map((p) => p.style || 'fire'),
          enemyProjectiles: this.enemyProjectiles ? this.enemyProjectiles.length : 0,
          enemyProjectileKinds: this.enemyProjectiles ? this.enemyProjectiles.map((p) => p.kind || 'ice') : [],
          // 4.0 终章「生命源境」与伙伴同行
          companions: [...(this.activeCompanions || [])],
          companionTimer: { ...(this.companionTimers || {}) },
          companionBolts: this.companionBolts ? this.companionBolts.length : 0,
          companionOwned: Array.isArray(this.save.companions) ? [...this.save.companions] : [],
          partyOwned: getParty(this.save),
          maxJumps: this.maxJumps || 2,
          dialog: this.dialog && this.dialog.active
            ? {
                id: this.dialog.active.id || '',
                title: this.dialog.active.title || '',
                category: this.dialog.active.category || 'story',
                index: this.dialog.index,
                total: this.dialog.active.lines.length,
                who: this.dialog.active.lines[this.dialog.index]?.who || '',
                text: this.dialog.active.lines[this.dialog.index]?.text || '',
              }
            : null,
          dialogQueued: this.dialog ? this.dialog.queue.map((q) => q.id || '').filter(Boolean) : [],
          dialogSeen: Array.isArray(this.save.dialogSeen) ? [...this.save.dialogSeen] : [],
          // 6.0 同行之心：对话阶段、连击、试炼难度与关卡内同行伙伴
          dialogPhase: this.isDialoguePhase(),
          combo: { count: this.combo?.count || 0, timer: Math.round((this.combo?.timer || 0) * 100) / 100, best: this.combo?.best || 0 },
          trialTier: this.trialTier || 0,
          enemyHpMul: this.enemyHpMul || 1,
          guests: [],
          arenas: (this.arenas || []).map((x) => ({ id: x.id, name: x.name, state: x.state, wave: x.waveIndex + 1, waves: x.waves.length, cleared: x.state === 'cleared', lockX: x.lockX })),
          // 8.0 归途：路段 / 伙伴营地 / 纪念品 / 归寂尖刺 / 三守护者连战 / 旅者经验 / 商店
          bossTier: this.bossTier || 1,
          bossCount: FINAL_BOSS_COUNT,
          bossPending: this.bossPending ? { tier: this.bossPending.tier, timer: Math.round(this.bossPending.timer * 100) / 100, total: this.bossPending.total || 2.2 } : null,
          segment: this._segmentHud(),
          segments: (this.segments || []).map((sg) => ({
            id: sg.id,
            index: sg.index,
            name: sg.name,
            tier: sg.tier,
            startX: sg.startX,
            endX: sg.endX,
            activated: Boolean(sg.activated),
            cleared: Boolean(sg.cleared),
            total: sg.enemies.length,
            spawned: Boolean(sg.spawned),
            alive: level ? level.enemies.filter((e) => e.alive && e.segmentId === sg.id).length : 0,
            dormant: level ? level.enemies.filter((e) => e.alive && e.dormant && e.segmentId === sg.id).length : 0,
          })),
          camp: this.camp
            ? {
                id: this.camp.id,
                partnerId: this.camp.partnerId,
                partnerX: this.camp.partnerX,
                x: this.camp.x,
                y: this.camp.y,
                w: this.camp.w,
                near: Boolean(this.camp.near),
                met: Boolean(this.camp.met),
              }
            : null,
          // 9.1：营地祝福（与营地伙伴互动后本关生效；不出战、不入队）
          campBuff: this.campBuff || null,
          blessing: this._blessingHud(),
          souvenirs: (this.souvenirs || []).map((sv) => ({ id: sv.id, name: sv.name, x: sv.x, y: sv.y, taken: Boolean(sv.taken) })),
          souvenirsOwned: Array.isArray(this.save.collection?.souvenirs) ? [...this.save.collection.souvenirs] : [],
          spikes: (this.spikes || []).map((sp) => ({ id: sp.id, x: sp.x, w: sp.w, up: Boolean(sp.raised), rise: Math.round((sp.rise || 0) * 100) / 100 })),
          xp: Number(this.save.xp) || 0,
          xpGained: this.xpGained || 0,
          profile: profileInfo(this.save.xp),
          shopOwned: Array.isArray(this.save.shopOwned) ? [...this.save.shopOwned] : [],
          arenaActive: this._activeArena() ? { id: this._activeArena().id, state: this._activeArena().state, lockX: this._activeArena().lockX, waveIndex: this._activeArena().waveIndex } : null,
          encounter: this.encounter ? { companionId: this.encounter.companionId, x: this.encounter.x, state: this.encounter.state } : null,
          bossPhase2Announced: Boolean(this.bossPhase2Announced),
          erosions: level?.erosions
            ? level.erosions.map((f) => ({ x: Math.round(f.x), w: f.w, state: f.state, timer: Math.round(f.timer * 100) / 100, hit: Boolean(f.hit) }))
            : [],
          eonEvents: Array.isArray(this._eonEvents) ? [...this._eonEvents] : [],
          endingSeen: Boolean(this.save.endingSeen),
          particles: this.particles.length,
          hitStop: this.hitStop || 0,
          icePhysics: {
            onGround: Boolean(d && d.onGround),
            onIce: Boolean(d && d.onIce),
          },
          icicles: level?.icicles ? level.icicles.map((ic) => ({ id: ic.id, x: Math.round(ic.x + ic.w / 2), y: Math.round(ic.y), state: ic.state })) : [],
          iceBlocks: level ? level.solids.filter((s) => s.breakable).map((s) => ({ id: s.id, x: s.x, hp: s.hp })) : [],
          crystalsOnMap: level?.crystals ? level.crystals.length : 0,
          crystalTotal: level?.crystalTotal || 0,
          saveLevels: this.save.levels ? JSON.parse(JSON.stringify(this.save.levels)) : null,
          wallet: Number(this.save.wallet) || 0,
          evo: this.mods?.evo || 1,
          mods: { ...(this.mods || {}) },
          upgrades: { ...(this.save.upgrades || {}) },
          badges: Array.isArray(this.save.collection?.badges) ? [...this.save.collection.badges] : [],
          codex: Array.isArray(this.save.collection?.enemies) ? [...this.save.collection.enemies] : [],
          damageTaken: this.damageTaken,
          bossVariant: boss ? boss.variant || null : null,
          bossAttack: boss ? boss.attack || 'idle' : 'none',
          bossTelegraph: boss ? boss.telegraph || 0 : 0,
          bossStunned: Boolean(boss && boss.stunTimer > 0),
          shieldTimer: d ? d.shieldTimer || 0 : 0,
          shieldCooldown: d ? d.shieldCooldown || 0 : 0,
          gliding: Boolean(d && d.gliding),
          saveRunActive: Boolean(this.save.run && this.save.run.active),
          saveCompleted: this.save.completed,
          saveBest: this.save.best,
          saveStats: { ...this.save.stats },
          settings: { ...this.save.settings },
          lastResult: this.lastResult,
          player: d
            ? {
                x: Math.round(d.x * 100) / 100,
                y: Math.round(d.y * 100) / 100,
                vx: Math.round(d.vx),
                vy: Math.round(d.vy),
                onGround: d.onGround,
                facing: d.facing,
                jumpsUsed: d.jumpsUsed,
                attackTimer: d.attackTimer,
                attackCooldown: d.attackCooldown,
                dashTimer: d.dashTimer,
                dashCooldown: d.dashCooldown,
                fireCooldown: d.fireCooldown,
                invulnTimer: d.invulnTimer,
                state: d.getVisualState(),
                squash: Math.round((d.squash || 0) * 100) / 100,
                stretch: Math.round((d.stretch || 0) * 100) / 100,
                // 9.0：剧情阶段原地定格 + 可爱待机动作
                frozen: this.isDialoguePhase(),
                storyIdle: Boolean(d.storyIdle),
              }
            : null,
        };
      },
    };
  }
}

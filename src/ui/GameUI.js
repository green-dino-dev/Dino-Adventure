// 界面层：负责所有 DOM 界面（首页、HUD、暂停、结算、操作说明、设置）与游戏逻辑之间的联动。
// Canvas 只负责游戏画面；按钮、弹窗、HUD 均为原生 DOM，便于键盘/触屏操作与自动化测试。

import { FRUIT_TOTAL } from '../game/config.js';
import { ViewportManager } from './ViewportManager.js';
import { getLevelDef, listLevels } from '../game/levels/Levels.js';
import {
  COMPANIONS,
  PARTY_LIMIT,
  drawCompanion,
  getCompanionState,
  getParty,
  joinedCompanionIds,
  partyNames,
  togglePartyMember,
} from '../game/Companions.js';
import {
  ALL_DIALOGUE_IDS,
  COMPANION_EPILOGUES,
  DIALOGUE_CATEGORIES,
  DIALOGUE_TOTAL,
  ENDING_FINAL_LINE,
  EON_LORE,
  WORLD_LORE,
  countSeenDialogues,
  listDialogues,
  speakerOf,
} from '../game/Dialogues.js';
import { getEncounterByCompanion } from '../game/Encounters.js';
import { COMBAT_ONLY } from '../game/Balance.js';
import { SOUVENIRS } from '../game/Journey.js';
import {
  MAX_PROFILE_LEVEL,
  SHOP_ITEMS,
  ownedShopItems,
  profileInfo,
  shopSummary,
} from '../game/Meta.js';
import { drawDino } from '../game/entities/Dinosaur.js';
import { itemArtSvg } from './ItemArt.js';
import {
  WORLDS,
  EVOLUTIONS,
  SKILLS,
  UPGRADES,
  BADGES,
  ENEMY_CODEX,
  RESONANCES,
  EVOLUTION_LINEAGE,
  MAX_EVO,
  MAX_TRIAL_TIER,
  getTrialTier,
  tierHpMul,
  tierRewardMul,
  getWorldByLevel,
  getWorldDef,
  getResonanceState,
  getEvolution,
  getNextEvolution,
  getPlayerMods,
  isLevelCleared,
  isLevelUnlocked,
  isWorldUnlocked,
  getLevelStars,
  getBestRecord,
  currentAdventureLevel,
  getUpgradeLevel,
  getUpgradeCost,
  getUpgradeDef,
  buyUpgrade,
  evolveDino,
  hasBadge,
  hasCodexEntry,
} from '../game/Progression.js';

const HEART_SVG = `<svg viewBox="0 0 7 6" width="21" height="18" shape-rendering="crispEdges" aria-hidden="true"><g fill="currentColor"><rect x="1" y="0" width="2" height="1"/><rect x="4" y="0" width="2" height="1"/><rect x="0" y="1" width="7" height="2"/><rect x="1" y="3" width="5" height="1"/><rect x="2" y="4" width="3" height="1"/><rect x="3" y="5" width="1" height="1"/></g><rect x="1" y="1" width="1" height="1" fill="rgba(255,255,255,.55)"/></svg>`;

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function formatTime(seconds) {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export class GameUI {
  constructor({ game, saveSystem, audio, input }) {
    this.game = game;
    this.saveSystem = saveSystem;
    this.audio = audio;
    this.input = input;
    this.viewportManager = null;
    this._toastTimer = null;
    this._bannerTimer = null;
    this._resultFocusTimer = null;
    this._hudCache = {};
    this._els = {};
  }

  get save() {
    return this.saveSystem.data;
  }

  init() {
    const ids = [
      'viewport', 'stage', 'game-canvas', 'fx-vignette', 'screen-menu', 'hud',
      'btn-start', 'btn-continue', 'continue-sub', 'btn-help', 'btn-settings', 'home-record',
      'btn-level-forest', 'btn-level-ice', 'ice-level-sub', 'ice-lock-tag', 'hud-crystal', 'hud-crystal-count',
      'btn-level-volcano', 'volcano-level-sub', 'volcano-lock-tag', 'btn-story',
      'btn-level-sky', 'sky-level-sub', 'sky-lock-tag', 'hud-feather', 'hud-feather-count',
      'btn-level-genesis', 'genesis-level-sub', 'genesis-lock-tag',
      'overlay-ending', 'btn-ending-home', 'btn-ending-explore', 'ending-companions',
      'overlay-cinematic', 'btn-cinematic-skip', 'btn-replay-cinematic',
      'overlay-story', 'btn-story-start', 'btn-story-skip',
      'menu-wallet', 'menu-evo-name', 'menu-evo-lv', 'menu-evo-dot',
      'btn-map', 'btn-evo', 'btn-codex', 'skill-shield', 'hud-crystal-hidden',
      'hud-hearts', 'hud-coins', 'hud-fruits', 'hud-time', 'hud-zone-level', 'hud-zone-name', 'hud-center', 'boss-bar', 'boss-name',
      'boss-hp-text', 'boss-fill', 'btn-mute', 'btn-pause', 'skill-dash', 'skill-attack', 'skill-fire',
      'zone-banner', 'zone-banner-en', 'zone-banner-name', 'zone-banner-desc', 'toast',
      'touch-controls', 'overlay-pause', 'btn-resume', 'btn-restart', 'btn-pause-home',
      'overlay-result', 'result-panel', 'result-kicker', 'result-title', 'result-desc', 'result-stats',
      'result-score', 'result-stars', 'result-unlock', 'btn-result-retry', 'btn-result-home', 'btn-result-next',
      'result-companion', 'ending-epilogue',
      'dialog', 'dialog-box', 'dialog-name', 'dialog-role', 'dialog-text', 'dialog-progress',
      'dialog-next', 'dialog-avatar', 'dialog-glyph', 'dialog-avatar-wrap',
      'dialog-skip', 'hud-trial', 'hud-trial-text', 'hud-arena', 'hud-arena-text', 'hud-combo', 'hud-combo-count', 'hud-combo-fill',
      'btn-fullscreen', 'btn-rotate-fullscreen', 'rotate-status',
      'overlay-adventure', 'adv-title', 'adv-kicker', 'adv-wallet', 'adv-evo-chip', 'adv-body',
      'menu-level', 'menu-title', 'menu-xp', 'menu-level-dot', 'menu-profile-chip', 'btn-hall', 'btn-shop',
      'hud-souvenir', 'hud-souvenir-count', 'hud-level', 'hud-level-badge', 'hud-level-text', 'hud-xp-fill',
      'hud-segment', 'hud-segment-text', 'hud-camp', 'hud-camp-text', 'hud-blessing', 'hud-blessing-text', 'btn-camp-talk', 'btn-camp-talk-text',
      'overlay-help', 'overlay-settings', 'overlay-confirm', 'btn-confirm-reset',
      'overlay-item', 'item-detail',
      'set-sfx', 'set-sfx-val', 'set-music', 'set-music-val', 'set-muted', 'btn-settings-done', 'btn-reset-save',
      'rotate-hint', 'btn-rotate-continue',
    ];
    for (const id of ids) {
      this._els[id] = document.getElementById(id);
    }
    // 把连字符 id 映射成驼峰别名，便于阅读
    this.els = {
      viewport: this._els.viewport,
      stage: this._els.stage,
      fx: this._els['fx-vignette'],
      menu: this._els['screen-menu'],
      hud: this._els.hud,
      btnStart: this._els['btn-start'],
      btnContinue: this._els['btn-continue'],
      continueSub: this._els['continue-sub'],
      btnHelp: this._els['btn-help'],
      btnSettings: this._els['btn-settings'],
      homeRecord: this._els['home-record'],
      btnLevelForest: this._els['btn-level-forest'],
      btnLevelIce: this._els['btn-level-ice'],
      iceLevelSub: this._els['ice-level-sub'],
      iceLockTag: this._els['ice-lock-tag'],
      btnLevelVolcano: this._els['btn-level-volcano'],
      volcanoLevelSub: this._els['volcano-level-sub'],
      volcanoLockTag: this._els['volcano-lock-tag'],
      btnLevelSky: this._els['btn-level-sky'],
      skyLevelSub: this._els['sky-level-sub'],
      skyLockTag: this._els['sky-lock-tag'],
      btnLevelGenesis: this._els['btn-level-genesis'],
      genesisLevelSub: this._els['genesis-level-sub'],
      genesisLockTag: this._els['genesis-lock-tag'],
      overlayEnding: this._els['overlay-ending'],
      btnEndingHome: this._els['btn-ending-home'],
      btnEndingExplore: this._els['btn-ending-explore'],
      endingCompanions: this._els['ending-companions'],
      hudFeather: this._els['hud-feather'],
      hudFeatherCount: this._els['hud-feather-count'],
      overlayCinematic: this._els['overlay-cinematic'],
      btnCinematicSkip: this._els['btn-cinematic-skip'],
      btnReplayCinematic: this._els['btn-replay-cinematic'],
      btnStory: this._els['btn-story'],
      overlayStory: this._els['overlay-story'],
      btnStoryStart: this._els['btn-story-start'],
      btnStorySkip: this._els['btn-story-skip'],
      menuWallet: this._els['menu-wallet'],
      menuEvoName: this._els['menu-evo-name'],
      menuEvoLv: this._els['menu-evo-lv'],
      menuEvoDot: this._els['menu-evo-dot'],
      btnMap: this._els['btn-map'],
      btnEvo: this._els['btn-evo'],
      btnCodex: this._els['btn-codex'],
      skillShield: this._els['skill-shield'],
      overlayAdventure: this._els['overlay-adventure'],
      advTitle: this._els['adv-title'],
      advKicker: this._els['adv-kicker'],
      advWallet: this._els['adv-wallet'],
      advEvoChip: this._els['adv-evo-chip'],
      advBody: this._els['adv-body'],
      hudCrystal: this._els['hud-crystal'],
      hudCrystalCount: this._els['hud-crystal-count'],
      hudHearts: this._els['hud-hearts'],
      hudCoins: this._els['hud-coins'],
      hudFruits: this._els['hud-fruits'],
      hudTime: this._els['hud-time'],
      hudZoneLevel: this._els['hud-zone-level'],
      hudZoneName: this._els['hud-zone-name'],
      hudCenter: this._els['hud-center'],
      bossBar: this._els['boss-bar'],
      bossName: this._els['boss-name'],
      bossHpText: this._els['boss-hp-text'],
      bossFill: this._els['boss-fill'],
      btnMute: this._els['btn-mute'],
      btnPause: this._els['btn-pause'],
      zoneBanner: this._els['zone-banner'],
      zoneBannerEn: this._els['zone-banner-en'],
      zoneBannerName: this._els['zone-banner-name'],
      zoneBannerDesc: this._els['zone-banner-desc'],
      toast: this._els.toast,
      touch: this._els['touch-controls'],
      overlayPause: this._els['overlay-pause'],
      btnResume: this._els['btn-resume'],
      btnRestart: this._els['btn-restart'],
      btnPauseHome: this._els['btn-pause-home'],
      overlayResult: this._els['overlay-result'],
      resultPanel: this._els['result-panel'],
      resultKicker: this._els['result-kicker'],
      resultTitle: this._els['result-title'],
      resultDesc: this._els['result-desc'],
      resultStats: this._els['result-stats'],
      resultScore: this._els['result-score'],
      resultStars: this._els['result-stars'],
      resultUnlock: this._els['result-unlock'],
      btnResultRetry: this._els['btn-result-retry'],
      btnResultHome: this._els['btn-result-home'],
      btnResultNext: this._els['btn-result-next'],
      resultCompanion: this._els['result-companion'],
      endingEpilogue: this._els['ending-epilogue'],
      dialog: this._els.dialog,
      dialogBox: this._els['dialog-box'],
      dialogName: this._els['dialog-name'],
      dialogRole: this._els['dialog-role'],
      dialogText: this._els['dialog-text'],
      dialogProgress: this._els['dialog-progress'],
      dialogNext: this._els['dialog-next'],
      dialogAvatar: this._els['dialog-avatar'],
      dialogGlyph: this._els['dialog-glyph'],
      dialogAvatarWrap: this._els['dialog-avatar-wrap'],
      overlayHelp: this._els['overlay-help'],
      overlaySettings: this._els['overlay-settings'],
      overlayConfirm: this._els['overlay-confirm'],
      btnConfirmReset: this._els['btn-confirm-reset'],
      setSfx: this._els['set-sfx'],
      setSfxVal: this._els['set-sfx-val'],
      setMusic: this._els['set-music'],
      setMusicVal: this._els['set-music-val'],
      setMuted: this._els['set-muted'],
      btnSettingsDone: this._els['btn-settings-done'],
      btnResetSave: this._els['btn-reset-save'],
      overlayItem: this._els['overlay-item'],
      itemDetail: this._els['item-detail'],
      rotateHint: this._els['rotate-hint'],
      btnRotateContinue: this._els['btn-rotate-continue'],
      btnRotateFullscreen: this._els['btn-rotate-fullscreen'],
      rotateStatus: this._els['rotate-status'],
      dialogSkip: this._els['dialog-skip'],
      hudTrial: this._els['hud-trial'],
      hudTrialText: this._els['hud-trial-text'],
      hudArena: this._els['hud-arena'],
      hudArenaText: this._els['hud-arena-text'],
      hudCombo: this._els['hud-combo'],
      hudComboCount: this._els['hud-combo-count'],
      hudComboFill: this._els['hud-combo-fill'],
      btnFullscreen: this._els['btn-fullscreen'],
      menuLevel: this._els['menu-level'],
      menuTitle: this._els['menu-title'],
      menuXp: this._els['menu-xp'],
      menuLevelDot: this._els['menu-level-dot'],
      menuProfileChip: this._els['menu-profile-chip'],
      btnHall: this._els['btn-hall'],
      btnShop: this._els['btn-shop'],
      hudSouvenir: this._els['hud-souvenir'],
      hudSouvenirCount: this._els['hud-souvenir-count'],
      hudLevel: this._els['hud-level'],
      hudLevelBadge: this._els['hud-level-badge'],
      hudLevelText: this._els['hud-level-text'],
      hudXpFill: this._els['hud-xp-fill'],
      hudSegment: this._els['hud-segment'],
      hudSegmentText: this._els['hud-segment-text'],
      hudCamp: this._els['hud-camp'],
      hudCampText: this._els['hud-camp-text'],
      hudBlessing: this._els['hud-blessing'],
      hudBlessingText: this._els['hud-blessing-text'],
      btnCampTalk: this._els['btn-camp-talk'],
      btnCampTalkText: this._els['btn-camp-talk-text'],
    };

    this.skillEls = {
      dash: this._els['skill-dash'],
      attack: this._els['skill-attack'],
      fire: this._els['skill-fire'],
      shield: this._els['skill-shield'],
    };
    this._advTab = 'map';
    this._evoRaf = null;
    this._evoRitualTimer = null;
    this._compRaf = null; // 6.2：伙伴展示区待机动画
    this._advCompanionId = null; // 6.2：当前展示的伙伴
    this._resultNextLevel = null;
    this.skillState = {};
    this._cache = {};

    // 视口 / 屏幕方向 / 舞台缩放 / 触屏模式统一交给 ViewportManager
    this.viewportManager = new ViewportManager({
      stage: this.els.stage,
      viewport: this.els.viewport,
      hint: this.els.rotateHint,
      continueButton: this.els.btnRotateContinue,
      onHintShown: () => {
        // 游玩中转为竖屏：自动暂停，避免玩家在遮罩后面盲跑受伤
        if (this.game && this.game.state === 'playing') this.game.pause();
      },
      onTouchChange: () => {
        this.setTouchVisible(Boolean(this.game && this.game.state === 'playing'));
        this.syncFullscreenButton();
      },
      onImmersiveChange: () => this.syncFullscreenButton(),
    });
    this.viewportManager.init();
    this.syncFullscreenButton();

    // 触屏按钮
    this.input.bindTouch(this.els.touch);

    // 首次用户手势解锁 Web Audio
    window.addEventListener('pointerdown', () => this.audio.unlock(), { passive: true });
    window.addEventListener('keydown', () => this.audio.unlock());

    this._bindEvents();

    // 初始音量
    this.audio.applySettings(this.save.settings, true);
    this.syncMuteButtons();
    this.syncSettingsControls();
    this.enterMenu();

    // 9.0 开场动画回归：全新存档、以及第一次进入 9.0 的老存档，都在首页自动播放一次（可随时按 X 跳过，之后可在首页重播）
    if (!COMBAT_ONLY && (!this.save.openingSeen || !this.save.openingSeenV2)) {
      this.game.startCinematic();
    }

    if (this.saveSystem.corrupted) {
      window.setTimeout(() => {
        if (this.game.state === 'menu') {
          this.toast('检测到存档格式异常，已安全重置为默认存档', 'warn', 3200);
        }
      }, 500);
    }
  }

  // ================================================================== 舞台与基础状态

  get isTouch() {
    return Boolean(this.viewportManager && this.viewportManager.isTouch);
  }

  _blurActive() {
    const el = document.activeElement;
    if (el && typeof el.blur === 'function' && el !== document.body) el.blur();
  }

  _hideAllOverlays() {
    this.hideDialog();
    this.els.overlayPause.classList.add('hidden');
    this.els.overlayResult.classList.add('hidden');
    this.els.overlayAdventure?.classList.add('hidden');
    this.els.overlayEnding?.classList.add('hidden');
    this._stopEvoPreview();
    this.els.overlayCinematic?.classList.add('hidden');
    this.els.overlayStory?.classList.add('hidden');
    this.els.overlayHelp.classList.add('hidden');
    this.els.overlaySettings.classList.add('hidden');
    this.els.overlayConfirm.classList.add('hidden');
    this.els.overlayItem?.classList.add('hidden');
  }

  _clearTransient() {
    this.els.zoneBanner.classList.remove('is-visible');
    if (this._bannerTimer) {
      window.clearTimeout(this._bannerTimer);
      this._bannerTimer = null;
    }
    this.els.toast.classList.remove('show', 'warn', 'success');
    if (this._toastTimer) {
      window.clearTimeout(this._toastTimer);
      this._toastTimer = null;
    }
    if (this._resultFocusTimer) {
      window.clearTimeout(this._resultFocusTimer);
      this._resultFocusTimer = null;
    }
  }

  enterMenu() {
    this._clearTransient();
    this.els.stage.dataset.screen = 'menu';
    this._hideAllOverlays();
    this.els.menu.classList.remove('hidden');
    this.els.hud.classList.add('hidden');
    this.els.touch.classList.add('hidden');
    this.els.fx.classList.remove('hit');
    this.syncHome();
    this.syncSettingsControls();
    this.syncMuteButtons();
  }

  // ================================================================== 开场动画（Cinematic）

  showCinematic() {
    const overlay = this.els.overlayCinematic;
    if (!overlay) return;
    // 动画期间隐藏首页的其他弹层，避免叠加
    this.els.overlayStory?.classList.add('hidden');
    this.els.overlayHelp.classList.add('hidden');
    this.els.overlaySettings.classList.add('hidden');
    this.els.overlayAdventure?.classList.add('hidden');
    this.els.overlayConfirm.classList.add('hidden');
    this.els.overlayItem?.classList.add('hidden');
    this._clearTransient();
    overlay.classList.remove('hidden');
    // 开场动画播放时隐藏首页面板与气泡，让 Canvas 动画完整呈现
    this.els.menu.classList.add('hidden');
    window.setTimeout(() => {
      if (!overlay.classList.contains('hidden')) {
        this.els.btnCinematicSkip?.focus({ preventScroll: true });
      }
    }, 30);
  }

  hideCinematic() {
    this.els.overlayCinematic?.classList.add('hidden');
    if (this.game && this.game.state === 'menu') this.els.menu.classList.remove('hidden');
    this._blurActive();
  }

  _finishCinematic() {
    if (this.game && typeof this.game.skipCinematic === 'function' && this.game.skipCinematic()) {
      this.audio.click();
      this.syncHome();
      return;
    }
    this.hideCinematic();
  }

  enterGameplay() {
    this._blurActive();
    this._clearTransient();
    this.hideDialog();
    this.els.stage.dataset.screen = 'playing';
    this.els.menu.classList.add('hidden');
    this._hideAllOverlays();
    this.els.hud.classList.remove('hidden');
    this.els.fx.classList.remove('hit');
    this._hudCache = {};
    this.skillState = {};
    for (const key of Object.keys(this.skillEls)) {
      if (!this.skillEls[key]) continue;
      this.skillEls[key].classList.remove('cooling', 'active');
    }
    this.els.bossBar.classList.add('hidden');
    this.syncMuteButtons();
    this.setTouchVisible(true);
  }

  setTouchVisible(visible) {
    this.els.touch.classList.toggle('hidden', !(visible && this.isTouch));
    // 8.0：离开战斗 / 暂停 / 结算时，营地交谈按钮也一并收起（恢复显示后由 updateHUD 按营地状态重新判定）
    if (!visible && this.els.btnCampTalk) {
      this.els.btnCampTalk.classList.add('hidden');
      if (this._hudCache) this._hudCache.campBtn = false;
    }
  }

  /** 6.0 手机适配：同步 HUD「全屏 / 退出全屏」按钮的文案与按下状态。 */
  syncFullscreenButton() {
    const btn = this.els?.btnFullscreen;
    if (!btn) return;
    const full = Boolean(this.viewportManager && this.viewportManager.isFullscreen && this.viewportManager.isFullscreen());
    btn.textContent = full ? '退出全屏' : '全屏';
    btn.setAttribute('aria-pressed', String(full));
    btn.classList.toggle('is-on', full);
    btn.title = full ? '退出全屏' : '全屏游玩（手机横屏更舒适）';
  }

  // ================================================================== 首页

  syncHome() {
    const save = this.save;
    const run = save.run && save.run.active ? save.run : null;
    const runPrefix =
      run && run.levelId === 'ice'
        ? '冰雪洞穴 · '
        : run && run.levelId === 'volcano'
          ? '远古火山 · '
          : run && run.levelId === 'sky'
            ? '苍穹之境 · '
            : run && run.levelId === 'genesis'
              ? '生命源境 · '
              : '';
    const runTotal = run ? (run.levelId === 'ice' ? 4 : 4) : 4;

    if (run) {
      this.els.btnContinue.disabled = false;
      this.els.continueSub.textContent = `${runPrefix}第 ${Math.min(runTotal, (run.checkpointIndex || 0) + 1)} 段 · ${run.coins || 0} 金币`;
    } else {
      this.els.btnContinue.disabled = true;
      this.els.continueSub.textContent = '暂无存档';
    }

    // 成长信息（金币钱包 / 进化阶段）
    const evo = getEvolution(save.evo || 1);
    if (this.els.menuWallet) this.els.menuWallet.textContent = String(Math.max(0, Number(save.wallet) || 0));
    if (this.els.menuEvoName) this.els.menuEvoName.textContent = evo.name;
    if (this.els.menuEvoLv) this.els.menuEvoLv.textContent = `Lv.${evo.level}`;
    if (this.els.menuEvoDot) this.els.menuEvoDot.style.background = evo.palette.body;
    // 8.0 归途：旅者等级 / 称号 / 经验条
    const prof = profileInfo(save.xp);
    if (this.els.menuLevel) this.els.menuLevel.textContent = `Lv.${prof.level}`;
    if (this.els.menuTitle) this.els.menuTitle.textContent = prof.title;
    if (this.els.menuXp) this.els.menuXp.textContent = prof.maxed ? '已满级' : `${prof.cur} / ${prof.need}`;
    if (this.els.menuLevelDot) this.els.menuLevelDot.style.setProperty('--xp', prof.progress.toFixed(2));
    if (this.els.menuProfileChip) this.els.menuProfileChip.title = `旅者 Lv.${prof.level} · ${prof.title}（${prof.titleEn}）｜经验 ${prof.xp}${prof.maxed ? '' : `（距下一级还差 ${prof.need - prof.cur}）`}；击败敌人、肃清路段、收藏纪念品与通关都会获得经验`;

    // 9.0 冒险任务板：当前目标 + 收藏进度 + 冒险日志（五关入口已移入手册「世界地图 / 关卡选择」）
    const totalCoins = save.stats?.totalCoins || 0;
    const wins = save.stats?.wins || 0;
    const best = save.best;
    const souvCount = (save.collection?.souvenirs || []).length;
    const shopCount = ownedShopItems(save).length;
    const curId = currentAdventureLevel(save);
    const curWorld = getWorldByLevel(curId) || WORLDS[0];
    const curCleared = curId ? isLevelCleared(save, curId) : false;
    const curDef = curId && getLevelDef(curId) ? getLevelDef(curId) : null;
    const clearedWorlds = WORLDS.filter((w) => w.levelId && isLevelCleared(save, w.levelId)).length;
    const readyWorlds = WORLDS.filter((w) => w.levelId).length;
    const allCleared = WORLDS.filter((w) => w.levelId).every((w) => isLevelCleared(save, w.levelId));
    let goalTitle = curWorld?.levelName || curWorld?.name || '微光森林';
    let goalEn = curWorld ? `${curWorld.en || 'VERDANTIA'} · ${curWorld.chapter || '第一章'} · ${curWorld.name || ''}`.trim() : 'VERDANTIA · 第一章 · 远古翡翠森林';
    let goalDesc = curDef?.desc || '从森林边缘出发，熟悉跳跃、冲刺与尾巴横扫。';
    let goalTag = '当前目标';
    if (allCleared) {
      goalTitle = '星程已点亮';
      goalEn = 'THE JOURNEY SHINES';
      goalDesc = '五界与终章「生命源境」都已走过一遍——可重游任意关卡刷新星级、冲击试炼 Lv.5，或把纪念堂与商店的收藏全部带回家。';
      goalTag = '旅程完成';
    } else if (curCleared) {
      goalTag = '下一站';
      goalDesc = `${curWorld?.unlock?.text ? `解锁下一界：${curWorld.unlock.text}` : '前往下一界继续旅程'}。当前关卡可随时重玩刷新星级与试炼评价。`;
    }
    const goalBadge = curCleared && !allCleared ? '已通关 · 可重玩' : allCleared ? '终章通关' : '可挑战';
    const recordLine = best
      ? `<span class="task-log-tag">冒险日志 · 最佳纪录</span><span class="task-log-main">${best.score} 分</span><span class="task-log-sub">用时 ${formatTime(best.time)} · 金币 ${best.coins} · 星星果实 ${best.fruits}/${best.fruitTotal || FRUIT_TOTAL} · ${'★'.repeat(getLevelStars(save, 'forest'))} · 试炼 Lv.${getTrialTier(save, 'forest')}</span>`
      : `<span class="task-log-tag">冒险日志</span><span class="task-log-sub">还没有通关纪录，向右出发去创造第一个吧！</span>`;
    const runLine = run
      ? `<span class="task-run"><b>进行中</b>${runPrefix || ''}第 ${Math.min(runTotal, (run.checkpointIndex || 0) + 1)} 段 · ${run.coins || 0} 金币 · 点「继续游戏」接着走</span>`
      : `<span class="task-run"><b>出发提示</b>点「开始冒险」出发；换关卡请进「世界地图」或「关卡选择」</span>`;
    this.els.homeRecord.innerHTML = `
      <div class="task-head">
        <span class="task-kicker">冒险任务 · QUEST</span>
        <span class="task-worlds" title="已通关的世界数量">已通关世界 <b>${clearedWorlds}/${readyWorlds}</b></span>
      </div>
      <div class="task-goal">
        <span class="task-goal-pin" aria-hidden="true">▸</span>
        <div class="task-goal-body">
          <div class="task-goal-top">
            <span class="task-label">${goalTag}</span>
            <strong class="task-title">${goalTitle}</strong>
            <span class="task-en">${goalEn}</span>
            <span class="task-goal-badge${curCleared ? ' is-cleared' : ''}">${goalBadge}</span>
          </div>
          <p class="task-desc">${goalDesc}</p>
          ${runLine}
        </div>
      </div>
      <div class="task-stats">
        <span class="task-stat"><em>旅者档案</em><b>旅者 Lv.${prof.level} · ${prof.title}</b></span>
        <span class="task-stat"><em>纪念品</em><b>${souvCount}/${SOUVENIRS.length}</b></span>
        <span class="task-stat"><em>商店收藏</em><b>${shopCount}/${SHOP_ITEMS.length}</b></span>
        <span class="task-stat"><em>累计金币</em><b>${totalCoins}</b></span>
        <span class="task-stat"><em>已通关</em><b>${wins} 次</b></span>
      </div>
      <div class="task-log">${recordLine}</div>
    `;
  }

  // ================================================================== HUD

  updateHUD(info) {
    if (!info) return;
    const cache = this._hudCache;
    const els = this.els;

    // 生命心
    if (cache.hp !== info.hp || cache.maxHp !== info.maxHp) {
      cache.hp = info.hp;
      cache.maxHp = info.maxHp;
      let html = '';
      for (let i = 0; i < info.maxHp; i += 1) {
        html += `<span class="heart${i < info.hp ? '' : ' empty'}" data-heart="${i}">${HEART_SVG}</span>`;
      }
      els.hudHearts.innerHTML = html;
      els.hudHearts.setAttribute('aria-label', `生命值 ${info.hp} / ${info.maxHp}`);
    }

    if (cache.coins !== info.coins) {
      cache.coins = info.coins;
      els.hudCoins.textContent = String(info.coins);
    }
    if (cache.fruits !== info.fruits || cache.fruitTotal !== info.fruitTotal) {
      cache.fruits = info.fruits;
      cache.fruitTotal = info.fruitTotal;
      els.hudFruits.textContent = `${info.fruits}/${info.fruitTotal}`;
    }
    const timeText = formatTime(info.time);
    if (cache.timeText !== timeText) {
      cache.timeText = timeText;
      els.hudTime.textContent = timeText;
    }
    const levelPrefix = (info.levelId === 'ice' || info.levelId === 'volcano' || info.levelId === 'sky' || info.levelId === 'genesis') && info.levelName ? info.levelName : '';
    const zoneText = `${levelPrefix ? `${levelPrefix} · ` : ''}${info.zoneName}`;
    if (cache.zoneName !== zoneText) {
      cache.zoneName = zoneText;
      if (els.hudZoneLevel) els.hudZoneLevel.textContent = levelPrefix;
      if (els.hudCenter) els.hudCenter.classList.toggle('has-level', Boolean(levelPrefix));
      els.hudZoneName.textContent = info.zoneName;
    }

    // 冰晶钥匙（仅冰雪洞穴显示）
    if (els.hudCrystal) {
      if (info.crystal) {
        const crystalText = `${info.crystal.have}/${info.crystal.total}`;
        if (cache.crystal !== crystalText) {
          cache.crystal = crystalText;
          els.hudCrystal.classList.remove('hidden');
          els.hudCrystal.classList.toggle('is-complete', info.crystal.have >= info.crystal.total);
          els.hudCrystalCount.textContent = crystalText;
        }
      } else if (cache.crystal !== null) {
        cache.crystal = null;
        els.hudCrystal.classList.add('hidden');
      }
    }

    // 风之羽（仅苍穹之境显示）
    if (els.hudFeather) {
      if (info.feather) {
        const featherText = `${info.feather.have}/${info.feather.total}`;
        if (cache.feather !== featherText) {
          cache.feather = featherText;
          els.hudFeather.classList.remove('hidden');
          els.hudFeather.classList.toggle('is-complete', info.feather.have >= info.feather.total);
          els.hudFeatherCount.textContent = featherText;
        }
      } else if (cache.feather !== null) {
        cache.feather = null;
        els.hudFeather.classList.add('hidden');
      }
    }

    // 8.0：纪念品收藏（全部 15 件）
    if (els.hudSouvenir) {
      const souv = info.souvenirs || { have: 0, total: SOUVENIRS.length };
      const souvText = `${souv.have}/${souv.total}`;
      if (cache.souvenir !== souvText) {
        cache.souvenir = souvText;
        els.hudSouvenirCount.textContent = souvText;
        els.hudSouvenir.classList.toggle('is-complete', souv.have >= souv.total);
        els.hudSouvenir.title = `纪念品收藏 ${souv.have}/${souv.total}：沿途拾取的纪念品会永久收录进冒险手册的纪念堂`;
      }
    }

    // 8.0：旅者等级与经验（击败敌人 / 肃清路段 / 纪念品 / 通关都会累积）
    if (els.hudLevel) {
      const pf = info.profile || profileInfo(0);
      const lvText = `Lv.${pf.level} · ${pf.title}`;
      const profKey = `${pf.level}|${pf.title}|${pf.cur}|${pf.need}|${pf.maxed}`;
      if (cache.profileKey !== profKey) {
        cache.profileKey = profKey;
        if (els.hudLevelBadge) els.hudLevelBadge.textContent = `Lv.${pf.level}`;
        if (els.hudLevelText) els.hudLevelText.textContent = pf.title;
        if (els.hudXpFill) els.hudXpFill.style.transform = `scaleX(${pf.maxed ? 1 : pf.progress.toFixed(2)})`;
        els.hudLevel.title = `旅者 ${lvText}｜经验 ${pf.cur}/${pf.need}${pf.maxed ? '（已满级）' : ''}`;
        els.hudLevel.setAttribute('aria-label', `旅者等级 ${pf.level} ${pf.title}，经验 ${pf.cur}/${pf.need}`);
      }
    }

    // 技能冷却（护盾仅进化 Lv.3 后显示）
    const shieldEl = this.skillEls.shield;
    if (shieldEl) {
      const unlocked = Boolean(info.shield && info.shield.unlocked);
      if (cache.shieldUnlocked !== unlocked) {
        cache.shieldUnlocked = unlocked;
        shieldEl.classList.toggle('hidden', !unlocked);
      }
    }
    for (const key of ['dash', 'attack', 'fire', 'shield']) {
      const el = this.skillEls[key];
      const st = info[key];
      if (!el || !st) continue;
      if (key === 'shield' && !st.unlocked) continue;
      const cooling = st.cd > 0.03;
      const active = Boolean(st.active);
      const ratio = cooling ? clamp(1 - st.cd / st.max, 0, 1) : 1;
      const stateKey = active ? 'active' : cooling ? 'cooling' : 'ready';
      const text = active ? (key === 'shield' ? '展开' : '发动') : cooling ? `${Math.max(0, st.cd).toFixed(1)}s` : '就绪';
      const prev = this.skillState[key] || {};
      if (prev.stateKey !== stateKey) {
        el.classList.toggle('cooling', stateKey === 'cooling');
        el.classList.toggle('active', stateKey === 'active');
        this.skillState[key] = { ...prev, stateKey };
      }
      if (prev.text !== text) {
        const stateEl = el.querySelector('.skill-state');
        if (stateEl) stateEl.textContent = text;
        this.skillState[key] = { ...(this.skillState[key] || {}), text };
      }
      const bar = el.querySelector('.skill-bar');
      const scaleText = ratio.toFixed(2);
      if (bar && prev.scale !== scaleText) {
        bar.style.transform = `scaleX(${scaleText})`;
        this.skillState[key] = { ...(this.skillState[key] || {}), scale: scaleText };
      }
    }

    // Boss 血条（6.2：Boss 交战时给 HUD 挂上 has-boss，隐藏底部键位提示等次要信息）
    els.hudCenter?.classList.toggle('has-boss', Boolean(info.boss));
    els.hud?.classList.toggle('has-boss', Boolean(info.boss));
    if (info.boss) {
      if (cache.bossVisible !== true) {
        cache.bossVisible = true;
        els.bossBar.classList.remove('hidden');
      }
      const pct = `${clamp((info.boss.hp / info.boss.maxHp) * 100, 0, 100).toFixed(1)}%`;
      if (cache.bossPct !== pct) {
        cache.bossPct = pct;
        els.bossFill.style.width = pct;
      }
      const hpText = `${Math.max(0, info.boss.hp)} / ${info.boss.maxHp}`;
      if (cache.bossHpText !== hpText) {
        cache.bossHpText = hpText;
        els.bossHpText.textContent = hpText;
      }
      if (cache.bossName !== info.boss.name) {
        cache.bossName = info.boss.name;
        els.bossName.textContent = info.boss.name;
      }
    } else if (cache.bossVisible !== false) {
      cache.bossVisible = false;
      els.bossBar.classList.add('hidden');
    }

    // 6.0 试炼徽章（已通关的关卡再次挑战时显示「试炼 Lv.n」）
    const trial = Math.max(0, Number(info.trial) || 0);
    if (els.hudTrial && cache.trial !== trial) {
      cache.trial = trial;
      els.hudTrial.classList.toggle('hidden', trial <= 0);
      els.hudCenter?.classList.toggle('has-trial', trial > 0);
      if (trial > 0) {
        if (els.hudTrialText) els.hudTrialText.textContent = `试炼 Lv.${trial}`;
        const totalMul = Number(info.trialHpMul) > 0 ? Number(info.trialHpMul) : tierHpMul(trial);
        const hpMul = totalMul.toFixed(2).replace(/\.?0+$/, '');
        const bonus = Math.round((tierRewardMul(trial) - 1) * 100);
        els.hudTrial.title = `试炼 Lv.${trial}：敌人与守护者生命 ×${hpMul}，通关奖励 +${bonus}%`;
        els.hudTrial.setAttribute('aria-label', `试炼难度 Lv.${trial}，敌人生命 ×${hpMul}，通关奖励 +${bonus}%`);
      }
    }

    // 6.0 连击计数（2.4 秒内连续命中累计；≥2 连击时显示）
    const combo = info.combo || { count: 0, timer: 0, best: 0 };
    const comboCount = Math.max(0, Number(combo.count) || 0);
    const comboOn = comboCount >= 2;
    if (els.hudCombo && cache.comboOn !== comboOn) {
      cache.comboOn = comboOn;
      els.hudCombo.classList.toggle('hidden', !comboOn);
      els.hudCombo.classList.toggle('is-hot', comboOn && comboCount >= 10);
    }
    if (els.hudCombo && comboOn) {
      if (cache.comboCount !== comboCount) {
        cache.comboCount = comboCount;
        if (els.hudComboCount) els.hudComboCount.textContent = `×${comboCount}`;
        els.hudCombo.classList.toggle('is-hot', comboCount >= 10);
        els.hudCombo.dataset.count = String(comboCount);
      }
      const ratio = Math.max(0, Math.min(1, (Number(combo.timer) || 0) / 2.4)).toFixed(2);
      if (cache.comboRatio !== ratio) {
        cache.comboRatio = ratio;
        if (els.hudComboFill) els.hudComboFill.style.transform = `scaleX(${ratio})`;
      }
    } else if (els.hudCombo) {
      cache.comboCount = 0;
    }

    // 6.0 对话阶段提示（剧情对话播放中：敌人 / 机关停手，计时暂停）
    // 6.1：对话阶段仍冻结战斗并给舞台 / HUD 加 is-dialog-phase（连击条隐藏、技能栏变暗），
    //     但不再显示「对话阶段 · 敌人停手」徽章——对话框本身就是贴底单行字幕，不占视野。
    const dialogPhase = Boolean(info.dialogPhase);
    if (cache.dialogPhase !== dialogPhase) {
      cache.dialogPhase = dialogPhase;
      els.hud?.classList.toggle('is-dialog-phase', dialogPhase);
      els.stage?.classList.toggle('is-dialog-phase', dialogPhase);
    }

    // 8.0 路段提示（当前路段 · 威胁星级 · 是否肃清；不封锁走位）
    const seg = info.segment || null;
    if (els.hudSegment) {
      const segText = seg
        ? `路段 ${seg.index}/${seg.total} · ${seg.name} · ${'★'.repeat(seg.tier)}${'☆'.repeat(Math.max(0, 5 - seg.tier))}${seg.cleared ? ' · 已肃清' : seg.alive > 0 ? ` · 剩余 ${seg.alive}` : ''}`
        : '';
      if (cache.segmentText !== segText) {
        cache.segmentText = segText;
        els.hudSegment.classList.toggle('hidden', !seg);
        els.hudSegment.classList.toggle('is-cleared', Boolean(seg && seg.cleared));
        els.hudSegment.classList.toggle('is-hot', Boolean(seg && seg.alive > 0));
        if (els.hudSegmentText) els.hudSegmentText.textContent = segText;
        if (seg) els.hudSegment.title = `路段 ${seg.index}/${seg.total}「${seg.name}」威胁 ${seg.tier}/5：踏入即开战，不封锁走位；肃清后获得金币与经验`;
      }
    }

    // 8.0 营地提示（站上营地平台并靠近伙伴时显示）
    const camp = info.camp || null;
    if (els.hudCamp) {
      const partner = camp ? COMPANIONS.find((c) => c.id === camp.partnerId) : null;
      const partnerName = partner?.name || '伙伴';
      const nearCamp = Boolean(camp && camp.near);
      const campText = nearCamp ? `营地 · ${camp.met ? '按 E 与' + partnerName + '交谈' : '按 E 和' + partnerName + '打招呼'}` : '';
      if (cache.campText !== campText) {
        cache.campText = campText;
        els.hudCamp.classList.toggle('hidden', !nearCamp);
        if (els.hudCampText) els.hudCampText.textContent = campText;
      }
      if (els.btnCampTalk) {
        const showBtn = Boolean(nearCamp && this.isTouch);
        if (cache.campBtn !== showBtn) {
          cache.campBtn = showBtn;
          els.btnCampTalk.classList.toggle('hidden', !showBtn);
        }
        if (nearCamp && els.btnCampTalkText) {
          els.btnCampTalkText.textContent = camp.met ? `与${partnerName}交谈` : `和${partnerName}打招呼`;
        }
      }
    }

    // 9.1 营地祝福（与营地伙伴互动后本关生效；显示「祝福名 · 伙伴名」与说明提示）
    const blessing = info.blessing || null;
    if (els.hudBlessing) {
      const blessingText = blessing ? `${blessing.name} · ${blessing.partnerName}` : '';
      if (cache.blessingText !== blessingText) {
        cache.blessingText = blessingText;
        els.hudBlessing.classList.toggle('hidden', !blessing);
        if (els.hudBlessingText) els.hudBlessingText.textContent = blessingText;
        if (blessing) {
          els.hudBlessing.title = `营地祝福「${blessing.name}」（${blessing.partnerName}）：${blessing.desc}`;
          els.hudBlessing.setAttribute('aria-label', `营地祝福 ${blessing.name} · ${blessing.partnerName}`);
        }
      }
    }

    // 7.0 遭遇战提示（进行中显示：第 n/m 波 · 名称 · 剩余敌人；8.0 已停用）
    const arena = info.arena || null;
    if (els.hudArena) {
      const arenaText = arena
        ? (arena.state === 'telegraph'
            ? `遭遇战 · 来袭预警 · ${arena.name}`
            : `遭遇战 ${arena.wave}/${arena.waves} · ${arena.name}${arena.alive > 0 ? ` · 剩余 ${arena.alive}` : ''}`)
        : '';
      if (cache.arenaText !== arenaText) {
        cache.arenaText = arenaText;
        els.hudArena.classList.toggle('hidden', !arena);
        els.hudArena.classList.toggle('is-telegraph', Boolean(arena && arena.state === 'telegraph'));
        if (els.hudArenaText) els.hudArenaText.textContent = arenaText;
      }
    }
  }

  // ================================================================== 提示与横幅

  showZoneBanner(region, initial = false) {
    if (!region) return;
    this.els.zoneBannerEn.textContent = region.en || '';
    this.els.zoneBannerName.textContent = region.name || '';
    this.els.zoneBannerDesc.textContent = region.desc || '';
    this.els.zoneBanner.classList.remove('is-visible');
    // 强制重排以重新触发入场动画
    void this.els.zoneBanner.offsetWidth;
    this.els.zoneBanner.classList.add('is-visible');
    if (this._bannerTimer) window.clearTimeout(this._bannerTimer);
    this._bannerTimer = window.setTimeout(() => {
      this.els.zoneBanner.classList.remove('is-visible');
      this._bannerTimer = null;
    }, initial ? 2300 : 2100);
  }

  toast(text, type = 'info', duration = 1800) {
    if (!text) return;
    const el = this.els.toast;
    el.textContent = text;
    el.classList.remove('show', 'warn', 'success');
    if (type === 'warn' || type === 'success') el.classList.add(type);
    void el.offsetWidth;
    el.classList.add('show');
    if (this._toastTimer) window.clearTimeout(this._toastTimer);
    this._toastTimer = window.setTimeout(() => {
      el.classList.remove('show');
      this._toastTimer = null;
    }, duration);
  }

  flashDamage() {
    const el = this.els.fx;
    el.classList.remove('hit');
    void el.offsetWidth;
    el.classList.add('hit');
  }

  // ================================================================== 暂停

  showPause() {
    this._clearTransient();
    this.hideDialog();
    this.els.stage.dataset.screen = 'paused';
    this.els.touch.classList.add('hidden');
    // 8.0：暂停时同时收起营地交谈按钮，避免它浮在暂停面板上
    if (this.els.btnCampTalk) {
      this.els.btnCampTalk.classList.add('hidden');
      if (this._hudCache) this._hudCache.campBtn = false;
    }
    this.els.overlayPause.classList.remove('hidden');
    window.setTimeout(() => {
      if (!this.els.overlayPause.classList.contains('hidden')) {
        this.els.btnResume.focus({ preventScroll: true });
      }
    }, 30);
  }

  hidePause() {
    this.els.overlayPause.classList.add('hidden');
    this.els.stage.dataset.screen = 'playing';
    this._blurActive();
    this.setTouchVisible(true);
  }

  // ================================================================== 5.0 心声回响：对话框

  /**
   * 显示一行对话（非阻塞：游戏世界继续运行，按 E 或点击对话框可立即推进）。
   * info: { key, name, role, color, glow, kind, glyph, text, index, total, dialogId, title, category }
   */
  showDialogLine(info) {
    const wrap = this.els.dialog;
    const box = this.els.dialogBox;
    if (!wrap || !box || !info) return;
    wrap.classList.remove('hidden');
    wrap.dataset.speaker = info.key || 'narrator';
    wrap.dataset.kind = info.kind || 'narrator';
    wrap.dataset.dialogId = info.dialogId || '';
    wrap.dataset.category = info.category || 'story';
    wrap.style.setProperty('--d-color', info.color || '#ffd166');
    wrap.style.setProperty('--d-glow', info.glow || '#fff0b8');
    if (this.els.dialogName) this.els.dialogName.textContent = info.name || '旁白';
    if (this.els.dialogRole) this.els.dialogRole.textContent = info.role || '';
    if (this.els.dialogText) this.els.dialogText.textContent = info.text || '';
    if (this.els.dialogProgress) this.els.dialogProgress.textContent = `${(info.index ?? 0) + 1} / ${info.total ?? 1}`;
    if (this.els.dialogNext) this.els.dialogNext.textContent = (info.index ?? 0) < (info.total ?? 1) - 1 ? '继续 ▸' : '好的 ✓';
    // 6.0 / 6.1：处于「对话阶段」的对话（剧情 / 相遇 / 守护者）显示「跳过本段」小按钮；
    // 区域见闻（lore，自动播放）与瞬时鼓励台词不冻结战斗，不显示跳过按钮；字幕显示时隐藏底部键位提示
    const storyPhase = info.phase !== undefined ? Boolean(info.phase) : !info.transient;
    this.els.dialogSkip?.classList.toggle('hidden', !storyPhase);
    this.els.hud?.classList.add('has-dialog');
    box.classList.remove('is-in');
    void box.offsetWidth;
    box.classList.add('is-in');
    this._drawDialogAvatar(info);
  }

  hideDialog() {
    const wrap = this.els?.dialog;
    if (!wrap) return;
    wrap.classList.add('hidden');
    delete wrap.dataset.dialogId;
    delete wrap.dataset.speaker;
    this.els.dialogSkip?.classList.add('hidden');
    this.els.hud?.classList.remove('has-dialog');
    if (this.els.dialogName) this.els.dialogName.textContent = '';
    if (this.els.dialogText) this.els.dialogText.textContent = '';
    if (this.els.dialogProgress) this.els.dialogProgress.textContent = '';
  }

  /** 对话框头像：伙伴与豆豆用像素画；守护者与旁白用印章式字形。 */
  _drawDialogAvatar(info) {
    const canvas = this.els.dialogAvatar;
    const glyph = this.els.dialogGlyph;
    const wrap = this.els.dialogAvatarWrap;
    if (!canvas || !wrap) return;
    const kind = info.kind || 'narrator';
    const pixelDraw = kind === 'companion' || kind === 'dino';
    wrap.classList.toggle('is-glyph', !pixelDraw);
    if (!pixelDraw) {
      if (glyph) glyph.textContent = info.glyph || '✦';
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    if (kind === 'companion') {
      drawCompanion(ctx, info.key, 32, 54, 0.65, 1, 2, { phase: 0 });
    } else {
      drawDino(ctx, 32, 60, { p: 2, facing: 1, state: 'idle', time: 0.4, evo: Number(this.save?.evo) || 1 });
    }
  }

  // ================================================================== 结算

  showResult(result) {
    if (!result) return;
    this._clearTransient();
    this._blurActive();
    this.els.hud.classList.add('hidden');
    this.els.touch.classList.add('hidden');
    this.els.fx.classList.remove('hit');
    this.els.overlayPause.classList.add('hidden');
    this.els.overlayAdventure?.classList.add('hidden');
    this._stopEvoPreview();
    this.els.bossBar.classList.add('hidden');

    const panel = this.els.resultPanel;
    const won = Boolean(result.won);
    const isIce = result.levelId === 'ice';
    const isVolcano = result.levelId === 'volcano';
    const isSky = result.levelId === 'sky';
    const isGenesis = result.levelId === 'genesis';
    panel.classList.toggle('is-win', won);
    panel.classList.toggle('is-lose', !won);
    panel.classList.toggle('is-finale', Boolean(won && isGenesis));
    panel.classList.toggle('has-next', Boolean(won && result.nextUnlocked && result.nextLevelId));
    panel.classList.toggle('has-companion', Boolean(won && result.companion && result.companion.joined));

    this._resultNextLevel = won && result.nextUnlocked && result.nextLevelId ? result.nextLevelId : null;

    if (won) {
      const iceDesc = result.chestOpened
        ? '小恐龙豆豆用冰晶钥匙解开了晶柱结界，击败冰霜巨兽，穿过霜之门，还顺手找到了隐藏宝箱！'
        : '小恐龙豆豆用冰晶钥匙解开了晶柱结界，击败冰霜巨兽，穿过霜之门，霜语冰窟重现光芒。';
      const volcanoDesc = result.chestOpened
        ? '小恐龙豆豆顶着烈焰与落石穿过熔心山口，击败了熔岩巨龙，穿过熔心之门，还顺手找到了隐藏宝箱！'
        : '小恐龙豆豆顶着烈焰与落石穿过熔心山口，击败了熔岩巨龙，穿过熔心之门，远古火山重归平静。';
      const skyDesc = result.chestOpened
        ? '小恐龙豆豆乘着气流穿过云海与漂浮群岛，在苍穹遗迹击败了苍穹巨鹏，穿过天空圣境之门，四力重新相连，还顺手找到了隐藏宝箱！'
        : '小恐龙豆豆乘着气流穿过云海与漂浮群岛，在苍穹遗迹击败了苍穹巨鹏，穿过天空圣境之门，四力重新相连，初生纪元的天空重现晴朗。';
      // 8.0 归途：终章结算——连续击败三位守护者（回响守卫 · 寂影 → 枯蚀使徒 · 黯潮 → 枯寂 · THE WITHERING）
      const genesisDesc = result.chestOpened
        ? '小恐龙豆豆带着营地伙伴的祝福穿过寂静回廊与回响之径，在生命源核前连续击败回响守卫 · 寂影、枯蚀使徒 · 黯潮与枯寂 · THE WITHERING 三位守护者，穿过新生之门，让四力重归循环，还顺手找到了隐藏宝箱！'
        : '小恐龙豆豆带着营地伙伴的祝福穿过寂静回廊与回响之径，在生命源核前连续击败回响守卫 · 寂影、枯蚀使徒 · 黯潮与枯寂 · THE WITHERING 三位守护者，穿过新生之门，让四力重归循环——生命完成了最伟大的进化。';
      this.els.resultKicker.textContent = isIce || isVolcano || isSky || isGenesis ? (isGenesis ? 'FINALE CLEAR' : 'STAGE CLEAR') : 'ADVENTURE COMPLETE';
      this.els.resultTitle.textContent = isGenesis ? '终章通关！' : isSky ? '天空通关！' : isVolcano ? '火山通关！' : isIce ? '洞穴通关！' : '冒险成功！';
      this.els.resultDesc.textContent = isGenesis
        ? genesisDesc
        : isSky
        ? skyDesc
        : isVolcano
          ? volcanoDesc
          : isIce
            ? iceDesc
            : result.chestOpened
              ? '小恐龙豆豆抵达了森林之门，还顺手找到了隐藏宝箱！'
              : '小恐龙豆豆抵达了传说中的森林之门，微光森林恢复了平静。';

      // 星级与达成条件
      const stars = Math.max(1, Math.min(3, Number(result.stars) || 1));
      const detail = result.starDetail || { clear: true, fruits: false, time: false };
      this.els.resultStars.innerHTML = `
        <div class="stars-row" aria-label="通关星级 ${stars} / 3">
          ${[1, 2, 3].map((i) => `<span class="star ${i <= stars ? 'is-on' : ''}">★</span>`).join('')}
        </div>
        <div class="stars-detail">
          <span class="${detail.clear !== false ? 'ok' : ''}">通关</span>
          <span class="${detail.fruits ? 'ok' : ''}">集齐果实 ${result.fruits}/${result.fruitTotal}</span>
          <span class="${detail.time ? 'ok' : ''}">限时 ${formatTime(result.parTime || 120)} 内</span>
        </div>
      `;

      const prof = result.profile || profileInfo(this.save.xp);
      const xpGain = Number(result.xpGained) || 0;
      this.els.resultStats.innerHTML = `
        <div class="result-stat"><span class="stat-label">金币</span><span class="stat-value">${result.coins}</span></div>
        <div class="result-stat is-highlight"><span class="stat-label">星星果实</span><span class="stat-value">${result.fruits}<small> / ${result.fruitTotal}</small></span></div>
        <div class="result-stat"><span class="stat-label">旅者经验</span><span class="stat-value">+${xpGain}</span></div>
        <div class="result-stat"><span class="stat-label">纪念品</span><span class="stat-value">${result.souvenirs ?? 0}<small> / ${SOUVENIRS.length}</small></span></div>
        <div class="result-stat"><span class="stat-label">通关时间</span><span class="stat-value">${formatTime(result.time)}</span></div>
      `;
      const rewardParts = [`通关 +${result.clearBonus ?? 0}`, `星级 +${result.starBonus ?? 0}`];
      if (result.firstClearBonus) rewardParts.push(`首通 +${result.firstClearBonus}`);
      if (result.trialBonus) rewardParts.push(`试炼 Lv.${result.trialTier} +${result.trialBonus}`);
      this.els.resultScore.innerHTML = `
        <span>${isIce || isVolcano || isSky || isGenesis ? '本关得分' : '总得分'}</span><strong>${result.score}</strong>
        ${result.isNewBest
          ? '<span class="new-record">NEW RECORD</span>'
          : `<span>历史最佳 ${result.bestScore}</span>`}
        <span>时间奖励 +${result.timeBonus ?? 0}</span>
        <span class="score-reward">金币奖励 +${result.rewardTotal ?? 0}（${rewardParts.join(' · ')}）· 钱包 ${result.wallet ?? 0}</span>
        <span class="score-xp${result.leveledUp ? ' is-up' : ''}">旅者 Lv.${prof.level} · ${prof.title}${result.leveledUp ? '  ' + '升级！' : ''} · 经验 ${prof.maxed ? '已满级' : `${prof.cur}/${prof.need}`} · 肃清路段 ${result.segmentsCleared ?? 0} 段${isGenesis ? ` · 守护者 ${result.bossTier ?? 3}/3` : ''}</span>
      `;
      this.els.btnResultRetry.textContent = '重新挑战';
      this.els.btnResultHome.textContent = '返回首页';

      // 解锁与徽章提示
      const badgeNames = (result.badgesEarned || [])
        .map((id) => BADGES.find((b) => b.id === id)?.name)
        .filter(Boolean);
      const badgeHtml = badgeNames.length
        ? `<div class="result-badges">获得徽章：${badgeNames.join('、')}</div>`
        : '';
      let unlockMain = '';
      if (result.nextUnlocked && result.nextLevelId) {
        const nextDef = getLevelDef(result.nextLevelId);
        const world = getWorldByLevel(result.nextLevelId);
        unlockMain = `<div class="unlock-main"><span class="unlock-badge">新关卡解锁</span>${world?.chapter || ''}「${nextDef.name}」已开放！</div>`;
      } else if (isGenesis) {
        unlockMain = '<div class="unlock-main"><span class="unlock-badge is-gold">五章通关</span>微光森林 · 冰雪洞穴 · 远古火山 · 苍穹之境 · 生命源境全部通关，四力与归寂重归循环，生命完成了最伟大的进化</div>';
      } else if (isSky) {
        unlockMain = '<div class="unlock-main"><span class="unlock-badge is-soft">四章通关</span>微光森林 · 冰雪洞穴 · 远古火山 · 苍穹之境全部通关，四力重新连接，生命循环再次流动；终章「生命源境」已开启</div>';
      } else if (isVolcano) {
        unlockMain = '<div class="unlock-main"><span class="unlock-badge is-soft">三章通关</span>微光森林 · 冰雪洞穴 · 远古火山全部通关，可重玩本关刷新星级与最佳成绩</div>';
      } else if (isIce) {
        unlockMain = '<div class="unlock-main"><span class="unlock-badge is-soft">旅程继续</span>第三章「远古火山」已开放，可从世界地图或关卡选择进入</div>';
      } else {
        unlockMain = '<div class="unlock-main"><span class="unlock-badge is-soft">已通关</span>可重玩本关刷新星级与最佳成绩</div>';
      }
      this.els.resultUnlock.innerHTML = `${unlockMain}<div class="unlock-note">本次拾取 ${result.coins} 金币已计入钱包 · 当前钱包 ${result.wallet ?? 0} · 纪念品收藏 ${result.souvenirs ?? 0}/${SOUVENIRS.length}（可在「纪念堂 / 纪念商店」查看）</div>${badgeHtml}`;
      // 5.0 心声回响：新伙伴加入时，让它在结算单上说第一句话（小传 + 口头禅 + 同行说明）
      if (this.els.resultCompanion) {
        const comp = result.companion;
        if (comp && comp.joined) {
          this.els.resultCompanion.className = 'result-companion';
          this.els.resultCompanion.dataset.companion = comp.id || '';
          this.els.resultCompanion.innerHTML = `
            <span class="result-companion-orb" style="--c:${comp.color || '#63cf5c'}" aria-hidden="true"></span>
            <div class="result-companion-body">
              <div class="result-companion-head"><span class="unlock-badge">新伙伴加入</span><strong>${comp.name} <small>${comp.en} · ${comp.title || ''}</small></strong><em>${comp.force || ''}</em></div>
              <p class="result-companion-quote">“${comp.quote || ''}”</p>
              <span class="result-companion-note">已加入队伍${comp.inParty ? '并安排同行' : '（可在「伙伴」手册调整同行）'} · 每次出发最多带 ${PARTY_LIMIT} 位伙伴同行</span>
            </div>`;
        } else {
          this.els.resultCompanion.className = 'result-companion hidden';
          this.els.resultCompanion.innerHTML = '';
          delete this.els.resultCompanion.dataset.companion;
        }
      }
    } else {
      this.els.resultKicker.textContent = 'ADVENTURE FAILED';
      this.els.resultTitle.textContent = '游戏结束';
      this.els.resultDesc.textContent = `小恐龙豆豆在${result.zoneName || '森林'}倒下了……别灰心，调整节奏再试一次吧！`;
      this.els.resultStars.innerHTML = '';
      this.els.resultStats.innerHTML = `
        <div class="result-stat"><span class="stat-label">本次金币</span><span class="stat-value">${result.coins}</span></div>
        <div class="result-stat"><span class="stat-label">星星果实</span><span class="stat-value">${result.fruits}<small> / ${result.fruitTotal}</small></span></div>
        <div class="result-stat"><span class="stat-label">冒险时间</span><span class="stat-value">${formatTime(result.time)}</span></div>
      `;
      this.els.resultScore.innerHTML = `
        <span>本次冒险止步于</span><span class="result-zone">${result.zoneName || '微光森林'}</span>
        <span>下一次一定能走得更远！</span>
      `;
      this.els.resultUnlock.innerHTML = `<div class="unlock-note">本次拾取的金币 +${result.walletGained ?? result.coins ?? 0} 已存入钱包（当前 ${this.save.wallet ?? 0}）</div>`;
      if (this.els.resultCompanion) {
        this.els.resultCompanion.className = 'result-companion hidden';
        this.els.resultCompanion.innerHTML = '';
      }
      this.els.btnResultRetry.textContent = '重新挑战';
      this.els.btnResultHome.textContent = '返回主菜单';
    }

    // 继续冒险按钮：仅当下一关已解锁时出现
    if (this.els.btnResultNext) {
      const showNext = Boolean(this._resultNextLevel);
      this.els.btnResultNext.classList.toggle('hidden', !showNext);
      if (showNext) this.els.btnResultNext.textContent = '继续冒险';
    }

    this.els.stage.dataset.screen = 'result';
    this.els.overlayResult.classList.remove('hidden');
    if (this._resultFocusTimer) window.clearTimeout(this._resultFocusTimer);
    this._resultFocusTimer = window.setTimeout(() => {
      if (!this.els.overlayResult.classList.contains('hidden')) {
        const target = this.els.btnResultNext && !this.els.btnResultNext.classList.contains('hidden') ? this.els.btnResultNext : this.els.btnResultRetry;
        target.focus({ preventScroll: true });
      }
      this._resultFocusTimer = null;
    }, 60);

    // 4.0 终章通关：在结算界面之上呈现「归寂回响」结局画面（7.0 纯战斗：终章直接进结算，无结局剧情）
    if (won && isGenesis && !COMBAT_ONLY) {
      window.setTimeout(() => {
        if (this.game.state === 'result' && this.game.resultType === 'win' && this.game.levelId === 'genesis') {
          this.showEnding();
        }
      }, 520);
    }
  }

  // ================================================================== 终章结局（4.0）

  /** 显示终章结局画面：四位伙伴与豆豆一起迎来了生命最伟大的进化。 */
  showEnding() {
    if (COMBAT_ONLY) return;
    if (!this.els.overlayEnding) return;
    this.els.overlayResult?.classList.add('hidden');
    this.els.stage.dataset.screen = 'ending';
    const ownedList = joinedCompanionIds(this.save);
    const owned = new Set(ownedList);
    if (this.els.endingCompanions) {
      this.els.endingCompanions.innerHTML = COMPANIONS.map((c) => {
        const joined = owned.has(c.id);
        return `<span class="ending-companion ${joined ? 'is-joined' : ''}" style="--c:${c.color}" title="${joined ? '已同行' : '未相遇'}"><i>${c.name}</i><small>${c.en}</small></span>`;
      }).join('');
    }
    // 5.0 心声回响：结局里补上每位同行伙伴的「后来」，以及整个初生纪元的落点
    if (this.els.endingEpilogue) {
      const items = COMPANIONS.filter((c) => owned.has(c.id))
        .map(
          (c) =>
            `<div class="ending-epilogue-item" data-companion="${c.id}" style="--c:${c.color}"><span class="ending-epilogue-orb" aria-hidden="true"></span><p><b>${c.name}</b>${COMPANION_EPILOGUES[c.id] || ''}</p></div>`
        )
        .join('');
      this.els.endingEpilogue.innerHTML = `${items}<p class="ending-final">${ENDING_FINAL_LINE}</p>`;
    }
    this.els.overlayEnding.classList.remove('hidden');
    this.audio.ending?.();
    window.setTimeout(() => {
      if (!this.els.overlayEnding.classList.contains('hidden')) {
        this.els.btnEndingHome?.focus({ preventScroll: true });
      }
    }, 80);
  }

  /** 关闭结局画面并记录 endingSeen（之后可在收藏页回看）。 */
  hideEnding() {
    this.els.overlayEnding?.classList.add('hidden');
    this.save.endingSeen = true;
    this.saveSystem.save(this.save);
  }

  // ================================================================== 音量与设置

  syncMuteButtons() {
    const muted = Boolean(this.save.settings.muted);
    this.els.btnMute.textContent = muted ? '音效 关' : '音效 开';
    this.els.btnMute.classList.toggle('is-muted', muted);
    this.els.btnMute.setAttribute('aria-pressed', String(muted));
    this.els.setMuted.checked = muted;
  }

  syncSettingsControls() {
    const s = this.save.settings;
    const sfx = Math.round(clamp(s.sfx, 0, 1) * 100);
    const music = Math.round(clamp(s.music, 0, 1) * 100);
    this.els.setSfx.value = String(sfx);
    this.els.setMusic.value = String(music);
    this.els.setSfxVal.textContent = `${sfx}%`;
    this.els.setMusicVal.textContent = `${music}%`;
    this.els.setMuted.checked = Boolean(s.muted);
  }

  _commitSettings() {
    this.saveSystem.save(this.save);
    this.audio.applySettings(this.save.settings);
  }

  // ================================================================== 事件绑定

  _bindEvents() {
    const els = this.els;

    // 首页
    els.btnStart.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.click();
      // 首次开始冒险：先看一段世界观故事简介，再进入当前应挑战的关卡（7.0 纯战斗：无剧情弹窗，直接开战）
      if (!COMBAT_ONLY && !this.save.storySeen) {
        this.openStory(true);
        return;
      }
      // 连续冒险：从当前应挑战的关卡开始（未通关森林 → 森林；已通关森林 → 冰雪洞穴；已通关冰洞 → 远古火山）
      this.game.newGame(currentAdventureLevel(this.save));
    });
    els.btnContinue.addEventListener('click', () => {
      if (els.btnContinue.disabled) return;
      this.audio.unlock();
      this.audio.click();
      this.game.continueGame();
    });
    // 关卡入口：直接进入对应关卡的新一局（森林 / 冰雪洞穴）
    els.btnLevelForest?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.click();
      this.game.newGame('forest');
    });
    els.btnLevelIce?.addEventListener('click', () => {
      this.audio.unlock();
      if (!isLevelUnlocked(this.save, 'ice')) {
        const world = getWorldByLevel('ice');
        this.audio.click();
        this.toast(`冰雪洞穴尚未解锁：${world?.unlock?.text || '先通关微光森林'}`, 'warn', 2400);
        this.openAdventure('map');
        return;
      }
      this.audio.click();
      this.game.newGame('ice');
    });
    els.btnLevelVolcano?.addEventListener('click', () => {
      this.audio.unlock();
      if (!isLevelUnlocked(this.save, 'volcano')) {
        const world = getWorldByLevel('volcano');
        this.audio.click();
        this.toast(`远古火山尚未解锁：${world?.unlock?.text || '先通关冰雪洞穴'}`, 'warn', 2400);
        this.openAdventure('map');
        return;
      }
      this.audio.click();
      this.game.newGame('volcano');
    });
    els.btnLevelSky?.addEventListener('click', () => {
      this.audio.unlock();
      if (!isLevelUnlocked(this.save, 'sky')) {
        const world = getWorldByLevel('sky');
        this.audio.click();
        this.toast(`苍穹之境尚未解锁：${world?.unlock?.text || '先通关远古火山'}`, 'warn', 2400);
        this.openAdventure('map');
        return;
      }
      this.audio.click();
      this.game.newGame('sky');
    });
    // 4.0 终章「生命源境」入口：通关苍穹之境后解锁
    els.btnLevelGenesis?.addEventListener('click', () => {
      this.audio.unlock();
      if (!isLevelUnlocked(this.save, 'genesis')) {
        const world = getWorldByLevel('genesis');
        this.audio.click();
        this.toast(`生命源境尚未解锁：${world?.unlock?.text || '通关苍穹之境后解锁'}`, 'warn', 2400);
        this.openAdventure('map');
        return;
      }
      this.audio.click();
      this.game.newGame('genesis');
    });
    // 4.0 终章结局：回到首页 / 重游终章
    els.btnEndingHome?.addEventListener('click', () => {
      this.audio.click();
      this.hideEnding();
      this.game.returnToHome();
    });
    els.btnEndingExplore?.addEventListener('click', () => {
      this.audio.click();
      this.hideEnding();
      this.game.restart();
    });
    // 开场动画：跳过按钮 / 点击画面任意处
    els.btnCinematicSkip?.addEventListener('click', (event) => {
      event.stopPropagation();
      this._finishCinematic();
    });
    els.overlayCinematic?.addEventListener('click', () => {
      this._finishCinematic();
    });
    // 设置：重播开场动画
    els.btnReplayCinematic?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.click();
      els.overlayConfirm.classList.add('hidden');
      els.overlaySettings.classList.add('hidden');
      this._blurActive();
      if (!this.game.startCinematic()) {
        this.toast('回到首页后即可重播开场动画', 'info', 2000);
      }
    });
    // 故事简介（开场 / 重播）
    els.btnStory?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.click();
      this.openStory(false);
    });
    els.btnStoryStart?.addEventListener('click', () => {
      this.audio.click();
      this._finishStory(true);
    });
    els.btnStorySkip?.addEventListener('click', () => {
      this.audio.click();
      // 跳过 = 仅跳过本次故事简介回到首页（故事视为已读，不再自动弹出）；「开始冒险」才直接进入关卡
      this._finishStory(false);
    });
    // 冒险手册入口：世界地图 / 进化 / 收藏
    els.btnMap?.addEventListener('click', () => {
      this.audio.unlock();
      this.openAdventure('map');
    });
    els.btnEvo?.addEventListener('click', () => {
      this.audio.unlock();
      this.openAdventure('evo');
    });
    els.btnCodex?.addEventListener('click', () => {
      this.audio.unlock();
      this.openAdventure('codex');
    });
    els.btnHall?.addEventListener('click', () => {
      this.audio.unlock();
      this.openAdventure('hall');
    });
    els.btnShop?.addEventListener('click', () => {
      this.audio.unlock();
      this.openAdventure('shop');
    });
    // 8.0 营地交谈按钮（触屏）：点击等同按 E
    els.btnCampTalk?.addEventListener('click', (event) => {
      event.preventDefault();
      this.audio.unlock();
      this.audio.click?.();
      const ok = this.game.talkToPartner?.();
      if (!ok) this.toast('靠近营地里的伙伴再按 E 交谈吧', 'info', 1800);
    });
    // 冒险手册内的动态按钮（委托）
    els.advBody?.addEventListener('click', (event) => {
      const target = event.target && typeof event.target.closest === 'function' ? event.target.closest('[data-adv-action]') : null;
      if (!target || target.disabled) return;
      this._handleAdventureAction(target.dataset.advAction, target);
    });
    // 9.0 实物详情弹层内的动态按钮（购买 / 前往关卡 / 回商店 / 收好）
    els.itemDetail?.addEventListener('click', (event) => {
      const target = event.target && typeof event.target.closest === 'function' ? event.target.closest('[data-adv-action]') : null;
      if (!target || target.disabled) return;
      this._handleAdventureAction(target.dataset.advAction, target);
    });
    // 冒险手册标签页
    document.querySelectorAll('.adv-tab').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        this.audio.click();
        this._advTab = tabBtn.dataset.tab || 'map';
        this._renderAdventure();
      });
    });
    // 触屏 / 点击护盾技能条（Lv.3 解锁后显示）
    els.skillShield?.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (this.game.state === 'playing' && this.save.evo >= 3) {
        this.input.pressed.add('shield');
      }
    });
    els.btnHelp.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.click();
      this.openHelp();
    });
    els.btnSettings.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.click();
      this.syncSettingsControls();
      els.overlaySettings.classList.remove('hidden');
    });

    // 5.0 对话框：点击对话框（或「继续 ▸」）立即推进当前台词；不阻塞游戏世界
    els.dialogBox?.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.audio.click();
      this.game.advanceDialog?.();
    });
    // 6.0：跳过当前整段对话（未读台词不收录；相遇对话被跳过时伙伴同样加入同行）
    els.dialogSkip?.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.audio.click();
      this.game.skipStory?.() ?? this.game.skipActiveDialogue?.();
    });

    // 6.0 手机适配：全屏切换（HUD 按钮）与「全屏并尝试横屏」（竖屏提示里的兜底入口）
    els.btnFullscreen?.addEventListener('click', async () => {
      this._blurActive();
      this.audio.click();
      const vp = this.viewportManager;
      if (!vp) return;
      const result = await vp.toggleFullscreen();
      this.syncFullscreenButton();
      if (!result.fullscreen && !result.supported) {
        this.toast('当前浏览器不支持全屏，把手机横过来也能直接游玩', 'info', 2400);
      }
    });
    els.btnRotateFullscreen?.addEventListener('click', async (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.audio.click();
      const vp = this.viewportManager;
      if (!vp) return;
      if (els.rotateStatus) els.rotateStatus.textContent = '正在进入全屏…';
      const result = await vp.enterImmersive();
      this.syncFullscreenButton();
      if (els.rotateStatus) {
        els.rotateStatus.textContent = result.locked
          ? '已进入全屏并锁定横屏——如果画面没有转过来，请把手机横过来。'
          : result.fullscreen
            ? '已进入全屏——现在把手机横过来就能全屏游玩。'
            : '当前浏览器不支持自动全屏 / 锁定方向，请手动把手机横过来，或点「仍然竖屏继续」。';
      }
    });

    // HUD
    els.btnPause.addEventListener('click', () => {
      this._blurActive();
      this.audio.click();
      this.game.pause();
    });
    els.btnMute.addEventListener('click', () => {
      this._blurActive();
      this.audio.unlock();
      const next = !this.save.settings.muted;
      this.game.setMuted(next);
      if (!next) this.audio.click();
    });

    // 暂停面板
    els.btnResume.addEventListener('click', () => {
      this.audio.unlock();
      this.game.resume();
    });
    els.btnRestart.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.click();
      this.game.restart();
    });
    els.btnPauseHome.addEventListener('click', () => {
      this.audio.click();
      this.game.returnToHome();
    });

    // 结算面板
    els.btnResultRetry.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.click();
      this.game.restart();
    });
    els.btnResultHome.addEventListener('click', () => {
      this.audio.click();
      this.game.returnToHome();
    });
    els.btnResultNext?.addEventListener('click', () => {
      if (!this._resultNextLevel) return;
      this.audio.click();
      this.game.startLevelFromResult(this._resultNextLevel);
    });

    // 通用关闭按钮
    document.querySelectorAll('[data-close]').forEach((button) => {
      button.addEventListener('click', () => {
        this.audio.click();
        this._closeModal(button.dataset.close);
      });
    });

    // 点击遮罩关闭（仅说明 / 设置 / 确认弹窗）
    const backdropClose = (overlay, name) => {
      overlay.addEventListener('pointerdown', (event) => {
        if (event.target === overlay) {
          this.audio.click();
          this._closeModal(name);
        }
      });
    };
    backdropClose(els.overlayHelp, 'help');
    backdropClose(els.overlaySettings, 'settings');
    backdropClose(els.overlayConfirm, 'confirm');
    if (els.overlayAdventure) backdropClose(els.overlayAdventure, 'adventure');
    if (els.overlayItem) backdropClose(els.overlayItem, 'item');

    // 设置：实时生效
    els.setSfx.addEventListener('input', () => {
      const value = clamp(Number(els.setSfx.value) / 100, 0, 1);
      this.save.settings.sfx = value;
      els.setSfxVal.textContent = `${Math.round(value * 100)}%`;
      this._commitSettings();
    });
    els.setMusic.addEventListener('input', () => {
      const value = clamp(Number(els.setMusic.value) / 100, 0, 1);
      this.save.settings.music = value;
      els.setMusicVal.textContent = `${Math.round(value * 100)}%`;
      this._commitSettings();
    });
    els.setMuted.addEventListener('change', () => {
      this.save.settings.muted = Boolean(els.setMuted.checked);
      this._commitSettings();
      this.syncMuteButtons();
    });
    els.btnSettingsDone.addEventListener('click', () => {
      this.audio.click();
      this._closeModal('settings');
    });
    els.btnResetSave.addEventListener('click', () => {
      this.audio.click();
      els.overlayConfirm.classList.remove('hidden');
    });
    els.btnConfirmReset.addEventListener('click', () => {
      this.audio.click();
      const fresh = this.saveSystem.resetAll();
      this.audio.applySettings(fresh.settings, true);
      els.overlayConfirm.classList.add('hidden');
      els.overlaySettings.classList.add('hidden');
      this.game.handleSaveReset();
      this.toast('存档已重置，欢迎开始新的冒险！', 'success', 2400);
    });

    // 键盘：开场动画期间 Esc / 空格 / 回车跳过；其余 Esc 关闭首页的弹窗（暂停/继续的 Esc 由 InputManager 统一处理）
    window.addEventListener('keydown', (event) => {
      if (els.overlayCinematic && !els.overlayCinematic.classList.contains('hidden')) {
        const key = event.key;
        const code = event.code;
        if (key === 'Escape' || code === 'Escape' || code === 'Space' || key === ' ' || key === 'Enter' || code === 'Enter' || code === 'KeyX' || key === 'x' || key === 'X') {
          event.preventDefault();
          this._finishCinematic();
        }
        return;
      }
      if (event.key !== 'Escape' && event.code !== 'Escape') return;
      if (els.overlayItem && !els.overlayItem.classList.contains('hidden')) {
        event.preventDefault();
        this._closeModal('item');
      } else if (!els.overlayConfirm.classList.contains('hidden')) {
        event.preventDefault();
        this._closeModal('confirm');
      } else if (!els.overlaySettings.classList.contains('hidden')) {
        event.preventDefault();
        this._closeModal('settings');
      } else if (els.overlayEnding && !els.overlayEnding.classList.contains('hidden')) {
        event.preventDefault();
        this.hideEnding();
        this.els.overlayResult?.classList.remove('hidden');
        this.els.stage.dataset.screen = 'result';
      } else if (els.overlayAdventure && !els.overlayAdventure.classList.contains('hidden')) {
        event.preventDefault();
        this._closeModal('adventure');
      } else if (els.overlayStory && !els.overlayStory.classList.contains('hidden')) {
        event.preventDefault();
        this._closeModal('story');
      } else if (!els.overlayHelp.classList.contains('hidden')) {
        event.preventDefault();
        this._closeModal('help');
      }
    });
  }

  // ================================================================== 冒险手册（世界地图 / 关卡 / 进化 / 收藏）

  openAdventure(tab = 'map') {
    this.audio.click();
    this._advTab = tab;
    this.els.overlayAdventure.classList.remove('hidden');
    this._renderAdventure();
  }

  _renderAdventure() {
    const save = this.save;
    // 7.0 纯战斗：手册只保留 世界地图 / 关卡选择 / 进化 / 收藏（伙伴与故事页签已移除）
    const tab = ['map', 'levels', 'evo', 'codex', 'hall', 'shop', 'story'].includes(this._advTab) ? this._advTab : 'map';
    const evo = getEvolution(save.evo || 1);
    if (this.els.advWallet) this.els.advWallet.textContent = String(Math.max(0, Number(save.wallet) || 0));
    if (this.els.advEvoChip) this.els.advEvoChip.textContent = `Lv.${evo.level} · ${evo.name}`;
    const meta = {
      map: ['WORLD MAP', '世界地图'],
      levels: ['LEVEL SELECT', '关卡选择'],
      evo: ['EVOLUTION', '进化'],
      codex: ['COLLECTION', '收藏'],
      hall: ['MEMORIAL HALL', '纪念堂'],
      shop: ['SOUVENIR SHOP', '纪念商店'],
      story: ['STORY BOOK', '故事册'],
    }[tab] || ['WORLD MAP', '世界地图'];
    if (this.els.advKicker) this.els.advKicker.textContent = meta[0];
    if (this.els.advTitle) this.els.advTitle.textContent = meta[1];
    document.querySelectorAll('.adv-tab').forEach((btn) => {
      const on = btn.dataset.tab === tab;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', String(on));
    });
    if (!this.els.advBody) return;
    if (tab === 'levels') this.els.advBody.innerHTML = this._advLevelsHtml();
    else if (tab === 'evo') this.els.advBody.innerHTML = this._advEvoHtml();
    else if (tab === 'codex') this.els.advBody.innerHTML = this._advCodexHtml();
    else if (tab === 'hall') this.els.advBody.innerHTML = this._advHallHtml();
    else if (tab === 'shop') this.els.advBody.innerHTML = this._advShopHtml();
    else if (tab === 'story') this.els.advBody.innerHTML = this._advStoryHtml();
    else this.els.advBody.innerHTML = this._advMapHtml();
    if (tab === 'evo') {
      this._stopCompanionPreview();
      this._startEvoPreview();
    } else {
      this._stopEvoPreview();
    }
  }

  _advMapHtml() {
    const save = this.save;
    const current = currentAdventureLevel(save);
    const nodes = WORLDS.map((w) => {
      const ready = w.status === 'ready' && w.levelId;
      const unlocked = ready ? isLevelUnlocked(save, w.levelId) : false;
      const cleared = ready ? isLevelCleared(save, w.levelId) : false;
      const best = ready ? getBestRecord(save, w.levelId) : null;
      const stars = ready ? getLevelStars(save, w.levelId) : 0;
      const state = !ready ? 'wip' : cleared ? 'cleared' : unlocked ? 'open' : 'locked';
      const statusText = state === 'cleared' ? '已通关' : state === 'open' ? (current === w.levelId ? '当前目标' : '可进入') : state === 'locked' ? '未解锁' : '开发中';
      const cond =
        state === 'cleared'
          ? `最佳 ${best?.score ?? 0} 分 · 试炼 Lv.${getTrialTier(save, w.levelId)}`
          : state === 'open'
            ? '点击出发'
            : w.unlock?.text || '';
      const starsHtml = state === 'cleared' ? `<span class="mini-stars" aria-label="${stars} 星">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span>` : '';
      return `
        <button class="world-node is-${state}" data-adv-action="enter-world" data-world="${w.id}" type="button">
          <span class="world-step">${w.order}</span>
          <span class="world-scene world-scene-${w.id}" aria-hidden="true"><i></i><i></i><i></i></span>
          <span class="world-chapter">${w.chapter}</span>
          <strong class="world-name">${w.name}</strong>
          <span class="world-en">${w.en}</span>
          <span class="world-desc">${w.desc}</span>
          <span class="world-meta"><span class="world-status">${statusText}</span>${starsHtml}</span>
          <span class="world-cond">${cond}</span>
        </button>`;
    }).join('');
    return `
      <div class="world-route">${nodes}</div>
      <p class="adv-foot">四力共鸣：通关一个世界即可点亮对应的自然共鸣，并解锁下一个世界；已通关的世界可以重玩刷新星级与最佳成绩。集齐四力后终章「生命源境」开启——在源核之心连续迎战回响守卫 · 寂影、枯蚀使徒 · 黯潮与枯寂 · THE WITHERING 三位守护者，让归寂 EON 归位；每一关的营地伙伴都会在归途上等你。</p>
    `;
  }

  _advLevelsHtml() {
    const save = this.save;
    const cards = WORLDS.map((w) => {
      const ready = w.status === 'ready' && w.levelId;
      if (!ready) {
        return `
          <div class="level-card is-wip" data-world="${w.id}">
            <div class="level-card-top">
              <span class="level-no">${w.order}-1</span>
              <div class="level-title"><strong class="level-name">${w.name}</strong><span class="level-chapter">${w.chapter} · ${w.en}</span></div>
              <span class="level-status">开发中</span>
            </div>
            <p class="level-desc">${w.desc}</p>
            <div class="level-special"><b>解锁条件</b> ${w.unlock?.text || '开发中'}</div>
            <button class="btn btn-ghost btn-level-enter" data-adv-action="enter-level" data-level="${w.id}" type="button">开发中</button>
          </div>`;
      }
      const def = getLevelDef(w.levelId);
      const unlocked = isLevelUnlocked(save, w.levelId);
      const cleared = isLevelCleared(save, w.levelId);
      const stars = getLevelStars(save, w.levelId);
      const best = getBestRecord(save, w.levelId);
      const state = cleared ? 'cleared' : unlocked ? 'open' : 'locked';
      const trialTier = getTrialTier(save, w.levelId);
      const clears = Math.max(0, Number(save.levels?.[w.levelId]?.clears) || 0);
      const trialLine = cleared
        ? `<div class="level-trial" data-trial="${trialTier}"><b>试炼难度</b> 已通关 ${clears} 次 · 当前 <strong>试炼 Lv.${trialTier}</strong>${trialTier >= MAX_TRIAL_TIER ? '（已达最高等级）' : ''} · 敌人生命 ×${tierHpMul(trialTier).toFixed(2).replace(/\.?0+$/, '')} · 通关奖励 +${Math.round((tierRewardMul(trialTier) - 1) * 100)}%</div>`
        : `<div class="level-trial is-fresh" data-trial="0"><b>试炼难度</b> 首次挑战为标准难度；通关后再次挑战将开启「试炼 Lv.1」，每再通关一次试炼等级 +1（最高 Lv.${MAX_TRIAL_TIER}）</div>`;
      return `
        <div class="level-card is-${state}" data-level="${def.id}">
          <div class="level-card-top">
            <span class="level-no">${w.order}-1</span>
            <div class="level-title"><strong class="level-name">${def.name}</strong><span class="level-chapter">${w.chapter} · ${def.en}</span></div>
            <span class="level-status">${cleared ? '已通关' : unlocked ? '可挑战' : '未解锁'}</span>
          </div>
          <p class="level-desc">${def.desc}</p>
          <div class="level-stars">
            ${[1, 2, 3].map((i) => `<span class="star ${i <= stars ? 'is-on' : ''}">★</span>`).join('')}
            <span class="level-stars-label">${cleared ? `星级 ${stars}/3` : '尚未通关'}</span>
          </div>
          <div class="level-best">${best ? `最高成绩 ${best.score} 分 · ${formatTime(best.time)} · 果实 ${best.fruits}/${best.fruitTotal || FRUIT_TOTAL}` : '最高成绩 ——'}</div>
          ${trialLine}
          <div class="level-special"><b>特殊挑战</b> ${def.special || ''}</div>
          <button id="btn-level-${def.id}" class="btn ${state === 'locked' ? 'btn-ghost' : 'btn-primary'} btn-level btn-level-enter${state === 'locked' ? ' is-locked' : ''}${cleared ? ' is-cleared' : ''}" data-adv-action="enter-level" data-level="${def.id}" type="button" aria-label="${unlocked ? `${def.name}${cleared ? '（已通关）' : ''}` : `${def.name}（未解锁：${w.unlock?.text || '先通关上一章'}）`}">
            <span class="btn-main">${cleared ? '重玩本关' : state === 'open' ? '进入关卡' : '未解锁'}${unlocked && !cleared && def.id !== 'forest' ? ' <i class="tag-new">NEW</i>' : ''} <i class="tag-lock" id="${def.id}-lock-tag" ${unlocked ? 'hidden' : ''}>未解锁</i></span>
            <span class="btn-en" id="${def.id}-level-sub">${cleared ? '已通关' : unlocked ? String(def.en || def.id).toUpperCase() : 'LOCKED'}</span>
          </button>
          ${state === 'locked' ? `<div class="level-lock">${w.unlock?.text || ''}</div>` : ''}
        </div>`;
    }).join('');
    return `<div class="level-grid">${cards}</div>`;
  }

  _advEvoHtml() {
    const save = this.save;
    const evo = getEvolution(save.evo || 1);
    const next = getNextEvolution(save);
    const mods = getPlayerMods(save);
    const wallet = Math.max(0, Number(save.wallet) || 0);
    const reqMet = !next || !next.requires || isLevelCleared(save, next.requires.levelId);
    let actionHtml = '';
    if (next) {
      const canEvolve = reqMet && wallet >= next.cost;
      actionHtml = `
        <button class="btn btn-primary btn-evolve" data-adv-action="evolve" type="button" ${canEvolve ? '' : 'disabled'}>进化为 ${next.name} · ${next.cost} 金币</button>
        <div class="evo-req ${reqMet ? 'ok' : ''}">${next.requires ? `${reqMet ? '✓ ' : '✗ '}${next.requires.text}` : ''} · 当前金币 ${wallet}</div>`;
    } else {
      actionHtml = '<div class="evo-max">已达到最高进化 · 霜焰龙</div>';
    }
    const resonanceHtml = getResonanceState(save)
      .map(
        (r) => `
        <div class="resonance-chip ${r.lit ? 'is-lit' : 'is-off'}" data-resonance="${r.id}" style="--r-color:${r.color};--r-glow:${r.color}66" title="${r.en} · ${r.desc}">
          <i class="resonance-orb" aria-hidden="true"></i>
          <div class="resonance-chip-body">
            <strong>${r.name}</strong>
            <span>${r.lit ? `${r.force}之力 · 已点亮` : `${r.force} · 通关${getWorldDef(r.worldId)?.name || ''}点亮`}</span>
          </div>
        </div>`
      )
      .join('');
    const curEvo = Number(save.evo) || 1;
    const lineageHtml = EVOLUTION_LINEAGE.map((s, i) => {
      const cls = [i + 1 === curEvo ? 'is-current' : '', s.state === 'planned' ? 'is-planned' : ''].filter(Boolean).join(' ');
      return `<div class="lineage-stage ${cls}" data-stage="${s.id}"><b>${s.stage}</b><span>${s.name}</span><em>${s.state === 'planned' ? '后续版本' : s.id}</em></div>`;
    }).join('');
    const skillsHtml = SKILLS.map((sk) => {      const on = (Number(save.evo) || 1) >= sk.unlockEvo;
      return `
        <div class="skill-card ${on ? 'is-on' : 'is-off'}">
          <span class="skill-ico">${on ? '✦' : '○'}</span>
          <div class="skill-card-body">
            <div class="skill-card-head"><strong>${sk.name}</strong><kbd>${sk.key}</kbd><span class="skill-tag">${on ? '已解锁' : `进化 Lv.${sk.unlockEvo}`}</span></div>
            <p>${sk.desc}</p>
          </div>
        </div>`;
    }).join('');
    const upgradesHtml = UPGRADES.map((u) => {
      const lv = getUpgradeLevel(save, u.id);
      const cost = getUpgradeCost(save, u.id);
      const maxed = cost === null;
      const cur = u.effect(lv);
      const nextTxt = maxed ? '' : ` → ${u.effect(lv + 1)}`;
      const disabled = maxed || wallet < cost;
      return `
        <div class="upgrade-row">
          <div class="upgrade-info">
            <div class="upgrade-head"><strong>${u.name}</strong><span class="upgrade-lv">Lv.${lv}/${u.max}</span></div>
            <div class="upgrade-effect">${cur}${nextTxt}</div>
          </div>
          <button class="btn btn-secondary btn-upgrade" data-adv-action="upgrade" data-upgrade="${u.id}" type="button" ${disabled ? 'disabled' : ''}>${maxed ? '已满级' : `${cost} 金币`}</button>
        </div>`;
    }).join('');
    return `
      <div class="evo-layout">
        <div class="evo-left">
          <div class="evo-stage"><div class="evo-glow" aria-hidden="true"></div><canvas id="evo-preview" width="220" height="210" aria-label="恐龙进化预览"></canvas></div>
          <div class="evo-name"><strong>${evo.name}</strong><span>${evo.en} · Lv.${evo.level}</span></div>
          <p class="evo-desc">${evo.desc}</p>
          <div class="evo-perk">${evo.perk}</div>
          <div class="evo-action">${actionHtml}</div>
          <div class="evo-stats"><span>生命 ${mods.maxHp}</span><span>冲刺 ${mods.dashCooldown.toFixed(2)}s</span><span>吐息 ${mods.fireDamage}</span><span>滑翔 ${mods.glide ? '已解锁' : '未解锁'}</span><span>护盾 ${mods.shield ? '已解锁' : '未解锁'}</span></div>
        </div>
        <div class="evo-right">
          <h3 class="evo-h">四力共鸣 · Resonance</h3>
          <div class="evo-resonance">${resonanceHtml}</div>
          <h3 class="evo-h">进化谱系 · Lineage</h3>
          <div class="evolution-lineage">${lineageHtml}</div>
          <h3 class="evo-h">技能</h3>
          <div class="skill-list">${skillsHtml}</div>
          <h3 class="evo-h">金币升级</h3>
          <div class="upgrade-list">${upgradesHtml}</div>
        </div>
      </div>`;
  }

  _advCodexHtml() {
    const save = this.save;
    const badgesOn = BADGES.filter((b) => hasBadge(save, b.id)).length;
    const codexOn = ENEMY_CODEX.filter((e) => hasCodexEntry(save, e.id)).length;
    const resonanceOn = RESONANCES.filter((r) => isLevelCleared(save, r.worldId)).length;
    const evo = getEvolution(save.evo || 1);
    const stats = `
      <div class="codex-stats">
        <div class="codex-stat"><span>金币钱包</span><strong>${save.wallet || 0}</strong></div>
        <div class="codex-stat"><span>通关次数</span><strong>${save.stats?.wins || 0}</strong></div>
        <div class="codex-stat"><span>进化阶段</span><strong>Lv.${evo.level} ${evo.name}</strong></div>
        <div class="codex-stat"><span>四力共鸣</span><strong>${resonanceOn}/${RESONANCES.length}</strong></div>
        <div class="codex-stat"><span>徽章 / 图鉴</span><strong>${badgesOn}/${BADGES.length} · ${codexOn}/${ENEMY_CODEX.length}</strong></div>
        <div class="codex-stat"><span>旅者等级</span><strong>Lv.${profileInfo(save.xp).level} ${profileInfo(save.xp).title}</strong></div>
        <div class="codex-stat"><span>纪念品 / 商店</span><strong>${(save.collection?.souvenirs || []).length}/${SOUVENIRS.length} · ${ownedShopItems(save).length}/${SHOP_ITEMS.length}</strong></div>
      </div>`;
    const badges = BADGES.map((b) => {
      const on = hasBadge(save, b.id);
      return `
        <div class="badge-card ${on ? 'is-on' : 'is-off'}">
          <span class="badge-ico">${on ? '★' : '☆'}</span>
          <div><strong>${b.name}</strong><p>${b.desc}</p></div>
        </div>`;
    }).join('');
    const codex = ENEMY_CODEX.map((e) => {
      const on = hasCodexEntry(save, e.id);
      return `
        <div class="codex-card ${on ? 'is-on' : 'is-off'}">
          <strong>${on ? e.name : '？？？'}</strong>
          <p>${on ? e.desc : '尚未在冒险中遭遇'}</p>
        </div>`;
    }).join('');
    return `
      ${stats}
      <div class="codex-cols">
        <div><h3 class="evo-h">冒险徽章</h3><div class="badge-grid">${badges}</div></div>
        <div><h3 class="evo-h">敌人图鉴</h3><div class="codex-grid">${codex}</div></div>
      </div>`;
  }

  /** 8.0 纪念堂（9.0 实物图鉴）：旅者档案 + 15 件纪念品（关卡拾取）+ 16 件商店收藏；每张卡片都有实物图标，点开可看大图。 */
  _advHallHtml() {
    const save = this.save;
    const prof = profileInfo(save.xp);
    const ownedSouv = new Set(Array.isArray(save.collection?.souvenirs) ? save.collection.souvenirs : []);
    const shopOwned = new Set(ownedShopItems(save).map((it) => it.id));
    const sum = shopSummary(save);
    const worldNames = { forest: '微光森林', ice: '冰雪洞穴', volcano: '远古火山', sky: '苍穹之境', genesis: '生命源境' };
    const souvCards = SOUVENIRS.map((sv) => {
      const on = ownedSouv.has(sv.id);
      const label = on ? sv.name : '？？？';
      return `
        <button class="hall-card ${on ? 'is-on' : 'is-off'}" data-adv-action="inspect-souvenir" data-souvenir="${sv.id}" data-world="${sv.levelId}" type="button" aria-label="${on ? `查看纪念品实物：${sv.name}` : '查看尚未拾取的纪念品线索'}">
          <span class="hall-ico" aria-hidden="true">${itemArtSvg(sv.id)}</span>
          <span class="hall-card-body">
            <strong>${label}</strong>
            <em>${worldNames[sv.levelId] || sv.levelId} · ${on ? '已收录' : '尚未拾取'}</em>
            <p>${on ? sv.desc : '继续在该关卡里探索高台与角落，靠近这枚金色徽章即可收录。'}</p>
            <span class="hall-more">${on ? '点开看实物 ▸' : '点开看线索 ▸'}</span>
          </span>
        </button>`;
    }).join('');
    const shopCards = SHOP_ITEMS.map((it) => {
      const on = shopOwned.has(it.id);
      const label = on ? it.name : '？？？';
      return `
        <button class="hall-card hall-card-shop ${on ? 'is-on' : 'is-off'}" data-adv-action="inspect-item" data-shop-item="${it.id}" data-item="${it.id}" data-kind="${it.kind}" type="button" aria-label="${on ? `查看收藏实物：${it.name}` : '查看尚未收藏的商品线索'}">
          <span class="hall-ico hall-ico-${it.kind === '纪念品' ? 'souv' : it.kind === '奖品' ? 'prize' : 'deco'}" aria-hidden="true">${itemArtSvg(it.id)}</span>
          <span class="hall-card-body">
            <strong>${label}<i class="hall-kind">${it.kind}</i></strong>
            <em>${on ? '已收藏' : `纪念商店 · ${it.price} 金币`}</em>
            <p>${on ? it.desc : '在纪念商店用金币把它带回家吧。'}</p>
            <span class="hall-more">${on ? '点开看实物 ▸' : '点开看线索 ▸'}</span>
          </span>
        </button>`;
    }).join('');
    return `
      <div class="hall-profile">
        <div class="hall-profile-head">
          <span class="unlock-badge">旅者档案</span>
          <strong>Lv.${prof.level} · ${prof.title}</strong>
          <em>${prof.titleEn} · ${prof.maxed ? '已满级' : `经验 ${prof.cur} / ${prof.need}`}</em>
        </div>
        <div class="hall-xp-track" role="progressbar" aria-valuemin="0" aria-valuemax="${prof.need}" aria-valuenow="${prof.cur}" aria-label="旅者经验"><b style="width:${Math.round(prof.progress * 1000) / 10}%"></b></div>
        <div class="hall-stats">
          <span>纪念品 <b>${ownedSouv.size}/${SOUVENIRS.length}</b></span>
          <span>商店收藏 <b>${sum.total}/${sum.all}</b>（纪念品 ${sum.souvenir} · 奖品 ${sum.prize} · 装饰 ${sum.deco}）</span>
          <span>累计经验 <b>${prof.xp}</b></span>
          <span>金币钱包 <b>${save.wallet || 0}</b></span>
        </div>
        <p class="hall-note">每件收藏都有自己的实物图标：已获得的会亮起原色，尚未获得的显示为剪影；点开任意卡片可以看大图、来历与获取线索。纪念品只在旅途中拾取或收藏，不影响战斗数值。</p>
      </div>
      <h3 class="evo-h">旅途纪念品 · SOUVENIRS（${ownedSouv.size}/${SOUVENIRS.length}）</h3>
      <div class="hall-grid">${souvCards}</div>
      <h3 class="evo-h">纪念商店收藏 · COLLECTION（${sum.total}/${sum.all}）</h3>
      <div class="hall-grid hall-grid-shop">${shopCards}</div>
      <p class="adv-foot">纪念品散落在五关的 52 个路段沿途（多数在高台或石台上）；商店收藏只是纪念与陈列，不卖数值，不影响平衡。集齐 8 件 / 15 件纪念品、购买 4 / 10 / 全部商品都会解锁对应徽章。</p>`;
  }

  /** 8.0 纪念商店（9.0 实物图标）：用金币（钱包）购买纪念品 / 奖品 / 营地装饰；点图标或「看实物」可看大图详情。 */
  _advShopHtml() {
    const save = this.save;
    const wallet = Math.max(0, Number(save.wallet) || 0);
    const owned = new Set(ownedShopItems(save).map((it) => it.id));
    const sum = shopSummary(save);
    const groups = [
      { kind: '纪念品', en: 'SOUVENIRS', desc: '五关主题的小纪念品，买下后永久陈列在纪念堂。' },
      { kind: '奖品', en: 'PRIZES', desc: '通关荣誉奖品，奖励一路走来的旅者。' },
      { kind: '装饰', en: 'CAMP DECOR', desc: '营地风格的小装饰，让纪念堂更像家。' },
    ];
    const sections = groups.map((g) => {
      const items = SHOP_ITEMS.filter((it) => it.kind === g.kind);
      const cards = items.map((it) => {
        const has = owned.has(it.id);
        const poor = !has && wallet < it.price;
        return `
          <div class="shop-card ${has ? 'is-owned' : ''}${poor ? ' is-poor' : ''}" data-shop-item="${it.id}" data-kind="${it.kind}">
            <button class="shop-ico shop-inspect" type="button" data-adv-action="inspect-item" data-item="${it.id}" aria-label="查看${it.name}实物">${itemArtSvg(it.id)}</button>
            <div class="shop-card-body">
              <div class="shop-card-head"><button class="shop-name shop-inspect" type="button" data-adv-action="inspect-item" data-item="${it.id}">${it.name}</button><span class="shop-price">${it.price} <small>金币</small></span></div>
              <p>${it.desc}</p>
              <div class="shop-card-actions">
                <button class="btn btn-ghost btn-shop-view" type="button" data-adv-action="inspect-item" data-item="${it.id}" aria-label="看${it.name}的实物">看实物</button>
                <button class="btn ${has ? 'btn-ghost' : 'btn-primary'} btn-shop-buy" type="button" data-adv-action="buy-item" data-item="${it.id}" ${has ? 'disabled' : ''} aria-label="${has ? it.name + ' 已收藏' : '购买' + it.name + '，' + it.price + ' 金币'}">${has ? '✓ 已收藏' : poor ? `金币不足 · ${it.price}` : `购买 · ${it.price} 金币`}</button>
              </div>
            </div>
          </div>`;
      }).join('');
      return `
        <h3 class="evo-h">${g.kind} · ${g.en}（${items.filter((it) => owned.has(it.id)).length}/${items.length}）</h3>
        <p class="shop-desc">${g.desc}</p>
        <div class="shop-grid">${cards}</div>`;
    }).join('');
    return `
      <div class="shop-head">
        <span class="unlock-badge">纪念商店</span>
        <div class="shop-head-body"><strong>金币钱包 <em class="shop-wallet">${wallet}</em></strong><span>已收藏 ${sum.total}/${sum.all}（纪念品 ${sum.souvenir} · 奖品 ${sum.prize} · 装饰 ${sum.deco}）· 金币来自拾取与通关奖励，可在「进化」或这里使用</span></div>
      </div>
      ${sections}
      <p class="adv-foot">每件商品都有可点开的实物大图；纪念商店只出售收藏与纪念，不卖生命、攻击或任何战斗数值——所有商品都不会改变关卡难度与平衡。购买 4 / 10 / 全部商品可解锁「小小收藏家 / 陈列室主人 / 归途收藏家」徽章。</p>`;
  }

  /** 9.0 实物详情：kind = 'souvenir' | 'item'。返回弹层内部 HTML。 */
  _itemDetailHtml(kind, id) {
    const save = this.save;
    const worldNames = { forest: '微光森林', ice: '冰雪洞穴', volcano: '远古火山', sky: '苍穹之境', genesis: '生命源境' };
    if (kind === 'souvenir') {
      const sv = SOUVENIRS.find((s) => s.id === id);
      if (!sv) return '';
      const on = Array.isArray(save.collection?.souvenirs) && save.collection.souvenirs.includes(id);
      const world = worldNames[sv.levelId] || sv.levelId;
      const title = on ? sv.name : '？？？';
      const desc = on ? sv.desc : `线索：继续在「${world}」里探索高台与角落，靠近这枚金色徽章即可收录。`;
      return `
        <div class="item-show item-show-souvenir ${on ? 'is-on' : 'is-off'}" data-item-id="${sv.id}">
          <span class="item-show-glow" aria-hidden="true"></span>
          <div class="item-show-art" aria-hidden="true">${itemArtSvg(sv.id)}</div>
          <span class="item-show-tag">${on ? '实 物' : '剪 影'}</span>
        </div>
        <div class="item-info">
          <div class="panel-kicker">SOUVENIR · 旅途纪念品</div>
          <h2 id="item-title" class="item-title">${title}<i class="item-kind">${world}</i></h2>
          <div class="item-meta">
            <span class="item-state ${on ? 'is-on' : 'is-off'}">${on ? '✓ 已收录' : '尚未拾取'}</span>
            <span class="item-count">纪念品 ${(save.collection?.souvenirs || []).length}/${SOUVENIRS.length}</span>
          </div>
          <p class="item-desc">${desc}</p>
          <div class="item-rows">
            <span><em>来源</em><b>${world} · 路段沿途</b></span>
            <span><em>编号</em><b>${sv.id}</b></span>
          </div>
          <div class="item-actions">
            ${on
              ? `<button class="btn btn-primary" data-adv-action="close-item" type="button">收好，继续冒险</button>`
              : `<button class="btn btn-primary" data-adv-action="go-level" data-level="${sv.levelId}" type="button">前往${world}</button>
                 <button class="btn btn-ghost" data-adv-action="close-item" type="button">继续探索</button>`}
          </div>
        </div>`;
    }
    const it = SHOP_ITEMS.find((s) => s.id === id);
    if (!it) return '';
    const wallet = Math.max(0, Number(save.wallet) || 0);
    const on = ownedShopItems(save).some((o) => o.id === id);
    const poor = !on && wallet < it.price;
    return `
      <div class="item-show item-show-item ${on ? 'is-on' : 'is-off'}" data-item-id="${it.id}">
        <span class="item-show-glow" aria-hidden="true"></span>
        <div class="item-show-art" aria-hidden="true">${itemArtSvg(it.id)}</div>
        <span class="item-show-tag">${on ? it.kind : '尚未收藏'}</span>
      </div>
      <div class="item-info">
        <div class="panel-kicker">SHOP COLLECTION · 纪念商店</div>
        <h2 id="item-title" class="item-title">${it.name}<i class="item-kind">${it.kind}</i></h2>
        <div class="item-meta">
          <span class="item-state ${on ? 'is-on' : 'is-off'}">${on ? '✓ 已收藏' : poor ? '金币不足' : '可购买'}</span>
          <span class="item-price">${it.price} <small>金币</small></span>
          <span class="item-count">现有金币 ${wallet}</span>
        </div>
        <p class="item-desc">${it.desc}</p>
        <div class="item-rows">
          <span><em>类别</em><b>${it.kind}</b></span>
          <span><em>来源</em><b>纪念商店 · 永久陈列于纪念堂</b></span>
          <span><em>说明</em><b>只作收藏与陈列，不影响战斗数值</b></span>
        </div>
        <div class="item-actions">
          ${on
            ? `<span class="item-owned">✓ 已在纪念堂收藏</span><button class="btn btn-secondary" data-adv-action="close-item" type="button">收好</button>`
            : `<button class="btn btn-primary btn-item-buy" data-adv-action="buy-item" data-item="${it.id}" type="button" ${poor ? 'disabled' : ''}>${poor ? `金币不足 · 需要 ${it.price} 金币` : `带回家 · ${it.price} 金币`}</button>
               <button class="btn btn-ghost" data-adv-action="go-shop" type="button">回商店看看</button>`}
        </div>
      </div>`;
  }

  _openItemDetail(kind, id) {
    if (!this.els.itemDetail || !this.els.overlayItem) return;
    const html = this._itemDetailHtml(kind, id);
    if (!html) return;
    this._itemDetail = { kind, id };
    this.els.itemDetail.innerHTML = html;
    this.els.overlayItem.classList.remove('hidden');
    const closeBtn = this.els.overlayItem.querySelector('.panel-close');
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  _refreshItemDetail() {
    if (!this._itemDetail || !this.els.overlayItem || this.els.overlayItem.classList.contains('hidden')) return;
    const { kind, id } = this._itemDetail;
    const html = this._itemDetailHtml(kind, id);
    if (html) this.els.itemDetail.innerHTML = html;
  }

  /** 4.0 / 5.0 伙伴手册：四位伙伴的来历、小传、同行助力与「同行 / 待命」切换（最多 2 位同行）。 */
  _advCompanionsHtml() {
    const save = this.save;
    const list = getCompanionState(save);
    const joined = list.filter((c) => c.joined).length;
    const party = getParty(save);
    const partySet = new Set(party);
    // 6.2 伙伴展示区：默认展示当前同行的第一位伙伴；也可点下方按钮切换
    const focus = list.find((c) => c.id === this._advCompanionId) || list.find((c) => c.joined && partySet.has(c.id)) || list.find((c) => c.joined) || list[0];
    this._advCompanionId = focus ? focus.id : null;
    const cards = list
      .map((c) => {
        const inParty = partySet.has(c.id);
        const aidMeta = c.aid.key === 'jump' ? '常驻' : `冷却 ${c.aid.cooldown} 秒`;
        const tag = !c.joined ? '未相遇' : inParty ? '同行中' : '待命';
        const enc = getEncounterByCompanion(c.id);
        const encWorld = enc ? getWorldByLevel(enc.worldId) : null;
        const encText = encWorld ? `在「${encWorld.name}」途中等着你：头顶带着「!」的伙伴，走近就会触发相遇对话，聊完之后它会以同行伙伴的身份陪你走完这一关，通关后正式加入。` : '';
        const cls = !c.joined ? 'is-off' : inParty ? 'is-joined is-party' : 'is-joined is-resting';
        const actionBtn = c.joined
          ? `<button class="btn ${inParty ? 'btn-secondary' : 'btn-primary'} companion-party-btn" data-adv-action="toggle-party" data-companion="${c.id}" type="button" aria-pressed="${inParty}">${inParty ? '同行中 · 点此回营火' : '邀请同行'}</button>`
          : '<button class="btn btn-ghost companion-party-btn" type="button" disabled>尚未相遇</button>';
        return `
        <div class="companion-card ${cls}" data-companion="${c.id}" data-party="${inParty ? 'true' : 'false'}" style="--c:${c.color};--c-glow:${c.glow}">
          <div class="companion-head">
            <span class="companion-orb" aria-hidden="true"></span>
            <div class="companion-name"><strong>${c.name}</strong><span>${c.en} · ${c.title}</span></div>
            <span class="companion-tag">${tag}</span>
          </div>
          <p class="companion-desc">${c.joined ? c.desc : `${c.desc}<br /><em class="companion-wait">${encText || '在旅途中与它相遇之后，它会愿意陪你一起走向生命的源头。'}</em>`}</p>
          ${c.joined ? `<p class="companion-story">${c.story}</p><p class="companion-quote">“${c.quote}”</p>` : ''}
          <div class="companion-aid">
            <div class="companion-aid-head"><b>${c.aid.name}</b><span>${c.force} · ${aidMeta}</span></div>
            <p>${c.aid.desc}</p>
          </div>
          <div class="companion-join ${c.joined ? 'is-done' : ''}">${c.joined ? '✓ 已加入队伍' : c.join}</div>
          <div class="companion-party">${actionBtn}</div>
        </div>`;
      })
      .join('');
    const names = partyNames(party);
    return `
      <div class="companions-summary"><span class="unlock-badge">伙伴同行</span><div class="companions-summary-body"><strong>${joined} / ${list.length}</strong> 位伙伴已相遇 · 同行 <strong>${party.length} / ${PARTY_LIMIT}</strong>（${names || '暂无'}）<span>每次出发最多带 ${PARTY_LIMIT} 位伙伴同行；她们会在每个世界跟随、对话，并在终章「生命源境」中给予助力。</span></div></div>
      ${this._companionShowcaseHtml(focus, list, partySet)}
      <div class="companions-grid">${cards}</div>
      <p class="adv-foot">每个世界（终章除外）的途中都有一位还没加入的伙伴在等你：走近它、聊完天，它会作为「同行伙伴」陪你走完这一关并提供助力，通关后正式加入队伍。通关微光森林、冰雪洞穴、远古火山、苍穹之境后，苔苔、霜霜、焰焰、云云会依次加入并自动安排同行；与云云同行时豆豆可三段跳。在「伙伴」页可随时更换同行的至多两只伙伴，伙伴的故事与对话可在「故事」页回看。</p>
    `;
  }

  /** 5.0 故事册：世界篇章 + 守护者故事 + 对话回顾（世界旁白 / 区域见闻 / 伙伴对话 / 守护者三段故事）。 */
  _advStoryHtml() {
    const save = this.save;
    const seen = new Set(Array.isArray(save.dialogSeen) ? save.dialogSeen : []);
    const seenCount = countSeenDialogues(save);
    const worldCards = WORLD_LORE.map((w) => {
      const boss = w.boss;
      const bossIds = ['intro', 'phase2', 'outro'].map((p) => `boss_${boss.code}_${p}`).filter((id) => ALL_DIALOGUE_IDS.includes(id));
      const bossSeen = bossIds.filter((id) => seen.has(id)).length;
      return `
        <article class="lore-card" data-world="${w.id}" style="--c:${w.color};--c-glow:${w.glow}">
          <header class="lore-head">
            <span class="lore-chapter">${w.chapter}</span>
            <strong class="lore-name">${w.name}</strong>
            <em class="lore-en">${w.en} · ${w.force}</em>
          </header>
          <p class="lore-story">${w.story}</p>
          <div class="lore-boss" data-boss="${boss.code}">
            <div class="lore-boss-head"><span class="unlock-badge">守护者故事</span><strong>${boss.name}</strong><em>${boss.epithet}</em><span class="lore-boss-progress">对话 ${bossSeen}/3</span></div>
            <p class="lore-boss-story">${boss.story}</p>
            <blockquote class="lore-boss-quote">“${boss.quote}”</blockquote>
          </div>
        </article>`;
    }).join('');
    const archive = listDialogues()
      .map((d) => {
        const on = seen.has(d.id);
        const linesHtml = on
          ? d.lines
              .map((l) => {
                const sp = speakerOf(l.who);
                return `<p class="dialog-line" data-who="${l.who}"><b style="color:${sp.color}">${sp.name}</b><span>${l.text}</span></p>`;
              })
              .join('')
          : '<p class="dialog-locked">尚未触发——继续冒险，在旅途中收录这段对话。</p>';
        return `
        <details class="dialog-entry ${on ? 'is-unlocked' : 'is-locked'}" data-dialog="${d.id}">
          <summary><span class="dialog-cat">${DIALOGUE_CATEGORIES[d.category] || '故事'}</span><strong>${d.title}</strong><em>${on ? '已收录' : '尚未触发'}</em></summary>
          <div class="dialog-lines">${linesHtml}</div>
        </details>`;
      })
      .join('');
    return `
      <div class="storybook-summary">
        <span class="unlock-badge">故事册</span>
        <div class="companions-summary-body"><strong>已收录对话 ${seenCount} / ${DIALOGUE_TOTAL}</strong><span>与伙伴交谈、倾听守护者、踏入新的区域时，故事会自动收录在这里，随时可以回看。</span></div>
      </div>
      <h3 class="evo-h">世界篇章 · WORLD LORE</h3>
      <div class="lore-grid">${worldCards}</div>
      <h3 class="evo-h">第五种力量 · THE FIFTH FORCE</h3>
      <article class="eon-card" data-eon="eon" style="--c:${EON_LORE.color};--c-glow:${EON_LORE.glow}">
        <header class="lore-head">
          <span class="lore-chapter">归寂</span>
          <strong class="lore-name">${EON_LORE.name}</strong>
          <em class="lore-en">${EON_LORE.en}</em>
        </header>
        <p class="lore-story">${EON_LORE.story}</p>
        <blockquote class="lore-boss-quote">“${EON_LORE.quote}”</blockquote>
      </article>
      <h3 class="evo-h">对话回顾 · DIALOGUES</h3>
      <div class="dialog-archive">${archive}</div>
      <p class="adv-foot">枯寂不是敌人，也不是谁制造出来的怪物——它是四位守护者放不下执念、四力失衡之后自然产生的回声。愿意倾听，是这场冒险真正的钥匙。</p>
    `;
  }

  _startEvoPreview() {
    this._stopEvoPreview();
    const canvas = document.getElementById('evo-preview');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const evo = Math.max(1, Math.min(MAX_EVO, Math.round(Number(this.save.evo) || 1)));
    ctx.imageSmoothingEnabled = false;
    const t0 = performance.now();
    const draw = () => {
      if (this.els.overlayAdventure.classList.contains('hidden') || this._advTab !== 'evo' || !document.getElementById('evo-preview')) {
        this._evoRaf = null;
        return;
      }
      const t = (performance.now() - t0) / 1000;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(6, 22, 34, 0.28)';
      ctx.beginPath();
      ctx.ellipse(110, 198, 58, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      drawDino(ctx, 110, 196, { p: 4, facing: 1, state: 'idle', time: t, evo });
      this._evoRaf = requestAnimationFrame(draw);
    };
    draw();
  }

  _stopEvoPreview() {
    if (this._evoRaf) {
      cancelAnimationFrame(this._evoRaf);
      this._evoRaf = null;
    }
    if (this._evoRitualTimer) {
      window.clearTimeout(this._evoRitualTimer);
      this._evoRitualTimer = null;
    }
    this._stopCompanionPreview();
  }

  // ---------- 6.2 伙伴展示区：立绘 + 待机动画 + 默契等级 + 日常台词 ----------

  /** 默契等级：由「与这位伙伴一起经历过的剧情对话」数量成长（1~5 级，每 3 段升 1 级）。 */
  _companionBond(save, id) {
    const seen = Array.isArray(save?.dialogSeen) ? save.dialogSeen : [];
    let talked = 0;
    try {
      talked = listDialogues().filter((d) => Array.isArray(d?.lines) && seen.includes(d.id) && d.lines.some((l) => l.who === id)).length;
    } catch {
      talked = 0;
    }
    const level = Math.min(5, 1 + Math.floor(talked / 3));
    const tiers = ['初见', '熟络', '信赖', '默契', '心意相通'];
    return { level, talked, cap: 5, text: tiers[level - 1], next: level >= 5 ? 0 : 3 - (talked % 3) };
  }

  _companionShowcaseHtml(c, list, partySet) {
    if (!c) return '';
    const bond = this._companionBond(this.save, c.id);
    const daily = Array.isArray(c.daily) && c.daily.length ? c.daily[(new Date().getDate() + c.id.length) % c.daily.length] : c.quote;
    const inParty = partySet.has(c.id);
    const aidMeta = c.aid.key === 'jump' ? '常驻' : `冷却 ${c.aid.cooldown} 秒`;
    const enc = getEncounterByCompanion(c.id);
    const encWorld = enc ? getWorldByLevel(enc.worldId) : null;
    const status = !c.joined ? '尚未相遇' : inParty ? '同行中' : '待命中';
    const picker = list
      .map(
        (x) =>
          `<button class="companion-pick ${x.id === c.id ? 'is-active' : ''} ${x.joined ? '' : 'is-off'}" data-adv-action="select-companion" data-companion="${x.id}" type="button" aria-pressed="${x.id === c.id}" style="--c:${x.color}"><span class="companion-pick-dot" aria-hidden="true"></span>${x.joined ? x.name : '？？？'}</button>`
      )
      .join('');
    const pips = Array.from({ length: bond.cap }, (_, i) => `<i class="${i < bond.level ? 'is-on' : ''}"></i>`).join('');
    return `
      <section class="companion-showcase" data-companion="${c.id}" style="--c:${c.color};--c-glow:${c.glow}" aria-label="伙伴展示区">
        <div class="companion-stage">
          <span class="companion-stage-ring" aria-hidden="true"></span>
          <canvas id="companion-preview" width="360" height="260" aria-label="${c.name}的伙伴展示"></canvas>
          <span class="companion-stage-name">${c.joined ? c.name : '？？？'} <small>${c.joined ? c.en : '尚未相遇'}</small></span>
        </div>
        <div class="companion-profile">
          <div class="companion-profile-head">
            <div><strong>${c.joined ? c.name : '尚未相遇的伙伴'}</strong><span>${c.joined ? `${c.title} · ${c.force}` : `${encWorld?.name || '旅途'}的途中等着你`}</span></div>
            <span class="companion-status ${c.joined ? (inParty ? 'is-party' : '') : 'is-off'}">${status}</span>
          </div>
          <div class="companion-bond"><span>默契 Lv.${bond.level} · ${bond.text}</span><div class="companion-bond-pips" aria-hidden="true">${pips}</div><em>${bond.next ? `再一起经历 ${bond.next} 段对话就能更亲近` : '已经心意相通'}</em></div>
          <p class="companion-daily">“${c.joined ? daily : '走近它、和它说说话，也许就会多一位一起看世界的伙伴。'}”</p>
          <p class="companion-intro">${c.joined ? c.desc : encWorld ? `它正在「${encWorld.name}」的途中等着你——走近那枚金色微光，就能遇见它。` : '在旅途中与它相遇之后，它会愿意陪你一起走向生命的源头。'}</p>
          <div class="companion-profile-aid"><b>${c.aid.name}</b><span>${c.joined ? `${c.force} · ${aidMeta}` : '相遇并同行后解锁'}</span><p>${c.aid.desc}</p></div>
          <div class="companion-picker" role="group" aria-label="选择要展示的伙伴">${picker}</div>
        </div>
      </section>`;
  }

  _startCompanionPreview() {
    this._stopCompanionPreview();
    const canvas = document.getElementById('companion-preview');
    if (!canvas) return;
    const id = this._advCompanionId || 'moss';
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const t0 = performance.now();
    const draw = () => {
      if (this.els.overlayAdventure.classList.contains('hidden') || this._advTab !== 'companions' || !document.getElementById('companion-preview')) {
        this._compRaf = null;
        return;
      }
      const t = (performance.now() - t0) / 1000;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      // 地面投影
      ctx.fillStyle = 'rgba(6, 22, 34, 0.26)';
      ctx.beginPath();
      ctx.ellipse(w / 2, h - 34, 86, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      // 围绕伙伴缓缓漂浮的光点，让待机画面更有生命力
      for (let i = 0; i < 6; i += 1) {
        const a = t * 0.5 + i * 1.05;
        const px = w / 2 + Math.cos(a) * (72 + i * 7);
        const py = h / 2 + Math.sin(a * 1.3) * 46 - 6;
        ctx.globalAlpha = 0.18 + 0.16 * (0.5 + 0.5 * Math.sin(t * 2 + i));
        ctx.fillStyle = '#fff6c4';
        ctx.beginPath();
        ctx.arc(px, py, 2.4 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      drawCompanion(ctx, id, w / 2, h - 46, t, 1, 6, { fly: id === 'aeri', phase: 0.4 });
      this._compRaf = requestAnimationFrame(draw);
    };
    draw();
  }

  _stopCompanionPreview() {
    if (this._compRaf) {
      cancelAnimationFrame(this._compRaf);
      this._compRaf = null;
    }
  }

  /** 进化仪式：在进化展示台上播放一段短暂的光爆动画（不阻塞界面与提示）。 */
  _playEvoRitual() {
    const stage = this.els.advBody?.querySelector('.evo-stage');
    if (!stage) return;
    stage.classList.remove('is-evolving');
    void stage.offsetWidth;
    stage.classList.add('is-evolving');
    if (this._evoRitualTimer) window.clearTimeout(this._evoRitualTimer);
    this._evoRitualTimer = window.setTimeout(() => {
      stage.classList.remove('is-evolving');
      this._evoRitualTimer = null;
    }, 1150);
  }

  _handleAdventureAction(action, el) {
    const save = this.save;
    // 9.0 实物图鉴：点开纪念品 / 商店收藏看大图与来历
    if (action === 'inspect-souvenir') {
      this.audio.click?.();
      const id = el.dataset.souvenir || el.dataset.item;
      if (id) this._openItemDetail('souvenir', id);
      return;
    }
    if (action === 'inspect-item') {
      this.audio.click?.();
      const id = el.dataset.item || el.dataset.shopItem;
      if (id) this._openItemDetail('item', id);
      return;
    }
    if (action === 'close-item') {
      this.audio.click?.();
      this._closeModal('item');
      return;
    }
    if (action === 'go-shop') {
      this.audio.click?.();
      this._closeModal('item');
      this.openAdventure('shop');
      return;
    }
    if (action === 'go-level') {
      const id = el.dataset.level;
      const world = getWorldByLevel(id) || getWorldDef(id);
      if (!world || world.status !== 'ready' || !world.levelId) return;
      if (!isLevelUnlocked(save, id)) {
        this.audio.click?.();
        this.toast(`尚未解锁：${world.unlock?.text || '先通关上一章'}`, 'warn', 2400);
        return;
      }
      this.audio.click?.();
      this.audio.unlock?.();
      this._closeModal('item');
      this._closeModal('adventure');
      this.game.newGame(id);
      return;
    }
    if (action === 'enter-world') {
      const world = getWorldDef(el.dataset.world);
      if (!world) return;
      if (world.status !== 'ready' || !world.levelId) {
        this.toast(
          world.unlock?.type === 'wip' ? `${world.name}将在后续大型更新开放，敬请期待` : `${world.name}仍在开发中，下一阶段开放，敬请期待`,
          'info',
          2400
        );
        return;
      }
      if (!isLevelUnlocked(save, world.levelId)) {
        this.toast(`尚未解锁：${world.unlock?.text || '先通关上一章'}`, 'warn', 2400);
        return;
      }
      this._closeModal('adventure');
      this.game.newGame(world.levelId);
      return;
    }
    if (action === 'enter-level') {
      const id = el.dataset.level;
      const world = getWorldByLevel(id) || getWorldDef(id);
      if (!world || world.status !== 'ready' || !world.levelId) {
        this.toast(
          world?.unlock?.type === 'wip' ? `${world.name}将在后续大型更新开放，敬请期待` : `${world?.name || '该世界'}仍在开发中，敬请期待`,
          'info',
          2300
        );
        return;
      }
      if (!isLevelUnlocked(save, id)) {
        this.toast(`尚未解锁：${world.unlock?.text || '先通关上一章'}`, 'warn', 2400);
        return;
      }
      this._closeModal('adventure');
      this.game.newGame(id);
      return;
    }
    // 6.2：伙伴展示区——切换要展示的伙伴
    if (action === 'select-companion') {
      const id = el.dataset.companion;
      if (id && COMPANIONS.some((c) => c.id === id)) {
        this._advCompanionId = id;
        this.audio.click?.();
        this._renderAdventure();
      }
      return;
    }
    // 5.0 心声回响：切换某位伙伴的「同行 / 待命」（每次出发最多 2 位同行）
    if (action === 'toggle-party') {
      const id = el.dataset.companion;
      const res = togglePartyMember(save, id);
      if (!res.ok) {
        if (res.reason === 'full') this.toast(`最多只能带 ${PARTY_LIMIT} 位伙伴同行——先让一位回营火休息吧`, 'warn', 2400);
        else if (res.reason === 'min') this.toast('至少留一位伙伴同行吧，路上好有个照应', 'info', 2300);
        else this.toast('还没有与这位伙伴相遇', 'info', 2200);
        return;
      }
      this.saveSystem.save(save);
      this.audio.checkpoint?.();
      const changed = COMPANIONS.find((c) => c.id === id);
      const added = res.party.includes(id);
      this.toast(added ? `${changed?.name || '伙伴'} 加入同行：${partyNames(res.party)}（${res.party.length}/${PARTY_LIMIT}）` : `${changed?.name || '伙伴'} 回营火休息：同行 ${partyNames(res.party)}（${res.party.length}/${PARTY_LIMIT}）`, 'success', 2300);
      this._renderAdventure();
      return;
    }
    if (action === 'buy-item') {
      const id = el.dataset.item;
      const res = this.game.buyShopItem?.(id);
      if (!res) return;
      if (!res.ok) {
        if (res.reason === 'poor') this.toast(`金币不足：还需要 ${res.item.price - (Number(save.wallet) || 0)} 金币`, 'warn', 2200);
        else if (res.reason === 'owned') this.toast('这件纪念品已经收藏过了', 'info', 1800);
        return;
      }
      this.audio.checkpoint?.();
      this._renderAdventure();
      this._refreshItemDetail();
      this.syncHome();
      return;
    }
    if (action === 'evolve') {
      const res = evolveDino(save);
      if (!res.ok) {
        this.toast(res.reason, 'warn', 2300);
        return;
      }
      this.saveSystem.save(save);
      this.game.refreshMods?.();
      this.audio.checkpoint?.();
      const skill = SKILLS.find((s) => s.id === res.evo.unlockSkill);
      this.toast(`进化成功！豆豆进化为「${res.evo.name}」${skill ? `，解锁「${skill.name}」` : ''}`, 'success', 3200);
      this._renderAdventure();
      this._playEvoRitual();
      this.syncHome();
      return;
    }
    if (action === 'upgrade') {
      const id = el.dataset.upgrade;
      const res = buyUpgrade(save, id);
      if (!res.ok) {
        this.toast(res.reason, 'warn', 2300);
        return;
      }
      this.saveSystem.save(save);
      this.game.refreshMods?.();
      this.audio.coin?.();
      const def = getUpgradeDef(id);
      this.toast(`${def.name} 升至 Lv.${res.level}！`, 'success', 2200);
      this._renderAdventure();
      this.syncHome();
    }
  }

  openHelp() {
    this.els.overlayHelp.classList.remove('hidden');
    const closeBtn = this.els.overlayHelp.querySelector('.panel-close');
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  /** 打开故事简介弹窗；startAfter 为 true 表示读完后直接开始当前冒险。 */
  openStory(startAfter = false) {
    if (!this.els.overlayStory) return;
    this._storyStartAfter = Boolean(startAfter);
    this.els.overlayStory.classList.remove('hidden');
    const focusBtn = startAfter ? this.els.btnStoryStart : this.els.btnStorySkip;
    if (focusBtn) focusBtn.focus({ preventScroll: true });
  }

  _finishStory(startAfter = false) {
    this.save.storySeen = true;
    this.saveSystem.save(this.save);
    if (this.els.overlayStory) this.els.overlayStory.classList.add('hidden');
    this._blurActive();
    if (startAfter) {
      this.audio.unlock();
      this.game.newGame(currentAdventureLevel(this.save));
    }
  }

  _closeModal(name) {
    const map = {
      adventure: this.els.overlayAdventure,
      story: this.els.overlayStory,
      help: this.els.overlayHelp,
      settings: this.els.overlaySettings,
      confirm: this.els.overlayConfirm,
      item: this.els.overlayItem,
    };
    if (name === 'story') {
      // 关闭故事：视为已阅读（下次不再自动弹出开场故事，可从「故事」按钮重播）
      this.save.storySeen = true;
      this.saveSystem.save(this.save);
    }
    if (name === 'adventure') {
      this._stopEvoPreview();
      // 8.0：纪念商店 / 纪念堂购买后回到首页时同步钱包与旅者档案
      if (this.game && this.game.state === 'menu') this.syncHome();
    }
    if (name === 'settings') {
      // 关闭设置时，确认框也一并关闭
      this.els.overlayConfirm.classList.add('hidden');
    }
    const overlay = map[name];
    if (!overlay) return;
    overlay.classList.add('hidden');
    if (name !== 'confirm' && this.game.state === 'menu') {
      this._blurActive();
    } else if (name === 'confirm') {
      // 从确认框返回设置界面时，把焦点还给“重置全部存档”按钮
      if (!this.els.overlaySettings.classList.contains('hidden')) {
        this.els.btnResetSave.focus({ preventScroll: true });
      }
    }
  }
}

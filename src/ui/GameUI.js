// 界面层：负责所有 DOM 界面（首页、HUD、暂停、结算、操作说明、设置）与游戏逻辑之间的联动。
// Canvas 只负责游戏画面；按钮、弹窗、HUD 均为原生 DOM，便于键盘/触屏操作与自动化测试。

import { FRUIT_TOTAL } from '../game/config.js';
import { ViewportManager } from './ViewportManager.js';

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
      'btn-level-forest', 'btn-level-ice', 'ice-level-sub', 'hud-crystal', 'hud-crystal-count',
      'hud-hearts', 'hud-coins', 'hud-fruits', 'hud-time', 'hud-zone-level', 'hud-zone-name', 'hud-center', 'boss-bar', 'boss-name',
      'boss-hp-text', 'boss-fill', 'btn-mute', 'btn-pause', 'skill-dash', 'skill-attack', 'skill-fire',
      'zone-banner', 'zone-banner-en', 'zone-banner-name', 'zone-banner-desc', 'toast',
      'touch-controls', 'overlay-pause', 'btn-resume', 'btn-restart', 'btn-pause-home',
      'overlay-result', 'result-panel', 'result-kicker', 'result-title', 'result-desc', 'result-stats',
      'result-score', 'btn-result-retry', 'btn-result-home',
      'overlay-help', 'overlay-settings', 'overlay-confirm', 'btn-confirm-reset',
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
      btnResultRetry: this._els['btn-result-retry'],
      btnResultHome: this._els['btn-result-home'],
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
      rotateHint: this._els['rotate-hint'],
      btnRotateContinue: this._els['btn-rotate-continue'],
    };

    this.skillEls = {
      dash: this._els['skill-dash'],
      attack: this._els['skill-attack'],
      fire: this._els['skill-fire'],
    };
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
      },
    });
    this.viewportManager.init();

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
    this.els.overlayPause.classList.add('hidden');
    this.els.overlayResult.classList.add('hidden');
    this.els.overlayHelp.classList.add('hidden');
    this.els.overlaySettings.classList.add('hidden');
    this.els.overlayConfirm.classList.add('hidden');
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

  enterGameplay() {
    this._blurActive();
    this._clearTransient();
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
  }

  // ================================================================== 首页

  syncHome() {
    const save = this.save;
    const run = save.run && save.run.active ? save.run : null;
    const runPrefix = run && run.levelId === 'ice' ? '冰雪洞穴 · ' : '';

    if (run) {
      this.els.btnContinue.disabled = false;
      this.els.continueSub.textContent = `${runPrefix}第 ${Math.min(4, (run.checkpointIndex || 0) + 1)} 段 · ${run.coins || 0} 金币`;
    } else {
      this.els.btnContinue.disabled = true;
      this.els.continueSub.textContent = '暂无存档';
    }

    const ice = save.levels?.ice;
    const iceCleared = Boolean(ice?.cleared);
    if (this.els.iceLevelSub) this.els.iceLevelSub.textContent = iceCleared ? '已通关' : 'FROST';
    this.els.btnLevelIce?.classList.toggle('is-cleared', iceCleared);
    const iceNewTag = this.els.btnLevelIce?.querySelector('.tag-new');
    if (iceNewTag) iceNewTag.style.display = iceCleared ? 'none' : '';
    const iceLine = ice?.best ? `<div class="record-sub">冰雪洞穴 最佳 ${ice.best.score} 分</div>` : '';

    const totalCoins = save.stats?.totalCoins || 0;
    const wins = save.stats?.wins || 0;
    const best = save.best;
    if (best) {
      this.els.homeRecord.innerHTML = `
        <div class="record-line"><span class="record-tag">最佳纪录</span><span>${best.score} 分</span></div>
        <div class="record-sub">用时 ${formatTime(best.time)} · 金币 ${best.coins} · 星星果实 ${best.fruits}/${best.fruitTotal || FRUIT_TOTAL}</div>
        <div class="record-sub">累计金币 ${totalCoins} · 已通关 ${wins} 次</div>
        ${iceLine}
      `;
    } else {
      this.els.homeRecord.innerHTML = `
        <div class="record-line"><span class="record-tag">冒险日志</span><span>累计金币 ${totalCoins}</span></div>
        <div class="record-sub">还没有通关纪录，向右出发去创造第一个吧！</div>
        ${iceLine}
      `;
    }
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
    const levelPrefix = info.levelId === 'ice' && info.levelName ? info.levelName : '';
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

    // 技能冷却
    for (const key of ['dash', 'attack', 'fire']) {
      const el = this.skillEls[key];
      const st = info[key];
      if (!el || !st) continue;
      const cooling = st.cd > 0.03;
      const active = Boolean(st.active);
      const ratio = cooling ? clamp(1 - st.cd / st.max, 0, 1) : 1;
      const stateKey = active ? 'active' : cooling ? 'cooling' : 'ready';
      const text = active ? '发动' : cooling ? `${Math.max(0, st.cd).toFixed(1)}s` : '就绪';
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

    // Boss 血条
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
    this.els.stage.dataset.screen = 'paused';
    this.els.touch.classList.add('hidden');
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

  // ================================================================== 结算

  showResult(result) {
    if (!result) return;
    this._clearTransient();
    this._blurActive();
    this.els.hud.classList.add('hidden');
    this.els.touch.classList.add('hidden');
    this.els.fx.classList.remove('hit');
    this.els.overlayPause.classList.add('hidden');
    this.els.bossBar.classList.add('hidden');

    const panel = this.els.resultPanel;
    const won = Boolean(result.won);
    const isIce = result.levelId === 'ice';
    panel.classList.toggle('is-win', won);
    panel.classList.toggle('is-lose', !won);

    if (won) {
      const iceDesc = result.chestOpened
        ? '小恐龙豆豆用冰晶钥匙解开了晶柱结界，穿过霜之门，还顺手找到了隐藏宝箱！'
        : '小恐龙豆豆用冰晶钥匙解开了晶柱结界，穿过霜之门，霜语冰窟重现光芒。';
      this.els.resultKicker.textContent = isIce ? 'STAGE CLEAR' : 'ADVENTURE COMPLETE';
      this.els.resultTitle.textContent = isIce ? '洞穴通关！' : '冒险成功！';
      this.els.resultDesc.textContent = isIce
        ? iceDesc
        : result.chestOpened
          ? '小恐龙豆豆抵达了森林之门，还顺手找到了隐藏宝箱！'
          : '小恐龙豆豆抵达了传说中的森林之门，微光森林恢复了平静。';
      this.els.resultStats.innerHTML = `
        <div class="result-stat"><span class="stat-label">金币</span><span class="stat-value">${result.coins}</span></div>
        <div class="result-stat is-highlight"><span class="stat-label">星星果实</span><span class="stat-value">${result.fruits}<small> / ${result.fruitTotal}</small></span></div>
        <div class="result-stat"><span class="stat-label">通关时间</span><span class="stat-value">${formatTime(result.time)}</span></div>
      `;
      this.els.resultScore.innerHTML = `
        <span>${isIce ? '本关得分' : '总得分'}</span><strong>${result.score}</strong>
        ${result.isNewBest
          ? '<span class="new-record">NEW RECORD</span>'
          : `<span>历史最佳 ${result.bestScore}</span>`}
        <span>时间奖励 +${result.timeBonus ?? 0}</span>
      `;
      this.els.btnResultRetry.textContent = '重新挑战';
      this.els.btnResultHome.textContent = '返回首页';
    } else {
      this.els.resultKicker.textContent = 'ADVENTURE FAILED';
      this.els.resultTitle.textContent = '游戏结束';
      this.els.resultDesc.textContent = `小恐龙豆豆在${result.zoneName || '森林'}倒下了……别灰心，调整节奏再试一次吧！`;
      this.els.resultStats.innerHTML = `
        <div class="result-stat"><span class="stat-label">本次金币</span><span class="stat-value">${result.coins}</span></div>
        <div class="result-stat"><span class="stat-label">星星果实</span><span class="stat-value">${result.fruits}<small> / ${result.fruitTotal}</small></span></div>
        <div class="result-stat"><span class="stat-label">冒险时间</span><span class="stat-value">${formatTime(result.time)}</span></div>
      `;
      this.els.resultScore.innerHTML = `
        <span>本次冒险止步于</span><span class="result-zone">${result.zoneName || '微光森林'}</span>
        <span>下一次一定能走得更远！</span>
      `;
      this.els.btnResultRetry.textContent = '重新挑战';
      this.els.btnResultHome.textContent = '返回主菜单';
    }

    this.els.stage.dataset.screen = 'result';
    this.els.overlayResult.classList.remove('hidden');
    if (this._resultFocusTimer) window.clearTimeout(this._resultFocusTimer);
    this._resultFocusTimer = window.setTimeout(() => {
      if (!this.els.overlayResult.classList.contains('hidden')) {
        this.els.btnResultRetry.focus({ preventScroll: true });
      }
      this._resultFocusTimer = null;
    }, 60);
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
      this.game.newGame();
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
      this.audio.click();
      this.game.newGame('ice');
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

    // 键盘：Esc 关闭首页的弹窗（暂停/继续的 Esc 由 InputManager 统一处理）
    window.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' && event.code !== 'Escape') return;
      if (!els.overlayConfirm.classList.contains('hidden')) {
        event.preventDefault();
        this._closeModal('confirm');
      } else if (!els.overlaySettings.classList.contains('hidden')) {
        event.preventDefault();
        this._closeModal('settings');
      } else if (!els.overlayHelp.classList.contains('hidden')) {
        event.preventDefault();
        this._closeModal('help');
      }
    });
  }

  openHelp() {
    this.els.overlayHelp.classList.remove('hidden');
    const closeBtn = this.els.overlayHelp.querySelector('.panel-close');
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  _closeModal(name) {
    const map = {
      help: this.els.overlayHelp,
      settings: this.els.overlaySettings,
      confirm: this.els.overlayConfirm,
    };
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

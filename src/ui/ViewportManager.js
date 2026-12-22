// 视口与屏幕方向管理
// 负责移动端浏览器可见视口测量、横竖屏判定、舞台适配、安全区避让以及“请横屏游玩”遮罩的显示。
//
// 设计要点：
// 1. 不依赖单一来源判断方向：综合 visualViewport / innerWidth·innerHeight / 文档客户区 / 屏幕方向信号；
// 2. visualViewport 在部分 Android 浏览器旋转后会继续返回旧尺寸，与窗口方向冲突时用屏幕方向裁决，
//    仍无法判断时以窗口尺寸为准，避免舞台停留在竖屏的小尺寸；
// 3. 拿不到可靠尺寸时宁可隐藏旋转遮罩（fail-open），并始终提供“仍然竖屏继续”出口，绝不把玩家困在遮罩里；
// 4. 监听 resize / orientationchange / visualViewport / Screen Orientation API / 前台恢复，并在旋转后多次延迟重算，
//    覆盖地址栏、底部导航栏收起展开的过渡期。

const STAGE_WIDTH = 960;
const STAGE_HEIGHT = 540;
const STAGE_FILL = 0.975;
// 高度比宽度多出这么多像素才算需要旋转提示的竖屏，避免近正方形窗口误判
const PORTRAIT_MIN_GAP = 24;
// 旋转后浏览器 UI 过渡期间的补算时间点（毫秒）
const SETTLE_DELAYS = [0, 80, 240, 560];

function toPositive(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function toFinite(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/** 读取屏幕方向信号（优先 Screen Orientation API，其次旧版 window.orientation），无法判断时返回 null。 */
export function readScreenLandscape(env = {}) {
  const so = env.screenOrientation !== undefined
    ? env.screenOrientation
    : (typeof screen !== 'undefined' ? screen.orientation : null);
  if (so && typeof so.type === 'string') {
    if (so.type.startsWith('landscape')) return true;
    if (so.type.startsWith('portrait')) return false;
  }
  const legacy = env.legacyOrientation !== undefined
    ? env.legacyOrientation
    : (typeof window !== 'undefined' ? window.orientation : undefined);
  if (typeof legacy === 'number') {
    if (Math.abs(legacy) === 90) return true;
    if (legacy === 0 || Math.abs(legacy) === 180) return false;
  }
  return null;
}

/**
 * 汇总多来源视口尺寸，返回实际可见的宽高与视觉视口偏移。
 * 纯函数，便于自动化测试各种“过期 / 缺失 / 冲突”的输入组合。
 */
export function resolveViewportMetrics({
  winWidth = 0,
  winHeight = 0,
  docWidth = 0,
  docHeight = 0,
  visual = null,
  screenLandscape = null,
} = {}) {
  let width = toPositive(winWidth) || toPositive(docWidth);
  let height = toPositive(winHeight) || toPositive(docHeight);
  let offsetX = 0;
  let offsetY = 0;
  let source = 'window';

  const vw = visual ? toPositive(visual.width) : 0;
  const vh = visual ? toPositive(visual.height) : 0;
  const scale = visual && Number.isFinite(Number(visual.scale)) && Number(visual.scale) > 0
    ? Number(visual.scale)
    : 1;

  if (vw && vh) {
    const useVisual = () => {
      width = vw;
      height = vh;
      // 视觉视口偏移只在合理范围内采用，异常值归零，避免把容器推出屏幕
      const ox = toFinite(visual.offsetLeft, 0);
      const oy = toFinite(visual.offsetTop, 0);
      offsetX = Math.abs(ox) <= width ? ox : 0;
      offsetY = Math.abs(oy) <= height ? oy : 0;
      source = 'visual';
    };

    if (!width || !height) {
      if (scale <= 1.05) useVisual();
    } else {
      const winLand = width > height + 1;
      const winPort = height > width + 1;
      const vvLand = vw > vh + 1;
      const vvPort = vh > vw + 1;
      const conflict = Math.abs(width - height) > 40 && ((winLand && vvPort) || (winPort && vvLand));

      if (!conflict && scale <= 1.05) {
        // 正常情况：以可见视口（排除地址栏 / 底部导航栏）为准
        useVisual();
      } else if (conflict && scale <= 1.05) {
        // 方向冲突：说明其中一组是旋转前的旧值，用屏幕方向裁决；无信号时保留窗口尺寸
        if (screenLandscape === true && vvLand) useVisual();
        else if (screenLandscape === false && vvPort) useVisual();
      }
      // 双指缩放（scale > 1.05）或冲突无解时按窗口尺寸布局，防止舞台随缩放抖动
    }
  }

  if (!width || !height) {
    return { width: 0, height: 0, offsetX: 0, offsetY: 0, source: 'none' };
  }
  return { width, height, offsetX, offsetY, source };
}

export class ViewportManager {
  constructor({ stage, viewport, hint, continueButton, onHintShown, onHintHidden, onTouchChange } = {}) {
    this.stage = stage || null;
    this.viewport = viewport || null;
    this.hint = hint || null;
    this.continueButton = continueButton || null;
    this.onHintShown = onHintShown || (() => {});
    this.onHintHidden = onHintHidden || (() => {});
    this.onTouchChange = onTouchChange || (() => {});

    this.root = document.documentElement;
    this.isTouch = false;

    this._dismissed = false;
    this._hintShown = false;
    this._probe = null;
    this._lastState = null;
    this._destroyed = false;
    this._timers = new Set();
    this._resizeSettle = 0;
    this._bindings = [];

    this._onViewportEvent = this._onViewportEvent.bind(this);
    this._onOrientationChange = this._onOrientationChange.bind(this);
    this._onResume = this._onResume.bind(this);
    this._onVisibilityChange = this._onVisibilityChange.bind(this);
  }

  init() {
    this._createSafeAreaProbe();

    // 兜底出口：方向锁定等情况下玩家可以主动继续，不会被遮罩永久困住
    if (this.continueButton) {
      this._listen(this.continueButton, 'click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        this._dismissed = true;
        this.update();
      });
    }

    // 视口变化来源
    this._listen(window, 'resize', this._onViewportEvent, { passive: true });
    this._listen(window, 'orientationchange', this._onOrientationChange, { passive: true });
    this._listen(window, 'pageshow', this._onResume);
    this._listen(window, 'focus', this._onResume);
    this._listen(document, 'visibilitychange', this._onVisibilityChange);

    if (window.visualViewport) {
      this._listen(window.visualViewport, 'resize', this._onViewportEvent, { passive: true });
      this._listen(window.visualViewport, 'scroll', this._onViewportEvent, { passive: true });
    }

    // Screen Orientation API（不可用时退回 orientationchange）
    const orientation = window.screen && window.screen.orientation;
    if (orientation && typeof orientation.addEventListener === 'function') {
      this._listen(orientation, 'change', this._onOrientationChange);
    } else if (orientation && typeof orientation.addListener === 'function') {
      orientation.addListener(this._onOrientationChange);
      this._bindings.push(() => orientation.removeListener(this._onOrientationChange));
    }

    // 媒体查询变化同样只是“触发重算”，不作为显示遮罩的唯一依据
    this._watchMedia('(pointer: coarse)', () => {
      this._updateTouchMode();
      this.update();
    });
    this._watchMedia('(hover: none)', () => {
      this._updateTouchMode();
      this.update();
    });
    this._watchMedia('(orientation: portrait)', () => this._onOrientationChange());

    this._updateTouchMode(true);
    this.update();
    return this;
  }

  destroy() {
    this._destroyed = true;
    for (const id of this._timers) window.clearTimeout(id);
    this._timers.clear();
    if (this._resizeSettle) window.clearTimeout(this._resizeSettle);
    this._resizeSettle = 0;
    for (const off of this._bindings) {
      try { off(); } catch { /* 忽略清理异常 */ }
    }
    this._bindings = [];
    if (this._probe && this._probe.parentNode) this._probe.parentNode.removeChild(this._probe);
    this._probe = null;
  }

  getState() {
    return this._lastState;
  }

  // ================================================================ 内部实现

  _listen(target, type, handler, options) {
    target.addEventListener(type, handler, options);
    this._bindings.push(() => target.removeEventListener(type, handler, options));
  }

  _watchMedia(query, handler) {
    if (!window.matchMedia) return;
    const mq = window.matchMedia(query);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handler);
      this._bindings.push(() => mq.removeEventListener('change', handler));
    } else if (typeof mq.addListener === 'function') {
      mq.addListener(handler);
      this._bindings.push(() => mq.removeListener(handler));
    }
  }

  _createSafeAreaProbe() {
    if (this._probe) return;
    const probe = document.createElement('div');
    probe.className = 'safe-area-probe';
    probe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(probe);
    this._probe = probe;
  }

  _readSafeArea() {
    if (!this._probe) return { top: 0, right: 0, bottom: 0, left: 0 };
    const cs = window.getComputedStyle(this._probe);
    const px = (value) => {
      const n = parseFloat(value);
      return Number.isFinite(n) && n > 0 ? n : 0;
    };
    return {
      top: px(cs.paddingTop),
      right: px(cs.paddingRight),
      bottom: px(cs.paddingBottom),
      left: px(cs.paddingLeft),
    };
  }

  _detectTouch() {
    const coarse = window.matchMedia('(pointer: coarse)').matches
      || (navigator.maxTouchPoints > 0 && window.matchMedia('(hover: none)').matches);
    return Boolean(coarse);
  }

  _updateTouchMode(force = false) {
    const next = this._detectTouch();
    if (!force && next === this.isTouch) return false;
    this.isTouch = next;
    document.body.classList.toggle('is-touch', next);
    this.onTouchChange(next);
    return true;
  }

  _measure() {
    const docEl = this.root;
    const winWidth = window.innerWidth || docEl.clientWidth || 0;
    const winHeight = window.innerHeight || docEl.clientHeight || 0;
    const vv = window.visualViewport;
    const visual = vv
      ? { width: vv.width, height: vv.height, offsetLeft: vv.offsetLeft, offsetTop: vv.offsetTop, scale: vv.scale }
      : null;
    return resolveViewportMetrics({
      winWidth,
      winHeight,
      docWidth: docEl.clientWidth || 0,
      docHeight: docEl.clientHeight || 0,
      visual,
      screenLandscape: readScreenLandscape(),
    });
  }

  _onViewportEvent() {
    this.update();
    // 浏览器 UI 过渡结束后再校准一次
    if (this._resizeSettle) window.clearTimeout(this._resizeSettle);
    this._resizeSettle = window.setTimeout(() => {
      this._resizeSettle = 0;
      if (!this._destroyed) this.update();
    }, 180);
  }

  _onOrientationChange() {
    this._scheduleSettle(SETTLE_DELAYS);
  }

  _onVisibilityChange() {
    if (!document.hidden) this._onResume();
  }

  _onResume() {
    // 从后台 / 浏览器 UI 重新进入前台：重新识别触控与视口
    this._updateTouchMode();
    this._scheduleSettle([0, 120, 420]);
  }

  _scheduleSettle(delays) {
    this.update();
    for (const delay of delays) {
      if (!(delay > 0)) continue;
      const id = window.setTimeout(() => {
        this._timers.delete(id);
        if (!this._destroyed) this.update();
      }, delay);
      this._timers.add(id);
    }
  }

  _applyHint(show) {
    if (!this.hint || show === this._hintShown) return;
    this._hintShown = show;
    this.hint.classList.toggle('is-visible', show);
    this.hint.setAttribute('aria-hidden', String(!show));
    if (show) {
      this.onHintShown();
    } else {
      if (this.hint.contains(document.activeElement)) {
        try { document.activeElement.blur(); } catch { /* 忽略 */ }
      }
      this.onHintHidden();
    }
  }

  /** 重新测量视口并更新舞台缩放、方向状态与旋转遮罩。 */
  update() {
    if (this._destroyed) return this._lastState;
    this._updateTouchMode();
    const measured = this._measure();
    const width = measured.width;
    const height = measured.height;
    const valid = width > 0 && height > 0;
    const orientation = !valid
      ? 'unknown'
      : width > height + 1
        ? 'landscape'
        : height > width + 1
          ? 'portrait'
          : 'square';

    const rawSafe = valid ? this._readSafeArea() : { top: 0, right: 0, bottom: 0, left: 0 };
    // 安全区上限保护：env() 异常时也不至于把可用区域挤没
    const safe = {
      top: Math.min(rawSafe.top, height * 0.2),
      right: Math.min(rawSafe.right, width * 0.2),
      bottom: Math.min(rawSafe.bottom, height * 0.2),
      left: Math.min(rawSafe.left, width * 0.2),
    };
    const safeWidth = Math.max(1, width - safe.left - safe.right);
    const safeHeight = Math.max(1, height - safe.top - safe.bottom);
    const scale = valid ? Math.min(safeWidth / STAGE_WIDTH, safeHeight / STAGE_HEIGHT) * STAGE_FILL : 1;
    const stageX = safe.left + safeWidth / 2;
    const stageY = safe.top + safeHeight / 2;

    const style = this.root.style;
    if (valid) {
      style.setProperty('--app-w', `${width}px`);
      style.setProperty('--app-h', `${height}px`);
      style.setProperty('--app-x', `${measured.offsetX}px`);
      style.setProperty('--app-y', `${measured.offsetY}px`);
      style.setProperty('--stage-scale', scale.toFixed(5));
      style.setProperty('--stage-x', `${stageX.toFixed(2)}px`);
      style.setProperty('--stage-y', `${stageY.toFixed(2)}px`);
    } else {
      // 尺寸暂时无法获取：退回纯 CSS 适配，并隐藏遮罩
      for (const name of ['--app-w', '--app-h', '--app-x', '--app-y', '--stage-scale', '--stage-x', '--stage-y']) {
        style.removeProperty(name);
      }
    }

    // 重新进入横屏后重新武装竖屏提示（本次竖屏内手动“继续”的选择只在当前竖屏状态生效）
    if (orientation === 'landscape' && this._dismissed) this._dismissed = false;

    const showHint = Boolean(
      valid
      && this.isTouch
      && orientation === 'portrait'
      && (height - width) > PORTRAIT_MIN_GAP
      && !this._dismissed,
    );

    this.root.dataset.orientation = orientation;
    this.root.dataset.viewport = measured.source;
    this._applyHint(showHint);

    this._lastState = {
      width,
      height,
      offsetX: measured.offsetX,
      offsetY: measured.offsetY,
      source: measured.source,
      orientation,
      isTouch: this.isTouch,
      showHint,
      dismissed: this._dismissed,
      safe,
      scale,
      stageX,
      stageY,
      stageWidth: STAGE_WIDTH,
      stageHeight: STAGE_HEIGHT,
    };
    return this._lastState;
  }
}

// 输入管理：统一处理键盘与触屏按钮。
// 每个逻辑动作（left/right/jump/dash/attack/fire/pause）都可以来自键盘或触屏。
// pressed / released 只在“按下的那一帧 / 松开的那一帧”出现，由 Game 在每帧末尾清空。

const KEY_MAP = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'jump',
  KeyW: 'jump',
  Space: 'jump',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
  KeyJ: 'attack',
  KeyK: 'fire',
  KeyL: 'shield',
  KeyE: 'dialog',
  // 8.0：X 跳过剧情（对话播放中跳过当前及排队中的全部剧情对话；开场动画中直接跳过动画）
  KeyX: 'skip',
  Escape: 'pause',
};

export class InputManager {
  constructor(target = window) {
    this.target = target;
    this.codes = new Map(); // 物理按键 code -> action
    this.keyboard = new Set(); // 当前按下的动作
    this.pointers = new Map(); // pointerId -> action
    this.pressed = new Set();
    this.released = new Set();

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onBlur = this._onBlur.bind(this);

    target.addEventListener('keydown', this._onKeyDown, { passive: false });
    target.addEventListener('keyup', this._onKeyUp, { passive: false });
    target.addEventListener('blur', this._onBlur);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this._onBlur();
    });
  }

  _isInteractiveTarget(event, action) {
    // Esc（暂停/继续）始终由游戏处理，即使焦点在按钮上。
    if (action === 'pause') return false;
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return false;
    // 当焦点在输入框或按钮上时，把其他按键留给原生交互（弹窗里可用 Enter/Space 操作按钮）。
    return Boolean(target.closest('input, textarea, select, button, a, [contenteditable="true"]'));
  }

  _onKeyDown(event) {
    const action = KEY_MAP[event.code] || KEY_MAP[event.key];
    if (!action) return;
    if (this._isInteractiveTarget(event, action)) return;
    event.preventDefault();

    const wasDown = this.isDown(action);
    if (!wasDown && !event.repeat) this.pressed.add(action);
    this.codes.set(event.code, action);
    this._rebuildKeyboard();
  }

  _onKeyUp(event) {
    const action = KEY_MAP[event.code] || KEY_MAP[event.key];
    if (!action) return;
    if (this._isInteractiveTarget(event, action)) return;
    if (this.codes.has(event.code)) {
      this.codes.delete(event.code);
      this._rebuildKeyboard();
    }
    if (!this.isDown(action)) this.released.add(action);
  }

  _rebuildKeyboard() {
    this.keyboard = new Set(this.codes.values());
  }

  _onBlur() {
    const actions = new Set([...this.keyboard, ...this.pointers.values()]);
    this.codes.clear();
    this.keyboard.clear();
    this.pointers.clear();
    this.pressed.clear();
    actions.forEach((action) => this.released.add(action));
  }

  /** 绑定触屏按钮（任何带 data-action 的元素）。支持多指同时按。 */
  bindTouch(container) {
    if (!container) return;
    container.querySelectorAll('[data-action]').forEach((button) => {
      const action = button.dataset.action;

      const press = (event) => {
        event.preventDefault();
        event.stopPropagation();
        const wasDown = this.isDown(action);
        this.pointers.set(event.pointerId, action);
        if (!wasDown) this.pressed.add(action);
        button.classList.add('is-down');
        try {
          button.setPointerCapture(event.pointerId);
        } catch {
          /* 某些浏览器不支持 pointer capture，可忽略 */
        }
      };

      const release = (event) => {
        if (!this.pointers.has(event.pointerId)) return;
        this.pointers.delete(event.pointerId);
        const stillDown = [...this.pointers.values()].includes(action);
        if (!stillDown) button.classList.remove('is-down');
        if (!this.isDown(action)) this.released.add(action);
      };

      button.addEventListener('pointerdown', press);
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('lostpointercapture', release);
    });
    container.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  isDown(action) {
    if (this.keyboard.has(action)) return true;
    for (const value of this.pointers.values()) {
      if (value === action) return true;
    }
    return false;
  }

  wasPressed(action) {
    return this.pressed.has(action);
  }

  wasReleased(action) {
    return this.released.has(action);
  }

  /** 读取并消费一次“按下”事件。 */
  consumePressed(action) {
    if (!this.pressed.has(action)) return false;
    this.pressed.delete(action);
    return true;
  }

  /** 每帧末尾调用：清除边沿事件，保留持续按住状态。 */
  clearFrame() {
    this.pressed.clear();
    this.released.clear();
  }
}

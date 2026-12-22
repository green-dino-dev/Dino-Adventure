// requestAnimationFrame 游戏循环：使用 deltaTime 驱动逻辑，与本机帧率解耦。
// 单帧 dt 上限 0.05s，避免切回标签页时角色“瞬移”或穿过平台。

export class GameLoop {
  constructor(callback) {
    this.callback = callback;
    this.running = false;
    this.lastTime = 0;
    this.rafId = 0;
    this._frame = this._frame.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this._frame);
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = 0;
  }

  _frame(now) {
    if (!this.running) return;
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    this.callback(dt, now);
    this.rafId = requestAnimationFrame(this._frame);
  }
}

// 横版跟随摄像机：平滑跟随 + 朝向前瞻 + 边界限制 + 屏幕震动。

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

export class Camera {
  constructor(bounds, view) {
    this.bounds = bounds;
    this.viewWidth = view.width;
    this.viewHeight = view.height;
    this.x = 0;
    this.y = 0;
    this.shakeTime = 0;
    this.shakeDuration = 0;
    this.shakeMagnitude = 0;
    this.offsetX = 0;
    this.offsetY = 0;
    this._shakeSeed = 0;
  }

  get maxX() {
    return Math.max(0, this.bounds.width - this.viewWidth);
  }

  _desired(player) {
    const centerX = player.x + player.width / 2;
    // 玩家位于画面约 36% 处，右侧留出更多前方视野。
    let lookAhead = player.facing * 56;
    if (player.vx > 40) lookAhead += 28;
    else if (player.vx < -40) lookAhead -= 20;
    const desired = centerX - this.viewWidth * 0.36 + lookAhead;
    return clamp(desired, 0, this.maxX);
  }

  snapTo(player) {
    this.x = this._desired(player);
    this.offsetX = 0;
    this.offsetY = 0;
    this.shakeTime = 0;
  }

  update(dt, player) {
    const desired = this._desired(player);
    const factor = 1 - Math.exp(-6 * dt);
    this.x += (desired - this.x) * factor;
    this.x = clamp(this.x, 0, this.maxX);
    this._updateShake(dt);
  }

  addShake(magnitude = 6, duration = 0.25) {
    if (magnitude >= this.shakeMagnitude || this.shakeTime <= 0) {
      this.shakeMagnitude = magnitude;
      this.shakeDuration = duration;
      this.shakeTime = duration;
      this._shakeSeed = Math.random() * 100;
    }
  }

  _updateShake(dt) {
    if (this.shakeTime <= 0) {
      this.offsetX = 0;
      this.offsetY = 0;
      this.shakeMagnitude = 0;
      return;
    }
    this.shakeTime = Math.max(0, this.shakeTime - dt);
    const k = this.shakeDuration > 0 ? this.shakeTime / this.shakeDuration : 0;
    const t = (this.shakeDuration - this.shakeTime) * 70 + this._shakeSeed;
    this.offsetX = Math.sin(t * 1.9) * this.shakeMagnitude * k;
    this.offsetY = Math.cos(t * 2.7) * this.shakeMagnitude * 0.7 * k;
  }
}

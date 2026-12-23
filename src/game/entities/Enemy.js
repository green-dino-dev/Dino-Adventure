// 敌人：森林史莱姆、飞行小怪（林间小蝙蝠）与最终 Boss「遗迹守卫 · 苔藓巨像」。
// 每个敌人都有独立 AI、生命值、受击反馈与原创像素绘制。

import { BOSS, WORLD } from '../config.js';
import { GROUND_TOP } from '../levels/ForestLevel.js';

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function hash(n) {
  const v = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
}

const WHITE_PALETTE = {
  body: '#ffffff', bodyDark: '#ffffff', bodyLight: '#ffffff', belly: '#ffffff',
  eye: '#ffffff', pupil: '#ffffff', mouth: '#ffffff', wing: '#ffffff', wingDark: '#ffffff',
  wingLight: '#ffffff', foot: '#ffffff', glow: '#ffffff', rune: '#ffffff', mouthGlow: '#ffffff',
};

export class Enemy {
  constructor(def, options = {}) {
    this.id = def.id;
    this.type = def.type;
    this.def = def;
    this.alive = true;
    this.hurtFlash = 0;
    this.hitShowTimer = 0;
    this.animTime = 0;
    this.phase = hash(def.x ?? def.cx ?? 1) * 6.28;
    this.facing = 1;

    if (this.type === 'slime') {
      this.x = def.x;
      this.y = def.y;
      this.w = 40;
      this.h = 30;
      this.minX = def.minX;
      this.maxX = def.maxX;
      this.speed = def.speed;
      this.vx = Math.random() < 0.5 ? -def.speed : def.speed;
      this.hp = def.hp;
      this.maxHp = def.hp;
      this.drop = def.drop ?? 2;
      this.hurtTimer = 0;
      this.knockDir = 0;
    } else if (this.type === 'bat') {
      this.w = 34;
      this.h = 24;
      this.cx = def.cx;
      this.cy = def.cy;
      this.ampX = def.ampX;
      this.ampY = def.ampY;
      this.speed = def.speed;
      this.t = this.phase;
      this.x = def.cx - this.w / 2;
      this.y = def.cy - this.h / 2;
      this.hp = def.hp;
      this.maxHp = def.hp;
      this.drop = def.drop ?? 1;
    } else if (this.type === 'boss') {
      this.x = def.x;
      this.y = def.y;
      this.w = BOSS.width;
      this.h = BOSS.height;
      this.minX = BOSS.patrolMinX;
      this.maxX = BOSS.patrolMaxX;
      this.hp = options.bossHp ?? BOSS.maxHp;
      this.maxHp = BOSS.maxHp;
      this.drop = def.drop ?? 10;
      this.state = 'sleep'; // sleep → active
      this.timer = 0.9;
      this.vx = 0;
      this.vy = 0;
      this.onGround = true;
      this.wasJumping = false;
      this.facing = -1;
      this.slams = 0;
    } else if (this.type === 'frost') {
      // 冰霜哨兵：固定站位，发现玩家后蓄力并发射冰晶弹
      this.w = 34;
      this.h = 42;
      this.x = def.x;
      this.y = def.y;
      this.hp = def.hp ?? 3;
      this.maxHp = this.hp;
      this.drop = def.drop ?? 3;
      this.range = def.range ?? 360;
      this.cooldown = def.cooldown ?? 2.4;
      this.timer = 0.9 + (this.phase % 1) * 0.8;
      this.charge = 0;
      this.chargeTime = 0.42;
      this.facing = -1;
    }
  }

  get centerX() {
    return this.x + this.w / 2;
  }

  get centerY() {
    return this.y + this.h / 2;
  }

  get isBoss() {
    return this.type === 'boss';
  }

  /** 用于碰撞判定的核心区域（比视觉略小一点，手感更宽容）。 */
  getHitRect() {
    if (this.type === 'slime') return { x: this.x + 4, y: this.y + 3, w: this.w - 8, h: this.h - 3 };
    if (this.type === 'bat') return { x: this.x + 5, y: this.y + 3, w: this.w - 10, h: this.h - 6 };
    if (this.type === 'frost') return { x: this.x + 4, y: this.y + 4, w: this.w - 8, h: this.h - 6 };
    return { x: this.x + 10, y: this.y + 6, w: this.w - 20, h: this.h - 8 };
  }

  wake() {
    if (this.type !== 'boss' || this.state !== 'sleep') return false;
    this.state = 'active';
    this.timer = 0.75;
    this.onGround = true;
    this.wasJumping = false;
    return true;
  }

  /** 受到伤害；返回 true 表示本次伤害导致死亡。 */
  takeDamage(amount, fromDir = 1) {
    if (!this.alive) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.hurtFlash = 0.15;
    this.hitShowTimer = 1.4;
    if (this.type === 'slime') {
      this.hurtTimer = 0.22;
      this.knockDir = fromDir;
      if (this.state !== 'sleep') this.facing = fromDir >= 0 ? -1 : 1; // 面向攻击来源
    }
    if (this.hp <= 0) {
      this.alive = false;
      return true;
    }
    return false;
  }

  update(dt, game) {
    if (!this.alive) return;
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    this.hitShowTimer = Math.max(0, this.hitShowTimer - dt);
    this.animTime += dt;

    if (this.type === 'slime') {
      if (this.hurtTimer > 0) {
        this.hurtTimer = Math.max(0, this.hurtTimer - dt);
        this.x = clamp(this.x + this.knockDir * 110 * dt, this.minX, this.maxX);
      } else {
        this.x += this.vx * dt;
        if (this.x <= this.minX) {
          this.x = this.minX;
          this.vx = Math.abs(this.vx);
        } else if (this.x >= this.maxX) {
          this.x = this.maxX;
          this.vx = -Math.abs(this.vx);
        }
        this.facing = this.vx >= 0 ? 1 : -1;
      }
      return;
    }

    if (this.type === 'bat') {
      this.t += dt * this.speed;
      const px = this.cx + Math.sin(this.t) * this.ampX;
      const py = this.cy + Math.sin(this.t * 1.7 + 0.7) * this.ampY;
      const dx = Math.cos(this.t);
      if (Math.abs(dx) > 0.15) this.facing = dx >= 0 ? 1 : -1;
      this.x = px - this.w / 2;
      this.y = py - this.h / 2;
      return;
    }

    if (this.type === 'frost') {
      const player = game.dino;
      if (!player || game.state !== 'playing') return;
      const dx = player.x + player.width / 2 - this.centerX;
      const dy = player.y + player.height / 2 - this.centerY;
      const inRange = Math.abs(dx) <= this.range && Math.abs(dy) < 130;
      if (inRange) this.facing = dx >= 0 ? 1 : -1;
      if (this.charge > 0) {
        // 蓄力中：倒计时结束发射冰晶弹
        this.charge = Math.max(0, this.charge - dt);
        if (this.charge === 0) {
          if (inRange) game.spawnEnemyShard(this);
          else this.timer = 0.5;
        }
      } else if (inRange) {
        this.timer -= dt;
        if (this.timer <= 0) {
          this.charge = this.chargeTime;
          this.timer = this.cooldown;
          game.onFrostCharge?.(this);
        }
      } else {
        this.timer = Math.min(this.timer, 0.7);
      }
      return;
    }

    if (this.type === 'boss') {
      if (this.state !== 'active') return;

      if (!this.onGround) {
        this.vy += BOSS.gravity * dt;
        this.x = clamp(this.x + this.vx * dt, this.minX, this.maxX);
        this.y += this.vy * dt;
        if (this.y + this.h >= GROUND_TOP) {
          this.y = GROUND_TOP - this.h;
          this.vy = 0;
          this.vx = 0;
          this.onGround = true;
          if (this.wasJumping) {
            this.wasJumping = false;
            this.slams += 1;
            game.onBossLand(this);
          }
        }
      } else {
        this.timer -= dt;
        if (this.timer <= 0) {
          const player = game.dino;
          const dx = player.x + player.width / 2 - this.centerX;
          const dist = Math.abs(dx);
          const dir = dx >= 0 ? 1 : -1;
          this.facing = dir;
          const rage = this.hp <= this.maxHp / 3 ? 0.76 : 1;
          this.vx = dir * (dist > 240 ? 170 : 100);
          this.vy = BOSS.jumpVelocity;
          this.onGround = false;
          this.wasJumping = true;
          this.timer = (1.28 + Math.random() * 0.32) * rage;
          game.onBossJump(this);
        }
      }
    }
  }

  draw(ctx, time) {
    if (!this.alive) return;
    if (this.type === 'slime') this._drawSlime(ctx);
    else if (this.type === 'bat') this._drawBat(ctx);
    else if (this.type === 'frost') this._drawFrost(ctx, time);
    else if (this.type === 'boss') this._drawBoss(ctx, time);
  }

  _drawFrost(ctx, time) {
    const cx = this.x + this.w / 2;
    const footY = this.y + this.h;
    const flash = this.hurtFlash > 0;
    const charging = this.charge > 0;
    const chargeK = charging ? 1 - this.charge / this.chargeTime : 0;
    const C = flash
      ? { body: '#ffffff', dark: '#ffffff', light: '#ffffff', core: '#ffffff', eye: '#ffffff' }
      : { body: '#6fc6e8', dark: '#2f6f9c', light: '#c9f4ff', core: '#9ff0ff', eye: '#173b57' };

    // 影子
    ctx.fillStyle = 'rgba(8,28,46,0.30)';
    ctx.beginPath();
    ctx.ellipse(cx, footY + 1, 18, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // 蓄力警示光环
    if (charging) {
      ctx.save();
      ctx.globalAlpha = 0.28 + 0.35 * chargeK;
      ctx.fillStyle = '#ffe27a';
      ctx.beginPath();
      ctx.arc(cx, this.y + 14, 10 + chargeK * 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const hover = Math.sin(this.animTime * 2.4 + this.phase) * 1.6;
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(footY + hover));
    ctx.scale(this.facing >= 0 ? 1 : -1, 1);
    const R = (x, y, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };

    // 底座冰晶
    R(-14, -8, 28, 8, C.dark);
    R(-11, -12, 22, 5, C.body);
    // 立柱主体
    R(-10, -30, 20, 20, C.body);
    R(-7, -34, 14, 5, C.body);
    R(-10, -30, 4, 20, C.light);
    R(6, -30, 4, 20, C.dark);
    R(-14, -24, 5, 10, C.dark);
    R(9, -24, 5, 10, C.dark);
    // 背部小冰刺
    R(-8, -38, 4, 5, C.light);
    R(2, -40, 4, 7, C.light);
    R(-1, -44, 3, 5, C.body);
    // 核心宝石（蓄力时变成暖色并放大）
    const coreColor = charging ? '#ffe27a' : C.core;
    const cs = charging ? 1 + chargeK * 0.35 : 1;
    R(-6 * cs, -24 * cs - (cs - 1) * 6, 5 * cs, 7 * cs, coreColor);
    R(1 * cs, -24 * cs - (cs - 1) * 6, 5 * cs, 7 * cs, coreColor);
    R(-3, -28, 4, 5, '#ffffff');
    // 眼睛（朝向玩家）
    R(2, -22, 3, 3, C.eye);
    R(4, -21, 1, 2, charging ? '#c9461e' : '#1b6f9c');
    R(-6, -22, 2, 2, C.eye);
    ctx.restore();

    // 待机冰晶微粒
    if (Math.sin(time * 2 + this.phase) > 0.86) {
      ctx.fillStyle = 'rgba(200,244,255,0.8)';
      ctx.fillRect(Math.round(cx + 12), Math.round(this.y - 4), 2, 2);
    }
  }

  _drawSlime(ctx) {
    const cx = this.x + this.w / 2;
    const footY = this.y + this.h;
    const flash = this.hurtFlash > 0;
    const C = flash
      ? { body: '#ffffff', dark: '#ffffff', light: '#ffffff', belly: '#ffffff', eye: '#ffffff', pupil: '#ffffff', mouth: '#ffffff' }
      : { body: '#45bfc7', dark: '#2b8f9c', light: '#93f0ea', belly: '#b6f5ee', eye: '#ffffff', pupil: '#173b49', mouth: '#1d4a57' };

    // 影子
    ctx.fillStyle = 'rgba(20,30,25,0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, footY + 1, 19, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    const bounce = Math.abs(Math.sin(this.animTime * 5 + this.phase)) * 3.5;
    const squash = Math.sin(this.animTime * 10 + this.phase) * 0.055;

    ctx.save();
    ctx.translate(Math.round(cx), Math.round(footY - bounce));
    ctx.scale(this.facing >= 0 ? 1 : -1, 1);
    ctx.translate(0, 0);
    ctx.scale(1 + squash, 1 - squash);
    const R = (x, y, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };

    // 身体（像素阶梯圆角）
    R(-17, -7, 34, 7, C.body);
    R(-20, -15, 40, 9, C.body);
    R(-18, -21, 36, 7, C.body);
    R(-13, -26, 26, 6, C.body);
    R(-6, -29, 12, 3, C.body);
    // 暗部
    R(-18, -3, 36, 3, C.dark);
    R(15, -13, 5, 8, C.dark);
    R(-17, -12, 3, 6, C.dark);
    // 亮部
    R(-14, -25, 10, 4, C.light);
    R(-16, -21, 5, 4, C.light);
    R(-8, -28, 5, 2, C.light);
    // 肚子
    R(-8, -11, 18, 6, C.belly);
    R(-5, -13, 12, 2, C.belly);
    // 眼睛
    R(0, -21, 5, 5, C.eye);
    R(8, -21, 5, 5, C.eye);
    R(2, -20, 2, 3, C.pupil);
    R(10, -20, 2, 4, C.pupil);
    // 生气的眉毛
    R(-1, -23, 5, 2, C.dark);
    R(0, -24, 3, 1, C.dark);
    R(8, -24, 3, 1, C.dark);
    R(11, -23, 4, 2, C.dark);
    // 嘴巴与小尖牙
    R(3, -12, 7, 1, C.mouth);
    R(4, -13, 1, 1, C.mouth);
    R(8, -13, 1, 1, C.mouth);
    R(5, -11, 2, 1, C.eye);
    R(8, -11, 2, 1, C.eye);
    // 高光
    R(-12, -24, 3, 2, C.eye);
    ctx.restore();

    this._drawMiniHealth(ctx, cx, this.y - 12);
  }

  _drawBat(ctx) {
    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2;
    const flash = this.hurtFlash > 0;
    const C = flash
      ? { body: '#ffffff', dark: '#ffffff', light: '#ffffff', eye: '#ffffff', pupil: '#ffffff', mouth: '#ffffff', foot: '#ffffff' }
      : { body: '#8a63d2', dark: '#5d3da6', light: '#bea4f2', eye: '#ffe066', pupil: '#402b58', mouth: '#402b58', foot: '#ffffff' };

    ctx.save();
    ctx.translate(Math.round(cx), Math.round(cy));
    ctx.scale(this.facing >= 0 ? 1 : -1, 1);
    const R = (x, y, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };

    const flap = Math.sin(this.animTime * 13 + this.phase);
    const w = flap * 3;
    const lift = flap * 2;

    // 翅膀（左右对称，随扇动上下摆动）
    R(-8, -5 + w, 5, 4, C.dark);
    R(-12, -8 + w, 5, 5, C.body);
    R(-16, -5 + w * 1.3, 5, 4, C.body);
    R(-13, -1 + Math.max(0, -w), 4, 3, C.dark);
    R(-11, -4 + w, 3, 2, C.light);
    R(3, -5 + w, 5, 4, C.dark);
    R(7, -8 + w, 5, 5, C.body);
    R(11, -5 + w * 1.3, 5, 4, C.body);
    R(9, -1 + Math.max(0, -w), 4, 3, C.dark);
    R(8, -4 + w, 3, 2, C.light);

    // 耳朵
    R(-5, -10 + lift * 0.2, 3, 5, C.body);
    R(2, -10 + lift * 0.2, 3, 5, C.body);
    R(-4, -8, 1, 2, C.light);
    R(3, -8, 1, 2, C.light);
    // 身体
    R(-5, -7, 10, 9, C.body);
    R(-4, -8, 8, 2, C.body);
    R(-3, 2, 6, 2, C.dark);
    R(-4, -5, 3, 6, C.light);
    R(-2, -1, 5, 3, C.light);
    // 眼睛
    R(-4, -4, 3, 3, C.eye);
    R(1, -4, 3, 3, C.eye);
    R(-2, -3, 1, 2, C.pupil);
    R(2, -3, 1, 2, C.pupil);
    // 小尖牙
    R(-2, 1, 1, 2, C.foot);
    R(1, 1, 1, 2, C.foot);
    ctx.restore();

    this._drawMiniHealth(ctx, cx, this.y - 10);
  }

  _drawBoss(ctx, time) {
    const flash = this.hurtFlash > 0;
    const awake = this.state === 'active';
    const C = flash
      ? { stone: '#ffffff', dark: '#ffffff', light: '#ffffff', moss: '#ffffff', mossDark: '#ffffff', crack: '#ffffff', glow: '#ffffff', rune: '#ffffff', mouthGlow: '#ffffff' }
      : {
          stone: '#828e89',
          dark: '#57635f',
          light: '#a8b3ab',
          moss: '#61bf5a',
          mossDark: '#3f9a4c',
          crack: '#3d4642',
          glow: awake ? '#9af7ff' : '#48554f',
          rune: awake ? '#ffd36a' : '#b8a477',
          mouthGlow: awake ? '#ffcf6a' : '#3d4642',
        };

    const footX = this.x + this.w / 2;
    const footY = this.y + this.h;
    const airHeight = Math.max(0, GROUND_TOP - (this.y + this.h));

    // 地面阴影（跳起时缩小变淡）
    const sw = Math.max(30, 62 - airHeight * 0.18);
    ctx.fillStyle = `rgba(18,28,22,${0.28 - Math.min(0.16, airHeight * 0.0009)})`;
    ctx.beginPath();
    ctx.ellipse(footX, GROUND_TOP + 2, sw, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(Math.round(footX), Math.round(footY));
    ctx.scale(this.facing >= 0 ? 4 : -4, 4);
    if (!awake && !flash) {
      // 沉睡时轻微呼吸
      const breathe = Math.sin(time * 1.6) * 0.25;
      ctx.scale(1, 1 + breathe * 0.02);
    }
    const R = (x, y, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };

    const inAir = !this.onGround && awake && !flash;

    // 双脚
    R(-11, -4, 8, 4, C.dark);
    R(3, -4, 8, 4, C.dark);
    R(-11, -6, 7, 2, C.stone);
    R(4, -6, 7, 2, C.stone);
    R(-10, -4, 5, 1, C.light);
    R(4, -4, 5, 1, C.light);

    // 躯干
    R(-11, -20, 22, 15, C.stone);
    R(-13, -17, 26, 10, C.stone);
    R(-10, -21, 20, 2, C.stone);
    R(-11, -7, 22, 2, C.dark);
    R(9, -17, 4, 9, C.dark);
    R(-13, -17, 2, 8, C.dark);
    R(-10, -20, 11, 3, C.light);
    R(-13, -17, 3, 7, C.light);
    R(-2, -20, 7, 2, C.light);

    // 石缝
    R(-4, -17, 2, 5, C.crack);
    R(-2, -13, 5, 2, C.crack);
    R(5, -16, 2, 6, C.crack);
    R(5, -10, 3, 2, C.crack);
    // 腹部符文
    R(0, -15, 4, 7, C.rune);
    R(-2, -13, 8, 3, C.rune);
    R(1, -14, 2, 5, flash ? C.rune : awake ? '#fff2c2' : '#d9caa2');
    R(-1, -12, 6, 1, flash ? C.rune : awake ? '#fff2c2' : '#d9caa2');

    // 青苔
    R(-13, -20, 8, 4, C.moss);
    R(-14, -17, 4, 5, C.mossDark);
    R(7, -21, 6, 3, C.moss);
    R(10, -18, 3, 4, C.mossDark);
    R(-8, -9, 7, 3, C.mossDark);
    R(6, -9, 5, 2, C.moss);

    // 手臂
    if (inAir) {
      R(-17, -25, 6, 11, C.dark);
      R(-20, -30, 9, 8, C.stone);
      R(-20, -30, 9, 2, C.light);
      R(-19, -24, 3, 2, C.crack);
      R(11, -25, 6, 11, C.dark);
      R(11, -30, 9, 8, C.stone);
      R(11, -30, 9, 2, C.light);
      R(17, -24, 3, 2, C.crack);
    } else {
      R(-18, -18, 6, 11, C.dark);
      R(-20, -10, 9, 9, C.stone);
      R(-20, -10, 9, 2, C.light);
      R(-18, -5, 4, 3, C.dark);
      R(12, -18, 6, 11, C.dark);
      R(11, -10, 9, 9, C.stone);
      R(11, -10, 9, 2, C.light);
      R(14, -5, 4, 3, C.dark);
      R(-20, -15, 4, 3, C.mossDark);
      R(17, -16, 4, 4, C.mossDark);
    }

    // 头
    R(-7, -27, 14, 8, C.stone);
    R(-5, -29, 10, 3, C.stone);
    R(-7, -20, 14, 2, C.dark);
    R(-6, -28, 7, 2, C.light);
    // 头顶青苔
    R(-6, -30, 6, 3, C.moss);
    R(1, -30, 4, 2, C.mossDark);
    // 眉骨
    R(-7, -25, 14, 2, C.dark);
    R(-6, -24, 5, 1, C.dark);
    R(2, -24, 5, 1, C.dark);
    // 眼睛
    if (awake) {
      R(-4, -23, 3, 2, C.glow);
      R(2, -23, 3, 2, C.glow);
      R(-3, -22, 1, 1, flash ? C.glow : '#ffffff');
      R(3, -22, 1, 1, flash ? C.glow : '#ffffff');
    } else {
      R(-4, -22, 3, 1, C.glow);
      R(2, -22, 3, 1, C.glow);
    }
    // 嘴与发光裂缝
    R(-3, -20, 6, 1, C.mouthGlow);
    if (awake) {
      R(-2, -20, 1, 2, C.mouthGlow);
      R(2, -20, 1, 2, C.mouthGlow);
    }
    ctx.restore();

    // 沉睡时的 Zzz
    if (!awake) {
      ctx.save();
      ctx.fillStyle = 'rgba(238,245,240,0.72)';
      ctx.textAlign = 'center';
      ctx.font = 'bold 15px "Courier New", monospace';
      const drift = Math.sin(time * 1.5) * 3;
      ctx.fillText('z', footX + 44, this.y - 2 + drift * 0.4);
      ctx.font = 'bold 20px "Courier New", monospace';
      ctx.fillText('Z', footX + 58, this.y - 18 + drift * 0.6);
      ctx.restore();
    }
  }

  _drawMiniHealth(ctx, cx, y) {
    if (this.hitShowTimer <= 0 || this.isBoss) return;
    const w = 34;
    const h = 5;
    const ratio = clamp(this.hp / this.maxHp, 0, 1);
    ctx.fillStyle = 'rgba(20,28,24,0.82)';
    ctx.fillRect(cx - w / 2 - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#ff7a6b';
    ctx.fillRect(cx - w / 2, y, w * ratio, h);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(cx - w / 2, y, w * ratio, 1.5);
  }
}

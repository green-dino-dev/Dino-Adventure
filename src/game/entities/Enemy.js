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
    // 9.0：dormant = 预先站在场景中但尚未被唤醒（沉睡姿态：不行动、不伤人、不可被攻击）
    this.dormant = Boolean(def.dormant);
    this.wakeFlash = 0;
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
      this.variant = def.variant === 'frost' ? 'frost' : def.variant === 'lava' ? 'lava' : def.variant === 'sky' ? 'sky' : def.variant === 'eon' ? 'eon' : 'moss';
      this.attack = 'idle';
      this.telegraph = 0;
      this.attackTimer = 0;
      this.stunTimer = 0;
      this.attackIndex = 0;
      this.phase2 = false;
      if (this.variant === 'frost') {
        // 第二章 Boss「冰霜巨兽」：独立竞技场、三段攻击循环（跳砸 → 冲锋 → 冰晶弹幕）
        this.x = def.x;
        this.y = def.y;
        this.w = def.w ?? 92;
        this.h = def.h ?? 84;
        this.minX = def.minX ?? 4390;
        this.maxX = def.maxX ?? 4750;
        this.hp = options.bossHp ?? def.hp ?? 24;
        this.maxHp = def.hp ?? 24;
        this.drop = def.drop ?? 12;
        this.state = 'sleep';
        this.timer = 0.45;
        this.vx = 0;
        this.vy = 0;
        this.onGround = true;
        this.wasJumping = false;
        this.facing = -1;
        this.shardTimer = 0;
        this.volleyLeft = 0;
      } else if (this.variant === 'lava') {
        // 第三章 Boss「熔岩巨龙」：五招式循环（跳砸 → 烈焰吐息 → 冲锋 → 熔岩弹幕 → 地脉喷发）
        this.x = def.x;
        this.y = def.y;
        this.w = def.w ?? 108;
        this.h = def.h ?? 92;
        this.minX = def.minX ?? 4240;
        this.maxX = def.maxX ?? 4800;
        this.maxHp = def.hp ?? 34;
        this.hp = clamp(options.bossHp ?? def.hp ?? 34, 1, this.maxHp);
        this.drop = def.drop ?? 16;
        this.state = 'sleep';
        this.timer = 0.6;
        this.vx = 0;
        this.vy = 0;
        this.onGround = true;
        this.wasJumping = false;
        this.facing = -1;
        this.shardTimer = 0;
        this.volleyLeft = 0;
        this.breathLeft = 0;
        this.breathTick = 0;
      } else if (this.variant === 'sky') {
        // 第四章 Boss「苍穹巨鹏」：五招式循环（俯冲 → 羽刃 → 飓风冲锋 → 雷击 → 旋风）
        this.x = def.x;
        this.y = def.y;
        this.w = def.w ?? 116;
        this.h = def.h ?? 86;
        this.minX = def.minX ?? 4520;
        this.maxX = def.maxX ?? 5150;
        this.maxHp = def.hp ?? 36;
        this.hp = clamp(options.bossHp ?? def.hp ?? 36, 1, this.maxHp);
        this.drop = def.drop ?? 18;
        this.state = 'sleep';
        this.timer = 0.6;
        this.vx = 0;
        this.vy = 0;
        this.onGround = true;
        this.wasJumping = false;
        this.facing = -1;
        this.shardTimer = 0;
        this.volleyLeft = 0;
        this.breathLeft = 0;
        this.breathTick = 0;
        this.flap = 0;
      } else if (this.variant === 'eon') {
        // 终章 Boss「枯寂 · THE WITHERING」：悬浮在源核之心，四招循环（归寂坠击 → 归寂回响 → 归寂横扫 → 侵蚀领域），半血进入二阶段
        this.x = def.x;
        this.y = def.y;
        this.w = def.w ?? 124;
        this.h = def.h ?? 100;
        this.minX = def.minX ?? 4000;
        this.maxX = def.maxX ?? 4700;
        this.maxHp = def.hp ?? 40;
        this.hp = clamp(options.bossHp ?? def.hp ?? 40, 1, this.maxHp);
        this.drop = def.drop ?? 20;
        this.state = 'sleep';
        this.timer = 0.6;
        this.vx = 0;
        this.vy = 0;
        this.onGround = false;
        this.wasJumping = false;
        this.facing = -1;
        this.shardTimer = 0;
        this.volleyLeft = 0;
        this.breathLeft = 0;
        this.breathTick = 0;
        this.flap = 0;
        this.mode = 'hover'; // hover → slam（坠击中）→ recover（落地硬直）→ hover
        this.slamVy = 0;
        // 8.0：终章三位守护者连战——eonTier 1/2/3 对应 寂影 / 黯潮 / 枯寂，各自独立满血、不出阶段转换
        this.eonTier = def.eonTier ? clamp(Math.round(def.eonTier), 1, 3) : 0;
        this.eonFixed = this.eonTier > 0;
        this.bossStage = this.eonFixed ? this.eonTier : 1;
      } else {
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
      }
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
    } else if (this.type === 'ember') {
      // 余烬火灵：悬浮游走的远程火灵，蓄力后向玩家吐出熔岩弹
      this.w = 30;
      this.h = 32;
      this.cx = def.cx;
      this.cy = def.cy;
      this.range = def.range ?? 340;
      this.cooldown = def.cooldown ?? 2.2;
      this.timer = 0.8 + (this.phase % 1) * 0.7;
      this.charge = 0;
      this.chargeTime = 0.5;
      this.hp = def.hp ?? 2;
      this.maxHp = this.hp;
      this.drop = def.drop ?? 3;
      this.x = def.cx - this.w / 2;
      this.y = def.cy - this.h / 2;
      this.facing = -1;
      this.hurtTimer = 0;
      this.knockDir = 0;
    } else if (this.type === 'magma') {
      // 熔岩甲虫：地面巡逻，发现玩家后短暂蓄力并高速冲锋撞击
      this.x = def.x;
      this.y = def.y;
      this.w = 38;
      this.h = 30;
      this.minX = def.minX;
      this.maxX = def.maxX;
      this.speed = def.speed ?? 78;
      this.vx = Math.random() < 0.5 ? -this.speed : this.speed;
      this.hp = def.hp ?? 3;
      this.maxHp = this.hp;
      this.drop = def.drop ?? 3;
      this.hurtTimer = 0;
      this.knockDir = 0;
      this.mode = 'patrol'; // patrol → windup → charge → recover
      this.modeTimer = 0;
      this.chargeDir = 1;
      this.chargeSpeed = this.speed * 2.5;
      this.chargeCooldown = 0.6 + (this.phase % 1) * 0.5;
    } else if (this.type === 'gale') {
      // 风灵：云海间游走的远程风精，蓄力后向玩家射出双发风刃
      this.w = 32;
      this.h = 28;
      this.cx = def.cx;
      this.cy = def.cy;
      this.range = def.range ?? 340;
      this.cooldown = def.cooldown ?? 2.3;
      this.timer = 0.9 + (this.phase % 1) * 0.8;
      this.charge = 0;
      this.chargeTime = 0.46;
      this.hp = def.hp ?? 2;
      this.maxHp = this.hp;
      this.drop = def.drop ?? 3;
      this.x = def.cx - this.w / 2;
      this.y = def.cy - this.h / 2;
      this.facing = -1;
      this.hurtTimer = 0;
      this.knockDir = 0;
    } else if (this.type === 'storm') {
      // 雷云：缓慢漂移的雷暴云团，蓄力后召唤一道落雷
      this.w = 52;
      this.h = 32;
      this.cx = def.cx;
      this.cy = def.cy;
      this.range = def.range ?? 360;
      this.cooldown = def.cooldown ?? 2.8;
      this.timer = 1.1 + (this.phase % 1) * 0.9;
      this.charge = 0;
      this.chargeTime = 0.62;
      this.hp = def.hp ?? 3;
      this.maxHp = this.hp;
      this.drop = def.drop ?? 3;
      this.x = def.cx - this.w / 2;
      this.y = def.cy - this.h / 2;
      this.facing = -1;
      this.hurtTimer = 0;
      this.knockDir = 0;
      this.spark = 0;
    } else if (this.type === 'echo') {
      // 残响之灵：生命源境回廊里的归寂残响，悬浮游走，蓄力后吐出追踪的残响弹
      this.w = 32;
      this.h = 36;
      this.cx = def.cx;
      this.cy = def.cy;
      this.range = def.range ?? 340;
      this.cooldown = def.cooldown ?? 2.2;
      this.timer = 0.9 + (this.phase % 1) * 0.8;
      this.charge = 0;
      this.chargeTime = 0.5;
      this.hp = def.hp ?? 3;
      this.maxHp = this.hp;
      this.drop = def.drop ?? 3;
      this.x = def.cx - this.w / 2;
      this.y = def.cy - this.h / 2;
      this.facing = -1;
      this.hurtTimer = 0;
      this.knockDir = 0;
    } else if (this.type === 'wisp') {
      // 8.0 蚀魂幽火：终章回廊的紫色幽火，在巢穴附近缓慢贴向玩家
      this.w = 30;
      this.h = 30;
      this.homeX = def.cx;
      this.homeY = def.cy;
      this.x = def.cx - this.w / 2;
      this.y = def.cy - this.h / 2;
      this.speed = def.speed ?? 56;
      this.range = def.range ?? 220;
      this.hp = def.hp ?? 2;
      this.maxHp = this.hp;
      this.drop = def.drop ?? 2;
      this.facing = -1;
      this.hurtTimer = 0;
      this.knockDir = 0;
    } else if (this.type === 'sentry') {
      // 8.0 源核哨兵：固定在地面的机关塔，蓄力后朝玩家射出紫色弹，不吃击退
      this.w = 38;
      this.h = 44;
      this.x = def.x;
      this.y = def.y ?? GROUND_TOP - this.h;
      this.range = def.range ?? 380;
      this.cooldown = def.cooldown ?? 2.4;
      this.timer = 0.8 + (this.phase % 1) * 0.6;
      this.chargeTime = 0.55;
      this.charge = 0;
      this.hp = def.hp ?? 3;
      this.maxHp = this.hp;
      this.drop = def.drop ?? 3;
      this.facing = -1;
      this.hurtTimer = 0;
      this.knockDir = 0;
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
    if (this.type === 'ember') return { x: this.x + 4, y: this.y + 4, w: this.w - 8, h: this.h - 8 };
    if (this.type === 'magma') return { x: this.x + 4, y: this.y + 4, w: this.w - 8, h: this.h - 4 };
    if (this.type === 'gale') return { x: this.x + 4, y: this.y + 3, w: this.w - 8, h: this.h - 6 };
    if (this.type === 'storm') return { x: this.x + 6, y: this.y + 4, w: this.w - 12, h: this.h - 6 };
    if (this.type === 'echo') return { x: this.x + 4, y: this.y + 4, w: this.w - 8, h: this.h - 8 };
    if (this.type === 'wisp') return { x: this.x + 4, y: this.y + 4, w: this.w - 8, h: this.h - 8 };
    if (this.type === 'sentry') return { x: this.x + 5, y: this.y + 6, w: this.w - 10, h: this.h - 8 };
    return { x: this.x + 10, y: this.y + 6, w: this.w - 20, h: this.h - 8 };
  }

  wake() {
    if (this.type !== 'boss' || this.state !== 'sleep') return false;
    this.state = 'active';
    this.timer = this.variant === 'lava' || this.variant === 'sky' || this.variant === 'eon' ? 0.55 : 0.75;
    this.onGround = this.variant !== 'eon';
    this.wasJumping = false;
    return true;
  }

  /**
   * 9.0：从沉睡中醒来——敌人开局就已经站在场景里，踏入其路段时由这里唤醒。
   * 给一小段反应时间（远程敌人不会睁眼瞬间就开火），并留一下短暂的高亮提示。
   */
  awakeFromDormant() {
    if (!this.dormant) return false;
    this.dormant = false;
    this.wakeFlash = 0.4;
    this.animTime = 0;
    if (typeof this.timer === 'number') this.timer = Math.max(this.timer, 0.75);
    if (typeof this.charge === 'number') this.charge = 0;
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
    } else if (this.type === 'magma' || this.type === 'ember') {
      this.hurtTimer = 0.2;
      this.knockDir = fromDir;
      if (this.type === 'magma') {
        if (this.mode === 'windup' || this.mode === 'charge') {
          this.mode = 'recover';
          this.modeTimer = 0.32;
          this.vx = 0;
        }
        this.facing = fromDir >= 0 ? -1 : 1;
      } else if (this.charge > 0) {
        // 打断蓄力，重置冷却
        this.charge = 0;
        this.timer = Math.max(this.timer, 0.7);
      }
    } else if (this.type === 'gale' || this.type === 'storm' || this.type === 'echo') {
      this.hurtTimer = 0.2;
      this.knockDir = fromDir;
      if (this.charge > 0) {
        this.charge = 0;
        this.timer = Math.max(this.timer, this.type === 'storm' ? 1.1 : 0.8);
      }
    } else if (this.type === 'wisp') {
      this.hurtTimer = 0.24;
      this.knockDir = fromDir;
    } else if (this.type === 'sentry') {
      // 哨兵是固定机关塔：不被击退，但蓄力中受击会被打断并延后下一次射击
      if (this.charge > 0) {
        this.charge = 0;
        this.timer = Math.max(this.timer, 0.7);
      }
    }
    if (this.hp <= 0) {
      this.alive = false;
      return true;
    }
    return false;
  }

  update(dt, game) {
    if (!this.alive || this.dormant) return;
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    this.wakeFlash = Math.max(0, (this.wakeFlash || 0) - dt);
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

    if (this.type === 'ember') {
      // 悬浮游走
      if (this.hurtTimer > 0) {
        this.hurtTimer = Math.max(0, this.hurtTimer - dt);
        this.cx = clamp(this.cx + this.knockDir * 95 * dt, 40, WORLD.width - 40);
      }
      const px = this.cx + Math.sin(this.animTime * 0.85 + this.phase) * (this.range * 0.3);
      const py = this.cy + Math.sin(this.animTime * 1.7 + this.phase * 2) * 9;
      this.x = px - this.w / 2;
      this.y = py - this.h / 2;

      const player = game.dino;
      if (!player || game.state !== 'playing') return;
      const dx = player.x + player.width / 2 - this.centerX;
      const dy = player.y + player.height / 2 - this.centerY;
      const inRange = Math.abs(dx) <= this.range && Math.abs(dy) < 230;
      if (inRange) this.facing = dx >= 0 ? 1 : -1;
      if (this.charge > 0) {
        this.charge = Math.max(0, this.charge - dt);
        if (this.charge === 0) {
          if (inRange) game.spawnEnemyShard(this);
          else this.timer = 0.6;
        }
      } else if (inRange) {
        this.timer -= dt;
        if (this.timer <= 0) {
          this.charge = this.chargeTime;
          this.timer = this.cooldown;
          game.onEmberCharge?.(this);
        }
      } else {
        this.timer = Math.min(this.timer, 0.8);
      }
      return;
    }

    if (this.type === 'magma') {
      if (this.hurtTimer > 0) {
        this.hurtTimer = Math.max(0, this.hurtTimer - dt);
        this.x = clamp(this.x + this.knockDir * 100 * dt, this.minX, this.maxX);
        return;
      }
      const player = game.dino;
      this.chargeCooldown = Math.max(0, this.chargeCooldown - dt);
      if (this.mode === 'patrol') {
        this.x += this.vx * dt;
        if (this.x <= this.minX) {
          this.x = this.minX;
          this.vx = Math.abs(this.vx);
        } else if (this.x >= this.maxX) {
          this.x = this.maxX;
          this.vx = -Math.abs(this.vx);
        }
        this.facing = this.vx >= 0 ? 1 : -1;
        if (player && game.state === 'playing' && this.chargeCooldown <= 0) {
          const dx = player.x + player.width / 2 - this.centerX;
          const sameLevel = Math.abs(player.y + player.height - (this.y + this.h)) < 46;
          if (Math.abs(dx) < 240 && sameLevel) {
            this.facing = dx >= 0 ? 1 : -1;
            this.mode = 'windup';
            this.modeTimer = 0.36;
            game.onMagmaWindup?.(this);
          }
        }
      } else if (this.mode === 'windup') {
        this.modeTimer -= dt;
        if (this.modeTimer <= 0) {
          this.mode = 'charge';
          this.modeTimer = 0.85;
          this.chargeDir = this.facing;
          this.vx = 0;
          game.onMagmaCharge?.(this);
        }
      } else if (this.mode === 'charge') {
        this.modeTimer -= dt;
        this.x = clamp(this.x + this.chargeDir * this.chargeSpeed * dt, this.minX, this.maxX);
        const atEdge = (this.chargeDir > 0 && this.x >= this.maxX) || (this.chargeDir < 0 && this.x <= this.minX);
        if (this.modeTimer <= 0 || atEdge) {
          this.mode = 'recover';
          this.modeTimer = 0.55;
          game.onMagmaChargeEnd?.(this);
        }
      } else if (this.mode === 'recover') {
        this.modeTimer -= dt;
        if (this.modeTimer <= 0) {
          this.mode = 'patrol';
          this.vx = this.facing * this.speed;
          this.chargeCooldown = 1.1;
        }
      }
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

    if (this.type === 'gale') {
      // 悬浮游走 + 蓄力双发风刃
      const worldW = game.level?.width || WORLD.width;
      if (this.hurtTimer > 0) {
        this.hurtTimer = Math.max(0, this.hurtTimer - dt);
        this.cx = clamp(this.cx + this.knockDir * 95 * dt, 60, worldW - 60);
      }
      const px = this.cx + Math.sin(this.animTime * 0.85 + this.phase) * (this.range * 0.3);
      const py = this.cy + Math.sin(this.animTime * 1.7 + this.phase * 2) * 10;
      this.x = px - this.w / 2;
      this.y = py - this.h / 2;

      const player = game.dino;
      if (!player || game.state !== 'playing') return;
      const dx = player.x + player.width / 2 - this.centerX;
      const dy = player.y + player.height / 2 - this.centerY;
      const inRange = Math.abs(dx) <= this.range && Math.abs(dy) < 250;
      if (inRange) this.facing = dx >= 0 ? 1 : -1;
      if (this.charge > 0) {
        this.charge = Math.max(0, this.charge - dt);
        if (this.charge === 0) {
          if (inRange) game.spawnWindBlades(this);
          else this.timer = 0.6;
        }
      } else if (inRange) {
        this.timer -= dt;
        if (this.timer <= 0) {
          this.charge = this.chargeTime;
          this.timer = this.cooldown;
          game.onGaleCharge?.(this);
        }
      } else {
        this.timer = Math.min(this.timer, 0.8);
      }
      return;
    }

    if (this.type === 'storm') {
      // 缓慢漂移 + 蓄力落雷
      const worldW = game.level?.width || WORLD.width;
      this.spark = Math.max(0, this.spark - dt);
      if (this.hurtTimer > 0) {
        this.hurtTimer = Math.max(0, this.hurtTimer - dt);
        this.cx = clamp(this.cx + this.knockDir * 70 * dt, 80, worldW - 80);
      }
      const px = this.cx + Math.sin(this.animTime * 0.35 + this.phase) * (this.range * 0.18);
      const py = this.cy + Math.sin(this.animTime * 0.9 + this.phase * 2) * 8;
      this.x = px - this.w / 2;
      this.y = py - this.h / 2;

      const player = game.dino;
      if (!player || game.state !== 'playing') return;
      const dx = player.x + player.width / 2 - this.centerX;
      const dy = player.y + player.height / 2 - this.centerY;
      const inRange = Math.abs(dx) <= this.range && Math.abs(dy) < 330;
      if (inRange) this.facing = dx >= 0 ? 1 : -1;
      if (this.charge > 0) {
        this.charge = Math.max(0, this.charge - dt);
        if (this.charge === 0) {
          if (inRange) {
            game.spawnSkyBolt(this.centerX);
            this.spark = 0.35;
          } else {
            this.timer = 0.7;
          }
        }
      } else if (inRange) {
        this.timer -= dt;
        if (this.timer <= 0) {
          this.charge = this.chargeTime;
          this.timer = this.cooldown;
          game.onStormCharge?.(this);
        }
      } else {
        this.timer = Math.min(this.timer, 1.0);
      }
      return;
    }

    if (this.type === 'wisp') {
      // 8.0 蚀魂幽火：在巢穴 ±range 内缓慢贴向玩家；玩家离开范围就飘回巢穴
      const worldW = game.level?.width || WORLD.width;
      if (this.hurtTimer > 0) {
        // 受击僵直期间只被击退、不追击，让击退反馈清晰可见
        this.hurtTimer = Math.max(0, this.hurtTimer - dt);
        this.x = clamp(this.x + this.knockDir * 120 * dt, 16, worldW - this.w - 16);
        this.y += Math.sin(this.animTime * 3.2 + this.phase) * 10 * dt;
        return;
      }
      const player = game.dino;
      let tx = this.homeX;
      let ty = this.homeY;
      let chasing = false;
      if (player && game.state === 'playing' && !(game.isDialoguePhase && game.isDialoguePhase())) {
        const px = player.x + player.width / 2;
        const py = player.y + player.height / 2;
        if (Math.abs(px - this.homeX) <= this.range && Math.abs(py - this.homeY) <= 250) {
          tx = px;
          ty = py;
          chasing = true;
        }
      }
      this.facing = tx >= this.centerX ? 1 : -1;
      const dx = tx - this.centerX;
      const dy = ty - this.centerY;
      const len = Math.hypot(dx, dy) || 1;
      if (len > 4) {
        const sp = this.speed * (chasing ? 1 : 0.8);
        this.x = clamp(this.x + (dx / len) * sp * dt, Math.max(8, this.homeX - this.range - 50 - this.w / 2), Math.min(worldW - this.w - 8, this.homeX + this.range + 50 - this.w / 2));
        this.y = clamp(this.y + (dy / len) * sp * dt, 40, GROUND_TOP - this.h - 4);
      } else {
        this.y += Math.sin(this.animTime * 3.2 + this.phase) * 10 * dt;
      }
      return;
    }

    if (this.type === 'sentry') {
      // 8.0 源核哨兵：固定炮台，蓄力 0.55 秒后朝玩家射出紫色弹
      if (this.hurtTimer > 0) this.hurtTimer = Math.max(0, this.hurtTimer - dt);
      const player = game.dino;
      if (!player || game.state !== 'playing' || (game.isDialoguePhase && game.isDialoguePhase())) {
        this.charge = 0;
        return;
      }
      const px = player.x + player.width / 2;
      const py = player.y + player.height / 2;
      const inRange = Math.abs(px - this.centerX) <= this.range && Math.abs(py - this.centerY) < 300;
      this.facing = px >= this.centerX ? 1 : -1;
      if (this.charge > 0) {
        this.charge = Math.max(0, this.charge - dt);
        if (this.charge === 0) {
          if (inRange) game.spawnEnemyShard(this);
          this.timer = this.cooldown;
        }
      } else if (inRange) {
        this.timer -= dt;
        if (this.timer <= 0) {
          this.charge = this.chargeTime;
          game.onEchoCharge?.(this);
        }
      } else {
        this.timer = Math.min(this.timer, 0.6);
      }
      return;
    }

    if (this.type === 'echo') {
      // 残响之灵：悬浮游走 + 蓄力吐出残响弹
      const worldW = game.level?.width || WORLD.width;
      if (this.hurtTimer > 0) {
        this.hurtTimer = Math.max(0, this.hurtTimer - dt);
        this.cx = clamp(this.cx + this.knockDir * 90 * dt, 60, worldW - 60);
      }
      const px = this.cx + Math.sin(this.animTime * 0.8 + this.phase) * (this.range * 0.28);
      const py = this.cy + Math.sin(this.animTime * 1.6 + this.phase * 2) * 10;
      this.x = px - this.w / 2;
      this.y = py - this.h / 2;

      const player = game.dino;
      if (!player || game.state !== 'playing') return;
      const dx = player.x + player.width / 2 - this.centerX;
      const dy = player.y + player.height / 2 - this.centerY;
      const inRange = Math.abs(dx) <= this.range && Math.abs(dy) < 240;
      if (inRange) this.facing = dx >= 0 ? 1 : -1;
      if (this.charge > 0) {
        this.charge = Math.max(0, this.charge - dt);
        if (this.charge === 0) {
          if (inRange) game.spawnEnemyShard(this);
          else this.timer = 0.6;
        }
      } else if (inRange) {
        this.timer -= dt;
        if (this.timer <= 0) {
          this.charge = this.chargeTime;
          this.timer = this.cooldown;
          game.onEchoCharge?.(this);
        }
      } else {
        this.timer = Math.min(this.timer, 0.8);
      }
      return;
    }

    if (this.type === 'boss') {
      if (this.state !== 'active') return;
      if (this.variant === 'frost') {
        this._updateFrostBoss(dt, game);
        return;
      }
      if (this.variant === 'lava') {
        this._updateLavaBoss(dt, game);
        return;
      }
      if (this.variant === 'sky') {
        this._updateSkyBoss(dt, game);
        return;
      }
      if (this.variant === 'eon') {
        this._updateEonBoss(dt, game);
        return;
      }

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

  _updateFrostBoss(dt, game) {
    const player = game.dino;
    this.phase2 = this.hp <= this.maxHp / 2;

    // 空中阶段（跳砸）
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
          this.attack = 'slam';
          this.attackTimer = this.phase2 ? 0.58 : 0.78; // 落地硬直 = 玩家的反击窗口
          this.timer = this.phase2 ? 0.7 : 1.0;
          game.onBossLand(this);
          game.onIceBossLand?.(this);
        }
      }
      return;
    }

    // 冲锋阶段：前摇结束后沿地面横冲，撞墙或冲完进入硬直
    if (this.attack === 'charge' && this.telegraph <= 0) {
      this.attackTimer -= dt;
      this.x = clamp(this.x + this.vx * dt, this.minX, this.maxX);
      const atWall = (this.vx > 0 && this.x >= this.maxX) || (this.vx < 0 && this.x <= this.minX);
      if (atWall || this.attackTimer <= 0) {
        this.vx = 0;
        this.attack = 'stun';
        this.stunTimer = this.phase2 ? 0.62 : 0.88;
        this.timer = this.phase2 ? 0.72 : 1.0;
        if (atWall) game.camera.addShake(7, 0.22);
      }
      return;
    }

    // 弹幕阶段：前摇后扇形连发冰晶弹
    if (this.attack === 'volley') {
      if (this.telegraph > 0) {
        this.telegraph = Math.max(0, this.telegraph - dt);
        if (this.telegraph === 0) {
          this.shardTimer = 0;
          this.volleyLeft = this.phase2 ? 5 : 3;
        }
        return;
      }
      if (this.volleyLeft > 0) {
        this.shardTimer -= dt;
        if (this.shardTimer <= 0) {
          const total = this.phase2 ? 5 : 3;
          const idx = total - this.volleyLeft;
          const offset = (idx - (total - 1) / 2) * 0.23;
          game.spawnEnemyShard(this, offset);
          this.volleyLeft -= 1;
          this.shardTimer = 0.14;
        }
        return;
      }
      this.attack = 'stun';
      this.stunTimer = this.phase2 ? 0.42 : 0.62;
      this.timer = this.phase2 ? 0.7 : 0.95;
      return;
    }

    // 跳砸落地后的硬直
    if (this.attack === 'slam' && this.attackTimer > 0) {
      this.attackTimer = Math.max(0, this.attackTimer - dt);
      if (this.attackTimer === 0) this.attack = 'idle';
      return;
    }

    // 攻击前摇
    if (this.telegraph > 0) {
      this.telegraph = Math.max(0, this.telegraph - dt);
      if (player) this.facing = player.x + player.width / 2 >= this.centerX ? 1 : -1;
      if (this.telegraph > 0) return;
      if (this.attack === 'slam') {
        this.vy = -560;
        this.onGround = false;
        this.wasJumping = true;
        this.attack = 'jump';
        this.vx = clamp((player ? player.x + player.width / 2 - this.centerX : 0) * 1.4, -220, 220);
        game.onBossJump(this);
      } else if (this.attack === 'charge') {
        this.vx = this.facing * (this.phase2 ? 365 : 315);
        this.attackTimer = 0.92;
        game.onIceBossCharge?.(this);
      } else if (this.attack === 'volley') {
        this.shardTimer = 0;
        this.volleyLeft = this.phase2 ? 5 : 3;
        game.onIceBossVolley?.(this);
      }
      return;
    }

    // 硬直
    if (this.stunTimer > 0) {
      this.stunTimer = Math.max(0, this.stunTimer - dt);
      if (this.stunTimer === 0) this.attack = 'idle';
      return;
    }

    // 出招循环
    this.timer -= dt;
    if (this.timer <= 0 && player) {
      const dx = player.x + player.width / 2 - this.centerX;
      this.facing = dx >= 0 ? 1 : -1;
      const cycle = ['slam', 'charge', 'volley'];
      const pick = cycle[this.attackIndex % cycle.length];
      this.attackIndex += 1;
      this.attack = pick;
      if (pick === 'slam') this.telegraph = 0.36;
      else if (pick === 'charge') this.telegraph = 0.55;
      else this.telegraph = 0.5;
      game.onIceBossTelegraph?.(this, pick);
    }
  }

  _updateLavaBoss(dt, game) {
    const player = game.dino;
    const p2 = this.hp <= this.maxHp / 2;
    this.phase2 = p2;

    // 空中阶段（跳砸）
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
          this.attack = 'slam';
          this.attackTimer = p2 ? 0.46 : 0.68; // 落地硬直 = 反击窗口
          this.timer = p2 ? 0.62 : 0.9;
          game.onBossLand(this);
          game.onLavaBossLand?.(this);
        }
      }
      return;
    }

    // 烈焰吐息：持续向前喷吐火柱，期间由 Game 判定锥形范围伤害
    if (this.attack === 'breath' && this.telegraph <= 0) {
      if (this.breathLeft > 0) {
        this.breathLeft -= dt;
        if (player) this.facing = player.x + player.width / 2 >= this.centerX ? 1 : -1;
        game.onLavaBossBreath?.(this, dt);
        if (this.breathLeft <= 0) {
          this.breathLeft = 0;
          this.attack = 'stun';
          this.stunTimer = p2 ? 0.42 : 0.62;
          this.timer = p2 ? 0.62 : 0.9;
        }
        return;
      }
      this.attack = 'stun';
      this.stunTimer = p2 ? 0.42 : 0.62;
      this.timer = p2 ? 0.62 : 0.9;
      return;
    }

    // 冲锋阶段：沿地面高速横冲，撞墙或冲完进入硬直
    if (this.attack === 'charge' && this.telegraph <= 0) {
      this.attackTimer -= dt;
      this.x = clamp(this.x + this.vx * dt, this.minX, this.maxX);
      const atWall = (this.vx > 0 && this.x >= this.maxX) || (this.vx < 0 && this.x <= this.minX);
      if (atWall || this.attackTimer <= 0) {
        this.vx = 0;
        this.attack = 'stun';
        this.stunTimer = p2 ? 0.58 : 0.85;
        this.timer = p2 ? 0.68 : 0.96;
        if (atWall) {
          game.camera.addShake(8, 0.24);
          game.onLavaBossWallCrash?.(this);
        }
      }
      return;
    }

    // 熔岩弹幕：前摇后扇形连发熔岩弹
    if (this.attack === 'volley') {
      if (this.telegraph > 0) {
        this.telegraph = Math.max(0, this.telegraph - dt);
        if (this.telegraph === 0) {
          this.shardTimer = 0;
          this.volleyLeft = p2 ? 7 : 5;
        }
        return;
      }
      if (this.volleyLeft > 0) {
        this.shardTimer -= dt;
        if (this.shardTimer <= 0) {
          const total = p2 ? 7 : 5;
          const idx = total - this.volleyLeft;
          const offset = (idx - (total - 1) / 2) * 0.19;
          game.spawnEnemyShard(this, offset);
          this.volleyLeft -= 1;
          this.shardTimer = 0.12;
        }
        return;
      }
      this.attack = 'stun';
      this.stunTimer = p2 ? 0.38 : 0.58;
      this.timer = p2 ? 0.62 : 0.86;
      return;
    }

    // 跳砸落地后的硬直
    if (this.attack === 'slam' && this.attackTimer > 0) {
      this.attackTimer = Math.max(0, this.attackTimer - dt);
      if (this.attackTimer === 0) this.attack = 'idle';
      return;
    }

    // 攻击前摇
    if (this.telegraph > 0) {
      this.telegraph = Math.max(0, this.telegraph - dt);
      if (player && this.attack !== 'eruption') {
        this.facing = player.x + player.width / 2 >= this.centerX ? 1 : -1;
      }
      if (this.telegraph > 0) return;
      if (this.attack === 'slam') {
        this.vy = -575;
        this.onGround = false;
        this.wasJumping = true;
        this.attack = 'jump';
        const targetDx = player ? player.x + player.width / 2 - this.centerX : 0;
        this.vx = clamp(targetDx * 1.5, -230, 230);
        game.onBossJump(this);
      } else if (this.attack === 'breath') {
        this.breathLeft = p2 ? 1.0 : 0.82;
        game.onLavaBossBreathStart?.(this);
      } else if (this.attack === 'charge') {
        this.vx = this.facing * (p2 ? 410 : 350);
        this.attackTimer = 0.95;
        game.onLavaBossCharge?.(this);
      } else if (this.attack === 'volley') {
        this.shardTimer = 0;
        this.volleyLeft = p2 ? 7 : 5;
        game.onLavaBossVolley?.(this);
      } else if (this.attack === 'eruption') {
        game.onLavaBossEruption?.(this);
      }
      return;
    }

    // 硬直
    if (this.stunTimer > 0) {
      this.stunTimer = Math.max(0, this.stunTimer - dt);
      if (this.stunTimer === 0) this.attack = 'idle';
      return;
    }

    // 出招循环：一阶段五招；二阶段提速并额外插入一次地脉喷发
    this.timer -= dt;
    if (this.timer <= 0 && player) {
      const dx = player.x + player.width / 2 - this.centerX;
      this.facing = dx >= 0 ? 1 : -1;
      const cycle = p2
        ? ['slam', 'eruption', 'breath', 'volley', 'charge', 'eruption']
        : ['slam', 'breath', 'charge', 'volley', 'eruption'];
      const pick = cycle[this.attackIndex % cycle.length];
      this.attackIndex += 1;
      this.attack = pick;
      if (pick === 'slam') this.telegraph = p2 ? 0.3 : 0.4;
      else if (pick === 'breath') this.telegraph = p2 ? 0.45 : 0.56;
      else if (pick === 'charge') this.telegraph = p2 ? 0.46 : 0.56;
      else if (pick === 'volley') this.telegraph = p2 ? 0.4 : 0.52;
      else this.telegraph = p2 ? 0.5 : 0.64;
      game.onLavaBossTelegraph?.(this, pick);
    }
  }

  _updateSkyBoss(dt, game) {
    const player = game.dino;
    const p2 = this.hp <= this.maxHp / 2;
    this.phase2 = p2;
    this.flap += dt * (p2 ? 9.5 : 7.5);

    // 空中阶段（俯冲）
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
          this.attack = 'dive';
          this.attackTimer = p2 ? 0.5 : 0.72; // 落地硬直 = 玩家的反击窗口
          this.timer = p2 ? 0.66 : 0.95;
          game.onBossLand(this);
          game.onSkyBossLand?.(this);
        }
      }
      return;
    }

    // 飓风冲锋：前摇结束后贴地高速横冲，撞到尽头或冲完进入硬直
    if (this.attack === 'gust' && this.telegraph <= 0) {
      this.attackTimer -= dt;
      this.x = clamp(this.x + this.vx * dt, this.minX, this.maxX);
      const atWall = (this.vx > 0 && this.x >= this.maxX) || (this.vx < 0 && this.x <= this.minX);
      if (atWall || this.attackTimer <= 0) {
        this.vx = 0;
        this.attack = 'stun';
        this.stunTimer = p2 ? 0.56 : 0.84;
        this.timer = p2 ? 0.66 : 0.94;
        if (atWall) {
          game.camera.addShake(8, 0.24);
          game.onSkyBossWallCrash?.(this);
        }
      }
      return;
    }

    // 羽刃：前摇后扇形连发风刃
    if (this.attack === 'plume') {
      if (this.telegraph > 0) {
        this.telegraph = Math.max(0, this.telegraph - dt);
        if (this.telegraph === 0) {
          this.shardTimer = 0;
          this.volleyLeft = p2 ? 7 : 5;
        }
        return;
      }
      if (this.volleyLeft > 0) {
        this.shardTimer -= dt;
        if (this.shardTimer <= 0) {
          const total = p2 ? 7 : 5;
          const idx = total - this.volleyLeft;
          const offset = (idx - (total - 1) / 2) * 0.18;
          game.spawnEnemyShard(this, offset);
          this.volleyLeft -= 1;
          this.shardTimer = 0.11;
        }
        return;
      }
      this.attack = 'stun';
      this.stunTimer = p2 ? 0.36 : 0.56;
      this.timer = p2 ? 0.6 : 0.84;
      return;
    }

    // 俯冲落地后的硬直
    if (this.attack === 'dive' && this.attackTimer > 0) {
      this.attackTimer = Math.max(0, this.attackTimer - dt);
      if (this.attackTimer === 0) this.attack = 'idle';
      return;
    }

    // 攻击前摇
    if (this.telegraph > 0) {
      this.telegraph = Math.max(0, this.telegraph - dt);
      if (player && this.attack !== 'cyclone') {
        this.facing = player.x + player.width / 2 >= this.centerX ? 1 : -1;
      }
      if (this.telegraph > 0) return;
      if (this.attack === 'dive') {
        this.vy = -585;
        this.onGround = false;
        this.wasJumping = true;
        this.attack = 'jump';
        const targetDx = player ? player.x + player.width / 2 - this.centerX : 0;
        this.vx = clamp(targetDx * 1.5, -235, 235);
        game.onBossJump(this);
        game.onSkyBossDive?.(this);
      } else if (this.attack === 'gust') {
        this.vx = this.facing * (p2 ? 425 : 365);
        this.attackTimer = 0.95;
        game.onSkyBossGust?.(this);
      } else if (this.attack === 'plume') {
        this.shardTimer = 0;
        this.volleyLeft = p2 ? 7 : 5;
        game.onSkyBossPlume?.(this);
      } else if (this.attack === 'bolt') {
        game.onSkyBossBolt?.(this);
        this.attackTimer = p2 ? 0.46 : 0.66;
        this.timer = p2 ? 0.64 : 0.9;
      } else if (this.attack === 'cyclone') {
        game.onSkyBossCyclone?.(this);
        this.attackTimer = p2 ? 0.46 : 0.66;
        this.timer = p2 ? 0.64 : 0.9;
      }
      return;
    }

    // 雷击 / 旋风施放后的收势
    if ((this.attack === 'bolt' || this.attack === 'cyclone') && this.telegraph <= 0) {
      this.attackTimer = Math.max(0, this.attackTimer - dt);
      if (this.attackTimer === 0) this.attack = 'idle';
      return;
    }

    // 硬直
    if (this.stunTimer > 0) {
      this.stunTimer = Math.max(0, this.stunTimer - dt);
      if (this.stunTimer === 0) this.attack = 'idle';
      return;
    }

    // 出招循环：一阶段五招；二阶段提速并额外插入一次雷击
    this.timer -= dt;
    if (this.timer <= 0 && player) {
      const dx = player.x + player.width / 2 - this.centerX;
      this.facing = dx >= 0 ? 1 : -1;
      const cycle = p2
        ? ['dive', 'bolt', 'plume', 'cyclone', 'gust', 'bolt']
        : ['dive', 'plume', 'gust', 'bolt', 'cyclone'];
      const pick = cycle[this.attackIndex % cycle.length];
      this.attackIndex += 1;
      this.attack = pick;
      if (pick === 'dive') this.telegraph = p2 ? 0.3 : 0.38;
      else if (pick === 'plume') this.telegraph = p2 ? 0.4 : 0.5;
      else if (pick === 'gust') this.telegraph = p2 ? 0.44 : 0.52;
      else if (pick === 'bolt') this.telegraph = p2 ? 0.5 : 0.62;
      else this.telegraph = p2 ? 0.48 : 0.6;
      game.onSkyBossTelegraph?.(this, pick);
    }
  }

  /** 终章 Boss「枯寂 · THE WITHERING」：悬浮 / 坠击 / 横扫 / 弹幕 / 侵蚀领域的状态机。 */
  _updateEonBoss(dt, game) {
    const player = game.dino;
    const ratio = this.maxHp > 0 ? this.hp / this.maxHp : 0;
    const tier = this.eonTier || 0;
    const fixed = Boolean(this.eonFixed);
    const p2 = fixed ? tier >= 2 : ratio <= 0.5;
    const p3 = fixed ? tier >= 3 : ratio <= 1 / 3;
    this.phase2 = p2;
    // 8.0：三位守护者各自独立（fixed）：寂影三招、黯潮四招提速、枯寂四招全开且前摇/硬直更短
    const stage = fixed ? tier : p3 ? 3 : ratio <= 2 / 3 ? 2 : 1;
    if (!fixed && stage !== this.bossStage) {
      const prev = this.bossStage || 1;
      this.bossStage = stage;
      if (stage > prev && this.state === 'active') game.onEonBossStage?.(this, stage);
    }
    const p2plus = fixed ? tier >= 2 : ratio <= 2 / 3; // 二、三阶段都提速；三阶段进一步压缩前摇
    const tempo = fixed ? (tier === 1 ? 1.08 : tier === 2 ? 0.96 : 0.88) : p3 ? 0.88 : 1;
    // 招式后的收势时间：寂影更宽裕，黯潮适中，枯寂最短
    const rest = fixed ? (tier === 1 ? 1.12 : tier === 2 ? 0.92 : 0.8) : p2plus ? 0.85 : 1.1;
    this.flap += dt * (p2 ? 9 : 7) * (p3 ? 1.15 : 1);
    const hoverBase = GROUND_TOP - this.h - (p2plus ? 58 : 44) - (p3 ? 6 : 0);
    const hoverTarget = hoverBase + Math.sin(this.animTime * 1.7) * 6;

    // 归寂坠击：前摇结束后俯冲砸向地面
    if (this.mode === 'slam') {
      this.slamVy += 2900 * dt;
      this.y += this.slamVy * dt;
      if (this.slamTargetX !== undefined) {
        const dir = clamp(this.slamTargetX - this.x, -1, 1);
        this.x = clamp(this.x + dir * 320 * dt, this.minX, this.maxX);
      }
      const groundY = GROUND_TOP - this.h;
      if (this.y >= groundY) {
        this.y = groundY;
        this.mode = 'recover';
        this.attack = 'slam';
        this.attackTimer = fixed ? (tier === 1 ? 1.42 : tier === 2 ? 1.12 : 0.98) : p2plus ? 1.05 : 1.3; // 落地硬直 = 玩家的反击窗口
        this.timer = rest;
        game.onBossLand?.(this);
        game.onEonBossSlam?.(this);
      }
      return;
    }

    // 坠击落地后的硬直（贴地），结束后回到悬浮高度
    if (this.mode === 'recover') {
      this.attackTimer = Math.max(0, this.attackTimer - dt);
      if (this.attackTimer <= 0) {
        this.mode = 'hover';
        this.attack = 'idle';
      }
      return;
    }

    // 归寂横扫：前摇结束后贴地横冲，撞墙或冲完进入硬直
    if (this.attack === 'strike' && this.telegraph <= 0) {
      this.attackTimer -= dt;
      this.x = clamp(this.x + this.vx * dt, this.minX, this.maxX);
      this.y += (GROUND_TOP - this.h - 8 - this.y) * Math.min(1, dt * 9);
      const atWall = (this.vx > 0 && this.x >= this.maxX) || (this.vx < 0 && this.x <= this.minX);
      if (atWall || this.attackTimer <= 0) {
        this.vx = 0;
        this.attack = 'stun';
        this.stunTimer = fixed ? (tier === 1 ? 1.0 : tier === 2 ? 0.78 : 0.68) : p2plus ? 0.72 : 0.96;
        this.timer = rest;
        if (atWall) {
          game.camera.addShake?.(9, 0.26);
          game.onEonBossWallCrash?.(this);
        }
      }
      return;
    }

    // 悬浮：平滑回到悬浮高度并缓慢横向漂移
    if (this.mode === 'hover') {
      this.y += (hoverTarget - this.y) * Math.min(1, dt * (this.y > hoverTarget ? 7 : 4));
      if (this.stunTimer <= 0 && this.attack === 'idle') {
        this.x = clamp(this.x + Math.sin(this.animTime * 0.7 + this.phase) * 26 * dt, this.minX, this.maxX);
      }
    }

    // 前摇
    if (this.telegraph > 0) {
      this.telegraph = Math.max(0, this.telegraph - dt);
      if (player && this.attack !== 'field') {
        this.facing = player.x + player.width / 2 >= this.centerX ? 1 : -1;
      }
      if (this.telegraph > 0) return;
      if (this.attack === 'slam') {
        this.mode = 'slam';
        this.slamVy = 120;
        this.slamTargetX = player ? clamp(player.x + player.width / 2 - this.w / 2, this.minX, this.maxX) : this.x;
        game.onEonBossDive?.(this);
      } else if (this.attack === 'strike') {
        this.vx = this.facing * (p2plus ? 440 : 380);
        this.attackTimer = 0.95;
        game.onEonBossStrike?.(this);
      } else if (this.attack === 'burst') {
        game.onEonBossBurst?.(this);
        this.attackTimer = fixed ? 0.86 : p2plus ? 0.62 : 0.82;
        this.timer = rest;
      } else if (this.attack === 'field') {
        game.onEonBossField?.(this);
        this.attackTimer = fixed ? 0.86 : p2plus ? 0.62 : 0.82;
        this.timer = rest;
      }
      return;
    }

    // 归寂回响 / 侵蚀领域施放后的收势
    if ((this.attack === 'burst' || this.attack === 'field') && this.attackTimer > 0) {
      this.attackTimer = Math.max(0, this.attackTimer - dt);
      if (this.attackTimer === 0) this.attack = 'idle';
      return;
    }

    // 硬直（横扫撞墙后）
    if (this.stunTimer > 0) {
      this.stunTimer = Math.max(0, this.stunTimer - dt);
      if (this.stunTimer === 0) this.attack = 'idle';
      return;
    }

    // 出招循环：一阶段四招；二阶段提速并插入额外的归寂回响与横扫
    this.timer -= dt;
    if (this.timer <= 0 && player) {
      const dx = player.x + player.width / 2 - this.centerX;
      this.facing = dx >= 0 ? 1 : -1;
      const cycle = fixed
        ? tier === 1
          ? ['slam', 'burst', 'strike', 'burst']
          : tier === 2
            ? ['slam', 'burst', 'strike', 'field', 'burst']
            : ['slam', 'burst', 'strike', 'field', 'burst', 'slam', 'strike', 'field']
        : p3
          ? ['slam', 'burst', 'strike', 'field', 'burst', 'slam', 'strike', 'field']
          : p2plus
            ? ['slam', 'burst', 'strike', 'burst', 'field', 'strike']
            : ['slam', 'burst', 'strike', 'field'];
      const pick = cycle[this.attackIndex % cycle.length];
      this.attackIndex += 1;
      this.attack = pick;
      this.mode = 'hover';
      // 前摇仍保持可读（三阶段 ×0.88 后最短约 0.35 秒，配合飘字与音效预警）
      if (pick === 'slam') this.telegraph = (p2plus ? 0.42 : 0.52) * tempo;
      else if (pick === 'burst') this.telegraph = (p2plus ? 0.4 : 0.5) * tempo;
      else if (pick === 'strike') this.telegraph = (p2plus ? 0.4 : 0.48) * tempo;
      else this.telegraph = (p2plus ? 0.46 : 0.56) * tempo;
      game.onEonBossTelegraph?.(this, pick);
    }
  }

  draw(ctx, time) {
    if (!this.alive) return;
    if (this.dormant) {
      // 9.0：未唤醒的敌人以「沉睡」姿态提前站在场景中——半透明呼吸浮动 + 头顶 z z 小泡泡，
      // 玩家远远就能看清前面有什么，不再是踏入路段才凭空冒出来。
      const bob = Math.sin(time * 2.1 + this.phase) * 1.6;
      ctx.save();
      ctx.globalAlpha = 0.62 + 0.08 * Math.sin(time * 1.9 + this.phase);
      ctx.translate(0, bob);
      this._drawBody(ctx, time);
      ctx.restore();
      this._drawDormantMarks(ctx, time);
      if (this.elite) this._drawEliteMark(ctx, time, true);
      return;
    }
    this._drawBody(ctx, time);
    if (this.elite) this._drawEliteMark(ctx, time, false);
  }

  /** 敌人本体绘制分发（与沉睡特效分离，便于沉睡 / 清醒共用同一套像素造型）。 */
  _drawBody(ctx, time) {
    if (this.type === 'slime') this._drawSlime(ctx);
    else if (this.type === 'bat') this._drawBat(ctx);
    else if (this.type === 'frost') this._drawFrost(ctx, time);
    else if (this.type === 'ember') this._drawEmber(ctx, time);
    else if (this.type === 'magma') this._drawMagma(ctx, time);
    else if (this.type === 'gale') this._drawGale(ctx, time);
    else if (this.type === 'storm') this._drawStorm(ctx, time);
    else if (this.type === 'echo') this._drawEcho(ctx, time);
    else if (this.type === 'wisp') this._drawWisp(ctx, time);
    else if (this.type === 'sentry') this._drawSentry(ctx, time);
    else if (this.type === 'boss') {
      if (this.variant === 'frost') this._drawFrostBoss(ctx, time);
      else if (this.variant === 'lava') this._drawLavaBoss(ctx, time);
      else if (this.variant === 'sky') this._drawSkyBoss(ctx, time);
      else if (this.variant === 'eon') this._drawEonBoss(ctx, time);
      else this._drawBoss(ctx, time);
    }
  }

  /** 沉睡泡泡：两枚缓缓升起、渐隐的像素「z」。 */
  _drawDormantMarks(ctx, time) {
    const t = time * 1.25 + this.phase;
    const baseX = Math.round(this.centerX + this.w * 0.24);
    const baseY = Math.round(this.y - 7);
    ctx.save();
    const drawZ = (x, y, s, fill) => {
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, 6 * s, 1.9 * s);
      ctx.fillRect(x + 4.3 * s, y + 1.7 * s, 1.7 * s, 1.9 * s);
      ctx.fillRect(x + 2.5 * s, y + 3.4 * s, 1.8 * s, 1.8 * s);
      ctx.fillRect(x, y + 5 * s, 6 * s, 1.9 * s);
    };
    const drawOne = (x, y, s) => {
      // 深色底描边 + 亮白字体，保证在天空 / 森林背景上都清晰可读
      drawZ(x + 1.2, y + 1.4, s, 'rgba(20, 34, 26, 0.85)');
      drawZ(x, y, s, '#ffffff');
    };
    const p = (t % 2) / 2;
    ctx.globalAlpha = Math.max(0.12, 0.95 - p * 0.7);
    drawOne(baseX + p * 7, baseY - 5 - p * 14, 1.9);
    const p2 = ((t + 1.1) % 2) / 2;
    ctx.globalAlpha = Math.max(0.12, 0.95 - p2 * 0.7);
    drawOne(baseX - 10 + p2 * 5, baseY + 2 - p2 * 14, 1.35);
    ctx.restore();
  }

  /** 精英标记：头顶一顶会轻轻摇晃的小金冠（沉睡 / 清醒都能一眼认出精英怪）。 */
  _drawEliteMark(ctx, time, dormant) {
    const cx = Math.round(this.centerX);
    const y = Math.round(this.y - 13 + Math.sin(time * 4 + this.phase) * 2);
    ctx.save();
    ctx.globalAlpha = dormant ? 0.75 : 1;
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(cx - 5, y, 10, 3);
    ctx.fillRect(cx - 5, y - 3, 2, 3);
    ctx.fillRect(cx - 1, y - 4, 2, 4);
    ctx.fillRect(cx + 3, y - 3, 2, 3);
    ctx.fillStyle = '#fff3c4';
    ctx.fillRect(cx - 4, y, 2, 1);
    ctx.fillRect(cx - 1, y - 3, 1, 1);
    ctx.restore();
  }

  /** 第二章 Boss「冰霜巨兽」：雪原巨兽轮廓 + 背脊冰晶 + 熔金犄角，前摇/硬直/二阶段均有清晰可读的视觉变化。 */
  _drawFrostBoss(ctx, time) {
    const cx = this.x + this.w / 2;
    const footY = this.y + this.h;
    const flash = this.hurtFlash > 0;
    const p2 = this.phase2;
    const tele = this.telegraph > 0;
    const charging = tele && this.attack === 'charge';
    const winding = tele && this.attack === 'slam';
    const volleying = tele && this.attack === 'volley';
    const stunned = this.attack === 'stun' || (this.attack === 'slam' && this.attackTimer > 0);
    const chargingNow = this.attack === 'charge' && this.telegraph <= 0;

    const C = flash
      ? { body: '#ffffff', dark: '#ffffff', light: '#ffffff', belly: '#ffffff', crystal: '#ffffff', crystalLight: '#ffffff', horn: '#ffffff', eye: '#ffffff', core: '#ffffff', mouth: '#ffffff' }
      : {
          body: p2 ? '#3a6fae' : '#427fb8',
          dark: p2 ? '#264b7d' : '#2b5c8a',
          light: p2 ? '#6fa9d8' : '#7fc4e8',
          belly: '#d9f4ff',
          crystal: '#8fe3fa',
          crystalLight: '#e8fbff',
          horn: '#ffd166',
          eye: p2 ? '#ff8a5c' : '#b6f6ff',
          core: p2 ? '#ff9a5c' : '#9beaff',
          mouth: '#14283d',
        };

    // 地面阴影
    ctx.fillStyle = 'rgba(6, 22, 40, 0.34)';
    ctx.beginPath();
    ctx.ellipse(cx, GROUND_TOP + 2, 48, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // 二阶段寒气光环
    if (p2) {
      const aura = 0.16 + 0.08 * Math.sin(time * 6);
      const g = ctx.createRadialGradient(cx, footY - 40, 8, cx, footY - 40, 74);
      g.addColorStop(0, `rgba(255,150,110,${aura + 0.08})`);
      g.addColorStop(0.6, `rgba(120,220,255,${aura})`);
      g.addColorStop(1, 'rgba(120,220,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - 78, footY - 120, 156, 126);
    }

    // 前摇 / 冲锋提示：脚下冰环
    if (charging || chargingNow) {
      const k = chargingNow ? 1 : 1 - this.telegraph / 0.55;
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.35 * k;
      ctx.strokeStyle = '#bff4ff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, GROUND_TOP + 1, 50 + k * 10, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      if (chargingNow) {
        // 冲锋速度线
        ctx.fillStyle = 'rgba(190, 240, 255, 0.55)';
        for (let i = 0; i < 4; i += 1) {
          const ly = footY - 20 - i * 15;
          const lx = cx - this.facing * (46 + i * 9);
          ctx.fillRect(Math.round(lx - 24), Math.round(ly), 26 + i * 6, 3);
        }
      }
    }

    ctx.save();
    ctx.translate(Math.round(cx), Math.round(footY));
    ctx.scale(this.facing, 1);

    const bob = Math.sin(time * 2.2) * 1.6;
    const crouch = winding ? 0.88 + 0.04 * Math.sin(time * 26) : 1;
    const lean = chargingNow ? 4 : charging ? 1.5 : 0;
    const R = (x, y, w, h, color) => {
      ctx.fillStyle = color || C.body;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
    const tri = (pts, color) => {
      ctx.fillStyle = color || C.crystal;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      ctx.fill();
    };

    ctx.translate(lean, 0);
    ctx.scale(1, crouch);
    ctx.translate(0, bob * 0.4);

    // 尾巴（后摆的冰甲尾）
    tri([[-34, -30], [-58, -26], [-50, -16], [-32, -14]], C.dark);
    tri([[-50, -26], [-66, -34], [-56, -22]], C.crystal);
    tri([[-57, -29], [-66, -34], [-61, -25]], C.crystalLight);

    // 后腿
    R(-30, -22, 16, 20, C.dark);
    R(-32, -6, 22, 6, C.dark);
    R(-32, -6, 8, 3, C.light);

    // 背部冰晶（大小错落）
    tri([[-30, -56], [-40, -82], [-22, -58]], C.crystal);
    tri([[-40, -82], [-36, -66], [-33, -60]], C.crystalLight);
    tri([[-16, -62], [-22, -92], [-4, -64]], C.crystal);
    tri([[-22, -92], [-18, -74], [-15, -66]], C.crystalLight);
    tri([[0, -64], [2, -86], [12, -62]], C.crystal);
    tri([[2, -86], [4, -72], [6, -64]], C.crystalLight);
    tri([[-34, -58], [-48, -70], [-30, -62]], C.dark);

    // 躯干（厚实冰甲）
    R(-32, -62, 58, 44, C.body);
    R(-36, -54, 66, 26, C.body);
    R(-30, -18, 56, 4, C.dark);
    R(-34, -40, 5, 18, C.dark);
    R(22, -60, 6, 30, C.light);
    R(-28, -60, 26, 4, C.light);
    // 肚皮冰甲
    R(-12, -34, 34, 16, C.belly);
    R(-8, -34, 26, 3, C.crystalLight);
    R(-12, -27, 34, 2, 'rgba(120, 180, 215, 0.55)');
    R(-8, -22, 28, 2, 'rgba(120, 180, 215, 0.55)');

    // 胸口冰核（蓄力弹幕时高亮）
    const corePulse = volleying ? 1 : 0.55 + 0.2 * Math.sin(time * 4);
    ctx.save();
    ctx.globalAlpha = Math.min(1, 0.35 + corePulse * 0.55);
    ctx.fillStyle = C.core;
    ctx.beginPath();
    ctx.arc(4, -42, volleying ? 15 : 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    tri([[4, -52], [12, -42], [4, -32], [-4, -42]], flash ? '#ffffff' : C.core);
    tri([[4, -48], [9, -42], [4, -36], [-1, -42]], flash ? '#ffffff' : '#eafcff');

    // 前肢（巨大冰拳）：跳砸前摇时高举
    const armUp = winding ? 16 : 0;
    ctx.save();
    ctx.translate(20, -40 - armUp);
    R(-4, 0, 18, 22, C.body);
    R(0, 14, 22, 20, C.light);
    R(4, 24, 18, 12, C.belly);
    R(2, 22, 22, 4, C.crystalLight);
    R(6, 36, 5, 5, C.crystal);
    R(13, 36, 5, 5, C.crystal);
    R(20, 36, 5, 5, C.crystal);
    ctx.restore();

    // 头部
    ctx.save();
    ctx.translate(8, -66);
    R(-8, -12, 34, 26, C.body);
    R(-6, -16, 26, 5, C.light);
    R(20, -8, 16, 16, C.body);
    R(22, -4, 14, 6, C.light);
    R(-2, 10, 34, 4, C.dark);
    // 下颚
    const jaw = volleying ? 5 : 1;
    R(10, 10 + jaw, 22, 6, C.dark);
    R(14, 11 + jaw, 4, 4, '#ffffff');
    R(21, 11 + jaw, 4, 4, '#ffffff');
    R(28, 11 + jaw, 3, 4, '#ffffff');
    // 上颚獠牙
    R(16, 6, 4, 5, '#ffffff');
    R(24, 6, 4, 5, '#ffffff');
    // 鼻孔
    R(33, 0, 3, 3, C.mouth);
    // 熔金犄角
    tri([[0, -12], [-6, -32], [10, -14]], C.horn);
    tri([[-6, -32], [0, -24], [4, -16]], '#fff1c2');
    tri([[14, -14], [20, -30], [22, -10]], C.dark);
    // 眼睛（蓄力 / 二阶段发光）
    const eyeGlow = tele || p2;
    if (stunned) {
      // 硬直：蚊香眼
      R(10, -3, 4, 2, C.eye);
      R(14, -1, 2, 4, C.eye);
      R(18, -3, 4, 2, C.eye);
      R(10, 3, 4, 2, C.eye);
      R(14, 1, 2, 4, C.eye);
      R(18, 3, 4, 2, C.eye);
    } else {
      if (eyeGlow) {
        ctx.save();
        ctx.globalAlpha = 0.35 + 0.25 * Math.sin(time * 14);
        ctx.fillStyle = C.eye;
        ctx.fillRect(6, -9, 20, 14);
        ctx.restore();
      }
      R(10, -7, 9, 7, C.eye);
      R(15, -5, 4, 5, C.mouth);
      R(11, -6, 2, 2, '#ffffff');
      // 怒眉
      R(8, -11, 13, 3, C.dark);
    }
    ctx.restore();

    // 前腿 / 脚
    R(-12, -22, 20, 22, C.body);
    R(-14, -6, 28, 6, C.dark);
    R(8, -20, 18, 20, C.light);
    R(8, -6, 24, 6, C.dark);
    R(24, -6, 8, 3, C.belly);
    R(-14, -6, 8, 3, C.belly);

    // 弹幕前摇：嘴边凝聚的冰晶
    if (volleying) {
      const k = 1 - this.telegraph / 0.5;
      const r = 4 + k * 8;
      ctx.save();
      ctx.globalAlpha = 0.5 + 0.4 * k;
      ctx.fillStyle = C.crystalLight;
      ctx.beginPath();
      ctx.arc(46, -52, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(46, -52, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 硬直时头顶小冰星
    if (stunned) {
      for (let i = 0; i < 3; i += 1) {
        const a = time * 4 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = '#fff3b0';
        ctx.fillRect(Math.round(-2 + Math.cos(a) * 20), Math.round(-96 + Math.sin(a) * 5), 4, 4);
      }
    }

    // 受击白闪覆盖（整体提亮）
    if (flash) {
      ctx.globalAlpha = 0.32;
      R(-36, -90, 84, 90, '#ffffff');
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  /** 第三章 Boss「熔岩巨龙」：黑曜石鳞甲 + 熔岩裂纹 + 金瞳。五招均有清晰前摇，二阶段裂纹更亮并带熔岩光环。 */
  _drawLavaBoss(ctx, time) {
    const cx = this.x + this.w / 2;
    const footY = this.y + this.h;
    const flash = this.hurtFlash > 0;
    const awake = this.state === 'active';
    const p2 = this.phase2;
    const tele = this.telegraph > 0;
    const windSlam = tele && this.attack === 'slam';
    const windBreath = tele && this.attack === 'breath';
    const windCharge = tele && this.attack === 'charge';
    const windVolley = tele && this.attack === 'volley';
    const windErupt = tele && this.attack === 'eruption';
    const breathing = this.attack === 'breath' && this.telegraph <= 0 && this.breathLeft > 0;
    const chargingNow = this.attack === 'charge' && this.telegraph <= 0;
    const stunned = this.attack === 'stun' || (this.attack === 'slam' && this.attackTimer > 0);
    const enraged = p2 || tele || chargingNow;

    const C = flash
      ? {
          body: '#ffffff', dark: '#ffffff', light: '#ffffff', belly: '#ffffff', bellyLight: '#ffffff', bellyDark: '#ffffff',
          magma: '#ffffff', magmaLight: '#ffffff', horn: '#ffffff', hornLight: '#ffffff', hornDark: '#ffffff',
          wing: '#ffffff', wingMem: '#ffffff', wingBone: '#ffffff', eye: '#ffffff', claw: '#ffffff', mouth: '#ffffff',
        }
      : {
          body: p2 ? '#4a1f26' : '#3a1a20',
          dark: '#241015',
          light: '#7a3238',
          belly: '#c97a3e',
          bellyLight: '#f2b26a',
          bellyDark: '#96522a',
          magma: p2 ? '#ffb347' : '#ff7b3a',
          magmaLight: p2 ? '#fff3c4' : '#ffd166',
          horn: '#ffcf6a',
          hornLight: '#fff1c2',
          hornDark: '#b8863a',
          wing: '#59232a',
          wingMem: p2 ? '#ff8a4c' : '#c9421c',
          wingBone: '#2a1218',
          eye: p2 ? '#fff3c4' : '#ffe066',
          claw: '#f2e2c0',
          mouth: '#1a0a0e',
        };

    // 地面阴影
    ctx.fillStyle = 'rgba(12, 4, 6, 0.36)';
    ctx.beginPath();
    ctx.ellipse(cx, GROUND_TOP + 2, 52, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // 二阶段熔岩光环
    if (p2 && awake) {
      const aura = 0.16 + 0.08 * Math.sin(time * 6);
      const g = ctx.createRadialGradient(cx, footY - 56, 10, cx, footY - 56, 96);
      g.addColorStop(0, `rgba(255,150,70,${aura + 0.1})`);
      g.addColorStop(0.6, `rgba(255,96,40,${aura})`);
      g.addColorStop(1, 'rgba(255,80,30,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - 100, footY - 160, 200, 166);
    }

    // 前摇 / 冲锋地面提示
    if (windCharge || chargingNow) {
      const k = chargingNow ? 1 : 1 - this.telegraph / 0.56;
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.35 * k;
      ctx.strokeStyle = '#ffb347';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, GROUND_TOP + 1, 52 + k * 10, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (windErupt) {
      const k = 1 - this.telegraph / 0.64;
      ctx.save();
      ctx.globalAlpha = 0.3 + 0.5 * k;
      ctx.strokeStyle = '#ff6a2f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, GROUND_TOP + 1, 60 + k * 26, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (chargingNow) {
      ctx.fillStyle = 'rgba(255, 170, 90, 0.55)';
      for (let i = 0; i < 4; i += 1) {
        const ly = footY - 18 - i * 16;
        const lx = cx - this.facing * (54 + i * 10);
        ctx.fillRect(Math.round(lx - 26), Math.round(ly), 28 + i * 6, 3);
      }
    }
    // 烈焰吐息前摇：地面高亮出正面喷射带
    if (windBreath) {
      const k = Math.min(1, 1 - this.telegraph / 0.56);
      const x0 = this.facing > 0 ? cx + 16 : cx - 16 - 206;
      ctx.save();
      ctx.globalAlpha = 0.22 + 0.3 * k;
      ctx.fillStyle = '#ff8a3a';
      ctx.fillRect(x0, GROUND_TOP - 4, 206, 4);
      ctx.globalAlpha = 0.14 + 0.2 * k;
      ctx.fillRect(x0 + (this.facing > 0 ? 0 : 40), GROUND_TOP - 12, 166, 8);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(Math.round(cx), Math.round(footY));
    ctx.scale(this.facing >= 0 ? 3 : -3, 3);
    const R = (x, y, w, h, color) => {
      ctx.fillStyle = color || C.body;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
    const tri = (pts, color) => {
      ctx.fillStyle = color || C.magma;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      ctx.fill();
    };

    const crouch = windSlam ? 0.9 : windErupt ? 0.92 : windBreath ? 0.96 : 1;
    ctx.scale(1, crouch);
    const bob = Math.sin(time * 2.2) * 0.5;
    const wingLift = !this.onGround
      ? -5 + Math.sin(time * 15) * 1.6
      : windSlam ? -4 : windErupt ? -3 : chargingNow ? 2 : windBreath ? -2 : 0;
    ctx.translate(0, bob);

    // 后翼
    tri([[-6, -21 + wingLift * 0.4], [-27, -38 + wingLift], [-23, -26 + wingLift], [-12, -19]], C.wing);
    tri([[-27, -38 + wingLift], [-20, -30 + wingLift], [-23, -26 + wingLift]], C.wingMem);
    R(-21, -33 + wingLift, 2, 9, C.wingBone);
    R(-15, -29 + wingLift * 0.7, 2, 9, C.wingBone);

    // 尾巴（带熔岩尾焰）
    const tailSwing = Math.sin(time * 2.6) * 0.8;
    R(-20, -14 + tailSwing, 6, 5, C.dark);
    R(-25, -11 + tailSwing * 1.4, 8, 4, C.dark);
    R(-30, -8 + tailSwing * 2, 7, 3, C.dark);
    R(-33, -10 + tailSwing * 2, 4, 4, C.magma);
    R(-35, -12 + tailSwing * 2, 3, 4, C.magmaLight);
    R(-24, -12 + tailSwing * 1.4, 3, 2, C.light);

    // 背脊熔岩棘
    R(-10, -26, 3, 6, C.dark);
    R(-10, -28, 2, 3, C.magmaLight);
    R(-5, -27, 3, 6, C.dark);
    R(-5, -29, 2, 3, C.magma);
    R(0, -25, 3, 5, C.dark);
    R(0, -27, 2, 2, C.magmaLight);

    // 后腿
    R(-9, -10, 8, 10, C.body);
    R(-9, -10, 3, 9, C.light);
    R(-11, -3, 10, 3, C.dark);
    R(-12, -2, 3, 2, C.claw);

    // 躯干
    R(-11, -20, 21, 12, C.body);
    R(-13, -17, 26, 8, C.body);
    R(-11, -22, 12, 3, C.light);
    R(-13, -17, 3, 6, C.light);
    R(8, -20, 3, 9, C.light);
    R(-13, -9, 26, 2, C.dark);
    // 熔岩肚甲
    R(-3, -13, 13, 7, C.belly);
    R(-1, -14, 9, 2, C.bellyLight);
    R(-3, -9, 13, 1, C.bellyDark);
    R(-2, -11, 11, 1, C.bellyDark);
    // 熔岩裂纹（前摇 / 二阶段变亮）
    const crackA = enraged ? C.magmaLight : C.magma;
    R(-8, -19, 2, 5, crackA);
    R(-6, -16, 4, 2, crackA);
    R(5, -20, 2, 4, crackA);
    R(4, -17, 4, 2, crackA);
    R(-10, -13, 3, 2, C.magma);

    // 前翼
    tri([[-2, -20], [-15, -35 + wingLift], [-11, -25 + wingLift], [-3, -18]], C.wing);
    tri([[-15, -35 + wingLift], [-10, -28 + wingLift], [-11, -25 + wingLift]], C.wingMem);
    R(-10, -29 + wingLift, 2, 7, C.wingBone);

    // 前腿（跳砸前摇时抬起）
    const legRaise = windSlam ? -4 : 0;
    R(4, -10 + legRaise, 7, 10, C.body);
    R(5, -9 + legRaise, 2, 7, C.light);
    R(3, -3 + legRaise, 10, 3, C.dark);
    R(11, -2 + legRaise, 3, 2, C.claw);

    // 脖颈与头部
    R(6, -27, 8, 10, C.body);
    R(7, -28, 6, 2, C.light);
    R(8, -33, 11, 8, C.body);
    R(17, -31, 7, 5, C.body);
    R(9, -34, 7, 2, C.light);
    R(18, -32, 5, 2, C.light);
    R(22, -30, 2, 1, C.mouth);
    R(18, -26, 2, 2, C.claw);
    R(21, -26, 2, 2, C.claw);
    // 下颚与口中熔光
    const jawDrop = breathing ? 2 : windBreath || windErupt ? 1 : 0;
    if (jawDrop > 0) {
      R(13, -27, 11, 2 + jawDrop, C.magmaLight);
      R(15, -27, 6, 1 + jawDrop, '#fff9e0');
    }
    R(12, -26 + jawDrop, 12, 2, C.dark);
    if (jawDrop > 0) R(16, -26 + jawDrop, 2, 2, C.claw);
    // 熔金犄角
    tri([[9, -34], [2, -42], [5, -34]], C.horn);
    tri([[2, -42], [6, -37], [7, -34]], C.hornLight);
    tri([[13, -35], [8, -43], [11, -35]], C.hornDark);
    // 眼睛
    if (!awake) {
      R(14, -30, 5, 1, '#6a3226');
    } else if (stunned) {
      R(13, -32, 2, 2, C.eye);
      R(15, -30, 2, 2, C.eye);
      R(17, -32, 2, 2, C.eye);
      R(15, -34, 2, 2, C.eye);
    } else {
      if (tele || p2) {
        ctx.save();
        ctx.globalAlpha = 0.35 + 0.25 * Math.sin(time * 14);
        ctx.fillStyle = C.eye;
        ctx.fillRect(12, -34, 11, 7);
        ctx.restore();
      }
      R(14, -32, 6, 3, C.eye);
      R(17, -32, 2, 3, C.mouth);
      R(14, -33, 6, 1, C.dark);
    }

    // 口中凝聚的熔光（吐息 / 弹幕前摇）
    if (windBreath || windVolley || breathing) {
      const k = windVolley ? 1 - this.telegraph / 0.52 : windBreath ? 1 - this.telegraph / 0.56 : 1;
      const r = 2 + Math.max(0, Math.min(1, k)) * 5;
      ctx.save();
      ctx.globalAlpha = 0.55 + 0.3 * Math.sin(time * 18);
      ctx.fillStyle = C.magmaLight;
      ctx.beginPath();
      ctx.arc(24, -27, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff9e0';
      ctx.beginPath();
      ctx.arc(24, -27, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 烈焰吐息：从口中喷出的火柱
    if (breathing) {
      for (let i = 0; i < 10; i += 1) {
        const k = i / 10;
        const lx = 24 + k * 40;
        const hh = 4 + k * 7 + Math.sin(time * 26 + i * 1.4) * 1.3;
        const ly = -27 - hh / 2 + Math.sin(time * 21 + i * 1.1) * 1.4;
        R(lx, ly, 8, hh, i % 3 === 0 ? '#ff6a2f' : i % 3 === 1 ? '#ffb347' : '#ffd166');
      }
      R(27, -30 + Math.sin(time * 30) * 0.5, 14, 5, '#fff3c4');
      R(34, -25, 16, 3, '#ffb347');
    }

    // 受击白闪
    if (flash) {
      ctx.globalAlpha = 0.3;
      R(-36, -45, 64, 46, '#ffffff');
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // 硬直眩晕星
    if (stunned && awake) {
      for (let i = 0; i < 3; i += 1) {
        const a = time * 4 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = '#fff3b0';
        ctx.fillRect(Math.round(cx - 10 + Math.cos(a) * 24), Math.round(footY - 140 + Math.sin(a) * 5), 4, 4);
      }
    }

    // 沉睡时的 Zzz
    if (!awake) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 226, 180, 0.75)';
      ctx.textAlign = 'center';
      ctx.font = 'bold 15px "Courier New", monospace';
      const drift = Math.sin(time * 1.5) * 3;
      ctx.fillText('z', cx + 52, this.y + 14 + drift * 0.4);
      ctx.font = 'bold 20px "Courier New", monospace';
      ctx.fillText('Z', cx + 66, this.y - 2 + drift * 0.6);
      ctx.restore();
    }
  }

  /** 第四章 Boss「苍穹巨鹏」：金白羽翼 + 青蓝身躯 + 胸口风之核心，俯冲/羽刃/飓风/雷击/旋风均有清晰可读姿态。 */
  _drawSkyBoss(ctx, time) {
    const cx = this.x + this.w / 2;
    const footY = this.y + this.h;
    const flash = this.hurtFlash > 0;
    const p2 = this.phase2;
    const awake = this.state === 'active';
    const tele = this.telegraph > 0;
    const airborne = !this.onGround;
    const diving = airborne || (this.attack === 'jump');
    const windDive = tele && this.attack === 'dive';
    const windPlume = tele && this.attack === 'plume';
    const windGust = tele && this.attack === 'gust';
    const windBolt = tele && this.attack === 'bolt';
    const windCyclone = tele && this.attack === 'cyclone';
    const casting = (this.attack === 'bolt' || this.attack === 'cyclone') && tele;
    const dashing = this.attack === 'gust' && this.telegraph <= 0;
    const recovering = this.attack === 'dive' && this.attackTimer > 0;
    const stunned = this.attack === 'stun' || recovering;

    const C = flash
      ? { body: '#ffffff', dark: '#ffffff', light: '#ffffff', belly: '#ffffff', wing: '#ffffff', wingDark: '#ffffff', gold: '#ffffff', goldLight: '#ffffff', beak: '#ffffff', eye: '#ffffff', gem: '#ffffff', storm: '#ffffff' }
      : {
          body: p2 ? '#4478c9' : '#4da3d9',
          dark: p2 ? '#274a8f' : '#2a6fa8',
          light: p2 ? '#8fb6f2' : '#8fd3ff',
          belly: '#e8f7ff',
          wing: '#f4fbff',
          wingDark: p2 ? '#b7c8f0' : '#b9dcf7',
          gold: p2 ? '#ffb347' : '#ffd166',
          goldLight: p2 ? '#ffe0a8' : '#fff3c4',
          beak: '#ffb347',
          eye: p2 ? '#ff8a5c' : '#16324d',
          gem: p2 ? '#ffb0e8' : '#7ff0ff',
          storm: p2 ? '#b28cff' : '#8fd3ff',
        };

    // 地面 / 高空投影
    ctx.fillStyle = 'rgba(8, 30, 58, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, GROUND_TOP + 2, airborne ? 34 : 46, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // 二阶段风暴光环
    if (p2 && awake) {
      const aura = 0.16 + 0.08 * Math.sin(time * 6);
      const g = ctx.createRadialGradient(cx, footY - 44, 8, cx, footY - 44, 86);
      g.addColorStop(0, `rgba(190,150,255,${aura + 0.08})`);
      g.addColorStop(0.6, `rgba(120,210,255,${aura})`);
      g.addColorStop(1, 'rgba(120,210,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - 90, footY - 136, 180, 144);
    }

    // 蓄力雷光：环绕全身的电弧
    if (casting) {
      ctx.save();
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(time * 22);
      ctx.strokeStyle = p2 ? '#d8c2ff' : '#c9f1ff';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        const a = time * 9 + i * 2.1;
        const r1 = 46 + Math.sin(a * 1.7) * 8;
        const r2 = 60 + Math.cos(a * 1.3) * 10;
        const px1 = cx + Math.cos(a) * r1;
        const py1 = footY - 52 + Math.sin(a) * r1 * 0.7;
        const px2 = cx + Math.cos(a + 0.24) * r2;
        const py2 = footY - 52 + Math.sin(a + 0.24) * r2 * 0.7;
        ctx.beginPath();
        ctx.moveTo(Math.round(px1), Math.round(py1));
        ctx.lineTo(Math.round((px1 + px2) / 2 + Math.sin(time * 30 + i) * 5), Math.round((py1 + py2) / 2));
        ctx.lineTo(Math.round(px2), Math.round(py2));
        ctx.stroke();
      }
      ctx.restore();
    }

    // 地面 / 空中前的提示环
    if (windDive || windGust) {
      const dur = windDive ? 0.38 : 0.52;
      const k = Math.max(0, Math.min(1, 1 - this.telegraph / dur));
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.4 * k;
      ctx.strokeStyle = windGust ? '#ffe9a8' : '#bfeaff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, GROUND_TOP + 1, 48 + k * 14, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      if (windGust) {
        ctx.fillStyle = 'rgba(255, 240, 200, 0.5)';
        for (let i = 0; i < 4; i += 1) {
          const ly = footY - 22 - i * 15;
          const lx = cx - this.facing * (42 + i * 9);
          ctx.fillRect(Math.round(lx + this.facing * 0) - (this.facing > 0 ? 26 : 0), Math.round(ly), 26 + i * 6, 3);
        }
      }
    }
    if (dashing) {
      ctx.fillStyle = 'rgba(200, 240, 255, 0.6)';
      for (let i = 0; i < 5; i += 1) {
        const ly = footY - 18 - i * 14;
        const len = 30 + i * 7;
        const lx = cx - this.facing * (44 + i * 10);
        ctx.fillRect(Math.round(lx - len / 2), Math.round(ly), len, 3);
      }
    }

    ctx.save();
    ctx.translate(Math.round(cx), Math.round(footY));
    ctx.scale(this.facing, 1);

    const bob = airborne ? 0 : Math.sin(time * 2.4) * 1.4;
    const crouch = windDive ? 0.88 + 0.03 * Math.sin(time * 26) : windGust ? 0.92 : 1;
    const lean = dashing ? 5 : windGust ? 2 : 0;
    const spread = airborne || dashing ? 1 : windPlume || windCyclone ? 0.85 : 0.55;
    const flap = Math.sin(this.flap);
    const wingLift = -Math.abs(flap) * 14 * spread - (spread - 0.5) * 12;

    const R = (x, y, w, h, color) => {
      ctx.fillStyle = color || C.body;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
    const tri = (pts, color) => {
      ctx.fillStyle = color || C.body;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      ctx.fill();
    };

    ctx.translate(lean, 0);
    ctx.scale(1, crouch);
    ctx.translate(0, bob);

    // 远侧后翼
    tri([[-12, -64 - bob], [-62, -76 + wingLift - bob], [-56, -46 - bob], [-18, -44 - bob]], C.wingDark);
    tri([[-62, -76 + wingLift - bob], [-80, -58 + wingLift - bob], [-58, -50 - bob]], C.wingDark);
    tri([[-52, -66 + wingLift * 0.7 - bob], [-68, -56 + wingLift * 0.7 - bob], [-50, -54 - bob]], C.gold);

    // 尾羽
    tri([[-30, -36], [-70, -22], [-62, -10], [-28, -18]], C.dark);
    tri([[-40, -32], [-80, -30], [-60, -18]], C.body);
    tri([[-48, -26], [-84, -16], [-64, -6]], C.dark);
    tri([[-58, -26], [-84, -18], [-68, -12]], C.gold);

    // 近侧大翼（前）
    tri([[4, -68], [52, -96 + wingLift], [76, -78 + wingLift], [52, -52], [8, -46]], C.wing);
    tri([[52, -96 + wingLift], [88, -86 + wingLift], [72, -68 + wingLift], [56, -62]], C.wingDark);
    tri([[40, -86 + wingLift * 0.8], [60, -96 + wingLift * 0.8], [58, -76 + wingLift * 0.8]], C.goldLight);
    tri([[30, -78 + wingLift * 0.6], [46, -86 + wingLift * 0.6], [44, -68 + wingLift * 0.6]], C.gold);
    R(20, -66, 30, 3, C.wingDark);
    R(26, -58, 26, 3, C.wingDark);
    R(16, -74, 20, 2, C.wingDark);

    // 躯干
    R(-34, -72, 66, 54, C.body);
    R(-38, -60, 74, 30, C.body);
    R(-34, -72, 66, 6, C.light);
    R(-38, -38, 74, 8, C.dark);
    R(-36, -64, 5, 22, C.dark);
    R(22, -70, 6, 28, C.light);
    // 腹部
    R(-10, -44, 46, 26, C.belly);
    R(-6, -44, 38, 4, '#ffffff');
    R(-10, -32, 46, 2, 'rgba(120, 170, 210, 0.5)');
    R(-8, -25, 42, 2, 'rgba(120, 170, 210, 0.5)');
    // 胸羽层
    R(-28, -58, 18, 10, C.light);
    R(-32, -50, 12, 6, C.dark);
    tri([[-26, -58], [-36, -66], [-22, -62]], C.light);

    // 胸口风之核心（蓄力时高亮）
    const corePulse = tele ? 1 : 0.55 + 0.2 * Math.sin(time * 4);
    ctx.save();
    ctx.globalAlpha = Math.min(1, 0.35 + corePulse * 0.55);
    ctx.fillStyle = C.gem;
    ctx.beginPath();
    ctx.arc(8, -54, tele ? 16 : 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    tri([[8, -66], [18, -54], [8, -42], [-2, -54]], flash ? '#ffffff' : C.gem);
    tri([[8, -61], [13, -54], [8, -47], [3, -54]], flash ? '#ffffff' : '#ffffff');

    // 爪
    R(-22, -22, 9, 16, C.gold);
    R(-28, -8, 20, 5, C.goldLight);
    R(-30, -3, 6, 3, C.gold);
    R(8, -22, 9, 16, C.gold);
    R(2, -8, 20, 5, C.goldLight);
    R(24, -3, 6, 3, C.gold);

    // 头部
    ctx.save();
    ctx.translate(16, -76);
    R(-12, -8, 34, 26, C.body);
    R(-10, -12, 28, 6, C.light);
    R(-12, -8, 34, 4, C.light);
    R(-4, 12, 30, 4, C.dark);
    // 头冠金羽
    tri([[-8, -8], [-18, -32], [0, -12]], C.gold);
    tri([[-2, -10], [-6, -38], [8, -12]], C.goldLight);
    tri([[4, -10], [10, -32], [14, -9]], C.gold);
    // 喙
    const beakOpen = windPlume || casting || this.attack === 'plume' ? 4 : 1;
    tri([[16, -3], [46, 2], [18, 8]], C.beak);
    R(18, 0, 14, 3, C.goldLight);
    tri([[18, 6 + beakOpen], [40, 8 + beakOpen], [18, 12 + beakOpen]], C.gold);
    // 眼睛
    if (!awake) {
      R(2, -2, 6, 1, '#16324d');
    } else if (stunned) {
      R(0, -2, 2, 2, C.eye);
      R(2, 0, 2, 2, C.eye);
      R(4, -2, 2, 2, C.eye);
      R(2, -4, 2, 2, C.eye);
    } else {
      if (tele || p2) {
        ctx.save();
        ctx.globalAlpha = 0.35 + 0.25 * Math.sin(time * 14);
        ctx.fillStyle = C.eye;
        ctx.fillRect(0, -4, 11, 7);
        ctx.restore();
      }
      R(2, -2, 6, 3, C.eye);
      R(5, -2, 2, 3, '#ffffff');
      R(2, -4, 6, 1, C.dark);
    }
    // 口中凝聚的风光
    if (windPlume || casting) {
      ctx.save();
      ctx.globalAlpha = 0.6 + 0.3 * Math.sin(time * 18);
      ctx.fillStyle = C.gem;
      ctx.beginPath();
      ctx.arc(30, 4, 4 + Math.abs(Math.sin(time * 12)) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // 受击白闪
    if (flash) {
      ctx.globalAlpha = 0.3;
      R(-40, -100, 88, 100, '#ffffff');
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // 硬直眩晕星
    if (stunned && awake) {
      for (let i = 0; i < 3; i += 1) {
        const a = time * 4 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = '#fff3b0';
        ctx.fillRect(Math.round(cx - 8 + Math.cos(a) * 26), Math.round(footY - 104 + Math.sin(a) * 5), 4, 4);
      }
    }

    // 沉睡时的 Zzz
    if (!awake) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 240, 200, 0.78)';
      ctx.textAlign = 'center';
      ctx.font = 'bold 15px "Courier New", monospace';
      const drift = Math.sin(time * 1.5) * 3;
      ctx.fillText('z', cx + 50, this.y + 16 + drift * 0.4);
      ctx.font = 'bold 20px "Courier New", monospace';
      ctx.fillText('Z', cx + 64, this.y - 2 + drift * 0.6);
      ctx.restore();
    }
  }

  /** 终章 Boss「枯寂 · THE WITHERING」：失衡的回声 —— 紫黑暗影披风 + 裂纹面具 + 胸前被撕裂的四色源核。 */
  _drawEonBoss(ctx, time) {
    const cx = this.x + this.w / 2;
    const footY = this.y + this.h;
    const flash = this.hurtFlash > 0;
    const p2 = this.phase2;
    const awake = this.state === 'active';
    const tele = this.telegraph > 0;
    const falling = this.mode === 'slam';
    const striking = this.attack === 'strike' && this.telegraph <= 0;
    const stunned = awake && !tele && (this.mode === 'recover' || this.stunTimer > 0);
    const casting = tele;
    const C = flash
      ? { cloak: '#ffffff', dark: '#ffffff', light: '#ffffff', trim: '#ffffff', trimLight: '#ffffff', mask: '#ffffff', maskDark: '#ffffff', eye: '#ffffff' }
      : {
          cloak: p2 ? '#22133a' : '#2a1a44',
          dark: p2 ? '#120a22' : '#170d28',
          light: p2 ? '#4b2c7c' : '#3d2868',
          trim: p2 ? '#ff9a5c' : '#d1a94e',
          trimLight: p2 ? '#ffd9b0' : '#ffeab0',
          mask: p2 ? '#ece0e6' : '#f1e8d8',
          maskDark: p2 ? '#a892a8' : '#b6a8b8',
          eye: p2 ? '#ff6a4a' : '#ffd166',
        };

    // 地面投影
    ctx.fillStyle = 'rgba(10, 6, 22, 0.32)';
    ctx.beginPath();
    ctx.ellipse(cx, GROUND_TOP + 2, falling ? 40 : 50, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // 二阶段 / 蓄力光环
    if (awake && (p2 || tele)) {
      const aura = (p2 ? 0.2 : 0.12) + 0.07 * Math.sin(time * 6) + (tele ? 0.1 : 0);
      const g = ctx.createRadialGradient(cx, footY - 52, 8, cx, footY - 52, 96);
      g.addColorStop(0, `rgba(201,160,255,${(aura + 0.1).toFixed(3)})`);
      g.addColorStop(0.55, p2 ? `rgba(255,120,90,${aura.toFixed(3)})` : `rgba(138,99,214,${aura.toFixed(3)})`);
      g.addColorStop(1, 'rgba(120,80,200,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - 100, footY - 156, 200, 164);
    }
    // 蓄力时环绕的虚空电弧
    if (casting) {
      ctx.save();
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(time * 22);
      ctx.strokeStyle = p2 ? '#ffb08a' : '#d8c2ff';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i += 1) {
        const a = time * 8 + i * 1.6;
        const r = 58 + Math.sin(a * 1.6) * 10;
        const x1 = cx + Math.cos(a) * r;
        const y1 = footY - 56 + Math.sin(a) * r * 0.72;
        const a2 = a + 0.26;
        const x2 = cx + Math.cos(a2) * (r + 12);
        const y2 = footY - 56 + Math.sin(a2) * (r + 12) * 0.72;
        ctx.beginPath();
        ctx.moveTo(Math.round(x1), Math.round(y1));
        ctx.lineTo(Math.round((x1 + x2) / 2 + Math.sin(time * 30 + i) * 5), Math.round((y1 + y2) / 2));
        ctx.lineTo(Math.round(x2), Math.round(y2));
        ctx.stroke();
      }
      ctx.restore();
    }
    // 坠击的地面预警环
    if ((tele && this.attack === 'slam') || falling) {
      const k = falling ? 1 : Math.min(1, 1 - this.telegraph / (p2 ? 0.42 : 0.52));
      const ringX = falling && this.slamTargetX !== undefined ? this.slamTargetX + this.w / 2 : cx;
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.45 * k;
      ctx.strokeStyle = p2 ? '#ff9a6a' : '#d8c2ff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(ringX, GROUND_TOP + 1, 60 + k * 22, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (striking) {
      ctx.fillStyle = 'rgba(201, 160, 255, 0.5)';
      for (let i = 0; i < 5; i += 1) {
        const ly = footY - 16 - i * 16;
        const len = 34 + i * 8;
        const lx = cx - this.facing * (52 + i * 10);
        ctx.fillRect(Math.round(lx - len / 2), Math.round(ly), len, 3);
      }
    }

    ctx.save();
    ctx.translate(Math.round(cx), Math.round(footY));
    ctx.scale(this.facing, 1);

    const bob = Math.sin(time * 2.1) * 1.6;
    const shake = tele ? Math.sin(time * 34) * 1.4 : 0;
    const crouch = stunned ? 0.9 : tele ? 0.97 : 1;
    ctx.translate(shake, bob);
    ctx.scale(1, crouch);

    const R = (x, y, w, h, color) => {
      ctx.fillStyle = color || C.cloak;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
    const tri = (pts, color) => {
      ctx.fillStyle = color || C.cloak;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      ctx.fill();
    };

    // 影须（披风下摆垂落的暗紫触须）
    for (let i = 0; i < 5; i += 1) {
      const tx = -34 + i * 17 + Math.sin(time * 3 + i * 1.3) * 5;
      const len = 14 + (i % 2 ? 12 : 4) + Math.sin(time * 4 + i) * 3;
      R(tx, 2, 5, len, i % 2 ? 'rgba(138,99,214,0.55)' : 'rgba(90,60,160,0.6)');
      R(tx + 1, 2 + len, 3, 5, 'rgba(201,160,255,0.4)');
    }

    // 披风主体（层叠的暗影轮廓）
    tri([[-30, -92], [-64, -66], [-42, -52]], C.dark);
    tri([[30, -92], [64, -66], [42, -52]], C.dark);
    R(-28, -94, 56, 20, C.light);
    R(-38, -80, 76, 26, C.cloak);
    R(-48, -56, 96, 30, C.cloak);
    R(-42, -28, 84, 22, C.dark);
    R(-30, -8, 60, 10, C.dark);
    // 披风下摆锯齿
    for (let i = 0; i < 5; i += 1) tri([[-34 + i * 16, -2], [-26 + i * 16, 8], [-18 + i * 16, -2]], C.dark);
    // 肩甲与金边
    R(-42, -84, 22, 10, C.light);
    R(20, -84, 22, 10, C.light);
    R(-44, -78, 88, 4, C.trim);
    tri([[-44, -84], [-64, -98], [-38, -74]], C.light);
    tri([[44, -84], [64, -98], [38, -74]], C.light);
    R(-60, -100, 10, 6, C.trim);
    R(50, -100, 10, 6, C.trim);
    // 披风竖纹
    R(-18, -56, 3, 34, C.light);
    R(14, -56, 3, 34, C.light);
    R(-6, -56, 3, 28, C.light);

    // 手臂（前摇时抬起）
    const armLift = tele ? -22 : stunned ? 10 : 0;
    R(-58, -56 + armLift * 0.6, 14, 38, C.light);
    R(-62, -20 + armLift * 0.6, 22, 9, C.trim);
    R(-64, -12 + armLift * 0.6, 6, 5, C.trimLight);
    R(44, -56 + armLift, 14, 38, C.light);
    R(42, -20 + armLift, 22, 9, C.trim);
    R(58, -12 + armLift, 6, 5, C.trimLight);

    // 胸前的四色源核（枯寂的核心是被撕裂的源核）
    const corePulse = tele ? 1 : 0.6 + 0.22 * Math.sin(time * 4);
    ctx.save();
    ctx.globalAlpha = Math.min(1, 0.32 + corePulse * 0.5);
    ctx.fillStyle = p2 ? '#ff8a5c' : '#c9a0ff';
    ctx.beginPath();
    ctx.arc(0, -44, tele ? 22 : 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = C.dark;
    ctx.beginPath();
    ctx.arc(0, -44, 14, 0, Math.PI * 2);
    ctx.fill();
    const quad = p2 && tele ? ['#ff8a5c', '#ffd166', '#c9a0ff', '#ff9a6a'] : ['#63cf5c', '#5fc8f0', '#ff8a4c', '#8fd3ff'];
    const qr = tele ? 11 : 9 + Math.sin(time * 3) * 1;
    for (let i = 0; i < 4; i += 1) {
      ctx.fillStyle = flash ? '#ffffff' : quad[i];
      ctx.beginPath();
      ctx.moveTo(0, -44);
      ctx.arc(0, -44, qr, -Math.PI / 2 + i * (Math.PI / 2), -Math.PI / 2 + (i + 1) * (Math.PI / 2));
      ctx.closePath();
      ctx.fill();
    }
    // 源核上的裂纹
    ctx.strokeStyle = p2 ? '#2a1030' : '#1c1030';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, -50);
    ctx.lineTo(-1, -44);
    ctx.lineTo(-6, -37);
    ctx.moveTo(3, -52);
    ctx.lineTo(1, -45);
    ctx.lineTo(8, -40);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-2, -46, 3, 3);

    // 面具（裂纹白骨色）
    R(-18, -92, 36, 36, C.mask);
    R(-22, -86, 44, 24, C.mask);
    R(-16, -58, 32, 4, C.maskDark);
    R(-18, -92, 36, 3, C.maskDark);
    // 面具裂纹
    R(-20, -78, 3, 10, C.maskDark);
    R(15, -72, 3, 8, C.maskDark);
    R(-6, -90, 2, 8, C.maskDark);
    // 眼窝与眼睛
    R(-15, -78, 12, 8, C.dark);
    R(3, -78, 12, 8, C.dark);
    if (!awake) {
      R(-13, -74, 8, 2, C.maskDark);
      R(5, -74, 8, 2, C.maskDark);
    } else if (stunned) {
      // 眩晕眼：×
      R(-12, -76, 2, 2, C.eye);
      R(-10, -74, 2, 2, C.eye);
      R(-8, -76, 2, 2, C.eye);
      R(-10, -78, 2, 2, C.eye);
      R(6, -76, 2, 2, C.eye);
      R(8, -74, 2, 2, C.eye);
      R(10, -76, 2, 2, C.eye);
      R(8, -78, 2, 2, C.eye);
    } else {
      if (tele || p2) {
        ctx.save();
        ctx.globalAlpha = 0.35 + 0.25 * Math.sin(time * 14);
        ctx.fillStyle = C.eye;
        ctx.fillRect(-16, -80, 14, 12);
        ctx.fillRect(2, -80, 14, 12);
        ctx.restore();
      }
      R(-13, -76, 8, 4, C.eye);
      R(5, -76, 8, 4, C.eye);
      R(-11, -76, 2, 2, '#ffffff');
      R(7, -76, 2, 2, '#ffffff');
    }
    // 面具额心的菱形印记
    tri([[0, -96], [5, -90], [0, -84], [-5, -90]], flash ? '#ffffff' : tele || p2 ? C.eye : '#c9a0ff');

    // 悬浮的王冠碎晶（随呼吸上下浮动）
    const crownBob = Math.sin(time * 2.4) * 3 + (tele ? -6 : 0);
    for (let i = 0; i < 5; i += 1) {
      const hgt = i === 2 ? 18 : i % 2 === 0 ? 11 : 14;
      const sx = -28 + i * 14 + Math.sin(time * 1.8 + i * 1.4) * 2;
      const sy = -118 - hgt + crownBob + (i === 2 ? -4 : 0);
      tri([[sx, sy], [sx + 6, sy + hgt * 0.5], [sx + 3, sy + hgt], [sx - 3, sy + hgt], [sx - 6, sy + hgt * 0.5]], flash ? '#ffffff' : i === 2 ? C.trimLight : C.trim);
      ctx.fillStyle = p2 ? 'rgba(255,138,92,0.8)' : 'rgba(201,160,255,0.8)';
      ctx.fillRect(Math.round(sx - 1), Math.round(sy + hgt * 0.42), 3, 3);
    }

    // 受击白闪
    if (flash) {
      ctx.globalAlpha = 0.3;
      R(-46, -104, 92, 110, '#ffffff');
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // 硬直眩晕星
    if (stunned) {
      for (let i = 0; i < 3; i += 1) {
        const a = time * 4.2 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = '#ffe27a';
        ctx.fillRect(Math.round(cx - 8 + Math.cos(a) * 30), Math.round(footY - 124 + Math.sin(a) * 6), 4, 4);
      }
    }
    // 沉睡时的 Zzz
    if (!awake) {
      ctx.save();
      ctx.fillStyle = 'rgba(226, 210, 255, 0.78)';
      ctx.textAlign = 'center';
      ctx.font = 'bold 15px "Courier New", monospace';
      const drift = Math.sin(time * 1.5) * 3;
      ctx.fillText('z', cx + 52, this.y + 22 + drift * 0.4);
      ctx.font = 'bold 20px "Courier New", monospace';
      ctx.fillText('Z', cx + 66, this.y + 4 + drift * 0.6);
      ctx.restore();
    }
  }

  /** 残响之灵：淡紫金调的归寂残响，胸口是一枚闪烁四色光芒的碎晶；蓄力时核心高亮。 */
  _drawEcho(ctx, time) {
    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2;
    const flash = this.hurtFlash > 0;
    const charging = this.charge > 0;
    const k = charging ? 1 - this.charge / this.chargeTime : 0;
    const C = flash
      ? { body: '#ffffff', light: '#ffffff', dark: '#ffffff', core: '#ffffff', eye: '#ffffff', tail: 'rgba(255,255,255,0.7)' }
      : { body: '#b79be8', light: '#e8dcff', dark: '#5a3a8c', core: '#ffd166', eye: '#1c1030', tail: 'rgba(150,110,230,0.55)' };
    const bob = Math.sin(time * 2.2 + this.phase) * 2;
    const y = cy + bob;
    // 光晕
    const halo = ctx.createRadialGradient(cx, y, 2, cx, y, charging ? 34 : 24);
    halo.addColorStop(0, charging ? 'rgba(255,220,150,0.5)' : 'rgba(201,160,255,0.34)');
    halo.addColorStop(1, 'rgba(150,110,230,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(cx - 36, y - 36, 72, 72);
    // 尾焰（向下飘散的残响）
    for (let i = 0; i < 3; i += 1) {
      const p = ((time * 1.6 + i * 0.33 + this.phase) % 1 + 1) % 1;
      const tx = cx - this.facing * 2 + Math.sin(time * 5 + i * 1.7) * 5;
      const ty = y + 10 + p * 16;
      ctx.fillStyle = i % 2 ? C.tail : 'rgba(255,209,102,0.45)';
      ctx.fillRect(Math.round(tx - 6 + i * 4 - p * 4), Math.round(ty), Math.max(2, 6 - i * 2), 4);
    }
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(y));
    ctx.scale(this.facing, 1);
    const R = (x, yy, w, h, color) => {
      ctx.fillStyle = color || C.body;
      ctx.fillRect(Math.round(x), Math.round(yy), Math.round(w), Math.round(h));
    };
    // 兜帽般的躯干
    R(-11, -12, 22, 18, C.body);
    R(-9, -16, 18, 6, C.light);
    R(-13, -6, 26, 8, C.dark);
    R(-8, 4, 16, 6, C.dark);
    // 两侧的残响飘带
    for (let i = 0; i < 2; i += 1) {
      const sway = Math.sin(time * 4 + i * 2 + this.phase) * 3;
      R(-18 + i * 34 + sway, -4, 5, 14, i === 0 ? C.light : C.body);
      R(-20 + i * 36 + sway * 1.2, 8, 4, 7, C.tail);
    }
    // 额前碎晶（四色闪动）
    const gem = ['#63cf5c', '#5fc8f0', '#ff8a4c', '#8fd3ff'][Math.floor((time * 3 + this.phase) % 4)];
    R(-2, -20, 4, 6, flash ? '#ffffff' : gem);
    // 核心
    const r = charging ? 6 + k * 2 : 4.5 + Math.sin(time * 4 + this.phase) * 0.7;
    ctx.fillStyle = C.dark;
    ctx.beginPath();
    ctx.arc(0, -1, r + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = charging ? '#fff0b8' : C.core;
    ctx.beginPath();
    ctx.arc(0, -1, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-1, -3, 2, 2);
    // 眼睛
    R(-7, -10, 4, 3, charging || flash ? '#ffd166' : C.eye);
    R(3, -10, 4, 3, charging || flash ? '#ffd166' : C.eye);
    if (charging) {
      // 蓄力时身前凝聚的残响弹
      R(10, -6, 5, 5, 'rgba(255,240,184,0.95)');
      R(11, -5, 3, 3, '#b28cff');
    }
    ctx.restore();
    // 环绕的残响圈
    const ring = charging ? 1 : 0.7;
    ctx.strokeStyle = `rgba(201,160,255,${(0.28 + 0.22 * Math.sin(time * 5 + this.phase)).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(cx, y + 6, 18 * ring, 5 * ring, Math.sin(time + this.phase) * 0.3, 0, Math.PI * 2);
    ctx.stroke();
  }

  /** 风灵：半透明的青白风精，身姿轻盈；蓄力时身前凝聚风球。 */
  _drawGale(ctx, time) {
    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2;
    const flash = this.hurtFlash > 0;
    const charging = this.charge > 0;
    const chargeK = charging ? 1 - this.charge / this.chargeTime : 0;
    const C = flash
      ? { body: '#ffffff', dark: '#ffffff', light: '#ffffff', core: '#ffffff', eye: '#ffffff', pupil: '#ffffff', tail: 'rgba(255,255,255,0.6)' }
      : { body: '#bfe9ff', dark: '#5fb6e8', light: '#f2fbff', core: '#7ff0ff', eye: '#1a3550', pupil: '#0e2238', tail: 'rgba(140,215,255,0.6)' };

    ctx.fillStyle = 'rgba(10, 34, 60, 0.16)';
    ctx.beginPath();
    ctx.ellipse(cx, GROUND_TOP + 2, 13, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    if (charging) {
      ctx.save();
      ctx.globalAlpha = 0.25 + 0.4 * chargeK;
      ctx.strokeStyle = '#bff4ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 15 + chargeK * 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const bob = Math.sin(this.animTime * 2.8 + this.phase) * 2.4;
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(cy + bob));
    ctx.scale(this.facing >= 0 ? 1 : -1, 1);
    const R = (x, y, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
    const tri = (pts, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      ctx.fill();
    };

    const sway = Math.sin(time * 6 + this.phase) * 2;
    // 拖尾风丝
    R(-24 + sway, -2, 10, 4, C.dark);
    R(-30 - sway, 2, 12, 3, C.tail);
    R(-34 + sway, -6, 6, 2, C.tail);

    // 风团身躯
    R(-9, -12, 18, 24, C.body);
    R(-13, -8, 26, 16, C.body);
    R(-7, -15, 14, 4, C.light);
    R(-11, -10, 6, 8, C.light);
    R(-9, 7, 18, 4, C.dark);
    // 头顶两撮风羽
    tri([[-10, -10], [-18, -19], [-6, -4]], C.body);
    tri([[8, -10], [18, -19], [8, -4]], C.light);
    tri([[-14, -14], [-20, -20], [-10, -12]], C.core);
    // 眼睛
    R(-7, -4, 5, 7, C.eye);
    R(2, -4, 5, 7, C.eye);
    R(-6, -1, 2, 4, C.pupil);
    R(3, -1, 2, 4, C.pupil);
    R(-6, -5, 3, 1, '#ffffff');
    R(3, -5, 3, 1, '#ffffff');
    // 小嘴
    R(-1, 5, 4, 2, C.dark);
    // 蓄力风球
    if (charging) {
      const r = 3 + chargeK * 5;
      R(13, -r, r * 2, r * 2, C.core);
      R(15, -r + 2, r * 2 - 4, r * 2 - 4, '#ffffff');
    }
    ctx.restore();

    this._drawMiniHealth(ctx, cx, this.y - 14);
  }

  /** 雷云：紫灰色的雷暴云团，蓄力时电光闪烁；落雷后残留电火花。 */
  _drawStorm(ctx, time) {
    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2;
    const flash = this.hurtFlash > 0;
    const charging = this.charge > 0;
    const chargeK = charging ? 1 - this.charge / this.chargeTime : 0;
    const sparked = this.spark > 0;
    const C = flash
      ? { body: '#ffffff', dark: '#ffffff', light: '#ffffff', belly: '#ffffff', eye: '#ffffff', pupil: '#ffffff', bolt: '#ffffff' }
      : { body: '#8e86c9', dark: '#5e559e', light: '#c3bdf0', belly: '#6f67b0', eye: '#fff3b0', pupil: '#2a2250', bolt: '#fff3a8' };

    // 蓄力时云体光晕
    if (charging) {
      const g = ctx.createRadialGradient(cx, cy, 6, cx, cy, 46);
      g.addColorStop(0, `rgba(255, 243, 168, ${0.35 + 0.3 * chargeK})`);
      g.addColorStop(1, 'rgba(255, 243, 168, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - 48, cy - 48, 96, 96);
    }

    const bob = Math.sin(this.animTime * 1.6 + this.phase) * 3;
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(cy + bob));
    ctx.scale(this.facing >= 0 ? 1 : -1, 1);
    const R = (x, y, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
    const flick = Math.sin(time * 12 + this.phase) * 1.5;
    // 云团
    R(-22, -4, 44, 16, C.body);
    R(-26, 2, 52, 10, C.dark);
    R(-16, -12, 32, 12, C.body);
    R(-10 + flick * 0.5, -18, 18, 8, C.light);
    R(-24, 8, 14, 5, C.belly);
    R(10, 8, 14, 5, C.belly);
    R(6, -14, 12, 5, C.light);
    R(-22, 0, 6, 5, C.light);
    // 怒目
    R(-12, 1, 7, 4, C.eye);
    R(5, 1, 7, 4, C.eye);
    R(-10 + (charging ? 2 : 0), 2, 3, 3, C.pupil);
    R(7 + (charging ? 2 : 0), 2, 3, 3, C.pupil);
    R(-13, -1, 9, 2, C.dark);
    R(4, -1, 9, 2, C.dark);
    // 嘴角电弧
    if (charging) {
      const k = Math.max(0, chargeK);
      R(-8, 11, 2 + k * 3, 2, C.bolt);
      R(6, 11, 2 + k * 3, 2, C.bolt);
      R(-2 + Math.sin(time * 24) * 3, 14 + k * 3, 4, 3, C.bolt);
      R(-2, -22 - k * 4, 4, 5 + k * 3, C.bolt);
    } else if (sparked) {
      ctx.globalAlpha = 0.8;
      R(-4, 13, 3, 4, C.bolt);
      R(-6, 17, 3, 3, C.bolt);
      R(2, 13, 2, 3, C.bolt);
      ctx.globalAlpha = 1;
    }
    // 受击白闪
    if (flash) {
      ctx.globalAlpha = 0.35;
      R(-26, -18, 52, 32, '#ffffff');
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    this._drawMiniHealth(ctx, cx, this.y - 16);
  }

  /** 余烬火灵：悬浮的橙红火焰团，蓄力时核心发亮、外焰收拢。 */
  _drawEmber(ctx, time) {
    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2;
    const flash = this.hurtFlash > 0;
    const charging = this.charge > 0;
    const chargeK = charging ? 1 - this.charge / this.chargeTime : 0;
    const C = flash
      ? { body: '#ffffff', dark: '#ffffff', light: '#ffffff', core: '#ffffff', eye: '#ffffff', pupil: '#ffffff' }
      : { body: '#ff7b3a', dark: '#c9421c', light: '#ffb347', core: '#fff3c4', eye: '#fff6dc', pupil: '#5a1c1c' };

    // 地面投影
    ctx.fillStyle = 'rgba(12, 6, 8, 0.18)';
    ctx.beginPath();
    ctx.ellipse(cx, GROUND_TOP + 2, 14, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 蓄力警示光环
    if (charging) {
      ctx.save();
      ctx.globalAlpha = 0.25 + 0.4 * chargeK;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(cx, cy, 12 + chargeK * 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const bob = Math.sin(this.animTime * 2.6 + this.phase) * 2.2;
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(cy + bob));
    ctx.scale(this.facing >= 0 ? 1 : -1, 1);
    const R = (x, y, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };

    const flick = Math.sin(time * 11 + this.phase) * 2;
    const shrink = charging ? 0.92 : 1;
    ctx.scale(shrink, shrink);

    // 外焰：上窄下宽的火舌
    R(-4 + flick * 0.4, -19, 7, 6, C.body);
    R(-9 - flick * 0.3, -14, 17, 5, C.body);
    R(-13, -10, 26, 10, C.body);
    R(-11, 0, 22, 7, C.body);
    R(-6, 7, 12, 4, C.body);
    R(-2 + flick * 0.5, 10, 5, 3, C.dark);
    // 暗部与亮部
    R(-13, -3, 6, 7, C.dark);
    R(8, -8, 5, 11, C.dark);
    R(-8, -13, 7, 3, C.light);
    R(-11, -9, 4, 4, C.light);
    // 内焰核心
    R(-7, -8, 14, 10, C.light);
    R(-5, -9, 10, 3, C.core);
    R(-4, -4, 8, 5, charging ? '#ffffff' : C.core);
    R(-2, -11 + flick * 0.4, 4, 3, C.light);
    // 眼睛
    R(-6, -5, 4, 5, C.eye);
    R(3, -5, 4, 5, C.eye);
    R(-5, -3, 2, 3, C.pupil);
    R(4, -3, 2, 3, C.pupil);
    // 怒眉
    R(-7, -7, 5, 2, C.dark);
    R(3, -7, 5, 2, C.dark);
    R(-2, 2, 5, 2, C.dark);
    // 嘴边将吐出的熔光
    if (charging) {
      R(10, 0, 5, 5, '#fff3c4');
      R(13, 1, 3, 3, '#ffd166');
    }
    ctx.restore();

    // 余烬微粒
    if (Math.sin(time * 3 + this.phase) > 0.7) {
      ctx.fillStyle = 'rgba(255, 200, 110, 0.85)';
      ctx.fillRect(Math.round(cx - 12 - (time * 20) % 8), Math.round(this.y - 4 + Math.sin(time * 4) * 4), 2, 2);
    }

    this._drawMiniHealth(ctx, cx, this.y - 14);
  }

  /** 熔岩甲虫：黑曜石甲壳 + 发光的熔岩裂纹；蓄力时抖动发亮，冲锋时带速度线。 */
  _drawMagma(ctx, time) {
    const cx = this.x + this.w / 2;
    const footY = this.y + this.h;
    const flash = this.hurtFlash > 0;
    const windup = this.mode === 'windup';
    const charging = this.mode === 'charge';
    const recover = this.mode === 'recover';
    const C = flash
      ? { shell: '#ffffff', dark: '#ffffff', light: '#ffffff', lava: '#ffffff', lavaLight: '#ffffff', eye: '#ffffff', pupil: '#ffffff', leg: '#ffffff' }
      : {
          shell: '#3a2326',
          dark: '#241417',
          light: '#5e3a3d',
          lava: windup || charging ? '#ffd166' : '#ff6a2f',
          lavaLight: windup || charging ? '#fff9e0' : '#ffb347',
          eye: '#ffe066',
          pupil: '#3a1414',
          leg: '#1b1013',
        };

    // 影子
    ctx.fillStyle = 'rgba(12, 6, 8, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, footY + 1, 20, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // 蓄力/冲锋光晕
    if (windup || charging) {
      ctx.save();
      ctx.globalAlpha = 0.22 + 0.12 * Math.sin(time * 22);
      ctx.fillStyle = '#ff8a3a';
      ctx.beginPath();
      ctx.ellipse(cx, footY - 9, charging ? 28 : 23, charging ? 17 : 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(Math.round(cx), Math.round(footY));
    if (windup) ctx.translate(Math.sin(time * 62) * 1.6, 0);
    ctx.scale(this.facing >= 0 ? 1 : -1, 1);
    const R = (x, y, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };

    // 六条小短腿（行走 / 蓄力时高频踏步）
    const stride = charging || recover ? 0 : Math.sin(this.animTime * (windup ? 36 : 14) + this.phase);
    const l1 = stride * 2;
    const l2 = -stride * 2;
    R(-17, -9 + l1 * 0.4, 5, 4, C.leg);
    R(-18, -6 + l1 * 0.4, 4, 3, C.leg);
    R(-9, -8 + l2 * 0.4, 5, 4, C.leg);
    R(-10, -5 + l2 * 0.4, 4, 3, C.leg);
    R(9, -8 + l1 * 0.4, 5, 4, C.leg);
    R(10, -5 + l1 * 0.4, 4, 3, C.leg);
    R(14, -9 + l2 * 0.4, 5, 4, C.leg);
    R(16, -6 + l2 * 0.4, 4, 3, C.leg);
    R(-16, -14, 4, 6, C.leg);
    R(12, -14, 4, 6, C.leg);

    // 甲壳（阶梯拱形）
    R(-15, -11, 30, 11, C.shell);
    R(-13, -18, 26, 8, C.shell);
    R(-9, -22, 18, 5, C.shell);
    R(-5, -24, 10, 3, C.shell);
    // 暗部与亮部
    R(-15, -4, 30, 3, C.dark);
    R(11, -16, 4, 7, C.dark);
    R(-14, -16, 3, 6, C.dark);
    R(-10, -23, 10, 2, C.light);
    R(-13, -19, 5, 3, C.light);
    R(-3, -25, 5, 2, C.light);
    R(0, -22, 7, 2, C.light);

    // 熔岩裂纹（发光）
    R(-10, -16, 2, 8, C.lava);
    R(-8, -12, 7, 2, C.lava);
    R(-2, -20, 2, 6, C.lava);
    R(4, -15, 2, 7, C.lava);
    R(3, -10, 6, 2, C.lava);
    R(-5, -17, 4, 2, C.lavaLight);
    R(6, -18, 3, 2, C.lavaLight);
    R(-11, -15, 2, 2, C.lavaLight);

    // 头部（朝前 +x）
    R(13, -15, 9, 11, C.dark);
    R(15, -13, 8, 6, C.shell);
    R(15, -12, 7, 2, C.light);
    // 大颚
    R(21, -13, 4, 3, C.lavaLight);
    R(21, -8, 4, 3, C.lavaLight);
    R(23, -11, 2, 2, C.dark);
    // 眼睛与触角
    R(17, -11, 4, 4, C.eye);
    R(19, -10, 2, 2, C.pupil);
    R(15, -19, 2, 5, C.dark);
    R(18, -18, 2, 5, C.dark);
    R(20, -16, 2, 2, C.lava);

    // 冲锋速度线
    if (charging) {
      ctx.fillStyle = 'rgba(255, 170, 90, 0.6)';
      ctx.fillRect(-32, -17, 12, 2);
      ctx.fillRect(-36, -10, 16, 3);
      ctx.fillRect(-30, -4, 10, 2);
    }
    // 受击白闪
    if (flash) {
      ctx.globalAlpha = 0.35;
      R(-16, -24, 39, 25, '#ffffff');
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // 蓄力提示：头顶「!」
    if (windup) {
      ctx.save();
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 30);
      ctx.fillStyle = '#ffe066';
      ctx.font = 'bold 16px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('!', cx, this.y - 8);
      ctx.restore();
    }

    this._drawMiniHealth(ctx, cx, this.y - 14);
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

  /** 8.0 蚀魂幽火：紫色鬼火，拖着小尾焰缓慢贴近玩家。 */
  _drawWisp(ctx, time) {
    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2 + Math.sin(time * 3 + this.phase) * 2;
    const flash = this.hurtFlash > 0;
    const R = (x, y, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
    // 外圈幽光
    const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, 30);
    halo.addColorStop(0, flash ? 'rgba(255,255,255,0.6)' : 'rgba(190,120,255,0.42)');
    halo.addColorStop(1, 'rgba(120,60,220,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(cx - 32, cy - 32, 64, 64);
    // 尾焰（向下拖曳的紫色火舌）
    for (let i = 0; i < 3; i += 1) {
      const p = ((time * 2.1 + i * 0.3 + this.phase) % 1 + 1) % 1;
      const tx = cx + Math.sin(time * 6 + i * 1.9) * 4 - this.facing * 2;
      const ty = cy + 6 + p * 16;
      R(tx - 3, ty, 6 - i, 5, i === 0 ? '#d9b3ff' : i === 1 ? '#a86bff' : 'rgba(140,90,230,0.6)');
    }
    // 魂火主体
    R(cx - 9, cy - 10, 18, 16, flash ? '#ffffff' : '#8f5be0');
    R(cx - 7, cy - 13, 14, 5, flash ? '#ffffff' : '#c9a0ff');
    R(cx - 12, cy - 4, 24, 9, flash ? '#ffffff' : '#6a3fc0');
    R(cx - 6, cy + 5, 12, 4, flash ? '#ffffff' : '#4a2a8a');
    // 眼睛（朝向玩家一侧）
    R(cx - 7 + (this.facing > 0 ? 2 : 0), cy - 4, 4, 4, '#fff3c4');
    R(cx + 3 + (this.facing > 0 ? 2 : 0), cy - 4, 4, 4, '#fff3c4');
    R(cx - 6 + (this.facing > 0 ? 2 : 0), cy - 3, 2, 2, '#3a1a6a');
    R(cx + 4 + (this.facing > 0 ? 2 : 0), cy - 3, 2, 2, '#3a1a6a');
    this._drawMiniHealth(ctx, cx, this.y - 8);
  }

  /** 8.0 源核哨兵：嵌入地面的源核机关塔，蓄力时炮口聚起紫光。 */
  _drawSentry(ctx, time) {
    const cx = this.x + this.w / 2;
    const footY = this.y + this.h;
    const flash = this.hurtFlash > 0;
    const charging = this.charge > 0;
    const k = charging ? 1 - this.charge / this.chargeTime : 0;
    const R = (x, y, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
    // 地面阴影
    ctx.fillStyle = 'rgba(10, 8, 20, 0.34)';
    ctx.beginPath();
    ctx.ellipse(cx, footY, 24, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // 基座（梯形石墩）
    R(cx - 18, footY - 10, 36, 10, flash ? '#ffffff' : '#3d3558');
    R(cx - 14, footY - 18, 28, 9, flash ? '#ffffff' : '#4f4670');
    R(cx - 10, footY - 30, 20, 13, flash ? '#ffffff' : '#6a5c96');
    // 顶端源核
    R(cx - 7, footY - 38, 14, 8, flash ? '#ffffff' : '#8d7cc4');
    R(cx - 3, footY - 35, 6, 6, charging ? '#ffd166' : '#c9a0ff');
    // 侧翼导轨
    R(cx - 16, footY - 28, 5, 10, flash ? '#ffffff' : '#9384c9');
    R(cx + 11, footY - 28, 5, 10, flash ? '#ffffff' : '#9384c9');
    // 炮口（朝面向方向）
    const dir = this.facing >= 0 ? 1 : -1;
    const mx = dir > 0 ? cx + 8 : cx - 18;
    R(mx, footY - 24, 10, 6, flash ? '#ffffff' : '#2a2040');
    R(mx + (dir > 0 ? 7 : 0), footY - 23, 3, 4, charging ? '#fff0b8' : '#7a5cc0');
    // 符文环
    const rune = 0.45 + 0.3 * Math.sin(time * 4 + this.phase);
    R(cx - 12, footY - 22, 24, 1.5, `rgba(201,160,255,${rune.toFixed(3)})`);
    // 蓄力光球
    if (charging) {
      const gx = cx + dir * (22 + k * 5);
      const gy = footY - 21;
      const grad = ctx.createRadialGradient(gx, gy, 1, gx, gy, 13);
      grad.addColorStop(0, 'rgba(255,240,184,0.95)');
      grad.addColorStop(0.5, 'rgba(201,160,255,0.7)');
      grad.addColorStop(1, 'rgba(150,100,230,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(gx, gy, 13, 0, Math.PI * 2);
      ctx.fill();
      R(gx - 3, gy - 3, 6, 6, '#fff3c4');
    }
    // 顶部警示灯
    R(cx - 2, footY - 44, 4, 6, charging ? '#ffd166' : '#b58cff');
    this._drawMiniHealth(ctx, cx, this.y - 10);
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

// 主角小恐龙「豆豆」：物理运动 + 操作手感 + 原创像素精灵绘制。
// 精灵完全由 Canvas 2D 像素块拼成，未使用任何外部或商业游戏素材。

import { PLAYER, WORLD } from '../config.js';

function approach(value, target, delta) {
  if (value < target) return Math.min(value + delta, target);
  if (value > target) return Math.max(value - delta, target);
  return target;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

const NORMAL_PALETTE = {
  body: '#5fcf5a',
  bodyDark: '#3da34c',
  bodyLight: '#95ea82',
  belly: '#dcf394',
  bellyShadow: '#b9df77',
  spike: '#ffb84d',
  spikeDark: '#e88f2f',
  eye: '#ffffff',
  pupil: '#1b3529',
  mouth: '#294a36',
  cheek: '#ff9a9a',
  foot: '#f2e79a',
  tongue: '#ff8e8e',
};

// 进化配色：Lv.2「翼影龙」羽青 + 风青翼膜；Lv.3「霜焰龙」霜青鳞甲 + 金色背刺，
// 翼膜化作冰蓝（金翼骨）、尾焰化作「冰蓝外焰 + 金色焰心」的霜焰——冰与火在同一只龙身上融合
const EVO_PALETTES = {
  1: null,
  2: {
    ...NORMAL_PALETTE,
    body: '#4fd39a',
    bodyDark: '#2fae7c',
    bodyLight: '#9af2c9',
    belly: '#e2f7c0',
    bellyShadow: '#bfe3a0',
    spike: '#7fe3ff',
    spikeDark: '#4fb8dd',
    wing: '#7fe3ff',
    wingLight: '#9af2c9',
    wingBone: '#4fb8dd',
  },
  3: {
    ...NORMAL_PALETTE,
    body: '#3fb7c9',
    bodyDark: '#2a8fa6',
    bodyLight: '#9be6f5',
    belly: '#dff6f2',
    bellyShadow: '#b5dfe0',
    spike: '#ffd166',
    spikeDark: '#e0a53f',
    wing: '#7fe3ff',
    wingLight: '#dcf9ff',
    wingBone: '#ffd166',
    flameOuter: '#7fe3ff',
    flameHi: '#dcf9ff',
    flameCore: '#ffd166',
    flameHot: '#fff6d2',
    flameEmber: '#ff9f43',
    frostTip: '#e2fbff',
  },
};

const GHOST_PALETTE = {
  body: '#8fe7ff',
  bodyDark: '#62c9e8',
  bodyLight: '#d9fbff',
  belly: '#c9f6ff',
  bellyShadow: '#a7e6f5',
  spike: '#ffe6b8',
  spikeDark: '#f4c68f',
  eye: '#e6fcff',
  pupil: '#3a9ab5',
  mouth: '#3a9ab5',
  cheek: '#8fe7ff',
  foot: '#e6fcff',
  tongue: '#a9edff',
};

export class Dinosaur {
  constructor(spawn = { x: 120, y: 400 }) {
    this.width = PLAYER.width;
    this.height = PLAYER.height;
    this.reset(spawn);
  }

  reset(spawn = { x: 120, y: 400 }) {
    this.x = spawn.x;
    this.y = spawn.y;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.onGround = false;
    this.jumpsUsed = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.canJumpCut = false;

    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashDir = 1;
    this.ghostTimer = 0;

    this.attackTimer = 0;
    this.attackCooldown = 0;
    this.breathTimer = 0;
    this.fireCooldown = 0;

    this.invulnTimer = 0;
    this.hurtTimer = 0;
    this.landTimer = 0;
    this.stepTimer = 0;
    this.onIce = false;
    this.squash = 0;
    this.stretch = 0;

    // 2.1：滑翔 / 能量护盾
    this.evo = 1;
    this.gliding = false;
    this.glideFxTimer = 0;
    this.shieldTimer = 0;
    this.shieldCooldown = 0;
    this.shieldFlash = 0;

    this.runPhase = 0;
    this.blinkTimer = 1.6 + Math.random() * 2.2;
    this.blinkDuration = 0;
    this.victoryPose = false;
    this.jumpCount = 0;
    // 9.0：剧情阶段原地待机（转头张望 / 眨眼 / 小跳）
    this.storyIdle = false;
  }

  get centerX() {
    return this.x + this.width / 2;
  }

  get bottom() {
    return this.y + this.height;
  }

  isInvulnerable() {
    return this.invulnTimer > 0 || this.dashTimer > 0 || this.victoryPose;
  }

  get isBlinking() {
    return this.blinkDuration > 0;
  }

  get attackProgress() {
    return 1 - clamp(this.attackTimer / PLAYER.attackTime, 0, 1);
  }

  /**
   * 每帧更新。input 为 null 时表示“失去控制”（胜利/失败动画阶段），仍保留重力与碰撞。
   */
  update(dt, input, game) {
    const control = Boolean(input) && !this.victoryPose && game.state === 'playing';
    // 6.2：对话阶段（统一状态机 dialogue）——敌人停手时玩家也不能出手
    const storyLock = Boolean(game.isDialoguePhase && game.isDialoguePhase());
    const mods = game.mods || {};
    this.evo = Math.max(1, Math.min(3, Math.round(Number(mods.evo) || 1)));
    this.storyIdle = false;

    // ---------- 计时器
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.shieldTimer = Math.max(0, this.shieldTimer - dt);
    this.shieldCooldown = Math.max(0, this.shieldCooldown - dt);
    this.shieldFlash = Math.max(0, this.shieldFlash - dt);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.attackTimer = Math.max(0, this.attackTimer - dt);
    this.breathTimer = Math.max(0, this.breathTimer - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.landTimer = Math.max(0, this.landTimer - dt);
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

    // 眨眼
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkDuration = 0.12;
      this.blinkTimer = 2.1 + Math.random() * 2.8;
    }
    this.blinkDuration = Math.max(0, this.blinkDuration - dt);

    // ---------- 输入（仅可操控时）
    if (control) {
      // 6.2：对话阶段吞掉攻击类按键边沿并清掉挥到一半的横扫 / 冲刺 / 吐息，避免对话里无风险消耗敌人或结束后误触；
      // 9.0：剧情阶段豆豆必须立在原地——同时吞掉移动 / 跳跃输入并利落停步，但会做出转头张望、眨眼、小跳的可爱待机动作。
      if (storyLock) {
        input.consumePressed('attack');
        input.consumePressed('fire');
        input.consumePressed('dash');
        input.consumePressed('shield');
        input.consumePressed('jump');
        this.attackTimer = 0;
        this.breathTimer = 0;
        this.jumpBufferTimer = 0;
        if (this.dashTimer > 0) {
          this.dashTimer = 0;
          this.vx = 0;
        }
      }
      const left = input.isDown('left');
      const right = input.isDown('right');
      const move = storyLock ? 0 : (right ? 1 : 0) - (left ? 1 : 0);
      const canAct = this.hurtTimer <= 0;
      const canStrike = canAct && !storyLock;

      // 水平移动
      if (this.dashTimer <= 0) {
        const level = game.level;
        const onIce = Boolean(this.onGround && level && level.isIceAt && level.isIceAt(this));
        if (canAct && move !== 0) {
          this.facing = move;
          const target = move * PLAYER.runSpeed;
          const accel = this.onGround ? (onIce ? PLAYER.iceAccel : PLAYER.groundAccel) : PLAYER.airAccel;
          const reversing = this.vx !== 0 && Math.sign(this.vx) !== move;
          this.vx = approach(this.vx, target, accel * (reversing ? (onIce ? 1.25 : 1.7) : 1) * dt);
        } else {
          const decel = this.onGround
            ? storyLock
              ? 2600
              : canAct
                ? onIce
                  ? PLAYER.iceFriction
                  : PLAYER.groundFriction
                : 1100
            : PLAYER.airDrag;
          this.vx = approach(this.vx, 0, decel * dt);
        }
      }

      // 跳跃输入缓冲 & 可变跳跃高度
      if (!storyLock && input.consumePressed('jump') && canAct) {
        this.jumpBufferTimer = PLAYER.jumpBuffer;
      }
      if (this.canJumpCut && !input.isDown('jump') && this.vy < 0) {
        this.vy *= PLAYER.jumpCutMultiplier;
        this.canJumpCut = false;
      }

      // 土狼时间
      if (this.onGround) this.coyoteTimer = PLAYER.coyoteTime;
      else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

      if (this.jumpBufferTimer > 0 && this.dashTimer <= 0 && canAct) {
        if (this.coyoteTimer > 0) {
          this._doJump(PLAYER.jumpVelocity, game, false);
          this.jumpsUsed = 1;
          this.coyoteTimer = 0;
          this.jumpBufferTimer = 0;
        } else if (this.jumpsUsed < (game.maxJumps || 2)) {
          // 二段跳；终章中若云云同行（maxJumps = 3），额外获得一次空中「风之托举」
          const extra = this.jumpsUsed >= 2;
          this._doJump(extra ? -640 : PLAYER.doubleJumpVelocity, game, true);
          this.jumpsUsed += 1;
          this.jumpBufferTimer = 0;
        }
      }

      // 能量护盾（进化 Lv.3 解锁）：吸收一次伤害
      if (input.consumePressed('shield') && canStrike && this.shieldCooldown <= 0 && mods.shield) {
        this.shieldTimer = mods.shieldDuration || 3;
        this.shieldCooldown = mods.shieldCooldown || 12;
        this.shieldFlash = 0.25;
        game.onShieldStart?.(this);
      }

      // 冲刺
      if (input.consumePressed('dash') && canStrike && this.dashTimer <= 0 && this.dashCooldown <= 0) {
        this.dashTimer = PLAYER.dashTime;
        this.dashCooldown = mods.dashCooldown ?? PLAYER.dashCooldown;
        this.dashDir = this.facing;
        this.vy = 0;
        this.vx = this.dashDir * PLAYER.dashSpeed;
        this.ghostTimer = 0;
        this.attackTimer = 0;
        this.canJumpCut = false;
        this.jumpBufferTimer = 0;
        game.onDashStart(this);
      }

      // 普通攻击（尾巴横扫）
      if (input.consumePressed('attack') && canStrike && this.attackCooldown <= 0 && this.attackTimer <= 0) {
        this.attackTimer = PLAYER.attackTime;
        this.attackCooldown = PLAYER.attackCooldown;
        game.onMeleeStart(this);
      }

      // 火焰吐息
      if (input.consumePressed('fire') && canStrike && this.fireCooldown <= 0 && this.dashTimer <= 0) {
        this.fireCooldown = PLAYER.fireCooldown;
        this.breathTimer = 0.24;
        game.onFireBreath(this);
      }
    } else {
      // 失去控制时清除跳跃输入缓冲
      this.jumpBufferTimer = 0;
      if (this.dashTimer <= 0) {
        this.vx = approach(this.vx, 0, (this.onGround ? 1000 : 160) * dt);
      }
    }

    // ---------- 冲刺状态
    const dashing = this.dashTimer > 0 && !this.victoryPose;
    if (dashing) {
      this.vx = this.dashDir * PLAYER.dashSpeed;
      this.vy = 0;
      this.ghostTimer -= dt;
      if (this.ghostTimer <= 0) {
        this.ghostTimer = 0.028;
        game.onDashGhost(this);
      }
    } else if (!this.victoryPose) {
      this.vy = Math.min(this.vy + PLAYER.gravity * dt, PLAYER.maxFallSpeed);
      // 滑翔（进化 Lv.2 解锁）：下落时长按跳跃键大幅减缓下落速度
      this.gliding = false;
      if (
        mods.glide &&
        control &&
        !storyLock &&
        !this.onGround &&
        this.vy > 0 &&
        this.hurtTimer <= 0 &&
        input.isDown('jump')
      ) {
        this.vy = Math.min(this.vy, 105);
        this.vx = approach(this.vx, this.facing * PLAYER.runSpeed * 0.92, 420 * dt);
        this.gliding = true;
        this.glideFxTimer -= dt;
        if (this.glideFxTimer <= 0) {
          this.glideFxTimer = 0.075;
          game.onGlide?.(this);
        }
      } else {
        this.glideFxTimer = 0;
      }
    } else {
      this.gliding = false;
      this.vx = approach(this.vx, 0, 1500 * dt);
      this.vy = Math.min(this.vy + PLAYER.gravity * dt, PLAYER.maxFallSpeed);
    }

    // ---------- 移动与碰撞
    this._moveHorizontal(dt, game.level);
    this._moveVertical(dt, game.level, game);

    if (dashing) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      if (this.dashTimer === 0) {
        this.vx = this.dashDir * PLAYER.runSpeed * 0.9;
      }
    }

    // 掉出地图底部
    if (this.y > 620) {
      game.respawnFromPit();
      return;
    }

    // 9.0：剧情阶段稳稳站在原地的待机标记（供绘制转头张望 / 眨眼 / 小跳）
    this.storyIdle = Boolean(storyLock && control && this.onGround && Math.abs(this.vx) <= 20);

    // 跑步动画相位
    if (this.onGround && Math.abs(this.vx) > 28 && !this.victoryPose) {
      this.runPhase += dt * (8 + Math.abs(this.vx) * 0.024);
    }

    // 冰面状态 + 步伐反馈（尘土 / 冰屑）
    const levelNow = game.level;
    this.onIce = Boolean(this.onGround && levelNow && levelNow.isIceAt && levelNow.isIceAt(this));
    if (this.onGround && Math.abs(this.vx) > 70 && !this.victoryPose && game.state === 'playing') {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = this.onIce ? 0.11 : 0.17;
        if (game.onPlayerStep) game.onPlayerStep(this, this.onIce);
      }
    } else {
      this.stepTimer = 0;
    }
  }

  _doJump(velocity, game, isDouble) {
    this.vy = velocity;
    this.onGround = false;
    this.coyoteTimer = 0;
    this.canJumpCut = true;
    this.jumpCount += 1;
    game.onPlayerJump(this, isDouble);
  }

  _moveHorizontal(dt, level) {
    this.x += this.vx * dt;

    for (const solid of level.solids) {
      // 只有垂直方向确实重叠时才进行水平阻挡（站在地面顶部时不会互相阻挡）
      const verticalOverlap = this.y + this.height - 1 > solid.y && this.y + 1 < solid.y + solid.h;
      if (!verticalOverlap) continue;
      const overlap = this.x + this.width > solid.x && this.x < solid.x + solid.w;
      if (!overlap) continue;
      if (this.vx > 0) {
        this.x = solid.x - this.width;
      } else if (this.vx < 0) {
        this.x = solid.x + solid.w;
      } else {
        // 被移动/击退推入时，选择较浅的一侧推出
        const fromLeft = Math.abs(this.x + this.width - solid.x);
        const fromRight = Math.abs(solid.x + solid.w - this.x);
        this.x = fromLeft < fromRight ? solid.x - this.width : solid.x + solid.w;
      }
      if (this.dashTimer > 0) this.dashTimer = 0;
      this.vx = 0;
    }

    // 3.0：以关卡宽度为准（天空关卡 6400 宽），缺省回退到森林宽度
    const worldW = level && level.width ? level.width : WORLD.width;
    this.x = clamp(this.x, 0, worldW - this.width);
  }

  _moveVertical(dt, level, game) {
    const prevBottom = this.y + this.height;
    const prevTop = this.y;
    this.y += this.vy * dt;
    const newBottom = this.y + this.height;
    const newTop = this.y;

    let landed = false;
    let landingImpact = 0;

    if (this.vy >= 0) {
      let bestTop = null;
      const consider = (top) => {
        if (bestTop === null || top < bestTop) bestTop = top;
      };

      // 实体地面和石块
      for (const solid of level.solids) {
        const overlapX = this.x + this.width > solid.x + 0.5 && this.x < solid.x + solid.w - 0.5;
        if (!overlapX) continue;
        if (prevBottom <= solid.y + 0.75 && newBottom >= solid.y) consider(solid.y);
      }
      // 单向平台（只从上方落到平台顶面）
      for (const plat of level.platforms) {
        const overlapX = this.x + this.width > plat.x + 1 && this.x < plat.x + plat.w - 1;
        if (!overlapX) continue;
        if (prevBottom <= plat.y + 0.75 && newBottom >= plat.y) consider(plat.y);
      }

      if (bestTop !== null) {
        landingImpact = this.vy;
        this.y = bestTop - this.height;
        this.vy = 0;
        landed = true;
      }
    } else {
      // 上升时只与实体石块底部碰撞
      for (const solid of level.solids) {
        if (solid.kind === 'ground') continue;
        const overlapX = this.x + this.width > solid.x + 1 && this.x < solid.x + solid.w - 1;
        if (!overlapX) continue;
        const solidBottom = solid.y + solid.h;
        if (prevTop >= solidBottom - 0.75 && newTop <= solidBottom) {
          this.y = solidBottom;
          this.vy = 0;
        }
      }
      // 不要飞出画面顶部太高
      if (this.y < -180) {
        this.y = -180;
        if (this.vy < 0) this.vy = 0;
      }
    }

    if (landed) {
      const wasAirborne = !this.onGround;
      this.onGround = true;
      this.jumpsUsed = 0;
      this.coyoteTimer = PLAYER.coyoteTime;
      this.canJumpCut = false;
      if (wasAirborne) {
        this.landTimer = 0.12;
        if (landingImpact > 320) game.onPlayerLand(this, landingImpact);
      }
    } else {
      this.onGround = false;
    }
  }

  /** 被敌人/危险击中时调用：击退 + 进入无敌时间。 */
  knockback(sourceX) {
    const dir = this.centerX < sourceX ? -1 : 1;
    this.vx = dir * PLAYER.knockbackVx;
    this.vy = PLAYER.knockbackVy;
    this.onGround = false;
    this.dashTimer = 0;
    this.attackTimer = 0;
    this.canJumpCut = false;
    this.jumpBufferTimer = 0;
    this.invulnTimer = PLAYER.invulnTime;
    this.hurtTimer = PLAYER.hurtTime;
    this.jumpsUsed = Math.max(this.jumpsUsed, 1);
  }

  /** 掉入深坑后的传送（位置由 Game 设置）。 */
  teleportSafe(spawn, invuln = PLAYER.respawnInvuln) {
    this.x = spawn.x;
    this.y = spawn.y;
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;
    this.dashTimer = 0;
    this.attackTimer = 0;
    this.hurtTimer = 0.18;
    this.invulnTimer = invuln;
    this.canJumpCut = false;
    this.jumpBufferTimer = 0;
    this.jumpsUsed = 0;
  }

  getVisualState() {
    if (this.victoryPose) return 'victory';
    if (this.hurtTimer > 0) return 'hurt';
    if (this.dashTimer > 0) return 'dash';
    if (this.attackTimer > 0) return 'attack';
    if (!this.onGround) return this.vy < 0 ? 'jump' : 'fall';
    if (Math.abs(this.vx) > 28) return 'run';
    return 'idle';
  }

  draw(ctx, time, options = {}) {
    const footX = this.x + this.width / 2;
    const footY = this.y + this.height;
    // 落地挤压（landTimer 递减）与上升拉伸，让跳跃更有弹性
    const landSquash = this.onGround ? clamp(this.landTimer / 0.12, 0, 1) : 0;
    const jumpStretch = !this.onGround && this.vy < 0 ? clamp(-this.vy / 730, 0, 1) : 0;
    this.squash = landSquash;
    this.stretch = jumpStretch;
    drawDino(ctx, footX, footY, {
      p: 2,
      facing: this.facing,
      state: this.getVisualState(),
      time,
      runPhase: this.runPhase,
      attackProgress: this.attackProgress,
      blinking: this.isBlinking,
      breath: this.breathTimer > 0,
      landSquash,
      jumpStretch,
      evo: this.evo,
      palette: EVO_PALETTES[this.evo] || null,
      glide: this.gliding,
      shieldTime: this.shieldTimer,
      storyIdle: Boolean(this.storyIdle),
      ...options,
    });
  }
}

/**
 * 绘制像素小恐龙。坐标系：脚底中心为原点，x 朝角色前方，y 向上为负。
 * p 为每个“精灵像素”对应的画布像素数（游戏内 p=2，首页 p=5）。
 */
export function drawDino(ctx, footX, footY, options = {}) {
  const {
    p = 2,
    facing = 1,
    state = 'idle',
    time = 0,
    runPhase = 0,
    attackProgress = 0,
    blinking = false,
    breath = false,
    homeIdle = false,
    ghost = false,
    landSquash = 0,
    jumpStretch = 0,
    evo = 1,
    palette = null,
    glide = false,
    shieldTime = 0,
    storyIdle = false,
  } = options;

  const C = ghost ? GHOST_PALETTE : palette || EVO_PALETTES[evo] || NORMAL_PALETTE;
  const R = (x, y, w, h, color) => {
    ctx.fillStyle = color || C.body;
    ctx.fillRect(x, y, w, h);
  };

  // ---------- 首页待机的小动作：偶尔打哈欠 / 小跳
  let yawn = false;
  let happy = state === 'victory';
  let hop = 0;
  if (homeIdle) {
    const cycle = 7.4;
    const round = Math.floor(time / cycle);
    const local = time % cycle;
    if (round % 2 === 0) {
      if (local > 5.5 && local < 6.45) {
        yawn = true;
        happy = true;
      }
    } else if (local > 5.15 && local < 5.85) {
      const ph = (local - 5.15) / 0.7;
      hop = Math.sin(ph * Math.PI) * 6.5;
      happy = true;
    }
  }

  // ---------- 9.0：剧情待机的小动作——东张西望（转头 + 眼珠转过去）、眨眼、眯眼笑、原地小跳、尾巴欢快地摇
  let storyHappy = false;
  let storyLook = 0; // 0 = 望向正前方，1 = 转过头去看身后
  let storyTilt = 0;
  let storyBlink = false;
  if (storyIdle && state === 'idle') {
    const cycle = 6.2;
    const local = time % cycle;
    if (local > 0.15 && local < 1.45) {
      const k = local < 0.45 ? (local - 0.15) / 0.3 : local < 1.15 ? 1 : 1 - (local - 1.15) / 0.3;
      storyLook = Math.max(0, Math.min(1, k));
      storyTilt = -0.065 * storyLook;
    }
    if ((local > 1.75 && local < 1.87) || (local > 2.05 && local < 2.17)) storyBlink = true;
    if (local > 2.6 && local < 3.7) storyHappy = true;
    if (local > 4.5 && local < 5.1) {
      const ph = (local - 4.5) / 0.6;
      hop = Math.max(hop, Math.sin(ph * Math.PI) * 4.4);
      storyHappy = true;
    }
  }
  if (storyHappy) happy = true;
  if (state === 'victory') {
    hop = Math.abs(Math.sin(time * 7.5)) * 4.8;
  }

  const blink =
    !ghost &&
    (blinking || yawn || storyBlink || (state === 'idle' && (time % 4.7) > 4.52) || (homeIdle && (time % 4.1) > 3.92));

  // 呼吸 / 跑步起伏
  let upperY = 0;
  if (state === 'idle') upperY = Math.sin(time * 2.4) * 0.55;
  else if (state === 'run') upperY = -Math.abs(Math.sin(runPhase)) * 1.1;
  if (state === 'hurt') upperY = -0.5;
  if (yawn) upperY = -0.6;

  let leanX = 0;
  if (state === 'attack') leanX = 1.2;
  else if (state === 'hurt') leanX = -1.1;
  else if (state === 'run') leanX = 0.5;
  else if (state === 'dash') leanX = 0.8;

  const bodyOpenMouth =
    yawn || happy || state === 'hurt' || state === 'attack' || (breath && state !== 'dash') || state === 'fall';

  // ---------- 变换
  ctx.save();
  ctx.translate(Math.round(footX), Math.round(footY) - hop * p);
  ctx.scale(facing * p, p);
  if (storyTilt) ctx.rotate(storyTilt);
  if (state === 'dash') ctx.scale(1.08, 0.94);
  else if (!ghost && landSquash > 0.02 && state !== 'attack') {
    // 落地挤压：横向略宽、纵向略扁，脚底锚点不动
    ctx.scale(1 + 0.16 * landSquash, 1 - 0.18 * landSquash);
  } else if (!ghost && jumpStretch > 0.05 && state === 'jump') {
    // 起跳拉伸：纵向略长、横向略窄
    ctx.scale(1 - 0.07 * jumpStretch, 1 + 0.1 * jumpStretch);
  }

  const runSwing = state === 'run' ? Math.sin(runPhase) : 0;

  // ---------- 腿（不跟随身体呼吸）
  const drawLeg = (lx, ly, lw, lh, color, fx, fy, fw, fh) => {
    R(lx, ly, lw, lh, color);
    R(fx, fy, fw, fh, C.foot);
    R(fx + fw - 2, fy, 2, fh, C.bodyDark);
  };

  if (state === 'run') {
    const phase = Math.sin(runPhase);
    const backLift = Math.max(0, -phase) * 2.2;
    const frontLift = Math.max(0, phase) * 2.2;
    drawLeg(-7 - 2.2 * phase, -6 - backLift, 5, 6, C.bodyDark, -9 - 2.2 * phase, -backLift, 6, 2);
    drawLeg(2 + 2.2 * phase, -6 - frontLift, 5, 6, C.bodyDark, 4 + 2.2 * phase, -frontLift, 6, 2);
  } else if (state === 'jump') {
    drawLeg(-7, -7, 5, 4, C.bodyDark, -9, -4, 4, 2);
    drawLeg(2, -7, 5, 4, C.bodyDark, 6, -5, 4, 2);
  } else if (state === 'fall') {
    drawLeg(-8, -6, 4, 7, C.bodyDark, -10, -1, 5, 2);
    drawLeg(3, -6, 4, 7, C.bodyDark, 6, -1, 5, 2);
  } else if (state === 'dash') {
    drawLeg(-10, -6, 6, 4, C.bodyDark, -13, -3, 4, 2);
    drawLeg(4, -6, 5, 4, C.bodyDark, 6, -5, 4, 2);
  } else if (state === 'attack') {
    drawLeg(-9, -6, 5, 6, C.bodyDark, -11, -1, 6, 2);
    drawLeg(4, -6, 5, 6, C.bodyDark, 6, -1, 6, 2);
  } else if (state === 'hurt') {
    drawLeg(-8, -6, 5, 6, C.bodyDark, -10, -1, 6, 2);
    drawLeg(1, -7, 5, 5, C.bodyDark, 3, -2, 5, 2);
  } else {
    drawLeg(-7, -6, 5, 6, C.bodyDark, -9, -1, 6, 2);
    drawLeg(2, -6, 5, 6, C.bodyDark, 3, -1, 6, 2);
  }

  // ---------- 上半身（尾巴、背刺、身体、头、手臂）
  ctx.save();
  ctx.translate(leanX, upperY);

  // 能量护盾（Lv.3）：半透明六边形光罩，随时间轻微呼吸
  if (!ghost && shieldTime > 0) {
    const pulse = 0.55 + 0.25 * Math.sin(time * 9);
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = '#9beaff';
    ctx.lineWidth = 1.6;
    ctx.fillStyle = 'rgba(110, 215, 255, 0.14)';
    ctx.beginPath();
    ctx.ellipse(0, -17, 30, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = pulse * 0.75;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(0, -17, 22, -2.4 + time * 0.8, -1.1 + time * 0.8);
    ctx.stroke();
    ctx.restore();
  }

  // 进化 Lv.2 翼膜：收拢在背后，滑翔时展开（Lv.3：冰蓝翼膜 + 金色翼骨）
  if (!ghost && evo >= 2) {
    const spread = glide ? 1 : 0.42;
    const flap = glide ? Math.sin(time * 16) * 0.8 : 0;
    const wingFill = C.wing || C.spike;
    const wingHi = C.wingLight || C.bodyLight;
    const wingBone = C.wingBone || C.spikeDark;
    ctx.save();
    ctx.fillStyle = wingFill;
    ctx.globalAlpha = 0.92;
    // 上翼
    ctx.beginPath();
    ctx.moveTo(-4, -22);
    ctx.lineTo(-11 - 11 * spread, -30 - 5 * spread + flap);
    ctx.lineTo(-19 - 8 * spread, -24 - 2 * spread - flap * 0.5);
    ctx.lineTo(-11 - 3 * spread, -20);
    ctx.closePath();
    ctx.fill();
    // 翼膜高光
    ctx.fillStyle = wingHi;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.moveTo(-6, -22.5);
    ctx.lineTo(-11 - 8 * spread, -28 - 4 * spread + flap);
    ctx.lineTo(-15 - 5 * spread, -23.5 - 1.5 * spread);
    ctx.closePath();
    ctx.fill();
    // 翼骨（Lv.3 为金色）
    ctx.globalAlpha = 1;
    ctx.fillStyle = wingBone;
    ctx.fillRect(-12 - 8 * spread, -28 - 4 * spread + flap, 7 + 5 * spread, evo >= 3 ? 2 : 1.6);
    if (evo >= 3) {
      // 翼膜后缘的冰晶亮边 + 翼尖金色小爪
      ctx.fillStyle = wingHi;
      ctx.fillRect(-17 - 7 * spread, -25 - 2 * spread - flap * 0.5, 4 + 2 * spread, 1);
      ctx.fillStyle = C.spike;
      ctx.fillRect(-12 - 11 * spread, -32 - 5 * spread + flap, 2, 2);
    }
    ctx.restore();
  }

  // 进化 Lv.3 霜焰尾：尾尖燃起「冰蓝外焰 + 金色焰心」的双色火焰（攻击横扫时不留尾焰）
  if (!ghost && evo >= 3 && state !== 'attack') {
    let tipY;
    if (state === 'run') tipY = Math.sin(time * 10 + runPhase) * 1.8;
    else if (state === 'victory') tipY = Math.sin(time * 12) * 2.6;
    else if (state === 'dash') tipY = 2.6;
    else if (state === 'jump') tipY = 2.4;
    else if (state === 'fall') tipY = -0.8;
    else if (state === 'hurt') tipY = -2;
    else tipY = Math.sin(time * 3.1) * 1.7;
    const ty = -19 - tipY; // 尾尖上沿
    const fk = Math.round(Math.sin(time * 10 + 0.5) * 1.15); // 火舌左右摆动
    const fh = Math.round(Math.sin(time * 13.3) * 1.2); // 火舌高低跳动
    const cx = -25; // 火焰左缘（尾尖中心 x = -20）
    // 冰蓝外焰
    R(cx + 1, ty - 11 + fh, 2, 4, C.flameOuter);
    R(cx + 6 + fk, ty - 10 - fh, 2, 4, C.flameOuter);
    R(cx + 2, ty - 8, 6, 4, C.flameOuter);
    R(cx + 1, ty - 6, 8, 4, C.flameOuter);
    R(cx, ty - 4, 9, 3, C.flameOuter);
    R(cx + 2, ty - 2, 6, 2, C.flameOuter);
    // 亮冰高光（迎光一侧）
    R(cx + 2, ty - 10 + fh, 1, 3, C.flameHi);
    R(cx + 2, ty - 7, 2, 2, C.flameHi);
    R(cx, ty - 4, 1, 3, C.flameHi);
    // 金色焰心（内焰）
    R(cx + 4 + Math.round(fk * 0.5), ty - 8, 2, 3, C.flameCore);
    R(cx + 3, ty - 6, 4, 3, C.flameCore);
    R(cx + 2, ty - 3, 4, 2, C.flameCore);
    // 焰心高亮 + 底部余烬
    R(cx + 4, ty - 5, 1, 2, C.flameHot);
    R(cx + 3, ty - 1, 2, 1, C.flameEmber);
  }

  // 尾巴（攻击状态时改为从身前横扫）
  if (state !== 'attack') {
    let tip;
    if (state === 'run') tip = Math.sin(time * 10 + runPhase) * 1.8;
    else if (state === 'victory') tip = Math.sin(time * 12) * 2.6;
    else if (state === 'dash') tip = 2.6;
    else if (state === 'jump') tip = 2.4;
    else if (state === 'fall') tip = -0.8;
    else if (state === 'hurt') tip = -2;
    else tip = storyHappy ? Math.sin(time * 9.5) * 2.4 : Math.sin(time * 3.1) * 1.7;

    R(-13, -11 - tip * 0.15, 7, 6, C.body);
    R(-18, -14 - tip * 0.45, 6, 5, C.body);
    R(-22, -18 - tip, 5, 4, C.body);
    R(-23, -19 - tip, 2, 2, C.bodyLight);
    R(-13, -7 - tip * 0.15, 6, 2, C.bodyDark);
    R(-19, -10 - tip * 0.45, 4, 1.4, C.bodyDark);
  }

  // 背部与头顶的橙色小尖刺（画在身体后面，露出尖端）
  R(-12, -25, 4, 3, C.spike);
  R(-14, -27, 2, 2, C.spike);
  R(-10, -24, 2, 2, C.spikeDark);
  R(-8, -29, 4, 3, C.spike);
  R(-9, -32, 2, 3, C.spike);
  R(-6, -28, 2, 2, C.spikeDark);
  R(-2, -33, 5, 2, C.spike);
  R(-1, -35, 3, 2, C.spike);
  // 进化 Lv.3：金刺尖端凝霜（冰与火沿脊背相融）
  if (!ghost && evo >= 3) {
    R(-14, -27, 1, 1, C.frostTip);
    R(-9, -32, 1, 2, C.frostTip);
    R(-7, -30, 1, 1, C.frostTip);
    R(-1, -35, 1, 2, C.frostTip);
    R(-2, -34, 1, 1, C.frostTip);
    R(1, -34, 1, 1, C.frostTip);
  }

  // 胜利姿势时举起的小后手
  if (state === 'victory' && !ghost) {
    R(-5, -18, 3, 3, C.body);
    R(-7, -21, 2, 3, C.bodyDark);
    R(-8, -22, 2, 2, C.foot);
  }

  // 圆润的身体
  R(-8, -21, 15, 14, C.body);
  R(-10, -19, 19, 10, C.body);
  R(-8, -9, 15, 2, C.body);
  R(-7, -7, 15, 1, C.bodyDark);
  R(-10, -13, 2, 4, C.bodyDark);
  // 高光
  R(-7, -20, 7, 2, C.bodyLight);
  R(-9, -18, 2, 3, C.bodyLight);
  // 浅色肚皮
  R(1, -15, 7, 2, C.belly);
  R(0, -13, 8, 5, C.belly);
  R(1, -8, 7, 1, C.bellyShadow);
  R(8, -13, 1, 5, C.bodyDark);

  // 头部
  const headDy = yawn ? -0.6 : 0;
  ctx.save();
  ctx.translate(0, headDy);
  R(-3, -30, 12, 13, C.body);
  R(-1, -32, 8, 2, C.body);
  R(8, -28, 5, 9, C.body);
  R(11, -25, 3, 5, C.body);
  R(8, -31, 2, 3, C.body);
  R(-3, -18, 12, 1, C.bodyDark);
  // 头部高光
  R(-1, -31, 6, 2, C.bodyLight);
  R(-2, -29, 2, 3, C.bodyLight);
  R(3, -31, 2, 1, '#c7f7aa');
  // 鼻孔
  R(12, -25, 1, 1, C.mouth);
  // 腮红
  if (!ghost) R(1, -22, 3, 2, C.cheek);

  // 眼睛
  if (ghost) {
    R(4, -27, 5, 3, C.eye);
    R(8, -27, 2, 2, C.pupil);
  } else if (state === 'hurt') {
    const px = C.pupil;
    R(5, -27, 1, 1, px); R(6, -26, 1, 1, px); R(7, -25, 1, 1, px); R(8, -24, 1, 1, px); R(9, -23, 1, 1, px);
    R(9, -27, 1, 1, px); R(8, -26, 1, 1, px); R(7, -25, 1, 1, px); R(6, -24, 1, 1, px); R(5, -23, 1, 1, px);
  } else if (happy && !yawn) {
    // 开心弯月眼
    R(5, -24, 1, 1, C.pupil);
    R(6, -25, 2, 1, C.pupil);
    R(8, -25, 2, 1, C.pupil);
    R(10, -24, 1, 1, C.pupil);
  } else if (yawn) {
    R(5, -24, 2, 1, C.pupil);
    R(7, -25, 2, 1, C.pupil);
    R(9, -24, 1, 1, C.pupil);
  } else if (blink) {
    R(4, -26, 6, 1, C.bodyLight);
    R(4, -25, 6, 1, C.pupil);
  } else if (state === 'dash') {
    R(4, -28, 6, 1, C.pupil);
    R(4, -27, 5, 3, C.eye);
    R(8, -27, 2, 3, C.pupil);
    R(4, -26, 2, 1, C.eye);
  } else if (state === 'jump') {
    R(4, -29, 5, 7, C.eye);
    R(7, -28, 2, 5, C.pupil);
    R(7, -28, 1, 1, C.eye);
  } else if (state === 'fall') {
    R(4, -28, 5, 6, C.eye);
    R(6, -24, 2, 4, C.pupil);
    R(6, -24, 1, 1, C.eye);
    R(8, -27, 1, 1, C.eye);
  } else {
    // 常规大眼睛（9.0：剧情待机转头张望时，眼珠也跟着转到眼角）
    const lookX = storyLook > 0.5 ? -2 : 0;
    R(4, -28, 5, 6, C.eye);
    R(7 + lookX, -27, 2, 4, C.pupil);
    R(7 + lookX, -27, 1, 1, C.eye);
    R(5, -23, 2, 1, '#d5e9dd');
  }

  // 嘴巴
  if (bodyOpenMouth) {
    if (ghost) {
      R(7, -19, 6, 1, C.mouth);
    } else {
      R(7, -21, 7, 4, C.mouth);
      R(9, -19, 4, 2, C.tongue);
      R(8, -17, 5, 1, C.mouth);
      R(8, -16, 4, 1, C.bodyDark);
      if (yawn) {
        R(12, -20, 1, 1, '#fff7e0');
      }
    }
  } else {
    R(7, -19, 6, 1, C.mouth);
    R(6, -20, 1, 1, C.mouth);
    R(12, -20, 1, 1, C.mouth);
  }
  ctx.restore();

  // 小短手
  const armY = state === 'victory' ? -3 : state === 'jump' || state === 'fall' ? -2.5 : 0;
  if (state === 'dash') {
    R(2, -13, 4, 2, C.body);
    R(0, -13, 2, 3, C.bodyDark);
  } else if (state === 'victory') {
    R(5, -17, 3, 4, C.body);
    R(6, -21, 2, 4, C.bodyDark);
    R(6, -22, 2, 2, C.foot);
  } else if (state === 'attack') {
    R(6, -15, 4, 2, C.body);
    R(9, -14, 2, 3, C.bodyDark);
  } else if (state === 'hurt') {
    R(4, -17, 4, 2, C.body);
    R(7, -19, 2, 2, C.bodyDark);
  } else if (state === 'fall') {
    R(5, -17, 4, 2, C.body);
    R(8, -19, 2, 2, C.bodyDark);
  } else {
    const swing = runSwing * 1.6;
    R(5 + swing, -14 + armY, 4, 2, C.body);
    R(8 + swing, -13 + armY, 2, 3, C.bodyDark);
  }

  // 攻击时从身前扫过的尾巴 + 弧形轨迹
  if (state === 'attack' && !ghost) {
    const ap = clamp(attackProgress, 0, 1);
    const arcAlpha = Math.max(0, 0.65 * (1 - Math.abs(ap - 0.5) * 1.25));
    if (arcAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = arcAlpha;
      ctx.strokeStyle = '#efffd6';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(2, -13, 19 + ap * 4, -1.22, 0.9);
      ctx.stroke();
      ctx.restore();
    }
    R(7, -11, 7, 5, C.body);
    R(12, -13 - ap * 1.8, 6, 5, C.body);
    R(17, -16 - ap * 2.6, 5, 4, C.body);
    R(21, -20 - ap * 3, 5, 3, C.body);
    R(25, -23 - ap * 3, 3, 2, C.bodyLight);
    R(11, -9 - ap * 1.8, 4, 1, C.bodyDark);
    R(17, -13 - ap * 2.6, 3, 1, C.bodyDark);
    // 尾巴尖的小刺
    R(23, -28 - ap * 3, 2, 2, C.spike);
  }

  ctx.restore(); // 上半身
  ctx.restore(); // 整体
}

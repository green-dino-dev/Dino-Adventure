// 全局配置：所有“手感”相关的数值集中在这里，方便日后微调。

export const VIEW = Object.freeze({ width: 960, height: 540 });

export const WORLD = Object.freeze({
  width: 7300,
  height: 540,
  groundY: 468,
});

export const FRUIT_TOTAL = 8;
export const CHECKPOINT_COUNT = 4;
export const BOSS_MAX_HP = 18;
export const SAVE_KEY = 'dino-adventure-save-v1';

export const PLAYER = Object.freeze({
  width: 26,
  height: 42,
  maxHp: 5,

  // 移动
  runSpeed: 255,
  groundAccel: 2500,
  groundFriction: 2800,
  // 冰面低摩擦滑行（仅冰雪洞穴等 ice 关卡生效）
  iceAccel: 1150,
  iceFriction: 460,
  airAccel: 1900,
  airDrag: 260,

  // 跳跃
  gravity: 2050,
  maxFallSpeed: 880,
  jumpVelocity: -730,
  doubleJumpVelocity: -660,
  coyoteTime: 0.09,
  jumpBuffer: 0.12,
  jumpCutMultiplier: 0.5,

  // 冲刺
  dashSpeed: 660,
  dashTime: 0.16,
  dashCooldown: 1.0,

  // 普通攻击（尾巴横扫）
  attackTime: 0.24,
  attackCooldown: 0.38,
  attackDamage: 2,
  meleeWidth: 54,
  meleeHeight: 46,

  // 火焰吐息
  fireCooldown: 0.85,
  fireSpeed: 570,
  fireDamage: 2,
  fireLife: 1.15,

  // 受伤
  invulnTime: 1.25,
  hurtTime: 0.32,
  respawnInvuln: 1.6,
  knockbackVx: 270,
  knockbackVy: -360,
});

export const BOSS = Object.freeze({
  width: 112,
  height: 92,
  maxHp: BOSS_MAX_HP,
  gravity: 1400,
  jumpVelocity: -500,
  patrolMinX: 6060,
  patrolMaxX: 6680,
  startX: 6420,
  triggerX: 6040,
});

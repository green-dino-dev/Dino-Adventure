// 火焰吐息发射的火球：飞行、轻微下坠、拖尾粒子与绘制。
// 进化升级会带来吐息形态升级：
//   Lv.1 普通火球（fire） → Lv.2 碧焰弹（teal，青绿外焰 + 金色焰心，体积更大、拖尾更密）
//   → Lv.3 霜焰弹（frost，冰蓝外焰 + 金色焰心，最长的拖尾与火星）

import { PLAYER, WORLD } from '../config.js';

const TAU = Math.PI * 2;

function hash(n) {
  const v = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
}

const STYLES = {
  fire: {
    scale: 1,
    trailCount: 4,
    sparkCount: 3,
    trailA: '#ffb347', trailB: '#ff7b3a',
    glow: [[0, 'rgba(255,240,170,0.85)'], [0.4, 'rgba(255,150,60,0.42)'], [1, 'rgba(255,90,40,0)']],
    outer: '#ff6a2f', mid: '#ff9f3f', inner: '#ffd75e', core: '#fff8d2',
    spark: ['#fff1a8', '#ffbd55', '#ffbd55', '#ffbd55', '#ffbd55'],
    tip: '#ff8738',
  },
  teal: {
    scale: 1.16,
    trailCount: 5,
    sparkCount: 4,
    trailA: '#7ff0d0', trailB: '#ffc46a',
    glow: [[0, 'rgba(214,255,240,0.9)'], [0.36, 'rgba(120,238,204,0.46)'], [0.7, 'rgba(255,200,100,0.3)'], [1, 'rgba(56,196,164,0)']],
    outer: '#27a88f', mid: '#6fe8c8', inner: '#ffd166', core: '#fffbe6',
    spark: ['#ffffff', '#bff7e4', '#ffd166', '#7ff0d0', '#ffd166'],
    tip: '#8af2d8',
  },
  frost: {
    scale: 1.24,
    trailCount: 6,
    sparkCount: 5,
    trailA: '#7fe3ff', trailB: '#ffc46a',
    glow: [[0, 'rgba(255,236,160,0.9)'], [0.34, 'rgba(255,170,80,0.42)'], [0.66, 'rgba(110,215,255,0.32)'], [1, 'rgba(80,180,255,0)']],
    outer: '#3f9fe0', mid: '#7fe3ff', inner: '#ffd166', core: '#fffbe6',
    spark: ['#ffffff', '#ffd166', '#8feaff', '#dcf9ff', '#ffd166'],
    tip: '#7fe3ff',
  },
};

export class Projectile {
  constructor(x, y, dir, phase = 0, style = 'fire') {
    // 兼容旧调用：true → 'frost'，false → 'fire'
    const resolved = style === true ? 'frost' : style === false || !style ? 'fire' : style;
    this.style = STYLES[resolved] ? resolved : 'fire';
    this.x = x;
    this.y = y;
    this.dir = dir;
    this.vx = dir * PLAYER.fireSpeed;
    this.vy = -18;
    this.scale = STYLES[this.style].scale;
    this.radius = 10 * this.scale;
    this.life = PLAYER.fireLife;
    this.age = 0;
    this.dead = false;
    this.trailTimer = 0;
    this.phase = phase;
    this.frost = this.style === 'frost';
  }

  getHitRect() {
    const rw = this.radius;
    const rh = 9 * this.scale;
    return { x: this.x - rw, y: this.y - rh, w: rw * 2, h: rh * 2 };
  }

  update(dt, game) {
    if (this.dead) return;
    this.age += dt;
    this.life -= dt;
    if (this.life <= 0) {
      this.dead = true;
      return;
    }
    this.vy += 130 * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    this.trailTimer -= dt;
    if (this.trailTimer <= 0) {
      this.trailTimer = this.style === 'fire' ? 0.025 : 0.02;
      game.spawnFireTrail(this.x, this.y, this.dir, this.style);
    }

    if (this.x < -30 || this.x > WORLD.width + 30 || this.y < -30 || this.y > 560) {
      this.dead = true;
    }
  }

  draw(ctx, time) {
    const x = this.x;
    const y = this.y;
    const dir = this.dir;
    const F = STYLES[this.style] || STYLES.fire;
    const s = this.scale;
    const flicker = 1 + Math.sin(time * 26 + this.phase) * 0.1;
    // 进化后的吐息更「炽盛」：外圈微微呼吸
    const pulse = this.style === 'fire' ? 0 : 0.08 + 0.05 * Math.sin(time * 15 + this.phase);

    // 火焰拖尾（向后飘散）；进化越高拖尾越长越密
    const trailN = F.trailCount;
    for (let i = 0; i < trailN; i += 1) {
      const k = (time * 9 + i * (1 / trailN) + this.phase) % 1;
      const tx = x - dir * (13 + k * (30 + trailN * 3));
      const ty = y + Math.sin(time * 14 + i * 2.2) * (3 + k * 5) - k * 4;
      const size = (1 - k) * (7 * s + 1) + 2;
      ctx.globalAlpha = (1 - k) * 0.68;
      ctx.fillStyle = i % 2 === 0 ? F.trailA : F.trailB;
      ctx.beginPath();
      ctx.arc(tx, ty, size * 0.55, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 外围光晕
    const glowR = 28 * s * flicker + pulse * 30;
    const glow = ctx.createRadialGradient(x, y, 2, x, y, glowR);
    for (const [stop, color] of F.glow) glow.addColorStop(stop, color);
    ctx.fillStyle = glow;
    ctx.fillRect(x - glowR - 2, y - glowR - 2, glowR * 2 + 4, glowR * 2 + 4);

    // 火焰团（像素感的多个错位圆）
    ctx.fillStyle = F.outer;
    ctx.beginPath();
    ctx.arc(x, y, 12 * s * flicker, 0, TAU);
    ctx.fill();
    ctx.fillStyle = F.mid;
    ctx.beginPath();
    ctx.arc(x + dir * 1.5 * s, y - 0.5, 9 * s * flicker, 0, TAU);
    ctx.fill();
    ctx.fillStyle = F.inner;
    ctx.beginPath();
    ctx.arc(x + dir * 2.5 * s, y, 6.2 * s * flicker, 0, TAU);
    ctx.fill();
    ctx.fillStyle = F.core;
    ctx.beginPath();
    ctx.arc(x + dir * 3.5 * s, y - 0.5, 3.2 * s, 0, TAU);
    ctx.fill();

    // 进化形态：外圈光环，让吐息一眼看出升级过
    if (this.style !== 'fire') {
      ctx.save();
      ctx.globalAlpha = 0.55 + 0.25 * Math.sin(time * 18 + this.phase);
      ctx.strokeStyle = this.style === 'frost' ? '#9beaff' : '#9af5dc';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y, (15 + pulse * 18) * s * 0.92, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    // 跳动的火星
    const sparkN = F.sparkCount;
    for (let i = 0; i < sparkN; i += 1) {
      const a = time * 12 + i * 2.1 + this.phase;
      const px = x + Math.cos(a) * (11 + i * 2) * s;
      const py = y + Math.sin(a * 1.4) * 9 * s;
      ctx.fillStyle = F.spark[i % F.spark.length];
      ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
    }

    // 头部朝前的一小簇火苗
    const tipX = x + dir * (14 * s + Math.sin(time * 20 + this.phase) * 2);
    ctx.fillStyle = F.tip;
    ctx.beginPath();
    ctx.moveTo(x + dir * 8 * s, y - 6 * s);
    ctx.lineTo(tipX + dir * 7 * s, y + Math.sin(time * 18) * 2);
    ctx.lineTo(x + dir * 8 * s, y + 6 * s);
    ctx.closePath();
    ctx.fill();
  }
}

export function firePhase(id = 0) {
  return hash(id) * 6.28;
}

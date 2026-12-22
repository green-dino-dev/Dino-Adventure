// 火焰吐息发射的火球：飞行、轻微下坠、拖尾粒子与绘制。

import { PLAYER, WORLD } from '../config.js';

const TAU = Math.PI * 2;

function hash(n) {
  const v = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
}

export class Projectile {
  constructor(x, y, dir, phase = 0) {
    this.x = x;
    this.y = y;
    this.dir = dir;
    this.vx = dir * PLAYER.fireSpeed;
    this.vy = -18;
    this.radius = 10;
    this.life = PLAYER.fireLife;
    this.age = 0;
    this.dead = false;
    this.trailTimer = 0;
    this.phase = phase;
  }

  getHitRect() {
    return { x: this.x - 10, y: this.y - 9, w: 20, h: 18 };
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
      this.trailTimer = 0.025;
      game.spawnFireTrail(this.x, this.y, this.dir);
    }

    if (this.x < -30 || this.x > WORLD.width + 30 || this.y < -30 || this.y > 560) {
      this.dead = true;
    }
  }

  draw(ctx, time) {
    const x = this.x;
    const y = this.y;
    const dir = this.dir;
    const flicker = 1 + Math.sin(time * 26 + this.phase) * 0.1;

    // 火焰拖尾（向后飘散）
    for (let i = 0; i < 4; i += 1) {
      const k = (time * 9 + i * 0.27 + this.phase) % 1;
      const tx = x - dir * (14 + k * 34);
      const ty = y + Math.sin(time * 14 + i * 2.2) * (3 + k * 5) - k * 4;
      const size = (1 - k) * 8 + 2;
      ctx.globalAlpha = (1 - k) * 0.65;
      ctx.fillStyle = i % 2 === 0 ? '#ffb347' : '#ff7b3a';
      ctx.beginPath();
      ctx.arc(tx, ty, size * 0.55, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 外围光晕
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 28 * flicker);
    glow.addColorStop(0, 'rgba(255,240,170,0.85)');
    glow.addColorStop(0.4, 'rgba(255,150,60,0.42)');
    glow.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 30, y - 30, 60, 60);

    // 火焰团（像素感的多个错位圆）
    ctx.fillStyle = '#ff6a2f';
    ctx.beginPath();
    ctx.arc(x, y, 12 * flicker, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ff9f3f';
    ctx.beginPath();
    ctx.arc(x + dir * 1.5, y - 0.5, 9 * flicker, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffd75e';
    ctx.beginPath();
    ctx.arc(x + dir * 2.5, y, 6.2 * flicker, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff8d2';
    ctx.beginPath();
    ctx.arc(x + dir * 3.5, y - 0.5, 3.2, 0, TAU);
    ctx.fill();

    // 跳动的火星
    for (let i = 0; i < 3; i += 1) {
      const a = time * 12 + i * 2.1 + this.phase;
      const px = x + Math.cos(a) * (11 + i * 2);
      const py = y + Math.sin(a * 1.4) * 9;
      ctx.fillStyle = i === 0 ? '#fff1a8' : '#ffbd55';
      ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
    }

    // 头部朝前的一小簇火苗
    const tipX = x + dir * (14 + Math.sin(time * 20 + this.phase) * 2);
    ctx.fillStyle = '#ff8738';
    ctx.beginPath();
    ctx.moveTo(x + dir * 8, y - 6);
    ctx.lineTo(tipX + dir * 7, y + Math.sin(time * 18) * 2);
    ctx.lineTo(x + dir * 8, y + 6);
    ctx.closePath();
    ctx.fill();
  }
}

export function firePhase(id = 0) {
  return hash(id) * 6.28;
}

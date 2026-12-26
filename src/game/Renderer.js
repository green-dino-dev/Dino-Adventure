// 渲染器：负责把首页场景与游戏世界按正确层次绘制到 960×540 的 Canvas 上。
// 背景 → 场景地形 → 收集物/敌人/主角 → 特效 → 前景草叶。暂停时世界时间停止，画面随之静止。

import { VIEW, WORLD } from './config.js';
import {
  drawBackdrop,
  drawBarrier,
  drawChest,
  drawCheckpoint,
  drawForeground,
  drawGate,
  drawMenuBackdrop,
  drawMover,
  drawTerrain,
} from './levels/ForestLevel.js';
import {
  drawCrystals,
  drawEnemyShard,
  drawIceAtmosphere,
  drawIceBackdrop,
  drawIceBarrier,
  drawIceCheckpoint,
  drawIceForeground,
  drawIceGate,
  drawIceTerrain,
  drawIcicles,
  drawSnowball,
} from './levels/IceCaveLevel.js';
import {
  drawLavaOrb,
  drawMagmaBoulder,
  drawVolcanoAtmosphere,
  drawVolcanoBackdrop,
  drawVolcanoBarrier,
  drawVolcanoCheckpoint,
  drawVolcanoForeground,
  drawVolcanoGate,
  drawVolcanoTerrain,
} from './levels/VolcanoLevel.js';
import {
  drawCyclones,
  drawFeathers,
  drawSkyAtmosphere,
  drawSkyBackdrop,
  drawSkyBarrier,
  drawSkyBolts,
  drawSkyCheckpoint,
  drawSkyForeground,
  drawSkyGate,
  drawSkyTerrain,
  drawWindOrb,
} from './levels/SkyLevel.js';
import {
  drawCompanionBolt,
  drawEchoOrb,
  drawEonOrb,
  drawErosionFields,
  drawGenesisAtmosphere,
  drawGenesisBackdrop,
  drawGenesisBarrier,
  drawGenesisCheckpoint,
  drawGenesisForeground,
  drawGenesisGate,
  drawGenesisTerrain,
} from './levels/GenesisLevel.js';
import { drawDino } from './entities/Dinosaur.js';
import { drawCoin, drawFruit } from './entities/Collectible.js';
import { drawCinematic } from './Cinematic.js';
import { drawCamp, drawSouvenir, drawSpikes } from './Journey.js';

const TAU = Math.PI * 2;

function hash(n) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

const MENU_FLOWERS = [
  { x: 528, y: 486, color: '#ff7c93', h: 16 },
  { x: 566, y: 498, color: '#ffd44f', h: 20 },
  { x: 606, y: 490, color: '#ffffff', h: 15 },
  { x: 792, y: 500, color: '#ff9f5c', h: 20 },
  { x: 820, y: 488, color: '#ff7c93', h: 16 },
  { x: 856, y: 502, color: '#ffffff', h: 22 },
  { x: 892, y: 492, color: '#ffd44f', h: 18 },
  { x: 926, y: 506, color: '#c9a0ff', h: 20 },
  { x: 512, y: 505, color: '#fff3d0', h: 18 },
];

const MENU_MUSHROOMS = [
  { x: 868, y: 507, s: 1.0 },
  { x: 600, y: 503, s: 0.72 },
  { x: 906, y: 497, s: 0.6 },
];

function drawMenuFlower(ctx, f) {
  ctx.fillStyle = '#2f8b45';
  ctx.fillRect(f.x - 2, f.y - f.h, 4, f.h);
  ctx.fillRect(f.x - 9, f.y - f.h + 8, 8, 3);
  ctx.fillStyle = f.color;
  ctx.fillRect(f.x - 8, f.y - f.h - 6, 7, 7);
  ctx.fillRect(f.x + 3, f.y - f.h - 6, 7, 7);
  ctx.fillRect(f.x - 3, f.y - f.h - 11, 7, 7);
  ctx.fillRect(f.x - 13, f.y - f.h - 1, 7, 7);
  ctx.fillRect(f.x + 8, f.y - f.h - 1, 7, 7);
  ctx.fillStyle = '#ffe27a';
  ctx.fillRect(f.x - 2, f.y - f.h - 3, 5, 5);
}

function drawMenuMushroom(ctx, m) {
  const { x, y, s } = m;
  ctx.fillStyle = '#efe2c4';
  ctx.fillRect(Math.round(x - 8 * s), Math.round(y - 22 * s), Math.round(17 * s), Math.round(22 * s));
  ctx.fillStyle = '#d8c39d';
  ctx.fillRect(Math.round(x + 4 * s), Math.round(y - 22 * s), Math.round(5 * s), Math.round(22 * s));
  ctx.fillStyle = '#e4554c';
  ctx.fillRect(Math.round(x - 24 * s), Math.round(y - 34 * s), Math.round(48 * s), Math.round(12 * s));
  ctx.fillRect(Math.round(x - 18 * s), Math.round(y - 42 * s), Math.round(36 * s), Math.round(9 * s));
  ctx.fillRect(Math.round(x - 8 * s), Math.round(y - 48 * s), Math.round(16 * s), Math.round(7 * s));
  ctx.fillStyle = '#ff8a7a';
  ctx.fillRect(Math.round(x - 17 * s), Math.round(y - 40 * s), Math.round(14 * s), Math.round(4 * s));
  ctx.fillStyle = '#fff2d8';
  ctx.fillRect(Math.round(x - 12 * s), Math.round(y - 34 * s), Math.round(8 * s), Math.round(6 * s));
  ctx.fillRect(Math.round(x + 6 * s), Math.round(y - 32 * s), Math.round(7 * s), Math.round(5 * s));
  ctx.fillRect(Math.round(x - 2 * s), Math.round(y - 42 * s), Math.round(6 * s), Math.round(4 * s));
}

function drawButterfly(ctx, x, y, time) {
  const flap = Math.abs(Math.sin(time * 12)) * 0.7 + 0.3;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  const w = 6 * flap;
  ctx.fillStyle = '#ffd66b';
  ctx.fillRect(-w - 4, -5, w, 5);
  ctx.fillRect(-w - 3, 1, w, 4);
  ctx.fillStyle = '#ff9f5c';
  ctx.fillRect(4, -5, w, 5);
  ctx.fillRect(3, 1, w, 4);
  ctx.fillStyle = '#fff6d8';
  ctx.fillRect(-w - 3, -4, 2.5, 2.5);
  ctx.fillRect(4 + w - 2, -4, 2.5, 2.5);
  ctx.fillStyle = '#3b2a1c';
  ctx.fillRect(-1.5, -4, 3, 9);
  ctx.fillRect(-3, -7, 2, 3);
  ctx.fillRect(1, -7, 2, 3);
  ctx.restore();
}

function drawTinyStars(ctx, x, y, time, seed) {
  for (let i = 0; i < 5; i += 1) {
    const px = x + Math.sin(time * 0.9 + i * 2.1 + seed) * (28 + i * 18);
    const py = y - 90 - i * 22 + Math.cos(time * 1.1 + i + seed) * 16;
    const alpha = 0.25 + 0.35 * Math.abs(Math.sin(time * 1.7 + i * 1.3));
    ctx.fillStyle = `rgba(255,244,180,${alpha})`;
    ctx.fillRect(Math.round(px), Math.round(py), 4, 4);
    ctx.fillRect(Math.round(px - 3), Math.round(py + 1), 10, 2);
  }
}

export class Renderer {
  constructor(game) {
    this.game = game;
    this.ctx = game.ctx;
  }

  /** 开场动画帧（纯 Canvas 绘制，界面按钮由 DOM 叠加层负责）。 */
  renderCinematic(time) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    ctx.imageSmoothingEnabled = false;
    drawCinematic(ctx, time);
  }

  renderMenu(time) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    ctx.imageSmoothingEnabled = false;

    drawMenuBackdrop(ctx, time);

    // 右侧尽头的小树丛
    ctx.fillStyle = '#2f8b45';
    ctx.fillRect(0, 0, 0, 0);
    // 草地上的小花与蘑菇（位于菜单面板右侧的开放区域）
    for (const m of MENU_MUSHROOMS) drawMenuMushroom(ctx, m);
    for (const f of MENU_FLOWERS) drawMenuFlower(ctx, f);

    // 草叶
    ctx.fillStyle = '#2f8b45';
    for (let i = 0; i < 18; i += 1) {
      const gx = 496 + hash(i + 3) * 440;
      const gy = 506 + hash(i + 9) * 12;
      const h = 8 + hash(i + 30) * 10;
      ctx.fillRect(Math.round(gx), Math.round(gy - h), 3, Math.round(h));
      ctx.fillRect(Math.round(gx + 6), Math.round(gy - h * 0.7), 3, Math.round(h * 0.7));
    }

    // 漂浮的光点
    drawTinyStars(ctx, 720, 470, time, 0.7);

    // 小恐龙「豆豆」——带呼吸、眨眼、摇尾巴、偶尔打哈欠 / 小跳
    ctx.fillStyle = 'rgba(20,45,25,0.20)';
    ctx.beginPath();
    ctx.ellipse(716, 492, 58, 11, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(20,45,25,0.10)';
    ctx.beginPath();
    ctx.ellipse(716, 491, 78, 16, 0, 0, TAU);
    ctx.fill();
    const menuEvo = Math.max(1, Math.min(3, Math.round(Number(this.game.save?.evo) || 1)));
    drawDino(ctx, 716, 490, {
      p: 5,
      facing: 1,
      state: 'idle',
      time,
      homeIdle: true,
      evo: menuEvo,
    });

    // 围绕小恐龙飞舞的蝴蝶
    const bx = 818 + Math.sin(time * 1.25) * 46;
    const by = 372 + Math.sin(time * 2.3) * 22;
    drawButterfly(ctx, bx, by, time);
    const bx2 = 596 + Math.sin(time * 0.95 + 2) * 30;
    const by2 = 334 + Math.cos(time * 1.9) * 18;
    drawButterfly(ctx, bx2, by2, time + 1.3);

    // 飘落的叶子
    for (let i = 0; i < 5; i += 1) {
      const spd = 20 + i * 5;
      const x = 540 + i * 86 + Math.sin(time * 1.1 + i) * 26;
      const y = ((time * spd + i * 97) % 520) + 10;
      const sway = Math.sin(time * 3 + i) * 3;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,196,86,0.8)' : 'rgba(132,222,122,0.8)';
      ctx.fillRect(Math.round(x + sway), Math.round(y), 7, 4);
      ctx.fillRect(Math.round(x + sway + (i % 2 ? 3 : -3)), Math.round(y + 4), 4, 3);
    }
  }

  renderGame() {
    const g = this.game;
    const ctx = this.ctx;
    const level = g.level;
    const cam = g.camera;
    const time = g.worldTime;
    const ice = level.theme === 'ice';
    const volcano = level.theme === 'volcano';
    const sky = level.theme === 'sky';
    const genesis = level.theme === 'genesis';

    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    ctx.imageSmoothingEnabled = false;

    // 1) 视差背景
    if (genesis) drawGenesisBackdrop(ctx, cam.x, time);
    else if (ice) drawIceBackdrop(ctx, cam.x, time);
    else if (volcano) drawVolcanoBackdrop(ctx, cam.x, time);
    else if (sky) drawSkyBackdrop(ctx, cam.x, time);
    else drawBackdrop(ctx, cam.x, time);

    const shakeX = Math.round(cam.x - cam.offsetX);
    const shakeY = Math.round(cam.y - cam.offsetY);

    ctx.save();
    ctx.translate(-shakeX, -shakeY);

    // 2) 地形、机关与场景物件
    if (genesis) drawGenesisTerrain(ctx, level, time);
    else if (ice) drawIceTerrain(ctx, level, time);
    else if (volcano) drawVolcanoTerrain(ctx, level, time);
    else if (sky) drawSkyTerrain(ctx, level, time);
    else drawTerrain(ctx, level, time);
    if (genesis) {
      for (const cp of level.checkpoints) drawGenesisCheckpoint(ctx, cp, time);
    } else if (ice) {
      for (const cp of level.checkpoints) drawIceCheckpoint(ctx, cp, time);
      if (level.icicles) drawIcicles(ctx, level.icicles, time);
    } else if (volcano) {
      for (const cp of level.checkpoints) drawVolcanoCheckpoint(ctx, cp, time);
    } else if (sky) {
      for (const cp of level.checkpoints) drawSkyCheckpoint(ctx, cp, time);
    } else {
      for (const cp of level.checkpoints) drawCheckpoint(ctx, cp, time);
    }
    drawChest(ctx, level.chest, time);
    if (genesis) drawGenesisGate(ctx, level.gate, Boolean(level.gate.open), time);
    else if (ice) drawIceGate(ctx, level.gate, Boolean(level.gate.open), time);
    else if (volcano) drawVolcanoGate(ctx, level.gate, Boolean(level.gate.open), time);
    else if (sky) drawSkyGate(ctx, level.gate, Boolean(level.gate.open), time);
    else drawGate(ctx, level.gate, time);

    // 2b) 天空关卡专属机关：落雷预警 / 雷柱与旋风；终章专属机关：侵蚀领域
    if (sky) {
      if (level.skyBolts) drawSkyBolts(ctx, level.skyBolts, time);
      if (level.cyclones) drawCyclones(ctx, level.cyclones.filter((c) => !(c.grace > 0)), time);
    }
    if (genesis && level.erosions && level.erosions.length) drawErosionFields(ctx, level.erosions, time);

    // 2c) 8.0 归途：伙伴营地（安全平台 + 伙伴 + 交互气泡）与终章归寂尖刺
    if (g.camp) drawCamp(ctx, g.camp, time, Boolean(g.camp.near), Boolean(g.camp.met));
    if (level.spikes && level.spikes.length) drawSpikes(ctx, level.spikes, time);

    // 3) 收集物（含 8.0 纪念品）
    for (const coin of level.coins) {
      if (coin.taken) continue;
      drawCoin(ctx, coin.x, coin.y, time, hash(coin.x * 0.13 + coin.y * 0.07) * 6.28);
    }
    for (const fruit of level.fruits) {
      if (fruit.taken) continue;
      const idx = Number(fruit.id.split('_')[1]) || 1;
      drawFruit(ctx, fruit.x, fruit.y, time, idx * 1.37);
    }
    if (ice && level.crystals) drawCrystals(ctx, level.crystals, time);
    if (sky && level.feathers) drawFeathers(ctx, level.feathers, time);
    // 8.0 纪念品（每关 3 件，普通 / 隐藏陈列在关卡各处）
    if (level.souvenirs) {
      for (const s of level.souvenirs) {
        if (!s.taken) drawSouvenir(ctx, s, time);
      }
    }

    // 4) 移动障碍
    for (const mover of level.movers) {
      if (ice) drawSnowball(ctx, mover, time);
      else if (volcano) drawMagmaBoulder(ctx, mover, time);
      else drawMover(ctx, mover, time);
    }

    // 5) 敌人（9.0：只绘制镜头附近的敌人；未激活路段的敌人以沉睡姿态提前站在场景中）
    const cullL = cam.x - 140;
    const cullR = cam.x + VIEW.width + 140;
    for (const enemy of level.enemies) {
      if (!enemy.alive) continue;
      if (enemy.x + (enemy.w || 0) < cullL || enemy.x > cullR) continue;
      enemy.draw(ctx, time);
    }

    // 6) 冲刺残影
    for (const ghost of g.ghosts) {
      if (ghost.life <= 0) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, ghost.alpha ?? 0.38);
      drawDino(ctx, ghost.footX, ghost.footY, {
        p: 2,
        facing: ghost.facing,
        state: ghost.state,
        time,
        runPhase: ghost.runPhase,
        ghost: true,
        evo: ghost.evo || 1,
      });
      ctx.restore();
    }

    // 6.1 清爽视野：伙伴不再在战场上跟绘制（不再遮挡豆豆与弹幕）。
    //     已出战的伙伴 / 本关同行伙伴的助力照常生效，触发时用飘字与粒子反馈；
    //     角色形象改为只在手册、对话头像（字幕已不显示头像）、结算与结局里出现。
    // 6c) 6.0 在关卡途中等待相遇的伙伴：只在相遇点画一枚很轻的小光点（约 12px），走近即触发相遇对话
    const enc = g.encounter;
    if (enc && (enc.state === 'waiting' || enc.state === 'talking') && level.id !== 'genesis') {
      const ex = enc.x;
      const ey = WORLD.groundY - 30 + Math.sin(time * 2.4) * 3;
      const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);
      ctx.save();
      ctx.globalAlpha = enc.state === 'waiting' ? 0.55 + 0.35 * pulse : 0.22;
      const glow = ctx.createRadialGradient(ex, ey, 0, ex, ey, 11 + pulse * 3);
      glow.addColorStop(0, 'rgba(255,246,196,0.92)');
      glow.addColorStop(0.5, 'rgba(255,226,122,0.32)');
      glow.addColorStop(1, 'rgba(255,226,122,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(ex, ey, 12 + pulse * 3, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = '#fff7cf';
      ctx.beginPath();
      ctx.arc(ex, ey, 2, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // 6d) 9.0：终章下一位守护者登场的「归寂法阵」预警——法阵先在地面成形、收拢，之后守护者才应召降临
    if (g.bossPending) this._drawBossSummon(ctx, g.bossPending, time);

    // 7) 主角
    if (g.dino) this._drawPlayer(ctx, level, time);

    // 8) 火球与敌方弹幕（含终章归寂弹 / 残响弹与伙伴余烬援护弹）
    for (const projectile of g.projectiles) {
      if (!projectile.dead) projectile.draw(ctx, time);
    }
    if (g.enemyProjectiles) {
      for (const shard of g.enemyProjectiles) {
        if (shard.dead) continue;
        if (shard.kind === 'lava') drawLavaOrb(ctx, shard, time);
        else if (shard.kind === 'wind') drawWindOrb(ctx, shard, time);
        else if (shard.kind === 'eon') drawEonOrb(ctx, shard, time);
        else if (shard.kind === 'echo') drawEchoOrb(ctx, shard, time);
        else drawEnemyShard(ctx, shard, time);
      }
    }
    if (g.companionBolts) {
      for (const bolt of g.companionBolts) {
        if (!bolt.dead) drawCompanionBolt(ctx, bolt, time);
      }
    }

    // 9) 藤蔓屏障 / 晶柱结界 / 熔岩屏障 / 风暴屏障 / 归寂屏障（在主角之后绘制，形成“挡在身前”的感觉）
    if (genesis) drawGenesisBarrier(ctx, level.barrier, time);
    else if (ice) drawIceBarrier(ctx, level.barrier, time);
    else if (volcano) drawVolcanoBarrier(ctx, level.barrier, time);
    else if (sky) drawSkyBarrier(ctx, level.barrier, time);
    else drawBarrier(ctx, level.barrier, time);

    // 9b) 7.0 遭遇战封锁线：进行中的遭遇战在 lockX 处落下一道橙金色光墙（世界坐标）
    const arenaLock = g._activeArena ? g._activeArena() : null;
    if (arenaLock) {
      const ax = Math.round(arenaLock.lockX);
      const pulse = 0.5 + 0.28 * Math.sin(time * 14);
      ctx.save();
      const wall = ctx.createLinearGradient(ax - 19, 0, ax + 19, 0);
      wall.addColorStop(0, 'rgba(255,170,60,0)');
      wall.addColorStop(0.5, 'rgba(255,204,88,' + (0.45 + pulse * 0.45).toFixed(2) + ')');
      wall.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = wall;
      ctx.fillRect(ax - 19, 56, 38, 426);
      ctx.fillStyle = 'rgba(255,238,180,' + (0.55 + pulse * 0.4).toFixed(2) + ')';
      ctx.fillRect(ax - 1, 56, 2, 426);
      ctx.fillStyle = 'rgba(255,240,200,' + (0.25 + pulse * 0.4).toFixed(2) + ')';
      for (let y = 76; y < 470; y += 26) {
        const off = Math.round((Math.sin(time * 9 + y * 0.05) * 0.5 + 0.5) * 6);
        ctx.fillRect(ax - 2, y + off, 4, 12);
      }
      ctx.restore();
    }

    // 10) 粒子、冲击波、飘字
    this._drawEffects(ctx, time);

    ctx.restore();

    // 11) 前景草叶 / 冰棱与飘雪 / 熔岩火星与热浪 / 终章薄雾与四色微光
    if (genesis) {
      drawGenesisForeground(ctx, cam.x, time);
      drawGenesisAtmosphere(ctx, time);
    } else if (ice) {
      drawIceForeground(ctx, cam.x, time);
      drawIceAtmosphere(ctx, time);
    } else if (volcano) {
      drawVolcanoForeground(ctx, cam.x, time);
      drawVolcanoAtmosphere(ctx, time);
    } else if (sky) {
      drawSkyForeground(ctx, cam.x, time);
      drawSkyAtmosphere(ctx, time);
    } else {
      drawForeground(ctx, cam.x, time);
    }

    // 击败 Boss / 解开结界后的柔和光晕，提示前方道路已经打开
    if ((level.barrier.open || level.gate.open) && g.state === 'playing') {
      const glow = ctx.createLinearGradient(0, 280, 0, 540);
      glow.addColorStop(0, genesis ? 'rgba(255,225,160,0)' : ice ? 'rgba(160,235,255,0)' : volcano ? 'rgba(255,190,110,0)' : sky ? 'rgba(190,240,255,0)' : 'rgba(255,240,170,0)');
      glow.addColorStop(1, genesis ? 'rgba(255,225,160,0.12)' : ice ? 'rgba(160,235,255,0.1)' : volcano ? 'rgba(255,190,110,0.1)' : sky ? 'rgba(190,240,255,0.1)' : 'rgba(255,240,170,0.08)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 280, VIEW.width, 260);
    }
  }

  /** 9.0：终章守护者降临前的归寂法阵预警（世界坐标，位于守护者落点）。 */
  _drawBossSummon(ctx, pending, time) {
    const cx = 4382;
    const gy = WORLD.groundY;
    const total = pending.total || 2.2;
    const left = Math.max(0, pending.timer);
    const p = Math.max(0, Math.min(1, 1 - left / total));
    const pulse = 0.5 + 0.5 * Math.sin(time * 9);
    // 地面辉光
    ctx.save();
    const glow = ctx.createRadialGradient(cx, gy - 36, 6, cx, gy - 36, 130);
    glow.addColorStop(0, `rgba(201,160,255,${(0.34 + p * 0.26).toFixed(3)})`);
    glow.addColorStop(0.55, `rgba(138,99,214,${(0.16 + p * 0.12).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(90,58,140,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 140, gy - 176, 280, 190);
    // 上升光柱（随收拢变亮变窄）
    const beamW = 78 - p * 34;
    const beam = ctx.createLinearGradient(0, gy - 170, 0, gy);
    beam.addColorStop(0, 'rgba(201,160,255,0)');
    beam.addColorStop(0.7, `rgba(201,160,255,${(0.1 + p * 0.22).toFixed(3)})`);
    beam.addColorStop(1, `rgba(232,214,255,${(0.2 + p * 0.3).toFixed(3)})`);
    ctx.fillStyle = beam;
    ctx.fillRect(cx - beamW / 2, gy - 170, beamW, 170);
    // 法阵：两圈椭圆（外圈随进度向内收拢，内圈反向旋转刻度）
    ctx.strokeStyle = `rgba(226,208,255,${(0.55 + pulse * 0.3).toFixed(3)})`;
    ctx.lineWidth = 2;
    const outer = 104 - p * 26 + pulse * 3;
    ctx.beginPath();
    ctx.ellipse(cx, gy - 4, outer, outer * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(201,160,255,${(0.45 + p * 0.35).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(cx, gy - 4, 68 - p * 20, (68 - p * 20) * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
    // 法阵上的旋转符文点
    const spin = time * (3.2 + p * 4);
    ctx.fillStyle = '#f3e8ff';
    for (let i = 0; i < 8; i += 1) {
      const a = spin + (i * Math.PI) / 4;
      const rx = 104 - p * 26;
      const px = cx + Math.cos(a) * rx;
      const py = gy - 4 + Math.sin(a) * rx * 0.22;
      const s = i % 2 === 0 ? 3 : 2;
      ctx.globalAlpha = 0.55 + 0.4 * Math.sin(time * 7 + i);
      ctx.fillRect(Math.round(px - s / 2), Math.round(py - s / 2), s, s);
    }
    ctx.globalAlpha = 1;
    // 向法阵中心汇聚的光点
    for (let i = 0; i < 10; i += 1) {
      const a = time * 2.1 + i * 0.63;
      const r = 86 - ((time * 46 + i * 17) % 86);
      const px = cx + Math.cos(a) * r;
      const py = gy - 70 + Math.sin(a) * r * 0.55;
      ctx.fillStyle = i % 2 === 0 ? '#e8d6ff' : '#ffd166';
      ctx.globalAlpha = 0.35 + 0.45 * (1 - r / 86);
      ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
    }
    // 警示标签：法阵上方
    ctx.globalAlpha = 1;
    const label = `归寂法阵 · 守护者即将降临 ${(left).toFixed(1)}s`;
    ctx.font = 'bold 15px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(label).width + 26;
    const lx = cx - tw / 2;
    const ly = gy - 198;
    ctx.fillStyle = 'rgba(24, 14, 40, 0.72)';
    ctx.fillRect(Math.round(lx), Math.round(ly), Math.round(tw), 26);
    ctx.strokeStyle = `rgba(201,160,255,${(0.6 + pulse * 0.35).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(Math.round(lx) + 0.5, Math.round(ly) + 0.5, Math.round(tw) - 1, 25);
    ctx.fillStyle = '#f3e8ff';
    ctx.fillText(label, cx, ly + 14);
    ctx.restore();
  }

  _surfaceBelow(level, footX, footY) {
    let best = null;
    for (const solid of level.solids) {
      if (footX > solid.x && footX < solid.x + solid.w && solid.y >= footY - 2) {
        if (best === null || solid.y < best) best = solid.y;
      }
    }
    for (const plat of level.platforms) {
      if (footX > plat.x && footX < plat.x + plat.w && plat.y >= footY - 2) {
        if (best === null || plat.y < best) best = plat.y;
      }
    }
    return best;
  }

  _drawPlayer(ctx, level, time) {
    const d = this.game.dino;
    const footX = d.x + d.width / 2;
    const footY = d.y + d.height;

    // 影子
    const surfaceY = this._surfaceBelow(level, footX, footY);
    if (surfaceY !== null) {
      const gap = Math.max(0, surfaceY - footY);
      const alpha = 0.26 * Math.max(0.25, 1 - gap / 170);
      const rx = Math.max(10, 23 - gap * 0.035);
      ctx.fillStyle = `rgba(18,30,24,${alpha})`;
      ctx.beginPath();
      ctx.ellipse(footX, surfaceY + 2, rx, 5, 0, 0, TAU);
      ctx.fill();
    }

    // 受伤时的红色光晕
    if (d.hurtTimer > 0) {
      const g = ctx.createRadialGradient(footX, footY - 28, 4, footX, footY - 28, 46);
      g.addColorStop(0, 'rgba(255,96,96,0.32)');
      g.addColorStop(1, 'rgba(255,96,96,0)');
      ctx.fillStyle = g;
      ctx.fillRect(footX - 50, footY - 82, 100, 100);
    }

    // 无敌时间闪烁
    let alpha = 1;
    if (d.invulnTimer > 0 && !d.victoryPose) {
      alpha = Math.floor(time * 18) % 2 === 0 ? 0.32 : 1;
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    d.draw(ctx, time);
    ctx.restore();
  }

  _drawEffects(ctx) {
    const g = this.game;

    // 甩尾弧光：向外扩散的新月形挥砍轨迹
    for (const s of g.meleeSlashes || []) {
      const t = Math.min(1, s.age / s.life);
      const ease = 1 - (1 - t) * (1 - t);
      const r = 22 + ease * (s.maxRadius || 48);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(s.dir, 1);
      ctx.globalAlpha = Math.max(0, 1 - t) * 0.95;
      // 外层亮弧
      ctx.strokeStyle = '#f2ffd9';
      ctx.lineWidth = Math.max(2, 7 * (1 - t));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-4, 0, r, -1.15, 1.0);
      ctx.stroke();
      // 内层青白弧
      ctx.strokeStyle = 'rgba(190, 246, 200, 0.85)';
      ctx.lineWidth = Math.max(1.5, 4 * (1 - t));
      ctx.beginPath();
      ctx.arc(-4, 0, r * 0.76, -0.95, 0.85);
      ctx.stroke();
      // 前缘小火花
      for (let i = 0; i < 3; i += 1) {
        const a = -0.7 + i * 0.65;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(-4 + Math.cos(a) * r * 1.02), Math.round(Math.sin(a) * r * 1.02), 3, 3);
      }
      ctx.restore();
    }

    // 地面冲击波（Boss 落地 / 近战与冲刺命中）
    for (const wave of g.shockwaves) {
      const t = Math.min(1, wave.age / wave.life);
      const ease = 1 - (1 - t) * (1 - t);
      const rx = 26 + wave.maxRadius * ease;
      const ry = rx * 0.3;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.strokeStyle = wave.color || 'rgba(255,224,150,0.85)';
      ctx.lineWidth = Math.max(2, 6 * (1 - t));
      ctx.beginPath();
      ctx.ellipse(wave.x, wave.y, rx, ry, 0, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = Math.max(1, 3 * (1 - t));
      ctx.beginPath();
      ctx.ellipse(wave.x, wave.y, rx * 0.62, ry * 0.62, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    // 粒子
    for (const p of g.particles) {
      if (p.life <= 0) continue;
      const fade = p.fade ?? 0.25;
      const alpha = p.fadeIn ? Math.min(1, (p.maxLife - p.life) / 0.05) * Math.min(1, p.life / fade) : Math.min(1, p.life / fade);
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = p.color;
      if (p.glow) {
        ctx.globalAlpha = Math.max(0, alpha * 0.28);
        ctx.fillRect(Math.round(p.x - p.size * 1.3), Math.round(p.y - p.size * 1.3), p.size * 2.6, p.size * 2.6);
        ctx.globalAlpha = Math.max(0, alpha);
      }
      if (p.shape === 'confetti' || p.shape === 'leaf') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        if (p.shape === 'leaf') {
          ctx.fillRect(-p.size * 0.9, -p.size * 0.35, p.size * 1.8, p.size * 0.7);
        } else {
          ctx.fillRect(-p.size * 0.75, -p.size * 0.35, p.size * 1.5, p.size * 0.7);
          ctx.fillStyle = 'rgba(255,255,255,0.25)';
          ctx.fillRect(-p.size * 0.75, -p.size * 0.35, p.size * 1.5, p.size * 0.22);
        }
      } else {
        ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
        if (p.sparkle) {
          ctx.fillRect(Math.round(p.x - p.size * 1.2), Math.round(p.y - 1), p.size * 2.4, Math.max(1.5, p.size * 0.35));
          ctx.fillRect(Math.round(p.x - 1), Math.round(p.y - p.size * 1.2), Math.max(1.5, p.size * 0.35), p.size * 2.4);
        }
      }
      ctx.restore();
    }

    // 飘字（+1、-1 等）
    for (const ft of g.floatingTexts) {
      if (ft.life <= 0) continue;
      const alpha = Math.min(1, ft.life / 0.35);
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = `bold ${ft.size || 16}px "Microsoft YaHei", "PingFang SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(28,40,28,0.9)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color || '#fff3c4';
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }
}

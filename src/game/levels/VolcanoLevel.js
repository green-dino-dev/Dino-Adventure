// 远古火山「熔心山口」：第三章关卡数据、专属机关与原创像素美术（全部 Canvas 2D 实时绘制）。
// 与森林 / 冰洞共用同一套物理、战斗、收集框架，通过关卡状态里的专属字段实现差异化：
//   - 熔岩池（hazards 中 kind:'lava'，踩入受伤并被弹起）
//   - 地脉喷口（vents：周期性预警 → 喷出烈焰柱，按 worldTime 计算相位）
//   - 顶部落石（复用 icicles 的靠近触发 → 预警 → 坠落逻辑，外观换成熔岩落石）
//   - 滚动熔岩巨石（movers）
//   - 精英小怪「余烬火灵」（ember，远程）与「熔岩甲虫」（magma，追击）
//   - 终盘 Boss「熔岩巨龙」（variant:'lava'，五种招式，见 Enemy.js）
// 三段节奏：熔岩边境（适应喷口与落石）→ 炽焰裂谷（熔岩池 + 精英怪夹击）→ 火山口王座（Boss 战）。

import { WORLD } from '../config.js';
import { GROUND_TOP } from './ForestLevel.js';

export const VOLCANO_WORLD_WIDTH = 6200;

export const VOLCANO_REGIONS = Object.freeze([
  { id: 'frontier', name: '熔岩边境', en: 'LAVA FRONTIER', desc: '留意地面的裂缝：地脉喷口会先泛红预警，再喷出烈焰', start: 0, end: 1720 },
  { id: 'rift', name: '炽焰裂谷', en: 'EMBER RIFT', desc: '跳过熔岩池，小心落石与火灵、甲虫的两面夹击', start: 1720, end: 3800 },
  { id: 'crater', name: '火山口王座', en: 'CRATER THRONE', desc: '踏入火山口迎战熔岩巨龙：跳砸、烈焰吐息、冲锋、熔岩弹幕与地脉喷发', start: 3800, end: VOLCANO_WORLD_WIDTH },
]);

export function getVolcanoRegionIndex(x) {
  if (x < 1720) return 0;
  if (x < 3800) return 1;
  return 2;
}

// ------------------------------------------------------------------ 地图数据

const GROUND_SEGMENTS = [
  { x: 0, w: 1560 },
  { x: 1720, w: 860 },
  { x: 2740, w: 900 },
  { x: 3800, w: 2400 },
];

// 无底熔岩裂谷（掉入其中会触发熔岩伤害并被弹回；真正掉出地图才会回到检查点）
const PITS = [
  { x: 1560, w: 160 },
  { x: 2580, w: 160 },
  { x: 3640, w: 160 },
];

const PLATFORMS = [
  // 熔岩边境
  { x: 420, y: 360, w: 120, style: 'rock' },
  { x: 760, y: 310, w: 120, style: 'obsidian' },
  { x: 1080, y: 350, w: 130, style: 'rock' },
  { x: 1360, y: 300, w: 110, style: 'ember' },
  // 炽焰裂谷
  { x: 1800, y: 360, w: 120, style: 'obsidian' },
  { x: 2000, y: 300, w: 120, style: 'rock' },
  { x: 2260, y: 350, w: 110, style: 'ember' },
  { x: 2860, y: 360, w: 120, style: 'rock' },
  { x: 3060, y: 300, w: 130, style: 'obsidian' },
  { x: 3300, y: 350, w: 120, style: 'ember' },
  { x: 3480, y: 270, w: 110, style: 'rock' },
  // 火山口王座（含竞技场内两块高台，可用来躲开跳砸与喷发）
  { x: 3900, y: 360, w: 120, style: 'rock' },
  { x: 4120, y: 300, w: 100, style: 'obsidian' },
  { x: 4200, y: 330, w: 110, style: 'obsidian' },
  { x: 4640, y: 300, w: 120, style: 'ember' },
  { x: 5300, y: 320, w: 120, style: 'ember' },
  { x: 5620, y: 290, w: 130, style: 'rock' },
  { x: 5860, y: 340, w: 110, style: 'obsidian' },
];

// 地面熔岩尖刺 / 岩浆池
const HAZARDS = [
  { id: 'spike_0', x: 980, y: 448, w: 56, h: 20, kind: 'spike' },
  { id: 'spike_1', x: 2120, y: 448, w: 60, h: 20, kind: 'spike' },
  { id: 'spike_2', x: 3140, y: 448, w: 60, h: 20, kind: 'spike' },
  { id: 'spike_3', x: 3940, y: 448, w: 56, h: 20, kind: 'spike' },
  { id: 'lava_0', x: 1560, y: 478, w: 160, h: 62, kind: 'lava' },
  { id: 'lava_1', x: 2580, y: 478, w: 160, h: 62, kind: 'lava' },
  { id: 'lava_2', x: 3640, y: 478, w: 160, h: 62, kind: 'lava' },
];

// 地脉喷口：period 为完整周期（秒），active 窗口为 [0.34, 0.58] * period
const VENT_DEFS = [
  { id: 'vent_1', x: 600, w: 36, period: 3.2, offset: 0.0 },
  { id: 'vent_2', x: 1240, w: 36, period: 2.8, offset: 0.9 },
  { id: 'vent_3', x: 1900, w: 36, period: 3.0, offset: 0.4 },
  { id: 'vent_4', x: 2420, w: 36, period: 3.4, offset: 1.2 },
  { id: 'vent_5', x: 2960, w: 36, period: 2.8, offset: 0.2 },
  { id: 'vent_6', x: 3400, w: 36, period: 3.0, offset: 1.0 },
  { id: 'vent_7', x: 4010, w: 36, period: 3.2, offset: 0.6 },
  { id: 'vent_8', x: 5360, w: 36, period: 3.8, offset: 0.5 },
  { id: 'vent_9', x: 5760, w: 36, period: 3.6, offset: 1.6 },
];

// 滚动熔岩巨石
const MOVER_DEFS = [
  { id: 'boulder_1', x: 3300, y: GROUND_TOP - 34, w: 34, h: 34, minX: 3240, maxX: 3560, speed: 98, dir: 1 },
  { id: 'boulder_2', x: 3920, y: GROUND_TOP - 34, w: 34, h: 34, minX: 3860, maxX: 4140, speed: 104, dir: -1 },
];

// 检查点（4 个，与存档 CHECKPOINT_COUNT 一致）
const CHECKPOINT_DEFS = [
  { id: 'cp_0', x: 120 },
  { id: 'cp_1', x: 1770 },
  { id: 'cp_2', x: 3860 },
  // 9.1：营地与焰焰挪到熔岩巨龙前面（先遇见焰焰、获得余烬援护祝福，再踏入王座迎战巨龙），第三检查点随之放在营地入口
  { id: 'cp_3', x: 4400 },
];

// 顶部落石（复用 icicles 逻辑，y 为悬挂高度）
const ROCKFALL_DEFS = [
  { id: 'rock_1', x: 900, y: 78 },
  { id: 'rock_2', x: 1880, y: 78 },
  { id: 'rock_3', x: 2360, y: 78 },
  { id: 'rock_4', x: 3000, y: 78 },
  { id: 'rock_5', x: 3560, y: 78 },
  { id: 'rock_6', x: 3980, y: 78 },
  { id: 'rock_7', x: 4090, y: 78 },
  // 9.1：rock_8 随营地让位挪进巨龙王座竞技场（原 4460 会落进营地安全区）
  { id: 'rock_8', x: 5020, y: 78 },
  { id: 'rock_9', x: 4760, y: 78 },
];

const FRUIT_POSITIONS = [
  { x: 700, y: 264, where: '边境石台' },
  { x: 1405, y: 252, where: '余烬高台' },
  { x: 2050, y: 252, where: '裂谷岩台' },
  { x: 2880, y: 312, where: '裂谷石台' },
  { x: 3530, y: 222, where: '裂谷高台' },
  { x: 4000, y: 312, where: '王座前哨' },
  { x: 4690, y: 252, where: '火山口余烬台' },
  { x: 6060, y: 386, where: '熔心之门' },
];

// 9.1：营地（4400–4640）与巨龙王座（4780–5208）互换前后顺序——屏障后移到竞技场末尾，把整段火山口留给熔岩巨龙
const BARRIER_DEF = { x: 5260, width: 30, top: 60, hint: '熔岩屏障挡住了去路，先击败火山口的熔岩巨龙！' };
const GATE_DEF = { x: 6020, w: 132, triggerX: 6064 };
// 越过营地（4400–4640）之后再唤醒巨龙
const BOSS_TRIGGER_X = 4720;

function buildCoins() {
  const coins = [];
  let n = 0;
  const add = (x, y) => {
    n += 1;
    coins.push({ id: `volc_coin_${n}`, x, y, taken: false, dropped: false });
  };
  const row = (x, y, count, step = 34) => {
    for (let i = 0; i < count; i += 1) add(x + i * step, y);
  };
  const arc = (points) => {
    for (const [x, y] of points) add(x, y);
  };

  // 熔岩边境
  row(240, 414, 5, 34);
  arc([[460, 404], [486, 370], [512, 344], [538, 370], [562, 404]]);
  row(790, 268, 3, 32);
  row(1110, 310, 4, 32);
  row(1385, 258, 3, 30);
  arc([[1570, 400], [1592, 366], [1616, 342], [1640, 366], [1664, 400]]);
  // 炽焰裂谷
  row(1820, 320, 3, 32);
  row(2030, 258, 3, 32);
  row(2280, 308, 4, 32);
  arc([[2590, 400], [2612, 366], [2636, 342], [2660, 366], [2684, 400]]);
  row(2880, 320, 4, 32);
  row(3096, 258, 3, 32);
  row(3320, 308, 4, 32);
  row(3510, 228, 3, 30);
  arc([[3650, 400], [3672, 366], [3696, 342], [3720, 366], [3744, 400]]);
  // 火山口王座
  row(3930, 318, 3, 32);
  row(4230, 290, 4, 30);
  row(4660, 258, 4, 30);
  row(5320, 280, 4, 32);
  row(5640, 250, 4, 30);
  row(5090, 418, 5, 32);
  row(5490, 418, 5, 32);
  row(5880, 300, 3, 30);
  row(6060, 418, 5, 30);
  return coins;
}

function buildFruits() {
  return FRUIT_POSITIONS.map((p, i) => ({ id: `fruit_${i + 1}`, x: p.x, y: p.y, where: p.where }));
}

function buildEnemies() {
  return [
    // 熔岩边境：基础小怪 + 第一只火灵
    { id: 'slime_1', type: 'slime', x: 560, y: GROUND_TOP - 30, minX: 470, maxX: 840, speed: 46, hp: 2, drop: 2 },
    { id: 'ember_1', type: 'ember', cx: 1040, cy: 232, range: 340, cooldown: 2.3, hp: 2, drop: 3 },
    { id: 'bat_1', type: 'bat', cx: 1180, cy: 176, ampX: 84, ampY: 24, speed: 2.0, hp: 1, drop: 1 },
    { id: 'slime_2', type: 'slime', x: 1320, y: GROUND_TOP - 30, minX: 1240, maxX: 1470, speed: 54, hp: 2, drop: 2 },
    // 炽焰裂谷：甲虫追击 + 火灵远程 + 蝙蝠骚扰
    { id: 'magma_1', type: 'magma', x: 1880, y: GROUND_TOP - 32, minX: 1790, maxX: 2180, speed: 76, hp: 3, drop: 3 },
    { id: 'ember_2', type: 'ember', cx: 2340, cy: 226, range: 350, cooldown: 2.1, hp: 2, drop: 3 },
    { id: 'slime_3', type: 'slime', x: 2900, y: GROUND_TOP - 30, minX: 2810, maxX: 3040, speed: 56, hp: 2, drop: 2 },
    { id: 'bat_2', type: 'bat', cx: 3120, cy: 168, ampX: 92, ampY: 26, speed: 2.2, hp: 1, drop: 1 },
    { id: 'ember_3', type: 'ember', cx: 3420, cy: 230, range: 350, cooldown: 2.0, hp: 3, drop: 3 },
    { id: 'magma_2', type: 'magma', x: 3340, y: GROUND_TOP - 32, minX: 3260, maxX: 3580, speed: 80, hp: 3, drop: 3 },
    // 火山口王座前哨：一只火灵 + 蝙蝠 + 甲虫（9.1：火灵左移并收短射程，给营地 / 焰焰让出 220px 安全区）
    { id: 'magma_3', type: 'magma', x: 3940, y: GROUND_TOP - 32, minX: 3840, maxX: 4130, speed: 82, hp: 3, drop: 3 },
    { id: 'ember_4', type: 'ember', cx: 3960, cy: 222, range: 260, cooldown: 2.0, hp: 2, drop: 3 },
    { id: 'bat_3', type: 'bat', cx: 3960, cy: 160, ampX: 74, ampY: 22, speed: 2.3, hp: 1, drop: 1 },
    // 第三章 Boss：熔岩巨龙（9.1：王座移到营地之后，越过营地再踏入王座唤醒）
    {
      id: 'boss', type: 'boss', variant: 'lava',
      x: 4950, y: GROUND_TOP - 92, w: 108, h: 92, hp: 34,
      minX: 4780, maxX: 5100, drop: 16,
    },
  ];
}

/** 每次开局都生成一份全新的运行时关卡状态。 */
export function createVolcanoLevel() {
  return {
    id: 'volcano',
    theme: 'volcano',
    width: VOLCANO_WORLD_WIDTH,
    solids: GROUND_SEGMENTS.map((seg, i) => ({
      id: `ground_${i}`,
      kind: 'ground',
      x: seg.x,
      y: GROUND_TOP,
      w: seg.w,
      h: WORLD.height - GROUND_TOP,
    })),
    platforms: PLATFORMS.map((p, i) => ({ ...p, id: `platform_${i}` })),
    hazards: HAZARDS.map((h) => ({ ...h })),
    movers: MOVER_DEFS.map((m) => ({ ...m })),
    pits: PITS.map((p) => ({ ...p })),
    vents: VENT_DEFS.map((v) => ({ ...v })),
    eruptions: [],
    coins: buildCoins(),
    fruits: buildFruits(),
    chest: { id: 'chest_1', x: 1385, y: 264, w: 40, h: 36, opened: false },
    checkpoints: CHECKPOINT_DEFS.map((c) => ({ id: c.id, x: c.x, y: GROUND_TOP, active: false })),
    enemies: buildEnemies(),
    barrier: { ...BARRIER_DEF, open: false },
    gate: { ...GATE_DEF, open: false },
    icicles: ROCKFALL_DEFS.map((r) => ({ ...r, x: r.x - 11, w: 22, h: 30, state: 'hang', timer: 0, vy: 0 })),
    bossTriggerX: BOSS_TRIGGER_X,
    crystalTotal: 0,
    starTotal: FRUIT_POSITIONS.length,
  };
}

// ------------------------------------------------------------------ 像素绘制辅助

function hash(n) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

const PAL = {
  skyTop: '#150a10',
  skyMid: '#2c1014',
  skyLow: '#5a1d16',
  horizon: '#8a2c1a',
  lava: '#ff6a2f',
  lavaMid: '#ff9a3f',
  lavaLight: '#ffd166',
  lavaHot: '#fff3c4',
  basalt: '#2a1a1e',
  basaltMid: '#3a2327',
  basaltLight: '#4d2f33',
  basaltEdge: '#1b1013',
  rock: '#3f2a2b',
  obsidian: '#211a2b',
  obsidianLight: '#3d3352',
  ember: '#3a201c',
  ash: '#c9a39a',
  gold: '#ffd166',
  rune: '#ffb347',
};

/** 喷口相位：0~1；返回 'idle' | 'warn' | 'erupt' 与强度 */
function ventPhase(vent, time) {
  const p = (((time + vent.offset) % vent.period) + vent.period) % vent.period / vent.period;
  if (p >= 0.34 && p < 0.58) return { state: 'erupt', k: (p - 0.34) / 0.24, p };
  if (p >= 0.2 && p < 0.34) return { state: 'warn', k: (p - 0.2) / 0.14, p };
  return { state: 'idle', k: 0, p };
}

/** 供碰撞检测使用：返回喷口当前是否处于伤害状态 */
export function ventActiveHeight(vent, time) {
  const vp = ventPhase(vent, time);
  if (vp.state !== 'erupt') return 0;
  // 喷发：先快速升起，再保持，最后回落
  const rise = Math.min(1, vp.k / 0.18);
  const fall = Math.min(1, (1 - vp.k) / 0.22);
  return 128 * Math.min(rise, fall);
}

// ------------------------------------------------------------------ 背景

export function drawVolcanoBackdrop(ctx, camX, time) {
  // 夜空分层
  ctx.fillStyle = PAL.skyTop;
  ctx.fillRect(0, 0, 960, 540);
  ctx.fillStyle = '#220d12';
  ctx.fillRect(0, 90, 960, 450);
  ctx.fillStyle = PAL.skyMid;
  ctx.fillRect(0, 190, 960, 350);
  ctx.fillStyle = PAL.skyLow;
  ctx.fillRect(0, 310, 960, 230);
  ctx.fillStyle = PAL.horizon;
  ctx.fillRect(0, 400, 960, 140);

  // 火山灰云带
  for (let i = 0; i < 6; i += 1) {
    const y = 70 + i * 26 + Math.sin(time * 0.4 + i) * 4;
    const off = ((camX * 0.05 + i * 180) % 1200 + 1200) % 1200 - 160;
    ctx.fillStyle = i % 2 ? 'rgba(60,26,26,0.55)' : 'rgba(40,18,22,0.6)';
    ctx.fillRect(Math.round(off), Math.round(y), 420, 16);
    ctx.fillRect(Math.round(off + 60), Math.round(y - 8), 300, 10);
  }

  // 远处火山群（视差 0.1）
  const farOff = camX * 0.1;
  for (let i = 0; i < 7; i += 1) {
    const bx = ((i * 300 - farOff) % 2100 + 2100) % 2100 - 260;
    const h = 170 + hash(i + 3) * 110;
    const w = 260 + hash(i + 9) * 120;
    ctx.fillStyle = i % 2 ? '#3a1718' : '#33141a';
    ctx.beginPath();
    ctx.moveTo(bx - w / 2, 470);
    ctx.lineTo(bx - w * 0.12, 470 - h);
    ctx.lineTo(bx + w * 0.12, 470 - h);
    ctx.lineTo(bx + w / 2, 470);
    ctx.closePath();
    ctx.fill();
    // 火山口熔光
    const glow = 0.55 + 0.25 * Math.sin(time * 1.3 + i);
    ctx.fillStyle = `rgba(255,140,60,${0.45 + glow * 0.3})`;
    ctx.fillRect(Math.round(bx - w * 0.12), Math.round(470 - h - 2), Math.round(w * 0.24), 5);
    ctx.fillStyle = '#ff8a4c';
    ctx.fillRect(Math.round(bx - w * 0.04), Math.round(470 - h - 8), 4, 8);
    // 熔岩流
    ctx.fillStyle = 'rgba(255,106,47,0.55)';
    ctx.fillRect(Math.round(bx - w * 0.1), Math.round(470 - h + 6), 4, Math.round(h * 0.34));
    ctx.fillRect(Math.round(bx - w * 0.16), Math.round(470 - h * 0.58), 4, Math.round(h * 0.3));
  }

  // 主火山（视差 0.22，位于画面中右）
  const mainX = 700 - (camX * 0.22) % 1600;
  for (let k = 0; k < 2; k += 1) {
    const mx = mainX - k * 1600;
    drawMainVolcano(ctx, mx, 474, time);
  }

  // 中景玄武岩柱（视差 0.36）
  const midOff = camX * 0.36;
  for (let i = 0; i < 16; i += 1) {
    const bx = ((i * 150 - midOff) % 2400 + 2400) % 2400 - 140;
    const h = 60 + hash(i + 21) * 110;
    const w = 26 + hash(i + 31) * 22;
    ctx.fillStyle = i % 2 ? '#2b1318' : '#33171b';
    ctx.fillRect(Math.round(bx - w / 2), Math.round(470 - h), Math.round(w), Math.round(h));
    ctx.fillStyle = 'rgba(255,120,60,0.16)';
    ctx.fillRect(Math.round(bx - w / 2), Math.round(470 - h), 3, Math.round(h));
  }
}

function drawMainVolcano(ctx, x, baseY, time) {
  // 山体
  ctx.fillStyle = '#2a1015';
  ctx.beginPath();
  ctx.moveTo(x - 330, baseY);
  ctx.lineTo(x - 96, baseY - 300);
  ctx.lineTo(x - 58, baseY - 330);
  ctx.lineTo(x + 58, baseY - 330);
  ctx.lineTo(x + 96, baseY - 300);
  ctx.lineTo(x + 330, baseY);
  ctx.closePath();
  ctx.fill();
  // 山体受光面
  ctx.fillStyle = 'rgba(120,40,28,0.5)';
  ctx.beginPath();
  ctx.moveTo(x + 58, baseY - 330);
  ctx.lineTo(x + 330, baseY);
  ctx.lineTo(x + 120, baseY);
  ctx.closePath();
  ctx.fill();
  // 火山口熔岩
  const pulse = 0.6 + 0.3 * Math.sin(time * 1.6);
  ctx.fillStyle = '#ff6a2f';
  ctx.fillRect(x - 58, baseY - 334, 116, 10);
  ctx.fillStyle = '#ffb347';
  ctx.fillRect(x - 40, baseY - 336, 80, 6);
  ctx.fillStyle = `rgba(255,220,140,${0.5 + pulse * 0.4})`;
  ctx.fillRect(x - 22, baseY - 338, 44, 4);
  // 熔岩瀑布（两条）
  const flow = (time * 26) % 22;
  for (const [fx, len] of [[x - 16, 120], [x + 26, 86]]) {
    ctx.fillStyle = 'rgba(255,106,47,0.85)';
    ctx.fillRect(fx, baseY - 330, 7, len);
    ctx.fillStyle = '#ffd166';
    for (let y = 0; y < len; y += 22) {
      const yy = baseY - 330 + ((y + flow) % len);
      ctx.fillRect(fx + 2, Math.round(yy), 3, 5);
    }
  }
  // 烟柱
  for (let i = 0; i < 9; i += 1) {
    const k = ((time * 0.14 + i * 0.13) % 1);
    const sy = baseY - 350 - k * 190;
    const sx = x + Math.sin(k * 5 + i * 1.7) * (16 + k * 60) + k * 40;
    const r = 12 + k * 30;
    ctx.fillStyle = `rgba(46,22,24,${(1 - k) * 0.6})`;
    ctx.beginPath();
    ctx.arc(Math.round(sx), Math.round(sy), r, 0, Math.PI * 2);
    ctx.fill();
  }
  // 火山口上方的红光
  const g = ctx.createRadialGradient(x, baseY - 340, 6, x, baseY - 340, 150);
  g.addColorStop(0, `rgba(255,150,70,${0.3 * pulse + 0.14})`);
  g.addColorStop(1, 'rgba(255,110,50,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - 160, baseY - 500, 320, 320);
}

export function drawVolcanoForeground(ctx, camX, time) {
  // 前景玄武岩尖刺（视差 1.1，只在画面底部与边缘点缀）
  const off = camX * 1.1;
  for (let i = 0; i < 12; i += 1) {
    const bx = ((i * 190 - off) % 2280 + 2280) % 2280 - 120;
    const corner = bx < 150 || bx > 810;
    const h = corner ? 34 + hash(i + 7) * 24 : 12 + hash(i + 7) * 10;
    const w = corner ? 50 + hash(i + 17) * 22 : 28 + hash(i + 17) * 10;
    ctx.fillStyle = '#170c10';
    ctx.beginPath();
    ctx.moveTo(bx - w / 2, 540);
    ctx.lineTo(bx - w * 0.2, 540 - h);
    ctx.lineTo(bx + w * 0.12, 540 - h * 0.7);
    ctx.lineTo(bx + w / 2, 540);
    ctx.closePath();
    ctx.fill();
    if (corner) {
      ctx.fillStyle = 'rgba(255,120,60,0.5)';
      ctx.fillRect(Math.round(bx - w * 0.1), Math.round(540 - h * 0.72), 3, Math.round(h * 0.34));
    }
  }
  // 向上升腾的火星（世界层）
  for (let i = 0; i < 20; i += 1) {
    const sx = ((hash(i + 201) * 1040 - camX * 1.04 + Math.sin(time * 0.7 + i) * 18) % 1000 + 1000) % 1000 - 20;
    const sy = 540 - ((time * (40 + hash(i + 211) * 44) + hash(i + 221) * 560) % 600);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,224,138,0.9)' : 'rgba(255,140,70,0.7)';
    const s = i % 4 === 0 ? 4 : 2;
    ctx.fillRect(Math.round(sx), Math.round(sy), s, s);
  }
}

/** 屏幕空间飘浮的火星与火山灰。 */
export function drawVolcanoAtmosphere(ctx, time) {
  for (let i = 0; i < 28; i += 1) {
    const sx = (hash(i + 301) * 980 + Math.sin(time * 0.5 + i * 1.7) * 34 + 960) % 960;
    const sy = 540 - ((time * (26 + hash(i + 311) * 40) + hash(i + 321) * 560) % 580);
    const a = 0.22 + 0.4 * hash(i + 331);
    ctx.fillStyle = i % 4 === 0 ? `rgba(255,226,150,${a})` : `rgba(255,132,70,${a * 0.9})`;
    const s = i % 5 === 0 ? 3 : 2;
    ctx.fillRect(Math.round(sx), Math.round(sy), s, s);
  }
  // 底部熔光
  const glow = ctx.createLinearGradient(0, 420, 0, 540);
  glow.addColorStop(0, 'rgba(255,110,50,0)');
  glow.addColorStop(1, 'rgba(255,110,50,0.12)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 420, 960, 120);
}

// ------------------------------------------------------------------ 地形

function drawGroundSegment(ctx, seg, time) {
  const x = seg.x;
  const w = seg.w;
  // 玄武岩主体
  ctx.fillStyle = PAL.basalt;
  ctx.fillRect(x, GROUND_TOP, w, 540 - GROUND_TOP);
  ctx.fillStyle = PAL.basaltMid;
  ctx.fillRect(x, GROUND_TOP + 14, w, 28);
  ctx.fillStyle = PAL.basaltEdge;
  ctx.fillRect(x, GROUND_TOP + 42, w, 30);
  // 顶面受光与熔光描边
  ctx.fillStyle = PAL.basaltLight;
  ctx.fillRect(x, GROUND_TOP, w, 8);
  ctx.fillStyle = '#ff8a4c';
  ctx.fillRect(x, GROUND_TOP, w, 2);
  // 岩石分块与熔岩裂纹
  const cols = Math.max(1, Math.floor(w / 64));
  for (let i = 0; i < cols; i += 1) {
    const cx = x + i * 64;
    ctx.fillStyle = 'rgba(15,8,10,0.4)';
    ctx.fillRect(cx, GROUND_TOP + 8, 2, 44);
    if (hash(i * 3.7 + x * 0.01) > 0.45) {
      const gx = cx + 14 + hash(i + x) * 26;
      const glow = 0.55 + 0.35 * Math.sin(time * 2 + i + x * 0.02);
      ctx.fillStyle = `rgba(255,120,56,${glow})`;
      ctx.fillRect(Math.round(gx), GROUND_TOP + 12, 4, 16);
      ctx.fillRect(Math.round(gx) + 3, GROUND_TOP + 26, 10, 3);
      ctx.fillRect(Math.round(gx) + 10, GROUND_TOP + 29, 3, 9);
      ctx.fillStyle = 'rgba(255,214,120,0.7)';
      ctx.fillRect(Math.round(gx) + 1, GROUND_TOP + 14, 2, 8);
    }
  }
}

function drawPlatform(ctx, p) {
  const x = p.x;
  const y = p.y;
  const w = p.w;
  if (p.style === 'obsidian') {
    ctx.fillStyle = PAL.obsidian;
    ctx.fillRect(x, y, w, 18);
    ctx.fillStyle = PAL.obsidianLight;
    ctx.fillRect(x, y, w, 4);
    ctx.fillStyle = '#7b5fd0';
    ctx.fillRect(x, y, w, 2);
    ctx.fillStyle = 'rgba(123,95,208,0.35)';
    for (let i = 0; i < 3; i += 1) ctx.fillRect(x + 14 + i * 34, y + 8, 12, 2);
    ctx.fillStyle = '#120d18';
    ctx.fillRect(x + 4, y + 18, 10, 8);
    ctx.fillRect(x + w - 14, y + 18, 10, 8);
    return;
  }
  if (p.style === 'ember') {
    ctx.fillStyle = PAL.ember;
    ctx.fillRect(x, y, w, 18);
    ctx.fillStyle = '#6a3a2c';
    ctx.fillRect(x, y, w, 5);
    ctx.fillStyle = PAL.lava;
    ctx.fillRect(x, y, w, 2);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(x + 8, y + 8, 16, 3);
    ctx.fillRect(x + w * 0.5, y + 10, 22, 3);
    ctx.fillRect(x + w - 30, y + 7, 12, 3);
    ctx.fillStyle = '#1c100f';
    ctx.fillRect(x + 6, y + 18, 10, 8);
    ctx.fillRect(x + w - 16, y + 18, 10, 8);
    return;
  }
  // rock
  ctx.fillStyle = PAL.rock;
  ctx.fillRect(x, y, w, 18);
  ctx.fillStyle = '#5a3a38';
  ctx.fillRect(x, y, w, 5);
  ctx.fillStyle = '#ff9a4c';
  ctx.fillRect(x, y, w, 2);
  ctx.fillStyle = '#2a1919';
  for (let i = 0; i < Math.floor(w / 24); i += 1) ctx.fillRect(x + 10 + i * 24, y + 6, 12, 3);
  ctx.fillStyle = '#221414';
  ctx.fillRect(x + 6, y + 18, 10, 8);
  ctx.fillRect(x + w - 16, y + 18, 10, 8);
}

function drawLavaSpike(ctx, spike, time) {
  const x = spike.x;
  const w = spike.w;
  const baseY = spike.y + spike.h;
  const pulse = 0.6 + 0.4 * Math.sin(time * 4 + x * 0.05);
  const n = 4;
  for (let i = 0; i < n; i += 1) {
    const cx = x + (w / (n * 2)) * (i * 2 + 1);
    const h = spike.h - (i % 2) * 5;
    ctx.fillStyle = '#2a181a';
    ctx.beginPath();
    ctx.moveTo(cx - w / (n * 2), baseY);
    ctx.lineTo(cx, baseY - h);
    ctx.lineTo(cx + w / (n * 2), baseY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = `rgba(255,140,70,${0.55 + pulse * 0.35})`;
    ctx.beginPath();
    ctx.moveTo(cx - 3, baseY - 4);
    ctx.lineTo(cx, baseY - h + 2);
    ctx.lineTo(cx + 3, baseY - 4);
    ctx.closePath();
    ctx.fill();
  }
}

function drawLavaPool(ctx, pit, time) {
  // 池底与熔岩液面
  ctx.fillStyle = '#1c0b0d';
  ctx.fillRect(pit.x, GROUND_TOP - 4, pit.w, 540 - GROUND_TOP + 8);
  const top = 496;
  const wave = (i) => Math.sin(time * 3 + i * 1.3 + pit.x * 0.05) * 3;
  ctx.fillStyle = PAL.lava;
  ctx.fillRect(pit.x, top, pit.w, 540 - top);
  ctx.fillStyle = PAL.lavaMid;
  for (let i = 0; i < 9; i += 1) {
    const wx = pit.x + i * (pit.w / 9);
    ctx.fillRect(Math.round(wx), Math.round(top + wave(i)), Math.ceil(pit.w / 9) + 1, 6);
  }
  ctx.fillStyle = PAL.lavaLight;
  for (let i = 0; i < 6; i += 1) {
    const bx = pit.x + 12 + ((i * 37 + time * 22) % (pit.w - 30));
    ctx.fillRect(Math.round(bx), Math.round(top + 8 + Math.sin(time * 5 + i) * 2), 10, 3);
  }
  // 熔光上涌
  const g = ctx.createLinearGradient(0, top - 40, 0, top + 10);
  g.addColorStop(0, 'rgba(255,120,56,0)');
  g.addColorStop(1, 'rgba(255,130,60,0.34)');
  ctx.fillStyle = g;
  ctx.fillRect(pit.x - 4, top - 40, pit.w + 8, 50);
  // 气泡
  for (let i = 0; i < 3; i += 1) {
    const k = (time * 0.7 + i * 0.37) % 1;
    const bx = pit.x + 24 + i * (pit.w - 48) * 0.5 + Math.sin(time * 2 + i) * 6;
    ctx.fillStyle = `rgba(255,220,140,${(1 - k) * 0.8})`;
    ctx.fillRect(Math.round(bx), Math.round(top - k * 16), 4, 4);
  }
}

function drawVent(ctx, vent, time) {
  const cx = vent.x + vent.w / 2;
  const vp = ventPhase(vent, time);
  // 火山口基座
  ctx.fillStyle = '#3a2224';
  ctx.fillRect(vent.x - 6, GROUND_TOP - 6, vent.w + 12, 6);
  ctx.fillStyle = '#1b0f11';
  ctx.fillRect(vent.x, GROUND_TOP - 4, vent.w, 4);
  if (vp.state === 'idle') {
    ctx.fillStyle = 'rgba(255,120,56,0.5)';
    ctx.fillRect(vent.x + 6, GROUND_TOP - 4, vent.w - 12, 2);
    return;
  }
  // 预警：裂缝泛红 + 上升火星
  const glow = vp.state === 'warn' ? 0.4 + vp.k * 0.6 : 1;
  ctx.fillStyle = `rgba(255,150,70,${0.35 * glow})`;
  ctx.beginPath();
  ctx.ellipse(cx, GROUND_TOP - 4, vent.w * 0.9 * glow, 16 * glow, 0, 0, Math.PI * 2);
  ctx.fill();
  if (vp.state === 'warn') {
    for (let i = 0; i < 5; i += 1) {
      const k = (time * 3 + i * 0.21) % 1;
      ctx.fillStyle = `rgba(255,210,120,${(1 - k) * 0.9})`;
      ctx.fillRect(Math.round(cx + Math.sin(i * 2.3 + time * 6) * 10), Math.round(GROUND_TOP - 8 - k * 26), 3, 3);
    }
    return;
  }
  const h = ventActiveHeight(vent, time);
  if (h <= 2) return;
  // 烈焰柱：外焰 → 焰心
  const fl = Math.sin(time * 30 + cx) * 4;
  ctx.fillStyle = 'rgba(255,106,47,0.92)';
  ctx.beginPath();
  ctx.moveTo(vent.x - 2, GROUND_TOP);
  ctx.lineTo(cx - 12 + fl, GROUND_TOP - h * 0.62);
  ctx.lineTo(cx + fl * 0.6, GROUND_TOP - h);
  ctx.lineTo(cx + 12 + fl, GROUND_TOP - h * 0.6);
  ctx.lineTo(vent.x + vent.w + 2, GROUND_TOP);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.moveTo(vent.x + 5, GROUND_TOP);
  ctx.lineTo(cx - 6 + fl * 0.6, GROUND_TOP - h * 0.56);
  ctx.lineTo(cx + fl * 0.4, GROUND_TOP - h * 0.84);
  ctx.lineTo(cx + 6 + fl * 0.6, GROUND_TOP - h * 0.54);
  ctx.lineTo(vent.x + vent.w - 5, GROUND_TOP);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(Math.round(cx - 4), Math.round(GROUND_TOP - h * 0.5), 8, Math.max(2, Math.round(h * 0.46)));
}

/** 落石（复用 icicles 的状态机） */
function drawRockfall(ctx, rock, time) {
  if (rock.state === 'gone') return;
  const cx = rock.x + rock.w / 2;
  const shake = rock.state === 'warn' ? Math.sin(time * 60) * 2 : 0;
  const x = Math.round(rock.x + shake);
  const y = Math.round(rock.y);
  const w = rock.w;
  const h = rock.h;
  if (rock.state === 'hang' || rock.state === 'warn') {
    // 顶部岩锥
    ctx.fillStyle = '#1b0f12';
    ctx.fillRect(cx - 16, 0, 32, 18);
  }
  ctx.fillStyle = '#3a2326';
  ctx.beginPath();
  ctx.moveTo(x + 2, y);
  ctx.lineTo(x + w - 2, y);
  ctx.lineTo(x + w, y + h * 0.6);
  ctx.lineTo(x + w * 0.62, y + h);
  ctx.lineTo(x + w * 0.34, y + h);
  ctx.lineTo(x, y + h * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5a3638';
  ctx.fillRect(x + 4, y + 3, w - 10, 4);
  const glow = rock.state === 'warn' ? 0.6 + 0.4 * Math.sin(time * 30) : 0.8;
  ctx.fillStyle = `rgba(255,130,60,${glow})`;
  ctx.fillRect(x + w * 0.4, y + h * 0.24, 3, h * 0.5);
  ctx.fillRect(x + w * 0.25, y + h * 0.5, w * 0.4, 3);
  if (rock.state === 'fall') {
    ctx.fillStyle = 'rgba(255,120,56,0.45)';
    ctx.fillRect(x + 4, y - 18, w - 8, 18);
  }
}

function drawEruption(ctx, e, time) {
  const cx = e.x;
  if (e.state === 'warn') {
    const k = 1 - Math.max(0, e.timer) / e.warnTime;
    ctx.fillStyle = `rgba(255,120,56,${0.35 + k * 0.45})`;
    ctx.beginPath();
    ctx.ellipse(cx, GROUND_TOP, 26 + k * 10, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(Math.round(cx - 14 - k * 8), GROUND_TOP - 1, Math.round(28 + k * 16), 2);
    for (let i = 0; i < 4; i += 1) {
      const kk = (time * 4 + i * 0.25) % 1;
      ctx.fillStyle = `rgba(255,214,120,${(1 - kk) * 0.9})`;
      ctx.fillRect(Math.round(cx + Math.sin(i * 2 + time * 8) * 14), Math.round(GROUND_TOP - 6 - kk * 34), 3, 3);
    }
    return;
  }
  if (e.state !== 'burst') return;
  const k = 1 - Math.max(0, e.timer) / e.burstTime;
  const h = 168 * Math.min(1, k / 0.16) * Math.min(1, (1 - k) / 0.24);
  const fl = Math.sin(time * 32 + cx) * 5;
  ctx.fillStyle = 'rgba(255,106,47,0.94)';
  ctx.beginPath();
  ctx.moveTo(cx - 24, GROUND_TOP + 2);
  ctx.lineTo(cx - 14 + fl, GROUND_TOP - h * 0.6);
  ctx.lineTo(cx + fl * 0.5, GROUND_TOP - h);
  ctx.lineTo(cx + 14 + fl, GROUND_TOP - h * 0.58);
  ctx.lineTo(cx + 24, GROUND_TOP + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.moveTo(cx - 13, GROUND_TOP);
  ctx.lineTo(cx - 7 + fl * 0.5, GROUND_TOP - h * 0.54);
  ctx.lineTo(cx + fl * 0.3, GROUND_TOP - h * 0.86);
  ctx.lineTo(cx + 7 + fl * 0.5, GROUND_TOP - h * 0.52);
  ctx.lineTo(cx + 13, GROUND_TOP);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(Math.round(cx - 5), Math.round(GROUND_TOP - h * 0.52), 10, Math.max(2, Math.round(h * 0.46)));
}

export function drawVolcanoTerrain(ctx, level, time) {
  // 熔岩裂谷
  for (const pit of level.pits) {
    const lava = (level.hazards || []).find((h) => h.kind === 'lava' && Math.abs(h.x - pit.x) < 40);
    if (lava) drawLavaPool(ctx, pit, time);
    else {
      ctx.fillStyle = '#0d0608';
      ctx.fillRect(pit.x, GROUND_TOP - 4, pit.w, 540 - GROUND_TOP + 8);
    }
  }
  for (const solid of level.solids) {
    if (solid.kind === 'ground') drawGroundSegment(ctx, solid, time);
  }
  for (const plat of level.platforms) { if (!plat.camp) drawPlatform(ctx, plat); }
  for (const hazard of level.hazards) {
    if (hazard.kind === 'lava') continue;
    drawLavaSpike(ctx, hazard, time);
  }
  // 地脉喷口
  for (const vent of level.vents || []) drawVent(ctx, vent, time);
  // 地脉喷发（Boss 技能）
  for (const e of level.eruptions || []) drawEruption(ctx, e, time);
  // 顶部落石
  for (const rock of level.icicles || []) drawRockfall(ctx, rock, time);

  // 场景装饰：玄武岩小石堆与余烬草
  for (let i = 0; i < 20; i += 1) {
    const dx = 150 + i * 296 + hash(i + 11) * 90;
    const seg = level.solids.find((s) => s.kind === 'ground' && dx > s.x + 30 && dx < s.x + s.w - 40);
    if (!seg) continue;
    if ((level.vents || []).some((v) => Math.abs(v.x + v.w / 2 - dx) < 40)) continue;
    const h = 8 + hash(i + 5) * 10;
    ctx.fillStyle = '#1f1215';
    ctx.beginPath();
    ctx.moveTo(dx - 16, GROUND_TOP);
    ctx.lineTo(dx - 4, GROUND_TOP - h);
    ctx.lineTo(dx + 10, GROUND_TOP - h * 0.6);
    ctx.lineTo(dx + 18, GROUND_TOP);
    ctx.closePath();
    ctx.fill();
    if (i % 4 === 0) {
      ctx.fillStyle = palGlow(i, time);
      ctx.fillRect(dx + 24, GROUND_TOP - 14, 3, 14);
      ctx.fillRect(dx + 28, GROUND_TOP - 9, 3, 9);
    }
  }
}

function palGlow(i, time) {
  const a = 0.55 + 0.3 * Math.sin(time * 2.4 + i);
  return `rgba(255,140,70,${a})`;
}

// ------------------------------------------------------------------ 机关与物件

export function drawVolcanoCheckpoint(ctx, cp, time) {
  const x = cp.x;
  const baseY = cp.y;
  const active = cp.active;
  // 基座
  ctx.fillStyle = 'rgba(10,5,6,0.4)';
  ctx.fillRect(x - 22, baseY - 4, 44, 6);
  ctx.fillStyle = '#2a181b';
  ctx.fillRect(x - 14, baseY - 16, 28, 16);
  ctx.fillStyle = '#3d2427';
  ctx.fillRect(x - 9, baseY - 34, 18, 18);
  ctx.fillStyle = '#1a0f11';
  ctx.fillRect(x - 11, baseY - 38, 22, 5);
  ctx.fillStyle = '#5a3639';
  ctx.fillRect(x - 9, baseY - 34, 4, 15);
  // 火盆
  ctx.fillStyle = active ? '#ffe58a' : '#7a4a3a';
  ctx.fillRect(x - 8, baseY - 42, 16, 4);
  const bob = Math.sin(time * 6 + x * 0.1) * 1.5;
  if (active) {
    const g = ctx.createRadialGradient(x, baseY - 54, 3, x, baseY - 54, 34);
    g.addColorStop(0, 'rgba(255,190,90,0.35)');
    g.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 36, baseY - 90, 72, 72);
    ctx.fillStyle = '#ff6a2f';
    ctx.beginPath();
    ctx.moveTo(x - 8, baseY - 42);
    ctx.lineTo(x - 4 + bob, baseY - 58);
    ctx.lineTo(x + bob * 0.5, baseY - 72);
    ctx.lineTo(x + 4 + bob, baseY - 56);
    ctx.lineTo(x + 8, baseY - 42);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(x - 4, baseY - 42);
    ctx.lineTo(x + bob * 0.4, baseY - 58);
    ctx.lineTo(x + 4, baseY - 42);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.fillRect(x - 2, baseY - 49, 4, 7);
  } else {
    ctx.fillStyle = '#6a3a2c';
    ctx.fillRect(x - 3, baseY - 48, 6, 6);
  }
}

export function drawVolcanoGate(ctx, gate, open, time) {
  const left = gate.x;
  const w = gate.w;
  const baseY = GROUND_TOP;
  // 两侧火山岩门柱
  for (const px of [left, left + w - 26]) {
    ctx.fillStyle = '#241417';
    ctx.fillRect(px, baseY - 150, 26, 150);
    ctx.fillStyle = '#3d2427';
    ctx.fillRect(px + 3, baseY - 150, 8, 150);
    ctx.fillStyle = '#ff8a4c';
    ctx.fillRect(px, baseY - 150, 26, 4);
    ctx.fillStyle = open ? '#7fe3ff' : '#ff6a2f';
    ctx.fillRect(px + 10, baseY - 120, 6, 18);
    ctx.fillRect(px + 10, baseY - 86, 6, 12);
  }
  // 顶部拱梁
  ctx.fillStyle = '#2a181b';
  ctx.fillRect(left + 26, baseY - 150, w - 52, 16);
  ctx.fillStyle = '#3d2427';
  ctx.fillRect(left + 26, baseY - 150, w - 52, 4);
  // 门内光幕
  const pulse = 0.5 + 0.3 * Math.sin(time * 3);
  if (open) {
    const g = ctx.createLinearGradient(0, baseY - 140, 0, baseY);
    g.addColorStop(0, `rgba(127,227,255,${0.1 + pulse * 0.12})`);
    g.addColorStop(1, 'rgba(255,214,120,0.34)');
    ctx.fillStyle = g;
    ctx.fillRect(left + 26, baseY - 134, w - 52, 134);
    ctx.fillStyle = `rgba(255,230,160,${0.5 + pulse * 0.3})`;
    ctx.fillRect(left + 40, baseY - 10, w - 80, 6);
  } else {
    ctx.fillStyle = 'rgba(255,106,47,0.5)';
    ctx.fillRect(left + 26, baseY - 134, w - 52, 134);
    ctx.fillStyle = 'rgba(255,214,120,0.5)';
    for (let i = 0; i < 3; i += 1) {
      const yy = baseY - 110 + ((time * 40 + i * 44) % 120);
      ctx.fillRect(left + 34 + i * 22, Math.round(yy), 4, 16);
    }
  }
}

export function drawVolcanoBarrier(ctx, barrier, time) {
  if (!barrier || barrier.open) return;
  const x = barrier.x;
  const w = barrier.width;
  const top = barrier.top;
  const bottom = GROUND_TOP;
  // 熔岩屏障光幕
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, 'rgba(255,150,70,0.12)');
  g.addColorStop(0.5, 'rgba(255,106,47,0.4)');
  g.addColorStop(1, 'rgba(255,200,110,0.62)');
  ctx.fillStyle = g;
  ctx.fillRect(x, top, w, bottom - top);
  // 两侧石柱
  ctx.fillStyle = '#241417';
  ctx.fillRect(x - 12, top, 12, bottom - top);
  ctx.fillRect(x + w, top, 12, bottom - top);
  ctx.fillStyle = '#ff8a4c';
  ctx.fillRect(x - 12, top, 12, 5);
  ctx.fillRect(x + w, top, 12, 5);
  // 升腾的火舌
  for (let i = 0; i < 7; i += 1) {
    const k = (time * 1.5 + i * 0.143) % 1;
    const fy = bottom - k * (bottom - top);
    const fh = 22 + Math.sin(time * 5 + i) * 6;
    const fx = x + 4 + hash(i + 5) * (w - 12);
    ctx.fillStyle = `rgba(255,${130 + Math.floor(k * 70)},70,${(1 - k) * 0.85})`;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx - 6, fy + fh);
    ctx.lineTo(fx + 6, fy + fh);
    ctx.closePath();
    ctx.fill();
  }
  // 符文亮点
  const pulse = 0.5 + 0.5 * Math.sin(time * 4);
  ctx.fillStyle = `rgba(255,240,190,${0.5 + pulse * 0.4})`;
  ctx.fillRect(x + w / 2 - 3, top + 40, 6, 6);
  ctx.fillRect(x + w / 2 - 3, (top + bottom) / 2, 6, 6);
  ctx.fillRect(x + w / 2 - 3, bottom - 60, 6, 6);
}

/** 滚动熔岩巨石 */
export function drawMagmaBoulder(ctx, mover, time) {
  const cx = mover.x + mover.w / 2;
  const cy = mover.y + mover.h / 2;
  const r = mover.w / 2;
  const pulse = 0.7 + 0.3 * Math.sin(time * 8 + mover.x * 0.1);
  ctx.fillStyle = 'rgba(255,120,56,0.16)';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a181a';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(255,120,56,${pulse})`;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  for (let i = 0; i < 3; i += 1) {
    const a = time * 5 + i * 2.1 + mover.x * 0.02;
    ctx.fillRect(Math.round(cx + Math.cos(a) * (r - 10)), Math.round(cy + Math.sin(a) * (r - 10)), 5, 5);
  }
  ctx.fillStyle = '#3a2326';
  ctx.fillRect(Math.round(cx - r), Math.round(cy - r * 0.6), 6, 8);
  ctx.fillRect(Math.round(cx + r - 8), Math.round(cy - r * 0.2), 7, 9);
  // 拖尾火星
  const back = mover.dir > 0 ? -1 : 1;
  ctx.fillStyle = 'rgba(255,200,110,0.7)';
  ctx.fillRect(Math.round(cx + back * (r + 4 + (time * 40) % 10)), Math.round(cy - 2), 3, 3);
}

/** 熔岩弹（敌方弹幕）：外层熔岩橙红，内芯亮黄，拖尾火星。 */
export function drawLavaOrb(ctx, shard, time) {
  const x = shard.x;
  const y = shard.y;
  const pulse = 1 + Math.sin(time * 24 + x * 0.07) * 0.12;
  // 拖尾
  const speed = Math.hypot(shard.vx, shard.vy) || 1;
  const bx = x - (shard.vx / speed) * 12;
  const by = y - (shard.vy / speed) * 12;
  ctx.fillStyle = 'rgba(255,106,47,0.45)';
  ctx.beginPath();
  ctx.arc(bx, by, 7 * pulse, 0, Math.PI * 2);
  ctx.fill();
  // 光晕
  const g = ctx.createRadialGradient(x, y, 2, x, y, 18);
  g.addColorStop(0, 'rgba(255,214,120,0.6)');
  g.addColorStop(1, 'rgba(255,106,47,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - 20, y - 20, 40, 40);
  // 核心
  ctx.fillStyle = '#c9421c';
  ctx.beginPath();
  ctx.arc(x, y, 8 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff6a2f';
  ctx.beginPath();
  ctx.arc(x, y, 6.4 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(x + Math.sin(time * 22) * 1.2, y - 0.5, 4 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.fillRect(Math.round(x - 1.5), Math.round(y - 1.5), 3, 3);
  // 跳动火星
  for (let i = 0; i < 2; i += 1) {
    const a = time * 14 + i * 2.4 + x * 0.03;
    ctx.fillStyle = i % 2 ? '#ffd166' : '#ff9a3f';
    ctx.fillRect(Math.round(x + Math.cos(a) * 11), Math.round(y + Math.sin(a * 1.3) * 9), 2, 2);
  }
}

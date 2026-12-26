// 苍穹之境「云海圣境」：第四章关卡数据、气流 / 云台机制与原创像素美术（全部 Canvas 2D 实时绘制）。
// 与森林 / 冰洞 / 火山共用同一套物理、战斗、收集框架，通过关卡状态里的专属字段实现差异化：
//   - 浮空岛（solids，岛与岛之间是云海裂谷，坠入会扣 1 点生命并回到最近检查点）
//   - 上升气流（updrafts：进入后持续获得升力，可乘气流腾空或借势滑翔）
//   - 移动云台（platforms 中带 move 的云台：水平 / 垂直往返，并会带着站在上面的角色移动）
//   - 天空小怪「风灵」（gale，远程风刃）、「雷云」（storm，预警后劈下闪电）
//   - 终盘 Boss「苍穹巨鹏」（variant:'sky'，俯冲 / 羽刃 / 飓风冲锋 / 雷击 / 旋风 五招循环）
//   - 专属收集物「风之羽」（feathers ×3，藏在高处与气流旁）
// 三段节奏：云海（适应气流与浮空岛）→ 漂浮群岛（云台 + 精英怪）→ 苍穹遗迹（Boss 战 → 天穹屏障 → 天空圣境之门）。

import { WORLD } from '../config.js';
import { GROUND_TOP } from './ForestLevel.js';

export const SKY_WORLD_WIDTH = 6400;

export const SKY_REGIONS = Object.freeze([
  { id: 'cloudsea', name: '云海', en: 'CLOUDSEA', desc: '跳上浮空岛，乘着上升气流腾空；风灵与雷云守着云海的入口', start: 0, end: 1900 },
  { id: 'isles', name: '漂浮群岛', en: 'FLOATING ISLES', desc: '跟着移动云台穿过裂谷，气流与滑翔能带你摸到高处的风之羽', start: 1900, end: 4100 },
  { id: 'ruins', name: '苍穹遗迹', en: 'CELESTIAL RUINS', desc: '踏入遗迹迎战苍穹巨鹏：俯冲、羽刃、飓风冲锋、雷击与旋风', start: 4100, end: SKY_WORLD_WIDTH },
]);

export function getSkyRegionIndex(x) {
  if (x < 1900) return 0;
  if (x < 4100) return 1;
  return 2;
}

// ------------------------------------------------------------------ 地图数据

// 浮空岛：每段都是一块独立的岛，岛与岛之间是云海裂谷（宽度 150~260，可跳跃 / 气流 / 云台通过）
const ISLANDS = [
  { x: 0, w: 800 },
  { x: 950, w: 560 },
  { x: 1690, w: 700 },
  { x: 2590, w: 640 },
  { x: 3440, w: 660 },
  { x: 4360, w: 2040 },
];

const PLATFORM_DEFS = [
  // 云海
  { x: 300, y: 372, w: 110, style: 'cloud' },
  { x: 470, y: 292, w: 110, style: 'cloud' },
  { x: 1060, y: 340, w: 120, style: 'cloud' },
  { x: 1330, y: 280, w: 110, style: 'ruin' },
  // 漂浮群岛
  { x: 1760, y: 340, w: 120, style: 'ruin' },
  { x: 2000, y: 300, w: 120, style: 'cloud' },
  { x: 2660, y: 290, w: 130, style: 'ruin' },
  { x: 2980, y: 356, w: 120, style: 'cloud' },
  { x: 3480, y: 336, w: 120, style: 'ruin' },
  { x: 3700, y: 270, w: 120, style: 'cloud' },
  { x: 3900, y: 320, w: 110, style: 'ruin' },
  // 苍穹遗迹（含竞技场内高台，可躲开俯冲冲击与旋风）
  { x: 4580, y: 356, w: 110, style: 'ruin' },
  { x: 4860, y: 320, w: 110, style: 'ruin' },
  { x: 5080, y: 356, w: 110, style: 'ruin' },
  { x: 5560, y: 330, w: 120, style: 'ruin' },
  { x: 5820, y: 290, w: 130, style: 'cloud' },
  { x: 6060, y: 340, w: 110, style: 'ruin' },
  // 移动云台：水平 / 垂直往返，会把站在上面的角色一起带走
  { x: 812, y: 384, w: 96, h: 16, style: 'cloud', move: { axis: 'x', min: 806, max: 950, speed: 58 } },
  { x: 3080, y: 340, w: 92, h: 16, style: 'cloud', move: { axis: 'y', min: 252, max: 372, speed: 42 } },
  { x: 2404, y: 384, w: 96, h: 16, style: 'cloud', move: { axis: 'x', min: 2402, max: 2496, speed: 66 } },
];

// 上升气流：顶部到云海高度的垂直气柱，进入后获得升力（按 worldTime 抖动相位用于粒子）
const UPDRAFT_DEFS = [
  { id: 'updraft_1', x: 600, w: 86, top: 128, bottom: GROUND_TOP, phase: 0.0 },
  { id: 'updraft_2', x: 1554, w: 92, top: 120, bottom: 560, phase: 1.3 },
  { id: 'updraft_3', x: 3270, w: 92, top: 116, bottom: 560, phase: 2.4 },
  { id: 'updraft_4', x: 4114, w: 116, top: 108, bottom: 560, phase: 3.7 },
];

const CHECKPOINT_DEFS = [
  { id: 'cp_0', x: 110 },
  { id: 'cp_1', x: 1740 },
  { id: 'cp_2', x: 3500 },
  { id: 'cp_3', x: 5480 },
];

// 专属收集物「风之羽」：藏在高处与气流旁，需要气流 / 滑翔 / 云台才能拿到
const FEATHER_POSITIONS = [
  { id: 'feather_1', x: 512, y: 206, where: '云海气流上空' },
  { id: 'feather_2', x: 2470, y: 226, where: '群岛云台裂谷上空' },
  { id: 'feather_3', x: 3760, y: 210, where: '遗迹前哨云端' },
];

const FRUIT_POSITIONS = [
  { x: 530, y: 330, where: '云海浮台' },
  { x: 1150, y: 288, where: '云海石台' },
  { x: 1920, y: 246, where: '群岛前哨' },
  { x: 2830, y: 240, where: '风灵高台' },
  { x: 3310, y: 214, where: '群岛气流上空' },
  { x: 3770, y: 310, where: '遗迹前哨石台' },
  { x: 4980, y: 268, where: '苍穹遗迹高台' },
  { x: 6220, y: 386, where: '天空圣境之门' },
];

const BARRIER_DEF = { x: 5330, width: 30, top: 56, hint: '风暴屏障挡住了去路，先击败苍穹遗迹的苍穹巨鹏！' };
const GATE_DEF = { x: 6250, w: 132, triggerX: 6296 };
const BOSS_TRIGGER_X = 4470;

function buildCoins() {
  const coins = [];
  let n = 0;
  const add = (x, y) => {
    n += 1;
    coins.push({ id: `sky_coin_${n}`, x, y, taken: false, dropped: false });
  };
  const row = (x, y, count, step = 34) => {
    for (let i = 0; i < count; i += 1) add(x + i * step, y);
  };
  const arc = (points) => {
    for (const [x, y] of points) add(x, y);
  };

  // 云海
  row(210, 420, 5, 34);
  arc([[480, 410], [506, 372], [532, 340], [558, 372], [584, 410]]);
  row(320, 330, 3, 32);
  row(490, 250, 3, 30);
  row(1080, 298, 4, 32);
  row(1350, 238, 3, 30);
  arc([[800, 402], [822, 360], [848, 330], [876, 356], [900, 398]]);
  arc([[1520, 392], [1544, 340], [1570, 300], [1598, 338], [1624, 388]]);
  // 漂浮群岛
  row(1780, 298, 4, 32);
  row(2030, 258, 4, 32);
  row(1900, 420, 5, 34);
  arc([[2400, 400], [2424, 356], [2450, 322], [2478, 354], [2504, 396]]);
  row(2690, 248, 4, 30);
  row(3010, 314, 4, 32);
  row(3100, 300, 3, 30);
  arc([[3236, 392], [3262, 344], [3290, 300], [3318, 342], [3344, 388]]);
  row(3500, 294, 4, 32);
  row(3730, 228, 4, 30);
  row(3920, 278, 3, 30);
  // 苍穹遗迹
  row(4400, 418, 5, 32);
  row(4600, 314, 3, 32);
  row(4880, 278, 4, 30);
  row(5100, 314, 3, 32);
  row(5400, 418, 5, 32);
  row(5580, 288, 4, 30);
  row(5850, 248, 4, 30);
  row(6090, 298, 3, 30);
  row(6210, 420, 5, 30);
  return coins;
}

function buildFruits() {
  return FRUIT_POSITIONS.map((p, i) => ({ id: `fruit_${i + 1}`, x: p.x, y: p.y, where: p.where }));
}

function buildEnemies() {
  return [
    // 云海：基础小怪 + 风灵
    { id: 'slime_1', type: 'slime', x: 360, y: GROUND_TOP - 30, minX: 280, maxX: 620, speed: 48, hp: 2, drop: 2 },
    { id: 'gale_1', type: 'gale', cx: 760, cy: 250, range: 330, cooldown: 2.2, hp: 2, drop: 3 },
    { id: 'bat_1', type: 'bat', cx: 1080, cy: 180, ampX: 86, ampY: 24, speed: 2.0, hp: 1, drop: 1 },
    { id: 'gale_2', type: 'gale', cx: 1280, cy: 236, range: 340, cooldown: 2.1, hp: 2, drop: 3 },
    { id: 'storm_1', type: 'storm', cx: 1630, cy: 128, range: 330, cooldown: 2.9, hp: 3, drop: 3 },
    // 漂浮群岛：风灵 + 雷云 + 云团史莱姆
    { id: 'slime_2', type: 'slime', x: 1880, y: GROUND_TOP - 30, minX: 1790, maxX: 2180, speed: 54, hp: 2, drop: 2 },
    { id: 'gale_3', type: 'gale', cx: 2200, cy: 232, range: 340, cooldown: 2.0, hp: 3, drop: 3 },
    { id: 'bat_2', type: 'bat', cx: 2640, cy: 168, ampX: 90, ampY: 26, speed: 2.2, hp: 1, drop: 1 },
    { id: 'gale_4', type: 'gale', cx: 2880, cy: 228, range: 340, cooldown: 2.0, hp: 2, drop: 3 },
    { id: 'storm_2', type: 'storm', cx: 3120, cy: 124, range: 340, cooldown: 2.7, hp: 3, drop: 3 },
    // 遗迹前哨
    { id: 'storm_3', type: 'storm', cx: 3620, cy: 134, range: 340, cooldown: 2.7, hp: 3, drop: 3 },
    { id: 'gale_5', type: 'gale', cx: 3820, cy: 226, range: 340, cooldown: 1.9, hp: 3, drop: 3 },
    { id: 'bat_3', type: 'bat', cx: 3980, cy: 160, ampX: 84, ampY: 24, speed: 2.3, hp: 1, drop: 1 },
    // 第四章 Boss：苍穹巨鹏（踏入苍穹遗迹竞技场后苏醒）
    {
      id: 'boss', type: 'boss', variant: 'sky',
      x: 4760, y: GROUND_TOP - 86, w: 116, h: 86, hp: 36,
      minX: 4520, maxX: 5150, drop: 18,
    },
  ];
}

/** 每次开局都生成一份全新的运行时关卡状态。 */
export function createSkyLevel() {
  return {
    id: 'sky',
    theme: 'sky',
    width: SKY_WORLD_WIDTH,
    solids: ISLANDS.map((seg, i) => ({
      id: `island_${i}`,
      kind: 'ground',
      x: seg.x,
      y: GROUND_TOP,
      w: seg.w,
      h: WORLD.height - GROUND_TOP,
      island: true,
    })),
    platforms: PLATFORM_DEFS.map((p, i) => ({
      ...p,
      id: p.id || `platform_${i}`,
      h: p.h || 16,
      ...(p.move ? { move: { ...p.move, dir: 1, homeX: p.x, homeY: p.y } } : {}),
    })),
    hazards: [],
    movers: [],
    vents: [],
    eruptions: [],
    icicles: [],
    crystals: [],
    skyBolts: [],
    cyclones: [],
    updrafts: UPDRAFT_DEFS.map((u) => ({ ...u })),
    feathers: FEATHER_POSITIONS.map((f) => ({ ...f, taken: false })),
    coins: buildCoins(),
    fruits: buildFruits(),
    chest: { id: 'chest_1', x: 2705, y: 254, w: 40, h: 36, opened: false },
    checkpoints: CHECKPOINT_DEFS.map((c) => ({ id: c.id, x: c.x, y: GROUND_TOP, active: false })),
    enemies: buildEnemies(),
    barrier: { ...BARRIER_DEF, open: false },
    gate: { ...GATE_DEF, open: false },
    bossTriggerX: BOSS_TRIGGER_X,
    crystalTotal: 0,
    starTotal: FRUIT_POSITIONS.length,
    featherTotal: FEATHER_POSITIONS.length,
  };
}

// ------------------------------------------------------------------ 像素绘制辅助

function hash(n) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

const PAL = {
  skyTop: '#27357a',
  skyHigh: '#3d5bb4',
  skyMid: '#6f9be4',
  skyLow: '#b9d8f6',
  horizon: '#ffe4bd',
  sun: '#fff3c4',
  sunGlow: '#ffd98a',
  cloud: '#ffffff',
  cloudSoft: '#eaf4ff',
  cloudShade: '#c4dbf5',
  cloudDeep: '#9dc0ea',
  grass: '#7fe2a4',
  grassDark: '#46b881',
  grassEdge: '#b8f5c9',
  rock: '#8c7bc2',
  rockDark: '#6c5ca2',
  rockDeep: '#54478a',
  rockLight: '#b5a6e6',
  stone: '#efe3c4',
  stoneDark: '#c9b88f',
  gold: '#ffd166',
  goldLight: '#fff0b8',
  crystal: '#a9f0ff',
  wind: '#d8fbff',
  windMid: '#7fe3ff',
  storm: '#5a5f9c',
  stormDark: '#3c3f72',
  stormLight: '#8f95d6',
  bolt: '#fff8c4',
  boltGlow: '#ffe27a',
};

// ------------------------------------------------------------------ 背景

export function drawSkyBackdrop(ctx, camX, time) {
  // 高空天幕：深蓝 → 湛蓝 → 淡金
  ctx.fillStyle = PAL.skyTop;
  ctx.fillRect(0, 0, 960, 540);
  ctx.fillStyle = PAL.skyHigh;
  ctx.fillRect(0, 70, 960, 470);
  ctx.fillStyle = PAL.skyMid;
  ctx.fillRect(0, 190, 960, 350);
  ctx.fillStyle = PAL.skyLow;
  ctx.fillRect(0, 330, 960, 210);
  ctx.fillStyle = PAL.horizon;
  ctx.fillRect(0, 430, 960, 110);

  // 太阳光晕（远景视差 0.03）
  const sunX = 742 - camX * 0.03;
  const sunY = 126;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 230);
  halo.addColorStop(0, 'rgba(255,246,200,0.95)');
  halo.addColorStop(0.18, 'rgba(255,226,150,0.62)');
  halo.addColorStop(0.5, 'rgba(255,214,160,0.22)');
  halo.addColorStop(1, 'rgba(255,214,160,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 240, sunY - 240, 480, 480);
  ctx.fillStyle = '#fff9dc';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fill();

  // 远星点点（高空）
  for (let i = 0; i < 16; i += 1) {
    const sx = ((i * 173 - camX * 0.05) % 1000 + 1000) % 1000 - 20;
    const sy = 12 + hash(i + 5) * 120;
    const a = 0.25 + 0.35 * Math.abs(Math.sin(time * 1.3 + i * 1.7));
    ctx.fillStyle = `rgba(255,255,240,${a.toFixed(3)})`;
    ctx.fillRect(Math.round(sx), Math.round(sy), 2, 2);
  }

  // 高空丝云（视差 0.06）
  const silk = camX * 0.06;
  for (let i = 0; i < 7; i += 1) {
    const w = 240 + hash(i + 11) * 180;
    const x = ((i * 320 - silk) % 1500 + 1500) % 1500 - 260;
    const y = 46 + i * 21 + Math.sin(time * 0.25 + i) * 5;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(255,244,224,0.15)';
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), 7);
    ctx.fillRect(Math.round(x + w * 0.18), Math.round(y - 6), Math.round(w * 0.56), 6);
    ctx.fillRect(Math.round(x + w * 0.34), Math.round(y + 6), Math.round(w * 0.42), 5);
  }

  // 远处浮空岛剪影（视差 0.12）
  const far = camX * 0.12;
  for (let i = 0; i < 6; i += 1) {
    const x = ((i * 420 - far) % 2520 + 2520) % 2520 - 300;
    const w = 110 + hash(i + 21) * 130;
    const y = 268 + hash(i + 33) * 96;
    ctx.fillStyle = i % 2 ? 'rgba(94,124,196,0.55)' : 'rgba(112,142,214,0.5)';
    // 岛体（阶梯锥形）
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), 8);
    ctx.fillRect(Math.round(x + w * 0.1), Math.round(y + 8), Math.round(w * 0.8), 8);
    ctx.fillRect(Math.round(x + w * 0.26), Math.round(y + 16), Math.round(w * 0.48), 10);
    ctx.fillRect(Math.round(x + w * 0.4), Math.round(y + 26), Math.round(w * 0.2), 12);
    // 岛顶绿意
    ctx.fillStyle = 'rgba(120,205,160,0.6)';
    ctx.fillRect(Math.round(x + 4), Math.round(y - 4), Math.round(w * 0.7), 4);
    // 岛顶小树
    ctx.fillStyle = 'rgba(78,150,132,0.6)';
    const tx = x + w * (0.32 + hash(i + 41) * 0.3);
    ctx.fillRect(Math.round(tx), Math.round(y - 16), 3, 12);
    ctx.fillRect(Math.round(tx - 5), Math.round(y - 22), 13, 8);
    // 岛底挂藤
    ctx.fillStyle = 'rgba(98,128,190,0.45)';
    ctx.fillRect(Math.round(x + w * 0.3), Math.round(y + 36), 2, 14 + hash(i) * 16);
    ctx.fillRect(Math.round(x + w * 0.58), Math.round(y + 38), 2, 10 + hash(i + 2) * 14);
  }

  // 天空瀑布（视差 0.18）：自云端垂落的淡青水帘
  const wfX = ((1180 - camX * 0.18) % 1900 + 1900) % 1900 - 300;
  const wfGrad = ctx.createLinearGradient(0, 300, 0, 540);
  wfGrad.addColorStop(0, 'rgba(214,248,255,0.0)');
  wfGrad.addColorStop(0.25, 'rgba(214,248,255,0.5)');
  wfGrad.addColorStop(0.8, 'rgba(190,236,255,0.28)');
  wfGrad.addColorStop(1, 'rgba(255,255,255,0.55)');
  ctx.fillStyle = wfGrad;
  ctx.fillRect(Math.round(wfX), 300, 34, 240);
  for (let i = 0; i < 5; i += 1) {
    const off = ((time * (26 + i * 7) + i * 41) % 200);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(Math.round(wfX + 5 + (i % 3) * 9), Math.round(300 + off), 2, 22);
  }
  // 瀑布下的云雾
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(Math.round(wfX - 26), 480, 92, 12);
  ctx.fillRect(Math.round(wfX - 10), 470, 60, 10);

  // 云海（视差 0.26）：层层叠叠的云团压在地平线附近
  const sea = camX * 0.26;
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(0, 456, 960, 84);
  for (let layer = 0; layer < 3; layer += 1) {
    const y = 446 + layer * 22;
    const scale = 0.26 + layer * 0.08;
    const drift = camX * scale + time * (4 + layer * 3);
    ctx.fillStyle = layer === 0 ? 'rgba(255,255,255,0.78)' : layer === 1 ? 'rgba(250,252,255,0.9)' : '#ffffff';
    for (let i = 0; i < 9; i += 1) {
      const cx = ((i * 190 - drift) % 1710 + 1710) % 1710 - 200;
      const rw = 130 + hash(i + layer * 13) * 90;
      const rh = 26 + hash(i + layer * 7 + 3) * 16;
      ctx.beginPath();
      ctx.ellipse(Math.round(cx + rw / 2), Math.round(y + Math.sin(time * 0.6 + i + layer) * 3), rw / 2, rh / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(Math.round(cx + rw * 0.32), Math.round(y - rh * 0.42), rw * 0.26, rh * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // 云海阴影层
  ctx.fillStyle = 'rgba(150,186,238,0.55)';
  for (let i = 0; i < 8; i += 1) {
    const cx = ((i * 210 - camX * 0.5 - time * 9) % 1680 + 1680) % 1680 - 160;
    ctx.beginPath();
    ctx.ellipse(Math.round(cx), 514 + Math.sin(time * 0.5 + i) * 4, 120, 20, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ------------------------------------------------------------------ 地形、云台、气流与场景物件

function drawIsland(ctx, solid, time, index) {
  const x = Math.round(solid.x);
  const w = Math.round(solid.w);
  const top = Math.round(solid.y);
  // 草丛顶面
  ctx.fillStyle = PAL.grass;
  ctx.fillRect(x, top, w, 9);
  ctx.fillStyle = PAL.grassEdge;
  ctx.fillRect(x, top, w, 3);
  ctx.fillStyle = PAL.grassDark;
  ctx.fillRect(x, top + 9, w, 7);
  // 草边缘的垂叶
  for (let gx = 6; gx < w - 10; gx += 26) {
    const len = 7 + Math.floor(hash(index * 31 + gx) * 12);
    ctx.fillStyle = PAL.grassDark;
    ctx.fillRect(x + gx, top + 2, 3, len);
    ctx.fillStyle = PAL.grass;
    ctx.fillRect(x + gx + 5, top + 2, 2, Math.max(4, len - 4));
  }
  // 岩石岛体：逐级内收的阶梯状浮空岛（像素感）
  const steps = [
    [0, 16, 0, 46],
    [14, 26, 6, 44],
    [24, 40, 20, 40],
    [38, 56, 44, 40],
    [56, 74, 84, 36],
  ];
  for (let s = 0; s < steps.length; s += 1) {
    const [dy0, dy1, inset, ] = steps[s];
    const segW = Math.max(26, w - inset * 2);
    const segX = x + inset;
    const y0 = top + dy0;
    const hSeg = Math.min(dy1 - dy0, Math.max(0, 540 - y0));
    if (hSeg <= 0) continue;
    ctx.fillStyle = s % 2 === 0 ? PAL.rock : PAL.rockDark;
    ctx.fillRect(segX, y0, segW, hSeg);
    // 受光边
    ctx.fillStyle = 'rgba(210,196,255,0.28)';
    ctx.fillRect(segX, y0, 8, hSeg);
    // 背光阴影
    ctx.fillStyle = 'rgba(64,48,116,0.35)';
    ctx.fillRect(segX + segW - 12, y0, 12, hSeg);
    // 岩层横纹
    ctx.fillStyle = PAL.rockDeep;
    ctx.fillRect(segX + 16, y0 + Math.floor(hSeg * 0.55), Math.max(8, segW - 40), 2);
  }
  // 岛底中央深色岩柱
  ctx.fillStyle = PAL.rockDeep;
  const bottomW = Math.max(20, w * 0.26);
  ctx.fillRect(Math.round(x + w / 2 - bottomW / 2), 520, Math.round(bottomW), 20);
  // 岛面细节：小水晶与花
  for (let i = 0; i < Math.max(2, Math.floor(w / 150)); i += 1) {
    const fx = x + 24 + hash(index * 17 + i * 9) * (w - 48);
    const kind = Math.floor(hash(index * 23 + i * 5) * 3);
    if (kind === 0) {
      // 水晶簇
      ctx.fillStyle = PAL.crystal;
      ctx.fillRect(Math.round(fx), top - 9, 4, 9);
      ctx.fillRect(Math.round(fx + 6), top - 6, 3, 6);
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillRect(Math.round(fx), top - 9, 2, 4);
    } else if (kind === 1) {
      // 小白花
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(fx), top - 6, 5, 4);
      ctx.fillStyle = PAL.gold;
      ctx.fillRect(Math.round(fx + 1), top - 5, 3, 2);
    } else {
      // 矮灌木
      ctx.fillStyle = '#57c78b';
      ctx.fillRect(Math.round(fx), top - 8, 12, 8);
      ctx.fillStyle = '#8cebb0';
      ctx.fillRect(Math.round(fx + 2), top - 11, 8, 5);
    }
  }
  // 岛底垂落的藤蔓（随风摆动）
  const vineCount = Math.max(2, Math.floor(w / 170));
  for (let i = 0; i < vineCount; i += 1) {
    const vx = x + 30 + hash(index * 41 + i * 13) * (w - 60);
    const sway = Math.sin(time * 1.1 + i + index) * 3;
    const len = 26 + hash(index * 3 + i) * 30;
    ctx.fillStyle = '#4fbf8b';
    ctx.fillRect(Math.round(vx + sway * 0.4), top + 74, 3, len);
    ctx.fillStyle = '#7fe0a4';
    ctx.fillRect(Math.round(vx + 3 + sway * 0.6), top + 80 + len * 0.3, 6, 3);
    ctx.fillRect(Math.round(vx - 4 + sway * 0.5), top + 88 + len * 0.5, 6, 3);
  }
}

function drawSkyPlatform(ctx, plat, time) {
  const x = Math.round(plat.x);
  const y = Math.round(plat.y);
  const w = Math.round(plat.w);
  const h = plat.h || 16;
  if (plat.style === 'ruin') {
    // 古代浮空石台：白石 + 金边 + 发光符文
    ctx.fillStyle = PAL.stoneDark;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = PAL.stone;
    ctx.fillRect(x, y, w, 6);
    ctx.fillStyle = PAL.gold;
    ctx.fillRect(x + 6, y + h - 4, w - 12, 2);
    // 台底悬空的小碎石
    ctx.fillStyle = PAL.stoneDark;
    ctx.fillRect(x + w / 2 - 14, y + h + 5, 28, 5);
    ctx.fillRect(x + w / 2 - 6, y + h + 11, 12, 4);
    // 符文光
    const glow = 0.45 + 0.3 * Math.sin(time * 2 + x * 0.01);
    ctx.fillStyle = `rgba(255,224,138,${glow.toFixed(3)})`;
    ctx.fillRect(x + 12, y + 2, 8, 2);
    ctx.fillRect(x + w - 20, y + 2, 8, 2);
    return;
  }
  // 云台：柔软的云朵托着一层薄薄的云板
  const bob = Math.sin(time * 1.6 + x * 0.02) * 1.5;
  ctx.fillStyle = 'rgba(160,190,240,0.35)';
  ctx.fillRect(x + 8, y + h + 8 + bob, w - 16, 6);
  ctx.fillStyle = PAL.cloudShade;
  ctx.fillRect(x + 2, y + 6, w - 4, h - 4);
  ctx.fillStyle = PAL.cloudSoft;
  ctx.fillRect(x, y + 2, w, h - 4);
  ctx.fillStyle = PAL.cloud;
  ctx.fillRect(x + 2, y, w - 4, 8);
  // 云团凸起
  for (let i = 0; i < Math.max(2, Math.floor(w / 34)); i += 1) {
    const cx = x + 16 + i * ((w - 30) / Math.max(1, Math.floor(w / 34) - 1 || 1));
    ctx.beginPath();
    ctx.ellipse(Math.round(Math.min(x + w - 14, cx)), Math.round(y + 1 + bob * 0.4), 16, 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = PAL.cloud;
    ctx.fill();
  }
  // 云台边缘飘出的小云絮
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  const puff = (time * 18 + x) % 42;
  ctx.fillRect(x - 4 + puff * 0.5, y + h + 3, 10, 4);
  ctx.fillRect(x + w - 12 - puff * 0.4, y + h + 5, 8, 4);
}

function drawUpdraft(ctx, up, time) {
  const x = Math.round(up.x);
  const w = Math.round(up.w);
  const top = Math.round(up.top);
  const bottom = Math.round(up.bottom);
  const h = bottom - top;
  // 气柱底色
  const grad = ctx.createLinearGradient(0, bottom, 0, top);
  grad.addColorStop(0, 'rgba(190,244,255,0.30)');
  grad.addColorStop(0.55, 'rgba(190,244,255,0.14)');
  grad.addColorStop(1, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, top, w, h);
  // 旋转上升的气流丝带
  ctx.save();
  ctx.globalAlpha = 0.85;
  const cx = x + w / 2;
  for (let i = 0; i < 5; i += 1) {
    const p = ((time * 0.42 + i * 0.2 + up.phase * 0.13) % 1 + 1) % 1;
    const yy = bottom - p * h;
    const spread = 0.45 + 0.5 * (1 - p);
    const off = Math.sin((time * 2.4 + i * 1.7 + up.phase) * 1.4) * (w * 0.36) * spread;
    const alpha = Math.sin(p * Math.PI) * 0.85;
    ctx.strokeStyle = i % 2 === 0 ? `rgba(255,255,255,${(alpha * 0.9).toFixed(3)})` : `rgba(160,236,255,${(alpha * 0.85).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + off, yy);
    ctx.quadraticCurveTo(cx - off * 0.9, yy - 16, cx + off * 0.5, yy - 30);
    ctx.stroke();
  }
  // 向上箭头（像素小箭头）
  for (let i = 0; i < 3; i += 1) {
    const p = (((time * 0.55 + i * 0.33 + up.phase * 0.2) % 1) + 1) % 1;
    const yy = bottom - 18 - p * (h - 40);
    const alpha = Math.sin(p * Math.PI) * 0.8;
    const ax = cx + (i - 1) * (w * 0.24);
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
    ctx.fillRect(Math.round(ax - 1), Math.round(yy), 3, 9);
    ctx.fillRect(Math.round(ax - 4), Math.round(yy), 9, 3);
    ctx.fillRect(Math.round(ax - 2), Math.round(yy - 2), 5, 2);
  }
  // 底部气流环
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = 'rgba(214,251,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, bottom - 4, w * 0.46, 7, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawSkyTerrain(ctx, level, time) {
  // 1) 先画气流（在岛与平台之后也能透出来）
  for (const up of level.updrafts || []) drawUpdraft(ctx, up, time);
  // 2) 浮空岛
  for (let i = 0; i < level.solids.length; i += 1) drawIsland(ctx, level.solids[i], time, i);
  // 3) 平台与移动云台
  for (const plat of level.platforms) { if (!plat.camp) drawSkyPlatform(ctx, plat, time); }
}

export function drawSkyCheckpoint(ctx, cp, time) {
  const x = Math.round(cp.x);
  const groundY = Math.round(cp.y);
  const on = Boolean(cp.active);
  // 底座
  ctx.fillStyle = PAL.stoneDark;
  ctx.fillRect(x - 16, groundY - 8, 32, 8);
  ctx.fillStyle = PAL.stone;
  ctx.fillRect(x - 12, groundY - 12, 24, 5);
  // 细长的风铃柱
  ctx.fillStyle = on ? PAL.gold : '#b8b0a0';
  ctx.fillRect(x - 3, groundY - 62, 6, 50);
  ctx.fillStyle = on ? PAL.goldLight : '#d8d0c0';
  ctx.fillRect(x - 3, groundY - 62, 2, 50);
  // 悬浮水晶
  const bob = Math.sin(time * 2 + x * 0.02) * 3;
  const cy = groundY - 78 + bob;
  const glow = on ? 0.85 : 0.28;
  ctx.save();
  ctx.globalAlpha = glow * 0.35;
  ctx.fillStyle = on ? PAL.gold : '#cfe8ff';
  ctx.beginPath();
  ctx.arc(x, cy, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = on ? PAL.goldLight : '#a9b8d0';
  ctx.fillRect(x - 4, cy - 10, 8, 8);
  ctx.fillRect(x - 6, cy - 2, 12, 8);
  ctx.fillRect(x - 4, cy + 6, 8, 6);
  ctx.fillStyle = on ? '#ffffff' : '#e3edf9';
  ctx.fillRect(x - 2, cy - 8, 3, 5);
  // 风铃飘带
  for (let i = 0; i < 2; i += 1) {
    const sway = Math.sin(time * 2.4 + i * 1.3 + x * 0.01) * 3;
    ctx.fillStyle = on ? PAL.gold : '#c9c0b0';
    ctx.fillRect(x - 12 + i * 20 + sway, groundY - 54, 2, 16);
    ctx.fillStyle = on ? '#ff8f8f' : '#a9a292';
    ctx.fillRect(x - 14 + i * 20 + sway, groundY - 38, 6, 4);
  }
  // 点亮后的上升光点
  if (on) {
    for (let i = 0; i < 3; i += 1) {
      const p = ((time * 0.6 + i * 0.33) % 1 + 1) % 1;
      ctx.fillStyle = `rgba(255,240,184,${(Math.sin(p * Math.PI) * 0.9).toFixed(3)})`;
      ctx.fillRect(x - 8 + i * 8 + Math.sin(time * 3 + i) * 3, groundY - 40 - p * 50, 2, 2);
    }
  }
}

export function drawSkyGate(ctx, gate, open, time) {
  const x = Math.round(gate.x);
  const baseY = GROUND_TOP;
  // 两根云柱拱门
  const pillar = (px) => {
    ctx.fillStyle = PAL.stoneDark;
    ctx.fillRect(px - 12, baseY - 150, 24, 150);
    ctx.fillStyle = PAL.stone;
    ctx.fillRect(px - 12, baseY - 150, 8, 150);
    ctx.fillStyle = PAL.gold;
    ctx.fillRect(px - 12, baseY - 150, 24, 6);
    ctx.fillStyle = PAL.goldLight;
    ctx.fillRect(px - 6, baseY - 120, 12, 3);
    ctx.fillRect(px - 6, baseY - 84, 12, 3);
  };
  pillar(x + 18);
  pillar(x + gate.w - 18);
  // 拱顶云团与金环
  const cx = x + gate.w / 2;
  ctx.fillStyle = PAL.stone;
  ctx.fillRect(x - 2, baseY - 164, gate.w + 4, 14);
  ctx.fillStyle = PAL.gold;
  ctx.fillRect(x + 6, baseY - 168, gate.w - 12, 5);
  // 门内光幕：关闭时为半透明风暴，开启后化作温暖光柱
  const grad = ctx.createLinearGradient(0, baseY - 152, 0, baseY);
  if (open) {
    grad.addColorStop(0, 'rgba(255,246,200,0.0)');
    grad.addColorStop(0.35, 'rgba(255,240,184,0.72)');
    grad.addColorStop(1, 'rgba(255,214,140,0.35)');
  } else {
    grad.addColorStop(0, 'rgba(130,140,220,0.0)');
    grad.addColorStop(0.4, 'rgba(120,134,214,0.55)');
    grad.addColorStop(1, 'rgba(84,96,178,0.4)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(x + 22, baseY - 150, gate.w - 44, 150);
  // 门内浮动的光点
  for (let i = 0; i < 8; i += 1) {
    const p = ((time * (open ? 0.42 : 0.24) + i * 0.125) % 1 + 1) % 1;
    const px = x + 30 + hash(i + 3) * (gate.w - 60) + Math.sin(time * 2 + i) * 4;
    const py = baseY - 10 - p * 132;
    ctx.fillStyle = open ? 'rgba(255,250,220,0.95)' : 'rgba(200,214,255,0.6)';
    ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
  }
  // 拱门两侧的云饰
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillRect(x - 14, baseY - 14, 30, 8);
  ctx.fillRect(x + gate.w - 16, baseY - 14, 30, 8);
}

export function drawSkyBarrier(ctx, barrier, time) {
  if (!barrier || barrier.open) return;
  const x = Math.round(barrier.x + barrier.width / 2);
  const top = barrier.top ?? 56;
  // 风暴屏障：翻涌的云墙 + 电流
  const grad = ctx.createLinearGradient(0, top, 0, GROUND_TOP);
  grad.addColorStop(0, 'rgba(120,140,230,0.10)');
  grad.addColorStop(0.4, 'rgba(120,140,230,0.42)');
  grad.addColorStop(1, 'rgba(84,100,190,0.55)');
  ctx.fillStyle = grad;
  ctx.fillRect(x - 12, top, 24, GROUND_TOP - top);
  for (let i = 0; i < 7; i += 1) {
    const yy = top + 22 + i * 56 + Math.sin(time * 2 + i) * 4;
    const ww = 18 + Math.sin(time * 3 + i * 1.9) * 5;
    ctx.fillStyle = i % 2 ? 'rgba(220,236,255,0.55)' : 'rgba(150,178,250,0.5)';
    ctx.beginPath();
    ctx.ellipse(x, Math.round(yy), ww, 15, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = `rgba(255,248,196,${(0.5 + 0.3 * Math.sin(time * 9)).toFixed(3)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const yy = top + 20 + i * 48;
    const xx = x + Math.sin(time * 7 + i * 2.1) * 9 + (i % 2 ? 6 : -6);
    if (i === 0) ctx.moveTo(xx, yy);
    else ctx.lineTo(xx, yy);
  }
  ctx.stroke();
}

export function drawSkyForeground(ctx, camX, time) {
  // 近景飘过的薄云（视差 1.5，画在屏幕坐标）
  for (let i = 0; i < 4; i += 1) {
    const x = ((i * 420 - camX * 1.5 - time * (8 + i * 4)) % 1680 + 1680) % 1680 - 260;
    const y = 500 + (i % 2) * 22 + Math.sin(time * 0.8 + i) * 5;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.34)' : 'rgba(234,246,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(Math.round(x + 150), Math.round(y), 150, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(Math.round(x + 70), Math.round(y - 16), 78, 26, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // 近景飘舞的白色羽毛 / 花瓣
  for (let i = 0; i < 7; i += 1) {
    const t = time * (0.28 + i * 0.03) + i * 1.7;
    const fx = ((i * 163 + t * 120 - camX * 1.2) % 1120 + 1120) % 1120 - 80;
    const fy = 120 + ((i * 121 + t * 60) % 320);
    const sway = Math.sin(t * 3) * 14;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.8)' : 'rgba(224,247,255,0.75)';
    ctx.fillRect(Math.round(fx + sway), Math.round(fy), 7, 3);
    ctx.fillRect(Math.round(fx + sway + 2), Math.round(fy + 3), 4, 2);
  }
}

export function drawSkyAtmosphere(ctx, time) {
  // 斜射的日光光束
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i += 1) {
    const bx = 520 + i * 120 + Math.sin(time * 0.3 + i) * 16;
    const grad = ctx.createLinearGradient(bx, 0, bx - 220, 540);
    grad.addColorStop(0, 'rgba(255,240,190,0.16)');
    grad.addColorStop(0.6, 'rgba(255,236,180,0.06)');
    grad.addColorStop(1, 'rgba(255,236,180,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(bx, 0);
    ctx.lineTo(bx + 44, 0);
    ctx.lineTo(bx - 160, 540);
    ctx.lineTo(bx - 250, 540);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // 漂浮的光尘
  for (let i = 0; i < 12; i += 1) {
    const x = ((i * 149 + time * (8 + i * 2)) % 1020) - 20;
    const y = 60 + ((i * 97 + Math.sin(time * 0.7 + i) * 30) % 420);
    const a = 0.2 + 0.35 * Math.abs(Math.sin(time * 1.4 + i * 1.9));
    ctx.fillStyle = `rgba(255,250,220,${a.toFixed(3)})`;
    ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
  }
}

// ------------------------------------------------------------------ 风羽 / 雷击 / 旋风 / 风刃

export function drawFeathers(ctx, feathers, time) {
  if (!feathers) return;
  for (const f of feathers) {
    if (f.taken) continue;
    const bob = Math.sin(time * 2.4 + f.x * 0.03) * 4;
    const cx = Math.round(f.x);
    const cy = Math.round(f.y + bob);
    // 光晕
    const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, 24);
    halo.addColorStop(0, 'rgba(200,246,255,0.75)');
    halo.addColorStop(1, 'rgba(200,246,255,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(cx - 26, cy - 26, 52, 52);
    // 羽毛（斜向的像素羽片 + 金色羽轴）
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.5 + Math.sin(time * 1.6 + f.x) * 0.18);
    ctx.fillStyle = '#e8fcff';
    ctx.fillRect(-3, -14, 6, 12);
    ctx.fillRect(-7, -8, 14, 10);
    ctx.fillRect(-5, 2, 10, 8);
    ctx.fillRect(-2, 10, 4, 5);
    ctx.fillStyle = '#9fe6ff';
    ctx.fillRect(-8, -4, 4, 8);
    ctx.fillRect(4, -2, 4, 9);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-1, -14, 2, 28);
    ctx.restore();
    // 周边小星
    for (let i = 0; i < 3; i += 1) {
      const a = time * 2 + i * 2.1 + f.x * 0.02;
      ctx.fillStyle = 'rgba(255,244,180,0.9)';
      ctx.fillRect(Math.round(cx + Math.cos(a) * 18), Math.round(cy + Math.sin(a) * 13), 2, 2);
    }
  }
}

export function drawSkyBolts(ctx, bolts, time) {
  if (!bolts) return;
  for (const b of bolts) {
    const x = Math.round(b.x);
    if (b.state === 'warn') {
      const k = 1 - Math.max(0, b.timer / b.warnTime);
      // 地面预警圈
      ctx.strokeStyle = `rgba(255,236,130,${(0.55 + 0.4 * Math.sin(time * 26)).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, GROUND_TOP - 2, 26 + k * 10, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      // 头顶汇聚的雷云光点
      ctx.fillStyle = `rgba(255,248,196,${(0.5 + k * 0.5).toFixed(3)})`;
      ctx.fillRect(x - 3, 104, 6, 6);
      ctx.fillRect(x - 10, 98, 4, 4);
      ctx.fillRect(x + 7, 100, 4, 4);
      // 细小的引导电丝
      ctx.strokeStyle = `rgba(255,240,170,${(0.25 + k * 0.4).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, 110);
      let yy = 120;
      let xx = x;
      while (yy < GROUND_TOP - 30) {
        xx = x + Math.sin(yy * 0.11 + time * 18) * (6 + k * 10);
        ctx.lineTo(xx, yy);
        yy += 22;
      }
      ctx.stroke();
    } else {
      // 主雷柱
      const k = Math.max(0, b.timer / b.strikeTime);
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, k * 1.5));
      ctx.strokeStyle = PAL.boltGlow;
      ctx.lineWidth = 9;
      ctx.lineJoin = 'miter';
      ctx.beginPath();
      ctx.moveTo(x, 96);
      let yy = 104;
      let side = 1;
      while (yy < GROUND_TOP) {
        ctx.lineTo(x + side * (8 + hash(yy + b.x) * 12), yy);
        yy += 26;
        side = -side;
      }
      ctx.lineTo(x, GROUND_TOP);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.stroke();
      // 落地爆裂环
      ctx.strokeStyle = `rgba(255,248,200,${(k * 0.9).toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x, GROUND_TOP - 2, 28 + (1 - k) * 34, 8 + (1 - k) * 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

export function drawCyclones(ctx, cyclones, time) {
  if (!cyclones) return;
  for (const c of cyclones) {
    const x = Math.round(c.x);
    const baseY = GROUND_TOP;
    const h = c.height || 104;
    // 旋风：自下而上收窄的旋转气柱
    for (let i = 0; i < 9; i += 1) {
      const p = i / 9;
      const yy = baseY - p * h;
      const rx = 26 * (1 - p * 0.62);
      const wob = Math.sin(time * 9 + i * 0.8 + c.x * 0.02) * 5;
      ctx.fillStyle = i % 2 ? 'rgba(226,250,255,0.82)' : 'rgba(160,224,255,0.62)';
      ctx.beginPath();
      ctx.ellipse(x + wob, Math.round(yy), rx, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // 尘卷的碎屑
    for (let i = 0; i < 5; i += 1) {
      const a = time * 8 + i * 1.3;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillRect(Math.round(x + Math.cos(a) * (16 + i * 3)), Math.round(baseY - 12 - ((time * 90 + i * 23) % (h - 10))), 3, 3);
    }
    // 底部风环
    ctx.strokeStyle = 'rgba(200,244,255,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, baseY - 2, 28, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawWindOrb(ctx, shard, time) {
  const x = Math.round(shard.x);
  const y = Math.round(shard.y);
  const ang = Math.atan2(shard.vy || 0, shard.vx || 1);
  // 拖尾
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = PAL.windMid;
  ctx.fillRect(-20, -3, 12, 6);
  ctx.fillRect(-28, -2, 8, 4);
  ctx.globalAlpha = 1;
  // 风刃（新月形）
  ctx.fillStyle = PAL.wind;
  ctx.fillRect(-7, -6, 12, 12);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-4, -3, 10, 6);
  ctx.fillStyle = PAL.windMid;
  ctx.fillRect(-8, 4, 6, 3);
  ctx.fillRect(-8, -7, 6, 3);
  ctx.restore();
  // 旋转的光点
  const a = time * 10;
  ctx.fillStyle = 'rgba(214,251,255,0.9)';
  ctx.fillRect(Math.round(x + Math.cos(a) * 10), Math.round(y + Math.sin(a) * 10), 2, 2);
}

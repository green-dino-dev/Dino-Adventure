// 冰雪洞穴「霜语冰窟」：关卡数据、专属机关与原创像素美术（全部 Canvas 2D 实时绘制）。
// 与森林关卡共用同一套物理/战斗/收集框架，但通过关卡状态里的专属字段实现差异化玩法：
//   - 冰面低摩擦滑行（isIceAt / Dinosaur 物理）
//   - 可被吐息融化的冰块（solids 中 breakable 的冰块）
//   - 靠近触发、先预警再坠落的冰柱（icicles）
//   - 冰晶钥匙 → 晶柱结界锁钥（crystals + barrier）
//   - 新敌人「冰霜哨兵」远程冰晶弹（Enemy type 'frost'）
// 三段节奏：霜语冰原（适应滑行）→ 冰柱回廊（冰柱+冰块+哨兵）→ 晶柱圣殿（寻找钥匙并通关）。

import { WORLD } from '../config.js';
import { GROUND_TOP } from './ForestLevel.js';

export const ICE_WORLD_WIDTH = 5240;

export const ICE_REGIONS = Object.freeze([
  { id: 'frostfield', name: '霜语冰原', en: 'FROSTFIELD', desc: '冰面很滑：提前松开方向键，轻轻稳住脚步', start: 0, end: 1560 },
  { id: 'pillars', name: '冰柱回廊', en: 'ICICLE GALLERY', desc: '小心头顶的冰柱，用吐息融化挡路的冰块', start: 1560, end: 3440 },
  { id: 'sanctum', name: '晶柱圣殿', en: 'CRYSTAL SANCTUM', desc: '找到冰晶钥匙，解开晶柱结界，抵达霜之门', start: 3440, end: ICE_WORLD_WIDTH },
]);

export function getIceRegionIndex(x) {
  if (x < 1560) return 0;
  if (x < 3440) return 1;
  return 2;
}

// ------------------------------------------------------------------ 地图数据

const GROUND_SEGMENTS = [
  { x: 0, w: 1500 },
  { x: 1620, w: 760 },
  { x: 2500, w: 900 },
  { x: 3520, w: 1720 },
];

const PITS = [
  { x: 1500, w: 120 },
  { x: 2380, w: 120 },
  { x: 3400, w: 120 },
];

const PLATFORMS = [
  // 霜语冰原
  { x: 380, y: 360, w: 120, style: 'ice' },
  { x: 720, y: 310, w: 120, style: 'stone' },
  { x: 1060, y: 350, w: 130, style: 'ice' },
  { x: 1320, y: 300, w: 110, style: 'stone' },
  // 冰柱回廊
  { x: 1700, y: 360, w: 120, style: 'stone' },
  { x: 1900, y: 300, w: 120, style: 'ice' },
  { x: 2100, y: 350, w: 110, style: 'stone' },
  { x: 2620, y: 360, w: 120, style: 'stone' },
  { x: 2820, y: 300, w: 130, style: 'ice' },
  { x: 3050, y: 350, w: 120, style: 'stone' },
  { x: 3250, y: 280, w: 110, style: 'ice' },
  // 晶柱圣殿
  { x: 3600, y: 360, w: 120, style: 'stone' },
  { x: 3800, y: 300, w: 120, style: 'ice' },
  { x: 4000, y: 250, w: 130, style: 'ice' },
  { x: 4260, y: 320, w: 120, style: 'stone' },
  { x: 4550, y: 360, w: 120, style: 'stone' },
  { x: 4720, y: 300, w: 110, style: 'ice' },
];

// 可融化冰块：实体阻挡，吐息 2 次融化
const ICE_BLOCKS = [
  { id: 'ice_block_1', x: 860, y: 418, w: 56, h: 50 },
  { id: 'ice_block_2', x: 2900, y: 418, w: 56, h: 50 },
  { id: 'ice_block_3', x: 4300, y: 418, w: 56, h: 50 },
];

// 地面冰刺
const SPIKES = [
  { x: 1160, y: 448, w: 60, h: 20 },
  { x: 2700, y: 448, w: 60, h: 20 },
  { x: 3760, y: 448, w: 64, h: 20 },
  { x: 4180, y: 448, w: 60, h: 20 },
];

// 滚动雪球（与森林荆棘球同逻辑，速度更快）
const MOVER_DEFS = [
  { id: 'snowball_1', x: 3040, y: GROUND_TOP - 34, w: 34, h: 34, minX: 3040, maxX: 3320, speed: 88, dir: 1 },
];

const CHECKPOINT_DEFS = [
  { id: 'cp_0', x: 120 },
  { id: 'cp_1', x: 1660 },
  { id: 'cp_2', x: 2560 },
  { id: 'cp_3', x: 3580 },
];

const ICICLE_DEFS = [
  { id: 'icicle_1', x: 2260, y: 84 },
  { id: 'icicle_2', x: 2450, y: 84 },
  { id: 'icicle_3', x: 2740, y: 84 },
  { id: 'icicle_4', x: 2980, y: 84 },
  { id: 'icicle_5', x: 3660, y: 84 },
  { id: 'icicle_6', x: 3920, y: 84 },
  { id: 'icicle_7', x: 4330, y: 84 },
];

const CRYSTAL_DEFS = [{ id: 'crystal_1', x: 4065, y: 204, where: '圣殿高台' }];

const FRUIT_POSITIONS = [
  { x: 660, y: 270, where: '冰原石台' },
  { x: 1385, y: 260, where: '雪岩平台' },
  { x: 1960, y: 260, where: '冰柱回廊' },
  { x: 2890, y: 260, where: '回廊冰台' },
  { x: 3305, y: 240, where: '回廊高台' },
  { x: 4115, y: 178, where: '圣殿冰台' },
  { x: 4775, y: 260, where: '圣殿高台' },
  { x: 5120, y: 384, where: '霜之门' },
];

const BARRIER_DEF = { x: 4830, width: 30, top: 70, hint: '晶柱结界挡住了去路，先找到冰晶钥匙！' };
const GATE_DEF = { x: 5000, w: 132, triggerX: 5040 };

function buildCoins() {
  const coins = [];
  let n = 0;
  const add = (x, y) => {
    n += 1;
    coins.push({ id: `ice_coin_${n}`, x, y, taken: false, dropped: false });
  };
  const row = (x, y, count, step = 34) => {
    for (let i = 0; i < count; i += 1) add(x + i * step, y);
  };
  const arc = (points) => {
    for (const [x, y] of points) add(x, y);
  };

  // 霜语冰原
  row(250, 414, 5, 34);
  arc([[470, 406], [494, 372], [520, 348], [546, 372], [570, 406]]);
  row(760, 270, 3, 32);
  row(1090, 310, 4, 32);
  row(1350, 262, 3, 30);
  row(1430, 422, 3, 30);
  // 冰柱回廊
  arc([[1530, 404], [1552, 372], [1576, 350], [1600, 372], [1622, 404]]);
  row(1720, 320, 3, 32);
  row(1930, 260, 3, 32);
  row(2130, 310, 4, 32);
  arc([[2410, 404], [2432, 372], [2456, 350], [2480, 372], [2502, 404]]);
  row(2640, 320, 4, 32);
  row(2856, 260, 3, 32);
  row(3080, 310, 4, 32);
  row(3270, 240, 3, 30);
  // 晶柱圣殿
  arc([[3432, 404], [3454, 370], [3478, 346], [3502, 370], [3524, 404]]);
  row(3620, 320, 4, 32);
  row(3830, 260, 3, 32);
  row(4020, 210, 4, 30);
  row(4290, 280, 4, 32);
  row(4570, 320, 3, 32);
  row(4740, 260, 3, 32);
  row(4880, 422, 6, 32);
  row(5080, 390, 4, 30);
  return coins;
}

function buildFruits() {
  return FRUIT_POSITIONS.map((p, i) => ({ id: `fruit_${i + 1}`, x: p.x, y: p.y, where: p.where }));
}

function buildEnemies() {
  return [
    { id: 'slime_1', type: 'slime', x: 620, y: GROUND_TOP - 30, minX: 540, maxX: 800, speed: 40, hp: 2, drop: 2 },
    { id: 'bat_1', type: 'bat', cx: 2020, cy: 200, ampX: 70, ampY: 22, speed: 1.7, hp: 1, drop: 1 },
    { id: 'frost_1', type: 'frost', x: 2250, y: GROUND_TOP - 42, hp: 3, drop: 3, range: 360, cooldown: 2.5 },
    { id: 'slime_2', type: 'slime', x: 3260, y: GROUND_TOP - 30, minX: 3200, maxX: 3360, speed: 44, hp: 2, drop: 2 },
    { id: 'bat_2', type: 'bat', cx: 3860, cy: 190, ampX: 80, ampY: 24, speed: 1.9, hp: 1, drop: 1 },
    { id: 'frost_2', type: 'frost', x: 3690, y: GROUND_TOP - 42, hp: 3, drop: 3, range: 360, cooldown: 2.4 },
    // 第二章 Boss：冰霜巨兽（需先取得冰晶钥匙，踏入圣殿竞技场后苏醒）
    {
      id: 'boss', type: 'boss', variant: 'frost',
      x: 4580, y: GROUND_TOP - 84, w: 92, h: 84, hp: 24,
      minX: 4390, maxX: 4750, drop: 12,
    },
  ];
}

/** 判断小恐龙是否正站在冰面上（用于低摩擦滑行）。 */
function isIceAt(dino) {
  if (!dino || !dino.onGround) return false;
  const bottom = dino.y + dino.height;
  const left = dino.x + 2;
  const right = dino.x + dino.width - 2;
  for (const solid of this.solids) {
    if (!solid.ice) continue;
    if (right <= solid.x || left >= solid.x + solid.w) continue;
    if (Math.abs(bottom - solid.y) < 2.5) return true;
  }
  for (const plat of this.platforms) {
    if (!plat.ice) continue;
    if (right <= plat.x || left >= plat.x + plat.w) continue;
    if (Math.abs(bottom - plat.y) < 2.5) return true;
  }
  return false;
}

/** 每次开局/继续游戏都生成一份全新的运行时关卡状态。 */
export function createIceCaveLevel() {
  const state = {
    id: 'ice',
    theme: 'ice',
    width: ICE_WORLD_WIDTH,
    solids: [
      ...GROUND_SEGMENTS.map((seg, i) => ({
        id: `ground_${i}`,
        kind: 'ground',
        ice: true,
        x: seg.x,
        y: GROUND_TOP,
        w: seg.w,
        h: WORLD.height - GROUND_TOP,
      })),
      ...ICE_BLOCKS.map((b) => ({ ...b, kind: 'block', ice: true, breakable: true, hp: 2, maxHp: 2 })),
    ],
    platforms: PLATFORMS.map((p, i) => ({ ...p, id: `platform_${i}`, ice: p.style === 'ice' })),
    hazards: SPIKES.map((s, i) => ({ ...s, id: `spike_${i}` })),
    movers: MOVER_DEFS.map((m) => ({ ...m })),
    pits: PITS.map((p) => ({ ...p })),
    coins: buildCoins(),
    fruits: buildFruits(),
    chest: { id: 'chest_1', x: 1345, y: 264, w: 40, h: 36, opened: false },
    checkpoints: CHECKPOINT_DEFS.map((c) => ({ id: c.id, x: c.x, y: GROUND_TOP, active: false })),
    enemies: buildEnemies(),
    barrier: { ...BARRIER_DEF, open: false },
    gate: { ...GATE_DEF, open: false },
    icicles: ICICLE_DEFS.map((ic) => ({ ...ic, x: ic.x - 9, w: 18, h: 34, state: 'hang', timer: 0, vy: 0 })),
    crystals: CRYSTAL_DEFS.map((c) => ({ ...c, taken: false })),
    crystalTotal: CRYSTAL_DEFS.length,
    starTotal: FRUIT_POSITIONS.length,
  };
  state.isIceAt = isIceAt.bind(state);
  return state;
}

// ------------------------------------------------------------------ 像素绘制辅助

function hash(n) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

const PAL = {
  skyTop: '#0a2340',
  skyMid: '#15497a',
  skyLow: '#2f7fa6',
  snow: '#eef9ff',
  snowShade: '#c4e4f4',
  snowDeep: '#93c4dd',
  iceLight: '#c9f4ff',
  ice: '#84d8f0',
  iceMid: '#4ea7d2',
  iceDark: '#2c6f9c',
  deep: '#143c5a',
  abyss: '#081c30',
  rock: '#3d5570',
  rockDark: '#25384e',
  rockLight: '#6d87a3',
  crystal: '#9ff0ff',
  crystalDeep: '#5b7bf0',
  crystalWarm: '#ffe58a',
  gold: '#ffd34d',
};

// ------------------------------------------------------------------ 背景

export function drawIceBackdrop(ctx, camX, time) {
  // 洞穴天幕：分层色带（避免每帧新建渐变）
  ctx.fillStyle = PAL.skyTop;
  ctx.fillRect(0, 0, 960, 540);
  ctx.fillStyle = '#0f3157';
  ctx.fillRect(0, 110, 960, 430);
  ctx.fillStyle = PAL.skyMid;
  ctx.fillRect(0, 220, 960, 320);
  ctx.fillStyle = PAL.skyLow;
  ctx.fillRect(0, 360, 960, 180);

  // 极光光带
  for (let i = 0; i < 3; i += 1) {
    const baseY = 120 + i * 44;
    const alpha = 0.1 + 0.05 * Math.sin(time * 0.6 + i * 1.7);
    ctx.fillStyle = i === 0 ? `rgba(120,230,255,${alpha})` : i === 1 ? `rgba(150,190,255,${alpha * 0.9})` : `rgba(170,255,230,${alpha * 0.8})`;
    for (let x = -40; x < 1000; x += 40) {
      const wave = Math.sin(x * 0.012 + time * 0.5 + i * 1.3) * 22 + Math.sin(x * 0.03 - time * 0.3 + i) * 8;
      const h = 26 + Math.sin(x * 0.021 + i * 2.1) * 14;
      ctx.fillRect(x, Math.round(baseY + wave), 40, Math.max(4, Math.round(h)));
    }
  }

  // 远处冰峰（视差 0.12）
  const farOff = camX * 0.12;
  for (let i = 0; i < 9; i += 1) {
    const bx = ((i * 220 - farOff) % 1980 + 1980) % 1980 - 200;
    const h = 150 + hash(i + 3) * 120;
    const w = 150 + hash(i + 11) * 90;
    ctx.fillStyle = '#1b456e';
    ctx.beginPath();
    ctx.moveTo(bx - w / 2, 470);
    ctx.lineTo(bx, 470 - h);
    ctx.lineTo(bx + w / 2, 470);
    ctx.closePath();
    ctx.fill();
    // 雪顶
    ctx.fillStyle = '#d7eefb';
    ctx.beginPath();
    ctx.moveTo(bx, 470 - h);
    ctx.lineTo(bx - w * 0.16, 470 - h * 0.72);
    ctx.lineTo(bx - w * 0.05, 470 - h * 0.76);
    ctx.lineTo(bx + w * 0.03, 470 - h * 0.68);
    ctx.lineTo(bx + w * 0.16, 470 - h * 0.72);
    ctx.closePath();
    ctx.fill();
  }

  // 中景冰晶群（视差 0.3）
  const midOff = camX * 0.3;
  for (let i = 0; i < 14; i += 1) {
    const bx = ((i * 150 - midOff) % 2100 + 2100) % 2100 - 120;
    const h = 60 + hash(i + 21) * 90;
    const w = 22 + hash(i + 31) * 18;
    ctx.fillStyle = i % 2 ? '#2a6490' : '#336f9e';
    ctx.beginPath();
    ctx.moveTo(bx, 466);
    ctx.lineTo(bx - w, 466);
    ctx.lineTo(bx - w * 0.4, 466 - h);
    ctx.lineTo(bx + w * 0.5, 466 - h * 0.82);
    ctx.lineTo(bx + w, 466);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(190,240,255,0.28)';
    ctx.fillRect(Math.round(bx - w * 0.25), Math.round(466 - h * 0.72), Math.max(2, Math.round(w * 0.18)), Math.round(h * 0.5));
  }

  // 洞穴顶部垂挂的冰棱（视差 0.5）
  const topOff = camX * 0.5;
  ctx.fillStyle = '#0c2a47';
  ctx.fillRect(0, 0, 960, 34);
  for (let i = 0; i < 26; i += 1) {
    const bx = ((i * 82 - topOff) % 2132 + 2132) % 2132 - 80;
    const len = 26 + hash(i + 51) * 46;
    const w = 14 + hash(i + 61) * 10;
    ctx.fillStyle = i % 3 === 0 ? '#1d4f78' : '#163f63';
    ctx.beginPath();
    ctx.moveTo(bx - w / 2, 30);
    ctx.lineTo(bx + w / 2, 30);
    ctx.lineTo(bx, 30 + len);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(170,230,255,0.28)';
    ctx.fillRect(Math.round(bx - 2), 32, 3, Math.max(4, Math.round(len * 0.55)));
  }

  // 细雪光点（随镜头轻微移动，营造纵深）
  for (let i = 0; i < 26; i += 1) {
    const sx = ((hash(i + 101) * 1100 - camX * 0.42) % 980 + 980) % 980;
    const sy = 60 + hash(i + 141) * 400;
    const tw = 0.35 + 0.35 * Math.sin(time * 1.6 + i);
    ctx.fillStyle = `rgba(230,248,255,${tw})`;
    ctx.fillRect(Math.round(sx), Math.round(sy), 2, 2);
  }
}

export function drawIceForeground(ctx, camX, time) {
  // 前景冰棱与霜草（视差 1.12，只作为边缘点缀，不遮挡角色与危险物）
  const off = camX * 1.12;
  ctx.fillStyle = '#163f5f';
  for (let i = 0; i < 12; i += 1) {
    const bx = ((i * 190 - off) % 2280 + 2280) % 2280 - 120;
    const corner = bx < 150 || bx > 810;
    const h = corner ? 30 + hash(i + 7) * 20 : 12 + hash(i + 7) * 10;
    const w = corner ? 46 + hash(i + 17) * 20 : 26 + hash(i + 17) * 10;
    ctx.beginPath();
    ctx.moveTo(bx - w / 2, 540);
    ctx.lineTo(bx - w * 0.22, 540 - h);
    ctx.lineTo(bx + w * 0.1, 540 - h * 0.72);
    ctx.lineTo(bx + w / 2, 540);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(200,244,255,0.35)';
    ctx.fillRect(Math.round(bx - w * 0.12), Math.round(540 - h * 0.78), 3, Math.round(h * 0.36));
    ctx.fillStyle = '#163f5f';
  }
  // 飘落的雪片（世界层）
  for (let i = 0; i < 22; i += 1) {
    const sx = ((hash(i + 201) * 1040 - camX * 1.05 + Math.sin(time * 0.8 + i) * 16) % 1000 + 1000) % 1000 - 20;
    const sy = ((time * (26 + hash(i + 211) * 30) + hash(i + 221) * 540) % 560) - 10;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.7)' : 'rgba(214,242,255,0.5)';
    const s = i % 4 === 0 ? 3 : 2;
    ctx.fillRect(Math.round(sx), Math.round(sy), s, s);
  }
}

/** 屏幕空间飘雪：不随相机移动，单独一层氛围。 */
export function drawIceAtmosphere(ctx, time) {
  for (let i = 0; i < 30; i += 1) {
    const sx = (hash(i + 301) * 980 + Math.sin(time * 0.6 + i * 1.7) * 30 + 960) % 960;
    const sy = ((time * (18 + hash(i + 311) * 26) + hash(i + 321) * 540) % 560) - 10;
    const a = 0.18 + 0.3 * hash(i + 331);
    ctx.fillStyle = `rgba(235,250,255,${a})`;
    const s = i % 5 === 0 ? 3 : 2;
    ctx.fillRect(Math.round(sx), Math.round(sy), s, s);
  }
}

// ------------------------------------------------------------------ 地形

function drawIceGroundSegment(ctx, seg) {
  const x = seg.x;
  const w = seg.w;
  // 深层冰体
  ctx.fillStyle = PAL.iceDark;
  ctx.fillRect(x, GROUND_TOP, w, 540 - GROUND_TOP);
  ctx.fillStyle = PAL.iceMid;
  ctx.fillRect(x, GROUND_TOP, w, 34);
  ctx.fillStyle = PAL.ice;
  ctx.fillRect(x, GROUND_TOP, w, 16);
  ctx.fillStyle = PAL.iceLight;
  ctx.fillRect(x, GROUND_TOP, w, 5);
  // 顶部积雪
  ctx.fillStyle = PAL.snow;
  ctx.fillRect(x, GROUND_TOP - 4, w, 6);
  ctx.fillStyle = PAL.snowShade;
  for (let i = 0; i < w; i += 46) {
    const h = 3 + hash(x + i) * 4;
    ctx.fillRect(x + i, GROUND_TOP - 4 - h + 3, 22 + hash(i) * 14, h);
  }
  // 冰面反光条与裂纹
  for (let i = 0; i < w; i += 88) {
    const rx = x + ((i + 20) % Math.max(1, w));
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(rx, GROUND_TOP + 7, 26, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(rx + 10, GROUND_TOP + 11, 10, 2);
  }
  for (let i = 0; i < w; i += 124) {
    const cx = x + i + 36;
    ctx.fillStyle = 'rgba(16,60,92,0.5)';
    ctx.fillRect(cx, GROUND_TOP + 16, 2, 14);
    ctx.fillRect(cx + 2, GROUND_TOP + 24, 8, 2);
    ctx.fillRect(cx - 6, GROUND_TOP + 20, 6, 2);
  }
  // 底部渐暗
  ctx.fillStyle = 'rgba(8,30,50,0.55)';
  ctx.fillRect(x, 512, w, 28);
}

function drawIcePlatform(ctx, p) {
  const ice = p.style === 'ice';
  const top = p.y;
  if (ice) {
    ctx.fillStyle = PAL.iceMid;
    ctx.fillRect(p.x, top, p.w, 14);
    ctx.fillStyle = PAL.ice;
    ctx.fillRect(p.x, top, p.w, 10);
    ctx.fillStyle = PAL.iceLight;
    ctx.fillRect(p.x, top, p.w, 3);
    ctx.fillStyle = PAL.snow;
    ctx.fillRect(p.x + 4, top - 3, p.w - 8, 4);
    // 垂挂的小冰凌
    ctx.fillStyle = PAL.iceLight;
    for (let i = 8; i < p.w - 8; i += 22) {
      const len = 5 + hash(p.x + i) * 8;
      ctx.beginPath();
      ctx.moveTo(p.x + i - 4, top + 14);
      ctx.lineTo(p.x + i + 4, top + 14);
      ctx.lineTo(p.x + i, top + 14 + len);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = PAL.rockDark;
    ctx.fillRect(p.x, top, p.w, 18);
    ctx.fillStyle = PAL.rock;
    ctx.fillRect(p.x, top, p.w, 13);
    ctx.fillStyle = PAL.rockLight;
    ctx.fillRect(p.x, top, p.w, 3);
    ctx.fillStyle = PAL.snow;
    ctx.fillRect(p.x - 2, top - 4, p.w + 4, 6);
    ctx.fillStyle = PAL.snowShade;
    ctx.fillRect(p.x - 2, top + 1, p.w + 4, 2);
    // 冰凌点缀
    ctx.fillStyle = PAL.iceLight;
    for (let i = 14; i < p.w - 10; i += 34) {
      ctx.fillRect(p.x + i, top + 17, 4, 4 + hash(p.x + i) * 6);
    }
  }
}

function drawIceSpikes(ctx, spike) {
  const n = Math.max(2, Math.round(spike.w / 18));
  const step = spike.w / n;
  for (let i = 0; i < n; i += 1) {
    const bx = spike.x + i * step;
    const h = spike.h + 4 + hash(spike.x + i) * 6;
    ctx.fillStyle = PAL.iceMid;
    ctx.beginPath();
    ctx.moveTo(bx, spike.y + spike.h);
    ctx.lineTo(bx + step / 2, spike.y + spike.h - h);
    ctx.lineTo(bx + step, spike.y + spike.h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PAL.iceLight;
    ctx.beginPath();
    ctx.moveTo(bx + step * 0.2, spike.y + spike.h);
    ctx.lineTo(bx + step / 2, spike.y + spike.h - h);
    ctx.lineTo(bx + step * 0.52, spike.y + spike.h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(Math.round(bx + step / 2 - 1), Math.round(spike.y + spike.h - h), 2, 5);
  }
}

function drawIceBlock(ctx, b, time) {
  const x = b.x;
  const y = b.y;
  const w = b.w;
  const h = b.h;
  const damaged = b.maxHp && b.hp < b.maxHp;
  // 阴影
  ctx.fillStyle = 'rgba(8,28,46,0.35)';
  ctx.fillRect(x + 4, y + h - 3, w, 5);
  // 冰体
  ctx.fillStyle = PAL.iceDark;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = PAL.iceMid;
  ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
  ctx.fillStyle = PAL.ice;
  ctx.fillRect(x + 4, y + 4, w - 8, h - 14);
  // 高光与斜向反光
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(x + 7, y + 7, 6, 22);
  ctx.fillRect(x + 15, y + 6, 3, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(x + w - 16, y + h - 20, 10, 3);
  // 受损裂纹
  if (damaged) {
    ctx.fillStyle = 'rgba(12,44,70,0.85)';
    ctx.fillRect(x + w / 2 - 1, y + 6, 3, 16);
    ctx.fillRect(x + w / 2 - 8, y + 22, 9, 3);
    ctx.fillRect(x + w / 2 + 2, y + 26, 3, 12);
    ctx.fillRect(x + w / 2 - 14, y + 34, 10, 3);
  }
  // 顶部积雪
  ctx.fillStyle = PAL.snow;
  ctx.fillRect(x - 2, y - 4, w + 4, 6);
  // 微弱闪烁
  const tw = 0.4 + 0.4 * Math.sin(time * 2.2 + x * 0.1);
  ctx.fillStyle = `rgba(255,255,255,${tw})`;
  ctx.fillRect(x + w - 12, y + 10, 3, 3);
}

export function drawIceTerrain(ctx, level, time) {
  // 深坑雾气
  for (const pit of level.pits) {
    ctx.fillStyle = PAL.abyss;
    ctx.fillRect(pit.x, GROUND_TOP - 4, pit.w, 540 - GROUND_TOP + 8);
    const g = ctx.createLinearGradient(0, GROUND_TOP, 0, 560);
    g.addColorStop(0, 'rgba(80,170,210,0.10)');
    g.addColorStop(1, 'rgba(6,20,36,0.95)');
    ctx.fillStyle = g;
    ctx.fillRect(pit.x - 2, GROUND_TOP - 4, pit.w + 4, 130);
    ctx.fillStyle = 'rgba(190,235,250,0.12)';
    for (let i = 0; i < 3; i += 1) {
      const mx = pit.x + 16 + i * 30 + Math.sin(time * 0.7 + i) * 8;
      ctx.fillRect(Math.round(mx), 508 + Math.sin(time + i) * 4, 30, 5);
    }
  }

  for (const solid of level.solids) {
    if (solid.kind === 'ground') drawIceGroundSegment(ctx, solid);
  }
  for (const plat of level.platforms) { if (!plat.camp) drawIcePlatform(ctx, plat); }
  for (const spike of level.hazards) drawIceSpikes(ctx, spike);
  for (const solid of level.solids) {
    if (solid.kind === 'block') drawIceBlock(ctx, solid, time);
  }

  // 场景装饰：地面雪堆与冰晶（不影响碰撞）
  for (let i = 0; i < 18; i += 1) {
    const dx = 180 + i * 290 + hash(i + 11) * 90;
    const seg = level.solids.find((s) => s.kind === 'ground' && dx > s.x + 30 && dx < s.x + s.w - 40);
    if (!seg) continue;
    const h = 10 + hash(i + 5) * 12;
    ctx.fillStyle = PAL.snow;
    ctx.beginPath();
    ctx.moveTo(dx - 22, GROUND_TOP);
    ctx.lineTo(dx - 6, GROUND_TOP - h);
    ctx.lineTo(dx + 12, GROUND_TOP - h * 0.7);
    ctx.lineTo(dx + 26, GROUND_TOP);
    ctx.closePath();
    ctx.fill();
    if (i % 4 === 0) {
      ctx.fillStyle = PAL.ice;
      ctx.fillRect(dx + 30, GROUND_TOP - 22, 5, 22);
      ctx.fillStyle = PAL.iceLight;
      ctx.fillRect(dx + 31, GROUND_TOP - 26, 3, 6);
      ctx.fillStyle = PAL.iceMid;
      ctx.fillRect(dx + 35, GROUND_TOP - 14, 4, 14);
    }
  }
}

// ------------------------------------------------------------------ 机关与物件

export function drawIceCheckpoint(ctx, cp, time) {
  const x = cp.x;
  const baseY = cp.y;
  const active = cp.active;
  // 底座
  ctx.fillStyle = 'rgba(10,30,48,0.35)';
  ctx.fillRect(x - 20, baseY - 4, 40, 6);
  ctx.fillStyle = PAL.rockDark;
  ctx.fillRect(x - 13, baseY - 14, 26, 14);
  ctx.fillStyle = PAL.rock;
  ctx.fillRect(x - 10, baseY - 30, 20, 18);
  ctx.fillStyle = PAL.snow;
  ctx.fillRect(x - 14, baseY - 34, 28, 5);
  ctx.fillStyle = PAL.rockLight;
  ctx.fillRect(x - 10, baseY - 30, 4, 15);
  // 顶部冰晶灯
  const glowColor = active ? PAL.crystalWarm : PAL.ice;
  const bob = Math.sin(time * 2 + x * 0.1) * 2;
  if (active) {
    ctx.fillStyle = 'rgba(255,229,138,0.16)';
    ctx.beginPath();
    ctx.arc(x, baseY - 50 + bob, 26 + Math.sin(time * 3) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = active ? '#ffe58a' : '#7fb9d8';
  ctx.beginPath();
  ctx.moveTo(x, baseY - 66 + bob);
  ctx.lineTo(x + 9, baseY - 50 + bob);
  ctx.lineTo(x, baseY - 36 + bob);
  ctx.lineTo(x - 9, baseY - 50 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = active ? '#fff7cf' : '#c9eaff';
  ctx.beginPath();
  ctx.moveTo(x, baseY - 62 + bob);
  ctx.lineTo(x + 4, baseY - 50 + bob);
  ctx.lineTo(x, baseY - 40 + bob);
  ctx.lineTo(x - 4, baseY - 50 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PAL.iceLight;
  ctx.fillRect(x - 13, baseY - 26, 4, 10);
}

export function drawCrystals(ctx, crystals, time) {
  for (const c of crystals) {
    if (c.taken) continue;
    const bob = Math.sin(time * 2.6 + c.x * 0.05) * 4;
    const cx = c.x;
    const cy = c.y + bob;
    // 光晕
    ctx.fillStyle = 'rgba(130,220,255,0.16)';
    ctx.beginPath();
    ctx.arc(cx, cy, 26 + Math.sin(time * 3) * 3, 0, Math.PI * 2);
    ctx.fill();
    // 冰晶本体
    ctx.fillStyle = PAL.crystalDeep;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 18);
    ctx.lineTo(cx + 11, cy - 2);
    ctx.lineTo(cx, cy + 18);
    ctx.lineTo(cx - 11, cy - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PAL.crystal;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 14);
    ctx.lineTo(cx + 7, cy - 2);
    ctx.lineTo(cx, cy + 13);
    ctx.lineTo(cx - 7, cy - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 1, cy - 10, 3, 8);
    // 旋转的小星点
    for (let i = 0; i < 3; i += 1) {
      const a = time * 1.8 + i * 2.1;
      ctx.fillStyle = i === 1 ? PAL.crystalWarm : '#ffffff';
      ctx.fillRect(Math.round(cx + Math.cos(a) * 20 - 1), Math.round(cy + Math.sin(a) * 12 - 1), 3, 3);
    }
  }
}

export function drawIcicles(ctx, icicles, time) {
  for (const ic of icicles) {
    if (ic.state === 'gone') continue;
    let ox = 0;
    let oy = 0;
    if (ic.state === 'warn') {
      ox = Math.sin(time * 60 + ic.x) * 2;
      oy = 2;
    }
    const x = ic.x + ox;
    const y = ic.y + oy;
    const w = ic.w;
    const h = ic.h;
    // 顶部挂冰
    ctx.fillStyle = PAL.iceLight;
    ctx.fillRect(x - 2, y - 8, w + 4, 8);
    // 冰柱主体（上宽下尖）
    ctx.fillStyle = ic.state === 'warn' ? '#ffffff' : PAL.ice;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w * 0.68, y + h * 0.5);
    ctx.lineTo(x + w / 2, y + h);
    ctx.lineTo(x + w * 0.3, y + h * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillRect(Math.round(x + w * 0.2), y + 2, 3, Math.round(h * 0.55));
    ctx.fillStyle = PAL.iceMid;
    ctx.fillRect(Math.round(x + w * 0.62), y + 2, 3, Math.round(h * 0.4));
    if (ic.state === 'warn') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(Math.round(x + w / 2 - 1), Math.round(y + h + 4), 2, 5);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(Math.round(x + w / 2 - 1), Math.round(y + h + 14), 2, 4);
    }
    if (ic.state === 'fall') {
      ctx.fillStyle = 'rgba(200,244,255,0.55)';
      ctx.fillRect(Math.round(x + w / 2 - 2), Math.round(y - 16), 4, 16);
    }
  }
}

export function drawIceBarrier(ctx, barrier, time) {
  if (!barrier || barrier.open) return;
  const x = barrier.x;
  const w = barrier.width;
  const top = barrier.top;
  const baseY = GROUND_TOP;
  // 晶柱结界：多根冰晶柱 + 中央锁形符文
  const pulse = 0.6 + 0.3 * Math.sin(time * 3.2);
  ctx.fillStyle = `rgba(120,200,255,${0.1 + 0.06 * pulse})`;
  ctx.fillRect(x - 26, top, w + 52, baseY - top);
  for (let i = 0; i < 4; i += 1) {
    const cx = x + (i + 0.5) * (w / 4);
    const h = 120 + (i % 2 ? 70 : 110);
    const yy = baseY - 8 - (i % 2 ? 40 : 0);
    ctx.fillStyle = i % 2 ? PAL.crystalDeep : '#3f66c8';
    ctx.beginPath();
    ctx.moveTo(cx, yy - h);
    ctx.lineTo(cx + 9, yy - h * 0.55);
    ctx.lineTo(cx + 6, yy - 8);
    ctx.lineTo(cx - 6, yy - 8);
    ctx.lineTo(cx - 9, yy - h * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = i % 2 ? PAL.crystal : '#8fd0ff';
    ctx.beginPath();
    ctx.moveTo(cx, yy - h + 12);
    ctx.lineTo(cx + 4, yy - h * 0.55);
    ctx.lineTo(cx + 2, yy - 12);
    ctx.lineTo(cx - 3, yy - 12);
    ctx.lineTo(cx - 4, yy - h * 0.55);
    ctx.closePath();
    ctx.fill();
  }
  // 横向能量栅
  for (let i = 0; i < 6; i += 1) {
    const ly = top + 40 + i * 52;
    if (ly > baseY - 6) break;
    ctx.fillStyle = `rgba(160,235,255,${0.35 + 0.3 * Math.sin(time * 4 + i)})`;
    ctx.fillRect(x - 4, Math.round(ly), w + 8, 3);
  }
  // 中央锁形符文
  const ly = 250;
  ctx.fillStyle = 'rgba(255,229,138,0.9)';
  ctx.fillRect(x + w / 2 - 9, ly - 4, 18, 16);
  ctx.fillRect(x + w / 2 - 6, ly - 14, 3, 10);
  ctx.fillRect(x + w / 2 + 3, ly - 14, 3, 10);
  ctx.fillRect(x + w / 2 - 6, ly - 14, 12, 3);
  ctx.fillStyle = '#2b1a0e';
  ctx.fillRect(x + w / 2 - 2, ly + 2, 4, 6);
}

export function drawIceGate(ctx, gate, open, time) {
  const left = gate.x;
  const w = gate.w;
  const cx = left + w / 2;
  // 门柱
  for (const side of [0, 1]) {
    const px = side === 0 ? left : left + w - 22;
    ctx.fillStyle = PAL.rockDark;
    ctx.fillRect(px, 150, 22, GROUND_TOP - 150);
    ctx.fillStyle = PAL.rock;
    ctx.fillRect(px + 3, 154, 12, GROUND_TOP - 158);
    ctx.fillStyle = PAL.snow;
    ctx.fillRect(px - 2, 146, 26, 8);
    ctx.fillStyle = PAL.iceLight;
    ctx.fillRect(px + 7, 170, 4, 60);
    ctx.fillStyle = PAL.crystal;
    ctx.fillRect(px + 6, 130, 8, 18);
  }
  // 门楣
  ctx.fillStyle = PAL.rockDark;
  ctx.fillRect(left - 4, 140, w + 8, 20);
  ctx.fillStyle = PAL.rock;
  ctx.fillRect(left - 2, 142, w + 4, 10);
  ctx.fillStyle = PAL.snow;
  ctx.fillRect(left - 6, 134, w + 12, 8);
  // 门内光幕
  const glow = open ? 0.55 + 0.25 * Math.sin(time * 3) : 0.2 + 0.08 * Math.sin(time * 2);
  ctx.fillStyle = open ? `rgba(140,240,255,${glow})` : `rgba(70,120,170,${glow})`;
  ctx.fillRect(left + 22, 160, w - 44, GROUND_TOP - 160);
  if (open) {
    for (let i = 0; i < 5; i += 1) {
      const sx = left + 34 + i * 16 + Math.sin(time * 2 + i) * 4;
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillRect(Math.round(sx), 190 + ((time * 40 + i * 50) % 230), 3, 10);
    }
    ctx.fillStyle = PAL.crystalWarm;
    ctx.fillRect(cx - 3, 128, 6, 10);
  } else {
    ctx.fillStyle = 'rgba(180,230,255,0.5)';
    ctx.fillRect(cx - 14, 240, 28, 6);
    ctx.fillRect(cx - 4, 232, 8, 22);
  }
}

export function drawEnemyShard(ctx, shard, time) {
  const x = Math.round(shard.x);
  const y = Math.round(shard.y);
  const ang = Math.atan2(shard.vy, shard.vx);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = 'rgba(160,235,255,0.25)';
  ctx.fillRect(-18, -4, 20, 8);
  ctx.fillStyle = PAL.crystalDeep;
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-2, -6);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-2, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PAL.crystal;
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-1, -4);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-1, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, -1, 4, 2);
  ctx.restore();
}

/** 冰洞滚球：带冰刺的雪球（替代森林荆棘球美术，滚动时旋转并飘落雪屑）。 */
export function drawSnowball(ctx, mover, time) {
  const cx = mover.x + mover.w / 2;
  const cy = mover.y + mover.h / 2;
  const r = mover.w / 2;

  ctx.fillStyle = 'rgba(8, 26, 44, 0.3)';
  ctx.beginPath();
  ctx.ellipse(cx, GROUND_TOP + 2, r + 4, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 滚动时从球体后方飘起的雪屑
  for (let i = 0; i < 3; i += 1) {
    const k = ((time * 1.6 + i * 0.37) % 1 + 1) % 1;
    const px = cx - mover.dir * (r + 2 + k * 14);
    const py = cy - 6 - k * 12 + i * 3;
    ctx.fillStyle = `rgba(226, 248, 255, ${0.75 * (1 - k)})`;
    ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
  }

  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));
  ctx.rotate((mover.x / r) * (mover.dir >= 0 ? 1 : -1));

  // 外圈冰刺
  ctx.fillStyle = '#5fb6de';
  for (let i = 0; i < 8; i += 1) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    ctx.beginPath();
    ctx.moveTo(r - 2, -4);
    ctx.lineTo(r + 6, 0);
    ctx.lineTo(r - 2, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // 雪球本体
  ctx.fillStyle = '#eefaff';
  ctx.beginPath();
  ctx.arc(0, 0, r + 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#bfe6f7';
  ctx.beginPath();
  ctx.arc(1.5, 2, r - 4, 0, Math.PI * 2);
  ctx.fill();
  // 高光与雪纹
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-r * 0.32, -r * 0.34, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(94, 168, 205, 0.75)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, r - 5, 0.5, 2.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r - 5, 3.4, 4.9);
  ctx.stroke();
  ctx.restore();
}

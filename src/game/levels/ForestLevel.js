// 森林关卡「微光森林」：地图数据、收集物/敌人布置，以及背景与地形美术。
// 第一阶段共三段区域：阳光森林 → 蘑菇山谷 → 古老遗迹。
// 所有美术均由 Canvas 2D 实时绘制，不依赖外部图片素材。

import { BOSS, FRUIT_TOTAL, PLAYER, WORLD } from '../config.js';

export const GROUND_TOP = WORLD.groundY;

export const REGIONS = Object.freeze([
  { id: 'sunlit', name: '阳光森林', en: 'SUNLIT WOODS', desc: '熟悉跳跃、冲刺和尾巴横扫吧', start: 0, end: 2400 },
  { id: 'mushroom', name: '蘑菇山谷', en: 'MUSHROOM VALLEY', desc: '小心深坑、尖刺和巡逻的史莱姆', start: 2400, end: 5000 },
  { id: 'ruins', name: '古老遗迹', en: 'ANCIENT RUINS', desc: '击败遗迹守卫，打开森林之门', start: 5000, end: WORLD.width },
]);

export function getRegionIndex(x) {
  if (x < 2400) return 0;
  if (x < 5000) return 1;
  return 2;
}

// ------------------------------------------------------------------ 地图数据

export const GROUND_SEGMENTS = Object.freeze([
  { x: 0, w: 2500 },
  { x: 2620, w: 830 },
  { x: 3570, w: 660 },
  { x: 4370, w: 930 },
  { x: 5410, w: 1890 },
]);

export const PITS = Object.freeze([
  { x: 2500, w: 120 },
  { x: 3450, w: 120 },
  { x: 4230, w: 140 },
  { x: 5300, w: 110 },
]);

export const PLATFORMS = Object.freeze([
  // 阳光森林
  { x: 430, y: 370, w: 150, style: 'wood' },
  { x: 720, y: 310, w: 120, style: 'wood' },
  { x: 1040, y: 370, w: 160, style: 'wood' },
  { x: 1400, y: 320, w: 140, style: 'wood' },
  { x: 1750, y: 380, w: 150, style: 'wood' },
  { x: 1980, y: 300, w: 120, style: 'wood' },
  // 蘑菇山谷
  { x: 2700, y: 360, w: 140, style: 'mushroom' },
  { x: 2920, y: 290, w: 130, style: 'mushroom' },
  { x: 3140, y: 230, w: 120, style: 'mushroom' },
  { x: 3340, y: 370, w: 110, style: 'mushroom' },
  { x: 3720, y: 360, w: 160, style: 'mushroom' },
  { x: 3960, y: 300, w: 130, style: 'mushroom' },
  { x: 4120, y: 240, w: 110, style: 'mushroom' },
  { x: 4600, y: 360, w: 160, style: 'mushroom' },
  { x: 4830, y: 280, w: 150, style: 'mushroom' },
  { x: 5040, y: 380, w: 130, style: 'mushroom' },
  // 古老遗迹
  { x: 5200, y: 370, w: 130, style: 'stone' },
  { x: 5560, y: 360, w: 140, style: 'stone' },
  { x: 5740, y: 300, w: 120, style: 'stone' },
  { x: 5880, y: 240, w: 120, style: 'stone' },
  { x: 6060, y: 340, w: 150, style: 'stone' },
  { x: 6640, y: 340, w: 150, style: 'stone' },
]);

export const SOLID_BLOCKS = Object.freeze([
  { id: 'block_1', x: 900, y: 418, w: 60, h: 50 },
  { id: 'block_2', x: 1850, y: 418, w: 56, h: 50 },
  { id: 'block_3', x: 4760, y: 418, w: 58, h: 50 },
]);

export const SPIKES = Object.freeze([
  { x: 1290, y: 448, w: 64, h: 20 },
  { x: 3265, y: 448, w: 60, h: 20 },
  { x: 5460, y: 448, w: 60, h: 20 },
]);

export const MOVER_DEFS = Object.freeze([
  { id: 'roller_1', x: 4460, y: GROUND_TOP - 32, w: 32, h: 32, minX: 4460, maxX: 4720, speed: 75, dir: 1 },
  { id: 'roller_2', x: 5730, y: GROUND_TOP - 32, w: 32, h: 32, minX: 5730, maxX: 5858, speed: 62, dir: -1 },
]);

export const CHECKPOINT_DEFS = Object.freeze([
  { id: 'cp_0', x: 120 },
  { id: 'cp_1', x: 2660 },
  { id: 'cp_2', x: 5432 },
  { id: 'cp_3', x: 5980 },
]);

export const BARRIER_DEF = Object.freeze({ x: 6840, width: 30, top: 70 });

export const GATE_DEF = Object.freeze({ x: 7040, w: 132, triggerX: 7068 });

const FRUIT_POSITIONS = [
  // 阳光森林
  { x: 780, y: 270, where: '林间高台' },
  { x: 1470, y: 280, where: '摇摆木台' },
  { x: 2040, y: 254, where: '树梢顶端' },
  // 蘑菇山谷
  { x: 3192, y: 188, where: '蘑菇云顶' },
  { x: 4175, y: 200, where: '隐藏高台' },
  { x: 5932, y: 196, where: '遗迹高台' },
  // 古老遗迹
  { x: 6135, y: 300, where: '守卫身侧' },
  { x: 6940, y: 384, where: '森林之门' },
];

function buildCoins() {
  const coins = [];
  let n = 0;
  const add = (x, y) => {
    n += 1;
    coins.push({ id: `coin_${n}`, x, y, dropped: false });
  };
  const row = (x, y, count, step = 32) => {
    for (let i = 0; i < count; i += 1) add(x + i * step, y);
  };
  const arc = (points) => points.forEach(([x, y]) => add(x, y));

  // ---------- 阳光森林
  row(280, 414, 5, 34);
  arc([[866, 394], [898, 368], [930, 350], [962, 368], [994, 394]]);
  row(456, 336, 4, 34);
  row(738, 276, 3, 32);
  row(1060, 336, 4, 34);
  row(1420, 286, 4, 34);
  row(1650, 420, 3, 32);
  row(1772, 346, 4, 34);
  add(1998, 268);
  add(2068, 268);
  row(2180, 414, 5, 34);

  // ---------- 蘑菇山谷
  arc([[2508, 418], [2532, 382], [2560, 358], [2588, 382], [2612, 418]]);
  row(2718, 326, 4, 32);
  row(2938, 256, 3, 34);
  add(3152, 200);
  add(3230, 200);
  arc([[3460, 416], [3484, 380], [3510, 356], [3536, 380], [3560, 416]]);
  row(3978, 266, 3, 34);
  add(4386, 414);
  add(4420, 414);
  row(4620, 326, 4, 32);
  add(4918, 246);
  add(4950, 246);
  row(5090, 414, 4, 34);
  row(5060, 346, 4, 32);
  arc([[5306, 416], [5330, 380], [5355, 354], [5380, 380], [5404, 416]]);

  // ---------- 古老遗迹
  arc([[5448, 420], [5470, 382], [5490, 354], [5510, 382], [5532, 420]]);
  row(5580, 326, 4, 32);
  row(5760, 266, 3, 32);
  add(5900, 206);
  add(5964, 206);
  add(6020, 414);
  add(6052, 414);
  // 击败守卫后，屏障后面的奖励
  row(6872, 424, 5, 32);

  return coins;
}

function buildFruits() {
  return FRUIT_POSITIONS.map((p, i) => ({ id: `fruit_${i + 1}`, x: p.x, y: p.y, where: p.where }));
}

function buildEnemies() {
  return [
    { id: 'slime_1', type: 'slime', x: 1620, y: GROUND_TOP - 30, minX: 1560, maxX: 1770, speed: 44, hp: 2, drop: 2 },
    { id: 'slime_2', type: 'slime', x: 3000, y: GROUND_TOP - 30, minX: 2880, maxX: 3140, speed: 48, hp: 2, drop: 2 },
    { id: 'slime_3', type: 'slime', x: 3745, y: 330, minX: 3726, maxX: 3838, speed: 36, hp: 2, drop: 2 },
    { id: 'slime_4', type: 'slime', x: 5100, y: GROUND_TOP - 30, minX: 5020, maxX: 5200, speed: 46, hp: 2, drop: 2 },
    { id: 'bat_1', type: 'bat', cx: 3040, cy: 195, ampX: 72, ampY: 22, speed: 1.7, hp: 1, drop: 1 },
    { id: 'bat_2', type: 'bat', cx: 4720, cy: 250, ampX: 42, ampY: 18, speed: 2.1, hp: 1, drop: 1 },
    { id: 'bat_3', type: 'bat', cx: 6250, cy: 220, ampX: 70, ampY: 22, speed: 1.9, hp: 1, drop: 1 },
    { id: 'boss', type: 'boss', x: BOSS.startX, y: GROUND_TOP - BOSS.height, w: BOSS.width, h: BOSS.height, hp: BOSS.maxHp, drop: 10 },
  ];
}

/** 每次开局/继续游戏都生成一份全新的运行时关卡状态，避免不同对局互相污染。 */
export function createLevelState() {
  return {
    solids: [
      ...GROUND_SEGMENTS.map((seg, i) => ({
        id: `ground_${i}`,
        kind: 'ground',
        x: seg.x,
        y: GROUND_TOP,
        w: seg.w,
        h: WORLD.height - GROUND_TOP,
      })),
      ...SOLID_BLOCKS.map((b) => ({ ...b, kind: 'block' })),
    ],
    platforms: PLATFORMS.map((p, i) => ({ ...p, id: `platform_${i}` })),
    hazards: SPIKES.map((s, i) => ({ ...s, id: `spike_${i}` })),
    movers: MOVER_DEFS.map((m) => ({ ...m })),
    pits: PITS.map((p) => ({ ...p })),
    coins: buildCoins(),
    fruits: buildFruits(),
    chest: { id: 'chest_1', x: 4850, y: 244, w: 40, h: 36, opened: false },
    checkpoints: CHECKPOINT_DEFS.map((c) => ({ id: c.id, x: c.x, y: GROUND_TOP, active: false })),
    enemies: buildEnemies(),
    barrier: { ...BARRIER_DEF, open: false },
    gate: { ...GATE_DEF },
    moverClock: 0,
  };
}

// ------------------------------------------------------------------ 通用像素绘制辅助

function hash(n) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/** 像素风椭圆：按行切分为整数矩形，避免平滑曲线带来的“矢量感”。 */
function pixelBlob(ctx, cx, cy, rx, ry, color, cell = 6) {
  ctx.fillStyle = color;
  const rows = Math.max(1, Math.round((ry * 2) / cell));
  const height = rows * cell;
  const top = cy - height / 2;
  for (let r = 0; r < rows; r += 1) {
    const rel = (r + 0.5) * cell - height / 2;
    const ny = rel / ry;
    if (Math.abs(ny) >= 1) continue;
    const half = Math.sqrt(1 - ny * ny) * rx;
    const q = Math.floor(half / cell) * cell;
    if (q <= 0) continue;
    const left = Math.round((cx - q) / cell) * cell;
    ctx.fillRect(left, Math.round(top + r * cell), q * 2, cell + 0.6);
  }
}

function drawSun(ctx, x, y, time) {
  ctx.save();
  ctx.globalAlpha = 0.32;
  ctx.fillStyle = '#fff5b8';
  pixelBlob(ctx, x, y, 78, 78, '#fff5b8', 10);
  ctx.globalAlpha = 0.55;
  pixelBlob(ctx, x, y, 58, 58, '#ffe98a', 8);
  ctx.globalAlpha = 1;
  pixelBlob(ctx, x, y, 42, 42, '#fff2a8', 6);
  pixelBlob(ctx, x - 8, y - 8, 22, 22, '#fffbe0', 6);
  // 缓慢旋转的像素光芒
  ctx.globalAlpha = 0.24;
  ctx.fillStyle = '#fff7c7';
  const pulse = 1 + Math.sin(time * 1.4) * 0.04;
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI) / 4 + time * 0.08;
    const inner = 54;
    const outer = 72 * pulse + (i % 2) * 6;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillRect(inner, -4, outer - inner, 8);
    ctx.restore();
  }
  ctx.restore();
}

function drawCloud(ctx, x, y, s) {
  // 底部阴影
  pixelBlob(ctx, x + 6 * s, y + 10 * s, 58 * s, 18 * s, '#cfeaff', 8 * s);
  // 云朵主体
  pixelBlob(ctx, x - 32 * s, y + 4 * s, 34 * s, 15 * s, '#ffffff', 8 * s);
  pixelBlob(ctx, x + 34 * s, y + 2 * s, 38 * s, 16 * s, '#ffffff', 8 * s);
  pixelBlob(ctx, x, y, 52 * s, 21 * s, '#ffffff', 8 * s);
  pixelBlob(ctx, x + 8 * s, y - 10 * s, 32 * s, 18 * s, '#ffffff', 8 * s);
  pixelBlob(ctx, x - 8 * s, y - 6 * s, 26 * s, 17 * s, '#ffffff', 8 * s);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillRect(Math.round(x - 46 * s), Math.round(y + 18 * s), Math.round(96 * s), Math.round(5 * s));
}

const CLOUD_LAYOUT = [
  { x: 80, y: 66, s: 1.0, speed: 6 },
  { x: 420, y: 108, s: 0.72, speed: 4.2 },
  { x: 700, y: 58, s: 0.9, speed: 7.2 },
  { x: 990, y: 126, s: 0.62, speed: 3.8 },
  { x: 1280, y: 78, s: 1.1, speed: 5.2 },
  { x: 1560, y: 112, s: 0.78, speed: 6.4 },
  { x: 1820, y: 62, s: 0.95, speed: 4.8 },
];

function drawClouds(ctx, camX, time, strength = 1) {
  const span = 2120;
  for (const cloud of CLOUD_LAYOUT) {
    let x = cloud.x - camX * 0.2 * strength - time * cloud.speed * strength;
    x = (((x + 300) % span) + span) % span - 300;
    if (x > -200 && x < VIEW_W + 200) {
      ctx.save();
      ctx.globalAlpha = 0.92;
      drawCloud(ctx, x, cloud.y, cloud.s);
      ctx.restore();
    }
  }
}

const VIEW_W = 960;

function drawMountain(ctx, cx, baseY, height, halfW, color, lightColor, snowColor) {
  // 主体
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx - halfW, baseY);
  ctx.lineTo(cx, baseY - height);
  ctx.lineTo(cx + halfW, baseY);
  ctx.closePath();
  ctx.fill();
  // 受光面
  ctx.fillStyle = lightColor;
  ctx.beginPath();
  ctx.moveTo(cx, baseY - height);
  ctx.lineTo(cx + halfW, baseY);
  ctx.lineTo(cx + halfW * 0.28, baseY);
  ctx.lineTo(cx - halfW * 0.06, baseY - height * 0.45);
  ctx.closePath();
  ctx.fill();
  // 雪顶
  ctx.fillStyle = snowColor;
  ctx.beginPath();
  ctx.moveTo(cx, baseY - height);
  ctx.lineTo(cx + halfW * 0.24, baseY - height * 0.76);
  ctx.lineTo(cx + halfW * 0.11, baseY - height * 0.79);
  ctx.lineTo(cx + halfW * 0.02, baseY - height * 0.7);
  ctx.lineTo(cx - halfW * 0.09, baseY - height * 0.8);
  ctx.lineTo(cx - halfW * 0.2, baseY - height * 0.74);
  ctx.lineTo(cx - halfW * 0.3, baseY - height * 0.84);
  ctx.closePath();
  ctx.fill();
}

function drawMountains(ctx, camX) {
  // 远层
  const spacingA = 470;
  const offA = -((camX * 0.1) % spacingA);
  for (let i = -1; i < 4; i += 1) {
    const cx = offA + i * spacingA + 130;
    drawMountain(ctx, cx, 438, 170 + (i % 2) * 26, 250, '#a7dbd2', '#8fc9bf', '#e9faf6');
  }
  // 近层
  const spacingB = 390;
  const offB = -((camX * 0.17) % spacingB);
  for (let i = -1; i < 5; i += 1) {
    const cx = offB + i * spacingB + 60;
    drawMountain(ctx, cx, 452, 112 + (i % 3) * 18, 210, '#7cbfa8', '#69b096', '#d6f1e8');
  }
}

function drawTree(ctx, x, baseY, scale, variant) {
  const palettes = [
    { dark: '#2f7d5d', mid: '#3e9a70', light: '#58b785', trunk: '#6d4a32', trunkDark: '#573823', trunkLight: '#8b6243' },
    { dark: '#2b756b', mid: '#3b9386', light: '#57b29f', trunk: '#6a4d39', trunkDark: '#523927', trunkLight: '#86654d' },
    { dark: '#357a51', mid: '#479a66', light: '#65ba7e', trunk: '#705036', trunkDark: '#583c27', trunkLight: '#8f6c4d' },
  ];
  const c = palettes[variant % palettes.length];
  const cell = Math.max(7, Math.round(8 * scale));
  const s = scale;

  // 树干
  ctx.fillStyle = c.trunkDark;
  ctx.fillRect(Math.round(x - 15 * s), Math.round(baseY - 150 * s), Math.round(30 * s), Math.round(152 * s));
  ctx.fillStyle = c.trunk;
  ctx.fillRect(Math.round(x - 12 * s), Math.round(baseY - 150 * s), Math.round(20 * s), Math.round(150 * s));
  ctx.fillStyle = c.trunkLight;
  ctx.fillRect(Math.round(x - 8 * s), Math.round(baseY - 148 * s), Math.round(5 * s), Math.round(140 * s));
  // 树根
  ctx.fillStyle = c.trunkDark;
  ctx.fillRect(Math.round(x - 24 * s), Math.round(baseY - 8 * s), Math.round(16 * s), Math.round(8 * s));
  ctx.fillRect(Math.round(x + 9 * s), Math.round(baseY - 8 * s), Math.round(18 * s), Math.round(8 * s));
  // 树干纹理
  ctx.fillStyle = 'rgba(40,24,14,0.35)';
  for (let i = 0; i < 5; i += 1) {
    const ty = baseY - (30 + i * 24) * s + hash(i + x) * 8;
    ctx.fillRect(Math.round(x - 4 * s + hash(i * 3 + x) * 8 * s), Math.round(ty), Math.round(2 * s), Math.round(9 * s));
  }

  // 树冠（深 → 中 → 亮）
  pixelBlob(ctx, x, baseY - 178 * s, 88 * s, 68 * s, c.dark, cell);
  pixelBlob(ctx, x - 54 * s, baseY - 150 * s, 52 * s, 40 * s, c.dark, cell);
  pixelBlob(ctx, x + 56 * s, baseY - 152 * s, 54 * s, 42 * s, c.dark, cell);
  pixelBlob(ctx, x - 4 * s, baseY - 188 * s, 70 * s, 54 * s, c.mid, cell);
  pixelBlob(ctx, x - 42 * s, baseY - 160 * s, 34 * s, 28 * s, c.mid, cell);
  pixelBlob(ctx, x + 44 * s, baseY - 164 * s, 32 * s, 26 * s, c.mid, cell);
  pixelBlob(ctx, x - 18 * s, baseY - 196 * s, 38 * s, 30 * s, c.light, cell);
  pixelBlob(ctx, x - 46 * s, baseY - 168 * s, 16 * s, 12 * s, c.light, cell);
  // 垂下的藤蔓
  ctx.fillStyle = c.dark;
  ctx.fillRect(Math.round(x - 66 * s), Math.round(baseY - 128 * s), Math.round(6 * s), Math.round(16 * s));
  ctx.fillRect(Math.round(x + 62 * s), Math.round(baseY - 126 * s), Math.round(6 * s), Math.round(20 * s));
}

const MID_TREES = Array.from({ length: 22 }, (_, i) => ({
  p: i * 218 + 70 + hash(i + 3) * 60,
  scale: 0.72 + hash(i + 21) * 0.38,
  variant: i % 3,
  baseY: 500 + hash(i + 44) * 12,
}));

const MUSHROOM_BACK = [
  { p: 760, s: 1.0, cap: '#ff8066', dark: '#d95b51' },
  { p: 1120, s: 0.78, cap: '#ffb04f', dark: '#dd8734' },
  { p: 1480, s: 1.12, cap: '#ff7d74', dark: '#d35558' },
  { p: 1860, s: 0.86, cap: '#ffa25a', dark: '#d97d3a' },
  { p: 2210, s: 1.02, cap: '#ff8570', dark: '#d45a4b' },
  { p: 2520, s: 0.8, cap: '#ffc35c', dark: '#e29a3e' },
];

const RUIN_BACK = [
  { p: 2330, s: 0.9, h: 190, broken: true, lean: -4 },
  { p: 2700, s: 1.0, h: 240, broken: false, lean: 0 },
  { p: 3060, s: 0.82, h: 170, broken: true, lean: 3 },
  { p: 3420, s: 1.08, h: 258, broken: false, lean: 0 },
  { p: 3800, s: 0.9, h: 205, broken: true, lean: -2 },
  { p: 4180, s: 1.04, h: 244, broken: false, lean: 0 },
  { p: 4540, s: 0.86, h: 188, broken: true, lean: 5 },
];

function drawGiantMushroom(ctx, x, baseY, s, cap, dark) {
  // 光晕
  ctx.save();
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = '#fff2cc';
  pixelBlob(ctx, x, baseY - 150 * s, 104 * s, 72 * s, '#fff2cc', 14 * s);
  ctx.restore();

  // 菌柄
  ctx.fillStyle = '#dcc8a2';
  ctx.fillRect(Math.round(x - 17 * s), Math.round(baseY - 150 * s), Math.round(34 * s), Math.round(150 * s));
  ctx.fillStyle = '#f3e6c8';
  ctx.fillRect(Math.round(x - 15 * s), Math.round(baseY - 150 * s), Math.round(20 * s), Math.round(150 * s));
  ctx.fillStyle = '#c6ad84';
  ctx.fillRect(Math.round(x - 20 * s), Math.round(baseY - 34 * s), Math.round(46 * s), Math.round(36 * s));
  ctx.fillStyle = 'rgba(120,90,55,0.25)';
  ctx.fillRect(Math.round(x + 6 * s), Math.round(baseY - 140 * s), Math.round(6 * s), Math.round(132 * s));
  // 菌褶
  ctx.fillStyle = '#c9a678';
  ctx.fillRect(Math.round(x - 66 * s), Math.round(baseY - 142 * s), Math.round(132 * s), Math.round(16 * s));

  // 菌盖
  pixelBlob(ctx, x, baseY - 152 * s, 88 * s, 42 * s, dark, 10 * s);
  pixelBlob(ctx, x, baseY - 162 * s, 82 * s, 34 * s, cap, 10 * s);
  pixelBlob(ctx, x - 24 * s, baseY - 172 * s, 36 * s, 16 * s, 'rgba(255,255,255,0.28)', 8 * s);
  // 斑点
  const spots = [
    [-46, -160, 12], [-6, -174, 15], [38, -160, 11], [12, -150, 8], [-28, -146, 7], [58, -148, 6],
  ];
  for (const [dx, dy, r] of spots) {
    pixelBlob(ctx, x + dx * s, baseY + dy * s, r * s, r * 0.7 * s, '#fff1d6', 5 * s);
  }
}

function drawRuinColumn(ctx, x, baseY, s, height, broken, lean) {
  const w = 44 * s;
  ctx.save();
  ctx.translate(x, baseY);
  ctx.rotate((lean * Math.PI) / 180);

  // 底部阴影与基座
  ctx.fillStyle = 'rgba(20,40,35,0.16)';
  ctx.fillRect(-w * 0.9, -5 * s, w * 1.9, 8 * s);
  ctx.fillStyle = '#7f776a';
  ctx.fillRect(-w * 0.82, -22 * s, w * 1.64, 22 * s);
  ctx.fillRect(-w * 0.66, -34 * s, w * 1.32, 14 * s);
  ctx.fillStyle = '#b6ab97';
  ctx.fillRect(-w * 0.78, -22 * s, w * 1.4, 5 * s);
  ctx.fillRect(-w * 0.62, -34 * s, w * 1.15, 4 * s);

  // 柱身
  const shaftTop = -(height - 40 * s);
  const shaftBottom = -34 * s;
  ctx.fillStyle = '#978f80';
  ctx.fillRect(-w * 0.55, shaftTop, w * 1.1, shaftBottom - shaftTop);
  ctx.fillStyle = '#b9af9c';
  ctx.fillRect(-w * 0.55, shaftTop, w * 0.3, shaftBottom - shaftTop);
  ctx.fillStyle = '#777064';
  ctx.fillRect(w * 0.32, shaftTop, w * 0.23, shaftBottom - shaftTop);
  // 凹槽
  ctx.fillStyle = 'rgba(70,62,52,0.35)';
  for (let i = -1; i <= 1; i += 1) {
    ctx.fillRect(i * w * 0.24 - 1.5 * s, shaftTop + 12 * s, Math.max(2, 3 * s), shaftBottom - shaftTop - 22 * s);
  }
  // 横向石缝
  ctx.fillStyle = 'rgba(60,54,46,0.34)';
  for (let yy = shaftTop + 34 * s; yy < shaftBottom - 10 * s; yy += 40 * s) {
    ctx.fillRect(-w * 0.55, Math.round(yy), w * 1.1, Math.max(2, 2 * s));
  }

  // 柱头（完整或断裂）
  if (!broken) {
    ctx.fillStyle = '#8c8477';
    ctx.fillRect(-w * 0.74, -(height - 16 * s), w * 1.48, 16 * s);
    ctx.fillStyle = '#c2b7a3';
    ctx.fillRect(-w * 0.7, -(height - 12 * s), w * 1.3, 5 * s);
    ctx.fillStyle = '#71695e';
    ctx.fillRect(-w * 0.6, -(height - 2 * s), w * 1.2, 3 * s);
  } else {
    ctx.fillStyle = '#8c8477';
    ctx.beginPath();
    ctx.moveTo(-w * 0.55, shaftTop);
    ctx.lineTo(-w * 0.15, shaftTop - 18 * s);
    ctx.lineTo(w * 0.2, shaftTop - 8 * s);
    ctx.lineTo(w * 0.55, shaftTop + 4 * s);
    ctx.closePath();
    ctx.fill();
  }

  // 苔藓与藤蔓
  ctx.fillStyle = '#6ea77a';
  ctx.fillRect(-w * 0.6, -34 * s - 26 * s, w * 0.45, 26 * s);
  ctx.fillRect(w * 0.22, -34 * s - 44 * s, w * 0.36, 16 * s);
  ctx.fillRect(-w * 0.62, -(height - 44 * s), w * 1.22, 8 * s);
  ctx.fillStyle = '#558c64';
  ctx.fillRect(-w * 0.5, shaftTop + 20 * s, 5 * s, 42 * s);
  ctx.fillRect(w * 0.4, shaftTop + 62 * s, 5 * s, 34 * s);
  // 发光符文
  ctx.fillStyle = 'rgba(140,235,255,0.55)';
  const runeY = shaftTop + 80 * s;
  ctx.fillRect(-4 * s, runeY, 8 * s, 20 * s);
  ctx.fillRect(-10 * s, runeY + 6 * s, 20 * s, 6 * s);
  ctx.restore();
}

function drawBrushLine(ctx, offset, baseY = 430) {
  ctx.fillStyle = '#57a987';
  ctx.fillRect(0, baseY, 960, 120);
  const start = -((offset % 150) + 150) % 150 - 150;
  for (let i = 0; i < 10; i += 1) {
    const x = start + i * 150;
    pixelBlob(ctx, x + 20, baseY + 6, 86, 44, i % 2 === 0 ? '#63b692' : '#5dae8c', 10);
    pixelBlob(ctx, x + 20, baseY - 8, 56, 32, '#74c3a0', 10);
  }
}

function drawForegroundGrass(ctx, camX, time) {
  // 画面最底部的草叶前景（屏幕坐标，轻微视差）——只占底部约 12px，不遮挡玩法信息。
  const offset = -((camX * 1.25) % 90);
  ctx.save();
  ctx.fillStyle = '#1f5a3d';
  for (let x = offset - 90; x < 990; x += 22) {
    const h = 7 + ((Math.abs(Math.sin(x * 12.9898)) * 9) | 0);
    ctx.fillRect(Math.round(x), 540 - h, 4, h);
    ctx.fillRect(Math.round(x + 7), 540 - h * 0.6, 3, h * 0.6);
    ctx.fillRect(Math.round(x + 13), 540 - h * 0.85, 3, h * 0.85);
  }
  ctx.restore();
  // 偶尔飘过的落叶（中景视差）
  ctx.save();
  for (let i = 0; i < 6; i += 1) {
    const span = 1120;
    const base = i * 190 + 60;
    const x = (((base - camX * 0.72 - time * (14 + i * 2)) % span) + span) % span - 80;
    const y = 160 + i * 46 + Math.sin(time * 1.2 + i) * 22;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,196,86,0.75)' : 'rgba(132,222,122,0.7)';
    ctx.fillRect(Math.round(x), Math.round(y), 6, 3);
    ctx.fillRect(Math.round(x + (i % 2 ? 2 : -2)), Math.round(y + 3), 4, 2);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ 关卡背景

export function drawBackdrop(ctx, camX, time) {
  // 天空色带
  ctx.fillStyle = '#58b8f4';
  ctx.fillRect(0, 0, 960, 90);
  ctx.fillStyle = '#6fcaf8';
  ctx.fillRect(0, 90, 960, 90);
  ctx.fillStyle = '#8fdcfc';
  ctx.fillRect(0, 180, 960, 90);
  ctx.fillStyle = '#b4eafb';
  ctx.fillRect(0, 270, 960, 90);
  ctx.fillStyle = '#d4f4f2';
  ctx.fillRect(0, 360, 960, 70);
  ctx.fillStyle = '#e2f8df';
  ctx.fillRect(0, 430, 960, 110);
  // 上方淡淡的像素色带过渡
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 0; y < 430; y += 30) ctx.fillRect(0, y, 960, 2);

  drawSun(ctx, 812 - camX * 0.04, 92, time);
  drawClouds(ctx, camX, time);
  drawMountains(ctx, camX);
  drawBrushLine(ctx, camX * 0.34);

  // 中景大树（视差 0.55）
  const treeShift = camX * 0.55;
  for (const tree of MID_TREES) {
    const sx = tree.p - treeShift;
    if (sx > -170 && sx < 1130) {
      drawTree(ctx, sx, tree.baseY, tree.scale, tree.variant);
    }
  }

  // 大蘑菇山谷的巨型蘑菇（视差 0.55）
  for (const m of MUSHROOM_BACK) {
    const sx = m.p - treeShift;
    if (sx > -180 && sx < 1140) {
      drawGiantMushroom(ctx, sx, 505, m.s, m.cap, m.dark);
    }
  }

  // 古老遗迹的残柱（视差 0.55）
  for (const col of RUIN_BACK) {
    const sx = col.p - treeShift;
    if (sx > -160 && sx < 1120) {
      drawRuinColumn(ctx, sx, 505, col.s, col.h, col.broken, col.lean);
    }
  }

  // 空气透视：一层很淡的暖色薄雾，让远景更柔和
  const haze = ctx.createLinearGradient(0, 250, 0, 470);
  haze.addColorStop(0, 'rgba(255,255,240,0)');
  haze.addColorStop(1, 'rgba(255,250,225,0.22)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 250, 960, 220);
}

export function drawForeground(ctx, camX, time) {
  drawForegroundGrass(ctx, camX, time);
}

// ------------------------------------------------------------------ 首页背景

export function drawMenuBackdrop(ctx, time) {
  // 天空
  ctx.fillStyle = '#4fb3f2';
  ctx.fillRect(0, 0, 960, 110);
  ctx.fillStyle = '#67c5f7';
  ctx.fillRect(0, 110, 960, 100);
  ctx.fillStyle = '#86d9fb';
  ctx.fillRect(0, 210, 960, 90);
  ctx.fillStyle = '#abe7fa';
  ctx.fillRect(0, 300, 960, 80);
  ctx.fillStyle = '#d3f3ee';
  ctx.fillRect(0, 380, 960, 92);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 0; y < 380; y += 30) ctx.fillRect(0, y, 960, 2);

  drawSun(ctx, 812, 94, time);
  drawClouds(ctx, 0, time, 0.75);
  drawMountains(ctx, 0);
  drawBrushLine(ctx, 20, 432);

  // 中景树：左右两侧 + 中间远处，给标题和小恐龙留出呼吸空间
  drawTree(ctx, 38, 500, 1.15, 0);
  drawTree(ctx, 498, 496, 0.72, 1);
  drawTree(ctx, 922, 504, 1.28, 2);
  drawTree(ctx, 604, 496, 0.58, 0);

  // 柔软的草坡
  ctx.fillStyle = '#8b5a37';
  ctx.fillRect(0, 500, 960, 40);
  ctx.fillStyle = '#3e9c4c';
  ctx.fillRect(0, 470, 960, 40);
  ctx.fillStyle = '#5ecb55';
  ctx.fillRect(0, 462, 960, 26);
  ctx.fillStyle = '#84e070';
  ctx.fillRect(0, 462, 960, 7);
  // 草坡起伏的边缘
  for (let x = 0; x < 960; x += 32) {
    const bump = hash(x * 0.37) * 6;
    ctx.fillStyle = '#5ecb55';
    ctx.fillRect(x, 456 - bump * 0.4, 26, 8 + bump);
  }
  // 草地上的亮色斑块
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < 14; i += 1) {
    const x = hash(i + 90) * 900;
    const y = 482 + hash(i + 30) * 22;
    ctx.fillRect(Math.round(x / 4) * 4, Math.round(y / 4) * 4, 28 + (i % 3) * 10, 5);
  }
  // 草丛
  ctx.fillStyle = '#2f8b45';
  for (let i = 0; i < 26; i += 1) {
    const x = 16 + hash(i + 7) * 930;
    const y = 458 + hash(i + 70) * 10;
    const h = 8 + hash(i + 15) * 12;
    ctx.fillRect(Math.round(x), Math.round(y - h), 3, Math.round(h));
    ctx.fillRect(Math.round(x + 6), Math.round(y - h * 0.7), 3, Math.round(h * 0.7));
    ctx.fillRect(Math.round(x - 5), Math.round(y - h * 0.6), 2, Math.round(h * 0.6));
  }
}

// ------------------------------------------------------------------ 地形与场景物件

function drawGroundSegment(ctx, seg) {
  const x = seg.x;
  const w = seg.w;
  const top = GROUND_TOP;
  const height = 540 - top;

  // 泥土
  ctx.fillStyle = '#7e5233';
  ctx.fillRect(x, top + 12, w, height - 12);
  ctx.fillStyle = '#8b5a37';
  ctx.fillRect(x, top + 14, w, 30);
  // 泥土纹理：按格子做确定性斑驳
  const startCol = Math.floor(x / 44);
  const endCol = Math.ceil((x + w) / 44);
  for (let col = startCol; col <= endCol; col += 1) {
    for (let row = 0; row < 3; row += 1) {
      const h1 = hash(col * 1.37 + row * 7.13);
      if (h1 < 0.48) continue;
      const px = Math.max(x + 3, col * 44 + (row % 2) * 18) + h1 * 6;
      const py = top + 26 + row * 17 + h1 * 6;
      if (px + 14 > x + w - 2) continue;
      ctx.fillStyle = h1 > 0.78 ? '#9c6b45' : '#6f472b';
      ctx.fillRect(Math.round(px / 2) * 2, Math.round(py / 2) * 2, 8 + Math.floor(h1 * 12), 5);
    }
  }
  // 埋在土里的小石头
  for (let i = 0; i < Math.floor(w / 190); i += 1) {
    const sx = x + 60 + hash(col0(x) + i * 13.7) * (w - 110);
    const sy = top + 34 + hash(col0(x) + i * 5.1) * 40;
    ctx.fillStyle = '#6a6258';
    ctx.fillRect(Math.round(sx), Math.round(sy), 14, 8);
    ctx.fillStyle = '#968e80';
    ctx.fillRect(Math.round(sx + 2), Math.round(sy + 1), 9, 4);
  }

  // 草皮
  ctx.fillStyle = '#3d9a4a';
  ctx.fillRect(x, top + 8, w, 7);
  ctx.fillStyle = '#4eb357';
  ctx.fillRect(x, top, w, 13);
  ctx.fillStyle = '#63cf5c';
  ctx.fillRect(x, top, w, 8);
  ctx.fillStyle = '#86e372';
  ctx.fillRect(x, top, w, 3);

  // 草皮边缘垂下的草簇
  for (let gx = Math.ceil(x / 18) * 18; gx < x + w - 4; gx += 18) {
    const h = 4 + Math.floor(hash(gx * 0.71) * 6);
    ctx.fillStyle = hash(gx * 1.91) > 0.5 ? '#4eb357' : '#3f9c4b';
    ctx.fillRect(gx, top + 11, 12, h);
    ctx.fillRect(gx + 4, top + 11 + h, 5, 3);
  }
  // 顶部亮色草尖
  for (let gx = Math.ceil((x + 8) / 26) * 26; gx < x + w - 8; gx += 26) {
    const jitter = Math.floor(hash(gx * 0.37) * 5);
    ctx.fillStyle = '#a2ef84';
    ctx.fillRect(gx + jitter, top - 2, 4, 4);
    ctx.fillRect(gx + jitter - 3, top, 3, 2);
  }
  // 地面两端的断崖（深坑边缘）
  ctx.fillStyle = '#5a3a22';
  ctx.fillRect(x, top + 12, 5, height - 12);
  ctx.fillRect(x + w - 5, top + 12, 5, height - 12);
  ctx.fillStyle = 'rgba(30,18,10,0.35)';
  ctx.fillRect(x, top + 12, 2, height - 12);
  ctx.fillRect(x + w - 2, top + 12, 2, height - 12);
}

function col0(x) {
  return x / 130 + 1.7;
}

function drawPlatform(ctx, p, index) {
  const { x, y, w } = p;
  const style = p.style || 'wood';

  if (style === 'wood') {
    // 底部阴影与木板
    ctx.fillStyle = '#5b3a22';
    ctx.fillRect(x + 4, y + 14, w - 8, 4);
    ctx.fillRect(x + 1, y + 12, w - 2, 4);
    ctx.fillStyle = '#96623a';
    ctx.fillRect(x, y + 5, w, 9);
    ctx.fillStyle = '#b77e4b';
    ctx.fillRect(x, y + 5, w, 3);
    ctx.fillStyle = 'rgba(70,42,22,0.45)';
    for (let sx = x + 26; sx < x + w - 8; sx += 30) ctx.fillRect(sx, y + 6, 2, 8);
    // 草顶
    ctx.fillStyle = '#48aa52';
    ctx.fillRect(x + 2, y + 2, w - 4, 5);
    ctx.fillStyle = '#6ed766';
    ctx.fillRect(x + 3, y, w - 6, 5);
    ctx.fillStyle = '#96eb7e';
    ctx.fillRect(x + 5, y, w - 10, 2);
    // 垂下的藤蔓
    ctx.fillStyle = '#3f8f57';
    const vines = Math.max(2, Math.floor(w / 70));
    for (let i = 0; i < vines; i += 1) {
      const vx = x + 12 + Math.round((i * (w - 24)) / Math.max(1, vines - 1));
      const len = 10 + Math.floor(hash(index * 3.1 + i) * 14);
      ctx.fillRect(vx, y + 15, 3, len);
      ctx.fillRect(vx + 3, y + 17 + len * 0.4, 3, 2);
      ctx.fillRect(vx - 2, y + 20 + len * 0.7, 3, 2);
    }
    return;
  }

  if (style === 'mushroom') {
    const caps = ['#ff8c62', '#ff6f6f', '#ffb257'];
    const darks = ['#d96345', '#d24c55', '#db8b37'];
    const lights = ['#ffb38e', '#ff9c9c', '#ffd489'];
    const v = index % 3;
    // 底部菌褶
    ctx.fillStyle = '#d9c49b';
    ctx.fillRect(x + 7, y + 12, w - 14, 6);
    ctx.fillRect(x + 3, y + 10, w - 6, 4);
    ctx.fillStyle = 'rgba(120,90,55,0.4)';
    for (let sx = x + 14; sx < x + w - 10; sx += 11) ctx.fillRect(sx, y + 12, 2, 5);
    // 菌盖
    ctx.fillStyle = darks[v];
    ctx.fillRect(x + 2, y + 5, w - 4, 6);
    ctx.fillRect(x, y + 8, w, 5);
    ctx.fillStyle = caps[v];
    ctx.fillRect(x + 5, y + 2, w - 10, 7);
    ctx.fillRect(x + 2, y + 6, w - 4, 4);
    ctx.fillStyle = lights[v];
    ctx.fillRect(x + 8, y, w - 16, 4);
    // 奶油斑点
    ctx.fillStyle = '#fff2d8';
    const spotCount = Math.max(2, Math.floor(w / 44));
    for (let i = 0; i < spotCount; i += 1) {
      const sx = x + 20 + Math.round((i * (w - 40)) / Math.max(1, spotCount - 1));
      ctx.fillRect(sx - 4, y + 1, 8, 4);
      ctx.fillRect(sx - 6, y + 2, 12, 2);
    }
    // 两端的圆润收边
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(x, y + 10, 2, 3);
    ctx.fillRect(x + w - 2, y + 10, 2, 3);
    return;
  }

  // stone
  ctx.fillStyle = '#5f594d';
  ctx.fillRect(x + 4, y + 13, w - 8, 5);
  ctx.fillStyle = '#7b7466';
  ctx.fillRect(x + 1, y + 10, w - 2, 6);
  ctx.fillStyle = '#9a917f';
  ctx.fillRect(x, y + 4, w, 8);
  ctx.fillStyle = '#b9af9b';
  ctx.fillRect(x + 2, y, w - 4, 5);
  ctx.fillStyle = '#dcd3bf';
  ctx.fillRect(x + 4, y, w - 8, 2);
  // 砖缝
  ctx.fillStyle = 'rgba(50,44,36,0.4)';
  for (let sx = x + 28; sx < x + w - 8; sx += 32) ctx.fillRect(sx, y + 5, 2, 6);
  ctx.fillRect(x + 14, y + 10, w - 28, 2);
  // 青苔
  ctx.fillStyle = '#6fb06d';
  ctx.fillRect(x + 2, y + 2, Math.min(30, w * 0.2), 4);
  ctx.fillRect(x + w - Math.min(26, w * 0.18), y + 3, Math.min(24, w * 0.16), 3);
  ctx.fillStyle = '#4f9159';
  ctx.fillRect(x + 3, y + 6, 6, 5);
  ctx.fillRect(x + w - 10, y + 7, 5, 6);
}

function drawSpike(ctx, spike) {
  const { x, y, w } = spike;
  const baseY = y + 20;
  // 阴影底座
  ctx.fillStyle = '#3b3038';
  ctx.fillRect(x - 3, baseY - 2, w + 6, 5);
  ctx.fillStyle = 'rgba(255,90,90,0.35)';
  ctx.fillRect(x - 1, baseY + 3, w + 2, 2);
  const count = Math.max(1, Math.floor(w / 15));
  const step = w / count;
  for (let i = 0; i < count; i += 1) {
    const sx = x + i * step;
    ctx.fillStyle = '#8f9aa6';
    ctx.beginPath();
    ctx.moveTo(sx + 1, baseY);
    ctx.lineTo(sx + step * 0.5, y);
    ctx.lineTo(sx + step * 0.72, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d6dee2';
    ctx.beginPath();
    ctx.moveTo(sx + step * 0.3, baseY);
    ctx.lineTo(sx + step * 0.5, y + 2);
    ctx.lineTo(sx + step * 0.56, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff4f0';
    ctx.fillRect(sx + step * 0.5 - 1, y, 2, 4);
  }
}

function drawStoneBlock(ctx, b) {
  const { x, y, w, h } = b;
  // 落在地面上的阴影
  ctx.fillStyle = 'rgba(20,30,20,0.22)';
  ctx.fillRect(x - 3, y + h - 4, w + 6, 5);
  // 石头主体
  ctx.fillStyle = '#675f52';
  ctx.fillRect(x + 4, y + 8, w - 8, h - 8);
  ctx.fillRect(x, y + 14, w, h - 14);
  ctx.fillStyle = '#8d8473';
  ctx.fillRect(x, y + 12, w, h - 20);
  ctx.fillRect(x + 4, y + 8, w - 10, h - 14);
  ctx.fillStyle = '#b2a893';
  ctx.fillRect(x + 4, y + 8, w - 22, 5);
  ctx.fillStyle = '#777063';
  ctx.fillRect(x + w - 12, y + 16, 8, 26);
  // 裂纹
  ctx.fillStyle = 'rgba(50,44,36,0.5)';
  ctx.fillRect(x + w * 0.42, y + 18, 3, 10);
  ctx.fillRect(x + w * 0.42 + 3, y + 26, 6, 3);
  ctx.fillRect(x + w * 0.68, y + 28, 2, 8);
  // 顶部草皮
  ctx.fillStyle = '#3f9c4b';
  ctx.fillRect(x + 4, y + 4, w - 8, 7);
  ctx.fillStyle = '#5ecb55';
  ctx.fillRect(x + 2, y, w - 4, 8);
  ctx.fillStyle = '#8de878';
  ctx.fillRect(x + 6, y, w - 12, 3);
  // 青苔条
  ctx.fillStyle = '#5cae5e';
  ctx.fillRect(x + 2, y + 9, 8, 8 + (w % 5));
  ctx.fillRect(x + w - 12, y + 8, 8, 6);
  ctx.fillRect(x + w * 0.3, y + 17, 7, 4);
}

function drawDecor(ctx, d) {
  const { x, y, type, variant, color } = d;
  if (type === 'grass') {
    const h = 8 + variant * 2;
    ctx.fillStyle = '#2f8b45';
    ctx.fillRect(x, y - h, 3, h);
    ctx.fillRect(x + 5, y - h * 0.75, 3, h * 0.75);
    ctx.fillStyle = '#3da550';
    ctx.fillRect(x - 4, y - h * 0.65, 2, h * 0.65);
    ctx.fillRect(x + 9, y - h * 0.5, 2, h * 0.5);
    return;
  }
  if (type === 'flower') {
    const h = 9 + variant;
    ctx.fillStyle = '#2f8b45';
    ctx.fillRect(x, y - h, 2, h);
    ctx.fillRect(x - 4, y - h + 4, 4, 2);
    ctx.fillStyle = color;
    ctx.fillRect(x - 4, y - h - 4, 4, 4);
    ctx.fillRect(x + 2, y - h - 4, 4, 4);
    ctx.fillRect(x - 1, y - h - 7, 4, 4);
    ctx.fillRect(x - 7, y - h - 1, 4, 4);
    ctx.fillRect(x + 5, y - h - 1, 4, 4);
    ctx.fillStyle = '#ffe27a';
    ctx.fillRect(x, y - h - 2, 2, 2);
    return;
  }
  if (type === 'mushroom') {
    ctx.fillStyle = '#efe2c4';
    ctx.fillRect(x - 2, y - 7, 5, 7);
    ctx.fillStyle = variant % 2 === 0 ? '#e85b50' : '#f08c3f';
    ctx.fillRect(x - 7, y - 10, 15, 4);
    ctx.fillRect(x - 5, y - 13, 11, 4);
    ctx.fillRect(x - 2, y - 15, 5, 2);
    ctx.fillStyle = '#fff3db';
    ctx.fillRect(x - 4, y - 12, 2, 2);
    ctx.fillRect(x + 2, y - 10, 2, 2);
    return;
  }
  // rock
  ctx.fillStyle = '#6f675b';
  ctx.fillRect(x - 7, y - 6, 14, 6);
  ctx.fillRect(x - 5, y - 9, 10, 4);
  ctx.fillStyle = '#a1998a';
  ctx.fillRect(x - 4, y - 8, 6, 3);
}

function isForbiddenDecorX(x) {
  const margin = 22;
  if (x < 34 || x > WORLD.width - 34) return true;
  for (const pit of PITS) {
    // 深坑边缘与警示牌
    if (x > pit.x - 68 && x < pit.x + pit.w + 24) return true;
  }
  for (const spike of SPIKES) {
    if (x > spike.x - margin && x < spike.x + spike.w + margin) return true;
  }
  for (const b of SOLID_BLOCKS) {
    if (x > b.x - margin && x < b.x + b.w + margin) return true;
  }
  for (const cp of CHECKPOINT_DEFS) {
    if (Math.abs(x - cp.x) < 30) return true;
  }
  if (x > BARRIER_DEF.x - 42 && x < BARRIER_DEF.x + BARRIER_DEF.width + 42) return true;
  if (x > GATE_DEF.x - 110 && x < GATE_DEF.x + GATE_DEF.w + 40) return true;
  return false;
}

const DECOR = (() => {
  const items = [];
  const flowerColors = ['#ff7c93', '#ffd44f', '#ffffff', '#ff9f5c', '#c9a0ff'];
  let seed = 0;
  for (const seg of GROUND_SEGMENTS) {
    let x = seg.x + 22;
    while (x < seg.x + seg.w - 22) {
      seed += 1;
      const r = hash(seed * 2.17 + 5.3);
      const px = Math.round(x + hash(seed * 1.91) * 18);
      if (!isForbiddenDecorX(px)) {
        if (r < 0.46) {
          items.push({ type: 'flower', x: px, y: GROUND_TOP, variant: Math.floor(hash(seed + 9) * 3), color: flowerColors[Math.floor(hash(seed + 3) * flowerColors.length)] });
        } else if (r < 0.76) {
          items.push({ type: 'grass', x: px, y: GROUND_TOP, variant: Math.floor(hash(seed + 5) * 3) });
        } else if (r < 0.91) {
          items.push({ type: 'mushroom', x: px, y: GROUND_TOP, variant: seed % 2 });
        } else {
          items.push({ type: 'rock', x: px, y: GROUND_TOP, variant: 0 });
        }
      }
      x += 46 + hash(seed * 5.73) * 36;
    }
  }
  return items;
})();

function drawPitSign(ctx, pit) {
  const x = pit.x - 34;
  const y = GROUND_TOP;
  ctx.fillStyle = '#5b3a22';
  ctx.fillRect(x - 2, y - 24, 4, 24);
  ctx.fillStyle = '#7d5533';
  ctx.fillRect(x - 1, y - 24, 2, 22);
  ctx.fillStyle = '#e9c46a';
  ctx.fillRect(x - 11, y - 40, 22, 17);
  ctx.fillStyle = '#3a2a1c';
  ctx.fillRect(x - 11, y - 40, 22, 2);
  ctx.fillRect(x - 11, y - 25, 22, 2);
  ctx.fillRect(x - 11, y - 40, 2, 17);
  ctx.fillRect(x + 9, y - 40, 2, 17);
  ctx.fillStyle = '#a4531f';
  ctx.fillRect(x - 6, y - 39, 2, 3);
  ctx.fillRect(x - 7, y - 35, 2, 3);
  ctx.fillRect(x - 6, y - 31, 2, 3);
  ctx.fillRect(x - 4, y - 32, 2, 3);
  ctx.fillRect(x - 5, y - 34, 2, 2);
  ctx.fillRect(x + 4, y - 39, 2, 3);
  ctx.fillRect(x + 3, y - 35, 2, 3);
  ctx.fillRect(x + 2, y - 32, 2, 3);
  ctx.fillRect(x + 4, y - 33, 2, 3);
  ctx.fillRect(x + 5, y - 36, 2, 2);
}

export function drawTerrain(ctx, level, time) {
  // 深坑底部：一层更深的雾气，强调“掉下去很危险”
  for (const pit of PITS) {
    const g = ctx.createLinearGradient(0, GROUND_TOP - 10, 0, 560);
    g.addColorStop(0, 'rgba(20,48,40,0.05)');
    g.addColorStop(0.55, 'rgba(16,40,34,0.4)');
    g.addColorStop(1, 'rgba(8,20,18,0.92)');
    ctx.fillStyle = g;
    ctx.fillRect(pit.x - 2, GROUND_TOP - 6, pit.w + 4, 130);
    // 坑底冒出的淡雾
    ctx.fillStyle = 'rgba(200,235,225,0.10)';
    for (let i = 0; i < 3; i += 1) {
      const mx = pit.x + 18 + i * 28 + Math.sin(time * 0.8 + i) * 8;
      ctx.fillRect(Math.round(mx), 512 + Math.sin(time + i) * 4, 30, 5);
    }
  }

  for (const seg of GROUND_SEGMENTS) drawGroundSegment(ctx, seg);
  for (const pit of PITS) drawPitSign(ctx, pit);
  for (let i = 0; i < PLATFORMS.length; i += 1) drawPlatform(ctx, PLATFORMS[i], i);
  for (const spike of SPIKES) drawSpike(ctx, spike);
  for (const block of SOLID_BLOCKS) drawStoneBlock(ctx, block);
  for (const d of DECOR) drawDecor(ctx, d);
}

export function drawMover(ctx, mover, time) {
  const cx = mover.x + mover.w / 2;
  const cy = mover.y + mover.h / 2;
  const r = mover.w / 2;

  // 地面影子
  ctx.fillStyle = 'rgba(20,25,20,0.22)';
  ctx.beginPath();
  ctx.ellipse(cx, GROUND_TOP + 2, r + 4, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  const angle = (mover.x / r) * (mover.dir >= 0 ? 1 : -1);
  ctx.rotate(angle);

  // 荆棘尖刺
  ctx.fillStyle = '#b3475e';
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(r - 2, -4);
    ctx.lineTo(r + 7, 0);
    ctx.lineTo(r - 2, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // 球体
  ctx.fillStyle = '#5c2d48';
  ctx.beginPath();
  ctx.arc(0, 0, r + 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a4468';
  ctx.beginPath();
  ctx.arc(0, 0, r - 2, 0, Math.PI * 2);
  ctx.fill();
  // 缠绕的藤刺
  ctx.strokeStyle = '#3d5b3f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, r - 4, 0.3, 2.4);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r - 4, 3.5, 5.6);
  ctx.stroke();
  ctx.fillStyle = '#ffda6b';
  for (let i = 0; i < 4; i += 1) {
    const a = i * 1.57 + 0.6;
    ctx.fillRect(Math.cos(a) * 5 - 2, Math.sin(a) * 5 - 2, 4, 4);
  }
  // 中心红色警示核
  ctx.fillStyle = '#ff5f5f';
  ctx.beginPath();
  ctx.arc(0, 0, 4.5 + Math.sin(time * 6) * 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd0c2';
  ctx.fillRect(-2, -3, 3, 2);
  ctx.restore();
}

export function drawCheckpoint(ctx, cp, time) {
  const x = cp.x;
  const baseY = cp.y;
  const active = cp.active;

  // 未激活：安静的石灯笼；激活后：暖黄色灯光 + 光晕
  if (active) {
    const pulse = 1 + Math.sin(time * 3) * 0.1;
    const g = ctx.createRadialGradient(x, baseY - 50, 4, x, baseY - 50, 62 * pulse);
    g.addColorStop(0, 'rgba(255,214,102,0.55)');
    g.addColorStop(0.5, 'rgba(255,194,84,0.18)');
    g.addColorStop(1, 'rgba(255,194,84,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 70, baseY - 120, 140, 140);
  }

  // 阴影
  ctx.fillStyle = 'rgba(20,25,20,0.2)';
  ctx.beginPath();
  ctx.ellipse(x, baseY + 1, 20, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // 底座
  ctx.fillStyle = '#69645a';
  ctx.fillRect(x - 16, baseY - 6, 32, 6);
  ctx.fillStyle = '#8e887a';
  ctx.fillRect(x - 12, baseY - 10, 24, 5);
  ctx.fillStyle = '#b4ad9b';
  ctx.fillRect(x - 10, baseY - 10, 18, 2);
  // 石柱
  ctx.fillStyle = '#6c665b';
  ctx.fillRect(x - 5, baseY - 40, 10, 30);
  ctx.fillStyle = '#9a9485';
  ctx.fillRect(x - 5, baseY - 40, 6, 30);
  ctx.fillStyle = '#7d7669';
  ctx.fillRect(x - 12, baseY - 44, 24, 5);
  // 灯箱
  ctx.fillStyle = active ? '#5a4325' : '#555c59';
  ctx.fillRect(x - 13, baseY - 68, 26, 24);
  ctx.fillStyle = active ? '#ffd86b' : '#77817c';
  ctx.fillRect(x - 9, baseY - 64, 18, 16);
  if (active) {
    ctx.fillStyle = '#fff6c8';
    ctx.fillRect(x - 6, baseY - 62, 12, 9);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(x - 5, baseY - 53, 10, 4);
    ctx.fillStyle = '#ff9a3c';
    ctx.fillRect(x - 1, baseY - 57, 3, 6);
    ctx.fillRect(x - 4, baseY - 55, 9, 3);
  } else {
    ctx.fillStyle = '#66706b';
    ctx.fillRect(x - 6, baseY - 61, 12, 10);
  }
  // 灯箱木格
  ctx.fillStyle = active ? '#6b4c26' : '#454b49';
  ctx.fillRect(x - 1, baseY - 64, 2, 16);
  ctx.fillRect(x - 9, baseY - 57, 18, 2);
  // 屋顶
  ctx.fillStyle = active ? '#7a5630' : '#5b5b55';
  ctx.fillRect(x - 17, baseY - 74, 34, 6);
  ctx.fillRect(x - 12, baseY - 80, 24, 6);
  ctx.fillRect(x - 5, baseY - 86, 10, 6);
  ctx.fillStyle = active ? '#a67944' : '#77766e';
  ctx.fillRect(x - 14, baseY - 74, 28, 2);
  ctx.fillRect(x - 9, baseY - 79, 18, 2);
  // 顶珠
  ctx.fillStyle = active ? '#ffe18a' : '#8b8a80';
  ctx.fillRect(x - 3, baseY - 92, 6, 6);

  if (active) {
    // 向上飘的光点
    for (let i = 0; i < 3; i += 1) {
      const phase = (time * 0.55 + i * 0.37) % 1;
      const px = x - 10 + i * 10 + Math.sin(time * 2 + i) * 4;
      const py = baseY - 52 - phase * 42;
      ctx.globalAlpha = (1 - phase) * 0.75;
      ctx.fillStyle = '#ffe9a3';
      ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
    }
    ctx.globalAlpha = 1;
    // 激活的小勾标记
    ctx.fillStyle = '#ffe27a';
    ctx.fillRect(x - 8, baseY - 29, 3, 3);
    ctx.fillRect(x - 5, baseY - 26, 3, 3);
    ctx.fillRect(x - 2, baseY - 23, 3, 3);
    ctx.fillRect(x + 1, baseY - 26, 3, 3);
    ctx.fillRect(x + 4, baseY - 29, 3, 3);
    ctx.fillRect(x + 7, baseY - 32, 3, 3);
  }
}

export function drawChest(ctx, chest, time) {
  const { x, y, w, h } = chest;
  const opened = chest.opened;

  if (opened) {
    const glow = 0.25 + Math.sin(time * 2.4) * 0.06;
    const g = ctx.createRadialGradient(x + w / 2, y + 10, 2, x + w / 2, y + 10, 48);
    g.addColorStop(0, `rgba(255,226,122,${glow + 0.2})`);
    g.addColorStop(1, 'rgba(255,226,122,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 30, y - 40, w + 60, 86);
  }

  // 阴影
  ctx.fillStyle = 'rgba(20,20,20,0.2)';
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h, w * 0.55, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // 箱体
  ctx.fillStyle = '#5c3a22';
  ctx.fillRect(x + 2, y + 15, w - 4, h - 15);
  ctx.fillRect(x, y + 19, w, h - 22);
  ctx.fillStyle = '#996238';
  ctx.fillRect(x + 4, y + 18, w - 8, h - 22);
  ctx.fillStyle = '#7d4e2c';
  for (let sx = x + 12; sx < x + w - 6; sx += 10) ctx.fillRect(sx, y + 20, 2, h - 26);
  // 金属包边
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(x + 4, y + 18, 5, h - 20);
  ctx.fillRect(x + w - 9, y + 18, 5, h - 20);
  ctx.fillRect(x + 2, y + h - 5, w - 4, 4);
  ctx.fillStyle = '#ffe28a';
  ctx.fillRect(x + 4, y + 18, 2, h - 20);

  if (!opened) {
    // 盖子
    ctx.fillStyle = '#5c3a22';
    ctx.fillRect(x, y + 8, w, 12);
    ctx.fillRect(x + 3, y + 3, w - 6, 7);
    ctx.fillStyle = '#ad7042';
    ctx.fillRect(x + 3, y + 8, w - 6, 8);
    ctx.fillRect(x + 6, y + 4, w - 12, 5);
    ctx.fillStyle = '#ca8a56';
    ctx.fillRect(x + 8, y + 5, w - 18, 2);
    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(x + 4, y + 6, 5, 13);
    ctx.fillRect(x + w - 9, y + 6, 5, 13);
    // 锁
    ctx.fillStyle = '#3e3327';
    ctx.fillRect(x + w / 2 - 5, y + 12, 10, 11);
    ctx.fillStyle = '#ffe28a';
    ctx.fillRect(x + w / 2 - 3, y + 14, 6, 6);
    ctx.fillStyle = '#6b4a1e';
    ctx.fillRect(x + w / 2 - 1, y + 17, 2, 3);
  } else {
    // 打开的盖子（向后翻）
    ctx.fillStyle = '#5c3a22';
    ctx.fillRect(x + 2, y - 2, w - 4, 10);
    ctx.fillRect(x, y - 8, w, 7);
    ctx.fillStyle = '#ad7042';
    ctx.fillRect(x + 4, y - 7, w - 8, 6);
    ctx.fillRect(x + 4, y - 1, w - 8, 5);
    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(x + 4, y - 7, 5, 12);
    ctx.fillRect(x + w - 9, y - 7, 5, 12);
    // 箱内金光
    ctx.fillStyle = '#ffe58f';
    ctx.fillRect(x + 6, y + 12, w - 12, 5);
    ctx.fillStyle = '#fff8d8';
    ctx.fillRect(x + 12, y + 11, w - 24, 2);
    // 飘出的星点
    for (let i = 0; i < 4; i += 1) {
      const phase = (time * 0.45 + i * 0.27) % 1;
      ctx.globalAlpha = (1 - phase) * 0.85;
      ctx.fillStyle = i % 2 ? '#ffe27a' : '#fff7d0';
      const px = x + 8 + i * 8 + Math.sin(time * 2 + i) * 4;
      const py = y + 6 - phase * 32;
      ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
    }
    ctx.globalAlpha = 1;
  }
}

export function drawBarrier(ctx, barrier, time) {
  if (barrier.open) return;
  const x = barrier.x;
  const top = barrier.top;
  const baseY = GROUND_TOP;

  // 紫色能量场
  const g = ctx.createLinearGradient(0, top, 0, baseY);
  g.addColorStop(0, 'rgba(140,90,255,0)');
  g.addColorStop(0.25, 'rgba(150,100,255,0.22)');
  g.addColorStop(0.8, 'rgba(150,100,255,0.34)');
  g.addColorStop(1, 'rgba(110,70,220,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(x - 22, top, 52, baseY - top);

  // 缠绕的荆棘藤蔓
  const strands = [-11, 0, 11];
  strands.forEach((offset, si) => {
    for (let y = top + 30; y < baseY + 4; y += 16) {
      const sway = Math.sin(y * 0.035 + time * 1.4 + si * 1.3) * 5;
      const px = x + offset + sway;
      const alpha = y < top + 70 ? (y - top) / 55 : 1;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.fillStyle = si === 1 ? '#2c6b44' : '#347a4f';
      ctx.fillRect(Math.round(px - 4), y, 9, 17);
      ctx.fillStyle = '#4ea468';
      ctx.fillRect(Math.round(px - 3), y + 2, 3, 12);
      // 刺
      ctx.fillStyle = '#c7a4ff';
      if ((y / 16 + si) % 2 < 1) {
        ctx.beginPath();
        ctx.moveTo(Math.round(px + 4), y + 5);
        ctx.lineTo(Math.round(px + 12), y + 9);
        ctx.lineTo(Math.round(px + 4), y + 12);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(Math.round(px - 4), y + 6);
        ctx.lineTo(Math.round(px - 12), y + 10);
        ctx.lineTo(Math.round(px - 4), y + 13);
        ctx.closePath();
        ctx.fill();
      }
    }
  });
  ctx.globalAlpha = 1;

  // 能量符文
  const pulse = 0.55 + Math.sin(time * 3) * 0.25;
  for (let i = 0; i < 3; i += 1) {
    const ry = 210 + i * 88;
    ctx.save();
    ctx.translate(x, ry);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = `rgba(210,180,255,${pulse})`;
    ctx.fillRect(-6, -6, 12, 12);
    ctx.fillStyle = `rgba(255,255,255,${pulse})`;
    ctx.fillRect(-2, -2, 4, 4);
    ctx.restore();
  }

  // 顶部提示牌
  const label = '藤蔓封印';
  ctx.font = 'bold 13px "Microsoft YaHei", "PingFang SC", sans-serif';
  const tw = ctx.measureText(label).width;
  const bw = tw + 24;
  ctx.fillStyle = 'rgba(30,16,52,0.82)';
  roundRectPath(ctx, x - bw / 2, top + 72, bw, 28, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(214,180,255,0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f1ddff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, top + 87);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // 地面处的紫光
  const baseGlow = ctx.createRadialGradient(x, baseY, 4, x, baseY, 60);
  baseGlow.addColorStop(0, 'rgba(180,130,255,0.4)');
  baseGlow.addColorStop(1, 'rgba(180,130,255,0)');
  ctx.fillStyle = baseGlow;
  ctx.fillRect(x - 60, baseY - 40, 120, 60);
}

export function drawGate(ctx, gate, time) {
  const left = gate.x;
  const right = gate.x + gate.w;
  const cx = left + gate.w / 2;
  const topY = 292;
  const baseY = GROUND_TOP;

  // 传送门光晕
  const pulse = 0.8 + Math.sin(time * 2.2) * 0.08;
  const halo = ctx.createRadialGradient(cx, 390, 16, cx, 390, 150 * pulse);
  halo.addColorStop(0, 'rgba(255,239,170,0.46)');
  halo.addColorStop(0.45, 'rgba(120,235,225,0.24)');
  halo.addColorStop(1, 'rgba(120,235,225,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(cx - 160, 240, 320, 300);

  // 门内光幕
  const portalX = left + 26;
  const portalW = gate.w - 52;
  const portalTop = 322;
  const pg = ctx.createLinearGradient(0, portalTop, 0, baseY);
  pg.addColorStop(0, 'rgba(170,248,240,0.62)');
  pg.addColorStop(0.45, 'rgba(246,240,160,0.7)');
  pg.addColorStop(1, 'rgba(255,213,94,0.9)');
  ctx.fillStyle = pg;
  ctx.fillRect(portalX, portalTop, portalW, baseY - portalTop);
  // 门内竖向光带
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (let i = 0; i < 3; i += 1) {
    const bx = portalX + 12 + i * 22 + Math.sin(time * 1.6 + i) * 4;
    ctx.fillRect(Math.round(bx), portalTop + 8, 5, baseY - portalTop - 16);
  }
  // 上升的光点
  for (let i = 0; i < 10; i += 1) {
    const phase = (time * 0.35 + hash(i * 3.3)) % 1;
    const px = portalX + 6 + hash(i + 40) * (portalW - 12) + Math.sin(time * 2 + i) * 4;
    const py = baseY - 6 - phase * (baseY - portalTop - 8);
    ctx.globalAlpha = (1 - phase) * 0.85;
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#fff2a6';
    ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
  }
  ctx.globalAlpha = 1;

  // 石柱
  const pillar = (px) => {
    ctx.fillStyle = '#5f594d';
    ctx.fillRect(px + 20, topY + 6, 8, baseY - topY - 6);
    ctx.fillStyle = '#9b927f';
    ctx.fillRect(px, topY, 22, baseY - topY);
    ctx.fillStyle = '#c2b8a2';
    ctx.fillRect(px, topY, 7, baseY - topY);
    ctx.fillStyle = '#766e60';
    for (let yy = topY + 26; yy < baseY - 10; yy += 34) ctx.fillRect(px + 2, yy, 18, 2);
    // 基座与柱头
    ctx.fillStyle = '#7d7567';
    ctx.fillRect(px - 5, baseY - 12, 32, 12);
    ctx.fillStyle = '#b1a792';
    ctx.fillRect(px - 4, baseY - 12, 26, 4);
    ctx.fillStyle = '#766e60';
    ctx.fillRect(px - 4, topY - 8, 30, 8);
    ctx.fillStyle = '#b8ae99';
    ctx.fillRect(px - 4, topY - 8, 30, 3);
    // 青苔
    ctx.fillStyle = '#66aa6b';
    ctx.fillRect(px - 2, topY + 8, 8, 16);
    ctx.fillRect(px + 12, baseY - 26, 9, 14);
    ctx.fillRect(px + 2, topY - 6, 14, 4);
  };
  pillar(left + 4);
  pillar(right - 26);

  // 拱门
  ctx.fillStyle = '#7d7567';
  ctx.fillRect(left + 4, topY - 24, gate.w - 8, 24);
  ctx.fillStyle = '#b2a893';
  ctx.fillRect(left + 6, topY - 24, gate.w - 12, 5);
  ctx.fillStyle = '#6a6357';
  ctx.fillRect(left + 8, topY - 4, gate.w - 16, 4);
  // 拱顶青苔与藤蔓
  ctx.fillStyle = '#62b067';
  ctx.fillRect(left + 10, topY - 26, 36, 5);
  ctx.fillRect(right - 52, topY - 26, 42, 5);
  ctx.fillRect(right - 44, topY - 18, 5, 24);
  ctx.fillRect(left + 26, topY - 18, 5, 30);
  // 拱顶石块纹理
  ctx.fillStyle = 'rgba(60,54,46,0.35)';
  for (let sx = left + 34; sx < right - 26; sx += 28) ctx.fillRect(sx, topY - 22, 2, 19);

  // 拱心石与标题
  ctx.fillStyle = '#d6cbb4';
  ctx.fillRect(cx - 24, topY - 36, 48, 32);
  ctx.fillStyle = '#8e8575';
  ctx.fillRect(cx - 20, topY - 10, 40, 4);
  ctx.fillStyle = '#7c7362';
  ctx.fillRect(cx - 8, topY - 30, 16, 10);
  ctx.fillStyle = '#ffe27a';
  ctx.fillRect(cx - 4, topY - 28, 8, 6);

  ctx.font = 'bold 19px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(44,42,28,0.9)';
  ctx.strokeText('终点', cx, topY - 2);
  ctx.fillStyle = '#fff3c4';
  ctx.fillText('终点', cx, topY - 2);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // 门前台阶
  ctx.fillStyle = '#8f8675';
  ctx.fillRect(portalX - 8, baseY - 5, portalW + 16, 5);
  ctx.fillStyle = '#bdb39f';
  ctx.fillRect(portalX - 6, baseY - 5, portalW + 12, 2);
}

// 终章「生命源境」：第五章关卡数据、终章机制与原创像素美术（全部 Canvas 2D 实时绘制）。
// 与前面四章共用同一套物理、战斗、收集框架，通过关卡状态里的专属字段实现差异化：
//   - 连续的石板回廊地面（无深坑），沿途布置悬空的「根须台」，需要跳跃 / 二段跳（三段跳）摘取星星果实
//   - 残响之灵（echo，远程残响弹）与少量苔藓史莱姆把守回廊与回响之径
//   - 终盘 Boss「枯寂 · THE WITHERING」（variant:'eon'，四力失衡的回声）：悬浮在源核之心，四招循环
//     归寂坠击（slam）→ 归寂回响（burst）→ 归寂横扫（strike）→ 侵蚀领域（field）；半血后进入二阶段提速
//   - 侵蚀领域（level.erosions）：预警圈 → 喷涌的黑紫色侵蚀柱，跳起或离开即可躲避
//   - 归寂屏障（barrier）→ 生命源境之门（gate）：让枯寂平息后屏障消散，走向新生之门迎来结局
//   - 四位伙伴（苔苔 / 霜霜 / 焰焰 / 云云）在终章跟随豆豆并提供同行助力（另见 Companions.js）
// 三段节奏：寂静回廊（熟悉残响之灵与根须台）→ 回响之径（连续高台与精英残响）→ 源核之心（Boss 战 → 归寂屏障 → 新生之门）。

import { WORLD } from '../config.js';
import { GROUND_TOP } from './ForestLevel.js';

export const GENESIS_WORLD_WIDTH = 5600;

export const GENESIS_REGIONS = Object.freeze([
  { id: 'hall', name: '寂静回廊', en: 'SILENT HALL', desc: '四力交汇之前的寂静之地，残响之灵在廊柱间游荡', start: 0, end: 1900 },
  { id: 'echo', name: '回响之径', en: 'ECHOING PATH', desc: '归寂的回响越来越近，沿着根须与光脉一路向前', start: 1900, end: 3900 },
  { id: 'core', name: '源核之心', en: 'HEART OF GENESIS', desc: '生命源核就在前方：面对枯寂 · THE WITHERING，让四力重归循环', start: 3900, end: GENESIS_WORLD_WIDTH },
]);

export function getGenesisRegionIndex(x) {
  if (x < 1900) return 0;
  if (x < 3900) return 1;
  return 2;
}

// ------------------------------------------------------------------ 地图数据

// 悬空根须台：承载星星果实、宝箱与 Boss 战中的落脚点
const PLATFORM_DEFS = [
  // 寂静回廊
  { x: 420, y: 372, w: 140, style: 'root' },
  { x: 700, y: 310, w: 120, style: 'root' },
  { x: 1080, y: 360, w: 140, style: 'root' },
  { x: 1380, y: 296, w: 120, style: 'root' },
  { x: 1680, y: 352, w: 140, style: 'root' },
  // 回响之径
  { x: 2050, y: 356, w: 140, style: 'root' },
  { x: 2330, y: 292, w: 130, style: 'root' },
  { x: 2620, y: 352, w: 130, style: 'root' },
  { x: 2910, y: 296, w: 130, style: 'root' },
  { x: 3200, y: 236, w: 120, style: 'root' },
  { x: 3480, y: 344, w: 140, style: 'root' },
  { x: 3720, y: 286, w: 110, style: 'root' },
  // 源核之心（含竞技场高台，可躲开归寂坠击的地面冲击与侵蚀领域）
  { x: 4040, y: 340, w: 110, style: 'root' },
  { x: 4300, y: 296, w: 120, style: 'root' },
  { x: 4560, y: 340, w: 110, style: 'root' },
  // 新生之环
  { x: 4960, y: 338, w: 130, style: 'root' },
  { x: 5230, y: 296, w: 120, style: 'root' },
];

const CHECKPOINT_DEFS = [
  { id: 'cp_0', x: 110 },
  { id: 'cp_1', x: 1880 },
  { id: 'cp_2', x: 3840 },
  { id: 'cp_3', x: 5150 },
];

const FRUIT_POSITIONS = [
  { x: 760, y: 274, where: '回廊高空根须台' },
  { x: 1440, y: 260, where: '回廊悬根' },
  { x: 2395, y: 256, where: '回响之径高台' },
  { x: 3260, y: 200, where: '回响之径最高处' },
  { x: 3775, y: 250, where: '源核之心前哨' },
  { x: 4360, y: 260, where: '源核之心竞技场高台' },
  { x: 5025, y: 302, where: '新生之环石台' },
  { x: 5380, y: 402, where: '生命源境之门' },
];

const BARRIER_DEF = { x: 4870, width: 30, top: 56, hint: '归寂屏障挡住了去路，先让生命源核前的枯寂平息下来！' };
const GATE_DEF = { x: 5450, w: 132, triggerX: 5496 };
const BOSS_TRIGGER_X = 3900;

function buildCoins() {
  const coins = [];
  let n = 0;
  const add = (x, y) => {
    n += 1;
    coins.push({ id: `genesis_coin_${n}`, x, y, taken: false, dropped: false });
  };
  const row = (x, y, count, step = 34) => {
    for (let i = 0; i < count; i += 1) add(x + i * step, y);
  };
  const arc = (points) => points.forEach(([x, y]) => add(x, y));

  // 寂静回廊
  row(220, 420, 5, 34);
  arc([[570, 400], [594, 366], [620, 340], [646, 366], [670, 400]]);
  row(440, 332, 4, 32);
  row(720, 272, 3, 32);
  row(1100, 322, 4, 32);
  row(1400, 258, 3, 30);
  arc([[1700, 398], [1722, 354], [1746, 318], [1772, 354], [1796, 396]]);
  // 回响之径
  row(2068, 318, 4, 32);
  row(2356, 254, 4, 30);
  row(2644, 316, 4, 32);
  row(2934, 258, 4, 30);
  row(3222, 198, 4, 30);
  row(3500, 306, 4, 32);
  row(3738, 248, 3, 30);
  arc([[3860, 414], [3882, 372], [3906, 340], [3930, 372], [3952, 414]]);
  // 源核之心（竞技场）
  row(4080, 300, 3, 32);
  row(4322, 256, 4, 30);
  row(4580, 300, 3, 32);
  row(4700, 420, 4, 34);
  // 新生之环
  row(4982, 298, 4, 30);
  row(5252, 256, 4, 30);
  row(5180, 420, 5, 34);
  row(5390, 420, 5, 30);
  return coins;
}

function buildFruits() {
  return FRUIT_POSITIONS.map((p, i) => ({ id: `fruit_${i + 1}`, x: p.x, y: p.y, where: p.where }));
}

function buildEnemies() {
  return [
    // 寂静回廊：残响之灵 + 苔藓史莱姆
    { id: 'slime_g1', type: 'slime', x: 1180, y: GROUND_TOP - 30, minX: 1060, maxX: 1520, speed: 54, hp: 3, drop: 2 },
    { id: 'echo_1', type: 'echo', cx: 560, cy: 250, range: 320, cooldown: 2.4, hp: 3, drop: 3 },
    { id: 'echo_2', type: 'echo', cx: 1020, cy: 228, range: 340, cooldown: 2.2, hp: 3, drop: 3 },
    { id: 'echo_3', type: 'echo', cx: 1560, cy: 242, range: 340, cooldown: 2.2, hp: 3, drop: 3 },
    // 回响之径：残响之灵（精英）+ 史莱姆
    { id: 'echo_4', type: 'echo', cx: 2180, cy: 226, range: 340, cooldown: 2.1, hp: 4, drop: 3 },
    { id: 'slime_g2', type: 'slime', x: 2960, y: GROUND_TOP - 30, minX: 2860, maxX: 3380, speed: 58, hp: 3, drop: 2 },
    { id: 'echo_5', type: 'echo', cx: 2760, cy: 234, range: 340, cooldown: 2.0, hp: 4, drop: 3 },
    { id: 'echo_6', type: 'echo', cx: 3340, cy: 198, range: 340, cooldown: 2.0, hp: 4, drop: 3 },
    { id: 'echo_7', type: 'echo', cx: 3780, cy: 226, range: 330, cooldown: 1.9, hp: 4, drop: 3 },
    // 终章守护者连战（8.0）：这是第一位「回响守卫 · 寂影」；击败后 Game 会依次唤出黯潮与枯寂
    {
      id: 'boss', type: 'boss', variant: 'eon', eonTier: 1,
      x: 4260, y: GROUND_TOP - 144, w: 124, h: 100, hp: 24,
      minX: 4000, maxX: 4700, drop: 20,
    },
  ];
}

/** 每次开局都生成一份全新的运行时关卡状态。 */
export function createGenesisLevel() {
  return {
    id: 'genesis',
    theme: 'genesis',
    width: GENESIS_WORLD_WIDTH,
    solids: [
      { id: 'ground_0', kind: 'ground', x: 0, y: GROUND_TOP, w: 2800, h: WORLD.height - GROUND_TOP },
      { id: 'ground_1', kind: 'ground', x: 2800, y: GROUND_TOP, w: 2800, h: WORLD.height - GROUND_TOP },
    ],
    platforms: PLATFORM_DEFS.map((p, i) => ({ ...p, id: p.id || `platform_${i}`, h: p.h || 14 })),
    hazards: [],
    movers: [],
    vents: [],
    eruptions: [],
    icicles: [],
    crystals: [],
    skyBolts: [],
    cyclones: [],
    updrafts: [],
    erosions: [],
    feathers: [],
    coins: buildCoins(),
    fruits: buildFruits(),
    chest: { id: 'chest_1', x: 2660, y: 316, w: 40, h: 36, opened: false },
    checkpoints: CHECKPOINT_DEFS.map((c) => ({ id: c.id, x: c.x, y: GROUND_TOP, active: false })),
    enemies: buildEnemies(),
    barrier: { ...BARRIER_DEF, open: false },
    gate: { ...GATE_DEF, open: false },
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
  night: '#110d22',
  indigo: '#1b1535',
  dusk: '#2a1f4e',
  violet: '#3c2a66',
  plum: '#5a3a7c',
  rose: '#8a5a92',
  gold: '#ffd166',
  goldLight: '#fff0b8',
  amber: '#ffb45c',
  life: '#63cf5c',
  lifeLight: '#b6f5a8',
  ice: '#5fc8f0',
  fire: '#ff8a4c',
  wind: '#8fd3ff',
  stone: '#e6dcc4',
  stoneDark: '#b7a888',
  stoneDeep: '#7c6c58',
  root: '#5a3f2e',
  rootDark: '#3a281e',
  rootLight: '#86613f',
  void: '#2a1a44',
  voidDeep: '#160d26',
  voidLight: '#8a63d6',
  voidGlow: '#c9a0ff',
};

const FOUR_COLORS = ['#63cf5c', '#5fc8f0', '#ff8a4c', '#8fd3ff'];

// ------------------------------------------------------------------ 背景

export function drawGenesisBackdrop(ctx, camX, time) {
  // 源核深处的暮色天幕：靛紫夜空 → 紫红 → 地平线的暖金
  ctx.fillStyle = PAL.night;
  ctx.fillRect(0, 0, 960, 540);
  ctx.fillStyle = PAL.indigo;
  ctx.fillRect(0, 90, 960, 450);
  ctx.fillStyle = PAL.dusk;
  ctx.fillRect(0, 210, 960, 330);
  ctx.fillStyle = PAL.violet;
  ctx.fillRect(0, 330, 960, 210);
  ctx.fillStyle = PAL.plum;
  ctx.fillRect(0, 410, 960, 130);
  const duskGlow = ctx.createLinearGradient(0, 430, 0, 540);
  duskGlow.addColorStop(0, 'rgba(255,190,120,0)');
  duskGlow.addColorStop(0.55, 'rgba(255,186,110,0.42)');
  duskGlow.addColorStop(1, 'rgba(255,214,140,0.62)');
  ctx.fillStyle = duskGlow;
  ctx.fillRect(0, 430, 960, 110);

  // 远星与光尘
  for (let i = 0; i < 26; i += 1) {
    const sx = ((i * 167 - camX * 0.03) % 1040 + 1040) % 1040 - 30;
    const sy = 14 + hash(i + 3) * 250;
    const a = 0.22 + 0.42 * Math.abs(Math.sin(time * 1.1 + i * 1.9));
    const col = i % 4 === 0 ? '#b6f5a8' : i % 4 === 1 ? '#bfe6ff' : i % 4 === 2 ? '#ffe0b0' : '#e8d8ff';
    ctx.fillStyle = col;
    ctx.globalAlpha = a;
    ctx.fillRect(Math.round(sx), Math.round(sy), 2, 2);
    ctx.globalAlpha = 1;
  }

  // 巨树般的「生命源核」剪影（远景视差 0.06）：树干 + 枝冠 + 四色光核
  const coreX = ((880 - camX * 0.06) % 1500 + 1500) % 1500 - 240;
  const coreY = 286;
  const halo = ctx.createRadialGradient(coreX, coreY, 10, coreX, coreY, 280);
  halo.addColorStop(0, 'rgba(255,236,180,0.55)');
  halo.addColorStop(0.28, 'rgba(255,208,130,0.26)');
  halo.addColorStop(0.62, 'rgba(180,130,220,0.14)');
  halo.addColorStop(1, 'rgba(120,90,180,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(coreX - 290, coreY - 290, 580, 580);
  // 树干
  ctx.fillStyle = 'rgba(46,30,72,0.85)';
  ctx.fillRect(Math.round(coreX - 26), 300, 52, 210);
  ctx.fillRect(Math.round(coreX - 44), 322, 20, 188);
  ctx.fillRect(Math.round(coreX + 24), 334, 18, 176);
  ctx.fillStyle = 'rgba(92,62,128,0.55)';
  ctx.fillRect(Math.round(coreX - 26), 300, 8, 210);
  // 树根
  ctx.fillStyle = 'rgba(46,30,72,0.85)';
  ctx.fillRect(Math.round(coreX - 92), 470, 60, 14);
  ctx.fillRect(Math.round(coreX - 70), 456, 40, 16);
  ctx.fillRect(Math.round(coreX + 30), 462, 58, 16);
  ctx.fillRect(Math.round(coreX + 54), 474, 44, 12);
  // 枝冠（几层弧形）
  ctx.fillStyle = 'rgba(52,34,84,0.82)';
  for (let i = 0; i < 7; i += 1) {
    const a = -Math.PI + (i + 0.5) * (Math.PI / 7);
    const bx = coreX + Math.cos(a) * 104;
    const by = 300 + Math.sin(a) * 78;
    ctx.beginPath();
    ctx.ellipse(Math.round(bx), Math.round(by), 64, 30, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(Math.round(coreX), 236, 118, 56, 0, 0, Math.PI * 2);
  ctx.fill();
  // 枝冠上的四色光点（生命 / 寒冰 / 火焰 / 天空）
  for (let i = 0; i < 16; i += 1) {
    const a = time * 0.22 + i * 0.6 + hash(i + 7) * 2;
    const r = 36 + hash(i + 11) * 86;
    const px = coreX + Math.cos(a) * r;
    const py = 280 + Math.sin(a) * r * 0.62;
    const tw = 0.35 + 0.45 * Math.abs(Math.sin(time * 1.6 + i * 1.3));
    ctx.fillStyle = FOUR_COLORS[i % 4];
    ctx.globalAlpha = tw;
    ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
    ctx.globalAlpha = 1;
  }
  // 源核（树冠中心的暖金光球）
  const pulse = 22 + Math.sin(time * 2.1) * 3;
  const coreGlow = ctx.createRadialGradient(coreX, coreY, 2, coreX, coreY, pulse * 2.4);
  coreGlow.addColorStop(0, 'rgba(255,248,220,0.95)');
  coreGlow.addColorStop(0.4, 'rgba(255,214,130,0.6)');
  coreGlow.addColorStop(1, 'rgba(255,200,110,0)');
  ctx.fillStyle = coreGlow;
  ctx.fillRect(coreX - pulse * 2.6, coreY - pulse * 2.6, pulse * 5.2, pulse * 5.2);
  ctx.fillStyle = '#fff6da';
  ctx.beginPath();
  ctx.arc(Math.round(coreX), coreY, 10 + Math.sin(time * 3) * 1.5, 0, Math.PI * 2);
  ctx.fill();

  // 远处的拱廊剪影（视差 0.14）：六根石柱 + 残拱
  const far = camX * 0.14;
  for (let i = 0; i < 9; i += 1) {
    const px = ((i * 320 - far) % 2880 + 2880) % 2880 - 260;
    const h = 120 + hash(i + 17) * 80;
    ctx.fillStyle = i % 2 ? 'rgba(60,44,100,0.62)' : 'rgba(46,34,84,0.7)';
    ctx.fillRect(Math.round(px), 468 - h, 30, h);
    ctx.fillRect(Math.round(px - 6), 468 - h, 42, 10);
    ctx.fillRect(Math.round(px - 4), 462, 38, 8);
    // 柱顶微光
    ctx.fillStyle = FOUR_COLORS[i % 4];
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(time * 1.4 + i);
    ctx.fillRect(Math.round(px + 12), 468 - h - 14, 6, 6);
    ctx.globalAlpha = 1;
    if (i % 3 === 0) {
      // 残拱连接
      ctx.strokeStyle = 'rgba(60,44,100,0.55)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(px + 175, 468 - h + 34, 148, Math.PI, Math.PI * 1.55);
      ctx.stroke();
    }
  }

  // 地面薄雾（视差 0.3）
  const fog = camX * 0.3;
  for (let i = 0; i < 6; i += 1) {
    const fx = ((i * 260 - fog - time * 7) % 1560 + 1560) % 1560 - 200;
    ctx.fillStyle = i % 2 ? 'rgba(200,170,240,0.16)' : 'rgba(255,222,170,0.13)';
    ctx.beginPath();
    ctx.ellipse(Math.round(fx + 120), 486 + Math.sin(time * 0.5 + i) * 4, 160, 22, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ------------------------------------------------------------------ 地形、根须台、灯柱与门

function drawGenesisPlatform(ctx, plat, time) {
  const x = Math.round(plat.x);
  const y = Math.round(plat.y);
  const w = Math.round(plat.w);
  const h = plat.h || 14;
  const index = Math.round(plat.x * 0.13);
  // 垂根
  ctx.fillStyle = PAL.rootDark;
  for (let i = 0; i < Math.max(2, Math.floor(w / 46)); i += 1) {
    const rx = x + 14 + hash(index + i * 7) * (w - 28);
    const len = 12 + hash(index + i * 3 + 1) * 26;
    const sway = Math.sin(time * 1.3 + i + plat.x * 0.01) * 2;
    ctx.fillRect(Math.round(rx + sway * 0.4), y + h, 3, Math.round(len));
    if (i % 2 === 0) ctx.fillRect(Math.round(rx - 3 + sway * 0.5), y + h + Math.round(len * 0.5), 3, 4);
  }
  // 台体：盘绕的根须托着一条浅色石板
  ctx.fillStyle = PAL.root;
  ctx.fillRect(x + 4, y + 4, w - 8, h);
  ctx.fillStyle = PAL.rootLight;
  ctx.fillRect(x + 10, y + 6, w - 20, 4);
  ctx.fillStyle = PAL.rootDark;
  ctx.fillRect(x + 4, y + h, w - 8, 3);
  // 石板顶面
  ctx.fillStyle = PAL.stoneDark;
  ctx.fillRect(x, y, w, 5);
  ctx.fillStyle = PAL.stone;
  ctx.fillRect(x + 2, y, w - 4, 3);
  // 四色符文光点
  for (let i = 0; i < 4; i += 1) {
    const gx = x + 12 + (i * (w - 24)) / 3;
    const glow = 0.4 + 0.4 * Math.sin(time * 2.2 + i * 1.7 + plat.x * 0.03);
    ctx.fillStyle = FOUR_COLORS[(i + Math.round(plat.x * 0.01)) % 4];
    ctx.globalAlpha = glow;
    ctx.fillRect(Math.round(gx) - 2, y + 1, 4, 3);
    ctx.globalAlpha = 1;
  }
}

export function drawGenesisTerrain(ctx, level, time) {
  // 1) 地面石板回廊：浅色古石 + 四色光脉
  for (const solid of level.solids) {
    const x0 = Math.round(solid.x);
    const w = Math.round(solid.w);
    const top = Math.round(solid.y);
    ctx.fillStyle = PAL.stoneDeep;
    ctx.fillRect(x0, top, w, 540 - top);
    // 石板砖块
    const blocks = Math.floor(w / 96);
    for (let i = 0; i < blocks; i += 1) {
      const bx = x0 + i * 96;
      const bw = Math.min(96, x0 + w - bx);
      const shade = i % 3;
      ctx.fillStyle = shade === 0 ? '#5d5068' : shade === 1 ? '#544860' : '#4c4058';
      ctx.fillRect(bx, top, bw - 2, 58);
      ctx.fillStyle = 'rgba(20,14,34,0.35)';
      ctx.fillRect(bx, top + 42, bw - 2, 3);
      ctx.fillRect(bx + Math.floor(bw / 2) - 1, top + 18, 2, 24);
      if (hash(i + solid.x) > 0.62) {
        ctx.fillStyle = 'rgba(20,14,34,0.28)';
        ctx.fillRect(bx + 12 + Math.floor(hash(i + 3) * 40), top + 10, 2, 28);
      }
    }
    // 地表暖金镶边
    ctx.fillStyle = PAL.gold;
    ctx.fillRect(x0, top, w, 3);
    ctx.fillStyle = PAL.goldLight;
    ctx.fillRect(x0, top, w, 1);
    // 四色光脉：沿地面内部蜿蜒流动
    for (let i = 0; i < 4; i += 1) {
      const y = top + 22 + i * 9;
      const offset = (time * (16 + i * 5)) % 96;
      for (let gx = x0 - 96 + offset; gx < x0 + w; gx += 96) {
        const len = 44 + hash(gx * 0.01 + i) * 22;
        const sx = Math.max(x0 + 4, Math.round(gx));
        const ex = Math.min(x0 + w - 4, Math.round(gx + len));
        if (ex - sx < 6) continue;
        ctx.fillStyle = FOUR_COLORS[i];
        ctx.globalAlpha = 0.34 + 0.2 * Math.sin(time * 2 + i * 1.5 + gx * 0.02);
        ctx.fillRect(sx, y, ex - sx, 2);
        ctx.globalAlpha = 1;
      }
    }
  }
  // 2) 根须台
  for (const plat of level.platforms) { if (!plat.camp) drawGenesisPlatform(ctx, plat, time); }
}

export function drawGenesisCheckpoint(ctx, cp, time) {
  const x = Math.round(cp.x);
  const groundY = Math.round(cp.y);
  const on = Boolean(cp.active);
  // 基座
  ctx.fillStyle = PAL.stoneDeep;
  ctx.fillRect(x - 18, groundY - 8, 36, 8);
  ctx.fillStyle = PAL.stoneDark;
  ctx.fillRect(x - 14, groundY - 12, 28, 5);
  // 灯柱
  ctx.fillStyle = on ? PAL.stone : '#8b8598';
  ctx.fillRect(x - 4, groundY - 64, 8, 52);
  ctx.fillStyle = on ? '#fff8e6' : '#aaa5b6';
  ctx.fillRect(x - 4, groundY - 64, 3, 52);
  ctx.fillStyle = on ? PAL.gold : '#7d7890';
  ctx.fillRect(x - 8, groundY - 68, 16, 6);
  // 悬浮源核灯
  const bob = Math.sin(time * 2 + x * 0.02) * 3;
  const cy = groundY - 84 + bob;
  ctx.save();
  ctx.globalAlpha = on ? 0.4 : 0.18;
  const g = ctx.createRadialGradient(x, cy, 2, x, cy, 30);
  g.addColorStop(0, on ? 'rgba(255,238,170,0.95)' : 'rgba(200,210,255,0.6)');
  g.addColorStop(1, 'rgba(255,238,170,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - 32, cy - 32, 64, 64);
  ctx.restore();
  // 菱形灯芯：点亮后四色
  const c = on ? FOUR_COLORS[Math.floor((time * 2 + x * 0.01) % 4)] : '#9a95b0';
  ctx.fillStyle = on ? PAL.goldLight : '#c7c3d6';
  ctx.fillRect(x - 5, cy - 12, 10, 8);
  ctx.fillRect(x - 7, cy - 4, 14, 8);
  ctx.fillRect(x - 5, cy + 4, 10, 8);
  ctx.fillStyle = c;
  ctx.fillRect(x - 2, cy - 8, 4, 16);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - 1, cy - 9, 2, 6);
  // 点亮后上升的四色光点
  if (on) {
    for (let i = 0; i < 4; i += 1) {
      const p = ((time * 0.55 + i * 0.25) % 1 + 1) % 1;
      ctx.fillStyle = FOUR_COLORS[i];
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.9;
      ctx.fillRect(Math.round(x - 9 + i * 6 + Math.sin(time * 2.6 + i) * 3), Math.round(groundY - 50 - p * 64), 2, 2);
      ctx.globalAlpha = 1;
    }
  }
}

export function drawGenesisGate(ctx, gate, open, time) {
  const x = Math.round(gate.x);
  const baseY = GROUND_TOP;
  const cx = x + gate.w / 2;
  // 两侧盘绕的源核根柱
  const pillar = (px, dir) => {
    for (let i = 0; i < 7; i += 1) {
      const yy = baseY - 12 - i * 22;
      const off = Math.sin(i * 0.9 + dir) * 6;
      ctx.fillStyle = i % 2 ? PAL.root : PAL.rootLight;
      ctx.fillRect(Math.round(px + off - 12), yy - 20, 24, 22);
    }
    ctx.fillStyle = PAL.gold;
    ctx.fillRect(px - 14, baseY - 166, 28, 6);
    ctx.fillStyle = PAL.goldLight;
    ctx.fillRect(px - 6, baseY - 130, 12, 3);
    ctx.fillRect(px - 6, baseY - 92, 12, 3);
  };
  pillar(x + 16, 0);
  pillar(x + gate.w - 16, 1.6);
  // 拱顶：盘根 + 四色核心
  ctx.fillStyle = PAL.rootDark;
  ctx.fillRect(x - 6, baseY - 178, gate.w + 12, 16);
  ctx.fillStyle = PAL.root;
  ctx.fillRect(x - 2, baseY - 180, gate.w + 4, 8);
  for (let i = 0; i < 6; i += 1) {
    const gx = x + 14 + i * ((gate.w - 28) / 5);
    ctx.fillStyle = FOUR_COLORS[i % 4];
    ctx.globalAlpha = 0.55 + 0.35 * Math.sin(time * 2.4 + i);
    ctx.fillRect(Math.round(gx) - 3, baseY - 174, 6, 4);
    ctx.globalAlpha = 1;
  }
  // 门内光幕：关闭时为归寂的暗紫，开启后化作四色交织的新生光柱
  const grad = ctx.createLinearGradient(0, baseY - 160, 0, baseY);
  if (open) {
    grad.addColorStop(0, 'rgba(255,246,200,0.0)');
    grad.addColorStop(0.3, 'rgba(255,240,184,0.78)');
    grad.addColorStop(0.65, 'rgba(196,244,220,0.5)');
    grad.addColorStop(1, 'rgba(255,214,140,0.45)');
  } else {
    grad.addColorStop(0, 'rgba(80,50,130,0.0)');
    grad.addColorStop(0.4, 'rgba(74,44,120,0.62)');
    grad.addColorStop(1, 'rgba(40,24,70,0.55)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(x + 20, baseY - 160, gate.w - 40, 160);
  // 门内光点
  for (let i = 0; i < 9; i += 1) {
    const p = ((time * (open ? 0.42 : 0.22) + i * 0.11) % 1 + 1) % 1;
    const px = x + 28 + hash(i + 5) * (gate.w - 56) + Math.sin(time * 2 + i) * 4;
    const py = baseY - 10 - p * 140;
    ctx.fillStyle = open ? FOUR_COLORS[i % 4] : 'rgba(180,150,240,0.55)';
    ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
  }
  // 门前散落的小光点
  if (open) {
    const g2 = ctx.createRadialGradient(cx, baseY - 72, 4, cx, baseY - 72, 86);
    g2.addColorStop(0, 'rgba(255,240,190,0.32)');
    g2.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(cx - 90, baseY - 160, 180, 170);
  }
  // 门脚根须
  ctx.fillStyle = PAL.rootDark;
  ctx.fillRect(x - 16, baseY - 12, 34, 10);
  ctx.fillRect(x + gate.w - 18, baseY - 12, 34, 10);
}

export function drawGenesisBarrier(ctx, barrier, time) {
  if (!barrier || barrier.open) return;
  const x = Math.round(barrier.x + barrier.width / 2);
  const top = barrier.top ?? 56;
  // 归寂屏障：暗紫色帷幕 + 翻涌的虚空裂隙
  const grad = ctx.createLinearGradient(0, top, 0, GROUND_TOP);
  grad.addColorStop(0, 'rgba(70,40,120,0.08)');
  grad.addColorStop(0.35, 'rgba(64,36,112,0.55)');
  grad.addColorStop(1, 'rgba(30,18,54,0.78)');
  ctx.fillStyle = grad;
  ctx.fillRect(x - 14, top, 28, GROUND_TOP - top + 4);
  // 向上升腾的影须
  for (let i = 0; i < 8; i += 1) {
    const yy = top + 18 + i * 50 + Math.sin(time * 2.2 + i * 1.3) * 5;
    const ww = 16 + Math.sin(time * 3 + i * 1.7) * 4;
    ctx.fillStyle = i % 2 ? 'rgba(150,110,230,0.55)' : 'rgba(96,64,170,0.55)';
    ctx.beginPath();
    ctx.ellipse(x, Math.round(yy), ww, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // 裂隙紫电
  ctx.strokeStyle = `rgba(216,194,255,${(0.5 + 0.35 * Math.sin(time * 8)).toFixed(3)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 9; i += 1) {
    const yy = top + 16 + i * 44;
    const xx = x + Math.sin(time * 6.4 + i * 2.3) * 9 + (i % 2 ? 6 : -6);
    if (i === 0) ctx.moveTo(xx, yy);
    else ctx.lineTo(xx, yy);
  }
  ctx.stroke();
  // 漂浮的暗色碎片
  for (let i = 0; i < 6; i += 1) {
    const p = ((time * 0.3 + i * 0.17) % 1 + 1) % 1;
    const fy = top + 10 + p * (GROUND_TOP - top - 20);
    const fx = x + Math.sin(time * 1.5 + i * 2.1) * 16;
    ctx.fillStyle = 'rgba(201,160,255,0.7)';
    ctx.fillRect(Math.round(fx) - 2, Math.round(fy), 4, 4);
  }
}

export function drawGenesisForeground(ctx, camX, time) {
  // 近景：缓慢飘落 / 上升的四色光叶（视差 1.4）
  for (let i = 0; i < 10; i += 1) {
    const t = time * (0.16 + i * 0.02) + i * 1.7;
    const fx = ((i * 137 + t * 90 - camX * 1.35) % 1120 + 1120) % 1120 - 80;
    const fy = 80 + ((i * 97 + t * 52) % 380);
    const sway = Math.sin(t * 2.4) * 12;
    const col = FOUR_COLORS[i % 4];
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(Math.round(fx + sway), Math.round(fy), 6, 3);
    ctx.fillRect(Math.round(fx + sway + 2), Math.round(fy + 3), 4, 2);
    ctx.globalAlpha = 1;
  }
  // 底部浅色虚影草丛
  for (let i = 0; i < 16; i += 1) {
    const gx = ((i * 83 - camX * 1.5) % 1320 + 1320) % 1320 - 160;
    const h = 12 + hash(i + 5) * 20;
    const sway = Math.sin(time * 1.4 + i) * 3;
    ctx.fillStyle = 'rgba(16,10,30,0.5)';
    ctx.fillRect(Math.round(gx + sway * 0.5), 540 - h, 4, h);
    ctx.fillRect(Math.round(gx + 8 + sway * 0.7), 540 - h * 0.7, 3, h * 0.7);
  }
}

export function drawGenesisAtmosphere(ctx, time) {
  // 自源核洒下的暖金光束
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i += 1) {
    const bx = 560 + i * 118 + Math.sin(time * 0.28 + i) * 18;
    const grad = ctx.createLinearGradient(bx, 0, bx - 210, 540);
    grad.addColorStop(0, 'rgba(255,236,180,0.15)');
    grad.addColorStop(0.55, 'rgba(255,220,160,0.06)');
    grad.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(bx, 0);
    ctx.lineTo(bx + 46, 0);
    ctx.lineTo(bx - 150, 540);
    ctx.lineTo(bx - 240, 540);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // 缓缓上升的四色光尘
  for (let i = 0; i < 14; i += 1) {
    const x = ((i * 151 + Math.sin(time * 0.4 + i * 2) * 40) % 1000) - 20;
    const y = 500 - ((time * (10 + i * 2) + i * 67) % 480);
    const a = 0.18 + 0.36 * Math.abs(Math.sin(time * 1.3 + i * 1.7));
    ctx.fillStyle = FOUR_COLORS[i % 4];
    ctx.globalAlpha = a;
    ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
    ctx.globalAlpha = 1;
  }
}

// ------------------------------------------------------------------ 侵蚀领域、归寂弹幕、残响弹、伙伴余烬弹

/** 侵蚀领域：预警圈（warn）→ 喷涌的黑紫侵蚀柱（active）。 */
export function drawErosionFields(ctx, fields, time) {
  if (!fields) return;
  for (const f of fields) {
    const x = Math.round(f.x);
    const w = f.w || 64;
    if (f.state === 'warn') {
      const k = 1 - Math.max(0, f.timer / (f.warnTime || 0.7));
      ctx.save();
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(time * 22);
      ctx.strokeStyle = '#c9a0ff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(x, GROUND_TOP - 2, w * 0.5 * (0.55 + k * 0.45), 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(96,60,160,0.35)';
      ctx.beginPath();
      ctx.ellipse(x, GROUND_TOP - 2, w * 0.5 * (0.4 + k * 0.5), 6, 0, 0, Math.PI * 2);
      ctx.fill();
      // 蓄势的暗金光点
      for (let i = 0; i < 4; i += 1) {
        const px = x + Math.cos(i * 1.57 + time * 4) * w * 0.34;
        const py = 300 + Math.sin(i * 1.57 + time * 4) * 88;
        ctx.fillStyle = 'rgba(201,160,255,0.85)';
        ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
      }
      ctx.fillStyle = 'rgba(255,220,150,0.75)';
      ctx.fillRect(x - 3, GROUND_TOP - 20 - k * 40, 6, 10 + k * 14);
      ctx.restore();
    } else {
      const k = Math.max(0, Math.min(1, f.timer / (f.activeTime || 0.9)));
      const h = 58 + Math.sin(time * 30) * 4;
      ctx.save();
      ctx.globalAlpha = Math.min(1, k * 2.2);
      const grad = ctx.createLinearGradient(0, GROUND_TOP - h, 0, GROUND_TOP);
      grad.addColorStop(0, 'rgba(201,160,255,0.12)');
      grad.addColorStop(0.5, 'rgba(120,80,200,0.62)');
      grad.addColorStop(1, 'rgba(40,22,74,0.86)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.42, GROUND_TOP);
      ctx.lineTo(x - w * 0.3 + Math.sin(time * 16) * 4, GROUND_TOP - h * 0.62);
      ctx.lineTo(x - w * 0.12, GROUND_TOP - h);
      ctx.lineTo(x + w * 0.08, GROUND_TOP - h * 0.82);
      ctx.lineTo(x + w * 0.28 + Math.cos(time * 14) * 4, GROUND_TOP - h * 0.52);
      ctx.lineTo(x + w * 0.42, GROUND_TOP);
      ctx.closePath();
      ctx.fill();
      // 中心金色裂隙
      ctx.fillStyle = 'rgba(255,220,150,0.7)';
      ctx.fillRect(x - 2, GROUND_TOP - h * 0.8, 4, h * 0.66);
      ctx.fillRect(x - w * 0.44, GROUND_TOP - 3, w * 0.88, 4);
      ctx.restore();
    }
  }
}

/** 归寂回响弹：暗金 / 紫黑光球，带拖尾与四色火星。 */
export function drawEonOrb(ctx, shard, time) {
  const x = Math.round(shard.x);
  const y = Math.round(shard.y);
  const ang = Math.atan2(shard.vy || 0, shard.vx || 1);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  // 拖尾
  ctx.globalAlpha = 0.42;
  ctx.fillStyle = '#7a4fc0';
  ctx.fillRect(-22, -4, 14, 8);
  ctx.fillRect(-32, -2, 10, 4);
  ctx.globalAlpha = 1;
  // 球体
  ctx.fillStyle = '#2a1a44';
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9a0ff';
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff0b8';
  ctx.fillRect(-2, -2, 4, 4);
  ctx.restore();
  // 外环火星
  const a = time * 9 + (shard.x || 0) * 0.05;
  ctx.fillStyle = 'rgba(201,160,255,0.9)';
  ctx.fillRect(Math.round(x + Math.cos(a) * 11), Math.round(y + Math.sin(a) * 11), 2, 2);
  ctx.fillStyle = 'rgba(255,209,102,0.9)';
  ctx.fillRect(Math.round(x + Math.cos(a + 2.4) * 11), Math.round(y + Math.sin(a + 2.4) * 11), 2, 2);
}

/** 残响弹：残响之灵吐出的淡金紫色光团。 */
export function drawEchoOrb(ctx, shard, time) {
  const x = Math.round(shard.x);
  const y = Math.round(shard.y);
  const a = time * 12 + (shard.x || 0) * 0.04;
  ctx.save();
  ctx.globalAlpha = 0.36;
  ctx.fillStyle = '#b28cff';
  ctx.beginPath();
  ctx.arc(x - (shard.vx || 0) * 0.03, y - (shard.vy || 0) * 0.03, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#fff0b8';
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b28cff';
  ctx.beginPath();
  ctx.arc(x, y, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - 1, y - 1, 2, 2);
  // 环绕的残响圈
  ctx.strokeStyle = `rgba(201,160,255,${(0.5 + 0.3 * Math.sin(a)).toFixed(3)})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(x, y, 10, 5, a * 0.3, 0, Math.PI * 2);
  ctx.stroke();
}

/** 焰焰的余烬弹：小小一枚橙金火团。 */
export function drawCompanionBolt(ctx, bolt, time) {
  const x = Math.round(bolt.x);
  const y = Math.round(bolt.y);
  const ang = Math.atan2(bolt.vy || 0, bolt.vx || 1);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = '#ff8a4c';
  ctx.fillRect(-16, -3, 10, 6);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ff8a4c';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe1a1';
  ctx.beginPath();
  ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-1, -1, 2.5, 2.5);
  ctx.restore();
  const a = time * 14;
  ctx.fillStyle = 'rgba(255,225,161,0.85)';
  ctx.fillRect(Math.round(x + Math.cos(a) * 8), Math.round(y + Math.sin(a) * 8), 2, 2);
}

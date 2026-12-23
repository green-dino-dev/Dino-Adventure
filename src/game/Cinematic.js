// 开场动画（Cinematic）：纯 Canvas 2D 实时绘制的序幕演出 —— 创世源核 → 四力 → 四大世界 → 枯寂 → 豆豆诞生 → 标题。
// 不使用任何外部视频 / 图片 / 付费服务；整个演出约 34 秒，可随时跳过，不影响手机端性能。

import { drawDino } from './entities/Dinosaur.js';

export const CINEMATIC_DURATION = 34;

const FORCE_STREAMS = [
  { id: 'verdant', name: 'VERDANT', cn: '生命', color: '#8ff0a4', light: '#dcffe5', phase: 0.0 },
  { id: 'glacia', name: 'GLACIA', cn: '寒冰', color: '#8fd8ff', light: '#e8f9ff', phase: 1.57 },
  { id: 'ignis', name: 'IGNIS', cn: '火焰', color: '#ff9a5c', light: '#ffe2bd', phase: 3.14 },
  { id: 'aether', name: 'AETHER', cn: '天空', color: '#c9b3ff', light: '#f1e9ff', phase: 4.71 },
];

const BIOMES = [
  {
    id: 'forest',
    en: 'VERDANTIA',
    cn: '远古翡翠森林',
    tag: '生命 · 萌芽 / 希望 / 好奇',
    sky: ['#0c2a24', '#1a4a34', '#2f6b45'],
    accent: '#8ff0a4',
  },
  {
    id: 'ice',
    en: 'GLACIERA',
    cn: '永冻冰川',
    tag: '寒冰 · 沉淀 / 坚韧 / 记忆',
    sky: ['#0b1f3a', '#15406b', '#3a7fb0'],
    accent: '#8fd8ff',
  },
  {
    id: 'volcano',
    en: 'IGNISIA',
    cn: '烈焰火山',
    tag: '火焰 · 勇气 / 力量 / 蜕变',
    sky: ['#22090d', '#3c1618', '#6b2a1e'],
    accent: '#ff9a5c',
  },
  {
    id: 'sky',
    en: 'AETHERIA',
    cn: '苍穹之境',
    tag: '天空 · 自由 / 梦想 / 突破',
    sky: ['#101c4a', '#2c4a9c', '#7fa6e8'],
    accent: '#c9b3ff',
  },
];

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function smooth(t) {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
}

function hash(n) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function fadeFromBlack(ctx, k) {
  const a = clamp(1 - k, 0, 1);
  if (a <= 0) return;
  ctx.fillStyle = `rgba(4, 6, 12, ${a.toFixed(3)})`;
  ctx.fillRect(0, 0, 960, 540);
}

function setSky(ctx, colors) {
  const g = ctx.createLinearGradient(0, 0, 0, 540);
  g.addColorStop(0, colors[0]);
  g.addColorStop(0.55, colors[1]);
  g.addColorStop(1, colors[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 960, 540);
}

function drawStars(ctx, t, alpha) {
  if (alpha <= 0) return;
  for (let i = 0; i < 54; i += 1) {
    const x = Math.floor(hash(i * 3.13 + 1) * 956);
    const y = Math.floor(hash(i * 7.71 + 2) * 320);
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.5 + hash(i + 9) * 1.3) + i));
    const big = hash(i + 5) > 0.8;
    ctx.fillStyle = `rgba(214, 232, 255, ${(alpha * tw).toFixed(3)})`;
    ctx.fillRect(x, y, big ? 2 : 1, big ? 2 : 1);
  }
}

function caption(ctx, text, alpha, options = {}) {
  if (alpha <= 0.01 || !text) return;
  const y = options.y ?? 486;
  const size = options.size ?? 19;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.font = `bold ${size}px "Microsoft YaHei", "PingFang SC", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(5, 9, 18, 0.85)';
  ctx.strokeText(text, 480, y);
  ctx.fillStyle = options.color || '#eaf3ff';
  ctx.fillText(text, 480, y);
  ctx.restore();
}

function drawCore(ctx, cx, cy, r, t, alpha = 1) {
  if (alpha <= 0 || r <= 0) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * 4.4);
  g.addColorStop(0, 'rgba(255, 250, 226, 0.95)');
  g.addColorStop(0.25, 'rgba(255, 222, 142, 0.55)');
  g.addColorStop(0.6, 'rgba(120, 190, 255, 0.18)');
  g.addColorStop(1, 'rgba(60, 90, 180, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(cx - r * 4.5, cy - r * 4.5, r * 9, r * 9);
  // 旋转的光环
  ctx.strokeStyle = 'rgba(255, 236, 180, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 1.8, r * 0.62, Math.sin(t * 0.7) * 0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(160, 220, 255, 0.45)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 1.35, r * 1.35, t * 0.25, 0, Math.PI * 2);
  ctx.stroke();
  // 源核晶体
  ctx.fillStyle = '#fff8e0';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r * 0.72, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r * 0.72, cy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 214, 120, 0.92)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.56);
  ctx.lineTo(cx + r * 0.4, cy);
  ctx.lineTo(cx, cy + r * 0.56);
  ctx.lineTo(cx - r * 0.4, cy);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawStream(ctx, cx, cy, force, t, baseR, alpha, dir = 1, count = 30) {
  if (alpha <= 0) return;
  ctx.save();
  for (let i = 0; i < count; i += 1) {
    const k = i / count;
    const ang = force.phase + dir * (t * 1.35 + k * 3.7);
    const rr = baseR * (0.35 + k * 0.95);
    const x = cx + Math.cos(ang) * rr;
    const y = cy + Math.sin(ang) * rr * 0.62;
    const size = 2 + (1 - k) * 3.5;
    ctx.globalAlpha = clamp(alpha * (0.25 + 0.75 * Math.sin(k * Math.PI)), 0, 1);
    ctx.fillStyle = i % 4 === 0 ? force.light : force.color;
    ctx.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), Math.round(size), Math.round(size));
  }
  ctx.restore();
}

/** 四大生态的像素剪影：dull=true 表示处于「枯寂」状态（褪色、失光、停滞）。 */
function drawBiome(ctx, kind, cx, baseY, s, t, dull = false) {
  ctx.save();
  ctx.translate(Math.round(cx), Math.round(baseY));
  ctx.scale(s, s);
  const R = (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  const tri = (pts, c) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fill();
  };
  const circle = (x, y, r, c) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };

  if (kind === 'forest') {
    // 地面与小丘
    circle(0, 0, 132, dull ? '#2f3a3f' : '#2c7a4d');
    R(-140, -6, 280, 20, dull ? '#33403f' : '#3b9a5e');
    R(-140, 10, 280, 10, dull ? '#27313a' : '#256a44');
    // 树干与树冠
    const trees = [
      { x: -84, h: 86, r: 34 },
      { x: -30, h: 112, r: 44 },
      { x: 34, h: 92, r: 36 },
      { x: 86, h: 70, r: 28 },
    ];
    for (const tr of trees) {
      R(tr.x - 5, -tr.h, 10, tr.h, dull ? '#3a3a3e' : '#5c3c28');
      R(tr.x - 5, -tr.h, 3, tr.h, dull ? '#4a4a50' : '#7a5136');
      circle(tr.x, -tr.h - tr.r * 0.4, tr.r, dull ? '#46525a' : '#3aa75c');
      circle(tr.x - tr.r * 0.5, -tr.h - tr.r * 0.1, tr.r * 0.72, dull ? '#3d484f' : '#2f8f4f');
      circle(tr.x + tr.r * 0.45, -tr.h - tr.r * 0.5, tr.r * 0.66, dull ? '#515e66' : '#58c374');
      if (!dull) circle(tr.x - tr.r * 0.2, -tr.h - tr.r * 0.72, tr.r * 0.42, '#7bd98a');
    }
    if (!dull) {
      for (let i = 0; i < 10; i += 1) {
        const px = -110 + hash(i * 2.3 + 1) * 220;
        const py = -24 - ((t * 26 + i * 37) % 120);
        const a = 0.35 + 0.55 * Math.abs(Math.sin(t * 2 + i));
        ctx.fillStyle = `rgba(255, 240, 150, ${a.toFixed(3)})`;
        ctx.fillRect(Math.round(px + Math.sin(t + i) * 6), Math.round(py), 3, 3);
      }
    }
  } else if (kind === 'ice') {
    // 雪地
    R(-140, -8, 280, 22, dull ? '#4a5560' : '#dff4ff');
    R(-140, 6, 280, 10, dull ? '#39434e' : '#a8d8f0');
    // 冰峰
    tri([[-118, -4], [-52, -104], [4, -4]], dull ? '#566472' : '#9fd6f5');
    tri([[-70, -70], [-52, -104], [-36, -76]], dull ? '#7a8894' : '#ffffff');
    tri([[-10, -4], [46, -158], [112, -4]], dull ? '#62707e' : '#bfe6fb');
    tri([[20, -94], [46, -158], [72, -96]], dull ? '#8b98a4' : '#ffffff');
    tri([[40, -60], [46, -158], [52, -62]], dull ? '#4f5c69' : '#e6f8ff');
    tri([[70, -4], [104, -70], [140, -4]], dull ? '#4e5b68' : '#8cc9ee');
    tri([[96, -50], [104, -70], [112, -52]], dull ? '#6f7c88' : '#ffffff');
    if (!dull) {
      // 极光
      for (let i = 0; i < 3; i += 1) {
        ctx.strokeStyle = i === 0 ? 'rgba(140,255,200,0.45)' : i === 1 ? 'rgba(140,220,255,0.4)' : 'rgba(200,160,255,0.32)';
        ctx.lineWidth = 5 - i;
        ctx.beginPath();
        for (let x = -130; x <= 130; x += 20) {
          const y = -128 - i * 16 + Math.sin(x * 0.035 + t * 1.2 + i * 1.4) * 12;
          if (x === -130) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    } else {
      // 失光的冰晶
      R(-60, -78, 4, 10, '#3f4b58');
      R(40, -100, 4, 12, '#3f4b58');
    }
  } else if (kind === 'volcano') {
    // 火山体
    tri([[-132, 0], [0, -150], [132, 0]], dull ? '#2f2d33' : '#3a2326');
    tri([[-40, -100], [0, -150], [30, -110], [8, 0], [-20, 0]], dull ? '#242228' : '#261416');
    tri([[-132, 0], [0, -150], [-80, 0]], dull ? '#3a3840' : '#4a2c2a');
    R(-150, -4, 300, 14, dull ? '#26242a' : '#2a1618');
    if (!dull) {
      // 火山口与熔岩流
      circle(0, -150, 20, 'rgba(255, 138, 58, 0.35)');
      R(-12, -154, 24, 6, '#ffd166');
      R(-8, -158, 16, 4, '#fff3c4');
      R(-6, -146, 5, 40, '#ff6a2f');
      R(-6, -146, 2, 40, '#ffd166');
      R(4, -142, 4, 56, '#ff8a3a');
      R(-40, -96, 4, 38, '#ff6a2f');
      R(52, -84, 4, 44, '#ff8a3a');
      for (let i = 0; i < 12; i += 1) {
        const px = -70 + hash(i * 1.7 + 3) * 140;
        const py = -140 - ((t * 46 + i * 31) % 150);
        const a = 0.4 + 0.5 * Math.abs(Math.sin(t * 3 + i));
        ctx.fillStyle = i % 2 ? `rgba(255, 179, 71, ${a.toFixed(3)})` : `rgba(255, 106, 47, ${a.toFixed(3)})`;
        ctx.fillRect(Math.round(px + Math.sin(t * 2 + i) * 8), Math.round(py), 3, 3);
      }
    } else {
      // 停止流动的岩浆
      R(-4, -146, 5, 26, '#3f3b41');
      R(4, -142, 4, 20, '#3f3b41');
      R(-10, -154, 20, 5, '#4a454c');
    }
  } else if (kind === 'sky') {
    // 云团
    const cloudC = dull ? 'rgba(110, 120, 136, 0.55)' : 'rgba(255, 255, 255, 0.85)';
    const cloudD = dull ? 'rgba(84, 94, 110, 0.55)' : 'rgba(214, 236, 255, 0.8)';
    circle(-86, -28, 26, cloudD);
    circle(-56, -40, 32, cloudC);
    circle(76, -24, 24, cloudD);
    circle(50, -38, 30, cloudC);
    // 浮空岛
    tri([[-76, -44], [76, -44], [30, 0], [-20, 8]], dull ? '#3d3a4a' : '#6c5ca2');
    tri([[-76, -44], [76, -44], [44, -22], [-44, -26]], dull ? '#4a4658' : '#8c7bc2');
    R(-80, -54, 160, 12, dull ? '#4a5560' : '#7fe2a4');
    R(-80, -54, 160, 4, dull ? '#5c6874' : '#b8f5c9');
    // 岛上小塔与圣树
    R(-26, -92, 14, 38, dull ? '#565264' : '#efe3c4');
    R(-30, -100, 22, 8, dull ? '#6a6678' : '#ffd166');
    R(-4, -82, 10, 28, dull ? '#4c4858' : '#d8ccaa');
    circle(28, -74, 18, dull ? '#4c5860' : '#46b881');
    R(25, -62, 6, 14, dull ? '#3c3a44' : '#5c3c28');
    if (!dull) {
      // 天空瀑布
      R(66, -44, 6, 62, 'rgba(190, 236, 255, 0.85)');
      R(68, -44, 2, 62, '#ffffff');
      R(60, -2, 14, 6, 'rgba(220, 246, 255, 0.7)');
      // 浮空碎石
      tri([[96, -66], [110, -62], [98, -54]], '#8c7bc2');
      tri([[-110, -72], [-96, -68], [-108, -58]], '#8c7bc2');
    } else {
      // 碎裂的浮空岛
      ctx.strokeStyle = '#20232e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-30, -46);
      ctx.lineTo(-10, -26);
      ctx.lineTo(-22, -8);
      ctx.moveTo(30, -46);
      ctx.lineTo(18, -22);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawBigTitle(ctx, alpha, t) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const y = 208 + Math.sin(t * 1.2) * 3;
  // 光晕
  const glow = ctx.createRadialGradient(480, y, 20, 480, y, 380);
  glow.addColorStop(0, 'rgba(255, 236, 170, 0.35)');
  glow.addColorStop(1, 'rgba(255, 236, 170, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(60, y - 160, 840, 280);
  // 标题
  ctx.font = '900 74px "Arial Black", "Microsoft YaHei", sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(22, 30, 48, 0.92)';
  ctx.strokeText('DINO ADVENTURE', 480, y);
  const g = ctx.createLinearGradient(0, y - 40, 0, y + 40);
  g.addColorStop(0, '#fff7d6');
  g.addColorStop(0.55, '#ffd166');
  g.addColorStop(1, '#ff9f5c');
  ctx.fillStyle = g;
  ctx.fillText('DINO ADVENTURE', 480, y);
  // 副标
  ctx.font = 'bold 24px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(22, 30, 48, 0.9)';
  ctx.strokeText('PRIMORDIA · 初生纪元', 480, y + 66);
  ctx.fillStyle = '#eaf6ff';
  ctx.fillText('PRIMORDIA · 初生纪元', 480, y + 66);
  ctx.font = '15px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.fillStyle = 'rgba(220, 236, 255, 0.85)';
  ctx.fillText('A Tiny Dinosaur, A Big Adventure.', 480, y + 102);
  ctx.restore();
}

/** 绘制一帧开场动画。time 为已经播放的秒数（0 ~ CINEMATIC_DURATION）。 */
export function drawCinematic(ctx, time) {
  const t = clamp(time, 0, CINEMATIC_DURATION);
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // ---------- 背景
  const bg = ctx.createLinearGradient(0, 0, 0, 540);
  bg.addColorStop(0, '#04070f');
  bg.addColorStop(0.55, '#081022');
  bg.addColorStop(1, '#0e1930');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 960, 540);

  // ---------- 阶段一：黑屏与远古尘埃（0 ~ 3.2s）
  if (t < 3.2) {
    const k = smooth(t / 1.8);
    drawStars(ctx, t, 0.25 + k * 0.4);
    // 从黑暗中缓缓浮现的微尘
    for (let i = 0; i < 26; i += 1) {
      const a = hash(i * 5.3 + 1) * Math.PI * 2 + t * 0.25;
      const rr = 60 + hash(i * 2.1) * 240 + t * 14;
      const x = 480 + Math.cos(a) * rr;
      const y = 250 + Math.sin(a) * rr * 0.5;
      const alpha = k * (0.25 + 0.45 * Math.abs(Math.sin(t * 1.5 + i)));
      ctx.fillStyle = `rgba(200, 220, 255, ${alpha.toFixed(3)})`;
      ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
    }
    caption(ctx, '在时间开始之前……', smooth((t - 0.7) / 0.8) * (1 - smooth((t - 2.6) / 0.5)));
    fadeFromBlack(ctx, smooth((t - 0.1) / 1.3));
    ctx.restore();
    return;
  }

  // ---------- 阶段二：创世源核（3.2 ~ 6.8s）
  if (t < 6.8) {
    const lt = t - 3.2;
    const k = smooth(lt / 1.5);
    drawStars(ctx, t, 0.5);
    // 汇聚的光点
    for (let i = 0; i < 30; i += 1) {
      const a = hash(i * 3.7 + 2) * Math.PI * 2 + lt * 0.8;
      const rr = (1 - k) * 300 + 40;
      const x = 480 + Math.cos(a) * rr;
      const y = 244 + Math.sin(a) * rr * 0.6;
      ctx.fillStyle = `rgba(255, 240, 200, ${(0.25 + 0.5 * k).toFixed(3)})`;
      ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
    }
    drawCore(ctx, 480, 244, 12 + 26 * k, t, k);
    // 冲击光环
    if (lt > 1.2) {
      const rk = clamp((lt - 1.2) / 1.6, 0, 1);
      ctx.strokeStyle = `rgba(255, 236, 180, ${(0.55 * (1 - rk)).toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(480, 244, 40 + rk * 320, 18 + rk * 130, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    caption(ctx, '创世源核 · GENESIS CORE', smooth((lt - 0.8) / 0.8) * (1 - smooth((lt - 3.1) / 0.4)), { y: 452, size: 21, color: '#fff3d6' });
    caption(ctx, '它释放出四种原初之力，彼此平等，无分高低', smooth((lt - 2.0) / 0.6) * (1 - smooth((lt - 3.3) / 0.3)), { y: 486, size: 16 });
    fadeFromBlack(ctx, smooth((t - 3.2) / 0.6));
    ctx.restore();
    return;
  }

  // ---------- 阶段三：四力环绕（6.8 ~ 10.2s）
  if (t < 10.2) {
    const lt = t - 6.8;
    drawStars(ctx, t, 0.5);
    for (let i = 0; i < 4; i += 1) {
      drawStream(ctx, 480, 244, FORCE_STREAMS[i], t, 150 + i * 26, 0.9, i % 2 === 0 ? 1 : 1, 28);
    }
    drawCore(ctx, 480, 244, 30 + Math.sin(t * 2.4) * 2, t, 1);
    // 四力名称：依次高亮
    const active = Math.floor(lt / 0.85) % 4;
    for (let i = 0; i < 4; i += 1) {
      const f = FORCE_STREAMS[i];
      const x = 480 + (i - 1.5) * 150;
      const on = i === active;
      ctx.save();
      ctx.globalAlpha = on ? 1 : 0.55;
      ctx.textAlign = 'center';
      ctx.font = `bold ${on ? 22 : 17}px "Arial Black", "Microsoft YaHei", sans-serif`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(5, 9, 18, 0.85)';
      ctx.strokeText(f.name, x, 462);
      ctx.fillStyle = f.color;
      ctx.fillText(f.name, x, 462);
      ctx.font = 'bold 15px "Microsoft YaHei", "PingFang SC", sans-serif';
      ctx.strokeText(f.cn, x, 488);
      ctx.fillStyle = '#eaf3ff';
      ctx.fillText(f.cn, x, 488);
      ctx.restore();
    }
    caption(ctx, '它们交织、流动，共同织出初生纪元的模样', smooth((lt - 1.0) / 0.6) * (1 - smooth((lt - 3.0) / 0.4)), { y: 56, size: 18 });
    fadeFromBlack(ctx, smooth((t - 6.8) / 0.5));
    ctx.restore();
    return;
  }

  // ---------- 阶段四：四大生态（10.2 ~ 16.2s）
  if (t < 16.2) {
    const lt = t - 10.2;
    const idx = Math.min(3, Math.floor(lt / 1.5));
    const k = clamp((lt - idx * 1.5) / 1.5, 0, 1);
    const biome = BIOMES[idx];
    setSky(ctx, biome.sky);
    drawStars(ctx, t, idx === 3 ? 0.35 : 0.15);
    const slide = (1 - smooth(k / 0.35)) * 46;
    ctx.save();
    ctx.globalAlpha = smooth(k / 0.3);
    drawBiome(ctx, biome.id, 480 + slide + (k - 0.5) * 16, 452, 2.15, t, false);
    ctx.restore();
    // 名称
    const a = smooth(k / 0.3) * (1 - smooth((k - 0.86) / 0.14));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = '900 46px "Arial Black", "Microsoft YaHei", sans-serif';
    ctx.lineWidth = 9;
    ctx.strokeStyle = 'rgba(5, 9, 18, 0.88)';
    ctx.strokeText(biome.en, 480, 78);
    ctx.fillStyle = biome.accent;
    ctx.fillText(biome.en, 480, 78);
    ctx.font = 'bold 24px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeText(biome.cn, 480, 122);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(biome.cn, 480, 122);
    ctx.font = 'bold 15px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeText(biome.tag, 480, 154);
    ctx.fillStyle = 'rgba(236, 246, 255, 0.92)';
    ctx.fillText(biome.tag, 480, 154);
    ctx.restore();
    fadeFromBlack(ctx, smooth((t - 10.2) / 0.45));
    ctx.restore();
    return;
  }

  // ---------- 阶段五：枯寂降临（16.2 ~ 20.0s）
  if (t < 20.0) {
    const lt = t - 16.2;
    const k = smooth(lt / 2.4);
    setSky(ctx, ['#0a0d14', '#141a24', '#20262f']);
    drawStars(ctx, t, 0.18 * (1 - k));
    const baseY = 372;
    const xs = [176, 378, 580, 782];
    for (let i = 0; i < 4; i += 1) {
      ctx.save();
      ctx.globalAlpha = 0.92;
      drawBiome(ctx, BIOMES[i].id, xs[i], baseY, 0.86, t, true);
      ctx.restore();
    }
    // 从生态中飘散、消失的「记忆光点」
    for (let i = 0; i < 26; i += 1) {
      const col = i % 4;
      const p = ((lt * 0.42 + i * 0.137) % 1 + 1) % 1;
      const x = xs[col] + (hash(i * 3.9) - 0.5) * 150 + Math.sin(t * 1.5 + i) * 12;
      const y = baseY - 60 - p * 210;
      const a = Math.sin(p * Math.PI) * (1 - k * 0.4) * 0.85;
      ctx.fillStyle = `rgba(210, 224, 240, ${a.toFixed(3)})`;
      ctx.fillRect(Math.round(x), Math.round(y), 3, 3);
    }
    // 灰雾
    ctx.save();
    ctx.globalAlpha = k * 0.55;
    const veil = ctx.createLinearGradient(0, 0, 0, 540);
    veil.addColorStop(0, 'rgba(40, 48, 62, 0)');
    veil.addColorStop(1, 'rgba(40, 48, 62, 0.85)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, 960, 540);
    ctx.restore();
    // 飘落的灰烬
    for (let i = 0; i < 22; i += 1) {
      const p = ((lt * 0.16 + i * 0.173) % 1 + 1) % 1;
      const x = hash(i * 1.9 + 4) * 960 + Math.sin(t * 1.2 + i) * 14;
      const y = p * 540;
      ctx.fillStyle = `rgba(170, 178, 190, ${(0.25 + 0.35 * Math.sin(p * Math.PI)).toFixed(3)})`;
      ctx.fillRect(Math.round(x), Math.round(y), 2, 4);
    }
    const ta = smooth((lt - 0.6) / 0.7);
    ctx.save();
    ctx.globalAlpha = ta;
    ctx.textAlign = 'center';
    ctx.font = '900 54px "Arial Black", "Microsoft YaHei", sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(5, 8, 14, 0.9)';
    ctx.strokeText('THE WITHERING', 480, 92);
    ctx.fillStyle = '#c9d2e2';
    ctx.fillText('THE WITHERING', 480, 92);
    ctx.font = 'bold 24px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeText('枯 寂', 480, 140);
    ctx.fillStyle = '#e6ecf7';
    ctx.fillText('枯 寂', 480, 140);
    ctx.restore();
    caption(ctx, '森林枯萎、冰晶失光、岩浆停滞、浮空岛碎裂……', smooth((lt - 1.4) / 0.7), { y: 486, size: 17 });
    caption(ctx, '自然之力不再流动，生态之间失去了联系', smooth((lt - 2.3) / 0.6), { y: 514, size: 15, color: '#b9c4d6' });
    fadeFromBlack(ctx, smooth((t - 16.2) / 0.5));
    ctx.restore();
    return;
  }

  // ---------- 阶段六：镜头推向翡翠森林（20.0 ~ 23.0s）
  if (t < 23.0) {
    const lt = t - 20.0;
    const k = smooth(lt / 2.6);
    setSky(ctx, ['#07181a', '#103222', '#1d4a30']);
    drawStars(ctx, t, 0.25 * (1 - k));
    const s = 2.0 + k * 1.5;
    drawBiome(ctx, 'forest', 480, 470 + k * 40, s, t, false);
    // 森林深处的生命之种
    const sx = 480;
    const sy = 360 + k * 16;
    const r = 8 + k * 26;
    drawCore(ctx, sx, sy, r, t, 0.55 + k * 0.45);
    caption(ctx, '但生命，总会找到新的萌芽。', smooth((lt - 0.5) / 0.7), { y: 60, size: 20, color: '#e6ffe9' });
    caption(ctx, '在翡翠森林的心脏，一颗生命之种正在苏醒……', smooth((lt - 1.5) / 0.7), { y: 500, size: 16 });
    fadeFromBlack(ctx, smooth((t - 20.0) / 0.5));
    ctx.restore();
    return;
  }

  // ---------- 阶段七：豆豆诞生（23.0 ~ 27.2s）
  if (t < 27.2) {
    const lt = t - 23.0;
    setSky(ctx, ['#06161a', '#0f2f21', '#1d4a30']);
    drawBiome(ctx, 'forest', 480, 500, 2.6, t, false);
    // 地面
    ctx.fillStyle = 'rgba(6, 20, 18, 0.55)';
    ctx.fillRect(0, 438, 960, 102);
    // 从生命之种迸发的光柱
    const k = smooth(lt / 1.3);
    const footX = 480;
    const footY = 442;
    ctx.save();
    ctx.globalAlpha = Math.sin(clamp(lt / 1.6, 0, 1) * Math.PI) * 0.9;
    const beam = ctx.createLinearGradient(0, 60, 0, footY);
    beam.addColorStop(0, 'rgba(190, 255, 210, 0)');
    beam.addColorStop(1, 'rgba(255, 250, 200, 0.8)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(footX - 18, 60);
    ctx.lineTo(footX + 18, 60);
    ctx.lineTo(footX + 54, footY);
    ctx.lineTo(footX - 54, footY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // 地面光环
    ctx.save();
    ctx.globalAlpha = 0.75 * k;
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(footX, footY, 46 + k * 70, 12 + k * 16, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    // 迸散的生命光点
    for (let i = 0; i < 26; i += 1) {
      const a = (i / 26) * Math.PI * 2 + lt * 0.6;
      const rr = 20 + k * (90 + hash(i * 2.7) * 90);
      const x = footX + Math.cos(a) * rr;
      const y = footY - 34 + Math.sin(a) * rr * 0.6 - k * 22;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 240, 170, 0.9)' : 'rgba(160, 245, 190, 0.85)';
      ctx.fillRect(Math.round(x), Math.round(y), 3, 3);
    }
    // 豆豆登场：从光中「啵」地弹出来
    if (lt > 0.55) {
      const bk = smooth((lt - 0.55) / 1.1);
      const pop = 0.35 + 0.65 * bk + Math.sin(bk * Math.PI) * 0.12;
      const hop = Math.sin(clamp((lt - 1.9) / 0.6, 0, 1) * Math.PI) * 26;
      const idle = lt > 2.7;
      ctx.save();
      ctx.globalAlpha = bk;
      // 影子
      ctx.fillStyle = 'rgba(4, 14, 12, 0.35)';
      ctx.beginPath();
      ctx.ellipse(footX, footY + 2, 40 * pop, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.translate(footX, footY - hop);
      ctx.scale(pop, pop);
      ctx.translate(-footX, -footY);
      drawDino(ctx, footX, footY, {
        p: 6,
        facing: 1,
        state: idle ? 'idle' : 'idle',
        time: t,
        evo: 1,
        jumpStretch: Math.sin(clamp((lt - 1.9) / 0.6, 0, 1) * Math.PI) * 0.4,
      });
      ctx.restore();
      // 诞生的小星星
      for (let i = 0; i < 8; i += 1) {
        const a = t * 2 + i * 0.785;
        const rr = 52 + Math.sin(t * 3 + i) * 6;
        const sx = footX + Math.cos(a) * rr;
        const sy = footY - 62 + Math.sin(a) * rr * 0.5;
        ctx.fillStyle = `rgba(255, 246, 190, ${(0.55 + 0.4 * Math.sin(t * 5 + i)).toFixed(3)})`;
        ctx.fillRect(Math.round(sx - 1.5), Math.round(sy - 5), 3, 10);
        ctx.fillRect(Math.round(sx - 5), Math.round(sy - 1.5), 10, 3);
      }
    }
    caption(ctx, '一只小小的恐龙诞生了——它叫「豆豆」', smooth((lt - 1.0) / 0.7), { y: 506, size: 20, color: '#fff8e0' });
    caption(ctx, 'THE LITTLE ONE · 能感知万物生命之间的联系', smooth((lt - 2.2) / 0.7), { y: 60, size: 17, color: '#d9f7e2' });
    fadeFromBlack(ctx, smooth((t - 23.0) / 0.5));
    ctx.restore();
    return;
  }

  // ---------- 阶段八：奔向远方 + 标题（27.2 ~ 34.0s）
  {
    const lt = t - 27.2;
    setSky(ctx, ['#081a2e', '#143a52', '#2f6a8a']);
    drawStars(ctx, t, 0.4);
    // 远景山丘
    ctx.fillStyle = 'rgba(20, 62, 70, 0.8)';
    ctx.beginPath();
    ctx.ellipse(180, 470, 320, 120, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(760, 480, 340, 130, 0, 0, Math.PI * 2);
    ctx.fill();
    // 地面
    ctx.fillStyle = '#2c7a4d';
    ctx.fillRect(0, 440, 960, 100);
    ctx.fillStyle = '#3b9a5e';
    ctx.fillRect(0, 434, 960, 10);
    ctx.fillStyle = '#256a44';
    ctx.fillRect(0, 470, 960, 70);
    // 草丛
    for (let i = 0; i < 26; i += 1) {
      const gx = hash(i * 2.3 + 1) * 960;
      const h = 8 + hash(i + 4) * 12;
      ctx.fillStyle = i % 2 ? '#2f8b45' : '#3fae5e';
      ctx.fillRect(Math.round(gx), Math.round(448 - h), 3, Math.round(h + 6));
    }
    // 奔跑的豆豆
    const runK = clamp(lt / 4.4, 0, 1);
    const dx = 280 + runK * 290;
    const hop = Math.abs(Math.sin(lt * 5.2)) * (lt < 4.2 ? 22 : 0);
    const footY = 472;
    ctx.fillStyle = 'rgba(6, 20, 16, 0.3)';
    ctx.beginPath();
    ctx.ellipse(dx, footY + 2, 30, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    drawDino(ctx, dx, footY - hop, {
      p: 4,
      facing: 1,
      state: lt < 4.4 ? 'run' : 'idle',
      time: t,
      runPhase: lt * 11,
      evo: 1,
      jumpStretch: hop > 4 ? 0.35 : 0,
    });
    // 脚下的星尘
    for (let i = 0; i < 12; i += 1) {
      const p = ((lt * 0.8 + i * 0.21) % 1 + 1) % 1;
      const x = dx - 20 - p * 120 + Math.sin(i * 3.3) * 10;
      const y = 446 - Math.sin(p * Math.PI) * 26 - (i % 3) * 8;
      ctx.fillStyle = `rgba(255, 240, 170, ${(0.65 * (1 - p)).toFixed(3)})`;
      ctx.fillRect(Math.round(x), Math.round(y), 3, 3);
    }
    // 标题
    const ta = smooth((lt - 2.2) / 1.2);
    drawBigTitle(ctx, ta, t);
    // 结尾淡出
    const out = smooth((t - 32.9) / 1.0);
    if (out > 0) {
      ctx.fillStyle = `rgba(4, 6, 12, ${out.toFixed(3)})`;
      ctx.fillRect(0, 0, 960, 540);
    }
    fadeFromBlack(ctx, smooth((t - 27.2) / 0.6) * (1 - 0));
    ctx.restore();
    return;
  }
}

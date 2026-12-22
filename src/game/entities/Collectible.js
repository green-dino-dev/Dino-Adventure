// 收集物的像素绘制：金币与星星果实。
// 宝箱由 ForestLevel.drawChest 负责（因为它在关卡里是固定位置的场景物件）。

const TAU = Math.PI * 2;

export function drawCoin(ctx, cx, cy, time, phase = 0) {
  const y = cy + Math.sin(time * 3.1 + phase) * 2.2;
  const spin = Math.cos(time * 5.2 + phase);
  const rx = Math.max(2.2, 9 * Math.abs(spin) + 1.6);

  // 外圈
  ctx.fillStyle = '#a5621b';
  ctx.beginPath();
  ctx.ellipse(cx, y + 0.6, rx + 2, 11.4, 0, 0, TAU);
  ctx.fill();
  // 币面
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath();
  ctx.ellipse(cx, y, rx, 9.4, 0, 0, TAU);
  ctx.fill();
  // 内圈高光
  if (rx > 4.2) {
    ctx.fillStyle = '#ffe98f';
    ctx.beginPath();
    ctx.ellipse(cx - 0.6, y, rx * 0.58, 6.4, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff7cf';
    ctx.fillRect(cx - rx * 0.36, y - 6, Math.max(1.6, rx * 0.2), 3.2);
  }
  // 转到正面时闪一下
  if (spin > 0.86) {
    ctx.fillStyle = 'rgba(255,250,220,0.95)';
    ctx.fillRect(cx - 1, y - 15, 2.2, 6);
    ctx.fillRect(cx - 3, y - 12.6, 6.2, 2.2);
  }
}

export function starPath(ctx, cx, cy, spikes, outer, inner, rotation = 0) {
  ctx.beginPath();
  const total = spikes * 2;
  for (let i = 0; i < total; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = rotation + (i * Math.PI) / spikes;
    const px = cx + Math.cos(angle) * radius;
    const py = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function drawFruit(ctx, cx, cy, time, phase = 0) {
  const y = cy + Math.sin(time * 2.7 + phase) * 3;
  const pulse = 1 + Math.sin(time * 3.4 + phase) * 0.055;

  // 暖色光晕
  const glow = ctx.createRadialGradient(cx, y, 2, cx, y, 38);
  glow.addColorStop(0, 'rgba(255,236,140,0.55)');
  glow.addColorStop(0.45, 'rgba(255,198,86,0.2)');
  glow.addColorStop(1, 'rgba(255,198,86,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 40, y - 40, 80, 80);

  ctx.save();
  ctx.translate(cx, y);
  ctx.rotate(Math.sin(time * 1.7 + phase) * 0.16);
  ctx.scale(pulse, pulse);

  // 叶子与果柄
  ctx.fillStyle = '#3e9a4c';
  ctx.beginPath();
  ctx.ellipse(6, -15, 6.5, 3.3, -0.45, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#72dc6a';
  ctx.beginPath();
  ctx.ellipse(-5, -15, 5.6, 3, 0.6, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#7a4d2e';
  ctx.fillRect(-1.6, -19, 3.2, 6);

  // 五角星果身
  starPath(ctx, 0, 0.5, 5, 15, 7.2, -Math.PI / 2);
  const grad = ctx.createLinearGradient(0, -14, 0, 15);
  grad.addColorStop(0, '#fff3a6');
  grad.addColorStop(0.5, '#ffd34d');
  grad.addColorStop(1, '#ff9c3f');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = '#9c5a15';
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // 高光
  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  ctx.beginPath();
  ctx.ellipse(-4.5, -3.5, 3, 4.6, -0.45, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillRect(-7, -7, 2.4, 2.4);
  ctx.restore();

  // 环绕的小星点
  for (let i = 0; i < 3; i += 1) {
    const angle = time * 1.25 + i * 2.1 + phase;
    const sx = cx + Math.cos(angle) * 24;
    const sy = y + Math.sin(angle * 1.35) * 21;
    const alpha = 0.45 + 0.4 * Math.sin(time * 5 + i * 2.1 + phase);
    ctx.fillStyle = `rgba(255,248,210,${Math.max(0, alpha)})`;
    ctx.fillRect(Math.round(sx) - 1, Math.round(sy) - 3, 2, 6);
    ctx.fillRect(Math.round(sx) - 3, Math.round(sy) - 1, 6, 2);
  }
}

// Dino Adventure — 冒烟测试（真实浏览器 + 真实 rAF + 真实键鼠/触控输入）
// 运行方式：先启动 `npm run preview`（或 `npm run dev`），再执行 `npm run test:smoke`
// 可用环境变量：DINO_URL（默认 http://127.0.0.1:4173/）、DINO_BROWSER（浏览器可执行文件路径）、
// DINO_PROXY（可选，浏览器访问目标站点时使用的 HTTP 代理，例如测试公网地址时在本机直连受限的情况下使用）

import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.DINO_URL || 'http://127.0.0.1:4173/';
const PROXY = process.env.DINO_PROXY || '';
const BROWSER =
  process.env.DINO_BROWSER ||
  [
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
  ].find((p) => fs.existsSync(p));
const SAVE_KEY = 'dino-adventure-save-v1';
const SHOTS = path.resolve('tests/screenshots');
fs.mkdirSync(SHOTS, { recursive: true });

if (!BROWSER) {
  console.error('找不到可用的 Chromium 内核浏览器，请设置 DINO_BROWSER。');
  process.exit(1);
}

// ------------------------------------------------------------------ 测试工具
const results = [];
let currentSection = '';
function beginSection(name) {
  currentSection = name;
  console.log(`\n=== ${name} ===`);
}
function check(name, ok, detail = '') {
  const passed = Boolean(ok);
  results.push({ section: currentSection, name, passed, detail: String(detail) });
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}${detail !== '' ? `  — ${detail}` : ''}`);
  return passed;
}
async function step(name, fn) {
  beginSection(name);
  try {
    await fn();
  } catch (err) {
    check('该环节完整执行', false, String(err?.message || err).split('\n')[0]);
  }
}

const bags = [];
function watch(page) {
  const bag = { consoleErrors: [], pageErrors: [], failed: [] };
  page.on('console', (m) => {
    if (m.type() === 'error') bag.consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => bag.pageErrors.push(`${e.message} :: ${(e.stack || '').split('\n').slice(0, 4).join(' <- ')}`));
  // 页面主文档导航失败由 gotoRetry / reloadRetry 重试并在用例中断言；
  // 这里记录子资源（JS/CSS/favicon 等）加载失败：重试中被中止的旧导航、以及导航/刷新重试时被浏览器中止（ERR_ABORTED）的旧页面子资源请求不计入。
  page.on('requestfailed', (r) => {
    if (r.resourceType() === 'document') return;
    const err = r.failure()?.errorText || '';
    if (err === 'net::ERR_ABORTED') return;
    bag.failed.push(`${r.url()} ${err}`);
  });
  bags.push(bag);
  return bag;
}

const snap = (page) => page.evaluate(() => window.__DINO__.debug.snapshot());
const blur = (page) => page.evaluate(() => {
  if (document.activeElement && typeof document.activeElement.blur === 'function') document.activeElement.blur();
});
const tp = (page, x, y = null) =>
  page.evaluate(({ x, y }) => {
    const dbg = window.__DINO__.debug;
    return y == null ? dbg.teleport(x) : dbg.teleport(x, y);
  }, { x, y });
const place = (page, x, y, options) =>
  page.evaluate(({ x, y, options }) => window.__DINO__.debug.setPlayerPosition(x, y, options), { x, y, options });
const setHp = (page, hp) => page.evaluate((v) => window.__DINO__.debug.setHp(v), hp);
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name) });
const waitFn = (page, fn, arg, timeout = 3000) => page.waitForFunction(fn, arg, { timeout, polling: 16 });
// 公网测试时经过代理，偶发连接重置；导航失败时自动重试
// 3.0：全新存档首次进入会自动播放开场动画（会覆盖首页按钮）；除专门测试开场动画的用例外，导航后统一跳过动画回到首页。
const dismissOpeningCinematic = async (target) => {
  try {
    await target.waitForFunction(() => window.__DINO__ && window.__DINO__.state === 'menu', null, { timeout: 8000 }).catch(() => {});
    await target.evaluate(() => {
      const g = window.__DINO__;
      if (g && g.cinematic && g.cinematic.active) g.debug.skipCinematic();
    });
  } catch {
    /* 页面可能处于跳转中，忽略 */
  }
};
const gotoRetry = async (target, url, options = {}, tries = 4) => {
  let lastErr;
  for (let i = 1; i <= tries; i++) {
    try {
      await target.goto(url, { timeout: 45000, ...options });
      await dismissOpeningCinematic(target);
      return;
    } catch (err) {
      lastErr = err;
      console.log(`  goto retry ${i}/${tries}: ${String(err?.message || err).split('\n')[0]}`);
      await target.waitForTimeout(1200);
    }
  }
  throw lastErr;
};
// 3.0：专门测试开场动画的用例需要「不跳过动画」的原始导航
const gotoRaw = async (target, url, options = {}, tries = 4) => {
  let lastErr;
  for (let i = 1; i <= tries; i++) {
    try {
      await target.goto(url, { timeout: 45000, ...options });
      return;
    } catch (err) {
      lastErr = err;
      console.log(`  gotoRaw retry ${i}/${tries}: ${String(err?.message || err).split('\n')[0]}`);
      await target.waitForTimeout(1200);
    }
  }
  throw lastErr;
};
const reloadRetry = async (target, options = {}, tries = 4) => {
  let lastErr;
  for (let i = 1; i <= tries; i++) {
    try {
      await target.reload({ timeout: 45000, ...options });
      await dismissOpeningCinematic(target);
      return;
    } catch (err) {
      lastErr = err;
      console.log(`  reload retry ${i}/${tries}: ${String(err?.message || err).split('\n')[0]}`);
      await target.waitForTimeout(1200);
    }
  }
  throw lastErr;
};
const text = (page, sel) => page.locator(sel).textContent();
const visible = (page, sel) => page.locator(sel).isVisible();
const readSave = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), SAVE_KEY);
const dataUrl = (page) => page.evaluate(() => document.getElementById('game-canvas').toDataURL());
const holdKey = async (page, key, ms) => {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
};
// 2.2 起首次开始冒险会先弹出世界观故事简介（仅一次）：自动点「开始冒险」进入游戏
const startFromHome = async (page, useTap = false) => {
  if (useTap) await page.tap('#btn-start');
  else await page.click('#btn-start');
  await page.waitForTimeout(160);
  if (await page.locator('#overlay-story').isVisible().catch(() => false)) {
    await page.locator('#btn-story-start').click();
  }
};

const browser = await chromium.launch({
  executablePath: BROWSER,
  headless: true,
  proxy: PROXY ? { server: PROXY } : undefined,
  args: ['--disable-gpu', '--autoplay-policy=no-user-gesture-required'],
});

let winScore = 0;
let menuBag = null;

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  menuBag = watch(page);

  // ================================================================ 1. 首页与菜单
  await step('1. 首页加载、菜单与弹窗', async () => {
    await gotoRetry(page, BASE, { waitUntil: 'networkidle' });
    await waitFn(page, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await page.waitForTimeout(700);

    const info = await page.evaluate(() => {
      const c = document.getElementById('game-canvas');
      const data = c.getContext('2d').getImageData(0, 0, 960, 540).data;
      const colors = new Set();
      for (let i = 0; i < data.length && colors.size < 80; i += 4 * 211) {
        colors.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
      }
      const r = document.getElementById('stage').getBoundingClientRect();
      return {
        title: document.title,
        colors: colors.size,
        stage: { x: r.x, y: r.y, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight },
        canvas: { w: c.width, h: c.height },
        resources: performance.getEntriesByType('resource').length,
        bg: getComputedStyle(document.body).backgroundColor,
      };
    });
    check('页面标题包含游戏名', /Dino|小恐龙/i.test(info.title), info.title);
    check('Canvas 为 960×540', info.canvas.w === 960 && info.canvas.h === 540, JSON.stringify(info.canvas));
    check('首页 Canvas 已绘制彩色像素画面', info.colors >= 20, `${info.colors} 种采样颜色`);
    const st = info.stage;
    check(
      '舞台按 16:9 等比缩放并完整落在窗口内',
      Math.abs(st.w / st.h - 16 / 9) < 0.02 && st.x >= -1 && st.y >= -1 && st.x + st.w <= st.vw + 1 && st.y + st.h <= st.vh + 1,
      `${st.w.toFixed(0)}×${st.h.toFixed(0)} @ (${st.x.toFixed(0)},${st.y.toFixed(0)})`
    );
    check('菜单状态正确', (await snap(page)).state === 'menu');
    check('CSS 已生效（viewport 非透明背景）', info.bg !== 'rgba(0, 0, 0, 0)' && info.resources >= 2, `${info.bg} / ${info.resources} 个资源`);

    // 菜单恐龙呼吸/摇尾动画：画面随时间变化
    const f1 = await dataUrl(page);
    await page.waitForTimeout(500);
    const f2 = await dataUrl(page);
    check('首页恐龙与背景动画持续运行', f1 !== f2);

    // 按钮初始状态
    check('“开始冒险”按钮可见可用', await visible(page, '#btn-start') && !(await page.locator('#btn-start').isDisabled()));
    check('无存档时“继续游戏”按钮禁用', await page.locator('#btn-continue').isDisabled());
    check('“继续游戏”副标题显示暂无存档', (await text(page, '#continue-sub')).includes('暂无存档'));
    check('“操作说明”“设置”按钮可见', (await visible(page, '#btn-help')) && (await visible(page, '#btn-settings')));
    check('首页冒险日志已渲染', (await text(page, '#home-record')).includes('冒险日志'));
    check('桌面端默认不显示触屏按钮', !(await page.evaluate(() => document.body.classList.contains('is-touch'))) && !(await visible(page, '#touch-controls')));
    await shot(page, '01-menu.png');

    // hover / active 反馈
    const before = await page.evaluate(() => getComputedStyle(document.getElementById('btn-help')).transform);
    await page.hover('#btn-help');
    await page.waitForTimeout(160);
    const hovered = await page.evaluate(() => getComputedStyle(document.getElementById('btn-help')).transform);
    check('按钮 hover 有位移反馈', hovered !== before && hovered !== 'none', `${before} → ${hovered}`);
    const box = await page.locator('#btn-help').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(170);
    const pressed = await page.evaluate(() => getComputedStyle(document.getElementById('btn-help')).transform);
    check('按钮按下有下沉反馈', pressed !== hovered, `${hovered} → ${pressed}`);
    await page.mouse.move(8, 8, { steps: 3 });
    await page.mouse.up();
    check('按下后移出松开不会误触发按钮', !(await visible(page, '#overlay-help')));

    // 操作说明
    await page.click('#btn-help');
    await page.waitForSelector('#overlay-help', { state: 'visible' });
    await page.waitForTimeout(300);
    const helpText = await text(page, '#overlay-help');
    check('操作说明弹窗打开并列出按键', ['空格', 'Shift', 'J', 'K', 'Esc'].every((k) => helpText.includes(k)));
    await shot(page, '02-help.png');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#overlay-help', { state: 'hidden' });

    // 设置：即时生效并写入 localStorage
    await page.click('#btn-settings');
    await page.waitForSelector('#overlay-settings', { state: 'visible' });
    await page.waitForTimeout(400);
    await shot(page, '03-settings.png');
    await page.locator('#set-sfx').fill('40');
    check('音效滑杆调整后显示 40%', (await text(page, '#set-sfx-val')) === '40%', await text(page, '#set-sfx-val'));
    check('音效设置即时写入存档', (await snap(page)).settings.sfx === 0.4 && (await readSave(page)).settings.sfx === 0.4);
    await page.locator('#set-music').fill('20');
    check('音乐滑杆调整后显示 20%', (await text(page, '#set-music-val')) === '20%');
    await page.locator('#set-muted').check();
    check('静音复选框写入设置', (await snap(page)).settings.muted === true);
    await page.locator('#set-muted').uncheck();
    await page.click('#btn-settings-done');
    await page.waitForSelector('#overlay-settings', { state: 'hidden' });
    await page.click('#btn-settings');
    await page.waitForSelector('#overlay-settings', { state: 'visible' });
    check('重新打开设置仍保留上次数值', (await page.locator('#set-sfx').inputValue()) === '40' && (await page.locator('#set-music').inputValue()) === '20');
    await page.locator('#set-sfx').fill('70');
    await page.locator('#set-music').fill('35');
    await page.click('#btn-settings-done');
    await page.waitForSelector('#overlay-settings', { state: 'hidden' });
    check('设置恢复默认值并持久化', (await snap(page)).settings.sfx === 0.7 && (await readSave(page)).settings.music === 0.35);

    const audio = await page.evaluate(() => {
      const a = window.__DINO__.audio;
      return { hasCtx: Boolean(a.ctx), state: a.ctx ? a.ctx.state : null };
    });
    check('用户手势后已创建 Web Audio 上下文', audio.hasCtx, `state=${audio.state}`);

    // 窄窗口缩放
    await page.setViewportSize({ width: 800, height: 500 });
    await page.waitForTimeout(250);
    const narrow = await page.evaluate(() => {
      const r = document.getElementById('stage').getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight };
    });
    check(
      '窗口缩小时舞台自动适配且不溢出',
      Math.abs(narrow.w / narrow.h - 16 / 9) < 0.02 && narrow.x >= -1 && narrow.y >= -1 && narrow.x + narrow.w <= narrow.vw + 1 && narrow.y + narrow.h <= narrow.vh + 1,
      `${narrow.w.toFixed(0)}×${narrow.h.toFixed(0)}`
    );
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForTimeout(250);
  });

  // ================================================================ 2. 新游戏与基础操作
  await step('2. 开始游戏、角色移动与技能', async () => {
    await startFromHome(page);
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 2000);
    await blur(page);
    let s = await snap(page);
    check('点击开始进入游戏', s.state === 'playing' && s.hp === 5 && s.coins === 0 && s.fruits === 0, `hp=${s.hp}`);
    check('HUD 显示、主菜单隐藏', (await visible(page, '#hud')) && !(await visible(page, '#screen-menu')));
    check('新局立即写入进行中存档', s.saveRunActive === true && (await readSave(page)).run.active === true);
    check('初始敌人包含 4 史莱姆 + 3 飞行怪 + Boss', s.enemiesAlive.length === 8 && ['slime_1', 'slime_4', 'bat_1', 'bat_3', 'boss'].every((id) => s.enemiesAlive.some((e) => e.id === id)), s.enemiesAlive.map((e) => e.id).join(','));
    check('HUD 显示 5 颗心', (await page.locator('#hud-hearts .heart').count()) === 5 && (await page.locator('#hud-hearts .heart.empty').count()) === 0);
    check('区域横幅初始显示阳光森林', (await text(page, '#hud-zone-name')).trim() === '阳光森林');
    // 6.0：踏入世界时的旁白对话会让世界进入「对话阶段」（敌人与机关停手）；本节验证角色操作与敌人受击，先走完旁白对话
    await page.evaluate(() => window.__DINO__.debug.flushDialog());
    await page.waitForTimeout(350);
    check('角色落地待机状态为 idle', (await snap(page)).player.state === 'idle', (await snap(page)).player.state);
    await shot(page, '04-game-start.png');

    // 向右移动 → 跑动 → 松开减速
    const x0 = (await snap(page)).player.x;
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(220);
    const running = await snap(page);
    check('按住 → 进入 run 状态并向右加速', running.player.state === 'run' && running.player.vx > 150 && running.player.facing === 1, `vx=${running.player.vx}`);
    await page.waitForTimeout(280);
    await page.keyboard.up('ArrowRight');
    const x1 = (await snap(page)).player.x;
    check('向右移动产生明显位移', x1 - x0 > 70, `Δx=${(x1 - x0).toFixed(1)}`);
    await page.waitForTimeout(380);
    const stopped = await snap(page);
    check('松开方向键后角色减速停稳', Math.abs(stopped.player.vx) <= 1 && stopped.player.onGround, `vx=${stopped.player.vx}`);
    const x2 = stopped.player.x;
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(420);
    await page.keyboard.up('ArrowLeft');
    const left = await snap(page);
    check('按左键向左移动并转向', left.player.x < x2 - 45 && left.player.facing === -1, `Δx=${(left.player.x - x2).toFixed(1)}`);

    // 跳跃：长按达到完整高度
    await tp(page, 300);
    await page.waitForTimeout(120);
    const floorY = (await snap(page)).player.y;
    await page.keyboard.down('Space');
    let minY = floorY;
    for (let i = 0; i < 30; i += 1) {
      await page.waitForTimeout(25);
      const cur = await snap(page);
      if (cur.player.y < minY) minY = cur.player.y;
    }
    await page.keyboard.up('Space');
    await waitFn(page, () => window.__DINO__.debug.snapshot().player.onGround, null, 1500);
    check('长按跳跃可跃起超过 95px', floorY - minY > 95, `高度 ${(floorY - minY).toFixed(1)}px`);
    check('落地后回到地面高度', Math.abs((await snap(page)).player.y - floorY) < 0.5 && (await snap(page)).player.jumpsUsed === 0);

    // 二段跳与禁止三段跳
    await page.keyboard.down('Space');
    await page.waitForTimeout(110);
    const j1 = await snap(page);
    await page.keyboard.up('Space');
    check('首次跳跃离地并进入 jump 状态', !j1.player.onGround && j1.player.vy < 0 && j1.player.jumpsUsed === 1 && j1.player.state === 'jump', JSON.stringify({ vy: j1.player.vy, state: j1.player.state }));
    await page.waitForTimeout(80);
    await page.keyboard.down('Space');
    await page.waitForTimeout(70);
    const j2 = await snap(page);
    check('空中再次按跳触发二段跳', j2.player.jumpsUsed === 2 && j2.player.vy < 0, `vy=${j2.player.vy} jumps=${j2.player.jumpsUsed}`);
    await page.keyboard.up('Space');
    await page.waitForTimeout(60);
    await page.keyboard.down('Space');
    await page.waitForTimeout(70);
    const j3 = await snap(page);
    await page.keyboard.up('Space');
    check('空中第三次按跳不会触发三段跳', j3.player.jumpsUsed === 2 && j3.player.vy > j2.player.vy, `vy=${j3.player.vy} jumps=${j3.player.jumpsUsed}`);
    await waitFn(page, () => {
      const p = window.__DINO__.debug.snapshot().player;
      return !p.onGround && p.vy > 60 && p.state === 'fall';
    }, null, 1800);
    check('下落过程进入 fall 状态', true);
    await waitFn(page, () => window.__DINO__.debug.snapshot().player.onGround, null, 1800);

    // 真实按键二段跳跨过第一处深坑（x 2500~2620，宽 120px）
    await tp(page, 2380);
    await page.waitForTimeout(100);
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(150);
    await page.keyboard.down('Space');
    await page.waitForTimeout(230);
    await page.keyboard.up('Space');
    await page.waitForTimeout(20);
    await page.keyboard.down('Space');
    await page.waitForTimeout(60);
    await page.keyboard.up('Space');
    await page.waitForTimeout(620);
    await page.keyboard.up('ArrowRight');
    await waitFn(page, () => {
      const q = window.__DINO__.debug.snapshot();
      return q.player.onGround && q.player.x > 2630;
    }, null, 1500);
    await page.waitForTimeout(80);
    const crossed = await snap(page);
    check('真实按键二段跳跨过第一处深坑（宽 120px）且不受伤', crossed.hp === 5 && crossed.player.onGround && crossed.player.x > 2630 && crossed.player.x < 2800, `x=${crossed.player.x} hp=${crossed.hp}`);
    check('跨过深坑落地后点亮检查点 1', crossed.checkpointIndex === 1);
    await shot(page, '04b-pit-crossed.png');

    // 冲刺及冷却
    await tp(page, 300);
    await place(page, 300, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
    await page.waitForTimeout(150);
    const d0 = await snap(page);
    await page.keyboard.down('ShiftLeft');
    await page.waitForTimeout(35);
    const dashing = await snap(page);
    await page.keyboard.up('ShiftLeft');
    check('Shift 触发冲刺（dash 状态、高速前冲、起步冲击波）', dashing.player.state === 'dash' && dashing.player.dashTimer > 0 && Math.abs(dashing.player.vx) >= 640 && dashing.shockwaves >= 1, JSON.stringify({ state: dashing.player.state, vx: dashing.player.vx, shock: dashing.shockwaves }));
    await page.waitForTimeout(240);
    const d1 = await snap(page);
    check('冲刺产生约 100~140px 位移', d1.player.x - d0.player.x > 95 && d1.player.x - d0.player.x < 140, `Δx=${(d1.player.x - d0.player.x).toFixed(1)}`);
    check('冲刺后进入冷却且 HUD 显示冷却', d1.player.dashCooldown > 0.4 && (await page.locator('#skill-dash .skill-state').textContent()).match(/s$/) !== null, `${d1.player.dashCooldown.toFixed(2)}s / ${await page.locator('#skill-dash .skill-state').textContent()}`);
    await page.keyboard.down('ShiftLeft');
    await page.waitForTimeout(40);
    await page.keyboard.up('ShiftLeft');
    const d2 = await snap(page);
    check('冷却期间再次冲刺无效', d2.player.x - d1.player.x < 12 && d2.player.state !== 'dash', `Δx=${(d2.player.x - d1.player.x).toFixed(1)}`);
    // 6.2：冷却走游戏内时钟，机器负载高时帧步进偏慢，固定等 700ms 可能还差一点才归零；改为等待冷却与 HUD 同步就绪
    try {
      await waitFn(page, () => {
        const s = window.__DINO__.debug.snapshot();
        const el = document.querySelector('#skill-dash .skill-state');
        return s.player.dashCooldown <= 0.02 && el && el.textContent.trim() === '就绪';
      }, null, 2500);
    } catch {}
    await page.waitForTimeout(40);
    check('冷却结束后 HUD 恢复“就绪”', (await page.locator('#skill-dash .skill-state').textContent()) === '就绪');
    await page.keyboard.down('ShiftLeft');
    await page.waitForTimeout(40);
    const d3 = await snap(page);
    await page.keyboard.up('ShiftLeft');
    check('冷却结束后可以再次冲刺', d3.player.state === 'dash' && d3.player.dashTimer > 0);
    await page.waitForTimeout(350);

    // 金币：沿地面行走拾取
    await tp(page, 268);
    await page.waitForTimeout(60);
    await holdKey(page, 'ArrowRight', 480);
    await page.waitForTimeout(120);
    let sCoin = await snap(page);
    check('走过金币行自动拾取金币', sCoin.coins >= 3, `coins=${sCoin.coins}`);
    check('HUD 金币数量与逻辑一致', (await text(page, '#hud-coins')) === String(sCoin.coins) && (await page.evaluate(() => window.__DINO__.save.stats.totalCoins)) === sCoin.coins, `HUD=${await text(page, '#hud-coins')}`);
    const coinsOnMapAfterRow = sCoin.coinsOnMap;

    // 星星果实（林间高台）
    await tp(page, 770, 266);
    await waitFn(page, () => window.__DINO__.debug.snapshot().fruits >= 1, null, 1500);
    const sFruit = await snap(page);
    check('接触星星果实完成收集（1/8）', sFruit.fruits === 1 && sFruit.fruitsOnMap === 7 && sFruit.collectedIds.includes('fruit_1'));
    check('果实 HUD 与提示更新', (await text(page, '#hud-fruits')) === '1/8' && (await text(page, '#toast')).includes('星星果实'), await text(page, '#toast'));

    // 尾击击败史莱姆
    await tp(page, 1000);
    await page.waitForTimeout(80);
    let cur = await snap(page);
    const slime1 = cur.enemiesAlive.find((e) => e.id === 'slime_1');
    await setHp(page, 5);
    await place(page, slime1.x - 58, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
    await page.waitForTimeout(20);
    await page.keyboard.down('KeyJ');
    await page.waitForTimeout(55);
    const attacking = await snap(page);
    await page.keyboard.up('KeyJ');
    check('按 J 进入 attack 状态并开始冷却（带出尾击弧光与冲击波）', attacking.player.state === 'attack' && attacking.player.attackTimer > 0 && attacking.meleeSlashes >= 1, `state=${attacking.player.state} slashes=${attacking.meleeSlashes}`);
    await waitFn(page, () => window.__DINO__.debug.snapshot().defeatedIds.includes('slime_1'), null, 700);
    cur = await snap(page);
    check('尾击命中两次伤害击败森林史莱姆', !cur.enemiesAlive.some((e) => e.id === 'slime_1') && cur.hp === 5);
    check('击败敌人写入 defeatedIds', cur.defeatedIds.includes('slime_1'));
    check('攻击冷却期间 HUD 反映冷却', (await page.locator('#skill-attack .skill-state').textContent()) !== '就绪' || attacking.player.attackCooldown > 0);
    await page.waitForTimeout(120);
    await shot(page, '05-slime-combat.png');

    // 火焰吐息：空放火球
    await page.waitForTimeout(350);
    await tp(page, 2000);
    await place(page, 2000, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
    await page.waitForTimeout(40);
    await page.keyboard.press('KeyK');
    await waitFn(page, () => window.__DINO__.debug.snapshot().projectiles >= 1, null, 500);
    const fireShoot = await snap(page);
    check('按 K 发射火球投射物（Lv.1 基础火焰样式）', fireShoot.projectiles >= 1 && fireShoot.player.fireCooldown > 0.5 && fireShoot.projectileStyles.includes('fire'), `projectiles=${fireShoot.projectiles} styles=${fireShoot.projectileStyles}`);
    const fireState = await page.locator('#skill-fire .skill-state').textContent();
    check('吐息技能 HUD 显示发动 / 冷却秒数', fireState === '发动' || /^\d\.\ds$/.test(fireState), fireState);
    await page.waitForTimeout(280);
    const fireState2 = await page.locator('#skill-fire .skill-state').textContent();
    check('吐息结束后技能 HUD 显示冷却倒计时', /^\d\.\ds$/.test(fireState2), fireState2);
    await shot(page, '06-firebreath.png');
    await waitFn(page, () => window.__DINO__.debug.snapshot().projectiles === 0, null, 1800);

    // 火球击败另一只史莱姆
    await page.waitForTimeout(900);
    cur = await snap(page);
    const slime2 = cur.enemiesAlive.find((e) => e.id === 'slime_2');
    await place(page, slime2.x - 72, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
    await page.waitForTimeout(25);
    await page.keyboard.press('KeyK');
    await waitFn(page, () => window.__DINO__.debug.snapshot().defeatedIds.includes('slime_2'), null, 900);
    cur = await snap(page);
    check('火球命中并击败蘑菇山谷史莱姆', !cur.enemiesAlive.some((e) => e.id === 'slime_2') && cur.defeatedIds.includes('slime_2'));

    // 隐藏宝箱
    await tp(page, 1200);
    await page.waitForTimeout(100);
    const beforeChest = await snap(page);
    await tp(page, 4846, 236);
    await waitFn(page, () => window.__DINO__.debug.snapshot().chestOpened === true, null, 1500);
    await page.waitForTimeout(80);
    const afterChest = await snap(page);
    check('接触隐藏宝箱打开并获得 8 金币', afterChest.chestOpened && afterChest.coins === beforeChest.coins + 8, `${beforeChest.coins} → ${afterChest.coins}`);
    check('宝箱提示与 HUD 更新', (await text(page, '#toast')).includes('宝箱') && (await text(page, '#hud-coins')) === String(afterChest.coins), await text(page, '#toast'));
    check('未越过检查点 2 时检查点索引保持为 1', afterChest.checkpointIndex === 1, `checkpointIndex=${afterChest.checkpointIndex}`);
    check('宝箱与收集进度写入存档', (await readSave(page)).run.chestOpened === true && (await readSave(page)).run.fruits === 1);
    await shot(page, '07-chest.png');
    await tp(page, 1200);
    await page.waitForTimeout(200);
  });

  // ================================================================ 3. 伤害、深坑与检查点
  await step('3. 尖刺、深坑、滚刺球与检查点', async () => {
    // 尖刺
    await tp(page, 1200);
    await setHp(page, 5);
    await page.waitForTimeout(100);
    await tp(page, 1300);
    await waitFn(page, () => window.__DINO__.debug.snapshot().hp < 5, null, 1200);
    const hit = await snap(page);
    check('踩到尖刺扣 1 点生命并进入受伤无敌', hit.hp === 4 && hit.player.invulnTimer > 0, `hp=${hit.hp} invuln=${hit.player.invulnTimer.toFixed(2)}`);
    check('受伤状态为 hurt、HUD 心减少 1 颗', hit.player.state === 'hurt' && (await page.locator('#hud-hearts .heart.empty').count()) === 1, hit.player.state);
    await page.waitForTimeout(320);
    const afterHit = await snap(page);
    check('无敌时间内不会连续扣血', afterHit.hp === 4, `hp=${afterHit.hp}`);

    // 深坑 → 回到最近检查点（检查点 1：x=2660）
    await tp(page, 1200);
    await setHp(page, 5);
    await place(page, 2555, 560, { onGround: false, vx: 0, vy: 200, facing: 1 });
    await waitFn(page, () => {
      const s = window.__DINO__.debug.snapshot();
      return s.hp === 4 && s.player.x < 2800 && s.player.onGround;
    }, null, 3000);
    await page.waitForTimeout(80);
    const pit = await snap(page);
    check('掉进深坑扣 1 点生命并回到最近检查点', pit.hp === 4 && pit.player.x > 2630 && pit.player.x < 2680, `x=${pit.player.x} hp=${pit.hp}`);
    check('深坑重生后有短暂无敌与提示', pit.player.invulnTimer > 0.8 && (await text(page, '#toast')).includes('深坑'), `invuln=${pit.player.invulnTimer.toFixed(2)} / ${await text(page, '#toast')}`);

    // 移动障碍：滚刺球
    await tp(page, 1400);
    await setHp(page, 5);
    await page.waitForTimeout(80);
    await tp(page, 4700);
    await waitFn(page, () => window.__DINO__.debug.snapshot().hp < 5, null, 8000);
    const roller = await snap(page);
    check('被移动滚刺球撞到会扣血', roller.hp === 4, `hp=${roller.hp}`);
    await tp(page, 4450);
    await page.waitForTimeout(150);

    // 区域切换：古老遗迹
    await setHp(page, 5);
    await tp(page, 5510);
    await waitFn(page, () => window.__DINO__.debug.snapshot().zoneIndex === 2, null, 1000);
    await page.waitForTimeout(150);
    const zone = await snap(page);
    check('进入第三区域古老遗迹', zone.zoneIndex === 2 && (await text(page, '#hud-zone-name')).trim() === '古老遗迹', await text(page, '#hud-zone-name'));
    check('区域切换触发区域横幅', (await visible(page, '#zone-banner')) && (await text(page, '#zone-banner-name')).trim() === '古老遗迹', await text(page, '#zone-banner-name'));
    check('经过检查点 2 后检查点索引为 2', zone.checkpointIndex === 2, `checkpointIndex=${zone.checkpointIndex}`);
    await page.waitForTimeout(260);
    await shot(page, '08-ruins-zone.png');
  });

  // ================================================================ 4. 存档刷新与继续游戏
  let beforeReload = null;
  await step('4. 自动存档、刷新页面与继续游戏', async () => {
    // 先离开 5460 的尖刺边缘，站到检查点 2 旁的实地再等待自动存档
    await tp(page, 5420);
    await page.waitForTimeout(80);
    await setHp(page, 4);
    await page.waitForTimeout(1950); // 等待自动存档（1.6s 周期）
    const raw = await readSave(page);
    beforeReload = await snap(page);
    check('进行中存档自动写入 localStorage', raw && raw.run && raw.run.active === true);
    check('存档记录生命、金币、果实、检查点、宝箱', raw.run.hp === 4 && raw.run.coins === beforeReload.coins && raw.run.fruits === 1 && raw.run.checkpointIndex === 2 && raw.run.chestOpened === true, JSON.stringify({ hp: raw.run.hp, coins: raw.run.coins, fruits: raw.run.fruits, cp: raw.run.checkpointIndex }));
    check('累计金币、已击败敌人随存档保存', raw.stats.totalCoins === beforeReload.coins && raw.run.defeated.includes('slime_1') && raw.run.defeated.includes('slime_2'));

    await reloadRetry(page, { waitUntil: 'networkidle' });
    await waitFn(page, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await page.waitForTimeout(450);
    check('刷新后回到主菜单', (await snap(page)).state === 'menu');
    check('刷新后“继续游戏”按钮启用', !(await page.locator('#btn-continue').isDisabled()));
    const sub = await text(page, '#continue-sub');
    check('继续按钮显示检查点段数与金币', sub.includes('第 3 段') && sub.includes(`${beforeReload.coins} 金币`), sub);
    await shot(page, '09-menu-continue.png');

    await page.click('#btn-continue');
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 2000);
    await blur(page);
    await page.waitForTimeout(180);
    const resumed = await snap(page);
    check('继续游戏恢复到上次进度', resumed.state === 'playing' && resumed.hp === 4 && resumed.fruits === 1 && resumed.checkpointIndex === 2 && resumed.coins >= beforeReload.coins && resumed.coins <= beforeReload.coins + 2, JSON.stringify({ hp: resumed.hp, coins: resumed.coins, savedCoins: beforeReload.coins, fruits: resumed.fruits, cp: resumed.checkpointIndex }));
    const collectedKept = beforeReload.collectedIds.every((id) => resumed.collectedIds.includes(id));
    check('继续游戏恢复收集物与敌人状态', resumed.chestOpened === true && resumed.fruitsOnMap === 7 && collectedKept && resumed.defeatedIds.includes('slime_1') && resumed.defeatedIds.includes('slime_2') && !resumed.enemiesAlive.some((e) => e.id === 'slime_1' || e.id === 'slime_2') && resumed.coinsOnMap <= beforeReload.coinsOnMap && resumed.coinsOnMap >= beforeReload.coinsOnMap - 8, `fruitsOnMap=${resumed.fruitsOnMap} coinsOnMap=${resumed.coinsOnMap}/${beforeReload.coinsOnMap} collectedKept=${collectedKept}`);
    check('继续游戏从最近检查点出生且时间延续', resumed.player.x > 5400 && resumed.player.x < 5450 && resumed.time >= beforeReload.time, `x=${resumed.player.x} time=${resumed.time.toFixed(1)}s`);
    check('恢复进度后 HUD 同步', (await text(page, '#hud-coins')) === String(resumed.coins) && (await text(page, '#hud-fruits')) === '1/8' && (await page.locator('#hud-hearts .heart.empty').count()) === 1);
    check('继续游戏提示恢复成功', (await text(page, '#toast')).includes('恢复'), await text(page, '#toast'));
    await page.waitForTimeout(250);
    await shot(page, '10-resumed-ruins.png');
  });

  // ================================================================ 5. Boss 与通关结算
  await step('5. Boss 战、屏障、终点与通关结算', async () => {
    let s = await snap(page);
    check('读档后 Boss 尚未唤醒且血量为 18', s.bossState === 'sleep' && s.bossHp === 18 && s.barrierOpen === false, `bossState=${s.bossState} hp=${s.bossHp}`);

    // 先走到检查点 3（x=5980），此时还没越过唤醒线 6040
    await tp(page, 5990);
    await waitFn(page, () => window.__DINO__.debug.snapshot().checkpointIndex === 3, null, 1200);
    await page.waitForTimeout(120);
    s = await snap(page);
    check('检查点 3 在 Boss 苏醒前点亮', s.checkpointIndex === 3 && s.bossAwake === false, `cp=${s.checkpointIndex} bossState=${s.bossState}`);

    await tp(page, 6100);
    await waitFn(page, () => window.__DINO__.debug.snapshot().bossAwake === true, null, 1200);
    await page.waitForTimeout(120);
    s = await snap(page);
    check('越过触发线唤醒遗迹守卫', s.bossAwake === true, `bossState=${s.bossState}`);
    check('Boss 血条出现且名称正确', (await visible(page, '#boss-bar')) && (await text(page, '#boss-name')).includes('苔藓巨像') && (await text(page, '#boss-hp-text')).includes('18'), `${await text(page, '#boss-name')} / ${await text(page, '#boss-hp-text')}`);
    check('Boss 苏醒提示出现', (await text(page, '#toast')).includes('守卫'), await text(page, '#toast'));
    await shot(page, '11-boss-awake.png');
    // 6.2：Boss 初醒对白属于对话阶段，玩家此时不能出手——先跳过本段对白再开始真实按键反击
    await page.evaluate(() => { window.__DINO__.debug.flushDialog(); });
    await waitFn(page, () => !window.__DINO__.isDialoguePhase(), null, 2000);
    await page.waitForTimeout(60);

    // 屏障阻挡
    await place(page, 6800, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(650);
    await page.keyboard.up('ArrowRight');
    const blocked = await snap(page);
    check('未击败 Boss 时屏障挡住去路', blocked.player.x <= 6816 && blocked.player.x >= 6808 && blocked.barrierOpen === false, `x=${blocked.player.x}`);
    check('屏障阻挡期间出现提示', (await text(page, '#toast')).length > 0, await text(page, '#toast'));

    // 真实按键尾击 Boss（调试接口仅用于贴位与回血兜底，伤害全部来自真实 J 键）
    let hits = 0;
    let guardHeals = 0;
    let finalHpBefore = null;
    for (let i = 0; i < 30 && hits < 9; i += 1) {
      let cur = await snap(page);
      if (cur.state !== 'playing') break;
      const boss = cur.enemiesAlive.find((e) => e.id === 'boss');
      if (!boss) break;
      if (cur.player.attackCooldown > 0.03) {
        await page.waitForTimeout(120);
        continue;
      }
      if (cur.hp <= 1) {
        await setHp(page, 5);
        guardHeals += 1;
        cur = await snap(page);
      }
      await place(page, boss.x - 58, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
      await page.waitForTimeout(18);
      if (cur.bossHp <= 2) {
        await setHp(page, 4);
        finalHpBefore = 4;
      }
      const prevHp = cur.bossHp;
      await page.keyboard.press('KeyJ');
      try {
        await waitFn(page, (prev) => {
          const x = window.__DINO__.debug.snapshot();
          const b = x.enemiesAlive.find((e) => e.id === 'boss');
          return !b || x.bossHp <= prev - 2;
        }, prevHp, 650);
        hits += 1;
      } catch {
        /* 攻击被 Boss 位移躲开或处于冷却，下一轮重试 */
      }
      await page.waitForTimeout(80);
    }
    await waitFn(page, () => window.__DINO__.debug.snapshot().bossDefeated === true, null, 1500);
    await page.waitForTimeout(120);
    s = await snap(page);
    check('通过真实尾击按键对 Boss 造成 9 次有效伤害', hits === 9, `hits=${hits} guardHeals=${guardHeals}`);
    check('Boss 被击败、屏障解除', s.bossDefeated === true && s.barrierOpen === true && !s.enemiesAlive.some((e) => e.id === 'boss') && s.defeatedIds.includes('boss') && s.bossHp === 0);
    check('击败 Boss 后回复 1 点生命（4 → 5）', finalHpBefore === 4 && s.hp === 5, `hp=${s.hp}`);
    await page.waitForFunction(() => document.getElementById('boss-bar').classList.contains('hidden'), null, { timeout: 800 });
    check('Boss 击败后血条隐藏', await page.evaluate(() => document.getElementById('boss-bar').classList.contains('hidden')));
    await shot(page, '12-boss-defeated.png');

    // 走向森林之门
    await tp(page, 6950);
    await page.waitForTimeout(80);
    await page.keyboard.down('ArrowRight');
    await waitFn(page, () => ['victory', 'result'].includes(window.__DINO__.state), null, 2200);
    await page.keyboard.up('ArrowRight');
    const vic = await snap(page);
    check('越过终点触发胜利演出', vic.state === 'victory' || vic.state === 'result', `state=${vic.state}`);
    if (vic.state === 'victory') {
      await page.waitForTimeout(350);
      await shot(page, '13-victory.png');
    }
    await waitFn(page, () => window.__DINO__.state === 'result', null, 3500);
    await page.waitForTimeout(300);
    s = await snap(page);
    winScore = s.lastResult?.score || 0;
    check('通关结算界面出现且判定为胜利', s.state === 'result' && s.resultType === 'win' && s.lastResult?.won === true);
    const resUi = await page.evaluate(() => ({
      visible: !document.getElementById('overlay-result').classList.contains('hidden'),
      title: document.getElementById('result-title').textContent,
      kicker: document.getElementById('result-kicker').textContent,
      desc: document.getElementById('result-desc').textContent,
      stats: document.querySelectorAll('#result-stats .result-stat').length,
      score: document.getElementById('result-score').textContent.replace(/\s+/g, ' ').trim(),
      panelClass: document.getElementById('result-panel').className,
      retryText: document.getElementById('btn-result-retry').textContent,
      homeText: document.getElementById('btn-result-home').textContent,
      hudHidden: document.getElementById('hud').classList.contains('hidden'),
    }));
    check('结算面板文案与统计卡完整', resUi.visible && resUi.title.includes('冒险成功') && resUi.stats === 3 && resUi.hudHidden, `${resUi.kicker} / ${resUi.title} / ${resUi.stats} 张统计卡`);
    check('结算显示金币、果实、通关时间与得分', s.lastResult.fruits === 1 && s.lastResult.coins >= 8 && s.lastResult.time > 1 && winScore > 0 && s.lastResult.chestOpened === true, JSON.stringify({ coins: s.lastResult.coins, fruits: s.lastResult.fruits, time: +s.lastResult.time.toFixed(1), score: winScore }));
    check('结算面板显示新纪录与时间奖励', s.lastResult.isNewBest === true && resUi.score.includes('NEW RECORD') && resUi.score.includes('时间奖励') && s.lastResult.score === s.lastResult.bestScore, resUi.score);
    check('通关写入累计数据与最佳成绩', s.saveCompleted === true && s.saveBest.score === winScore && s.saveStats.wins === 1 && s.saveRunActive === false, JSON.stringify({ best: s.saveBest.score, wins: s.saveStats.wins }));
    check('结算按钮文案正确', resUi.retryText === '重新挑战' && resUi.homeText === '返回首页', `${resUi.retryText} / ${resUi.homeText}`);
    await shot(page, '14-result-win.png');

    const winResult = s.lastResult;
    // 重新挑战：重置关卡与单局数据，但保留累计数据
    await page.click('#btn-result-retry');
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 2000);
    await blur(page);
    // 6.0：通关后苔苔加入队伍，重新挑战时会先播放「苔苔 · 微光森林」同行对话（对话阶段计时暂停）；先走完对话再验证计时与暂停
    await page.evaluate(() => window.__DINO__.debug.flushDialog());
    await page.waitForTimeout(150);
    s = await snap(page);
    check('结算界面“重新挑战”开始全新一局，且因本关已通关一次进入「试炼 Lv.1」（Boss 18 → 23 生命、小怪生命 ×1.25）', s.state === 'playing' && s.hp === 5 && s.coins === 0 && s.fruits === 0 && s.time < 0.9 && s.checkpointIndex === 0 && s.bossHp === 23 && s.trialTier === 1 && s.enemyHpMul === 1.25 && s.bossDefeated === false && s.barrierOpen === false && s.chestOpened === false && s.fruitsOnMap === 8 && s.enemiesAlive.length === 8, JSON.stringify({ hp: s.hp, coins: s.coins, time: +s.time.toFixed(2), enemies: s.enemiesAlive.length, bossHp: s.bossHp, trial: s.trialTier, mul: s.enemyHpMul }));
    check('重新挑战保留累计金币、最佳成绩与通关次数', s.saveCompleted === true && s.saveBest.score === winScore && s.saveStats.wins === 1 && s.saveStats.totalCoins >= winResult.coins && s.saveRunActive === true, `totalCoins=${s.saveStats.totalCoins} winCoins=${winResult.coins}`);
    await page.waitForTimeout(250);
    await shot(page, '15-fresh-retry.png');
  });

  // ================================================================ 6. 暂停、HUD 按钮、静音、失败与重置
  await step('6. 暂停冻结、HUD 按钮、静音、失败结算与重置', async () => {
    // Esc 暂停
    await page.keyboard.press('Escape');
    await waitFn(page, () => window.__DINO__.state === 'paused', null, 1000);
    await page.waitForTimeout(80);
    check('Esc 暂停并弹出暂停面板', (await visible(page, '#overlay-pause')) === true);
    const p1 = await snap(page);
    const pauseCanvas1 = await dataUrl(page);
    await page.waitForTimeout(550);
    const p2 = await snap(page);
    const pauseCanvas2 = await dataUrl(page);
    check('暂停时关卡时间与角色位置完全冻结', Math.abs(p2.time - p1.time) < 0.0001 && p2.player.x === p1.player.x && p2.player.y === p1.player.y, `Δt=${(p2.time - p1.time).toFixed(4)}`);
    check('暂停时画面静止（逻辑与渲染均停止）', pauseCanvas1 === pauseCanvas2);
    await shot(page, '16-pause.png');
    await page.keyboard.press('Escape');
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 1000);
    await page.waitForTimeout(320);
    const p3 = await snap(page);
    check('再次按 Esc 恢复游戏且计时继续', p3.state === 'playing' && p3.time > p1.time + 0.15 && !(await visible(page, '#overlay-pause')), `Δt=${(p3.time - p1.time).toFixed(2)}s`);

    // HUD 暂停按钮 → 重新开始
    await page.click('#btn-pause');
    await waitFn(page, () => window.__DINO__.state === 'paused', null, 1000);
    await page.waitForSelector('#overlay-pause', { state: 'visible' });
    await page.click('#btn-restart');
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 1000);
    const sRestart = await snap(page);
    await blur(page);
    await page.waitForTimeout(300);
    let s = await snap(page);
    check('暂停面板“重新开始”重置本局并关闭面板', sRestart.state === 'playing' && sRestart.time < 0.5 && s.state === 'playing' && s.time > sRestart.time && s.time < sRestart.time + 0.8 && s.coins === 0 && s.checkpointIndex === 0 && !(await visible(page, '#overlay-pause')), JSON.stringify({ t0: +sRestart.time.toFixed(2), t1: +s.time.toFixed(2), coins: s.coins, cp: s.checkpointIndex }));

    // HUD 暂停按钮 → 返回主菜单
    await page.click('#btn-pause');
    await waitFn(page, () => window.__DINO__.state === 'paused', null, 1000);
    await page.waitForSelector('#overlay-pause', { state: 'visible' });
    await page.click('#btn-pause-home');
    await waitFn(page, () => window.__DINO__.state === 'menu', null, 1000);
    await page.waitForTimeout(200);
    check('暂停面板“返回主菜单”回到首页', (await visible(page, '#screen-menu')) && !(await visible(page, '#hud')) && !(await visible(page, '#overlay-pause')));
    check('存在进行中存档时继续按钮启用并显示段数', !(await page.locator('#btn-continue').isDisabled()) && (await text(page, '#continue-sub')).includes('第 1 段'), await text(page, '#continue-sub'));
    const homeRecord = await text(page, '#home-record');
    check('首页记录展示最佳成绩与通关次数', homeRecord.includes('最佳纪录') && homeRecord.includes(`${winScore} 分`) && homeRecord.includes('已通关 1 次'), homeRecord.replace(/\s+/g, ' ').trim().slice(0, 80));
    await shot(page, '17-menu-record.png');

    // 从首页继续
    await page.click('#btn-continue');
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 2000);
    await blur(page);
    await page.waitForTimeout(200);
    s = await snap(page);
    check('返回首页后仍可继续刚才重新开始的一局', s.state === 'playing' && s.saveRunActive === true && s.time < 2 && s.hp === 5, `time=${s.time.toFixed(2)}`);

    // HUD 静音按钮
    const mutedBefore = (await snap(page)).settings.muted;
    await page.click('#btn-mute');
    await page.waitForTimeout(100);
    s = await snap(page);
    const muteBtn = await page.evaluate(() => {
      const b = document.getElementById('btn-mute');
      return { pressed: b.getAttribute('aria-pressed'), text: b.textContent.trim(), muted: b.classList.contains('is-muted') };
    });
    check('HUD 静音按钮切换静音设置并持久化', s.settings.muted === !mutedBefore && (await readSave(page)).settings.muted === !mutedBefore && muteBtn.pressed === 'true', JSON.stringify(muteBtn));
    await page.click('#btn-mute');
    await page.waitForTimeout(100);
    check('再次点击静音按钮恢复声音', (await snap(page)).settings.muted === false && (await page.evaluate(() => document.getElementById('btn-mute').getAttribute('aria-pressed'))) === 'false');

    // 失败流程
    await setHp(page, 1);
    await place(page, 2555, 560, { onGround: false, vx: 0, vy: 200, facing: 1 });
    await waitFn(page, () => ['dying', 'result'].includes(window.__DINO__.state), null, 1500);
    await waitFn(page, () => window.__DINO__.state === 'result', null, 3500);
    await page.waitForTimeout(300);
    s = await snap(page);
    const loseUi = await page.evaluate(() => ({
      title: document.getElementById('result-title').textContent,
      kicker: document.getElementById('result-kicker').textContent,
      desc: document.getElementById('result-desc').textContent,
      zone: document.querySelector('#result-score .result-zone')?.textContent || '',
      stats: document.querySelectorAll('#result-stats .result-stat').length,
      panelClass: document.getElementById('result-panel').className,
      retryText: document.getElementById('btn-result-retry').textContent,
      homeText: document.getElementById('btn-result-home').textContent,
      visible: !document.getElementById('overlay-result').classList.contains('hidden'),
    }));
    check('生命归零进入失败结算', s.state === 'result' && s.resultType === 'lose' && s.lastResult?.won === false && s.hp === 0);
    check('失败面板显示“游戏结束”与止步区域', loseUi.visible && loseUi.title === '游戏结束' && loseUi.kicker.includes('FAILED') && loseUi.stats === 3 && loseUi.zone.length > 0 && loseUi.desc.includes('倒下了'), `${loseUi.kicker} / ${loseUi.title} / ${loseUi.desc}`);
    check('失败后清除进行中存档但保留累计数据', s.saveRunActive === false && s.saveRunActive === false && s.saveStats.wins === 1 && s.saveBest.score === winScore);
    check('失败面板按钮文案为重新挑战 / 返回主菜单', loseUi.retryText === '重新挑战' && loseUi.homeText === '返回主菜单', `${loseUi.retryText} / ${loseUi.homeText}`);
    await shot(page, '18-result-lose.png');

    await page.click('#btn-result-retry');
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 2000);
    await blur(page);
    await page.waitForTimeout(250);
    s = await snap(page);
    check('失败结算“重新挑战”开始新一局', s.state === 'playing' && s.hp === 5 && s.coins === 0 && s.time < 0.9 && s.saveRunActive === true && s.lastResult === null);
    await page.click('#btn-pause');
    await waitFn(page, () => window.__DINO__.state === 'paused', null, 1000);
    await page.waitForSelector('#overlay-pause', { state: 'visible' });
    await page.click('#btn-pause-home');
    await waitFn(page, () => window.__DINO__.state === 'menu', null, 1000);
    await page.waitForTimeout(150);

    // 重置全部存档
    await page.click('#btn-settings');
    await page.waitForSelector('#overlay-settings', { state: 'visible' });
    await page.locator('#set-sfx').fill('55');
    await page.locator('#set-music').fill('15');
    await page.click('#btn-reset-save');
    await page.waitForSelector('#overlay-confirm', { state: 'visible' });
    await shot(page, '19-confirm-reset.png');
    await page.click('#btn-confirm-reset');
    await page.waitForTimeout(250);
    s = await snap(page);
    const afterReset = await readSave(page);
    check('确认重置后存档恢复初始值', s.saveCompleted === false && s.saveBest === null && s.saveStats.totalCoins === 0 && s.saveStats.wins === 0 && s.saveRunActive === false && s.settings.sfx === 0.7 && s.settings.music === 0.35 && s.settings.muted === false, JSON.stringify({ settings: s.settings, stats: s.saveStats }));
    check('重置确认与设置弹窗关闭', !(await visible(page, '#overlay-confirm')) && !(await visible(page, '#overlay-settings')));
    check('重置后首页继续按钮禁用且数值刷新', (await page.locator('#btn-continue').isDisabled()) && (await text(page, '#continue-sub')).includes('暂无存档') && (await page.locator('#home-record').textContent()).includes('冒险日志') && (await readSave(page)).run === null, (await text(page, '#home-record')).replace(/\s+/g, ' ').trim().slice(0, 60));
    await page.click('#btn-settings');
    await page.waitForSelector('#overlay-settings', { state: 'visible' });
    check('设置滑杆随重置同步回默认', (await page.locator('#set-sfx').inputValue()) === '70' && (await text(page, '#set-sfx-val')) === '70%' && (await page.locator('#set-music').inputValue()) === '35');
    await page.click('#btn-settings-done');
    await page.waitForSelector('#overlay-settings', { state: 'hidden' });
  });

  // ================================================================ 7. 损坏存档容错
  await step('7. localStorage 损坏与非法规存档容错', async () => {
    await page.evaluate((key) => localStorage.setItem(key, '{ this is not json !!!'), SAVE_KEY);
    await reloadRetry(page, { waitUntil: 'networkidle' });
    await waitFn(page, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await page.waitForTimeout(850);
    let s = await snap(page);
    const corrupted = await page.evaluate(() => ({ flag: window.__DINO__.saveSystem.corrupted, toast: document.getElementById('toast').textContent, saved: localStorage.getItem('dino-adventure-save-v1') }));
    check('损坏 JSON 不会导致崩溃，安全回到默认存档', s.state === 'menu' && s.saveCompleted === false && s.saveBest === null && s.saveRunActive === false && s.saveStats.totalCoins === 0 && corrupted.flag === true);
    check('损坏存档被默认值覆盖并给出提示', corrupted.saved && JSON.parse(corrupted.saved).version === 1 && corrupted.toast.length > 0, `toast: ${corrupted.toast}`);
    check('损坏存档下继续按钮禁用', await page.locator('#btn-continue').isDisabled());

    // 部分字段非法的存档：逐字段清洗
    const dirty = {
      version: 1,
      settings: { sfx: 99, music: -3, muted: 'yes' },
      stats: { totalCoins: 'abc', wins: -4, runsStarted: 'x' },
      completed: 1,
      best: { score: 'NaN', time: -5 },
      run: { active: true, coins: -50, hp: 99, checkpointIndex: 99, fruits: 500, time: -10, collected: [1, 'fruit_1', null], defeated: 'oops', chestOpened: 0 },
    };
    await page.evaluate(({ key, dirty }) => localStorage.setItem(key, JSON.stringify(dirty)), { key: SAVE_KEY, dirty });
    await reloadRetry(page, { waitUntil: 'networkidle' });
    await waitFn(page, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await page.waitForTimeout(300);
    s = await snap(page);
    const dirtyRun = await page.evaluate(() => { const run = window.__DINO__.save.run; return { run: run ? { ...run } : null }; });
    check('非法设置/统计字段被清洗并夹紧范围', s.settings.sfx === 1 && s.settings.music === 0 && s.settings.muted === true && s.saveStats.totalCoins === 0 && s.saveStats.wins === 0 && s.saveBest === null, JSON.stringify({ settings: s.settings, stats: s.saveStats }));
    check('非法的进行中存档被清洗为合法数值', dirtyRun.run.active === true && dirtyRun.run.coins === 0 && dirtyRun.run.hp === 5 && dirtyRun.run.checkpointIndex === 3 && dirtyRun.run.fruits === 1, JSON.stringify({ active: dirtyRun.run.active, coins: dirtyRun.run.coins, hp: dirtyRun.run.hp, cp: dirtyRun.run.checkpointIndex, fruits: dirtyRun.run.fruits }));
    check('部分损坏存档仍可继续', !(await page.locator('#btn-continue').isDisabled()));
    await page.click('#btn-continue');
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 2000);
    await blur(page);
    await page.waitForTimeout(250);
    s = await snap(page);
    check('从清洗后的存档继续游戏不崩溃且状态合法', s.state === 'playing' && s.hp === 5 && s.checkpointIndex === 3 && s.player.x > 5900 && s.player.x < 6000, `x=${s.player.x} cp=${s.checkpointIndex}`);
    await page.evaluate((key) => localStorage.removeItem(key), SAVE_KEY);
  });

  await context.close();

  // ================================================================ 8. 手机横屏触控与竖屏提示
  await step('8. 手机横屏触控与竖屏旋转提示', async () => {
    const mobileBag = [];
    const mctx = await browser.newContext({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 1,
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36',
    });
    const mp = await mctx.newPage();
    const mb = watch(mp);
    mobileBag.push(mb);
    await gotoRetry(mp, BASE, { waitUntil: 'networkidle' });
    await waitFn(mp, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await mp.waitForTimeout(600);
    check('触屏设备识别为 is-touch 模式', await mp.evaluate(() => document.body.classList.contains('is-touch') && matchMedia('(pointer: coarse)').matches));
    check('横屏时触控按钮在首页隐藏、旋转提示隐藏', !(await visible(mp, '#touch-controls')) && !(await visible(mp, '#rotate-hint')));
    const ms = await mp.evaluate(() => {
      const r = document.getElementById('stage').getBoundingClientRect();
      return { w: r.width, h: r.height, vw: innerWidth, vh: innerHeight, x: r.x, y: r.y };
    });
    check('手机横屏舞台适配 844×390 窗口', ms.w <= ms.vw && ms.h <= ms.vh && ms.x >= -1 && ms.y >= -1 && Math.abs(ms.w / ms.h - 16 / 9) < 0.02, `${ms.w.toFixed(0)}×${ms.h.toFixed(0)}`);

    await startFromHome(mp, true);
    await waitFn(mp, () => window.__DINO__.state === 'playing', null, 2500);
    await mp.waitForTimeout(350);
    check('点按开始后横屏显示触控按钮', await visible(mp, '#touch-controls'));
    const btnCount = await mp.locator('#touch-controls [data-action]').count();
    check('触控按钮包含左右/跳/尾击/冲刺/吐息 6 个', btnCount === 6, `${btnCount} 个`);
    await shot(mp, '20-mobile-landscape.png');
    // 6.2：开场旁白属于对话阶段（玩家与敌人同样不能出手），先走完开场对白再验证触屏战斗
    await mp.evaluate(() => window.__DINO__.debug.flushDialog());
    await waitFn(mp, () => !window.__DINO__.isDialoguePhase(), null, 2000);
    await mp.waitForTimeout(80);

    const cdp = await mctx.newCDPSession(mp);
    const center = async (sel) => {
      const b = await mp.locator(sel).boundingBox();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    };
    const rightC = await center('#touch-controls [data-action="right"]');
    const jumpC = await center('#touch-controls [data-action="jump"]');
    const attackC = await center('#touch-controls [data-action="attack"]');
    const fireC = await center('#touch-controls [data-action="fire"]');
    const dashC = await center('#touch-controls [data-action="dash"]');

    // 单指按住右移
    const m0 = await snap(mp);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: rightC.x, y: rightC.y, id: 1 }] });
    await mp.waitForTimeout(60);
    const pressedClass = await mp.evaluate(() => document.querySelector('#touch-controls [data-action="right"]').classList.contains('is-down'));
    await mp.waitForTimeout(420);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await mp.waitForTimeout(80);
    const m1 = await snap(mp);
    check('触屏按住右键角色持续右移并有按下反馈', m1.player.x - m0.player.x > 50 && m1.player.facing === 1 && pressedClass, `Δx=${(m1.player.x - m0.player.x).toFixed(1)} pressed=${pressedClass}`);
    await mp.waitForTimeout(350);

    // 多指：按住右键同时点跳
    const m2 = await snap(mp);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: rightC.x, y: rightC.y, id: 1 }] });
    await mp.waitForTimeout(120);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: rightC.x, y: rightC.y, id: 1 }, { x: jumpC.x, y: jumpC.y, id: 2 }] });
    await mp.waitForTimeout(90);
    const mJump = await snap(mp);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    check('触屏支持多指同时移动与跳跃', mJump.player.jumpsUsed >= 1 && !mJump.player.onGround && mJump.player.vx > 0, JSON.stringify({ jumpsUsed: mJump.player.jumpsUsed, onGround: mJump.player.onGround, vx: mJump.player.vx }));
    await mp.waitForTimeout(1100);
    check('松开触控后角色回到待机', (await snap(mp)).player.state === 'idle' || (await snap(mp)).player.state === 'run', (await snap(mp)).player.state);
    await waitFn(mp, () => window.__DINO__.debug.snapshot().player.onGround, null, 1500);

    // 触屏点按：尾击、吐息、冲刺
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: attackC.x, y: attackC.y, id: 3 }] });
    await mp.waitForTimeout(50);
    const mAtk = await snap(mp);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    check('触屏尾击按钮触发攻击', mAtk.player.state === 'attack' && mAtk.player.attackCooldown > 0, `state=${mAtk.player.state}`);
    await mp.waitForTimeout(420);

    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: fireC.x, y: fireC.y, id: 4 }] });
    await mp.waitForTimeout(110);
    const mFire = await snap(mp);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    check('触屏吐息按钮发射火球', mFire.projectiles >= 1 && mFire.player.fireCooldown > 0, `projectiles=${mFire.projectiles}`);
    await mp.waitForTimeout(300);

    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: dashC.x, y: dashC.y, id: 5 }] });
    await waitFn(mp, () => {
      const p = window.__DINO__.debug.snapshot().player;
      return p.dashTimer > 0 || p.dashCooldown > 0.5;
    }, null, 600);
    const mDash = await snap(mp);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    check('触屏冲刺按钮触发冲刺', mDash.player.dashTimer > 0 || mDash.player.dashCooldown > 0.5, `state=${mDash.player.state} dashTimer=${mDash.player.dashTimer.toFixed(2)} cd=${mDash.player.dashCooldown.toFixed(2)}`);

    // 暂停按钮（触屏点按）
    await mp.waitForTimeout(400);
    await mp.tap('#btn-pause');
    await waitFn(mp, () => window.__DINO__.state === 'paused', null, 1200);
    check('触屏点按 HUD 暂停按钮可暂停并隐藏触控按钮', (await mp.evaluate(() => window.__DINO__.state === 'paused')) && !(await visible(mp, '#touch-controls')) && (await visible(mp, '#overlay-pause')));
    await mp.tap('#btn-resume');
    await waitFn(mp, () => window.__DINO__.state === 'playing', null, 1200);
    check('触屏点按继续游戏恢复并重新显示触控按钮', await visible(mp, '#touch-controls'));
    await mctx.close();

    // 竖屏提示
    const pctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    });
    const pp = await pctx.newPage();
    watch(pp);
    await gotoRetry(pp, BASE, { waitUntil: 'networkidle' });
    await waitFn(pp, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await pp.waitForTimeout(500);
    const rotate = await pp.evaluate(() => {
      const el = document.getElementById('rotate-hint');
      const cs = getComputedStyle(el);
      return { display: cs.display, visible: cs.display !== 'none' && cs.visibility !== 'hidden', text: el.textContent.replace(/\s+/g, ' ').trim() };
    });
    check('手机竖屏显示“请旋转设备”提示', rotate.visible, rotate.text);
    await shot(pp, '21-mobile-portrait.png');
    await pctx.close();
  });

  // ================================================================ 8b. 手机旋转全流程、视口兜底与桌面端回归
  await step('8b. 手机旋转全流程、视口兜底与桌面端回归', async () => {
    const mobileUA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36';
    const rctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
      userAgent: mobileUA,
    });
    const rp = await rctx.newPage();
    watch(rp);
    await gotoRetry(rp, BASE, { waitUntil: 'networkidle' });
    await waitFn(rp, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await rp.waitForTimeout(650);

    const vstate = () => rp.evaluate(() => window.__DINO__.debug.viewport());
    const stageRect = () => rp.evaluate(() => {
      const r = document.getElementById('stage').getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight };
    });
    const fits = (r) => Math.abs(r.w / r.h - 16 / 9) < 0.02 && r.x >= -1 && r.y >= -1 && r.x + r.w <= r.vw + 1 && r.y + r.h <= r.vh + 1;
    const hintShown = () => rp.evaluate(() => getComputedStyle(document.getElementById('rotate-hint')).display !== 'none');

    // —— 手机竖屏打开
    let s0 = await vstate();
    check(
      '竖屏打开：识别为 portrait 且显示旋转遮罩',
      s0.orientation === 'portrait' && s0.showHint === true && (await hintShown()) && (await rp.evaluate(() => document.documentElement.dataset.orientation === 'portrait')),
      JSON.stringify({ o: s0.orientation, hint: s0.showHint, size: [s0.width, s0.height] })
    );
    check('竖屏状态读取到实际视口 390×844', s0.width === 390 && s0.height === 844 && s0.source === 'visual', JSON.stringify({ size: [s0.width, s0.height], src: s0.source }));
    check('竖屏舞台完整落在视口内且保持 16:9', fits(await stageRect()));

    // —— 兜底出口：方向锁定 / 无法判断时不会被遮罩永久困住
    await rp.tap('#btn-rotate-continue');
    await rp.waitForTimeout(260);
    check(
      '点击“仍然竖屏继续”后遮罩隐藏且不会误触开始游戏',
      !(await hintShown()) && (await rp.evaluate(() => window.__DINO__.state === 'menu')) && (await rp.evaluate(() => window.__DINO__.debug.viewport().dismissed === true))
    );
    check('竖屏继续后首页按钮可正常操作', await visible(rp, '#btn-start'));

    // —— 手机旋转为横屏
    await rp.setViewportSize({ width: 844, height: 390 });
    await waitFn(rp, () => window.__DINO__.debug.viewport().orientation === 'landscape' && document.documentElement.dataset.orientation === 'landscape', null, 2500);
    await rp.waitForTimeout(600);
    const s1 = await vstate();
    const r1 = await stageRect();
    check(
      '旋转到横屏后遮罩自动隐藏（无需刷新或点击）',
      s1.orientation === 'landscape' && s1.showHint === false && !(await hintShown()) && s1.dismissed === false,
      JSON.stringify({ o: s1.orientation, hint: s1.showHint })
    );
    check('旋转到横屏后读取到横屏视口 844×390', s1.width === 844 && s1.height === 390 && s1.source === 'visual', JSON.stringify({ size: [s1.width, s1.height], src: s1.source }));
    check('旋转到横屏后舞台按横屏视口重新放大适配', fits(r1) && r1.w > 600 && r1.h > 340, `${r1.w.toFixed(0)}×${r1.h.toFixed(0)} @ (${r1.x.toFixed(0)},${r1.y.toFixed(0)})`);

    // —— 横屏后刷新页面
    await reloadRetry(rp, { waitUntil: 'networkidle' });
    await waitFn(rp, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await rp.waitForTimeout(650);
    const s2 = await vstate();
    const r2 = await stageRect();
    check('横屏状态下刷新页面：保持横屏且不显示遮罩', s2.orientation === 'landscape' && s2.showHint === false && !(await hintShown()), JSON.stringify({ o: s2.orientation, size: [s2.width, s2.height] }));
    check('横屏刷新后舞台仍完整适配视口', fits(r2) && r2.w > 600, `${r2.w.toFixed(0)}×${r2.h.toFixed(0)}`);

    // —— 横屏状态下重新进入游戏
    await startFromHome(rp, true);
    await waitFn(rp, () => window.__DINO__.state === 'playing', null, 2500);
    await rp.waitForTimeout(350);
    check('横屏刷新后重新进入游戏正常并显示触控按钮', (await rp.evaluate(() => window.__DINO__.state === 'playing')) && (await visible(rp, '#touch-controls')));
    const jumpBox = await rp.locator('#touch-controls [data-action="jump"]').boundingBox();
    const dirBox = await rp.locator('#touch-controls [data-action="right"]').boundingBox();
    check(
      '横屏触控按钮尺寸适合手指点击且位于视口内',
      Boolean(jumpBox && dirBox) && jumpBox.width >= 60 && jumpBox.height >= 60 && dirBox.width >= 55
        && jumpBox.x >= 0 && jumpBox.y >= 0 && jumpBox.x + jumpBox.width <= 844 && jumpBox.y + jumpBox.height <= 390,
      `跳跃 ${jumpBox?.width.toFixed(0)}×${jumpBox?.height.toFixed(0)} · 方向 ${dirBox?.width.toFixed(0)}×${dirBox?.height.toFixed(0)}`
    );

    // —— 横屏切回竖屏（游戏中）
    await rp.setViewportSize({ width: 390, height: 844 });
    await waitFn(rp, () => window.__DINO__.debug.viewport().orientation === 'portrait', null, 2500);
    await rp.waitForTimeout(600);
    const s3 = await vstate();
    const state3 = await rp.evaluate(() => window.__DINO__.state);
    check(
      '游戏中切回竖屏：遮罩出现并自动暂停，避免在遮罩后盲跑受伤',
      s3.showHint === true && (await hintShown()) && state3 === 'paused' && (await visible(rp, '#overlay-pause')),
      JSON.stringify({ o: s3.orientation, state: state3 })
    );
    check('竖屏遮罩出现时触控按钮隐藏且进行中存档保留', !(await visible(rp, '#touch-controls')) && (await rp.evaluate(() => Boolean(window.__DINO__.save.run && window.__DINO__.save.run.active))));

    // —— 再转回横屏
    await rp.setViewportSize({ width: 844, height: 390 });
    await waitFn(rp, () => window.__DINO__.debug.viewport().orientation === 'landscape', null, 2500);
    await rp.waitForTimeout(600);
    check('从竖屏转回横屏：遮罩自动消失并停留在暂停面板', !(await hintShown()) && (await rp.evaluate(() => window.__DINO__.state === 'paused')) && (await visible(rp, '#overlay-pause')));
    const r4 = await stageRect();
    check('切回横屏后舞台尺寸恢复横屏适配', fits(r4) && r4.w > 600, `${r4.w.toFixed(0)}×${r4.h.toFixed(0)}`);
    await rp.tap('#btn-resume');
    await waitFn(rp, () => window.__DINO__.state === 'playing', null, 1500);
    await rp.waitForTimeout(200);
    check('切回横屏后点继续游戏恢复游玩并重新显示触控按钮', (await rp.evaluate(() => window.__DINO__.state === 'playing')) && (await visible(rp, '#touch-controls')));

    // —— 近正方形视口：方向不明确时不强制遮罩
    await rp.setViewportSize({ width: 500, height: 514 });
    await waitFn(rp, () => window.__DINO__.debug.viewport().width === 500 && window.__DINO__.debug.viewport().height === 514, null, 2500);
    await rp.waitForTimeout(350);
    const s7 = await vstate();
    check(
      '接近正方形的视口不强制显示遮罩（方向不明确时 fail-open）',
      s7.showHint === false && !(await hintShown()) && s7.orientation === 'portrait',
      JSON.stringify({ o: s7.orientation, gap: s7.height - s7.width })
    );
    await rp.setViewportSize({ width: 844, height: 390 });
    await waitFn(rp, () => window.__DINO__.debug.viewport().width === 844 && window.__DINO__.debug.viewport().height === 390, null, 2500);
    await rp.waitForTimeout(400);

    // —— 浏览器重新进入前台后重算
    await rp.evaluate(() => {
      const root = document.documentElement;
      root.style.setProperty('--app-w', '100px');
      root.style.setProperty('--stage-scale', '0.1');
      window.dispatchEvent(new Event('pageshow'));
    });
    await rp.waitForTimeout(300);
    const s5 = await vstate();
    const r5 = await stageRect();
    check('浏览器重新进入前台（pageshow）后自动重算视口与舞台尺寸', s5.width === 844 && s5.height === 390 && fits(r5) && r5.w > 600, `${r5.w.toFixed(0)}×${r5.h.toFixed(0)} src=${s5.source}`);

    // —— 地址栏 / 底部导航栏占用：可见视口小于窗口时按实际可见高度适配
    await rp.evaluate(() => {
      const chrome = { width: 844, height: 340, offsetLeft: 0, offsetTop: 24, scale: 1, pageLeft: 0, pageTop: 0 };
      Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => chrome });
      window.dispatchEvent(new Event('resize'));
    });
    await rp.waitForTimeout(300);
    const chromeState = await rp.evaluate(() => {
      const vp = document.getElementById('viewport').getBoundingClientRect();
      const r = document.getElementById('stage').getBoundingClientRect();
      const v = window.__DINO__.debug.viewport();
      return {
        vp: { x: vp.x, y: vp.y, w: vp.width, h: vp.height },
        stage: { x: r.x, y: r.y, w: r.width, h: r.height },
        v: { width: v.width, height: v.height, offsetY: v.offsetY, scale: v.scale },
      };
    });
    check(
      '地址栏/导航栏压缩可见视口时，容器与舞台按实际可见区域（340px 高、偏移 24px）适配',
      chromeState.v.height === 340 && chromeState.v.offsetY === 24 && chromeState.v.width === 844
        && Math.abs(chromeState.vp.y - 24) < 1 && Math.abs(chromeState.vp.h - 340) < 1
        && chromeState.stage.h <= 340 && chromeState.stage.y >= 24 - 1 && chromeState.stage.y + chromeState.stage.h <= 24 + 340 + 1
        && Math.abs(chromeState.stage.w / chromeState.stage.h - 16 / 9) < 0.02,
      JSON.stringify(chromeState)
    );
    await rp.evaluate(() => {
      delete window.visualViewport;
      window.dispatchEvent(new Event('resize'));
    });
    await rp.waitForTimeout(300);
    check('恢复完整可见视口后舞台立即回到横屏适配尺寸', (await stageRect()).w > 600 && (await vstate()).height === 390);

    // —— 多来源视口尺寸解析（过期 / 冲突 / 缺失 / 缩放）
    const metrics = await rp.evaluate(() => {
      const f = window.__DINO__.debug.measureViewport;
      return {
        staleVv: f({ winWidth: 844, winHeight: 390, docWidth: 844, docHeight: 390, visual: { width: 390, height: 844, offsetLeft: 0, offsetTop: 0, scale: 1 }, screenLandscape: true }),
        staleVvNoSignal: f({ winWidth: 844, winHeight: 390, docWidth: 844, docHeight: 390, visual: { width: 390, height: 844, offsetLeft: 0, offsetTop: 0, scale: 1 }, screenLandscape: null }),
        staleWindow: f({ winWidth: 390, winHeight: 844, docWidth: 390, docHeight: 844, visual: { width: 844, height: 390, offsetLeft: 0, offsetTop: 0, scale: 1 }, screenLandscape: true }),
        noVisual: f({ winWidth: 844, winHeight: 390, docWidth: 844, docHeight: 390, visual: null }),
        zoomed: f({ winWidth: 844, winHeight: 390, docWidth: 844, docHeight: 390, visual: { width: 422, height: 195, scale: 2 }, screenLandscape: true }),
        invalid: f({ winWidth: 0, winHeight: 0, docWidth: 0, docHeight: 0, visual: null }),
      };
    });
    check('visualViewport 过期且屏幕方向为横屏时采用横屏窗口尺寸', metrics.staleVv.width === 844 && metrics.staleVv.height === 390 && metrics.staleVv.source === 'window', JSON.stringify(metrics.staleVv));
    check('visualViewport 过期且无屏幕方向信号时仍回退到窗口尺寸', metrics.staleVvNoSignal.width === 844 && metrics.staleVvNoSignal.height === 390, JSON.stringify(metrics.staleVvNoSignal));
    check('窗口尺寸过期而 visualViewport 与屏幕方向一致时采用 visualViewport', metrics.staleWindow.width === 844 && metrics.staleWindow.height === 390 && metrics.staleWindow.source === 'visual', JSON.stringify(metrics.staleWindow));
    check('缺少 visualViewport 时回退到窗口尺寸', metrics.noVisual.width === 844 && metrics.noVisual.height === 390 && metrics.noVisual.source === 'window');
    check('双指缩放（scale>1）时按窗口尺寸布局不抖动', metrics.zoomed.width === 844 && metrics.zoomed.height === 390, JSON.stringify(metrics.zoomed));
    check('尺寸完全不可用时返回 0×0（不崩溃，交由上层隐藏遮罩）', metrics.invalid.width === 0 && metrics.invalid.height === 0 && metrics.invalid.source === 'none');

    // —— 运行时模拟：visualViewport 持续返回过期竖屏值，再旋转到横屏
    await rp.setViewportSize({ width: 390, height: 844 });
    await waitFn(rp, () => window.__DINO__.debug.viewport().orientation === 'portrait', null, 2500);
    await rp.waitForTimeout(300);
    await rp.evaluate(() => {
      const stale = { width: 390, height: 844, offsetLeft: 0, offsetTop: 0, scale: 1, pageLeft: 0, pageTop: 0 };
      Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => stale });
    });
    await rp.setViewportSize({ width: 844, height: 390 });
    await rp.waitForTimeout(700);
    const s6 = await vstate();
    const r6 = await stageRect();
    check(
      '运行中 visualViewport 持续返回过期竖屏值时，旋转后舞台仍按横屏适配',
      s6.orientation === 'landscape' && s6.width === 844 && s6.height === 390 && fits(r6) && r6.w > 600 && !(await hintShown()),
      JSON.stringify({ size: [s6.width, s6.height], src: s6.source, stage: [Math.round(r6.w), Math.round(r6.h)] })
    );
    await rctx.close();

    // —— 桌面端回归：竖长窗口不应被旋转遮罩干扰
    const dctx = await browser.newContext({ viewport: { width: 640, height: 960 } });
    const dp = await dctx.newPage();
    watch(dp);
    await gotoRetry(dp, BASE, { waitUntil: 'networkidle' });
    await waitFn(dp, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await dp.waitForTimeout(500);
    const dInfo = await dp.evaluate(() => {
      const hint = document.getElementById('rotate-hint');
      const r = document.getElementById('stage').getBoundingClientRect();
      return {
        touch: document.body.classList.contains('is-touch'),
        hint: getComputedStyle(hint).display !== 'none',
        orientation: window.__DINO__.debug.viewport().orientation,
        stage: { x: r.x, y: r.y, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight },
      };
    });
    check('桌面端竖长窗口不显示旋转遮罩、不进入触屏模式', dInfo.touch === false && dInfo.hint === false && dInfo.orientation === 'portrait', JSON.stringify({ touch: dInfo.touch, hint: dInfo.hint, o: dInfo.orientation }));
    check('桌面端竖长窗口舞台仍保持 16:9 并完整可见', fits(dInfo.stage) && dInfo.stage.x >= 0 && dInfo.stage.y >= 0, `${dInfo.stage.w.toFixed(0)}×${dInfo.stage.h.toFixed(0)} @ (${dInfo.stage.x.toFixed(0)},${dInfo.stage.y.toFixed(0)})`);
    await startFromHome(dp);
    await waitFn(dp, () => window.__DINO__.state === 'playing', null, 2000);
    check('桌面端竖长窗口仍可点击开始并正常游玩（无触控按钮）', (await dp.evaluate(() => window.__DINO__.state === 'playing')) && !(await visible(dp, '#touch-controls')));
    await dctx.close();
  });

  // ================================================================ 8c. 2.0 冰雪洞穴与手感反馈
  await step('8c. 2.0 冰雪洞穴关卡与手感反馈', async () => {
    const ictx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    // 2.1 起关卡按顺序解锁：先写入“已通关微光森林”的合法存档，再验证冰雪洞穴（保留 2.0 冰洞基线）
    await ictx.addInitScript(() => {
      try {
      if (!localStorage.getItem('dino-adventure-save-v1')) {
        localStorage.setItem('dino-adventure-save-v1', JSON.stringify({
          version: 1,
          settings: { sfx: 0.7, music: 0.35, muted: false },
          stats: { totalCoins: 30, wins: 1, runsStarted: 1 },
          completed: true,
          best: { score: 1234, time: 90, coins: 20, fruits: 3, fruitTotal: 8, completedAt: 1797989000000 },
          levels: { forest: { cleared: true, best: null, stars: 2 }, ice: { cleared: false, best: null, stars: 0 } },
          run: null,
        }));
      }
      } catch {}
    });
    const ip = await ictx.newPage();
    watch(ip);
    await gotoRetry(ip, BASE, { waitUntil: 'networkidle' });
    await waitFn(ip, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await ip.waitForTimeout(500);

    // —— 关卡入口
    const iceLabel = (await text(ip, '#btn-level-ice')).replace(/\s+/g, ' ').trim();
    const volLabel = (await text(ip, '#btn-level-volcano')).replace(/\s+/g, ' ').trim();
    check('菜单出现关卡选择（森林 / 冰雪洞穴 / 远古火山）', (await visible(ip, '#btn-level-forest')) && (await visible(ip, '#btn-level-ice')) && (await visible(ip, '#btn-level-volcano')));
    check('默认选中森林关卡', await ip.evaluate(() => document.getElementById('btn-level-forest').classList.contains('is-active')));
    check('2.2 冰雪洞穴入口已解锁（FROST），远古火山入口标注 NEW 与未解锁', iceLabel.includes('冰雪洞穴') && iceLabel.includes('FROST') && !iceLabel.includes('NEW') && volLabel.includes('远古火山') && volLabel.includes('NEW') && volLabel.includes('未解锁'), `${iceLabel} / ${volLabel}`);
    const levelFit = await ip.evaluate(() => {
      const s = document.getElementById('stage').getBoundingClientRect();
      return ['btn-level-forest', 'btn-level-ice', 'btn-level-volcano', 'btn-story', 'home-record'].map((id) => {
        const r = document.getElementById(id).getBoundingClientRect();
        return r.left >= s.left - 1 && r.right <= s.right + 1 && r.top >= s.top - 1 && r.bottom <= s.bottom + 1;
      });
    });
    check('关卡选择按钮与冒险日志完整落在舞台内', levelFit.every(Boolean), JSON.stringify(levelFit));
    await ip.click('#btn-level-ice');
    await waitFn(ip, () => window.__DINO__.state === 'playing', null, 3000);
    await ip.waitForTimeout(600);
    // 6.0：进入世界时的旁白 / 同行对话会让世界进入「对话阶段」（敌人与机关停手）；本段验证冰洞机关与 Boss，先走完对话再开始
    await ip.evaluate(() => window.__DINO__.debug.flushDialog());
    const st0 = await snap(ip);
    check(
      '点击冰雪洞穴进入冰洞关卡（主题/区域/宽度）',
      st0.levelId === 'ice' && st0.levelTheme === 'ice' && st0.zoneName === '霜语冰原' && st0.worldWidth === 5240,
      JSON.stringify({ id: st0.levelId, theme: st0.levelTheme, zone: st0.zoneName, w: st0.worldWidth })
    );
    check(
      '冰洞包含新敌人冰霜哨兵与 3 段区域所需机关',
      st0.enemiesAlive.filter((e) => e.type === 'frost').length === 2 && st0.iceBlocks.length === 3 && st0.icicles.length === 7 && st0.crystalsOnMap === 1,
      JSON.stringify({ frost: st0.enemiesAlive.filter((e) => e.type === 'frost').length, blocks: st0.iceBlocks.length, icicles: st0.icicles.length, crystals: st0.crystalsOnMap })
    );
    const hud0 = { level: await text(ip, '#hud-zone-level'), zone: await text(ip, '#hud-zone-name'), crystal: await text(ip, '#hud-crystal-count'), vis: await visible(ip, '#hud-crystal') };
    check('冰洞 HUD 显示关卡名、区域名与冰晶 0/1', hud0.level.includes('冰雪洞穴') && hud0.zone.includes('霜语冰原') && hud0.vis && hud0.crystal === '0/1', JSON.stringify(hud0));
    const hudFit = await ip.evaluate(() => {
      const a = document.querySelector('.hud-stats').getBoundingClientRect();
      const b = document.querySelector('.zone-chip').getBoundingClientRect();
      return { endOfStats: Math.round(a.right), startOfChip: Math.round(b.left), clear: b.left >= a.right - 1 };
    });
    check('桌面端 HUD 区域名牌不与统计栏重叠', hudFit.clear, JSON.stringify(hudFit));

    // —— 手感：起跳拉伸 → 落地挤压（页面内逐帧采样峰值，避免跨进程读取错过瞬时形变）
    await blur(ip);
    const stretchPromise = ip.evaluate(
      () =>
        new Promise((resolve) => {
          const t0 = performance.now();
          let max = 0;
          const tick = () => {
            const v = window.__DINO__?.debug.snapshot().player?.stretch || 0;
            if (v > max) max = v;
            if (performance.now() - t0 > 600) resolve(max);
            else requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        })
    );
    await ip.waitForTimeout(40);
    await ip.keyboard.press('Space');
    const stretchPeak = await stretchPromise;
    check('起跳瞬间角色有纵向拉伸反馈', stretchPeak > 0.1, `stretch=${Number(stretchPeak).toFixed(2)}`);
    // 落地挤压：同样在页面内逐帧采样峰值
    await ip.waitForTimeout(200);
    const squashPromise = ip.evaluate(
      () =>
        new Promise((resolve) => {
          const t0 = performance.now();
          let max = 0;
          const tick = () => {
            const v = window.__DINO__?.debug.snapshot().player?.squash || 0;
            if (v > max) max = v;
            if (performance.now() - t0 > 1500) resolve(max);
            else requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        })
    );
    await ip.waitForTimeout(40);
    await ip.keyboard.press('Space');
    const squashPeak = await squashPromise;
    check('落地瞬间角色有横向挤压反馈', squashPeak > 0.15, `squash=${Number(squashPeak).toFixed(2)}`);
    await ip.waitForTimeout(250);

    // —— 近战命中顿帧：靠近 slime_1 尾击
    const slimeX = (await snap(ip)).enemiesAlive.find((e) => e.id === 'slime_1')?.x ?? 660;
    await place(ip, slimeX - 32, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
    await ip.waitForTimeout(40);
    // 顿帧仅持续约 45ms：在页面内逐帧采样峰值，避免跨进程读快照时已经衰减为 0
    const hitPeakPromise = ip.evaluate(
      () =>
        new Promise((resolve) => {
          const t0 = performance.now();
          let max = 0;
          const tick = () => {
            const v = window.__DINO__?.hitStop || 0;
            if (v > max) max = v;
            if (performance.now() - t0 > 650) resolve(max);
            else requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        })
    );
    await ip.waitForTimeout(50);
    await ip.keyboard.press('KeyJ');
    const hitStopPeak = await hitPeakPromise;
    check('近战命中非 Boss 敌人触发短暂顿帧', hitStopPeak > 0, `hitStopPeak=${Number(hitStopPeak).toFixed(3)}`);
    await ip.waitForTimeout(250);

    // —— 冰面低摩擦滑行
    await tp(ip, 150);
    await ip.waitForTimeout(220);
    await ip.keyboard.down('ArrowRight');
    await ip.waitForTimeout(480);
    await ip.keyboard.up('ArrowRight');
    await ip.waitForTimeout(120);
    const sl1 = await snap(ip);
    await ip.waitForTimeout(380);
    const sl2 = await snap(ip);
    check(
      '冰面松开方向键后仍继续滑行（低摩擦）',
      sl1.icePhysics.onIce && Math.abs(sl1.player.vx) > 70 && sl2.player.x - sl1.player.x > 6,
      JSON.stringify({ onIce: sl1.icePhysics.onIce, vx: sl1.player.vx, glide: +(sl2.player.x - sl1.player.x).toFixed(1) })
    );

    // —— 冰柱：靠近触发 → 抖动预警 → 坠落 → 落地碎裂并伤害玩家
    await setHp(ip, 5);
    await tp(ip, 2240);
    let sawWarn = false;
    let sawFall = false;
    let sawGone = false;
    let hpAfterIcicle = 5;
    try {
      await waitFn(ip, () => window.__DINO__.debug.snapshot().icicles.some((i) => i.state === 'warn'), null, 2500);
      sawWarn = true;
      await waitFn(ip, () => window.__DINO__.debug.snapshot().icicles.some((i) => i.state === 'fall'), null, 2000);
      sawFall = true;
      await waitFn(ip, () => window.__DINO__.debug.snapshot().icicles.some((i) => i.state === 'gone'), null, 3000);
      sawGone = true;
      await ip.waitForTimeout(150);
      hpAfterIcicle = (await snap(ip)).hp;
    } catch {}
    check('冰柱经历预警→坠落→碎裂，并砸中玩家造成伤害', sawWarn && sawFall && sawGone && hpAfterIcicle < 5, JSON.stringify({ sawWarn, sawFall, sawGone, hp: hpAfterIcicle }));

    // 冰柱落在正下方平台上（玩家站在平台下方的地面，不应被穿透伤害）
    // 先清除附近驻守的冰霜哨兵，并先传送后锁血，避免上一环节冰晶弹在锁血与传送之间命中干扰断言
    await ip.evaluate(() => window.__DINO__.debug.hurtEnemy('frost_2', 99));
    await tp(ip, 3660);
    // 6.0：冰洞的途中相遇点（霜霜）就在检查点 3 旁，传送后先走完相遇对话；随后清掉同行伙伴，避免 2.0 冰洞基线的护盾 / 受伤断言被同行助力干扰
    await ip.evaluate(() => window.__DINO__.debug.flushDialog());
    await ip.evaluate(() => {
      const g = window.__DINO__;
      if (!g) return;
      g.guestCompanions = [];
      g.encounter = null;
      g.companionTimers = {};
      if (g.dino) g.dino.shieldTimer = 0;
    });
    await ip.waitForTimeout(80);
    await setHp(ip, 5);
    let platIcicleGone = false;
    try {
      await waitFn(ip, () => window.__DINO__.debug.snapshot().icicles.some((i) => i.id === 'icicle_5' && i.state === 'gone'), null, 3200);
      platIcicleGone = true;
    } catch {}
    await ip.waitForTimeout(200);
    const platHit = await snap(ip);
    check('冰柱被正下方平台挡住提前碎裂，不会穿透平台砸到地面玩家', platIcicleGone && platHit.hp === 5, JSON.stringify({ gone: platIcicleGone, hp: platHit.hp }));

    // —— 冰霜哨兵：蓄力 → 发射冰晶弹 → 命中击退
    await setHp(ip, 5);
    await tp(ip, 2100);
    let sawCharge = false;
    let sawShard = false;
    let hpAfterShard = 5;
    try {
      await waitFn(ip, () => window.__DINO__.debug.snapshot().enemiesAlive.some((e) => e.id === 'frost_1' && e.charge > 0), null, 4500);
      sawCharge = true;
      await waitFn(ip, () => window.__DINO__.debug.snapshot().enemyProjectiles > 0, null, 2500);
      sawShard = true;
      await waitFn(ip, () => window.__DINO__.debug.snapshot().hp < 5, null, 2500);
      hpAfterShard = (await snap(ip)).hp;
    } catch {}
    const afterShard = await snap(ip);
    check('冰霜哨兵蓄力后发射冰晶弹，命中扣血并击退玩家', sawCharge && sawShard && hpAfterShard < 5 && afterShard.player.x < 2096, JSON.stringify({ sawCharge, sawShard, hp: afterShard.hp, x: afterShard.player.x }));

    // —— 吐息融化冰块：两次吐息将挡路冰块移除
    await setHp(ip, 5);
    await place(ip, 2780, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
    // 刚被冰晶弹击退时角色处于受伤硬直（不能行动），等待硬直结束后再吐息
    try {
      await waitFn(ip, () => window.__DINO__.debug.snapshot().player.state !== 'hurt', null, 2500);
    } catch {}
    await ip.waitForTimeout(160);
    const b0 = await snap(ip);
    check('第二段冰柱回廊有可融化的挡路冰块', b0.iceBlocks.some((b) => b.id === 'ice_block_2' && b.hp === 2) && b0.iceBlocks.length === 3, JSON.stringify(b0.iceBlocks));
    await ip.keyboard.press('KeyK');
    let halfMelted = false;
    try {
      await waitFn(ip, () => { const b = window.__DINO__.debug.snapshot().iceBlocks.find((x) => x.id === 'ice_block_2'); return b && b.hp === 1; }, null, 2800);
      halfMelted = true;
    } catch {}
    // 吐息冷却 0.85 秒：原先固定等 750ms 后再按 K，命中检测较快时两次按键间隔不足 0.85 秒，第二次吐息会被冷却吞掉；
    // 改为等待 fireCooldown 归零（且脱离受伤硬直）后再按键
    try {
      await waitFn(ip, () => { const p = window.__DINO__.debug.snapshot().player; return Boolean(p) && p.fireCooldown <= 0.02 && p.state !== 'hurt'; }, null, 2500);
    } catch {}
    await ip.waitForTimeout(60);
    await ip.keyboard.press('KeyK');
    let fullyMelted = false;
    try {
      await waitFn(ip, () => !window.__DINO__.debug.snapshot().iceBlocks.some((x) => x.id === 'ice_block_2'), null, 2800);
      fullyMelted = true;
    } catch {}
    await ip.waitForTimeout(150);
    const b1 = await snap(ip);
    check(
      '吐息削减冰块耐久，耐久归零后冰块从碰撞体与存档记录中移除',
      halfMelted && fullyMelted && b1.iceBlocks.length === 2 && b1.collectedIds.includes('ice_block_2'),
      JSON.stringify({ halfMelted, fullyMelted, left: b1.iceBlocks.map((b) => b.id), collected: b1.collectedIds.includes('ice_block_2') })
    );

    // —— 晶柱结界：无冰晶钥匙时无法通过
    await setHp(ip, 5);
    await tp(ip, 4760);
    await ip.waitForTimeout(200);
    await ip.keyboard.down('ArrowRight');
    await ip.waitForTimeout(750);
    await ip.keyboard.up('ArrowRight');
    const blocked = await snap(ip);
    check('未取得冰晶钥匙时被晶柱结界挡住、霜之门关闭', blocked.player.x < 4820 && blocked.barrierOpen === false && blocked.gateOpen === false, JSON.stringify({ x: blocked.player.x, barrier: blocked.barrierOpen, gate: blocked.gateOpen }));

    // —— 取得冰晶钥匙 → 结界与门开启
    await tp(ip, 4065, 204);
    let tookCrystal = false;
    try {
      await waitFn(ip, () => window.__DINO__.debug.snapshot().crystalsOnMap === 0, null, 2500);
      tookCrystal = true;
    } catch {}
    await ip.waitForTimeout(250);
    const c1 = await snap(ip);
    const hudCrystal = { t: await text(ip, '#hud-crystal-count'), cls: await ip.evaluate(() => document.getElementById('hud-crystal').className) };
    check(
      '拾取冰晶钥匙后 HUD 冰晶变为 1/1，但冰霜巨兽未击败前结界与霜之门仍关闭',
      tookCrystal && c1.barrierOpen === false && c1.gateOpen === false && hudCrystal.t === '1/1' && hudCrystal.cls.includes('is-complete'),
      JSON.stringify({ tookCrystal, barrier: c1.barrierOpen, gate: c1.gateOpen, hud: hudCrystal })
    );

    // —— 踏入圣殿竞技场：唤醒冰霜巨兽（Boss 血条、名称、独立三阶段攻击循环）
    await setHp(ip, 5);
    await tp(ip, 4470);
    let bossAwake = false;
    let bossInfo = null;
    try {
      await waitFn(ip, () => { const s = window.__DINO__.debug.snapshot(); return s.bossAwake === true && s.bossVariant === 'frost'; }, null, 3000);
      bossAwake = true;
    } catch {}
    await ip.waitForTimeout(300);
    bossInfo = await ip.evaluate(() => ({
      barVisible: !document.getElementById('boss-bar').classList.contains('hidden'),
      name: document.getElementById('boss-name').textContent,
      hpText: document.getElementById('boss-hp-text').textContent,
    }));
    check(
      '取得钥匙后踏入圣殿唤醒冰霜巨兽，Boss 血条显示名称与 24 点生命',
      bossAwake && bossInfo.barVisible && bossInfo.name.includes('冰霜巨兽') && bossInfo.hpText.startsWith('24'),
      JSON.stringify({ bossAwake, ...bossInfo })
    );
    // 6.0：Boss 苏醒时先进入「对话阶段」（Boss 停手先说话），走完初醒对话后再观察招式循环
    await ip.evaluate(() => window.__DINO__.debug.flushDialog());
    // 2.6：招式观察改为页内 16ms 采样（冰晶弹飞行时间短，原先 100ms 一次的跨进程轮询会漏掉弹幕窗口），
    // 同时页内每 150ms 把生命补回 5，避免被 Boss 打倒导致观察中断
    await ip.evaluate(() => {
      window.__iceBossObs = { attacks: [], telegraph: false, shard: false, stun: false };
      window.__iceBossTimer = setInterval(() => {
        try {
          const s = window.__DINO__.debug.snapshot();
          const o = window.__iceBossObs;
          const b = s.enemiesAlive.find((e) => e.id === 'boss');
          if (b) {
            if (b.telegraph > 0) {
              o.telegraph = true;
              if (!o.attacks.includes(b.attack)) o.attacks.push(b.attack);
            }
            if ((b.attack === 'stun' || b.stunned) && !o.stun) o.stun = true;
          }
          if (s.enemyProjectiles > 0) o.shard = true;
        } catch {}
      }, 16);
      window.__iceBossHeal = setInterval(() => {
        try { window.__DINO__.debug.setHp(5); } catch {}
      }, 150);
    });
    try {
      await waitFn(
        ip,
        () => {
          const o = window.__iceBossObs;
          return o && ['slam', 'charge', 'volley'].every((k) => o.attacks.includes(k)) && o.shard && o.stun;
        },
        null,
        10000
      );
    } catch {}
    const iceBossObs = await ip.evaluate(() => {
      clearInterval(window.__iceBossTimer);
      clearInterval(window.__iceBossHeal);
      window.__iceBossTimer = null;
      window.__iceBossHeal = null;
      return window.__iceBossObs || { attacks: [], telegraph: false, shard: false, stun: false };
    });
    const seenAttacks = new Set(iceBossObs.attacks || []);
    const sawTelegraph = Boolean(iceBossObs.telegraph);
    const sawBossShard = Boolean(iceBossObs.shard);
    const sawBossStun = Boolean(iceBossObs.stun);
    check(
      '冰霜巨兽循环使用跳砸 / 冲锋 / 弹幕三种攻击，有清晰前摇、冰晶弹与硬直反击窗口',
      seenAttacks.has('slam') && seenAttacks.has('charge') && seenAttacks.has('volley') && sawTelegraph && sawBossShard && sawBossStun,
      JSON.stringify({ attacks: [...seenAttacks], sawTelegraph, sawBossShard, sawBossStun })
    );
    await shot(ip, '25-ice-boss.png');
    // 击败 Boss → 结界与霜之门解除
    await setHp(ip, 5);
    await ip.evaluate(() => window.__DINO__.debug.hurtBoss(999));
    let bossDown = false;
    try {
      await waitFn(ip, () => { const s = window.__DINO__.debug.snapshot(); return s.bossDefeated === true && s.barrierOpen === true && s.gateOpen === true; }, null, 2500);
      bossDown = true;
    } catch {}
    const afterBoss = await snap(ip);
    check(
      '击败冰霜巨兽后晶柱结界与霜之门开启，Boss 计入已击败',
      bossDown && afterBoss.bossDefeated && afterBoss.barrierOpen && afterBoss.gateOpen && afterBoss.defeatedIds.includes('boss') && !afterBoss.enemiesAlive.some((e) => e.id === 'boss'),
      JSON.stringify({ bossDown, barrier: afterBoss.barrierOpen, gate: afterBoss.gateOpen })
    );
    await ip.waitForTimeout(350);

    // —— 穿过霜之门通关
    await tp(ip, 5060);
    await waitFn(ip, () => window.__DINO__.state === 'victory', null, 3500);
    await ip.waitForTimeout(300);
    const v1 = await snap(ip);
    const r1 = v1.lastResult || {};
    check(
      '穿过霜之门通关并写入冰洞独立最佳纪录',
      v1.state === 'victory' && r1.won === true && r1.levelId === 'ice' && r1.score > 0 && v1.saveLevels?.ice?.cleared === true && v1.saveLevels?.ice?.best?.score === r1.score && v1.saveStats.wins === 2 && v1.saveCompleted === true && r1.stars >= 1 && r1.rewardTotal > 0,
      JSON.stringify({ state: v1.state, won: r1.won, levelId: r1.levelId, score: r1.score, levels: v1.saveLevels, wins: v1.saveStats.wins })
    );
    check('冰洞通关不覆盖森林最佳纪录', v1.saveBest && v1.saveBest.score === 1234, JSON.stringify(v1.saveBest));
    await waitFn(ip, () => document.getElementById('result-title').textContent.includes('洞穴通关'), null, 4000);
    const rui = {
      title: await text(ip, '#result-title'),
      kicker: await text(ip, '#result-kicker'),
      desc: await text(ip, '#result-desc'),
      retry: await text(ip, '#btn-result-retry'),
      home: await text(ip, '#btn-result-home'),
      scorePrefix: await ip.evaluate(() => document.getElementById('overlay-result').innerText),
    };
    check(
      '冰洞结算界面文案为洞穴专属（标题/说明/按钮）',
      rui.title.includes('洞穴通关') && rui.kicker.includes('STAGE CLEAR') && rui.desc.includes('冰晶钥匙') && rui.desc.includes('冰霜巨兽') && rui.retry.trim() === '重新挑战' && rui.home.trim() === '返回首页' && rui.scorePrefix.includes('本关得分'),
      JSON.stringify({ title: rui.title, kicker: rui.kicker, desc: rui.desc, retry: rui.retry, home: rui.home })
    );
    await shot(ip, '22-ice-result.png');

    // —— 返回首页：冰洞入口显示已通关与最佳成绩
    await ip.click('#btn-result-home');
    await waitFn(ip, () => window.__DINO__.state === 'menu', null, 3000);
    await ip.waitForTimeout(400);
    const homeIceLabel = (await ip.evaluate(() => document.getElementById('btn-level-ice').innerText)).replace(/\s+/g, ' ').trim();
    const homeInfo = {
      rec: (await text(ip, '#home-record')).replace(/\s+/g, ' '),
      sub: await text(ip, '#ice-level-sub'),
      label: homeIceLabel,
      iceCls: await ip.evaluate(() => document.getElementById('btn-level-ice').className),
      contDisabled: await ip.locator('#btn-continue').isDisabled(),
    };
    check(
      '返回首页后冰洞入口显示已通关（隐藏 NEW 徽标）并在冒险日志记录最佳成绩',
      homeInfo.sub.includes('已通关') && !homeInfo.label.includes('NEW') && homeInfo.label.includes('已通关') && homeInfo.iceCls.includes('is-cleared') && homeInfo.rec.includes('冒险日志') && homeInfo.rec.includes('冰雪洞穴') && homeInfo.rec.includes('最佳') && homeInfo.contDisabled,
      JSON.stringify(homeInfo)
    );
    await shot(ip, '23-ice-menu-cleared.png');

    // —— 首页同时存在森林最佳与冰洞最佳时，面板仍完整落在舞台内
    await ip.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('dino-adventure-save-v1'));
      s.best = { score: 2500, time: 95, coins: 30, fruits: 8, fruitTotal: 8, completedAt: 1797989000000 };
      s.completed = true;
      localStorage.setItem('dino-adventure-save-v1', JSON.stringify(s));
    });
    await reloadRetry(ip, { waitUntil: 'networkidle' });
    await waitFn(ip, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await ip.waitForTimeout(500);
    const bothFit = await ip.evaluate(() => {
      const s = document.getElementById('stage').getBoundingClientRect();
      const p = document.querySelector('.menu-panel').getBoundingClientRect();
      const r = document.getElementById('home-record').getBoundingClientRect();
      return { panelBottom: Math.round(p.bottom), recordBottom: Math.round(r.bottom), stageBottom: Math.round(s.bottom), panelIn: p.bottom <= s.bottom + 1 && p.top >= s.top - 1, recordIn: r.bottom <= s.bottom + 1, rec: document.getElementById('home-record').innerText.replace(/\s+/g, ' ') };
    });
    check(
      '森林与冰洞双最佳纪录同时显示时首页面板不溢出舞台',
      bothFit.panelIn && bothFit.recordIn && bothFit.rec.includes('最佳纪录') && bothFit.rec.includes('冰雪洞穴') && bothFit.rec.includes('最佳'),
      JSON.stringify({ panelBottom: bothFit.panelBottom, recordBottom: bothFit.recordBottom, stageBottom: bothFit.stageBottom })
    );
    await shot(ip, '23b-menu-both-records.png');

    // —— 森林关卡仍可从菜单独立进入（已通关关卡可重玩）
    await ip.click('#btn-level-forest');
    await waitFn(ip, () => window.__DINO__.state === 'playing', null, 3000);
    await ip.waitForTimeout(350);
    const f0 = await snap(ip);
    check('森林关卡仍可独立进入且保持原有主题与区域', f0.levelId === 'forest' && f0.levelTheme === 'forest' && f0.zoneName === '阳光森林' && !(await visible(ip, '#hud-crystal')), JSON.stringify({ id: f0.levelId, theme: f0.levelTheme, zone: f0.zoneName }));
    await ictx.close();

    // —— 手机横屏：冰洞入口与触控按钮布局
    const mctx2 = await browser.newContext({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 1,
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36',
    });
    await mctx2.addInitScript(() => {
      try {
      if (!localStorage.getItem('dino-adventure-save-v1')) {
        localStorage.setItem('dino-adventure-save-v1', JSON.stringify({
          version: 1,
          settings: { sfx: 0.7, music: 0.35, muted: false },
          stats: { totalCoins: 30, wins: 1, runsStarted: 1 },
          completed: true,
          best: { score: 1234, time: 90, coins: 20, fruits: 3, fruitTotal: 8, completedAt: 1797989000000 },
          levels: { forest: { cleared: true, best: null, stars: 2 }, ice: { cleared: false, best: null, stars: 0 } },
          run: null,
        }));
      }
      } catch {}
    });
    const mp2 = await mctx2.newPage();
    watch(mp2);
    await gotoRetry(mp2, BASE, { waitUntil: 'networkidle' });
    await waitFn(mp2, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await mp2.waitForTimeout(500);
    await mp2.tap('#btn-level-ice');
    await waitFn(mp2, () => window.__DINO__.state === 'playing', null, 3000);
    await mp2.waitForTimeout(400);
    // 6.0：首次踏入冰洞的旁白对话会进入「对话阶段」（触屏下 HUD 会临时让位）；先走完对话再测量常规 HUD 布局
    await mp2.evaluate(() => window.__DINO__.debug.flushDialog());
    await mp2.waitForTimeout(120);
    const mIce = await snap(mp2);
    const touchLayout = await mp2.evaluate(() => {
      const vw = innerWidth, vh = innerHeight;
      const btns = Array.from(document.querySelectorAll('#touch-controls [data-action]'));
      const rects = btns.map((b) => { const r = b.getBoundingClientRect(); return { a: b.dataset.action, x: r.x, y: r.y, w: r.width, h: r.height, inView: r.left >= -1 && r.top >= -1 && r.right <= vw + 1 && r.bottom <= vh + 1 }; });
      return { visible: getComputedStyle(document.getElementById('touch-controls')).display !== 'none', rects };
    });
    check('手机横屏可点按进入冰雪洞穴并显示触控按钮', mIce.levelId === 'ice' && mIce.state === 'playing' && touchLayout.visible && touchLayout.rects.length === 6, JSON.stringify({ id: mIce.levelId, n: touchLayout.rects.length }));
    check('手机横屏全部触控按钮落在视口内且触控区不小于 48px', touchLayout.rects.every((r) => r.inView && r.w >= 48 && r.h >= 48), JSON.stringify(touchLayout.rects.map((r) => `${r.a}:${Math.round(r.w)}x${Math.round(r.h)}`)));
    const mHud = await mp2.evaluate(() => {
      const st = document.querySelector('.hud-stats').getBoundingClientRect();
      const z = document.querySelector('.zone-chip').getBoundingClientRect();
      const m = document.getElementById('btn-mute').getBoundingClientRect();
      const lvl = document.getElementById('hud-zone-level');
      return { statsEnd: Math.round(st.right), chipL: Math.round(z.left), chipR: Math.round(z.right), muteL: Math.round(m.left), prefix: getComputedStyle(lvl).display, zone: document.getElementById('hud-zone-name').textContent };
    });
    check(
      '手机横屏 HUD 区域名牌缩短为区域名且不遮挡统计栏与音效按钮',
      mHud.statsEnd <= mHud.chipL + 1 && mHud.chipR <= mHud.muteL - 1 && mHud.prefix === 'none' && mHud.zone === '霜语冰原',
      JSON.stringify(mHud)
    );
    await shot(mp2, '24-ice-mobile.png');
    await mctx2.close();
  });

  // ================================================================ 8d. 2.1 连续冒险与成长
  await step('8d. 2.1 连续冒险、成长系统与恐龙进化', async () => {
    // ---------- 全新存档：首页成长信息、锁定关卡、世界地图、关卡选择、进化、收藏
    const actx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const ap = await actx.newPage();
    watch(ap);
    await gotoRetry(ap, BASE, { waitUntil: 'networkidle' });
    await waitFn(ap, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await ap.waitForTimeout(500);

    const homeGrow = await ap.evaluate(() => ({
      wallet: document.getElementById('menu-wallet').textContent.trim(),
      evoName: document.getElementById('menu-evo-name').textContent.trim(),
      evoLv: document.getElementById('menu-evo-lv').textContent.trim(),
      iceLocked: document.getElementById('btn-level-ice').classList.contains('is-locked'),
      lockTagHidden: document.getElementById('ice-lock-tag').hidden,
      iceSub: document.getElementById('ice-level-sub').textContent.trim(),
    }));
    check('2.1 首页显示成长信息（钱包 0 / Lv.1 幼龙豆豆）', homeGrow.wallet === '0' && homeGrow.evoName.includes('幼龙豆豆') && homeGrow.evoLv === 'Lv.1', JSON.stringify(homeGrow));
    check('2.1 未通关森林时冰雪洞穴显示未解锁标记', homeGrow.iceLocked && !homeGrow.lockTagHidden && homeGrow.iceSub === 'LOCKED', JSON.stringify(homeGrow));

    // 点击未解锁的冰洞 → 提示 + 打开世界地图
    await ap.click('#btn-level-ice');
    await ap.waitForTimeout(250);
    const lockClick = await ap.evaluate(() => ({
      state: window.__DINO__.state,
      toast: document.getElementById('toast').textContent,
      advOpen: !document.getElementById('overlay-adventure').classList.contains('hidden'),
      title: document.getElementById('adv-title').textContent.trim(),
    }));
    check('2.1 点击未解锁的冰雪洞穴不会进入，提示条件并打开世界地图', lockClick.state === 'menu' && lockClick.toast.includes('尚未解锁') && lockClick.advOpen && lockClick.title === '世界地图', JSON.stringify(lockClick));

    const mapInfo = await ap.evaluate(() => {
      const s = document.getElementById('stage').getBoundingClientRect();
      const p = document.querySelector('.panel-adv').getBoundingClientRect();
      const nodes = Array.from(document.querySelectorAll('.world-node')).map((n) => {
        const r = n.getBoundingClientRect();
        return {
          world: n.dataset.world,
          cls: n.className,
          text: n.innerText.replace(/\s+/g, ' ').trim(),
          inPanel: r.left >= s.left - 1 && r.right <= s.right + 1 && r.top >= s.top - 1 && r.bottom <= s.bottom + 1,
        };
      });
      return { panelIn: p.left >= s.left - 1 && p.right <= s.right + 1 && p.top >= s.top - 1 && p.bottom <= s.bottom + 1, nodes };
    });
    const mn = Object.fromEntries(mapInfo.nodes.map((n) => [n.world, n]));
    check('4.0 世界地图展示五个世界节点（四大世界 + 终章「生命源境」）且面板落在舞台内', mapInfo.panelIn && mapInfo.nodes.length === 5 && mapInfo.nodes.every((n) => n.inPanel), JSON.stringify({ panelIn: mapInfo.panelIn, n: mapInfo.nodes.length }));
    check(
      '4.0 世界地图状态正确：森林当前目标、冰洞/火山/天空/终章依次未解锁（各带解锁条件）',
      mn.forest?.cls.includes('is-open') && mn.forest?.text.includes('当前目标') && mn.forest?.text.includes('VERDANTIA') &&
      mn.ice?.cls.includes('is-locked') && mn.ice?.text.includes('未解锁') && mn.ice?.text.includes('通关微光森林后解锁') && mn.ice?.text.includes('GLACIERA') &&
      mn.volcano?.cls.includes('is-locked') && mn.volcano?.text.includes('未解锁') && mn.volcano?.text.includes('通关冰雪洞穴后解锁') && mn.volcano?.text.includes('IGNISIA') &&
      mn.sky?.cls.includes('is-locked') && mn.sky?.text.includes('未解锁') && mn.sky?.text.includes('通关远古火山后解锁') && mn.sky?.text.includes('AETHERIA') &&
      mn.genesis?.cls.includes('is-locked') && mn.genesis?.text.includes('未解锁') && mn.genesis?.text.includes('生命源境') && mn.genesis?.text.includes('GENESIS SANCTUARY') && mn.genesis?.text.includes('通关苍穹之境后解锁'),
      JSON.stringify({ forest: mn.forest?.cls, ice: mn.ice?.cls, volcano: mn.volcano?.cls, sky: mn.sky?.cls, genesis: mn.genesis?.cls })
    );
    await shot(ap, '26-adv-map-fresh.png');

    // 未解锁节点（含终章）点击只给提示，不进入游戏
    await ap.click('.world-node[data-world="volcano"]');
    await ap.waitForTimeout(150);
    const wipToast = await text(ap, '#toast');
    await ap.click('.world-node[data-world="ice"]');
    await ap.waitForTimeout(150);
    const iceNodeToast = await text(ap, '#toast');
    await ap.click('.world-node[data-world="sky"]');
    await ap.waitForTimeout(150);
    const skyNodeToast = await text(ap, '#toast');
    await ap.click('.world-node[data-world="genesis"]');
    await ap.waitForTimeout(150);
    const genesisNodeToast = await text(ap, '#toast');
    const stillMenu = await ap.evaluate(() => window.__DINO__.state === 'menu' && !document.getElementById('overlay-adventure').classList.contains('hidden'));
    check('4.0 点击未解锁世界节点提示解锁条件，点击终章「生命源境」提示需通关苍穹之境，均不离开世界地图', stillMenu && wipToast.includes('尚未解锁') && wipToast.includes('通关冰雪洞穴后解锁') && iceNodeToast.includes('尚未解锁') && iceNodeToast.includes('通关微光森林后解锁') && skyNodeToast.includes('尚未解锁') && skyNodeToast.includes('通关远古火山后解锁') && genesisNodeToast.includes('尚未解锁') && genesisNodeToast.includes('通关苍穹之境后解锁'), `${wipToast} / ${iceNodeToast} / ${skyNodeToast} / ${genesisNodeToast}`);

    // 关卡选择
    await ap.click('.adv-tab[data-tab="levels"]');
    await ap.waitForTimeout(220);
    const lvSel = await ap.evaluate(() => ({
      title: document.getElementById('adv-title').textContent.trim(),
      cards: Array.from(document.querySelectorAll('.level-card')).map((c) => ({ level: c.dataset.level || c.dataset.world, cls: c.className, text: c.innerText.replace(/\s+/g, ' ').trim(), btn: c.querySelector('.btn-level-enter')?.textContent.trim() })),
    }));
    const lc = Object.fromEntries(lvSel.cards.map((c) => [c.level, c]));
    check('4.0 关卡选择列出五个世界关卡（含终章「生命源境」，含编号与章节）', lvSel.title === '关卡选择' && lvSel.cards.length === 5 && lc.forest?.text.includes('微光森林') && lc.forest?.text.includes('1-1') && lc.forest?.text.includes('FOREST EDITION') && lc.ice?.text.includes('2-1') && lc.ice?.text.includes('FROST CAVERN') && lc.volcano?.text.includes('远古火山') && lc.volcano?.text.includes('3-1') && lc.volcano?.text.includes('EMBER VOLCANO') && lc.volcano?.text.includes('熔岩巨龙') && lc.sky?.text.includes('苍穹之境') && lc.sky?.text.includes('4-1') && lc.sky?.text.includes('AETHERIA') && lc.sky?.text.includes('苍穹巨鹏') && lc.genesis?.text.includes('生命源境') && lc.genesis?.text.includes('5-1') && lc.genesis?.text.includes('GENESIS SANCTUARY'), JSON.stringify(lvSel.cards.map((c) => c.level)));
    check('2.1 关卡卡片展示名称、最高成绩、星级占位与特殊挑战', lc.forest?.text.includes('可挑战') && lc.forest?.text.includes('特殊挑战') && lc.forest?.text.includes('02:00') && lc.forest?.text.includes('最高成绩 ——'), lc.forest?.text || '');
    check(
      '4.0 未解锁关卡（冰洞/火山/天空/终章）显示锁定状态与解锁条件',
      lc.ice?.cls.includes('is-locked') && lc.ice?.text.includes('未解锁') && lc.ice?.text.includes('通关微光森林后解锁') &&
      lc.volcano?.cls.includes('is-locked') && lc.volcano?.text.includes('未解锁') && lc.volcano?.text.includes('通关冰雪洞穴后解锁') && lc.volcano?.text.includes('04:00') && lc.volcano?.btn === '未解锁' &&
      lc.sky?.cls.includes('is-locked') && lc.sky?.text.includes('未解锁') && lc.sky?.text.includes('通关远古火山后解锁') && lc.sky?.text.includes('05:00') && lc.sky?.btn === '未解锁' &&
      lc.genesis?.cls.includes('is-locked') && lc.genesis?.text.includes('通关苍穹之境后解锁') && lc.genesis?.text.includes('06:00') && lc.genesis?.text.includes('枯寂') && lc.genesis?.btn === '未解锁',
      JSON.stringify({ ice: lc.ice?.cls, volcano: lc.volcano?.cls, sky: lc.sky?.cls, genesis: lc.genesis?.cls, volcanoText: lc.volcano?.text })
    );
    await shot(ap, '27-adv-levels-fresh.png');
    // 未解锁的终章卡与天空卡点击只给提示
    await ap.click('.level-card[data-level="genesis"] .btn-level-enter');
    await ap.waitForTimeout(150);
    const genesisCardToast = await text(ap, '#toast');
    await ap.click('.level-card[data-level="sky"] .btn-level-enter');
    await ap.waitForTimeout(150);
    const skyCardToast = await text(ap, '#toast');
    const stayOnLevels = await ap.evaluate(() => window.__DINO__.state === 'menu' && !document.getElementById('overlay-adventure').classList.contains('hidden'));
    check('4.0 关卡选择中点击未解锁的苍穹之境 / 生命源境只给提示', stayOnLevels && genesisCardToast.includes('尚未解锁') && genesisCardToast.includes('通关苍穹之境后解锁') && skyCardToast.includes('尚未解锁') && skyCardToast.includes('通关远古火山后解锁'), `${genesisCardToast} / ${skyCardToast}`);

    // 进化页（Lv.1 初始状态）
    await ap.click('.adv-tab[data-tab="evo"]');
    await ap.waitForTimeout(350);
    const evo0 = await ap.evaluate(() => {
      const c = document.getElementById('evo-preview');
      let painted = 0;
      if (c) {
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        for (let i = 3; i < d.length; i += 4 * 13) if (d[i] > 0) painted += 1;
      }
      return {
        title: document.getElementById('adv-title').textContent.trim(),
        painted,
        data: c ? c.toDataURL() : '',
        evoName: document.querySelector('.evo-name')?.innerText.replace(/\s+/g, ' ').trim() || '',
        evolveDisabled: document.querySelector('.btn-evolve')?.disabled ?? null,
        evolveText: document.querySelector('.btn-evolve')?.textContent.trim() || '',
        req: document.querySelector('.evo-req')?.textContent.trim() || '',
        skillsOn: document.querySelectorAll('.skill-card.is-on').length,
        skillsOff: document.querySelectorAll('.skill-card.is-off').length,
        skillText: Array.from(document.querySelectorAll('.skill-card')).map((el) => el.innerText.replace(/\s+/g, ' ').trim()),
        upgrades: Array.from(document.querySelectorAll('.upgrade-row')).map((el) => ({ text: el.innerText.replace(/\s+/g, ' ').trim(), disabled: el.querySelector('.btn-upgrade')?.disabled })),
        stats: document.querySelector('.evo-stats')?.innerText.replace(/\s+/g, ' ').trim() || '',
        resonance: Array.from(document.querySelectorAll('.resonance-chip')).map((el) => ({ id: el.dataset.resonance, lit: el.classList.contains('is-lit'), text: el.innerText.replace(/\s+/g, ' ').trim() })),
        lineage: Array.from(document.querySelectorAll('.lineage-stage')).map((el) => ({ stage: el.dataset.stage, cls: el.className, text: el.innerText.replace(/\s+/g, ' ').trim() })),
      };
    });
    await ap.waitForTimeout(260);
    const evo0b = await ap.evaluate(() => document.getElementById('evo-preview')?.toDataURL() || '');
    check('2.1 进化页展示实时恐龙预览、Lv.1 信息与能力统计', evo0.title === '进化' && evo0.painted > 30 && evo0.data !== evo0b && evo0.evoName.includes('幼龙豆豆') && evo0.stats.includes('生命 5') && evo0.stats.includes('护盾 未解锁'), JSON.stringify({ painted: evo0.painted, stats: evo0.stats }));
    check(
      '3.0 进化页展示四力共鸣（初始 4 项均未点亮）与五阶进化谱系（Stage 01 为当前，04/05 预留给后续版本）',
      evo0.resonance.length === 4 && evo0.resonance.every((r) => !r.lit) && ['verdant', 'glacia', 'ignis', 'aether'].every((id) => evo0.resonance.some((r) => r.id === id)) && evo0.resonance.some((r) => r.text.includes('翠绿共鸣')) && evo0.resonance.some((r) => r.text.includes('天风共鸣')) && evo0.resonance.every((r) => r.text.includes('未点亮') || r.text.includes('点亮')) &&
      evo0.lineage.length === 5 && ['HATCHLING', 'JUVENILE', 'ADOLESCENT', 'ADULT', 'LEGENDARY'].every((id) => evo0.lineage.some((s) => s.stage === id)) && evo0.lineage.filter((s) => s.cls.includes('is-planned')).length === 2 && evo0.lineage.filter((s) => s.cls.includes('is-current')).length === 1 && evo0.lineage.find((s) => s.cls.includes('is-current'))?.stage === 'HATCHLING' && evo0.lineage.filter((s) => s.cls.includes('is-planned')).every((s) => s.text.includes('后续版本')),
      JSON.stringify({ resonance: evo0.resonance, lineage: evo0.lineage.map((s) => `${s.stage}:${s.cls}`) })
    );
    check(
      '2.1 进化条件未满足时按钮禁用并列出条件，技能区分已解锁/待解锁',
      evo0.evolveDisabled === true && evo0.evolveText.includes('翼影龙') && evo0.evolveText.includes('120') && evo0.req.includes('通关第一章') && evo0.skillsOn === 3 && evo0.skillsOff === 2 && evo0.skillText.some((t) => t.includes('滑翔')) && evo0.skillText.some((t) => t.includes('能量护盾')),
      JSON.stringify({ disabled: evo0.evolveDisabled, req: evo0.req, on: evo0.skillsOn, off: evo0.skillsOff })
    );
    check('2.1 金币不足时三项升级均不可购买', evo0.upgrades.length === 3 && evo0.upgrades.every((u) => u.disabled === true), JSON.stringify(evo0.upgrades.map((u) => u.disabled)));
    await shot(ap, '28-adv-evo-lv1.png');

    // 收藏页（初始）
    await ap.click('.adv-tab[data-tab="codex"]');
    await ap.waitForTimeout(250);
    const codex0 = await ap.evaluate(() => ({
      badges: document.querySelectorAll('.badge-card').length,
      badgesOn: document.querySelectorAll('.badge-card.is-on').length,
      enemies: document.querySelectorAll('.codex-card').length,
      enemiesOn: document.querySelectorAll('.codex-card.is-on').length,
      stats: document.querySelector('.codex-stats')?.innerText.replace(/\s+/g, ' ').trim() || '',
      txt: document.getElementById('adv-body')?.innerText.replace(/\s+/g, ' ') || '',
    }));
    check('4.0 收藏页展示 11 枚徽章（含伙伴同行、归寂回响）与 13 条敌人图鉴（新增残响之灵、枯寂 · THE WITHERING，未遭遇时显示 ？？？），初始均未解锁', codex0.badges === 11 && codex0.badgesOn === 0 && codex0.enemies === 13 && codex0.enemiesOn === 0 && codex0.stats.includes('0/11') && codex0.stats.includes('0/13') && codex0.stats.includes('四力共鸣') && codex0.stats.includes('0/4') && codex0.txt.includes('熔心征服者') && codex0.txt.includes('苍穹征服者') && codex0.txt.includes('四力共鸣') && codex0.txt.includes('伙伴同行') && codex0.txt.includes('归寂回响') && (codex0.txt.match(/？？？/g) || []).length === 13, JSON.stringify({ badges: codex0.badges, enemies: codex0.enemies, stats: codex0.stats }));
    await shot(ap, '29-adv-codex-fresh.png');

    // Esc 关闭手册
    await ap.keyboard.press('Escape');
    await ap.waitForSelector('#overlay-adventure', { state: 'hidden' });
    check('2.1 Esc 可关闭冒险手册', true);

    // 操作说明包含 2.1 新技能
    await ap.click('#btn-help');
    await ap.waitForSelector('#overlay-help', { state: 'visible' });
    await ap.waitForTimeout(250);
    const help21 = await ap.evaluate(() => {
      const s = document.getElementById('stage').getBoundingClientRect();
      const p = document.querySelector('.panel-help').getBoundingClientRect();
      return {
        items: document.querySelectorAll('#overlay-help .help-item').length,
        txt: document.getElementById('overlay-help').innerText.replace(/\s+/g, ' '),
        panel: p.top >= s.top - 1 && p.bottom <= s.bottom + 1 && p.left >= s.left - 1 && p.right <= s.right + 1,
      };
    });
    check('2.1 / 5.0 操作说明包含滑翔、能量护盾（L 键）与对话推进（E 键）且面板不溢出舞台', help21.items === 9 && help21.txt.includes('滑翔') && help21.txt.includes('能量护盾') && /(^|\s)L(\s|$)/.test(help21.txt) && /(^|\s)E(\s|$)/.test(help21.txt) && help21.txt.includes('对话框') && help21.panel, JSON.stringify({ items: help21.items, panel: help21.panel }));
    await shot(ap, '30-help-2.1.png');
    await ap.keyboard.press('Escape');
    await ap.waitForSelector('#overlay-help', { state: 'hidden' });

    // ---------- 连续冒险：开始冒险 → 首通森林 → 星级/金币奖励/徽章 → 继续冒险进入冰雪洞穴
    // ---------- 2.2 故事简介：首次开始冒险先弹出世界观故事，可跳过/重看，仅首次自动弹出
    await ap.click('#btn-start');
    await ap.waitForSelector('#overlay-story', { state: 'visible' });
    await ap.waitForTimeout(220);
    const storyUi = await ap.evaluate(() => {
      const s = document.getElementById('stage').getBoundingClientRect();
      const p = document.querySelector('.panel-story').getBoundingClientRect();
      return {
        state: window.__DINO__.state,
        title: document.getElementById('story-title')?.textContent.trim() || '',
        txt: document.getElementById('overlay-story').innerText.replace(/\s+/g, ' '),
        panelIn: p.left >= s.left - 1 && p.right <= s.right + 1 && p.top >= s.top - 1 && p.bottom <= s.bottom + 1,
        startBtn: document.getElementById('btn-story-start')?.textContent.trim() || '',
        skipBtn: document.getElementById('btn-story-skip')?.textContent.trim() || '',
        chapters: document.querySelectorAll('.story-chapters span').length,
        finale: document.querySelector('.story-chapters span:last-child')?.innerText.replace(/\s+/g, ' ').trim() || '',
        scrollable: (() => { const el = document.querySelector('#overlay-story .story-scroll'); return el ? el.scrollHeight > el.clientHeight : false; })(),
      };
    });
    check(
      '4.0 首次点击「开始冒险」先弹出世界观故事简介（创世源核 / 四力 / 枯寂 / 豆豆 / 归寂 EON / 四位伙伴 / 终章生命源境），不直接进入游戏',
      storyUi.state === 'menu' && storyUi.title.includes('创世源核') && ['创世源核', 'VERDANT', 'GLACIA', 'IGNIS', 'AETHER', 'THE WITHERING', '枯寂', 'T豆豆'.slice(1), 'THE LITTLE ONE', 'VERDANTIA', 'GLACIERA', 'IGNISIA', 'AETHERIA', '生命源境', '共鸣', 'EON', '归寂', '苔苔', '霜霜', '焰焰', '云云'].every((k) => storyUi.txt.includes(k)) && storyUi.startBtn.includes('开始冒险') && storyUi.skipBtn.includes('跳过') && storyUi.panelIn && storyUi.chapters === 5 && storyUi.finale.includes('终章') && storyUi.finale.includes('生命源境') && !storyUi.txt.includes('后续更新'),
      JSON.stringify({ state: storyUi.state, title: storyUi.title, panelIn: storyUi.panelIn, start: storyUi.startBtn, skip: storyUi.skipBtn, chapters: storyUi.chapters, finale: storyUi.finale })
    );
    await shot(ap, '30b-story-intro.png');
    await ap.click('#btn-story-skip');
    await ap.waitForSelector('#overlay-story', { state: 'hidden' });
    await ap.waitForTimeout(200);
    const afterStorySkip = await ap.evaluate(() => ({ state: window.__DINO__.state, saved: JSON.parse(localStorage.getItem('dino-adventure-save-v1') || 'null') }));
    check('2.2 点击「跳过」关闭故事简介并记录 storySeen，停留在首页', afterStorySkip.state === 'menu' && afterStorySkip.saved?.storySeen === true, JSON.stringify({ state: afterStorySkip.state, seen: afterStorySkip.saved?.storySeen }));

    // 首页「故事」入口可重播，Esc 关闭
    await ap.click('#btn-story');
    await ap.waitForSelector('#overlay-story', { state: 'visible' });
    const storyReplay = await ap.evaluate(() => ({ state: window.__DINO__.state, title: document.getElementById('story-title')?.textContent.trim() || '', nav: document.getElementById('btn-story')?.textContent.trim() || '' }));
    check('3.0 首页「故事」导航可重新查看世界观简介', storyReplay.state === 'menu' && storyReplay.title.includes('创世源核') && storyReplay.nav === '故事', JSON.stringify(storyReplay));
    await ap.keyboard.press('Escape');
    await ap.waitForSelector('#overlay-story', { state: 'hidden' });

    // 已看过故事后再次点击「开始冒险」直接进入当前目标关卡（微光森林），不再弹窗
    await ap.click('#btn-start');
    await waitFn(ap, () => window.__DINO__.state === 'playing' && window.__DINO__.debug.snapshot().levelId === 'forest', null, 3000);
    const storyNoRepeat = await ap.evaluate(() => ({ storyHidden: document.getElementById('overlay-story').classList.contains('hidden'), level: window.__DINO__.debug.snapshot().levelId }));
    check('2.2 已阅读故事后点击「开始冒险」不再重复弹出，直接进入当前目标关卡', storyNoRepeat.storyHidden && storyNoRepeat.level === 'forest', JSON.stringify(storyNoRepeat));
    await ap.waitForTimeout(250);
    // 6.0：首次踏入微光森林的旁白对话会进入「对话阶段」（Boss 唤醒与战斗停手）；先走完对话再传送到 Boss 区
    await ap.evaluate(() => window.__DINO__.debug.flushDialog());
    await ap.waitForTimeout(80);
    await tp(ap, 6100);
    try {
      await waitFn(ap, () => window.__DINO__.debug.snapshot().bossAwake === true, null, 1500);
    } catch {}
    await ap.evaluate(() => window.__DINO__.debug.hurtBoss(999));
    await waitFn(ap, () => {
      const s = window.__DINO__.debug.snapshot();
      return s.bossDefeated === true && s.barrierOpen === true;
    }, null, 2500);
    await tp(ap, 6950);
    await blur(ap);
    await ap.keyboard.down('ArrowRight');
    await waitFn(ap, () => ['victory', 'result'].includes(window.__DINO__.state), null, 2500);
    await ap.keyboard.up('ArrowRight');
    await waitFn(ap, () => window.__DINO__.state === 'result', null, 4000);
    await ap.waitForTimeout(350);
    const fres = await snap(ap);
    const fr = fres.lastResult || {};
    const expectStars = fr.fruits >= 8 ? 3 : fr.time <= 120 ? 2 : 1;
    const frui = await ap.evaluate(() => {
      const s = document.getElementById('stage').getBoundingClientRect();
      const p = document.getElementById('result-panel').getBoundingClientRect();
      const next = document.getElementById('btn-result-next');
      return {
        starsOn: document.querySelectorAll('#result-stars .star.is-on').length,
        detail: document.querySelector('#result-stars .stars-detail')?.innerText.replace(/\s+/g, ' ').trim() || '',
        unlock: document.getElementById('result-unlock').innerText.replace(/\s+/g, ' ').trim(),
        score: document.getElementById('result-score').innerText.replace(/\s+/g, ' ').trim(),
        nextHidden: next.classList.contains('hidden'),
        nextText: next.textContent.trim(),
        panelIn: p.top >= s.top - 1 && p.bottom <= s.bottom + 1 && p.left >= s.left - 1 && p.right <= s.right + 1,
        retry: document.getElementById('btn-result-retry').textContent.trim(),
        home: document.getElementById('btn-result-home').textContent.trim(),
      };
    });
    check(
      '2.1 首次通关森林按条件结算星级（通关 + 限时）',
      fres.state === 'result' && fr.won === true && fr.stars === expectStars && frui.starsOn === expectStars && frui.detail.includes('通关') && frui.detail.includes(`集齐果实 ${fr.fruits}/8`) && frui.detail.includes('限时 02:00 内'),
      JSON.stringify({ stars: fr.stars, on: frui.starsOn, detail: frui.detail })
    );
    check(
      '2.1 通关奖励金币入账（通关 + 星级 + 首通 + 本局金币）并写入钱包与最佳纪录',
      fr.clearBonus === 40 && fr.starBonus === fr.stars * 15 && fr.firstClearBonus === 30 && fr.rewardTotal === (fr.coins || 0) + 40 + fr.stars * 15 + 30 && fr.wallet === fr.rewardTotal && fres.wallet === fr.rewardTotal && fres.saveLevels?.forest?.cleared === true && (fres.saveLevels?.forest?.stars || 0) >= expectStars && fres.saveBest?.score === fr.score,
      JSON.stringify({ coins: fr.coins, total: fr.rewardTotal, wallet: fr.wallet, levels: fres.saveLevels, best: fres.saveBest?.score })
    );
    check(
      '2.1 结算界面显示金币奖励明细、新关卡解锁、徽章与「继续冒险」按钮',
      frui.score.includes('金币奖励 +') && frui.score.includes('首通 +30') && frui.unlock.includes('新关卡解锁') && frui.unlock.includes('冰雪洞穴') && frui.unlock.includes('徽章') && !frui.nextHidden && frui.nextText === '继续冒险' && frui.retry === '重新挑战' && frui.home === '返回首页' && frui.panelIn,
      JSON.stringify({ unlock: frui.unlock, next: frui.nextText, panelIn: frui.panelIn })
    );
    check(
      '2.1 首通解锁徽章与 Boss 图鉴（初次通关/毫发无伤/极速探险家/巨兽克星）',
      ['first_clear', 'no_hit', 'speed_runner', 'boss_slayer'].every((b) => (fres.badges || []).includes(b)) && (fres.codex || []).includes('boss_moss') && fr.nextLevelId === 'ice' && fr.nextUnlocked === true,
      JSON.stringify({ badges: fres.badges, codex: fres.codex, next: fr.nextLevelId })
    );
    await shot(ap, '31-result-forest-2.1.png');

    await ap.click('#btn-result-next');
    await waitFn(ap, () => window.__DINO__.state === 'playing' && window.__DINO__.debug.snapshot().levelId === 'ice', null, 3000);
    await ap.waitForTimeout(400);
    // 6.0：首次进入冰雪洞穴的旁白对话会进入「对话阶段」（坠坑不掉血）；先走完对话再做失败结算测试
    await ap.evaluate(() => window.__DINO__.debug.flushDialog());
    await ap.waitForTimeout(80);
    const cont = await snap(ap);
    check(
      '2.1 点击「继续冒险」直接进入新解锁的第二章冰雪洞穴',
      cont.state === 'playing' && cont.levelId === 'ice' && cont.hp === 5 && cont.maxHp === 5 && (await ap.evaluate(() => document.getElementById('overlay-result').classList.contains('hidden'))),
      JSON.stringify({ id: cont.levelId, hp: cont.hp })
    );

    // 失败也保留本次拾取的金币
    await tp(ap, 180);
    await blur(ap);
    await ap.keyboard.down('ArrowRight');
    await ap.waitForTimeout(750);
    await ap.keyboard.up('ArrowRight');
    const beforeFail = await snap(ap);
    const walletBeforeFail = beforeFail.wallet;
    await setHp(ap, 1);
    await place(ap, 1560, 560, { onGround: false, vx: 0, vy: 200, facing: 1 });
    await waitFn(ap, () => window.__DINO__.state === 'result', null, 4000);
    await ap.waitForTimeout(350);
    const fail = await snap(ap);
    const failUi = await ap.evaluate(() => ({
      unlock: document.getElementById('result-unlock').innerText.replace(/\s+/g, ' ').trim(),
      nextHidden: document.getElementById('btn-result-next').classList.contains('hidden'),
    }));
    // 注：松开方向键后惯性滑动可能再吃到 1 枚金币，故以失败结算记录的 walletGained / lastResult.coins 为准（要求不低于截图前的 beforeFail.coins）
    const failGained = fail.lastResult?.walletGained || 0;
    check(
      '2.1 冒险失败时本次拾取的金币仍存入钱包，且不触发下一关',
      beforeFail.coins > 0 && fail.resultType === 'lose' && fail.lastResult?.coins === failGained && failGained >= beforeFail.coins && fail.wallet === walletBeforeFail + failGained && failUi.unlock.includes(`金币 +${failGained} 已存入钱包`) && failUi.nextHidden && fail.saveLevels?.ice?.cleared !== true,
      JSON.stringify({ coinsBefore: beforeFail.coins, coinsAtFail: fail.lastResult?.coins, walletGained: failGained, walletBeforeFail, wallet: fail.wallet, unlock: failUi.unlock })
    );
    await shot(ap, '32-result-fail-wallet.png');
    await actx.close();

    // ---------- 已有进度存档：地图/关卡进度、进化与升级、技能实际效果、重置
    const bctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await bctx.addInitScript(() => {
      try {
      if (!localStorage.getItem('dino-adventure-save-v1')) {
        localStorage.setItem('dino-adventure-save-v1', JSON.stringify({
          version: 1,
          settings: { sfx: 0.7, music: 0.35, muted: false },
          stats: { totalCoins: 120, wins: 2, runsStarted: 2 },
          completed: true,
          best: { score: 1234, time: 90, coins: 20, fruits: 3, fruitTotal: 8, completedAt: 1797989000000 },
          levels: {
            forest: { cleared: true, best: null, stars: 2 },
            ice: { cleared: true, best: { score: 900, time: 120, coins: 10, fruits: 2, fruitTotal: 8, completedAt: 1797989100000 }, stars: 2 },
          },
          wallet: 600,
          evo: 1,
          upgrades: { vitality: 0, dash: 0, breath: 0 },
          collection: { badges: ['first_clear'], enemies: ['slime', 'boss_moss'] },
          run: null,
        }));
      }
      } catch {}
    });
    const bp = await bctx.newPage();
    watch(bp);
    await gotoRetry(bp, BASE, { waitUntil: 'networkidle' });
    await waitFn(bp, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await bp.waitForTimeout(500);
    const homeB = await bp.evaluate(() => {
      const s = document.getElementById('stage').getBoundingClientRect();
      const inStage = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return false;
        const r = el.getBoundingClientRect();
        return r.left >= s.left - 1 && r.right <= s.right + 1 && r.top >= s.top - 1 && r.bottom <= s.bottom + 1;
      };
      return {
        wallet: document.getElementById('menu-wallet').textContent.trim(),
        evoName: document.getElementById('menu-evo-name').textContent.trim(),
        evoLv: document.getElementById('menu-evo-lv').textContent.trim(),
        iceCls: document.getElementById('btn-level-ice').className,
        lockTagHidden: document.getElementById('ice-lock-tag').hidden,
        iceSub: document.getElementById('ice-level-sub').textContent.trim(),
        volCls: document.getElementById('btn-level-volcano').className,
        volLockHidden: document.getElementById('volcano-lock-tag').hidden,
        volSub: document.getElementById('volcano-level-sub').textContent.trim(),
        volNewHidden: document.querySelector('#btn-level-volcano .tag-new')?.style.display === 'none',
        rec: document.getElementById('home-record').innerText.replace(/\s+/g, ' ').trim(),
        fit: ['.menu-profile', '.menu-nav', '#btn-start', '#btn-continue', '#home-record'].every(inStage),
        navCount: document.querySelectorAll('.menu-nav .btn-nav').length,
        navRows: (() => {
          const rows = Array.from(document.querySelectorAll('.menu-nav .btn-nav')).map((el) => Math.round(el.getBoundingClientRect().top));
          return new Set(rows).size;
        })(),
        levelTops: ['btn-level-forest', 'btn-level-ice', 'btn-level-volcano', 'btn-level-sky'].map((id) => Math.round(document.getElementById(id).getBoundingClientRect().top)),
      };
    });
    check('2.1/2.2 首页成长条同步钱包/进化，保留 6 个冒险手册导航按钮（单行）且不溢出舞台；四关入口 2×2 两行排列', homeB.wallet === '600' && homeB.evoName.includes('幼龙豆豆') && homeB.evoLv === 'Lv.1' && homeB.navCount === 6 && homeB.navRows === 1 && homeB.levelTops.length === 4 && homeB.levelTops[0] === homeB.levelTops[1] && homeB.levelTops[2] === homeB.levelTops[3] && homeB.levelTops[2] > homeB.levelTops[0] && homeB.fit, JSON.stringify({ wallet: homeB.wallet, nav: homeB.navCount, navRows: homeB.navRows, levelTops: homeB.levelTops, fit: homeB.fit }));
    check('2.2 已通关冰洞后首页「远古火山」入口解锁：无锁标、标注 EMBER 与 NEW', !homeB.volCls.includes('is-locked') && homeB.volLockHidden === true && homeB.volSub === 'EMBER' && homeB.volNewHidden === false, JSON.stringify({ cls: homeB.volCls, lockHidden: homeB.volLockHidden, sub: homeB.volSub, newHidden: homeB.volNewHidden }));
    check('2.1 已通关存档的冰洞入口已解锁（无锁标）并记录冰洞最佳成绩', !homeB.iceCls.includes('is-locked') && homeB.lockTagHidden === true && homeB.iceCls.includes('is-cleared') && homeB.iceSub === '已通关' && homeB.rec.includes('冰雪洞穴 最佳 900 分'), JSON.stringify({ iceCls: homeB.iceCls, sub: homeB.iceSub, rec: homeB.rec }));
    await shot(bp, '33-menu-growth.png');

    await bp.click('#btn-map');
    await bp.waitForSelector('#overlay-adventure', { state: 'visible' });
    await bp.waitForTimeout(300);
    const mapB = await bp.evaluate(() => Array.from(document.querySelectorAll('.world-node')).map((n) => ({ world: n.dataset.world, cls: n.className, text: n.innerText.replace(/\s+/g, ' ').trim(), stars: n.querySelectorAll('.mini-stars').length })));
    const mb = Object.fromEntries(mapB.map((n) => [n.world, n]));
    check(
      '4.0 世界地图：森林/冰洞显示已通关与最佳成绩，火山解锁为当前目标，天空与终章未解锁并提示条件',
      mb.forest?.cls.includes('is-cleared') && mb.forest?.text.includes('已通关') && mb.forest?.text.includes('最佳 1234 分') && mb.forest?.stars === 1 &&
      mb.ice?.cls.includes('is-cleared') && mb.ice?.text.includes('已通关') && mb.ice?.text.includes('最佳 900 分') &&
      mb.volcano?.cls.includes('is-open') && mb.volcano?.text.includes('当前目标') &&
      mb.sky?.cls.includes('is-locked') && mb.sky?.text.includes('未解锁') && mb.sky?.text.includes('通关远古火山后解锁') &&
      mb.genesis?.cls.includes('is-locked') && mb.genesis?.text.includes('未解锁') && mb.genesis?.text.includes('通关苍穹之境后解锁') && mb.genesis?.text.includes('生命源境'),
      JSON.stringify({ f: mb.forest?.text, i: mb.ice?.text, v: mb.volcano?.cls, s: mb.sky?.cls, g: mb.genesis?.cls })
    );
    await shot(bp, '34-adv-map-progress.png');

    await bp.click('.adv-tab[data-tab="levels"]');
    await bp.waitForTimeout(250);
    const lvB = await bp.evaluate(() => Object.fromEntries(Array.from(document.querySelectorAll('.level-card')).map((c) => [c.dataset.level || c.dataset.world, { cls: c.className, text: c.innerText.replace(/\s+/g, ' ').trim(), onStars: c.querySelectorAll('.level-stars .star.is-on').length, btn: c.querySelector('.btn-level-enter')?.textContent.trim() }])));
    check(
      '4.0 关卡选择显示已通关星数、最高成绩与特殊挑战，火山已开放可进入，天空与终章未解锁',
      lvB.forest?.cls.includes('is-cleared') && lvB.forest?.onStars === 2 && lvB.forest?.text.includes('最高成绩 1234 分') && lvB.forest?.text.includes('特殊挑战') && lvB.forest?.btn === '重玩本关' &&
      lvB.ice?.onStars === 2 && lvB.ice?.text.includes('最高成绩 900 分') && lvB.ice?.text.includes('03:00') && lvB.ice?.btn === '重玩本关' &&
      lvB.volcano?.cls.includes('is-open') && lvB.volcano?.btn === '进入关卡' && lvB.volcano?.text.includes('3-1') && lvB.volcano?.text.includes('04:00') && lvB.volcano?.text.includes('熔岩巨龙') && lvB.volcano?.text.includes('尚未通关') &&
      lvB.sky?.cls.includes('is-locked') && lvB.sky?.btn === '未解锁' && lvB.sky?.text.includes('4-1') && lvB.sky?.text.includes('苍穹巨鹏') && lvB.sky?.text.includes('通关远古火山后解锁') &&
      lvB.genesis?.cls.includes('is-locked') && lvB.genesis?.btn === '未解锁' && lvB.genesis?.text.includes('通关苍穹之境后解锁') && lvB.genesis?.text.includes('06:00'),
      JSON.stringify({ f: lvB.forest?.text, i: lvB.ice?.text, v: lvB.volcano?.text, s: lvB.sky?.text, g: lvB.genesis?.cls })
    );
    await shot(bp, '35-adv-levels-progress.png');

    // 进化：Lv.1 → Lv.2（解锁滑翔）→ Lv.3（解锁能量护盾）
    await bp.click('.adv-tab[data-tab="evo"]');
    await bp.waitForTimeout(350);
    const evoReady = await bp.evaluate(() => ({ disabled: document.querySelector('.btn-evolve')?.disabled, text: document.querySelector('.btn-evolve')?.textContent.trim(), resonance: Array.from(document.querySelectorAll('.resonance-chip')).map((el) => ({ id: el.dataset.resonance, lit: el.classList.contains('is-lit'), text: el.innerText.replace(/\s+/g, ' ').trim() })) }));
    check('2.1 满足条件且金币足够时「进化」按钮可用', evoReady.disabled === false && evoReady.text.includes('翼影龙') && evoReady.text.includes('120'), JSON.stringify({ disabled: evoReady.disabled, text: evoReady.text }));
    check(
      '3.0 四力共鸣随进度点亮：通关森林与冰洞后翠绿/霜寒共鸣点亮，炽焰/天风仍待解锁',
      evoReady.resonance.length === 4 && evoReady.resonance.find((r) => r.id === 'verdant')?.lit === true && evoReady.resonance.find((r) => r.id === 'glacia')?.lit === true && evoReady.resonance.find((r) => r.id === 'ignis')?.lit === false && evoReady.resonance.find((r) => r.id === 'aether')?.lit === false && evoReady.resonance.find((r) => r.id === 'verdant')?.text.includes('已点亮') && evoReady.resonance.find((r) => r.id === 'aether')?.text.includes('通关苍穹之境点亮'),
      JSON.stringify(evoReady.resonance)
    );
    await bp.click('.btn-evolve');
    await waitFn(bp, () => window.__DINO__.debug.snapshot().evo === 2, null, 2000);
    await bp.waitForTimeout(300);
    const evo2 = await bp.evaluate(() => ({
      chip: document.getElementById('adv-evo-chip').textContent.trim(),
      wallet: document.getElementById('adv-wallet').textContent.trim(),
      cls: document.querySelector('.evo-name')?.innerText.replace(/\s+/g, ' ').trim() || '',
      on: document.querySelectorAll('.skill-card.is-on').length,
      stats: document.querySelector('.evo-stats')?.innerText.replace(/\s+/g, ' ').trim() || '',
      toast: document.getElementById('toast').textContent,
      menuEvo: document.getElementById('menu-evo-name').textContent.trim(),
      evolving: document.querySelector('.evo-stage')?.classList.contains('is-evolving') === true,
    }));
    const s2 = await snap(bp);
    check(
      '2.1 进化为翼影龙：扣除 120 金币、解锁滑翔、外观与首页信息同步',
      s2.evo === 2 && s2.wallet === 480 && s2.mods.glide === true && s2.mods.shield === false && evo2.chip.includes('Lv.2 · 翼影龙') && evo2.wallet === '480' && evo2.cls.includes('翼影龙') && evo2.on === 4 && evo2.stats.includes('滑翔 已解锁') && evo2.stats.includes('护盾 未解锁') && evo2.menuEvo.includes('翼影龙') && evo2.toast.includes('进化成功') && evo2.toast.includes('滑翔'),
      JSON.stringify({ evo: s2.evo, wallet: s2.wallet, chip: evo2.chip, on: evo2.on, toast: evo2.toast })
    );
    check('3.0 点击进化时触发进化仪式动画（.evo-stage 进入 is-evolving 并在约 1.1 秒后结束）', evo2.evolving === true, JSON.stringify({ evolving: evo2.evolving }));
    await shot(bp, '36-adv-evo-lv2.png');
    await bp.waitForTimeout(1000);
    const evoRitualDone = await bp.evaluate(() => document.querySelector('.evo-stage')?.classList.contains('is-evolving') === false && document.querySelectorAll('.lineage-stage.is-current').length === 1 && document.querySelector('.lineage-stage.is-current')?.dataset.stage === 'JUVENILE');
    check('3.0 进化仪式动画结束后恢复常态，进化谱系高亮同步到 Stage 02 JUVENILE', evoRitualDone === true);
    await bp.click('.btn-evolve');
    await waitFn(bp, () => window.__DINO__.debug.snapshot().evo === 3, null, 2000);
    await bp.waitForTimeout(300);
    const evo3 = await bp.evaluate(() => ({
      chip: document.getElementById('adv-evo-chip').textContent.trim(),
      wallet: document.getElementById('adv-wallet').textContent.trim(),
      max: document.querySelector('.evo-max')?.textContent.trim() || '',
      on: document.querySelectorAll('.skill-card.is-on').length,
      stats: document.querySelector('.evo-stats')?.innerText.replace(/\s+/g, ' ').trim() || '',
      hasEvolveBtn: Boolean(document.querySelector('.btn-evolve')),
      toast: document.getElementById('toast').textContent,
    }));
    const s3 = await snap(bp);
    check(
      '2.1 进化为霜焰龙：扣除 300 金币、解锁能量护盾并达到最高进化',
      s3.evo === 3 && s3.wallet === 180 && s3.mods.shield === true && evo3.chip.includes('Lv.3 · 霜焰龙') && evo3.wallet === '180' && evo3.max.includes('最高进化') && evo3.on === 5 && evo3.stats.includes('护盾 已解锁') && !evo3.hasEvolveBtn && evo3.toast.includes('能量护盾'),
      JSON.stringify({ evo: s3.evo, wallet: s3.wallet, chip: evo3.chip, max: evo3.max, on: evo3.on, toast: evo3.toast })
    );
    await shot(bp, '37-adv-evo-lv3.png');

    // 金币升级：生命 / 冲刺 / 吐息
    const buyUp = async (id) => {
      await bp.click(`.btn-upgrade[data-upgrade="${id}"]`);
      await bp.waitForTimeout(220);
    };
    await buyUp('vitality');
    await buyUp('dash');
    await buyUp('breath');
    const upg = await bp.evaluate(() => ({
      wallet: document.getElementById('adv-wallet').textContent.trim(),
      rows: Array.from(document.querySelectorAll('.upgrade-row')).map((el) => ({ lv: el.querySelector('.upgrade-lv')?.textContent.trim(), effect: el.querySelector('.upgrade-effect')?.textContent.trim(), disabled: el.querySelector('.btn-upgrade')?.disabled, btn: el.querySelector('.btn-upgrade')?.textContent.trim() })),
    }));
    const s4 = await snap(bp);
    check(
      '2.1 依次购买生命/冲刺/吐息升级并正确扣费（600-120-300-60-50-50=20）',
      s4.wallet === 20 && s4.upgrades.vitality === 1 && s4.upgrades.dash === 1 && s4.upgrades.breath === 1 && upg.wallet === '20' && upg.rows[0].lv === 'Lv.1/2' && upg.rows[0].effect.includes('最大生命 6') && upg.rows[1].effect.includes('0.82') && upg.rows[2].effect.includes('吐息伤害 3'),
      JSON.stringify({ wallet: s4.wallet, upgrades: s4.upgrades, rows: upg.rows })
    );
    check('2.1 金币不足后升级按钮禁用并显示所需金币', upg.rows.every((r) => r.disabled === true) && upg.rows[0].btn.includes('120') && upg.rows[1].btn.includes('100') && upg.rows[2].btn.includes('100'), JSON.stringify(upg.rows.map((r) => r.btn)));
    const savedB = await readSave(bp);
    check('2.1 进化与升级结果已持久化到 localStorage', savedB.evo === 3 && savedB.wallet === 20 && savedB.upgrades.vitality === 1 && savedB.upgrades.dash === 1 && savedB.upgrades.breath === 1, JSON.stringify({ evo: savedB.evo, wallet: savedB.wallet, upgrades: savedB.upgrades }));
    await shot(bp, '38-adv-evo-upgrades.png');
    await bp.keyboard.press('Escape');
    await bp.waitForSelector('#overlay-adventure', { state: 'hidden' });

    // 开始冒险 → 森林与冰洞已通关，当前目标应为第三章「远古火山」
    await startFromHome(bp);
    await waitFn(bp, () => window.__DINO__.state === 'playing', null, 3000);
    await bp.waitForTimeout(500);
    const g3 = await snap(bp);
    check(
      '2.2 森林与冰洞通关后「开始冒险」进入当前目标第三章「远古火山」，进化与升级能力生效（生命 6 / 冲刺 0.82s / 吐息 3 / 滑翔 / 护盾）',
      g3.levelId === 'volcano' && g3.levelTheme === 'volcano' && g3.evo === 3 && g3.maxHp === 6 && g3.hp === 6 && g3.mods.dashCooldown === 0.82 && g3.mods.fireDamage === 3 && g3.mods.glide === true && g3.mods.shield === true && (await bp.locator('#hud-hearts .heart').count()) === 6,
      JSON.stringify({ id: g3.levelId, evo: g3.evo, hp: g3.hp, maxHp: g3.maxHp, mods: g3.mods })
    );
    // 通过暂停菜单返回首页，再从关卡按钮进入冰洞，继续验证冰洞基线（护盾/吐息强化）
    await bp.keyboard.press('Escape');
    await bp.waitForSelector('#overlay-pause', { state: 'visible' });
    await bp.click('#btn-pause-home');
    await waitFn(bp, () => window.__DINO__.state === 'menu', null, 3000);
    await bp.waitForTimeout(300);
    await bp.click('#btn-level-ice');
    await waitFn(bp, () => window.__DINO__.state === 'playing' && window.__DINO__.debug.snapshot().levelId === 'ice', null, 3000);
    await bp.waitForTimeout(450);
    // 6.0：冰洞已通关，再次进入为「试炼 Lv.1」（小怪生命 ×1.25）；先走完开场对话（对话阶段敌人 / 机关停手）再验证护盾与强化吐息
    await bp.evaluate(() => window.__DINO__.debug.flushDialog());
    const shieldHud0 = await bp.evaluate(() => ({ hidden: document.getElementById('skill-shield').classList.contains('hidden'), state: document.querySelector('#skill-shield .skill-state')?.textContent.trim() }));
    check('2.1 进化 Lv.3 后 HUD 显示护盾技能条（就绪）', shieldHud0.hidden === false && shieldHud0.state === '就绪', JSON.stringify(shieldHud0));

    // 冲刺冷却缩短：真实按 Shift
    await blur(bp);
    await bp.keyboard.press('ShiftLeft');
    let dashCd = 0;
    try {
      await waitFn(bp, () => window.__DINO__.debug.snapshot().player.dashCooldown > 0, null, 900);
      dashCd = (await snap(bp)).player.dashCooldown;
    } catch {}
    check('2.1 冲刺精通生效：冲刺后的冷却由 1.00s 缩短为约 0.82s', dashCd > 0.2 && dashCd <= 0.83, `dashCooldown=${dashCd}`);
    await bp.waitForTimeout(250);

    // 滑翔：空中按住跳跃键
    await tp(bp, 300);
    await bp.waitForTimeout(150);
    await place(bp, 300, 110, { onGround: false, vx: 0, vy: 0, facing: 1 });
    await bp.keyboard.down('Space');
    let glideSnap = null;
    try {
      await waitFn(bp, () => window.__DINO__.debug.snapshot().gliding === true, null, 2500);
      await bp.waitForTimeout(120);
      glideSnap = await snap(bp);
    } catch {}
    await bp.keyboard.up('Space');
    await bp.waitForTimeout(150);
    const afterGlide = await snap(bp);
    check('2.1 翼影龙滑翔生效：下落时长按跳跃键进入滑翔并限制下落速度', Boolean(glideSnap) && glideSnap.gliding === true && glideSnap.player.vy <= 110 && glideSnap.player.vy > 0 && afterGlide.gliding === false, JSON.stringify({ before: glideSnap ? { vy: glideSnap.player.vy, gliding: glideSnap.gliding } : null, after: afterGlide.gliding }));
    try {
      await waitFn(bp, () => window.__DINO__.debug.snapshot().player.onGround === true, null, 3000);
    } catch {}
    await bp.waitForTimeout(120);

    // 能量护盾：按 L 展开 → 吸收一次伤害 → 进入冷却
    await tp(bp, 200);
    await blur(bp);
    await bp.waitForTimeout(150);
    await bp.keyboard.press('KeyL');
    await waitFn(bp, () => window.__DINO__.debug.snapshot().shieldTimer > 0, null, 800);
    const sh1 = await snap(bp);
    const shHud = await bp.evaluate(() => ({ active: document.getElementById('skill-shield').classList.contains('active'), state: document.querySelector('#skill-shield .skill-state')?.textContent.trim() }));
    check('2.1 按 L 展开能量护盾（持续 3 秒，冷却 12 秒，HUD 显示展开）', sh1.shieldTimer > 2 && sh1.shieldCooldown > 11 && shHud.active === true && shHud.state === '展开', JSON.stringify({ t: sh1.shieldTimer, cd: sh1.shieldCooldown, hud: shHud }));
    await shot(bp, '39-shield-active.png');
    await tp(bp, 1175);
    let absorbed = false;
    try {
      await waitFn(bp, () => {
        const s = window.__DINO__.debug.snapshot();
        return s.shieldTimer === 0 && s.player.invulnTimer > 0;
      }, null, 1200);
      absorbed = true;
    } catch {}
    const sh2 = await snap(bp);
    check('2.1 护盾吸收一次伤害：不扣血、不计入受伤次数，并获得短暂无敌', absorbed && sh2.hp === 6 && sh2.damageTaken === 0 && sh2.shieldCooldown > 10, JSON.stringify({ absorbed, hp: sh2.hp, damageTaken: sh2.damageTaken, cd: +sh2.shieldCooldown.toFixed(1) }));
    await blur(bp);
    await bp.keyboard.press('KeyL');
    await bp.waitForTimeout(180);
    const sh3 = await snap(bp);
    check('2.1 护盾冷却期间无法再次展开，HUD 显示冷却倒计时', sh3.shieldTimer === 0 && sh3.shieldCooldown > 9 && /\d\.\ds/.test(await bp.evaluate(() => document.querySelector('#skill-shield .skill-state')?.textContent.trim() || '')), JSON.stringify({ t: sh3.shieldTimer, cd: +sh3.shieldCooldown.toFixed(1) }));
    // 无敌结束后站在冰刺上会受到正常伤害（护盾只吸收一次）
    let hurtAfter = false;
    try {
      await waitFn(bp, () => window.__DINO__.debug.snapshot().hp === 5, null, 2200);
      hurtAfter = true;
    } catch {}
    const sh4 = await snap(bp);
    check('2.1 护盾耗尽且无敌结束后，冰刺会造成正常伤害（生命 6 → 5）', hurtAfter && sh4.hp === 5 && sh4.damageTaken === 1, JSON.stringify({ hurtAfter, hp: sh4.hp, damageTaken: sh4.damageTaken }));

    // 吐息强化：3 点伤害一发打掉试炼 Lv.1 冰霜哨兵（3 × 1.25 → 4 点生命）3 点生命，再补一记真实尾击击败并记入图鉴
    try {
      await waitFn(bp, () => window.__DINO__.debug.snapshot().player.state !== 'hurt', null, 2500);
    } catch {}
    await setHp(bp, 6);
    await place(bp, 2040, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
    await bp.waitForTimeout(200);
    await blur(bp);
    const f1Before = (await snap(bp)).enemiesAlive.find((e) => e.id === 'frost_1');
    await bp.keyboard.press('KeyK');
    let breathHit = false;
    try {
      await waitFn(bp, () => {
        const e = window.__DINO__.debug.snapshot().enemiesAlive.find((x) => x.id === 'frost_1');
        return !e || e.hp <= 1;
      }, null, 2600);
      breathHit = true;
    } catch {}
    const f1Mid = (await snap(bp)).enemiesAlive.find((e) => e.id === 'frost_1') || null;
    // 补一记真实尾击收尾（frost_1 剩 1 点生命）
    let breathKill = false;
    if (f1Mid) {
      await place(bp, f1Mid.x - 46, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
      await bp.waitForTimeout(70);
      await bp.keyboard.press('KeyJ');
      try {
        await waitFn(bp, () => window.__DINO__.debug.snapshot().defeatedIds.includes('frost_1'), null, 1800);
        breathKill = true;
      } catch {}
    }
    const sh5 = await snap(bp);
    check(
      '2.1 / 6.0 吐息强化生效：强化后的火球（3 点伤害）一发打掉试炼 Lv.1 冰霜哨兵（3 × 1.25 → 4 点生命）3 点生命（4 → 1），补一记尾击击败并记入图鉴',
      f1Before?.hp === 4 && breathHit && f1Mid?.hp === 1 && breathKill && sh5.defeatedIds.includes('frost_1') && (sh5.codex || []).includes('frost') && sh5.mods.fireDamage === 3,
      JSON.stringify({ before: f1Before?.hp, hit: breathHit, mid: f1Mid?.hp, kill: breathKill, defeated: sh5.defeatedIds.includes('frost_1'), codex: sh5.codex })
    );

    // 暂停返回首页 → 重置存档
    await bp.keyboard.press('Escape');
    await bp.waitForSelector('#overlay-pause', { state: 'visible' });
    await bp.click('#btn-pause-home');
    await waitFn(bp, () => window.__DINO__.state === 'menu', null, 3000);
    await bp.waitForTimeout(300);
    await bp.click('#btn-settings');
    await bp.waitForSelector('#overlay-settings', { state: 'visible' });
    await bp.click('#btn-reset-save');
    await bp.waitForSelector('#overlay-confirm', { state: 'visible' });
    await bp.click('#btn-confirm-reset');
    await bp.waitForTimeout(450);
    const reset = await bp.evaluate(() => ({
      wallet: document.getElementById('menu-wallet').textContent.trim(),
      evoName: document.getElementById('menu-evo-name').textContent.trim(),
      evoLv: document.getElementById('menu-evo-lv').textContent.trim(),
      iceLocked: document.getElementById('btn-level-ice').classList.contains('is-locked'),
      lockTagHidden: document.getElementById('ice-lock-tag').hidden,
      volLocked: document.getElementById('btn-level-volcano').classList.contains('is-locked'),
      volLockHidden: document.getElementById('volcano-lock-tag').hidden,
      volSub: document.getElementById('volcano-level-sub').textContent.trim(),
      rec: document.getElementById('home-record').innerText.replace(/\s+/g, ' ').trim(),
    }));
    const sr = await snap(bp);
    check(
      '2.1/2.2 重置存档后成长数据清空：钱包 0 / Lv.1 / 关卡重新锁定（含火山）/ 徽章图鉴清空',
      reset.wallet === '0' && reset.evoName.includes('幼龙豆豆') && reset.evoLv === 'Lv.1' && reset.iceLocked && !reset.lockTagHidden && reset.volLocked && !reset.volLockHidden && reset.volSub === 'LOCKED' && sr.wallet === 0 && sr.evo === 1 && (sr.upgrades.vitality || 0) === 0 && (sr.badges || []).length === 0 && (sr.codex || []).length === 0 && reset.rec.includes('还没有通关纪录'),
      JSON.stringify({ reset, sr: { wallet: sr.wallet, evo: sr.evo, upgrades: sr.upgrades, badges: sr.badges, codex: sr.codex, levels: sr.saveLevels } })
    );
    await bctx.close();

    // ---------- 旧版 v1 存档（仅有 best，没有 levels / wallet / evo 字段）平滑升级
    const cctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await cctx.addInitScript(() => {
      try {
      if (!localStorage.getItem('dino-adventure-save-v1')) {
        localStorage.setItem('dino-adventure-save-v1', JSON.stringify({
          version: 1,
          settings: { sfx: 0.7, music: 0.35, muted: false },
          stats: { totalCoins: 45, wins: 1, runsStarted: 1 },
          completed: true,
          best: { score: 2000, time: 88, coins: 25, fruits: 4, fruitTotal: 8, completedAt: 1797000000000 },
          run: null,
        }));
      }
      } catch {}
    });
    const op = await cctx.newPage();
    watch(op);
    await gotoRetry(op, BASE, { waitUntil: 'networkidle' });
    await waitFn(op, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await op.waitForTimeout(500);
    const oldS = await snap(op);
    const oldUi = await op.evaluate(() => ({
      iceLocked: document.getElementById('btn-level-ice').classList.contains('is-locked'),
      lockTagHidden: document.getElementById('ice-lock-tag').hidden,
      wallet: document.getElementById('menu-wallet').textContent.trim(),
      rec: document.getElementById('home-record').innerText.replace(/\s+/g, ' ').trim(),
      skyLocked: document.getElementById('btn-level-sky').classList.contains('is-locked'),
      skyLockHidden: document.getElementById('sky-lock-tag').hidden,
      skySub: document.getElementById('sky-level-sub').textContent.trim(),
      cine: window.__DINO__.debug.cinematic(),
      cineOverlayHidden: document.getElementById('overlay-cinematic').classList.contains('hidden'),
    }));
    check(
      '2.1 旧版 v1 存档平滑升级：保留最佳纪录并补全关卡/钱包/进化字段，冰洞保持可进入',
      oldS.saveBest?.score === 2000 && oldS.saveLevels?.forest?.cleared === true && (oldS.saveLevels?.forest?.stars || 0) >= 1 && oldS.wallet === 0 && oldS.evo === 1 && oldUi.wallet === '0' && !oldUi.iceLocked && oldUi.lockTagHidden === true && oldUi.rec.includes('2000 分'),
      JSON.stringify({ best: oldS.saveBest?.score, levels: oldS.saveLevels, wallet: oldS.wallet, evo: oldS.evo, ui: oldUi })
    );
    check(
      '3.0 旧版 2.x 存档兼容：自动补全 levels.sky 默认记录、天空入口保持未解锁，老玩家视为已看过开场动画（不重复播放）',
      oldS.saveLevels?.sky?.cleared === false && oldS.saveLevels?.sky?.best === null && oldS.saveLevels?.sky?.stars === 0 && oldS.saveLevels?.volcano?.cleared === false &&
      oldUi.skyLocked === true && oldUi.skyLockHidden === false && oldUi.skySub === 'LOCKED' && oldUi.cine.seen === true && oldUi.cine.active === false && oldUi.cineOverlayHidden === true,
      JSON.stringify({ sky: oldS.saveLevels?.sky, ui: { skyLocked: oldUi.skyLocked, skySub: oldUi.skySub }, cine: oldUi.cine })
    );
    await op.click('#btn-level-ice');
    await waitFn(op, () => window.__DINO__.state === 'playing', null, 3000);
    await op.waitForTimeout(300);
    const oldIn = await snap(op);
    check('2.1 旧版存档玩家可直接进入冰雪洞穴继续挑战', oldIn.levelId === 'ice' && oldIn.state === 'playing' && oldIn.maxHp === 5, JSON.stringify({ id: oldIn.levelId, hp: oldIn.hp }));
    await cctx.close();

    // ---------- 手机横屏：冒险手册、进化与护盾触控
    const dctx = await browser.newContext({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36',
    });
    await dctx.addInitScript(() => {
      try {
      if (!localStorage.getItem('dino-adventure-save-v1')) {
        localStorage.setItem('dino-adventure-save-v1', JSON.stringify({
          version: 1,
          settings: { sfx: 0.7, music: 0.35, muted: false },
          stats: { totalCoins: 80, wins: 2, runsStarted: 2 },
          completed: true,
          best: { score: 1500, time: 95, coins: 18, fruits: 5, fruitTotal: 8, completedAt: 1797989000000 },
          levels: {
            forest: { cleared: true, best: null, stars: 2 },
            ice: { cleared: true, best: { score: 900, time: 120, coins: 10, fruits: 2, fruitTotal: 8, completedAt: 1797989100000 }, stars: 2 },
          },
          wallet: 450,
          evo: 2,
          upgrades: { vitality: 0, dash: 0, breath: 0 },
          collection: { badges: ['first_clear'], enemies: ['slime'] },
          run: null,
        }));
      }
      } catch {}
    });
    const dp = await dctx.newPage();
    watch(dp);
    await gotoRetry(dp, BASE, { waitUntil: 'networkidle' });
    await waitFn(dp, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await dp.waitForTimeout(500);
    const mHome = await dp.evaluate(() => {
      const vw = innerWidth, vh = innerHeight;
      const s = document.getElementById('stage').getBoundingClientRect();
      const els = ['.menu-profile', '.menu-nav', '#btn-start', '#btn-level-ice', '#btn-level-volcano', '#btn-level-sky', '#btn-level-genesis', '#home-record'].map((sel) => {
        const el = document.querySelector(sel);
        if (!el) return { sel, ok: false };
        const r = el.getBoundingClientRect();
        return { sel, ok: r.left >= -1 && r.top >= -1 && r.right <= vw + 1 && r.bottom <= vh + 1 && r.left >= s.left - 1 && r.right <= s.right + 1 && r.top >= s.top - 1 && r.bottom <= s.bottom + 1 };
      });
      return { sw: document.documentElement.scrollWidth, iw: vw, els };
    });
    check('2.1 手机横屏首页：成长信息与冒险手册导航全部落在视口与舞台内，无横向滚动', mHome.sw <= mHome.iw + 1 && mHome.els.every((e) => e.ok), JSON.stringify(mHome));
    await shot(dp, '40-menu-mobile-2.1.png');
    await dp.tap('#btn-map');
    await dp.waitForSelector('#overlay-adventure', { state: 'visible' });
    await dp.waitForTimeout(350);
    const mMap = await dp.evaluate(() => {
      const vw = innerWidth, vh = innerHeight;
      const p = document.querySelector('.panel-adv').getBoundingClientRect();
      return { panelIn: p.left >= -1 && p.top >= -1 && p.right <= vw + 1 && p.bottom <= vh + 1, nodes: document.querySelectorAll('.world-node').length, tabs: document.querySelectorAll('.adv-tab').length };
    });
    check('5.0 手机横屏世界地图可用：面板在视口内、五个世界节点与六个手册页签（含伙伴、故事）全部渲染', mMap.panelIn && mMap.nodes === 5 && mMap.tabs === 6, JSON.stringify(mMap));
    await shot(dp, '41-adv-map-mobile.png');
    await dp.tap('.adv-tab[data-tab="evo"]');
    await dp.waitForTimeout(400);
    const mEvo = await dp.evaluate(() => {
      const c = document.getElementById('evo-preview');
      let painted = 0;
      if (c) {
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        for (let i = 3; i < d.length; i += 4 * 17) if (d[i] > 0) painted += 1;
      }
      const p = document.querySelector('.panel-adv').getBoundingClientRect();
      const btn = document.querySelector('.btn-evolve');
      return { painted, panelIn: p.left >= -1 && p.top >= -1 && p.right <= innerWidth + 1 && p.bottom <= innerHeight + 1, evolveDisabled: btn?.disabled, evolveText: btn?.textContent.trim() || '', name: document.querySelector('.evo-name')?.innerText.replace(/\s+/g, ' ').trim() || '' };
    });
    check('2.1 手机横屏进化页可用：预览已绘制、可点击进化为霜焰龙', mEvo.painted > 30 && mEvo.panelIn && mEvo.evolveDisabled === false && mEvo.evolveText.includes('霜焰龙') && mEvo.evolveText.includes('300') && mEvo.name.includes('翼影龙'), JSON.stringify(mEvo));
    await shot(dp, '42-adv-evo-mobile.png');
    await dp.tap('.btn-evolve');
    await waitFn(dp, () => window.__DINO__.debug.snapshot().evo === 3, null, 2000);
    await dp.waitForTimeout(250);
    const mEvo2 = await dp.evaluate(() => ({ chip: document.getElementById('adv-evo-chip').textContent.trim(), max: document.querySelector('.evo-max')?.textContent.trim() || '', wallet: document.getElementById('adv-wallet').textContent.trim() }));
    check('2.1 手机横屏点击进化成功（Lv.2 → Lv.3 霜焰龙，金币 450 → 150）', mEvo2.chip.includes('Lv.3 · 霜焰龙') && mEvo2.max.includes('最高进化') && mEvo2.wallet === '150', JSON.stringify(mEvo2));
    await dp.tap('#overlay-adventure .panel-close');
    await dp.waitForSelector('#overlay-adventure', { state: 'hidden' });
    await dp.tap('#btn-level-ice');
    await waitFn(dp, () => window.__DINO__.state === 'playing', null, 3000);
    await dp.waitForTimeout(450);
    // 6.0：先走完踏入冰洞的旁白对话（对话阶段技能栏会变暗），再验证护盾触控
    await dp.evaluate(() => window.__DINO__.debug.flushDialog());
    await dp.waitForTimeout(120);
    const mPlay = await snap(dp);
    const mHud = await dp.evaluate(() => {
      const el = document.getElementById('skill-shield');
      const r = el.getBoundingClientRect();
      const shield = { vis: getComputedStyle(el).display !== 'none' && !el.classList.contains('hidden'), inView: r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, w: r.width, h: r.height };
      const touch = Array.from(document.querySelectorAll('#touch-controls [data-action]')).map((b) => {
        const br = b.getBoundingClientRect();
        return { a: b.dataset.action, w: br.width, h: br.height, inView: br.left >= -1 && br.top >= -1 && br.right <= innerWidth + 1 && br.bottom <= innerHeight + 1 };
      });
      return { shield, shieldState: document.querySelector('#skill-shield .skill-state')?.textContent.trim(), touch, overflowX: document.documentElement.scrollWidth <= innerWidth + 1 };
    });
    check(
      '2.1 手机横屏进入冰洞：HUD 显示护盾技能键且全部触控按钮仍在视口内',
      mPlay.levelId === 'ice' && mHud.shield.vis && mHud.shield.inView && mHud.shieldState === '就绪' && mHud.touch.length === 6 && mHud.touch.every((t) => t.inView && t.w >= 48 && t.h >= 48) && mHud.overflowX,
      JSON.stringify({ shield: mHud.shield, shieldState: mHud.shieldState, touch: mHud.touch.map((t) => `${t.a}:${Math.round(t.w)}x${Math.round(t.h)}`) })
    );
    await shot(dp, '43-ice-mobile-shield.png');
    await dp.tap('#skill-shield');
    let mShieldOn = false;
    try {
      await waitFn(dp, () => window.__DINO__.debug.snapshot().shieldTimer > 0, null, 1200);
      mShieldOn = true;
    } catch {}
    const mSh = await snap(dp);
    check('2.1 手机横屏点按护盾键可展开能量护盾', mShieldOn && mSh.shieldTimer > 2 && mSh.shieldCooldown > 11, JSON.stringify({ on: mShieldOn, t: mSh.shieldTimer, cd: mSh.shieldCooldown }));
    await shot(dp, '44-ice-mobile-shield-active.png');
    await dctx.close();
  });

  // ================================================================ 8e. 2.2 远古火山、熔岩巨龙与打击感
  await step('8e. 2.2 远古火山、熔岩巨龙与打击感', async () => {
    const nowT = Date.now();
    const vBest = (score, time) => ({ score, time, coins: 20, fruits: 8, fruitTotal: 8, completedAt: nowT });
    const volcanoSave = {
      version: 1,
      settings: { sfx: 0.6, music: 0.3, muted: false },
      stats: { totalCoins: 120, wins: 2, runsStarted: 2 },
      completed: true,
      best: vBest(2000, 70),
      levels: {
        forest: { cleared: true, stars: 3, best: vBest(2000, 70) },
        ice: { cleared: true, stars: 3, best: vBest(2600, 100) },
        volcano: { cleared: false, stars: 0, best: null },
      },
      storySeen: true,
      wallet: 400,
      evo: 3,
      upgrades: { vitality: 1, dash: 0, breath: 1 },
      collection: { badges: ['first_clear', 'boss_slayer', 'world_traveler'], enemies: [] },
      run: null,
    };
    const ectx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await ectx.addInitScript((v) => {
      try { if (!localStorage.getItem('dino-adventure-save-v1')) localStorage.setItem('dino-adventure-save-v1', JSON.stringify(v)); } catch {}
    }, volcanoSave);
    const vp = await ectx.newPage();
    watch(vp);
    await gotoRetry(vp, BASE, { waitUntil: 'networkidle' });
    await waitFn(vp, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await vp.waitForTimeout(500);
    const clearInv = () => vp.evaluate(() => window.__DINO__.debug.clearInvuln());
    const calm = async () => {
      await clearInv();
      await setHp(vp, 6);
      await vp.waitForTimeout(60);
    };

    await vp.click('#btn-level-volcano');
    await waitFn(vp, () => window.__DINO__.state === 'playing' && window.__DINO__.debug.snapshot().levelId === 'volcano', null, 3000);
    await vp.waitForTimeout(500);
    // 6.0：踏入火山时的旁白 / 同行对话会让世界进入「对话阶段」（敌人与机关停手）；本段验证小怪、机关与 Boss 战，先走完对话
    await vp.evaluate(() => window.__DINO__.debug.flushDialog());
    const v0 = await snap(vp);
    const countType = (t) => v0.enemiesAlive.filter((e) => e.type === t).length;
    const boss0 = v0.enemiesAlive.find((e) => e.id === 'boss');
    check(
      '2.2 第三章「远古火山」开局：火山主题、宽度 6200、首区熔岩边境，Lv.3 霜焰龙满状态（生命 6）',
      v0.levelId === 'volcano' && v0.levelTheme === 'volcano' && v0.worldWidth === 6200 && v0.zoneName === '熔岩边境' && v0.hp === 6 && v0.maxHp === 6 && v0.evo === 3 && v0.fruitsOnMap === 8,
      JSON.stringify({ id: v0.levelId, theme: v0.levelTheme, w: v0.worldWidth, zone: v0.zoneName, hp: v0.hp, evo: v0.evo, fruits: v0.fruitsOnMap })
    );
    check(
      '2.2 难度提升：13 只小怪（3 史莱姆 / 3 蝙蝠 / 4 余烬火灵 / 3 熔岩甲虫）+ 熔岩巨龙（34 生命，沉睡中）+ 9 个地脉喷口',
      v0.enemiesAlive.length === 14 && countType('slime') === 3 && countType('bat') === 3 && countType('ember') === 4 && countType('magma') === 3 && countType('boss') === 1 &&
      boss0?.variant === 'lava' && boss0?.hp === 34 && boss0?.state === 'sleep' && v0.bossState === 'sleep' && v0.bossVariant === 'lava' && v0.vents.length === 9 && v0.icicles.length === 9,
      JSON.stringify({ total: v0.enemiesAlive.length, slime: countType('slime'), bat: countType('bat'), ember: countType('ember'), magma: countType('magma'), boss: boss0 && { hp: boss0.hp, state: boss0.state, variant: boss0.variant }, vents: v0.vents.length, rocks: v0.icicles.length })
    );
    const vhud = { level: await text(vp, '#hud-zone-level'), zone: await text(vp, '#hud-zone-name'), crystalHidden: await vp.evaluate(() => document.getElementById('hud-crystal').classList.contains('hidden')) };
    check('2.2 火山 HUD 显示关卡与区域名，且不显示冰晶钥匙', vhud.level.includes('远古火山') && vhud.zone.includes('熔岩边境') && vhud.crystalHidden, JSON.stringify(vhud));
    await shot(vp, '50-volcano-start.png');

    // —— 打击感 ①：甩尾近战带出弧光与冲击波（尾击命中带卡肉/震屏）
    await tp(vp, 300);
    await waitFn(vp, () => { const e = window.__DINO__.debug.snapshot().enemiesAlive.find((x) => x.id === 'slime_2'); return e && e.x > 1330; }, null, 6000);
    await calm();
    const sm2 = (await snap(vp)).enemiesAlive.find((e) => e.id === 'slime_2');
    await place(vp, sm2.x - 48, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
    await blur(vp);
    await vp.waitForTimeout(30);
    // 卡肉（hitStop）只维持 1~2 帧，rAF 轮询可能整帧错过；先单独安装赋值钩子（等待其生效后再按键，避免按键与 evaluate 竞态）
    await vp.evaluate(() => {
      const g = window.__DINO__;
      const m = { max: 0, sets: 0, val: g.hitStop || 0 };
      window.__meleeHs = m;
      Object.defineProperty(g, 'hitStop', {
        configurable: true,
        get() { return m.val; },
        set(nv) { m.sets++; if (nv > m.max) m.max = nv; m.val = nv; },
      });
    });
    const meleeSample = vp.evaluate(
      (hpBefore) =>
        new Promise((resolve) => {
          const dbg = window.__DINO__.debug;
          const t0 = performance.now();
          let hit = false;
          let maxHitStop = 0;
          let maxShock = 0;
          let maxSlashes = 0;
          const tick = () => {
            const s = dbg.snapshot();
            const e = s.enemiesAlive.find((x) => x.id === 'slime_2');
            if (!e || e.hp < hpBefore) hit = true;
            maxHitStop = Math.max(maxHitStop, window.__meleeHs.max || 0, s.hitStop || 0);
            if (hit) {
              maxShock = Math.max(maxShock, s.shockwaves || 0);
              maxSlashes = Math.max(maxSlashes, s.meleeSlashes || 0);
            }
            if ((hit && performance.now() - t0 > 240) || performance.now() - t0 > 900) {
              resolve({ hit, maxHitStop, maxShock, maxSlashes, hsSets: window.__meleeHs.sets });
              return;
            }
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }),
      sm2.hp
    );
    await vp.waitForTimeout(30);
    await vp.keyboard.press('KeyJ');
    const meleeRes = await meleeSample;
    // 还原 hitStop 为普通属性
    await vp.evaluate(() => {
      const g = window.__DINO__;
      const m = window.__meleeHs || { val: 0 };
      Object.defineProperty(g, 'hitStop', { value: m.val || 0, writable: true, enumerable: true, configurable: true });
      delete window.__meleeHs;
    });
    await shot(vp, '50b-volcano-melee.png');
    check(
      '2.2 甩尾近战打击感：命中时出现尾击弧光、地面冲击波、卡肉（hitStop）并造成伤害',
      meleeRes.hit && meleeRes.maxShock >= 1 && meleeRes.maxHitStop > 0 && meleeRes.maxSlashes >= 1,
      JSON.stringify(meleeRes)
    );

    // —— 打击感 ②：冲刺冲撞（冲刺途中撞击敌人造成 2 点伤害并触发冲击波/卡肉）
    await tp(vp, 300);
    await waitFn(vp, () => { const e = window.__DINO__.debug.snapshot().enemiesAlive.find((x) => x.id === 'slime_1'); return e && (e.x > 700 || e.x < 520); }, null, 7000);
    await calm();
    const sm1 = (await snap(vp)).enemiesAlive.find((e) => e.id === 'slime_1');
    const particlesBeforeDash = (await snap(vp)).particles;
    await place(vp, sm1.x - 66, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
    await blur(vp);
    await vp.waitForTimeout(30);
    await vp.keyboard.press('ShiftLeft');
    let dashKilled = false;
    try {
      await waitFn(vp, () => window.__DINO__.debug.snapshot().defeatedIds.includes('slime_1'), null, 900);
      dashKilled = true;
    } catch {}
    const afterDash = await snap(vp);
    await shot(vp, '50c-volcano-dash.png');
    check(
      '2.2 冲刺冲撞：冲刺途中撞飞并击败 2 点生命的史莱姆（2 点冲撞伤害），产生冲击波与尘屑粒子',
      dashKilled && afterDash.defeatedIds.includes('slime_1') && afterDash.shockwaves >= 1 && afterDash.particles > particlesBeforeDash + 4,
      JSON.stringify({ dashKilled, shock: afterDash.shockwaves, particles: `${particlesBeforeDash}→${afterDash.particles}`, x: afterDash.player.x })
    );

    // —— Lv.3 霜焰弹：升级后的吐息弹体与更大规模的冰火粒子
    await tp(vp, 760);
    await place(vp, 760, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
    await vp.waitForTimeout(160);
    // 页面内 16ms 采样器（口径同 8f 碧焰弹）：吐息口粒子寿命 0.24~0.54s，Playwright 单次快照极易落在衰减之后；
    // 火山环境余烬粒子本身会在约 10~30 间起伏，因此基线取发射前 0.5 秒的采样均值、峰值取发射窗口内的最大值
    await vp.evaluate(() => {
      window.__frostSample = { baseline: [], max: 0, styles: [], firing: false };
      window.__frostTimer = setInterval(() => {
        try {
          const s = window.__DINO__.debug.snapshot();
          if (!window.__frostSample.firing) window.__frostSample.baseline.push(s.particles);
          else {
            if (s.particles > window.__frostSample.max) window.__frostSample.max = s.particles;
            for (const st of s.projectileStyles) if (!window.__frostSample.styles.includes(st)) window.__frostSample.styles.push(st);
          }
        } catch {}
      }, 16);
    });
    await vp.waitForTimeout(500);
    await vp.evaluate(() => { window.__frostSample.firing = true; });
    await blur(vp);
    await vp.keyboard.press('KeyK');
    let frostShot = null;
    try {
      await waitFn(vp, () => { const s = window.__DINO__.debug.snapshot(); return s.projectiles >= 1 && s.projectileStyles.includes('frost'); }, null, 600);
      await vp.waitForTimeout(420);
      frostShot = await snap(vp);
    } catch {}
    const frostSample = await vp.evaluate(() => {
      clearInterval(window.__frostTimer);
      window.__frostTimer = null;
      const fs = window.__frostSample || { baseline: [], max: 0, styles: [] };
      const base = fs.baseline.length ? fs.baseline.reduce((a, b) => a + b, 0) / fs.baseline.length : 0;
      return { max: fs.max, baseline: Math.round(base), styles: fs.styles };
    });
    await shot(vp, '51-volcano-frostbreath.png');
    const frostStyles = frostSample.styles.length ? frostSample.styles : (frostShot?.projectileStyles || []);
    const frostPeak = Math.max(frostSample.max, frostShot?.particles || 0);
    check(
      '2.2 进化后吐息特效升级：Lv.3 发射霜焰弹（冰火双色样式）并伴随大量升级粒子',
      Boolean(frostShot) && frostShot.projectileStyles.includes('frost') && frostStyles.includes('frost') && frostPeak >= frostSample.baseline + 10,
      JSON.stringify({ styles: frostStyles, particles: `baseline ${frostSample.baseline}→max ${frostPeak}` })
    );
    try {
      await waitFn(vp, () => window.__DINO__.debug.snapshot().projectiles === 0, null, 1800);
    } catch {}

    // —— 余烬火灵：悬浮游走 → 蓄力 → 发射熔岩弹（kind = lava）
    await tp(vp, 1080);
    await vp.waitForTimeout(120);
    let lavaOrb = null;
    try {
      await waitFn(vp, () => { const s = window.__DINO__.debug.snapshot(); return s.enemyProjectiles > 0 && s.enemyProjectileKinds.includes('lava'); }, null, 5000);
      lavaOrb = await snap(vp);
    } catch {}
    await shot(vp, '54-volcano-ember-orb.png');
    check('2.2 余烬火灵蓄力后向玩家发射熔岩弹（熔岩弹体 kind=lava）', Boolean(lavaOrb) && lavaOrb.enemyProjectiles >= 1 && lavaOrb.enemyProjectileKinds.includes('lava'), JSON.stringify({ n: lavaOrb?.enemyProjectiles, kinds: lavaOrb?.enemyProjectileKinds }));

    // 清理会干扰后续定点判定的远程/飞行小怪
    await vp.evaluate(() => { const d = window.__DINO__.debug; d.hurtEnemy('ember_1', 99); d.hurtEnemy('bat_1', 99); });
    await vp.waitForTimeout(120);

    // —— 落石（顶部落石复用冰柱逻辑，火山配色）：靠近触发 → 预警 → 坠落 → 碎裂并砸伤玩家
    // 放在清理远程小怪之后执行：余烬火灵在射程内会先于落石命中玩家，导致生命值提前下降而干扰判定
    await tp(vp, 300);
    await vp.waitForTimeout(500);
    try { await waitFn(vp, () => window.__DINO__.debug.snapshot().enemyProjectiles === 0, null, 1500); } catch {}
    await calm();
    // 页面内 16ms 采样器逐帧记录 x≈900 落石的状态，避免 0.42s 的 warn 窗口或短暂的 gone 状态在 Playwright 轮询调度抖动时被漏采
    await vp.evaluate(() => {
      window.__rockStates = [];
      window.__rockSeen = new Set();
      window.__rockSampler = setInterval(() => {
        try {
          for (const ic of window.__DINO__.debug.snapshot().icicles) {
            if (Math.abs(ic.x - 900) > 40) continue;
            if (!window.__rockSeen.has(ic.state)) {
              window.__rockSeen.add(ic.state);
              window.__rockStates.push(ic.state);
            }
          }
        } catch {}
      }, 16);
    });
    await tp(vp, 883);
    // 以页面内采样器观察到 gone（落地碎裂）作为完成信号，再留 120ms 让生命值 / HUD 稳定
    try {
      await waitFn(vp, () => window.__rockSeen && window.__rockSeen.has('gone'), null, 4500);
    } catch {}
    await vp.waitForTimeout(120);
    const rockStates = await vp.evaluate(() => {
      clearInterval(window.__rockSampler);
      window.__rockSampler = null;
      return Array.from(window.__rockSeen || []);
    });
    const rockWarn = rockStates.includes('warn');
    const rockFall = rockStates.includes('fall');
    const rockGone = rockStates.includes('gone');
    const rockHp = (await snap(vp)).hp;
    check('2.2 火山落石经历预警→坠落→碎裂并砸伤玩家（生命 6 → 5）', rockWarn && rockFall && rockGone && rockHp === 5, JSON.stringify({ rockWarn, rockFall, rockGone, rockHp, states: rockStates }));

    // —— 地脉喷口：站在 vent_1 上方等待喷发 → 受伤
    await tp(vp, 300);
    await vp.waitForTimeout(700);
    await calm();
    await tp(vp, 618);
    let ventHit = false;
    try {
      await waitFn(vp, () => window.__DINO__.debug.snapshot().hp < 6, null, 7000);
      ventHit = true;
    } catch {}
    const ventAfter = await snap(vp);
    check('2.2 地脉喷口到时喷发，站在喷口上会被灼伤（生命 6 → 5）', ventHit && ventAfter.hp === 5 && ventAfter.vents.some((v) => v.id === 'vent_1' && v.activeHeight > 0), JSON.stringify({ ventHit, hp: ventAfter.hp, vent: ventAfter.vents.find((v) => v.id === 'vent_1') }));

    // —— 熔岩池：掉入后受伤并被弹回岸边（不会直接死亡）
    await tp(vp, 300);
    await vp.waitForTimeout(700);
    await calm();
    await place(vp, 1625, 430, { onGround: false, vx: 0, vy: 120 });
    let lavaHit = false;
    try {
      await waitFn(vp, () => window.__DINO__.debug.snapshot().hp < 6, null, 900);
      lavaHit = true;
    } catch {}
    let bounced = false;
    try {
      await waitFn(vp, () => { const p = window.__DINO__.debug.snapshot().player; return p.onGround && p.x < 1565 && p.x > 1440; }, null, 1400);
      bounced = true;
    } catch {}
    const lavaAfter = await snap(vp);
    await shot(vp, '55-volcano-lava.png');
    check(
      '2.2 熔岩池：落入熔岩受到 1 点伤害并弹回左侧岸边（约 x1530），不会直接死亡',
      lavaHit && lavaAfter.hp === 5 && bounced && lavaAfter.player.x <= 1565 && lavaAfter.player.onGround,
      JSON.stringify({ lavaHit, hp: lavaAfter.hp, bounced, x: lavaAfter.player.x })
    );

    // —— 熔岩甲虫：发现玩家 → 蓄力预警 → 高速冲锋 → 恢复巡逻
    await tp(vp, 300);
    await vp.waitForTimeout(500);
    await vp.evaluate(() => window.__DINO__.debug.hurtEnemy('ember_2', 99));
    await calm();
    await waitFn(vp, () => { const e = window.__DINO__.debug.snapshot().enemiesAlive.find((x) => x.id === 'magma_1'); return e && Math.abs(e.x - 2030) < 190; }, null, 7000);
    await tp(vp, 2030);
    let magmaWindup = false;
    let magmaCharge = false;
    let magmaRecover = false;
    let chargeDx = 0;
    try {
      await waitFn(vp, () => { const e = window.__DINO__.debug.snapshot().enemiesAlive.find((x) => x.id === 'magma_1'); return e && (e.mode === 'windup' || e.mode === 'charge'); }, null, 1600);
      const mw = (await snap(vp)).enemiesAlive.find((x) => x.id === 'magma_1');
      magmaWindup = mw?.mode === 'windup' || mw?.mode === 'charge';
      await waitFn(vp, () => { const e = window.__DINO__.debug.snapshot().enemiesAlive.find((x) => x.id === 'magma_1'); return e && e.mode === 'charge'; }, null, 1200);
      magmaCharge = true;
      const c0 = (await snap(vp)).enemiesAlive.find((x) => x.id === 'magma_1');
      await vp.waitForTimeout(140);
      const c1 = (await snap(vp)).enemiesAlive.find((x) => x.id === 'magma_1');
      chargeDx = c1 && c0 ? Math.abs(c1.x - c0.x) : 0;
      await waitFn(vp, () => { const e = window.__DINO__.debug.snapshot().enemiesAlive.find((x) => x.id === 'magma_1'); return e && (e.mode === 'recover' || e.mode === 'patrol'); }, null, 1800);
      magmaRecover = true;
    } catch {}
    check(
      '2.2 熔岩甲虫：靠近后进入蓄力→高速冲锋（明显位移）→恢复巡逻',
      magmaWindup && magmaCharge && magmaRecover && chargeDx >= 18,
      JSON.stringify({ magmaWindup, magmaCharge, magmaRecover, chargeDx })
    );

    // —— Boss 区域：熔岩巨龙沉睡 → 踏入触发线苏醒
    await tp(vp, 300);
    await vp.waitForTimeout(400);
    await calm();
    await tp(vp, 4210);
    await vp.waitForTimeout(450);
    const vSleep = await snap(vp);
    check('2.2 熔岩巨龙初始沉睡在火山口王座（34/34 生命，未唤醒前不显示血条）', vSleep.bossState === 'sleep' && vSleep.bossAwake === false && vSleep.bossHp === 34 && vSleep.bossVariant === 'lava' && (await vp.evaluate(() => document.getElementById('boss-bar').classList.contains('hidden'))), JSON.stringify({ state: vSleep.bossState, hp: vSleep.bossHp, awake: vSleep.bossAwake }));
    await shot(vp, '52a-volcano-boss-sleep.png');
    await tp(vp, 4282);
    let woke = false;
    try {
      await waitFn(vp, () => window.__DINO__.debug.snapshot().bossAwake === true, null, 4000);
      woke = true;
    } catch {}
    await vp.waitForTimeout(300);
    const wakeToast = (await text(vp, '#toast')) || '';
    const bossHud = await vp.evaluate(() => ({ bar: !document.getElementById('boss-bar').classList.contains('hidden'), name: document.getElementById('boss-name').textContent.trim(), hp: document.getElementById('boss-hp-text').textContent.trim() }));
    await shot(vp, '52b-volcano-boss-wake.png');
    check(
      '2.2 踏入 Boss 区域唤醒熔岩巨龙：血条显示「熔岩巨龙 34 / 34」，提示五种招式与硬直反击',
      woke && bossHud.bar && bossHud.name === '熔岩巨龙' && bossHud.hp === '34 / 34' && wakeToast.includes('熔岩巨龙苏醒了') && wakeToast.includes('跳砸') && wakeToast.includes('烈焰吐息') && wakeToast.includes('冲锋') && wakeToast.includes('熔岩弹幕') && wakeToast.includes('地脉喷发'),
      JSON.stringify({ woke, hud: bossHud, toast: wakeToast })
    );
    // 6.0：熔岩巨龙苏醒时先进入「对话阶段」（Boss 停手先说话），走完初醒对话后再观察招式循环
    await vp.evaluate(() => window.__DINO__.debug.flushDialog());

    // —— Boss 招式循环：跳砸 / 烈焰吐息（正面火柱伤害）/ 冲锋 / 熔岩弹幕（熔岩弹）/ 地脉喷发；以及硬直窗口
    // 页面内 16ms 采样器记录每一帧的 attack + telegraph 状态，避免轮询循环在截图/等吐息期间漏掉短前摇（如跳砸 0.4s）
    await vp.evaluate(() => {
      const g = window.__DINO__;
      window.__bossSeenKeys = [];
      window.__bossKeySet = new Set();
      window.__bossSampler = setInterval(() => {
        try {
          const s = g.debug.snapshot();
          const b = s.enemiesAlive.find((e) => e.id === 'boss');
          if (!b) return;
          const k = b.attack + (b.telegraph > 0 ? '-tele' : '');
          if (!window.__bossKeySet.has(k)) {
            window.__bossKeySet.add(k);
            window.__bossSeenKeys.push(k);
          }
        } catch {}
      }, 16);
    });
    const seenKeys = new Set();
    const flags = { sawStun: false, sawJump: false, sawEruption: false, sawVolleyLava: false, breathHit: false, maxShock: 0 };
    let breathTested = false;
    let bossShotDone = false;
    let eruptShotDone = false;
    const tLoop = Date.now();
    while (Date.now() - tLoop < 26000) {
      await setHp(vp, 6);
      const v = await snap(vp);
      const boss = v.enemiesAlive.find((e) => e.id === 'boss');
      if (!boss) break;
      seenKeys.add(boss.attack + (boss.telegraph > 0 ? '-tele' : ''));
      if (v.bossStunned) flags.sawStun = true;
      if (boss.attack === 'jump') flags.sawJump = true;
      if (v.eruptions.length > 0) {
        flags.sawEruption = true;
        if (!eruptShotDone) {
          eruptShotDone = true;
          await shot(vp, '52d-volcano-eruption.png');
        }
      }
      if (boss.attack === 'volley' && boss.telegraph <= 0 && v.enemyProjectiles > 0 && v.enemyProjectileKinds.includes('lava')) flags.sawVolleyLava = true;
      if (boss.attack === 'breath' && boss.telegraph <= 0 && !bossShotDone) {
        bossShotDone = true;
        await shot(vp, '52c-volcano-boss-breath.png');
      }
      if (!breathTested) {
        try {
          await waitFn(vp, () => { const s = window.__DINO__.debug.snapshot(); const b = s.enemiesAlive.find((e) => e.id === 'boss'); return Boolean(b && b.attack === 'breath' && b.telegraph <= 0 && b.breathLeft > 0.45); }, null, 9000);
          breathTested = true;
          const b1 = (await snap(vp)).enemiesAlive.find((e) => e.id === 'boss');
          await blur(vp);
          // 先传送到吐息正面并重置生命，最后清除无敌，确保这次扣血来自烈焰吐息
          await tp(vp, b1.x + 120);
          await setHp(vp, 6);
          await clearInv();
          try {
            await waitFn(vp, () => window.__DINO__.debug.snapshot().hp < 6, null, 560);
            flags.breathHit = true;
          } catch {}
        } catch {}
      }
      const plainAttacks = new Set(Array.from(seenKeys).filter((k) => !k.endsWith('-tele')));
      const eruptionSeen = plainAttacks.has('eruption') || (seenKeys.has('eruption-tele') && flags.sawEruption);
      if (['slam', 'breath', 'charge', 'volley'].every((k) => plainAttacks.has(k)) && eruptionSeen && flags.sawJump && flags.sawStun && flags.sawEruption && flags.sawVolleyLava && breathTested) break;
      await vp.waitForTimeout(45);
    }
    const vEnd = await snap(vp);
    const sampledKeys = await vp.evaluate(() => {
      clearInterval(window.__bossSampler);
      window.__bossSampler = null;
      return Array.from(window.__bossKeySet || []);
    });
    for (const k of sampledKeys) seenKeys.add(k);
    const plainSet = new Set(Array.from(seenKeys).filter((k) => !k.endsWith('-tele')));
    const teleOk = ['slam', 'charge', 'volley', 'eruption'].every((k) => seenKeys.has(k + '-tele'));
    const fiveOk = ['slam', 'breath', 'charge', 'volley'].every((k) => plainSet.has(k)) && (plainSet.has('eruption') || (seenKeys.has('eruption-tele') && flags.sawEruption)) && seenKeys.has('eruption-tele');
    check(
      '2.2 熔岩巨龙一阶段五招齐全：跳砸（起跳 jump + 落地 slam）、烈焰吐息、冲锋、熔岩弹幕、地脉喷发，并带前摇预警',
      fiveOk && flags.sawJump && teleOk,
      JSON.stringify({ seen: Array.from(seenKeys), plain: Array.from(plainSet), teleOk })
    );
    check(
      '2.2 熔岩巨龙招式效果：弹幕发射熔岩弹、地脉喷发在场地生成喷发柱、烈焰吐息正面火柱造成伤害、出招后进入硬直窗口',
      flags.sawVolleyLava && flags.sawEruption && flags.breathHit && flags.sawStun,
      JSON.stringify({ sawVolleyLava: flags.sawVolleyLava, sawEruption: flags.sawEruption, breathHit: flags.breathHit, sawStun: flags.sawStun })
    );

    // —— Boss 二阶段提速：压到半血以下后再观察一轮（attackIndex 延续，p2 循环额外插入地脉喷发）
    await vp.evaluate(() => window.__DINO__.debug.hurtBoss(17));
    await vp.waitForTimeout(140);
    await setHp(vp, 6);
    const vHalf = await snap(vp);
    const bossHalf = vHalf.enemiesAlive.find((e) => e.id === 'boss');
    check('2.2 熔岩巨龙生命降至一半以下进入二阶段（phase2）', bossHalf?.phase2 === true && bossHalf?.hp === 17, JSON.stringify({ hp: bossHalf?.hp, phase2: bossHalf?.phase2 }));

    // —— 击败 Boss：熔岩屏障解除、图鉴收录 boss_lava
    await vp.evaluate(() => window.__DINO__.debug.hurtBoss(999));
    let down = false;
    try {
      await waitFn(vp, () => { const s = window.__DINO__.debug.snapshot(); return s.bossDefeated === true && s.barrierOpen === true; }, null, 2500);
      down = true;
    } catch {}
    await vp.waitForTimeout(250);
    const vDown = await snap(vp);
    const downToast = (await text(vp, '#toast')) || '';
    await shot(vp, '52e-volcano-boss-down.png');
    check(
      '2.2 击败熔岩巨龙：熔岩屏障解除、提示穿过熔心之门、图鉴收录熔岩巨龙（boss_lava）',
      down && vDown.bossDefeated && vDown.barrierOpen && (vDown.codex || []).includes('boss_lava') && downToast.includes('熔岩巨龙倒下了') && downToast.includes('熔心之门'),
      JSON.stringify({ down, defeated: vDown.bossDefeated, barrier: vDown.barrierOpen, codex: vDown.codex, toast: downToast })
    );

    // —— 穿过熔心之门 → 火山通关结算
    const walletBeforeWin = (await snap(vp)).wallet;
    await tp(vp, 6064);
    await waitFn(vp, () => window.__DINO__.state === 'result', null, 8000);
    await vp.waitForTimeout(350);
    const vRes = await snap(vp);
    const r = vRes.lastResult || {};
    const expectStars = r.fruits >= 8 ? 3 : r.time <= 240 ? 2 : 1;
    const resUi = await vp.evaluate(() => ({
      title: document.getElementById('result-title').textContent.trim(),
      kicker: document.getElementById('result-kicker')?.textContent.trim() || '',
      unlock: document.getElementById('result-unlock').innerText.replace(/\s+/g, ' ').trim(),
      score: document.getElementById('result-score').innerText.replace(/\s+/g, ' ').trim(),
      nextHidden: document.getElementById('btn-result-next').classList.contains('hidden'),
      nextText: document.getElementById('btn-result-next').textContent.trim(),
      starsOn: document.querySelectorAll('#result-stars .star.is-on').length,
      detail: document.querySelector('#result-stars .stars-detail')?.innerText.replace(/\s+/g, ' ').trim() || '',
      panelIn: (() => { const s = document.getElementById('stage').getBoundingClientRect(); const p = document.getElementById('result-panel').getBoundingClientRect(); return p.left >= s.left - 1 && p.right <= s.right + 1 && p.top >= s.top - 1 && p.bottom <= s.bottom + 1; })(),
    }));
    await shot(vp, '53-volcano-result.png');
    check(
      '2.2 火山通关结算：标题「火山通关！」，按通关 + 04:00 限时结算星级',
      vRes.state === 'result' && r.won === true && r.levelId === 'volcano' && resUi.title.includes('火山通关') && resUi.kicker.includes('STAGE CLEAR') && r.stars === expectStars && resUi.starsOn === expectStars && resUi.detail.includes('通关') && resUi.detail.includes('限时 04:00 内') && resUi.panelIn,
      JSON.stringify({ stars: r.stars, on: resUi.starsOn, detail: resUi.detail, panelIn: resUi.panelIn })
    );
    check(
      '2.2 火山通关奖励：关卡通关奖励 90 + 星级奖励 + 首通 30 + 本局金币，写入钱包与最佳纪录',
      r.clearBonus === 90 && r.starBonus === r.stars * 15 && r.firstClearBonus === 30 && r.rewardTotal === (r.coins || 0) + 90 + r.stars * 15 + 30 && r.wallet === walletBeforeWin + r.rewardTotal && vRes.wallet === r.wallet && vRes.saveLevels?.volcano?.cleared === true && vRes.saveLevels?.volcano?.stars === expectStars,
      JSON.stringify({ clearBonus: r.clearBonus, star: r.starBonus, first: r.firstClearBonus, total: r.rewardTotal, wallet: r.wallet, walletBeforeWin, levels: vRes.saveLevels?.volcano })
    );
    check(
      '3.0 火山通关结算：解锁徽章「熔心征服者（volcano_clear）」，提示解锁第四章「苍穹之境」并显示「继续冒险」按钮，得分标注「本关得分」',
      (vRes.badges || []).includes('volcano_clear') && (vRes.badges || []).includes('world_traveler') && r.nextLevelId === 'sky' && r.nextUnlocked === true && !resUi.nextHidden && resUi.nextText === '继续冒险' &&
      resUi.unlock.includes('新关卡解锁') && resUi.unlock.includes('第四章') && resUi.unlock.includes('苍穹之境') && resUi.unlock.includes('徽章') && resUi.unlock.includes('熔心征服者') &&
      resUi.score.includes('金币奖励 +') && resUi.score.includes('本关得分'),
      JSON.stringify({ badges: vRes.badges, next: r.nextLevelId, nextHidden: resUi.nextHidden, unlock: resUi.unlock })
    );

    // 保存的进度：volcano 已通关 + 徽章 + 图鉴
    const savedV = await readSave(vp);
    check(
      '2.2 火山通关进度已持久化：levels.volcano 已通关并记录最佳成绩，徽章与图鉴包含火山内容',
      savedV?.levels?.volcano?.cleared === true && savedV.levels.volcano.best?.score === r.score && savedV.collection.badges.includes('volcano_clear') && savedV.collection.enemies.includes('boss_lava'),
      JSON.stringify({ volcano: savedV?.levels?.volcano, badges: savedV?.collection?.badges, codex: savedV?.collection?.enemies })
    );

    // 返回首页：火山入口显示已通关与最佳成绩，天空入口解锁并带 NEW；「开始冒险」进入当前目标天空
    await vp.click('#btn-result-home');
    await waitFn(vp, () => window.__DINO__.state === 'menu', null, 3000);
    await vp.waitForTimeout(350);
    const homeV = await vp.evaluate(() => ({
      volCls: document.getElementById('btn-level-volcano').className,
      volSub: document.getElementById('volcano-level-sub').textContent.trim(),
      volNewHidden: document.querySelector('#btn-level-volcano .tag-new')?.style.display === 'none',
      skyCls: document.getElementById('btn-level-sky').className,
      skySub: document.getElementById('sky-level-sub').textContent.trim(),
      skyNewHidden: document.querySelector('#btn-level-sky .tag-new')?.style.display === 'none',
      skyLockHidden: document.getElementById('sky-lock-tag').hidden,
      rec: document.getElementById('home-record').innerText.replace(/\s+/g, ' ').trim(),
    }));
    check(
      '3.0 通关后首页「远古火山」入口变为已通关（已通关 / 隐藏 NEW）并记录最佳成绩，「苍穹之境」入口随之解锁（AETHER / 显示 NEW / 无锁标）',
      homeV.volCls.includes('is-cleared') && !homeV.volCls.includes('is-locked') && homeV.volSub === '已通关' && homeV.volNewHidden === true && homeV.rec.includes('远古火山 最佳') && homeV.rec.includes(`${r.score} 分`) &&
      !homeV.skyCls.includes('is-locked') && homeV.skySub === 'AETHER' && homeV.skyLockHidden === true && homeV.skyNewHidden === false,
      JSON.stringify(homeV)
    );
    await shot(vp, '56-volcano-home-cleared.png');
    await vp.click('#btn-start');
    await waitFn(vp, () => window.__DINO__.state === 'playing' && window.__DINO__.debug.snapshot().levelId === 'sky', null, 3000);
    await vp.waitForTimeout(300);
    const replay = await snap(vp);
    check('3.0 三章全部通关后点击「开始冒险」进入当前目标第四章「苍穹之境」（可重玩刷新星级与最佳成绩）', replay.levelId === 'sky' && replay.levelTheme === 'sky' && replay.bossState === 'sleep' && replay.enemiesAlive.length === 14, JSON.stringify({ id: replay.levelId, enemies: replay.enemiesAlive.length }));
    await ectx.close();

    // —— Lv.2 翼影龙吐息：碧焰弹（teal 样式，粒子多于 Lv.1）
    const tctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await tctx.addInitScript((v) => {
      try { if (!localStorage.getItem('dino-adventure-save-v1')) localStorage.setItem('dino-adventure-save-v1', JSON.stringify(v)); } catch {}
    }, { ...volcanoSave, evo: 2, upgrades: { vitality: 0, dash: 0, breath: 0 } });
    const tp2 = await tctx.newPage();
    watch(tp2);
    await gotoRetry(tp2, BASE, { waitUntil: 'networkidle' });
    await waitFn(tp2, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await tp2.waitForTimeout(500);
    await tp2.click('#btn-level-volcano');
    await waitFn(tp2, () => window.__DINO__.state === 'playing' && window.__DINO__.debug.snapshot().levelId === 'volcano', null, 3000);
    await tp2.waitForTimeout(350);
    // 6.0：先走完踏入火山的旁白对话，再验证吐息特效
    await tp2.evaluate(() => window.__DINO__.debug.flushDialog());
    await tp2.waitForTimeout(80);
    await tp(tp2, 760);
    await place(tp2, 760, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
    await tp2.waitForTimeout(160);
    const tealBefore = await snap(tp2);
    // 页面内 16ms 采样器：2.6 起与 8e 霜焰弹同口径——发射前 0.5 秒采样取基线均值（火山环境余烬粒子本身在 10~30 间起伏），
    // 发射后取最大粒子数与出现过的弹体样式；吐息口粒子寿命仅 0.18~0.36s，单次快照容易落在衰减之后
    await tp2.evaluate(() => {
      window.__tealSample = { baseline: [], maxParticles: 0, styles: [], firing: false };
      window.__tealTimer = setInterval(() => {
        try {
          const s = window.__DINO__.debug.snapshot();
          if (!window.__tealSample.firing) window.__tealSample.baseline.push(s.particles);
          else {
            if (s.particles > window.__tealSample.maxParticles) window.__tealSample.maxParticles = s.particles;
            for (const st of s.projectileStyles) if (!window.__tealSample.styles.includes(st)) window.__tealSample.styles.push(st);
          }
        } catch {}
      }, 16);
    });
    await tp2.waitForTimeout(500);
    await tp2.evaluate(() => { window.__tealSample.firing = true; });
    await blur(tp2);
    await tp2.keyboard.press('KeyK');
    let tealShot = null;
    try {
      await waitFn(tp2, () => { const s = window.__DINO__.debug.snapshot(); return s.projectiles >= 1 && s.projectileStyles.includes('teal'); }, null, 600);
      await tp2.waitForTimeout(110);
      tealShot = await snap(tp2);
    } catch {}
    await shot(tp2, '51b-volcano-tealbreath.png');
    const tealSample = await tp2.evaluate(() => {
      clearInterval(window.__tealTimer);
      window.__tealTimer = null;
      const ts = window.__tealSample || { baseline: [], maxParticles: 0, styles: [] };
      const base = ts.baseline.length ? ts.baseline.reduce((a, b) => a + b, 0) / ts.baseline.length : 0;
      return { maxParticles: ts.maxParticles, styles: ts.styles, baseline: Math.round(base) };
    });
    const tealStyles = tealSample.styles.length ? tealSample.styles : (tealShot?.projectileStyles || []);
    check(
      '2.2 进化后吐息特效升级：Lv.2 翼影龙发射碧焰弹（青金双色样式）并带升级粒子',
      Boolean(tealShot) && tealShot.evo === 2 && tealStyles.includes('teal') && !tealStyles.includes('fire') && tealSample.maxParticles >= tealSample.baseline + 6,
      JSON.stringify({ evo: tealShot?.evo, styles: tealStyles, particles: `baseline ${tealSample.baseline}→max ${tealSample.maxParticles} (snap ${tealBefore.particles})` })
    );
    await tctx.close();
  });

  // ================================================================ 8f. 3.0 开场动画、世界观手册与苍穹之境
  await step('8f. 3.0 开场动画、世界观手册与苍穹之境', async () => {
    // ---------- (A) 开场动画：全新存档首次进入自动播放、可跳过、可重播、播完自动结束
    const fctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const pf = await fctx.newPage();
    watch(pf);
    await gotoRaw(pf, BASE, { waitUntil: 'networkidle' });
    await waitFn(pf, () => window.__DINO__ && window.__DINO__.state === 'menu' && window.__DINO__.debug.cinematic().active === true, null, 9000);
    await pf.waitForTimeout(800);
    const cine0 = await pf.evaluate(() => {
      const g = window.__DINO__;
      const ov = document.getElementById('overlay-cinematic');
      const skip = document.getElementById('btn-cinematic-skip');
      const menu = document.getElementById('screen-menu');
      const s = document.getElementById('stage').getBoundingClientRect();
      const o = ov.getBoundingClientRect();
      const r = skip.getBoundingClientRect();
      const cs = getComputedStyle(ov);
      return {
        active: g.cinematic.active,
        duration: g.cinematic.duration,
        time: Math.round(g.cinematic.time * 100) / 100,
        seen: g.save.openingSeen,
        state: g.state,
        ovVisible: !ov.classList.contains('hidden') && cs.display !== 'none' && cs.visibility !== 'hidden',
        ovCovers: Math.abs(o.left - s.left) < 2 && Math.abs(o.top - s.top) < 2 && Math.abs(o.width - s.width) < 2 && Math.abs(o.height - s.height) < 2,
        menuHidden: menu.classList.contains('hidden'),
        skipVisible: getComputedStyle(skip).display !== 'none' && r.width > 40 && r.height >= 30 && r.right <= innerWidth + 1 && r.top >= 0,
        skipText: skip.textContent.trim(),
        tag: document.querySelector('.cinematic-tag')?.textContent.trim() || '',
        hint: document.querySelector('.cinematic-hint')?.textContent.trim() || '',
        canvas: document.getElementById('game-canvas').toDataURL(),
      };
    });
    await pf.waitForTimeout(900);
    const cineLater = await pf.evaluate(() => ({ time: Math.round(window.__DINO__.cinematic.time * 100) / 100, canvas: document.getElementById('game-canvas').toDataURL() }));
    await shot(pf, '56a-cinematic-opening.png');
    check(
      '3.0 全新存档首次进入自动播放 34 秒开场动画：全屏覆盖舞台、隐藏首页面板、右上角显示「跳过动画」',
      cine0.active && cine0.duration === 34 && cine0.seen === false && cine0.state === 'menu' && cine0.ovVisible && cine0.ovCovers && cine0.menuHidden && cine0.skipVisible && cine0.skipText.includes('跳过') && cine0.tag.includes('PRIMORDIA') && cine0.hint.includes('点击画面任意处'),
      JSON.stringify({ active: cine0.active, duration: cine0.duration, seen: cine0.seen, ovVisible: cine0.ovVisible, ovCovers: cine0.ovCovers, menuHidden: cine0.menuHidden, skipVisible: cine0.skipVisible, skipText: cine0.skipText, tag: cine0.tag, hint: cine0.hint })
    );
    check('3.0 开场动画按时间轴自动推进（时间递增、画面逐帧变化）', cineLater.time > cine0.time + 0.5 && cineLater.canvas !== cine0.canvas, JSON.stringify({ t0: cine0.time, t1: cineLater.time }));

    await pf.click('#btn-cinematic-skip');
    await waitFn(pf, () => window.__DINO__.debug.cinematic().active === false, null, 2000);
    await pf.waitForTimeout(280);
    const cine1 = await pf.evaluate(() => {
      const g = window.__DINO__;
      const saved = JSON.parse(localStorage.getItem('dino-adventure-save-v1') || 'null');
      return {
        active: g.cinematic.active,
        seen: g.save.openingSeen,
        savedSeen: saved?.openingSeen,
        overlayHidden: document.getElementById('overlay-cinematic').classList.contains('hidden'),
        menuHidden: document.getElementById('screen-menu').classList.contains('hidden'),
        state: g.state,
      };
    });
    check('3.0 点击「跳过动画」立即结束开场动画、回到首页并持久化 openingSeen', cine1.active === false && cine1.seen === true && cine1.savedSeen === true && cine1.overlayHidden && cine1.menuHidden === false && cine1.state === 'menu', JSON.stringify(cine1));

    await reloadRetry(pf, { waitUntil: 'networkidle' });
    await waitFn(pf, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 6000);
    await pf.waitForTimeout(450);
    const cine2 = await pf.evaluate(() => ({
      active: window.__DINO__.debug.cinematic().active,
      seen: window.__DINO__.debug.cinematic().seen,
      overlayHidden: document.getElementById('overlay-cinematic').classList.contains('hidden'),
      menuHidden: document.getElementById('screen-menu').classList.contains('hidden'),
      startVisible: Boolean(document.getElementById('btn-start').offsetParent),
    }));
    check('3.0 已看过开场动画后刷新页面不再自动播放，首页直接可见', cine2.active === false && cine2.seen === true && cine2.overlayHidden && cine2.menuHidden === false && cine2.startVisible, JSON.stringify(cine2));

    // 设置面板重播
    await pf.click('#btn-settings');
    await pf.waitForSelector('#overlay-settings', { state: 'visible' });
    const replayBtn = await pf.evaluate(() => ({ txt: document.getElementById('btn-replay-cinematic').textContent.trim(), visible: Boolean(document.getElementById('btn-replay-cinematic').offsetParent) }));
    await pf.click('#btn-replay-cinematic');
    await waitFn(pf, () => window.__DINO__.debug.cinematic().active === true, null, 2000);
    await pf.waitForTimeout(220);
    const replayUi = await pf.evaluate(() => ({
      active: window.__DINO__.debug.cinematic().active,
      overlay: !document.getElementById('overlay-cinematic').classList.contains('hidden'),
      menuHidden: document.getElementById('screen-menu').classList.contains('hidden'),
      settingsHidden: document.getElementById('overlay-settings').classList.contains('hidden'),
    }));
    check('3.0 设置面板提供「重播开场动画」：点击后关闭设置并重新播放', replayBtn.visible && replayBtn.txt === '重播开场动画' && replayUi.active && replayUi.overlay && replayUi.menuHidden && replayUi.settingsHidden, JSON.stringify({ replayBtn, replayUi }));
    await pf.keyboard.press('Escape');
    await waitFn(pf, () => window.__DINO__.debug.cinematic().active === false, null, 2000);
    await pf.waitForTimeout(220);
    const afterEsc = await pf.evaluate(() => ({ active: window.__DINO__.debug.cinematic().active, overlayHidden: document.getElementById('overlay-cinematic').classList.contains('hidden'), menuHidden: document.getElementById('screen-menu').classList.contains('hidden') }));
    check('3.0 播放中按 Esc 可跳过并恢复首页', afterEsc.active === false && afterEsc.overlayHidden && afterEsc.menuHidden === false, JSON.stringify(afterEsc));

    // 自然播完 → 自动结束
    await pf.evaluate(() => { window.__DINO__.debug.startCinematic(); });
    await waitFn(pf, () => window.__DINO__.debug.cinematic().active === true, null, 1500);
    await pf.evaluate(() => { const c = window.__DINO__.cinematic; c.time = Math.max(0, c.duration - 0.12); });
    await waitFn(pf, () => window.__DINO__.debug.cinematic().active === false, null, 2500);
    await pf.waitForTimeout(220);
    const autoEnd = await pf.evaluate(() => ({ active: window.__DINO__.debug.cinematic().active, overlayHidden: document.getElementById('overlay-cinematic').classList.contains('hidden'), menuHidden: document.getElementById('screen-menu').classList.contains('hidden'), seen: window.__DINO__.save.openingSeen }));
    check('3.0 开场动画播放到结尾自动结束并回到首页（无需手动跳过）', autoEnd.active === false && autoEnd.overlayHidden && autoEnd.menuHidden === false && autoEnd.seen === true, JSON.stringify(autoEnd));

    // 空格 / 回车 / 点击画面任意处 跳过
    await pf.evaluate(() => { window.__DINO__.debug.startCinematic(); });
    await waitFn(pf, () => window.__DINO__.debug.cinematic().active === true, null, 1500);
    await blur(pf);
    await pf.keyboard.press('Space');
    await waitFn(pf, () => window.__DINO__.debug.cinematic().active === false, null, 2000);
    const skipSpace = await pf.evaluate(() => !window.__DINO__.debug.cinematic().active && window.__DINO__.state === 'menu');
    await pf.evaluate(() => { window.__DINO__.debug.startCinematic(); });
    await waitFn(pf, () => window.__DINO__.debug.cinematic().active === true, null, 1500);
    await blur(pf);
    await pf.keyboard.press('Enter');
    await waitFn(pf, () => window.__DINO__.debug.cinematic().active === false, null, 2000);
    const skipEnter = await pf.evaluate(() => !window.__DINO__.debug.cinematic().active && window.__DINO__.state === 'menu');
    await pf.evaluate(() => { window.__DINO__.debug.startCinematic(); });
    await waitFn(pf, () => window.__DINO__.debug.cinematic().active === true, null, 1500);
    await pf.waitForTimeout(140);
    await pf.mouse.click(300, 300);
    await waitFn(pf, () => window.__DINO__.debug.cinematic().active === false, null, 2000);
    await pf.waitForTimeout(160);
    const skipClick = await pf.evaluate(() => !window.__DINO__.debug.cinematic().active && window.__DINO__.state === 'menu' && !document.getElementById('screen-menu').classList.contains('hidden'));
    check('3.0 开场动画支持空格 / 回车 / 点击画面任意处跳过', skipSpace && skipEnter && skipClick, JSON.stringify({ skipSpace, skipEnter, skipClick }));
    await fctx.close();

    // ---------- (B) 苍穹之境：解锁 → 关卡开局 → 气流 / 云台 / 风之羽 → 风灵 / 雷云 → 苍穹巨鹏 → 通关
    const sNow = Date.now();
    const sBest = (score, time, fruits = 8) => ({ score, time, coins: 20, fruits, fruitTotal: 8, completedAt: sNow });
    const skySave = {
      version: 1,
      settings: { sfx: 0.6, music: 0.3, muted: false },
      stats: { totalCoins: 180, wins: 3, runsStarted: 3 },
      completed: true,
      best: sBest(2100, 80),
      levels: {
        forest: { cleared: true, stars: 3, best: sBest(2100, 80) },
        ice: { cleared: true, stars: 3, best: sBest(2500, 110) },
        volcano: { cleared: true, stars: 2, best: sBest(3000, 200, 7) },
        sky: { cleared: false, stars: 0, best: null },
      },
      storySeen: true,
      openingSeen: true,
      wallet: 150,
      evo: 1,
      upgrades: { vitality: 0, dash: 0, breath: 0 },
      collection: { badges: ['first_clear', 'boss_slayer', 'world_traveler', 'volcano_clear'], enemies: ['slime', 'boss_moss', 'boss_frost', 'boss_lava'] },
      run: null,
    };
    const sctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await sctx.addInitScript((v) => {
      try { if (!localStorage.getItem('dino-adventure-save-v1')) localStorage.setItem('dino-adventure-save-v1', JSON.stringify(v)); } catch {}
    }, skySave);
    const ps = await sctx.newPage();
    watch(ps);
    await gotoRetry(ps, BASE, { waitUntil: 'networkidle' });
    await waitFn(ps, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await ps.waitForTimeout(450);
    const clearInv2 = () => ps.evaluate(() => window.__DINO__.debug.clearInvuln());
    const homeSky = await ps.evaluate(() => ({
      skyCls: document.getElementById('btn-level-sky').className,
      skySub: document.getElementById('sky-level-sub').textContent.trim(),
      skyNewHidden: document.querySelector('#btn-level-sky .tag-new')?.style.display === 'none',
      skyLockHidden: document.getElementById('sky-lock-tag').hidden,
      volCls: document.getElementById('btn-level-volcano').className,
      rec: document.getElementById('home-record').innerText.replace(/\s+/g, ' ').trim(),
      cineActive: window.__DINO__.debug.cinematic().active,
    }));
    check(
      '3.0 三大世界通关后首页「苍穹之境」入口解锁（AETHER / 显示 NEW / 无锁标），火山显示已通关，且不重复播放开场动画',
      !homeSky.skyCls.includes('is-locked') && homeSky.skyCls.includes('is-cleared') === false && homeSky.skySub === 'AETHER' && homeSky.skyLockHidden === true && homeSky.skyNewHidden === false && homeSky.volCls.includes('is-cleared') && homeSky.rec.includes('远古火山 最佳 3000 分') && homeSky.cineActive === false,
      JSON.stringify(homeSky)
    );

    await ps.click('#btn-level-sky');
    await waitFn(ps, () => window.__DINO__.state === 'playing' && window.__DINO__.debug.snapshot().levelId === 'sky', null, 3500);
    await ps.waitForTimeout(500);
    // 6.0：踏入天空时的旁白 / 同行对话会让世界进入「对话阶段」（气流 / 云台 / 敌人 / 雷云停手）；本段验证关卡机制与 Boss，先走完对话
    await ps.evaluate(() => window.__DINO__.debug.flushDialog());
    const k0 = await snap(ps);
    const skyGroundY = k0.player.y;
    const skyCount = (t) => k0.enemiesAlive.filter((e) => e.type === t).length;
    const skyBoss0 = k0.enemiesAlive.find((e) => e.id === 'boss');
    const skyHud = await ps.evaluate(() => {
      const f = document.getElementById('hud-feather');
      const r = f.getBoundingClientRect();
      const s = document.getElementById('stage').getBoundingClientRect();
      return {
        level: document.getElementById('hud-zone-level').textContent.trim(),
        zone: document.getElementById('hud-zone-name').textContent.trim(),
        featherHidden: f.classList.contains('hidden'),
        featherCount: document.getElementById('hud-feather-count').textContent.trim(),
        featherComplete: f.classList.contains('is-complete'),
        featherIn: r.left >= s.left - 1 && r.right <= s.right + 1 && r.top >= s.top - 1 && r.bottom <= s.bottom + 1,
        crystalHidden: document.getElementById('hud-crystal').classList.contains('hidden'),
        bossBarHidden: document.getElementById('boss-bar').classList.contains('hidden'),
      };
    });
    check(
      '3.0 第四章「苍穹之境」开局：天空主题、宽度 6400、首区云海、Lv.1 幼龙豆豆满状态（生命 5）',
      k0.levelId === 'sky' && k0.levelTheme === 'sky' && k0.worldWidth === 6400 && k0.zoneName === '云海' && k0.hp === 5 && k0.maxHp === 5 && k0.evo === 1 && k0.fruitsOnMap === 8 && k0.featherTotal === 3 && k0.feathers === 0 && k0.feathersOnMap === 3,
      JSON.stringify({ id: k0.levelId, theme: k0.levelTheme, w: k0.worldWidth, zone: k0.zoneName, hp: k0.hp, evo: k0.evo, feathers: k0.feathers, feathersOnMap: k0.feathersOnMap })
    );
    check(
      '3.0 天空关卡配置：14 个敌人（2 云团史莱姆 / 3 云蝠 / 5 风灵 / 3 雷云）+ 沉睡的苍穹巨鹏（36 生命）、4 条上升气流、3 个移动云台',
      k0.enemiesAlive.length === 14 && skyCount('slime') === 2 && skyCount('bat') === 3 && skyCount('gale') === 5 && skyCount('storm') === 3 && skyCount('boss') === 1 &&
      skyBoss0?.variant === 'sky' && skyBoss0?.hp === 36 && skyBoss0?.state === 'sleep' && k0.bossState === 'sleep' && k0.bossVariant === 'sky' &&
      k0.updrafts.length === 4 && ['updraft_1', 'updraft_2', 'updraft_3', 'updraft_4'].every((id) => k0.updrafts.some((u) => u.id === id)) && k0.skyPlatforms.length === 3 && k0.skyBolts.length === 0 && k0.cyclones.length === 0,
      JSON.stringify({ total: k0.enemiesAlive.length, slime: skyCount('slime'), bat: skyCount('bat'), gale: skyCount('gale'), storm: skyCount('storm'), boss: skyBoss0 && { hp: skyBoss0.hp, state: skyBoss0.state, variant: skyBoss0.variant }, updrafts: k0.updrafts.map((u) => u.id), platforms: k0.skyPlatforms })
    );
    check('3.0 天空 HUD 显示「苍穹之境 · 云海」与风之羽 0/3（不显示冰晶钥匙），Boss 血条隐藏', skyHud.level.includes('苍穹之境') && skyHud.zone === '云海' && skyHud.featherHidden === false && skyHud.featherCount === '0/3' && skyHud.featherComplete === false && skyHud.featherIn && skyHud.crystalHidden && skyHud.bossBarHidden, JSON.stringify(skyHud));
    await shot(ps, '57-sky-start.png');

    // 全过程逐帧记录：落雷状态、落雷/旋风/风刃是否出现、Boss 招式与前摇
    await ps.evaluate(() => {
      const dbg = window.__DINO__.debug;
      const log = { boltStates: {}, maxBolts: 0, maxCyclones: 0, sawWind: false, sawBolt: false, sawCyclone: false, attacks: {}, tele: {}, sawStun: false, sawGustMove: false };
      window.__skyLog = log;
      const tick = () => {
        try {
          const s = dbg.snapshot();
          for (const b of s.skyBolts) {
            log.boltStates[b.state] = true;
            if (b.state === 'strike') log.sawBolt = true;
            log.maxBolts = Math.max(log.maxBolts, s.skyBolts.length);
          }
          if (s.cyclones.length > 0) { log.sawCyclone = true; log.maxCyclones = Math.max(log.maxCyclones, s.cyclones.length); }
          if (s.enemyProjectileKinds.includes('wind')) log.sawWind = true;
          const boss = s.enemiesAlive.find((e) => e.id === 'boss');
          if (boss && boss.state === 'active') {
            log.attacks[boss.attack] = (log.attacks[boss.attack] || 0) + 1;
            if (boss.telegraph > 0) log.tele[boss.attack] = (log.tele[boss.attack] || 0) + 1;
            if (boss.attack === 'stun' || s.bossStunned) log.sawStun = true;
            if (boss.attack === 'gust' && boss.telegraph <= 0) log.sawGustMove = true;
          }
        } catch {}
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

    // 移动云台往返
    const platsA = (await snap(ps)).skyPlatforms;
    await ps.waitForTimeout(520);
    const platsB = (await snap(ps)).skyPlatforms;
    const movedIds = platsA.filter((p) => { const q = platsB.find((x) => x.id === p.id); return q && (Math.abs(q.x - p.x) > 1 || Math.abs(q.y - p.y) > 1); }).map((p) => p.id);
    const axisOk = platsA.some((p) => p.id === 'platform_17') && platsA.some((p) => p.id === 'platform_18') && platsA.some((p) => p.id === 'platform_19');
    check('3.0 移动云台随时间往返（3 个移动云台均在运动：水平 x / 垂直 y）', platsA.length === 3 && axisOk && movedIds.length >= 2, JSON.stringify({ a: platsA, b: platsB, movedIds }));

    // 上升气流：传送进 updraft_1 气柱（x600–686）后获得向上托力并持续上升
    await tp(ps, 634);
    await ps.waitForTimeout(130);
    const up1 = await snap(ps);
    await ps.waitForTimeout(260);
    const up2 = await snap(ps);
    await ps.waitForTimeout(520);
    const up3 = await snap(ps);
    check(
      '3.0 上升气流：进入气柱后获得持续升力（vy 变为明显负值、离地并持续上升，可乘气流腾空）',
      up1.player.vy <= -300 && up1.player.onGround === false && up2.player.y < up1.player.y - 20 && up3.player.y < up2.player.y - 20 && up3.player.y < 300,
      JSON.stringify({ up1: { y: up1.player.y, vy: up1.player.vy, og: up1.player.onGround }, up2: { y: up2.player.y, vy: up2.player.vy }, up3: { y: up3.player.y, vy: up3.player.vy } })
    );
    await shot(ps, '57b-sky-updraft.png');

    // 风之羽 ×3：依次拾取并验证 HUD / toast / 存档
    const readFeatherHud = () => ps.evaluate(() => {
      const f = document.getElementById('hud-feather');
      return { count: document.getElementById('hud-feather-count').textContent.trim(), complete: f.classList.contains('is-complete'), hidden: f.classList.contains('hidden') };
    });
    // 先飞到中段点亮前两个检查点，避免拾取风之羽时被「检查点已点亮」提示覆盖 toast
    await tp(ps, 3600);
    await ps.waitForTimeout(220);
    await tp(ps, 250);
    await setHp(ps, 5);
    await place(ps, 498, 190, { onGround: false, vx: 0, vy: 0 });
    await waitFn(ps, () => window.__DINO__.debug.snapshot().feathers === 1, null, 2000);
    await ps.waitForTimeout(120);
    const f1 = { s: await snap(ps), toast: await text(ps, '#toast'), hud: await readFeatherHud() };
    await tp(ps, 260);
    await setHp(ps, 5);
    await place(ps, 2458, 210, { onGround: false, vx: 0, vy: 0 });
    await waitFn(ps, () => window.__DINO__.debug.snapshot().feathers === 2, null, 2000);
    await ps.waitForTimeout(120);
    const f2 = { s: await snap(ps), toast: await text(ps, '#toast'), hud: await readFeatherHud() };
    await tp(ps, 2650);
    await setHp(ps, 5);
    await place(ps, 3748, 194, { onGround: false, vx: 0, vy: 0 });
    await waitFn(ps, () => window.__DINO__.debug.snapshot().feathers === 3, null, 2000);
    await ps.waitForTimeout(150);
    const f3 = { s: await snap(ps), toast: await text(ps, '#toast'), hud: await readFeatherHud(), saved: await readSave(ps) };
    check(
      '3.0 风之羽收集：依次拾取 3 枚风之羽，计数 1/3 → 2/3 → 3/3，提示「获得风之羽！」并写入存档（run.feathers=3, levelId=sky）',
      f1.s.feathers === 1 && f1.s.feathersOnMap === 2 && f1.toast.includes('获得风之羽！(1/3)') && f1.hud.count === '1/3' && f1.hud.complete === false &&
      f2.s.feathers === 2 && f2.s.feathersOnMap === 1 && f2.toast.includes('获得风之羽！(2/3)') && f2.hud.count === '2/3' && f2.hud.complete === false &&
      f3.s.feathers === 3 && f3.s.feathersOnMap === 0 && f3.toast.includes('获得风之羽！(3/3)') && f3.hud.count === '3/3' && f3.hud.complete === true && f3.hud.hidden === false &&
      f3.s.collectedIds.includes('feather_1') && f3.s.collectedIds.includes('feather_2') && f3.s.collectedIds.includes('feather_3') &&
      f3.saved?.run?.active === true && f3.saved.run.levelId === 'sky' && f3.saved.run.feathers === 3,
      JSON.stringify({ f1: { n: f1.s.feathers, hud: f1.hud, toast: f1.toast }, f2: { n: f2.s.feathers, hud: f2.hud, toast: f2.toast }, f3: { n: f3.s.feathers, hud: f3.hud, toast: f3.toast, run: f3.saved?.run && { levelId: f3.saved.run.levelId, feathers: f3.saved.run.feathers } } })
    );

    // 风灵：靠近后蓄力并射出双发风刃（kind = wind）
    await tp(ps, 300);
    await ps.waitForTimeout(200);
    await setHp(ps, 5);
    await clearInv2();
    await place(ps, 694, skyGroundY, { facing: 1, onGround: true, vx: 0, vy: 0 });
    let windBlade = null;
    try {
      await waitFn(ps, () => { const s = window.__DINO__.debug.snapshot(); return s.enemyProjectiles > 0 && s.enemyProjectileKinds.includes('wind'); }, null, 7000);
      windBlade = await snap(ps);
    } catch {}
    await shot(ps, '58-sky-gale.png');
    check('3.0 风灵（gale）：靠近后蓄力并射出风刃（敌方弹幕 kind=wind）', Boolean(windBlade) && windBlade.enemyProjectiles >= 1 && windBlade.enemyProjectileKinds.includes('wind'), JSON.stringify({ n: windBlade?.enemyProjectiles, kinds: windBlade?.enemyProjectileKinds }));

    // 雷云：靠近后召唤落雷（skyBolts 预警 warn → strike）
    await tp(ps, 300);
    await ps.waitForTimeout(200);
    await setHp(ps, 5);
    await clearInv2();
    await place(ps, 1706, skyGroundY, { facing: 1, onGround: true, vx: 0, vy: 0 });
    let stormBolt = false;
    try {
      await waitFn(ps, () => window.__skyLog.boltStates.warn === true && window.__skyLog.boltStates.strike === true, null, 8000);
      stormBolt = true;
      await waitFn(ps, () => window.__DINO__.debug.snapshot().skyBolts.length > 0, null, 2500).catch(() => {});
      await shot(ps, '58b-sky-storm.png');
    } catch {}
    const stormStates = await ps.evaluate(() => ({ warn: window.__skyLog.boltStates.warn === true, strike: window.__skyLog.boltStates.strike === true }));
    check('3.0 雷云（storm）：靠近后召唤落雷，落雷经历预警（warn）→ 劈落（strike）', stormBolt && stormStates.warn && stormStates.strike, JSON.stringify({ stormBolt, stormStates }));

    // 清理会干扰后续定点判定的风灵 / 雷云 / 小怪（保留 Boss）
    await ps.evaluate(() => { const d = window.__DINO__.debug; ['gale_1', 'gale_2', 'gale_3', 'gale_4', 'gale_5', 'storm_1', 'storm_2', 'storm_3', 'slime_1', 'slime_2', 'bat_1', 'bat_2', 'bat_3'].forEach((id) => d.hurtEnemy(id, 99)); });
    await ps.waitForTimeout(160);

    // —— Boss 区域：苍穹巨鹏沉睡 → 踏入触发线苏醒（先重置逐帧记录，确保 Boss 招式效果来自 Boss 本体）
    await ps.evaluate(() => { const l = window.__skyLog; l.boltStates = {}; l.maxBolts = 0; l.maxCyclones = 0; l.sawWind = false; l.sawBolt = false; l.sawCyclone = false; l.attacks = {}; l.tele = {}; l.sawStun = false; l.sawGustMove = false; });
    await tp(ps, 300);
    await ps.waitForTimeout(350);
    await setHp(ps, 5);
    await clearInv2();
    await tp(ps, 4200);
    await ps.waitForTimeout(350);
    const sSleep = await snap(ps);
    check('3.0 苍穹巨鹏初始沉睡在苍穹遗迹（36/36 生命，未唤醒前不显示血条）', sSleep.bossState === 'sleep' && sSleep.bossAwake === false && sSleep.bossHp === 36 && sSleep.bossVariant === 'sky' && sSleep.barrierOpen === false, JSON.stringify({ state: sSleep.bossState, hp: sSleep.bossHp, awake: sSleep.bossAwake }));
    await tp(ps, 4476);
    let skyWoke = false;
    try {
      await waitFn(ps, () => window.__DINO__.debug.snapshot().bossAwake === true, null, 4000);
      skyWoke = true;
    } catch {}
    await ps.waitForTimeout(320);
    const skyWakeToast = (await text(ps, '#toast')) || '';
    const skyBossHud = await ps.evaluate(() => {
      const bar = document.getElementById('boss-bar');
      const s = document.getElementById('stage').getBoundingClientRect();
      const fb = document.getElementById('hud-feather').getBoundingClientRect();
      const br = document.querySelector('.boss-bar')?.getBoundingClientRect() || bar.getBoundingClientRect();
      return {
        bar: !bar.classList.contains('hidden'),
        name: document.getElementById('boss-name').textContent.trim(),
        hp: document.getElementById('boss-hp-text').textContent.trim(),
        hasBossCls: document.querySelector('.hud-center')?.classList.contains('has-boss') === true,
        inStage: br.left >= s.left - 1 && br.right <= s.right + 1 && br.top >= s.top - 1 && br.bottom <= s.bottom + 1,
        noOverlapFeather: br.top >= fb.bottom - 1 || br.bottom <= fb.top + 1 || br.left >= fb.right - 1 || br.right <= fb.left + 1,
      };
    });
    await shot(ps, '59-sky-boss-wake.png');
    check(
      '3.0 踏入苍穹遗迹唤醒苍穹巨鹏：血条显示「苍穹巨鹏 36 / 36」且不与风之羽计重叠，提示五种招式与硬直反击',
      skyWoke && skyBossHud.bar && skyBossHud.name === '苍穹巨鹏' && skyBossHud.hp === '36 / 36' && skyBossHud.hasBossCls && skyBossHud.inStage && skyBossHud.noOverlapFeather &&
      skyWakeToast.includes('苍穹巨鹏苏醒了') && skyWakeToast.includes('俯冲') && skyWakeToast.includes('羽刃') && skyWakeToast.includes('飓风冲锋') && skyWakeToast.includes('雷击') && skyWakeToast.includes('旋风'),
      JSON.stringify({ skyWoke, hud: skyBossHud, toast: skyWakeToast })
    );
    // 6.0：苍穹巨鹏苏醒时先进入「对话阶段」（Boss 停手先说话），走完初醒对话后再观察招式循环
    await ps.evaluate(() => window.__DINO__.debug.flushDialog());

    // —— Boss 招式循环：俯冲 / 羽刃 / 飓风冲锋 / 雷击 / 旋风；并验证站在落雷预警圈内会被雷击命中
    const skyFlags = { boltHit: false };
    let boltTested = false;
    let skyBossShot = false;
    const tSkyLoop = Date.now();
    while (Date.now() - tSkyLoop < 28000) {
      const pre = await snap(ps);
      const bossNow = pre.enemiesAlive.find((e) => e.id === 'boss');
      if (!bossNow) break;
      if (!boltTested) {
        const warn = pre.skyBolts.find((b) => b.state === 'warn');
        if (warn) {
          boltTested = true;
          await place(ps, warn.x - 17, pre.player.y, { onGround: true, vx: 0, vy: 0 });
          await setHp(ps, 5);
          await clearInv2();
          try {
            await waitFn(ps, () => window.__DINO__.debug.snapshot().hp < 5, null, 900);
            skyFlags.boltHit = true;
          } catch {}
          continue;
        }
      }
      await setHp(ps, 5);
      if (!skyBossShot && bossNow.attack === 'plume' && bossNow.telegraph <= 0) {
        skyBossShot = true;
        await shot(ps, '60-sky-boss-fight.png');
      }
      const lg = await ps.evaluate(() => { const l = window.__skyLog; return { attacks: Object.keys(l.attacks), tele: Object.keys(l.tele), sawStun: l.sawStun, sawWind: l.sawWind, sawBolt: l.sawBolt, sawCyclone: l.sawCyclone, gustMove: l.sawGustMove }; });
      if (['dive', 'plume', 'gust', 'bolt', 'cyclone'].every((k) => lg.attacks.includes(k)) && ['dive', 'plume', 'gust', 'bolt', 'cyclone'].every((k) => lg.tele.includes(k)) && lg.sawStun && lg.sawWind && lg.sawBolt && lg.sawCyclone && lg.gustMove) break;
      await ps.waitForTimeout(55);
    }
    const logEnd = await ps.evaluate(() => { const l = window.__skyLog; return { attacks: Object.keys(l.attacks), tele: Object.keys(l.tele), sawStun: l.sawStun, sawWind: l.sawWind, sawBolt: l.sawBolt, sawCyclone: l.sawCyclone, gustMove: l.sawGustMove, maxBolts: l.maxBolts, maxCyclones: l.maxCyclones, boltStates: Object.keys(l.boltStates) }; });
    const skyFive = ['dive', 'plume', 'gust', 'bolt', 'cyclone'];
    check(
      '3.0 苍穹巨鹏一阶段五招齐全：俯冲（dive）、羽刃（plume）、飓风冲锋（gust）、雷击（bolt）、旋风（cyclone），均带前摇预警',
      skyFive.every((k) => logEnd.attacks.includes(k)) && skyFive.every((k) => logEnd.tele.includes(k)),
      JSON.stringify({ attacks: logEnd.attacks, tele: logEnd.tele })
    );
    check(
      '3.0 苍穹巨鹏招式效果：落雷生成天雷（warn→strike）、旋风成形并移动（cyclones）、羽刃/风刃弹幕（wind）、飓风冲锋位移、出招后进入硬直窗口',
      logEnd.sawBolt && logEnd.boltStates.includes('warn') && logEnd.boltStates.includes('strike') && logEnd.maxCyclones >= 1 && logEnd.sawWind && logEnd.sawStun && logEnd.gustMove,
      JSON.stringify({ sawBolt: logEnd.sawBolt, boltStates: logEnd.boltStates, maxCyclones: logEnd.maxCyclones, sawWind: logEnd.sawWind, sawStun: logEnd.sawStun, gustMove: logEnd.gustMove })
    );
    check('3.0 站在落雷预警圈内会被天雷命中（生命 5 → 4）', skyFlags.boltHit === true, JSON.stringify(skyFlags));

    // —— 二阶段：生命降至一半以下（36 → 17 ≤ 18）
    await setHp(ps, 5);
    await clearInv2();
    await ps.evaluate(() => window.__DINO__.debug.hurtBoss(19));
    await ps.waitForTimeout(170);
    const sHalf = await snap(ps);
    const skyBossHalf = sHalf.enemiesAlive.find((e) => e.id === 'boss');
    check('3.0 苍穹巨鹏生命降至一半以下进入二阶段（36 → 17，phase2）', skyBossHalf?.phase2 === true && skyBossHalf?.hp === 17, JSON.stringify({ hp: skyBossHalf?.hp, phase2: skyBossHalf?.phase2 }));

    // —— 击败 Boss：风暴屏障解除、图鉴收录 boss_sky
    await ps.evaluate(() => window.__DINO__.debug.hurtBoss(999));
    let skyDown = false;
    try {
      await waitFn(ps, () => { const s = window.__DINO__.debug.snapshot(); return s.bossDefeated === true && s.barrierOpen === true; }, null, 2500);
      skyDown = true;
    } catch {}
    await ps.waitForTimeout(260);
    const sDown = await snap(ps);
    const skyDownToast = (await text(ps, '#toast')) || '';
    await shot(ps, '61-sky-boss-down.png');
    check(
      '3.0 击败苍穹巨鹏：风暴屏障解除、提示穿过天空圣境之门、图鉴收录苍穹巨鹏（boss_sky）',
      skyDown && sDown.bossDefeated && sDown.barrierOpen && (sDown.codex || []).includes('boss_sky') && skyDownToast.includes('苍穹巨鹏倒下了') && skyDownToast.includes('风暴屏障解除') && skyDownToast.includes('天空圣境之门'),
      JSON.stringify({ skyDown, defeated: sDown.bossDefeated, barrier: sDown.barrierOpen, codex: sDown.codex, toast: skyDownToast })
    );

    // —— 穿过天空圣境之门 → 天空通关结算
    await setHp(ps, 5);
    const walletBeforeSky = (await snap(ps)).wallet;
    await tp(ps, 6310);
    await waitFn(ps, () => window.__DINO__.state === 'result', null, 9000);
    await ps.waitForTimeout(380);
    const sRes = await snap(ps);
    const sr = sRes.lastResult || {};
    const expectSkyStars = sr.fruits >= 8 ? 3 : sr.time <= 300 ? 2 : 1;
    const skyResUi = await ps.evaluate(() => ({
      title: document.getElementById('result-title').textContent.trim(),
      kicker: document.getElementById('result-kicker')?.textContent.trim() || '',
      desc: document.getElementById('result-desc')?.textContent.trim() || '',
      unlock: document.getElementById('result-unlock').innerText.replace(/\s+/g, ' ').trim(),
      score: document.getElementById('result-score').innerText.replace(/\s+/g, ' ').trim(),
      nextHidden: document.getElementById('btn-result-next').classList.contains('hidden'),
      nextText: document.getElementById('btn-result-next').textContent.trim(),
      stats: document.getElementById('result-stats')?.innerText.replace(/\s+/g, ' ').trim() || '',
      starsOn: document.querySelectorAll('#result-stars .star.is-on').length,
      detail: document.querySelector('#result-stars .stars-detail')?.innerText.replace(/\s+/g, ' ').trim() || '',
      panelIn: (() => { const s = document.getElementById('stage').getBoundingClientRect(); const p = document.getElementById('result-panel').getBoundingClientRect(); return p.left >= s.left - 1 && p.right <= s.right + 1 && p.top >= s.top - 1 && p.bottom <= s.bottom + 1; })(),
      compBlock: (() => { const el = document.getElementById('result-companion'); return { hidden: el.classList.contains('hidden'), text: el.innerText.replace(/\s+/g, ' ').trim(), comp: el.dataset.companion || '' }; })(),
    }));
    await shot(ps, '62-sky-result.png');
    check(
      '3.0 天空通关结算：标题「天空通关！」、STAGE CLEAR，按通关 + 05:00 限时结算星级，文案点明四力重新相连',
      sRes.state === 'result' && sr.won === true && sr.levelId === 'sky' && skyResUi.title.includes('天空通关') && skyResUi.kicker.includes('STAGE CLEAR') && skyResUi.desc.includes('苍穹巨鹏') && skyResUi.desc.includes('四力重新相连') && sr.stars === expectSkyStars && skyResUi.starsOn === expectSkyStars && skyResUi.detail.includes('通关') && skyResUi.detail.includes('限时 05:00 内') && skyResUi.panelIn,
      JSON.stringify({ stars: sr.stars, on: skyResUi.starsOn, detail: skyResUi.detail, desc: skyResUi.desc, panelIn: skyResUi.panelIn })
    );
    check(
      '3.0 天空通关奖励：关卡奖励 120 + 星级奖励 + 首通 30 + 本局金币写入钱包，结算记录风之羽 3/3',
      sr.clearBonus === 120 && sr.starBonus === sr.stars * 15 && sr.firstClearBonus === 30 && sr.rewardTotal === (sr.coins || 0) + 120 + sr.stars * 15 + 30 && sr.wallet === walletBeforeSky + sr.rewardTotal && sRes.wallet === sr.wallet &&
      sRes.saveLevels?.sky?.cleared === true && sRes.saveLevels?.sky?.stars === expectSkyStars && sr.feathers === 3 && sr.featherTotal === 3,
      JSON.stringify({ clearBonus: sr.clearBonus, star: sr.starBonus, first: sr.firstClearBonus, total: sr.rewardTotal, wallet: sr.wallet, walletBeforeSky, sky: sRes.saveLevels?.sky, feathers: sr.feathers, stats: skyResUi.stats })
    );
    const skyBadges = sRes.badges || [];
    check(
      '4.0 四章通关结算：解锁徽章「苍穹征服者（sky_clear）」「四力共鸣（four_forces）」「伙伴同行（all_companions）」，并解锁终章「生命源境」（继续冒险按钮出现），云云加入队伍',
      skyBadges.includes('sky_clear') && skyBadges.includes('four_forces') && skyBadges.includes('world_traveler') && skyBadges.includes('all_companions') && sr.nextLevelId === 'genesis' && sr.nextUnlocked === true && !skyResUi.nextHidden &&
      sr.companion?.id === 'aeri' && sr.companion?.joined === true &&
      skyResUi.unlock.includes('新关卡解锁') && skyResUi.unlock.includes('终章') && skyResUi.unlock.includes('生命源境') && skyResUi.unlock.includes('已开放') && !skyResUi.unlock.includes('后续大型更新') &&
      skyResUi.unlock.includes('苍穹征服者') && skyResUi.unlock.includes('四力共鸣') && skyResUi.unlock.includes('伙伴同行') && skyResUi.score.includes('本关得分') && skyResUi.score.includes('金币奖励 +') && skyResUi.score.includes('通关 +120') && skyResUi.score.includes('首通 +30'),
      JSON.stringify({ badges: skyBadges, next: sr.nextLevelId, nextHidden: skyResUi.nextHidden, companion: sr.companion, unlock: skyResUi.unlock })
    );

    check(
      '5.0 新伙伴加入结算：云云加入队伍并自动安排同行，结算单上出现「新伙伴加入」卡片（名字、称号、口头禅与最多同行 2 位说明）',
      skyResUi.compBlock.hidden === false && skyResUi.compBlock.comp === 'aeri' && skyResUi.compBlock.text.includes('新伙伴加入') && skyResUi.compBlock.text.includes('云云') && skyResUi.compBlock.text.includes('云端小雀') && skyResUi.compBlock.text.includes('风说，往上飞吧，别怕！') && skyResUi.compBlock.text.includes('最多带 2 位伙伴同行') && sr.companion?.inParty === true && sr.party?.length === 2 && sr.party.includes('aeri') && sr.companionOwned?.length === 4,
      JSON.stringify({ block: skyResUi.compBlock, party: sr.party, companion: sr.companion && { id: sr.companion.id, inParty: sr.companion.inParty, quote: sr.companion.quote }, owned: sr.companionOwned })
    );

    const savedSky = await readSave(ps);
    check(
      '3.0 天空通关进度已持久化：levels.sky 已通关并记录最佳成绩，徽章与图鉴包含天空内容，四力共鸣全部可点亮',
      savedSky?.levels?.sky?.cleared === true && savedSky.levels.sky.best?.score === sr.score && savedSky.collection.badges.includes('sky_clear') && savedSky.collection.badges.includes('four_forces') && savedSky.collection.badges.includes('all_companions') && savedSky.collection.enemies.includes('boss_sky') && savedSky.companions.includes('aeri') && savedSky.levels.genesis?.cleared === false,
      JSON.stringify({ sky: savedSky?.levels?.sky, badges: savedSky?.collection?.badges, codex: savedSky?.collection?.enemies, companions: savedSky?.companions })
    );

    // 返回首页：天空入口已通关 + 最佳成绩；进化页四力共鸣全部点亮；「开始冒险」进入天空可重玩
    await ps.click('#btn-result-home');
    await waitFn(ps, () => window.__DINO__.state === 'menu', null, 3000);
    await ps.waitForTimeout(350);
    const homeAfterSky = await ps.evaluate(() => ({
      skyCls: document.getElementById('btn-level-sky').className,
      skySub: document.getElementById('sky-level-sub').textContent.trim(),
      skyNewHidden: document.querySelector('#btn-level-sky .tag-new')?.style.display === 'none',
      genCls: document.getElementById('btn-level-genesis').className,
      genSub: document.getElementById('genesis-level-sub').textContent.trim(),
      genLockHidden: document.getElementById('genesis-lock-tag').hidden,
      genNewShown: document.querySelector('#btn-level-genesis .tag-new')?.style.display !== 'none',
      rec: document.getElementById('home-record').innerText.replace(/\s+/g, ' ').trim(),
    }));
    check(
      '4.0 四章通关后首页「苍穹之境」入口变为已通关（已通关 / 隐藏 NEW）并记录最佳成绩，终章「生命源境」入口解锁（GENESIS / 无锁标 / 显示 NEW）',
      homeAfterSky.skyCls.includes('is-cleared') && !homeAfterSky.skyCls.includes('is-locked') && homeAfterSky.skySub === '已通关' && homeAfterSky.skyNewHidden === true && homeAfterSky.rec.includes('苍穹之境 最佳') && homeAfterSky.rec.includes(`${sr.score} 分`) &&
      !homeAfterSky.genCls.includes('is-locked') && !homeAfterSky.genCls.includes('is-cleared') && homeAfterSky.genSub === 'GENESIS' && homeAfterSky.genLockHidden === true && homeAfterSky.genNewShown === true,
      JSON.stringify(homeAfterSky)
    );
    await shot(ps, '63-sky-home-cleared.png');
    await ps.click('#btn-map');
    await ps.waitForSelector('#overlay-adventure', { state: 'visible' });
    await ps.waitForTimeout(280);
    const mapAfterSky = await ps.evaluate(() => ({ nodes: Array.from(document.querySelectorAll('.world-node')).map((n) => ({ w: n.dataset.world, cls: n.className, text: n.innerText.replace(/\s+/g, ' ').trim() })), foot: document.querySelector('.adv-foot')?.innerText.replace(/\s+/g, ' ').trim() || '' }));
    await ps.click('.adv-tab[data-tab="evo"]');
    await ps.waitForTimeout(360);
    const evoAfterSky = await ps.evaluate(() => Array.from(document.querySelectorAll('.resonance-chip')).map((el) => ({ id: el.dataset.resonance, lit: el.classList.contains('is-lit'), text: el.innerText.replace(/\s+/g, ' ').trim() })));
    const mapNodesSky = Object.fromEntries(mapAfterSky.nodes.map((n) => [n.w, n]));
    check(
      '5.0 四章通关后世界地图四关全部显示已通关，终章「生命源境」成为当前目标（is-open / 当前目标 / 点击出发），文案说明四力共鸣与带上伙伴让枯寂平息、让归寂 EON 归位',
      mapAfterSky.nodes.length === 5 && ['forest', 'ice', 'volcano', 'sky'].every((id) => mapNodesSky[id]?.cls.includes('is-cleared') && mapNodesSky[id]?.text.includes('已通关')) && mapNodesSky.genesis?.cls.includes('is-open') && mapNodesSky.genesis?.text.includes('当前目标') && mapNodesSky.genesis?.text.includes('点击出发') && !mapAfterSky.foot.includes('后续大型更新') && mapAfterSky.foot.includes('四力共鸣') && mapAfterSky.foot.includes('生命源境') && mapAfterSky.foot.includes('枯寂') && mapAfterSky.foot.includes('归寂 EON'),
      JSON.stringify({ cls: Object.fromEntries(Object.entries(mapNodesSky).map(([k, v]) => [k, v.cls])), foot: mapAfterSky.foot })
    );
    check(
      '3.0 四章通关后进化页四力共鸣全部点亮（翠绿 / 霜寒 / 炽焰 / 天风）',
      evoAfterSky.length === 4 && evoAfterSky.every((r) => r.lit === true) && evoAfterSky.every((r) => r.text.includes('已点亮')) && evoAfterSky.some((r) => r.id === 'aether' && r.text.includes('天空之力')),
      JSON.stringify(evoAfterSky)
    );
    await ps.keyboard.press('Escape');
    await ps.waitForSelector('#overlay-adventure', { state: 'hidden' });
    await ps.click('#btn-start');
    await waitFn(ps, () => window.__DINO__.state === 'playing' && window.__DINO__.debug.snapshot().levelId === 'genesis', null, 3500);
    await ps.waitForTimeout(320);
    const finaleStart = await snap(ps);
    check('5.0 四章全部通关后点击「开始冒险」进入终章「生命源境」：枯寂沉睡、出战伙伴为最近加入的焰焰与云云（最多 2 位同行）、与云云同行风之托举三段跳生效', finaleStart.levelId === 'genesis' && finaleStart.levelTheme === 'genesis' && finaleStart.bossState === 'sleep' && finaleStart.bossVariant === 'eon' && finaleStart.bossHp === 40 && finaleStart.companions.length === 2 && finaleStart.companions.includes('ember') && finaleStart.companions.includes('aeri') && finaleStart.companionOwned.length === 4 && finaleStart.maxJumps === 3 && finaleStart.enemiesAlive.length === 10, JSON.stringify({ id: finaleStart.levelId, boss: finaleStart.bossState, companions: finaleStart.companions, maxJumps: finaleStart.maxJumps, enemies: finaleStart.enemiesAlive.length }));
    await sctx.close();

    // ---------- (C) 续玩存档兼容：天空关卡进行中存档可继续；脏数据钳制与未知关卡回退
    const gRun = { active: true, levelId: 'sky', checkpointIndex: 1, coins: 12, fruits: 1, hp: 4, maxHp: 5, time: 88, collected: ['feather_1', 'feather_2', 'fruit_1'], defeated: ['gale_1'], crystals: [], feathers: 2, chestOpened: false, bossHp: 36, bossDefeated: false, damageTaken: 1, updatedAt: sNow };
    const gctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await gctx.addInitScript((v) => {
      try { if (!localStorage.getItem('dino-adventure-save-v1')) localStorage.setItem('dino-adventure-save-v1', JSON.stringify(v)); } catch {}
    }, { ...skySave, run: gRun });
    const pg = await gctx.newPage();
    watch(pg);
    await gotoRetry(pg, BASE, { waitUntil: 'networkidle' });
    await waitFn(pg, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await pg.waitForTimeout(450);
    await pg.click('#btn-continue');
    await waitFn(pg, () => window.__DINO__.state === 'playing' && window.__DINO__.debug.snapshot().levelId === 'sky', null, 3500);
    await pg.waitForTimeout(450);
    const g0 = await snap(pg);
    const gHud = await pg.evaluate(() => ({ featherCount: document.getElementById('hud-feather-count').textContent.trim(), featherHidden: document.getElementById('hud-feather').classList.contains('hidden') }));
    check(
      '3.0 天空关卡存档续玩：恢复苍穹之境进度（位置检查点 / 生命 4 / 金币 12 / 风之羽 2/3 / 已收集与已击败记录）',
      g0.levelId === 'sky' && g0.checkpointIndex === 1 && g0.hp === 4 && g0.coins === 12 && g0.feathers === 2 && g0.feathersOnMap === 1 && g0.fruitsOnMap === 7 && g0.collectedIds.includes('feather_1') && g0.collectedIds.includes('feather_2') && g0.defeatedIds.includes('gale_1') && gHud.featherHidden === false && gHud.featherCount === '2/3' && Math.abs(g0.player.x - 1740) < 80,
      JSON.stringify({ id: g0.levelId, cp: g0.checkpointIndex, hp: g0.hp, coins: g0.coins, feathers: g0.feathers, onMap: g0.feathersOnMap, fruits: g0.fruitsOnMap, x: g0.player.x, hud: gHud })
    );

    // 脏数据钳制：feathers 99 → 3、hp 99 → 5、maxHp 999 → 5、coins -50 → 0（独立上下文注入脏存档，避免运行中的游戏回写覆盖）
    const dirtyBase = (await readSave(pg)) || {};
    const dirtySave = {
      ...dirtyBase,
      run: {
        ...(dirtyBase.run || {}),
        active: true, levelId: 'sky', checkpointIndex: 1, coins: -50, fruits: 0, hp: 99, maxHp: 999, time: 88,
        collected: ['feather_1', 'feather_2', 'feather_3', 'fruit_1'], defeated: ['gale_1'], crystals: [],
        feathers: 99, chestOpened: false, bossHp: 36, bossDefeated: false, damageTaken: 1, updatedAt: sNow,
      },
    };
    const dctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await dctx.addInitScript((v) => {
      try { if (!localStorage.getItem('dino-adventure-save-v1')) localStorage.setItem('dino-adventure-save-v1', JSON.stringify(v)); } catch {}
    }, dirtySave);
    const pg2 = await dctx.newPage();
    watch(pg2);
    await gotoRetry(pg2, BASE, { waitUntil: 'networkidle' });
    await waitFn(pg2, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await pg2.waitForTimeout(450);
    await pg2.click('#btn-continue');
    await waitFn(pg2, () => window.__DINO__.state === 'playing' && window.__DINO__.debug.snapshot().levelId === 'sky', null, 3500);
    await pg2.waitForTimeout(450);
    const g1 = await snap(pg2);
    const g1Hud = await pg2.evaluate(() => ({ featherCount: document.getElementById('hud-feather-count').textContent.trim(), complete: document.getElementById('hud-feather').classList.contains('is-complete') }));
    check(
      '3.0 脏数据容错：存档续玩时风之羽上限 3、生命/上限钳制到 5、金币不为负，已收集 3 枚风之羽显示 3/3 完成',
      g1.feathers === 3 && g1.feathersOnMap === 0 && g1.hp === 5 && g1.maxHp === 5 && g1.coins === 0 && g1.fruits === 1 && g1Hud.featherCount === '3/3' && g1Hud.complete === true,
      JSON.stringify({ feathers: g1.feathers, onMap: g1.feathersOnMap, hp: g1.hp, maxHp: g1.maxHp, coins: g1.coins, fruits: g1.fruits, hud: g1Hud })
    );
    await dctx.close();

    // 未知关卡容错：续玩存档 levelId 为不存在的关卡 → 安全回退第一章微光森林
    const badSave = {
      ...dirtyBase,
      run: {
        active: true, levelId: 'atlantis', checkpointIndex: 0, coins: 0, fruits: 0, hp: 5, maxHp: 5, time: 0,
        collected: [], defeated: [], crystals: [], feathers: 0, chestOpened: false, bossHp: 0, bossDefeated: false, damageTaken: 0, updatedAt: sNow,
      },
    };
    const bctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await bctx.addInitScript((v) => {
      try { if (!localStorage.getItem('dino-adventure-save-v1')) localStorage.setItem('dino-adventure-save-v1', JSON.stringify(v)); } catch {}
    }, badSave);
    const pg3 = await bctx.newPage();
    watch(pg3);
    await gotoRetry(pg3, BASE, { waitUntil: 'networkidle' });
    await waitFn(pg3, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await pg3.waitForTimeout(450);
    await pg3.click('#btn-continue');
    await waitFn(pg3, () => window.__DINO__.state === 'playing', null, 3500);
    await pg3.waitForTimeout(350);
    const g2 = await snap(pg3);
    check('4.0 未知关卡容错：续玩存档中 levelId 为不存在的关卡时安全回退到第一章微光森林', g2.levelId === 'forest' && g2.levelTheme === 'forest' && g2.feathers === 0, JSON.stringify({ id: g2.levelId, theme: g2.levelTheme }));
    await bctx.close();

    // 4.0 终章存档续玩：levelId='genesis' 合法，恢复寂静回廊检查点与进度
    const genRun = { active: true, levelId: 'genesis', checkpointIndex: 1, coins: 7, fruits: 1, hp: 4, maxHp: 6, time: 40, collected: ['genesis_coin_1', 'fruit_1'], defeated: ['echo_1'], crystals: [], feathers: 0, chestOpened: false, bossHp: 40, bossDefeated: false, damageTaken: 1, updatedAt: sNow };
    const gctx2 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await gctx2.addInitScript((v) => {
      try { if (!localStorage.getItem('dino-adventure-save-v1')) localStorage.setItem('dino-adventure-save-v1', JSON.stringify(v)); } catch {}
    }, { ...dirtyBase, run: genRun });
    const pg4 = await gctx2.newPage();
    watch(pg4);
    await gotoRetry(pg4, BASE, { waitUntil: 'networkidle' });
    await waitFn(pg4, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await pg4.waitForTimeout(450);
    await pg4.click('#btn-continue');
    await waitFn(pg4, () => window.__DINO__.state === 'playing' && window.__DINO__.debug.snapshot().levelId === 'genesis', null, 3500);
    await pg4.waitForTimeout(420);
    const g3 = await snap(pg4);
    check(
      '4.0 终章存档续玩：levelId=genesis 合法，恢复寂静回廊检查点、金币与已击败的残响之灵',
      g3.levelId === 'genesis' && g3.levelTheme === 'genesis' && g3.checkpointIndex === 1 && g3.coins === 7 && g3.fruits === 1 && g3.fruitsOnMap === 7 && g3.enemiesAlive.length === 9 && !g3.enemiesAlive.some((e) => e.id === 'echo_1') && g3.bossState === 'sleep' && Math.abs(g3.player.x - 1864) < 90,
      JSON.stringify({ id: g3.levelId, cp: g3.checkpointIndex, coins: g3.coins, fruits: g3.fruits, onMap: g3.fruitsOnMap, enemies: g3.enemiesAlive.length, x: g3.player.x })
    );
    await gctx2.close();
    await gctx.close();
  });

  // ================================================================ 8g. 4.0 终章「生命源境」、枯寂 · THE WITHERING 与伙伴同行
  await step('8g. 4.0 终章「生命源境」、枯寂与伙伴同行', async () => {
    // ---------- (A) 全新存档：终章入口保持锁定，点击只提示解锁条件；伙伴手册 4 位均未相遇
    const nctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const np = await nctx.newPage();
    watch(np);
    await gotoRetry(np, BASE, { waitUntil: 'networkidle' });
    await waitFn(np, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await np.evaluate(() => { const g = window.__DINO__; if (g && g.cinematic && g.cinematic.active) g.debug.skipCinematic(); });
    await np.waitForTimeout(420);
    const freshGen = await np.evaluate(() => ({
      cls: document.getElementById('btn-level-genesis').className,
      sub: document.getElementById('genesis-level-sub').textContent.trim(),
      lockHidden: document.getElementById('genesis-lock-tag').hidden,
      lockText: document.getElementById('genesis-lock-tag').textContent.trim(),
      newHidden: document.querySelector('#btn-level-genesis .tag-new')?.style.display === 'none',
    }));
    check(
      '4.0 全新存档首页：终章「生命源境」入口显示未解锁（LOCKED / 未解锁锁标），不显示 NEW',
      freshGen.cls.includes('is-locked') && !freshGen.cls.includes('is-cleared') && freshGen.sub === 'LOCKED' && freshGen.lockHidden === false && freshGen.lockText === '未解锁' && freshGen.newHidden === true,
      JSON.stringify(freshGen)
    );
    await np.click('#btn-level-genesis');
    await np.waitForTimeout(300);
    const freshClick = await np.evaluate(() => ({
      state: window.__DINO__.state,
      toast: document.getElementById('toast').textContent,
      advOpen: !document.getElementById('overlay-adventure').classList.contains('hidden'),
      title: document.getElementById('adv-title').textContent.trim(),
    }));
    check(
      '4.0 全新存档点击未解锁的终章入口：不进入关卡，提示「生命源境尚未解锁：通关苍穹之境后解锁」并打开世界地图',
      freshClick.state === 'menu' && freshClick.toast.includes('生命源境尚未解锁') && freshClick.toast.includes('通关苍穹之境后解锁') && freshClick.advOpen && freshClick.title === '世界地图',
      JSON.stringify(freshClick)
    );
    await np.click('.adv-tab[data-tab="companions"]');
    await np.waitForTimeout(280);
    const freshComp = await np.evaluate(() => ({
      title: document.getElementById('adv-title').textContent.trim(),
      summary: document.querySelector('.companions-summary')?.innerText.replace(/\s+/g, ' ').trim() || '',
      cards: Array.from(document.querySelectorAll('.companion-card')).map((c) => ({ id: c.dataset.companion, off: c.classList.contains('is-off'), joined: c.classList.contains('is-joined'), tag: c.querySelector('.companion-tag')?.textContent.trim() || '', text: c.innerText.replace(/\s+/g, ' ').trim() })),
    }));
    check(
      '4.0 全新存档伙伴手册：4 位伙伴均为「未相遇」（is-off），汇总 0 / 4，并展示各自同行助力（生命之叶 / 霜晶庇护 / 余烬援护 / 风之托举）',
      freshComp.title === '伙伴' && freshComp.cards.length === 4 && freshComp.cards.every((c) => c.off && !c.joined && c.tag === '未相遇') && freshComp.summary.includes('0 / 4') &&
      ['moss', 'frost', 'ember', 'aeri'].every((id) => freshComp.cards.some((c) => c.id === id)) &&
      ['苔苔', '霜霜', '焰焰', '云云'].every((n) => freshComp.cards.some((c) => c.text.includes(n))) &&
      ['生命之叶', '霜晶庇护', '余烬援护', '风之托举'].every((n) => freshComp.cards.some((c) => c.text.includes(n))),
      JSON.stringify({ title: freshComp.title, summary: freshComp.summary, cards: freshComp.cards.map((c) => [c.id, c.off, c.tag]) })
    );
    await nctx.close();

    // ---------- (B) 3.0 老存档（四章全通关，无 companions / endingSeen / levels.genesis 字段）→ 自动补齐 → 终章全流程
    const gNow = Date.now();
    const gBest = (score, time, fruits = 8) => ({ score, time, coins: 24, fruits, fruitTotal: 8, completedAt: gNow });
    const legacySave = {
      version: 1,
      settings: { sfx: 0.6, music: 0.3, muted: false },
      stats: { totalCoins: 420, wins: 4, runsStarted: 4 },
      completed: true,
      best: gBest(2400, 84),
      levels: {
        forest: { cleared: true, stars: 3, best: gBest(2400, 84) },
        ice: { cleared: true, stars: 3, best: gBest(2700, 100) },
        volcano: { cleared: true, stars: 3, best: gBest(3100, 160) },
        sky: { cleared: true, stars: 3, best: gBest(3500, 220) },
      },
      storySeen: true,
      openingSeen: true,
      wallet: 640,
      evo: 3,
      upgrades: { vitality: 1, dash: 1, breath: 1 },
      collection: { badges: ['first_clear', 'boss_slayer', 'world_traveler', 'volcano_clear', 'sky_clear', 'four_forces', 'all_companions'], enemies: ['slime', 'boss_moss', 'boss_frost', 'boss_lava', 'boss_sky'] },
      run: null,
    };
    const gctx3 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await gctx3.addInitScript((v) => {
      try { if (!localStorage.getItem('dino-adventure-save-v1')) localStorage.setItem('dino-adventure-save-v1', JSON.stringify(v)); } catch {}
    }, legacySave);
    const pg = await gctx3.newPage();
    watch(pg);
    await gotoRetry(pg, BASE, { waitUntil: 'networkidle' });
    await waitFn(pg, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await pg.waitForTimeout(460);

    const homeFull = await pg.evaluate(() => ({
      cls: document.getElementById('btn-level-genesis').className,
      sub: document.getElementById('genesis-level-sub').textContent.trim(),
      lockHidden: document.getElementById('genesis-lock-tag').hidden,
      newShown: document.querySelector('#btn-level-genesis .tag-new')?.style.display !== 'none',
      rec: document.getElementById('home-record').innerText.replace(/\s+/g, ' ').trim(),
      companions: (window.__DINO__.save.companions || []).slice(),
      party: (window.__DINO__.save.party || []).slice(),
      dialogSeen: (window.__DINO__.save.dialogSeen || []).slice(),
      endingSeen: Boolean(window.__DINO__.save.endingSeen),
      genesisRec: window.__DINO__.save.levels?.genesis,
      panelIn: (() => { const s = document.getElementById('stage').getBoundingClientRect(); const p = document.querySelector('.menu-panel').getBoundingClientRect(); return p.left >= s.left - 1 && p.right <= s.right + 1 && p.top >= s.top - 1 && p.bottom <= s.bottom + 1; })(),
    }));
    check(
      '5.0 4.0 及更早老存档兼容：缺少 companions / party / dialogSeen / endingSeen / levels.genesis 字段时启动即自动补齐（四位伙伴加入、出战队伍默认取最近加入的焰焰与云云、已收录对话为空、endingSeen=false、终章记录 cleared=false）',
      homeFull.companions.length === 4 && ['moss', 'frost', 'ember', 'aeri'].every((id) => homeFull.companions.includes(id)) && homeFull.party.length === 2 && homeFull.party[0] === 'ember' && homeFull.party[1] === 'aeri' && Array.isArray(homeFull.dialogSeen) && homeFull.dialogSeen.length === 0 && homeFull.endingSeen === false && homeFull.genesisRec?.cleared === false && homeFull.genesisRec?.best === null,
      JSON.stringify({ companions: homeFull.companions, party: homeFull.party, dialogSeen: homeFull.dialogSeen, endingSeen: homeFull.endingSeen, genesis: homeFull.genesisRec })
    );
    check(
      '4.0 四章通关后首页终章入口解锁（GENESIS / 无锁标 / 显示 NEW），四章纪录与终章入口完整落在舞台内',
      !homeFull.cls.includes('is-locked') && !homeFull.cls.includes('is-cleared') && homeFull.sub === 'GENESIS' && homeFull.lockHidden === true && homeFull.newShown === true && homeFull.panelIn && homeFull.rec.includes('苍穹之境 最佳 3500 分'),
      JSON.stringify({ cls: homeFull.cls, sub: homeFull.sub, lockHidden: homeFull.lockHidden, newShown: homeFull.newShown, panelIn: homeFull.panelIn })
    );

    // 世界地图 + 伙伴手册 + 关卡选择
    await pg.click('#btn-map');
    await pg.waitForSelector('#overlay-adventure', { state: 'visible' });
    await pg.waitForTimeout(280);
    const advTabs = await pg.evaluate(() => Array.from(document.querySelectorAll('.adv-tab')).map((t) => t.dataset.tab));
    const mapFull = await pg.evaluate(() => ({
      title: document.getElementById('adv-title').textContent.trim(),
      nodes: Array.from(document.querySelectorAll('.world-node')).map((n) => ({ w: n.dataset.world, cls: n.className, text: n.innerText.replace(/\s+/g, ' ').trim() })),
      foot: document.querySelector('.adv-foot')?.innerText.replace(/\s+/g, ' ').trim() || '',
    }));
    const mf = Object.fromEntries(mapFull.nodes.map((n) => [n.w, n]));
    check(
      '5.0 世界地图新增「故事」页签（共 6 个页签：世界地图 / 关卡选择 / 进化 / 收藏 / 伙伴 / 故事），四章通关后终章「生命源境」为当前目标（is-open / 当前目标 / 点击出发）',
      advTabs.length === 6 && advTabs.includes('companions') && advTabs.includes('story') && mapFull.title === '世界地图' && mapFull.nodes.length === 5 &&
      ['forest', 'ice', 'volcano', 'sky'].every((id) => mf[id]?.cls.includes('is-cleared')) &&
      mf.genesis?.cls.includes('is-open') && mf.genesis?.text.includes('当前目标') && mf.genesis?.text.includes('点击出发') &&
      mapFull.foot.includes('枯寂') && mapFull.foot.includes('归寂 EON') && mapFull.foot.includes('伙伴'),
      JSON.stringify({ tabs: advTabs, genesis: mf.genesis?.cls, foot: mapFull.foot })
    );
    await pg.click('.adv-tab[data-tab="companions"]');
    await pg.waitForTimeout(320);
    const advComp = await pg.evaluate(() => {
      const s = document.getElementById('stage').getBoundingClientRect();
      const body = document.getElementById('adv-body');
      const br = body.getBoundingClientRect();
      const g = document.querySelector('.companions-grid').getBoundingClientRect();
      return {
        bodyScrollable: body.scrollHeight > body.clientHeight,
        gridW: g.left >= s.left - 1 && g.right <= s.right + 1 && br.left <= g.left + 1 && g.right <= br.right + 1,
        kicker: document.getElementById('adv-kicker')?.textContent.trim() || '',
        title: document.getElementById('adv-title').textContent.trim(),
        activeTab: document.querySelector('.adv-tab.is-active')?.dataset.tab || '',
        summary: document.querySelector('.companions-summary')?.innerText.replace(/\s+/g, ' ').trim() || '',
        foot: document.querySelector('#overlay-adventure .adv-foot')?.innerText.replace(/\s+/g, ' ').trim() || '',
        gridIn: g.left >= s.left - 1 && g.right <= s.right + 1 && g.top >= s.top - 1 && g.bottom <= s.bottom + 1,
        cards: Array.from(document.querySelectorAll('.companion-card')).map((c) => ({ id: c.dataset.companion, cls: c.className, tag: c.querySelector('.companion-tag')?.textContent.trim() || '', aid: c.querySelector('.companion-aid')?.innerText.replace(/\s+/g, ' ').trim() || '', join: c.querySelector('.companion-join')?.textContent.trim() || '', story: c.querySelector('.companion-story')?.textContent.trim() || '', quote: c.querySelector('.companion-quote')?.textContent.trim() || '', partyAttr: c.dataset.party || '', btn: c.querySelector('.companion-party-btn')?.textContent.trim() || '', text: c.innerText.replace(/\s+/g, ' ').trim() })),
      };
    });
    await shot(pg, '65-adv-companions.png');
    const compCard = Object.fromEntries(advComp.cards.map((c) => [c.id, c]));
    check(
      '5.0 伙伴手册：标题「伙伴 / COMPANIONS」，4 位伙伴全部已相遇，汇总 4 / 4 · 同行 2 / 2（焰焰、云云），展示小传与口头禅；焰焰 / 云云为「同行中」、苔苔 / 霜霜为「待命」，各自展示同行助力与冷却（生命之叶 24 秒 / 霜晶庇护 20 秒 / 余烬援护 10 秒 / 风之托举 常驻）',
      advComp.kicker === 'COMPANIONS' && advComp.title === '伙伴' && advComp.activeTab === 'companions' && advComp.summary.includes('4 / 4') && advComp.summary.includes('同行 2 / 2') && advComp.summary.includes('焰焰、云云') && advComp.gridW && advComp.bodyScrollable &&
      advComp.cards.length === 4 && ['moss', 'frost', 'ember', 'aeri'].every((id) => compCard[id]?.cls.includes('is-joined') && compCard[id]?.join.includes('已加入队伍')) &&
      compCard.moss?.cls.includes('is-resting') && compCard.moss?.tag === '待命' && compCard.moss?.partyAttr === 'false' && compCard.moss?.btn === '邀请同行' &&
      compCard.frost?.cls.includes('is-resting') && compCard.frost?.tag === '待命' && compCard.frost?.partyAttr === 'false' && compCard.frost?.btn === '邀请同行' &&
      compCard.ember?.cls.includes('is-party') && compCard.ember?.tag === '同行中' && compCard.ember?.partyAttr === 'true' && compCard.ember?.btn === '同行中 · 点此回营火' &&
      compCard.aeri?.cls.includes('is-party') && compCard.aeri?.tag === '同行中' && compCard.aeri?.partyAttr === 'true' && compCard.aeri?.btn === '同行中 · 点此回营火' &&
      compCard.moss?.aid.includes('生命之叶') && compCard.moss?.aid.includes('冷却 24 秒') && compCard.frost?.aid.includes('霜晶庇护') && compCard.frost?.aid.includes('冷却 20 秒') &&
      compCard.ember?.aid.includes('余烬援护') && compCard.ember?.aid.includes('冷却 10 秒') && compCard.aeri?.aid.includes('风之托举') && compCard.aeri?.aid.includes('常驻') &&
      ['moss', 'frost', 'ember', 'aeri'].every((id) => compCard[id]?.story.length > 30 && compCard[id]?.quote.startsWith('“') && compCard[id]?.quote.endsWith('”')) &&
      advComp.cards.every((c) => ['苔苔', '霜霜', '焰焰', '云云'].includes(c.text.split(' ')[0])) && advComp.foot.includes('三段跳') && advComp.foot.includes('故事'),
      JSON.stringify({ title: advComp.title, summary: advComp.summary, cards: advComp.cards.map((c) => [c.id, c.tag, c.btn, c.partyAttr]), gridW: advComp.gridW, scrollable: advComp.bodyScrollable })
    );
    await pg.click('.adv-tab[data-tab="levels"]');
    await pg.waitForTimeout(260);
    const levelsFull = await pg.evaluate(() => ({
      cards: Array.from(document.querySelectorAll('.level-card')).map((c) => ({ level: c.dataset.level || c.dataset.world, cls: c.className, btn: c.querySelector('.btn-level-enter')?.textContent.trim(), text: c.innerText.replace(/\s+/g, ' ').trim() })),
    }));
    const lf = Object.fromEntries(levelsFull.cards.map((c) => [c.level, c]));
    check(
      '5.0 关卡选择：终章「生命源境」卡可挑战（is-open / 可挑战 / 进入关卡），显示 5-1、06:00 限时与枯寂 · THE WITHERING',
      levelsFull.cards.length === 5 && lf.genesis?.cls.includes('is-open') && lf.genesis?.btn === '进入关卡' && lf.genesis?.text.includes('可挑战') && lf.genesis?.text.includes('06:00') && lf.genesis?.text.includes('枯寂') && lf.genesis?.text.includes('THE WITHERING') && lf.genesis?.text.includes('5-1'),
      JSON.stringify({ n: levelsFull.cards.length, genesis: lf.genesis && { cls: lf.genesis.cls, btn: lf.genesis.btn } })
    );

    // 关闭手册，从首页终章入口进入关卡
    await pg.keyboard.press('Escape');
    await pg.waitForSelector('#overlay-adventure', { state: 'hidden' });
    await pg.click('#btn-level-genesis');
    await waitFn(pg, () => window.__DINO__.state === 'playing' && window.__DINO__.debug.snapshot().levelId === 'genesis', null, 4000);
    await pg.waitForTimeout(460);
    // 6.0：踏入终章时的旁白 / 同行对话会让世界进入「对话阶段」（敌人与枯寂停手）；本段验证终章机制与 Boss 战，先走完对话
    await pg.evaluate(() => window.__DINO__.debug.flushDialog());
    const g0 = await snap(pg);
    const gHud = await pg.evaluate(() => ({
      level: document.getElementById('hud-zone-level').textContent.trim(),
      zone: document.getElementById('hud-zone-name').textContent.trim(),
      bossBarHidden: document.getElementById('boss-bar').classList.contains('hidden'),
    }));
    check(
      '4.0 终章「生命源境」开局：genesis 主题、宽度 5600、首区「寂静回廊」、满状态（生命 6 / 上限 6）、8 颗星星果实',
      g0.levelId === 'genesis' && g0.levelTheme === 'genesis' && g0.worldWidth === 5600 && g0.zoneName === '寂静回廊' && g0.zoneIndex === 0 && g0.hp === 6 && g0.maxHp === 6 && g0.fruits === 0 && g0.fruitsOnMap === 8 && g0.fruitsOnMap === g0.fruitTotal && g0.checkpointIndex === 0,
      JSON.stringify({ id: g0.levelId, theme: g0.levelTheme, w: g0.worldWidth, zone: g0.zoneName, hp: g0.hp, maxHp: g0.maxHp, fruits: g0.fruitsOnMap })
    );
    check(
      '5.0 终章开局：枯寂 · THE WITHERING 沉睡（40 生命，血条隐藏）、出战伙伴为最近加入的焰焰与云云（2 / 2，不再四只同屏）、与云云同行三段跳生效，关卡共 10 个敌人（2 苔藓史莱姆 + 7 残响之灵 + 枯寂）',
      g0.bossState === 'sleep' && g0.bossVariant === 'eon' && g0.bossHp === 40 && g0.bossAwake === false && g0.bossDefeated === false &&
      g0.companions.length === 2 && g0.companions[0] === 'ember' && g0.companions[1] === 'aeri' && g0.companionOwned.length === 4 && g0.partyOwned.length === 2 && g0.maxJumps === 3 &&
      g0.enemiesAlive.length === 10 && g0.enemiesAlive.filter((e) => e.type === 'echo').length === 7 && g0.enemiesAlive.filter((e) => e.type === 'slime').length === 2 && g0.enemiesAlive.filter((e) => e.type === 'boss').length === 1 &&
      gHud.level === '生命源境' && gHud.zone === '寂静回廊' && gHud.bossBarHidden === true,
      JSON.stringify({ boss: g0.bossState, hp: g0.bossHp, companions: g0.companions, maxJumps: g0.maxJumps, enemies: g0.enemiesAlive.length, hud: gHud })
    );
    await shot(pg, '64-genesis-start.png');

    // 区域推进：寂静回廊 → 回响之径（点亮检查点 1）
    await tp(pg, 2000);
    await pg.waitForTimeout(380);
    const gRegion1 = await snap(pg);
    check(
      '4.0 终章区域推进：抵达「回响之径」后点亮检查点 1，区域编号与名称同步更新',
      gRegion1.zoneIndex === 1 && gRegion1.zoneName === '回响之径' && gRegion1.checkpointIndex === 1,
      JSON.stringify({ zoneIndex: gRegion1.zoneIndex, zone: gRegion1.zoneName, cp: gRegion1.checkpointIndex })
    );

    // 回响之径根须台上的隐藏宝箱
    await tp(pg, 2680, 300);
    await pg.waitForTimeout(560);
    const gChest = await snap(pg);
    check(
      '4.0 终章隐藏宝箱：回响之径根须台上的宝箱可开启（chestOpened=true）并增加金币',
      gChest.chestOpened === true && gChest.coins >= 8 && gChest.state === 'playing',
      JSON.stringify({ chestOpened: gChest.chestOpened, coins: gChest.coins, x: Math.round(gChest.player.x), y: Math.round(gChest.player.y) })
    );

    // 残响之灵图鉴
    const echoKill = await pg.evaluate(() => {
      const d = window.__DINO__.debug;
      const ok = d.hurtEnemy('echo_1', 99);
      const s = d.snapshot();
      return { ok, codex: s.codex, echoes: s.enemiesAlive.filter((e) => e.type === 'echo').length, alive: s.enemiesAlive.length };
    });
    check(
      '4.0 残响之灵图鉴：击败残响之灵后图鉴收录 echo，场上残响之灵与敌人总数相应减少',
      echoKill.ok === true && echoKill.codex.includes('echo') && echoKill.echoes === 6 && echoKill.alive === 9,
      JSON.stringify(echoKill)
    );

    // 伙伴助力：苔苔「生命之叶」/ 霜霜「霜晶庇护」/ 焰焰「余烬援护」（5.0 起只有出战伙伴会给予助力，先按组切换出战队伍）
    const aidParty = await pg.evaluate(() => {
      const d = window.__DINO__.debug;
      const first = d.setParty(['moss', 'frost']);
      return { first };
    });
    check(
      '5.0 伙伴助力只来自出战伙伴：切换出战为苔苔 + 霜霜后 activeCompanions 为 moss / frost（最多 2 位）',
      aidParty.first.length === 2 && aidParty.first.includes('moss') && aidParty.first.includes('frost'),
      JSON.stringify(aidParty)
    );
    const aidHeal = await pg.evaluate(() => {
      const g = window.__DINO__;
      const d = g.debug;
      d.setHp(3);
      d.setCompanionTimer('moss', 0);
      d.companionTick(0.12);
      const s = d.snapshot();
      return { hp: s.hp, ev: s.eonEvents, timer: s.companionTimer.moss, companions: s.companions };
    });
    check(
      '4.0 伙伴助力·苔苔「生命之叶」：生命未满时恢复 1 点生命（3 → 4）并进入 24 秒冷却',
      aidHeal.hp === 4 && aidHeal.ev.includes('aid:moss') && aidHeal.timer > 20 && aidHeal.timer <= 24,
      JSON.stringify({ hp: aidHeal.hp, ev: aidHeal.ev.slice(-4), timer: aidHeal.timer })
    );
    const aidShield = await pg.evaluate(() => {
      const g = window.__DINO__;
      const d = g.debug;
      d.clearInvuln();
      d.setCompanionTimer('frost', 0);
      d.companionTick(0.12);
      const s = d.snapshot();
      return { shield: g.dino.shieldTimer, ev: s.eonEvents, timer: s.companionTimer.frost };
    });
    check(
      '4.0 伙伴助力·霜霜「霜晶庇护」：为豆豆披上约 1.2 秒护盾并进入 20 秒冷却',
      aidShield.shield > 0.9 && aidShield.shield <= 1.2 && aidShield.ev.includes('aid:frost') && aidShield.timer > 16 && aidShield.timer <= 20,
      JSON.stringify(aidShield)
    );
    const emberAid = await pg.evaluate(async () => {
      const g = window.__DINO__;
      const d = g.debug;
      d.setParty(['ember', 'aeri']);
      d.teleport(1100);
      await new Promise((r) => setTimeout(r, 220));
      const sumHp = () => g.level.enemies.filter((e) => e.alive && e.type !== 'boss').reduce((a, e) => a + e.hp, 0);
      const before = sumHp();
      d.setCompanionTimer('ember', 0);
      d.companionTick(0.12);
      const s1 = d.snapshot();
      await new Promise((r) => setTimeout(r, 1600));
      const s2 = d.snapshot();
      return { before, after: sumHp(), boltFired: s1.companionBolts, ev: s2.eonEvents.slice(-8), timer: s2.companionTimer.ember, hp: s2.hp };
    });
    check(
      '4.0 伙伴助力·焰焰「余烬援护」：向最近敌人射出追踪余烬弹并造成 1 点伤害，随后进入 10 秒冷却',
      emberAid.boltFired >= 1 && emberAid.ev.includes('aid:ember') && emberAid.after === emberAid.before - 1 && emberAid.timer > 5 && emberAid.timer <= 10,
      JSON.stringify(emberAid)
    );

    // 进入源核之心竞技场：枯寂苏醒；测试期间保持满血，避免被弹幕意外击倒
    await pg.evaluate(() => {
      window.__genKeepAlive = window.setInterval(() => {
        try { const g = window.__DINO__; if (g && g.state === 'playing' && g.levelId === 'genesis') g.debug.setHp(g.maxHp); } catch {}
      }, 180);
    });
    // 先停在回响之径尽头点亮检查点 2（避免检查点提示覆盖 Boss 苏醒提示），再踏入源核之心竞技场
    await tp(pg, 3860);
    await pg.waitForTimeout(380);
    await tp(pg, 4300, 254);
    await waitFn(pg, () => window.__DINO__.debug.snapshot().bossAwake === true, null, 4000);
    await pg.waitForTimeout(260);
    const boss0 = await snap(pg);
    const bossHud = await pg.evaluate(() => ({
      barHidden: document.getElementById('boss-bar').classList.contains('hidden'),
      name: document.getElementById('boss-name').textContent.trim(),
      hpText: document.getElementById('boss-hp-text').textContent.trim(),
      toast: document.getElementById('toast').textContent,
    }));
    check(
      '5.0 踏入源核之心竞技场：区域切换为「源核之心」，枯寂 · THE WITHERING 苏醒（40 生命，Boss 血条与名称显示）并提示看准四招前摇',
      boss0.zoneIndex === 2 && boss0.zoneName === '源核之心' && boss0.bossAwake === true && boss0.bossState === 'active' && boss0.bossVariant === 'eon' && boss0.bossHp === 40 &&
      bossHud.barHidden === false && bossHud.name === '枯寂 · THE WITHERING' && bossHud.hpText === '40 / 40' &&
      bossHud.toast.includes('枯寂苏醒了') && bossHud.toast.includes('归寂坠击') && bossHud.toast.includes('归寂回响') && bossHud.toast.includes('归寂横扫') && bossHud.toast.includes('侵蚀领域'),
      JSON.stringify({ zone: boss0.zoneName, bossHp: boss0.bossHp, hud: bossHud })
    );
    // 5.0 守护者的心声：踏入竞技场时枯寂「初醒」对话与区域见闻一起入队，立即播完后收录
    const bossWakeDlg = await pg.evaluate(() => {
      const g = window.__DINO__;
      const before = g.debug.snapshot();
      const flushed = g.debug.flushDialog();
      const after = g.debug.snapshot();
      return { active: before.dialog?.id || '', queued: before.dialogQueued, flushed, seen: after.dialogSeen, ann: after.bossPhase2Announced };
    });
    check(
      '5.0 枯寂「初醒」：踏入源核之心时 boss_eon_intro 与区域见闻 lore_genesis_core 入队并收录（枯寂是四力失衡后自然产生的回声，不是敌人）',
      (bossWakeDlg.flushed.includes('boss_eon_intro') || bossWakeDlg.seen.includes('boss_eon_intro')) && bossWakeDlg.seen.includes('boss_eon_intro') && bossWakeDlg.seen.includes('lore_genesis_core') && bossWakeDlg.ann === false,
      JSON.stringify({ active: bossWakeDlg.active, queued: bossWakeDlg.queued, flushed: bossWakeDlg.flushed, seenN: bossWakeDlg.seen.length })
    );

    // 一阶段：等待「归寂坠击 → 归寂回响」完整施放（前摇 → 俯冲 → 落地冲击波；扇形残响弹）
    const burstInfo = await pg.evaluate(() => new Promise((resolve) => {
      const g = window.__DINO__;
      const start = performance.now();
      const tick = () => {
        const s = g.debug.snapshot();
        if (s.eonEvents.includes('burst')) {
          resolve({ kinds: s.enemyProjectileKinds, ev: s.eonEvents.slice(0, 18), state: s.state, bossHp: s.bossHp });
          return;
        }
        if (performance.now() - start > 10000) { resolve({ kinds: [], ev: s.eonEvents.slice(0, 18), state: s.state, bossHp: s.bossHp, timeout: true }); return; }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }));
    await shot(pg, '66-genesis-boss.png');
    check(
      '4.0 枯寂一阶段招式：归寂坠击（前摇 → 俯冲 → 落地冲击波）与归寂回响（扇形残响弹）依次施放，弹幕类型为 eon',
      ['telegraph:slam', 'dive', 'slam', 'telegraph:burst', 'burst'].every((e) => burstInfo.ev.includes(e)) && burstInfo.kinds.includes('eon') && burstInfo.state === 'playing',
      JSON.stringify({ ev: burstInfo.ev, kinds: burstInfo.kinds })
    );

    // 二阶段：生命降到一半（40 → 20）
    await pg.evaluate(() => { const d = window.__DINO__.debug; d.setHp(6); d.clearInvuln(); d.hurtBoss(20); });
    await pg.waitForTimeout(260);
    const p2s = await snap(pg);
    const boss2 = p2s.enemiesAlive.find((e) => e.id === 'boss');
    check(
      '4.0 枯寂二阶段：生命降至一半（≤ 20 / 40）后进入 phase2',
      p2s.bossHp <= 20 && p2s.bossHp >= 18 && boss2?.phase2 === true && p2s.bossState === 'active' && p2s.state === 'playing',
      JSON.stringify({ bossHp: p2s.bossHp, phase2: boss2?.phase2, state: p2s.state })
    );
    const p2Dlg = await pg.evaluate(() => {
      const g = window.__DINO__;
      const before = g.debug.snapshot();
      const flushed = g.debug.flushDialog();
      const after = g.debug.snapshot();
      return { ann: before.bossPhase2Announced, active: before.dialog?.id || '', queued: before.dialogQueued, flushed, seen: after.dialogSeen };
    });
    check(
      '5.0 枯寂「执念」与伙伴鼓励：进入二阶段时 boss_eon_phase2 入队收录，出战的焰焰与云云各说一句鼓励（cheer_eon_ember / cheer_eon_aeri，不重复收录；未出战的苔苔与霜霜不说话）',
      p2Dlg.ann === true && p2Dlg.flushed.includes('boss_eon_phase2') && p2Dlg.seen.includes('boss_eon_phase2') &&
      p2Dlg.flushed.includes('cheer_eon_ember') && p2Dlg.flushed.includes('cheer_eon_aeri') &&
      !p2Dlg.seen.includes('cheer_eon_ember') && !p2Dlg.seen.includes('cheer_eon_aeri') && !p2Dlg.seen.includes('cheer_eon_moss') && !p2Dlg.seen.includes('cheer_eon_frost') && !p2Dlg.flushed.includes('cheer_eon_moss'),
      JSON.stringify({ ann: p2Dlg.ann, active: p2Dlg.active, queued: p2Dlg.queued, flushed: p2Dlg.flushed, hasPhase2: p2Dlg.seen.includes('boss_eon_phase2') })
    );

    // 二阶段持续作战：等待「侵蚀领域」施放（场地出现侵蚀预警圈）
    const fieldInfo = await pg.evaluate(() => new Promise((resolve) => {
      const g = window.__DINO__;
      const start = performance.now();
      let sawTelegraph = false;
      const tick = () => {
        const s = g.debug.snapshot();
        if (s.eonEvents.includes('telegraph:field')) sawTelegraph = true;
        if (sawTelegraph && s.eonEvents.includes('field')) {
          resolve({ ev: s.eonEvents.slice(-20), erosions: s.erosions, state: s.state, bossHp: s.bossHp, kinds: s.enemyProjectileKinds });
          return;
        }
        if (performance.now() - start > 16000) { resolve({ ev: s.eonEvents.slice(-20), erosions: s.erosions, state: s.state, bossHp: s.bossHp, kinds: s.enemyProjectileKinds, timeout: true }); return; }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }));
    await shot(pg, '67-genesis-phase2-field.png');
    check(
      '4.0 枯寂二阶段「侵蚀领域」：前摇提示后在豆豆脚下与场地两侧降下侵蚀预警圈（warn），时段内持续作战未中断',
      fieldInfo.ev.includes('telegraph:field') && fieldInfo.ev.includes('field') && fieldInfo.erosions.length >= 3 && fieldInfo.erosions.every((e) => e.state === 'warn' || e.state === 'active') && fieldInfo.state === 'playing' && !fieldInfo.timeout,
      JSON.stringify({ n: fieldInfo.erosions.length, e: fieldInfo.erosions.map((x) => [x.x, x.state]), ev: fieldInfo.ev.slice(-12) })
    );

    // 侵蚀领域时序（用 3 个确定性预警圈验证 warn → active → done，并验证站在柱内只受伤一次）
    const ero = await pg.evaluate(() => {
      const g = window.__DINO__;
      const d = g.debug;
      d.setHp(6);
      d.clearInvuln();
      g.level.erosions = [];
      const base = g.dino.centerX;
      g.spawnErosion(base);
      g.spawnErosion(base - 150);
      g.spawnErosion(base + 150);
      const s0 = d.snapshot();
      d.erosionTick(0.4);
      const sWarn = d.snapshot();
      d.erosionTick(0.4);
      const sActive = d.snapshot();
      d.erosionTick(1.05);
      const sDone = d.snapshot();
      // 地面上的豆豆站在侵蚀柱内：喷发时受到 1 点伤害，且同一根柱子只命中一次
      d.teleport(4300);
      g.level.erosions = [];
      g.spawnErosion(g.dino.centerX);
      d.setHp(6);
      d.clearInvuln();
      d.erosionTick(0.5);
      d.erosionTick(0.3);
      const sHit = d.snapshot();
      d.erosionTick(0.12);
      const sHit2 = d.snapshot();
      return {
        n0: s0.erosions.length, st0: s0.erosions.map((e) => e.state),
        warn: sWarn.erosions.map((e) => e.state), active: sActive.erosions.map((e) => e.state),
        doneLeft: sDone.erosions.length, state: sDone.state,
        hitHp: sHit.hp, hitFlag: sHit.erosions.map((e) => e.hit), afterHp: sHit2.hp, afterHitFlag: sHit2.erosions.map((e) => e.hit), state2: sHit2.state,
      };
    });
    check(
      '4.0 侵蚀领域时序：预警 0.72 秒内保持 warn，随后侵蚀柱全部转为 active 喷发，持续约 0.9 秒后消散并从场上移除；站在柱内受到 1 点伤害且同一根柱子只命中一次',
      ero.n0 === 3 && ero.st0.every((st) => st === 'warn') && ero.warn.length === 3 && ero.warn.every((st) => st === 'warn') && ero.active.length === 3 && ero.active.every((st) => st === 'active') && ero.doneLeft === 0 && ero.state === 'playing' &&
      ero.hitHp === 5 && ero.hitFlag.length === 1 && ero.hitFlag[0] === true && ero.afterHp === 5 && ero.afterHitFlag[0] === true && ero.state2 === 'playing',
      JSON.stringify(ero)
    );

    // 未击败枯寂前：归寂屏障挡住去路
    await tp(pg, 4900);
    await pg.waitForTimeout(420);
    const barr = await pg.evaluate(() => ({ open: window.__DINO__.debug.snapshot().barrierOpen, gateOpen: window.__DINO__.debug.snapshot().gateOpen, toast: document.getElementById('toast').textContent, state: window.__DINO__.state, x: Math.round(window.__DINO__.dino.x) }));
    check(
      '5.0 归寂屏障：枯寂平息前挡住去路（位置被挡回），提示「归寂屏障挡住了去路，先让生命源核前的枯寂平息下来！」，大门未开启',
      barr.open === false && barr.gateOpen === false && barr.toast.includes('归寂屏障挡住了去路') && barr.toast.includes('枯寂') && barr.state === 'playing' && barr.x <= 4844,
      JSON.stringify(barr)
    );

    // 击败枯寂：屏障解除、新生之门开启、图鉴收录 boss_eon、生命 +1
    const killInfo = await pg.evaluate(() => {
      const g = window.__DINO__;
      clearInterval(window.__genKeepAlive);
      const d = g.debug;
      d.setHp(4);
      d.clearInvuln();
      d.hurtBoss(999);
      const s = d.snapshot();
      return { hpAfter: s.hp, maxHp: s.maxHp, bossDefeated: s.bossDefeated, barrierOpen: s.barrierOpen, gateOpen: s.gateOpen, codex: s.codex, state: s.state };
    });
    await pg.waitForTimeout(380);
    const deadToast = await text(pg, '#toast');
    const gDead = await snap(pg);
    check(
      '5.0 让枯寂平息：Boss 散去、归寂屏障消散、新生之门开启、图鉴收录 boss_eon（枯寂 · THE WITHERING），生命 +1（4 → 5），提示向右穿过新生之门',
      killInfo.bossDefeated === true && killInfo.barrierOpen === true && killInfo.gateOpen === true && killInfo.codex.includes('boss_eon') && killInfo.hpAfter === 5 && killInfo.state === 'playing' &&
      gDead.bossDefeated === true && gDead.barrierOpen === true && gDead.gateOpen === true && gDead.codex.includes('boss_eon') && gDead.state === 'playing' &&
      deadToast.includes('枯寂散去了') && deadToast.includes('归寂屏障消散') && deadToast.includes('新生之门'),
      JSON.stringify({ killInfo, deadToast, gDead: { d: gDead.bossDefeated, b: gDead.barrierOpen, g: gDead.gateOpen, state: gDead.state } })
    );
    const outroDlg = await pg.evaluate(() => {
      const g = window.__DINO__;
      const before = g.debug.snapshot();
      const flushed = g.debug.flushDialog();
      const after = g.debug.snapshot();
      return { active: before.dialog?.id || '', queued: before.dialogQueued, flushed, seen: after.dialogSeen };
    });
    check(
      '5.0 枯寂「退回循环」：平息后对话 boss_eon_outro 入队收录（「……四力……又连上了……那我……也该……回去了……」），连同初醒与执念三段齐备',
      (outroDlg.flushed.includes('boss_eon_outro') || outroDlg.seen.includes('boss_eon_outro')) && outroDlg.seen.includes('boss_eon_outro') && outroDlg.seen.includes('boss_eon_intro') && outroDlg.seen.includes('boss_eon_phase2'),
      JSON.stringify({ active: outroDlg.active, queued: outroDlg.queued, flushed: outroDlg.flushed, seenN: outroDlg.seen.length })
    );
    await shot(pg, '68-genesis-barrier-open.png');

    // 安装结算界面抓取器（结局画面会在 520ms 后覆盖结算界面）
    await pg.evaluate(() => {
      window.__genResultUi = null;
      const grab = () => {
        const ov = document.getElementById('overlay-result');
        const g = window.__DINO__;
        if (g && g.state === 'result' && ov && !ov.classList.contains('hidden') && !window.__genResultUi) {
          window.__genResultUi = {
            kicker: document.getElementById('result-kicker')?.textContent.trim() || '',
            title: document.getElementById('result-title')?.textContent.trim() || '',
            desc: document.getElementById('result-desc')?.textContent.trim() || '',
            unlock: document.getElementById('result-unlock')?.innerText.replace(/\s+/g, ' ').trim() || '',
            score: document.getElementById('result-score')?.innerText.replace(/\s+/g, ' ').trim() || '',
            stats: document.getElementById('result-stats')?.innerText.replace(/\s+/g, ' ').trim() || '',
            starsOn: document.querySelectorAll('#result-stars .star.is-on').length,
            detail: document.querySelector('#result-stars .stars-detail')?.innerText.replace(/\s+/g, ' ').trim() || '',
            nextHidden: document.getElementById('btn-result-next').classList.contains('hidden'),
            finale: document.getElementById('result-panel').classList.contains('is-finale'),
            panelIn: (() => { const s = document.getElementById('stage').getBoundingClientRect(); const p = document.getElementById('result-panel').getBoundingClientRect(); return p.left >= s.left - 1 && p.right <= s.right + 1 && p.top >= s.top - 1 && p.bottom <= s.bottom + 1; })(),
          };
          return;
        }
        requestAnimationFrame(grab);
      };
      requestAnimationFrame(grab);
    });

    // 穿过新生之门 → 终章通关结算 → 结局画面
    const walletBeforeGen = gDead.wallet;
    await pg.evaluate(() => window.__DINO__.debug.setPlayerPosition(5505));
    await waitFn(pg, () => window.__DINO__.state === 'result', null, 8000);
    await pg.waitForTimeout(120);
    const gEnd = await snap(pg);
    const genRes = gEnd.lastResult || {};
    await waitFn(pg, () => !document.getElementById('overlay-ending').classList.contains('hidden'), null, 4000);
    await pg.waitForTimeout(260);
    // 结局默认焦点由 showEnding 的 30ms 定时器落焦；机器负载高时可能晚于 260ms，先等焦点落定再断言
    await waitFn(pg, () => document.activeElement?.id === 'btn-ending-home', null, 2000).catch(() => {});
    const endingInfo = await pg.evaluate(() => {
      const g = window.__DINO__;
      const ov = document.getElementById('overlay-ending');
      const st = document.getElementById('stage').getBoundingClientRect();
      const p = document.querySelector('.panel-ending').getBoundingClientRect();
      return {
        visible: !ov.classList.contains('hidden'),
        resultHidden: document.getElementById('overlay-result').classList.contains('hidden'),
        screen: document.getElementById('stage').dataset.screen,
        kicker: ov.querySelector('.ending-kicker')?.textContent.trim() || '',
        title: document.getElementById('ending-title')?.textContent.trim() || '',
        en: ov.querySelector('.ending-en')?.textContent.trim() || '',
        texts: Array.from(ov.querySelectorAll('.ending-text')).map((el) => el.textContent.trim()),
        now: ov.querySelector('.ending-now')?.textContent.trim() || '',
        chips: Array.from(ov.querySelectorAll('.ending-companion')).map((c) => ({ cls: c.className, text: c.innerText.replace(/\s+/g, ' ').trim() })),
        epilogue: Array.from(ov.querySelectorAll('.ending-epilogue-item')).map((it) => { const r = it.getBoundingClientRect(); return { id: it.dataset.companion || '', text: it.innerText.replace(/\s+/g, ' ').trim(), inPanel: r.top >= p.top - 1 && r.bottom <= p.bottom + 1 && r.left >= p.left - 1 && r.right <= p.right + 1 }; }),
        finalLine: ov.querySelector('.ending-final')?.textContent.trim() || '',
        epiInPanel: (() => { const e = ov.querySelector('.ending-epilogue'); if (!e) return false; const r = e.getBoundingClientRect(); return r.top >= p.top - 1 && r.bottom <= p.bottom + 1 && r.left >= p.left - 1 && r.right <= p.right + 1; })(),
        btns: Array.from(ov.querySelectorAll('.panel-actions .btn')).map((b) => ({ id: b.id, text: b.innerText.replace(/\s+/g, ' ').trim() })),
        panelIn: p.left >= st.left - 1 && p.right <= st.right + 1 && p.top >= st.top - 1 && p.bottom <= st.bottom + 1,
        endingSeen: Boolean(g.save.endingSeen),
        state: g.state,
        focus: document.activeElement?.id || '',
      };
    });
    // 等结局淡入（endingFade 0.8s）与面板入场（endingPanelIn 0.9s）动画结束再截图，归档图呈现最终观感（不影响上面的断言）
    await pg.waitForTimeout(950);
    await shot(pg, '69-genesis-ending.png');
    const resUi = await pg.evaluate(() => window.__genResultUi);
    const walletAfterGen = gEnd.wallet;
    const genStarsOnNow = await pg.evaluate(() => document.querySelectorAll('#result-stars .star.is-on').length);
    check(
      '5.0 终章通关结算：标题「终章通关！」、FINALE CLEAR，文案点明与四位守护者并肩让枯寂平息、四力重归循环与生命最伟大的进化，不再出现「继续冒险」',
      gEnd.state === 'result' && genRes.won === true && genRes.levelId === 'genesis' && genRes.isFinale === true && genRes.nextLevelId === null && genRes.nextUnlocked === false &&
      Boolean(resUi) && resUi.finale === true && resUi.kicker === 'FINALE CLEAR' && resUi.title.includes('终章通关') && resUi.desc.includes('枯寂') && resUi.desc.includes('THE WITHERING') && resUi.desc.includes('四力重归循环') && (resUi.desc.includes('生命完成了最伟大的进化') || resUi.desc.includes('还顺手找到了隐藏宝箱')) &&
      resUi.score.includes('本关得分') && resUi.nextHidden === true && resUi.panelIn === true,
      JSON.stringify({ res: resUi && { kicker: resUi.kicker, title: resUi.title, nextHidden: resUi.nextHidden, finale: resUi.finale, panelIn: resUi.panelIn }, isFinale: genRes.isFinale, next: [genRes.nextLevelId, genRes.nextUnlocked] })
    );
    check(
      '5.0 终章通关奖励：解锁徽章「归寂回响（genesis_clear）」，显示「五章通关」与五关名称，出战队伍为最近加入的焰焰与云云（最多 2 位同行，已相遇 4 位），奖励金币写入钱包',
      (genRes.badgesEarned || []).includes('genesis_clear') && (genRes.badgesEarned || []).includes('speed_runner') &&
      Boolean(resUi) && resUi.unlock.includes('五章通关') && ['微光森林', '冰雪洞穴', '远古火山', '苍穹之境', '生命源境'].every((n) => resUi.unlock.includes(n)) && resUi.unlock.includes('归寂回响') && resUi.unlock.includes('生命完成了最伟大的进化') &&
      genRes.companions?.length === 2 && genRes.companions.includes('ember') && genRes.companions.includes('aeri') && genRes.companionOwned?.length === 4 && genRes.companion === null && genRes.clearBonus === 180 && genRes.rewardTotal === (genRes.coins || 0) + 180 + genRes.starBonus + genRes.firstClearBonus && genRes.wallet === walletBeforeGen + genRes.rewardTotal && walletAfterGen === genRes.wallet &&
      genRes.stars === (genRes.fruits >= 8 ? 3 : genRes.time <= 360 ? 2 : 1) && resUi.detail.includes('通关') && resUi.detail.includes('限时 06:00 内') && genStarsOnNow === genRes.stars,
      JSON.stringify({ badges: genRes.badgesEarned, unlock: resUi?.unlock, bonus: genRes.clearBonus, total: genRes.rewardTotal, coins: genRes.coins, starBonus: genRes.starBonus, first: genRes.firstClearBonus, stars: genRes.stars, starsOn: resUi?.starsOn, starsOnNow: genStarsOnNow, fruits: genRes.fruits, time: Math.round(genRes.time || 0), detail: resUi?.detail, wallet: genRes.wallet, walletBeforeGen, walletAfterGen, companions: genRes.companions, companionOwned: genRes.companionOwned, companion: genRes.companion ? 'has' : null })
    );
    check(
      '4.0 终章结局画面「归寂回响」：结算之后呈现结局（标题「爱，是生命最伟大的进化」/ LOVE IS THE GREATEST EVOLUTION.），四位伙伴以「已同行」芯片列队，含「现在，轮到你了。」与两个按钮',
      endingInfo.visible === true && endingInfo.resultHidden === true && endingInfo.screen === 'ending' && endingInfo.state === 'result' &&
      endingInfo.kicker.includes('FINALE') && endingInfo.kicker.includes('归寂回响') &&
      endingInfo.title === '爱，是生命最伟大的进化' && endingInfo.en === 'LOVE IS THE GREATEST EVOLUTION.' &&
      endingInfo.texts.length === 2 && endingInfo.texts[0].includes('归寂从不是终点') && endingInfo.texts[1].includes('苔苔、霜霜、焰焰和云云') &&
      endingInfo.now === '现在，轮到你了。' &&
      endingInfo.chips.length === 4 && endingInfo.chips.every((c) => c.cls.includes('is-joined')) && ['苔苔', '霜霜', '焰焰', '云云'].every((n) => endingInfo.chips.some((c) => c.text.includes(n))) &&
      endingInfo.btns.length === 2 && endingInfo.btns.some((b) => b.id === 'btn-ending-explore' && b.text.includes('重游终章') && b.text.includes('REPLAY')) && endingInfo.btns.some((b) => b.id === 'btn-ending-home' && b.text.includes('回到首页') && b.text.includes('HOME')) &&
      endingInfo.panelIn === true && endingInfo.endingSeen === false && endingInfo.focus === 'btn-ending-home',
      JSON.stringify({ vis: endingInfo.visible, screen: endingInfo.screen, title: endingInfo.title, chips: endingInfo.chips.map((c) => c.text), btns: endingInfo.btns, panelIn: endingInfo.panelIn, seen: endingInfo.endingSeen, focus: endingInfo.focus })
    );

    check(
      '5.0 结局「心声回响」补完：四位伙伴各自的「后来」以尾声卡片完整落在结局面板内（苔苔 / 霜霜 / 焰焰 / 云云），并以最终落点「枯寂退去，归寂归位——结束之后，总有新的开始」收束',
      endingInfo.epilogue.length === 4 && ['moss', 'frost', 'ember', 'aeri'].every((id) => endingInfo.epilogue.some((e) => e.id === id)) &&
      endingInfo.epilogue.every((e) => e.inPanel && e.text.length > 20) &&
      ['苔苔', '霜霜', '焰焰', '云云'].every((n) => endingInfo.epilogue.some((e) => e.text.includes(n))) &&
      endingInfo.epiInPanel === true && endingInfo.finalLine.includes('枯寂退去，归寂归位') && endingInfo.finalLine.includes('结束之后，总有新的开始') && endingInfo.finalLine.includes('生命需要生长，也需要凋零'),
      JSON.stringify({ epi: endingInfo.epilogue.map((e) => [e.id, e.text.slice(0, 16), e.inPanel]), final: endingInfo.finalLine, epiInPanel: endingInfo.epiInPanel })
    );

    // 「重游终章」：关闭结局（记录 endingSeen）并重新开始终章
    await pg.click('#btn-ending-explore');
    await waitFn(pg, () => window.__DINO__.state === 'playing' && window.__DINO__.debug.snapshot().levelId === 'genesis', null, 4000);
    await pg.waitForTimeout(460);
    const replay = await snap(pg);
    const replaySaved = await readSave(pg);
    check(
      '5.0 结局「重游终章」：关闭结局并记录 endingSeen=true（立即写入存档），以全新进度重开终章（检查点 0、枯寂沉睡、出战队伍为焰焰与云云、三段跳生效）',
      replay.state === 'playing' && replay.levelId === 'genesis' && replay.checkpointIndex === 0 && replay.bossState === 'sleep' && replay.bossDefeated === false && replay.companions.length === 2 && replay.companions.includes('ember') && replay.companions.includes('aeri') && replay.maxJumps === 3 && replay.hp === replay.maxHp && replay.endingSeen === true &&
      replaySaved?.endingSeen === true && replaySaved?.levels?.genesis?.cleared === true && replaySaved.levels.genesis.best?.score === genRes.score && replaySaved?.companions?.length === 4,
      JSON.stringify({ state: replay.state, cp: replay.checkpointIndex, boss: replay.bossState, companions: replay.companions, maxJumps: replay.maxJumps, seen: replay.endingSeen, savedSeen: replaySaved?.endingSeen, savedGen: replaySaved?.levels?.genesis, savedComp: replaySaved?.companions })
    );

    // 云云「风之托举」：真实按键三段跳
    await pg.keyboard.down('Space');
    await pg.waitForTimeout(110);
    const t1 = await snap(pg);
    await pg.keyboard.up('Space');
    await pg.waitForTimeout(80);
    await pg.keyboard.down('Space');
    await pg.waitForTimeout(70);
    const t2 = await snap(pg);
    await pg.keyboard.up('Space');
    await pg.waitForTimeout(60);
    await pg.keyboard.down('Space');
    await pg.waitForTimeout(70);
    const t3 = await snap(pg);
    await pg.keyboard.up('Space');
    await shot(pg, '70-genesis-triple-jump.png');
    check(
      '4.0 云云「风之托举」：真实按键在空中连续起跳三次（jumpsUsed 1 → 2 → 3），第三段跳跃仍向上加速起跳（三段跳）',
      t1.player.jumpsUsed === 1 && !t1.player.onGround && t1.player.vy < 0 && t2.player.jumpsUsed === 2 && t2.player.vy < 0 && t3.player.jumpsUsed === 3 && !t3.player.onGround && t3.player.vy < -250,
      JSON.stringify({ t1: [t1.player.jumpsUsed, Math.round(t1.player.vy)], t2: [t2.player.jumpsUsed, Math.round(t2.player.vy)], t3: [t3.player.jumpsUsed, Math.round(t3.player.vy)] })
    );
    await waitFn(pg, () => { const s = window.__DINO__.debug.snapshot(); return s.player.onGround && s.player.jumpsUsed === 0; }, null, 2500);
    const landed = await snap(pg);
    check('4.0 三段跳落地后跳跃次数重置为 0，状态恢复', landed.player.onGround === true && landed.player.jumpsUsed === 0 && landed.hp === landed.maxHp, JSON.stringify({ onGround: landed.player.onGround, jumps: landed.player.jumpsUsed, hp: landed.hp }));

    // 回到首页：终章入口变为已通关，记录最佳成绩；存档持久化 endingSeen
    await pg.evaluate(() => { const g = window.__DINO__; g.pause(); g.returnToHome(); });
    await waitFn(pg, () => window.__DINO__.state === 'menu', null, 3000);
    await pg.waitForTimeout(450);
    const homeFinal = await pg.evaluate(() => ({
      state: window.__DINO__.state,
      genCls: document.getElementById('btn-level-genesis').className,
      genSub: document.getElementById('genesis-level-sub').textContent.trim(),
      genNewShown: document.querySelector('#btn-level-genesis .tag-new')?.style.display !== 'none',
      genLockHidden: document.getElementById('genesis-lock-tag').hidden,
      rec: document.getElementById('home-record').innerText.replace(/\s+/g, ' ').trim(),
      endingVisible: !document.getElementById('overlay-ending').classList.contains('hidden'),
      resultVisible: !document.getElementById('overlay-result').classList.contains('hidden'),
      pauseVisible: !document.getElementById('overlay-pause')?.classList.contains('hidden'),
      panelIn: (() => { const s = document.getElementById('stage').getBoundingClientRect(); const p = document.querySelector('.menu-panel').getBoundingClientRect(); return p.left >= s.left - 1 && p.right <= s.right + 1 && p.top >= s.top - 1 && p.bottom <= s.bottom + 1; })(),
    }));
    await shot(pg, '71-genesis-home-cleared.png');
    check(
      '4.0 终章通关后首页：生命源境入口变为已通关（is-cleared / 已通关 / 隐藏 NEW），冒险日志新增「生命源境 最佳 X 分 · 星级」，结局与结算界面均已关闭',
      homeFinal.state === 'menu' && homeFinal.genCls.includes('is-cleared') && !homeFinal.genCls.includes('is-locked') && homeFinal.genSub === '已通关' && homeFinal.genNewShown === false && homeFinal.genLockHidden === true &&
      homeFinal.rec.includes(`生命源境 最佳 ${genRes.score} 分`) && homeFinal.rec.includes('生命源境 最佳') && homeFinal.endingVisible === false && homeFinal.resultVisible === false && homeFinal.pauseVisible === false && homeFinal.panelIn === true,
      JSON.stringify({ cls: homeFinal.genCls, sub: homeFinal.genSub, newShown: homeFinal.genNewShown, rec: homeFinal.rec, ending: homeFinal.endingVisible, result: homeFinal.resultVisible, pause: homeFinal.pauseVisible, panelIn: homeFinal.panelIn })
    );
    // 通关后从首页终章入口可再次挑战（最高难度关卡可重玩）
    await pg.click('#btn-level-genesis');
    await waitFn(pg, () => window.__DINO__.state === 'playing' && window.__DINO__.debug.snapshot().levelId === 'genesis', null, 4000);
    await pg.waitForTimeout(360);
    const reenter = await snap(pg);
    check(
      '5.0 / 6.0 通关后仍可从首页终章入口重玩「生命源境」：出战队伍为焰焰与云云（2 位同行），因已通关一次进入「试炼 Lv.1」——枯寂 40 → 50 生命重新沉睡，星星果实与金币重置',
      reenter.levelId === 'genesis' && reenter.bossState === 'sleep' && reenter.bossHp === 50 && reenter.trialTier === 1 && reenter.enemyHpMul === 1.25 && reenter.companions.length === 2 && reenter.companions.includes('ember') && reenter.companions.includes('aeri') && reenter.fruitsOnMap === 8 && reenter.coins === 0 && reenter.checkpointIndex === 0,
      JSON.stringify({ id: reenter.levelId, boss: reenter.bossState, hp: reenter.bossHp, fruits: reenter.fruitsOnMap, coins: reenter.coins })
    );
    await gctx3.close();
  });

  // ================================================================ 8h. 5.0 心声回响
  await step('8h. 5.0 心声回响：伙伴对话、出战上限、守护者故事与故事册', async () => {
    const hNow = Date.now();
    const hBest = (score, time, fruits = 8) => ({ score, time, coins: 24, fruits, fruitTotal: 8, completedAt: hNow });
    const fullSave = {
      version: 1,
      settings: { sfx: 0.6, music: 0.3, muted: false },
      stats: { totalCoins: 420, wins: 4, runsStarted: 4 },
      completed: false,
      best: hBest(2400, 84),
      levels: {
        forest: { cleared: true, stars: 3, best: hBest(2400, 84) },
        ice: { cleared: true, stars: 3, best: hBest(2700, 100) },
        volcano: { cleared: true, stars: 3, best: hBest(3100, 160) },
        sky: { cleared: true, stars: 3, best: hBest(3500, 220) },
      },
      companions: ['moss', 'frost', 'ember', 'aeri'],
      storySeen: true,
      openingSeen: true,
      endingSeen: true,
      wallet: 640,
      evo: 3,
      upgrades: { vitality: 1, dash: 1, breath: 1 },
      collection: { badges: ['first_clear', 'boss_slayer', 'world_traveler', 'volcano_clear', 'sky_clear', 'four_forces', 'all_companions'], enemies: ['slime', 'boss_moss', 'boss_frost', 'boss_lava', 'boss_sky'] },
      run: null,
    };
    const hctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await hctx.addInitScript((v) => {
      try { if (!localStorage.getItem('dino-adventure-save-v1')) localStorage.setItem('dino-adventure-save-v1', JSON.stringify(v)); } catch {}
    }, fullSave);
    const pg = await hctx.newPage();
    watch(pg);
    await gotoRetry(pg, BASE, { waitUntil: 'networkidle' });
    await waitFn(pg, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await pg.waitForTimeout(460);

    // ---------- (A) 伙伴手册：出战上限 2 位、切换同行 / 待命与持久化
    await pg.click('#btn-map');
    await pg.waitForSelector('#overlay-adventure', { state: 'visible' });
    await pg.waitForTimeout(240);
    await pg.click('.adv-tab[data-tab="companions"]');
    await pg.waitForTimeout(300);
    const readComp = () => pg.evaluate(() => ({
      summary: document.querySelector('.companions-summary')?.innerText.replace(/\s+/g, ' ').trim() || '',
      cards: Array.from(document.querySelectorAll('.companion-card')).map((c) => ({ id: c.dataset.companion, party: c.dataset.party || '', cls: c.className, tag: c.querySelector('.companion-tag')?.textContent.trim() || '', btn: c.querySelector('.companion-party-btn')?.textContent.trim() || '', pressed: c.querySelector('.companion-party-btn')?.getAttribute('aria-pressed') || '' })),
      party: (window.__DINO__.save.party || []).slice(),
      toast: document.getElementById('toast').textContent,
    }));
    const partyDefault = await readComp();
    check(
      '5.0 出战上限：四位伙伴全部相遇时默认出战最近加入的两位（焰焰、云云，同行 2 / 2），手册汇总写明「每次出发最多带 2 位伙伴同行」，卡片状态（同行中 / 待命）与按钮一致',
      partyDefault.summary.includes('4 / 4') && partyDefault.summary.includes('同行 2 / 2') && partyDefault.summary.includes('焰焰、云云') && partyDefault.summary.includes('最多带 2 位伙伴同行') &&
      partyDefault.party.length === 2 && partyDefault.party[0] === 'ember' && partyDefault.party[1] === 'aeri' &&
      partyDefault.cards.length === 4 &&
      ['moss', 'frost'].every((id) => { const c = partyDefault.cards.find((x) => x.id === id); return c && c.party === 'false' && c.cls.includes('is-resting') && c.tag === '待命' && c.btn === '邀请同行' && c.pressed === 'false'; }) &&
      ['ember', 'aeri'].every((id) => { const c = partyDefault.cards.find((x) => x.id === id); return c && c.party === 'true' && c.cls.includes('is-party') && c.tag === '同行中' && c.btn.includes('同行中') && c.pressed === 'true'; }),
      JSON.stringify({ summary: partyDefault.summary, party: partyDefault.party, cards: partyDefault.cards.map((c) => [c.id, c.tag, c.btn]) })
    );

    await pg.click('.companion-card[data-companion="moss"] .companion-party-btn');
    await pg.waitForTimeout(220);
    const fullTry = await readComp();
    check(
      '5.0 出战上限：满员（2 / 2）时邀请苔苔同行被婉拒——提示「最多只能带 2 位伙伴同行——先让一位回营火休息吧」，出战队伍保持焰焰与云云',
      fullTry.toast.includes('最多只能带 2 位伙伴同行') && fullTry.toast.includes('先让一位回营火休息吧') && fullTry.party.length === 2 && fullTry.party[0] === 'ember' && fullTry.party[1] === 'aeri' &&
      fullTry.cards.find((c) => c.id === 'moss')?.party === 'false' && fullTry.summary.includes('焰焰、云云'),
      JSON.stringify({ toast: fullTry.toast, party: fullTry.party, moss: fullTry.cards.find((c) => c.id === 'moss') })
    );

    await pg.click('.companion-card[data-companion="ember"] .companion-party-btn');
    await pg.waitForTimeout(280);
    const emberHome = await readComp();
    check(
      '5.0 伙伴回营火：焰焰回营火休息后出战队伍变为云云（1 / 2），提示「焰焰 回营火休息：同行 云云（1/2）」，焰焰卡片转为待命、云云保持同行中',
      emberHome.toast.includes('焰焰 回营火休息') && emberHome.toast.includes('同行 云云（1/2）') && emberHome.party.length === 1 && emberHome.party[0] === 'aeri' &&
      emberHome.summary.includes('同行 1 / 2') && emberHome.summary.includes('云云') &&
      emberHome.cards.find((c) => c.id === 'ember')?.party === 'false' && emberHome.cards.find((c) => c.id === 'ember')?.btn === '邀请同行' &&
      emberHome.cards.find((c) => c.id === 'aeri')?.party === 'true',
      JSON.stringify({ toast: emberHome.toast, party: emberHome.party, summary: emberHome.summary })
    );
    const emberSaved = await readSave(pg);
    check(
      '5.0 出战队伍持久化：切换后 save.party 立即写入 localStorage（["aeri"]）',
      Array.isArray(emberSaved?.party) && emberSaved.party.length === 1 && emberSaved.party[0] === 'aeri',
      JSON.stringify({ party: emberSaved?.party })
    );

    await pg.click('.companion-card[data-companion="aeri"] .companion-party-btn');
    await pg.waitForTimeout(220);
    const lastTry = await readComp();
    check(
      '5.0 出战下限：只剩最后一位同行伙伴时不能让她回营火——提示「至少留一位伙伴同行吧，路上好有个照应」，出战队伍保持云云',
      lastTry.toast.includes('至少留一位伙伴同行吧') && lastTry.party.length === 1 && lastTry.party[0] === 'aeri' && lastTry.cards.find((c) => c.id === 'aeri')?.party === 'true',
      JSON.stringify({ toast: lastTry.toast, party: lastTry.party })
    );

    await pg.click('.companion-card[data-companion="frost"] .companion-party-btn');
    await pg.waitForTimeout(280);
    const frostIn = await readComp();
    check(
      '5.0 伙伴加入同行：霜霜接受邀请后出战队伍变为云云、霜霜（2 / 2），提示「霜霜 加入同行：云云、霜霜（2/2）」',
      frostIn.toast.includes('霜霜 加入同行') && frostIn.toast.includes('云云、霜霜（2/2）') && frostIn.party.length === 2 && frostIn.party[0] === 'aeri' && frostIn.party[1] === 'frost' &&
      frostIn.summary.includes('同行 2 / 2') && frostIn.summary.includes('云云、霜霜') && frostIn.cards.find((c) => c.id === 'frost')?.tag === '同行中',
      JSON.stringify({ toast: frostIn.toast, party: frostIn.party, summary: frostIn.summary })
    );
    await shot(pg, '72-companions-party.png');

    // ---------- (B) 伙伴对话与对话框（微光森林，同行：云云 + 霜霜）
    await pg.keyboard.press('Escape');
    await pg.waitForSelector('#overlay-adventure', { state: 'hidden' });
    await pg.click('#btn-level-forest');
    await waitFn(pg, () => window.__DINO__.state === 'playing' && window.__DINO__.debug.snapshot().levelId === 'forest', null, 4000);
    await pg.waitForTimeout(280);
    const readDialog = () => pg.evaluate(() => {
      const g = window.__DINO__;
      const w = document.getElementById('dialog');
      const box = document.getElementById('dialog-box');
      const st = document.getElementById('stage').getBoundingClientRect();
      const r = w.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      const d = g.debug.dialog();
      const s = g.debug.snapshot();
      return {
        hidden: w.classList.contains('hidden'),
        kind: w.dataset.kind || '', speaker: w.dataset.speaker || '', dialogId: w.dataset.dialogId || '', category: w.dataset.category || '',
        name: document.getElementById('dialog-name')?.textContent.trim() || '',
        role: document.getElementById('dialog-role')?.textContent.trim() || '',
        text: document.getElementById('dialog-text')?.textContent.trim() || '',
        progress: document.getElementById('dialog-progress')?.textContent.trim() || '',
        next: document.getElementById('dialog-next')?.textContent.trim() || '',
        glyph: document.getElementById('dialog-glyph')?.textContent.trim() || '',
        glyphMode: document.getElementById('dialog-avatar-wrap')?.classList.contains('is-glyph') || false,
        inStage: r.left >= st.left - 1 && r.right <= st.right + 1 && r.top >= st.top - 1 && r.bottom <= st.bottom + 1,
        boxInStage: b.left >= st.left - 1 && b.right <= st.right + 1 && b.top >= st.top - 1 && b.bottom <= st.bottom + 1,
        active: d.active, queued: d.queued, seen: d.seen, seenCount: d.seenCount, total: d.total,
        companions: s.companions, maxJumps: s.maxJumps,
      };
    });
    const dlg1 = await readDialog();
    check(
      '5.0 踏入世界旁白：进入微光森林时对话框出现并显示 world_forest 第 1 句（旁白 / 印章字形 ✦ / 1 / 2 / 「继续 ▸」），队列中接着是出战伙伴云云与霜霜的专属对话，对话框完整落在舞台内',
      dlg1.hidden === false && dlg1.kind === 'narrator' && dlg1.speaker === 'narrator' && dlg1.dialogId === 'world_forest' && dlg1.category === 'story' && dlg1.name === '旁白' && dlg1.progress === '1 / 2' && dlg1.next.includes('继续') && dlg1.text.includes('微光森林') && dlg1.glyph === '✦' && dlg1.glyphMode === true && dlg1.inStage === true && dlg1.boxInStage === true &&
      dlg1.active?.id === 'world_forest' && dlg1.queued.length === 2 && dlg1.queued[0] === 'travel_forest_aeri' && dlg1.queued[1] === 'travel_forest_frost' &&
      dlg1.companions.length === 2 && dlg1.companions[0] === 'aeri' && dlg1.companions[1] === 'frost' && dlg1.maxJumps === 3,
      JSON.stringify({ id: dlg1.dialogId, name: dlg1.name, progress: dlg1.progress, queued: dlg1.queued, companions: dlg1.companions, maxJumps: dlg1.maxJumps, inStage: dlg1.inStage })
    );

    await pg.keyboard.press('e');
    await pg.waitForTimeout(150);
    const dlg2 = await readDialog();
    check(
      '5.0 按 E 推进对话：world_forest 从第 1 句推进到第 2 句（2 / 2，按钮变为「好的 ✓」，台词变为「一只小恐龙睁开了眼睛…」）',
      dlg2.hidden === false && dlg2.dialogId === 'world_forest' && dlg2.progress === '2 / 2' && dlg2.next.includes('好的') && dlg2.text.includes('一只小恐龙睁开了眼睛') && dlg2.active?.index === 1,
      JSON.stringify({ id: dlg2.dialogId, progress: dlg2.progress, next: dlg2.next, text: dlg2.text.slice(0, 20) })
    );

    await pg.keyboard.press('e');
    await pg.waitForTimeout(180);
    const dlg3 = await readDialog();
    check(
      '5.0 伙伴对话·云云（微光森林）：world_forest 结束后自动接上 travel_forest_aeri，对话框切换为云云（data-kind="companion" / 像素头像 / 1 / 3），台词「森林里的风好软呀…」',
      dlg3.hidden === false && dlg3.dialogId === 'travel_forest_aeri' && dlg3.kind === 'companion' && dlg3.speaker === 'aeri' && dlg3.category === 'companion' && dlg3.name === '云云' && dlg3.role.includes('云端小雀') && dlg3.progress === '1 / 3' && dlg3.next.includes('继续') && dlg3.glyphMode === false && dlg3.text.includes('森林里的风好软呀') && dlg3.text.includes('青草的味道') && dlg3.inStage === true,
      JSON.stringify({ id: dlg3.dialogId, kind: dlg3.kind, name: dlg3.name, role: dlg3.role, progress: dlg3.progress, glyphMode: dlg3.glyphMode, text: dlg3.text.slice(0, 22) })
    );
    await shot(pg, '73-dialog-companion-aeri.png');

    await pg.click('#dialog-box');
    await pg.waitForTimeout(180);
    const dlg4 = await readDialog();
    check(
      '5.0 点击对话框推进：点击 #dialog-box 后云云对话进入第 2 句（2 / 3），说话者切换为豆豆（data-kind="dino" / 豆豆 / 像素画头像），台词「云云，你飞那么高…」',
      dlg4.dialogId === 'travel_forest_aeri' && dlg4.progress === '2 / 3' && dlg4.kind === 'dino' && dlg4.speaker === 'dino' && dlg4.name === '豆豆' && dlg4.text.includes('云云，你飞那么高') && dlg4.glyphMode === false && dlg4.active?.who === 'dino',
      JSON.stringify({ id: dlg4.dialogId, progress: dlg4.progress, kind: dlg4.kind, name: dlg4.name, text: dlg4.text.slice(0, 18) })
    );

    await pg.evaluate(() => window.__DINO__.pause());
    await pg.waitForTimeout(240);
    const pausedDlg = await pg.evaluate(() => ({ hidden: document.getElementById('dialog').classList.contains('hidden'), state: window.__DINO__.state, pauseShown: !document.getElementById('overlay-pause').classList.contains('hidden') }));
    await pg.evaluate(() => window.__DINO__.resume());
    await pg.waitForTimeout(240);
    const resumedDlg = await readDialog();
    check(
      '5.0 暂停与对话：暂停时对话框隐藏（不盖在暂停面板上），继续游戏后同一句台词（travel_forest_aeri 第 2 句）原样恢复',
      pausedDlg.state === 'paused' && pausedDlg.pauseShown === true && pausedDlg.hidden === true && resumedDlg.hidden === false && resumedDlg.dialogId === 'travel_forest_aeri' && resumedDlg.progress === '2 / 3' && resumedDlg.text.includes('云云，你飞那么高'),
      JSON.stringify({ paused: pausedDlg, resumed: { id: resumedDlg.dialogId, progress: resumedDlg.progress } })
    );

    const afterFlush = await pg.evaluate(() => {
      const g = window.__DINO__;
      const flushed = g.debug.flushDialog();
      const d = g.debug.dialog();
      return { flushed, seen: d.seen, seenCount: d.seenCount, total: d.total, hidden: document.getElementById('dialog').classList.contains('hidden'), save: JSON.parse(localStorage.getItem('dino-adventure-save-v1') || 'null')?.dialogSeen || [] };
    });
    check(
      '5.0 对话收录：走完的开场对话记入存档 dialogSeen（world_forest / travel_forest_aeri / travel_forest_frost），未出战的苔苔与焰焰不会触发（没有 travel_forest_moss / travel_forest_ember），收录 3 / 59 并立即写入 localStorage',
      afterFlush.seen.includes('world_forest') && afterFlush.seen.includes('travel_forest_aeri') && afterFlush.seen.includes('travel_forest_frost') && !afterFlush.seen.includes('travel_forest_moss') && !afterFlush.seen.includes('travel_forest_ember') &&
      afterFlush.seenCount === 3 && afterFlush.total === 59 && afterFlush.hidden === true &&
      afterFlush.save.length === 3 && afterFlush.save.includes('travel_forest_frost'),
      JSON.stringify({ flushed: afterFlush.flushed, seen: afterFlush.seen, seenCount: afterFlush.seenCount, save: afterFlush.save })
    );

    // 自动推进：无需任何输入，区域见闻按阅读时间自动结束并收录
    const auto1 = await pg.evaluate(() => {
      const g = window.__DINO__;
      g.debug.setHp(6);
      g.debug.startDialog('lore_ice_frostfield');
      const d = g.debug.dialog();
      return { active: d.active, hidden: document.getElementById('dialog').classList.contains('hidden') };
    });
    await pg.waitForTimeout(900);
    const auto2 = await pg.evaluate(() => window.__DINO__.debug.dialog());
    await waitFn(pg, () => !window.__DINO__.debug.dialog().active, null, 6000);
    const auto3 = await pg.evaluate(() => ({ d: window.__DINO__.debug.dialog(), hidden: document.getElementById('dialog').classList.contains('hidden') }));
    check(
      '5.0 对话自动推进：区域见闻 lore_ice_frostfield 无需任何输入，剩余阅读时间随时间递减（约 4.25 秒后自动结束并收录），结束后对话框自动隐藏',
      auto1.active?.id === 'lore_ice_frostfield' && auto1.hidden === false && auto1.active?.total === 1 && auto2.active?.id === 'lore_ice_frostfield' && auto2.active.remaining < auto1.active.remaining - 0.4 &&
      auto3.d.active === null && auto3.hidden === true && auto3.d.seen.includes('lore_ice_frostfield') && auto3.d.seenCount === 4,
      JSON.stringify({ r1: auto1.active?.remaining, r2: auto2.active?.remaining, after: auto3.d.active, seenCount: auto3.d.seenCount, hidden: auto3.hidden })
    );

    // 出战队伍即时生效：云云决定三段跳；超过 2 位 / 未拥有的伙伴会被整理
    const partyFx = await pg.evaluate(() => {
      const g = window.__DINO__;
      const d = g.debug;
      const out = {};
      out.a = d.setParty(['aeri']); out.jumpA = d.snapshot().maxJumps; out.compA = d.snapshot().companions;
      out.b = d.setParty(['moss']); out.jumpB = d.snapshot().maxJumps; out.compB = d.snapshot().companions; out.timerB = Object.keys(d.snapshot().companionTimer).sort();
      out.c = d.setParty(['moss', 'aeri']); out.jumpC = d.snapshot().maxJumps;
      out.d = d.setParty(['moss', 'frost', 'ember', 'aeri']); out.lenD = d.snapshot().companions.length;
      out.e = d.setParty(['ghost']); out.partyE = d.party(); out.lenE = d.snapshot().companions.length;
      return out;
    });
    check(
      '5.0 出战队伍即时生效：仅云云出战时三段跳（maxJumps 3）；换成苔苔出战时恢复二段跳（maxJumps 2）且离队伙伴的助力计时器被清理；云云 + 苔苔同行时又回到三段跳；一次提交超过 2 位只保留 2 位，全部不合法时回退到默认队伍（当前出战为空）',
      partyFx.jumpA === 3 && partyFx.compA.length === 1 && partyFx.compA[0] === 'aeri' && partyFx.jumpB === 2 && partyFx.compB.length === 1 && partyFx.compB[0] === 'moss' && partyFx.timerB.length === 1 && partyFx.timerB[0] === 'moss' &&
      partyFx.jumpC === 3 && partyFx.c.length === 2 && partyFx.lenD === 2 && partyFx.e.length === 0 && partyFx.partyE.length === 2 && partyFx.lenE === 0 && partyFx.timerB.includes('moss'),
      JSON.stringify(partyFx)
    );

    // 只带一只伙伴（苔苔）重新出发：已收录的对话不再重复，只触发苔苔的专属对话
    await pg.evaluate(() => { const g = window.__DINO__; g.pause(); g.returnToHome(); });
    await waitFn(pg, () => window.__DINO__.state === 'menu', null, 3000);
    await pg.waitForTimeout(340);
    await pg.evaluate(() => window.__DINO__.debug.setParty(['moss']));
    await pg.click('#btn-level-forest');
    await waitFn(pg, () => window.__DINO__.state === 'playing' && window.__DINO__.debug.snapshot().levelId === 'forest', null, 4000);
    await pg.waitForTimeout(300);
    const dlgMoss = await readDialog();
    check(
      '5.0 只带一只伙伴出发：再次踏入微光森林时已收录的 world_forest 与云云 / 霜霜的对话不再重复弹出，只触发新同行苔苔的 travel_forest_moss（苔苔 / 1 / 2），且云云不在队伍时只有二段跳',
      dlgMoss.hidden === false && dlgMoss.dialogId === 'travel_forest_moss' && dlgMoss.kind === 'companion' && dlgMoss.speaker === 'moss' && dlgMoss.name === '苔苔' && dlgMoss.role.includes('叶背小苔龟') && dlgMoss.progress === '1 / 2' && dlgMoss.text.includes('原来这就是豆豆出生的地方呀') &&
      dlgMoss.queued.length === 0 && dlgMoss.companions.length === 1 && dlgMoss.companions[0] === 'moss' && dlgMoss.maxJumps === 2,
      JSON.stringify({ id: dlgMoss.dialogId, name: dlgMoss.name, progress: dlgMoss.progress, queued: dlgMoss.queued, companions: dlgMoss.companions, maxJumps: dlgMoss.maxJumps })
    );
    await shot(pg, '74-dialog-companion-moss.png');

    // ---------- (C) 守护者的故事：初醒 / 执念 / 和解（以苔藓巨像为例验证对话框样式与台词）
    await pg.evaluate(() => { const g = window.__DINO__; g.debug.flushDialog(); g.debug.startDialog('boss_moss_intro'); });
    await pg.waitForTimeout(220);
    const bossDlg1 = await readDialog();
    check(
      '5.0 守护者对话·苔藓巨像「初醒」：手动触发 boss_moss_intro 后对话框为守护者样式（data-category="boss" / 印章字形 / 1 / 6），第 1 句由旁白念出「石门轰隆作响，一座披着青苔的巨像缓缓睁开了眼睛——它的根须缠满了整片遗迹……」',
      bossDlg1.hidden === false && bossDlg1.dialogId === 'boss_moss_intro' && bossDlg1.category === 'boss' && bossDlg1.progress === '1 / 6' && bossDlg1.kind === 'narrator' && bossDlg1.glyphMode === true && bossDlg1.text.includes('石门轰隆作响') && bossDlg1.text.includes('不让凋零的花') && bossDlg1.inStage === true,
      JSON.stringify({ id: bossDlg1.dialogId, kind: bossDlg1.kind, progress: bossDlg1.progress, text: bossDlg1.text.slice(0, 18) })
    );
    await pg.keyboard.press('e');
    await pg.waitForTimeout(180);
    const bossDlg2 = await readDialog();
    check(
      '5.0 守护者说话：按 E 进入第 2 句，说话者切换为苔藓巨像（data-kind="boss" / data-speaker="boss_moss" / 名字「遗迹守卫 · 苔藓巨像」/ 身份「ROOTGUARD · 森林古树守护者」/ 头像字形「岩」），台词「……别过来……它们……都还……开着……」',
      bossDlg2.dialogId === 'boss_moss_intro' && bossDlg2.progress === '2 / 6' && bossDlg2.kind === 'boss' && bossDlg2.speaker === 'boss_moss' && bossDlg2.name === '遗迹守卫 · 苔藓巨像' && bossDlg2.role === 'ROOTGUARD · 森林古树守护者' && bossDlg2.glyph === '岩' && bossDlg2.glyphMode === true && bossDlg2.text === '……别过来……它们……都还……开着……',
      JSON.stringify({ kind: bossDlg2.kind, speaker: bossDlg2.speaker, name: bossDlg2.name, role: bossDlg2.role, glyph: bossDlg2.glyph, text: bossDlg2.text })
    );
    await shot(pg, '75-dialog-boss-moss.png');

    // ---------- (D) 故事册：世界篇章 + 守护者故事 + 55 段对话回顾
    await pg.evaluate(() => { const g = window.__DINO__; g.pause(); g.returnToHome(); });
    await waitFn(pg, () => window.__DINO__.state === 'menu', null, 3000);
    await pg.waitForTimeout(340);
    await pg.click('#btn-map');
    await pg.waitForSelector('#overlay-adventure', { state: 'visible' });
    await pg.waitForTimeout(240);
    await pg.click('.adv-tab[data-tab="story"]');
    await pg.waitForTimeout(340);
    const readStory = () => pg.evaluate(() => {
      const st = document.getElementById('stage').getBoundingClientRect();
      const body = document.getElementById('adv-body');
      const br = body.getBoundingClientRect();
      const cards = Array.from(document.querySelectorAll('.lore-card'));
      const entries = Array.from(document.querySelectorAll('.dialog-entry'));
      const eonEl = document.querySelector('.eon-card');
      return {
        seen: (window.__DINO__.debug.dialog().seen || []).length,
        eonCard: eonEl ? { name: eonEl.querySelector('.lore-name')?.textContent.trim() || '', en: eonEl.querySelector('.lore-en')?.textContent.trim() || '', storyLen: (eonEl.querySelector('.lore-story')?.textContent.trim() || '').length, quote: eonEl.querySelector('.lore-boss-quote')?.textContent.trim() || '' } : null,
        kicker: document.getElementById('adv-kicker')?.textContent.trim() || '',
        title: document.getElementById('adv-title').textContent.trim(),
        activeTab: document.querySelector('.adv-tab.is-active')?.dataset.tab || '',
        summary: document.querySelector('.storybook-summary')?.innerText.replace(/\s+/g, ' ').trim() || '',
        foot: document.querySelector('#overlay-adventure .adv-foot')?.innerText.replace(/\s+/g, ' ').trim() || '',
        bodyIn: br.left >= st.left - 1 && br.right <= st.right + 1 && br.top >= st.top - 1 && br.bottom <= st.bottom + 1,
        scrollable: body.scrollHeight > body.clientHeight,
        cards: cards.map((c) => ({ world: c.dataset.world || '', chapter: c.querySelector('.lore-chapter')?.textContent.trim() || '', name: c.querySelector('.lore-name')?.textContent.trim() || '', en: c.querySelector('.lore-en')?.textContent.trim() || '', storyLen: (c.querySelector('.lore-story')?.textContent.trim() || '').length, boss: c.querySelector('.lore-boss')?.dataset.boss || '', bossName: c.querySelector('.lore-boss-head strong')?.textContent.trim() || '', bossEpithet: c.querySelector('.lore-boss-head em')?.textContent.trim() || '', bossStoryLen: (c.querySelector('.lore-boss-story')?.textContent.trim() || '').length, bossQuote: c.querySelector('.lore-boss-quote')?.textContent.trim() || '', bossProgress: c.querySelector('.lore-boss-progress')?.textContent.trim() || '' })),
        entries: entries.map((e) => ({ id: e.dataset.dialog || '', unlocked: e.classList.contains('is-unlocked'), locked: e.classList.contains('is-locked'), cat: e.querySelector('.dialog-cat')?.textContent.trim() || '', title: e.querySelector('summary strong')?.textContent.trim() || '', state: e.querySelector('summary em')?.textContent.trim() || '', lockedText: e.querySelector('.dialog-locked')?.textContent.trim() || '', lines: Array.from(e.querySelectorAll('.dialog-line')).map((l) => ({ who: l.dataset.who || '', name: l.querySelector('b')?.textContent.trim() || '', text: l.querySelector('span')?.textContent.trim() || '' })) })),
      };
    });
    const storyFresh = await readStory();
    check(
      '5.0 故事册（新存档）：第 6 个页签「故事 / STORY BOOK」汇总「已收录对话 N / 59」（与已收录数量一致），5 张世界篇章卡片（微光森林 / 冰雪洞穴 / 远古火山 / 苍穹之境 / 生命源境）各带守护者故事与 0/3 进度，另有第五种力量「EON · 归寂之力」卡片，未收录的对话显示「尚未触发」，页脚点明「枯寂不是敌人」',
      storyFresh.title === '故事' && storyFresh.kicker.includes('STORY') && storyFresh.activeTab === 'story' && storyFresh.summary.includes(`已收录对话 ${storyFresh.seen} / 59`) && storyFresh.bodyIn === true && storyFresh.scrollable === true &&
      storyFresh.cards.length === 5 && ['forest', 'ice', 'volcano', 'sky', 'genesis'].every((w) => storyFresh.cards.some((c) => c.world === w)) &&
      ['微光森林', '冰雪洞穴', '远古火山', '苍穹之境', '生命源境'].every((n) => storyFresh.cards.some((c) => c.name === n && c.chapter.length >= 2 && c.en.length > 3 && c.storyLen > 40)) &&
      ['moss', 'frost', 'lava', 'sky', 'eon'].every((b) => storyFresh.cards.some((c) => c.boss === b && c.bossName.length > 2 && c.bossEpithet.length > 3 && c.bossStoryLen > 40 && c.bossQuote.startsWith('“') && c.bossProgress === '对话 0/3')) &&
      Boolean(storyFresh.eonCard) && storyFresh.eonCard.name.includes('EON') && storyFresh.eonCard.en.includes('FIFTH FORCE') && storyFresh.eonCard.storyLen > 80 && storyFresh.eonCard.quote.startsWith('“') &&
      storyFresh.entries.length === 59 && storyFresh.entries.filter((e) => e.unlocked).length === storyFresh.seen && storyFresh.entries.filter((e) => e.locked).length === 59 - storyFresh.seen &&
      storyFresh.entries.filter((e) => e.locked).every((e) => !e.unlocked && e.state === '尚未触发' && e.lockedText.includes('尚未触发')) &&
      storyFresh.foot.includes('枯寂不是敌人') && storyFresh.foot.includes('愿意倾听'),
      JSON.stringify({ title: storyFresh.title, kicker: storyFresh.kicker, summary: storyFresh.summary, seen: storyFresh.seen, cards: storyFresh.cards.map((c) => [c.world, c.boss, c.bossProgress, c.bossStoryLen]), eon: storyFresh.eonCard && [storyFresh.eonCard.name, storyFresh.eonCard.storyLen], entries: storyFresh.entries.length, bodyIn: storyFresh.bodyIn })
    );
    await shot(pg, '76-storybook-fresh.png');

    const markAll = await pg.evaluate(() => {
      const g = window.__DINO__;
      const ids = Array.from(document.querySelectorAll('.dialog-entry')).map((e) => e.dataset.dialog).filter(Boolean);
      return { n: g.debug.markDialogSeen(ids), ids: ids.length };
    });
    await pg.click('.adv-tab[data-tab="map"]');
    await pg.waitForTimeout(200);
    await pg.click('.adv-tab[data-tab="story"]');
    await pg.waitForTimeout(360);
    const storyFull = await readStory();
    const catCount = storyFull.entries.reduce((a, e) => { a[e.cat] = (a[e.cat] || 0) + 1; return a; }, {});
    const eonOutro = storyFull.entries.find((e) => e.id === 'boss_eon_outro');
    const mossIntro = storyFull.entries.find((e) => e.id === 'boss_moss_intro');
    const travelEmber = storyFull.entries.find((e) => e.id === 'travel_volcano_ember');
    const bossWhos = new Set(storyFull.entries.filter((e) => e.cat === '守护者').flatMap((e) => e.lines.map((l) => l.who)));
    check(
      '5.0 / 6.0 故事册（全部收录）：已收录对话 59 / 59，59 段对话全部解锁（世界 5 / 见闻 15 / 伙伴 24 / 守护者 15，含 6.0 新增的 4 段途中相遇对话 meet_forest / meet_ice / meet_volcano / meet_sky），五位 Boss 进度全部 3/3，回看台词带说话者（boss_eon_outro「……四力……又连上了……」、boss_moss_intro 6 句、travel_volcano_ember 焰焰「这里我可熟了」）',
      markAll.ids === 59 && markAll.n === 59 && storyFull.summary.includes('已收录对话 59 / 59') && storyFull.entries.length === 59 && storyFull.entries.every((e) => e.unlocked && !e.locked && e.state === '已收录' && e.lockedText === '' && e.lines.length >= 1 && e.lines.every((l) => l.who && l.name && l.text)) &&
      catCount['世界'] === 5 && catCount['见闻'] === 15 && catCount['伙伴'] === 24 && catCount['守护者'] === 15 &&
      ['meet_forest', 'meet_ice', 'meet_volcano', 'meet_sky'].every((id) => storyFull.entries.some((e) => e.id === id && e.cat === '伙伴' && e.lines.length === 4)) &&
      storyFull.cards.every((c) => c.bossProgress === '对话 3/3') &&
      ['boss_moss', 'boss_frost', 'boss_lava', 'boss_sky', 'boss_eon', 'dino', 'narrator'].every((w) => bossWhos.has(w)) &&
      Boolean(eonOutro) && eonOutro.cat === '守护者' && eonOutro.lines.length === 5 && eonOutro.lines[1].who === 'boss_eon' && eonOutro.lines[1].name === '枯寂 · THE WITHERING' && eonOutro.lines[1].text.includes('四力……又连上了') && eonOutro.lines[2].who === 'dino' && eonOutro.lines[2].name === '豆豆' &&
      Boolean(mossIntro) && mossIntro.lines.length === 6 && mossIntro.lines[1].who === 'boss_moss' && mossIntro.lines[1].name === '遗迹守卫 · 苔藓巨像' && mossIntro.lines[1].text.includes('别过来') &&
      Boolean(travelEmber) && travelEmber.lines.length === 3 && travelEmber.lines[0].who === 'ember' && travelEmber.lines[0].name === '焰焰' && travelEmber.lines[0].text.includes('这里我可熟了'),
      JSON.stringify({ mark: markAll, summary: storyFull.summary, cats: catCount, unlocked: storyFull.entries.filter((e) => e.unlocked).length, bosses: storyFull.cards.map((c) => [c.boss, c.bossProgress]), eon: eonOutro && eonOutro.lines.map((l) => l.who) })
    );
    await shot(pg, '77-storybook-full.png');
    await hctx.close();

    // ---------- (E) 脏存档清洗：party / companions / dialogSeen 的非法数据被整理，且已收录对话不重复弹出
    const dirtySave = {
      ...fullSave,
      levels: {
        ...fullSave.levels,
        ice: { cleared: false, stars: 0, best: null },
        volcano: { cleared: false, stars: 0, best: null },
        sky: { cleared: false, stars: 0, best: null },
      },
      companions: ['moss', 'frost', 'moss', 'not-a-companion', 42],
      party: ['moss', 'ghost', 'moss', 'frost', 'ember'],
      dialogSeen: ['world_forest', 'boss_moss_intro', 'world_forest', 'bad id!', 'UPPER', 'x', 123, null, '<script>', 'a'.repeat(45)],
    };
    const dctx2 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await dctx2.addInitScript((v) => {
      try { if (!localStorage.getItem('dino-adventure-save-v1')) localStorage.setItem('dino-adventure-save-v1', JSON.stringify(v)); } catch {}
    }, dirtySave);
    const pgD = await dctx2.newPage();
    watch(pgD);
    await gotoRetry(pgD, BASE, { waitUntil: 'networkidle' });
    await waitFn(pgD, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await pgD.waitForTimeout(420);
    const dirtyClean = await pgD.evaluate(() => ({
      companions: window.__DINO__.save.companions,
      party: window.__DINO__.save.party,
      dialogSeen: window.__DINO__.save.dialogSeen,
    }));
    check(
      '5.0 脏存档清洗：companions 去重并剔除非法项（moss / frost），party 只保留已拥有伙伴、去重并截断到 2 位（moss / frost），dialogSeen 去重并过滤非法 id（只留 world_forest / boss_moss_intro）',
      dirtyClean.companions.length === 2 && dirtyClean.companions[0] === 'moss' && dirtyClean.companions[1] === 'frost' &&
      dirtyClean.party.length === 2 && dirtyClean.party[0] === 'moss' && dirtyClean.party[1] === 'frost' &&
      dirtyClean.dialogSeen.length === 2 && dirtyClean.dialogSeen[0] === 'world_forest' && dirtyClean.dialogSeen[1] === 'boss_moss_intro',
      JSON.stringify(dirtyClean)
    );
    await pgD.click('#btn-level-forest');
    await waitFn(pgD, () => window.__DINO__.state === 'playing' && window.__DINO__.debug.snapshot().levelId === 'forest', null, 4000);
    await pgD.waitForTimeout(300);
    const dirtyDlg = await pgD.evaluate(() => {
      const g = window.__DINO__;
      const d = g.debug.dialog();
      const s = g.debug.snapshot();
      return { active: d.active, queued: d.queued, seen: d.seen, hidden: document.getElementById('dialog').classList.contains('hidden'), companions: s.companions, maxJumps: s.maxJumps };
    });
    check(
      '5.0 清洗后的存档出战：以 moss / frost 同行进入微光森林时，已收录的 world_forest 不再弹出，直接播放新同行的 travel_forest_moss（队列接着 travel_forest_frost），云云不在队伍时只有二段跳',
      dirtyDlg.hidden === false && dirtyDlg.active?.id === 'travel_forest_moss' && dirtyDlg.queued.length === 1 && dirtyDlg.queued[0] === 'travel_forest_frost' && dirtyDlg.seen.length === 2 &&
      dirtyDlg.companions.length === 2 && dirtyDlg.companions[0] === 'moss' && dirtyDlg.companions[1] === 'frost' && dirtyDlg.maxJumps === 2,
      JSON.stringify({ active: dirtyDlg.active?.id, queued: dirtyDlg.queued, seen: dirtyDlg.seen, companions: dirtyDlg.companions, maxJumps: dirtyDlg.maxJumps })
    );
    await dctx2.close();
  });

  // ================================================================ 8i. 6.0 同行之心
  await step('8i. 6.0 同行之心：对话阶段、途中相遇、试炼难度、爽快战斗与手机适配', async () => {
    // ---------- (A) 桌面 1280×720：全新存档
    const freshSave = {
      version: 1,
      settings: { sfx: 0.6, music: 0.3, muted: false },
      stats: { totalCoins: 0, wins: 0, runsStarted: 0 },
      storySeen: true,
      openingSeen: true,
      run: null,
    };
    const actx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await actx.addInitScript((v) => {
      try { if (!localStorage.getItem('dino-adventure-save-v1')) localStorage.setItem('dino-adventure-save-v1', JSON.stringify(v)); } catch {}
    }, freshSave);
    const pa = await actx.newPage();
    watch(pa);
    await gotoRetry(pa, BASE, { waitUntil: 'networkidle' });
    await waitFn(pa, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await pa.waitForTimeout(420);

    const readPhaseUi = () => pa.evaluate(() => {
      const g = window.__DINO__;
      const d = g.debug.dialog();
      const s = g.debug.snapshot();
      const skip = document.getElementById('dialog-skip');
      const sr = skip.getBoundingClientRect();
      const stageEl = document.getElementById('stage');
      const box = document.getElementById('dialog-box');
      const br = box.getBoundingClientRect();
      const stageRect = stageEl.getBoundingClientRect();
      const tip = document.querySelector('.hud-tip');
      return {
        phase: s.dialogPhase,
        active: d.active ? { id: d.active.id, category: d.active.category, index: d.active.index, total: d.active.total } : null,
        queued: d.queued,
        seen: d.seen,
        stagePhase: stageEl.classList.contains('is-dialog-phase'),
        hudPhase: document.getElementById('hud').classList.contains('is-dialog-phase'),
        // 6.1：对话阶段徽章已移除；沿用原字段语义（未处于对话阶段 = true）
        phaseHidden: !stageEl.classList.contains('is-dialog-phase'),
        skipHidden: skip.classList.contains('hidden'),
        skipVisible: sr.width > 0 && sr.height > 0 && getComputedStyle(skip).display !== 'none',
        dialogHidden: document.getElementById('dialog').classList.contains('hidden'),
        dialogId: document.getElementById('dialog').dataset.dialogId || '',
        boxH: Math.round(br.height),
        boxBottomGap: Math.round(stageRect.bottom - br.bottom),
        tipHidden: Boolean(tip && getComputedStyle(tip).display === 'none'),
        invuln: s.player.invulnTimer,
        trial: s.trialTier,
        mul: s.enemyHpMul,
        bossHp: s.bossHp,
        hp: s.hp,
        time: s.time,
        comboHudHidden: document.getElementById('hud-combo').classList.contains('hidden'),
        trialHidden: document.getElementById('hud-trial').classList.contains('hidden'),
      };
    });
    const enemyPos = (s) => s.enemiesAlive.map((e) => `${e.id}@${e.x},${e.y}`).join('|');

    // —— (A1) 对话阶段：剧情对话冻结战斗
    await pa.click('#btn-level-forest');
    await waitFn(pa, () => window.__DINO__.state === 'playing' && window.__DINO__.debug.snapshot().levelId === 'forest', null, 4000);
    await pa.waitForTimeout(260);
    const ph1 = await readPhaseUi();
    check(
      '6.1 对话阶段与极简字幕：踏入微光森林播放旁白 world_forest 时进入对话阶段——贴底字幕条出现（单行高度 ≤ 72px、位于舞台底部地面带内、不遮挡角色），「跳过本段」按钮在字幕条右侧，底部键位提示隐藏；舞台进入 is-dialog-phase，连击条隐藏；首次挑战为标准难度（试炼 Lv.0、敌人生命 ×1、Boss 18 生命）',
      ph1.phase === true && ph1.active?.id === 'world_forest' && ph1.active?.category === 'story' && ph1.stagePhase === true && ph1.hudPhase === true && ph1.skipHidden === false && ph1.skipVisible === true && ph1.dialogHidden === false && ph1.dialogId === 'world_forest' && ph1.boxH <= 72 && ph1.boxBottomGap >= 0 && ph1.boxBottomGap <= 24 && ph1.tipHidden === true && ph1.comboHudHidden === true && ph1.trial === 0 && ph1.mul === 1 && ph1.bossHp === 18 && ph1.trialHidden === true,
      JSON.stringify({ active: ph1.active, stagePhase: ph1.stagePhase, boxH: ph1.boxH, gap: ph1.boxBottomGap, tipHidden: ph1.tipHidden, skipVisible: ph1.skipVisible, trial: ph1.trial, mul: ph1.mul, bossHp: ph1.bossHp })
    );
    await shot(pa, '80-6.0-dialog-phase.png');

    const t0 = await snap(pa);
    const hurtInPhase = await pa.evaluate(() => {
      const g = window.__DINO__;
      g.dino.invulnTimer = 0;
      g.dino.hurtTimer = 0;
      const ok = g.damagePlayer(1, g.dino.centerX + 10, 'enemy');
      return { ok, hp: g.hp };
    });
    await pa.waitForTimeout(700);
    const t1 = await snap(pa);
    check(
      '6.0 对话阶段：剧情对话播放期间计时冻结（0.7 秒内 runTime 不变）、小怪原地停手（位置不变）、豆豆不会受伤（damagePlayer 返回 false 且生命不变）',
      t0.time < 0.05 && Math.abs(t1.time - t0.time) < 0.001 && enemyPos(t1) === enemyPos(t0) && t1.enemiesAlive.length === t0.enemiesAlive.length && hurtInPhase.ok === false && hurtInPhase.hp === 5 && t1.hp === 5 && t1.dialogPhase === true,
      JSON.stringify({ t0: t0.time, t1: t1.time, hurt: hurtInPhase, enemies: t1.enemiesAlive.length })
    );

    // —— (A2) 跳过本段：不收录、退出对话阶段、0.7 秒无敌缓冲
    // 公网延迟下点击往返 + 等待可能超过 0.7 秒缓冲的衰减窗口：在按钮的 pointerdown 处理器之后同步读取 invulnTimer（同一事件循环内）
    await pa.evaluate(() => {
      const btn = document.getElementById('dialog-skip');
      window.__skipInvulnAt = null;
      btn.addEventListener('pointerdown', () => { window.__skipInvulnAt = window.__DINO__.dino.invulnTimer; }, { once: true });
    });
    await pa.click('#dialog-skip');
    await pa.waitForTimeout(120);
    const skip1 = await readPhaseUi();
    const skipInvulnAt = await pa.evaluate(() => window.__skipInvulnAt);
    check(
      '6.0 跳过本段：点击「跳过本段」立即结束当前对话——world_forest 未读台词不记入已收录、对话阶段结束、对话框隐藏、舞台退出 is-dialog-phase，并给豆豆 0.7 秒无敌缓冲（跳过瞬间 invulnTimer 在 0.69～0.7 之间）',
      skip1.active === null && skip1.seen.includes('world_forest') === false && skip1.phase === false && skip1.dialogHidden === true && skip1.stagePhase === false && skip1.phaseHidden === true && skip1.skipHidden === true && skipInvulnAt >= 0.69 && skipInvulnAt <= 0.7,
      JSON.stringify({ active: skip1.active, seen: skip1.seen, phase: skip1.phase, invulnAt: skipInvulnAt, invuln: skip1.invuln, hidden: skip1.dialogHidden, skipHidden: skip1.skipHidden, phaseHidden: skip1.phaseHidden })
    );

    // —— (A3) 对话结束缓冲：播完（收录）后给 0.7 秒无敌
    const flush1 = await pa.evaluate(() => {
      const g = window.__DINO__;
      g.dino.invulnTimer = 0;
      g.debug.startDialog('world_forest');
      const done = g.debug.flushDialog();
      return { done, invuln: g.dino.invulnTimer, phase: g.debug.snapshot().dialogPhase };
    });
    await pa.waitForTimeout(100);
    const afterFlush = await readPhaseUi();
    check(
      '6.0 对话结束缓冲：旁白播完（收录 world_forest）后退出对话阶段、对话框与提示隐藏，并获得约 0.7 秒无敌缓冲（避免恢复战斗的瞬间被偷袭）',
      flush1.done.includes('world_forest') && flush1.phase === false && flush1.invuln >= 0.69 && afterFlush.seen.includes('world_forest') && afterFlush.phase === false && afterFlush.dialogHidden === true && afterFlush.stagePhase === false && afterFlush.phaseHidden === true && afterFlush.skipHidden === true && afterFlush.invuln > 0.05,
      JSON.stringify({ flush: flush1, invuln: afterFlush.invuln, seen: afterFlush.seen, skipHidden: afterFlush.skipHidden, phaseHidden: afterFlush.phaseHidden })
    );
    await pa.waitForTimeout(750);

    // —— (A4) 区域见闻（lore）不冻结战斗
    const lore0 = await pa.evaluate(() => {
      window.__DINO__.debug.startDialog('lore_ice_frostfield');
      return window.__DINO__.debug.dialog().active;
    });
    await pa.waitForTimeout(120);
    const loreA = await readPhaseUi();
    await pa.waitForTimeout(520);
    const loreB = await readPhaseUi();
    check(
      '6.0 区域见闻不冻结战斗：自动播放的见闻 lore_ice_frostfield 显示时 dialogPhase 仍为 false——不显示「对话阶段」提示与「跳过本段」按钮，计时继续走（0.5 秒内 runTime 明显增加）',
      lore0?.id === 'lore_ice_frostfield' && lore0?.category === 'lore' && loreA.phase === false && loreA.dialogHidden === false && loreA.dialogId === 'lore_ice_frostfield' && loreA.phaseHidden === true && loreA.skipHidden === true && loreA.stagePhase === false && loreB.time - loreA.time > 0.35 && loreB.phase === false,
      JSON.stringify({ active: lore0?.id, phase: loreA.phase, phaseHidden: loreA.phaseHidden, skipHidden: loreA.skipHidden, dt: +(loreB.time - loreA.time).toFixed(2) })
    );
    await pa.evaluate(() => window.__DINO__.debug.flushDialog());
    await pa.waitForTimeout(120);

    // —— (A5) 瞬时鼓励台词（transient）不冻结战斗
    const trans = await pa.evaluate(() => {
      const g = window.__DINO__;
      g.queueDialog({ id: 'cheer_test', category: 'companion', title: '测试鼓励', lines: [{ who: 'moss', text: '加油！' }], transient: true, onlyOnce: false });
      return g.debug.dialog().active;
    });
    await pa.waitForTimeout(120);
    const transUi = await readPhaseUi();
    check(
      '6.0 瞬时鼓励台词不冻结战斗：Boss 二阶段的伙伴鼓励（transient）显示时 dialogPhase 为 false，不显示对话阶段提示与跳过按钮',
      trans?.id === 'cheer_test' && transUi.active?.id === 'cheer_test' && transUi.phase === false && transUi.dialogHidden === false && transUi.phaseHidden === true && transUi.skipHidden === true && transUi.stagePhase === false,
      JSON.stringify({ active: transUi.active, phase: transUi.phase, phaseHidden: transUi.phaseHidden, skipHidden: transUi.skipHidden })
    );
    await pa.evaluate(() => window.__DINO__.debug.flushDialog());
    await pa.waitForTimeout(120);

    // —— (A6) 途中相遇 + 剧情对话优先于区域见闻
    const enc0 = await snap(pa);
    await pa.evaluate(() => window.__DINO__.debug.startDialog('lore_ice_frostfield'));
    await pa.waitForTimeout(80);
    await tp(pa, 5110);
    await waitFn(pa, () => window.__DINO__.debug.dialog().active?.id === 'meet_forest', null, 1500).catch(() => {});
    await pa.waitForTimeout(200);
    const encUi = await readPhaseUi();
    const encSnap = await snap(pa);
    const encDom = await pa.evaluate(() => ({
      category: document.getElementById('dialog').dataset.category || '',
      dialogId: document.getElementById('dialog').dataset.dialogId || '',
      text: document.getElementById('dialog-text')?.textContent.trim() || '',
      name: document.getElementById('dialog-name')?.textContent.trim() || '',
      progress: document.getElementById('dialog-progress')?.textContent.trim() || '',
    }));
    check(
      '6.0 途中相遇：走到微光森林的相遇点（苔苔 x=5110）触发 meet_forest——剧情对话优先于区域见闻（正在播的见闻被收起），对话框显示相遇第 1 句（伙伴 / 1 / 4），对话阶段生效（提示与跳过按钮出现），encounter.state 变为 talking、尚未加入同行',
      enc0.encounter?.companionId === 'moss' && enc0.encounter?.x === 5110 && enc0.encounter?.state === 'waiting' && encUi.active?.id === 'meet_forest' && encUi.active?.category === 'companion' && encUi.phase === true && encUi.stagePhase === true && encUi.phaseHidden === false && encUi.skipHidden === false && encUi.dialogHidden === false && encDom.category === 'companion' && encDom.dialogId === 'meet_forest' && encDom.progress === '1 / 4' && encDom.text.length > 0 && encSnap.encounter?.state === 'talking' && encSnap.guests.length === 0,
      JSON.stringify({ enc0: enc0.encounter, active: encUi.active, queued: encUi.queued, phase: encUi.phase, dom: encDom, state: encSnap.encounter?.state })
    );
    await shot(pa, '81-6.0-encounter-dialog.png');

    // —— (A7) 跳过相遇对话：伙伴同样加入同行（guest）+ 写入进行中存档
    await pa.click('#dialog-skip');
    await pa.waitForTimeout(150);
    const joinUi = await readPhaseUi();
    const joinSnap = await snap(pa);
    const joinDom = await pa.evaluate(() => ({
      toast: document.getElementById('toast').textContent.trim(),
      saved: JSON.parse(localStorage.getItem('dino-adventure-save-v1') || 'null'),
    }));
    check(
      '6.0 同行伙伴（跳过相遇对话）：跳过 meet_forest 后苔苔仍以同行伙伴身份加入——guests 含 moss、encounter.state 变为 joined、提示「苔苔加入了同行！本关内它会一直陪着你」、退出对话阶段、未读台词不收录；同行伙伴写入进行中存档 save.run.guests（出战队伍仍为空，只有二段跳）',
      joinUi.active?.id !== 'meet_forest' && joinUi.phase === false && joinUi.seen.includes('meet_forest') === false && joinSnap.guests.length === 1 && joinSnap.guests[0] === 'moss' && joinSnap.encounter?.state === 'joined' && joinDom.toast.includes('苔苔加入了同行') && joinDom.toast.includes('本关内它会一直陪着你') && Array.isArray(joinDom.saved?.run?.guests) && joinDom.saved.run.guests.includes('moss') && joinSnap.maxJumps === 2 && joinSnap.companions.length === 0,
      JSON.stringify({ active: joinUi.active?.id, phase: joinUi.phase, guests: joinSnap.guests, state: joinSnap.encounter?.state, toast: joinDom.toast, savedGuests: joinDom.saved?.run?.guests, maxJumps: joinSnap.maxJumps })
    );
    await pa.evaluate(() => window.__DINO__.debug.flushDialog());
    await pa.waitForTimeout(120);

    // —— (A8) 同行伙伴助力：非终章关卡同样生效（苔苔治疗）
    const aid = await pa.evaluate(() => {
      const g = window.__DINO__;
      g.hp = 3;
      g.debug.setCompanionTimer('moss', 0);
      g.debug.companionTick(0.4);
      const s = g.debug.snapshot();
      return { hp: g.hp, timer: s.companionTimer.moss, guests: s.guests, companions: s.companions };
    });
    check(
      '6.0 同行伙伴助力：非终章关卡里，本关相遇的同行伙伴（苔苔）同样提供助力——生命 3 时计时器归零后立刻治疗 +1（生命 4），冷却重置为 24 秒；出战队伍为空也不影响',
      aid.hp === 4 && aid.timer > 22 && aid.timer <= 24 && aid.guests.includes('moss') && aid.companions.length === 0,
      JSON.stringify(aid)
    );

    // —— (A9) 爽快战斗·连击：真实尾击连续命中
    await tp(pa, 1000);
    await pa.waitForTimeout(120);
    let cs = await snap(pa);
    const slimeA = cs.enemiesAlive.find((e) => e.id === 'slime_1');
    await pa.evaluate(() => {
      const g = window.__DINO__;
      const e = g.level.enemies.find((x) => x.id === 'slime_1');
      if (e) { e.hp = 14; e.maxHp = Math.max(e.maxHp || 1, 14); }
      g.dino.invulnTimer = 2.6;
      g.dino.shieldTimer = 0;
      g.combo = { count: 0, timer: 0, best: 0 };
    });
    await place(pa, slimeA.x - 58, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
    await pa.waitForTimeout(50);
    await pa.keyboard.press('KeyJ');
    await waitFn(pa, () => window.__DINO__.debug.snapshot().combo.count >= 1, null, 900);
    await waitFn(pa, () => window.__DINO__.debug.snapshot().player.attackCooldown <= 0.02, null, 1600);
    cs = await snap(pa);
    const slimeB = cs.enemiesAlive.find((e) => e.id === 'slime_1');
    if (slimeB) await place(pa, slimeB.x - 58, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
    await pa.waitForTimeout(50);
    await pa.keyboard.press('KeyJ');
    await waitFn(pa, () => window.__DINO__.debug.snapshot().combo.count >= 2, null, 900);
    await pa.waitForTimeout(110);
    const comboSnap = await snap(pa);
    const comboHud = await pa.evaluate(() => {
      const el = document.getElementById('hud-combo');
      const fill = document.getElementById('hud-combo-fill');
      const cnt = document.getElementById('hud-combo-count');
      return { hidden: el.classList.contains('hidden'), hot: el.classList.contains('is-hot'), count: cnt.textContent.trim(), dataset: el.dataset.count || '', fill: fill.style.transform || '' };
    });
    check(
      '6.0 爽快战斗·连击：真实尾击连续命中史莱姆累积连击（×2，2.4 秒计时），HUD 连击条出现并显示「×2」与剩余时间进度条（scaleX）',
      comboSnap.combo.count === 2 && comboSnap.combo.best >= 2 && comboSnap.combo.timer > 1.4 && comboHud.hidden === false && comboHud.hot === false && comboHud.count === '×2' && comboHud.dataset === '2' && /^scaleX\(/.test(comboHud.fill),
      JSON.stringify({ combo: comboSnap.combo, hud: comboHud })
    );
    await shot(pa, '82-6.0-combo.png');

    await pa.waitForTimeout(2750);
    const comboGone = await snap(pa);
    const comboHidden = await pa.evaluate(() => document.getElementById('hud-combo').classList.contains('hidden'));
    check(
      '6.0 爽快战斗·连击：2.4 秒内没有新的命中，连击清零且 HUD 连击条自动隐藏（最佳连击记录保留）',
      comboGone.combo.count === 0 && comboGone.combo.best >= 2 && comboHidden === true,
      JSON.stringify({ combo: comboGone.combo, hidden: comboHidden })
    );

    // —— (A10) 爽快战斗·打击感：返还冷却、顿帧、冲击波、连击赞美、击破回馈
    const feel = await pa.evaluate(() => {
      const g = window.__DINO__;
      const enemy = g.level.enemies.find((e) => e.alive && e.type !== 'boss' && e.id !== 'slime_1');
      if (!enemy) return null;
      enemy.hp = 80;
      enemy.maxHp = Math.max(enemy.maxHp || 1, 80);
      g.combo = { count: 0, timer: 0, best: 0 };
      g.dino.attackCooldown = 0.3;
      const beforeCd = g.dino.attackCooldown;
      const beforeShock = g.shockwaves.length;
      g.hitStop = 0;
      g._hitEnemy(enemy, 1, 1, 'melee');
      const afterCd = g.dino.attackCooldown;
      const heavyStop = g.hitStop;
      const heavyShock = g.shockwaves.length - beforeShock;
      const heavyRadius = g.shockwaves[g.shockwaves.length - 1]?.maxRadius || 0;
      for (let i = 0; i < 9; i += 1) g._hitEnemy(enemy, 1, 1, 'melee');
      const count10 = g.combo.count;
      const praise10 = g.floatingTexts.some((t) => String(t.text).includes('连击不断！') && String(t.text).includes('×10'));
      g.hitStop = 0;
      const beforeKill = g.shockwaves.length;
      enemy.hp = 1;
      g._hitEnemy(enemy, 5, 1, 'melee');
      const killStop = g.hitStop;
      const killShock = g.shockwaves[g.shockwaves.length - 1] || {};
      const killShockCount = g.shockwaves.length - beforeKill;
      return {
        beforeCd, afterCd, heavyStop, heavyShock, heavyRadius, count10, praise10,
        killStop, killShockRadius: killShock.maxRadius || 0, killShockCount, killed: enemy.alive === false, countAfterKill: g.combo.count, enemyId: enemy.id,
      };
    });
    await pa.waitForTimeout(130);
    const hotHud = await pa.evaluate(() => {
      const el = document.getElementById('hud-combo');
      const cnt = document.getElementById('hud-combo-count');
      return { hidden: el.classList.contains('hidden'), hot: el.classList.contains('is-hot'), count: cnt.textContent.trim(), dataset: el.dataset.count || '' };
    });
    check(
      '6.0 爽快战斗·打击感：尾击命中返还 0.09 秒冷却（0.30 → 0.21）、触发顿帧（hitStop > 0）与冲击波（maxRadius 40）；连续命中 10 次弹出「连击不断！ ×10」，HUD 连击条进入炽热态（is-hot，≥ ×10）',
      Boolean(feel) && Math.abs((feel.beforeCd - feel.afterCd) - 0.09) < 0.002 && feel.heavyStop > 0.05 && feel.heavyShock >= 1 && feel.heavyRadius === 40 && feel.count10 === 10 && feel.praise10 === true && hotHud.hidden === false && hotHud.hot === true && /^×\d+$/.test(hotHud.count) && Number(hotHud.dataset) >= 10,
      JSON.stringify({ feel, hotHud })
    );
    check(
      '6.0 爽快战斗·击破回馈：击败小怪触发收尾顿帧（hitStop ≥ 0.035）与扩散冲击波（maxRadius 52），连击计数继续累加（11 连击）',
      Boolean(feel) && feel.killed === true && feel.killStop >= 0.035 && feel.killShockRadius === 52 && feel.killShockCount >= 1 && feel.countAfterKill === 11,
      JSON.stringify({ killed: feel?.killed, killStop: feel?.killStop, radius: feel?.killShockRadius, count: feel?.countAfterKill, id: feel?.enemyId })
    );

    // —— (A11) 受伤中断连击
    const hurtCombo = await pa.evaluate(() => {
      const g = window.__DINO__;
      g.dino.invulnTimer = 0;
      g.dino.hurtTimer = 0;
      g.dino.dashTimer = 0;
      g.dino.shieldTimer = 0;
      g.hp = 5;
      const before = g.combo.count;
      const ok = g.damagePlayer(1, g.dino.centerX + 12, 'enemy');
      return { ok, before, hp: g.hp, combo: g.combo.count, timer: g.combo.timer };
    });
    check(
      '6.0 爽快战斗·连击中断：豆豆受伤时连击清零（11 → 0），生命 5 → 4',
      hurtCombo.before === 11 && hurtCombo.ok === true && hurtCombo.hp === 4 && hurtCombo.combo === 0 && hurtCombo.timer === 0,
      JSON.stringify(hurtCombo)
    );
    await pa.evaluate(() => { const g = window.__DINO__; g.hp = 5; g.dino.invulnTimer = 1.2; g.dino.hurtTimer = 0; });

    // —— (A12) 守护者初醒顶掉区域见闻；对话阶段 Boss 停手；抢先击败时跳过初醒直接接上「和解」
    await pa.evaluate(() => window.__DINO__.debug.startDialog('lore_volcano_frontier'));
    await pa.waitForTimeout(80);
    await tp(pa, 6100);
    await waitFn(pa, () => window.__DINO__.debug.snapshot().bossAwake === true, null, 1500);
    await waitFn(pa, () => window.__DINO__.debug.dialog().active?.id === 'boss_moss_intro', null, 1200).catch(() => {});
    await pa.waitForTimeout(160);
    const bossUi = await readPhaseUi();
    const bossSnap = await snap(pa);
    check(
      '6.0 守护者初醒：唤醒遗迹守卫时 boss_moss_intro 立刻顶掉正在播放的区域见闻（剧情对话优先），对话阶段生效、提示与跳过按钮出现，Boss 进入战斗状态（18 / 18，标准难度）',
      bossUi.active?.id === 'boss_moss_intro' && bossUi.active?.category === 'boss' && bossUi.phase === true && bossUi.stagePhase === true && bossUi.phaseHidden === false && bossUi.skipHidden === false && bossSnap.bossAwake === true && bossSnap.bossHp === 18 && bossSnap.trialTier === 0 && bossUi.queued.every((id) => !id.startsWith('boss_')),
      JSON.stringify({ active: bossUi.active, phase: bossUi.phase, bossAwake: bossSnap.bossAwake, bossHp: bossSnap.bossHp, queued: bossUi.queued })
    );
    await shot(pa, '83-6.0-boss-dialog.png');
    const bossT0 = await snap(pa);
    await pa.waitForTimeout(600);
    const bossT1 = await snap(pa);
    check(
      '6.0 对话阶段：守护者初醒对话播放期间 Boss 停手（0.6 秒内攻击保持 idle、生命不变、豆豆不受伤），计时继续冻结',
      bossT1.bossAttack === 'idle' && bossT1.bossHp === bossT0.bossHp && bossT1.hp === 5 && Math.abs(bossT1.time - bossT0.time) < 0.001 && bossT1.dialogPhase === true,
      JSON.stringify({ atk: [bossT0.bossAttack, bossT1.bossAttack], hp: bossT1.hp, dt: +(bossT1.time - bossT0.time).toFixed(3) })
    );
    await pa.evaluate(() => window.__DINO__.debug.hurtBoss(999));
    await pa.waitForTimeout(200);
    const outroUi = await readPhaseUi();
    const outroSnap = await snap(pa);
    check(
      '6.0 守护者和解优先：抢先击败 Boss 时，未播完的 boss_moss_intro 被跳过（不收录），立刻接上 boss_moss_outro「和解」并保持对话阶段',
      outroSnap.bossDefeated === true && outroUi.active?.id === 'boss_moss_outro' && outroUi.phase === true && outroUi.seen.includes('boss_moss_intro') === false && outroUi.queued.every((id) => !id.startsWith('boss_')),
      JSON.stringify({ active: outroUi.active?.id, phase: outroUi.phase, seen: outroUi.seen, queued: outroUi.queued, defeated: outroSnap.bossDefeated })
    );
    const outroFlushInvuln = await pa.evaluate(() => { window.__DINO__.debug.flushDialog(); return window.__DINO__.dino.invulnTimer; });
    await pa.waitForTimeout(100);
    const outroDone = await readPhaseUi();
    check(
      '6.0 守护者和解：播完 boss_moss_outro 后收录该段、退出对话阶段并给 0.7 秒无敌缓冲（播完瞬间 invulnTimer ≥ 0.69）',
      outroDone.seen.includes('boss_moss_outro') === true && outroDone.seen.includes('boss_moss_intro') === false && outroDone.phase === false && outroDone.dialogHidden === true && outroFlushInvuln >= 0.69 && outroDone.invuln > 0.05,
      JSON.stringify({ seen: outroDone.seen, phase: outroDone.phase, flushInvuln: outroFlushInvuln, invuln: outroDone.invuln })
    );

    // —— (A13) 首次通关（标准难度）：无试炼加成；重新挑战进入「试炼 Lv.1」
    await tp(pa, 6950);
    await blur(pa);
    await pa.keyboard.down('ArrowRight');
    await waitFn(pa, () => ['victory', 'result'].includes(window.__DINO__.state), null, 2500);
    await pa.keyboard.up('ArrowRight');
    await waitFn(pa, () => window.__DINO__.state === 'result', null, 4000);
    await pa.waitForTimeout(320);
    const win1 = await snap(pa);
    const win1Ui = await pa.evaluate(() => ({
      score: document.getElementById('result-score').innerText.replace(/\s+/g, ' ').trim(),
      clears: window.__DINO__.save.levels?.forest?.clears,
    }));
    const w1 = win1.lastResult || {};
    check(
      '6.0 试炼难度·首次通关：标准难度（试炼 Lv.0）通关微光森林——结算无试炼加成（trialBonus 0）、通关次数记为 1、奖励 = 金币 + 通关 + 星级 + 首通，结算面板不出现「试炼 Lv.」条目，苔苔正式加入队伍',
      win1.state === 'result' && w1.won === true && w1.trialTier === 0 && w1.trialBonus === 0 && w1.clears === 1 && w1.rewardTotal === w1.clearBonus + w1.starBonus + w1.firstClearBonus + w1.coins && win1Ui.clears === 1 && !win1Ui.score.includes('试炼 Lv.') && win1.saveLevels?.forest?.clears === 1 && win1.saveLevels?.forest?.cleared === true && win1.companionOwned?.includes('moss'),
      JSON.stringify({ trialTier: w1.trialTier, trialBonus: w1.trialBonus, clears: w1.clears, total: w1.rewardTotal, parts: [w1.clearBonus, w1.starBonus, w1.firstClearBonus, w1.coins], score: win1Ui.score.slice(0, 160) })
    );

    await pa.click('#btn-result-retry');
    await waitFn(pa, () => window.__DINO__.state === 'playing' && window.__DINO__.debug.snapshot().levelId === 'forest', null, 4000);
    await pa.waitForTimeout(300);
    const retryDlg = await pa.evaluate(() => window.__DINO__.debug.dialog());
    await pa.evaluate(() => window.__DINO__.debug.flushDialog());
    await pa.waitForTimeout(140);
    const trial1 = await snap(pa);
    const trial1Ui = await pa.evaluate(() => {
      const chip = document.getElementById('hud-trial');
      const txt = document.getElementById('hud-trial-text');
      return {
        hidden: chip.classList.contains('hidden'),
        text: txt.textContent.trim(),
        title: chip.getAttribute('title') || '',
        aria: chip.getAttribute('aria-label') || '',
        centerTrial: document.getElementById('hud-center').classList.contains('has-trial'),
      };
    });
    const slimeT1 = trial1.enemiesAlive.find((e) => e.id === 'slime_1');
    check(
      '6.0 试炼难度·Lv.1：通关一次后重新挑战微光森林——先播放新同行苔苔的专属对话 travel_forest_moss，之后进入试炼 Lv.1（敌人与 Boss 生命 ×1.25：Boss 18 → 23、史莱姆 2 → 3），HUD 出现「试炼 Lv.1」徽章（title / aria 写明 ×1.25 与通关奖励 +30%）',
      retryDlg.active?.id === 'travel_forest_moss' && retryDlg.queued.length === 0 && trial1.trialTier === 1 && trial1.enemyHpMul === 1.25 && trial1.bossHp === 23 && slimeT1?.hp === 3 && trial1Ui.hidden === false && trial1Ui.text === '试炼 Lv.1' && trial1Ui.title.includes('×1.25') && trial1Ui.title.includes('+30%') && trial1Ui.aria.includes('试炼难度 Lv.1') && trial1Ui.centerTrial === true,
      JSON.stringify({ dlg: retryDlg.active?.id, tier: trial1.trialTier, mul: trial1.enemyHpMul, bossHp: trial1.bossHp, slimeHp: slimeT1?.hp, hud: trial1Ui })
    );
    await shot(pa, '84-6.0-trial-hud.png');

    // —— (A14) 试炼 Lv.1 再通关：结算出现试炼加成、通关次数累计
    await tp(pa, 6100);
    await waitFn(pa, () => window.__DINO__.debug.snapshot().bossAwake === true, null, 1500);
    await pa.waitForTimeout(200);
    const bossDlg2 = await pa.evaluate(() => window.__DINO__.debug.dialog().active?.id || '');
    await pa.evaluate(() => window.__DINO__.debug.flushDialog());
    await pa.waitForTimeout(100);
    await pa.evaluate(() => window.__DINO__.debug.hurtBoss(999));
    await pa.waitForTimeout(220);
    await pa.evaluate(() => window.__DINO__.debug.flushDialog());
    await pa.waitForTimeout(100);
    await tp(pa, 6950);
    await blur(pa);
    await pa.keyboard.down('ArrowRight');
    await waitFn(pa, () => ['victory', 'result'].includes(window.__DINO__.state), null, 2500);
    await pa.keyboard.up('ArrowRight');
    await waitFn(pa, () => window.__DINO__.state === 'result', null, 4000);
    await pa.waitForTimeout(320);
    const win2 = await snap(pa);
    const win2Ui = await pa.evaluate(() => ({
      score: document.getElementById('result-score').innerText.replace(/\s+/g, ' ').trim(),
      clears: window.__DINO__.save.levels?.forest?.clears,
      wallet: window.__DINO__.save.wallet,
    }));
    const w2 = win2.lastResult || {};
    const base2 = (w2.rewardTotal || 0) - (w2.trialBonus || 0);
    check(
      '6.0 试炼难度·Lv.1 奖励：试炼 Lv.1 下再次通关微光森林——结算出现「试炼 Lv.1 +N」加成（N = round(基础奖励 × 30%)）、奖励合计 = 通关 + 星级 + 本局金币 + 试炼加成并计入钱包、通关次数累计为 2（下一轮试炼 Lv.2）',
      bossDlg2 === 'boss_moss_intro' && win2.state === 'result' && w2.trialTier === 1 && w2.trialBonus > 0 && w2.trialBonus === Math.round(base2 * 0.3) && w2.rewardTotal === w2.clearBonus + w2.starBonus + w2.coins + w2.trialBonus && w2.clears === 2 && win2Ui.score.includes(`试炼 Lv.1 +${w2.trialBonus}`) && win2Ui.clears === 2 && win2Ui.wallet === w2.wallet && win2.saveLevels?.forest?.clears === 2,
      JSON.stringify({ bossDlg2, tier: w2.trialTier, bonus: w2.trialBonus, base: base2, total: w2.rewardTotal, clears: w2.clears, parts: [w2.clearBonus, w2.starBonus, w2.coins, w2.firstClearBonus], score: win2Ui.score.slice(0, 200) })
    );
    await shot(pa, '85-6.0-trial-result.png');

    // —— (A15) 首页 / 关卡选择 / 世界地图的试炼展示
    await pa.click('#btn-result-home');
    await waitFn(pa, () => window.__DINO__.state === 'menu', null, 3000);
    await pa.waitForTimeout(460);
    const homeTrial = await pa.evaluate(() => ({
      subs: Array.from(document.querySelectorAll('.record-sub')).map((n) => n.textContent.replace(/\s+/g, ' ').trim()),
    }));
    await pa.click('#btn-map');
    await pa.waitForSelector('#overlay-adventure', { state: 'visible' });
    await pa.waitForTimeout(260);
    await pa.click('.adv-tab[data-tab="levels"]');
    await pa.waitForTimeout(240);
    const levelUi = await pa.evaluate(() => Array.from(document.querySelectorAll('.level-card')).map((c) => ({
      id: c.dataset.level || '',
      trial: c.querySelector('.level-trial')?.getAttribute('data-trial') ?? '',
      trialCls: c.querySelector('.level-trial')?.className || '',
      trialText: c.querySelector('.level-trial')?.textContent.replace(/\s+/g, ' ').trim() || '',
      status: c.querySelector('.level-status')?.textContent.trim() || '',
    })));
    await shot(pa, '86-6.0-trial-cards.png');
    await pa.click('.adv-tab[data-tab="map"]');
    await pa.waitForTimeout(240);
    const mapUi = await pa.evaluate(() => Array.from(document.querySelectorAll('.world-node')).map((n) => ({ world: n.dataset.world || '', cond: n.querySelector('.world-cond')?.textContent.trim() || '' })));
    const forestCard = levelUi.find((c) => c.id === 'forest');
    const iceCard = levelUi.find((c) => c.id === 'ice');
    check(
      '6.0 试炼难度·界面：首页记录行与关卡选择卡显示「已通关 2 次 · 试炼 Lv.2（敌人生命 ×1.5 · 通关奖励 +60%）」；未通关的冰雪洞穴标注「首次挑战为标准难度…最高 Lv.5」；世界地图森林节点显示「试炼 Lv.2」',
      homeTrial.subs.some((t) => t.includes('试炼 Lv.2')) && forestCard && forestCard.trial === '2' && forestCard.trialText.includes('已通关 2 次') && forestCard.trialText.includes('试炼 Lv.2') && forestCard.trialText.includes('×1.5') && forestCard.trialText.includes('+60%') && iceCard && iceCard.trial === '0' && iceCard.trialCls.includes('is-fresh') && iceCard.trialText.includes('首次挑战为标准难度') && iceCard.trialText.includes('试炼 Lv.1') && iceCard.trialText.includes('最高 Lv.5') && mapUi.find((n) => n.world === 'forest')?.cond.includes('试炼 Lv.2'),
      JSON.stringify({ subs: homeTrial.subs, forest: forestCard, ice: iceCard, map: mapUi.map((n) => [n.world, n.cond]) })
    );
    await actx.close();

    // ---------- (B) 脏存档：试炼等级封顶 / 旧存档补 clears / 未通关清零 / run.guests 清洗
    const dNow = Date.now();
    const dBest = (score) => ({ score, time: 80, coins: 20, fruits: 8, fruitTotal: 8, completedAt: dNow });
    const dirtySave = {
      version: 1,
      settings: { sfx: 0.6, music: 0.3, muted: false },
      stats: { totalCoins: 100, wins: 2, runsStarted: 2 },
      storySeen: true,
      openingSeen: true,
      levels: {
        forest: { cleared: true, stars: 3, best: dBest(2400), clears: 9 },
        ice: { cleared: false, stars: 0, best: null, clears: 5 },
        volcano: { cleared: true, stars: 2, best: dBest(1800) },
      },
      companions: ['moss', 'frost'],
      party: ['moss', 'frost'],
      dialogSeen: ['world_forest', 'world_ice', 'world_volcano', 'travel_forest_moss', 'travel_forest_frost'],
      run: { active: true, levelId: 'forest', guests: ['moss', 'moss', 'ghost', 42, 'frost', 'ember', 'aeri'], coins: 3, hp: 4, checkpointIndex: 0, fruits: 0, time: 12, collected: [], defeated: [] },
    };
    const dctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await dctx.addInitScript((v) => {
      try { if (!localStorage.getItem('dino-adventure-save-v1')) localStorage.setItem('dino-adventure-save-v1', JSON.stringify(v)); } catch {}
    }, dirtySave);
    const pd = await dctx.newPage();
    watch(pd);
    await gotoRetry(pd, BASE, { waitUntil: 'networkidle' });
    await waitFn(pd, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await pd.waitForTimeout(380);
    const dClean = await pd.evaluate(() => {
      const s = window.__DINO__.save;
      return {
        forest: s.levels.forest, ice: s.levels.ice, volcano: s.levels.volcano, sky: s.levels.sky, genesis: s.levels.genesis,
        guests: s.run?.guests || null, runActive: Boolean(s.run?.active),
      };
    });
    check(
      '6.0 脏存档清洗：clears 夹紧到 0–99（森林 9 次 → 试炼 Lv.5 封顶）；未通关的冰洞 clears 归零（5 → 0）；旧存档已通关但无 clears 的火山补记为 1 次（试炼 Lv.1）；run.guests 去重、剔除非伙伴项并截断到 4 位（moss / frost / ember / aeri）',
      dClean.forest.clears === 9 && dClean.ice.clears === 0 && dClean.ice.cleared === false && dClean.volcano.clears === 1 && dClean.volcano.cleared === true && dClean.sky.clears === 0 && dClean.genesis.clears === 0 && Array.isArray(dClean.guests) && dClean.guests.length === 4 && dClean.guests.join(',') === 'moss,frost,ember,aeri' && dClean.runActive === true,
      JSON.stringify({ forest: dClean.forest.clears, ice: [dClean.ice.cleared, dClean.ice.clears], volcano: dClean.volcano.clears, guests: dClean.guests })
    );
    await pd.click('#btn-continue');
    await waitFn(pd, () => window.__DINO__.state === 'playing' && window.__DINO__.debug.snapshot().levelId === 'forest', null, 4000);
    await pd.waitForTimeout(320);
    const dRun = await pd.evaluate(() => {
      const g = window.__DINO__;
      const s = g.debug.snapshot();
      const chip = document.getElementById('hud-trial');
      return {
        guests: s.guests, maxJumps: s.maxJumps, companions: s.companions, companionsOwned: s.companionOwned, trialTier: s.trialTier, mul: s.enemyHpMul, bossHp: s.bossHp,
        slimeHp: s.enemiesAlive.find((e) => e.id === 'slime_1')?.hp ?? 0,
        encounter: s.encounter, dialog: s.dialog?.id || '',
        chipHidden: chip.classList.contains('hidden'), chipText: document.getElementById('hud-trial-text').textContent.trim(), chipTitle: chip.getAttribute('title') || '',
        timer: s.companionTimer,
      };
    });
    check(
      '6.0 读档续玩·同行伙伴与试炼封顶：继续森林存档——火山已通关自动补齐焰焰并接替最早加入的苔苔出战（出战 霜霜 / 焰焰，苔苔仍在队伍中），同行伙伴恢复为存档中剩余的苔苔与云云并可三段跳（maxJumps 3），不再生成相遇点；新出战但未收录专属对话的焰焰自动播放 travel_forest_ember（对话阶段）；试炼 Lv.5 封顶（敌人与 Boss 生命 ×2.25：Boss 18 → 41、史莱姆 2 → 5），HUD 徽章显示「试炼 Lv.5」与 ×2.25 / +150%',
      dRun.guests.join(',') === 'moss,aeri' && dRun.maxJumps === 3 && dRun.companions.join(',') === 'frost,ember' && dRun.companionsOwned.includes('moss') && dRun.encounter === null && dRun.trialTier === 5 && dRun.mul === 2.25 && dRun.bossHp === 41 && dRun.slimeHp === 5 && dRun.chipHidden === false && dRun.chipText === '试炼 Lv.5' && dRun.chipTitle.includes('×2.25') && dRun.chipTitle.includes('+150%') && dRun.dialog === 'travel_forest_ember' && typeof dRun.timer.moss === 'number' && typeof dRun.timer.aeri === 'number',
      JSON.stringify({ guests: dRun.guests, maxJumps: dRun.maxJumps, companions: dRun.companions, owned: dRun.companionsOwned, trial: [dRun.trialTier, dRun.mul, dRun.bossHp], slimeHp: dRun.slimeHp, chip: [dRun.chipText, dRun.chipTitle], timer: dRun.timer, enc: dRun.encounter, dialog: dRun.dialog })
    );
    await shot(pd, '87-6.0-trial-lv5.png');
    await dctx.close();

    // ---------- (C) 手机横屏 568×320（触屏）：布局、触控目标尺寸、全屏切换与对话阶段
    const mobOpts = {
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 1,
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36',
    };
    const mobCtx = await browser.newContext({ viewport: { width: 568, height: 320 }, ...mobOpts });
    await mobCtx.addInitScript((v) => {
      try { if (!localStorage.getItem('dino-adventure-save-v1')) localStorage.setItem('dino-adventure-save-v1', JSON.stringify(v)); } catch {}
    }, freshSave);
    const pm = await mobCtx.newPage();
    watch(pm);
    await gotoRetry(pm, BASE, { waitUntil: 'networkidle' });
    await waitFn(pm, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await pm.waitForTimeout(560);
    const mobHome = await pm.evaluate(() => {
      const r = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
      const vp = window.__DINO__.debug.viewport();
      const tb = getComputedStyle(document.documentElement).getPropertyValue('--tb-boost').trim();
      const hint = document.getElementById('rotate-hint');
      return {
        vw: window.innerWidth, vh: window.innerHeight, scrollW: document.documentElement.scrollWidth, scrollH: document.documentElement.scrollHeight,
        start: r('#btn-start'), panel: r('.menu-panel'), touchCls: document.body.classList.contains('is-touch'),
        vp, tb, rotateHidden: hint.getAttribute('aria-hidden') === 'true' && !hint.classList.contains('is-visible'),
      };
    });
    check(
      '6.0 手机适配·568×320 横屏首页：无横向 / 纵向溢出（scrollWidth = 568、scrollHeight = 320），首页面板与「开始冒险」按钮完整落在视口内，旋转提示隐藏；触屏缩放补偿 --tb-boost = clamp(0.7 / scale) 生效（≈1.213）并与 viewport().touchBoost 一致',
      mobHome.scrollW <= mobHome.vw + 1 && mobHome.scrollH <= mobHome.vh + 1 && mobHome.panel && mobHome.panel.l >= 0 && mobHome.panel.t >= 0 && mobHome.panel.r <= mobHome.vw && mobHome.panel.b <= mobHome.vh && mobHome.start && mobHome.start.w >= 180 && mobHome.start.h >= 20 && mobHome.touchCls === true && mobHome.rotateHidden === true && mobHome.vp.orientation === 'landscape' && mobHome.vp.scale < 0.7 && mobHome.vp.touchBoost > 1.15 && mobHome.vp.touchBoost <= 1.32 && mobHome.tb === mobHome.vp.touchBoost.toFixed(3),
      JSON.stringify({ scroll: [mobHome.scrollW, mobHome.scrollH], panel: mobHome.panel, start: mobHome.start, vp: { scale: mobHome.vp.scale, boost: mobHome.vp.touchBoost }, tb: mobHome.tb })
    );

    await pm.tap('#btn-start');
    await waitFn(pm, () => window.__DINO__.state === 'playing' && window.__DINO__.debug.snapshot().levelId === 'forest', null, 4000);
    await pm.waitForTimeout(320);
    const mobDialog = await pm.evaluate(() => {
      const r = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
      const s = window.__DINO__.debug.snapshot();
      const overlap = (a, b) => Boolean(a && b && a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1);
      const dlg = r('#dialog'), skip = r('#dialog-skip'), stats = r('.hud-stats'), center = r('#hud-center'), actions = r('.hud-actions'), skill = r('.skill-hud'), touchL = r('.touch-left'), touchR = r('.touch-right'), tip = document.querySelector('.hud-tip');
      return {
        phase: s.dialogPhase, active: s.dialog?.id || '', vw: window.innerWidth, vh: window.innerHeight,
        dlg, skip, stats, center, actions, skill, touchL, touchR,
        ov: { dlgCenter: overlap(dlg, center), dlgActions: overlap(dlg, actions), dlgStats: overlap(dlg, stats), dlgSkill: overlap(dlg, skill), dlgTouchL: overlap(dlg, touchL), dlgTouchR: overlap(dlg, touchR), centerActions: overlap(center, actions) },
        inView: Boolean(dlg && dlg.l >= 0 && dlg.t >= 0 && dlg.r <= window.innerWidth && dlg.b <= window.innerHeight && dlg.h <= 48),
        skipHidden: document.getElementById('dialog-skip').classList.contains('hidden'),
        skipText: document.getElementById('dialog-skip').textContent.trim(),
        dialogVisible: !document.getElementById('dialog').classList.contains('hidden'),
        stagePhase: document.getElementById('stage').classList.contains('is-dialog-phase'),
        tipHidden: Boolean(tip && getComputedStyle(tip).display === 'none'),
      };
    });
    check(
      '6.1 手机适配·568×320 对话阶段：字幕条改为顶部单行字幕（高 ≤ 48px、完整落在视口内，与区域名牌 / 右上按钮 / 技能栏 / 左右虚拟按键互不重叠），底部键位提示隐藏；「跳过本段」按钮仍放大到 60×28 以上便于点按；舞台进入 is-dialog-phase',
      mobDialog.phase === true && mobDialog.active === 'world_forest' && mobDialog.dialogVisible === true && mobDialog.stagePhase === true && mobDialog.skipHidden === false && mobDialog.inView === true && mobDialog.skip && mobDialog.skip.w >= 60 && mobDialog.skip.h >= 28 && mobDialog.skipText.includes('跳过本段') && mobDialog.tipHidden === true && !mobDialog.ov.dlgCenter && !mobDialog.ov.dlgActions && !mobDialog.ov.dlgStats && !mobDialog.ov.dlgSkill && !mobDialog.ov.dlgTouchL && !mobDialog.ov.dlgTouchR && !mobDialog.ov.centerActions,
      JSON.stringify({ active: mobDialog.active, dlg: mobDialog.dlg, skip: mobDialog.skip, center: mobDialog.center, actions: mobDialog.actions, skill: mobDialog.skill, touchL: mobDialog.touchL, touchR: mobDialog.touchR, ov: mobDialog.ov })
    );
    await shot(pm, '88-6.0-mobile-dialog.png');

    await pm.evaluate(() => window.__DINO__.debug.flushDialog());
    await pm.waitForTimeout(200);
    const mobPlay = await pm.evaluate(() => {
      const r = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
      const overlap = (a, b) => Boolean(a && b && a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1);
      const vw = window.innerWidth, vh = window.innerHeight;
      const touch = Array.from(document.querySelectorAll('#touch-controls [data-action]')).map((el) => {
        const b = el.getBoundingClientRect();
        return { action: el.dataset.action, w: Math.round(b.width), h: Math.round(b.height), inView: b.left >= -0.5 && b.top >= -0.5 && b.right <= vw + 0.5 && b.bottom <= vh + 0.5 };
      });
      const stats = r('.hud-stats'), center = r('#hud-center'), actions = r('.hud-actions'), fs = r('#btn-fullscreen'), skill = r('.skill-hud');
      const s = window.__DINO__.debug.snapshot();
      return {
        phase: s.dialogPhase, dialogHidden: document.getElementById('dialog').classList.contains('hidden'), stagePhase: document.getElementById('stage').classList.contains('is-dialog-phase'),
        touchVisible: !document.getElementById('touch-controls').classList.contains('hidden'), touch, stats, center, actions, fs, skill,
        ov: { statsCenter: overlap(stats, center), centerActions: overlap(center, actions), statsActions: overlap(stats, actions), skillStats: overlap(skill, stats) },
        scrollW: document.documentElement.scrollWidth, vw, vh,
        fsText: document.getElementById('btn-fullscreen').textContent.trim(), fsAria: document.getElementById('btn-fullscreen').getAttribute('aria-pressed'),
        imm: window.__DINO__.debug.immersive(),
      };
    });
    const tActions = ['left', 'right', 'jump', 'attack', 'dash', 'fire'];
    check(
      '6.0 手机适配·568×320 常规游玩：对话结束后 HUD 恢复正常布局（统计栏 / 区域名牌 / 右上按钮互不重叠），触控按钮 6 个全部显示、完整落在视口内且放大后均不小于 48×48 CSS 像素；无横向溢出；全屏按钮初始为「全屏」（≥ 48×32）',
      mobPlay.phase === false && mobPlay.dialogHidden === true && mobPlay.stagePhase === false && mobPlay.touchVisible === true && tActions.every((a) => { const t = mobPlay.touch.find((x) => x.action === a); return t && t.inView && t.w >= 48 && t.h >= 48; }) && mobPlay.touch.length === 6 && mobPlay.stats && mobPlay.center && mobPlay.actions && !mobPlay.ov.statsCenter && !mobPlay.ov.centerActions && !mobPlay.ov.statsActions && !mobPlay.ov.skillStats && mobPlay.center.l >= 0 && mobPlay.actions.r <= mobPlay.vw && mobPlay.fs && mobPlay.fs.w >= 48 && mobPlay.fs.h >= 32 && mobPlay.scrollW <= mobPlay.vw + 1 && mobPlay.fsText === '全屏' && mobPlay.fsAria === 'false' && mobPlay.imm.fullscreen === false && mobPlay.imm.lastAction === '',
      JSON.stringify({ touch: mobPlay.touch, stats: mobPlay.stats, center: mobPlay.center, actions: mobPlay.actions, fs: mobPlay.fs, ov: mobPlay.ov, imm: mobPlay.imm })
    );
    await shot(pm, '89-6.0-mobile-play.png');
    await pm.tap('#btn-fullscreen');
    await pm.waitForTimeout(450);
    const immOn = await pm.evaluate(() => ({ imm: window.__DINO__.debug.immersive(), text: document.getElementById('btn-fullscreen').textContent.trim(), aria: document.getElementById('btn-fullscreen').getAttribute('aria-pressed'), on: document.getElementById('btn-fullscreen').classList.contains('is-on') }));
    check(
      '6.0 手机适配·全屏切换：点击 HUD「全屏」按钮进入全屏（debug.immersive().lastAction = enter、supported = true），按钮文案变为「退出全屏」、aria-pressed = true 并带 is-on 高亮',
      immOn.imm.lastAction === 'enter' && immOn.imm.supported === true && immOn.imm.fullscreen === true && immOn.text === '退出全屏' && immOn.aria === 'true' && immOn.on === true,
      JSON.stringify(immOn)
    );
    await shot(pm, '90-6.0-mobile-fullscreen.png');
    await pm.tap('#btn-fullscreen');
    await pm.waitForTimeout(450);
    const immOff = await pm.evaluate(() => ({ imm: window.__DINO__.debug.immersive(), text: document.getElementById('btn-fullscreen').textContent.trim(), aria: document.getElementById('btn-fullscreen').getAttribute('aria-pressed'), on: document.getElementById('btn-fullscreen').classList.contains('is-on') }));
    check(
      '6.0 手机适配·退出全屏：再次点击按钮退出全屏（lastAction = exit、fullscreen = false），文案恢复「全屏」、aria-pressed = false、is-on 移除',
      immOff.imm.lastAction === 'exit' && immOff.imm.fullscreen === false && immOff.text === '全屏' && immOff.aria === 'false' && immOff.on === false,
      JSON.stringify(immOff)
    );
    await mobCtx.close();

    // ---------- (D) 手机竖屏 390×844：旋转提示、全屏并尝试横屏、仍然竖屏继续
    const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ...mobOpts });
    await pctx.addInitScript((v) => {
      try { if (!localStorage.getItem('dino-adventure-save-v1')) localStorage.setItem('dino-adventure-save-v1', JSON.stringify(v)); } catch {}
    }, freshSave);
    const pp = await pctx.newPage();
    watch(pp);
    await gotoRetry(pp, BASE, { waitUntil: 'networkidle' });
    await waitFn(pp, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await pp.waitForTimeout(620);
    const por = await pp.evaluate(() => {
      const r = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
      const hint = document.getElementById('rotate-hint');
      const hr = hint.getBoundingClientRect();
      const vp = window.__DINO__.debug.viewport();
      return {
        hintVisible: hint.classList.contains('is-visible') && hint.getAttribute('aria-hidden') === 'false' && hr.width >= window.innerWidth - 1 && hr.height >= window.innerHeight - 1,
        btnFs: r('#btn-rotate-fullscreen'), btnCont: r('#btn-rotate-continue'), status: document.getElementById('rotate-status').textContent.trim(),
        fsText: document.getElementById('btn-rotate-fullscreen').textContent.trim(), contText: document.getElementById('btn-rotate-continue').textContent.trim(),
        vp: { orientation: vp.orientation, showHint: vp.showHint, dismissed: vp.dismissed, scale: vp.scale, boost: vp.touchBoost }, vw: window.innerWidth, vh: window.innerHeight,
      };
    });
    check(
      '6.0 手机适配·竖屏 390×844：旋转提示遮罩铺满视口，viewport().showHint 为 true、orientation 为 portrait；「全屏并尝试横屏」与「仍然竖屏继续」两个按钮完整落在视口内且高度不小于 40 CSS 像素',
      por.hintVisible === true && por.vp.orientation === 'portrait' && por.vp.showHint === true && por.btnFs && por.btnFs.l >= 0 && por.btnFs.r <= por.vw && por.btnFs.h >= 40 && por.btnCont && por.btnCont.l >= 0 && por.btnCont.r <= por.vw && por.btnCont.h >= 40 && por.fsText === '全屏并尝试横屏' && por.contText === '仍然竖屏继续' && por.status === '',
      JSON.stringify(por)
    );
    await shot(pp, '91-6.0-portrait-hint.png');
    await pp.tap('#btn-rotate-fullscreen');
    await pp.waitForTimeout(500);
    const porFs = await pp.evaluate(() => {
      const h = document.getElementById('rotate-hint');
      return {
        status: document.getElementById('rotate-status').textContent.trim(),
        imm: window.__DINO__.debug.immersive(),
        hintVisible: h.classList.contains('is-visible') && h.getAttribute('aria-hidden') === 'false',
      };
    });
    check(
      '6.0 手机适配·竖屏「全屏并尝试横屏」：点击后进入全屏（方向锁定不可用时给出说明），状态行写明结果（已进入全屏——把手机横过来 / 当前浏览器不支持自动全屏），并保持旋转提示可见',
      porFs.imm.lastAction === 'enter' && porFs.imm.fullscreen === true && /已进入全屏|当前浏览器不支持/.test(porFs.status) && porFs.status.includes('手机横过来') && porFs.hintVisible === true,
      JSON.stringify(porFs)
    );
    await shot(pp, '92-6.0-portrait-fullscreen.png');
    await pp.tap('#btn-rotate-continue');
    await pp.waitForTimeout(420);
    const porAfter = await pp.evaluate(() => {
      const h = document.getElementById('rotate-hint');
      return {
        hintHidden: !h.classList.contains('is-visible') && h.getAttribute('aria-hidden') === 'true',
        vp: window.__DINO__.debug.viewport(),
        scrollW: document.documentElement.scrollWidth, vw: window.innerWidth,
      };
    });
    check(
      '6.0 手机适配·竖屏「仍然竖屏继续」：点击后关闭旋转提示（showHint = false、dismissed = true），页面保持竖屏可操作且无横向溢出',
      porAfter.hintHidden === true && porAfter.vp.showHint === false && porAfter.vp.dismissed === true && porAfter.scrollW <= porAfter.vw + 1,
      JSON.stringify({ hidden: porAfter.hintHidden, showHint: porAfter.vp.showHint, dismissed: porAfter.vp.dismissed, scrollW: porAfter.scrollW, vw: porAfter.vw })
    );
    await pctx.close();
  });

  // ================================================================ 8j. 6.2 旅途之心
  await step('8j. 6.2 旅途之心：对话阶段禁止玩家出手与输入恢复、伙伴安全互动、伙伴展示区', async () => {
    const freshSave = {
      version: 1,
      settings: { sfx: 0.6, music: 0.3, muted: false },
      stats: { totalCoins: 0, wins: 0, runsStarted: 0 },
      storySeen: true,
      openingSeen: true,
      companions: ['moss', 'frost'],
      party: ['moss', 'frost'],
      run: null,
    };
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await ctx.addInitScript((v) => {
      try { if (!localStorage.getItem('dino-adventure-save-v1')) localStorage.setItem('dino-adventure-save-v1', JSON.stringify(v)); } catch {}
    }, freshSave);
    const gp = await ctx.newPage();
    watch(gp);
    await gotoRetry(gp, BASE, { waitUntil: 'networkidle' });
    await waitFn(gp, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 5000);
    await gp.waitForTimeout(420);
    await gp.click('#btn-start');
    await waitFn(gp, () => window.__DINO__.state === 'playing', null, 4500);
    await gp.waitForTimeout(400);
    // 进入关卡时的开场 / 同行对白：先全部播完（flush），保证后续按键处于自由战斗状态
    await gp.evaluate(() => window.__DINO__.debug.flushDialog());
    await waitFn(gp, () => !window.__DINO__.isDialoguePhase(), null, 2500);
    await gp.waitForTimeout(120);
    await blur(gp);

    // ---------- (A) 伙伴展示区：立绘待机动画 + 默契等级 + 日常台词 + 切换
    await gp.evaluate(() => window.__DINO__.ui.openAdventure('companions'));
    await gp.waitForTimeout(420);
    const cs0 = await gp.evaluate(() => {
      const cv = document.getElementById('companion-preview');
      const sc = document.querySelector('.companion-showcase');
      let painted = 0;
      if (cv) {
        const c2 = cv.getContext('2d');
        const data = c2.getImageData(0, 0, cv.width, cv.height).data;
        for (let i = 3; i < data.length; i += 4 * 37) if (data[i] > 24) painted += 1;
      }
      return {
        hasCanvas: Boolean(cv), painted,
        focus: sc?.dataset.companion || '',
        heading: sc?.querySelector('.companion-profile-head strong')?.textContent.trim() || '',
        bond: sc?.querySelector('.companion-bond')?.textContent.replace(/\s+/g, ' ').trim() || '',
        daily: sc?.querySelector('.companion-daily')?.textContent.trim() || '',
        intro: sc?.querySelector('.companion-intro')?.textContent.trim() || '',
        picks: document.querySelectorAll('.companion-pick').length,
        status: sc?.querySelector('.companion-status')?.textContent.trim() || '',
        panelVisible: !document.getElementById('overlay-adventure').classList.contains('hidden'),
      };
    });
    check(
      '6.2 伙伴展示区：手册「伙伴」页顶部出现展示区（立绘 Canvas 已绘制待机画面、站位标签、默契 Lv.1、日常台词、介绍与 4 个可切换的伙伴按钮）',
      cs0.panelVisible && cs0.hasCanvas && cs0.painted > 20 && cs0.focus === 'moss' && cs0.heading.includes('苔苔') && cs0.bond.includes('默契 Lv.1') && cs0.bond.includes('初见') && cs0.status === '同行中' && cs0.daily.length >= 8 && cs0.intro.includes('微光森林') && cs0.picks === 4,
      JSON.stringify(cs0)
    );
    await shot(gp, '93-6.2-companion-showcase.png');
    await gp.click('.companion-pick[data-companion="frost"]');
    await gp.waitForTimeout(360);
    const cs1 = await gp.evaluate(() => {
      const sc = document.querySelector('.companion-showcase');
      return {
        focus: sc?.dataset.companion || '',
        heading: sc?.querySelector('.companion-profile-head strong')?.textContent.trim() || '',
        daily: sc?.querySelector('.companion-daily')?.textContent.trim() || '',
        active: document.querySelector('.companion-pick.is-active')?.dataset.companion || '',
      };
    });
    check(
      '6.2 伙伴展示区：点击伙伴按钮切换展示对象（霜霜），名称、日常台词与选中态同步更新',
      cs1.focus === 'frost' && cs1.heading.includes('霜霜') && cs1.daily.length >= 8 && cs1.active === 'frost',
      JSON.stringify(cs1)
    );
    await shot(gp, '94-6.2-companion-showcase-frost.png');
    await gp.evaluate(() => window.__DINO__.ui._closeModal('adventure'));
    await gp.waitForTimeout(200);
    await blur(gp);

    // ---------- (B) 对话阶段：玩家不能出手（键盘 / 弹体 / 冲刺 / 吐息），结束后恢复
    const slime = await gp.evaluate(() => {
      const s = window.__DINO__.debug.snapshot();
      const e = s.enemiesAlive.find((x) => x.type === 'slime');
      return e ? { id: e.id, x: e.x, hp: e.hp } : null;
    });
    check('6.2 前置：找到一只可测试的苔藓史莱姆', Boolean(slime) && slime.hp > 0, JSON.stringify(slime));
    await place(gp, slime.x - 30, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
    await gp.waitForTimeout(80);
    // 先发一颗火球（验证「剧情开始瞬间已经发出的攻击」不会结算伤害）
    await place(gp, slime.x - 250, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
    await gp.waitForTimeout(60);
    const hpBeforeShot = await gp.evaluate((id) => window.__DINO__.debug.snapshot().enemiesAlive.find((e) => e.id === id)?.hp ?? -1, slime.id);
    await gp.keyboard.press('KeyK');
    await gp.evaluate(() => window.__DINO__.debug.startDialog('world_forest'));
    await waitFn(gp, () => window.__DINO__.debug.snapshot().dialogPhase === true, null, 1500);
    await gp.waitForTimeout(120);
    const during = await gp.evaluate((id) => {
      const g = window.__DINO__;
      const s = g.debug.snapshot();
      return {
        phase: s.dialogPhase, state: g.getGameState(), canAttack: g.canPlayerAttack(),
        slimeHp: s.enemiesAlive.find((e) => e.id === id)?.hp ?? -1,
        projectiles: s.projectiles,
      };
    }, slime.id);
    // 剧情阶段狂按攻击 / 吐息 / 冲刺
    await gp.keyboard.press('KeyJ');
    await gp.keyboard.press('KeyK');
    await gp.keyboard.down('ShiftLeft');
    await gp.waitForTimeout(160);
    await gp.keyboard.up('ShiftLeft');
    await gp.waitForTimeout(560);
    const during2 = await gp.evaluate((id) => {
      const g = window.__DINO__;
      const s = g.debug.snapshot();
      return {
        phase: s.dialogPhase, slimeHp: s.enemiesAlive.find((e) => e.id === id)?.hp ?? -1,
        attackTimer: s.player.attackTimer, dashTimer: s.player.dashTimer, playerState: s.player.state,
        projectiles: s.projectiles, slashes: s.meleeSlashes,
      };
    }, slime.id);
    check(
      '6.2 对话阶段禁止玩家出手：状态机返回 dialogue、canPlayerAttack() 为 false；期间按 J / K / Shift 不会挥尾、不会发射吐息、不会冲刺，剧情开始前已经发出的火球穿过敌人也不结算伤害',
      during.phase === true && during.state === 'dialogue' && during.canAttack === false && during.projectiles >= 1 && during.slimeHp === hpBeforeShot && during2.phase === true && during2.slimeHp === hpBeforeShot && during2.attackTimer === 0 && during2.dashTimer === 0 && during2.projectiles === 0 && during2.playerState !== 'dash' && during2.playerState !== 'attack',
      JSON.stringify({ hpBeforeShot, during, during2 })
    );

    // 跳过本段后操作恢复：走到史莱姆身边按 J 应能造成伤害
    await gp.evaluate(() => window.__DINO__.debug.skipDialog());
    await waitFn(gp, () => !window.__DINO__.isDialoguePhase(), null, 2500);
    await gp.waitForTimeout(180);
    const slime2 = await gp.evaluate((id) => {
      const s = window.__DINO__.debug.snapshot();
      const e = s.enemiesAlive.find((x) => x.id === id);
      return e ? { id: e.id, x: e.x, hp: e.hp } : null;
    }, slime.id);
    await place(gp, slime2.x - 26, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
    await gp.waitForTimeout(60);
    await gp.keyboard.press('KeyJ');
    await gp.waitForTimeout(280);
    const afterHit = await gp.evaluate((id) => {
      const g = window.__DINO__;
      const s = g.debug.snapshot();
      const e = s.enemiesAlive.find((x) => x.id === id);
      return { hp: e ? e.hp : 0, alive: Boolean(e), state: g.getGameState(), canAttack: g.canPlayerAttack(), combatTimer: g.combatTimer };
    }, slime.id);
    check(
      '6.2 剧情结束后输入恢复：状态回到 combat、canPlayerAttack() 恢复为 true，按 J 的尾巴横扫能正常命中史莱姆并扣血',
      afterHit.state === 'combat' && afterHit.canAttack === true && afterHit.combatTimer > 0 && afterHit.hp < slime2.hp,
      JSON.stringify({ before: slime2.hp, afterHit })
    );

    // ---------- (C) 伙伴安全互动：激烈战斗中不触发相遇对话，脱离战斗后再触发
    await gp.evaluate(() => {
      const g = window.__DINO__;
      for (const e of g.level.enemies) {
        if (e.alive && e.id !== 'boss' && Math.abs((e.centerX ?? e.x) - 5110) < 340) g.debug.hurtEnemy(e.id, 99);
      }
      // 本页存档里苔苔已加入队伍，森林不会自动生成相遇点；手动放一个等待中的相遇点来验证「激烈战斗不触发」规则
      if (!g.encounter) g.encounter = { worldId: 'forest', companionId: 'moss', x: 5110, dialogueId: 'meet_forest', state: 'waiting' };
      g.combatTimer = 2.4;
    });
    await tp(gp, 5110);
    await gp.waitForTimeout(450);
    const hot = await gp.evaluate(() => ({ enc: window.__DINO__.encounter?.state, active: window.__DINO__.debug.dialog().active?.id || null }));
    await waitFn(gp, () => window.__DINO__.encounter && window.__DINO__.encounter.state !== 'waiting', null, 4200);
    const calm = await gp.evaluate(() => ({ enc: window.__DINO__.encounter?.state, active: window.__DINO__.debug.dialog().active?.id || null, queued: window.__DINO__.debug.dialog().queued }));
    check(
      '6.2 伙伴安全互动：刚结束战斗（2.4 秒战斗计时未散）走到相遇点不会立刻弹出相遇对话；脱离战斗后相遇对话正常触发',
      hot.enc === 'waiting' && hot.active !== 'meet_forest' && (calm.enc === 'talking' || calm.enc === 'joined' || calm.active === 'meet_forest' || calm.queued.includes('meet_forest')),
      JSON.stringify({ hot, calm })
    );
    await gp.evaluate(() => { if (window.__DINO__.isDialoguePhase()) window.__DINO__.debug.skipDialog(); });
    await gp.waitForTimeout(300);

    // ---------- (D) 6.2：Boss 交战时隐藏底部键位提示（HUD 减负）
    const tipState = await gp.evaluate(() => {
      const g = window.__DINO__;
      const boss = g.level.enemies.find((e) => e.id === 'boss');
      boss.state = 'active';
      g._updateHud();
      const hud = document.getElementById('hud');
      const tip = document.querySelector('.hud-tip');
      const hidden = Boolean(tip && getComputedStyle(tip).display === 'none');
      boss.state = 'sleep';
      g._updateHud();
      const tipBack = Boolean(tip && getComputedStyle(tip).display !== 'none');
      return { hasBossClass: hud.classList.contains('has-boss'), hiddenWhenBoss: hidden, tipBack };
    });
    check(
      '6.2 HUD 视觉层级：Boss 交战时 game 给 #hud 挂 has-boss 并隐藏底部键位提示，Boss 未交战时恢复显示',
      tipState.hiddenWhenBoss === true && tipState.tipBack === true,
      JSON.stringify(tipState)
    );
    await ctx.close();
  });

  // ================================================================ 9. 运行期错误汇总
  beginSection('9. 运行期错误检查');
  const consoleErrors = bags.flatMap((b) => b.consoleErrors);
  const pageErrors = bags.flatMap((b) => b.pageErrors);
  const failedRequests = bags.flatMap((b) => b.failed);
  check('全流程无未捕获运行时异常', pageErrors.length === 0, pageErrors.join(' | '));
  check('全流程无 console.error', consoleErrors.length === 0, consoleErrors.join(' | '));
  check('全流程无资源加载失败', failedRequests.length === 0, failedRequests.join(' | '));
  check('所有测试页面均成功识别游戏实例', bags.length >= 3, `${bags.length} 个页面`);
} catch (err) {
  check('测试脚本未预期中断', false, String(err?.stack || err).split('\n').slice(0, 3).join(' / '));
} finally {
  await browser.close();
}

// ------------------------------------------------------------------ 汇总
const failed = results.filter((r) => !r.passed);
console.log(`\n================ 测试汇总 ================`);
console.log(`通过 ${results.length - failed.length} / ${results.length}，失败 ${failed.length}`);
if (failed.length) {
  console.log('失败项：');
  for (const f of failed) console.log(`  ✗ [${f.section}] ${f.name}${f.detail ? ` — ${f.detail}` : ''}`);
}
fs.writeFileSync(path.join(SHOTS, 'report.json'), JSON.stringify({ when: new Date().toISOString(), base: BASE, browser: BROWSER, results }, null, 2));
process.exitCode = failed.length ? 1 : 0;

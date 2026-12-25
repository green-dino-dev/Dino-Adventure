// Dino Adventure 7.0「纯战斗版」— 冒烟测试（真实浏览器 + 真实 rAF + 真实键鼠/触控输入）
// 运行方式：先启动 `npm run preview`（或 `npm run dev`），再执行 `npm run test:smoke`
// 可用环境变量：DINO_URL（默认 http://127.0.0.1:4173/）、DINO_BROWSER（浏览器可执行文件路径）、
// DINO_PROXY（可选，浏览器访问目标站点时使用的 HTTP 代理）
//
// 7.0 基线（COMBAT_ONLY = true）覆盖：
//   1  首页与菜单：无开场动画 / 无故事简介 / 无故事按钮 / 手册仅 4 页签 / 帮助与设置 7.0 文案
//   2  新游戏与基础操作：点「开始冒险」直接开战，二段跳上限 2，冲刺 / 尾击 / 吐息，无对话无伙伴
//   3  数值与 buff 管理：Balance 不变量、五关曲线（+15%/关）、试炼倍率（+15%/级）、硬上限 3.0 / 120 / 24 / 20、玩家上限 7 / 4 / 0.67
//   4  遭遇战系统：五关 14 场（触发 → 0.9s 预警 → 封锁 → 2 波 → 精英 → 0.8s 间隔 → 突破奖励 → 存档 → 检查点规则）
//   5  五关通关与 Boss：Boss 血量 = 基础 × 倍率、无初醒 / 执念 / 和解台词、枯寂三阶段、终章无结局直接结算、新限时 180~420s
//   6  试炼难度：通关后再战自动 Lv.1（+15%/级，奖励 +30%/级），通关后等级递增
//   7  暂停 / HUD / 静音 / 失败结算 / 重置存档
//   8  损坏存档与 6.x 旧存档（伙伴 / 对话 / 剧情字段）兼容
//   9  手机横屏触控与竖屏提示
//   10 运行期错误检查

import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { listLevels } from '../src/game/levels/Levels.js';
import * as Balance from '../src/game/Balance.js';
import { ARENAS, arenaSummary } from '../src/game/CombatWaves.js';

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

// ------------------------------------------------------------------ 7.0 关卡基线数据（直接读源码定义，避免测试里硬编码过期）
const LEVELS = listLevels();
const BASE_LEVEL_STATES = Object.fromEntries(LEVELS.map((d) => [d.id, d.createState()]));
const BASE_HP = Object.fromEntries(LEVELS.map((d) => [d.id, Object.fromEntries(d.createState().enemies.map((e) => [e.id, e.hp]))]));
const BOSS_CODEX = { forest: 'boss_moss', ice: 'boss_frost', volcano: 'boss_lava', sky: 'boss_sky', genesis: 'boss_eon' };
const LEVEL_BTN = { forest: '#btn-level-forest', ice: '#btn-level-ice', volcano: '#btn-level-volcano', sky: '#btn-level-sky', genesis: '#btn-level-genesis' };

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
    if (m.type() !== 'error') return;
    const loc = m.location()?.url || '';
    // 测试用 favicon.svg 裸资源页写 localStorage 时，浏览器会请求默认 /favicon.ico（测试手段产物，非游戏资源）
    if (loc.endsWith('/favicon.ico')) return;
    bag.consoleErrors.push(`${m.text()} @ ${loc}`);
  });
  page.on('pageerror', (e) => bag.pageErrors.push(`${e.message} :: ${(e.stack || '').split('\n').slice(0, 4).join(' <- ')}`));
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
const text = (page, sel) => page.locator(sel).textContent();
const visible = (page, sel) => page.locator(sel).isVisible();
const readSave = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), SAVE_KEY);
const dataUrl = (page) => page.evaluate(() => document.getElementById('game-canvas').toDataURL());
const holdKey = async (page, key, ms) => {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
};
const gotoRetry = async (target, url, options = {}, tries = 4) => {
  let lastErr;
  for (let i = 1; i <= tries; i++) {
    try {
      await target.goto(url, { timeout: 45000, ...options });
      return;
    } catch (err) {
      lastErr = err;
      console.log(`  goto retry ${i}/${tries}: ${String(err?.message || err).split('\n')[0]}`);
      await target.waitForTimeout(1200);
    }
  }
  throw lastErr;
};

// 7.0：点「开始冒险」直接进入战斗（无故事简介弹窗、无开场动画）
const startFromHome = async (page, useTap = false) => {
  if (useTap) await page.tap('#btn-start');
  else await page.click('#btn-start');
};

// ------------------------------------------------------------------ 7.0 存档种子
function baseSave(overrides = {}) {
  return {
    version: 1,
    settings: { sfx: 0.7, music: 0.35, muted: false },
    stats: { totalCoins: 0, wins: 0, runsStarted: 0 },
    completed: false,
    best: null,
    levels: {
      forest: { cleared: false, best: null, stars: 0, clears: 0 },
      ice: { cleared: false, best: null, stars: 0, clears: 0 },
      volcano: { cleared: false, best: null, stars: 0, clears: 0 },
      sky: { cleared: false, best: null, stars: 0, clears: 0 },
      genesis: { cleared: false, best: null, stars: 0, clears: 0 },
    },
    storySeen: true,
    openingSeen: true,
    companions: [],
    party: [],
    dialogSeen: [],
    endingSeen: false,
    wallet: 0,
    evo: 1,
    upgrades: { vitality: 0, dash: 0, breath: 0 },
    collection: { badges: [], enemies: [] },
    run: null,
    ...overrides,
  };
}
const bestRecord = (score, time) => ({ score, time, coins: 20, fruits: 8, fruitTotal: 8, completedAt: Date.now() - 86400000 });

/** 目标关卡可进入、之前关卡均已通关、目标关卡按 clears 决定试炼等级；之后关卡保持未解锁。 */
function saveForLevel(levelId, { clears = 0, wallet = 0, evo = 1, upgrades } = {}) {
  const save = baseSave({ wallet, evo, ...(upgrades ? { upgrades } : {}) });
  const idx = Balance.LEVEL_ORDER.indexOf(levelId);
  Balance.LEVEL_ORDER.forEach((id, i) => {
    if (i < idx) {
      save.levels[id] = { cleared: true, best: bestRecord(1500 + i * 100, 120 + i * 20), stars: 3, clears: 1 };
      save.stats.wins += 1;
      save.stats.totalCoins += 20;
    }
  });
  if (clears > 0) {
    save.levels[levelId] = { cleared: true, best: bestRecord(2000, 150), stars: 3, clears };
    save.stats.wins += 1;
    save.stats.totalCoins += 20;
  }
  if (save.levels.forest.cleared) save.best = save.levels.forest.best;
  save.completed = Balance.LEVEL_ORDER.every((id) => save.levels[id].cleared);
  return save;
}

/** 用指定存档重新加载游戏：先到同源静态资源页写 localStorage，再进入游戏，避免被旧页面 pagehide 存档覆盖。 */
async function bootWithSave(page, save) {
  await page.goto(BASE + 'favicon.svg', { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
  await page.evaluate(({ key, save: v }) => { localStorage.setItem(key, JSON.stringify(v)); }, { key: SAVE_KEY, save });
  await gotoRetry(page, BASE, { waitUntil: 'networkidle' });
  await waitFn(page, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 9000);
  await page.waitForTimeout(220);
}

/** 从首页进入指定关卡的新一局。 */
async function startRun(page, levelId, { fromStart = false } = {}) {
  await page.click(fromStart ? '#btn-start' : LEVEL_BTN[levelId]);
  await waitFn(page, () => window.__DINO__.state === 'playing', null, 4500);
  await blur(page);
  await page.waitForTimeout(140);
}

// ------------------------------------------------------------------ 遭遇战测试辅助
const describeSpec = (spec) => `${spec.type}${spec.elite ? '[精英]' : ''}(${spec.hp})`;

/** 击杀场上全部当前遭遇战敌人（使用调试 hurtEnemy，伤害路径与正常击杀一致）。 */
const killCurrentArenaWave = (page) => page.evaluate(() => {
  const g = window.__DINO__;
  const ids = g.level.enemies.filter((e) => e.alive && e.arenaId).map((e) => e.id);
  const killed = [];
  for (const id of ids) if (g.debug.hurtEnemy(id, 999)) killed.push(id);
  return killed;
});

/** 读取当前波次的敌人并按 CombatWaves 编排 + Balance 公式逐只核对。 */
async function readArenaWave(page, adef, waveIdx, mul) {
  const raw = await page.evaluate((id) => {
    const g = window.__DINO__;
    return {
      chipText: document.getElementById('hud-arena-text').textContent,
      chipHidden: document.getElementById('hud-arena').classList.contains('hidden'),
      enemies: g.level.enemies.filter((e) => e.alive && e.arenaId === id).map((e) => ({
        id: e.id, type: e.type, hp: e.hp, maxHp: e.maxHp, elite: Boolean(e.elite), drop: e.drop, speed: e.speed ?? null, cooldown: e.cooldown ?? null, x: Math.round(e.x),
      })),
    };
  }, adef.id);
  const specs = adef.waves[waveIdx];
  const problems = [];
  if (raw.enemies.length !== specs.length) problems.push(`数量 ${raw.enemies.length} ≠ ${specs.length}`);
  specs.forEach((spec, i) => {
    const got = raw.enemies[i];
    const id = `${adef.id}_w${waveIdx}_${i}`;
    if (!got) { problems.push(`缺 ${id}`); return; }
    const wantHp = Balance.scaleEnemyHp(spec.hp, mul, { elite: Boolean(spec.elite) });
    const wantDrop = Math.round((spec.drop ?? 1) * (spec.elite ? Balance.ELITE.dropMul : 1));
    if (got.id !== id) problems.push(`${id} id=${got.id}`);
    if (got.type !== spec.type) problems.push(`${id} type ${got.type}≠${spec.type}`);
    if (got.hp !== wantHp || got.maxHp !== wantHp) problems.push(`${id} hp ${got.hp}/${got.maxHp}≠${wantHp}`);
    if (got.elite !== Boolean(spec.elite)) problems.push(`${id} elite ${got.elite}`);
    if (got.drop !== wantDrop) problems.push(`${id} drop ${got.drop}≠${wantDrop}`);
    if (spec.elite) {
      if (typeof spec.speed === 'number') {
        const wantSpeed = Math.round(spec.speed * Balance.ELITE.speedMul * 10) / 10;
        if (Math.abs(got.speed - wantSpeed) > 0.051) problems.push(`${id} speed ${got.speed}≠${wantSpeed}`);
      }
      if (typeof spec.cooldown === 'number') {
        const wantCd = Math.round(spec.cooldown * Balance.ELITE.cooldownMul * 100) / 100;
        if (Math.abs(got.cooldown - wantCd) > 0.011) problems.push(`${id} cooldown ${got.cooldown}≠${wantCd}`);
      }
    } else {
      if (typeof spec.speed === 'number' && Math.abs(got.speed - spec.speed) > 1e-6) problems.push(`${id} speed ${got.speed}≠${spec.speed}`);
      if (typeof spec.cooldown === 'number' && Math.abs(got.cooldown - spec.cooldown) > 1e-6) problems.push(`${id} cooldown ${got.cooldown}≠${spec.cooldown}`);
    }
  });
  return { ...raw, problems, specs };
}

/** 快速清空当前已触发的遭遇战（用于「通关 / Boss」等不逐项核对波次的场景）。 */
async function clearActiveArenaQuick(page, arenaId) {
  const isCleared = () => page.evaluate((id) => {
    const s = window.__DINO__.debug.snapshot();
    const a = s.arenas.find((x) => x.id === id);
    return Boolean(a && a.cleared && (!s.arenaActive || s.arenaActive.id !== id));
  }, arenaId);
  for (let i = 0; i < 8; i += 1) {
    await waitFn(page, (id) => {
      const s = window.__DINO__.debug.snapshot();
      const a = s.arenas.find((x) => x.id === id);
      return Boolean(a && (a.cleared || s.enemiesAlive.some((e) => e.arenaId === id)));
    }, arenaId, 3500);
    if (await isCleared()) return;
    await killCurrentArenaWave(page);
    await page.waitForTimeout(60);
    if (await isCleared()) return;
    await page.waitForTimeout(120);
  }
  await waitFn(page, (id) => {
    const s = window.__DINO__.debug.snapshot();
    const a = s.arenas.find((x) => x.id === id);
    return Boolean(a && a.cleared);
  }, arenaId, 3500);
}

const browser = await chromium.launch({
  executablePath: BROWSER,
  headless: true,
  proxy: PROXY ? { server: PROXY } : undefined,
  args: ['--disable-gpu', '--autoplay-policy=no-user-gesture-required'],
});

let menuBag = null;

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  menuBag = watch(page);

  // ================================================================ 1. 首页与菜单（7.0 纯战斗基线）
  await step('1. 首页与菜单：7.0 纯战斗基线（无开场动画 / 无故事简介 / 无故事按钮 / 手册 4 页签）', async () => {
    await gotoRetry(page, BASE, { waitUntil: 'networkidle' });
    await waitFn(page, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 6000);
    await page.waitForTimeout(700);

    const info = await page.evaluate(() => {
      const c = document.getElementById('game-canvas');
      const data = c.getContext('2d').getImageData(0, 0, 960, 540).data;
      const colors = new Set();
      for (let i = 0; i < data.length && colors.size < 80; i += 4 * 211) {
        colors.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
      }
      const r = document.getElementById('stage').getBoundingClientRect();
      const vis = (id) => {
        const el = document.getElementById(id);
        if (!el) return false;
        return !el.classList.contains('hidden') && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden';
      };
      return {
        title: document.title,
        desc: document.querySelector('meta[name="description"]')?.getAttribute('content') || '',
        colors: colors.size,
        stage: { x: r.x, y: r.y, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight },
        canvas: { w: c.width, h: c.height },
        resources: performance.getEntriesByType('resource').length,
        bg: getComputedStyle(document.body).backgroundColor,
        versionChip: document.querySelector('.version-chip')?.textContent.replace(/\s+/g, ' ').trim() || '',
        logoSub: document.querySelector('.logo-cn')?.textContent.trim() || '',
        logoT : document.querySelector('.logo-tagline')?.textContent.trim() || '',
        hasBtnStory: Boolean(document.getElementById('btn-story')),
        overlayCinematic: vis('overlay-cinematic'),
        overlayStory: vis('overlay-story'),
        cinematic: window.__DINO__.debug.cinematic(),
        storySeen: Boolean(window.__DINO__.save.storySeen),
        openingSeen: Boolean(window.__DINO__.save.openingSeen),
      };
    });
    check('1.1 页面标题包含游戏名与「纯战斗版」', /Dino Adventure/i.test(info.title) && info.title.includes('纯战斗版'), info.title);
    check('1.2 meta description 为 7.0 纯战斗文案（含 无剧情、无伙伴、遭遇战、上限管理）', info.desc.includes('7.0 纯战斗版') && info.desc.includes('无剧情') && info.desc.includes('遭遇战') && info.desc.includes('上限管理'), info.desc);
    check('1.3 版本徽章显示「7.0 · 纯战斗版」，首页 Logo 副标题为「小恐龙的大冒险 · 纯战斗版」且不再出现「同行之心」', info.versionChip.includes('7.0') && info.versionChip.includes('纯战斗版') && info.logoSub === '小恐龙的大冒险 · 纯战斗版' && !info.logoSub.includes('同行之心') && info.logoT.includes('COMBAT ONLY'), `${info.versionChip} / ${info.logoSub} / ${info.logoT}`);
    check('1.4 全新存档进入首页：不播放开场动画（overlay 隐藏、cinematic.active = false、openingSeen 仍为 false）', info.overlayCinematic === false && info.cinematic.active === false && info.openingSeen === false && info.storySeen === false, JSON.stringify({ overlay: info.overlayCinematic, cine: info.cinematic, openingSeen: info.openingSeen }));
    check('1.5 不弹出故事简介弹窗，页面中不存在「故事」按钮 #btn-story', info.overlayStory === false && info.hasBtnStory === false, JSON.stringify({ overlayStory: info.overlayStory, hasBtnStory: info.hasBtnStory }));
    check('1.6 Canvas 为 960×540 且首页已绘制彩色像素画面', info.canvas.w === 960 && info.canvas.h === 540 && info.colors >= 20, `${info.canvas.w}×${info.canvas.h} / ${info.colors} 色`);
    const st = info.stage;
    check('1.7 舞台按 16:9 等比缩放并完整落在窗口内', Math.abs(st.w / st.h - 16 / 9) < 0.02 && st.x >= -1 && st.y >= -1 && st.x + st.w <= st.vw + 1 && st.y + st.h <= st.vh + 1, `${st.w.toFixed(0)}×${st.h.toFixed(0)} @ (${st.x.toFixed(0)},${st.y.toFixed(0)})`);
    check('1.8 菜单状态正确、CSS 已生效', (await snap(page)).state === 'menu' && info.bg !== 'rgba(0, 0, 0, 0)' && info.resources >= 2, `${info.bg} / ${info.resources} 个资源`);

    const f1 = await dataUrl(page);
    await page.waitForTimeout(450);
    const f2 = await dataUrl(page);
    check('1.9 首页恐龙与背景动画持续运行', f1 !== f2);

    check('1.10 “开始冒险”按钮可见可用、无存档时“继续游戏”禁用且副标题显示暂无存档', (await visible(page, '#btn-start')) && !(await page.locator('#btn-start').isDisabled()) && (await page.locator('#btn-continue').isDisabled()) && (await text(page, '#continue-sub')).includes('暂无存档'));
    check('1.11 “操作说明”“设置”按钮可见、冒险日志已渲染、桌面端不显示触屏按钮', (await visible(page, '#btn-help')) && (await visible(page, '#btn-settings')) && (await text(page, '#home-record')).includes('冒险日志') && !(await page.evaluate(() => document.body.classList.contains('is-touch'))) && !(await visible(page, '#touch-controls')));
    await shot(page, '70-01-home.png');

    // 操作说明：7.0 文案（遭遇战 / 精英 / 试炼新口径），不再出现对话阶段、伙伴同行、三段跳
    await page.click('#btn-help');
    await page.waitForSelector('#overlay-help', { state: 'visible' });
    await page.waitForTimeout(250);
    const helpText = (await text(page, '#overlay-help')).replace(/\s+/g, ' ');
    check('1.12 操作说明列出按键并含 7.0「遭遇战 · 精英」说明', ['空格', 'Shift', 'J', 'K', 'Esc'].every((k) => helpText.includes(k)) && helpText.includes('遭遇战') && helpText.includes('精英') && helpText.includes('最后一波'), helpText.slice(0, 90));
    check('1.13 操作说明不再含 6.x 剧情/伙伴玩法：无「对话阶段」「伙伴同行」「途中相遇」「三段跳」「守护者心声」', !helpText.includes('对话阶段') && !helpText.includes('伙伴同行') && !helpText.includes('途中相遇') && !helpText.includes('三段跳') && !helpText.includes('守护者心声'));
    check('1.14 操作说明试炼口径为 +15%/级、总倍率封顶 3.0、奖励 +30%', helpText.includes('+15%') && helpText.includes('3.0') && helpText.includes('+30%') && helpText.includes('Lv.5'));
    await shot(page, '70-02-help.png');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#overlay-help', { state: 'hidden' });

    // 设置面板：无「重播开场动画」、7.0 文案、滑杆即时写入存档
    await page.click('#btn-settings');
    await page.waitForSelector('#overlay-settings', { state: 'visible' });
    await page.waitForTimeout(300);
    const setInfo = await page.evaluate(() => ({
      replay: Boolean(document.getElementById('btn-replay-cinematic')),
      hint: document.querySelector('.settings-hint')?.textContent || '',
    }));
    check('1.15 设置面板已移除「重播开场动画」按钮，提示文案标注 7.0 · 纯战斗版', setInfo.replay === false && setInfo.hint.includes('7.0 · 纯战斗版'), setInfo.hint.slice(-30));
    await page.locator('#set-sfx').fill('40');
    check('1.16 音效滑杆调整后显示 40% 并即时写入存档', (await text(page, '#set-sfx-val')) === '40%' && (await snap(page)).settings.sfx === 0.4 && (await readSave(page)).settings.sfx === 0.4, await text(page, '#set-sfx-val'));
    await page.locator('#set-music').fill('20');
    await page.locator('#set-muted').check();
    check('1.17 音乐滑杆 20%、静音复选框写入设置', (await text(page, '#set-music-val')) === '20%' && (await snap(page)).settings.music === 0.2 && (await snap(page)).settings.muted === true);
    await page.locator('#set-muted').uncheck();
    await page.click('#btn-settings-done');
    await page.waitForSelector('#overlay-settings', { state: 'hidden' });
    await page.click('#btn-settings');
    await page.waitForSelector('#overlay-settings', { state: 'visible' });
    check('1.18 重新打开设置仍保留上次数值', (await page.locator('#set-sfx').inputValue()) === '40' && (await page.locator('#set-music').inputValue()) === '20');
    await page.locator('#set-sfx').fill('70');
    await page.locator('#set-music').fill('35');
    await page.click('#btn-settings-done');
    await page.waitForSelector('#overlay-settings', { state: 'hidden' });
    check('1.19 设置恢复默认值并持久化', (await snap(page)).settings.sfx === 0.7 && (await readSave(page)).settings.music === 0.35);

    // 冒险手册：#btn-map 打开，仅 4 个页签（世界地图 / 关卡选择 / 进化 / 收藏），无伙伴与故事页签
    await page.click('#btn-map');
    await page.waitForSelector('#overlay-adventure', { state: 'visible' });
    await page.waitForTimeout(300);
    const adv = await page.evaluate(() => ({
      tabs: [...document.querySelectorAll('#overlay-adventure .adv-tab')].map((b) => b.textContent.trim()),
      body: document.getElementById('adv-body').innerText.replace(/\s+/g, ' '),
    }));
    check('1.20 冒险手册只有 4 个页签：世界地图 / 关卡选择 / 进化 / 收藏（伙伴、故事页签已移除）', JSON.stringify(adv.tabs) === JSON.stringify(['世界地图', '关卡选择', '进化', '收藏']), JSON.stringify(adv.tabs));
    check('1.21 世界地图页脚为 7.0 口径：提到三阶段枯寂、不再出现「同行的伙伴 / 并肩」', adv.body.includes('集齐四力后终章「生命源境」开启') && adv.body.includes('三阶段形态的枯寂') && !adv.body.includes('同行的伙伴') && !adv.body.includes('并肩'), adv.body.slice(-70));
    await shot(page, '70-03-adventure.png');
    const tabBodies = [];
    for (const tab of ['levels', 'evo', 'codex', 'map']) {
      await page.click(`#overlay-adventure .adv-tab[data-tab="${tab}"]`);
      await page.waitForTimeout(160);
      const t = await page.evaluate(() => document.getElementById('adv-body').innerText.replace(/\s+/g, ' '));
      tabBodies.push({ tab, len: t.length, bad: ['伙伴同行', '三段跳', '心声回响', '相遇对话'].filter((w) => t.includes(w)) });
    }
    check('1.22 依次切换 4 个页签均正常渲染、无报错，且不再出现伙伴同行 / 三段跳 / 心声回响 / 相遇对话等 6.x 文案', tabBodies.every((t) => t.len > 30 && t.bad.length === 0), JSON.stringify(tabBodies.map((t) => [t.tab, t.len, t.bad])));
    await page.click('#overlay-adventure [data-close="adventure"]');
    await page.waitForSelector('#overlay-adventure', { state: 'hidden' });

    // 锁定关卡：未通关前置关卡时不可进入，给出提示
    const lockedInfo = await page.evaluate(() => ['ice', 'volcano', 'sky', 'genesis'].map((id) => ({ id, locked: document.getElementById(`btn-level-${id}`).classList.contains('is-locked') })));
    check('1.23 新存档下冰雪洞穴 / 远古火山 / 苍穹之境 / 生命源境均带锁定标记，微光森林可进入', lockedInfo.every((x) => x.locked) && !(await page.evaluate(() => document.getElementById('btn-level-forest').classList.contains('is-locked'))), JSON.stringify(lockedInfo));
    await page.click('#btn-level-ice');
    await page.waitForTimeout(260);
    const lockClick = await page.evaluate(() => ({ state: window.__DINO__.state, toast: document.getElementById('toast').textContent, advOpen: !document.getElementById('overlay-adventure').classList.contains('hidden') }));
    check('1.24 点击未解锁的冰雪洞穴不会进入游戏：保持菜单、提示尚未解锁并打开冒险手册', lockClick.state === 'menu' && lockClick.toast.includes('尚未解锁') && lockClick.advOpen, JSON.stringify(lockClick));
    await page.click('#overlay-adventure [data-close="adventure"]');
    await page.waitForSelector('#overlay-adventure', { state: 'hidden' });

    // 窄窗口缩放
    await page.setViewportSize({ width: 800, height: 500 });
    await page.waitForTimeout(250);
    const narrow = await page.evaluate(() => {
      const r = document.getElementById('stage').getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight };
    });
    check('1.25 窗口缩小时舞台自动适配且不溢出', Math.abs(narrow.w / narrow.h - 16 / 9) < 0.02 && narrow.x >= -1 && narrow.y >= -1 && narrow.x + narrow.w <= narrow.vw + 1 && narrow.y + narrow.h <= narrow.vh + 1, `${narrow.w.toFixed(0)}×${narrow.h.toFixed(0)}`);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForTimeout(250);
  });

  // ================================================================ 2. 新游戏与基础操作（直接开战，无对话无伙伴）
  await step('2. 新游戏与基础操作：直接开战、二段跳上限 2、冲刺 / 尾击 / 吐息，无对话无伙伴', async () => {
    await startFromHome(page);
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 2500);
    await blur(page);
    await page.waitForTimeout(150);
    const s = await snap(page);
    check('2.1 点击「开始冒险」直接进入战斗：无故事简介、无开场动画、无对话', s.state === 'playing' && s.dialog === null && s.dialogQueued.length === 0 && s.dialogPhase === false && (await page.evaluate(() => document.getElementById('overlay-story').classList.contains('hidden') && document.getElementById('overlay-cinematic').classList.contains('hidden') && document.getElementById('dialog').classList.contains('hidden'))), JSON.stringify({ state: s.state, dialog: s.dialog }));
    check('2.2 新局基础状态：森林、生命 5、金币 0、果实 0、标准难度（试炼 0 / 倍率 1）', s.levelId === 'forest' && s.hp === 5 && s.maxHp === 5 && s.coins === 0 && s.fruits === 0 && s.trialTier === 0 && s.enemyHpMul === 1 && s.checkpointIndex === 0, JSON.stringify({ hp: s.hp, mul: s.enemyHpMul, tier: s.trialTier }));
    check('2.3 无伙伴：出战伙伴 / 已拥有伙伴均为空、无伙伴弹、无伙伴助力计时、跳跃上限 = 2', Array.isArray(s.companions) && s.companions.length === 0 && s.partyOwned.length === 0 && s.companionOwned.length === 0 && s.companionBolts === 0 && Object.keys(s.companionTimer).length === 0 && s.maxJumps === 2 && s.guests.length === 0 && s.encounter === null, JSON.stringify({ companions: s.companions, maxJumps: s.maxJumps }));
    check('2.4 新局立即写入进行中存档，初始敌人 = 关卡原编排（无遭遇战敌人混入）', s.saveRunActive === true && (await readSave(page)).run.active === true && s.enemiesAlive.length === BASE_LEVEL_STATES.forest.enemies.length && s.enemiesAlive.every((e) => !e.arenaId && !e.elite), `${s.enemiesAlive.length} 只`);
    check('2.5 HUD 显示 5 颗心、区域为阳光森林；遭遇战徽章与试炼徽章隐藏', (await page.locator('#hud-hearts .heart').count()) === 5 && (await page.locator('#hud-hearts .heart.empty').count()) === 0 && (await text(page, '#hud-zone-name')).trim() === '阳光森林' && (await page.evaluate(() => document.getElementById('hud-arena').classList.contains('hidden') && document.getElementById('hud-trial').classList.contains('hidden'))));
    check('2.6 角色落地待机状态为 idle', s.player.state === 'idle', s.player.state);
    await shot(page, '70-04-game-start.png');

    // 左右移动
    const x0 = (await snap(page)).player.x;
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(220);
    const running = await snap(page);
    check('2.7 按住 → 进入 run 状态并向右加速', running.player.state === 'run' && running.player.vx > 150 && running.player.facing === 1, `vx=${running.player.vx}`);
    await page.waitForTimeout(280);
    await page.keyboard.up('ArrowRight');
    const x1 = (await snap(page)).player.x;
    check('2.8 向右移动产生明显位移', x1 - x0 > 70, `Δx=${(x1 - x0).toFixed(1)}`);
    await page.waitForTimeout(380);
    const stopped = await snap(page);
    check('2.9 松开方向键后角色减速停稳', Math.abs(stopped.player.vx) <= 1 && stopped.player.onGround, `vx=${stopped.player.vx}`);
    const x2 = stopped.player.x;
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(420);
    await page.keyboard.up('ArrowLeft');
    const left = await snap(page);
    check('2.10 按左键向左移动并转向', left.player.x < x2 - 45 && left.player.facing === -1, `Δx=${(left.player.x - x2).toFixed(1)}`);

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
    const landed = await snap(page);
    check('2.11 长按跳跃可跃起超过 95px，落地后回到地面且跳跃次数清零', floorY - minY > 95 && Math.abs(landed.player.y - floorY) < 0.5 && landed.player.jumpsUsed === 0, `高度 ${(floorY - minY).toFixed(1)}px`);

    // 二段跳上限 2：空中第三次按跳无效（伙伴「风之托举」三段跳已移除）
    await page.keyboard.down('Space');
    await page.waitForTimeout(110);
    const j1 = await snap(page);
    await page.keyboard.up('Space');
    check('2.12 首次跳跃离地并进入 jump 状态', !j1.player.onGround && j1.player.vy < 0 && j1.player.jumpsUsed === 1 && j1.player.state === 'jump', JSON.stringify({ vy: j1.player.vy, state: j1.player.state }));
    await page.waitForTimeout(80);
    await page.keyboard.down('Space');
    await page.waitForTimeout(70);
    const j2 = await snap(page);
    check('2.13 空中再次按跳触发二段跳', j2.player.jumpsUsed === 2 && j2.player.vy < 0 && j2.maxJumps === 2, `vy=${j2.player.vy} jumps=${j2.player.jumpsUsed}`);
    await page.keyboard.up('Space');
    await page.waitForTimeout(60);
    await page.keyboard.down('Space');
    await page.waitForTimeout(70);
    const j3 = await snap(page);
    await page.keyboard.up('Space');
    check('2.14 空中第三次按跳不会触发三段跳（上限 2 段）', j3.player.jumpsUsed === 2 && j3.player.vy > j2.player.vy, `vy=${j3.player.vy} jumps=${j3.player.jumpsUsed}`);
    await waitFn(page, () => window.__DINO__.debug.snapshot().player.onGround, null, 1800);

    // 冲刺及冷却
    await tp(page, 300);
    await place(page, 300, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
    await page.waitForTimeout(150);
    const d0 = await snap(page);
    await page.keyboard.down('ShiftLeft');
    await page.waitForTimeout(35);
    const dashing = await snap(page);
    await page.keyboard.up('ShiftLeft');
    check('2.15 Shift 触发冲刺（dash 状态、高速前冲、起步冲击波）', dashing.player.state === 'dash' && dashing.player.dashTimer > 0 && Math.abs(dashing.player.vx) >= 640 && dashing.shockwaves >= 1, JSON.stringify({ state: dashing.player.state, vx: dashing.player.vx, shock: dashing.shockwaves }));
    await page.waitForTimeout(240);
    const d1 = await snap(page);
    check('2.16 冲刺产生约 100~140px 位移并进入冷却，HUD 显示冷却秒数', d1.player.x - d0.player.x > 95 && d1.player.x - d0.player.x < 140 && d1.player.dashCooldown > 0.4 && /s$/.test((await page.locator('#skill-dash .skill-state').textContent()) || ''), `Δx=${(d1.player.x - d0.player.x).toFixed(1)} / cd=${d1.player.dashCooldown.toFixed(2)}`);
    await page.keyboard.down('ShiftLeft');
    await page.waitForTimeout(40);
    await page.keyboard.up('ShiftLeft');
    const d2 = await snap(page);
    check('2.17 冷却期间再次冲刺无效', d2.player.x - d1.player.x < 12 && d2.player.state !== 'dash', `Δx=${(d2.player.x - d1.player.x).toFixed(1)}`);
    try {
      await waitFn(page, () => {
        const st2 = window.__DINO__.debug.snapshot();
        const el = document.querySelector('#skill-dash .skill-state');
        return st2.player.dashCooldown <= 0.02 && el && el.textContent.trim() === '就绪';
      }, null, 3000);
    } catch { /* 下面单独断言 */ }
    await page.waitForTimeout(40);
    const dashHudReady = (await page.locator('#skill-dash .skill-state').textContent()) === '就绪';
    await page.keyboard.down('ShiftLeft');
    await page.waitForTimeout(45);
    const d3 = await snap(page);
    await page.keyboard.up('ShiftLeft');
    await page.waitForTimeout(320);
    check('2.18 冲刺冷却结束后 HUD 恢复“就绪”且可再次冲刺', dashHudReady && d3.player.state === 'dash' && d3.player.dashTimer > 0, JSON.stringify({ hudReady: dashHudReady, state: d3.player.state }));

    // 尾击（J）与吐息（K）
    await tp(page, 300);
    await place(page, 300, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
    await page.waitForTimeout(260);
    await page.keyboard.down('KeyJ');
    let atk = null;
    try {
      await waitFn(page, () => { const p = window.__DINO__.debug.snapshot().player; return p.attackTimer > 0 || p.state === 'attack' || p.attackCooldown > 0; }, null, 600);
      atk = (await snap(page)).player;
    } catch { atk = (await snap(page)).player; }
    await page.keyboard.up('KeyJ');
    check('2.19 J 键触发尾击（进入攻击状态并产生冷却）', Boolean(atk && (atk.attackTimer > 0 || atk.state === 'attack' || atk.attackCooldown > 0)), JSON.stringify({ state: atk?.state, cd: atk?.attackCooldown, atk: atk?.attackTimer }));
    await page.waitForTimeout(300);
    await page.keyboard.down('KeyK');
    let fire = null;
    try {
      await waitFn(page, () => window.__DINO__.debug.snapshot().projectiles >= 1, null, 700);
      fire = await snap(page);
    } catch { fire = await snap(page); }
    await page.keyboard.up('KeyK');
    check('2.20 K 键吐息发射火球（有飞行弹道且进入吐息冷却）', fire.projectiles >= 1 && fire.player.fireCooldown > 0, `projectiles=${fire.projectiles} cd=${fire.player.fireCooldown}`);
    await page.waitForTimeout(300);

    // 无伙伴 / 无对话的运行时守卫：调试接口与游戏 API 都无法唤起伙伴与对话
    const guard = await page.evaluate(() => {
      const g = window.__DINO__;
      g.debug.setHp(2);
      const setPartyRes = g.debug.setParty(['moss', 'frost']);
      g.debug.companionTick(3);
      const startDlgRes = g.debug.startDialog('boss_moss_intro');
      const flushRes = g.debug.flushDialog();
      const s2 = g.debug.snapshot();
      return {
        setPartyRes,
        startDlgRes,
        flushRes,
        hpAfterTick: s2.hp,
        companions: s2.companions,
        partyOwned: s2.partyOwned,
        boltCount: s2.companionBolts,
        dialog: s2.dialog,
        queued: s2.dialogQueued,
        phase: g.isDialoguePhase(),
        dialogDomHidden: document.getElementById('dialog').classList.contains('hidden'),
        dialogApi: g.debug.dialog(),
      };
    });
    check('2.21 伙伴系统运行时关闭：setParty 返回空、companionTick 不回血、无伙伴弹', Array.isArray(guard.setPartyRes) && guard.setPartyRes.length === 0 && guard.companions.length === 0 && guard.partyOwned.length === 0 && guard.boltCount === 0 && guard.hpAfterTick === 2, JSON.stringify({ hp: guard.hpAfterTick, party: guard.setPartyRes }));
    check('2.22 对话系统运行时关闭：startDialog 返回 false、flushDialog 为空、dialog 恒为 null、非对话阶段、DOM 隐藏', guard.startDlgRes === false && Array.isArray(guard.flushRes) && guard.flushRes.length === 0 && guard.dialog === null && guard.queued.length === 0 && guard.phase === false && guard.dialogDomHidden && guard.dialogApi.seenCount === 0, JSON.stringify({ start: guard.startDlgRes, dialog: guard.dialog, phase: guard.phase }));
    await setHp(page, 5);
  });

  // ================================================================ 3. 数值与 buff 管理
  await step('3. 数值与 buff 管理：Balance 不变量、五关曲线、试炼倍率、硬上限与玩家上限', async () => {
    // 3.1 总闸与不变量
    const srcIssues = Balance.checkBalanceInvariants();
    check('3.1 源码 Balance.checkBalanceInvariants() 无不变量问题', srcIssues.length === 0, JSON.stringify(srcIssues));
    check('3.2 硬上限常量：总倍率 3.0 / Boss 120 / 精英 24 / 小怪 20 / 二段跳 2 / 精英固定倍率 2.2 · 1.12 · 0.86 · 3', Balance.MAX_TOTAL_HP_MUL === 3 && Balance.MAX_BOSS_HP === 120 && Balance.MAX_ELITE_HP === 24 && Balance.MAX_MOB_HP === 20 && Balance.MAX_JUMPS === 2 && Balance.ELITE.hpMul === 2.2 && Balance.ELITE.speedMul === 1.12 && Balance.ELITE.cooldownMul === 0.86 && Balance.ELITE.dropMul === 3);
    const bal = await page.evaluate(() => window.__DINO__.debug.balance());
    check('3.3 页面运行时 debug.balance()：COMBAT_ONLY = true、不变量为空、上限与源码一致', bal.combatOnly === true && Array.isArray(bal.invariants) && bal.invariants.length === 0 && bal.caps.totalHpMul === Balance.MAX_TOTAL_HP_MUL && bal.caps.bossHp === Balance.MAX_BOSS_HP && bal.caps.eliteHp === Balance.MAX_ELITE_HP && bal.caps.mobHp === Balance.MAX_MOB_HP && bal.caps.maxJumps === 2 && bal.caps.player.maxHpCap === 7 && bal.caps.player.fireDamageCap === 4 && bal.caps.player.dashCooldownMin === 0.67, JSON.stringify({ inv: bal.invariants, caps: bal.caps }));
    check('3.4 精英倍率与遭遇战参数随运行时暴露（固定 2.2/1.12/0.86/3；预警 0.9s、波次间隔 0.8s、突破回血 1）', bal.elite.hpMul === 2.2 && bal.elite.speedMul === 1.12 && bal.elite.cooldownMul === 0.86 && bal.elite.dropMul === 3 && bal.arena.telegraph === 0.9 && bal.arena.gap === 0.8 && bal.arena.clearHeal === 1 && bal.arena.clearCoinsBase === 6 && bal.arena.clearCoinsPerLevel === 2, JSON.stringify({ elite: bal.elite, arena: bal.arena }));

    // 3.5 五关标准难度曲线（第一关沿用当前新开的森林局）
    const curve = [];
    for (const def of LEVELS) {
      await bootWithSave(page, saveForLevel(def.id));
      await startRun(page, def.id);
      const s = await snap(page);
      const mul = Balance.enemyHpMul(def.id, 0);
      const base = BASE_LEVEL_STATES[def.id];
      const bad = [];
      for (const e of base.enemies) {
        if (e.id === 'boss') continue;
        const got = s.enemiesAlive.find((x) => x.id === e.id);
        const want = Balance.scaleEnemyHp(e.hp, mul);
        if (!got || got.hp !== want || got.maxHp !== want) bad.push(`${e.id}: got ${got?.hp}/${got?.maxHp} want ${want}`);
      }
      const wantBoss = Balance.scaleEnemyHp(def.bossHp, mul, { boss: true });
      curve.push({ id: def.id, mul: s.enemyHpMul });
      check(`3.5 [${def.id}] 标准难度：敌人倍率 ×${mul}、Boss ${wantBoss}、全部小怪生命 = round(基础 × 倍率)、无越界`, s.trialTier === 0 && s.enemyHpMul === mul && s.bossHp === wantBoss && wantBoss <= Balance.MAX_BOSS_HP && bad.length === 0 && s.enemiesAlive.every((x) => (x.id === 'boss' ? x.hp <= Balance.MAX_BOSS_HP : x.hp <= Balance.MAX_MOB_HP)), `mul=${s.enemyHpMul} boss=${s.bossHp}/${wantBoss} ${bad.slice(0, 3).join('; ')}`);
      check(`3.5 [${def.id}] 初始敌人 ${base.enemies.length} 只（含 Boss）、全部来自关卡原编排（无遭遇战 / 无精英混入）`, s.enemiesAlive.length === base.enemies.length && s.enemiesAlive.every((x) => !x.arenaId && !x.elite), `${s.enemiesAlive.length}`);
      check(`3.6 [${def.id}] 限时 ${def.parTime}s 与基础 Boss 血量 ${def.bossHp} 符合 7.0 曲线（180/240/300/360/420 与 18/24/34/36/40）`, def.parTime === [180, 240, 300, 360, 420][def.order - 1] && def.bossHp === [18, 24, 34, 36, 40][def.order - 1], `parTime=${def.parTime} bossBase=${def.bossHp}`);
    }
    check('3.7 五关标准难度倍率严格递增：1.00 → 1.15 → 1.30 → 1.45 → 1.60（逐关 +15%）', JSON.stringify(curve.map((c) => c.mul)) === JSON.stringify([1, 1.15, 1.3, 1.45, 1.6]), JSON.stringify(curve));

    // 3.8 试炼倍率（森林）：每级 +15%，Lv.5 封顶（1.75），超过 5 次通关仍按 Lv.5 计
    for (const [clears, wantMul] of [[1, 1.15], [2, 1.3], [5, 1.75], [99, 1.75]]) {
      const wantTier = Math.min(5, clears);
      await bootWithSave(page, saveForLevel('forest', { clears }));
      await startRun(page, 'forest');
      const s = await snap(page);
      const wantBoss = Balance.scaleEnemyHp(18, wantMul, { boss: true });
      const hud = await page.evaluate(() => ({ hidden: document.getElementById('hud-trial').classList.contains('hidden'), text: document.getElementById('hud-trial-text').textContent, title: document.getElementById('hud-trial').getAttribute('title') || '' }));
      check(`3.8 森林试炼（clears=${clears}）：Lv.${wantTier}、敌人倍率 ×${wantMul}、Boss ${wantBoss}、小怪生命按倍率取整`, s.trialTier === wantTier && s.enemyHpMul === wantMul && s.bossHp === wantBoss && s.bossHp <= Balance.MAX_BOSS_HP && s.enemiesAlive.filter((x) => x.id !== 'boss').every((x) => x.hp === Balance.scaleEnemyHp(BASE_HP.forest[x.id], wantMul)), JSON.stringify({ tier: s.trialTier, mul: s.enemyHpMul, boss: s.bossHp, wantBoss }));
      check(`3.9 森林试炼 Lv.${wantTier}：HUD 徽章显示「试炼 Lv.${wantTier}」并提示 ×${wantMul} 与奖励加成`, !hud.hidden && hud.text === `试炼 Lv.${wantTier}` && hud.title.includes(`×${wantMul}`) && hud.title.includes(`+${Math.round(wantTier * 30)}%`), `${hud.text} / ${hud.title}`);
    }

    // 3.10 极端点：终章试炼 Lv.5（1.6 × 1.75 = 2.8）——BOSS 112 / 120，精英被硬上限 24 夹住
    await bootWithSave(page, saveForLevel('genesis', { clears: 5 }));
    await startRun(page, 'genesis');
    const g5 = await snap(page);
    const mul5 = Balance.enemyHpMul('genesis', 5);
    check('3.10 终章试炼 Lv.5：总倍率 2.8（≤ 3.0 上限）、Boss 112/120、全部小怪 ≤ 20', g5.trialTier === 5 && g5.enemyHpMul === mul5 && mul5 === 2.8 && g5.bossHp === Balance.scaleEnemyHp(40, mul5, { boss: true }) && g5.bossHp === 112 && g5.enemiesAlive.every((x) => (x.id === 'boss' ? x.hp <= Balance.MAX_BOSS_HP : x.hp <= Balance.MAX_MOB_HP)), JSON.stringify({ mul: g5.enemyHpMul, boss: g5.bossHp }));
    await tp(page, 3150);
    await waitFn(page, () => { const s = window.__DINO__.debug.snapshot(); return s.arenaActive && s.arenaActive.id === 'genesis_a3' && s.arenaActive.state === 'telegraph'; }, null, 2500);
    await waitFn(page, () => window.__DINO__.debug.snapshot().enemiesAlive.some((e) => e.arenaId === 'genesis_a3'), null, 3000);
    await killCurrentArenaWave(page);
    await waitFn(page, () => window.__DINO__.debug.snapshot().enemiesAlive.some((e) => e.arenaId === 'genesis_a3' && e.elite), null, 3000);
    const g5w2 = await snap(page);
    const elite5 = g5w2.enemiesAlive.find((e) => e.arenaId === 'genesis_a3' && e.elite);
    const rawElite = 4 * mul5 * Balance.ELITE.hpMul;
    check('3.11 终章试炼 Lv.5 精英「回响」：基础 4 × 2.8 × 2.2 = 24.64 → 被硬上限夹到 24（数值不崩坏）', Boolean(elite5) && elite5.type === 'echo' && elite5.hp === 24 && elite5.maxHp === 24 && rawElite > 24 && g5w2.enemiesAlive.filter((e) => e.arenaId === 'genesis_a3').every((e) => (e.elite ? e.hp <= Balance.MAX_ELITE_HP : e.hp <= Balance.MAX_MOB_HP)), JSON.stringify({ eliteHp: elite5?.hp, raw: +rawElite.toFixed(2), wave: g5w2.enemiesAlive.filter((e) => e.arenaId === 'genesis_a3').map((e) => [e.type, e.hp, e.elite]) }));

    // 3.12 玩家侧 buff 上限：升级越界写入被夹到 Lv.2，生命 7 / 吐息 4 / 冲刺冷却 0.67；伙伴不提供额外增益
    await bootWithSave(page, saveForLevel('forest', { evo: 3, upgrades: { vitality: 9, dash: 9, breath: 9 } }));
    await startRun(page, 'forest');
    const cap = await snap(page);
    check('3.12 升级越界（9/9/9）被存档夹到 Lv.2：生命 7、吐息 4、冲刺冷却 0.67，均不超过 PLAYER_CAP；7 颗心 HUD 无空格', cap.maxHp === 7 && cap.hp === 7 && cap.mods.fireDamage === 4 && cap.mods.dashCooldown === 0.67 && cap.upgrades.vitality === 2 && cap.upgrades.dash === 2 && cap.upgrades.breath === 2 && cap.maxHp <= Balance.PLAYER_CAP.maxHpCap && cap.mods.fireDamage <= Balance.PLAYER_CAP.fireDamageCap && cap.mods.dashCooldown >= Balance.PLAYER_CAP.dashCooldownMin && (await page.locator('#hud-hearts .heart').count()) === 7 && (await page.locator('#hud-hearts .heart.empty').count()) === 0, JSON.stringify({ maxHp: cap.maxHp, mods: cap.mods, upgrades: cap.upgrades }));
    check('3.13 玩家侧无伙伴额外增益：满级进化 + 满级升级也只有 7 点生命上限、无伙伴弹 / 伙伴计时', cap.companions.length === 0 && cap.companionBolts === 0 && cap.maxHp === Balance.PLAYER_CAP.maxHpCap && Object.keys(cap.companionTimer).length === 0, JSON.stringify({ companions: cap.companions, maxHp: cap.maxHp }));
  });

  // ================================================================ 4. 遭遇战系统
  await step('4. 遭遇战系统：五关 14 场（触发 → 预警 → 封锁 → 2 波 → 精英 → 突破奖励 → 存档）', async () => {
    const total = { arenas: 0, waves: 0, enemies: 0, elites: 0 };
    for (const def of LEVELS) {
      const levelId = def.id;
      const arenaDefs = ARENAS[levelId];
      const summary = arenaSummary(levelId);
      total.arenas += summary.arenas;
      total.waves += summary.waves;
      total.enemies += summary.enemies;
      total.elites += summary.elites;
      check(`4.0 [${levelId}] 遭遇战编排 ${summary.arenas} 场 / ${summary.waves} 波 / ${summary.enemies} 敌 / ${summary.elites} 精英（每场 2 波，至少 1 名精英）`, summary.arenas === arenaDefs.length && summary.arenas >= 2 && summary.waves === summary.arenas * 2 && summary.elites >= 1, JSON.stringify(summary));

      await bootWithSave(page, saveForLevel(levelId));
      await startRun(page, levelId);
      const s0 = await snap(page);
      const mul = s0.enemyHpMul;
      const reward = Balance.arenaClearCoins(levelId);
      check(`4.0 [${levelId}] 开局：${arenaDefs.length} 场遭遇战全部待触发、HUD 徽章隐藏、每场突破奖励金币 +${reward}`, s0.arenas.length === arenaDefs.length && s0.arenas.every((a, i) => a.id === arenaDefs[i].id && a.state === 'idle' && !a.cleared && a.lockX === arenaDefs[i].lockX && a.waves === 2) && (await page.evaluate(() => document.getElementById('hud-arena').classList.contains('hidden'))) && reward === 6 + 2 * (def.order - 1), JSON.stringify(s0.arenas.map((a) => [a.id, a.state])));

      for (let ai = 0; ai < arenaDefs.length; ai += 1) {
        const adef = arenaDefs[ai];
        const tag = `${levelId}/${adef.id}`;

        // —— 真实按键走进触发线
        await tp(page, adef.triggerX - 30);
        await page.waitForTimeout(70);
        await page.keyboard.down('ArrowRight');
        await waitFn(page, (id) => {
          const s = window.__DINO__.debug.snapshot();
          return s.arenaActive && s.arenaActive.id === id && s.arenaActive.state === 'telegraph';
        }, adef.id, 2500);
        await page.keyboard.up('ArrowRight');
        const tele = await page.evaluate(() => {
          const s = window.__DINO__.debug.snapshot();
          const chip = document.getElementById('hud-arena');
          return {
            arenaActive: s.arenaActive,
            chipText: document.getElementById('hud-arena-text').textContent,
            chipHidden: chip.classList.contains('hidden'),
            chipTele: chip.classList.contains('is-telegraph'),
            toast: document.getElementById('toast').textContent,
            enemiesInArena: s.enemiesAlive.filter((e) => e.arenaId).length,
          };
        });
        check(`4.1 [${tag}] 踏入触发线 → 0.9 秒「来袭预警」：暂时不出怪、HUD 徽章「遭遇战 · 来袭预警 · ${adef.name}」带脉冲样式、toast 提示击败所有敌人`, tele.arenaActive?.state === 'telegraph' && tele.arenaActive.id === adef.id && tele.arenaActive.lockX === adef.lockX && tele.enemiesInArena === 0 && !tele.chipHidden && tele.chipTele && tele.chipText === `遭遇战 · 来袭预警 · ${adef.name}` && tele.toast.includes('遭遇战') && tele.toast.includes(adef.name) && tele.toast.includes('击败所有敌人'), JSON.stringify({ state: tele.arenaActive?.state, chip: tele.chipText, toast: tele.toast }));

        // —— 封锁线：预警期即生效，把玩家放到封锁线前 20px 并持续按右 0.22 秒
        const wall = await page.evaluate(() => {
          const g = window.__DINO__;
          const a = g.debug.snapshot().arenaActive;
          if (!a) throw new Error('telegraph 已结束，未能读取封锁线');
          g.debug.setHp(g.maxHp);
          const limit = a.lockX - g.dino.width;
          g.debug.teleport(a.lockX - 20);
          return { limit, lockX: a.lockX, hp: g.maxHp, width: g.dino.width };
        });
        await page.waitForTimeout(30);
        await page.keyboard.down('ArrowRight');
        await page.waitForTimeout(220);
        await page.keyboard.up('ArrowRight');
        const locked = await snap(page);
        const atWall = Math.abs(locked.player.x - wall.limit) <= 2.5;
        check(`4.2 [${tag}] 封锁线生效：持续按右仍被挡在 lockX ${wall.lockX} 前（x=${locked.player.x.toFixed(1)} / 极限 ${wall.limit} = lockX − 角色宽度 ${wall.width}）`, locked.player.x <= wall.limit + 0.6 && (atWall || locked.hp < wall.hp), JSON.stringify({ x: locked.player.x, limit: wall.limit, hp: locked.hp }));

        // —— 第 1 波
        await waitFn(page, ({ id, n }) => {
          const s = window.__DINO__.debug.snapshot();
          return s.arenaActive && s.arenaActive.id === id && s.arenaActive.state === 'active' && s.enemiesAlive.filter((e) => e.arenaId === id).length === n;
        }, { id: adef.id, n: adef.waves[0].length }, 2800);
        const w1 = await readArenaWave(page, adef, 0, mul);
        check(`4.3 [${tag}] 第 1 波：${adef.waves[0].map(describeSpec).join(' + ')}，生命 / 掉落 / 速度 / 冷却逐只按 Balance 核对，HUD 显示「遭遇战 1/2 · ${adef.name} · 剩余 ${adef.waves[0].length}」`, w1.problems.length === 0 && w1.chipText === `遭遇战 1/2 · ${adef.name} · 剩余 ${adef.waves[0].length}` && !w1.chipHidden, w1.problems.length ? w1.problems.join('; ') : w1.chipText);

        // 击杀第 1 波 → HUD 进入波次间隔（不显示剩余）→ 0.8 秒后出第 2 波
        const t1 = Date.now();
        const killed1 = await killCurrentArenaWave(page);
        const chipGap = await page.evaluate(() => document.getElementById('hud-arena-text').textContent);
        check(`4.4 [${tag}] 第 1 波全部可击杀（${killed1.length} 只），清空后 HUD 显示「遭遇战 1/2 · ${adef.name}」等待下一波`, killed1.length === adef.waves[0].length && chipGap === `遭遇战 1/2 · ${adef.name}`, `${killed1.length} / ${chipGap}`);
        await waitFn(page, ({ id, n }) => {
          const s = window.__DINO__.debug.snapshot();
          return s.arenaActive && s.arenaActive.id === id && s.arenaActive.waveIndex === 1 && s.enemiesAlive.filter((e) => e.arenaId === id).length === n;
        }, { id: adef.id, n: adef.waves[1].length }, 3200);
        const gapMs = Date.now() - t1;
        const w2 = await readArenaWave(page, adef, 1, mul);
        const eliteSpecs = adef.waves[1].filter((x) => x.elite);
        check(`4.5 [${tag}] 间隔 ${gapMs}ms（≥ 550ms）后出第 2 波：${adef.waves[1].map(describeSpec).join(' + ')}；生命与精英倍率（×2.2 生命 / ×1.12 移速 / ×0.86 冷却 / ×3 掉落）逐只核对`, gapMs >= 550 && w2.problems.length === 0 && w2.chipText === `遭遇战 2/2 · ${adef.name} · 剩余 ${adef.waves[1].length}`, w2.problems.length ? w2.problems.join('; ') : `gap=${gapMs}ms chip=${w2.chipText}`);
        check(`4.6 [${tag}] 精英配置符合编排：${eliteSpecs.length > 0 ? eliteSpecs.map((x) => x.type + ' 精英').join(' + ') + ' 标记 elite=true 且受 24 上限约束' : '本场为热身场，无精英（elite=false）'}`, w2.enemies.every((e, i) => e.elite === Boolean(adef.waves[1][i].elite)) && w2.enemies.every((e) => (e.elite ? e.hp <= Balance.MAX_ELITE_HP : e.hp <= Balance.MAX_MOB_HP)) && w2.enemies.filter((e) => e.elite).length === eliteSpecs.length, JSON.stringify(w2.enemies.map((e) => [e.type, e.hp, e.elite])));

        // 突破：先把玩家放回关卡起点安全区，设 2 点生命并记录金币，再击杀第 2 波
        await tp(page, 70);
        await page.waitForTimeout(60);
        const preFin = await page.evaluate(() => {
          const g = window.__DINO__;
          g.debug.setHp(2);
          return { coins: g.coins, t: performance.now() };
        });
        const dead2 = await killCurrentArenaWave(page);
        await waitFn(page, (id) => {
          const s = window.__DINO__.debug.snapshot();
          const a = s.arenas.find((x) => x.id === id);
          return Boolean(a && a.cleared && (!s.arenaActive || s.arenaActive.id !== id));
        }, adef.id, 3200);
        const fin = await page.evaluate(() => {
          const g = window.__DINO__;
          const s = g.debug.snapshot();
          const chip = document.getElementById('hud-arena');
          return {
            arenas: s.arenas,
            arenaActive: s.arenaActive,
            coins: s.coins,
            hp: s.hp,
            toast: document.getElementById('toast').textContent,
            chipHidden: chip.classList.contains('hidden'),
            chipTele: chip.classList.contains('is-telegraph'),
            runArenas: Array.isArray(g.save.run?.arenas) ? [...g.save.run.arenas] : [],
            t: performance.now(),
          };
        });
        const dt = fin.t - preFin.t;
        const me = fin.arenas.find((a) => a.id === adef.id);
        check(`4.7 [${tag}] 清空第 2 波（${dead2.length} 只）后经过 0.8 秒间隔才结算突破（${Math.round(dt)}ms ≥ 550ms），状态置为 cleared、无进行中遭遇战、HUD 徽章隐藏`, dead2.length === adef.waves[1].length && dt >= 550 && me?.cleared === true && me.state === 'cleared' && fin.arenaActive === null && fin.chipHidden && !fin.chipTele, `dt=${Math.round(dt)}ms state=${me?.state}`);
        check(`4.8 [${tag}] 突破奖励：金币 +${reward}（结算后 ≥ 结算前 + ${reward}）、生命 +1（2 → 3）、toast「遭遇战突破！金币 +${reward} · 生命 +1」`, fin.hp === 3 && fin.coins >= preFin.coins + reward && fin.toast.includes(`遭遇战突破！金币 +${reward}`) && fin.toast.includes('生命 +1'), JSON.stringify({ hp: fin.hp, coinsBefore: preFin.coins, coinsAfter: fin.coins, toast: fin.toast }));
        check(`4.9 [${tag}] 突破写入进行中存档：run.arenas 含 ${adef.id}`, fin.runArenas.includes(adef.id), JSON.stringify(fin.runArenas));

        // 封锁解除：从 lockX-30 按右 0.26 秒应越过封锁线（先清掉可能的受伤硬直 / 场景危险物干扰，最多试 3 次）
        let passedX = 0;
        for (let attempt = 0; attempt < 3 && passedX <= adef.lockX - 16; attempt += 1) {
          await page.evaluate(() => {
            const g = window.__DINO__;
            g.debug.setHp(g.maxHp);
            g.dino.hurtTimer = 0;
            g.dino.invulnTimer = 0.8;
            g.dino.dashTimer = 0;
            g.dino.attackTimer = 0;
          });
          await tp(page, adef.lockX - 30);
          await page.waitForTimeout(35);
          await page.keyboard.down('ArrowRight');
          await page.waitForTimeout(280);
          await page.keyboard.up('ArrowRight');
          passedX = (await snap(page)).player.x;
        }
        check(`4.10 [${tag}] 突破后封锁解除：从 lockX-30 按右 0.28 秒越过封锁线（x=${passedX.toFixed(1)} > ${(adef.lockX - 16).toFixed(1)}）`, passedX > adef.lockX - 16, `x=${passedX.toFixed(1)}`);

        // 森林第 1 场之后：存档刷新续玩 + 已突破不再触发 + 检查点规则
        if (levelId === 'forest' && ai === 0) {
          await page.reload({ waitUntil: 'networkidle' });
          await waitFn(page, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 9000);
          await page.waitForTimeout(320);
          const cont = await page.evaluate(() => ({ disabled: document.getElementById('btn-continue').disabled, sub: document.getElementById('continue-sub').textContent }));
          check('4.13 突破森林第 1 场后刷新页面：首页「继续游戏」可用（进行中存档保留）', cont.disabled === false && !cont.sub.includes('暂无存档'), JSON.stringify(cont));
          await page.click('#btn-continue');
          await waitFn(page, () => window.__DINO__.state === 'playing', null, 3500);
          await blur(page);
          await page.waitForTimeout(260);
          const rs = await snap(page);
          check('4.14 读档续玩：森林第 1 场保持已突破（cleared）、第 2 场 idle、无进行中遭遇战、试炼仍为 Lv.0、无对话', rs.levelId === 'forest' && rs.trialTier === 0 && rs.arenas[0].cleared === true && rs.arenas[0].state === 'cleared' && rs.arenas[1].cleared === false && rs.arenas[1].state === 'idle' && rs.arenaActive === null && rs.dialog === null, JSON.stringify(rs.arenas));
          await tp(page, 380);
          await page.waitForTimeout(1200);
          const again = await page.evaluate(() => {
            const s = window.__DINO__.debug.snapshot();
            return { active: s.arenaActive, states: s.arenas.map((a) => a.state), enemies: s.enemiesAlive.filter((e) => e.arenaId).length, chipHidden: document.getElementById('hud-arena').classList.contains('hidden') };
          });
          check('4.15 已突破遭遇战不会重复触发：回到 forest_a1 触发区内 1.2 秒无预警、无新敌人、HUD 徽章隐藏', again.active === null && again.states[0] === 'cleared' && again.states[1] === 'idle' && again.enemies === 0 && again.chipHidden, JSON.stringify(again));
          const cpRule = await page.evaluate(() => {
            const g = window.__DINO__;
            const orig = { cp: g.checkpointIndex, cleared: g.clearedArenaIds, arenas: g.arenas, runArenas: g.save.run.arenas };
            g.checkpointIndex = 1; // 森林检查点 1（x=2660）：在第 1 场封锁线 860 之后、第 2 场触发线 2700 之前
            g.save.run.arenas = [];
            g._initArenas('forest', g.save.run);
            const cp1 = g.arenas.map((a) => [a.id, a.state === 'cleared']);
            g.checkpointIndex = 3; // 森林检查点 3（x=5980）：在两场之后
            g.save.run.arenas = [];
            g._initArenas('forest', g.save.run);
            const cp3 = g.arenas.map((a) => [a.id, a.state === 'cleared']);
            g.checkpointIndex = orig.cp;
            g.clearedArenaIds = orig.cleared;
            g.arenas = orig.arenas;
            g.save.run.arenas = orig.runArenas;
            return { cp1, cp3, restored: g.arenas.map((a) => [a.id, a.state]) };
          });
          check('4.16 检查点恢复规则：读档点在第 1 场封锁线之后（检查点 1）只视为第 1 场已突破；检查点 3 视为两场均突破；验证后运行状态已还原', JSON.stringify(cpRule.cp1) === JSON.stringify([['forest_a1', true], ['forest_a2', false]]) && JSON.stringify(cpRule.cp3) === JSON.stringify([['forest_a1', true], ['forest_a2', true]]) && JSON.stringify(cpRule.restored) === JSON.stringify([['forest_a1', 'cleared'], ['forest_a2', 'idle']]), JSON.stringify(cpRule));
        }
      }

      // 本关全部遭遇战清空后的汇总
      const allDone = await page.evaluate(() => {
        const g = window.__DINO__;
        const s = g.debug.snapshot();
        return { arenas: s.arenas.map((a) => [a.id, a.state, a.cleared]), runArenas: Array.isArray(g.save.run?.arenas) ? [...g.save.run.arenas] : [], chipHidden: document.getElementById('hud-arena').classList.contains('hidden') };
      });
      check(`4.11 [${levelId}] 本关 ${arenaDefs.length} 场遭遇战全部突破：全部 cleared、存档 run.arenas 记录齐全、HUD 徽章保持隐藏`, allDone.arenas.every(([id, st, cl]) => st === 'cleared' && cl === true) && arenaDefs.every((a) => allDone.runArenas.includes(a.id)) && allDone.runArenas.length === arenaDefs.length && allDone.chipHidden, JSON.stringify(allDone));
    }
    check('4.12 全局汇总：五关共 14 场遭遇战 / 28 波 / 64 只敌人 / 6 名精英', total.arenas === 14 && total.waves === 28 && total.enemies === 64 && total.elites === 6, JSON.stringify(total));
  });

  // ================================================================ 5. 五关通关与 Boss
  await step('5. 五关通关与 Boss：无初醒 / 执念 / 和解台词、枯寂三阶段、终章无结局直接结算、新限时', async () => {
    const titles = { forest: '冒险成功！', ice: '洞穴通关！', volcano: '火山通关！', sky: '天空通关！', genesis: '终章通关！' };
    const parLabel = { forest: '03:00', ice: '04:00', volcano: '05:00', sky: '06:00', genesis: '07:00' };
    const wakeAt = { forest: 6100, volcano: 4330, sky: 4510, genesis: 3960 };
    for (let li = 0; li < LEVELS.length; li += 1) {
      const def = LEVELS[li];
      const levelId = def.id;
      const base = BASE_LEVEL_STATES[levelId];
      const mul = Balance.enemyHpMul(levelId, 0);
      const bossWant = Balance.scaleEnemyHp(def.bossHp, mul, { boss: true });
      await bootWithSave(page, saveForLevel(levelId));
      await startRun(page, levelId);
      const s0 = await snap(page);
      check(`5.1 [${levelId}] 标准开局：Boss 沉睡、生命 ${bossWant}、无任何对话（dialog=null、队列空、dialogSeen 空、非对话阶段）、无出战伙伴`, s0.levelId === levelId && s0.bossState === 'sleep' && s0.bossHp === bossWant && s0.dialog === null && s0.dialogQueued.length === 0 && s0.dialogSeen.length === 0 && s0.dialogPhase === false && s0.partyOwned.length === 0, JSON.stringify({ boss: s0.bossHp, state: s0.bossState, dialog: s0.dialog }));

      if (levelId === 'ice') {
        // 冰雪洞穴：先拾取把守在「冰晶哨卡」（第 3 场遭遇战）高台上的冰晶钥匙
        const c = await page.evaluate(() => {
          const g = window.__DINO__;
          const c0 = g.level.crystals?.[0];
          return c0 ? { id: c0.id, x: c0.x, y: c0.y } : null;
        });
        check('5.2 [ice] 冰晶钥匙 crystal_1 位于第 3 场遭遇战「冰晶哨卡」封锁区内的高台（x=4065, y=204）', Boolean(c) && c.id === 'crystal_1' && c.x === 4065 && c.y === 204, JSON.stringify(c));
        await tp(page, c.x - 13, c.y - 20);
        await waitFn(page, () => window.__DINO__.debug.snapshot().collectedIds.includes('crystal_1'), null, 1500);
        await waitFn(page, () => { const s = window.__DINO__.debug.snapshot(); return s.arenaActive && s.arenaActive.id === 'ice_a3'; }, null, 2500);
        await tp(page, 60);
        await clearActiveArenaQuick(page, 'ice_a3');
        await page.waitForTimeout(120);
        const afterCrystal = await page.evaluate(() => {
          const g = window.__DINO__;
          const s = g.debug.snapshot();
          return { crystals: g.level.crystals.length, collected: s.collectedIds.includes('crystal_1'), a3: s.arenas.find((a) => a.id === 'ice_a3'), dialog: s.dialog, queued: s.dialogQueued, bossAwake: s.bossAwake, state: s.state };
        });
        check('5.2 [ice] 拾取冰晶钥匙并清空「冰晶哨卡」：机关解除、Boss 仍未醒、无对话', afterCrystal.crystals === 0 && afterCrystal.collected === true && afterCrystal.a3?.cleared === true && afterCrystal.dialog === null && afterCrystal.queued.length === 0 && afterCrystal.bossAwake === false && afterCrystal.state === 'playing', JSON.stringify(afterCrystal));
        await tp(page, 4460);
      } else {
        await tp(page, wakeAt[levelId]);
      }
      await waitFn(page, () => window.__DINO__.debug.snapshot().bossAwake === true, null, 2500);
      await page.waitForTimeout(170);
      const awake = await page.evaluate(() => {
        const s = window.__DINO__.debug.snapshot();
        return {
          bossAwake: s.bossAwake, bossState: s.bossState, bossHp: s.bossHp, dialog: s.dialog, queued: s.dialogQueued, seen: s.dialogSeen,
          dialogHidden: document.getElementById('dialog').classList.contains('hidden'),
          barHidden: document.getElementById('boss-bar').classList.contains('hidden'),
          bossName: document.getElementById('boss-name').textContent,
          hpText: document.getElementById('boss-hp-text').textContent,
          toast: document.getElementById('toast').textContent,
        };
      });
      check(`5.3 [${levelId}] 越过触发线唤醒 Boss：血条出现（${def.bossName} / ${bossWant}）、无初醒台词与对话框、无旁白入队`, awake.bossAwake && awake.bossState === 'active' && awake.bossHp === bossWant && !awake.barHidden && awake.bossName.includes(def.bossName.split(' · ')[0]) && awake.hpText.includes(String(bossWant)) && awake.dialog === null && awake.queued.length === 0 && awake.seen.length === 0 && awake.dialogHidden, JSON.stringify({ name: awake.bossName, hpText: awake.hpText, dialog: awake.dialog, queued: awake.queued, toast: awake.toast }));
      await shot(page, `70-${levelId}-boss.png`);

      if (levelId === 'genesis') {
        // 枯寂三阶段（按 7.0 标准倍率 1.6 后的生命 64 计）：64 → 42（回响之影 → 双影共鸣）→ 21（源核真形）→ 0；无执念台词，阶段转换回血 +1
        const bossStart = awake.bossHp;
        const dmg2 = Math.ceil(bossStart / 3);
        const hp2Want = bossStart - dmg2; // 42（≤ 2/3 且 > 1/3）
        const hp3Want = Math.ceil(bossStart / 3) - 1; // 21（< 1/3）
        const dmg3 = hp2Want - hp3Want; // 21
        const pre = await page.evaluate(() => { const g = window.__DINO__; g.debug.setHp(3); g.debug.clearInvuln(); const b = g.level.enemies.find((e) => e.id === 'boss'); return { hp: g.hp, stage: b.bossStage, phase2: Boolean(b.phase2), bossHp: b.hp }; });
        await page.evaluate((d) => window.__DINO__.debug.hurtBoss(d), dmg2);
        await page.waitForTimeout(280);
        const st2 = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); const b = s.enemiesAlive.find((e) => e.id === 'boss'); return { bossHp: s.bossHp, stage: b?.stage, phase2: b?.phase2, hp: s.hp, dialog: s.dialog, queued: s.dialogQueued, seen: s.dialogSeen, toast: document.getElementById('toast').textContent, dialogHidden: document.getElementById('dialog').classList.contains('hidden') }; });
        await page.evaluate((d) => { const g = window.__DINO__; g.debug.setHp(4); g.debug.clearInvuln(); g.debug.hurtBoss(d); }, dmg3);
        await page.waitForTimeout(280);
        const st3 = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); const b = s.enemiesAlive.find((e) => e.id === 'boss'); return { bossHp: s.bossHp, stage: b?.stage, phase2: b?.phase2, hp: s.hp, dialog: s.dialog, queued: s.dialogQueued, seen: s.dialogSeen, toast: document.getElementById('toast').textContent, dialogHidden: document.getElementById('dialog').classList.contains('hidden') }; });
        check(`5.4 [genesis] 枯寂一阶段「回响之影」：${bossStart}/${bossStart} 生命、阶段 1、未进入 phase2`, pre.stage === 1 && pre.phase2 === false && pre.bossHp === bossStart && bossStart === Balance.scaleEnemyHp(40, 1.6, { boss: true }) && pre.hp === 3, JSON.stringify(pre));
        check(`5.4 [genesis] 枯寂二阶段「双影共鸣」：生命 ${hp2Want}（≤ 2/3）→ 阶段 2，转阶段回血 +1（3 → 4）并 toast 播报；无「执念」台词、无对话框`, st2.bossHp === hp2Want && st2.bossHp / bossStart <= 2 / 3 && st2.bossHp / bossStart > 1 / 3 && st2.stage === 2 && st2.hp === 4 && st2.dialog === null && st2.queued.length === 0 && st2.seen.length === 0 && st2.dialogHidden && st2.toast.includes('双影共鸣'), JSON.stringify(st2));
        check(`5.4 [genesis] 枯寂三阶段「源核真形」：生命 ${hp3Want}（< 1/3）→ 阶段 3，转阶段回血 +1（4 → 5）并 toast 播报；无台词`, st3.bossHp === hp3Want && st3.bossHp / bossStart < 1 / 3 && st3.stage === 3 && st3.hp === 5 && st3.dialog === null && st3.queued.length === 0 && st3.seen.length === 0 && st3.dialogHidden && st3.toast.includes('源核真形'), JSON.stringify(st3));
      }

      // 击败 Boss：生命 2 → 3、屏障消散、大门开启、图鉴收录、无和解台词
      const killRes = await page.evaluate(() => {
        const g = window.__DINO__;
        g.debug.setHp(2);
        g.debug.clearInvuln();
        g.debug.hurtBoss(999);
        const s = g.debug.snapshot();
        return { hpAfter: s.hp, bossDefeated: s.bossDefeated, barrierOpen: s.barrierOpen, gateOpen: s.gateOpen, bossHp: s.bossHp, dialog: s.dialog, queued: s.dialogQueued, seen: s.dialogSeen, state: s.state };
      });
      await page.waitForTimeout(420);
      const post = await page.evaluate(() => {
        const g = window.__DINO__;
        const s = g.debug.snapshot();
        return { bossDefeated: s.bossDefeated, barrierOpen: s.barrierOpen, gateOpen: s.gateOpen, bossHp: s.bossHp, hp: s.hp, state: s.state, codex: s.codex, barHidden: document.getElementById('boss-bar').classList.contains('hidden'), toast: document.getElementById('toast').textContent, dialog: s.dialog, queued: s.dialogQueued, seen: s.dialogSeen, endingHidden: document.getElementById('overlay-ending').classList.contains('hidden'), dialogHidden: document.getElementById('dialog').classList.contains('hidden') };
      });
      check(`5.5 [${levelId}] 击败 Boss：屏障消散、大门开启、图鉴收录 ${BOSS_CODEX[levelId]}、生命 +1（2 → 3）、血条隐藏、无和解 / 退场台词`, killRes.bossDefeated && killRes.barrierOpen && killRes.gateOpen && killRes.bossHp === 0 && post.bossDefeated && post.barrierOpen && post.gateOpen && post.bossHp === 0 && killRes.hpAfter === 3 && post.hp === 3 && post.codex.includes(BOSS_CODEX[levelId]) && post.barHidden && post.dialog === null && post.queued.length === 0 && post.seen.length === 0 && post.dialogHidden && post.state === 'playing', JSON.stringify({ hpAfter: killRes.hpAfter, codex: post.codex, barHidden: post.barHidden, dialog: post.dialog }));

      // 走向终点之门 → 胜利演出 → 结算
      const gate = base.gate;
      await tp(page, gate.triggerX - 80);
      await page.waitForTimeout(60);
      await page.keyboard.down('ArrowRight');
      await waitFn(page, () => ['victory', 'result'].includes(window.__DINO__.state), null, 3200);
      await page.keyboard.up('ArrowRight');
      await waitFn(page, () => window.__DINO__.state === 'result', null, 5000);
      await page.waitForTimeout(340);
      const res = await page.evaluate(() => {
        const g = window.__DINO__;
        const s = g.debug.snapshot();
        const el = (id) => document.getElementById(id);
        return {
          state: s.state, resultType: s.resultType, last: s.lastResult,
          ui: {
            overlayResult: !el('overlay-result').classList.contains('hidden'),
            title: el('result-title').textContent,
            kicker: el('result-kicker').textContent,
            desc: el('result-desc').textContent,
            starsText: el('result-stars').innerText.replace(/\s+/g, ' ').trim(),
            stats: document.querySelectorAll('#result-stats .result-stat').length,
            score: el('result-score').innerText.replace(/\s+/g, ' ').trim(),
            unlock: el('result-unlock').innerText.replace(/\s+/g, ' ').trim(),
            companionHidden: el('result-companion').classList.contains('hidden'),
            companionHtml: el('result-companion').innerHTML.trim(),
            endingHidden: el('overlay-ending').classList.contains('hidden'),
            nextHidden: el('btn-result-next').classList.contains('hidden'),
            nextText: el('btn-result-next').textContent,
            retryText: el('btn-result-retry').textContent,
            homeText: el('btn-result-home').textContent,
            hudHidden: el('hud').classList.contains('hidden'),
            dialogHidden: el('dialog').classList.contains('hidden'),
          },
          save: { levels: s.saveLevels, party: g.save.party, companions: g.save.companions || [], endingSeen: s.endingSeen, dialogSeen: s.dialogSeen, runActive: s.saveRunActive },
        };
      });
      check(`5.6 [${levelId}] 走进终点之门触发胜利并进入结算：标题「${titles[levelId]}」、3 张统计卡、HUD 与对话框隐藏`, res.state === 'result' && res.resultType === 'win' && res.last?.won === true && res.last?.levelId === levelId && res.ui.overlayResult && res.ui.title === titles[levelId] && res.ui.stats === 3 && res.ui.hudHidden && res.ui.dialogHidden, `${res.ui.kicker} / ${res.ui.title} / ${String(res.ui.score).slice(0, 70)}`);
      check(`5.6 [${levelId}] 7.0 限时口径：结算星级说明显示「限时 ${parLabel[levelId]} 内」，lastResult.parTime = ${def.parTime}`, res.last?.parTime === def.parTime && res.ui.starsText.includes(`限时 ${parLabel[levelId]} 内`) && res.ui.starsText.includes('通关') && res.ui.starsText.includes('集齐果实'), res.ui.starsText);
      const nextId = li < LEVELS.length - 1 ? LEVELS[li + 1].id : null;
      check(`5.7 [${levelId}] 结算无伙伴 / 无结局：${levelId === 'genesis' ? '终章直接进结算（overlay-ending 隐藏、endingSeen=true、无「继续冒险」按钮、文案提三阶段枯寂）' : '无「新伙伴加入」卡片，正常解锁下一关'}，结算文案不提伙伴 / 并肩`, res.last?.companion == null && res.last?.companions?.length === 0 && res.last?.party?.length === 0 && res.last?.companionOwned?.length === 0 && res.ui.companionHidden && res.ui.companionHtml === '' && res.save.party.length === 0 && res.save.companions.length === 0 && res.ui.endingHidden && !res.ui.unlock.includes('伙伴') && !res.ui.desc.includes('伙伴') && !res.ui.desc.includes('并肩') && (levelId === 'genesis' ? res.last.nextLevelId === null && res.last.nextUnlocked === false && res.ui.nextHidden && res.ui.title === '终章通关！' && res.save.endingSeen === true && res.ui.desc.includes('三阶段形态的枯寂') : res.last.nextLevelId === nextId && res.last.nextUnlocked === true && !res.ui.nextHidden && res.ui.nextText === '继续冒险'), JSON.stringify({ next: [res.last?.nextLevelId, res.last?.nextUnlocked], nextHidden: res.ui.nextHidden, endingHidden: res.ui.endingHidden, endingSeen: res.save.endingSeen, companions: res.last?.companions, unlock: res.ui.unlock.slice(0, 80), desc: res.ui.desc.slice(0, 40) }));
      check(`5.8 [${levelId}] 通关写入存档：${levelId} 已通关且 clears=1、首通奖励 ${res.last?.firstClearBonus} > 0、无对话收录、进行中存档结束`, res.save.levels[levelId].cleared === true && res.save.levels[levelId].clears === 1 && res.last?.firstClearBonus > 0 && res.save.dialogSeen.length === 0 && res.save.runActive === false && res.last?.bossDefeated === true, JSON.stringify({ clears: res.save.levels[levelId].clears, first: res.last?.firstClearBonus, dialogSeen: res.save.dialogSeen, run: res.save.runActive }));
      await shot(page, `70-${levelId}-result.png`);

      if (levelId === 'forest') {
        await page.click('#btn-result-next');
        await waitFn(page, () => window.__DINO__.state === 'playing', null, 3000);
        await blur(page);
        const nx = await snap(page);
        check('5.9 森林结算点「继续冒险」直接进入冰雪洞穴（标准难度 1.15 倍、Boss 28、3 场遭遇战待触发）', nx.levelId === 'ice' && nx.trialTier === 0 && nx.enemyHpMul === 1.15 && nx.bossHp === 28 && nx.arenas.length === 3 && nx.dialog === null, JSON.stringify({ level: nx.levelId, mul: nx.enemyHpMul, boss: nx.bossHp }));
      }
      if (levelId === 'genesis') {
        await page.click('#btn-result-home');
        await waitFn(page, () => window.__DINO__.state === 'menu', null, 2500);
        await page.waitForTimeout(260);
        const home = await page.evaluate(() => ({ state: window.__DINO__.state, menuVisible: !document.getElementById('screen-menu').classList.contains('hidden'), resultHidden: document.getElementById('overlay-result').classList.contains('hidden'), endingHidden: document.getElementById('overlay-ending').classList.contains('hidden'), record: document.getElementById('home-record').innerText.replace(/\s+/g, ' ') }));
        check('5.9 终章结算点「返回首页」回到主菜单：结算面板隐藏、无结局画面、首页记录含生命源境通关', home.state === 'menu' && home.menuVisible && home.resultHidden && home.endingHidden && home.record.includes('生命源境'), JSON.stringify({ state: home.state, record: home.record.slice(0, 60) }));
      }
    }
  });

  // ================================================================ 6. 试炼难度
  await step('6. 试炼难度：通关后再战 Lv.1（+15% 生命 / +30% 奖励），通关后等级递增', async () => {
    await bootWithSave(page, saveForLevel('forest', { clears: 1 }));
    const home = await page.evaluate(() => ({ record: document.getElementById('home-record').innerText.replace(/\s+/g, ' ') }));
    check('6.1 通关 1 次后首页冒险日志显示「试炼 Lv.1」', home.record.includes('试炼 Lv.1'), home.record.slice(0, 110));
    await page.click('#btn-map');
    await page.waitForSelector('#overlay-adventure', { state: 'visible' });
    await page.click('#overlay-adventure .adv-tab[data-tab="levels"]');
    await page.waitForTimeout(220);
    const trialCard = await page.evaluate(() => {
      const el = document.querySelector('#adv-body .level-trial[data-trial="1"]');
      return { text: el ? el.innerText.replace(/\s+/g, ' ') : '', cards: document.querySelectorAll('#adv-body .level-trial').length };
    });
    check('6.2 手册「关卡选择」森林卡片显示：已通关 1 次 · 试炼 Lv.1 · 敌人生命 ×1.15 · 通关奖励 +30%', trialCard.text.includes('试炼 Lv.1') && trialCard.text.includes('×1.15') && trialCard.text.includes('+30%') && trialCard.cards >= 2, trialCard.text);
    await page.click('#overlay-adventure [data-close="adventure"]');
    await page.waitForSelector('#overlay-adventure', { state: 'hidden' });

    await startRun(page, 'forest');
    const s = await snap(page);
    const hud = await page.evaluate(() => ({ hidden: document.getElementById('hud-trial').classList.contains('hidden'), text: document.getElementById('hud-trial-text').textContent, title: document.getElementById('hud-trial').getAttribute('title') || '' }));
    check('6.3 森林试炼 Lv.1 开局：敌人生命 ×1.15（Boss 18 → 21），HUD 徽章「试炼 Lv.1」提示 ×1.15 与奖励 +30%', s.trialTier === 1 && s.enemyHpMul === 1.15 && s.bossHp === 21 && !hud.hidden && hud.text === '试炼 Lv.1' && hud.title.includes('×1.15') && hud.title.includes('+30%'), JSON.stringify({ mul: s.enemyHpMul, boss: s.bossHp, hud }));

    // 快速通关：唤醒 Boss → 击破 → 走门 → 结算
    await tp(page, 6100);
    await waitFn(page, () => window.__DINO__.debug.snapshot().bossAwake === true, null, 2500);
    await page.evaluate(() => { const g = window.__DINO__; g.debug.setHp(2); g.debug.hurtBoss(999); });
    await waitFn(page, () => window.__DINO__.debug.snapshot().bossDefeated === true, null, 1500);
    await tp(page, BASE_LEVEL_STATES.forest.gate.triggerX - 80);
    await page.waitForTimeout(60);
    await page.keyboard.down('ArrowRight');
    await waitFn(page, () => ['victory', 'result'].includes(window.__DINO__.state), null, 3200);
    await page.keyboard.up('ArrowRight');
    await waitFn(page, () => window.__DINO__.state === 'result', null, 5000);
    await page.waitForTimeout(320);
    const win = await page.evaluate(() => {
      const g = window.__DINO__;
      const s2 = g.debug.snapshot();
      return { last: s2.lastResult, clears: s2.saveLevels.forest.clears, score: document.getElementById('result-score').innerText.replace(/\s+/g, ' '), unlock: document.getElementById('result-unlock').innerText.replace(/\s+/g, ' '), state: s2.state, companionHtml: document.getElementById('result-companion').innerHTML.trim() };
    });
    const baseReward = win.last ? win.last.rewardTotal - win.last.trialBonus : 0;
    check('6.4 森林试炼 Lv.1 通关：结算含「试炼 Lv.1 +N」（trialBonus = 基础奖励 × 30%）、rewardTotal = 基础 + 试炼加成', win.state === 'result' && win.last.trialTier === 1 && win.last.trialBonus > 0 && Math.abs(win.last.trialBonus - Math.round(baseReward * 0.3)) <= 1 && win.last.rewardTotal === baseReward + win.last.trialBonus && win.score.includes('试炼 Lv.1'), JSON.stringify({ tier: win.last.trialTier, baseReward, bonus: win.last.trialBonus, total: win.last.rewardTotal, score: win.score.slice(0, 80) }));
    check('6.5 试炼通关后通关次数 1 → 2，结算无伙伴加入提示与伙伴卡片', win.clears === 2 && win.last.companion == null && win.companionHtml === '' && !win.unlock.includes('伙伴'), JSON.stringify({ clears: win.clears, unlock: win.unlock.slice(0, 70) }));

    await page.click('#btn-result-retry');
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 3000);
    await blur(page);
    await page.waitForTimeout(160);
    const lv2 = await snap(page);
    check('6.6 结算点「重新挑战」进入森林试炼 Lv.2：敌人生命 ×1.30、Boss 23、HUD 显示 Lv.2', lv2.trialTier === 2 && lv2.enemyHpMul === 1.3 && lv2.bossHp === 23 && (await text(page, '#hud-trial-text')) === '试炼 Lv.2', JSON.stringify({ tier: lv2.trialTier, mul: lv2.enemyHpMul, boss: lv2.bossHp }));
  });

  // ================================================================ 7. 暂停 / HUD / 静音 / 失败结算 / 重置存档
  await step('7. 暂停 / HUD 按钮 / 静音 / 失败结算 / 重置存档', async () => {
    // Esc 暂停
    await page.keyboard.press('Escape');
    await waitFn(page, () => window.__DINO__.state === 'paused', null, 1200);
    await page.waitForTimeout(90);
    check('7.1 Esc 暂停并弹出暂停面板', await visible(page, '#overlay-pause'));
    const p1 = await snap(page);
    const c1 = await dataUrl(page);
    await page.waitForTimeout(550);
    const p2 = await snap(page);
    const c2 = await dataUrl(page);
    check('7.2 暂停时关卡时间、角色坐标与画面完全冻结', Math.abs(p2.time - p1.time) < 0.0001 && p2.player.x === p1.player.x && p2.player.y === p1.player.y && c1 === c2, `dt=${(p2.time - p1.time).toFixed(4)} sameCanvas=${c1 === c2}`);
    await shot(page, '70-20-pause.png');
    await page.keyboard.press('Escape');
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 1200);
    await page.waitForTimeout(320);
    const p3 = await snap(page);
    check('7.3 再次按 Esc 恢复游戏：面板关闭、计时继续', p3.state === 'playing' && p3.time > p1.time + 0.15 && !(await visible(page, '#overlay-pause')), `dt=${(p3.time - p1.time).toFixed(2)}s`);

    // HUD 暂停按钮 → 重新开始
    await page.click('#btn-pause');
    await waitFn(page, () => window.__DINO__.state === 'paused', null, 1200);
    await page.waitForSelector('#overlay-pause', { state: 'visible' });
    await page.click('#btn-restart');
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 1200);
    const sRestart = await snap(page);
    await blur(page);
    await page.waitForTimeout(300);
    let s = await snap(page);
    check('7.4 暂停面板「重新开始」：重置本局（金币 0、检查点 0、二段跳上限 2、无伙伴）并关闭面板', sRestart.state === 'playing' && sRestart.time < 0.5 && s.state === 'playing' && s.time > sRestart.time && s.time < sRestart.time + 0.8 && s.coins === 0 && s.checkpointIndex === 0 && s.maxJumps === 2 && s.companions.length === 0 && !(await visible(page, '#overlay-pause')), JSON.stringify({ t0: +sRestart.time.toFixed(2), t1: +s.time.toFixed(2), coins: s.coins, cp: s.checkpointIndex, jumps: s.maxJumps }));

    // 暂停 → 返回主菜单 → 首页记录 → 继续游戏
    await page.click('#btn-pause');
    await waitFn(page, () => window.__DINO__.state === 'paused', null, 1200);
    await page.waitForSelector('#overlay-pause', { state: 'visible' });
    await page.click('#btn-pause-home');
    await waitFn(page, () => window.__DINO__.state === 'menu', null, 1500);
    await page.waitForTimeout(220);
    const home = await page.evaluate(() => ({
      menu: !document.getElementById('screen-menu').classList.contains('hidden'),
      hudHidden: document.getElementById('hud').classList.contains('hidden'),
      pauseHidden: document.getElementById('overlay-pause').classList.contains('hidden'),
      contDisabled: document.getElementById('btn-continue').disabled,
      contSub: document.getElementById('continue-sub').textContent,
      record: document.getElementById('home-record').innerText.replace(/\s+/g, ' '),
    }));
    check('7.5 暂停面板「返回主菜单」回到首页：HUD / 暂停面板隐藏、继续按钮可用（第 1 段）、冒险日志含最佳纪录与试炼等级', home.menu && home.hudHidden && home.pauseHidden && !home.contDisabled && home.contSub.includes('第 1 段') && home.record.includes('最佳纪录') && home.record.includes('已通关') && home.record.includes('试炼 Lv.'), `${home.contSub} / ${home.record.slice(0, 80)}`);
    await shot(page, '70-21-menu-record.png');
    await page.click('#btn-continue');
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 2500);
    await blur(page);
    await page.waitForTimeout(220);
    s = await snap(page);
    check('7.6 从首页继续刚刚重新开始的一局：进行中存档保留、无伙伴无对话', s.state === 'playing' && s.saveRunActive === true && s.time < 2 && s.hp === 5 && s.checkpointIndex === 0 && s.maxJumps === 2 && s.companions.length === 0 && s.dialog === null && s.dialogPhase === false, `time=${s.time.toFixed(2)} hp=${s.hp}`);

    // HUD 静音按钮
    await page.click('#btn-mute');
    await page.waitForTimeout(110);
    s = await snap(page);
    const muteOn = await page.evaluate(() => { const b = document.getElementById('btn-mute'); return { pressed: b.getAttribute('aria-pressed'), text: b.textContent.trim(), cls: b.classList.contains('is-muted') }; });
    check('7.7 HUD 静音按钮：切到静音（settings.muted=true 且写入存档、按钮「音效 关」、aria-pressed=true）', s.settings.muted === true && (await readSave(page)).settings.muted === true && muteOn.pressed === 'true' && muteOn.text === '音效 关' && muteOn.cls, JSON.stringify(muteOn));
    await page.click('#btn-mute');
    await page.waitForTimeout(110);
    s = await snap(page);
    const muteOff = await page.evaluate(() => { const b = document.getElementById('btn-mute'); return { pressed: b.getAttribute('aria-pressed'), text: b.textContent.trim() }; });
    check('7.8 再次点击静音按钮恢复声音（音效 开）并写回存档', s.settings.muted === false && (await readSave(page)).settings.muted === false && muteOff.pressed === 'false' && muteOff.text === '音效 开', JSON.stringify(muteOff));

    // 失败结算：本次金币并入钱包、清除进行中存档、无伙伴卡片 / 无继续按钮
    const walletBefore = (await snap(page)).wallet;
    const death = await page.evaluate(() => {
      const g = window.__DINO__;
      g.coins = 7;
      g.debug.setHp(1);
      g.debug.clearInvuln();
      const ok = g.damagePlayer(1, g.dino.centerX, 'test');
      return { ok, state: g.state, hp: g.hp };
    });
    await waitFn(page, () => ['dying', 'result'].includes(window.__DINO__.state), null, 1800);
    await waitFn(page, () => window.__DINO__.state === 'result', null, 3500);
    await page.waitForTimeout(360);
    s = await snap(page);
    const loseUi = await page.evaluate(() => {
      const t = (id) => (document.getElementById(id)?.innerText || '').replace(/\s+/g, ' ').trim();
      const el = (id) => document.getElementById(id);
      return {
        overlayVisible: !el('overlay-result').classList.contains('hidden'),
        title: t('result-title'), kicker: t('result-kicker'), desc: t('result-desc'),
        stats: document.querySelectorAll('#result-stats .result-stat').length,
        score: t('result-score'), unlock: t('result-unlock'),
        retryText: t('btn-result-retry'), homeText: t('btn-result-home'),
        nextHidden: el('btn-result-next').classList.contains('hidden'),
        companionHidden: el('result-companion').classList.contains('hidden'),
        companionHtml: el('result-companion').innerHTML.trim(),
        endingHidden: el('overlay-ending').classList.contains('hidden'),
        hudHidden: el('hud').classList.contains('hidden'),
        dialogHidden: el('dialog').classList.contains('hidden'),
      };
    });
    check('7.9 生命归零进入失败结算：state=result、resultType=lose、hp=0、被击杀来源记录', death.hp === 0 && s.state === 'result' && s.resultType === 'lose' && s.lastResult?.won === false && s.lastResult?.levelId === 'forest' && s.hp === 0, JSON.stringify({ death, state: s.state, resultType: s.resultType, won: s.lastResult?.won }));
    check('7.10 失败面板：「游戏结束」/ ADVENTURE FAILED / 止步描述 / 3 张统计卡 / 重新挑战 + 返回主菜单，无继续冒险与伙伴卡片', loseUi.overlayVisible && loseUi.title === '游戏结束' && loseUi.kicker.includes('FAILED') && loseUi.desc.includes('倒下了') && loseUi.stats === 3 && loseUi.score.includes('止步于') && loseUi.retryText === '重新挑战' && loseUi.homeText === '返回主菜单' && loseUi.nextHidden && loseUi.companionHidden && loseUi.companionHtml === '' && loseUi.endingHidden && loseUi.hudHidden && loseUi.dialogHidden, `${loseUi.kicker} / ${loseUi.title} / next=${loseUi.nextHidden} / companion=${loseUi.companionHidden}`);
    check('7.11 失败保留本次金币：7 枚已存入钱包并清除进行中存档（等级 / 最佳纪录保留）', s.wallet === walletBefore + 7 && s.lastResult?.walletGained === 7 && loseUi.unlock.includes('已存入钱包') && loseUi.unlock.includes('+7') && s.saveRunActive === false && (await readSave(page)).run === null && s.saveLevels.forest.cleared === true, JSON.stringify({ walletBefore, wallet: s.wallet, unlock: loseUi.unlock.slice(0, 70), runActive: s.saveRunActive }));
    await shot(page, '70-22-result-lose.png');
    await page.click('#btn-result-retry');
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 2500);
    await blur(page);
    await page.waitForTimeout(260);
    s = await snap(page);
    check('7.12 失败结算「重新挑战」：开始同关新一局（生命回满 5、金币 0、试炼 Lv.2 仍生效、lastResult 清空）', s.state === 'playing' && s.levelId === 'forest' && s.hp === 5 && s.coins === 0 && s.time < 0.9 && s.saveRunActive === true && s.lastResult === null && s.trialTier === 2 && s.maxJumps === 2, JSON.stringify({ hp: s.hp, coins: s.coins, trial: s.trialTier }));

    // 重置全部存档
    await page.click('#btn-pause');
    await waitFn(page, () => window.__DINO__.state === 'paused', null, 1200);
    await page.waitForSelector('#overlay-pause', { state: 'visible' });
    await page.click('#btn-pause-home');
    await waitFn(page, () => window.__DINO__.state === 'menu', null, 1500);
    await page.waitForTimeout(200);
    await page.click('#btn-settings');
    await page.waitForSelector('#overlay-settings', { state: 'visible' });
    await page.locator('#set-sfx').fill('55');
    await page.locator('#set-music').fill('15');
    await page.click('#btn-reset-save');
    await page.waitForSelector('#overlay-confirm', { state: 'visible' });
    const confirmText = await page.evaluate(() => document.getElementById('overlay-confirm').innerText.replace(/\s+/g, ' '));
    check('7.13 设置里点「重置全部存档」先弹确认框（不可撤销提示），不直接清档', confirmText.includes('重置全部存档？') && confirmText.includes('无法撤销') && (await readSave(page)).levels.forest.clears === 2, confirmText.slice(0, 90));
    await shot(page, '70-23-confirm-reset.png');
    await page.click('#btn-confirm-reset');
    await page.waitForTimeout(280);
    s = await snap(page);
    const afterReset = await readSave(page);
    check('7.14 确认重置：存档回到初始值（进度 / 最佳 / 统计 / 金币 / 设置全部清空）', s.saveCompleted === false && s.saveBest === null && s.saveStats.totalCoins === 0 && s.saveStats.wins === 0 && s.saveStats.runsStarted === 0 && s.saveRunActive === false && s.wallet === 0 && s.settings.sfx === 0.7 && s.settings.music === 0.35 && s.settings.muted === false && afterReset && afterReset.run === null && afterReset.levels.forest.cleared === false, JSON.stringify({ settings: s.settings, stats: s.saveStats, wallet: s.wallet }));
    check('7.15 重置后弹窗关闭、首页继续按钮禁用（暂无存档）、冒险日志回到空状态', !(await visible(page, '#overlay-confirm')) && !(await visible(page, '#overlay-settings')) && (await page.locator('#btn-continue').isDisabled()) && (await text(page, '#continue-sub')).includes('暂无存档') && (await text(page, '#home-record')).includes('冒险日志') && !(await text(page, '#home-record')).includes('最佳纪录'), await text(page, '#continue-sub'));
    await page.click('#btn-settings');
    await page.waitForSelector('#overlay-settings', { state: 'visible' });
    const sliders = await page.evaluate(() => ({ sfx: document.getElementById('set-sfx').value, sfxVal: document.getElementById('set-sfx-val').textContent, music: document.getElementById('set-music').value }));
    check('7.16 重新打开设置：滑杆同步回默认 70% / 35%', sliders.sfx === '70' && sliders.sfxVal === '70%' && sliders.music === '35', JSON.stringify(sliders));
    await page.click('#btn-settings-done');
    await page.waitForSelector('#overlay-settings', { state: 'hidden' });
  });

  // ================================================================ 8. 损坏存档与 6.x 旧存档兼容
  await step('8. 损坏存档与 6.x 旧存档（伙伴 / 对话 / 剧情字段）兼容', async () => {
    // 8.1 损坏 JSON
    await page.goto(BASE + 'favicon.svg', { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
    await page.evaluate((key) => localStorage.setItem(key, '{ this is not json !!!'), SAVE_KEY);
    await gotoRetry(page, BASE, { waitUntil: 'networkidle' });
    await waitFn(page, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 9000);
    await page.waitForTimeout(850);
    let s = await snap(page);
    const corrupted = await page.evaluate((key) => ({ flag: Boolean(window.__DINO__.saveSystem && window.__DINO__.saveSystem.corrupted), toast: document.getElementById('toast').textContent, saved: localStorage.getItem(key) }), SAVE_KEY);
    check('8.1 损坏 JSON 存档不会崩溃：安全回到默认存档并标记 corrupted', s.state === 'menu' && s.saveCompleted === false && s.saveBest === null && s.saveRunActive === false && s.saveStats.totalCoins === 0 && corrupted.flag === true, `flag=${corrupted.flag}`);
    check('8.2 损坏存档被默认值覆盖并给出提示，继续按钮禁用', Boolean(corrupted.saved) && JSON.parse(corrupted.saved).version === 1 && corrupted.toast.length > 0 && (await page.locator('#btn-continue').isDisabled()), `toast: ${corrupted.toast.slice(0, 40)}`);

    // 8.3 部分字段非法的存档：逐字段清洗
    const dirty = {
      version: 1,
      settings: { sfx: 99, music: -3, muted: 'yes' },
      stats: { totalCoins: 'abc', wins: -4, runsStarted: 'x' },
      completed: 1,
      best: { score: 'NaN', time: -5 },
      run: { active: true, levelId: 'forest', coins: -50, hp: 99, checkpointIndex: 99, fruits: 500, time: -10, collected: [1, 'fruit_1', null], defeated: 'oops', chestOpened: 0, arenas: ['forest_a1', 'bad_id', 42] },
    };
    await bootWithSave(page, dirty);
    s = await snap(page);
    const dirtyRun = await page.evaluate(() => { const run = window.__DINO__.save.run; return run ? { ...run } : null; });
    check('8.3 非法设置 / 统计 / 最佳纪录被清洗并夹紧范围', s.settings.sfx === 1 && s.settings.music === 0 && s.settings.muted === true && s.saveStats.totalCoins === 0 && s.saveStats.wins === 0 && s.saveBest === null, JSON.stringify({ settings: s.settings, stats: s.saveStats }));
    check('8.4 非法的进行中存档被清洗为合法值（金币 0 / 生命 5 / 检查点 3 / 果实 1 / 遭遇战只保留合法的 forest_a1）', dirtyRun && dirtyRun.active === true && dirtyRun.coins === 0 && dirtyRun.hp === 5 && dirtyRun.checkpointIndex === 3 && dirtyRun.fruits === 1 && JSON.stringify(dirtyRun.arenas) === JSON.stringify(['forest_a1']), JSON.stringify({ active: dirtyRun?.active, coins: dirtyRun?.coins, hp: dirtyRun?.hp, cp: dirtyRun?.checkpointIndex, fruits: dirtyRun?.fruits, arenas: dirtyRun?.arenas }));
    check('8.5 清洗后的存档仍可继续', !(await page.locator('#btn-continue').isDisabled()));
    await page.click('#btn-continue');
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 2500);
    await blur(page);
    await page.waitForTimeout(260);
    s = await snap(page);
    check('8.6 从清洗后的存档继续：不崩溃、状态合法、检查点 3 之前的遭遇战按规则视为已突破、二段跳上限 2、无对话无伙伴', s.state === 'playing' && s.levelId === 'forest' && s.hp === 5 && s.checkpointIndex === 3 && s.player.x > 5900 && s.player.x < 6000 && s.arenas.every((a) => a.cleared === true && a.state === 'cleared') && s.arenaActive === null && s.maxJumps === 2 && s.companions.length === 0 && s.dialog === null && s.dialogPhase === false, JSON.stringify({ x: Math.round(s.player.x), cp: s.checkpointIndex, arenas: s.arenas.map((a) => [a.id, a.state]) }));
    await page.click('#btn-pause');
    await waitFn(page, () => window.__DINO__.state === 'paused', null, 1200);
    await page.waitForSelector('#overlay-pause', { state: 'visible' });
    await page.click('#btn-pause-home');
    await waitFn(page, () => window.__DINO__.state === 'menu', null, 1500);
    await page.waitForTimeout(160);

    // 8.7 6.x 旧存档：带伙伴 / 出战队伍 / 对话收录 / 未看剧情标记
    const legacy = saveForLevel('forest', { clears: 2, wallet: 40 });
    legacy.companions = ['moss', 'frost', 'ember', 'aeri'];
    legacy.party = ['ember', 'aeri'];
    legacy.dialogSeen = ['forest_intro', 'moss_meet', 'volcano_guardian_1'];
    legacy.storySeen = false;
    legacy.openingSeen = false;
    legacy.endingSeen = false;
    legacy.completed = false;
    legacy.collection.badges = ['first_clear', 'all_companions'];
    await bootWithSave(page, legacy);
    const legacyHome = await page.evaluate(() => {
      const el = (id) => document.getElementById(id);
      return {
        state: window.__DINO__.state,
        storyHidden: el('overlay-story').classList.contains('hidden'),
        cinematicHidden: el('overlay-cinematic').classList.contains('hidden'),
        storyBtn: Boolean(el('btn-story')),
        replayBtn: Boolean(el('btn-replay-cinematic')),
        record: el('home-record').innerText.replace(/\s+/g, ' '),
      };
    });
    check('8.7 6.x 旧存档（未看剧情 / 有四位伙伴与出战队伍）加载：不弹故事简介、不播开场动画、无故事按钮与重播入口', legacyHome.state === 'menu' && legacyHome.storyHidden && legacyHome.cinematicHidden && !legacyHome.storyBtn && !legacyHome.replayBtn && legacyHome.record.includes('最佳纪录') && legacyHome.record.includes('试炼 Lv.'), legacyHome.record.slice(0, 80));
    s = await snap(page);
    check('8.8 旧存档的伙伴 / 出战队伍 / 对话收录在纯战斗版被忽略：运行时伙伴与出战为空、对话收录清零、无相遇点、二段跳上限 2', s.companions.length === 0 && s.partyOwned.length === 0 && s.companionOwned.length === 0 && s.dialogSeen.length === 0 && s.encounter === null && s.guests.length === 0 && s.maxJumps === 2 && s.companionBolts === 0, JSON.stringify({ companions: s.companions, party: s.partyOwned, owned: s.companionOwned, seen: s.dialogSeen.length }));

    await startRun(page, 'forest');
    const leg0 = await snap(page);
    await page.waitForTimeout(900);
    const legIdle = await page.evaluate(() => {
      const s2 = window.__DINO__.debug.snapshot();
      return { dialog: s2.dialog, queued: s2.dialogQueued, phase: s2.dialogPhase, companions: s2.companions, dialogHidden: document.getElementById('dialog').classList.contains('hidden') };
    });
    // 连按三次跳跃：只能二段跳（旧存档没有云云的三段跳）
    await page.keyboard.press('Space');
    await page.waitForTimeout(120);
    await page.keyboard.press('Space');
    await page.waitForTimeout(120);
    const legJump2 = await snap(page);
    await page.keyboard.press('Space');
    await page.waitForTimeout(110);
    const legJump3 = await snap(page);
    await page.waitForTimeout(900);
    const legAfter = await page.evaluate(() => {
      const g = window.__DINO__;
      const s2 = g.debug.snapshot();
      return { dialog: s2.dialog, queued: s2.dialogQueued, seen: s2.dialogSeen, phase: s2.dialogPhase, dialogHidden: document.getElementById('dialog').classList.contains('hidden'), companions: s2.companions, party: g.save.party, saveCompanions: g.save.companions, saveSeen: g.save.dialogSeen, trial: s2.trialTier, mul: s2.enemyHpMul, boss: s2.bossHp, jumpsUsed: s2.player.jumpsUsed, maxJumps: s2.maxJumps };
    });
    check('8.9 旧存档进入森林：沿用通关进度与试炼 Lv.2（x1.30、Boss 23），但无伙伴跟随、无任何对话', leg0.levelId === 'forest' && leg0.trialTier === 2 && leg0.enemyHpMul === 1.3 && leg0.bossHp === 23 && leg0.companions.length === 0 && leg0.partyOwned.length === 0 && leg0.dialog === null && legIdle.dialog === null && legIdle.queued.length === 0 && legIdle.companions.length === 0 && legIdle.dialogHidden && legIdle.phase === false && legAfter.dialog === null && legAfter.queued.length === 0 && legAfter.companions.length === 0 && legAfter.dialogHidden && legAfter.phase === false, JSON.stringify({ trial: leg0.trialTier, mul: leg0.enemyHpMul, boss: leg0.bossHp, companions: leg0.companions, dialog: legIdle.dialog }));
    check('8.10 旧存档也无法恢复三段跳：连续按跳最多二段跳（jumpsUsed 不超过 2、maxJumps = 2）', legJump2.maxJumps === 2 && legJump2.player.jumpsUsed >= 1 && legJump2.player.jumpsUsed <= 2 && legJump3.maxJumps === 2 && legJump3.player.jumpsUsed === 2 && legAfter.maxJumps === 2 && legAfter.jumpsUsed <= 2, JSON.stringify({ j2: legJump2.player.jumpsUsed, j3: legJump3.player.jumpsUsed, maxJumps: legAfter.maxJumps }));
    check('8.11 开局后旧存档字段被清理并写回：save.party / save.companions / save.dialogSeen 均为空，无相遇点与伙伴弹', Array.isArray(legAfter.party) && legAfter.party.length === 0 && Array.isArray(legAfter.saveCompanions) && legAfter.saveCompanions.length === 0 && Array.isArray(legAfter.saveSeen) && legAfter.saveSeen.length === 0 && legAfter.queued.length === 0, JSON.stringify({ party: legAfter.party, companions: legAfter.saveCompanions, seen: legAfter.saveSeen }));
    await page.click('#btn-pause');
    await waitFn(page, () => window.__DINO__.state === 'paused', null, 1200);
    await page.waitForSelector('#overlay-pause', { state: 'visible' });
    await page.click('#btn-pause-home');
    await waitFn(page, () => window.__DINO__.state === 'menu', null, 1500);
    await page.waitForTimeout(160);
  });

  await context.close();

  // ================================================================ 9. 手机横屏触控与竖屏提示
  await step('9. 手机横屏触控与竖屏旋转提示（7.0 纯战斗：无对话阶段、二段跳上限 2）', async () => {
    const mctx = await browser.newContext({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 1,
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36',
    });
    const mp = await mctx.newPage();
    watch(mp);
    await gotoRetry(mp, BASE, { waitUntil: 'networkidle' });
    await waitFn(mp, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 7000);
    await mp.waitForTimeout(600);
    check('9.1 触屏设备识别为 is-touch 模式，首页不显示触控按钮与竖屏提示', (await mp.evaluate(() => document.body.classList.contains('is-touch') && matchMedia('(pointer: coarse)').matches)) && !(await visible(mp, '#touch-controls')) && !(await visible(mp, '#rotate-hint')));
    const ms = await mp.evaluate(() => {
      const r = document.getElementById('stage').getBoundingClientRect();
      return { w: r.width, h: r.height, vw: innerWidth, vh: innerHeight, x: r.x, y: r.y };
    });
    check('9.2 手机横屏舞台适配 844x390 窗口（保持 16:9）', ms.w <= ms.vw && ms.h <= ms.vh && ms.x >= -1 && ms.y >= -1 && Math.abs(ms.w / ms.h - 16 / 9) < 0.02, `${ms.w.toFixed(0)}x${ms.h.toFixed(0)}`);

    await startFromHome(mp, true);
    await waitFn(mp, () => window.__DINO__.state === 'playing', null, 3000);
    await mp.waitForTimeout(360);
    const m0 = await snap(mp);
    check('9.3 点按「开始冒险」直接进入战斗（无故事弹窗 / 无开场动画 / 无对话 / 无伙伴），横屏显示触控按钮', (await visible(mp, '#touch-controls')) && m0.state === 'playing' && m0.dialog === null && m0.dialogQueued.length === 0 && m0.companions.length === 0 && m0.maxJumps === 2 && (await mp.evaluate(() => document.getElementById('overlay-story').classList.contains('hidden') && document.getElementById('overlay-cinematic').classList.contains('hidden'))), JSON.stringify({ state: m0.state, dialog: m0.dialog, jumps: m0.maxJumps }));
    const btnCount = await mp.locator('#touch-controls [data-action]').count();
    check('9.4 触控按钮共 6 个：左 / 右 / 跳（可二段跳）/ 尾击 / 冲刺 / 吐息', btnCount === 6, `${btnCount} 个`);
    await shot(mp, '70-24-mobile-landscape.png');

    const cdp = await mctx.newCDPSession(mp);
    const center = async (sel) => {
      const b = await mp.locator(sel).boundingBox();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    };
    const selRight = '#touch-controls [data-action="right"]';
    const selJump = '#touch-controls [data-action="jump"]';
    const selAttack = '#touch-controls [data-action="attack"]';
    const selFire = '#touch-controls [data-action="fire"]';
    const selDash = '#touch-controls [data-action="dash"]';
    const rightC = await center(selRight);
    const jumpC = await center(selJump);
    const attackC = await center(selAttack);
    const fireC = await center(selFire);
    const dashC = await center(selDash);

    // 单指按住右移
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: rightC.x, y: rightC.y, id: 1 }] });
    await mp.waitForTimeout(60);
    const pressedClass = await mp.evaluate(() => document.querySelector('#touch-controls [data-action="right"]').classList.contains('is-down'));
    await mp.waitForTimeout(420);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await mp.waitForTimeout(80);
    const m1 = await snap(mp);
    check('9.5 触屏按住右键角色持续右移并有按下反馈', m1.player.x - m0.player.x > 50 && m1.player.facing === 1 && pressedClass, `dx=${(m1.player.x - m0.player.x).toFixed(1)} pressed=${pressedClass}`);
    await mp.waitForTimeout(350);

    // 多指：按住右键同时点跳
    const m2 = await snap(mp);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: rightC.x, y: rightC.y, id: 1 }] });
    await mp.waitForTimeout(120);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: rightC.x, y: rightC.y, id: 1 }, { x: jumpC.x, y: jumpC.y, id: 2 }] });
    await mp.waitForTimeout(90);
    const mJump = await snap(mp);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    check('9.6 触屏支持多指同时右移与跳跃', mJump.player.jumpsUsed >= 1 && !mJump.player.onGround && mJump.player.vx > 0 && mJump.player.jumpsUsed <= 2, JSON.stringify({ jumpsUsed: mJump.player.jumpsUsed, onGround: mJump.player.onGround, vx: mJump.player.vx }));
    await mp.waitForTimeout(1000);
    await waitFn(mp, () => window.__DINO__.debug.snapshot().player.onGround, null, 1800);

    // 触屏连点跳跃（用 CDP 真实触控按下 / 抬起，每次不同触点 id）：只能二段跳，没有三段跳
    await mp.evaluate(() => {
      window.__maxJumpsSeen = 0;
      window.__jumpSampler = setInterval(() => {
        const p = window.__DINO__.debug.snapshot().player;
        if (p.jumpsUsed > window.__maxJumpsSeen) window.__maxJumpsSeen = p.jumpsUsed;
      }, 10);
    });
    const tapJump = async (id) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: jumpC.x, y: jumpC.y, id }] });
      await mp.waitForTimeout(35);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await tapJump(11);
    await mp.waitForTimeout(80);
    const mJ1 = await snap(mp);
    await tapJump(12);
    await mp.waitForTimeout(70);
    const mJ2 = await snap(mp);
    await tapJump(13);
    await mp.waitForTimeout(50);
    const mJ3 = await snap(mp);
    const jInfo = await mp.evaluate(() => {
      clearInterval(window.__jumpSampler);
      const s = window.__DINO__.debug.snapshot();
      return { maxSeen: window.__maxJumpsSeen, jumpsUsed: s.player.jumpsUsed, maxJumps: s.maxJumps, onGround: s.player.onGround };
    });
    check('9.7 触屏连点跳跃最多二段跳：第 1 下起跳（1）、第 2 下二段跳（2），第 3 下不会出现三段（全程 jumpsUsed 峰值 = 2 = maxJumps；若已落地则只是重新起跳 1）', mJ1.player.jumpsUsed === 1 && mJ2.player.jumpsUsed === 2 && mJ3.player.jumpsUsed <= 2 && jInfo.maxSeen === 2 && jInfo.maxJumps === 2 && jInfo.maxSeen === jInfo.maxJumps, JSON.stringify({ j1: mJ1.player.jumpsUsed, j2: mJ2.player.jumpsUsed, j3: mJ3.player.jumpsUsed, maxSeen: jInfo.maxSeen, maxJumps: jInfo.maxJumps }));
    await mp.waitForTimeout(900);
    await waitFn(mp, () => window.__DINO__.debug.snapshot().player.onGround, null, 1800);

    // 触屏点按：尾击、吐息、冲刺
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: attackC.x, y: attackC.y, id: 3 }] });
    await mp.waitForTimeout(50);
    const mAtk = await snap(mp);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    check('9.8 触屏尾击按钮触发攻击', mAtk.player.state === 'attack' && mAtk.player.attackCooldown > 0, `state=${mAtk.player.state}`);
    await mp.waitForTimeout(420);

    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: fireC.x, y: fireC.y, id: 4 }] });
    await mp.waitForTimeout(110);
    const mFire = await snap(mp);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    check('9.9 触屏吐息按钮发射火球', mFire.projectiles >= 1 && mFire.player.fireCooldown > 0, `projectiles=${mFire.projectiles}`);
    await mp.waitForTimeout(300);

    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: dashC.x, y: dashC.y, id: 5 }] });
    await waitFn(mp, () => {
      const p = window.__DINO__.debug.snapshot().player;
      return p.dashTimer > 0 || p.dashCooldown > 0.5;
    }, null, 700);
    const mDash = await snap(mp);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    check('9.10 触屏冲刺按钮触发冲刺', mDash.player.dashTimer > 0 || mDash.player.dashCooldown > 0.5, `state=${mDash.player.state} dashTimer=${mDash.player.dashTimer.toFixed(2)} cd=${mDash.player.dashCooldown.toFixed(2)}`);

    // 暂停按钮（触屏点按）
    await mp.waitForTimeout(400);
    await mp.tap('#btn-pause');
    await waitFn(mp, () => window.__DINO__.state === 'paused', null, 1200);
    check('9.11 触屏点按 HUD 暂停按钮：暂停并隐藏触控按钮、显示暂停面板', (await mp.evaluate(() => window.__DINO__.state === 'paused')) && !(await visible(mp, '#touch-controls')) && (await visible(mp, '#overlay-pause')));
    await mp.tap('#btn-resume');
    await waitFn(mp, () => window.__DINO__.state === 'playing', null, 1200);
    check('9.12 触屏点按「继续游戏」恢复并重新显示触控按钮', await visible(mp, '#touch-controls'));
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
    await waitFn(pp, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 7000);
    await pp.waitForTimeout(520);
    const rotate = await pp.evaluate(() => {
      const el = document.getElementById('rotate-hint');
      const cs = getComputedStyle(el);
      return { visible: cs.display !== 'none' && cs.visibility !== 'hidden', text: el.textContent.replace(/\s+/g, ' ').trim(), continueBtn: Boolean(document.getElementById('btn-rotate-continue')) };
    });
    check('9.13 手机竖屏显示「请横屏游玩」提示（附全屏 / 仍然竖屏继续按钮）', rotate.visible && rotate.text.includes('请横屏游玩') && rotate.text.includes('仍然竖屏继续') && rotate.continueBtn, rotate.text.slice(0, 70));
    await shot(pp, '70-25-mobile-portrait.png');
    await pctx.close();
  });

  // ================================================================ 10. 运行期错误检查
  beginSection('10. 运行期错误检查');
  const consoleErrors = bags.flatMap((b) => b.consoleErrors);
  const pageErrors = bags.flatMap((b) => b.pageErrors);
  const failedRequests = bags.flatMap((b) => b.failed);
  check('10.1 全流程无未捕获运行时异常（pageerror）', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
  check('10.2 全流程无 console.error', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  check('10.3 全流程无资源加载失败', failedRequests.length === 0, failedRequests.slice(0, 3).join(' | '));
  check('10.4 所有测试页面均成功识别游戏实例（桌面 + 手机横屏 + 手机竖屏）', bags.length >= 3, `${bags.length} 个页面`);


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

// Dino Adventure 9.1「心火」— 冒烟测试（真实浏览器 + 真实 rAF + 真实键鼠 / 触控输入）
// 运行方式：先启动 `npm run preview`（或 `npm run dev`），再执行 `npm run test:smoke`
// 可用环境变量：DINO_URL（默认 http://127.0.0.1:4173/）、DINO_BROWSER（浏览器可执行文件路径）、
// DINO_PROXY（可选，浏览器访问目标站点时使用的 HTTP 代理）
//
// 8.0 归途（COMBAT_ONLY = false / STORY_ENABLED = true / PARTNER_CAMP_ONLY = true / ARENA_LOCKS = false）覆盖：
//   1  首页与菜单：开场动画可按 X 跳过、故事简介回归、旅者等级与纪念堂 / 纪念商店入口、手册 7 页签、8.0 帮助与设置
//   2  新游戏与基础操作：世界旁白对话与对话阶段、按 X 跳过剧情、移动 / 二段跳（上限 2）/ 冲刺 / 尾击 / 吐息、伙伴不出战
//   3  数值与 buff 管理：Balance 不变量、五关曲线（1.00→1.70）、试炼与路段倍率、硬上限（3.0 / 120 / 270 / 24 / 20）、三守护者血量、玩家上限
//   4  路段推进：52 个路段、踏入即激活不封锁、威胁等级递增、肃清奖励（金币 + 经验）、进度落盘
//   5  伙伴营地：每关一座安全平台（220px 内无敌人 / 机关）、站上台面才可交谈、按 E 首次相遇（+15 经验）与日常闲聊、见闻让位
//   6  剧情对话与跳过：对话阶段冻结战斗与计时、X / 触屏「跳过剧情」按钮、开场动画跳过
//   7  纪念品与旅者经验：15 件纪念品拾取收录（+20 经验 / 徽章）、旅者等级曲线与升级表现
//   8  纪念商店与纪念堂：16 件收藏品金币购买、余额不足 / 重复 / 非法校验、购买徽章、纪念堂与商店界面
//   9  终章三守护者：寂影 → 黯潮 → 枯寂 连续登场（各自满血、独立血量 / 退场 / 登场）、最终才解封与结局
//   10 终章新怪与机关：蚀魂幽火 wisp、源核哨兵 sentry（蓄力 / 受击打断 / 不被击退）、归寂尖刺 8 组定时升降与伤害
//   11 五关通关 / 试炼 / 结算：四关通关与结算统计（旅者经验 / 纪念品）、继续冒险、试炼难度 Lv.1→Lv.2
//   12 暂停 / HUD / 静音 / 失败结算 / 重置存档
//   13 存档兼容与清洗：损坏 JSON、非法字段（xp / shopOwned / segments / bossTier / souvenirs）、6.x 旧存档、3.x 缺字段
//   14 手机横屏触控与竖屏提示：故事简介、跳过剧情按钮、营地交谈按钮、多指操作
//   15 运行期错误检查

import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { listLevels } from '../src/game/levels/Levels.js';
import * as Balance from '../src/game/Balance.js';
import * as Journey from '../src/game/Journey.js';
import * as Meta from '../src/game/Meta.js';
import { ALL_DIALOGUE_IDS, listDialogues } from '../src/game/Dialogues.js';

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

// ------------------------------------------------------------------ 8.0 关卡基线数据（直接读源码定义，避免测试里硬编码过期）
const LEVELS = listLevels();
const LEVEL_IDS = LEVELS.map((d) => d.id);
const TWEAKED = Object.fromEntries(LEVELS.map((d) => [d.id, Journey.applyLevelTweaks(d.createState(), d.id)]));
const BOSS_CODEX = { forest: 'boss_moss', ice: 'boss_frost', volcano: 'boss_lava', sky: 'boss_sky', genesis: 'boss_eon' };
const LEVEL_BTN = { forest: '#btn-level-forest', ice: '#btn-level-ice', volcano: '#btn-level-volcano', sky: '#btn-level-sky', genesis: '#btn-level-genesis' };
const CAMP_NAMES = { moss: '苔苔', frost: '霜霜', ember: '焰焰', aeri: '云云' };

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
/** 带无敌的传送：用于穿过危险区域 / 连续路段测试，避免被沿途敌人或机关干扰。 */
const tpSafe = async (page, x, y = null) => {
  await page.evaluate(() => {
    const g = window.__DINO__;
    if (!g || !g.dino) return;
    g.debug.setHp(g.maxHp);
    g.dino.invulnTimer = Math.max(g.dino.invulnTimer || 0, 3);
    g.dino.hurtTimer = 0;
  });
  return tp(page, x, y);
};
const place = (page, x, y, options) =>
  page.evaluate(({ x, y, options }) => window.__DINO__.debug.setPlayerPosition(x, y, options), { x, y, options });
const setHp = (page, hp) => page.evaluate((v) => window.__DINO__.debug.setHp(v), hp);
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name) });
const waitFn = (page, fn, arg, timeout = 3000) => page.waitForFunction(fn, arg, { timeout, polling: 16 });
const text = (page, sel) => page.locator(sel).textContent();
const visible = (page, sel) => page.locator(sel).isVisible();
const readSave = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), SAVE_KEY);
const dataUrl = (page) => page.evaluate(() => document.getElementById('game-canvas').toDataURL());
/** 解析内联 transform 中的 scaleX 数值（浏览器会把 scaleX(0.00) 规范化为 scaleX(0)）。 */
const scaleXOf = (transform) => {
  const m = /scaleX\(([-\d.]+)\)/.exec(String(transform || ''));
  return m ? Number(m[1]) : NaN;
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

/** 按 X（可重复最多 3 次）跳过当前及排队中的剧情对话；区域见闻 / 瞬时台词不受影响。 */
async function skipDialogs(page) {
  await blur(page);
  for (let i = 0; i < 3; i += 1) {
    const hasStory = await page.evaluate(() => {
      const g = window.__DINO__;
      if (!g || !g.dialog) return false;
      const isStory = (q) => q && !q.transient && q.category !== 'lore';
      return Boolean(isStory(g.dialog.active) || (g.dialog.queue || []).some(isStory));
    });
    if (!hasStory) break;
    await page.keyboard.press('x');
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(60);
}

/** 清掉场上所有非 Boss 敌人（走正常 hurtEnemy 击杀路径），随后回满生命并给短暂无敌。 */
async function clearMobs(page, settle = 300) {
  const removed = await page.evaluate(() => {
    const g = window.__DINO__;
    if (!g || !g.level) return [];
    const ids = g.level.enemies.filter((e) => e.alive && e.id !== 'boss' && e.type !== 'boss').map((e) => e.id);
    for (const id of ids) g.debug.hurtEnemy(id, 9999);
    return ids;
  });
  await page.waitForTimeout(settle);
  await page.evaluate(() => {
    const g = window.__DINO__;
    if (!g || !g.dino) return;
    g.debug.setHp(g.maxHp);
    g.dino.invulnTimer = Math.max(g.dino.invulnTimer || 0, 1.5);
  });
  return removed;
}

/** 冰晶钥匙拾取状态快照：collected 表示 collectedIds 含 crystal_1，onMap 为地图剩余冰晶数。 */
const snapshotCrystals = (page) =>
  page.evaluate(() => {
    const s = window.__DINO__.debug.snapshot();
    return { collected: s.collectedIds.includes('crystal_1'), onMap: s.crystalsOnMap, total: s.crystalTotal };
  });

// ------------------------------------------------------------------ 存档种子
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
    openingSeenV2: true,
    companions: [],
    party: [],
    dialogSeen: [],
    endingSeen: false,
    wallet: 0,
    evo: 1,
    upgrades: { vitality: 0, dash: 0, breath: 0 },
    xp: 0,
    shopOwned: [],
    collection: { badges: [], enemies: [], souvenirs: [] },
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

/** 9.0：打开冒险手册「关卡选择」页签（五关入口已从首页移入这里）。 */
async function openLevelHandbook(page) {
  await blur(page);
  await page.click('#btn-map');
  await page.waitForSelector('#overlay-adventure', { state: 'visible' });
  await page.click('#overlay-adventure .adv-tab[data-tab="levels"]');
  await page.waitForTimeout(150);
}

/** 从首页进入指定关卡的新一局（默认随后按 X 跳过开场世界旁白）：9.0 起经手册「关卡选择」进入。 */
async function startRun(page, levelId, { fromStart = false, skip = true } = {}) {
  if (fromStart) {
    await page.click('#btn-start');
  } else {
    await openLevelHandbook(page);
    await page.click(LEVEL_BTN[levelId]);
  }
  await waitFn(page, () => window.__DINO__.state === 'playing', null, 4500);
  await blur(page);
  await page.waitForTimeout(150);
  if (skip) await skipDialogs(page);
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

  // ================================================================ 1. 首页与菜单（8.0 归途基线）
  await step('1. 首页与菜单：开场动画（X 跳过）、故事简介回归、旅者档案、纪念堂 / 纪念商店入口、手册 7 页签、8.0 帮助与设置', async () => {
    await bootWithSave(page, baseSave({ storySeen: false, openingSeen: false, openingSeenV2: false, wallet: 0 }));
    await page.waitForTimeout(350);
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
        logoT: document.querySelector('.logo-tagline')?.textContent.trim() || '',
        menuLevel: document.getElementById('menu-level')?.textContent || '',
        menuTitle: document.getElementById('menu-title')?.textContent || '',
        menuXp: document.getElementById('menu-xp')?.textContent || '',
        navBtns: ['btn-map', 'btn-evo', 'btn-codex', 'btn-hall', 'btn-shop', 'btn-help', 'btn-settings'].filter((id) => Boolean(document.getElementById(id))),
        hubCards: [...document.querySelectorAll('#screen-menu .hub-card')].map((c) => ({ id: c.id, text: c.innerText.replace(/\s+/g, ' ').trim(), art: Boolean(c.querySelector('.hub-ico svg')) })),
        homeLevelBtns: document.querySelectorAll('#screen-menu #btn-level-forest, #screen-menu #btn-level-ice, #screen-menu #btn-level-volcano, #screen-menu #btn-level-sky, #screen-menu #btn-level-genesis').length,
        replayBtn: Boolean(document.getElementById('btn-replay-cinematic')),
        taskBoard: document.getElementById('home-record')?.innerText.replace(/\s+/g, ' ') || '',
        overlayCinematic: vis('overlay-cinematic'),
        overlayStory: vis('overlay-story'),
        cinematic: window.__DINO__.debug.cinematic(),
        skipBtnText: document.getElementById('btn-cinematic-skip')?.textContent.replace(/\s+/g, ' ').trim() || '',
        skipHint: document.querySelector('.cinematic-hint')?.textContent.replace(/\s+/g, ' ').trim() || '',
        storySeen: Boolean(window.__DINO__.save.storySeen),
        openingSeen: Boolean(window.__DINO__.save.openingSeen),
        openingSeenV2: Boolean(window.__DINO__.save.openingSeenV2),
      };
    });
    check('1.1 页面标题与 meta description 为 9.1 心火口径', /Dino Adventure/i.test(info.title) && info.title.includes('心火') && info.desc.includes('9.1') && info.desc.includes('心火') && info.desc.includes('开场动画') && info.desc.includes('世界地图'), `${info.title} / ${info.desc.slice(0, 46)}…`);
    check('1.2 版本徽章「9.1 · 心火」、Logo 副标题「小恐龙的大冒险 · 心火」、标语 THE JOURNEY SHINES', info.versionChip.includes('9.1') && info.versionChip.includes('心火') && info.logoSub === '小恐龙的大冒险 · 心火' && info.logoT.includes('THE JOURNEY SHINES'), `${info.versionChip} / ${info.logoSub} / ${info.logoT}`);
    check('1.3 全新存档进入首页：开场动画自动回归播放（overlay 可见、cinematic.active=true、openingSeen / openingSeenV2 仍为 false）', info.overlayCinematic === true && info.cinematic.active === true && info.openingSeen === false && info.openingSeenV2 === false && info.cinematic.seenV2 === false && info.storySeen === false, JSON.stringify({ overlay: info.overlayCinematic, cine: info.cinematic, openingSeen: info.openingSeen, v2: info.openingSeenV2 }));
    check('1.4 开场动画跳过提示标注按键 X（按钮与提示行均含 X / 跳过动画）', info.skipBtnText.includes('跳过动画') && info.skipBtnText.includes('X') && info.skipHint.includes('X') && info.skipHint.includes('跳过动画'), `${info.skipBtnText} | ${info.skipHint.slice(0, 40)}`);
    check('1.5 首页旅者档案：Lv.1 · 初行旅者 · 0 / 60 经验', info.menuLevel === 'Lv.1' && info.menuTitle === '初行旅者' && info.menuXp === '0 / 60', JSON.stringify([info.menuLevel, info.menuTitle, info.menuXp]));
    check('1.6 首页导航含世界地图 / 进化 / 收藏 / 纪念堂 / 纪念商店 / 说明 / 设置', info.navBtns.length === 7, info.navBtns.join(','));
    const hubExpected = [['btn-map', '世界地图'], ['btn-evo', '进化'], ['btn-codex', '收藏'], ['btn-hall', '纪念堂'], ['btn-shop', '纪念商店'], ['btn-replay-cinematic', '开场动画'], ['btn-help', '操作说明'], ['btn-settings', '设置']];
    const hubOk = info.hubCards.length === 8 && hubExpected.every(([id, label]) => info.hubCards.some((c) => c.id === id && c.text.includes(label) && c.art)) && info.replayBtn;
    check('1.6b 首页为 8 张功能入口卡片（图标 + 名称 + 用途说明），含「开场动画」重播入口', hubOk, JSON.stringify(info.hubCards.map((c) => c.id)));
    check('1.6c 五个关卡大模块已从首页移除（首页无 btn-level-*），只保留在「世界地图 / 关卡选择」里', info.homeLevelBtns === 0, `homeLevelBtns=${info.homeLevelBtns}`);
    check('1.6d 首页冒险任务板清晰展示当前目标与冒险日志（旅者 / 纪念品 / 商店收藏）', info.taskBoard.includes('当前目标') && info.taskBoard.includes('冒险日志') && info.taskBoard.includes('旅者 Lv.1') && info.taskBoard.includes('纪念品') && info.taskBoard.includes('商店收藏'), info.taskBoard.slice(0, 90));
    check('1.7 Canvas 960×540 且首页已绘制彩色像素画面；舞台 16:9 等比缩放并落在窗口内', info.canvas.w === 960 && info.canvas.h === 540 && info.colors >= 20 && Math.abs(info.stage.w / info.stage.h - 16 / 9) < 0.02 && info.stage.x >= -1 && info.stage.y >= -1 && info.stage.x + info.stage.w <= info.stage.vw + 1 && info.stage.y + info.stage.h <= info.stage.vh + 1, `${info.colors} 色 / ${info.stage.w.toFixed(0)}×${info.stage.h.toFixed(0)}`);
    check('1.8 菜单状态正确、CSS 已生效、资源加载正常', (await snap(page)).state === 'menu' && info.bg !== 'rgba(0, 0, 0, 0)' && info.resources >= 2, `${info.bg} / ${info.resources} 个资源`);

    // 按 X 跳过开场动画 → 回到首页
    await page.keyboard.press('x');
    await page.waitForTimeout(320);
    const afterSkipCine = await page.evaluate(() => ({
      overlayHidden: document.getElementById('overlay-cinematic').classList.contains('hidden'),
      cine: window.__DINO__.debug.cinematic(),
      openingSeen: Boolean(window.__DINO__.save.openingSeen),
      openingSeenV2: Boolean(window.__DINO__.save.openingSeenV2),
      menuVisible: !document.getElementById('screen-menu').classList.contains('hidden'),
    }));
    check('1.9 按 X 跳过开场动画：动画结束、overlay 隐藏、openingSeen 与 openingSeenV2 写入存档并回到首页', afterSkipCine.overlayHidden && afterSkipCine.cine.active === false && afterSkipCine.cine.seenV2 === true && afterSkipCine.openingSeen === true && afterSkipCine.openingSeenV2 === true && afterSkipCine.menuVisible, JSON.stringify(afterSkipCine));
    // 首页「开场动画」卡片重播 → 点击「跳过动画 X」按钮
    await page.click('#btn-replay-cinematic');
    await page.waitForTimeout(200);
    const replayVisible = await visible(page, '#overlay-cinematic');
    const replayState = await page.evaluate(() => ({ active: window.__DINO__.debug.cinematic().active, menuHidden: document.getElementById('screen-menu').classList.contains('hidden') }));
    await page.click('#btn-cinematic-skip');
    await page.waitForTimeout(280);
    const afterBtnCine = await page.evaluate(() => ({ hidden: document.getElementById('overlay-cinematic').classList.contains('hidden'), active: window.__DINO__.debug.cinematic().active, menu: !document.getElementById('screen-menu').classList.contains('hidden') }));
    check('1.10 首页点「开场动画」卡片即可重播序章，再点「跳过动画 X」回到首页', replayVisible && replayState.active && replayState.menuHidden && afterBtnCine.hidden && afterBtnCine.active === false && afterBtnCine.menu, JSON.stringify({ replayState, afterBtnCine }));
    // 看完后刷新：不再自动打扰（老玩家 / 新玩家都只在首次进入 9.0 / 新存档时自动播放一次）
    await page.reload({ waitUntil: 'networkidle' });
    await waitFn(page, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 9000);
    await page.waitForTimeout(360);
    const noAuto = await page.evaluate(() => ({ overlayHidden: document.getElementById('overlay-cinematic').classList.contains('hidden'), active: window.__DINO__.debug.cinematic().active, seenV2: Boolean(window.__DINO__.save.openingSeenV2), menu: !document.getElementById('screen-menu').classList.contains('hidden') }));
    check('1.10b 看过开场动画后刷新首页不再自动播放（openingSeenV2 已持久化，可随时在首页重播）', noAuto.overlayHidden && noAuto.active === false && noAuto.seenV2 === true && noAuto.menu, JSON.stringify(noAuto));

    // 全新存档（storySeen=false）点「开始冒险」→ 先弹故事简介
    await blur(page);
    await page.click('#btn-start');
    await page.waitForTimeout(260);
    const storyInfo = await page.evaluate(() => ({
      storyVisible: !document.getElementById('overlay-story').classList.contains('hidden'),
      title: document.getElementById('story-title')?.textContent || '',
      body: document.getElementById('overlay-story')?.innerText.replace(/\s+/g, ' ') || '',
      state: window.__DINO__.state,
      startBtn: document.getElementById('btn-story-start')?.textContent.replace(/\s+/g, ' ').trim() || '',
    }));
    check('1.11 全新存档点「开始冒险」先弹出故事简介（创世源核 · 四力与枯寂），尚未进入关卡', storyInfo.storyVisible && storyInfo.title.includes('创世源核') && storyInfo.body.includes('枯寂') && storyInfo.body.includes('四力') && storyInfo.startBtn.includes('开始冒险') && storyInfo.state === 'menu', `${storyInfo.title} / state=${storyInfo.state}`);
    await page.click('#btn-story-skip');
    await page.waitForTimeout(220);
    check('1.12 故事简介「跳过」关闭弹窗并记录 storySeen，停留首页', (await page.evaluate(() => document.getElementById('overlay-story').classList.contains('hidden') && Boolean(window.__DINO__.save.storySeen) && window.__DINO__.state === 'menu')));

    // 首页动画持续运行
    const f1 = await dataUrl(page);
    await page.waitForTimeout(420);
    const f2 = await dataUrl(page);
    check('1.13 首页恐龙与背景动画持续运行', f1 !== f2);
    check('1.14 “开始冒险”可用、“继续游戏”因无进行中存档禁用、冒险任务板已渲染（当前目标 + 冒险日志）', (await visible(page, '#btn-start')) && !(await page.locator('#btn-start').isDisabled()) && (await page.locator('#btn-continue').isDisabled()) && (await text(page, '#continue-sub')).includes('暂无存档') && (await text(page, '#home-record')).includes('冒险日志') && (await text(page, '#home-record')).includes('当前目标') && (await text(page, '#home-record')).includes('微光森林'), (await text(page, '#home-record')).slice(0, 70));
    await shot(page, '80-01-home.png');

    // 操作说明：8.0 文案
    await page.click('#btn-help');
    await page.waitForSelector('#overlay-help', { state: 'visible' });
    await page.waitForTimeout(220);
    const helpText = (await text(page, '#overlay-help')).replace(/\s+/g, ' ');
    check('1.15 操作说明含 E 交谈 / X 跳过剧情 / 路段推进 / 伙伴营地 / 纪念品与旅者经验等条目', ['空格', 'Shift', 'J', 'K', 'Esc', 'E', 'X', '路段推进', '精英', '伙伴营地', '跳过剧情', '纪念品', '旅者经验'].every((k) => helpText.includes(k)), helpText.slice(0, 110));
    check('1.16 操作说明写明「按 X / 跳过按钮」可跳过当前与排队剧情并立刻恢复战斗，并说明营地 220 像素内无敌人', helpText.includes('跳过') && helpText.includes('X') && helpText.includes('220') && helpText.includes('营地'), '');
    check('1.17 操作说明介绍终章三位守护者（寂影 / 黯潮 / 枯寂）、终章新怪（蚀魂幽火 / 源核哨兵 / 归寂尖刺）与归寂法阵预警', helpText.includes('寂影') && helpText.includes('黯潮') && helpText.includes('枯寂') && helpText.includes('蚀魂幽火') && helpText.includes('源核哨兵') && helpText.includes('归寂尖刺') && helpText.includes('法阵'), '');
    check('1.17b 操作说明写明 9.0 新体验：敌人提前站在场景里沉睡（z z 泡泡）、豆豆剧情待机会眨眼 / 东张西望 / 小跳、收藏可点开看实物大图', helpText.includes('提前') && helpText.includes('沉睡') && helpText.includes('眨眼') && helpText.includes('实物'), '');
    check('1.17c 操作说明写明 9.1 营地祝福：与营地伙伴互动后本关获得其助力（余烬援护 / 生命之叶 / 霜晶庇护 / 风之托举），仅本关生效、重开或换关即清，伙伴不出战不入队', ['营地祝福', '余烬援护', '生命之叶', '霜晶庇护', '风之托举', '本关', '不出战'].every((k) => helpText.includes(k)), '');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#overlay-help', { state: 'hidden' });

    // 设置面板
    await page.click('#btn-settings');
    await page.waitForSelector('#overlay-settings', { state: 'visible' });
    await page.waitForTimeout(260);
    const setInfo = await page.evaluate(() => ({ hint: document.querySelector('.settings-hint')?.textContent || '' }));
    check('1.18 设置提示为 9.1 心火口径：重置会清空旅者等级与经验、纪念品收藏、已购纪念品，并标注 9.1 · 心火、营地祝福与开场动画重播', setInfo.hint.includes('9.1 · 心火') && setInfo.hint.includes('营地祝福') && setInfo.hint.includes('旅者等级') && setInfo.hint.includes('纪念品') && setInfo.hint.includes('开场动画'), setInfo.hint.slice(-42));
    await page.locator('#set-sfx').fill('40');
    check('1.19 音效滑杆调整后显示 40% 并即时写入存档', (await text(page, '#set-sfx-val')) === '40%' && (await snap(page)).settings.sfx === 0.4 && (await readSave(page)).settings.sfx === 0.4, await text(page, '#set-sfx-val'));
    await page.locator('#set-music').fill('20');
    await page.locator('#set-muted').check();
    check('1.20 音乐滑杆 20%、静音复选框写入设置', (await text(page, '#set-music-val')) === '20%' && (await snap(page)).settings.music === 0.2 && (await snap(page)).settings.muted === true);
    await page.locator('#set-muted').uncheck();
    await page.click('#btn-settings-done');
    await page.waitForSelector('#overlay-settings', { state: 'hidden' });
    await page.click('#btn-settings');
    await page.waitForSelector('#overlay-settings', { state: 'visible' });
    const kept = await page.evaluate(() => ({ sfx: document.getElementById('set-sfx').value, music: document.getElementById('set-music').value }));
    await page.locator('#set-sfx').fill('70');
    await page.locator('#set-music').fill('35');
    check('1.21 重新打开设置仍保留上次数值（40% / 20%），恢复默认后持久化', kept.sfx === '40' && kept.music === '20' && (await page.locator('#set-sfx').inputValue()) === '70' && (await page.locator('#set-music').inputValue()) === '35' && (await snap(page)).settings.sfx === 0.7 && (await readSave(page)).settings.music === 0.35, JSON.stringify(kept));
    await page.click('#btn-settings-done');
    await page.waitForSelector('#overlay-settings', { state: 'hidden' });

    // 冒险手册：7 个页签
    await page.click('#btn-map');
    await page.waitForSelector('#overlay-adventure', { state: 'visible' });
    await page.waitForTimeout(280);
    const adv = await page.evaluate(() => ({
      tabs: [...document.querySelectorAll('#overlay-adventure .adv-tab')].map((b) => b.textContent.trim()),
      body: document.getElementById('adv-body').innerText.replace(/\s+/g, ' '),
      title: document.getElementById('adv-title').textContent,
    }));
    check('1.22 冒险手册 7 个页签：世界地图 / 关卡选择 / 进化 / 收藏 / 故事 / 纪念堂 / 商店', JSON.stringify(adv.tabs) === JSON.stringify(['世界地图', '关卡选择', '进化', '收藏', '故事', '纪念堂', '商店']), JSON.stringify(adv.tabs));
    check('1.23 世界地图页脚为 8.0 口径：三位守护者连续迎战（寂影 → 黯潮 → 枯寂）与营地伙伴', adv.body.includes('寂影') && adv.body.includes('黯潮') && adv.body.includes('THE WITHERING') && adv.body.includes('三位守护者') && adv.body.includes('营地伙伴'), adv.body.slice(-80));
    await shot(page, '80-02-adventure-map.png');
    const tabBodies = [];
    const tabTitles = { levels: '关卡选择', evo: '进化', codex: '收藏', story: '故事册', hall: '纪念堂', shop: '纪念商店', map: '世界地图' };
    for (const tab of ['levels', 'evo', 'codex', 'story', 'hall', 'shop', 'map']) {
      await page.click(`#overlay-adventure .adv-tab[data-tab="${tab}"]`);
      await page.waitForTimeout(190);
      const t = await page.evaluate(() => ({ title: document.getElementById('adv-title').textContent, body: document.getElementById('adv-body').innerText.replace(/\s+/g, ' ') }));
      tabBodies.push({ tab, ok: t.title === tabTitles[tab] && t.body.length > 60 && !t.body.includes('undefined') && !t.body.includes('NaN'), len: t.body.length, title: t.title });
    }
    check('1.24 依次切换 7 个页签：标题与内容均正确渲染、无 undefined / NaN', tabBodies.every((t) => t.ok), JSON.stringify(tabBodies.map((t) => [t.tab, t.len])));
    // 故事册 / 纪念堂 / 商店的关键内容
    await page.click('#overlay-adventure .adv-tab[data-tab="story"]');
    await page.waitForTimeout(200);
    const storyTab = await page.evaluate(() => ({ lore: document.querySelectorAll('#adv-body .lore-card').length, dialogs: document.querySelectorAll('#adv-body .dialog-entry').length, body: document.getElementById('adv-body').innerText.replace(/\s+/g, ' ') }));
    check('1.25 故事册含 5 篇世界篇章（含守护者故事）与全部 70 段对话条目', storyTab.lore === 5 && storyTab.dialogs === ALL_DIALOGUE_IDS.length && storyTab.dialogs >= 70, `lore=${storyTab.lore} dialogs=${storyTab.dialogs}`);
    await page.click('#overlay-adventure .adv-tab[data-tab="hall"]');
    await page.waitForTimeout(200);
    const hallTab = await page.evaluate(() => ({ cards: document.querySelectorAll('#adv-body .hall-card').length, souv: document.querySelectorAll('#adv-body .hall-card[data-souvenir]').length, shop: document.querySelectorAll('#adv-body .hall-card-shop').length, arts: document.querySelectorAll('#adv-body .hall-card .item-art-svg').length, body: document.getElementById('adv-body').innerText.replace(/\s+/g, ' ') }));
    check('1.26 纪念堂：旅者档案 + 15 张纪念品卡 + 16 张商店收藏卡（共 31 张），每张都有实物图标', hallTab.cards === 31 && hallTab.souv === 15 && hallTab.shop === 16 && hallTab.arts === 31 && hallTab.body.includes('旅者档案') && hallTab.body.includes('Lv.1'), JSON.stringify(hallTab));
    // 9.0：点开纪念品卡片 → 实物详情弹层（大图 / 名称 / 状态 / 线索 / 按钮）
    await page.click('#adv-body .hall-card[data-souvenir="forest_memento_1"]');
    await page.waitForSelector('#overlay-item', { state: 'visible' });
    await page.waitForTimeout(180);
    const itemD1 = await page.evaluate(() => ({
      visible: !document.getElementById('overlay-item').classList.contains('hidden'),
      title: document.getElementById('item-title')?.textContent.replace(/\s+/g, ' ').trim() || '',
      text: document.getElementById('item-detail').innerText.replace(/\s+/g, ' '),
      art: document.querySelectorAll('#item-detail .item-show-art .item-art-svg').length,
      off: document.querySelector('#item-detail .item-show')?.classList.contains('is-off'),
      btn: document.querySelector('#item-detail [data-adv-action]')?.textContent || '',
      advStillOpen: !document.getElementById('overlay-adventure').classList.contains('hidden'),
    }));
    check('1.26b 点开未拾取的纪念品卡片：弹出实物详情（剪影大图 + ？？？ + 未拾取线索 + 前往对应关卡按钮），手册仍在下层', itemD1.visible && itemD1.title.includes('？？？') && itemD1.art === 1 && itemD1.off === true && itemD1.text.includes('尚未拾取') && itemD1.text.includes('线索') && itemD1.text.includes('微光森林') && itemD1.btn.includes('前往微光森林') && itemD1.advStillOpen, JSON.stringify({ title: itemD1.title, btn: itemD1.btn }));
    await shot(page, '90-01-item-detail.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(180);
    const itemEsc = await page.evaluate(() => ({ itemHidden: document.getElementById('overlay-item').classList.contains('hidden'), advOpen: !document.getElementById('overlay-adventure').classList.contains('hidden') }));
    check('1.26c 在实物详情按 Esc 只关闭详情弹层，回到纪念堂（手册不关）', itemEsc.itemHidden && itemEsc.advOpen, JSON.stringify(itemEsc));
    await shot(page, '80-03-hall.png');
    await page.click('#overlay-adventure .adv-tab[data-tab="shop"]');
    await page.waitForTimeout(200);
    const shopTab = await page.evaluate(() => ({ cards: document.querySelectorAll('#adv-body .shop-card').length, btns: document.querySelectorAll('#adv-body .btn-shop-buy').length, arts: document.querySelectorAll('#adv-body .shop-card .item-art-svg').length, views: document.querySelectorAll('#adv-body .btn-shop-view').length, title: document.getElementById('adv-title').textContent, wallet: document.querySelector('#adv-body .shop-wallet')?.textContent || '' }));
    check('1.27 纪念商店：16 件商品卡与 16 个购买按钮，每张卡都有实物图标与「看实物」按钮，分为纪念品 / 奖品 / 装饰三组', shopTab.cards === 16 && shopTab.btns === 16 && shopTab.arts === 16 && shopTab.views === 16 && shopTab.title === '纪念商店' && shopTab.wallet === '0', JSON.stringify(shopTab));
    await page.click('#adv-body .shop-card[data-shop-item="prize_genesis_crown"] .btn-shop-view');
    await page.waitForSelector('#overlay-item', { state: 'visible' });
    await page.waitForTimeout(180);
    const itemD2 = await page.evaluate(() => ({
      title: document.getElementById('item-title')?.textContent.replace(/\s+/g, ' ').trim() || '',
      text: document.getElementById('item-detail').innerText.replace(/\s+/g, ' '),
      art: document.querySelectorAll('#item-detail .item-show-art .item-art-svg').length,
      buyDisabled: document.querySelector('#item-detail .btn-item-buy')?.disabled === true,
      buyText: document.querySelector('#item-detail .btn-item-buy')?.textContent || '',
    }));
    check('1.27b 商店点「看实物」：弹出收藏详情（实物大图 + 名称 + 类别 + 价格 + 描述；金币不足时购买按钮禁用并写明所需金币）', itemD2.title.includes('归寂桂冠') && itemD2.art === 1 && itemD2.text.includes('220') && itemD2.text.includes('纪念堂') && itemD2.buyDisabled && itemD2.buyText.includes('金币不足') && itemD2.buyText.includes('220'), JSON.stringify({ title: itemD2.title, buy: itemD2.buyText, disabled: itemD2.buyDisabled }));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    await page.click('#overlay-adventure [data-close="adventure"]');
    await page.waitForSelector('#overlay-adventure', { state: 'hidden' });

    // 五关入口移到手册「关卡选择」：新存档下带锁定标记，微光森林可进入
    await openLevelHandbook(page);
    const lockedInfo = await page.evaluate(() => ['ice', 'volcano', 'sky', 'genesis'].map((id) => ({ id, locked: document.getElementById(`btn-level-${id}`)?.classList.contains('is-locked'), lockTagHidden: document.getElementById(`${id}-lock-tag`)?.hidden, sub: document.getElementById(`${id}-level-sub`)?.textContent || '' })));
    check('1.28 手册「关卡选择」中：冰雪洞穴 / 远古火山 / 苍穹之境 / 生命源境均带锁定标记与未解锁标签，微光森林可进入', lockedInfo.every((x) => x.locked && x.lockTagHidden === false && x.sub === 'LOCKED') && !(await page.evaluate(() => document.getElementById('btn-level-forest').classList.contains('is-locked'))) && (await page.evaluate(() => ['forest', 'ice', 'volcano', 'sky', 'genesis'].every((id) => Boolean(document.getElementById(`btn-level-${id}`))))), JSON.stringify(lockedInfo));
    await page.click('#btn-level-ice');
    await page.waitForTimeout(250);
    const lockClick = await page.evaluate(() => ({ state: window.__DINO__.state, toast: document.getElementById('toast').textContent, advOpen: !document.getElementById('overlay-adventure').classList.contains('hidden') }));
    check('1.29 点击未解锁的冰雪洞穴不会进入游戏：保持菜单、提示尚未解锁、手册保持打开', lockClick.state === 'menu' && lockClick.toast.includes('尚未解锁') && lockClick.advOpen, JSON.stringify(lockClick));
    await page.click('#overlay-adventure [data-close="adventure"]');
    await page.waitForSelector('#overlay-adventure', { state: 'hidden' });

    // 窄窗口缩放
    await page.setViewportSize({ width: 800, height: 500 });
    await page.waitForTimeout(250);
    const narrow = await page.evaluate(() => {
      const r = document.getElementById('stage').getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight };
    });
    check('1.30 窗口缩小时舞台自动适配且不溢出', Math.abs(narrow.w / narrow.h - 16 / 9) < 0.02 && narrow.x >= -1 && narrow.y >= -1 && narrow.x + narrow.w <= narrow.vw + 1 && narrow.y + narrow.h <= narrow.vh + 1, `${narrow.w.toFixed(0)}×${narrow.h.toFixed(0)}`);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForTimeout(220);
  });

  // ================================================================ 2. 新游戏与基础操作
  await step('2. 新游戏与基础操作：世界旁白回归 + 对话阶段冻结、按 X 跳过、移动 / 二段跳上限 2 / 冲刺 / 尾击 / 吐息、伙伴不出战', async () => {
    await blur(page);
    await page.click('#btn-start');
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 2500);
    await blur(page);
    await page.waitForTimeout(200);
    const s = await snap(page);
    const hud0 = await page.evaluate(() => {
      const el = (id) => document.getElementById(id);
      return {
        dialogHidden: el('dialog').classList.contains('hidden'),
        skipHidden: el('dialog-skip').classList.contains('hidden'),
        skipText: el('dialog-skip').textContent.replace(/\s+/g, ' ').trim(),
        dialogText: el('dialog-text')?.textContent || '',
        dialogName: el('dialog-name')?.textContent || '',
        hearts: document.querySelectorAll('#hud-hearts .heart').length,
        heartsEmpty: document.querySelectorAll('#hud-hearts .heart.empty').length,
        zone: el('hud-zone-name').textContent.trim(),
        journeyVisible: !el('hud-journey').classList.contains('hidden'),
        levelBadge: el('hud-level-badge').textContent,
        levelText: el('hud-level-text').textContent,
        souv: el('hud-souvenir-count').textContent,
        segText: el('hud-segment-text').textContent,
        segHidden: el('hud-segment').classList.contains('hidden'),
        campHidden: el('hud-camp').classList.contains('hidden'),
        arenaHidden: el('hud-arena').classList.contains('hidden'),
        trialHidden: el('hud-trial').classList.contains('hidden'),
        storyHidden: el('overlay-story').classList.contains('hidden'),
        cineHidden: el('overlay-cinematic').classList.contains('hidden'),
      };
    });
    check('2.1 点「开始冒险」直接进入森林：世界旁白 world_forest 自动播放、对话框可见、进入对话阶段', s.state === 'playing' && s.levelId === 'forest' && s.dialog?.id === 'world_forest' && s.dialogQueued.length === 0 && s.dialogPhase === true && !hud0.dialogHidden && hud0.dialogText.length > 6 && hud0.storyHidden && hud0.cineHidden, JSON.stringify({ dialog: s.dialog?.id, phase: s.dialogPhase, text: hud0.dialogText.slice(0, 16) }));
    check('2.2 过剧情时明确提示按键：跳过按钮文案为「跳过剧情 X ▸▸」且可见（含 kbd X）', !hud0.skipHidden && hud0.skipText.includes('跳过剧情') && hud0.skipText.includes('X') && (await page.evaluate(() => document.querySelector('#dialog-skip kbd')?.textContent === 'X')), hud0.skipText);
    check('2.3 新局基础状态：森林、生命 5、金币 0、果实 0、标准难度（试炼 0 / 倍率 1）、二段跳上限 2', s.hp === 5 && s.maxHp === 5 && s.coins === 0 && s.fruits === 0 && s.trialTier === 0 && s.enemyHpMul === 1 && s.checkpointIndex === 0 && s.maxJumps === 2 && s.player.state === 'idle', JSON.stringify({ hp: s.hp, mul: s.enemyHpMul, tier: s.trialTier, jumps: s.maxJumps }));
    check('2.4 伙伴只在营地：出战 / 同行 / 弹幕计时均为空，maxJumps=2，无区域相遇点', s.companions.length === 0 && s.partyOwned.length === 0 && s.companionOwned.length === 0 && s.companionBolts === 0 && Object.keys(s.companionTimer).length === 0 && s.guests.length === 0 && s.encounter === null && s.maxJumps === 2, JSON.stringify({ companions: s.companions, party: s.partyOwned, owned: s.companionOwned }));
    check('2.5 新局立即写入进行中存档；HUD 显示 5 颗心、区域阳光森林、旅者行（Lv.1 / 0/15）与路段 chip；遭遇战 / 试炼 / 营地徽章隐藏', s.saveRunActive === true && (await readSave(page)).run.active === true && hud0.hearts === 5 && hud0.heartsEmpty === 0 && hud0.zone === '阳光森林' && hud0.journeyVisible && hud0.levelBadge === 'Lv.1' && hud0.levelText === '初行旅者' && hud0.souv === '0/15' && !hud0.segHidden && hud0.segText.includes('路段 1/10') && hud0.segText.includes('林缘小径') && hud0.campHidden && hud0.arenaHidden && hud0.trialHidden, JSON.stringify({ zone: hud0.zone, seg: hud0.segText, lvl: hud0.levelBadge }));
    // 9.0：过剧情时豆豆原地待机（不可移动 / 不可攻击 / 不会利用跳跃跳过怪物），并进入可爱待机
    const storyA = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { x: s.player.x, y: s.player.y, hp: s.hp, frozen: s.player.frozen, storyIdle: s.player.storyIdle, phase: s.dialogPhase, jumps: s.player.jumpsUsed }; });
    await page.keyboard.down('ArrowRight');
    await page.keyboard.down('KeyJ');
    await page.keyboard.down('KeyK');
    await page.keyboard.down('ShiftLeft');
    await page.waitForTimeout(520);
    const storyB = await snap(page);
    await page.keyboard.up('ArrowRight');
    await page.keyboard.up('KeyJ');
    await page.keyboard.up('KeyK');
    await page.keyboard.up('ShiftLeft');
    await page.waitForTimeout(120);
    check('2.5b 过剧情时豆豆被锁在原地：按住 → / J / K / Shift 也不移动、不尾击、不吐息、不受伤；player.frozen 与 storyIdle 均为 true', storyA.phase === true && storyA.frozen === true && storyA.storyIdle === true && storyB.dialogPhase === true && Math.abs(storyB.player.x - storyA.x) < 0.5 && Math.abs(storyB.player.vx) < 1 && storyB.player.jumpsUsed === 0 && storyB.player.attackTimer === 0 && storyB.projectiles === 0 && storyB.hp === storyA.hp && storyB.player.storyIdle === true, JSON.stringify({ x: [storyA.x, storyB.player.x], vx: storyB.player.vx, atk: storyB.player.attackTimer, proj: storyB.projectiles, idle: storyB.player.storyIdle, frozen: storyB.player.frozen }));
    check('2.5c 剧情待机小恐龙保持站立 idle 姿态（不会出现跑动 / 跳跃动画状态），等待剧情可随时按 X 跳过', storyB.player.state === 'idle' && storyB.player.onGround === true, JSON.stringify({ state: storyB.player.state, onGround: storyB.player.onGround }));


    // 9.0 初始敌人：关卡基础敌人（8.0 遗留）+ 全部路段预先站在场景里（出生路段 s1 清醒、其余路段沉睡 dormant）
    const expect0 = await page.evaluate(() => {
      const g = window.__DINO__;
      return {
        base: g.level.enemies.filter((e) => !e.segmentId && e.id !== 'boss' && e.type !== 'boss').map((e) => ({ id: e.id, hp: e.hp, maxHp: e.maxHp, dormant: Boolean(e.dormant) })),
        segs: g.segments.map((sg) => ({ id: sg.id, list: g.level.enemies.filter((e) => e.segmentId === sg.id).map((e) => ({ id: e.id, hp: e.hp, maxHp: e.maxHp, elite: Boolean(e.elite), dormant: Boolean(e.dormant) })) })),
        total: g.level.enemies.liveCount,
      };
    });
    const baseNonBoss = TWEAKED.forest.enemies.filter((e) => e.id !== 'boss' && e.type !== 'boss');
    const forestSegs = Journey.getSegments('forest');
    const baseProblems = baseNonBoss
      .map((e) => {
        const got = expect0.base.find((x) => x.id === e.id);
        const want = Balance.scaleEnemyHp(e.hp, Balance.enemyHpMul('forest', 0));
        return !got || got.hp !== want || got.maxHp !== want || got.dormant ? `${e.id}:${got?.hp}/${want}${got?.dormant ? ' dormant' : ''}` : null;
      })
      .filter(Boolean);
    const segProblems = [];
    const segTotal = [];
    let segDormantExpected = 0;
    for (const sg of forestSegs) {
      const gotSeg = expect0.segs.find((x) => x.id === sg.id);
      const mul = Balance.segmentHpMul('forest', 0, sg.tier);
      segTotal.push(sg.enemies.length);
      if (!gotSeg || gotSeg.list.length !== sg.enemies.length) segProblems.push(`${sg.id} 数量 ${gotSeg?.list.length}/${sg.enemies.length}`);
      sg.enemies.forEach((spec, i) => {
        const id = `${sg.id}_e${i + 1}`;
        const want = Balance.scaleEnemyHp(spec.hp ?? 1, mul, { elite: Boolean(spec.elite) });
        const got = gotSeg?.list.find((x) => x.id === id);
        const shouldDormant = sg.id !== 'forest_s1';
        if (shouldDormant) segDormantExpected += 1;
        if (!got || got.hp !== want || got.maxHp !== want || got.elite !== Boolean(spec.elite) || got.dormant !== shouldDormant) segProblems.push(`${id}:${got?.hp}/${want}${got?.dormant !== shouldDormant ? ` dormant=${got?.dormant}` : ''}`);
      });
    }
    const segTotalCount = segTotal.reduce((a, b) => a + b, 0);
    check('2.6 初始敌人 = 关卡基础敌人 + 全部 10 个路段预生成的敌人；逐只按「关卡 × 路段」公式核对生命与精英标记、无遭遇战敌人混入', baseProblems.length === 0 && segProblems.length === 0 && expect0.base.length === baseNonBoss.length && segTotalCount === Journey.journeySummary('forest').enemies && s.enemiesAlive.every((e) => !e.arenaId) && s.arenas.length === 0, `${expect0.base.length}+${segTotalCount} 只 ${baseProblems.concat(segProblems).slice(0, 3).join('; ')}`);
    check(`2.6b 9.0 敌人提前可见不再突袭：出生路段 forest_s1 的 2 只已清醒，后面 9 个路段的 ${segDormantExpected} 只敌人已站在场景里但 dormant=true（不行动 / 不伤人）`, segDormantExpected > 0 && s.segments[0].spawned === true && s.segments[0].dormant === 0 && s.segments[0].alive === s.segments[0].total && s.segments.slice(1).every((sg) => sg.spawned === true && sg.dormant === sg.total && sg.alive === sg.total && sg.activated === false) && s.enemiesAlive.filter((e) => e.segmentId === 'forest_s1').every((e) => e.dormant === false) && s.enemiesAlive.filter((e) => e.dormant).length === segDormantExpected, JSON.stringify({ dormant: s.enemiesAlive.filter((e) => e.dormant).length, expected: segDormantExpected, segs: s.segments.slice(0, 3).map((x) => [x.id, x.spawned, x.dormant, x.total]) }));
    check('2.7 初始所有敌人生命不超过硬上限（小怪 ≤ 20 / 精英 ≤ 24）', s.enemiesAlive.every((e) => (e.elite ? e.hp <= Balance.MAX_ELITE_HP : e.hp <= Balance.MAX_MOB_HP || e.id === 'boss')), s.enemiesAlive.map((e) => `${e.type}:${e.hp}`).join(' '));
    // 沉睡敌人不可被近战 / 火球伤害（只能等玩家踏入路段被唤醒后再战）
    const dormantProbe = await page.evaluate(() => {
      const g = window.__DINO__;
      const e = g.level.enemies.find((x) => x.alive && x.dormant && x.segmentId === 'forest_s2');
      if (!e) return { found: false };
      const hp0 = e.hp;
      g._hitEnemy(e, 5, 1, 'melee');
      const hpMelee = e.hp;
      g._hitEnemy(e, 5, 1, 'fire');
      const hpFire = e.hp;
      g._hitEnemy(e, 1, 1, 'debug');
      const hpDebug = e.hp;
      return { found: true, hp0, hpMelee, hpFire, hpDebug, dormant: e.dormant };
    });
    check('2.7b 沉睡敌人免疫伤害：近战 / 火球命中均不结算掉血（调试工具除外），必须踏入路段唤醒后才可交战', dormantProbe.found && dormantProbe.hpMelee === dormantProbe.hp0 && dormantProbe.hpFire === dormantProbe.hp0 && dormantProbe.hpDebug < dormantProbe.hp0, JSON.stringify(dormantProbe));
    await shot(page, '80-04-game-start.png');

    // 对话阶段冻结战斗与计时（剧情不打断游玩节奏，也不会被偷袭）
    const freezeA = await snap(page);
    await page.waitForTimeout(460);
    const freezeB = await snap(page);
    const frozenPos = JSON.stringify(freezeA.enemiesAlive.map((e) => [e.id, e.x, e.y, e.hp])) === JSON.stringify(freezeB.enemiesAlive.map((e) => [e.id, e.x, e.y, e.hp]));
    check('2.8 对话阶段冻结：关卡计时不走（Δt≈0）、敌人位置 / 生命 / 数量不变、玩家不掉血', freezeA.dialogPhase === true && Math.abs(freezeB.time - freezeA.time) < 0.02 && frozenPos && freezeB.hp === freezeA.hp && freezeB.enemiesAlive.length === freezeA.enemiesAlive.length, `Δt=${(freezeB.time - freezeA.time).toFixed(3)} frozen=${frozenPos}`);

    // 按 X 跳过剧情
    await page.keyboard.press('x');
    await page.waitForTimeout(240);
    const afterX = await page.evaluate(() => {
      const g = window.__DINO__;
      const s = g.debug.snapshot();
      return { dialog: s.dialog, queued: s.dialogQueued, phase: s.dialogPhase, dialogHidden: document.getElementById('dialog').classList.contains('hidden'), skipHidden: document.getElementById('dialog-skip').classList.contains('hidden'), seen: s.dialogSeen };
    });
    check('2.9 按 X 跳过剧情：当前与排队剧情清空、对话阶段结束、对话框与跳过按钮隐藏', afterX.dialog === null && afterX.queued.length === 0 && afterX.phase === false && afterX.dialogHidden && afterX.skipHidden, JSON.stringify({ d: afterX.dialog, q: afterX.queued, phase: afterX.phase }));
    const tResume0 = (await snap(page)).time;
    await page.waitForTimeout(260);
    const tResume1 = (await snap(page)).time;
    check('2.10 跳过剧情后战斗立即恢复：关卡计时继续推进', tResume1 > tResume0 + 0.14, `Δt=${(tResume1 - tResume0).toFixed(2)}s`);

    // 清掉初始敌人，避免干扰下面的手感测试
    await clearMobs(page);
    await tpSafe(page, 300);
    await page.waitForTimeout(180);

    // 左右移动
    const x0 = (await snap(page)).player.x;
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(220);
    const running = await snap(page);
    check('2.11 按住 → 进入 run 状态并向右加速', running.player.state === 'run' && running.player.vx > 150 && running.player.facing === 1, `vx=${running.player.vx}`);
    await page.waitForTimeout(280);
    await page.keyboard.up('ArrowRight');
    const x1 = (await snap(page)).player.x;
    check('2.12 向右移动产生明显位移', x1 - x0 > 70, `Δx=${(x1 - x0).toFixed(1)}`);
    await page.waitForTimeout(380);
    const stopped = await snap(page);
    check('2.13 松开方向键后角色减速停稳', Math.abs(stopped.player.vx) <= 1 && stopped.player.onGround, `vx=${stopped.player.vx}`);
    const x2 = stopped.player.x;
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(420);
    await page.keyboard.up('ArrowLeft');
    const left = await snap(page);
    check('2.14 按左键向左移动并转向', left.player.x < x2 - 45 && left.player.facing === -1, `Δx=${(left.player.x - x2).toFixed(1)}`);

    // 跳跃：长按达到完整高度
    await tpSafe(page, 300);
    await page.waitForTimeout(150);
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
    check('2.15 长按跳跃可跃起超过 95px，落地后回到地面且跳跃次数清零', floorY - minY > 95 && Math.abs(landed.player.y - floorY) < 0.5 && landed.player.jumpsUsed === 0, `高度 ${(floorY - minY).toFixed(1)}px`);

    // 二段跳上限 2：空中第三次按跳无效
    await page.keyboard.down('Space');
    await page.waitForTimeout(110);
    const j1 = await snap(page);
    await page.keyboard.up('Space');
    check('2.16 首次跳跃离地并进入 jump 状态', !j1.player.onGround && j1.player.vy < 0 && j1.player.jumpsUsed === 1 && j1.player.state === 'jump', JSON.stringify({ vy: j1.player.vy, state: j1.player.state }));
    await page.waitForTimeout(80);
    await page.keyboard.down('Space');
    await page.waitForTimeout(70);
    const j2 = await snap(page);
    check('2.17 空中再次按跳触发二段跳', j2.player.jumpsUsed === 2 && j2.player.vy < 0 && j2.maxJumps === 2, `vy=${j2.player.vy} jumps=${j2.player.jumpsUsed}`);
    await page.keyboard.up('Space');
    await page.waitForTimeout(60);
    await page.keyboard.down('Space');
    await page.waitForTimeout(70);
    const j3 = await snap(page);
    await page.keyboard.up('Space');
    check('2.18 空中第三次按跳不会触发三段跳（上限 2 段，营地伙伴不提供三段跳）', j3.player.jumpsUsed === 2 && j3.player.vy > j2.player.vy, `vy=${j3.player.vy} jumps=${j3.player.jumpsUsed}`);
    await waitFn(page, () => window.__DINO__.debug.snapshot().player.onGround, null, 1800);

    // 冲刺及冷却
    await tpSafe(page, 300);
    await place(page, 300, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
    await page.waitForTimeout(180);
    const d0 = await snap(page);
    // 冲刺只持续 0.16s：用页内轮询记录「是否出现过 dash 状态 / 峰值速度 / 冲击波数」，
    // 一旦观测到立即返回（不再固定等待 35ms），避免页面繁忙时跨进程快照错过冲刺窗口（第 15 轮偶发）
    await page.evaluate(() => { window.__dashProbe = { sawDash: false, maxVx: 0, maxShock: 0 }; });
    await page.keyboard.down('ShiftLeft');
    await waitFn(page, () => {
      const s = window.__DINO__.debug.snapshot();
      if (s.player.state === 'dash' && s.player.dashTimer > 0) window.__dashProbe.sawDash = true;
      if (Math.abs(s.player.vx) > window.__dashProbe.maxVx) window.__dashProbe.maxVx = Math.abs(s.player.vx);
      if (s.shockwaves > window.__dashProbe.maxShock) window.__dashProbe.maxShock = s.shockwaves;
      return window.__dashProbe.sawDash;
    }, null, 700).catch(() => {});
    const dashProbe = await page.evaluate(() => window.__dashProbe);
    const dashing = await snap(page);
    await page.keyboard.up('ShiftLeft');
    check('2.19 Shift 触发冲刺（dash 状态、高速前冲、起步冲击波）', dashProbe.sawDash && dashProbe.maxVx >= 640 && dashProbe.maxShock >= 1, JSON.stringify({ ...dashProbe, state: dashing.player.state }));
    await page.waitForTimeout(240);
    const d1 = await snap(page);
    check('2.20 冲刺产生约 100~140px 位移并进入冷却，HUD 显示冷却秒数', d1.player.x - d0.player.x > 95 && d1.player.x - d0.player.x < 140 && d1.player.dashCooldown > 0.4 && /s$/.test((await page.locator('#skill-dash .skill-state').textContent()) || ''), `Δx=${(d1.player.x - d0.player.x).toFixed(1)} / cd=${d1.player.dashCooldown.toFixed(2)}`);
    await page.keyboard.down('ShiftLeft');
    await page.waitForTimeout(40);
    await page.keyboard.up('ShiftLeft');
    const d2 = await snap(page);
    check('2.21 冷却期间再次冲刺无效', d2.player.x - d1.player.x < 12 && d2.player.state !== 'dash', `Δx=${(d2.player.x - d1.player.x).toFixed(1)}`);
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
    check('2.22 冲刺冷却结束后 HUD 恢复“就绪”且可再次冲刺', dashHudReady && d3.player.state === 'dash' && d3.player.dashTimer > 0, JSON.stringify({ hudReady: dashHudReady, state: d3.player.state }));

    // 尾击（J）与吐息（K）
    await tpSafe(page, 300);
    await place(page, 300, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
    await page.waitForTimeout(280);
    await page.keyboard.down('KeyJ');
    let atk = null;
    try {
      await waitFn(page, () => { const p = window.__DINO__.debug.snapshot().player; return p.attackTimer > 0 || p.state === 'attack' || p.attackCooldown > 0; }, null, 600);
      atk = (await snap(page)).player;
    } catch { atk = (await snap(page)).player; }
    await page.keyboard.up('KeyJ');
    check('2.23 J 键触发尾击（进入攻击状态并产生冷却）', Boolean(atk && (atk.attackTimer > 0 || atk.state === 'attack' || atk.attackCooldown > 0)), JSON.stringify({ state: atk?.state, cd: atk?.attackCooldown, atk: atk?.attackTimer }));
    await page.waitForTimeout(320);
    await page.keyboard.down('KeyK');
    let fire = null;
    try {
      await waitFn(page, () => window.__DINO__.debug.snapshot().projectiles >= 1, null, 700);
      fire = await snap(page);
    } catch { fire = await snap(page); }
    await page.keyboard.up('KeyK');
    check('2.24 K 键吐息发射火球（有飞行弹道且进入吐息冷却）', fire.projectiles >= 1 && fire.player.fireCooldown > 0, `projectiles=${fire.projectiles} cd=${fire.player.fireCooldown}`);
    await page.waitForTimeout(280);

    // 伙伴只在营地：运行期无法编入出战队伍、无助力回血、无三段跳
    const guard = await page.evaluate(() => {
      const g = window.__DINO__;
      g.debug.setHp(2);
      const setPartyRes = g.debug.setParty(['moss', 'frost']);
      g.debug.companionTick(3);
      const s2 = g.debug.snapshot();
      return { setPartyRes, hpAfterTick: s2.hp, companions: s2.companions, partyOwned: s2.partyOwned, boltCount: s2.companionBolts, maxJumps: s2.maxJumps, timers: Object.keys(s2.companionTimer).length };
    });
    check('2.25 伙伴不参战：setParty 返回空、companionTick 不回血、无伙伴弹 / 计时、跳跃上限仍为 2', Array.isArray(guard.setPartyRes) && guard.setPartyRes.length === 0 && guard.hpAfterTick === 2 && guard.companions.length === 0 && guard.partyOwned.length === 0 && guard.boltCount === 0 && guard.timers === 0 && guard.maxJumps === 2, JSON.stringify(guard));
    await setHp(page, 5);
  });

  // ================================================================ 3. 数值与 buff 管理
  await step('3. 数值与 buff 管理：Balance 不变量、五关曲线（1.00→1.70）、试炼 × 路段倍率、硬上限（3.0 / 120 / 270 / 24 / 20）', async () => {
    const srcIssues = Balance.checkBalanceInvariants();
    check('3.1 源码 Balance.checkBalanceInvariants() 无不变量问题', srcIssues.length === 0, JSON.stringify(srcIssues));
    check('3.2 总闸：COMBAT_ONLY=false / STORY_ENABLED=true / PARTNER_CAMP_ONLY=true / ARENA_LOCKS=false / FINAL_BOSS_COUNT=3', Balance.COMBAT_ONLY === false && Balance.STORY_ENABLED === true && Balance.PARTNER_CAMP_ONLY === true && Balance.ARENA_LOCKS === false && Balance.FINAL_BOSS_COUNT === 3);
    check('3.3 硬上限常量：总倍率 3.0 / 单 Boss 120 / 三守护者合计 270 / 精英 24 / 小怪 20 / 二段跳 2 / 路段系数上限 1.16（每级 +4%，5 级）', Balance.MAX_TOTAL_HP_MUL === 3.0 && Balance.MAX_BOSS_HP === 120 && Balance.MAX_BOSS_TOTAL_HP === 270 && Balance.MAX_ELITE_HP === 24 && Balance.MAX_MOB_HP === 20 && Balance.MAX_JUMPS === 2 && Balance.SEGMENT_HP_STEP === 0.04 && Balance.MAX_SEGMENT_TIER === 5 && Balance.MAX_SEGMENT_MUL === 1.16 && Balance.ELITE.hpMul === 2.2 && Balance.ELITE.speedMul === 1.12 && Balance.ELITE.cooldownMul === 0.86 && Balance.ELITE.dropMul === 3);
    check('3.4 关卡生命曲线：forest 1.00 / ice 1.15 / volcano 1.30 / sky 1.45 / genesis 1.70', JSON.stringify(Balance.LEVEL_HP_MUL) === JSON.stringify({ forest: 1, ice: 1.15, volcano: 1.3, sky: 1.45, genesis: 1.7 }), JSON.stringify(Balance.LEVEL_HP_MUL));
    check('3.5 试炼倍率 +15%/级 封顶 Lv.5（1.00 / 1.15 / 1.30 / 1.45 / 1.60 / 1.75，越界按 Lv.5）', JSON.stringify([0, 1, 2, 3, 4, 5, 99].map((t) => Balance.trialHpMul(t))) === JSON.stringify([1, 1.15, 1.3, 1.45, 1.6, 1.75, 1.75]));
    check('3.6 路段威胁系数 1 → 1.16（1.00 / 1.04 / 1.08 / 1.12 / 1.16，越界夹紧）', JSON.stringify([0, 1, 2, 3, 4, 5, 9].map((t) => Balance.segmentMul(t))) === JSON.stringify([1, 1, 1.04, 1.08, 1.12, 1.16, 1.16]));
    const mulTable = Object.fromEntries(LEVEL_IDS.map((id) => [id, [0, 1, 2, 3, 4, 5].map((t) => Balance.enemyHpMul(id, t))]));
    check('3.7 五关 × 试炼总倍率表：标准 1.00 / 1.15 / 1.30 / 1.45 / 1.70，试炼 Lv.5 依次 1.75 / 2.01 / 2.28 / 2.54 / 2.98，全部 ≤ 3.0', JSON.stringify(mulTable) === JSON.stringify({ forest: [1, 1.15, 1.3, 1.45, 1.6, 1.75], ice: [1.15, 1.32, 1.5, 1.67, 1.84, 2.01], volcano: [1.3, 1.5, 1.69, 1.89, 2.08, 2.28], sky: [1.45, 1.67, 1.89, 2.1, 2.32, 2.54], genesis: [1.7, 1.95, 2.21, 2.47, 2.72, 2.98] }), JSON.stringify(mulTable.genesis));
    const allMulOk = LEVEL_IDS.every((id) => [0, 1, 2, 3, 4, 5].every((t) => [1, 2, 3, 4, 5].every((st) => Balance.segmentHpMul(id, t, st) <= Balance.MAX_TOTAL_HP_MUL)));
    const segCap = Balance.segmentHpMul('genesis', 5, 5);
    check('3.8 关卡 × 试炼 × 路段三段相乘永远 ≤ 3.0：终章试炼 Lv.5 路段 5 级原始 1.70×1.75×1.16=3.45 → 夹到 3.0', allMulOk && segCap === 3.0, `segCap=${segCap}`);
    const bossHpRows = Object.fromEntries(LEVEL_IDS.map((id) => [id, [0, 5].map((t) => Balance.finalBossHp(1, Balance.enemyHpMul(id, t)))]));
    const finalHpStd = [1, 2, 3].map((t) => Balance.finalBossHp(t, Balance.enemyHpMul('genesis', 0)));
    const finalHpTrial = [1, 2, 3].map((t) => Balance.finalBossHp(t, Balance.enemyHpMul('genesis', 5)));
    check('3.9 终章三守护者（寂影 24 / 黯潮 30 / 枯寂 36 基础）：标准血量 41 / 51 / 61（合计 153），试炼 Lv.5 为 72 / 89 / 107（合计 268 ≤ 270），每只 ≤ 120', JSON.stringify(finalHpStd) === JSON.stringify([41, 51, 61]) && JSON.stringify(finalHpTrial) === JSON.stringify([72, 89, 107]) && finalHpStd.reduce((a, b) => a + b, 0) <= Balance.MAX_BOSS_TOTAL_HP && finalHpTrial.reduce((a, b) => a + b, 0) <= Balance.MAX_BOSS_TOTAL_HP && finalHpTrial.every((h) => h <= Balance.MAX_BOSS_HP) && Balance.finalBossDef(1).name.includes('寂影') && Balance.finalBossDef(2).name.includes('黯潮') && Balance.finalBossDef(3).name.includes('枯寂'), JSON.stringify({ std: finalHpStd, trial: finalHpTrial, all: bossHpRows }));
    // 全关卡全等级：任何 boss 血量都不越界
    const allBossSafe = [0, 1, 2, 3, 4, 5].every((t) => {
      const mul = Balance.enemyHpMul('genesis', t);
      const hs = [1, 2, 3].map((k) => Balance.finalBossHp(k, mul));
      return hs.every((h) => h <= Balance.MAX_BOSS_HP) && hs.reduce((a, b) => a + b, 0) <= Balance.MAX_BOSS_TOTAL_HP;
    });
    check('3.10 终章全部试炼等级（0..5）下三守护者单只 ≤ 120 且合计 ≤ 270', allBossSafe);
    check('3.11 scaleEnemyHp 夹紧：Boss 基础 50 × 倍率 5 → 120；精英 4 × 2.98 × 2.2 = 26.2 → 24；小怪 40 → 20；最低 1', Balance.scaleEnemyHp(50, 5, { boss: true }) === 120 && Balance.scaleEnemyHp(4, 2.98, { elite: true }) === 24 && Balance.scaleEnemyHp(40, 1, {}) === 20 && Balance.scaleEnemyHp(0, 1) === 1);
    check('3.12 路段肃清奖励：金币 = 1 + 威胁等级（2 / 3 / 4 / 5 / 6），经验 = 10 + 4 × 威胁等级（14 / 18 / 22 / 26 / 30），随等级单调递增', JSON.stringify([1, 2, 3, 4, 5].map((t) => Balance.segmentClearCoins(t))) === JSON.stringify([2, 3, 4, 5, 6]) && JSON.stringify([1, 2, 3, 4, 5].map((t) => Balance.segmentClearXp(t))) === JSON.stringify([14, 18, 22, 26, 30]) && Balance.segmentClearCoins(0) === 2 && Balance.segmentClearXp(9) === 30);

    const bal = await page.evaluate(() => window.__DINO__.debug.balance());
    check('3.13 页面运行时 debug.balance()：8.0 总闸、不变量为空、上限与源码一致（含三守护者与商店数量；9.1 营地祝福开启）', bal.combatOnly === false && bal.storyEnabled === true && bal.partnerCampOnly === true && bal.campBlessing === true && bal.arenaLocks === false && Array.isArray(bal.invariants) && bal.invariants.length === 0 && bal.caps.totalHpMul === 3.0 && bal.caps.bossHp === 120 && bal.caps.bossTotalHp === 270 && bal.caps.eliteHp === 24 && bal.caps.mobHp === 20 && bal.caps.maxJumps === 2 && bal.caps.segmentMul === 1.16 && bal.caps.segmentTier === 5 && bal.caps.trialTier === 5 && bal.caps.profileLevel === Meta.MAX_PROFILE_LEVEL && bal.caps.player.maxHpCap === 7 && bal.caps.player.fireDamageCap === 4 && bal.caps.player.dashCooldownMin === 0.67 && bal.finalBossCount === 3 && bal.finalBosses.length === 3 && bal.shopCount === 16, JSON.stringify({ inv: bal.invariants, caps: bal.caps, bosses: bal.finalBosses?.map((b) => b.name) }));
    check('3.14 debug.balance().segment / xpRules / elite 与源码一致：路段奖励表 [2,3,4,5,6] / [14,18,22,26,30]，倍率表 [1,1.04,1.08,1.12,1.16]', JSON.stringify(bal.segment.clearCoinsByTier) === JSON.stringify([2, 3, 4, 5, 6]) && JSON.stringify(bal.segment.clearXpByTier) === JSON.stringify([14, 18, 22, 26, 30]) && JSON.stringify(bal.segment.mulByTier) === JSON.stringify([1, 1.04, 1.08, 1.12, 1.16]) && bal.segment.hpStep === 0.04 && bal.segment.maxTier === 5 && bal.segment.trialStep === 0.15 && bal.xpRules.kill === 6 && bal.xpRules.bossTier === 26 && bal.xpRules.souvenir === 20 && bal.elite.hpMul === 2.2, JSON.stringify({ seg: bal.segment.clearCoinsByTier, xp: bal.xpRules }));

    // 五关标准难度曲线（含营地平台与安全区）
    const curve = [];
    for (const def of LEVELS) {
      const levelId = def.id;
      await bootWithSave(page, saveForLevel(levelId));
      await startRun(page, levelId);
      const s = await snap(page);
      const mul = Balance.enemyHpMul(levelId, 0);
      const wantBoss = levelId === 'genesis' ? Balance.finalBossHp(1, mul) : Balance.scaleEnemyHp(def.bossHp, mul, { boss: true });
      const st = TWEAKED[levelId];
      const base = st.enemies.filter((e) => e.id !== 'boss' && e.type !== 'boss');
      const s1 = Journey.getSegments(levelId)[0];
      const bad = [];
      for (const e of base) {
        const got = s.enemiesAlive.find((x) => x.id === e.id);
        const want = Balance.scaleEnemyHp(e.hp, mul);
        if (!got || got.hp !== want || got.maxHp !== want) bad.push(`${e.id}:${got?.hp}/${want}`);
      }
      const sm1 = Balance.segmentHpMul(levelId, 0, s1.tier);
      for (let i = 0; i < s1.enemies.length; i += 1) {
        const spec = s1.enemies[i];
        const got = s.enemiesAlive.find((x) => x.id === `${s1.id}_e${i + 1}`);
        const want = Balance.scaleEnemyHp(spec.hp ?? 1, sm1, { elite: Boolean(spec.elite) });
        if (!got || got.hp !== want || got.maxHp !== want) bad.push(`${s1.id}_e${i + 1}:${got?.hp}/${want}`);
      }
      const overflow = s.enemiesAlive.filter((x) => x.id !== 'boss' && x.hp > (x.elite ? Balance.MAX_ELITE_HP : Balance.MAX_MOB_HP));
      curve.push({ id: levelId, mul: s.enemyHpMul });
      const nonBossAlive = s.enemiesAlive.filter((x) => x.id !== 'boss' && x.type !== 'boss').length;
      const allSegEnemies = Journey.getSegments(levelId).reduce((n, sg) => n + sg.enemies.length, 0);
      const dormantCount = s.enemiesAlive.filter((x) => x.dormant).length;
      check(`3.15 [${levelId}] 标准开局：倍率 ×${mul}、Boss/首位守护者生命 ${wantBoss}（≤120）、全部路段敌人都按「关卡 × 路段」公式预生成且无越界（仅出生路段清醒、其余沉睡）`, s.trialTier === 0 && s.enemyHpMul === mul && s.bossHp === wantBoss && wantBoss <= Balance.MAX_BOSS_HP && bad.length === 0 && overflow.length === 0 && nonBossAlive === base.length + allSegEnemies && dormantCount === allSegEnemies - s1.enemies.length, `mul=${s.enemyHpMul} boss=${s.bossHp}/${wantBoss} alive=${nonBossAlive} base=${base.length} segs=${allSegEnemies} dormant=${dormantCount} ${bad.slice(0, 3).join('; ')}`);
      const campDef = Journey.getCamp(levelId);
      const campRuntime = await page.evaluate(() => {
        const g = window.__DINO__;
        const s2 = g.debug.snapshot();
        const deck = g.level.platforms.find((p) => p.id === `${g.camp.id}_deck`);
        return {
          bySnap: s2.camp,
          deck: deck ? { id: deck.id, x: deck.x, y: deck.y, w: deck.w, style: deck.style, camp: Boolean(deck.camp) } : null,
          campHidden: document.getElementById('hud-camp').classList.contains('hidden'),
          near: s2.camp.near,
          met: s2.camp.met,
        };
      });
      check(`3.16 [${levelId}] 伙伴营地平台：level.platforms 含 style=camp 的台面（x=${campDef.x}, y=${campDef.y}, w=${campDef.w}），伙伴 ${campDef.partnerId}，开局不在台上（near=false / 徽章隐藏）`, campRuntime.deck && campRuntime.deck.x === campDef.x && campRuntime.deck.y === campDef.y && campRuntime.deck.w === campDef.w && campRuntime.deck.style === 'camp' && campRuntime.deck.camp && campRuntime.bySnap.id === campDef.id && campRuntime.bySnap.partnerId === campDef.partnerId && campRuntime.bySnap.partnerX === campDef.partnerX && campRuntime.near === false && campRuntime.campHidden && campRuntime.met === false, JSON.stringify(campRuntime));
      check(`3.17 [${levelId}] 限时 ${def.parTime}s 与基础 Boss 血量 ${def.bossHp} 保持 7.0 曲线（180/240/300/360/420 与 18/24/34/36/40）；初始 52 段中的出生路段已激活`, def.parTime === [180, 240, 300, 360, 420][def.order - 1] && def.bossHp === [18, 24, 34, 36, 40][def.order - 1] && s.segments[0].activated === true && s.segments.slice(1).every((sg) => !sg.activated) && s.segments.length === Journey.getSegments(levelId).length, `parTime=${def.parTime} base=${def.bossHp} seg=${s.segments.length}`);
    }
    check('3.18 五关标准难度倍率严格递增：1.00 → 1.15 → 1.30 → 1.45 → 1.70', JSON.stringify(curve.map((c) => c.mul)) === JSON.stringify([1, 1.15, 1.3, 1.45, 1.7]), JSON.stringify(curve));

    // 极端点：终章试炼 Lv.5（1.70 × 1.75 = 2.975 → 2.98），路段 5 级 ×1.16 后封顶 3.0，精英被 24 夹住
    await bootWithSave(page, saveForLevel('genesis', { clears: 5 }));
    await startRun(page, 'genesis');
    const g5 = await snap(page);
    const mul5 = Balance.enemyHpMul('genesis', 5);
    const rt5 = await page.evaluate(() => window.__DINO__.debug.balance().runtime);
    check('3.19 终章试炼 Lv.5：倍率 2.98（≤ 3.0）、首位守护者寂影 72/120、三位合计 268/270、初始小怪全部 ≤ 20', g5.trialTier === 5 && g5.enemyHpMul === mul5 && mul5 === 2.98 && g5.bossHp === 72 && JSON.stringify(rt5.finalBossHp) === JSON.stringify([72, 89, 107]) && rt5.bossTotalHp === 268 && rt5.bossTotalHp <= Balance.MAX_BOSS_TOTAL_HP && g5.enemiesAlive.every((x) => (x.id === 'boss' || x.type === 'boss' ? x.hp <= Balance.MAX_BOSS_HP : x.hp <= (x.elite ? Balance.MAX_ELITE_HP : Balance.MAX_MOB_HP))), JSON.stringify({ mul: g5.enemyHpMul, boss: g5.bossHp, rt: rt5.finalBossHp }));
    await tpSafe(page, 3620);
    await page.waitForTimeout(360);
    const s12 = await page.evaluate(() => {
      const g = window.__DINO__;
      return g.level.enemies.filter((e) => e.segmentId === 'genesis_s12').map((e) => ({ id: e.id, type: e.type, hp: e.hp, maxHp: e.maxHp, elite: Boolean(e.elite) }));
    });
    const specs12 = Journey.getSegments('genesis')[11];
    const m12 = Balance.segmentHpMul('genesis', 5, specs12.tier);
    const want12 = specs12.enemies.map((spec, i) => ({ id: `genesis_s12_e${i + 1}`, hp: Balance.scaleEnemyHp(spec.hp ?? 1, m12, { elite: Boolean(spec.elite) }), elite: Boolean(spec.elite) }));
    const s12Ok = want12.every((w) => s12.some((x) => x.id === w.id && x.hp === w.hp && x.maxHp === w.hp && x.elite === w.elite));
    const elite12 = s12.find((x) => x.elite);
    check(`3.20 终章试炼 Lv.5 路段 5 级（倍率封顶 3.0）：第 12 路段生成 ${s12.length} 只敌人（含精英蚀魂幽火），逐只生命按公式核对`, m12 === 3.0 && s12.length === 3 && s12Ok, `m12=${m12} ${JSON.stringify(s12)}`);
    check('3.21 终章试炼 Lv.5 精英「蚀魂幽火」：基础 4 × 3.0 × 2.2 = 26.4 → 被硬上限夹到 24（数值不崩坏）', Boolean(elite12) && elite12.type === 'wisp' && elite12.hp === 24 && elite12.maxHp === 24 && 4 * 3.0 * Balance.ELITE.hpMul > Balance.MAX_ELITE_HP, JSON.stringify({ elite: elite12, raw: +(4 * 3.0 * Balance.ELITE.hpMul).toFixed(1) }));

    // 玩家侧 buff 上限
    await bootWithSave(page, saveForLevel('forest', { evo: 3, upgrades: { vitality: 9, dash: 9, breath: 9 } }));
    await startRun(page, 'forest');
    const cap = await snap(page);
    check('3.22 升级越界（9/9/9）被存档夹到 Lv.2：生命 7、吐息 4、冲刺冷却 0.67，均不超过 PLAYER_CAP；7 颗心 HUD 无空格', cap.maxHp === 7 && cap.hp === 7 && cap.mods.fireDamage === 4 && cap.mods.dashCooldown === 0.67 && cap.upgrades.vitality === 2 && cap.upgrades.dash === 2 && cap.upgrades.breath === 2 && cap.maxHp <= Balance.PLAYER_CAP.maxHpCap && cap.mods.fireDamage <= Balance.PLAYER_CAP.fireDamageCap && cap.mods.dashCooldown >= Balance.PLAYER_CAP.dashCooldownMin && (await page.locator('#hud-hearts .heart').count()) === 7 && (await page.locator('#hud-hearts .heart.empty').count()) === 0, JSON.stringify({ maxHp: cap.maxHp, mods: cap.mods, upgrades: cap.upgrades }));
    check('3.23 营地伙伴不提供战斗增益：满级进化 + 满级升级也只有 7 点生命上限，同伴 / 出战 / 弹幕均为空', cap.companions.length === 0 && cap.partyOwned.length === 0 && cap.companionBolts === 0 && cap.maxJumps === 2 && Object.keys(cap.companionTimer).length === 0, JSON.stringify({ maxHp: cap.maxHp, companions: cap.companions }));
  });

  // ================================================================ 4. 路段推进
  await step('4. 路段推进：52 段 / 88 敌 / 4 精英，踏入即激活不封锁、威胁等级递增、肃清奖励与进度落盘', async () => {
    const total = Journey.totalJourneySummary();
    const perLevel = Object.fromEntries(LEVEL_IDS.map((id) => [id, Journey.journeySummary(id)]));
    check('4.1 旅途编排：五关共 52 个路段（10/10/10/10/12）、88 只路段敌人、4 名精英、15 件纪念品、8 组归寂尖刺', total.segments === 52 && total.enemies === 88 && total.elites === 4 && total.souvenirs === 15 && total.spikes === 8 && JSON.stringify(LEVEL_IDS.map((id) => perLevel[id].segments)) === JSON.stringify([10, 10, 10, 10, 12]), JSON.stringify(total));
    check('4.2 每关都有 1 座伙伴营地和 3 件纪念品；只有终章有归寂尖刺（8 组）', LEVEL_IDS.every((id) => perLevel[id].camp === true && perLevel[id].souvenirs === 3) && LEVEL_IDS.filter((id) => perLevel[id].spikes > 0).join(',') === 'genesis' && perLevel.genesis.spikes === 8);
    // 路段数据合法性：首尾相接、威胁等级 1..5 单调不降、每条路段 0..3 只敌人、id 唯一
    const segProblems = [];
    for (const id of LEVEL_IDS) {
      const segs = Journey.getSegments(id);
      for (let i = 0; i < segs.length; i += 1) {
        const sg = segs[i];
        if (sg.id !== `${id}_s${i + 1}`) segProblems.push(`${sg.id} 序号`);
        if (!(sg.endX > sg.startX)) segProblems.push(`${sg.id} 区间`);
        if (i > 0 && sg.startX !== segs[i - 1].endX) segProblems.push(`${sg.id} 不衔接`);
        if (sg.tier < 1 || sg.tier > 5) segProblems.push(`${sg.id} tier=${sg.tier}`);
        if (i > 0 && sg.tier < segs[i - 1].tier) segProblems.push(`${sg.id} tier 下降`);
        if (!Array.isArray(sg.enemies) || sg.enemies.length > 3) segProblems.push(`${sg.id} 敌人数=${sg.enemies?.length}`);
        if (!sg.name) segProblems.push(`${sg.id} 缺名称`);
      }
    }
    check('4.3 路段结构合法：连续衔接、威胁等级 1→5 单调不降、每段至多 3 只敌人、全部有名称', segProblems.length === 0, segProblems.slice(0, 4).join('; '));

    await bootWithSave(page, saveForLevel('forest'));
    await startRun(page, 'forest');
    const s0 = await snap(page);
    const segs = Journey.getSegments('forest');
    check('4.4 不再有遭遇战封锁：arenas 为空、arenaActive=null、HUD 遭遇战徽章隐藏；仅第 1 路段已激活；其余 9 段敌人已提前站在场景里沉睡（dormant）', s0.arenas.length === 0 && s0.arenaActive === null && s0.segments.length === 10 && s0.segments[0].activated === true && s0.segments.slice(1).every((x) => !x.activated && x.spawned === true && x.dormant === x.total && x.total > 0) && s0.enemiesAlive.filter((e) => e.segmentId === 'forest_s1').length === segs[0].enemies.length && s0.enemiesAlive.filter((e) => e.segmentId === 'forest_s1').every((e) => !e.dormant) && (await page.evaluate(() => document.getElementById('hud-arena').classList.contains('hidden'))), JSON.stringify({ arenas: s0.arenas.length, active: s0.arenaActive, segs: s0.segments.filter((x) => x.activated).length, dormant: s0.segments.slice(1).map((x) => x.dormant) }));

    // 真实按键走入第 2 路段：不被封锁、不减速
    await tpSafe(page, segs[1].startX - 40);
    await page.waitForTimeout(70);
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(300);
    await page.keyboard.up('ArrowRight');
    await page.waitForTimeout(90);
    const s1 = await snap(page);
    const s2Alive = s1.enemiesAlive.filter((e) => e.segmentId === 'forest_s2');
    const hudSeg = await page.evaluate(() => {
      const el = document.getElementById('hud-segment');
      return { hidden: el.classList.contains('hidden'), text: document.getElementById('hud-segment-text').textContent, hot: el.classList.contains('is-hot'), cleared: el.classList.contains('is-cleared'), title: el.getAttribute('title') || '' };
    });
    check('4.5 按住 → 直接走进第 2 路段（x 越过边界，无封锁线 / 无停步）：路段 2 自动激活，原先沉睡的 2 只敌人被唤醒（dormant=false）迎战，后续路段仍在沉睡', s1.player.x > segs[1].startX + 10 && s1.segments[1].activated === true && s1.arenaActive === null && s2Alive.length === 2 && s2Alive.every((e) => e.segmentId === 'forest_s2' && e.dormant === false) && s1.segments[1].dormant === 0 && s1.segments[2].dormant === s1.segments[2].total && s1.segments[2].dormant > 0, `x=${s1.player.x.toFixed(1)} > ${segs[1].startX} / s2=${s2Alive.length} dormant=${s2Alive.filter((e) => e.dormant).length} / s3d=${s1.segments[2].dormant}`);
    check('4.6 第 2 路段敌人生命按路段 1 级倍率结算（×1.00）', segs[1].enemies.every((spec, i) => { const got = s2Alive.find((e) => e.id === `forest_s2_e${i + 1}`); return Boolean(got) && got.hp === Balance.scaleEnemyHp(spec.hp ?? 1, Balance.segmentHpMul('forest', 0, segs[1].tier), { elite: Boolean(spec.elite) }); }));
    check('4.7 HUD 路段 chip：显示「路段 2/10 · 萤火草坡 · ★☆☆☆☆ · 剩余 n」，带 is-hot（交战中）与说明 title（不封锁走位）', !hudSeg.hidden && hudSeg.text.includes('路段 2/10') && hudSeg.text.includes('萤火草坡') && hudSeg.text.includes('★☆☆☆☆') && hudSeg.text.includes('剩余') && hudSeg.hot === true && hudSeg.cleared === false && hudSeg.title.includes('不封锁走位'), `${hudSeg.text} / ${hudSeg.title.slice(0, 30)}`);

    // 清空第 2 路段 → 奖励金币与经验
    const preClear = await page.evaluate(() => { const g = window.__DINO__; g.debug.setHp(g.maxHp); return { coins: g.coins, xp: g.save.xp, xpGained: g.xpGained }; });
    const killed = await page.evaluate(() => {
      const g = window.__DINO__;
      const ids = g.level.enemies.filter((e) => e.alive && e.segmentId === 'forest_s2').map((e) => e.id);
      return ids.map((id) => [id, g.debug.hurtEnemy(id, 9999)]);
    });
    await waitFn(page, () => window.__DINO__.debug.snapshot().segments[1].cleared === true, null, 1600);
    await page.waitForTimeout(160);
    const postClear = await page.evaluate(() => {
      const g = window.__DINO__;
      g._syncRun();
      g.persist();
      const s = g.debug.snapshot();
      return { coins: s.coins, xp: s.xp, xpGained: s.xpGained, seg: s.segments[1], runDone: g.save.run.segmentsDone || [] };
    });
    check('4.8 击杀第 2 路段全部 2 只敌人 → 路段自动置为已肃清（cleared=true、alive=0）', killed.length === 2 && killed.every(([, ok]) => ok) && postClear.seg.cleared === true && postClear.seg.alive === 0, JSON.stringify(postClear.seg));
    const s2Tier = segs[1].tier;
    check(`4.9 肃清奖励：金币 ≥ +${Balance.segmentClearCoins(s2Tier)}（1 + 威胁 ${s2Tier}）、旅者经验恰好 +${2 * Meta.XP.kill + Balance.segmentClearXp(s2Tier)}（2 击杀 × ${Meta.XP.kill} + 肃清 ${Balance.segmentClearXp(s2Tier)}）`, postClear.coins >= preClear.coins + Balance.segmentClearCoins(s2Tier) && postClear.xp === preClear.xp + 2 * Meta.XP.kill + Balance.segmentClearXp(s2Tier) && postClear.xpGained - preClear.xpGained === 2 * Meta.XP.kill + Balance.segmentClearXp(s2Tier), JSON.stringify({ coins: [preClear.coins, postClear.coins], xp: [preClear.xp, postClear.xp] }));
    check('4.10 肃清进度写入进行中存档 run.segmentsDone（含 forest_s2）', postClear.runDone.includes('forest_s2'), JSON.stringify(postClear.runDone));

    // 清空后回到该路段：HUD 显示已肃清
    await tpSafe(page, segs[1].startX + 12);
    await page.waitForTimeout(160);
    const hudCleared = await page.evaluate(() => {
      const el = document.getElementById('hud-segment');
      return { text: document.getElementById('hud-segment-text').textContent, hot: el.classList.contains('is-hot'), cleared: el.classList.contains('is-cleared') };
    });
    check('4.11 已肃清路段 HUD：文案带「已肃清」、is-cleared 样式（不再 is-hot）', hudCleared.text.includes('路段 2/10') && hudCleared.text.includes('已肃清') && hudCleared.cleared === true && hudCleared.hot === false, hudCleared.text);

    // 继续向前走进剩余全部路段
    for (let i = 2; i < segs.length; i += 1) {
      await tpSafe(page, segs[i].startX + 12);
      await page.waitForTimeout(95);
    }
    const sEnd = await snap(page);
    const s10 = sEnd.enemiesAlive.filter((e) => e.segmentId === 'forest_s10');
    const spec10 = segs[9];
    const want10 = spec10.enemies.map((spec, i) => ({ id: `forest_s10_e${i + 1}`, hp: Balance.scaleEnemyHp(spec.hp ?? 1, Balance.segmentHpMul('forest', 0, spec10.tier), { elite: Boolean(spec.elite) }), elite: Boolean(spec.elite) }));
    check('4.12 依次踏入全部 10 个路段：全部激活、预生成的敌人全部苏醒（无沉睡残留），HUD 显示「路段 10/10」，全程无任何封锁', sEnd.segments.every((x) => x.activated && x.dormant === 0) && sEnd.enemiesAlive.every((e) => !e.dormant) && sEnd.segment.index === 10 && sEnd.segment.total === 10 && sEnd.segment.name === spec10.name && sEnd.arenaActive === null && sEnd.arenas.length === 0, JSON.stringify(sEnd.segment));
    check('4.13 深路段威胁更高：第 10 路段（威胁 5 级 ×1.16）含精英史莱姆，逐只生命 = 基础 × 1.16 × 精英 2.2（封顶 24）', s10.length === spec10.enemies.length && want10.every((w) => s10.some((x) => x.id === w.id && x.hp === w.hp && x.elite === w.elite)) && want10.some((w) => w.elite), JSON.stringify(s10.map((x) => [x.type, x.hp, x.elite])));
    check('4.14 路段威胁等级 1→5 递增（第 1 段 1 级、第 3 段 2 级、第 5 段 3 级、第 7 段 4 级、第 9/10 段 5 级）', segs[0].tier === 1 && segs[2].tier === 2 && segs[4].tier === 3 && segs[6].tier === 4 && segs[8].tier === 5 && segs[9].tier === 5, segs.map((x) => x.tier).join(','));
    await shot(page, '80-05-segments.png');
  });

  // ================================================================ 5. 伙伴营地
  await step('5. 伙伴营地：每关一座 220px 安全平台（无敌人 / 机关），站上台面靠近伙伴按 E 首次相遇（+15 经验）与日常闲聊', async () => {
    check('5.1 五关各有一处伙伴营地（forest / ice / volcano / sky / genesis），台面高度 404（天空 402），伙伴驻守其间', LEVEL_IDS.every((id) => { const c = Journey.getCamp(id); return Boolean(c) && c.id === `camp_${id}` && c.w === 240 && c.y === (id === 'sky' ? 402 : 404) && Journey.CAMPS[id].partnerId === c.partnerId; }) && Journey.CAMP_SAFE_RADIUS === 220 && Balance.CAMP_TALK_RANGE === 74);
    check('5.2 五座营地的首次相遇 / 日常闲聊对话均存在（meet_* 与 camp_*，70 段对话中全部登记）', LEVEL_IDS.every((id) => { const c = Journey.getCamp(id); return ALL_DIALOGUE_IDS.includes(c.first) && ALL_DIALOGUE_IDS.includes(c.repeat); }) && new Set(Journey.SOUVENIRS.map((s) => s.id)).size === 15);
    // 安全半径：每关的初始敌人（微调后）+ 全部路段敌人，到伙伴的威胁距离均 ≥ 220
    for (const id of LEVEL_IDS) {
      const camp = Journey.getCamp(id);
      const st = TWEAKED[id];
      const bad = [];
      for (const e of st.enemies) {
        if (e.id === 'boss' || e.type === 'boss') continue;
        if (Journey.enemyReachDistance(e, camp.partnerX) < Journey.CAMP_SAFE_RADIUS) bad.push(e.id);
      }
      for (const sg of Journey.getSegments(id)) {
        sg.enemies.forEach((sp, i) => {
          if (Journey.enemyReachDistance(sp, camp.partnerX) < Journey.CAMP_SAFE_RADIUS) bad.push(`${sg.id}_e${i + 1}`);
        });
      }
      check(`5.3 [${id}] 营地安全半径 220px 内没有任何敌人（关卡初始敌人 + 全部路段敌人）`, bad.length === 0, bad.slice(0, 5).join(','));
      // 机关 / 冰块 / 冰锥 / 雪球与装饰平台检查
      const near = (x, pad = 60) => x > camp.x - pad && x < camp.x + camp.w + pad;
      const hazardKeys = ['hazards', 'vents', 'eruptions', 'skyBolts', 'cyclones', 'updrafts'];
      const hazardBad = [];
      for (const key of hazardKeys) {
        for (const it of st[key] || []) {
          const x = it.x ?? it.cx ?? it.minX;
          const x2 = it.maxX ?? x;
          if (near(x) || near(x2)) hazardBad.push(`${key}:${it.id || it.type}`);
        }
      }
      for (const ic of st.icicles || []) {
        const cx = ic.x + (ic.w || 0) / 2;
        if (cx > camp.x - 70 && cx < camp.x + camp.w + 70) hazardBad.push(`icicle:${ic.id}`);
      }
      for (const s of st.solids || []) {
        if (s.kind !== 'ground' && s.x + s.w > camp.x - 40 && s.x < camp.x + camp.w + 40) hazardBad.push(`solid:${s.id}`);
      }
      const snowball = (st.movers || []).find((m) => m.id === 'snowball_1');
      if (snowball && snowball.minX < camp.x + camp.w + 60) hazardBad.push(`snowball:minX=${snowball.minX}`);
      check(`5.4 [${id}] 营地周围没有机关 / 冰锥 / 冰墙 / 落石 / 雪球巡逻（安全半径内只剩营地台面）`, hazardBad.length === 0, hazardBad.slice(0, 5).join(','));

      // 真实运行时：营地台面存在于关卡平台，且安全区内没有存活的敌人
      await bootWithSave(page, saveForLevel(id));
      await startRun(page, id);
      const safeLive = await page.evaluate((campId) => {
        const g = window.__DINO__;
        const c = g.camp;
        const bad = [];
        for (const e of g.level.enemies) {
          if (!e.alive || e.id === 'boss' || e.type === 'boss') continue;
          const dx = Math.abs(e.centerX - c.partnerX);
          if (dx < 220) bad.push(`${e.id}@${Math.round(e.centerX)}`);
        }
        const plat = g.level.platforms.find((p) => p.id === `${campId}_deck`);
        return { bad, hasDeck: Boolean(plat), platCamp: Boolean(plat && plat.camp), campNear: g.camp.near, enemyProjectiles: g.enemyProjectiles.length };
      }, Journey.getCamp(id).id);
      check(`5.5 [${id}] 运行时营地为安全区：220px 内存活敌人 0 只、无营地平台被覆盖，开局未站上营地（near=false）`, safeLive.hasDeck && safeLive.platCamp && safeLive.bad.length === 0 && safeLive.campNear === false && safeLive.enemyProjectiles === 0, JSON.stringify(safeLive));
    }

    // 营地交互（森林）：站上台面 → 按 E 首次相遇 → 再按 E 推进 → X 跳过 → 再按 E 闲聊 → 见闻让位
    await bootWithSave(page, saveForLevel('forest'));
    await startRun(page, 'forest');
    await clearMobs(page);
    const camp = await page.evaluate(() => window.__DINO__.debug.snapshot().camp);
    // 地面靠近伙伴不算在营地
    await tpSafe(page, camp.partnerX - 13);
    await page.waitForTimeout(200);
    const ground = await page.evaluate(() => {
      const g = window.__DINO__;
      return { near: g.debug.snapshot().camp.near, hudHidden: document.getElementById('hud-camp').classList.contains('hidden'), btnHidden: document.getElementById('btn-camp-talk').classList.contains('hidden'), talk: g.debug.talkPartner() };
    });
    check('5.6 站在地面（营地平台下方）靠近伙伴不算在营地：near=false、HUD 不提示、交谈返回 false、触屏按钮隐藏', ground.near === false && ground.hudHidden === true && ground.btnHidden === true && ground.talk === false, JSON.stringify(ground));

    // 区域见闻播放中（非阻塞）跳上营地并按 E：见闻让位，直接开始首次相遇
    const loreOk = await page.evaluate(() => window.__DINO__.debug.startDialog('lore_forest_mushroom'));
    await page.waitForTimeout(130);
    const loreState = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { d: s.dialog?.id, phase: s.dialogPhase }; });
    await tp(page, camp.partnerX - 13, camp.y - 42);
    await page.waitForTimeout(240);
    const deck = await page.evaluate(() => {
      const g = window.__DINO__;
      const s = g.debug.snapshot();
      return { near: s.camp.near, onGround: s.player.onGround, y: s.player.y, hudHidden: document.getElementById('hud-camp').classList.contains('hidden'), hudText: document.getElementById('hud-camp-text').textContent, dialogBefore: s.dialog?.id || null };
    });
    check('5.7 跳上营地平台站到伙伴身旁：near=true、角色被台面托住（y=362 / bottom=404）、HUD 提示「营地 · 按 E 和苔苔打招呼」', deck.near === true && deck.onGround === true && Math.abs(deck.y - (camp.y - 42)) < 1 && deck.hudHidden === false && deck.hudText === '营地 · 按 E 和苔苔打招呼', JSON.stringify(deck));
    const xpBeforeE = (await snap(page)).xp;
    await page.keyboard.press('e');
    await page.waitForTimeout(300);
    const e1 = await page.evaluate(() => {
      const g = window.__DINO__;
      const s = g.debug.snapshot();
      return { d: s.dialog, queued: s.dialogQueued, phase: s.dialogPhase, xp: s.xp, comp: s.companionOwned, met: s.camp.met, skipVisible: !document.getElementById('dialog-skip').classList.contains('hidden'), skipText: document.getElementById('dialog-skip').textContent.replace(/\s+/g, ' ').trim(), hudText: document.getElementById('hud-camp-text').textContent, dialogHidden: document.getElementById('dialog').classList.contains('hidden') };
    });
    check('5.8 区域见闻播放中按 E：见闻让位，直接开始营地首次相遇对话 meet_forest（伙伴对话 + 对话阶段 + 跳过按钮可见）', loreOk === true && loreState.d === 'lore_forest_mushroom' && loreState.phase === false && e1.d?.id === 'meet_forest' && e1.d.category === 'companion' && e1.d.total >= 3 && e1.phase === true && e1.dialogHidden === false && e1.skipVisible && e1.skipText.includes('X'), JSON.stringify({ lore: loreState, d: e1.d?.id, phase: e1.phase }));
    check(`5.9 首次相遇奖励：旅者经验 +${Meta.XP.firstMeeting}、苔苔加入已相遇列表（写入存档）、camp.met=true、HUD 改为「按 E 与苔苔交谈」`, e1.xp === xpBeforeE + Meta.XP.firstMeeting && e1.comp.includes('moss') && e1.met === true && e1.hudText === '营地 · 按 E 与苔苔交谈' && (await readSave(page)).companions.includes('moss'), JSON.stringify({ xp: [xpBeforeE, e1.xp], comp: e1.comp, hud: e1.hudText }));
    await shot(page, '80-06-camp.png');
    await page.keyboard.press('e');
    await page.waitForTimeout(260);
    const e2 = await snap(page);
    check('5.10 相遇对话播放中再按 E：推进到下一句（index 0 → 1），对话仍在播放', e2.dialog?.id === 'meet_forest' && e2.dialog.index === 1 && e2.dialogPhase === true, JSON.stringify({ i: e2.dialog?.index, id: e2.dialog?.id }));
    await page.keyboard.press('x');
    await page.waitForTimeout(240);
    const eSkip = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { d: s.dialog, q: s.dialogQueued, phase: s.dialogPhase, skipHidden: document.getElementById('dialog-skip').classList.contains('hidden'), dialogHidden: document.getElementById('dialog').classList.contains('hidden') }; });
    check('5.11 营地对话中按 X 跳过：对话清空、恢复战斗与移动、跳过按钮隐藏', eSkip.d === null && eSkip.q.length === 0 && eSkip.phase === false && eSkip.skipHidden && eSkip.dialogHidden, JSON.stringify(eSkip));
    await page.keyboard.press('e');
    await page.waitForTimeout(300);
    const rep = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { id: s.dialog?.id, phase: s.dialogPhase, skipVisible: !document.getElementById('dialog-skip').classList.contains('hidden') }; });
    check('5.12 再次按 E：进入可重复的日常闲聊 camp_forest（+ 对话阶段 + 跳过按钮）', rep.id === 'camp_forest' && rep.phase === true && rep.skipVisible, JSON.stringify(rep));
    await page.keyboard.press('x');
    await page.waitForTimeout(220);
    // 再次触发见闻：E 依然优先与伙伴交谈
    await page.evaluate(() => window.__DINO__.debug.startDialog('lore_forest_mushroom'));
    await page.waitForTimeout(140);
    await page.keyboard.press('e');
    await page.waitForTimeout(300);
    const eAgain = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { id: s.dialog?.id, phase: s.dialogPhase }; });
    check('5.13 见闻播放中按 E 仍然直接进入伙伴闲聊（不会只把见闻翻页）', eAgain.id === 'camp_forest' && eAgain.phase === true, JSON.stringify(eAgain));
    await page.keyboard.press('x');
    await page.waitForTimeout(220);
    // 离开营地平台
    await tpSafe(page, camp.x - 80);
    await page.waitForTimeout(200);
    const offDeck = await page.evaluate(() => ({ near: window.__DINO__.debug.snapshot().camp.near, hudHidden: document.getElementById('hud-camp').classList.contains('hidden') }));
    check('5.14 离开营地平台：near=false、HUD 营地提示隐藏', offDeck.near === false && offDeck.hudHidden === true, JSON.stringify(offDeck));

    // 9.1「心火」：火山关营地 / 焰焰挪到熔岩巨龙前面；与营地伙伴互动后本关获得其营地祝福
    const vCampDef = Journey.getCamp('volcano');
    const vTweak = TWEAKED.volcano;
    const vBossDef = vTweak.enemies.find((e) => e.id === 'boss');
    const vCpDef = vTweak.checkpoints.find((c) => c.id === 'cp_3');
    const vRock8Def = (vTweak.icicles || []).find((r) => r.id === 'rock_8');
    const vRock8X = vRock8Def ? vRock8Def.x + (vRock8Def.w || 0) / 2 : NaN;
    check('5.15 9.1 火山关顺序调整（数值）：营地 4400–4640 / 焰焰 4520 位于熔岩巨龙（x=4950, minX=4780）之前；第三检查点 4400 与落石 rock_8 5020 随迁，营地祝福开启', vCampDef.x === 4400 && vCampDef.w === 240 && vCampDef.partnerX === 4520 && vCampDef.x + vCampDef.w < vBossDef.minX && vBossDef.x === 4950 && vBossDef.minX === 4780 && vBossDef.maxX === 5100 && vCpDef && vCpDef.x === 4400 && vRock8X === 5020 && Balance.CAMP_BLESSING === true && Balance.PARTNER_CAMP_ONLY === true, JSON.stringify({ camp: vCampDef.x, partnerX: vCampDef.partnerX, boss: [vBossDef.x, vBossDef.minX, vBossDef.maxX], cp3: vCpDef && vCpDef.x, rock8: vRock8X }));

    await bootWithSave(page, saveForLevel('volcano'));
    await startRun(page, 'volcano');
    const vLayout = await page.evaluate(() => {
      const g = window.__DINO__;
      const boss = g.level.enemies.find((e) => e.id === 'boss');
      const cp3 = g.level.checkpoints.find((c) => c.id === 'cp_3');
      const rock8 = g.level.icicles.find((r) => r.id === 'rock_8');
      return {
        camp: g.camp ? { x: g.camp.x, w: g.camp.w, partnerX: g.camp.partnerX } : null,
        boss: boss ? { x: boss.x, minX: boss.minX, maxX: boss.maxX, state: boss.state } : null,
        trigger: g.level.bossTriggerX,
        barrier: g.level.barrier?.x,
        cp3: cp3 ? cp3.x : null,
        rock8: rock8 ? Math.round(rock8.x + rock8.w / 2) : null,
        bossAwake: g.debug.snapshot().bossAwake,
      };
    });
    check('5.16 运行时火山关布局：焰焰营地（4400 / 伙伴 4520）在沉睡巨龙（x=4950, 4780–5100）前面，触发线 4720、屏障 5260、检查点 3 = 4400、落石 rock_8 = 5020', vLayout.camp && vLayout.camp.x === 4400 && vLayout.camp.partnerX === 4520 && vLayout.boss && vLayout.boss.x === 4950 && vLayout.boss.minX === 4780 && vLayout.boss.maxX === 5100 && vLayout.boss.state === 'sleep' && vLayout.trigger === 4720 && vLayout.barrier === 5260 && vLayout.cp3 === 4400 && vLayout.rock8 === 5020 && vLayout.bossAwake === false, JSON.stringify(vLayout));

    // 走过营地（4400–4640）后巨龙仍在沉睡；跨过 4720 触发线才唤醒
    await tpSafe(page, 4660);
    await page.waitForTimeout(280);
    const vPreWake = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { x: s.player.x, bossAwake: s.bossAwake, bossState: s.bossState, dialog: s.dialog?.id || null }; });
    await tpSafe(page, 4740);
    await page.waitForTimeout(320);
    const vWake = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { x: s.player.x, bossAwake: s.bossAwake, bossState: s.bossState, dialog: s.dialog?.id || null, phase: s.dialogPhase }; });
    check('5.16b 走过营地（4660）巨龙仍在沉睡；跨过 4720 触发线（4740）才唤醒熔岩巨龙并播放 boss_lava_intro（先见焰焰、后战巨龙）', vPreWake.bossAwake === false && vPreWake.bossState === 'sleep' && vPreWake.dialog !== 'boss_lava_intro' && vWake.bossAwake === true && vWake.bossState === 'active' && vWake.dialog === 'boss_lava_intro' && vWake.phase === true, JSON.stringify({ pre: vPreWake, wake: vWake }));

    // 营地祝福：新开一局火山关，与焰焰互动前没有祝福
    await bootWithSave(page, saveForLevel('volcano'));
    await startRun(page, 'volcano');
    const vBefore = await page.evaluate(() => {
      const g = window.__DINO__; const s = g.debug.snapshot();
      return { campBuff: s.campBuff, blessing: s.blessing, hidden: document.getElementById('hud-blessing').classList.contains('hidden'), companions: s.companions.length, timers: Object.keys(s.companionTimer).length, maxJumps: s.maxJumps };
    });
    check('5.17 与营地伙伴互动前没有营地祝福：campBuff / blessing 为空、#hud-blessing 隐藏、无出战伙伴与助力计时、二段跳上限 2', vBefore.campBuff === null && vBefore.blessing === null && vBefore.hidden === true && vBefore.companions === 0 && vBefore.timers === 0 && vBefore.maxJumps === 2, JSON.stringify(vBefore));

    const vCampRt = await page.evaluate(() => window.__DINO__.debug.snapshot().camp);
    await tp(page, vCampRt.partnerX - 13, vCampRt.y - 42);
    await page.waitForTimeout(260);
    const vNear = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { near: s.camp.near, hudCamp: document.getElementById('hud-camp-text').textContent }; });
    const xpBeforeV = (await snap(page)).xp;
    await page.keyboard.press('e');
    await page.waitForTimeout(340);
    const vAfter = await page.evaluate(() => {
      const g = window.__DINO__; const s = g.debug.snapshot();
      const hb = document.getElementById('hud-blessing');
      return { dialog: s.dialog?.id, phase: s.dialogPhase, met: s.camp.met, campBuff: s.campBuff, blessing: s.blessing, hidden: hb.classList.contains('hidden'), text: document.getElementById('hud-blessing-text').textContent, title: hb.title, toast: document.getElementById('toast').textContent, companions: s.companions.length, timers: s.companionTimer, xp: s.xp, runBuff: g.save.run?.campBuff, maxJumps: s.maxJumps };
    });
    check(`5.18 与焰焰首次互动（E）即获本关营地祝福：campBuff=ember、余烬援护（bolt · 冷却 10s · 初始 0.8s 待发）、HUD 显示「余烬援护 · 焰焰」、toast 提示、经验 +${Meta.XP.firstMeeting} 并写入进行中存档；伙伴仍不出战 / 不入队`, vNear.near === true && vNear.hudCamp.includes('焰焰') && vAfter.dialog === 'meet_volcano' && vAfter.phase === true && vAfter.met === true && vAfter.campBuff === 'ember' && vAfter.blessing && vAfter.blessing.partnerId === 'ember' && vAfter.blessing.partnerName === '焰焰' && vAfter.blessing.key === 'bolt' && vAfter.blessing.name === '余烬援护' && vAfter.blessing.cooldown === 10 && Math.abs(vAfter.blessing.left - 0.8) < 0.06 && vAfter.hidden === false && vAfter.text === '余烬援护 · 焰焰' && vAfter.title.includes('营地祝福') && vAfter.title.includes('余烬援护') && vAfter.toast.includes('营地祝福') && vAfter.toast.includes('余烬援护') && vAfter.companions === 0 && vAfter.timers.ember !== undefined && vAfter.xp === xpBeforeV + Meta.XP.firstMeeting && vAfter.runBuff === 'ember' && vAfter.maxJumps === 2, JSON.stringify({ ...vAfter, xpBefore: xpBeforeV }));

    await page.keyboard.press('x');
    await page.waitForTimeout(260);
    const vBolt = await page.evaluate(() => {
      const g = window.__DINO__;
      g.debug.spawnEnemy({ id: 'probe_slime', type: 'slime', x: 4700, y: 438, minX: 4680, maxX: 4720, speed: 30, hp: 3, drop: 0 });
      g.debug.setCompanionTimer('ember', 0);
      g.debug.companionTick(0.12);
      const s = g.debug.snapshot();
      return { dialog: s.dialog, phase: s.dialogPhase, state: s.state, bolts: s.companionBolts, timer: s.companionTimer.ember };
    });
    await waitFn(page, () => { const g = window.__DINO__; const e = g.level.enemies.find((x) => x.id === 'probe_slime'); return Boolean(e && e.hp === 2); }, null, 1800).catch(() => {});
    const vHit = await page.evaluate(() => { const g = window.__DINO__; const s = g.debug.snapshot(); const e = g.level.enemies.find((x) => x.id === 'probe_slime'); return { hp: e ? e.hp : null, bolts: s.companionBolts, timer: s.companionTimer.ember }; });
    check('5.19 营地祝福实战生效：余烬援护冷却归零后自动向最近的敌人射出 1 枚余烬弹（bolts=1），命中造成 1 点伤害（3 → 2）并进入下一轮冷却', vBolt.phase === false && vBolt.bolts === 1 && vBolt.timer <= 9.94 && vHit.hp === 2 && vHit.bolts === 0 && vHit.timer > 9 && vHit.timer < 10, JSON.stringify({ fire: vBolt, hit: vHit }));
    await page.evaluate(() => window.__DINO__.debug.removeEnemy('probe_slime'));

    // 营地祝福只在本关有效：回首页清空，重新进入火山关为全新一局
    await page.click('#btn-pause');
    await waitFn(page, () => window.__DINO__.state === 'paused', null, 1200);
    await page.waitForSelector('#overlay-pause', { state: 'visible' });
    await page.click('#btn-pause-home');
    await waitFn(page, () => window.__DINO__.state === 'menu', null, 1800);
    const vHome = await page.evaluate(() => { const g = window.__DINO__; return { state: g.state, campBuff: g.campBuff }; });
    await startRun(page, 'volcano');
    const vFresh = await page.evaluate(() => { const g = window.__DINO__; const s = g.debug.snapshot(); return { campBuff: s.campBuff, blessing: s.blessing, hidden: document.getElementById('hud-blessing').classList.contains('hidden'), timers: Object.keys(s.companionTimer).length, met: s.camp.met }; });
    check('5.20 营地祝福只在本关有效：回首页即清空（campBuff=null）；重新进入火山关是新一局，祝福不跨局残留（campBuff / blessing 为空、HUD 隐藏、无助力计时；已相遇记录保留）', vHome.state === 'menu' && vHome.campBuff === null && vFresh.campBuff === null && vFresh.blessing === null && vFresh.hidden === true && vFresh.timers === 0 && vFresh.met === true, JSON.stringify({ home: vHome, fresh: vFresh }));
  });

  // ================================================================ 6. 剧情对话与跳过剧情
  await step('6. 剧情对话与跳过：对话阶段冻结战斗与计时、X / 触屏「跳过剧情」按钮跳过当前与排队剧情、开场动画 X 跳过', async () => {
    const dlgList = listDialogues();
    check('6.1 对话库 70 段全部带标题 / 分类 / 台词，守护者三段故事（初醒 / 执念 / 和解）与三位终章守护者齐备', dlgList.length === ALL_DIALOGUE_IDS.length && dlgList.every((d) => d.id && d.title && Array.isArray(d.lines) && d.lines.length > 0) && ['boss_shade_intro', 'boss_shade_outro', 'boss_eclipse_intro', 'boss_eclipse_outro', 'boss_eon_intro', 'boss_eon_phase2', 'boss_eon_outro'].every((id) => ALL_DIALOGUE_IDS.includes(id)), `${dlgList.length} 段`);

    await bootWithSave(page, saveForLevel('ice'));
    await startRun(page, 'ice', { skip: false });
    await page.waitForTimeout(160);
    const inDlg = await page.evaluate(() => {
      const g = window.__DINO__;
      const s = g.debug.snapshot();
      const dlg = document.getElementById('dialog');
      const skip = document.getElementById('dialog-skip');
      return { d: s.dialog?.id, cat: s.dialog?.category, phase: s.dialogPhase, dlgVisible: !dlg.classList.contains('hidden'), skipVisible: !skip.classList.contains('hidden'), skipText: skip.textContent.replace(/\s+/g, ' ').trim(), skipKbd: document.querySelector('#dialog-skip kbd')?.textContent || '', text: document.getElementById('dialog-text').textContent, enemies: s.enemiesAlive.map((e) => [e.id, e.x, e.y, e.hp]), time: s.time, hp: s.hp };
    });
    check('6.2 进入冰雪洞穴自动播放世界旁白 world_ice：对话框与「跳过剧情 X」按钮同时可见（明确按键提示）', inDlg.d === 'world_ice' && inDlg.phase === true && inDlg.dlgVisible && inDlg.skipVisible && inDlg.skipText.includes('跳过剧情') && inDlg.skipText.includes('X') && inDlg.skipKbd === 'X' && inDlg.text.length > 6, JSON.stringify({ d: inDlg.d, skip: inDlg.skipText, kbd: inDlg.skipKbd }));
    await page.waitForTimeout(460);
    const inDlgB = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { phase: s.dialogPhase, time: s.time, hp: s.hp, enemies: s.enemiesAlive.map((e) => [e.id, e.x, e.y, e.hp]) }; });
    check('6.3 对话阶段冻结战斗与计时：Δt≈0、敌人坐标 / 生命不变、玩家不掉血', inDlgB.phase === true && Math.abs(inDlgB.time - inDlg.time) < 0.02 && JSON.stringify(inDlgB.enemies) === JSON.stringify(inDlg.enemies) && inDlgB.hp === inDlg.hp, `Δt=${(inDlgB.time - inDlg.time).toFixed(3)}`);
    // 点击触屏/鼠标「跳过剧情 X」按钮
    await page.click('#dialog-skip');
    await page.waitForTimeout(260);
    const afterSkipBtn = await page.evaluate(() => { const g = window.__DINO__; const s = g.debug.snapshot(); return { d: s.dialog, q: s.dialogQueued, phase: s.dialogPhase, skipHidden: document.getElementById('dialog-skip').classList.contains('hidden'), dlgHidden: document.getElementById('dialog').classList.contains('hidden'), t0: s.time }; });
    await page.waitForTimeout(280);
    const tLater = (await snap(page)).time;
    check('6.4 点击「跳过剧情 X」按钮：当前及排队中的剧情对话一次性跳过、对话阶段结束、计时恢复推进', afterSkipBtn.d === null && afterSkipBtn.q.length === 0 && afterSkipBtn.phase === false && afterSkipBtn.skipHidden && afterSkipBtn.dlgHidden && tLater > afterSkipBtn.t0 + 0.14, JSON.stringify({ d: afterSkipBtn.d, phase: afterSkipBtn.phase, dt: +(tLater - afterSkipBtn.t0).toFixed(2) }));

    // 排队多段剧情：startDialog 连续入队两段 → X 一次全部清空
    const queued = await page.evaluate(() => {
      const g = window.__DINO__;
      const a = g.debug.startDialog('boss_frost_intro');
      const b = g.debug.startDialog('boss_frost_outro');
      return { a, b };
    });
    await page.waitForTimeout(200);
    const qState = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { d: s.dialog?.id, q: s.dialogQueued, phase: s.dialogPhase, skipVisible: !document.getElementById('dialog-skip').classList.contains('hidden') }; });
    await blur(page);
    await page.keyboard.press('x');
    await page.waitForTimeout(240);
    const qAfter = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { d: s.dialog, q: s.dialogQueued, phase: s.dialogPhase }; });
    check('6.5 连续入队 2 段剧情（frost 初醒 + 和解）：第一段开播、第二段排队；按一次 X 两段全部跳过、对话阶段解除', queued.a === true && queued.b === true && qState.d === 'boss_frost_intro' && qState.q.includes('boss_frost_outro') && qState.phase === true && qState.skipVisible && qAfter.d === null && qAfter.q.length === 0 && qAfter.phase === false, JSON.stringify({ before: qState, after: qAfter }));
    // X 也可以跳过单段伙伴对话
    await page.evaluate(() => window.__DINO__.debug.startDialog('meet_ice'));
    await page.waitForTimeout(200);
    const single = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { d: s.dialog?.id, phase: s.dialogPhase }; });
    await blur(page);
    await page.keyboard.press('x');
    await page.waitForTimeout(220);
    const singleAfter = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { d: s.dialog, q: s.dialogQueued, phase: s.dialogPhase }; });
    check('6.6 单段伙伴对话 meet_ice 播放中按 X 同样立即跳过并恢复战斗', single.d === 'meet_ice' && single.phase === true && singleAfter.d === null && singleAfter.q.length === 0 && singleAfter.phase === false, JSON.stringify({ single, singleAfter }));
    // 没有剧情时按 X 不会出错 / 不改变状态
    await page.keyboard.press('x');
    await page.waitForTimeout(140);
    const idleX = await page.evaluate(() => { const g = window.__DINO__; return { state: g.state, phase: g.isDialoguePhase(), d: g.debug.snapshot().dialog }; });
    check('6.7 没有剧情时按 X 安全无副作用（仍在游玩、非对话阶段）', idleX.state === 'playing' && idleX.phase === false && idleX.d === null, JSON.stringify(idleX));
    // 8.0：剧情对话阶段掉进深坑——照常回到检查点，但不扣生命、不打断对话（与 damagePlayer 同口径）
    await page.evaluate(() => { const g = window.__DINO__; g.debug.setHp(4); g.debug.startDialog('boss_frost_intro'); });
    await page.waitForTimeout(180);
    const pit0 = await page.evaluate(() => { const g = window.__DINO__; return { hp: g.hp, x: Math.round(g.dino.x), phase: g.isDialoguePhase(), d: g.dialog?.active?.id || null }; });
    await page.evaluate(() => { const g = window.__DINO__; g.dino.x = 200; g.dino.y = 700; g.dino.vy = 300; g.dino.onGround = false; });
    await page.waitForTimeout(280);
    const pit1 = await page.evaluate(() => { const g = window.__DINO__; return { hp: g.hp, x: Math.round(g.dino.x), y: Math.round(g.dino.y), phase: g.isDialoguePhase(), d: g.dialog?.active?.id || null, toast: document.getElementById('toast').textContent, state: g.state }; });
    check('6.8 剧情对话阶段掉进深坑：照常回到检查点，但不扣生命（HP 4 → 4）、不打断对话、不触发失败', pit0.phase === true && pit0.d === 'boss_frost_intro' && pit0.hp === 4 && pit1.hp === 4 && pit1.phase === true && pit1.d === 'boss_frost_intro' && pit1.state === 'playing' && pit1.y < 468 && pit1.toast.includes('已回到最近的检查点'), JSON.stringify({ hp: [pit0.hp, pit1.hp], x: [pit0.x, pit1.x], y: pit1.y, d: pit1.d, toast: pit1.toast }));
    await blur(page);
    await page.keyboard.press('x');
    await page.waitForTimeout(200);
  });

  // ================================================================ 7. 纪念品与旅者经验
  await step('7. 纪念品与旅者经验：15 件纪念品拾取收录（+20 经验 / 8 件与全收集徽章）、旅者等级曲线（Lv.1~30）与升级表现', async () => {
    // --- 源码级：经验规则
    check('7.1 经验规则：击杀 6 / 精英 14 / 守护者 26 / 纪念品 20 / 首次相遇 15 / 通关 40 + 每星 18 + 首通 30', Meta.XP.kill === 6 && Meta.XP.eliteKill === 14 && Meta.XP.bossTier === 26 && Meta.XP.souvenir === 20 && Meta.XP.firstMeeting === 15 && Meta.XP.clearBase === 40 && Meta.XP.clearPerStar === 18 && Meta.XP.firstClear === 30, JSON.stringify(Meta.XP));
    check('7.2 旅者等级曲线：xpForLevel(1..6) = 0 / 60 / 180 / 360 / 600 / 900，严格单调递增，最高 Lv.30', JSON.stringify([1, 2, 3, 4, 5, 6].map((n) => Meta.xpForLevel(n))) === JSON.stringify([0, 60, 180, 360, 600, 900]) && [1, 2, 3, 4, 5, 6, 7].every((n) => Meta.xpForLevel(n + 1) > Meta.xpForLevel(n)) && Meta.MAX_PROFILE_LEVEL === 30, JSON.stringify([1, 2, 3, 4, 5, 6].map((n) => Meta.xpForLevel(n))));
    const p0 = Meta.profileInfo(0);
    const p59 = Meta.profileInfo(59);
    const p60 = Meta.profileInfo(60);
    const p179 = Meta.profileInfo(179);
    const p180 = Meta.profileInfo(180);
    const pMax = Meta.profileInfo(999999);
    const titles = [1, 3, 6, 10, 15, 20, 26].map((lv) => Meta.titleForLevel(lv).title);
    check('7.3 profileInfo：0 经验 Lv.1 初行旅者 0/60；59 经验仍 Lv.1（进度 0.983）；60 经验 Lv.2 0/120；180 经验 Lv.3 林间旅人；溢出经验封顶 Lv.30 满级', p0.level === 1 && p0.title === '初行旅者' && p0.cur === 0 && p0.need === 60 && p0.progress === 0 && p59.level === 1 && p59.cur === 59 && Math.abs(p59.progress - 59 / 60) < 1e-6 && p60.level === 2 && p60.cur === 0 && p60.need === 120 && p179.level === 2 && p180.level === 3 && p180.title === '林间旅人' && pMax.level === 30 && pMax.maxed === true && pMax.progress === 1, JSON.stringify({ p0, p60, p180 }));
    check('7.4 称号阶梯：Lv.1 初行旅者 → Lv.3 林间旅人 → Lv.6 四力行者 → Lv.10 归途守望 → Lv.15 星辉旅者 → Lv.20 源核贤者 → Lv.26 传奇旅者', JSON.stringify(titles) === JSON.stringify(['初行旅者', '林间旅人', '四力行者', '归途守望', '星辉旅者', '源核贤者', '传奇旅者']), JSON.stringify(titles));
    const add = { xp: 0 };
    const r1 = Meta.addXp(add, 59);
    const r2 = Meta.addXp(add, 1);
    const rNeg = Meta.addXp(add, -50);
    check('7.5 addXp：+59 不升级（Lv.1）、+1 升到 Lv.2（leveledUp=true，累计 60）、负数 / 0 不加经验', r1.level === 1 && r1.leveledUp === false && r2.xp === 60 && r2.level === 2 && r2.prevLevel === 1 && r2.leveledUp === true && rNeg.gain === 0 && add.xp === 60, JSON.stringify({ r1, r2, rNeg }));

    // --- 拾取纪念品（森林 3 件）
    await bootWithSave(page, saveForLevel('forest'));
    await startRun(page, 'forest');
    // 9.0：只清掉已清醒的敌人（基础敌人 + s1），后续路段沉睡的敌人留在原地；
    // 否则清空整关后传送到纪念品途中会顺带结算多个路段的肃清经验，干扰「首次收录 +20」的精确断言
    await page.evaluate(() => {
      const g = window.__DINO__;
      for (const e of g.level.enemies) {
        if (e.alive && !e.dormant && e.id !== 'boss' && e.type !== 'boss') g.debug.hurtEnemy(e.id, 9999);
      }
    });
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      const g = window.__DINO__;
      if (g.dino) {
        g.debug.setHp(g.maxHp);
        g.dino.invulnTimer = Math.max(g.dino.invulnTimer || 0, 1.5);
      }
    });
    const s0 = await snap(page);
    const forestSouv = Journey.SOUVENIRS.filter((s) => s.levelId === 'forest');
    check('7.6 森林 3 件纪念品（苔藓琥珀 / 林间明信片 / 巨像徽记）生成在关卡里，初始 0 件已收录，HUD 显示 0/15', s0.souvenirs.length === 3 && s0.souvenirs.map((x) => x.id).join(',') === forestSouv.map((x) => x.id).join(',') && s0.souvenirs.every((x) => !x.taken) && s0.souvenirsOwned.length === 0 && (await text(page, '#hud-souvenir-count')) === '0/15', JSON.stringify(s0.souvenirs.map((x) => x.id)));
    const target = forestSouv[0];
    const xpBeforePick = (await snap(page)).xp;
    // 记录 toast 调用：传送会同时点亮检查点，后到的检查点提示会覆盖屏幕上的 toast，这里以调用记录为准
    await page.evaluate(() => {
      const ui = window.__DINO__.ui;
      window.__toastLog = [];
      if (ui && !ui.__toastWrapped) {
        const orig = ui.toast.bind(ui);
        ui.toast = (text, type, dur) => {
          window.__toastLog.push(String(text));
          return orig(text, type, dur);
        };
        ui.__toastWrapped = true;
      }
    });
    await tpSafe(page, target.x - 13, target.y - 21);
    await waitFn(page, (id) => { const s = window.__DINO__.debug.snapshot(); return s.souvenirs.some((x) => x.id === id && x.taken); }, target.id, 1200).catch(() => {});
    await page.waitForTimeout(220);
    const pick = await page.evaluate(() => { const g = window.__DINO__; const s = g.debug.snapshot(); return { xp: s.xp, owned: s.souvenirsOwned, taken: s.souvenirs.filter((x) => x.taken).map((x) => x.id), hud: document.getElementById('hud-souvenir-count').textContent, toast: document.getElementById('toast').textContent, toastLog: (window.__toastLog || []).slice(), saveSouv: Array.isArray(g.save.collection.souvenirs) ? [...g.save.collection.souvenirs] : [] }; });
    check('7.7 靠近纪念品即可拾取：收录进 save.collection.souvenirs、关卡内标记 taken、HUD 变 1/15、弹出「获得纪念品·已收录纪念堂」提示', pick.taken.includes(target.id) && pick.owned.includes(target.id) && pick.saveSouv.includes(target.id) && pick.hud === '1/15' && pick.toastLog.some((t) => t.includes('纪念品') && t.includes(target.name) && t.includes('纪念堂')), JSON.stringify({ owned: pick.owned, hud: pick.hud, toasts: pick.toastLog }));
    check(`7.8 首次收录纪念品：旅者经验 +${Meta.XP.souvenir}，HUD 经验条与飘字同步`, pick.xp === xpBeforePick + Meta.XP.souvenir, JSON.stringify({ before: xpBeforePick, after: pick.xp }));
    // 同一件不会重复计数
    await tpSafe(page, target.x - 13, target.y - 21);
    await page.waitForTimeout(240);
    const dup = await snap(page);
    check('7.9 已收录的纪念品不会重复获得经验（再次靠近 xp 不变）', dup.xp === pick.xp && dup.souvenirsOwned.filter((id) => id === target.id).length === 1, JSON.stringify({ xp: dup.xp }));

    // 第 8 件 → 徽章 souvenir_8；第 15 件 → souvenir_all
    const seven = Journey.SOUVENIRS.filter((s) => s.levelId !== 'forest').slice(0, 7).map((s) => s.id);
    const save8 = saveForLevel('forest');
    save8.collection.souvenirs = seven.slice();
    await bootWithSave(page, save8);
    await startRun(page, 'forest');
    await clearMobs(page);
    await tp(page, forestSouv[0].x - 13, forestSouv[0].y - 21);
    await page.waitForTimeout(320);
    const b8 = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { badges: s.badges, owned: s.souvenirsOwned.length, hud: document.getElementById('hud-souvenir-count').textContent }; });
    check('7.10 纪念品达到 8 件：解锁徽章 souvenir_8，HUD 显示 8/15', b8.owned === 8 && b8.badges.includes('souvenir_8') && !b8.badges.includes('souvenir_all') && b8.hud === '8/15', JSON.stringify(b8));
    const saveAll = saveForLevel('forest');
    saveAll.collection.souvenirs = Journey.SOUVENIRS.filter((s) => s.id !== forestSouv[0].id).map((s) => s.id);
    await bootWithSave(page, saveAll);
    await startRun(page, 'forest');
    await clearMobs(page);
    await tp(page, forestSouv[0].x - 13, forestSouv[0].y - 21);
    await page.waitForTimeout(340);
    const ball = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { badges: s.badges, owned: s.souvenirsOwned.length, hud: document.getElementById('hud-souvenir-count').textContent, complete: document.getElementById('hud-souvenir').classList.contains('is-complete') }; });
    check('7.11 集齐 15 件纪念品：解锁徽章 souvenir_all（同时保留 souvenir_8），HUD 15/15 并进入收藏完成态', ball.owned === 15 && ball.badges.includes('souvenir_8') && ball.badges.includes('souvenir_all') && ball.hud === '15/15' && ball.complete === true, JSON.stringify(ball));

    // --- 运行时旅者等级：HUD 徽章 / 称号 / 经验条 / 升级提示
    // 注意：这里不清怪——清怪本身会带来击杀与肃清经验，会破坏「从 0 经验开始」的断言
    await bootWithSave(page, saveForLevel('forest'));
    await startRun(page, 'forest');
    const xp0 = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); const el = document.getElementById('hud-level'); return { xp: s.xp, badge: document.getElementById('hud-level-badge').textContent, title: document.getElementById('hud-level-text').textContent, fill: document.getElementById('hud-xp-fill').style.transform, profile: s.profile }; });
    check('7.12 开局收藏前 HUD 旅者 Lv.1 · 初行旅者，经验条从 0 开始（scaleX(0)）', xp0.badge === 'Lv.1' && xp0.title === '初行旅者' && scaleXOf(xp0.fill) === 0 && xp0.profile.level === 1 && xp0.xp === 0, JSON.stringify(xp0.fill));
    await page.evaluate(() => window.__DINO__.debug.gainXp(59));
    await page.waitForTimeout(180);
    const xp59 = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { xp: s.xp, gained: s.xpGained, level: s.profile.level, cur: s.profile.cur, fill: document.getElementById('hud-xp-fill').style.transform, badge: document.getElementById('hud-level-badge').textContent }; });
    check('7.13 获得 59 经验：仍为 Lv.1（59/60），经验条 scaleX(0.98)，xpGained 累积 59', xp59.xp === 59 && xp59.gained === 59 && xp59.level === 1 && xp59.cur === 59 && Math.abs(scaleXOf(xp59.fill) - 0.98) < 0.011 && xp59.badge === 'Lv.1', JSON.stringify(xp59));
    await page.evaluate(() => window.__DINO__.debug.gainXp(1));
    await page.waitForTimeout(220);
    const xp60 = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { xp: s.xp, level: s.profile.level, title: s.profile.title, badge: document.getElementById('hud-level-badge').textContent, hudTitle: document.getElementById('hud-level-text').textContent, fill: document.getElementById('hud-xp-fill').style.transform, toast: document.getElementById('toast').textContent, seenTitle: document.getElementById('hud-level').getAttribute('title') || '' }; });
    check('7.14 再获得 1 经验升到 Lv.2：HUD 徽章 Lv.2、弹出「旅者等级提升」提示、经验条回到 0/120', xp60.xp === 60 && xp60.level === 2 && xp60.badge === 'Lv.2' && xp60.hudTitle === '初行旅者' && xp60.toast.includes('旅者等级提升') && xp60.toast.includes('Lv.2') && scaleXOf(xp60.fill) === 0 && xp60.seenTitle.includes('0/120'), JSON.stringify(xp60));
    await page.evaluate(() => window.__DINO__.debug.gainXp(120));
    await page.waitForTimeout(200);
    const xp180 = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { xp: s.xp, level: s.profile.level, title: s.profile.title, badge: document.getElementById('hud-level-badge').textContent, hudTitle: document.getElementById('hud-level-text').textContent }; });
    check('7.15 升到 Lv.3：称号由「初行旅者」变为「林间旅人」，HUD 同步', xp180.level === 3 && xp180.title === '林间旅人' && xp180.badge === 'Lv.3' && xp180.hudTitle === '林间旅人' && xp180.xp === 180, JSON.stringify(xp180));
    // 击杀经验（普通 6 / 精英 14）
    await bootWithSave(page, saveForLevel('forest'));
    await startRun(page, 'forest');
    const firstKill0 = await page.evaluate(() => { const g = window.__DINO__; g.debug.setHp(g.maxHp); const e = g.level.enemies.find((x) => x.alive && x.segmentId === 'forest_s1'); return { xp: g.save.xp, id: e?.id }; });
    await page.evaluate((id) => window.__DINO__.debug.hurtEnemy(id, 9999), firstKill0.id);
    await page.waitForTimeout(260);
    const firstKill1 = await snap(page);
    const seg1StillAlive = firstKill1.enemiesAlive.filter((e) => e.segmentId === 'forest_s1').length;
    check(`7.16 击杀普通敌人获得 ${Meta.XP.kill} 经验（同路段仍有敌人存活，不触发肃清奖励）`, firstKill1.xp === firstKill0.xp + Meta.XP.kill && seg1StillAlive === 1 && firstKill1.segments[0].cleared === false, JSON.stringify({ before: firstKill0.xp, after: firstKill1.xp, left: seg1StillAlive }));

    // 精英击杀经验（终章试炼 Lv.5 第 12 路段精英）
    await bootWithSave(page, saveForLevel('genesis', { clears: 5 }));
    await startRun(page, 'genesis');
    await tpSafe(page, 3620);
    await waitFn(page, () => { const s = window.__DINO__.debug.snapshot(); return s.enemiesAlive.some((e) => e.segmentId === 'genesis_s12' && e.elite); }, null, 1800);
    const elitePre = await page.evaluate(() => { const g = window.__DINO__; g.debug.setHp(g.maxHp); const e = g.level.enemies.find((x) => x.alive && x.segmentId === 'genesis_s12' && x.elite); return { xp: g.save.xp, id: e?.id }; });
    await page.evaluate((id) => window.__DINO__.debug.hurtEnemy(id, 9999), elitePre.id);
    await page.waitForTimeout(260);
    const elitePost = await snap(page);
    check(`7.17 击杀精英敌人获得 ${Meta.XP.eliteKill} 经验（其余路段敌人仍存活，不触发肃清）`, elitePost.xp === elitePre.xp + Meta.XP.eliteKill && elitePost.enemiesAlive.some((e) => e.segmentId === 'genesis_s12' && !e.elite), JSON.stringify({ before: elitePre.xp, after: elitePost.xp }));
  });

  // ================================================================ 8. 纪念商店与纪念堂
  await step('8. 纪念商店与纪念堂：16 件收藏品金币购买、余额不足 / 重复 / 非法校验、购买徽章、纪念堂与商店界面', async () => {
    check('8.1 商店 16 件商品：纪念品 5 / 奖品 5 / 装饰 6，id 唯一，价格均为正整数，不卖任何战斗数值', Meta.SHOP_ITEMS.length === 16 && Meta.SHOP_ITEMS.filter((i) => i.kind === '纪念品').length === 5 && Meta.SHOP_ITEMS.filter((i) => i.kind === '奖品').length === 5 && Meta.SHOP_ITEMS.filter((i) => i.kind === '装饰').length === 6 && new Set(Meta.SHOP_ITEMS.map((i) => i.id)).size === 16 && Meta.SHOP_ITEMS.every((i) => i.price > 0 && i.desc && i.name && !('stats' in i) && !('damage' in i) && !('hp' in i)), JSON.stringify(Meta.SHOP_ITEMS.map((i) => `${i.id}:${i.price}`)));
    // 纯函数校验
    const sMissing = { wallet: 500, shopOwned: [] };
    const sPoor = { wallet: 30, shopOwned: [] };
    const rMissing = Meta.buyShopItem(sMissing, 'no_such_item');
    const rPoor = Meta.buyShopItem(sPoor, 'souv_forest_pin');
    const sOk = { wallet: 200, shopOwned: [] };
    const rOk = Meta.buyShopItem(sOk, 'souv_forest_pin');
    const rOwned = Meta.buyShopItem(sOk, 'souv_forest_pin');
    const rNoSave = Meta.buyShopItem(null, 'souv_forest_pin');
    check('8.2 buyShopItem 校验：非法 id → missing；金币不足 → poor（不扣款）；成功扣款并加入 shopOwned；重复购买 → owned；无存档 → nosave', rMissing.reason === 'missing' && rPoor.reason === 'poor' && sPoor.wallet === 30 && sPoor.shopOwned.length === 0 && rOk.ok === true && sOk.wallet === 160 && sOk.shopOwned.join(',') === 'souv_forest_pin' && rOwned.reason === 'owned' && rNoSave.reason === 'nosave', JSON.stringify({ rMissing, rPoor, rOk: rOk.ok, rOwned: rOwned.reason }));
    const sum = Meta.shopSummary(sOk);
    check('8.3 shopSummary / ownedShopItems：已购 1 件纪念品（souvenir 1 / prize 0 / deco 0 / total 1 / all 16），未知 id 被忽略', sum.souvenir === 1 && sum.prize === 0 && sum.deco === 0 && sum.total === 1 && sum.all === 16 && Meta.ownedShopItems({ shopOwned: ['souv_forest_pin', 'bogus'] }).length === 1);
    const sBadge = { wallet: 9999, shopOwned: [], collection: { badges: [], enemies: [] } };
    const owned4 = Meta.SHOP_ITEMS.slice(0, 4).map((i) => i.id);
    sBadge.shopOwned = owned4.slice();
    const b4 = Meta.addShopPurchaseBadges(sBadge);
    sBadge.shopOwned = Meta.SHOP_ITEMS.slice(0, 10).map((i) => i.id);
    const b10 = Meta.addShopPurchaseBadges(sBadge);
    sBadge.shopOwned = Meta.SHOP_ITEMS.map((i) => i.id);
    const bAll = Meta.addShopPurchaseBadges(sBadge);
    check('8.4 购买徽章阈值：已购 4 件 → shop_4（小小收藏家）；10 件 → shop_10（陈列室主人）；16 件 → shop_all（归途收藏家）', b4.includes('shop_4') && !b4.includes('shop_10') && b10.includes('shop_10') && !b10.includes('shop_all') && bAll.includes('shop_all') && sBadge.collection.badges.includes('shop_4') && sBadge.collection.badges.includes('shop_10') && sBadge.collection.badges.includes('shop_all'), JSON.stringify({ b4, b10, bAll }));

    // 界面流程：钱包 200 进入商店
    await bootWithSave(page, saveForLevel('forest', { wallet: 200 }));
    await page.click('#btn-shop');
    await page.waitForSelector('#overlay-adventure', { state: 'visible' });
    await page.waitForTimeout(260);
    const shopUi = await page.evaluate(() => ({
      title: document.getElementById('adv-title').textContent,
      wallet: document.querySelector('#adv-body .shop-wallet')?.textContent || '',
      cards: document.querySelectorAll('#adv-body .shop-card').length,
      btns: document.querySelectorAll('#adv-body .btn-shop-buy').length,
      poorCards: [...document.querySelectorAll('#adv-body .shop-card.is-poor')].map((c) => c.dataset.shopItem),
      pinText: document.querySelector('#adv-body .shop-card[data-shop-item="souv_forest_pin"] .btn-shop-buy')?.textContent || '',
      crownText: document.querySelector('#adv-body .shop-card[data-shop-item="prize_genesis_crown"] .btn-shop-buy')?.textContent || '',
      groups: [...document.querySelectorAll('#adv-body .evo-h')].map((h) => h.textContent.trim()),
      foot: document.querySelector('#adv-body .adv-foot')?.textContent || '',
    }));
    check('8.5 首页点「纪念商店」打开商店页：标题纪念商店、钱包 200、16 张商品卡与 16 个购买按钮，分纪念品 / 奖品 / 装饰三组', shopUi.title === '纪念商店' && shopUi.wallet === '200' && shopUi.cards === 16 && shopUi.btns === 16 && shopUi.groups.length === 3 && shopUi.groups[0].includes('纪念品') && shopUi.groups[1].includes('奖品') && shopUi.groups[2].includes('装饰'), JSON.stringify({ wallet: shopUi.wallet, groups: shopUi.groups }));
    check('8.6 可购买商品按钮显示「购买 · 价格 金币」，买不起的商品标 is-poor 并写「金币不足 · 价格」；页脚写明只卖收藏、不卖数值', shopUi.pinText.includes('购买') && shopUi.pinText.includes('40') && shopUi.poorCards.includes('prize_genesis_crown') && shopUi.crownText.includes('金币不足') && shopUi.crownText.includes('220') && shopUi.foot.includes('不卖') && shopUi.foot.includes('战斗数值'), JSON.stringify({ pin: shopUi.pinText, crown: shopUi.crownText, poor: shopUi.poorCards }));
    await shot(page, '80-07-shop.png');
    // 购买第 1 件
    await page.click('#adv-body .shop-card[data-shop-item="souv_forest_pin"] .btn-shop-buy');
    await page.waitForTimeout(280);
    const buy1 = await page.evaluate(() => {
      const g = window.__DINO__;
      return { wallet: g.save.wallet, owned: g.save.shopOwned, walletUi: document.querySelector('#adv-body .shop-wallet')?.textContent || '', btnText: document.querySelector('#adv-body .shop-card[data-shop-item="souv_forest_pin"] .btn-shop-buy')?.textContent || '', btnDisabled: document.querySelector('#adv-body .shop-card[data-shop-item="souv_forest_pin"] .btn-shop-buy')?.disabled === true, cardOwned: document.querySelector('#adv-body .shop-card[data-shop-item="souv_forest_pin"]')?.classList.contains('is-owned'), toast: document.getElementById('toast').textContent };
    });
    check('8.7 点击购买「新芽胸针」：钱包 200 → 160、写入 shopOwned、按钮变「✓ 已收藏」并禁用、卡片进入已收藏态、toast 提示已收入纪念堂', buy1.wallet === 160 && buy1.owned.includes('souv_forest_pin') && buy1.walletUi === '160' && buy1.btnText.includes('已收藏') && buy1.btnDisabled && buy1.cardOwned && buy1.toast.includes('新芽胸针') && buy1.toast.includes('纪念堂'), JSON.stringify({ wallet: buy1.wallet, btn: buy1.btnText, toast: buy1.toast.slice(0, 36) }));
    // 9.0：从商店卡片「看实物」进入详情 → 在详情里直接把「营火小灯」带回家 → 详情即时刷新为已收藏
    await page.click('#adv-body .shop-card[data-shop-item="deco_lantern"] .btn-shop-view');
    await page.waitForSelector('#overlay-item', { state: 'visible' });
    await page.waitForTimeout(180);
    const detailBefore = await page.evaluate(() => ({
      title: document.getElementById('item-title')?.textContent.replace(/\s+/g, ' ').trim() || '',
      text: document.getElementById('item-detail').innerText.replace(/\s+/g, ' '),
      buyText: document.querySelector('#item-detail .btn-item-buy')?.textContent || '',
      buyDisabled: document.querySelector('#item-detail .btn-item-buy')?.disabled === true,
      art: document.querySelectorAll('#item-detail .item-show-art .item-art-svg').length,
      advOpen: !document.getElementById('overlay-adventure').classList.contains('hidden'),
    }));
    await page.click('#item-detail .btn-item-buy');
    await page.waitForTimeout(300);
    const detailAfter = await page.evaluate(() => {
      const g = window.__DINO__;
      return {
        visible: !document.getElementById('overlay-item').classList.contains('hidden'),
        title: document.getElementById('item-title')?.textContent.replace(/\s+/g, ' ').trim() || '',
        text: document.getElementById('item-detail').innerText.replace(/\s+/g, ' '),
        buyLeft: document.querySelectorAll('#item-detail .btn-item-buy').length,
        ownedTag: Boolean(document.querySelector('#item-detail .item-owned')),
        stateOn: document.querySelector('#item-detail .item-state')?.classList.contains('is-on') === true,
        art: document.querySelectorAll('#item-detail .item-show-art .item-art-svg').length,
        wallet: g.save.wallet,
        owned: g.save.shopOwned.slice(),
        advOpen: !document.getElementById('overlay-adventure').classList.contains('hidden'),
        toast: document.getElementById('toast').textContent,
      };
    });
    check('8.7b 从商店「看实物」进入详情（实物大图 + 可购买按钮）→ 在详情内购买「营火小灯」：钱包 160 → 125、弹层即时刷新为「✓ 已收藏 / 已在纪念堂收藏」且购买按钮消失、商店仍在下层', detailBefore.title.includes('营火小灯') && detailBefore.art === 1 && detailBefore.buyText.includes('35') && !detailBefore.buyDisabled && detailBefore.text.includes('可购买') && detailBefore.advOpen && detailAfter.visible && detailAfter.title.includes('营火小灯') && detailAfter.art === 1 && detailAfter.text.includes('✓ 已收藏') && detailAfter.text.includes('已在纪念堂收藏') && detailAfter.buyLeft === 0 && detailAfter.ownedTag && detailAfter.stateOn && detailAfter.wallet === 125 && detailAfter.owned.includes('deco_lantern') && detailAfter.advOpen && detailAfter.toast.includes('营火小灯'), JSON.stringify({ wallet: detailAfter.wallet, state: detailAfter.stateOn, ownedTag: detailAfter.ownedTag, buyLeft: detailAfter.buyLeft }));
    await page.click('#item-detail [data-adv-action="close-item"]');
    await page.waitForSelector('#overlay-item', { state: 'hidden' });
    const afterDetailClose = await page.evaluate(() => ({ itemHidden: document.getElementById('overlay-item').classList.contains('hidden'), advOpen: !document.getElementById('overlay-adventure').classList.contains('hidden'), cardOwned: document.querySelector('#adv-body .shop-card[data-shop-item="deco_lantern"]')?.classList.contains('is-owned') }));
    check('8.7c 详情内点「收好」：只关闭详情弹层并回到商店，商品卡已同步为已收藏态', afterDetailClose.itemHidden && afterDetailClose.advOpen && afterDetailClose.cardOwned, JSON.stringify(afterDetailClose));
    // 再买 2 件（加上详情内买到的营火小灯共 4 件）
    for (const id of ['deco_compass', 'souv_ice_snowglobe']) {
      await page.click(`#adv-body .shop-card[data-shop-item="${id}"] .btn-shop-buy`);
      await page.waitForTimeout(200);
    }
    const buy4 = await page.evaluate(() => { const g = window.__DINO__; return { wallet: g.save.wallet, owned: g.save.shopOwned.slice(), badges: g.save.collection.badges.slice(), toast: document.getElementById('toast').textContent }; });
    check('8.8 连续购买至 4 件（共花 160 金币）：钱包 200 → 40，解锁徽章 shop_4「小小收藏家」', buy4.wallet === 40 && buy4.owned.length === 4 && buy4.badges.includes('shop_4') && buy4.toast.includes('小小收藏家'), JSON.stringify({ wallet: buy4.wallet, badges: buy4.badges }));
    // 余额不足时点击购买：不扣款、不新增
    await page.click('#adv-body .shop-card[data-shop-item="souv_volcano_emberjar"] .btn-shop-buy');
    await page.waitForTimeout(240);
    const poorClick = await page.evaluate(() => { const g = window.__DINO__; return { wallet: g.save.wallet, owned: g.save.shopOwned.length, toast: document.getElementById('toast').textContent }; });
    check('8.9 余额 40 时点击 50 金币的「余烬小火罐」：不扣款、不新增收藏，toast 提示还差 10 金币', poorClick.wallet === 40 && poorClick.owned === 4 && poorClick.toast.includes('金币不足') && poorClick.toast.includes('10'), JSON.stringify(poorClick));
    // 重复购买 / 非法 id（运行时 debug.buyItem）
    const dbgBuy = await page.evaluate(() => {
      const g = window.__DINO__;
      const owned = g.debug.buyItem('souv_forest_pin');
      const missing = g.debug.buyItem('not_a_real_item');
      g.debug.addWallet(1400);
      const s = g.debug.shop();
      return { owned: { ok: owned.ok, reason: owned.reason }, missing: { ok: missing.ok, reason: missing.reason }, wallet: s.wallet, summary: s.summary, items: s.items.length };
    });
    check('8.10 运行时 debug.buyItem：重复购买返回 owned、非法 id 返回 missing 且不扣款；加钱包后可继续购买（shop() 返回 16 件与汇总）', dbgBuy.owned.ok === false && dbgBuy.owned.reason === 'owned' && dbgBuy.missing.ok === false && dbgBuy.missing.reason === 'missing' && dbgBuy.wallet === 1440 && dbgBuy.items === 16 && dbgBuy.summary.total === 4, JSON.stringify(dbgBuy));
    // 用 debug 买下全部 → shop_10 / shop_all（钱包 1440，余下 12 件共 1160 金币）
    const buyAll = await page.evaluate(() => {
      const g = window.__DINO__;
      const before = g.save.wallet;
      for (const it of g.debug.shop().items) if (!g.debug.shop().owned.includes(it.id)) g.debug.buyItem(it.id);
      const s = g.debug.snapshot();
      return { wallet: s.wallet, before, spent: before - s.wallet, owned: s.shopOwned, badges: s.badges, summary: g.debug.shop().summary };
    });
    // 注：Meta 在页面上下文不可用，价格总和由 Node 侧计算
    const sumAllPrice = Meta.SHOP_ITEMS.reduce((a, i) => a + i.price, 0);
    check('8.11 买齐 16 件：总扣款 = 余下 12 件价格之和（1160），解锁 shop_10「陈列室主人」与 shop_all「归途收藏家」、收藏汇总 纪念品 5 / 奖品 5 / 装饰 6', buyAll.owned.length === 16 && buyAll.summary.total === 16 && buyAll.summary.souvenir === 5 && buyAll.summary.prize === 5 && buyAll.summary.deco === 6 && buyAll.badges.includes('shop_4') && buyAll.badges.includes('shop_10') && buyAll.badges.includes('shop_all') && buyAll.spent === sumAllPrice - 160 && buyAll.wallet === buyAll.before - buyAll.spent && buyAll.wallet === 280, JSON.stringify({ wallet: buyAll.wallet, spent: buyAll.spent, expectedSpent: sumAllPrice - 160, badges: buyAll.badges }));
    // 已购写入存档
    const savedShop = await readSave(page);
    check('8.12 购买结果持久化到存档（save.shopOwned 16 件、wallet 与页面一致、徽章已写入）', savedShop.shopOwned.length === 16 && savedShop.wallet === buyAll.wallet && savedShop.collection.badges.includes('shop_all'), JSON.stringify({ n: savedShop.shopOwned.length, wallet: savedShop.wallet }));
    // 纪念堂页面：已购卡片点亮
    await page.click('#overlay-adventure .adv-tab[data-tab="hall"]');
    await page.waitForTimeout(240);
    const hallUi = await page.evaluate(() => ({
      title: document.getElementById('adv-title').textContent,
      cards: document.querySelectorAll('#adv-body .hall-card').length,
      on: document.querySelectorAll('#adv-body .hall-card-shop.is-on').length,
      off: document.querySelectorAll('#adv-body .hall-card-shop.is-off').length,
      pinText: document.querySelector('#adv-body .hall-card-shop[data-shop-item="souv_forest_pin"]')?.innerText.replace(/\s+/g, ' ') || '',
      souvOn: document.querySelectorAll('#adv-body .hall-card[data-souvenir].is-on').length,
      body: document.getElementById('adv-body').innerText.replace(/\s+/g, ' '),
    }));
    check('8.13 纪念堂：16 张商店收藏卡全部点亮（is-on），显示「新芽胸针 / 已收藏 / 已收入纪念堂」；15 张纪念品卡尚未拾取（is-off）', hallUi.title === '纪念堂' && hallUi.cards === 31 && hallUi.on === 16 && hallUi.off === 0 && hallUi.pinText.includes('新芽胸针') && hallUi.pinText.includes('已收藏') && hallUi.souvOn === 0 && hallUi.body.includes('商店收藏 16/16') && hallUi.body.includes('纪念品 0/15'), JSON.stringify({ on: hallUi.on, pin: hallUi.pinText.slice(0, 40) }));
    await shot(page, '80-08-hall-collected.png');
    await page.click('#overlay-adventure [data-close="adventure"]');
    await page.waitForSelector('#overlay-adventure', { state: 'hidden' });
    // 回首页：钱包与旅者档案同步，纪念堂入口按钮存在
    const homeSync = await page.evaluate(() => ({ wallet: document.getElementById('menu-wallet').textContent, level: document.getElementById('menu-level').textContent, title: document.getElementById('menu-title').textContent, hasHall: Boolean(document.getElementById('btn-hall')), hasShop: Boolean(document.getElementById('btn-shop')) }));
    check('8.14 回到首页：钱包与商店扣款同步（menu-wallet 与存档一致）、旅者档案显示正常、纪念堂 / 纪念商店入口可用', homeSync.wallet === String(buyAll.wallet) && homeSync.level === 'Lv.1' && homeSync.title === '初行旅者' && homeSync.hasHall && homeSync.hasShop, JSON.stringify(homeSync));

    // 商店收藏不影响战斗数值：买齐 16 件后进森林，初始属性与未购买时完全一致（9.0：经手册关卡选择进入）
    await openLevelHandbook(page);
    await page.click('#btn-level-forest');
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 3000);
    await blur(page);
    await skipDialogs(page);
    const shopRun = await snap(page);
    const baseAttack = await page.evaluate(() => window.__DINO__.debug.balance().caps.player.attackDamage);
    check('8.15 纪念商店只卖收藏不卖数值：买齐 16 件后开局仍是 生命 5 / 吐息 2 / 冲刺冷却 1.0 / 尾击 2 / 二段跳 2', shopRun.maxHp === 5 && shopRun.hp === 5 && shopRun.mods.fireDamage === 2 && shopRun.mods.dashCooldown === 1 && shopRun.evo === 1 && baseAttack === 2 && shopRun.maxJumps === 2 && shopRun.enemyHpMul === 1, JSON.stringify({ maxHp: shopRun.maxHp, mods: shopRun.mods, evo: shopRun.evo, attack: baseAttack, jumps: shopRun.maxJumps }));
  });

  // ================================================================ 9. 终章三守护者
  await step('9. 终章三守护者连战：回响守卫·寂影 → 枯蚀使徒·黯潮 → 枯寂·THE WITHERING 依次满血登场，最终才解封并触发结局', async () => {
    await bootWithSave(page, saveForLevel('genesis'));
    await startRun(page, 'genesis');
    await page.waitForTimeout(120);
    // 先清掉沿途路段敌人（传送到 Boss 唤醒点会一次性激活沿途路段），避免干扰 Boss 观测
    await tpSafe(page, 3960);
    await page.waitForTimeout(300);
    await clearMobs(page, 380);
    await waitFn(page, () => window.__DINO__.debug.snapshot().bossAwake === true, null, 2800);
    await page.waitForTimeout(220);
    const w0 = await page.evaluate(() => {
      const s = window.__DINO__.debug.snapshot();
      const b = s.enemiesAlive.find((e) => e.id === 'boss');
      return { s, b, bossName: document.getElementById('boss-name').textContent, hpText: document.getElementById('boss-hp-text').textContent, barHidden: document.getElementById('boss-bar').classList.contains('hidden'), skipVisible: !document.getElementById('dialog-skip').classList.contains('hidden') };
    });
    check('9.1 唤醒第一位守护者：Boss 苏醒并先播放初醒对话 boss_shade_intro（对话阶段 + 跳过按钮可见），尚未开打', w0.s.bossTier === 1 && w0.s.dialog?.id === 'boss_shade_intro' && w0.s.dialogPhase === true && w0.skipVisible, JSON.stringify({ tier: w0.s.bossTier, dialog: w0.s.dialog?.id, phase: w0.s.dialogPhase }));
    await skipDialogs(page);
    const b1 = await page.evaluate(() => {
      const s = window.__DINO__.debug.snapshot();
      const b = s.enemiesAlive.find((e) => e.id === 'boss');
      return { tier: s.bossTier, b: { eonTier: b?.eonTier, variant: b?.variant, hp: b?.hp, maxHp: b?.maxHp, type: b?.type }, bossName: document.getElementById('boss-name').textContent, hpText: document.getElementById('boss-hp-text').textContent, barHidden: document.getElementById('boss-bar').classList.contains('hidden'), bossHpSnap: s.bossHp, count: s.bossCount };
    });
    const want1 = Balance.finalBossHp(1, 1.7);
    check(`9.2 第一位「回响守卫 · 寂影」独立满血登场：bossTier=1、eonTier=1、生命 ${want1}/${want1}，血条显示寂影与 ${want1}/${want1}`, b1.tier === 1 && b1.count === 3 && b1.b?.eonTier === 1 && b1.b?.variant === 'eon' && b1.b?.hp === want1 && b1.b?.maxHp === want1 && b1.bossHpSnap === want1 && !b1.barHidden && b1.bossName.includes('寂影') && b1.hpText === `${want1} / ${want1}`, JSON.stringify({ b: b1.b, name: b1.bossName, hpText: b1.hpText, want1 }));
    await shot(page, '80-09-boss-shade.png');

    // 击败寂影 → 进入换场（不结算、不解除屏障），2.2 秒后黯潮登场
    const k1 = await page.evaluate(() => {
      const g = window.__DINO__;
      g.debug.setHp(3);
      g.debug.clearInvuln();
      const before = g.debug.snapshot().xp;
      g.debug.hurtBoss(999);
      return { before };
    });
    await page.waitForTimeout(320);
    const d1 = await page.evaluate(() => {
      const g = window.__DINO__;
      const s = g.debug.snapshot();
      return { tier: s.bossTier, pending: s.bossPending, bossDefeated: s.bossDefeated, barrierOpen: s.barrierOpen, gateOpen: s.gateOpen, xp: s.xp, hp: s.hp, codex: s.codex, toast: document.getElementById('toast').textContent, dialog: s.dialog?.id || null, phase: s.dialogPhase, barHidden: document.getElementById('boss-bar').classList.contains('hidden') };
    });
    check(`9.3 击败寂影：只推进到第二位（bossTier=2、bossPending.tier=2 / 计时 2.2s 递减）、不置 bossDefeated、屏障与大门保持关闭、图鉴收录 boss_shade`, d1.tier === 2 && d1.pending?.tier === 2 && d1.pending.total === 2.2 && d1.pending.timer > 0 && d1.pending.timer <= 2.2 && d1.bossDefeated === false && d1.barrierOpen === false && d1.gateOpen === false && d1.codex.includes('boss_shade') && !d1.codex.includes('boss_eclipse'), JSON.stringify({ tier: d1.tier, pending: d1.pending, defeated: d1.bossDefeated, barrier: d1.barrierOpen, codex: d1.codex }));
    check(`9.4 击败寂影的奖励与退场：旅者经验 +${Meta.XP.bossTier}、生命 +1（3 → 4）、toast 播报「第 1/3 位守护者…倒下了」与下一位「黯潮」、播放退场对话 boss_shade_outro 并进入对话阶段`, d1.xp === k1.before + Meta.XP.bossTier && d1.hp === 4 && d1.toast.includes('第 1/3 位守护者') && d1.toast.includes('寂影') && d1.toast.includes('黯潮') && d1.dialog === 'boss_shade_outro' && d1.phase === true && d1.barHidden === true, JSON.stringify({ xp: [k1.before, d1.xp], hp: d1.hp, dialog: d1.dialog, toast: d1.toast.slice(0, 44) }));
    // 对话期间守护者不登场（换场在对话结束后才继续）
    await page.waitForTimeout(260);
    const pause = await snap(page);
    check('9.5 退场对话播放期间换场暂停：待机计时不流逝、第二位守护者尚未出现（对话阶段冻结）', pause.dialogPhase === true && pause.bossPending && pause.bossPending.tier === 2 && !pause.enemiesAlive.some((e) => e.id === 'boss' && e.eonTier === 2 && e.hp > 0), JSON.stringify({ pending: pause.bossPending, alive: pause.enemiesAlive.filter((e) => e.id === 'boss').map((e) => [e.eonTier, e.hp]) }));
    // 跳过退场对话 → 等待黯潮登场
    await page.keyboard.press('x');
    await page.waitForTimeout(200);
    await waitFn(page, () => { const s = window.__DINO__.debug.snapshot(); const b = s.enemiesAlive.find((e) => e.id === 'boss'); return s.bossPending === null && s.bossTier === 2 && Boolean(b && b.eonTier === 2 && b.hp > 0); }, null, 4200);
    await page.waitForTimeout(220);
    const sp2 = await page.evaluate(() => {
      const s = window.__DINO__.debug.snapshot();
      const b = s.enemiesAlive.find((e) => e.id === 'boss');
      return { tier: s.bossTier, pending: s.bossPending, b: { eonTier: b?.eonTier, hp: b?.hp, maxHp: b?.maxHp }, dialog: s.dialog?.id || null, phase: s.dialogPhase, bossName: document.getElementById('boss-name').textContent, hpText: document.getElementById('boss-hp-text').textContent, barHidden: document.getElementById('boss-bar').classList.contains('hidden'), skipVisible: !document.getElementById('dialog-skip').classList.contains('hidden') };
    });
    const want2 = Balance.finalBossHp(2, 1.7);
    check(`9.6 枯蚀使徒 · 黯潮独立满血登场：bossTier=2、eonTier=2、生命 ${want2}/${want2}，血条与名称切换为黯潮，并先播放 boss_eclipse_intro（可跳过）`, sp2.tier === 2 && sp2.pending === null && sp2.b?.eonTier === 2 && sp2.b?.hp === want2 && sp2.b?.maxHp === want2 && !sp2.barHidden && sp2.bossName.includes('黯潮') && sp2.hpText === `${want2} / ${want2}` && sp2.dialog === 'boss_eclipse_intro' && sp2.phase === true && sp2.skipVisible, JSON.stringify({ tier: sp2.tier, b: sp2.b, name: sp2.bossName, hp: sp2.hpText, dialog: sp2.dialog }));
    await shot(page, '80-10-boss-eclipse.png');
    const k2 = await page.evaluate(() => { const g = window.__DINO__; g.debug.clearInvuln(); const before = g.debug.snapshot().xp; return { before }; });
    // 先跳过初醒对话，再击杀黯潮（设置生命 / 清除无敌 / 击杀在同一帧内完成，避免两段 evaluate 之间被仍在场上的守护者打掉 1 点生命）
    await skipDialogs(page);
    const k2b = await page.evaluate(() => { const g = window.__DINO__; g.debug.setHp(2); g.debug.clearInvuln(); const before = g.debug.snapshot().xp; g.debug.hurtBoss(999); return { before }; });
    await page.waitForTimeout(320);
    const d2 = await page.evaluate(() => {
      const s = window.__DINO__.debug.snapshot();
      return { tier: s.bossTier, pending: s.bossPending, bossDefeated: s.bossDefeated, barrierOpen: s.barrierOpen, gateOpen: s.gateOpen, xp: s.xp, hp: s.hp, codex: s.codex, toast: document.getElementById('toast').textContent, dialog: s.dialog?.id || null, phase: s.dialogPhase };
    });
    check(`9.7 击败黯潮：推进到第三位（bossTier=3、bossPending.tier=3）、仍不结算 / 不解封、图鉴收录 boss_eclipse（同时保留 boss_shade）、经验 +${Meta.XP.bossTier}、生命 2 → 3`, d2.tier === 3 && d2.pending?.tier === 3 && d2.bossDefeated === false && d2.barrierOpen === false && d2.gateOpen === false && d2.codex.includes('boss_shade') && d2.codex.includes('boss_eclipse') && !d2.codex.includes('boss_eon') && d2.xp === k2b.before + Meta.XP.bossTier && d2.hp === 3 && d2.toast.includes('第 2/3 位守护者') && d2.toast.includes('黯潮') && d2.toast.includes('枯寂') && d2.dialog === 'boss_eclipse_outro' && d2.phase === true, JSON.stringify({ tier: d2.tier, pending: d2.pending, codex: d2.codex, xp: [k2b.before, d2.xp], hp: d2.hp, toast: d2.toast.slice(0, 46) }));
    await page.keyboard.press('x');
    await page.waitForTimeout(200);
    await waitFn(page, () => { const s = window.__DINO__.debug.snapshot(); const b = s.enemiesAlive.find((e) => e.id === 'boss'); return s.bossPending === null && s.bossTier === 3 && Boolean(b && b.eonTier === 3 && b.hp > 0); }, null, 4200);
    await page.waitForTimeout(220);
    const sp3 = await page.evaluate(() => {
      const s = window.__DINO__.debug.snapshot();
      const b = s.enemiesAlive.find((e) => e.id === 'boss');
      return { tier: s.bossTier, b: { eonTier: b?.eonTier, hp: b?.hp, maxHp: b?.maxHp }, dialog: s.dialog?.id || null, phase: s.dialogPhase, bossName: document.getElementById('boss-name').textContent, hpText: document.getElementById('boss-hp-text').textContent, barHidden: document.getElementById('boss-bar').classList.contains('hidden') };
    });
    const want3 = Balance.finalBossHp(3, 1.7);
    check(`9.8 枯寂 · THE WITHERING 作为第三位独立满血登场：bossTier=3、eonTier=3、生命 ${want3}/${want3}，血条切到枯寂，并播放 boss_eon_intro`, sp3.tier === 3 && sp3.b?.eonTier === 3 && sp3.b?.hp === want3 && sp3.b?.maxHp === want3 && !sp3.barHidden && sp3.bossName.includes('枯寂') && sp3.hpText === `${want3} / ${want3}` && sp3.dialog === 'boss_eon_intro' && sp3.phase === true, JSON.stringify({ b: sp3.b, name: sp3.bossName, hp: sp3.hpText, dialog: sp3.dialog }));
    await shot(page, '80-11-boss-wither.png');
    await skipDialogs(page);
    // 击败枯寂 → 最终结算前置：解封（同样在单帧内完成设血 / 清无敌 / 击杀，避免被仍在攻击的枯寂或场地尖刺打掉 1 点生命）
    const k3 = await page.evaluate(() => { const g = window.__DINO__; g.debug.setHp(2); g.debug.clearInvuln(); const before = g.debug.snapshot().xp; g.debug.hurtBoss(999); return { before }; });
    await page.waitForTimeout(340);
    const d3 = await page.evaluate(() => {
      const s = window.__DINO__.debug.snapshot();
      return { tier: s.bossTier, pending: s.bossPending, bossDefeated: s.bossDefeated, barrierOpen: s.barrierOpen, gateOpen: s.gateOpen, bossHp: s.bossHp, xp: s.xp, hp: s.hp, codex: s.codex, toast: document.getElementById('toast').textContent, barHidden: document.getElementById('boss-bar').classList.contains('hidden'), dialog: s.dialog?.id || null, phase: s.dialogPhase, state: s.state };
    });
    check(`9.9 击败第三位枯寂：才置 bossDefeated、屏障消散、大门开启、血条隐藏、图鉴收录 boss_eon（三位齐）、经验 +${Meta.XP.bossTier}、生命 2 → 3、播放 boss_eon_outro`, d3.bossDefeated === true && d3.barrierOpen === true && d3.gateOpen === true && d3.bossHp === 0 && d3.tier === 3 && d3.pending === null && d3.codex.includes('boss_shade') && d3.codex.includes('boss_eclipse') && d3.codex.includes('boss_eon') && d3.xp === k3.before + Meta.XP.bossTier && d3.hp === 3 && d3.barHidden && d3.dialog === 'boss_eon_outro' && d3.phase === true && d3.state === 'playing', JSON.stringify({ defeated: d3.bossDefeated, barrier: d3.barrierOpen, gate: d3.gateOpen, codex: d3.codex, xp: [k3.before, d3.xp], hp: d3.hp, dialog: d3.dialog }));
    await skipDialogs(page);
    // 走向终点之门 → 胜利 → 结算 → 结局画面
    await tpSafe(page, TWEAKED.genesis.gate.triggerX - 80);
    await page.waitForTimeout(70);
    await page.keyboard.down('ArrowRight');
    await waitFn(page, () => ['victory', 'result'].includes(window.__DINO__.state), null, 3600);
    await page.keyboard.up('ArrowRight');
    await waitFn(page, () => window.__DINO__.state === 'result', null, 5200);
    await page.waitForTimeout(860);
    const res = await page.evaluate(() => {
      const g = window.__DINO__;
      const s = g.debug.snapshot();
      const el = (id) => document.getElementById(id);
      const t = (id) => (el(id)?.innerText || '').replace(/\s+/g, ' ').trim();
      return {
        state: s.state, resultType: s.resultType, last: s.lastResult,
        segmentsCleared: s.segments.filter((x) => x.cleared).length,
        ui: { title: t('result-title'), kicker: t('result-kicker'), desc: t('result-desc'), stats: document.querySelectorAll('#result-stats .result-stat').length, statsText: t('result-stats'), score: t('result-score'), unlock: t('result-unlock'), stars: t('result-stars'), nextHidden: el('btn-result-next').classList.contains('hidden'), endingVisible: !el('overlay-ending').classList.contains('hidden'), endingTitle: t('ending-title'), endingCompanions: document.querySelectorAll('#ending-companions .ending-companion').length, endingHtml: el('ending-epilogue')?.innerText || '', resultVisible: !el('overlay-result').classList.contains('hidden'), hudHidden: el('hud').classList.contains('hidden'), dialogHidden: el('dialog').classList.contains('hidden') },
        save: { levels: s.saveLevels, completed: g.save.completed, endingSeen: g.save.endingSeen, xp: s.xp, profile: s.profile, runActive: s.saveRunActive },
      };
    });
    check('9.10 走进新生之门触发胜利并进入终章结算：标题「终章通关！」、FINALE CLEAR、5 张统计卡（含旅者经验 / 纪念品）、无下一关按钮、HUD 与对话框隐藏', res.state === 'result' && res.resultType === 'win' && res.last?.won === true && res.last?.levelId === 'genesis' && res.ui.title === '终章通关！' && res.ui.kicker === 'FINALE CLEAR' && res.ui.stats === 5 && res.ui.statsText.includes('旅者经验') && res.ui.statsText.includes('纪念品') && res.ui.nextHidden && res.ui.hudHidden && res.ui.dialogHidden, `${res.ui.kicker} / ${res.ui.title} / ${res.ui.statsText.slice(0, 60)}`);
    check('9.11 终章结算文案为三守护者连战口径（寂影 / 黯潮 / THE WITHERING / 三位守护者），并标明「守护者 3/3」「肃清路段 n 段」「旅者 Lv.·称号」，无伙伴卡片', res.ui.desc.includes('三位守护者') && res.ui.desc.includes('寂影') && res.ui.desc.includes('黯潮') && res.ui.desc.includes('THE WITHERING') && res.ui.score.includes('守护者 3/3') && res.ui.score.includes('肃清路段') && res.ui.score.includes('旅者 Lv.') && res.ui.unlock.includes('五章通关') && res.last.companion == null && res.last.companions.length === 0 && res.last.party.length === 0, `${res.ui.desc.slice(0, 34)}… / ${res.ui.score.slice(-64)}`);
    check('9.12 终章结算的旅者经验：clearXp = 40 + 18 × 星级 + 30（首通），xpGained ≥ clearXp，profile 与存档 xp 一致；纪念品统计写入结算', res.last.clearXp === Meta.XP.clearBase + Meta.XP.clearPerStar * res.last.stars + Meta.XP.firstClear && res.last.xpGained >= res.last.clearXp && res.last.profile && res.last.profile.xp === res.save.xp && res.last.souvenirs === 0 && res.last.bossTier === 3 && res.last.segmentsCleared === res.segmentsCleared && res.segmentsCleared >= 1, JSON.stringify({ stars: res.last.stars, clearXp: res.last.clearXp, xpGained: res.last.xpGained, seg: [res.last.segmentsCleared, res.segmentsCleared], souv: res.last.souvenirs }));
    check('9.13 通关写入存档：生命源境 cleared、clears=1、首通奖励 > 0、四力全通 completed=true、进行中存档结束', res.save.levels.genesis.cleared === true && res.save.levels.genesis.clears === 1 && res.last.firstClearBonus > 0 && res.save.completed === true && res.save.runActive === false && res.last.bossDefeated === true, JSON.stringify({ clears: res.save.levels.genesis.clears, first: res.last.firstClearBonus, completed: res.save.completed, run: res.save.runActive }));
    check('9.14 终章结局画面「归寂回响」：结算后自动呈现 overlay-ending（4 位伙伴位、尾声文本含「结束之后，总有新的开始」），此时 endingSeen 仍为 false', res.ui.endingVisible === true && res.ui.endingTitle.length > 2 && res.ui.endingCompanions === 4 && res.ui.endingHtml.includes('新的开始') && res.save.endingSeen === false, JSON.stringify({ title: res.ui.endingTitle, companions: res.ui.endingCompanions, endingSeen: res.save.endingSeen }));
    await shot(page, '80-12-genesis-ending.png');
    // 结局 → 回到首页
    await page.click('#btn-ending-home');
    await waitFn(page, () => window.__DINO__.state === 'menu', null, 3000);
    await page.waitForTimeout(320);
    const homeEnd = await page.evaluate(() => {
      const g = window.__DINO__;
      return { state: g.state, endingHidden: document.getElementById('overlay-ending').classList.contains('hidden'), menuVisible: !document.getElementById('screen-menu').classList.contains('hidden'), endingSeen: g.save.endingSeen, record: document.getElementById('home-record').innerText.replace(/\s+/g, ' '), level: document.getElementById('menu-level').textContent, title: document.getElementById('menu-title').textContent, xp: document.getElementById('menu-xp').textContent };
    });
    check('9.15 结局点「返回首页」：结局面板关闭、endingSeen 写入存档、回到主菜单，首页记录含生命源境通关与旅者等级 / 纪念品', homeEnd.state === 'menu' && homeEnd.endingHidden && homeEnd.menuVisible && homeEnd.endingSeen === true && homeEnd.record.includes('生命源境') && homeEnd.record.includes('旅者 Lv.') && homeEnd.record.includes('纪念品'), homeEnd.record.slice(0, 110));
    await shot(page, '80-13-home-cleared.png');
  });

  // ================================================================ 10. 终章新怪与归寂尖刺
  await step('10. 终章新怪与机关：蚀魂幽火 wisp 追击 / 击退 / 回巢，源核哨兵 sentry 蓄力远程弹 / 受击打断 / 不被击退，归寂尖刺 8 组定时升降与伤害', async () => {
    // 源码级：新怪只出现在终章路段，尖刺只有终章有
    const genSegs = Journey.getSegments('genesis');
    const wispCount = genSegs.reduce((n, sg) => n + sg.enemies.filter((e) => e.type === 'wisp').length, 0);
    const sentryCount = genSegs.reduce((n, sg) => n + sg.enemies.filter((e) => e.type === 'sentry').length, 0);
    const otherNew = LEVEL_IDS.filter((id) => id !== 'genesis').reduce((n, id) => n + Journey.getSegments(id).reduce((m, sg) => m + sg.enemies.filter((e) => e.type === 'wisp' || e.type === 'sentry').length, 0), 0);
    check('10.1 新怪编排：蚀魂幽火 wisp 与源核哨兵 sentry 只出现在终章路段（wisp ≥ 12、sentry ≥ 5，其余四关 0 只）', wispCount >= 12 && sentryCount >= 5 && otherNew === 0, `wisp=${wispCount} sentry=${sentryCount} other=${otherNew}`);
    check('10.2 归寂尖刺编排：8 组（id 唯一、宽 70~80、位置落在终章地图内、升 / 降周期均为正）；spikePhase 随周期在升起 / 落下间切换且 rise ∈ [0,1]', Journey.GENESIS_SPIKES.length === 8 && new Set(Journey.GENESIS_SPIKES.map((s) => s.id)).size === 8 && Journey.GENESIS_SPIKES.every((s) => s.w >= 70 && s.w <= 80 && s.x > 0 && s.x + s.w < 5600 && s.up > 0.8 && s.down > 0.8) && (() => { const sp = Journey.GENESIS_SPIKES[0]; const seen = { up: false, down: false }; let riseOk = true; for (let t = 0; t < sp.up + sp.down; t += 0.05) { const f = Journey.spikePhase(sp, t); if (f.up) seen.up = true; else seen.down = true; if (!(f.rise >= 0 && f.rise <= 1)) riseOk = false; if (f.up && f.warn) riseOk = false; } return seen.up && seen.down && riseOk; })(), JSON.stringify(Journey.GENESIS_SPIKES.map((s) => `${s.id}@${s.x}+${s.w} ${s.up}/${s.down}`)));

    // 运行时：森林无尖刺；终章 8 组尖刺与升降采样（森林里也顺便验证普通关卡无尖刺）
    await bootWithSave(page, saveForLevel('forest'));
    await startRun(page, 'forest');
    const noSpike = await page.evaluate(() => ({ spikes: window.__DINO__.debug.snapshot().spikes.length, hazards: window.__DINO__._segmentHazardCount || 0 }));
    check('10.3 非终章关卡不生成归寂尖刺（森林尖刺 0 组）', noSpike.spikes === 0, JSON.stringify(noSpike));

    // 用森林关卡隔离测试 wisp / sentry 行为
    await clearMobs(page);
    await tpSafe(page, 380);
    await place(page, 380, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
    await page.waitForTimeout(180);
    // —— 蚀魂幽火 wisp：靠近时贴向玩家，受击被击退，远离时飘回巢穴
    const wispId = await page.evaluate(() => window.__DINO__.debug.spawnEnemy({ type: 'wisp', cx: 600, cy: 300, speed: 90, range: 260, hp: 2, drop: 2 }));
    await page.waitForTimeout(120);
    const wisp0 = await page.evaluate((id) => { const e = window.__DINO__.debug.snapshot().enemiesAlive.find((x) => x.id === id); return { x: e.x, y: e.y, hp: e.hp, maxHp: e.maxHp, type: e.type }; }, wispId);
    await page.waitForTimeout(420);
    const wisp1 = await page.evaluate((id) => { const e = window.__DINO__.debug.snapshot().enemiesAlive.find((x) => x.id === id); return { x: e.x, y: e.y, hp: e.hp }; }, wispId);
    check('10.4 蚀魂幽火 wisp：玩家在范围内时缓慢贴向玩家（x 向玩家方向移动 > 12px），基础生命 / 类型正确', wisp0.type === 'wisp' && wisp0.hp === 2 && wisp1.x < wisp0.x - 12 && wisp1.y > wisp0.y, JSON.stringify({ w0: wisp0, w1: wisp1 }));
    await page.evaluate((id) => { const g = window.__DINO__; g.debug.setHp(g.maxHp); g.debug.hurtEnemy(id, 1); }, wispId);
    await page.waitForTimeout(30);
    const wHitA = await page.evaluate((id) => { const e = window.__DINO__.debug.snapshot().enemiesAlive.find((x) => x.id === id); return { x: e.x, hp: e.hp }; }, wispId);
    await page.waitForTimeout(130);
    const wHitB = await page.evaluate((id) => { const e = window.__DINO__.debug.snapshot().enemiesAlive.find((x) => x.id === id); return { x: e.x, hp: e.hp }; }, wispId);
    check('10.5 wisp 受击：掉 1 点生命并被击退（沿攻击方向位移 > 1px）', wHitA.hp === 1 && wHitB.x > wHitA.x + 1, JSON.stringify({ a: wHitA, b: wHitB }));
    await tpSafe(page, 320);
    await page.waitForTimeout(120);
    const wHome0 = await page.evaluate((id) => { const e = window.__DINO__.debug.snapshot().enemiesAlive.find((x) => x.id === id); return { x: e.x, y: e.y }; }, wispId);
    await page.waitForTimeout(520);
    const wHome1 = await page.evaluate((id) => { const e = window.__DINO__.debug.snapshot().enemiesAlive.find((x) => x.id === id); return { x: e.x, y: e.y }; }, wispId);
    check('10.6 wisp：玩家离开范围后飘回巢穴（x 向 585 靠拢 / 上浮回 y≈285）', (wHome1.x < wHome0.x - 6 || wHome1.y < wHome0.y - 6) && Math.abs(wHome1.y - 285) <= Math.abs(wHome0.y - 285), JSON.stringify({ before: wHome0, after: wHome1 }));
    await page.evaluate((id) => window.__DINO__.debug.removeEnemy(id), wispId);

    // —— 源核哨兵 sentry：固定炮台，蓄力 0.55s 后发弹，受击打断蓄力且不被击退
    await tpSafe(page, 420);
    await place(page, 420, 426, { facing: 1, onGround: true, vx: 0, vy: 0 });
    await page.waitForTimeout(100);
    const sentryId = await page.evaluate(() => window.__DINO__.debug.spawnEnemy({ type: 'sentry', x: 620, y: 424, hp: 4, range: 420, cooldown: 2.4, drop: 3 }));
    const sen0 = await page.evaluate((id) => { const e = window.__DINO__.debug.snapshot().enemiesAlive.find((x) => x.id === id); return { x: e.x, y: e.y, hp: e.hp, type: e.type, state: e.state }; }, sentryId);
    await waitFn(page, (id) => { const e = window.__DINO__.debug.snapshot().enemiesAlive.find((x) => x.id === id); return Boolean(e && e.charge > 0); }, sentryId, 3200);
    const senCharge = await page.evaluate((id) => ({ proj: window.__DINO__.debug.snapshot().enemyProjectiles, kinds: window.__DINO__.debug.snapshot().enemyProjectileKinds, e: window.__DINO__.debug.snapshot().enemiesAlive.find((x) => x.id === id) }), sentryId);
    check('10.7 源核哨兵 sentry：固定站位、进入射程后蓄力（charge > 0，蓄力期间尚未发弹）', sen0.type === 'sentry' && sen0.hp === 4 && senCharge.e?.charge > 0 && senCharge.proj === 0, JSON.stringify({ x: senCharge.e?.x, charge: +(senCharge.e?.charge || 0).toFixed(2), proj: senCharge.proj }));
    await waitFn(page, (n) => window.__DINO__.debug.snapshot().enemyProjectiles > n, senCharge.proj, 1600);
    const senShot = await page.evaluate(() => ({ proj: window.__DINO__.debug.snapshot().enemyProjectiles, kinds: window.__DINO__.debug.snapshot().enemyProjectileKinds }));
    check('10.8 蓄力结束发射源核弹：敌方弹幕数量增加（含哨兵的弹体）', senShot.proj >= 1 && senShot.proj > 0, `proj=${senShot.proj} kinds=${JSON.stringify(senShot.kinds)}`);
    // 清理飞行中的弹幕，等待哨兵下一轮蓄力，再测试「受击打断 + 不被击退」
    await page.waitForTimeout(1700);
    await waitFn(page, (id) => { const e = window.__DINO__.debug.snapshot().enemiesAlive.find((x) => x.id === id); return Boolean(e && e.charge > 0.12); }, sentryId, 3600);
    const beforeHit = await page.evaluate((id) => { const e = window.__DINO__.debug.snapshot().enemiesAlive.find((x) => x.id === id); return { x: e.x, hp: e.hp, charge: e.charge }; }, sentryId);
    await page.evaluate((id) => window.__DINO__.debug.hurtEnemy(id, 1), sentryId);
    await page.waitForTimeout(60);
    const afterHit = await page.evaluate((id) => { const e = window.__DINO__.debug.snapshot().enemiesAlive.find((x) => x.id === id); return { x: e.x, hp: e.hp, charge: e.charge }; }, sentryId);
    await page.waitForTimeout(160);
    const afterWait = await page.evaluate((id) => { const e = window.__DINO__.debug.snapshot().enemiesAlive.find((x) => x.id === id); return { x: e.x, hp: e.hp, charge: e.charge }; }, sentryId);
    check('10.9 sentry 蓄力中受击：蓄力被打断（charge 归 0）、掉 1 点生命，且位置不变（固定炮台不被击退）', beforeHit.charge > 0.1 && afterHit.hp === beforeHit.hp - 1 && afterHit.charge === 0 && afterHit.x === beforeHit.x && afterWait.x === beforeHit.x, JSON.stringify({ before: beforeHit, after: afterHit, wait: afterWait }));
    await page.evaluate((id) => window.__DINO__.debug.removeEnemy(id), sentryId);

    // —— 终章运行时尖刺：8 组、升降循环、升起时踩中掉血、站在旁边不受伤害
    await bootWithSave(page, saveForLevel('genesis'));
    await startRun(page, 'genesis');
    await clearMobs(page);
    await skipDialogs(page);
    const sp0 = await snap(page);
    const spSrc = Journey.GENESIS_SPIKES;
    check('10.10 终章运行时生成 8 组归寂尖刺，位置 / 宽度与编排一致，rise ∈ [0,1]', sp0.spikes.length === 8 && sp0.spikes.every((s, i) => s.id === spSrc[i].id && s.x === spSrc[i].x && s.w === spSrc[i].w && s.rise >= 0 && s.rise <= 1), JSON.stringify(sp0.spikes.map((s) => [s.id, s.x, s.up, s.rise])));
    // 采样 spike_1 一个完整周期（1.5 + 1.3 = 2.8 秒）
    const samples = await page.evaluate(() => new Promise((resolve) => {
      const out = [];
      const t = setInterval(() => {
        const s = window.__DINO__.debug.snapshot().spikes[0];
        out.push({ up: s.up, rise: s.rise });
        if (out.length >= 34) { clearInterval(t); resolve(out); }
      }, 95);
    }));
    const seenUp = samples.some((x) => x.up === true);
    const seenDown = samples.some((x) => x.up === false);
    const maxRise = Math.max(...samples.map((x) => (x.up ? x.rise : 0)));
    const minRise = Math.min(...samples.map((x) => x.rise));
    check('10.11 尖刺定时升降：2.8 秒周期内既出现升起（up=true）也出现落下（up=false），升起过程 rise 最高 > 0.55、落下时回到 0', seenUp && seenDown && maxRise > 0.55 && minRise === 0, `samples=${samples.filter((x) => x.up).length} up / maxRise=${maxRise}`);
    // 升起时：旁边 50px 处安全，踩到尖刺上扣 1 生命
    const sp = spSrc[0];
    await page.evaluate(() => { const g = window.__DINO__; g.debug.setHp(5); g.debug.clearInvuln(); });
    await waitFn(page, () => { const s = window.__DINO__.debug.snapshot().spikes[0]; return s.up === true && s.rise > 0.7; }, null, 3600);
    await page.evaluate((x) => { const g = window.__DINO__; g.dino.invulnTimer = 0; g.debug.setPlayerPosition(x, 426, { onGround: true, vx: 0, vy: 0 }); }, sp.x - 52);
    await page.waitForTimeout(260);
    const safeNear = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { hp: s.hp, spike: s.spikes[0] }; });
    check('10.12 尖刺升起时站在其右侧 52px 外：安全不掉血', safeNear.hp === 5, JSON.stringify({ hp: safeNear.hp }));
    await page.evaluate((x) => { const g = window.__DINO__; g.debug.setPlayerPosition(x, 426, { onGround: true, vx: 0, vy: 0 }); g.dino.invulnTimer = 0; }, sp.x + 20);
    let spikeHit = null;
    try {
      await waitFn(page, () => window.__DINO__.debug.snapshot().hp <= 4, null, 900);
      spikeHit = true;
    } catch { spikeHit = false; }
    const hitInfo = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { hp: s.hp, state: s.state, spike: s.spikes[0] }; });
    check('10.13 尖刺升起时踩到尖刺：扣 1 点生命（5 → 4，来源归寂尖刺），并获得受伤无敌', spikeHit && hitInfo.hp === 4 && hitInfo.state === 'playing', JSON.stringify(hitInfo));
  });

  // ================================================================ 11. 五关通关 / 试炼 / 结算
  await step('11. 五关通关、试炼与结算：四关通关结算（旅者经验 / 纪念品统计）、继续冒险、试炼 Lv.1 奖励加成与 Lv.2 递增', async () => {
    const titles = { forest: '冒险成功！', ice: '洞穴通关！', volcano: '火山通关！', sky: '天空通关！' };
    const wakeAt = { forest: 6100, ice: 4460, volcano: 4740, sky: 4510 };
    for (const def of LEVELS.filter((d) => d.id !== 'genesis')) {
      const levelId = def.id;
      await bootWithSave(page, saveForLevel(levelId));
      await startRun(page, levelId, { skip: false });
      const s0 = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { s, skipVisible: !document.getElementById('dialog-skip').classList.contains('hidden') }; });
      const mul = Balance.enemyHpMul(levelId, 0);
      const wantBoss = Balance.scaleEnemyHp(def.bossHp, mul, { boss: true });
      check(`11.1 [${levelId}] 标准开局：世界旁白 world_${levelId} 播放中（跳过按钮含 X），Boss 沉睡、生命 ${wantBoss}、试炼 Lv.0、二段跳上限 2`, s0.s.dialog?.id === `world_${levelId}` && s0.s.dialogPhase === true && s0.skipVisible && s0.s.bossState === 'sleep' && s0.s.bossHp === wantBoss && s0.s.trialTier === 0 && s0.s.maxJumps === 2, JSON.stringify({ dialog: s0.s.dialog?.id, boss: s0.s.bossHp }));
      await skipDialogs(page);
      if (levelId === 'ice') {
        const c = await page.evaluate(() => { const g = window.__DINO__; const c0 = g.level.crystals?.[0]; return c0 ? { id: c0.id, x: c0.x, y: c0.y } : null; });
        check('11.2 [ice] 冰晶钥匙 crystal_1 位于雪鸮哨塔高台（x=4065, y=204），拾取后可解除晶柱结界', Boolean(c) && c.id === 'crystal_1' && c.x === 4065 && c.y === 204, JSON.stringify(c));
        await tpSafe(page, c.x - 13, c.y - 20);
        await waitFn(page, () => window.__DINO__.debug.snapshot().collectedIds.includes('crystal_1'), null, 1600);
        const gotCrystal = await snapshotCrystals(page);
        check('11.2 [ice] 拾取冰晶钥匙：collectedIds 含 crystal_1，冰晶 / 冰块机关解除', gotCrystal.collected === true && gotCrystal.onMap === 0, JSON.stringify(gotCrystal));
      }
      await tpSafe(page, wakeAt[levelId]);
      await page.waitForTimeout(260);
      await clearMobs(page);
      await waitFn(page, () => window.__DINO__.debug.snapshot().bossAwake === true, null, 2800);
      await page.waitForTimeout(200);
      const wake = await page.evaluate((code) => {
        const s = window.__DINO__.debug.snapshot();
        return { dialog: s.dialog?.id || null, phase: s.dialogPhase, skipVisible: !document.getElementById('dialog-skip').classList.contains('hidden'), barHidden: document.getElementById('boss-bar').classList.contains('hidden'), bossName: document.getElementById('boss-name').textContent, hpText: document.getElementById('boss-hp-text').textContent, bossAwake: s.bossAwake, bossHp: s.bossHp, toast: document.getElementById('toast').textContent };
      }, BOSS_CODEX[levelId]);
      check(`11.3 [${levelId}] 越过触发线唤醒 Boss：先播放初醒对话 boss_${levelId === 'forest' ? 'moss' : levelId === 'ice' ? 'frost' : levelId === 'volcano' ? 'lava' : 'sky'}_intro（对话阶段 + 跳过提示），血条显示「${def.bossName.split(' · ')[0]}」与 ${wantBoss}`, wake.bossAwake === true && wake.dialog === `boss_${levelId === 'forest' ? 'moss' : levelId === 'ice' ? 'frost' : levelId === 'volcano' ? 'lava' : 'sky'}_intro` && wake.phase === true && wake.skipVisible && !wake.barHidden && wake.bossName.includes(def.bossName.split(' · ')[0]) && wake.hpText.includes(String(wantBoss)), JSON.stringify({ dialog: wake.dialog, name: wake.bossName, hp: wake.hpText }));
      await page.keyboard.press('x');
      await page.waitForTimeout(200);
      await page.evaluate(() => { const g = window.__DINO__; g.debug.setHp(2); g.debug.clearInvuln(); });
      const preKill = await page.evaluate(() => { const g = window.__DINO__; const before = g.debug.snapshot().xp; g.debug.hurtBoss(999); return { before }; });
      await page.waitForTimeout(320);
      const postKill = await page.evaluate(() => {
        const s = window.__DINO__.debug.snapshot();
        return { bossDefeated: s.bossDefeated, barrierOpen: s.barrierOpen, gateOpen: s.gateOpen, bossHp: s.bossHp, hp: s.hp, xp: s.xp, codex: s.codex, toast: document.getElementById('toast').textContent, barHidden: document.getElementById('boss-bar').classList.contains('hidden'), dialog: s.dialog?.id || null, phase: s.dialogPhase, state: s.state };
      });
      const code = levelId === 'forest' ? 'moss' : levelId === 'ice' ? 'frost' : levelId === 'volcano' ? 'lava' : 'sky';
      check(`11.4 [${levelId}] 击败 Boss：屏障消散、大门开启、图鉴收录 ${BOSS_CODEX[levelId]}、生命 +1（2 → 3）、血条隐藏、经验 +${Meta.XP.bossTier}、播放和解对话 boss_${code}_outro（可跳过）`, postKill.bossDefeated && postKill.barrierOpen && postKill.gateOpen && postKill.bossHp === 0 && postKill.hp === 3 && postKill.xp === preKill.before + Meta.XP.bossTier && postKill.codex.includes(BOSS_CODEX[levelId]) && postKill.barHidden && postKill.dialog === `boss_${code}_outro` && postKill.phase === true && postKill.state === 'playing', JSON.stringify({ defeated: postKill.bossDefeated, codex: postKill.codex, dialog: postKill.dialog, xp: [preKill.before, postKill.xp] }));
      await page.keyboard.press('x');
      await page.waitForTimeout(200);
      // 终点之门 → 结算
      await tpSafe(page, TWEAKED[levelId].gate.triggerX - 80);
      await page.waitForTimeout(70);
      await page.keyboard.down('ArrowRight');
      await waitFn(page, () => ['victory', 'result'].includes(window.__DINO__.state), null, 3600);
      await page.keyboard.up('ArrowRight');
      await waitFn(page, () => window.__DINO__.state === 'result', null, 5200);
      await page.waitForTimeout(420);
      const res = await page.evaluate(() => {
        const g = window.__DINO__;
        const s = g.debug.snapshot();
        const el = (id) => document.getElementById(id);
        const t = (id) => (el(id)?.innerText || '').replace(/\s+/g, ' ').trim();
        return { state: s.state, resultType: s.resultType, last: s.lastResult, xp: s.xp, title: t('result-title'), kicker: t('result-kicker'), desc: t('result-desc'), stats: document.querySelectorAll('#result-stats .result-stat').length, statsText: t('result-stats'), score: t('result-score'), unlock: t('result-unlock'), stars: t('result-stars'), nextHidden: el('btn-result-next').classList.contains('hidden'), nextText: t('btn-result-next'), endingHidden: el('overlay-ending').classList.contains('hidden'), companionHidden: el('result-companion').classList.contains('hidden'), companionHtml: el('result-companion').innerHTML.trim(), save: { levels: s.saveLevels, endingSeen: s.endingSeen, runActive: s.saveRunActive }, starsText: t('result-stars') };
      });
      check(`11.5 [${levelId}] 走进终点之门进入结算：标题「${titles[levelId]}」、STAGE CLEAR、5 张统计卡（含旅者经验 / 纪念品）、无结局画面、无伙伴卡片`, res.state === 'result' && res.resultType === 'win' && res.last?.won === true && res.last?.levelId === levelId && res.title === titles[levelId] && (levelId === 'forest' ? res.kicker === 'ADVENTURE COMPLETE' : res.kicker === 'STAGE CLEAR') && res.stats === 5 && res.statsText.includes('旅者经验') && res.statsText.includes('纪念品') && res.endingHidden && res.companionHidden && res.companionHtml === '' && res.last.companion == null && res.last.companions.length === 0 && res.last.party.length === 0 && res.unlock.includes('纪念品收藏'), `${res.kicker} / ${res.title} / ${res.statsText.slice(0, 50)}`);
      check(`11.6 [${levelId}] 结算旅者经验：clearXp = 40 + 18 × 星级 + 30（首通），score 区显示「旅者 Lv.·称号·经验·肃清路段 n 段」，星级说明含限时 ${Math.floor(def.parTime / 60)}:${String(def.parTime % 60).padStart(2, '0')}`, res.last.clearXp === Meta.XP.clearBase + Meta.XP.clearPerStar * res.last.stars + Meta.XP.firstClear && res.last.xpGained >= res.last.clearXp && res.score.includes('旅者 Lv.') && res.score.includes('肃清路段') && res.score.includes('经验') && res.starsText.includes('限时') && res.last.parTime === def.parTime && res.last.profile && res.last.profile.xp === res.xp, JSON.stringify({ stars: res.last.stars, clearXp: res.last.clearXp, xpGained: res.last.xpGained, score: res.score.slice(-70) }));
      const nextId = Balance.LEVEL_ORDER[Balance.LEVEL_ORDER.indexOf(levelId) + 1];
      check(`11.7 [${levelId}] 通关存档与解锁：${levelId} cleared / clears=1、首通奖励 > 0、下一关 ${nextId} 已解锁并出现「继续冒险」、进行中存档结束`, res.save.levels[levelId].cleared === true && res.save.levels[levelId].clears === 1 && res.last.firstClearBonus > 0 && res.last.nextLevelId === nextId && res.last.nextUnlocked === true && !res.nextHidden && res.nextText === '继续冒险' && res.save.runActive === false && res.last.bossDefeated === true, JSON.stringify({ next: [res.last.nextLevelId, res.last.nextUnlocked], hidden: res.nextHidden }));
      await shot(page, `80-14-${levelId}-result.png`);
      if (levelId === 'forest') {
        await page.click('#btn-result-next');
        await waitFn(page, () => window.__DINO__.state === 'playing', null, 3500);
        await blur(page);
        await page.waitForTimeout(260);
        const nx = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { level: s.levelId, trial: s.trialTier, mul: s.enemyHpMul, boss: s.bossHp, bossHpBase: s.bossHp, segs: s.segments.length, camp: s.camp?.partnerId, dialog: s.dialog?.id || null, phase: s.dialogPhase, skipVisible: !document.getElementById('dialog-skip').classList.contains('hidden') }; });
        check('11.8 森林结算点「继续冒险」进入冰雪洞穴：标准难度 ×1.15、Boss 28、10 个路段、霜霜营地，世界旁白 world_ice 播放中可跳过', nx.level === 'ice' && nx.trial === 0 && nx.mul === 1.15 && nx.boss === 28 && nx.segs === 10 && nx.camp === 'frost' && nx.dialog === 'world_ice' && nx.phase === true && nx.skipVisible, JSON.stringify(nx));
      }
      if (levelId === 'sky') {
        await page.click('#btn-result-next');
        await waitFn(page, () => window.__DINO__.state === 'playing', null, 3500);
        await blur(page);
        await page.waitForTimeout(280);
        const nxg = await page.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { level: s.levelId, trial: s.trialTier, mul: s.enemyHpMul, bossHp: s.bossHp, bossCount: s.bossCount, segs: s.segments.length, camp: s.camp?.partnerId, bossTier: s.bossTier }; });
        check('11.9 苍穹之境结算点「继续冒险」进入终章生命源境：倍率 ×1.70、首任守护者寂影 41/120、三守护者连战、12 个路段', nxg.level === 'genesis' && nxg.trial === 0 && nxg.mul === 1.7 && nxg.bossHp === 41 && nxg.bossCount === 3 && nxg.bossTier === 1 && nxg.segs === 12 && nxg.camp === 'moss', JSON.stringify(nxg));
        await skipDialogs(page);
        await page.click('#btn-pause');
        await waitFn(page, () => window.__DINO__.state === 'paused', null, 1200);
        await page.waitForSelector('#overlay-pause', { state: 'visible' });
        await page.click('#btn-pause-home');
        await waitFn(page, () => window.__DINO__.state === 'menu', null, 1600);
        await page.waitForTimeout(200);
      }
    }

    // 试炼难度：通关 1 次 → Lv.1（+15% 生命，奖励 +30%）
    await bootWithSave(page, saveForLevel('forest', { clears: 1 }));
    const home = await page.evaluate(() => ({ record: document.getElementById('home-record').innerText.replace(/\s+/g, ' '), level: document.getElementById('menu-level').textContent }));
    check('11.10 通关 1 次后首页冒险日志显示「试炼 Lv.1」与旅者档案', home.record.includes('试炼 Lv.1') && home.level.startsWith('Lv.'), home.record.slice(0, 100));
    await page.click('#btn-map');
    await page.waitForSelector('#overlay-adventure', { state: 'visible' });
    await page.click('#overlay-adventure .adv-tab[data-tab="levels"]');
    await page.waitForTimeout(240);
    const trialCard = await page.evaluate(() => { const el = document.querySelector('#adv-body .level-trial[data-trial="1"]'); return { text: el ? el.innerText.replace(/\s+/g, ' ') : '', cards: document.querySelectorAll('#adv-body .level-trial').length }; });
    check('11.11 手册「关卡选择」森林卡片显示：试炼 Lv.1 · 生命 ×1.15 · 通关奖励 +30%', trialCard.text.includes('试炼 Lv.1') && trialCard.text.includes('×1.15') && trialCard.text.includes('+30%'), trialCard.text);
    await page.click('#overlay-adventure [data-close="adventure"]');
    await page.waitForSelector('#overlay-adventure', { state: 'hidden' });
    await startRun(page, 'forest');
    const sT = await snap(page);
    const hud = await page.evaluate(() => ({ hidden: document.getElementById('hud-trial').classList.contains('hidden'), text: document.getElementById('hud-trial-text').textContent, title: document.getElementById('hud-trial').getAttribute('title') || '' }));
    check('11.12 森林试炼 Lv.1 开局：敌人生命 ×1.15（Boss 18 → 21），HUD 徽章「试炼 Lv.1」提示 ×1.15 与奖励 +30%', sT.trialTier === 1 && sT.enemyHpMul === 1.15 && sT.bossHp === 21 && !hud.hidden && hud.text === '试炼 Lv.1' && hud.title.includes('×1.15') && hud.title.includes('+30%'), JSON.stringify({ mul: sT.enemyHpMul, boss: sT.bossHp, hud }));
    await tpSafe(page, 6100);
    await page.waitForTimeout(240);
    await clearMobs(page);
    await waitFn(page, () => window.__DINO__.debug.snapshot().bossAwake === true, null, 2600);
    await skipDialogs(page);
    await page.evaluate(() => { const g = window.__DINO__; g.debug.setHp(2); g.debug.clearInvuln(); g.debug.hurtBoss(999); });
    await waitFn(page, () => window.__DINO__.debug.snapshot().bossDefeated === true, null, 1800);
    await skipDialogs(page);
    await tpSafe(page, TWEAKED.forest.gate.triggerX - 80);
    await page.waitForTimeout(70);
    await page.keyboard.down('ArrowRight');
    await waitFn(page, () => ['victory', 'result'].includes(window.__DINO__.state), null, 3600);
    await page.keyboard.up('ArrowRight');
    await waitFn(page, () => window.__DINO__.state === 'result', null, 5200);
    await page.waitForTimeout(400);
    const win = await page.evaluate(() => {
      const g = window.__DINO__;
      const s = g.debug.snapshot();
      return { last: s.lastResult, clears: s.saveLevels.forest.clears, score: document.getElementById('result-score').innerText.replace(/\s+/g, ' '), scoreXp: document.querySelector('#result-score .score-xp')?.textContent || '' };
    });
    const baseReward = win.last ? win.last.rewardTotal - win.last.trialBonus : 0;
    check('11.13 森林试炼 Lv.1 通关：结算含「试炼 Lv.1 +N」（trialBonus = 基础奖励 × 30%）、rewardTotal = 基础 + 试炼加成，并显示旅者经验进度', win.last.trialTier === 1 && win.last.trialBonus > 0 && Math.abs(win.last.trialBonus - Math.round(baseReward * 0.3)) <= 1 && win.last.rewardTotal === baseReward + win.last.trialBonus && win.score.includes('试炼 Lv.1') && win.last.xpGained >= win.last.clearXp && win.scoreXp.includes('旅者 Lv.'), JSON.stringify({ baseReward, bonus: win.last.trialBonus, total: win.last.rewardTotal, xp: win.last.clearXp }));
    check('11.14 试炼通关后通关次数 1 → 2，无伙伴加入提示与伙伴卡片', win.clears === 2 && win.last.companion == null && win.last.companions.length === 0 && win.last.party.length === 0, JSON.stringify({ clears: win.clears }));
    await page.click('#btn-result-retry');
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 3200);
    await blur(page);
    await page.waitForTimeout(260);
    const lv2 = await snap(page);
    check('11.15 结算点「重新挑战」进入森林试炼 Lv.2：敌人生命 ×1.30、Boss 23、HUD 显示 Lv.2', lv2.trialTier === 2 && lv2.enemyHpMul === 1.3 && lv2.bossHp === 23 && (await text(page, '#hud-trial-text')) === '试炼 Lv.2' && lv2.levelId === 'forest', JSON.stringify({ tier: lv2.trialTier, mul: lv2.enemyHpMul, boss: lv2.bossHp }));
    await skipDialogs(page);
    await page.click('#btn-pause');
    await waitFn(page, () => window.__DINO__.state === 'paused', null, 1200);
    await page.waitForSelector('#overlay-pause', { state: 'visible' });
    await page.click('#btn-pause-home');
    await waitFn(page, () => window.__DINO__.state === 'menu', null, 1500);
    await page.waitForTimeout(180);
  });

  // ================================================================ 12. 暂停 / HUD / 静音 / 失败结算 / 重置存档
  await step('12. 暂停 / HUD 按钮 / 静音 / 失败结算 / 重置存档（8.0 重置包含旅者等级、纪念品与已购商品）', async () => {
    const sv = saveForLevel('forest', { wallet: 50, evo: 2 });
    sv.xp = 75;
    sv.shopOwned = ['souv_forest_pin'];
    sv.collection.souvenirs = ['forest_memento_1'];
    await bootWithSave(page, sv);
    await startRun(page, 'forest');
    await clearMobs(page);
    await tpSafe(page, 300);
    await page.waitForTimeout(140);
    // 清怪本身会带来击杀 / 肃清路段经验，这里以清怪后的实际经验为基准做后续断言
    const xpBase = (await snap(page)).xp;
    const xpInfo = Meta.profileInfo(xpBase);
    const home0 = await page.evaluate(() => ({ level: document.getElementById('menu-level').textContent }));
    // Esc 暂停
    await page.keyboard.press('Escape');
    await waitFn(page, () => window.__DINO__.state === 'paused', null, 1200);
    await page.waitForTimeout(100);
    check('12.1 Esc 暂停并弹出暂停面板', await visible(page, '#overlay-pause'));
    const p1 = await snap(page);
    const c1 = await dataUrl(page);
    await page.waitForTimeout(520);
    const p2 = await snap(page);
    const c2 = await dataUrl(page);
    check('12.2 暂停时关卡时间、角色坐标与画面完全冻结', Math.abs(p2.time - p1.time) < 0.0001 && p2.player.x === p1.player.x && p2.player.y === p1.player.y && c1 === c2, `dt=${(p2.time - p1.time).toFixed(4)} sameCanvas=${c1 === c2}`);
    await shot(page, '80-15-pause.png');
    await page.keyboard.press('Escape');
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 1200);
    await page.waitForTimeout(320);
    const p3 = await snap(page);
    check('12.3 再次按 Esc 恢复游戏：面板关闭、计时继续', p3.state === 'playing' && p3.time > p1.time + 0.15 && !(await visible(page, '#overlay-pause')), `dt=${(p3.time - p1.time).toFixed(2)}s`);

    // HUD 暂停按钮 → 重新开始
    await page.click('#btn-pause');
    await waitFn(page, () => window.__DINO__.state === 'paused', null, 1200);
    await page.waitForSelector('#overlay-pause', { state: 'visible' });
    await page.click('#btn-restart');
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 1200);
    await blur(page);
    await page.waitForTimeout(280);
    await skipDialogs(page);
    const sRestart = await snap(page);
    check('12.4 暂停面板「重新开始」：重置本局（金币 0、检查点 0、生命回满、二段跳上限 2、伙伴不出战）并关闭面板', sRestart.state === 'playing' && sRestart.time < 1.2 && sRestart.coins === 0 && sRestart.checkpointIndex === 0 && sRestart.maxJumps === 2 && sRestart.companions.length === 0 && sRestart.hp === sRestart.maxHp && !(await visible(page, '#overlay-pause')), JSON.stringify({ t: +sRestart.time.toFixed(2), coins: sRestart.coins, cp: sRestart.checkpointIndex, jumps: sRestart.maxJumps }));

    // 暂停 → 返回主菜单 → 首页记录（旅者 Lv. / 纪念品）→ 继续游戏
    await page.click('#btn-pause');
    await waitFn(page, () => window.__DINO__.state === 'paused', null, 1200);
    await page.waitForSelector('#overlay-pause', { state: 'visible' });
    await page.click('#btn-pause-home');
    await waitFn(page, () => window.__DINO__.state === 'menu', null, 1600);
    await page.waitForTimeout(240);
    const home = await page.evaluate(() => ({
      menu: !document.getElementById('screen-menu').classList.contains('hidden'),
      hudHidden: document.getElementById('hud').classList.contains('hidden'),
      pauseHidden: document.getElementById('overlay-pause').classList.contains('hidden'),
      contDisabled: document.getElementById('btn-continue').disabled,
      contSub: document.getElementById('continue-sub').textContent,
      record: document.getElementById('home-record').innerText.replace(/\s+/g, ' '),
      level: document.getElementById('menu-level').textContent,
      title: document.getElementById('menu-title').textContent,
      xp: document.getElementById('menu-xp').textContent,
      wallet: document.getElementById('menu-wallet').textContent,
    }));
    check('12.5 暂停面板「返回主菜单」回到首页：HUD / 暂停面板隐藏、继续按钮可用（第 1 段）、冒险日志含冒险日志 / 旅者 Lv. / 纪念品 n/15 / 商店收藏', home.menu && home.hudHidden && home.pauseHidden && !home.contDisabled && home.contSub.includes('第 1 段') && home.record.includes('冒险日志') && home.record.includes('旅者 Lv.') && home.record.includes('纪念品') && home.record.includes('商店收藏') && home.level === `Lv.${xpInfo.level}` && home.title === xpInfo.title && home.xp === `${xpInfo.cur} / ${xpInfo.need}` && home.wallet === '50', `${home.contSub} | ${home.level} ${home.xp} | ${home.record.slice(0, 86)}`);
    await shot(page, '80-16-menu-record.png');
    await page.click('#btn-continue');
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 3000);
    await blur(page);
    await page.waitForTimeout(240);
    await skipDialogs(page);
    const s = await snap(page);
    check('12.6 从首页继续游戏：进行中存档保留、旅者经验 / 纪念品 / 已购商品不回退、检查点 0、伙伴不出战', s.state === 'playing' && s.saveRunActive === true && s.time < 3 && s.hp === 5 && s.checkpointIndex === 0 && s.maxJumps === 2 && s.companions.length === 0 && s.xp === xpBase && s.souvenirsOwned.includes('forest_memento_1') && s.shopOwned.includes('souv_forest_pin'), JSON.stringify({ xp: s.xp, souv: s.souvenirsOwned, shop: s.shopOwned }));

    // HUD 静音按钮
    await page.click('#btn-mute');
    await page.waitForTimeout(110);
    let sMute = await snap(page);
    const muteOn = await page.evaluate(() => { const b = document.getElementById('btn-mute'); return { pressed: b.getAttribute('aria-pressed'), text: b.textContent.trim(), cls: b.classList.contains('is-muted') }; });
    check('12.7 HUD 静音按钮：切到静音（settings.muted=true 且写入存档、按钮「音效 关」、aria-pressed=true）', sMute.settings.muted === true && (await readSave(page)).settings.muted === true && muteOn.pressed === 'true' && muteOn.text === '音效 关' && muteOn.cls, JSON.stringify(muteOn));
    await page.click('#btn-mute');
    await page.waitForTimeout(110);
    sMute = await snap(page);
    const muteOff = await page.evaluate(() => { const b = document.getElementById('btn-mute'); return { pressed: b.getAttribute('aria-pressed'), text: b.textContent.trim() }; });
    check('12.8 再次点击静音按钮恢复声音（音效 开）并写回存档', sMute.settings.muted === false && (await readSave(page)).settings.muted === false && muteOff.pressed === 'false' && muteOff.text === '音效 开', JSON.stringify(muteOff));

    // 失败结算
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
    const sLose = await snap(page);
    const loseUi = await page.evaluate(() => {
      const t = (id) => (document.getElementById(id)?.innerText || '').replace(/\s+/g, ' ').trim();
      const el = (id) => document.getElementById(id);
      return { overlayVisible: !el('overlay-result').classList.contains('hidden'), title: t('result-title'), kicker: t('result-kicker'), desc: t('result-desc'), stats: document.querySelectorAll('#result-stats .result-stat').length, score: t('result-score'), unlock: t('result-unlock'), retryText: t('btn-result-retry'), homeText: t('btn-result-home'), nextHidden: el('btn-result-next').classList.contains('hidden'), companionHidden: el('result-companion').classList.contains('hidden'), companionHtml: el('result-companion').innerHTML.trim(), endingHidden: el('overlay-ending').classList.contains('hidden'), hudHidden: el('hud').classList.contains('hidden'), dialogHidden: el('dialog').classList.contains('hidden') };
    });
    check('12.9 生命归零进入失败结算：state=result、resultType=lose、hp=0、被击杀来源记录', death.hp === 0 && sLose.state === 'result' && sLose.resultType === 'lose' && sLose.lastResult?.won === false && sLose.lastResult?.levelId === 'forest' && sLose.hp === 0, JSON.stringify({ death, state: sLose.state, type: sLose.resultType }));
    check('12.10 失败面板：「游戏结束」/ ADVENTURE FAILED / 止步描述 / 3 张统计卡 / 重新挑战 + 返回主菜单，无继续冒险、无伙伴卡片、无结局画面', loseUi.overlayVisible && loseUi.title === '游戏结束' && loseUi.kicker.includes('FAILED') && loseUi.desc.includes('倒下了') && loseUi.stats === 3 && loseUi.score.includes('止步于') && loseUi.retryText === '重新挑战' && loseUi.homeText === '返回主菜单' && loseUi.nextHidden && loseUi.companionHidden && loseUi.companionHtml === '' && loseUi.endingHidden && loseUi.hudHidden && loseUi.dialogHidden, `${loseUi.kicker} / ${loseUi.title}`);
    check('12.11 失败保留本次金币：7 枚存入钱包并清除进行中存档（等级 / 最佳纪录 / 旅者经验 / 纪念品保留）', sLose.wallet === walletBefore + 7 && sLose.lastResult?.walletGained === 7 && loseUi.unlock.includes('已存入钱包') && loseUi.unlock.includes('+7') && sLose.saveRunActive === false && (await readSave(page)).run === null && sLose.saveLevels.forest.cleared === false && sLose.xp === xpBase && sLose.souvenirsOwned.includes('forest_memento_1'), JSON.stringify({ walletBefore, wallet: sLose.wallet, xp: sLose.xp, unlock: loseUi.unlock.slice(0, 64) }));
    await shot(page, '80-17-result-lose.png');
    await page.click('#btn-result-retry');
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 3200);
    await blur(page);
    await skipDialogs(page);
    await page.waitForTimeout(200);
    const sRetry = await snap(page);
    check('12.12 失败结算「重新挑战」：开始同关新一局（生命回满、金币 0、试炼等级保持、lastResult 清空、进行中存档恢复）', sRetry.state === 'playing' && sRetry.levelId === 'forest' && sRetry.hp === 5 && sRetry.coins === 0 && sRetry.time < 1.6 && sRetry.saveRunActive === true && sRetry.lastResult === null && sRetry.trialTier === 0 && sRetry.maxJumps === 2, JSON.stringify({ hp: sRetry.hp, coins: sRetry.coins, time: +sRetry.time.toFixed(2) }));

    // 重置全部存档
    await page.click('#btn-pause');
    await waitFn(page, () => window.__DINO__.state === 'paused', null, 1200);
    await page.waitForSelector('#overlay-pause', { state: 'visible' });
    await page.click('#btn-pause-home');
    await waitFn(page, () => window.__DINO__.state === 'menu', null, 1800);
    await page.waitForTimeout(220);
    await page.click('#btn-settings');
    await page.waitForSelector('#overlay-settings', { state: 'visible' });
    await page.locator('#set-sfx').fill('55');
    await page.locator('#set-music').fill('15');
    await page.click('#btn-reset-save');
    await page.waitForSelector('#overlay-confirm', { state: 'visible' });
    const confirmText = (await page.evaluate(() => document.getElementById('overlay-confirm').innerText.replace(/\s+/g, ' ')));
    check('12.13 设置里点「重置全部存档」先弹确认框（不可撤销、说明会清空旅者等级 / 纪念品 / 已购商品），不直接清档', confirmText.includes('重置全部存档？') && confirmText.includes('无法撤销') && confirmText.includes('旅者等级') && confirmText.includes('纪念品') && (await readSave(page)).xp === xpBase, confirmText.slice(0, 110));
    await shot(page, '80-18-confirm-reset.png');
    await page.click('#btn-confirm-reset');
    await page.waitForTimeout(360);
    const afterReset = await snap(page);
    const saveAfter = await readSave(page);
    check('12.14 确认重置：存档回到初始值（进度 / 最佳 / 统计 / 钱包 / 旅者经验 / 纪念品 / 已购商品 / 商店徽章 / 设置全部清空）', afterReset.saveCompleted === false && afterReset.saveBest === null && afterReset.saveStats.totalCoins === 0 && afterReset.saveStats.wins === 0 && afterReset.saveRunActive === false && afterReset.wallet === 0 && afterReset.xp === 0 && afterReset.profile.level === 1 && afterReset.souvenirsOwned.length === 0 && afterReset.shopOwned.length === 0 && afterReset.badges.length === 0 && afterReset.settings.sfx === 0.7 && afterReset.settings.music === 0.35 && afterReset.settings.muted === false && saveAfter && saveAfter.run === null && saveAfter.levels.forest.cleared === false && saveAfter.xp === 0 && saveAfter.shopOwned.length === 0, JSON.stringify({ settings: afterReset.settings, stats: afterReset.saveStats, xp: afterReset.xp, souv: afterReset.souvenirsOwned, shop: afterReset.shopOwned }));
    check('12.15 重置后弹窗关闭、首页继续按钮禁用（暂无存档）、旅者档案回到 Lv.1 / 0 / 60、冒险日志回到空状态', !(await visible(page, '#overlay-confirm')) && !(await visible(page, '#overlay-settings')) && (await page.locator('#btn-continue').isDisabled()) && (await text(page, '#continue-sub')).includes('暂无存档') && (await text(page, '#home-record')).includes('冒险日志') && !(await text(page, '#home-record')).includes('最佳纪录') && (await text(page, '#menu-level')) === 'Lv.1' && (await text(page, '#menu-xp')) === '0 / 60', await text(page, '#continue-sub'));
  });

  // ================================================================ 13. 存档兼容与清洗
  await step('13. 存档兼容与清洗：损坏 JSON、非法字段（xp / shopOwned / segments / bossTier / souvenirs）、6.x 旧存档、3.x 缺字段', async () => {
    // 13.1 损坏 JSON
    await page.goto(BASE + 'favicon.svg', { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
    await page.evaluate((key) => localStorage.setItem(key, '{ this is not json !!!'), SAVE_KEY);
    await gotoRetry(page, BASE, { waitUntil: 'networkidle' });
    await waitFn(page, () => window.__DINO__ && window.__DINO__.state === 'menu', null, 9000);
    await page.waitForTimeout(900);
    const sCorrupt = await snap(page);
    const corrupted = await page.evaluate((key) => ({ flag: Boolean(window.__DINO__.saveSystem && window.__DINO__.saveSystem.corrupted), toast: document.getElementById('toast').textContent, saved: localStorage.getItem(key) }), SAVE_KEY);
    check('13.1 损坏 JSON 存档不会崩溃：安全回到默认存档并标记 corrupted（xp=0 / 无纪念品 / 无已购商品）', sCorrupt.state === 'menu' && sCorrupt.saveCompleted === false && sCorrupt.saveBest === null && sCorrupt.saveRunActive === false && sCorrupt.saveStats.totalCoins === 0 && sCorrupt.xp === 0 && sCorrupt.shopOwned.length === 0 && sCorrupt.souvenirsOwned.length === 0 && corrupted.flag === true, `flag=${corrupted.flag}`);
    check('13.2 损坏存档被默认值覆盖并给出提示，继续按钮禁用', Boolean(corrupted.saved) && JSON.parse(corrupted.saved).version === 1 && corrupted.toast.length > 0 && (await page.locator('#btn-continue').isDisabled()), `toast: ${corrupted.toast.slice(0, 36)}`);

    // 13.3 非法字段逐项清洗
    const dirty = {
      version: 1,
      settings: { sfx: 99, music: -3, muted: 'yes' },
      stats: { totalCoins: 'abc', wins: -4, runsStarted: 'x' },
      completed: 1,
      best: { score: 'NaN', time: -5 },
      wallet: -50,
      xp: 'abc',
      evo: 99,
      upgrades: { vitality: 99, dash: -3, breath: 'x' },
      openingSeen: true,
      openingSeenV2: true,
      shopOwned: ['souv_forest_pin', 'bogus_item', 42, 'deco_lantern', 'souv_forest_pin'],
      collection: { badges: 'x', enemies: 5, souvenirs: ['forest_memento_1', 'bogus_souvenir', 7, 'forest_memento_1'] },
      run: { active: true, levelId: 'volcano', coins: -50, hp: 99, checkpointIndex: 99, fruits: 500, time: -10, collected: [1, 'fruit_1', null], defeated: 'oops', crystals: 'x', feathers: 99, segments: ['forest_s1', 'volcano_s3', 'volcano_s99', 42], bossTier: 99, bossHp: 99999, bossDefeated: 0, chestOpened: 0, arenas: ['forest_a1', 'bad_id'] },
    };
    await bootWithSave(page, dirty);
    const sd = await snap(page);
    // 读取清洗后的「内存存档」（localStorage 里的原始脏数据要等下一次持久化才会被覆盖）
    const dirtySave = await page.evaluate(() => {
      const g = window.__DINO__;
      return JSON.parse(JSON.stringify({ shopOwned: g.save.shopOwned, collection: g.save.collection, run: g.save.run }));
    });
    const dirtyRun = dirtySave.run;
    check('13.3 非法设置 / 统计 / 钱包 / 经验 / 进化 / 升级被清洗并夹紧：music=0、sfx=1、muted=true、wallet=0、xp=0、升级 ≤ 2', sd.settings.sfx === 1 && sd.settings.music === 0 && sd.settings.muted === true && sd.saveStats.totalCoins === 0 && sd.saveStats.wins === 0 && sd.saveBest === null && sd.wallet === 0 && sd.xp === 0 && sd.profile.level === 1 && sd.upgrades.vitality <= 2 && sd.upgrades.vitality >= 0 && sd.upgrades.dash >= 0 && sd.upgrades.dash <= 2 && sd.upgrades.breath >= 0 && sd.upgrades.breath <= 2 && sd.evo >= 1 && sd.evo <= 3, JSON.stringify({ settings: sd.settings, upgrades: sd.upgrades, evo: sd.evo, wallet: sd.wallet, xp: sd.xp }));
    check('13.4 shopOwned 只保留合法且去重的商店 id（souv_forest_pin / deco_lantern），非法商品与重复项被剔除', Array.isArray(dirtySave.shopOwned) && dirtySave.shopOwned.length === 2 && dirtySave.shopOwned.includes('souv_forest_pin') && dirtySave.shopOwned.includes('deco_lantern') && !dirtySave.shopOwned.includes('bogus_item'), JSON.stringify(dirtySave.shopOwned));
    check('13.5 collection.souvenirs / badges / enemies 清洗为非字符串剔除后的字符串数组（不崩溃、保留合法纪念品 id）', Array.isArray(dirtySave.collection.souvenirs) && dirtySave.collection.souvenirs.every((x) => typeof x === 'string') && dirtySave.collection.souvenirs.includes('forest_memento_1') && Array.isArray(dirtySave.collection.badges) && Array.isArray(dirtySave.collection.enemies), JSON.stringify(dirtySave.collection));
    check('13.6 非法进行中存档清洗：金币 0 / 生命 5 / 检查点 3 / 果实 1 / 守卫者进度 bossTier 夹到 3 / 路段仅保留 volcano_s* / 遭遇战只保留合法的 volcano 场次', dirtyRun && dirtyRun.active === true && dirtyRun.levelId === 'volcano' && dirtyRun.coins === 0 && dirtyRun.hp === 5 && dirtyRun.checkpointIndex === 3 && dirtyRun.fruits === 1 && dirtyRun.bossTier === 3 && JSON.stringify(dirtyRun.segments) === JSON.stringify(['volcano_s3', 'volcano_s99']) && JSON.stringify(dirtyRun.arenas) === JSON.stringify([]) && dirtyRun.campBuff === null, JSON.stringify({ level: dirtyRun?.levelId, coins: dirtyRun?.coins, hp: dirtyRun?.hp, cp: dirtyRun?.checkpointIndex, tier: dirtyRun?.bossTier, segs: dirtyRun?.segments, arenas: dirtyRun?.arenas, campBuff: dirtyRun?.campBuff }));
    check('13.7 清洗后的存档仍可继续（继续按钮可用）', !(await page.locator('#btn-continue').isDisabled()));
    await page.click('#btn-continue');
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 3000);
    await blur(page);
    await page.waitForTimeout(300);
    const sCont = await snap(page);
    check('13.8 从清洗后的存档继续：不崩溃、状态合法（火山 / 检查点 3 / 生命 5 / 金币 0 / 二段跳 2 / 无出战伙伴），bossHp 被夹到上限以内', sCont.state === 'playing' && sCont.levelId === 'volcano' && sCont.hp === 5 && sCont.coins === 0 && sCont.checkpointIndex === 3 && sCont.player.x > 4300 && sCont.player.x < 4500 && sCont.maxJumps === 2 && sCont.companions.length === 0 && sCont.bossHp >= 1 && sCont.bossHp <= Balance.scaleEnemyHp(34, 1.3, { boss: true }), JSON.stringify({ x: Math.round(sCont.player.x), cp: sCont.checkpointIndex, bossHp: sCont.bossHp, segs: sCont.segments.filter((x) => x.activated).length }));
    // 火山 boss 被错误地当作已击败？这里继续确认 boss 仍可挑战 / 或已解封状态合理（bossHp 有值说明未击败）
    await page.click('#btn-pause');
    await waitFn(page, () => window.__DINO__.state === 'paused', null, 1200);
    await page.waitForSelector('#overlay-pause', { state: 'visible' });
    await page.click('#btn-pause-home');
    await waitFn(page, () => window.__DINO__.state === 'menu', null, 1800);
    await page.waitForTimeout(200);

    // 13.9 终章读档续玩：bossTier=2 与守护者血量恢复
    const svGen = saveForLevel('genesis');
    svGen.run = { active: true, levelId: 'genesis', checkpointIndex: 2, coins: 3, fruits: 0, hp: 5, time: 12, collected: [], defeated: [], crystals: [], guests: [], arenas: [], segments: ['genesis_s1', 'genesis_s4'], segmentsDone: ['genesis_s1'], bossTier: 2, bossHp: 40, bossDefeated: false, chestOpened: false, feathers: 0, damageTaken: 0, updatedAt: 0 };
    await bootWithSave(page, svGen);
    await page.click('#btn-continue');
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 3200);
    await blur(page);
    await skipDialogs(page);
    const sGenCont = await page.evaluate(() => { const g = window.__DINO__; const s = g.debug.snapshot(); const b = g.level.enemies.find((e) => e.id === 'boss'); return { state: s.state, level: s.levelId, tier: s.bossTier, pending: s.bossPending, boss: b ? { eonTier: b.eonTier, hp: b.hp, maxHp: b.maxHp, state: b.state } : null, bossHp: s.bossHp, segs: s.segments.map((x) => [x.id, x.activated, x.cleared]) }; });
    check('13.9 终章进行中存档（bossTier=2、检查点 2）：继续后从第二位守护者「黯潮」续战——eonTier=2、生命 40/51、bossTier=2、已肃清路段保留', sGenCont.state === 'playing' && sGenCont.level === 'genesis' && sGenCont.tier === 2 && sGenCont.pending === null && sGenCont.boss?.eonTier === 2 && sGenCont.boss?.hp === 40 && sGenCont.boss?.maxHp === Balance.finalBossHp(2, 1.7) && sGenCont.bossHp === 40 && sGenCont.segs.find((x) => x[0] === 'genesis_s1')?.[2] === true, JSON.stringify(sGenCont));
    await page.click('#btn-pause');
    await waitFn(page, () => window.__DINO__.state === 'paused', null, 1200);
    await page.waitForSelector('#overlay-pause', { state: 'visible' });
    await page.click('#btn-pause-home');
    await waitFn(page, () => window.__DINO__.state === 'menu', null, 1800);
    await page.waitForTimeout(200);

    // 13.10 6.x 旧存档：带四位伙伴 / 出战队伍 / 对话收录 / 未看剧情标记；8.0 剧情回归、伙伴只驻守营地
    const legacy = saveForLevel('forest', { clears: 2, wallet: 40 });
    legacy.companions = ['moss', 'frost', 'ember', 'aeri'];
    legacy.party = ['ember', 'aeri'];
    legacy.dialogSeen = ['forest_intro', 'meet_forest'];
    legacy.storySeen = false;
    legacy.openingSeen = false;
    delete legacy.openingSeenV2;
    legacy.endingSeen = false;
    legacy.completed = false;
    legacy.collection.badges = ['first_clear'];
    await bootWithSave(page, legacy);
    await page.waitForTimeout(240);
    const legHome = await page.evaluate(() => ({ state: window.__DINO__.state, cineVisible: !document.getElementById('overlay-cinematic').classList.contains('hidden'), cine: window.__DINO__.debug.cinematic(), skipText: document.getElementById('btn-cinematic-skip')?.textContent.replace(/\s+/g, ' ').trim() || '', record: document.getElementById('home-record').innerText.replace(/\s+/g, ' ') }));
    check('13.10 6.x 旧存档（未看剧情 + 四位伙伴 + 出战队伍 + 缺 openingSeenV2）加载：不崩溃、首页任务板含试炼 Lv.2 且无伙伴出战痕迹；9.0 自动重播一次开场动画并提示「跳过动画 X」', legHome.state === 'menu' && legHome.record.includes('试炼 Lv.2') && legHome.record.includes('当前目标') && legHome.record.includes('伙伴') === false && legHome.cine.active === true && legHome.cine.seenV2 === false && legHome.cineVisible && legHome.skipText.includes('X'), JSON.stringify({ cine: legHome.cineVisible, seenV2: legHome.cine.seenV2, skip: legHome.skipText, record: legHome.record.slice(0, 80) }));
    await page.keyboard.press('x');
    await page.waitForTimeout(260);
    await blur(page);
    await page.click('#btn-start');
    await page.waitForTimeout(240);
    const legStory = await page.evaluate(() => ({ storyVisible: !document.getElementById('overlay-story').classList.contains('hidden'), state: window.__DINO__.state, title: document.getElementById('story-title')?.textContent || '' }));
    check('13.11 旧存档未看过故事简介：跳过动画后点「开始冒险」仍先弹出故事简介（storySeen=false），不会直接进关', legStory.storyVisible && legStory.state === 'menu' && legStory.title.includes('创世源核'), JSON.stringify(legStory));
    // 13.11 已在上一步验证旧存档点「开始冒险」会先弹故事简介；这里关闭故事简介（标记已读），改从「微光森林」关卡入口进入以验证试炼等级沿用
    await page.click('#btn-story-skip');
    await page.waitForSelector('#overlay-story', { state: 'hidden' });
    await openLevelHandbook(page);
    await page.click('#btn-level-forest');
    await waitFn(page, () => window.__DINO__.state === 'playing', null, 3500);
    await blur(page);
    await page.waitForTimeout(260);
    const leg0 = await page.evaluate(() => { const g = window.__DINO__; const s = g.debug.snapshot(); return { s, saveCompanions: g.save.companions, party: g.save.party, campMet: s.camp?.met, dlg: s.dialog?.id || null, phase: s.dialogPhase }; });
    check('13.12 旧存档进入森林：沿用通关进度与试炼 Lv.2（×1.30、Boss 23），伙伴只在营地（营地已结识、无出战 / 无弹幕、二段跳上限 2）', leg0.s.levelId === 'forest' && leg0.s.trialTier === 2 && leg0.s.enemyHpMul === 1.3 && leg0.s.bossHp === 23 && leg0.s.companions.length === 0 && leg0.s.companionBolts === 0 && leg0.s.maxJumps === 2 && leg0.campMet === true && leg0.s.companionOwned.length === 4 && leg0.dlg === 'world_forest' && leg0.phase === true, JSON.stringify({ trial: leg0.s.trialTier, mul: leg0.s.enemyHpMul, boss: leg0.s.bossHp, comp: leg0.s.companions, owned: leg0.s.companionOwned, campMet: leg0.campMet }));
    await skipDialogs(page);
    // 连按三次跳跃：最多二段跳。页内 10ms 采样「跳跃次数峰值」，并以「峰值恰好到过 2 且从未到 3」判定；
    // 不依赖第 3 次按下瞬间还在空中（低帧率 / 轻点小跳提前落地后第 3 下会是新一轮的第 1 跳）
    await blur(page);
    await page.evaluate(() => {
      window.__legJumpPeak = 0;
      window.__legJumpSampler = setInterval(() => {
        const p = window.__DINO__.debug.snapshot().player;
        if (p.jumpsUsed > window.__legJumpPeak) window.__legJumpPeak = p.jumpsUsed;
      }, 10);
    });
    await page.keyboard.press('Space');
    await page.waitForTimeout(110);
    await page.keyboard.press('Space');
    await page.waitForTimeout(110);
    const legJump2 = await snap(page);
    await page.keyboard.press('Space');
    await page.waitForTimeout(100);
    const legJump3 = await snap(page);
    const legJumpPeak = await page.evaluate(() => { clearInterval(window.__legJumpSampler); return { peak: window.__legJumpPeak, maxJumps: window.__DINO__.debug.snapshot().maxJumps }; });
    // 9.0 稳定化：第 3 次按下时可能仍在空中（已用满 2 段跳，被正确拒绝）并在 100ms 快照前落地（jumpsUsed 归 0），
    // 也可能已落地而成为新一轮第 1 跳——两者都合法。真正的不变量是：峰值恰好到过 2、从未到过 3、任何时刻 jumpsUsed ≤ 2、maxJumps === 2。
    check('13.13 旧存档也无法恢复三段跳 / 出战队伍：连续按跳最多二段跳（maxJumps=2、二段跳峰值恰好到 2 且从未到 3），运行时出战伙伴为空', legJump2.maxJumps === 2 && legJump2.player.jumpsUsed <= 2 && legJump3.maxJumps === 2 && legJump3.player.jumpsUsed <= 2 && legJumpPeak.peak === 2 && legJumpPeak.maxJumps === 2 && legJump3.companions.length === 0, JSON.stringify({ j2: legJump2.player.jumpsUsed, j3: legJump3.player.jumpsUsed, peak: legJumpPeak.peak, maxJumps: legJumpPeak.maxJumps }));
    await waitFn(page, () => window.__DINO__.debug.snapshot().player.onGround, null, 1800).catch(() => {});
    await page.click('#btn-pause');
    await waitFn(page, () => window.__DINO__.state === 'paused', null, 1200);
    await page.waitForSelector('#overlay-pause', { state: 'visible' });
    await page.click('#btn-pause-home');
    await waitFn(page, () => window.__DINO__.state === 'menu', null, 1800);
    await page.waitForTimeout(200);

    // 13.14 3.x 更早旧存档：没有 xp / shopOwned / collection.souvenirs / segments 字段
    const old = baseSave();
    delete old.xp;
    delete old.shopOwned;
    delete old.collection.souvenirs;
    delete old.dialogSeen;
    delete old.companions;
    delete old.party;
    old.storySeen = true;
    old.openingSeen = true;
    delete old.openingSeenV2;
    old.collect = undefined;
    await bootWithSave(page, old);
    await page.waitForTimeout(220);
    const oldCine = await page.evaluate(() => ({ visible: !document.getElementById('overlay-cinematic').classList.contains('hidden'), active: window.__DINO__.debug.cinematic().active, seenV2: window.__DINO__.debug.cinematic().seenV2 }));
    check('13.14b 早期存档缺少 openingSeenV2：首次进入 9.0 自动重播一次开场动画（之后不再打扰）', oldCine.visible && oldCine.active === true && oldCine.seenV2 === false, JSON.stringify(oldCine));
    await page.keyboard.press('x');
    await page.waitForTimeout(280);
    const so = await snap(page);
    const soHome = await page.evaluate(() => ({ level: document.getElementById('menu-level').textContent, xp: document.getElementById('menu-xp').textContent, record: document.getElementById('home-record').innerText.replace(/\s+/g, ' ') }));
    check('13.14 早期存档缺少 8.0 字段：安全补全为 xp=0 / shopOwned=[] / 纪念品 0 件 / 旅者 Lv.1（0 / 60），首页无报错', so.xp === 0 && so.shopOwned.length === 0 && so.souvenirsOwned.length === 0 && so.profile.level === 1 && soHome.level === 'Lv.1' && soHome.xp === '0 / 60' && soHome.record.includes('冒险日志'), JSON.stringify({ level: soHome.level, xp: soHome.xp }));
    await startRun(page, 'forest');
    const runOld = await snap(page);
    check('13.15 早期存档进入森林：正常运行、生成 10 个路段与营地、旁白可跳过', runOld.state === 'playing' && runOld.levelId === 'forest' && runOld.segments.length === 10 && runOld.camp?.partnerId === 'moss' && runOld.dialog === null && runOld.maxJumps === 2, JSON.stringify({ segs: runOld.segments.length, camp: runOld.camp?.partnerId }));
  });

  await context.close();

  // ================================================================ 14. 手机横屏触控与竖屏提示
  await step('14. 手机横屏触控与竖屏旋转提示：故事简介、跳过剧情按钮、营地交谈按钮、多指操作、二段跳上限 2', async () => {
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
    await mp.waitForTimeout(640);
    check('14.1 触屏设备识别为 is-touch 模式，竖屏提示不显示（横屏 844×390）', (await mp.evaluate(() => document.body.classList.contains('is-touch') && matchMedia('(pointer: coarse)').matches)) && !(await visible(mp, '#rotate-hint')));
    const ms = await mp.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(); return { w: r.width, h: r.height, vw: innerWidth, vh: innerHeight, x: r.x, y: r.y }; });
    check('14.2 手机横屏舞台适配 844×390 窗口（保持 16:9）', ms.w <= ms.vw && ms.h <= ms.vh && ms.x >= -1 && ms.y >= -1 && Math.abs(ms.w / ms.h - 16 / 9) < 0.02, `${ms.w.toFixed(0)}x${ms.w.toFixed(0)}`);
    // 全新触屏存档：开场动画 → 跳过 → 故事简介 → 点「开始冒险」
    const cineVis = await visible(mp, '#overlay-cinematic');
    check('14.3 全新触屏存档进入首页自动播放开场动画，跳过按钮标注「跳过动画 X」', cineVis && (await text(mp, '#btn-cinematic-skip')).replace(/\s+/g, ' ').includes('X'));
    await mp.tap('#btn-cinematic-skip');
    await mp.waitForTimeout(300);
    await mp.tap('#btn-start');
    await mp.waitForTimeout(280);
    check('14.4 触屏点「开始冒险」先弹故事简介（与桌面一致）', (await visible(mp, '#overlay-story')) && (await text(mp, '#story-title')).includes('创世源核'), await text(mp, '#story-title'));
    await mp.tap('#btn-story-start');
    await waitFn(mp, () => window.__DINO__.state === 'playing', null, 3500);
    await mp.waitForTimeout(360);
    const m0 = await mp.evaluate(() => { const s = window.__DINO__.debug.snapshot(); const skip = document.getElementById('dialog-skip'); return { state: s.state, dialog: s.dialog?.id || null, phase: s.dialogPhase, skipVisible: !skip.classList.contains('hidden'), skipText: skip.textContent.replace(/\s+/g, ' ').trim(), dlgVisible: !document.getElementById('dialog').classList.contains('hidden'), dialogHiddenDom: document.getElementById('dialog').classList.contains('hidden'), companions: s.companions.length, maxJumps: s.maxJumps, overlayStoryHidden: document.getElementById('overlay-story').classList.contains('hidden'), overlayCineHidden: document.getElementById('overlay-cinematic').classList.contains('hidden') }; });
    check('14.5 触屏进入森林：世界旁白 world_forest 播放中，屏幕下方出现「跳过剧情 X」按钮（触屏可点，文案标明按键）', m0.state === 'playing' && m0.dialog === 'world_forest' && m0.phase === true && m0.dlgVisible && m0.skipVisible && m0.skipText.includes('跳过剧情') && m0.skipText.includes('X') && m0.companions === 0 && m0.maxJumps === 2 && m0.overlayStoryHidden && m0.overlayCineHidden, JSON.stringify({ d: m0.dialog, skip: m0.skipText }));
    // 触屏点「跳过剧情」按钮
    await mp.tap('#dialog-skip');
    await mp.waitForTimeout(280);
    const m0b = await mp.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { d: s.dialog, q: s.dialogQueued, phase: s.dialogPhase, skipHidden: document.getElementById('dialog-skip').classList.contains('hidden'), touchVisible: !document.getElementById('touch-controls').classList.contains('hidden') }; });
    check('14.6 触屏点按「跳过剧情 X」按钮：旁白被跳过、对话阶段结束、横屏显示 6 个触控按钮', m0b.d === null && m0b.q.length === 0 && m0b.phase === false && m0b.skipHidden && m0b.touchVisible, JSON.stringify(m0b));
    const btnCount = await mp.locator('#touch-controls [data-action]').count();
    check('14.7 触控按钮共 6 个：左 / 右 / 跳（可二段跳）/ 尾击 / 冲刺 / 吐息', btnCount === 6, `${btnCount} 个`);
    await shot(mp, '80-19-mobile-landscape.png');
    // 清掉贴近出生点的敌人，方便触控操作测试
    await mp.evaluate(() => { const g = window.__DINO__; const ids = g.level.enemies.filter((e) => e.alive && e.id !== 'boss').map((e) => e.id); for (const id of ids) g.debug.hurtEnemy(id, 9999); g.debug.setHp(g.maxHp); g.dino.invulnTimer = 3; g.debug.teleport(300); });
    await mp.waitForTimeout(300);

    const cdp = await mctx.newCDPSession(mp);
    const center = async (sel) => { const b = await mp.locator(sel).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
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
    const mStart = await mp.evaluate(() => window.__DINO__.debug.snapshot());

    // 单指按住右移
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: rightC.x, y: rightC.y, id: 1 }] });
    await mp.waitForTimeout(60);
    const pressedClass = await mp.evaluate(() => document.querySelector('#touch-controls [data-action="right"]').classList.contains('is-down'));
    await mp.waitForTimeout(420);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await mp.waitForTimeout(80);
    const m1 = await mp.evaluate(() => window.__DINO__.debug.snapshot());
    check('14.8 触屏按住右键角色持续右移并有按下反馈', m1.player.x - mStart.player.x > 50 && m1.player.facing === 1 && pressedClass, `dx=${(m1.player.x - mStart.player.x).toFixed(1)} pressed=${pressedClass}`);
    await mp.waitForTimeout(350);

    // 多指：按住右键同时点跳
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: rightC.x, y: rightC.y, id: 1 }] });
    await mp.waitForTimeout(120);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: rightC.x, y: rightC.y, id: 1 }, { x: jumpC.x, y: jumpC.y, id: 2 }] });
    await mp.waitForTimeout(90);
    const mJump = await mp.evaluate(() => window.__DINO__.debug.snapshot());
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    check('14.9 触屏支持多指同时右移与跳跃（空中最多二段）', mJump.player.jumpsUsed >= 1 && !mJump.player.onGround && mJump.player.vx > 0 && mJump.player.jumpsUsed <= 2 && mJump.maxJumps === 2, JSON.stringify({ jumpsUsed: mJump.player.jumpsUsed, vx: mJump.player.vx }));
    await mp.waitForTimeout(1000);
    await waitFn(mp, () => window.__DINO__.debug.snapshot().player.onGround, null, 1800);

    // 触屏连点跳跃：只能二段跳，没有三段跳
    await mp.evaluate(() => {
      window.__maxJumpsSeen = 0;
      window.__jumpSampler = setInterval(() => { const p = window.__DINO__.debug.snapshot().player; if (p.jumpsUsed > window.__maxJumpsSeen) window.__maxJumpsSeen = p.jumpsUsed; }, 10);
    });
    const tapJump = async (id) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: jumpC.x, y: jumpC.y, id }] });
      await mp.waitForTimeout(35);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await tapJump(11);
    await mp.waitForTimeout(80);
    const mJ1 = await mp.evaluate(() => window.__DINO__.debug.snapshot());
    await tapJump(12);
    await mp.waitForTimeout(70);
    const mJ2 = await mp.evaluate(() => window.__DINO__.debug.snapshot());
    await tapJump(13);
    await mp.waitForTimeout(50);
    const mJ3 = await mp.evaluate(() => window.__DINO__.debug.snapshot());
    const jInfo = await mp.evaluate(() => { clearInterval(window.__jumpSampler); const s = window.__DINO__.debug.snapshot(); return { maxSeen: window.__maxJumpsSeen, jumpsUsed: s.player.jumpsUsed, maxJumps: s.maxJumps }; });
    check('14.10 触屏连点跳跃最多二段跳：第 1 下起跳（1）、第 2 下二段跳（2），第 3 下不会出现三段（全程峰值 = 2 = maxJumps）', mJ1.player.jumpsUsed === 1 && mJ2.player.jumpsUsed === 2 && mJ3.player.jumpsUsed <= 2 && jInfo.maxSeen === 2 && jInfo.maxJumps === 2, JSON.stringify({ j1: mJ1.player.jumpsUsed, j2: mJ2.player.jumpsUsed, j3: mJ3.player.jumpsUsed, maxSeen: jInfo.maxSeen }));
    await mp.waitForTimeout(1000);
    await waitFn(mp, () => window.__DINO__.debug.snapshot().player.onGround, null, 1800);

    // 触屏点按：尾击、吐息、冲刺
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: attackC.x, y: attackC.y, id: 3 }] });
    // 尾击持续 0.24s：用 waitFn 轮询到「进入 attack 状态且冷却已起算」，避免固定 50ms 采样在繁忙页面上错过窗口
    await waitFn(mp, () => { const p = window.__DINO__.debug.snapshot().player; return p.state === 'attack' && p.attackCooldown > 0; }, null, 900).catch(() => {});
    const mAtk = await mp.evaluate(() => window.__DINO__.debug.snapshot());
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    check('14.11 触屏尾击按钮触发攻击', mAtk.player.state === 'attack' && mAtk.player.attackCooldown > 0, `state=${mAtk.player.state} cd=${Number(mAtk.player.attackCooldown || 0).toFixed(2)}`);
    await mp.waitForTimeout(420);
    // 14.12 触屏吐息：点按吐息按钮应发射火球并进入冷却。用页内轮询（最长 600ms）+ 最多 3 次重试，
    // 避免低帧率 / 刚被受击僵直（hurtTimer）时 110ms 固定采样误判；每次点按前恢复安全状态（满血 + 短无敌 + 清僵直），
    // 若按钮真的失效则 3 次都不会发射，断言照样失败。
    let mFire = { projectiles: 0, player: { fireCooldown: 0 }, attempts: 0 };
    for (let attempt = 0; attempt < 3; attempt++) {
      await mp.evaluate(() => { const g = window.__DINO__; g.debug.setHp(g.maxHp); g.dino.invulnTimer = 2; g.dino.hurtTimer = 0; });
      await mp.waitForTimeout(30);
      const pre = await mp.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { cd: s.player.fireCooldown, phase: s.dialogPhase, state: s.state, foes: s.enemiesAlive }; });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: fireC.x, y: fireC.y, id: 4 + attempt }] });
      let hit = null;
      for (let i = 0; i < 30; i++) {
        await mp.waitForTimeout(20);
        const cur = await mp.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { projectiles: s.projectiles, player: { fireCooldown: s.player.fireCooldown }, state: s.player.state, phase: s.dialogPhase }; });
        if (cur.projectiles >= 1 && cur.player.fireCooldown > 0) { hit = cur; break; }
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      mFire = hit ? { ...hit, attempts: attempt + 1, pre } : { projectiles: 0, player: { fireCooldown: 0 }, attempts: attempt + 1, pre };
      if (hit) break;
      await mp.waitForTimeout(200);
    }
    check('14.12 触屏吐息按钮发射火球', mFire.projectiles >= 1 && mFire.player.fireCooldown > 0, JSON.stringify({ projectiles: mFire.projectiles, cd: Number(mFire.player.fireCooldown || 0).toFixed(2), attempts: mFire.attempts, pre: mFire.pre }));
    await mp.waitForTimeout(300);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: dashC.x, y: dashC.y, id: 9 }] });
    await waitFn(mp, () => { const p = window.__DINO__.debug.snapshot().player; return p.dashTimer > 0 || p.dashCooldown > 0.5; }, null, 1200).catch(() => {});
    const mDash = await mp.evaluate(() => window.__DINO__.debug.snapshot());
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    check('14.13 触屏冲刺按钮触发冲刺', mDash.player.dashTimer > 0 || mDash.player.dashCooldown > 0.5, `state=${mDash.player.state} cd=${mDash.player.dashCooldown.toFixed(2)}`);

    // 触屏营地：站上台面 → 出现「和苔苔打招呼」按钮 → 点按交谈 → 触屏跳过按钮 → 再点闲聊
    await mp.waitForTimeout(420);
    const camp = await mp.evaluate(() => window.__DINO__.debug.snapshot().camp);
    await mp.evaluate(({ x, y }) => { const g = window.__DINO__; g.debug.setHp(g.maxHp); g.dino.invulnTimer = 3; g.debug.teleport(x, y); }, { x: camp.partnerX - 13, y: camp.y - 42 });
    await mp.waitForTimeout(320);
    const mCamp = await mp.evaluate(() => { const g = window.__DINO__; const btn = document.getElementById('btn-camp-talk'); return { near: g.debug.snapshot().camp.near, btnVisible: !btn.classList.contains('hidden'), btnText: document.getElementById('btn-camp-talk-text').textContent, hudText: document.getElementById('hud-camp-text').textContent, hudHidden: document.getElementById('hud-camp').classList.contains('hidden') }; });
    check('14.14 触屏站上营地平台靠近苔苔：HUD 提示「按 E 和苔苔打招呼」，并出现触屏专用交谈按钮「和苔苔打招呼」', mCamp.near === true && mCamp.btnVisible && mCamp.btnText === '和苔苔打招呼' && !mCamp.hudHidden && mCamp.hudText.includes('按 E'), JSON.stringify(mCamp));
    await shot(mp, '80-20-mobile-camp.png');
    const xpBeforeTalk = (await mp.evaluate(() => window.__DINO__.debug.snapshot().xp));
    await mp.tap('#btn-camp-talk');
    await mp.waitForTimeout(320);
    const mTalk = await mp.evaluate(() => { const g = window.__DINO__; const s = g.debug.snapshot(); return { d: s.dialog?.id || null, phase: s.dialogPhase, skipVisible: !document.getElementById('dialog-skip').classList.contains('hidden'), btnText: document.getElementById('btn-camp-talk-text').textContent, met: s.camp.met, xp: s.xp }; });
    check('14.15 触屏点按「和苔苔打招呼」：开始首次相遇对话 meet_forest（对话阶段、经验 +15、按钮文案变「与苔苔交谈」、跳过按钮可见）', mTalk.d === 'meet_forest' && mTalk.phase === true && mTalk.skipVisible && mTalk.btnText === '与苔苔交谈' && mTalk.met === true && mTalk.xp === xpBeforeTalk + Meta.XP.firstMeeting, JSON.stringify({ ...mTalk, before: xpBeforeTalk }));
    await mp.tap('#dialog-skip');
    await mp.waitForTimeout(280);
    const mSkip2 = await mp.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { d: s.dialog, q: s.dialogQueued, phase: s.dialogPhase }; });
    check('14.16 触屏点按「跳过剧情」跳过营地相遇对话：对话清空、恢复战斗', mSkip2.d === null && mSkip2.q.length === 0 && mSkip2.phase === false, JSON.stringify(mSkip2));
    await mp.tap('#btn-camp-talk');
    await mp.waitForTimeout(320);
    const mTalk2 = await mp.evaluate(() => { const s = window.__DINO__.debug.snapshot(); return { d: s.dialog?.id || null, phase: s.dialogPhase, skipVisible: !document.getElementById('dialog-skip').classList.contains('hidden') }; });
    check('14.17 再次点按交谈按钮：进入可重复闲聊 camp_forest，跳过按钮可见', mTalk2.d === 'camp_forest' && mTalk2.phase === true && mTalk2.skipVisible, JSON.stringify(mTalk2));
    await mp.tap('#dialog-skip');
    await mp.waitForTimeout(260);

    // 暂停 / 恢复
    await mp.tap('#btn-pause');
    await waitFn(mp, () => window.__DINO__.state === 'paused', null, 1200);
    check('14.18 触屏点按 HUD 暂停按钮：暂停、隐藏触控按钮与交谈按钮、显示暂停面板', (await mp.evaluate(() => window.__DINO__.state === 'paused' && document.getElementById('touch-controls').classList.contains('hidden') && document.getElementById('btn-camp-talk').classList.contains('hidden'))) && (await visible(mp, '#overlay-pause')));
    await mp.tap('#btn-resume');
    await waitFn(mp, () => window.__DINO__.state === 'playing', null, 1200);
    check('14.19 触屏点按「继续游戏」恢复并重新显示触控按钮', await visible(mp, '#touch-controls'));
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
    await pp.waitForTimeout(560);
    const rotate = await pp.evaluate(() => {
      const el = document.getElementById('rotate-hint');
      const cs = getComputedStyle(el);
      return { visible: cs.display !== 'none' && cs.visibility !== 'hidden', text: el.textContent.replace(/\s+/g, ' ').trim(), continueBtn: Boolean(document.getElementById('btn-rotate-continue')) };
    });
    check('14.20 手机竖屏显示「请横屏游玩」提示（附全屏 / 仍然竖屏继续按钮）', rotate.visible && rotate.text.includes('请横屏游玩') && rotate.text.includes('仍然竖屏继续') && rotate.continueBtn, rotate.text.slice(0, 70));
    await shot(pp, '80-21-mobile-portrait.png');
    await pctx.close();
  });

  // ================================================================ 15. 运行期错误检查
  beginSection('15. 运行期错误检查');
  const consoleErrors = bags.flatMap((b) => b.consoleErrors);
  const pageErrors = bags.flatMap((b) => b.pageErrors);
  const failedRequests = bags.flatMap((b) => b.failed);
  check('15.1 全流程无未捕获运行时异常（pageerror）', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
  check('15.2 全流程无 console.error', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  check('15.3 全流程无资源加载失败', failedRequests.length === 0, failedRequests.slice(0, 3).join(' | '));
  check('15.4 所有测试页面均成功识别游戏实例（桌面 + 手机横屏 + 手机竖屏）', bags.length >= 3, `${bags.length} 个页面`);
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

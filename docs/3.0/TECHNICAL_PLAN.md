# TECHNICAL PLAN — DINO ADVENTURE 3.0 · PRIMORDIA 初生纪元

> 阶段：PHASE 2–6 技术方案与实现记录
> 原则：不换框架、不重复实现、不新增第三方依赖、不引入外部素材、数据驱动配置化、兼容旧存档、不为视觉牺牲流畅度。

---

## 1. 技术栈与约束（沿用 2.x，无变化）

- Vite 8 + 原生 ES Modules JavaScript + Canvas 2D（固定 960×540）+ 原生 CSS + Web Audio + `localStorage`。
- 运行时 0 第三方依赖；`package.json` 仅版本升至 `3.0.0` 与描述更新。
- 状态机：`menu / playing / paused / dying / victory / result`。开场动画与故事面板都是 **`menu` 状态上的叠加层**，不新增核心状态，避免影响既有状态相关断言。

---

## 2. 改动总览（相对 `2507934`）

| 文件 | 改动 | 说明 |
| --- | --- | --- |
| `src/game/Cinematic.js` | **新增**（736 行） | 34 秒开场动画：`drawCinematic(ctx, time)` 纯函数式绘制 8 阶段 |
| `src/game/levels/SkyLevel.js` | **新增**（940 行） | 苍穹之境数据（区域 / 岛 / 裂谷 / 云台 / 气流 / 检查点 / 风之羽 / 果实 / 宝箱 / 敌人 / Boss / 屏障 / 门）+ 场景程序绘制 |
| `src/game/Game.js` | +611 | 天空关卡系统、Boss 回调、风之羽、开场动画控制、终章 / 天空结算分支 |
| `src/game/entities/Enemy.js` | +735 | `gale` 风灵、`storm` 雷云、`boss variant:'sky'` 苍穹巨鹏（一 / 二阶段五招）与绘制 |
| `src/game/Progression.js` | +122 | `sky` ready、`genesis` wip、`RESONANCES`、`EVOLUTION_LINEAGE`、`ENEMY_CODEX` / `BADGES` / `REWARDS` 扩展 |
| `src/game/Renderer.js` | +46 | `renderCinematic(time)` 叠加渲染入口与天空实例支持 |
| `src/game/SaveSystem.js` | +13 | `levels.sky`、`openingSeen`、`run.feathers`、`levelId:'sky'` |
| `src/game/levels/Levels.js` | +27 | 注册 `sky` 定义（`chapter / en / parTime / clearBonus / featherTotal` 等） |
| `src/game/AudioSystem.js` | +53 | 5 种天空音效 + `sky` 旋律 |
| `src/game/entities/Dinosaur.js` | +4 | 天空状态兼容（滑翔 / 受击来源） |
| `src/ui/GameUI.js` | +241 | 开场动画控制、风之羽 HUD、共鸣 / 谱系 / 5 项统计、天空入口与结算、终章 wip 文案 |
| `src/styles/style.css` | +559 | 3.0 段样式（2×2 首页、开场动画、世界地图 5 列、共鸣 / 谱系 / 仪式动画、Boss 血条下移等） |
| `index.html` | +51 | 3.0 标题与版本徽章、四关 2×2、`#hud-feather`、`#overlay-cinematic`、故事面板五章、重播按钮 |
| `tests/smoke.mjs` | +781 | 新增 8f 段 35 项 + 旧口径等价更新（8d / 8e / 旧档兼容） |

文档类：`WORLD_BIBLE.md`、`GAME_DESIGN_DOCUMENT.md`、`PROJECT_STATUS.md`、`docs/3.0/*`、`docs/screenshots/3.0/*`、`CHANGELOG.md`、`README.md`。受保护的 `docs/2.0/`、`docs/ai_team/` 未修改、未暂存。

---

## 3. 天空关卡系统（`Game.js`）

| 系统 | 方法与关键参数 |
| --- | --- |
| 上升气流 | `_updateUpdrafts`：玩家中心点在气柱 `x..x+w` 内 → `vy = Math.min(vy - 4300*dt, -430)`，`onGround=false`；`snapshot().updrafts = [{id,x,w,top}]` |
| 移动云台 | `_updateSkyPlatforms`：`platform_17/18/19` 在设定范围往返；站台判定 `onTop` 成立时叠加平台位移；`snapshot().skyPlatforms = [{id,x,y}]` |
| 落雷 | `_updateSkyBolts`：`warn 0.6s → strike 0.22s`，伤害区 `{x: e.x-17, y: 60, w: 34, h: GROUND_TOP-60}`；`snapshot().skyBolts` 含 `state` |
| 旋风 | `_updateCyclones`：grace 0.46s、寿命 2.3s、vx ±88、伤害区 48×104；`snapshot().cyclones` |
| 风灵 / 雷云回调 | `onGaleCharge` / `onStormCharge` / `spawnWindBlades`（双发偏移 ±0.1）/ `spawnSkyBolt(centerX)` |
| Boss 回调 | `onSkyBossBolt`（玩家 + Boss±160；二阶段追加玩家 ±95）、`onSkyBossCyclone`（玩家 + Boss±180；二阶段追加玩家 ±110） |
| 风之羽 | `_updateFeathers`：`rectsOverlap(body, {x:f.x-16,y:f.y-16,w:32,h:32}, 4)`，toast「获得风之羽！(n/3)」，`_syncRun` + `persist` |
| 裂谷掉落 | `_handlePitFall`：扣 1 血并回最近检查点，保留既有深坑处理语义 |
| 开局过滤 | `_beginGame`：`feathers` 按 `collectedIds` 过滤，`feathers = featherTotal - 剩余`；续玩出生点为检查点 `cp.x - PLAYER.width/2, GROUND_TOP - PLAYER.height` |
| 胜利判定 | `_updateGate`：`hasBoss` 时需 `bossDefeated`，玩家中心 `>= gate.triggerX`（6296）触发胜利 |
| HUD 数据 | `getHudInfo().feather = {have, total}`；`boss` 存在时 `#hud-center.has-boss` |

---

## 4. 敌人与 Boss（`Enemy.js`）

- `gale`（32×28）：半空游走 + 蓄力 `chargeTime 0.46s` + `spawnWindBlades`；`inRange = |dx| ≤ range && |dy| < 250`。
- `storm`（52×32）：漂移 + 蓄力 `chargeTime 0.62s` + `spawnSkyBolt`；`inRange = |dx| ≤ range && |dy| < 330`。
- `boss variant:'sky'`（116×86，hp 36，drop 18）：`_updateSkyBoss` 一阶段 `['dive','plume','gust','bolt','cyclone']`，二阶段（`hp <= maxHp/2`）`['dive','bolt','plume','cyclone','gust','bolt']`；各招前摇/硬直见 `docs/3.0/GAME_DESIGN.md` §3.5。
- 召唤物由 `Game` 统一管理（`skyBolts / cyclones / wind` 弹幕）并进入 `snapshot()`，便于测试观察状态机而非依赖截图。

---

## 5. 开场动画（`Cinematic.js` + `Game.js` + `GameUI.js` + `Renderer.js`）

- 数据流：`Game.cinematic = { active, time, duration: 34 }`；`Game.update(dt)` 在 `menu` 状态推进 `time`；`Game.render()` 在 `cinematic.active` 时调用 `renderer.renderCinematic(time)` → `drawCinematic(ctx, time)`。
- `debug.cinematic()`；`startCinematic()`；`skipCinematic()`；`finishCinematic()` 统一置 `save.openingSeen = true` 并 `saveSystem.save()`。
- `GameUI.init()`：`if (!this.save.openingSeen) this.game.startCinematic()`；`showCinematic()` 隐藏 `#screen-menu`，`hideCinematic()` 在 `state === 'menu'` 时恢复。
- 跳过入口：`#btn-cinematic-skip` 点击、遮罩点击、键盘 `Esc` / `Space` / `Enter`；设置 `#btn-replay-cinematic` 重播。
- 性能：按 `time` 纯函数绘制，无外部资源；`prefers-reduced-motion` 仅影响 DOM 过渡。

---

## 6. 存档（`SaveSystem.js`）

- 默认存档新增 `levels.sky = { cleared:false, best:null, stars:0 }`、`openingSeen:false`。
- `sanitizeRun`：`levelId` 允许 `'sky'`（其他未知值回退 `'forest'`，如 `'genesis'`）；`feathers = clampInt(raw.feathers, 0, 3, 0)`；`hp` 1..maxHp；`maxHp` 5..(5+MAX_UPGRADE_LEVEL)；`coins >= 0`。
- `openingSeen` 推导：旧档未定义时，若存在 `storySeen / best / completed / run / stats` 则视为已看过（不打扰老玩家），否则 `false`。
- 旧 `2.x` 存档加载后自动补 `levels.sky`、`openingSeen`；测试 `cctx` 夹具断言 `skyLocked / skyLockHidden / skySub / cine / cineOverlayHidden`。

---

## 7. UI（`GameUI.js` / `style.css` / `index.html`）

- 首页 4 关 2×2：`#btn-level-sky`、`#sky-level-sub`、`#sky-lock-tag`；`syncHome()` 按 `save.levels.sky` 切换 `is-locked / is-cleared / is-new`。
- 开场动画：`#overlay-cinematic`（`.cinematic-bar` / `.cinematic-tag` / `#btn-cinematic-skip` / `.cinematic-hint`）。
- HUD：`#hud-feather` + `#hud-feather-count`，`updateHUD()` 缓存比较 `cache.feather` 避免每帧写 DOM。
- 世界地图 5 列、关卡卡 5 张、进化页共鸣 + 谱系、收藏页 5 项统计。
- Boss 战：`hudCenter.classList.toggle('has-boss', Boolean(info.boss))` + CSS `margin-top:50px`。
- 事件委托：冒险手册 tab、卡片按钮、wip / lock toast 按 `world.unlock?.type === 'wip'` 区分提示。

---

## 8. 测试方案（`tests/smoke.mjs`）

- 基线 291 项全部保留或等价更新（断言数不减少）：8d 54 → 60，8e 24（口径更新为四章 / 天空），新增 8f 35 项。
- 8f 覆盖：
  - (A) 开场动画：全新上下文不跳过自动播放、覆盖层与跳过按钮、时间推进、点击跳过持久化、刷新不重播、设置重播、`Esc` 跳过、播放到结尾自动结束、`Space` / `Enter` / 遮罩点击跳过。
  - (B) 天空关卡：预置三章存档进入天空；开局状态 / 编成 / HUD；移动云台位移；上升气流托力与连续上升；风之羽 ×3（HUD / toast / `collectedIds` / `save.run.feathers`）；风灵风刃；雷云落雷 warn→strike；清理小怪后 Boss 沉睡 → 唤醒 → 血条与 `has-boss` 不重叠 → 28s 循环观察五招与前摇 / 效果 / 落雷命中 → 二阶段 → 击败 → 通关结算 → 奖励 / 徽章 / 持久化 → 首页 / 世界地图 / 共鸣 → 留在天空重玩（风之羽 0/3）。
  - (C) 续玩兼容：天空进行中存档恢复；脏数据钳制；`levelId:'genesis'` 回退森林（独立 `browser.newContext` + `addInitScript` 注入，避免运行中游戏回写覆盖）。
- 断言全部基于真实 DOM / 真实 `requestAnimationFrame` / `window.__DINO__.debug.snapshot()`；调试接口只用于贴位、设置生命、清理小怪与推进 Boss 血量，不替代真实输入与逻辑。

---

## 9. 兼容性与护栏

- 不改 `SaveSystem` 的存储键与 `version: 1`；旧档可无损升级。
- 不删除 / 不改名既有 DOM id、既有 `WORLDS` 条目字段与既有 `snapshot()` 字段（只增不减）。
- `Levels.js` 数据驱动：新增关卡只需加定义与场景模块。
- 构建体积：JS 256.60 → 329.37 kB（gzip 77.54 → 97.73 kB）、CSS 47.64 → 55.21 kB（gzip 10.93 → 12.51 kB）、HTML 23.75 → 26.25 kB（gzip 6.31 → 7.18 kB），无新增依赖。
- 网络：推送与线上回归沿用 2.2 的代理 + 重试方案。

---

## 10. 技术验收

- `node --check` 全部改动 JS 通过；`npm run build` 通过；本地 `npm run test:smoke` **332 / 332** 连续两轮一致；0 未捕获异常 / 0 `console.error` / 0 资源加载失败；18 个测试页面全部识别游戏实例。
- 线上回归结果见 `docs/3.0/QA_REPORT.md` §7 与 `docs/3.0/DELIVERY_REPORT.md`。

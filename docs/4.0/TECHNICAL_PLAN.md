# TECHNICAL PLAN — DINO ADVENTURE 4.0 · EON 归寂回响

> 版本：4.0.0｜范围：4.0 新增 / 修改的模块、数据流、兼容性与测试策略
> 运行时仍然零第三方依赖：Vite 8 + 原生 ESM JavaScript + Canvas 2D + Web Audio。

---

## 1. 变更总览

| 模块 | 文件 | 变更性质 |
| --- | --- | --- |
| 伙伴数据与绘制 | `src/game/Companions.js`（新增） | `COMPANIONS` 四位伙伴定义、`COMPANION_IDS`、`getCompanionDef`、`companionForWorld`、`getCompanionState`、`hasCompanion`、`joinedCompanionIds`、`drawCompanion`、`COMPANION_SLOTS`、`companionFootY` |
| 终章关卡 | `src/game/levels/GenesisLevel.js`（新增） | `createGenesisLevel()`、`GENESIS_WORLD_WIDTH=5600`、`GENESIS_REGIONS`、`getGenesisRegionIndex`、场景绘制（backdrop / terrain / checkpoint / gate / barrier / foreground / atmosphere / erosion / eon orb / echo orb / companion bolt） |
| 关卡注册 | `src/game/levels/Levels.js` | `DEFINITIONS.genesis`（order 5、hasBoss、bossName、bossHp 40、parTime 360、special、music 'genesis'）；`LEVEL_IDS` 5 项 |
| 进度与奖励 | `src/game/Progression.js` | `WORLDS.genesis` 改 `status:'ready'` / `levelId:'genesis'`；`nextLevelId('sky')='genesis'`；`currentAdventureLevel` 四章全通后返回 `genesis`；`REWARDS.clearBonus.genesis=180`、`parTime.genesis=360`；`ENEMY_CODEX` +2（`echo`、`boss_eon`）= 13；`BADGES` +2（`all_companions` 伙伴同行、`genesis_clear` 归寂回响）= 11；`computeVictoryRewards` 在四章皆通时授予 `all_companions`、终章授予 `genesis_clear` |
| 存档 | `src/game/SaveSystem.js` | 默认存档加 `levels.genesis`、`companions: []`、`endingSeen: false`；`LEVEL_RECORD_IDS` 含 `genesis`；`sanitizeRun` 白名单加 `'genesis'`；`sanitizeSave` 清洗 `companions`（`stringList` ≤ 40 字符、过滤为合法 id、最多 8 个）与 `endingSeen` |
| 主控 | `src/game/Game.js` | 伙伴状态（`activeCompanions / companionTimers / companionBolts / maxJumps`）、`_syncCompanions()`（构造时 + 续玩 / 新开局）、终章回调族（`onEchoCharge`、`onEonBoss*`、`spawnErosion`、`_updateEonFields`、`_updateCompanions`、`_nearestCompanionTarget`、`_updateCompanionBolts`）、`spawnEnemyShard` 支持 `eon` / `echo`、`_onBossWake` / `_onBossDefeated` / `onBossLand` / `_triggerVictory` / `getHudInfo` 扩展、debug 接口 |
| 敌人 | `src/game/entities/Enemy.js` | 新类型 `echo`（构造、游走 + 蓄力、`getHitRect`、受击击退、绘制 `_drawEcho`）；Boss `variant:'eon'`（`wake` 计时、`_updateEonBoss` 状态机、`_drawEonBoss`） |
| 主角 | `src/game/entities/Dinosaur.js` | 多段跳：`this.jumpsUsed < (game.maxJumps || 2)`，第三段初速 `-640`（注释与原二段跳 `-660` 不变） |
| 渲染 | `src/game/Renderer.js` | genesis 主题的 backdrop / terrain / checkpoint / gate / barrier / foreground / atmosphere 分支；`drawErosionFields`；主角身后绘制同行伙伴（地面贴合 `_surfaceBelow`、飞行偏移）；`eon` / `echo` 弹幕与 `companionBolts` 绘制 |
| 音频 | `src/game/AudioSystem.js` | `GENESIS_MELODY` / `GENESIS_BASS`（32 步 A 小调）+ `mode==='genesis'`；新音效 `echoShot`、`eonWake`、`eonBurst`、`eonField`、`eonSlam`、`eonStrike`、`companionHeal`、`companionShield`、`companionBolt`、`ending` |
| 界面 | `src/ui/GameUI.js`、`index.html`、`src/styles/style.css` | 首页终章入口、伙伴手册页签、终章结算（`is-finale` / `FINALE CLEAR` / 五章通关）、`showEnding()` / `hideEnding()`、结局 overlay、HUD 前缀、故事面板 / 帮助 / 设置文案、4.0 首页压缩与紫金样式、结局样式与响应式 |
| 测试 | `tests/smoke.mjs` | 旧断言按 4.0 口径更新；新增 8g 节（终章与伙伴同行全流程）；清理 `tests/_probe.mjs` |

---

## 2. 关键数据流

### 2.1 开局（`_beginGame` / `_startFreshRun` / `continueGame`）

1. `_syncCompanions()`：按已通关的 `forest / ice / volcano / sky` 补齐 `save.companions`（老档兼容）。
2. `_refreshMods()`：`mods.maxHp`、`shield` 等照旧。
3. `_beginGame` 末尾：
   ```js
   this.activeCompanions = def.id === 'genesis' ? joinedCompanionIds(this.save) : [];
   this.companionTimers = {};
   for (const cid of this.activeCompanions) {
     const aid = getCompanionDef(cid)?.aid;
     this.companionTimers[cid] = aid && aid.cooldown > 0 ? aid.cooldown : 0;
   }
   this.companionBolts = [];
   this._eonEvents = [];
   this.maxJumps = 2 + (hasCompanion(this.save, 'aeri') ? 1 : 0);
   if (this.level.erosions) this.level.erosions = [];
   ```
4. `returnToHome` 清空 `companionBolts / activeCompanions / companionTimers / _eonEvents`。

### 2.2 每帧（`updatePlaying`）

```
… _updateBoss / 敌人 / 碰撞 …
   ├─ _updateEnemyProjectiles(dt)   // eon / echo 弹幕
   ├─ _updateEonFields(dt)          // 侵蚀领域：warn → active（单次命中）→ done
   ├─ _updateCompanionBolts(dt)     // 余烬弹追踪与命中
   …
   └─ _updateCompanions(dt)         // 每位伙伴的助力冷却与触发（仅 genesis、仅 playing）
```

- `_updateCompanions(dt)`：`moss` 治疗（未满血 +1，冷却 24s；满血 0.8s 余量）、`frost` 护盾（`shieldTimer = max(shieldTimer, 1.2)`，冷却 20s；已有护盾 / 无敌时 0.6s 余量）、`ember` 余烬弹（目标在 `_nearestCompanionTarget` 中选择，冷却 10s；无目标 1.2s 余量）、`aeri` 跳过（常驻三段跳由 `maxJumps` 控制）。每次触发写入 `_eonEvents`（`aid:<id>`）并调用对应音效。
- `_updateCompanionBolts(dt)`：每帧把速度方向朝目标旋转（`maxTurn = 7.5 * dt`，速度恒定 430），AABB 命中 `_hitEnemy(e, 1, dir, 'companion')`；越界（镜头外 120px / y 范围）或 1.8s 超时移除。
- `_updateEonFields(dt)`：`warn` 0.72s（粒子预警）→ `active` 0.9s（音效 / 屏震 / 爆发粒子；伤害区 `x ± (w/2 − 8)`、`GROUND_TOP − 68 .. GROUND_TOP`；`hit` 保证每根柱只造成一次 1 点伤害）→ `done` 并从 `level.erosions` 过滤。

### 2.3 Boss 状态机（`Enemy._updateEonBoss`）

- 状态字段：`mode`（`hover` / `slam` / `recover`）、`attack`（`idle` / `slam` / `burst` / `strike` / `field` / `stun`）、`telegraph`、`attackTimer`、`stunTimer`、`attackIndex`、`phase2`、`vx`、`slamVy`、`slamTargetX`。
- 一阶段循环 `['slam','burst','strike','field']`；二阶段 `['slam','burst','strike','burst','field','strike']`。
- 前摇结束：`slam → mode='slam'`（`onEonBossDive`）、`strike → vx = facing * 380/440`（`onEonBossStrike`）、`burst → onEonBossBurst`、`field → onEonBossField`。
- 落地：`mode='recover'`，`onBossLand`（冲击波 128 + `onEonBossSlam`），地面范围伤害 `nearGround && dx < 104`。
- 撞墙：`attack='stun'`，`stunTimer 0.96 / 0.72`，`onEonBossWallCrash`。

### 2.4 通关与结局（`_triggerVictory` → `showResult` → `showEnding`）

- `_triggerVictory`：`rewards = computeVictoryRewards(save, …)`；`bossId` 映射 `genesis → boss_eon`；`companionForWorld(levelId)` 写入 `save.companions`；`isFinale = levelId === 'genesis'`，此时 `save.endingSeen = false`；`lastResult` 追加 `isFinale / companions / companion`。
- `Game.updateVictory` 1.75s 后 `state='result'` → `ui.showResult(lastResult)`。
- `showResult`：`isGenesis` → 标题「终章通关！」/ `FINALE CLEAR` / 五章通关文案 / 「继续冒险」隐藏；随后 `setTimeout 520ms` 若仍在 `result + win + genesis` 则 `showEnding()`。
- `showEnding()`：隐藏结算、`stage.dataset.screen='ending'`、渲染伙伴芯片、显示 `#overlay-ending`、`audio.ending()`、80ms 后聚焦「回到首页」。
- `hideEnding()`：隐藏、`save.endingSeen = true`、`saveSystem.save(save)`。
- 按钮：`#btn-ending-explore` → `hideEnding() + game.restart()`；`#btn-ending-home` → `hideEnding() + game.returnToHome()`；`Esc` 在结局界面 → `hideEnding()` 并重新显示结算面板。

### 2.5 Debug 接口（`Game._createDebugApi`）

| 接口 | 用途 |
| --- | --- |
| `debug.companionTick(seconds)` | 按 ≤ 0.05s 步长推进 `_updateCompanions`（验证治疗 / 护盾 / 余烬援护） |
| `debug.setCompanionTimer(id, seconds)` | 设置某位伙伴的助力剩余冷却 |
| `debug.erosionTick(seconds)` | 按 ≤ 0.05s 步长推进 `_updateEonFields`（验证预警 → 喷发 → 消散） |
| `snapshot()` 新字段 | `companions`、`companionTimer`、`companionBolts`（数量）、`companionOwned`、`maxJumps`、`erosions[{x,w,state,timer,hit}]`、`eonEvents`（最近 80 条）、`endingSeen` |

---

## 3. 兼容性

- **存档**：`sanitizeSave` 对 `companions` 做白名单过滤（只接受 `moss/frost/ember/aeri`）、`endingSeen` 布尔化、`levels.genesis` 默认 `{cleared:false,stars:0,best:null}`；`sanitizeRun` 的 `levelId` 白名单为 `['ice','volcano','sky','genesis']`，未知值回退 `forest`。
- **3.0 老档**：无 `companions / endingSeen / levels.genesis` 字段时，构造函数中 `_syncCompanions()` 按已通关世界自动补齐伙伴；`endingSeen` 默认 `false`；终章记录默认未通关。
- **Boss 模式**：`_beginGame` 的 Boss 唤醒坐标 `bossTriggerX ?? (sky ? 4470 : eon ? 3900 : 4290)`；`_updateGate` 的 `hasBoss ? bossDefeated : barrier.open` 逻辑对五关一致，未改动既有四关行为。
- **既有四关**：`forest / ice / volcano / sky` 的关卡数据、数值、机关均未改动；`Dinosaur` 仅把跳跃上限改为 `game.maxJumps || 2`（默认仍为 2）。

---

## 4. 测试策略

- 入口：`npm run test:smoke`（`tests/smoke.mjs`，playwright-core + 系统 Edge，先 `npm run build` 并保证 `npm run preview` 运行于 127.0.0.1:4173）。
- 结构：按 `step('…')` 分节，每节独立 `browser.newContext()` 注入夹具存档；断言统一走 `check(name, ok, detail)`，结果写入 `tests/screenshots/report.json`。
- 4.0 新增 **8g 节**（终章与伙伴同行），用例分组：
  1. 全新存档：入口锁定 / 点击提示 / 伙伴手册 0/4；
  2. 3.0 老档（四章全通、无 4.0 字段）：自动补齐、首页入口、世界地图、伙伴手册 4/4、关卡选择；
  3. 终章开局：主题、宽度、区域、生命、敌人编成、Boss 沉睡、四伙伴、三段跳；
  4. 局内：区域推进与检查点、隐藏宝箱、残响之灵图鉴、苔苔 / 霜霜 / 焰焰助力与冷却；
  5. Boss：唤醒与血条、一阶段招式与残响弹、二阶段、侵蚀领域预警 / 时序、归寂屏障阻挡；
  6. 击败 Boss：屏障消散、门开启、图鉴 `boss_eon`、生命 +1、提示；
  7. 结算：FINALE CLEAR、五章通关文案、奖励与徽章、无「继续冒险」；
  8. 结局：内容、伙伴芯片、按钮与焦点、`endingSeen=false`；
  9. 「重游终章」：`endingSeen=true` 立即落盘、全新重开、真实按键三段跳与落地重置；
  10. 返回首页：终章入口已通关、冒险日志新增纪录、再次挑战重置。
- 现有 `8f` 节补充：`sky` 通关解锁终章、云云加入、终章续玩存档、未知关卡回退。
- 稳定性手段：Boss 观测窗口内用 180ms 间隔的 `setHp(maxHp)` 保持满血（避免弹幕偶然击倒导致测试中断）；关键状态用页面内 `requestAnimationFrame` 轮询在同帧抓取（`burst` 弹幕类型、结算面板文案在结局覆盖前抓取）。

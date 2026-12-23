# Dino Adventure 2.2 · 技术方案与实现说明（TECHNICAL_PLAN）

> 基线：2.1（`8b406e5`）。技术栈不变：**Vite 8 + 原生 JavaScript（ES Modules）+ Canvas 2D**，固定逻辑分辨率 960×540，等比缩放舞台；无新增运行时依赖，无新增第三方包。

---

## 1. 本轮改动总览

| 模块 | 文件 | 性质 |
| --- | --- | --- |
| 火山关卡数据与美术绘制 | `src/game/levels/VolcanoLevel.js`（新增，约 1000 行） | 新增 |
| 关卡注册 | `src/game/levels/Levels.js` | 修改：`DEFINITIONS.volcano` |
| 新敌人与熔岩巨龙 | `src/game/entities/Enemy.js` | 修改：`ember` / `magma` / `boss(lava)` 逻辑 + 绘制 |
| 玩法系统 | `src/game/Game.js` | 修改：冲撞、甩尾弧光/冲击波、吐息样式、喷口/熔岩池/落石/喷发/火柱、Boss 事件回调、调试接口 |
| 弹体样式 | `src/game/entities/Projectile.js` | 修改：`STYLES = { fire, teal, frost }` |
| 主角视觉 | `src/game/entities/Dinosaur.js` | 修改：Lv.3 霜焰尾 / 冰蓝翼膜金翼骨（沿用 2.1 第二版方案，无晶冠） |
| 渲染 | `src/game/Renderer.js` | 修改：火山背景/地形/前景/大气、熔岩屏障/检查点/门、熔岩巨石、熔岩弹、甩尾弧光、冲击波 |
| 成长数据 | `src/game/Progression.js` | 修改：`WORLDS.volcano ready`、解锁链、奖励、徽章、图鉴、Lv.3 文案 |
| 存档 | `src/game/SaveSystem.js` | 修改：`levels.volcano`、`storySeen`、`sanitizeRun` 接受 `volcano` |
| 界面 | `src/ui/GameUI.js`、`index.html`、`src/styles/style.css` | 修改：首页第三关卡入口 + 故事按钮、故事弹层、HUD 关卡前缀、结算/世界地图/关卡选择文案、三列关卡选择与 6 导航单行 CSS |
| 音频 | `src/game/AudioSystem.js` | 修改：`volcano` 背景旋律/低音；`dragonRoar` / `lavaShot` / `lavaErupt` / `crash` |
| 测试 | `tests/smoke.mjs` | 修改：旧断言改 2.2 口径；新增 8e（24 项）；总 291 项 |

---

## 2. 关键架构决策

### 2.1 火山关卡作为一个独立数据 + 绘制模块（`VolcanoLevel.js`）

沿用冰洞（`IceCaveLevel.js`）的模式：纯数据定义（平台、地面段、熔岩池、尖刺、喷口、巨石、检查点、落石、敌人、宝箱、屏障、门）+ 纯绘制函数（背景/地形/前景/大气/检查点/门/屏障/熔岩巨石/熔岩弹/熔岩球体）。
`Levels.js` 的 `DEFINITIONS.volcano` 描述元数据：`id/order/name/chapter/en/desc/worldWidth/theme/hasBoss/bossName/bossHp/parTime/special/crystalTotal/music/regions/getRegionIndex/createState`。
导出 `ventActiveHeight(vent, time)` 作为「喷口当前高度」的唯一事实来源，`Game._updateVents` 与绘制/碰撞共用同一函数，避免视觉与判定不一致。

### 2.2 熔岩巨龙：复用 Boss 骨架的独立状态机（`Enemy._updateLavaBoss`）

与 `_updateFrostBoss` 并列，互不影响：
- 空中阶段（`!onGround`）→ 落地进入 `attack='slam'` 与 `attackTimer` 硬直；
- 持续型 `breath`（`breathLeft` 计时，期间每帧回调 `game.onLavaBossBreath(this, dt)`）；
- `charge`（前摇后 `vx = facing × speed`，撞墙或超时进入 `stun`）；
- `volley`（前摇后按 `volleyLeft` 逐发 `game.spawnEnemyShard(this, offset)`）；
- `eruption`（前摇结束瞬间回调 `game.onLavaBossEruption(this)`，由 `Game` 生成 `level.eruptions`）；
- 通用 `stunTimer` 硬直与 `attackIndex` 循环。一阶段 `['slam','breath','charge','volley','eruption']`，二阶段 `['slam','eruption','breath','volley','charge','eruption']` 且各前摇/硬直更短。
- 旧 Boss（`moss` / `frost`）分支未改动。

### 2.3 火山机关统一由 `Game` 驱动、`level` 存状态

- `level.vents`：每个喷口 `{id,x,w,period,offset}`，`_updateVents(dt)` 按 `ventActiveHeight` 取高度 → 粒子 + AABB 伤害。
- `level.icicles`（落石）：`_updateIcicles` 按玩家水平距离触发的 `idle → warn(0.42s) → fall → gone` 状态机。
- `level.movers`（熔岩巨石）：沿用 `movers` 的往返运动字段 `{minX,maxX,speed,dir}`，Renderer 用 `drawMagmaBoulder` 绘制。
- `level.eruptions`：`spawnLavaEruption(x,minX,maxX)` 压入 `{x,state:'warn',timer:0.82,warnTime,burstTime:0.52,hit,done}`，`_updateEruptions(dt)` 推进并判定 `{x-22, w:44, y:GROUND_TOP-140, h:140}`。
- `hazards` 中的 `kind:'lava'`：`_checkHazards` 使用 `{x: spike.x, y: spike.y-42, w: spike.w, h: spike.h+42}` 作为烫伤区，命中后把玩家弹回最近岸边（`leftEdge-30` / `rightEdge+30`），不触发坠落死亡流程。

### 2.4 打击感：数据驱动的瞬时反馈

- 新增 `Game.shockwaves`（`{x,y,age,life,maxRadius,color}`）与 `Game.meleeSlashes`（`{x,y,dir,age,life,maxRadius}`），由 `_hitEnemy`（heavy 分支）与 `onMeleeStart` 写入，`Renderer` 统一绘制并在 `_updateEffects` 中衰减。
- 卡肉沿用既有 `hitStop`：`_hitEnemy` 中 `hitStop = Math.max(hitStop, source==='dash' ? 0.07 : enemy.isBoss ? 0.03 : 0.065)`；`tick()` 在 `hitStop>0` 时以 0.18× 时间倍率推进并逐帧衰减。
- 冲刺冲撞：`_updateDashHit()` 在 `d.dashTimer > 0` 时用角色核心 AABB 检测敌人，`dashHitIds` 去重（每次冲刺每个敌人一次，`onDashStart` 时清空），造成 2 点伤害并走 `_hitEnemy(..., 'dash')`，触发 `audio.crash()`。
- 吐息样式：`onFireBreath` 按 `mods.evo` 计算 `style = evo>=3 ? 'frost' : evo===2 ? 'teal' : 'fire'`；`Projectile` 用 `STYLES[style]` 决定尺寸、拖尾密度、火星数与配色；`_explodeFire` 对升级样式增加粒子数与小型冲击环。旧构造参数 `true/false` 仍兼容映射到 `frost/fire`。

### 2.5 开场故事与首页布局

- `index.html` 新增 `#overlay-story`（`.panel-story`：kicker、`#story-title`、`.story-scroll`、`.story-chapters`、`#btn-story-start`、`#btn-story-skip`）。
- `GameUI`：`#btn-start` 在 `!save.storySeen` 时调用 `openStory(true)` 而不是直接开局；`_finishStory(startGame)` 统一写 `storySeen = true` 并持久化——`#btn-story-start` 传 `true`（直接 `newGame(currentAdventureLevel(save))`），`#btn-story-skip` 与 `Esc` 传 `false`（关闭并留在首页）；`#btn-story` 重播；`_closeModal('story')` 保持状态机一致。
- 首页 `.level-select` 改为三列网格（`.menu-row { display: contents }`、`.btn-level` 纵向排列主文案与英文副标题），`.menu-nav` 容纳 6 个按钮单行显示，解决新增入口后的面板溢出（桌面面板 bottom ≤ 舞台、手机全部位于舞台内）。
- HUD 区域名牌：`levelPrefix = (levelId === 'ice' || levelId === 'volcano') && levelName ? levelName : ''`，火山显示「远古火山 · 熔岩边境」。

### 2.6 成长数据与存档

- `Progression.js`：`WORLDS[volcano].status='ready'`、`levelId='volcano'`、`unlock={type:'level',levelId:'ice',text:'通关冰雪洞穴后解锁'}`；`isWorldUnlocked('volcano') → isLevelCleared(save,'ice')`；`REWARDS.clearBonus.volcano=90`、`parTime.volcano=240`；`computeVictoryRewards` 支持 `volcano`、追加 `volcano_clear` 徽章并处理 `next=null`；`ENEMY_CODEX` +3、`BADGES` +1。
- `SaveSystem.js`：`LEVEL_RECORD_IDS` 加 `volcano`；默认存档新增 `levels.volcano` 与 `storySeen:false`；`sanitizeRun` 接受 `levelId` 为 `volcano`；`sanitizeSave` 读取 `storySeen`。仍使用同一 key `dino-adventure-save-v1`，2.1 旧档自动补默认值。

### 2.7 调试接口（仅测试用，不影响游玩）

- `debug.clearInvuln()`：清除受伤无敌（供自动化测试把伤害归因到指定招式）。
- `debug.snapshot()` 扩展：`projectileStyles`（飞行中吐息弹样式数组）、`enemyProjectileKinds`（敌方弹体种类数组，熔岩弹为 `'lava'`），配合 8e 断言吐息升级样式与熔岩弹幕。原有的 `shockwaves / meleeSlashes / hitStop / boss* / vents / icicles / eruptions / enemiesAlive[].mode` 等字段继续输出。

---

## 3. 数据流（火山帧内顺序）

```
tick(dt)
 ├─ hitStop 衰减（>0 时以 0.18× dt 推进本帧）
 ├─ Game._update…（玩家输入 / 冲刺冲撞 _updateDashHit / 近战 _updateMelee）
 ├─ 敌人 update → Enemy._updateLavaBoss / ember / magma → 回调 Game.onLavaBoss*(…)
 │     ├─ Telegraph → 飘字 + 音效 + 相机
 │     ├─ Breath → 每帧粒子 + 正面 200×64 判定 damagePlayer(1, …, 'lavaBreath')
 │     ├─ Volley → spawnEnemyShard(…, kind:'lava') → enemyProjectiles
 │     └─ Eruption → spawnLavaEruption(x) → level.eruptions（warn 0.82s → burst 0.52s）
 ├─ _checkHazards（lava 烫伤弹回） / _updateVents / _updateEruptions / _updateIcicles
 ├─ shockwaves / meleeSlashes / particles 衰减
 └─ Renderer.render：背景 → 地形 → 机关 → 敌人 → 弹体 → 屏障 → 主角 → 粒子/冲击波/飘字 → 前景与大气
```

---

## 4. 修改文件清单（`git diff --stat`）

```
index.html                      |  43 +-
src/game/AudioSystem.js         |  47 ++-
src/game/Game.js                | 667 +++++++++++++++++++++++++++++++++++----
src/game/Progression.js         |  32 +-
src/game/Renderer.js            |  75 +++-
src/game/SaveSystem.js          |   8 +-
src/game/entities/Dinosaur.js   |  86 +++-
src/game/entities/Enemy.js      | 848 +++++++++++++++++++++++++++++++++++++++-
src/game/entities/Projectile.js | 128 ++++--
src/game/levels/Levels.js       |  27 +
src/styles/style.css            | 150 +++++++
src/ui/GameUI.js                | 126 ++++++-
tests/smoke.mjs                 | 634 ++++++++++++++++++++++++++++++--
新增：src/game/levels/VolcanoLevel.js、docs/2.2/*.md、docs/screenshots/2.2/*.png
```

未改动：`package.json` / `package-lock.json`（依赖不变）、`vite.config.js`、`.github/workflows/deploy-pages.yml`、`src/game/config.js`（PLAYER/BOSS 数值未动）、`PROJECT_STATUS.md`、`docs/2.0/`、`docs/ai_team/`。

---

## 5. 测试策略

- 冒烟测试仍为单文件 `tests/smoke.mjs`（playwright-core + 系统 Edge headless，针对 `npm run preview` 的 `dist/`），共 **291 项断言**：
  `1(25) 2(41) 3(9) 4(11) 5(20) 6(20) 7(7) 8(14) 8b(31) 8c(31) 8d(54) 8e(24) 9(4)`。
- 新增 8e 覆盖火山开局、敌人编成、HUD、甩尾打击感、冲刺冲撞、Lv.3/Lv.2 吐息样式、落石、火灵熔岩弹、喷口、熔岩池、甲虫冲锋、Boss 沉睡/唤醒/五招/招式效果/二阶段/击败/结算/奖励/徽章/持久化/首页/重玩。
- 稳定性处理：卡肉 `hitStop` 仅 1–2 帧，改为在页面内用 `Object.defineProperty` 钩住 `hitStop` 赋值记录峰值（并在读取前 `await` 安装完成，避免与按键事件竞态）；暂停「重新开始」断言改为记录重置瞬间的 `time` 并检查其后 300ms 内的增量，避免机器负载导致偶发超时。
- 运行方式：`npm run build && npm run preview`（终端 1）→ `npm run test:smoke`（终端 2）；公网回归用 `DINO_URL=https://green-dino-dev.github.io/Dino-Adventure/ DINO_PROXY="$HTTPS_PROXY" npm run test:smoke`。

---

## 6. 已知技术债

1. 单文件冒烟测试已 2900 行，后续可拆 section；`Progression.js` 纯函数仍由端到端覆盖，未加 Node 单测。
2. 冰洞「继续游戏」的落石/半融冰块状态未持久化（2.1 遗留，火山落石同理），仅检查点、已击败敌人、已取果实与金币持久化。
3. 火山落石 / 喷口 / 熔岩池的碰撞体为矩形近似，与像素美术边缘存在数像素宽容差。
4. 触屏 568×320 极窄横屏按钮 < 48px 为 2.0 遗留限制，本轮未处理。

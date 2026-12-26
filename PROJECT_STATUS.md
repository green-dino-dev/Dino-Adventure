# PROJECT STATUS — DINO ADVENTURE · 心火

> 更新时间：2026-12-26（GMT+8）｜维护：EP / 制作人办公室
> **任何任务的第一步：先读本文件**，再读任务卡与相关文档；不要重新扫描整个仓库。
> 事实优先级：代码与实际测试结果 > 本文件 > 其他文档。发现不一致时先核实并更新本文件。

---

## 1. 一眼看板

| 项目 | 当前值 |
| --- | --- |
| 品牌定位 | 以小恐龙「豆豆 THE LITTLE ONE」为核心角色的原创游戏 IP；世界名 **PRIMORDIA · 初生纪元**（`WORLD_BIBLE.md`）；9.1 产品口径：**心火**——第三关焰焰的营地位于熔岩巨龙**前面**（先遇见焰焰、再踏入王座迎战巨龙），与营地伙伴互动（首次相遇或日常闲聊）后**本关**获得其营地祝福（生命之叶 / 霜晶庇护 / 余烬援护 / 风之托举），HUD 显示祝福徽章；伙伴仍不出战、不入队；祝福仅本关生效，回首页 / 重开 / 换关即清 |
| 线上版本 | **Dino Adventure 9.1.0「心火」**（功能提交 `9c23b7a`；文档提交 随本批交付同批提交（`docs(9.1)`）；Actions run `51955022273`；本地连续三轮全绿 `309 / 309`；线上回归 309 / 309（失败 0）） |
| GitHub 仓库 | <https://github.com/green-dino-dev/Dino-Adventure>（Public，默认分支 `main`） |
| 公网地址 | <https://green-dino-dev.github.io/Dino-Adventure/>（线上 index / CSS / JS sha256 与本地 `dist/` 一致） |
| 当前阶段 | **9.1「心火」**（2026-12-26）：在 9.0 全部玩法与数值之上做两处修正——① 火山关重排：营地 `camp_volcano` 4800→**4400**（焰焰 4520），熔岩巨龙 4460→**4950**（4780–5100），触发线 4290→**4720**，屏障 5040→**5260**，检查点 `cp_3` 4950→**4400**，落石 `rock_8` 4460→**5020**，`ember_4` cx 3960 / range 260，第 10 段岩浆怪 4090（4020–4200 精英）+ bat 4050；② 营地祝福 `Balance.CAMP_BLESSING = true` + `Game.campBuff`：`talkToPartner()` 成功即 `_grantCampBlessing()`，本关内苔苔治疗 / 霜霜护盾 / 焰焰余烬援护 / 云云三段跳生效，HUD `#hud-blessing` 显示「祝福名 · 伙伴名」；`run.campBuff` 落盘并经 `SaveSystem.sanitizeRun()` 校验 |
| 自动化测试基线 | **309 / 309**（2026-12-26；9.1 测试文件 15 节；对本地生产构建预览连续三轮全绿；线上 309 / 309；Microsoft Edge / Chromium；0 未捕获异常 / 0 `console.error` / 0 子资源失败） |
| 技术栈 | Vite 8 + 原生 JavaScript（ESM）+ Canvas 2D + Web Audio；逻辑舞台固定 960×540，CSS 缩放适配 |
| 依赖 | 运行时 **0** 第三方依赖；devDependencies 仅 `vite ^8.4.5`、`playwright-core ^1.66.1`（9.1 未新增任何依赖） |
| 存档 | `localStorage` 键 `dino-adventure-save-v1`（仅本地，不跨设备）；9.1 新增 `run.campBuff`（进行中存档内，可选；仅允许本关伙伴 id，否则清洗为 `null`）；9.0 的 `openingSeenV2` 与 8.0 的 `xp / shopOwned / collection.souvenirs / run.segments / segmentsDone / bossTier / bossHp` 全部沿用 |
| 版本号 | `package.json` `9.1.0`；首页徽章「9.1 · 心火」；`<title>`「Dino Adventure · 心火」；副标「小恐龙的大冒险 · 心火」；标语 `THE JOURNEY SHINES — A Tiny Dinosaur, A Big Adventure.` |
| 部署 | `.github/workflows/deploy-pages.yml`：push `main` 或手动触发 → `npm ci` + `npm run build` → GitHub Pages。**推送 `main` = 自动发布** |
| 许可证 | 尚未添加 `LICENSE`（README 已注明） |

---

## 2. 当前游戏基线（9.1；8.0 数值与 9.0 体验基线未改动，改动前必须保护）

### 2.1 9.1 新增（顺序修正 + 营地祝福，不改数值）

- **火山关重排（`VolcanoLevel.js` / `Journey.js`）**：
  - `CAMPS.volcano = { x: 4400, y: 404, w: 240, partnerX: 4520 }`；`BOSS_TRIGGER_X = 4720`；`BARRIER_DEF.x = 5260`；`GATE_DEF = { x: 6020, w: 132, triggerX: 6064 }` 不变；
  - boss `{ x: 4950, minX: 4780, maxX: 5100 }`（`ENEMY_TWEAKS.volcano.boss.maxX = 5100`）；`cp_3.x = 4400`；`rock_8` 中心 5020；`ember_4` `{ cx: 3960, cy: 222, range: 260, cooldown: 2.0, hp: 2, drop: 3 }`；
  - `VOLCANO_SEGMENTS` 第 10 段：`magma(4090, 4020, 4200, 4, { elite: true })` + `bat(4050, 200, 2)`；其余 52 段 / 88 敌 / 4 精英 / 15 纪念品 / 8 尖刺审计值不变；
  - 营地 220px 安全半径：`ember_4` 余量 240、`volcano_s10_e1` 余量 240、`bat` 余量 340（`5.3 / 5.4` 全五关通过）。
- **营地祝福（`Balance.js` / `Game.js` / `SaveSystem.js` / `GameUI.js` / `style.css` / `index.html`）**：
  - `Balance.CAMP_BLESSING = true`；`Game.campBuff`（`'moss' | 'frost' | 'ember' | 'aeri' | null`）；
  - `talkToPartner()` 成功（`meet_*` / `camp_*`）→ `_grantCampBlessing(camp)`：设 `campBuff`、`companionTimers[id] = heal ? 1.2 : 0.8`（`jump` 即时 `_refreshMaxJumps()`）、`_eonEvent('blessing:' + id)`、对应音效、漂浮字 `${aid.name}！`、粒子、toast、`_syncRun()`、`_updateHud()`；
  - `_aidList()` 在 `COMBAT_ONLY` 返回 `[]`，`PARTNER_CAMP_ONLY` 返回 `CAMP_BLESSING && campBuff ? [campBuff] : []`；`_updateCompanions()` 先清空 `activeCompanions / guestCompanions`（不出战、不入队、无同行绘制）再结算；`_refreshMaxJumps()` 计入云云 +1；`_updateCompanionBolts()` 仅 `COMBAT_ONLY` 早退；`updatePlaying()` 在 `_updateEonFields(dt)` 后调用 `_updateCompanions(dt)` / `_updateCompanionBolts(dt)`（仅 `playing` 且非正式对话阶段）；
  - 生命期：`_startFreshRun()` 新局 `campBuff: null`；`_beginGame()` 重置；`_initJourney()` 仅当 `run.campBuff === campDef.partnerId` 恢复；`returnToHome()` 清空；`_syncRun()` 写 `run.campBuff`；`SaveSystem.sanitizeRun()` 校验并清洗；旧档缺省 `null`；`met`（已相遇记录）仍随 `save.companions` 跨局保留；
  - 观测：`getHudInfo().blessing`、`debug.snapshot().campBuff / blessing`、`debug.balance().campBlessing`；HUD `#hud-blessing.blessing-chip`（「余烬援护 · 焰焰」+ `title` 说明，无祝福隐藏）；帮助「伙伴营地 · 营地祝福」与 `help-tips`「营地祝福」条目。

### 2.1b 9.0 新增（体验层，不改数值；9.1 沿用）

- **开场动画**：`Game.startCinematic()` 移除 `COMBAT_ONLY` 早退；`GameUI.init()` 在 `!save.openingSeen || !save.openingSeenV2` 时自动播放；`finishCinematic()` 写入 `openingSeen / openingSeenV2` 并存档；`#btn-replay-cinematic` 首页重播；`#btn-cinematic-skip` / `X` 跳过；`debug.cinematic()` 返回 `{ active, time, duration, seen, seenV2 }`。
- **首页结构**：品牌区 → 档案条（金币 / 进化 / 旅者）→「开始冒险 / 继续游戏」→ `#home-record.task-board`（冒险任务板）→ `.menu-hub` 8 张 `.hub-card`（`#btn-map / #btn-evo / #btn-codex / #btn-hall / #btn-shop / #btn-replay-cinematic / #btn-help / #btn-settings`）→ 键位提示。首页无 `#btn-level-*`；五关入口 `#btn-level-{forest|ice|volcano|sky|genesis}` 在手册「关卡选择」页签（`.is-locked` / `#<id>-lock-tag` / `#<id>-level-sub = LOCKED`）。
- **冒险任务板**：`当前目标 / 下一站 / 旅程完成` 标签 + 关卡名（`curWorld.levelName`）+ `EN · 章节 · 世界名` + 徽章 + 描述 + 出发 / 进行中提示；统计 5 格（`旅者 Lv.n · 称号`、纪念品 `n/15`、商店收藏 `n/16`、累计金币、已通关次数；`.task-stats` 第一列 `1.55fr`）；冒险日志（最佳纪录或首通引导）。
- **剧情待机**：`Dinosaur.storyLock` 吞 `attack / fire / dash / shield / jump` 并清缓冲、`move = 0`、地面减速 `2600`、禁滑翔；`storyIdle = storyLock && control && onGround && |vx| ≤ 20`；`drawDino(..., { storyIdle })` 6.2s 循环（张望 / 两次眨眼 / 眯眼笑 / 小跳 `4.4px`）。
- **敌人沉睡态**：`Enemy.dormant / wakeFlash / awakeFromDormant()`；`_initJourney()` 预生成全部未清路段敌人（出生 / 已激活路段清醒，其余沉睡）；沉睡：不行动、不伤人、免疫全部伤害（`source === 'debug'` 除外）、不计入 HUD 剩余数、半透明 + `_drawDormantMarks()` 两枚白字深描边像素 `z z`（1.9× / 1.35×）、精英金冠；踏入路段 `_wakeJourneySegment()`（「!」+ 星屑 + `camera.addShake(2, 0.1)` + `timer ≥ 0.75` + `wakeFlash 0.4`）。森林开局 28 只（基础 8 清醒 + s1 2 清醒 + s2–s10 18 沉睡）。
- **终章法阵**：`bossPending = { tier, timer: 2.2, total: 2.2 }`；`Renderer._drawBossSummon(ctx, pending, time)` 在 `x = 4382` 绘制「归寂法阵」+ 倒计时标签「归寂法阵 · 守护者即将降临 X.Xs」；`snapshot().bossPending.total`。
- **渲染裁剪**：`Renderer.renderGame()` 只绘制 `[cam.x − 140, cam.x + view.width + 140]` 内的存活敌人。
- **实物收集**：`src/ui/ItemArt.js`（`ART` 33 项、`ITEM_ART_IDS`、`itemArtSvg(id)`、`UI_ICONS`）；纪念堂 31 卡与商店 16 卡均带实物图标 / 剪影且可点开 `#overlay-item` / `#item-detail`（纪念品：大图或剪影、「？？？」、线索、「前往…」；商店：大图、状态、价格、「带回家 · N 金币」/ 已收藏、`.btn-item-buy` 购买后 `_refreshItemDetail()` 即时刷新）；`Esc` 只关详情。
- **快照新增**：`enemiesAlive[].dormant`、`segments[].spawned / dormant`、`bossPending.total`、`player.frozen / storyIdle`。

### 2.2 8.0 玩法与数值基线（9.0 / 9.1 未改动，必须保护）

- **五大世界全部可玩**（`Progression.js` `WORLDS` 5 项 / `Levels.js` 5 关），顺序解锁：

  | 世界 | 关卡名 | 标准倍率 | 路段（段 / 敌 / 精英） | 纪念品 | 尖刺 | 营地（x） | 限时 `parTime` |
  | --- | --- | --- | --- | --- | --- | --- | --- |
  | 微光森林（宽 7300） | 微光森林 | ×1.00 | 10 / 20 / 1 | 3 | 0 | `camp_forest` 3940 | 180s（03:00） |
  | 冰雪洞穴（宽 5240） | 冰雪洞穴 | ×1.15 | 10 / 15 / 1 | 3 | 0 | `camp_ice` 2820 | 240s（04:00） |
  | 远古火山（宽 6200） | 远古火山 | ×1.30 | 10 / 17 / 1 | 3 | 0 | `camp_volcano` 4400（9.1 由 4800 前移） | 300s（05:00） |
  | 苍穹之境（宽 6400） | 苍穹之境 | ×1.45 | 10 / 16 / 0 | 3 | 0 | `camp_sky` 4200 | 360s（06:00） |
  | 生命源境（宽 5600） | 生命源境 | ×1.70 | 12 / 20 / 1 | 3 | 8 | `camp_genesis` 2760 | 420s（07:00） |

  `totalJourneySummary()` 审计值：`{"segments":52,"enemies":88,"elites":4,"souvenirs":15,"spikes":8}`。

- **总闸（`Balance.js`）**：`COMBAT_ONLY = false`、`STORY_ENABLED = true`、`PARTNER_CAMP_ONLY = true`、`ARENA_LOCKS = false`、`FINAL_BOSS_COUNT = 3`、`MAX_JUMPS = 2`、`CAMP_TALK_RANGE = 74`。
- **连续旅途（`Journey.js`）**：52 段，`tier = min(5, 1 + floor(i * 5 / count))`；踏入即激活（9.0 起为唤醒沉睡敌人），不封锁、不停步；清空得金币 `1 + t`（2–6）与经验 `10 + 4t`（14–30），安全段不发奖励；进度 `run.segments / segmentsDone` 落盘。
- **伙伴营地（每关 1 座）**：`CAMPS` 平台 240px 宽；`CAMP_SAFE_RADIUS = 220` 内无敌人与机关；靠近按 `E`：首次 `meet_*`（+15 经验、收录伙伴），此后 `camp_*` 闲聊；9.1 起互动后授予**本关营地祝福**（`CAMP_BLESSING`，见 2.1）；伙伴仍不出战、不入队、无同行绘制（`PARTNER_CAMP_ONLY = true`）；9.1 火山关营地 / 焰焰在熔岩巨龙前面（营地 4400–4640 / 焰焰 4520 → 触发线 4720 → 王座 4780–5100 → 屏障 5260）。
- **终章三守护者连战**：`shade` 寂影（24）→ `eclipse` 黯潮（30）→ `wither` 枯寂（36）；`finalBossHp` 标准 41 / 51 / 61、Lv.5 72 / 89 / 107（合计 268 ≤ 270）；过渡守护者倒下 → 生命 +1、1.4s 无敌、清弹幕、+26 经验、退场对话、`bossPending` 2.2s（9.0 地面法阵预警）→ 下一位满血登场；第三位倒下才解屏障（x 4870）、开新生之门（x 5450 / 触发 5496）与结局。
- **终章新怪与机关**：`wisp` 蚀魂幽火 13 只（追踪 / 受击只击退 0.24s / 回巢）、`sentry` 源核哨兵 5 只（蓄力 0.55s 远程弹 / 受击打断 / 不吃击退）、`GENESIS_SPIKES` 8 组（x 880 / 1720 / 2380 / 3540 / 4120 / 4470 / 4760 / 5300，`spikePhase`）。
- **剧情与跳过**：`Dialogues.js` 70 段；`isDialoguePhase()` 仅在正式剧情为真（见闻 / 瞬时台词不冻结）；对话阶段不掉血、落坑不扣血、9.0 起锁走位；`X` / `#dialog-skip`（「跳过剧情 `X` ▸▸」）清空正式剧情队列；`E` 推进 / 营地交谈。
- **成长与收藏（`Meta.js` / `Progression.js`）**：`XP = { kill 6, eliteKill 14, bossTier 26, souvenir 20, firstMeeting 15, clearBase 40, clearPerStar 18, firstClear 30, newMaxComboPer10 8 }`；`MAX_PROFILE_LEVEL = 30`、`xpForLevel(n) = 30(n-1)² + 30(n-1)`；7 档称号；纪念品 15 件；`SHOP_ITEMS` 16 件总价 1320（纪念品 5 / 奖品 5 / 装饰 6，只卖收藏不卖数值）；徽章 15 枚；图鉴 16 条；手册 7 页签（世界地图 / 关卡选择 / 进化 / 收藏 / 故事 / 纪念堂 / 商店）。
- **玩家上限**：生命 7、吐息伤害 4、冲刺冷却 0.67s、尾击伤害 2、二段跳 2。
- **五关 × 试炼倍率**（`enemyHpMul`，未乘路段系数）：

  | 关卡 | Lv.0 | Lv.1 | Lv.2 | Lv.3 | Lv.4 | Lv.5 |
  | --- | --- | --- | --- | --- | --- | --- |
  | 微光森林 | ×1.00 | ×1.15 | ×1.30 | ×1.45 | ×1.60 | ×1.75 |
  | 冰雪洞穴 | ×1.15 | ×1.32 | ×1.50 | ×1.67 | ×1.84 | ×2.01 |
  | 远古火山 | ×1.30 | ×1.50 | ×1.69 | ×1.89 | ×2.08 | ×2.28 |
  | 苍穹之境 | ×1.45 | ×1.67 | ×1.89 | ×2.10 | ×2.32 | ×2.54 |
  | 生命源境 | ×1.70 | ×1.95 | ×2.21 | ×2.47 | ×2.72 | ×2.98 |

- **硬上限**：`MAX_TOTAL_HP_MUL = 3.0`、`MAX_BOSS_HP = 120`、`MAX_BOSS_TOTAL_HP = 270`、`MAX_ELITE_HP = 24`、`MAX_MOB_HP = 20`；`checkBalanceInvariants()` 返回 `[]`。
- **旧系统（保留代码、运行时停用）**：7.0 遭遇战（`ARENA_LOCKS = false`）、6.x 伙伴出战（`PARTNER_CAMP_ONLY = true`）；测试口径 `partyOwned = []`、`maxJumps === 2`、`arenas.length === 0`。

---

## 3. 9.1 路线图状态（心火）

| 阶段 | 内容 | 状态 | 证据 / 备注 |
| --- | --- | --- | --- |
| PHASE 1 | 火山关重排（营地在巨龙前面；触发线 / 屏障 / 检查点 / 落石 / 余烬怪 / 第 10 段随迁；安全半径保持） | **已完成** | `VolcanoLevel.js`、`Journey.js`；测试 5.15 / 5.16 / 5.16b；`5.3 / 5.4` 全五关通过 |
| PHASE 2 | 营地祝福系统（`CAMP_BLESSING`、`campBuff`、`_grantCampBlessing`、`_aidList / _updateCompanions / _updateCompanionBolts / _refreshMaxJumps` 接线、`run.campBuff` 落盘与 `sanitizeRun` 校验） | **已完成** | `Balance.js`、`Game.js`、`SaveSystem.js`；测试 3.13 / 5.17 / 5.18 / 5.19 / 5.20 / 13.6 |
| PHASE 3 | HUD 与文案（`#hud-blessing` 徽章、帮助「伙伴营地 · 营地祝福」+ `help-tips`、设置提示、9.1 心火版本口径） | **已完成** | `index.html`、`GameUI.js`、`style.css`、`package.json`；测试 1.1 / 1.2 / 1.17c / 1.18 / 5.18 |
| PHASE 4 | 测试升级与回归（`tests/smoke.mjs` 升为 9.1 版 309 项 / 15 节，本地连续三轮全绿 + 线上回归） | **已完成** | 本地三轮 309 / 309；线上 309 / 309（失败 0）|
| PHASE 5 | 文档、截图、提交、部署与线上回归 | **已完成** | `docs/9.1/DELIVERY_REPORT.md`、`docs/screenshots/9.1/`（5 张）、`CHANGELOG.md`、`README.md`、`PROJECT_STATUS.md`、`GAME_DESIGN_DOCUMENT.md`（§24）；功能提交 `9c23b7a`、Actions run `51955022273` |

---

## 4. 单一事实源与文档体系

- 数值与 buff：**`src/game/Balance.js`**（9.1 新增 `CAMP_BLESSING = true`；数值上限未改动）。
- 路段 / 营地 / 纪念品 / 尖刺编排：**`src/game/Journey.js`**（改坐标必须同步测试与 `docs/8.0/DELIVERY_REPORT.md`）。
- 经验 / 称号 / 商店：**`src/game/Meta.js`**。
- 实物图标：**`src/ui/ItemArt.js`**（`ART` 33 项、`itemArtSvg`、`UI_ICONS`；新增收藏必须同步补图标）。
- 对话与世界观：`Dialogues.js`（70 段）、`WORLD_BIBLE.md`。
- 关卡几何与 `parTime`：`src/game/levels/Levels.js`；世界 / 解锁 / 试炼 / 徽章 / 图鉴文案：`src/game/Progression.js`。
- 玩法设计：`GAME_DESIGN_DOCUMENT.md`（§18 5.0、§19 6.0、§20 6.1、§21 7.0、§22 8.0、§23 9.0、**§24 9.1**）。
- 9.1 阶段报告（最新）：`docs/9.1/DELIVERY_REPORT.md`；归档截图 `docs/screenshots/9.1/`（5 张）。
- 9.0 阶段报告：`docs/9.0/DELIVERY_REPORT.md`；归档截图 `docs/screenshots/9.0/`（9 张）。
- 历史阶段报告：`docs/8.0/`、`docs/7.0/`、`docs/6.2/`、`docs/6.1/`、`docs/6.0/`、`docs/5.0/`、`docs/4.0/`、`docs/3.0/`、`docs/2.1/`、`docs/2.2/`；受保护目录 `docs/2.0/`、`docs/ai_team/` 保持**不修改、不暂存**。

---

## 5. 待决策事项（需用户确认）

| 编号 | 议题 | 现状与建议 | 影响 |
| --- | --- | --- | --- |
| D-028 | 是否让关卡自带的 8.0 基础敌人也进入沉睡态 | 9.0 只为路段敌人启用 `dormant`；森林的 `slime_1..4 / bat_1..3` 等不带 `segmentId` 的基础敌人仍清醒站立。若希望「进关后所有敌人都在睡」，可在 `_initJourney` 或 `levels/*.js` 为它们补 `dormant` 并同步 2.6 / 3.15 / 4.4 断言 | 开局第一段的初见压迫感 vs 统一感 |
| D-029 | 是否开放「偷袭沉睡敌人」 | 当前沉睡敌人免疫全部伤害（仅调试例外），必须踏入路段唤醒后开战；如希望允许远程偷袭，改 `_hitEnemy` 的 `dormant` 分支并同步 2.7b / 4.5 | 玩法深度 vs 设计初衷 |
| D-030 | 实物图标是否升级为位图 / 支持放大 | 当前 33 件为代码内 SVG（`ItemArt.js`），详情大图 142px；若要做「图鉴鉴赏 / 旋转展示」可扩展弹层或引入更高精度素材 | 美术工作量、包体 |
| D-025 | 营地伙伴是否要更多互动 | 8.0 起营地伙伴提供首次相遇 + 闲聊（`meet_* / camp_*`）；9.1 起互动还会授予本关营地祝福（生命之叶 / 霜晶庇护 / 余烬援护 / 风之托举）；若希望祝福跨关携带，需把 `campBuff` 从 `run` 提升到 `save` 并同步 `sanitizeRun` 与测试 | 内容量 vs 开发量 |
| D-031 | 营地祝福的强度与范围 | 9.1 按「它那一关就可以加那个 buff」实现为仅本关生效、复用 4.0 伙伴 `aid`（余烬援护 10s / 1 伤害、生命之叶 24s / +1、霜晶庇护 20s / 1.2s 盾、风之托举 +1 段跳）；若想更强 / 跨关，只改 `Companions.js` 的 `aid` 或生命周期，不动 `Balance` 上限 | 战斗手感、关卡难度 |
| D-026 | 终章归寂尖刺与三守护者战叠加 | 3 组尖刺（x 4120 / 4470 / 4760）与三守护者连战叠加；9.0 已给换场加 2.2s 法阵预警 | 终章手感 |
| D-027 | 7.0 遭遇战残留代码是否清理 | `CombatWaves.js` 与 `Balance.ARENA` 保留未删（运行时停用） | 包体与维护面 |
| D-015 | 谱系 Stage 04 / 05 | 仍标「后续版本」 | 外观工作量、`evo` 上限 |
| D-017 | 真机验收 | 仍未在真实 Android / iOS 设备人工实测（9.0 的详情弹层 / 沉睡 / 法阵表现、9.1 的营地祝福 HUD 与余烬弹、手机横屏首页与祝福徽章也只在 Chromium 移动模拟验证） | 移动端上线信心 |
| D-018 | 是否补充 `LICENSE` | 仓库公开但无许可证 | 开源合规 |
| D-019 | 是否增加 CI 自动测试 job | 当前 Actions 仅构建 + 部署 | 回归保障 vs 部署时长 |
| D-020 | 线上回归与本机网络 | 本机访问 `github.com` / `github.io` 间歇 TLS 重置 | 发布效率 |
| D-021 | 试炼与路段难度手感 | 9.0 未调数值；如实战偏难 / 偏易，只调 `LEVEL_HP_MUL / TRIAL_HP_STEP / SEGMENT_HP_STEP`（不变量自检拦截越界） | 数值体验 |

---

## 6. 已知风险与限制

1. **真机未验证**：手机端仅在 Chromium 移动模拟（844×390 横屏 / 390×844 竖屏，`isMobile / hasTouch`）下验证；9.0 的 `#overlay-item` 详情弹层在小屏上依赖 `max-width / max-height` 媒体查询缩放。
2. **沉睡态与基础敌人**：仅带 `segmentId` 的路段敌人会沉睡；基础敌人清醒（见 D-028）。`clearMobs` 类调试清怪会连带击杀沉睡敌人并发放击杀经验（测试已改为只清清醒敌人）。
3. **开场动画补播只发生一次**：`openingSeenV2` 只区分「进入过 9.0」；之后想再看只能从首页「开场动画」卡重播。
4. **法阵坐标为固定值**：`Renderer._drawBossSummon` 以 `x = 4382` 绘制，调整守护者落点必须同步。
5. **首页在极窄横屏**：844×390 已验证；更窄（如 640×320）需同步收紧 `.menu-hub / .hub-card` 尺寸。
6. **编排坐标耦合**：`Journey.js` 与 `levels/*` 强耦合；调整关卡地形或 `parTime` 必须同步 `tests/smoke.mjs` 第 3 / 4 / 5 / 10 节与 `docs/8.0/DELIVERY_REPORT.md` 编排表。
7. **浏览器覆盖有限**：自动化只在本机 Microsoft Edge（Chromium）执行；Firefox / Safari 未验证。
8. **本机网络不稳**：热点网络下 `github.com / github.io` 易超时或重置；push 需 `git -c http.version=HTTP/1.1` 重试，线上回归可加 `DINO_PROXY`。
9. **推送即发布**：任何 push 到 `main`（含文档）都会触发 Pages 重建与部署。
10. **测试报告不入库**：`tests/screenshots/` 被 gitignore；归档截图在 `docs/screenshots/9.1/`（最新，5 张）与历史目录（`9.0/` 9 张等）。
11. **性能无量化基线**：9.0 已对敌人做镜头 ±140px 裁剪，但未记录帧耗时 P95 / 长帧。
12. **存档仅本地**：清站点数据即丢档；无云同步；9.0 新增 `openingSeenV2` 且在 `SaveSystem` 清洗。
13. **真实 rAF 观察类断言的稳定性**：`bossPending` 2.2s 换场 / 法阵、退场对话、尖刺相位、手机触控连点等依赖真实帧循环；测试用页内轮询与单帧 evaluate；最终测试文件连续三轮本地全绿。
14. **火山关坐标耦合**：`VolcanoLevel.js` 与 `Journey.js` 中营地 4400 / 焰焰 4520 / 触发线 4720 / 王座 4950（4780–5100）/ 屏障 5260 / `cp_3` 4400 / `rock_8` 5020 / `ember_4` 3960 / 第 10 段 4090 互相约束；再调任一坐标须同步 `5.15 / 5.16 / 5.16b`、`11.x wakeAt.volcano 4740`、`13.8` 与 `5.3 / 5.4` 安全半径。
15. **营地祝福与对话阶段**：祝福计时 / 余烬弹只在 `playing` 且非正式对话阶段推进（与敌人冻结一致）；对话 / 暂停中不走冷却。`met` 已相遇记录随存档跨局保留，但 `campBuff` 仅本关；`PARTNER_CAMP_ONLY = true` 下 `activeCompanions / guestCompanions` 恒空（不出战 / 不入队 / 不绘制）。

---

## 7. 下一步建议（仅建议，未开始）

1. 真人试玩 9.1：重点体感「火山关先见焰焰、后战巨龙的节奏是否自然」「与焰焰互动后余烬援护的 HUD 徽章与余烬弹是否看得清、是否过强 / 过弱」「其他三关营地祝福（治疗 / 护盾 / 三段跳）手感如何」。
2. 真机验收（D-017）：Android Chrome 与 iOS Safari 上实测全屏、触控首页 8 卡、详情弹层滚动与关闭、法阵与沉睡表现、营地祝福 HUD 在手机横屏的排布。
3. 若继续打磨：D-025 / D-031 祝福强度与是否跨关、D-028 统一基础敌人沉睡、D-029 偷袭机制、D-030 实物图鉴鉴赏；所有数值改动仍须走 `Balance.js` 并保持 `checkBalanceInvariants()` 为空。
4. 工程侧可选：`LICENSE`（D-018）、CI 自动测试 job（D-019）、性能埋点基线。
5. 继续保护既有资产：每次改动保持 `tests/smoke.mjs` 309 项全绿并新增对应断言；受保护文档（`docs/2.0/`、`docs/ai_team/`）未经批准不修改。

---

## 8. 最近决策与变更记录

| 日期 | 事项 | 结果 | 状态 |
| --- | --- | --- | --- |
| 2026-12-26 | **9.1 心火**：火山关焰焰营地挪到熔岩巨龙前面（4400 / 4520 → 触发 4720 → 王座 4950 / 4780–5100 → 屏障 5260；`cp_3` 4400、`rock_8` 5020、`ember_4` 3960 / range 260、第 10 段 4090 精英）+ 营地祝福（`CAMP_BLESSING`：互动后本关获得生命之叶 / 霜晶庇护 / 余烬援护 / 风之托举，HUD `#hud-blessing`，`run.campBuff` 落盘与清洗，仍不出战不入队） | 修改 `src/game/levels/VolcanoLevel.js / Journey.js / Balance.js / Game.js / SaveSystem.js / src/ui/GameUI.js / src/styles/style.css / index.html / package.json / tests/smoke.mjs`；文档 `docs/9.1/DELIVERY_REPORT.md`、`docs/screenshots/9.1/`（5 张）、`CHANGELOG.md`、`README.md`、`PROJECT_STATUS.md`、`GAME_DESIGN_DOCUMENT.md`（§24）；测试升级为 309 项 / 15 节；本地连续三轮全绿；功能提交 `9c23b7a`、Actions run `51955022273`；线上 309 / 309（失败 0） | 已上线（详见 `docs/9.1/DELIVERY_REPORT.md`） |
| 2026-12-26 | **9.0 星程**：开场动画回归 + 首页重排（任务板 + 8 hub 卡、五关入口入手册）+ 过剧情锁走位与可爱待机 + 敌人提前在场沉睡 / 踏入唤醒 + 终章归寂法阵预警 + 33 件实物图标与详情弹层 | 新增 `src/ui/ItemArt.js`；修改 `index.html / package.json / Game.js / SaveSystem.js / Renderer.js / Enemy.js / Dinosaur.js / GameUI.js / style.css / tests/smoke.mjs`；文档 `docs/9.0/DELIVERY_REPORT.md`、`docs/screenshots/9.0/`、`CHANGELOG.md`、`README.md`、`PROJECT_STATUS.md`、`GAME_DESIGN_DOCUMENT.md`（§23）；测试升级为 301 项 / 15 节；本地连续三轮全绿；功能提交 `78b180b`、文档提交 `4bc8bcd`、Actions run `51940953022`；线上 301 / 301（失败 0） | 已上线（`docs/9.0/DELIVERY_REPORT.md`） |
| 2026-12-26 | **8.0 归途**：剧情回归但不干扰体验 + 伙伴营地 + 52 段连续旅途 + 终章三守护者连战 + `wisp / sentry / spikes` + 旅者 Lv.1–30 / 商店 16 件 | 功能提交 `d896a04`；文档提交 `915e5db`；Actions run `51913983563`；本地 / 线上 286 / 286 | 已上线（数值与玩法基线，9.0 沿用；`docs/8.0/DELIVERY_REPORT.md`） |
| 2026-12-25 | **7.0 纯战斗版**：取消伙伴与全部剧情 + 遭遇战系统 + `Balance.js` 数值与 buff 上限 + 五关限时 | 功能提交 `b69ea89`；Actions run `51729455406`；线上 331 / 331 | 已被 8.0 取代（`docs/7.0/DELIVERY_REPORT.md`） |
| 2026-12-25 | **6.2 旅途之心** | 功能提交 `27bd1e7`；文档提交 `d1bdcee`；Actions run `51713997416`；本地 / 线上 430 / 430 | 已上线（`docs/6.2/DELIVERY_REPORT.md`） |
| 2026-12-24 | **6.0 同行之心** | 功能提交 `509976c`；文档提交 `881e983`；Actions run `51588681168`；线上 423 / 423 | 已上线（`docs/6.0/DELIVERY_REPORT.md`） |
| 2026-12-24 | **5.0 心声回响** | 功能提交 `9a6f656`；文档提交 `a61fbc9`；Actions run `51547435592`；线上 391 / 391 | 已上线（`docs/5.0/DELIVERY_REPORT.md`） |
| 2026-12-24 | **4.0 EON 归寂回响** | 功能提交 `7492e7e`；Actions run `51521003652`；线上 364 / 364 | 已上线（`docs/4.0/DELIVERY_REPORT.md`） |
| 2026-12-23 | 3.0 PRIMORDIA 初生纪元 | 功能提交 `fad3ec7`；线上 332 / 332 | 已上线 |
| 2026-12-23 | 2.2 远古火山 + 熔岩巨龙 + 打击感 | 291 / 291；线上 291 / 291 | 已上线 |
| 2026-12-23 | 2.1 连续冒险与恐龙进化 | 四世界、成长、三阶进化、冒险手册 | 已上线 |
| 2026-12-23 | 2.0 第一阶段手机横屏 / 视口修复 | 182 / 182 | 已上线 |
| 2026-12-22 | v0.1.1 发布 | 启用 GitHub Pages，公网可玩 | 已上线 |

---

## 9. 文档索引

- 产品 / 玩法 / 部署 / 测试：`README.md`、`CHANGELOG.md`
- 世界观：`WORLD_BIBLE.md`
- 玩法设计：`GAME_DESIGN_DOCUMENT.md`（§24 为 9.1 增补，§23 为 9.0 增补）
- 当前状态：本文件（`PROJECT_STATUS.md`）
- **9.1 阶段报告（最新）**：`docs/9.1/DELIVERY_REPORT.md`
- 历史阶段报告：`docs/9.0/DELIVERY_REPORT.md`、`docs/8.0/DELIVERY_REPORT.md`、`docs/7.0/`、`docs/6.2/`、`docs/6.1/`、`docs/6.0/`、`docs/5.0/`、`docs/4.0/`、`docs/3.0/`、`docs/2.1/`、`docs/2.2/`
- 归档截图：`docs/screenshots/9.1/`（最新，5 张：`01-volcano-camp-before-dragon` / `02-camp-blessing-hud` / `03-ember-bolt` / `04-boss-arena` / `05-home-91`）；历史：`docs/screenshots/9.0/`（9 张）、`docs/screenshots/8.0/`（24 张）及 `7.0/`、`6.2/`、`6.1/`、`6.0/`、`5.0/`、`4.0/`、`3.0/`、`2.2/`、`2.1/`
- 最近测试证据：`tests/screenshots/report.json`（本地生成，已 gitignore）
- 源码入口：`src/main.js` → `src/game/Game.js`；数值总闸：`src/game/Balance.js`；路段 / 营地 / 纪念品 / 尖刺：`src/game/Journey.js`；经验 / 商店：`src/game/Meta.js`；实物图标：`src/ui/ItemArt.js`；对话：`src/game/Dialogues.js`；关卡：`src/game/levels/`；测试：`tests/smoke.mjs`

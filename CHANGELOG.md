# Changelog

本项目的所有重要变更都会记录在此文件。格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [Semantic Versioning](https://semver.org/lang/zh-CN/)。

## [9.1.0 · 心火] - 2026-12-26

**火山关顺序修正：焰焰的营地挪到熔岩巨龙前面（先遇见焰焰、再踏入王座迎战巨龙），触发线 / 屏障 / 检查点 / 落石 / 余烬怪随迁；新增「营地祝福」——与营地伙伴互动（首次相遇或日常闲聊）后，本关立即获得该伙伴的助力（生命之叶 / 霜晶庇护 / 余烬援护 / 风之托举），HUD 显示祝福徽章，祝福仅在本关生效、回首页 / 重开 / 换关即清，伙伴仍不出战、不入队。** 版本号 `9.1.0`，首页徽章「9.1 · 心火」，`<title>`「Dino Adventure · 心火」，副标「小恐龙的大冒险 · 心火」，标语仍为 `THE JOURNEY SHINES — A Tiny Dinosaur, A Big Adventure.`。

### Added（新增）

- **营地祝福 `Balance.CAMP_BLESSING = true`**：`Game.campBuff`（伙伴 id 或 `null`）记录当前生效的营地祝福；`Game._grantCampBlessing(camp)` 在 `talkToPartner()` 成功（`meet_*` 首次相遇或 `camp_*` 日常闲聊）后授予——设 `campBuff = campDef.partnerId`、初始计时（治疗 1.2s / 其余 0.8s，云云即时 `_refreshMaxJumps()`）、播放对应伙伴音效、漂浮字 `${aid.name}！`、粒子、toast「获得X的营地祝福「Y」！本关内持续生效。」并落盘。
- **四伙伴通用祝福**：苔苔「生命之叶」每 24 秒回复 1 点生命 / 霜霜「霜晶庇护」每 20 秒披上 1.2 秒护盾 / 焰焰「余烬援护」每 10 秒向最近敌人或守护者射出 1 枚追踪余烬弹（1 点伤害）/ 云云「风之托举」本关内额外 +1 次空中跳跃（最高三段跳）。
- **HUD 营地祝福徽章 `#hud-blessing`**：`.blessing-chip`（橙红描边 + `✦` + 复用 `camp-chip-pop` 入场动画），显示「祝福名 · 伙伴名」（如 `余烬援护 · 焰焰`），`title` 说明「营地祝福「余烬援护」（焰焰）：每 10 秒……」，`aria-label` 同步；无祝福时隐藏。
- **帮助与设置文案**：操作说明「伙伴营地 · 营地祝福」条目改写（四祝福、本关生效、重开或换关即清、伙伴不出战不入队）、`help-tips` 新增「营地祝福」条目；设置提示标注「9.1 · 心火」与营地祝福说明。
- **调试接口**：`getHudInfo().blessing`（`{ partnerId, partnerName, key, name, cooldown, desc, left } | null`）、`debug.snapshot()` 新增 `campBuff / blessing`、`debug.balance()` 新增 `campBlessing`。

### Changed（调整）

- **火山关重排（`VolcanoLevel.js` / `Journey.js`）**：营地 `camp_volcano` 4800→**4400**（平台 4400–4640）、焰焰 `partnerX` 4900→**4520**；熔岩巨龙 4460→**4950**（活动范围 **4780–5100**，`ENEMY_TWEAKS.volcano.boss.maxX = 5100`）；`BOSS_TRIGGER_X` 4290→**4720**；`BARRIER_DEF.x` 5040→**5260**；检查点 `cp_3` 4950→**4400**；落石 `rock_8` 4460→**5020**；`ember_4` 中心 4060→**3960**、巡程 340→**260**；第 10 段 `volcano_s10` 岩浆怪 4210→**4090（4020–4200 精英）+ `bat(4050, 200, 2)`**；其余点位、`GATE_DEF`（6020 / 6064）、世界宽度 6200 不变；营地 220px 安全半径保持无敌人 / 无机关。
- **结算接线**：`_aidList()` 在 `PARTNER_CAMP_ONLY` 下返回 `CAMP_BLESSING && campBuff ? [campBuff] : []`；`_updateCompanions()` 在 `PARTNER_CAMP_ONLY` 下先清空 `activeCompanions / guestCompanions`（仍不出战、不入队）再结算祝福；`updatePlaying()` 在 `_updateEonFields()` 之后调用 `_updateCompanions(dt)` 与 `_updateCompanionBolts(dt)`；`_refreshMaxJumps()` 计入云云祝福；`_updateCompanionBolts()` 仅保留 `COMBAT_ONLY` 早退。
- **生命期**：`_startFreshRun()` 新局 `campBuff: null`；`_beginGame()` 重置；`_initJourney()` 仅当 `run.campBuff === campDef.partnerId` 时恢复；`returnToHome()` 清空；`_syncRun()` 写入 `run.campBuff`；`SaveSystem.sanitizeRun()` 校验 `campBuff` 必须是本关伙伴 id，否则置 `null`。
- **版本**：`package.json` `9.1.0`；`index.html` `<title>`「Dino Adventure · 心火」、徽章「9.1 · 心火」、副标「小恐龙的大冒险 · 心火」、meta description / 设置提示同步 9.1。

### Fixed（修复）

- **火山关焰焰站在熔岩巨龙后面**：营地从 4800–5040（Boss 4460 之后）移到 4400–4640（Boss 4950 之前），触发线 / 屏障 / 检查点 / 落石 / 余烬怪与第 10 段同步重排，不再出现「先打 Boss 再遇见营地伙伴」的顺序错位，也避免营地 / 落石 / 巡逻怪落入新营地安全区。
- **与营地伙伴互动后没有任何实际增益**：过去 `talkToPartner()` 只播对话与经验；9.1 起首次相遇或闲聊即刻授予本关营地祝福并可在 HUD 看到，余烬援护等效果实际参与战斗结算（余烬弹命中造成 1 点伤害）。

### Tests（测试）

- `tests/smoke.mjs` 升为 9.1 版，共 **309 项 / 15 节**：版本口径 `1.1 / 1.2 / 1.18` 与 `1.17c`（帮助条目）；`3.13` 追加 `campBlessing`；新增 `5.15`（火山新顺序数值）、`5.16`（运行时布局）、`5.16b`（4660 沉睡 / 4740 唤醒）、`5.17`（互动前无祝福）、`5.18`（首次互动获祝福 + HUD + toast + 落盘 + 不出战）、`5.19`（余烬弹自动发射命中 -1）、`5.20`（回首页 / 重开清空）；适配 `11.x wakeAt.volcano` 4330→4740、`13.6`（`campBuff` 清洗为 `null`）、`13.8`（新 `cp_3` 复活点 x 范围 4300–4500）。
- 本地生产构建预览连续三轮全绿 **309 / 309 × 3**；线上回归 **309 / 309（失败 0）**；详见 `docs/9.1/DELIVERY_REPORT.md`。

## [9.0.0 · 星程] - 2026-12-26

**找回 3.0 的 34 秒开场动画（自动播放一次 + 首页随时重播 + `X` 跳过）；首页重排为「清晰明了」的冒险任务板 + 8 张功能入口卡，五关大模块移入冒险手册「世界地图 / 关卡选择」；过剧情时豆豆锁在原地并做东张西望 / 眨眼 / 眯眼笑 / 小跳的可爱待机；路段敌人提前站在场景里沉睡（`z z`）、踏入路段才醒来，终章守护者降临前地面亮起「归寂法阵」并 2.2 秒倒计时；33 件收藏全部拥有独立的实物 SVG 图标，纪念堂 / 商店卡片可点开大图看实物 / 线索并在详情内直接购买。** 版本号 `9.0.0`，首页徽章「9.0 · 星程」，`<title>`「Dino Adventure · 星程」，副标「小恐龙的大冒险 · 星程」，标语 `THE JOURNEY SHINES — A Tiny Dinosaur, A Big Adventure.`。

### Added（新增）

- **开场动画回归**：`Game.startCinematic()` 移除 `COMBAT_ONLY` 早退；`GameUI.init()` 在 `!openingSeen || !openingSeenV2` 时自动播放一次；`SaveSystem` 新增 `openingSeenV2`（老存档缺省 `false` → 第一次进入 9.0 自动补播一次）；`finishCinematic()` 同时写入 `openingSeen / openingSeenV2` 并存档；首页新增「开场动画 · 34 秒序章 · 可跳过」功能卡 `#btn-replay-cinematic` 可随时重播；`debug.cinematic()` 新增 `seenV2`。
- **冒险任务板 `#home-record.task-board`**：`syncHome()` 重写首页中部——「冒险任务 · QUEST / 已通关世界 n/5」+ 目标区（`当前目标 / 下一站 / 旅程完成` 标签、关卡名、`VERDANTIA · 第一章 · 远古翡翠森林`、状态徽章、关卡描述、出发提示或进行中存档提示）+ 5 格统计条（旅者档案 `旅者 Lv.n · 称号` / 纪念品 `n/15` / 商店收藏 `n/16` / 累计金币 / 已通关次数）+ 「冒险日志」（最佳纪录：分数 / 用时 / 金币 / 星星果实 / 星级 / 试炼 Lv，或首通引导）。
- **首页 8 张功能入口卡**：`#btn-map` 世界地图、`#btn-evo` 进化、`#btn-codex` 收藏、`#btn-hall` 纪念堂、`#btn-shop` 纪念商店、`#btn-replay-cinematic` 开场动画、`#btn-help` 操作说明、`#btn-settings` 设置；每张卡都有彩色图标（`UI_ICONS`）、名称与一行用途说明，整卡可点。
- **五关入口移入「世界地图 / 关卡选择」**：首页删除 `.level-select` 与五个大模块；`_advLevelsHtml()` 在关卡卡片底部提供 `#btn-level-{forest|ice|volcano|sky|genesis}`「进入关卡 / 重玩本关 / 未解锁（+ `NEW` / `LOCKED` 标记）」。
- **剧情锁定与可爱待机**：`Dinosaur.update()` 在 `storyLock` 时吞掉 `attack / fire / dash / shield / jump`、清空攻击 / 吐息 / 跳跃缓冲、水平输入归零并地面减速 `2600`、禁止滑翔；`storyIdle = storyLock && control && onGround && |vx| ≤ 20`；`drawDino` 新增 `storyIdle` 选项，6.2 秒循环：转头东张西望（头部倾斜 `-0.065 rad`、瞳孔偏移）、两次眨眼、眯眼笑、原地小跳 `4.4px`。
- **沉睡态敌人（提前可见，不再凭空出现）**：`Enemy.dormant / wakeFlash / awakeFromDormant()`；`_initJourney()` 为全部未清路段预生成敌人（出生 / 已越过路段清醒，其余 `dormant: true`）；沉睡时不行动、不伤人、免疫近战 / 冲刺 / 火球 / 伙伴伤害（`source === 'debug'` 除外）、不计入 HUD 剩余数；绘制为半透明上下轻浮 + 头顶两枚白字深描边像素 `z z`（`_drawDormantMarks()`，1.9× / 1.35× 两档上浮淡出循环），精英另绘金冠；踏入路段时 `_wakeJourneySegment()` 唤醒（头顶「!」+ 星屑 + 镜头轻震 `addShake(2, 0.1)` + `timer ≥ 0.75` 反应时间 + 白闪 `wakeFlash 0.4`），移除 8.0 的沿途生成突袭特效。
- **终章守护者召唤预警**：`bossPending = { tier, timer: 2.2, total: 2.2 }`；`Renderer._drawBossSummon(ctx, pending, time)` 在 `x = 4382` 地面绘制旋转「归寂法阵」+ 光柱 + 「归寂法阵 · 守护者即将降临 X.Xs」倒计时标签；击败过渡守护者的 toast 追加「留意地面法阵！」。
- **实物收集图鉴 `src/ui/ItemArt.js`（新）**：33 件收藏（15 纪念品 + 16 商店商品）逐一手绘的 64×64 独立 SVG 实物图标（深色描边 + 渐变 + 高光）；导出 `ITEM_ART_IDS`、`itemArtSvg(id)`（未知 id 回退礼盒）、`UI_ICONS`。
- **实物详情弹层 `#overlay-item` / `#item-detail`**：纪念堂 31 张卡与商店 16 张卡的图标 / 名称 / 「看实物」按钮均可点开详情——左侧 142px 实物大图（未拾取为灰色剪影 + 「剪影」角标），右侧名称 / 类别 / 状态 / 价格 / 描述 / 来源 / 编号 / 操作按钮；纪念品未拾取给线索与「前往微光森林…」直达按钮；商店可在详情内直接「带回家 · N 金币」（金币不足时禁用并显示所需金币），购买后 `_refreshItemDetail()` 即时刷新为「✓ 已收藏 / 已在纪念堂收藏」；`Esc` 优先只关详情、`回商店看看` 跳回商店页签。

### Changed（调整）

- **首页布局重排**：`.menu-panel` 宽 560 / 顶距 10px；品牌区、档案条、「开始冒险 / 继续游戏」（竖排 44px）、任务板、4×2 入口卡、键位提示依次排布，1280×720 与 844×390 手机横屏均不溢出；`.task-stats` 第一列加宽（`minmax(0, 1.55fr)`）保证「旅者 Lv.n · 称号」完整显示。
- **纪念堂 / 商店卡片**：整体改为可点按钮（`.hall-card` / `.shop-inspect` / `.btn-shop-view`）；未获得的纪念堂卡片改为虚线边 + 浅底 + 灰色剪影（不再整体降透明度），已获得显示彩色实物；商店卡片新增 `.shop-ico.shop-inspect`、`.shop-name.shop-inspect`、`.shop-card-actions` 与「看实物」按钮。
- **渲染裁剪**：`Renderer.renderGame()` 第 5 步只绘制镜头 `[cam.x − 140, cam.x + view.width + 140]` 内存活的敌人。
- **帮助 / 设置文案**：操作说明补充 9.0 新体验（敌人提前站在场景里沉睡、豆豆剧情待机会眨眼 / 东张西望 / 小跳、收藏可点开看实物大图、归寂法阵预警）；首页功能卡副标题与版本徽章同步为 9.0。
- **存档**：新增 `save.openingSeenV2`（布尔）；其余字段沿用 8.0，旧存档全部可读。

### Fixed（修复）

- **开场动画无法播放 / 无法重播**：`startCinematic()` 中 7.0 遗留的 `COMBAT_ONLY` 早退已移除；首页补回「开场动画」重播入口。
- **精灵在剧情对话时仍能移动 / 跳跃 / 攻击**（可借对话偷跑过怪）：`storyLock` 现在锁死全部移动与战斗输入并快速减速落地。
- **路段敌人凭空出现**：改为开局即在场沉睡、踏入路段唤醒；终章下一位守护者登场前增加 2.2 秒「归寂法阵」地面预警。
- **首页溢出与截断**（开发中期）：1280×720 面板底部溢出、3 张入口卡副标题被截断、任务板「旅者 Lv.n · 称号」被省略号截断 → 收紧字号 / 间距、缩短副标题、加宽统计条第一列。
- **沉睡标记不可见**（开发中期）：首版 `z z` 太小太淡 → 放大并加白字深描边。

### Tests（测试）

- `tests/smoke.mjs` 升级为 9.0 版，共 **301 项 / 15 节**：新增开场动画自动播放 / 跳过 / 重播 / 刷新不再自动播（1.6b、1.6c、1.6d、1.9、1.10、1.10b）、任务板字段（1.6d、1.14）、手册关卡入口与锁定标记（1.28、1.29）、纪念堂 31 卡实物图标与剪影详情（1.26、1.26b、1.26c）、商店 16 卡实物图标与「看实物」详情（1.27、1.27b）、详情内购买即时刷新与返回（8.7b、8.7c）、剧情锁定走位（2.5b、2.5c）、敌人预生成与沉睡 / 唤醒 / 免疫（2.6、2.6b、2.7b、3.15、4.4、4.5、4.12）、终章法阵倒计时总时长（9.3）、旧存档缺 `openingSeenV2` 自动重播与写入（13.10、13.14、13.14b）；`7.8` 改为只清清醒敌人并带无敌传送，首次收录严格 +20 经验。
- 本地生产构建预览连续三轮全绿：第 7、8、9 轮；线上回归 301 / 301（失败 0）；详见 `docs/9.0/DELIVERY_REPORT.md`。

## [8.0.0 · 归途] - 2026-12-26

**剧情与世界观回归，但绝不干扰游玩；伙伴只留在营地里；五关 52 段不封锁的连续旅途；终章三位守护者连战；旅者经验等级、15 件纪念品与 16 件纪念商店收藏；第五关新增蚀魂幽火 / 源核哨兵 / 归寂尖刺。** 版本号 `8.0.0`，首页徽章「8.0 · 归途」，`<title>`「Dino Adventure · 归途」。

### Added（新增）

- **连续旅途 · 路段系统（`src/game/Journey.js`）**：`COMBAT_ONLY = false`、`STORY_ENABLED = true`、`PARTNER_CAMP_ONLY = true`、`ARENA_LOCKS = false`、`FINAL_BOSS_COUNT = 3`。五关切分为 **52 个路段**（森林 10 / 冰洞 10 / 火山 10 / 天空 10 / 终章 12），共 **88 只路段敌人 / 4 只精英**；踏入即激活该段敌人，**不封锁走位、不强制清怪**；威胁等级 ★1–★5 逐段递增（`SEGMENT_HP_STEP = 0.04`，满级 ×1.16）；肃清奖励金币 `1 + tier`（2–6）与经验 `10 + 4 × tier`（14–30）；`run.segments / run.segmentsDone` 落盘，读档 / 检查点恢复不重复。
- **伙伴营地（每关一座安全平台）**：`CAMPS`（森林 `camp_forest` / 冰洞 `camp_ice` / 火山 `camp_volcano` / 天空 `camp_sky` / 终章 `camp_genesis`），平台 240px 宽、带灯柱与营地旗；`CAMP_SAFE_RADIUS = 220`，`applyLevelTweaks()` 套用 `ENEMY_TWEAKS / HAZARD_TWEAKS` 并清理营地半径内的敌人、可破坏冰块、冰锥、落石与雪球起点（五关 `enemiesNear = 0`）。站上台面靠近伙伴（`CAMP_TALK_RANGE = 74`）出现「E 交谈 / E 打招呼」气泡、HUD「⌂ 营地 · 按 E 与伙伴交谈」与触屏按钮；按 `E` 首次相遇（写入 `save.companions`、**旅者经验 +15**、toast）或日常闲聊（可重复）。伙伴**不出战、不助力、不三段跳**（`_aidList()` 恒为空、`maxJumps = 2`）。
- **纪念品 15 件**：每关 3 件（`SOUVENIRS`，如苔藓琥珀 / 林间明信片 / 巨像徽记 … 新生之芽），沿途中高台 / 石台拾取；写入 `save.collection.souvenirs` 永久收录，**首次收录 +20 经验**；累计 8 件发 `souvenir_8`「拾光者」、15 件发 `souvenir_all`「纪念堂主人」；已收录的不再生成。
- **旅者经验等级（`src/game/Meta.js`）**：`XP`（击杀 6 / 精英 14 / 守护者 26 / 纪念品 20 / 首次结识伙伴 15 / 通关 40 + 星级 ×18 + 首通 30 / 新连击纪录每 10 +8）；`MAX_PROFILE_LEVEL = 30`，`xpForLevel(n) = 30(n−1)² + 30(n−1)`（Lv.2 = 60、Lv.3 = 180 …）；7 档称号「初行旅者 / 林间旅人 / 四力行者 / 归途守望 / 星辉旅者 / 源核贤者 / 传奇旅者」；首页旅者档案芯片、HUD `#hud-journey`（等级 + 称号 + 经验条 + 纪念品 n/15）、结算第 5 张统计卡、升级 toast / 飘字 / 粒子。
- **纪念商店与纪念堂**：`SHOP_ITEMS` 16 件（纪念品 5 / 奖品 5 / 装饰 6，总价 **1320** 金币）；`buyShopItem()` 校验 `missing / owned / poor`，扣款写 `save.shopOwned`，解锁 `shop_4 / shop_10 / shop_all` 徽章；**只卖收藏不卖数值**。手册新增「纪念堂」「商店」页签（共 7 页签：世界地图 / 关卡选择 / 进化 / 收藏 / 故事 / 纪念堂 / 商店）+ 首页 `#btn-hall / #btn-shop` 入口；纪念堂陈列 15 张纪念品卡 + 16 张已购收藏卡（共 31 张）。
- **终章三位守护者连战**：`FINAL_BOSSES = [回响守卫 · 寂影 24, 枯蚀使徒 · 黯潮 30, 枯寂 · THE WITHERING 36]`；标准生命 **41 / 51 / 61**，试炼 Lv.5 **72 / 89 / 107**（合计 268 ≤ 270）。过渡守护者倒下只推进顺位（`bossTier`、`bossPending.timer = 2.2s`，对话阶段冻结）：生命 +1、无敌 1.4s、清弹幕与侵蚀预警、**经验 +26**、toast 播报、播放退场对话；下一位满血登场并播自己的初醒对话。只有第三位倒下才 `bossDefeated`、解除屏障、开启新生之门、触发结局。图鉴新增 `boss_shade / boss_eclipse`，`boss_eon` 文案改为第三位。
- **终章新怪 `wisp` 蚀魂幽火（13 只）**：30×30 追踪幽火，玩家进入巢穴 ±`range`(220) 且垂直 250px 内缓慢贴近，离开则 0.8 倍速回巢；受击僵直 0.24s 内只被击退（120 px/s）不追击。
- **终章新怪 `sentry` 源核哨兵（5 只）**：38×44 固定炮台（s4 / s6 / s7 / s11 / s12，射程 360–400，冷却 2.6–2.0s），蓄力 0.55s 后朝玩家射 1 枚紫色弹；**不吃击退**，蓄力中受击被打断并延后 ≥0.7s；射程外用不隔空开炮。
- **归寂尖刺 8 组（仅终章）**：`GENESIS_SPIKES / spikePhase() / drawSpikes()`；升起 1.3–1.5s、落下 1.2–1.4s、相位偏移 0 / 0.2 / 0.4 / 0.5 / 0.6 / 0.9，交错节奏；升起且 `rise > 0.55` 时造成 1 点伤害；对话阶段与其他机关一同冻结。
- **剧情回归（70 段）**：世界旁白 5 + 区域见闻 15 + 伙伴 29 + 守护者 21；营地相遇 / 闲聊、寂影 / 黯潮 / 枯寂的初醒·执念·退场等 8.0 文案；区域见闻 `lore_*` 与瞬时台词不冻结战斗，正式剧情永远优先于见闻（`queueDialog` 中见闻让位且不计已读）。
- **跳过剧情提示**：对话框按钮固定显示「跳过剧情 `X` ▸▸」（`<kbd>X</kbd>`）；开场动画跳过带 `X` 提示；底部键位提示追加「E 交谈 · X 跳过剧情」；`KeyE → dialog`、`KeyX → skip`；`skipStory()` 一次清空当前与队列中所有正式剧情（保留见闻 / 瞬时台词）；`E` / 点击仍可只结束当前段。
- **数值与 buff 总闸（`Balance.js`）**：终章曲线 1.60 → **1.70**；`SEGMENT_HP_STEP = 0.04 / MAX_SEGMENT_TIER = 5 / MAX_SEGMENT_MUL = 1.16`；`MAX_BOSS_TOTAL_HP = 270`；`segmentMul / segmentHpMul / finalBossDef / finalBossBaseHp / finalBossHp / segmentClearCoins / segmentClearXp`；`checkBalanceInvariants()` 扩展（路段倍率区间、路段奖励递增、三守护者各自 ≤ 120 与合计 ≤ 270）。
- **图鉴与徽章**：图鉴新增 `wisp / sentry / boss_shade / boss_eclipse`（共 16 条）；徽章新增 `souvenir_8 / souvenir_all / shop_4 / shop_10 / shop_all`（共 15 枚）。
- **调试接口**：`debug.balance()`（新字段/新常量）、`gainXp / addWallet / buyItem / shop / talkPartner / skipStory / spawnEnemy / removeEnemy`；`snapshot()` 新增 `segments / segment / camp / nearCamp / souvenirs / spikes / bossTier / bossCount / bossPending / xp / shopOwned / profile` 等。

### Changed（调整）

- **7.0 遭遇战停用**：`ARENA_LOCKS = false`，`Game` 不再初始化 `arenas`（`this.arenas = []`），不生成封锁线 / 预警 / 波次；`CombatWaves.js` 与 `Balance.ARENA` 保留以便回退；`run.arenas` 仍被清洗保留。
- **伙伴系统**：6.x 的途中相遇 / 出战 / 助力 / 三段跳全部停用（`PARTNER_CAMP_ONLY = true`）；`setParty` 恒为空、`_updateEncounter` 直接返回、`maxJumps = 2`；伙伴仅作为营地 NPC 出现（手册 / 字幕保留形象）。
- **HUD**：左上第二行「旅者等级 + 称号 + 经验条 · ✦ 纪念品 n/15」；顶部中央新增路段徽章 `#hud-segment`（路段 n/N · 名称 · ★ · 剩余）与营地徽章 `#hud-camp`；Boss 血条名称在终章显示「守护者 n/3 · 名称」；触屏新增 `#btn-camp-talk`（离开战斗 / 暂停 / 结算自动收起）。
- **首页 / 手册 / 帮助 / 设置**：版本 `8.0.0`、徽章「8.0 · 归途」、副标题「小恐龙的大冒险 · 归途」；首页新增旅者档案芯片与纪念堂 / 商店入口；手册恢复「故事」页签并新增「纪念堂」「商店」；帮助与设置改为 8.0 口径；结算面板增加旅者经验 / 纪念品统计与「守护者 3/3 · 肃清路段 n 段」文案。
- **终章守护者**：初始 Boss 改为「回响守卫 · 寂影」（`eonTier: 1`、固定三招循环、不设阶段变形，半血只补一句执念台词）；`boss_*_phase2` 对过渡守护者仅作文本播报。
- **存档**：`run.segments / run.segmentsDone / run.bossTier`、`save.xp / save.shopOwned`、`collection.souvenirs`；`bossHp` 按当前守护者顺位记录。

### Fixed（修复）

- **归寂尖刺几乎永不升起（严重）**：`_updateJourney` 用编排字段 `sp.up`（升起时长，秒）存放运行期布尔状态，导致 `spikePhase` 周期计算出错 → 新增运行期布尔 `raised`，`up` 保持数值；`snapshot.spikes[].up` 由 `Boolean(raised)` 输出。
- **区域见闻阻塞正式剧情**：`lore_genesis_core` 等见闻占用 `dialog.active` 时，守护者初醒 / 和解 / 伙伴对话排在队尾延迟播放 → `queueDialog` 中正式剧情让见闻让位（收起见闻不计已读，新剧情插到队首立即播放）。
- **`SaveSystem.sanitizeRun` 丢弃 `run.segmentsDone`**：终章续玩已肃清路段丢失、结算「肃清路段」统计错误 → 纳入清洗与保留（只保留本关合法路段 id）；`sanitizeCollection.souvenirs` 改为按 15 个真实纪念品 id 过滤。
- **剧情对话阶段掉进深坑仍扣 1 点生命**：与「对话阶段豆豆不会受伤（`damagePlayer` 直接返回）」矛盾 → `respawnFromPit()` 在 `isDialoguePhase()` 时照常送回检查点但不扣血、不播报「生命 -1」，toast 改为「已回到最近的检查点」。
- **蚀魂幽火受击击退被追击位移抵消**：受击僵直期间只被击退不追击（`hurtTimer` 0.18 → 0.24s）。
- **触屏暂停 / 离开战斗时营地交谈按钮残留** → `setTouchVisible(false)` 与 `showPause()` 一并隐藏并复位 HUD 缓存。
- **商店购买后关闭手册回首页钱包未刷新** → `_closeModal('adventure')` 在 `state === 'menu'` 时调用 `syncHome()`。

### Tests（测试）

- `tests/smoke.mjs` 重写为 8.0 版 **286 项 / 15 节**：首页与菜单（X 跳过开场、故事简介回归、旅者档案、纪念堂 / 商店、手册 7 页签）；新游戏与基础操作（世界旁白 + 对话阶段冻结、按 X 跳过、二段跳上限 2、伙伴不出战）；数值与 buff 管理（不变量、五关曲线 1.00→1.70、试炼 × 路段倍率与封顶、硬上限 3.0 / 120 / 270 / 24 / 20、三守护者血量、五关营地平台）；路段推进（52 段 / 88 敌 / 4 精英、不封锁、威胁等级、奖励落盘、刷新续玩）；伙伴营地（220px 安全区、E 首次相遇 +15 经验、闲聊、见闻让位）；剧情与跳过（70 段、按钮含 X、冻结、X / 按钮跳过、**对话阶段落坑不扣血**）；纪念品与经验（15 件、+20 经验、徽章、Lv.1–30 曲线、升级表现）；纪念商店与纪念堂（16 件、1320 金币、校验、徽章、只卖收藏）；终章三守护者（41 / 51 / 61 依次满血、换场 2.2s、最终解封）；新怪与机关（wisp 追击 / 击退 / 回巢、sentry 蓄力 / 打断 / 不吃击退、尖刺 8 组升降与伤害）；五关通关与试炼结算；暂停 / HUD / 静音 / 失败 / 重置；存档清洗与旧档兼容；手机横屏触控与竖屏提示；运行期错误（0 pageerror / 0 console.error / 0 子资源失败）。
- 本地生产构建预览连续三轮全绿：286 / 286（第 16、17、18 轮）；线上回归 286 / 286（失败 0）；详见 `docs/8.0/DELIVERY_REPORT.md`。

## [7.0.0 · 纯战斗版] - 2026-12-25

**取消伙伴与全部剧情，专注战斗**：`COMBAT_ONLY = true` 在入口短路伙伴 / 对话 / 开场动画 / 故事简介 / 结局；新增 **遭遇战系统**（五关 14 场 / 28 波 / 64 敌 / 6 精英）延长关卡时长并制造递进压力；新增 **`Balance.js` 数值与 buff 单一事实源**（关卡曲线 +15%/关、试炼 +15%/级 Lv.5 封顶、总倍率上限 3.0、Boss ≤ 120 / 精英 ≤ 24 / 小怪 ≤ 20），确保数值不崩坏。版本号 `7.0.0`，首页徽章「7.0 · 纯战斗版」。

### Removed（移除 / 关闭）

- **伙伴系统**（`COMBAT_ONLY` 短路，旧代码保留）：不出战、不助力、无治疗 / 护盾 / 余烬援护、无三段跳（`MAX_JUMPS = 2`）、无途中相遇点与相遇对话、无伙伴弹、结算无「新伙伴加入」卡片、手册移除「伙伴」页签、`setParty` 恒为空。
- **剧情与对话**：不播开场动画、不弹故事简介、无 `#btn-story` 与「重播开场动画」入口、不进入对话阶段、不入队任何对话（世界旁白 / 区域见闻 / 守护者初醒 / 执念 / 和解 / 伙伴 / 结局全部不会触发）、无对话框显示、手册移除「故事」页签、终章通关不再播放结局画面（`endingSeen = true`，直接结算）、Boss 无初醒 / 执念 / 和解台词。
- **旧存档残留**：加载与开局时清理 `save.party / save.companions / save.dialogSeen`；旧伙伴与对话字段不再生效。
- **地图 / 结算旧文案**：`Progression.WORLDS.genesis.desc`、徽章 `genesis_clear`、终章结算描述、世界地图页脚改为「独自迎战三阶段形态的枯寂」，不再提伙伴 / 并肩。

### Added（新增）

- **`src/game/Balance.js`（数值单一事实源）**：`COMBAT_ONLY`、`LEVEL_HP_MUL`（1.00 / 1.15 / 1.30 / 1.45 / 1.60）、`TRIAL_HP_STEP = 0.15`、`MAX_TRIAL_TIER = 5`、`MAX_TOTAL_HP_MUL = 3.0`、`MAX_BOSS_HP = 120`、`MAX_ELITE_HP = 24`、`MAX_MOB_HP = 20`、`MAX_JUMPS = 2`、`ELITE`（2.2 / 1.12 / 0.86 / 3）、`ARENA`（预警 0.9s / 间隔 0.8s / 突破回血 1 / 金币 6+2×关卡序号）、`PLAYER_CAP`（7 / 4 / 0.67 / 2）、`enemyHpMul()`、`scaleEnemyHp()`（所有敌人血量统一入口并夹到硬上限）、`arenaClearCoins()`、`checkBalanceInvariants()` 不变量自检；`Game.debug.balance()` 暴露运行时快照。
- **`src/game/CombatWaves.js`（遭遇战编排）**：五关 14 场（森林 2 / 冰 3 / 火山 3 / 天空 3 / 终章 3），每场 2 波、最后一波部分带精英（共 6 名）；`ARENAS`、`getArenas()`、`arenaSummary()`。
- **遭遇战运行时**（`Game.js`）：越过 `triggerX` → 0.9s 来袭预警 → 封锁线（`lockX − 角色宽度`）→ 第 1 波 → 0.8s 间隔 → 第 2 波 → 0.8s 结算突破；突破奖励金币（6 / 8 / 10 / 12 / 14）+ 生命 +1、toast 与飘字反馈；`save.run.arenas` 记录已突破场次（`SaveSystem.sanitizeRun` 清洗并只保留本关合法 id）；读档时检查点越过封锁线视为已突破，不重复触发。
- **遭遇战 HUD 与视觉**：`#hud-arena` 徽章（预警脉冲「遭遇战 · 来袭预警 · 名称」/ 战斗「遭遇战 w/waves · 名称 · 剩余 N」/ 间隔「遭遇战 w/waves · 名称」）；`Renderer` 封锁线金色渐变光墙 + 亮芯 + 脉冲竖条。
- **精英个体**：固定倍率（生命 ×2.2 / 移速 ×1.12 / 冷却 ×0.86 / 掉落 ×3），生命受 24 硬上限约束（终章试炼 Lv.5 精英「回响」24.64 → 24）。

### Changed（调整）

- **敌人生命统一公式**：基础生命 × 关卡曲线 × 试炼倍率（总倍率 ≤ 3.0），再按 Boss / 精英 / 小怪分别夹到 120 / 24 / 20；关卡初始敌人、Boss 与遭遇战敌人全部走 `scaleEnemyHp()`。
- **难度曲线**：五关标准倍率 1.00 → 1.15 → 1.30 → 1.45 → 1.60（逐关 +15%）；Boss 标准生命 18 / 28 / 44 / 52 / 64，终章试炼 Lv.5 达到 112。
- **试炼难度**：每级敌人生命 +15%（原 +25%）、最高 Lv.5（1.75 倍，原 2.25 倍）；奖励加成仍每级 +30%（最高 +150%）；`Progression.tierHpMul` 改读 `Balance.TRIAL_HP_STEP`。
- **关卡限时 `parTime`**：180 / 240 / 300 / 360 / 420 秒（03:00 → 07:00），结算星级说明与 HUD 试炼提示同步。
- **首页 Logo 副标题**：「小恐龙的大冒险 · 纯战斗版」/ `COMBAT ONLY — A Tiny Dinosaur, A Big Adventure.`（原「同行之心」）。
- **手册**：仅保留「世界地图 / 关卡选择 / 进化 / 收藏」4 页签；帮助 / 设置提示更新为 7.0 口径；移除「重播开场动画」按钮。
- **旧存档兼容**：6.x 存档的关卡进度、最佳成绩、通关次数、金币钱包、进化 / 升级、徽章保留；进行中存档若缺少 `arenas` 字段则按检查点位置推算；`run.guests` 等旧字段保留但运行时忽略。

### Fixed（修复）

- **遭遇战状态机**：预警结束时 `active.state` 未切到 `active`，`_activeArena()` 持续返回预警场次导致每 0.9s 重复生成第 1 波、敌人 id 重复且无法进入第 2 波 —— 修复：`_updateArenas` 预警结束置 `active`，`_spawnArenaWave` 开头也置 `a.state = 'active'`。
- **进行中存档丢失 `run.arenas`**：`SaveSystem.sanitizeRun` 未保留 `arenas`，刷新后已突破遭遇战重新变为待触发 —— 修复：纳入 `sanitizeRun` 并按本关合法 id 过滤。
- **旧存档伙伴字段残留**：`COMBAT_ONLY` 下仅清 `party`，旧 `companions / dialogSeen` 仍可读取 —— 修复：`_syncCompanions` 下一并清空。

### Tests（测试）

- `tests/smoke.mjs` 重写为 7.0 版 **331 项 / 10 节**：首页与菜单 7.0 基线、新游戏与基础操作（二段跳上限 2、伙伴 / 对话 API 全关）、数值与 buff 管理（不变量、五关矩阵、硬上限、玩家上限）、遭遇战系统（五关 14 场逐场验证 + 检查点恢复规则 + 刷新续玩）、五关通关与 Boss（枯寂三阶段 64 → 42 → 21、无台词、终章直接结算）、试炼难度、暂停 / 静音 / 失败结算 / 重置存档、损坏存档与 6.x 旧存档兼容、手机横屏触控与竖屏提示、运行期错误（0 pageerror / 0 console.error / 0 子资源失败）。
- 本地生产构建预览连续三轮全绿；线上回归见 `docs/7.0/DELIVERY_REPORT.md`。

## [6.2.0 · 旅途之心] - 2026-12-25

在 6.1「清爽视野」基础上的一次**体验修订（玩法优先）**：**修复剧情期间玩家仍可攻击敌人的漏洞**（统一状态机 + 输入权限）、**伙伴安全互动与伙伴展示区**、**枯寂终局三阶段战斗**，并加固两处既有测试取样抖动。版本号 `6.2.0`，首页徽章「6.2 · 旅途之心」。6.1 的视野清理（伙伴离开战场、贴底极简字幕条、移除对话阶段徽章、手机顶部字幕）一并包含在本版本中。

### Fixed（修复）

- **剧情期间仍可攻击敌人（核心 Bug）**：新增统一状态机 `Game.getGameState()`（`menu / combat / dialogue / cutscene / paused / victory / defeat`）与 `Game.canPlayerAttack()`；对话阶段敌人与机关停手的同时，玩家同样不能出手：
  - `Dinosaur.update`：对话阶段吞掉 `attack / fire / dash / shield` 按键边沿，清空挥到一半的横扫、冲刺与吐息（保留走位与跳跃）；
  - `Game._updateMelee / _updateDashHit`：不满足 `canPlayerAttack()` 直接返回；
  - `Game._hitEnemy`：对话阶段非 `debug` 来源的伤害一律不结算；`Game._updateProjectiles`：对话阶段弹体只穿过、不结算命中（覆盖「剧情开始瞬间已经发出的攻击」）；
  - 键盘、鼠标、触屏按钮最终都经 `InputManager` / `Dinosaur.update` 与上述 Game 守卫，权限统一收口；剧情结束（自然播完 / `skipActiveDialogue` / `flushDialogues`）后状态自动回到 `combat`，0.7 秒无敌缓冲与输入恢复不变。

### Added（新增）

- **伙伴安全互动**：`Game._inHotCombat()`（最近 2.5 秒内造成 / 受到伤害，或 Boss 交战中）；`_updateEncounter` 在激烈战斗中暂缓触发相遇对话，脱离战斗后再触发；关键剧情仍进入明确的对话阶段。
- **伙伴展示区**（`Companions.js`、`GameUI.js`、`style.css`）：「伙伴」页顶部新增 `#companion-preview` 立绘待机 Canvas（`drawCompanion` 绘制 + 漂浮光点 + 旋转光环 + 待机动画）、默契等级（Lv.1–5，由已收录的该伙伴对话数成长，每 3 段升 1 级）、默契进度、日常台词（每位 3 句，按日期轮换）、伙伴介绍与同行助力；可点击 4 个伙伴按钮切换展示对象（未相遇显示 ？？？）。
- **枯寂 · THE WITHERING 终局三阶段**（`Enemy._updateEonBoss`、`Game.onEonBossStage` 等）：按生命比例划分阶段——阶段 1「回响之影」（>2/3）、阶段 2「双影共鸣」（2/3~1/3：提速、回响弹 9 发更宽扇面、侵蚀领域 5 圈）、阶段 3「源核真形」（<1/3：再提速、8 招循环、回响弹 11 发、侵蚀领域 7 圈、前摇飘字带「真形·」前缀）；每次阶段转换：回复 1 点生命、清空敌方弹幕与侵蚀预警、1.2 秒缓冲无敌，并给出震屏 / 音效 / 粒子 / 飘字 / toast 反馈；既有 `phase2`（≤50%）、击败、屏障解除与结局流程保持不变。
- **HUD 视觉层级**：Boss 交战时 `#hud` 挂 `has-boss` 并隐藏底部键位提示 `.hud-tip`，非 Boss 战恢复。

### Tests（测试）

- `tests/smoke.mjs` 新增 **8j「6.2 旅途之心」**（7 项）：伙伴展示区（立绘已绘制、默契 Lv.1、日常台词、切换）、对话阶段禁止出手（J / K / Shift 无效、飞行中的火球不结算）、剧情结束输入恢复、伙伴安全互动（战斗计时内不触发、脱离后触发）、Boss 战隐藏键位提示；总计 **430 项**。
- 既有测试加固（产品代码未改）：
  - 冲刺冷却 HUD 断言由固定等待 700ms 改为等待 `dashCooldown ≤ 0.02` 且 HUD 显示「就绪」（run18 暴露的时序抖动）；
  - 8e「Lv.2 碧焰弹」粒子断言改为与霜焰弹同口径的 16ms 页内采样器（发射前 0.5 秒基线均值，峰值 ≥ 基线 + 6），消除火山余烬粒子起伏造成的低估；
  - 8c「冰霜巨兽三招循环」改为页内 16ms 采样（原 100ms 跨进程轮询会漏掉飞行时间短的冰晶弹窗口），并在观察期页内定时把生命补回 5；
  - 3 处旧用例在开场 / Boss 初醒对白播放期间直接按键或触控攻击（依赖 6.1 的旧行为）：按 6.2 规则改为先走完（`flushDialog`）该段对白再战斗——第 5 节森林 Boss、第 8 节手机触控、8j 前置。
- 本地：第 1 轮 430 / 430；第 2 轮 430 / 430；第 3 轮 430 / 430（连续三轮全绿）。线上回归（<https://green-dino-dev.github.io/Dino-Adventure/>）：430 / 430（失败 0，28 个测试页面）。
- 终局三阶段另经探针实测：40 → 26（阶段 2，toast + 生命 4→5）→ 13（阶段 3，toast + 生命 5→6）→ 击败（屏障解除、结局流程正常）。

### Not in this release（本次未完成与原因）

- **关卡加长 / 加波次 / 全五关难度重排 / 第五关三场独立 Boss 战**：受现有 423 项数据强耦合测试（敌人数量、Boss 血量等精确断言）与地图 / 敌人 / 美术配置改造成本约束，本次未改动关卡与敌人配置；终局 Boss 以「单 Boss 内三阶段升级 + 阶段间恢复」实现压迫感与层次，而非「单 Boss → 双 Boss → 超级大 Boss」三场独立战斗。现状数据、原因与后续方案见 `docs/6.2/DELIVERY_REPORT.md`。

## [6.1.0 · 清爽视野] - 2026-12-24

6.0「同行之心」的**视野修订版**。针对反馈「伙伴太占视野、剧情太占视野，影响整体游玩的流畅性」：不删减任何机制，只重做战场呈现——**伙伴不再在战场上绘制**（同行助力、三段跳、相遇对话照常），**对话框改为贴底极简单行字幕条**（桌面落在地面土层带内不挡角色，手机位于顶部 HUD 下方不挡按键），**移除「对话阶段 · 敌人停手」徽章**。版本号 `6.1.0`，首页徽章「6.1 · 清爽视野」。6.1 与 6.2 合并发布：功能提交 `27bd1e7`（含 6.1 全部改动），文档随 6.2 交付同批提交，Actions run `51713997416`；6.1 阶段测试文件为 423 项（本地连续三轮 423 / 423），合并发布后的最终基线为 **430 / 430**（本地连续三轮：第 1、2、3 轮）、线上回归 **430 / 430**。

### Changed（变更）

- **伙伴离开战场画面（零遮挡）**（`src/game/Renderer.js`）：
  - 删除 6b「出战伙伴（至多 2 位）+ 同行伙伴（guest）跟随绘制」与 6c 相遇点的伙伴大精灵、44px 径向光圈、「!」气泡；不再导入 `drawCompanion / COMPANION_SLOTS`。
  - 相遇点改为一枚约 12px 的柔和金色微光（上下轻浮 3px、呼吸透明度），走近（`|dx| ≤ 78`）仍触发相遇对话。
  - 玩法零变化：`activeCompanions / guestCompanions / companionTimers / companionBolts / maxJumps` 与 `_aidList()` 全部保留；治疗 +1、霜晶庇护、余烬援护（余烬弹 1 伤害）、云云同行三段跳照常；加入同行仍弹 toast 与飘字，助力触发仍有飘字（「苔苔的治疗 +1」「霜晶庇护！」「余烬援护！」）与粒子；伙伴形象保留在手册、对话字幕、结算与结局。
- **剧情改为贴底极简单行字幕条**（`index.html`、`src/styles/style.css`、`src/ui/GameUI.js`）：
  - 结构仍为 `#dialog > #dialog-box`，但视觉上不再显示头像、身份行、印章字形与「继续 ▸」提示（元素保留在 DOM 中供读屏 / 测试读取）；台词与名字（说话者颜色）、进度改为行内排版，左侧 3px 颜色标 + 半透明深色渐变底（`rgba(6,16,12,0.82→0.6)`），无大边框、无发光阴影。
  - 桌面（1280×720）：`bottom: 6px`、`width: min(860px, 90%)`，实测字幕条 1118×40，位于舞台底部地面土层带（地面线 y=468 以下），单行显示最长 54 字台词，不遮挡豆豆、敌人、金币与弹幕；自动推进不变，按 `E` / 点击 / 「跳过本段」均可推进。
  - 字幕出现时给 `#hud` 加 `has-dialog` 类隐藏底部键位提示 `.hud-tip`，字幕结束恢复。
  - 移除 `#dialog-phase`（「对话阶段 · 敌人停手」徽章）及其 CSS / JS 引用；对话阶段冻结逻辑与 `is-dialog-phase` 舞台 / HUD 状态保持不变（技能栏变暗、连击条隐藏）。
  - 「跳过本段 ▸▸」小按钮保留在字幕条内右侧（绝对定位），触屏仍随 `--tb-boost` 放大到 ≥ 60×28（568×320 实测 69×31）。
- **手机触屏字幕**（`src/styles/style.css`）：
  - 对话阶段不再挪动 HUD（移除区域名牌 / 中心名牌的 `is-dialog-phase` 换位规则）；字幕条改为位于顶部 HUD 下方（`top: 86px` 逻辑像素，568×320 实测 300×34 @ y54–87），不与统计栏 / 区域名牌 / 右上按钮 / 技能栏 / 左右虚拟按键重叠。
  - 触屏对话阶段 `boss-bar` 暂让位隐藏（字幕结束即恢复），避免 568×320 Boss 对话时与字幕重叠。
- **版本与文案**：`package.json` `6.1.0`；`<title>`「Dino Adventure · 清爽视野」、meta 描述、首页徽章「6.1 · 清爽视野」。

### Removed（仅视觉，机制不变）

- 战场上的伙伴跟随绘制（出战 / 同行）、相遇点伙伴大精灵与大光圈 /「!」气泡、「对话阶段 · 敌人停手」徽章、对话框头像列 / 身份行 / 「继续 ▸」提示的可见展示。

### Tests（测试）

- `tests/smoke.mjs` 仍为 **423 项**；8i 更新 2 项断言口径：
  - 桌面对话阶段：改为校验贴底字幕条（`#dialog-box` 高 ≤ 72px、底边距舞台底部 0–24px、`.hud-tip` 隐藏、「跳过本段」可见）。
  - 568×320 对话阶段：改为校验顶部字幕条（高 ≤ 48px、完整在视口内、与区域名牌 / 右上按钮 / 技能栏 / 左右虚拟按键不重叠、`.hud-tip` 隐藏、跳过按钮 ≥ 60×28）。
  - `readPhaseUi()` 的 `phaseHidden` 改为 `!stage.is-dialog-phase`（与旧语义等价），其余 8i 断言（冻结、跳过、缓冲、lore / transient 不冻结、相遇、助力、三段跳、连击、打击感、试炼、读档、手机布局与全屏）保持不变并通过。
- 顺带加固既有 8e「Lv.3 霜焰弹」粒子断言：原为发射后单次快照（吐息粒子寿命 0.24–0.54s、火山环境余烬本身在 10–30 间起伏，高负载下会低估增量）；改为与 8f 碧焰弹同口径的 16ms 页内采样器，基线取发射前 0.5 秒均值、峰值取发射窗口最大值，要求增量 ≥ 10。产品代码未改。
- 顺带加固既有 8c「吐息融化冰块」用例：第二次按 `K` 前改为等待 `player.fireCooldown` 归零（吐息冷却 0.85 秒），不再固定等 750ms——命中检测较快时两次按键间隔可能不足 0.85 秒，第二次吐息会被冷却吞掉（第 2 轮 run16 暴露）。产品代码未改。
- 本地（6.1 阶段测试文件，423 项）：第 1 轮 423 / 423；第 2 轮 423 / 423；第 3 轮 423 / 423。
- 线上回归：6.1 未单独部署，与 6.2 合并发布后线上回归 **430 / 430**（线上资源 sha256 与本地 `dist/` 一致，见 6.2 节）。
- 详见 `docs/6.1/QA_REPORT.md` 与 `docs/6.1/DESIGN_NOTE.md`。

## [6.0.0 · 同行之心] - 2026-12-24

在完整保留 5.0 全部内容（五章主线、59 段对话的前 55 段、伙伴出战上限 2 位、守护者三段故事、故事册、结局「归寂回响」）的前提下，6.0「同行之心」解决四件事：**过剧情时敌人停手**（剧情 / 相遇 / 守护者对话进入「对话阶段」，Boss、小怪、机关、敌方弹幕全部冻结，计时暂停，豆豆不受伤，对话结束给 0.7 秒无敌缓冲）；**关卡途中扩展**（四个世界各新增一位尚未加入的伙伴在途中等待，走近触发相遇对话，之后以「同行伙伴 guest」身份陪走完本关、提供助力，通关后正式加入）；**每一关之后难度增加**（首次挑战标准难度，通关后进入「试炼 Lv.1」，每再通关一次 +1、上限 Lv.5，敌人与 Boss 生命 ×(1+0.25t)、通关奖励 ×(1+0.3t)）；**让剧情舒适不影响战斗、战斗更爽**（连击计数 / 连击赞美 / 尾击返还冷却 / 顿帧 / 冲击波 / 击破回馈 / Boss 破绽飘字），并**重点解决手机适配**（全屏与沉浸式横屏、旋转提示双按钮、触屏缩放补偿 `--tb-boost`、小屏对话阶段布局与 ≥48px 触控目标）。功能提交 `509976c`；文档提交 `881e983`；Actions run `51588681168`；本地 **423 / 423**（连续三轮全绿）、线上 **423 / 423** 通过。

### Added（新增）

- **「对话阶段」战斗冻结**（`Game.js` `isDialoguePhase()` / `_prioritizeDialogue()`；`GameUI.js`；`index.html` `#dialog-phase` / `#dialog-skip`；`style.css`）：
  - 判定：`state === 'playing'` 且正在播放非 `lore`（区域见闻）、非 `transient`（瞬时鼓励）的对话（`story` / `companion` / `boss`）。区域见闻与瞬时鼓励**不冻结**战斗，不显示提示与跳过按钮。
  - 冻结范围：`updatePlaying` 中计时（`runTime`）、小怪 AI / 移动 / 攻击、Boss 招式循环与弹幕、机关（尖刺 / 滚石 / 落石 / 熔岩 / 冰柱 / 雷云 / 风灵等）全部停手；`damagePlayer()` 直接返回 `false`（豆豆不掉血、不进入受伤状态）。
  - 界面：对话框上方出现「对话阶段 · 敌人停手」徽章 `.dialog-phase`，底部出现「跳过本段 ▸▸」按钮 `#dialog-skip`（触屏放大到 ≥ 60×28）；舞台 / HUD 加 `is-dialog-phase` 类。
  - 跳过与缓冲：点击跳过 / 按 `E` 推进结束整段——未读台词不记入已收录；相遇对话被跳过同样让伙伴加入同行；队列播完 / 跳过后给豆豆 0.7 秒无敌（`invulnTimer = max(..., 0.7)`）。
  - 剧情优先：`_prioritizeDialogue()` 把非 lore 对话排到队列最前；若正在播见闻则立刻收起并接上剧情对话（守护者初醒 `_onBossWake`、二阶段 `_onBossPhase2`、途中相遇 `_updateEncounter` 均调用）；抢先击败 Boss 时 `_skipDialogues([intro, phase2])` 跳过未播完台词（不收录），立刻接上 `boss_*_outro`「和解」并保持对话阶段。
- **关卡途中相遇与「同行伙伴（guest）」**（`src/game/Encounters.js` 新增；`Dialogues.js` 新增 4 段 `meet_*`；`Game.js` `_updateEncounter` / `_joinGuest` / `_aidList` / `_refreshMaxJumps`；`Renderer.js`；`SaveSystem.js` `run.guests`）：
  - 四个世界（终章除外）途中各有一位尚未加入的伙伴等待：森林→苔苔 `x=5110`（`meet_forest`）、冰洞→霜霜 `x=3590`（`meet_ice`）、火山→焰焰 `x=2255`（`meet_volcano`）、苍穹→云云 `x=3480`（`meet_sky`）；`ENCOUNTER_RANGE = 78`；`encounter` 状态 `waiting → talking → joined`。已拥有 / 已在同行队伍的伙伴不再生成相遇点。
  - 渲染：等待中的伙伴在相遇点绘制径向光圈、描边椭圆与伙伴像素形象，头顶「!」气泡；对话结束（或被跳过）后加入同行。
  - 同行伙伴（`guestCompanions`）：在本关内跟随绘制并提供同行助力（`_aidList()`：终章为出战队伍，其他世界为本关同行伙伴）；若同行伙伴是云云，豆豆可三段跳（`_refreshMaxJumps()`：出战队伍 ∪ 同行伙伴含 `aeri` 即 `maxJumps = 3`）；写入进行中存档 `save.run.guests`（`sanitizeRun` 去重、过滤非法 id、截断 4 位），读档续玩 / 从检查点重来后恢复；通关后由原有 `_syncCompanions` / 加入逻辑正式加入队伍。
  - 飘字「X 加入了同行！」+ 粒子 + toast「X 加入了同行！本关内它会一直陪着你（——现在可以三段跳了！）」。
  - 对话总数 55 → **59**（世界 5 / 见闻 15 / 伙伴 24 / 守护者 15；`meet_*` 4 段各 4 句，`category:'companion'`、`companionId`）。
- **试炼难度（每一关之后难度增加）**（`Progression.js` `MAX_TRIAL_TIER = 5` / `getTrialTier` / `tierHpMul` / `tierRewardMul`；`SaveSystem.js` `clears`；`Levels.js` `difficulty`；`Game.js` `_startFreshRun` / `_beginGame` / `_triggerVictory`；`GameUI.js`；`index.html` `#hud-trial`）：
  - 每关记录通关次数 `levels[id].clears`（0–99 清洗；已通关但无 `clears` 的旧存档补记 1 次；未通关强制 0）；`trialTier = min(clears, 5)`——首次挑战为标准难度（Lv.0），通关一次后再次挑战进入「试炼 Lv.1」，每再通关一次 +1，上限 Lv.5。
  - 数值：敌人与 Boss 生命 ×`1 + 0.25t`（Lv.5 为 ×2.25；`BOSS_HP_CAP` 提升到 120），通关奖励 ×`1 + 0.3t`（Lv.5 为 +150%）；试炼加成 `trialBonus = round(基础奖励 × (tierRewardMul - 1))` 计入结算与钱包。
  - 展示：HUD 试炼徽章 `#hud-trial`（「试炼 Lv.n」，title / aria 写明 ×生命 与 +奖励%）；结算面板新增「试炼 Lv.n +N」；首页记录行「· 试炼 Lv.n」；世界地图已通关节点「最佳 X 分 · 试炼 Lv.n」；关卡选择卡 `.level-trial`（已通关：已通关 n 次 · 当前 试炼 Lv.n（已达最高等级）· 敌人生命 ×X · 通关奖励 +Y%；未通关：首次挑战为标准难度；通关后再次挑战将开启「试炼 Lv.1」，每再通关一次 +1（最高 Lv.5））。
  - `lastResult` 新增 `trialTier / trialBonus / clears / maxCombo / rewardTotal / wallet`。
- **爽快战斗反馈**（`Game.js` `_hitEnemy` / `_onEnemyDefeated`；`GameUI.js` `#hud-combo` / `#hud-combo-count` / `#hud-combo-fill`；`style.css`）：
  - 连击：`combo = { count, timer: 2.4, best }`，命中累加、2.4 秒无命中清零、受伤清零；≥2 连击显示 HUD 连击条「×N」与剩余时间进度条 `scaleX`，≥10 进入炽热态 `is-hot`；5 / 10 / 20 / 35 连弹出赞美飘字（如「连击不断！ ×10」）并轻微震屏。
  - 打击感：重击（尾击 / 冲刺）命中返还 0.09 秒攻击冷却（0.30 → 0.21）；顿帧 `hitStop`（尾击 0.065 / 冲刺 0.07 / Boss 0.03 / 击破 0.035）；冲击波（小怪 40 / Boss 62 / 冲刺橙色 / 击破 52）；Boss 硬直飘字「破绽！」。
- **手机适配（重点）**（`ViewportManager.js`；`GameUI.js`；`index.html`；`style.css`）：
  - 全屏与沉浸式：HUD 新增「全屏」按钮 `#btn-fullscreen`（`toggleFullscreen()`，文案「全屏 / 退出全屏」、`aria-pressed`、`is-on` 高亮）；竖屏旋转提示新增「全屏并尝试横屏」`#btn-rotate-fullscreen`（`enterImmersive()`：全屏 + 尝试锁定横屏）与「仍然竖屏继续」`#btn-rotate-continue`，状态行 `#rotate-status` 写明结果（已进入全屏并锁定横屏 / 已进入全屏——把手机横过来 / 当前浏览器不支持自动全屏或锁定方向，请手动横过来或继续竖屏）；`debug.immersive()` 返回 `{ fullscreen, locked, supported, lastAction, error }`；`debug.viewport()` 增加 `touchBoost / stageX / stageY / stageWidth / stageHeight / safe`。
  - 触屏缩放补偿：`--tb-boost = clamp(0.7 / scale, 1, 1.32)`——逻辑舞台被缩小时，触控按钮、跳过按钮与 HUD 按钮按比例放大，保证最小可点尺寸。
  - 小屏横屏布局（`max-height: 420px` 且横屏）：HUD 按钮高 52px（随 `--tb-boost` 放大，最小宽 76px、暂停 92px）；对话阶段对话框移到左上空白区（`top: 98px`），区域名牌避让（`right: 348px`），对话框与名牌 / 右上按钮 / 技能栏互不重叠；触控按钮全部 ≥ 48×48 CSS 像素。
  - `index.html` 新增移动端 meta（`mobile-web-app-capable`、`apple-mobile-web-app-capable`、`apple-mobile-web-app-status-bar-style: black-translucent`、`format-detection: telephone=no`）。
- **调试接口**：`debug.viewport()` / `debug.immersive()`（`main.js`）；`snapshot()` 新增 `dialogPhase / combo / trialTier / enemyHpMul / guests / encounter`；`getHudInfo()` 新增 `trial / combo / dialogPhase / guest`。
- **文档**：新增 `docs/6.0/`（`GAME_DESIGN.md`、`TECHNICAL_PLAN.md`、`DESIGN_RESEARCH.md`、`ART_DIRECTION.md`、`PROJECT_AUDIT.md`、`QA_REPORT.md`、`DELIVERY_REPORT.md`）与 `docs/screenshots/6.0/`（12 张）；`WORLD_BIBLE.md`、`GAME_DESIGN_DOCUMENT.md`、`README.md`、`PROJECT_STATUS.md`、`CHANGELOG.md` 同步。

### Changed（变更）

- `Game.js`：`updatePlaying` 中 `story = isDialoguePhase()` 时跳过计时、敌人 / Boss / 机关 / 敌方弹幕与命中判定；`_showCurrentDialogLine` 传入 `phase`；`_beginGame` 恢复 `guestCompanions` 与 `encounter` 并调用 `_refreshMaxJumps()`；`_startFreshRun` / `_beginGame` 读取 `trialTier` 并对敌人 / Boss 生命应用 `tierHpMul`；`_triggerVictory` 计算试炼加成与通关次数；`_onBossDefeated` 末尾跳过未播完的初醒 / 执念对话、排入「和解」并调用 `_prioritizeDialogue()`；`maxJumps` 统一由 `_refreshMaxJumps()` 计算。
- `GameUI.js`：`showDialogLine` 按 `info.phase` 决定是否显示对话阶段提示与跳过按钮；`hideDialog` 同步隐藏提示与跳过按钮；`updateHUD` 新增试炼徽章、连击条、对话阶段；结算 / 首页 / 世界地图 / 关卡卡新增试炼展示；`btnFullscreen` / `btnRotateFullscreen` / `dialogSkip` 事件与 `syncFullscreenButton()`。
- `Renderer.js`：伙伴绘制合并 `[...activeCompanions, ...guestCompanions]`；新增等待中的相遇伙伴绘制（光圈 + 「!」气泡）。
- `SaveSystem.js`：`createDefaultSave().levels` 每关新增 `clears: 0`；`sanitizeLevelRecord` 清洗 `clears`（已通关至少 1、未通关归 0）；`sanitizeRun` 清洗 `guests`；`BOSS_HP_CAP = 120`。
- `Levels.js`：每关新增 `difficulty: 1..5`（森林 1 / 冰洞 2 / 火山 3 / 苍穹 4 / 终章 5）；`bossHp` 校准为 18 / 24 / 34 / 36 / 40。
- `index.html`：标题「Dino Adventure · 同行之心」、首页徽章「6.0 · 同行之心」、HUD 新增试炼徽章 / 连击条 / 全屏按钮、对话框新增对话阶段徽章与跳过按钮、旋转提示新增两个按钮与状态行、帮助与提示新增 4 条；`package.json` 版本 `6.0.0`。
- 测试口径更新：8c / 8d / 8e / 8f / 8g / 8h 中涉及对话播放的段落统一用 `flushDialog()` 推进后再断言（避免剧情对话进入对话阶段冻结战斗 / 计时）；第 5 节试炼 Lv.1 下 Boss 生命 23、冰霜哨兵 4 点生命等数值按 ×1.25 校准。

### Fixed（修复）

- **区域见闻误冻结战斗**：`isDialoguePhase()` 排除 `lore` 与 `transient`，区域见闻与瞬时鼓励不再暂停战斗 / 计时、不显示跳过按钮；剧情对话到来时由 `_prioritizeDialogue()` 顶掉正在播放的见闻。
- **抢先击败 Boss 后「和解」被见闻压住**：`_onBossDefeated` 在 `_queueDialogIfNew(outro)` 之后调用 `_prioritizeDialogue()`，保证「和解」立刻成为当前对话。
- **对话结束后跳过按钮残留**：`GameUI.hideDialog()` 同步给 `#dialog-skip` 加 `hidden`。
- **三段跳口径**：`maxJumps` 统一由 `_refreshMaxJumps()` 计算（出战队伍 ∪ 同行伙伴含云云即三段跳），修复非终章世界出战云云时失去三段跳的问题。
- **旧存档 / 脏存档兼容**：`clears` 夹紧 0–99、未通关归零、已通关无 `clears` 补记 1 次；`run.guests` 去重、剔除非伙伴项、截断 4 位；旧存档 `run` 无 `guests` 时安全回退空数组。

### Tests（测试与验收）

- `tests/smoke.mjs` 由 391 项扩至 **423 项**：新增 8i「6.0 同行之心：对话阶段、途中相遇、试炼难度、爽快战斗与手机适配」共 32 项（对话阶段进入 / 冻结 / 跳过 / 结束缓冲 / lore 不冻结 / transient 不冻结 / 守护者初醒顶掉见闻 / Boss 停手 / 抢先击败接和解 / 和解播完；途中相遇 waiting → meet_forest → 跳过 → guests 加入 / toast / run.guests / maxJumps / 正式队伍为空；同行助力治疗；连击 ×2 与 2.4 秒清零隐藏；打击感冷却返还 / 顿帧 / 冲击波 / 10 连赞美 / is-hot / 击破回馈；受伤清连击；首次通关标准难度；重新挑战试炼 Lv.1（Boss 23、史莱姆 3）；Lv.1 再通关奖励加成与 clears 2；首页 / 关卡卡 / 世界地图试炼展示；脏存档清洗；读档续玩恢复同行伙伴与试炼 Lv.5 封顶；568×320 横屏首页 / 对话阶段 / 常规游玩 / 全屏进入与退出；390×844 竖屏旋转提示 / 全屏并尝试横屏 / 仍然竖屏继续）。
- 本地生产构建预览（`http://127.0.0.1:4173/`）：第 1 轮暴露 lore 冻结战斗与同行对话冻结计时问题并修复；第 2 轮暴露 `maxJumps` 三段跳口径问题并修复（389 / 391）；第 3 轮 414 / 423（9 项失败均在新增 8i，为产品细节与测试口径问题，逐项修复）；第 4 轮 422 / 423（余 1 项：续玩存档新增出战焰焰后自动播放 `travel_forest_ember`，测试口径修正）；第 5 轮 422 / 423（余 1 项为旧用例偶发时序：终章结局默认焦点等待，D9）；第 6、7、8 轮连续全绿 423 / 423（失败 0，分别 7m29s / 7m27s / 7m34s）；公网回归暴露 8i「跳过本段」无敌缓冲断言在往返延迟后读取已衰减（D10），测试改为在按钮 `pointerdown` 之后同步捕获后，**第 9、10、11 轮连续全绿 423 / 423（失败 0，27 个测试页面，三轮合计 21m50s；0 未捕获异常 / 0 `console.error` / 0 资源加载失败）**。
- 公网地址（GitHub Pages，功能提交 `509976c`，Actions run `51588681168`，2026-12-24 20:51（北京时间））：线上资源 sha256 与本地 `dist/` 一致；线上回归 **423 / 423** 通过。

## [5.0.0 · 心声回响] - 2026-12-24

在完整保留 4.0 全部内容（五章主线、终章与枯寂 Boss、伙伴同行、结局「归寂回响」）的前提下，5.0「心声回响」把世界观真正贯穿进整个游戏：新增**非阻塞对话框系统**（55 段对话：世界旁白 5 / 区域见闻 15 / 伙伴同行 20 / 守护者故事 15）、**伙伴出战上限 2 位**（手册「伙伴」页可切换同行 / 待命）、**守护者三段故事**（初醒 / 执念 / 释怀，释怀后重新成为豆豆的伙伴）、**手册第 6 页签「故事 / STORY BOOK」**（世界篇章 + 第五种力量 EON + 55 段对话回顾）与**结局尾声卡片**。同时按《最高创作与开发总授权书》正典修订叙事：**枯寂（THE WITHERING）是四位守护者的执念导致四力失衡后自然产生的回声**，不是谁制造出来的怪物，也不是 EON；**归寂 EON 是循环里的第五种力量，从来不是敌人**；四位守护者补齐 ROOTGUARD / FROST TITAN / MAGMA BEAST / SKY SENTINEL 全称、执念与初心。功能提交 `9a6f656`；文档提交 `a61fbc9`；Actions run `51547435592`；本地 **391 / 391**（连续三轮全绿）、线上 **391 / 391** 通过。

### Added（新增）

- **非阻塞对话系统**（`src/game/Dialogues.js` 新增；`Game.js` / `GameUI.js` / `index.html` / `style.css`）：
  - 对话框 `#dialog[data-kind][data-speaker][data-dialog-id][data-category]`：头像（伙伴与豆豆用像素画，守护者与旁白用印章式字形）、名字、身份、进度 `n / total`、台词与「继续」提示；`E` 键 / 点击对话框 / 自动推进（每句 2.8–6.6 秒，按台词长度计算）；不打断移动、攻击与 Boss 战；暂停时隐藏、恢复时回到当前句；`dying / victory / result` 与回首页时自动收起。
  - 触发点：进入世界时世界旁白 `world_<levelId>` + 每位出战伙伴的专属对话 `travel_<levelId>_<cid>`；首次踏入区域时见闻 `lore_<levelId>_<regionId>`；Boss 初醒 `boss_<variant>_intro`；Boss 半血二阶段 `boss_<code>_phase2` + 每位出战伙伴一句鼓励 `cheer_<code>_<cid>`（不收录、不重复）；Boss 战结束 `boss_<code>_outro`。
  - 55 段对话（`DIALOGUE_TOTAL = 55`）：世界旁白 5、区域见闻 15、伙伴同行 20、守护者故事 15；已收录写入 `save.dialogSeen`（`sanitizeSave` 去重并只保留合法 id），已收录的对话不再重复触发。
  - 音效 `AudioSystem.dialogBlip(kind)`：伙伴清亮、守护者低沉、旁白空灵、豆豆轻快。
- **伙伴出战上限 2 位**（`Companions.js` `PARTY_LIMIT = 2`、`getParty / setParty / addCompanionToParty / togglePartyMember / partyNames`；`save.party`）：
  - 每次出发最多带 2 位伙伴同行、至少保留 1 位；新伙伴加入时自动排入（未满直接加入，已满接替最早加入者）；老存档无 `party` 时默认取最近加入的两位（焰焰、云云）。
  - 出战伙伴在每个世界跟随绘制并触发专属对话；同行助力（生命之叶 / 霜晶庇护 / 余烬援护 / 风之托举）只来自出战伙伴；`maxJumps = 2 + (出战含云云 ? 1 : 0)`；切换出战即时生效并清理离队伙伴的助力计时器。
  - 手册「伙伴」页：卡片新增「同行中 / 待命 / 尚未相遇」状态、性格小传、口头禅与「邀请同行 / 同行中 · 点此回营火」按钮；汇总「n / 4 位伙伴已相遇 · 同行 n / 2」；满员 / 下限时给出 toast 提示。
- **守护者故事与正典修订**（`Dialogues.js`、`Companions.js`、`Progression.js`、`Levels.js`、`GenesisLevel.js`、`Game.js`、`GameUI.js`、`index.html`、`Enemy.js` / `AudioSystem.js` 注释）：
  - 四位守护者全称与执念：**ROOTGUARD · 森林古树守护者**（怕生命消失 → 不让凋零；初心「爱不是占有，而是成全」）、**FROST TITAN · 永冻冰川守护者**（怕记忆消失 → 冻结时间；初心「珍惜过去不意味着拒绝未来」）、**MAGMA BEAST · 烈焰火山守护者**（怕不再强大 → 追求更猛火焰；初心「真正的强大不是证明自己，而是愿意给予」）、**SKY SENTINEL · 苍穹守护者**（怕混乱 → 要所有生命遵循同一秩序；初心「和平不是消灭差异，而是允许不同生命共同存在」）。
  - 每位守护者 3 段对话（初醒 / 执念 / 释怀），击败语义改为「松开执念 / 重归平静」，释怀后重新成为豆豆的伙伴；`WORLD_LORE` 5 篇世界故事、`EON_LORE`（第五种力量归寂 EON）与 4 位伙伴 `story / cheer` 按新性格重写（苔苔乐观善良有点胆小、霜霜安静细腻爱收集故事、焰焰热情冲动易逞强、云云自由好奇不喜欢被束缚）。
  - 终章 Boss 显示名改为 **枯寂 · THE WITHERING**（内部 `variant:'eon'` 与 `boss_eon` 保留以兼容存档与图鉴），toast「枯寂苏醒了！…」「枯寂散去了！归寂屏障消散，向右穿过新生之门！」；Boss 初醒 / 二阶段 / 退回循环三段对话（「你不是谁制造出来的怪物——你是四力失衡之后，自然长出来的回声」「……四力……又连上了……那我……也该……回去了……」）；`lastResult.companionOwned` 修正为全部已相遇伙伴（不再误用出战队伍）。
- **手册第 6 页签「故事 / STORY BOOK」**（`data-tab="story"`；`_advStoryHtml()`）：
  - 汇总「已收录对话 n / 55」；5 张世界篇章卡片 `.lore-card[data-world]`（章节、世界名、原初之力、世界故事 + 守护者故事与「对话 n/3」进度、守护者引言）；第五种力量卡片 `.eon-card`（EON · 归寂之力 / EON · THE FIFTH FORCE）；55 条可展开的对话回顾 `.dialog-entry[data-dialog]`（类别、标题、已收录 / 尚未触发、按说话者着色的台词）；页脚「枯寂不是敌人，也不是谁制造出来的怪物……愿意倾听，是这场冒险真正的钥匙。」
- **结局尾声卡片**（`#ending-epilogue`）：四位已相遇伙伴各自的「后来」（`COMPANION_EPILOGUES`）+ 最终落点 `ENDING_FINAL_LINE`「生命需要生长，也需要凋零……枯寂退去，归寂归位——结束之后，总有新的开始。」；两段独白按新正典重写（保留「归寂从不是终点」「苔苔、霜霜、焰焰和云云」）。
- **调试接口**：`debug.party() / setParty(ids) / dialog() / advanceDialog() / flushDialog() / startDialog(id) / markDialogSeen(ids)`；`snapshot()` 新增 `partyOwned / dialog / dialogQueued / dialogSeen / bossPhase2Announced`；`AudioSystem.dialogBlip`。
- **文档**：`WORLD_BIBLE.md` 升级 5.0 正典（§0 / §1.1 / §2 / §3 重写并新增 §3.4 执念与初心、§4.1–4.5 守护者全称、§6.1 / §6.4、§7 全篇重写并新增 §7.7、§8 / §9 / §10 / §11 / §12）；`GAME_DESIGN_DOCUMENT.md`、`README.md`、`PROJECT_STATUS.md`、`CHANGELOG.md` 同步；新增 `docs/5.0/` 与 `docs/screenshots/5.0/`。

### Changed（变更）

- `index.html`：版本徽章「5.0 · 心声回响」、标题「Dino Adventure · 心声回响」；故事面板按新正典重写第 2 / 5 / 6 段；帮助新增「对话 · 心声」条目（共 9 项）；提示新增伙伴同行、对话与故事册、枯寂招式；`package.json` 版本 `5.0.0`。
- 结局画面：新增尾声卡片区（2 列 grid）与最终落点；`.panel-ending` 固定宽度 720px 并保持尾声完整落在面板内。
- 终章结算 / 关卡选择 / 世界地图 / 收藏图鉴 / 帮助文案统一为「枯寂 · THE WITHERING」与「四位守护者」口径。
- 伙伴助力仅在终章生效且只来自出战伙伴（`_updateCompanions` 只遍历 `activeCompanions`）；伙伴跟随绘制对所有世界生效（出战伙伴最多 2 位，不再四只同屏）。
- 测试口径更新并新增 8h「5.0 心声回响」：伙伴手册出战切换、对话框 DOM 与输入、自动推进、出战即时生效、故事册（未收录 / 全部收录）、脏存档清洗；8g 终章流程按「2 位出战 + 对话收录 + 枯寂三段对话 + 尾声卡片」更新。

### Fixed（修复）

- **`lastResult.companionOwned` 口径错误**：4.0 误把出战队伍当作已相遇伙伴；改为 `COMPANION_IDS.filter(id => save.companions.includes(id))`。
- **离队伙伴助力计时器残留**：`applyParty` 清理不在新出战队伍中的 `companionTimers`。
- **对话与暂停 / 死亡 / 回首页冲突**：`pause()` 隐藏对话框、`resume()` 恢复当前句；`dying / victory / result` 与 `returnToHome / _beginGame` 调用 `resetDialogue()`。
- **故事册世界卡片计数被 EON 卡片干扰**：EON 卡片使用独立 `.eon-card` 结构，不计入 5 张世界篇章卡片与「对话 n/3」进度。

### Tests（测试与验收）

- `tests/smoke.mjs` 由 364 项扩至 **391 项**：更新 8g 终章流程（2 位出战、枯寂三段对话、`lastResult.companions` = 本次出战 / `companionOwned` = 全部已相遇、结局尾声、新文案口径），新增 8h「5.0 心声回响」（伙伴手册出战切换与上限、非阻塞对话框、自动推进、出战即时生效与计时器清理、故事册未收录 / 全部收录、脏存档清洗）。
- 本地生产构建预览（`http://127.0.0.1:4173/`）：第 1～3 轮暴露的问题均为测试口径 / 夹具 / 旧文案断言并已逐项修正（第 3 轮 389 / 391，余屏障提示旧文案与 `lastResult.companions` 口径）；**第 4、5、6 轮连续全绿 391 / 391（失败 0）**，0 未捕获异常 / 0 `console.error` / 0 资源加载失败 / 23 个测试页面。
- 公网地址（GitHub Pages，功能提交 `9a6f656`，Actions run `51547435592`，2026-12-24 16:39（北京时间））：线上 `index.html` / `assets/index-CUOwZHy3.js` / `assets/index-C2Jx-Vs8.css` / `favicon.svg` 均 200 且 sha256 与本地 `dist/` 一致；线上回归 **391 / 391** 通过。

## [4.0.0 · EON 归寂回响] - 2026-12-24

在完整保留 3.0 全部内容（四章主线、苍穹之境、开场动画、四力共鸣、世界观手册）的前提下，4.0 补完叙事最后一块拼图——**四力 × 终章「生命源境」× 伙伴同行**。新增第五章/终章「生命源境 GENESIS SANCTUARY」（寂静回廊 → 回响之径 → 源核之心）、新敌人「残响之灵 ECHO」、双阶段 Boss「归寂之影 EON」（归寂坠击 / 归寂回响 / 归寂横扫 / 侵蚀领域）、**伙伴同行系统**（苔苔 / 霜霜 / 焰焰 / 云云，冒险手册新增「伙伴」页签）、终章结算 `FINALE CLEAR` 与结局画面「归寂回响」，并新增 2 枚徽章与 2 条图鉴。功能提交 `7492e7e`；文档提交 `bcc015d`；本地与线上 **364 / 364** 通过。

### Added（新增）

- **终章关卡「生命源境」**（`src/game/levels/GenesisLevel.js` 新增；`Levels.js` 注册 `genesis`，`Progression.js` 中 `genesis` 由 `wip` 改为 `ready`）：
  - 世界宽 5600，3 区域：寂静回廊 `hall`（0–1900）/ 回响之径 `echo`（1900–3900）/ 源核之心 `core`（3900–5600）；`music:'genesis'`、`parTime:360`（06:00）、`clearBonus:180`、首通 +30、星级 ×15。
  - 93 枚金币、8 颗星星果实（`fruit_1..8`）、17 块悬空根须台（竞技场三座高台 x4040 / 4300 / 4560，可完全规避归寂坠击地面冲击与侵蚀柱）、隐藏宝箱 `chest_1`（x2660, y316）、检查点 `cp_0` 110 / `cp_1` 1880 / `cp_2` 3840 / `cp_3` 5150。
  - 10 个敌人：苔藓史莱姆 `slime_g1/g2`（hp 3）、残响之灵 `echo_1..3`（hp 3）与 `echo_4..7`（hp 4）、Boss 归寂之影 `eon`（hp 40，`minX 4000`、`maxX 4700`、`drop 20`）。
  - 归寂屏障 `{x:4870, width:30, hint:'归寂屏障挡住了去路，先击败生命源核前的归寂之影！'}`；新生之门 `{x:5450, w:132, triggerX:5496}`；`bossTriggerX:3900`；终章没有深坑 / 尖刺 / 落石等即死机关。
  - 场景程序绘制：寂静回廊 / 回响之径 / 源核之心的天幕、根须台、归寂屏障、新生之门、侵蚀预警圈与侵蚀柱。
- **新敌人「残响之灵」ECHO**（`Enemy.js`，`type:'echo'`，32×36，hp 3–4，掉落 3）：悬浮游走；玩家进入 320–340px 且高度差 <240 时蓄力 0.5 秒（`onEchoCharge` → 飘字「残响弹！」+ 音效 `echoShot`），向玩家方向直线射出残响弹（`kind:'echo'`，205 px/s，不计入 Boss 弹幕），冷却 1.9–2.4 秒；图鉴 `echo`。
- **终章 Boss「归寂之影 EON」**（`type:'boss', variant:'eon'`，124×100，40 HP，场地 x∈[4000,4700]，二阶段 hp ≤ 20）：
  - 唤醒：越过 x3900 → 血条「归寂之影 · EON 40 / 40」、toast「归寂之影 EON 苏醒了！看准前摇：归寂坠击 / 归寂回响 / 归寂横扫 / 侵蚀领域，趁硬直用尾击与火球反击！」。
  - 一阶段循环 `slam → burst → strike → field`；二阶段循环 `slam → burst → strike → burst → field → strike`，前摇 / 硬直缩短、悬浮更高，金边与眼睛转为炽橙。
  - **归寂坠击**（前摇 0.52s / 0.42s）：俯冲到玩家所在 x，落地硬直 1.3s / 1.05s；冲击波半径 128，地面伤害 104px（`nearGround && dx < 104`），站高台不受伤。
  - **归寂回响**（前摇 0.50s / 0.40s）：向玩家方向扇形射出 7 枚 / 9 枚残响弹（`kind:'eon'`，228 px/s，间隔 0.24 / 0.26 rad），收势 0.82s / 0.62s。
  - **归寂横扫**（前摇 0.48s / 0.40s）：贴地横冲 380 / 440 px/s 最长 0.95s，撞墙（飘字「撞晕了！」）或冲完进入硬直 0.96s / 0.72s。
  - **侵蚀领域**（前摇 0.56s / 0.46s）：在豆豆脚下与 Boss 两侧 ±190（二阶段追加豆豆 ±110）降下侵蚀预警圈：`warn` 0.72s → `active` 0.9s（侵蚀柱宽 68，伤害区 `x ± (w/2-8)`、`y ∈ [GROUND_TOP-68, GROUND_TOP]`，单根只命中一次，飘字「侵蚀！」）→ `done`；同屏上限 12。
  - 击败：toast「归寂之影散去了！归寂屏障消散，向右穿过新生之门！」、屏障消散、新生之门开启、回复 1 点生命、图鉴 `boss_eon`；事件记录 `telegraph:<atk> / dive / slam / burst / field / strike / crash`。
- **伙伴同行系统**（`src/game/Companions.js` 新增；`save.companions`）：
  - 苔苔 MOSS（叶背小苔龟 · 生命之力 · 通关第一章加入 · **生命之叶** 冷却 24s：生命未满回 1 点生命，满血保留 0.8s 余量）。
  - 霜霜 FROST（冰晶小狐 · 寒冰之力 · 通关第二章加入 · **霜晶庇护** 冷却 20s：披 1.2 秒护盾抵挡下一次伤害，已有护盾 / 无敌时保留 0.6s 余量）。
  - 焰焰 EMBER（小火蜥 · 火焰之力 · 通关第三章加入 · **余烬援护** 冷却 10s：向最近已苏醒敌人射出 1 枚追踪余烬弹，1 点伤害，速度 430，寿命 1.8s，最大转向 7.5 rad/s；Boss 权重 ×0.5 优先）。
  - 云云 AERI（云端小雀 · 天空之力 · 通关第四章加入 · **风之托举** 常驻：`maxJumps = 2 + 1 = 3`，第三段初速 -640，任意关卡可用）。
  - 苔苔 / 霜霜 / 焰焰**仅在终章出战**并跟随绘制在豆豆身后（`COMPANION_SLOTS`：dx -62 / +56 / -34,dy -4 / +30,dy -58，随朝向镜像），按固定冷却自动触发、无需按键、无随机性，触发事件 `aid:<id>`。
  - 加入：首次通关对应世界时 `_triggerVictory` 写入；3.0 及更早的老存档启动时由 `_syncCompanions()` 按已通关世界自动补齐（四章全通的 3.0 存档启动即四位伙伴同行）。
- **结局画面「归寂回响」**（`#overlay-ending`，`GameUI.showEnding / hideEnding / updateEnding`）：
  - 终章结算出现约 520ms 后自动覆盖呈现（`stage.dataset.screen = 'ending'`）；旋转光线 `.ending-rays`（26s）+ 紫底金边面板 `.panel-ending`（宽 720px、边框 3px `#ffd166`）。
  - kicker「FINALE · EON · 归寂回响」；标题「爱，是生命最伟大的进化」/ `LOVE IS THE GREATEST EVOLUTION.`；四位伙伴芯片 `#ending-companions`（已同行者高亮代表色）；两段独白；「现在，轮到你了。」；按钮「重游终章 REPLAY」（`#btn-ending-explore`：`hideEnding()` + `game.restart()`）与「回到首页 HOME」（`#btn-ending-home`：`hideEnding()` + `game.returnToHome()`，默认焦点）。
  - `hideEnding()` 写入 `save.endingSeen = true` 并立即存档；`Esc` 等价于关闭结局回到结算面板；结局音乐 `audio.ending()`；手机横屏紧凑排版（`@media` 内边距 14/22、标题 25px、正文 11px、强调 14px）。
- **新徽章 2 枚**：`all_companions`「伙伴同行」（四位伙伴全部加入队伍，四章通关时解锁）、`genesis_clear`「归寂回响」（击败归寂之影 EON，通关终章）——徽章总数 9 → **11**。
- **新图鉴 2 条**：`echo`「残响之灵」、`boss_eon`「归寂之影 EON」——图鉴总数 11 → **13**；收藏页未遭遇敌人名称显示 `？？？`。
- **界面（`GameUI.js` / `index.html` / `style.css`）**：
  - 首页：通栏紫金终章入口 `#btn-level-genesis`（未解锁 `LOCKED / 未解锁`；解锁后 `GENESIS / NEW`；通关后 `已通关` 并隐藏 NEW）；首页整体纵向压缩，5 个入口 + 4 行纪录仍落在 960×540 舞台内；版本徽章「4.0 · EON」。
  - 冒险手册新增第 5 个页签「伙伴 / COMPANIONS」（`data-tab="companions"`）：汇总「伙伴同行 n / 4」+ 2×2 伙伴卡（`is-joined` / `is-off`）、称号、描述、同行助力（名称 · 力量 · 冷却）、加入条件。
  - 世界地图：终章节点可 `is-open`「当前目标 / 点击出发」；页脚文案更新为「…集齐四力后终章「生命源境」开启——带上同行的伙伴，去面对归寂之影 EON。」。
  - 关卡选择：`5-1 生命源境 · 终章 · GENESIS SANCTUARY`（未解锁 / 可挑战 / 已通关；06:00、归寂之影 EON、8 颗果实）。
  - 故事面板：新增归寂与伙伴段落，终章条目去掉 `is-coming`；帮助新增生命源境 / 伙伴同行 / 三段跳说明；设置版本提示「当前版本 4.0 · EON 归寂回响」。
- **音频（`AudioSystem.js`）**：终章旋律 `GENESIS_MELODY / GENESIS_BASS`（`music:'genesis'`）；新增音效 `echoShot / eonWake / eonBurst / eonField / eonSlam / eonStrike / companionHeal / companionShield / companionBolt / ending`。
- **存档（`SaveSystem.js`）**：`levels.genesis`、`companions`、`endingSeen`、`run.levelId:'genesis'`；`companions` 仅保留合法 id；`bossHp` 上限 40 覆盖 EON。
- **调试接口**：`debug.companionTick(seconds) / setCompanionTimer(id, s) / erosionTick(seconds)`；`snapshot()` 新增 `companions / companionTimer / companionBolts / companionOwned / maxJumps / erosions / eonEvents / endingSeen / zoneIndex / zoneName / lastResult / wallet`。
- **文档**：`WORLD_BIBLE.md` 升级 4.0 正典（§4.5 终章可玩、§6.1 / §6.2 / §6.4 伙伴、§7.6 终章章节、§8.1 结局「归寂回响」、§10 术语、§12 变更记录）；`GAME_DESIGN_DOCUMENT.md` 升级 4.0（五关总览、§5.1 伙伴同行、§8.3 归寂之影 EON、§10 徽章 11 枚、§11.1 结局画面、§15 测试策略）；新增 `docs/4.0/` 7 份与 `docs/screenshots/4.0/` 8 张。

### Changed（变更）

- `Progression.js`：`genesis` 状态 `wip → ready`；`nextLevelId('sky')` 由 `null` 改为 `'genesis'`；`BADGES` + 2、`ENEMY_CODEX` + 2；`clearBonus.genesis 180`、`parTime.genesis 360`。
- 四章通关结算：徽章新增 `all_companions`；解锁文案由「…终章『生命源境』将在后续大型更新开启」改为「…终章『生命源境』已开启」，「继续冒险」由隐藏改为可见并直接进入终章；云云加入队伍。
- 终章入口解锁：通关苍穹之境即解锁（未解锁时点击提示「生命源境尚未解锁：通关苍穹之境后解锁」并打开世界地图）；`currentAdventureLevel` 在五章全通后停留 `genesis` 可重玩。
- 世界地图 / 关卡选择 / 首页 / 故事面板中终章由 `wip / 开发中 / is-coming` 改为真实可玩状态；冒险手册由 4 页变为 5 页（新增「伙伴」）。
- `Game` 构造函数末尾调用 `_syncCompanions()`，保证 3.0 老存档启动即补齐伙伴。
- `Dinosaur.js`：`maxJumps = 2 + hasCompanion('aeri')`，三段跳初速 -640（二段跳仍为 -660）。
- 测试口径更新（不减少既有断言）：8d 收藏页 11 徽章 / 13 图鉴（未遭遇显示 `？？？`）、世界地图与关卡卡的终章状态、故事面板章节条；8f 天空通关结算与首页 / 地图状态改为 4.0 口径；`run.levelId='genesis'` 由「非法回退 forest」改为「合法续玩」，并新增「未知 levelId 回退 forest」用例；8g 新增 31 项。

### Fixed（修复）

- **火山 Boss 招式采样抖动**（8e「熔岩巨龙一阶段五招齐全」）：轮询循环在截图 / 等待吐息期间可能错过 0.4 秒的跳砸前摇；改为测试脚本在页面内注入 16ms 采样器（`window.__bossSampler`）逐帧记录 `attack + telegraph`，语义不变。
- **失败结算金币断言抖动**（8d「冒险失败时本次拾取的金币仍存入钱包」）：松开方向键后的惯性滑动可能在截图与死亡之间再拾取 1 枚金币；改为以失败结算快照 `lastResult.walletGained / lastResult.coins` 为准，并要求不低于截图前的金币数。
- **火山落石状态采样抖动**（8e「落石经历预警→坠落→碎裂并砸伤玩家」）：0.42 秒的 `warn` 窗口与短暂的 `gone` 状态在轮询调度抖动时可能漏采，且原用例排在余烬火灵清理之前（火灵熔岩弹可能先于落石命中玩家，使生命值提前下降）；改为页面内注入 16ms 采样器（`window.__rockSampler`，只记录 x≈900 落石的状态）逐帧记录 `warn / fall / gone`，用例移到「清理余烬火灵 / 飞行小怪」并等待敌方弹体清空之后，以采样器观察到 `gone` 为完成信号再校验生命 6→5，语义不变。
- **碧焰弹粒子峰值采样抖动**（8e「Lv.2 翼影龙发射碧焰弹并带升级粒子」）：吐息口火星与枪口爆散粒子寿命仅 0.18–0.36 秒，单次快照可能落在粒子衰减之后（第 8 轮实测 `34→35`，未达 `+4` 阈值）；改为页面内注入 16ms 采样器（`window.__tealTimer`）记录发射后的粒子峰值与弹体样式集合，阈值 `≥ 发射前 + 8`（一次发射生成 8 粒口部火星 + 5 粒枪口爆散 = 13 粒），语义不变。
- **3.0 老存档缺伙伴**：`_syncCompanions()` 在构造期按已通关世界补齐（否则老存档进入终章会没有伙伴）。
- **余烬弹落空**：追踪弹改为按最大转向速率每帧朝目标旋转（避免目标移动后直线飞过）。
- **收藏页未遭遇敌人名称**：新增的 `echo` / `boss_eon` 未击败时显示 `？？？`，不提前剧透。
- **终章续玩恢复**：修复续玩夹具与 `collectedIds` 过滤口径，确保 `run.levelId='genesis'` 能恢复检查点、金币与已击败的残响之灵。
- **测试时序**：终章用例改为先点亮 `cp_2` 再进入竞技场（避免「检查点已点亮 (2/3)」toast 覆盖 Boss 苏醒提示）；侵蚀领域改为确定性 `spawnErosion` + 逐步 `erosionTick` 验证 `warn → active → done` 与单次命中。

### Verified（验收）

- `node --check`：`tests/smoke.mjs` 与全部源码通过；`npm run build` 通过（`dist/index.html` 29.49 kB、`assets/index-xqkuyo1d.css` 61.56 kB、`assets/index-ClgPbUPb.js` 384.08 kB）。
- 本地生产构建预览（`http://127.0.0.1:4173/`）：**364 / 364 通过，最终测试文件连续两轮全绿（第 9、10 轮；此前第 4、5 轮亦连续全绿）**（2026-12-24；Microsoft Edge / Chromium headless；21 个测试页面；0 未捕获异常 / 0 `console.error` / 0 资源加载失败）。轮次：第 1 轮 359/364、第 2 轮 363/364、第 3 轮 363/364、第 4 轮 364/364、第 5 轮 364/364、第 6 轮 363/364（8e 火山落石 0.42s 前摇漏采 → 采样器）、第 7 轮 364/364、第 8 轮 362/364（落石 `gone` 漏采 + Lv.2 碧焰弹粒子峰值漏采 → 用例顺序 + 采样器）、第 9 轮 364/364、第 10 轮 364/364；产品代码自第 1 轮起未再改动，失败项均为测试口径 / 时序问题（详见 `docs/4.0/QA_REPORT.md` §3–§4）。
  - 分布：1 首页 25 · 2 技能 41 · 3 机关 9 · 4 存档 11 · 5 Boss 通关 20 · 6 暂停失败 20 · 7 容错 7 · 8 触控 14 · 8b 31 · 8c 31 · 8d 60 · 8e 24 · 8f 36 · **8g 31** · 9 运行期检查 4。
- 8g 实测证据（节选）：终章入口锁定 toast「生命源境尚未解锁：通关苍穹之境后解锁」；伙伴手册 0/4 → 4/4（生命之叶 24 秒 / 霜晶庇护 20 秒 / 余烬援护 10 秒 / 风之托举 常驻）；老档自动补齐 `['moss','frost','ember','aeri']`；终章开局 `genesis / 5600 / 寂静回廊 / hp 6/6 / 8 果实 / Boss sleep 40 / maxJumps 3 / 10 敌人`；区域推进 `zoneIndex 1 回响之径 / cp 1`；宝箱 `chestOpened / coins 10`；图鉴 `echo`；苔苔 `hp 3→4 / timer 23.92`；霜霜 `shield 1.2 / timer 19.92`；焰焰 `before 28 → after 27 / boltFired 1 / timer 8.29`；EON 一阶段事件 `telegraph:slam → dive → slam → telegraph:burst → burst`（kinds 全为 `eon`）；二阶段 `hp 20 / phase2 true`；侵蚀领域 5 个 `warn` 与事件 `telegraph:field → field`；侵蚀时序 `3 杆 warn → active → done`、站柱内 `hp 6→5`、再推进 0.12 秒仍为 5；归寂屏障挡回 `x 4844`；击败 EON `hp 4→5 / barrierOpen / gateOpen / codex boss_eon`；终章结算 `FINALE CLEAR / 终章通关！/ nextHidden true / bonus 180 / 徽章 genesis_clear`；结局 `screen ending / 爱，是生命最伟大的进化 / 四伙伴芯片 / btn-ending-explore / btn-ending-home / seen false`；重游终章 `cp 0 / boss sleep / seen true` 且本地存档 `endingSeen:true`、`levels.genesis.cleared:true`、`companions 4`；三段跳 `[1,-423] → [2,-455/489] → [3,-469/435]`；返回首页后 `is-cleared / 已通关 / 隐藏 NEW / 冒险日志含「生命源境 最佳 1463 分 · 星级 ★★」/ ending·result·pause 均隐藏 / panelIn`；再次进入终章 `boss sleep 40 / fruits 8 / coins 0 / cp 0`。
- 公网线上回归（GitHub Pages，功能提交 `7492e7e`，Actions run `51521003652`）：**364 / 364 通过**（线上共执行 2 次：第 1 次因代理通道连接中断 302 / 305，第 2 次全绿，脚本自动重试导航 7 次）；线上 HTML / JS / CSS 哈希与本地构建一致（详见 `docs/4.0/QA_REPORT.md`、`docs/4.0/DELIVERY_REPORT.md`）。

### Known（已知非阻塞项）

- 终章难度曲线、EON 前摇 / 硬直、伙伴冷却等数值只经过自动化验证与设计推演，未经真人多轮试玩调优（D-014 后续）。
- 真实 iOS / Android 设备未人工实测；结局画面手机横屏紧凑排版仅在 844×390 移动模拟下由测试断言「面板在舞台内 / 不溢出」覆盖。
- 真实扬声器听感、长时间挂机未测试；线上回归经本机代理通道访问。
- `docs/screenshots/4.0/` 为从 `tests/screenshots/` 挑选归档的 8 张关键截图；完整测试报告 `report.json` 仍为本地生成、不入库。

---

## [3.0.0 · PRIMORDIA 初生纪元] - 2026-12-23

在完整保留 2.2 全部内容的前提下，3.0 把主线四章闭环：新增第四章「苍穹之境」（AETHERIA：云海 / 漂浮群岛 / 苍穹遗迹、浮空岛与裂谷、移动云台、上升气流、风之羽、风灵 / 雷云 / 落雷 / 旋风、双阶段 Boss「苍穹巨鹏」）；新增 34 秒可跳过开场动画；建立 `WORLD_BIBLE.md` 与 `GAME_DESIGN_DOCUMENT.md` 世界观与玩法单一事实源，并把世界观融入首页 / 故事面板 / 世界地图 / 关卡选择 / 进化 / 收藏 / 结算；新增四力共鸣与五阶谱系（成熟 / 传奇标「后续版本」）；终章「生命源境」按授权令只做设计与架构预留。功能提交 `fad3ec7`。

### Added（新增）

- **第四章「苍穹之境」AETHERIA**（`src/game/levels/SkyLevel.js` 新增，940 行；`Levels.js` 注册 `sky`）：
  - 世界宽 6400，3 区域：云海 `cloudsea`（0–1900）/ 漂浮群岛 `isles`（1900–4100）/ 苍穹遗迹 `ruins`（4100–6400）；`music:'sky'`、`parTime:300`、`clearBonus:120`、`chapter:'第四关 · 云海圣境'`、`en:'AETHERIA'`。
  - 6 段浮空岛（0–800 / 950–1510 / 1690–2390 / 2590–3230 / 3440–4100 / 4360–6400，地面 y=468）与 5 处裂谷（掉入扣 1 血并回到最近检查点）。
  - 17 块固定云台 + 3 个移动云台：`platform_17`（x 806–950，速度 58，横跨第一裂谷）、`platform_18`（y 252–372，速度 42，纵向）、`platform_19`（x 2402–2496，速度 66）；站在云台上会被带着移动。
  - 4 条上升气流：`updraft_1`（x600 w86）、`updraft_2`（x1554 w92）、`updraft_3`（x3270 w92）、`updraft_4`（x4114 w116）；进入后持续托力 `vy = min(vy - 4300·dt, -430)` 并离地。
  - 3 枚**风之羽**：`feather_1`(512,206) 云海气流上空 / `feather_2`(2470,226) 群岛云台裂谷上空 / `feather_3`(3760,210) 遗迹前哨云端；拾取 toast「获得风之羽！(n/3)」，HUD 独立计数并集齐变金色；写入 `run.feathers` 与 `collectedIds`。
  - 8 颗星星果实、隐藏宝箱（2705,254）、4 个检查点（110 / 1740 / 3500 / 5480）、风暴屏障（x5330）、天空圣境之门（x6250，触发线 6296）、`BOSS_TRIGGER_X=4470`。
  - 场景程序绘制：`drawSkyBackdrop / Terrain / Foreground / Atmosphere / Checkpoint / Gate / Barrier / Platform / Updraft / Feather / Portal` 等（深空蓝 → 淡金地平线、三层斜向光束、太阳光晕、云海与远景浮岛）。
  - 编成 14 个敌人：史莱姆 ×2、蝙蝠 ×3、**风灵 `gale` ×5**、**雷云 `storm` ×3** + Boss 苍穹巨鹏。
- **新敌人**（`Enemy.js`）：
  - `gale`「风灵」（32×28，hp 2–3，掉落 3）：半空游走，玩家进入 `|dx| ≤ 330–340 且 |dy| < 250` 后蓄力 0.46s 射出**双发风刃**（`kind:'wind'`，偏移 ±0.1 rad），冷却 1.9–2.2s。
  - `storm`「雷云」（52×32，hp 3，掉落 3）：缓慢漂移，玩家进入 `|dx| ≤ 330–340 且 |dy| < 330` 后蓄力 0.62s 召唤**落雷**（`spawnSkyBolt`），冷却 2.7–2.9s；落雷预警 0.6s → 打击 0.22s，伤害区宽 34。
- **Boss「苍穹巨鹏」**（`type:'boss', variant:'sky'`，116×86，hp 36，竞技场 x∈[4520,5150]，掉落 18 金币）：
  - 唤醒：越过 x4470 → 血条「苍穹巨鹏 36 / 36」、toast「苍穹巨鹏苏醒了！看准前摇：俯冲 / 羽刃 / 飓风冲锋 / 雷击 / 旋风，趁硬直用尾击与火球反击！」。
  - 一阶段五招循环 `dive → plume → gust → bolt → cyclone`：俯冲（前摇 0.38s，跳起 `vy=-585`，落地硬直 0.72s）、羽刃（前摇 0.50s，5 发，间隔 0.11s，硬直 0.56s）、飓风冲锋（前摇 0.52s，365 px/s 最长 0.95s，停止后 `stun` 硬直 0.84s）、雷击（前摇 0.62s，玩家 + Boss±160 落雷）、旋风（前摇 0.60s，玩家 + Boss±180 旋风，grace 0.46s / 寿命 2.3s / vx ±88）。
  - 二阶段（hp ≤ 18）：循环 `dive → bolt → plume → cyclone → gust → bolt`，前摇/硬直缩短（俯冲硬直 0.5s），冲锋 425 px/s，羽刃 7 发，雷击追加玩家 ±95、旋风追加玩家 ±110；核心与羽翼电光转亮。
  - 击败：toast「苍穹巨鹏倒下了！风暴屏障解除，向右穿过天空圣境之门！」，回复 1 点生命，图鉴 `boss_sky`，风暴屏障解除、圣境之门开启。
- **开场动画**（`src/game/Cinematic.js` 新增，736 行；`Game.cinematic = {active,time,duration:34}`）：
  - 34 秒 8 阶段纯 Canvas 演出：远古尘埃（0–3.2s）→ 创世源核（3.2–6.8s）→ 四力环绕（6.8–10.2s）→ 四大生态（10.2–16.2s）→ 枯寂降临（16.2–20.0s）→ 镜头推向翡翠森林（20.0–23.0s）→ 豆豆诞生（23.0–27.2s）→ 奔向远方 + 标题（27.2–34.0s）。
  - `#overlay-cinematic`（标签 `OPENING · PRIMORDIA 初生纪元`、`#btn-cinematic-skip`「跳过动画 ▸」、提示、进度条）；支持点击遮罩 / `空格` / `Enter` / `Esc` 跳过；首次进入自动播放一次；跳过或播完都写 `openingSeen:true`；设置新增 `#btn-replay-cinematic`「重播开场动画」。
  - 不引入付费视频服务或外部素材，`menu` 状态叠加层，不新增核心状态。
- **世界观文档**：
  - `WORLD_BIBLE.md`（§0 一页纸 / 创世源核与四力 VERDANT · GLACIA · IGNIS · AETHER / 五时期 ERA I–V / 枯寂 THE WITHERING / 四大世界 + 终章预留 / 主角 THE LITTLE ONE 与五阶谱系 / 生物志 / 主线 / 结局与呼应 / 表达规范 / 术语表 / 扩展规则）。
  - `GAME_DESIGN_DOCUMENT.md`（定位 / 核心循环 / 成长 / 进化 / 四力共鸣 / WORLD ≠ LEVEL / 四关数据总览 / 敌人与 Boss / 收集 / 徽章 / 结算 / 开场动画时间轴 / 界面 / 技术护栏 / 测试验收 / 未来规划 / 风险）。
  - `docs/3.0/` 七份阶段报告；`docs/screenshots/3.0/` 19 张归档截图。
- **四力共鸣与谱系**（`Progression.js`）：
  - `RESONANCES` 4 项（`verdant` 翠绿 / `glacia` 霜寒 / `ignis` 炽焰 / `aether` 天风）与 `getResonanceState(save)`（通关对应世界点亮）；进化页 2×2 共鸣 chips，未点亮显示「通关××点亮」。
  - `EVOLUTION_LINEAGE` 5 阶：Stage 01 HATCHLING 初生 / 02 JUVENILE 幼年 / 03 ADOLESCENT 少年（ready），04 ADULT 成熟 / 05 LEGENDARY 传奇（planned「后续版本」）；当前阶 `is-current` 高亮并随进化仪式结束同步。
  - `ENEMY_CODEX` 加 `gale` 风灵、`storm` 雷云、`boss_sky` 苍穹巨鹏（共 11 条）；`BADGES` 加 `sky_clear` 苍穹征服者、`four_forces` 四力共鸣（共 9 枚）；收藏页统计扩为 5 项。
  - `REWARDS.clearBonus.sky = 120`、`parTime.sky = 300`；`WORLDS` 加 `sky`（ready，解锁条件「通关远古火山后解锁」）与 `genesis`（终章 wip）。
- **结算与解锁**：
  - 火山 → 天空：`nextLevelId('volcano')='sky'`、`nextUnlocked=true`，解锁文案「新关卡解锁 第四章「苍穹之境」已开放！」，「继续冒险」可见并进入天空。
  - 天空通关：标题「天空通关！」、`STAGE CLEAR`、描述含「四力重新相连，初生纪元的天空重现晴朗」；奖励 `clearBonus 120 + 星级×15 + 首通 30 + 金币`；解锁徽章 `sky_clear`、`four_forces`；`nextLevelId=null`、「继续冒险」隐藏；四章通关文案「四力重新连接，生命循环再次流动；终章「生命源境」将在后续大型更新开启」。
  - 四章全通后首页「开始冒险」停留在天空可重玩（风之羽重置 0/3）。
- **世界观融入界面**（`index.html` / `GameUI.js` / `style.css`）：
  - 首页：标题「DINO ADVENTURE 小恐龙的大冒险 · 初生纪元」、副标 `PRIMORDIA — A Tiny Dinosaur, A Big Adventure.`、版本徽章 `3.0 · PRIMORDIA`；四关入口改 2×2（新增 `#btn-level-sky`：未解锁 `未解锁 / LOCKED`、已解锁 `AETHER / NEW`、已通关「已通关」并隐藏 NEW）；冒险日志加「苍穹之境 最佳 … 分」。
  - 故事面板：标题「创世源核 · 四力与枯寂」，5 条章节条（第四章 ready，终章 `is-coming`「后续大型更新」）。
  - 世界地图 5 列：`forest / ice / volcano / sky / genesis`（终章 `is-wip`「开发中」）；关卡选择 5 张卡（`4-1 苍穹之境 第四章 · AETHERIA 特殊挑战 05:00 集齐 8 颗星星果实`、`5-1 生命源境 终章 · GENESIS SANCTUARY` 按钮禁用「开发中」+「终章 · 后续大型更新开放」）。
  - HUD：新增 `#hud-feather` 风之羽计数（`x/3`，集齐 `is-complete`）；Boss 战 `.hud-center.has-boss .boss-bar{margin-top:50px}` 避免血条与 HUD / 风之羽重叠。
  - 设置新增「重播开场动画」。
- **音频**（`AudioSystem.js`）：新增 `windShot` 风刃、`thunder` 落雷、`staticCharge` 蓄力电鸣、`whirlwind` 旋风、`windRoar` 巨鹏低吼；新增第 4 套关卡旋律 `sky`。
- **存档**（`SaveSystem.js`）：默认存档加 `levels.sky` 与 `openingSeen:false`；`run.levelId` 允许 `'sky'`；`run.feathers` clamp 0–3；旧档 `openingSeen` 按 `storySeen / best / completed / run / stats` 推导。
- **调试接口**：`debug.cinematic()`、`debug.startCinematic()` / `debug.skipCinematic()`；`snapshot()` 新增 `skyBolts / cyclones / updrafts / skyPlatforms / feathersOnMap / featherTotal / feathers / bossStun / bossWake… / barrierOpen` 等字段。
- **测试**：`tests/smoke.mjs` 291 → **332 项**：新增 8f 35 项（开场动画 8 + 天空关卡 24 + 续玩与容错 3）；8d 54 → 60（世界地图 5 节点、共鸣 chips、进化仪式动画、谱系高亮、旧档 `levels.sky` / `openingSeen`）；8e 口径更新为四章 / 天空解锁。

### Changed（变更）

- `package.json` / `package-lock.json` 版本号 `0.1.1` → `3.0.0`，描述改为 3.0 PRIMORDIA。
- `WORLDS.sky` 由 `wip` 改为 `ready`；新增 `WORLDS.genesis`（`status:'wip'`，`unlock:{type:'wip',text:'终章 · 后续大型更新开放'}`）。
- `currentAdventureLevel`：三章全通 → `sky`；四章全通仍停留 `sky` 以便重玩。
- `computeVictoryRewards` 支持 `sky`；四章全通 `nextUnlocked=false` 并展示四章通关文案与终章预告；`starsFor` / 奖励规则不变。
- `levels.forest / ice / volcano` 的手感、经济与数值**未改动**。
- 首页关卡入口由 3 列单行改为 2×2 网格；世界地图由 4 列改为 5 列。
- 帮助 / 说明与故事面板文案更新为四力、枯寂与苍穹之境口径。

### Fixed（修复）

- 首页新增第四关后布局溢出风险 → 四关 2×2 压缩布局 + 导航 6 项单行，桌面与 844×390 手机端均回到舞台内。
- 天空 Boss 战血条与 HUD 中央名牌重叠 → `.hud-center.has-boss .boss-bar{margin-top:50px}`，并新增「血条不覆盖风之羽毛 / 在舞台内」断言。
- 风之羽拾取提示与检查点提示互相覆盖（测试暴露）→ 拾取顺序与断言解耦（预先点亮检查点），toast 断言稳定。
- 结算面板未单列风之羽（测试口径修正）→ 以 `lastResult.feathers/featherTotal` 与 HUD 验证 3/3，不虚增 UI。
- 脏数据 / 未知关卡续玩容错测试被运行中游戏回写覆盖 → 改用独立上下文注入存档验证（同时验证了 `SaveSystem` 的清洗逻辑）。
- 2.2 碧焰弹粒子断言偶发失败 → 采样前等待 110ms 并调整阈值。

### Verified（验收）

- `npm run build` 通过：`dist/index.html` 26.25 kB（gzip 7.18 kB）、`dist/assets/index-CSKNPH-K.css` 55.21 kB（gzip 12.51 kB）、`dist/assets/index-DoKuyXsh.js` 329.37 kB（gzip 97.73 kB）。
- 本地 `npm run test:smoke`（生产构建预览）：**332 / 332 通过，失败 0**，连续两轮一致；0 未捕获异常 / 0 `console.error` / 0 资源加载失败；18 个测试页面全部识别游戏实例。
- 分节：1(25) 2(41) 3(9) 4(11) 5(20) 6(20) 7(7) 8(14) 8b(31) 8c(31) 8d(60) 8e(24) 8f(35) 9(4)。
- 截图人工审查：开场动画、天空开局、上升气流、风灵、雷云落雷、Boss 沉睡 / 唤醒 / 战斗 / 击败、天空结算、四章通关后首页、进化页共鸣、世界地图、故事面板、关卡选择、收藏、设置、手机横屏等 19 张（`docs/screenshots/3.0/`）。
- 部署：功能提交 `fad3ec7` 推送 `main`（经代理 HTTP/1.1），GitHub Actions `Deploy to GitHub Pages`（run `51348586023`）**completed / success**；线上 `index.html`、JS、CSS、favicon 均 200，sha256 与本地构建一致（`index-DoKuyXsh.js` / `index-CSKNPH-K.css` / `index.html` `538059647c702ae7…`）。
- 公网回归：`https://green-dino-dev.github.io/Dino-Adventure/` 真实浏览器全量回归 **332 / 332 通过**，失败 0（经本机代理 `DINO_PROXY`，18 个测试页面全部识别游戏实例，0 未捕获异常 / 0 `console.error` / 0 资源加载失败；详见 `docs/3.0/QA_REPORT.md` §7）。

### Known（已知非阻塞项）

- 终章「生命源境」GENESIS SANCTUARY 为设计预留与架构占位，不可游玩；界面如实标注「终章 · 后续大型更新开放」。
- 进化谱系 Stage 04 ADULT / Stage 05 LEGENDARY 仅命名与占位，标「后续版本」。
- 关卡类型（隐藏 / Boss Challenge / Time Trial / Collection Challenge / Secret Exploration）仅保留数据架构，无独立入口。
- 落地机关：冰洞与火山的落石 / 半融冰块状态仍未写入继续存档（2.2 遗留）；天空的云台 / 落雷 / 旋风为瞬时状态，不写入存档（符合设计）。
- 真机（iOS Safari / Android Chrome）未实测，仅 Edge headless 桌面 + 844×390 移动模拟；开场动画在低端手机上的帧率未量化。
- 极窄横屏（568×320）触控按钮实际尺寸 < 48px（2.0 遗留）。
- 本机访问 `github.com` / `github.io` 间歇性 TLS 重置或 502（push 与线上请求需重试），属环境问题。

---

## [Unreleased · 2.2 远古火山] - 2026-12-23

在完整保留 2.1 全部内容的前提下，2.2 完成第三章「远古火山」与终章 Boss「熔岩巨龙」，把主线三章闭环：新增 3 区域火山关卡（熔岩池 / 地脉喷口 / 落石 / 熔岩巨石）、13 只小怪（新敌人「余烬火灵」「熔岩甲虫」）、五招循环的双阶段熔岩巨龙；全面强化打击感（甩尾弧光 + 冲击波 + 卡肉、冲刺冲撞、进化吐息三档特效）；新增首次开场的故事简介与重播入口。

### Added（新增）

- **第三章「远古火山」**（`src/game/levels/VolcanoLevel.js` 新增，`Levels.js` 注册 `volcano`）：
  - 世界宽 6200，3 区域：熔岩边境（0–1720）/ 炽焰裂谷（1720–3800）/ 火山口王座（3800–6200）；4 段地面、3 处熔岩池（x1560/2580/3640）、4 处地刺、9 个地脉喷口（周期 2.8–3.8s，泛红预警 → 喷出最高 128px 火柱）、2 块往返熔岩巨石、9 处落石（进入正下方 46px 触发，预警 0.42s 后坠落）、4 个检查点（120/1770/3860/4950）、隐藏宝箱（x1385）、8 颗星星果实、熔岩屏障（x5040）、熔心之门（x6020，触发 x6064）、`bossTriggerX=4290`、`music:'volcano'`、`parTime:240`。
  - 主题绘制：`drawVolcanoBackdrop / Terrain / Foreground / Atmosphere / Checkpoint / Gate / Barrier / MagmaBoulder / LavaOrb`（夜空到炽红地平线、火山灰云带、熔岩液面脉动、前景火星与暖色光晕）。
- **新敌人**（`Enemy.js`）：
  - `ember`「余烬火灵」（30×32，hp 2–3）：半空游走，玩家进入射程 340–350 且高度差 <230 时蓄力 0.5s 吐出追踪熔岩弹（冷却 2.0–2.3s，受击可打断蓄力）。
  - `magma`「熔岩甲虫」（38×30，hp 3）：地面巡逻 76–82，发现 240px 内同层玩家 → 前摇 0.36s → 以 2.5× 速度冲锋 0.85s → 硬直 0.55s；受击打断蓄力/冲锋进入 0.32s 硬直。
  - 火山编成共 13 小怪（3 史莱姆 + 3 蝙蝠 + 4 余烬火灵 + 3 熔岩甲虫）+ 1 Boss。
- **终章 Boss「熔岩巨龙」**（`type:'boss', variant:'lava'`，108×92，hp 34，场地 x∈[4240,4800]，x>4290 唤醒）：
  - 一阶段五招循环 `slam → breath → charge → volley → eruption`：跳砸（前摇 0.40s / 后摇 0.68s）、烈焰吐息（前摇 0.56s，正面 200×64 火柱持续 0.82s，每帧命中扣 1 血）、冲锋（前摇 0.56s，350px/s 最长 0.95s，撞墙震屏 8）、熔岩弹幕（前摇 0.52s，扇形 5 发熔岩弹，间隔 0.12s）、地脉喷发（前摇 0.64s，玩家脚下 + Boss 两侧 ±170 生成喷发柱，预警 0.82s → 喷发 0.52s，44×140 判定）。
  - 二阶段（hp ≤ 17，`phase2`）：循环变为 `slam → eruption → breath → volley → charge → eruption`；前摇缩短至 0.30–0.50s，后摇缩短约 20–30%，冲锋 410px/s，弹幕 7 发，地脉喷发追加玩家 ±120 两处（最多 5 处）；核心与焰纹转亮。
  - 每招前摇均有飘字预警（跳砸！/ 烈焰吐息！/ 冲锋！/ 熔岩弹幕！/ 地脉喷发！）与专属音效；击败后熔岩屏障与熔心之门开启，图鉴收录 `boss_lava`。
- **打击感优化**（`Game.js` / `Renderer.js`）：
  - 甩尾近战：新增新月形双层尾击弧光 `meleeSlashes`（半径 22→72 扩散，0.24s，前缘火花）与起手气流；命中非 Boss 卡肉 0.065s（Boss 0.03s）、震屏 5.5（Boss 6.5）、贴地冲击波 `shockwaves`（普通 40 / Boss 62 半径）、12 颗星火、加大伤害飘字。
  - 冲刺冲撞：`_updateDashHit` 冲刺途中撞击敌人造成 2 点伤害与击退（每次冲刺每敌一次），卡肉 0.07s、橙色冲击波 `#ffb347`、橙色粒子、`crash` 音效；起步新增脚下冲击环与前冲尘浪。
  - 进化吐息三档：`Projectile` 新增样式表 `fire / teal / frost`——Lv.1 火球（scale 1.0，拖尾 4，火星 3，嘴边 5 粒）→ Lv.2 碧焰弹（1.16，青绿外焰 + 金心，拖尾 5，火星 4，嘴边 8 粒 + 枪口爆散）→ Lv.3 霜焰弹（1.24，冰蓝外焰 + 金心，拖尾 6，火星 5，嘴边 11 粒 + 更大爆散）；Lv.2/3 命中额外附加小型冲击环与 14 颗粒子。
  - Lv.3 霜焰龙视觉保持 2.1 第二版（无晶冠），补全霜焰尾（冰蓝外焰 + 金色焰心）与冰蓝翼膜金翼骨。
- **开场故事简介**（`index.html` `#overlay-story` + `GameUI`）：
  - 首次点「开始冒险」弹出「星辉纪元 · 龙之传承」：星辉核心（森 / 霜 / 炎）、三只守护巨兽、豆豆的成长（甩尾 / 冲刺 / 吐息 → 滑翔 → 护盾 → 霜焰龙）、踏入远古火山挑战熔岩巨龙；三章章节条；「开始冒险」直接进入当前目标关卡，「跳过」留在首页；首页新增「故事」按钮（`#btn-story`）可重播，`Esc` 关闭，已读不再弹出。
- **首页**：版本徽章 `2.2 · EMBER VOLCANO`；新增第三关卡入口 `#btn-level-volcano`（未解锁「未解锁 / EMBER」、已通关「已通关」+ 隐藏 NEW）；关卡选择改为三列单行网格，导航 6 项单行显示。
- **结算与收藏**：火山通关标题「火山通关！」/ kicker `STAGE CLEAR` /「本关得分」；三章通关解锁文案「三章通关 · 微光森林 · 冰雪洞穴 · 远古火山」；新增奖励 `clearBonus.volcano = 90`、`parTime.volcano = 240`；新增徽章 `volcano_clear`「熔心征服者」（共 7 枚）；图鉴新增 `ember / magma / boss_lava`（共 8 条）。
- **音频**（`AudioSystem.js`）：`volcano` 模式背景旋律（D 小调）与低音；新增 `dragonRoar`（苏醒 / 喷发低吼）、`lavaShot`（熔岩弹）、`lavaErupt`（喷口 / 喷发）、`crash`（冲刺撞击 / 重击）。
- **存档**：`LEVEL_RECORD_IDS` 加 `volcano`；默认存档新增 `levels.volcano` 与 `storySeen:false`；`sanitizeRun` 接受 `levelId:'volcano'`；同一 `dino-adventure-save-v1` 键，旧档自动补默认值。
- **调试接口**：`debug.clearInvuln()`；`snapshot()` 新增 `projectileStyles`、`enemyProjectileKinds`。
- **文档 / 截图**：`docs/2.2/` 7 份文档；归档截图 `docs/screenshots/2.2/`（15 张）。
- **测试**：`tests/smoke.mjs` 总断言 **291 项**：新增 8e（24 项：火山开局 / 敌人编成 / HUD / 甩尾打击感 / 冲刺冲撞 / Lv.3 与 Lv.2 吐息样式 / 落石 / 火灵熔岩弹 / 喷口 / 熔岩池 / 甲虫冲锋 / Boss 沉睡与唤醒 / 五招与招式效果 / 二阶段 / 击败 / 结算 / 奖励 / 徽章 / 持久化 / 首页 / 重玩）；8d 扩至 54 项（故事简介、第三关卡入口、解锁链、收藏 7+8）；8c 与旧节改写为 2.2 口径。

### Changed（变更）

- `WORLDS.volcano` 由 `wip` 改为 `ready`（`levelId:'volcano'`，解锁条件「通关冰雪洞穴后解锁」）；`currentAdventureLevel` 三章全部通关后停留在 `volcano` 以便重玩；`nextLevelId('ice') → 'volcano'`、`nextLevelId('volcano') → null`；`unlockedLevelIds` 返回三章。
- `computeVictoryRewards` 支持 `volcano`，三章通关时 `nextUnlocked = false` 并展示「三章通关」。
- `onFireBreath` 由固定火球改为按 `mods.evo` 选择 `fire / teal / frost` 样式；`Projectile` 构造参数 `true/false` 仍兼容映射到 `frost/fire`。
- 首页「开始冒险」首次改为打开故事弹层而不是直接开局；已读（`storySeen`）后恢复直接进入当前目标关卡。
- 帮助页冲刺 / 甩尾 / 吐息 / 提示条目更新为 2.2 描述（冲撞、冲击波、吐息三档、火山机关与熔岩巨龙五招）。
- 首页截图与版本信息更新为 2.2。

### Fixed（修复）

- 首页新增入口后面板溢出（关卡选择换行、导航 6 项折行）→ 三列关卡网格 + 6 导航单行 CSS；桌面与手机均回到舞台内。
- 故事弹层「跳过」误直接开局 → 拆分为 `_finishStory(startGame)`：跳过留在首页并记录 `storySeen`，仅「开始冒险」进入关卡。
- 火山 HUD 区域名牌不显示关卡前缀 → `levelPrefix` 扩展到 `volcano`。
- 旧测试中熔岩池 toast 断言不成立（实际为飘字「熔岩烫伤！」）→ 改为断言扣血与弹回岸边。
- 二阶段门槛断言在 hp=18 时误判（条件为 `hp ≤ maxHp/2`）→ 用例改为压到 17。
- 8e 吐息命中用例偶发失败（被吐息前摇动作 / 接触 / 无敌干扰）→ 固定顺序「传送 → 重置生命 → 清除无敌」并对每轮重置生命。
- 8e 甩尾卡肉采样偶发为 0（hitStop 仅 1–2 帧，rAF 轮询与按键/evaluate 竞态）→ 页面内钩住 `hitStop` 赋值并先等待安装完成。
- 8e 五招断言要求 5 个前摇键过严（吐息首轮可能直接进入执行帧）→ 改为要求 slam/charge/volley/eruption 四个前摇键 + 吐息已实测命中 + jump/slam 均出现。
- 4 节存档偶发 hp 3（第 3 节结束位置紧邻尖刺）→ 第 4 节开头传送到安全点 x5420。
- 暂停面板「重新开始」断言偶发超时（机器负载）→ 记录重置瞬间时间并校验其后 300ms 增量。

### Verified（验收）

- `npm run build` 通过：`dist/index.html` 23.75 kB（gzip 6.31 kB）、`dist/assets/index-p6eIhdUB.css` 47.64 kB（gzip 10.93 kB）、`dist/assets/index-C_gLR7g2.js` 256.60 kB（gzip 77.54 kB）。
- 本地 `npm run test:smoke`（生产构建预览）：**291 / 291 通过，失败 0**，连续三轮一致；0 未捕获异常 / 0 `console.error` / 0 资源加载失败；13 个页面全部识别游戏实例。
- 分节：1(25) 2(41) 3(9) 4(11) 5(20) 6(20) 7(7) 8(14) 8b(31) 8c(31) 8d(54) 8e(24) 9(4)。
- 截图人工审查：火山开局、甩尾弧光、冲刺冲撞、霜焰弹 / 碧焰弹、Boss 沉睡 / 唤醒 / 吐息 / 地脉喷发 / 击败、余烬火球、熔岩池、火山结算、三章通关后首页、故事简介等 15 张关键截图。
- 部署：功能提交 `839a6e4` 推送 `main`（经代理 HTTP/1.1），GitHub Actions `Deploy to GitHub Pages`（run `51319407190`）**completed / success**；线上 `index.html` / JS / CSS / favicon 均 200，sha256 与本地构建一致（`index-C_gLR7g2.js` / `index-p6eIhdUB.css`）。
- 公网回归：`https://green-dino-dev.github.io/Dino-Adventure/` 真实浏览器全量回归 **291 / 291 通过**，失败 0（经本机代理；前两次分别因测试夹具在受限文档访问 `localStorage`、网络重试导致旧请求 `ERR_ABORTED` 各触发 1 条夹具噪声，修复夹具后通过；详见 `docs/2.2/QA_REPORT.md` §7）。

### Known（已知非阻塞项）

- 第四章「天空遗迹」及天空守卫 Boss 未实现，世界地图与关卡选择如实标注「开发中」。
- 冰洞与火山的落石 / 半融冰块状态未写入继续存档（仅检查点、击败敌人、果实、金币持久化）。
- 真机（iOS Safari / Android Chrome）未实测，仅 Edge headless 桌面 + 844×390 移动模拟。
- 极窄横屏（568×320）触控按钮实际尺寸 <48px（2.0 遗留）。
- 本机访问 `github.com` / `github.io` 间歇性 TLS 重置（push 与线上请求需重试），属环境问题。

---

## [Unreleased · 2.1 连续冒险与恐龙进化] - 2026-12-23

在完整保留 2.0 全部可玩内容的前提下，2.1 把「单关挑战」升级为「连续冒险」：四世界路线（两章可玩 + 两章如实标记开发中）、顺序解锁、金币钱包与成长系统、恐龙三阶段进化（外观 + 能力 + 世界交互）、第二章 Boss「冰霜巨兽」、以及世界地图 / 关卡选择 / 进化 / 收藏四页冒险手册。功能提交 `8b406e5`。

### Added（新增）

- **成长系统数据层** `src/game/Progression.js`（新增，纯数据 + 纯函数，不依赖 DOM/Canvas）：
  - `WORLDS` 四世界（微光森林 / 冰雪洞穴 `ready`，远古火山 / 天空遗迹 `wip` 并注明解锁条件与后续 Boss）、`getWorldDef / getWorldByLevel`。
  - 进度：`isLevelCleared / getLevelStars / getBestRecord / isWorldUnlocked / isLevelUnlocked / currentAdventureLevel / nextLevelId / unlockedLevelIds`。顺序解锁：冰洞需通关森林（兼容 2.0 旧档曾游玩/通关冰洞）；`currentAdventureLevel` 未通森林→森林，否则→冰洞。
  - 进化：`MAX_EVO=3`、`EVOLUTIONS`（Lv1 幼龙豆豆 / Lv2 翼影龙 120 金币·需通关森林·解锁滑翔 / Lv3 霜焰龙 300 金币·需通关冰洞·解锁能量护盾）、`getEvolution / getNextEvolution / evolveDino`。
  - 技能：`SKILLS`（二段跳 / 冲刺 / 火焰吐息 / 滑翔 / 能量护盾）、`isSkillUnlocked`。
  - 升级：`UPGRADES`（生命强化 60/120 最大生命 5→7；冲刺精通 50/100 冷却 ×0.82/级；吐息强化 50/100 伤害 +1/级）、`getUpgradeLevel / getUpgradeCost / buyUpgrade`。
  - 能力推导：`getPlayerMods(save)` → `{evo, maxHp, dashCooldown, fireDamage, glide, shield, shieldCooldown:12, shieldDuration:3}`。
  - 星级与奖励：`starsFor / starBreakdown`（通关 1 星 + 集齐 8 果实 1 星 + 限时 1 星）、`REWARDS`（通关森林 40 / 冰洞 60、星级 15/星、首通 30、parTime 120/180）、`computeVictoryRewards(save, result)` 纯函数返回星级、分项、合计、新徽章、下一关与是否解锁。
  - 收集：`ENEMY_CODEX`（5 条，含「冰霜巨兽：跳砸、冲锋与扇形冰晶弹幕」）、`BADGES`（初次通关 / 果实猎人 / 毫发无伤 / 极速探险家 / 巨兽克星 / 双界旅人）、`hasBadge / hasCodexEntry`。
- **首页（Start Screen）**：中央像素恐龙随 `save.evo` 呈现三种形态；新增成长条（`#menu-wallet` 金币、`#menu-evo-name` 形态名、`#menu-evo-lv` 等级、`#menu-evo-dot` 进度点）；新增「世界地图」「关卡选择」入口；冰洞未解锁显示锁标 + `LOCKED`，已通关显示「已通关」；冒险日志同时展示两章最佳纪录。
- **冒险手册**（`#overlay-adventure`，4 个 tab，事件委托交互）：
  - 世界地图：4 个世界节点与路线，状态区分当前目标 / 已通关（含最佳分）/ 未解锁（解锁条件文案）/ 开发中；点击未解锁或开发中仅提示。
  - 关卡选择：4 张关卡卡（编号、名称、通关状态、3 星槽、最高成绩、特殊挑战、按钮「开始挑战 / 重玩本关 / 未解锁 / 开发中」）。
  - 进化：`#evo-preview` 实时动画预览、形态名与描述、5 张技能卡（已解锁 / 待解锁）、3 列金币升级卡（等级、当前效果、价格、满级/金币不足禁用）、`.btn-evolve`（含目标形态、价格与 `evo-req` 条件提示）。
  - 收藏：6 张徽章卡 + 5 张图鉴卡，未获得置灰并显示进度（0/6、0/5）。
- **连续冒险结算**：通关结算新增星级 `#result-stars`、奖励明细 `.score-reward`（拾取金币 / 通关奖励 / 星级奖励 / 首通奖励 / 合计）、新解锁内容 `#result-unlock`（下一关解锁、徽章、图鉴）；新增「继续冒险」`#btn-result-next`（`game.startLevelFromResult` 进入下一关）；失败结算展示「金币已存入钱包」。
- **第二章 Boss「冰霜巨兽」**（`Enemy` `type:'boss', variant:'frost'`，hp 24，w92×h84，战场 x∈[4390,4750]）：
  - 唤醒：取得冰晶钥匙后结界仍关闭，玩家踏入 x>4400 才唤醒（休眠期不受伤、不接触伤害）。
  - 三招循环 `slam → charge → volley`：跳砸（前摇 0.36s，跃起追踪落点，落地硬直 0.78s / 二阶段 0.58s）、冲锋（前摇 0.55s，315→365 px/s 冲刺 0.92s，硬直 0.88s / 0.62s）、扇形冰晶弹幕（前摇 0.50s，3→5 发，间隔 0.14s，角度偏移 ×0.23，硬直 0.62s / 0.42s）；`phase2`（hp ≤ 12）同时缩短待机（1.0→0.7s）并让眼睛 `#b6f6ff→#ff8a5c`、核心 `#9beaff→#ff9a5c` 变色。
  - 受击闪白、落地震屏与冰尘、专属音效回调与浮字预警（跳砸 / 冲锋 / 冰晶弹幕 / 硬直）。
  - 击败后 `barrier.open = true; gate.open = true`，HUD Boss 血条显示名称「冰霜巨兽」与数值。
- **技能与进化实装**：
  - 滑翔（Lv2）：空中按住跳跃 → `vy = min(vy, 105)`、水平速度向 `facing×runSpeed×0.92` 靠拢，翼膜展开；松开/落地结束。
  - 能量护盾（Lv3）：`L` 键或触屏 `#skill-shield` 启动，持续 3s、冷却 12s；`damagePlayer` 中吸收一次伤害并给予 0.75s 无敌，不扣血、不计 `damageTaken`；角色周围显示六边形光罩与 `shieldFlash` 爆闪；HUD 显示「就绪 / 展开 / 倒计时」。
  - 进化外观：Lv2 羽青体色 `#4fd39a` + 青蓝背刺 `#7fe3ff` + 翼膜；Lv3 霜青体色 `#3fb7c9` + 金色背刺 `#ffd166` + 晶冠。
  - 升级在关卡内真实生效：`mods.maxHp / dashCooldown / fireDamage` 被 `Game` 与 `Projectile` 读取；`Game.refreshMods()` 让菜单状态进化/升级后立即同步能力。
- **存档扩展（仍为 `dino-adventure-save-v1` / `version: 1`）**：新增 `levels.forest/ice.{cleared,best,stars}`、`wallet`、`evo`（1–3）、`upgrades.{vitality,dash,breath}`、`collection.{badges,enemies}`；`run` 新增 `maxHp`（5–7）、`damageTaken`；`bossHp` 清洗上限 40；旧档（仅 `best`）自动迁移为森林已通关 + 至少 1 星，其余取默认值（`wallet 0`、`evo 1`）。
- **调试接口**：`window.__DINO__.debug.hurtEnemy(id, amount=99)`（仅非 Boss，走正常受击路径）；`snapshot()` 扩展 `wallet / evo / mods / upgrades / badges / codex / damageTaken / bossVariant / bossAttack / bossTelegraph / bossStunned / shieldTimer / shieldCooldown / gliding / saveLevels / lastResult / player.stretch / player.squash` 与敌人 `variant / state / attack / telegraph / stunned / phase2`。
- **文档**：`docs/2.1/DESIGN_RESEARCH.md`、`PROJECT_AUDIT.md`、`ART_DIRECTION.md`、`GAME_DESIGN.md`、`TECHNICAL_PLAN.md`、`QA_REPORT.md`；关键截图归档 `docs/screenshots/2.1/`（21 张）。
- **测试**：`tests/smoke.mjs` 8c 改写为 31 项 + 新增 8d 49 项，总 **262 项**；1–8b 的 182 项原样保留。

### Changed（变更）

- 冰洞由「首页可直接进入」改为「通关第一章后解锁」；`Game.newGame` 校验 `isLevelUnlocked`，未解锁不进入关卡并由 UI 提示。
- 首页「冒险日志」由单条森林最佳改为同时展示已通关章节的最佳分。
- 通关结算与 `save.best` 逻辑统一到 `computeVictoryRewards` + 每章独立 `levels[id].{best,stars}`：各章最佳互不覆盖。
- 失败结算：本局拾取金币计入钱包（`_handleDeath`），不再「白捡」；`lastResult.walletGained` 记录入账额。
- 冰洞 `frost_2` 站位由原位置调整到 x3690（射程 360），避免与冰柱平台教学段落重叠。
- 冰洞 Boss 战流程调整：取钥匙后 HUD 钥匙 1/1 但结界保持关闭，需唤醒并击败冰霜巨兽后开门。
- HUD 触屏技能键在护盾解锁后新增 `#skill-shield`（其余 6 个触控键布局不变）。

### Fixed（修复）

- 菜单状态进化/升级后 `game.mods` 未刷新 → 新增 `Game.refreshMods()` 并在 `GameUI._handleAdventureAction` 的 `evolve / upgrade` 分支调用。
- `.hud { pointer-events: none }` 导致触屏无法点按护盾条 → `.skill-shield` 显式 `pointer-events: auto; touch-action: manipulation; -webkit-tap-highlight-color: transparent; user-select: none`。
- 进化页在 356px 高的 `#adv-body` 内右侧第 3 张升级卡与左列能力统计被裁切 → 压缩左列间距/字号并改三列升级卡（实测 `scrollHeight` 346/350 ≤ 356）。
- 首页冰洞副标题「未解锁」与锁标 `#ice-lock-tag` 文案重复 → 副标题改为 `LOCKED`。
- 8c 偶发 `hp=4`：测试顺序改为 `hurtEnemy('frost_2') → tp → setHp(5)`；起跳拉伸 / 落地挤压断言改为页面内 rAF 采样峰值；Boss 三招观察窗口放宽至 10s。

### Verified（验收）

- `npm run build` 通过：`dist/index.html` 20.87 kB（gzip 5.34 kB）、`dist/assets/index-CSuQzazd.css` 45.81 kB（gzip 10.57 kB）、`dist/assets/index-C3A8-Dyf.js` 201.33 kB（gzip 62.68 kB）。
- `npm run test:smoke`（本地生产构建预览 `http://127.0.0.1:4173/`）：**262 / 262 通过，失败 0**；0 未捕获异常 / 0 `console.error` / 0 资源加载失败；11 个测试页面全部识别游戏实例。
- 截图人工审查：21 张关键截图（首页、世界地图、关卡选择、进化 Lv1/Lv2/Lv3、升级、收藏、帮助、森林结算、失败结算、冰洞 Boss、护盾、手机横屏 ×5）逐张查看，布局完整。
- 部署：提交 `8b406e5` 推送 `main`，GitHub Actions `Deploy to GitHub Pages`（run `51281726761`）**success**；线上 JS/CSS 哈希与本地构建一致（`index-C3A8-Dyf.js` / `index-CSuQzazd.css`）。
- 公网回归：`https://green-dino-dev.github.io/Dino-Adventure/` 真实浏览器全量回归 **262 / 262 通过**，失败 0（经本机代理访问；详见 `docs/2.1/QA_REPORT.md` §7）。

### Known（已知非阻塞项）

- 第三章「远古火山」、第四章「天空遗迹」及熔岩巨龙 / 天空守卫 Boss 未实现，世界地图与关卡选择标注「开发中」。
- 未实现的技能：Damage Reduction、Recovery、Shockwave、Environmental Interaction；技能暂无独立升级树。
- 敌人类型仅新增远程型「冰霜哨兵」；跳跃型 / 防御型 / 追踪型 / 特殊机制型敌人未实现。
- 冰洞续关时冰柱恢复悬挂、半融冰块耐久恢复为 2（仅融尽冰块与已取钥匙持久化）。
- 极窄横屏（如 568×320）触控按钮显示尺寸低于 48px（2.0 既有已知限制）。
- 真机（iOS Safari / Android Chrome）未测，移动端验证为桌面 Edge headless 设备模拟（844×390, isMobile, hasTouch, DPR 2）。
- 本轮实际 Token / 积分消耗：运行环境未提供用量统计，**未知**（未估算、未编造）。

## [Unreleased · 2.0 Balanced MVP] - 2026-12-23

平衡策略下的 2.0 第二阶段：在保留全部 182 项基线的同时，完成一轮核心体验升级与一个真正不同玩法的新关卡原型「冰雪洞穴」。已合并到 `main` 并部署到 GitHub Pages（提交 `e12160c`）。

### Added（新增）

- **关卡注册表** `src/game/levels/Levels.js`：`LEVEL_IDS`（`forest`、`ice`）、`listLevels()`、`getLevelDef(id)`；`Game` 持有 `levelId / levelDef / worldWidth`，`camera.bounds` 随关卡切换。
- **新关卡「冰雪洞穴」** `src/game/levels/IceCaveLevel.js`（世界宽 5240，独立场景/地形/前景程序绘制与区域音轨）：
  - **冰面低摩擦滑行**：`solid.ice` / `platform.ice` + 关卡方法 `isIceAt(dino)`；`PLAYER.iceAccel` / `PLAYER.iceFriction` 控制冰上加减速，松键后继续滑行。
  - **冰柱 7 根**：靠近 46px 触发 → 抖动预警 0.42s → 加速坠落；可用平台/冰块顶面或地面接住，落入深坑则直接消失；下落命中玩家扣 1 血。
  - **可融化冰块 3 块**：`breakable` 实体，吐息命中每次 -1 耐久（2 次融化），归零后从 `solids` 移除并将 id 写入 `collectedIds`，支持存档恢复。
  - **冰晶钥匙 → 晶柱结界 → 霜之门**：拾取冰晶钥匙后 `barrier.open` / `gate.open` 同时开启；未取得前结界阻挡并给出提示；穿过霜之门以 `victory` 通关。
  - **新敌人「冰霜哨兵」**（`frost`，2 名）：固定站位远程敌人，进入射程后蓄力 0.42s（可读警示）再发射追踪冰晶弹；冰晶弹击地形/玩家消失，伤害来源 `iceshard`，命中击退。
  - **滚动雪球**：冰洞专属雪球美术（`drawSnowball`），替代森林荆棘球绘制。
  - **三段节奏**：霜语冰原（适应滑行）→ 冰柱回廊（冰柱 + 冰块 + 哨兵）→ 晶柱圣殿（钥匙、结界、霜之门）。
- **体验手感升级（两个关卡通用）**：起跳纵向拉伸、落地横向挤压（`landSquash / jumpStretch`）、落地尘土随冲击增加（冰面改为冰屑）、奔跑/滑行脚步粒子、近战命中非 Boss 敌人 45ms 顿帧（`hitStop`，不吞输入）。
- **界面与入口**：首页「关卡选择」按钮（微光森林 / 冰雪洞穴 `NEW`）；冰洞 HUD 区域名与冰晶钥匙计数、结算界面「洞穴通关！/ STAGE CLEAR / 本关得分」；冰洞专属小调 BGM 与 `iceShard()` / `iceMelt()` 音效。
- **存档兼容**：仍为 `version: 1` 与 `dino-adventure-save-v1`；新增 `save.levels.ice.{cleared,best}`，`run` 增加 `levelId / crystals`；冰洞通关只写 `save.levels.ice.best`，不覆盖森林 `save.best`；旧存档自动补齐默认值。
- **测试**：`tests/smoke.mjs` 新增 8c 节 28 项断言（总 210 项），原 182 项一字未删、判据未放宽。

### Fixed（修复）

- 冰块融化判定与冰块数据字段不一致（`kind:'block'` vs 判定 `kind==='ice'`）导致吐息无法融冰、快照中冰块列表为空 → 统一按 `breakable` 判定。
- HUD 区域名牌「冰雪洞穴 · XXX」在桌面与手机横屏会遮挡计时器 / 音效按钮 → 桌面整体右移，触屏隐藏关卡前缀，窄屏横屏靠右对齐。
- 首页同时存在森林最佳与冰洞最佳时面板溢出舞台底部 → 压缩菜单纵向占用，双纪录完整可见。
- 触控按钮配色被新增覆盖规则统一成墨绿（跳跃键文字对比度不足）→ 移除覆盖，恢复黄/绿/蓝/橙分色。
- 冰洞已通关后仍显示 `NEW` 徽标、副标题 `NEW · FROST` 重复 → 通关后隐藏徽标，副标题改 `FROST`。
- 冰洞冰晶钥匙与星星果实坐标重叠 → 果实移至 (4115, 178)。
- 存档清洗 `levels.ice.cleared` 使用 `Boolean()` 会把字符串 `"false"` 判为已通关 → 改为严格 `=== true`。
- 冰柱落点只按地面判定，会穿过平台或在深坑上方半空碎裂 → 按正下方地面 / 平台 / 冰块顶面取最近落点。

### Verified（验收）

- `npm run build` 通过：`dist/index.html` 16.9 kB、CSS 28.0 kB、JS 160.0 kB（gzip 49.4 kB）。
- `npm run test:smoke`（生产构建预览 `http://127.0.0.1:4173/`）：**210 / 210 通过**，0 未捕获异常 / 0 `console.error` / 0 资源加载失败。
- 部署：合并到 `main` 推送（`b55b998..e12160c`），GitHub Pages 工作流成功；公网地址 `https://green-dino-dev.github.io/Dino-Adventure/` 回归 **210 / 210 通过**，线上 JS 哈希与本地构建一致（`index-lnZ9773K.js`）。
- 独立 QA（只读，不写代码）复核：构建与 210 项冒烟通过，另做 50 余项独立探测（冰洞死亡重开重置、刷新继续恢复、暂停/胜利冻结、v1 旧档升级、损坏档、800×500 与 844×390 布局、触控命中）全部符合预期；提出的问题已按上文「Fixed」修复并复测。

### Known（已知非阻塞项）

- 冰洞继续游戏时冰柱恢复为悬挂、半融冰块耐久恢复为 2（仅融尽的冰块与已取冰晶持久化）。
- 冰块高 50px，二段跳可直接越过，「挡路」强度偏软，后续可配合地形加高。
- 极窄横屏（如 568×320）下舞台整体缩放后触控按钮实际显示尺寸会低于 48px（与旧版一致的限制）。
- 本轮实际 Token 消耗：运行环境未提供用量统计，**未知**（未估算、未编造）。

## [Unreleased · 2.0 第一阶段] - 2026-12-22

Dino Adventure 2.0 开发第一阶段：项目检查与移动端横屏适配修复。

### Fixed（修复）

- **手机横屏后无法正常进入游戏**：原实现只有一个 `@media (orientation: portrait) and (pointer: coarse)` 规则控制旋转提示，且舞台缩放只读取一次 `visualViewport`。当浏览器旋转后 `visualViewport` 仍返回旧尺寸（部分 Android 浏览器）时，提示已隐藏但舞台仍停留在竖屏的小尺寸（实测 844×390 窗口下只有 380×214）；若 CSS 方向媒体查询未刷新或系统开启方向锁定，玩家会一直卡在「请横屏游玩」遮罩。
  - 新增 `src/ui/ViewportManager.js`：综合 `visualViewport`、`innerWidth/innerHeight`、文档客户区与 Screen Orientation API / `window.orientation` 计算实际可见视口；方向冲突时用屏幕方向裁决，无信号时回退窗口尺寸；双指缩放（`scale > 1.05`）时按窗口尺寸布局。
  - 旋转提示改为由 JS 根据实际视口方向切换 `.is-visible`（`display:flex`），不再依赖 CSS 方向媒体查询；同时监听 `resize`、`orientationchange`、`visualViewport.resize/scroll`、`screen.orientation.change`、`pageshow`、`focus`、`visibilitychange` 与方向媒体查询变化，旋转后按 `[0, 80, 240, 560]ms` 多次延迟重算。
  - 遮罩新增「仍然竖屏继续」按钮；接近正方形（高宽差 ≤ 24px）或尺寸不可用时默认不显示遮罩（fail-open），不会被遮罩永久困住。
  - 游玩中转为竖屏时自动暂停并保留进行中存档，转回横屏后停留在暂停面板，点「继续游戏」恢复。
- **地址栏 / 底部导航栏与安全区**：`#viewport` 宽高与偏移由实际可见视口（CSS 变量 `--app-w/h/x/y`）驱动，舞台缩放与位置按安全区计算（`env(safe-area-inset-*)` 探针）；`#viewport` 增加 `touch-action: none`，避免页面滚动/缩放手势干扰游戏。
- **桌面端回归**：桌面端不进入触屏模式、不显示旋转遮罩（包括竖长窗口）；原有 1280×720、800×500 适配不变。

### Added（新增）

- `window.__DINO__.debug.viewport()` 返回当前视口状态（宽高、来源、方向、安全区、缩放、是否显示遮罩）；`window.__DINO__.debug.measureViewport(sample)` 暴露纯函数视口解析供测试各种过期/缺失/冲突输入。
- `tests/smoke.mjs` 新增 **31 项**断言（8b 节）：竖屏打开、手动竖屏继续、旋转到横屏自动隐藏遮罩、横屏刷新、横屏重新进入游戏与触控按钮尺寸、游戏中切回竖屏自动暂停、转回横屏继续、近正方形 fail-open、`pageshow` 前台重算、地址栏压缩可见视口、6 组视口解析纯函数用例、运行时 `visualViewport` 过期模拟、桌面竖长窗口回归；原有 151 项全部保留。

### Verified（验收）

- `npm run build` 通过；`npm run test:smoke` 在本地生产构建预览与开发服务器上均 **182 / 182 通过**（0 未捕获异常 / 0 `console.error` / 0 资源加载失败）。
- 推送 `main` 后 GitHub Pages 工作流（run `51099446739`）成功，在公网地址 <https://green-dino-dev.github.io/Dino-Adventure/> 执行完整回归 **182 / 182 通过**（首页导航因本机热点连接重置自动重试 1 次后成功）。
- 诊断复现脚本确认：修复前在 `visualViewport` 过期场景横屏舞台仅 380×214，修复后为 676×380。

## [0.1.1] - 2026-12-22

正式上线：推送到 GitHub 并部署到 GitHub Pages。

### Added（新增）

- **公开仓库与在线地址**：<https://github.com/green-dino-dev/Dino-Adventure>（Public，`main`）与 **<https://green-dino-dev.github.io/Dino-Adventure/>**。
- **GitHub Pages 工作流** `.github/workflows/deploy-pages.yml`：push 到 `main` 或手动 `workflow_dispatch` 时，Node 22 下执行 `npm ci && npm run build`，再经 `actions/configure-pages@v5`、`actions/upload-pages-artifact@v3`、`actions/deploy-pages@v4` 发布 `dist/`；权限 `contents: read`、`pages: write`、`id-token: write`。
- **测试增强**：`tests/smoke.mjs` 支持可选环境变量 `DINO_PROXY`（本机直连受限时让测试浏览器经指定 HTTP 代理访问公网地址），首页、刷新与手机页面导航/重新加载失败时自动重试（最多 4 次）；主文档导航失败由重试用例断言，子资源（JS/CSS/favicon）加载失败仍会被监控。

### Changed（调整）

- `README.md` 更新为已上线状态：新增「在线试玩」、GitHub Pages 部署说明、更新游戏流程、线上验收结果与已知网络限制。
- `package.json` / `package-lock.json` 版本号 `0.1.0` → `0.1.1`。
- Git 提交身份设为 `green-dino-dev <372323168+green-dino-dev@users.noreply.github.com>`（GitHub noreply 邮箱，避免公开个人邮箱）。

### Removed（移除）

- `.github/workflows/deploy-cloudflare-pages.yml`：该可选 Cloudflare 工作流依赖 `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID`，未配置时每次推送都会出现一次失败记录，而项目实际使用 GitHub Pages，因此移除；`wrangler.toml` 保留作手动 Cloudflare Pages 部署备选。

### Verified（线上验收）

- 在公网地址 <https://green-dino-dev.github.io/Dino-Adventure/> 上执行完整回归：**151 / 151 通过**，0 未捕获异常、0 `console.error`、0 子资源加载失败。
- `index.html`、`assets/index-*.js`、`assets/index-*.css`、`favicon.svg` 均返回 200；相对路径在 `/Dino-Adventure/` 子路径下无 404。
- 本机热点网络对 `github.com` / `github.io` 存在间歇性连接重置，线上测试经本地代理通道并配合导航重试完成；游戏代码与部署产物与本地验证版本一致。

## [0.1.0] - 2026-12-22

首个完整可玩版本（`FOREST EDITION · V0.1`）。

### Added（新增）

- **完整游戏流程**：首页 → 开始冒险 / 继续游戏 → 阳光森林 → 蘑菇山谷 → 古老遗迹 → Boss「遗迹守卫 · 苔藓巨像」→ 森林之门 → 通关结算 → 重新挑战 / 返回首页；生命归零进入失败结算。
- **原创首页**：Canvas 程序绘制的像素绿色小恐龙（呼吸、眨眼、摇尾，约每 7.4 秒交替「打哈欠 / 开心小跳」）、视差森林背景、蝴蝶、落叶；"开始冒险 / 继续游戏 / 操作说明 / 设置" 按钮与冒险日志；按钮 hover 上浮、按下下沉、聚焦高亮、禁用态。
- **角色与手感**：`idle / run / jump / fall / attack / dash / hurt / victory` 八种状态；长按可变跳高、土狼时间（0.09s）、跳跃缓冲（0.12s）、二段跳（禁止三段跳）；冲刺（0.16s、660px/s、1.0s 冷却、期间无敌 + 残影）；尾击（2 伤害、0.38s 冷却、单次命中判定）；火焰吐息（火球投射物、2 伤害、0.85s 冷却、拖尾 + 爆炸粒子）。
- **关卡**：960×540 逻辑舞台、世界宽 7300；三段区域主题（阳光森林 / 蘑菇山谷 / 古老遗迹）与视差背景；4 处深坑（宽 120 / 120 / 140 / 110px）、3 处尖刺、2 个往返滚刺球、3 个实体石块、22 个单向平台、4 个检查点、8 颗星星果实、103 枚金币 + 敌人掉落金币、1 个隐藏宝箱（+8 金币）。
- **敌人与 Boss**：4 只森林史莱姆（2 血）、3 只飞行小怪（1 血）、Boss 遗迹守卫（18 血）；Boss 沉睡/唤醒、跳跃砸地、冲击波（落地时地面 96px 范围伤害）、低血量加速；击败后回复 1 点生命并解除 x=6840 的藤蔓屏障；终点森林之门（x=7040，触发线 7068）。
- **HUD 与界面**：5 颗生命心、金币、果实 `x/8`、计时、区域标签、Boss 血条、三个技能冷却条（就绪 / 发动 / 秒数 + 进度条）、音效开关、暂停按钮、底部键位提示；区域进入横幅、提示条、受伤红色闪屏、暂停 / 结算 / 操作说明 / 设置 / 重置确认弹窗。
- **暂停**：`Esc` 或 HUD 暂停按钮，暂停时关卡时间、角色、Boss、粒子、动画与画面渲染完全冻结；暂停面板可继续游戏、重新开始、返回主菜单。
- **音频**：Web Audio API 实时合成 21 种音效 + 程序化循环背景旋律（菜单 / 游戏两套段落）；首次用户手势解锁；音效 / 音乐独立音量与静音；HUD 静音按钮与设置同步。
- **存档**：`localStorage` 键 `dino-adventure-save-v1`；累计金币、通关次数、最佳成绩、完成状态、音量设置、进行中关卡（生命、金币、果实、检查点、宝箱、已击败敌人、Boss 血量、时间、收集列表）；1.6 秒周期自动保存 + 关键事件即时保存 + 页面隐藏/离开保存；严格字段清洗与损坏容错；`localStorage` 不可用时内存兜底。
- **移动端**：触屏检测（`pointer: coarse` / 触摸设备）；横屏 6 个触控大按钮（左 / 右 / 跳跃 / 尾击 / 冲刺 / 吐息），支持多指同时操作与按下反馈；竖屏显示 "请横屏游玩" 提示；舞台等比缩放自适应。
- **无障碍与细节**：语义化按钮、`aria-label` / `aria-live` / `aria-pressed`、弹窗焦点管理、键盘可达、`prefers-reduced-motion` 支持；`public/favicon.svg` 原创像素恐龙头像。
- **测试**：`tests/smoke.mjs`（`npm run test:smoke`）基于 `playwright-core` + 本机 Edge/Chrome 的 151 项端到端断言与 20+ 张截图，覆盖首页、操作、技能、收集、机关、检查点、Boss、通关、暂停、失败、重置、存档刷新恢复、损坏存档容错、手机触控与竖屏提示。
- **部署准备**：`vite.config.js` 使用 `base: './'` 相对资源路径；`wrangler.toml`、`.node-version`、`.github/workflows/deploy-cloudflare-pages.yml`；README 中的 GitHub + Cloudflare Pages 部署与授权说明。
- **文档**：`README.md`、`CHANGELOG.md`、`docs/screenshots/`。

### Fixed（测试期间发现并修复）

- **键盘边沿输入失效**：`InputManager._onKeyDown` 原先在把按键写入 `keyboard` 之后再判断 `!this.keyboard.has(action)`，导致 `pressed` 永远不会记录，跳跃、二段跳、冲刺、尾击、吐息、Esc 均无法通过键盘触发（移动键因属于持续按住而正常）。改为在写入前判断 `wasDown` 并立即记录 `pressed`。
- **受伤击退产生 NaN**：`Dinosaur.knockback()` 使用了未定义的 `PLAYER.knockbackVx / knockbackVy`，导致受伤后角色坐标变成 `NaN`、`createRadialGradient` 抛非有限数值异常、后续关卡逻辑（深坑重生、检查点、存档）全部停滞。在 `config.js` 中补充 `knockbackVx: 270`、`knockbackVy: -360`。
- **滚刺球不造成伤害**：`Game._updateMovers()` 直接把恐龙实例传给 `aabb()`，而恐龙使用 `width/height` 而不是 `w/h`，判定恒为 `false`。改为使用内缩后的 `{x, y, w, h}` 碰撞体。
- **存档清洗一致性与坏档残留**：`SaveSystem` 构造时若检测到损坏存档，立即把清洗后的默认存档写回 `localStorage`（配合首页 0.5 秒后的提示）；`sanitizeRun()` 的果实数量改为以已收集的合法 `fruit_*` 编号数量为准，避免脏数据导致 HUD 显示 `8/8` 但地图上仍有 7 颗果实的矛盾。
- **暂停时的残余横幅**：暂停时清空区域横幅与提示条，避免透出暂停面板背景。
- **首页「最佳纪录」状态遮挡底部键位提示**：收紧 `.menu-panel` 顶部与内边距、按钮间距、`.home-record` 上边距与 `.menu-footer` 底部定位；有最佳纪录时面板底部与提示条保持约 8px 间距。
- **角色离开平台后 `onGround` 未清除**（开发早期修复）：`Dinosaur._moveVertical` 落地分支改为无条件在未落地时 `onGround = false`。
- **尾击判定与视觉不一致**（开发早期修复）：`PLAYER.meleeWidth` 从 62 收紧为 54，使判定范围贴合小恐龙身前。
- **弹窗聚焦时 `Esc` 无法暂停**（开发早期修复）：`InputManager._isInteractiveTarget` 对 `pause` 动作始终返回 `false`。
- **favicon 在 Vite 根路径下的解析**（开发早期修复）：`index.html` 使用 `/favicon.svg`，构建后自动转换为 `./favicon.svg`。

### Changed（调整）

- 测试相关：`Dinosaur` 的 `knockback` 参数、技能 HUD 文案（`使用中` → `发动`）、`.hud-center` 间距与 Boss 血条宽度、`result-zone` 样式等细节微调。
- 火焰吐息、尾击等数值均集中在 `src/game/config.js`，便于后续调整。

### Known Issues（已知限制）

- 仅一个完整关卡；暂无多关卡、商店、角色成长、手柄支持。
- 公网尚未部署（本机无 GitHub / Cloudflare 凭据，未伪造网址）；GitHub 仓库仅完成本地初始化与首次提交，未推送。
- 未在真实 iOS / Android 设备与 Safari / Firefox 上实测；自动化测试基于 Microsoft Edge（Chromium）与设备模拟。
- 音频为程序合成，无配音；实际音色听感需在带音频输出的设备上确认。
- 存档仅保存在当前浏览器 `localStorage`，不跨设备同步。

# Dino Adventure 9.0「星程」交付报告

- 日期：2026-12-26
- 基线：`915e5db`（8.0「归途」文档回填，线上 8.0）
- 本版：**9.0.0「星程」**（找回 3.0 的 34 秒开场动画并支持首页重播；首页重排为「清晰明了」的任务板 + 8 张功能入口卡，五关大模块移入冒险手册「世界地图 / 关卡选择」；过剧情时豆豆锁在原地并做眨眼 / 东张西望 / 小跳的可爱待机；路段敌人提前站在场景里沉睡、踏入才醒来，终章守护者降临前出现「归寂法阵」倒计时；33 件收藏全部拥有独立可爱的实物图标，可点开大图查看实物 / 线索并在详情内直接购买）
- 功能提交：`78b180b`｜文档提交：随本批交付同批提交（`docs(9.0)`）｜Actions run：`51940953022`（success）
- 线上地址：<https://green-dino-dev.github.io/Dino-Adventure/>
- 本地测试：**301 / 301（连续三轮全绿：第 7、8、9 轮）**（生产构建预览 `http://127.0.0.1:4173/`，共 301 项 / 15 节）；线上回归：**301 / 301（失败 0）**
- 构建产物：`index.html` 42,630 B `sha256 925c9fcba9c322b462fa716b94503922d72177236df116b6d786e944a0cd0517`、`assets/index-OJGQqOLU.css` 102,466 B `sha256 c43e9c436d6bdb7e283a72b34c40545b12bc79748949aeee182b6049850c3964`、`assets/index-Cc7XY4bF.js` 556,782 B `sha256 d07c9419253ad52afe3936421253f5e261e7e4ae75d33e1cab5b93ebf08131d9`；线上三项 sha256 与本地构建产物一致（`index.html` 按 LF 归一后一致，见 §十换行说明）

---

## 一、需求与实现总览

用户原话：「首先你要把我之前的开场动画给找回来…然后其次优化主页面，要清晰明了，你那五个关卡的模块太大了，你直接放在世界地图或者关卡选择里就行了。然后其他的就排得整齐一点，东西不要太多了，但是一定要清晰明了，让玩家知道哪个是干哪个的，哪个是有什么用，然后可以很好的点进去…重点一定是要优化整个玩家的游玩体验。还有过剧情的时候，小恐龙不能移动…可以让小恐龙在过剧情的时候立在原地，可以给它设定一些转动眨眼睛的可爱动作…还有一点就是不要让怪兽是那种隐藏状态，就是突然冒出来，这样太阴了，影响玩家的游玩体验。然后我们购买的这些东西，你都可以点进去，每个都有可爱的实物的图标…不是只是收集一个名称，而是可以收集它长的那个东西的样子…你以最高的游戏团队的标准去做…现在立即执行，然后按最高要求完成并上传。」

| 诉求 | 实现方式 | 结果 |
| --- | --- | --- |
| 找回开场动画 | `Game.startCinematic()` 去掉 8.0 误留的 `COMBAT_ONLY` 早退；`SaveSystem` 新增 `openingSeenV2`：全新存档与第一次进入 9.0 的老存档（无该字段视为未看）都会在首页自动播放一次 3.0 的 34 秒 Canvas 演出；`finishCinematic()` 同时写入 `openingSeen / openingSeenV2` | 首次进入自动播；可按 `X` 或右下角「跳过动画 `X` ▸」跳过；首页「开场动画」卡 `#btn-replay-cinematic` 随时重播；看过之后刷新不再自动播 |
| 优化首页：清晰、整齐、不堆砌 | 首页只保留：品牌标题 + 版本徽章 + 玩家档案条（金币 / 豆豆进化 / 旅者等级与经验）+「开始冒险 / 继续游戏」→ **冒险任务板** → **8 张功能入口卡**（2 行 × 4 列：世界地图 / 进化 / 收集 / 纪念堂 / 纪念商店 / 开场动画 / 操作说明 / 设置）+ 一句话键位提示 | 每张卡都有彩色图标、名称与一行用途说明（如「世界地图 · 五界旅程 · 关卡选择」「开场动画 · 34 秒序章 · 可跳过」），整张卡可点、有悬浮与按压反馈；1280×720 与 844×390 手机横屏都不溢出、不截断 |
| 五个关卡大模块移入世界地图 / 关卡选择 | 首页删除 `.level-select` 与 `#btn-level-*`；五关入口按钮 `#btn-level-forest / ice / volcano / sky / genesis` 移入冒险手册「关卡选择」页签的已解锁 / 未解锁卡片中（`_advLevelsHtml`），带「进入关卡 / 重玩本关 / 未解锁」与 `NEW` / `LOCKED` 标记；世界地图页签仍可点世界节点进入 | 首页 `#btn-level-*` 数量为 0；锁定关卡点击给出「尚未解锁」提示且不关手册；`openLevelHandbook()` 成为测试进入指定关卡的统一入口 |
| 任务板块（冒险任务板） | 重写 `syncHome()` 的 `#home-record.task-board`：头部「冒险任务 · QUEST / 已通关世界 n/5」；目标区「当前目标 / 下一站 / 旅程完成」标签 + 关卡名（微光森林…）+ `VERDANTIA · 第一章 · 远古翡翠森林` + 状态徽章（可挑战 / 已通关 · 可重玩 / 终章通关）+ 目标描述 + 出发提示（或进行中存档提示）；统计条「旅者档案 Lv.n · 称号 / 纪念品 n/15 / 商店收藏 n/16 / 累计金币 / 已通关次数」；底部「冒险日志」最佳纪录（分数、用时、金币、星星果实、星级、试炼 Lv）或引导文案 | 一眼看清「现在该做什么、我在哪、我收集了多少」；「旅者档案」列加宽后称号不再被省略号截断 |
| 过剧情时小恐龙不能移动 | `Dinosaur.update()` 在 `storyLock`（正式剧情对话阶段）时直接吞掉 `attack / fire / dash / shield / jump` 输入、清空攻击 / 吐息 / 跳跃缓冲、水平输入归零、地面快速减速（2600）、禁止滑翔；`storyIdle = storyLock && control && onGround && |vx| ≤ 20` | 对话阶段按住方向键 / `J` / `K` / `Shift` 也无法移动、跳跃、攻击或吐息，不能借剧情跳过怪物；对话结束立刻恢复操作 |
| 过剧情时的可爱动作 | `drawDino` 新增 `storyIdle` 选项，6.2 秒一个循环：先转头东张西望（`storyLook` 驱动头部倾斜 `-0.065 rad` 与瞳孔左顾），两次眨眼（`storyBlink`），眯眼笑（`storyHappy`，眼睛弯成月牙），最后原地小跳（`hop = 4.4px`） | 豆豆站着「活着」：会看来看去、眨眼、偷笑、轻跳一下；待机绘制不改变碰撞箱与 `getVisualState()`（剧情待机仍为 `idle`） |
| 不让怪兽隐藏 / 突然冒出来 | ① `Enemy.dormant` 沉睡态：路段敌人开局即站在场景里，沉睡时不行动、不伤人、免疫伤害（调试接口除外），半透明 + 头顶飘两枚 `z z` 泡泡（白字深色描边），精英另加金冠标记；② `Game._initJourney` 末尾为全部未清路段预生成敌人（出生路段清醒，其余 `dormant: true`）；③ 踏入路段时不再凭空生成，而是 `_wakeJourneySegment()` 唤醒：清 `dormant`、头顶「!」、星屑、镜头轻震、短暂顿帧；④ 终章守护者召唤预警：`bossPending = { tier, timer: 2.2, total: 2.2 }`，`Renderer._drawBossSummon()` 在 `x = 4382` 地面绘制旋转的「归寂法阵」+ 深色标签「归寂法阵 · 守护者即将降临 X.Xs」 | 出生点之外的 18 只森林路段敌人开局就可见地「睡着」（全五关 88 只路段敌人在进入关卡时全部就位，只有出生路段与已越过的路段清醒）；唤醒前打不掉血也不被打；终章 2.2 秒换场期间地面先亮起法阵并倒计时，不再凭空跳出守护者 |
| 收藏要有可爱的实物图标，可点开看实物 | 新增 `src/ui/ItemArt.js`：**33 件**收藏（15 件纪念品 + 16 件商店收藏）逐一手绘的独立 SVG 实物图标（64×64 viewBox，深色描边 + 柔和渐变与高光，如苔藓琥珀 / 林间明信片 / 巨像徽记 / 新芽胸针 / 霜语水晶球 / 余烬小火罐 / 云海风铃 / 源核种子 / 归寂桂冠 / 营火小灯 …）；未获得的纪念堂卡片显示灰色剪影 + 「???」与线索；纪念堂 / 商店的每张卡与图标都是按钮，点开统一详情弹层 `#overlay-item`：左侧 142px 实物大图（未拾取为剪影 + 「剪影」角标），右侧名称 / 类别 / 状态 / 价格 / 描述 / 来源与编号 / 操作按钮 | 纪念堂 31 张卡（15 纪念品 + 16 商店）与商店 16 张卡全部带实物图标；纪念品已收录看「实物」、未收录看「剪影 + 线索 + 前往对应关卡」；商店可「看实物」、金币不足时购买按钮禁用并写明所需金币、可在详情内直接「带回家 · N 金币」，购买后详情即时刷新为「✓ 已收藏 / 已在纪念堂收藏」；Esc 只关详情不关手册 |

---

## 二、开场动画回归（`src/game/Game.js` / `src/game/SaveSystem.js` / `src/ui/GameUI.js`）

- **问题根因**：8.0 恢复剧情时，`Game.startCinematic()` 开头仍保留了 7.0 的 `if (COMBAT_ONLY) return false;` 早退（`COMBAT_ONLY` 已为 `false` 但早退逻辑写法有误，导致自动播放与重播入口都不生效；首页也没有重播按钮）。
- **修复**：
  - `startCinematic()` 仅保留 `state !== 'menu'` 守卫，设置 `cinematic.active = true; time = 0;` 并 `ui.showCinematic()`；
  - `GameUI.init()`：`if (!COMBAT_ONLY && (!this.save.openingSeen || !this.save.openingSeenV2)) this.game.startCinematic();`；
  - `finishCinematic()` 仅在 `wasActive` 时写入 `openingSeen = true; openingSeenV2 = true;` 并存档，同时关闭遮罩、复位首页动画时间；
  - `SaveSystem`：默认存档与清洗逻辑新增 `openingSeenV2`（布尔，缺省 `false`）；老存档没有该字段 → 第一次进入 9.0 自动重播一次，之后不再打扰；
  - `debug.cinematic()` 返回 `{ active, time, duration, seen, seenV2 }`，测试可直接断言。
- **入口**：首页功能卡「开场动画 · 34 秒序章 · 可跳过」`#btn-replay-cinematic`；播放中右下角按钮「跳过动画 `X` ▸」`#btn-cinematic-skip`，键盘 `X` 同样跳过；可随时重播。

---

## 三、首页重排与冒险任务板（`index.html` / `src/ui/GameUI.js` / `src/styles/style.css`）

### 3.1 首页结构（自上而下）

1. **品牌区**：`DINO ADVENTURE` 像素标志 + 「小恐龙的大冒险 · 星程」+ 版本徽章「9.0 · 星程」+ 标语 `THE JOURNEY SHINES — A Tiny Dinosaur, A Big Adventure.`；
2. **档案条**：金币钱包 / 豆豆进化阶段 / 旅者等级 · 称号 · 经验条（`#menu-wallet / #menu-evo-* / #menu-level / #menu-title / #menu-xp`）；
3. **主按钮**：「开始冒险」（进当前目标关卡）/「继续游戏」（进行中的存档 + 第 n 段 · 金币；无存档时禁用并写「暂无存档」）；
4. **冒险任务板** `#home-record.task-board`（见 3.2）；
5. **功能入口卡** `.menu-hub`：8 张 `.hub-card`：
   - `#btn-map` 世界地图 ·「五界旅程 · 关卡选择」
   - `#btn-evo` 进化 ·「新形态 · 能力升级」
   - `#btn-codex` 收藏 ·「徽章 · 敌人图鉴」
   - `#btn-hall` 纪念堂 ·「纪念品实物陈列」
   - `#btn-shop` 纪念商店 ·「金币换纪念好物」
   - `#btn-replay-cinematic` 开场动画 ·「34 秒序章 · 可跳过」
   - `#btn-help` 操作说明 ·「按键 · 玩法 · 贴士」
   - `#btn-settings` 设置 ·「音量 · 全屏 · 存档」
6. **键位提示**：`←→ 移动 · 空格 跳跃 · Shift 冲刺 · ↓+J 尾击 · K 吐息 · Esc 暂停`。

### 3.2 冒险任务板字段

| 区块 | 内容 |
| --- | --- |
| 头部 | 「冒险任务 · QUEST」+「已通关世界 n/5」 |
| 目标标签 | `当前目标`（当前世界尚未通关）/ `下一站`（当前世界已通关但未全清）/ `旅程完成`（五界 + 终章全部通关） |
| 目标标题 | 关卡名（`微光森林 / 冰雪洞穴 / 远古火山 / 苍穹之境 / 生命源境`；全清时显示「星程已点亮」） |
| 目标副标 | `VERDANTIA · 第一章 · 远古翡翠森林`（英文代号 · 章节 · 世界名）；全清时 `THE JOURNEY SHINES` |
| 状态徽章 | `可挑战` / `已通关 · 可重玩` / `终章通关` |
| 描述 | 关卡简介；全清时说明可重游刷新星级、冲击试炼 Lv.5、补齐纪念堂与商店收藏 |
| 出发提示 | 有进行中存档：「进行中 · 第 n 段 · 金币 · 点继续游戏接着走」；否则「出发提示 · 点开始冒险出发；换关卡请进世界地图或关卡选择」 |
| 统计条（5 格） | 旅者档案 `旅者 Lv.n · 称号` ／ 纪念品 `n/15` ／ 商店收藏 `n/16` ／ 累计金币 ／ 已通关次数 |
| 冒险日志 | 有最佳纪录：`最佳纪录 · 分数 分 · 用时 · 金币 · 星星果实 a/b · ★★★ · 试炼 Lv.n`；无纪录：引导文案「还没有通关纪录，向右出发去创造第一个吧！」 |

### 3.3 五关入口移入手册「关卡选择」

- `_advLevelsHtml()` 为每个已解锁世界渲染 `#btn-level-{id}`（`btn-level-enter`）：已通关显示「重玩本关 / 已通关」，可挑战显示「进入关卡（+ NEW 角标）」，未解锁显示「未解锁」+ `.is-locked`、`#<id>-lock-tag`、`#<id>-level-sub = LOCKED`；
- 点击走统一 `_handleAdventureAction('enter-level')`：未解锁时 toast「尚未解锁：…」并保持手册打开；解锁后关闭手册并 `game.newGame(id)`；
- 世界地图页签的节点按钮（`enter-world`）逻辑保持不变。

---

## 四、剧情锁走位与可爱待机（`src/game/entities/Dinosaur.js` / `src/game/Renderer.js`）

- **锁走位**：`Dinosaur.update()` 检测 `storyLock`（由 `Game` 在正式剧情对话阶段传入）。锁定时：
  - 输入层 `attack / fire / dash / shield / jump`（含跳跃缓冲）全部吞掉并清空 `attackTimer / breathTimer / jumpBufferTimer`；
  - 水平输入 `move = 0`，地面摩擦减速 `2600`，禁止滑翔；重力 / 落地等物理照常（空中进入剧情会自然落地站好）；
  - 速度归零后 `this.storyIdle = Boolean(storyLock && control && this.onGround && Math.abs(this.vx) <= 20)`。
- **可爱待机（`drawDino` 的 `storyIdle` 选项，6.2s 循环）**：
  - 转头张望：`storyLook` 在 0.35–1.25s 抬起 → 头部倾斜 `-0.065 × storyLook`，瞳孔偏移 `lookX = -2`；
  - 眨眼：两次 `storyBlink`（短促闭合 + 回弹）；
  - 眯眼笑：`storyHappy` 期间眼睛画成弯月并带一点腮红高光；
  - 原地小跳：`hop = 4.4px` 的短促起伏（仅绘制偏移，不改变物理位置）。
- 该表现只在正式剧情锁定时出现；普通站立 / 移动 / 战斗动画完全不受影响。

---

## 五、敌人提前可见：沉睡态、唤醒与终章法阵（`src/game/Game.js` / `src/game/entities/Enemy.js` / `src/game/Renderer.js`）

### 5.1 沉睡态（`Enemy.dormant`）

- **预生成**：`Game._initJourney()` 末尾遍历全部未肃清路段：已越过 / 出生所在路段调用 `_spawnJourneySegment(seg)`（清醒，`dormant: false`），其余路段 `_spawnJourneySegment(seg, { dormant: true })`——敌人开局就站在自己的路段里；`seg.spawned = true`，`seg.dormant` 记录该段沉睡数量。
- **沉睡表现**：`draw()` 半透明（约 0.72）+ 上下轻浮；头顶 `_drawDormantMarks()` 绘制两枚像素「z z」（白字 + 深色底描边，1.9× / 1.35× 两档大小，随时间上浮淡出循环）；精英额外绘制金冠 `_drawEliteMark(ctx, time, true)`（略暗）。
- **沉睡规则**：`update()` 直接返回（不移动、不攻击、不接触伤害、不发射弹幕）；`_hitEnemy` 对 `dormant` 直接返回（仅 `source === 'debug'` 例外）；`_updateMelee / _updateDashHit / 火球 / 接触伤害 / 伙伴索敌与伙伴弹体 / HUD 剩余计数` 全部跳过沉睡敌人；`snapshot().enemiesAlive[].dormant` 可观测。

### 5.2 唤醒

- 踏入路段（`segmentIndexAt(levelId, dino.centerX)` 覆盖到该段）时：`seg.activated = true`、加入 `runSegments`；若 `!seg.spawned` 则兼容性补生成，否则 `_wakeJourneySegment(seg)`：
  - 对该段所有 `alive && dormant` 的敌人调用 `awakeFromDormant()`：`dormant = false`、`wakeFlash = 0.4`（短暂白闪）、`timer = max(timer, 0.75)`（给玩家 0.75s 反应时间再出手）、`charge = 0`；
  - 每只被唤醒的敌人头顶飘「!」+ 小星屑，镜头 `addShake(2, 0.1)` 轻震一下，同时 toast「路段 n/N · 名称（威胁 ★…）」；
  - 8.0 的「踏入路段凭空生成 + 紫色coming burst」已移除。
- **实测**：森林开局共 28 只敌人（基础 8 + 路段 20），其中 18 只 `dormant`（s2…s10），出生路段 s1 的 2 只清醒；靠近 s2 边界后 s2 的 2 只被唤醒、s3… 仍沉睡。

### 5.3 终章守护者召唤预警

- `_onInterimFinalBossDefeated()` 设置 `bossPending = { tier: nextTier, timer: 2.2, total: 2.2 }`；`_updateJourney` 中 `bossPending.timer` 在对话阶段冻结，归零后 `_spawnNextFinalBoss()`；
- `Renderer._drawBossSummon(ctx, pending, time)` 在 `x = 4382` 的地面绘制「**归寂法阵**」：旋转的双层法阵环 + 四力色符文点 + 由地面升起的光柱 + 上方深色标签条「归寂法阵 · 守护者即将降临 X.Xs」；`snapshot().bossPending` 新增 `total: 2.2`；
- 下一位守护者正式登场仍保留汇聚粒子 + 冲击波与 toast「第 n/3 位守护者「名称」应召降临！」，但登场位置提前 2.2 秒就用地面的法阵与倒计时明示。

### 5.4 渲染裁剪

- `Renderer.renderGame()` 第 5 步只绘制镜头水平范围 `[cam.x − 140, cam.x + VIEW.width + 140]` 内仍存活的敌人，避免 52 段全部预生成后为屏外敌人做无效绘制。

---

## 六、实物收集图鉴（`src/ui/ItemArt.js` / `src/ui/GameUI.js` / `src/styles/style.css`）

### 6.1 `ItemArt.js`

- `ART`：33 个独立 SVG 字符串（key 为纪念品 id 与商店商品 id），统一 `viewBox="0 0 64 64"`，深色描边 `#2b1a0e` + 圆角像素感造型 + 渐变 / 高光；每个都是可辨认的「实物」：
  - 纪念品 15：`forest_memento_1..3`（苔藓琥珀 / 林间明信片 / 巨像徽记）、`ice_memento_1..3`、`volcano_memento_1..3`、`sky_memento_1..3`、`genesis_memento_1..3`；
  - 商店 16：`souv_forest_pin`（新芽胸针）、`souv_ice_snowglobe`（霜语水晶球）、`souv_volcano_emberjar`（余烬小火罐）、`souv_sky_windchime`（云海风铃）、`souv_genesis_seed`（源核种子）、`prize_first_step`（初行奖杯）、`prize_frost_badge`（寒霜荣誉章）、`prize_flame_medal`（炉心勋章）、`prize_sky_wings`（苍穹翼饰）、`prize_genesis_crown`（归寂桂冠）、`deco_lantern`（营火小灯）、`deco_compass`（四力罗盘）、`deco_gramophone`（回声留声机）、`deco_flowerpot`（林间花盆）、`deco_starjar`（星屑罐）、`deco_banner`（归途旗帜）。
- 导出：`ITEM_ART_IDS`（33 项）、`itemArtSvg(id)`（返回 `<svg class="item-art-svg" viewBox="0 0 64 64" role="img" aria-hidden="true" focusable="false">…</svg>`，未知 id 回退礼盒）、`UI_ICONS`（首页 8 张功能卡的图标）。

### 6.2 纪念堂 / 纪念商店卡片

- **纪念堂**（`_advHallHtml`）：15 张纪念品卡与 16 张商店收藏卡全部改为 `<button class="hall-card …">`：左侧 `.hall-ico` 48×48 内嵌 `itemArtSvg(id)`，右侧名称 / 状态 / 描述 / 「点开看实物 ▸」或「点开看线索 ▸」；已获得 → 彩色实物 `is-on`；未获得 → 虚线边框浅底 + 灰色剪影（`filter: grayscale(1) brightness(0) opacity(.36)`）+ 「？？？」。整张卡是按钮（`data-adv-action="inspect-souvenir"` / `inspect-item"`）。
- **纪念商店**（`_advShopHtml`）：每张 `.shop-card` 的 46×46 图标 `.shop-ico.shop-inspect` 与名称 `.shop-name.shop-inspect` 都可点开详情；底部 `.shop-card-actions` 为「看实物」+「购买 / ✓ 已收藏 / 金币不足」。

### 6.3 实物详情弹层 `#overlay-item` / `#item-detail`

- 顶部带 `.panel-close` 关闭按钮，可点遮罩或按 `Esc` 关闭（Esc 优先只关详情，手册保持打开）；层级在手册之上（`.overlay-top`）。
- **纪念品**：左侧 `.item-show-souvenir` 142px 大图 + 柔光底 + 角标（已收录「实 物」/ 未收录「剪 影」）；右侧 `SOUVENIR · 旅途纪念品`、标题（未收录为「？？？」+ 世界名标签）、状态（`✓ 已收录` / `尚未拾取`）与 `纪念品 n/15`、描述（未收录给出线索：去哪一关的什么位置找）、来源 / 编号、按钮（已收录「收好，继续冒险」；未收录「前往微光森林…」+「继续探索」）。「前往…」在已解锁时直接进入该关；未解锁则 toast「尚未解锁」。
- **商店收藏**：大图 + 角标（商品类别 / 尚未收藏）、标题 + 类别标签、状态（`✓ 已收藏` / `可购买` / `金币不足`）、价格、现有金币、描述、类别 / 来源 / 「只作收藏与陈列，不影响战斗数值」；按钮：已拥有 → 「✓ 已在纪念堂收藏」+「收好」；否则 `.btn-item-buy`「带回家 · N 金币」（不足时禁用并显示「金币不足 · 需要 N 金币」）+「回商店看看」。
- 在详情里购买成功后调用 `_refreshItemDetail()` + `_renderAdventure()` + `syncHome()`：弹层保持打开并即时切换为已收藏态，商店下层卡片同步变为「✓ 已收藏」。

---

## 七、测试与验收

- `tests/smoke.mjs` 升级为 9.0 版，共 **301 项 / 15 节**（真实 Edge + 真实 rAF + 真实键鼠 / 触控；生产构建预览）。9.0 新增 / 改写的主要断言：
  1. **§1 首页与菜单**：标题 / 版本徽章 / 副标为 9.0 星程；`baseSave` 增加 `openingSeenV2`；首次进入自动播放开场动画（`openingSeenV2=false`、`cinematic.active=true`、遮罩可见、跳过按钮含 `X`），按 `X` 后写入 `openingSeen / openingSeenV2`；首页 8 张 hub 卡（id、名称、用途说明、图标）含 `#btn-replay-cinematic`；首页 `#btn-level-*` 数量为 0；任务板含「当前目标 / 冒险日志 / 旅者 Lv.1 / 纪念品 / 商店收藏」；点「开场动画」卡重播成功且可跳过；`page.reload()` 后不再自动播；帮助含 9.0 条目（提前 / 沉睡 / 眨眼 / 实物）；纪念堂 31 张卡 31 个实物图标；点未拾取纪念品卡 → 实物详情（剪影、？？？、线索、前往微光森林、手册仍开）、`Esc` 只关详情；商店 16 张卡 16 图标 16 个「看实物」；点归寂桂冠「看实物」→ 详情（大图、220、纪念堂、金币不足按钮禁用）；手册「关卡选择」锁定标记与 `LOCKED` 副标、未解锁点击提示；重播按钮等；
  2. **§2 新游戏与基础操作**：`2.5b` 剧情阶段按住 `→ / J / K / Shift` 520ms：`x` 不变（<0.5px）、`vx<1`、`jumpsUsed=0`、`attackTimer=0`、`projectiles=0`、不掉血、`storyIdle=true`、`frozen=true`；`2.5c` 剧情待机状态为 `idle` 且在地面；`2.6` 开局 28 只敌人 = 基础 8 + 全部 10 段路段敌人，逐只核对生命 / 精英 / `dormant`；`2.6b` 出生路段清醒、其余 9 段全部 `spawned && dormant===total && alive===total && !activated`、沉睡总数 18；`2.7b` 沉睡敌人对近战 / 火球不掉血、对调试接口掉血；`7b` 系列；
  3. **§3 数值**：`3.15` 预生成后非 Boss 存活数 = 基础 + 全部路段敌人，沉睡数 = 路段总数 − s1 敌人数；`3.19` 初始生命上限逐只核对（Boss ≤ 120 / 精英 ≤ 24 / 小怪 ≤ 20）；
  4. **§4 路段推进**：`4.4` 初始仅 s1 清醒、其余路段全部预生成沉睡；`4.5` 踏入 s2 边界后 s2 唤醒（`dormant===false`）而 s3 仍全部沉睡；`4.12` 全部路段激活后 `dormant===0`、全员非沉睡；
  5. **§7 纪念品与经验**：`7.8` 首次收录严格 `+20` 经验（测试改为只清清醒敌人、用带无敌的传送，避免预生成后「顺带肃清多个路段」的经验干扰）；
  6. **§8 商店**：`8.7b` 从商店「看实物」进详情 → 详情内购买「营火小灯」：钱包 160 → 125、弹层即时刷新为「✓ 已收藏 / 已在纪念堂收藏」、购买按钮消失、商店仍在下层；`8.7c` 点「收好」只关详情、商店卡片同步已收藏；
  7. **§9 终章**：`9.3` 额外断言 `bossPending.total === 2.2`（法阵倒计时总时长）；
  8. **§13 存档兼容**：`13.3` 脏存档清洗保留 `openingSeen / openingSeenV2`；`13.10` 6.x 旧存档（未看剧情、四位伙伴、出战队伍、**缺 `openingSeenV2`**）：任务板含「试炼 Lv.2」与「当前目标」且无「伙伴」字样，自动重播一次开场动画并提示「跳过动画 X」；`13.14b` 删去 `openingSeenV2` 后重新载入自动重播一次、按 `X` 跳过后写入；`13.11 / 8.15` 等经 `openLevelHandbook()` 进关；
  9. **§14 手机**：触屏首页 / 详情 / 跳过动画按钮在 9.0 结构下全部通过。
- 本地生产构建预览连续三轮全绿：**301 / 301 × 3（第 7、8、9 轮，每轮 301 / 301，EXIT=0）**；线上回归：**301 / 301（失败 0）**。
- 测试迭代中发现并修复的问题：
  1. **首页在 1280×720 下溢出、入口卡副标题被截断**：面板宽度 536 → 560，收紧 logo / 按钮 / 任务板字号与间距，hub 卡片高度 52 → 48，缩短 3 条副标题 → 面板底 658 < 舞台底 711，8 张卡文字完整；
  2. **沉睡标记几乎看不见**：首版 `z z` 过小过淡 → 重写 `_drawDormantMarks()` 放大到 1.9× / 1.35×、白字加深色描边、透明度下限 0.12；
  3. **任务板「旅者档案」称号被省略号截断**（如「旅者 Lv.4 · 林…」）：`.task-stats` 由 5 等分改为 `minmax(0,1.55fr) repeat(4, minmax(0,1fr))`，第一列加宽后可完整显示；
  4. 样式表中误写入一条含全角字符的无效规则 → 删除；
  5. **测试适配（非产品缺陷）**：① `2.7b` 调用 `_hitEnemy(enemy, damage, dir, source)` 时漏传 `dir` 导致 `source` 为 `undefined`，已改为四参；② `7.8` 原先 `clearMobs()` 清空整关后传送到纪念品会顺带结算 2–7 段的肃清经验（+120）→ 改为只清已清醒敌人并让目的地沿线路段保持有敌，首次收录严格 +20；③ `13.10` 的 6.x 旧存档种子继承了 `baseSave` 的 `openingSeenV2: true`，与「缺 `openingSeenV2`」描述不符 → `delete legacy.openingSeenV2`；④ 从首页直接点 `#btn-level-*` 的旧测试写法统一改为 `openLevelHandbook()` + 关卡按钮；⑤ `1.27b` 误写「归寂冠冕」→ 按 `Meta.SHOP_ITEMS` 实际名称「归寂桂冠」修正。
- 目检截图（`docs/screenshots/9.0/`）：首页（新存档 / 全通关）、手机横屏首页、纪念品剪影详情、已收藏商店详情、世界地图、纪念堂、纪念商店、开局沉睡敌人等。

---

## 八、涉及文件

| 文件 | 改动 |
| --- | --- |
| `src/ui/ItemArt.js`（新） | 33 件收藏的独立 SVG 实物图标 `ART`、`ITEM_ART_IDS`、`itemArtSvg(id)`、首页图标 `UI_ICONS` |
| `index.html` | 9.0 标题 / 品牌 / 版本徽章 / 标语；首页改为「品牌 + 档案条 + 主按钮 + `#home-record.task-board` + 8 张 `.hub-card`（含 `#btn-replay-cinematic`）」；移除 `.level-select` 与 `#btn-level-*`；新增 `#overlay-item` / `#item-detail` 详情弹层；帮助 / 设置 9.0 文案 |
| `package.json` | `version` 9.0.0、`description` 9.0 星程 |
| `src/game/Game.js` | `startCinematic()` 恢复（移除 `COMBAT_ONLY` 早退）；`finishCinematic()` 写 `openingSeen / openingSeenV2`；`_initJourney()` 预生成全部路段敌人（出生段清醒、其余沉睡）；`_spawnJourneySegment(seg, { dormant })`；`_wakeJourneySegment()`；`_updateJourney()` 唤醒 + 移除突袭生成；沉睡敌人跳过命中 / 接触 / 索敌 / 计数；`bossPending.total`；`_spawnNextFinalBoss` / `_onInterimFinalBossDefeated` 文案与法阵；`snapshot()` 新增 `dormant / spawned / bossPending.total / player.frozen / player.storyIdle`；`debug.cinematic().seenV2` |
| `src/game/SaveSystem.js` | 默认存档与清洗新增 `openingSeenV2`（布尔，缺省 `false`） |
| `src/game/entities/Enemy.js` | `dormant / wakeFlash`；`awakeFromDormant()`；沉睡时 `update()` 早退、`draw()` 半透明上下轻浮 + `_drawDormantMarks()` 像素 `z z` + `_drawEliteMark(ctx, time, dormant)`；`takeDamage` 等对沉睡态的行为由 `Game` 拦截 |
| `src/game/entities/Dinosaur.js` | `storyLock` 锁走位（吞输入、清缓冲、减速 2600、禁滑翔）；`storyIdle` 判定；`drawDino` 新增 `storyIdle` 可爱待机（张望 / 眨眼 / 眯眼笑 / 小跳，6.2s 循环） |
| `src/game/Renderer.js` | `renderGame()` 敌人镜头裁剪（±140px）；`_drawBossSummon(ctx, pending, time)` 归寂法阵与倒计时标签 |
| `src/ui/GameUI.js` | `syncHome()` 任务板重写；`_advLevelsHtml()` 关卡入口按钮；`_advHallHtml()` / `_advShopHtml()` 实物图标与可点卡片；`_itemDetailHtml / _openItemDetail / _refreshItemDetail`；`_handleAdventureAction` 新增 `inspect-souvenir / inspect-item / close-item / go-shop / go-level`，`buy-item` 成功后刷新详情；`_bindEvents` 详情委托 / 遮罩 / Esc；`init()` 开场动画自动播放条件 |
| `src/styles/style.css` | 9.0 首页紧凑布局（`.menu-panel / .menu-head / .menu-brand / .hub-card` 等）、任务板（`.task-board` 系列）、手册关卡入口、纪念堂 / 商店实物卡片、详情弹层 `.panel-item` 系列、沉睡 / 响应式与 `prefers-reduced-motion` 适配（文件 6453 → 7400 行左右） |
| `tests/smoke.mjs` | 升级为 9.0 版：`baseSave.openingSeenV2`、`openLevelHandbook()`、§1 / §2 / §3 / §4 / §7 / §8 / §9 / §13 断言更新与新增（见 §七） |
| `docs/9.0/DELIVERY_REPORT.md`（新）、`docs/screenshots/9.0/`、`CHANGELOG.md`、`README.md`、`GAME_DESIGN_DOCUMENT.md`（§23）、`PROJECT_STATUS.md` | 文档与交付记录 |
| `docs/2.0/`、`docs/ai_team/` | **未改动、未暂存** |

---

## 九、已知限制与后续建议

- **开场动画自动重播只针对一次迁移**：`openingSeenV2` 只区分「进入过 9.0」；老玩家第一次进入 9.0 会自动播一次，之后想再看可随时从首页「开场动画」卡重播（每次重播不会改动任何进度）。
- **沉睡敌人免疫伤害**：路段敌人在被唤醒前无法被远程击杀；这是「提前可见、踏入才开战」的设计结果。若今后希望允许偷袭，只需在 `_hitEnemy` 中为 `dormant` 敌人开放伤害并同步 `awakeFromDormant()`。
- **基础敌人仍为清醒的 8.0 遗留**：关卡自带的 8.0 初始敌人（如森林的 `slime_1..4 / bat_1..3`）不带 `segmentId`，保持清醒站立；只有路段敌人使用沉睡态。若后续希望全部敌人统一为沉睡态，可在 `levels/*.js` 或 `_initJourney` 中为它们补 `dormant`。
- **实物图标为手绘 SVG**：33 件收藏的图标全部是代码内 SVG（非位图素材），改动只需编辑 `src/ui/ItemArt.js`；新增收藏时需同时在 `ART` 添加图标（`itemArtSvg` 未知 id 会回退礼盒）。
- **首页 8 卡布局在极窄竖屏**：竖屏使用现有的「请横屏」提示页；横屏 844×390 实测不溢出。若未来下探到 640×320，需同步收紧 `.menu-hub` 与 `.hub-card` 高度（`body.is-touch .hub-card`）。
- **终章法阵坐标为固定值**：`Renderer._drawBossSummon` 以 `x = 4382`（守护者落点中心）绘制法阵；若调整 `_spawnNextFinalBoss` 的落点需同步修改。
- **测试证据归档**：`tests/screenshots/` 与 `tests/smoke_run*.log` 不入库；归档截图见 `docs/screenshots/9.0/`。

---

## 十、发布记录

- 功能提交：`78b180b`
- 文档提交：随本批交付同批提交（`docs(9.0)`）
- GitHub Actions：`51940953022`（success）
- 线上 sha256 校验：`index.html`、`assets/index-OJGQqOLU.css`、`assets/index-Cc7XY4bF.js` 均与本地 `dist/` 一致（`index.html` 42,630 B `sha256 925c9fcba9c322b462fa716b94503922d72177236df116b6d786e944a0cd0517`、`assets/index-OJGQqOLU.css` 102,466 B `sha256 c43e9c436d6bdb7e283a72b34c40545b12bc79748949aeee182b6049850c3964`、`assets/index-Cc7XY4bF.js` 556,782 B `sha256 d07c9419253ad52afe3936421253f5e261e7e4ae75d33e1cab5b93ebf08131d9`）
- 换行说明：线上 / GitHub Actions（Linux）构建的 `index.html` 与本地 `dist/index.html` 仅差换行符（本地 Windows 工作区 `core.autocrlf = true` 把 492 个 LF 存为 CRLF，43,122 B）；去掉 CRLF 后为 42,630 B，与线上 sha256 完全相同；CSS / JS 与线上逐字节一致。
- 线上回归：301 / 301（失败 0），<https://green-dino-dev.github.io/Dino-Adventure/>

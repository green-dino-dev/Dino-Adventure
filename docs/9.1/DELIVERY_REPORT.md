# Dino Adventure 9.1「心火」交付报告

- 日期：2026-12-26
- 基线：`4bc8bcd`（9.0「星程」文档回填，线上 9.0）
- 本版：**9.1.0「心火」**（火山关焰焰的营地挪到熔岩巨龙**前面**——先遇见焰焰、再踏入王座迎战巨龙；与营地伙伴互动后，**本关**立即获得该伙伴的「营地祝福」——苔苔生命之叶 / 霜霜霜晶庇护 / 焰焰余烬援护 / 云云风之托举——伙伴依旧不出战、不入队）
- 功能提交：`9c23b7a`｜文档提交：随本批交付同批提交（`docs(9.1)`）｜Actions run：`51955022273`（success）
- 线上地址：<https://green-dino-dev.github.io/Dino-Adventure/>
- 本地测试：**309 / 309（连续三轮全绿）**（生产构建预览 `http://127.0.0.1:4173/`，共 309 项 / 15 节）；线上回归：**309 / 309（失败 0）**
- 构建产物：`dist/index.html` 44,452 B `sha256 d38a7c7198f558899391e74bce58ed4a3a11bd9cf4deb1f2a96780d2c484d3b7`、`dist/assets/index-3sERKy9l.css` 103,007 B `sha256 1466efcb75fe3f529dd746f4028bfa380f89a5c9f39af194060ba5a8e7a78c03`、`dist/assets/index-C6JliPCO.js` 561,746 B `sha256 943f76c6e607cba944c751453d2626c7188bbeebbea123ac04fffa3d5c7e00c6`；线上三项与本地构建产物一致（`index.html` 按 LF 归一后逐字节一致，CSS / JS sha256 相同）

---

## 一、需求与实现总览

用户原话：「那个第三关那个焰焰的位置在那个巨龙的后面，应该放在巨龙的前面。然后还有一点就是当它和这个精灵进行互动之后，它那一关就可以加那个 buff。嗯。」

| 诉求 | 实现方式 | 结果 |
| --- | --- | --- |
| 第三关（烈焰火山）焰焰在巨龙的**前面** | 火山关重排：营地 `camp_volcano` 4800→**4400**（平台 4400–4640，宽 240，台面 y=404），焰焰 `partnerX` 4900→**4520**；熔岩巨龙 4460→**4950**（竞技场 4780–5100）；唤醒触发线 4290→**4720**（营地之后）；熔岩屏障 5040→**5260**（王座之后）；第三检查点 `cp_3` 4950→**4400**（营地入口）；落石 `rock_8` 4460→**5020**（随迁入王座竞技场）；`ember_4` 中心 4060→3960、巡程 340→260；第 10 段岩浆怪 4210→4090（4020–4200）并配 `bat` 4050 | 玩家沿火山口主路先踏上营地高台、与焰焰相遇/交谈，再往前走跨过 4720 触发线，巨龙才苏醒并在王座（4780–5100）开战；击败巨龙后 5260 的熔岩屏障解除；营地 220px 安全半径仍无任何敌人与机关（`5.3 / 5.4` 全五关通过） |
| 与精灵（营地伙伴）互动后，**那一关**加 buff | 新增 `Balance.CAMP_BLESSING = true` 与 `Game.campBuff`（伙伴 id 或 `null`）：`talkToPartner()` 成功（首次相遇 `meet_*` 或日常闲聊 `camp_*` 均可）即调用 `_grantCampBlessing(camp)`，把该营地伙伴的助力（`aid`）作为「营地祝福」在本关生效；`_aidList()` 在 `CAMP_BLESSING && campBuff` 时返回该伙伴；`_updateCompanions / _updateCompanionBolts` 接入主循环（仅在 `playing` 且非对话阶段）按祝福结算；`GetHudInfo().blessing` + `#hud-blessing` 徽章显示「祝福名 · 伙伴名」与悬停说明 | 互动前无祝福；互动后立即生效并显示 HUD 徽章与 toast「获得X的营地祝福「Y」！本关内持续生效。」；焰焰的「余烬援护」每 10 秒自动向最近敌人/守护者射出 1 枚追踪余烬弹（1 点伤害、命中即消散、初始 0.8s 待发）；`activeCompanions / guestCompanions` 仍恒为空（伙伴不出战、不入队、无同行绘制）；祝福仅在本关生效，回首页、重开或换关即清 |

**通用化**：四位营地伙伴各自的 `aid` 通过同一套逻辑成为营地祝福——

| 伙伴 | 营地 | 祝福（`aid.name`） | 效果（`Companions.js`） | 互动后初始计时 |
| --- | --- | --- | --- | --- |
| 苔苔 MOSS | 微光森林 `camp_forest` | 生命之叶（`heal`） | 每 24 秒，生命未满时恢复 1 点生命 | 1.2s |
| 霜霜 FROST | 冰雪洞穴 `camp_ice` | 霜晶庇护（`shield`） | 每 20 秒，披上 1.2 秒霜晶庇护抵挡下一次伤害 | 0.8s |
| 焰焰 EMBER | 烈焰火山 `camp_volcano` | 余烬援护（`bolt`） | 每 10 秒，向最近的敌人或守护者射出 1 枚余烬弹（1 点伤害） | 0.8s |
| 云云 AERI | 苍穹之境 `camp_sky` | 风之托举（`jump`） | 常驻：本关内额外 +1 次空中跳跃（最多三段跳） | 即时（`_refreshMaxJumps()`） |

---

## 二、火山关重排（`src/game/levels/VolcanoLevel.js` / `src/game/Journey.js`）

### 2.1 坐标对照（9.0 → 9.1）

| 项目 | 9.0 | 9.1 | 说明 |
| --- | --- | --- | --- |
| `CAMPS.volcano.x / w / y` | 4800 / 240 / 404 | **4400 / 240 / 404** | 高台营地 4400–4640 |
| `CAMPS.volcano.partnerX` | 4900 | **4520** | 焰焰站在营地中间 |
| 熔岩巨龙 `boss.x` | 4460 | **4950** | 王座位于营地之后 |
| 巨龙活动范围 `minX–maxX` | — / 5040 | **4780–5100** | `ENEMY_TWEAKS.volcano.boss.maxX = 5100` |
| `BOSS_TRIGGER_X` | 4290 | **4720** | 跨过营地（4640）之后才唤醒 |
| `BARRIER_DEF.x / width` | 5040 / 30 | **5260 / 30** | 熔岩屏障移到王座末尾之后 |
| 检查点 `cp_3.x` | 4950 | **4400** | 营地入口（复活点不再落在巨龙身上） |
| 落石 `rock_8` 中心 x | 4460 | **5020** | 原位置会落进新营地安全区，随迁至王座竞技场 |
| 余烬怪 `ember_4` | `cx 4060, range 340` | **`cx 3960, range 260`** | 进攻半径远离营地（安全半径 ≥ 220） |
| 路段 `volcano_s10` | `magma(4210, 4160, 4270)` | **`magma(4090, 4020, 4200, 4, { elite: true })` + `bat(4050, 200, 2)`** | 左移出营地安全区，路段总数与精英数不变 |
| `GATE_DEF` / `VOLCANO_WORLD_WIDTH` | 6020 / 6064 / 6200 | 不变 | 屏障解除后仍可走到火山口之门 |
| 其余 | `spike_3 3940`、`vent_7 4010`、`boulder_2 3860–4140`、`rock_6 3980 / rock_7 4090 / rock_9 4760`、`magma_3 3840–4130`、`bat_3 cx 3960`、`volcano_memento_3 (4680,272)`、`fruit_6 (4000,312) / fruit_7 (4690,252) / fruit_8 (6060,386)`、`platform_14 (4640,300,120 ember)`、`platform_15 5300…`、金币行、`vent_8 5360`、`vent_9 5760`、`cp_0 120 / cp_1 1770 / cp_2 3860` | 保持 | `5.3 / 5.4` 全五关安全半径断言通过 |

### 2.2 区域流

`crater`（3800–6200）内新顺序：**主路战斗（… magma_3 / ember_4 / bat_3 / s10）→ 检查点 `cp_3` 与营地高台 4400–4640（焰焰 4520）→ 触发线 4720 → 熔岩巨龙王座 4780–5100 → 熔岩屏障 5260 → 平台 / 金币 / 火山口之门 6020**。

- 既不在营地安全区内放敌人：`ember_4` 中心到 4520 距离 560 ≥ `range + 60`（320），`volcano_s10` 岩浆怪中心到 4520 距离 550、巡逻右端 4200 的威胁距离 4280，安全余量 240 ≥ 220；
- 落石 `rock_8` 移至 5020，位于王座竞技场内（仍受 `5.4` 机关检查 ±60px 范围 `4900–5300` 内，远离营地）；
- 检查点横幅在踏上营地时弹出（`cp_3` 位于营地入口平台左侧），存档 / 复活落在 4400 - 13 = 4387，不再跳过营地或落进巨龙攻击范围。

---

## 三、营地祝福系统

### 3.1 数据与状态（`Balance.js` / `Game.js`）

- `Balance.CAMP_BLESSING = true`（新导出；`PARTNER_CAMP_ONLY` 仍为 `true`，`COMBAT_ONLY = false`）；
- `Game.campBuff`：当前生效的营地祝福伙伴 id（`'moss' | 'frost' | 'ember' | 'aeri' | null`）；
- `_startFreshRun()` 的 `freshRun.campBuff = null`；`_beginGame()` 重置 `campBuff = null`，`_initJourney()` 仅在 `CAMP_BLESSING && run.campBuff === campDef.partnerId` 时恢复，并 `_refreshMaxJumps()`；`returnToHome()` 清空；
- `_syncRun()` 写入 `run.campBuff = CAMP_BLESSING ? this.campBuff || null : null`；
- `SaveSystem.sanitizeRun()` 校验：`const campBuff = campDef && raw.campBuff === campDef.partnerId ? raw.campBuff : null;` 并写入清洗结果（脏档 / 错关伙伴 id 一律置 `null`）。

### 3.2 交互即授予（`talkToPartner()` → `_grantCampBlessing(camp)`）

1. 首次相遇（`camp.met === false`，弹出 `meet_*`）或日常闲聊（`camp.met === true`，弹出 `camp_*`）都会在对话开始前调用 `_grantCampBlessing(camp)`；
2. 效果：`campBuff = campDef.partnerId`；`companionTimers[partnerId] = aid.key === 'heal' ? 1.2 : 0.8`（云云 `jump` 例外，直接 `_refreshMaxJumps()`）；`_eonEvent('blessing:' + id)`；播放对应音效（`companionHeal / companionShield / companionBolt / doubleJump`）；漂浮字 `${aid.name}！`；粒子 `spawnBurst`；toast「获得X的营地祝福「Y」！本关内持续生效。」；`_syncRun()` 与 `_updateHud()`；
3. 同一关内重复闲聊会保持同一祝福（不叠加、不刷新为其他伙伴）。

### 3.3 生效方式（`_aidList / _updateCompanions / _updateCompanionBolts / _refreshMaxJumps`）

- `_aidList()`：`COMBAT_ONLY` → `[]`；`PARTNER_CAMP_ONLY` → `CAMP_BLESSING && this.campBuff ? [this.campBuff] : []`；
- `_updateCompanions(dt)`：`COMBAT_ONLY` 清空返回；`PARTNER_CAMP_ONLY` 下先清空 `activeCompanions / guestCompanions`（不出战、不入队、无同行绘制），再按 `_aidList()` 结算祝福计时与效果；
- `_updateCompanionBolts(dt)`：仅 `COMBAT_ONLY` 早退，余烬弹在营地祝福下同样追踪、命中扣 1 点生命并触发受击表现；
- `_refreshMaxJumps()`：`maxJumps = MAX_JUMPS(2) + (CAMP_BLESSING && campBuff === 'aeri' ? 1 : 0)`；
- 主循环 `updatePlaying` 在 `_updateEonFields(dt)` 之后调用 `_updateCompanions(dt)` 与 `_updateCompanionBolts(dt)`（仅在 `playing` 且不在正式剧情对话阶段时推进，和敌人 / 机关冻结规则一致）。

### 3.4 可观测接口

- `getHudInfo().blessing` → `{ partnerId, partnerName, key, name, cooldown, desc, left }` 或 `null`；
- `debug.snapshot()` 新增 `campBuff` 与 `blessing`；
- `debug.balance()` 新增 `campBlessing: true`；
- HUD `#hud-blessing`（`.blessing-chip`，位于营地提示下方）：显示 `余烬援护 · 焰焰` 等「祝福名 · 伙伴名」，`title` 悬停说明「营地祝福「余烬援护」（焰焰）：每 10 秒……」，`aria-label` 同步；无祝福时隐藏。

### 3.5 HUD 与文案（`index.html` / `src/ui/GameUI.js` / `src/styles/style.css`）

- 新增 HUD 徽章 `#hud-blessing`（橙红描边 + ✦ 图标 + 复用 `camp-chip-pop` 入场动画；小屏与 `prefers-reduced-motion` 适配）；
- 帮助弹层「伙伴营地」标签改为「伙伴营地 · 营地祝福」，说明首次相遇 / 日常闲聊后本关获得生命之叶 / 霜晶庇护 / 余烬援护 / 风之托举、本关内生效、重开或换关即清、伙伴不出战不入队；
- `help-tips` 新增「营地祝福」条目；
- 设置提示、页面标题、meta description、版本徽章与 Logo 副标统一为 **9.1 · 心火**（标语仍为 `THE JOURNEY SHINES — A Tiny Dinosaur, A Big Adventure.`）；`package.json` `9.1.0`。

---

## 四、测试与验证（`tests/smoke.mjs`）

- 由 9.0 的 301 项升级为 **309 项 / 15 节**（新增 8 项，修改 7 项断言）：
  - 版本口径：`1.1`（标题 / meta 含 9.1 心火）、`1.2`（徽章 9.1 · 心火 / 副标 · 心火 / 标语）、`1.18`（设置提示 9.1 · 心火 + 营地祝福）、新增 `1.17c`（操作说明含营地祝福 / 四祝福名 / 本关 / 不出战）；
  - 数值总闸：`3.13` 追加 `bal.campBlessing === true`；
  - 9.1 火山重排与营地祝福：`5.15`（数值顺序：营地 4400–4640 / 焰焰 4520 在 boss 4950 / minX 4780 前、cp_3 4400、rock_8 5020、`CAMP_BLESSING` 开、`PARTNER_CAMP_ONLY` 仍开）、`5.16`（运行时布局：camp / boss / trigger 4720 / barrier 5260 / cp3 / rock8 / 巨龙沉睡）、`5.16b`（4660 仍沉睡；4740 跨过 4720 才唤醒并播 `boss_lava_intro`）、`5.17`（互动前无祝福、HUD 隐藏、无计时、二段跳 2）、`5.18`（跳上台按 E → `meet_volcano`、`campBuff=ember`、`余烬援护 · 焰焰`、HUD 显示与 title、toast、XP +15、`run.campBuff=ember`、伙伴仍不出战）、`5.19`（冷却归零自动发射 1 枚余烬弹、命中 3→2、进入下一轮冷却）、`5.20`（回首页 `campBuff=null`；重开火山关为新一局、无祝福残留、已相遇记录保留）；
  - 适配：`11.x wakeAt.volcano` 4330 → **4740**（新触发线 4720 之后）；`13.6` 追加 `dirtyRun.campBuff === null`；`13.8` 玩家 x 范围 `>4800 && <5100` → **`>4300 && <4500`**（新 `cp_3` 4400，复活点 4387）。
- **本地生产构建预览**（`npm run build` 后 `vite preview` `http://127.0.0.1:4173/`）：**连续三轮全绿 309 / 309 × 3**（`tests/smoke_run1.log` ~ `run3.log`，EXIT=0）；
- **线上回归**（`DINO_URL=https://green-dino-dev.github.io/Dino-Adventure/`）：**309 / 309，失败 0**（`15.1` 0 未捕获异常、`15.2` 0 `console.error`、`15.3` 0 资源失败、`15.4` 3 个页面均识别游戏实例）；
- 线上部署校验：`curl` 抓取线上 `index.html`（LF 归一）与 `dist/index.html` 一致；`assets/index-3sERKy9l.css`、`assets/index-C6JliPCO.js` sha256 与本地 `dist/assets/` 逐字节一致。

### 4.1 已验证的数值 / 行为要点

- 布局：`LAYOUT camp.x=4400 / partnerX=4520 / boss.x=4950 / minX=4780 / maxX=5100 / trigger=4720 / barrier=5260 / cp_3=4400 / rock_8=5020`；
- 互动前：`campBuff=null, blessing=null, #hud-blessing hidden, companionTimers={}, companions=[], maxJumps=2`；
- 跳上营地（4520-13, 404-42）按 E：`dialog=meet_volcano, met=true, campBuff=ember, blessing={partnerId:ember, partnerName:焰焰, key:bolt, name:余烬援护, cooldown:10, left:≈0.8}, #hud-blessing 可见（余烬援护 · 焰焰 + title）, toast=获得焰焰的营地祝福「余烬援护」！本关内持续生效。, xp +15, run.campBuff=ember`；
- 余烬援护实战：`setCompanionTimer('ember',0) + companionTick(0.12)` → `bolts=1`、`timer≈9.92`；追踪弹命中目标 hp 3 → 2，`bolts=0`，冷却进入 10s 周期；
- 新布局唤醒：`tp 4660 → bossAwake=false / bossState=sleep`；`tp 4740 → bossAwake=true / bossState=active / dialog=boss_lava_intro`；
- 重开清空：回首页 `campBuff=null`；再入火山关 `campBuff=null, blessing=null, hidden=true, timers=0`（`met=true` 为已相遇记录，属预期）。

---

## 五、数值与兼容性

- **不改数值基线**：关卡倍率（1.00 / 1.15 / 1.30 / 1.45 / 1.70）、试炼 / 路段倍率、硬上限（总倍率 3.0 / Boss 120 / 三守护者 270 / 精英 24 / 小怪 20 / 段数 5 / 试炼 5 / 旅者 Lv.30）、四力与商店价格全部不动；`checkBalanceInvariants()` 仍为空；
- **存档兼容**：存档键仍为 `dino-adventure-save-v1`；新增字段仅 `run.campBuff`（进行中存档内、可选，旧档缺省 `null`）；其余字段沿用 9.0，旧存档全部可读；`sanitizeRun` 对非法 `campBuff` / 错关伙伴 id 自动清洗为 `null`；
- **不出战约束保持**：`PARTNER_CAMP_ONLY = true` 未变，`activeCompanions` / `guestCompanions` / `party` 仍恒为空；营地祝福不是「伙伴同行」，只是本关内的一次性营地增益，回首页 / 重开 / 换关即清；
- **依赖未变**：运行时 0 第三方依赖；devDependencies 仍仅 `vite ^8.4.5`、`playwright-core ^1.66.1`。

### 文件清单（功能提交 `9c23b7a`）

| 文件 | 改动 |
| --- | --- |
| `src/game/levels/VolcanoLevel.js` | `cp_3` 4400、`rock_8` 5020、`BARRIER_DEF 5260`、`BOSS_TRIGGER_X 4720`、`ember_4` (3960, range 260)、boss `x 4950 / minX 4780 / maxX 5100` 与注释 |
| `src/game/Journey.js` | `CAMPS.volcano` 4400 / partnerX 4520、`VOLCANO_SEGMENTS.volcano_s10` 左移（magma 4090, 4020–4200 elite + bat 4050）、`ENEMY_TWEAKS.volcano.boss.maxX 5100` |
| `src/game/Balance.js` | 新增 `CAMP_BLESSING = true` 与顶部 9.1 摘要、`MAX_JUMPS` / `PARTNER_CAMP_ONLY` 注释 |
| `src/game/Game.js` | `campBuff` 字段、`_grantCampBlessing`、`_blessingHud`、`talkToPartner` 调用、`_aidList / _refreshMaxJumps / _updateCompanions / _updateCompanionBolts / updatePlaying` 接线、`_initJourney` 恢复、`_startFreshRun / _beginGame / returnToHome` 清空、`_syncRun` 写入、`getHudInfo().blessing`、`debug.balance().campBlessing`、`debug.snapshot().campBuff / blessing` |
| `src/game/SaveSystem.js` | `sanitizeRun` 校验并保留本关 `campBuff`（import `getCamp`） |
| `src/ui/GameUI.js` | `hudBlessing / hudBlessingText` 元素映射（`_ids` 列表补齐）与 `updateHUD` 徽章显示 / 隐藏 / title |
| `src/styles/style.css` | `.blessing-chip` 样式（橙红描边、动画复用、小屏与减弱动效适配） |
| `index.html` | 9.1 心火标题 / 徽章 / 副标 / meta / 设置提示；`#hud-blessing` 徽章；「伙伴营地 · 营地祝福」条目与 help-tips 营地祝福条目 |
| `package.json` | `version 9.1.0`、description 更新 |
| `tests/smoke.mjs` | 版本 / 布局 / 营地祝福测试（301 → 309 项） |

### 本轮文档（同批提交）

- `docs/9.1/DELIVERY_REPORT.md`（本文件）、`docs/screenshots/9.1/`（5 张：`01-volcano-camp-before-dragon.png` 营地在巨龙前、`02-camp-blessing-hud.png` 互动后 HUD 祝福徽章、`03-ember-bolt.png` 余烬援护发射、`04-boss-arena.png` 王座迎战、`05-home-91.png` 9.1 首页）
- 更新 `CHANGELOG.md`（新增 `## [9.1.0 · 心火]`）、`README.md`、`GAME_DESIGN_DOCUMENT.md`（新增 §24）、`PROJECT_STATUS.md`

---

## 六、风险与后续建议

1. **真机未人工验收**：营地祝福的 HUD 徽章、余烬弹表现只在桌面 Chromium（1280×720）与移动模拟验证，未在真机人工试玩；
2. **数值手感**：余烬援护每 10 秒 1 点伤害对普通怪（2–3 血）与精英（24 血）影响偏温和，对 Boss 战属于稳定补刀；如希望更「有感」，只调 `Companions.js` 中 `ember.aid.cooldown` 或新增伤害参数，不动 `Balance` 基线；
3. **祝福仅本关**：按「它那一关就可以加那个 buff」实现为仅本关生效，回首页 / 重开 / 换关即清；若后续希望跨关携带，可把 `campBuff` 从 `run` 提升到 `save`，并同步 `sanitizeRun` 与测试；
4. **文案一致性**：`Dialogues.js` 的 `meet_volcano / camp_volcano` 文案未描述「在龙的后面 / 前面」的位置，与新布局不冲突，未改动；
5. **截图说明**：`03-ember-bolt.png` 以「余烬援护！」飘字、余烬弹与目标史莱姆呈现发射瞬间；受击掉血以 `5.19` 断言（3 → 2）为准。

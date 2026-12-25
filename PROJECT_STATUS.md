# PROJECT STATUS — DINO ADVENTURE · 旅途之心

> 更新时间：2026-12-25（GMT+8）｜维护：EP / 制作人办公室
> **任何任务的第一步：先读本文件**，再读任务卡与相关文档；不要重新扫描整个仓库。
> 事实优先级：代码与实际测试结果 > 本文件 > 其他文档。发现不一致时先核实并更新本文件。

---

## 1. 一眼看板

| 项目 | 当前值 |
| --- | --- |
| 品牌定位 | 以小恐龙「豆豆 THE LITTLE ONE」为核心角色的原创游戏 IP；世界名 **PRIMORDIA · 初生纪元**（`WORLD_BIBLE.md`）；创作原则：角色优先于数值、体验优先于内容数量、探索优先于重复刷关、情感连接优先于奖励、艺术统一优先于堆砌 |
| 线上版本 | **Dino Adventure 6.2.0「旅途之心」**（功能提交 `27bd1e7`；文档随本次交付同批提交；Actions run `51713997416`，2026-12-25 约 11:04（北京时间）；线上回归 **430 / 430**） |
| GitHub 仓库 | <https://github.com/green-dino-dev/Dino-Adventure>（Public，默认分支 `main`） |
| 公网地址 | <https://green-dino-dev.github.io/Dino-Adventure/>（线上 index / CSS / JS sha256 与本地 `dist/` 一致，线上回归 430 / 430 通过） |
| 当前阶段 | **6.2「旅途之心」**（6.1 视野修订 + 6.2 体验优化）：新增**统一游戏状态机**（`getGameState / canPlayerAttack`）——对话阶段敌人停手时玩家同样不能攻击（修复剧情期攻击漏洞）；**伙伴安全互动**（激烈战斗中暂缓相遇对话）与**伙伴展示区**（立绘待机动画 / 默契等级 / 日常台词）；**枯寂终局三阶段**（回响之影 → 双影共鸣 → 源核真形，阶段间回复 1 点生命 + 清弹幕 + 1.2 秒缓冲）；Boss 战隐藏键位提示。6.1 内容：不删减任何 6.0 机制（对话阶段冻结战斗 / 途中相遇与同行助力 / 试炼 Lv.1–5 / 连击与打击感 / 手机全屏与触屏适配 / 59 段对话），只重做战场呈现——**伙伴不再在战场绘制**（相遇点仅保留约 12px 微光，助力照常并通过 toast / 飘字 / 粒子提示）、**对话框改为贴底极简单行字幕条**（桌面落在地面土层带内不遮角色，手机位于顶部 HUD 下方不挡按键）、**移除「对话阶段 · 敌人停手」徽章** |
| 自动化测试基线 | **430 / 430 通过**（2026-12-25；6.2 最终测试文件（新增 8j 共 7 项）对本地生产构建预览连续三轮全绿（第 1、2、3 轮，430 / 430）；Microsoft Edge / Chromium；0 未捕获异常 / 0 `console.error` / 0 子资源失败） |
| 技术栈 | Vite 8 + 原生 JavaScript（ESM）+ Canvas 2D + Web Audio；逻辑舞台固定 960×540，CSS 缩放适配 |
| 依赖 | 运行时 **0** 第三方依赖；devDependencies 仅 `vite ^8.4.5`、`playwright-core ^1.66.1`（6.1 / 6.2 未新增任何依赖） |
| 存档 | `localStorage` 键 `dino-adventure-save-v1`（仅本地，不跨设备）；6.0 新增 `levels[id].clears`（通关次数 0–99，驱动试炼等级）、`run.guests`（本关同行伙伴 id，去重过滤截断 4 位）；5.0 的 `party` / `dialogSeen`、4.0 的 `levels.genesis` / `companions` / `endingSeen` 保留 |
| 构建产物 | `dist/index.html` 35,716 B（35.7 kB，sha256 `c1303dc1…`）、`dist/assets/index-DwZAjpXb.css` 78,586 B（78.6 kB，`559c67ad…`）、`dist/assets/index-r82M22p6.js` 456,422 B（456.4 kB，`a4118d52…`）（6.2 构建值） |
| 部署 | `.github/workflows/deploy-pages.yml`：push `main` 或手动触发 → `npm ci` + `npm run build` → GitHub Pages。**推送 `main` = 自动发布** |
| 许可证 | 尚未添加 `LICENSE`（README 已注明） |

---

## 2. 当前游戏基线（6.1 / 6.2，改动前必须保护）

- **五大世界全部可玩**（`Progression.js` `WORLDS` 5 项 / `Levels.js` 5 关）：

  | 世界 | 关卡名 | 状态 | 头目（标准生命） | 途中相遇 | 关键机制 |
  | --- | --- | --- | --- | --- | --- |
  | WORLD 01 VERDANTIA 远古翡翠森林 | 微光森林（宽 7300） | ready | 遗迹守卫·苔藓巨像（ROOTGUARD）18 | 苔苔 `x=5110` | 深坑 / 尖刺 / 滚刺球 / 隐藏宝箱 |
  | WORLD 02 GLACIERA 永冻冰川 | 冰雪洞穴（宽 5240） | ready | 冰霜巨兽（FROST TITAN）24 | 霜霜 `x=3590` | 冰面惯性 / 冰柱 / 可融冰块 / 冰晶钥匙 |
  | WORLD 03 IGNISIA 烈焰火山 | 远古火山（宽 6200） | ready | 熔岩巨龙（MAGMA BEAST）34 | 焰焰 `x=2255` | 熔岩池 / 地脉喷口 / 落石 / 熔岩巨石 |
  | WORLD 04 AETHERIA 苍穹之境 | 苍穹之境（宽 6400） | ready | 苍穹巨鹏（SKY SENTINEL）36 | 云云 `x=3480` | 浮空岛 / 裂谷 / 移动云台 / 上升气流 / 风之羽×3 / 风灵 / 雷云 / 落雷 / 旋风 |
  | WORLD 05 GENESIS SANCTUARY 生命源境 | 生命源境（宽 5600） | **ready（终章）** | 枯寂 · THE WITHERING（内部 `variant:'eon'`）40（6.2 起单场三阶段：回响之影 / 双影共鸣 / 源核真形） | — | 残响之灵 ×7 / 侵蚀领域 / 归寂屏障 / 新生之门 / 伙伴同行（最多 2 位）/ 守护者与伙伴对话 / 结局「归寂回响」 |

- **终章「生命源境」**（`GenesisLevel.js`）：3 区域 寂静回廊（0–1900）/ 回响之径（1900–3900）/ 源核之心（3900–5600）；17 块悬空根须台（竞技场高台 4040 / 4300 / 4560）；8 颗星星果实；93 金币；隐藏宝箱 2660,316；检查点 110 / 1880 / 3840 / 5150；10 个敌人（`slime_g1/g2` hp 3、`echo_1..3` hp 3、`echo_4..7` hp 4、Boss `eon`）；归寂屏障 x4870 宽 30；新生之门 x5450 宽 132 / 触发 5496；`bossTriggerX 3900`；`parTime 360`、`clearBonus 180`、`music:'genesis'`。
- **枯寂 · THE WITHERING**（`variant:'eon'`，124×100，40 HP，场地 x∈[4000,4700]）：阶段 1（hp > 2/3）`slam → burst → strike → field`；阶段 2（hp ≤ 2/3）`slam → burst → strike → burst → field → strike`，回响弹 9 发、侵蚀领域 5 圈；阶段 3（hp ≤ 1/3）`slam → burst → strike → field → burst → slam → strike → field`，前摇 ×0.88、回响弹 11 发、侵蚀领域 7 圈、前摇飘字带「真形·」前缀；前摇基数 0.40–0.56s（阶段 2/3 另有倍率）；阶段切换回调 `Game.onEonBossStage`（回复 1 点生命、清空敌方弹幕与侵蚀预警、1.2 秒缓冲无敌、震屏 / 音效 / 粒子 / 飘字 / toast）；`phase2`（≤50%）仍触发「执念」台词与伙伴鼓励；事件 `telegraph:<atk> / dive / slam / burst / field / strike / crash`；平息后屏障与门开启、生命 +1、图鉴 `boss_eon`、toast「枯寂散去了！归寂屏障消散，向右穿过新生之门！」。
- **对话系统**（`Dialogues.js` + `Game.js`）：**59 段对话**（世界 5 / 见闻 15 / 伙伴 24 / 守护者 15；`DIALOGUE_TOTAL = 59`）；世界旁白 `world_*`、出战伙伴同行 `travel_*`、区域见闻 `lore_*`、守护者三段 `boss_*_intro / phase2 / outro`、二阶段鼓励 `cheer_*`（瞬时、不收录）、**途中相遇 `meet_*`（6.0 新增 4 段，各 4 句，`category:'companion'` + `companionId`）**；已收录写 `save.dialogSeen`。
- **对话阶段（6.0）**：`isDialoguePhase()` = `state==='playing'` 且正在播放非 `lore`、非 `transient` 的对话。冻结：计时 `runTime`、小怪 / Boss / 机关 / 敌方弹幕 / 命中判定；`damagePlayer()` 返回 `false`；界面（6.1 起）极简字幕条 `#dialog` + 行内 `#dialog-skip`「跳过本段 ▸▸」+ 舞台 / HUD `is-dialog-phase`（`#hud.has-dialog` 隐藏键位提示；`#dialog-phase` 徽章已移除）；跳过 / 播完给 0.7 秒无敌；`_prioritizeDialogue()` 让剧情对话顶掉见闻；`_onBossDefeated` 跳过未播完的初醒 / 执念并优先「和解」。区域见闻与瞬时鼓励不冻结战斗。
- **途中相遇与同行伙伴（6.0）**：`Encounters.js`（`ENCOUNTER_RANGE = 78`）；`encounter.state` `waiting → talking → joined`；`_joinGuest(cid)` 写入 `guestCompanions`、`run.guests`、设助力计时器、`_refreshMaxJumps()`、飘字 + 粒子 + toast；`_aidList()`：终章 = `activeCompanions`，其他世界 = `guestCompanions`；`_refreshMaxJumps()`：出战 ∪ 同行含 `aeri` 即 `maxJumps = 3`；6.1 起 `Renderer` 不再绘制伙伴，相遇点仅绘制约 12px 金色微光（呼吸脉动 + 中心亮点），加入与助力靠 toast / 飘字 / 粒子提示。
- **试炼难度（6.0）**：`MAX_TRIAL_TIER = 5`、`getTrialTier(save, levelId) = min(clears, 5)`、`tierHpMul(t) = 1 + 0.25t`、`tierRewardMul(t) = 1 + 0.3t`；`_startFreshRun` / `_beginGame` 应用生命倍率（`BOSS_HP_CAP = 120`）；`_triggerVictory` 计算 `trialBonus` 与 `clears`；HUD `#hud-trial`、结算「试炼 Lv.n +N」、首页记录行、世界地图、关卡卡 `.level-trial` 展示；脏存档 / 旧档清洗。
- **爽快战斗（6.0）**：`combo = { count, timer: 2.4, best }`（命中累加、超时或受伤清零）；HUD `#hud-combo`（≥2 显示「×N」+ `scaleX` 进度条、≥10 `is-hot`）；5 / 10 / 20 / 35 连赞美飘字 + 震屏；`heavy` 命中返还 0.09 秒冷却；顿帧 melee 0.065 / dash 0.07 / Boss 0.03 / 击破 0.035；冲击波 40 / 62 / 52；Boss 硬直「破绽！」。
- **手机适配（6.0）**：`ViewportManager.toggleFullscreen() / enterImmersive() / getImmersive()`；`--tb-boost = clamp(0.7 / scale, 1, 1.32)`；`#btn-fullscreen`、`#btn-rotate-fullscreen`、`#btn-rotate-continue`、`#rotate-status`；小屏横屏（`max-height: 420px`）HUD 按钮高 52px、触控按钮 ≥ 48×48、跳过按钮 ≥ 60×28；6.1 触屏对话字幕 `top: 86px`（顶部 HUD 下方，实测 300×34 @ (134,54)）、对话阶段 `boss-bar` 暂让位隐藏、区域名牌不再换位；`debug.viewport()` / `debug.immersive()`。
- **伙伴同行**（`Companions.js`）：`PARTY_LIMIT = 2`；苔苔 MOSS（生命之叶 / 24s / 回 1 血）、霜霜 FROST（霜晶庇护 / 20s / 1.2s 护盾）、焰焰 EMBER（余烬援护 / 10s / 追踪余烬弹 1 伤害）、云云 AERI（风之托举 / 常驻 / 三段跳）；首次通关对应世界加入并自动排入出战（满员接替最早加入者）；老存档默认最近两位（焰焰、云云）；出战伙伴在所有世界触发专属对话（6.1 起不再在战场绘制），同行助力在终章只来自出战伙伴、在其他世界来自本关同行伙伴。
- **手册第 6 页签「故事 / STORY BOOK」**：汇总「已收录对话 n / 59」；5 张世界篇章卡片；`.eon-card` 第五种力量 EON；59 条对话回顾；页脚「枯寂不是敌人，也不是谁制造出来的怪物……愿意倾听，是这场冒险真正的钥匙。」
- **结局画面「归寂回响」**：终章结算 520ms 后覆盖呈现（`#overlay-ending`）；标题「爱，是生命最伟大的进化」；四伙伴芯片；两段独白；四位伙伴尾声卡片 `#ending-epilogue` + 最终落点 `ENDING_FINAL_LINE`；「重游终章 REPLAY」/「回到首页 HOME」；关闭（含 `Esc`）写 `endingSeen:true`。
- **成长与进化**：EVOLUTIONS 3 阶、UPGRADES 3 项、SKILLS 5 项；`ENEMY_CODEX` 13 条、`BADGES` 11 枚。
- **测试基线**：`tests/smoke.mjs` **430 项**（5.0 为 391 项；6.0 新增 8i「6.0 同行之心」32 项 → 423 项；6.1 把 8i 中桌面对话阶段 / 手机 568×320 对话阶段 2 项改为极简字幕条口径与不遮挡断言；6.2 新增 8j「6.2 旅途之心」7 项 → 430 项）。
- **6.1 视野修订**：`Renderer` 移除 `drawCompanion / COMPANION_SLOTS` 导入与伙伴 / 相遇大精灵绘制（改为 12px 微光）；`index.html` 删除 `#dialog-phase`，`#dialog-box` 作极简字幕条；`style.css` `.dialog` 桌面 `bottom: 6px; width: min(860px, 90%)`、触屏 `top: 86px; width: min(520px, 64%)`、`.hud.has-dialog .hud-tip { display: none }`、触屏对话阶段 `.boss-bar { display: none }`；`GameUI.showDialogLine / hideDialog` 维护 `has-dialog` 与 `is-dialog-phase`；`package.json 6.1.0`、`<title>` / meta / 首页徽章「6.1 · 清爽视野」。
- **6.2 旅途之心基线**：`Game.getGameState()`（`menu / combat / dialogue / cutscene / paused / victory / defeat`）与 `canPlayerAttack()`——对话阶段敌人停手的同时玩家不能出手（`Dinosaur.update` 吞 `attack / fire / dash / shield` 并清空挥到一半的招式，`_updateMelee / _updateDashHit / _hitEnemy / _updateProjectiles` 统一守卫）；`combatTimer`（2.5 秒）与 `_inHotCombat()` 控制激烈战斗中暂缓伙伴相遇对话；`onEonBossStage` 与 `Enemy.bossStage`（生命 >2/3 / ≤2/3 / ≤1/3 三阶段）；伙伴展示区（`_companionBond / _companionShowcaseHtml / _startCompanionPreview`，`COMPANIONS[].daily`）；`#hud.has-boss` 隐藏 `.hud-tip`；`package.json 6.2.0`、`<title>` / meta / 首页徽章「6.2 · 旅途之心」。
- **调试接口**：`window.__DINO__.debug` 在 5.0 基础上新增 `viewport() / immersive()`；`snapshot()` 新增 `dialogPhase / combo / trialTier / enemyHpMul / guests / encounter`；`getHudInfo()` 新增 `trial / combo / dialogPhase / guest`。

> 详细玩法、操作与部署说明以 `README.md` 为准；世界观以 `WORLD_BIBLE.md` 为准；玩法设计以 `GAME_DESIGN_DOCUMENT.md` 为准；6.0 专项设计以 `docs/6.0/GAME_DESIGN.md` 为准；6.1 修订说明以 `docs/6.1/DESIGN_NOTE.md` 为准。

---

## 3. 6.2 路线图状态（旅途之心）

| 阶段 | 内容 | 状态 | 证据 / 备注 |
| --- | --- | --- | --- |
| PHASE 1 | 项目检查与问题定位（git / 未完成任务 / 代码审查 / 关卡统计） | **已完成** | 基线 `7f8fb3b`；`docs/2.0/`、`docs/ai_team/` 未改动未暂存；见 `docs/6.2/DELIVERY_REPORT.md` |
| PHASE 2 | 统一状态机、对话期攻击 Bug 修复、输入恢复、伙伴安全互动、Boss 战 HUD 减负 | **已完成** | `Game.js`（`getGameState / canPlayerAttack / _inHotCombat / onEonBossStage`）、`Dinosaur.js`、`GameUI.js`、`style.css` |
| PHASE 3 | 伙伴展示区（立绘待机动画 / 默契等级 / 日常台词 / 切换） | **已完成** | `Companions.js`（`daily`）、`GameUI.js`（`_companionShowcaseHtml / _startCompanionPreview`）、`style.css` |
| PHASE 4 | 枯寂终局三阶段（回响之影 → 双影共鸣 → 源核真形）+ 阶段间恢复 | **已完成** | `Enemy.js` `_updateEonBoss`、`Game.js` `onEonBossStage / onEonBossBurst / onEonBossField / onEonBossTelegraph`；探针实测 40→26→13→击败 |
| PHASE 5 | 关卡加长 / 加波次 / 全五关难度重排 / 三场独立 Boss | **未纳入本版** | 现有 423 项测试对敌人数量与 Boss 血量强断言，改造成本超出本次预算；替代方案见 `docs/6.2/DELIVERY_REPORT.md` |
| PHASE 6 | 测试与发布（8j 7 项、既有测试加固、构建、线上回归） | **已完成** | 本地三轮全绿（第 1、2、3 轮，430 / 430）；功能 `27bd1e7`、文档随本次交付同批提交、Actions run `51713997416`、线上 430 / 430 |

## 3b. 6.1 路线图状态（清爽视野）

| 阶段 | 内容 | 状态 | 证据 / 备注 |
| --- | --- | --- | --- |
| PHASE 0 | 审查 6.0 战场呈现遮挡来源 + 受保护目录 | **已完成** | 基线 `7f8fb3b`；`docs/2.0/`、`docs/ai_team/` 未修改、未暂存；`docs/6.1/DESIGN_NOTE.md` |
| PHASE 1 | 伙伴离开战场（`Renderer.js` 移除跟随 / 相遇绘制，改 12px 相遇微光） | **已完成** | `Renderer.js`；`node --check` 通过；探针 `probe61d` 确认相遇点仅微光、加入后 `guests:["moss"]` |
| PHASE 2 | 极简字幕条（`index.html` / `GameUI.js` / `style.css`） | **已完成** | 删除 `#dialog-phase`；`.dialog` 贴底单行；`has-dialog` 隐藏 `.hud-tip`；`showDialogLine / hideDialog` |
| PHASE 3 | 手机触屏字幕与 Boss 血条让位 | **已完成** | 探针 `probe61 / 61b / 61c`：568×320 字幕 300×34 @ (134,54)，与 HUD / 触控 / 技能栏无重叠；Boss 对话 `boss-bar` 隐藏 |
| PHASE 4 | 测试更新（8i 对话阶段 2 项改为字幕条口径 + 不遮挡断言） | **已完成** | `tests/smoke.mjs` 423 项（6.1 阶段基线）；6.1 阶段本地三轮全绿；`docs/6.1/QA_REPORT.md` |
| PHASE 5 | 文档同步 | **已完成** | `CHANGELOG.md`、`README.md`、`GAME_DESIGN_DOCUMENT.md`（§20）、`PROJECT_STATUS.md`、`docs/6.1/*`、`docs/screenshots/6.1/*`（12 张）；`WORLD_BIBLE.md` 正典未变（未改） |
| PHASE 6 | 提交 / 推送 / Actions / 线上回归 | **已完成**（与 6.2 合并发布） | 功能 `27bd1e7`、文档随本次交付同批提交、Actions run `51713997416`、线上 430 / 430；`docs/6.1/DELIVERY_REPORT.md` |

---

## 4. 单一事实源与文档体系

- 世界观：`WORLD_BIBLE.md`（5.0 正典 + 6.0 §12 途中相遇叙事定位；正典未变，6.1 未改）。
- 玩法设计：`GAME_DESIGN_DOCUMENT.md`（§18 5.0 增补、§19 6.0 增补、§20 6.1 视野修订增补）。
- 6.2 阶段报告（最新）：`docs/6.2/DELIVERY_REPORT.md`；归档截图 `docs/screenshots/6.2/`（2 张：伙伴展示区）。
- 6.1 阶段报告：`docs/6.1/`（`DESIGN_NOTE.md`、`QA_REPORT.md`、`DELIVERY_REPORT.md`）；归档截图 `docs/screenshots/6.1/`（12 张）。
- 6.0 阶段报告：`docs/6.0/`（`PROJECT_AUDIT.md`、`DESIGN_RESEARCH.md`、`ART_DIRECTION.md`、`GAME_DESIGN.md`、`TECHNICAL_PLAN.md`、`QA_REPORT.md`、`DELIVERY_REPORT.md`）；归档截图 `docs/screenshots/6.0/`（12 张）。
- 历史：`docs/5.0/`、`docs/4.0/`、`docs/3.0/`、`docs/2.1/`、`docs/2.2/` 保留原样；2.0 审查与组织文档 `docs/2.0/`、`docs/ai_team/` 在本轮保持**不修改、不暂存**。
- 改动规则：结论写入代码与测试，再同步文档；数值以 `src/game/config.js`、`Progression.js`、`Companions.js`、`Dialogues.js`、`Encounters.js`、`levels/*.js` 为准。

---

## 5. 待决策事项（需用户确认）

| 编号 | 议题 | 现状与建议 | 影响 |
| --- | --- | --- | --- |
| D-014 | 终章与叙事手感 | **已交付**（4.0 终章、5.0 对话 / 出战上限、6.0 对话阶段 / 途中相遇 / 试炼 / 爽快战斗、6.1 清爽视野、6.2 旅途之心）；建议下一轮做一次真人试玩，重点看 6.2 伙伴展示区、枯寂三阶段难度与关卡时长（第三关偏密、第四 / 五关偏短），再决定是否启动「关卡加长 / 五关难度重排 / 三场独立 Boss」专项 | 后续打磨方向 |
| D-015 | 谱系 Stage 04 ADULT / Stage 05 LEGENDARY | 仍标「后续版本」；建议作为外观 / 形态扩展而非数值放大 | 美术工作量、存档 `evo` 上限 |
| D-016 | 关卡类型扩展（隐藏 / Boss Challenge / Time Trial 等） | 6.0 的「试炼难度」已提供每关递进难度；独立模式入口仍未新增 | 模式入口、UI、测试量 |
| D-017 | 真机验收 | 仍未在真实 Android / iOS 设备人工实测（6.0 重点：全屏 / 方向锁定 / 刘海安全区 / 触控按钮手感 / 对话阶段布局；6.1 新增：顶部字幕在真机刘海 / 状态栏下的落点与跳过按钮可点性） | 移动端上线信心 |
| D-022 | 字幕条是否再精简 | 6.1 字幕条保留行内说话者名字与进度小字（便于判断谁在说话 / 还剩几句）；若真人试玩仍觉占位，可隐藏名字与进度、只留台词（改 1 条 CSS 规则） | UI 微调 |
| D-018 | 是否补充 `LICENSE` | 仓库公开但无许可证；需仓库所有者决定 | 开源合规 |
| D-019 | 是否增加 CI 自动测试 job | 当前 Actions 仅构建 + 部署；测试在本机 Edge 执行 | 回归保障 vs 部署时长 |
| D-020 | 线上回归与本机网络 | 本机访问 `github.com` / `github.io` 间歇 TLS 重置，推送与线上测试需代理 / 重试 | 发布效率 |
| D-021 | 试炼 Lv.5 上限与奖励曲线 | 当前生命 ×2.25 / 奖励 +150%；如玩家觉得后期过难可下调 `tierHpMul` 斜率或为 Lv.5 追加专属徽章 | 数值体验 |

---

## 6. 已知风险与限制

1. **真机未验证**：手机端（全屏 API、`screen.orientation.lock()`、刘海安全区、触控手感、小屏对话阶段布局）仅在 Chromium 移动模拟（568×320 横屏 / 390×844 竖屏，`isMobile` / `hasTouch`）下验证；模拟环境中方向锁定不可用，只覆盖了「已进入全屏 / 当前浏览器不支持」两条提示分支。
2. **iOS Safari 差异**：iOS 不支持 `screen.orientation.lock()` 且全屏 API 行为不同；当前通过「仍然竖屏继续」与状态行说明兜底，但仍需真机确认。
3. **试炼难度曲线未经真人试玩**：每关 +25% 生命 / +30% 奖励为线性设计；高试炼下小怪生命取整、Boss 生命上限 120 需实战校验手感。
4. **对话阶段与自动推进的节奏**：剧情对话冻结战斗后，自动推进时长（2.8–6.6 秒 / 句）可能让熟悉剧情的玩家觉得偏慢；已提供「跳过本段 ▸▸」，后续可考虑已读加速。
5. **浏览器覆盖有限**：自动化只在本机 Microsoft Edge（Chromium）执行；Firefox / Safari 未验证。
6. **本机网络不稳**：热点网络下 `github.com` / `github.io` 易超时或重置；push 需 `http.version=HTTP/1.1` 经代理重试，线上回归需 `DINO_PROXY`。
7. **推送即发布**：任何 push 到 `main`（含文档）都会触发 Pages 重建与部署。
8. **测试报告不入库**：`tests/screenshots/` 被 gitignore；归档截图在 `docs/screenshots/6.1/`（12 张，最新）、`docs/screenshots/6.0/`（12 张）与 `docs/screenshots/5.0/`（7 张）等。
9. **性能无量化基线**：未记录帧耗时 P95 / 长帧；6.0 新增内容全为 DOM / Canvas 程序绘制，无新增外部资源。
10. **存档仅本地**：清站点数据即丢档；无云同步；6.0 新字段 `clears / run.guests` 已做清洗与兼容（旧档已通关补记 1 次、未通关归 0、`guests` 去重过滤截断）。
11. **真实 rAF 观察类断言的稳定性**：Boss 招式循环、落石 / 侵蚀领域前摇、伙伴助力、对话自动推进等依赖真实帧循环的断言可能受机器负载影响；6.0 第 1～3 轮暴露的问题均已修复，第 9、10、11 轮连续全绿；6.1 改动未触及帧循环逻辑；6.2 最终测试文件连续三轮全绿（第 1、2、3 轮，430 / 430）。
13. **6.1 字幕条的呈现边界**：桌面为贴底单行（1118×40）；手机窄条约 64% 宽（568×320 实测 300×34），较长台词会折成 2 行；手机进入新区域时区域横幅（约 2 秒）与顶部字幕有短暂视觉重叠（字幕在上层，不影响操作）。说话者名字与进度以行内小字保留。
12. **内部代号兼容**：`variant:'eon'`、`boss_eon`、`genesis_clear` 等内部 ID 保留旧名，玩家可见文案统一为「枯寂 · THE WITHERING」/「归寂 EON」；后续改 ID 需同步存档迁移与测试锚点。

---

## 7. 下一步建议（仅建议，未开始）

1. 真机验收（D-017）：在 Android Chrome 与 iOS Safari 上实测全屏按钮、旋转提示两个按钮、触控按钮尺寸与手感、6.1 顶部字幕落点与跳过按钮可点性、试炼难度手感。
2. 人工试玩 6.1：字幕条可读性与自动推进节奏、跳过体验、伙伴离开战场后的陪伴感是否足够（是否需要角落头像徽章，见 D-022）、途中相遇的触发提示、试炼 Lv.1–5 的难度与奖励曲线、连击 / 顿帧 / 冲击波的爽快度。
3. 若继续扩充：为更多区域增加「同行伙伴」的专属互动台词（`meet_*` 数据驱动），或为试炼 Lv.5 追加专属徽章 / 称号。
4. 工程侧可选：`LICENSE`（D-018）、CI 自动测试 job（D-019）、性能埋点基线。
5. 继续保护既有资产：每次改动保持 `smoke.mjs` 423 项全绿并新增对应断言；受保护文档（`docs/2.0/`、`docs/ai_team/`）未经批准不修改。

---

## 8. 最近决策与变更记录

| 日期 | 事项 | 结果 | 状态 |
| --- | --- | --- | --- |
| 2026-12-25 | **6.2 旅途之心**：对话阶段玩家禁止出手（统一状态机）+ 伙伴安全互动与伙伴展示区 + 枯寂终局三阶段 + Boss 战 HUD 减负（6.1 清爽视野一并发布） | `Game.js / Dinosaur.js / Enemy.js / Companions.js / GameUI.js / Renderer.js（6.1）/ style.css / index.html / package.json / tests/smoke.mjs` 修改；`CHANGELOG.md`、`README.md`、`PROJECT_STATUS.md` 更新；新增 `docs/6.2/DELIVERY_REPORT.md` 与 `docs/screenshots/6.2/`（2 张）；`smoke.mjs` 423 → **430 项**（新增 8j 7 项 + 3 处既有断言加固）；本地连续三轮全绿（第 1、2、3 轮，430 / 430）；功能提交 `27bd1e7`；Actions run `51713997416`；线上 430 / 430 | 已上线（详见 `docs/6.2/DELIVERY_REPORT.md`；Phase 4/5 的关卡加长、难度重排、三场独立 Boss 未纳入本版，原因与替代方案见该报告 §六） |
| 2026-12-24 | **6.1 清爽视野**：伙伴离开战场 + 极简字幕条 + 移除对话阶段徽章（6.0 视野修订） | `Renderer.js / style.css / GameUI.js / index.html / package.json / tests/smoke.mjs` 修改；`CHANGELOG.md`、`README.md`、`GAME_DESIGN_DOCUMENT.md`（§20）、`PROJECT_STATUS.md` 更新；新增 `docs/6.1/`（3 份）与 `docs/screenshots/6.1/`（12 张）；`smoke.mjs` 保持 **423 项**（8i 2 项改字幕条口径）；本地 423 / 423（6.1 阶段三轮）；与 6.2 合并发布：功能提交 `27bd1e7`、Actions run `51713997416`、线上 430 / 430 | 已上线（与 6.2 合并发布，详见 `docs/6.1/DELIVERY_REPORT.md`） |
| 2026-12-24 | **6.0 同行之心**：对话阶段 + 途中相遇与同行伙伴 + 试炼难度 + 爽快战斗 + 手机适配 | 新增 `Encounters.js`；`Game.js / GameUI.js / Renderer.js / Dialogues.js / SaveSystem.js / Progression.js / Levels.js / ViewportManager.js / main.js / style.css / index.html / package.json / tests/smoke.mjs` 修改；`CHANGELOG.md`、`README.md`、`GAME_DESIGN_DOCUMENT.md`、`WORLD_BIBLE.md`、`PROJECT_STATUS.md` 更新；新增 `docs/6.0/`（7 份）与 `docs/screenshots/6.0/`（12 张）；`smoke.mjs` 391 → **423 项**；本地连续三轮全绿；功能提交 `509976c`；文档提交 `881e983`；Actions run `51588681168`；线上 423 / 423 | 已上线（详见 `docs/6.0/DELIVERY_REPORT.md`） |
| 2026-12-24 | **5.0 心声回响**：对话系统 + 伙伴出战上限 2 位 + 守护者三段故事 + 故事册 + 结局尾声 + 正典修订 | 新增 `Dialogues.js`；`smoke.mjs` 364 → 391 项；功能提交 `9a6f656`；文档提交 `a61fbc9`；Actions run `51547435592`；线上 391 / 391 | 已上线（`docs/5.0/DELIVERY_REPORT.md`） |
| 2026-12-24 | **4.0 EON 归寂回响**：终章「生命源境」+ 归寂之影 EON + 伙伴同行 + 结局「归寂回响」 | 功能提交 `7492e7e`；Actions run `51521003652` success；线上 364 / 364 | 已上线（`docs/4.0/DELIVERY_REPORT.md`；5.0 起 Boss 显示名按正典改为枯寂 · THE WITHERING） |
| 2026-12-23 | 3.0 PRIMORDIA 初生纪元：天空世界 AETHERIA + 开场动画 + 世界观手册 + 四力共鸣 + 终章预留 | 功能提交 `fad3ec7`；线上 332 / 332 | 已上线 |
| 2026-12-23 | 2.2 远古火山 + 熔岩巨龙 + 打击感 | 291 / 291；线上 291 / 291 | 已上线 |
| 2026-12-23 | 2.1 连续冒险与恐龙进化 | 四世界（两可玩）、成长、三阶进化、冒险手册 | 已上线 |
| 2026-12-23 | 2.0 第一阶段手机横屏 / 视口修复 | 182 / 182 | 已上线 |
| 2026-12-22 | v0.1.1 发布 | 启用 GitHub Pages，公网可玩 | 已上线 |

---

## 9. 文档索引

- 产品 / 玩法 / 部署 / 测试：`README.md`、`CHANGELOG.md`
- 世界观：`WORLD_BIBLE.md`
- 玩法设计：`GAME_DESIGN_DOCUMENT.md`
- 当前状态：本文件（`PROJECT_STATUS.md`）
- 6.2 阶段报告：`docs/6.2/DELIVERY_REPORT.md`
- 6.1 阶段报告：`docs/6.1/DESIGN_NOTE.md`、`QA_REPORT.md`、`DELIVERY_REPORT.md`
- 6.0 阶段报告：`docs/6.0/PROJECT_AUDIT.md`、`DESIGN_RESEARCH.md`、`ART_DIRECTION.md`、`GAME_DESIGN.md`、`TECHNICAL_PLAN.md`、`QA_REPORT.md`、`DELIVERY_REPORT.md`
- 历史阶段报告：`docs/5.0/`、`docs/4.0/`、`docs/3.0/`、`docs/2.1/`、`docs/2.2/`
- 归档截图：`docs/screenshots/6.2/`（2 张，最新：伙伴展示区 苔苔 / 霜霜）、`docs/screenshots/6.1/`（12 张）、`docs/screenshots/6.0/`（12 张）、`docs/screenshots/5.0/`（7 张）、`docs/screenshots/4.0/`（8 张）、`docs/screenshots/3.0/`（19 张）、`docs/screenshots/2.2/`（15 张）、`docs/screenshots/2.1/`（21 张）
- 最近测试证据：`tests/screenshots/report.json`（本地生成，已 gitignore）
- 源码入口：`src/main.js` → `src/game/Game.js`；关卡：`src/game/levels/`；终章：`src/game/levels/GenesisLevel.js`；伙伴：`src/game/Companions.js`；对话：`src/game/Dialogues.js`；相遇点：`src/game/Encounters.js`；开场动画：`src/game/Cinematic.js`；测试：`tests/smoke.mjs`

# Dino Adventure 7.0「纯战斗版」交付报告

- 日期：2026-12-25
- 基线：`d1bdcee`（6.2「旅途之心」文档回填，线上 6.2）
- 本版：**7.0.0「纯战斗版」**（取消伙伴与全部剧情，专注战斗：遭遇战波次 + 精英、五关递进难度 +15%/关、试炼 +15%/级、统一数值与 buff 上限）
- 功能提交：`b69ea89`｜文档提交：随本批交付同批提交（`docs/7.0/`、`docs/screenshots/7.0/`、`CHANGELOG.md`、`README.md`、`PROJECT_STATUS.md`、`GAME_DESIGN_DOCUMENT.md`）｜Actions run：`51729455406`（success）
- 线上地址：<https://green-dino-dev.github.io/Dino-Adventure/>
- 本地测试：**331 / 331（连续三轮全绿：第 6、7、8 轮）**（生产构建预览 `http://127.0.0.1:4173/`）；线上回归：**331 / 331（失败 0）**
- 构建产物：`dist/index.html` 34,348 B（sha256 `c7191e14f735aca28d64616804495008a3d8bd8d1fbb9e1e2158a9a8541326df`）、`dist/assets/index-B2olQREa.css` 79,504 B（sha256 `699d61a1de920b02f1d998de471eda83b6bd24ea7374ec3964d88a99c7f26bd2`）、`dist/assets/index-Dy0-d68e.js` 459,644 B（sha256 `f7b9ded33b2d5ecbfe1f66c1e01b0b9a3b52a6c6d6f87570b0cc35a767c55bfe`）；线上三项 sha256 与本地一致

---

## 一、需求与实现总览

用户原话：「把伙伴和剧情都删掉，就没有对话，完全就是战斗。然后增强战斗的难度和体验性，把每个关卡的时长都要延长一些，难度逐步提升，一定不能让数值崩坏，一定要做好数值和 buff 的管理。」

| 诉求 | 实现方式 | 结果 |
| --- | --- | --- |
| 取消伙伴 | `Balance.COMBAT_ONLY = true` 在 `Game / GameUI` 入口短路伙伴系统（保留旧代码不删，便于回溯）：不出战、不助力、无三段跳、无相遇点、无伙伴弹、结算无伙伴卡、手册移除「伙伴」页签、`setParty` 恒为空、开局清理旧存档 `party / companions` | 二段跳上限固定 `MAX_JUMPS = 2`；运行时 `companions / partyOwned / companionOwned / guests / encounter` 恒为空 |
| 删除剧情 | 同一开关短路：不播开场动画、不弹故事简介、无故事按钮 / 重播入口、不进对话阶段、不入队任何对话（世界旁白 / 区域见闻 / 守护者初醒 / 执念 / 和解 / 伙伴 / 结局全部不会触发）、终章通关直接进结算（`endingSeen = true`）、手册移除「故事」页签、终章文案改为独自迎战三阶段枯寂 | `dialog` 恒为 `null`、`dialogQueued` 恒为空、`dialogSeen` 恒为空；全流程无对话框 DOM 显示 |
| 增强战斗难度与体验 | 新增 **遭遇战系统**（`CombatWaves.js`）：每关 2–3 场封锁区遭遇战，每场 0.9s 来袭预警 → 封锁线 → 2 波敌人（第 2 波压轴）→ 0.8s 波间隔 → 突破奖励；精英个体在最后一波出现（固定强化倍率）；HUD 遭遇战进度徽章 + 封锁线光墙 + 预警脉冲 | 五关合计 **14 场 / 28 波 / 64 只敌人 / 6 名精英**；每场突破奖励金币 +6/8/10/12/14 与生命 +1 |
| 延长每关时长 | ① 遭遇战把原本可一路跑过的路段变成必须清怪的遭遇战（14 场 × 约 5 秒预警+间隔+清怪）；② 五关限时（`parTime`）改为 **180 / 240 / 300 / 360 / 420 秒**（180→420 逐关 +60s）；③ 终章三阶段 Boss 保留 | 基准限时曲线 03:00 → 07:00；森林原有 2:00 → 3:00，终章 6:00 → 7:00 |
| 难度逐步提升 + 数值 / buff 管理 | 新增 `Balance.js` 作为**数值单一事实源**：关卡曲线 1.00/1.15/1.30/1.45/1.60、试炼每级 +15%（Lv.5 封顶 1.75，原 +25%/2.25 下调）、总倍率硬上限 3.0、Boss ≤ 120、精英 ≤ 24、小怪 ≤ 20、玩家侧上限（生命 7 / 吐息 4 / 冲刺冷却 0.67）；所有敌人血量（初始 / Boss / 遭遇战）统一走 `scaleEnemyHp()`；`checkBalanceInvariants()` 自检 | 不变量自检为空；五关倍率矩阵全在 3.0 以内；极限点终章试炼 Lv.5 Boss 112、精英「回响」24.64 → 被硬上限夹到 24 |

---

## 二、数值与 buff 管理（`src/game/Balance.js`）

### 2.1 设计底线（5 条）

1. 敌人生命 = 基础生命 × 关卡曲线（1.00 → 1.60）× 试炼倍率（1 + 0.15 × tier），三段相乘后再夹到硬上限 3.0 倍；
2. Boss 单只生命上限 120，精英上限 24，小怪上限 20——任何组合都不得超过；
3. 精英只出现在 `CombatWaves.js` 定义的最后一波，倍率固定 2.2 倍生命 / 1.12 倍移速 / 0.86 倍冷却 / 3 倍掉落，不随机、不叠加；
4. 玩家侧不再有伙伴治疗 / 护盾 / 余烬援护 / 三段跳；生存只来自原生生命（5 点）、果实、检查点、Boss 击破 +1 与遭遇战突破 +1；
5. 试炼奖励倍率（金币，不影响战斗）仍由 `Progression.tierRewardMul` 管理（每级 +30%，最高 +150%）。

### 2.2 硬上限常量

| 常量 | 值 | 说明 |
| --- | --- | --- |
| `MAX_TOTAL_HP_MUL` | **3.0** | 关卡曲线 × 试炼倍率总上限 |
| `MAX_BOSS_HP` | **120** | 单个 Boss 生命上限 |
| `MAX_ELITE_HP` | **24** | 单个精英生命上限 |
| `MAX_MOB_HP` | **20** | 单个小怪生命上限 |
| `MAX_JUMPS` | **2** | 二段跳（无三段跳） |
| `ELITE` | hpMul **2.2** / speedMul **1.12** / cooldownMul **0.86** / dropMul **3** | 仅遭遇战最后一波，固定倍率 |
| `PLAYER_CAP` | maxHp **7** / fireDamage **4** / dashCooldownMin **0.67** / attackDamage **2** | 玩家侧来自进化与金币升级的上限 |
| `TRIAL_HP_STEP` / `MAX_TRIAL_TIER` | **0.15** / **5** | 试炼每级 +15% 敌人生命，Lv.5 封顶（1.75 倍） |

### 2.3 五关 × 试炼倍率 / Boss 生命矩阵（`enemyHpMul` / `scaleEnemyHp` 实测）

| 关卡（基础 Boss 生命） | Lv.0 标准 | Lv.1 | Lv.2 | Lv.3 | Lv.4 | Lv.5（封顶） |
| --- | --- | --- | --- | --- | --- | --- |
| 微光森林（18） | ×1.00 · Boss 18 | ×1.15 · Boss 21 | ×1.30 · Boss 23 | ×1.45 · Boss 26 | ×1.60 · Boss 29 | ×1.75 · Boss 32 |
| 冰雪洞穴（24） | ×1.15 · Boss 28 | ×1.32 · Boss 32 | ×1.50 · Boss 36 | ×1.67 · Boss 40 | ×1.84 · Boss 44 | ×2.01 · Boss 48 |
| 远古火山（34） | ×1.30 · Boss 44 | ×1.50 · Boss 51 | ×1.69 · Boss 57 | ×1.89 · Boss 64 | ×2.08 · Boss 71 | ×2.28 · Boss 78 |
| 苍穹之境（36） | ×1.45 · Boss 52 | ×1.67 · Boss 60 | ×1.89 · Boss 68 | ×2.10 · Boss 76 | ×2.32 · Boss 84 | ×2.54 · Boss 91 |
| 生命源境（40） | ×1.60 · Boss 64 | ×1.84 · Boss 74 | ×2.08 · Boss 83 | ×2.32 · Boss 93 | ×2.56 · Boss 102 | ×2.80 · Boss 112 |

- 标准难度逐关 +15%（1.00 → 1.15 → 1.30 → 1.45 → 1.60），严格递增；试炼每级 +15%（最高 5 级）。
- 极限组合：终章试炼 Lv.5 = 1.60 × 1.75 = **2.80**（≤ 3.0），Boss 40 × 2.80 = **112**（≤ 120）；终章 Lv.5 精英「回响」基础 4 × 2.80 × 2.2 = 24.64 → 被 **24** 硬上限夹住（数值不崩坏的直接证据）。
- 小怪：基础生命 1–4，最高倍率 2.80 下最大 4 × 2.80 = 11.2 → 11（≤ 20）；精英最大 24。
- 玩家侧：进化 Lv.3 + 生命强化 Lv.2 + 吐息强化 Lv.2 + 冲刺强化 Lv.2 为上限——生命 7、吐息 4、冲刺冷却 0.67s；测试用 9/9/9 越界升级验证会被存档夹到 Lv.2。

### 2.4 不变量自检（`checkBalanceInvariants()`，每次 `debug.balance()` 实时返回）

- 关卡曲线严格递增；Lv.0 倍率等于关卡曲线；每关每级总倍率 ≤ 3.0；Boss 生命 ≤ 120；
- 试炼等级超过 5 仍按 Lv.5 计（封顶）；越界输入（9999 基础 × 99 倍）分别被夹到 120 / 24 / 20；
- 遭遇战金币随关卡序号严格递增（6 / 8 / 10 / 12 / 14）。

---

## 三、遭遇战系统（`src/game/CombatWaves.js`）

### 3.1 规则

- 玩家越过 `triggerX` 时触发：0.9 秒**来袭预警**（`ARENA.telegraph`，期间不出怪但封锁线已生效，HUD 徽章「遭遇战 · 来袭预警 · 名称」带脉冲样式 + toast 提示）；
- 封锁线位于 `lockX`：玩家 `x` 被夹在 `lockX − 角色宽度` 以内，清空全部波次才解除；
- 每场 2 波：第 1 波 2–3 只小怪；清空后 0.8 秒（`ARENA.gap`）出第 2 波 2–3 只，其中精英在部分场次的最后一波压轴（`elite: true`）；
- 清空最后一波后经 0.8 秒结算**突破**：金币 +6/8/10/12/14（`arenaClearCoins`，逐关 +2）、生命 +1（不超过上限，`ARENA.clearHeal`）、toast「遭遇战突破！金币 +N · 生命 +1」、HUD 徽章隐藏；
- 已突破场次写入 `save.run.arenas`（`SaveSystem.sanitizeRun` 只保留本关合法场次 id）；读档时若检查点 `cp.x >= lockX` 则视为已突破，不会重复触发；
- HUD 徽章文本：预警「遭遇战 · 来袭预警 · 名称」；战斗「遭遇战 w/waves · 名称 · 剩余 N」；波次间隔「遭遇战 w/waves · 名称」。

> 敌人坐标全部取自各关已验证可站立的平地 / 原巡逻区，且不越过 Boss 触发线、深坑与屏障；生成走 `scaleEnemyHp(spec.hp, this.enemyHpMul, { elite })`，精英移速 ×1.12、冷却 ×0.86、掉落 ×3。

### 3.2 五关编排（14 场 / 28 波 / 64 敌 / 6 精英）

| 关卡 | 场次（触发 → 封锁） | 波次编排（`*` = 精英） | 场 / 波 / 敌 / 精英 | 突破金币 |
| --- | --- | --- | --- | --- |
| 微光森林 | 林间伏击 360→860；山谷围攻 2700→3230 | a1: slime+slime / slime+slime+bat；a2: slime+slime / slime*+slime+bat | 2 / 4 / 10 / 1 | 6 |
| 冰雪洞穴 | 冰面伏击 420→1090；雪原包围 1780→2350；冰晶哨卡 3900→4160 | a1: slime+slime / slime+slime+bat；a2: slime+slime / slime*+slime+bat；a3: slime+slime / slime+frost* | 3 / 6 / 14 / 2 | 8 |
| 远古火山 | 边境火线 300→900；裂谷夹击 1820→2095；山口前哨 2800→3110 | a1: slime+slime / slime+ember；a2: slime+slime / ember*+slime；a3: slime+slime / slime+ember+magma | 3 / 6 / 13 / 1 | 10 |
| 苍穹之境 | 云海前哨 240→770；浮岛雷云 1830→2350；遗迹风眼 3540→4070 | a1: slime+slime / slime+gale；a2: slime+slime / slime+storm；a3: gale+slime / storm*+slime+bat | 3 / 6 / 13 / 1 | 12 |
| 生命源境 | 回廊伏兵 660→1030；回响夹击 2320→2700；源核守卫 3140→3560 | a1: slime+echo / slime+slime+echo；a2: slime+slime / slime+echo；a3: slime+echo / echo*+slime+slime | 3 / 6 / 14 / 1 | 14 |

（`CombatWaves.arenaSummary()` 合计：`{ arenas: 14, waves: 28, enemies: 64, elites: 6 }`。）

### 3.3 关卡限时（parTime）新曲线

| 关卡 | 旧限时（6.2） | 7.0 限时 |
| --- | --- | --- |
| 微光森林 | 02:00 | **03:00**（180s） |
| 冰雪洞穴 | 03:00 | **04:00**（240s） |
| 远古火山 | 04:00 | **05:00**（300s） |
| 苍穹之境 | 05:00 | **06:00**（360s） |
| 生命源境 | 06:00 | **07:00**（420s） |

---

## 四、体验性增强与界面变化

- **遭遇战 HUD 徽章**（`index.html` `#hud-arena` / `.arena-chip`）：预警期脉冲样式，战斗中显示波次进度与剩余敌人数；间隔期不显示剩余。
- **封锁线视觉**（`Renderer.js`）：金色渐变光墙 + 亮芯 + 脉冲竖条，预警 / 战斗期间清晰可见；突破后立即消散。
- **突破奖励反馈**：金币飘字 / toast / 生命 +1；`run.arenas` 实时写档。
- **手册精简**：仅保留 4 页签「世界地图 / 关卡选择 / 进化 / 收藏」；移除伙伴与故事页签及其内容；关卡页保留试炼卡（等级、倍率、奖励加成）。
- **设置精简**：移除「重播开场动画」入口；设置提示注明「当前版本 7.0 · 纯战斗版」。
- **帮助文案**：更新为 7.0 口径（遭遇战 / 精英 / 每一波 / 突破回血 / 试炼 +15%/级、Boss 上限 120、总倍率上限 3.0、Lv.5 封顶），不再提伙伴 / 对话 / 剧情。
- **结算**：无伙伴卡（`#result-companion` 隐藏且清空）；终章直接结算（不再显示结局画面，无「继续冒险」按钮）；失败面板无伙伴卡、金币照常并入钱包。
- **文案修正**：`Progression.WORLDS.genesis.desc` 与徽章 `genesis_clear` 改为「独自迎战三阶段形态的枯寂」，世界地图页脚、终章结算描述同步为 7.0 口径。
- **保留**：枯寂三阶段 Boss（回响之影 → 双影共鸣 → 源核真形）、连击 / 顿帧 / 冲击波等 6.0 战斗手感、手机全屏与触屏适配、试炼难度、金币经济与进化升级。

---

## 五、旧系统处理（`COMBAT_ONLY = true`）

- 未删除旧代码：伙伴（`Companions.js`）、对话（`Dialogues.js`）、开场动画（`Cinematic`）、结局（`showEnding`）保留在仓库中，统一由 `Balance.COMBAT_ONLY` 在 `Game / GameUI` 入口短路——若未来需要恢复剧情模式，可将开关改为 `false` 回溯，但 7.0 产品口径为纯战斗。
- **旧存档兼容（6.x → 7.0）**：加载时 `_syncCompanions()` 清理 `save.party / save.companions / save.dialogSeen`；旧存档的关卡进度、最佳成绩、通关次数、金币钱包、进化 / 升级、徽章保留；旧「已通关」关卡照常进入对应试炼等级；即使旧存档带 4 位伙伴与 `party`，运行时也不会出战、不会三段跳（`maxJumps = 2`）、不会触发任何对话。
- **进行中存档**：`SaveSystem.sanitizeRun` 新增 `arenas`（只保留本关合法场次 id）；若旧进行中存档没有 `arenas` 字段，则按检查点位置推算已突破场次；`run.guests` 等旧字段继续保留但运行时被忽略并清空。
- **损坏存档**：JSON 损坏 → 安全回退默认存档并 toast 提示；字段非法 → 逐字段夹紧（设置 0–1、金币 ≥ 0、生命 1–maxHp、检查点 0–3、果实按实际收集数、遭遇战只保留合法 id）。

---

## 六、测试与验收

- 测试脚本 `tests/smoke.mjs` 完全重写为 7.0 版（共 **331 项**，10 节）：
  1. 首页与菜单 7.0 基线（无开场动画 / 无故事简介 / 无故事按钮 / 手册 4 页签 / 帮助与 settings 7.0 文案 / 锁定关卡提示）；
  2. 新游戏与基础操作（直接开战、无伙伴无对话、二段跳上限 2、冲刺 / 尾击 / 吐息、伙伴 API 全空、对话 API 全关）；
  3. 数值与 buff 管理（不变量、硬上限、五关曲线逐只敌人血量、试炼倍率与封顶、终章 Lv.5 Boss 112、精英 24 封顶、玩家上限 7/4/0.67）；
  4. 遭遇战系统（五关逐场：编排统计、真实按键触发预警、封锁线、第 1 波、间隔、第 2 波、精英、突破奖励、存档、封锁解除、刷新续玩、检查点恢复规则、全局 14/28/64/6）；
  5. 五关通关与 Boss（无初醒 / 执念 / 和解台词、枯寂 64 → 42 → 21 三阶段、终章无结局直接结算、新限时与星级文案、继续冒险）；
  6. 试炼难度（首页 / 手册 / HUD / 结算加成 / 重新挑战进入 Lv.2）；
  7. 暂停 / 静音 / 失败结算 / 重置存档；
  8. 损坏存档与 6.x 旧存档兼容；
  9. 手机横屏触控（6 个触控按钮、多指移动跳跃、二段跳上限 2、尾击 / 吐息 / 冲刺、暂停）与竖屏提示；
  10. 运行期错误（0 pageerror / 0 console.error / 0 子资源失败）。
- 本地生产构建预览：331 / 331（连续三轮全绿：第 6、7、8 轮）；线上回归：331 / 331（失败 0）。
- 开发过程中发现并修复的产品问题：
  1. **遭遇战状态机 bug**：预警结束时 `active.state` 未切到 `active`，导致 `_activeArena()` 持续返回预警中的场次、每 0.9s 重复生成第 1 波（敌人 id 重复且无法进入第 2 波）——修复：`_updateArenas` 预警结束置 `active`，`_spawnArenaWave` 开头也置 `a.state = 'active'`；
  2. **进行中存档丢失 `run.arenas`**：`SaveSystem.sanitizeRun` 未保留 `arenas`，刷新后已突破的遭遇战重新变为待触发——修复：`sanitizeRun` 纳入并按本关合法 id 过滤；
  3. **旧存档残留伙伴字段**：`COMBAT_ONLY` 下 `_syncCompanions` 仅清 `party`，旧存档的 `companions / dialogSeen` 仍会外泄到读取口——修复：一并清空。

---

## 七、涉及文件

| 文件 | 改动 |
| --- | --- |
| `src/game/Balance.js`（新） | 7.0 数值与 buff 单一事实源：`COMBAT_ONLY`、关卡 / 试炼倍率函数、硬上限、精英 / 遭遇战参数、`scaleEnemyHp`、`arenaClearCoins`、`checkBalanceInvariants` |
| `src/game/CombatWaves.js`（新） | 五关遭遇战编排（`ARENAS`、`getArenas`、`arenaSummary`） |
| `src/game/Game.js` | 遭遇战生命周期（`_initArenas / _activeArena / _arenaHud / _startArena / _spawnArenaWave / _finishArena / _updateArenas`）、封锁线与波次 / 突破逻辑；`COMBAT_ONLY` 对伙伴 / 对话 / 开场 / 结局 / 结算的短路守卫；敌人血量统一走 `scaleEnemyHp`；`debug.balance()` 与快照新字段；`_syncCompanions` 清理旧存档字段 |
| `src/game/SaveSystem.js` | `sanitizeRun` 新增并清洗 `arenas` |
| `src/game/Progression.js` | 试炼倍率改读 `TRIAL_HP_STEP`（+15%/级，Lv.5 封顶）；终章世界描述与徽章描述改 7.0 口径 |
| `src/game/levels/Levels.js` | 五关 `parTime` 调整为 180 / 240 / 300 / 360 / 420 |
| `src/ui/GameUI.js` | 遭遇战 HUD 徽章、`COMBAT_ONLY` 下手册 4 页签 / 无故事简介 / 无结局 / 结算与地图文案 7.0 口径、锁定关卡提示 |
| `src/game/Renderer.js` | 封锁线金色光墙视觉增强 |
| `index.html`、`src/styles/style.css`、`package.json` | 版本 `7.0.0`、标题 / meta / 首页徽章「7.0 · 纯战斗版」、`hud-arena` 与 `.arena-chip` 样式、7.0 帮助 / 设置文案 |
| `tests/smoke.mjs` | 重写为 7.0 版 331 项 |
| `docs/7.0/DELIVERY_REPORT.md`（新）、`docs/screenshots/7.0/`、`CHANGELOG.md`、`README.md`、`PROJECT_STATUS.md`、`GAME_DESIGN_DOCUMENT.md`（§21） | 文档与交付记录 |
| `docs/2.0/`、`docs/ai_team/` | **未改动、未暂存** |

---

## 八、已知限制与后续建议

- 伙伴 / 剧情 / 开场动画 / 结局的旧代码仍保留在 `COMBAT_ONLY = false` 分支（默认不执行）；若确认不再需要，可在后续版本做一次纯删除清理（非本次目标）。
- 遭遇战敌人为程序按规格生成，不会随「读档位置」改变（已突破场次在检查点越过封锁线时跳过）；若未来调整 `CombatWaves` 坐标，必须同时更新 `tests/smoke.mjs` 的编排断言与检查点恢复断言。
- 若未来增加新的敌人基础生命 / 新关卡，只要走 `scaleEnemyHp()` 与 `Balance.LEVEL_HP_MUL`，不变量自检会在倍率或上限被破坏时立即报出（`debug.balance().invariants`）。
- 试炼生命倍率从 6.x 的每级 +25%（最高 2.25 倍）下调为每级 +15%（最高 1.75 倍），是为了与关卡曲线（最高 1.60）相乘后仍 ≤ 3.0、Boss ≤ 120；奖励加成仍为每级 +30%（最高 +150%）不变。

---

## 九、发布记录

- 功能提交：`b69ea89`（`feat(7.0): combat only ...`）
- 文档提交：随本批交付同批提交（`docs(7.0)`，位于功能提交 `b69ea89` 之后）
- GitHub Actions：51729455406（success）
- 线上 sha256 校验：`index.html`、`index-B2olQREa.css`、`index-Dy0-d68e.js` 均与本地 `dist/` 一致
- 线上回归：331 / 331（失败 0），<https://green-dino-dev.github.io/Dino-Adventure/>

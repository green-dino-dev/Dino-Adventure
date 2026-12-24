# QA REPORT — DINO ADVENTURE 4.0 · EON 归寂回响

> 验收日期：2026-12-24（GMT+8）｜验收范围：4.0 全部新增与回归内容（终章「生命源境」、归寂之影 EON、侵蚀领域、残响之灵、伙伴同行、结局「归寂回响」、界面 / 音频 / 存档 / 兼容）
> 被测对象：`npm run build` 生产构建（`dist/index.html` 29.49 kB、`assets/index-xqkuyo1d.css` 61.56 kB、`assets/index-ClgPbUPb.js` 384.08 kB）
> 结论：**本地 364 / 364 通过（连续两轮全绿）；线上 364 / 364 通过**，0 未捕获异常 / 0 `console.error` / 0 子资源加载失败。

---

## 1. 测试环境与方法

| 项 | 内容 |
| --- | --- |
| 自动化脚本 | `tests/smoke.mjs`（Playwright-core + 系统 Microsoft Edge / Chromium headless，真实 `requestAnimationFrame`） |
| 本地被测地址 | `http://127.0.0.1:4173/`（`npm run preview` 提供 `dist/` 生产构建） |
| 线上被测地址 | `https://green-dino-dev.github.io/Dino-Adventure/`（GitHub Pages，4.0 功能提交 `7492e7e`，Actions run `51521003652`） |
| 输入方式 | 真实键盘事件（`Space` / `ArrowRight` / `ShiftLeft` / `KeyJ` / `KeyK` / `Escape`）、真实点击 / 悬停、CDP 触控事件；调试接口仅用于贴位、设置生命、压 Boss 血量或推进确定性时序（见 §6） |
| 页面错误采集 | `pageerror`、`console.error`、`requestfailed` 全程监听 |
| 产出 | 逐项 PASS/FAIL 日志；`tests/screenshots/*.png` 与 `tests/screenshots/report.json`（已 gitignore，关键截图归档到 `docs/screenshots/4.0/`） |

---

## 2. 分节统计（364 项）

| 节 | 内容 | 通过 / 总数 |
| --- | --- | --- |
| 1 | 首页加载、菜单与弹窗 | 25 / 25 |
| 2 | 开始游戏、角色移动与技能 | 41 / 41 |
| 3 | 尖刺、深坑、滚刺球与检查点 | 9 / 9 |
| 4 | 自动存档、刷新页面与继续游戏 | 11 / 11 |
| 5 | Boss 战、屏障、终点与通关结算 | 20 / 20 |
| 6 | 暂停冻结、HUD 按钮、静音、失败结算与重置 | 20 / 20 |
| 7 | localStorage 损坏与非法规存档容错 | 7 / 7 |
| 8 | 手机横屏触控与竖屏旋转提示 | 14 / 14 |
| 8b | 手机旋转全流程、视口兜底与桌面端回归 | 31 / 31 |
| 8c | 冰雪洞穴关卡与手感反馈 | 31 / 31 |
| 8d | 连续冒险、成长系统与恐龙进化（4.0 口径更新） | 60 / 60 |
| 8e | 远古火山、熔岩巨龙与打击感（采样器去抖动） | 24 / 24 |
| 8f | 3.0 开场动画、世界观手册与苍穹之境（4.0 口径更新，36 项） | 36 / 36 |
| **8g** | **4.0 终章「生命源境」、归寂之影与伙伴同行（新增 31 项）** | **31 / 31** |
| 9 | 运行期错误检查（0 异常 / 0 console.error / 0 资源失败 / 21 个页面均识别游戏实例） | 4 / 4 |
| | **合计** | **364 / 364** |

---

## 3. 本地轮次记录

| 轮次 | 结果 | 失败项 | 处理 |
| --- | --- | --- | --- |
| 第 1 轮 | 359 / 364 | 8d 收藏页（未遭遇敌人显示 `？？？`，断言误写名称）；8f 终章续玩夹具缺 `fruit_1`；8g Boss 苏醒 toast 被「检查点已点亮 (2/3)」覆盖；8g 侵蚀领域自然生成时序已结束；8g 终章结算文案因开宝箱出现变体 | 逐项修正断言 / 夹具 / 用例步骤（见 §4），均属测试口径问题，产品逻辑经核对无误 |
| 第 2 轮 | 363 / 364 | 8e 熔岩巨龙一阶段五招：`slam-tele`（0.4s 前摇）在轮询间隙漏采，`teleOk:false` | 测试脚本注入页面内 16ms 采样器 `window.__bossSampler` 逐帧记录 `attack + telegraph`，断言语义不变 |
| 第 3 轮 | 363 / 364 | 8d 失败结算金币：`beforeFail.coins = 4`，结算 `walletGained = 5`（惯性滑动多拾 1 枚） | 断言改以失败结算快照 `lastResult.walletGained / lastResult.coins` 为准，并要求 `≥ beforeFail.coins` 且解锁文案含实际入账数 |
| 第 4 轮 | **364 / 364** | — | 全绿 |
| 第 5 轮 | **364 / 364** | — | 全绿（第 4、5 轮连续一致） |
| 第 6 轮 | 363 / 364 | 8e 火山落石「预警→坠落→碎裂」（`rockWarn/rockFall/rockGone` 全 false、`rockHp 5`）：0.42s 的 `warn` 窗口在轮询调度抖动时整段漏采，首个 `waitFn` 超时后跳过后续等待（本轮同时加入了「结局截图前等待 0.95s」，仅影响归档截图观感，不涉及断言） | 落石改为页面内 16ms 采样器 `window.__rockSampler`（只记录 x≈900 落石状态）逐帧记录 `warn / fall / gone`，并以生命 6→5 作为命中证据；第 7 轮实测 `states: ["hang","warn","fall","gone"]` |
| 第 7 轮 | **364 / 364** | — | 全绿 |
| 第 8 轮 | 362 / 364 | 8e 火山落石 `rockGone:false`（`states:["hang","warn","fall"]`、`rockHp 5`）；8e Lv.2 碧焰弹「带升级粒子」`particles:"34→35"`（弹体样式 `["teal"]` 正常） | 见 §4 第 12、13 项：落石用例移到清理余烬火灵之后并以采样器观察到 `gone` 为完成信号；碧焰弹改为页面内 16ms 采样器记录粒子峰值与弹体样式 |
| 第 9 轮 | **364 / 364** | — | 全绿（最终测试文件；落石 `states:["warn","fall","gone"]`、`rockHp 5`，碧焰弹 `particles:"10→max 25"`） |
| 第 10 轮 | **364 / 364** | — | 全绿（最终测试文件连续第二轮一致；落石 `states:["warn","fall","gone"]`、`rockHp 5`，碧焰弹 `particles:"15→max 36"`） |

> 说明：第 1、2、3、6、8 轮暴露的 10 个问题全部定位为**测试脚本口径 / 时序**问题（另在进入测试前修复了 1 个由老档夹具引出的实现问题 `_syncCompanions` 构造期补齐）；产品逻辑、数值与文案均以源码核对为准。**产品代码自第 1 轮起未再改动**；测试脚本的四处去抖动（火山 Boss 招式采样、失败金币口径、火山落石状态采样与用例顺序、Lv.2 碧焰弹粒子峰值采样）与一处截图等待均不改变任何断言语义。最终测试文件在第 9、10 轮连续 364 / 364 全绿。

---

## 4. 4.0 测试期间发现并处理的问题

| # | 现象 | 根因 | 处理 |
| --- | --- | --- | --- |
| 1 | 老存档（仅四章通关记录、无 `companions`）进入终章没有伙伴 | 伙伴只在 `_triggerVictory` 写入，老档不会再次触发 | `Game` 构造函数末尾调用 `_syncCompanions()`，按 `isLevelCleared(save, worldId)` 补齐 |
| 2 | 焰焰的余烬弹在目标移动时可能落空 | 直线弹道无追踪 | 改为每帧把速度方向朝 `targetId` 旋转（最大 7.5 rad/s），速度恒定 430 |
| 3 | 8d 收藏页断言失败：`q:13, enemyCards:13` | 未遭遇敌人在收藏页显示 `？？？`，旧断言写了名称 | 断言改为统计 `？？？` 数量 = 13，并校验 11 枚徽章 |
| 4 | 8f 终章续玩夹具失败：`fruits:0, onMap:8` | 夹具 `collected` 未含 `fruit_1`，续玩恢复按 `collectedIds` 过滤 | 夹具改为 `['genesis_coin_1','fruit_1']` |
| 5 | 8g 踏入竞技场后 toast 为「检查点已点亮 (2/3)」 | 单步传送同时触发 cp_2 与 Boss 唤醒，后写 toast 覆盖前者 | 改为两步传送：先到 x3860 点亮 cp_2，再进入 x4300 唤醒 Boss |
| 6 | 8g 侵蚀领域自然生成时序断言 `active:[]` | 自然生成的 4 个侵蚀圈在测试等待期间已结束 | 改为确定性验证：`level.erosions = []` → `spawnErosion(x / x-150 / x+150)` → `erosionTick(0.4 / 0.4 / 1.05)` 观察 `warn → active → done`；再单独验证站柱内 `hp 6→5` 与同一根不二次命中 |
| 7 | 8g 终章结算描述断言失败 | 开宝箱时文案变为「…让四力重归循环，还顺手找到了隐藏宝箱！」 | 断言改为「含 `归寂之影 EON`、`四力重归循环`，且（`生命完成了最伟大的进化` 或 `还顺手找到了隐藏宝箱`）二选一」 |
| 8 | 8e 火山 Boss 五招 `teleOk:false`（第 2 轮） | 0.4s 跳砸前摇在截图 / 等吐息期间被轮询漏采 | 页面内 16ms 采样器 `window.__bossSampler` |
| 9 | 8d 失败结算金币不一致（第 3 轮） | 截图与死亡之间惯性滑动多拾 1 枚 | 以结算快照为准 |
| 10 | 8e 火山落石 `rockWarn:false`（第 6 轮） | 0.42s 的 `warn` 窗口在轮询调度抖动时整段漏采 | 页面内 16ms 采样器 `window.__rockSampler`（x≈900 落石）+ 生命 6→5 命中证据 |
| 11 | 归档结局截图发灰（第 5 轮前） | 截图时 `endingFade 0.8s / endingPanelIn 0.9s` 入场动画尚未结束 | 截图前等待 0.95s（仅影响截图，不影响断言）；第 6 轮起归档图为最终观感 |
| 12 | 8e 火山落石 `rockGone:false`、`states:["hang","warn","fall"]`、`rockHp 5`（第 8 轮） | 余烬火灵在射程内可能先于落石命中玩家（生命值提前降到 5），以 `hp<=5` 作为完成信号后仅再等 140ms，此时落石尚未落地；且原用例排在「清理远程小怪」之前 | 落石用例移到清理余烬火灵 / 飞行小怪并等待敌方弹体清空之后；以采样器观察到 `gone`（落地碎裂）为完成信号，再等 120ms 校验生命 6→5。第 9、10 轮实测 `{"rockWarn":true,"rockFall":true,"rockGone":true,"rockHp":5,"states":["warn","fall","gone"]}` |
| 13 | 8e Lv.2 碧焰弹「带升级粒子」`particles:"34→35"`（第 8 轮） | 吐息口火星与枪口爆散粒子寿命仅 0.18–0.36s，单次快照可能落在粒子衰减之后，粒子增量被低估（一次发射实际生成 8 + 5 = 13 粒） | 页面内 16ms 采样器 `window.__tealTimer` 记录发射后的粒子峰值与弹体样式集合，阈值改为 `≥ 发射前 + 8`。第 9 轮 `particles:"10→max 25"`、第 10 轮 `particles:"15→max 36"`，样式均为 `["teal"]` |

---

## 5. 8g 新增用例明细（31 项）

### 5.1 A 部分 · 全新存档（3 项）

| # | 断言 | 实测证据（节选） |
| --- | --- | --- |
| 1 | 首页终章入口未解锁（`is-locked` / `LOCKED` / 锁标 / 隐藏 NEW） | `{sub:'LOCKED', lockHidden:false, newHidden:true}` |
| 2 | 点击未解锁终章入口不进入关卡，提示并打开世界地图 | `toast: 生命源境尚未解锁：通关苍穹之境后解锁`，`advOpen:true, title:世界地图` |
| 3 | 伙伴手册 4 位均「未相遇」，汇总 `0 / 4`，展示四种同行助力 | `cards: [[moss,true,未相遇]…]` |

### 5.2 B 部分 · 3.0 老档夹具全流程（28 项）

| # | 断言 | 实测证据（节选） |
| --- | --- | --- |
| 4 | 3.0 老档自动补齐：`companions` 4 位、`endingSeen:false`、`levels.genesis {cleared:false,best:null,stars:0}` | `['moss','frost','ember','aeri']` |
| 5 | 首页终章入口解锁（`GENESIS` / 无锁标 / 显示 NEW / 面板落在舞台内） | `panelIn:true` |
| 6 | 世界地图 5 页签（含 `companions`），终章 `is-open`「当前目标 / 点击出发」+ 页脚伙伴文案 | `tabs:['map','levels','evo','codex','companions']` |
| 7 | 伙伴手册 4/4「已同行」，冷却 24 / 20 / 10 秒 / 常驻 | `summary: 4 / 4`，`gridIn:true` |
| 8 | 关卡卡终章 `is-open`「可挑战 / 进入关卡 / 5-1 / 06:00 / 归寂之影 EON」 | `btn: 进入关卡` |
| 9 | 终章开局：`genesis` 主题、宽 5600、首区寂静回廊、hp 6/6、8 果实 | `{id:'genesis', w:5600, hp:6, maxHp:6, fruits:8}` |
| 10 | 终章开局：Boss `sleep` 40、四伙伴、`maxJumps 3`、10 敌人（2 史莱姆 + 7 残响之灵 + Boss）、Boss 血条隐藏 | `enemies:10` |
| 11 | 区域推进：抵达回响之径，cp_1 点亮，区域编号 / 名称同步 | `{zoneIndex:1, zone:'回响之径', cp:1}` |
| 12 | 隐藏宝箱：x2660 根须台可开启并增加金币 | `{chestOpened:true, coins:10}` |
| 13 | 击败残响之灵：图鉴收录 `echo`，场上残响之灵 6、敌人数 9 | `echoes:6, alive:9` |
| 14 | 苔苔「生命之叶」：hp 3→4，事件 `aid:moss`，冷却约 24 秒 | `{hp:4, timer:23.92}` |
| 15 | 霜霜「霜晶庇护」：`shieldTimer 1.2`，事件 `aid:frost`，冷却约 20 秒 | `{shield:1.2, timer:19.92}` |
| 16 | 焰焰「余烬援护」：追踪余烬弹命中（28→27），`boltFired 1`，冷却约 10 秒 | `{before:28, after:27, timer:8.29}` |
| 17 | 踏入源核之心：区域切换、EON 苏醒、血条「归寂之影 · EON 40 / 40」、四招提示 toast | `barHidden:false, hpText:'40 / 40'` |
| 18 | 一阶段招式：事件序列 `telegraph:slam → dive → slam → telegraph:burst → burst`，敌弹 kinds 全为 `eon` | `ev:[…]` |
| 19 | 二阶段：`hurtBoss(20)` → hp 20、`phase2 true` | `{bossHp:20, phase2:true}` |
| 20 | 二阶段侵蚀领域：降下 5 个 `warn` 预警圈，期间状态保持 `playing` | `n:5` |
| 21 | 侵蚀领域时序（确定性）：3 杆 `warn` 保持 → 0.72s 后全部 `active` → 约 0.9s 后消散 `done`；站柱内 hp 6→5 且单次命中；再推进 0.12s 仍为 5 | `{n0:3, warn:[warn×3], active:[active×3], doneLeft:0, hitHp:5, afterHp:5}` |
| 22 | 归寂屏障：未击败 EON 时挡回（x 4844），toast「归寂屏障挡住了去路，先击败生命源核前的归寂之影！」，门未开 | `{open:false, gateOpen:false, x:4844}` |
| 23 | 击败 EON：hp 4→5、`bossDefeated / barrierOpen / gateOpen`、图鉴 `boss_eon`、toast「归寂之影散去了！归寂屏障消散，向右穿过新生之门！」 | `{hpAfter:5, barrierOpen:true, gateOpen:true}` |
| 24 | 终章结算：`FINALE CLEAR`、「终章通关！」、描述含 EON / 四力重归循环、`isFinale`、无「继续冒险」 | `{kicker:'FINALE CLEAR', nextHidden:true, finale:true}` |
| 25 | 终章奖励：徽章 `genesis_clear`「归寂回响」、解锁「五章通关」+ 五关名称、`bonus 180 + 星级×15 + 首通 30`、钱包入账 | `badges:[speed_runner, genesis_clear]` |
| 26 | 结局画面「归寂回响」：`data-screen="ending"`、标题「爱，是生命最伟大的进化」/ `LOVE IS THE GREATEST EVOLUTION.`、四伙伴芯片、含「现在，轮到你了。」、两个按钮、默认焦点 `btn-ending-home`、`endingSeen:false` | `{vis:true, screen:'ending', title:'爱，是生命最伟大的进化'}` |
| 27 | 结局「重游终章」：关闭结局、`endingSeen:true` 且立即写入本地存档、重开终章（cp 0 / Boss sleep / 四伙伴 / `maxJumps 3`） | `{state:'playing', cp:0, boss:'sleep'}`；本地存档 `endingSeen:true`、`levels.genesis.cleared:true` |
| 28 | 云云「风之托举」：真实按键空中连续三段跳（`jumpsUsed 1→2→3`，每段 `vy` 明显为负） | `t1:[1,-423] t2:[2,-455] t3:[3,-469]` |
| 29 | 三段跳落地后跳跃次数归 0、状态恢复 | `{onGround:true, jumps:0, hp:6}` |
| 30 | 返回首页：终章入口 `is-cleared` / 已通关 / 隐藏 NEW、冒险日志含「生命源境 最佳 X 分 · 星级」、结局 / 结算 / 暂停面板均隐藏、面板在舞台内 | `rec: … 生命源境 最佳 1463 分 · 星级 ★★` |
| 31 | 通关后仍可从首页终章入口重玩：四伙伴同行、EON 40 沉睡、果实 8、金币 0、检查点 0 | `{id:'genesis', boss:'sleep', hp:40, fruits:8, coins:0}` |

### 5.3 8d / 8f 中同步更新与新增的 4.0 口径用例（已计入 60 + 36）

- 8d：世界地图 5 节点（全新存档 / 2.x 旧档 / 森林 + 冰洞档）；点击未解锁节点（含终章）只提示条件；关卡选择 5 卡（含 `5-1 生命源境` 未解锁）；收藏页 11 徽章 + 13 图鉴（`？？？`）；故事面板 5 章节条（终章可玩）。
- 8f：四章通关结算徽章 `sky_clear / four_forces / all_companions`、`nextLevelId='genesis'`、继续冒险可见、云云加入；首页终章入口解锁、天空已通关；世界地图四关 `is-cleared` + 终章 `is-open`；「开始冒险」进入终章；未知 `levelId` 回退 `forest`；`run.levelId='genesis'` 续玩（cp 1 / coins 7 / fruits 1 / 已击败残响之灵）。

---

## 6. 调试接口使用说明

`window.__DINO__.debug` 仅用于缩短跑图与确定性验证，不改变任何游戏平衡：

| 接口 | 8g 中的用途 |
| --- | --- |
| `teleport(x, y?)` | 快速到达回响之径 / 宝箱 / cp_2 / 竞技场 / 终点门 |
| `setHp / clearInvuln` | 验证侵蚀柱命中（hp 6 → 5）与伙伴治疗（hp 3 → 4） |
| `hurtEnemy('echo_1')` | 验证残响之灵图鉴收录与场上数量 |
| `hurtBoss(20) / hurtBoss(999)` | 直接进入二阶段（hp 20）与击败流程（屏障 / 门 / 图鉴 / 结算 / 结局） |
| `companionTick(s) / setCompanionTimer(id, s)` | 确定性触发苔苔 / 霜霜 / 焰焰助力，验证效果、事件与冷却 |
| `erosionTick(s) / spawnErosion(x)` | 确定性验证侵蚀领域 `warn → active → done` 时序与单次命中 |
| `snapshot()` | 读取 `companions / companionTimer / companionBolts / maxJumps / erosions / eonEvents / endingSeen / lastResult` 等 |

> 三段跳（`Space` 连按 3 次）、结局按钮点击、「重游终章 / 回到首页」、终章入口点击、返回首页后的状态检查全部由真实键盘 / 鼠标输入驱动；Boss 招式事件（`telegraph:slam → dive → slam → telegraph:burst → burst`）与侵蚀领域二阶段触发由真实游戏循环与真实时间推进产生（`hurtBoss(20)` 仅用于把生命压到阈值）。

---

## 7. 公网线上回归

| 项 | 结果 |
| --- | --- |
| 地址 | `https://green-dino-dev.github.io/Dino-Adventure/` |
| 部署版本 | 4.0.0，功能提交 `7492e7e`，文档提交 `bcc015d`，Actions run `51521003652`（success） |
| 资源校验 | 线上 `index.html` / `assets/index-ClgPbUPb.js` / `assets/index-xqkuyo1d.css` / `favicon.svg` 均 HTTP 200，sha256 与本地 `dist/` 一致 |
| 自动化回归 | **364 / 364 通过**（21 个测试页面；0 未捕获异常 / 0 `console.error` / 0 资源加载失败） |
| 回归轮次 | 线上共执行 2 次：第 1 次 302 / 305（代理通道 3 次 `ERR_CONNECTION_CLOSED` 打断子资源加载：8d 某页面因此超时 1 项 + 运行期检查 2 项，属本机网络抖动，非版本问题）；第 2 次 **364 / 364 通过**（脚本自动重试导航 7 次后完成；落石 `states:["hang","warn","fall","gone"]`、`rockHp 5`，碧焰弹 `particles:"15→max 25"`） |
| 访问方式 | 本机热点网络访问 `github.io` 间歇连接重置，经代理通道 `DINO_PROXY` 执行，脚本对导航自动重试（最多 4 次）；线上全量回归经 2 次执行完成，以第 2 次结果为准 |

---

## 8. 截图抽检（8 张，归档于 `docs/screenshots/4.0/`）

| 归档文件 | 测试产出 | 对应断言 / 内容 |
| --- | --- | --- |
| `01-genesis-start.png` | `64-genesis-start.png` | 终章开局：`genesis` 主题、寂静回廊、满状态 6 心、四伙伴同行、Boss 沉睡（血条隐藏） |
| `02-adv-companions.png` | `65-adv-companions.png` | 冒险手册「伙伴」页签：标题「伙伴 / COMPANIONS」、汇总 4 / 4、四张已同行卡与助力 / 冷却 |
| `03-genesis-boss.png` | `66-genesis-boss.png` | 归寂之影 EON 一阶段：血条「归寂之影 · EON 40 / 40」、竞技场高台 |
| `04-genesis-phase2-field.png` | `67-genesis-phase2-field.png` | 二阶段侵蚀领域：预警圈与侵蚀柱、EON 炽橙配色 |
| `05-genesis-barrier-open.png` | `68-genesis-barrier-open.png` | 击败 EON 后：归寂屏障消散、新生之门开启 |
| `06-genesis-ending.png` | `69-genesis-ending.png` | 结局画面「归寂回响」：标题「爱，是生命最伟大的进化」、四位伙伴芯片、两个按钮 |
| `07-genesis-triple-jump.png` | `70-genesis-triple-jump.png` | 云云「风之托举」：真实按键三段跳 |
| `08-genesis-home-cleared.png` | `71-genesis-home-cleared.png` | 通关后首页：终章入口已通关（隐藏 NEW）、冒险日志新增「生命源境 最佳 X 分 · 星级」 |

> 全部截图为测试第 8g 节在真实浏览器（1280×720）中由 `shot(pg, '…')` 产出，人工抽检确认版面、文案与状态正确。

---

## 9. 未覆盖 / 未人工验证的项

- 未在真实 Android / iOS 手机上人工试玩终章 EON 战与结局画面；手机横屏仅以 Chromium 移动模拟（844×390 + 触控）验证版面不溢出。
- 终章难度曲线（EON 40 HP、前摇 0.40–0.56s、伙伴冷却 10–24s）未经真人多轮试玩调优。
- 未做真实听感评审（终章旋律与 10 个新音效仅验证 `AudioContext` 创建与调用不报错）。
- 未做真机帧耗时 / 长帧量化。
- 未另派独立 QA 子 Agent 复核（由主 Agent + 自动化套件 + 截图人工审查完成）。

---

## 10. 结论

4.0 的终章关卡、归寂之影 EON、侵蚀领域、残响之灵、伙伴同行、三项新界面（首页终章入口 / 伙伴页签 / 结局画面）、终章结算与老存档兼容均按设计落地；本地连续两轮 364 / 364 全绿，线上 364 / 364 通过，可以发布。

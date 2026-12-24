# 6.0「同行之心」QA 报告 · QA REPORT

> 版本：6.0.0 ｜ 日期：2026-12-24 ｜ 环境：Windows + Microsoft Edge（Chromium）headless，1280×720 桌面 + 568×320 / 844×390 手机横屏 + 390×844 竖屏

---

## 1. 测试范围

- 自动化：`npm run test:smoke`（`tests/smoke.mjs`，playwright-core + 本机 Edge，真实 rAF + 真实键鼠 / 触控输入）。
- 目标：生产构建预览 `http://127.0.0.1:4173/`（本地）与 GitHub Pages 公网地址（线上）。
- 断言总数：**423 项**（5.0 为 391 项；6.0 更新旧流程口径并新增 8i「6.0 同行之心」32 项）。
- 手机适配探针：`probe6.mjs`（568×320 横屏触屏 + 390×844 竖屏）实测首页 / 对话阶段 / 常规游玩 / 全屏进入退出 / 竖屏提示各元素矩形，用于确定布局与断言阈值。

## 2. 6.0 新增覆盖点（8i「6.0 同行之心」32 项）

### 2.1 对话阶段（桌面 1280×720，全新存档）

- 踏入微光森林播放 `world_forest` → `dialogPhase === true`、`#dialog-phase`「对话阶段 · 敌人停手」与 `#dialog-skip` 可见、`#stage / #hud` 带 `is-dialog-phase`、连击条隐藏；首次挑战试炼 Lv.0（`enemyHpMul 1`、Boss 18）。
- 对话阶段冻结：0.7 秒内 `runTime` 不变、小怪位置不变、`damagePlayer(1)` 返回 `false` 且生命不变。
- 点击「跳过本段」：`world_forest` 不收录、退出对话阶段、对话框 / 提示 / 跳过按钮隐藏；跳过瞬间 `invulnTimer` 0.69–0.7（在按钮 `pointerdown` 处理器之后同一事件循环内同步读取，避免公网往返延迟导致衰减误判）。
- 播完（`flushDialog`）：收录 `world_forest`、退出对话阶段、无敌缓冲 ≈0.7。
- 区域见闻 `lore_ice_frostfield`：`dialogPhase === false`、不显示徽章与跳过按钮、计时继续（0.5 秒内明显增加）。
- 瞬时鼓励台词（`cheer_test`，transient）：`dialogPhase === false`、不显示徽章与跳过按钮。
- 守护者初醒 `boss_moss_intro`：顶掉正在播的 `lore_volcano_frontier`（剧情对话优先）、对话阶段生效、Boss 唤醒 18 / 18；对话阶段 0.6 秒内 Boss 攻击保持 idle、生命不变、计时冻结。
- 抢先击败 Boss：`boss_moss_intro` 被跳过（不收录），立刻接上 `boss_moss_outro` 并保持对话阶段；播完后收录 `boss_moss_outro`、退出对话阶段、0.7 秒无敌。

### 2.2 途中相遇与同行伙伴

- 新存档进入森林：`encounter = { moss, x 5110, state 'waiting' }`；走到 x=5110 触发 `meet_forest`（`companion` / 1 / 4 / 对话阶段 / `talking` / 尚未加入）。
- 点击「跳过本段」跳过 `meet_forest`：`guests = ['moss']`、`encounter.state = 'joined'`、toast「苔苔加入了同行！本关内它会一直陪着你」、`save.run.guests` 含 `moss`、未读台词不收录、对话阶段结束、出战队伍为空时仍只有二段跳。
- 同行伙伴助力：非终章关卡，生命 3、苔苔计时器归零 → `companionTick(0.4)` 后生命 4、冷却约 23.6–24 秒。
- 读档续玩（脏存档）：`run.guests = ['moss','moss','ghost',42,'frost','ember','aeri']` → 清洗为 `moss / frost / ember / aeri`；继续森林存档时因火山已通关自动补齐焰焰并接替最早加入的苔苔出战（出战 `frost / ember`，已拥有 `moss / frost / ember`），同行伙伴为 `moss / aeri`，`maxJumps === 3`（云云同行三段跳），不再生成相遇点；新出战但未收录专属对话的焰焰自动播放 `travel_forest_ember`（对话阶段）。

### 2.3 试炼难度

- 首次通关（试炼 Lv.0）：`lastResult.trialTier 0 / trialBonus 0 / clears 1`、`rewardTotal = 金币 + 通关 + 星级 + 首通`、结算面板无「试炼 Lv.」、`save.levels.forest.clears === 1`、苔苔正式加入。
- 重新挑战（`#btn-result-retry`）：先播 `travel_forest_moss`，之后试炼 Lv.1（`enemyHpMul 1.25`、Boss 18 → 23、史莱姆 2 → 3），`#hud-trial` 显示「试炼 Lv.1」且 `title` 含 ×1.25 / +30%、`#hud-center.has-trial`。
- 试炼 Lv.1 再通关：`trialTier 1`、`trialBonus = round(基础 × 30%) > 0`、`rewardTotal = 通关 + 星级 + 金币 + 试炼加成`、`clears 2`、结算含「试炼 Lv.1 +N」、钱包一致。
- 界面：首页记录行「· 试炼 Lv.2」；关卡卡森林 `data-trial="2"`「已通关 2 次 · 试炼 Lv.2 · ×1.5 · +60%」；冰洞 `.is-fresh` `data-trial="0"`「首次挑战为标准难度…最高 Lv.5」；世界地图森林节点「试炼 Lv.2」。
- 脏存档：森林 `clears 9` → 试炼 Lv.5 封顶（×2.25、Boss 41、史莱姆 5、HUD「试炼 Lv.5」×2.25 / +150%）；冰洞未通关 `clears 5 → 0`；火山旧记录 `cleared: true` 无 `clears` → 补 1（试炼 Lv.1）。

### 2.4 爽快战斗

- 连击：真实 `J` 键尾击连续命中 `slime_1` 两次 → `combo.count 2`、`best ≥ 2`、`timer > 1.4`、`#hud-combo` 显示「×2」、`dataset.count 2`、进度条 `scaleX(...)`；2.75 秒后 `count 0`、HUD 隐藏、`best` 保留。
- 打击感：`attackCooldown 0.30 → 0.21`（返还 0.09）、`hitStop 0.065`、冲击波 `maxRadius 40`；连续 10 次命中 → `count 10`、飘字「连击不断！ ×10」、HUD `is-hot`、文本「×10」；击败小怪 → `hitStop ≥ 0.035`、冲击波 `maxRadius 52`、连击继续累加 11。
- 受伤：`damagePlayer(1)` 后连击 11 → 0、生命 5 → 4。

### 2.5 手机适配

- 568×320 横屏首页：`scrollWidth 568 / scrollHeight 320`、面板 246×263 与「开始冒险」完整在视口内、旋转提示隐藏、`--tb-boost = 1.213` 与 `viewport().touchBoost.toFixed(3)` 一致。
- 568×320 对话阶段：对话框 321×69 在视口内、徽章在对话框上方、「跳过本段」≥ 60×28（实测 67×31，位于对话框内部右侧）；对话框与区域名牌 / 右上按钮 / 技能栏 / 统计栏、徽章与对话框 / 技能栏 / 右上按钮、跳过按钮与统计栏、区域名牌与右上按钮全部不重叠。
- 568×320 常规游玩：HUD 统计栏 / 区域名牌（295–354）/ 右上按钮（373–555）不重叠；6 个触控按钮全部显示、在视口内且 ≥ 48×48（left 59×59、right 59×59、fire 49×49、attack 50×50、dash 49×49、jump 64×64）；全屏按钮 53×36；无横向溢出。
- 全屏：点击 `#btn-fullscreen` → `lastAction 'enter'`、`fullscreen true`、文案「退出全屏」、`aria-pressed true`、`is-on`；再点 → `lastAction 'exit'`、`fullscreen false`、文案「全屏」、`aria-pressed false`（headless 下 `screen.orientation.lock` 不可用 → `locked false`，`error` 记录原因）。
- 390×844 竖屏：旋转提示铺满视口、`showHint true`、`orientation 'portrait'`；「全屏并尝试横屏」与「仍然竖屏继续」均 200×44 且在视口内；点击「全屏并尝试横屏」→ 进入全屏、状态行「已进入全屏——现在把手机横过来就能全屏游玩。」、提示保持可见；点击「仍然竖屏继续」→ 提示关闭、`showHint false`、`dismissed true`、无横向溢出。

### 2.6 旧用例口径更新（不减少覆盖面）

- 进入关卡后先 `flushDialog()`（对话阶段冻结计时 / 战斗）：第 2 节、第 5 节重新挑战、8c / 8d / 8e / 8f / 8g 若干处。
- 第 5 节「重新挑战」进入试炼 Lv.1：Boss 18 → 23（`hits 9 → 12`，每击 2 伤害）；读档续玩仍为标准难度 18。
- 8c 冰洞：霜霜相遇点（x3590）在 cp_3 旁 → 传送后走完相遇对话并清空同行伙伴，避免 2.0 基线断言被同行助力干扰。
- 8d 冰洞（试炼 Lv.1）：`frost_1` 生命 3 → 4，吐息段改为先看 4 → 1 再补尾击击败。
- 8h 故事册：55 → 59 段（世界 5 / 见闻 15 / 伙伴 24 / 守护者 15，含 `meet_forest / meet_ice / meet_volcano / meet_sky`）。

## 3. 缺陷与修复记录

| 编号 | 问题 | 处理 |
| --- | --- | --- |
| D1 | 对话阶段把区域见闻 `lore` 也纳入冻结 → 跨区见闻冻结岩浆甲虫冲锋、Boss 唤醒、冰柱坠落（第 1 轮 8c / 8e / 8f 多项失败） | `isDialoguePhase()` 排除 `transient` 与 `category === 'lore'`；`_prioritizeDialogue()` 让剧情对话顶掉见闻；`showDialogLine` 按 `phase` 决定是否显示提示 / 跳过按钮 |
| D2 | 第 5 节重新挑战后苔苔同行对话冻结计时（`Δt=0`，2 项失败） | 测试在 `#btn-result-retry` 后 `flushDialog()`（真实行为：同行对话属于对话阶段） |
| D3 | 出战队伍含云云时，在森林等非终章关卡失去三段跳（第 2 轮 8h 2 项失败） | 新增 `_refreshMaxJumps()`：`activeCompanions ∪ guestCompanions` 含 `aeri` 即三段跳 |
| D4 | 568×320 下「跳过本段」仅 51×15 CSS 像素、右上按钮仅 24 CSS 像素高 | 触屏用 `calc(Npx * var(--tb-boost))` 放大（跳过按钮 67×31、按钮 53–64×36）；区域名牌左移 `right: 348px`；对话阶段名牌 `top: 98px` |
| D5 | 探针确认 568×320 对话阶段对话框与 HUD 重叠（初版） | 触屏对话阶段对话框 `left: 10px; top: 100px; width: min(560px, 58%)`，HUD 中央列让到右上按钮下方；自动化逐对矩形检测不重叠 |
| D6 | 抢先击败 Boss 后 `boss_moss_outro`「和解」被队列中的区域见闻压住（第 3 轮 8i 失败） | `_onBossDefeated` 在 `_queueDialogIfNew(outro)` 之后调用 `_prioritizeDialogue()`，立刻让「和解」顶掉见闻 |
| D7 | 对话结束（跳过 / 播完）后 `#dialog-skip` 仍残留 `hidden` 未加（第 3 轮 8i 失败） | `GameUI.hideDialog()` 同步 `dialogSkip.classList.add('hidden')` 与 `dialogPhase.classList.add('hidden')` |
| D9 | 第 5 轮 1 项旧用例偶发失败：终章结局默认焦点（`btn-ending-home`）未在测试等待的 260ms 内落定 | 测试在断言前等待 `document.activeElement.id === 'btn-ending-home'`（最多 2 秒）；产品逻辑不变（30ms 定时器落焦） |
| D10 | 公网回归：8i「跳过本段」无敌缓冲断言在点击往返后读取，缓冲已衰减到 0.30（本地远快所以通过）；另线上出现 1 次旧用例「地脉喷口」时序偶发与 2 次代理 `ERR_CONNECTION_CLOSED` | 测试在按钮 `pointerdown` 之后同步捕获 `invulnTimer` 并断言 0.69–0.7；对话结束 / 和解播完的精确缓冲值同步断言 ≥ 0.69，衰减断言放宽为 > 0.05；网络重置按既有重试策略重跑 |
| D8 | 第 4 轮 8i 唯一失败：续玩存档后出战队伍新增焰焰，自动播放 `travel_forest_ember`（对话阶段），测试却断言当前无对话 | 测试断言改为 `dialog === 'travel_forest_ember'`（真实行为）；另把连击 `dataset.count` 改读 `#hud-combo`、竖屏旋转提示改查 `is-visible` / `aria-hidden`、手机对话阶段不再把跳过按钮（位于对话框内部）算作重叠 |

## 4. 本地回归

| 轮次 | 结果 | 说明 |
| --- | --- | --- |
| 第 1 轮（5.0 口径 391 项） | 运行至 8e 中止 | 5m35s 后中止；已暴露：第 3 节尖刺超时、第 5 节计时冻结 2 项、8c 冰柱、8e 熔岩甲虫 / 熔岩巨龙、8f 风灵 / 苍穹巨鹏——均定位为 lore 冻结战斗与同行对话冻结计时（D1 / D2） |
| 第 2 轮（391 项） | 389 / 391 | 余 8h 2 项：出战云云在森林失去三段跳（D3） |
| 第 3 轮（423 项，新增 8i） | 414 / 423（7m01s） | 9 项失败均在新增 8i：跳过 / 结束缓冲的无敌区间与跳过按钮残留（D7）、连击 `dataset.count` 读错元素、`hotHud.count` 过严、抢先击败后「和解」被见闻压住（D6）、续玩存档同行伙伴预期（火山已通关自动补齐焰焰并轮换出战）、手机对话阶段把跳过按钮算重叠、旋转提示隐藏方式（`is-visible` / `aria-hidden`）、568×320 首页旋转提示判定；均已修复（产品 D6 / D7，其余为测试口径） |
| 第 4 轮 | 422 / 423 | 8i 全部通过，仅余 1 项：续玩存档后出战队伍新增焰焰，自动播放 `travel_forest_ember`（对话阶段），测试仍断言当前无对话（D8）；已修正 |
| 第 5 轮 | 422 / 423（7m12s） | 8i 全部通过；1 项旧用例偶发时序失败：终章结局默认焦点由 `showEnding` 的 30ms 定时器落焦，高负载下晚于测试的 260ms 等待（第 3、4 轮均通过）；测试改为等待焦点落定后再断言（D9） |
| 第 6 轮 | 423 / 423（7m29s） | 失败 0；0 未捕获异常 / 0 `console.error` / 0 资源加载失败；第 5 轮修正的焦点等待生效 |
| 第 7 轮 | 423 / 423（7m27s） | 失败 0；0 未捕获异常 / 0 `console.error` / 0 资源加载失败 |
| 第 8 轮 | 423 / 423（7m34s） | 失败 0；0 未捕获异常 / 0 `console.error` / 0 资源加载失败；第 6、7、8 轮连续全绿（27 个测试页面） |
| 第 9 轮 | 423 / 423 | 失败 0；测试按公网回归暴露的 D10 加固（跳过 / 结束 / 和解的无敌缓冲同步捕获）后首轮，27 个测试页面 |
| 第 10 轮 | 423 / 423 | 失败 0；0 未捕获异常 / 0 `console.error` / 0 资源加载失败；27 个测试页面 |
| 第 11 轮 | 423 / 423 | 失败 0；0 未捕获异常 / 0 `console.error` / 0 资源加载失败；最终测试文件连续第三轮全绿（第 9、10、11 轮合计 21m50s） |

## 5. 最终连续全绿（第 9、10、11 轮）

| 轮次 | 环境 | 结果 | 备注 |
| --- | --- | --- | --- |
| 第 9 轮 | 本地生产构建预览 `http://127.0.0.1:4173/`（`dist/index.html` 35.03 kB、`dist/assets/index-MB5FtZWC.css` 75.29 kB、`dist/assets/index-DfS_tk0L.js` 439.19 kB） | 423 / 423 | 失败 0；0 未捕获异常 / 0 `console.error` / 0 资源加载失败；27 个测试页面 |
| 第 10 轮 | 本地生产构建预览 `http://127.0.0.1:4173/`（同一构建产物） | 423 / 423 | 失败 0；0 未捕获异常 / 0 `console.error` / 0 资源加载失败；27 个测试页面 |
| 第 11 轮 | 本地生产构建预览 `http://127.0.0.1:4173/`（同一构建产物；最终测试文件） | 423 / 423 | 失败 0；0 未捕获异常 / 0 `console.error` / 0 资源加载失败；27 个测试页面（三轮合计 21m50s） |

> 说明：第 6、7、8 轮也曾连续全绿；此后因公网回归暴露 D10（无敌缓冲读取时机），仅修改 `tests/smoke.mjs` 的断言捕获方式（产品代码与构建产物未变），再以最终测试文件完成第 9、10、11 轮连续全绿。

## 6. 线上回归

| 项目 | 结果 |
| --- | --- |
| Actions run | `51588681168`（2026-12-24 20:51（北京时间）） |
| 线上资源校验 | 线上 `index.html`（35866 B）/ `assets/index-DfS_tk0L.js` / `assets/index-MB5FtZWC.css` / `favicon.svg` 均 200 且 sha256 与本地 `dist/` 一致 |
| 公网地址回归 | `https://green-dino-dev.github.io/Dino-Adventure/` **423 / 423**（失败 0） |
| 说明 | 一次通过 423 / 423（失败 0，27 个测试页面；经本机代理通道 `DINO_PROXY` 访问，用时 17 分 23 秒） |
| 线上回归过程 | 共 4 次尝试：① 385 / 389（CSS `ERR_CONNECTION_CLOSED`，2 个环节超时）；② 422 / 423（旧用例「地脉喷口」喷发后取快照时序偶发）；③ 385 / 387（`goto` 被重置 + 8i「跳过本段」缓冲读取过晚，D10）；修正测试断言（仅 `tests/smoke.mjs`，产品与构建产物未变）后 ④ **423 / 423 一次通过**（17m23s） |

## 7. 结论

6.0「同行之心」的对话阶段、途中相遇与同行伙伴、试炼难度、爽快战斗与手机适配全部通过；本地连续三轮（第 9、10、11 轮）与线上回归全绿，可交付上线。

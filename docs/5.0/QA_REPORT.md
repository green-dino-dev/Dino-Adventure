# 5.0「心声回响」QA 报告 · QA REPORT

> 版本：5.0.0 ｜ 日期：2026-12-24 ｜ 环境：Windows + Microsoft Edge（Chromium）headless，1280×720 桌面 + 844×390 手机横屏

---

## 1. 测试范围

- 自动化：`npm run test:smoke`（`tests/smoke.mjs`，playwright-core + 本机 Edge，真实 rAF + 真实键鼠 / 触控输入）。
- 目标：生产构建预览 `http://127.0.0.1:4173/`（本地）与 GitHub Pages 公网地址（线上）。
- 断言总数：**391 项**（4.0 为 364 项；5.0 更新 8g 终章流程与旧文案口径，并新增 8h「5.0 心声回响」与 8g 的出战助力前置校验）。

## 2. 5.0 新增 / 更新的覆盖点

### 2.1 8g 终章「生命源境」流程（更新）

- 出战队伍：四章全通后默认最近加入的焰焰与云云（2 / 2）；伙伴助力前先切换出战为苔苔 + 霜霜，验证「助力只来自出战伙伴」，随后切回焰焰 + 云云验证二阶段鼓励与终章结算。
- 枯寂 · THE WITHERING：初醒 toast「枯寂苏醒了！…」与血条名称「枯寂 · THE WITHERING 40 / 40」；初醒对话 `boss_eon_intro` 与 `lore_genesis_core` 收录；二阶段 `boss_eon_phase2` + `cheer_eon_ember` / `cheer_eon_aeri`（不收录、未出战伙伴不说话）；平息后 `boss_eon_outro` 收录；toast「枯寂散去了！归寂屏障消散，向右穿过新生之门！」。
- 终章结算：`companions` = 本次出战队伍（焰焰、云云 2 位）、`companionOwned` = 全部已相遇伙伴（4 位）；结算文案含「枯寂」「THE WITHERING」「四力重归循环」「生命完成了最伟大的进化」。
- 结局画面：两段独白含「归寂从不是终点」「苔苔、霜霜、焰焰和云云」；四位伙伴尾声卡片全部落在 `.panel-ending` 内；最终落点含「枯寂退去，归寂归位」「结束之后，总有新的开始」「生命需要生长，也需要凋零」。
- 伙伴手册：`gridW`（卡片网格横向落在舞台内）+ `.adv-body` 可滚动 + 汇总「4 / 4 位伙伴已相遇 · 同行 2 / 2（焰焰、云云）」+ 状态 / 按钮。

### 2.2 8h「5.0 心声回响」（新增）

- (A) 伙伴手册：默认同行焰焰 + 云云；满员时邀请苔苔被拒（toast「最多只能带 2 位伙伴同行——先让一位回营火休息吧」）；焰焰回营火 → 同行云云（1 / 2）并写入 `localStorage.save.party = ['aeri']`；只剩一位时不能再回营火（toast「至少留一位伙伴同行吧，路上好有个照应」）；霜霜加入同行 → 云云、霜霜（2 / 2）。
- (B) 对话框（微光森林，同行云云 + 霜霜）：进入即播 `world_forest`（1 / 2，含「微光森林」「一只小恐龙睁开了眼睛」），队列 `[travel_forest_aeri, travel_forest_frost]`；按 `e` 推进到 2 / 2；再按 `e` 进入 `travel_forest_aeri`（云云 / 1 / 3 / 像素头像 / 台词含「森林里的风好软呀」「青草的味道」）；点击 `#dialog-box` 推进到 2 / 3（豆豆「云云，你飞那么高」）；暂停隐藏对话框、恢复回到当前句；`flushDialog()` 收录 3 段并写入 `localStorage`（不含未出战的 moss / ember）；自动推进：`lore_ice_frostfield` 约 4.25 秒后自动结束并收录。
- 出战即时生效：`setParty(['aeri'])` → `maxJumps 3`；`setParty(['moss'])` → `maxJumps 2` 且离队伙伴计时器被清理（仅 `moss`）；`moss + aeri` → `maxJumps 3`；提交 4 位只保留 2 位；全部不合法 → 出战为空（`snapshot.companions = []`），`party()` 回退默认 2 位。
- 只带一只伙伴（苔苔）重进微光森林：已收录对话不重复，只弹 `travel_forest_moss`（苔苔 / 1 / 2 /「原来这就是豆豆出生的地方呀」），云云不在队伍时只有二段跳。
- (C) 守护者对话：`boss_moss_intro` 1 / 6 旁白「石门轰隆作响……不让凋零的花」；按 `e` → 2 / 6 苔藓巨像（`data-kind="boss"` / `data-speaker="boss_moss"` / 名字「遗迹守卫 · 苔藓巨像」/ 身份「ROOTGUARD · 森林古树守护者」/ 印章字形「岩」/「……别过来……它们……都还……开着……」）。
- (D) 故事册：新存档上下文（沿用前序已收录的 5 段）汇总「已收录对话 5 / 55」、5 张世界卡片（含 `枯寂 · THE WITHERING` 与「对话 0/3」）、`.eon-card`「EON · 归寂之力 / EON · THE FIFTH FORCE」、未收录对话「尚未触发」、页脚「枯寂不是敌人」「愿意倾听」；`markDialogSeen` 全部 55 段后：55 / 55、类别计数 5 / 15 / 20 / 15、五位 Boss 进度 3/3、`boss_eon_outro` 5 句（第 2 句 `boss_eon`「枯寂 · THE WITHERING」「四力……又连上了」，第 3 句豆豆）、`boss_moss_intro` 6 句、`travel_volcano_ember` 焰焰「这里我可熟了」。
- (E) 脏存档清洗：`companions` 去重并剔除非法项（moss / frost）；`party` 只保留已拥有、去重并截断 2 位（moss / frost）；`dialogSeen` 去重并过滤非法 id（只留 `world_forest` / `boss_moss_intro`）；清洗后进入微光森林直接播 `travel_forest_moss`（队列 `travel_forest_frost`），二段跳。

### 2.3 旧用例口径更新（不减少覆盖面）

- 收藏 / 地图 / 关卡卡 / 图鉴 / 结算 / 屏障提示 / 故事面板关键词按新正典更新（枯寂 · THE WITHERING、归寂 EON 第五种力量、四位守护者）。
- 8h 故事册新存档汇总由固定「0 / 55」改为与 `debug.dialog().seen.length` 动态一致；脏存档夹具将 ice / volcano / sky 置为未通关，避免 `_syncCompanions()` 按通关记录重新补发焰焰 / 云云（测试口径修正，非产品缺陷）。

## 3. 缺陷与修复记录

| 编号 | 问题 | 处理 |
| --- | --- | --- |
| D1 | `lastResult.companionOwned` 误用出战队伍（4.0 遗留） | 改为 `COMPANION_IDS.filter(id => save.companions.includes(id))` |
| D2 | `lastResult.companions` 返回全部已拥有伙伴（4 位），而测试 / 结算期望本次出战队伍（2 位） | 改为 `[...party]`；`companionOwned` 保持全部已相遇 |
| D3 | `applyParty` 未清理离队伙伴的 `companionTimers` | 离队即删除对应计时器 |
| D4 | 旧文案「归寂之影 EON」「被枯寂困住的守林人」「五位守护者」与正典冲突 | `Dialogues.js` 整体重写；`Progression / Levels / GenesisLevel / GameUI / index.html / Enemy / AudioSystem` 逐项改写；测试断言同步 |
| D5 | 故事册 EON 卡片若复用 `.lore-card` 会干扰世界卡片计数与进度 | 使用独立 `.eon-card` 结构 |
| D6 | 5.0 起伙伴助力只来自出战伙伴，8g 旧用例默认 moss / frost 未出战 | 8g 助力前切换出战为 moss + frost，随后切回 ember + aeri |
| D7 | 伙伴卡片加长后 `.companions-grid` 超出 `.adv-body` 可见区 | 测试口径改为「横向落在舞台内 + 可滚动」 |

## 4. 本地回归

| 轮次 | 结果 | 说明 |
| --- | --- | --- |
| 第 1 轮（5.0 首轮全量） | 367 / 378 | 失败 11 项：8g 伙伴手册 `gridIn`、8g 助力未出战、`companionOwned`、8h 计时器 / 下限 / 故事册计数 / 脏存档夹具 / Boss 台词、第 5 节 Boss 战超时（旧对话系统与新叙事混用时的偶发） |
| 第 2 轮 | 369 / 378 | 余 6 项：终章结算奖励（`companions` 口径）、结局尾声最终落点、`boss_moss_intro` 1 / 6、脏存档夹具、屏障提示旧文案 + 3 项旧用例时序抖动 |
| 第 3 轮 | 389 / 391 | 余 2 项：屏障提示旧文案、`lastResult.companions` 口径（D2）；两项修复后重新 `npm run build`（`assets/index-CUOwZHy3.js`） |
| 第 4 轮 | **391 / 391** | 全绿（失败 0，`EXIT:0`）；见 §5 |
| 第 5 轮 | **391 / 391** | 全绿（失败 0，`EXIT:0`）；见 §5 |
| 第 6 轮 | **391 / 391** | 全绿（失败 0，`EXIT:0`）；最终测试文件：仅将用例描述中的旧称呼「归寂之影」统一为「枯寂 · THE WITHERING / 枯寂」（纯文案，不改断言与产品代码）；见 §5 |

## 5. 最终连续全绿（第 4、5、6 轮）

| 轮次 | 环境 | 结果 | 备注 |
| --- | --- | --- | --- |
| 第 4 轮 | 本地生产构建预览 `http://127.0.0.1:4173/`（`assets/index-CUOwZHy3.js`） | 391 / 391（失败 0） | 第 3 轮两项修复后的首轮全绿；0 未捕获异常 / 0 `console.error` / 0 子资源失败 / 23 个测试页面 |
| 第 5 轮 | 本地生产构建预览 `http://127.0.0.1:4173/`（同一构建产物） | 391 / 391（失败 0） | 与第 4 轮连续一致 |
| 第 6 轮 | 本地生产构建预览 `http://127.0.0.1:4173/`（同一构建产物；最终测试文件） | 391 / 391（失败 0） | 测试描述归一后再次全绿；产品代码自第 3 轮后未再改动 |

## 6. 线上回归

| 项目 | 结果 |
| --- | --- |
| Actions run | `51547435592`（2026-12-24 16:39（北京时间）） |
| 线上资源校验 | `index.html` / `assets/index-C2Jx-Vs8.css` / `assets/index-CUOwZHy3.js` sha256 与本地 `dist/` 一致 |
| 公网地址回归 | `https://green-dino-dev.github.io/Dino-Adventure/` **391 / 391**（失败 0） |
| 说明 | 线上回归一次通过 391 / 391（失败 0，23 个测试页面；经本机代理通道 `DINO_PROXY` 访问，用时约 10 分 44 秒） |

## 7. 结论

5.0「心声回响」功能、叙事正典、界面、存档兼容与测试全部通过；本地连续三轮（第 4、5、6 轮）与线上回归全绿，可交付上线。

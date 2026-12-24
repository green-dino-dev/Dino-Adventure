# 6.0「同行之心」项目审查 · PROJECT AUDIT

> 版本：6.0.0 ｜ 日期：2026-12-24 ｜ 基线：5.0.0（`177e82e`，线上 391 / 391）

---

## 1. 起点状态

- 线上版本：5.0.0「心声回响」（功能提交 `9a6f656`、文档提交 `a61fbc9`、Actions run `51547435592`），本地与线上 391 / 391。
- 5.0 已实现：`Dialogues.js`（55 段对话，非阻塞对话框）、`Companions.js`（`PARTY_LIMIT = 2`、出战切换）、`Game.js` 对话队列与 `flushDialogues / advanceDialog / debug.dialog`、`GameUI` 故事册 / 结局尾声 / 对话框渲染、`SaveSystem` 的 `party / dialogSeen` 清洗、`ViewportManager` 视口适配。
- 受保护目录：`docs/2.0/`、`docs/ai_team/`（`??` 未跟踪，**本轮不修改、不暂存**）。
- 工作区起点：HEAD `177e82e`；本轮开始时 6.0 功能已在工作区实现（未提交），但尚未经过完整测试与发布流程。

## 2. 6.0 需求审查

| 需求 | 5.0 状态 | 差距 → 6.0 对策 |
| --- | --- | --- |
| 过剧情时 Boss 和小怪不攻击，处在对话阶段 | 非阻塞：对话播放时敌人照常攻击 | 新增 `isDialoguePhase()`：剧情 / 同行 / 相遇 / 守护者对话冻结敌人、Boss、机关、弹幕、计时；`damagePlayer` 拦截；结束 0.7s 无敌；见闻 / 鼓励台词不冻结；`_prioritizeDialogue` 让剧情对话优先于见闻 |
| 关卡扩展：途中遇到伙伴并对话 | 伙伴只在通关后加入 | 新增 `Encounters.js` 与 4 段 `meet_*` 对话；`_updateEncounter / _joinGuest`；同行伙伴（guest）跟随 + 助力 + 云云三段跳；`run.guests` 持久化；`Renderer` 绘制等待中的伙伴；手册未相遇卡提示 |
| 每一关之后难度增加 | 重玩难度不变 | `Progression` 试炼函数、`SaveSystem` 的 `clears`、`_beginGame` 生命倍率、`_triggerVictory` 奖励加成、HUD 徽章、结算明细、关卡卡 / 地图 / 首页展示 |
| 剧情舒适不影响战斗、战斗让玩家爽 | 单次顿帧 + 冲击波 | 连击计数与 HUD、2.4s 窗口、受伤清零、赞美飘字、尾击 / 冲撞返还冷却、击破回馈、Boss「破绽！」、`maxCombo` |
| 重点解决手机适配 | 844×390 已适配 | `--tb-boost` 缩放补偿、小屏 HUD 与跳过按钮放大、对话阶段触屏布局、全屏切换、竖屏「全屏并尝试横屏」、手势阻止、PWA meta |

## 3. 代码审查结论

- 对话阶段与见闻的边界：初版把 `lore` 也纳入冻结 → 跨区见闻会冻结岩浆甲虫冲锋、Boss 唤醒、冰柱等战斗流程（smoke 第 1 轮 8c / 8e / 8f 多项失败）→ 改为**只冻结剧情类对话**，并在 `_onBossWake / _onBossPhase2 / _updateEncounter` 调用 `_prioritizeDialogue()` 让剧情对话顶掉见闻。
- `maxJumps` 口径：初版用 `_aidList()`（非终章只含 guest）计算三段跳 → 出战队伍含云云时在森林等关卡失去三段跳（smoke 第 2 轮 8h 2 项失败）→ 改为 `_refreshMaxJumps()`：`activeCompanions ∪ guestCompanions` 含 `aeri` 即三段跳，所有世界生效。
- `sanitizeRun.guests`：`stringList` 已去重，过滤合法伙伴 id 后截断 4 位。
- `sanitizeLevelRecord.clears`：`cleared` 为真至少 1（旧存档补 1 → 试炼 Lv.1）；未通关一律 0。
- 手机端实测（568×320 / 390×844 探针）：发现 `#dialog-skip` 仅 51×15 CSS 像素、右上按钮仅 24 CSS 像素高 → 用 `--tb-boost` 放大（跳过按钮 67×31、按钮 53–64×36），并左移区域名牌、对话阶段名牌下移避让；探针复核无重叠。

## 4. 测试审查

- `tests/smoke.mjs` 由 391 项扩至 **423 项**（新增 8i「6.0 同行之心」32 项）。
- 旧用例口径更新（不减少覆盖面）：
  - 对话阶段下进入关卡会先播世界旁白 / 同行对话 → 相关用例在进入关卡后 `flushDialog()`；第 5 节重新挑战（试炼 Lv.1，Boss 23 生命、每击 2 伤害 → 12 次）；第 5 节 `#btn-result-retry` 后苔苔同行对话会冻结计时 → 先 `flushDialog()`。
  - 8c 冰洞：霜霜的相遇点在 cp_3 旁 → 传送后先走完相遇对话，并清空同行伙伴，避免 2.0 冰洞基线断言（护盾 / 受伤）被同行助力干扰。
  - 8d 冰洞（试炼 Lv.1）：`frost_1` 生命 3 → 4，吐息段改为「先看 4 → 1，再补尾击击败」。
  - 8h 故事册：55 → 59 段（含 4 段 `meet_*`）。

## 5. 结论

按「先修代码 → 再修测试 → 本地连续全绿 → 文档同步 → 提交发布 → 线上回归」推进；受保护目录不动；不新增依赖与外部素材。

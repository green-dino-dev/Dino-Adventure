# 5.0「心声回响」技术方案 · TECHNICAL PLAN

> 版本：5.0.0 ｜ 日期：2026-12-24 ｜ 约束：不换框架、零新增运行时依赖、不引入外部素材

---

## 1. 模块改动总览

| 文件 | 改动 |
| --- | --- |
| `src/game/Dialogues.js`（新增） | 55 段对话数据、`SPEAKERS`（含守护者全称与枯寂）、`WORLD_LORE`（5 篇）、`EON_LORE`、`COMPANION_EPILOGUES`、`ENDING_FINAL_LINE`、`DIALOGUE_CATEGORIES`、`lineDuration()`、查询与统计函数 |
| `src/game/Companions.js` | `PARTY_LIMIT = 2`；`normalizeParty / defaultParty / getParty / setPartyInSave / addCompanionToParty / togglePartyMember / partyNames`；四位伙伴 `story / cheer` 按新性格重写 |
| `src/game/Game.js` | 对话队列与 `tick()` 推进、`queueDialog / _queueDialogIfNew / advanceDialog / _updateDialog / _finishActiveDialog / flushDialogues / resetDialogue`；`_queueLevelIntroDialogues / _onBossPhase2 / _queueCheerLine`；`applyParty`；`lastResult.companionOwned` 修正；`_updateZone` 见闻触发 |
| `src/game/InputManager.js` | `KEY_MAP.KeyE = 'dialog'` |
| `src/game/SaveSystem.js` | `sanitizeSave` 新增 `party`（最多 2 位、必须已拥有、空则最近两位）与 `dialogSeen`（去重、合法 id）清洗 |
| `src/game/Renderer.js` | 出战伙伴跟随绘制对所有世界生效（条件改为 `activeCompanions.length && dino`） |
| `src/ui/GameUI.js` | 对话框渲染（`showDialogLine / hideDialog / _drawDialogAvatar`）；手册「伙伴」页同行切换与状态；第 6 页签「故事」`_advStoryHtml()`；结局尾声 `showEnding()`；终章结算 / 地图 / 故事册文案 |
| `index.html` | 对话框 DOM `#dialog > #dialog-box > ...`；版本 5.0 · 心声回响；故事面板 / 结局 / 帮助 / 提示文案 |
| `src/styles/style.css` | 对话框样式（`.dialog` 及子元素、手机横屏 `body.is-touch` 定位）；伙伴卡片同行按钮；故事册 `.storybook-summary / .lore-card / .lore-boss / .dialog-archive / .dialog-entry / .dialog-line`；`.eon-card`；结局 `.ending-epilogue` |
| `src/game/Progression.js` / `levels/Levels.js` / `levels/GenesisLevel.js` / `entities/Enemy.js` / `AudioSystem.js` | 正典显示文案与注释（枯寂 · THE WITHERING / 四位守护者 / 归寂 EON）；`AudioSystem.dialogBlip(kind)` |

---

## 2. 对话系统实现

### 2.1 状态机

```js
this.dialog = { queue: [], active: null, index: 0, time: 0, duration: 0 };
```

- `queueDialog(id, { transient })`：不存在 / 已收录 / 已入队则跳过；`active` 为空时立即开始第一句，否则入队。
- `tick(dt)` 的 `playing` 分支：先处理 `input.consumePressed('dialog')` → `advanceDialog()`，再 `_updateDialog(dt)`；随后照常执行 hitStop 与 `updatePlaying`（对话不暂停世界）。
- `_updateDialog(dt)`：`time += dt`；`time >= duration` 时自动 `advanceDialog()`。
- `advanceDialog()`：`index + 1 < lines.length` 则切下一句并重置计时；否则 `_finishActiveDialog()`（非 transient 且 `getDialogue(id)` 存在 → `_markDialogueSeen` 写 `save.dialogSeen` 并 `saveSystem.save`），然后取队列下一段。
- `pause()` → `ui.hideDialog()`；`resume()` → `if (this.dialog.active) this._showCurrentDialogLine()`。

### 2.2 触发点

| 时机 | 位置 | 对话 |
| --- | --- | --- |
| 进入关卡 | `_beginGame` 末尾 `_queueLevelIntroDialogues()` | `world_<levelId>` + 每位出战伙伴 `travel_<levelId>_<cid>` |
| 区域切换 | `_updateZone` | `lore_<levelId>_<regionId>` |
| Boss 初醒 | `_onBossWake` 末尾 | `boss_<variant>_intro`；`bossPhase2Announced = false` |
| Boss 二阶段 | `updatePlaying` 检测 `boss.phase2 && !bossPhase2Announced` → `_onBossPhase2` | `boss_<code>_phase2` + 每位出战伙伴 `cheer_<code>_<cid>`（transient） |
| Boss 战败 | `_onBossDefeated` 末尾 | `boss_<code>_outro` |

### 2.3 调试接口

`debug.dialog()` 返回 `{ active: { id, title, category, index, total, who, name, kind, text, remaining } | null, queued, seen, seenCount, total }`；`advanceDialog / flushDialog / startDialog / markDialogSeen`；`snapshot()` 新增 `partyOwned / dialog / dialogQueued / dialogSeen / bossPhase2Announced`。

---

## 3. 出战队伍实现

- `getParty(save)`：`stringList(save.party)` 过滤已拥有 → 去重 → 截断 2 位；为空回退 `companions.slice(-2)`；`sanitizeSave` 同口径。
- `setPartyInSave(save, ids)`：校验、去重、截断 2 位、为空回退默认；写回 `save.party`。
- `Game.applyParty(ids)`：写 save → 清理不在新队伍的 `companionTimers` → 为新加入者补 `aid.cooldown` → 重算 `maxJumps` → 存档 → `_updateHud()`。
- `_updateCompanions(dt)` 只遍历 `this.activeCompanions`；`Renderer` 第 6b 步对所有世界绘制 `activeCompanions`。
- `_syncCompanions()` 补齐伙伴后 `addCompanionToParty`，最后 `save.party = getParty(save)`。

---

## 4. 存档兼容

- 新增字段：`party: []`、`dialogSeen: []`（`version` 仍为 1）。
- 旧存档（无 `party` / `dialogSeen`）→ `party` 回退最近加入的两位、`dialogSeen` 为空；4.0 的 `companions` 4 位完整保留。
- 脏数据：`companions` 去重并剔除非法项；`party` 剔除未拥有 / 重复并截断 2 位；`dialogSeen` 去重并过滤非法 id。

---

## 5. 测试策略

- `tests/smoke.mjs`（真实 Edge headless + 真实 rAF + 真实键鼠）新增 8h 小节，并更新 8g 终章流程、收藏 / 地图 / 关卡选择 / 结算 / 结局 / 故事册口径。
- 新增断言覆盖：伙伴手册（默认 / 满员 / 回营火 / 下限 / 邀请）、对话框 DOM 与输入（`e` 键、点击、自动推进、暂停隐藏 / 恢复）、出战即时生效与计时器清理、故事册（未收录 / 全部收录 / EON 卡片 / 对话回顾）、脏存档清洗、Boss 三段对话与伙伴鼓励、结局尾声卡片全部落在面板内。
- 测试输出为 UTF-8 中文；`report.json` 仅本地生成（gitignore）。

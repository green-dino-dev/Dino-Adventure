# 6.0「同行之心」技术方案 · TECHNICAL PLAN

> 版本：6.0.0 ｜ 日期：2026-12-24 ｜ 约束：不换框架、零新增运行时依赖、不引入外部素材、不修改受保护目录（`docs/2.0/`、`docs/ai_team/`）

---

## 1. 模块改动总览

| 文件 | 改动 |
| --- | --- |
| `src/game/Encounters.js`（新增） | `ENCOUNTERS`（forest→moss x5110 / ice→frost x3590 / volcano→ember x2255 / sky→aeri x3480）、`ENCOUNTER_RANGE = 78`、`getEncounter / getEncounterByCompanion / encounterFootY` |
| `src/game/Dialogues.js` | 新增 4 段 `meet_*`（`category: 'companion'`、`worldId`、`companionId`、`title`，各 4 句）；`DIALOGUE_TOTAL = 59`，类别 世界 5 / 见闻 15 / 伙伴 24 / 守护者 15 |
| `src/game/Game.js` | 对话阶段（`isDialoguePhase / _prioritizeDialogue / skipActiveDialogue / _skipDialogues`、`updatePlaying` 的 `story` 门控、`damagePlayer` 拦截、`_showCurrentDialogLine.phase`、`flushDialogues` 0.7s 缓冲）；相遇与同行伙伴（`guestCompanions / pendingGuest / encounter / _updateEncounter / _joinGuest / _aidList / _refreshMaxJumps / _syncRun.guests / _beginGame` 恢复与相遇点生成）；试炼（`trialTier / enemyHpMul / bossMaxHp`、`_triggerVictory` 的 `trialBonus / clears / maxCombo`）；爽快战斗（`combo`、`_hitEnemy` 返还冷却与赞美飘字、`_onEnemyDefeated` 收尾顿帧与冲击波、`damagePlayer` 清连击）；`getHudInfo / snapshot / debug`（`skipDialog / flushDialog / startDialog / dialog / viewport / immersive` 等） |
| `src/game/Progression.js` | `MAX_TRIAL_TIER = 5`、`getTrialTier(save, levelId)`、`tierHpMul(t)`、`tierRewardMul(t)` |
| `src/game/SaveSystem.js` | `BOSS_HP_CAP = 120`；`levels.*.clears`（默认 0，`sanitizeLevelRecord`：`cleared` 为真至少 1、未通关 0、夹紧 0–99）；`sanitizeRun.guests`（`stringList` 去重 + 只留伙伴 id + 最多 4 位） |
| `src/game/levels/Levels.js` | 每关 `difficulty: 1..5`；`bossHp`：forest 18 / ice 24 / volcano 34 / sky 36 / genesis 40 |
| `src/game/Renderer.js` | 6b 段合并绘制出战伙伴与同行伙伴；6c 段绘制等待中的相遇点（径向光圈 + 椭圆 + 伙伴像素画 + `waiting` 时「!」气泡） |
| `src/ui/GameUI.js` | 对话阶段提示（`#dialog-phase` / `#dialog-skip` / `is-dialog-phase` 类）、`showDialogLine` 的 `storyPhase` 判定；连击 HUD（`#hud-combo / count / fill`、`is-hot`）；试炼徽章（`#hud-trial`、`has-trial`）；结算奖励明细「试炼 Lv.n +N」；首页记录行 / 关卡卡 `.level-trial` / 世界地图节点 / 伙伴未相遇卡 `companion-wait`；全屏按钮 `syncFullscreenButton` 与竖屏「全屏并尝试横屏」 |
| `src/ui/ViewportManager.js` | `--tb-boost` 写入（`clamp(0.7 / scale, 1, 1.32)`）；`canFullscreen / isFullscreen / getImmersive / enterImmersive / exitImmersive / toggleFullscreen`；`fullscreenchange / webkitfullscreenchange` 监听；阻止缩放 / 双击 / 触屏右键菜单；`touchmove` 只放行可滚动面板内单指；`getState()` 返回 `_lastState` |
| `src/main.js` | `debug.viewport()` / `debug.immersive()` |
| `index.html` | 版本 6.0 · 同行之心；`#hud-trial`、`#btn-fullscreen`、`#hud-combo`；`#dialog-phase`、`.dialog-foot`、`#dialog-skip`；竖屏 `#rotate-status`、`#btn-rotate-fullscreen`；PWA / 状态栏 meta；帮助与提示新增 4 条 |
| `src/styles/style.css` | 6.0 样式块（`.dialog-phase / .dialog-foot / .dialog-skip / .combo-hud / .trial-chip / .hud-btn-fs / .level-trial / .companion-wait / .rotate-status / .rotate-actions / .rotate-fullscreen`）；`body.is-touch` 对话阶段布局、小屏 HUD 放大、`--tb-boost` 缩放；`@media (max-height: 420px) and (orientation: landscape)` 微调；`prefers-reduced-motion` |
| `package.json` | `version` `6.0.0`；描述 6.0「同行之心」 |
| `tests/smoke.mjs` | 更新 5.0 流程用例（对话阶段下 `flushDialog` 前置、试炼 Lv.1 的 Boss 生命 23、同行伙伴不干扰 2.0 基线断言）；新增 **8i「6.0 同行之心」**（对话阶段 / 见闻与鼓励不冻结 / 途中相遇 / 同行伙伴 / 试炼 / 连击与打击感 / 手机适配 / 脏存档清洗） |

---

## 2. 对话阶段实现

```js
isDialoguePhase() {
  const active = this.dialog && this.dialog.active;
  return Boolean(this.state === 'playing' && active && !active.transient && active.category !== 'lore');
}
```

- `updatePlaying(dt)`：`const story = this.isDialoguePhase()`；`if (!story) this.runTime += dt`；第 1b 段（上升气流 / 移动云台）与第 3 段（Boss 唤醒）加 `!story`；第 6 段（敌人 AI、接触伤害、敌方弹幕、侵蚀领域、伙伴余烬弹、移动障碍、尖刺、冰柱、喷口、喷发、雷击、旋风、伙伴助力、相遇触发、连击计时）整体包在 `if (!story && !this.isDialoguePhase())` 内；收集 / 检查点 / 区域 / 终点始终执行。
- `damagePlayer()` 开头 `if (this.isDialoguePhase()) return false;`。
- `_prioritizeDialogue()`：队列中非 lore 排前；若 `active.category === 'lore'` 且队首为非 lore，则 `_finishActiveDialog()` 立刻收起见闻并接上剧情对话。调用点：`_onBossWake`、`_onBossPhase2`、`_updateEncounter`。
- `skipActiveDialogue()`：清空 active（不收录）；若为相遇对话 → `_joinGuest(pendingGuest)`；队列非空则接下一段，否则 `hideDialog` + 0.7s 无敌。
- `_skipDialogues(ids)`：从队列与 active 中移除指定对话（不收录）；`_onBossDefeated` 用于跳过未播完的 `boss_*_intro / _phase2`。
- `flushDialogues()`：循环播完 active 与队列并收录，`hideDialog`，若 `pendingGuest && encounter` 则 `_joinGuest`，最后 0.7s 无敌。
- `_showCurrentDialogLine()` 传给 UI 的 `showDialogLine` 增加 `phase: this.isDialoguePhase()`；`GameUI.showDialogLine` 用 `info.phase` 决定是否显示 `#dialog-phase` 与 `#dialog-skip`（lore 与 transient 不显示）。
- `updateHUD(info)`：`info.dialogPhase` 切换 `#dialog-phase.hidden`、`#hud.is-dialog-phase`、`#stage.is-dialog-phase`。

## 3. 途中相遇与同行伙伴实现

- `_beginGame`：`guestCompanions = run.guests.filter(合法 && 不在 activeCompanions)`；为每位 guest 设置 `companionTimers`；`encounter = encDef && !save.companions.includes(encDef.companionId) && !guestCompanions.includes(encDef.companionId) ? { ...encDef, state: 'waiting' } : null`；`_refreshMaxJumps()`。
- `_updateEncounter()`（第 6 段内，对话阶段不执行）：`|dino.centerX - enc.x| <= 78` → `state = 'talking'`、`pendingGuest = companionId`、`queueDialog(enc.dialogueId)`、`_prioritizeDialogue()`。
- `_joinGuest(cid)`：`pendingGuest = null`；`encounter.state = 'joined'`；若不在 `guestCompanions` 且不在 `activeCompanions` → push、设置计时器、`_refreshMaxJumps()`、飘字 + 粒子 + toast、`_syncRun()` + `persist()` + `_updateHud()`。
- `_aidList()`：终章返回 `activeCompanions`，其他世界返回 `guestCompanions`（`_updateCompanions` 只遍历它）。
- `_refreshMaxJumps()`：`maxJumps = 2 + ((activeCompanions ∪ guestCompanions).includes('aeri') ? 1 : 0)`（所有世界生效）。
- `_syncRun()`：`run.guests = [...guestCompanions]`；`_finishActiveDialog / skipActiveDialogue / flushDialogues` 在相遇对话结束时调用 `_joinGuest`。

## 4. 试炼难度实现

- `_beginGame`：`this.trialTier = getTrialTier(save, def.id)`；`this.enemyHpMul = tierHpMul(this.trialTier)`；`bossMaxHp = Math.round((def.bossHp || BOSS.maxHp) * this.enemyHpMul)`；小怪 `hp = Math.max(1, Math.round(hp * enemyHpMul))`。
- `_triggerVictory`：`trialTier = this.trialTier || 0`；`trialBonus = trialTier > 0 ? Math.round(rewards.totalReward * (tierRewardMul(trialTier) - 1)) : 0`；`totalReward = rewards.totalReward + trialBonus`；`clears = (Number(prevLevelRec.clears) || 0) + 1`；写回 `save.levels[levelId].clears`；`lastResult` 增 `trialTier / trialBonus / clears / maxCombo / rewardTotal`。
- `getHudInfo()` 增 `trial / combo / dialogPhase / guest`；`snapshot()` 增 `dialogPhase / combo / trialTier / enemyHpMul / guests / encounter`。

## 5. 爽快战斗实现

- `_hitEnemy(enemy, damage, dir, source)`：`source !== 'debug'` 时 `combo.count += 1; combo.timer = 2.4; combo.best = max(best, count)`；`heavy = source === 'melee' || source === 'dash'` 时 `attackCooldown = max(0, attackCooldown - 0.09)`；5 / 10 / 20 / 35 连飘字 + `camera.addShake(4, 0.12)`；Boss 处于 `stunTimer > 0 / state === 'stunned' / state === 'recover'` 时飘字「破绽！」。
- `_onEnemyDefeated`：非 Boss → `hitStop = max(hitStop, 0.035)` + 冲击波 `maxRadius 52`。
- `damagePlayer`：`if (this.combo) { this.combo.count = 0; this.combo.timer = 0; }`。
- `updatePlaying` 第 6 段：`combo.timer -= dt`，归零时 `combo.count = 0`（对话阶段不衰减）。
- `GameUI.updateHUD`：`comboCount >= 2` 显示 `#hud-combo`、`is-hot`（`>= 10`）、`#hud-combo-count` 文本 `×n` 与 `dataset.count`、`#hud-combo-fill` `scaleX(timer / 2.4)`。

## 6. 手机适配实现

- `ViewportManager.update()`：`touchBoost = clamp(0.7 / scale, 1, 1.32)`，`root.style.setProperty('--tb-boost', touchBoost.toFixed(3))`；`_lastState` 增 `touchBoost`。
- 全屏：`canFullscreen()`（`document.fullscreenEnabled || webkitFullscreenEnabled`）、`isFullscreen()`、`enterImmersive()`（先 `requestFullscreen`，再尝试 `screen.orientation.lock('landscape')`，结果写入 `_immersive = { fullscreen, locked, supported, lastAction, error }`）、`exitImmersive()`、`toggleFullscreen()`；监听 `fullscreenchange / webkitfullscreenchange` 更新状态并回调 `onImmersiveChange`。
- 手势：`gesturestart / gesturechange / gestureend / dblclick` 与触屏 `contextmenu` 阻止默认；`touchmove` 仅放行 `.adv-body, .evo-right, .story-scroll, .panel-scroll` 内单指，多指一律阻止。
- 样式：`body.is-touch .dialog-skip` 与 `@media (max-height: 420px)` 中的 `.hud-btn / .hud-btn-pause / .hud-btn-fs / .hud-actions` 使用 `calc(Npx * var(--tb-boost, 1))` 补偿舞台缩放；`@media (max-width: 900px) body.is-touch .hud-center { right: 348px }` 避让放大后的按钮；`body.is-touch #stage.is-dialog-phase .hud-center { top: 98px }`。
- 调试接口：`debug.viewport()` 返回 `ViewportManager.getState()`；`debug.immersive()` 返回 `getImmersive()`。

## 7. 存档兼容

- 新增字段：`levels.*.clears`（旧存档无 → 已通关补 1、未通关 0）、`run.guests`（旧进行中存档无 → `[]`）；`version` 仍为 1。
- 旧存档：`cleared: true` 的关卡进入试炼 Lv.1（Boss 生命 ×1.25）；`cleared: false` 的关卡 `clears` 一律 0（即使脏数据写了 5）。
- 脏数据：`clears` 夹紧 0–99；`run.guests` 去重、只留合法伙伴 id、最多 4 位；读档续玩时 guests 中已在出战队伍的会被剔除。

## 8. 测试策略

- `tests/smoke.mjs` 新增 8i「6.0 同行之心」32 项：对话阶段（进入 / 冻结 / 不受伤 / 跳过 / 结束缓冲）、见闻与鼓励不冻结、途中相遇与 `_prioritizeDialogue`、跳过相遇对话仍加入同行、同行伙伴助力、连击（真实尾击）、打击感（返还冷却 / 顿帧 / 冲击波 / 10 连赞美 / 击破回馈）、受伤清连击、守护者初醒 / 停手 / 抢先击败接「和解」、试炼 Lv.0 / Lv.1 / Lv.1 奖励与界面、脏存档与封顶、568×320 横屏布局与全屏、390×844 竖屏提示与「全屏并尝试横屏 / 仍然竖屏继续」。
- 旧用例口径更新（不减少覆盖面）：对话阶段下进入关卡后先 `flushDialog()`；第 5 节重新挑战（试炼 Lv.1，Boss 23 生命）；8c 冰洞同行伙伴不干扰 2.0 基线断言。

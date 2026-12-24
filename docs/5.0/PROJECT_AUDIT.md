# 5.0「心声回响」项目审查 · PROJECT AUDIT

> 版本：5.0.0 ｜ 日期：2026-12-24 ｜ 基线：4.0.0（`60aa6c9`，线上 364 / 364）

---

## 1. 起点状态

- 线上版本：4.0.0「EON 归寂回响」，五章闭环（四章 + 终章「生命源境」），本地与线上 364 / 364。
- 4.0 已实现：`GenesisLevel.js`、`Companions.js`、`Enemy` 的 `echo / eon` 分支、`Game` 的伙伴同行与终章回调、`GameUI` 的伙伴页签与结局画面。
- 受保护目录：`docs/2.0/`、`docs/ai_team/`（`??` 未跟踪，**本轮不修改、不暂存**）。
- 工作区原有未提交改动：4.0 交付后遗留的 `index.html / package.json / src/** / tests/smoke.mjs`（即 5.0 第一阶段已实现的对话系统雏形，但叙事仍为旧口径「被枯寂困住的守护者」）。

## 2. 5.0 需求审查

| 需求 | 4.0 状态 | 差距 |
| --- | --- | --- |
| 伙伴对话 / 对话框 | 无 | 需新增对话系统、55 段对话、伙伴专属对话 |
| 每次出发最多 1–2 只 | 四只同屏 | 需 `PARTY_LIMIT = 2`、手册切换、跟随 / 助力 / 对话只针对出战伙伴 |
| Boss 故事与背景沟通 | 仅 toast | 需每位 Boss 初醒 / 执念 / 释怀三段对话 |
| 世界观贯穿全游戏 | 主要在开场动画 | 需世界故事、区域见闻、守护者故事、故事册、结局尾声 |
| 枯寂起源正典 | 旧口径（被枯寂困住 / 归寂之影） | 需全量文案返工：守护者执念 → 四力失衡 → 枯寂回声；EON 是第五种力量、不是敌人 |

## 3. 代码审查结论

- 对话系统骨架（`Game.dialog`、`_updateDialog`、`flushDialogues`、`debug.dialog`、`#dialog` DOM、`AudioSystem.dialogBlip`）已在工作区实现，但：
  - `Dialogues.js` 叙事为旧口径（「被枯寂困住的守林人」等），与授权书正典冲突 → **整体重写**；
  - `lastResult.companionOwned` 误用出战队伍（应取全部已相遇伙伴）→ **修正**；
  - `lastResult.companions` 应为本次出战伙伴（最多 2 位）→ **修正**；
  - `applyParty` 未清理离队伙伴的 `companionTimers` → **修正**；
  - `Progression / Levels / GenesisLevel / GameUI / index.html / Enemy / AudioSystem` 仍有「归寂之影 EON」「被枯寂困住」等旧文案 → **逐项改写**。
- `Companions.js` 的 `PARTY_LIMIT / getParty / setPartyInSave / addCompanionToParty / togglePartyMember` 已实现，四位伙伴 `story / cheer` 需按新性格重写。

## 4. 测试审查

- `tests/smoke.mjs` 已扩展到 391 项（新增 8h「5.0 心声回响」约 27 项），但部分旧断言仍锚定旧文案 / 旧口径：
  - 结局尾声最终落点、Boss 初醒 / 释怀台词、故事册页脚、终章结算 / 关卡卡 / 地图 / 图鉴 / 屏障提示；
  - 8g 伙伴助力需先切换出战队伍（5.0 起助力只来自出战伙伴）；
  - 8g 伙伴手册 `gridIn` 需改为「横向落在舞台内 + 可滚动」；
  - 8h 故事册新存档汇总需与已收录数量动态一致；脏存档夹具需避免已通关世界被 `_syncCompanions()` 重新补发伙伴。
- 基线 3 项旧用例（冲刺冷却 HUD / 冲刺再次可用 / 吐息融冰）在个别轮次出现真实 rAF 时序抖动，与 5.0 改动无关；最终两轮全绿为准。

## 5. 结论

按「先修代码与叙事 → 再修测试 → 连续两轮全绿 → 文档同步 → 提交发布」推进；受保护目录不动；不新增依赖与外部素材。

# 5.0「心声回响」交付报告 · DELIVERY REPORT

> 版本：5.0.0 ｜ 日期：2026-12-24 ｜ 基线：4.0.0（`60aa6c9`）

---

## 1. 交付摘要

- **版本**：Dino Adventure 5.0.0「心声回响」（`package.json` `5.0.0`）。
- **功能提交**：`9a6f656`；**文档提交**：`a61fbc9`；**Actions run**：`51547435592`（2026-12-24 16:39（北京时间））。
- **公网地址**：<https://green-dino-dev.github.io/Dino-Adventure/>（线上资源 sha256 与本地一致，线上回归 391 / 391 通过）。
- **测试**：本地生产构建预览 **391 / 391** 连续三轮全绿（第 4、5、6 轮）；公网线上回归 **391 / 391**；0 未捕获异常 / 0 `console.error` / 0 子资源失败。
- **构建产物**：`dist/index.html` 33.04 kB、`dist/assets/index-C2Jx-Vs8.css` 70.97 kB、`dist/assets/index-CUOwZHy3.js` 431.03 kB（线上哈希与本地一致）。

## 2. 用户需求对照

| 用户要求 | 交付 |
| --- | --- |
| 伙伴要有交流、能出对话框 | 55 段非阻塞对话；每个世界进入即触发世界旁白 + 每位出战伙伴专属对话；`E` / 点击 / 自动推进；手册「故事」页可回看 |
| 每次出发最多带 1–2 只 | `PARTY_LIMIT = 2`（至少 1 位）；手册「伙伴」页切换同行 / 待命；跟随、对话、助力都只针对出战伙伴；存档 `save.party` |
| Boss 要有故事和背景沟通 | 四位守护者 + 枯寂各有初醒 / 执念 / 释怀三段对话；二阶段有出战伙伴鼓励；故事册收录守护者故事与进度 |
| 世界观贯穿整个游戏 | 世界故事 5 篇 + 区域见闻 15 段 + 伙伴故事 4 篇 + 守护者故事 5 篇 + 55 段对话 + 结局尾声 4 段 + 故事册 |
| 按正典修订枯寂起源 | 枯寂 = 四位守护者执念 → 四力失衡 → 自然产生的回声；不是谁制造的怪物，也不是 EON；归寂 EON = 第五种力量、不是敌人；守护者释怀后重新成为豆豆的伙伴，与豆豆、四位伙伴一起面对枯寂 |
| 角色互动、小精灵（伙伴）故事 | 伙伴性格（乐观胆小 / 安静细腻 / 热情逞强 / 自由好奇）贯穿小传、口头禅、专属对话、终章鼓励与结局尾声 |

## 3. 变更清单

- 新增：`src/game/Dialogues.js`、`docs/5.0/`（7 份）、`docs/screenshots/5.0/`（7 张）。
- 修改：`src/game/Companions.js`、`src/game/Game.js`、`src/game/InputManager.js`、`src/game/Renderer.js`、`src/game/SaveSystem.js`、`src/game/Progression.js`、`src/game/levels/Levels.js`、`src/game/levels/GenesisLevel.js`、`src/game/entities/Enemy.js`、`src/game/AudioSystem.js`、`src/ui/GameUI.js`、`src/styles/style.css`、`index.html`、`package.json`、`tests/smoke.mjs`、`WORLD_BIBLE.md`、`GAME_DESIGN_DOCUMENT.md`、`README.md`、`CHANGELOG.md`、`PROJECT_STATUS.md`。
- 未触碰：`docs/2.0/`、`docs/ai_team/`（保持未跟踪、未修改）。

## 4. 发布与验收流程

1. `node --check` 全部改动模块；`npm run build`。
2. 本地生产构建预览（`http://127.0.0.1:4173/`）连续三轮 `npm run test:smoke` 全绿（第 4、5、6 轮，均为 391 / 391）。
3. 功能提交 → 文档回填占位 → 文档提交 → `git push origin main`（`HTTP/1.1`，网络不稳时重试）。
4. `gh run list` 确认 Actions run 成功；线上资源 sha256 与 `dist/` 一致。
5. 公网地址线上回归（`DINO_PROXY`）；回填 `9a6f656 a61fbc9 51547435592 2026-12-24 16:39（北京时间） 线上资源 sha256 与本地一致，线上回归 391 / 391 通过` 并再次提交推送；确认文档无残留占位符。

## 5. 已知风险 / 后续

- 3 项旧用例（冲刺冷却 HUD、冲刺再次可用、吐息融冰）在个别轮次出现真实 rAF 时序抖动，与 5.0 改动无关，最终两轮全绿为准。
- 真机（Android / iOS）未人工实测；Firefox / Safari 未回归。
- 后续可考虑：对话跳过已读、故事册按类别筛选、守护者立绘头像（当前为印章字形）。

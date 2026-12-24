# 6.0「同行之心」交付报告 · DELIVERY REPORT

> 版本：6.0.0 ｜ 日期：2026-12-24 ｜ 基线：5.0.0（`177e82e`）

---

## 1. 交付摘要

- **版本**：Dino Adventure 6.0.0「同行之心」（`package.json` `6.0.0`）。
- **功能提交**：`509976c`；**文档提交**：`881e983`；**Actions run**：`51588681168`（2026-12-24 20:51（北京时间））。
- **公网地址**：<https://green-dino-dev.github.io/Dino-Adventure/>（线上 `index.html`（35866 B）/ `assets/index-DfS_tk0L.js` / `assets/index-MB5FtZWC.css` / `favicon.svg` 均 200 且 sha256 与本地 `dist/` 一致；线上回归 423 / 423 通过）。
- **测试**：本地生产构建预览 **423 / 423** 连续三轮全绿（第 9、10、11 轮）；公网线上回归 **423 / 423**；0 未捕获异常 / 0 `console.error` / 0 子资源失败。
- **构建产物**：`dist/index.html` 35.03 kB、`dist/assets/index-MB5FtZWC.css` 75.29 kB、`dist/assets/index-DfS_tk0L.js` 439.19 kB（线上哈希与本地一致）。

## 2. 用户需求对照

| 用户要求 | 交付 |
| --- | --- |
| 过剧情的时候 Boss 和小怪不会攻击，处在对话阶段 | `isDialoguePhase()`：世界旁白 / 同行对话 / 途中相遇 / 守护者对话播放期间，敌人、Boss、机关、敌方弹幕全部停手，计时暂停，豆豆不受伤；对话框出现「对话阶段 · 敌人停手」徽章与「跳过本段」；结束或跳过给 0.7 秒无敌缓冲；区域见闻与伙伴鼓励台词不冻结战斗；剧情对话优先于见闻（`_prioritizeDialogue`）；抢先击败 Boss 时跳过未播完的初醒 / 执念直接接上「和解」 |
| 关卡可以进一步扩展，会遇到伙伴并对话 | `src/game/Encounters.js`：每个世界（终章除外）途中一位尚未加入的伙伴在等待（苔苔 x5110 / 霜霜 x3590 / 焰焰 x2255 / 云云 x3480）；走近触发 4 句相遇对话 `meet_forest / meet_ice / meet_volcano / meet_sky`（对话共 59 段）；结束后以「同行伙伴（guest）」陪走完本关——跟随绘制、提供助力（治疗 / 护盾 / 余烬弹）、云云同行三段跳；`save.run.guests` 持久化；通关后正式加入队伍 |
| 每一关之后难度增加 | 试炼难度：首次通关为标准难度；之后每次通关 `clears +1` → 试炼 Lv.`min(5, clears)`，敌人与 Boss 生命 ×(1 + 0.25 × Lv)（森林 Boss 18 → 23 → 41）、通关奖励 +(30% × Lv)；HUD「✦ 试炼 Lv.n」徽章、结算「试炼 Lv.n +N」、关卡卡试炼信息条、世界地图节点、首页记录行全部展示；旧存档自动进入试炼 Lv.1 |
| 让剧情舒适不影响战斗 | 只有剧情类对话冻结战斗；见闻（4.25 秒自动播放）与鼓励台词照常战斗；剧情对话永远顶掉见闻；「跳过本段」不收录未读台词 |
| 战斗让玩家爽 | 连击（2.4 秒窗口、×N HUD + 进度条、5 / 10 / 20 / 35 连赞美飘字 + 镜头轻震、受伤清零）、尾击 / 冲撞命中返还 0.09 秒冷却、击破收尾顿帧 + 52px 冲击波、Boss 硬直「破绽！」飘字、结算记录 `maxCombo` |
| 重点解决手机适配问题 | 触屏缩放补偿 `--tb-boost`；568×320 下 6 个触控按钮 49–64 CSS 像素、右上按钮 53–64×36、「跳过本段」67×31；对话阶段对话框移到左上空白区并避让 HUD；HUD「全屏 / 退出全屏」；竖屏提示「全屏并尝试横屏」+ 状态说明与「仍然竖屏继续」；阻止双击缩放 / 多指手势；可滚动面板单指滚动；PWA / 状态栏 meta |

## 3. 变更清单

- 新增：`src/game/Encounters.js`、`docs/6.0/`（7 份）、`docs/screenshots/6.0/`（12 张）。
- 修改：`src/game/Dialogues.js`、`src/game/Game.js`、`src/game/Progression.js`、`src/game/SaveSystem.js`、`src/game/levels/Levels.js`、`src/game/Renderer.js`、`src/ui/GameUI.js`、`src/ui/ViewportManager.js`、`src/main.js`、`src/styles/style.css`、`index.html`、`package.json`、`tests/smoke.mjs`、`CHANGELOG.md`、`README.md`、`WORLD_BIBLE.md`、`GAME_DESIGN_DOCUMENT.md`、`PROJECT_STATUS.md`。
- 未触碰：`docs/2.0/`、`docs/ai_team/`（保持未跟踪、未修改）。

## 4. 发布与验收流程

1. `node --check` 全部改动模块；`npm run build`；`probe6.mjs` 复核 568×320 / 390×844 布局。
2. 本地生产构建预览（`http://127.0.0.1:4173/`）连续三轮 `npm run test:smoke` 全绿（第 9、10、11 轮，均为 423 / 423）。
3. 功能提交 → 文档回填占位 → 文档提交 → `git push origin main`（`HTTP/1.1`，网络不稳时重试）。
4. `gh run list` 确认 Actions run 成功；线上资源 sha256 与 `dist/` 一致。
5. 公网地址线上回归（`DINO_PROXY`）；回填 `509976c 881e983 51588681168 2026-12-24 20:51（北京时间） 线上 `index.html`（35866 B）/ `assets/index-DfS_tk0L.js` / `assets/index-MB5FtZWC.css` / `favicon.svg` 均 200 且 sha256 与本地 `dist/` 一致` 等占位并再次提交推送；确认文档无残留占位符。

## 5. 已知风险 / 后续

- 真机（Android / iOS）未人工实测：全屏与 `screen.orientation.lock('landscape')` 在真机上的表现可能因浏览器而异（不可用时已给出「请把手机横过来」或「当前浏览器不支持自动全屏 / 锁定方向」的说明与「仍然竖屏继续」兜底）；Firefox / Safari 未回归。
- 试炼等级上限 Lv.5（敌人生命 ×2.25、奖励 +150%）；若后续需要更高挑战或更多难度档位，可在 `Progression.js` 调整 `MAX_TRIAL_TIER` 与两个倍率函数。
- 部分旧用例依赖真实 rAF 时序（Boss 招式循环、落石 / 侵蚀领域、连击计时、对话自动推进），个别轮次可能出现抖动；以连续全绿为准。
- 后续可考虑：试炼专属配色 / 称号、连击音效随连击数升调、相遇点小地图标记、真机全屏旋转引导动效。

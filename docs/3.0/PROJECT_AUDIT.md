# PROJECT AUDIT — DINO ADVENTURE 3.0 · PRIMORDIA 初生纪元

> 阶段：PHASE 0（审查现有项目 + Git 备份）
> 基线：`main` @ `2507934`（2.2 远古火山功能提交 `839a6e4` + 文档与夹具 `2507934`）
> 审查日期：2026-12-23（GMT+8）｜执行：EP + 主 Agent 自查（未另派子 Agent）

---

## 1. 审查范围与方法

- 读取：`package.json`、`vite.config.js`、`index.html`、`src/main.js`、`src/ui/*`、`src/game/**`、`src/styles/style.css`、`tests/smoke.mjs`、`README.md`、`CHANGELOG.md`、`docs/2.1/`、`docs/2.2/`、`docs/2.0/`（只读）、`docs/ai_team/`（只读）。
- 运行：`npm run build`、本地 `npm run test:smoke`（生产构建预览）确认基线 291 / 291。
- 对照：桌面文档《DINO ADVENTURE 3.0 — WORLD BIBLE & IMMERSIVE GAME DEVELOPMENT DIRECTIVE》逐条核对现状。
- 约束：不修改受保护的 `docs/2.0/`、`docs/ai_team/`；不新增第三方依赖；不引入外部素材；不购买服务或调用付费 API。

---

## 2. 基线盘点（2507934）

| 维度 | 现状 |
| --- | --- |
| 可玩世界 | 3 个 ready（森林 / 冰洞 / 火山）+ 1 个 wip（天空遗迹，仅世界地图占位） |
| 关卡 | `ForestLevel` 7300 / `IceCaveLevel` 5240 / `VolcanoLevel` 6200；`Levels.js` 注册 3 关 |
| 敌人 | 7 类 + 3 个 Boss（苔藓巨像 18、冰霜巨兽 24、熔岩巨龙 34） |
| 成长 | 三阶进化（幼龙豆豆 / 翼影龙 / 霜焰龙）、5 技能、3 项金币升级、徽章 7、图鉴 8、四力共鸣尚未存在 |
| 开场 | 仅故事简介面板（`#overlay-story`，首次点开始冒险弹出），无开场动画 |
| 世界观文档 | 仅零散分布在 README / CHANGELOG / 代码文案；无 `WORLD_BIBLE.md`、无 `GAME_DESIGN_DOCUMENT.md` |
| 测试 | `tests/smoke.mjs` 291 项（1–8b 178 + 8c 31 + 8d 54 + 8e 24 + 9 节 4），13 个页面 |
| 构建 | `index.html` 23.75 kB、CSS 47.64 kB、JS 256.60 kB（gzip 77.54 kB） |
| 依赖 | 0 运行时依赖；`vite ^8.4.5`、`playwright-core ^1.66.1` |
| 平台 | Canvas 960×540；`ViewportManager` 横竖屏与触控；Web Audio 程序化音效与 3 套关卡旋律 |
| 版本号 | `package.json` 仍为 `0.1.1`（历史遗留，未随 2.x 更新） |

---

## 3. 对照 3.0 授权令的缺口

| 要求 | 基线状态 | 3.0 需完成 |
| --- | --- | --- |
| WORLD_BIBLE.md / GAME_DESIGN_DOCUMENT.md | 缺失 | 新建两份单一事实源文档 |
| 世界观融入游戏（不可只写文档） | 部分（故事面板仅三章三条） | 副标题 / 版本徽章 / 故事面板五章 + 创世源核 / 世界地图 5 节点 / 关卡卡 5 张 / 终章 wip 文案 |
| WORLD 04 AETHERIA 苍穹之境 | 占位 wip | 完整关卡：云海 / 漂浮群岛 / 苍穹遗迹 + 滑翔 / 气流 / 空中平台 / 悬浮岛 / 飞行挑战 + 守护 Boss |
| 终章 GENESIS SANCTUARY | 无 | 只做设计与架构预留（世界节点、关卡卡、`levelId` 回退、解锁文案） |
| 成长进化展示 | 三阶 + 技能 + 图鉴 | 四力共鸣 chips、5 阶谱系（ADULT/LEGENDARY 标后续版本）、图鉴 11 条、收藏 5 项统计 |
| 开场动画 30–60 秒可跳过 | 无 | 34 秒 Canvas 开场动画 + 自动播放一次 + 跳过 + 重播 + `openingSeen` |
| 每章开场 / 完成动画 / 下一章引导 | 有区域横幅与结算，但无「章节开场」统一概念 | 天空章沿用区域横幅 + `STAGE CLEAR` 结算；下一章引导改为天空 → 「四章通关 · 终章后续大型更新开启」 |
| 不换框架、数据驱动、兼容旧档 | 满足 | 新增 `SkyLevel.js` 注册到 `Levels.js`；`SaveSystem.sanitizeRun` 扩展 |
| 测试与部署 | 291 项 | 新增 8f 35 项 + 更新旧口径，目标 ≥ 330 项；构建 → 提交 → 推送 → 线上回归 |

---

## 4. 风险与前置判断

1. **旧断言口径耦合**：8d / 8e 多处写死「3 关」「三章通关」「291 项」，3.0 必须按新事实改写而不是删断言（保持等价或更严格）。
2. **`package.json` 版本号**：`0.1.1` 与页面 `3.0 · PRIMORDIA` 不一致 → 3.0 升为 `3.0.0`。
3. **天空关卡读图风险**：裂谷 + 气流 + 移动云台，若判定不准则易出现「卡死 / 掉坑即死」。设计为掉入裂谷扣 1 血并回检查点、气流给持续向上托力、移动云台带人移动。
4. **Boss 血条与 HUD 重叠**：天空 Boss 战提示较长且画面中心元素多，3.0 新增 `.hud-center.has-boss .boss-bar{margin-top:50px}` 并纳入截图人工审查。
5. **存档兼容**：旧档无 `levels.sky` / `openingSeen` / `run.feathers`，`SaveSystem` 需给默认值并对脏数据钳制（feathers 0–3、hp/maxHp、coins ≥ 0、未知 `levelId` 回退）。
6. **网络**：本机访问 GitHub 间歇性 TLS 重置，推送与线上测试需代理通道与重试（沿用 2.2 做法）。

---

## 5. 审查结论

- 基线健康：291/291、构建通过、0 运行时错误；代码结构与 2.1/2.2 文档一致，可直接在其上增量开发。
- 3.0 工作范围明确：**新增天空世界 + 开场动画 + 世界观融入 + 文档体系 + 测试扩充 + 部署**，不重构框架、不改受保护文档。
- PHASE 0 完成，进入 PHASE 1（建立 `WORLD_BIBLE.md` 与 `GAME_DESIGN_DOCUMENT.md`）。

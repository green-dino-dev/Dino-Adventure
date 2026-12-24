# PROJECT AUDIT — DINO ADVENTURE 4.0 · EON 归寂回响

> 版本：4.0.0｜审计基线：3.0 文档提交 `1a44078`（功能提交 `fad3ec7`）
> 授权依据：《最高创作与开发总授权书 · FINAL MASTER EDITION》（用户 2026-12-22 重发并选择「直接推进 4.0 开发」）

---

## 1. 起点状态（3.0，改动前）

| 项目 | 状态 |
| --- | --- |
| 版本 / 提交 | 3.0.0「PRIMORDIA 初生纪元」，`1a44078`（`main`），线上 332 / 332 |
| 关卡 | 4 个可玩（forest / ice / volcano / sky）+ `genesis` 预留（`WORLDS.genesis.status='wip'`，不可进入） |
| 终章相关遗留 | `WORLD_BIBLE.md` §4.5 / §7.6 终章设定、GDD §16 未来规划、`PROJECT_STATUS.md` D-014「终章 GENESIS SANCTUARY 开发范围」 |
| 谱系 | Stage 04 ADULT / Stage 05 LEGENDARY 标「后续版本」（D-015，本轮**保持不动**，测试仍断言含「后续版本」） |
| 测试基线 | `tests/smoke.mjs` 332 项（第 1–9 节，含 8f 35 项） |
| 受保护目录 | `docs/2.0/`、`docs/ai_team/` 未入库（untracked），**本轮不修改、不暂存** |

---

## 2. 本轮范围（授权书 → 4.0）

用户重发授权书并明确选择「直接推进 4.0 开发」：按授权书自主推进下一个大版本，把「四力 × 终章生命源境 × 伙伴同行」的叙事补完，并照旧上线、测试、写文档。

| 编号 | 交付项 | 说明 |
| --- | --- | --- |
| S1 | 终章「生命源境」可玩 | 第五章（`GenesisLevel.js`）：3 区域、10 敌人、8 果实、宝箱、4 检查点、归寂屏障、新生之门 |
| S2 | 新敌人残响之灵 `echo` | 悬浮游走 + 蓄力残响弹；图鉴第 12 条 |
| S3 | 终章 Boss「归寂之影 EON」 | 40 血、两阶段、四招循环（坠击 / 回响 / 横扫 / 侵蚀领域）、硬直与撞墙窗口；图鉴第 13 条 |
| S4 | 侵蚀领域 | `warn → active → done` 地面伤害柱，高台可躲，每柱单次命中 |
| S5 | 伙伴同行系统 | 苔苔 / 霜霜 / 焰焰 / 云云；通关对应世界加入；终章跟随并给予治疗 / 护盾 / 余烬援护 / 三段跳；老档自动补齐 |
| S6 | 结局画面「归寂回响」 | `#overlay-ending`、`endingSeen`、重游终章 / 回到首页、`Esc` 回结算 |
| S7 | 界面 | 首页终章入口、伙伴手册页签（第 5 页签）、关卡选择、世界地图、故事面板、帮助、设置、HUD |
| S8 | 音频 | 终章旋律 `genesis` + 10 个新音效 |
| S9 | 存档 | `levels.genesis`、`companions`、`endingSeen`、`run.levelId='genesis'` 白名单与清洗 |
| S10 | 测试 | 旧断言按 4.0 口径更新；新增 8g 节；`tests/_probe.mjs` 清理 |
| S11 | 文档 | 根目录 5 份文档同步 + `docs/4.0/` 报告 + `docs/screenshots/4.0/` 归档 |
| S12 | 上线 | 提交、推送 `main`、Actions 部署、线上回归 |

**不在本轮范围**：谱系 Stage 04 / 05 扩展（D-015）、关卡类型入口（D-016）、真机实测（D-017）、`LICENSE`（D-018）、CI 测试 job（D-019）。

---

## 3. 审计发现与处理

| 发现 | 处理 |
| --- | --- |
| `WORLDS.genesis` 为 `wip` 且 `Levels.DEFINITIONS` 无 `genesis` 条目，`SaveSystem` 的 `LEVEL_RECORD_IDS` 不含 `genesis` | 4.0 全部补齐；`sanitizeRun` 白名单加入 `'genesis'`，未知值仍回退 `forest` |
| 首页 4 个关卡入口已接近舞台高度上限（3.0 曾压缩到 2×2） | 4.0 新增通栏第 5 入口的同时整体压缩首页纵向尺寸，测试断言面板在 960×540 舞台内 |
| `Dinosaur` 跳跃硬编码为二段（`jumpsUsed < 2`） | 改为 `game.maxJumps || 2`，默认行为不变；云云同行时 `maxJumps = 3` |
| `_syncCompanions` 初版只在续玩 / 新开局时调用，3.0 老档启动后首页伙伴手册会显示 0/4 | 在 `Game` 构造函数中调用 `_syncCompanions()`，启动即自愈；8g 用「无 4.0 字段的老档」验证 |
| 伙伴余烬弹初版为直线弹，目标移动 / 距离远时容易落空（探针暴露） | `_updateCompanionBolts` 增加 `targetId` 追踪转向（最大 7.5 rad/s，速度恒定 430） |
| Boss 二阶段观测窗口内玩家可能被弹幕偶然击倒 | 测试内用 180ms 间隔的 `setHp(maxHp)` 保持满血，并在击杀前清除 |
| 全新存档收藏页中未遭遇的敌人显示 `？？？`（旧断言误写具体名称） | 断言改为 13 张 `？？？` 卡 + 11 枚徽章名称 + 统计 `0/11 · 0/13` |

---

## 4. 风险与护栏

- 保护既有资产：`forest / ice / volcano / sky` 的关卡数据与数值不改；`smoke.mjs` 既有 332 项只做 4.0 口径更新（世界数量、徽章 / 图鉴数量、解锁文案、终章可玩），不改断言意图。
- 不触碰 `docs/2.0/`、`docs/ai_team/`；不提交 `tests/screenshots/`（gitignore）与临时文件。
- 运行时零新增依赖；`package.json` 仅版本号与描述更新。

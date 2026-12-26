# PROJECT STATUS — DINO ADVENTURE · 归途

> 更新时间：2026-12-26（GMT+8）｜维护：EP / 制作人办公室
> **任何任务的第一步：先读本文件**，再读任务卡与相关文档；不要重新扫描整个仓库。
> 事实优先级：代码与实际测试结果 > 本文件 > 其他文档。发现不一致时先核实并更新本文件。

---

## 1. 一眼看板

| 项目 | 当前值 |
| --- | --- |
| 品牌定位 | 以小恐龙「豆豆 THE LITTLE ONE」为核心角色的原创游戏 IP；世界名 **PRIMORDIA · 初生纪元**（`WORLD_BIBLE.md`）；8.0 产品口径：**剧情与世界观回归但不影响游玩体验**——非阻塞字幕条 + 正式剧情可随时按 `X` 跳过；伙伴在「营地」中交流而不出战；五关 52 段不封锁的连续旅途；终章三位守护者连战 |
| 线上版本 | **Dino Adventure 8.0.0「归途」**（功能提交 `d896a04`；文档提交 随本批交付同批提交（`docs(8.0)`）；Actions run `51913983563`；线上回归 286 / 286（失败 0）） |
| GitHub 仓库 | <https://github.com/green-dino-dev/Dino-Adventure>（Public，默认分支 `main`） |
| 公网地址 | <https://green-dino-dev.github.io/Dino-Adventure/>（线上 index / CSS / JS sha256 与本地 `dist/` 一致） |
| 当前阶段 | **8.0「归途」**（2026-12-26）：`COMBAT_ONLY = false`、`STORY_ENABLED = true`、`PARTNER_CAMP_ONLY = true`、`ARENA_LOCKS = false`、`FINAL_BOSS_COUNT = 3`；70 段对话（世界 5 / 见闻 15 / 伙伴 29 / 守护者 21）回归；`Journey.js` 52 路段 / 88 路段敌人 / 4 精英 / 15 纪念品 / 8 组尖刺；每关 1 座伙伴营地（220px 安全区，按 `E` 交谈）；终章「回响守卫 · 寂影 → 枯蚀使徒 · 黯潮 → 枯寂 · THE WITHERING」三守护者连战（标准 41 / 51 / 61，Lv.5 72 / 89 / 107，合计 ≤ 270）；终章新怪 `wisp`（蚀魂幽火 13 只）、`sentry`（源核哨兵 5 只）与 `spikes`（归寂尖刺 8 组）；`Meta.js` 旅者经验 Lv.1–30 / 7 档称号 / 纪念商店 16 件（1320 金币，只卖收藏不卖数值）；终章关卡曲线 1.70、路段系数 ×1.04/档（满级 1.16） |
| 自动化测试基线 | **286 / 286 通过**（2026-12-26；8.0 测试文件重写为 15 节；对本地生产构建预览连续三轮全绿；Microsoft Edge / Chromium；0 未捕获异常 / 0 `console.error` / 0 子资源失败） |
| 技术栈 | Vite 8 + 原生 JavaScript（ESM）+ Canvas 2D + Web Audio；逻辑舞台固定 960×540，CSS 缩放适配 |
| 依赖 | 运行时 **0** 第三方依赖；devDependencies 仅 `vite ^8.4.5`、`playwright-core ^1.66.1`（8.0 未新增任何依赖） |
| 存档 | `localStorage` 键 `dino-adventure-save-v1`（仅本地，不跨设备）；8.0 新增 `xp`、`shopOwned`、`collection.souvenirs`、`run.segments / segmentsDone / bossTier / bossHp`；6.x / 7.x 旧存档字段保留可读，`party / companions / dialogSeen` 不再驱动出战 |
| 版本号 | `package.json` `8.0.0`；首页徽章「8.0 · 归途」；`<title>`「Dino Adventure · 归途」 |
| 部署 | `.github/workflows/deploy-pages.yml`：push `main` 或手动触发 → `npm ci` + `npm run build` → GitHub Pages。**推送 `main` = 自动发布** |
| 许可证 | 尚未添加 `LICENSE`（README 已注明） |

---

## 2. 当前游戏基线（8.0，改动前必须保护）

- **五大世界全部可玩**（`Progression.js` `WORLDS` 5 项 / `Levels.js` 5 关），顺序解锁：

  | 世界 | 关卡名 | 标准倍率 | 路段（段 / 敌 / 精英） | 纪念品 | 尖刺 | 营地（x） | 限时 `parTime` |
  | --- | --- | --- | --- | --- | --- | --- | --- |
  | 微光森林（宽 7300） | 微光森林 | ×1.00 | 10 / 20 / 1 | 3 | 0 | `camp_forest` 3940 | 180s（03:00） |
  | 冰雪洞穴（宽 5240） | 冰雪洞穴 | ×1.15 | 10 / 15 / 1 | 3 | 0 | `camp_ice` 2820 | 240s（04:00） |
  | 远古火山（宽 6200） | 远古火山 | ×1.30 | 10 / 17 / 1 | 3 | 0 | `camp_volcano` 4800 | 300s（05:00） |
  | 苍穹之境（宽 6400） | 苍穹之境 | ×1.45 | 10 / 16 / 0 | 3 | 0 | `camp_sky` 4200 | 360s（06:00） |
  | 生命源境（宽 5600） | 生命源境 | ×1.70 | 12 / 20 / 1 | 3 | 8 | `camp_genesis` 2760 | 420s（07:00） |

  `totalJourneySummary()` 审计值：`{"segments":52,"enemies":88,"elites":4,"souvenirs":15,"spikes":8}`。

- **连续旅途（`Journey.js`）**：52 段，`tier = min(5, 1 + floor(i * 5 / count))`；踏入即激活并生成该段敌人（不封锁、不停步），清空得金币 `1 + t`（2–6）与经验 `10 + 4t`（14–30），无敌人路段（安全段）不发奖励；进度 `run.segments / segmentsDone` 实时落盘。五关初始敌人仍保留：forest 7 / ice 6 / volcano 13 / sky 13 / genesis 9。
- **伙伴营地（每关 1 座）**：`CAMPS` 平台 240px 宽，伙伴 `moss / frost / ember / aeri / moss` 只站在营地；`CAMP_SAFE_RADIUS = 220` 内无敌人与机关（`ENEMY_TWEAKS` / `HAZARD_TWEAKS` / `applyLevelTweaks` 兜底）；靠近（`≤ CAMP_TALK_RANGE + 40 = 114px`）按 `E`：首次 `meet_*`（+15 经验、收录伙伴），此后 `camp_*` 闲聊可重复。伙伴**不出战、不助力、不三段跳**（`_aidList()` 恒空、`maxJumps = 2`）。
- **终章「生命源境」**：**三守护者连战**（`FINAL_BOSS_COUNT = 3`、`FINAL_BOSSES`）：
  1. `shade` 回响守卫 · 寂影（baseHp 24）→ 击败后不结算：生命 +1、1.4s 无敌、清弹幕 / 侵蚀预警、+26 经验、退场对话、`bossPending.timer = 2.2s`；
  2. `eclipse` 枯蚀使徒 · 黯潮（baseHp 30）→ 同上换场；
  3. `wither` 枯寂 · THE WITHERING（baseHp 36）→ 击败才置 `bossDefeated`、解屏障（x 4870）、开新生之门（x 5450 / 触发 5496）并触发结局画面 `ENDING_FINAL_LINE`。
  血量 `finalBossHp(tier, mul) = min(120, round(baseHp × mul))`：Lv.1 48 / 60 / 72；标准 41 / 51 / 61；Lv.5 72 / 89 / 107（合计 268 ≤ `MAX_BOSS_TOTAL_HP = 270`）。血条名「守护者 n/3 · 名称」；图鉴 `boss_shade / boss_eclipse / boss_eon`。
- **终章新怪与机关**：
  - `wisp` 蚀魂幽火（13 只，30×30）：`|dx| ≤ 220 && |dy| ≤ 250` 追踪，否则 0.8 倍回巢（clamp 于 `homeX ± 270`、`y ∈ [40, GROUND_TOP - h - 4]`）；受击 0.24s 只被击退 `knockDir × 120` 不追击；
  - `sentry` 源核哨兵（5 只，38×44，固定站位）：`range 240–400`、`cooldown 2.0–2.6`、蓄力 0.55s → `spawnEnemyShard()`；蓄力中受击打断（`charge = 0; timer ≥ 0.7`）；不吃击退；
  - `spikes` 归寂尖刺（终章 8 组，`GENESIS_SPIKES` x = 880 / 1720 / 2380 / 3540 / 4120 / 4470 / 4760 / 5300）：`spikePhase` 周期 `up + down`，升起且 `rise > 0.55` 时造成 1 点伤害（来源 `'spike'`），落下前 0.4s 预警。
- **剧情与跳过**：`Dialogues.js` 70 段（`story 5 / lore 15 / companion 29 / boss 21`）；`isDialoguePhase()` = `state === 'playing' && active && !active.transient && active.category !== 'lore'`——只有正式剧情冻结战斗且对话阶段不掉血（`damagePlayer` 返回 `false`、`respawnFromPit` 落坑不扣血），见闻 / 瞬时台词不冻结；正式剧情可让见闻让位（`queueDialog` / `_dismissActiveFiller`）；键盘 `X` 或「跳过剧情 `X` ▸▸」按钮（`#dialog-skip`）走 `skipStory()` 清空正式剧情队列；`E` 推进 / 营地交谈。
- **成长与收藏（`Meta.js` / `Progression.js`）**：`XP = { kill 6, eliteKill 14, bossTier 26, souvenir 20, firstMeeting 15, clearBase 40, clearPerStar 18, firstClear 30, newMaxComboPer10 8 }`；`MAX_PROFILE_LEVEL = 30`、`xpForLevel(n) = 30(n-1)² + 30(n-1)`；`PROFILE_TITLES` 7 档（Lv.1 初行旅者 / 3 林间旅人 / 6 四力行者 / 10 归途守望 / 15 星辉旅者 / 20 源核贤者 / 26 传奇旅者）；纪念品 15 件（每关 3，拾取 +20 经验并写入 `collection.souvenirs`）；纪念商店 `SHOP_ITEMS` 16 件总价 1320（纪念品 5 / 奖品 5 / 装饰 6，**只卖收藏不卖数值**）；徽章 15 枚（新增 `souvenir_8 / souvenir_all / shop_4 / shop_10 / shop_all`）；图鉴 16 条（新增 `wisp / sentry / boss_shade / boss_eclipse`）。
- **玩家数值上限**（`Balance.PLAYER_CAP`，未变）：生命 7、吐息伤害 4、冲刺冷却 0.67s、尾击伤害 2、二段跳上限 2（`MAX_JUMPS`）。
- **数值总闸**（`Balance.js`，单一事实源）：
  - 关卡曲线 `LEVEL_HP_MUL`：1.00 / 1.15 / 1.30 / 1.45 / **1.70**；
  - 试炼 `TRIAL_HP_STEP = 0.15`、`MAX_TRIAL_TIER = 5`（×1.00 → ×1.75）；
  - 路段 `SEGMENT_HP_STEP = 0.04`、`MAX_SEGMENT_TIER = 5`、`MAX_SEGMENT_MUL = 1.16`（1.00 / 1.04 / 1.08 / 1.12 / 1.16）；
  - 总倍率 `enemyHpMul = min(3.0, round2(关卡 × 试炼))`，路段敌人再 × 路段系数并夹到 3.0；硬上限 `MAX_TOTAL_HP_MUL = 3.0`、`MAX_BOSS_HP = 120`、`MAX_BOSS_TOTAL_HP = 270`、`MAX_ELITE_HP = 24`、`MAX_MOB_HP = 20`；
  - 精英 `ELITE = { hpMul: 2.2, speedMul: 1.12, cooldownMul: 0.86, dropMul: 3 }`（仅路段精英，每关 0–1 只，不随机、不叠加）；
  - 路段奖励 `SEGMENT = { clearXpBase 10, clearXpPerTier 4, clearCoinsBase 1, clearCoinsPerTier 1, killXp 6 }`；
  - 所有敌人血量统一走 `scaleEnemyHp(base, mul, { elite, boss })`；不变量自检 `checkBalanceInvariants()` 返回 `[]`；`debug.balance()` 暴露 `invariants / caps / elite / segment / finalBosses / runtime`。
- **五关 × 试炼 Lv.0–Lv.5 倍率**（`enemyHpMul`，尚未乘路段系数）：

  | 关卡 | Lv.0 | Lv.1 | Lv.2 | Lv.3 | Lv.4 | Lv.5 |
  | --- | --- | --- | --- | --- | --- | --- |
  | 微光森林 | ×1.00 | ×1.15 | ×1.30 | ×1.45 | ×1.60 | ×1.75 |
  | 冰雪洞穴 | ×1.15 | ×1.32 | ×1.50 | ×1.67 | ×1.84 | ×2.01 |
  | 远古火山 | ×1.30 | ×1.50 | ×1.69 | ×1.89 | ×2.08 | ×2.28 |
  | 苍穹之境 | ×1.45 | ×1.67 | ×1.89 | ×2.10 | ×2.32 | ×2.54 |
  | 生命源境 | ×1.70 | ×1.95 | ×2.21 | ×2.47 | ×2.72 | ×2.98 |

  封顶点：终章 Lv.5 第 5 档路段 1.70 × 1.75 × 1.16 = 3.451 → 3.0；终章 Lv.5 精英 `wisp`（4）= 4 × 3.0 × 2.2 = 26.4 → 24。

- **旧系统（保留代码、运行时停用）**：7.0 遭遇战（`CombatWaves.js`、`Balance.ARENA`）由 `ARENA_LOCKS = false` 停用，`Game.arenas = []`；6.x 伙伴出战（`Companions.js`、`setParty` / `_aidList`）由 `PARTNER_CAMP_ONLY = true` 停用；受保护测试口径：`partyOwned = []`、`maxJumps === 2`、`arenas.length === 0`。

---

## 3. 8.0 路线图状态（归途）

| 阶段 | 内容 | 状态 | 证据 / 备注 |
| --- | --- | --- | --- |
| PHASE 1 | 数值与总闸（`Balance.js` 8.0：关卡 1.70、路段系数 1.16、三守护者 ≤ 270、开关 5 项、不变量扩展） | **已完成** | `src/game/Balance.js`；`checkBalanceInvariants()` 返回 `[]` |
| PHASE 2 | 连续旅途（`Journey.js`：52 段 / 5 营地 / 15 纪念品 / 8 尖刺 / 关卡微调与绘制） | **已完成** | `src/game/Journey.js`、`Game.js`（`_initJourney / _spawnJourneySegment / _updateJourney / _collectSouvenir / talkToPartner`）、`Renderer.js` |
| PHASE 3 | 终章三守护者连战 + 新怪 / 机关（`wisp / sentry / spikes`） | **已完成** | `Game.js`（`_onInterimFinalBossDefeated / _spawnNextFinalBoss / _isInterimFinalBoss`、`bossTier / bossPending`）、`Enemy.js`、`levels/GenesisLevel.js` |
| PHASE 4 | 剧情回归与跳过（70 段对话回归、非阻塞字幕条、`X` 跳过、对话阶段不掉血、见闻让位） | **已完成** | `Dialogues.js`、`Game.js`（`queueDialog / skipStory / _isFillerDialogue / respawnFromPit`）、`InputManager.js`（`KeyE / KeyX`）、`index.html`（`#dialog-skip`） |
| PHASE 5 | 成长与收藏（`Meta.js`：旅者 Lv.1–30、商店 16 件 1320 金币、纪念堂、5 新徽章、4 新图鉴） | **已完成** | `src/game/Meta.js`、`Progression.js`、`SaveSystem.js`、`GameUI.js`（手册 7 页签） |
| PHASE 6 | 测试重写与回归（`tests/smoke.mjs` 286 项 / 15 节，连续三轮本地全绿 + 线上回归） | **已完成** | 本地连续三轮全绿：286 / 286（第 16、17、18 轮）；线上：286 / 286（失败 0）；期间修复 8 个产品问题（尖刺 `up` 被覆盖、见闻占住对话、`segmentsDone` 丢失、纪念品脏 id、触屏营地按钮残留、商店回首页钱包未刷新、`wisp` 受击被追击抵消、对话阶段落坑仍扣血） |
| PHASE 7 | 文档、截图、提交、部署与线上回归 | **已完成** | `docs/8.0/DELIVERY_REPORT.md`、`docs/screenshots/8.0/`（24 张）、`CHANGELOG.md`、`README.md`、`PROJECT_STATUS.md`、`GAME_DESIGN_DOCUMENT.md`（§22）；功能提交 `d896a04`、文档提交 随本批交付同批提交（`docs(8.0)`）、Actions run `51913983563` |

---

## 4. 单一事实源与文档体系

- 数值与 buff：**`src/game/Balance.js`**（8.0：开关、曲线、路段系数、三守护者基础生命与合计上限、路段奖励、不变量自检）。
- 路段 / 营地 / 纪念品 / 尖刺编排：**`src/game/Journey.js`**（`SEGMENTS / CAMPS / SOUVENIRS / GENESIS_SPIKES` 冻结数据；坐标为唯一事实源，改坐标必须同步测试与 `docs/8.0/DELIVERY_REPORT.md`）。
- 经验 / 称号 / 商店：**`src/game/Meta.js`**（`XP / PROFILE_TITLES / SHOP_ITEMS`）。
- 对话与世界观：`Dialogues.js`（70 段）、`WORLD_BIBLE.md`（正典）。
- 关卡几何与 `parTime`：`src/game/levels/Levels.js`；世界 / 解锁 / 试炼 / 徽章 / 图鉴文案：`src/game/Progression.js`。
- 玩法设计：`GAME_DESIGN_DOCUMENT.md`（§18 5.0、§19 6.0、§20 6.1、§21 7.0、**§22 8.0**）。
- 8.0 阶段报告（最新）：`docs/8.0/DELIVERY_REPORT.md`；归档截图 `docs/screenshots/8.0/`（24 张）。
- 历史阶段报告：`docs/7.0/`、`docs/6.2/`、`docs/6.1/`、`docs/6.0/`、`docs/5.0/`、`docs/4.0/`、`docs/3.0/`、`docs/2.1/`、`docs/2.2/`；受保护目录 `docs/2.0/`、`docs/ai_team/` 保持**不修改、不暂存**。

---

## 5. 待决策事项（需用户确认）

| 编号 | 议题 | 现状与建议 | 影响 |
| --- | --- | --- | --- |
| D-025 | 营地伙伴是否要更多互动 | 8.0 营地伙伴只提供首次相遇 + 闲聊（`meet_* / camp_*`）；如希望加入「回忆 / 赠礼 / 纪念品交换」等，可在 `Dialogues.js` 加 `camp_*` 分支或为 `Meta.SHOP_ITEMS` 增加伙伴相关商品 | 内容量 vs 开发量 |
| D-026 | 终章归寂尖刺与三守护者战叠加 | 3 组尖刺（x 4120 / 4470 / 4760）位于源核之心竞技场与新生之环，属于额外走位压力；若真人觉得干扰，只需调整 `GENESIS_SPIKES` 坐标并同步测试 10.10 / 10.12 | 终章手感 |
| D-027 | 7.0 遭遇战残留代码是否清理 | `CombatWaves.js` 与 `Balance.ARENA` 保留未删（`ARENA_LOCKS = false` 运行时停用）；如需永久去掉可做一次纯删除 | 包体与维护面 |
| D-023 | 是否彻底删掉伙伴助力 / 相遇点等 6.x 旧逻辑 | 8.0 只把伙伴放回营地（`PARTNER_CAMP_ONLY = true`）；`Companions.js` 的助力 / 共鸣逻辑保留但不激活 | 同上 |
| D-015 | 谱系 Stage 04 ADULT / Stage 05 LEGENDARY | 仍标「后续版本」；建议作为外观 / 形态扩展而非数值放大（玩家上限已由 `PLAYER_CAP` 固定为 7 / 4 / 0.67） | 美术工作量、存档 `evo` 上限 |
| D-017 | 真机验收 | 仍未在真实 Android / iOS 设备人工实测（全屏 / 方向锁定 / 刘海安全区 / 触控按钮手感，含新的营地交谈 / 跳过剧情按钮） | 移动端上线信心 |
| D-018 | 是否补充 `LICENSE` | 仓库公开但无许可证；需仓库所有者决定 | 开源合规 |
| D-019 | 是否增加 CI 自动测试 job | 当前 Actions 仅构建 + 部署；测试在本机 Edge 执行 | 回归保障 vs 部署时长 |
| D-020 | 线上回归与本机网络 | 本机访问 `github.com` / `github.io` 间歇 TLS 重置，推送与线上测试需重试 / 代理 | 发布效率 |
| D-021 | 试炼与路段难度手感 | 8.0：关卡 +15%/关（终章 +25%）、试炼 +15%/级封顶 1.75、路段 +4%/档封顶 1.16；如实战偏难 / 偏易，只需调 `LEVEL_HP_MUL` / `TRIAL_HP_STEP` / `SEGMENT_HP_STEP`（不变量自检拦截越界） | 数值体验 |

---

## 6. 已知风险与限制

1. **真机未验证**：手机端仅在 Chromium 移动模拟（844×390 横屏 / 390×844 竖屏，`isMobile / hasTouch`）下验证。
2. **iOS Safari 差异**：方向锁定 / 全屏 API 行为不同，靠「仍然竖屏继续」兜底，仍需真机确认。
3. **数值曲线未经大规模真人试玩**：路段系数 ×1.04/档、终章 1.70、三守护者连战（标准合计 153、Lv.5 合计 268）为设计值；硬上限与不变量自检保证不崩坏，但手感需实战校验。
4. **编排坐标耦合**：`Journey.js`（52 段 / 营地 / 纪念品 / 尖刺）与 `levels/*` 强耦合；调整关卡地形或 `parTime` 必须同步 `tests/smoke.mjs` 第 3 / 4 / 5 / 10 节与 `docs/8.0/DELIVERY_REPORT.md` 编排表。
5. **浏览器覆盖有限**：自动化只在本机 Microsoft Edge（Chromium）执行；Firefox / Safari 未验证。
6. **本机网络不稳**：热点网络下 `github.com / github.io` 易超时或重置；push 需 `git -c http.version=HTTP/1.1` 重试，线上回归可加 `DINO_PROXY`。
7. **推送即发布**：任何 push 到 `main`（含文档）都会触发 Pages 重建与部署。
8. **测试报告不入库**：`tests/screenshots/` 被 gitignore；归档截图在 `docs/screenshots/8.0/`（最新，24 张）及历史目录。
9. **性能无量化基线**：未记录帧耗时 P95 / 长帧；52 段按段激活，同屏敌人数量可控（≤ 4）但无量化数据。
10. **存档仅本地**：清站点数据即丢档；无云同步；8.0 新增字段 `xp / shopOwned / collection.souvenirs / run.segments / run.segmentsDone / run.bossTier / run.bossHp` 均在 `SaveSystem` 清洗，旧存档字段保留可读但不再驱动出战。
11. **真实 rAF 观察类断言的稳定性**：`bossPending` 2.2s 换场、退场对话、尖刺相位、手机触控连点等依赖真实帧循环；测试用单帧 evaluate 合并设血 / 清无敌 / 击杀（`tests/smoke.mjs` §9 k2b / k3）避免竞态；最终测试文件连续三轮本地全绿。
12. **内部代号兼容**：`variant:'eon'`、`boss_eon`、`genesis_clear`、`type:'boss'` 等内部 ID 保留；三位守护者以 `eonTier 1/2/3` 区分，玩家可见文案为「回响守卫 · 寂影 / 枯蚀使徒 · 黯潮 / 枯寂 · THE WITHERING」。
13. **旧代码分支**：`ARENA_LOCKS = false`、`PARTNER_CAMP_ONLY = true` 的停用分支仍可编译但未回归；修改 `Game / GameUI` 时注意 8.0 主路径（`STORY_ENABLED = true`）。

---

## 7. 下一步建议（仅建议，未开始）

1. 真人试玩 8.0：五关 52 段节奏（每关 10–12 段、约 2–4 分钟）、终章三守护者连战（41 / 51 / 61）与 8 组尖刺的走位压力、`wisp / sentry` 混编手感、旅者经验 Lv.1–30 的升级节奏与 1320 金币的商店收集周期。
2. 真机验收（D-017）：Android Chrome 与 iOS Safari 上实测全屏、旋转提示、触控按钮尺寸与手感（含营地交谈 `#btn-camp-talk` 与「跳过剧情 X」）。
3. 若继续打磨：考虑为营地伙伴增加纪念品交换（D-025）、终章尖刺位置微调（D-026）、为 Lv.5 试炼追加专属徽章；所有新增数值必须走 `Balance.js` 并保持 `checkBalanceInvariants()` 为空。
4. 工程侧可选：`LICENSE`（D-018）、CI 自动测试 job（D-019）、性能埋点基线。
5. 继续保护既有资产：每次改动保持 `tests/smoke.mjs` 286 项全绿并新增对应断言；受保护文档（`docs/2.0/`、`docs/ai_team/`）未经批准不修改。

---

## 8. 最近决策与变更记录

| 日期 | 事项 | 结果 | 状态 |
| --- | --- | --- | --- |
| 2026-12-26 | **8.0 归途**：剧情回归但不干扰体验（70 段对话、非阻塞、`X` 跳过、对话阶段不掉血）+ 伙伴营地（5 座、220px 安全区、`E` 交谈、不出战）+ 52 段连续旅途（88 敌 / 4 精英 / 15 纪念品）+ 终章三守护者连战 + `wisp / sentry / spikes` + 旅者 Lv.1–30 / 商店 16 件 1320 金币 + 终章曲线 1.70 / 路段系数 1.16 | 新增 `Journey.js`、`Meta.js`；修改 `Balance.js / Game.js / Dialogues.js / SaveSystem.js / Enemy.js / Progression.js / Renderer.js / InputManager.js / levels/* / GameUI.js / index.html / style.css / tests/smoke.mjs`；文档 `docs/8.0/DELIVERY_REPORT.md`、`docs/screenshots/8.0/`、`CHANGELOG.md`、`README.md`、`PROJECT_STATUS.md`、`GAME_DESIGN_DOCUMENT.md`（§22）；`smoke.mjs` 重写为 **286 项 / 15 节**；本地连续三轮全绿（286 / 286（连续三轮全绿：第 16、17、18 轮））；功能提交 `d896a04`、文档提交 随本批交付同批提交（`docs(8.0)`）、Actions run `51913983563`；线上 286 / 286（失败 0） | 已上线（详见 `docs/8.0/DELIVERY_REPORT.md`） |
| 2026-12-25 | **7.0 纯战斗版**：取消伙伴与全部剧情 + 遭遇战系统（14 场 / 28 波 / 64 敌 / 6 精英）+ `Balance.js` 数值与 buff 上限 + 五关限时 180–420s | 功能提交 `b69ea89`；Actions run `51729455406`；线上 331 / 331 | 已被 8.0 取代（遭遇战停用、剧情与伙伴营地回归，`docs/7.0/DELIVERY_REPORT.md`） |
| 2026-12-25 | **6.2 旅途之心**：对话阶段玩家禁止出手 + 伙伴安全互动与展示区 + 枯寂终局三阶段 + Boss 战 HUD 减负（6.1 清爽视野一并发布） | 功能提交 `27bd1e7`；文档提交 `d1bdcee`；Actions run `51713997416`；本地 / 线上 430 / 430 | 已上线（`docs/6.2/DELIVERY_REPORT.md`） |
| 2026-12-24 | **6.1 清爽视野**：伙伴离开战场 + 极简字幕条 + 移除对话阶段徽章 | 与 6.2 合并发布；423 → 430 项；线上 430 / 430 | 已上线（`docs/6.1/DELIVERY_REPORT.md`） |
| 2026-12-24 | **6.0 同行之心**：对话阶段 + 途中相遇与同行伙伴 + 试炼难度 + 爽快战斗 + 手机适配 | 功能提交 `509976c`；文档提交 `881e983`；Actions run `51588681168`；线上 423 / 423 | 已上线（`docs/6.0/DELIVERY_REPORT.md`） |
| 2026-12-24 | **5.0 心声回响**：对话系统 + 伙伴出战上限 2 位 + 守护者三段故事 + 故事册 + 结局尾声 + 正典修订 | 功能提交 `9a6f656`；文档提交 `a61fbc9`；Actions run `51547435592`；线上 391 / 391 | 已上线（`docs/5.0/DELIVERY_REPORT.md`） |
| 2026-12-24 | **4.0 EON 归寂回响**：终章「生命源境」+ 归寂之影 EON + 伙伴同行 + 结局「归寂回响」 | 功能提交 `7492e7e`；Actions run `51521003652`；线上 364 / 364 | 已上线（`docs/4.0/DELIVERY_REPORT.md`） |
| 2026-12-23 | 3.0 PRIMORDIA 初生纪元：天空世界 AETHERIA + 开场动画 + 世界观手册 + 四力共鸣 + 终章预留 | 功能提交 `fad3ec7`；线上 332 / 332 | 已上线 |
| 2026-12-23 | 2.2 远古火山 + 熔岩巨龙 + 打击感 | 291 / 291；线上 291 / 291 | 已上线 |
| 2026-12-23 | 2.1 连续冒险与恐龙进化 | 四世界（两可玩）、成长、三阶进化、冒险手册 | 已上线 |
| 2026-12-23 | 2.0 第一阶段手机横屏 / 视口修复 | 182 / 182 | 已上线 |
| 2026-12-22 | v0.1.1 发布 | 启用 GitHub Pages，公网可玩 | 已上线 |

---

## 9. 文档索引

- 产品 / 玩法 / 部署 / 测试：`README.md`、`CHANGELOG.md`
- 世界观：`WORLD_BIBLE.md`（正典未变；8.0 叙事通过 `Dialogues.js` 的 `WORLD_LORE` 5 章回归）
- 玩法设计：`GAME_DESIGN_DOCUMENT.md`（§22 为 8.0 增补）
- 当前状态：本文件（`PROJECT_STATUS.md`）
- **8.0 阶段报告（最新）**：`docs/8.0/DELIVERY_REPORT.md`
- 历史阶段报告：`docs/7.0/DELIVERY_REPORT.md`、`docs/6.2/`、`docs/6.1/`、`docs/6.0/`、`docs/5.0/`、`docs/4.0/`、`docs/3.0/`、`docs/2.1/`、`docs/2.2/`
- 归档截图：`docs/screenshots/8.0/`（最新，24 张：`01-home` / `02-adventure-map` / `03-hall` / `04-game-start` / `05-segments` / `06-camp` / `07-shop` / `08-hall-collected` / `09-boss-shade` / `10-boss-eclipse` / `11-boss-wither` / `12-genesis-ending` / `13-home-cleared` / `14-{forest,ice,sky,volcano}-result` / `15-pause` / `16-menu-record` / `17-result-lose` / `18-confirm-reset` / `19-mobile-landscape` / `20-mobile-camp` / `21-mobile-portrait`）；历史：`docs/screenshots/7.0/`（8 张）、`6.2/`（2 张）、`6.1/`（12 张）、`6.0/`（12 张）、`5.0/`（7 张）、`4.0/`（8 张）、`3.0/`（19 张）、`2.2/`（15 张）、`2.1/`（21 张）
- 最近测试证据：`tests/screenshots/report.json`（本地生成，已 gitignore）
- 源码入口：`src/main.js` → `src/game/Game.js`；数值总闸：`src/game/Balance.js`；路段 / 营地 / 纪念品 / 尖刺：`src/game/Journey.js`；经验 / 商店：`src/game/Meta.js`；对话：`src/game/Dialogues.js`；关卡：`src/game/levels/`；终章：`src/game/levels/GenesisLevel.js`；测试：`tests/smoke.mjs`

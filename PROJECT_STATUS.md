# PROJECT STATUS — DINO ADVENTURE · 纯战斗版

> 更新时间：2026-12-25（GMT+8）｜维护：EP / 制作人办公室
> **任何任务的第一步：先读本文件**，再读任务卡与相关文档；不要重新扫描整个仓库。
> 事实优先级：代码与实际测试结果 > 本文件 > 其他文档。发现不一致时先核实并更新本文件。

---

## 1. 一眼看板

| 项目 | 当前值 |
| --- | --- |
| 品牌定位 | 以小恐龙「豆豆 THE LITTLE ONE」为核心角色的原创游戏 IP；世界名 **PRIMORDIA · 初生纪元**（`WORLD_BIBLE.md`）；7.0 产品口径：**纯战斗、无剧情、无伙伴**，以遭遇战、递进难度与数值上限管理为核心体验 |
| 线上版本 | **Dino Adventure 7.0.0「纯战斗版」**（功能提交 `b69ea89`；文档提交：随本批交付同批提交；Actions run `51729455406`；线上回归 331 / 331，失败 0） |
| GitHub 仓库 | <https://github.com/green-dino-dev/Dino-Adventure>（Public，默认分支 `main`） |
| 公网地址 | <https://green-dino-dev.github.io/Dino-Adventure/>（线上 index / CSS / JS sha256 与本地 `dist/` 一致） |
| 当前阶段 | **7.0「纯战斗版」**：`COMBAT_ONLY = true` 取消伙伴与全部剧情（无对话、无开场动画、无故事简介、无结局画面、无 Boss 台词、无伙伴助力 / 三段跳）；新增 **遭遇战系统**（五关 14 场 / 28 波 / 64 敌 / 6 精英，0.9s 预警 → 封锁线 → 2 波 → 0.8s 间隔 → 突破奖励金币 +6~14 / 生命 +1）；新增 **`Balance.js` 数值与 buff 单一事实源**（关卡曲线 1.00→1.60、试炼 +15%/级 Lv.5 封顶 1.75、总倍率 ≤ 3.0、Boss ≤ 120 / 精英 ≤ 24 / 小怪 ≤ 20、玩家上限 7 / 4 / 0.67、不变量自检）；五关限时 180 / 240 / 300 / 360 / 420 秒；二段跳上限固定 2 |
| 自动化测试基线 | **331 / 331 通过**（2026-12-25；7.0 测试文件完全重写，10 节；对本地生产构建预览连续三轮全绿；Microsoft Edge / Chromium；0 未捕获异常 / 0 `console.error` / 0 子资源失败） |
| 技术栈 | Vite 8 + 原生 JavaScript（ESM）+ Canvas 2D + Web Audio；逻辑舞台固定 960×540，CSS 缩放适配 |
| 依赖 | 运行时 **0** 第三方依赖；devDependencies 仅 `vite ^8.4.5`、`playwright-core ^1.66.1`（7.0 未新增任何依赖） |
| 存档 | `localStorage` 键 `dino-adventure-save-v1`（仅本地，不跨设备）；7.0 新增 `run.arenas`（已突破遭遇战 id，按本关合法场次清洗）；6.x 的 `levels[id].clears`、`run.guests`、`party`、`dialogSeen`、`companions` 字段继续可读，但 `party / companions / dialogSeen` 在 7.0 加载与开局时清空 |
| 版本号 | `package.json` `7.0.0`；首页徽章「7.0 · 纯战斗版」；`<title>`「Dino Adventure · 纯战斗版」 |
| 部署 | `.github/workflows/deploy-pages.yml`：push `main` 或手动触发 → `npm ci` + `npm run build` → GitHub Pages。**推送 `main` = 自动发布** |
| 许可证 | 尚未添加 `LICENSE`（README 已注明） |

---

## 2. 当前游戏基线（7.0，改动前必须保护）

- **五大世界全部可玩**（`Progression.js` `WORLDS` 5 项 / `Levels.js` 5 关），顺序解锁：

  | 世界 | 关卡名 | 标准倍率 / Boss 生命 | 限时 `parTime` | 遭遇战（场 / 波 / 敌 / 精英） | 突破金币 |
  | --- | --- | --- | --- | --- | --- |
  | 微光森林（宽 7300） | 微光森林 | ×1.00 · 18 | 180s（03:00） | 2 / 4 / 10 / 1 | 6 |
  | 冰雪洞穴（宽 5240） | 冰雪洞穴 | ×1.15 · 28 | 240s（04:00） | 3 / 6 / 14 / 2 | 8 |
  | 远古火山（宽 6200） | 远古火山 | ×1.30 · 44 | 300s（05:00） | 3 / 6 / 13 / 1 | 10 |
  | 苍穹之境（宽 6400） | 苍穹之境 | ×1.45 · 52 | 360s（06:00） | 3 / 6 / 13 / 1 | 12 |
  | 生命源境（宽 5600） | 生命源境 | ×1.60 · 64 | 420s（07:00） | 3 / 6 / 14 / 1 | 14 |

- **终章「生命源境」**：枯寂 · THE WITHERING（`variant:'eon'`）单 Boss 三阶段（回响之影 → 双影共鸣 → 源核真形，血量阈值按实际生命 2/3、1/3 判定；标准 64 → 42 → 21 → 0）；每阶段转换回复玩家 1 点生命、清弹幕 / 侵蚀预警、1.2s 缓冲无敌并 toast 播报；**无任何台词与结局画面**，击败 → 屏障消散 / 新生之门开启 → 走进门直接结算（`endingSeen = true`，无「继续冒险」按钮）。
- **玩家数值上限**（`Balance.PLAYER_CAP`）：生命 7（5 + 生命强化 Lv.2）、吐息伤害 4（2 + 吐息强化 Lv.2）、冲刺冷却 0.67s（1.0 × 0.82²）、尾击伤害 2、二段跳上限 2（`MAX_JUMPS`，无三段跳）。
- **数值总闸**（`Balance.js`）：
  - 关卡曲线 `LEVEL_HP_MUL`：1.00 / 1.15 / 1.30 / 1.45 / 1.60（逐关 +15%）；
  - 试炼 `TRIAL_HP_STEP = 0.15`、`MAX_TRIAL_TIER = 5`（1.00 → 1.75，原 6.x 为 +25% / 2.25）；
  - 总倍率 `enemyHpMul = min(3.0, round2(关卡 × 试炼))`；硬上限 `MAX_TOTAL_HP_MUL = 3.0`、`MAX_BOSS_HP = 120`、`MAX_ELITE_HP = 24`、`MAX_MOB_HP = 20`；
  - 精英 `ELITE = { hpMul: 2.2, speedMul: 1.12, cooldownMul: 0.86, dropMul: 3 }`，只在遭遇战最后一波，不随机、不叠加；
  - 遭遇战 `ARENA = { telegraph: 0.9, gap: 0.8, clearHeal: 1, clearCoinsBase: 6, clearCoinsPerLevel: 2, lockMargin: 0 }`；
  - 所有敌人血量（关卡初始 / Boss / 遭遇战）统一走 `scaleEnemyHp(base, mul, { elite, boss })`；
  - 不变量自检 `checkBalanceInvariants()` 返回 `[]`；`debug.balance()` 运行时暴露 `invariants / caps / elite / arena / runtime`。
- **五关 × 试炼 Lv.0–Lv.5 倍率 / Boss 生命**：

  | 关卡 | Lv.0 | Lv.1 | Lv.2 | Lv.3 | Lv.4 | Lv.5 |
  | --- | --- | --- | --- | --- | --- | --- |
  | 微光森林 | ×1.00 · 18 | ×1.15 · 21 | ×1.30 · 23 | ×1.45 · 26 | ×1.60 · 29 | ×1.75 · 32 |
  | 冰雪洞穴 | ×1.15 · 28 | ×1.32 · 32 | ×1.50 · 36 | ×1.67 · 40 | ×1.84 · 44 | ×2.01 · 48 |
  | 远古火山 | ×1.30 · 44 | ×1.50 · 51 | ×1.69 · 57 | ×1.89 · 64 | ×2.08 · 71 | ×2.28 · 78 |
  | 苍穹之境 | ×1.45 · 52 | ×1.67 · 60 | ×1.89 · 68 | ×2.10 · 76 | ×2.32 · 84 | ×2.54 · 91 |
  | 生命源境 | ×1.60 · 64 | ×1.84 · 74 | ×2.08 · 83 | ×2.32 · 93 | ×2.56 · 102 | ×2.80 · 112 |

- **遭遇战编排**（`CombatWaves.js`，`ARENAS` / `getArenas` / `arenaSummary`）：
  - 森林：`forest_a1 林间伏击 360→860`、`forest_a2 山谷围攻 2700→3230`；
  - 冰雪：`ice_a1 冰面伏击 420→1090`、`ice_a2 雪原包围 1780→2350`、`ice_a3 冰晶哨卡 3900→4160`；
  - 火山：`volcano_a1 边境火线 300→900`、`volcano_a2 裂谷夹击 1820→2095`、`volcano_a3 山口前哨 2800→3110`；
  - 天空：`sky_a1 云海前哨 240→770`、`sky_a2 浮岛雷云 1830→2350`、`sky_a3 遗迹风眼 3540→4070`；
  - 终章：`genesis_a1 回廊伏兵 660→1030`、`genesis_a2 回响夹击 2320→2700`、`genesis_a3 源核守卫 3140→3560`；
  - 每场 2 波，至少 1 名精英；全局 **14 场 / 28 波 / 64 敌 / 6 精英**（精英所在：`forest_a2`、`ice_a2`、`ice_a3`、`volcano_a2`、`sky_a3`、`genesis_a3` 的第 2 波）。
- **旧系统（保留代码、运行时关闭）**：伙伴（`Companions.js`）、对话（`Dialogues.js`）、相遇点（`Encounters.js`）、开场动画（`Cinematic`）、结局（`showEnding`）、故事简介（`overlay-story`）；均由 `Balance.COMBAT_ONLY = true` 在 `Game / GameUI` 入口短路。受保护测试口径：任何改动都不得让 `dialog !== null`、`companions / partyOwned / guests / encounter` 非空或 `maxJumps !== 2`。

---

## 3. 7.0 路线图状态（纯战斗版）

| 阶段 | 内容 | 状态 | 证据 / 备注 |
| --- | --- | --- | --- |
| PHASE 1 | 方案与数值总闸（`Balance.js`、`COMBAT_ONLY`、硬上限与不变量） | **已完成** | `src/game/Balance.js`（132 行，纯函数无依赖）；`checkBalanceInvariants()` 返回 `[]` |
| PHASE 2 | 取消伙伴与剧情（`Game / GameUI` 入口守卫、手册 4 页签、终章直接结算、旧存档清理） | **已完成** | `Game.js`（`COMBAT_ONLY` 守卫、`_syncCompanions` 清 `party / companions / dialogSeen`）、`GameUI.js`（4 页签、无故事简介 / 结局、7.0 文案）、`Progression.js` 文案 |
| PHASE 3 | 遭遇战系统（编排 + 运行时 + 封锁线视觉 + HUD 徽章 + 存档 / 检查点恢复） | **已完成** | `src/game/CombatWaves.js`、`Game.js`（`_initArenas / _activeArena / _arenaHud / _startArena / _spawnArenaWave / _finishArena / _updateArenas`）、`Renderer.js` 封锁光墙、`index.html / style.css` `#hud-arena`、`SaveSystem.js` `run.arenas` 清洗 |
| PHASE 4 | 难度曲线与时长（关卡 +15%/关、试炼 +15%/级封顶、`parTime` 180–420s、敌人血量统一 `scaleEnemyHp`） | **已完成** | `Balance.js`、`Progression.tierHpMul`、`Levels.js`、`Game.js`、`GameUI.js` HUD 试炼提示 |
| PHASE 5 | 测试重写与回归（`tests/smoke.mjs` 331 项 / 10 节，连续三轮本地全绿） | **已完成** | 本地第 1–3 轮 331 / 331；期间修复遭遇战状态机、存档 `run.arenas` 丢失、旧存档字段残留 3 个产品问题 |
| PHASE 6 | 文档、截图、提交、部署与线上回归 | **已完成** | `docs/7.0/DELIVERY_REPORT.md`、`docs/screenshots/7.0/`、`CHANGELOG.md`、`README.md`、`PROJECT_STATUS.md`、`GAME_DESIGN_DOCUMENT.md`（§21）；功能提交 `b69ea89`、文档提交：同批交付提交、Actions run `51729455406`、线上 331 / 331（失败 0） |

---

## 4. 单一事实源与文档体系

- 数值与 buff：**`src/game/Balance.js`**（7.0 起为唯一事实源；`Progression.js` 的试炼 / 奖励倍率、`Game.js` 生成敌人、`SaveSystem.js` 上限夹紧均引用它）。
- 遭遇战编排：**`src/game/CombatWaves.js`**（`ARENAS` 冻结对象；坐标为唯一事实源，改坐标必须同步测试）。
- 关卡几何与 `parTime`：`src/game/levels/Levels.js`；世界 / 解锁 / 试炼 / 徽章文案：`src/game/Progression.js`。
- 世界观：`WORLD_BIBLE.md`（5.0 正典；7.0 未改世界观，仅关闭叙事呈现）。
- 玩法设计：`GAME_DESIGN_DOCUMENT.md`（§18 5.0、§19 6.0、§20 6.1、**§21 7.0**）。
- 7.0 阶段报告（最新）：`docs/7.0/DELIVERY_REPORT.md`；归档截图 `docs/screenshots/7.0/`。
- 历史阶段报告：`docs/6.2/`、`docs/6.1/`、`docs/6.0/`、`docs/5.0/`、`docs/4.0/`、`docs/3.0/`、`docs/2.1/`、`docs/2.2/`；受保护目录 `docs/2.0/`、`docs/ai_team/` 保持**不修改、不暂存**。

---

## 5. 待决策事项（需用户确认）

| 编号 | 议题 | 现状与建议 | 影响 |
| --- | --- | --- | --- |
| D-023 | 是否彻底删除伙伴 / 剧情 / 开场 / 结局旧代码 | 7.0 以 `COMBAT_ONLY = true` 运行时短路，旧代码保留便于回溯；如确认永久纯战斗，可在后续版本做一次纯删除清理（`Companions.js / Dialogues.js / Encounters.js / Cinematic / showEnding` 及对应 DOM / 样式 / 测试） | 包体略减、维护面变小；需同步清理大量旧字段 |
| D-024 | 遭遇战难度与时长手感 | 14 场按 2–3–3–3–3 分布（森林 2 场，其余 3 场）；若真人试玩觉得前期遭遇战偏少或某场位置不合适，可直接调整 `CombatWaves.js` 的 `triggerX / lockX` 与波次编排（数值上限由 `Balance.js` 兜底） | 关卡节奏与时长 |
| D-015 | 谱系 Stage 04 ADULT / Stage 05 LEGENDARY | 仍标「后续版本」；建议作为外观 / 形态扩展而非数值放大（玩家上限已由 `PLAYER_CAP` 固定为 7 / 4 / 0.67） | 美术工作量、存档 `evo` 上限 |
| D-017 | 真机验收 | 仍未在真实 Android / iOS 设备人工实测（全屏 / 方向锁定 / 刘海安全区 / 触控按钮手感） | 移动端上线信心 |
| D-018 | 是否补充 `LICENSE` | 仓库公开但无许可证；需仓库所有者决定 | 开源合规 |
| D-019 | 是否增加 CI 自动测试 job | 当前 Actions 仅构建 + 部署；测试在本机 Edge 执行 | 回归保障 vs 部署时长 |
| D-020 | 线上回归与本机网络 | 本机访问 `github.com` / `github.io` 间歇 TLS 重置，推送与线上测试需重试 / 代理 | 发布效率 |
| D-021 | 试炼上限与奖励曲线 | 7.0 起生命每级 +15%、Lv.5 封顶 ×1.75；奖励仍每级 +30%（最高 +150%）；如实战觉得偏难 / 偏易，只需调 `TRIAL_HP_STEP`（不变量自检会拦截越界） | 数值体验 |

---

## 6. 已知风险与限制

1. **真机未验证**：手机端仅在 Chromium 移动模拟（844×390 横屏 / 390×844 竖屏，`isMobile / hasTouch`）下验证。
2. **iOS Safari 差异**：方向锁定 / 全屏 API 行为不同，靠「仍然竖屏继续」兜底，仍需真机确认。
3. **数值曲线未经大规模真人试玩**：五关 +15%/关、试炼 +15%/级为线性设计；硬上限与不变量自检保证不崩坏，但手感需实战校验。
4. **遭遇战坐标耦合**：`CombatWaves.js` 坐标取自各关平地 / 原巡逻区；若调整关卡地形或 `parTime`，须同步 `tests/smoke.mjs` 的编排、封锁线、检查点恢复断言。
5. **浏览器覆盖有限**：自动化只在本机 Microsoft Edge（Chromium）执行；Firefox / Safari 未验证。
6. **本机网络不稳**：热点网络下 `github.com / github.io` 易超时或重置；push 需 `git -c http.version=HTTP/1.1` 重试，线上回归可加 `DINO_PROXY`。
7. **推送即发布**：任何 push 到 `main`（含文档）都会触发 Pages 重建与部署。
8. **测试报告不入库**：`tests/screenshots/` 被 gitignore；归档截图在 `docs/screenshots/7.0/`（最新）及历史目录。
9. **性能无量化基线**：未记录帧耗时 P95 / 长帧；遭遇战为运行时生成 `Enemy` 对象，单场最多 3 只同屏，压力可控但无量化数据。
10. **存档仅本地**：清站点数据即丢档；无云同步；7.0 `sanitizeRun` 新增 `arenas` 清洗，`run.guests` 等旧字段保留但运行时忽略。
11. **真实 rAF 观察类断言的稳定性**：遭遇战波次间隔、突破结算 0.8s、Boss 阶段切换、手机触控连点等依赖真实帧循环的断言可能受机器负载影响；测试已使用 ≥550ms 阈值、页内峰值采样与最多 3 次重试；最终测试文件连续三轮本地全绿。
12. **内部代号兼容**：`variant:'eon'`、`boss_eon`、`genesis_clear`、`genesis_a*` 等内部 ID 保留；玩家可见文案为「枯寂 · THE WITHERING」/「归寂 EON」。
13. **旧代码分支**：`COMBAT_ONLY = false` 的旧剧情 / 伙伴分支仍可编译但 7.0 未回归；修改 `Game / GameUI` 时注意不要破坏 `COMBAT_ONLY = true` 主路径。

---

## 7. 下一步建议（仅建议，未开始）

1. 真人试玩 7.0：遭遇战节奏（森林 2 场、其余 3 场）、精英压迫感、五关 03:00–07:00 限时松紧、枯寂 64 → 42 → 21 三阶段与试炼 Lv.1–5 手感。
2. 真机验收（D-017）：Android Chrome 与 iOS Safari 上实测全屏、旋转提示、触控按钮尺寸与手感。
3. 若继续打磨：考虑为不同关卡增加遭遇战变体（如终章第 2 场加第二只精英）、或为 Lv.5 试炼追加专属徽章；所有新增数值必须走 `Balance.js` 并保持 `checkBalanceInvariants()` 为空。
4. 工程侧可选：`LICENSE`（D-018）、CI 自动测试 job（D-019）、性能埋点基线。
5. 继续保护既有资产：每次改动保持 `tests/smoke.mjs` 331 项全绿并新增对应断言；受保护文档（`docs/2.0/`、`docs/ai_team/`）未经批准不修改。

---

## 8. 最近决策与变更记录

| 日期 | 事项 | 结果 | 状态 |
| --- | --- | --- | --- |
| 2026-12-25 | **7.0 纯战斗版**：取消伙伴与全部剧情 + 遭遇战系统（14 场 / 28 波 / 64 敌 / 6 精英）+ `Balance.js` 数值与 buff 上限（关卡 +15%/关、试炼 +15%/级 Lv.5 封顶、总倍率 ≤ 3.0、Boss ≤ 120 / 精英 ≤ 24 / 小怪 ≤ 20、玩家上限 7 / 4 / 0.67）+ 五关限时 180–420s + 二段跳上限 2 | 新增 `Balance.js`、`CombatWaves.js`；修改 `Game.js / SaveSystem.js / Progression.js / Levels.js / GameUI.js / Renderer.js / index.html / style.css / package.json / tests/smoke.mjs`；`CHANGELOG.md`、`README.md`、`PROJECT_STATUS.md`、`GAME_DESIGN_DOCUMENT.md`（§21）更新；新增 `docs/7.0/DELIVERY_REPORT.md` 与 `docs/screenshots/7.0/`；`smoke.mjs` 重写为 **331 项**；本地连续三轮全绿；功能提交 `b69ea89`；文档提交：同批交付提交；Actions run `51729455406`；线上 331 / 331（失败 0） | 已上线（详见 `docs/7.0/DELIVERY_REPORT.md`） |
| 2026-12-25 | **6.2 旅途之心**：对话阶段玩家禁止出手（统一状态机）+ 伙伴安全互动与伙伴展示区 + 枯寂终局三阶段 + Boss 战 HUD 减负（6.1 清爽视野一并发布） | 功能提交 `27bd1e7`；文档提交 `d1bdcee`；Actions run `51713997416`；本地 / 线上 430 / 430 | 已上线（已被 7.0 取消伙伴 / 剧情，枯寂三阶段保留，见 `docs/6.2/DELIVERY_REPORT.md`） |
| 2026-12-24 | **6.1 清爽视野**：伙伴离开战场 + 极简字幕条 + 移除对话阶段徽章 | 与 6.2 合并发布；423 → 430 项；线上 430 / 430 | 已上线（详见 `docs/6.1/DELIVERY_REPORT.md`） |
| 2026-12-24 | **6.0 同行之心**：对话阶段 + 途中相遇与同行伙伴 + 试炼难度 + 爽快战斗 + 手机适配 | 功能提交 `509976c`；文档提交 `881e983`；Actions run `51588681168`；线上 423 / 423 | 已上线（详见 `docs/6.0/DELIVERY_REPORT.md`） |
| 2026-12-24 | **5.0 心声回响**：对话系统 + 伙伴出战上限 2 位 + 守护者三段故事 + 故事册 + 结局尾声 + 正典修订 | 功能提交 `9a6f656`；文档提交 `a61fbc9`；Actions run `51547435592`；线上 391 / 391 | 已上线（`docs/5.0/DELIVERY_REPORT.md`） |
| 2026-12-24 | **4.0 EON 归寂回响**：终章「生命源境」+ 归寂之影 EON + 伙伴同行 + 结局「归寂回响」 | 功能提交 `7492e7e`；Actions run `51521003652` success；线上 364 / 364 | 已上线（`docs/4.0/DELIVERY_REPORT.md`） |
| 2026-12-23 | 3.0 PRIMORDIA 初生纪元：天空世界 AETHERIA + 开场动画 + 世界观手册 + 四力共鸣 + 终章预留 | 功能提交 `fad3ec7`；线上 332 / 332 | 已上线 |
| 2026-12-23 | 2.2 远古火山 + 熔岩巨龙 + 打击感 | 291 / 291；线上 291 / 291 | 已上线 |
| 2026-12-23 | 2.1 连续冒险与恐龙进化 | 四世界（两可玩）、成长、三阶进化、冒险手册 | 已上线 |
| 2026-12-23 | 2.0 第一阶段手机横屏 / 视口修复 | 182 / 182 | 已上线 |
| 2026-12-22 | v0.1.1 发布 | 启用 GitHub Pages，公网可玩 | 已上线 |

---

## 9. 文档索引

- 产品 / 玩法 / 部署 / 测试：`README.md`、`CHANGELOG.md`
- 世界观：`WORLD_BIBLE.md`（正典未变）
- 玩法设计：`GAME_DESIGN_DOCUMENT.md`（§21 为 7.0 增补）
- 当前状态：本文件（`PROJECT_STATUS.md`）
- **7.0 阶段报告（最新）**：`docs/7.0/DELIVERY_REPORT.md`
- 历史阶段报告：`docs/6.2/DELIVERY_REPORT.md`、`docs/6.1/`、`docs/6.0/`、`docs/5.0/`、`docs/4.0/`、`docs/3.0/`、`docs/2.1/`、`docs/2.2/`
- 归档截图：`docs/screenshots/7.0/`（最新，8 张：`01-home` 首页 / `02-help` 帮助 / `03-adventure` 手册四页签 / `04-game-start` 开局 / `05-forest-boss` 森林 Boss / `06-genesis-result` 终章结算 / `07-mobile-landscape` 横屏触控 / `08-mobile-portrait` 竖屏提示）、`docs/screenshots/6.2/`（2 张）、`docs/screenshots/6.1/`（12 张）、`docs/screenshots/6.0/`（12 张）、`docs/screenshots/5.0/`（7 张）、`docs/screenshots/4.0/`（8 张）、`docs/screenshots/3.0/`（19 张）、`docs/screenshots/2.2/`（15 张）、`docs/screenshots/2.1/`（21 张）
- 最近测试证据：`tests/screenshots/report.json`（本地生成，已 gitignore）
- 源码入口：`src/main.js` → `src/game/Game.js`；数值总闸：`src/game/Balance.js`；遭遇战：`src/game/CombatWaves.js`；关卡：`src/game/levels/`；终章：`src/game/levels/GenesisLevel.js`；测试：`tests/smoke.mjs`

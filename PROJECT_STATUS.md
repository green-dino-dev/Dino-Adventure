# PROJECT STATUS — DINO ADVENTURE · EON 归寂回响

> 更新时间：2026-12-24（GMT+8）｜维护：EP / 制作人办公室
> **任何任务的第一步：先读本文件**，再读任务卡与相关文档；不要重新扫描整个仓库。
> 事实优先级：代码与实际测试结果 > 本文件 > 其他文档。发现不一致时先核实并更新本文件。

---

## 1. 一眼看板

| 项目 | 当前值 |
| --- | --- |
| 品牌定位 | 以小恐龙「豆豆 THE LITTLE ONE」为核心角色的原创游戏 IP；世界名 **PRIMORDIA · 初生纪元**（`WORLD_BIBLE.md`）；创作原则：角色优先于数值、体验优先于内容数量、探索优先于重复刷关、情感连接优先于奖励、艺术统一优先于堆砌 |
| 线上版本 | **Dino Adventure 4.0.0「EON 归寂回响」**（功能提交 `7492e7e`；Actions run `51521003652` success；线上 364 / 364） |
| GitHub 仓库 | <https://github.com/green-dino-dev/Dino-Adventure>（Public，默认分支 `main`） |
| 公网地址 | <https://green-dino-dev.github.io/Dino-Adventure/> |
| 当前阶段 | **4.0 五章闭环完成**：森林 → 冰洞 → 火山 → 苍穹之境 → **终章「生命源境 GENESIS SANCTUARY」**（寂静回廊 / 回响之径 / 源核之心 + 归寂之影 EON + 归寂屏障 + 新生之门）+ **伙伴同行**（苔苔 / 霜霜 / 焰焰 / 云云）+ **结局画面「归寂回响」**；3.0 的天空世界、开场动画、世界观手册、四力共鸣全部保留 |
| 自动化测试基线 | **364 / 364 通过**（2026-12-24；最终测试文件本地生产构建预览连续两轮全绿（第 9、10 轮）；Microsoft Edge / Chromium；0 未捕获异常 / 0 `console.error` / 0 子资源失败；21 个测试页面） |
| 技术栈 | Vite 8 + 原生 JavaScript（ESM）+ Canvas 2D + Web Audio；逻辑舞台固定 960×540，CSS 缩放适配 |
| 依赖 | 运行时 **0** 第三方依赖；devDependencies 仅 `vite ^8.4.5`、`playwright-core ^1.66.1`（4.0 未新增任何依赖） |
| 存档 | `localStorage` 键 `dino-adventure-save-v1`（仅本地，不跨设备）；4.0 新增 `levels.genesis`、`companions`、`endingSeen`，`run.levelId` 可为 `genesis`；3.0 老档启动自动补齐伙伴与终章记录 |
| 构建产物 | `dist/index.html` 29.49 kB、`dist/assets/index-xqkuyo1d.css` 61.56 kB、`dist/assets/index-ClgPbUPb.js` 384.08 kB（4.0 构建值） |
| 部署 | `.github/workflows/deploy-pages.yml`：push `main` 或手动触发 → `npm ci` + `npm run build` → GitHub Pages。**推送 `main` = 自动发布** |
| 许可证 | 尚未添加 `LICENSE`（README 已注明） |

---

## 2. 当前游戏基线（4.0，改动前必须保护）

- **五大世界全部可玩**（`Progression.js` `WORLDS` 5 项 / `Levels.js` 5 关）：

  | 世界 | 关卡名 | 状态 | 头目 | 关键机制 |
  | --- | --- | --- | --- | --- |
  | WORLD 01 VERDANTIA 远古翡翠森林 | 微光森林（宽 7300） | ready | 遗迹守卫·苔藓巨像 18 | 深坑 / 尖刺 / 滚刺球 / 隐藏宝箱 |
  | WORLD 02 GLACIERA 永冻冰川 | 冰雪洞穴（宽 5240） | ready | 冰霜巨兽 24 | 冰面惯性 / 冰柱 / 可融冰块 / 冰晶钥匙 |
  | WORLD 03 IGNISIA 烈焰火山 | 远古火山（宽 6200） | ready | 熔岩巨龙 34 | 熔岩池 / 地脉喷口 / 落石 / 熔岩巨石 |
  | WORLD 04 AETHERIA 苍穹之境 | 苍穹之境（宽 6400） | ready | 苍穹巨鹏 36 | 浮空岛 / 裂谷 / 移动云台 / 上升气流 / 风之羽×3 / 风灵 / 雷云 / 落雷 / 旋风 |
  | WORLD 05 GENESIS SANCTUARY 生命源境 | 生命源境（宽 5600） | **ready（4.0 终章）** | 归寂之影 · EON 40（双阶段） | 残响之灵 ×7 / 侵蚀领域 / 归寂屏障 / 新生之门 / 伙伴同行 / 结局「归寂回响」 |

- **终章「生命源境」**（`GenesisLevel.js`）：3 区域 寂静回廊（0–1900）/ 回响之径（1900–3900）/ 源核之心（3900–5600）；17 块悬空根须台（竞技场高台 4040 / 4300 / 4560）；8 颗星星果实；93 金币；隐藏宝箱 2660,316；检查点 110 / 1880 / 3840 / 5150；10 个敌人（`slime_g1/g2` hp 3、`echo_1..3` hp 3、`echo_4..7` hp 4、Boss `eon`）；归寂屏障 x4870 宽 30；新生之门 x5450 宽 132 / 触发 5496；`bossTriggerX 3900`；`parTime 360`、`clearBonus 180`、`music:'genesis'`。
- **归寂之影 EON**（`variant:'eon'`，124×100，40 HP，场地 x∈[4000,4700]）：一阶段 `slam → burst → strike → field`；二阶段（hp ≤ 20）`slam → burst → strike → burst → field → strike`；前摇 0.40–0.56s（二阶段更短）、硬直为反击窗口；事件 `telegraph:<atk> / dive / slam / burst / field / strike / crash`；击败后屏障与门开启、生命 +1、图鉴 `boss_eon`、toast「归寂之影散去了！归寂屏障消散，向右穿过新生之门！」。
- **侵蚀领域**：`warn` 0.72s → `active` 0.9s（侵蚀柱宽 68、伤害区高 68、单根单次命中、飘字「侵蚀！」）→ `done`；同屏上限 12；高台可完全规避。
- **伙伴同行**（`Companions.js`）：苔苔 MOSS（生命之叶 / 24s / 回 1 血）、霜霜 FROST（霜晶庇护 / 20s / 1.2s 护盾）、焰焰 EMBER（余烬援护 / 10s / 追踪余烬弹 1 伤害）、云云 AERI（风之托举 / 常驻 / 三段跳）；前三位仅在终章出战自动触发；首次通关对应世界加入（森林 / 冰洞 / 火山 / 天空）；3.0 老档由 `_syncCompanions()` 自动补齐。
- **结局画面「归寂回响」**：终章结算 520ms 后覆盖呈现（`#overlay-ending`，`data-screen="ending"`）；标题「爱，是生命最伟大的进化」；四伙伴芯片；两段独白；「重游终章 REPLAY」/「回到首页 HOME」；关闭（含 `Esc`）写 `endingSeen:true`；结局音乐 `ending()`。
- **3.0 基线保留**：苍穹之境 AETHERIA（`SkyLevel.js`）、苍穹巨鹏、34 秒开场动画（`Cinematic.js`，`openingSeen`）、四力共鸣（`RESONANCES` 4 项 `getResonanceState`）、五阶谱系（03 少年 ready；04 / 05 planned）、故事面板（`storySeen`）、世界地图 / 关卡选择 / 进化 / 收藏四页 + 4.0 新增「伙伴」页签。
- **成长与进化**：EVOLUTIONS 3 阶（幼龙豆豆 → 翼影龙 120 → 霜焰龙 300）、UPGRADES 3 项、SKILLS 5 项；`ENEMY_CODEX` **13 条**（4.0 新增 `echo` 残响之灵、`boss_eon` 归寂之影 EON）、`BADGES` **11 枚**（4.0 新增 `all_companions` 伙伴同行、`genesis_clear` 归寂回响）。
- **结算与解锁链**：森林 → 冰洞（苔苔加入）→ 火山（霜霜加入）→ 天空（焰焰加入）→ **终章（云云加入；徽章「伙伴同行」，解锁文案「四章通关…终章『生命源境』已开启」，「继续冒险」进入终章）** → 终章通关「五章通关…生命完成了最伟大的进化」，无「继续冒险」，随后呈现结局。
- **保留的 2.0–3.0 基线**：手机横屏 / 视口兜底、打击感（尾击弧光 + 冲击波 + 卡肉、冲刺冲撞、吐息三档）、5 种天空音效 + 第 4 套旋律 `sky`；4.0 新增 10 个音效与终章旋律 `genesis`、结局音乐 `ending`。
- **测试基线**：`tests/smoke.mjs` 364 项 = 1(25) 2(41) 3(9) 4(11) 5(20) 6(20) 7(7) 8(14) 8b(31) 8c(31) 8d(60) 8e(24) 8f(36) **8g(31)** 9(4)。
- **调试接口**：`window.__DINO__.debug` 新增 `companionTick / setCompanionTimer / erosionTick`；`snapshot()` 新增 `companions / companionTimer / companionBolts / companionOwned / maxJumps / erosions / eonEvents / endingSeen / zoneIndex / zoneName / lastResult / wallet`。

> 详细玩法、操作与部署说明以 `README.md` 为准；世界观以 `WORLD_BIBLE.md` 为准；玩法设计以 `GAME_DESIGN_DOCUMENT.md` 为准；终章与伙伴专项设计以 `docs/4.0/GAME_DESIGN.md` 为准。

---

## 3. 4.0 路线图状态（EON · 归寂回响）

| 阶段 | 内容 | 状态 | 证据 / 备注 |
| --- | --- | --- | --- |
| PHASE 0 | 审查 3.0 现状 + 备份 + 受保护目录 | **已完成** | 以 `1a44078` 为基线；`docs/2.0/`、`docs/ai_team/` 未修改、未暂存；`docs/4.0/PROJECT_AUDIT.md` |
| PHASE 1 | 设计研究（终章方向选择、伙伴原则、Boss 读招、结局表达） | **已完成** | `docs/4.0/DESIGN_RESEARCH.md` |
| PHASE 2 | 终章关卡 `GenesisLevel.js` + 残响之灵 + 归寂之影 EON + 侵蚀领域 | **已完成** | 3 区域 5600 宽；10 敌人；EON 40 HP 双阶段；`Game._updateEonFields`、`Enemy._updateEonBoss` |
| PHASE 3 | 伙伴同行系统（数据 / 跟随绘制 / 自动助力 / 三段跳） | **已完成** | `Companions.js`、`Game._updateCompanions`、`Dinosaur` 三段跳、`_syncCompanions` 老档兼容 |
| PHASE 4 | 界面：首页终章通栏入口、伙伴页签、关卡卡、故事面板、帮助、终章结算与结局画面 | **已完成** | `GameUI.js` / `index.html` / `style.css`；`showEnding / hideEnding`；手机横屏紧凑排版 |
| PHASE 5 | 音频：终章旋律 + EON / 残响 / 伙伴 / 结局音效 | **已完成** | `AudioSystem.js`：`GENESIS_MELODY / GENESIS_BASS`、`echoShot / eonWake / eonBurst / eonField / eonSlam / eonStrike / companionHeal / companionShield / companionBolt / ending` |
| PHASE 6 | 文档同步：`WORLD_BIBLE.md`、`GAME_DESIGN_DOCUMENT.md`、`README.md`、`CHANGELOG.md`、`PROJECT_STATUS.md`、`docs/4.0/*` | **已完成** | 见 §9 文档索引 |
| PHASE 7 | 测试（新增 8g 31 项 + 旧断言口径更新 + 去抖动） | **已完成** | 本地 364/364 连续两轮全绿；`docs/4.0/QA_REPORT.md` |
| PHASE 8 | 提交 / 推送 / Actions / 线上全量回归 | **已完成** | 功能提交 `7492e7e`；Actions run `51521003652`；线上 364/364；`docs/4.0/DELIVERY_REPORT.md` |

---

## 4. 单一事实源与文档体系

- 世界观：`WORLD_BIBLE.md`（4.0 正典：§4.5 终章可玩、§6.1 / §6.2 / §6.4 伙伴、§7.6 终章章节、§8.1 结局「归寂回响」、§10 术语、§12 变更记录）。
- 玩法设计：`GAME_DESIGN_DOCUMENT.md`（4.0：五关数据总览、§5.1 伙伴同行、§8.3 归寂之影 EON、§10 徽章 11 枚、§11.1 结局画面、§15 测试策略）。
- 4.0 阶段报告：`docs/4.0/`（`PROJECT_AUDIT.md`、`DESIGN_RESEARCH.md`、`ART_DIRECTION.md`、`GAME_DESIGN.md`、`TECHNICAL_PLAN.md`、`QA_REPORT.md`、`DELIVERY_REPORT.md`）。
- 历史：`docs/3.0/`、`docs/2.1/`、`docs/2.2/` 保留原样；2.0 审查与组织文档 `docs/2.0/`、`docs/ai_team/` 在本轮保持**不修改、不暂存**。
- 改动规则：结论写入代码与测试，再同步文档；数值以 `src/game/config.js`、`Progression.js`、`Companions.js`、`levels/*.js` 为准。

---

## 5. 待决策事项（需用户确认）

| 编号 | 议题 | 现状与建议 | 影响 |
| --- | --- | --- | --- |
| D-014 | 终章 GENESIS SANCTUARY 开发范围 | **已交付（4.0）**：终章成为第五关（寂静回廊 / 回响之径 / 源核之心 + 归寂之影 EON + 伙伴同行 + 结局「归寂回响」）；建议下一轮聚焦终章手感 / 难度曲线的人工试玩微调 | 后续打磨方向 |
| D-015 | 谱系 Stage 04 ADULT / Stage 05 LEGENDARY | 目前标「后续版本」；建议保留 Stage 03 为当前可玩上限，ADULT 作为外观/形态扩展而非数值放大 | 美术工作量、存档 `evo` 上限 |
| D-016 | 关卡类型扩展（隐藏 / Boss Challenge / Time Trial / Collection Challenge / Secret Exploration） | 仅建立架构（`Levels.js` 支持 `special` / `parTime` 等），未新增独立入口 | 模式入口、UI、测试量 |
| D-017 | 真机验收 | 仍未在真实 Android / iOS 设备人工实测（含开场动画性能、终章结局画面手机横屏排版、触控三段跳） | 移动端上线信心 |
| D-018 | 是否补充 `LICENSE` | 仓库公开但无许可证；需仓库所有者决定 | 开源合规 |
| D-019 | 是否增加 CI 自动测试 job | 当前 Actions 仅构建 + 部署；测试在本机 Edge 执行 | 回归保障 vs 部署时长 |
| D-020 | 线上回归与本机网络 | 本机访问 `github.com` / `github.io` 间歇 TLS 重置，推送与线上测试需代理/重试 | 发布效率 |

---

## 6. 已知风险与限制

1. **终章难度曲线未经真人试玩**：EON 40 HP、四招 + 二阶段 + 侵蚀领域，目标是 40–80 秒击破、整章 4–7 分钟；自动化测试验证了招式事件、命中判定、时序与结算流程，但手残 / 高手两类玩家的实际体感仍需人工试玩后再微调前摇、硬直与伙伴冷却。
2. **真机未验证**：手机端（开场动画、天空气流/滑翔触控、终章与结局画面）仅在 Chromium 移动模拟 + 触控 / 旋转事件下验证；真实 iOS Safari / Android Chrome 未实测。
3. **浏览器覆盖有限**：自动化只在本机 Microsoft Edge（Chromium）执行；Firefox / Safari 未验证。
4. **本机网络不稳**：热点网络下 `github.com` / `github.io` 易超时或重置；push 需 `http.version=HTTP/1.1` 经代理重试，线上回归需 `DINO_PROXY`。
5. **推送即发布**：任何 push 到 `main`（含文档）都会触发 Pages 重建与部署。
6. **测试报告不入库**：`tests/screenshots/` 被 gitignore；归档截图在 `docs/screenshots/4.0/`（8 张，另有 3.0 的 19 张、2.2 的 15 张、2.1 的 21 张）；`report.json` 仅本地。
7. **性能无量化基线**：未记录帧耗时 P95 / 长帧；4.0 新增内容全为程序绘制与 Web Audio 合成，无新增外部资源，但未在真机量化。
8. **存档仅本地**：清站点数据即丢档；无云同步；4.0 新字段已做清洗与兼容（`levels.genesis`、`companions` 仅合法 id、`endingSeen`），老档依赖 `_syncCompanions()` 补齐。
9. **真实 rAF 观察类断言的稳定性**：Boss 招式循环、落石 / 侵蚀领域前摇、伙伴助力等依赖真实帧循环的断言可能受机器负载影响；4.0 已用测试脚本注入的页面内 16ms 采样器（`window.__bossSampler`、`window.__rockSampler`、`window.__tealTimer`）与确定性 `erosionTick / companionTick` 降低抖动（第 2、3、6、8 轮共暴露 4 项旧用例的时序抖动并已修正；落石用例同时移到清理余烬火灵之后），后续改 Boss 前摇 / 循环 / 坐标时需同步维护 8e / 8f / 8g。
10. **终章机制平衡**：残响弹 205 px/s、侵蚀柱宽 68 / 持续 0.9s、EON 40 HP 等数值未经大规模试玩调优。

---

## 7. 下一步建议（仅建议，未开始）

1. 人工试玩 4.0 终章与结局（桌面 + 真机横屏），收集难度与手感反馈；必要时微调 EON 前摇 / 硬直、侵蚀领域预警时长与伙伴冷却（D-014 后续）。
2. 若继续扩充玩法：补隐藏关卡 / Time Trial 等关卡类型入口（D-016），复用 `Levels.js` 注册表与结算分档。
3. 真机验收（D-017）：在 Android Chrome 与 iOS Safari 上实测开场动画、苍穹之境、终章 EON 战、结局画面与三段跳触控。
4. 工程侧可选：`LICENSE`（D-018）、CI 自动测试 job（D-019）、性能埋点（帧耗时 P95、长帧）基线。
5. 继续保护既有资产：每次改动保持 `smoke.mjs` 364 项全绿并新增对应断言；受保护文档（`docs/2.0/`、`docs/ai_team/`）未经批准不修改。

---

## 8. 最近决策与变更记录

| 日期 | 事项 | 结果 | 状态 |
| --- | --- | --- | --- |
| 2026-12-24 | **4.0 EON 归寂回响**：终章「生命源境」+ 归寂之影 EON + 伙伴同行 + 结局「归寂回响」 | 新增 `GenesisLevel.js`、`Companions.js`；`Enemy.js / Game.js / Dinosaur.js / Renderer.js / AudioSystem.js / Progression.js / SaveSystem.js / GameUI.js / index.html / style.css` 扩展；`WORLD_BIBLE.md`、`GAME_DESIGN_DOCUMENT.md`、`README.md`、`PROJECT_STATUS.md` 更新；新增 `docs/4.0/`（7 份）与 `docs/screenshots/4.0/`；`smoke.mjs` 332 → **364 项**（新增 8g 31 项，8d/8f 口径更新，并去抖动火山 Boss 前摇采样与失败金币断言）；本地 364/364 连续两轮；功能提交 `7492e7e`；Actions run `51521003652` success；公网线上 364/364，哈希与本地一致 | 已上线（详见 `docs/4.0/DELIVERY_REPORT.md`） |
| 2026-12-23 | 3.0 PRIMORDIA 初生纪元：天空世界 AETHERIA + 开场动画 + 世界观手册 + 四力共鸣 + 终章预留 | 新增 `SkyLevel.js`、`Cinematic.js`；新增 `WORLD_BIBLE.md`、`GAME_DESIGN_DOCUMENT.md`、`docs/3.0/`、`docs/screenshots/3.0/`；`smoke.mjs` 291 → 332 项；本地 332/332 连续两轮；公网线上 332/332；功能提交 `fad3ec7`；Actions run `51348586023` success | 已上线（详见 `docs/3.0/DELIVERY_REPORT.md`） |
| 2026-12-23 | 2.2 远古火山 + 熔岩巨龙 + 打击感 | 提交 `839a6e4`（功能）/ `2507934`（文档与夹具）；291/291；线上 291/291 | 已上线 |
| 2026-12-23 | 2.1 连续冒险与恐龙进化 | 提交 `8b406e5`；四世界（两可玩）、成长、三阶进化、冒险手册 | 已上线 |
| 2026-12-23 | 2.0 第一阶段手机横屏 / 视口修复 | 提交 `d827e79`、`b55b998`；182/182 | 已上线 |
| 2026-12-22 | v0.1.1 发布 | 启用 GitHub Pages，公网可玩 | 已上线 |

---

## 9. 文档索引

- 产品 / 玩法 / 部署 / 测试：`README.md`、`CHANGELOG.md`
- 世界观：`WORLD_BIBLE.md`
- 玩法设计：`GAME_DESIGN_DOCUMENT.md`
- 当前状态：本文件（`PROJECT_STATUS.md`）
- 4.0 阶段报告：`docs/4.0/PROJECT_AUDIT.md`、`DESIGN_RESEARCH.md`、`ART_DIRECTION.md`、`GAME_DESIGN.md`、`TECHNICAL_PLAN.md`、`QA_REPORT.md`、`DELIVERY_REPORT.md`
- 历史阶段报告：`docs/3.0/`、`docs/2.1/`、`docs/2.2/`
- 归档截图：`docs/screenshots/4.0/`（8 张）、`docs/screenshots/3.0/`（19 张）、`docs/screenshots/2.2/`（15 张）、`docs/screenshots/2.1/`（21 张）
- 最近测试证据：`tests/screenshots/report.json`（本地生成，已 gitignore）
- 源码入口：`src/main.js` → `src/game/Game.js`；关卡：`src/game/levels/`；终章：`src/game/levels/GenesisLevel.js`；伙伴：`src/game/Companions.js`；开场动画：`src/game/Cinematic.js`；测试：`tests/smoke.mjs`

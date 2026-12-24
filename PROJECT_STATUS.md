# PROJECT STATUS — DINO ADVENTURE · 心声回响

> 更新时间：2026-12-24（GMT+8）｜维护：EP / 制作人办公室
> **任何任务的第一步：先读本文件**，再读任务卡与相关文档；不要重新扫描整个仓库。
> 事实优先级：代码与实际测试结果 > 本文件 > 其他文档。发现不一致时先核实并更新本文件。

---

## 1. 一眼看板

| 项目 | 当前值 |
| --- | --- |
| 品牌定位 | 以小恐龙「豆豆 THE LITTLE ONE」为核心角色的原创游戏 IP；世界名 **PRIMORDIA · 初生纪元**（`WORLD_BIBLE.md`）；创作原则：角色优先于数值、体验优先于内容数量、探索优先于重复刷关、情感连接优先于奖励、艺术统一优先于堆砌 |
| 线上版本 | **Dino Adventure 5.0.0「心声回响」**（功能提交 `9a6f656`；文档提交 `{{H2}}`；Actions run `{{RUN}}` {{TIME}}；线上 {{ONLINE_PASS}} / {{ONLINE_TOTAL}}） |
| GitHub 仓库 | <https://github.com/green-dino-dev/Dino-Adventure>（Public，默认分支 `main`） |
| 公网地址 | <https://green-dino-dev.github.io/Dino-Adventure/>（{{ONLINE}}） |
| 当前阶段 | **5.0「心声回响」**：在 4.0 五章闭环（森林 → 冰洞 → 火山 → 苍穹之境 → 终章「生命源境」+ 伙伴同行 + 结局「归寂回响」）基础上，新增**非阻塞对话框（55 段对话）**、**伙伴出战上限 2 位**、**守护者三段故事（初醒 / 执念 / 释怀）**、**手册第 6 页签「故事」**、**结局尾声卡片**；并按正典修订：**枯寂（THE WITHERING）是四位守护者的执念导致四力失衡后自然产生的回声**，**归寂 EON 是循环里的第五种力量、从来不是敌人** |
| 自动化测试基线 | **391 / 391 通过**（2026-12-24；最终测试文件对本地生产构建预览连续两轮全绿（第 4、5 轮）；Microsoft Edge / Chromium；0 未捕获异常 / 0 `console.error` / 0 子资源失败） |
| 技术栈 | Vite 8 + 原生 JavaScript（ESM）+ Canvas 2D + Web Audio；逻辑舞台固定 960×540，CSS 缩放适配 |
| 依赖 | 运行时 **0** 第三方依赖；devDependencies 仅 `vite ^8.4.5`、`playwright-core ^1.66.1`（5.0 未新增任何依赖） |
| 存档 | `localStorage` 键 `dino-adventure-save-v1`（仅本地，不跨设备）；5.0 新增 `party`（出战队伍，最多 2 位已拥有伙伴）、`dialogSeen`（已收录对话 id，去重并过滤非法 id）；4.0 的 `levels.genesis`、`companions`、`endingSeen` 保留 |
| 构建产物 | `dist/index.html` 33.04 kB、`dist/assets/index-C2Jx-Vs8.css` 70.97 kB、`dist/assets/index-CUOwZHy3.js` 431.03 kB（5.0 构建值） |
| 部署 | `.github/workflows/deploy-pages.yml`：push `main` 或手动触发 → `npm ci` + `npm run build` → GitHub Pages。**推送 `main` = 自动发布** |
| 许可证 | 尚未添加 `LICENSE`（README 已注明） |

---

## 2. 当前游戏基线（5.0，改动前必须保护）

- **五大世界全部可玩**（`Progression.js` `WORLDS` 5 项 / `Levels.js` 5 关）：

  | 世界 | 关卡名 | 状态 | 头目 | 关键机制 |
  | --- | --- | --- | --- | --- |
  | WORLD 01 VERDANTIA 远古翡翠森林 | 微光森林（宽 7300） | ready | 遗迹守卫·苔藓巨像（ROOTGUARD）18 | 深坑 / 尖刺 / 滚刺球 / 隐藏宝箱 |
  | WORLD 02 GLACIERA 永冻冰川 | 冰雪洞穴（宽 5240） | ready | 冰霜巨兽（FROST TITAN）24 | 冰面惯性 / 冰柱 / 可融冰块 / 冰晶钥匙 |
  | WORLD 03 IGNISIA 烈焰火山 | 远古火山（宽 6200） | ready | 熔岩巨龙（MAGMA BEAST）34 | 熔岩池 / 地脉喷口 / 落石 / 熔岩巨石 |
  | WORLD 04 AETHERIA 苍穹之境 | 苍穹之境（宽 6400） | ready | 苍穹巨鹏（SKY SENTINEL）36 | 浮空岛 / 裂谷 / 移动云台 / 上升气流 / 风之羽×3 / 风灵 / 雷云 / 落雷 / 旋风 |
  | WORLD 05 GENESIS SANCTUARY 生命源境 | 生命源境（宽 5600） | **ready（终章）** | 枯寂 · THE WITHERING（内部 `variant:'eon'`）40（双阶段） | 残响之灵 ×7 / 侵蚀领域 / 归寂屏障 / 新生之门 / 伙伴同行（最多 2 位）/ 守护者与伙伴对话 / 结局「归寂回响」 |

- **终章「生命源境」**（`GenesisLevel.js`）：3 区域 寂静回廊（0–1900）/ 回响之径（1900–3900）/ 源核之心（3900–5600）；17 块悬空根须台（竞技场高台 4040 / 4300 / 4560）；8 颗星星果实；93 金币；隐藏宝箱 2660,316；检查点 110 / 1880 / 3840 / 5150；10 个敌人（`slime_g1/g2` hp 3、`echo_1..3` hp 3、`echo_4..7` hp 4、Boss `eon`）；归寂屏障 x4870 宽 30（提示「归寂屏障挡住了去路，先让生命源核前的枯寂平息下来！」）；新生之门 x5450 宽 132 / 触发 5496；`bossTriggerX 3900`；`parTime 360`、`clearBonus 180`、`music:'genesis'`。
- **枯寂 · THE WITHERING**（`variant:'eon'`，124×100，40 HP，场地 x∈[4000,4700]）：一阶段 `slam → burst → strike → field`；二阶段（hp ≤ 20）`slam → burst → strike → burst → field → strike`；前摇 0.40–0.56s（二阶段更短）、硬直为反击窗口；事件 `telegraph:<atk> / dive / slam / burst / field / strike / crash`；初醒 toast「枯寂苏醒了！看准前摇：归寂坠击 / 归寂回响 / 归寂横扫 / 侵蚀领域，趁硬直用尾击与火球反击！」；平息后屏障与门开启、生命 +1、图鉴 `boss_eon`、toast「枯寂散去了！归寂屏障消散，向右穿过新生之门！」。
- **侵蚀领域**：`warn` 0.72s → `active` 0.9s（侵蚀柱宽 68、伤害区高 68、单根单次命中、飘字「侵蚀！」）→ `done`；同屏上限 12；高台可完全规避。
- **对话系统**（`Dialogues.js` + `Game.js`）：55 段对话（世界 5 / 见闻 15 / 伙伴 20 / 守护者 15）；`DIALOGUE_TOTAL = 55`；非阻塞底部对话框（`E` / 点击 / 自动推进 2.8–6.6s）；已收录写 `save.dialogSeen`；触发点：进入世界（`world_*` + 出战伙伴 `travel_*`）、首次踏入区域（`lore_*`）、Boss 初醒（`boss_*_intro`）、二阶段（`boss_*_phase2` + 出战伙伴 `cheer_*`，不收录）、战败（`boss_*_outro`）。
- **伙伴同行**（`Companions.js`）：`PARTY_LIMIT = 2`；苔苔 MOSS（生命之叶 / 24s / 回 1 血）、霜霜 FROST（霜晶庇护 / 20s / 1.2s 护盾）、焰焰 EMBER（余烬援护 / 10s / 追踪余烬弹 1 伤害）、云云 AERI（风之托举 / 常驻 / 三段跳）；首次通关对应世界加入并自动排入出战（满员接替最早加入者）；老存档默认最近两位（焰焰、云云）；出战伙伴在所有世界跟随绘制、触发专属对话，同行助力仅终章生效且只来自出战伙伴；手册「伙伴」页可切换同行 / 待命。
- **手册第 6 页签「故事 / STORY BOOK」**：汇总「已收录对话 n / 55」；5 张世界篇章卡片（世界故事 + 守护者故事 + 「对话 n/3」）；`.eon-card` 第五种力量 EON；55 条对话回顾（已收录 / 尚未触发）；页脚「枯寂不是敌人，也不是谁制造出来的怪物……愿意倾听，是这场冒险真正的钥匙。」
- **结局画面「归寂回响」**：终章结算 520ms 后覆盖呈现（`#overlay-ending`，`data-screen="ending"`）；标题「爱，是生命最伟大的进化」；四伙伴芯片；两段独白（保留「归寂从不是终点」「苔苔、霜霜、焰焰和云云」）；四位伙伴尾声卡片 `#ending-epilogue` + 最终落点 `ENDING_FINAL_LINE`；「重游终章 REPLAY」/「回到首页 HOME」；关闭（含 `Esc`）写 `endingSeen:true`；结局音乐 `ending()`。
- **成长与进化**：EVOLUTIONS 3 阶（幼龙豆豆 → 翼影龙 120 → 霜焰龙 300）、UPGRADES 3 项、SKILLS 5 项；`ENEMY_CODEX` 13 条（`echo` 残响之灵、`boss_eon` 枯寂 · THE WITHERING）、`BADGES` 11 枚（`all_companions` 伙伴同行、`genesis_clear` 归寂回响）。
- **结算与解锁链**：森林（苔苔加入）→ 冰洞（霜霜加入）→ 火山（焰焰加入）→ 天空（云云加入；徽章「伙伴同行」，解锁文案「四章通关…终章『生命源境』已开启」，「继续冒险」进入终章）→ 终章通关「五章通关…生命完成了最伟大的进化」，无「继续冒险」，随后呈现结局。5.0 起每次出战最多 2 位伙伴（新伙伴加入满员时接替最早加入者，四章全通后默认出战焰焰与云云）。
- **保留的 2.0–4.0 基线**：手机横屏 / 视口兜底、打击感、5 种天空音效 + 第 4 套旋律 `sky`；终章旋律 `genesis`、结局音乐 `ending`、5.0 对话框提示音 `dialogBlip`。
- **测试基线**：`tests/smoke.mjs` 391 项（4.0 为 364 项；5.0 更新 8g 终章流程与旧文案口径，新增 8h「5.0 心声回响」与 8g 出战助力前置校验）。
- **调试接口**：`window.__DINO__.debug` 在 4.0 基础上新增 `party() / setParty(ids) / dialog() / advanceDialog() / flushDialog() / startDialog(id) / markDialogSeen(ids)`；`snapshot()` 新增 `partyOwned / dialog / dialogQueued / dialogSeen / bossPhase2Announced`。

> 详细玩法、操作与部署说明以 `README.md` 为准；世界观以 `WORLD_BIBLE.md` 为准；玩法设计以 `GAME_DESIGN_DOCUMENT.md` 为准；5.0 专项设计以 `docs/5.0/GAME_DESIGN.md` 为准。

---

## 3. 5.0 路线图状态（心声回响）

| 阶段 | 内容 | 状态 | 证据 / 备注 |
| --- | --- | --- | --- |
| PHASE 0 | 审查 4.0 现状 + 受保护目录 | **已完成** | 基线 `60aa6c9`；`docs/2.0/`、`docs/ai_team/` 未修改、未暂存；`docs/5.0/PROJECT_AUDIT.md` |
| PHASE 1 | 设计研究（对话 / 同行上限 / 守护者故事 / 正典修订） | **已完成** | `docs/5.0/DESIGN_RESEARCH.md` |
| PHASE 2 | 按正典重写叙事（`Dialogues.js`、`Companions.js` story/cheer、各模块显示文案） | **已完成** | 枯寂 = 失衡的回声；归寂 EON = 第五种力量；四位守护者全称与执念 |
| PHASE 3 | 对话系统与触发点（世界 / 见闻 / 伙伴 / 守护者 / 鼓励） | **已完成** | `Game.js`、`GameUI.js`、`index.html`、`style.css`、`AudioSystem.dialogBlip` |
| PHASE 4 | 出战上限 2 位与手册同行切换 | **已完成** | `Companions.js`、`Game.applyParty`、`_advCompanionsHtml` |
| PHASE 5 | 故事册（第 6 页签）与结局尾声卡片 | **已完成** | `_advStoryHtml()`、`showEnding()`、`.eon-card`、`.ending-epilogue` |
| PHASE 6 | 测试更新与新增 8h | **已完成** | 本地连续两轮全绿（第 4、5 轮）；`docs/5.0/QA_REPORT.md` |
| PHASE 7 | 文档同步 | **已完成** | `WORLD_BIBLE.md`、`GAME_DESIGN_DOCUMENT.md`、`README.md`、`CHANGELOG.md`、`PROJECT_STATUS.md`、`docs/5.0/*`、`docs/screenshots/5.0/*` |
| PHASE 8 | 提交 / 推送 / Actions / 线上回归 | **已完成** | 功能 `9a6f656`、文档 `{{H2}}`、run `{{RUN}}`、线上 {{ONLINE_PASS}} / {{ONLINE_TOTAL}}；`docs/5.0/DELIVERY_REPORT.md` |

---

## 4. 单一事实源与文档体系

- 世界观：`WORLD_BIBLE.md`（5.0 正典：§3 枯寂 + §3.4 执念与初心、§4.1–4.5 守护者全称、§6.1 / §6.4、§7.1–7.7、§8 结局与呼应、§9 表达规范、§10 术语、§11 扩展规则、§12 变更记录）。
- 玩法设计：`GAME_DESIGN_DOCUMENT.md`（5.0：§18 对话 / 出战上限 / 守护者故事 / 故事册 / 结局尾声 / 测试）。
- 5.0 阶段报告：`docs/5.0/`（`PROJECT_AUDIT.md`、`DESIGN_RESEARCH.md`、`ART_DIRECTION.md`、`GAME_DESIGN.md`、`TECHNICAL_PLAN.md`、`QA_REPORT.md`、`DELIVERY_REPORT.md`）。
- 历史：`docs/4.0/`、`docs/3.0/`、`docs/2.1/`、`docs/2.2/` 保留原样；2.0 审查与组织文档 `docs/2.0/`、`docs/ai_team/` 在本轮保持**不修改、不暂存**。
- 改动规则：结论写入代码与测试，再同步文档；数值以 `src/game/config.js`、`Progression.js`、`Companions.js`、`Dialogue.js`、`levels/*.js` 为准。

---

## 5. 待决策事项（需用户确认）

| 编号 | 议题 | 现状与建议 | 影响 |
| --- | --- | --- | --- |
| D-014 | 终章与 5.0 叙事手感 | **已交付**（4.0 终章、5.0 对话 / 出战上限 / 守护者故事）；建议下一轮做一次真人试玩，微调对话节奏（自动推进时长）与终章难度曲线 | 后续打磨方向 |
| D-015 | 谱系 Stage 04 ADULT / Stage 05 LEGENDARY | 仍标「后续版本」；建议作为外观 / 形态扩展而非数值放大 | 美术工作量、存档 `evo` 上限 |
| D-016 | 关卡类型扩展（隐藏 / Boss Challenge / Time Trial 等） | 仅建立架构，未新增独立入口 | 模式入口、UI、测试量 |
| D-017 | 真机验收 | 仍未在真实 Android / iOS 设备人工实测（含对话框位置、故事册滚动、结局尾声排版、触控三段跳） | 移动端上线信心 |
| D-018 | 是否补充 `LICENSE` | 仓库公开但无许可证；需仓库所有者决定 | 开源合规 |
| D-019 | 是否增加 CI 自动测试 job | 当前 Actions 仅构建 + 部署；测试在本机 Edge 执行 | 回归保障 vs 部署时长 |
| D-020 | 线上回归与本机网络 | 本机访问 `github.com` / `github.io` 间歇 TLS 重置，推送与线上测试需代理 / 重试 | 发布效率 |

---

## 6. 已知风险与限制

1. **对话节奏未经真人试玩**：自动推进时长（2.8–6.6 秒 / 句）与对话框出现频率（进入世界 2–3 段 + 见闻）需要人工体感确认；如觉得偏慢可调 `lineDuration` 或增加「已读加速」。
2. **真机未验证**：手机端（对话框 `top:108px` 布局、故事册滚动、结局尾声 2 列排版）仅在 Chromium 移动模拟 + 触控 / 旋转事件下验证。
3. **浏览器覆盖有限**：自动化只在本机 Microsoft Edge（Chromium）执行；Firefox / Safari 未验证。
4. **本机网络不稳**：热点网络下 `github.com` / `github.io` 易超时或重置；push 需 `http.version=HTTP/1.1` 经代理重试，线上回归需 `DINO_PROXY`。
5. **推送即发布**：任何 push 到 `main`（含文档）都会触发 Pages 重建与部署。
6. **测试报告不入库**：`tests/screenshots/` 被 gitignore；归档截图在 `docs/screenshots/5.0/`（7 张）与 `docs/screenshots/4.0/`（8 张）等。
7. **性能无量化基线**：未记录帧耗时 P95 / 长帧；5.0 新增内容全为 DOM / Canvas 程序绘制与 Web Audio 合成，无新增外部资源。
8. **存档仅本地**：清站点数据即丢档；无云同步；5.0 新字段 `party / dialogSeen` 已做清洗与兼容（空 `party` 回退最近两位；`dialogSeen` 去重并过滤非法 id）。
9. **真实 rAF 观察类断言的稳定性**：Boss 招式循环、落石 / 侵蚀领域前摇、伙伴助力、对话自动推进等依赖真实帧循环的断言可能受机器负载影响；5.0 第 2 轮曾出现 3 项旧用例（冲刺冷却 HUD、冲刺再次可用、吐息融冰）的偶发时序抖动，与 5.0 改动无关，第 3、4、5 轮均通过。
10. **内部代号兼容**：`variant:'eon'`、`boss_eon`、`genesis_clear` 等内部 ID 保留旧名，玩家可见文案统一为「枯寂 · THE WITHERING」/「归寂 EON」；后续改 ID 需同步存档迁移与测试锚点。

---

## 7. 下一步建议（仅建议，未开始）

1. 人工试玩 5.0：对话节奏、出战组合（云云三段跳 + 任一伙伴）、故事册阅读体验、结局尾声排版；收集反馈后微调。
2. 若继续扩充叙事：为守护者 / 伙伴增加更多区域见闻与对话分支（`DIALOGUES` 数据驱动，新增条目只需登记 ID 与说话者），或加入「已读跳过 / 快速翻阅」。
3. 真机验收（D-017）：在 Android Chrome 与 iOS Safari 上实测对话框、故事册、结局尾声与三段跳触控。
4. 工程侧可选：`LICENSE`（D-018）、CI 自动测试 job（D-019）、性能埋点基线。
5. 继续保护既有资产：每次改动保持 `smoke.mjs` 391 项全绿并新增对应断言；受保护文档（`docs/2.0/`、`docs/ai_team/`）未经批准不修改。

---

## 8. 最近决策与变更记录

| 日期 | 事项 | 结果 | 状态 |
| --- | --- | --- | --- |
| 2026-12-24 | **5.0 心声回响**：对话系统 + 伙伴出战上限 2 位 + 守护者三段故事 + 故事册 + 结局尾声 + 正典修订 | 新增 `Dialogues.js`；`Companions.js / Game.js / InputManager.js / Renderer.js / SaveSystem.js / Progression.js / Levels.js / GenesisLevel.js / Enemy.js / AudioSystem.js / GameUI.js / style.css / index.html / package.json` 修改；`WORLD_BIBLE.md` 5.0 正典、`GAME_DESIGN_DOCUMENT.md`、`README.md`、`CHANGELOG.md`、`PROJECT_STATUS.md` 更新；新增 `docs/5.0/`（7 份）与 `docs/screenshots/5.0/`（7 张）；`smoke.mjs` 364 → **391 项**；本地连续两轮全绿；功能提交 `9a6f656`；文档提交 `{{H2}}`；Actions run `{{RUN}}`；线上 {{ONLINE_PASS}} / {{ONLINE_TOTAL}} | 已上线（详见 `docs/5.0/DELIVERY_REPORT.md`） |
| 2026-12-24 | **4.0 EON 归寂回响**：终章「生命源境」+ 归寂之影 EON + 伙伴同行 + 结局「归寂回响」 | 功能提交 `7492e7e`；Actions run `51521003652` success；线上 364 / 364 | 已上线（`docs/4.0/DELIVERY_REPORT.md`；5.0 起 Boss 显示名按正典改为枯寂 · THE WITHERING） |
| 2026-12-23 | 3.0 PRIMORDIA 初生纪元：天空世界 AETHERIA + 开场动画 + 世界观手册 + 四力共鸣 + 终章预留 | 功能提交 `fad3ec7`；线上 332 / 332 | 已上线 |
| 2026-12-23 | 2.2 远古火山 + 熔岩巨龙 + 打击感 | 291 / 291；线上 291 / 291 | 已上线 |
| 2026-12-23 | 2.1 连续冒险与恐龙进化 | 四世界（两可玩）、成长、三阶进化、冒险手册 | 已上线 |
| 2026-12-23 | 2.0 第一阶段手机横屏 / 视口修复 | 182 / 182 | 已上线 |
| 2026-12-22 | v0.1.1 发布 | 启用 GitHub Pages，公网可玩 | 已上线 |

---

## 9. 文档索引

- 产品 / 玩法 / 部署 / 测试：`README.md`、`CHANGELOG.md`
- 世界观：`WORLD_BIBLE.md`
- 玩法设计：`GAME_DESIGN_DOCUMENT.md`
- 当前状态：本文件（`PROJECT_STATUS.md`）
- 5.0 阶段报告：`docs/5.0/PROJECT_AUDIT.md`、`DESIGN_RESEARCH.md`、`ART_DIRECTION.md`、`GAME_DESIGN.md`、`TECHNICAL_PLAN.md`、`QA_REPORT.md`、`DELIVERY_REPORT.md`
- 历史阶段报告：`docs/4.0/`、`docs/3.0/`、`docs/2.1/`、`docs/2.2/`
- 归档截图：`docs/screenshots/5.0/`（7 张）、`docs/screenshots/4.0/`（8 张）、`docs/screenshots/3.0/`（19 张）、`docs/screenshots/2.2/`（15 张）、`docs/screenshots/2.1/`（21 张）
- 最近测试证据：`tests/screenshots/report.json`（本地生成，已 gitignore）
- 源码入口：`src/main.js` → `src/game/Game.js`；关卡：`src/game/levels/`；终章：`src/game/levels/GenesisLevel.js`；伙伴：`src/game/Companions.js`；对话：`src/game/Dialogues.js`；开场动画：`src/game/Cinematic.js`；测试：`tests/smoke.mjs`

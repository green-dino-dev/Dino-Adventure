# PROJECT STATUS — DINO ADVENTURE · PRIMORDIA 初生纪元

> 更新时间：2026-12-23（GMT+8）｜维护：EP / 制作人办公室
> **任何任务的第一步：先读本文件**，再读任务卡与相关文档；不要重新扫描整个仓库。
> 事实优先级：代码与实际测试结果 > 本文件 > 其他文档。发现不一致时先核实并更新本文件。

---

## 1. 一眼看板

| 项目 | 当前值 |
| --- | --- |
| 品牌定位 | 以小恐龙「豆豆 THE LITTLE ONE」为核心角色的原创游戏 IP；世界名 **PRIMORDIA · 初生纪元**（`WORLD_BIBLE.md`）；创作原则：角色优先于数值、体验优先于内容数量、探索优先于重复刷关、情感连接优先于奖励、艺术统一优先于堆砌 |
| 线上版本 | **Dino Adventure 3.0.0「PRIMORDIA 初生纪元」**（功能提交 `fad3ec7`；Actions run `51348586023` success；线上 332 / 332） |
| GitHub 仓库 | <https://github.com/green-dino-dev/Dino-Adventure>（Public，默认分支 `main`） |
| 公网地址 | <https://green-dino-dev.github.io/Dino-Adventure/> |
| 当前阶段 | **3.0 四大世界闭环完成**：森林 → 冰洞 → 火山 → **苍穹之境 AETHERIA**（云海 / 漂浮群岛 / 苍穹遗迹 + 苍穹巨鹏）+ 34 秒开场动画 + 世界观手册 + 四力共鸣 + 生命源境终章预留；终章 GENESIS SANCTUARY 按授权令**只做设计与架构预留，不强行开发** |
| 自动化测试基线 | **332 / 332 通过**（2026-12-23 21:37 GMT+8；本地生产构建预览连续两轮一致；Microsoft Edge / Chromium；0 未捕获异常 / 0 `console.error` / 0 子资源失败；18 个测试页面） |
| 技术栈 | Vite 8 + 原生 JavaScript（ESM）+ Canvas 2D + Web Audio；逻辑舞台固定 960×540，CSS 缩放适配 |
| 依赖 | 运行时 **0** 第三方依赖；devDependencies 仅 `vite ^8.4.5`、`playwright-core ^1.66.1`（3.0 未新增任何依赖） |
| 存档 | `localStorage` 键 `dino-adventure-save-v1`（仅本地，不跨设备）；3.0 新增 `levels.sky`、`openingSeen`、`run.feathers`，旧档自动兼容 |
| 构建产物 | `dist/index.html` 26.25 kB（gzip 7.18 kB）、`dist/assets/index-CSKNPH-K.css` 55.21 kB（gzip 12.51 kB）、`dist/assets/index-DoKuyXsh.js` 329.37 kB（gzip 97.73 kB）（3.0 构建值） |
| 部署 | `.github/workflows/deploy-pages.yml`：push `main` 或手动触发 → `npm ci` + `npm run build` → GitHub Pages。**推送 `main` = 自动发布** |
| 许可证 | 尚未添加 `LICENSE`（README 已注明） |

---

## 2. 当前游戏基线（3.0，改动前必须保护）

- **四大世界 + 终章预留**（`Progression.js` `WORLDS` 5 项 / `Levels.js` 4 关）：

  | 世界 | 关卡名 | 状态 | 头目 | 关键机制 |
  | --- | --- | --- | --- | --- |
  | WORLD 01 VERDANTIA 远古翡翠森林 | 微光森林（宽 7300） | ready | 遗迹守卫·苔藓巨像 18 | 深坑 / 尖刺 / 滚刺球 / 隐藏宝箱 |
  | WORLD 02 GLACIERA 永冻冰川 | 冰雪洞穴（宽 5240） | ready | 冰霜巨兽 24 | 冰面惯性 / 冰柱 / 可融冰块 / 冰晶钥匙 |
  | WORLD 03 IGNISIA 烈焰火山 | 远古火山（宽 6200） | ready | 熔岩巨龙 34 | 熔岩池 / 地脉喷口 / 落石 / 熔岩巨石 |
  | WORLD 04 AETHERIA 苍穹之境 | 苍穹之境（宽 6400） | ready（3.0 新增） | 苍穹巨鹏 36 | 浮空岛 / 裂谷 / 移动云台 / 上升气流 / 风之羽×3 / 风灵 / 雷云 / 落雷 / 旋风 |
  | WORLD 05 GENESIS SANCTUARY 生命源境 | 终章（·） | **wip（预留）** | — | 仅世界地图节点、关卡卡与解锁文案占位，`run.levelId='genesis'` 安全回退森林 |

- **苍穹之境 AETHERIA**（`SkyLevel.js`）：3 区域 云海（0–1900）/ 漂浮群岛（1900–4100）/ 苍穹遗迹（4100–6400）；6 段浮空岛 + 5 处裂谷（掉入扣 1 血回检查点）；17 固定 + 3 移动云台；4 条上升气流；3 枚风之羽（512,206 / 2470,226 / 3760,210）；8 颗星星果实；宝箱 2705,254；检查点 110 / 1740 / 3500 / 5480；14 个敌人（2 史莱姆 `slime_1/2`、3 蝙蝠 `bat_1..3`、5 风灵 `gale_1..5`、3 雷云 `storm_1..3`）+ Boss 苍穹巨鹏；风暴屏障 x5330；天空圣境之门 x6250（触发 6296）；`BOSS_TRIGGER_X=4470`；`parTime 300`、`clearBonus 120`。
- **苍穹巨鹏 Boss**（`variant:'sky'`，116×86，36 HP，场地 x∈[4520,5150]）：一阶段五招 `dive → plume → gust → bolt → cyclone`；二阶段（hp ≤ 18）`dive → bolt → plume → cyclone → gust → bolt`，前摇/硬直更短、冲锋 425 px/s、羽刃 5→7 发、雷击/旋风追加玩家侧与 Boss 两侧；每招飘字预警与专属音效；击败后风暴屏障解除、圣境之门开启、图鉴 `boss_sky`。
- **开场动画**（`Cinematic.js`，`Game.cinematic = {active,time,duration:34}`）：`menu` 状态叠加层，8 阶段叙事（虚寂 → 源核 → 四力 → 枯寂 → 豆豆诞生 → 成长 → 奔跑 → 标题）；可点击任意处 / 跳过按钮 / `空格` / `Enter` / `Esc` 跳过；跳过或播完都写 `openingSeen:true`；设置「重播开场动画」；手机性能优先，纯 Canvas 程序绘制。
- **四力共鸣**（`RESONANCES` 4 项，`getResonanceState(save)`）：verdant 生命 / glacia 寒冰 / ignis 火焰 / aether 天空，通关对应世界点亮；进化页 4 枚共鸣 chip 与 5 阶谱系（Stage 01 初生 / 02 幼年 / 03 少年 ready；04 成熟 / 05 传奇 planned）。
- **成长与进化**（沿用 2.1–2.2）：EVOLUTIONS 3 阶（幼龙豆豆 → 翼影龙 120 → 霜焰龙 300）、进化仪式动画（`.evo-stage.is-evolving`）、SKILLS 5 项、UPGRADES 3 项；`ENEMY_CODEX` 11 条、`BADGES` 9 枚（新增 `sky_clear` 苍穹征服者、`four_forces` 四力共鸣）。
- **结算与解锁链**：火山 → 天空（`nextUnlocked:true`，解锁文案「新关卡解锁 第四章「苍穹之境」已开放！」）；天空 → 无下一关（「四章通关 · 四力重新相连 · 终章「生命源境」将在后续大型更新开启」）。
- **保留的 2.0–2.2 基线**：手机横屏 / 视口兜底、冰雪洞穴、远古火山、打击感（尾击弧光 + 冲击波 + 卡肉、冲刺冲撞、吐息三档）、故事面板（`storySeen`）、世界地图 / 关卡选择 / 进化 / 收藏四页冒险手册、3.0 新增 5 种天空音效（`windShot` 风刃 / `thunder` 落雷 / `staticCharge` 蓄力电鸣 / `whirlwind` 旋风 / `windRoar` 巨鹏低吼）与第 4 套关卡旋律 `sky`）
- **测试基线**：`tests/smoke.mjs` 332 项 = 1(25) 2(41) 3(9) 4(11) 5(20) 6(20) 7(7) 8(14) 8b(31) 8c(31) 8d(60) 8e(24) **8f(35)** 9(4)。

> 详细玩法、操作与部署说明以 `README.md` 为准；世界观以 `WORLD_BIBLE.md` 为准；玩法设计以 `GAME_DESIGN_DOCUMENT.md` 为准。

---

## 3. 3.0 路线图状态（WORLD BIBLE & IMMERSIVE GAME DEVELOPMENT DIRECTIVE · PART 11）

| 阶段 | 内容 | 状态 | 证据 / 备注 |
| --- | --- | --- | --- |
| PHASE 0 | 审查现有项目 + Git 备份 | **已完成** | 以 `2507934` 为基线；未改动受保护的 `docs/2.0/`、`docs/ai_team/` |
| PHASE 1 | 建立 `WORLD_BIBLE.md` 与 `GAME_DESIGN_DOCUMENT.md` | **已完成** | 根目录两份文档；四力 / 五时期 / 枯寂 / 四大世界 + 终章预留 / 谱系 / 关卡数据总览 / 测试验收 |
| PHASE 2 | 世界观融入游戏（不可只写文档） | **已完成** | 首页副标题「小恐龙的大冒险 · 初生纪元」、`3.0 · PRIMORDIA` 版本徽章、故事面板「创世源核 · 四力与枯寂」5 章条、世界地图 5 节点、关卡卡 5 张、终章 wip 文案 |
| PHASE 3 | 成长进化（三等级、形态差异、进化条件、进化动画、展示界面、属性、图鉴） | **已完成** | 沿用 2.1 三阶 + 2.2 仪式动画；3.0 新增四力共鸣 chips、5 阶谱系（ADULT/LEGENDARY 标「后续版本」）、图鉴 11 条、收藏 5 项统计 |
| PHASE 4 | 天空世界 WORLD 04 AETHERIA | **已完成** | `SkyLevel.js` + `Cinematic.js` 配套；云海 / 漂浮群岛 / 苍穹遗迹；滑翔 / 气流 / 移动云台 / 风之羽 / 风灵 / 雷云 / 落雷 / 旋风；Boss 苍穹巨鹏二阶段 |
| PHASE 5 | 开场动画并整合主菜单 | **已完成** | 34 秒 8 阶段 Canvas 开场动画；自动播放一次、可跳过、可重播；`openingSeen` 持久化 |
| PHASE 6 | 整体测试 + 部署 | **已完成** | 本地 332/332 连续两轮；构建通过；提交 / 推送 / Actions / 线上回归见 `docs/3.0/DELIVERY_REPORT.md` |
| 后续 | WORLD 05 GENESIS SANCTUARY 终章 | **预留（不在本期预算内）** | `genesis` 世界节点 is-wip、关卡卡「5-1 生命源境 · 终章」、`run.levelId='genesis'` 回退森林、四章通关解锁文案；设计见 `WORLD_BIBLE.md` §4.5 / §7.6 与 GDD §16 |

---

## 4. 单一事实源与文档体系

- 世界观：`WORLD_BIBLE.md`（§0 一页纸 / §1 起源 / §2 五时期 / §3 枯寂 / §4 地理志 / §5 主角 / §6 生物 / §7 主线 / §8 呼应 / §9 表达规范 / §10 术语 / §11 扩展规则 / §12 变更记录）。
- 玩法设计：`GAME_DESIGN_DOCUMENT.md`（§1 定位 → §17 风险，含 4 关数据总览、Boss 对比、开场动画 34s 时间轴、测试验收策略）。
- 3.0 阶段报告：`docs/3.0/`（`PROJECT_AUDIT.md`、`DESIGN_RESEARCH.md`、`ART_DIRECTION.md`、`GAME_DESIGN.md`、`TECHNICAL_PLAN.md`、`QA_REPORT.md`、`DELIVERY_REPORT.md`）。
- 历史：`docs/2.1/`、`docs/2.2/`（各自 7 份）；2.0 审查与组织文档 `docs/2.0/`、`docs/ai_team/` 在本轮保持**不修改、不暂存**。
- 改动规则：结论写入代码与测试，再同步文档；数值以 `src/game/config.js`、`Progression.js`、`levels/*.js` 为准。

---

## 5. 待决策事项（需用户确认）

| 编号 | 议题 | 现状与建议 | 影响 |
| --- | --- | --- | --- |
| D-014 | 终章 GENESIS SANCTUARY 开发范围 | 3.0 已预留世界节点、关卡卡、解锁文案与 `levelId` 回退；建议作为下一个大型版本（3.1/4.0）单独立项，先做「源核核心战斗 + 生命回响」垂直切片 | 终章内容量、Boss 设计、预算 |
| D-015 | 谱系 Stage 04 ADULT / Stage 05 LEGENDARY | 目前标「后续版本」；建议保留 Stage 03 为当前可玩上限，ADULT 作为外观/形态扩展而非数值放大 | 美术工作量、存档 `evo` 上限 |
| D-016 | 关卡类型扩展（隐藏 / Boss Challenge / Time Trial / Collection Challenge / Secret Exploration） | 3.0 仅建立架构（`Levels.js` 支持 `special` / `parTime` / 类型字段规划），未新增独立入口 | 模式入口、UI、测试量 |
| D-017 | 真机验收 | 仍未在真实 Android / iOS 设备人工实测（含开场动画性能） | 移动端上线信心 |
| D-018 | 是否补充 `LICENSE` | 仓库公开但无许可证；需仓库所有者决定 | 开源合规 |
| D-019 | 是否增加 CI 自动测试 job | 当前 Actions 仅构建 + 部署；测试在本机 Edge 执行 | 回归保障 vs 部署时长 |
| D-020 | 线上回归与本机网络 | 本机访问 `github.com` / `github.io` 间歇 TLS 重置，推送与线上测试需代理/重试 | 发布效率 |

---

## 6. 已知风险与限制

1. **终章未开发**：生命源境为设计预留，界面如实标注「终章 · 后续大型更新开放」，不可宣称已可玩。
2. **真机未验证**：手机端（含开场动画、天空气流/滑翔触控）仅在 Chromium 移动模拟 + 触控 / 旋转事件下验证；真实 iOS Safari / Android Chrome 未实测。
3. **浏览器覆盖有限**：自动化只在本机 Microsoft Edge（Chromium）执行；Firefox / Safari 未验证。
4. **本机网络不稳**：热点网络下 `github.com` / `github.io` 易超时或重置；push 需 `http.version=HTTP/1.1` 经代理重试，线上回归需 `DINO_PROXY`。
5. **推送即发布**：任何 push 到 `main`（含文档）都会触发 Pages 重建与部署。
6. **测试报告不入库**：`tests/screenshots/` 被 gitignore；归档截图在 `docs/screenshots/3.0/`（19 张）；`report.json` 仅本地。
7. **性能无量化基线**：未记录帧耗时 P95 / 长帧；开场动画与天空关卡以「手机性能优先、复用现有技术」为原则实现，但未在真机量化。
8. **存档仅本地**：清站点数据即丢档；无云同步；3.0 新字段已做清洗与兼容（`levels.sky`、`openingSeen`、`run.feathers` clamp 0–3）。
9. **风之羽 / 气流等新机制平衡**：3.0 仅做功能与可玩性验证，数值（气流托力 -430、移动云台速度 42–66 px/s）未经大规模试玩调优。

---

## 7. 下一步建议（仅建议，未开始）

1. 评审 `WORLD_BIBLE.md` 与 `GAME_DESIGN_DOCUMENT.md`，确认终章（D-014）与谱系扩展（D-015）的优先级；终章建议单独立项并先做垂直切片。
2. 若继续扩充玩法：补隐藏关卡 / Time Trial 等关卡类型入口（D-016），每条新关卡复用 `Levels.js` 注册表与 `StoryChapter` / 结算分档。
3. 真机验收（D-017）：在 Android Chrome 与 iOS Safari 上实测开场动画、天空气流/滑翔触控与四章完整流程。
4. 工程侧可选：`LICENSE`（D-018）、CI 自动测试 job（D-019）、性能埋点（帧耗时 P95、长帧）入库前的量化基线。
5. 继续保护既有资产：每次改动保持 `smoke.mjs` 332 项全绿，并新增对应断言；受保护文档（`docs/2.0/`、`docs/ai_team/`）未经批准不修改。

---

## 8. 最近决策与变更记录

| 日期 | 事项 | 结果 | 状态 |
| --- | --- | --- | --- |
| 2026-12-23 | **3.0 PRIMORDIA 初生纪元**：天空世界 AETHERIA + 开场动画 + 世界观手册 + 四力共鸣 + 终章预留 | 新增 `SkyLevel.js`、`Cinematic.js`；新增 `WORLD_BIBLE.md`、`GAME_DESIGN_DOCUMENT.md`、`docs/3.0/`、`docs/screenshots/3.0/`；`smoke.mjs` 291 → **332 项**（新增 8f 35 项，8d 扩至 60 项）；本地 332/332 连续两轮；公网线上 332/332；功能提交 `fad3ec7`；Actions run `51348586023` success；线上 HTML/JS/CSS 哈希与本地一致 | 已上线（详见 `docs/3.0/DELIVERY_REPORT.md`） |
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
- 3.0 阶段报告：`docs/3.0/PROJECT_AUDIT.md`、`DESIGN_RESEARCH.md`、`ART_DIRECTION.md`、`GAME_DESIGN.md`、`TECHNICAL_PLAN.md`、`QA_REPORT.md`、`DELIVERY_REPORT.md`
- 2.1 / 2.2 阶段报告：`docs/2.1/`、`docs/2.2/`（各 7 份）
- 归档截图：`docs/screenshots/3.0/`（19 张）、`docs/screenshots/2.2/`（15 张）、`docs/screenshots/2.1/`（21 张）
- 最近测试证据：`tests/screenshots/report.json`（本地生成，已 gitignore）
- 源码入口：`src/main.js` → `src/game/Game.js`；关卡：`src/game/levels/`；开场动画：`src/game/Cinematic.js`；测试：`tests/smoke.mjs`

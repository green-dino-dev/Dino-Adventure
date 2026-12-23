# Dino Adventure 2.1 · QA 验收报告（QA_REPORT）

> 角色：QA Engineer。所有结果来自本机真实执行的命令与真实浏览器（系统 Microsoft Edge headless）渲染，未估算、未编造。
> 测试脚本：`tests/smoke.mjs`；结果明细：`tests/screenshots/report.json`；截图：`tests/screenshots/*.png`（关键截图归档于 `docs/screenshots/2.1/`）。

---

## 1. 结论摘要

| 项 | 结果 |
| --- | --- |
| 构建 `npm run build` | ✅ 通过（`dist/index.html` 20.87 kB、CSS 45.81 kB、JS 201.33 kB；gzip 5.34 / 10.57 / 62.68 kB） |
| 自动化冒烟 `npm run test:smoke`（本地生产预览 `http://127.0.0.1:4173/`，构建版本与最终提交一致） | ✅ **262 / 262 通过，0 失败** |
| 运行期错误 | ✅ 0 未捕获异常 / 0 `console.error` / 0 资源加载失败；11 个测试页面均成功识别游戏实例 |
| 截图人工审查 | ✅ 关键页面逐张查看（首页、手册四页、进化 Lv1/Lv2/Lv3、升级、森林结算、失败结算、冰洞 Boss、护盾、手机横屏） |
| 线上回归（GitHub Pages，提交 `8b406e5`） | ✅ **262 / 262 通过**（经本机代理访问公网地址；Actions run `51281726761` success；线上 JS/CSS 哈希与本地构建一致） |
| 真机测试 | ❌ 未执行（仅桌面 Edge headless 与移动设备模拟），如实记录 |
| 独立 QA 子 Agent 复核 | 本轮由主 Agent + 自动化套件完成，未另派独立只读复核（预算纪律） |

**断言分布**（来自 `tests/screenshots/report.json`，共 262 项）：

| 测试节 | 通过 / 总数 |
| --- | --- |
| 1. 首页加载、菜单与弹窗 | 25 / 25 |
| 2. 开始游戏、角色移动与技能 | 41 / 41 |
| 3. 尖刺、深坑、滚刺球与检查点 | 9 / 9 |
| 4. 自动存档、刷新页面与继续游戏 | 11 / 11 |
| 5. Boss 战、屏障、终点与通关结算 | 20 / 20 |
| 6. 暂停冻结、HUD 按钮、静音、失败结算与重置 | 20 / 20 |
| 7. localStorage 损坏与非法规存档容错 | 7 / 7 |
| 8. 手机横屏触控与竖屏旋转提示 | 14 / 14 |
| 8b. 手机旋转全流程、视口兜底与桌面端回归 | 31 / 31 |
| 8c. 2.0 冰雪洞穴关卡与手感反馈（2.1 改写） | 31 / 31 |
| 8d. 2.1 连续冒险、成长系统与恐龙进化（新增） | 49 / 49 |
| 9. 运行期错误检查 | 4 / 4 |
| **合计** | **262 / 262** |

> 与 2.0 的 210 项对比：1–8b 的 **182 项原样保留、判据未放宽**；8c 因 2.0 的「任何时候可直接进入冰洞」改为 2.1「顺序解锁」而**改写为 31 项**（并补强 Boss 观察与手感采样）；另**新增 8d 49 项**。净增 52 项。

---

## 2. 测试环境与范围

| 项 | 值 |
| --- | --- |
| 操作系统 | Windows（win32），Git Bash |
| 浏览器 | 系统 Microsoft Edge（`C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`，headless） |
| 被测地址 | 本地生产构建预览 `http://127.0.0.1:4173/`；线上 `https://green-dino-dev.github.io/Dino-Adventure/` |
| 桌面视口 | 1280×720 为主；另测 800×500、640×960（桌面竖长窗口不显示旋转遮罩） |
| 移动模拟视口 | 844×390 横屏（`isMobile + hasTouch + deviceScaleFactor: 2`）；390×844 竖屏；500×514 近正方形 fail-open |
| 页面识别 | 每个上下文校验 `window.__DINO__` 存在，共 11 个页面全部识别成功 |

### 2.1 测试覆盖矩阵

| 维度 | 覆盖内容 | 结果 |
| --- | --- | --- |
| Functional | 启动、移动/跳跃/二段跳/冲刺/尾击/吐息、拾取、敌人、机关、Boss、通关/失败、暂停、重开 | ✅ |
| Regression | 2.0 的 182 项基线（含 60fps 逻辑、存档、容错、旋转、触控）全部保留通过 | ✅ |
| 2.1 连续冒险 | 首页成长条（金币/形态/等级）、冰洞锁定与条件文案、点击锁定关卡提示、世界地图 4 节点状态（当前/已完成/未解锁/开发中）、关卡选择 4 卡（星级/最高成绩/特殊挑战/按钮）、继续冒险进入正确关卡 | ✅ |
| 2.1 成长系统 | 进化 Lv1→Lv2→Lv3（金币扣除 120/300、条件校验、预览重绘、新技能解锁 toast、菜单即时刷新 `mods`）、三项升级（数值 5→6 心、冷却 1.0→0.82s、吐息 2→3）、升级后金币不足按钮禁用与价格显示、localStorage 持久化 | ✅ |
| 2.1 结算与经济 | 星级计算（通关 + 果实 + 限时）、金币分项（拾取 + 通关 40 + 星级×15 + 首通 30）、首通标记、下一关解锁提示、继续冒险/重新挑战/返回首页、失败金币入钱包、徽章解锁（初次通关/毫发无伤/极速探险家/巨兽克星）、图鉴解锁 | ✅ |
| 2.1 技能与游戏内生效 | 进入关卡后 `evo 3 / maxHp 6 / hp 6 / dashCooldown 0.82 / fireDamage 3 / glide / shield`；真实 `Shift` 冲刺冷却读数；滑翔时 `gliding=true` 且 `0 < vy <= 110`、松开即停；按 `L` 护盾启动（`shieldTimer>2`、`shieldCooldown>11`、HUD 显示「展开」）、硬吃冰刺（hp 不变、`damageTaken 0`、进入无敌）、冷却中再按无效、无敌结束再受伤（hp 5、`damageTaken 1`）；吐息伤害 3 击败 `frost_1` 并解锁图鉴 | ✅ |
| 2.1 冰霜巨兽 | 取钥匙后结界仍关、踏入 x>4400 唤醒、10s 观察循环内出现 `slam / charge / volley` 三招、硬直 `stun` 出现、Boss 冰晶弹存在、`hurtBoss(999)` 后屏障与门打开、胜利结算 `wins=2 / stars>=1 / rewardTotal>0`、森林最佳 1234 不被覆盖、图鉴文案含「冰霜巨兽」 | ✅ |
| 2.1 旧档兼容 | 仅含 `best: 2000` 的 v1 旧档：升级后 `best` 保持、`levels.forest.cleared=true`、`stars>=1`、`wallet 0`、`evo 1`、首页记录含 2000 分、冰洞无锁标、可进入冰洞 | ✅ |
| 2.1 重置 | 设置 → 重置成长数据二次确认后：钱包 0、幼龙豆豆 Lv.1、冰洞重新锁定、升级归零、徽章/图鉴清空、记录显示「还没有通关纪录」 | ✅ |
| Responsive · Desktop | 1280×720、800×500 首页/手册/结算均在舞台内；640×960 桌面竖窗不显示旋转遮罩 | ✅ |
| Responsive · Mobile | 844×390：首页 `.menu-profile/.menu-nav/#btn-start/#btn-level-ice/#home-record` 在视口与舞台内且无横向溢出；手册 4 tab + 4 节点在视口内；进化页预览已绘制、进化按钮可用、点击后 Lv.3 与金币 150；关闭手册进入冰洞 → `#skill-shield` 可见且在视口内、6 个触控按钮在视口内且 ≥48px、无横向溢出；`tap('#skill-shield')` 触发护盾（`shieldTimer>2`、冷却 >11） | ✅ |
| 手机旋转全流程（8b） | 竖屏遮罩、手动继续、旋转自动隐藏、游戏中转竖屏自动暂停、转回继续、近正方形 fail-open、`pageshow` 重算、地址栏压缩可见视口、6 组视口纯函数解析、`visualViewport` 过期模拟 | ✅ |
| Performance | 逻辑帧更新/渲染在 headless 环境稳定；无控制台错误；无每帧新建大量对象（人工代码审查）；未做真机帧率测量 | ⚠️ 部分（无真机数据） |
| Visual Consistency | 21 张关键截图人工逐张审查，修复 2 处（见 §4）；最终截图与 2.1 代码一致 | ✅ |
| Deployment | 本地构建产物哈希与线上引用一致；GitHub Actions 运行状态；公网回归 | 见 §7 |

---

## 3. 功能验收对照（需求 → 证据）

| 需求点 | 实现证据 | 验证方式 |
| --- | --- | --- |
| 连续冒险：开始/继续 → 关卡 → Boss → 结算 → 奖励 → 进化 → 解锁下一关 | `currentAdventureLevel`、`startLevelFromResult`、结算 `#btn-result-next`「继续冒险」、行动手册 | 8d：进森林 → 击败 Boss → 通关 → 继续冒险进入冰洞 |
| 按顺序解锁、已通关可重玩、未解锁显示条件 | `isWorldUnlocked` / `isLevelUnlocked`、节点与卡片条件文案 | 8d：新档冰洞锁定点击仅提示；旧档兼容；通关后可重玩并保持最佳 |
| 主菜单：中央恐龙、动态背景、Continue Adventure、当前章节、金币、成长信息、世界地图、进化、收藏、设置 | `index.html` + `GameUI.syncHome` + `Renderer.renderMenu(save.evo)` | 截图 `01-menu.png`、`33-menu-growth.png`、`40-menu-mobile-2.1.png` + 8d 断言 |
| 世界地图：四世界、路线、状态、解锁条件 | `WORLDS` + `_advMapHtml` | 8d：`is-open/is-cleared/is-locked/is-wip` 全部断言 + 截图 26/34/41 |
| 关卡选择：名称、编号、完成状态、星级、最高成绩、特殊挑战、解锁状态 | `Levels.js` 元数据 + `_advLevelsHtml` | 8d：4 卡、星级槽、最高成绩 1234/900、特殊挑战 02:00/03:00 + 截图 27/35 |
| HUD：生命、金币、关卡、目标、Boss 血条、技能按钮 | `GameUI.updateHUD`、`#skill-shield` | 8d + 截图 25/39/43/44 |
| 进化：外观、等级、已解锁/待解锁技能、价格、条件、能力预览 | `EVOLUTIONS`、`#evo-preview`、`.btn-evolve`、`.evo-req`、`.skill-card.is-on/.is-off` | 8d：Lv1 禁用（翼影龙/120/条件）、Lv2/Lv3 成功扣费与解锁 + 截图 28/36/37/38/42 |
| 结算：通关、金币奖励、星级、收集品、特殊挑战、下一关解锁、继续冒险、重新挑战 | `computeVictoryRewards` + `showResult` | 8d：星级/分项/合计/钱包/解锁/徽章；失败页钱包入账 + 截图 31/32 |
| 关卡节奏与机制 | 森林三区域 + 冰洞三区域（冰面/冰柱/融冰/钥匙结界/Boss） | 8c 31 项 + 8d |
| Boss：独特外观、独立战场、血量、前摇、三种攻击、受击反馈、胜利奖励 | `boss_frost` hp24、`slam/charge/volley`、`phase2` 配色 | 8c：三招观察、硬直、弹幕、开门；8d：击败与奖励 |
| 技能与进化改变外观 + 能力 + 世界交互 | 三形态 `drawDino`、`glide`、`shield`、`getPlayerMods` | 8d：外观截图 + `mods` 快照 + 实际滑翔/护盾/吐息命中 |
| 金币经济 | `REWARDS`、`computeVictoryRewards`、`buyUpgrade`、`evolveDino` | 8d：钱包精确数值断言（600→480→180→20） |
| 存档 | `SAVE_KEY` v1、字段扩充、`sanitize`、旧档迁移 | 8d：持久化、旧档兼容、重置；第 4/7 节存档与容错测试 |
| 手机横屏 | 固定舞台 + 等比缩放 + DPR + 安全区 + 触控热区 + 竖屏提示 | 第 8/8b 节 + 8c/8d 移动段 + 截图 40–44 |

---

## 4. 缺陷发现与修复记录（本轮 2.1）

| # | 现象 | 根因 | 修复 | 复测 |
| --- | --- | --- | --- | --- |
| 1 | 进化/升级后未进入关卡时 `debug.snapshot().mods.evo` 仍为旧值 | `game.mods` 只在 `_beginGame` 刷新 | `Game.refreshMods()` 公有方法；`GameUI._handleAdventureAction` 在 `evolve/upgrade` 保存后调用 | ✅ 8d `s2.evo===2` 通过 |
| 2 | 手机触摸 `#skill-shield` 超时无响应 | `.hud { pointer-events: none }` 继承到护盾键 | `.skill-shield` 显式 `pointer-events: auto; touch-action: manipulation; user-select: none; -webkit-tap-highlight-color: transparent` | ✅ 8d 移动段 `tap('#skill-shield')` 通过 |
| 3 | 进化页右侧第 3 张升级卡与左列能力统计被裁切 | 三列内容总高 > `#adv-body` 可用 356px | 压缩左列间距/字号并改三列升级卡；实测两列 `scrollHeight` 346 / 350 ≤ 356 | ✅ 截图 `28/36/37/38/42` 完整 |
| 4 | 首页冰洞副标题「未解锁」与锁标文案重复 | 文案冗余 | 副标题改 `LOCKED`，锁标保留「未解锁」 | ✅ 8d 断言同步通过 |
| 5 | 8c 偶发 `hp=4`（预期 5） | 锁血与传送之间被 `frost_2` 冰晶弹命中 | 调整 `frost_2` 站位至 x3690；测试顺序改为 `hurtEnemy → tp → setHp` | ✅ 稳定通过 |
| 6 | 8c Boss 三招观察偶发缺少 `volley` | 6.5s 窗口不足一轮完整循环 | 观察窗口放宽至 10000ms | ✅ 稳定通过 |
| 7 | 起跳拉伸 / 落地挤压断言跨进程读取错过峰值 | 瞬时值无法跨进程稳定捕获 | 页面内 rAF 采样峰值（`stretchPeak > 0.1`、`squashPeak > 0.15`） | ✅ 通过 |
| 8 | 8c 改写前无法进入未解锁冰洞 | 2.1 顺序解锁生效 | 8c 预置已通关森林的存档，符合真实玩家路径 | ✅ 31/31 |

（2.0 阶段修复的 8 项见 `CHANGELOG.md` 2.0 条目，本轮回归全部通过。）

---

## 5. 非阻塞已知问题 / 限制（如实记录）

1. **真机未测**：移动端验证基于桌面 Edge headless 的设备模拟（`isMobile/hasTouch/DPR2`），未在 iOS Safari、Android Chrome 真机上实测触控手感、音频解锁与全屏行为。
2. **极窄横屏**（如 568×320）：舞台整体缩放后触控按钮显示尺寸低于 48px（2.0 既有已知限制，未在 2.1 改变缩放策略）。
3. **冰洞续关状态**：继续游戏时冰柱恢复悬挂、半融冰块耐久恢复为 2（仅融尽冰块与已取钥匙持久化）。
4. **冰霜巨兽观察窗口依赖真实时间**：测试用 10s 采样三招，属于测试实现细节，不影响玩家体验。
5. **未实现内容**：第三章远古火山、第四章天空遗迹、Boss 熔岩巨龙/天空守卫、敌人跳跃/防御/追踪/特殊机制型、技能 Damage Reduction / Recovery / Shockwave / Environmental Interaction、技能独立升级树——在世界地图/关卡选择中标注「开发中」，未伪装完成。
6. **性能数据**：未在真机采集 FPS/内存曲线；仅确认 headless 下运行无错误且逻辑与渲染稳定。
7. **独立 QA 复核**：本轮未另派独立子 Agent 做只读复核（预算纪律），自动化套件 + 人工截图审查为主要依据。
8. **实际积分 / Token 消耗**：运行环境未提供用量统计，**未知**（未估算、未编造）。

---

## 6. 复现步骤

```bash
cd Dino-Adventure
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort   # 终端 A
npm run test:smoke                                              # 终端 B（约 3–4 分钟）
# 查看 tests/screenshots/report.json 与 tests/screenshots/*.png
```

线上回归（发布后）：

```bash
DINO_URL="https://green-dino-dev.github.io/Dino-Adventure/" [DINO_PROXY="$HTTPS_PROXY"] npm run test:smoke
```

---

## 7. 发布与线上验证记录

- 功能提交：`8b406e5`（`feat(2.1): continuous adventure, growth system and Frost Behemoth boss`），`git push origin main` 成功（`2486dc7..8b406e5  main -> main`）。
- GitHub Actions：`Deploy to GitHub Pages` run `51281726761` → **completed / success**（<https://github.com/green-dino-dev/Dino-Adventure/actions/runs/51281726761>）。
- 线上资源核对：`https://green-dino-dev.github.io/Dino-Adventure/` 返回 200（20877 bytes）；引用 `assets/index-C3A8-Dyf.js`（201332 bytes）与 `assets/index-CSuQzazd.css`（45813 bytes），与本地 `dist/` 构建产物字节数一致；首页 HTML 含 2.1 新增节点标记（`skill-shield` / `adv-body` / `btn-result-next`）；`favicon.svg` 200。
- 公网全量回归：`DINO_URL=https://green-dino-dev.github.io/Dino-Adventure/ DINO_PROXY=… npm run test:smoke` → **通过 262 / 262，失败 0**，退出码 0，11 个页面全部识别游戏实例；`tests/screenshots/report.json` 的 `base` 为公网地址。
- 说明：本机网络访问 `github.com` / `github.io` 存在间歇性 TLS 重置（push 首次失败、重试后成功；静态资源首次请求偶发失败、重试 200），属于本机网络环境，与部署内容无关。
- 后续文档提交（CHANGELOG / README / 本报告）仅修改文档，不改变游戏资源哈希。

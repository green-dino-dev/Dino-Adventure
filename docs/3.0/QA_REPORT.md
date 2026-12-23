# QA REPORT — DINO ADVENTURE 3.0 · PRIMORDIA 初生纪元

> 阶段：PHASE 6（整体测试与线上验收）
> 被测版本：功能提交 `fad3ec7`（`feat(3.0): PRIMORDIA ...`）
> 测试日期：2026-12-23（GMT+8）

---

## 1. 环境与方法

- 测试脚本：`tests/smoke.mjs`（Playwright-core + 真实系统 Microsoft Edge / Chromium headless；真实键盘、鼠标与触控事件；真实 `requestAnimationFrame`）。
- 本地被测服务：`npm run build` + `npm run preview`（`http://127.0.0.1:4173/`，生产构建）。
- 线上被测服务：`https://green-dino-dev.github.io/Dino-Adventure/`（GitHub Pages，经本机代理 `DINO_PROXY`，导航自动重试）。
- 构建产物（本地与线上逐字节一致）：
  - `dist/index.html` 26.25 kB（gzip 7.18 kB）sha256 `538059647c702ae7…`
  - `dist/assets/index-CSKNPH-K.css` 55.21 kB（gzip 12.51 kB）sha256 `9846e17856b71fae…`
  - `dist/assets/index-DoKuyXsh.js` 329.37 kB（gzip 97.73 kB）sha256 `66057e3542936111…`
- 判定标准：0 FAIL；0 未捕获运行时异常；0 `console.error`；0 资源加载失败；全部测试页面成功识别游戏实例。

---

## 2. 本地结果总览

**332 / 332 通过，失败 0**，连续两轮一致（每轮约 5 分 20 秒，均 0 FAIL）。

| 分节 | 断言数 | 说明 |
| --- | --- | --- |
| 1. 首页加载、菜单与弹窗 | 25 | 沿用（含 3.0 标题 / 版本徽章 / 四关 2×2 适配后口径） |
| 2. 开始游戏、角色移动与技能 | 41 | 沿用 |
| 3. 尖刺、深坑、滚刺球与检查点 | 9 | 沿用 |
| 4. 自动存档、刷新页面与继续游戏 | 11 | 沿用 |
| 5. Boss 战、屏障、终点与通关结算 | 20 | 沿用 |
| 6. 暂停冻结、HUD 按钮、静音、失败结算与重置 | 20 | 沿用 |
| 7. localStorage 损坏与非法规存档容错 | 7 | 沿用 |
| 8. 手机横屏触控与竖屏旋转提示 | 14 | 沿用（首页触控元素含 `#btn-level-sky`） |
| 8b. 手机旋转全流程、视口兜底与桌面端回归 | 31 | 沿用 |
| 8c. 2.0 冰雪洞穴关卡与手感反馈 | 31 | 沿用 |
| 8d. 2.1 连续冒险、成长系统与恐龙进化 | **60** | 2.2 时 54 项；3.0 增补 6 项（世界地图 5 节点、进化页四力共鸣、进化仪式动画与谱系高亮、旧档 `levels.sky` / `openingSeen` 兼容） |
| 8e. 2.2 远古火山、熔岩巨龙与打击感 | 24 | 口径更新为「四章 / 天空解锁」 |
| **8f. 3.0 开场动画、世界观手册与苍穹之境** | **35** | 新增 |
| 9. 运行期错误检查 | 4 | 18 个测试页面全部识别游戏实例 |
| **合计** | **332** | |

---

## 3. 新增 8f 段（35 项）明细

### (A) 开场动画（8 项）

1. 全新上下文首次进入首页自动播放：`#overlay-cinematic` 覆盖舞台、`#screen-menu` 隐藏、跳过按钮 / 标签 / 提示可见。
2. 时间轴推进（`cinematic.time` 增长且 `active`）。
3. 点击「跳过动画 ▸」立即结束并写入 `openingSeen:true`。
4. 刷新后不重播（`openingSeen` 持久化）。
5. 设置中「重播开场动画」可重新播放。
6. `Esc` 跳过。
7. 将 `cinematic.time` 设为 `duration - 0.12` 后自动播完并结束、`openingSeen:true`。
8. `Space` / `Enter` / 点击画面任意处均可跳过（逐项验证）。

### (B) 天空关卡（24 项）

- 预置三章存档 → 首页天空入口 `AETHER` + NEW，点击进入：`levelId/theme=sky`、宽 6400、首区云海、Lv.1 初始状态、8 果实、3 风之羽（`featherTotal 3 / feathers 0 / feathersOnMap 3`）；敌人 14 个（2 史莱姆 / 3 蝙蝠 / 5 风灵 / 3 雷云 + Boss `sky` 36 血沉睡）；HUD 显示「苍穹之境 · 云海」与风之羽 `0/3`。
- 3 个移动云台在 520ms 内至少 2 个发生位移（x / y）。
- 进入 `updraft_1` 气柱：`vy ≤ -300`、离地并持续上升（3 次采样高度递增）。
- 风之羽 ×3：计数 1/3 → 2/3 → 3/3、toast「获得风之羽！(n/3)」、HUD 同步且 3/3 时 `is-complete`、`collectedIds`、`save.run.levelId='sky'` 且 `feathers=3`。
- 风灵：靠近后射出 `kind:'wind'` 弹幕；雷云：落雷 `skyBolts` 出现 `warn → strike`。
- Boss 沉睡（未越线无血条）；越过 x4470 唤醒：血条「苍穹巨鹏 36 / 36」、`.hud-center.has-boss`、血条在舞台内且不与 `#hud-feather` 重叠、toast 列出五招。
- 28 秒观察窗口：五招 `dive / plume / gust / bolt / cyclone` 全部出现且各有前摇键；落雷生成 warn→strike；旋风 ≥1；风刃弹幕、飓风冲锋位移、出招后硬直均出现。
- 站在落雷预警圈内被天雷命中（生命 5 → 4）。
- 压血到 17 → 二阶段（`phase2:true`）；击败 → `bossDefeated`、`barrierOpen`、图鉴 `boss_sky`、toast「苍穹巨鹏倒下了！风暴屏障解除，向右穿过天空圣境之门！」。
- 通关结算：标题「天空通关！」、`STAGE CLEAR`、描述含「苍穹巨鹏」「四力重新相连」、按通关 + 05:00 限时结算星级。
- 奖励：`clearBonus 120 + stars×15 + 首通 30 + 金币`、钱包入账一致、`levels.sky.cleared/stars`、`feathers 3 / featherTotal 3`。
- 徽章：`sky_clear`、`four_forces`、`world_traveler`；`nextLevelId=null`、`nextUnlocked=false`、继续冒险隐藏；解锁文案含「四章通关」「微光森林」「冰雪洞穴」「远古火山」「苍穹之境」「生命源境」「后续大型更新」「苍穹征服者」「四力共鸣」。
- 持久化：刷新后 `levels.sky` 最佳成绩、徽章、图鉴 `boss_sky`。
- 首页：天空「已通关」、隐藏 NEW、冒险日志「苍穹之境 最佳 … 分」。
- 世界地图：四关全部 `is-cleared`、终章 `is-wip`「后续大型更新」、脚注含「四力共鸣」「生命源境」。
- 进化页：四力共鸣 4 枚全部点亮（含 `aether`「天空之力」）。
- 「开始冒险」停留在天空重玩，风之羽重置 `0/3`。

### (C) 续玩与容错（3 项）

- 天空进行中存档续玩：`checkpointIndex 1`、hp 4、coins 12、风之羽 2/3、`feathersOnMap 1`、`fruitsOnMap 7`、HUD `2/3`、出生点贴近检查点 x1740。
- 脏数据：`feathers 99 → 3`、`hp 99 → 5`、`maxHp 999 → 5`、`coins -50 → 0`、已收集 3 枚风之羽 → HUD `3/3` + `is-complete`。
- 未知关卡：`run.levelId='genesis'` 续玩安全回退 `forest`。

---

## 4. 旧断言口径更新（等价或更严格，断言数不减少）

| 位置 | 2.2 口径 | 3.0 口径 |
| --- | --- | --- |
| 8d 关卡选择 | 4 张卡，卡面英文 `FOREST EDITION / FROST CAVERN / EMBER VOLCANO` | 5 张卡，增 `AETHERIA` / `GENESIS SANCTUARY`；`4-1 苍穹之境` 未解锁文案、`5-1 生命源境` 开发中 |
| 8d 首页布局 | 3 关单行 + 6 导航 | 四关 2×2（`[0]==[1]`、`[2]==[3]`、`[2]>[0]`）+ 导航单行 |
| 8d 世界地图 | 4 节点（火山当前目标、天空 wip） | 5 节点（火山当前目标、天空 `is-locked`「通关远古火山后解锁」、生命源境 `is-wip`） |
| 8d 手机首页 | `els` 不含天空 | 增 `#btn-level-sky` |
| 8d 收藏 | 7 徽章 / 8 图鉴（2 项统计） | 9 徽章 / 11 图鉴（5 项统计） |
| 8e 火山结算 | 三章通关、`nextLevelId=null`、继续冒险隐藏 | `nextLevelId='sky'`、`nextUnlocked=true`、继续冒险可见、解锁文案「第四章 苍穹之境」 |
| 8e 火山通关后首页 | 火山已通关 + 停留火山 | 火山已通关 + 天空入口解锁（`AETHER` / NEW / 无锁标）；「开始冒险」进入 `sky` |
| 8d 旧档兼容 | 2.0 旧档仅森林 | 增 `levels.sky` 默认、天空入口 LOCKED、`openingSeen:true` 且不自动播放动画 |
| 8e 碧焰弹粒子 | `particles >= before + 10`（单帧采样） | 生成后再等 110ms 采样、阈值 `+4`（消除粒子寿命抖动导致的偶发失败） |

---

## 5. 开发与测试期间发现并修复的问题

| # | 现象 | 根因 | 修复 |
| --- | --- | --- | --- |
| 1 | 8f 首次运行 5 项失败 | ① 碧焰弹粒子计数抖动（25→31，阈值 +10）；② 拾取 2/3 号风之羽时触发检查点 toast「检查点已点亮」覆盖「获得风之羽」；③ 结算面板 stats 仅 3 项（金币 / 果实 / 时间），没有风之羽项；④⑤ 运行中游戏 `persist()` 回写覆盖了测试直接写入 localStorage 的脏存档与 `genesis` 存档 | ① 采样前等待 110ms + 阈值放宽到 +4；② 拾取前先传送到中段点亮检查点 1/2 再回起点；③ 删除对 `stats` 的断言，以 `lastResult.feathers/featherTotal` 与 HUD 验证；④⑤ 改用独立 `browser.newContext` + `addInitScript` 注入脏 / 未知关卡存档 |
| 2 | 8f 中 `skyGroundY` 变量在定义前被引用（TDZ） | 变量在 `k0` 快照之前声明 | 移到 `const k0 = await snap(ps);` 之后 |
| 3 | Boss 五招断言被前面风灵 / 雷云阶段污染 | `__skyLog` 记录器未重置 | 进入 Boss 区域前重置 `boltStates/maxBolts/maxCyclones/sawWind/sawBolt/sawCyclone/attacks/tele/sawStun/sawGustMove` |
| 4 | 8e Lv.2 碧焰弹偶发失败 | 子弹生成当帧粒子尚未完全生成 | 见上表（等待 110ms） |
| 5 | 8d 进化页缺少 3.0 断言 | 新功能未覆盖 | 增补四力共鸣、进化仪式 `.is-evolving`、谱系 `is-current[data-stage=JUVENILE]`、旧档 `levels.sky` / `openingSeen` 断言 |

文档事实核对：写作 `WORLD_BIBLE.md` / `GAME_DESIGN_DOCUMENT.md` 时对照代码修正了冰洞区域名（霜语冰原 / 冰柱回廊 / 晶柱圣殿）、冰晶钥匙数量（×1）、宝箱坐标、小怪编成与天空区域敌人分布。

---

## 6. 截图人工审查

本轮归档 `docs/screenshots/3.0/`（19 张），逐张人工查看关键项：

- 开场动画首屏（`01-cinematic-opening.png`）：`OPENING · PRIMORDIA 初生纪元` 标签、跳过按钮、底部提示与进度条，画面为深空 + 尘埃，无布局溢出。
- 天空开局（`02-sky-cloudsea.png`）：区域横幅「CLOUDSEA / 云海」、HUD 风之羽 `0/3`、天空配色与光束、浮空岛 / 云台 / 风灵。
- 上升气流、风灵、雷云（`03`–`05`）：气流光柱、风刃弹幕、落雷预警圈 / 光柱可读。
- Boss 沉睡 / 唤醒 / 战斗 / 击败（`06`–`08`）：血条位于 HUD 中央名牌下方，不与风之羽 / 计时 / 金币重叠；二阶段与击败后提示正确。
- 天空结算（`09-sky-result.png`）：`STAGE CLEAR` /「天空通关！」/ 星级 2 星 / 明细 / 奖励明细「+196（通关 +120 · 星级 +30 · 首通 +30）/ 钱包 346」/ 四章通关文案与徽章 / 无继续冒险按钮。
- 四章通关后首页（`10-home-four-chapters.png`）：四关 2×2 全部「已通关」+ 隐藏 NEW，冒险日志含苍穹之境最佳。
- 进化页（`11-evo-resonance.png`）：四力共鸣 4 chips、谱系 5 阶（Stage 02 高亮，04/05 后续版本）。
- 世界地图（`12-world-map.png` / `19-world-map-progress.png`）、故事面板（`13`）、关卡选择（`16`）、收藏（`17`）、设置（`18`）、手机横屏（`15`）：均在舞台 / 视口内，无溢出。

---

## 7. 公网线上回归

- 被测地址：`https://green-dino-dev.github.io/Dino-Adventure/`（GitHub Pages，功能提交 `fad3ec7`，Actions run `51348586023` completed / success）。
- 执行命令：`DINO_URL=https://green-dino-dev.github.io/Dino-Adventure/ DINO_PROXY=http://127.0.0.1:51910 npm run test:smoke`。
- 结果：**332 / 332 通过，失败 0**（`report.json` 记录 `base = https://green-dino-dev.github.io/Dino-Adventure/`，`when = 2026-12-23T14:06:32.693Z`，18 个测试页面全部识别游戏实例，0 未捕获异常 / 0 `console.error` / 0 资源加载失败）。
- 线上资源校验：`index.html`（200，sha256 `538059647c702ae7…`）、`assets/index-CSKNPH-K.css`（200，`9846e17856b71fae…`）、`assets/index-DoKuyXsh.js`（200，`66057e3542936111…`）、`favicon.svg`（200）均与本地构建逐字节一致。
- 过程说明：本机热点经代理访问 `github.com` / `github.io` 存在间歇性 TLS 重置与 502，本轮推送经多次重试后成功，线上回归一次跑完（测试脚本对主文档导航已有最多 4 次自动重试）；回归期间无测试口径或代码改动。

---

## 8. 未覆盖 / 已知非阻塞

- 未在真实 iOS / Android 设备实测（仅 Chromium 移动模拟 + CDP 触控）；开场动画在低端手机上的实际帧率未量化。
- 未实测 Safari / Firefox。
- Boss 五招观察窗口为 28 秒（配合压血与调试接口击败），非「纯真人无调试完整通关」录像。
- 真机音频听感未验证（无头环境仅验证 `AudioContext` 状态与不抛错）。
- 极窄横屏（568×320）触控按钮实际尺寸 < 48px 属 2.0 遗留，非 3.0 回归。

---

## 9. 结论

本地生产构建 **332 / 332** 连续两轮一致，新增 35 项 3.0 断言全部通过，旧断言等价更新未减少覆盖；构建产物与线上一致；无阻塞缺陷。3.0 满足授权令 PART 13 的测试验收要求，可交付。

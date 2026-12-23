# Dino Adventure · 小恐龙的大冒险

> **A Tiny Dinosaur, A Big Adventure.**  
> 一款用 **Vite + 原生 JavaScript + Canvas 2D** 从零制作的原创像素风横版冒险小游戏：操控绿色小恐龙「豆豆」，穿过阳光森林、蘑菇山谷与古老遗迹，击败遗迹守卫，抵达森林之门。

![首页](docs/screenshots/menu.png)
![游戏画面](docs/screenshots/gameplay.png)
![Boss 战](docs/screenshots/boss.png)
![通关结算](docs/screenshots/result.png)
![手机横屏](docs/screenshots/mobile.png)

> 截图来自自动化测试中的真实浏览器渲染结果（1280×720 桌面与 844×390 手机横屏）。

---

## 在线试玩

**游戏公开网址：<https://green-dino-dev.github.io/Dino-Adventure/>**

直接用浏览器打开就能玩，不需要下载代码、安装软件或注册账号；手机请横屏。  
GitHub 仓库：<https://github.com/green-dino-dev/Dino-Adventure>（Public）

- 托管：**GitHub Pages**，由 GitHub Actions 在每次推送 `main` 后自动执行 `npm ci`、`npm run build` 并发布 `dist/`。
- 当前状态：线上为 2.0 第一阶段（2026-12-22 修复手机横屏，线上回归 182 / 182）。**2.0 Balanced MVP（体验手感升级 + 新关卡「冰雪洞穴」）已在本地分支 `feat/2.0-balanced-mvp` 完成并通过 210 / 210 项本地回归，等待批准后才会部署到线上。**
- 如果本机因热点网络访问 `github.io` / `github.com` 不稳定，可先 `npm run preview` 在 `http://127.0.0.1:4173/` 游玩（与线上版本一致），或换一个网络后再打开公开网址。

---

## 目录

- [当前状态](#当前状态)
- [快速开始](#快速开始)
- [操作方式](#操作方式)
- [玩法内容](#玩法内容)
- [技术实现](#技术实现)
- [项目结构](#项目结构)
- [存档系统](#存档系统)
- [音频系统](#音频系统)
- [自动化测试](#自动化测试)
- [在线试玩与部署（GitHub Pages）](#在线试玩与部署github-pages)
- [常见问题与已知限制](#常见问题与已知限制)
- [更新日志](#更新日志)

---

## 当前状态

| 项目 | 状态 |
| --- | --- |
| 开发完成度 | ✅ 第一版完整可玩（首页 → 三区域闯关 → Boss → 终点 → 通关/失败结算） |
| `npm install` | ✅ 已执行（17 个包，仅 devDependencies：`vite`、`playwright-core`） |
| `npm run build` | ✅ 通过，产物在 `dist/`，资源为相对路径 `./assets/...`、`./favicon.svg` |
| 本地开发服务器 | ✅ `npm run dev` → `http://127.0.0.1:5173/` |
| 本地预览服务器 | ✅ `npm run preview` → `http://127.0.0.1:4173/`（测试生产构建） |
| 本地浏览器自动化测试 | ✅ **210 / 210 项断言通过**（2.0 Balanced MVP：森林基线 182 + 新增 28；`feat/2.0-balanced-mvp` 分支） |
| 公网线上回归测试 | ✅ **182 / 182 项断言通过**（GitHub Pages 公开网址，对应 2.0 第一阶段；2.0 Balanced MVP 尚未部署） |
| GitHub 仓库 | ✅ 已推送并公开：<https://github.com/green-dino-dev/Dino-Adventure>（`main` 分支） |
| 公网网址 | ✅ <https://green-dino-dev.github.io/Dino-Adventure/> |
| 部署方式 | ✅ **GitHub Pages**（Source = GitHub Actions，`.github/workflows/deploy-pages.yml`） |
| Git 提交身份 | `green-dino-dev <372323168+green-dino-dev@users.noreply.github.com>`（GitHub noreply 邮箱，不在公开提交中暴露个人邮箱） |

> 更新方式：修改代码后 `git add` → `git commit` → `git push origin main`，GitHub Actions 会自动重新构建并上线（约 1 分钟）。详见 [在线试玩与部署](#在线试玩与部署github-pages)。

---

## 快速开始

环境要求：**Node.js ≥ 20.19 或 ≥ 22.12**（Vite 8 的要求；本机实测 Node `v22.23.4`、npm `10.9.9`）。  
无需后端、数据库、AI API、付费服务或任何外部图片/音频素材。

```bash
# 1. 进入项目目录
cd Dino-Adventure

# 2. 安装依赖
npm install

# 3. 启动开发服务器（热更新）
npm run dev
# 浏览器打开 http://127.0.0.1:5173/

# 4. 构建生产版本并本地预览
npm run build
npm run preview
# 浏览器打开 http://127.0.0.1:4173/
```

其他脚本：

```bash
npm run test:smoke     # 浏览器自动化冒烟测试（需先启动 preview 或 dev 服务器，见下文）
```

> Windows / macOS / Linux 均可运行；画面为固定 960×540 逻辑舞台，窗口缩放时自动等比适配，不依赖特定分辨率。

---

## 操作方式

### 电脑（键盘）

| 操作 | 按键 | 说明 |
| --- | --- | --- |
| 向左 / 向右移动 | `←` `→` 或 `A` `D` | 按住持续奔跑，松开自动减速停下 |
| 跳跃 / 二段跳 | `空格` / `↑` / `W` | 空中可再跳一次；轻点小跳、按住跳得更高；带土狼时间与输入缓冲 |
| 冲刺 | `Shift`（左/右） | 朝面向方向高速冲刺约 105px，**冲刺期间无敌**并有残影；冷却 1.0 秒 |
| 尾击 | `J` | 近距离尾巴横扫，伤害 2，每击冷却 0.38 秒，可打落金币 |
| 火焰吐息 | `K` | 向前方发射火球，伤害 2，冷却 0.85 秒，可远程清理飞行怪 / 史莱姆 / Boss |
| 暂停 / 继续 | `Esc` | 暂停时游戏逻辑与计时完全冻结；弹窗聚焦按钮时 `Esc` 仍可暂停/继续 |

首页按钮也可以用键盘 `Tab` + `Enter/空格` 操作；弹窗内 `Esc` 可关闭说明、设置与确认框。

### 手机 / 平板（触屏）

- **横屏**游玩时自动显示 6 个大按钮：左下 `←` `→`，右下 `尾击`、`跳跃（可二段跳）`、`冲刺`、`吐息`；支持多指同时按（例如按住右 + 跳）。
- **竖屏**时由 `ViewportManager` 根据实际视口显示「请横屏游玩」提示；把设备横过来后提示自动消失，不需要刷新或点击。游玩中转为竖屏会自动暂停，转回横屏后点「继续游戏」即可。
- 如果系统开启了「方向锁定」或浏览器暂时没有更新方向，提示中的「仍然竖屏继续」按钮可以跳过遮罩，不会把玩家困在提示界面。
- 游戏容器按**实际可见视口**（排除地址栏 / 底部导航栏）适配，并通过 `env(safe-area-inset-*)` 避让刘海与圆角；旋转后会多次延迟重算，覆盖浏览器 UI 收起/展开的过渡期。
- 触屏按钮在首页与暂停时自动隐藏，继续/重新开始后恢复。
- 电脑端不会显示触屏按钮和旋转遮罩；使用系统 Edge / Chrome 的移动设备模拟即可测试。

### HUD 说明

- 左上：5 颗像素生命心、金币数、星星果实 `x/8`、冰晶钥匙 `x/1`（仅冰雪洞穴显示，取得后变金色）、本次冒险计时。
- 顶部中间：当前区域名（冰雪洞穴中显示为「冰雪洞穴 · 区域名」，手机横屏时自动缩短为区域名以免与计时器重叠）；进入 Boss 战后出现 Boss 血条「遗迹守卫 · 苔藓巨像」与血量数值。
- 右上：音效开关（静音切换）、`暂停 Esc` 按钮。
- 左上第二行：三个技能冷却条（`Shift 冲刺`、`J 尾击`、`K 吐息`），状态会显示 `就绪` / `发动` / 剩余冷却秒数，并带进度条。
- 画面底部：键位提示（触屏模式自动隐藏）。

---

## 玩法内容

### 流程

`首页 → 开始冒险 / 继续游戏 → 阳光森林 → 蘑菇山谷 → 古老遗迹 → 唤醒并击败 Boss → 屏障解除 → 走进森林之门 → 通关结算 → 重新挑战 / 返回首页`

`首页 → 关卡选择「冰雪洞穴」（或点「继续游戏」恢复冰洞存档）→ 霜语冰原（适应冰面滑行）→ 冰柱回廊（冰柱 + 可融冰块 + 冰霜哨兵）→ 晶柱圣殿（找到冰晶钥匙 → 结界解除）→ 穿过霜之门 → 洞穴通关 → 重新挑战 / 返回首页`

- **失败**：生命归零（被敌人 / 尖刺 / 滚刺球击中，或掉进深坑时生命已为 1）→ 短暂失败演出 → 失败结算 → 重新挑战 / 返回主菜单。
- **通关**：结算显示金币、星星果实（`x/8`）、通关时间、总得分、时间奖励、`NEW RECORD` / 历史最佳。

### 计分规则

```
时间奖励 = max(0, 240 - floor(通关时间秒数)) × 3
总得分   = 金币 × 10 + 星星果实 × 120 + 150 + 时间奖励
```

分数更高（或同分但用时更短）时刷新首页「最佳纪录」。通关次数、累计金币永久累计在存档中。

### 关卡：微光森林（单关卡，三段区域，世界宽 7300）

| 区域 | 位置（x） | 环境与机关 |
| --- | --- | --- |
| **阳光森林** | 0 ~ 2400 | 暖色阳光、木平台与树桩；第一处深坑、尖刺、森林史莱姆；星星果实与隐藏宝箱的入口 |
| **蘑菇山谷** | 2400 ~ 5000 | 巨型蘑菇平台；第二处深坑、飞行小怪、滚刺球、移动尖刺；有桃色蘑菇「隐藏宝箱」平台 |
| **古老遗迹** | 5000 ~ 7300 | 石柱与遗迹高台；第三、四处深坑、滚刺球、石碑机关；遗迹守卫 Boss 与森林之门 |

主要地图要素（数值见 `src/game/levels/ForestLevel.js`）：

- **深坑 4 处**：x=2500（宽 120）、x=3450（宽 120）、x=4230（宽 140）、x=5300（宽 110）。掉出地图底部会扣 1 点生命并传送回最近已点亮的检查点；生命归零则失败。普通二段跳即可越过，实测按键二段跳可无伤跨越 120px 深坑。
- **尖刺 3 处**：x=1290、x=3265、x=5460（地面尖刺，碰到扣 1 点生命并被击退）。
- **移动障碍 2 个**：荆棘滚刺球在 x=4460~4720 与 x=5730~5858 之间往返巡逻，碰到扣 1 点生命。
- **石块 3 个**：可站立、可被火球撞到的实体石块（x=900、x=1850、x=4760）。
- **单向平台 22 个**：木台 / 蘑菇台 / 石台；只能从上方落到平台顶面，可从下方跳穿。
- **检查点 4 个**：x=120（起点）、x=2660、x=5432、x=5980；越过即点亮石灯笼并自动存档（右上角/提示条会显示进度）。
- **隐藏宝箱 1 个**：位于 x=4850 的高台上，打开获得 **+8 金币**。
- **星星果实 8 颗**：分布在各区域高台与守卫身侧、森林之门旁，收集数显示在 HUD 与结算中。
- **金币 103 枚**：地面金币行、平台金币、跨坑弧线与 Boss 战后奖励段（另有敌人掉落金币）。

### 关卡：冰雪洞穴（2.0 新增，世界宽 5240，三段区域）

在首页「开始冒险 / 继续游戏」下方选择 **冰雪洞穴** 即可进入（与微光森林并列的独立关卡，存档、最佳成绩与通关次数分开记录）。它复用同一套物理、战斗与收集框架，但玩法围绕「冰面惯性 + 可破坏机关 + 锁钥」重新设计，不是换背景：

| 区域 | 位置（x） | 节奏与机制 |
| --- | --- | --- |
| **霜语冰原** | 0 ~ 1560 | 适应低摩擦冰面与第一块挡路冰块；史莱姆、第一处深坑与冰刺 |
| **冰柱回廊** | 1560 ~ 3440 | 冰柱预警坠落、第二块冰块、冰霜哨兵、滚动雪球与第二处深坑 |
| **晶柱圣殿** | 3440 ~ 5240 | 高台寻找冰晶钥匙 → 晶柱结界解除 → 穿过霜之门通关；第二名冰霜哨兵 |

- **冰面低摩擦**：全关卡地面与冰台都是冰面，松开方向键后仍会滑行一段；空中与冰上路段的加速/减速使用独立参数（`PLAYER.iceAccel / iceFriction`），奔跑与落地会擦出冰屑。
- **冰柱 7 根**：走到正下方约 46px 内触发 → 抖动预警 0.42 秒 → 加速坠落；下落时碰到玩家扣 1 血，落在正下方的地面 / 平台 / 冰块顶面或坠入深坑后消失。
- **可融化冰块 3 块**：实体阻挡，吐息命中削减 1 点耐久（2 点耐久，提示「继续融化…」），归零后从碰撞体与画面移除并记入存档（「冰块融化！」）。
- **冰晶钥匙与晶柱结界**：x≈4830 的结界在未取得钥匙前阻挡去路并提示；拾取高台上的冰晶钥匙后结界与霜之门同时开启，HUD 冰晶变为 `1/1`。
- **冰霜哨兵 2 名**：固定站位，玩家进入 360~380px 范围后面向玩家蓄力 0.42 秒（头顶出现警示光环），随后发射追踪冰晶弹（245px/s，命中扣 1 血并击退）；可被尾击 / 吐息击败。
- **滚动雪球**：在 3040~3320 之间往返的冰刺雪球，碰到扣 1 血。
- **结算**：胜利标题「洞穴通关！」、`STAGE CLEAR`、专属说明，显示金币、星星果实 `x/8`、通关时间、`本关得分` 与 `NEW RECORD`；最佳成绩记在 `save.levels.ice.best`，不覆盖森林的 `save.best`。
- **继承的 2.0 手感升级**（两个关卡通用）：起跳纵向拉伸、落地横向挤压、落地尘土随冲击增加（冰面改为冰屑）、奔跑脚步粒子、近战命中非 Boss 敌人的短暂顿帧（不吞输入）。

### 敌人与 Boss

| 敌人 | 数量 | 生命 | 行为 | 击败奖励 |
| --- | --- | --- | --- | --- |
| 森林史莱姆（青蓝色） | 4 | 2 | 在地面 / 蘑菇平台上匀速巡逻，接触扣 1 血 | 掉落 2 枚金币 |
| 飞行小怪（紫色蝙蝠） | 3 | 1 | 沿正弦轨迹在空中巡逻，接触扣 1 血 | 掉落 1 枚金币 |
| **遗迹守卫 · 苔藓巨像（Boss）** | 1 | 18 | 玩家越过 x=6040 触发线后苏醒；循环蓄力跳向玩家并砸地，落地产生冲击波；玩家站在地面且距落点中心小于 96px 时受伤；跳上石台可躲开；血量低于 1/3 后攻击节奏加快 | 掉落 10 枚金币、**回复 1 点生命**（上限 5）、解除屏障 |

- **Boss 战要点**：未击败 Boss 前，x=6840 的藤蔓屏障会挡住去路并给出提示；击败后屏障消散，继续向右走到 x=7040 的森林之门（触发线 x=7068）即通关。
- **受伤保护**：受伤后获得 1.25 秒无敌时间并闪烁、击退；掉坑重生有 1.6 秒无敌；继续游戏读档后有 0.9 秒无敌。
- **掉落金币**：击败敌人掉落的金币会弹跳落地（约 0.32 秒后才可拾取），并计入本局金币与累计金币。

### 角色状态

小恐龙「豆豆」具备至少 8 种可视化状态，全部由 Canvas 逐像素程序绘制：

`idle`（呼吸/眨眼/摇尾）· `run`（跑步动画）· `jump`（起跳）· `fall`（下落）· `attack`（尾击弧线）· `dash`（前倾 + 残影）· `hurt`（X 眼、红色光晕）· `victory`（跳跃举手 + 彩带）

首页恐龙为同一套程序绘制的大号版本（`p=5`），并带 `homeIdle` 专属彩蛋：待机时交替做「开心小跳」与「打哈欠」，并一直呼吸、眨眼、摇尾巴。

---

## 技术实现

- **技术栈**：Vite 8.4.5（开发/构建）+ 原生 ES Modules JavaScript + HTML5 Canvas 2D + 原生 CSS + Web Audio API + localStorage。运行时 **零第三方依赖**，没有使用任何游戏引擎、框架、后端、AI API 或付费服务。
- **所有美术均为代码绘制**：首页森林、视差背景、地面/平台/蘑菇/石柱/遗迹、主角 8 状态像素精灵、Boss、史莱姆、飞行怪、金币、星星果实、宝箱、屏障、森林之门、粒子、彩带、冲击波，以及 `public/favicon.svg`（手写 SVG 像素恐龙头像）。**没有外部图片 / 音频文件**。
- **游戏循环**：`src/game/GameLoop.js` 使用 `requestAnimationFrame` + `deltaTime`，单帧 `dt` 上限 0.05 秒（防止切标签页后瞬移），逻辑与帧率解耦。
- **固定逻辑舞台**：960×540。`#stage` 通过 `translate(-50%, -50%) scale(scale)` 自适应窗口并保持 16:9；Canvas 内部坐标永远 960×540，`imageSmoothingEnabled = false` 保持像素锐利。外层 `#viewport` 的尺寸/偏移与舞台缩放由 `src/ui/ViewportManager.js` 按实际可见视口和安全区写入 CSS 变量（`--app-w/h/x/y`、`--stage-scale/x/y`），综合 `visualViewport`、窗口尺寸与屏幕方向信号，旋转后延迟重算。
- **状态机**：`menu → playing ⇄ paused → dying / victory → result → menu / playing`。`paused` 时 `tick()` 不推进任何世界逻辑（时间、角色、粒子、Boss、动画全部冻结，画面逐像素静止）；`menu` 只推进首页动画；结算时只保留彩带等演出。
- **物理与手感**（集中于 `src/game/config.js` 的 `PLAYER` / `BOSS`）：
  - AABB 碰撞；实体地形水平阻挡 + 顶部落地；单向平台仅在下落且上一帧脚底在平台顶面之上时判定。
  - 土狼时间 0.09s、跳跃输入缓冲 0.12s、松键截断跳跃（可变跳高）、二段跳。
  - 冲刺 660px/s × 0.16s、冷却 1.0s、期间无敌并生成残影（最多 24 个）。
  - 尾击判定为面向方向 54×46px 矩形，每个敌人每次挥击只结算一次；火球为独立投射物，带轻微重力、拖尾粒子与爆炸。
- **视差与摄像机**：`Camera` 将玩家放在屏幕 36% 宽度处并带朝向/速度前瞻，指数平滑跟随，支持震屏（`offsetX/offsetY`）；背景云、山、灌木、大树/巨蘑菇/遗迹柱以不同视差系数滚动，前景草叶与落叶在摄像机之上绘制。
- **像素渲染**：`Renderer` 按「视差背景 → 地形/机关 → 收集物 → 移动障碍 → 敌人 → 冲刺残影 → 主角 → 火球 → 屏障 → 粒子/冲击波/飘字 → 前景」的顺序绘制；屏障特意画在主角之后形成「挡在身前」的层次。
- **输入**：`InputManager` 统一键盘与触屏到逻辑动作 `left/right/jump/dash/attack/fire/pause`；`pressed/released` 边沿事件每帧结束清空；`blur`、`visibilitychange` 时释放所有按键防止「卡键」。
- **UI / 无障碍**：语义化按钮与 `aria-label`、弹窗 `role="dialog" aria-modal="true"`、`aria-pressed` 静音、`focus-visible` 高亮、`prefers-reduced-motion` 降低动画、弹窗自动聚焦、`aria-live` 提示条；竖屏触屏提示覆盖层。图标（金币/果实/时钟）与像素心均为内联 SVG 或 CSS。
- **调试句柄**：`window.__DINO__ = game`，并暴露 `window.__DINO__.debug.{teleport, setHp, setPlayerPosition, snapshot, viewport, measureViewport}` 供自动化测试贴位/回血与校验视口状态；正常游玩不受影响。

---

## 项目结构

```
Dino-Adventure/
├─ index.html                     # 语义化 DOM：菜单、HUD、触屏按钮、暂停/结算/说明/设置/确认弹窗、竖屏提示
├─ package.json / package-lock.json
├─ vite.config.js                 # base: './'、dev 5173、preview 4173、输出 dist
├─ wrangler.toml                  # Cloudflare Pages 配置（pages_build_output_dir = "./dist"）
├─ .node-version                  # 22（供 Cloudflare Pages / 版本管理器读取）
├─ .github/workflows/
│  └─ deploy-pages.yml             # GitHub Pages：push main 时自动构建并发布 dist/（当前使用）
├─ public/
│  └─ favicon.svg                 # 原创 32×32 像素绿色恐龙头像
├─ docs/screenshots/              # README 用截图（真实浏览器测试产出）
├─ tests/
│  ├─ smoke.mjs                   # Playwright-core + 本机 Edge/Chrome 的 210 项端到端断言（森林 182 基线 + 2.0 新增 28）
│  └─ screenshots/                # 运行时截图与 report.json（已 gitignore）
├─ src/
│  ├─ main.js                     # 组装各系统、启动循环、页面离开自动存档、挂载调试句柄
│  ├─ styles/style.css            # 全部像素森林 UI / HUD / 弹窗 / 触屏 / 响应式样式
│  ├─ ui/
│  │  ├─ GameUI.js                # DOM 绑定、HUD 更新、弹窗与结算渲染、触屏显隐
│  │  └─ ViewportManager.js       # 可见视口测量、横竖屏判定、安全区与舞台缩放、旋转遮罩控制
│  └─ game/
│     ├─ config.js                # 全局常量：舞台、世界、玩家手感、Boss 参数、存档键
│     ├─ Game.js                  # 主控制器：状态机、关卡流程、战斗、收集、机关、存档同步、调试接口
│     ├─ GameLoop.js              # rAF + dt 循环
│     ├─ InputManager.js          # 键盘 / 触屏统一输入与边沿事件
│     ├─ Camera.js                # 跟随、前瞻、边界夹紧、震屏
│     ├─ Renderer.js              # 菜单与游戏渲染、影子、残影、粒子、彩带、飘字
│     ├─ AudioSystem.js           # Web Audio 实时合成音效与程序化背景音乐
│     ├─ SaveSystem.js            # localStorage 读写 + 严格清洗 + 损坏容错 + 内存兜底
│     ├─ levels/ForestLevel.js    # 森林关卡数据（地形/平台/敌人/收集物/检查点/门/屏障）与场景程序绘制
│     ├─ levels/IceCaveLevel.js   # 冰雪洞穴关卡数据、冰柱/冰块/冰晶/雪球/冰晶弹绘制与冰洞场景绘制
│     ├─ levels/Levels.js         # 关卡注册表：LEVEL_IDS / listLevels / getLevelDef（森林、冰雪洞穴）
│     └─ entities/
│        ├─ Dinosaur.js           # 玩家物理、技能、状态机与全部像素绘制
│        ├─ Enemy.js              # 史莱姆 / 飞行怪 / Boss AI 与绘制
│        ├─ Collectible.js        # 金币与星星果实绘制（生成动画）
│        └─ Projectile.js         # 火球飞行、拖尾与绘制
├─ CHANGELOG.md
└─ README.md
```

---

## 存档系统

- **存储位置**：`localStorage`，键名 `dino-adventure-save-v1`（无账号、无网络请求、无隐私采集）。
- **结构**：

```json
{
  "version": 1,
  "settings": { "sfx": 0.7, "music": 0.35, "muted": false },
  "stats": { "totalCoins": 0, "wins": 0, "runsStarted": 0 },
  "completed": false,
  "best": { "score": 0, "time": 0, "coins": 0, "fruits": 0, "fruitTotal": 8, "completedAt": 0 },
  "run": {
    "active": true, "checkpointIndex": 0, "coins": 0, "fruits": 0, "hp": 5, "maxHp": 5,
    "time": 0, "collected": [], "defeated": [], "chestOpened": false,
    "bossHp": 18, "bossDefeated": false, "updatedAt": 0
  }
}
```

- **保存时机**：进行中每 1.6 秒自动保存一次；另外在检查点、收集果实、开宝箱、击败敌人、Boss 苏醒/击败、进入新区域、受伤、掉坑重生、暂停、静音切换、Boss 战中（状态变化）等事件后立即保存；`pagehide` / `beforeunload` / `visibilitychange` 也会触发保存。顶部「继续游戏」只能恢复 `run.active === true` 的进行中存档。
- **清空规则**：死亡与通关会清空 `run`（继续按钮变灰），但保留累计金币、通关次数、最佳成绩与音量设置。设置里的「重置全部存档」需二次确认，会清空全部数据并恢复默认音量。
- **容错**（`SaveSystem.js`）：
  - JSON 损坏 / 不是对象 → 回退默认存档，标记 `corrupted`，**立即把清洗后的默认存档写回**，首页 0.5 秒后提示「检测到存档格式异常，已安全重置为默认存档」，不会崩溃。
  - 局部字段类型错误、越界、非法进行中存档 → 逐字段清洗与夹紧：`sfx/music` 夹在 0~1、`hp` 夹在 1~5、`checkpointIndex` 夹在 0~3、`bossHp` 夹在 1~18；`collected` 只接收长度合法且去重的字符串；果实数以已收集的合法 `fruit_*` 编号数量为准，保证 HUD 与地图一致；`run.active !== true` 的残留数据直接丢弃。
  - `localStorage` 不可用（隐私模式等）→ 使用内存中的 `data` 继续运行，不抛异常。
- **「继续游戏」**：恢复生命、金币、果实、已收集物（地图上不再出现）、已击败的敌人（不再刷新）、宝箱开启状态、Boss 血量、已点亮的检查点灯笼，并从最近检查点出生；重新开始时新局数据重置，累计数据保留。

---

## 音频系统

- 全部声音由 **Web Audio API 实时合成**，没有音频文件、没有外部 CDN、没有付费素材。
- 首次用户手势（点击/触摸/按键）时 `unlock()` 创建并恢复 `AudioContext`；`sfxGain` 与 `musicGain` 独立。
- 21 种音效：按钮点击、跳跃、二段跳、落地、冲刺、尾击、吐息、命中、击败敌人、受伤、金币、星星果实、宝箱、检查点、Boss 苏醒、Boss 起跳、Boss 砸地、Boss 受击、屏障破除、通关、失败结算等。
- 背景音乐：基于 `MELODY` / `BASS` 音符表的程序化循环旋律（约 270ms 步进），菜单与游戏中为不同段落，暂停/失败/结算时停止，静音时增益为 0。
- 设置弹窗：音效音量滑杆（0~100%）、音乐音量滑杆（0~100%）、静音全部声音复选框，修改即时生效并写入存档；HUD 右上角「音效 开/关」按钮与设置布尔值双向同步。
- 注意：无头/静音设备上不会真正出声，但 `AudioContext` 已创建为 `running`（测试断言）；实际听感请在带音频输出的浏览器中体验。

---

## 自动化测试

测试文件：`tests/smoke.mjs`。使用 **真实系统 Microsoft Edge**（`playwright-core` 通过 `executablePath` 启动，无需下载 Playwright 浏览器；找不到 Edge 时回退本机 Chrome），加载真实构建产物，使用真实键盘事件（`ArrowRight`、`Space`、`ShiftLeft`、`KeyJ`、`KeyK`、`Escape`）、真实鼠标点击/悬停与 CDP 触控事件，在真实 `requestAnimationFrame` 循环下执行。

### 运行方法

```bash
# 终端 1：启动要测试的服务器（二选一）
npm run preview     # http://127.0.0.1:4173/（测试生产构建，推荐）
# 或
npm run dev         # http://127.0.0.1:5173/

# 终端 2：运行冒烟测试
npm run test:smoke
# 测试开发服务器：
DINO_URL=http://127.0.0.1:5173/ npm run test:smoke
```

- 可用环境变量：`DINO_URL`（默认 `http://127.0.0.1:4173/`）、`DINO_BROWSER`（自定义 Chromium 内核浏览器路径）、`DINO_PROXY`（可选，本机直连受限时让测试浏览器通过指定 HTTP 代理访问公网地址，例如 `http://127.0.0.1:63669`）。
- 测试已部署的公网地址：
  ```bash
  DINO_URL=https://green-dino-dev.github.io/Dino-Adventure/ npm run test:smoke
  # 本机网络访问 github.io 偶发超时时，可加 DINO_PROXY=...（脚本对首页/重载/手机页面导航自动重试，最多 4 次）
  ```
- 产出：逐项 PASS/FAIL 日志、`tests/screenshots/*.png`（每个关键界面截图）与 `tests/screenshots/report.json`；有失败项时退出码为 1。
- 说明：极少数用例会用 `window.__DINO__.debug` 做「贴位 / 设置生命值」以缩短跑图时间或防止测试角色意外死亡（例如直接站到敌人身边、把生命设置为 1 测失败、Boss 战前把生命设为 4 验证「击败回血 +1」）；**移动、跳跃、冲刺、尾击、吐息、暂停、按钮与触控全部由真实输入驱动，Boss 的 18 点生命全部来自真实 `J` 键尾击，没有任何对敌人扣血的调试调用**；`Space` 二段跳跨越 120px 深坑同样未使用传送或回血。

### 覆盖范围（210 项断言）

1. **首页与菜单（25 项）**：标题、Canvas 960×540 彩色画面、舞台自适应、菜单恐龙动画帧变化、按钮 hover/active 反馈与误触防护、继续按钮无存档禁用、操作说明内容与关闭、设置滑杆/静音即时生效与持久化、重新打开保留数值、Web Audio 上下文创建、窄窗口缩放。
2. **开始游戏与角色技能（41 项）**：新局状态与 HUD、5 颗心、初始 8 个敌人、idle/run/jump/fall 状态、左右移动/转向/停稳、长按跳跃高度 > 95px、二段跳、禁止三段跳、**真实按键二段跳跨越第一处 120px 深坑并点亮检查点**、冲刺位移与 1 秒冷却（冷却中不可再冲）、HUD 冷却显示与恢复「就绪」、金币拾取与 HUD 同步、星星果实收集（`1/8`）与提示、尾击击败史莱姆与 `defeatedIds`、火球发射/冷却显示/命中击败史莱姆、隐藏宝箱 +8 金币、检查点索引、存档写入。
3. **机关与检查点（9 项）**：尖刺扣血/受伤状态/HUD 心减少/无敌时间不连扣、深坑扣血并回到最近检查点、重生无敌与提示、滚刺球碰撞扣血、进入古老遗迹显示区域横幅、检查点 2。
4. **存档与继续游戏（11 项）**：1.6 秒自动存档内容校验、刷新页面后继续按钮启用与段数/金币副标题、继续恢复生命/金币/果实/检查点/宝箱/已收集物/已击败敌人、从最近检查点出生、计时延续、HUD 同步、恢复提示。
5. **Boss 与通关（20 项）**：Boss 初始沉睡、检查点 3 唤醒前点亮、越过触发线唤醒、血条与名称、苏醒提示、屏障阻挡与提示、**9 次真实 J 键尾击击败 Boss**、屏障解除、Boss 血条隐藏、击败回血 1 点、终点触发胜利、结算面板文案/3 张统计卡/金币/果实/时间/得分/`NEW RECORD`/时间奖励、累计数据与最佳成绩、重新挑战重置单局并保留累计数据。
6. **暂停、HUD、失败与重置（20 项）**：`Esc` 暂停（时间/位置/Canvas 像素级冻结）、`Esc` 恢复、暂停面板重新开始与返回主菜单、首页记录最佳成绩与通关次数、继续按钮恢复、HUD 静音按钮切换与持久化、生命归零失败结算（文案/止步区域/按钮/清空进行中存档）、失败后重新挑战、重置全部存档（含确认弹窗、滑杆同步、首页刷新）。
7. **损坏存档容错（7 项）**：非 JSON 存档不崩溃、默认值写回并提示、继续禁用；非法设置/统计/进行中存档逐字段清洗（含 `fruits` 与 `collected` 一致性）；部分损坏存档仍可继续且状态合法。
8. **手机横屏触控与旋转全流程（45 项）**：`is-touch` 识别、横屏触控按钮显隐、844×390 舞台适配、6 个触控按钮、单指按住移动与按下反馈、多指同时移动 + 跳跃、松开回待机、触屏尾击/吐息/冲刺、触屏暂停/继续、390×844 竖屏旋转提示；新增 8b 节 31 项覆盖竖屏打开、手动竖屏继续、旋转到横屏自动隐藏遮罩、横屏刷新、横屏重新进入游戏与按钮尺寸、游戏中切回竖屏自动暂停、转回横屏继续、近正方形 fail-open、`pageshow` 前台重算、地址栏压缩可见视口、6 组多来源视口解析、运行时 `visualViewport` 过期模拟与桌面竖长窗口回归。
8c. **2.0 冰雪洞穴与手感反馈（28 项）**：关卡选择入口与 NEW 标记、菜单不溢出、进入冰洞的主题/宽度/敌人/机关/HUD 冰晶、起跳拉伸、落地挤压、近战顿帧、冰面松键滑行、冰柱「预警→坠落→碎裂」与伤害、冰柱被平台挡下、冰霜哨兵蓄力→冰晶弹→扣血击退、吐息两次融冰并写入已收集、结界阻挡与冰晶钥匙开门、HUD 冰晶 `1/1`、穿过霜之门通关与独立最佳纪录、不覆盖森林最佳、洞穴专属结算文案、首页已通关（隐藏 NEW）与双纪录布局、森林关卡独立进入、手机横屏进入冰洞与触控按钮落点/HUD 不重叠。
9. **运行期错误检查（4 项）**：全流程 0 个未捕获异常、0 个 `console.error`、0 个资源加载失败、7 个测试上下文全部成功识别游戏。

### 本次实测结果

| 被测服务器 | 结果 | 说明 |
| --- | --- | --- |
| 生产构建预览 `http://127.0.0.1:4173/`（`npm run build && npm run preview`） | **210 / 210 通过** | 2.0 Balanced MVP 本地验收（含 182 项基线） |
| 开发服务器 `http://127.0.0.1:5173/`（`npm run dev`） | **182 / 182 通过** | 热更新模式同样通过 |
| 公网地址 `https://green-dino-dev.github.io/Dino-Adventure/`（GitHub Pages） | **182 / 182 通过** | 2.0 第一阶段线上验收；本机经代理通道访问，导航偶发连接重置时由脚本自动重试 |

> 测试期间发现并修复的真实问题见 [CHANGELOG.md](CHANGELOG.md)（键盘边沿输入失效、击退 NaN、滚刺球碰撞、存档清洗等）。

### 未覆盖 / 未人工验证的项

- 没有在真实 iOS / Android 手机上实测（仅 Chromium 移动设备模拟 + CDP 触控事件）；未实测 Safari / Firefox 的差异（建议以 Chromium 内核 Edge / Chrome 游玩）。
- 没有真人完整「不传送」打一遍全关的录像式回归；但已通过真实按键跨坑、真实按键击败 Boss 与各技能/机关测试覆盖关键路径，并通过几何计算核对全部 8 颗果实与宝箱可达性。
- 没有测试真实扬声器听感、长时间挂机与多人同时访问（纯静态无后端，没有服务器状态）。公网线上回归已执行：在 GitHub Pages 公开地址上跑完 182 / 182；本机热点访问 `github.io` 偶发连接重置，由测试脚本对主文档导航自动重试（最多 4 次），所有 JS/CSS/favicon 子资源均一次加载成功。

---

## 在线试玩与部署（GitHub Pages）

### 在线地址

| 项目 | 地址 / 状态 |
| --- | --- |
| 游戏（可分享给朋友） | **<https://green-dino-dev.github.io/Dino-Adventure/>** |
| GitHub 仓库 | <https://github.com/green-dino-dev/Dino-Adventure> |
| 仓库可见性 / 默认分支 | Public / `main` |
| Pages 配置 | Source = **GitHub Actions**（`build_type: workflow`），已开启 HTTPS |
| 部署工作流 | `.github/workflows/deploy-pages.yml`（push 到 `main` 或手动 `workflow_dispatch` 触发） |
| 最近一次线上验收 | 2026-12-22（2.0 第一阶段）：HTML、JS、CSS、favicon 均 200；182 / 182 自动化断言通过（0 未捕获异常 / 0 `console.error` / 0 子资源加载失败） |

### 部署工作流做了什么

`.github/workflows/deploy-pages.yml`：

1. `actions/checkout@v4` 拉取代码；
2. `actions/setup-node@v4`（Node 22 + npm 缓存）→ `npm ci` → `npm run build`；
3. `actions/configure-pages@v5` → `actions/upload-pages-artifact@v3`（上传 `./dist`）；
4. `actions/deploy-pages@v4` 发布到 `github-pages` 环境。

权限：`contents: read`、`pages: write`、`id-token: write`；并发组 `pages` 且 `cancel-in-progress: true`。

### 构建产物

- 输出目录：`dist/`，内容为 `index.html`、`assets/index-<hash>.js`（约 120.7 kB，gzip 37.5 kB）、`assets/index-<hash>.css`（约 24.6 kB，gzip 6.3 kB）、`favicon.svg`。
- `vite.config.js` 中 `base: './'`，构建后引用 `./assets/...` 与 `./favicon.svg` 相对路径；部署在 `https://green-dino-dev.github.io/Dino-Adventure/` 子路径下已实测全部 200、无 404。
- 纯静态单页，无路由、无后端、无环境变量或重定向规则；`.gitignore` 排除 `node_modules/`、`dist/`、`tests/screenshots/`、`.env*`、`.wrangler/` 等，不会上传依赖或敏感文件。

### 如何更新游戏

```bash
cd C://Users//86147//WorkBuddy//2026-12-22-11-04-21//Dino-Adventure
# 1. 修改源码/文档（可选：先本地验证）
npm run build
npm run preview        # 另开终端可执行 npm run test:smoke
# 2. 提交并推送
git add -A
git commit -m "描述本次改动"
git push origin main
```

推送成功后，GitHub Actions 会自动重新构建并部署，通常 1 分钟左右生效。可在仓库 **Actions** 页查看 “Deploy to GitHub Pages” 运行状态，在 **Settings → Pages** 看到 “Your site is live at …”。也可以在 Actions 页手动点击 **Run workflow**。只改文档/测试同样会触发一次部署，但游戏资源不变。

### 本机首次部署时做过什么（备查）

- 核对项目完整，`git status` 干净，保留原有提交 `6c4b12b`；
- 配置 Git 身份为 GitHub noreply 邮箱 `green-dino-dev <372323168+green-dino-dev@users.noreply.github.com>`（不公开个人邮箱；如需改用其他邮箱：`git config --global user.email "你的邮箱"`），执行 `gh auth setup-git` 将 `gh` 注册为 `https://github.com` 的凭据助手（OAuth 令牌存储在 Windows 凭据管理器，不进入仓库）；
- 创建 Public 仓库 `green-dino-dev/Dino-Adventure`，添加 `origin`（`https://github.com/green-dino-dev/Dino-Adventure.git`）并推送 `main`（包含初始版本、Pages 工作流、文档与测试更新等提交）；
- 通过 REST API `POST /repos/green-dino-dev/Dino-Adventure/pages`（`build_type=workflow`）启用 GitHub Pages；
- 触发 “Deploy to GitHub Pages” 工作流并确认成功，随后在公开网址上执行完整浏览器回归测试。

> 早先准备的可选 Cloudflare Pages 自动部署工作流 `.github/workflows/deploy-cloudflare-pages.yml` 需要 `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID`，未配置密钥时每次推送都会产生一条失败记录，因此已移除（GitHub 上历史运行记录仍会显示那一次失败，可以忽略或手动删除）。`wrangler.toml` 保留作为手动备选：登录 Cloudflare 后执行 `npm run build && npx wrangler pages deploy dist --project-name=dino-adventure` 即可，不依赖该工作流。

### 部署后检查清单（已对照线上执行）

1. ✅ 首页返回 200，`index.html` 引用的 `./assets/index-*.js`、`./assets/index-*.css`、`./favicon.svg` 全部 200，Content-Type 正确；
2. ✅ 线上真实浏览器点击“开始冒险”进入游戏，移动、跳跃、二段跳、冲刺、尾击、吐息、暂停、Boss 战、通关/失败结算、触控、竖屏提示与手机旋转全流程全部通过（182 项）；
3. ✅ `localStorage` 写入 `dino-adventure-save-v1`，刷新/重开后“继续游戏”恢复进度；损坏存档容错通过；
4. ✅ 资源位于 `/Dino-Adventure/` 子路径下，全部使用相对路径，无 404；
5. ✅ 线上全流程 0 未捕获异常、0 `console.error`、0 子资源加载失败；
6. ⚠️ 本机使用的手机热点访问 `github.com` / `github.io` 存在间歇性 TLS 重置/超时（`ERR_CONNECTION_RESET` / `ERR_TIMED_OUT`），因此本机验收时通过临时代理通道访问并用自动重试完成；这是本机网络环境问题，不影响部署结果，朋友在正常网络下直接打开公开网址即可。

### 其他静态托管（可选）

`dist/` 是纯静态文件，也可以把 `dist/` 拖到 Cloudflare Pages Direct Upload / Netlify Drop，或使用 `wrangler.toml` 手动部署到 Cloudflare Pages；届时公开网址以对应平台分配的域名为准。

---

## 常见问题与已知限制

- **公开网址是什么？打不开怎么办？** 游戏地址是 <https://green-dino-dev.github.io/Dino-Adventure/>，已部署并通过线上回归测试。若在本机（手机热点网络）打开时出现超时或连接重置，属于当前网络访问 GitHub 系域名不稳定，可换网络重试，或本机执行 `npm run preview` 后在 `http://127.0.0.1:4173/` 离线游玩。
- **为什么 `npm run test:smoke` 报找不到浏览器？** 默认查找 `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`、`C:/Program Files/Microsoft/Edge/Application/msedge.exe`、`C:/Program Files/Google/Chrome/Application/chrome.exe`；其他安装位置可通过环境变量 `DINO_BROWSER` 指定。
- **为什么 `npm run test:smoke` 连接失败？** 需要先在另一个终端启动 `npm run preview`（默认 4173）或 `npm run dev`（5173，并设置 `DINO_URL`）。
- **游戏是单关卡吗？** 是的，第一版包含一个完整关卡（三段区域 + Boss + 森林之门），没有多关卡、商店或角色成长系统。
- **存档在哪？会跨设备同步吗？** 仅存在当前浏览器 `localStorage` 的 `dino-adventure-save-v1`，不联网、不跨设备；清除站点数据会同时清除存档。
- **声音怎么没有文件？** 所有音效与音乐由 Web Audio 实时合成，所以仓库很小、离线也能玩。
- **为什么测试代码里有传送/设置生命的接口？** 这是 `window.__DINO__.debug`，仅用于自动化测试缩短跑图；正常游玩不会触发，也没有修改任何游戏平衡。
- **支持哪些浏览器？** 目标是现代 Chromium / Firefox / Safari（ES2020、Canvas 2D、Web Audio、Pointer Events）。实际自动化测试在 Microsoft Edge（Chromium）上完成；更老的浏览器（如 IE）不支持。
- **手机端体验如何？** 为横屏触控做了 6 个大按钮与多指同时按；方向判断与舞台适配由 `ViewportManager` 按实际可见视口处理，竖屏/旋转/方向锁定都有兜底。已在移动设备模拟器 + 触控/旋转事件下完整验证（含 `visualViewport` 过期模拟），但尚未在真实手机上人工实测。
- **`prefers-reduced-motion`？** CSS 中已针对减少动效偏好关闭按钮/气泡/弹窗动画；Canvas 游戏动画本身不受此设置影响。

---

## 更新日志

见 [CHANGELOG.md](CHANGELOG.md)。当前版本：**v0.1.1（2026-12-22）**。

---

## 授权与声明

- 项目代码、像素美术、音效合成与文案均为本项目原创生成，未使用任何第三方图片、音频、字体文件或付费素材。
- 运行时无第三方依赖；开发依赖仅 `vite` 与 `playwright-core`（均为 MIT 许可）。
- 本项目未附加开源许可证文件；如要公开发布，请由仓库所有者补充 `LICENSE` 并确认署名方式。

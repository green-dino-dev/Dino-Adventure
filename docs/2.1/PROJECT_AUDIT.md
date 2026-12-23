# Dino Adventure 2.1 · 项目审计报告（PROJECT_AUDIT）

> 阶段：PHASE 1 Research & Audit
> 审计对象：`main` 分支提交 `2486dc7`（2.0 Balanced MVP + 文档）
> 审计方式：阅读仓库结构、`package.json`、源码入口、构建产物、测试脚本、Git 状态与 GitHub Actions 工作流；不做任何修改。

---

## 1. 仓库与运行环境

| 项目 | 审计结果 |
| --- | --- |
| 仓库 | `https://github.com/green-dino-dev/Dino-Adventure`（Public，默认分支 `main`） |
| 线上地址 | `https://green-dino-dev.github.io/Dino-Adventure/` |
| 分支状态 | `main` 位于 `2486dc7`，工作区仅有受保护的用户未提交文档：`PROJECT_STATUS.md`、`docs/2.0/`、`docs/ai_team/` |
| 运行环境 | Node v22.23.4 / npm 10.9.9；Windows（Git Bash） |
| 技术栈 | Vite 8 + 原生 ES Module JavaScript + Canvas 2D + 原生 DOM/CSS；**无运行时第三方依赖** |
| devDependencies | `vite ^8.4.5`、`playwright-core ^1.66.1`（测试用系统 Edge headless，不下载浏览器） |
| 构建 | `npm run build` → `dist/`（`base: './'`，可直接部署到 GitHub Pages 子路径） |
| 部署 | `.github/workflows/deploy-pages.yml`：push `main` 或手动触发 → `npm ci` → `npm run build` → `upload-pages-artifact` → `deploy-pages` |
| 测试 | `npm run test:smoke` 对生产预览（默认 `http://127.0.0.1:4173/`，可用 `DINO_URL` 指向公网）跑真实浏览器 rAF 回归 |

## 2. 源码结构与职责

```
src/
  main.js                 入口：装配 Game / UI / 音频 / 输入 / 视口管理
  styles/style.css        全部 UI 样式（3327 行，2.1 在末尾追加新样式块）
  ui/
    GameUI.js             所有 DOM 界面与游戏逻辑的桥接（1239 行）
    ViewportManager.js    960×540 舞台的等比缩放、旋转提示、可见视口适配
  game/
    Game.js               游戏主状态机与规则（2136 行）：关卡流程、伤害、Boss、胜利/失败结算
    GameLoop.js           固定步长 rAF 循环（dt 钳制）
    config.js             全局手感 / 经济 / 战斗常量
    Progression.js        【2.1 新增】成长系统：世界、解锁、星级、进化、技能、升级、徽章、图鉴、奖励计算（纯数据 + 纯函数）
    SaveSystem.js         localStorage 存档 v1：默认值、清洗、迁移、重置
    InputManager.js       键盘 + 触屏 → 统一动作（left/right/jump/dash/attack/fire/shield）
    Camera.js             跟随 + 边界 + 屏幕震动
    Renderer.js           场景 / 角色 / 粒子 / 菜单绘制调度
    AudioSystem.js        Web Audio 程序化音效与 BGM
    entities/
      Dinosaur.js         玩家：移动、跳跃、滑翔、冲刺、护盾、尾击、吐息、像素绘制与进化外观
      Enemy.js            slime / bat / frost / boss（moss 与 frost 两种 Boss 变体）
      Projectile.js       火球与冰晶弹
      Collectible.js      金币 / 果实 / 宝箱
    levels/
      Levels.js           关卡注册表（id、名称、主题、Boss、特殊挑战、par 时间）
      ForestLevel.js      第一章微光森林（世界宽 7040，6200 行级像素场景绘制）
      IceCaveLevel.js     第二章冰雪洞穴（世界宽 5240，冰面/冰柱/冰块/冰晶钥匙/冰霜巨兽）
```

**架构评价**：数据（config / Progression / Level 定义）与逻辑（Game / entities）与呈现（Renderer / GameUI / CSS）分层清晰；`Game.debug` 提供自动化测试接口；`GameUI` 虽偏大但职责单一（DOM 同步）。2.1 延续该结构，不引入框架、不重构既有模块，只新增 `Progression.js` 作为成长系统单一事实来源。

## 3. 关键流程审计（2.0 基线）

| 流程 | 现状 | 2.1 影响面 |
| --- | --- | --- |
| 首页 | `#btn-start` 直接进入森林；`#btn-level-forest` / `#btn-level-ice` 两个入口；冒险日志显示最佳纪录 | 2.1 改为「开始冒险」进入当前应挑战关卡；新增成长信息条与 5 个手册入口；冰洞按顺序解锁 |
| 存档 | `dino-adventure-save-v1`：`run / best / stats / settings / completed / levels.{forest,ice}` | 扩展 `wallet / evo / upgrades / collection / levels.*.stars`；旧档 `best` 自动升级为 `levels.forest.cleared`；`run` 增加 `maxHp / damageTaken` |
| 存档清洗 | `sanitizeSave / sanitizeRun` 严格校验数值范围 | 新增 `sanitizeLevelRecord / sanitizeUpgrades / sanitizeCollection`；`bossHp` 上限放宽到 40 以容纳 24 血 Boss 与存档恢复 |
| 结算 | 胜利：得分 / 时间奖励 / 最高分；失败：止步区域 | 2.1 新增星级三条件、金币奖励明细、钱包入账、徽章、下一关解锁与「继续冒险」；失败把本局金币存入钱包 |
| 关卡 | 森林：Boss 苔藓巨像 18 血 + 屏障 + 终点；冰洞：钥匙 + 结界 + 霜之门 | 冰洞钥匙后结界由「冰霜巨兽」把守，击败后开启；新增 Boss 唤醒条件 `x > 4400 且钥匙已取` |
| 渲染 | 960×540 固定舞台（`--stage-scale`），像素硬边 | 恐龙新增翼膜 / 晶冠 / 护盾光罩；Boss 新增冰霜巨兽像素造型；冲击波支持冰蓝配色 |
| 输入 | 键盘（←→/AD、空格/↑/W、Shift、J、K、Esc）+ 触屏 6 键 | 新增 `KeyL → shield`；`#skill-shield` 可点按（2.1 修复了 `.hud{pointer-events:none}` 导致触屏不可点的缺陷） |
| 响应式 | 16:9 等比缩放，竖屏提示与「仍然竖屏继续」 | 冰洞与冒险手册在 844×390 横屏下全部落在视口内；手册逻辑在 960×540 舞台坐标系内排版，缩放一致 |

## 4. 风险与审计结论

| # | 风险 / 发现 | 级别 | 处理决策 |
| --- | --- | --- | --- |
| 1 | 2.0 回归口径（210 项）中 8c 依赖「无解锁直接进冰洞」与「钥匙即开门」 | 高 | 8c 改写为先注入「已通关森林」合法存档，钥匙后结界仍关、Boss 唤醒/三招循环/击败开门/结算；1–8b 的 182 项保持不动 |
| 2 | 冰霜哨兵 `frost_2` 原位置与 Boss 竞技场重叠 | 中 | 移到 `x:3690`（晶柱圣殿前哨）；测试中平台冰柱断言先清除该哨兵避免冰晶弹干扰 |
| 3 | Boss 可能被「未取钥匙的玩家」提前遇到 | 中 | Boss 初始 `sleep`，沉睡时不参与接触伤害、不可被攻击；踏入 `x>4400` 且钥匙已取才唤醒 |
| 4 | 冰洞流程变化（取钥匙后不再立即开结界）与既有 HUD 文案冲突 | 中 | 钥匙后 HUD 仍显示 1/1 并高亮，但 toast 改为「冰霜巨兽挡住了圣殿」；击败后同步开启 `barrier` 与 `gate` |
| 5 | 首页布局在加入成长条 + 5 个导航按钮 + 双纪录后可能溢出 960×540 | 中 | 压缩 logo 恐龙、按钮高度与记录行；8c/8d 增加「面板不溢出舞台」的几何断言并截图复核 |
| 6 | 进化页内容高度超过手册可视区（初版右侧第 3 个升级被裁切） | 低 | 实测像素高度后压缩左列并改为三列升级卡片，实测 `scrollHeight ≤ clientHeight`（346 / 350 ≤ 356） |
| 7 | `.hud` 设 `pointer-events:none`，护盾条在触屏上无法点按 | 高 | `.skill-shield` 显式恢复 `pointer-events:auto; touch-action:manipulation`，并在 844×390 触屏上下文用真实 `tap` 验证 |
| 8 | 首页在菜单状态进化/升级后 `game.mods` 未同步 | 中 | 新增 `Game.refreshMods()`，UI 在进化 / 升级后立即调用 |
| 9 | 测试中存在跨进程读取瞬时形变的抖动（8c 拉伸 / 平台冰柱） | 低 | 改为页面内 rAF 采样峰值；平台冰柱测试先传送后锁血并清除附近哨兵 |
| 10 | 用户未提交文档（`PROJECT_STATUS.md`、`docs/2.0/`、`docs/ai_team/`） | — | 原样保留，不修改、不暂存、不提交 |
| 11 | 4 个世界中的远古火山 / 天空遗迹 | 范围 | 2.1 只交付前两章；后两章在世界地图与关卡选择中明确标注「开发中」并锁定，不伪造可玩内容 |

## 5. 复用与依赖决策

- 不新增任何 npm 依赖；继续使用 `vite` 与 `playwright-core`。
- 不重写 Game / Renderer 架构；2.1 以「新增 `Progression.js` + 在既有模块上增量扩展」的方式落地。
- 所有新数值（进化费用、升级费用、奖励、par 时间、Boss 血量）集中在 `Progression.js`、`Levels.js`、`IceCaveLevel.js` 的配置区，方便后续调参。
- 构建产物维持单页静态站点（`dist/index.html` + 1 CSS + 1 JS），无外部字体 / 图片 / 网络请求，适合 GitHub Pages。

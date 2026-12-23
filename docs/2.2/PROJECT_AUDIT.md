# Dino Adventure 2.2 · 项目审计报告（PROJECT_AUDIT）

> 审计基线：2.1 文档提交 `ae4e1de`（功能提交 `8b406e5`）。本报告记录 2.2 开工前的仓库状态、本轮风险点与复用决策，供后续迭代对照。

---

## 1. 仓库与运行环境

| 项 | 状态 |
| --- | --- |
| 仓库 / 分支 | `https://github.com/green-dino-dev/Dino-Adventure` · `main` |
| 运行时 | Vite 8（dev 5173 / preview 4173）+ 原生 ES Modules，无框架 |
| 依赖 | `vite`、`playwright-core`（均 devDependencies，2.2 未新增） |
| 测试 | `tests/smoke.mjs`（Edge headless，`npm run test:smoke`，默认打 `http://127.0.0.1:4173/`） |
| 部署 | GitHub Actions `Deploy to GitHub Pages`（push `main` 触发 `npm ci && npm run build`） |
| 用户未提交工作 | `PROJECT_STATUS.md`、`docs/2.0/`、`docs/ai_team/`——**全程勿动、勿暂存** |

---

## 2. 2.2 开工时的源码结构与扩展点

```
src/
├─ main.js                    组装子系统，暴露 window.__DINO__（即 Game 实例）
├─ game/
│  ├─ Game.js                 主循环、输入响应、碰撞、Boss 事件回调、调试接口
│  ├─ config.js               PLAYER / BOSS / WORLD 等数值常量
│  ├─ Progression.js          WORLDS / EVOLUTIONS / SKILLS / UPGRADES / REWARDS / 徽章 / 图鉴（纯函数）
│  ├─ SaveSystem.js           存档清洗与迁移
│  ├─ AudioSystem.js          WebAudio 合成音效与三套 BGM（forest / ice / volcano）
│  ├─ Renderer.js             统一渲染管线（按主题分发到关卡绘制函数）
│  ├─ Camera.js / GameLoop.js 相机与主循环封装
│  ├─ levels/
│  │   ├─ Levels.js           关卡注册表与 DEFINITIONS
│  │   ├─ ForestLevel.js      第一章数据与绘制
│  │   ├─ IceCaveLevel.js     第二章数据与绘制
│  │   └─ VolcanoLevel.js     ★ 2.2 新增：第三章数据与绘制
│  └─ entities/               Dinosaur / Enemy / Projectile / Collectible
├─ ui/GameUI.js               首页、冒险手册、HUD、结算、暂停、故事弹层等 DOM 绑定
└─ styles/style.css           全部 UI 样式（含移动端适配）
```

**已识别的扩展点（2.1 留下、2.2 直接复用）**
- `Progression.WORLDS` 中 `volcano` 为 `wip` 占位，`levelId:null` → 改为 `ready` 即可被世界地图 / 关卡选择自动渲染（`_advMapHtml` / `_advLevelsHtml` 按 `WORLDS` 驱动）。
- `Levels.js` 的 `DEFINITIONS` + `theme` 分发 → 新增 `volcano` 定义与绘制函数。
- `Enemy.js` 已有 `type:'boss'` + `variant` 分歧（`moss` / `frost`）→ 追加 `lava` 分支。
- `Game.js` 已有 `onBossLand / onIceBoss*` 回调命名约定 → 追加 `onLavaBoss*`。
- `GameUI._finishStory` / `#overlay-story` 尚无 → 本轮新增。
- 存档 `levels.forest/ice` 由 `LEVEL_RECORD_IDS` 驱动 → 加入 `volcano` 即可自动清洗。

---

## 3. 风险审计与应对

| 风险 | 影响 | 应对 |
| --- | --- | --- |
| 首页新增第三关卡按钮 + 第 6 个导航按钮导致面板溢出（2.1 首页断言 `navCount===5`、`fit`、手机视口内） | 首页布局破损、测试大面积失败 | 关卡选择改三列单行网格（`.level-select` + `.menu-row{display:contents}`），导航 6 项缩字号单行；用临时探针实测桌面面板 bottom 676 ≤ 舞台 711、手机全部在舞台内，并同步更新 8c/8d 断言 |
| 旧测试硬编码「火山未解锁 / 开发中」 | 8c/8d 大量断言失效 | 逐条改为 2.2 口径：未通冰洞时火山 `is-locked`+「未解锁」+「通关冰雪洞穴后解锁」；已通冰洞后 `is-open`+「进入关卡」；`currentAdventureLevel` 三章链 |
| 新存档字段 `storySeen` 改变首次开局流程（旧测试直接点 `#btn-start` 进游戏） | 旧流程断言失败 | 测试改为先断言故事弹层，再点「跳过 / 开始冒险」；`_finishStory(false)` 留在首页不直接开局 |
| 火柱/喷发/熔岩池等新伤害源干扰 Boss 招式归因 | 8e 吐息命中用例不稳定 | 增加 `debug.clearInvuln()`；吐息测试顺序固定为「传送到正面 → 重置生命 → 清除无敌」；每轮循环 `setHp(6)` 防死亡中断 |
| 卡肉 `hitStop` 窗口仅 1–2 帧，跨进程/ rAF 轮询易错过 | 测试偶发失败 | 页面内 `Object.defineProperty` 钩住 `hitStop` 赋值记录峰值，先 `await` 安装再按键 |
| 新增大量 UI 文案与旧断言冲突（结算标题、kicker、得分文案、徽章/图鉴数量） | 结果页 / 收藏页断言失败 | 统一为 2.2 文案（火山「火山通关！」/`STAGE CLEAR`/「本关得分」/三章通关/7 徽章 8 图鉴），旧章节断言保持原语义 |
| 真机/性能未验证 | 体验风险 | 沿用 Edge headless 桌面 + 844×390 移动模拟；不虚报真机结论 |

---

## 4. 审计结论

- 2.1 的架构扩展点设计有效：火山关卡、新敌人、新 Boss、新奖励几乎全部通过「追加数据 + 追加分支」完成，**没有重写主循环或渲染管线**。
- 主要回归风险集中在 DOM 层（首页布局、故事弹层、结算文案）与端到端测试口径，已在 8d/8e 中逐项覆盖并双轮复跑验证（291/291 连续两次）。
- 未修改配置类文件（`package.json`、`vite.config.js`、workflow），部署链路与 2.1 一致。
- 用户未提交文件保持原样（`git status` 中仍为未跟踪，未暂存、未修改）。

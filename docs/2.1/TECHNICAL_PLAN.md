# Dino Adventure 2.1 · 技术方案与实现说明（TECHNICAL_PLAN）

> 角色：Technical Lead / Gameplay Engineer。原则：**沿用现有技术栈、不无理由重构、轻量高性能、数据与逻辑分离、零运行时依赖**。

---

## 1. 技术栈（未变）

| 项 | 值 |
| --- | --- |
| 构建 | Vite `^8.4.5`（`base: './'`，`target: es2020`，`outDir: dist`，`sourcemap: false`） |
| 运行时 | 原生 ES Modules + Canvas 2D + DOM/CSS，**无运行时第三方依赖** |
| 音频 | Web Audio API 程序合成（`AudioSystem.js`），无音频文件 |
| 美术 | 全部 Canvas 2D 像素绘制 + 内联 SVG/CSS，无外部图片/字体请求 |
| 测试 | `playwright-core ^1.66.1` 驱动系统 Edge headless（`tests/smoke.mjs`，单文件 2339 行） |
| 环境 | Node v22.23.4 / npm 10.9.9（要求 ≥ 20.19 或 ≥ 22.12） |
| 部署 | GitHub Actions（`.github/workflows/deploy-pages.yml`）→ GitHub Pages，push `main` 自动 `npm ci` → `npm run build` → 上传 `dist` → `deploy-pages` |

**构建产物**（2.1）：`dist/index.html` 20.87 kB（gzip 5.34 kB）、`dist/assets/index-*.css` 45.81 kB（gzip 10.57 kB）、`dist/assets/index-*.js` 201.33 kB（gzip 62.68 kB）——单页 3 个静态文件。

---

## 2. 源码结构与职责

```
src/
├─ main.js                    # 入口：挂载 Game / GameUI / ViewportManager
├─ styles/style.css           # 全部 UI 样式（含 2.1 冒险手册 / 护盾键 / 进化页布局）
├─ game/
│  ├─ config.js               # PLAYER / ENEMY / BOSS / WORLD 数值常量（集中配置）
│  ├─ Game.js                 # 游戏主控：状态机、关卡生命周期、碰撞、战斗、结算、debug API
│  ├─ GameLoop.js             # requestAnimationFrame 循环 + 固定上限 dt
│  ├─ Progression.js  ★2.1 新增 # 纯数据+纯函数：世界/解锁/星级/进化/技能/升级/徽章/图鉴/奖励
│  ├─ SaveSystem.js           # 存档读写、清洗、v1 兼容、旧档迁移字段补齐
│  ├─ Renderer.js             # 场景绘制（分层、视差、菜单恐龙按 evo 绘制）
│  ├─ Camera.js               # 跟随 / 边界 / 震屏
│  ├─ InputManager.js         # 键盘 + 触屏虚拟按键 → 统一 pressed/down 集合
│  ├─ AudioSystem.js          # Web Audio 合成 BGM / 音效
│  ├─ entities/
│  │  ├─ Dinosaur.js          # 玩家物理、滑翔、护盾计时、Squash&Stretch、三形态 drawDino
│  │  ├─ Enemy.js             # slime/bat/frost/boss(moss|frost)；冰霜巨兽 AI 与绘制
│  │  ├─ Projectile.js        # 火球 / 冰晶弹（携带 damage 字段）
│  │  └─ Collectible.js       # 金币 / 星星果实 / 钥匙 / 宝箱
│  └─ levels/
│     ├─ Levels.js            # 关卡注册表：元数据 + bossHp + parTime + 工厂函数
│     ├─ ForestLevel.js       # 微光森林数据与场景绘制
│     └─ IceCaveLevel.js      # 冰雪洞穴数据与场景绘制（冰面、冰柱、冰块、钥匙、Boss 位置）
└─ ui/
   ├─ GameUI.js               # 首页、HUD、弹窗、冒险手册四页、结算、toast、事件委托
   └─ ViewportManager.js      # 实际可见视口解析、舞台等比缩放、安全区、旋转遮罩
```

`★` = 2.1 新增文件。其余文件为 2.0 既有，2.1 仅做增量修改（见 §6 修改清单）。

**依赖方向（单向，无循环）**：

```
config.js / Progression.js（纯数据+纯函数，零 DOM）
        ▲                    ▲
        │                    │
   SaveSystem ──────── Game.js ──────► Renderer / Camera / AudioSystem
                         ▲  │
              entities/* ┘  └──► levels/*（数据 + 状态工厂）
                         │
                      GameUI.js ──► InputManager / DOM
ViewportManager.js（独立，仅读视口并写 CSS 变量）
```

---

## 3. 2.1 关键架构决策

### 3.1 `Progression.js`：成长系统的单一事实来源
- 所有成长规则（世界定义、解锁判定、星级、进化、技能、升级、徽章、图鉴、奖励计算）集中在**无副作用纯函数**中，`Game.js` 与 `GameUI.js` 只调用不重复实现。
- `getPlayerMods(save)` 由存档推导玩家能力（`maxHp / dashCooldown / fireDamage / glide / shield`），`Game._refreshMods()` 写入 `this.mods`；新增公有 `refreshMods()` 供 UI 在**菜单状态**（不在关卡中）购买进化/升级后立即刷新 `game.mods`，解决「首页进化后进入关卡才生效 / 快照滞后」问题。
- `computeVictoryRewards(save, result)` 纯函数不改存档，返回完整结算明细（星级、明细、首通、金币分项、合计、新徽章、下一关与是否解锁），由 `Game._triggerVictory` 唯一一处落盘，避免 UI 与逻辑各算一遍。

### 3.2 顺序解锁与旧档兼容
- `isWorldUnlocked`：森林恒开；冰洞 = 通关森林 **或** 存档中存在 2.0 冰洞进度（`levels.ice.cleared || levels.ice.best`），保证 2.0 老玩家不被回锁。
- `isLevelCleared('forest')` 同时看 `save.best` 与 `save.levels.forest.cleared`，兼容旧档只有 `best` 的情况。
- `newGame(levelId)` 校验 `isLevelUnlocked`，未解锁返回 `false` 且不进入关卡（同时 UI 层给出 toast 与跳转世界地图）。
- 存档仍为 `SAVE_KEY='dino-adventure-save-v1'`、`version: 1`，新增字段全部带默认值与 `sanitize` 清洗；损坏 JSON 回退空档（沿用 2.0 逻辑）。

### 3.3 冰霜巨兽（Boss）状态机
- 复用 `Enemy` 基类，`type:'boss', variant:'frost'`；`state: 'sleep' → 'active'`。
- 休眠期：`Game._checkEnemyContacts` / `_hitEnemy` 跳过沉睡 Boss；仅在玩家取得钥匙（`crystals.length === 0`）且 `dino.x + width > 4400` 时唤醒，避免玩家隔着结界远程消耗。
- 攻击循环：`idle(timer 1.0/0.7) → telegraph(0.36/0.55/0.5) → execute → recover(硬直)`，招式序列固定 `slam → charge → volley`；`phase2 = hp <= maxHp/2` 同时影响前摇后数值、速度、弹数、硬直。
- 回调解耦：`onIceBossTelegraph / onIceBossCharge / onIceBossVolley / onIceBossLand` 由 `Game` 注入，用于音效、震屏、飘字、HUD 预警，`Enemy.js` 不直接依赖 UI。
- 击败：`_onBossDefeated` 对冰系设置 `barrier.open = true; gate.open = true`；`_updateCrystals` 在 `bossPending` 时不开门（钥匙≠通关）。
- 调试接口：`debug.hurtEnemy(id, amount=99)`（仅非 Boss，走正常 `_hitEnemy` 扣血路径并刷新 HUD）用于测试快速清场；`debug.hurtBoss(amount=999)` 用于测试胜利流程；`debug.snapshot()` 暴露 `bossVariant/bossAttack/bossTelegraph/bossStunned/phase2/glide/shieldTimer` 等。

### 3.4 护盾与滑翔
- **滑翔**：`Dinosaur.update` 中当 `mods.glide && !onGround && vy > 0 && jump 按住` → `vy = min(vy, 105)`、`vx` 向 `facing * runSpeed * 0.92` 靠拢（加速度 420）、`gliding = true`，松开或落地即 `false`。
- **能量护盾**：输入 `L` 或触屏 `#skill-shield` 注入 `pressed.add('shield')` → `Game` 中 `mods.shield && shieldCooldown <= 0` 时启动 `shieldTimer=3, shieldCooldown=mods.shieldCooldown`；`damagePlayer` 中 `shieldTimer > 0` 时吸收一次：`shieldTimer=0, invulnTimer=max(…,0.75), shieldFlash=0.3`，返回 `false` 不扣血、不记 `damageTaken`。
- 冷却与伤害读取 `this.mods`（`dashCooldown / fireDamage / maxHp`），升级即时生效于下一局与当前局。

### 3.5 HUD 与触屏可点性
- `.hud { pointer-events: none }` 为历史设计（避免 HUD 挡操作）；2.1 的护盾键 `#skill-shield` 必须在触屏可点，因此在 `.skill-shield` 上显式 `pointer-events: auto; touch-action: manipulation; user-select: none; -webkit-tap-highlight-color: transparent;`。
- `GameUI.updateHUD` 统一循环 `['dash','attack','fire','shield']` 更新冷却遮罩；护盾未解锁时隐藏护盾键（`hidden` + `.is-locked`）。

### 3.6 冒险手册 UI
- 单容器 `#overlay-adventure` → `.panel-adv`（head / tabs / `#adv-body` 固定可用高度 ≈356px）。
- 4 个 tab（`map | levels | evo | codex`）由 `_renderAdventure` 按 `this._advTab` 生成 HTML 字符串写入 `#adv-body`；交互全部走 `advBody` 上的**事件委托** `_handleAdventureAction`（`data-adv-action` / `data-tab` / `data-level` / `data-world` / `data-upgrade`），不重复绑定监听。
- 进化页 `#evo-preview` 用独立 Canvas 定时重绘当前形态的恐龙动画，切换 tab 或关闭面板时 `_stopEvoPreview` 停止 RAF，防止后台空转。
- 购买/进化走 `Progression` 的 `evolveDino / buyUpgrade`，成功后 `saveSystem.save(save)` + `game.refreshMods()` + 重渲染当前 tab 局部（保留滚动位置与 toast 提示）。

---

## 4. 数据流

```
输入(InputManager) ─► Game.update(dt)
                         ├─ Dinosaur.update（物理 / 滑翔 / 技能计时）
                         ├─ Enemy.update（AI / Boss 状态机 / 发射弹幕）
                         ├─ 碰撞（地形 / 敌人 / 弹幕 / 收集品 / 机关）
                         ├─ 事件（_hitEnemy / _onEnemyDefeated / damagePlayer / _handleDeath / _triggerVictory）
                         │     └─ _triggerVictory → computeVictoryRewards(save, result) → save.* 落盘 → SaveSystem.save
                         └─ _updateHud → GameUI.updateHUD(snapshot)
Game.render → Renderer.renderWorld(level, camera, dino, enemies, ...) + HUD 为 DOM
```

- 游戏逻辑与计时在暂停/结算/失焦时通过 `paused` 与 `state` 冻结（2.0 既有行为，2.1 回归通过）。
- 每帧不新建 Canvas / 不分配大数组；粒子池上限沿用 2.0；Boss 弹幕最多 5 发/轮，粒子数量有上限。

---

## 5. 响应式与移动端技术要点

- 固定 960×540 逻辑舞台；`ViewportManager` 解析真实可见视口（`visualViewport` / `innerWidth` / 屏幕方向兜底）→ 计算 `--stage-scale` 等比缩放与居中偏移，写入 CSS 变量；Canvas 后备缓冲按 DPR 放大。
- 竖屏遮罩 `.is-visible` 由 JS 控制，监听 `resize`、`orientationchange`、`visualViewport`、`screen.orientation`、`pageshow`、`focus`、`visibilitychange` 与方向媒体查询，旋转后多次延迟重算。
- 安全区：`env(safe-area-inset-*)` 探针参与偏移计算；`#viewport { touch-action: none }` 防页面滚动。
- 2.1 在 844×390（isMobile / hasTouch / DPR 2）下验证：无横向溢出（`scrollWidth <= innerWidth`）、手册面板与 4 个 tab 在视口内、触控键 ≥ 48px 且在视口内、`#skill-shield` 可点。

---

## 6. 2.1 修改文件清单

| 文件 | 改动要点 |
| --- | --- |
| `src/game/Progression.js` | **新增**：全部成长规则纯函数（见 §3.1） |
| `src/game/Game.js` | `mods/hp/damageTaken`、`refreshMods`、`newGame` 解锁校验、`startLevelFromResult`、Boss 唤醒与冰系开门、护盾吸收、滑翔回调、`computeVictoryRewards` 落盘、`hurtEnemy` debug、HUD 信息扩展、金币失败入钱包 |
| `src/game/entities/Dinosaur.js` | 滑翔物理、护盾计时、Squash & Stretch 参数、`EVO_PALETTES` 与 `drawDino` 的 `evo/palette/glide/shieldTime` 三形态绘制 |
| `src/game/entities/Enemy.js` | `boss_frost`（休眠/前摇/三招/硬直/二阶段/绘制/弹幕）、`frost` 哨兵、回调 |
| `src/game/levels/Levels.js` | 关卡元数据增 `bossHp/parTime/special/crystalTotal` 等 |
| `src/game/levels/IceCaveLevel.js` | 冰霜巨兽放置（x4580, hp24, minX4390, maxX4750）、`frost_2` 位置调整到 x3690、事件点 |
| `src/game/Renderer.js` | `renderMenu` 按 `save.evo` 绘制三形态；护盾/滑翔特效绘制 |
| `src/game/SaveSystem.js` | `levels / wallet / evo / upgrades / collection` 默认值与清洗、`run.maxHp/damageTaken`、`bossHp` 上限 40、旧档兼容 |
| `src/game/InputManager.js` | `shield` 键位映射（`L`）与触屏注入通道 |
| `src/ui/GameUI.js` | 冒险手册四页、`_handleAdventureAction`、首页成长条与冰洞锁态、HUD 护盾键、结算星级/奖励明细/继续冒险、`skillShield` 指针事件 |
| `src/styles/style.css` | 2.1 末尾追加：手册面板、地图节点、关卡卡、进化页、技能卡、升级卡、徽章/图鉴卡、结算星级与奖励、护盾键、锁定/开发中态、移动端压缩 |
| `index.html` | 冒险手册 overlay 结构、首页成长条、`#skill-shield`、结算新增节点、帮助新增项 |
| `tests/smoke.mjs` | 8c 改写（31 项）+ 新增 8d（49 项），总 262 项 |

**未修改**：`PROJECT_STATUS.md`、`docs/2.0/`、`docs/ai_team/`（用户未提交工作，原样保护）、`package.json` 依赖、`vite.config.js`、`.github/workflows/deploy-pages.yml`。

---

## 7. 测试策略

| 层级 | 工具 | 覆盖 |
| --- | --- | --- |
| 构建验证 | `npm run build` | 产物生成、无构建错误、哈希变化 |
| 冒烟/回归 | `npm run test:smoke`（Edge headless，`http://127.0.0.1:4173/`） | 262 项：首页/弹窗 25、移动技能 41、机关 9、存档继续 11、Boss 结算 20、暂停与重置 20、存档容错 7、手机触控 14、旋转与视口 31、冰洞 31、2.1 成长 49、运行期错误 4 |
| 线上回归 | 同一脚本指定 `DINO_URL`（必要时 `DINO_PROXY`） | 对 GitHub Pages 公网地址跑完整 262 项 |
| 截图审查 | 测试自动截图 + 人工查看 | 关键页面（首页/手册四页/进化三级/升级/结算/冰洞 Boss/护盾/手机横屏） |

**测试可维护性经验**：
- 时序类视觉断言（起跳拉伸、落地挤压）在**页面内**用 `requestAnimationFrame` 采样峰值，避免跨进程读取错过瞬时值。
- 需要「观察 AI 出招」的用例给足窗口（冰霜巨兽三招循环 10s），不依赖精确帧时间。
- 需要隔离敌人干扰的用例按「先清场/传送再锁血」顺序（`hurtEnemy → tp → setHp`），防止 `setHp` 后被弹幕命中造成抖动。

---

## 8. 部署与发布流程

```
本地: npm run build → npm run test:smoke（262/262）
  → git add（仅 2.1 相关文件）→ git commit → git push origin main
  → GitHub Actions: Deploy to GitHub Pages（npm ci → build → upload-pages-artifact ./dist → deploy-pages）
  → 线上验证: 对比 dist/index.html 的 JS 哈希与公网 index.html 引用 → 公网回归 262/262
```

回滚策略：改动均在 `main` 上以单个有意义的提交增量发布，如需回退可 `git revert <commit>` 重新触发部署；不重置历史、不强推。

---

## 9. 已知技术债 / 后续技术建议

1. **虚拟 HUD 与触屏**：目前 `.hud` 整体 `pointer-events:none`，仅护盾键单独开放；后续若新增可点 HUD 元素需逐个显式开放并加测试。
2. **冰柱/冰块续关状态**：仅 `collectedIds` 持久化；如需要可把 `icicles[].dropped` 与 `blocks[].hp` 写入 `run` 并纳入 `sanitizeRun`。
3. **`Game.js` 体量**（2136 行）：后续可把「战斗/碰撞」「结算」拆为子系统模块，但当前无必要，遵循不无理由重构。
4. **测试单文件 2339 行**：后续可按 section 拆分为多个模块由同一 runner 汇总；当前保持单文件便于一次性启动浏览器上下文。
5. **第三章/第四章接入点**：在 `Levels.js` 注册新关卡、在 `Progression.js` 的 `WORLDS` 改为 `ready` 并提供 `levelId`，`nextLevelId` 串联即可自动进入世界地图/关卡选择/解锁链。

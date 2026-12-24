# 6.0「同行之心」玩法设计 · GAME DESIGN

> 版本：6.0.0 ｜ 日期：2026-12-24 ｜ 范围：`Dino Adventure` 6.0「同行之心」新增与修订内容
> 关联：`WORLD_BIBLE.md`（正典）、`GAME_DESIGN_DOCUMENT.md`（总设计）、`docs/6.0/TECHNICAL_PLAN.md`（实现）

---

## 1. 设计目标

用户对 6.0 的要求：

1. **过剧情的时候 Boss 和小怪不会攻击，处在对话阶段**——剧情对话期间世界进入「对话阶段」，让玩家安心看剧情。
2. **关卡可以进一步扩展，会遇到伙伴并对话**——每个世界途中都有一位尚未加入的伙伴在等待，走近触发相遇对话。
3. **每一关之后难度增加**——通关一次后该关进入「试炼」难度，逐次递增。
4. **让剧情舒适不影响战斗，战斗让玩家爽**——剧情不打断战斗节奏；战斗有连击、打击回馈与击破爽感。
5. **重点解决手机适配问题**——小屏手机横屏、竖屏提示、触控目标尺寸、全屏与沉浸式。

设计原则：**剧情是安全时间，不是停顿**（对话阶段冻结战斗、结束给无敌缓冲；见闻与鼓励台词不冻结战斗）、**伙伴在途中相遇**（相遇 → 同行 → 通关后正式加入）、**难度可预期**（试炼等级与倍率写进 HUD 与关卡卡）、**手感优先**（连击 + 返冷却 + 顿帧 + 冲击波）、**手机优先**（触控尺寸、全屏、不溢出）。

---

## 2. 对话阶段（Dialogue Phase）

| 项目 | 设计 |
| --- | --- |
| 判定 | `Game.isDialoguePhase()`：`state === 'playing'` 且当前对话存在，且**不是**瞬时鼓励台词（`transient`）、**不是**区域见闻（`category === 'lore'`） |
| 覆盖的对话 | 世界旁白 `world_*`（story）、伙伴同行 `travel_*` / 途中相遇 `meet_*`（companion）、守护者 `boss_*_intro / _phase2 / _outro`（boss） |
| 不冻结战斗的对话 | 区域见闻 `lore_*`（自动播放的氛围卡片，4.25 秒）、伙伴鼓励 `cheer_*`（transient，每次 Boss 二阶段播放） |
| 冻结内容 | 敌人 AI / 接触伤害 / 敌方弹幕 / Boss 招式 / 移动障碍 / 尖刺 / 冰柱 / 喷口 / 喷发 / 雷击 / 旋风 / 伙伴助力 / 相遇触发 / 连击计时全部暂停；`runTime` 暂停；上升气流与移动云台暂停；Boss 唤醒判定暂停 |
| 不冻结内容 | 豆豆仍可移动、跳跃、攻击；世界照常绘制；收集 / 检查点 / 区域横幅 / 终点照常判定 |
| 不受伤 | `damagePlayer()` 在对话阶段直接返回 `false`（不掉血、不进入受伤硬直、不中断连击） |
| 界面 | 对话框右上角出现「对话阶段 · 敌人停手」徽章（`#dialog-phase`）；舞台与 HUD 加 `is-dialog-phase`（技能栏变暗、连击条隐藏）；触屏时对话框移到左上空白区，区域名牌 / 试炼徽章让到右侧按钮下方 |
| 跳过本段 | 对话框右下角「跳过本段 ▸▸」（`#dialog-skip`，触屏放大到约 67×31 CSS 像素）；跳过当前整段且**不收录**未读台词，直接接上队列下一段；相遇对话被跳过时伙伴同样加入同行 |
| 结束缓冲 | 对话结束（播完或跳过且队列为空）给豆豆 0.7 秒无敌缓冲（`invulnTimer = max(invulnTimer, 0.7)`），避免恢复战斗的瞬间被偷袭 |
| 剧情优先 | `_prioritizeDialogue()`：队列中非 lore 对话排到最前；若正在播 lore，立刻收起并接上剧情对话（Boss 初醒 / 二阶段 / 途中相遇时调用） |
| 抢先击败 Boss | `_onBossDefeated` 调用 `_skipDialogues([boss_*_intro, boss_*_phase2])`，未播完的初醒 / 执念台词不收录，「和解」`boss_*_outro` 立刻接上 |

### 2.1 对话总数（59 段）

| 类别 | 数量 | ID 规则 | 触发 | 收录 |
| --- | --- | --- | --- | --- |
| 世界（story） | 5 | `world_<levelId>` | 进入世界（未收录才触发） | 是 |
| 见闻（lore） | 15 | `lore_<levelId>_<regionId>` | 首次踏入区域（自动播放，**不冻结战斗**） | 是 |
| 伙伴（companion） | 24 | `travel_<levelId>_<cid>` 20 段 + `meet_<worldId>` 4 段 | 进入世界时每位出战伙伴各一段；途中相遇点触发 `meet_*` | 是 |
| 守护者（boss） | 15 | `boss_<code>_intro / _phase2 / _outro` | Boss 初醒 / 半血二阶段 / 战败 | 是 |
| 伙伴鼓励 | 每位出战伙伴 × 5 Boss | `cheer_<code>_<cid>` | Boss 二阶段（transient，**不冻结战斗**） | 否 |

`DIALOGUE_TOTAL = 59`；故事册（手册第 6 页签）同步显示 `n / 59`，类别计数 世界 5 / 见闻 15 / 伙伴 24 / 守护者 15。

---

## 3. 途中相遇与同行伙伴（Guest）

| 项目 | 设计 |
| --- | --- |
| 相遇点（`src/game/Encounters.js`） | forest → 苔苔 x=5110（古老遗迹平地，Boss 触发线 6040 之前）；ice → 霜霜 x=3590（冰柱回廊尽头 cp_3 旁）；volcano → 焰焰 x=2255（熔岩边境裂谷边）；sky → 云云 x=3480（群岛云台落点、cp_2 旁）；终章无相遇点 |
| 生成条件 | 进入关卡时：该世界伙伴尚未正式加入（不在 `save.companions`）且不在本关同行伙伴中 → `encounter = { ...def, state: 'waiting' }`；读档续玩时若 `run.guests` 已含该伙伴则不再生成 |
| 触发 | 豆豆与相遇点水平距离 ≤ `ENCOUNTER_RANGE = 78` → `state = 'talking'`，入队 `meet_<worldId>` 并 `_prioritizeDialogue()`（对话阶段生效，敌人停手） |
| 加入同行 | 相遇对话播完或跳过 → `_joinGuest(cid)`：`state = 'joined'`、加入 `guestCompanions`（若不在出战队伍）、设置助力计时器、飘字「X 加入了同行！」+ 粒子 + toast「X加入了同行！本关内它会一直陪着你（——现在可以三段跳了！）」、写 `save.run.guests`、刷新 HUD |
| 同行效果 | 跟随绘制（`Renderer` 6b 段，与出战伙伴一起绘制）；提供**同行助力**：苔苔治疗 / 霜霜护盾 / 焰焰余烬弹（`_aidList()`：终章 = 出战伙伴，其他世界 = 本关同行伙伴）；云云同行（出战或 guest）→ 三段跳（`_refreshMaxJumps()`，所有世界生效） |
| 持久化 | `save.run.guests`（`sanitizeRun` 去重、只留合法伙伴 id、最多 4 位）；离开关卡后清空；通关后该伙伴正式加入 `save.companions` 并进入出战队伍 |
| 等待表现 | `Renderer` 6c 段：相遇点绘制径向光圈 + 描边椭圆 + 伙伴像素画，`waiting` 时头顶「!」气泡；手册「伙伴」页未相遇卡片提示「在世界途中等待与你相遇」 |

---

## 4. 试炼难度（Trial）

| 项目 | 设计 |
| --- | --- |
| 通关次数 | `save.levels[id].clears`：首次通关记 1，之后每次通关 +1（`sanitizeLevelRecord`：`cleared` 为真时至少 1；未通关一律 0；旧存档 `cleared: true` 但无 `clears` → 补 1） |
| 试炼等级 | `getTrialTier(save, levelId)`：未通关 0；已通关 `min(5, max(1, clears))`（`MAX_TRIAL_TIER = 5`） |
| 生命倍率 | `tierHpMul(t) = 1 + 0.25t`（Lv.1 ×1.25、Lv.2 ×1.5、Lv.3 ×1.75、Lv.4 ×2、Lv.5 ×2.25）；Boss 生命 = `round(bossHp × 倍率)`、小怪生命 = `max(1, round(hp × 倍率))`（森林 Boss 18 → 23 / 41；史莱姆 2 → 3 / 5） |
| 奖励倍率 | `tierRewardMul(t) = 1 + 0.3t`；试炼 Lv.t 通关额外奖励 `trialBonus = round(基础奖励 × (倍率 - 1))`（Lv.1 +30%、Lv.5 +150%） |
| 结算 | `lastResult` 新增 `trialTier / trialBonus / clears / maxCombo`；奖励明细追加「试炼 Lv.n +N」；`rewardTotal = 基础 + trialBonus`，计入钱包 |
| HUD | `#hud-trial`「✦ 试炼 Lv.n」徽章（仅 `trial > 0` 显示），`title / aria-label` 写明敌人生命倍率与奖励加成 |
| 界面 | 手册关卡选择卡 `.level-trial`：已通关「已通关 n 次 · 当前 试炼 Lv.n（已达最高等级）· 敌人生命 ×X · 通关奖励 +Y%」；未通关 `.is-fresh`「首次挑战为标准难度；通关后再次挑战将开启「试炼 Lv.1」，每再通关一次试炼等级 +1（最高 Lv.5）」；世界地图已通关节点「最佳 X 分 · 试炼 Lv.n」；首页记录行追加「· 试炼 Lv.n」 |

---

## 5. 爽快战斗（Game Feel）

| 项目 | 设计 |
| --- | --- |
| 连击 | `combo = { count, timer, best }`：任意非 debug 命中 `count +1`、`timer = 2.4` 秒、`best` 取最大；`timer` 归零或豆豆受伤 → `count = 0` |
| 连击 HUD | `#hud-combo`：`count ≥ 2` 显示「连击 ×N」+ 剩余时间进度条（`scaleX(timer / 2.4)`）；`count ≥ 10` 进入炽热态（`is-hot`，橙色）；对话阶段隐藏 |
| 连击赞美 | 5 连「好手感！」、10 连「连击不断！」、20 连「势不可挡！」、35 连「传说级连击！」飘字 + 镜头轻震 |
| 返还冷却 | 尾击（melee）与冲撞（dash）命中：`attackCooldown = max(0, attackCooldown - 0.09)`，让连段更顺手 |
| 打击感 | 重击顿帧（尾击小怪 0.065s、冲撞 0.07s、尾击 Boss 0.03s）+ 屏震 + 贴地扩散冲击波（小怪 40、Boss 62、冲撞橙色） |
| 击破回馈 | 小怪被击败：收尾顿帧 0.035s + 更大冲击波（`maxRadius 52`）+ 粒子 + 飘字「击败！」 |
| Boss 破绽 | Boss 处于硬直 / 晕眩时被命中：飘字「破绽！」提示反击窗口 |
| 结算 | `lastResult.maxCombo` 记录本局最高连击 |

---

## 6. 手机适配（Mobile）

| 项目 | 设计 |
| --- | --- |
| 触屏缩放补偿 | `ViewportManager.update()` 写入 `--tb-boost = clamp(0.7 / scale, 1, 1.32)`；`viewport()` 返回 `scale / touchBoost / orientation / showHint / safe / stage*` |
| 触控按钮 | `body.is-touch .touch-left / .touch-right { transform: scale(var(--tb-boost)) }`：568×320 下 6 个按钮均 ≥ 49×49 CSS 像素且在视口内 |
| 小屏 HUD | `@media (max-height: 420px) and (orientation: landscape)`：右上按钮随 `--tb-boost` 放大到约 53×36 / 64×36 CSS 像素；区域名牌左移避让（`right: 348px`）；对话阶段区域名牌让到按钮下方（`top: 98px`） |
| 对话阶段布局 | 触屏：对话框移到左上空白区（`top: 100px; width: min(560px, 58%)`）；「跳过本段」按钮放大到约 67×31 CSS 像素；徽章在对话框上方；与统计栏 / 技能栏 / 右上按钮 / 区域名牌互不重叠 |
| 全屏 | HUD 右上「全屏 / 退出全屏」按钮（`#btn-fullscreen`，`aria-pressed`、`is-on` 高亮、`title` 说明）；`ViewportManager.toggleFullscreen / enterImmersive / exitImmersive / isFullscreen / getImmersive`（`fullscreen / locked / supported / lastAction / error`）；`fullscreenchange / webkitfullscreenchange` 同步状态 |
| 竖屏提示 | `#rotate-hint`：「全屏并尝试横屏」（`#btn-rotate-fullscreen`：`enterImmersive()` → 全屏 + 尝试 `screen.orientation.lock('landscape')`，状态行写明结果）与「仍然竖屏继续」（`#btn-rotate-continue`）；两个按钮 200×44 CSS 像素 |
| 手势与滚动 | 阻止 `gesturestart / gesturechange / gestureend / dblclick` 与触屏 `contextmenu`；`touchmove` 只放行 `.adv-body / .evo-right / .story-scroll / .panel-scroll` 内单指滚动，多指一律阻止；`button { touch-action: manipulation }`；可滚动面板 `touch-action: pan-y` |
| 视口与 PWA | `#viewport` 高度补 `height: var(--app-h, 100dvh)`；`index.html` 新增 `mobile-web-app-capable / apple-mobile-web-app-capable / apple-mobile-web-app-status-bar-style: black-translucent / format-detection: telephone=no` |

---

## 7. 验收标准（对应用户要求）

1. 对话阶段：世界旁白 / 同行对话 / 途中相遇 / 守护者对话播放时 `dialogPhase === true`：计时冻结、敌人与 Boss 停手、豆豆不受伤、HUD 出现「对话阶段 · 敌人停手」与「跳过本段」；结束或跳过后 0.7 秒无敌；见闻与鼓励台词不冻结战斗。
2. 途中相遇：每个世界（终章除外）途中有等待中的伙伴（光圈 + 「!」），走近触发 `meet_*` 对话（对话阶段），结束或跳过后以同行伙伴身份陪走完本关（跟随 + 助力 + 云云三段跳），`save.run.guests` 持久化；通关后正式加入。
3. 试炼难度：首次通关为标准难度（trial 0）；通关一次后 `trialTier = min(5, clears)`；敌人 / Boss 生命 ×`tierHpMul`、奖励 ×`tierRewardMul`；HUD 徽章、结算明细、关卡卡、地图节点、首页记录全部展示。
4. 爽快战斗：连击计数与 HUD、2.4 秒衰减、受伤清零、5 / 10 / 20 / 35 连赞美、尾击 / 冲撞返还 0.09 秒冷却、顿帧 + 冲击波 + 击破回馈、Boss「破绽！」。
5. 手机适配：568×320 横屏无溢出、触控目标 ≥ 48×48、HUD 不重叠、对话阶段布局不重叠、全屏进出与按钮状态同步、390×844 竖屏提示与「全屏并尝试横屏 / 仍然竖屏继续」。

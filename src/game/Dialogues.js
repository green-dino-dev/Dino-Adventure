// 5.0 心声回响：对话与故事数据（纯数据 + 纯函数，不依赖 DOM / Canvas）。
// 收录五类内容：
//   1) world_*   踏入每个世界时的旁白
//   2) lore_*    区域见闻（世界观碎片，进入对应区域时触发）
//   3) travel_*  同行伙伴在每个世界的对话（由当前出战伙伴决定）
//   3b) meet_*   6.0 关卡内与伙伴的相遇对话（走近等待中的伙伴时触发；对话结束后伙伴临时同行）
//   4) boss_*    四位守护者与枯寂的「初醒 / 执念（二阶段）/ 释怀（击败后）」三段故事
//   5) WORLD_LORE / EON_LORE / COMPANION_EPILOGUES：故事册、结局画面使用的静态文本
//
// 正典（与《最高创作与开发总授权书》一致）：
//   - 四大原初之力（VERDANT 生命 / GLACIA 寒冰 / IGNIS 火焰 / AETHER 天空）彼此依存、相互制约。
//   - 四大守护者原本深爱世界，却在漫长岁月里把美好的愿望变成了执念：
//       ROOTGUARD 怕生命消失 → 生命不再允许凋零；FROST TITAN 怕记忆被遗忘 → 记忆不再允许流动；
//       MAGMA BEAST 怕失去力量 → 火焰不再懂得转化；SKY SENTINEL 怕世界陷入混乱 → 天空不再允许自由。
//   - 四力失去制约、自然循环被破坏之后，枯寂（THE WITHERING）作为「失衡的回声」自然产生——
//     它不是守护者主动创造的，不是谁设计的，也不是 EON。
//   - EON 是循环里的第五种力量「归寂」（终结、沉静、遗忘、休眠、结束之后的新生），从来不是敌人。
//   - 豆豆的旅程不是消灭守护者，而是让他们重新找回内心的东西；守护者后来重新成为豆豆的伙伴，
//     与豆豆、四位小同行伙伴一起面对枯寂，让四力重新连接，让归寂回到属于自己的位置。

export const BOSS_CODES = Object.freeze(['moss', 'frost', 'lava', 'sky', 'eon']);

/** 世界 ↔ Boss 代号（终章沿用 4.0 的内部代号 eon 以保持存档 / 图鉴 / 测试兼容；显示名为「枯寂 · THE WITHERING」）。 */
export const WORLD_BOSS_CODE = Object.freeze({
  forest: 'moss',
  ice: 'frost',
  volcano: 'lava',
  sky: 'sky',
  genesis: 'eon',
});

/**
 * 说话者表：name 名字、role 身份小字、color/glow 主题色、kind 决定头像类型与提示音、glyph 头像字符。
 * 伙伴（苔苔 / 霜霜 / 焰焰 / 云云）的颜色与 Companions.js 保持一致。
 */
export const SPEAKERS = Object.freeze({
  dino: { key: 'dino', name: '豆豆', role: 'THE LITTLE ONE', color: '#63cf5c', glow: '#b6f5a8', kind: 'dino', glyph: '豆' },
  narrator: { key: 'narrator', name: '旁白', role: 'PRIMORDIA', color: '#ffd166', glow: '#fff0b8', kind: 'narrator', glyph: '✦' },
  moss: { key: 'moss', name: '苔苔', role: '叶背小苔龟 · 苔苔', color: '#63cf5c', glow: '#b6f5a8', kind: 'companion', glyph: '苔' },
  frost: { key: 'frost', name: '霜霜', role: '冰晶小狐 · 霜霜', color: '#5fc8f0', glow: '#d5f4ff', kind: 'companion', glyph: '霜' },
  ember: { key: 'ember', name: '焰焰', role: '小火蜥 · 焰焰', color: '#ff8a4c', glow: '#ffe1a1', kind: 'companion', glyph: '焰' },
  aeri: { key: 'aeri', name: '云云', role: '云端小雀 · 云云', color: '#8fd3ff', glow: '#ffffff', kind: 'companion', glyph: '云' },
  boss_moss: { key: 'boss_moss', name: '遗迹守卫 · 苔藓巨像', role: 'ROOTGUARD · 森林古树守护者', color: '#8a9a7a', glow: '#cfe8b8', kind: 'boss', glyph: '岩' },
  boss_frost: { key: 'boss_frost', name: '冰霜巨兽', role: 'FROST TITAN · 永冻冰川守护者', color: '#7fd0f2', glow: '#d5f4ff', kind: 'boss', glyph: '冰' },
  boss_lava: { key: 'boss_lava', name: '熔岩巨龙', role: 'MAGMA BEAST · 烈焰火山守护者', color: '#ff8a4c', glow: '#ffe1a1', kind: 'boss', glyph: '焰' },
  boss_sky: { key: 'boss_sky', name: '苍穹巨鹏', role: 'SKY SENTINEL · 苍穹守护者', color: '#8fd3ff', glow: '#e8f7ff', kind: 'boss', glyph: '羽' },
  boss_eon: { key: 'boss_eon', name: '枯寂 · THE WITHERING', role: '失衡的回声 · 不是敌人', color: '#c9a0ff', glow: '#e8dcff', kind: 'boss', glyph: '枯' },
  boss_shade: { key: 'boss_shade', name: '回响守卫 · 寂影', role: 'ECHO WARDEN · 源核的第一道回响', color: '#9a8cff', glow: '#d9d2ff', kind: 'boss', glyph: '影' },
  boss_eclipse: { key: 'boss_eclipse', name: '枯蚀使徒 · 黯潮', role: 'ECLIPSE HERALD · 归寂的潮汐', color: '#b07bd8', glow: '#e8d4ff', kind: 'boss', glyph: '潮' },
});

export const SPEAKER_KEYS = Object.freeze(Object.keys(SPEAKERS));

export function speakerOf(who) {
  return SPEAKERS[who] || SPEAKERS.narrator;
}

export const DIALOGUE_CATEGORIES = Object.freeze({
  story: '世界',
  lore: '见闻',
  companion: '伙伴',
  boss: '守护者',
});

/** 一行台词大约停留多久（秒）：按字数自适应，方便阅读又不会拖慢冒险。 */
export function lineDuration(text) {
  const len = String(text || '').length;
  return Math.min(6.6, Math.max(2.8, 1.7 + len * 0.085));
}

// ------------------------------------------------------------------ 世界篇章 · 守护者故事
// 这些是「故事册」里始终可以翻阅的世界观正文（不依赖是否触发过对话）。

export const WORLD_LORE = Object.freeze([
  {
    id: 'forest',
    chapter: '第一章',
    name: '微光森林',
    en: 'VERDANTIA',
    force: '生命之力',
    theme: '萌芽 · 希望 · 好奇',
    color: '#63cf5c',
    glow: '#b6f5a8',
    story:
      '远古翡翠森林是初生纪元最先醒来的地方。创世源核把生命之力交给这里的根系与苔藓，让每一寸土地都记得如何生长——发芽、繁茂、凋零、再发芽。可是森林的守护者 ROOTGUARD 太爱每一个生命，怕它们消失，便把一切都留在「最美好」的时刻。生命不再允许凋零，循环停了下来；失衡的枯寂，就是从这样的「停住」里悄悄长出来的。',
    boss: {
      code: 'moss',
      speaker: 'boss_moss',
      name: '遗迹守卫 · 苔藓巨像',
      en: 'MOSS COLOSSUS',
      epithet: 'ROOTGUARD · 森林古树守护者',
      story:
        '它曾是最温柔的守护者，看着幼苗长成巨树，也看着林间的动物出生、成长、衰老、离去。看得太久，它开始害怕失去——于是用根系把生命缠在最美的那一刻，森林看起来依旧繁盛，却不再更新。它忘了：爱不是占有，而是成全；真正的守护不是让生命永远停留，而是让生命拥有自由成长的权利。当豆豆告诉它「落下的叶子，会变成新的芽」，它终于愿意松开手。',
      quote: '……原来，松开手……不是失去……',
    },
  },
  {
    id: 'ice',
    chapter: '第二章',
    name: '冰雪洞穴',
    en: 'GLACIERA',
    force: '寒冰之力',
    theme: '沉淀 · 坚韧 · 记忆',
    color: '#5fc8f0',
    glow: '#d5f4ff',
    story:
      '永冻冰川是初生纪元保存记忆的地方。寒冰之力把季节的形状凝成冰晶，让走过的生命都留下痕迹。冰川的守护者 FROST TITAN 曾把所有故事抱在怀里，可它渐渐无法接受离别——它怕美好的记忆消失，便把时间冻住。记忆不再流动，冰越来越厚，过去成了生命走不出去的牢笼；失衡的枯寂，就在这份「舍不得」里蔓延开来。',
    boss: {
      code: 'frost',
      speaker: 'boss_frost',
      name: '冰霜巨兽',
      en: 'FROST BEHEMOTH',
      epithet: 'FROST TITAN · 永冻冰川守护者',
      story:
        '它见证过无数相遇、离别与重逢，却始终学不会告别。它把每一段记忆都冻进冰晶，以为只要时间停下，重要的人就不会离开。可被冻住的记忆不会发光，只会越来越沉。它忘了：珍惜过去，不意味着拒绝未来；真正的珍惜不是让时间停止，而是让美好的记忆继续陪伴生命前行。当冰晶里重新传出歌声，它终于愿意让春天走进来。',
      quote: '……冰化了……可我还记得……',
    },
  },
  {
    id: 'volcano',
    chapter: '第三章',
    name: '远古火山',
    en: 'IGNISIA',
    force: '火焰之力',
    theme: '勇气 · 创造 · 给予',
    color: '#ff8a4c',
    glow: '#ffe1a1',
    story:
      '烈焰火山是初生纪元的熔炉。火焰之力不只属于毁灭——它带来温暖，把旧的矿石锻成新的工具，把种子从沉睡里唤醒。火山的守护者 MAGMA BEAST 曾是世界上最充满活力的存在，可它慢慢开始害怕自己不够强大，于是不断追求更猛烈的火焰，用一次又一次的胜利证明自己的价值。火不再懂得转化，只剩无休止的燃烧；失衡的枯寂，也在灼热的焦躁里出现。',
    boss: {
      code: 'lava',
      speaker: 'boss_lava',
      name: '熔岩巨龙',
      en: 'MAGMA DRAGON',
      epithet: 'MAGMA BEAST · 烈焰火山守护者',
      story:
        '它曾是地心熔炉的守火者，用自己的体温为初生纪元带来温暖与创造。后来它只记得证明自己——火焰越烧越旺，炉心却越来越冷。它忘了：真正的强大不是证明自己，而是愿意给予；力量不是为了高高在上，而是为了保护、创造和帮助他人。当它把最暖的一簇火分给豆豆，它才想起：火最亮的时候，是照亮别人的时候。',
      quote: '……炉火……是为了照亮别人……才点的……',
    },
  },
  {
    id: 'sky',
    chapter: '第四章',
    name: '苍穹之境',
    en: 'AETHERIA',
    force: '天空之力',
    theme: '自由 · 连接 · 差异',
    color: '#8fd3ff',
    glow: '#e8f7ff',
    story:
      '苍穹之境是初生纪元用来做梦的地方。天空之力让云托起浮岛，让风把愿望带到远方，也让不同的生命在风里相遇。天空的守护者 SKY SENTINEL 曾最懂得自由，可它渐渐害怕冲突与混乱——它觉得只要所有生命都照着同一种秩序飞，世界就不会出错。于是风暴接管了天空，每一条路都只剩一条；失衡的枯寂，就在这片不再允许差异的风里成形。',
    boss: {
      code: 'sky',
      speaker: 'boss_sky',
      name: '苍穹巨鹏',
      en: 'SKY ROC',
      epithet: 'SKY SENTINEL · 苍穹守护者',
      story:
        '它曾相信不同的生命可以通过交流与合作彼此相连，于是把最远的消息都带回天空之心。可它越来越害怕不可预测的未来，开始用风暴替所有生命规定航线。它忘了：和平不是消灭差异，而是允许不同生命共同存在；真正的自由不是让所有生命服从自己，而是让每个生命都拥有自己的道路。当风暴散去，它又听见了风里各式各样的歌。',
      quote: '……原来……每一条路……都可以……通往天空……',
    },
  },
  {
    id: 'genesis',
    chapter: '终章',
    name: '生命源境',
    en: 'GENESIS SANCTUARY',
    force: '共生之力',
    theme: '循环 · 理解 · 共生',
    color: '#ffd166',
    glow: '#fff0b8',
    story:
      '生命源境是创世源核沉睡的地方，四力在这里交汇，再流向四个世界。枯寂在这里最浓——它不是谁制造出来的怪物，而是四力失衡之后自然生出的回声：当生命不允许凋零、记忆不允许流动、火焰不懂得转化、天空不允许自由，循环停了，枯寂就来了。而在循环的最后一环，还站着第五种力量——归寂 EON。它从来不是敌人。',
    boss: {
      code: 'eon',
      speaker: 'boss_eon',
      name: '枯寂 · THE WITHERING',
      en: 'THE WITHERING',
      epithet: '四力失衡后自然产生的回声',
      story:
        '枯寂不是守护者主动创造的，也不是某个恶人设计的，更不是 EON 本身。它只是失衡的回声——把「停住」当成了唯一不会失去的办法，于是让一切都不再变化。它无法被单纯的暴力解决，因为它是症状，不是病因。当四位守护者重新聚首、愿意面对自己曾造成的失衡，当豆豆和伙伴们把四力重新连在一起，枯寂便失去了存在的理由，慢慢退回循环里。',
      quote: '……四力……又连上了……那我……也该……回去了……',
    },
  },
]);

export function getWorldLore(worldId) {
  return WORLD_LORE.find((w) => w.id === worldId) || null;
}

export function getBossLore(code) {
  for (const w of WORLD_LORE) if (w.boss.code === code) return { ...w.boss, worldId: w.id, worldName: w.name, color: w.color };
  return null;
}

/** 第五种力量：EON · 归寂之力（故事册里的独立篇章，提醒玩家「归寂不是敌人，也不是枯寂」）。 */
export const EON_LORE = Object.freeze({
  name: 'EON · 归寂之力',
  en: 'EON · THE FIFTH FORCE',
  epithet: '终结 · 沉静 · 遗忘 · 休眠 · 结束之后的新生',
  color: '#c9a0ff',
  glow: '#e8dcff',
  glyph: '寂',
  story:
    'EON 是世界自然循环里的第五种力量。它代表终结、沉静、遗忘、休眠与生命循环——结束之后的新生。它不是邪恶的力量，不是世界的错误，更不是枯寂的制造者。生命需要开始，也需要结束；森林需要生长，也需要凋零；记忆需要被珍惜，也需要允许某些东西慢慢远去。没有终结，就没有新的开始。四力失衡时，「停住」成了回声里唯一的回响；可那并不是归寂——真正的归寂，是让该结束的结束、该休息的休息，然后才有新的开始。在终章里，EON 不再被当成敌人——它终于拥有了属于自己的位置。',
  quote: '……没有结束，就没有新的开始。',
});

/** 伙伴在结局画面里的「后来」。 */
export const COMPANION_EPILOGUES = Object.freeze({
  moss: '苔苔回到微光森林，把一路听来的故事讲给每一颗种子听。它还是有点胆小，但已经敢走在最前面了。',
  frost: '霜霜把旅途收集的故事一片片收进冰晶里，让记忆陪着生命继续往前走，而不是把时间停住。',
  ember: '焰焰不再急着证明自己，它把最暖的一簇火留给路过的旅人，也学会了在朋友面前说「我有点怕」。',
  aeri: '云云依旧爱往最高的云上飞，只是现在它知道：飞得再远，也有愿意等它回来的朋友。',
});

/** 结局画面最后一行：五章旅程的落点（生命需要生长也需要凋零……枯寂退去，归寂归位）。 */
export const ENDING_FINAL_LINE = '生命需要生长，也需要凋零；记忆需要保存，也需要释放；火焰需要燃烧，也需要创造；天空需要自由，也需要连接。枯寂退去，归寂归位——结束之后，总有新的开始。';

// ------------------------------------------------------------------ 对话脚本

function lines(pairs) {
  return pairs.map(([who, text]) => ({ who, text }));
}

/** 内部登记表（按 id 索引）。 */
const REGISTRY = {};

function register(def) {
  REGISTRY[def.id] = Object.freeze({
    category: 'story',
    worldId: null,
    companionId: null,
    ...def,
    lines: Object.freeze(def.lines.map((l) => Object.freeze(l))),
  });
  return def.id;
}

// ---- 1) 踏入每个世界时的旁白 ------------------------------------------------------------------

register({
  id: 'world_forest',
  category: 'story',
  worldId: 'forest',
  title: '微光森林 · 第一颗新芽',
  lines: lines([
    ['narrator', '微光森林，远古翡翠森林最年轻的一片绿叶。这里的生命之力本该四季轮转，可整片森林只见繁盛，不见一片落叶。'],
    ['narrator', '一只小恐龙睁开了眼睛。它叫豆豆——它还不知道，森林的守护者正把所有的生命紧紧攥在手里。'],
  ]),
});

register({
  id: 'world_ice',
  category: 'story',
  worldId: 'ice',
  title: '冰雪洞穴 · 冰封的记忆',
  lines: lines([
    ['narrator', '冰雪洞穴，永冻冰川的深处。寒冰之力把记忆凝成冰晶，可这里的冰越来越厚，连时间都被冻住了。'],
    ['narrator', '找到冰晶钥匙，解开晶柱结界——圣殿里，那位抱着整个过去的大兽，正等着有人告诉它：记忆不必靠冻结来保存。'],
  ]),
});

register({
  id: 'world_volcano',
  category: 'story',
  worldId: 'volcano',
  title: '远古火山 · 未熄的炉火',
  lines: lines([
    ['narrator', '远古火山，初生纪元的熔炉。火焰之力本该带来温暖与创造，如今却只剩下停不下来的灼烧。'],
    ['narrator', '越过熔岩裂谷，在火山口王座之上，最骄傲的守火者正等着一场能让它明白「力量为何而燃」的相遇。'],
  ]),
});

register({
  id: 'world_sky',
  category: 'story',
  worldId: 'sky',
  title: '苍穹之境 · 风的歌',
  lines: lines([
    ['narrator', '苍穹之境，初生纪元用来做梦的地方。风还在吹，浮岛却一块块碎裂——因为风暴替所有的翅膀规定了同一条航线。'],
    ['narrator', '乘着气流往上飞吧——天空之心，就藏在云海最深、风最暖的地方。'],
  ]),
});

register({
  id: 'world_genesis',
  category: 'story',
  worldId: 'genesis',
  title: '生命源境 · 很轻的回声',
  lines: lines([
    ['narrator', '生命源境，四力交汇之地。这里没有风，只有很轻的回声——枯寂在这里最浓。'],
    ['narrator', '四位守护者已经重新聚首。他们终于要一起面对：让世界失衡的，不只是枯寂，还有自己曾经放不下的执念。'],
  ]),
});

// ---- 2) 区域见闻（进入区域时触发一次） --------------------------------------------------------

const REGION_LORE = {
  forest: {
    sunlit: ['narrator', '阳光森林的叶子绿得发亮，却看不见一片落叶。老树灵说过：种子不怕黑，只怕忘了往光的方向长。'],
    mushroom: ['narrator', '蘑菇山谷的孢子记得远古时的雨。它们说，枯寂最先带走的是「变化」——先是落叶，然后是新芽。'],
    ruins: ['narrator', '遗迹的石门上刻着初生纪元的誓约：守护不为束缚，而为成全。苔藓巨像就站在誓约下面，根须缠了满满一地。'],
  },
  ice: {
    frostfield: ['narrator', '霜语冰原的风一遍遍念着很久以前的名字，怕自己忘了——可它已经很久没念出过新的名字了。'],
    pillars: ['narrator', '冰柱回廊的每一根冰柱里，都封着初生纪元的一小段季节。别惊醒它们，也别让它们一直睡着。'],
    sanctum: ['narrator', '晶柱圣殿的结界由冰晶钥匙开启。钥匙不是锁，是邀请——邀请被冻住的记忆重新流动。'],
  },
  volcano: {
    frontier: ['narrator', '熔岩边境的地面泛着红光。铁匠老炉说过：火不是用来怕的，是用来照亮路的。'],
    rift: ['narrator', '炽焰裂谷的岩浆河日夜奔流。它从地心出发，绕一大圈，最后还是会回到地心——就像勇气，用完了还会再长出来。'],
    crater: ['narrator', '火山口王座上空飘着火星。守火者一直坐在那里，把火烧得越来越旺，却忘了炉火原本是为什么点的。'],
  },
  sky: {
    cloudsea: ['narrator', '云海下面没有底，云海上面有风。风信使曾说：害怕的时候就抬头，天上总有路。'],
    isles: ['narrator', '漂浮群岛是初生纪元梦想的碎片。每一块岛都托着一个没做完的梦，等着有人来把它做完。'],
    ruins: ['narrator', '苍穹遗迹的柱子指向天空。天空之心就藏在那里，被一双害怕失去自由的大翅膀守着。'],
  },
  genesis: {
    hall: ['narrator', '寂静回廊里没有风。所有曾在这里走过的生命，都留下过一点回声。'],
    echo: ['narrator', '回响之径的根须连着四个世界。沿着它往前走，能听见森林、冰川、火山和云海的心跳——它们正在慢慢找回同一个节拍。'],
    core: ['narrator', '源核之心的光很轻，却照得到很远的地方。枯寂就盘踞在这里——它是失衡的回声，不是敌人。'],
  },
};

const REGION_TITLES = {
  forest: { sunlit: '阳光森林', mushroom: '蘑菇山谷', ruins: '古老遗迹' },
  ice: { frostfield: '霜语冰原', pillars: '冰柱回廊', sanctum: '晶柱圣殿' },
  volcano: { frontier: '熔岩边境', rift: '炽焰裂谷', crater: '火山口王座' },
  sky: { cloudsea: '云海', isles: '漂浮群岛', ruins: '苍穹遗迹' },
  genesis: { hall: '寂静回廊', echo: '回响之径', core: '源核之心' },
};

for (const worldId of Object.keys(REGION_LORE)) {
  for (const [regionId, pair] of Object.entries(REGION_LORE[worldId])) {
    register({
      id: `lore_${worldId}_${regionId}`,
      category: 'lore',
      worldId,
      title: `${WORLD_LORE.find((w) => w.id === worldId)?.name || worldId} · ${REGION_TITLES[worldId][regionId]}`,
      lines: lines([pair]),
    });
  }
}

// ---- 3) 同行伙伴对话（每个世界 × 每位伙伴，共 20 段） ------------------------------------------

const TRAVEL = {
  moss: {
    forest: ['苔苔 · 豆豆出生的地方', [
      ['moss', '原来这就是豆豆出生的地方呀。阳光落在叶子上，像在说早安。'],
      ['dino', '嗯，第一颗新芽就是在这里找到的。'],
    ]],
    ice: ['苔苔 · 雪下面的种子', [
      ['moss', '豆豆，雪下面有东西在动……是种子！它们只是睡着了，不是死了。'],
      ['dino', '那等我们找到冰晶钥匙，它们就会醒过来吗？'],
      ['moss', '会的。春天从来不迟到，只是路上有点滑。'],
    ]],
    volcano: ['苔苔 · 石头缝里的小芽', [
      ['moss', '好热呀……可是你看，石头缝里有小芽。它把根扎在灰里，等雨来。'],
      ['dino', '苔苔，你不怕火吗？'],
      ['moss', '怕。但我更想看看，小芽长出来是什么样子。'],
    ]],
    sky: ['苔苔 · 风种一片，我种一片', [
      ['moss', '云上面也能长东西吗？如果我有一片叶子落在浮岛上，会不会长成一座小花园？'],
      ['dino', '那就把叶子带上吧，等风帮你种下去。'],
      ['moss', '嗯！风种一片，我种一片。'],
    ]],
    genesis: ['苔苔 · 往光的方向长', [
      ['moss', '豆豆，这里好安静。安静得……让人想先深呼吸一下。'],
      ['dino', '苔苔，你紧张吗？'],
      ['moss', '有一点。不过我记得你说过，种子不怕黑，只怕忘了往光的方向长。我们往光那边走吧。'],
    ]],
  },
  frost: {
    forest: ['霜霜 · 会走路的雪', [
      ['frost', '树叶的影子在地上晃呀晃，像会走路的雪。原来绿，也可以这么安静。'],
      ['dino', '这是苔苔的家乡哦，它总是最先发现新芽。'],
    ]],
    ice: ['霜霜 · 冰晶的歌', [
      ['frost', '这里的冰晶，每一片我都记得。它们以前会唱歌，现在只剩下回音。'],
      ['dino', '那我们把光还给它。'],
      ['frost', '好。你跟在我后面，风雪我来挡。'],
    ]],
    volcano: ['霜霜 · 火与冰', [
      ['frost', '火和冰挨得这么近，居然没有互相讨厌。'],
      ['dino', '因为它们在同一个世界里呀。'],
      ['frost', '……那我们也算。'],
    ]],
    sky: ['霜霜 · 没有冻住的雪', [
      ['frost', '云是软的，像没有冻住的雪。原来雪在天上，是这个样子。'],
      ['dino', '喜欢吗？'],
      ['frost', '喜欢。等回到冰洞，我要把这个故事讲给那些冰晶听：雪还有另一种活法。'],
    ]],
    genesis: ['霜霜 · 安静的冷', [
      ['frost', '这里的冷，和冰洞不一样。冰洞的冷是白的，这里的冷……是安静的。'],
      ['dino', '霜霜，如果害怕，就靠我近一点。'],
      ['frost', '……嗯。这次换你保护大家，我替你看着背后。'],
    ]],
  },
  ember: {
    forest: ['焰焰 · 只许照亮', [
      ['ember', '原来苔苔的老家这么绿！我的火要是烧到树叶，它一定会唠叨很久吧。'],
      ['dino', '所以你只许照亮，不许乱烧哦。'],
      ['ember', '知——道——啦！'],
    ]],
    ice: ['焰焰 · 借你烤烤', [
      ['ember', '阿嚏！这鬼地方冷得要命……豆豆，你手冷不冷？我把火苗借你烤烤。'],
      ['dino', '焰焰，你自己别把冰面烤化了。'],
      ['ember', '化了正好，省得你们一直打滑！'],
    ]],
    volcano: ['焰焰 · 这里我熟', [
      ['ember', '喂，豆豆！这里我可熟了——那个喷口很坏，先泛红再喷火，别站它上面！'],
      ['dino', '谢谢焰焰，我们会小心的。'],
      ['ember', '还有！看到火灵别怕，它们只是脾气和我一样急了点。'],
    ]],
    sky: ['焰焰 · 被火照亮的云', [
      ['ember', '哇——风好大！火苗都快被吹歪啦！豆豆你快点跟上！'],
      ['dino', '焰焰，别离浮岛太远！'],
      ['ember', '知道啦！可是你看，云被火一照，金灿灿的！'],
    ]],
    genesis: ['焰焰 · 一簇小火苗', [
      ['ember', '这里黑漆漆的，我留一簇小火苗吧。不大，但够照亮你脚下。'],
      ['dino', '谢谢你，焰焰。你的火一直都很暖。'],
      ['ember', '哼，那当然！我可是把最暖的火分给你了。'],
    ]],
  },
  aeri: {
    forest: ['云云 · 森林的风', [
      ['aeri', '森林里的风好软呀，带着青草的味道。比云海上的风温柔多了。'],
      ['dino', '云云，你飞那么高，看得到森林的尽头吗？'],
      ['aeri', '看不到尽头，但是我听见风说：这里的叶子，很快就要重新落下来啦！'],
    ]],
    ice: ['云云 · 洞口的风笛', [
      ['aeri', '冰洞上面的天是一整块蓝，好干净。风从洞口钻进来，像在吹笛子。'],
      ['dino', '云云，飞高一点，替我们看看冰晶钥匙在哪里。'],
      ['aeri', '收到！我的眼睛可是天空给的！'],
    ]],
    volcano: ['云云 · 看不见的气流', [
      ['aeri', '火山的热气会往上跑，托着我的翅膀呢！原来这里也有看不见的气流。'],
      ['dino', '那是火焰的呼吸吧。'],
      ['aeri', '那我要和它做朋友！'],
    ]],
    sky: ['云云 · 更高的云', [
      ['aeri', '豆豆你看！云海上面还有更高的云！风说那边的晚霞最好看！'],
      ['dino', '云云，你飞得慢一点，我们跟不上啦。'],
      ['aeri', '好呀！那我托你一下，你也跳上来看看——三段跳，记住没有？'],
    ]],
    genesis: ['云云 · 暖的气流', [
      ['aeri', '生命源境上面没有天，只有光。可是风说，这里的气流是暖的。'],
      ['dino', '云云，等这一切结束，你想去哪里？'],
      ['aeri', '回天上呀！然后带你们一起去看最高的云。'],
    ]],
  },
};

for (const compId of Object.keys(TRAVEL)) {
  for (const worldId of Object.keys(TRAVEL[compId])) {
    const [title, pairs] = TRAVEL[compId][worldId];
    register({
      id: `travel_${worldId}_${compId}`,
      category: 'companion',
      worldId,
      companionId: compId,
      title,
      lines: lines(pairs),
    });
  }
}

// ---- 3b) 6.0 同行之心：关卡内与伙伴的相遇对话（走近等待中的伙伴时触发） ----------------------

register({
  id: 'meet_forest',
  category: 'companion',
  worldId: 'forest',
  companionId: 'moss',
  title: '苔苔 · 石墙后的相遇',
  lines: lines([
    ['narrator', '古老的石墙后面，一只背着嫩叶的小苔龟探出头来，又缩了回去——它好像在这里等了很久。'],
    ['moss', '你、你是豆豆吧？我、我是苔苔……我一直躲在这里，看着这些花，一朵都不敢让它们谢……'],
    ['dino', '你就是苔苔！别怕，我不是来摘花的。我要去见守护者，告诉它——花谢了，还会再开。'],
    ['moss', '……真的吗？那、那我跟你一起去！我虽然有点胆小，可是我的叶子能治伤！……我、我走在后面就好。'],
  ]),
});

register({
  id: 'meet_ice',
  category: 'companion',
  worldId: 'ice',
  companionId: 'frost',
  title: '霜霜 · 雪地上的故事',
  lines: lines([
    ['narrator', '冰柱回廊的尽头，一只冰晶小狐坐在雪地上，把一片霜花轻轻夹进随身的小本子里。'],
    ['frost', '……嘘。你听，这朵霜花在讲一个很老的故事。我想把它记下来，这样它就不会消失了。'],
    ['dino', '霜霜？你在收集故事呀。我叫豆豆——我要去见冰霜巨兽，帮它想起：珍惜过去，也可以迎接未来。'],
    ['frost', '……把故事记下来，是为了往前走吗？那……我把你的故事也记下来吧。我跟你一起走。'],
  ]),
});

register({
  id: 'meet_volcano',
  category: 'companion',
  worldId: 'volcano',
  companionId: 'ember',
  title: '焰焰 · 裂谷边的火苗',
  lines: lines([
    ['narrator', '炽焰裂谷边，一只小火蜥正对着喷口龇牙，尾巴尖上的火苗烧得噼啪作响。'],
    ['ember', '喂！你就是豆豆？这里超——级危险！不过我一点都不怕！……咳，你、你别站那么近啦，会烫到的！'],
    ['dino', '你就是焰焰吧？我正要去火山口见熔岩巨龙。它一直想证明自己最强，却忘了——真正的强大，是愿意给予。'],
    ['ember', '……哼，我、我懂一点点啦。走！我给你开路，我的余烬弹可准了！'],
  ]),
});

register({
  id: 'meet_sky',
  category: 'companion',
  worldId: 'sky',
  companionId: 'aeri',
  title: '云云 · 等风的浮空岛',
  lines: lines([
    ['narrator', '浮空岛的边缘，一只云端小雀追着一片被风吹起的云絮，绕着石柱转了三圈，才注意到有人来了。'],
    ['aeri', '哇！你是从下面爬上来的吗？好厉害！我是云云——我在等风，风说今天会有一个朋友从这里经过！'],
    ['dino', '你就是云云？我要去苍穹遗迹见苍穹巨鹏。它怕世界乱掉，就想让所有生命都按同一种方式飞。'],
    ['aeri', '那多没意思呀！不同的翅膀，就该飞不同的高度嘛！走，我托你一把——借你第三段跳！'],
  ]),
});

// ---- 4) 守护者与枯寂的三段故事：初醒 / 执念（二阶段）/ 释怀（击败后） --------------------------

register({
  id: 'boss_moss_intro',
  category: 'boss',
  worldId: 'forest',
  title: '苔藓巨像 · 初醒',
  lines: lines([
    ['narrator', '石门轰隆作响，一座披着青苔的巨像缓缓睁开了眼睛——它的根须缠满了整片遗迹，每一根都轻轻护着一株不让凋零的花。'],
    ['boss_moss', '……别过来……它们……都还……开着……'],
    ['dino', '你是森林的守护者 ROOTGUARD 吧？你怕它们消失，所以不让任何一片叶子落下。'],
    ['boss_moss', '……落下……就是……没有了……'],
    ['dino', '可落下的叶子会变成泥土，泥土里会长出新的芽。没有凋零，新的芽就找不到地方呀。'],
    ['boss_moss', '……新的……芽……？'],
  ]),
});

register({
  id: 'boss_moss_phase2',
  category: 'boss',
  worldId: 'forest',
  title: '苔藓巨像 · 执念',
  lines: lines([
    ['boss_moss', '……不行……不能……放开……一放开……就会……失去……'],
    ['dino', '你守着的不是叶子，是「不失去」的执念！松开手不是失去，是成全！'],
  ]),
});

register({
  id: 'boss_moss_outro',
  category: 'boss',
  worldId: 'forest',
  title: '苔藓巨像 · 松开手，长出新芽',
  lines: lines([
    ['narrator', '缠了千年的根须一根根松开。第一片叶子飘落下来，落在土里。'],
    ['boss_moss', '……原来……松开手……不是……失去……'],
    ['dino', '谢谢你守了这片森林这么久。现在，换我们来守护它。'],
    ['narrator', '巨像化作一座安静的石像，石缝里钻出一株嫩绿的新芽——森林的四季，重新开始流转。'],
  ]),
});

register({
  id: 'boss_frost_intro',
  category: 'boss',
  worldId: 'ice',
  title: '冰霜巨兽 · 初醒',
  lines: lines([
    ['narrator', '圣殿深处，冰晶巨兽从厚厚的冰层里抬起头，怀里紧紧抱着一块发光的冰晶。'],
    ['boss_frost', '……别碰……这是……最重要的……记忆……'],
    ['dino', '你是 FROST TITAN 吧？你怕美好的记忆消失，所以把时间都冻住了。'],
    ['boss_frost', '……冻住了……就……不会……忘……'],
    ['dino', '可冻住的记忆不会发光呀。记忆是拿来带在身上的，不是拿来锁住的。'],
    ['boss_frost', '……带在……身上……？'],
  ]),
});

register({
  id: 'boss_frost_phase2',
  category: 'boss',
  worldId: 'ice',
  title: '冰霜巨兽 · 执念',
  lines: lines([
    ['boss_frost', '……不行……化了……就……什么都没有了……'],
    ['dino', '化了不是消失——是让记忆重新流动起来！珍惜过去，不一定要拒绝未来呀！'],
  ]),
});

register({
  id: 'boss_frost_outro',
  category: 'boss',
  worldId: 'ice',
  title: '冰霜巨兽 · 冰化了，可我还记得',
  lines: lines([
    ['narrator', '冰晶巨兽慢慢收起了漫天风雪。厚厚的冰层化开，晶柱圣殿里重新响起细碎的歌。'],
    ['boss_frost', '……冰……化了……可我还……记得……'],
    ['dino', '记忆不会消失的，我们帮你带着，一起往前走。'],
    ['narrator', '它把一颗晶莹的冰晶轻轻放在豆豆脚边——冰晶里的歌，第一次传到了很远的地方。'],
  ]),
});

register({
  id: 'boss_lava_intro',
  category: 'boss',
  worldId: 'volcano',
  title: '熔岩巨龙 · 初醒',
  lines: lines([
    ['narrator', '火山口王座之上，一双熔金色的眼睛在滚滚热浪里睁开，火焰一层层往上蹿。'],
    ['boss_lava', '谁……敢踏入……我的炉心……！'],
    ['dino', '你是 MAGMA BEAST 吧？你把火烧得这么旺，是怕别人觉得你不够强大吗？'],
    ['boss_lava', '强大……才不会被……忘记……只有更猛的……火……才证明……我还在……'],
    ['dino', '可火最亮的时候，不是烧得最旺的时候，是照亮别人的时候呀。'],
  ]),
});

register({
  id: 'boss_lava_phase2',
  category: 'boss',
  worldId: 'volcano',
  title: '熔岩巨龙 · 执念',
  lines: lines([
    ['boss_lava', '烧……烧得更旺……只要……没人比得上我……'],
    ['dino', '真正的强大不是证明自己，而是愿意给予！你的火，可以拿来创造，拿来温暖大家！'],
  ]),
});

register({
  id: 'boss_lava_outro',
  category: 'boss',
  worldId: 'volcano',
  title: '熔岩巨龙 · 炉火为谁而燃',
  lines: lines([
    ['narrator', '熔岩巨龙垂下长颈，王座上的火光渐渐柔和，变成一跳一跳的暖金色。'],
    ['boss_lava', '……炉火……是为了照亮别人……才点的……我想起来了……'],
    ['dino', '把最暖的那一簇，留给路过的人吧。'],
    ['narrator', '巨龙把一缕温热的火种轻轻吹向豆豆，转身卧回炉心，像睡着了一样。'],
  ]),
});

register({
  id: 'boss_sky_intro',
  category: 'boss',
  worldId: 'sky',
  title: '苍穹巨鹏 · 初醒',
  lines: lines([
    ['narrator', '苍穹遗迹的风忽然停了。巨大的翅膀遮住了云海上的日光，风暴在它身后排成整齐的一列。'],
    ['boss_sky', '……风……要按……规矩……吹……这样……就不会……乱……'],
    ['dino', '你是 SKY SENTINEL 吧？你怕世界乱掉，所以让所有翅膀都飞同一条路。'],
    ['boss_sky', '……不同的路……会……撞在一起……会……乱……'],
    ['dino', '可是每只鸟想去的方向都不一样呀。允许不一样，大家才能一起飞得远。'],
  ]),
});

register({
  id: 'boss_sky_phase2',
  category: 'boss',
  worldId: 'sky',
  title: '苍穹巨鹏 · 执念',
  lines: lines([
    ['boss_sky', '……不行……只能……这样飞……谁都不许……乱……'],
    ['dino', '和平不是让大家都一样，是允许不同的翅膀一起飞！真正的自由，是每条路都能通向天空！'],
  ]),
});

register({
  id: 'boss_sky_outro',
  category: 'boss',
  worldId: 'sky',
  title: '苍穹巨鹏 · 每条路都通向天空',
  lines: lines([
    ['narrator', '飓风散去，巨鹏收起翅膀，落在苍穹遗迹最高的那根石柱上。'],
    ['boss_sky', '……原来……每一条路……都可以……通往……天空……'],
    ['dino', '谢谢你守着天空之心。以后，风会带着更多人的愿望飞上来的。'],
    ['narrator', '巨鹏仰头长鸣，把一枚洁白的风之羽送到豆豆面前——云海之上，重新吹起了四面八方的风。'],
  ]),
});

register({
  id: 'boss_eon_intro',
  category: 'boss',
  worldId: 'genesis',
  title: '枯寂 · 初醒',
  lines: lines([
    ['narrator', '生命源核前，一团紫金色的暗影缓缓升起。豆豆身后，四位重新找回初心的守护者并肩而立。'],
    ['boss_eon', '……停住……就不会……再失衡……'],
    ['dino', '你是枯寂吧。你不是谁制造出来的怪物——你是四力失衡之后，自然长出来的回声。'],
    ['boss_eon', '……停住……就不会……失去……'],
    ['dino', '可停住不等于归寂呀。真正的归寂，是让该结束的结束、该休息的休息——然后才有新的开始。'],
    ['boss_eon', '……新的……开始……？'],
  ]),
});

register({
  id: 'boss_eon_phase2',
  category: 'boss',
  worldId: 'genesis',
  title: '枯寂 · 执念',
  lines: lines([
    ['boss_eon', '……那就……都停下吧……只要……一切都……静下来……就不会……再失衡……'],
    ['dino', '四力已经在重新连上了！有我们在，有四位守护者在，循环不会停——你也要回到你该在的地方去！'],
  ]),
});

register({
  id: 'boss_eon_outro',
  category: 'boss',
  worldId: 'genesis',
  title: '枯寂 · 回声退回循环',
  lines: lines([
    ['narrator', '枯寂停在半空，紫色的暗影一点点退去。四位守护者并肩站在豆豆身后，四色光脉重新在源核里流动。'],
    ['boss_eon', '……四力……又连上了……那我……也该……回去了……'],
    ['dino', '谢谢你让我们看见失衡的样子。现在，回到循环里去吧——该结束的结束，该休息的休息。'],
    ['boss_eon', '……好……'],
    ['narrator', '枯寂化作一道很轻的回声，慢慢退回生命源核深处。归寂 EON 终于归位：结束之后，新的开始正悄悄发芽。'],
  ]),
});

// ---- 8.0 终章三位守护者：寂影 → 黯潮 → 枯寂 -----------------------------------------------------

register({
  id: 'boss_shade_intro',
  category: 'boss',
  worldId: 'genesis',
  title: '回响守卫 · 初醒',
  lines: lines([
    ['narrator', '源核之心的大门在身后合拢。第一道紫影从光脉里浮起——它不是枯寂，而是枯寂投下的第一道回响。'],
    ['boss_shade', '……止步……此处……不欢迎……流动……'],
    ['dino', '你就是回响守卫 · 寂影吧？你把归寂的回声挡在门外，是不想让别人听见它吗？'],
    ['boss_shade', '……回声……太吵……静下来……才不会……痛……'],
    ['dino', '可回声不是噪音呀。它是在提醒我们：有些声音，值得被听见。让我过去，我把你的话带进去。'],
  ]),
});

register({
  id: 'boss_shade_phase2',
  category: 'boss',
  worldId: 'genesis',
  title: '回响守卫 · 执念',
  lines: lines([
    ['boss_shade', '……那就……让你也……静下来……'],
    ['dino', '你的拳头里全是害怕。别怕——回声散了，你还在。'],
  ]),
});

register({
  id: 'boss_shade_outro',
  category: 'boss',
  worldId: 'genesis',
  title: '回响守卫 · 被听见并不吵',
  lines: lines([
    ['narrator', '寂影的轮廓在光里一点点淡去，化作一圈安静的回响沉入地面。'],
    ['boss_shade', '……原来……被听见……并不吵……'],
    ['dino', '谢谢你守在这里。剩下的路，我自己去走。'],
  ]),
});

register({
  id: 'boss_eclipse_intro',
  category: 'boss',
  worldId: 'genesis',
  title: '枯蚀使徒 · 初醒',
  lines: lines([
    ['narrator', '回廊尽头，暗紫色的潮水漫过石阶。枯蚀使徒 · 黯潮从潮心站起，四周的光脉一寸寸黯下去。'],
    ['boss_eclipse', '……潮水……会带走……所有的……疼……'],
    ['dino', '你是黯潮吧？你想用遗忘盖住伤口，可被潮水带走的东西，连美好的也一起没了。'],
    ['boss_eclipse', '……记得……太累……不如……不记得……'],
    ['dino', '累的时候可以歇一歇，但别把整颗心都交给潮水。我会把你冲走的东西，一样一样带回来。'],
  ]),
});

register({
  id: 'boss_eclipse_phase2',
  category: 'boss',
  worldId: 'genesis',
  title: '枯蚀使徒 · 执念',
  lines: lines([
    ['boss_eclipse', '……那就……一起……沉下去……'],
    ['dino', '潮水退去之后，礁石还在。我不会沉的！'],
  ]),
});

register({
  id: 'boss_eclipse_outro',
  category: 'boss',
  worldId: 'genesis',
  title: '枯蚀使徒 · 退潮之后',
  lines: lines([
    ['narrator', '黯潮退成一片浅浅的水洼，露出一枚被浪磨圆的紫色贝壳。'],
    ['boss_eclipse', '……退潮……之后……原来……还有……路……'],
    ['dino', '看，潮水退去不是失去，是让路重新露出来。前面就是源核了——最后一位，我自己去面对。'],
  ]),
});

// ---- 8.0 伙伴营地闲聊（可重复交谈，不冻结战斗、不必收录） ---------------------------------------

register({
  id: 'camp_forest',
  category: 'companion',
  worldId: 'forest',
  companionId: 'moss',
  onlyOnce: false,
  title: '苔苔的营地 · 歇一会儿',
  lines: lines([
    ['narrator', '营地的小灯暖融融的，四周安静得只剩虫鸣。苔苔趴在平台边朝豆豆招手。'],
    ['moss', '豆豆！这里是我搭的小营地，没有怪物会来——放心歇一会儿吧！'],
    ['moss', '森林的守护者其实不坏，它只是太怕失去叶子了。你见到它的时候，记得替我告诉它：新芽比落叶更值得期待。'],
    ['moss', '对了，看到路边发光的菱形小徽章别错过，那是旅途的纪念品，可以收进纪念堂哦！'],
  ]),
});

register({
  id: 'camp_ice',
  category: 'companion',
  worldId: 'ice',
  companionId: 'frost',
  onlyOnce: false,
  title: '霜霜的营地 · 暖一暖',
  lines: lines([
    ['narrator', '营地平台悬在冰湖上方，厚厚的绒毯把寒气挡在外面。霜霜正捧着一杯热腾腾的苔藓茶。'],
    ['frost', '呼……外面冷吧？来，暖一暖。这里没有雪怪，也没有暴风。'],
    ['frost', '霜冻把记忆冻住了，可冰化了不等于忘记——你替我告诉那头大兽：记忆是拿来带在身上的，不是拿来锁住的。'],
    ['frost', '还有，冰面很滑，冲刺比硬停更稳；在营地歇够了再出发也不迟。'],
  ]),
});

register({
  id: 'camp_volcano',
  category: 'companion',
  worldId: 'volcano',
  companionId: 'ember',
  onlyOnce: false,
  title: '焰焰的营地 · 纳凉台',
  lines: lines([
    ['narrator', '营地平台架在离火山口不远的高台上，四周出奇地凉快。焰焰正对着一小簇火苗发呆。'],
    ['ember', '嘿！这是我偷偷搭的纳凉台，连熔岩甲虫都爬不上来，安心坐！'],
    ['ember', '火山口那位大概还在拼命烧火，想让所有人觉得它很强……你告诉它，火照亮别人的时候才最亮。'],
    ['ember', '路边的纪念品徽章记得捡！我可攒了好多，等回去了咱们比一比谁的收藏多。'],
  ]),
});

register({
  id: 'camp_sky',
  category: 'companion',
  worldId: 'sky',
  companionId: 'aeri',
  onlyOnce: false,
  title: '云云的营地 · 等风来',
  lines: lines([
    ['narrator', '营地平台浮在两座岛之间的云隙上，风把云吹成软绵绵的台阶。云云正在这里等风。'],
    ['aeri', '哇，你找到这里啦！这里云最稳，没有雷云也没有飓风，是我最喜欢的地方！'],
    ['aeri', '云上的大鹏总觉得所有翅膀都得飞同一条路……你替我告诉它：不一样的翅膀，也能一起飞呀。'],
    ['aeri', '对了对了，发光的菱形纪念品在浮岛上到处都是，把它们的名字都记下来吧！'],
  ]),
});

register({
  id: 'camp_genesis',
  category: 'companion',
  worldId: 'genesis',
  companionId: 'moss',
  onlyOnce: false,
  title: '苔苔的营地 · 源核前夜',
  lines: lines([
    ['narrator', '这里是源核前最后的营地，回廊里的一切喧嚣都被挡在平台之外。苔苔把一盏小灯挂在灯柱上。'],
    ['moss', '豆豆，歇一会儿吧。前面就是源核之心了，三道回响都在等你。'],
    ['moss', '寂影、黯潮、枯寂——它们其实都是同一个声音：怕失去。你每打败一个，就多听懂一点它们想说的话。'],
    ['moss', '地上升起的紫色尖刺有规律地升降，看准空档再过去；会飞的幽火和地上的哨兵，也要记得绕开正面。'],
  ]),
});

// ------------------------------------------------------------------ 查询接口

export const DIALOGUES = Object.freeze(REGISTRY);
export const ALL_DIALOGUE_IDS = Object.freeze(Object.keys(REGISTRY));
export const DIALOGUE_TOTAL = ALL_DIALOGUE_IDS.length;

export function getDialogue(id) {
  return REGISTRY[id] || null;
}

export function listDialogues() {
  return ALL_DIALOGUE_IDS.map((id) => REGISTRY[id]);
}

export function getDialoguesByCategory(category) {
  return listDialogues().filter((d) => d.category === category);
}

/** 与某个世界相关的对话（该世界的旁白、见闻、伙伴对话与守护者三段故事）。 */
export function getDialoguesForWorld(worldId) {
  return listDialogues().filter((d) => d.worldId === worldId);
}

/** 某位伙伴的全部对话（五个世界）。 */
export function getCompanionDialogues(companionId) {
  return listDialogues().filter((d) => d.category === 'companion' && d.companionId === companionId);
}

/** 某位守护者（或枯寂）的三段故事：intro / phase2 / outro。 */
export function getBossDialogues(code) {
  return ['intro', 'phase2', 'outro'].map((part) => REGISTRY[`boss_${code}_${part}`]).filter(Boolean);
}

/** 测试与调试：统计已收录对话数量。 */
export function countSeenDialogues(save) {
  const seen = new Set(Array.isArray(save?.dialogSeen) ? save.dialogSeen : []);
  return ALL_DIALOGUE_IDS.filter((id) => seen.has(id)).length;
}

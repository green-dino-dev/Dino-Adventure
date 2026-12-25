// 4.0 伙伴同行系统：苔苔 MOSS、霜霜 FROST、焰焰 EMBER、云云 AERI。
// 每位伙伴在通关对应世界后与豆豆相遇并加入队伍；5.0「心声回响」起：
//   - 伙伴会说话：每个世界都有专属对话（见 Dialogues.js），有自己的小传、口头禅与鼓励台词；
//   - 每次出发最多携带 2 位伙伴（PARTY_LIMIT），可在「伙伴」手册里自由切换同行 / 待命；
//   - 同行伙伴会在所有关卡跟随豆豆、参与对话；源核之战中会释放各自的「同行助力」。
// 纯数据 + 纯函数，不依赖 DOM / Canvas（绘制函数除外）。

import { GROUND_TOP } from './levels/ForestLevel.js';

/** 每次出发最多携带的同行伙伴数量。 */
export const PARTY_LIMIT = 2;

export const COMPANIONS = Object.freeze([
  {
    id: 'moss',
    worldId: 'forest',
    name: '苔苔',
    en: 'MOSS',
    title: '叶背小苔龟',
    force: '生命之力',
    color: '#63cf5c',
    glow: '#b6f5a8',
    desc: '在微光森林的树根下醒来。走得很慢，却总是最先发现新芽；它相信没有什么地方是长不出叶子的。',
    story: '苔苔是微光森林里最慢、也最耐心的小家伙，乐观、善良，又有一点点胆小。它一直想成为勇敢的冒险家——曾在最冷的那年，把一颗差点睡过去的种子捂在壳下整整一个冬天。春天来的时候，种子发了芽，它却因为走得太慢没赶上森林的聚会。从那以后，它决定不再错过任何一个朋友，也不再让「怕」挡住自己的脚步。',
    quote: '种子不怕黑，只怕忘了往光的方向长。',
    daily: [
      '今天也慢慢走吧，我认得路边每一棵新芽。',
      '壳里有点挤……不过，装得下你的一份勇气。',
      '太阳照到叶子上的时候，我就觉得世界是暖的。',
    ],
    cheer: '豆豆，别怕！它只是把心关起来了，我们一起把它叫醒！',
    join: '通关第一章「微光森林」后同行',
    aid: { key: 'heal', name: '生命之叶', cooldown: 24, desc: '每 24 秒，在豆豆生命未满时为他恢复 1 点生命。' },
  },
  {
    id: 'frost',
    worldId: 'ice',
    name: '霜霜',
    en: 'FROST',
    title: '冰晶小狐',
    force: '寒冰之力',
    color: '#5fc8f0',
    glow: '#d5f4ff',
    desc: '在冰雪洞穴的冰晶里沉睡了许多年。它记得每一片雪花的形状，也记得要帮朋友挡住风雪。',
    story: '霜霜是从一枚冰晶里醒来的小狐，安静、细腻，喜欢把旅途里听见的故事一段段收好。它不常把心事说出口，却记得每一位朋友的喜好。它曾以为只要把记忆冻住，美好就不会离开——直到有人愿意陪它一起，重新去记起「暖」。',
    quote: '风雪我来挡，你只管往前走。',
    daily: [
      '风大的时候，记得躲到我身后。',
      '我把旅途里听见的故事，都收在尾巴尖上了。',
      '雪花有很多种形状，你最像最暖的那一种。',
    ],
    cheer: '豆豆，风雪越大，越要看准方向！',
    join: '通关第二章「冰雪洞穴」后同行',
    aid: { key: 'shield', name: '霜晶庇护', cooldown: 20, desc: '每 20 秒，为豆豆披上 1.2 秒的霜晶庇护，抵挡下一次伤害。' },
  },
  {
    id: 'ember',
    worldId: 'volcano',
    name: '焰焰',
    en: 'EMBER',
    title: '小火蜥',
    force: '火焰之力',
    color: '#ff8a4c',
    glow: '#ffe1a1',
    desc: '在烈焰火山的余烬里打了个盹。脾气有点急，却总是第一个冲到朋友身前，把最暖的火分给大家。',
    story: '焰焰是在火山灰里打了个盹的小火蜥，热情、冲动，又有点爱逞强。它总想证明自己是最厉害的，哪怕心里也会害怕。遇见豆豆以后，它第一次把火苗递出去，而不是扔出去——它嘴上还是很凶，却总把最暖的那一簇火留给朋友。',
    quote: '我可是把最暖的火分给你了！',
    daily: [
      '哼，我才没有在等你——火都烧旺了才来的！',
      '要是我发脾气了……你就提醒我一下，好不好？',
      '最暖的那簇火，我一直给你留着。',
    ],
    cheer: '它变招了！豆豆别怕，我替你盯着！',
    join: '通关第三章「烈焰火山」后同行',
    aid: { key: 'bolt', name: '余烬援护', cooldown: 10, desc: '每 10 秒，向最近的敌人或守护者射出 1 枚余烬弹（1 点伤害）。' },
  },
  {
    id: 'aeri',
    worldId: 'sky',
    name: '云云',
    en: 'AERI',
    title: '云端小雀',
    force: '天空之力',
    color: '#8fd3ff',
    glow: '#ffffff',
    desc: '在苍穹之境的风里学会了飞翔。它说天空没有尽头，所以朋友想去的地方，风都会帮忙托一下。',
    story: '云云是云海尽头孵出的小雀，自由、好奇，最喜欢往最高的云上飞。它不喜欢被束缚，也不爱走别人画好的路线。小时候它摔进云里很多次，是风一次次把它托起来，所以它相信：天空没有尽头，朋友想去的地方，风都会帮忙托一下——如果风忙不过来，就由它来托。',
    quote: '风说，往上飞吧，别怕！',
    daily: [
      '今天的风很好，要不要一起飞到云上面看看？',
      '我数过了，天上有九千朵云——好吧，可能没数完。',
      '别怕高，风托不住的时候，还有我呢。',
    ],
    cheer: '豆豆，它更快了，抓住它落地的空档！',
    join: '通关第四章「苍穹之境」后同行',
    aid: { key: 'jump', name: '风之托举', cooldown: 0, desc: '常驻：与云云同行时，豆豆在空中额外获得一次跳跃（可三段跳）。' },
  },
]);

export const COMPANION_IDS = Object.freeze(COMPANIONS.map((c) => c.id));

export function getCompanionDef(id) {
  return COMPANIONS.find((c) => c.id === id) || null;
}

/** 某个世界对应的伙伴（森林→苔苔、冰洞→霜霜、火山→焰焰、天空→云云）；终章没有新伙伴。 */
export function companionForWorld(worldId) {
  return COMPANIONS.find((c) => c.worldId === worldId) || null;
}

export function getCompanionState(save) {
  const owned = new Set(Array.isArray(save?.companions) ? save.companions : []);
  return COMPANIONS.map((c) => ({ ...c, joined: owned.has(c.id) }));
}

export function hasCompanion(save, id) {
  return Array.isArray(save?.companions) && save.companions.includes(id);
}

/** 玩家已拥有的伙伴（按固定顺序）。 */
export function joinedCompanionIds(save) {
  const owned = new Set(Array.isArray(save?.companions) ? save.companions : []);
  return COMPANION_IDS.filter((id) => owned.has(id));
}

// ------------------------------------------------------------------ 5.0 出战伙伴（最多 PARTY_LIMIT 只）

/** 把任意列表整理成合法的出战队伍：只保留已拥有伙伴、去重、最多 PARTY_LIMIT 位。 */
export function normalizeParty(party, ownedIds = COMPANION_IDS) {
  const owned = new Set(Array.isArray(ownedIds) ? ownedIds : []);
  const out = [];
  if (!Array.isArray(party)) return out;
  for (const id of party) {
    if (!owned.has(id) || out.includes(id)) continue;
    out.push(id);
    if (out.length >= PARTY_LIMIT) break;
  }
  return out;
}

/**
 * 默认出战队伍：取最近加入的至多两位伙伴。
 * 新存档为空；老存档（4.0 及更早）没有 party 字段时用它补齐——四位伙伴都在时默认是焰焰 + 云云。
 */
export function defaultParty(ownedIds) {
  const owned = Array.isArray(ownedIds) ? ownedIds.filter((id) => COMPANION_IDS.includes(id)) : [];
  const ordered = COMPANION_IDS.filter((id) => owned.includes(id));
  return ordered.slice(-PARTY_LIMIT);
}

/** 当前存档的出战队伍（读取 save.party；缺省/为空时回退到默认队伍）。 */
export function getParty(save) {
  const owned = joinedCompanionIds(save);
  if (!owned.length) return [];
  const raw = Array.isArray(save?.party) ? normalizeParty(save.party, owned) : [];
  return raw.length ? raw : defaultParty(owned);
}

/** 直接写入出战队伍（返回整理后的结果）。 */
export function setParty(save, ids) {
  const owned = joinedCompanionIds(save);
  const next = normalizeParty(ids, owned);
  save.party = next;
  return next;
}

/** 新伙伴加入时自动安排同行：未满则直接加入，已满则由新伙伴接替最早加入的那一位。 */
export function addCompanionToParty(save, id) {
  if (!hasCompanion(save, id)) return getParty(save);
  const owned = joinedCompanionIds(save);
  const party = getParty(save);
  if (party.includes(id)) {
    save.party = normalizeParty(party, owned);
    return save.party;
  }
  if (party.length < PARTY_LIMIT) party.push(id);
  else {
    party.shift();
    party.push(id);
  }
  save.party = normalizeParty(party, owned);
  return save.party;
}

/**
 * 在「伙伴」手册里切换某位伙伴的同行状态。
 * 返回 { ok, party } 或 { ok:false, reason: 'not-owned' | 'full' | 'min' }。
 */
export function togglePartyMember(save, id) {
  const owned = joinedCompanionIds(save);
  if (!owned.includes(id)) return { ok: false, reason: 'not-owned', party: getParty(save) };
  const party = getParty(save);
  if (party.includes(id)) {
    if (party.length <= 1) return { ok: false, reason: 'min', party };
    save.party = party.filter((cid) => cid !== id);
    return { ok: true, party: save.party };
  }
  if (party.length >= PARTY_LIMIT) return { ok: false, reason: 'full', party };
  save.party = [...party, id];
  return { ok: true, party: save.party };
}

/** 出战队伍的可读名字，例如「焰焰、云云」。 */
export function partyNames(party, separator = '、') {
  return (Array.isArray(party) ? party : []).map((id) => getCompanionDef(id)?.name || id).join(separator);
}

const TAU = Math.PI * 2;

/**
 * 像素小精灵绘制：以脚底坐标 (footX, footY) 为锚点，p 为像素尺寸（默认 2，跟随玩家身后时更小）。
 * 四位伙伴共用同一个锚点约定，方便在关卡里跟随与在手册里展示。
 */
export function drawCompanion(ctx, id, footX, footY, time = 0, facing = 1, p = 2, options = {}) {
  const bob = options.fly ? Math.sin(time * 3.4 + (options.phase || 0)) * 4 : Math.abs(Math.sin(time * 5.2 + (options.phase || 0))) * 1.6;
  const flick = Math.sin(time * 9 + (options.phase || 0));
  ctx.save();
  ctx.translate(Math.round(footX), Math.round(footY + bob));
  ctx.scale(facing < 0 ? -p : p, p);
  const R = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  if (id === 'moss') {
    // 苔苔：叶背小苔龟 —— 圆滚滚的青苔龟壳 + 头顶两片嫩叶
    R(-9, -4, 18, 3, '#3f9a5a'); // 脚边阴影
    R(-6, -9, 3, 4, '#4fae63'); // 后脚
    R(3, -9, 3, 4, '#4fae63'); // 前脚
    R(-10, -18, 20, 10, '#4da35f'); // 壳底
    R(-9, -22, 18, 6, '#6ebf72'); // 壳顶
    R(-7, -25, 14, 4, '#95dc8a'); // 壳脊高光
    R(-6, -19, 5, 5, '#3c8a52'); // 壳纹
    R(2, -19, 5, 5, '#3c8a52');
    R(-11, -16, 6, 7, '#7fd07b'); // 头
    R(-12, -14, 3, 3, '#7fd07b'); // 鼻尖
    R(-9, -14, 2, 2, '#1f3a28'); // 眼
    R(-1, -28, 2, 4, '#3f9a5a'); // 嫩芽茎
    R(-5, -31, 5, 3, '#b6f5a8'); // 左叶
    R(0, -32, 5, 3, '#8fe39a'); // 右叶
    R(-8, -3, 16, 2, 'rgba(30,70,40,0.35)');
  } else if (id === 'frost') {
    // 霜霜：冰晶小狐 —— 浅蓝狐身 + 白尾尖 + 额前冰晶
    R(-8, -8, 16, 8, 'rgba(30,60,100,0.25)');
    R(-7, -11, 3, 5, '#bfe9ff'); // 后腿
    R(4, -11, 3, 5, '#bfe9ff'); // 前腿
    R(-8, -17, 15, 8, '#7fd0f2'); // 身体
    R(-8, -14, 12, 4, '#d5f4ff'); // 肚皮
    R(5, -21, 9, 9, '#8fd9f7'); // 头
    R(8, -16, 4, 3, '#e8fbff'); // 吻部
    R(4, -25, 3, 5, '#a9e6ff'); // 左耳
    R(11, -25, 3, 5, '#a9e6ff'); // 右耳
    R(6, -24, 2, 2, '#5faed4'); // 耳内
    R(8, -19, 2, 2, '#1d3550'); // 眼
    R(11, -17, 2, 1.5, '#1d3550'); // 鼻
    R(-14, -22 - Math.round(Math.abs(flick) * 2), 8, 7, '#a9e6ff'); // 大尾巴
    R(-16, -24 - Math.round(Math.abs(flick) * 2), 4, 5, '#ffffff'); // 尾尖
    R(7, -29, 3, 5, '#d5f4ff'); // 额前冰晶
    R(8, -31, 1.5, 2, '#ffffff');
  } else if (id === 'ember') {
    // 焰焰：小火蜥 —— 橙红小蜥蜴 + 头顶飘动的小火苗 + 尾巴尖火
    R(-7, -8, 14, 8, 'rgba(60,20,10,0.25)');
    R(-6, -11, 3, 5, '#e06a34'); // 后腿
    R(3, -11, 3, 5, '#e06a34'); // 前腿
    R(-8, -17, 17, 8, '#f27a3f'); // 身体
    R(-6, -14, 11, 4, '#ffd08a'); // 肚皮
    R(-13, -19, 6, 3, '#ff8a4c'); // 尾巴根
    R(-16, -23, 4, 5, '#ff6a2f'); // 尾巴尖
    R(-17, -27 - Math.round(Math.abs(flick) * 2), 3, 4, '#ffe1a1'); // 尾焰
    R(4, -22, 9, 8, '#ff8a4c'); // 头
    R(9, -17, 4, 3, '#ffd08a'); // 吻部
    R(11, -18, 1.5, 1.5, '#3a1a0e'); // 鼻
    R(6, -19, 2, 2, '#3a1a0e'); // 眼
    R(4, -26, 3, 4, '#ffb347'); // 背棘
    R(8, -25, 3, 4, '#ffb347');
    R(6, -31 - Math.round(Math.abs(flick) * 2), 3, 5, '#ffe27a'); // 头顶火苗
    R(7, -33 - Math.round(Math.abs(flick) * 2), 1.5, 2.5, '#ffffff');
  } else {
    // 云云：云端小雀 —— 奶白小团雀 + 淡蓝大翼 + 风之尾羽
    const flap = flick > 0 ? -2 : 2;
    R(-8, -6, 12, 6, 'rgba(30,50,90,0.22)');
    R(-13, -22 + flap, 9, 7, '#bfe6ff'); // 远侧翼
    R(-7, -19, 14, 9, '#ffffff'); // 身体
    R(-8, -14, 10, 4, '#dcefff'); // 肚皮
    R(4, -24, 8, 8, '#ffffff'); // 头
    R(10, -20, 3, 2.5, '#ffd166'); // 小喙
    R(6, -21, 2, 2, '#1d3550'); // 眼
    R(3, -26, 3, 3, '#dcefff'); // 头顶羽
    R(1, -30 + flap, 10, 6, '#a9dcff'); // 近侧翼
    R(1, -30 + flap, 10, 2, '#e8f7ff'); // 翼缘高光
    R(-16, -21, 7, 3, '#bfe6ff'); // 尾羽
    R(-18, -24, 5, 2, '#e8f7ff');
    R(-18, -18, 5, 2, '#dcefff');
  }
  ctx.restore();
}

/** 伙伴在「生命源境」中跟随豆豆的相对站位（x 偏移、y 偏移、是否飞行、相位）。 */
export const COMPANION_SLOTS = Object.freeze({
  moss: { dx: -62, dy: 0, fly: false, phase: 0.0 },
  frost: { dx: 56, dy: 0, fly: false, phase: 1.7 },
  ember: { dx: -34, dy: -4, fly: false, phase: 3.1 },
  aeri: { dx: 30, dy: -58, fly: true, phase: 4.4 },
});

/** 用于快照与测试：固定从地面起算的伙伴站位高度。 */
export function companionFootY(c, dino) {
  const slot = COMPANION_SLOTS[c.id] || { dy: 0 };
  return (c.fly ? dino.y + 22 : GROUND_TOP) + slot.dy;
}

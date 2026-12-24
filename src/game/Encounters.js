// 6.0 同行之心：关卡内的伙伴相遇点。
// 每个世界（终章除外）都有一位尚未加入的伙伴在途中等待：走近即触发「相遇对话」，
// 对话期间世界进入「对话阶段」（敌人停手），对话结束后伙伴以「同行伙伴（guest）」身份
// 陪豆豆走完这一关——跟随、提供同行助力，通关后正式加入队伍。
//
// 相遇点都选在 Boss 触发线之前、地面平坦且远离尖刺 / 深坑 / 巡逻障碍的位置：
//   forest  5110：古老遗迹的平地（避开 4830–5170 蘑菇平台与 5040 附近的史莱姆，Boss 触发线 6040 之前）
//   ice     3590：冰柱回廊尽头的检查点 cp_3（3580）旁（避开 3660 冰柱落点与 3760 冰刺）
//   volcano 2255：熔岩边境的裂谷边（避开 2360 落石、2420 地脉喷口与 2260 高台）
//   sky     3480：群岛云台落点旁、检查点 cp_2（3500）附近（避开 3620 雷云与 3760 风之羽）

import { WORLD } from './config.js';

/** x 为伙伴站立的地面中心坐标；groundY 用于渲染时把伙伴放在地面上。 */
export const ENCOUNTERS = Object.freeze({
  forest: Object.freeze({ worldId: 'forest', companionId: 'moss', x: 5110, dialogueId: 'meet_forest' }),
  ice: Object.freeze({ worldId: 'ice', companionId: 'frost', x: 3590, dialogueId: 'meet_ice' }),
  volcano: Object.freeze({ worldId: 'volcano', companionId: 'ember', x: 2255, dialogueId: 'meet_volcano' }),
  sky: Object.freeze({ worldId: 'sky', companionId: 'aeri', x: 3480, dialogueId: 'meet_sky' }),
});

/** 玩家与伙伴相距多少像素以内触发相遇对话。 */
export const ENCOUNTER_RANGE = 78;

export function getEncounter(worldId) {
  return ENCOUNTERS[worldId] || null;
}

/** 某位伙伴的相遇点定义（伙伴手册用来提示「在哪里等待」）。 */
export function getEncounterByCompanion(companionId) {
  return Object.values(ENCOUNTERS).find((e) => e.companionId === companionId) || null;
}

/** 伙伴站立点的脚底 y（地面高度）。 */
export function encounterFootY() {
  return WORLD.groundY;
}

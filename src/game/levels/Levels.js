// 关卡注册表：把「关卡定义（元数据 + 工厂函数）」与游戏逻辑解耦。
// 森林关卡直接复用既有 ForestLevel.js 的数据，零改动；冰雪洞穴使用 IceCaveLevel.js。

import { WORLD } from '../config.js';
import {
  REGIONS as FOREST_REGIONS,
  createLevelState as createForestState,
  getRegionIndex as getForestRegionIndex,
} from './ForestLevel.js';
import {
  ICE_REGIONS,
  ICE_WORLD_WIDTH,
  createIceCaveLevel,
  getIceRegionIndex,
} from './IceCaveLevel.js';

export const DEFAULT_LEVEL_ID = 'forest';

const DEFINITIONS = {
  forest: {
    id: 'forest',
    order: 1,
    name: '微光森林',
    chapter: '第一关 · 森林初探',
    en: 'FOREST EDITION',
    desc: '穿过阳光森林、蘑菇山谷与古老遗迹，击败遗迹守卫。',
    worldWidth: WORLD.width,
    theme: 'forest',
    hasBoss: true,
    crystalTotal: 0,
    music: 'game',
    regions: FOREST_REGIONS,
    getRegionIndex: getForestRegionIndex,
    createState: () => createForestState(),
    unlockHint: '',
  },
  ice: {
    id: 'ice',
    order: 2,
    name: '冰雪洞穴',
    chapter: '第二关 · 霜语冰窟',
    en: 'FROST CAVERN',
    desc: '在会打滑的冰面上稳住脚步，躲开坠落的冰柱，找到冰晶钥匙。',
    worldWidth: ICE_WORLD_WIDTH,
    theme: 'ice',
    hasBoss: false,
    crystalTotal: 1,
    music: 'ice',
    regions: ICE_REGIONS,
    getRegionIndex: getIceRegionIndex,
    createState: () => createIceCaveLevel(),
    unlockHint: '',
  },
};

export const LEVEL_IDS = Object.freeze(Object.keys(DEFINITIONS));

export function listLevels() {
  return LEVEL_IDS.map((id) => DEFINITIONS[id]);
}

export function getLevelDef(id) {
  return DEFINITIONS[id] || DEFINITIONS[DEFAULT_LEVEL_ID];
}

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
import {
  VOLCANO_REGIONS,
  VOLCANO_WORLD_WIDTH,
  createVolcanoLevel,
  getVolcanoRegionIndex,
} from './VolcanoLevel.js';
import {
  SKY_REGIONS,
  SKY_WORLD_WIDTH,
  createSkyLevel,
  getSkyRegionIndex,
} from './SkyLevel.js';
import {
  GENESIS_REGIONS,
  GENESIS_WORLD_WIDTH,
  createGenesisLevel,
  getGenesisRegionIndex,
} from './GenesisLevel.js';

export const DEFAULT_LEVEL_ID = 'forest';

const DEFINITIONS = {
  forest: {
    id: 'forest',
    order: 1,
    difficulty: 1,
    name: '微光森林',
    chapter: '第一关 · 森林初探',
    en: 'FOREST EDITION',
    desc: '穿过阳光森林、蘑菇山谷与古老遗迹，击败遗迹守卫。',
    worldWidth: WORLD.width,
    theme: 'forest',
    hasBoss: true,
    bossName: '遗迹守卫 · 苔藓巨像',
    bossHp: 18,
    parTime: 180,
    special: '在 03:00 内通关并集齐 8 颗星星果实',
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
    difficulty: 2,
    name: '冰雪洞穴',
    chapter: '第二关 · 霜语冰窟',
    en: 'FROST CAVERN',
    desc: '在会打滑的冰面上稳住脚步，找到冰晶钥匙，击败盘踞圣殿的冰霜巨兽。',
    worldWidth: ICE_WORLD_WIDTH,
    theme: 'ice',
    hasBoss: true,
    bossName: '冰霜巨兽',
    bossHp: 24,
    parTime: 240,
    special: '在 04:00 内通关并集齐 8 颗星星果实',
    crystalTotal: 1,
    music: 'ice',
    regions: ICE_REGIONS,
    getRegionIndex: getIceRegionIndex,
    createState: () => createIceCaveLevel(),
    unlockHint: '',
  },
  volcano: {
    id: 'volcano',
    order: 3,
    difficulty: 3,
    name: '远古火山',
    chapter: '第三关 · 熔心山口',
    en: 'EMBER VOLCANO',
    desc: '穿越熔岩裂谷与烈焰喷口，躲开落石与火灵，在火山口击败熔岩巨龙。',
    worldWidth: VOLCANO_WORLD_WIDTH,
    theme: 'volcano',
    hasBoss: true,
    bossName: '熔岩巨龙',
    bossHp: 34,
    parTime: 300,
    special: '在 05:00 内通关并集齐 8 颗星星果实',
    crystalTotal: 0,
    music: 'volcano',
    regions: VOLCANO_REGIONS,
    getRegionIndex: getVolcanoRegionIndex,
    createState: () => createVolcanoLevel(),
    unlockHint: '',
  },
  sky: {
    id: 'sky',
    order: 4,
    difficulty: 4,
    name: '苍穹之境',
    chapter: '第四关 · 云海圣境',
    en: 'AETHERIA',
    desc: '乘气流腾空、踏云台越谷，穿过云海与漂浮群岛，在苍穹遗迹击败苍穹巨鹏，寻找天空之心。',
    worldWidth: SKY_WORLD_WIDTH,
    theme: 'sky',
    hasBoss: true,
    bossName: '苍穹巨鹏',
    bossHp: 36,
    parTime: 360,
    special: '在 06:00 内通关并集齐 8 颗星星果实',
    crystalTotal: 0,
    music: 'sky',
    regions: SKY_REGIONS,
    getRegionIndex: getSkyRegionIndex,
    createState: () => createSkyLevel(),
    unlockHint: '',
  },
  genesis: {
    id: 'genesis',
    order: 5,
    difficulty: 5,
    name: '生命源境',
    chapter: '终章 · 生命源境',
    en: 'GENESIS SANCTUARY',
    desc: '穿过寂静回廊与回响之径，在生命源核前连续迎战回响守卫 · 寂影、枯蚀使徒 · 黯潮与枯寂 · THE WITHERING 三位守护者，让四力重归循环。',
    worldWidth: GENESIS_WORLD_WIDTH,
    theme: 'genesis',
    hasBoss: true,
    bossName: '枯寂 · THE WITHERING',
    bossHp: 40,
    parTime: 420,
    special: '在 07:00 内通关并集齐 8 颗星星果实',
    crystalTotal: 0,
    music: 'genesis',
    regions: GENESIS_REGIONS,
    getRegionIndex: getGenesisRegionIndex,
    createState: () => createGenesisLevel(),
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

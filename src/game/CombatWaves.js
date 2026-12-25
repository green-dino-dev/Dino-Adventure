// 7.0「纯战斗」遭遇战（Arena）编排：把每关从「一路走到 Boss」改成「区域清怪 → 遭遇战 → 休息 → 精英 → Boss」。
//
// 规则：
//   - 玩家越过 triggerX 时，在 lockX 处落下临时封锁，直到本场遭遇战所有波次清空才解除；
//   - 每场遭遇战 2 波，每波 2~3 只敌人，最后一波是精英压轴（elite: true，数值倍率见 Balance.js）；
//   - 所有坐标都取自该关卡已验证可站立的平地 / 原敌人巡逻区，且不越过 Boss 触发线、深坑与屏障；
//   - 触发点均位于最近检查点之后，读档时若检查点已在封锁线之后则视为已突破。
//
// 敌人规格字段与原关卡 buildEnemies 一致：
//   slime  { x, y, minX, maxX, speed, hp, drop }
//   bat    { cx, cy, ampX, ampY, speed, hp, drop }
//   frost  { x, y, hp, drop, range, cooldown }
//   ember  { cx, cy, range, cooldown, hp, drop }
//   magma  { x, y, minX, maxX, speed, hp, drop }
//   gale   { cx, cy, range, cooldown, hp, drop }
//   storm  { cx, cy, range, cooldown, hp, drop }
//   echo   { cx, cy, range, cooldown, hp, drop }

const G = 438; // GROUND_TOP(468) - 30（史莱姆贴地）
const MG = 436; // GROUND_TOP - 32（熔岩甲虫贴地）

export const ARENAS = Object.freeze({
  // ============================== 第一关 · 微光森林（2 场）
  forest: [
    {
      id: 'forest_a1',
      name: '林间伏击',
      triggerX: 360,
      lockX: 860,
      waves: [
        [
          { type: 'slime', x: 640, y: G, minX: 590, maxX: 838, speed: 46, hp: 2, drop: 2 },
          { type: 'slime', x: 760, y: G, minX: 660, maxX: 838, speed: 50, hp: 2, drop: 2 },
        ],
        [
          { type: 'slime', x: 620, y: G, minX: 560, maxX: 838, speed: 54, hp: 2, drop: 2 },
          { type: 'slime', x: 784, y: G, minX: 680, maxX: 838, speed: 58, hp: 2, drop: 2 },
          { type: 'bat', cx: 700, cy: 236, ampX: 54, ampY: 18, speed: 1.9, hp: 1, drop: 1 },
        ],
      ],
    },
    {
      id: 'forest_a2',
      name: '山谷围攻',
      triggerX: 2700,
      lockX: 3230,
      waves: [
        [
          { type: 'slime', x: 2880, y: G, minX: 2820, maxX: 3030, speed: 48, hp: 2, drop: 2 },
          { type: 'slime', x: 3060, y: G, minX: 2980, maxX: 3200, speed: 52, hp: 2, drop: 2 },
        ],
        [
          { type: 'slime', x: 2940, y: G, minX: 2820, maxX: 3200, speed: 54, hp: 2, drop: 2, elite: true },
          { type: 'slime', x: 3120, y: G, minX: 2980, maxX: 3200, speed: 56, hp: 3, drop: 2 },
          { type: 'bat', cx: 3020, cy: 180, ampX: 70, ampY: 20, speed: 2.0, hp: 1, drop: 1 },
        ],
      ],
    },
  ],

  // ============================== 第二关 · 冰雪洞穴（3 场，短图加密）
  ice: [
    {
      id: 'ice_a1',
      name: '冰面伏击',
      triggerX: 420,
      lockX: 1090,
      waves: [
        [
          { type: 'slime', x: 600, y: G, minX: 540, maxX: 800, speed: 44, hp: 2, drop: 2 },
          { type: 'slime', x: 760, y: G, minX: 640, maxX: 1000, speed: 48, hp: 2, drop: 2 },
        ],
        [
          { type: 'slime', x: 680, y: G, minX: 560, maxX: 1000, speed: 52, hp: 2, drop: 2 },
          { type: 'slime', x: 900, y: G, minX: 720, maxX: 1050, speed: 54, hp: 2, drop: 2 },
          { type: 'bat', cx: 800, cy: 215, ampX: 60, ampY: 18, speed: 1.8, hp: 1, drop: 1 },
        ],
      ],
    },
    {
      id: 'ice_a2',
      name: '雪原包围',
      triggerX: 1780,
      lockX: 2350,
      waves: [
        [
          { type: 'slime', x: 1900, y: G, minX: 1830, maxX: 2140, speed: 46, hp: 2, drop: 2 },
          { type: 'slime', x: 2080, y: G, minX: 1950, maxX: 2200, speed: 50, hp: 2, drop: 2 },
        ],
        [
          { type: 'slime', x: 1980, y: G, minX: 1880, maxX: 2250, speed: 52, hp: 2, drop: 2, elite: true },
          { type: 'slime', x: 2150, y: G, minX: 1980, maxX: 2280, speed: 52, hp: 3, drop: 2 },
          { type: 'bat', cx: 2000, cy: 205, ampX: 64, ampY: 20, speed: 1.9, hp: 1, drop: 1 },
        ],
      ],
    },
    {
      id: 'ice_a3',
      name: '冰晶哨卡',
      triggerX: 3900,
      lockX: 4160,
      waves: [
        [
          { type: 'slime', x: 3980, y: G, minX: 3920, maxX: 4120, speed: 48, hp: 2, drop: 2 },
          { type: 'slime', x: 4090, y: G, minX: 3980, maxX: 4130, speed: 52, hp: 2, drop: 2 },
        ],
        [
          { type: 'slime', x: 4040, y: G, minX: 3950, maxX: 4130, speed: 55, hp: 3, drop: 2 },
          { type: 'frost', x: 4100, y: 426, hp: 3, drop: 3, range: 340, cooldown: 2.5, elite: true },
        ],
      ],
    },
  ],

  // ============================== 第三关 · 远古火山（3 场）
  volcano: [
    {
      id: 'volcano_a1',
      name: '边境火线',
      triggerX: 300,
      lockX: 900,
      waves: [
        [
          { type: 'slime', x: 600, y: G, minX: 470, maxX: 840, speed: 46, hp: 2, drop: 2 },
          { type: 'slime', x: 760, y: G, minX: 600, maxX: 880, speed: 50, hp: 2, drop: 2 },
        ],
        [
          { type: 'slime', x: 700, y: G, minX: 560, maxX: 880, speed: 54, hp: 3, drop: 2 },
          { type: 'ember', cx: 760, cy: 232, range: 320, cooldown: 2.3, hp: 2, drop: 3 },
        ],
      ],
    },
    {
      id: 'volcano_a2',
      name: '裂谷夹击',
      triggerX: 1820,
      lockX: 2095,
      waves: [
        [
          { type: 'slime', x: 1910, y: G, minX: 1850, maxX: 2060, speed: 48, hp: 2, drop: 2 },
          { type: 'slime', x: 2030, y: G, minX: 1920, maxX: 2070, speed: 52, hp: 2, drop: 2 },
        ],
        [
          { type: 'ember', cx: 1990, cy: 224, range: 320, cooldown: 2.2, hp: 2, drop: 3, elite: true },
          { type: 'slime', x: 1960, y: G, minX: 1880, maxX: 2070, speed: 56, hp: 3, drop: 2 },
        ],
      ],
    },
    {
      id: 'volcano_a3',
      name: '山口前哨',
      triggerX: 2800,
      lockX: 3110,
      waves: [
        [
          { type: 'slime', x: 2880, y: G, minX: 2810, maxX: 3040, speed: 52, hp: 2, drop: 2 },
          { type: 'slime', x: 3020, y: G, minX: 2900, maxX: 3090, speed: 56, hp: 2, drop: 2 },
        ],
        [
          { type: 'slime', x: 2950, y: G, minX: 2850, maxX: 3080, speed: 56, hp: 3, drop: 2 },
          { type: 'ember', cx: 3000, cy: 226, range: 330, cooldown: 2.1, hp: 2, drop: 3 },
          { type: 'magma', x: 3060, y: MG, minX: 2900, maxX: 3090, speed: 74, hp: 3, drop: 3 },
        ],
      ],
    },
  ],

  // ============================== 第四关 · 苍穹之境（3 场）
  sky: [
    {
      id: 'sky_a1',
      name: '云海前哨',
      triggerX: 240,
      lockX: 770,
      waves: [
        [
          { type: 'slime', x: 470, y: G, minX: 300, maxX: 640, speed: 48, hp: 2, drop: 2 },
          { type: 'slime', x: 620, y: G, minX: 480, maxX: 740, speed: 52, hp: 2, drop: 2 },
        ],
        [
          { type: 'slime', x: 540, y: G, minX: 380, maxX: 740, speed: 55, hp: 3, drop: 2 },
          { type: 'gale', cx: 620, cy: 236, range: 320, cooldown: 2.2, hp: 2, drop: 3 },
        ],
      ],
    },
    {
      id: 'sky_a2',
      name: '浮岛雷云',
      triggerX: 1830,
      lockX: 2350,
      waves: [
        [
          { type: 'slime', x: 1960, y: G, minX: 1830, maxX: 2130, speed: 50, hp: 2, drop: 2 },
          { type: 'slime', x: 2120, y: G, minX: 1950, maxX: 2250, speed: 54, hp: 2, drop: 2 },
        ],
        [
          { type: 'slime', x: 2040, y: G, minX: 1900, maxX: 2250, speed: 56, hp: 3, drop: 2 },
          { type: 'storm', cx: 2060, cy: 132, range: 330, cooldown: 2.8, hp: 3, drop: 3 },
        ],
      ],
    },
    {
      id: 'sky_a3',
      name: '遗迹风眼',
      triggerX: 3540,
      lockX: 4070,
      waves: [
        [
          { type: 'gale', cx: 3660, cy: 228, range: 340, cooldown: 2.2, hp: 2, drop: 3 },
          { type: 'slime', x: 3760, y: G, minX: 3620, maxX: 3900, speed: 52, hp: 2, drop: 2 },
        ],
        [
          { type: 'storm', cx: 3780, cy: 132, range: 340, cooldown: 2.6, hp: 3, drop: 3, elite: true },
          { type: 'slime', x: 3880, y: G, minX: 3720, maxX: 3980, speed: 56, hp: 3, drop: 2 },
          { type: 'bat', cx: 3640, cy: 180, ampX: 64, ampY: 20, speed: 2.1, hp: 1, drop: 1 },
        ],
      ],
    },
  ],

  // ============================== 终章 · 生命源境（3 场）
  genesis: [
    {
      id: 'genesis_a1',
      name: '回廊伏兵',
      triggerX: 660,
      lockX: 1030,
      waves: [
        [
          { type: 'slime', x: 800, y: G, minX: 700, maxX: 980, speed: 50, hp: 3, drop: 2 },
          { type: 'echo', cx: 920, cy: 224, range: 330, cooldown: 2.3, hp: 3, drop: 3 },
        ],
        [
          { type: 'slime', x: 860, y: G, minX: 720, maxX: 1000, speed: 54, hp: 3, drop: 2 },
          { type: 'slime', x: 980, y: G, minX: 820, maxX: 1015, speed: 56, hp: 3, drop: 2 },
          { type: 'echo', cx: 780, cy: 218, range: 330, cooldown: 2.2, hp: 3, drop: 3 },
        ],
      ],
    },
    {
      id: 'genesis_a2',
      name: '回响夹击',
      triggerX: 2320,
      lockX: 2700,
      waves: [
        [
          { type: 'slime', x: 2440, y: G, minX: 2360, maxX: 2660, speed: 52, hp: 3, drop: 2 },
          { type: 'slime', x: 2580, y: G, minX: 2440, maxX: 2680, speed: 56, hp: 3, drop: 2 },
        ],
        [
          { type: 'slime', x: 2500, y: G, minX: 2380, maxX: 2680, speed: 56, hp: 4, drop: 2 },
          { type: 'echo', cx: 2560, cy: 220, range: 340, cooldown: 2.2, hp: 4, drop: 3 },
        ],
      ],
    },
    {
      id: 'genesis_a3',
      name: '源核守卫',
      triggerX: 3140,
      lockX: 3560,
      waves: [
        [
          { type: 'slime', x: 3240, y: G, minX: 3140, maxX: 3400, speed: 54, hp: 3, drop: 2 },
          { type: 'echo', cx: 3340, cy: 216, range: 340, cooldown: 2.1, hp: 4, drop: 3 },
        ],
        [
          { type: 'echo', cx: 3320, cy: 210, range: 340, cooldown: 2.0, hp: 4, drop: 3, elite: true },
          { type: 'slime', x: 3450, y: G, minX: 3300, maxX: 3530, speed: 58, hp: 4, drop: 2 },
          { type: 'slime', x: 3260, y: G, minX: 3160, maxX: 3440, speed: 56, hp: 4, drop: 2 },
        ],
      ],
    },
  ],
});

/** 返回某关的遭遇战定义列表（只读，运行时由 Game 复制成状态对象）。 */
export function getArenas(levelId) {
  return ARENAS[levelId] || [];
}

/** 统计：总波数 / 总敌人数 / 精英数（供文档、测试与平衡核对）。 */
export function arenaSummary(levelId) {
  let waves = 0;
  let enemies = 0;
  let elites = 0;
  for (const a of getArenas(levelId)) {
    waves += a.waves.length;
    for (const w of a.waves) {
      enemies += w.length;
      elites += w.filter((e) => e.elite).length;
    }
  }
  return { arenas: getArenas(levelId).length, waves, enemies, elites };
}

import type {
  DungeonInstance,
  DungeonZoneId,
  EnemyType,
  HerbKind,
  SafeCityInfo,
  WaystoneInfo,
  WorldBuilding,
  WorldMapData,
} from './types.ts';

export const TILE_GRASS = 0;
export const TILE_PATH = 1;
export const TILE_TREE = 2;
export const TILE_WALL = 3;
export const TILE_WATER = 4;
export const TILE_RUIN = 5;
export const TILE_SHRINE = 6;
export const TILE_LAVA = 7;
export const TILE_WAYSTONE = 8;
export const TILE_CRATE = 9;
export const TILE_CHEST = 10;
export const TILE_BRIDGE = 11;
export const TILE_SHOP = 12;
export const TILE_FROST = 13;
export const TILE_VOLCANIC = 14;
export const TILE_MOUNTAIN = 15;

export const TILE_SIZE = 48;
// 3x linear expansion vs 1800x1200 (9x world surface)
export const MAP_WIDTH = 5400;
export const MAP_HEIGHT = 3600;

export const OCEAN_WATER_Y = -0.35;

export type DetailedBiomeId =
  | 'meadows'
  | 'forest'
  | 'lakes'
  | 'canyon'
  | 'crystals'
  | 'tundra'
  | 'volcanic'
  | 'abyss';

export interface BiomeAnchor {
  id: DetailedBiomeId;
  name: string;
  levelRange: string;
  minLv: number;
  maxLv: number;
  cx: number;
  cy: number;
  radius: number;
  groundLayer: GroundBiomeLayer;
}

export const BIOME_ANCHORS: readonly BiomeAnchor[] = [
  {
    id: 'meadows',
    name: 'Praderas del Alba',
    levelRange: 'Nv. 1 – 20',
    minLv: 1,
    maxLv: 20,
    cx: 440,
    cy: 2860,
    radius: 560,
    groundLayer: 'grass',
  },
  {
    id: 'forest',
    name: 'Bosque Élfico Susurrante',
    levelRange: 'Nv. 20 – 100',
    minLv: 20,
    maxLv: 100,
    cx: 1280,
    cy: 2540,
    radius: 660,
    groundLayer: 'grass',
  },
  {
    id: 'lakes',
    name: 'Lagos Espejo y Cascadas Celestiales',
    levelRange: 'Nv. 100 – 250',
    minLv: 100,
    maxLv: 250,
    cx: 1040,
    cy: 1180,
    radius: 640,
    groundLayer: 'grass',
  },
  {
    id: 'canyon',
    name: 'Cañón del Viento y Ruinas Flotantes',
    levelRange: 'Nv. 250 – 500',
    minLv: 250,
    maxLv: 500,
    cx: 2280,
    cy: 2340,
    radius: 680,
    groundLayer: 'ruin',
  },
  {
    id: 'crystals',
    name: 'Páramo de Cristales y Minas Arcanas',
    levelRange: 'Nv. 500 – 850',
    minLv: 500,
    maxLv: 850,
    cx: 2660,
    cy: 1580,
    radius: 640,
    groundLayer: 'ruin',
  },
  {
    id: 'tundra',
    name: 'Tundra Helada y Picos Eternos',
    levelRange: 'Nv. 850 – 1250',
    minLv: 850,
    maxLv: 1250,
    cx: 2880,
    cy: 780,
    radius: 700,
    groundLayer: 'frost',
  },
  {
    id: 'volcanic',
    name: 'Cordillera Volcánica y Tierras de Magma',
    levelRange: 'Nv. 1250 – 1700',
    minLv: 1250,
    maxLv: 1700,
    cx: 3940,
    cy: 2140,
    radius: 760,
    groundLayer: 'volcanic',
  },
  {
    id: 'abyss',
    name: 'Abismo Carmesí y Trono del Rey Demonio',
    levelRange: 'Nv. 1700 – 2000',
    minLv: 1700,
    maxLv: 2000,
    cx: 4580,
    cy: 740,
    radius: 740,
    groundLayer: 'volcanic',
  },
];

// Elevation-Tiered Mirror Lakes & Cascading Waterfall Gorge in Biome 3
export const MIRROR_LAKE_UPPER = {
  cx: 1060,
  cy: 1255,
  radius: 86,
  waterY: 3.4,
  bedY: 2.15,
} as const;

export const MIRROR_LAKE_LOWER = {
  cx: 1060,
  cy: 1455,
  radius: 105,
  waterY: 0.0,
  bedY: -1.15,
} as const;

export const TUNDRA_FROZEN_LAKES: readonly { cx: number; cy: number; r: number; y: number }[] = [
  { cx: 2680, cy: 620, r: 64, y: 1.4 },
  { cx: 3140, cy: 740, r: 72, y: 1.6 },
];

export const VOLCANO_CRATERS: readonly {
  cx: number;
  cy: number;
  outerR: number;
  innerR: number;
  peakY: number;
  lavaY: number;
}[] = [
  { cx: 3680, cy: 1740, outerR: 135, innerR: 34, peakY: 14.5, lavaY: 9.2 },
  { cx: 4280, cy: 1840, outerR: 150, innerR: 38, peakY: 16.0, lavaY: 10.0 },
  { cx: 4160, cy: 2540, outerR: 120, innerR: 28, peakY: 12.8, lavaY: 7.8 },
];

export const DEMON_KING_CITADEL_BOUNDS = {
  x0: 4780,
  y0: 360,
  x1: 5040,
  y1: 660,
  centerTx: 4910,
  centerTy: 510,
  throneTx: 4940,
  throneTy: 490,
  plateauY: 6.8,
} as const;

export const DEMON_KING_SPAWN_TX = DEMON_KING_CITADEL_BOUNDS.throneTx;
export const DEMON_KING_SPAWN_TY = DEMON_KING_CITADEL_BOUNDS.throneTy;

// 7 Walled Safe Cities spread cleanly across the 8-biome 5400x3600 organic continent
// All existing IDs, inn names, waystone IDs and building layouts are preserved for save compatibility.
export const SAFE_CITIES: SafeCityInfo[] = [
  {
    id: 'city_alba',
    name: 'Aldea del Alba',
    region: 'Praderas del Alba',
    levelRange: 'Zona Segura · Nv. 1',
    x0: 348,
    y0: 2848,
    x1: 412,
    y1: 2912,
    centerTx: 380,
    centerTy: 2880,
    waystoneId: 'ws_town',
    shrineTx: 374,
    shrineTy: 2875,
    innName: 'Posada del Alba',
    accentColor: '#34d399',
  },
  {
    id: 'city_bruma',
    name: 'Villa de Bruma Verde',
    region: 'Bosque Élfico Susurrante',
    levelRange: 'Zona Segura · Nv. 20 – 100',
    x0: 1228,
    y0: 2528,
    x1: 1292,
    y1: 2592,
    centerTx: 1260,
    centerTy: 2560,
    waystoneId: 'ws_forest',
    shrineTx: 1254,
    shrineTy: 2555,
    innName: 'Posada del Roble',
    accentColor: '#4ade80',
  },
  {
    id: 'city_ceniza',
    name: 'Bastión de Ceniza',
    region: 'Lagos Espejo y Cascadas',
    levelRange: 'Zona Segura · Nv. 100 – 250',
    x0: 988,
    y0: 1048,
    x1: 1052,
    y1: 1112,
    centerTx: 1020,
    centerTy: 1080,
    waystoneId: 'ws_ashen',
    shrineTx: 1014,
    shrineTy: 1075,
    innName: 'Posada del Yunque',
    accentColor: '#38bdf8',
  },
  {
    id: 'city_crepusculo',
    name: 'Ciudadela del Crepúsculo',
    region: 'Cañón del Viento y Ruinas',
    levelRange: 'Zona Segura · Nv. 250 – 500',
    x0: 2288,
    y0: 2288,
    x1: 2352,
    y1: 2352,
    centerTx: 2320,
    centerTy: 2320,
    waystoneId: 'ws_ruins',
    shrineTx: 2314,
    shrineTy: 2315,
    innName: 'Posada de los Ecos',
    accentColor: '#a78bfa',
  },
  {
    id: 'city_escarcha',
    name: 'Puerto Escarcha',
    region: 'Tundra Helada y Picos',
    levelRange: 'Zona Segura · Nv. 850 – 1250',
    x0: 2828,
    y0: 788,
    x1: 2892,
    y1: 852,
    centerTx: 2860,
    centerTy: 820,
    waystoneId: 'ws_tundra',
    shrineTx: 2854,
    shrineTy: 815,
    innName: 'Posada Boreal',
    accentColor: '#38bdf8',
  },
  {
    id: 'city_carmesi',
    name: 'Fuerte Carmesí',
    region: 'Cordillera Volcánica',
    levelRange: 'Zona Segura · Nv. 1250 – 1700',
    x0: 3928,
    y0: 2148,
    x1: 3992,
    y1: 2212,
    centerTx: 3960,
    centerTy: 2180,
    waystoneId: 'ws_crimson',
    shrineTx: 3954,
    shrineTy: 2175,
    innName: 'Posada de Obsidiana',
    accentColor: '#f87171',
  },
  {
    id: 'city_vanguardia',
    name: 'Campamento del Umbral',
    region: 'Abismo Carmesí y Umbral',
    levelRange: 'Zona Segura · Nv. 1700 – 1950',
    x0: 4348,
    y0: 848,
    x1: 4412,
    y1: 912,
    centerTx: 4380,
    centerTy: 880,
    waystoneId: 'ws_citadel',
    shrineTx: 4374,
    shrineTy: 875,
    innName: 'Posada de la Vigilia',
    accentColor: '#fbbf24',
  },
];

const CITY_BASE_ELEVATION: Record<string, number> = {
  city_alba: 0.45,
  city_bruma: 1.45,
  city_ceniza: 4.1,
  city_crepusculo: 2.65,
  city_escarcha: 1.85,
  city_carmesi: 2.1,
  city_vanguardia: 4.6,
};

export const TOWN_SPAWN_TX = SAFE_CITIES[0].centerTx;
export const TOWN_SPAWN_TY = SAFE_CITIES[0].centerTy + 4;

// Preserve ALL 12 existing Waystone IDs + add new landmark waystones for Crystals & Cascades
export const WORLD_WAYSTONES: WaystoneInfo[] = [
  { id: 'ws_town', name: 'Aldea del Alba (Ciudad Segura)', tx: 380, ty: 2880, levelRange: 'Zona Segura · Nv. 1' },
  { id: 'ws_forest', name: 'Villa de Bruma Verde (Ciudad Segura)', tx: 1260, ty: 2560, levelRange: 'Nv. 20 – 100' },
  { id: 'ws_lake', name: 'Mirador de los Lagos Espejo', tx: 935, ty: 1455, levelRange: 'Nv. 100 – 250' },
  { id: 'ws_ashen', name: 'Bastión de Ceniza (Ciudad Segura)', tx: 1020, ty: 1080, levelRange: 'Nv. 100 – 250' },
  { id: 'ws_caldera', name: 'Cascadas Celestiales del Norte', tx: 1185, ty: 1255, levelRange: 'Nv. 150 – 260' },
  { id: 'ws_ruins', name: 'Ciudadela del Crepúsculo (Ciudad Segura)', tx: 2320, ty: 2320, levelRange: 'Nv. 250 – 500' },
  { id: 'ws_sunken', name: 'Garganta del Viento Antiguo', tx: 2140, ty: 2040, levelRange: 'Nv. 350 – 560' },
  { id: 'ws_crystals', name: 'Minas Arcanas de Cristal', tx: 2660, ty: 1580, levelRange: 'Nv. 500 – 850' },
  { id: 'ws_tundra', name: 'Puerto Escarcha (Ciudad Segura)', tx: 2860, ty: 820, levelRange: 'Nv. 850 – 1250' },
  { id: 'ws_glacier', name: 'Cumbre Glaciar Eterna', tx: 3260, ty: 610, levelRange: 'Nv. 1000 – 1250' },
  { id: 'ws_crimson', name: 'Fuerte Carmesí (Ciudad Segura)', tx: 3960, ty: 2180, levelRange: 'Nv. 1250 – 1700' },
  { id: 'ws_citadel', name: 'Campamento del Umbral (Ciudad Segura)', tx: 4380, ty: 880, levelRange: 'Nv. 1700 – 1950' },
  { id: 'ws_throne', name: 'Puertas del Rey Demonio', tx: 4725, ty: 615, levelRange: 'Nv. 1950 – 2000' },
];

const CITY_THEMES: Record<
  string,
  { roof1: string; trim1: string; roof2: string; trim2: string; wall: string }
> = {
  city_alba: { roof1: '#b45309', trim1: '#fde68a', roof2: '#1d4ed8', trim2: '#93c5fd', wall: '#d6d3d1' },
  city_bruma: { roof1: '#15803d', trim1: '#bbf7d0', roof2: '#854d0e', trim2: '#fde047', wall: '#d6d3d1' },
  city_ceniza: { roof1: '#0e7490', trim1: '#a5f3fc', roof2: '#57534e', trim2: '#fdba74', wall: '#cbd5e1' },
  city_crepusculo: { roof1: '#4338ca', trim1: '#c4b5fd', roof2: '#6d28d9', trim2: '#ddd6fe', wall: '#cbd5e1' },
  city_escarcha: { roof1: '#0369a1', trim1: '#bae6fd', roof2: '#0f766e', trim2: '#99f6e4', wall: '#e2e8f0' },
  city_carmesi: { roof1: '#991b1b', trim1: '#fca5a5', roof2: '#7f1d1d', trim2: '#fde047', wall: '#a8a29e' },
  city_vanguardia: { roof1: '#78350f', trim1: '#fef08a', roof2: '#3f3f46', trim2: '#fbbf24', wall: '#94a3b8' },
};

export const WORLD_BUILDINGS: WorldBuilding[] = SAFE_CITIES.flatMap((city) => {
  const th = CITY_THEMES[city.id] ?? CITY_THEMES.city_alba;
  const cx = city.centerTx;
  const cy = city.centerTy;
  const isStarter = city.id === 'city_alba';
  const guildRoof =
    city.id === 'city_ceniza' || city.id === 'city_escarcha' ? '#b91c1c' : '#1d4ed8';
  return [
    {
      id: `${city.id}_inn`,
      name: city.innName,
      kind: 'inn',
      tx: cx - 20,
      ty: cy - 18,
      w: 11,
      h: 8,
      roofColor: th.roof1,
      roofTrim: th.trim1,
      wallColor: th.wall,
      doorTx: cx - 15,
      doorTy: cy - 11,
      doorSide: 'south',
    },
    {
      id: `${city.id}_market`,
      name: isStarter ? 'Casa de Cambio' : 'Mercado y Cambio',
      kind: 'market',
      tx: cx + 4,
      ty: cy - 18,
      w: 10,
      h: 8,
      roofColor: '#92400e',
      roofTrim: '#fde047',
      wallColor: th.wall,
      doorTx: cx + 9,
      doorTy: cy - 11,
      doorSide: 'south',
    },
    {
      id: `${city.id}_guild`,
      name: isStarter ? 'Herrería de Alba' : 'Herrería y Forja',
      kind: 'guild',
      tx: cx - 20,
      ty: cy + 9,
      w: 11,
      h: 8,
      roofColor: isStarter ? '#7c2d12' : th.roof2,
      roofTrim: th.trim2,
      wallColor: th.wall,
      doorTx: cx - 15,
      doorTy: cy + 9,
      doorSide: 'north',
    },
    {
      id: `${city.id}_sanctum`,
      name: isStarter ? 'Academia Arcana' : 'Santuario Arcano',
      kind: 'sanctum',
      tx: cx + 6,
      ty: cy + 9,
      w: 11,
      h: 8,
      roofColor: '#047857',
      roofTrim: '#a7f3d0',
      wallColor: th.wall,
      doorTx: cx + 11,
      doorTy: cy + 9,
      doorSide: 'north',
    },
    {
      id: `${city.id}_guild_hall`,
      name: isStarter
        ? 'Gremio de Aventureros'
        : `Gremio de Aventureros · ${city.name.split(' ').slice(-1)[0]}`,
      kind: 'guild_hall',
      tx: cx + 18,
      ty: cy - 19,
      w: 11,
      h: 9,
      roofColor: guildRoof,
      roofTrim: '#fbbf24',
      wallColor: th.wall,
      doorTx: cx + 23,
      doorTy: cy - 11,
      doorSide: 'south',
    },
  ];
});

export function getBuildingAt(tx: number, ty: number): WorldBuilding | null {
  for (const b of WORLD_BUILDINGS) {
    if (tx >= b.tx && tx < b.tx + b.w && ty >= b.ty && ty < b.ty + b.h) {
      return b;
    }
  }
  return null;
}

export interface EnemySpawnPoint {
  type: EnemyType;
  tx: number;
  ty: number;
  level: number;
}

export interface HerbSpawnPoint {
  id: string;
  kind: HerbKind;
  tx: number;
  ty: number;
}

export interface GeneratedWorld {
  map: WorldMapData;
  spawns: EnemySpawnPoint[];
  herbSpawns: HerbSpawnPoint[];
  chestKeys: string[];
  crateKeys: string[];
  shrineKeys: string[];
}

export function isTileSolid(tile: number): boolean {
  return (
    tile === TILE_TREE ||
    tile === TILE_WALL ||
    tile === TILE_MOUNTAIN ||
    tile === TILE_WATER ||
    tile === TILE_LAVA
  );
}

export type GroundBiomeLayer = 'grass' | 'ruin' | 'frost' | 'volcanic';

// ============================================================================
// Pure Deterministic Multi-Octave Noise & Organic Archipelago Terrain Engine
// Zero heap allocations in hot path so physics & 19.4M tile generation stay fast
// ============================================================================

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function hash2D(ix: number, iy: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function valueNoise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);
  const ab = a + (b - a) * ux;
  const cd = c + (d - c) * ux;
  return ab + (cd - ab) * uy;
}

function fbm2D(x: number, y: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise2D(x * freq, y * freq);
    norm += amp;
    freq *= 2.03;
    amp *= 0.5;
  }
  return sum / norm;
}

function ridgedFbm2D(x: number, y: number, octaves = 3): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = valueNoise2D(x * freq, y * freq);
    const r = 1 - Math.abs(n * 2 - 1);
    sum += amp * r * r;
    norm += amp;
    freq *= 2.11;
    amp *= 0.5;
  }
  return sum / norm;
}

// Organic island/continent mask: > 0 is above sea level, <= 0 is ocean
// Guarantees rich peninsulas, bays, coves, and offshore islets with zero straight walls.
const CONTINENT_LOBES: readonly [number, number, number, number][] = [
  [540, 2820, 520, 480],   // Meadows peninsula (SW)
  [1240, 2500, 620, 560],  // Elven forest heartland
  [1040, 1280, 580, 620],  // Mirror Lakes & Waterfall plateau (NW)
  [1780, 2120, 520, 460],  // Foothills bridge
  [2300, 2340, 620, 560],  // Wind Canyon & Floating Ruins
  [2660, 1580, 580, 560],  // Crystal Moor central basin
  [2920, 800, 660, 560],   // Frozen Tundra northern massif
  [3940, 2140, 680, 640],  // Volcanic Cordillera SE
  [4560, 740, 620, 560],   // Crimson Abyss & Demon Citadel NE
  [4100, 1240, 520, 520],  // Volcanic-Abyss highland neck
  // Scenic offshore islets around the main archipelago
  [220, 2080, 175, 160],
  [1580, 3140, 210, 165],
  [3180, 2940, 200, 175],
  [4960, 1620, 195, 210],
  [1920, 460, 195, 160],
];

export function getLandMaskAtTile(fx: number, fy: number): number {
  let maxLobe = 0;
  for (let i = 0; i < CONTINENT_LOBES.length; i++) {
    const lobe = CONTINENT_LOBES[i];
    const dx = (fx - lobe[0]) / lobe[2];
    const dy = (fy - lobe[1]) / lobe[3];
    const d2 = dx * dx + dy * dy;
    if (d2 < 1.8) {
      const v = Math.max(0, 1 - d2 * 0.72);
      if (v > maxLobe) maxLobe = v;
    }
  }

  // Domain-warped coastline perturbation so edges form organic fjords, bays & headlands
  const warpX = (fbm2D(fx * 0.0028 + 11.3, fy * 0.0028 + 4.7, 3) - 0.5) * 0.36;
  const warpY = (fbm2D(fx * 0.0075 + 29.1, fy * 0.0075 + 17.9, 3) - 0.5) * 0.19;
  const edgeFadeX = smoothstep01(45, 220, fx) * smoothstep01(45, 220, MAP_WIDTH - fx);
  const edgeFadeY = smoothstep01(45, 220, fy) * smoothstep01(45, 220, MAP_HEIGHT - fy);

  return (maxLobe + warpX + warpY - 0.14) * edgeFadeX * edgeFadeY;
}

// Road corridor segments (city-to-city & landmarks) so paths stay clear of steep cliffs & deep ocean
export const WORLD_ROAD_SEGMENTS: readonly [number, number, number, number][] = [
  [380, 2880, 1260, 2560],   // Alba -> Bruma Verde
  [1260, 2560, 935, 1455],   // Bruma Verde -> Mirador Lagos Espejo
  [935, 1455, 1020, 1080],   // Mirador Lagos -> Bastión de Ceniza (west ramp)
  [1020, 1080, 1185, 1255],  // Bastión -> Cascadas Celestiales
  [1260, 2560, 2320, 2320],  // Bruma Verde -> Ciudadela del Crepúsculo
  [2320, 2320, 2140, 2040],  // Crepúsculo -> Garganta del Viento
  [2140, 2040, 2660, 1580],  // Garganta -> Minas Arcanas de Cristal
  [1185, 1255, 2660, 1580],  // Cascadas -> Minas de Cristal
  [2660, 1580, 2860, 820],   // Minas de Cristal -> Puerto Escarcha
  [2860, 820, 3260, 610],    // Puerto Escarcha -> Cumbre Glaciar
  [2320, 2320, 3960, 2180],  // Crepúsculo -> Fuerte Carmesí
  [2660, 1580, 3960, 2180],  // Minas de Cristal -> Fuerte Carmesí
  [3960, 2180, 4380, 880],   // Fuerte Carmesí -> Campamento del Umbral
  [2860, 820, 4380, 880],    // Puerto Escarcha -> Campamento del Umbral
  [4380, 880, 4725, 615],    // Umbral -> Puertas del Rey Demonio
  [4725, 615, 4910, 510],    // Puertas -> Ciudadela Rey Demonio
];

function distPointToSegSq(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 0.0001) {
    const dx = px - ax;
    const dy = py - ay;
    return dx * dx + dy * dy;
  }
  let t = ((px - ax) * vx + (py - ay) * vy) / lenSq;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const projX = ax + t * vx;
  const projY = ay + t * vy;
  const dx = px - projX;
  const dy = py - projY;
  return dx * dx + dy * dy;
}

// Returns 0..1 proximity to curved organic highway network
export function getRoadProximityAtTile(fx: number, fy: number): number {
  // Subtle organic curve offset using low-frequency sine so roads meander naturally
  const ox = Math.sin(fy * 0.011 + fx * 0.004) * 14;
  const oy = Math.cos(fx * 0.011 - fy * 0.004) * 14;
  const px = fx + ox;
  const py = fy + oy;

  let minD2 = 1e9;
  for (let i = 0; i < WORLD_ROAD_SEGMENTS.length; i++) {
    const seg = WORLD_ROAD_SEGMENTS[i];
    const d2 = distPointToSegSq(px, py, seg[0], seg[1], seg[2], seg[3]);
    if (d2 < minD2) minD2 = d2;
  }
  if (minD2 >= 3600) return 0; // > 60 tiles away
  return 1 - smoothstep01(4, 34, Math.sqrt(minD2));
}

// Fast inline biome weight computation (returns dominant biome + smooth elevation blend without heap allocs)
export interface BiomeWeights {
  meadows: number;
  forest: number;
  lakes: number;
  canyon: number;
  crystals: number;
  tundra: number;
  volcanic: number;
  abyss: number;
}

export function getBiomeWeights(fx: number, fy: number): BiomeWeights {
  const warpX = (valueNoise2D(fx * 0.0042 + 3.1, fy * 0.0042 + 8.7) - 0.5) * 190;
  const warpY = (valueNoise2D(fx * 0.0042 + 19.4, fy * 0.0042 + 2.3) - 0.5) * 190;
  const wx = fx + warpX;
  const wy = fy + warpY;

  const w0 = Math.exp(-(((wx - 440) * (wx - 440) + (wy - 2860) * (wy - 2860)) / (2 * 520 * 520)));
  const w1 = Math.exp(-(((wx - 1280) * (wx - 1280) + (wy - 2540) * (wy - 2540)) / (2 * 560 * 560)));
  const w2 = Math.exp(-(((wx - 1040) * (wx - 1040) + (wy - 1180) * (wy - 1180)) / (2 * 540 * 540)));
  const w3 = Math.exp(-(((wx - 2280) * (wx - 2280) + (wy - 2340) * (wy - 2340)) / (2 * 560 * 560)));
  const w4 = Math.exp(-(((wx - 2660) * (wx - 2660) + (wy - 1580) * (wy - 1580)) / (2 * 500 * 500)));
  const w5 = Math.exp(-(((wx - 2880) * (wx - 2880) + (wy - 780) * (wy - 780)) / (2 * 590 * 590)));
  const w6 = Math.exp(-(((wx - 3940) * (wx - 3940) + (wy - 2140) * (wy - 2140)) / (2 * 620 * 620)));
  const w7 = Math.exp(-(((wx - 4580) * (wx - 4580) + (wy - 740) * (wy - 740)) / (2 * 580 * 580)));

  const sum = w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + 1e-6;
  return {
    meadows: w0 / sum,
    forest: w1 / sum,
    lakes: w2 / sum,
    canyon: w3 / sum,
    crystals: w4 / sum,
    tundra: w5 / sum,
    volcanic: w6 / sum,
    abyss: w7 / sum,
  };
}

export function getDetailedBiomeAt(tx: number, ty: number): DetailedBiomeId {
  const warpX = (valueNoise2D(tx * 0.0042 + 3.1, ty * 0.0042 + 8.7) - 0.5) * 190;
  const warpY = (valueNoise2D(tx * 0.0042 + 19.4, ty * 0.0042 + 2.3) - 0.5) * 190;
  const wx = tx + warpX;
  const wy = ty + warpY;

  let bestId: DetailedBiomeId = 'meadows';
  let bestScore = -1;
  for (let i = 0; i < BIOME_ANCHORS.length; i++) {
    const a = BIOME_ANCHORS[i];
    const dx = wx - a.cx;
    const dy = wy - a.cy;
    const score = Math.exp(-(dx * dx + dy * dy) / (2 * a.radius * a.radius * 0.72));
    if (score > bestScore) {
      bestScore = score;
      bestId = a.id;
    }
  }
  return bestId;
}

function srgbToLinearChannel(c: number): number {
  return c < 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4);
}

function writeLinearColorFromTerrainFields(
  fx: number,
  fy: number,
  elev: number,
  bMeadows: number,
  bForest: number,
  bLakes: number,
  bCanyon: number,
  bCrystals: number,
  bTundra: number,
  bVolcanic: number,
  bAbyss: number,
  roadProx: number,
  inSafeCity: boolean,
  outRgb: [number, number, number]
): void {
  // 1. Coastal sandy beach transition near ocean water line (authored in sRGB, converted to linear)
  if (elev < OCEAN_WATER_Y + 0.52) {
    const t = clamp01((elev - (OCEAN_WATER_Y - 0.35)) / 0.87);
    const sr = 0.14 + (0.78 - 0.14) * t;
    const sg = 0.28 + (0.68 - 0.28) * t;
    const sb = 0.32 + (0.44 - 0.32) * t;
    outRgb[0] = srgbToLinearChannel(sr);
    outRgb[1] = srgbToLinearChannel(sg);
    outRgb[2] = srgbToLinearChannel(sb);
    return;
  }

  let r =
    bMeadows * 0.24 +
    bForest * 0.14 +
    bLakes * 0.20 +
    bCanyon * 0.66 +
    bCrystals * 0.26 +
    bTundra * 0.76 +
    bVolcanic * 0.22 +
    bAbyss * 0.18;
  let g =
    bMeadows * 0.58 +
    bForest * 0.41 +
    bLakes * 0.54 +
    bCanyon * 0.40 +
    bCrystals * 0.20 +
    bTundra * 0.84 +
    bVolcanic * 0.14 +
    bAbyss * 0.09;
  let b =
    bMeadows * 0.21 +
    bForest * 0.19 +
    bLakes * 0.32 +
    bCanyon * 0.24 +
    bCrystals * 0.44 +
    bTundra * 0.93 +
    bVolcanic * 0.13 +
    bAbyss * 0.16;

  // High snowy alpine highlights on tall peaks
  if (elev > 7.5 && bVolcanic + bAbyss < 0.45) {
    const snowT = Math.min(0.82, Math.max(0, (elev - 7.5) / 5.0));
    r += (0.84 - r) * snowT;
    g += (0.90 - g) * snowT;
    b += (0.96 - b) * snowT;
  }

  // Volcanic crater glowing ember rim
  for (let i = 0; i < VOLCANO_CRATERS.length; i++) {
    const vc = VOLCANO_CRATERS[i];
    const maxR = vc.innerR * 1.08;
    const dx = fx - vc.cx;
    const dy = fy - vc.cy;
    const d2 = dx * dx + dy * dy;
    if (d2 < maxR * maxR) {
      const glow = clamp01(1 - Math.sqrt(d2) / maxR);
      r += (0.86 - r) * (glow * 0.8);
      g += (0.26 - g) * (glow * 0.75);
      b += (0.06 - b) * (glow * 0.8);
    }
  }

  // Warm cobble/dirt roads & Safe City stone plazas
  if (roadProx > 0.76 || inSafeCity) {
    const rt = inSafeCity ? 0.65 : Math.min(0.82, Math.max(0, (roadProx - 0.76) * 4.2));
    r += (0.50 - r) * rt;
    g += (0.42 - g) * rt;
    b += (0.31 - b) * rt;
  }

  outRgb[0] = srgbToLinearChannel(r);
  outRgb[1] = srgbToLinearChannel(g);
  outRgb[2] = srgbToLinearChannel(b);
}

// Fast inline terrain relief (in 3D world units) from 3D world coords (x, z)
// Remember: 1 tile = 2.0 3D units -> fx = x * 0.5, fy = z * 0.5
export function getTerrainHeight(x: number, z: number): number {
  const fx = x * 0.5;
  const fy = z * 0.5;

  // 1. Check Demon King Citadel Plateau (flat grand arena at y = 6.8)
  {
    const c = DEMON_KING_CITADEL_BOUNDS;
    const dx = Math.max(0, c.x0 - fx, fx - c.x1);
    const dy = Math.max(0, c.y0 - fy, fy - c.y1);
    const d2 = dx * dx + dy * dy;
    if (d2 <= 16) return c.plateauY;
    if (d2 < 1296) {
      const d = Math.sqrt(d2);
      const blend = 1 - smoothstep01(4, 36, d);
      const naturalH = computeNaturalTerrainHeight(fx, fy);
      return naturalH + (c.plateauY - naturalH) * blend;
    }
  }

  // 2. Check all 7 Safe Cities (flat courtyard embedded smoothly into surrounding landscape)
  for (let i = 0; i < SAFE_CITIES.length; i++) {
    const c = SAFE_CITIES[i];
    const dx = Math.max(0, c.x0 - fx, fx - c.x1);
    const dy = Math.max(0, c.y0 - fy, fy - c.y1);
    const d2 = dx * dx + dy * dy;
    if (d2 <= 25) return CITY_BASE_ELEVATION[c.id] ?? 0.5;
    if (d2 < 676) {
      const baseY = CITY_BASE_ELEVATION[c.id] ?? 0.5;
      const d = Math.sqrt(d2);
      const blend = 1 - smoothstep01(5, 26, d);
      const naturalH = computeNaturalTerrainHeight(fx, fy);
      return naturalH + (baseY - naturalH) * blend;
    }
  }

  return computeNaturalTerrainHeight(fx, fy);
}

/**
 * Computes terrain height AND linear-space PBR vertex color in a single pass,
 * avoiding duplicate biome weights, road proximity, crater, and safe-city queries.
 */
export function sampleTerrainHeightAndLinearRgb(
  x: number,
  z: number,
  outRgb: [number, number, number]
): number {
  const fx = x * 0.5;
  const fy = z * 0.5;

  let plateauBlend = 0;
  let plateauTargetY = 0;
  let inSafeCity = false;

  {
    const c = DEMON_KING_CITADEL_BOUNDS;
    const dx = Math.max(0, c.x0 - fx, fx - c.x1);
    const dy = Math.max(0, c.y0 - fy, fy - c.y1);
    const d2 = dx * dx + dy * dy;
    if (d2 <= 16) {
      plateauBlend = 1;
      plateauTargetY = c.plateauY;
    } else if (d2 < 1296) {
      plateauBlend = 1 - smoothstep01(4, 36, Math.sqrt(d2));
      plateauTargetY = c.plateauY;
    }
  }

  const itx = Math.floor(fx);
  const ity = Math.floor(fy);
  for (let i = 0; i < SAFE_CITIES.length; i++) {
    const c = SAFE_CITIES[i];
    if (itx >= c.x0 && itx <= c.x1 && ity >= c.y0 && ity <= c.y1) {
      inSafeCity = true;
    }
    if (plateauBlend < 1) {
      const dx = Math.max(0, c.x0 - fx, fx - c.x1);
      const dy = Math.max(0, c.y0 - fy, fy - c.y1);
      const d2 = dx * dx + dy * dy;
      if (d2 <= 25) {
        plateauBlend = 1;
        plateauTargetY = CITY_BASE_ELEVATION[c.id] ?? 0.5;
      } else if (d2 < 676 && plateauBlend === 0) {
        plateauBlend = 1 - smoothstep01(5, 26, Math.sqrt(d2));
        plateauTargetY = CITY_BASE_ELEVATION[c.id] ?? 0.5;
      }
    }
  }

  // Compute scalar biome weights once
  const warpX = (valueNoise2D(fx * 0.0042 + 3.1, fy * 0.0042 + 8.7) - 0.5) * 190;
  const warpY = (valueNoise2D(fx * 0.0042 + 19.4, fy * 0.0042 + 2.3) - 0.5) * 190;
  const wx = fx + warpX;
  const wy = fy + warpY;

  const w0 = Math.exp(-(((wx - 440) * (wx - 440) + (wy - 2860) * (wy - 2860)) / (2 * 520 * 520)));
  const w1 = Math.exp(-(((wx - 1280) * (wx - 1280) + (wy - 2540) * (wy - 2540)) / (2 * 560 * 560)));
  const w2 = Math.exp(-(((wx - 1040) * (wx - 1040) + (wy - 1180) * (wy - 1180)) / (2 * 540 * 540)));
  const w3 = Math.exp(-(((wx - 2280) * (wx - 2280) + (wy - 2340) * (wy - 2340)) / (2 * 560 * 560)));
  const w4 = Math.exp(-(((wx - 2660) * (wx - 2660) + (wy - 1580) * (wy - 1580)) / (2 * 500 * 500)));
  const w5 = Math.exp(-(((wx - 2880) * (wx - 2880) + (wy - 780) * (wy - 780)) / (2 * 590 * 590)));
  const w6 = Math.exp(-(((wx - 3940) * (wx - 3940) + (wy - 2140) * (wy - 2140)) / (2 * 620 * 620)));
  const w7 = Math.exp(-(((wx - 4580) * (wx - 4580) + (wy - 740) * (wy - 740)) / (2 * 580 * 580)));
  const invSum = 1 / (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + 1e-6);

  const bMeadows = w0 * invSum;
  const bForest = w1 * invSum;
  const bLakes = w2 * invSum;
  const bCanyon = w3 * invSum;
  const bCrystals = w4 * invSum;
  const bTundra = w5 * invSum;
  const bVolcanic = w6 * invSum;
  const bAbyss = w7 * invSum;

  const roadProx = getRoadProximityAtTile(fx, fy);

  if (plateauBlend >= 1) {
    writeLinearColorFromTerrainFields(
      fx,
      fy,
      plateauTargetY,
      bMeadows,
      bForest,
      bLakes,
      bCanyon,
      bCrystals,
      bTundra,
      bVolcanic,
      bAbyss,
      roadProx,
      inSafeCity,
      outRgb
    );
    return plateauTargetY;
  }

  const naturalH = computeNaturalTerrainHeightWithFields(
    fx,
    fy,
    roadProx,
    bMeadows,
    bForest,
    bLakes,
    bCanyon,
    bCrystals,
    bTundra,
    bVolcanic,
    bAbyss
  );
  const elev = plateauBlend > 0 ? naturalH + (plateauTargetY - naturalH) * plateauBlend : naturalH;

  writeLinearColorFromTerrainFields(
    fx,
    fy,
    elev,
    bMeadows,
    bForest,
    bLakes,
    bCanyon,
    bCrystals,
    bTundra,
    bVolcanic,
    bAbyss,
    roadProx,
    inSafeCity,
    outRgb
  );
  return elev;
}

function computeNaturalTerrainHeight(fx: number, fy: number): number {
  const landMask = getLandMaskAtTile(fx, fy);
  const roadProx = getRoadProximityAtTile(fx, fy);
  const effectiveLand = Math.max(landMask, roadProx * 0.24);

  if (effectiveLand <= 0.02) {
    return -3.4 + effectiveLand * 40;
  }

  const warpX = (valueNoise2D(fx * 0.0042 + 3.1, fy * 0.0042 + 8.7) - 0.5) * 190;
  const warpY = (valueNoise2D(fx * 0.0042 + 19.4, fy * 0.0042 + 2.3) - 0.5) * 190;
  const wx = fx + warpX;
  const wy = fy + warpY;

  const w0 = Math.exp(-(((wx - 440) * (wx - 440) + (wy - 2860) * (wy - 2860)) / (2 * 520 * 520)));
  const w1 = Math.exp(-(((wx - 1280) * (wx - 1280) + (wy - 2540) * (wy - 2540)) / (2 * 560 * 560)));
  const w2 = Math.exp(-(((wx - 1040) * (wx - 1040) + (wy - 1180) * (wy - 1180)) / (2 * 540 * 540)));
  const w3 = Math.exp(-(((wx - 2280) * (wx - 2280) + (wy - 2340) * (wy - 2340)) / (2 * 560 * 560)));
  const w4 = Math.exp(-(((wx - 2660) * (wx - 2660) + (wy - 1580) * (wy - 1580)) / (2 * 500 * 500)));
  const w5 = Math.exp(-(((wx - 2880) * (wx - 2880) + (wy - 780) * (wy - 780)) / (2 * 590 * 590)));
  const w6 = Math.exp(-(((wx - 3940) * (wx - 3940) + (wy - 2140) * (wy - 2140)) / (2 * 620 * 620)));
  const w7 = Math.exp(-(((wx - 4580) * (wx - 4580) + (wy - 740) * (wy - 740)) / (2 * 580 * 580)));
  const invSum = 1 / (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + 1e-6);

  return finishNaturalTerrainHeight(
    fx,
    fy,
    effectiveLand,
    roadProx,
    w0 * invSum,
    w1 * invSum,
    w2 * invSum,
    w3 * invSum,
    w4 * invSum,
    w5 * invSum,
    w6 * invSum,
    w7 * invSum
  );
}

function computeNaturalTerrainHeightWithFields(
  fx: number,
  fy: number,
  roadProx: number,
  bMeadows: number,
  bForest: number,
  bLakes: number,
  bCanyon: number,
  bCrystals: number,
  bTundra: number,
  bVolcanic: number,
  bAbyss: number
): number {
  const landMask = getLandMaskAtTile(fx, fy);
  const effectiveLand = Math.max(landMask, roadProx * 0.24);

  if (effectiveLand <= 0.02) {
    return -3.4 + effectiveLand * 40;
  }

  return finishNaturalTerrainHeight(
    fx,
    fy,
    effectiveLand,
    roadProx,
    bMeadows,
    bForest,
    bLakes,
    bCanyon,
    bCrystals,
    bTundra,
    bVolcanic,
    bAbyss
  );
}

function finishNaturalTerrainHeight(
  fx: number,
  fy: number,
  effectiveLand: number,
  roadProx: number,
  bMeadows: number,
  bForest: number,
  bLakes: number,
  bCanyon: number,
  bCrystals: number,
  bTundra: number,
  bVolcanic: number,
  bAbyss: number
): number {
  const rollN = fbm2D(fx * 0.011 + 5.2, fy * 0.011 + 1.9, 4);
  const fineN = valueNoise2D(fx * 0.055, fy * 0.055) * 0.45;
  const ridgeN = ridgedFbm2D(fx * 0.0085 + 41.3, fy * 0.0085 + 12.6, 3);

  // Per-biome characteristic organic topography
  const hMeadows = 0.25 + rollN * 2.1 + fineN * 0.45;
  const hForest = 0.7 + rollN * 3.1 + ridgeN * 1.1;
  const hLakes = 1.4 + rollN * 2.8 + fineN * 0.5;
  // Canyon terraced mesa plateaus
  const rawCanyon = 1.2 + rollN * 6.8;
  const terracedCanyon = Math.floor(rawCanyon * 0.85) / 0.85 + (rawCanyon % 1.18) * 0.35;
  const hCanyon = rawCanyon * 0.35 + terracedCanyon * 0.65 + ridgeN * 1.4;
  const hCrystals = 1.2 + rollN * 3.4 + ridgeN * 2.6;
  const hTundra = 1.6 + rollN * 4.5 + ridgeN * 8.2 * (1 - roadProx * 0.78);
  const hVolcanic = 1.3 + rollN * 4.2 + ridgeN * 7.4 * (1 - roadProx * 0.78);
  const hAbyss = 3.2 + rollN * 4.4 + ridgeN * 6.5 * (1 - roadProx * 0.75);

  let h =
    hMeadows * bMeadows +
    hForest * bForest +
    hLakes * bLakes +
    hCanyon * bCanyon +
    hCrystals * bCrystals +
    hTundra * bTundra +
    hVolcanic * bVolcanic +
    hAbyss * bAbyss;

  // Suppress extreme sharp mountain ridges right along main roads so paths stay smoothly walkable
  if (roadProx > 0.01) {
    const smoothRoadH = 0.35 + rollN * 2.35 + bLakes * 1.6 + bAbyss * 2.1 + bCanyon * 1.05;
    h = h + (smoothRoadH - h) * (roadProx * 0.72);
  }

  // Sculpt Mirror Lakes & Waterfall cliff basin (Biome 3)
  {
    const maxUpperR = MIRROR_LAKE_UPPER.radius + 32;
    const udx = fx - MIRROR_LAKE_UPPER.cx;
    const udy = fy - MIRROR_LAKE_UPPER.cy;
    const uD2 = udx * udx + udy * udy;
    if (uD2 < maxUpperR * maxUpperR) {
      const dUpper = Math.sqrt(uD2);
      const m = 1 - smoothstep01(MIRROR_LAKE_UPPER.radius - 10, maxUpperR, dUpper);
      const targetUpper =
        dUpper < MIRROR_LAKE_UPPER.radius
          ? MIRROR_LAKE_UPPER.bedY + (dUpper / MIRROR_LAKE_UPPER.radius) * 0.45
          : MIRROR_LAKE_UPPER.waterY + 0.55;
      h = h + (targetUpper - h) * m;
    }

    const maxLowerR = MIRROR_LAKE_LOWER.radius + 36;
    const ldx = fx - MIRROR_LAKE_LOWER.cx;
    const ldy = fy - MIRROR_LAKE_LOWER.cy;
    const lD2 = ldx * ldx + ldy * ldy;
    if (lD2 < maxLowerR * maxLowerR) {
      const dLower = Math.sqrt(lD2);
      const m = 1 - smoothstep01(MIRROR_LAKE_LOWER.radius - 12, maxLowerR, dLower);
      const targetLower =
        dLower < MIRROR_LAKE_LOWER.radius
          ? MIRROR_LAKE_LOWER.bedY + (dLower / MIRROR_LAKE_LOWER.radius) * 0.55
          : MIRROR_LAKE_LOWER.waterY + 0.45;
      h = h + (targetLower - h) * m;
    }
  }

  // Sculpt Tundra Frozen Mirror Lakes (Biome 6)
  for (let i = 0; i < TUNDRA_FROZEN_LAKES.length; i++) {
    const fl = TUNDRA_FROZEN_LAKES[i];
    const maxR = fl.r + 24;
    const dx = fx - fl.cx;
    const dy = fy - fl.cy;
    const d2 = dx * dx + dy * dy;
    if (d2 < maxR * maxR) {
      const d = Math.sqrt(d2);
      const m = 1 - smoothstep01(fl.r - 4, maxR, d);
      const target = d < fl.r ? fl.y : fl.y + 0.35;
      h = h + (target - h) * m;
    }
  }

  // Sculpt Iconic Volcanic Cones & Smoking Calderas (Biome 7)
  for (let i = 0; i < VOLCANO_CRATERS.length; i++) {
    const v = VOLCANO_CRATERS[i];
    const dx = fx - v.cx;
    const dy = fy - v.cy;
    const d2 = dx * dx + dy * dy;
    if (d2 < v.outerR * v.outerR) {
      const d = Math.sqrt(d2);
      if (d <= v.innerR) {
        const rimT = smoothstep01(v.innerR * 0.55, v.innerR, d);
        const craterH = v.lavaY - 0.6 + rimT * (v.peakY - v.lavaY + 0.6);
        h = Math.max(h, craterH);
      } else {
        const slopeT = 1 - smoothstep01(v.innerR, v.outerR, d);
        h = h + slopeT * slopeT * (v.peakY - h * 0.4);
      }
    }
  }

  // Smooth Waystone pads slightly so stone plinths sit cleanly on terrain
  for (let i = 0; i < WORLD_WAYSTONES.length; i++) {
    const ws = WORLD_WAYSTONES[i];
    const dx = fx - (ws.tx + 0.5);
    const dy = fy - (ws.ty + 0.5);
    if (dx * dx + dy * dy < 16) return h;
  }

  // Smooth coastal transition down to ocean water line & beach slope
  const coastBlend = smoothstep01(0.02, 0.24, effectiveLand);
  const seaFloor = -2.6 + effectiveLand * 10;
  return seaFloor + (h - seaFloor) * coastBlend;
}

export function getTerrainElevationAtTile(fx: number, fy: number): number {
  return getTerrainHeight(fx * 2.0, fy * 2.0);
}

export function getGroundHeightAtWorld(wx3d: number, wz3d: number): number {
  return getTerrainHeight(wx3d, wz3d);
}

/**
 * Sim-space ground elevation in sim Z units (24 sim units = 1 3D world unit).
 */
export function getSimGroundHeight(wx: number, wy: number): number {
  return getTerrainElevationAtTile(wx / TILE_SIZE, wy / TILE_SIZE) * (TILE_SIZE / 2);
}

export function getSimGroundHeightForWorld(
  wx: number,
  wy: number,
  dungeonId?: string | null
): number {
  if (dungeonId) return 0;
  return getSimGroundHeight(wx, wy);
}

export function getLiquidSurfaceAtTile(tx: number, ty: number): { kind: 'ocean' | 'lake' | 'lava'; y: number } | null {
  const dUpper = Math.hypot(tx - MIRROR_LAKE_UPPER.cx, ty - MIRROR_LAKE_UPPER.cy);
  if (dUpper <= MIRROR_LAKE_UPPER.radius) {
    return { kind: 'lake', y: MIRROR_LAKE_UPPER.waterY };
  }
  const dLower = Math.hypot(tx - MIRROR_LAKE_LOWER.cx, ty - MIRROR_LAKE_LOWER.cy);
  if (dLower <= MIRROR_LAKE_LOWER.radius) {
    return { kind: 'lake', y: MIRROR_LAKE_LOWER.waterY };
  }
  for (let i = 0; i < VOLCANO_CRATERS.length; i++) {
    const v = VOLCANO_CRATERS[i];
    if (Math.hypot(tx - v.cx, ty - v.cy) <= v.innerR * 0.72) {
      return { kind: 'lava', y: v.lavaY };
    }
  }
  const h = getTerrainElevationAtTile(tx + 0.5, ty + 0.5);
  if (h < OCEAN_WATER_Y) {
    return { kind: 'ocean', y: OCEAN_WATER_Y };
  }
  return null;
}

export function getZoneSuggestedLevel(tx: number, ty: number): number {
  const c = DEMON_KING_CITADEL_BOUNDS;
  if (tx >= c.x0 && tx <= c.x1 && ty >= c.y0 && ty <= c.y1) {
    const t = clamp01((tx - c.x0) / (c.x1 - c.x0));
    return Math.round(1950 + t * 50);
  }

  const detailed = getDetailedBiomeAt(tx, ty);
  const anchor = BIOME_ANCHORS.find((a) => a.id === detailed) ?? BIOME_ANCHORS[0];

  if (detailed === 'meadows') {
    const distStart = Math.hypot(tx - SAFE_CITIES[0].centerTx, ty - SAFE_CITIES[0].centerTy);
    const progress = clamp01((distStart - 34) / 480);
    return Math.max(1, Math.min(20, Math.round(1 + progress * 19)));
  }

  // Smooth progression across each biome toward Demon King NE
  const dToCenter = Math.hypot(tx - anchor.cx, ty - anchor.cy);
  const edgeT = clamp01(dToCenter / anchor.radius);
  const eastNorthT = clamp01((tx / MAP_WIDTH) * 0.55 + (1 - ty / MAP_HEIGHT) * 0.45);
  const blendT = clamp01(edgeT * 0.35 + eastNorthT * 0.65);
  return Math.round(anchor.minLv + blendT * (anchor.maxLv - anchor.minLv));
}

export function getZoneBiomeGround(tx: number, ty: number): GroundBiomeLayer {
  const detailed = getDetailedBiomeAt(tx, ty);
  for (let i = 0; i < BIOME_ANCHORS.length; i++) {
    if (BIOME_ANCHORS[i].id === detailed) return BIOME_ANCHORS[i].groundLayer;
  }
  return 'grass';
}

export function getBiomeInfoAtTile(tx: number, ty: number): BiomeAnchor {
  const detailed = getDetailedBiomeAt(tx, ty);
  return BIOME_ANCHORS.find((a) => a.id === detailed) ?? BIOME_ANCHORS[0];
}

export function getDungeonBiomeGround(zoneId: DungeonZoneId): GroundBiomeLayer {
  if (zoneId === 'ashen' || zoneId === 'crimson') return 'volcanic';
  if (zoneId === 'tundra') return 'frost';
  if (zoneId === 'meadows') return 'grass';
  return 'ruin';
}

export const MAX_DUNGEONS_PER_ZONE = 2;

export interface DungeonZoneConfig {
  id: DungeonZoneId;
  name: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  minLv: number;
  maxLv: number;
  color: string;
  dungeonNames: string[];
  bossNames: string[];
  enemyTypes: EnemyType[];
}

export const DUNGEON_ZONES: DungeonZoneConfig[] = [
  {
    id: 'meadows',
    name: 'Praderas del Alba',
    x0: 180,
    y0: 2480,
    x1: 860,
    y1: 3180,
    minLv: 3,
    maxLv: 20,
    color: '#22c55e',
    dungeonNames: ['Cripta del Saqueador', 'Caverna Musgosa', 'Fosa del Alba'],
    bossNames: ['Señor Goblin Skrag', 'Capitán Huesorroto', 'Barón de las Praderas'],
    enemyTypes: ['slime', 'wolf', 'boar', 'goblin', 'kobold', 'spider', 'raven'],
  },
  {
    id: 'forest',
    name: 'Bosque Élfico Susurrante',
    x0: 880,
    y0: 2080,
    x1: 1680,
    y1: 2940,
    minLv: 20,
    maxLv: 100,
    color: '#4ade80',
    dungeonNames: ['Santuario de Raíces', 'Túmulo de Bruma', 'Guarida del Gólem'],
    bossNames: ['Guardián Silvano', 'Titán de Corteza', 'Espectro del Roble'],
    enemyTypes: ['wolf', 'tiger', 'boar', 'spider', 'wasp', 'goblin', 'orc', 'treant', 'golem'],
  },
  {
    id: 'ashen',
    name: 'Lagos Espejo y Cascadas',
    x0: 660,
    y0: 820,
    x1: 1500,
    y1: 1740,
    minLv: 100,
    maxLv: 250,
    color: '#38bdf8',
    dungeonNames: ['Gruta del Espejo', 'Santuario Sumergido', 'Catarata Olvidada'],
    bossNames: ['Señor de la Cascada', 'Oráculo Acuático', 'Coloso de Basalto'],
    enemyTypes: ['scorpion', 'kobold', 'orc', 'lizardman', 'mimic', 'golem', 'elemental', 'wyvern', 'demon'],
  },
  {
    id: 'ruins',
    name: 'Cañón del Viento y Cristales',
    x0: 1850,
    y0: 1220,
    x1: 3020,
    y1: 2680,
    minLv: 250,
    maxLv: 850,
    color: '#a78bfa',
    dungeonNames: ['Bóveda del Crepúsculo', 'Mina de Cristal Arcano', 'Claustro Flotante'],
    bossNames: ['Lich del Crepúsculo', 'Paladín Renegado', 'Oráculo de Cristales'],
    enemyTypes: ['archer', 'skeleton', 'mimic', 'wraith', 'dark_knight', 'necromancer', 'lich', 'gargoyle', 'chimera'],
  },
  {
    id: 'tundra',
    name: 'Tundra Helada y Picos Eternos',
    x0: 2350,
    y0: 360,
    x1: 3460,
    y1: 1200,
    minLv: 850,
    maxLv: 1250,
    color: '#38bdf8',
    dungeonNames: ['Grieta Glacial', 'Bastión de Escarcha', 'Abismo Boreal'],
    bossNames: ['Soberano del Hielo', 'Archimago Glacial', 'Fenrir Primordial'],
    enemyTypes: ['fenrir', 'tiger', 'orc', 'elemental', 'wraith', 'dark_knight', 'golem', 'wyvern', 'dragon'],
  },
  {
    id: 'crimson',
    name: 'Cordillera Volcánica y Abismo',
    x0: 3420,
    y0: 660,
    x1: 4720,
    y1: 2580,
    minLv: 1250,
    maxLv: 1950,
    color: '#ef4444',
    dungeonNames: ['Trono de Obsidiana', 'Cámara Carmesí', 'Foso del Infierno'],
    bossNames: ['Duque del Abismo', 'General Carmesí', 'Avatar de Magma'],
    enemyTypes: ['scorpion', 'lizardman', 'dark_knight', 'lich', 'elemental', 'chimera', 'demon', 'wyvern', 'dragon'],
  },
];

export function findDungeonSpawnSpot(
  zone: DungeonZoneConfig,
  map: WorldMapData,
  existingDungeons: DungeonInstance[]
): { tx: number; ty: number } | null {
  const cBounds = DEMON_KING_CITADEL_BOUNDS;
  for (let attempt = 0; attempt < 110; attempt++) {
    const tx = Math.floor(zone.x0 + Math.random() * (zone.x1 - zone.x0));
    const ty = Math.floor(zone.y0 + Math.random() * (zone.y1 - zone.y0));
    if (isInTown(tx, ty)) continue;
    if (tx >= cBounds.x0 - 30 && ty <= cBounds.y1 + 30) continue;
    if (SAFE_CITIES.some((c) => Math.hypot(tx - c.centerTx, ty - c.centerTy) < 54)) continue;
    if (WORLD_WAYSTONES.some((ws) => Math.hypot(tx - ws.tx, ty - ws.ty) < 20)) continue;
    if (existingDungeons.some((d) => Math.hypot(tx - d.tx, ty - d.ty) < 52)) continue;
    if (getTerrainElevationAtTile(tx + 0.5, ty + 0.5) <= OCEAN_WATER_Y + 0.2) continue;

    let blocked = false;
    for (let dy = -3; dy <= 3 && !blocked; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const px = tx + dx;
        const py = ty + dy;
        if (px < 10 || py < 10 || px >= map.width - 10 || py >= map.height - 10) {
          blocked = true;
          break;
        }
        const t = map.tiles[py * map.width + px];
        if (isTileSolid(t) || t === TILE_CHEST) {
          blocked = true;
          break;
        }
      }
    }
    if (!blocked) return { tx, ty };
  }
  return null;
}

export function getSafeCityAt(tx: number, ty: number): SafeCityInfo | null {
  for (const city of SAFE_CITIES) {
    if (tx >= city.x0 && tx <= city.x1 && ty >= city.y0 && ty <= city.y1) {
      return city;
    }
  }
  return null;
}

export function getNearestSafeCity(
  wx: number,
  wy: number,
  discoveredWaystones?: string[]
): SafeCityInfo {
  const candidates =
    discoveredWaystones && discoveredWaystones.length > 0
      ? SAFE_CITIES.filter((c) => discoveredWaystones.includes(c.waystoneId))
      : SAFE_CITIES;
  const list = candidates.length > 0 ? candidates : [SAFE_CITIES[0]];
  let best = list[0];
  let bestDist = Infinity;
  for (const c of list) {
    const cx = c.centerTx * TILE_SIZE + TILE_SIZE / 2;
    const cy = c.centerTy * TILE_SIZE + TILE_SIZE / 2;
    const d = Math.hypot(wx - cx, wy - cy);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}

export function getTileDecor(
  tx: number,
  ty: number,
  tile: number
): 'bush' | 'flower' | 'lamp' | null {
  const city = getSafeCityAt(tx, ty);
  if (city && tile === TILE_PATH) {
    const dx = Math.abs(tx - city.centerTx);
    const dy = Math.abs(ty - city.centerTy);
    if (
      (dx === 4 && dy === 4) ||
      (dx === 12 && dy === 3) ||
      (dx === 3 && dy === 12) ||
      (dx === 22 && dy === 3) ||
      (dx === 3 && dy === 22)
    ) {
      return 'lamp';
    }
    return null;
  }

  const h = Math.abs((tx * 73856093) ^ (ty * 19349663)) % 100;
  if (tile === TILE_GRASS) {
    if (h < 7) return 'bush';
    if (h >= 88) return 'flower';
  } else if (tile === TILE_RUIN) {
    if (h < 4) return 'bush';
  } else if (tile === TILE_FROST) {
    if (h < 3) return 'bush';
  }
  return null;
}

export function isInTown(tx: number, ty: number): boolean {
  return getSafeCityAt(tx, ty) !== null;
}

export function getZoneInfo(tx: number, ty: number): { name: string; levelRange: string } {
  const city = getSafeCityAt(tx, ty);
  if (city) {
    return { name: `${city.name} (Ciudad Segura)`, levelRange: city.levelRange };
  }
  const c = DEMON_KING_CITADEL_BOUNDS;
  if (tx >= c.x0 && tx <= c.x1 && ty >= c.y0 && ty <= c.y1) {
    return { name: 'Ciudadela del Rey Demonio', levelRange: 'Jefe Final · Nv. 2000' };
  }
  const anchor = getBiomeInfoAtTile(tx, ty);
  return { name: anchor.name, levelRange: anchor.levelRange };
}

function createRng(seed = 42069) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedWorld: GeneratedWorld | null = null;

export function createWorldMap(): GeneratedWorld {
  if (cachedWorld) return cachedWorld;
  const rng = createRng(20261201);
  const tiles = new Uint8Array(MAP_WIDTH * MAP_HEIGHT);

  const setTile = (x: number, y: number, t: number) => {
    if (x >= 1 && y >= 1 && x < MAP_WIDTH - 1 && y < MAP_HEIGHT - 1) {
      tiles[y * MAP_WIDTH + x] = t;
    }
  };
  const getTile = (x: number, y: number): number => {
    if (x < 0 || y < 0 || x >= MAP_WIDTH || y >= MAP_HEIGHT) return TILE_WATER;
    return tiles[y * MAP_WIDTH + x];
  };
  const fillRect = (x0: number, y0: number, x1: number, y1: number, t: number) => {
    const sx = Math.max(1, x0);
    const sy = Math.max(1, y0);
    const ex = Math.min(MAP_WIDTH - 2, x1);
    const ey = Math.min(MAP_HEIGHT - 2, y1);
    for (let y = sy; y <= ey; y++) {
      const row = y * MAP_WIDTH;
      for (let x = sx; x <= ex; x++) {
        tiles[row + x] = t;
      }
    }
  };
  const fillCircle = (cx: number, cy: number, r: number, t: number) => {
    const r2 = r * r;
    const minX = Math.max(1, Math.floor(cx - r));
    const maxX = Math.min(MAP_WIDTH - 2, Math.ceil(cx + r));
    const minY = Math.max(1, Math.floor(cy - r));
    const maxY = Math.min(MAP_HEIGHT - 2, Math.ceil(cy + r));
    for (let y = minY; y <= maxY; y++) {
      const dy = y - cy;
      for (let x = minX; x <= maxX; x++) {
        const dx = x - cx;
        if (dx * dx + dy * dy <= r2) {
          tiles[y * MAP_WIDTH + x] = t;
        }
      }
    }
  };

  // 1. Sample continent elevation + biome grid at 4x4 resolution and paint 5400x3600 tiles cleanly
  // (1.21M evaluations -> ~180ms total instead of 19.4M evaluations!)
  const STEP = 4;
  const gW = Math.ceil(MAP_WIDTH / STEP);
  const gH = Math.ceil(MAP_HEIGHT / STEP);
  const blockBiome = new Uint8Array(gW * gH); // 0=grass, 1=ruin, 2=frost, 3=volcanic
  const blockOcean = new Uint8Array(gW * gH); // 1=ocean water

  for (let gy = 0; gy < gH; gy++) {
    const ty = gy * STEP + 2;
    for (let gx = 0; gx < gW; gx++) {
      const tx = gx * STEP + 2;
      const idx = gy * gW + gx;
      const h = getTerrainElevationAtTile(tx, ty);
      if (h < OCEAN_WATER_Y - 0.04) {
        blockOcean[idx] = 1;
      }
      const gl = getZoneBiomeGround(tx, ty);
      blockBiome[idx] = gl === 'volcanic' ? 3 : gl === 'frost' ? 2 : gl === 'ruin' ? 1 : 0;
    }
  }

  for (let y = 0; y < MAP_HEIGHT; y++) {
    const gy = y >> 2;
    const gRow = gy * gW;
    const row = y * MAP_WIDTH;
    for (let x = 0; x < MAP_WIDTH; x++) {
      const idx = gRow + (x >> 2);
      if (blockOcean[idx] === 1) {
        tiles[row + x] = TILE_WATER;
      } else {
        const b = blockBiome[idx];
        tiles[row + x] =
          b === 3 ? TILE_VOLCANIC : b === 2 ? TILE_FROST : b === 1 ? TILE_RUIN : TILE_GRASS;
      }
    }
  }

  // 2. Sculpt Organic Rivers, Mirror Lakes, Frozen Lakes & Volcanic Lava Rivers
  // Crystal Dawn River: flows from Lower Mirror Lake down past Aldea del Alba into the SW Sea
  for (let y = MIRROR_LAKE_LOWER.cy; y < 3260; y++) {
    const t = (y - MIRROR_LAKE_LOWER.cy) / (3260 - MIRROR_LAKE_LOWER.cy);
    const rx = Math.round(
      1060 - t * 440 + Math.sin(y * 0.014) * 58 + Math.cos(y * 0.033) * 14
    );
    if (getTile(rx, y) !== TILE_WATER) {
      fillRect(rx - 3, y, rx + 3, y, TILE_WATER);
    }
  }

  // Upper & Lower Mirror Lakes (Biome 3) + Waterfall spill channel
  fillCircle(MIRROR_LAKE_UPPER.cx, MIRROR_LAKE_UPPER.cy, MIRROR_LAKE_UPPER.radius, TILE_WATER);
  fillCircle(MIRROR_LAKE_LOWER.cx, MIRROR_LAKE_LOWER.cy, MIRROR_LAKE_LOWER.radius, TILE_WATER);
  for (let y = MIRROR_LAKE_UPPER.cy + MIRROR_LAKE_UPPER.radius - 10; y <= MIRROR_LAKE_LOWER.cy - MIRROR_LAKE_LOWER.radius + 10; y++) {
    fillRect(MIRROR_LAKE_UPPER.cx - 12, y, MIRROR_LAKE_UPPER.cx + 12, y, TILE_WATER);
  }

  // Tundra Frozen Mirror Lakes (navigable frozen surface or scenic ice basins)
  for (const fl of TUNDRA_FROZEN_LAKES) {
    fillCircle(fl.cx, fl.cy, fl.r, TILE_FROST);
  }

  // Volcanic Calderas & Incandescent Magma Rivers (Biomes 7 & 8)
  for (const vc of VOLCANO_CRATERS) {
    fillCircle(vc.cx, vc.cy, Math.round(vc.innerR * 0.72), TILE_LAVA);
  }
  // Crimson Magma River snaking between Volcanic Cordillera and Abyssal Citadel
  for (let y = 320; y < 2920; y++) {
    const lx = Math.round(3520 + Math.sin(y * 0.011) * 95 + Math.cos(y * 0.029) * 22);
    const cur = getTile(lx, y);
    if (cur !== TILE_WATER) {
      fillRect(lx - 4, y, lx + 4, y, TILE_LAVA);
    }
  }
  // Secondary lava branch from Caldera 2 to Crimson coast
  for (let x = 4150; x < 4860; x++) {
    const ly = Math.round(1840 + Math.sin(x * 0.014) * 62);
    if (getTile(x, ly) !== TILE_WATER) {
      fillRect(x, ly - 3, x, ly + 3, TILE_LAVA);
    }
  }

  // 3. Organic Biome Groves, Ancient Ruins, Crystal Formations & Jagged Mountain Spires
  for (let i = 0; i < 6200; i++) {
    const gx = Math.floor(rng() * (MAP_WIDTH - 160)) + 80;
    const gy = Math.floor(rng() * (MAP_HEIGHT - 160)) + 80;
    if (isInTown(gx, gy)) continue;
    const cB = DEMON_KING_CITADEL_BOUNDS;
    if (gx >= cB.x0 - 40 && gx <= cB.x1 + 40 && gy >= cB.y0 - 40 && gy <= cB.y1 + 40) continue;
    if (SAFE_CITIES.some((c) => Math.hypot(gx - c.centerTx, gy - c.centerTy) < 48)) continue;
    if (WORLD_WAYSTONES.some((ws) => Math.hypot(gx - ws.tx, gy - ws.ty) < 15)) continue;
    if (getRoadProximityAtTile(gx, gy) > 0.32) continue;

    const tileHere = getTile(gx, gy);
    if (tileHere === TILE_WATER || tileHere === TILE_LAVA) continue;

    const biome = getDetailedBiomeAt(gx, gy);

    if (biome === 'meadows' || biome === 'forest' || biome === 'lakes') {
      const treeDensity = biome === 'forest' ? 0.72 : biome === 'lakes' ? 0.56 : 0.48;
      const groveR = biome === 'forest' ? 6 + Math.floor(rng() * 11) : 4 + Math.floor(rng() * 8);
      if (rng() < (biome === 'meadows' ? 0.68 : 0.86)) {
        for (let dy = -groveR; dy <= groveR; dy++) {
          for (let dx = -groveR; dx <= groveR; dx++) {
            if (dx * dx + dy * dy <= groveR * groveR && rng() < treeDensity) {
              const tx = gx + dx;
              const ty = gy + dy;
              if (!isInTown(tx, ty) && getTile(tx, ty) === TILE_GRASS && getRoadProximityAtTile(tx, ty) < 0.25) {
                setTile(tx, ty, TILE_TREE);
              }
            }
          }
        }
      } else {
        const mr = 3 + Math.floor(rng() * 5);
        for (let dy = -mr; dy <= mr; dy++) {
          for (let dx = -mr; dx <= mr; dx++) {
            if (dx * dx + dy * dy <= mr * mr && rng() < 0.7) {
              const tx = gx + dx;
              const ty = gy + dy;
              if (!isInTown(tx, ty) && getTile(tx, ty) === TILE_GRASS && getRoadProximityAtTile(tx, ty) < 0.25) {
                setTile(tx, ty, TILE_MOUNTAIN);
              }
            }
          }
        }
      }
    } else if (biome === 'canyon' || biome === 'crystals') {
      const roll = rng();
      if (roll < 0.36) {
        const rw = 8 + Math.floor(rng() * 14);
        const rh = 7 + Math.floor(rng() * 11);
        fillRect(gx, gy, gx + rw, gy, TILE_WALL);
        fillRect(gx, gy + rh, gx + rw, gy + rh, TILE_WALL);
        fillRect(gx, gy, gx, gy + rh, TILE_WALL);
        fillRect(gx + rw, gy, gx + rw, gy + rh, TILE_WALL);
        fillRect(gx + Math.floor(rw / 2) - 2, gy, gx + Math.floor(rw / 2) + 2, gy, TILE_RUIN);
        fillRect(gx + Math.floor(rw / 2) - 2, gy + rh, gx + Math.floor(rw / 2) + 2, gy + rh, TILE_RUIN);
        fillRect(gx, gy + Math.floor(rh / 2) - 2, gx, gy + Math.floor(rh / 2) + 2, TILE_RUIN);
      } else if (roll < 0.68) {
        const r = 4 + Math.floor(rng() * 6);
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (dx * dx + dy * dy <= r * r && rng() < 0.66) {
              const tx = gx + dx;
              const ty = gy + dy;
              if (!isInTown(tx, ty) && getTile(tx, ty) === TILE_RUIN && getRoadProximityAtTile(tx, ty) < 0.25) {
                setTile(tx, ty, TILE_MOUNTAIN);
              }
            }
          }
        }
      } else {
        const r = 3 + Math.floor(rng() * 5);
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (dx * dx + dy * dy <= r * r && rng() < 0.38) {
              const tx = gx + dx;
              const ty = gy + dy;
              if (!isInTown(tx, ty) && getTile(tx, ty) === TILE_RUIN && getRoadProximityAtTile(tx, ty) < 0.25) {
                setTile(tx, ty, TILE_TREE);
              }
            }
          }
        }
      }
    } else if (biome === 'tundra') {
      if (rng() < 0.62) {
        const r = 4 + Math.floor(rng() * 8);
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (dx * dx + dy * dy <= r * r && rng() < 0.52) {
              const tx = gx + dx;
              const ty = gy + dy;
              if (!isInTown(tx, ty) && getTile(tx, ty) === TILE_FROST && getRoadProximityAtTile(tx, ty) < 0.25) {
                setTile(tx, ty, TILE_TREE);
              }
            }
          }
        }
      } else {
        const len = 8 + Math.floor(rng() * 14);
        const horizontal = rng() < 0.55;
        for (let s = 0; s < len; s++) {
          const rx = gx + (horizontal ? s : Math.floor(Math.sin(s * 0.65) * 2));
          const ry = gy + (horizontal ? Math.floor(Math.sin(s * 0.65) * 2) : s);
          for (let oy = -1; oy <= 1; oy++) {
            for (let ox = -1; ox <= 1; ox++) {
              if (!isInTown(rx + ox, ry + oy) && getTile(rx + ox, ry + oy) === TILE_FROST && getRoadProximityAtTile(rx + ox, ry + oy) < 0.25) {
                setTile(rx + ox, ry + oy, TILE_MOUNTAIN);
              }
            }
          }
        }
      }
    } else {
      // Volcanic & Crimson Abyss spikes / twisted trees
      if (rng() < 0.72) {
        const r = 3 + Math.floor(rng() * 6);
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (dx * dx + dy * dy <= r * r && rng() < 0.62) {
              const tx = gx + dx;
              const ty = gy + dy;
              if (!isInTown(tx, ty) && getTile(tx, ty) === TILE_VOLCANIC && getRoadProximityAtTile(tx, ty) < 0.25) {
                setTile(tx, ty, TILE_MOUNTAIN);
              }
            }
          }
        }
      } else {
        const r = 3 + Math.floor(rng() * 5);
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (dx * dx + dy * dy <= r * r && rng() < 0.34) {
              const tx = gx + dx;
              const ty = gy + dy;
              if (!isInTown(tx, ty) && getTile(tx, ty) === TILE_VOLCANIC && getRoadProximityAtTile(tx, ty) < 0.25) {
                setTile(tx, ty, TILE_TREE);
              }
            }
          }
        }
      }
    }
  }

  // 4. Demon King Citadel (Northeast Plateau at 4780..5040, 360..660)
  {
    const c = DEMON_KING_CITADEL_BOUNDS;
    fillRect(c.x0, c.y0, c.x1, c.y1, TILE_VOLCANIC);
    fillRect(c.x0, c.y0, c.x1, c.y0 + 2, TILE_WALL);
    fillRect(c.x0, c.y1 - 2, c.x1, c.y1, TILE_WALL);
    fillRect(c.x0, c.y0, c.x0 + 2, c.y1, TILE_WALL);
    fillRect(c.x1 - 2, c.y0, c.x1, c.y1, TILE_WALL);
    // Grand West & South Citadel Gates
    fillRect(c.x0, c.throneTy - 7, c.x0 + 3, c.throneTy + 7, TILE_PATH);
    fillRect(c.centerTx - 8, c.y1 - 3, c.centerTx + 8, c.y1, TILE_PATH);
    // Grand Throne Plaza & Runway
    fillRect(c.x0 + 3, c.throneTy - 5, c.throneTx + 14, c.throneTy + 5, TILE_PATH);
    fillRect(c.centerTx - 5, c.throneTy + 5, c.centerTx + 5, c.y1 - 3, TILE_PATH);
    fillRect(c.throneTx - 45, c.throneTy - 45, c.throneTx + 45, c.throneTy + 45, TILE_PATH);
  }

  // 5. Curved Organic Road & Bridge Network linking ALL 7 Safe Cities + 8 Biomes
  const drawCurvedRoad = (ax: number, ay: number, bx: number, by: number, halfWidth = 3) => {
    const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
    if (steps === 0) return;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const lx = ax + (bx - ax) * t;
      const ly = ay + (by - ay) * t;
      // Smooth endpoint taper so city gates & waystones connect cleanly
      const endFade = Math.sin(t * Math.PI);
      const cx = Math.round(lx - Math.sin(ly * 0.011 + lx * 0.004) * 14 * endFade);
      const cy = Math.round(ly - Math.cos(lx * 0.011 - ly * 0.004) * 14 * endFade);
      for (let dy = -halfWidth; dy <= halfWidth; dy++) {
        for (let dx = -halfWidth; dx <= halfWidth; dx++) {
          const px = cx + dx;
          const py = cy + dy;
          const cur = getTile(px, py);
          if (cur === TILE_WATER || cur === TILE_LAVA || cur === TILE_BRIDGE) {
            setTile(px, py, TILE_BRIDGE);
          } else {
            setTile(px, py, TILE_PATH);
          }
        }
      }
    }
  };

  for (const [ax, ay, bx, by] of WORLD_ROAD_SEGMENTS) {
    drawCurvedRoad(ax, ay, bx, by, 3);
  }

  // 6. Stamp All 7 Walled Safe Cities (Guaranteed Flat Courtyard, Gates, Waystone, Rest Shrine & Enterable Shops)
  for (const city of SAFE_CITIES) {
    const biomeGround = getZoneBiomeGround(city.centerTx, city.centerTy);
    const innerGround =
      biomeGround === 'volcanic'
        ? TILE_VOLCANIC
        : biomeGround === 'frost'
        ? TILE_FROST
        : biomeGround === 'ruin'
        ? TILE_RUIN
        : TILE_GRASS;

    fillRect(city.x0, city.y0, city.x1, city.y1, innerGround);

    // Defensive City Walls
    fillRect(city.x0, city.y0, city.x1, city.y0, TILE_WALL);
    fillRect(city.x0, city.y1, city.x1, city.y1, TILE_WALL);
    fillRect(city.x0, city.y0, city.x0, city.y1, TILE_WALL);
    fillRect(city.x1, city.y0, city.x1, city.y1, TILE_WALL);

    // Paved Central Plaza & 4 Wide City Gates
    fillRect(city.centerTx - 8, city.centerTy - 8, city.centerTx + 8, city.centerTy + 8, TILE_PATH);
    fillRect(city.centerTx - 2, city.y0, city.centerTx + 2, city.y1, TILE_PATH);
    fillRect(city.x0, city.centerTy - 2, city.x1, city.centerTy + 2, TILE_PATH);

    // Resting Fountain (Posada Healing Shrine)
    setTile(city.shrineTx, city.shrineTy, TILE_SHRINE);
  }

  // Stamp real ENTERABLE 3D shop, blacksmith & Adventurers Guild buildings
  for (const b of WORLD_BUILDINGS) {
    fillRect(b.tx + 1, b.ty + 1, b.tx + b.w - 2, b.ty + b.h - 2, TILE_PATH);
    fillRect(b.tx, b.ty, b.tx + b.w - 1, b.ty, TILE_WALL);
    fillRect(b.tx, b.ty + b.h - 1, b.tx + b.w - 1, b.ty + b.h - 1, TILE_WALL);
    fillRect(b.tx, b.ty, b.tx, b.ty + b.h - 1, TILE_WALL);
    fillRect(b.tx + b.w - 1, b.ty, b.tx + b.w - 1, b.ty + b.h - 1, TILE_WALL);
    fillRect(b.doorTx - 1, b.doorTy, b.doorTx + 1, b.doorTy, TILE_PATH);
    if (b.doorSide === 'south') {
      const plazaHalf = b.kind === 'guild_hall' ? 3 : 1;
      fillRect(b.doorTx - plazaHalf, b.doorTy + 1, b.doorTx + plazaHalf, b.doorTy + 9, TILE_PATH);
    } else {
      fillRect(b.doorTx - 1, b.doorTy - 7, b.doorTx + 1, b.doorTy - 1, TILE_PATH);
    }
  }

  // 7. Wilderness Shrines & Waystones
  const wildShrines: [number, number][] = [
    [935, 1448],
    [1185, 1248],
    [2140, 2032],
    [2660, 1572],
    [3260, 602],
    [4725, 608],
  ];
  const shrineKeys: string[] = SAFE_CITIES.map((c) => `${c.shrineTx},${c.shrineTy}`);
  for (const [sx, sy] of wildShrines) {
    setTile(sx, sy, TILE_SHRINE);
    shrineKeys.push(`${sx},${sy}`);
  }

  for (const ws of WORLD_WAYSTONES) {
    fillRect(ws.tx - 2, ws.ty - 2, ws.tx + 2, ws.ty + 2, TILE_PATH);
    setTile(ws.tx, ws.ty, TILE_WAYSTONE);
  }

  // 8. Treasure Chests (~110) across the 3x world (Destructibles removed)
  const crateKeys: string[] = [];
  const chestKeys: string[] = [];

  for (let i = 0; i < 550 && chestKeys.length < 110; i++) {
    const x = Math.floor(rng() * (MAP_WIDTH - 180)) + 90;
    const y = Math.floor(rng() * (MAP_HEIGHT - 180)) + 90;
    if (isInTown(x, y)) continue;
    const t = getTile(x, y);
    if (t !== TILE_GRASS && t !== TILE_RUIN && t !== TILE_FROST && t !== TILE_VOLCANIC) continue;
    if (WORLD_WAYSTONES.some((ws) => Math.hypot(ws.tx - x, ws.ty - y) < 12)) continue;
    setTile(x, y, TILE_CHEST);
    chestKeys.push(`${x},${y}`);
  }

  // 9. Monster Clusters & Regional Bosses scaled seamlessly across all 8 Biomes (Nv. 1 -> 2000)
  const spawns: EnemySpawnPoint[] = [];
  const addCluster = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    count: number,
    minLv: number,
    maxLv: number,
    types: EnemyType[]
  ) => {
    let added = 0;
    let tries = 0;
    while (added < count && tries < count * 28) {
      tries++;
      const tx = Math.floor(x0 + rng() * (x1 - x0));
      const ty = Math.floor(y0 + rng() * (y1 - y0));
      if (isInTown(tx, ty)) continue;
      if (
        SAFE_CITIES.some(
          (c) => Math.hypot(tx - c.centerTx, ty - c.centerTy) < (c.id === 'city_alba' ? 36 : 44)
        )
      ) {
        continue;
      }
      const tile = getTile(tx, ty);
      if (isTileSolid(tile) || tile === TILE_CHEST) continue;
      const type = types[added % types.length];
      const level = Math.round(minLv + rng() * (maxLv - minLv));
      spawns.push({ type, tx, ty, level });
      added++;
    }
  };

  const albaCenterTx = SAFE_CITIES[0].centerTx;
  const albaCenterTy = SAFE_CITIES[0].centerTy;
  const addStarterRingCluster = (
    minDist: number,
    maxDist: number,
    count: number,
    minLv: number,
    maxLv: number,
    types: EnemyType[]
  ) => {
    let added = 0;
    let tries = 0;
    while (added < count && tries < count * 34) {
      tries++;
      const angle = rng() * Math.PI * 2;
      const rad = minDist + rng() * (maxDist - minDist);
      const tx = Math.floor(albaCenterTx + Math.cos(angle) * rad);
      const ty = Math.floor(albaCenterTy + Math.sin(angle) * rad);
      if (tx < 80 || ty < 2280 || tx > 980 || ty > 3320) continue;
      if (isInTown(tx, ty)) continue;
      if (SAFE_CITIES.some((c) => Math.hypot(tx - c.centerTx, ty - c.centerTy) < 34)) continue;
      const tile = getTile(tx, ty);
      if (isTileSolid(tile) || tile === TILE_CHEST) continue;
      const type = types[added % types.length];
      const level = Math.round(minLv + rng() * (maxLv - minLv));
      spawns.push({ type, tx, ty, level });
      added++;
    }
  };

  // Starter low-level patrols right outside Aldea del Alba's 4 gates (Nv. 1-3)
  const starterGateSpawns: Array<[EnemyType, number, number, number]> = [
    ['wolf', albaCenterTx, albaCenterTy - 36, 1],
    ['goblin', albaCenterTx - 7, albaCenterTy - 40, 2],
    ['raven', albaCenterTx + 8, albaCenterTy - 39, 2],
    ['wolf', albaCenterTx + 37, albaCenterTy, 1],
    ['goblin', albaCenterTx + 42, albaCenterTy - 9, 2],
    ['raven', albaCenterTx + 40, albaCenterTy + 9, 3],
    ['wolf', albaCenterTx, albaCenterTy + 37, 1],
    ['goblin', albaCenterTx + 7, albaCenterTy + 41, 2],
    ['raven', albaCenterTx - 9, albaCenterTy + 39, 2],
    ['wolf', albaCenterTx - 36, albaCenterTy, 1],
    ['goblin', albaCenterTx - 41, albaCenterTy + 8, 2],
    ['raven', albaCenterTx - 40, albaCenterTy - 9, 3],
  ];
  for (const [sType, stx, sty, slv] of starterGateSpawns) {
    const st = getTile(stx, sty);
    if (!isInTown(stx, sty) && !isTileSolid(st) && st !== TILE_CHEST) {
      spawns.push({ type: sType, tx: stx, ty: sty, level: slv });
    }
  }

  // Biome 1: Praderas del Alba (Nv. 1-20)
  addStarterRingCluster(34, 92, 54, 1, 3, ['slime', 'wolf', 'goblin', 'kobold', 'raven']);
  addStarterRingCluster(92, 185, 52, 4, 12, ['slime', 'wolf', 'boar', 'goblin', 'spider', 'archer', 'raven']);
  addStarterRingCluster(185, 390, 48, 12, 20, ['wolf', 'boar', 'spider', 'wasp', 'goblin', 'kobold', 'skeleton', 'archer', 'gargoyle']);

  // Biome 2: Bosque Élfico Susurrante (Nv. 20-100)
  addCluster(840, 2020, 1740, 2980, 135, 20, 100, ['wolf', 'tiger', 'boar', 'spider', 'wasp', 'goblin', 'orc', 'treant', 'golem', 'gargoyle']);

  // Biome 3: Lagos Espejo y Cascadas Celestiales (Nv. 100-250)
  addCluster(620, 760, 1520, 1820, 125, 100, 250, ['scorpion', 'kobold', 'orc', 'lizardman', 'mimic', 'golem', 'elemental', 'necromancer', 'wyvern', 'demon']);

  // Biome 4: Cañón del Viento y Ruinas Flotantes (Nv. 250-500)
  addCluster(1780, 1880, 2860, 2820, 130, 250, 500, ['archer', 'skeleton', 'mimic', 'wraith', 'dark_knight', 'necromancer', 'lich', 'gargoyle', 'chimera', 'wyvern']);

  // Biome 5: Páramo de Cristales y Minas Arcanas (Nv. 500-850)
  addCluster(2180, 1180, 3140, 1980, 120, 500, 850, ['elemental', 'golem', 'wraith', 'lich', 'gargoyle', 'chimera', 'necromancer', 'dark_knight']);

  // Biome 6: Tundra Helada y Picos Eternos (Nv. 850-1250)
  addCluster(2320, 320, 3480, 1220, 125, 850, 1250, ['fenrir', 'tiger', 'orc', 'elemental', 'wraith', 'dark_knight', 'golem', 'wyvern', 'dragon']);

  // Biome 7: Cordillera Volcánica y Tierras de Magma (Nv. 1250-1700)
  addCluster(3420, 1460, 4660, 2740, 125, 1250, 1700, ['scorpion', 'lizardman', 'dark_knight', 'lich', 'elemental', 'chimera', 'demon', 'golem', 'wyvern', 'dragon']);

  // Biome 8: Abismo Carmesí (Nv. 1700-1950)
  addCluster(4040, 420, 4760, 1360, 85, 1700, 1950, ['dark_knight', 'lich', 'elemental', 'chimera', 'demon', 'golem', 'wyvern', 'dragon']);

  // Citadel Honor Guard (Nv. 1950-1995)
  addCluster(
    DEMON_KING_CITADEL_BOUNDS.x0 + 12,
    DEMON_KING_CITADEL_BOUNDS.y0 + 12,
    DEMON_KING_CITADEL_BOUNDS.x1 - 12,
    DEMON_KING_CITADEL_BOUNDS.y1 - 12,
    30,
    1950,
    1995,
    ['dark_knight', 'lich', 'chimera', 'demon', 'dragon']
  );

  // 10. Harvestable Wild Herbs (~290 nodes across starter meadows, forest, lakes, canyon, crystals & tundra)
  const herbSpawns: HerbSpawnPoint[] = [];
  const addHerbPatch = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    count: number,
    kinds: HerbKind[]
  ) => {
    let added = 0;
    let tries = 0;
    while (added < count && tries < count * 25) {
      tries++;
      const tx = Math.floor(x0 + rng() * (x1 - x0));
      const ty = Math.floor(y0 + rng() * (y1 - y0));
      if (isInTown(tx, ty)) continue;
      if (SAFE_CITIES.some((c) => Math.hypot(tx - c.centerTx, ty - c.centerTy) < 35)) continue;
      if (WORLD_WAYSTONES.some((ws) => Math.hypot(tx - ws.tx, ty - ws.ty) < 8)) continue;
      const t = getTile(tx, ty);
      if (t !== TILE_GRASS && t !== TILE_RUIN && t !== TILE_FROST) continue;
      if (herbSpawns.some((h) => Math.hypot(h.tx - tx, h.ty - ty) < 5)) continue;
      herbSpawns.push({
        id: `herb_${tx}_${ty}`,
        kind: kinds[added % kinds.length],
        tx,
        ty,
      });
      added++;
    }
  };

  addHerbPatch(albaCenterTx - 90, albaCenterTy - 90, albaCenterTx + 95, albaCenterTy + 95, 42, ['herb_medicinal', 'herb_medicinal', 'herb_vigor', 'herb_mana']);
  addHerbPatch(200, 2440, 860, 3140, 56, ['herb_medicinal', 'herb_vigor', 'herb_mana']);
  addHerbPatch(880, 2060, 1700, 2940, 68, ['herb_mana', 'herb_medicinal', 'herb_vigor']);
  addHerbPatch(660, 820, 1480, 1740, 44, ['herb_mana', 'herb_medicinal', 'herb_vigor']);
  addHerbPatch(1860, 1320, 2920, 2600, 44, ['herb_mana', 'herb_vigor']);
  addHerbPatch(2400, 420, 3380, 1140, 32, ['herb_mana', 'herb_medicinal']);

  // Regional World Wardens (Mini-bosses guarding landmarks, Nv. 25 - 1920)
  const bosses: [number, number, number][] = [
    [660, 2720, 25],
    [1460, 2240, 85],
    [1160, 1360, 210],
    [2060, 2180, 380],
    [2520, 1760, 640],
    [2760, 1380, 820],
    [2740, 540, 1020],
    [3220, 720, 1200],
    [3820, 2040, 1480],
    [4180, 1520, 1680],
    [4580, 740, 1920],
  ];
  for (const [btx, bty, blv] of bosses) {
    const cur = getTile(btx, bty);
    fillRect(btx - 2, bty - 2, btx + 2, bty + 2, cur === TILE_WATER || cur === TILE_LAVA ? TILE_PATH : cur);
    spawns.push({ type: 'warden', tx: btx, ty: bty, level: blv });
  }

  // Final Boss: Rey Demonio Nv. 2000 on his Citadel Throne
  spawns.push({ type: 'demon_king', tx: DEMON_KING_SPAWN_TX, ty: DEMON_KING_SPAWN_TY, level: 2000 });

  cachedWorld = {
    map: {
      width: MAP_WIDTH,
      height: MAP_HEIGHT,
      tileSize: TILE_SIZE,
      tiles,
    },
    spawns,
    herbSpawns,
    chestKeys,
    crateKeys,
    shrineKeys,
  };
  return cachedWorld;
}

export const DUNGEON_MAP_SIZE = 46;

export type DungeonArchetype =
  | 'catacomb_chambers'
  | 'winding_caverns'
  | 'fortress_ring'
  | 'twin_bridges'
  | 'labyrinth_halls';

export interface DungeonLayoutData {
  map: WorldMapData;
  biome: GroundBiomeLayer;
  archetype: DungeonArchetype;
  entranceTx: number;
  entranceTy: number;
  nextPortalTx: number;
  nextPortalTy: number;
  mobSpots: { tx: number; ty: number }[];
  bossSpot: { tx: number; ty: number };
  bossChestSpot?: { tx: number; ty: number };
  crateKeys: string[];
  chestKeys: string[];
}

const dungeonLayoutCache = new Map<string, DungeonLayoutData>();

export function generateDungeonLayout(
  seed: number,
  zoneId: DungeonZoneId,
  floor: number,
  maxFloors: number
): DungeonLayoutData {
  const cacheKey = `${seed}:${zoneId}:${floor}:${maxFloors}`;
  const cached = dungeonLayoutCache.get(cacheKey);
  if (cached) return cached;

  const W = DUNGEON_MAP_SIZE;
  const H = DUNGEON_MAP_SIZE;
  const combinedSeed =
    ((seed * 2654435761) ^ (floor * 374761393) ^ (zoneId.charCodeAt(0) * 668265263)) >>> 0;
  const rng = createRng(combinedSeed || 9876543);
  const tiles = new Uint8Array(W * H);

  const biome = getDungeonBiomeGround(zoneId);
  const floorTile =
    biome === 'volcanic'
      ? TILE_VOLCANIC
      : biome === 'frost'
      ? TILE_FROST
      : biome === 'grass'
      ? TILE_GRASS
      : TILE_RUIN;
  const hazardTile = biome === 'volcanic' ? TILE_LAVA : TILE_WATER;

  tiles.fill(TILE_WALL);

  const clampCoord = (v: number) => Math.max(2, Math.min(W - 3, v));
  const setTile = (x: number, y: number, t: number) => {
    if (x >= 2 && y >= 2 && x < W - 2 && y < H - 2) {
      tiles[y * W + x] = t;
    }
  };
  const getTile = (x: number, y: number): number => {
    if (x < 0 || y < 0 || x >= W || y >= H) return TILE_WALL;
    return tiles[y * W + x];
  };
  const carveRect = (x0: number, y0: number, x1: number, y1: number, t = floorTile) => {
    const sx = clampCoord(Math.min(x0, x1));
    const ex = clampCoord(Math.max(x0, x1));
    const sy = clampCoord(Math.min(y0, y1));
    const ey = clampCoord(Math.max(y0, y1));
    for (let y = sy; y <= ey; y++) {
      for (let x = sx; x <= ex; x++) {
        tiles[y * W + x] = t;
      }
    }
  };
  const carveCircle = (cx: number, cy: number, r: number, t = floorTile) => {
    const r2 = r * r;
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r2) {
          setTile(x, y, t);
        }
      }
    }
  };
  const carveCorridor = (x0: number, y0: number, x1: number, y1: number, halfW = 1, t = TILE_PATH) => {
    let cx = clampCoord(Math.round(x0));
    let cy = clampCoord(Math.round(y0));
    const tx = clampCoord(Math.round(x1));
    const ty = clampCoord(Math.round(y1));
    const horizFirst = rng() < 0.5;
    if (horizFirst) {
      while (cx !== tx) {
        carveRect(cx - halfW, cy - halfW, cx + halfW, cy + halfW, t);
        cx += cx < tx ? 1 : -1;
      }
      while (cy !== ty) {
        carveRect(cx - halfW, cy - halfW, cx + halfW, cy + halfW, t);
        cy += cy < ty ? 1 : -1;
      }
    } else {
      while (cy !== ty) {
        carveRect(cx - halfW, cy - halfW, cx + halfW, cy + halfW, t);
        cy += cy < ty ? 1 : -1;
      }
      while (cx !== tx) {
        carveRect(cx - halfW, cy - halfW, cx + halfW, cy + halfW, t);
        cx += cx < tx ? 1 : -1;
      }
    }
    carveRect(tx - halfW, ty - halfW, tx + halfW, ty + halfW, t);
  };

  const archetypes: DungeonArchetype[] = [
    'catacomb_chambers',
    'winding_caverns',
    'fortress_ring',
    'twin_bridges',
    'labyrinth_halls',
  ];
  const archIndex = Math.abs((seed >>> 0) + floor * 7) % archetypes.length;
  const archetype = archetypes[archIndex];

  const rot = Math.abs((seed >>> 2) + floor * 3) % 4;
  const cornerCoords: [number, number][] = [
    [7, W - 8],
    [7, 7],
    [W - 8, 7],
    [W - 8, W - 8],
  ];
  const [eBaseX, eBaseY] = cornerCoords[rot];
  const [pBaseX, pBaseY] = cornerCoords[(rot + 2) % 4];
  const entranceTx = clampCoord(eBaseX + Math.round((rng() - 0.5) * 2));
  const entranceTy = clampCoord(eBaseY + Math.round((rng() - 0.5) * 2));
  const isFinalFloor = floor >= maxFloors;
  const nextPortalTx = isFinalFloor
    ? Math.round(W / 2)
    : clampCoord(pBaseX + Math.round((rng() - 0.5) * 2));
  const nextPortalTy = isFinalFloor
    ? Math.round(H / 2)
    : clampCoord(pBaseY + Math.round((rng() - 0.5) * 2));

  const rooms: Array<{ cx: number; cy: number; rx: number; ry: number }> = [];

  if (archetype === 'catacomb_chambers') {
    const count = 6 + (seed % 2);
    for (let i = 0; i < count; i++) {
      const cx = 8 + Math.floor(rng() * (W - 16));
      const cy = 8 + Math.floor(rng() * (H - 16));
      const rx = 4 + Math.floor(rng() * 3);
      const ry = 4 + Math.floor(rng() * 3);
      carveRect(cx - rx, cy - ry, cx + rx, cy + ry, floorTile);
      if (rx >= 5 && ry >= 5 && rng() < 0.55) {
        setTile(cx - 2, cy - 2, TILE_WALL);
        setTile(cx + 2, cy + 2, TILE_WALL);
      }
      rooms.push({ cx, cy, rx, ry });
    }
    for (let i = 1; i < rooms.length; i++) {
      carveCorridor(rooms[i - 1].cx, rooms[i - 1].cy, rooms[i].cx, rooms[i].cy, 1, TILE_PATH);
    }
  } else if (archetype === 'winding_caverns') {
    const waypoints: [number, number][] = [
      [entranceTx, entranceTy],
      [12 + Math.floor(rng() * 8), 12 + Math.floor(rng() * 8)],
      [W - 14 - Math.floor(rng() * 6), 13 + Math.floor(rng() * 8)],
      [Math.round(W / 2), Math.round(H / 2)],
      [W - 13 - Math.floor(rng() * 7), W - 14 - Math.floor(rng() * 7)],
      [nextPortalTx, nextPortalTy],
    ];
    for (let i = 1; i < waypoints.length; i++) {
      let wx = waypoints[i - 1][0];
      let wy = waypoints[i - 1][1];
      const [gx, gy] = waypoints[i];
      for (let step = 0; step < 65; step++) {
        const rad = 2.4 + rng() * 1.9;
        carveCircle(wx, wy, rad, floorTile);
        if (Math.hypot(gx - wx, gy - wy) < 2.2) break;
        const dx = Math.sign(gx - wx);
        const dy = Math.sign(gy - wy);
        if (rng() < 0.72) {
          if (Math.abs(gx - wx) > Math.abs(gy - wy)) wx += dx;
          else wy += dy;
        } else {
          wx += Math.round((rng() - 0.5) * 2);
          wy += Math.round((rng() - 0.5) * 2);
        }
        wx = clampCoord(wx);
        wy = clampCoord(wy);
      }
      carveCorridor(waypoints[i - 1][0], waypoints[i - 1][1], gx, gy, 1, floorTile);
      rooms.push({ cx: gx, cy: gy, rx: 4, ry: 4 });
    }
  } else if (archetype === 'fortress_ring') {
    carveRect(6, 6, W - 7, 11, floorTile);
    carveRect(6, H - 12, W - 7, H - 7, floorTile);
    carveRect(6, 6, 11, H - 7, floorTile);
    carveRect(W - 12, 6, W - 7, H - 7, floorTile);
    const mid = Math.round(W / 2);
    carveRect(mid - 8, mid - 8, mid + 8, mid + 8, floorTile);
    carveCorridor(mid, 9, mid, H - 10, 2, TILE_PATH);
    carveCorridor(9, mid, W - 10, mid, 2, TILE_PATH);
    setTile(mid - 4, mid - 4, TILE_WALL);
    setTile(mid + 4, mid - 4, TILE_WALL);
    setTile(mid - 4, mid + 4, TILE_WALL);
    setTile(mid + 4, mid + 4, TILE_WALL);
    rooms.push(
      { cx: 9, cy: 9, rx: 4, ry: 4 },
      { cx: W - 10, cy: 9, rx: 4, ry: 4 },
      { cx: 9, cy: H - 10, rx: 4, ry: 4 },
      { cx: W - 10, cy: H - 10, rx: 4, ry: 4 },
      { cx: mid, cy: mid, rx: 7, ry: 7 }
    );
  } else if (archetype === 'twin_bridges') {
    carveRect(5, 5, W - 6, H - 6, floorTile);
    for (let i = 0; i < 6; i++) {
      const rx = 8 + Math.floor(rng() * (W - 16));
      const ry = 8 + Math.floor(rng() * (H - 16));
      carveCircle(rx, ry, 2.2, TILE_WALL);
    }
    const mid = Math.round(W / 2);
    const horizontalSplit = (seed + floor) % 2 === 0;
    if (horizontalSplit) {
      carveRect(3, mid - 2, W - 4, mid + 2, hazardTile);
      for (const bx of [10, mid, W - 11]) {
        carveRect(bx - 1, mid - 3, bx + 1, mid + 3, TILE_BRIDGE);
      }
    } else {
      carveRect(mid - 2, 3, mid + 2, H - 4, hazardTile);
      for (const by of [10, mid, H - 11]) {
        carveRect(mid - 3, by - 1, mid + 3, by + 1, TILE_BRIDGE);
      }
    }
    rooms.push(
      { cx: 11, cy: 11, rx: 5, ry: 5 },
      { cx: W - 12, cy: 11, rx: 5, ry: 5 },
      { cx: 11, cy: H - 12, rx: 5, ry: 5 },
      { cx: W - 12, cy: H - 12, rx: 5, ry: 5 },
      { cx: mid, cy: mid, rx: 5, ry: 5 }
    );
  } else {
    const cellCenters = [9, 23, 36];
    const visited = new Set<string>();
    const stack: [number, number][] = [[0, 2]];
    visited.add('0,2');
    while (stack.length > 0) {
      const [gx, gy] = stack[stack.length - 1];
      const cx = cellCenters[gx];
      const cy = cellCenters[gy];
      carveRect(cx - 4, cy - 4, cx + 4, cy + 4, floorTile);
      rooms.push({ cx, cy, rx: 4, ry: 4 });
      const dirs: [number, number][] = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      for (let i = dirs.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [dirs[i], dirs[j]] = [dirs[j], dirs[i]];
      }
      let moved = false;
      for (const [dx, dy] of dirs) {
        const nx = gx + dx;
        const ny = gy + dy;
        if (nx >= 0 && ny >= 0 && nx < 3 && ny < 3 && !visited.has(`${nx},${ny}`)) {
          visited.add(`${nx},${ny}`);
          carveCorridor(cx, cy, cellCenters[nx], cellCenters[ny], 1, TILE_PATH);
          stack.push([nx, ny]);
          moved = true;
          break;
        }
      }
      if (!moved) stack.pop();
    }
  }

  carveRect(entranceTx - 3, entranceTy - 3, entranceTx + 3, entranceTy + 3, TILE_PATH);
  carveRect(nextPortalTx - 4, nextPortalTy - 4, nextPortalTx + 4, nextPortalTy + 4, TILE_PATH);

  if (biome === 'grass') {
    for (let i = 0; i < 14; i++) {
      const tx = 5 + Math.floor(rng() * (W - 10));
      const ty = 5 + Math.floor(rng() * (H - 10));
      if (getTile(tx, ty) === floorTile && Math.hypot(tx - entranceTx, ty - entranceTy) > 6 && Math.hypot(tx - nextPortalTx, ty - nextPortalTy) > 6) {
        setTile(tx, ty, TILE_TREE);
      }
    }
  }

  if (archetype !== 'twin_bridges') {
    if (rooms.length > 0) {
      carveCorridor(entranceTx, entranceTy, rooms[0].cx, rooms[0].cy, 1, TILE_PATH);
      for (let i = 1; i < rooms.length; i++) {
        carveCorridor(rooms[i - 1].cx, rooms[i - 1].cy, rooms[i].cx, rooms[i].cy, 1, TILE_PATH);
      }
      const lastR = rooms[rooms.length - 1];
      carveCorridor(lastR.cx, lastR.cy, nextPortalTx, nextPortalTy, 1, TILE_PATH);
    } else {
      carveCorridor(entranceTx, entranceTy, nextPortalTx, nextPortalTy, 1, TILE_PATH);
    }
  }

  carveRect(entranceTx - 2, entranceTy - 2, entranceTx + 2, entranceTy + 2, TILE_PATH);
  carveRect(nextPortalTx - 2, nextPortalTy - 2, nextPortalTx + 2, nextPortalTy + 2, TILE_PATH);

  const bossChestSpot = isFinalFloor
    ? { tx: nextPortalTx, ty: Math.max(4, nextPortalTy - 2) }
    : undefined;
  if (bossChestSpot) {
    setTile(bossChestSpot.tx, bossChestSpot.ty, TILE_CHEST);
  }

  const isWalkable = (x: number, y: number) => {
    const t = getTile(x, y);
    return !isTileSolid(t) && t !== TILE_CHEST;
  };

  const mobSpots: { tx: number; ty: number }[] = [];
  for (let attempt = 0; attempt < 400 && mobSpots.length < 12; attempt++) {
    const tx = 4 + Math.floor(rng() * (W - 8));
    const ty = 4 + Math.floor(rng() * (H - 8));
    if (!isWalkable(tx, ty)) continue;
    if (Math.hypot(tx - entranceTx, ty - entranceTy) < 9) continue;
    if (Math.hypot(tx - nextPortalTx, ty - nextPortalTy) < 3) continue;
    if (bossChestSpot && Math.hypot(tx - bossChestSpot.tx, ty - bossChestSpot.ty) < 2) continue;
    if (mobSpots.some((m) => Math.hypot(m.tx - tx, m.ty - ty) < 3.5)) continue;
    mobSpots.push({ tx, ty });
  }
  if (mobSpots.length === 0) {
    mobSpots.push({ tx: nextPortalTx, ty: nextPortalTy });
  }

  const bossSpot = { tx: nextPortalTx, ty: nextPortalTy };

  // Destructible crates removed completely; spawn ONLY 1 to 3 hidden secondary chests across the entire dungeon
  const crateKeys: string[] = [];
  const chestKeys: string[] = [];
  if (!isFinalFloor && maxFloors > 1) {
    const dngChestRng = createRng(((seed * 2654435761) ^ (zoneId.charCodeAt(0) * 918273)) >>> 0 || 4242);
    const nonFinalFloors = Array.from({ length: maxFloors - 1 }, (_, i) => i + 1);
    for (let i = nonFinalFloors.length - 1; i > 0; i--) {
      const j = Math.floor(dngChestRng() * (i + 1));
      [nonFinalFloors[i], nonFinalFloors[j]] = [nonFinalFloors[j], nonFinalFloors[i]];
    }
    const totalSecondaryChests = Math.min(nonFinalFloors.length, 1 + Math.floor(dngChestRng() * 3));
    const chosenFloors = new Set(nonFinalFloors.slice(0, totalSecondaryChests));
    if (chosenFloors.has(floor)) {
      // Place 1 well-hidden secondary chest away from main entrance and exit portal
      for (let attempt = 0; attempt < 260 && chestKeys.length < 1; attempt++) {
        const tx = 5 + Math.floor(rng() * (W - 10));
        const ty = 5 + Math.floor(rng() * (H - 10));
        const t = getTile(tx, ty);
        if (t !== floorTile && (attempt < 140 || t !== TILE_PATH)) continue;
        if (Math.hypot(tx - entranceTx, ty - entranceTy) < 11) continue;
        if (Math.hypot(tx - nextPortalTx, ty - nextPortalTy) < 7) continue;
        if (mobSpots.some((m) => m.tx === tx && m.ty === ty)) continue;
        setTile(tx, ty, TILE_CHEST);
        chestKeys.push(`${tx},${ty}`);
      }
    }
  }

  const layout: DungeonLayoutData = {
    map: {
      width: W,
      height: H,
      tileSize: TILE_SIZE,
      tiles,
    },
    biome,
    archetype,
    entranceTx,
    entranceTy,
    nextPortalTx,
    nextPortalTy,
    mobSpots,
    bossSpot,
    bossChestSpot,
    crateKeys,
    chestKeys,
  };

  if (dungeonLayoutCache.size > 64) {
    const firstKey = dungeonLayoutCache.keys().next().value;
    if (firstKey) dungeonLayoutCache.delete(firstKey);
  }
  dungeonLayoutCache.set(cacheKey, layout);
  return layout;
}

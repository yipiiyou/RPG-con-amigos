import type { DetailedBiomeId } from './worldMap.ts';
import {
  BIOME_ANCHORS,
  type BiomeAnchor,
  DEMON_KING_SPAWN_TX,
  DEMON_KING_SPAWN_TY,
  MAP_HEIGHT,
  MAP_WIDTH,
  SAFE_CITIES,
  WORLD_ROAD_SEGMENTS,
  getDetailedBiomeAt,
  getLandMaskAtTile,
} from './worldMap.ts';
import type { DungeonZoneId, PlayerEntity } from './types.ts';

export const BIOME_PROGRESSION_ORDER: readonly DetailedBiomeId[] = [
  'meadows',
  'forest',
  'lakes',
  'canyon',
  'crystals',
  'tundra',
  'volcanic',
  'abyss',
];

export interface RegionRequirementInfo {
  biomeId: DetailedBiomeId;
  tierIndex: number;
  name: string;
  levelRange: string;
  requiredLevel: number;
  prevBiomeId: DetailedBiomeId | null;
  prevBiomeName: string | null;
}

export interface RecommendedDestination {
  biomeId: DetailedBiomeId;
  title: string;
  levelRange: string;
  subtitle: string;
  tx: number;
  ty: number;
  requiredLevel: number;
  isUnlocked: boolean;
  iconKind: 'city' | 'landmark' | 'citadel';
}

export interface WorldBorderGate {
  id: string;
  fromBiome: DetailedBiomeId;
  toBiome: DetailedBiomeId;
  fromName: string;
  toName: string;
  requiredLevel: number;
  tx: number;
  ty: number;
  yaw: number;
}

export interface WorldSignpost {
  id: string;
  tx: number;
  ty: number;
  yaw: number;
  lines: string[];
  crystalColor: number;
  accentHex: string;
}

export interface BorderContourSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  lowBiome: DetailedBiomeId;
  highBiome: DetailedBiomeId;
}

const REGION_TARGET_COORDS: Record<
  DetailedBiomeId,
  { tx: number; ty: number; title: string; iconKind: 'city' | 'landmark' | 'citadel' }
> = {
  meadows: { tx: SAFE_CITIES[0].centerTx, ty: SAFE_CITIES[0].centerTy, title: 'Aldea del Alba', iconKind: 'city' },
  forest: { tx: SAFE_CITIES[1].centerTx, ty: SAFE_CITIES[1].centerTy, title: 'Bosque Élfico · Bruma Verde', iconKind: 'city' },
  lakes: { tx: SAFE_CITIES[2].centerTx, ty: SAFE_CITIES[2].centerTy, title: 'Lagos Celestiales · Ceniza', iconKind: 'city' },
  canyon: { tx: SAFE_CITIES[3].centerTx, ty: SAFE_CITIES[3].centerTy, title: 'Cañón del Viento · Crepúsculo', iconKind: 'city' },
  crystals: { tx: 2660, ty: 1580, title: 'Minas Arcanas de Cristal', iconKind: 'landmark' },
  tundra: { tx: SAFE_CITIES[4].centerTx, ty: SAFE_CITIES[4].centerTy, title: 'Tundra Helada · Puerto Escarcha', iconKind: 'city' },
  volcanic: { tx: SAFE_CITIES[5].centerTx, ty: SAFE_CITIES[5].centerTy, title: 'Cordillera Volcánica · Carmesí', iconKind: 'city' },
  abyss: { tx: SAFE_CITIES[6].centerTx, ty: SAFE_CITIES[6].centerTy, title: 'Abismo Carmesí · Umbral', iconKind: 'city' },
};

export function getRegionTierIndex(biomeId: DetailedBiomeId): number {
  const idx = BIOME_PROGRESSION_ORDER.indexOf(biomeId);
  return idx >= 0 ? idx : 0;
}

export function getBiomeAnchor(biomeId: DetailedBiomeId): BiomeAnchor {
  return BIOME_ANCHORS.find((a) => a.id === biomeId) ?? BIOME_ANCHORS[0];
}

export function getBiomeForDungeonZone(zoneId: DungeonZoneId, level = 1): DetailedBiomeId {
  if (zoneId === 'meadows') return 'meadows';
  if (zoneId === 'forest') return 'forest';
  if (zoneId === 'ashen') return 'lakes';
  if (zoneId === 'ruins') return level >= 480 ? 'crystals' : 'canyon';
  if (zoneId === 'tundra') return 'tundra';
  return level >= 1650 ? 'abyss' : 'volcanic';
}

export function getRegionUnlockRequirement(biomeId: DetailedBiomeId): RegionRequirementInfo {
  const tierIndex = getRegionTierIndex(biomeId);
  const anchor = getBiomeAnchor(biomeId);
  if (tierIndex === 0) {
    return {
      biomeId,
      tierIndex: 0,
      name: anchor.name,
      levelRange: anchor.levelRange,
      requiredLevel: 1,
      prevBiomeId: null,
      prevBiomeName: null,
    };
  }
  const prevId = BIOME_PROGRESSION_ORDER[tierIndex - 1];
  const prevAnchor = getBiomeAnchor(prevId);
  return {
    biomeId,
    tierIndex,
    name: anchor.name,
    levelRange: anchor.levelRange,
    requiredLevel: anchor.minLv,
    prevBiomeId: prevId,
    prevBiomeName: prevAnchor.name,
  };
}

export function isRegionUnlockedForPlayer(
  player: Pick<PlayerEntity, 'level' | 'unlockedRegions'> | null | undefined,
  biomeId: DetailedBiomeId
): boolean {
  const tier = getRegionTierIndex(biomeId);
  if (tier === 0) return true;
  if (!player) return false;
  const anchor = getBiomeAnchor(biomeId);
  if (player.level >= anchor.minLv) return true;
  return Boolean(player.unlockedRegions?.includes(biomeId));
}

export function syncPlayerUnlockedRegions(player: PlayerEntity): BiomeAnchor[] {
  const set = new Set<string>(player.unlockedRegions ?? []);
  set.add('meadows');
  const newlyUnlocked: BiomeAnchor[] = [];
  for (let i = 1; i < BIOME_PROGRESSION_ORDER.length; i++) {
    const id = BIOME_PROGRESSION_ORDER[i];
    const anchor = getBiomeAnchor(id);
    if (player.level >= anchor.minLv && !set.has(id)) {
      set.add(id);
      newlyUnlocked.push(anchor);
    }
  }
  player.unlockedRegions = Array.from(set);
  return newlyUnlocked;
}

export function unlockNextRegionAfterBoss(
  player: PlayerEntity,
  defeatedBiomeId: DetailedBiomeId
): BiomeAnchor | null {
  const tier = getRegionTierIndex(defeatedBiomeId);
  if (tier < 0 || tier >= BIOME_PROGRESSION_ORDER.length - 1) return null;
  const nextId = BIOME_PROGRESSION_ORDER[tier + 1];
  const set = new Set<string>(player.unlockedRegions ?? ['meadows']);
  set.add('meadows');
  set.add(defeatedBiomeId);
  const wasUnlocked = set.has(nextId) || player.level >= getBiomeAnchor(nextId).minLv;
  set.add(nextId);
  player.unlockedRegions = Array.from(set);
  return wasUnlocked ? null : getBiomeAnchor(nextId);
}

export function getRecommendedDestination(
  player: Pick<PlayerEntity, 'level' | 'x' | 'y' | 'unlockedRegions'>,
  demonKingDefeated = false
): RecommendedDestination {
  const ptx = Math.max(0, Math.min(MAP_WIDTH - 1, Math.floor(player.x / 48)));
  const pty = Math.max(0, Math.min(MAP_HEIGHT - 1, Math.floor(player.y / 48)));
  const currentBiome = getDetailedBiomeAt(ptx, pty);
  const currentTileTier = getRegionTierIndex(currentBiome);

  // Highest progression tier that matches the hero's current level
  let levelTier = 0;
  for (let i = BIOME_PROGRESSION_ORDER.length - 1; i >= 0; i--) {
    const anchor = getBiomeAnchor(BIOME_PROGRESSION_ORDER[i]);
    if (player.level >= anchor.minLv) {
      levelTier = i;
      break;
    }
  }

  // Endgame: Lv. 1700+ guides straight to Demon King Citadel until defeated
  if (levelTier >= 7) {
    if (!demonKingDefeated) {
      return {
        biomeId: 'abyss',
        title: 'Ciudadela del Rey Demonio',
        levelRange: 'Nv. 2000',
        subtitle:
          currentTileTier < 7
            ? '¡Desbloqueado! Avanza al Abismo'
            : 'Siguiente Destino Recomendado',
        tx: DEMON_KING_SPAWN_TX,
        ty: DEMON_KING_SPAWN_TY,
        requiredLevel: 1700,
        isUnlocked: isRegionUnlockedForPlayer(player, 'abyss'),
        iconKind: 'citadel',
      };
    }
    const umb = REGION_TARGET_COORDS.abyss;
    return {
      biomeId: 'abyss',
      title: umb.title,
      levelRange: 'Nv. 1700 – 2000+',
      subtitle: 'Mazmorras Infinitas del Abismo',
      tx: umb.tx,
      ty: umb.ty,
      requiredLevel: 1700,
      isUnlocked: true,
      iconKind: 'city',
    };
  }

  // If player unlocked a region matching their level that they haven't reached yet, guide to it first;
  // once inside (or at starter Lv 1-19), point forward to the next sequential biome!
  const targetTier =
    levelTier > 0 && currentTileTier < levelTier ? levelTier : Math.min(7, levelTier + 1);
  const targetBiome = BIOME_PROGRESSION_ORDER[targetTier];
  const anchor = getBiomeAnchor(targetBiome);
  const coord = REGION_TARGET_COORDS[targetBiome];
  const unlocked = isRegionUnlockedForPlayer(player, targetBiome);

  return {
    biomeId: targetBiome,
    title: coord.title,
    levelRange: anchor.levelRange,
    subtitle:
      unlocked && currentTileTier < targetTier
        ? '¡Región Desbloqueada! Siguiente Zona'
        : 'Siguiente Zona Recomendada',
    tx: coord.tx,
    ty: coord.ty,
    requiredLevel: anchor.minLv,
    isUnlocked: unlocked,
    iconKind: coord.iconKind,
  };
}

function buildWorldBorderGates(): WorldBorderGate[] {
  const gates: WorldBorderGate[] = [];
  for (let s = 0; s < WORLD_ROAD_SEGMENTS.length; s++) {
    const [ax, ay, bx, by] = WORLD_ROAD_SEGMENTS[s];
    const segLen = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(12, Math.ceil(segLen / 3));
    let prevBiome: DetailedBiomeId | null = null;
    let prevX = ax;
    let prevY = ay;

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const lx = ax + (bx - ax) * t;
      const ly = ay + (by - ay) * t;
      // Approximate visual road centerline matching getRoadProximityAtTile curve
      const fx = Math.round(lx - Math.sin(ly * 0.011 + lx * 0.004) * 14);
      const fy = Math.round(ly - Math.cos(lx * 0.011 - ly * 0.004) * 14);
      if (fx < 20 || fy < 20 || fx >= MAP_WIDTH - 20 || fy >= MAP_HEIGHT - 20) continue;
      if (getLandMaskAtTile(fx, fy) < 0.06) continue;

      const curBiome = getDetailedBiomeAt(fx, fy);
      if (prevBiome && curBiome !== prevBiome) {
        const tierA = getRegionTierIndex(prevBiome);
        const tierB = getRegionTierIndex(curBiome);
        if (tierA !== tierB) {
          const fromBiome = tierA < tierB ? prevBiome : curBiome;
          const toBiome = tierA < tierB ? curBiome : prevBiome;
          const duplicate = gates.some(
            (g) => g.toBiome === toBiome && Math.hypot(g.tx - fx, g.ty - fy) < 120
          );
          if (!duplicate) {
            const dx = fx - prevX;
            const dy = fy - prevY;
            const forwardSign = tierA < tierB ? 1 : -1;
            const yaw = Math.atan2(dx * forwardSign, dy * forwardSign);
            const fromAnchor = getBiomeAnchor(fromBiome);
            const toAnchor = getBiomeAnchor(toBiome);
            gates.push({
              id: `gate_${fromBiome}_${toBiome}_${gates.length}`,
              fromBiome,
              toBiome,
              fromName: fromAnchor.name,
              toName: toAnchor.name,
              requiredLevel: toAnchor.minLv,
              tx: fx,
              ty: fy,
              yaw,
            });
          }
        }
      }
      prevBiome = curBiome;
      prevX = fx;
      prevY = fy;
    }
  }
  return gates;
}

export const WORLD_BORDER_GATES: readonly WorldBorderGate[] = buildWorldBorderGates();

export const WORLD_SIGNPOSTS: readonly WorldSignpost[] = [
  {
    id: 'sign_alba_east_gate',
    tx: 418,
    ty: 2873,
    yaw: -Math.PI * 0.42,
    lines: ['→ Bosque Élfico (Nv. 20-100)', 'Villa de Bruma Verde'],
    crystalColor: 0x4ade80,
    accentHex: '#4ade80',
  },
  {
    id: 'sign_alba_north_gate',
    tx: 386,
    ty: 2841,
    yaw: 0.12,
    lines: ['Praderas del Alba (Nv. 1-20)', '↗ Ruta al Bosque Élfico'],
    crystalColor: 0x38bdf8,
    accentHex: '#38bdf8',
  },
  {
    id: 'sign_meadows_crossroad',
    tx: 640,
    ty: 2774,
    yaw: -Math.PI * 0.44,
    lines: ['→ Frontera Bosque (Nv. 20+)', '⚠ Guardián de Praderas cerca'],
    crystalColor: 0xfbbf24,
    accentHex: '#fbbf24',
  },
  {
    id: 'sign_bruma_north_fork',
    tx: 1251,
    ty: 2518,
    yaw: 0.16,
    lines: ['↑ Lagos Celestiales (Nv. 100-250)', '→ Cañón del Viento (Nv. 250-500)'],
    crystalColor: 0x38bdf8,
    accentHex: '#38bdf8',
  },
  {
    id: 'sign_bruma_east_exit',
    tx: 1300,
    ty: 2553,
    yaw: -Math.PI * 0.48,
    lines: ['→ Cañón del Viento (Nv. 250-500)', 'Ciudadela del Crepúsculo'],
    crystalColor: 0xa78bfa,
    accentHex: '#a78bfa',
  },
  {
    id: 'sign_lakes_mirador',
    tx: 948,
    ty: 1446,
    yaw: 0.2,
    lines: ['↑ Bastión de Ceniza (Nv. 100-250)', '→ Cascadas y Cristal (Nv. 500+)'],
    crystalColor: 0x38bdf8,
    accentHex: '#38bdf8',
  },
  {
    id: 'sign_canyon_east_fork',
    tx: 2358,
    ty: 2310,
    yaw: -Math.PI * 0.42,
    lines: ['↑ Minas de Cristal (Nv. 500-850)', '→ Cordillera Volcánica (Nv. 1250+)'],
    crystalColor: 0xc084fc,
    accentHex: '#c084fc',
  },
  {
    id: 'sign_crystals_hub',
    tx: 2668,
    ty: 1564,
    yaw: 0.25,
    lines: ['↑ Tundra Helada (Nv. 850-1250)', '↘ Fuerte Carmesí (Nv. 1250-1700)'],
    crystalColor: 0x67e8f9,
    accentHex: '#67e8f9',
  },
  {
    id: 'sign_tundra_east_exit',
    tx: 2902,
    ty: 822,
    yaw: -Math.PI * 0.48,
    lines: ['↗ Cumbre Glaciar (Nv. 1000+)', '→ Abismo Carmesí (Nv. 1700+)'],
    crystalColor: 0xf87171,
    accentHex: '#f87171',
  },
  {
    id: 'sign_volcanic_north',
    tx: 3968,
    ty: 2138,
    yaw: 0.22,
    lines: ['↑ Campamento Umbral (Nv. 1700+)', '↑ Trono Rey Demonio (Nv. 2000)'],
    crystalColor: 0xf97316,
    accentHex: '#f97316',
  },
  {
    id: 'sign_umbral_citadel',
    tx: 4418,
    ty: 866,
    yaw: -Math.PI * 0.35,
    lines: ['↗ Puertas Rey Demonio (Nv. 1950)', '⚠ Jefe Final Nv. 2000'],
    crystalColor: 0xef4444,
    accentHex: '#ef4444',
  },
];

function buildWorldBorderContours(): BorderContourSegment[] {
  const S = 28;
  const cols = Math.floor(MAP_WIDTH / S);
  const rows = Math.floor(MAP_HEIGHT / S);
  const biomes = new Array<DetailedBiomeId | null>(cols * rows).fill(null);

  for (let r = 0; r < rows; r++) {
    const ty = r * S + (S >> 1);
    for (let c = 0; c < cols; c++) {
      const tx = c * S + (S >> 1);
      if (getLandMaskAtTile(tx, ty) > 0.04) {
        biomes[r * cols + c] = getDetailedBiomeAt(tx, ty);
      }
    }
  }

  const segs: BorderContourSegment[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const bA = biomes[r * cols + c];
      if (!bA) continue;
      const tierA = getRegionTierIndex(bA);

      if (c + 1 < cols) {
        const bR = biomes[r * cols + (c + 1)];
        if (bR && bR !== bA) {
          const tierR = getRegionTierIndex(bR);
          const x = (c + 1) * S;
          segs.push({
            x1: x,
            y1: r * S,
            x2: x,
            y2: (r + 1) * S,
            lowBiome: tierA < tierR ? bA : bR,
            highBiome: tierA < tierR ? bR : bA,
          });
        }
      }
      if (r + 1 < rows) {
        const bD = biomes[(r + 1) * cols + c];
        if (bD && bD !== bA) {
          const tierD = getRegionTierIndex(bD);
          const y = (r + 1) * S;
          segs.push({
            x1: c * S,
            y1: y,
            x2: (c + 1) * S,
            y2: y,
            lowBiome: tierA < tierD ? bA : bD,
            highBiome: tierA < tierD ? bD : bA,
          });
        }
      }
    }
  }
  return segs;
}

export const WORLD_BORDER_CONTOURS: readonly BorderContourSegment[] = buildWorldBorderContours();

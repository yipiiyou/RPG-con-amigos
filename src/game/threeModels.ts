import * as THREE from 'three';
import { CRAFTING_MATERIALS, RARITY_COLORS } from '../shared/classes.ts';
import type {
  DungeonInstance,
  EnemyEntity,
  EnemyType,
  HerbKind,
  HeroClassId,
  Item,
  ItemRarity,
  NpcDefinition,
  WorldBuilding,
} from '../shared/types.ts';
import {
  type MonsterElementVariant,
  type OrganicCharacterFaceVariant,
  createGuildFloatingIconTexture,
  createHandMagicCircleTexture,
  createTextBadgeTexture,
  getBuildingWallPbr,
  getElementalMonsterPbr,
  getGuildEmblemTexture,
  getHeroSurfacePbr,
  getMonsterSurfacePbr,
  getOrganicCharacterFaceTexture,
  getPixelLeavesTexture,
  getPixelWindowTexture,
  getRoofShinglePbr,
  getTerrainPbrTextures,
  getRoadSignTexture,
  getBorderBarrierTexture,
  getBorderSignTexture,
} from './threeTextures.ts';
import type { SkillElement } from '../shared/types.ts';
import type { WorldBorderGate, WorldSignpost } from '../shared/progression.ts';
import { buildArcSlashRibbonMesh } from './combatVFX.ts';

export const SIM_TILE_WORLD_UNITS = 2.0;
export const SIM_TO_3D = SIM_TILE_WORLD_UNITS / 48;

export interface ArticulatedActorRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftKnee?: THREE.Group;
  rightKnee?: THREE.Group;
  leftElbow?: THREE.Group;
  rightElbow?: THREE.Group;
  hitMaterials: THREE.MeshStandardMaterial[];
  baseEmissives: THREE.Color[];
  baseEmissiveIntensities?: number[];
  baseRigMaterials?: THREE.MeshStandardMaterial[];
  baseRigEmissives?: THREE.Color[];
  baseRigEmissiveIntensities?: number[];
  equipMaterials?: THREE.MeshStandardMaterial[];
  headSocket?: THREE.Group;
  chestSocket?: THREE.Group;
  shouldersSocket?: THREE.Group;
  rightHandSocket?: THREE.Group;
  leftHandSocket?: THREE.Group;
  weaponTipSocket?: THREE.Group;
  hairGroup?: THREE.Group;
  tailGroup?: THREE.Group;
  capeMesh?: THREE.Object3D;
  staffLight?: THREE.PointLight;
  staffTipAnchor?: THREE.Object3D;
  auraAnchor?: THREE.Object3D;
  eliteAuraMesh?: THREE.Mesh;
  classId?: HeroClassId;
  armorKey?: string;
  weaponKey?: string;
  helmetKey?: string;
  shieldKey?: string;
  bootsKey?: string;
  rarityRank?: number;
  shieldMesh?: THREE.Object3D;
  castOrb?: THREE.Mesh;
  castSigil?: THREE.Group;
  weaponSigil?: THREE.Group;
  arcSlashRibbon?: THREE.Mesh;
  windupRing?: THREE.Mesh;
  questBadge?: THREE.Mesh;
  talkRing?: THREE.Mesh;
  wingsGroup?: THREE.Group;
}

export interface FirstPersonViewModelRig {
  root: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  weaponTipSocket?: THREE.Group;
  castOrb: THREE.Mesh;
  castSigil?: THREE.Group;
  weaponSigil?: THREE.Group;
  arcSlashRibbon?: THREE.Mesh;
  potionFlask: THREE.Group;
  classId: HeroClassId;
  armorKey: string;
  weaponKey: string;
  shieldKey?: string;
}

function createBeveledSwordBladeGeo(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.92);
  shape.lineTo(0.052, 0.7);
  shape.lineTo(0.068, 0.0);
  shape.lineTo(-0.068, 0.0);
  shape.lineTo(-0.052, 0.7);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.01,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.016,
    bevelThickness: 0.018,
  });
  geo.translate(0, 0, -0.005);
  geo.computeVertexNormals();
  return geo;
}

function createKiteShieldGeo(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.34);
  shape.lineTo(0.26, 0.28);
  shape.lineTo(0.24, -0.05);
  shape.lineTo(0, -0.38);
  shape.lineTo(-0.24, -0.05);
  shape.lineTo(-0.26, 0.28);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.014,
    bevelThickness: 0.016,
  });
  geo.translate(0, 0, -0.018);
  geo.computeVertexNormals();
  return geo;
}

function createTowerShieldGeo(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.3, 0.44);
  shape.lineTo(0.3, 0.44);
  shape.lineTo(0.32, 0.12);
  shape.lineTo(0.27, -0.36);
  shape.lineTo(0, -0.48);
  shape.lineTo(-0.27, -0.36);
  shape.lineTo(-0.32, 0.12);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.018,
    bevelThickness: 0.018,
  });
  geo.translate(0, 0, -0.025);
  geo.computeVertexNormals();
  return geo;
}

function createTwistedStaffGeo(): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const segs = 14;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const y = -0.68 + t * 1.36;
    const twist = t * Math.PI * 2.5;
    const rad = t > 0.78 ? 0.038 * (t - 0.78) * 5 : 0.022 * Math.sin(t * Math.PI * 1.8);
    pts.push(new THREE.Vector3(Math.cos(twist) * rad, y, Math.sin(twist) * rad));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 24, 0.038, 8, false);
}

function createCapeGeo(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.24, 0.56);
  shape.lineTo(0.24, 0.56);
  shape.lineTo(0.4, -0.56);
  shape.lineTo(-0.4, -0.56);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelSegments: 1,
    steps: 1,
    bevelSize: 0.01,
    bevelThickness: 0.01,
  });
  geo.translate(0, -0.56, -0.016);
  geo.computeVertexNormals();
  return geo;
}

function createOrganicChestGeo(): THREE.BufferGeometry {
  // Athletic V-tapered ARPG torso: narrow waist -> ribcage -> broad chest/clavicle slope
  const pts = [
    new THREE.Vector2(0.01, -0.22),
    new THREE.Vector2(0.116, -0.21),
    new THREE.Vector2(0.126, -0.13),
    new THREE.Vector2(0.158, -0.02),
    new THREE.Vector2(0.212, 0.09),
    new THREE.Vector2(0.225, 0.16),
    new THREE.Vector2(0.195, 0.22),
    new THREE.Vector2(0.125, 0.265),
    new THREE.Vector2(0.064, 0.29),
    new THREE.Vector2(0.01, 0.29),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.scale(1.0, 1.0, 0.64);
  geo.computeVertexNormals();
  return geo;
}

function createOrganicPelvisGeo(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.01, -0.1),
    new THREE.Vector2(0.126, -0.09),
    new THREE.Vector2(0.155, 0.0),
    new THREE.Vector2(0.142, 0.06),
    new THREE.Vector2(0.118, 0.1),
    new THREE.Vector2(0.01, 0.1),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.scale(1.0, 1.0, 0.68);
  geo.computeVertexNormals();
  return geo;
}

const OVAL_HEAD_PROFILE: Array<[number, number]> = [
  [0.01, 0.008],
  [0.068, 0.045],
  [0.106, 0.11],
  [0.118, 0.17],
  [0.114, 0.23],
  [0.072, 0.28],
  [0.01, 0.3],
];

function createOvalHeadGeo(): THREE.BufferGeometry {
  const pts = OVAL_HEAD_PROFILE.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, 22);
  geo.scale(0.84, 1.0, 0.94);
  geo.computeVertexNormals();
  return geo;
}

function createCurvedFacePatchGeo(): THREE.BufferGeometry {
  // Follows exact ovalHead curvature over the facial zone (y=0.045..0.23) so eyes/mouth wrap cleanly
  const pts = OVAL_HEAD_PROFILE.slice(1, 5).map(([r, y]) => new THREE.Vector2(r + 0.0024, y));
  const geo = new THREE.LatheGeometry(pts, 18, -0.58, 1.16);
  geo.scale(0.84, 1.0, 0.94);
  geo.computeVertexNormals();
  return geo;
}

function createTaperedThighGeo(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.01, -0.52),
    new THREE.Vector2(0.064, -0.51),
    new THREE.Vector2(0.072, -0.36),
    new THREE.Vector2(0.092, -0.15),
    new THREE.Vector2(0.088, 0.0),
    new THREE.Vector2(0.01, 0.02),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  geo.computeVertexNormals();
  return geo;
}

function createTaperedShinGeo(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.01, -0.49),
    new THREE.Vector2(0.046, -0.47),
    new THREE.Vector2(0.056, -0.32),
    new THREE.Vector2(0.074, -0.15),
    new THREE.Vector2(0.066, -0.02),
    new THREE.Vector2(0.01, 0.01),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  geo.computeVertexNormals();
  return geo;
}

function createTaperedForearmGeo(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.01, -0.31),
    new THREE.Vector2(0.036, -0.3),
    new THREE.Vector2(0.046, -0.18),
    new THREE.Vector2(0.056, -0.09),
    new THREE.Vector2(0.05, 0.0),
    new THREE.Vector2(0.01, 0.01),
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  geo.computeVertexNormals();
  return geo;
}

function createBeveledPlateGeo(): THREE.BufferGeometry {
  const w = 0.76;
  const h = 0.76;
  const r = 0.16;
  const hw = w / 2;
  const hh = h / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.76,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.12,
    bevelThickness: 0.12,
  });
  geo.translate(0, 0, -0.38);
  geo.computeVertexNormals();
  return geo;
}

function createBeveledHammerHeadGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.34, -0.38);
  s.lineTo(0.34, -0.38);
  s.lineTo(0.42, -0.2);
  s.lineTo(0.42, 0.2);
  s.lineTo(0.34, 0.38);
  s.lineTo(-0.34, 0.38);
  s.lineTo(-0.42, 0.2);
  s.lineTo(-0.42, -0.2);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.68,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.08,
    bevelThickness: 0.08,
  });
  geo.translate(0, 0, -0.34);
  geo.computeVertexNormals();
  return geo;
}

function createHairLockGeo(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.14, 0),
    new THREE.Vector3(0.02, 0.04, 0.055),
    new THREE.Vector3(0.015, -0.1, 0.04),
    new THREE.Vector3(0, -0.2, -0.02),
  ]);
  const geo = new THREE.TubeGeometry(curve, 10, 0.042, 8, false);
  geo.computeVertexNormals();
  return geo;
}

function createGablePedimentGeo(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, 0);
  shape.lineTo(0.5, 0);
  shape.lineTo(0, 1);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1,
    bevelEnabled: false,
    steps: 1,
  });
  geo.translate(0, 0, -0.5);
  geo.computeVertexNormals();
  return geo;
}

const sharedGeo = {
  unitBox: new THREE.BoxGeometry(1, 1, 1),
  capsuleLimb: new THREE.CapsuleGeometry(0.11, 0.34, 6, 14),
  capsuleTorso: new THREE.CapsuleGeometry(0.28, 0.36, 8, 18),
  rpgChest: createOrganicChestGeo(),
  rpgPelvis: createOrganicPelvisGeo(),
  ovalHead: createOvalHeadGeo(),
  facePatch: createCurvedFacePatchGeo(),
  rpgThigh: createTaperedThighGeo(),
  rpgShin: createTaperedShinGeo(),
  rpgArmUpper: new THREE.CapsuleGeometry(0.056, 0.22, 8, 14),
  rpgArmLower: createTaperedForearmGeo(),
  rpgStyledHand: new THREE.CapsuleGeometry(0.036, 0.048, 6, 10),
  rpgLimbUpper: new THREE.CapsuleGeometry(0.09, 0.2, 8, 14),
  rpgLimbLower: new THREE.CapsuleGeometry(0.078, 0.2, 8, 14),
  rpgHand: new THREE.SphereGeometry(0.082, 12, 10),
  headSphere: new THREE.SphereGeometry(0.25, 22, 18),
  facePlane: new THREE.PlaneGeometry(0.35, 0.33),
  eyeSphere: new THREE.SphereGeometry(0.038, 12, 12),
  cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 20),
  cone: new THREE.ConeGeometry(0.5, 1, 18),
  roofPyramid4: new THREE.ConeGeometry(0.74, 1, 4),
  gablePediment: createGablePedimentGeo(),
  facetedRock: new THREE.DodecahedronGeometry(0.5, 1),
  ringGround: new THREE.RingGeometry(0.68, 0.84, 36),
  castGround: new THREE.RingGeometry(0.9, 1.12, 36),
  windupGround: new THREE.RingGeometry(0.95, 1.15, 32),
  shieldSphere: new THREE.SphereGeometry(1.15, 26, 20),
  curvedShieldArc: new THREE.CylinderGeometry(1.14, 1.14, 1.24, 14, 1, true, -0.44, 0.88),
  questDiamond: new THREE.OctahedronGeometry(0.22, 0),
  torusHalo: new THREE.TorusGeometry(0.46, 0.036, 10, 32),
  wristBand: new THREE.TorusGeometry(0.115, 0.022, 8, 18),
  shadowDisc: new THREE.CircleGeometry(0.68, 28),
  beveledBlade: createBeveledSwordBladeGeo(),
  beveledPlate: createBeveledPlateGeo(),
  beveledHammerHead: createBeveledHammerHeadGeo(),
  hairLock: createHairLockGeo(),
  kiteShield: createKiteShieldGeo(),
  towerShield: createTowerShieldGeo(),
  twistedStaff: createTwistedStaffGeo(),
  capeDrape: createCapeGeo(),
};

for (const g of Object.values(sharedGeo)) {
  g.userData.isCachedGeometry = true;
}

export const geometryCache = new Map<string, THREE.BufferGeometry>();
export const materialCache = new Map<string, THREE.Material>();

export function getCachedGeometry<T extends THREE.BufferGeometry>(
  key: string,
  factory: () => T
): T {
  const existing = geometryCache.get(key);
  if (existing) return existing as T;
  const created = factory();
  created.userData.isCachedGeometry = true;
  geometryCache.set(key, created);
  return created;
}

export function getCachedMaterial<T extends THREE.Material>(
  key: string,
  factory: () => T
): T {
  const existing = materialCache.get(key);
  if (existing) return existing as T;
  const created = factory();
  created.userData.isCachedMaterial = true;
  materialCache.set(key, created);
  return created;
}

export function disposeWorldCaches(): void {
  for (const geo of geometryCache.values()) {
    geo.dispose();
  }
  geometryCache.clear();
  for (const mat of materialCache.values()) {
    mat.dispose();
  }
  materialCache.clear();
}

export function getArmorVisualKey(armor?: Item | null): string {
  if (!armor) return 'none';
  return `${armor.name}:${armor.rarity}:${armor.level}:${armor.enchantLevel ?? 0}`;
}

export function getWeaponVisualKey(weapon?: Item | null): string {
  if (!weapon) return 'none';
  return `${weapon.name}:${weapon.rarity}:${weapon.level}:${weapon.enchantLevel ?? 0}`;
}

export function getHelmetVisualKey(helmet?: Item | null): string {
  if (!helmet) return 'none';
  return `${helmet.name}:${helmet.rarity}:${helmet.level}:${helmet.enchantLevel ?? 0}`;
}

export function getShieldVisualKey(shield?: Item | null): string {
  if (!shield) return 'none';
  return `${shield.name}:${shield.rarity}:${shield.level}:${shield.enchantLevel ?? 0}`;
}

export function getBootsVisualKey(boots?: Item | null): string {
  if (!boots) return 'none';
  return `${boots.name}:${boots.rarity}:${boots.level}:${boots.enchantLevel ?? 0}`;
}

/**
 * Disposes only unique Material instances attached to a character/viewmodel group.
 * Never disposes sharedGeo BufferGeometries or cached materials!
 */
export function disposeGroupMaterials(root: THREE.Object3D): void {
  const mats = new Set<THREE.Material>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.material) return;
    if (Array.isArray(mesh.material)) {
      for (const m of mesh.material) {
        if (!m.userData?.isCachedMaterial) mats.add(m);
      }
    } else if (!mesh.material.userData?.isCachedMaterial) {
      mats.add(mesh.material);
    }
  });
  for (const m of mats) {
    m.dispose();
  }
}

type ArmorArchetype =
  | 'unarmored'
  | 'heavy_juggernaut'
  | 'plate'
  | 'templar'
  | 'mantle'
  | 'robe';

interface ArmorVisualSpec {
  archetype: ArmorArchetype;
  primaryColor: number;
  secondaryColor: number;
  trimColor: number;
  capeColor: number;
  glowColor: number;
  glowIntensity: number;
  metalness: number;
  roughness: number;
  hasPauldrons: boolean;
  pauldronScale: number;
  hasShoulderSpikes: boolean;
  hasCape: boolean;
  hasGauntlets: boolean;
  hasCrestedHelm: boolean;
  hasChestRune: boolean;
  hasRelicHalo: boolean;
  hasTabard: boolean;
  hasRobeSkirt: boolean;
  rarityRank: number;
  enchantLevel: number;
}

const RARITY_RANK: Record<ItemRarity, number> = {
  common: 0,
  magic: 1,
  rare: 2,
  epic: 3,
  legendary: 4,
  relic: 5,
};

interface WeaponVisualSpec {
  bladeColor: number;
  guardColor: number;
  gemColor: number;
  runeEmissive: number;
  runeIntensity: number;
  rarityRank: number;
  enchantLevel: number;
  scaleMult: number;
}

function resolveWeaponVisualSpec(classId: HeroClassId, weapon?: Item | null): WeaponVisualSpec {
  const rarity: ItemRarity = weapon?.rarity ?? 'common';
  const rank = weapon ? RARITY_RANK[rarity] : 0;
  const enchant = weapon?.enchantLevel ?? 0;
  const name = (weapon?.name ?? '').toLowerCase();

  let bladeColor = classId === 'vanguard' ? 0xdbe3ee : 0xe2e8f0;
  let guardColor = classId === 'vanguard' ? 0x94a3b8 : 0xd97706;
  let gemColor =
    classId === 'mage'
      ? 0xc084fc
      : classId === 'healer'
      ? 0x6ee7b7
      : classId === 'vanguard'
      ? 0xf59e0b
      : 0x38bdf8;

  if (rank === 1) guardColor = 0x38bdf8;
  else if (rank === 2) guardColor = 0xf59e0b;
  else if (rank === 3) {
    guardColor = 0xc084fc;
    bladeColor = 0xd8b4fe;
  } else if (rank === 4) {
    guardColor = 0xfbbf24;
    bladeColor = 0xfef3c7;
  } else if (rank >= 5) {
    guardColor = 0xf43f5e;
    bladeColor = 0xfecdd3;
  }

  if (name.includes('fuego') || name.includes('llama') || name.includes('brasa') || name.includes('sol')) {
    gemColor = 0xf97316;
    guardColor = 0xfbbf24;
  } else if (name.includes('hielo') || name.includes('escarcha') || name.includes('glaciar')) {
    gemColor = 0x38bdf8;
    bladeColor = 0xe0f2fe;
  } else if (name.includes('obsidiana') || name.includes('abismo') || name.includes('sombra')) {
    bladeColor = 0x334155;
    gemColor = 0xf43f5e;
  } else if (name.includes('sagrado') || name.includes('seraf') || name.includes('luz')) {
    gemColor = 0xfde047;
    guardColor = 0xfef08a;
  } else if (name.includes('éter') || name.includes('eter') || name.includes('arcano')) {
    gemColor = 0xa855f7;
  }

  const runeIntensity =
    rank >= 2 || enchant > 0 ? 0.55 + rank * 0.28 + enchant * 0.22 : classId === 'mage' || classId === 'healer' ? 1.45 : 0;

  return {
    bladeColor,
    guardColor,
    gemColor,
    runeEmissive: gemColor,
    runeIntensity,
    rarityRank: rank,
    enchantLevel: enchant,
    scaleMult: 1 + Math.min(0.24, rank * 0.035 + enchant * 0.02),
  };
}

function resolveArmorVisualSpec(classId: HeroClassId, armor?: Item | null): ArmorVisualSpec {
  const rarity: ItemRarity = armor?.rarity ?? 'common';
  const rank = armor ? RARITY_RANK[rarity] : 0;
  const enchant = armor?.enchantLevel ?? 0;
  const name = (armor?.name ?? '').toLowerCase();

  // Base defaults per class when unarmored or before theme overrides
  let primaryColor =
    classId === 'knight'
      ? 0x2563eb
      : classId === 'vanguard'
      ? 0x475569
      : classId === 'mage'
      ? 0x7f1d1d
      : 0x047857;
  let secondaryColor =
    classId === 'knight'
      ? 0x1e3a5f
      : classId === 'vanguard'
      ? 0x1e293b
      : classId === 'mage'
      ? 0x3b0764
      : 0x064e3b;
  let trimColor =
    classId === 'knight'
      ? 0x94a3b8
      : classId === 'vanguard'
      ? 0xcbd5e1
      : classId === 'mage'
      ? 0xa855f7
      : 0xd1fae5;
  let capeColor = secondaryColor;

  let archetype: ArmorArchetype = 'unarmored';
  if (armor) {
    if (
      classId === 'vanguard' ||
      name.includes('acorazado') ||
      name.includes('coloso') ||
      name.includes('roca') ||
      name.includes('bastión') ||
      name.includes('bastion') ||
      name.includes('titanio')
    ) {
      archetype = 'heavy_juggernaut';
    } else if (name.includes('cota') || name.includes('templario')) {
      archetype = 'templar';
    } else if (name.includes('manto')) {
      archetype = 'mantle';
    } else if (
      name.includes('túnica') ||
      name.includes('tunica') ||
      name.includes('vestidura') ||
      name.includes('ropaje') ||
      name.includes('toga')
    ) {
      archetype = 'robe';
    } else {
      archetype = 'plate';
    }
  }

  // Named armor theme palettes
  if (name.includes('obsidiana')) {
    primaryColor = 0x1c1926;
    secondaryColor = 0x2d1626;
    trimColor = 0xfb7185;
    capeColor = 0x4c0519;
  } else if (name.includes('león') || name.includes('leon')) {
    primaryColor = 0x1d4ed8;
    secondaryColor = 0x7c2d12;
    trimColor = 0xf59e0b;
    capeColor = 0x991b1b;
  } else if (name.includes('titanio')) {
    primaryColor = 0xcbd5e1;
    secondaryColor = 0x334155;
    trimColor = 0x38bdf8;
    capeColor = 0x0f172a;
  } else if (name.includes('conquistador')) {
    primaryColor = 0x334155;
    secondaryColor = 0x7f1d1d;
    trimColor = 0xfbbf24;
    capeColor = 0x7f1d1d;
  } else if (name.includes('templario')) {
    primaryColor = 0xe2e8f0;
    secondaryColor = 0xb91c1c;
    trimColor = 0xf59e0b;
    capeColor = 0x991b1b;
  } else if (name.includes('placas') && classId === 'knight') {
    primaryColor = 0x64748b;
    secondaryColor = 0x1e3a8a;
    trimColor = 0xe2e8f0;
    capeColor = 0x1e3a8a;
  } else if (name.includes('acorazado')) {
    primaryColor = 0x475569;
    secondaryColor = 0x1e293b;
    trimColor = 0xe2e8f0;
    capeColor = 0x0f172a;
  } else if (name.includes('roca eterna')) {
    primaryColor = 0x57534e;
    secondaryColor = 0x292524;
    trimColor = 0xd97706;
    capeColor = 0x44403c;
  } else if (name.includes('acero negro')) {
    primaryColor = 0x18181b;
    secondaryColor = 0x3f3f46;
    trimColor = 0xef4444;
    capeColor = 0x450a0a;
  } else if (name.includes('guardián real') || name.includes('guardian real')) {
    primaryColor = 0x1e40af;
    secondaryColor = 0x172554;
    trimColor = 0xfbbf24;
    capeColor = 0x1e3a8a;
  } else if (name.includes('coloso')) {
    primaryColor = 0x78350f;
    secondaryColor = 0x475569;
    trimColor = 0xfde047;
    capeColor = 0x451a03;
  } else if (name.includes('égida') || name.includes('egida')) {
    primaryColor = 0x334155;
    secondaryColor = 0x0f766e;
    trimColor = 0xfbbf24;
    capeColor = 0x134e4a;
  } else if (name.includes('archimago')) {
    primaryColor = 0x6b21a8;
    secondaryColor = 0x312e81;
    trimColor = 0xfbbf24;
    capeColor = 0x3b0764;
  } else if (name.includes('tormenta')) {
    primaryColor = 0x1e3a8a;
    secondaryColor = 0x0c4a6e;
    trimColor = 0x38bdf8;
    capeColor = 0x082f49;
  } else if (name.includes('cenizas')) {
    primaryColor = 0x292524;
    secondaryColor = 0x7c2d12;
    trimColor = 0xf97316;
    capeColor = 0x431407;
  } else if (name.includes('nexo')) {
    primaryColor = 0x312e81;
    secondaryColor = 0x581c87;
    trimColor = 0xc084fc;
    capeColor = 0x1e1b4b;
  } else if (name.includes('astral')) {
    primaryColor = 0x0f172a;
    secondaryColor = 0x1e3a8a;
    trimColor = 0xfde047;
    capeColor = 0x172554;
  } else if (name.includes('abisal')) {
    primaryColor = 0x1e1b4b;
    secondaryColor = 0x4a044e;
    trimColor = 0xe879f9;
    capeColor = 0x2e1065;
  } else if (name.includes('serafines')) {
    primaryColor = 0xf1f5f9;
    secondaryColor = 0xfef3c7;
    trimColor = 0xf59e0b;
    capeColor = 0xf8fafc;
  } else if (name.includes('sacra') || name.includes('santuario')) {
    primaryColor = 0x065f46;
    secondaryColor = 0xecfdf5;
    trimColor = 0xfbbf24;
    capeColor = 0x064e3b;
  } else if (name.includes('alba')) {
    primaryColor = 0x9a3412;
    secondaryColor = 0xfef3c7;
    trimColor = 0xfbbf24;
    capeColor = 0x7c2d12;
  } else if (name.includes('pureza') || name.includes('luz')) {
    primaryColor = 0x0d9488;
    secondaryColor = 0xf0fdfa;
    trimColor = 0xfde68a;
    capeColor = 0x115e59;
  }

  // Rarity rim / glow tint overrides
  const rarityHex = new THREE.Color(RARITY_COLORS[rarity]).getHex();
  if (armor && rank >= 1) {
    // Blend trim color slightly toward rarity jewel tone at higher rarities so rarity reads immediately
    if (rank === 1) {
      trimColor = new THREE.Color(trimColor).lerp(new THREE.Color(0x60a5fa), 0.35).getHex();
    } else if (rank === 2) {
      trimColor = new THREE.Color(trimColor).lerp(new THREE.Color(0xfbbf24), 0.4).getHex();
    } else if (rank === 3) {
      trimColor = new THREE.Color(trimColor).lerp(new THREE.Color(0xc084fc), 0.52).getHex();
    } else if (rank === 4) {
      trimColor = new THREE.Color(trimColor).lerp(new THREE.Color(0xf59e0b), 0.65).getHex();
    } else if (rank === 5) {
      trimColor = new THREE.Color(trimColor).lerp(new THREE.Color(0xf43f5e), 0.58).getHex();
    }
  }

  const isMetalBody =
    archetype === 'heavy_juggernaut' || archetype === 'plate' || archetype === 'templar';
  const metalness =
    archetype === 'unarmored'
      ? classId === 'knight' || classId === 'vanguard'
        ? 0.42
        : 0.08
      : isMetalBody
      ? Math.min(0.94, 0.72 + rank * 0.04)
      : Math.min(0.45, 0.14 + rank * 0.06);
  const roughness =
    archetype === 'unarmored'
      ? classId === 'knight' || classId === 'vanguard'
        ? 0.58
        : 0.85
      : isMetalBody
      ? Math.max(0.14, 0.38 - rank * 0.04)
      : Math.max(0.4, 0.72 - rank * 0.05);

  const glowIntensity =
    armor === null || armor === undefined
      ? 0
      : Math.max(0, (rank >= 2 ? (rank - 1) * 0.28 : rank * 0.1) + enchant * 0.16);

  return {
    archetype,
    primaryColor,
    secondaryColor,
    trimColor,
    capeColor,
    glowColor: armor ? rarityHex : 0x000000,
    glowIntensity,
    metalness,
    roughness,
    hasPauldrons: archetype !== 'unarmored' && (isMetalBody || archetype === 'mantle' || rank >= 2),
    pauldronScale:
      archetype === 'heavy_juggernaut'
        ? 1.18 + rank * 0.06
        : isMetalBody
        ? 0.92 + rank * 0.05
        : 0.74 + rank * 0.04,
    hasShoulderSpikes: Boolean(armor) && (rank >= 3 || archetype === 'heavy_juggernaut'),
    hasCape: Boolean(armor) && (archetype === 'mantle' || rank >= 3 || (rank >= 2 && isMetalBody)),
    hasGauntlets: archetype !== 'unarmored',
    hasCrestedHelm:
      Boolean(armor) &&
      (rank >= 2 || archetype === 'heavy_juggernaut' || archetype === 'plate'),
    hasChestRune: Boolean(armor) && (rank >= 3 || enchant >= 2),
    hasRelicHalo: Boolean(armor) && (rank >= 5 || name.includes('serafines')),
    hasTabard: archetype === 'templar',
    hasRobeSkirt: archetype === 'robe' || archetype === 'mantle',
    rarityRank: rank,
    enchantLevel: enchant,
  };
}

function makeMat(
  color: number | string,
  opts: {
    roughness?: number;
    metalness?: number;
    emissive?: number | string;
    emissiveIntensity?: number;
    emissiveMap?: THREE.Texture | null;
    map?: THREE.Texture | null;
    bumpMap?: THREE.Texture | null;
    roughnessMap?: THREE.Texture | null;
    bumpScale?: number;
    transparent?: boolean;
    opacity?: number;
    flatShading?: boolean;
    side?: THREE.Side;
  } = {}
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.65,
    metalness: opts.metalness ?? 0.12,
    emissive:
      opts.emissive !== undefined
        ? new THREE.Color(opts.emissive)
        : new THREE.Color(0x000000),
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    emissiveMap: opts.emissiveMap ?? null,
    map: opts.map ?? null,
    bumpMap: opts.bumpMap ?? null,
    roughnessMap: opts.roughnessMap ?? null,
    bumpScale: opts.bumpScale ?? 0.04,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    flatShading: opts.flatShading ?? false,
    side: opts.side ?? THREE.FrontSide,
  });
}

function addGeoPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  sx: number,
  sy: number,
  sz: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.MeshStandardMaterial,
  hitMats?: THREE.MeshStandardMaterial[],
  castShadow = true,
  rotX = 0,
  rotY = 0,
  rotZ = 0
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  if (rotX || rotY || rotZ) m.rotation.set(rotX, rotY, rotZ);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  if (hitMats) hitMats.push(mat);
  return m;
}

function addPart(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.MeshStandardMaterial,
  hitMats?: THREE.MeshStandardMaterial[],
  castShadow = true
): THREE.Mesh {
  return addGeoPart(parent, sharedGeo.unitBox, w, h, d, x, y, z, mat, hitMats, castShadow);
}

function addSculptedRpgHead(
  headGroup: THREE.Group,
  variant: OrganicCharacterFaceVariant,
  skinHex: string,
  skinMat: THREE.MeshStandardMaterial,
  hitMats: THREE.MeshStandardMaterial[]
): void {
  // Proportional oval ARPG/anime cranium + sculpted nose & ears + curved seamless face patch
  addGeoPart(headGroup, sharedGeo.ovalHead, 1.0, 1.0, 1.0, 0, 0.0, 0, skinMat, hitMats);
  addGeoPart(headGroup, sharedGeo.headSphere, 0.08, 0.14, 0.08, -0.102, 0.15, -0.01, skinMat, hitMats);
  addGeoPart(headGroup, sharedGeo.headSphere, 0.08, 0.14, 0.08, 0.102, 0.15, -0.01, skinMat, hitMats);
  addGeoPart(headGroup, sharedGeo.headSphere, 0.052, 0.075, 0.082, 0, 0.14, 0.108, skinMat, hitMats);

  const faceTex = getOrganicCharacterFaceTexture(variant, skinHex);
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    transparent: true,
    alphaTest: 0.02,
    depthWrite: false,
    roughness: 0.44,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const face = new THREE.Mesh(sharedGeo.facePatch, faceMat);
  face.position.set(0, 0, 0);
  headGroup.add(face);
  hitMats.push(faceMat);
}

/**
 * Procedural transparent bright-cyan magic circle plane for the hero's casting hand.
 * Uses fine concentric rings, geometric stars & runic symbols with emissiveIntensity 1.2.
 */
export function buildHandMagicCircleRig(radius = 0.28): THREE.Group {
  const group = new THREE.Group();
  const tex = createHandMagicCircleTexture();
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);

  const outerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex,
    emissive: new THREE.Color(0x22d3ee),
    emissiveMap: tex,
    emissiveIntensity: 1.2,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    roughness: 0.15,
    metalness: 0,
  });

  const innerMat = outerMat.clone();

  const outerPlane = new THREE.Mesh(geo, outerMat);
  const innerPlane = new THREE.Mesh(geo, innerMat);
  innerPlane.scale.setScalar(0.68);
  innerPlane.position.z = 0.008;

  group.add(outerPlane, innerPlane);
  group.userData.handCircleMats = [outerMat, innerMat];
  group.userData.handCircleMeshes = [outerPlane, innerPlane];
  group.visible = false;
  return group;
}

export function updateHandMagicCircleRig(
  group: THREE.Group,
  worldTime: number,
  opacity: number,
  colorHex = 0x22d3ee
): void {
  const mats = group.userData.handCircleMats as THREE.MeshStandardMaterial[] | undefined;
  const meshes = group.userData.handCircleMeshes as THREE.Mesh[] | undefined;
  const clamped = Math.max(0, Math.min(1, opacity));
  if (mats) {
    for (let i = 0; i < mats.length; i++) {
      mats[i].color.setHex(colorHex);
      mats[i].emissive.setHex(colorHex);
      mats[i].emissiveIntensity = 1.25 + clamped * 0.35;
      mats[i].opacity = i === 0 ? clamped : clamped * 0.88;
    }
  }
  if (meshes && meshes.length >= 2) {
    meshes[0].rotation.z = worldTime * 3.1;
    meshes[1].rotation.z = -worldTime * 4.6;
    const pulse = 1 + Math.sin(worldTime * 11) * 0.06;
    meshes[0].scale.setScalar(pulse);
    meshes[1].scale.setScalar(0.68 * (2 - pulse));
  }
}

function resolveMetalSurfaceKind(item?: Item | null): 'iron' | 'steel' | 'gold' | 'obsidian' {
  if (!item) return 'iron';
  const name = item.name.toLowerCase();
  if (name.includes('obsidiana') || name.includes('acero negro') || name.includes('abismo') || item.rarity === 'epic') {
    return name.includes('obsidiana') || name.includes('abismo') || item.rarity === 'epic' ? 'obsidian' : 'steel';
  }
  if (item.rarity === 'legendary' || item.rarity === 'relic' || item.rarity === 'rare' || item.level >= 40) {
    return 'gold';
  }
  if (item.rarity === 'magic' || item.level >= 12) {
    return 'steel';
  }
  return 'iron';
}

export function buildFirstPersonViewModelRig(
  classId: HeroClassId,
  armor: Item | null = null,
  weapon: Item | null = null,
  shield: Item | null = null
): FirstPersonViewModelRig {
  const root = new THREE.Group();
  const spec = resolveArmorVisualSpec(classId, armor);
  const wSpec = resolveWeaponVisualSpec(classId, weapon);
  const armorKey = getArmorVisualKey(armor);
  const weaponKey = getWeaponVisualKey(weapon);
  const shieldKey = getShieldVisualKey(shield);

  const isMetalSpec =
    Boolean(armor) &&
    (spec.archetype === 'heavy_juggernaut' ||
      spec.archetype === 'plate' ||
      spec.archetype === 'templar');
  const metalTier = resolveMetalSurfaceKind(armor);
  const primaryPbr = getHeroSurfacePbr(isMetalSpec ? metalTier : 'cloth');
  const cuffPbr = getHeroSurfacePbr(isMetalSpec ? metalTier : 'cloth');
  const leatherPbr = getHeroSurfacePbr('leather');
  const brassPbr = getHeroSurfacePbr(wSpec.rarityRank >= 2 || (shield && resolveWeaponVisualSpec(classId, shield).rarityRank >= 2) ? 'gold' : 'brass');
  const bladeTier = resolveMetalSurfaceKind(weapon);
  const bladePbr = getHeroSurfacePbr(bladeTier === 'iron' ? 'steel' : bladeTier);
  const woodPbr = getHeroSurfacePbr('wood');

  const sleeveColor = armor ? spec.primaryColor : classId === 'knight' ? 0x64748b : classId === 'vanguard' ? 0x78716c : classId === 'mage' ? 0x475569 : 0x6b8e78;
  const sleeveMat = makeMat(sleeveColor, {
    map: primaryPbr.map,
    bumpMap: primaryPbr.bumpMap,
    roughnessMap: primaryPbr.roughnessMap,
    bumpScale: 0.035,
    roughness: armor ? spec.roughness : 0.86,
    metalness: armor ? spec.metalness : 0.06,
  });
  const cuffMat = makeMat(spec.secondaryColor, {
    map: cuffPbr.map,
    bumpMap: cuffPbr.bumpMap,
    roughnessMap: cuffPbr.roughnessMap,
    bumpScale: 0.035,
    roughness: Math.max(0.2, spec.roughness - 0.08),
    metalness: Math.min(0.92, spec.metalness + 0.14),
  });
  const trimMat = makeMat(spec.trimColor, {
    map: brassPbr.map,
    bumpMap: brassPbr.bumpMap,
    roughnessMap: brassPbr.roughnessMap,
    bumpScale: 0.03,
    roughness: Math.max(0.15, 0.38 - spec.rarityRank * 0.04),
    metalness: 0.88,
    emissive: spec.glowIntensity > 0 ? spec.glowColor : 0x000000,
    emissiveIntensity: spec.glowIntensity * 0.65,
  });
  const gloveMat = makeMat(
    armor && spec.hasGauntlets ? spec.secondaryColor : 0xf2c88f,
    {
      map: armor && spec.hasGauntlets ? (isMetalSpec ? cuffPbr.map : leatherPbr.map) : undefined,
      bumpMap: armor && spec.hasGauntlets ? (isMetalSpec ? cuffPbr.bumpMap : leatherPbr.bumpMap) : undefined,
      bumpScale: 0.025,
      roughness: armor && spec.hasGauntlets ? Math.max(0.22, spec.roughness) : 0.56,
      metalness: armor && spec.hasGauntlets ? Math.min(0.88, spec.metalness + 0.25) : 0.04,
    }
  );
  const woodMat = makeMat(0x5c3d24, {
    map: woodPbr.map,
    bumpMap: woodPbr.bumpMap,
    roughnessMap: woodPbr.roughnessMap,
    bumpScale: 0.035,
    roughness: 0.82,
    metalness: 0.04,
  });

  const armW = classId === 'vanguard' || spec.archetype === 'heavy_juggernaut' ? 0.2 : 0.165;
  // Stylized Organic Left Arm & Hand in FPS view
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34, -0.31, -0.44);
  leftArm.rotation.set(0.18, 0.22, -0.1);
  addGeoPart(leftArm, sharedGeo.rpgLimbLower, armW * 4.5, armW * 5.2, armW * 4.5, 0, -0.01, 0.12, sleeveMat, undefined, false, Math.PI / 2 - 0.18, 0, 0);
  addGeoPart(leftArm, sharedGeo.rpgHand, armW * 5.4, armW * 4.7, armW * 5.8, 0.01, 0.04, -0.14, gloveMat, undefined, false);

  // Stylized Organic Right Arm & Hand in FPS view
  const rightArm = new THREE.Group();
  rightArm.position.set(0.36, -0.3, -0.46);
  rightArm.rotation.set(0.14, -0.16, 0.08);
  addGeoPart(rightArm, sharedGeo.rpgLimbLower, armW * 4.5, armW * 5.2, armW * 4.5, 0, -0.01, 0.12, sleeveMat, undefined, false, Math.PI / 2 - 0.18, 0, 0);
  addGeoPart(rightArm, sharedGeo.rpgHand, armW * 5.4, armW * 4.7, armW * 5.8, -0.01, 0.04, -0.14, gloveMat, undefined, false);

  // Cylindrical/Tapered Armor Bracers & Mantle Cuffs when Armor is equipped (Zero BoxGeometry)
  if (armor) {
    if (isMetalSpec) {
      addGeoPart(leftArm, sharedGeo.cylinder, armW + 0.035, 0.24, armW + 0.035, -0.01, 0.01, 0.03, cuffMat, undefined, false, Math.PI / 2 - 0.18, 0, 0);
      addGeoPart(leftArm, sharedGeo.torusHalo, armW * 0.65, armW * 0.65, armW * 0.85, -0.01, 0.035, -0.04, trimMat, undefined, false, -0.18, 0, 0);
      addGeoPart(rightArm, sharedGeo.cylinder, armW + 0.035, 0.24, armW + 0.035, 0.01, 0.01, 0.03, cuffMat, undefined, false, Math.PI / 2 - 0.18, 0, 0);
      addGeoPart(rightArm, sharedGeo.torusHalo, armW * 0.65, armW * 0.65, armW * 0.85, 0.01, 0.035, -0.04, trimMat, undefined, false, -0.18, 0, 0);
    } else {
      addGeoPart(leftArm, sharedGeo.cylinder, armW + 0.04, 0.14, armW + 0.04, 0, 0.02, -0.02, cuffMat, undefined, false, Math.PI / 2 - 0.18, 0, 0);
      addGeoPart(rightArm, sharedGeo.cylinder, armW + 0.04, 0.14, armW + 0.04, 0, 0.02, -0.02, cuffMat, undefined, false, Math.PI / 2 - 0.18, 0, 0);
    }

    if (spec.hasPauldrons) {
      const pS = spec.pauldronScale * 0.22;
      addGeoPart(leftArm, sharedGeo.headSphere, pS * 2.2, pS * 1.8, pS * 2.2, -0.05, 0.05, 0.28, trimMat, undefined, false);
      addGeoPart(rightArm, sharedGeo.headSphere, pS * 2.2, pS * 1.8, pS * 2.2, 0.05, 0.05, 0.28, trimMat, undefined, false);
    }
  }

  // FPS Off-hand Shield when Shield is equipped
  if (shield) {
    const shSpec = resolveWeaponVisualSpec(classId, shield);
    const shMat = makeMat(shSpec.guardColor, {
      map: brassPbr.map,
      bumpMap: brassPbr.bumpMap,
      roughness: 0.28,
      metalness: 0.86,
    });
    const shRuneMat = makeMat(shSpec.gemColor, {
      emissive: shSpec.runeEmissive,
      emissiveIntensity: Math.max(1.1, shSpec.runeIntensity),
      roughness: 0.16,
    });
    const useTower = classId === 'vanguard' || shield.name.toLowerCase().includes('baluarte') || shield.name.toLowerCase().includes('torre');
    addGeoPart(
      leftArm,
      useTower ? sharedGeo.towerShield : sharedGeo.kiteShield,
      useTower ? 0.75 : 0.72,
      useTower ? 0.75 : 0.72,
      useTower ? 0.75 : 0.72,
      -0.11,
      0.06,
      -0.12,
      armor ? cuffMat : shMat,
      undefined,
      false,
      0,
      Math.PI / 2 - 0.25,
      0
    );
    addGeoPart(leftArm, sharedGeo.questDiamond, 0.18, 0.22, 0.18, -0.14, 0.06, -0.13, shRuneMat, undefined, false);
  }

  // Only show weapons in FPS hands when a weapon is actually equipped
  if (weapon) {
    const wGuardMat = makeMat(wSpec.guardColor, {
      map: brassPbr.map,
      bumpMap: brassPbr.bumpMap,
      roughnessMap: brassPbr.roughnessMap,
      bumpScale: 0.03,
      roughness: Math.max(0.16, 0.34 - wSpec.rarityRank * 0.03),
      metalness: 0.88,
    });
    const wBladeMat = makeMat(bladeTier === 'obsidian' ? 0x2e293d : wSpec.bladeColor, {
      map: bladePbr.map,
      bumpMap: bladePbr.bumpMap,
      roughnessMap: bladePbr.roughnessMap,
      bumpScale: 0.028,
      roughness: 0.2,
      metalness: 0.9,
      emissive: wSpec.runeIntensity > 0.3 ? wSpec.runeEmissive : 0x000000,
      emissiveIntensity: wSpec.runeIntensity * 0.26,
    });
    const wRuneMat = makeMat(wSpec.gemColor, {
      emissive: wSpec.runeEmissive,
      emissiveIntensity: Math.max(1.3, wSpec.runeIntensity),
      roughness: 0.14,
      metalness: 0.25,
    });

    if (classId === 'knight') {
      const s = wSpec.scaleMult;
      // Ornate Beveled Knight Sword: leather grip, pommel, beveled winged crossguard, beveled metallic blade
      addGeoPart(rightArm, sharedGeo.cylinder, 0.044, 0.22, 0.044, -0.02, 0.03, -0.14, woodMat, undefined, false, 0.22, 0, 0);
      addGeoPart(rightArm, sharedGeo.questDiamond, 0.15, 0.18, 0.15, -0.02, -0.08, -0.11, wGuardMat, undefined, false);
      addGeoPart(rightArm, sharedGeo.beveledPlate, 0.24 * s, 0.04, 0.06, -0.02, 0.12, -0.16, wGuardMat, undefined, false, 0.22, 0, 0);
      addGeoPart(rightArm, sharedGeo.beveledBlade, 0.85 * s, 0.72 * s, 0.85, -0.02, 0.14, -0.17, wBladeMat, undefined, false, -0.25, 0, 0);
      if (wSpec.rarityRank >= 1 || wSpec.enchantLevel > 0) {
        addGeoPart(rightArm, sharedGeo.cylinder, 0.02, 0.52 * s, 0.028, -0.02, 0.42, -0.24, wRuneMat, undefined, false, -0.25, 0, 0);
      }
    } else if (classId === 'vanguard') {
      const s = wSpec.scaleMult;
      // Forged Chamfered Warhammer
      addGeoPart(rightArm, sharedGeo.cylinder, 0.052, 0.58 * s, 0.052, -0.02, 0.24, -0.2, woodMat, undefined, false, -0.28, 0, 0);
      addGeoPart(rightArm, sharedGeo.questDiamond, 0.18, 0.18, 0.18, -0.02, -0.05, -0.12, wGuardMat, undefined, false);
      addGeoPart(rightArm, sharedGeo.beveledHammerHead, 0.34 * s, 0.24 * s, 0.28 * s, -0.02, 0.49, -0.29, wBladeMat, undefined, false, -0.28, Math.PI / 2, 0);
      addGeoPart(rightArm, sharedGeo.cylinder, 0.12 * s, 0.36 * s, 0.12 * s, -0.02, 0.49, -0.29, wGuardMat, undefined, false, -0.28, 0, Math.PI / 2);
      addGeoPart(rightArm, sharedGeo.questDiamond, 0.32 * s, 0.38 * s, 0.32 * s, -0.02, 0.49, -0.29, wRuneMat, undefined, false);
    } else {
      const s = wSpec.scaleMult;
      // Twisted Wooden Staff with Metallic Ferrules + Floating Gem Crystal
      addGeoPart(rightArm, sharedGeo.twistedStaff, 0.58, 0.56, 0.58, -0.02, 0.22, -0.2, woodMat, undefined, false, -0.25, 0, 0);
      addGeoPart(rightArm, sharedGeo.cylinder, 0.08, 0.07, 0.08, -0.02, 0.48, -0.27, wGuardMat, undefined, false, -0.25, 0, 0);
      addGeoPart(rightArm, sharedGeo.torusHalo, 0.26 * s, 0.26 * s, 0.26 * s, -0.02, 0.59, -0.3, wGuardMat, undefined, false, 0.45, 0.3, 0);
      addGeoPart(rightArm, sharedGeo.questDiamond, 0.38 * s, 0.52 * s, 0.38 * s, -0.02, 0.6, -0.3, wRuneMat, undefined, false);
      if (!shield) {
        const palmOrb = addGeoPart(leftArm, sharedGeo.questDiamond, 0.24, 0.32, 0.24, 0.03, 0.08, -0.2, wRuneMat, undefined, false);
        palmOrb.name = 'palmFocus';
      }
    }
  }

  const weaponTipSocket = new THREE.Group();
  weaponTipSocket.name = 'fpsWeaponTipSocket';
  if (weapon) {
    const ws = wSpec.scaleMult;
    if (classId === 'knight') {
      weaponTipSocket.position.set(-0.02, 0.14 + 0.56 * ws, -0.22);
    } else if (classId === 'vanguard') {
      weaponTipSocket.position.set(-0.02, 0.49, -0.29);
    } else {
      weaponTipSocket.position.set(-0.02, 0.6, -0.3);
    }
  } else {
    weaponTipSocket.position.set(-0.01, 0.06, -0.22);
  }
  rightArm.add(weaponTipSocket);

  const weaponSigil = buildHandMagicCircleRig(0.28);
  weaponSigil.position.set(0, 0, 0);
  weaponSigil.visible = false;
  weaponTipSocket.add(weaponSigil);

  root.add(leftArm);
  root.add(rightArm);

  const castOrb = new THREE.Mesh(
    sharedGeo.questDiamond,
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    })
  );
  castOrb.scale.set(0.32, 0.32, 0.32);
  castOrb.position.set(0.01, 0.05, -0.24);
  castOrb.visible = false;
  leftArm.add(castOrb);

  const castSigil = buildHandMagicCircleRig(0.27);
  castSigil.position.set(0.01, 0.05, -0.22);
  castSigil.visible = false;
  leftArm.add(castSigil);

  const potionFlask = new THREE.Group();
  const flaskGlass = new THREE.Mesh(
    sharedGeo.headSphere,
    makeMat(0x34d399, {
      emissive: 0x10b981,
      emissiveIntensity: 1.4,
      transparent: true,
      opacity: 0.88,
      roughness: 0.12,
    })
  );
  flaskGlass.scale.set(0.24, 0.28, 0.24);
  const flaskNeck = new THREE.Mesh(sharedGeo.cylinder, makeMat(0xd6d3d1, { roughness: 0.3 }));
  flaskNeck.scale.set(0.045, 0.06, 0.045);
  flaskNeck.position.y = 0.07;
  potionFlask.add(flaskGlass, flaskNeck);
  potionFlask.position.set(-0.18, -0.18, -0.45);
  potionFlask.visible = false;
  root.add(potionFlask);

  const fpSlashPivot = new THREE.Group();
  fpSlashPivot.rotation.y = Math.PI;
  fpSlashPivot.position.set(0, -0.14, -0.35);
  const fpArcSlashRibbon = buildArcSlashRibbonMesh(0.74, Math.PI * 0.84, 0.28);
  fpSlashPivot.add(fpArcSlashRibbon);
  root.add(fpSlashPivot);

  return {
    root,
    leftArm,
    rightArm,
    weaponTipSocket,
    castOrb,
    castSigil,
    weaponSigil,
    arcSlashRibbon: fpArcSlashRibbon,
    potionFlask,
    classId,
    armorKey,
    weaponKey,
    shieldKey,
  };
}

export function buildDeathBackpackMesh(ownerName: string, isMine: boolean): THREE.Group {
  const g = new THREE.Group();
  const clothPbr = getHeroSurfacePbr('cloth');
  const leatherPbr = getHeroSurfacePbr('leather');
  const brassPbr = getHeroSurfacePbr('brass');
  const canvasMat = makeMat(0x6b543a, {
    map: clothPbr.map,
    bumpMap: clothPbr.bumpMap,
    bumpScale: 0.035,
    roughness: 0.86,
    metalness: 0.05,
  });
  const leatherMat = makeMat(0x472a18, {
    map: leatherPbr.map,
    bumpMap: leatherPbr.bumpMap,
    bumpScale: 0.035,
    roughness: 0.72,
    metalness: 0.1,
  });
  const brassMat = makeMat(0xf59e0b, {
    map: brassPbr.map,
    bumpMap: brassPbr.bumpMap,
    roughnessMap: brassPbr.roughnessMap,
    roughness: 0.28,
    metalness: 0.85,
  });
  const bedrollMat = makeMat(0x3f6212, {
    map: clothPbr.map,
    bumpMap: clothPbr.bumpMap,
    roughness: 0.88,
  });

  // Main backpack sack + top flap + bedroll
  addGeoPart(g, sharedGeo.unitBox, 0.82, 0.68, 0.56, 0, 0.36, 0, canvasMat);
  addGeoPart(g, sharedGeo.unitBox, 0.86, 0.18, 0.6, 0, 0.68, 0, leatherMat);
  addGeoPart(g, sharedGeo.cylinder, 0.26, 0.88, 0.26, 0, 0.82, -0.08, bedrollMat, undefined, true, 0, 0, Math.PI / 2);
  // Front supply pocket + brass buckles
  addGeoPart(g, sharedGeo.unitBox, 0.52, 0.38, 0.16, 0, 0.28, 0.33, leatherMat);
  addGeoPart(g, sharedGeo.unitBox, 0.12, 0.1, 0.06, -0.2, 0.54, 0.32, brassMat);
  addGeoPart(g, sharedGeo.unitBox, 0.12, 0.1, 0.06, 0.2, 0.54, 0.32, brassMat);

  // L4D2 emergency flare stick stuck beside pack
  const flareBody = addGeoPart(
    g,
    sharedGeo.cylinder,
    0.09,
    0.42,
    0.09,
    0.55,
    0.2,
    0.25,
    makeMat(0x991b1b, { roughness: 0.5 }),
    undefined,
    false,
    0.15,
    0,
    -0.2
  );
  flareBody.castShadow = false;
  const flareTip = new THREE.Mesh(
    sharedGeo.eyeSphere,
    new THREE.MeshBasicMaterial({ color: isMine ? 0xfbbf24 : 0xef4444 })
  );
  flareTip.scale.set(2.2, 2.2, 2.2);
  flareTip.position.set(0.58, 0.42, 0.28);
  flareTip.userData.isFlare = true;
  g.add(flareTip);

  // Vertical distress beacon beam so players can spot it from afar
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.32, 16, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: isMine ? 0xf59e0b : 0x94a3b8,
      transparent: true,
      opacity: isMine ? 0.22 : 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beam.position.set(0, 8, 0);
  beam.userData.isBeam = true;
  g.add(beam);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.84, 24),
    new THREE.MeshBasicMaterial({
      color: isMine ? 0xfbbf24 : 0x94a3b8,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  ring.userData.isRing = true;
  g.add(ring);

  const { texture, aspect } = createTextBadgeTexture(
    `Mochila de ${ownerName}`,
    isMine ? '#fde68a' : '#cbd5e1',
    'rgba(10,14,20,0.9)',
    isMine ? '#f59e0b' : '#475569',
    16
  );
  const label = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false })
  );
  label.scale.set(0.58 * aspect, 0.58, 1);
  label.position.set(0, 1.55, 0);
  g.add(label);

  return g;
}

function clearSocketGroup(socket: THREE.Group | undefined): void {
  if (!socket) return;
  while (socket.children.length > 0) {
    socket.remove(socket.children[0]);
  }
}

/**
 * Dynamically populates or clears the hero's equipment sockets (headSocket, chestSocket,
 * shouldersSocket, rightHandSocket, leftHandSocket + knee boot overlays) in real time
 * without rebuilding the rig. Strictly zero BoxGeometry on characters or equipment.
 */
export function applyHeroEquipmentSockets(
  rig: ArticulatedActorRig,
  classId: HeroClassId,
  armor: Item | null = null,
  weapon: Item | null = null,
  attachSocketLight = false,
  helmet: Item | null = null,
  shield: Item | null = null,
  boots: Item | null = null
): void {
  if (rig.equipMaterials && rig.equipMaterials.length > 0) {
    for (const m of rig.equipMaterials) {
      m.dispose();
    }
  }
  const eqMats: THREE.MeshStandardMaterial[] = [];
  rig.equipMaterials = eqMats;
  rig.staffLight = undefined;
  rig.staffTipAnchor = undefined;
  rig.capeMesh = undefined;
  rig.armorKey = getArmorVisualKey(armor);
  rig.weaponKey = getWeaponVisualKey(weapon);
  rig.helmetKey = getHelmetVisualKey(helmet);
  rig.shieldKey = getShieldVisualKey(shield);
  rig.bootsKey = getBootsVisualKey(boots);

  clearSocketGroup(rig.headSocket);
  clearSocketGroup(rig.chestSocket);
  clearSocketGroup(rig.shouldersSocket);
  clearSocketGroup(rig.rightHandSocket);
  clearSocketGroup(rig.leftHandSocket);

  // Clear previous boot overlays attached to knees
  for (const knee of [rig.leftKnee, rig.rightKnee]) {
    if (!knee) continue;
    for (let i = knee.children.length - 1; i >= 0; i--) {
      if (knee.children[i].userData?.isEquipBoot) {
        knee.remove(knee.children[i]);
      }
    }
  }

  const spec = resolveArmorVisualSpec(classId, armor);
  const helmSpec = resolveArmorVisualSpec(classId, helmet);
  const wSpec = resolveWeaponVisualSpec(classId, weapon);
  const shSpec = resolveWeaponVisualSpec(classId, shield);
  const bootSpec = resolveArmorVisualSpec(classId, boots);
  rig.rarityRank = Math.max(
    armor ? spec.rarityRank : 0,
    weapon ? wSpec.rarityRank : 0,
    helmet ? helmSpec.rarityRank : 0,
    shield ? shSpec.rarityRank : 0,
    boots ? bootSpec.rarityRank : 0
  );

  const bodyW = classId === 'vanguard' ? 1.16 : classId === 'knight' ? 1.0 : classId === 'mage' ? 0.88 : 0.9;
  const bodyD = classId === 'vanguard' ? 1.12 : classId === 'knight' ? 1.0 : classId === 'mage' ? 0.88 : 0.9;
  const limbScale = classId === 'vanguard' ? 1.12 : classId === 'mage' ? 0.88 : classId === 'healer' ? 0.9 : 1.0;

  // Toggle hair visibility only when an enclosed metallic helmet is worn
  if (rig.hairGroup) {
    const hasClosedHelm = Boolean(helmet) && (classId === 'knight' || classId === 'vanguard');
    rig.hairGroup.visible = !hasClosedHelm;
  }

  const clothPbr = getHeroSurfacePbr('cloth');
  const leatherPbr = getHeroSurfacePbr('leather');
  const capePbr = getHeroSurfacePbr('cape');
  const woodPbr = getHeroSurfacePbr('wood');

  // ---------- 1. HELMET -> headSocket (ovalHead center y=0.16, top y=0.30) ----------
  if (helmet && rig.headSocket) {
    const hMetalKind = resolveMetalSurfaceKind(helmet);
    const hIsMetal = classId === 'knight' || classId === 'vanguard' || helmSpec.archetype === 'templar';
    const hBasePbr = getHeroSurfacePbr(hIsMetal ? hMetalKind : 'cloth');
    const hTrimPbr = getHeroSurfacePbr(helmSpec.rarityRank >= 2 ? 'gold' : 'brass');
    const hPrimaryColor = hMetalKind === 'obsidian' ? 0x221c2e : helmSpec.primaryColor;

    const hPrimaryMat = makeMat(hPrimaryColor, {
      map: hBasePbr.map,
      bumpMap: hBasePbr.bumpMap,
      roughnessMap: hBasePbr.roughnessMap,
      bumpScale: 0.04,
      roughness: hIsMetal ? Math.max(0.18, helmSpec.roughness) : helmSpec.roughness,
      metalness: hIsMetal ? Math.max(0.75, helmSpec.metalness) : helmSpec.metalness,
      emissive: hMetalKind === 'obsidian' ? 0x6d28d9 : helmSpec.glowIntensity > 0.6 ? helmSpec.glowColor : 0x000000,
      emissiveIntensity: hMetalKind === 'obsidian' ? 0.45 : helmSpec.glowIntensity * 0.25,
    });
    const hSecondaryMat = makeMat(helmSpec.secondaryColor, {
      map: hIsMetal ? leatherPbr.map : clothPbr.map,
      bumpMap: hIsMetal ? leatherPbr.bumpMap : clothPbr.bumpMap,
      roughness: hIsMetal ? 0.46 : 0.64,
      metalness: hIsMetal ? 0.35 : 0.16,
    });
    const hTrimMat = makeMat(helmSpec.trimColor, {
      map: hTrimPbr.map,
      bumpMap: hTrimPbr.bumpMap,
      roughnessMap: hTrimPbr.roughnessMap,
      bumpScale: 0.032,
      roughness: Math.max(0.16, 0.32 - helmSpec.rarityRank * 0.03),
      metalness: 0.9,
      emissive: helmSpec.glowIntensity > 0 ? helmSpec.glowColor : 0x000000,
      emissiveIntensity: helmSpec.glowIntensity * 0.55,
    });
    const hRuneMat = makeMat(helmSpec.glowColor || helmSpec.trimColor, {
      emissive: helmSpec.glowColor || helmSpec.trimColor,
      emissiveIntensity: Math.max(0.9, helmSpec.glowIntensity * 1.35),
      roughness: 0.14,
      metalness: 0.35,
    });
    eqMats.push(hPrimaryMat, hSecondaryMat, hTrimMat, hRuneMat);

    if (classId === 'mage') {
      addGeoPart(rig.headSocket, sharedGeo.cylinder, 0.56, 0.035, 0.56, 0, 0.26, 0, hPrimaryMat, eqMats);
      addGeoPart(rig.headSocket, sharedGeo.cylinder, 0.3, 0.05, 0.3, 0, 0.295, 0, hTrimMat, eqMats);
      addGeoPart(rig.headSocket, sharedGeo.cone, 0.3, 0.42, 0.3, 0, 0.49, -0.025, hPrimaryMat, eqMats, true, -0.12, 0, 0);
      if (helmSpec.rarityRank >= 2 || helmSpec.enchantLevel > 0) {
        addGeoPart(rig.headSocket, sharedGeo.questDiamond, 0.12, 0.16, 0.12, 0, 0.32, 0.145, hRuneMat, eqMats, false);
      }
    } else if (classId === 'healer') {
      addGeoPart(rig.headSocket, sharedGeo.headSphere, 0.54, 0.66, 0.58, 0, 0.165, -0.015, hPrimaryMat, eqMats);
      addGeoPart(rig.headSocket, sharedGeo.cylinder, 0.28, 0.14, 0.28, 0, 0.07, -0.035, hSecondaryMat, eqMats);
      addGeoPart(rig.headSocket, sharedGeo.torusHalo, 0.29, 0.29, 0.29, 0, 0.25, 0.01, hTrimMat, eqMats, true, Math.PI / 2 - 0.14, 0, 0);
      if (helmSpec.rarityRank >= 2) {
        addGeoPart(rig.headSocket, sharedGeo.questDiamond, 0.1, 0.14, 0.08, 0, 0.275, 0.135, hRuneMat, eqMats, false);
      }
    } else if (classId === 'knight') {
      addGeoPart(rig.headSocket, sharedGeo.headSphere, 0.54, 0.68, 0.58, 0, 0.17, 0, hPrimaryMat, eqMats);
      addGeoPart(rig.headSocket, sharedGeo.torusHalo, 0.29, 0.29, 0.29, 0, 0.235, 0, hTrimMat, eqMats, true, Math.PI / 2, 0, 0);
      addGeoPart(rig.headSocket, sharedGeo.beveledPlate, 0.06, helmSpec.hasCrestedHelm ? 0.17 : 0.1, 0.25, 0, 0.34, -0.015, helmSpec.hasCrestedHelm ? hTrimMat : hSecondaryMat, eqMats);
      if (helmSpec.rarityRank >= 2 || helmSpec.hasCrestedHelm) {
        addGeoPart(rig.headSocket, sharedGeo.cylinder, 0.26, 0.09, 0.28, 0, 0.11, 0.02, hPrimaryMat, eqMats);
        addGeoPart(rig.headSocket, sharedGeo.beveledPlate, 0.04, 0.15, 0.05, 0, 0.16, 0.135, hTrimMat, eqMats);
      }
    } else {
      addGeoPart(rig.headSocket, sharedGeo.headSphere, 0.58, 0.7, 0.62, 0, 0.17, 0, hPrimaryMat, eqMats);
      addGeoPart(rig.headSocket, sharedGeo.cylinder, 0.28, 0.11, 0.29, 0, 0.11, 0.025, hPrimaryMat, eqMats);
      addGeoPart(rig.headSocket, sharedGeo.torusHalo, 0.3, 0.3, 0.3, 0, 0.21, 0.015, hTrimMat, eqMats, true, Math.PI / 2, 0, 0);
      addGeoPart(rig.headSocket, sharedGeo.beveledPlate, 0.05, 0.16, 0.06, 0, 0.15, 0.145, hTrimMat, eqMats);
      const hornH = helmSpec.hasCrestedHelm ? 0.22 : 0.15;
      addGeoPart(rig.headSocket, sharedGeo.cone, 0.075, hornH, 0.075, -0.14, 0.31, 0.01, hTrimMat, eqMats, true, 0, 0, 0.32);
      addGeoPart(rig.headSocket, sharedGeo.cone, 0.075, hornH, 0.075, 0.14, 0.31, 0.01, hTrimMat, eqMats, true, 0, 0, -0.32);
    }
  }

  // ---------- 2. ARMOR -> chestSocket, shouldersSocket ----------
  const armorMetalKind = resolveMetalSurfaceKind(armor);
  const armorMetalPbr = getHeroSurfacePbr(armorMetalKind);
  const armorTrimPbr = getHeroSurfacePbr(spec.rarityRank >= 2 ? 'gold' : 'brass');
  const isMetalArmor =
    spec.archetype === 'heavy_juggernaut' ||
    spec.archetype === 'plate' ||
    spec.archetype === 'templar';
  const basePbr = isMetalArmor ? armorMetalPbr : clothPbr;
  const primaryColor = armorMetalKind === 'obsidian' ? 0x221c2e : spec.primaryColor;

  const armorPrimaryMat = makeMat(primaryColor, {
    map: basePbr.map,
    bumpMap: basePbr.bumpMap,
    roughnessMap: basePbr.roughnessMap,
    bumpScale: 0.045,
    roughness: isMetalArmor ? Math.max(0.18, spec.roughness) : spec.roughness,
    metalness: isMetalArmor ? Math.max(0.75, spec.metalness) : spec.metalness,
    emissive: armorMetalKind === 'obsidian' ? 0x6d28d9 : spec.glowIntensity > 0.6 ? spec.glowColor : 0x000000,
    emissiveIntensity: armorMetalKind === 'obsidian' ? 0.45 : spec.glowIntensity * 0.25,
  });
  const armorSecondaryMat = makeMat(spec.secondaryColor, {
    map: isMetalArmor ? leatherPbr.map : clothPbr.map,
    bumpMap: isMetalArmor ? leatherPbr.bumpMap : clothPbr.bumpMap,
    roughnessMap: isMetalArmor ? leatherPbr.roughnessMap : clothPbr.roughnessMap,
    bumpScale: 0.04,
    roughness: isMetalArmor ? 0.48 : 0.64,
    metalness: isMetalArmor ? 0.35 : 0.16,
  });
  const trimMat = makeMat(spec.trimColor, {
    map: armorTrimPbr.map,
    bumpMap: armorTrimPbr.bumpMap,
    roughnessMap: armorTrimPbr.roughnessMap,
    bumpScale: 0.032,
    roughness: Math.max(0.16, 0.32 - spec.rarityRank * 0.03),
    metalness: 0.9,
    emissive: spec.glowIntensity > 0 ? spec.glowColor : 0x000000,
    emissiveIntensity: spec.glowIntensity * 0.55,
  });
  const capeMat = makeMat(spec.capeColor, {
    map: capePbr.map,
    bumpMap: capePbr.bumpMap,
    roughnessMap: capePbr.roughnessMap,
    bumpScale: 0.04,
    roughness: 0.72,
    metalness: 0.12,
    emissive: spec.glowIntensity > 0.3 ? spec.glowColor : 0x000000,
    emissiveIntensity: spec.glowIntensity * 0.22,
  });
  const runeMat = makeMat(spec.glowColor || spec.trimColor, {
    emissive: spec.glowColor || spec.trimColor,
    emissiveIntensity: Math.max(0.9, spec.glowIntensity * 1.35),
    roughness: 0.14,
    metalness: 0.35,
  });
  eqMats.push(armorPrimaryMat, armorSecondaryMat, trimMat, capeMat, runeMat);

  if (armor && rig.chestSocket && rig.shouldersSocket) {
    if (spec.hasRobeSkirt) {
      // Mage / Healer Runic Robe Coat + Gold Trim + Long Flowing Skirt + Waist Sash
      addGeoPart(rig.chestSocket, sharedGeo.rpgChest, bodyW * 1.09, 1.04, bodyD * 1.12, 0, 1.44, 0, armorPrimaryMat, eqMats);
      addGeoPart(rig.chestSocket, sharedGeo.cylinder, 0.42 * bodyW, 0.76, 0.32 * bodyD, 0, 0.85, 0, armorSecondaryMat, eqMats);
      addGeoPart(rig.chestSocket, sharedGeo.cylinder, 0.46 * bodyW, 0.05, 0.35 * bodyD, 0, 0.48, 0, trimMat, eqMats);
      addGeoPart(rig.chestSocket, sharedGeo.beveledPlate, 0.11, 0.52, 0.04, 0, 1.38, 0.145 * bodyD, trimMat, eqMats);
      addGeoPart(rig.chestSocket, sharedGeo.cylinder, 0.31 * bodyW, 0.08, 0.22 * bodyD, 0, 1.22, 0, trimMat, eqMats);
    } else {
      // Sculpted Anatomical Breastplate + Pectoral Contour + Gorget + Belt + Hip Tassets
      addGeoPart(rig.chestSocket, sharedGeo.rpgChest, bodyW * 1.1, 1.04, bodyD * 1.14, 0, 1.44, 0.005, armorPrimaryMat, eqMats);
      addGeoPart(rig.chestSocket, sharedGeo.headSphere, 0.46 * bodyW, 0.42, 0.34 * bodyD, -0.072 * bodyW, 1.53, 0.086 * bodyD, armorPrimaryMat, eqMats, true, 0, -0.15, 0.08);
      addGeoPart(rig.chestSocket, sharedGeo.headSphere, 0.46 * bodyW, 0.42, 0.34 * bodyD, 0.072 * bodyW, 1.53, 0.086 * bodyD, armorPrimaryMat, eqMats, true, 0, 0.15, -0.08);
      addGeoPart(rig.chestSocket, sharedGeo.torusHalo, 0.32 * bodyW, 0.28 * bodyD, 0.26, 0, 1.68, 0, trimMat, eqMats, true, Math.PI / 2, 0, 0);
      addGeoPart(rig.chestSocket, sharedGeo.cylinder, 0.31 * bodyW, 0.085, 0.23 * bodyD, 0, 1.22, 0, armorSecondaryMat, eqMats);
      addGeoPart(rig.chestSocket, sharedGeo.beveledPlate, 0.11, 0.095, 0.05, 0, 1.22, 0.13 * bodyD + 0.02, trimMat, eqMats);
      // Armored hip tassets hugged directly onto pelvis sides
      addGeoPart(rig.chestSocket, sharedGeo.beveledPlate, 0.13, 0.24, 0.24 * bodyD, -0.19 * bodyW, 1.07, 0, armorPrimaryMat, eqMats, true, 0, 0, 0.1);
      addGeoPart(rig.chestSocket, sharedGeo.beveledPlate, 0.13, 0.24, 0.24 * bodyD, 0.19 * bodyW, 1.07, 0, armorPrimaryMat, eqMats, true, 0, 0, -0.1);
      if (spec.hasTabard) {
        addGeoPart(rig.chestSocket, sharedGeo.beveledPlate, 0.21, 0.56, 0.03, 0, 1.05, 0.135 * bodyD + 0.01, armorSecondaryMat, eqMats);
        addGeoPart(rig.chestSocket, sharedGeo.beveledPlate, 0.055, 0.3, 0.04, 0, 1.38, 0.145 * bodyD + 0.015, trimMat, eqMats);
      }
    }

    if (spec.hasChestRune) {
      addGeoPart(rig.chestSocket, sharedGeo.questDiamond, 0.26, 0.36, 0.15, 0, 1.5, 0.155 * bodyD + 0.02, runeMat, eqMats, false);
    }

    const shX = 0.205 * bodyW + 0.048 * limbScale;
    if (spec.hasPauldrons) {
      const pS = spec.pauldronScale * 0.78;
      // Pauldrons anchored directly over the connected shoulder joint (no floating gap)
      addGeoPart(rig.shouldersSocket, sharedGeo.headSphere, 0.62 * pS, 0.48 * pS, 0.64 * pS, -shX, 1.62, 0, armorPrimaryMat, eqMats, true, 0, 0, 0.24);
      addGeoPart(rig.shouldersSocket, sharedGeo.headSphere, 0.62 * pS, 0.48 * pS, 0.64 * pS, shX, 1.62, 0, armorPrimaryMat, eqMats, true, 0, 0, -0.24);
      addGeoPart(rig.shouldersSocket, sharedGeo.cylinder, 0.31 * pS, 0.05, 0.33 * pS, -shX - 0.01, 1.56, 0, trimMat, eqMats, true, 0, 0, 0.3);
      addGeoPart(rig.shouldersSocket, sharedGeo.cylinder, 0.31 * pS, 0.05, 0.33 * pS, shX + 0.01, 1.56, 0, trimMat, eqMats, true, 0, 0, -0.3);
      if (spec.hasShoulderSpikes) {
        addGeoPart(rig.shouldersSocket, sharedGeo.cone, 0.08, 0.22, 0.08, -shX - 0.05, 1.75, 0, trimMat, eqMats, true, 0, 0, 0.34);
        addGeoPart(rig.shouldersSocket, sharedGeo.cone, 0.08, 0.22, 0.08, shX + 0.05, 1.75, 0, trimMat, eqMats, true, 0, 0, -0.34);
      }
    } else if (spec.archetype === 'mantle' || spec.archetype === 'robe') {
      addGeoPart(rig.shouldersSocket, sharedGeo.cylinder, 0.48 * bodyW, 0.12, 0.34 * bodyD, 0, 1.64, -0.015, armorSecondaryMat, eqMats);
      addGeoPart(rig.shouldersSocket, sharedGeo.cylinder, 0.51 * bodyW, 0.04, 0.36 * bodyD, 0, 1.58, -0.015, trimMat, eqMats);
    }

    if (spec.hasCape) {
      const capePivot = new THREE.Group();
      capePivot.position.set(0, 1.66, -0.135 * bodyD);
      capePivot.rotation.x = 0.08;
      addGeoPart(capePivot, sharedGeo.capeDrape, 0.88, 1.15, 0.9, 0, 0, 0, capeMat, eqMats);
      addGeoPart(capePivot, sharedGeo.beveledPlate, 0.36, 0.06, 0.04, 0, 0.0, 0.015, trimMat, eqMats);
      rig.shouldersSocket.add(capePivot);
      rig.capeMesh = capePivot;
    }

    if (spec.hasRelicHalo) {
      addGeoPart(rig.shouldersSocket, sharedGeo.torusHalo, 0.84, 0.84, 0.84, 0, 1.88, -0.21, runeMat, eqMats, false);
    }
  }

  // ---------- 3. BOOTS -> leftKnee & rightKnee (knee y=0.58 -> sole y=-0.58 flush at 0) ----------
  if (boots && rig.leftKnee && rig.rightKnee) {
    const bMetalKind = resolveMetalSurfaceKind(boots);
    const bIsMetal = classId === 'knight' || classId === 'vanguard' || bootSpec.archetype === 'templar';
    const bPbr = getHeroSurfacePbr(bIsMetal ? bMetalKind : 'leather');
    const bTrimPbr = getHeroSurfacePbr(bootSpec.rarityRank >= 2 ? 'gold' : 'brass');
    const bPrimaryMat = makeMat(bMetalKind === 'obsidian' ? 0x221c2e : bootSpec.primaryColor, {
      map: bPbr.map,
      bumpMap: bPbr.bumpMap,
      roughnessMap: bPbr.roughnessMap,
      roughness: bIsMetal ? Math.max(0.2, bootSpec.roughness) : 0.62,
      metalness: bIsMetal ? Math.max(0.75, bootSpec.metalness) : 0.25,
    });
    const bTrimMat = makeMat(bootSpec.trimColor, {
      map: bTrimPbr.map,
      bumpMap: bTrimPbr.bumpMap,
      roughness: 0.26,
      metalness: 0.88,
      emissive: bootSpec.glowIntensity > 0.3 ? bootSpec.glowColor : 0x000000,
      emissiveIntensity: bootSpec.glowIntensity * 0.45,
    });
    eqMats.push(bPrimaryMat, bTrimMat);

    for (const knee of [rig.leftKnee, rig.rightKnee]) {
      const greave = addGeoPart(knee, sharedGeo.cylinder, 0.16 * limbScale, 0.36, 0.16 * limbScale, 0, -0.28, 0.005, bPrimaryMat, eqMats);
      greave.userData.isEquipBoot = true;
      const cuff = addGeoPart(knee, sharedGeo.torusHalo, 0.17 * limbScale, 0.17 * limbScale, 0.17 * limbScale, 0, -0.1, 0.01, bTrimMat, eqMats, true, Math.PI / 2, 0, 0);
      cuff.userData.isEquipBoot = true;
      const cap = addGeoPart(knee, sharedGeo.headSphere, 0.34 * limbScale, 0.32 * limbScale, 0.34 * limbScale, 0, -0.01, 0.045, bTrimMat, eqMats);
      cap.userData.isEquipBoot = true;
      const toeGuard = addGeoPart(knee, sharedGeo.rpgHand, 0.96 * limbScale, 0.62 * limbScale, 1.55 * limbScale, 0, -0.525, 0.045, bPrimaryMat, eqMats);
      toeGuard.userData.isEquipBoot = true;
    }
  }

  // ---------- 4. SHIELD -> leftHandSocket ----------
  if (shield && rig.leftHandSocket) {
    const shMetalTier = resolveMetalSurfaceKind(shield);
    const shBladePbr = getHeroSurfacePbr(shMetalTier === 'iron' ? 'steel' : shMetalTier);
    const shGuardPbr = getHeroSurfacePbr(shSpec.rarityRank >= 2 ? 'gold' : 'brass');
    const shBodyMat = makeMat(shMetalTier === 'obsidian' ? 0x2d263a : shSpec.bladeColor, {
      map: shBladePbr.map,
      bumpMap: shBladePbr.bumpMap,
      roughnessMap: shBladePbr.roughnessMap,
      roughness: 0.24,
      metalness: 0.88,
      emissive: shMetalTier === 'obsidian' ? 0x7e22ce : 0x000000,
      emissiveIntensity: shMetalTier === 'obsidian' ? 0.35 : 0,
    });
    const shTrimMat = makeMat(shSpec.guardColor, {
      map: shGuardPbr.map,
      bumpMap: shGuardPbr.bumpMap,
      roughness: Math.max(0.18, 0.32 - shSpec.rarityRank * 0.03),
      metalness: 0.9,
    });
    const shRuneMat = makeMat(shSpec.gemColor, {
      emissive: shSpec.runeEmissive,
      emissiveIntensity: Math.max(1.25, shSpec.runeIntensity),
      roughness: 0.16,
    });
    eqMats.push(shBodyMat, shTrimMat, shRuneMat);

    const sName = shield.name.toLowerCase();
    const isTower = classId === 'vanguard' || sName.includes('baluarte') || sName.includes('torre') || sName.includes('égida');
    const isBuckler = classId === 'mage' || classId === 'healer' || sName.includes('broquel') || sName.includes('foco');
    const sc = isTower ? 1.25 : isBuckler ? 0.88 : 1.15;
    addGeoPart(
      rig.leftHandSocket,
      isTower ? sharedGeo.towerShield : sharedGeo.kiteShield,
      sc,
      sc,
      sc,
      -0.09,
      0.04,
      0.06,
      shBodyMat,
      eqMats,
      true,
      0,
      Math.PI / 2,
      0
    );
    addGeoPart(rig.leftHandSocket, sharedGeo.torusHalo, sc * 0.38, sc * 0.38, sc * 0.38, -0.115, 0.04, 0.06, shTrimMat, eqMats, false, 0, Math.PI / 2, 0);
    addGeoPart(rig.leftHandSocket, sharedGeo.questDiamond, sc * 0.16, sc * 0.22, sc * 0.16, -0.14, 0.04, 0.06, shRuneMat, eqMats, false);
  }

  if (rig.weaponTipSocket) {
    rig.weaponTipSocket.position.set(0, 0, 0.12);
    if (!rig.rightHandSocket?.children.includes(rig.weaponTipSocket)) {
      rig.rightHandSocket?.add(rig.weaponTipSocket);
    }
  }

  // ---------- 5. WEAPON -> rightHandSocket (+ off-hand catalyst for staff if no shield) ----------
  if (weapon && rig.rightHandSocket && rig.leftHandSocket) {
    const wName = weapon.name.toLowerCase();
    const metalTier = resolveMetalSurfaceKind(weapon);
    const bladePbr = getHeroSurfacePbr(metalTier === 'iron' ? 'steel' : metalTier);
    const guardPbr = getHeroSurfacePbr(wSpec.rarityRank >= 2 ? 'gold' : 'brass');

    const wGuardMat = makeMat(wSpec.guardColor, {
      map: guardPbr.map,
      bumpMap: guardPbr.bumpMap,
      roughnessMap: guardPbr.roughnessMap,
      bumpScale: 0.03,
      roughness: Math.max(0.16, 0.3 - wSpec.rarityRank * 0.03),
      metalness: 0.9,
    });
    const wBladeMat = makeMat(metalTier === 'obsidian' ? 0x2d263a : wSpec.bladeColor, {
      map: bladePbr.map,
      bumpMap: bladePbr.bumpMap,
      roughnessMap: bladePbr.roughnessMap,
      bumpScale: 0.028,
      roughness: 0.2,
      metalness: 0.9,
      emissive: metalTier === 'obsidian' ? 0x7e22ce : wSpec.runeIntensity > 0.3 ? wSpec.runeEmissive : 0x000000,
      emissiveIntensity: metalTier === 'obsidian' ? 0.45 : wSpec.runeIntensity * 0.24,
    });
    const wWoodMat = makeMat(0x5c3a21, {
      map: woodPbr.map,
      bumpMap: woodPbr.bumpMap,
      roughnessMap: woodPbr.roughnessMap,
      bumpScale: 0.04,
      roughness: 0.82,
      metalness: 0.04,
    });
    const wRuneMat = makeMat(wSpec.gemColor, {
      emissive: wSpec.runeEmissive,
      emissiveIntensity: Math.max(1.4, wSpec.runeIntensity),
      roughness: 0.14,
      metalness: 0.25,
    });
    eqMats.push(wGuardMat, wBladeMat, wWoodMat, wRuneMat);

    const ws = wSpec.scaleMult;
    const isStaffOrWand =
      classId === 'mage' ||
      classId === 'healer' ||
      wName.includes('báculo') ||
      wName.includes('baculo') ||
      wName.includes('vara') ||
      wName.includes('cayado') ||
      wName.includes('cetro');
    const isHammerOrMace =
      classId === 'vanguard' ||
      wName.includes('martillo') ||
      wName.includes('maza') ||
      wName.includes('mayal') ||
      wName.includes('lucero');

    if (isStaffOrWand) {
      addGeoPart(rig.rightHandSocket, sharedGeo.twistedStaff, 0.92, 1.0, 0.92, 0, 0.33, 0.18, wWoodMat, eqMats, true, Math.PI * 0.32, 0, 0);
      addGeoPart(rig.rightHandSocket, sharedGeo.cylinder, 0.09, 0.08, 0.09, 0, 0.68, 0.58, wGuardMat, eqMats, true, Math.PI * 0.32, 0, 0);
      addGeoPart(rig.rightHandSocket, sharedGeo.torusHalo, 0.36 * ws, 0.36 * ws, 0.36 * ws, 0, 0.8, 0.72, wGuardMat, eqMats, false, Math.PI * 0.32, 0, 0);
      const crystalMesh = addGeoPart(
        rig.rightHandSocket,
        classId === 'healer' ? sharedGeo.headSphere : sharedGeo.questDiamond,
        classId === 'healer' ? 0.36 * ws : 0.68 * ws,
        classId === 'healer' ? 0.36 * ws : 0.94 * ws,
        classId === 'healer' ? 0.36 * ws : 0.68 * ws,
        0,
        0.84,
        0.78,
        wRuneMat,
        eqMats,
        false
      );
      crystalMesh.userData.isStaffCrystal = true;
      rig.staffTipAnchor = crystalMesh;
      if (rig.weaponTipSocket) {
        rig.weaponTipSocket.position.set(0, 0.84, 0.78);
      }

      if (attachSocketLight) {
        const pl = new THREE.PointLight(wSpec.gemColor, 2.2 + wSpec.rarityRank * 0.45, 7.5, 1.7);
        pl.position.set(0, 0.84, 0.78);
        rig.rightHandSocket.add(pl);
        rig.staffLight = pl;
      }

      if (!shield) {
        const offCharm = addGeoPart(rig.leftHandSocket, sharedGeo.questDiamond, 0.32, 0.42, 0.32, 0, 0.04, 0.14, wRuneMat, eqMats, false);
        offCharm.userData.isStaffCrystal = true;
      }
    } else if (isHammerOrMace) {
      addGeoPart(rig.rightHandSocket, sharedGeo.cylinder, 0.068, 0.78 * ws, 0.068, 0, -0.01, 0.38, wWoodMat, eqMats, true, Math.PI / 2, 0, 0);
      addGeoPart(rig.rightHandSocket, sharedGeo.questDiamond, 0.14, 0.14, 0.14, 0, -0.01, 0.0, wGuardMat, eqMats, false);
      addGeoPart(rig.rightHandSocket, sharedGeo.beveledHammerHead, 0.48 * ws, 0.32 * ws, 0.36 * ws, 0, -0.01, 0.75, wBladeMat, eqMats, true, 0, Math.PI / 2, 0);
      addGeoPart(rig.rightHandSocket, sharedGeo.cylinder, 0.16 * ws, 0.5 * ws, 0.16 * ws, 0, -0.01, 0.75, wGuardMat, eqMats, true, 0, 0, Math.PI / 2);
      addGeoPart(rig.rightHandSocket, sharedGeo.questDiamond, 0.36 * ws, 0.44 * ws, 0.36 * ws, 0, -0.01, 0.75, wRuneMat, eqMats, false);
      addGeoPart(rig.rightHandSocket, sharedGeo.cone, 0.1, 0.2 * ws, 0.1, 0, -0.01, 0.92 + 0.06 * ws, wBladeMat, eqMats, true, Math.PI / 2, 0, 0);
      if (rig.weaponTipSocket) {
        rig.weaponTipSocket.position.set(0, -0.01, 0.78);
      }
    } else {
      addGeoPart(rig.rightHandSocket, sharedGeo.cylinder, 0.052, 0.24, 0.052, 0, -0.01, 0.08, wWoodMat, eqMats, true, Math.PI / 2, 0, 0);
      addGeoPart(rig.rightHandSocket, sharedGeo.questDiamond, 0.15, 0.15, 0.15, 0, -0.01, -0.04, wGuardMat, eqMats, false);
      addGeoPart(rig.rightHandSocket, sharedGeo.beveledPlate, 0.28 * ws, 0.05, 0.075, 0, -0.01, 0.2, wGuardMat, eqMats);
      addGeoPart(rig.rightHandSocket, sharedGeo.beveledBlade, 1.0 * ws, 1.04 * ws, 0.95, 0, -0.01, 0.21, wBladeMat, eqMats, true, Math.PI / 2, 0, 0);
      if (wSpec.rarityRank >= 1 || wSpec.enchantLevel > 0) {
        addGeoPart(rig.rightHandSocket, sharedGeo.cylinder, 0.022, 0.66 * ws, 0.022, 0, -0.01, 0.58, wRuneMat, eqMats, false, Math.PI / 2, 0, 0);
      }
      if (rig.weaponTipSocket) {
        rig.weaponTipSocket.position.set(0, -0.01, 0.78 * ws);
      }
    }
  }

  // Rebuild composite hitMaterials / baseEmissives cleanly
  const baseMats = rig.baseRigMaterials ?? [];
  const baseEm = rig.baseRigEmissives ?? [];
  const baseInt = rig.baseRigEmissiveIntensities ?? [];
  rig.hitMaterials = [...baseMats, ...eqMats];
  rig.baseEmissives = [...baseEm, ...eqMats.map((m) => m.emissive.clone())];
  rig.baseEmissiveIntensities = [...baseInt, ...eqMats.map((m) => m.emissiveIntensity)];
}

export function createStylizedHero(
  classId: HeroClassId,
  localSlot: number,
  armor: Item | null = null,
  weapon: Item | null = null,
  attachSocketLight = false,
  helmet: Item | null = null,
  shield: Item | null = null,
  boots: Item | null = null
): ArticulatedActorRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  bodyGroup.rotation.order = 'YXZ';
  root.add(bodyGroup);

  const hitMats: THREE.MeshStandardMaterial[] = [];
  const clothPbr = getHeroSurfacePbr('cloth');
  const leatherPbr = getHeroSurfacePbr('leather');

  const isVanguard = classId === 'vanguard';
  const isMage = classId === 'mage';
  const isHealer = classId === 'healer';

  const bodyW = isVanguard ? 1.16 : isMage ? 0.88 : isHealer ? 0.9 : 1.0;
  const bodyD = isVanguard ? 1.12 : isMage ? 0.88 : isHealer ? 0.9 : 1.0;
  const limbScale = isVanguard ? 1.12 : isMage ? 0.88 : isHealer ? 0.9 : 1.0;
  const legSpread = isVanguard ? 0.145 : isMage ? 0.115 : 0.128;

  // Civilian / Apprentice Starter Attire
  const tunicColor = isVanguard ? 0x7c7267 : isMage ? 0x475569 : isHealer ? 0x728a7a : 0x5c6878;
  const tunicMat = makeMat(tunicColor, {
    map: clothPbr.map,
    bumpMap: clothPbr.bumpMap,
    roughnessMap: clothPbr.roughnessMap,
    bumpScale: 0.038,
    roughness: 0.88,
    metalness: 0.04,
  });
  const trousersMat = makeMat(0x4a3728, {
    map: leatherPbr.map,
    bumpMap: leatherPbr.bumpMap,
    roughnessMap: leatherPbr.roughnessMap,
    bumpScale: 0.04,
    roughness: 0.82,
    metalness: 0.06,
  });
  const bootMat = makeMat(0x2d1f16, {
    map: leatherPbr.map,
    bumpMap: leatherPbr.bumpMap,
    roughnessMap: leatherPbr.roughnessMap,
    bumpScale: 0.035,
    roughness: 0.78,
    metalness: 0.08,
  });
  const skinHex = '#f5c79c';
  const skinMat = makeMat(0xf5c79c, { roughness: 0.54, metalness: 0.03 });
  const beltCordMat = makeMat(0x6e4726, {
    map: leatherPbr.map,
    bumpMap: leatherPbr.bumpMap,
    roughness: 0.8,
  });
  const hairColor =
    classId === 'knight'
      ? 0x3b2618
      : classId === 'vanguard'
      ? 0x261c17
      : classId === 'mage'
      ? 0x1e293b
      : 0x784b26;
  const hairMat = makeMat(hairColor, {
    map: clothPbr.map,
    roughness: 0.72,
    metalness: 0.05,
  });

  // Heroic ARPG Legs = 50% of total height (hip y=1.10 -> knee y=0.58 -> boot sole flush at y=0.00)
  const leftLeg = new THREE.Group();
  leftLeg.rotation.order = 'YXZ';
  leftLeg.position.set(-legSpread, 1.1, 0);
  addGeoPart(leftLeg, sharedGeo.headSphere, 0.34 * limbScale, 0.34 * limbScale, 0.34 * limbScale, 0, 0, 0, trousersMat, hitMats);
  addGeoPart(leftLeg, sharedGeo.rpgThigh, limbScale, 1.0, limbScale, 0, 0, 0, trousersMat, hitMats);
  const leftKnee = new THREE.Group();
  leftKnee.rotation.order = 'YXZ';
  leftKnee.position.set(0, -0.52, 0);
  addGeoPart(leftKnee, sharedGeo.headSphere, 0.27 * limbScale, 0.27 * limbScale, 0.27 * limbScale, 0, 0, 0.006, trousersMat, hitMats);
  addGeoPart(leftKnee, sharedGeo.rpgShin, limbScale, 1.0, limbScale, 0, 0, 0, trousersMat, hitMats);
  addGeoPart(leftKnee, sharedGeo.cylinder, 0.135 * limbScale, 0.14, 0.135 * limbScale, 0, -0.42, 0, bootMat, hitMats);
  addGeoPart(leftKnee, sharedGeo.rpgHand, 0.88 * limbScale, 0.56 * limbScale, 1.48 * limbScale, 0, -0.534, 0.04, bootMat, hitMats);
  leftLeg.add(leftKnee);
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.rotation.order = 'YXZ';
  rightLeg.position.set(legSpread, 1.1, 0);
  addGeoPart(rightLeg, sharedGeo.headSphere, 0.34 * limbScale, 0.34 * limbScale, 0.34 * limbScale, 0, 0, 0, trousersMat, hitMats);
  addGeoPart(rightLeg, sharedGeo.rpgThigh, limbScale, 1.0, limbScale, 0, 0, 0, trousersMat, hitMats);
  const rightKnee = new THREE.Group();
  rightKnee.rotation.order = 'YXZ';
  rightKnee.position.set(0, -0.52, 0);
  addGeoPart(rightKnee, sharedGeo.headSphere, 0.27 * limbScale, 0.27 * limbScale, 0.27 * limbScale, 0, 0, 0.006, trousersMat, hitMats);
  addGeoPart(rightKnee, sharedGeo.rpgShin, limbScale, 1.0, limbScale, 0, 0, 0, trousersMat, hitMats);
  addGeoPart(rightKnee, sharedGeo.cylinder, 0.135 * limbScale, 0.14, 0.135 * limbScale, 0, -0.42, 0, bootMat, hitMats);
  addGeoPart(rightKnee, sharedGeo.rpgHand, 0.88 * limbScale, 0.56 * limbScale, 1.48 * limbScale, 0, -0.534, 0.04, bootMat, hitMats);
  rightLeg.add(rightKnee);
  bodyGroup.add(rightLeg);

  // Anatomical Pelvis, Narrow Waist, Sculpted Chest (Pectorals + Clavicle), Belt & Visible Neck
  addGeoPart(bodyGroup, sharedGeo.rpgPelvis, bodyW, 1.0, bodyD, 0, 1.13, 0, trousersMat, hitMats);
  addGeoPart(bodyGroup, sharedGeo.rpgChest, bodyW, 1.0, bodyD, 0, 1.44, 0, tunicMat, hitMats);
  addGeoPart(bodyGroup, sharedGeo.headSphere, 0.42 * bodyW, 0.38, 0.3 * bodyD, -0.068 * bodyW, 1.53, 0.072 * bodyD, tunicMat, hitMats, true, 0, -0.15, 0.08);
  addGeoPart(bodyGroup, sharedGeo.headSphere, 0.42 * bodyW, 0.38, 0.3 * bodyD, 0.068 * bodyW, 1.53, 0.072 * bodyD, tunicMat, hitMats, true, 0, 0.15, -0.08);
  addGeoPart(bodyGroup, sharedGeo.cylinder, 0.28 * bodyW, 0.065, 0.2 * bodyD, 0, 1.22, 0, beltCordMat, hitMats);
  addGeoPart(bodyGroup, sharedGeo.cylinder, 0.115, 0.14, 0.115, 0, 1.76, 0, skinMat, hitMats);

  // Proportional Oval ARPG/Anime Head + Flowing Hair Strands (Head ~1:7 total height)
  const headGroup = new THREE.Group();
  headGroup.rotation.order = 'YXZ';
  headGroup.position.set(0, 1.81, 0);
  bodyGroup.add(headGroup);

  const faceVariant: OrganicCharacterFaceVariant =
    classId === 'knight'
      ? 'knight'
      : classId === 'vanguard'
      ? 'vanguard'
      : classId === 'mage'
      ? 'mage'
      : 'healer';
  addSculptedRpgHead(headGroup, faceVariant, skinHex, skinMat, hitMats);

  const hairGroup = new THREE.Group();
  addGeoPart(hairGroup, sharedGeo.headSphere, 0.48, 0.54, 0.52, 0, 0.195, -0.015, hairMat, hitMats);
  // Flowing anime/ARPG bangs & side locks hugging cheeks and nape
  addGeoPart(hairGroup, sharedGeo.hairLock, 0.58, 0.54, 0.58, -0.06, 0.19, 0.082, hairMat, hitMats, true, 0.14, -0.22, 0.28);
  addGeoPart(hairGroup, sharedGeo.hairLock, 0.58, 0.54, 0.58, 0.06, 0.19, 0.082, hairMat, hitMats, true, 0.14, 0.22, -0.28);
  addGeoPart(hairGroup, sharedGeo.hairLock, 0.6, 0.68, 0.6, -0.105, 0.16, 0.015, hairMat, hitMats, true, 0.06, -0.12, 0.16);
  addGeoPart(hairGroup, sharedGeo.hairLock, 0.6, 0.68, 0.6, 0.105, 0.16, 0.015, hairMat, hitMats, true, 0.06, 0.12, -0.16);
  addGeoPart(hairGroup, sharedGeo.hairLock, 0.76, 0.72, 0.76, 0, 0.14, -0.115, hairMat, hitMats, true, -0.18, 0, 0);
  if (isHealer || isMage) {
    addGeoPart(hairGroup, sharedGeo.hairLock, 0.68, 0.85, 0.68, -0.062, 0.11, -0.11, hairMat, hitMats, true, -0.2, -0.1, 0.12);
    addGeoPart(hairGroup, sharedGeo.hairLock, 0.68, 0.85, 0.68, 0.062, 0.11, -0.11, hairMat, hitMats, true, -0.2, 0.1, -0.12);
  }
  headGroup.add(hairGroup);

  // Connected Shoulders, Articulated Arms & Stylized Hands (deltoid embedded inside torso edge -> zero floating gap)
  const armX = 0.205 * bodyW + 0.048 * limbScale;
  const leftArm = new THREE.Group();
  leftArm.rotation.order = 'YXZ';
  leftArm.position.set(-armX, 1.61, 0);
  addGeoPart(leftArm, sharedGeo.headSphere, 0.28 * limbScale, 0.28 * limbScale, 0.28 * limbScale, 0.015, 0, 0, tunicMat, hitMats);
  addGeoPart(leftArm, sharedGeo.rpgArmUpper, limbScale, 1.0, limbScale, 0, -0.16, 0, tunicMat, hitMats);
  const leftElbow = new THREE.Group();
  leftElbow.rotation.order = 'YXZ';
  leftElbow.position.set(0, -0.32, 0);
  addGeoPart(leftElbow, sharedGeo.headSphere, 0.21 * limbScale, 0.21 * limbScale, 0.21 * limbScale, 0, 0, 0, skinMat, hitMats);
  addGeoPart(leftElbow, sharedGeo.rpgArmLower, limbScale, 1.0, limbScale, 0, 0, 0, skinMat, hitMats);
  addGeoPart(leftElbow, sharedGeo.rpgStyledHand, limbScale * 0.92, limbScale * 0.92, limbScale * 1.12, 0, -0.335, 0.012, skinMat, hitMats);
  leftArm.add(leftElbow);
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.rotation.order = 'YXZ';
  rightArm.position.set(armX, 1.61, 0);
  addGeoPart(rightArm, sharedGeo.headSphere, 0.28 * limbScale, 0.28 * limbScale, 0.28 * limbScale, -0.015, 0, 0, tunicMat, hitMats);
  addGeoPart(rightArm, sharedGeo.rpgArmUpper, limbScale, 1.0, limbScale, 0, -0.16, 0, tunicMat, hitMats);
  const rightElbow = new THREE.Group();
  rightElbow.rotation.order = 'YXZ';
  rightElbow.position.set(0, -0.32, 0);
  addGeoPart(rightElbow, sharedGeo.headSphere, 0.21 * limbScale, 0.21 * limbScale, 0.21 * limbScale, 0, 0, 0, skinMat, hitMats);
  addGeoPart(rightElbow, sharedGeo.rpgArmLower, limbScale, 1.0, limbScale, 0, 0, 0, skinMat, hitMats);
  addGeoPart(rightElbow, sharedGeo.rpgStyledHand, limbScale * 0.92, limbScale * 0.92, limbScale * 1.12, 0, -0.335, 0.012, skinMat, hitMats);
  rightArm.add(rightElbow);
  bodyGroup.add(rightArm);

  // 5 Explicit Equipment Socket Groups (Hand sockets anchored at elbows so weapons follow bend)
  const headSocket = new THREE.Group();
  headSocket.name = 'headSocket';
  headGroup.add(headSocket);

  const chestSocket = new THREE.Group();
  chestSocket.name = 'chestSocket';
  bodyGroup.add(chestSocket);

  const shouldersSocket = new THREE.Group();
  shouldersSocket.name = 'shouldersSocket';
  bodyGroup.add(shouldersSocket);

  const rightHandSocket = new THREE.Group();
  rightHandSocket.name = 'rightHandSocket';
  rightHandSocket.position.set(0, -0.33, 0.025);
  rightElbow.add(rightHandSocket);

  const leftHandSocket = new THREE.Group();
  leftHandSocket.name = 'leftHandSocket';
  leftHandSocket.position.set(0, -0.33, 0.025);
  leftElbow.add(leftHandSocket);

  // Curved Shield Barrier Mesh (Zero BoxGeometry)
  const shieldGroup = new THREE.Group();
  const plateMat = new THREE.MeshBasicMaterial({
    color: 0x60a5fa,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rimMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI * 2) / 4;
    const plate = new THREE.Mesh(sharedGeo.curvedShieldArc, plateMat);
    plate.rotation.y = a;
    shieldGroup.add(plate);

    const crest = new THREE.Mesh(sharedGeo.questDiamond, rimMat);
    crest.scale.set(0.14, 0.24, 0.14);
    crest.position.set(Math.sin(a) * 1.2, 0.06, Math.cos(a) * 1.2);
    shieldGroup.add(crest);
  }
  const barrierRing = new THREE.Mesh(sharedGeo.ringGround, rimMat);
  barrierRing.rotation.x = -Math.PI / 2;
  barrierRing.scale.setScalar(1.05);
  barrierRing.position.y = -0.95;
  shieldGroup.add(barrierRing);
  shieldGroup.position.y = 1.15;
  shieldGroup.visible = false;
  root.add(shieldGroup);
  const shieldMesh = shieldGroup;

  const castOrb = new THREE.Mesh(
    sharedGeo.questDiamond,
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    })
  );
  castOrb.position.set(0, -0.37, 0.04);
  castOrb.visible = false;
  leftElbow.add(castOrb);

  // Hand Magic Circle anchored directly at the hero's casting left hand palm
  const castSigil = buildHandMagicCircleRig(0.42);
  castSigil.position.set(0, -0.37, 0.04);
  castSigil.rotation.x = Math.PI / 2;
  castSigil.visible = false;
  leftElbow.add(castSigil);

  // Weapon Tip Socket & Magic Sigil anchored at the hero's right hand weapon tip (physical/martial skills)
  const weaponTipSocket = new THREE.Group();
  weaponTipSocket.name = 'weaponTipSocket';
  weaponTipSocket.position.set(0, 0, 0.12);
  rightHandSocket.add(weaponTipSocket);

  const weaponSigil = buildHandMagicCircleRig(0.45);
  weaponSigil.position.set(0, 0, 0);
  weaponSigil.visible = false;
  weaponTipSocket.add(weaponSigil);

  const arcSlashRibbon = buildArcSlashRibbonMesh(1.48, Math.PI * 0.9, 0.56);
  bodyGroup.add(arcSlashRibbon);

  const baseEmissives = hitMats.map((m) => m.emissive.clone());
  const baseEmissiveIntensities = hitMats.map((m) => m.emissiveIntensity);

  const rig: ArticulatedActorRig = {
    root,
    bodyGroup,
    headGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    leftKnee,
    rightKnee,
    leftElbow,
    rightElbow,
    hitMaterials: [...hitMats],
    baseEmissives: baseEmissives.map((c) => c.clone()),
    baseEmissiveIntensities: [...baseEmissiveIntensities],
    baseRigMaterials: hitMats,
    baseRigEmissives: baseEmissives,
    baseRigEmissiveIntensities: baseEmissiveIntensities,
    equipMaterials: [],
    headSocket,
    chestSocket,
    shouldersSocket,
    rightHandSocket,
    leftHandSocket,
    weaponTipSocket,
    hairGroup,
    classId,
    shieldMesh,
    castOrb,
    castSigil,
    weaponSigil,
    arcSlashRibbon,
  };

  applyHeroEquipmentSockets(rig, classId, armor, weapon, attachSocketLight, helmet, shield, boots);
  return rig;
}

export const buildHeroRig = createStylizedHero;

function toMonsterElementVariant(
  type: EnemyType,
  spellElement?: EnemyEntity['spellElement'] | SkillElement | null
): MonsterElementVariant | null {
  if (spellElement === 'fire') return 'fire';
  if (spellElement === 'ice') return 'ice';
  if (spellElement === 'lightning') return 'lightning';
  if (spellElement === 'shadow' || spellElement === 'arcane') return 'void';
  if (spellElement === 'poison' || spellElement === 'wind') return 'wind';
  if (type === 'golem' || type === 'demon_king') return 'fire';
  return null;
}

function makeElementalMobMat(
  pbr: ReturnType<typeof getElementalMonsterPbr>,
  elVariant: MonsterElementVariant | null,
  fallbackColor = 0xffffff,
  roughness = 0.72,
  metalness = 0.14
): THREE.MeshStandardMaterial {
  if (elVariant === 'ice') {
    return new THREE.MeshPhysicalMaterial({
      color: 0xdbf4ff,
      map: pbr.map,
      bumpMap: pbr.bumpMap,
      roughnessMap: pbr.roughnessMap,
      emissiveMap: pbr.emissiveMap ?? null,
      emissive: new THREE.Color(0x0ea5e9),
      emissiveIntensity: 0.48,
      bumpScale: 0.05,
      roughness: 0.14,
      metalness: 0.08,
      transparent: true,
      opacity: 0.85,
      ior: 1.45,
      clearcoat: 0.85,
      clearcoatRoughness: 0.1,
    });
  }
  const elEmissive =
    elVariant === 'fire'
      ? 0xff5a1f
      : elVariant === 'lightning'
      ? 0xfacc15
      : elVariant === 'wind'
      ? 0x10b981
      : elVariant === 'void'
      ? 0xa855f7
      : 0x000000;
  return makeMat(fallbackColor, {
    map: pbr.map,
    bumpMap: pbr.bumpMap,
    roughnessMap: pbr.roughnessMap,
    emissiveMap: pbr.emissiveMap ?? null,
    emissive: elEmissive,
    emissiveIntensity: elVariant === 'fire' ? 1.6 : elVariant ? 1.15 : 0,
    bumpScale: 0.055,
    roughness,
    metalness,
  });
}

export function buildEnemyRig(
  type: EnemyType,
  spellElement?: EnemyEntity['spellElement'] | SkillElement | null,
  isNamedElite = false
): ArticulatedActorRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  bodyGroup.rotation.order = 'YXZ';
  root.add(bodyGroup);
  const hitMats: THREE.MeshStandardMaterial[] = [];

  const elVariant = toMonsterElementVariant(type, spellElement);
  const mobPbr = getElementalMonsterPbr(type, elVariant);
  const platePbr = getHeroSurfacePbr('iron');
  const steelPbr = getHeroSurfacePbr('steel');
  const brassPbr = getHeroSurfacePbr('gold');
  const leatherPbr = getHeroSurfacePbr('leather');
  const clothPbr = getHeroSurfacePbr('cloth');
  const woodPbr = getHeroSurfacePbr('wood');
  const crystalShardMat = elVariant
    ? makeMat(
        elVariant === 'fire'
          ? 0xf97316
          : elVariant === 'ice'
          ? 0x7dd3fc
          : elVariant === 'lightning'
          ? 0xfacc15
          : elVariant === 'wind'
          ? 0x34d399
          : 0xc084fc,
        {
          emissive:
            elVariant === 'fire'
              ? 0xea580c
              : elVariant === 'ice'
              ? 0x0ea5e9
              : elVariant === 'lightning'
              ? 0xeab308
              : elVariant === 'wind'
              ? 0x10b981
              : 0xa855f7,
          emissiveIntensity: 1.75,
          roughness: 0.16,
          metalness: 0.25,
        }
      )
    : null;

  const finishEnemyRig = (
    extra: Partial<ArticulatedActorRig>,
    ringScale = 1.0,
    flyShadowScale = 0
  ): ArticulatedActorRig => {
    let eliteAuraMesh: THREE.Mesh | undefined;
    if (isNamedElite) {
      const auraHex =
        elVariant === 'fire'
          ? 0xf97316
          : elVariant === 'ice'
          ? 0x38bdf8
          : elVariant === 'lightning'
          ? 0xfacc15
          : elVariant === 'wind'
          ? 0x34d399
          : 0xc084fc;
      const eliteTex = createHandMagicCircleTexture();
      const auraGeo = new THREE.PlaneGeometry(2.6 * ringScale, 2.6 * ringScale);
      const auraMat = new THREE.MeshStandardMaterial({
        color: auraHex,
        map: eliteTex,
        emissive: new THREE.Color(auraHex),
        emissiveMap: eliteTex,
        emissiveIntensity: 1.25,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        roughness: 0.2,
      });
      eliteAuraMesh = new THREE.Mesh(auraGeo, auraMat);
      eliteAuraMesh.rotation.x = -Math.PI / 2;
      eliteAuraMesh.position.y = 0.05;
      root.add(eliteAuraMesh);
    }

    if (flyShadowScale > 0) {
      const groundShadow = new THREE.Mesh(
        sharedGeo.shadowDisc,
        new THREE.MeshBasicMaterial({
          color: 0x000000,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
        })
      );
      groundShadow.rotation.x = -Math.PI / 2;
      groundShadow.scale.setScalar(flyShadowScale * 1.15);
      groundShadow.position.y = 0.05;
      groundShadow.userData.groundShadow = true;
      root.add(groundShadow);
    }

    const windupRing = new THREE.Mesh(
      sharedGeo.windupGround,
      new THREE.MeshBasicMaterial({
        color: 0xf87171,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
      })
    );
    windupRing.rotation.x = -Math.PI / 2;
    windupRing.scale.setScalar(ringScale);
    windupRing.position.y = 0.05;
    windupRing.visible = false;
    root.add(windupRing);

    const baseEmissives = hitMats.map((m) => m.emissive.clone());
    const baseEmissiveIntensities = hitMats.map((m) => m.emissiveIntensity);

    return {
      root,
      bodyGroup,
      headGroup: extra.headGroup!,
      leftLeg: extra.leftLeg!,
      rightLeg: extra.rightLeg!,
      leftArm: extra.leftArm!,
      rightArm: extra.rightArm!,
      tailGroup: extra.tailGroup,
      wingsGroup: extra.wingsGroup,
      eliteAuraMesh,
      hitMaterials: hitMats,
      baseEmissives,
      baseEmissiveIntensities,
      windupRing,
    };
  };

  // ---------------------------------------------------------------------------
  // 1. SLIME (Translucent Gelatinous Body + Floating Inner Core)
  // ---------------------------------------------------------------------------
  if (type === 'slime') {
    const gelColor =
      elVariant === 'fire'
        ? 0xf97316
        : elVariant === 'ice'
        ? 0x38bdf8
        : elVariant === 'lightning'
        ? 0xfacc15
        : elVariant === 'void'
        ? 0xa855f7
        : 0x10b981;
    const gelMat = new THREE.MeshPhysicalMaterial({
      color: gelColor,
      map: mobPbr.map,
      bumpMap: mobPbr.bumpMap,
      roughnessMap: mobPbr.roughnessMap,
      emissive: new THREE.Color(gelColor),
      emissiveIntensity: 0.28,
      roughness: 0.08,
      metalness: 0.02,
      transmission: 0.42,
      transparent: true,
      opacity: 0.78,
      ior: 1.38,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });
    const coreMat = makeMat(0xecfdf5, {
      emissive: gelColor,
      emissiveIntensity: 2.0,
      roughness: 0.12,
    });
    const eyeMat = makeMat(0x090d12, { roughness: 0.15 });

    // Gelatinous dome + flared base skirt
    addGeoPart(bodyGroup, sharedGeo.headSphere, 2.35, 1.95, 2.35, 0, 0.44, 0, gelMat, hitMats);
    addGeoPart(bodyGroup, sharedGeo.cylinder, 1.25, 0.18, 1.25, 0, 0.09, 0, gelMat, hitMats);

    const coreMesh = addGeoPart(bodyGroup, sharedGeo.questDiamond, 0.85, 0.85, 0.85, 0, 0.46, 0, coreMat, hitMats, false);
    coreMesh.userData.slimeCore = true;

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.45, 0.48);
    addGeoPart(headGroup, sharedGeo.eyeSphere, 1.4, 1.8, 0.9, -0.18, 0.05, 0.08, eyeMat, hitMats, false);
    addGeoPart(headGroup, sharedGeo.eyeSphere, 1.4, 1.8, 0.9, 0.18, 0.05, 0.08, eyeMat, hitMats, false);
    bodyGroup.add(headGroup);

    const leftLeg = new THREE.Group();
    const rightLeg = new THREE.Group();
    const leftArm = new THREE.Group();
    const rightArm = new THREE.Group();
    bodyGroup.add(leftLeg, rightLeg, leftArm, rightArm);

    return finishEnemyRig({ headGroup, leftLeg, rightLeg, leftArm, rightArm }, 0.9);
  }

  // ---------------------------------------------------------------------------
  // 2. MIMIC (Animated Chest Lid, Jagged Fangs, Crimson Tongue & Glowing Eyes)
  // ---------------------------------------------------------------------------
  if (type === 'mimic') {
    const chestMat = makeElementalMobMat(mobPbr, elVariant, 0xffffff, 0.65, 0.25);
    const ironMat = makeMat(0x334155, {
      map: steelPbr.map,
      bumpMap: steelPbr.bumpMap,
      roughnessMap: steelPbr.roughnessMap,
      roughness: 0.34,
      metalness: 0.86,
    });
    const toothMat = makeMat(0xf8fafc, { roughness: 0.25 });
    const tongueMat = makeMat(0xe11d48, {
      emissive: 0x9f1239,
      emissiveIntensity: 0.55,
      roughness: 0.35,
    });
    const eyeMat = makeMat(0xfbbf24, { emissive: 0xf59e0b, emissiveIntensity: 2.1 });

    // Lower chest box + iron straps
    addPart(bodyGroup, 1.24, 0.56, 0.92, 0, 0.28, 0, chestMat, hitMats);
    addPart(bodyGroup, 0.14, 0.58, 0.96, -0.46, 0.29, 0, ironMat, hitMats);
    addPart(bodyGroup, 0.14, 0.58, 0.96, 0.46, 0.29, 0, ironMat, hitMats);
    for (let i = -2; i <= 2; i++) {
      addGeoPart(bodyGroup, sharedGeo.cone, 0.08, 0.18, 0.08, i * 0.21, 0.62, 0.41, toothMat, hitMats);
    }

    // Articulated Hinged Top Lid (stored in headGroup for snapping animation)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.56, -0.44);
    headGroup.userData.mimicLid = true;
    addPart(headGroup, 1.26, 0.34, 0.94, 0, 0.17, 0.44, chestMat, hitMats);
    addPart(headGroup, 0.16, 0.36, 0.98, -0.46, 0.17, 0.44, ironMat, hitMats);
    addPart(headGroup, 0.16, 0.36, 0.98, 0.46, 0.17, 0.44, ironMat, hitMats);
    addGeoPart(headGroup, sharedGeo.eyeSphere, 1.3, 1.1, 0.9, -0.22, 0.18, 0.92, eyeMat, hitMats, false);
    addGeoPart(headGroup, sharedGeo.eyeSphere, 1.3, 1.1, 0.9, 0.22, 0.18, 0.92, eyeMat, hitMats, false);
    for (let i = -2; i <= 2; i++) {
      addGeoPart(headGroup, sharedGeo.cone, 0.08, 0.19, 0.08, i * 0.21, -0.05, 0.86, toothMat, hitMats, true, Math.PI, 0, 0);
    }
    bodyGroup.add(headGroup);

    // Lolling crimson tongue
    const tongue = addGeoPart(bodyGroup, sharedGeo.capsuleLimb, 1.2, 1.35, 0.55, 0, 0.52, 0.55, tongueMat, hitMats, true, Math.PI * 0.42, 0, 0);
    tongue.userData.mimicTongue = true;

    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.42, 0.28, 0);
    addGeoPart(leftLeg, sharedGeo.capsuleLimb, 0.55, 0.55, 0.55, 0, -0.14, 0, ironMat, hitMats);
    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.42, 0.28, 0);
    addGeoPart(rightLeg, sharedGeo.capsuleLimb, 0.55, 0.55, 0.55, 0, -0.14, 0, ironMat, hitMats);
    const leftArm = new THREE.Group();
    const rightArm = new THREE.Group();
    bodyGroup.add(leftLeg, rightLeg, leftArm, rightArm);

    return finishEnemyRig({ headGroup, leftLeg, rightLeg, leftArm, rightArm }, 0.95);
  }

  // ---------------------------------------------------------------------------
  // 3. QUADRUPED BEASTS: WOLF, FENRIR, TIGER, BOAR
  // ---------------------------------------------------------------------------
  if (type === 'wolf' || type === 'fenrir' || type === 'tiger' || type === 'boar') {
    const beastScale =
      type === 'fenrir' ? 1.38 : type === 'tiger' ? 1.18 : type === 'boar' ? 1.12 : 1.0;
    bodyGroup.scale.setScalar(beastScale);

    const furMat = makeElementalMobMat(mobPbr, elVariant, 0xffffff, 0.82, 0.08);
    const bellyHex =
      type === 'fenrir' ? 0xdbeafe : type === 'tiger' ? 0xfef3c7 : type === 'boar' ? 0x6b4b38 : 0xcfd5e0;
    const bellyMat = elVariant
      ? furMat
      : makeMat(bellyHex, { map: mobPbr.map, bumpMap: mobPbr.bumpMap, bumpScale: 0.03, roughness: 0.82 });
    const darkClawMat = makeMat(0x27272a, { map: leatherPbr.map, bumpMap: leatherPbr.bumpMap, roughness: 0.74 });
    const eyeHex =
      type === 'fenrir'
        ? 0x38bdf8
        : type === 'tiger'
        ? 0xfef08a
        : elVariant === 'ice'
        ? 0x38bdf8
        : elVariant === 'fire'
        ? 0xf97316
        : 0xfbbf24;
    const eyeMat = makeMat(eyeHex, { emissive: eyeHex, emissiveIntensity: 2.1, roughness: 0.2 });

    const torsoThick = type === 'boar' ? 1.05 : 0.8;
    addGeoPart(bodyGroup, sharedGeo.capsuleTorso, torsoThick, 0.68, 1.42, 0, 0.56, 0, furMat, hitMats, true, Math.PI / 2, 0, 0);
    addGeoPart(bodyGroup, sharedGeo.capsuleTorso, torsoThick * 0.82, 0.5, 0.95, 0, 0.47, 0.02, bellyMat, hitMats, true, Math.PI / 2, 0, 0);
    addGeoPart(bodyGroup, sharedGeo.headSphere, type === 'boar' ? 1.24 : 1.04, 0.96, 1.0, 0, 0.66, 0.36, bellyMat, hitMats);
    addGeoPart(bodyGroup, sharedGeo.headSphere, torsoThick * 1.02, 0.76, 0.84, 0, 0.6, -0.34, furMat, hitMats);

    // Dorsal mane / boar bristles / Fenrir ice spines
    if (type === 'boar') {
      for (let b = 0; b < 4; b++) {
        addGeoPart(bodyGroup, sharedGeo.cone, 0.14, 0.32, 0.22, 0, 0.88 - b * 0.04, 0.36 - b * 0.24, darkClawMat, hitMats, true, -0.35, 0, 0);
      }
    } else if (type === 'fenrir' || crystalShardMat) {
      const fCrystal =
        crystalShardMat ??
        makeMat(0x7dd3fc, { emissive: 0x38bdf8, emissiveIntensity: 1.3, transparent: true, opacity: 0.85, roughness: 0.15 });
      addGeoPart(bodyGroup, sharedGeo.questDiamond, 0.28, 0.62, 0.28, 0, 0.9, 0.16, fCrystal, hitMats, false, -0.28, 0, 0);
      addGeoPart(bodyGroup, sharedGeo.questDiamond, 0.22, 0.5, 0.22, -0.15, 0.86, -0.12, fCrystal, hitMats, false, -0.35, 0, 0.24);
      addGeoPart(bodyGroup, sharedGeo.questDiamond, 0.22, 0.5, 0.22, 0.15, 0.86, -0.12, fCrystal, hitMats, false, -0.35, 0, -0.24);
    }

    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, 0.62, -0.66);
    if (type === 'tiger') {
      addGeoPart(tailGroup, sharedGeo.cylinder, 0.08, 0.82, 0.08, 0, 0.05, -0.36, furMat, hitMats, true, -Math.PI * 0.42, 0, 0);
    } else if (type === 'boar') {
      addGeoPart(tailGroup, sharedGeo.cone, 0.08, 0.24, 0.08, 0, 0.02, -0.1, darkClawMat, hitMats, true, -Math.PI * 0.65, 0, 0);
    } else {
      addGeoPart(tailGroup, sharedGeo.cone, 0.18, 0.56, 0.18, 0, 0.08, -0.22, furMat, hitMats, true, -Math.PI * 0.62, 0, 0);
      addGeoPart(tailGroup, sharedGeo.cone, 0.13, 0.26, 0.13, 0, 0.2, -0.44, bellyMat, hitMats, true, -Math.PI * 0.62, 0, 0);
    }
    bodyGroup.add(tailGroup);

    const leftLeg = new THREE.Group();
    leftLeg.rotation.order = 'YXZ';
    leftLeg.position.set(-0.22, 0.46, 0.36);
    addGeoPart(leftLeg, sharedGeo.capsuleLimb, 0.76, 0.84, 0.76, 0, -0.22, 0, furMat, hitMats);
    addGeoPart(leftLeg, sharedGeo.rpgHand, 0.9, 0.6, 1.15, 0, -0.42, 0.05, darkClawMat, hitMats);
    bodyGroup.add(leftLeg);

    const rightLeg = new THREE.Group();
    rightLeg.rotation.order = 'YXZ';
    rightLeg.position.set(0.22, 0.46, 0.36);
    addGeoPart(rightLeg, sharedGeo.capsuleLimb, 0.76, 0.84, 0.76, 0, -0.22, 0, furMat, hitMats);
    addGeoPart(rightLeg, sharedGeo.rpgHand, 0.9, 0.6, 1.15, 0, -0.42, 0.05, darkClawMat, hitMats);
    bodyGroup.add(rightLeg);

    const leftArm = new THREE.Group();
    leftArm.rotation.order = 'YXZ';
    leftArm.position.set(-0.22, 0.48, -0.36);
    addGeoPart(leftArm, sharedGeo.capsuleLimb, 0.8, 0.86, 0.8, 0, -0.23, 0, furMat, hitMats);
    addGeoPart(leftArm, sharedGeo.rpgHand, 0.9, 0.6, 1.15, 0, -0.44, 0.05, darkClawMat, hitMats);
    bodyGroup.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.rotation.order = 'YXZ';
    rightArm.position.set(0.22, 0.48, -0.36);
    addGeoPart(rightArm, sharedGeo.capsuleLimb, 0.8, 0.86, 0.8, 0, -0.23, 0, furMat, hitMats);
    addGeoPart(rightArm, sharedGeo.rpgHand, 0.9, 0.6, 1.15, 0, -0.44, 0.05, darkClawMat, hitMats);
    bodyGroup.add(rightArm);

    const fangMat = makeMat(0xf8fafc, { roughness: 0.3 });
    const headGroup = new THREE.Group();
    headGroup.rotation.order = 'YXZ';
    headGroup.position.set(0, type === 'boar' ? 0.66 : 0.74, 0.58);
    bodyGroup.add(headGroup);
    addGeoPart(headGroup, sharedGeo.headSphere, type === 'boar' ? 1.05 : 0.94, 0.86, 0.96, 0, 0.04, 0.08, furMat, hitMats);

    if (type === 'boar') {
      // Flat snout cylinder + two large curved ivory tusks
      addGeoPart(headGroup, sharedGeo.cylinder, 0.22, 0.28, 0.22, 0, -0.02, 0.34, bellyMat, hitMats, true, Math.PI / 2, 0, 0);
      addGeoPart(headGroup, sharedGeo.cone, 0.08, 0.32, 0.08, -0.14, 0.06, 0.36, fangMat, hitMats, true, 0.45, 0, 0.42);
      addGeoPart(headGroup, sharedGeo.cone, 0.08, 0.32, 0.08, 0.14, 0.06, 0.36, fangMat, hitMats, true, 0.45, 0, -0.42);
      addGeoPart(headGroup, sharedGeo.cone, 0.11, 0.22, 0.1, -0.18, 0.24, 0.04, furMat, hitMats, true, 0, 0, 0.48);
      addGeoPart(headGroup, sharedGeo.cone, 0.11, 0.22, 0.1, 0.18, 0.24, 0.04, furMat, hitMats, true, 0, 0, -0.48);
    } else if (type === 'tiger') {
      addGeoPart(headGroup, sharedGeo.headSphere, 0.54, 0.38, 0.68, 0, -0.02, 0.28, bellyMat, hitMats);
      addGeoPart(headGroup, sharedGeo.cone, 0.05, 0.16, 0.05, -0.08, -0.1, 0.42, fangMat, hitMats, true, Math.PI, 0, 0);
      addGeoPart(headGroup, sharedGeo.cone, 0.05, 0.16, 0.05, 0.08, -0.1, 0.42, fangMat, hitMats, true, Math.PI, 0, 0);
      addGeoPart(headGroup, sharedGeo.headSphere, 0.28, 0.28, 0.18, -0.16, 0.24, 0.04, furMat, hitMats);
      addGeoPart(headGroup, sharedGeo.headSphere, 0.28, 0.28, 0.18, 0.16, 0.24, 0.04, furMat, hitMats);
    } else {
      addGeoPart(headGroup, sharedGeo.capsuleTorso, 0.42, 0.28, 0.48, 0, 0.0, 0.32, bellyMat, hitMats, true, Math.PI / 2, 0, 0);
      addGeoPart(headGroup, sharedGeo.cone, 0.045, 0.11, 0.045, -0.06, -0.09, 0.48, fangMat, hitMats, true, Math.PI, 0, 0);
      addGeoPart(headGroup, sharedGeo.cone, 0.045, 0.11, 0.045, 0.06, -0.09, 0.48, fangMat, hitMats, true, Math.PI, 0, 0);
      addGeoPart(headGroup, sharedGeo.cone, 0.14, 0.28, 0.12, -0.15, 0.3, 0.02, furMat, hitMats, true, 0.1, 0, 0.22);
      addGeoPart(headGroup, sharedGeo.cone, 0.14, 0.28, 0.12, 0.15, 0.3, 0.02, furMat, hitMats, true, 0.1, 0, -0.22);
    }
    addGeoPart(headGroup, sharedGeo.eyeSphere, 1.0, 1.0, 0.85, -0.11, 0.11, 0.29, eyeMat, hitMats);
    addGeoPart(headGroup, sharedGeo.eyeSphere, 1.0, 1.0, 0.85, 0.11, 0.11, 0.29, eyeMat, hitMats);

    return finishEnemyRig({ headGroup, leftLeg, rightLeg, leftArm, rightArm, tailGroup }, beastScale * 0.92);
  }

  // ---------------------------------------------------------------------------
  // 4. ARACHNIDS & INSECTS: SPIDER, SCORPION, WASP
  // ---------------------------------------------------------------------------
  if (type === 'spider') {
    const chitinMat = makeElementalMobMat(mobPbr, elVariant, 0xffffff, 0.34, 0.22);
    const legMat = makeMat(0x1f1a2e, { map: leatherPbr.map, bumpMap: leatherPbr.bumpMap, roughness: 0.42 });
    const eyeMat = makeMat(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 2.1 });
    const fangMat = makeMat(0x34d399, { emissive: 0x10b981, emissiveIntensity: 1.2, roughness: 0.2 });

    // Cephalothorax + large bulbous abdomen
    addGeoPart(bodyGroup, sharedGeo.headSphere, 1.15, 0.85, 1.25, 0, 0.46, 0.18, chitinMat, hitMats);
    addGeoPart(bodyGroup, sharedGeo.headSphere, 1.8, 1.45, 2.05, 0, 0.58, -0.45, chitinMat, hitMats);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.48, 0.48);
    bodyGroup.add(headGroup);
    for (const [ex, ey, ez, s] of [
      [-0.08, 0.08, 0.14, 1.1],
      [0.08, 0.08, 0.14, 1.1],
      [-0.16, 0.1, 0.09, 0.8],
      [0.16, 0.1, 0.09, 0.8],
      [-0.05, 0.16, 0.11, 0.7],
      [0.05, 0.16, 0.11, 0.7],
    ]) {
      addGeoPart(headGroup, sharedGeo.eyeSphere, s, s, s, ex, ey, ez, eyeMat, hitMats, false);
    }
    addGeoPart(headGroup, sharedGeo.cone, 0.06, 0.2, 0.06, -0.09, -0.08, 0.18, fangMat, hitMats, true, Math.PI * 0.78, 0, 0);
    addGeoPart(headGroup, sharedGeo.cone, 0.06, 0.2, 0.06, 0.09, -0.08, 0.18, fangMat, hitMats, true, Math.PI * 0.78, 0, 0);

    // 8 jointed spider legs tagged on bodyGroup for phase crawling
    const leftLeg = new THREE.Group();
    const rightLeg = new THREE.Group();
    const leftArm = new THREE.Group();
    const rightArm = new THREE.Group();
    bodyGroup.add(leftLeg, rightLeg, leftArm, rightArm);

    for (let side of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const legPivot = new THREE.Group();
        legPivot.position.set(side * 0.28, 0.44, 0.28 - k * 0.18);
        legPivot.rotation.y = side * (0.45 - k * 0.34);
        legPivot.userData.spiderLegIdx = k + (side > 0 ? 4 : 0);
        addGeoPart(legPivot, sharedGeo.rpgLimbUpper, 0.65, 1.05, 0.65, side * 0.22, 0.1, 0, chitinMat, hitMats, true, 0, 0, side * 1.12);
        addGeoPart(legPivot, sharedGeo.cone, 0.09, 0.56, 0.09, side * 0.46, -0.18, 0, legMat, hitMats, true, Math.PI, 0, -side * 0.28);
        bodyGroup.add(legPivot);
      }
    }

    return finishEnemyRig({ headGroup, leftLeg, rightLeg, leftArm, rightArm }, 1.05);
  }

  if (type === 'scorpion') {
    bodyGroup.scale.setScalar(1.1);
    const chitinMat = makeElementalMobMat(mobPbr, elVariant, 0xffffff, 0.32, 0.28);
    const clawMat = makeMat(0x7f1d1d, { map: platePbr.map, bumpMap: platePbr.bumpMap, roughness: 0.36, metalness: 0.42 });
    const eyeMat = makeMat(0xfbbf24, { emissive: 0xf59e0b, emissiveIntensity: 2.0 });
    const venomMat = makeMat(0x22c55e, { emissive: 0x16a34a, emissiveIntensity: 1.9, roughness: 0.2 });

    // Armored carapace
    addGeoPart(bodyGroup, sharedGeo.capsuleTorso, 1.1, 0.55, 1.35, 0, 0.38, 0, chitinMat, hitMats, true, Math.PI / 2, 0, 0);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.42, 0.46);
    bodyGroup.add(headGroup);
    addGeoPart(headGroup, sharedGeo.eyeSphere, 1.0, 1.0, 0.9, -0.1, 0.06, 0.14, eyeMat, hitMats, false);
    addGeoPart(headGroup, sharedGeo.eyeSphere, 1.0, 1.0, 0.9, 0.1, 0.06, 0.14, eyeMat, hitMats, false);

    // Curved overhead stinger tail
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, 0.44, -0.48);
    addGeoPart(tailGroup, sharedGeo.headSphere, 0.62, 0.62, 0.72, 0, 0.18, -0.14, chitinMat, hitMats);
    addGeoPart(tailGroup, sharedGeo.headSphere, 0.54, 0.54, 0.64, 0, 0.44, -0.18, chitinMat, hitMats);
    addGeoPart(tailGroup, sharedGeo.headSphere, 0.48, 0.48, 0.58, 0, 0.68, -0.02, chitinMat, hitMats);
    addGeoPart(tailGroup, sharedGeo.headSphere, 0.52, 0.52, 0.56, 0, 0.78, 0.22, venomMat, hitMats);
    addGeoPart(tailGroup, sharedGeo.cone, 0.11, 0.32, 0.11, 0, 0.7, 0.42, venomMat, hitMats, true, Math.PI * 0.62, 0, 0);
    bodyGroup.add(tailGroup);

    // Pincer arms
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.34, 0.4, 0.32);
    addGeoPart(leftArm, sharedGeo.rpgLimbUpper, 0.72, 0.85, 0.72, -0.16, 0, 0.18, chitinMat, hitMats, true, Math.PI / 2, 0.4, 0);
    addGeoPart(leftArm, sharedGeo.headSphere, 0.68, 0.48, 0.92, -0.26, 0.04, 0.48, clawMat, hitMats);
    addGeoPart(leftArm, sharedGeo.cone, 0.08, 0.22, 0.08, -0.32, 0.04, 0.68, clawMat, hitMats, true, Math.PI / 2, 0.25, 0);
    addGeoPart(leftArm, sharedGeo.cone, 0.08, 0.22, 0.08, -0.2, 0.04, 0.68, clawMat, hitMats, true, Math.PI / 2, -0.25, 0);
    bodyGroup.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.34, 0.4, 0.32);
    addGeoPart(rightArm, sharedGeo.rpgLimbUpper, 0.72, 0.85, 0.72, 0.16, 0, 0.18, chitinMat, hitMats, true, Math.PI / 2, -0.4, 0);
    addGeoPart(rightArm, sharedGeo.headSphere, 0.68, 0.48, 0.92, 0.26, 0.04, 0.48, clawMat, hitMats);
    addGeoPart(rightArm, sharedGeo.cone, 0.08, 0.22, 0.08, 0.32, 0.04, 0.68, clawMat, hitMats, true, Math.PI / 2, -0.25, 0);
    addGeoPart(rightArm, sharedGeo.cone, 0.08, 0.22, 0.08, 0.2, 0.04, 0.68, clawMat, hitMats, true, Math.PI / 2, 0.25, 0);
    bodyGroup.add(rightArm);

    const leftLeg = new THREE.Group();
    const rightLeg = new THREE.Group();
    bodyGroup.add(leftLeg, rightLeg);
    for (let side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const legPivot = new THREE.Group();
        legPivot.position.set(side * 0.28, 0.34, 0.16 - k * 0.22);
        legPivot.userData.spiderLegIdx = k + (side > 0 ? 3 : 0);
        addGeoPart(legPivot, sharedGeo.cone, 0.09, 0.44, 0.09, side * 0.28, -0.14, 0, chitinMat, hitMats, true, Math.PI, 0, -side * 0.55);
        bodyGroup.add(legPivot);
      }
    }

    return finishEnemyRig({ headGroup, leftLeg, rightLeg, leftArm, rightArm, tailGroup }, 1.05);
  }

  if (type === 'wasp') {
    const waspMat = makeElementalMobMat(mobPbr, elVariant, 0xffffff, 0.38, 0.18);
    const darkMat = makeMat(0x18181b, { roughness: 0.42 });
    const wingMat = makeMat(0xe0f2fe, { transparent: true, opacity: 0.56, roughness: 0.1, emissive: 0x38bdf8, emissiveIntensity: 0.3 });
    const eyeMat = makeMat(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 1.9 });

    // Striped abdomen + stinger + narrow thorax
    addGeoPart(bodyGroup, sharedGeo.capsuleTorso, 0.72, 0.85, 0.92, 0, 0.86, -0.34, waspMat, hitMats, true, Math.PI / 2 - 0.35, 0, 0);
    addGeoPart(bodyGroup, sharedGeo.cone, 0.12, 0.34, 0.12, 0, 0.62, -0.82, darkMat, hitMats, true, -Math.PI * 0.68, 0, 0);
    addGeoPart(bodyGroup, sharedGeo.headSphere, 0.76, 0.74, 0.82, 0, 1.0, 0.16, darkMat, hitMats);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.04, 0.44);
    bodyGroup.add(headGroup);
    addGeoPart(headGroup, sharedGeo.headSphere, 0.64, 0.66, 0.64, 0, 0, 0, waspMat, hitMats);
    addGeoPart(headGroup, sharedGeo.eyeSphere, 1.5, 1.8, 1.1, -0.12, 0.04, 0.12, eyeMat, hitMats, false);
    addGeoPart(headGroup, sharedGeo.eyeSphere, 1.5, 1.8, 1.1, 0.12, 0.04, 0.12, eyeMat, hitMats, false);
    addGeoPart(headGroup, sharedGeo.cone, 0.03, 0.24, 0.03, -0.07, 0.2, 0.12, darkMat, hitMats, true, 0.5, 0, 0.25);
    addGeoPart(headGroup, sharedGeo.cone, 0.03, 0.24, 0.03, 0.07, 0.2, 0.12, darkMat, hitMats, true, 0.5, 0, -0.25);

    const wingsGroup = new THREE.Group();
    wingsGroup.position.set(0, 1.16, 0.12);
    const leftWingPivot = new THREE.Group();
    leftWingPivot.position.set(-0.14, 0, 0);
    addPart(leftWingPivot, 0.92, 0.03, 0.32, -0.46, 0.04, -0.04, wingMat, hitMats, false);
    const rightWingPivot = new THREE.Group();
    rightWingPivot.position.set(0.14, 0, 0);
    addPart(rightWingPivot, 0.92, 0.03, 0.32, 0.46, 0.04, -0.04, wingMat, hitMats, false);
    wingsGroup.add(leftWingPivot, rightWingPivot);
    bodyGroup.add(wingsGroup);

    const leftLeg = new THREE.Group();
    const rightLeg = new THREE.Group();
    const leftArm = new THREE.Group();
    const rightArm = new THREE.Group();
    bodyGroup.add(leftLeg, rightLeg, leftArm, rightArm);

    return finishEnemyRig({ headGroup, leftLeg, rightLeg, leftArm, rightArm, wingsGroup }, 0.85, 0.78);
  }

  // ---------------------------------------------------------------------------
  // 5. AERIAL CREATURES: RAVEN, GARGOYLE, WYVERN, DRAGON
  // ---------------------------------------------------------------------------
  if (type === 'raven' || type === 'gargoyle' || type === 'wyvern' || type === 'dragon') {
    const flyScale =
      type === 'dragon' ? 2.15 : type === 'wyvern' ? 1.48 : type === 'gargoyle' ? 1.12 : 0.86;
    bodyGroup.scale.setScalar(flyScale);

    const accentColor =
      type === 'raven'
        ? 0x4338ca
        : type === 'gargoyle'
        ? 0x64748b
        : type === 'wyvern'
        ? 0xd97706
        : 0xf59e0b;
    const eyeHex =
      type === 'raven' ? 0xf43f5e : type === 'gargoyle' ? 0xf97316 : 0xfde047;

    const accentPbr = type === 'gargoyle' ? platePbr : type === 'raven' ? leatherPbr : brassPbr;
    const fBodyMat = makeElementalMobMat(mobPbr, elVariant, 0xffffff, type === 'gargoyle' ? 0.85 : 0.56, type === 'dragon' ? 0.32 : 0.14);
    const fAccentMat = makeMat(accentColor, {
      map: accentPbr.map,
      bumpMap: accentPbr.bumpMap,
      roughnessMap: accentPbr.roughnessMap,
      bumpScale: 0.035,
      roughness: 0.35,
      metalness: type === 'dragon' ? 0.72 : 0.28,
      emissive: type === 'dragon' ? 0xb45309 : 0x000000,
      emissiveIntensity: type === 'dragon' ? 0.65 : 0,
    });
    const fWingMat = makeElementalMobMat(
      mobPbr,
      elVariant,
      type === 'raven' ? 0xc7d2fe : type === 'gargoyle' ? 0x94a3b8 : 0xffffff,
      0.65,
      0.12
    );
    const fEyeMat = makeMat(eyeHex, { emissive: eyeHex, emissiveIntensity: 2.1, roughness: 0.2 });

    if (type === 'raven') {
      addGeoPart(bodyGroup, sharedGeo.capsuleTorso, 0.66, 0.78, 0.85, 0, 0.72, 0, fBodyMat, hitMats, true, 0.48, 0, 0);
      addPart(bodyGroup, 0.34, 0.08, 0.65, 0, 0.48, -0.58, fAccentMat, hitMats);
    } else if (type === 'gargoyle') {
      addGeoPart(bodyGroup, sharedGeo.capsuleTorso, 1.05, 0.96, 0.88, 0, 0.84, 0, fBodyMat, hitMats);
      addGeoPart(bodyGroup, sharedGeo.headSphere, 0.62, 0.62, 0.62, 0, 0.88, 0.18, fEyeMat, hitMats);
    } else {
      addGeoPart(bodyGroup, sharedGeo.capsuleTorso, 0.95, 0.92, 1.48, 0, 0.76, 0, fBodyMat, hitMats, true, Math.PI / 2 - 0.18, 0, 0);
      addPart(bodyGroup, 0.54, 0.32, 0.9, 0, 0.62, 0.06, fAccentMat, hitMats);
      addGeoPart(bodyGroup, sharedGeo.cone, 0.28, 1.25, 0.28, 0, 0.62, -1.05, fBodyMat, hitMats, true, -Math.PI * 0.56, 0, 0);
      addGeoPart(bodyGroup, sharedGeo.cone, 0.22, 0.34, 0.1, 0, 0.42, -1.62, fAccentMat, hitMats, true, -Math.PI * 0.52, 0, 0);
      if (type === 'dragon') {
        for (let s = 0; s < 3; s++) {
          addGeoPart(bodyGroup, sharedGeo.cone, 0.14, 0.3, 0.22, 0, 1.06 - s * 0.06, 0.2 - s * 0.32, fAccentMat, hitMats, true, -0.25, 0, 0);
        }
      }
    }

    const headGroup = new THREE.Group();
    headGroup.rotation.order = 'YXZ';
    headGroup.position.set(0, type === 'gargoyle' ? 1.26 : 1.08, type === 'gargoyle' ? 0.08 : 0.48);
    bodyGroup.add(headGroup);
    addGeoPart(headGroup, sharedGeo.headSphere, 0.88, 0.84, 1.06, 0, 0.16, 0.05, fBodyMat, hitMats);
    addGeoPart(headGroup, sharedGeo.eyeSphere, 1.15, 1.15, 0.9, -0.11, 0.2, 0.24, fEyeMat, hitMats);
    addGeoPart(headGroup, sharedGeo.eyeSphere, 1.15, 1.15, 0.9, 0.11, 0.2, 0.24, fEyeMat, hitMats);

    if (type === 'raven') {
      addGeoPart(headGroup, sharedGeo.cone, 0.16, 0.42, 0.18, 0, 0.11, 0.36, fAccentMat, hitMats, true, Math.PI * 0.52, 0, 0);
    } else {
      if (type === 'wyvern' || type === 'dragon') {
        addPart(headGroup, 0.28, 0.22, 0.44, 0, 0.08, 0.32, fBodyMat, hitMats);
      }
      addGeoPart(headGroup, sharedGeo.cone, 0.12, 0.46, 0.12, -0.18, 0.48, -0.05, fAccentMat, hitMats, true, -0.35, 0, 0.28);
      addGeoPart(headGroup, sharedGeo.cone, 0.12, 0.46, 0.12, 0.18, 0.48, -0.05, fAccentMat, hitMats, true, -0.35, 0, -0.28);
    }

    const leftLeg = new THREE.Group();
    leftLeg.rotation.order = 'YXZ';
    leftLeg.position.set(-0.2, 0.48, -0.08);
    addGeoPart(leftLeg, sharedGeo.capsuleLimb, 0.72, 0.78, 0.72, 0, -0.2, 0, fAccentMat, hitMats);
    bodyGroup.add(leftLeg);

    const rightLeg = new THREE.Group();
    rightLeg.rotation.order = 'YXZ';
    rightLeg.position.set(0.2, 0.48, -0.08);
    addGeoPart(rightLeg, sharedGeo.capsuleLimb, 0.72, 0.78, 0.72, 0, -0.2, 0, fAccentMat, hitMats);
    bodyGroup.add(rightLeg);

    const leftArm = new THREE.Group();
    leftArm.rotation.order = 'YXZ';
    leftArm.position.set(-0.34, 0.82, 0.2);
    if (type === 'gargoyle') {
      addGeoPart(leftArm, sharedGeo.capsuleLimb, 0.85, 0.9, 0.85, 0, -0.22, 0.08, fBodyMat, hitMats);
    }
    bodyGroup.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.rotation.order = 'YXZ';
    rightArm.position.set(0.34, 0.82, 0.2);
    if (type === 'gargoyle') {
      addGeoPart(rightArm, sharedGeo.capsuleLimb, 0.85, 0.9, 0.85, 0, -0.22, 0.08, fBodyMat, hitMats);
    }
    bodyGroup.add(rightArm);

    const wingsGroup = new THREE.Group();
    wingsGroup.position.set(0, 0.94, -0.05);
    const wingW = type === 'raven' ? 1.15 : type === 'gargoyle' ? 1.05 : 1.45;
    const wingH = type === 'raven' ? 0.56 : 0.84;

    const leftWingPivot = new THREE.Group();
    leftWingPivot.position.set(-0.22, 0, 0);
    addPart(leftWingPivot, wingW, 0.06, wingH, -wingW * 0.5, 0.08, -0.08, fWingMat, hitMats);
    addPart(leftWingPivot, wingW * 0.95, 0.08, 0.1, -wingW * 0.48, 0.12, wingH * 0.35, fAccentMat, hitMats);
    addPart(leftWingPivot, wingW * 0.72, 0.07, 0.055, -wingW * 0.38, 0.11, -0.05, fAccentMat, hitMats);

    const rightWingPivot = new THREE.Group();
    rightWingPivot.position.set(0.22, 0, 0);
    addPart(rightWingPivot, wingW, 0.06, wingH, wingW * 0.5, 0.08, -0.08, fWingMat, hitMats);
    addPart(rightWingPivot, wingW * 0.95, 0.08, 0.1, wingW * 0.48, 0.12, wingH * 0.35, fAccentMat, hitMats);
    addPart(rightWingPivot, wingW * 0.72, 0.07, 0.055, wingW * 0.38, 0.11, -0.05, fAccentMat, hitMats);

    wingsGroup.add(leftWingPivot, rightWingPivot);
    bodyGroup.add(wingsGroup);

    return finishEnemyRig({ headGroup, leftLeg, rightLeg, leftArm, rightArm, wingsGroup }, flyScale, flyScale);
  }

  // ---------------------------------------------------------------------------
  // 6. ARCANE ELEMENTAL (Glowing Core + 6 Orbiting Rune Shards)
  // ---------------------------------------------------------------------------
  if (type === 'elemental') {
    bodyGroup.scale.setScalar(1.16);
    const elemHex =
      elVariant === 'fire'
        ? 0xf97316
        : elVariant === 'lightning'
        ? 0xfacc15
        : elVariant === 'wind'
        ? 0x34d399
        : elVariant === 'void'
        ? 0xc084fc
        : 0x38bdf8;
    const coreMat = makeMat(0xffffff, {
      emissive: elemHex,
      emissiveIntensity: 1.9,
      roughness: 0.12,
    });
    const shardMat = makeElementalMobMat(mobPbr, elVariant ?? 'ice', 0xffffff, 0.28, 0.45);

    const core = addGeoPart(bodyGroup, sharedGeo.questDiamond, 1.35, 1.95, 1.35, 0, 1.05, 0, coreMat, hitMats, false);
    core.userData.isElemCore = true;
    addGeoPart(bodyGroup, sharedGeo.torusHalo, 1.25, 1.25, 1.25, 0, 1.05, 0, coreMat, hitMats, false, Math.PI / 3, 0, 0);

    for (let s = 0; s < 6; s++) {
      const a = (s * Math.PI * 2) / 6;
      const shard = addGeoPart(
        bodyGroup,
        sharedGeo.questDiamond,
        0.52,
        0.92,
        0.52,
        Math.cos(a) * 0.62,
        0.95 + (s % 2 === 0 ? 0.18 : -0.14),
        Math.sin(a) * 0.62,
        shardMat,
        hitMats
      );
      shard.userData.orbitShardIdx = s;
    }

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.52, 0);
    bodyGroup.add(headGroup);
    const leftLeg = new THREE.Group();
    const rightLeg = new THREE.Group();
    const leftArm = new THREE.Group();
    const rightArm = new THREE.Group();
    bodyGroup.add(leftLeg, rightLeg, leftArm, rightArm);

    return finishEnemyRig({ headGroup, leftLeg, rightLeg, leftArm, rightArm }, 1.15);
  }

  // ---------------------------------------------------------------------------
  // 7. CHIMERA (Lion Body + Horns + Bat Wings + Serpent Tail)
  // ---------------------------------------------------------------------------
  if (type === 'chimera') {
    bodyGroup.scale.setScalar(1.42);
    const peltMat = makeElementalMobMat(mobPbr, elVariant, 0xffffff, 0.72, 0.14);
    const maneMat = makeMat(0x7c2d12, { map: leatherPbr.map, bumpMap: leatherPbr.bumpMap, roughness: 0.78 });
    const wingMat = makeMat(0x581c1c, { map: clothPbr.map, bumpMap: clothPbr.bumpMap, roughness: 0.62 });
    const serpentMat = makeMat(0x15803d, { map: mobPbr.map, roughness: 0.45 });
    const eyeMat = makeMat(0xfbbf24, { emissive: 0xf59e0b, emissiveIntensity: 2.1 });

    addGeoPart(bodyGroup, sharedGeo.capsuleTorso, 0.96, 0.85, 1.5, 0, 0.62, 0, peltMat, hitMats, true, Math.PI / 2, 0, 0);
    addGeoPart(bodyGroup, sharedGeo.headSphere, 1.38, 1.25, 1.15, 0, 0.76, 0.36, maneMat, hitMats);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.86, 0.58);
    bodyGroup.add(headGroup);
    addGeoPart(headGroup, sharedGeo.headSphere, 1.0, 0.94, 1.05, 0, 0.06, 0.08, peltMat, hitMats);
    addGeoPart(headGroup, sharedGeo.cone, 0.14, 0.45, 0.14, -0.2, 0.36, -0.02, maneMat, hitMats, true, -0.35, 0, 0.35);
    addGeoPart(headGroup, sharedGeo.cone, 0.14, 0.45, 0.14, 0.2, 0.36, -0.02, maneMat, hitMats, true, -0.35, 0, -0.35);
    addGeoPart(headGroup, sharedGeo.eyeSphere, 1.15, 1.15, 0.9, -0.11, 0.12, 0.28, eyeMat, hitMats, false);
    addGeoPart(headGroup, sharedGeo.eyeSphere, 1.15, 1.15, 0.9, 0.11, 0.12, 0.28, eyeMat, hitMats, false);

    // Serpent tail
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, 0.68, -0.68);
    addGeoPart(tailGroup, sharedGeo.cylinder, 0.11, 0.85, 0.11, 0, 0.22, -0.34, serpentMat, hitMats, true, -0.85, 0, 0);
    addGeoPart(tailGroup, sharedGeo.headSphere, 0.42, 0.36, 0.52, 0, 0.56, -0.58, serpentMat, hitMats);
    addGeoPart(tailGroup, sharedGeo.eyeSphere, 0.7, 0.7, 0.7, -0.06, 0.6, -0.7, eyeMat, hitMats, false);
    addGeoPart(tailGroup, sharedGeo.eyeSphere, 0.7, 0.7, 0.7, 0.06, 0.6, -0.7, eyeMat, hitMats, false);
    bodyGroup.add(tailGroup);

    const wingsGroup = new THREE.Group();
    wingsGroup.position.set(0, 0.92, -0.05);
    const leftWingPivot = new THREE.Group();
    leftWingPivot.position.set(-0.24, 0, 0);
    addPart(leftWingPivot, 1.05, 0.06, 0.68, -0.55, 0.15, -0.08, wingMat, hitMats);
    const rightWingPivot = new THREE.Group();
    rightWingPivot.position.set(0.24, 0, 0);
    addPart(rightWingPivot, 1.05, 0.06, 0.68, 0.55, 0.15, -0.08, wingMat, hitMats);
    wingsGroup.add(leftWingPivot, rightWingPivot);
    bodyGroup.add(wingsGroup);

    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.24, 0.48, 0.36);
    addGeoPart(leftLeg, sharedGeo.capsuleLimb, 0.84, 0.88, 0.84, 0, -0.22, 0, peltMat, hitMats);
    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.24, 0.48, 0.36);
    addGeoPart(rightLeg, sharedGeo.capsuleLimb, 0.84, 0.88, 0.84, 0, -0.22, 0, peltMat, hitMats);
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.24, 0.48, -0.36);
    addGeoPart(leftArm, sharedGeo.capsuleLimb, 0.86, 0.88, 0.86, 0, -0.22, 0, peltMat, hitMats);
    const rightArm = new THREE.Group();
    rightArm.position.set(0.24, 0.48, -0.36);
    addGeoPart(rightArm, sharedGeo.capsuleLimb, 0.86, 0.88, 0.86, 0, -0.22, 0, peltMat, hitMats);
    bodyGroup.add(leftLeg, rightLeg, leftArm, rightArm);

    return finishEnemyRig({ headGroup, leftLeg, rightLeg, leftArm, rightArm, tailGroup, wingsGroup }, 1.42);
  }

  // ---------------------------------------------------------------------------
  // 8. TREANT (Root Legs, Ancient Bark, Glowing Emerald Heart & Leaf Canopy)
  // ---------------------------------------------------------------------------
  if (type === 'treant') {
    bodyGroup.scale.setScalar(1.32);
    const barkMat = makeElementalMobMat(mobPbr, elVariant, 0xffffff, 0.86, 0.05);
    const leafTex = getPixelLeavesTexture('#14532d', '#16a34a', '#4ade80');
    const canopyMat = makeMat(0xffffff, { map: leafTex, roughness: 0.72 });
    const heartMat = makeMat(0x34d399, { emissive: 0x10b981, emissiveIntensity: 1.9, roughness: 0.15 });

    addGeoPart(bodyGroup, sharedGeo.cylinder, 0.56, 0.92, 0.52, 0, 0.96, 0, barkMat, hitMats);
    addGeoPart(bodyGroup, sharedGeo.questDiamond, 0.34, 0.46, 0.24, 0, 0.98, 0.26, heartMat, hitMats, false);
    addGeoPart(bodyGroup, sharedGeo.headSphere, 2.2, 1.5, 2.1, 0, 1.78, -0.04, canopyMat, hitMats);
    addGeoPart(bodyGroup, sharedGeo.headSphere, 1.5, 1.2, 1.5, -0.38, 1.58, 0.14, canopyMat, hitMats);
    addGeoPart(bodyGroup, sharedGeo.headSphere, 1.5, 1.2, 1.5, 0.38, 1.58, -0.1, canopyMat, hitMats);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.32, 0);
    bodyGroup.add(headGroup);
    addGeoPart(headGroup, sharedGeo.eyeSphere, 1.1, 1.1, 0.9, -0.1, 0.06, 0.26, heartMat, hitMats, false);
    addGeoPart(headGroup, sharedGeo.eyeSphere, 1.1, 1.1, 0.9, 0.1, 0.06, 0.26, heartMat, hitMats, false);

    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.22, 0.56, 0);
    addGeoPart(leftLeg, sharedGeo.cylinder, 0.22, 0.56, 0.24, 0, -0.28, 0, barkMat, hitMats);
    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.22, 0.56, 0);
    addGeoPart(rightLeg, sharedGeo.cylinder, 0.22, 0.56, 0.24, 0, -0.28, 0, barkMat, hitMats);

    const leftArm = new THREE.Group();
    leftArm.position.set(-0.4, 1.22, 0);
    addGeoPart(leftArm, sharedGeo.cylinder, 0.16, 0.68, 0.16, 0, -0.32, 0.04, barkMat, hitMats);
    addGeoPart(leftArm, sharedGeo.cone, 0.09, 0.28, 0.09, 0, -0.68, 0.12, barkMat, hitMats, true, Math.PI * 0.72, 0, 0);
    const rightArm = new THREE.Group();
    rightArm.position.set(0.4, 1.22, 0);
    addGeoPart(rightArm, sharedGeo.cylinder, 0.16, 0.68, 0.16, 0, -0.32, 0.04, barkMat, hitMats);
    addGeoPart(rightArm, sharedGeo.cone, 0.09, 0.28, 0.09, 0, -0.68, 0.12, barkMat, hitMats, true, Math.PI * 0.72, 0, 0);

    bodyGroup.add(leftLeg, rightLeg, leftArm, rightArm);
    return finishEnemyRig({ headGroup, leftLeg, rightLeg, leftArm, rightArm }, 1.32);
  }

  // ---------------------------------------------------------------------------
  // 9. HUMANOIDS, UNDEAD, CONSTRUCTS & DEMON LORDS
  //    (goblin, kobold, orc, lizardman, archer, skeleton, lich, dark_knight,
  //     wraith, necromancer, golem, warden, demon, demon_king)
  // ---------------------------------------------------------------------------
  const scale =
    type === 'demon_king'
      ? 2.24
      : type === 'warden'
      ? 1.62
      : type === 'demon'
      ? 1.48
      : type === 'lich'
      ? 1.34
      : type === 'golem'
      ? 1.32
      : type === 'orc' || type === 'dark_knight'
      ? 1.26
      : type === 'lizardman' || type === 'wraith'
      ? 1.08
      : type === 'kobold' || type === 'goblin'
      ? 0.92
      : 1.0;
  bodyGroup.scale.setScalar(scale);

  const darkMat = makeMat(0x272a33, {
    map: leatherPbr.map,
    bumpMap: leatherPbr.bumpMap,
    bumpScale: 0.035,
    roughness: 0.82,
  });
  const eyeRed = makeMat(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 1.9, roughness: 0.25 });
  const eyeGold = makeMat(0xfde047, { emissive: 0xfbbf24, emissiveIntensity: 1.9, roughness: 0.25 });
  const eyeCyan = makeMat(0x38bdf8, { emissive: 0x0ea5e9, emissiveIntensity: 2.1, roughness: 0.2 });

  let bodyMat = makeElementalMobMat(mobPbr, elVariant, 0xffffff, 0.72, 0.14);
  let armorMat = makeMat(0x85522c, {
    map: woodPbr.map,
    bumpMap: woodPbr.bumpMap,
    roughnessMap: woodPbr.roughnessMap,
    bumpScale: 0.035,
    roughness: 0.68,
    metalness: 0.16,
  });

  if (type === 'archer' || type === 'skeleton') {
    armorMat = makeMat(0x334155, {
      map: platePbr.map,
      bumpMap: platePbr.bumpMap,
      roughnessMap: platePbr.roughnessMap,
      bumpScale: 0.035,
      roughness: 0.45,
      metalness: 0.65,
    });
  } else if (type === 'golem') {
    bodyMat = makeElementalMobMat(mobPbr, elVariant ?? 'fire', 0xffffff, elVariant === 'ice' ? 0.15 : 0.82, 0.24);
    armorMat = crystalShardMat ?? makeMat(0xf97316, { emissive: 0xea580c, emissiveIntensity: 1.85, roughness: 0.25 });
  } else if (type === 'necromancer') {
    armorMat = makeMat(0xa855f7, {
      map: clothPbr.map,
      bumpMap: clothPbr.bumpMap,
      emissive: 0x7e22ce,
      emissiveIntensity: 1.15,
      roughness: 0.35,
    });
  } else if (type === 'lich') {
    armorMat = makeMat(0x38bdf8, {
      map: brassPbr.map,
      bumpMap: brassPbr.bumpMap,
      emissive: 0x0284c7,
      emissiveIntensity: 1.4,
      roughness: 0.22,
      metalness: 0.78,
    });
  } else if (type === 'wraith') {
    bodyMat = makeMat(0x312e81, {
      map: mobPbr.map,
      emissive: 0x6366f1,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.76,
      roughness: 0.32,
    });
    armorMat = makeMat(0xc084fc, { emissive: 0xa855f7, emissiveIntensity: 1.3, roughness: 0.2 });
  } else if (type === 'dark_knight') {
    bodyMat = makeElementalMobMat(mobPbr, elVariant, 0xffffff, 0.28, 0.86);
    armorMat = makeMat(0xa855f7, {
      map: platePbr.map,
      bumpMap: platePbr.bumpMap,
      emissive: 0x7e22ce,
      emissiveIntensity: 1.15,
      roughness: 0.24,
      metalness: 0.88,
    });
  } else if (type === 'warden') {
    bodyMat = makeElementalMobMat(mobPbr, elVariant, 0xffffff, 0.36, 0.8);
    armorMat = makeMat(0xef4444, {
      map: platePbr.map,
      bumpMap: platePbr.bumpMap,
      emissive: 0xdc2626,
      emissiveIntensity: 1.45,
      roughness: 0.28,
      metalness: 0.55,
    });
  } else if (type === 'demon' || type === 'demon_king') {
    bodyMat = makeElementalMobMat(mobPbr, elVariant ?? 'fire', 0xffffff, 0.34, 0.65);
    armorMat = makeMat(0xfbbf24, {
      map: brassPbr.map,
      bumpMap: brassPbr.bumpMap,
      roughnessMap: brassPbr.roughnessMap,
      bumpScale: 0.035,
      roughness: 0.22,
      metalness: 0.9,
    });
  } else if (type === 'orc') {
    armorMat = makeMat(0x475569, {
      map: platePbr.map,
      bumpMap: platePbr.bumpMap,
      roughnessMap: platePbr.roughnessMap,
      roughness: 0.36,
      metalness: 0.82,
    });
  } else if (type === 'lizardman') {
    armorMat = makeMat(0xd97706, {
      map: brassPbr.map,
      bumpMap: brassPbr.bumpMap,
      roughness: 0.28,
      metalness: 0.86,
    });
  }

  const torsoW =
    type === 'golem' || type === 'warden' || type === 'demon_king' || type === 'orc' || type === 'demon'
      ? 1.32
      : 1.02;
  const legHipY = type === 'goblin' || type === 'kobold' ? 0.92 : 1.06;
  const mLimbScale = type === 'golem' || type === 'orc' || type === 'warden' || type === 'demon_king' ? 1.24 : 1.0;

  // Elemental shoulder crystals OR Named Elite shoulder pauldrons (hugged cleanly to connected shoulders)
  const shoulderAttachX = torsoW * 0.205 + 0.052 * mLimbScale;
  if (crystalShardMat && type !== 'golem') {
    addGeoPart(bodyGroup, sharedGeo.questDiamond, 0.26, 0.54, 0.26, -shoulderAttachX, legHipY + 0.54, -0.06, crystalShardMat, hitMats, false, -0.25, 0, 0.32);
    addGeoPart(bodyGroup, sharedGeo.questDiamond, 0.26, 0.54, 0.26, shoulderAttachX, legHipY + 0.54, -0.06, crystalShardMat, hitMats, false, -0.25, 0, -0.32);
  }
  if (isNamedElite) {
    addGeoPart(bodyGroup, sharedGeo.headSphere, 0.66, 0.52, 0.66, -shoulderAttachX, legHipY + 0.52, 0, armorMat, hitMats);
    addGeoPart(bodyGroup, sharedGeo.headSphere, 0.66, 0.52, 0.66, shoulderAttachX, legHipY + 0.52, 0, armorMat, hitMats);
  }

  // Heroic 50% Proportional Monster Legs (Thigh + Knee + Shin + Foot flush at y=0)
  const mLegSpread = torsoW * 0.135;
  const leftLeg = new THREE.Group();
  leftLeg.rotation.order = 'YXZ';
  leftLeg.position.set(-mLegSpread, legHipY, 0);
  if (type === 'wraith' || type === 'lich') {
    addGeoPart(leftLeg, sharedGeo.cone, 0.3, 0.95, 0.3, 0, -0.45, 0, bodyMat, hitMats);
  } else {
    const legMat = type === 'skeleton' ? bodyMat : darkMat;
    addGeoPart(leftLeg, sharedGeo.headSphere, 0.32 * mLimbScale, 0.32 * mLimbScale, 0.32 * mLimbScale, 0, 0, 0, legMat, hitMats);
    addGeoPart(leftLeg, sharedGeo.rpgThigh, mLimbScale, legHipY / 1.06, mLimbScale, 0, 0, 0, legMat, hitMats);
    addGeoPart(leftLeg, sharedGeo.headSphere, 0.26 * mLimbScale, 0.26 * mLimbScale, 0.26 * mLimbScale, 0, -0.5 * (legHipY / 1.06), 0.01, legMat, hitMats);
    addGeoPart(leftLeg, sharedGeo.rpgShin, mLimbScale, legHipY / 1.06, mLimbScale, 0, -0.5 * (legHipY / 1.06), 0, legMat, hitMats);
    addGeoPart(leftLeg, sharedGeo.rpgHand, 0.9 * mLimbScale, 0.58 * mLimbScale, 1.48 * mLimbScale, 0, -legHipY + 0.045, 0.04, legMat, hitMats);
  }
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.rotation.order = 'YXZ';
  rightLeg.position.set(mLegSpread, legHipY, 0);
  if (type === 'wraith' || type === 'lich') {
    addGeoPart(rightLeg, sharedGeo.cone, 0.3, 0.95, 0.3, 0, -0.45, 0, bodyMat, hitMats);
  } else {
    const legMat = type === 'skeleton' ? bodyMat : darkMat;
    addGeoPart(rightLeg, sharedGeo.headSphere, 0.32 * mLimbScale, 0.32 * mLimbScale, 0.32 * mLimbScale, 0, 0, 0, legMat, hitMats);
    addGeoPart(rightLeg, sharedGeo.rpgThigh, mLimbScale, legHipY / 1.06, mLimbScale, 0, 0, 0, legMat, hitMats);
    addGeoPart(rightLeg, sharedGeo.headSphere, 0.26 * mLimbScale, 0.26 * mLimbScale, 0.26 * mLimbScale, 0, -0.5 * (legHipY / 1.06), 0.01, legMat, hitMats);
    addGeoPart(rightLeg, sharedGeo.rpgShin, mLimbScale, legHipY / 1.06, mLimbScale, 0, -0.5 * (legHipY / 1.06), 0, legMat, hitMats);
    addGeoPart(rightLeg, sharedGeo.rpgHand, 0.9 * mLimbScale, 0.58 * mLimbScale, 1.48 * mLimbScale, 0, -legHipY + 0.045, 0.04, legMat, hitMats);
  }
  bodyGroup.add(rightLeg);

  // Anatomical Monster Pelvis, Chest & Neck
  addGeoPart(bodyGroup, sharedGeo.rpgPelvis, torsoW, 1.0, torsoW * 0.92, 0, legHipY + 0.03, 0, darkMat, hitMats);
  addGeoPart(bodyGroup, sharedGeo.rpgChest, torsoW, 1.0, torsoW * 0.9, 0, legHipY + 0.34, 0, bodyMat, hitMats);
  addGeoPart(bodyGroup, sharedGeo.cylinder, 0.13, 0.13, 0.13, 0, legHipY + 0.65, 0, bodyMat, hitMats);

  let tailGroup: THREE.Group | undefined;
  let wingsGroup: THREE.Group | undefined;

  if (type === 'lizardman') {
    tailGroup = new THREE.Group();
    tailGroup.position.set(0, legHipY + 0.04, -0.18);
    addGeoPart(tailGroup, sharedGeo.cone, 0.2, 0.9, 0.2, 0, -0.12, -0.4, bodyMat, hitMats, true, -Math.PI * 0.6, 0, 0);
    bodyGroup.add(tailGroup);
    for (let c = 0; c < 3; c++) {
      addGeoPart(bodyGroup, sharedGeo.cone, 0.07, 0.2, 0.12, 0, legHipY + 0.52 - c * 0.14, -0.18, armorMat, hitMats, true, -0.6, 0, 0);
    }
  } else if (type === 'skeleton') {
    for (let r = 0; r < 3; r++) {
      addGeoPart(bodyGroup, sharedGeo.torusHalo, 0.34, 0.34, 0.34, 0, legHipY + 0.24 + r * 0.11, 0.01, bodyMat, hitMats, true, Math.PI / 2, 0, 0);
    }
  }

  if (type === 'golem') {
    addGeoPart(bodyGroup, sharedGeo.headSphere, 0.6, 0.52, 0.6, 0, legHipY + 0.38, 0.11, armorMat, hitMats);
    addGeoPart(bodyGroup, sharedGeo.facetedRock, 0.46, 0.38, 0.46, -shoulderAttachX, legHipY + 0.52, 0, bodyMat, hitMats);
    addGeoPart(bodyGroup, sharedGeo.facetedRock, 0.46, 0.38, 0.46, shoulderAttachX, legHipY + 0.52, 0, bodyMat, hitMats);
    addGeoPart(bodyGroup, sharedGeo.questDiamond, 0.22, 0.3, 0.22, -shoulderAttachX, legHipY + 0.72, 0, armorMat, hitMats);
    addGeoPart(bodyGroup, sharedGeo.questDiamond, 0.22, 0.3, 0.22, shoulderAttachX, legHipY + 0.72, 0, armorMat, hitMats);
  } else if (type === 'demon_king' || type === 'demon') {
    addGeoPart(bodyGroup, sharedGeo.cylinder, torsoW * 0.34, 0.16, torsoW * 0.26, 0, legHipY + 0.14, 0.02, armorMat, hitMats);
    wingsGroup = new THREE.Group();
    wingsGroup.position.set(0, legHipY + 0.52, -0.16);
    const wingMat = makeMat(type === 'demon_king' ? 0x6b21a8 : 0x7f1d1d, {
      map: clothPbr.map,
      bumpMap: clothPbr.bumpMap,
      roughness: 0.5,
      emissive: type === 'demon_king' ? 0x4c1d95 : 0x450a0a,
      emissiveIntensity: 0.7,
    });
    const leftWingPivot = new THREE.Group();
    leftWingPivot.position.set(-0.18, 0, 0);
    addGeoPart(leftWingPivot, sharedGeo.beveledPlate, 0.85, 0.95, 0.06, -0.44, 0.14, -0.04, wingMat, hitMats, true, 0, 0.16, 0.18);
    addGeoPart(leftWingPivot, sharedGeo.cone, 0.06, 0.88, 0.06, -0.44, 0.48, -0.03, armorMat, hitMats, true, 0, 0, 1.25);
    const rightWingPivot = new THREE.Group();
    rightWingPivot.position.set(0.18, 0, 0);
    addGeoPart(rightWingPivot, sharedGeo.beveledPlate, 0.85, 0.95, 0.06, 0.44, 0.14, -0.04, wingMat, hitMats, true, 0, -0.16, -0.18);
    addGeoPart(rightWingPivot, sharedGeo.cone, 0.06, 0.88, 0.06, 0.44, 0.48, -0.03, armorMat, hitMats, true, 0, 0, -1.25);
    wingsGroup.add(leftWingPivot, rightWingPivot);
    bodyGroup.add(wingsGroup);
  } else if (type === 'dark_knight') {
    addGeoPart(bodyGroup, sharedGeo.rpgChest, torsoW * 1.1, 1.04, torsoW * 0.98, 0, legHipY + 0.34, 0.005, bodyMat, hitMats);
    addGeoPart(bodyGroup, sharedGeo.capeDrape, 0.85, 1.05, 0.85, 0, legHipY + 0.58, -0.15, armorMat, hitMats, true, 0.1, 0, 0);
  } else if (type === 'lich') {
    addGeoPart(bodyGroup, sharedGeo.cylinder, 0.44, 0.92, 0.38, 0, legHipY - 0.14, 0, bodyMat, hitMats);
    addGeoPart(bodyGroup, sharedGeo.questDiamond, 0.24, 0.32, 0.16, 0, legHipY + 0.42, 0.16, eyeCyan, hitMats, false);
  } else {
    addGeoPart(bodyGroup, sharedGeo.cylinder, torsoW * 0.34, 0.1, torsoW * 0.26, 0, legHipY + 0.14, 0, armorMat, hitMats);
  }

  // Proportional Sculpted Monster Head
  const headGroup = new THREE.Group();
  headGroup.rotation.order = 'YXZ';
  headGroup.position.set(0, legHipY + 0.7, 0);
  bodyGroup.add(headGroup);
  const headScale = type === 'goblin' || type === 'kobold' ? 1.08 : type === 'orc' || type === 'golem' ? 1.12 : 1.02;
  addGeoPart(headGroup, sharedGeo.ovalHead, headScale, headScale, headScale, 0, 0, 0, type === 'lich' ? darkMat : bodyMat, hitMats);
  const eMat =
    type === 'lich' || type === 'wraith'
      ? eyeCyan
      : type === 'demon_king' || type === 'warden' || type === 'demon'
      ? eyeGold
      : eyeRed;
  addGeoPart(headGroup, sharedGeo.eyeSphere, 0.65, 0.65, 0.5, -0.048 * headScale, 0.16 * headScale, 0.105 * headScale, eMat, hitMats);
  addGeoPart(headGroup, sharedGeo.eyeSphere, 0.65, 0.65, 0.5, 0.048 * headScale, 0.16 * headScale, 0.105 * headScale, eMat, hitMats);

  if (type === 'goblin') {
    addGeoPart(headGroup, sharedGeo.cone, 0.075, 0.18, 0.075, -0.14, 0.18, -0.01, bodyMat, hitMats, true, 0, 0, 1.1);
    addGeoPart(headGroup, sharedGeo.cone, 0.075, 0.18, 0.075, 0.14, 0.18, -0.01, bodyMat, hitMats, true, 0, 0, -1.1);
  } else if (type === 'kobold') {
    addGeoPart(headGroup, sharedGeo.capsuleTorso, 0.22, 0.14, 0.26, 0, 0.13, 0.14, bodyMat, hitMats, true, Math.PI / 2, 0, 0);
    addGeoPart(headGroup, sharedGeo.cylinder, 0.28, 0.09, 0.28, 0, 0.27, 0, armorMat, hitMats);
    addGeoPart(headGroup, sharedGeo.cylinder, 0.05, 0.14, 0.05, 0, 0.36, 0.03, makeMat(0xfef3c7, { roughness: 0.4 }), hitMats);
    addGeoPart(headGroup, sharedGeo.cone, 0.055, 0.09, 0.055, 0, 0.44, 0.03, eyeGold, hitMats, false);
  } else if (type === 'orc') {
    const tuskMat = makeMat(0xfefce8, { roughness: 0.3 });
    addGeoPart(headGroup, sharedGeo.cone, 0.038, 0.1, 0.038, -0.055, 0.09, 0.13, tuskMat, hitMats);
    addGeoPart(headGroup, sharedGeo.cone, 0.038, 0.1, 0.038, 0.055, 0.09, 0.13, tuskMat, hitMats);
    addGeoPart(headGroup, sharedGeo.cylinder, 0.32, 0.1, 0.32, 0, 0.26, 0, armorMat, hitMats);
  } else if (type === 'lizardman') {
    addGeoPart(headGroup, sharedGeo.capsuleTorso, 0.25, 0.18, 0.36, 0, 0.13, 0.14, bodyMat, hitMats, true, Math.PI / 2, 0, 0);
    addGeoPart(headGroup, sharedGeo.cone, 0.05, 0.18, 0.18, 0, 0.31, -0.03, armorMat, hitMats, true, -0.3, 0, 0);
  } else if (type === 'demon_king' || type === 'demon' || type === 'dark_knight' || isNamedElite) {
    const hMat = type === 'dark_knight' ? bodyMat : armorMat;
    addGeoPart(headGroup, sharedGeo.cone, 0.085, 0.32, 0.085, -0.11, 0.36, 0, hMat, hitMats, true, 0, 0, 0.32);
    addGeoPart(headGroup, sharedGeo.cone, 0.085, 0.32, 0.085, 0.11, 0.36, 0, hMat, hitMats, true, 0, 0, -0.32);
  } else if (type === 'necromancer' || type === 'wraith') {
    addGeoPart(headGroup, sharedGeo.cone, 0.38, 0.36, 0.38, 0, 0.27, -0.015, armorMat, hitMats);
  } else if (type === 'lich') {
    addGeoPart(headGroup, sharedGeo.cylinder, 0.3, 0.11, 0.3, 0, 0.27, 0, armorMat, hitMats);
    addGeoPart(headGroup, sharedGeo.cone, 0.05, 0.18, 0.05, -0.1, 0.38, 0, armorMat, hitMats, true, 0, 0, 0.22);
    addGeoPart(headGroup, sharedGeo.cone, 0.05, 0.18, 0.05, 0.1, 0.38, 0, armorMat, hitMats, true, 0, 0, -0.22);
    addGeoPart(headGroup, sharedGeo.questDiamond, 0.12, 0.18, 0.12, 0, 0.38, 0.13, eyeCyan, hitMats, false);
  } else if (type === 'warden') {
    addGeoPart(headGroup, sharedGeo.cylinder, 0.34, 0.18, 0.34, 0, 0.23, 0, armorMat, hitMats);
  }

  // Connected Shoulders & Articulated Monster Arms (Zero floating gaps)
  const armX = shoulderAttachX;
  const leftArm = new THREE.Group();
  leftArm.rotation.order = 'YXZ';
  leftArm.position.set(-armX, legHipY + 0.5, 0);
  addGeoPart(leftArm, sharedGeo.headSphere, 0.3 * mLimbScale, 0.3 * mLimbScale, 0.3 * mLimbScale, 0.015, 0, 0, bodyMat, hitMats);
  addGeoPart(leftArm, sharedGeo.rpgArmUpper, mLimbScale, 1.0, mLimbScale, 0, -0.16, 0, bodyMat, hitMats);
  addGeoPart(leftArm, sharedGeo.rpgArmLower, mLimbScale, 1.0, mLimbScale, 0, -0.32, 0, bodyMat, hitMats);
  addGeoPart(leftArm, sharedGeo.rpgStyledHand, mLimbScale * 0.96, mLimbScale * 0.96, mLimbScale * 1.12, 0, -0.63, 0.015, bodyMat, hitMats);
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.rotation.order = 'YXZ';
  rightArm.position.set(armX, legHipY + 0.5, 0);
  addGeoPart(rightArm, sharedGeo.headSphere, 0.3 * mLimbScale, 0.3 * mLimbScale, 0.3 * mLimbScale, -0.015, 0, 0, bodyMat, hitMats);
  addGeoPart(rightArm, sharedGeo.rpgArmUpper, mLimbScale, 1.0, mLimbScale, 0, -0.16, 0, bodyMat, hitMats);
  addGeoPart(rightArm, sharedGeo.rpgArmLower, mLimbScale, 1.0, mLimbScale, 0, -0.32, 0, bodyMat, hitMats);
  addGeoPart(rightArm, sharedGeo.rpgStyledHand, mLimbScale * 0.96, mLimbScale * 0.96, mLimbScale * 1.12, 0, -0.63, 0.015, bodyMat, hitMats);
  bodyGroup.add(rightArm);

  if (type === 'goblin' || type === 'kobold') {
    addGeoPart(rightArm, sharedGeo.cylinder, 0.075, 0.52, 0.075, 0, -0.62, 0.24, armorMat, hitMats, true, Math.PI / 2, 0, 0);
    if (type === 'kobold') {
      addGeoPart(rightArm, sharedGeo.cone, 0.06, 0.3, 0.06, 0, -0.62, 0.48, darkMat, hitMats, true, 0, 0, Math.PI / 2);
    }
  } else if (type === 'orc') {
    const axeSteel = makeMat(0xcbd5e1, { map: steelPbr.map, bumpMap: steelPbr.bumpMap, roughness: 0.24, metalness: 0.88 });
    addGeoPart(rightArm, sharedGeo.cylinder, 0.065, 0.85, 0.065, 0, -0.62, 0.34, darkMat, hitMats, true, Math.PI / 2, 0, 0);
    addGeoPart(rightArm, sharedGeo.beveledBlade, 0.78, 0.5, 1.05, 0, -0.62, 0.68, axeSteel, hitMats, true, Math.PI / 2, 0, Math.PI / 2);
  } else if (type === 'lizardman') {
    addGeoPart(rightArm, sharedGeo.cylinder, 0.05, 1.35, 0.05, 0, -0.32, 0.24, darkMat, hitMats, true, Math.PI * 0.42, 0, 0);
    addGeoPart(rightArm, sharedGeo.cone, 0.1, 0.28, 0.07, 0, 0.24, 0.68, armorMat, hitMats, true, Math.PI * 0.42, 0, 0);
  } else if (type === 'skeleton') {
    const rustySteel = makeMat(0x94a3b8, { map: steelPbr.map, roughness: 0.42, metalness: 0.76 });
    addGeoPart(rightArm, sharedGeo.beveledBlade, 0.78, 0.78, 0.78, 0, -0.62, 0.14, rustySteel, hitMats, true, Math.PI / 2, 0, 0);
    addGeoPart(leftArm, sharedGeo.cylinder, 0.36, 0.065, 0.36, -0.09, -0.58, 0.12, armorMat, hitMats, true, 0, 0, Math.PI / 2);
  } else if (type === 'archer') {
    const bowWood = makeMat(0x633f20, { map: woodPbr.map, bumpMap: woodPbr.bumpMap, roughness: 0.82 });
    addGeoPart(leftArm, sharedGeo.torusHalo, 0.44, 0.58, 0.35, 0, -0.62, 0.22, bowWood, hitMats, true, 0, Math.PI / 2, 0);
    addGeoPart(rightArm, sharedGeo.cylinder, 0.032, 0.58, 0.032, 0, -0.62, 0.26, armorMat, hitMats, true, Math.PI / 2, 0, 0);
  } else if (type === 'necromancer' || type === 'lich') {
    addGeoPart(rightArm, sharedGeo.cylinder, 0.068, 1.32, 0.068, 0, -0.22, 0.22, darkMat, hitMats);
    addGeoPart(
      rightArm,
      type === 'lich' ? sharedGeo.questDiamond : sharedGeo.headSphere,
      0.38,
      0.46,
      0.38,
      0,
      0.46,
      0.22,
      armorMat,
      hitMats
    );
  } else if (type === 'wraith') {
    addGeoPart(rightArm, sharedGeo.cylinder, 0.055, 1.4, 0.055, 0, -0.25, 0.22, darkMat, hitMats);
    addGeoPart(rightArm, sharedGeo.beveledBlade, 0.84, 0.78, 0.84, 0, 0.42, 0.22, armorMat, hitMats, false, Math.PI / 2, 0, Math.PI * 0.45);
  } else if (type === 'warden' || type === 'demon_king' || type === 'demon' || type === 'dark_knight') {
    const isFiery = type === 'demon_king' || type === 'demon';
    const blade = makeMat(isFiery ? 0xf97316 : 0xb4c0d0, {
      map: steelPbr.map,
      bumpMap: steelPbr.bumpMap,
      roughnessMap: steelPbr.roughnessMap,
      bumpScale: 0.03,
      roughness: 0.2,
      metalness: 0.9,
      emissive: isFiery ? 0xdc2626 : type === 'dark_knight' ? 0x7e22ce : 0x000000,
      emissiveIntensity: isFiery ? 1.2 : type === 'dark_knight' ? 0.65 : 0,
    });
    addGeoPart(rightArm, sharedGeo.beveledBlade, 1.32, 1.26, 1.18, 0, -0.62, 0.16, blade, hitMats, true, Math.PI / 2, 0, 0);
    if (type === 'dark_knight') {
      addGeoPart(leftArm, sharedGeo.towerShield, 1.08, 1.08, 1.08, -0.1, -0.52, 0.12, armorMat, hitMats, true, 0, Math.PI / 2, 0);
    }
  }

  return finishEnemyRig({ headGroup, leftLeg, rightLeg, leftArm, rightArm, tailGroup, wingsGroup }, scale);
}

/**
 * Stylized Organic Fantasy RPG NPC Builder (Zero cubic/square anatomy meshes).
 * Includes custom props: 3D blacksmith anvil next to armorer, floating open rune book for mages/sages.
 */
export function buildNpcRig(npc: NpcDefinition): ArticulatedActorRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  bodyGroup.rotation.order = 'YXZ';
  root.add(bodyGroup);
  const hitMats: THREE.MeshStandardMaterial[] = [];

  const roleColorMap: Record<NpcDefinition['role'], number> = {
    knight_master: 0xb91c1c,
    vanguard_master: 0x475569,
    mage_master: 0x2563eb,
    healer_master: 0x059669,
    exchange_broker: 0xd97706,
    guild_scout: 0x166534,
    guild_registrar: 0x047857,
    chronicle_sage: 0x4338ca,
    innkeeper: 0xc2410c,
    armorer: 0x991b1b,
    guard: 0x334155,
    villager: 0x7c2d12,
  };

  const hash = npc.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const skinPalette = ['#f5c79c', '#eac096', '#f2d3a8', '#e5b887'];
  const skinHex =
    npc.role === 'villager' ? skinPalette[hash % skinPalette.length] : '#f5c79c';
  const isArmoredNpc = npc.role === 'guard' || npc.role === 'armorer' || npc.role === 'knight_master' || npc.role === 'vanguard_master';
  const tunicPbr = getHeroSurfacePbr(isArmoredNpc ? 'plate' : 'cloth');
  const brassPbr = getHeroSurfacePbr('brass');
  const leatherPbr = getHeroSurfacePbr('leather');
  const steelPbr = getHeroSurfacePbr('steel');
  const woodPbr = getHeroSurfacePbr('wood');
  const clothPbr = getHeroSurfacePbr('cloth');

  const skinMat = makeMat(skinHex, { roughness: 0.54, metalness: 0.03 });
  const tunicColor = npc.clothColor ?? roleColorMap[npc.role];
  const tunicMat = makeMat(tunicColor, {
    map: tunicPbr.map,
    bumpMap: tunicPbr.bumpMap,
    roughnessMap: tunicPbr.roughnessMap,
    bumpScale: 0.035,
    roughness: isArmoredNpc ? 0.36 : 0.68,
    metalness: isArmoredNpc ? 0.62 : 0.12,
  });
  const trimMat = makeMat(0xfde68a, {
    map: brassPbr.map,
    bumpMap: brassPbr.bumpMap,
    roughnessMap: brassPbr.roughnessMap,
    bumpScale: 0.03,
    roughness: 0.26,
    metalness: 0.85,
  });
  const trousersMat = makeMat(0x3a2e25, {
    map: leatherPbr.map,
    bumpMap: leatherPbr.bumpMap,
    roughnessMap: leatherPbr.roughnessMap,
    bumpScale: 0.035,
    roughness: 0.8,
  });
  const bootMat = makeMat(0x231b15, {
    map: leatherPbr.map,
    bumpMap: leatherPbr.bumpMap,
    roughnessMap: leatherPbr.roughnessMap,
    bumpScale: 0.035,
    roughness: 0.78,
  });
  const hairMat = makeMat(
    npc.role === 'chronicle_sage' ? 0xdbeafe : npc.role === 'mage_master' ? 0x334155 : 0x3b2416,
    { map: clothPbr.map, roughness: 0.72 }
  );

  const bodyW = npc.role === 'armorer' || npc.role === 'vanguard_master' ? 1.14 : 0.98;
  const legSpread = npc.role === 'armorer' || npc.role === 'vanguard_master' ? 0.14 : 0.125;

  // Heroic 50% Proportional NPC Legs (hip y=1.10 -> knee y=0.58 -> boot sole flush at y=0.00)
  const leftLeg = new THREE.Group();
  leftLeg.rotation.order = 'YXZ';
  leftLeg.position.set(-legSpread, 1.1, 0);
  addGeoPart(leftLeg, sharedGeo.headSphere, 0.34, 0.34, 0.34, 0, 0, 0, trousersMat, hitMats);
  addGeoPart(leftLeg, sharedGeo.rpgThigh, 1.0, 1.0, 1.0, 0, 0, 0, trousersMat, hitMats);
  addGeoPart(leftLeg, sharedGeo.headSphere, 0.27, 0.27, 0.27, 0, -0.52, 0.006, trousersMat, hitMats);
  addGeoPart(leftLeg, sharedGeo.rpgShin, 1.0, 1.0, 1.0, 0, -0.52, 0, npc.role === 'guard' ? tunicMat : trousersMat, hitMats);
  addGeoPart(leftLeg, sharedGeo.cylinder, 0.135, 0.14, 0.135, 0, -0.94, 0, bootMat, hitMats);
  addGeoPart(leftLeg, sharedGeo.rpgHand, 0.88, 0.56, 1.48, 0, -1.054, 0.04, bootMat, hitMats);
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.rotation.order = 'YXZ';
  rightLeg.position.set(legSpread, 1.1, 0);
  addGeoPart(rightLeg, sharedGeo.headSphere, 0.34, 0.34, 0.34, 0, 0, 0, trousersMat, hitMats);
  addGeoPart(rightLeg, sharedGeo.rpgThigh, 1.0, 1.0, 1.0, 0, 0, 0, trousersMat, hitMats);
  addGeoPart(rightLeg, sharedGeo.headSphere, 0.27, 0.27, 0.27, 0, -0.52, 0.006, trousersMat, hitMats);
  addGeoPart(rightLeg, sharedGeo.rpgShin, 1.0, 1.0, 1.0, 0, -0.52, 0, npc.role === 'guard' ? tunicMat : trousersMat, hitMats);
  addGeoPart(rightLeg, sharedGeo.cylinder, 0.135, 0.14, 0.135, 0, -0.94, 0, bootMat, hitMats);
  addGeoPart(rightLeg, sharedGeo.rpgHand, 0.88, 0.56, 1.48, 0, -1.054, 0.04, bootMat, hitMats);
  bodyGroup.add(rightLeg);

  // Anatomical RPG Torso + Pelvis + Pectoral Contour + Belt + Neck
  addGeoPart(bodyGroup, sharedGeo.rpgPelvis, bodyW, 1.0, 0.98, 0, 1.13, 0, trousersMat, hitMats);
  addGeoPart(bodyGroup, sharedGeo.rpgChest, bodyW, 1.0, 0.98, 0, 1.44, 0, tunicMat, hitMats);
  addGeoPart(bodyGroup, sharedGeo.headSphere, 0.42 * bodyW, 0.38, 0.3, -0.068 * bodyW, 1.53, 0.072, tunicMat, hitMats, true, 0, -0.15, 0.08);
  addGeoPart(bodyGroup, sharedGeo.headSphere, 0.42 * bodyW, 0.38, 0.3, 0.068 * bodyW, 1.53, 0.072, tunicMat, hitMats, true, 0, 0.15, -0.08);
  addGeoPart(bodyGroup, sharedGeo.cylinder, 0.29 * bodyW, 0.07, 0.21, 0, 1.22, 0, trimMat, hitMats);
  addGeoPart(bodyGroup, sharedGeo.cylinder, 0.115, 0.14, 0.115, 0, 1.76, 0, skinMat, hitMats);

  if (npc.role === 'villager' || npc.role === 'armorer' || npc.role === 'innkeeper') {
    const apronMat = makeMat(npc.role === 'armorer' ? 0x5c3c20 : 0xe5e0d5, {
      map: npc.role === 'armorer' ? leatherPbr.map : clothPbr.map,
      bumpMap: npc.role === 'armorer' ? leatherPbr.bumpMap : clothPbr.bumpMap,
      roughness: 0.82,
    });
    addGeoPart(bodyGroup, sharedGeo.beveledPlate, 0.28 * bodyW, 0.52, 0.04, 0, 1.02, 0.13, apronMat, hitMats);
  } else if (npc.role === 'mage_master' || npc.role === 'healer_master' || npc.role === 'chronicle_sage') {
    addGeoPart(bodyGroup, sharedGeo.cylinder, 0.4, 0.74, 0.32, 0, 0.85, 0, tunicMat, hitMats);
    addGeoPart(bodyGroup, sharedGeo.cylinder, 0.43, 0.05, 0.35, 0, 0.49, 0, trimMat, hitMats);
  } else if (npc.role === 'guild_registrar') {
    // Master-rank flowing royal mantle/cape, gilded shoulder clasps, tailored coat tails & chest Guild insignia
    const capeColor = tunicColor === 0x991b1b ? 0x7f1d1d : 0x064e3b;
    const capeMat = makeMat(capeColor, {
      map: clothPbr.map,
      bumpMap: clothPbr.bumpMap,
      roughness: 0.58,
      metalness: 0.14,
      side: THREE.DoubleSide,
    });
    const goldBadgeMat = makeMat(0xfbbf24, {
      map: brassPbr.map,
      bumpMap: brassPbr.bumpMap,
      roughness: 0.18,
      metalness: 0.94,
      emissive: 0x78350f,
      emissiveIntensity: 0.28,
    });
    const emblemGemMat = makeMat(0x34d399, {
      emissive: 0x10b981,
      emissiveIntensity: 1.4,
      roughness: 0.15,
    });
    // Flowing Master Cape + collar + golden shoulder clasps
    addGeoPart(bodyGroup, sharedGeo.capeDrape, 1.16, 1.24, 1.15, 0, 1.66, -0.14, capeMat, hitMats, true, 0.15, 0, 0);
    addGeoPart(bodyGroup, sharedGeo.cylinder, 0.34, 0.09, 0.28, 0, 1.68, -0.02, trimMat, hitMats);
    addGeoPart(bodyGroup, sharedGeo.headSphere, 0.44, 0.32, 0.44, -0.24, 1.66, 0.0, goldBadgeMat, hitMats);
    addGeoPart(bodyGroup, sharedGeo.headSphere, 0.44, 0.32, 0.44, 0.24, 1.66, 0.0, goldBadgeMat, hitMats);
    // Tailored Guild Master coat tails + gold sash hem
    addGeoPart(bodyGroup, sharedGeo.beveledPlate, 0.3, 0.56, 0.045, -0.09, 0.92, -0.08, tunicMat, hitMats);
    addGeoPart(bodyGroup, sharedGeo.beveledPlate, 0.3, 0.56, 0.045, 0.09, 0.92, -0.08, tunicMat, hitMats);
    addGeoPart(bodyGroup, sharedGeo.beveledPlate, 0.22, 0.46, 0.035, 0, 0.96, 0.125, capeMat, hitMats);
    addGeoPart(bodyGroup, sharedGeo.beveledPlate, 0.23, 0.05, 0.04, 0, 0.74, 0.128, goldBadgeMat, hitMats);
    // Golden Chest Insignia (Guild shield crest + crossed miniature swords + emerald gem)
    addGeoPart(bodyGroup, sharedGeo.kiteShield, 0.34, 0.34, 0.46, 0, 1.48, 0.135, goldBadgeMat, hitMats);
    addGeoPart(bodyGroup, sharedGeo.beveledBlade, 0.2, 0.2, 0.2, -0.04, 1.46, 0.148, goldBadgeMat, hitMats, false, 0, 0, -0.58);
    addGeoPart(bodyGroup, sharedGeo.beveledBlade, 0.2, 0.2, 0.2, 0.04, 1.46, 0.148, goldBadgeMat, hitMats, false, 0, 0, 0.58);
    addGeoPart(bodyGroup, sharedGeo.questDiamond, 0.16, 0.22, 0.16, 0, 1.49, 0.16, emblemGemMat, hitMats, false);
  }

  // Proportional Sculpted Oval RPG Head + Flowing Hair + Role Headgear
  const headGroup = new THREE.Group();
  headGroup.rotation.order = 'YXZ';
  headGroup.position.set(0, 1.81, 0);
  bodyGroup.add(headGroup);
  const faceVariant: OrganicCharacterFaceVariant =
    npc.role === 'knight_master'
      ? 'knight'
      : npc.role === 'vanguard_master'
      ? 'vanguard'
      : npc.role === 'mage_master' || npc.role === 'chronicle_sage'
      ? 'mage'
      : npc.role === 'healer_master'
      ? 'healer'
      : npc.role === 'exchange_broker' || npc.role === 'innkeeper' || npc.role === 'armorer' || npc.role === 'guild_registrar'
      ? 'merchant'
      : npc.role === 'guard'
      ? 'guard'
      : 'villager';
  addSculptedRpgHead(headGroup, faceVariant, skinHex, skinMat, hitMats);
  addGeoPart(headGroup, sharedGeo.headSphere, 0.48, 0.54, 0.52, 0, 0.195, -0.015, hairMat, hitMats);
  addGeoPart(headGroup, sharedGeo.hairLock, 0.58, 0.54, 0.58, -0.06, 0.19, 0.082, hairMat, hitMats, true, 0.14, -0.22, 0.28);
  addGeoPart(headGroup, sharedGeo.hairLock, 0.58, 0.54, 0.58, 0.06, 0.19, 0.082, hairMat, hitMats, true, 0.14, 0.22, -0.28);

  if (npc.role === 'guard' || npc.role === 'knight_master' || npc.role === 'vanguard_master') {
    addGeoPart(headGroup, sharedGeo.headSphere, 0.54, 0.64, 0.58, 0, 0.17, 0, trimMat, hitMats);
    if (npc.role === 'guard') {
      addGeoPart(headGroup, sharedGeo.cone, 0.075, 0.2, 0.2, 0, 0.35, -0.015, tunicMat, hitMats);
    }
  } else if (npc.role === 'mage_master' || npc.role === 'chronicle_sage') {
    addGeoPart(headGroup, sharedGeo.cylinder, 0.54, 0.035, 0.54, 0, 0.26, 0, tunicMat, hitMats);
    addGeoPart(headGroup, sharedGeo.cone, 0.3, 0.4, 0.3, 0, 0.47, -0.02, tunicMat, hitMats, true, -0.1, 0, 0);
  } else if (npc.role === 'guild_registrar') {
    // Master-rank Guild Beret + golden circlet band + feathered plume
    addGeoPart(headGroup, sharedGeo.cylinder, 0.48, 0.055, 0.48, 0, 0.24, 0, trimMat, hitMats);
    addGeoPart(headGroup, sharedGeo.headSphere, 0.58, 0.34, 0.58, 0, 0.3, -0.01, tunicMat, hitMats);
    addGeoPart(headGroup, sharedGeo.hairLock, 0.65, 0.9, 0.65, 0.14, 0.36, -0.02, trimMat, hitMats, false, -0.35, 0, -0.45);
  } else if (npc.role === 'villager') {
    const hatKind = hash % 3;
    const hatMat = makeMat(0x5c3c20, { map: leatherPbr.map, bumpMap: leatherPbr.bumpMap, roughness: 0.84 });
    if (hatKind === 0) {
      addGeoPart(headGroup, sharedGeo.cylinder, 0.48, 0.035, 0.48, 0, 0.265, 0, hatMat, hitMats);
      addGeoPart(headGroup, sharedGeo.cylinder, 0.28, 0.11, 0.28, 0, 0.32, 0, hatMat, hitMats);
    } else if (hatKind === 1) {
      addGeoPart(headGroup, sharedGeo.headSphere, 0.52, 0.34, 0.54, 0, 0.245, -0.015, tunicMat, hitMats);
    }
  }

  // Connected Shoulders & Articulated Organic Arms
  const armX = 0.205 * bodyW + 0.048;
  const leftArm = new THREE.Group();
  leftArm.rotation.order = 'YXZ';
  leftArm.position.set(-armX, 1.61, 0);
  addGeoPart(leftArm, sharedGeo.headSphere, 0.28, 0.28, 0.28, 0.015, 0, 0, tunicMat, hitMats);
  addGeoPart(leftArm, sharedGeo.rpgArmUpper, 1.0, 1.0, 1.0, 0, -0.16, 0, tunicMat, hitMats);
  addGeoPart(leftArm, sharedGeo.headSphere, 0.21, 0.21, 0.21, 0, -0.32, 0, skinMat, hitMats);
  addGeoPart(leftArm, sharedGeo.rpgArmLower, 1.0, 1.0, 1.0, 0, -0.32, 0, skinMat, hitMats);
  addGeoPart(leftArm, sharedGeo.rpgStyledHand, 0.92, 0.92, 1.12, 0, -0.65, 0.012, skinMat, hitMats);
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.rotation.order = 'YXZ';
  rightArm.position.set(armX, 1.61, 0);
  addGeoPart(rightArm, sharedGeo.headSphere, 0.28, 0.28, 0.28, -0.015, 0, 0, tunicMat, hitMats);
  addGeoPart(rightArm, sharedGeo.rpgArmUpper, 1.0, 1.0, 1.0, 0, -0.16, 0, tunicMat, hitMats);
  addGeoPart(rightArm, sharedGeo.headSphere, 0.21, 0.21, 0.21, 0, -0.32, 0, skinMat, hitMats);
  addGeoPart(rightArm, sharedGeo.rpgArmLower, 1.0, 1.0, 1.0, 0, -0.32, 0, skinMat, hitMats);
  addGeoPart(rightArm, sharedGeo.rpgStyledHand, 0.92, 0.92, 1.12, 0, -0.65, 0.012, skinMat, hitMats);
  bodyGroup.add(rightArm);

  const steelMat = makeMat(0xcbd5e1, {
    map: steelPbr.map,
    bumpMap: steelPbr.bumpMap,
    roughnessMap: steelPbr.roughnessMap,
    roughness: 0.22,
    metalness: 0.9,
  });
  const shaftMat = makeMat(0x5c3c20, { map: woodPbr.map, bumpMap: woodPbr.bumpMap, roughness: 0.84 });

  if (npc.role === 'guard') {
    addGeoPart(leftArm, sharedGeo.kiteShield, 1.1, 1.1, 1.1, -0.1, -0.52, 0.08, steelMat, hitMats, true, 0, Math.PI / 2, 0);
    addGeoPart(rightArm, sharedGeo.cylinder, 0.06, 1.95, 0.06, 0.03, -0.1, 0.18, shaftMat, hitMats);
    addGeoPart(rightArm, sharedGeo.cone, 0.15, 0.38, 0.07, 0.03, 0.92, 0.18, steelMat, hitMats);
  } else if (npc.role === 'knight_master') {
    addGeoPart(rightArm, sharedGeo.beveledBlade, 1.0, 1.0, 1.0, 0, -0.64, 0.1, steelMat, hitMats, true, Math.PI / 2, 0, 0);
  } else if (npc.role === 'vanguard_master') {
    addGeoPart(leftArm, sharedGeo.towerShield, 1.1, 1.1, 1.1, -0.1, -0.52, 0.1, steelMat, hitMats, true, 0, Math.PI / 2, 0);
    addGeoPart(rightArm, sharedGeo.cylinder, 0.06, 0.7, 0.06, 0, -0.62, 0.26, shaftMat, hitMats, true, Math.PI / 2, 0, 0);
    addGeoPart(rightArm, sharedGeo.cylinder, 0.24, 0.38, 0.24, 0, -0.62, 0.58, steelMat, hitMats, true, 0, 0, Math.PI / 2);
  } else if (npc.role === 'mage_master' || npc.role === 'healer_master') {
    const orbColor = npc.role === 'mage_master' ? 0x38bdf8 : 0x34d399;
    const rodOrbMat = makeMat(orbColor, { emissive: orbColor, emissiveIntensity: 1.35, roughness: 0.2 });
    addGeoPart(leftArm, sharedGeo.twistedStaff, 0.8, 0.9, 0.8, -0.01, -0.12, 0.16, shaftMat, hitMats);
    addGeoPart(leftArm, sharedGeo.questDiamond, 0.48, 0.64, 0.48, -0.01, 0.52, 0.16, rodOrbMat, hitMats, false);
  } else if (npc.role === 'guild_registrar') {
    // Ceremonial Guild Master gold-capped scepter + floating overhead Guild/Quests crest icon
    const guildOrbMat = makeMat(0xfbbf24, { emissive: 0xf59e0b, emissiveIntensity: 1.35, roughness: 0.2 });
    addGeoPart(leftArm, sharedGeo.cylinder, 0.06, 1.42, 0.06, -0.01, -0.14, 0.14, shaftMat, hitMats);
    addGeoPart(leftArm, sharedGeo.questDiamond, 0.38, 0.52, 0.38, -0.01, 0.64, 0.14, guildOrbMat, hitMats, false);
    const guildIconSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGuildFloatingIconTexture(),
        transparent: true,
        depthWrite: false,
      })
    );
    guildIconSprite.scale.set(0.86, 0.86, 1);
    guildIconSprite.position.set(0, 3.06, 0);
    guildIconSprite.userData.isGuildFloatingIcon = true;
    root.add(guildIconSprite);
  } else if (npc.role === 'armorer') {
    addGeoPart(rightArm, sharedGeo.cylinder, 0.06, 0.46, 0.06, 0, -0.64, 0.18, shaftMat, hitMats, true, Math.PI / 2, 0, 0);
    addGeoPart(rightArm, sharedGeo.cylinder, 0.21, 0.3, 0.21, 0, -0.64, 0.38, steelMat, hitMats, true, 0, 0, Math.PI / 2);

    const anvilGroup = new THREE.Group();
    anvilGroup.position.set(1.02, 0, 0.36);
    const anvilMat = makeMat(0x272b36, {
      map: steelPbr.map,
      bumpMap: steelPbr.bumpMap,
      roughnessMap: steelPbr.roughnessMap,
      roughness: 0.36,
      metalness: 0.88,
    });
    addGeoPart(anvilGroup, sharedGeo.cylinder, 0.68, 0.52, 0.68, 0, 0.26, 0, shaftMat, hitMats);
    addGeoPart(anvilGroup, sharedGeo.beveledPlate, 0.56, 0.12, 0.42, 0, 0.56, 0, anvilMat, hitMats);
    addGeoPart(anvilGroup, sharedGeo.beveledPlate, 0.32, 0.18, 0.26, 0, 0.68, 0, anvilMat, hitMats);
    addGeoPart(anvilGroup, sharedGeo.beveledPlate, 0.66, 0.16, 0.34, 0, 0.82, 0, anvilMat, hitMats);
    addGeoPart(anvilGroup, sharedGeo.cone, 0.2, 0.36, 0.22, 0.44, 0.82, 0, anvilMat, hitMats, true, 0, 0, -Math.PI / 2);
    root.add(anvilGroup);
  } else if (npc.role === 'innkeeper') {
    const lanternMat = makeMat(0xfbbf24, { emissive: 0xf59e0b, emissiveIntensity: 1.4, roughness: 0.2 });
    addGeoPart(leftArm, sharedGeo.cylinder, 0.18, 0.24, 0.18, 0, -0.66, 0.14, lanternMat, hitMats, false);
  }

  // Floating Open Rune Book (Beveled Covers & Pages) for Mage Master, Chronicle Sage & Guild Registrar
  if (npc.role === 'mage_master' || npc.role === 'chronicle_sage' || npc.role === 'guild_registrar') {
    const bookGroup = new THREE.Group();
    bookGroup.userData.floatingBook = true;
    bookGroup.position.set(0.68, 1.54, 0.32);
    const coverMat = makeMat(npc.role === 'guild_registrar' ? 0x047857 : 0x4338ca, {
      map: leatherPbr.map,
      bumpMap: leatherPbr.bumpMap,
      roughness: 0.45,
    });
    const pageMat = makeMat(0xfef3c7, {
      emissive: npc.role === 'guild_registrar' ? 0x34d399 : 0x38bdf8,
      emissiveIntensity: 0.72,
      roughness: 0.32,
    });
    const spine = addGeoPart(bookGroup, sharedGeo.cylinder, 0.06, 0.34, 0.06, 0, 0, 0, trimMat, hitMats, true, Math.PI / 2 + 0.25, 0, 0);
    void spine;
    addGeoPart(bookGroup, sharedGeo.beveledPlate, 0.24, 0.03, 0.32, -0.12, 0.03, 0, coverMat, hitMats, true, 0.25, 0, -0.22);
    addGeoPart(bookGroup, sharedGeo.beveledPlate, 0.24, 0.03, 0.32, 0.12, 0.03, 0, coverMat, hitMats, true, 0.25, 0, 0.22);
    addGeoPart(bookGroup, sharedGeo.beveledPlate, 0.21, 0.025, 0.28, -0.11, 0.05, 0, pageMat, hitMats, false, 0.25, 0, -0.22);
    addGeoPart(bookGroup, sharedGeo.beveledPlate, 0.21, 0.025, 0.28, 0.11, 0.05, 0, pageMat, hitMats, false, 0.25, 0, 0.22);
    addGeoPart(bookGroup, sharedGeo.questDiamond, 0.12, 0.16, 0.12, 0, 0.22, 0, pageMat, hitMats, false);
    root.add(bookGroup);
  }

  const questBadge = new THREE.Mesh(
    sharedGeo.questDiamond,
    makeMat(0xfbbf24, {
      emissive: 0xf59e0b,
      emissiveIntensity: 1.3,
      roughness: 0.2,
      metalness: 0.6,
    })
  );
  questBadge.position.set(0, 2.58, 0);
  questBadge.visible = false;
  root.add(questBadge);

  const talkRing = new THREE.Mesh(
    sharedGeo.ringGround,
    new THREE.MeshBasicMaterial({
      color: npc.role === 'villager' || npc.role === 'guard' ? 0xfbbf24 : 0x34d399,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    })
  );
  talkRing.rotation.x = -Math.PI / 2;
  talkRing.position.y = 0.04;
  talkRing.visible = false;
  root.add(talkRing);

  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = false;
    }
  });

  const baseEmissives = hitMats.map((m) => m.emissive.clone());

  return {
    root,
    bodyGroup,
    headGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    hitMaterials: hitMats,
    baseEmissives,
    questBadge,
    talkRing,
  };
}

/**
 * Flickering wrought-iron dungeon wall torch prop for dungeon corridors & boss chambers.
 */
export function buildDungeonTorchMesh(tx: number, ty: number, offsetX = 0, offsetZ = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(
    (tx + 0.5) * SIM_TILE_WORLD_UNITS + offsetX,
    0,
    (ty + 0.5) * SIM_TILE_WORLD_UNITS + offsetZ
  );

  const steelPbr = getHeroSurfacePbr('steel');
  const woodPbr = getHeroSurfacePbr('wood');
  const ironMat = makeMat(0x2d333d, {
    map: steelPbr.map,
    bumpMap: steelPbr.bumpMap,
    roughness: 0.42,
    metalness: 0.85,
  });
  const woodMat = makeMat(0x523219, {
    map: woodPbr.map,
    bumpMap: woodPbr.bumpMap,
    roughness: 0.85,
  });
  const flameOuterMat = makeMat(0xf97316, {
    emissive: 0xff5a1f,
    emissiveIntensity: 2.2,
    transparent: true,
    opacity: 0.88,
    roughness: 0.15,
  });
  const flameCoreMat = makeMat(0xfef08a, {
    emissive: 0xfde047,
    emissiveIntensity: 2.6,
    roughness: 0.1,
  });

  // Iron stand/bracket + torch handle + sconce bowl + dual flame cones
  addGeoPart(g, sharedGeo.cylinder, 0.26, 0.08, 0.26, 0, 0.04, 0, ironMat);
  addGeoPart(g, sharedGeo.cylinder, 0.1, 1.55, 0.1, 0, 0.8, 0, woodMat);
  addGeoPart(g, sharedGeo.cylinder, 0.28, 0.18, 0.28, 0, 1.56, 0, ironMat);
  const outerFlame = addGeoPart(g, sharedGeo.cone, 0.28, 0.48, 0.28, 0, 1.84, 0, flameOuterMat, undefined, false);
  outerFlame.userData.isTorchFlame = true;
  const innerFlame = addGeoPart(g, sharedGeo.cone, 0.15, 0.3, 0.15, 0, 1.78, 0, flameCoreMat, undefined, false);
  innerFlame.userData.isTorchFlame = true;

  return g;
}

export function buildBuildingMesh(b: WorldBuilding): THREE.Group {
  const group = new THREE.Group();
  const w = b.w * SIM_TILE_WORLD_UNITS; // 22
  const d = b.h * SIM_TILE_WORLD_UNITS; // 16
  const cx = (b.tx + b.w / 2) * SIM_TILE_WORLD_UNITS;
  const cz = (b.ty + b.h / 2) * SIM_TILE_WORLD_UNITS;
  group.position.set(cx, 0, cz);

  const stoneMat = getCachedMaterial('bld_stone', () => {
    const stonePbr = getTerrainPbrTextures('wall');
    return makeMat(0x9aa3b2, {
      map: stonePbr.map,
      bumpMap: stonePbr.bumpMap,
      roughnessMap: stonePbr.roughnessMap,
      bumpScale: 0.055,
      roughness: 0.84,
      metalness: 0.12,
    });
  });
  const floorMat = getCachedMaterial('bld_floor', () => {
    const floorPbr = getTerrainPbrTextures('bridge');
    return makeMat(0xb88b62, {
      map: floorPbr.map,
      bumpMap: floorPbr.bumpMap,
      roughnessMap: floorPbr.roughnessMap,
      bumpScale: 0.035,
      roughness: 0.8,
    });
  });
  const wallMat = getCachedMaterial(`bld_wall_${b.wallColor}`, () => {
    const wallPbr = getBuildingWallPbr(b.wallColor);
    return makeMat(0xffffff, {
      map: wallPbr.map,
      bumpMap: wallPbr.bumpMap,
      roughnessMap: wallPbr.roughnessMap,
      bumpScale: 0.045,
      roughness: 0.84,
      metalness: 0.05,
    });
  });
  const roofMat = getCachedMaterial(`bld_roof_${b.roofColor}_${b.roofTrim}`, () => {
    const roofPbr = getRoofShinglePbr(b.roofColor, b.roofTrim);
    return makeMat(0xffffff, {
      map: roofPbr.map,
      bumpMap: roofPbr.bumpMap,
      roughnessMap: roofPbr.roughnessMap,
      bumpScale: 0.06,
      roughness: 0.72,
      metalness: 0.15,
    });
  });
  const trimMat = getCachedMaterial('bld_trim', () => {
    const platePbr = getHeroSurfacePbr('plate');
    return makeMat(0x4a3525, {
      map: platePbr.map,
      bumpMap: platePbr.bumpMap,
      roughness: 0.56,
      metalness: 0.45,
    });
  });
  const woodMat = getCachedMaterial('bld_wood', () => {
    const woodPbr = getHeroSurfacePbr('wood');
    return makeMat(0x7c4d2b, {
      map: woodPbr.map,
      bumpMap: woodPbr.bumpMap,
      roughness: 0.82,
    });
  });
  const darkWoodMat = getCachedMaterial('bld_darkWood', () => {
    const woodPbr = getHeroSurfacePbr('wood');
    return makeMat(0x4a2e1a, {
      map: woodPbr.map,
      bumpMap: woodPbr.bumpMap,
      roughness: 0.84,
    });
  });
  const brassMat = getCachedMaterial('bld_brass', () => {
    const brassPbr = getHeroSurfacePbr('brass');
    return makeMat(0xf59e0b, {
      map: brassPbr.map,
      bumpMap: brassPbr.bumpMap,
      roughnessMap: brassPbr.roughnessMap,
      roughness: 0.24,
      metalness: 0.9,
    });
  });
  const brickMat = getCachedMaterial('bld_brick', () => {
    const stonePbr = getTerrainPbrTextures('wall');
    return makeMat(0x7c4334, {
      map: stonePbr.map,
      roughness: 0.86,
      bumpMap: stonePbr.bumpMap,
      bumpScale: 0.045,
    });
  });
  const winMat = getCachedMaterial('bld_win', () =>
    makeMat(0xffffff, {
      map: getPixelWindowTexture(),
      emissive: 0xf59e0b,
      emissiveIntensity: 0.92,
      roughness: 0.18,
      metalness: 0.12,
    })
  );
  const lanternGlowMat = getCachedMaterial('bld_lanternGlow', () =>
    makeMat(0xfef08a, {
      emissive: 0xfbbf24,
      emissiveIntensity: 2.25,
      roughness: 0.14,
    })
  );

  // Walkable stone threshold + warm timber interior floor (no shadow cast)
  addPart(group, w + 0.15, 0.06, d + 0.15, 0, 0.02, 0, stoneMat, undefined, false);
  addPart(group, w - 1.6, 0.06, d - 1.6, 0, 0.04, 0, floorMat, undefined, false);

  // Hollow perimeter walls so players can physically walk inside & meet NPCs
  const wallH = 3.55;
  const wallT = 0.85;
  const wallY = wallH / 2 + 0.05;
  const halfX = (w - wallT) / 2;
  const halfZ = (d - wallT) / 2;

  const isSouthDoor = b.doorSide !== 'north';
  const doorZSign = isSouthDoor ? 1 : -1;
  const frontZ = doorZSign * halfZ;
  const backZ = -doorZSign * halfZ;

  // Back & Left & Right solid walls
  addPart(group, w, wallH, wallT, 0, wallY, backZ, wallMat);
  addPart(group, wallT, wallH, d - wallT * 2, -halfX, wallY, 0, wallMat);
  addPart(group, wallT, wallH, d - wallT * 2, halfX, wallY, 0, wallMat);

  // Front wall split cleanly around wide 3-tile entrance doorway (doorGap = 6.2)
  const doorOffsetX = (b.doorTx + 0.5) * SIM_TILE_WORLD_UNITS - cx;
  const doorGap = 6.2;
  const doorLeftEdge = doorOffsetX - doorGap / 2;
  const doorRightEdge = doorOffsetX + doorGap / 2;
  const wallMinX = -w / 2;
  const wallMaxX = w / 2;
  const leftSegW = Math.max(1.2, doorLeftEdge - wallMinX);
  const rightSegW = Math.max(1.2, wallMaxX - doorRightEdge);

  addPart(group, leftSegW, wallH, wallT, wallMinX + leftSegW / 2, wallY, frontZ, wallMat);
  addPart(group, rightSegW, wallH, wallT, wallMaxX - rightSegW / 2, wallY, frontZ, wallMat);
  // Lintel header above doorway
  addPart(group, doorGap + 0.4, 0.68, wallT + 0.08, doorOffsetX, wallH - 0.28, frontZ, darkWoodMat, undefined, false);

  // Corner stone pilasters
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addPart(group, 0.96, wallH + 0.08, 0.96, sx * halfX, wallY, sz * halfZ, stoneMat, undefined, false);
    }
  }

  // Interior Ceiling Planks + Exposed Timber Beams + Overhanging Eave Fascia (above y = 3.62)
  addPart(group, w - 0.4, 0.14, d - 0.4, 0, 3.68, 0, darkWoodMat, undefined, false);
  for (const bx of [-w * 0.28, 0, w * 0.28]) {
    addPart(group, 0.34, 0.24, d - 1.2, bx, 3.52, 0, woodMat, undefined, false);
  }
  addPart(group, w + 0.78, 0.22, d + 0.78, 0, 3.82, 0, darkWoodMat, undefined, false);
  addPart(group, w + 0.48, 0.14, d + 0.48, 0, 3.96, 0, trimMat, undefined, false);

  if (b.kind === 'guild_hall') {
    // Distinctive Adventurers Guild Hall: Techo a Dos Aguas (Pitched Gable Roof in Blue/Red Shingles),
    // Timber & Stone Columns, Crossed Swords + Shield Entrance Emblem, Lanterns, Exterior Notice Board & Reception Counter
    const roofPeakH = 3.25;
    const roofBaseY = 3.96;
    const halfSpanX = w * 0.54;
    const slopeLen = Math.hypot(halfSpanX, roofPeakH);
    const slopeAngle = Math.atan2(roofPeakH, halfSpanX);
    const roofDepth = d + 1.55;

    // Triangular front/back pediment gable walls under pitched roof
    addGeoPart(group, sharedGeo.gablePediment, w + 0.18, roofPeakH - 0.08, d - 0.18, 0, roofBaseY, 0, wallMat);
    // Left & right pitched shingle roof planes meeting seamlessly at the ridge
    const leftSlope = addPart(
      group,
      slopeLen,
      0.24,
      roofDepth,
      -halfSpanX * 0.5,
      roofBaseY + roofPeakH * 0.5,
      0,
      roofMat
    );
    leftSlope.rotation.z = slopeAngle;
    const rightSlope = addPart(
      group,
      slopeLen,
      0.24,
      roofDepth,
      halfSpanX * 0.5,
      roofBaseY + roofPeakH * 0.5,
      0,
      roofMat
    );
    rightSlope.rotation.z = -slopeAngle;

    // Central Ridge Beam & Brass Finials
    addPart(group, 0.42, 0.34, roofDepth + 0.35, 0, roofBaseY + roofPeakH + 0.06, 0, darkWoodMat, undefined, false);
    addPart(group, 0.3, 0.18, roofDepth + 0.45, 0, roofBaseY + roofPeakH + 0.26, 0, brassMat, undefined, false);
    for (const fz of [-roofDepth * 0.48, roofDepth * 0.48]) {
      addGeoPart(group, sharedGeo.cone, 0.28, 0.72, 0.28, 0, roofBaseY + roofPeakH + 0.52, fz, brassMat, undefined, false);
    }

    // Timber gable bargeboards on front & back pediments
    for (const gz of [d * 0.5 + 0.08, -d * 0.5 - 0.08]) {
      const bLeft = addPart(group, slopeLen + 0.25, 0.28, 0.26, -halfSpanX * 0.5, roofBaseY + roofPeakH * 0.5, gz, darkWoodMat, undefined, false);
      bLeft.rotation.z = slopeAngle;
      const bRight = addPart(group, slopeLen + 0.25, 0.28, 0.26, halfSpanX * 0.5, roofBaseY + roofPeakH * 0.5, gz, darkWoodMat, undefined, false);
      bRight.rotation.z = -slopeAngle;
    }

    // Stone & Timber Facade Columns flanking the front gallery
    for (const colX of [-w * 0.42, -w * 0.22, w * 0.22, w * 0.42]) {
      const colZ = frontZ + doorZSign * (wallT * 0.5 + 0.55);
      addPart(group, 0.86, 0.58, 0.86, colX, 0.3, colZ, stoneMat, undefined, false);
      addGeoPart(group, sharedGeo.cylinder, 0.46, 3.25, 0.46, colX, 2.22, colZ, darkWoodMat, undefined, false);
      addGeoPart(group, sharedGeo.cylinder, 0.56, 0.16, 0.56, colX, 3.75, colZ, stoneMat, undefined, false);
    }
  } else {
    // Standard hipped 4-sided roof + brick chimney for Inn, Market, Blacksmith & Sanctum
    const roofMax = Math.max(w, d);
    const roofPyramid = new THREE.Mesh(sharedGeo.roofPyramid4, roofMat);
    roofPyramid.rotation.y = Math.PI / 4;
    roofPyramid.scale.set(w * 1.04, 2.05, d * 1.04);
    roofPyramid.position.set(0, 4.98, 0);
    roofPyramid.castShadow = true;
    roofPyramid.receiveShadow = true;
    group.add(roofPyramid);
    addPart(group, Math.max(0.55, roofMax * 0.18), 0.18, 0.28, 0, 6.02, 0, brassMat, undefined, false);

    // Brick chimney stack + stone cap
    addPart(group, 0.72, 2.3, 0.72, w * 0.28, 4.88, -doorZSign * d * 0.18, brickMat);
    addPart(group, 0.88, 0.16, 0.88, w * 0.28, 6.06, -doorZSign * d * 0.18, stoneMat, undefined, false);
  }

  // Entrance Porch Arch, Stone Step & Hanging Lanterns (OPEN WALKABLE DOORWAY)
  const outZ = frontZ + doorZSign * (wallT / 2);
  addPart(group, doorGap + 0.3, 0.12, 0.9, doorOffsetX, 0.05, outZ + doorZSign * 0.45, stoneMat, undefined, false);
  addPart(group, 0.44, 3.05, 0.44, doorOffsetX - doorGap / 2 + 0.15, 1.52, outZ + doorZSign * 0.15, darkWoodMat, undefined, false);
  addPart(group, 0.44, 3.05, 0.44, doorOffsetX + doorGap / 2 - 0.15, 1.52, outZ + doorZSign * 0.15, darkWoodMat, undefined, false);
  // Porch awning canopy + posts + warm hanging lantern(s)
  addPart(group, doorGap + 0.8, 0.18, 1.55, doorOffsetX, 3.16, outZ + doorZSign * 0.72, darkWoodMat, undefined, false);
  addPart(group, 0.64, 0.42, 0.64, doorOffsetX - doorGap / 2 + 0.22, 0.22, outZ + doorZSign * 1.25, stoneMat, undefined, false);
  addPart(group, 0.64, 0.42, 0.64, doorOffsetX + doorGap / 2 - 0.22, 0.22, outZ + doorZSign * 1.25, stoneMat, undefined, false);
  addGeoPart(group, sharedGeo.cylinder, 0.18, 2.75, 0.18, doorOffsetX - doorGap / 2 + 0.22, 1.72, outZ + doorZSign * 1.25, darkWoodMat, undefined, false);
  addGeoPart(group, sharedGeo.cylinder, 0.18, 2.75, 0.18, doorOffsetX + doorGap / 2 - 0.22, 1.72, outZ + doorZSign * 1.25, darkWoodMat, undefined, false);
  addPart(group, 0.28, 0.34, 0.28, doorOffsetX, 2.74, outZ + doorZSign * 0.92, lanternGlowMat, undefined, false);
  // Interior welcome chandelier lantern hanging high from center beam
  addPart(group, 0.34, 0.38, 0.34, 0, 3.15, 0, lanternGlowMat, undefined, false);

  // Exterior Windows on Side & Front Flanks (no shadow cast for trim)
  const addWindow = (wx: number, wy: number, wz: number, rotY = 0) => {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    wg.rotation.y = rotY;
    addPart(wg, 1.22, 1.12, 0.12, 0, 0, 0, darkWoodMat, undefined, false);
    addPart(wg, 1.0, 0.92, 0.14, 0, 0, 0.01, winMat, undefined, false);
    addPart(wg, 1.32, 0.12, 0.24, 0, -0.56, 0.06, stoneMat, undefined, false);
    addPart(wg, 0.24, 0.96, 0.1, -0.68, 0, 0.02, woodMat, undefined, false);
    addPart(wg, 0.24, 0.96, 0.1, 0.68, 0, 0.02, woodMat, undefined, false);
    group.add(wg);
  };
  addWindow(-w * 0.32, 2.1, outZ + doorZSign * 0.02, isSouthDoor ? 0 : Math.PI);
  addWindow(w * 0.32, 2.1, outZ + doorZSign * 0.02, isSouthDoor ? 0 : Math.PI);
  addWindow(-halfX - wallT / 2 - 0.02, 2.1, 0, -Math.PI / 2);
  addWindow(halfX + wallT / 2 + 0.02, 2.1, 0, Math.PI / 2);

  // Themed Interior & Exterior Furniture/Props (keeps doorway walkway clear; no shadow cast inside roofed interior)
  const backWallInZ = backZ + doorZSign * (wallT / 2 + 1.1);
  if (b.kind === 'inn') {
    // Stone hearth fireplace + glowing fire + tavern counter + oak kegs
    addPart(group, 2.8, 2.2, 1.0, -5.5, 1.1, backWallInZ, stoneMat, undefined, false);
    addPart(group, 1.4, 0.7, 0.4, -5.5, 0.45, backWallInZ + doorZSign * 0.4, lanternGlowMat, undefined, false);
    addPart(group, 5.2, 1.02, 1.05, 3.8, 0.52, backWallInZ + doorZSign * 0.3, woodMat, undefined, false);
    addPart(group, 5.4, 0.12, 1.2, 3.8, 1.06, backWallInZ + doorZSign * 0.3, darkWoodMat, undefined, false);
    addGeoPart(group, sharedGeo.cylinder, 0.72, 0.95, 0.72, -7.8, 0.52, backWallInZ + doorZSign * 0.4, woodMat, undefined, false);
    addGeoPart(group, sharedGeo.cylinder, 0.72, 0.95, 0.72, 7.6, 0.52, backWallInZ + doorZSign * 0.4, woodMat, undefined, false);
  } else if (b.kind === 'market') {
    // Merchant counter, bullion chest & stacked supply shelves
    addPart(group, 6.2, 1.02, 1.1, 0, 0.52, backWallInZ + doorZSign * 0.25, woodMat, undefined, false);
    addPart(group, 6.4, 0.14, 1.25, 0, 1.06, backWallInZ + doorZSign * 0.25, darkWoodMat, undefined, false);
    addPart(group, 0.7, 0.45, 0.5, -1.6, 1.32, backWallInZ + doorZSign * 0.25, brassMat, undefined, false);
    addPart(group, 0.6, 0.4, 0.45, 1.7, 1.3, backWallInZ + doorZSign * 0.25, lanternGlowMat, undefined, false);
    addPart(group, 1.1, 2.1, 3.4, -halfX + wallT + 0.65, 1.05, 0, darkWoodMat, undefined, false);
  } else if (b.kind === 'guild') {
    // Blacksmith (Herrería) forge hearth, glowing embers, interior anvil & exterior forging sign + anvil display
    addPart(group, 2.4, 2.0, 1.15, -6.2, 1.0, backWallInZ, stoneMat, undefined, false);
    addPart(group, 1.2, 0.6, 0.45, -6.2, 0.65, backWallInZ + doorZSign * 0.4, lanternGlowMat, undefined, false);
    addPart(group, 1.2, 0.7, 0.7, -3.5, 0.36, backWallInZ + doorZSign * 1.1, trimMat, undefined, false);
    addPart(group, 5.2, 2.2, 0.6, 4.5, 1.1, backWallInZ, darkWoodMat, undefined, false);
    addPart(group, 4.4, 0.14, 0.2, 4.5, 1.5, backWallInZ + doorZSign * 0.35, brassMat, undefined, false);
    // Exterior Blacksmith Anvil & Hammer Sign by the porch
    const extAnvilX = doorOffsetX + 4.4;
    const extAnvilZ = outZ + doorZSign * 0.95;
    addGeoPart(group, sharedGeo.cylinder, 0.58, 0.5, 0.58, extAnvilX, 0.25, extAnvilZ, darkWoodMat, undefined, false);
    addGeoPart(group, sharedGeo.beveledPlate, 0.66, 0.28, 0.36, extAnvilX, 0.64, extAnvilZ, trimMat, undefined, false);
    addGeoPart(group, sharedGeo.beveledHammerHead, 0.55, 0.55, 0.55, doorOffsetX, 3.56, outZ + doorZSign * 0.35, brassMat, undefined, false);
  } else if (b.kind === 'guild_hall') {
    const steelMat = getCachedMaterial('bld_guild_steel', () => {
      const platePbr = getHeroSurfacePbr('plate');
      return makeMat(0xe2e8f0, {
        map: platePbr.map,
        roughness: 0.2,
        metalness: 0.92,
      });
    });
    const guildBannerMat = getCachedMaterial(`bld_guild_banner_${b.roofColor}`, () =>
      makeMat(0xffffff, {
        map: getGuildEmblemTexture(b.roofColor),
        roughness: 0.55,
        side: THREE.DoubleSide,
      })
    );
    const parchmentMat = getCachedMaterial('bld_guild_parchment', () =>
      makeMat(0xfef3c7, { roughness: 0.75 })
    );
    const emeraldBoardMat = getCachedMaterial('bld_guild_board', () =>
      makeMat(0x065f46, { roughness: 0.65 })
    );
    const waxSealMat = getCachedMaterial('bld_guild_wax', () =>
      makeMat(0xdc2626, { roughness: 0.4 })
    );

    // 1. Crossed-Swords & Shield 3D Crest mounted prominently above entrance gable
    const crestZ = outZ + doorZSign * 0.42;
    const crestY = 4.95;
    addGeoPart(group, sharedGeo.beveledBlade, 0.92, 0.92, 0.92, doorOffsetX - 0.32, crestY - 0.2, crestZ, steelMat, undefined, false, 0, 0, -0.68);
    addGeoPart(group, sharedGeo.beveledBlade, 0.92, 0.92, 0.92, doorOffsetX + 0.32, crestY - 0.2, crestZ, steelMat, undefined, false, 0, 0, 0.68);
    addGeoPart(group, sharedGeo.kiteShield, 2.2, 2.2, 2.2, doorOffsetX, crestY + 0.05, crestZ + doorZSign * 0.14, brassMat, undefined, false);

    // 2. Hanging Heraldic Entrance Banners + Twin Illuminated Column Lanterns
    for (const bx of [doorOffsetX - doorGap * 0.5 - 1.15, doorOffsetX + doorGap * 0.5 + 1.15]) {
      const bz = outZ + doorZSign * 0.34;
      addPart(group, 1.35, 0.12, 0.18, bx, 3.32, bz, brassMat, undefined, false);
      addPart(group, 1.18, 1.95, 0.06, bx, 2.28, bz, guildBannerMat, undefined, false);
      // Warm hanging lantern on portico flank
      addPart(group, 0.12, 0.12, 0.72, bx, 2.95, outZ + doorZSign * 1.18, darkWoodMat, undefined, false);
      addPart(group, 0.3, 0.38, 0.3, bx, 2.66, outZ + doorZSign * 1.48, lanternGlowMat, undefined, false);
    }

    // 3. Exterior Quest Notice Board (left front terrace beside doorway, clear of walkway)
    const boardX = doorOffsetX - 5.1;
    const boardZ = outZ + doorZSign * 1.05;
    addPart(group, 0.22, 2.45, 0.22, boardX - 1.55, 1.22, boardZ, darkWoodMat, undefined, false);
    addPart(group, 0.22, 2.45, 0.22, boardX + 1.55, 1.22, boardZ, darkWoodMat, undefined, false);
    addPart(group, 3.6, 0.22, 0.95, boardX, 2.52, boardZ, roofMat, undefined, false);
    addPart(group, 3.1, 1.55, 0.16, boardX, 1.58, boardZ, darkWoodMat, undefined, false);
    addPart(group, 2.8, 1.3, 0.18, boardX, 1.58, boardZ, emeraldBoardMat, undefined, false);
    for (let row = 0; row < 2; row++) {
      for (let col = -1; col <= 1; col++) {
        const px = boardX + col * 0.86;
        const py = 1.84 - row * 0.54;
        addPart(group, 0.58, 0.44, 0.22, px, py, boardZ + doorZSign * 0.02, parchmentMat, undefined, false);
        addPart(group, 0.11, 0.11, 0.24, px, py + 0.14, boardZ + doorZSign * 0.03, waxSealMat, undefined, false);
      }
    }
    addPart(group, 0.26, 0.32, 0.26, boardX + 1.45, 2.26, boardZ + doorZSign * 0.26, lanternGlowMat, undefined, false);

    // 4. Grand Interior Reception Counter + Registry Ledger + Wall Quest Board
    const deskZ = backWallInZ + doorZSign * 1.8;
    addPart(group, 7.6, 1.08, 1.15, 0, 0.54, deskZ, woodMat, undefined, false);
    addPart(group, 7.9, 0.16, 1.35, 0, 1.12, deskZ, darkWoodMat, undefined, false);
    addPart(group, 7.7, 0.1, 0.16, 0, 0.96, deskZ + doorZSign * 0.62, brassMat, undefined, false);
    addPart(group, 0.62, 0.36, 0.48, -1.6, 1.34, deskZ, parchmentMat, undefined, false);
    addPart(group, 0.52, 0.34, 0.42, 1.5, 1.32, deskZ, parchmentMat, undefined, false);
    addPart(group, 0.34, 0.38, 0.34, 0, 1.38, deskZ, lanternGlowMat, undefined, false);
    // Large Guild Crest Banner & Quest Board on interior back wall
    addPart(group, 4.8, 2.1, 0.18, 2.2, 1.95, backZ + doorZSign * (wallT / 2 + 0.14), darkWoodMat, undefined, false);
    addPart(group, 4.3, 1.7, 0.2, 2.2, 1.95, backZ + doorZSign * (wallT / 2 + 0.16), emeraldBoardMat, undefined, false);
    for (let px = -1.4; px <= 1.4; px += 0.7) {
      addPart(group, 0.52, 0.64, 0.22, 2.2 + px, 1.98, backZ + doorZSign * (wallT / 2 + 0.19), parchmentMat, undefined, false);
    }
    addPart(group, 1.8, 2.6, 0.08, -4.4, 1.95, backZ + doorZSign * (wallT / 2 + 0.16), guildBannerMat, undefined, false);
  } else {
    // Sanctum arcane bookshelves & illuminated altar table
    const arcaneMat = getCachedMaterial('bld_sanctum_arcane', () =>
      makeMat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 1.5, roughness: 0.15 })
    );
    addPart(group, 5.6, 2.5, 0.7, -5.0, 1.25, backWallInZ, darkWoodMat, undefined, false);
    addPart(group, 5.6, 2.5, 0.7, 5.0, 1.25, backWallInZ, darkWoodMat, undefined, false);
    addPart(group, 2.6, 1.05, 1.1, 0, 0.54, backWallInZ + doorZSign * 0.2, stoneMat, undefined, false);
    addGeoPart(group, sharedGeo.questDiamond, 0.45, 0.65, 0.45, 0, 1.48, backWallInZ + doorZSign * 0.2, arcaneMat, undefined, false);
  }

  const { texture, aspect } = createTextBadgeTexture(
    b.name,
    b.kind === 'guild_hall' ? '#fef08a' : '#fde68a',
    b.kind === 'guild_hall' ? 'rgba(6,78,59,0.92)' : 'rgba(10,14,20,0.9)',
    b.kind === 'guild_hall' ? '#fbbf24' : '#f59e0b',
    18
  );
  const signSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false })
  );
  signSprite.scale.set(1.18 * aspect, 1.18, 1);
  signSprite.position.set(0, b.kind === 'guild_hall' ? 7.65 : 6.45, 0);
  group.add(signSprite);

  return group;
}

export function buildWaystoneMesh(tx: number, ty: number, name: string): THREE.Group {
  const g = new THREE.Group();
  g.position.set((tx + 0.5) * SIM_TILE_WORLD_UNITS, 0, (ty + 0.5) * SIM_TILE_WORLD_UNITS);

  const plinthMat = getCachedMaterial('ws_plinth', () => {
    const stonePbr = getTerrainPbrTextures('ruin');
    return makeMat(0x7c8ea0, {
      map: stonePbr.map,
      bumpMap: stonePbr.bumpMap,
      roughnessMap: stonePbr.roughnessMap,
      roughness: 0.78,
    });
  });
  const obeliskMat = getCachedMaterial('ws_obelisk', () => {
    const stonePbr = getTerrainPbrTextures('ruin');
    return makeMat(0x2c3c4f, {
      map: stonePbr.map,
      bumpMap: stonePbr.bumpMap,
      roughnessMap: stonePbr.roughnessMap,
      roughness: 0.38,
      metalness: 0.54,
    });
  });
  const brassMat = getCachedMaterial('bld_brass', () => {
    const brassPbr = getHeroSurfacePbr('brass');
    return makeMat(0xf59e0b, {
      map: brassPbr.map,
      bumpMap: brassPbr.bumpMap,
      roughnessMap: brassPbr.roughnessMap,
      roughness: 0.24,
      metalness: 0.9,
    });
  });
  const runeMat = getCachedMaterial('ws_rune', () =>
    makeMat(0x22d3ee, {
      emissive: 0x22d3ee,
      emissiveIntensity: 2.4,
      roughness: 0.12,
    })
  );

  // Two-tier carved Estherian plinth + hammered brass collar + clockwork astrolabe rings
  addGeoPart(g, sharedGeo.cylinder, 2.2, 0.24, 2.2, 0, 0.12, 0, plinthMat);
  addGeoPart(g, sharedGeo.cylinder, 1.5, 0.26, 1.5, 0, 0.36, 0, plinthMat);
  addGeoPart(g, sharedGeo.cylinder, 1.54, 0.08, 1.54, 0, 0.48, 0, brassMat);
  addGeoPart(g, sharedGeo.cylinder, 0.72, 2.05, 0.72, 0, 1.48, 0, obeliskMat);
  addGeoPart(g, sharedGeo.cylinder, 0.8, 0.12, 0.8, 0, 1.25, 0, runeMat, undefined, false);
  addGeoPart(g, sharedGeo.cylinder, 0.8, 0.12, 0.8, 0, 2.05, 0, brassMat, undefined, false);

  const astrolabeRing = addGeoPart(g, sharedGeo.torusHalo, 1.25, 1.25, 1.25, 0, 2.9, 0, brassMat, undefined, false, Math.PI / 5, 0, 0);
  astrolabeRing.userData.spinCrystal = true;

  const crystal = new THREE.Mesh(sharedGeo.questDiamond, runeMat);
  crystal.scale.set(1.4, 2.1, 1.4);
  crystal.position.set(0, 2.9, 0);
  crystal.userData.spinCrystal = true;
  g.add(crystal);

  const { texture, aspect } = createTextBadgeTexture(
    name.split('·')[0].trim(),
    '#e0f2fe',
    'rgba(18,22,30,0.88)',
    '#d97706',
    15
  );
  const label = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false })
  );
  label.scale.set(0.68 * aspect, 0.68, 1);
  label.position.set(0, 3.85, 0);
  g.add(label);

  return g;
}

export function buildShrineMesh(tx: number, ty: number): { group: THREE.Group; crystal: THREE.Mesh } {
  const g = new THREE.Group();
  g.position.set((tx + 0.5) * SIM_TILE_WORLD_UNITS, 0, (ty + 0.5) * SIM_TILE_WORLD_UNITS);

  const stoneMat = getCachedMaterial('shrine_stone', () => {
    const stonePbr = getTerrainPbrTextures('ruin');
    return makeMat(0x8899aa, {
      map: stonePbr.map,
      bumpMap: stonePbr.bumpMap,
      roughnessMap: stonePbr.roughnessMap,
      roughness: 0.78,
    });
  });
  const brassMat = getCachedMaterial('bld_brass', () => {
    const brassPbr = getHeroSurfacePbr('brass');
    return makeMat(0xf59e0b, {
      map: brassPbr.map,
      bumpMap: brassPbr.bumpMap,
      roughnessMap: brassPbr.roughnessMap,
      roughness: 0.24,
      metalness: 0.88,
    });
  });
  const waterMat = getCachedMaterial('shrine_water', () =>
    makeMat(0x22d3ee, {
      emissive: 0x06b6d4,
      emissiveIntensity: 1.25,
      roughness: 0.08,
      transparent: true,
      opacity: 0.9,
    })
  );
  const crystalMat = makeMat(0x67e8f9, {
    emissive: 0x22d3ee,
    emissiveIntensity: 1.9,
    roughness: 0.12,
  });

  // Torchlight II Healing/Mana Ember Fountain with brass rim & twin sconces
  addGeoPart(g, sharedGeo.cylinder, 2.15, 0.26, 2.15, 0, 0.13, 0, stoneMat, undefined, false);
  addGeoPart(g, sharedGeo.cylinder, 1.88, 0.24, 1.88, 0, 0.36, 0, stoneMat, undefined, false);
  addGeoPart(g, sharedGeo.cylinder, 1.92, 0.08, 1.92, 0, 0.48, 0, brassMat, undefined, false);
  addGeoPart(g, sharedGeo.cylinder, 1.56, 0.28, 1.56, 0, 0.4, 0, waterMat, undefined, false);
  addGeoPart(g, sharedGeo.cylinder, 0.48, 0.98, 0.48, 0, 0.9, 0, stoneMat, undefined, false);
  addGeoPart(g, sharedGeo.cylinder, 0.26, 1.32, 0.26, -0.78, 0.9, 0, stoneMat, undefined, false);
  addGeoPart(g, sharedGeo.cylinder, 0.26, 1.32, 0.26, 0.78, 0.9, 0, stoneMat, undefined, false);
  addGeoPart(g, sharedGeo.cylinder, 0.32, 0.1, 0.32, -0.78, 1.54, 0, brassMat, undefined, false);
  addGeoPart(g, sharedGeo.cylinder, 0.32, 0.1, 0.32, 0.78, 1.54, 0, brassMat, undefined, false);
  addGeoPart(g, sharedGeo.headSphere, 0.24, 0.24, 0.24, -0.78, 1.66, 0, crystalMat, undefined, false);
  addGeoPart(g, sharedGeo.headSphere, 0.24, 0.24, 0.24, 0.78, 1.66, 0, crystalMat, undefined, false);

  const crystal = new THREE.Mesh(sharedGeo.questDiamond, crystalMat);
  crystal.scale.set(1.3, 1.75, 1.3);
  crystal.position.set(0, 1.9, 0);
  crystal.castShadow = false;
  g.add(crystal);

  return { group: g, crystal };
}

export function buildShopStallMesh(tx: number, ty: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set((tx + 0.5) * SIM_TILE_WORLD_UNITS, 0, (ty + 0.5) * SIM_TILE_WORLD_UNITS);

  const woodMat = getCachedMaterial('bld_wood', () => {
    const woodPbr = getHeroSurfacePbr('wood');
    return makeMat(0x85522c, {
      map: woodPbr.map,
      bumpMap: woodPbr.bumpMap,
      roughness: 0.78,
    });
  });
  const darkWoodMat = getCachedMaterial('bld_darkWood', () => {
    const woodPbr = getHeroSurfacePbr('wood');
    return makeMat(0x523219, {
      map: woodPbr.map,
      bumpMap: woodPbr.bumpMap,
      roughness: 0.82,
    });
  });
  const clothRed = getCachedMaterial('stall_clothRed', () => {
    const clothPbr = getHeroSurfacePbr('cloth');
    return makeMat(0xb91c1c, {
      map: clothPbr.map,
      bumpMap: clothPbr.bumpMap,
      roughness: 0.76,
    });
  });
  const clothTan = getCachedMaterial('stall_clothTan', () => {
    const clothPbr = getHeroSurfacePbr('cloth');
    return makeMat(0xfef3c7, {
      map: clothPbr.map,
      bumpMap: clothPbr.bumpMap,
      roughness: 0.78,
    });
  });
  const goldMat = getCachedMaterial('bld_brass', () => {
    const brassPbr = getHeroSurfacePbr('brass');
    return makeMat(0xf59e0b, {
      map: brassPbr.map,
      bumpMap: brassPbr.bumpMap,
      roughnessMap: brassPbr.roughnessMap,
      roughness: 0.22,
      metalness: 0.9,
    });
  });
  const potionRed = getCachedMaterial('stall_potRed', () =>
    makeMat(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 0.95, roughness: 0.16 })
  );
  const potionBlue = getCachedMaterial('stall_potBlue', () =>
    makeMat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.95, roughness: 0.16 })
  );

  addPart(g, 1.84, 0.84, 1.15, 0, 0.42, 0, woodMat);
  addPart(g, 1.94, 0.12, 1.25, 0, 0.84, 0, darkWoodMat);
  addPart(g, 1.96, 0.06, 0.08, 0, 0.82, 0.62, goldMat);
  for (const px of [-0.82, 0.82]) {
    for (const pz of [-0.52, 0.42]) {
      addGeoPart(g, sharedGeo.cylinder, 0.13, 2.05, 0.13, px, 1.02, pz, darkWoodMat);
    }
  }
  const awningGroup = new THREE.Group();
  awningGroup.position.set(0, 2.05, -0.04);
  awningGroup.rotation.x = 0.18;
  for (let i = 0; i < 4; i++) {
    addPart(awningGroup, 0.48, 0.14, 1.5, -0.72 + i * 0.48, 0, 0, i % 2 === 0 ? clothRed : clothTan);
  }
  g.add(awningGroup);

  addPart(g, 0.36, 0.26, 0.28, -0.45, 1.02, 0.1, goldMat);
  addGeoPart(g, sharedGeo.cylinder, 0.14, 0.26, 0.14, 0.25, 1.03, 0.12, potionRed, undefined, false);
  addGeoPart(g, sharedGeo.cylinder, 0.14, 0.26, 0.14, 0.5, 1.03, 0.05, potionBlue, undefined, false);
  return g;
}

export function buildChestMesh(tx: number, ty: number, opened: boolean): THREE.Group {
  const g = new THREE.Group();
  g.position.set((tx + 0.5) * SIM_TILE_WORLD_UNITS, 0, (ty + 0.5) * SIM_TILE_WORLD_UNITS);
  const woodMat = getCachedMaterial('chest_wood', () => {
    const woodPbr = getHeroSurfacePbr('wood');
    return makeMat(0x7c4d2b, {
      map: woodPbr.map,
      bumpMap: woodPbr.bumpMap,
      roughness: 0.72,
    });
  });
  const metalMat = getCachedMaterial('chest_metal', () => {
    const platePbr = getHeroSurfacePbr('plate');
    return makeMat(0x475569, {
      map: platePbr.map,
      bumpMap: platePbr.bumpMap,
      roughnessMap: platePbr.roughnessMap,
      roughness: 0.34,
      metalness: 0.84,
    });
  });
  const goldMat = getCachedMaterial(`chest_gold_${opened ? 'open' : 'closed'}`, () => {
    const brassPbr = getHeroSurfacePbr('brass');
    return makeMat(0xfbbf24, {
      map: brassPbr.map,
      bumpMap: brassPbr.bumpMap,
      roughnessMap: brassPbr.roughnessMap,
      roughness: 0.2,
      metalness: 0.9,
      emissive: opened ? 0x000000 : 0xd97706,
      emissiveIntensity: opened ? 0 : 0.9,
    });
  });

  addPart(g, 1.24, 0.56, 0.9, 0, 0.28, 0, woodMat);
  addPart(g, 1.28, 0.12, 0.94, 0, 0.5, 0, goldMat);
  addPart(g, 0.14, 0.58, 0.94, -0.48, 0.29, 0, metalMat);
  addPart(g, 0.14, 0.58, 0.94, 0.48, 0.29, 0, metalMat);
  if (opened) {
    addPart(g, 1.24, 0.24, 0.9, 0, 0.78, -0.38, woodMat);
  } else {
    addGeoPart(
      g,
      sharedGeo.cylinder,
      0.9,
      1.24,
      0.56,
      0,
      0.64,
      0,
      woodMat,
      undefined,
      true,
      0,
      0,
      Math.PI / 2
    );
    addPart(g, 0.28, 0.28, 0.16, 0, 0.54, 0.46, goldMat);
  }
  return g;
}

export interface BossChestRig {
  closed: THREE.Group;
  open: THREE.Group;
  sealGroup: THREE.Group;
  auraRing: THREE.Mesh;
  trimMat: THREE.MeshStandardMaterial;
  lockGemMat: THREE.MeshStandardMaterial;
}

export function buildBossChestMesh(tx: number, ty: number): BossChestRig {
  const closed = new THREE.Group();
  const open = new THREE.Group();
  const wx = (tx + 0.5) * SIM_TILE_WORLD_UNITS;
  const wz = (ty + 0.5) * SIM_TILE_WORLD_UNITS;
  closed.position.set(wx, 0, wz);
  open.position.set(wx, 0, wz);

  const woodPbr = getHeroSurfacePbr('wood');
  const platePbr = getHeroSurfacePbr('plate');
  const brassPbr = getHeroSurfacePbr('brass');

  const obsidianWoodMat = makeMat(0x451a03, {
    map: woodPbr.map,
    bumpMap: woodPbr.bumpMap,
    roughness: 0.58,
    metalness: 0.14,
  });
  const ironMat = makeMat(0x334155, {
    map: platePbr.map,
    bumpMap: platePbr.bumpMap,
    roughnessMap: platePbr.roughnessMap,
    roughness: 0.32,
    metalness: 0.88,
  });
  const trimMat = makeMat(0xfbbf24, {
    map: brassPbr.map,
    bumpMap: brassPbr.bumpMap,
    roughnessMap: brassPbr.roughnessMap,
    roughness: 0.18,
    metalness: 0.94,
    emissive: 0xd97706,
    emissiveIntensity: 0.55,
  });
  const lockGemMat = makeMat(0xef4444, {
    emissive: 0xdc2626,
    emissiveIntensity: 1.85,
    roughness: 0.15,
    metalness: 0.3,
  });
  const sealChainMat = makeMat(0x991b1b, {
    emissive: 0xef4444,
    emissiveIntensity: 1.35,
    roughness: 0.28,
    metalness: 0.72,
  });

  // Grand Stone Pedestal + Boss Chest Base (Closed)
  addGeoPart(closed, sharedGeo.cylinder, 2.25, 0.24, 2.25, 0, 0.12, 0, ironMat);
  addPart(closed, 1.72, 0.74, 1.24, 0, 0.61, 0, obsidianWoodMat);
  addPart(closed, 1.78, 0.14, 1.3, 0, 0.94, 0, trimMat);
  addPart(closed, 0.18, 0.76, 1.32, -0.66, 0.62, 0, trimMat);
  addPart(closed, 0.18, 0.76, 1.32, 0.66, 0.62, 0, trimMat);
  addGeoPart(
    closed,
    sharedGeo.cylinder,
    1.22,
    1.72,
    0.72,
    0,
    1.04,
    0,
    obsidianWoodMat,
    undefined,
    true,
    0,
    0,
    Math.PI / 2
  );
  addPart(closed, 0.36, 0.38, 0.18, 0, 0.9, 0.64, trimMat);
  addGeoPart(closed, sharedGeo.questDiamond, 0.26, 0.32, 0.18, 0, 0.9, 0.74, lockGemMat, undefined, false);

  // Crimson Runic Seal Chains wrapped around the Boss Chest while locked
  const sealGroup = new THREE.Group();
  const chainGeo = new THREE.TorusGeometry(0.86, 0.055, 8, 28);
  const chain1 = new THREE.Mesh(chainGeo, sealChainMat);
  chain1.position.set(0, 0.92, 0);
  chain1.rotation.set(0.32, 0.55, 0.45);
  sealGroup.add(chain1);
  const chain2 = new THREE.Mesh(chainGeo, sealChainMat);
  chain2.position.set(0, 0.92, 0);
  chain2.rotation.set(-0.32, -0.55, -0.45);
  sealGroup.add(chain2);
  closed.add(sealGroup);

  // Floor Rune Aura Ring
  const auraMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.65, 36), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.set(0, 0.26, 0);
  closed.add(auraRing);

  // Open State (Treasure Glowing Inside)
  addGeoPart(open, sharedGeo.cylinder, 2.25, 0.24, 2.25, 0, 0.12, 0, ironMat);
  addPart(open, 1.72, 0.74, 1.24, 0, 0.61, 0, obsidianWoodMat);
  addPart(open, 1.78, 0.14, 1.3, 0, 0.94, 0, trimMat);
  addPart(open, 1.72, 0.28, 1.24, 0, 1.24, -0.56, obsidianWoodMat);
  const treasureGlowMat = makeMat(0xfef08a, {
    emissive: 0xfbbf24,
    emissiveIntensity: 2.0,
    roughness: 0.15,
  });
  addPart(open, 1.48, 0.24, 0.98, 0, 0.96, 0, treasureGlowMat, undefined, false);
  open.visible = false;

  return {
    closed,
    open,
    sealGroup,
    auraRing,
    trimMat,
    lockGemMat,
  };
}

export function buildLampMesh(tx: number, ty: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set((tx + 0.5) * SIM_TILE_WORLD_UNITS, 0, (ty + 0.5) * SIM_TILE_WORLD_UNITS);
  const ironMat = getCachedMaterial('lamp_iron', () => {
    const platePbr = getHeroSurfacePbr('plate');
    return makeMat(0x334155, {
      map: platePbr.map,
      bumpMap: platePbr.bumpMap,
      roughnessMap: platePbr.roughnessMap,
      roughness: 0.34,
      metalness: 0.85,
    });
  });
  const brassMat = getCachedMaterial('bld_brass', () => {
    const brassPbr = getHeroSurfacePbr('brass');
    return makeMat(0xf59e0b, {
      map: brassPbr.map,
      bumpMap: brassPbr.bumpMap,
      roughnessMap: brassPbr.roughnessMap,
      roughness: 0.24,
      metalness: 0.9,
    });
  });
  const isEmberCyan = (tx + ty) % 3 === 0;
  const lanternMat = getCachedMaterial(`lamp_glass_${isEmberCyan ? 'cyan' : 'amber'}`, () =>
    makeMat(isEmberCyan ? 0x67e8f9 : 0xfef08a, {
      emissive: isEmberCyan ? 0x22d3ee : 0xf59e0b,
      emissiveIntensity: 2.3,
      roughness: 0.12,
    })
  );
  addGeoPart(g, sharedGeo.cylinder, 0.54, 0.26, 0.54, 0, 0.13, 0, ironMat, undefined, false);
  addGeoPart(g, sharedGeo.cylinder, 0.34, 0.22, 0.34, 0, 0.36, 0, brassMat, undefined, false);
  addGeoPart(g, sharedGeo.cylinder, 0.15, 2.15, 0.15, 0, 1.48, 0, ironMat, undefined, false);
  addGeoPart(g, sharedGeo.cylinder, 0.22, 0.12, 0.22, 0, 2.48, 0, brassMat, undefined, false);
  addPart(g, 0.42, 0.09, 0.09, 0.16, 2.52, 0, brassMat, undefined, false);
  addGeoPart(g, sharedGeo.cylinder, 0.36, 0.44, 0.36, 0.3, 2.24, 0, lanternMat, undefined, false);
  addGeoPart(g, sharedGeo.cone, 0.54, 0.24, 0.54, 0.3, 2.54, 0, brassMat, undefined, false);
  return g;
}

export function buildDungeonPortalMesh(d: DungeonInstance): THREE.Group {
  const g = new THREE.Group();
  g.position.set((d.tx + 0.5) * SIM_TILE_WORLD_UNITS, 0, (d.ty + 0.5) * SIM_TILE_WORLD_UNITS);

  const stonePbr = getTerrainPbrTextures('ruin');
  const obsidianMat = makeMat(0x364354, {
    map: stonePbr.map,
    bumpMap: stonePbr.bumpMap,
    roughnessMap: stonePbr.roughnessMap,
    roughness: 0.52,
    metalness: 0.48,
  });
  const brassPbr = getHeroSurfacePbr('brass');
  const brassMat = makeMat(0xf59e0b, {
    map: brassPbr.map,
    bumpMap: brassPbr.bumpMap,
    roughnessMap: brassPbr.roughnessMap,
    roughness: 0.24,
    metalness: 0.9,
  });
  const glowMat = makeMat(d.color, {
    emissive: d.color,
    emissiveIntensity: 1.9,
    roughness: 0.16,
  });

  // Stepped Estherian dais + hammered brass rim + glowing glyph ring
  addGeoPart(g, sharedGeo.cylinder, 4.6, 0.28, 4.6, 0, 0.14, 0, obsidianMat);
  addGeoPart(g, sharedGeo.cylinder, 3.5, 0.22, 3.5, 0, 0.34, 0, brassMat);

  addGeoPart(g, sharedGeo.cylinder, 0.8, 3.8, 0.8, -1.32, 2.2, 0, obsidianMat);
  addGeoPart(g, sharedGeo.cylinder, 0.8, 3.8, 0.8, 1.32, 2.2, 0, obsidianMat);
  addPart(g, 3.8, 0.72, 1.0, 0, 4.18, 0, obsidianMat);
  addPart(g, 3.9, 0.12, 1.06, 0, 3.84, 0, brassMat);
  addPart(g, 1.5, 0.44, 1.08, 0, 4.66, 0, glowMat, undefined, false);

  const corners: [number, number][] = [
    [-2.05, -2.05],
    [2.05, -2.05],
    [-2.05, 2.05],
    [2.05, 2.05],
  ];
  for (const [cx, cz] of corners) {
    addGeoPart(g, sharedGeo.cylinder, 0.38, 1.1, 0.38, cx, 0.68, cz, obsidianMat);
    addGeoPart(
      g,
      sharedGeo.questDiamond,
      0.62,
      0.66,
      0.62,
      cx,
      1.4,
      cz,
      glowMat,
      undefined,
      false
    );
  }

  const vortex = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.17, 16, 36),
    new THREE.MeshBasicMaterial({
      color: d.color,
      transparent: true,
      opacity: 0.92,
    })
  );
  vortex.position.set(0, 2.25, 0);
  vortex.userData.isVortex = true;
  g.add(vortex);

  const outerVortex = new THREE.Mesh(
    new THREE.TorusGeometry(1.18, 0.08, 14, 36),
    new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.55,
    })
  );
  outerVortex.position.set(0, 2.25, 0);
  outerVortex.userData.isVortex = true;
  g.add(outerVortex);

  const core = new THREE.Mesh(
    new THREE.CircleGeometry(0.9, 32),
    new THREE.MeshBasicMaterial({
      color: d.color,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  core.position.set(0, 2.25, 0);
  core.userData.isCore = true;
  g.add(core);

  return g;
}

export function buildHerbMesh(kind: HerbKind): THREE.Group {
  const g = new THREE.Group();
  const meta = CRAFTING_MATERIALS[kind];
  const leafTex =
    kind === 'herb_mana'
      ? getPixelLeavesTexture('#075985', '#0ea5e9', '#7dd3fc')
      : kind === 'herb_vigor'
      ? getPixelLeavesTexture('#78350f', '#d97706', '#fde68a')
      : getPixelLeavesTexture('#14532d', '#16a34a', '#86efac');
  const leafMat = makeMat(0xffffff, { map: leafTex, roughness: 0.65 });
  const stemMat = makeMat(0x166534, { map: leafTex, roughness: 0.8 });
  const flowerMat = makeMat(meta.color, {
    emissive: meta.color,
    emissiveIntensity: 0.75,
    roughness: 0.35,
  });

  // Base subtle ground ring so wild herbs stand out in grass
  const ring = new THREE.Mesh(
    sharedGeo.ringGround,
    new THREE.MeshBasicMaterial({
      color: meta.color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.scale.setScalar(0.55);
  ring.position.y = 0.04;
  g.add(ring);

  // Splayed leaves + glowing blossom group (tagged for gentle wind sway)
  const plant = new THREE.Group();
  plant.userData.isHerbPlant = true;
  addGeoPart(plant, sharedGeo.cylinder, 0.07, 0.48, 0.07, 0, 0.24, 0, stemMat);
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + 0.35;
    const leaf = addPart(
      plant,
      0.34,
      0.06,
      0.16,
      Math.cos(ang) * 0.18,
      0.22,
      Math.sin(ang) * 0.18,
      leafMat,
      undefined,
      true
    );
    leaf.rotation.set(0, -ang, 0.28);
  }
  addGeoPart(plant, sharedGeo.headSphere, 0.44, 0.44, 0.44, 0, 0.56, 0, flowerMat, undefined, false);
  addGeoPart(plant, sharedGeo.cone, 0.18, 0.22, 0.18, -0.14, 0.46, 0.1, flowerMat, undefined, false, 0.3, 0, 0.4);
  addGeoPart(plant, sharedGeo.cone, 0.18, 0.22, 0.18, 0.14, 0.46, -0.1, flowerMat, undefined, false, -0.3, 0, -0.4);
  g.add(plant);

  return g;
}

export function buildWindmillMesh(): THREE.Group {
  const g = new THREE.Group();
  const wallMat = getCachedMaterial('windmill_wall', () => {
    const stonePbr = getBuildingWallPbr('#d6d3d1');
    return makeMat(0xffffff, {
      map: stonePbr.map,
      bumpMap: stonePbr.bumpMap,
      bumpScale: 0.04,
      roughness: 0.85,
    });
  });
  const roofMat = getCachedMaterial('windmill_roof', () => {
    const roofPbr = getRoofShinglePbr('#b45309', '#fde68a');
    return makeMat(0xffffff, {
      map: roofPbr.map,
      bumpMap: roofPbr.bumpMap,
      bumpScale: 0.04,
      roughness: 0.72,
    });
  });
  const woodMat = getCachedMaterial('windmill_wood', () => makeMat(0x78350f, { roughness: 0.86 }));
  const sailMat = getCachedMaterial('windmill_sail', () => {
    const m = makeMat(0xfef3c7, { roughness: 0.75 });
    m.side = THREE.DoubleSide;
    return m;
  });

  const baseGeo = getCachedGeometry('windmill_base', () => new THREE.CylinderGeometry(1.75, 2.35, 6.4, 12));
  const roofGeo = getCachedGeometry('windmill_roof', () => new THREE.ConeGeometry(2.15, 2.3, 12));
  const hubGeo = getCachedGeometry('windmill_hub', () => new THREE.CylinderGeometry(0.32, 0.32, 0.55, 10));
  const sparGeo = getCachedGeometry('windmill_spar', () => new THREE.CylinderGeometry(0.08, 0.1, 4.4, 8));
  const sailGeo = getCachedGeometry('windmill_sail', () => new THREE.PlaneGeometry(1.05, 3.4));

  const base = new THREE.Mesh(baseGeo, wallMat);
  base.position.y = 3.1;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 7.25;
  roof.castShadow = true;
  g.add(roof);

  const hubGroup = new THREE.Group();
  hubGroup.position.set(0, 5.4, 1.92);
  hubGroup.userData.isWindmillBlades = true;

  const hub = new THREE.Mesh(hubGeo, woodMat);
  hub.rotation.x = Math.PI / 2;
  hubGroup.add(hub);

  for (let i = 0; i < 4; i++) {
    const armGroup = new THREE.Group();
    armGroup.rotation.z = (i * Math.PI) / 2;
    const spar = new THREE.Mesh(sparGeo, woodMat);
    spar.position.y = 2.2;
    spar.castShadow = false;
    armGroup.add(spar);

    const sail = new THREE.Mesh(sailGeo, sailMat);
    sail.position.set(0.58, 2.45, 0.04);
    sail.rotation.y = 0.14;
    sail.castShadow = true;
    armGroup.add(sail);
    hubGroup.add(armGroup);
  }
  g.add(hubGroup);
  return g;
}

export function buildWaterfallMesh(width = 36, height = 7.4): {
  group: THREE.Group;
  uniforms: { uTime: { value: number } };
} {
  const group = new THREE.Group();
  const uniforms = { uTime: { value: 0 } };

  const curtainMat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float curve = sin(uv.y * 3.14159) * 1.15;
        p.z += curve + sin(uv.x * 12.0 + uTime * 3.5) * 0.25;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float flow = fract(vUv.y * 3.2 + uTime * 1.85);
        float streaks = sin(vUv.x * 38.0 + sin(vUv.y * 9.0 + uTime * 2.0) * 1.4) * 0.5 + 0.5;
        float foam = smoothstep(0.68, 0.98, streaks * 0.65 + sin((vUv.y + uTime * 1.6) * 20.0) * 0.35);
        float bottomSpray = smoothstep(0.32, 0.0, vUv.y);
        float topLip = smoothstep(0.84, 1.0, vUv.y);
        vec3 waterCol = mix(vec3(0.18, 0.72, 0.96), vec3(0.82, 0.96, 1.0), foam * 0.6 + bottomSpray * 0.75 + topLip * 0.55);
        float edgeFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
        float alpha = clamp((0.68 + foam * 0.22 + bottomSpray * 0.25) * edgeFade, 0.0, 0.92);
        gl_FragColor = vec4(waterCol, alpha);
      }
    `,
  });

  const curtain = new THREE.Mesh(new THREE.PlaneGeometry(width, height, 28, 16), curtainMat);
  curtain.position.set(0, height * 0.5, 0);
  group.add(curtain);

  const foamMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const splashPool = new THREE.Mesh(new THREE.CircleGeometry(width * 0.58, 28), foamMat);
  splashPool.rotation.x = -Math.PI / 2;
  splashPool.scale.set(1.0, 0.42, 1.0);
  splashPool.position.set(0, 0.14, 1.5);
  splashPool.userData.isWaterfallFoam = true;
  group.add(splashPool);

  return { group, uniforms };
}

export function buildOverWaterShrineMesh(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = makeMat(0xb91c1c, { roughness: 0.58 });
  const darkMat = makeMat(0x1e293b, { roughness: 0.7 });
  const stoneMat = makeMat(0x94a3b8, { roughness: 0.85 });

  // Stone dais standing above lake surface
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.8, 1.6, 12), stoneMat);
  dais.position.y = 0.4;
  dais.receiveShadow = true;
  dais.castShadow = true;
  g.add(dais);

  for (const sx of [-1.45, 1.45]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.1, 10), woodMat);
    col.position.set(sx, 3.1, 0);
    col.castShadow = true;
    g.add(col);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.5, 10), darkMat);
    base.position.set(sx, 1.35, 0);
    g.add(base);
  }
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.32, 0.42), woodMat);
  topBeam.position.set(0, 5.1, 0);
  topBeam.castShadow = true;
  g.add(topBeam);

  const capBeam = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.22, 0.54), darkMat);
  capBeam.position.set(0, 5.34, 0);
  g.add(capBeam);

  const subBeam = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.22, 0.28), woodMat);
  subBeam.position.set(0, 4.35, 0);
  g.add(subBeam);

  return g;
}

export function buildSignpostMesh(sign: WorldSignpost): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = getCachedMaterial('sign_stone', () => makeMat(0x64748b, { roughness: 0.88 }));
  const woodMat = getCachedMaterial('sign_wood', () => makeMat(0x4a2e18, { roughness: 0.82 }));
  const brassMat = getCachedMaterial('sign_brass', () => makeMat(0xd97706, { roughness: 0.35, metalness: 0.8 }));
  const ironMat = getCachedMaterial('sign_iron', () => makeMat(0x1e293b, { roughness: 0.45, metalness: 0.85 }));
  const lanternGlassMat = getCachedMaterial('sign_lanternGlass', () =>
    makeMat(0xfef08a, {
      emissive: 0xf59e0b,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    })
  );

  // 1. Octagonal carved stone pedestal
  const plinth = new THREE.Mesh(
    getCachedGeometry('sign_plinth', () => new THREE.CylinderGeometry(0.52, 0.64, 0.48, 8)),
    stoneMat
  );
  plinth.position.y = 0.24;
  plinth.castShadow = false;
  plinth.receiveShadow = true;
  g.add(plinth);

  // 2. Heavy carved timber post
  const post = new THREE.Mesh(
    getCachedGeometry('sign_post', () => new THREE.CylinderGeometry(0.18, 0.22, 3.4, 8)),
    woodMat
  );
  post.position.y = 1.9;
  post.castShadow = false;
  post.receiveShadow = true;
  g.add(post);

  // 3. Brass reinforcement collars
  const bandGeo = getCachedGeometry('sign_band', () => new THREE.CylinderGeometry(0.24, 0.24, 0.08, 8));
  for (const by of [0.55, 1.7, 3.1]) {
    const band = new THREE.Mesh(bandGeo, brassMat);
    band.position.y = by;
    g.add(band);
  }

  // 4. Directional signboard with readable canvas texture
  const signTex = getRoadSignTexture(sign.lines, sign.accentHex);
  const signMat = new THREE.MeshBasicMaterial({
    map: signTex,
    color: 0xffffff,
    side: THREE.DoubleSide,
  });
  const boardGeo = getCachedGeometry('sign_board', () => new THREE.PlaneGeometry(2.2, 1.1));

  // Front face
  const boardFront = new THREE.Mesh(boardGeo, signMat);
  boardFront.position.set(0.68, 2.55, 0.04);
  g.add(boardFront);

  // Back face (so readable from both sides along road)
  const boardBack = new THREE.Mesh(boardGeo, signMat);
  boardBack.position.set(0.68, 2.55, -0.04);
  boardBack.rotation.y = Math.PI;
  g.add(boardBack);

  // Wooden backing plate & frame
  const frame = new THREE.Mesh(
    getCachedGeometry('sign_frame', () => new THREE.BoxGeometry(2.26, 1.16, 0.07)),
    woodMat
  );
  frame.position.set(0.68, 2.55, 0);
  frame.castShadow = false;
  g.add(frame);

  // 5. Wrought iron lantern arm & hanging lantern
  const arm = new THREE.Mesh(
    getCachedGeometry('sign_arm', () => new THREE.BoxGeometry(0.72, 0.07, 0.07)),
    ironMat
  );
  arm.position.set(-0.36, 3.15, 0);
  g.add(arm);

  const chain = new THREE.Mesh(
    getCachedGeometry('sign_chain', () => new THREE.CylinderGeometry(0.02, 0.02, 0.35, 6)),
    ironMat
  );
  chain.position.set(-0.65, 2.95, 0);
  g.add(chain);

  const lantern = new THREE.Mesh(
    getCachedGeometry('sign_lantern', () => new THREE.BoxGeometry(0.28, 0.36, 0.28)),
    ironMat
  );
  lantern.position.set(-0.65, 2.7, 0);
  lantern.castShadow = false;
  g.add(lantern);

  const lanternCore = new THREE.Mesh(
    getCachedGeometry('sign_lanternCore', () => new THREE.BoxGeometry(0.2, 0.26, 0.2)),
    lanternGlassMat
  );
  lanternCore.position.set(-0.65, 2.7, 0);
  lanternCore.userData.isSignLantern = true;
  g.add(lanternCore);

  // 6. Spinning Guide Crystal on top of post
  const crystalMat = getCachedMaterial(`sign_crystal_${sign.crystalColor}`, () =>
    makeMat(sign.crystalColor, {
      emissive: sign.crystalColor,
      emissiveIntensity: 1.8,
      roughness: 0.15,
      metalness: 0.3,
    })
  );
  const crystal = new THREE.Mesh(
    getCachedGeometry('sign_crystal', () => new THREE.OctahedronGeometry(0.32, 0)),
    crystalMat
  );
  crystal.position.set(0, 3.85, 0);
  crystal.userData.spinCrystal = true;
  g.add(crystal);

  return g;
}

export interface BorderGateRig {
  group: THREE.Group;
  gate: WorldBorderGate;
  barrierMesh: THREE.Mesh;
  barrierMat: THREE.MeshBasicMaterial;
  barrierLight: THREE.PointLight;
  signSprite: THREE.Sprite;
  lockedSignTex: THREE.CanvasTexture;
  unlockedSignTex: THREE.CanvasTexture;
  lockedBarrierTex: THREE.CanvasTexture;
  unlockedBarrierTex: THREE.CanvasTexture;
  crystals: THREE.Mesh[];
  brazierFlames: THREE.Mesh[];
  unlocked: boolean;
  wx: number;
  wz: number;
}

export function buildBorderGateMesh(gate: WorldBorderGate, initiallyUnlocked = false): BorderGateRig {
  const group = new THREE.Group();
  const stoneMat = getCachedMaterial('gate_stone', () => {
    const stonePbr = getBuildingWallPbr('#64748b');
    return makeMat(0xffffff, {
      map: stonePbr.map,
      bumpMap: stonePbr.bumpMap,
      bumpScale: 0.05,
      roughness: 0.85,
      metalness: 0.1,
    });
  });
  const darkStoneMat = getCachedMaterial('gate_darkStone', () => makeMat(0x334155, { roughness: 0.82 }));
  const ironMat = getCachedMaterial('gate_iron', () => makeMat(0x1e293b, { roughness: 0.45, metalness: 0.85 }));
  const fireMat = getCachedMaterial('gate_fire', () =>
    makeMat(0xf97316, {
      emissive: 0xea580c,
      emissiveIntensity: 2.4,
      roughness: 0.2,
    })
  );

  const spanW = 14.0;
  const pillarW = 2.2;
  const pillarH = 7.2;
  const halfSpan = spanW * 0.5;

  const plinthGeo = getCachedGeometry('gate_plinth', () => new THREE.BoxGeometry(pillarW * 1.25, 0.8, pillarW * 1.25));
  const pillarGeo = getCachedGeometry('gate_pillar', () => new THREE.BoxGeometry(pillarW, pillarH, pillarW));
  const crownGeo = getCachedGeometry('gate_crown', () => new THREE.BoxGeometry(pillarW * 1.15, 0.7, pillarW * 1.15));
  const lintelGeo = getCachedGeometry('gate_lintel', () => new THREE.BoxGeometry(spanW + pillarW, 1.4, 2.2));
  const archTrimGeo = getCachedGeometry('gate_archTrim', () => new THREE.BoxGeometry(spanW - 0.4, 0.3, 2.3));
  const pedGeo = getCachedGeometry('gate_ped', () => new THREE.BoxGeometry(1.4, 1.2, 1.4));
  const statueGeo = getCachedGeometry('gate_statue', () => new THREE.BoxGeometry(0.9, 2.2, 0.7));
  const spearGeo = getCachedGeometry('gate_spear', () => new THREE.CylinderGeometry(0.04, 0.04, 4.2, 8));
  const bowlGeo = getCachedGeometry('gate_bowl', () => new THREE.CylinderGeometry(0.55, 0.35, 0.65, 8));
  const bPedGeo = getCachedGeometry('gate_bPed', () => new THREE.CylinderGeometry(0.24, 0.3, 0.9, 8));
  const flameGeo = getCachedGeometry('gate_flame', () => new THREE.ConeGeometry(0.35, 0.75, 8));
  const barrierGeo = getCachedGeometry('gate_barrier', () => new THREE.PlaneGeometry(spanW - 0.4, pillarH - 0.8, 16, 8));
  const crystalGeo = getCachedGeometry('gate_crystal', () => new THREE.OctahedronGeometry(0.65, 0));

  // 1. Left and Right Fortress Tower Pillars
  for (const sx of [-halfSpan, halfSpan]) {
    // Plinth
    const plinth = new THREE.Mesh(plinthGeo, darkStoneMat);
    plinth.position.set(sx, 0.4, 0);
    plinth.castShadow = false;
    plinth.receiveShadow = true;
    group.add(plinth);

    // Main pillar column
    const pillar = new THREE.Mesh(pillarGeo, stoneMat);
    pillar.position.set(sx, pillarH * 0.5 + 0.4, 0);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    group.add(pillar);

    // Tower battlement crown
    const crown = new THREE.Mesh(crownGeo, darkStoneMat);
    crown.position.set(sx, pillarH + 0.75, 0);
    crown.castShadow = false;
    group.add(crown);
  }

  // 2. Connecting Cross Lintel / Archway Bridge
  const lintel = new THREE.Mesh(lintelGeo, stoneMat);
  lintel.position.set(0, pillarH + 0.3, 0);
  lintel.castShadow = true;
  group.add(lintel);

  const archTrim = new THREE.Mesh(archTrimGeo, darkStoneMat);
  archTrim.position.set(0, pillarH - 0.45, 0);
  group.add(archTrim);

  // 3. Sentinel Guard Statues on Front Pedestals
  for (const sx of [-halfSpan - 1.6, halfSpan + 1.6]) {
    const ped = new THREE.Mesh(pedGeo, darkStoneMat);
    ped.position.set(sx, 0.6, 1.8);
    ped.castShadow = false;
    group.add(ped);

    // Stylized armored sentinel guardian statue
    const statue = new THREE.Mesh(statueGeo, stoneMat);
    statue.position.set(sx, 2.3, 1.8);
    statue.castShadow = false;
    group.add(statue);

    const spear = new THREE.Mesh(spearGeo, ironMat);
    spear.position.set(sx + (sx < 0 ? -0.45 : 0.45), 2.9, 2.1);
    group.add(spear);
  }

  // 4. Fire Braziers flanking the gate road
  const brazierFlames: THREE.Mesh[] = [];
  for (const sx of [-halfSpan + 1.8, halfSpan - 1.8]) {
    const bowl = new THREE.Mesh(bowlGeo, ironMat);
    bowl.position.set(sx, 1.2, 1.4);
    group.add(bowl);

    const pedestal = new THREE.Mesh(bPedGeo, darkStoneMat);
    pedestal.position.set(sx, 0.45, 1.4);
    group.add(pedestal);

    const flame = new THREE.Mesh(flameGeo, fireMat);
    flame.position.set(sx, 1.8, 1.4);
    flame.userData.isBrazierFlame = true;
    brazierFlames.push(flame);
    group.add(flame);
  }

  // 5. Floating Runic Barrier Across Opening
  const lockedBarrierTex = getBorderBarrierTexture(false);
  const unlockedBarrierTex = getBorderBarrierTexture(true);
  const barrierMat = new THREE.MeshBasicMaterial({
    map: initiallyUnlocked ? unlockedBarrierTex : lockedBarrierTex,
    transparent: true,
    opacity: initiallyUnlocked ? 0.28 : 0.76,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const barrierMesh = new THREE.Mesh(barrierGeo, barrierMat);
  barrierMesh.position.set(0, (pillarH - 0.8) * 0.5 + 0.4, 0);
  barrierMesh.userData.isBorderBarrier = true;
  group.add(barrierMesh);

  // 6. Overhead Archway Road Sign
  const lockedSignTex = getBorderSignTexture(false, gate.toName, gate.requiredLevel);
  const unlockedSignTex = getBorderSignTexture(true, gate.toName, gate.requiredLevel);
  const signSpriteMat = new THREE.SpriteMaterial({
    map: initiallyUnlocked ? unlockedSignTex : lockedSignTex,
    transparent: true,
    depthTest: true,
  });
  const signSprite = new THREE.Sprite(signSpriteMat);
  signSprite.position.set(0, pillarH + 1.8, 0);
  signSprite.scale.set(6.8, 1.7, 1);
  group.add(signSprite);

  // 7. Tower Apex Floating Power Crystals
  const crystals: THREE.Mesh[] = [];
  const crystalMat = makeMat(initiallyUnlocked ? 0x34d399 : 0xef4444, {
    emissive: initiallyUnlocked ? 0x10b981 : 0xdc2626,
    emissiveIntensity: 2.1,
    roughness: 0.15,
  });
  for (const sx of [-halfSpan, halfSpan]) {
    const cry = new THREE.Mesh(crystalGeo, crystalMat);
    cry.position.set(sx, pillarH + 2.1, 0);
    cry.userData.spinCrystal = true;
    crystals.push(cry);
    group.add(cry);
  }

  // 8. Gate Archway PointLight
  const barrierLight = new THREE.PointLight(
    initiallyUnlocked ? 0x10b981 : 0xef4444,
    initiallyUnlocked ? 2.8 : 4.5,
    22,
    1.4
  );
  barrierLight.position.set(0, 3.8, 0);
  group.add(barrierLight);

  return {
    group,
    gate,
    barrierMesh,
    barrierMat,
    barrierLight,
    signSprite,
    lockedSignTex,
    unlockedSignTex,
    lockedBarrierTex,
    unlockedBarrierTex,
    crystals,
    brazierFlames,
    unlocked: initiallyUnlocked,
    wx: gate.tx * SIM_TILE_WORLD_UNITS,
    wz: gate.ty * SIM_TILE_WORLD_UNITS,
  };
}



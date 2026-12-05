import {
  CRAFTING_MATERIALS,
  CRAFTING_RECIPES,
  HERO_CLASSES,
  INVENTORY_GRID_COLS,
  INVENTORY_GRID_ROWS,
  MAX_INVENTORY_SPACE,
  POTION_META,
  addEquipmentToGrid,
  applyUpgradeEnchantToItem,
  canPlaceInGrid,
  ensureInventoryGridLayout,
  ensureItemDurability,
  findFreeGridCell,
  generateProceduralItem,
  getArmorerShopStock,
  getBlacksmithForgeInfo,
  getEnchantCost,
  getItemGoldPrice,
  getItemGridDimensions,
  getItemPowerScore,
  getItemRepairCost,
  getItemSpaceCost,
  getItemSpaceSpec,
  getPlayerTotalRepairCost,
  getUsedInventorySpace,
  isHeavyShieldItem,
  rollMobDropRarity,
  syncPotionsToGrid,
} from './classes.ts';
import {
  EXCHANGE_GOLD_PER_ETHER,
  WORLD_NPCS,
  getNpcById,
  getNpcShopSkills,
  getQuestById,
} from './npcs.ts';
import {
  SKILL_MASTERY_MAX,
  getIncantationForMastery,
  getSkillById,
  getSkillCastAnchor,
  getSkillPurchaseCost,
  getStarterSkillsForClass,
  pickSkillBookForDrop,
  xpForNextSkillMastery,
} from './skills.ts';
import type {
  Attributes,
  CraftingMaterialId,
  DungeonInstance,
  DungeonZoneId,
  EnemyEntity,
  EnemyType,
  GameMode,
  GameSnapshot,
  HeroClassId,
  Item,
  ItemSlot,
  NpcDefinition,
  PlayerEntity,
  PlayerInput,
  PotionKind,
  QuickbarSlotEntry,
  SavedWorldState,
  SkillDefinition,
  SkillElement,
  StatUpgradeKey,
  StatusEffectId,
  VisualEffect,
} from './types.ts';
import {
  DUNGEON_MAP_SIZE,
  DUNGEON_ZONES,
  type DungeonZoneConfig,
  MAP_HEIGHT,
  MAP_WIDTH,
  MAX_DUNGEONS_PER_ZONE,
  OCEAN_WATER_Y,
  SAFE_CITIES,
  TILE_CHEST,
  TILE_SHRINE,
  TILE_SIZE,
  TILE_WAYSTONE,
  TOWN_SPAWN_TX,
  TOWN_SPAWN_TY,
  WORLD_WAYSTONES,
  createWorldMap,
  findDungeonSpawnSpot,
  generateDungeonLayout,
  getBuildingAt,
  getDetailedBiomeAt,
  getSafeCityAt,
  getSimGroundHeightForWorld,
  getTerrainElevationAtTile,
  getZoneSuggestedLevel,
  isInTown,
  isTileSolid,
} from './worldMap.ts';
import {
  BIOME_PROGRESSION_ORDER,
  getBiomeForDungeonZone,
  getRegionTierIndex,
  getRegionUnlockRequirement,
  isRegionUnlockedForPlayer,
  syncPlayerUnlockedRegions,
  unlockNextRegionAfterBoss,
} from './progression.ts';

let uidCounter = 1;
function nextId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${uidCounter}_${Math.floor(Math.random() * 999)}`;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function dist(x1: number, y1: number, x2: number, y2: number): number {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function xpForNextLevel(level: number): number {
  const lv = Math.max(1, level);
  return Math.floor(150 * Math.pow(lv, 1.75));
}

// 1 Three.js world unit = 24 simulation px (SIM_TILE_WORLD_UNITS = 2.0, TILE_SIZE = 48)
const WORLD_UNIT_IN_SIM = TILE_SIZE / 2;
const WILD_SPAWN_RADIUS_SIM = 120 * WORLD_UNIT_IN_SIM; // 120 world units (2880 sim px)
const WILD_DESPAWN_RADIUS_SIM = 160 * WORLD_UNIT_IN_SIM; // 160 world units (3840 sim px)
const ENTITY_HIBERNATE_RADIUS_SIM = 100 * WORLD_UNIT_IN_SIM; // 100 world units (2400 sim px)
const LOOT_MAGNET_RADIUS_SIM = 3.5 * WORLD_UNIT_IN_SIM; // 3.5 world units (84 sim px)
const LOOT_COLLECT_RADIUS_SIM = 22;

const ALL_EQUIPMENT_SLOTS: ItemSlot[] = [
  'weapon',
  'shield',
  'helmet',
  'shoulders',
  'armor',
  'gloves',
  'belt',
  'pants',
  'boots',
  'ring',
  'ring2',
  'amulet',
];

function emptyEquipment(): PlayerEntity['equipment'] {
  return {
    weapon: null,
    shield: null,
    helmet: null,
    shoulders: null,
    armor: null,
    gloves: null,
    belt: null,
    pants: null,
    boots: null,
    ring: null,
    ring2: null,
    amulet: null,
  };
}

function getEquippedItemsList(p: PlayerEntity): Item[] {
  const list: Item[] = [];
  for (const slot of ALL_EQUIPMENT_SLOTS) {
    const it = p.equipment[slot];
    if (it) list.push(it);
  }
  return list;
}

export function getEffectiveAttributes(p: PlayerEntity): Attributes {
  const eqItems = getEquippedItemsList(p);
  let strB = 0;
  let agiB = 0;
  let intB = 0;
  let vitB = 0;
  for (const item of eqItems) {
    strB += item.stats.str ?? 0;
    agiB += item.stats.agi ?? 0;
    intB += item.stats.int ?? 0;
    vitB += item.stats.vit ?? 0;
    for (const enc of item.enchantments ?? []) {
      strB += enc.bonusStr ?? 0;
      agiB += enc.bonusAgi ?? 0;
      intB += enc.bonusInt ?? 0;
      vitB += enc.bonusVit ?? 0;
    }
  }
  return {
    str: p.attributes.str + strB,
    agi: p.attributes.agi + agiB,
    int: p.attributes.int + intB,
    vit: p.attributes.vit + vitB,
  };
}

export function getDerivedStats(p: PlayerEntity) {
  const cls = HERO_CLASSES[p.classId];
  const attr = getEffectiveAttributes(p);
  const eqItems = getEquippedItemsList(p);

  let eqPower = 0;
  let eqArmor = 0;
  let eqBonusHp = 0;
  let eqBonusMp = 0;
  let eqCritPct = 0;
  let lifeStealPct = 0;
  let eqSpeed = 0;

  for (const item of eqItems) {
    const isBrokenWeapon =
      item.slot === 'weapon' &&
      typeof item.durability === 'number' &&
      item.durability <= 0;
    const weaponPowMult = isBrokenWeapon ? 0.25 : 1;
    eqPower += Math.round(item.powerBonus * weaponPowMult);
    eqArmor += item.armorBonus;
    for (const enc of item.enchantments ?? []) {
      eqPower += Math.round((enc.bonusPower ?? 0) * weaponPowMult);
      eqArmor += enc.bonusArmor ?? 0;
      eqBonusHp += enc.bonusHp ?? 0;
      eqBonusMp += enc.bonusMp ?? 0;
      eqCritPct += enc.critPct ?? 0;
      lifeStealPct += enc.lifeStealPct ?? 0;
      eqSpeed += enc.speedBonus ?? 0;
    }
  }

  const isVanguard = p.classId === 'vanguard';
  const isFortified = p.statuses.some((s) => s.id === 'fortify');

  const maxHp = Math.round(
    cls.baseHp +
      p.bonusHpPoints * (isVanguard ? 24 : 20) +
      attr.vit * (isVanguard ? 10 : 8) +
      (p.level - 1) * (isVanguard ? 10 : 8) +
      eqBonusHp
  );
  const maxMp = Math.round(
    cls.baseMp + p.bonusMpPoints * 14 + attr.int * 5 + (p.level - 1) * 4 + eqBonusMp
  );
  const maxEnergy = Math.round(
    cls.baseEnergy + p.bonusEnergyPoints * 10 + attr.agi * 1.5 + (p.level - 1) * 1.5
  );
  const mpRegen = cls.mpRegen * 0.55 + p.bonusMpPoints * 0.14 + Math.min(5, attr.int * 0.035);
  const energyRegen = cls.energyRegen + p.bonusEnergyPoints * 0.6 + attr.agi * 0.45;
  const physicalPower = Math.round(12 + attr.str * 2.4 + attr.agi * 0.8 + eqPower);
  const spellPower = Math.round(14 + attr.int * 2.6 + eqPower);
  const rawArmor =
    attr.vit * (isVanguard ? 1.15 : 0.75) +
    attr.str * 0.4 +
    p.bonusHpPoints * (isVanguard ? 1.4 : 0.9) +
    eqArmor;
  const armor = Math.round(rawArmor * (isVanguard ? 1.25 : 1) * (isFortified ? 1.28 : 1));
  const critChance = clamp(0.06 + attr.agi * 0.006 + eqCritPct / 100, 0.05, 0.8);
  const hasHaste = p.statuses.some((s) => s.id === 'haste');
  const moveSpeed = Math.min(305, cls.baseSpeed + attr.agi * 0.35 + eqSpeed) * (hasHaste ? 1.32 : 1);
  const damageReductionPct = (isVanguard ? 0.14 : 0) + (isFortified ? 0.24 : 0);
  const thornsReflectPct = (isVanguard ? 0.14 : 0) + (isFortified ? 0.26 : 0);
  const aggroWeight = isVanguard ? (isFortified ? 2.0 : 1.65) : 1.0;

  return {
    attr,
    maxHp,
    maxMp,
    maxEnergy,
    mpRegen,
    energyRegen,
    physicalPower,
    spellPower,
    armor,
    critChance,
    lifeStealPct: clamp(lifeStealPct, 0, 24),
    moveSpeed,
    damageReductionPct,
    thornsReflectPct,
    aggroWeight,
  };
}

function initStarterSkillMaps(classId: HeroClassId) {
  const starters = getStarterSkillsForClass(classId);
  const learnedSkills: string[] = [];
  const skillMastery: Record<string, number> = {};
  const skillMasteryXp: Record<string, number> = {};
  const skillCooldowns: Record<string, number> = {};
  for (const sk of starters) {
    learnedSkills.push(sk.id);
    skillMastery[sk.id] = 0;
    skillMasteryXp[sk.id] = 0;
    skillCooldowns[sk.id] = 0;
  }
  return { learnedSkills, skillMastery, skillMasteryXp, skillCooldowns };
}

function initStarterQuickbar(learnedSkills: string[]): (QuickbarSlotEntry | null)[] {
  const bar: (QuickbarSlotEntry | null)[] = Array(9).fill(null);
  for (let i = 0; i < Math.min(4, learnedSkills.length); i++) {
    bar[i] = { kind: 'skill', skillId: learnedSkills[i] };
  }
  bar[4] = { kind: 'potion', potionKind: 'hp' };
  bar[5] = { kind: 'potion', potionKind: 'mp' };
  if (!bar[3]) {
    bar[3] = { kind: 'potion', potionKind: 'energy' };
  } else {
    bar[6] = { kind: 'potion', potionKind: 'energy' };
  }
  return bar;
}

export function getNearbyNpc(p: PlayerEntity, maxDist = 115): NpcDefinition | null {
  let best: NpcDefinition | null = null;
  let bestDist = maxDist;
  for (const npc of WORLD_NPCS) {
    const nx = npc.tx * TILE_SIZE + TILE_SIZE / 2;
    const ny = npc.ty * TILE_SIZE + TILE_SIZE / 2;
    const d = Math.hypot(p.x - nx, p.y - ny);
    if (d <= bestDist) {
      bestDist = d;
      best = npc;
    }
  }
  return best;
}

export function createPlayer(
  id: string,
  slotIndex: number,
  name: string,
  classId: HeroClassId
): PlayerEntity {
  const cls = HERO_CLASSES[classId];
  const spawnX = (TOWN_SPAWN_TX + (slotIndex % 2) * 2 - 1) * TILE_SIZE + TILE_SIZE / 2;
  const spawnY = (TOWN_SPAWN_TY + Math.floor(slotIndex / 2) * 2) * TILE_SIZE + TILE_SIZE / 2;
  const { learnedSkills, skillMastery, skillMasteryXp, skillCooldowns } =
    initStarterSkillMaps(classId);

  const player: PlayerEntity = {
    id,
    slotIndex,
    name: name.slice(0, 16) || `Héroe ${slotIndex + 1}`,
    classId,
    x: spawnX,
    y: spawnY,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    facingX: 1,
    facingY: 0,
    hp: cls.baseHp,
    maxHp: cls.baseHp,
    mp: cls.baseMp,
    maxMp: cls.baseMp,
    mpRegenDelay: 0,
    energy: cls.baseEnergy,
    maxEnergy: cls.baseEnergy,
    shield: 0,
    level: 1,
    xp: 0,
    xpToNext: xpForNextLevel(1),
    statPoints: 0,
    masteryPoints: 0,
    bonusHpPoints: 0,
    bonusMpPoints: 0,
    bonusEnergyPoints: 0,
    skillMastery,
    skillMasteryXp,
    learnedSkills,
    quickbar: initStarterQuickbar(learnedSkills),
    pendingCast: null,
    activeChannel: null,
    gold: 60,
    etherCoins: 5,
    kills: 0,
    deaths: 0,
    respawnTimer: 0,
    attributes: { ...cls.baseAttributes },
    equipment: emptyEquipment(),
    inventory: [],
    hpPotions: 3,
    mpPotions: 3,
    energyPotions: 2,
    materials: {},
    registeredGuilds: [],
    discoveredWaystones: ['ws_town'],
    activeQuests: [],
    completedQuestIds: [],
    skillCooldowns,
    basicCooldown: 0,
    basicComboStep: 0,
    jumpCooldown: 0,
    potionCooldown: 0,
    statuses: [],
    hitFlash: 0,
    animTimer: 0,
    invulnTimer: 0,
    lastSafeCityId: SAFE_CITIES[0].id,
    activeDungeonId: null,
    returnX: undefined,
    returnY: undefined,
    escapeScrolls: 0,
    unlockedRegions: ['meadows'],
  };
  syncPlayerUnlockedRegions(player);
  const d = getDerivedStats(player);
  player.maxHp = d.maxHp;
  player.hp = d.maxHp;
  player.maxMp = d.maxMp;
  player.mp = d.maxMp;
  player.maxEnergy = d.maxEnergy;
  player.energy = d.maxEnergy;
  syncPotionsToGrid(player);
  return player;
}

function clampInt(raw: unknown, fallback: number, min: number, max: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(raw)));
}

function sanitizeSavedItem(raw: unknown, expectedSlot?: ItemSlot): Item | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const validSlots = new Set<ItemSlot>(ALL_EQUIPMENT_SLOTS);
  let slot: ItemSlot =
    typeof obj.slot === 'string' && validSlots.has(obj.slot as ItemSlot)
      ? (obj.slot as ItemSlot)
      : expectedSlot ?? 'weapon';
  if (expectedSlot) {
    const ringCompatible =
      (expectedSlot === 'ring' || expectedSlot === 'ring2') &&
      (slot === 'ring' || slot === 'ring2');
    if (ringCompatible) {
      slot = expectedSlot;
    } else if (slot !== expectedSlot) {
      return null;
    }
  }

  const validRarities = new Set(['common', 'magic', 'rare', 'epic', 'legendary', 'relic']);
  const rarity = (typeof obj.rarity === 'string' && validRarities.has(obj.rarity)
    ? obj.rarity
    : 'common') as Item['rarity'];
  const rawStats = (obj.stats && typeof obj.stats === 'object' ? obj.stats : {}) as Record<string, unknown>;
  const enchantments: NonNullable<Item['enchantments']> = [];
  if (Array.isArray(obj.enchantments)) {
    for (const e of obj.enchantments.slice(0, 6)) {
      if (!e || typeof e !== 'object') continue;
      const eo = e as Record<string, unknown>;
      if (typeof eo.id !== 'string' || typeof eo.label !== 'string') continue;
      enchantments.push({
        id: eo.id as NonNullable<Item['enchantments']>[number]['id'],
        label: eo.label.slice(0, 32),
        bonusStr: typeof eo.bonusStr === 'number' ? clampInt(eo.bonusStr, 0, 0, 500000) : undefined,
        bonusAgi: typeof eo.bonusAgi === 'number' ? clampInt(eo.bonusAgi, 0, 0, 500000) : undefined,
        bonusInt: typeof eo.bonusInt === 'number' ? clampInt(eo.bonusInt, 0, 0, 500000) : undefined,
        bonusVit: typeof eo.bonusVit === 'number' ? clampInt(eo.bonusVit, 0, 0, 500000) : undefined,
        bonusPower: typeof eo.bonusPower === 'number' ? clampInt(eo.bonusPower, 0, 0, 2000000) : undefined,
        bonusArmor: typeof eo.bonusArmor === 'number' ? clampInt(eo.bonusArmor, 0, 0, 2000000) : undefined,
        bonusHp: typeof eo.bonusHp === 'number' ? clampInt(eo.bonusHp, 0, 0, 5000000) : undefined,
        bonusMp: typeof eo.bonusMp === 'number' ? clampInt(eo.bonusMp, 0, 0, 5000000) : undefined,
        critPct: typeof eo.critPct === 'number' ? clampInt(eo.critPct, 0, 0, 50) : undefined,
        lifeStealPct: typeof eo.lifeStealPct === 'number' ? clampInt(eo.lifeStealPct, 0, 0, 25) : undefined,
        speedBonus: typeof eo.speedBonus === 'number' ? clampInt(eo.speedBonus, 0, 0, 120) : undefined,
      });
    }
  }

  const classRes =
    obj.classRestriction === 'knight' ||
    obj.classRestriction === 'vanguard' ||
    obj.classRestriction === 'mage' ||
    obj.classRestriction === 'healer' ||
    obj.classRestriction === 'all'
      ? obj.classRestriction
      : 'all';

  const lv = clampInt(obj.level, 1, 1, 1000000);
  const reqLv = clampInt(obj.requiredLevel, lv, 1, 1000000);

  return ensureItemDurability({
    id: typeof obj.id === 'string' && obj.id.length > 0 ? obj.id.slice(0, 48) : nextId('itm'),
    name: typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 48) : 'Objeto Antiguo',
    slot,
    rarity,
    level: lv,
    requiredLevel: reqLv,
    classRestriction: classRes,
    enchantLevel: clampInt(obj.enchantLevel, 0, 0, 15),
    enchantments: enchantments.length > 0 ? enchantments : undefined,
    stats: {
      str: typeof rawStats.str === 'number' ? clampInt(rawStats.str, 0, 0, 500000) : undefined,
      agi: typeof rawStats.agi === 'number' ? clampInt(rawStats.agi, 0, 0, 500000) : undefined,
      int: typeof rawStats.int === 'number' ? clampInt(rawStats.int, 0, 0, 500000) : undefined,
      vit: typeof rawStats.vit === 'number' ? clampInt(rawStats.vit, 0, 0, 500000) : undefined,
    },
    powerBonus: clampInt(obj.powerBonus, 0, 0, 2000000),
    armorBonus: clampInt(obj.armorBonus, 0, 0, 2000000),
    description: typeof obj.description === 'string' ? obj.description.slice(0, 160) : '',
    gridW: typeof obj.gridW === 'number' ? clampInt(obj.gridW, 1, 1, 4) : undefined,
    gridH: typeof obj.gridH === 'number' ? clampInt(obj.gridH, 1, 1, 4) : undefined,
    gridX: typeof obj.gridX === 'number' ? clampInt(obj.gridX, 0, 0, INVENTORY_GRID_COLS - 1) : undefined,
    gridY: typeof obj.gridY === 'number' ? clampInt(obj.gridY, 0, 0, INVENTORY_GRID_ROWS - 1) : undefined,
    durability: typeof obj.durability === 'number' && Number.isFinite(obj.durability) ? Math.max(0, Math.round(obj.durability)) : undefined,
    maxDurability: typeof obj.maxDurability === 'number' && Number.isFinite(obj.maxDurability) ? Math.max(20, Math.round(obj.maxDurability)) : undefined,
    isHeavyShield: typeof obj.isHeavyShield === 'boolean' ? obj.isHeavyShield : undefined,
    itemKind: 'equipment',
  });
}

export function sanitizeSavedPlayer(
  raw: unknown,
  id: string,
  slotIndex: number,
  preserveWorldCoords = false
): PlayerEntity {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const classId: HeroClassId =
    obj.classId === 'knight' ||
    obj.classId === 'vanguard' ||
    obj.classId === 'mage' ||
    obj.classId === 'healer'
      ? obj.classId
      : 'knight';
  const rawName = typeof obj.name === 'string' ? obj.name.replace(/[\r\n\t<>]/g, ' ').trim() : '';
  const base = createPlayer(id, slotIndex, rawName || `Héroe ${slotIndex + 1}`, classId);
  const cls = HERO_CLASSES[classId];

  base.level = clampInt(obj.level, 1, 1, 1000000);
  base.xpToNext = xpForNextLevel(base.level);
  base.xp = clampInt(obj.xp, 0, 0, Math.max(0, base.xpToNext * 2));
  base.statPoints = clampInt(obj.statPoints, 0, 0, 2000000);
  base.masteryPoints = clampInt(obj.masteryPoints, 0, 0, 2000000);
  base.bonusHpPoints = clampInt(obj.bonusHpPoints, 0, 0, 2000000);
  base.bonusMpPoints = clampInt(obj.bonusMpPoints, 0, 0, 2000000);
  base.bonusEnergyPoints = clampInt(obj.bonusEnergyPoints, 0, 0, 2000000);
  base.gold = clampInt(obj.gold, 60, 0, 2000000000);
  base.etherCoins = clampInt(obj.etherCoins, 5, 0, 100000000);
  base.kills = clampInt(obj.kills, 0, 0, 100000000);
  base.deaths = clampInt(obj.deaths, 0, 0, 10000000);

  const rawAttr = (obj.attributes && typeof obj.attributes === 'object' ? obj.attributes : {}) as Record<string, unknown>;
  base.attributes = {
    str: clampInt(rawAttr.str, cls.baseAttributes.str, cls.baseAttributes.str, 2000000),
    agi: clampInt(rawAttr.agi, cls.baseAttributes.agi, cls.baseAttributes.agi, 2000000),
    int: clampInt(rawAttr.int, cls.baseAttributes.int, cls.baseAttributes.int, 2000000),
    vit: clampInt(rawAttr.vit, cls.baseAttributes.vit, cls.baseAttributes.vit, 2000000),
  };

  if (Array.isArray(obj.learnedSkills)) {
    const allowed = new Set(base.learnedSkills);
    for (const sid of obj.learnedSkills) {
      if (typeof sid !== 'string') continue;
      const sk = getSkillById(sid);
      if (sk && sk.classId === classId) {
        allowed.add(sid);
      }
    }
    base.learnedSkills = Array.from(allowed);
  }

  const rawMast = (obj.skillMastery && typeof obj.skillMastery === 'object'
    ? obj.skillMastery
    : {}) as Record<string, unknown>;
  const rawMastXp = (obj.skillMasteryXp && typeof obj.skillMasteryXp === 'object'
    ? obj.skillMasteryXp
    : {}) as Record<string, unknown>;
  for (const sid of base.learnedSkills) {
    base.skillMastery[sid] = clampInt(rawMast[sid], 0, 0, SKILL_MASTERY_MAX);
    base.skillMasteryXp[sid] = clampInt(rawMastXp[sid], 0, 0, 1000000);
    if (base.skillCooldowns[sid] === undefined) base.skillCooldowns[sid] = 0;
  }

  if (Array.isArray(obj.quickbar)) {
    const nextBar: (QuickbarSlotEntry | null)[] = Array(9).fill(null);
    for (let i = 0; i < 9; i++) {
      const entry = obj.quickbar[i] as Record<string, unknown> | null | undefined;
      if (!entry || typeof entry !== 'object') continue;
      if (
        entry.kind === 'skill' &&
        typeof entry.skillId === 'string' &&
        base.learnedSkills.includes(entry.skillId)
      ) {
        nextBar[i] = { kind: 'skill', skillId: entry.skillId };
      } else if (
        entry.kind === 'potion' &&
        (entry.potionKind === 'hp' ||
          entry.potionKind === 'mp' ||
          entry.potionKind === 'energy' ||
          entry.potionKind === 'escape')
      ) {
        nextBar[i] = { kind: 'potion', potionKind: entry.potionKind };
      }
    }
    base.quickbar = nextBar;
  }

  const rawEq = (obj.equipment && typeof obj.equipment === 'object' ? obj.equipment : {}) as Record<string, unknown>;
  base.equipment = {
    weapon: sanitizeSavedItem(rawEq.weapon, 'weapon'),
    shield: sanitizeSavedItem(rawEq.shield, 'shield'),
    helmet: sanitizeSavedItem(rawEq.helmet, 'helmet'),
    shoulders: sanitizeSavedItem(rawEq.shoulders, 'shoulders'),
    armor: sanitizeSavedItem(rawEq.armor, 'armor'),
    gloves: sanitizeSavedItem(rawEq.gloves, 'gloves'),
    belt: sanitizeSavedItem(rawEq.belt, 'belt'),
    pants: sanitizeSavedItem(rawEq.pants, 'pants'),
    boots: sanitizeSavedItem(rawEq.boots, 'boots'),
    ring: sanitizeSavedItem(rawEq.ring, 'ring'),
    ring2: sanitizeSavedItem(rawEq.ring2, 'ring2'),
    amulet: sanitizeSavedItem(rawEq.amulet, 'amulet'),
  };

  base.inventory = [];
  if (Array.isArray(obj.inventory)) {
    for (const rawIt of obj.inventory.slice(0, MAX_INVENTORY_SPACE)) {
      if (!rawIt || typeof rawIt !== 'object') continue;
      if ((rawIt as Record<string, unknown>).itemKind === 'potion') continue;
      const clean = sanitizeSavedItem(rawIt);
      if (clean) base.inventory.push(clean);
    }
  }
  base.hpPotions = clampInt(obj.hpPotions, 3, 0, 999);
  base.mpPotions = clampInt(obj.mpPotions, 3, 0, 999);
  base.energyPotions = clampInt(obj.energyPotions, 2, 0, 999);
  base.escapeScrolls = clampInt(obj.escapeScrolls, 0, 0, 999);

  if (obj.materials && typeof obj.materials === 'object') {
    const mats: Record<string, number> = {};
    for (const [k, v] of Object.entries(obj.materials as Record<string, unknown>)) {
      if (k in CRAFTING_MATERIALS) {
        const amt = clampInt(v, 0, 0, 99999);
        if (amt > 0) mats[k] = amt;
      }
    }
    base.materials = mats;
  }

  if (Array.isArray(obj.registeredGuilds)) {
    base.registeredGuilds = Array.from(
      new Set(obj.registeredGuilds.filter((g): g is string => typeof g === 'string' && g.length <= 40))
    ).slice(0, 20);
  }
  if (Array.isArray(obj.discoveredWaystones)) {
    const validWs = new Set(WORLD_WAYSTONES.map((w) => w.id));
    const wsList = obj.discoveredWaystones.filter(
      (w): w is string => typeof w === 'string' && validWs.has(w)
    );
    base.discoveredWaystones = Array.from(new Set(['ws_town', ...wsList]));
  }
  if (Array.isArray(obj.unlockedRegions)) {
    const validBiomes = new Set<string>(BIOME_PROGRESSION_ORDER);
    const list = obj.unlockedRegions.filter(
      (r): r is string => typeof r === 'string' && validBiomes.has(r)
    );
    base.unlockedRegions = Array.from(new Set(['meadows', ...list]));
  }
  syncPlayerUnlockedRegions(base);
  if (Array.isArray(obj.completedQuestIds)) {
    base.completedQuestIds = Array.from(
      new Set(
        obj.completedQuestIds.filter(
          (qid): qid is string => typeof qid === 'string' && Boolean(getQuestById(qid))
        )
      )
    ).slice(0, 200);
  }
  if (Array.isArray(obj.activeQuests)) {
    const quests: PlayerEntity['activeQuests'] = [];
    for (const aq of obj.activeQuests.slice(0, 25)) {
      if (!aq || typeof aq !== 'object') continue;
      const qo = aq as Record<string, unknown>;
      if (typeof qo.questId !== 'string') continue;
      const qDef = getQuestById(qo.questId);
      if (!qDef) continue;
      const target = qDef.targetCount;
      const progress = clampInt(qo.progress, 0, 0, target);
      quests.push({
        questId: qo.questId,
        progress,
        target,
        completed: progress >= target,
      });
    }
    base.activeQuests = quests;
  }

  const cityExists =
    typeof obj.lastSafeCityId === 'string' &&
    SAFE_CITIES.some((c) => c.id === obj.lastSafeCityId);
  base.lastSafeCityId = cityExists ? (obj.lastSafeCityId as string) : SAFE_CITIES[0].id;
  const safeCity = SAFE_CITIES.find((c) => c.id === base.lastSafeCityId) ?? SAFE_CITIES[0];

  const maxW = MAP_WIDTH * TILE_SIZE;
  const maxH = MAP_HEIGHT * TILE_SIZE;
  const wasInDungeon = typeof obj.activeDungeonId === 'string' && obj.activeDungeonId.length > 0;
  if (preserveWorldCoords) {
    const candX = wasInDungeon ? obj.returnX : obj.x;
    const candY = wasInDungeon ? obj.returnY : obj.y;
    let validSpot = false;
    if (
      typeof candX === 'number' &&
      typeof candY === 'number' &&
      Number.isFinite(candX) &&
      Number.isFinite(candY) &&
      candX > TILE_SIZE * 2 &&
      candX < maxW - TILE_SIZE * 2 &&
      candY > TILE_SIZE * 2 &&
      candY < maxH - TILE_SIZE * 2
    ) {
      const worldMap = createWorldMap().map;
      const ctx = Math.floor(candX / TILE_SIZE);
      const cty = Math.floor(candY / TILE_SIZE);
      const t = worldMap.tiles[cty * worldMap.width + ctx];
      if (!isTileSolid(t) && t !== TILE_CHEST && getTerrainElevationAtTile(ctx + 0.5, cty + 0.5) > OCEAN_WATER_Y + 0.08) {
        validSpot = true;
      }
    }
    if (validSpot) {
      base.x = candX as number;
      base.y = candY as number;
    } else {
      base.x = safeCity.centerTx * TILE_SIZE + TILE_SIZE / 2;
      base.y = safeCity.centerTy * TILE_SIZE + TILE_SIZE / 2;
    }
  } else {
    base.x = safeCity.centerTx * TILE_SIZE + TILE_SIZE / 2;
    base.y = safeCity.centerTy * TILE_SIZE + TILE_SIZE / 2;
  }

  ensureInventoryGridLayout(base);
  syncPotionsToGrid(base);

  const d = getDerivedStats(base);
  base.maxHp = d.maxHp;
  base.maxMp = d.maxMp;
  base.maxEnergy = d.maxEnergy;
  base.hp = typeof obj.hp === 'number' && obj.hp > 0 ? Math.min(d.maxHp, Math.round(obj.hp)) : d.maxHp;
  base.mp = typeof obj.mp === 'number' && obj.mp >= 0 ? Math.min(d.maxMp, Math.round(obj.mp)) : d.maxMp;
  base.energy =
    typeof obj.energy === 'number' && obj.energy >= 0
      ? Math.min(d.maxEnergy, Math.round(obj.energy))
      : d.maxEnergy;

  return base;
}

interface NamedEliteProfile {
  title: string;
  element: 'fire' | 'ice' | 'lightning' | 'shadow' | 'wind';
}

const NAMED_ELITE_PROFILES: NamedEliteProfile[] = [
  { title: 'Igneo, Señor de las Cenizas', element: 'fire' },
  { title: 'Glaciar, Soberana del Cero', element: 'ice' },
  { title: 'Raijin, Furia del Relámpago', element: 'lightning' },
  { title: 'Kurogane, Sombra Abisal', element: 'shadow' },
  { title: 'Tempesta, Filo del Huracán', element: 'wind' },
  { title: 'Aurelia, Llama Carmesí', element: 'fire' },
  { title: 'Vortex, Señor de la Tormenta', element: 'lightning' },
];

function createEnemy(
  spawnIndex: number,
  type: EnemyType,
  tx: number,
  ty: number,
  level: number,
  options?: { customName?: string; dungeonId?: string; isSummoned?: boolean }
): EnemyEntity {
  const lv = Math.max(1, Math.round(level));
  // Controlled polynomial curves:
  // Common (~44 base HP): Lv.30 ~1,040 HP, Lv.500 ~36,300 HP, Lv.1900 ~250,000 HP
  // Rey Demonio Lv.2000 (400 base HP): ~2,050,000 HP
  const hpScale = 1 + 0.305 * Math.pow(Math.max(0, lv - 1), 1.28);
  const dmgScale = 1 + 0.42 * Math.pow(Math.max(0, lv - 1), 0.96);
  const x = tx * TILE_SIZE + TILE_SIZE / 2;
  const y = ty * TILE_SIZE + TILE_SIZE / 2;

  const presets: Record<
    EnemyType,
    {
      name: string;
      hp: number;
      dmg: number;
      speed: number;
      range: number;
      isBoss: boolean;
      isFlying: boolean;
      z: number;
      defaultElement?: EnemyEntity['spellElement'];
    }
  > = {
    slime: { name: 'Limo Gelatínoso', hp: 30, dmg: 6, speed: 74, range: 30, isBoss: false, isFlying: false, z: 0 },
    mimic: { name: 'Mímico Voraz', hp: 46, dmg: 12, speed: 86, range: 36, isBoss: false, isFlying: false, z: 0 },
    wolf: { name: 'Lobo Salvaje', hp: 34, dmg: 7, speed: 112, range: 34, isBoss: false, isFlying: false, z: 0 },
    fenrir: { name: 'Fenrir Glacial', hp: 52, dmg: 13, speed: 122, range: 40, isBoss: false, isFlying: false, z: 0, defaultElement: 'ice' },
    tiger: { name: 'Tigre Espectral', hp: 42, dmg: 11, speed: 124, range: 38, isBoss: false, isFlying: false, z: 0 },
    boar: { name: 'Jabalí Acorazado', hp: 40, dmg: 9, speed: 98, range: 36, isBoss: false, isFlying: false, z: 0 },
    spider: { name: 'Araña Gigante', hp: 35, dmg: 8, speed: 114, range: 34, isBoss: false, isFlying: false, z: 0 },
    scorpion: { name: 'Escorpión Abisal', hp: 46, dmg: 11, speed: 94, range: 40, isBoss: false, isFlying: false, z: 0 },
    wasp: { name: 'Avispa Infernal', hp: 34, dmg: 8, speed: 130, range: 195, isBoss: false, isFlying: true, z: 54 },
    goblin: { name: 'Saqueador Goblin', hp: 38, dmg: 8, speed: 94, range: 34, isBoss: false, isFlying: false, z: 0 },
    kobold: { name: 'Kóbold Explorador', hp: 36, dmg: 8, speed: 104, range: 34, isBoss: false, isFlying: false, z: 0 },
    orc: { name: 'Orco Berserker', hp: 50, dmg: 13, speed: 84, range: 42, isBoss: false, isFlying: false, z: 0 },
    lizardman: { name: 'Hombre Lagarto', hp: 45, dmg: 11, speed: 96, range: 44, isBoss: false, isFlying: false, z: 0 },
    archer: { name: 'Arquero Óseo', hp: 34, dmg: 9, speed: 78, range: 230, isBoss: false, isFlying: false, z: 0 },
    skeleton: { name: 'Esqueleto Guerrero', hp: 38, dmg: 9, speed: 88, range: 36, isBoss: false, isFlying: false, z: 0 },
    lich: { name: 'Liche Supremo', hp: 54, dmg: 14, speed: 76, range: 265, isBoss: false, isFlying: false, z: 0, defaultElement: 'shadow' },
    dark_knight: { name: 'Caballero Oscuro', hp: 56, dmg: 14, speed: 86, range: 44, isBoss: false, isFlying: false, z: 0 },
    wraith: { name: 'Espectro Sombrío', hp: 42, dmg: 11, speed: 106, range: 230, isBoss: false, isFlying: false, z: 0, defaultElement: 'shadow' },
    necromancer: { name: 'Nigromante', hp: 44, dmg: 11, speed: 72, range: 250, isBoss: false, isFlying: false, z: 0 },
    golem: { name: 'Gólem de Ceniza', hp: 54, dmg: 12, speed: 62, range: 42, isBoss: false, isFlying: false, z: 0 },
    elemental: { name: 'Elemental Arcano', hp: 48, dmg: 13, speed: 84, range: 250, isBoss: false, isFlying: false, z: 0, defaultElement: 'lightning' },
    treant: { name: 'Ent Ancestral', hp: 56, dmg: 13, speed: 58, range: 46, isBoss: false, isFlying: false, z: 0 },
    raven: { name: 'Cuervo Siniestro', hp: 32, dmg: 8, speed: 128, range: 210, isBoss: false, isFlying: true, z: 58 },
    gargoyle: { name: 'Gárgola de Obsidiana', hp: 48, dmg: 12, speed: 92, range: 225, isBoss: false, isFlying: true, z: 76 },
    wyvern: { name: 'Guiverno Alado', hp: 56, dmg: 15, speed: 102, range: 250, isBoss: false, isFlying: true, z: 96 },
    dragon: { name: 'Dragón Ancestral', hp: 195, dmg: 19, speed: 90, range: 280, isBoss: true, isFlying: true, z: 115 },
    chimera: { name: 'Quimera del Caos', hp: 58, dmg: 15, speed: 96, range: 245, isBoss: false, isFlying: false, z: 0, defaultElement: 'fire' },
    demon: { name: 'Demonio del Averno', hp: 56, dmg: 15, speed: 92, range: 240, isBoss: false, isFlying: false, z: 0, defaultElement: 'fire' },
    warden: { name: 'Guardián Abisal', hp: 175, dmg: 16, speed: 76, range: 220, isBoss: true, isFlying: false, z: 0 },
    demon_king: { name: 'Rey Demonio', hp: 400, dmg: 24, speed: 86, range: 265, isBoss: true, isFlying: false, z: 0, defaultElement: 'shadow' },
  };

  const p = presets[type];
  const isBoss = p.isBoss || (Boolean(options?.customName) && !options?.isSummoned);
  const isNamedElite = !options?.isSummoned && !options?.customName && !isBoss && Math.random() < 0.032;
  const eliteProfile = isNamedElite
    ? NAMED_ELITE_PROFILES[Math.floor(Math.random() * NAMED_ELITE_PROFILES.length)]
    : null;
  const dungeonHpBoost = options?.dungeonId ? (isBoss ? 1.25 : 1.15) : 1;
  const summonScale = options?.isSummoned ? 0.65 : 1;
  const bossOverrideMult = isBoss && !p.isBoss ? 3.5 : 1;
  const eliteHpMult = isNamedElite ? 2.65 : 1;
  const eliteDmgMult = isNamedElite ? 1.32 : isBoss && !p.isBoss ? 1.25 : 1;
  const maxHp = Math.round(
    p.hp * hpScale * dungeonHpBoost * eliteHpMult * bossOverrideMult * summonScale
  );

  const immuneElementsSet = new Set<SkillElement>();
  const immuneStatusesSet = new Set<StatusEffectId>();

  if (type === 'dragon' || type === 'wyvern' || type === 'demon' || type === 'chimera') {
    immuneElementsSet.add('fire');
    immuneStatusesSet.add('burn');
  }
  if (type === 'fenrir') {
    immuneElementsSet.add('ice');
    immuneStatusesSet.add('chill');
  }
  if (type === 'golem' || type === 'treant') {
    immuneElementsSet.add('poison');
    immuneStatusesSet.add('poison');
    immuneStatusesSet.add('stun');
  }
  if (type === 'necromancer' || type === 'lich' || type === 'wraith' || type === 'dark_knight' || type === 'demon_king') {
    immuneElementsSet.add('shadow');
    immuneElementsSet.add('poison');
    immuneStatusesSet.add('poison');
    if (type === 'wraith') {
      immuneElementsSet.add('physical');
    }
    if (type === 'demon_king') {
      immuneStatusesSet.add('stun');
    }
  }
  if (type === 'gargoyle') {
    immuneElementsSet.add('poison');
    immuneElementsSet.add('ice');
    immuneStatusesSet.add('poison');
    immuneStatusesSet.add('chill');
  }
  const resolvedElement =
    eliteProfile?.element ??
    (type === 'elemental'
      ? (['fire', 'ice', 'lightning', 'wind', 'shadow'] as const)[Math.abs(spawnIndex + lv) % 5]
      : p.defaultElement);
  if (eliteProfile) {
    if (eliteProfile.element === 'fire') {
      immuneElementsSet.add('fire');
      immuneStatusesSet.add('burn');
    } else if (eliteProfile.element === 'ice') {
      immuneElementsSet.add('ice');
      immuneStatusesSet.add('chill');
    } else if (eliteProfile.element === 'lightning') {
      immuneElementsSet.add('lightning');
      immuneStatusesSet.add('stun');
    } else if (eliteProfile.element === 'shadow') {
      immuneElementsSet.add('shadow');
      immuneElementsSet.add('poison');
      immuneStatusesSet.add('poison');
    }
  }

  const resistances: Partial<Record<SkillElement, number>> = {};
  if (type === 'slime') {
    resistances.physical = isNamedElite || isBoss ? 100 : 85;
    if (resistances.physical >= 100) immuneElementsSet.add('physical');
    resistances.fire = -60;
    resistances.water = -60;
    resistances.ice = -60;
    resistances.lightning = -60;
    resistances.wind = -60;
    resistances.earth = -60;
    resistances.arcane = -60;
    resistances.holy = -60;
  } else if (type === 'golem') {
    resistances.physical = 75;
    resistances.lightning = 75;
    resistances.poison = 100;
    resistances.fire = 45;
    resistances.water = -65;
    resistances.earth = -65;
  } else if (type === 'treant') {
    resistances.water = 70;
    resistances.earth = 70;
    resistances.poison = 100;
    resistances.physical = 25;
    resistances.fire = -100;
  } else if (type === 'skeleton' || type === 'archer') {
    resistances.shadow = 80;
    resistances.ice = 80;
    resistances.poison = 100;
    resistances.holy = -80;
    resistances.fire = -80;
  } else if (type === 'lich' || type === 'necromancer' || type === 'dark_knight' || type === 'wraith') {
    resistances.shadow = 100;
    resistances.ice = 80;
    resistances.poison = 100;
    resistances.holy = -80;
    resistances.fire = -80;
    if (type === 'wraith') {
      resistances.physical = 100;
    }
  } else if (type === 'dragon' || type === 'wyvern' || type === 'demon' || type === 'chimera') {
    resistances.fire = isBoss || isNamedElite ? 120 : 100;
    resistances.arcane = 50;
    resistances.lightning = 45;
    resistances.shadow = 45;
    resistances.physical = isBoss ? 30 : 20;
    resistances.ice = -65;
    resistances.water = -65;
    resistances.holy = type === 'demon' ? -70 : -35;
  } else if (type === 'warden') {
    resistances.shadow = 90;
    resistances.fire = 55;
    resistances.ice = 50;
    resistances.lightning = 50;
    resistances.arcane = 55;
    resistances.physical = 35;
    resistances.holy = -75;
  } else if (type === 'demon_king') {
    resistances.shadow = 120;
    resistances.poison = 100;
    resistances.fire = 60;
    resistances.ice = 55;
    resistances.lightning = 55;
    resistances.arcane = 60;
    resistances.physical = 45;
    resistances.holy = -70;
  } else if (type === 'gargoyle') {
    resistances.physical = 55;
    resistances.ice = 100;
    resistances.poison = 100;
    resistances.earth = -60;
    resistances.lightning = -50;
  } else if (type === 'spider' || type === 'scorpion') {
    resistances.poison = 75;
    resistances.fire = -50;
  } else if (type === 'lizardman') {
    resistances.water = 60;
    resistances.fire = 35;
    resistances.ice = -55;
    resistances.lightning = -55;
  } else if (type === 'boar' || type === 'orc') {
    resistances.physical = 25;
    resistances.lightning = -35;
    resistances.arcane = -35;
  }

  if (resolvedElement) {
    const elTag: SkillElement = resolvedElement;
    const eliteOrBoss = isBoss || isNamedElite;
    const ownVal = immuneElementsSet.has(elTag)
      ? eliteOrBoss
        ? 120
        : 100
      : eliteOrBoss
      ? 90
      : 80;
    resistances[elTag] = Math.max(resistances[elTag] ?? -100, ownVal);
    switch (elTag as SkillElement) {
      case 'fire':
        resistances.water = Math.min(resistances.water ?? 0, -70);
        resistances.ice = Math.min(resistances.ice ?? 0, -60);
        break;
      case 'ice':
        resistances.fire = Math.min(resistances.fire ?? 0, -70);
        break;
      case 'water':
        resistances.lightning = Math.min(resistances.lightning ?? 0, -70);
        resistances.earth = Math.min(resistances.earth ?? 0, -60);
        break;
      case 'lightning':
        resistances.earth = Math.min(resistances.earth ?? 0, -70);
        resistances.water = Math.max(resistances.water ?? 0, 60);
        break;
      case 'wind':
        resistances.earth = Math.min(resistances.earth ?? 0, -70);
        break;
      case 'earth':
        resistances.wind = Math.min(resistances.wind ?? 0, -70);
        break;
      case 'shadow':
        resistances.holy = Math.min(resistances.holy ?? 0, -75);
        break;
      default:
        break;
    }
  }

  for (const imm of immuneElementsSet) {
    if ((resistances[imm] ?? 0) < 100) {
      resistances[imm] = 100;
    }
  }

  return {
    id: nextId('enm'),
    spawnIndex,
    type,
    name: options?.customName ?? (eliteProfile ? eliteProfile.title : p.name),
    isBoss,
    isFlying: p.isFlying,
    isNamedElite,
    eliteTitle: eliteProfile?.title,
    spellElement: resolvedElement,
    isSummoned: Boolean(options?.isSummoned),
    summonCooldown: 5 + Math.random() * 4,
    immuneElements: immuneElementsSet.size > 0 ? Array.from(immuneElementsSet) : undefined,
    immuneStatuses: immuneStatusesSet.size > 0 ? Array.from(immuneStatusesSet) : undefined,
    resistances: Object.keys(resistances).length > 0 ? resistances : undefined,
    z: p.z,
    x,
    y,
    vx: 0,
    vy: 0,
    facingX: -1,
    facingY: 0,
    hp: maxHp,
    maxHp,
    damage: Math.round(p.dmg * dmgScale * eliteDmgMult * (options?.isSummoned ? 0.8 : 1)),
    speed: isNamedElite ? Math.round(p.speed * 1.1) : p.speed,
    range: isNamedElite || isBoss ? Math.max(p.range, 235) : p.range,
    level: lv,
    aiState: 'idle',
    aiTimer: Math.random() * 0.8,
    attackCooldown: 0.4,
    targetPlayerId: null,
    spawnX: x,
    spawnY: y,
    statuses: [],
    hitFlash: 0,
    animTimer: Math.random() * 5,
    bossPhase: 1,
    dungeonId: options?.dungeonId,
  };
}

interface RespawnJob {
  spawnIndex: number;
  timer: number;
}

interface WildSpawnSlot {
  spawnIndex: number;
  type: EnemyType;
  tx: number;
  ty: number;
  wx: number;
  wy: number;
  level: number;
}

export class RpgSimulation {
  public snapshot: GameSnapshot;
  public mapData = createWorldMap();
  private inputs = new Map<string, PlayerInput>();
  private shieldWearAcc = new Map<string, number>();
  private weaponSwingAcc = new Map<string, number>();
  private enemyWeaknessHits = new Map<string, number>();
  private respawnQueue: RespawnJob[] = [];
  private wildSpawnSlots: WildSpawnSlot[] = [];
  private wildRespawnBlockedUntil = new Map<number, number>();
  private maxWildEnemies = 25;
  private wildSpawnSyncTimer = 0;
  private lastBagFullWarnAt = new Map<string, number>();
  private lastBossChestWarnAt = new Map<string, number>();
  private lastBorderWarnAt = new Map<string, number>();
  private manualDropGrace = new Map<string, { playerId: string; until: number }>();
  private openedChestSet = new Set<string>();
  private playerDerivedCache = new Map<string, ReturnType<typeof getDerivedStats>>();
  private playerInTownCache = new Map<string, boolean>();
  private enemyByIdCache = new Map<string, EnemyEntity>();
  private herbRespawnQueue: { id: string; kind: 'herb_medicinal' | 'herb_mana' | 'herb_vigor'; x: number; y: number; timer: number }[] = [];
  private dungeonZoneTimers: Record<DungeonZoneId, number> = {
    meadows: 45,
    forest: 48,
    ashen: 52,
    ruins: 55,
    tundra: 58,
    crimson: 62,
  };

  private markChestOpened(key: string): void {
    if (!this.openedChestSet.has(key)) {
      this.openedChestSet.add(key);
      this.snapshot.openedChests.push(key);
    }
  }

  constructor(mode: GameMode) {
    this.snapshot = this.createInitialSnapshot(mode);
    this.spawnInitialDungeons();
  }

  public setWildEnemyPreset(preset: 'low' | 'medium' | 'high'): void {
    const cap = preset === 'low' ? 14 : preset === 'medium' ? 25 : 40;
    this.setWildEnemyCap(cap);
  }

  public setWildEnemyCap(cap: number): void {
    this.maxWildEnemies = Math.max(12, Math.min(40, Math.round(cap)));
    this.wildSpawnSyncTimer = 0;
    if (this.snapshot.players.length > 0) {
      this.syncWildEnemySpawns(true);
    }
  }

  private isFixedWorldBossSpawn(type: EnemyType): boolean {
    return type === 'demon_king' || type === 'warden';
  }

  private isProtectedEnemy(e: EnemyEntity): boolean {
    return Boolean(e.isBoss || e.dungeonId || e.type === 'demon_king' || e.type === 'warden');
  }

  private createInitialSnapshot(mode: GameMode): GameSnapshot {
    this.openedChestSet.clear();
    // Only instantiate permanent World Bosses (Wardens & Rey Demonio) globally.
    // Common wild monsters spawn/despawn dynamically within SPAWN_RADIUS around players.
    const enemies: EnemyEntity[] = [];
    this.wildSpawnSlots = [];
    for (let idx = 0; idx < this.mapData.spawns.length; idx++) {
      const s = this.mapData.spawns[idx];
      if (this.isFixedWorldBossSpawn(s.type)) {
        enemies.push(createEnemy(idx, s.type, s.tx, s.ty, s.level));
      } else {
        this.wildSpawnSlots.push({
          spawnIndex: idx,
          type: s.type,
          tx: s.tx,
          ty: s.ty,
          wx: s.tx * TILE_SIZE + TILE_SIZE / 2,
          wy: s.ty * TILE_SIZE + TILE_SIZE / 2,
          level: s.level,
        });
      }
    }
    const herbs = this.mapData.herbSpawns.map((h) => ({
      id: h.id,
      kind: h.kind,
      x: h.tx * TILE_SIZE + TILE_SIZE / 2,
      y: h.ty * TILE_SIZE + TILE_SIZE / 2,
    }));
    const shrineCooldowns: Record<string, number> = {};
    for (const k of this.mapData.shrineKeys) shrineCooldowns[k] = 0;

    return {
      tick: 0,
      time: 0,
      mode,
      demonKingDefeated: false,
      players: [],
      enemies,
      projectiles: [],
      zones: [],
      groundLoot: [],
      deathBags: [],
      effects: [],
      dungeons: [],
      herbs,
      openedChests: [],
      brokenCrates: [],
      shrineCooldowns,
    };
  }

  private spawnInitialDungeons(): void {
    for (const zone of DUNGEON_ZONES) {
      this.spawnDungeonInZone(zone);
      this.dungeonZoneTimers[zone.id] = 45 + Math.random() * 25;
    }
  }

  private spawnDungeonInZone(zone: DungeonZoneConfig): boolean {
    const activeInZone = this.snapshot.dungeons.filter((d) => d.zoneId === zone.id).length;
    if (activeInZone >= MAX_DUNGEONS_PER_ZONE) return false;

    const spot = findDungeonSpawnSpot(zone, this.mapData.map, this.snapshot.dungeons);
    if (!spot) return false;

    const topPlayerLv = this.snapshot.players.reduce((mx, pl) => Math.max(mx, pl.level), 1);
    let level = Math.round(zone.minLv + Math.random() * (zone.maxLv - zone.minLv));
    let rawName = zone.dungeonNames[Math.floor(Math.random() * zone.dungeonNames.length)];
    // Infinite endgame dungeon scaling for high-level players (>2000)
    if (zone.id === 'crimson' && (topPlayerLv >= 1800 || this.snapshot.demonKingDefeated)) {
      level = Math.max(level, Math.round(topPlayerLv + Math.random() * 55));
      if (level > 2000) {
        rawName = `Abismo Infinito: ${rawName}`;
      }
    }
    const name = rawName;
    const maxFloors = zone.id === 'meadows' ? 4 : 5;
    const seed = Math.floor(Math.random() * 0x7fffffff) + 1;
    const layout = generateDungeonLayout(seed, zone.id, 1, maxFloors);
    const mobCount = Math.min(layout.mobSpots.length, 6 + Math.floor(Math.random() * 3));

    const dungeon: DungeonInstance = {
      id: nextId('dng'),
      name,
      zoneId: zone.id,
      zoneName: zone.name,
      tx: spot.tx,
      ty: spot.ty,
      level,
      floor: 1,
      maxFloors,
      remainingMobs: mobCount,
      totalMobs: mobCount,
      bossAlive: false,
      color: zone.color,
      seed,
      entranceTx: layout.entranceTx,
      entranceTy: layout.entranceTy,
      nextPortalTx: layout.nextPortalTx,
      nextPortalTy: layout.nextPortalTy,
      portalOpen: false,
    };
    this.snapshot.dungeons.push(dungeon);

    for (let i = 0; i < mobCount; i++) {
      const sp = layout.mobSpots[i];
      const eType = zone.enemyTypes[i % zone.enemyTypes.length];
      this.snapshot.enemies.push(
        createEnemy(-1, eType, sp.tx, sp.ty, Math.max(1, level - 1 + (i % 3)), {
          dungeonId: dungeon.id,
        })
      );
    }

    return true;
  }

  private updateDungeons(dt: number): void {
    for (const zone of DUNGEON_ZONES) {
      const activeInZone = this.snapshot.dungeons.filter((d) => d.zoneId === zone.id).length;
      if (activeInZone >= MAX_DUNGEONS_PER_ZONE) continue;

      this.dungeonZoneTimers[zone.id] -= dt;
      if (this.dungeonZoneTimers[zone.id] <= 0) {
        const spawned = this.spawnDungeonInZone(zone);
        const nowActive = activeInZone + (spawned ? 1 : 0);
        // Faster spawn when a zone has 0 active dungeons (~22s), slower up to max 2 (~52s)
        this.dungeonZoneTimers[zone.id] = nowActive === 0 ? 18 : 52 + Math.random() * 18;
      }
    }
  }

  public addPlayer(id: string, name: string, classId: HeroClassId): PlayerEntity {
    const existing = this.snapshot.players.find((p) => p.id === id);
    if (existing) return existing;
    const slotIndex = this.snapshot.players.length;
    const player = createPlayer(id, slotIndex, name, classId);
    this.snapshot.players.push(player);
    this.syncWildEnemySpawns(true);
    return player;
  }

  public addSavedPlayer(
    id: string,
    saved: unknown,
    preserveWorldCoords = false
  ): PlayerEntity {
    const existing = this.snapshot.players.find((p) => p.id === id);
    if (existing) return existing;
    const slotIndex = this.snapshot.players.length;
    const player = sanitizeSavedPlayer(saved, id, slotIndex, preserveWorldCoords);
    this.snapshot.players.push(player);
    this.syncWildEnemySpawns(true);
    return player;
  }

  private syncWildEnemySpawns(forceInitial: boolean): void {
    const overworldPlayers = this.snapshot.players.filter((p) => !p.activeDungeonId);
    if (this.snapshot.mode === 'online') {
      const targetOnlineCap = Math.min(40, Math.max(25, 19 + this.snapshot.players.length * 6));
      this.maxWildEnemies = targetOnlineCap;
    }

    const now = this.snapshot.time;
    for (const [spIdx, blockedUntil] of this.wildRespawnBlockedUntil) {
      if (blockedUntil <= now) {
        this.wildRespawnBlockedUntil.delete(spIdx);
      }
    }

    const activeSpawnIndices = new Set<number>();
    const keptEnemies: EnemyEntity[] = [];
    const commonWild: Array<{ enemy: EnemyEntity; minDist: number }> = [];
    let activeWildDragons = 0;

    for (const e of this.snapshot.enemies) {
      if (this.isProtectedEnemy(e)) {
        keptEnemies.push(e);
        if (e.spawnIndex >= 0) activeSpawnIndices.add(e.spawnIndex);
        if (!e.dungeonId && e.type === 'dragon') activeWildDragons++;
        continue;
      }

      let minDist = Infinity;
      for (const p of overworldPlayers) {
        const d = dist(e.x, e.y, p.x, p.y);
        if (d < minDist) minDist = d;
      }

      if (minDist > WILD_DESPAWN_RADIUS_SIM) {
        // Recycle common wild monster beyond DESPAWN_RADIUS without respawn cooldown
        continue;
      }

      keptEnemies.push(e);
      commonWild.push({ enemy: e, minDist });
      if (e.spawnIndex >= 0) activeSpawnIndices.add(e.spawnIndex);
    }

    // Enforce simultaneous cap for common wild enemies
    if (commonWild.length > this.maxWildEnemies) {
      commonWild.sort((a, b) => b.minDist - a.minDist);
      const excessCount = commonWild.length - this.maxWildEnemies;
      const removeIds = new Set<string>();
      for (let i = 0; i < commonWild.length && removeIds.size < excessCount; i++) {
        removeIds.add(commonWild[i].enemy.id);
      }
      this.snapshot.enemies = keptEnemies.filter((e) => !removeIds.has(e.id));
    } else {
      this.snapshot.enemies = keptEnemies;
    }

    if (overworldPlayers.length === 0) return;

    const currentCommonCount = this.snapshot.enemies.filter((e) => !this.isProtectedEnemy(e)).length;
    const needed = this.maxWildEnemies - currentCommonCount;
    if (needed <= 0) return;

    const minSafeBuffer = forceInitial ? 0 : TILE_SIZE * 8;
    const candidates: Array<{ slot: WildSpawnSlot; minDist: number }> = [];

    for (const slot of this.wildSpawnSlots) {
      if (activeSpawnIndices.has(slot.spawnIndex)) continue;
      if ((this.wildRespawnBlockedUntil.get(slot.spawnIndex) ?? 0) > now) continue;
      if (slot.type === 'dragon' && activeWildDragons >= 3) continue;

      let minDist = Infinity;
      for (const p of overworldPlayers) {
        const d = dist(slot.wx, slot.wy, p.x, p.y);
        if (d < minDist) minDist = d;
      }
      if (minDist <= WILD_SPAWN_RADIUS_SIM && minDist >= minSafeBuffer) {
        candidates.push({ slot, minDist });
      }
    }

    if (candidates.length === 0) return;
    candidates.sort((a, b) => a.minDist - b.minDist);

    const batchLimit = forceInitial ? needed : Math.min(needed, 6);
    let spawned = 0;
    for (let i = 0; i < candidates.length && spawned < batchLimit; i++) {
      const { slot } = candidates[i];
      if (slot.type === 'dragon') {
        if (activeWildDragons >= 3) continue;
        activeWildDragons++;
      }
      this.snapshot.enemies.push(
        createEnemy(slot.spawnIndex, slot.type, slot.tx, slot.ty, slot.level)
      );
      activeSpawnIndices.add(slot.spawnIndex);
      spawned++;
    }
  }

  public restoreWorldState(ws: SavedWorldState): void {
    if (!ws || typeof ws !== 'object') return;
    if (typeof ws.time === 'number' && Number.isFinite(ws.time) && ws.time >= 0) {
      this.snapshot.time = ws.time;
    }
    this.snapshot.demonKingDefeated = Boolean(ws.demonKingDefeated);
    if (Array.isArray(ws.openedChests)) {
      const seen = new Set<string>();
      for (const k of ws.openedChests) {
        if (typeof k === 'string' && k.length > 0 && k.length <= 64 && !k.includes(':')) {
          seen.add(k);
        }
      }
      this.snapshot.openedChests = Array.from(seen).slice(0, 600);
      this.openedChestSet = new Set(this.snapshot.openedChests);
    }
    if (Array.isArray(ws.brokenCrates)) {
      this.snapshot.brokenCrates = [];
    }
  }

  public removePlayer(id: string): void {
    this.snapshot.players = this.snapshot.players.filter((p) => p.id !== id);
    this.inputs.delete(id);
  }

  public setInput(playerId: string, input: PlayerInput): void {
    const existing = this.inputs.get(playerId);
    if (existing?.castSkillId && !input.castSkillId) {
      this.inputs.set(playerId, { ...input, castSkillId: existing.castSkillId });
    } else {
      this.inputs.set(playerId, input);
    }
  }

  public upgradeStat(playerId: string, stat: StatUpgradeKey): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || p.statPoints <= 0) return false;
    p.statPoints -= 1;

    if (stat === 'hp') p.bonusHpPoints += 1;
    else if (stat === 'mp') p.bonusMpPoints += 1;
    else if (stat === 'energy') p.bonusEnergyPoints += 1;
    else p.attributes[stat] += 1;

    const prevMaxHp = p.maxHp;
    const prevMaxMp = p.maxMp;
    const prevMaxEn = p.maxEnergy;
    const d = getDerivedStats(p);
    p.maxHp = d.maxHp;
    p.maxMp = d.maxMp;
    p.maxEnergy = d.maxEnergy;
    p.hp = Math.min(p.maxHp, p.hp + Math.max(0, d.maxHp - prevMaxHp));
    p.mp = Math.min(p.maxMp, p.mp + Math.max(0, d.maxMp - prevMaxMp));
    p.energy = Math.min(p.maxEnergy, p.energy + Math.max(0, d.maxEnergy - prevMaxEn));
    return true;
  }

  public upgradeSkillMastery(_playerId: string, _skillId: string): boolean {
    // Mastery now advances automatically per skill via combat damage, healing & usage XP.
    return false;
  }

  private ensureQuickbar9(p: PlayerEntity) {
    if (!p.quickbar || p.quickbar.length !== 9) {
      const prev = p.quickbar ?? [];
      const fresh = initStarterQuickbar(p.learnedSkills);
      for (let i = 0; i < Math.min(prev.length, 9); i++) {
        fresh[i] = prev[i];
      }
      p.quickbar = fresh;
    }
  }

  public learnSkill(p: PlayerEntity, skillId: string): boolean {
    const sk = getSkillById(skillId);
    if (!sk || sk.classId !== p.classId) return false;
    if (p.learnedSkills.includes(skillId)) return false;
    p.learnedSkills.push(skillId);
    if (p.skillMastery[skillId] === undefined) p.skillMastery[skillId] = 0;
    if (!p.skillMasteryXp) p.skillMasteryXp = {};
    if (p.skillMasteryXp[skillId] === undefined) p.skillMasteryXp[skillId] = 0;
    if (p.skillCooldowns[skillId] === undefined) p.skillCooldowns[skillId] = 0;
    this.ensureQuickbar9(p);
    if (!p.quickbar.some((e) => e?.kind === 'skill' && e.skillId === skillId)) {
      const emptyIdx = p.quickbar.findIndex((e) => e === null);
      if (emptyIdx !== -1) {
        p.quickbar[emptyIdx] = { kind: 'skill', skillId };
      }
    }
    this.pushEffect({
      kind: 'level_up',
      x: p.x,
      y: p.y - 26,
      text: `¡Aprendida: ${sk.name}!`,
      color: '#38bdf8',
      life: 1.8,
      maxLife: 1.8,
      dungeonId: p.activeDungeonId ?? undefined,
    });
    return true;
  }

  public setQuickbarSlot(
    playerId: string,
    slotIndex: number,
    entry: QuickbarSlotEntry | null
  ): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || !Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= 9) return false;
    this.ensureQuickbar9(p);

    if (entry === null) {
      p.quickbar[slotIndex] = null;
      return true;
    }

    if (entry.kind === 'skill') {
      const sk = getSkillById(entry.skillId);
      if (!sk || sk.classId !== p.classId || !p.learnedSkills.includes(entry.skillId)) {
        return false;
      }
      const existingIdx = p.quickbar.findIndex(
        (e, i) => i !== slotIndex && e?.kind === 'skill' && e.skillId === entry.skillId
      );
      if (existingIdx !== -1) {
        p.quickbar[existingIdx] = p.quickbar[slotIndex];
      }
      p.quickbar[slotIndex] = { kind: 'skill', skillId: entry.skillId };
      return true;
    }

    if (
      entry.kind === 'potion' &&
      (entry.potionKind === 'hp' ||
        entry.potionKind === 'mp' ||
        entry.potionKind === 'energy' ||
        entry.potionKind === 'escape')
    ) {
      const existingIdx = p.quickbar.findIndex(
        (e, i) => i !== slotIndex && e?.kind === 'potion' && e.potionKind === entry.potionKind
      );
      if (existingIdx !== -1) {
        p.quickbar[existingIdx] = p.quickbar[slotIndex];
      }
      p.quickbar[slotIndex] = { kind: 'potion', potionKind: entry.potionKind };
      return true;
    }

    return false;
  }

  private syncGatherQuests(p: PlayerEntity, notify = false) {
    for (const qp of p.activeQuests) {
      if (qp.completed) continue;
      const qDef = getQuestById(qp.questId);
      if (!qDef || qDef.kind !== 'gather' || !qDef.targetMaterialId) continue;
      const owned = p.materials[qDef.targetMaterialId] ?? 0;
      const nextProg = Math.min(qp.target, Math.max(qp.progress, owned));
      if (nextProg !== qp.progress) {
        qp.progress = nextProg;
        if (qp.progress >= qp.target) {
          qp.completed = true;
          if (notify) {
            this.pushEffect({
              kind: 'level_up',
              x: p.x,
              y: p.y - 24,
              text: `¡Misión Lista: ${qDef.name}!`,
              color: '#34d399',
              life: 1.8,
              maxLife: 1.8,
            });
          }
        }
      }
    }
  }

  public registerGuild(playerId: string, npcId: string): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || p.respawnTimer > 0) return false;
    const npc = getNpcById(npcId);
    if (!npc || npc.role !== 'guild_registrar' || !npc.cityId) return false;
    const nx = npc.tx * TILE_SIZE + TILE_SIZE / 2;
    const ny = npc.ty * TILE_SIZE + TILE_SIZE / 2;
    if (dist(p.x, p.y, nx, ny) > 155) return false;
    if (p.registeredGuilds.includes(npc.cityId)) return false;

    p.registeredGuilds.push(npc.cityId);
    const cityName = SAFE_CITIES.find((c) => c.id === npc.cityId)?.name ?? 'Ciudad';
    this.pushEffect({
      kind: 'level_up',
      x: p.x,
      y: p.y - 28,
      text: `¡Registrado en Gremio: ${cityName}!`,
      color: '#34d399',
      life: 2.0,
      maxLife: 2.0,
    });
    return true;
  }

  public acceptNpcQuest(playerId: string, npcId: string, questId: string): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || p.respawnTimer > 0) return false;
    const npc = getNpcById(npcId);
    const quest = getQuestById(questId);
    if (!npc || !quest || quest.npcId !== npc.id) return false;
    const nx = npc.tx * TILE_SIZE + TILE_SIZE / 2;
    const ny = npc.ty * TILE_SIZE + TILE_SIZE / 2;
    if (dist(p.x, p.y, nx, ny) > 150) return false;
    if (npc.cityId && !p.registeredGuilds.includes(npc.cityId)) {
      const cityName = SAFE_CITIES.find((c) => c.id === npc.cityId)?.name ?? 'esta ciudad';
      this.pushEffect({
        kind: 'hit_text',
        x: p.x,
        y: p.y - 26,
        text: `Regístrate en el Gremio de ${cityName}`,
        color: '#fbbf24',
        life: 1.5,
        maxLife: 1.5,
      });
      return false;
    }
    if (p.level < quest.minLevel) return false;
    if (p.completedQuestIds.includes(questId)) return false;
    if (p.activeQuests.some((q) => q.questId === questId)) return false;

    const initialProg =
      quest.kind === 'gather' && quest.targetMaterialId
        ? Math.min(quest.targetCount, p.materials[quest.targetMaterialId] ?? 0)
        : 0;
    p.activeQuests.push({
      questId,
      progress: initialProg,
      target: quest.targetCount,
      completed: initialProg >= quest.targetCount,
    });
    this.pushEffect({
      kind: 'hit_text',
      x: p.x,
      y: p.y - 24,
      text: `Misión: ${quest.name}`,
      color: '#fbbf24',
      life: 1.2,
      maxLife: 1.2,
    });
    return true;
  }

  public completeNpcQuest(playerId: string, npcId: string, questId: string): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || p.respawnTimer > 0) return false;
    const npc = getNpcById(npcId);
    const quest = getQuestById(questId);
    if (!npc || !quest || quest.npcId !== npc.id) return false;
    const nx = npc.tx * TILE_SIZE + TILE_SIZE / 2;
    const ny = npc.ty * TILE_SIZE + TILE_SIZE / 2;
    if (dist(p.x, p.y, nx, ny) > 150) return false;

    const qpIdx = p.activeQuests.findIndex((q) => q.questId === questId && q.completed);
    if (qpIdx === -1) return false;

    p.activeQuests.splice(qpIdx, 1);
    p.completedQuestIds.push(questId);
    p.gold += quest.rewardGold;
    p.etherCoins += quest.rewardEther;
    this.grantXp(p, quest.rewardXp);

    const rewardSkillId = quest.rewardSkillByClass[p.classId];
    if (rewardSkillId) {
      this.learnSkill(p, rewardSkillId);
    }
    return true;
  }

  public buyNpcSkill(playerId: string, npcId: string, skillId: string): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || p.respawnTimer > 0) return false;
    const npc = getNpcById(npcId);
    if (!npc) return false;
    const nx = npc.tx * TILE_SIZE + TILE_SIZE / 2;
    const ny = npc.ty * TILE_SIZE + TILE_SIZE / 2;
    if (dist(p.x, p.y, nx, ny) > 150) return false;

    const sk = getSkillById(skillId);
    if (!sk || sk.classId !== p.classId) return false;
    if (p.learnedSkills.includes(skillId)) return false;

    // Ensure the skill is offered by this NPC or matches their shop filter
    const offered = getNpcShopSkills(npc, p);
    if (!offered.some((o) => o.id === skillId) && !npc.shopTierFilter.includes(sk.tier)) {
      return false;
    }

    const price = getSkillPurchaseCost(sk);
    if (p.gold < price.gold || p.etherCoins < price.etherCoins) return false;
    p.gold -= price.gold;
    p.etherCoins -= price.etherCoins;
    return this.learnSkill(p, skillId);
  }

  public exchangeCurrency(
    playerId: string,
    direction: 'gold_to_ether' | 'ether_to_gold',
    amount: number
  ): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || p.respawnTimer > 0) return false;
    const npc = getNearbyNpc(p, 150);
    if (!npc || !npc.canExchangeCurrency) return false;

    const cleanAmt = Math.max(1, Math.min(1000, Math.floor(amount)));
    if (direction === 'gold_to_ether') {
      const totalGold = cleanAmt * EXCHANGE_GOLD_PER_ETHER;
      if (p.gold < totalGold) return false;
      p.gold -= totalGold;
      p.etherCoins += cleanAmt;
      this.pushEffect({
        kind: 'hit_text',
        x: p.x,
        y: p.y - 24,
        text: `+${cleanAmt} Áureos`,
        color: '#38bdf8',
        life: 1.0,
        maxLife: 1.0,
      });
      return true;
    } else {
      // Gold can only be obtained from Chests and Quests
      return false;
    }
  }

  public tradeEtherToPlayer(
    fromPlayerId: string,
    targetPlayerId: string,
    amount: number
  ): boolean {
    if (fromPlayerId === targetPlayerId) return false;
    const fromP = this.snapshot.players.find((pl) => pl.id === fromPlayerId);
    const toP = this.snapshot.players.find((pl) => pl.id === targetPlayerId);
    if (!fromP || !toP) return false;

    const cleanAmt = Math.max(1, Math.min(10000, Math.floor(amount)));
    if (fromP.etherCoins < cleanAmt) return false;

    fromP.etherCoins -= cleanAmt;
    toP.etherCoins += cleanAmt;
    this.pushEffect({
      kind: 'hit_text',
      x: toP.x,
      y: toP.y - 24,
      text: `+${cleanAmt} Áureos de ${fromP.name}`,
      color: '#38bdf8',
      life: 1.3,
      maxLife: 1.3,
    });
    return true;
  }

  public teleportToWaystone(playerId: string, waystoneId: string): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || p.respawnTimer > 0) return false;
    if (p.activeDungeonId) {
      this.pushEffect({
        kind: 'hit_text',
        x: p.x,
        y: p.y - 24,
        text: 'Usa una Piedra de Retorno para salir',
        color: '#c084fc',
        life: 1.4,
        maxLife: 1.4,
        dungeonId: p.activeDungeonId,
      });
      return false;
    }
    if (!p.discoveredWaystones.includes(waystoneId)) return false;
    const ws = WORLD_WAYSTONES.find((w) => w.id === waystoneId);
    if (!ws) return false;
    const wsBiome = getDetailedBiomeAt(ws.tx, ws.ty);
    if (!isRegionUnlockedForPlayer(p, wsBiome)) {
      const req = getRegionUnlockRequirement(wsBiome);
      this.pushEffect({
        kind: 'border_warning',
        x: p.x,
        y: p.y - 24,
        text: `⚠️ ${req.name} bloqueada: Nv. ${req.requiredLevel}+ o derrota al Jefe de ${req.prevBiomeName ?? 'la zona anterior'}`,
        color: '#f87171',
        life: 2.2,
        maxLife: 2.2,
      });
      return false;
    }
    p.x = ws.tx * TILE_SIZE + TILE_SIZE / 2;
    p.y = ws.ty * TILE_SIZE + TILE_SIZE / 2;
    const cityAtWs = SAFE_CITIES.find((c) => c.waystoneId === ws.id);
    if (cityAtWs) {
      p.lastSafeCityId = cityAtWs.id;
    }
    this.syncWildEnemySpawns(true);
    this.pushEffect({
      kind: 'shield',
      x: p.x,
      y: p.y,
      radius: 46,
      color: '#38bdf8',
      life: 0.65,
      maxLife: 0.65,
    });
    return true;
  }

  public usePotion(playerId: string, kind: PotionKind): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || p.respawnTimer > 0 || p.potionCooldown > 0) return false;
    const dngScope = p.activeDungeonId ?? undefined;
    if (kind === 'escape') {
      if (p.escapeScrolls <= 0) return false;
      if (!p.activeDungeonId) {
        this.pushEffect({
          kind: 'hit_text',
          x: p.x,
          y: p.y - 22,
          text: 'Solo usable dentro de una mazmorra',
          color: '#c084fc',
          life: 1.2,
          maxLife: 1.2,
        });
        return false;
      }
      const dng = this.snapshot.dungeons.find((d) => d.id === p.activeDungeonId);
      p.escapeScrolls -= 1;
      syncPotionsToGrid(p);
      p.x = p.returnX ?? (dng ? dng.tx * TILE_SIZE + TILE_SIZE / 2 : TOWN_SPAWN_TX * TILE_SIZE + TILE_SIZE / 2);
      p.y = p.returnY ?? (dng ? dng.ty * TILE_SIZE + TILE_SIZE / 2 : TOWN_SPAWN_TY * TILE_SIZE + TILE_SIZE / 2);
      p.z = 0;
      p.vz = 0;
      p.activeDungeonId = null;
      p.pendingCast = null;
      p.activeChannel = null;
      p.potionCooldown = 1.2;
      this.syncWildEnemySpawns(true);
      this.pushEffect({ kind: 'shield', x: p.x, y: p.y, radius: 48, color: '#c084fc', life: 0.75, maxLife: 0.75 });
      this.pushEffect({ kind: 'level_up', x: p.x, y: p.y - 26, text: '¡Escapaste de la mazmorra!', color: '#c084fc', life: 1.6, maxLife: 1.6 });
      return true;
    }
    if (kind === 'hp') {
      if (p.hpPotions <= 0 || p.hp >= p.maxHp) return false;
      p.hpPotions -= 1;
      syncPotionsToGrid(p);
      const gain = Math.max(18, Math.round(p.maxHp * 0.5));
      p.hp = Math.min(p.maxHp, p.hp + gain);
      p.potionCooldown = 1.2;
      this.pushEffect({ kind: 'heal', x: p.x, y: p.y, radius: 26, color: '#ef4444', life: 0.45, maxLife: 0.45, dungeonId: dngScope });
      this.pushEffect({ kind: 'hit_text', x: p.x, y: p.y - 22, text: `+${gain} Vida`, color: '#f87171', life: 0.85, maxLife: 0.85, dungeonId: dngScope });
      return true;
    }
    if (kind === 'mp') {
      if (p.mpPotions <= 0 || p.mp >= p.maxMp) return false;
      p.mpPotions -= 1;
      syncPotionsToGrid(p);
      const gain = Math.max(16, Math.round(p.maxMp * 0.5));
      p.mp = Math.min(p.maxMp, p.mp + gain);
      p.potionCooldown = 1.2;
      this.pushEffect({ kind: 'heal', x: p.x, y: p.y, radius: 26, color: '#3b82f6', life: 0.45, maxLife: 0.45, dungeonId: dngScope });
      this.pushEffect({ kind: 'hit_text', x: p.x, y: p.y - 22, text: `+${gain} Maná`, color: '#60a5fa', life: 0.85, maxLife: 0.85, dungeonId: dngScope });
      return true;
    }
    if (p.energyPotions <= 0 || p.energy >= p.maxEnergy) return false;
    p.energyPotions -= 1;
    syncPotionsToGrid(p);
    const gain = Math.max(20, Math.round(p.maxEnergy * 0.65));
    p.energy = Math.min(p.maxEnergy, p.energy + gain);
    p.potionCooldown = 1.2;
    this.pushEffect({ kind: 'heal', x: p.x, y: p.y, radius: 26, color: '#f59e0b', life: 0.45, maxLife: 0.45, dungeonId: dngScope });
    this.pushEffect({ kind: 'hit_text', x: p.x, y: p.y - 22, text: `+${gain} Energía`, color: '#fbbf24', life: 0.85, maxLife: 0.85, dungeonId: dngScope });
    return true;
  }

  public buyFromTownShop(
    playerId: string,
    kind: 'hp_potion' | 'mp_potion' | 'energy_potion' | 'escape_potion' | 'weapon' | 'armor' | 'ring'
  ): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || p.respawnTimer > 0) return false;
    const near = getNearbyNpc(p, 155);
    if (!near || !near.buildingId || near.role === 'villager' || near.role === 'guard') {
      return false;
    }
    const ptx = Math.floor(p.x / TILE_SIZE);
    const pty = Math.floor(p.y / TILE_SIZE);
    if (!getBuildingAt(ptx, pty) && dist(p.x, p.y, near.tx * TILE_SIZE + TILE_SIZE / 2, near.ty * TILE_SIZE + TILE_SIZE / 2) > 130) {
      return false;
    }

    if (kind === 'hp_potion' || kind === 'mp_potion' || kind === 'energy_potion' || kind === 'escape_potion') {
      const potKind: PotionKind =
        kind === 'hp_potion'
          ? 'hp'
          : kind === 'mp_potion'
          ? 'mp'
          : kind === 'energy_potion'
          ? 'energy'
          : 'escape';
      const meta = POTION_META[potKind];
      if (p.gold < meta.goldCost) return false;
      p.gold -= meta.goldCost;
      if (potKind === 'hp') p.hpPotions += 1;
      else if (potKind === 'mp') p.mpPotions += 1;
      else if (potKind === 'energy') p.energyPotions += 1;
      else p.escapeScrolls += 1;
      syncPotionsToGrid(p);
      this.pushEffect({
        kind: 'hit_text',
        x: p.x,
        y: p.y - 22,
        text: `+1 ${meta.name}`,
        color: meta.color,
        life: 0.85,
        maxLife: 0.85,
      });
      return true;
    }

    if (near.role !== 'armorer' && !near.sellsGear) return false;

    const gearCost = Math.round(60 + p.level * 14);
    if (p.gold < gearCost) return false;

    const prev = p.equipment[kind];
    if (prev) {
      const prevDims = getItemGridDimensions(prev);
      if (!findFreeGridCell(p.inventory, prevDims.w, prevDims.h)) {
        this.pushEffect({
          kind: 'hit_text',
          x: p.x,
          y: p.y - 26,
          text: `Mochila llena (${getUsedInventorySpace(p.inventory)}/${MAX_INVENTORY_SPACE} esp.)`,
          color: '#f87171',
          life: 1.2,
          maxLife: 1.2,
        });
        return false;
      }
    }

    p.gold -= gearCost;

    const rarity = rollMobDropRarity(p.level, false, false);
    const item = generateProceduralItem(Math.max(1, p.level), rarity === 'common' ? 'magic' : rarity, {
      classRestriction: p.classId,
      slot: kind,
      enchantChance: 0.42,
    });
    if (prev) {
      addEquipmentToGrid(p, prev);
    }
    p.equipment[kind] = item;
    const d = getDerivedStats(p);
    p.maxHp = d.maxHp;
    p.maxMp = d.maxMp;
    p.maxEnergy = d.maxEnergy;
    this.pushEffect({
      kind: 'hit_text',
      x: p.x,
      y: p.y - 28,
      text: `Comprado: ${item.name}`,
      color: '#fbbf24',
      life: 1.2,
      maxLife: 1.2,
    });
    return true;
  }

  public craftRecipe(playerId: string, npcId: string, recipeId: string): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || p.respawnTimer > 0) return false;
    const npc = getNpcById(npcId);
    if (!npc || !npc.buildingId) return false;
    const nx = npc.tx * TILE_SIZE + TILE_SIZE / 2;
    const ny = npc.ty * TILE_SIZE + TILE_SIZE / 2;
    if (dist(p.x, p.y, nx, ny) > 155) return false;

    const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
    if (!recipe || p.gold < recipe.goldCost) return false;

    if (recipe.category === 'forge' && recipe.minForgeLevel) {
      const forgeInfo = getBlacksmithForgeInfo(npcId);
      if (forgeInfo.forgeLevel < recipe.minForgeLevel) {
        this.pushEffect({
          kind: 'hit_text',
          x: p.x,
          y: p.y - 26,
          text: `Requiere Forja Nv.${recipe.minForgeLevel}`,
          color: '#f87171',
          life: 1.35,
          maxLife: 1.35,
        });
        return false;
      }
    }

    for (const ing of recipe.ingredients) {
      if ((p.materials[ing.materialId] ?? 0) < ing.count) return false;
    }

    let forgeDestSlot: ItemSlot | undefined;
    if (recipe.rewardEquipment) {
      const req = recipe.rewardEquipment;
      forgeDestSlot =
        req.slot === 'ring' && p.equipment.ring && !p.equipment.ring2 ? 'ring2' : req.slot;
      const cur = p.equipment[forgeDestSlot];
      const forgedSpec = getItemSpaceSpec(req.slot, req.customName, 'equipment');
      ensureInventoryGridLayout(p);
      if (cur) {
        const curDims = getItemGridDimensions(cur);
        const w = Math.max(curDims.w, forgedSpec.gridW);
        const h = Math.max(curDims.h, forgedSpec.gridH);
        if (!findFreeGridCell(p.inventory, w, h)) {
          this.pushEffect({
            kind: 'hit_text',
            x: p.x,
            y: p.y - 26,
            text: `Espacio insuficiente en cuadrícula`,
            color: '#f87171',
            life: 1.2,
            maxLife: 1.2,
          });
          return false;
        }
      }
    }

    p.gold -= recipe.goldCost;
    for (const ing of recipe.ingredients) {
      p.materials[ing.materialId] = Math.max(0, (p.materials[ing.materialId] ?? 0) - ing.count);
    }

    if (recipe.rewardPotions) {
      p.hpPotions += recipe.rewardPotions.hp ?? 0;
      p.mpPotions += recipe.rewardPotions.mp ?? 0;
      p.energyPotions += recipe.rewardPotions.energy ?? 0;
      syncPotionsToGrid(p);
      this.pushEffect({
        kind: 'level_up',
        x: p.x,
        y: p.y - 24,
        text: `Fabricado: ${recipe.name}`,
        color: '#34d399',
        life: 1.35,
        maxLife: 1.35,
      });
      return true;
    }

    if (recipe.rewardEquipment) {
      const req = recipe.rewardEquipment;
      const destSlot = forgeDestSlot ?? req.slot;
      const forged = generateProceduralItem(
        Math.max(req.baseLevel, p.level),
        req.rarity,
        {
          slot: req.slot,
          classRestriction: req.classRestriction ?? p.classId,
          enchantChance: 1.0,
        }
      );
      forged.name = `${req.customName} +1`;
      forged.slot = destSlot === 'ring2' ? 'ring2' : req.slot;
      const forgedSpace = getItemSpaceSpec(forged.slot, forged.name, 'equipment');
      forged.spaceCost = forgedSpace.spaceCost;
      forged.gridSize = forgedSpace.gridSize;
      forged.gridW = forgedSpace.gridW;
      forged.gridH = forgedSpace.gridH;
      forged.itemKind = 'equipment';
      forged.enchantLevel = Math.max(1, forged.enchantLevel ?? 1);
      const forgedWithDur = ensureItemDurability(forged);
      const reqLv = forgedWithDur.requiredLevel ?? forgedWithDur.level;
      const cur = p.equipment[destSlot];
      if (p.level >= reqLv && (!cur || getItemPowerScore(forgedWithDur) > getItemPowerScore(cur))) {
        if (cur) addEquipmentToGrid(p, cur);
        p.equipment[destSlot] = forgedWithDur;
      } else {
        addEquipmentToGrid(p, forgedWithDur);
      }
      const d = getDerivedStats(p);
      p.maxHp = d.maxHp;
      p.maxMp = d.maxMp;
      p.maxEnergy = d.maxEnergy;
      this.pushEffect({
        kind: 'level_up',
        x: p.x,
        y: p.y - 26,
        text: `¡Forjado: ${forgedWithDur.name}!`,
        color: '#fbbf24',
        life: 1.6,
        maxLife: 1.6,
      });
      return true;
    }
    return false;
  }

  public buyNpcGearItem(playerId: string, npcId: string, itemIndex: number): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || p.respawnTimer > 0) return false;
    const npc = getNpcById(npcId);
    if (!npc || !npc.sellsGear) return false;
    const nx = npc.tx * TILE_SIZE + TILE_SIZE / 2;
    const ny = npc.ty * TILE_SIZE + TILE_SIZE / 2;
    if (dist(p.x, p.y, nx, ny) > 155) return false;

    const stock = getArmorerShopStock(npc.id, p.level);
    const template = stock[itemIndex];
    if (!template) return false;

    const price = getItemGoldPrice(template);
    if (p.gold < price.gold || p.etherCoins < price.etherCoins) return false;

    const templateReqLv = template.requiredLevel ?? template.level;
    const canEquipDirect =
      p.level >= templateReqLv &&
      (!template.classRestriction ||
        template.classRestriction === 'all' ||
        template.classRestriction === p.classId) &&
      (!p.equipment[template.slot] ||
        getItemPowerScore(template) > getItemPowerScore(p.equipment[template.slot]));

    ensureInventoryGridLayout(p);
    const prev = p.equipment[template.slot];
    const checkDims = canEquipDirect
      ? prev
        ? getItemGridDimensions(prev)
        : null
      : getItemGridDimensions(template);

    if (checkDims && !findFreeGridCell(p.inventory, checkDims.w, checkDims.h)) {
      this.pushEffect({
        kind: 'hit_text',
        x: p.x,
        y: p.y - 26,
        text: `Mochila llena (${getUsedInventorySpace(p.inventory)}/${MAX_INVENTORY_SPACE} esp.)`,
        color: '#f87171',
        life: 1.2,
        maxLife: 1.2,
      });
      return false;
    }

    p.gold -= price.gold;
    p.etherCoins -= price.etherCoins;

    const sp = getItemSpaceSpec(template.slot, template.name, 'equipment');
    const bought: Item = {
      ...template,
      id: nextId('itm'),
      stats: { ...template.stats },
      enchantments: template.enchantments ? template.enchantments.map((e) => ({ ...e })) : [],
      spaceCost: template.spaceCost ?? sp.spaceCost,
      gridSize: template.gridSize ?? sp.gridSize,
      gridW: template.gridW ?? sp.gridW,
      gridH: template.gridH ?? sp.gridH,
      itemKind: 'equipment',
    };

    if (canEquipDirect) {
      if (prev) {
        addEquipmentToGrid(p, prev);
      }
      p.equipment[bought.slot] = bought;
      const d = getDerivedStats(p);
      p.maxHp = d.maxHp;
      p.maxMp = d.maxMp;
      p.maxEnergy = d.maxEnergy;
      this.pushEffect({
        kind: 'level_up',
        x: p.x,
        y: p.y - 26,
        text: `Equipado: ${bought.name}`,
        color: '#fbbf24',
        life: 1.35,
        maxLife: 1.35,
      });
    } else {
      addEquipmentToGrid(p, bought);
      this.pushEffect({
        kind: 'hit_text',
        x: p.x,
        y: p.y - 26,
        text: `En Mochila: ${bought.name}`,
        color: '#38bdf8',
        life: 1.25,
        maxLife: 1.25,
      });
    }
    return true;
  }

  public equipInventoryItem(playerId: string, itemId: string, targetSlot?: ItemSlot): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || p.respawnTimer > 0) return false;
    ensureInventoryGridLayout(p);
    const idx = p.inventory.findIndex((it) => it.id === itemId);
    if (idx === -1) return false;

    const chosen = ensureItemDurability(p.inventory[idx]);
    if (chosen.itemKind === 'potion' && chosen.potionKind) {
      return this.usePotion(playerId, chosen.potionKind);
    }
    if (chosen.classRestriction && chosen.classRestriction !== 'all' && chosen.classRestriction !== p.classId) {
      return false;
    }
    const reqLv = chosen.requiredLevel ?? chosen.level;
    if (p.level < reqLv) {
      this.pushEffect({
        kind: 'hit_text',
        x: p.x,
        y: p.y - 26,
        text: `Requiere Nivel ${reqLv}`,
        color: '#f87171',
        life: 1.2,
        maxLife: 1.2,
      });
      return false;
    }

    const isRing = chosen.slot === 'ring' || chosen.slot === 'ring2';
    let destSlot: ItemSlot = chosen.slot;
    if (isRing) {
      if (targetSlot === 'ring' || targetSlot === 'ring2') {
        destSlot = targetSlot;
      } else if (!p.equipment.ring) {
        destSlot = 'ring';
      } else if (!p.equipment.ring2) {
        destSlot = 'ring2';
      } else {
        destSlot = 'ring';
      }
    } else if (targetSlot && targetSlot !== chosen.slot) {
      return false;
    }

    const prev = p.equipment[destSlot];
    p.inventory.splice(idx, 1);
    if (prev) {
      const prevNorm = ensureItemDurability(prev);
      const prevDims = getItemGridDimensions(prevNorm);
      let cell =
        chosen.gridX !== undefined &&
        chosen.gridY !== undefined &&
        canPlaceInGrid(p.inventory, prevDims.w, prevDims.h, chosen.gridX, chosen.gridY)
          ? { x: chosen.gridX, y: chosen.gridY }
          : findFreeGridCell(p.inventory, prevDims.w, prevDims.h);
      if (!cell) {
        p.inventory.splice(idx, 0, chosen);
        this.pushEffect({
          kind: 'hit_text',
          x: p.x,
          y: p.y - 26,
          text: `Espacio insuficiente en cuadrícula`,
          color: '#f87171',
          life: 1.2,
          maxLife: 1.2,
        });
        return false;
      }
      p.inventory.push({
        ...prevNorm,
        itemKind: 'equipment',
        gridX: cell.x,
        gridY: cell.y,
        gridW: prevDims.w,
        gridH: prevDims.h,
        spaceCost: prevDims.w * prevDims.h,
        gridSize: `${prevDims.w}×${prevDims.h}`,
      });
    }
    p.equipment[destSlot] = {
      ...chosen,
      slot: destSlot,
    };
    const d = getDerivedStats(p);
    p.maxHp = d.maxHp;
    p.maxMp = d.maxMp;
    p.maxEnergy = d.maxEnergy;
    p.hp = Math.min(p.maxHp, p.hp);
    p.mp = Math.min(p.maxMp, p.mp);

    this.pushEffect({
      kind: 'hit_text',
      x: p.x,
      y: p.y - 24,
      text: `Equipado: ${chosen.name}`,
      color: '#38bdf8',
      life: 1.1,
      maxLife: 1.1,
    });
    return true;
  }

  public moveInventoryItem(
    playerId: string,
    itemId: string,
    targetX: number,
    targetY: number
  ): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || p.respawnTimer > 0) return false;
    ensureInventoryGridLayout(p);
    const item = p.inventory.find((it) => it.id === itemId);
    if (!item) return false;
    const dims = getItemGridDimensions(item);
    const gx = Math.floor(targetX);
    const gy = Math.floor(targetY);
    if (
      gx < 0 ||
      gy < 0 ||
      gx + dims.w > INVENTORY_GRID_COLS ||
      gy + dims.h > INVENTORY_GRID_ROWS
    ) {
      return false;
    }

    if (canPlaceInGrid(p.inventory, dims.w, dims.h, gx, gy, item.id)) {
      item.gridX = gx;
      item.gridY = gy;
      item.gridW = dims.w;
      item.gridH = dims.h;
      return true;
    }

    // Auto-swap if dropping cleanly onto exactly ONE other inventory item
    const overlapping = p.inventory.filter((other) => {
      if (other.id === item.id || other.gridX === undefined || other.gridY === undefined) {
        return false;
      }
      const od = getItemGridDimensions(other);
      return gx < other.gridX + od.w && gx + dims.w > other.gridX && gy < other.gridY + od.h && gy + dims.h > other.gridY;
    });

    if (overlapping.length === 1) {
      const other = overlapping[0];
      const oldX = item.gridX;
      const oldY = item.gridY;
      const otherDims = getItemGridDimensions(other);
      // Temporarily test placing item at (gx, gy) and other at (oldX, oldY) or nearest free cell
      const tempInv = p.inventory.filter((it) => it.id !== item.id && it.id !== other.id);
      const placedMoving: Item = {
        ...item,
        gridX: gx,
        gridY: gy,
        gridW: dims.w,
        gridH: dims.h,
      };
      tempInv.push(placedMoving);

      let swapCell: { x: number; y: number } | null = null;
      if (
        oldX !== undefined &&
        oldY !== undefined &&
        canPlaceInGrid(tempInv, otherDims.w, otherDims.h, oldX, oldY)
      ) {
        swapCell = { x: oldX, y: oldY };
      } else {
        swapCell = findFreeGridCell(tempInv, otherDims.w, otherDims.h);
      }

      if (swapCell) {
        item.gridX = gx;
        item.gridY = gy;
        item.gridW = dims.w;
        item.gridH = dims.h;
        other.gridX = swapCell.x;
        other.gridY = swapCell.y;
        other.gridW = otherDims.w;
        other.gridH = otherDims.h;
        return true;
      }
    }

    return false;
  }

  public unequipInventorySlot(
    playerId: string,
    slot: ItemSlot,
    targetX?: number,
    targetY?: number
  ): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || p.respawnTimer > 0) return false;
    const item = p.equipment[slot];
    if (!item) return false;
    ensureInventoryGridLayout(p);
    const dims = getItemGridDimensions(item);
    let cell: { x: number; y: number } | null = null;
    if (
      targetX !== undefined &&
      targetY !== undefined &&
      canPlaceInGrid(p.inventory, dims.w, dims.h, Math.floor(targetX), Math.floor(targetY))
    ) {
      cell = { x: Math.floor(targetX), y: Math.floor(targetY) };
    } else {
      // Check if user dropped equipped item onto a compatible equippable item in the grid -> auto-swap!
      if (targetX !== undefined && targetY !== undefined) {
        const tx = Math.floor(targetX);
        const ty = Math.floor(targetY);
        const targetBagItem = p.inventory.find((it) => {
          if (it.itemKind === 'potion' || it.gridX === undefined || it.gridY === undefined) return false;
          const od = getItemGridDimensions(it);
          return tx >= it.gridX && tx < it.gridX + od.w && ty >= it.gridY && ty < it.gridY + od.h;
        });
        if (
          targetBagItem &&
          (targetBagItem.slot === slot ||
            ((slot === 'ring' || slot === 'ring2') &&
              (targetBagItem.slot === 'ring' || targetBagItem.slot === 'ring2')))
        ) {
          return this.equipInventoryItem(playerId, targetBagItem.id, slot);
        }
      }
      cell = findFreeGridCell(p.inventory, dims.w, dims.h);
    }
    if (!cell) {
      this.pushEffect({
        kind: 'hit_text',
        x: p.x,
        y: p.y - 26,
        text: 'Mochila llena',
        color: '#f87171',
        life: 1.1,
        maxLife: 1.1,
      });
      return false;
    }
    p.equipment[slot] = null;
    p.inventory.push({
      ...ensureItemDurability(item),
      itemKind: 'equipment',
      gridX: cell.x,
      gridY: cell.y,
      gridW: dims.w,
      gridH: dims.h,
      spaceCost: dims.w * dims.h,
      gridSize: `${dims.w}×${dims.h}`,
    });
    const d = getDerivedStats(p);
    p.maxHp = d.maxHp;
    p.maxMp = d.maxMp;
    p.maxEnergy = d.maxEnergy;
    p.hp = Math.min(p.maxHp, p.hp);
    p.mp = Math.min(p.maxMp, p.mp);
    p.energy = Math.min(p.maxEnergy, p.energy);
    return true;
  }

  public useInventoryPotion(playerId: string, itemId: string): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || p.respawnTimer > 0) return false;
    const item = p.inventory.find((it) => it.id === itemId);
    if (!item || item.itemKind !== 'potion' || !item.potionKind) return false;
    return this.usePotion(playerId, item.potionKind);
  }

  public sellInventoryItem(playerId: string, itemId: string): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || p.respawnTimer > 0) return false;
    const idx = p.inventory.findIndex((it) => it.id === itemId);
    if (idx === -1) return false;
    if (p.inventory[idx].itemKind === 'potion') return false;

    const [recycled] = p.inventory.splice(idx, 1);
    const matId: CraftingMaterialId =
      recycled.rarity === 'relic' || recycled.rarity === 'legendary'
        ? 'dragon_scale'
        : recycled.rarity === 'epic'
        ? 'gargoyle_shard'
        : recycled.rarity === 'rare'
        ? 'golem_core'
        : recycled.level >= 25
        ? 'cursed_bone'
        : 'herb_medicinal';
    const qty = recycled.rarity === 'relic' || recycled.rarity === 'legendary' ? 2 : 1;
    p.materials[matId] = (p.materials[matId] ?? 0) + qty;
    this.pushEffect({
      kind: 'hit_text',
      x: p.x,
      y: p.y - 22,
      text: `+${qty} ${CRAFTING_MATERIALS[matId].name} (Reciclado)`,
      color: '#34d399',
      life: 1.05,
      maxLife: 1.05,
      dungeonId: p.activeDungeonId ?? undefined,
    });
    return true;
  }

  public dropInventoryItem(playerId: string, itemId: string): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || p.respawnTimer > 0) return false;
    const idx = p.inventory.findIndex((it) => it.id === itemId);
    if (idx === -1) return false;
    if (p.inventory[idx].itemKind === 'potion') return false;

    const [dropped] = p.inventory.splice(idx, 1);
    const lootId = nextId('loot');
    this.manualDropGrace.set(lootId, {
      playerId: p.id,
      until: this.snapshot.time + 3.0,
    });
    this.snapshot.groundLoot.push({
      id: lootId,
      x: clamp(p.x + p.facingX * 48, TILE_SIZE * 2, (MAP_WIDTH - 2) * TILE_SIZE),
      y: clamp(p.y + p.facingY * 48, TILE_SIZE * 2, (MAP_HEIGHT - 2) * TILE_SIZE),
      item: dropped,
      life: 85,
      dungeonId: p.activeDungeonId ?? undefined,
    });
    this.pushEffect({
      kind: 'hit_text',
      x: p.x,
      y: p.y - 22,
      text: `Soltado: ${dropped.name}`,
      color: '#94a3b8',
      life: 0.9,
      maxLife: 0.9,
    });
    return true;
  }

  public enchantEquippedItem(playerId: string, slot: ItemSlot): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || p.respawnTimer > 0) return false;
    const near = getNearbyNpc(p, 155);
    if (!near || !near.buildingId || (near.role !== 'armorer' && !near.sellsGear)) {
      return false;
    }

    const item = p.equipment[slot];
    if (!item || (item.enchantLevel ?? 0) >= 5) return false;

    const cost = getEnchantCost(item);
    if (p.gold < cost.gold || p.etherCoins < cost.etherCoins) return false;

    p.gold -= cost.gold;
    p.etherCoins -= cost.etherCoins;
    p.equipment[slot] = ensureItemDurability(applyUpgradeEnchantToItem(item));

    const d = getDerivedStats(p);
    p.maxHp = d.maxHp;
    p.maxMp = d.maxMp;
    p.maxEnergy = d.maxEnergy;

    this.pushEffect({
      kind: 'level_up',
      x: p.x,
      y: p.y - 26,
      text: `¡Encantado ${p.equipment[slot]!.name}!`,
      color: '#c084fc',
      life: 1.5,
      maxLife: 1.5,
    });
    return true;
  }

  public repairItem(
    playerId: string,
    npcId: string,
    target: { slot?: ItemSlot; itemId?: string }
  ): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || p.respawnTimer > 0) return false;
    const npc = getNpcById(npcId);
    if (!npc || (!npc.sellsGear && npc.role !== 'armorer')) return false;
    const nx = npc.tx * TILE_SIZE + TILE_SIZE / 2;
    const ny = npc.ty * TILE_SIZE + TILE_SIZE / 2;
    if (dist(p.x, p.y, nx, ny) > 155) return false;

    let item: Item | null = null;
    if (target.slot) {
      item = p.equipment[target.slot];
    } else if (target.itemId) {
      item = p.inventory.find((it) => it.id === target.itemId) ?? null;
    }
    if (!item || item.itemKind === 'potion') return false;

    const norm = ensureItemDurability(item);
    const cost = getItemRepairCost(norm);
    if (cost <= 0) return false;
    if (p.gold < cost) {
      this.pushEffect({
        kind: 'hit_text',
        x: p.x,
        y: p.y - 24,
        text: `Requiere ${cost} Oro`,
        color: '#f87171',
        life: 1.1,
        maxLife: 1.1,
      });
      return false;
    }

    p.gold -= cost;
    const repaired: Item = {
      ...norm,
      durability: norm.maxDurability,
    };
    if (target.slot) {
      p.equipment[target.slot] = repaired;
    } else if (target.itemId) {
      const idx = p.inventory.findIndex((it) => it.id === target.itemId);
      if (idx !== -1) p.inventory[idx] = repaired;
    }

    const d = getDerivedStats(p);
    p.maxHp = d.maxHp;
    p.maxMp = d.maxMp;
    p.maxEnergy = d.maxEnergy;

    this.pushEffect({
      kind: 'level_up',
      x: p.x,
      y: p.y - 24,
      text: `¡Reparado: ${repaired.name}! (-${cost} Oro)`,
      color: '#34d399',
      life: 1.35,
      maxLife: 1.35,
    });
    return true;
  }

  public repairAllEquipment(playerId: string, npcId: string): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || p.respawnTimer > 0) return false;
    const npc = getNpcById(npcId);
    if (!npc || (!npc.sellsGear && npc.role !== 'armorer')) return false;
    const nx = npc.tx * TILE_SIZE + TILE_SIZE / 2;
    const ny = npc.ty * TILE_SIZE + TILE_SIZE / 2;
    if (dist(p.x, p.y, nx, ny) > 155) return false;

    const totalCost = getPlayerTotalRepairCost(p);
    if (totalCost <= 0) return false;
    if (p.gold < totalCost) {
      this.pushEffect({
        kind: 'hit_text',
        x: p.x,
        y: p.y - 24,
        text: `Requiere ${totalCost} Oro`,
        color: '#f87171',
        life: 1.1,
        maxLife: 1.1,
      });
      return false;
    }

    p.gold -= totalCost;
    for (const s of ALL_EQUIPMENT_SLOTS) {
      const eq = p.equipment[s];
      if (eq) {
        const norm = ensureItemDurability(eq);
        p.equipment[s] = { ...norm, durability: norm.maxDurability };
      }
    }
    for (let i = 0; i < p.inventory.length; i++) {
      const it = p.inventory[i];
      if (it.itemKind !== 'potion') {
        const norm = ensureItemDurability(it);
        p.inventory[i] = { ...norm, durability: norm.maxDurability };
      }
    }

    const d = getDerivedStats(p);
    p.maxHp = d.maxHp;
    p.maxMp = d.maxMp;
    p.maxEnergy = d.maxEnergy;

    this.pushEffect({
      kind: 'level_up',
      x: p.x,
      y: p.y - 26,
      text: `¡Todo el equipo reparado! (-${totalCost} Oro)`,
      color: '#34d399',
      life: 1.45,
      maxLife: 1.45,
    });
    return true;
  }

  public restInSafeCity(playerId: string): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || p.respawnTimer > 0 || p.activeDungeonId) return false;
    const tx = Math.floor(p.x / TILE_SIZE);
    const ty = Math.floor(p.y / TILE_SIZE);
    const city = getSafeCityAt(tx, ty);
    if (!city) return false;

    const bld = getBuildingAt(tx, ty);
    const nearNpc = getNearbyNpc(p, 155);
    if (!bld || bld.kind !== 'inn' || !nearNpc || nearNpc.role !== 'innkeeper') {
      this.pushEffect({
        kind: 'hit_text',
        x: p.x,
        y: p.y - 24,
        text: `Entra a ${city.innName} y habla con el posadero`,
        color: '#fbbf24',
        life: 1.5,
        maxLife: 1.5,
      });
      return false;
    }

    const d = getDerivedStats(p);
    p.maxHp = d.maxHp;
    p.maxMp = d.maxMp;
    p.maxEnergy = d.maxEnergy;
    p.hp = p.maxHp;
    p.mp = p.maxMp;
    p.energy = p.maxEnergy;
    p.statuses = p.statuses.filter(
      (s) => s.id !== 'burn' && s.id !== 'poison' && s.id !== 'chill' && s.id !== 'stun'
    );

    this.pushEffect({
      kind: 'heal',
      x: p.x,
      y: p.y,
      radius: 48,
      color: '#34d399',
      life: 0.75,
      maxLife: 0.75,
    });
    this.pushEffect({
      kind: 'level_up',
      x: p.x,
      y: p.y - 26,
      text: `¡Descanso en ${city.innName}! 100%`,
      color: '#34d399',
      life: 1.5,
      maxLife: 1.5,
    });
    return true;
  }

  public resetWorld(): void {
    const existingPlayers = this.snapshot.players;
    const mode = this.snapshot.mode;
    this.snapshot = this.createInitialSnapshot(mode);
    this.respawnQueue = [];
    this.lastBossChestWarnAt.clear();
    this.herbRespawnQueue = [];
    this.spawnInitialDungeons();
    for (const p of existingPlayers) {
      p.x = (TOWN_SPAWN_TX + (p.slotIndex % 2) * 2 - 1) * TILE_SIZE + TILE_SIZE / 2;
      p.y = (TOWN_SPAWN_TY + Math.floor(p.slotIndex / 2) * 2) * TILE_SIZE + TILE_SIZE / 2;
      p.z = 0;
      p.vz = 0;
      p.jumpCooldown = 0;
      p.activeDungeonId = null;
      p.returnX = undefined;
      p.returnY = undefined;
      const d = getDerivedStats(p);
      p.maxHp = d.maxHp;
      p.hp = d.maxHp;
      p.maxMp = d.maxMp;
      p.mp = d.maxMp;
      p.mpRegenDelay = 0;
      p.maxEnergy = d.maxEnergy;
      p.energy = d.maxEnergy;
      p.respawnTimer = 0;
      p.pendingCast = null;
      p.activeChannel = null;
      p.statuses = [];
      p.lastSafeCityId = SAFE_CITIES[0].id;
      this.snapshot.players.push(p);
    }
  }

  private getMapForWorld(dungeonId?: string | null) {
    if (dungeonId) {
      const dng = this.snapshot.dungeons.find((d) => d.id === dungeonId);
      if (dng) {
        return {
          dng,
          map: generateDungeonLayout(dng.seed ?? 1, dng.zoneId, dng.floor, dng.maxFloors).map,
        };
      }
    }
    return { dng: null, map: this.mapData.map };
  }

  private isSolidAtWorld(
    wx: number,
    wy: number,
    radius = 12,
    dungeonId?: string | null
  ): boolean {
    const { dng, map } = this.getMapForWorld(dungeonId);
    const mw = map.width;
    const mh = map.height;
    const tiles = map.tiles;
    const minTx = Math.floor((wx - radius) / TILE_SIZE);
    const maxTx = Math.floor((wx + radius) / TILE_SIZE);
    const minTy = Math.floor((wy - radius) / TILE_SIZE);
    const maxTy = Math.floor((wy + radius) / TILE_SIZE);
    if (minTx < 0 || minTy < 0 || maxTx >= mw || maxTy >= mh) return true;

    for (let cy = 0; cy < 2; cy++) {
      const ty = cy === 0 ? minTy : maxTy;
      const rowOffset = ty * mw;
      for (let cx = 0; cx < 2; cx++) {
        const tx = cx === 0 ? minTx : maxTx;
        const tile = tiles[rowOffset + tx];
        if (isTileSolid(tile)) return true;
        if (tile === TILE_CHEST) {
          const key = dng ? `${dng.id}:${dng.floor}:${tx},${ty}` : `${tx},${ty}`;
          if (!this.openedChestSet.has(key)) return true;
        }
      }
    }
    return false;
  }

  private canPlayerCrossBorder(p: PlayerEntity, nextX: number, nextY: number): boolean {
    if (p.activeDungeonId) return true;
    const curTx = Math.max(0, Math.min(MAP_WIDTH - 1, Math.floor(p.x / TILE_SIZE)));
    const curTy = Math.max(0, Math.min(MAP_HEIGHT - 1, Math.floor(p.y / TILE_SIZE)));
    const nextTx = Math.max(0, Math.min(MAP_WIDTH - 1, Math.floor(nextX / TILE_SIZE)));
    const nextTy = Math.max(0, Math.min(MAP_HEIGHT - 1, Math.floor(nextY / TILE_SIZE)));
    const curBiome = getDetailedBiomeAt(curTx, curTy);
    const targetBiome = getDetailedBiomeAt(nextTx, nextTy);
    if (curBiome === targetBiome) return true;
    if (getRegionTierIndex(targetBiome) <= getRegionTierIndex(curBiome)) return true;
    if (isRegionUnlockedForPlayer(p, targetBiome)) return true;

    const lastWarn = this.lastBorderWarnAt.get(p.id) ?? -999;
    if (this.snapshot.time - lastWarn >= 1.8) {
      this.lastBorderWarnAt.set(p.id, this.snapshot.time);
      const req = getRegionUnlockRequirement(targetBiome);
      this.pushEffect({
        kind: 'border_warning',
        x: p.x,
        y: p.y - 26,
        text: `⚠️ Zona Peligrosa (${req.name}): Requiere Nv. ${req.requiredLevel}+ o derrotar al Jefe de ${req.prevBiomeName ?? 'la zona anterior'}`,
        color: '#fca5a5',
        life: 2.6,
        maxLife: 2.6,
      });
    }
    return false;
  }

  private moveWithCollision(
    entity: { x: number; y: number },
    dx: number,
    dy: number,
    radius = 12,
    dungeonId?: string | null,
    blockingPlayer?: PlayerEntity
  ) {
    if (
      !this.isSolidAtWorld(entity.x + dx, entity.y, radius, dungeonId) &&
      (!blockingPlayer || this.canPlayerCrossBorder(blockingPlayer, entity.x + dx, entity.y))
    ) {
      entity.x += dx;
    }
    if (
      !this.isSolidAtWorld(entity.x, entity.y + dy, radius, dungeonId) &&
      (!blockingPlayer || this.canPlayerCrossBorder(blockingPlayer, entity.x, entity.y + dy))
    ) {
      entity.y += dy;
    }
  }

  private pushEffect(eff: Omit<VisualEffect, 'id'>) {
    if (this.snapshot.effects.length > 100) {
      this.snapshot.effects.shift();
    }
    this.snapshot.effects.push({ id: nextId('fx'), ...eff });
  }

  private grantXp(p: PlayerEntity, amount: number) {
    if (amount <= 0) return;
    p.xp += amount;
    let leveled = false;
    while (p.xp >= p.xpToNext) {
      p.xp -= p.xpToNext;
      p.level += 1;
      p.statPoints += 2;
      p.xpToNext = xpForNextLevel(p.level);
      leveled = true;
    }
    if (leveled) {
      const d = getDerivedStats(p);
      p.maxHp = d.maxHp;
      p.maxMp = d.maxMp;
      p.maxEnergy = d.maxEnergy;
      p.hp = p.maxHp;
      p.mp = p.maxMp;
      p.energy = p.maxEnergy;
      this.pushEffect({
        kind: 'level_up',
        x: p.x,
        y: p.y - 16,
        text: `¡NIVEL ${p.level}! (+2 Puntos)`,
        color: '#fbbf24',
        life: 1.7,
        maxLife: 1.7,
        dungeonId: p.activeDungeonId ?? undefined,
      });
      const newlyUnlocked = syncPlayerUnlockedRegions(p);
      for (const anchor of newlyUnlocked) {
        this.pushEffect({
          kind: 'region_unlock',
          x: p.x,
          y: p.y - 38,
          text: `¡Nueva Región Desbloqueada: ${anchor.name} (${anchor.levelRange})!`,
          color: '#34d399',
          life: 3.4,
          maxLife: 3.4,
          dungeonId: p.activeDungeonId ?? undefined,
        });
      }
    }
  }

  private getEnemyCenterZ(e: EnemyEntity): number {
    return (e.z ?? 0) + (e.isFlying ? 18 : e.type === 'demon_king' ? 48 : e.isBoss ? 34 : 24);
  }

  private moveEnemy(e: EnemyEntity, dx: number, dy: number, radius = 12) {
    if (e.isFlying) {
      const wTiles = e.dungeonId ? DUNGEON_MAP_SIZE : MAP_WIDTH;
      const hTiles = e.dungeonId ? DUNGEON_MAP_SIZE : MAP_HEIGHT;
      const minBound = TILE_SIZE * 1.5;
      const maxBoundX = (wTiles - 1.5) * TILE_SIZE;
      const maxBoundY = (hTiles - 1.5) * TILE_SIZE;
      e.x = clamp(e.x + dx, minBound, maxBoundX);
      e.y = clamp(e.y + dy, minBound, maxBoundY);
    } else {
      this.moveWithCollision(e, dx, dy, radius, e.dungeonId);
    }
  }

  private grantSkillMasteryXp(p: PlayerEntity, skillId: string | undefined, amount: number) {
    if (!skillId || amount <= 0 || !p.learnedSkills.includes(skillId)) return;
    if (!p.skillMasteryXp) p.skillMasteryXp = {};
    let cur = p.skillMastery[skillId] ?? 0;
    if (cur >= SKILL_MASTERY_MAX) return;
    p.skillMasteryXp[skillId] = (p.skillMasteryXp[skillId] ?? 0) + Math.round(amount);
    let leveled = false;
    while (cur < SKILL_MASTERY_MAX) {
      const need = xpForNextSkillMastery(cur);
      if (p.skillMasteryXp[skillId] < need) break;
      p.skillMasteryXp[skillId] -= need;
      cur += 1;
      p.skillMastery[skillId] = cur;
      leveled = true;
    }
    if (cur >= SKILL_MASTERY_MAX) {
      p.skillMasteryXp[skillId] = 0;
    }
    if (leveled) {
      const sk = getSkillById(skillId);
      const reachedMax = cur >= SKILL_MASTERY_MAX;
      this.pushEffect({
        kind: 'level_up',
        x: p.x,
        y: p.y - 30,
        text: reachedMax
          ? `¡${sk?.name ?? 'Hechizo'} MAESTRÍA 10: Solo di el nombre!`
          : `${sk?.name ?? 'Hechizo'} Maestría ${cur}/10`,
        color: reachedMax ? '#fbbf24' : '#c084fc',
        life: reachedMax ? 2.6 : 1.5,
        maxLife: reachedMax ? 2.6 : 1.5,
      });
    }
  }

  private applyStatus(
    target: {
      statuses: { id: StatusEffectId; remaining: number; potency: number; sourceId: string }[];
      immuneStatuses?: StatusEffectId[];
      x?: number;
      y?: number;
    },
    id: StatusEffectId,
    duration: number,
    potency: number,
    sourceId: string
  ) {
    if (target.immuneStatuses?.includes(id)) {
      if (target.x !== undefined && target.y !== undefined && Math.random() < 0.4) {
        this.pushEffect({
          kind: 'hit_text',
          x: target.x,
          y: target.y - 24,
          text: '¡Inmune!',
          color: '#94a3b8',
          life: 0.7,
          maxLife: 0.7,
        });
      }
      return;
    }
    const existing = target.statuses.find((s) => s.id === id);
    if (existing) {
      existing.remaining = Math.max(existing.remaining, duration);
      existing.potency = Math.max(existing.potency, potency);
      existing.sourceId = sourceId;
    } else {
      target.statuses.push({ id, remaining: duration, potency, sourceId });
    }
  }

  private damageEnemy(
    enemy: EnemyEntity,
    rawDmg: number,
    isCrit: boolean,
    attackerId: string,
    knockX = 0,
    knockY = 0,
    skillId?: string,
    element?: SkillElement
  ): 'immune' | 'absorb' | 'resist' | 'weak' | 'normal' {
    if (enemy.hp <= 0) return 'normal';
    const effElement: SkillElement = element ?? 'physical';
    const rawResist = enemy.resistances?.[effElement] ?? 0;
    const baseResist = enemy.immuneElements?.includes(effElement)
      ? Math.max(100, rawResist)
      : rawResist;

    // ZERO penetration: 100%+ immunities and absorptions are strictly absolute
    if (baseResist > 100) {
      const healAmt = Math.max(1, Math.round(rawDmg * 0.2));
      enemy.hp = Math.min(enemy.maxHp, enemy.hp + healAmt);
      this.pushEffect({
        kind: 'absorb',
        x: enemy.x + (Math.random() - 0.5) * 10,
        y: enemy.y - 22,
        z: this.getEnemyCenterZ(enemy),
        text: `+${healAmt} (Absorbido)`,
        color: '#34d399',
        life: 0.9,
        maxLife: 0.9,
        dungeonId: enemy.dungeonId,
      });
      return 'absorb';
    }
    if (baseResist >= 100) {
      this.pushEffect({
        kind: 'resist',
        x: enemy.x + (Math.random() - 0.5) * 10,
        y: enemy.y - 22,
        z: this.getEnemyCenterZ(enemy),
        text: '¡INMUNE!',
        color: '#94a3b8',
        life: 0.8,
        maxLife: 0.8,
        dungeonId: enemy.dungeonId,
      });
      return 'immune';
    }

    const attacker = this.snapshot.players.find((p) => p.id === attackerId);
    const hasVulnerable = enemy.statuses.some((s) => s.id === 'vulnerable');
    // Vulnerable ("Escudo Roto") reduces partial resistances (< 100%) by 30%, never breaking 100%+ immunity
    const effectiveResist = hasVulnerable ? baseResist - 30 : baseResist;
    let effectiveDmg = rawDmg * Math.max(0.05, 1 - effectiveResist / 100);

    // Severe damage penalty when attacking an enemy or boss >10 levels higher
    if (attacker && enemy.level - attacker.level > 10) {
      const gap = enemy.level - attacker.level - 10;
      const gapMult = Math.max(0.02, Math.pow(0.87, gap));
      effectiveDmg *= gapMult;
      if (Math.random() < 0.22) {
        this.pushEffect({
          kind: 'hit_text',
          x: enemy.x + (Math.random() - 0.5) * 12,
          y: enemy.y - 30,
          z: this.getEnemyCenterZ(enemy) + 12,
          text: `¡Nv.+${enemy.level - attacker.level} (-Daño)!`,
          color: '#fb923c',
          life: 0.8,
          maxLife: 0.8,
          dungeonId: enemy.dungeonId,
        });
      }
    }

    // Track repeated elemental weakness hits to break resistance ("Vulnerable / Escudo Roto")
    const isWeakHit = baseResist < 0;
    if (isWeakHit) {
      const prevHits = this.enemyWeaknessHits.get(enemy.id) ?? 0;
      const nextHits = prevHits + (skillId ? 2 : 1);
      if (nextHits >= 3) {
        this.enemyWeaknessHits.set(enemy.id, 0);
        this.applyStatus(enemy, 'vulnerable', 5.0, 30, attackerId);
        this.pushEffect({
          kind: 'chant_text',
          x: enemy.x,
          y: enemy.y - 34,
          z: this.getEnemyCenterZ(enemy) + 14,
          text: '¡ESCUDO ROTO! (-30% Res.)',
          color: '#fde047',
          life: 1.15,
          maxLife: 1.15,
          dungeonId: enemy.dungeonId,
        });
      } else {
        this.enemyWeaknessHits.set(enemy.id, nextHits);
      }
    }

    const dmg = Math.max(1, Math.round(effectiveDmg));
    enemy.hp = Math.max(0, enemy.hp - dmg);
    enemy.hitFlash = 0.14;
    if (knockX !== 0 || knockY !== 0) {
      const kScale = enemy.isBoss ? 0.15 : 1;
      this.moveEnemy(enemy, knockX * kScale, knockY * kScale, enemy.isBoss ? 20 : 12);
    }

    if (attacker && attacker.respawnTimer <= 0 && dmg > 0) {
      const ad = getDerivedStats(attacker);
      if (ad.lifeStealPct > 0) {
        const stolen = Math.max(1, Math.round(dmg * (ad.lifeStealPct / 100)));
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + stolen);
      }
      if (skillId) {
        const dmgRatio = Math.min(1, dmg / Math.max(1, enemy.maxHp));
        const masteryGain = Math.max(4, Math.round(dmgRatio * 52 + Math.sqrt(dmg) * 0.48));
        this.grantSkillMasteryXp(attacker, skillId, masteryGain);
      }
    }

    if (isWeakHit) {
      this.pushEffect({
        kind: 'weak_crit',
        x: enemy.x + (Math.random() - 0.5) * 14,
        y: enemy.y - 22,
        z: this.getEnemyCenterZ(enemy) + 6,
        text: `¡CRÍTICO ELEMENTAL! ${dmg}`,
        color: '#fde047',
        crit: true,
        life: 0.9,
        maxLife: 0.9,
        dungeonId: enemy.dungeonId,
      });
    } else if (effectiveResist >= 50) {
      this.pushEffect({
        kind: 'resist',
        x: enemy.x + (Math.random() - 0.5) * 14,
        y: enemy.y - 18,
        z: this.getEnemyCenterZ(enemy),
        text: `${dmg} (Resistido)`,
        color: '#94a3b8',
        life: 0.72,
        maxLife: 0.72,
        dungeonId: enemy.dungeonId,
      });
    } else {
      this.pushEffect({
        kind: 'hit_text',
        x: enemy.x + (Math.random() - 0.5) * 14,
        y: enemy.y - 18,
        z: this.getEnemyCenterZ(enemy),
        text: isCrit ? `${dmg}!` : `${dmg}`,
        color: isCrit ? '#fbbf24' : '#ffffff',
        crit: isCrit,
        life: 0.65,
        maxLife: 0.65,
        dungeonId: enemy.dungeonId,
      });
    }

    if (enemy.hp <= 0) {
      this.enemyWeaknessHits.delete(enemy.id);
      if (attacker && !enemy.isSummoned) attacker.kills += 1;

      if (!enemy.isSummoned) {
        const baseMult =
          enemy.type === 'demon_king'
            ? 14
            : enemy.dungeonId && enemy.isBoss
            ? 7.5
            : enemy.isBoss
            ? 5
            : enemy.isNamedElite
            ? 3.5
            : enemy.type === 'wyvern'
            ? 1.75
            : enemy.type === 'gargoyle'
            ? 1.45
            : enemy.type === 'golem'
            ? 1.7
            : 1;

        for (const pl of this.snapshot.players) {
          if (
            pl.respawnTimer <= 0 &&
            (pl.activeDungeonId ?? null) === (enemy.dungeonId ?? null) &&
            dist(pl.x, pl.y, enemy.x, enemy.y) < 700
          ) {
            const effectiveXpLv = enemy.level > pl.level + 10 ? pl.level + 10 : enemy.level;
            const xpReward = Math.round(6.5 * Math.pow(Math.max(1, effectiveXpLv), 1.32) * baseMult);
            this.grantXp(pl, xpReward);
            for (const qp of pl.activeQuests) {
              if (qp.completed) continue;
              const qDef = getQuestById(qp.questId);
              if (!qDef) continue;
              const typeMatch =
                qDef.targetEnemyType === 'any' || qDef.targetEnemyType === enemy.type;
              if (qDef.kind !== 'gather' && typeMatch && enemy.level >= qDef.targetMinLevel) {
                qp.progress = Math.min(qp.target, qp.progress + 1);
                if (qp.progress >= qp.target) {
                  qp.completed = true;
                  this.pushEffect({
                    kind: 'level_up',
                    x: pl.x,
                    y: pl.y - 24,
                    text: `¡Misión Lista: ${qDef.name}!`,
                    color: '#34d399',
                    life: 1.8,
                    maxLife: 1.8,
                    dungeonId: pl.activeDungeonId ?? undefined,
                  });
                }
              }
            }
          }
        }

        // Monsters NEVER drop gold (exclusive Chest & Quest gold economy); summoned enemies drop 0 loot & 0 EXP
        const matTable: Record<EnemyType, { primary: CraftingMaterialId; chance: number; secondary?: CraftingMaterialId; secChance?: number }> = {
          slime: { primary: 'herb_mana', chance: 0.36, secondary: 'herb_medicinal', secChance: 0.22 },
          mimic: { primary: 'golem_core', chance: 0.55, secondary: 'goblin_claw', secChance: 0.3 },
          wolf: { primary: 'wolf_fang', chance: 0.45, secondary: 'wolf_pelt', secChance: 0.2 },
          fenrir: { primary: 'wolf_pelt', chance: 0.6, secondary: 'wolf_fang', secChance: 0.35 },
          tiger: { primary: 'wolf_fang', chance: 0.52, secondary: 'wolf_pelt', secChance: 0.32 },
          boar: { primary: 'wolf_pelt', chance: 0.46, secondary: 'wolf_fang', secChance: 0.25 },
          spider: { primary: 'goblin_claw', chance: 0.44, secondary: 'herb_vigor', secChance: 0.18 },
          scorpion: { primary: 'goblin_claw', chance: 0.5, secondary: 'gargoyle_shard', secChance: 0.22 },
          wasp: { primary: 'raven_feather', chance: 0.44, secondary: 'herb_mana', secChance: 0.2 },
          goblin: { primary: 'goblin_claw', chance: 0.42 },
          kobold: { primary: 'goblin_claw', chance: 0.44 },
          orc: { primary: 'goblin_claw', chance: 0.55, secondary: 'wolf_pelt', secChance: 0.28 },
          lizardman: { primary: 'dragon_scale', chance: 0.42, secondary: 'goblin_claw', secChance: 0.24 },
          archer: { primary: 'cursed_bone', chance: 0.42 },
          skeleton: { primary: 'cursed_bone', chance: 0.45 },
          lich: { primary: 'necromancer_dust', chance: 0.7, secondary: 'cursed_bone', secChance: 0.45 },
          dark_knight: { primary: 'cursed_bone', chance: 0.58, secondary: 'warden_horn', secChance: 0.25 },
          wraith: { primary: 'necromancer_dust', chance: 0.52, secondary: 'cursed_bone', secChance: 0.28 },
          necromancer: { primary: 'necromancer_dust', chance: 0.52 },
          golem: { primary: 'golem_core', chance: 0.5 },
          elemental: { primary: 'golem_core', chance: 0.54, secondary: 'necromancer_dust', secChance: 0.26 },
          treant: { primary: 'golem_core', chance: 0.52, secondary: 'herb_medicinal', secChance: 0.35 },
          raven: { primary: 'raven_feather', chance: 0.45 },
          gargoyle: { primary: 'gargoyle_shard', chance: 0.5 },
          wyvern: { primary: 'dragon_scale', chance: 0.48, secondary: 'raven_feather', secChance: 0.24 },
          dragon: { primary: 'dragon_scale', chance: 0.9, secondary: 'gargoyle_shard', secChance: 0.55 },
          chimera: { primary: 'dragon_scale', chance: 0.65, secondary: 'warden_horn', secChance: 0.35 },
          demon: { primary: 'warden_horn', chance: 0.6, secondary: 'gargoyle_shard', secChance: 0.35 },
          warden: { primary: 'warden_horn', chance: 0.9 },
          demon_king: { primary: 'demon_heart', chance: 1.0, secondary: 'warden_horn', secChance: 0.9 },
        };
        const matRule = matTable[enemy.type];
        if (matRule && Math.random() < matRule.chance) {
          const qty = enemy.isBoss || enemy.isNamedElite ? 2 : 1;
          this.snapshot.groundLoot.push({
            id: nextId('loot'),
            x: enemy.x + 6,
            y: enemy.y - 8,
            materialId: matRule.primary,
            materialCount: qty,
            life: 65,
            dungeonId: enemy.dungeonId,
          });
        }
        if (matRule?.secondary && matRule.secChance && Math.random() < matRule.secChance) {
          this.snapshot.groundLoot.push({
            id: nextId('loot'),
            x: enemy.x - 8,
            y: enemy.y + 8,
            materialId: matRule.secondary,
            materialCount: enemy.isBoss ? 2 : 1,
            life: 65,
            dungeonId: enemy.dungeonId,
          });
        }

        if (enemy.isBoss || enemy.isNamedElite || (enemy.level >= 25 && Math.random() < 0.14)) {
          const etherAmt =
            enemy.type === 'demon_king' ? 60 : enemy.isBoss ? 12 : enemy.isNamedElite ? 3 : 1;
          this.snapshot.groundLoot.push({
            id: nextId('loot'),
            x: enemy.x,
            y: enemy.y - 10,
            etherCoins: etherAmt,
            life: 60,
            dungeonId: enemy.dungeonId,
          });
        }

        if (enemy.isBoss || enemy.isNamedElite) {
          const book = pickSkillBookForDrop(
            enemy.level,
            attacker?.classId,
            attacker?.learnedSkills
          );
          this.snapshot.groundLoot.push({
            id: nextId('loot'),
            x: enemy.x - 16,
            y: enemy.y + 10,
            skillBookId: book.id,
            life: 70,
            dungeonId: enemy.dungeonId,
          });
        }

        const dropRoll = Math.random();
        const equipDropChance =
          enemy.isBoss || enemy.isNamedElite
            ? 0.65
            : enemy.dungeonId
            ? 0.3
            : 0.25;
        if (dropRoll < equipDropChance) {
          const isDngBoss = Boolean(enemy.dungeonId && enemy.isBoss);
          const dropLevel = Math.max(
            1,
            enemy.level + Math.floor(Math.random() * 7) - 3
          );
          const rarity =
            enemy.type === 'demon_king'
              ? 'relic'
              : rollMobDropRarity(dropLevel, enemy.isBoss || Boolean(enemy.isNamedElite), isDngBoss);
          const dropClass =
            attacker && Math.random() < 0.72 ? attacker.classId : undefined;
          const item = generateProceduralItem(dropLevel, rarity, {
            classRestriction: dropClass,
            enchantChance: enemy.isBoss || enemy.isNamedElite ? 0.72 : enemy.dungeonId ? 0.35 : 0.2,
          });
          this.snapshot.groundLoot.push({
            id: nextId('loot'),
            x: enemy.x + 12,
            y: enemy.y + 4,
            item,
            life: 75,
            dungeonId: enemy.dungeonId,
          });
        } else if (Math.random() < (enemy.isBoss || enemy.isNamedElite ? 0.22 : 0.08)) {
          this.snapshot.groundLoot.push({
            id: nextId('loot'),
            x: enemy.x + 8,
            y: enemy.y,
            potionKind: 'escape',
            life: 55,
            dungeonId: enemy.dungeonId,
          });
        } else if (Math.random() < 0.1) {
          const potKinds: PotionKind[] = ['hp', 'mp', 'energy'];
          const pKind = potKinds[Math.floor(Math.random() * potKinds.length)];
          this.snapshot.groundLoot.push({
            id: nextId('loot'),
            x: enemy.x + 8,
            y: enemy.y,
            potionKind: pKind,
            life: 45,
            dungeonId: enemy.dungeonId,
          });
        }
      }

      // Multi-floor isolated Dungeon progression & Boss Chest unlock on final floor
      if (enemy.dungeonId && !enemy.isSummoned) {
        const dng = this.snapshot.dungeons.find((d) => d.id === enemy.dungeonId);
        if (dng) {
          dng.remainingMobs = Math.max(0, dng.remainingMobs - 1);
          if (enemy.isBoss) dng.bossAlive = false;

          if (dng.remainingMobs <= 0 && dng.floor < dng.maxFloors) {
            dng.portalOpen = true;
            this.pushEffect({
              kind: 'level_up',
              x: enemy.x,
              y: enemy.y - 28,
              text: `¡Piso ${dng.floor}/${dng.maxFloors} despejado! Pulsa [G] en el portal`,
              color: dng.color,
              life: 2.6,
              maxLife: 2.6,
              dungeonId: dng.id,
            });
          } else if (dng.remainingMobs <= 0) {
            dng.bossAlive = false;
            dng.bossChestUnlocked = true;
            dng.portalOpen = true;
            const bcx = (dng.bossChestTx ?? dng.nextPortalTx ?? Math.floor(enemy.x / TILE_SIZE)) * TILE_SIZE + TILE_SIZE / 2;
            const bcy = (dng.bossChestTy ?? dng.nextPortalTy ?? Math.floor(enemy.y / TILE_SIZE)) * TILE_SIZE + TILE_SIZE / 2;
            this.pushEffect({
              kind: 'nova',
              x: bcx,
              y: bcy,
              radius: 95,
              color: '#fbbf24',
              life: 0.9,
              maxLife: 0.9,
              dungeonId: dng.id,
            });
            this.pushEffect({
              kind: 'level_up',
              x: bcx,
              y: bcy - 34,
              text: `¡COFRE DEL JEFE DESBLOQUEADO! Recógelo antes de salir [G]`,
              color: '#fbbf24',
              life: 3.2,
              maxLife: 3.2,
              dungeonId: dng.id,
            });
          }
        }
      } else if (enemy.spawnIndex >= 0 && !enemy.isSummoned) {
        if (this.isFixedWorldBossSpawn(enemy.type)) {
          this.respawnQueue.push({
            spawnIndex: enemy.spawnIndex,
            timer: 600,
          });
        } else {
          this.wildRespawnBlockedUntil.set(enemy.spawnIndex, this.snapshot.time + 600);
        }
      }

      if (!enemy.isSummoned && enemy.isBoss) {
        const dngForBoss = enemy.dungeonId
          ? this.snapshot.dungeons.find((d) => d.id === enemy.dungeonId)
          : undefined;
        const bossBiome = dngForBoss
          ? getBiomeForDungeonZone(dngForBoss.zoneId, dngForBoss.level)
          : getDetailedBiomeAt(
              Math.max(0, Math.min(MAP_WIDTH - 1, Math.floor(enemy.x / TILE_SIZE))),
              Math.max(0, Math.min(MAP_HEIGHT - 1, Math.floor(enemy.y / TILE_SIZE)))
            );
        for (const pl of this.snapshot.players) {
          if (pl.respawnTimer <= 0 && (pl.activeDungeonId ?? null) === (enemy.dungeonId ?? null)) {
            const unlockedAnchor = unlockNextRegionAfterBoss(pl, bossBiome);
            if (unlockedAnchor) {
              this.pushEffect({
                kind: 'region_unlock',
                x: pl.x,
                y: pl.y - 36,
                text: `¡Nueva Región Desbloqueada: ${unlockedAnchor.name} (${unlockedAnchor.levelRange})!`,
                color: '#34d399',
                life: 3.6,
                maxLife: 3.6,
                dungeonId: pl.activeDungeonId ?? undefined,
              });
            }
          }
        }
      }

      if (enemy.type === 'demon_king') {
        this.snapshot.demonKingDefeated = true;
        this.pushEffect({
          kind: 'level_up',
          x: enemy.x,
          y: enemy.y - 28,
          text: '¡REY DEMONIO DERROTADO!',
          color: '#34d399',
          life: 3.5,
          maxLife: 3.5,
        });
      }
    }

    return isWeakHit ? 'weak' : effectiveResist >= 50 ? 'resist' : 'normal';
  }

  private wearPlayerWeapon(p: PlayerEntity, amount: number) {
    if (!p.equipment.weapon || amount <= 0) return;
    const norm = ensureItemDurability(p.equipment.weapon);
    const prevDur = norm.durability ?? norm.maxDurability ?? 100;
    if (prevDur <= 0) {
      p.equipment.weapon = norm;
      return;
    }
    const nextDur = Math.max(0, prevDur - amount);
    p.equipment.weapon = { ...norm, durability: nextDur };
    if (nextDur <= 0) {
      const nd = getDerivedStats(p);
      p.maxHp = nd.maxHp;
      p.maxMp = nd.maxMp;
      p.maxEnergy = nd.maxEnergy;
      this.pushEffect({
        kind: 'weapon_break',
        x: p.x,
        y: p.y - 24,
        z: 26,
        text: '¡ARMA ROTA! (-75% Daño)',
        color: '#ef4444',
        life: 1.7,
        maxLife: 1.7,
        dungeonId: p.activeDungeonId ?? undefined,
      });
    }
  }

  private damagePlayer(p: PlayerEntity, rawDmg: number, attackerEnemy?: EnemyEntity) {
    if (p.respawnTimer > 0 || p.invulnTimer > 0) return;
    const dngScope = p.activeDungeonId ?? undefined;

    // Active Shield Guard (Right-Click hold): 100% damage absorbed, consumes shield durability
    if (p.isBlocking && p.equipment.shield) {
      const sh = ensureItemDurability(p.equipment.shield);
      const curDur = sh.durability ?? sh.maxDurability ?? 100;
      if (curDur > 0) {
        const heavy = isHeavyShieldItem(sh);
        const dmgPerDur = heavy ? 16 : 10;
        const acc = (this.shieldWearAcc.get(p.id) ?? 0) + Math.max(0.4, rawDmg / dmgPerDur);
        const wearPts = Math.floor(acc);
        this.shieldWearAcc.set(p.id, acc - wearPts);
        const nextDur = Math.max(0, curDur - wearPts);
        p.invulnTimer = 0.22;

        if (nextDur <= 0) {
          p.equipment.shield = null;
          p.isBlocking = false;
          this.shieldWearAcc.set(p.id, 0);
          const nd = getDerivedStats(p);
          p.maxHp = nd.maxHp;
          p.maxMp = nd.maxMp;
          p.maxEnergy = nd.maxEnergy;
          p.hp = Math.min(p.maxHp, p.hp);
          this.pushEffect({
            kind: 'shield_break',
            x: p.x,
            y: p.y - 18,
            z: 24,
            text: '¡ESCUDO DESTRUIDO!',
            color: '#ef4444',
            life: 1.6,
            maxLife: 1.6,
            dungeonId: dngScope,
          });
        } else {
          p.equipment.shield = { ...sh, durability: nextDur };
          this.pushEffect({
            kind: 'block',
            x: p.x + p.facingX * 14,
            y: p.y + p.facingY * 14,
            z: 22,
            text: wearPts > 0 ? `¡BLOQUEADO! (-${wearPts})` : '¡BLOQUEADO!',
            color: '#93c5fd',
            life: 0.72,
            maxLife: 0.72,
            dungeonId: dngScope,
          });
        }
        return;
      }
    }

    const d = getDerivedStats(p);
    const armorScaleBase = 80 + (attackerEnemy ? attackerEnemy.level : p.level) * 3.5;
    const mitigation =
      (armorScaleBase / (armorScaleBase + d.armor * 1.25)) *
      (1 - Math.min(0.65, d.damageReductionPct));
    const postMitDmg = Math.max(1, Math.round(rawDmg * mitigation));
    let dmg = postMitDmg;

    if (p.shield > 0) {
      const absorbed = Math.min(p.shield, dmg);
      p.shield -= absorbed;
      dmg -= absorbed;
    }

    p.hp = Math.max(0, p.hp - dmg);
    p.hitFlash = 0.16;
    p.invulnTimer = 0.22;

    if (d.thornsReflectPct > 0 && attackerEnemy && attackerEnemy.hp > 0) {
      const thornsDmg = Math.max(2, Math.round(postMitDmg * d.thornsReflectPct + d.armor * 0.35));
      this.damageEnemy(attackerEnemy, thornsDmg, false, p.id);
      if (p.classId === 'vanguard') {
        this.applyStatus(attackerEnemy, 'taunt', 3.2, 1, p.id);
      }
    }

    if (dmg > 0) {
      this.pushEffect({
        kind: 'hit_text',
        x: p.x,
        y: p.y - 18,
        text: `-${dmg}`,
        color: '#f87171',
        life: 0.65,
        maxLife: 0.65,
        dungeonId: dngScope,
      });
    }

    if (p.hp <= 0) {
      p.deaths += 1;
      p.respawnTimer = 4.5;
      p.pendingCast = null;
      p.activeChannel = null;
      p.isBlocking = false;
      p.statuses = [];
      p.shield = 0;

      const hasMat = Object.values(p.materials).some((v) => v > 0);
      const hasEq = ALL_EQUIPMENT_SLOTS.some((s) => Boolean(p.equipment[s]));
      const hasLoot =
        hasEq ||
        p.inventory.length > 0 ||
        p.hpPotions > 0 ||
        p.mpPotions > 0 ||
        p.energyPotions > 0 ||
        p.escapeScrolls > 0 ||
        hasMat ||
        p.gold > 0;

      if (hasLoot) {
        this.snapshot.deathBags.push({
          id: nextId('bag'),
          ownerId: p.id,
          ownerName: p.name,
          x: p.x,
          y: p.y,
          items: p.inventory.map((it) => ({ ...it })),
          equipment: {
            weapon: p.equipment.weapon ? { ...p.equipment.weapon } : null,
            shield: p.equipment.shield ? { ...p.equipment.shield } : null,
            helmet: p.equipment.helmet ? { ...p.equipment.helmet } : null,
            shoulders: p.equipment.shoulders ? { ...p.equipment.shoulders } : null,
            armor: p.equipment.armor ? { ...p.equipment.armor } : null,
            gloves: p.equipment.gloves ? { ...p.equipment.gloves } : null,
            belt: p.equipment.belt ? { ...p.equipment.belt } : null,
            pants: p.equipment.pants ? { ...p.equipment.pants } : null,
            boots: p.equipment.boots ? { ...p.equipment.boots } : null,
            ring: p.equipment.ring ? { ...p.equipment.ring } : null,
            ring2: p.equipment.ring2 ? { ...p.equipment.ring2 } : null,
            amulet: p.equipment.amulet ? { ...p.equipment.amulet } : null,
          },
          hpPotions: p.hpPotions,
          mpPotions: p.mpPotions,
          energyPotions: p.energyPotions,
          escapeScrolls: p.escapeScrolls,
          materials: { ...p.materials },
          gold: p.gold,
          createdAt: this.snapshot.time,
          dungeonId: dngScope,
        });
        p.equipment = emptyEquipment();
        p.inventory = [];
        p.hpPotions = 0;
        p.mpPotions = 0;
        p.energyPotions = 0;
        p.escapeScrolls = 0;
        p.materials = {};
        p.gold = 0;
        const resetStats = getDerivedStats(p);
        p.maxHp = resetStats.maxHp;
        p.maxMp = resetStats.maxMp;
        p.maxEnergy = resetStats.maxEnergy;
        this.pushEffect({
          kind: 'level_up',
          x: p.x,
          y: p.y - 24,
          text: '¡MOCHILA CAÍDA! Vuelve a recuperarla',
          color: '#f59e0b',
          life: 2.4,
          maxLife: 2.4,
          dungeonId: dngScope,
        });
      }
    } else if (p.pendingCast && dmg >= p.maxHp * 0.1) {
      this.applyCastCancelPenalty(p, 'interrupted');
    } else if (p.activeChannel && dmg >= p.maxHp * 0.14) {
      this.stopChannel(p.id, '¡Canalización interrumpida!');
    }
  }

  public step(dt: number): void {
    const safeDt = Math.min(dt, 0.08);
    this.snapshot.tick += 1;
    this.snapshot.time += safeDt;

    for (const k of Object.keys(this.snapshot.shrineCooldowns)) {
      if (this.snapshot.shrineCooldowns[k] > 0) {
        this.snapshot.shrineCooldowns[k] = Math.max(0, this.snapshot.shrineCooldowns[k] - safeDt);
      }
    }

    if (this.herbRespawnQueue.length > 0) {
      const pendingHerbs: typeof this.herbRespawnQueue = [];
      for (const hJob of this.herbRespawnQueue) {
        hJob.timer -= safeDt;
        if (hJob.timer <= 0) {
          this.snapshot.herbs.push({ id: hJob.id, kind: hJob.kind, x: hJob.x, y: hJob.y });
        } else {
          pendingHerbs.push(hJob);
        }
      }
      this.herbRespawnQueue = pendingHerbs;
    }

    // Handle natural enemy respawns across the sandbox
    if (this.respawnQueue.length > 0) {
      const pending: RespawnJob[] = [];
      for (const job of this.respawnQueue) {
        job.timer -= safeDt;
        if (job.timer <= 0) {
          const sp = this.mapData.spawns[job.spawnIndex];
          if (sp) {
            this.snapshot.enemies.push(
              createEnemy(job.spawnIndex, sp.type, sp.tx, sp.ty, sp.level)
            );
          }
        } else {
          pending.push(job);
        }
      }
      this.respawnQueue = pending;
    }

    for (const p of this.snapshot.players) {
      this.updatePlayer(p, safeDt);
    }

    this.wildSpawnSyncTimer -= safeDt;
    if (this.wildSpawnSyncTimer <= 0) {
      this.wildSpawnSyncTimer = 0.45;
      this.syncWildEnemySpawns(false);
    }

    this.updateDungeons(safeDt);
    this.updateZones(safeDt);

    // Precompute per-tick player derived stats & Safe City flags once for all enemies
    this.playerDerivedCache.clear();
    this.playerInTownCache.clear();
    for (let i = 0; i < this.snapshot.players.length; i++) {
      const p = this.snapshot.players[i];
      if (p.respawnTimer <= 0) {
        this.playerDerivedCache.set(p.id, getDerivedStats(p));
        this.playerInTownCache.set(
          p.id,
          !p.activeDungeonId && isInTown(Math.floor(p.x / TILE_SIZE), Math.floor(p.y / TILE_SIZE))
        );
      }
    }

    const hibernateDistSq = ENTITY_HIBERNATE_RADIUS_SIM * ENTITY_HIBERNATE_RADIUS_SIM;
    const activeDistSq = 1200 * 1200;
    let hasDeadEnemy = false;
    const enemies = this.snapshot.enemies;
    const players = this.snapshot.players;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.hp <= 0) {
        hasDeadEnemy = true;
        continue;
      }
      // Hibernate AI cleanly when all same-world players are beyond 100 world units (2400 sim px)
      let minDistSq = Infinity;
      const eDungeon = e.dungeonId ?? null;
      for (let j = 0; j < players.length; j++) {
        const p = players[j];
        if (p.respawnTimer <= 0 && (p.activeDungeonId ?? null) === eDungeon) {
          const dx = e.x - p.x;
          const dy = e.y - p.y;
          const pdSq = dx * dx + dy * dy;
          if (pdSq < minDistSq) minDistSq = pdSq;
        }
      }
      if (minDistSq > hibernateDistSq) continue;
      if (minDistSq < activeDistSq || e.statuses.length > 0 || e.hitFlash > 0 || (e.isBoss && e.hp < e.maxHp)) {
        this.updateEnemy(e, safeDt);
      }
      if (e.hp <= 0 || (e.dungeonId && !this.snapshot.dungeons.some((d) => d.id === e.dungeonId))) {
        hasDeadEnemy = true;
      }
    }
    if (hasDeadEnemy) {
      this.snapshot.enemies = enemies.filter(
        (e) => e.hp > 0 && (!e.dungeonId || this.snapshot.dungeons.some((d) => d.id === e.dungeonId))
      );
    }

    this.updateProjectiles(safeDt);

    let hasExpiredLoot = false;
    const groundLoot = this.snapshot.groundLoot;
    for (let i = 0; i < groundLoot.length; i++) {
      const l = groundLoot[i];
      l.life -= safeDt;
      if (l.life <= 0) hasExpiredLoot = true;
    }
    if (hasExpiredLoot) {
      this.snapshot.groundLoot = groundLoot.filter((l) => l.life > 0);
    }

    let hasExpiredFx = false;
    const effects = this.snapshot.effects;
    for (let i = 0; i < effects.length; i++) {
      const fx = effects[i];
      fx.life -= safeDt;
      if (fx.life <= 0) hasExpiredFx = true;
    }
    if (hasExpiredFx) {
      this.snapshot.effects = effects.filter((fx) => fx.life > 0);
    }
  }

  private updateZones(dt: number) {
    const aliveZones: typeof this.snapshot.zones = [];
    for (const z of this.snapshot.zones) {
      z.life -= dt;
      if (z.life <= 0) continue;

      z.tickTimer -= dt;
      if (z.kind === 'gravity_well') {
        for (const e of this.snapshot.enemies) {
          if ((e.dungeonId ?? null) !== (z.dungeonId ?? null)) continue;
          const d = dist(z.x, z.y, e.x, e.y);
          if (d <= z.radius && d > 8) {
            const pull = (e.isBoss ? 25 : 72) * dt;
            const dx = (z.x - e.x) / d;
            const dy = (z.y - e.y) / d;
            this.moveEnemy(e, dx * pull, dy * pull, e.isBoss ? 20 : 12);
          }
        }
        if (z.tickTimer <= 0) {
          z.tickTimer = 0.55;
          for (const e of this.snapshot.enemies) {
            if ((e.dungeonId ?? null) === (z.dungeonId ?? null) && dist(z.x, z.y, e.x, e.y) <= z.radius) {
              this.damageEnemy(e, z.power * 0.55, false, z.ownerId, 0, 0, z.skillId, 'arcane');
              this.applyStatus(e, 'chill', 0.9, 1, z.ownerId);
            }
          }
        }
      } else if (z.kind === 'sanctuary_circle') {
        if (z.tickTimer <= 0) {
          z.tickTimer = 0.8;
          let healedAny = false;
          for (const ally of this.snapshot.players) {
            if (
              ally.respawnTimer <= 0 &&
              (ally.activeDungeonId ?? null) === (z.dungeonId ?? null) &&
              dist(z.x, z.y, ally.x, ally.y) <= z.radius
            ) {
              const heal = Math.round(z.power * 0.65);
              ally.hp = Math.min(ally.maxHp, ally.hp + heal);
              healedAny = true;
              this.pushEffect({
                kind: 'hit_text',
                x: ally.x,
                y: ally.y - 20,
                text: `+${heal}`,
                color: '#34d399',
                life: 0.6,
                maxLife: 0.6,
                dungeonId: z.dungeonId,
              });
            }
          }
          if (healedAny && z.skillId) {
            const owner = this.snapshot.players.find((pl) => pl.id === z.ownerId);
            if (owner) this.grantSkillMasteryXp(owner, z.skillId, 10);
          }
          for (const e of this.snapshot.enemies) {
            if ((e.dungeonId ?? null) === (z.dungeonId ?? null) && dist(z.x, z.y, e.x, e.y) <= z.radius) {
              this.damageEnemy(e, z.power * 0.45, false, z.ownerId, 0, 0, z.skillId, 'holy');
            }
          }
        }
      }
      aliveZones.push(z);
    }
    this.snapshot.zones = aliveZones;
  }

  private updatePlayer(p: PlayerEntity, dt: number) {
    if (p.respawnTimer > 0) {
      p.respawnTimer -= dt;
      if (p.respawnTimer <= 0) {
        p.respawnTimer = 0;
        const d = getDerivedStats(p);
        const respawnCity =
          SAFE_CITIES.find((c) => c.id === p.lastSafeCityId) ?? SAFE_CITIES[0];
        p.activeDungeonId = null;
        p.returnX = undefined;
        p.returnY = undefined;
        p.z = 0;
        p.vz = 0;
        p.jumpCooldown = 0;
        p.x = (respawnCity.centerTx + (p.slotIndex % 2) * 2 - 1) * TILE_SIZE + TILE_SIZE / 2;
        p.y = (respawnCity.centerTy + 4 + Math.floor(p.slotIndex / 2) * 2) * TILE_SIZE + TILE_SIZE / 2;
        p.hp = d.maxHp;
        p.mp = d.maxMp;
        p.energy = d.maxEnergy;
        p.invulnTimer = 2.0;
        this.pushEffect({
          kind: 'level_up',
          x: p.x,
          y: p.y - 20,
          text: `Renaciste en ${respawnCity.name}`,
          color: '#38bdf8',
          life: 1.8,
          maxLife: 1.8,
        });
      }
      return;
    }

    const d = getDerivedStats(p);
    p.maxHp = d.maxHp;
    p.maxMp = d.maxMp;
    p.maxEnergy = d.maxEnergy;
    p.mpRegenDelay = Math.max(0, (p.mpRegenDelay ?? 0) - dt);
    if (!p.activeChannel && p.mpRegenDelay <= 0) {
      p.mp = Math.min(p.maxMp, p.mp + d.mpRegen * dt);
    }
    p.energy = Math.min(p.maxEnergy, p.energy + d.energyRegen * dt);

    // Passive resting recovery & respawn checkpoint tracking inside any Safe City (overworld only)
    if (!p.activeDungeonId) {
      const safePtx = Math.floor(p.x / TILE_SIZE);
      const safePty = Math.floor(p.y / TILE_SIZE);
      const visitedCity = getSafeCityAt(safePtx, safePty);
      if (visitedCity) {
        if (p.lastSafeCityId !== visitedCity.id) {
          p.lastSafeCityId = visitedCity.id;
          if (!p.discoveredWaystones.includes(visitedCity.waystoneId)) {
            p.discoveredWaystones.push(visitedCity.waystoneId);
          }
          this.pushEffect({
            kind: 'level_up',
            x: p.x,
            y: p.y - 26,
            text: `Punto de reaparición: ${visitedCity.name}`,
            color: '#34d399',
            life: 1.8,
            maxLife: 1.8,
          });
        }
        p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.06 * dt);
        if (!p.activeChannel && (p.mpRegenDelay ?? 0) <= 0) {
          p.mp = Math.min(p.maxMp, p.mp + p.maxMp * 0.025 * dt);
        }
        p.energy = Math.min(p.maxEnergy, p.energy + p.maxEnergy * 0.1 * dt);
        p.statuses = p.statuses.filter(
          (s) => s.id !== 'burn' && s.id !== 'poison' && s.id !== 'chill'
        );
      }
    }

    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.basicCooldown = Math.max(0, p.basicCooldown - dt);
    p.jumpCooldown = Math.max(0, (p.jumpCooldown ?? 0) - dt);
    p.potionCooldown = Math.max(0, p.potionCooldown - dt);

    for (const skId of Object.keys(p.skillCooldowns)) {
      if (p.skillCooldowns[skId] > 0) {
        p.skillCooldowns[skId] = Math.max(0, p.skillCooldowns[skId] - dt);
      }
    }

    if (p.pendingCast) {
      p.pendingCast.elapsed += dt;
      if (p.pendingCast.phase === 'ready') {
        const drainRate = p.pendingCast.manaDrainPerSec ?? Math.max(2, d.maxMp * 0.015);
        p.mp = Math.max(0, p.mp - drainRate * dt);
        p.mpRegenDelay = Math.max(p.mpRegenDelay ?? 0, 1.2);
        if (p.mp <= 0.1) {
          p.mp = 0;
          p.pendingCast = null;
          this.pushEffect({
            kind: 'hit_text',
            x: p.x,
            y: p.y - 30,
            text: '¡Sin Maná! Conjuro disipado',
            color: '#f87171',
            life: 1.15,
            maxLife: 1.15,
            dungeonId: p.activeDungeonId ?? undefined,
          });
        }
      }
    }

    let stunned = false;
    for (const s of p.statuses) {
      s.remaining -= dt;
      if (s.id === 'burn' || s.id === 'poison') {
        p.hp = Math.max(1, p.hp - s.potency * dt);
      } else if (s.id === 'regen') {
        p.hp = Math.min(p.maxHp, p.hp + s.potency * dt);
      } else if (s.id === 'stun') {
        stunned = true;
      }
    }
    p.statuses = p.statuses.filter((s) => s.remaining > 0);
    if (!p.statuses.some((s) => s.id === 'shield')) {
      p.shield = Math.max(0, p.shield - 12 * dt);
    }

    const inp = this.inputs.get(p.id);
    if (!inp || stunned) {
      if (stunned && p.activeChannel) {
        this.stopChannel(p.id, '¡Aturdido!');
      }
      p.vx = 0;
      p.vy = 0;
      return;
    }

    if (Math.hypot(inp.aimX, inp.aimY) > 0.1) {
      const len = Math.hypot(inp.aimX, inp.aimY);
      p.facingX = inp.aimX / len;
      p.facingY = inp.aimY / len;
    } else if (Math.hypot(inp.moveX, inp.moveY) > 0.1) {
      const len = Math.hypot(inp.moveX, inp.moveY);
      p.facingX = inp.moveX / len;
      p.facingY = inp.moveY / len;
    }

    // Active maintained/channeled spell upkeep
    if (p.activeChannel) {
      const chSk = getSkillById(p.activeChannel.skillId);
      if (!chSk || p.mp <= 1) {
        this.stopChannel(p.id, p.mp <= 1 ? 'Sin Maná' : undefined);
      } else {
        p.mp = Math.max(0, p.mp - p.activeChannel.manaPerSec * dt);
        p.mpRegenDelay = 3.0;
        const aimLen = Math.hypot(inp.aimX, inp.aimY);
        const fx = aimLen > 0.05 ? inp.aimX / aimLen : p.facingX;
        const fy = aimLen > 0.05 ? inp.aimY / aimLen : p.facingY;
        const aimRange = Math.max(120, chSk.effectProfile.range || 240);
        const baseG = getSimGroundHeightForWorld(p.x, p.y, p.activeDungeonId);
        const startAbsZ = baseG + (p.z ?? 0) + 25;
        if (
          inp.aimTargetX !== undefined &&
          inp.aimTargetY !== undefined &&
          Number.isFinite(inp.aimTargetX) &&
          Number.isFinite(inp.aimTargetY)
        ) {
          const tdx = inp.aimTargetX - p.x;
          const tdy = inp.aimTargetY - p.y;
          const tAbsZ =
            getSimGroundHeightForWorld(inp.aimTargetX, inp.aimTargetY, p.activeDungeonId) +
            (inp.aimTargetZ ?? 18);
          const tdz = tAbsZ - startAbsZ;
          const tLen = Math.hypot(tdx, tdy, tdz) || 1;
          p.activeChannel.targetX = p.x + (tdx / tLen) * aimRange;
          p.activeChannel.targetY = p.y + (tdy / tLen) * aimRange;
          p.activeChannel.targetZ = clamp(startAbsZ + (tdz / tLen) * aimRange, baseG + 2, 1600);
        } else if (
          inp.aimDirX !== undefined &&
          inp.aimDirY !== undefined &&
          inp.aimDirZ !== undefined
        ) {
          const dLen = Math.hypot(inp.aimDirX, inp.aimDirY, inp.aimDirZ) || 1;
          const dx = inp.aimDirX / dLen;
          const dy = inp.aimDirY / dLen;
          const dz = inp.aimDirZ / dLen;
          p.activeChannel.targetX = p.x + dx * aimRange;
          p.activeChannel.targetY = p.y + dy * aimRange;
          p.activeChannel.targetZ = clamp(startAbsZ + dz * aimRange, baseG + 2, 1600);
        } else {
          p.activeChannel.targetX = p.x + fx * aimRange;
          p.activeChannel.targetY = p.y + fy * aimRange;
          p.activeChannel.targetZ = clamp(
            baseG + (p.z ?? 0) + 25 + (inp.aimZ ?? 0) * aimRange,
            baseG + 2,
            1600
          );
        }
        p.activeChannel.elapsed += dt;
        p.activeChannel.tickAcc += dt;
        const tickRate = chSk.effectProfile.tickRate ?? 0.22;
        while (p.activeChannel && p.activeChannel.tickAcc >= tickRate) {
          p.activeChannel.tickAcc -= tickRate;
          this.executeChannelTick(p, chSk, d);
        }
        if (p.mp <= 0.5) {
          this.stopChannel(p.id, 'Sin Maná');
        }
      }
    }

    const canBlock = Boolean(
      inp.blocking &&
        p.equipment.shield &&
        (p.equipment.shield.durability ?? p.equipment.shield.maxDurability ?? 1) > 0 &&
        !p.pendingCast &&
        !p.activeChannel &&
        p.respawnTimer <= 0 &&
        !stunned
    );
    p.isBlocking = canBlock;

    const moveMult = p.activeChannel ? 0.72 : canBlock ? 0.68 : 1;
    if (!p.activeChannel && inp.jump && (p.z ?? 0) <= 0.5 && p.jumpCooldown <= 0) {
      p.vz = 265;
      p.z = 0.6;
      p.jumpCooldown = 0.15;
    }
    if ((p.z ?? 0) > 0 || (p.vz ?? 0) > 0) {
      p.vz = (p.vz ?? 0) - 780 * dt;
      p.z = (p.z ?? 0) + p.vz * dt;
      if (p.z <= 0) {
        p.z = 0;
        p.vz = 0;
      }
    }

    const mLen = Math.hypot(inp.moveX, inp.moveY);
    if (mLen > 0.05) {
      const nx = inp.moveX / Math.max(1, mLen);
      const ny = inp.moveY / Math.max(1, mLen);
      p.vx = nx * d.moveSpeed * moveMult;
      p.vy = ny * d.moveSpeed * moveMult;
      p.animTimer += dt * 8 * moveMult;
      this.moveWithCollision(p, p.vx * dt, p.vy * dt, 12, p.activeDungeonId, p);
    } else {
      p.vx = 0;
      p.vy = 0;
    }

    if (p.potionCooldown <= 0) {
      if (inp.potionHp) {
        this.usePotion(p.id, 'hp');
      } else if (inp.potionMp) {
        this.usePotion(p.id, 'mp');
      } else if (inp.potionEnergy) {
        this.usePotion(p.id, 'energy');
      } else if (inp.potionSmart) {
        const rawCandidates: { kind: PotionKind; ratio: number; count: number }[] = [
          { kind: 'hp', ratio: p.hp / Math.max(1, p.maxHp), count: p.hpPotions },
          { kind: 'mp', ratio: p.mp / Math.max(1, p.maxMp), count: p.mpPotions },
          { kind: 'energy', ratio: p.energy / Math.max(1, p.maxEnergy), count: p.energyPotions },
        ];
        const candidates = rawCandidates.filter((c) => c.count > 0 && c.ratio < 0.96);
        candidates.sort((a, b) => a.ratio - b.ratio);
        if (candidates[0]) this.usePotion(p.id, candidates[0].kind);
      }
    }

    this.handleWorldInteractions(p, inp.interact, dt);
    if (!p.pendingCast && !p.activeChannel && !p.isBlocking) {
      this.handleBasicAttack(p, inp, d);
    }
  }

  private canCollectEquipmentDrop(p: PlayerEntity, item: Item): boolean {
    const cur = p.equipment[item.slot];
    const classMatches =
      !item.classRestriction ||
      item.classRestriction === 'all' ||
      item.classRestriction === p.classId;
    const levelMatches = p.level >= (item.requiredLevel ?? item.level);
    if (!cur && classMatches && levelMatches) return true;
    ensureInventoryGridLayout(p);
    const dims = getItemGridDimensions(item);
    return Boolean(findFreeGridCell(p.inventory, dims.w, dims.h));
  }

  private notifyBagFullThrottled(p: PlayerEntity): void {
    const lastWarn = this.lastBagFullWarnAt.get(p.id) ?? -99;
    if (this.snapshot.time - lastWarn < 4.0) return;
    this.lastBagFullWarnAt.set(p.id, this.snapshot.time);
    this.pushEffect({
      kind: 'hit_text',
      x: p.x,
      y: p.y - 24,
      text: 'Mochila llena',
      color: '#f87171',
      life: 1.5,
      maxLife: 1.5,
      dungeonId: p.activeDungeonId ?? undefined,
    });
  }

  private handleWorldInteractions(p: PlayerEntity, pressedInteract: boolean, dt: number) {
    const ptx = Math.floor(p.x / TILE_SIZE);
    const pty = Math.floor(p.y / TILE_SIZE);
    const hereKey = `${ptx},${pty}`;

    if (p.activeDungeonId) {
      const dng = this.snapshot.dungeons.find((d) => d.id === p.activeDungeonId);
      if (!dng) {
        p.x = p.returnX ?? TOWN_SPAWN_TX * TILE_SIZE + TILE_SIZE / 2;
        p.y = p.returnY ?? TOWN_SPAWN_TY * TILE_SIZE + TILE_SIZE / 2;
        p.z = 0;
        p.vz = 0;
        p.activeDungeonId = null;
      } else {
        const layout = generateDungeonLayout(dng.seed ?? 1, dng.zoneId, dng.floor, dng.maxFloors);
        for (const key of layout.chestKeys) {
          const fullKey = `${dng.id}:${dng.floor}:${key}`;
          if (this.openedChestSet.has(fullKey)) continue;
          const [cx, cy] = key.split(',').map(Number);
          const wx = cx * TILE_SIZE + TILE_SIZE / 2;
          const wy = cy * TILE_SIZE + TILE_SIZE / 2;
          if (dist(p.x, p.y, wx, wy) < 52) {
            this.markChestOpened(fullKey);
            const zoneLv = Math.max(3, dng.level + dng.floor * 2);
            const chestRarity = rollMobDropRarity(zoneLv, true, zoneLv >= 1000);
            const item = generateProceduralItem(zoneLv, chestRarity, {
              classRestriction: p.classId,
              enchantChance: 0.65,
            });
            const chestGold = Math.round(95 + zoneLv * 11 + Math.pow(zoneLv, 0.85) * 20);
            this.snapshot.groundLoot.push({
              id: nextId('loot'),
              x: wx,
              y: wy + 22,
              item,
              gold: chestGold,
              etherCoins: Math.max(2, Math.round(zoneLv / 18)),
              life: 70,
              dungeonId: dng.id,
            });
            this.grantXp(p, Math.round(60 + zoneLv * 24));
          }
        }

        // Boss Chest interaction (strictly locked while boss is alive; unlocked & lootable once defeated)
        if (
          dng.floor >= dng.maxFloors &&
          dng.bossChestTx !== undefined &&
          dng.bossChestTy !== undefined &&
          !dng.bossChestOpened
        ) {
          const bcx = dng.bossChestTx * TILE_SIZE + TILE_SIZE / 2;
          const bcy = dng.bossChestTy * TILE_SIZE + TILE_SIZE / 2;
          const dBoss = dist(p.x, p.y, bcx, bcy);
          if (!dng.bossChestUnlocked) {
            if (dBoss < 64 || (pressedInteract && dBoss < 84)) {
              const lastWarn = this.lastBossChestWarnAt.get(p.id) ?? -99;
              if (this.snapshot.time - lastWarn >= 2.2) {
                this.lastBossChestWarnAt.set(p.id, this.snapshot.time);
                this.pushEffect({
                  kind: 'hit_text',
                  x: bcx,
                  y: bcy - 22,
                  text: 'Derrota al Jefe de la mazmorra para desbloquear',
                  color: '#f87171',
                  life: 1.8,
                  maxLife: 1.8,
                  dungeonId: dng.id,
                });
              }
            }
          } else if (dBoss < 56 || (pressedInteract && dBoss < 76)) {
            dng.bossChestOpened = true;
            this.markChestOpened(`${dng.id}:${dng.floor}:${dng.bossChestTx},${dng.bossChestTy}`);
            const zoneLv = Math.max(5, dng.level + dng.maxFloors * 3);
            const r1 = rollMobDropRarity(zoneLv, true, true);
            const r2 = rollMobDropRarity(zoneLv, true, true);
            const reward1 = generateProceduralItem(zoneLv, r1, {
              classRestriction: p.classId,
              enchantChance: 0.85,
            });
            const reward2 = generateProceduralItem(zoneLv, r2, {
              enchantChance: 0.72,
            });
            const bossGold = Math.round(280 + zoneLv * 28 + Math.pow(zoneLv, 0.9) * 58);
            const book = pickSkillBookForDrop(zoneLv, p.classId, p.learnedSkills);
            this.snapshot.groundLoot.push(
              {
                id: nextId('loot'),
                x: bcx - 16,
                y: bcy + 18,
                item: reward1,
                gold: bossGold,
                life: 90,
                dungeonId: dng.id,
              },
              {
                id: nextId('loot'),
                x: bcx + 16,
                y: bcy + 18,
                item: reward2,
                etherCoins: Math.max(5, Math.round(zoneLv / 12) + 4),
                skillBookId: book.id,
                life: 90,
                dungeonId: dng.id,
              }
            );
            this.grantXp(p, Math.round(140 + zoneLv * 32));
            this.pushEffect({
              kind: 'nova',
              x: bcx,
              y: bcy,
              radius: 75,
              color: '#fbbf24',
              life: 0.6,
              maxLife: 0.6,
              dungeonId: dng.id,
            });
            this.pushEffect({
              kind: 'level_up',
              x: bcx,
              y: bcy - 28,
              text: '¡COFRE DEL JEFE ABIERTO!',
              color: '#fbbf24',
              life: 2.2,
              maxLife: 2.2,
              dungeonId: dng.id,
            });
          }
        }

        if (
          pressedInteract &&
          dng.portalOpen &&
          dng.nextPortalTx !== undefined &&
          dng.nextPortalTy !== undefined
        ) {
          const nwx = dng.nextPortalTx * TILE_SIZE + TILE_SIZE / 2;
          const nwy = dng.nextPortalTy * TILE_SIZE + TILE_SIZE / 2;
          if (dist(p.x, p.y, nwx, nwy) <= 78) {
            if (dng.floor >= dng.maxFloors) {
              const exitX = dng.tx * TILE_SIZE + TILE_SIZE / 2;
              const exitY = dng.ty * TILE_SIZE + TILE_SIZE / 2;

              // Relocate any remaining dropped loot & death bags outside to the dungeon entrance
              for (const gl of this.snapshot.groundLoot) {
                if (gl.dungeonId === dng.id) {
                  delete gl.dungeonId;
                  gl.x = exitX + (Math.random() - 0.5) * 32;
                  gl.y = exitY + (Math.random() - 0.5) * 32;
                }
              }
              for (const bag of this.snapshot.deathBags) {
                if (bag.dungeonId === dng.id) {
                  delete bag.dungeonId;
                  bag.x = exitX + (Math.random() - 0.5) * 28;
                  bag.y = exitY + (Math.random() - 0.5) * 28;
                }
              }

              const bonusXp = Math.round(140 * Math.pow(dng.level + dng.maxFloors * 2, 1.22));
              for (const pl of this.snapshot.players) {
                if (pl.activeDungeonId === dng.id) {
                  pl.x = pl.returnX ?? exitX;
                  pl.y = pl.returnY ?? exitY;
                  pl.z = 0;
                  pl.vz = 0;
                  pl.activeDungeonId = null;
                  pl.pendingCast = null;
                  pl.activeChannel = null;
                  if (pl.respawnTimer <= 0) {
                    this.grantXp(pl, bonusXp);
                  }
                }
              }

              this.snapshot.dungeons = this.snapshot.dungeons.filter((d) => d.id !== dng.id);
              const leftInZone = this.snapshot.dungeons.filter((d) => d.zoneId === dng.zoneId).length;
              this.dungeonZoneTimers[dng.zoneId] = leftInZone === 0 ? 18 : 48;
              this.syncWildEnemySpawns(true);

              this.pushEffect({
                kind: 'level_up',
                x: exitX,
                y: exitY - 30,
                text: `¡MAZMORRA COMPLETADA: ${dng.name}!`,
                color: dng.color,
                life: 2.8,
                maxLife: 2.8,
              });
              return;
            }

            dng.floor += 1;
            dng.portalOpen = false;
            const zone = DUNGEON_ZONES.find((z) => z.id === dng.zoneId) ?? DUNGEON_ZONES[0];
            const isFinalFloor = dng.floor >= dng.maxFloors;
            const nextLayout = generateDungeonLayout(
              dng.seed ?? 1,
              dng.zoneId,
              dng.floor,
              dng.maxFloors
            );
            dng.entranceTx = nextLayout.entranceTx;
            dng.entranceTy = nextLayout.entranceTy;
            dng.nextPortalTx = nextLayout.nextPortalTx;
            dng.nextPortalTy = nextLayout.nextPortalTy;
            dng.bossChestTx = isFinalFloor ? nextLayout.bossChestSpot?.tx : undefined;
            dng.bossChestTy = isFinalFloor ? nextLayout.bossChestSpot?.ty : undefined;
            dng.bossChestUnlocked = false;
            dng.bossChestOpened = false;
            const nextCount = Math.min(nextLayout.mobSpots.length, 5 + dng.floor);
            const floorBaseLv = Math.max(
              1,
              Math.round(dng.level * (1 + (dng.floor - 1) * 0.08)) + (dng.floor - 1) * 3
            );
            dng.bossAlive = isFinalFloor;
            dng.totalMobs = nextCount + (isFinalFloor ? 1 : 0);
            dng.remainingMobs = dng.totalMobs;

            for (let i = 0; i < nextCount; i++) {
              const sp = nextLayout.mobSpots[i];
              const eType = zone.enemyTypes[(i + dng.floor) % zone.enemyTypes.length];
              this.snapshot.enemies.push(
                createEnemy(-1, eType, sp.tx, sp.ty, floorBaseLv + (i % 3), {
                  dungeonId: dng.id,
                })
              );
            }

            if (isFinalFloor) {
              const bossName = zone.bossNames[Math.floor(Math.random() * zone.bossNames.length)];
              const bossType: EnemyType =
                zone.id === 'ruins'
                  ? 'lich'
                  : zone.id === 'ashen' || zone.id === 'crimson'
                  ? 'demon'
                  : zone.id === 'tundra'
                  ? 'dragon'
                  : 'warden';
              this.snapshot.enemies.push(
                createEnemy(
                  -1,
                  bossType,
                  nextLayout.bossSpot.tx,
                  nextLayout.bossSpot.ty,
                  floorBaseLv + Math.max(4, Math.round(dng.level * 0.1)),
                  {
                    customName: bossName,
                    dungeonId: dng.id,
                  }
                )
              );
            }

            const entX = nextLayout.entranceTx * TILE_SIZE + TILE_SIZE / 2;
            const entY = nextLayout.entranceTy * TILE_SIZE + TILE_SIZE / 2;
            for (const pl of this.snapshot.players) {
              if (pl.activeDungeonId === dng.id) {
                pl.x = entX;
                pl.y = entY;
                pl.z = 0;
                pl.vz = 0;
              }
            }
            this.pushEffect({
              kind: 'level_up',
              x: entX,
              y: entY - 28,
              text: isFinalFloor
                ? `¡${dng.name} · PISO FINAL ${dng.floor}/${dng.maxFloors}: JEFE!`
                : `¡${dng.name} · PISO ${dng.floor}/${dng.maxFloors}!`,
              color: dng.color,
              life: 2.3,
              maxLife: 2.3,
              dungeonId: dng.id,
            });
            return;
          }
        }
      }
    } else {
      if (ptx >= 0 && pty >= 0 && ptx < MAP_WIDTH && pty < MAP_HEIGHT) {
        const tile = this.mapData.map.tiles[pty * MAP_WIDTH + ptx];
        if (tile === TILE_SHRINE && (this.snapshot.shrineCooldowns[hereKey] ?? 0) <= 0) {
          this.snapshot.shrineCooldowns[hereKey] = 15;
          p.hp = p.maxHp;
          p.mp = p.maxMp;
          p.energy = p.maxEnergy;
          this.pushEffect({
            kind: 'heal',
            x: p.x,
            y: p.y,
            radius: 44,
            color: '#38bdf8',
            life: 0.7,
            maxLife: 0.7,
          });
        }

        if (tile === TILE_WAYSTONE) {
          const ws = WORLD_WAYSTONES.find((w) => w.tx === ptx && w.ty === pty);
          if (ws && !p.discoveredWaystones.includes(ws.id)) {
            p.discoveredWaystones.push(ws.id);
            this.pushEffect({
              kind: 'level_up',
              x: p.x,
              y: p.y - 24,
              text: `Portal Descubierto: ${ws.name}`,
              color: '#38bdf8',
              life: 1.6,
              maxLife: 1.6,
            });
          }
        }
      }

      // Enter Dungeon Teleporter via [G]
      if (pressedInteract) {
        for (const dng of this.snapshot.dungeons) {
          const dwx = dng.tx * TILE_SIZE + TILE_SIZE / 2;
          const dwy = dng.ty * TILE_SIZE + TILE_SIZE / 2;
          if (dist(p.x, p.y, dwx, dwy) <= 72) {
            const layout = generateDungeonLayout(
              dng.seed ?? 1,
              dng.zoneId,
              dng.floor,
              dng.maxFloors
            );
            p.returnX = dwx;
            p.returnY = dwy;
            p.activeDungeonId = dng.id;
            p.x = layout.entranceTx * TILE_SIZE + TILE_SIZE / 2;
            p.y = layout.entranceTy * TILE_SIZE + TILE_SIZE / 2;
            p.z = 0;
            p.vz = 0;
            p.pendingCast = null;
            p.activeChannel = null;
            this.pushEffect({
              kind: 'level_up',
              x: p.x,
              y: p.y - 26,
              text: `¡Entraste a ${dng.name} (Piso ${dng.floor}/${dng.maxFloors})!`,
              color: dng.color,
              life: 2.2,
              maxLife: 2.2,
              dungeonId: dng.id,
            });
            return;
          }
        }
      }

      for (const key of this.mapData.chestKeys) {
        if (this.openedChestSet.has(key)) continue;
        const [cx, cy] = key.split(',').map(Number);
        const wx = cx * TILE_SIZE + TILE_SIZE / 2;
        const wy = cy * TILE_SIZE + TILE_SIZE / 2;
        if (dist(p.x, p.y, wx, wy) < 52) {
          this.markChestOpened(key);
          const zoneLv = getZoneSuggestedLevel(cx, cy);
          const chestRarity = rollMobDropRarity(zoneLv, true, zoneLv >= 1000);
          const item = generateProceduralItem(zoneLv, chestRarity, {
            classRestriction: p.classId,
            enchantChance: 0.62,
          });
          this.snapshot.groundLoot.push({
            id: nextId('loot'),
            x: wx,
            y: wy + 22,
            item,
            gold: Math.round(95 + zoneLv * 11 + Math.pow(zoneLv, 0.85) * 20),
            etherCoins: Math.max(2, Math.round(zoneLv / 18)),
            life: 70,
          });
          this.grantXp(p, Math.round(60 + zoneLv * 24));
        }
      }

      // Auto-harvest wild Medicinal / Mana / Vigor Herbs on proximity (no [G] required)
      if (this.snapshot.herbs.length > 0) {
        const remainingHerbs: typeof this.snapshot.herbs = [];
        for (const h of this.snapshot.herbs) {
          if (dist(p.x, p.y, h.x, h.y) <= 64) {
            this.herbRespawnQueue.push({
              id: h.id,
              kind: h.kind,
              x: h.x,
              y: h.y,
              timer: 32,
            });
            p.materials[h.kind] = (p.materials[h.kind] ?? 0) + 1;
            this.grantXp(p, 14);
            const meta = CRAFTING_MATERIALS[h.kind];
            this.pushEffect({
              kind: 'hit_text',
              x: h.x,
              y: h.y - 16,
              text: `+1 ${meta.name}`,
              color: meta.color,
              life: 1.0,
              maxLife: 1.0,
            });
            this.syncGatherQuests(p, true);
          } else {
            remainingHerbs.push(h);
          }
        }
        this.snapshot.herbs = remainingHerbs;
      }
    }

    // Auto-recover owner's dropped Death Backpack(s) within 3.5 world units
    if (this.snapshot.deathBags.length > 0) {
      const remainingBags: typeof this.snapshot.deathBags = [];
      for (const bag of this.snapshot.deathBags) {
        if (
          bag.ownerId === p.id &&
          (bag.dungeonId ?? null) === (p.activeDungeonId ?? null) &&
          dist(p.x, p.y, bag.x, bag.y) <= LOOT_MAGNET_RADIUS_SIM
        ) {
          p.gold += bag.gold;
          p.hpPotions += bag.hpPotions;
          p.mpPotions += bag.mpPotions;
          p.energyPotions += bag.energyPotions;
          p.escapeScrolls += bag.escapeScrolls ?? 0;
          for (const [mKey, mVal] of Object.entries(bag.materials ?? {})) {
            if (mVal > 0) {
              p.materials[mKey] = (p.materials[mKey] ?? 0) + mVal;
            }
          }
          for (const slot of ALL_EQUIPMENT_SLOTS) {
            const eqItem = bag.equipment[slot];
            if (!eqItem) continue;
            if (!p.equipment[slot]) {
              p.equipment[slot] = eqItem;
            } else {
              addEquipmentToGrid(p, eqItem);
            }
          }
          for (const it of bag.items) {
            if (it.itemKind === 'potion') continue;
            addEquipmentToGrid(p, it);
          }
          syncPotionsToGrid(p);
          const nd = getDerivedStats(p);
          p.maxHp = nd.maxHp;
          p.maxMp = nd.maxMp;
          p.maxEnergy = nd.maxEnergy;
          this.syncGatherQuests(p, false);
          this.pushEffect({
            kind: 'level_up',
            x: p.x,
            y: p.y - 26,
            text: '¡MOCHILA RECUPERADA!',
            color: '#34d399',
            life: 1.9,
            maxLife: 1.9,
            dungeonId: p.activeDungeonId ?? undefined,
          });
        } else {
          remainingBags.push(bag);
        }
      }
      this.snapshot.deathBags = remainingBags;
    }

    // Total Magnetic Auto-Pickup for ALL ground loot within 3.5 world units (no [G] required)
    const remainingLoot: typeof this.snapshot.groundLoot = [];
    for (const l of this.snapshot.groundLoot) {
      if ((l.dungeonId ?? null) !== (p.activeDungeonId ?? null)) {
        remainingLoot.push(l);
        continue;
      }
      const grace = this.manualDropGrace.get(l.id);
      if (grace) {
        if (this.snapshot.time >= grace.until) {
          this.manualDropGrace.delete(l.id);
        } else if (grace.playerId === p.id) {
          remainingLoot.push(l);
          continue;
        }
      }
      const dLoot = dist(p.x, p.y, l.x, l.y);
      if (dLoot > LOOT_MAGNET_RADIUS_SIM) {
        remainingLoot.push(l);
        continue;
      }

      // Full backpack protection: leave weapons/armors untouched on the ground if inventory cannot hold them
      if (l.item && !this.canCollectEquipmentDrop(p, l.item)) {
        this.notifyBagFullThrottled(p);
        remainingLoot.push(l);
        continue;
      }

      // Smooth magnetic attraction toward player inside 3.5-unit aura
      if (dLoot > LOOT_COLLECT_RADIUS_SIM) {
        const pullSpeed = 300 + (LOOT_MAGNET_RADIUS_SIM - dLoot) * 4.6;
        const stepDist = Math.min(dLoot, pullSpeed * Math.max(dt, 0.016));
        const inv = 1 / dLoot;
        l.x += (p.x - l.x) * inv * stepDist;
        l.y += (p.y - l.y) * inv * stepDist;
        if (dist(p.x, p.y, l.x, l.y) > LOOT_COLLECT_RADIUS_SIM) {
          remainingLoot.push(l);
          continue;
        }
      }

      if (l.gold) {
        p.gold += l.gold;
        this.pushEffect({
          kind: 'hit_text',
          x: p.x,
          y: p.y - 22,
          text: `+${l.gold} Oro`,
          color: '#fbbf24',
          life: 0.8,
          maxLife: 0.8,
          dungeonId: p.activeDungeonId ?? undefined,
        });
      }
      if (l.etherCoins) {
        p.etherCoins += l.etherCoins;
        this.pushEffect({
          kind: 'hit_text',
          x: p.x,
          y: p.y - 30,
          text: `+${l.etherCoins} Áureos`,
          color: '#38bdf8',
          life: 0.95,
          maxLife: 0.95,
          dungeonId: p.activeDungeonId ?? undefined,
        });
      }
      if (l.skillBookId) {
        const sk = getSkillById(l.skillBookId);
        if (sk && sk.classId === p.classId && !p.learnedSkills.includes(sk.id)) {
          this.learnSkill(p, sk.id);
        } else if (sk) {
          p.etherCoins += 1;
          this.grantXp(p, Math.round(40 + sk.requirements.minLevel * 10));
          this.pushEffect({
            kind: 'hit_text',
            x: p.x,
            y: p.y - 26,
            text: `Tomo (${sk.name}) -> +1 Áureo`,
            color: '#c084fc',
            life: 1.0,
            maxLife: 1.0,
            dungeonId: p.activeDungeonId ?? undefined,
          });
        }
      }
      if (l.potionKind) {
        const pMeta = POTION_META[l.potionKind];
        if (l.potionKind === 'hp') p.hpPotions += 1;
        else if (l.potionKind === 'mp') p.mpPotions += 1;
        else if (l.potionKind === 'energy') p.energyPotions += 1;
        else p.escapeScrolls += 1;
        syncPotionsToGrid(p);
        this.pushEffect({
          kind: 'hit_text',
          x: p.x,
          y: p.y - 22,
          text: `+1 ${pMeta.name}`,
          color: pMeta.color,
          life: 0.85,
          maxLife: 0.85,
          dungeonId: p.activeDungeonId ?? undefined,
        });
      }
      if (l.materialId) {
        const amt = l.materialCount ?? 1;
        p.materials[l.materialId] = (p.materials[l.materialId] ?? 0) + amt;
        const mMeta = CRAFTING_MATERIALS[l.materialId];
        this.pushEffect({
          kind: 'hit_text',
          x: p.x,
          y: p.y - 26,
          text: `+${amt} ${mMeta.name}`,
          color: mMeta.color,
          life: 1.0,
          maxLife: 1.0,
          dungeonId: p.activeDungeonId ?? undefined,
        });
        this.syncGatherQuests(p, true);
      }
      if (l.item) {
        const item = l.item;
        const cur = p.equipment[item.slot];
        const classMatches =
          !item.classRestriction ||
          item.classRestriction === 'all' ||
          item.classRestriction === p.classId;
        const levelMatches = p.level >= (item.requiredLevel ?? item.level);
        const isAutoUpgrade = !cur && classMatches && levelMatches;

        if (isAutoUpgrade) {
          p.equipment[item.slot] = item;
          const d = getDerivedStats(p);
          p.maxHp = d.maxHp;
          p.maxMp = d.maxMp;
          p.maxEnergy = d.maxEnergy;
          this.pushEffect({
            kind: 'hit_text',
            x: p.x,
            y: p.y - 28,
            text: `Equipado: ${item.name}`,
            color: '#38bdf8',
            life: 1.2,
            maxLife: 1.2,
            dungeonId: p.activeDungeonId ?? undefined,
          });
        } else if (addEquipmentToGrid(p, item)) {
          this.pushEffect({
            kind: 'hit_text',
            x: p.x,
            y: p.y - 24,
            text: `Mochila (${getUsedInventorySpace(p.inventory)}/${MAX_INVENTORY_SPACE}): ${item.name}`,
            color: '#c084fc',
            life: 1.0,
            maxLife: 1.0,
            dungeonId: p.activeDungeonId ?? undefined,
          });
        } else {
          this.notifyBagFullThrottled(p);
          remainingLoot.push(l);
        }
      }
    }
    this.snapshot.groundLoot = remainingLoot;
  }

  private handleBasicAttack(
    p: PlayerEntity,
    inp: PlayerInput,
    d: ReturnType<typeof getDerivedStats>
  ) {
    if (!inp.basic || p.basicCooldown > 0) return;
    const cls = HERO_CLASSES[p.classId];
    const basic = cls.basicAttack;

    if (p.energy < basic.energyCost) {
      p.basicCooldown = 0.35;
      this.pushEffect({
        kind: 'hit_text',
        x: p.x,
        y: p.y - 24,
        text: 'Sin Energía',
        color: '#f59e0b',
        life: 0.55,
        maxLife: 0.55,
      });
      return;
    }

    p.energy -= basic.energyCost;
    p.basicCooldown = basic.cooldown;
    const swingCount = (this.weaponSwingAcc.get(p.id) ?? 0) + 1;
    if (swingCount >= 3) {
      this.weaponSwingAcc.set(p.id, 0);
      this.wearPlayerWeapon(p, 1);
    } else {
      this.weaponSwingAcc.set(p.id, swingCount);
    }
    const comboStep = (p.basicComboStep ?? 0) % 3;
    p.basicComboStep = (comboStep + 1) % 3;
    const crit = Math.random() < d.critChance;
    const critMult = crit ? 1.7 : 1;

    if (p.classId === 'mage' || p.classId === 'healer') {
      const dngScope = p.activeDungeonId ?? undefined;
      const playerGroundZ = getSimGroundHeightForWorld(p.x, p.y, p.activeDungeonId);
      const startZ = playerGroundZ + (p.z ?? 0) + 25;
      const hasAimTarget =
        inp.aimTargetX !== undefined &&
        inp.aimTargetY !== undefined &&
        Number.isFinite(inp.aimTargetX) &&
        Number.isFinite(inp.aimTargetY);
      let rawDx: number;
      let rawDy: number;
      let rawDz: number;
      if (hasAimTarget) {
        const tAbsZ =
          getSimGroundHeightForWorld(inp.aimTargetX!, inp.aimTargetY!, p.activeDungeonId) +
          (inp.aimTargetZ ?? 18);
        rawDx = inp.aimTargetX! - p.x;
        rawDy = inp.aimTargetY! - p.y;
        rawDz = tAbsZ - startZ;
      } else {
        rawDx = inp.aimDirX !== undefined ? inp.aimDirX : inp.aimX || p.facingX;
        rawDy = inp.aimDirY !== undefined ? inp.aimDirY : inp.aimY || p.facingY;
        rawDz = inp.aimDirZ !== undefined ? inp.aimDirZ : inp.aimZ ?? 0;
      }
      const len2d = Math.hypot(rawDx, rawDy);
      const len3d = Math.hypot(rawDx, rawDy, rawDz);
      const aim3dX = len3d > 1e-4 ? rawDx / len3d : p.facingX;
      const aim3dY = len3d > 1e-4 ? rawDy / len3d : p.facingY;
      const aim3dZ = len3d > 1e-4 ? rawDz / len3d : 0;
      if (len2d > 1e-3) {
        p.facingX = rawDx / len2d;
        p.facingY = rawDy / len2d;
      }

      const isFinisher = comboStep === 2;
      const boltColor = p.classId === 'healer' ? (isFinisher ? '#fef08a' : '#fde68a') : isFinisher ? '#d8b4fe' : '#a855f7';
      const boltSpeed = isFinisher ? 490 : 440;
      const boltLife = Math.max(0.45, basic.range / boltSpeed);
      const boltAngle = Math.atan2(p.facingY, p.facingX);

      this.pushEffect({
        kind: 'nova',
        skillKind: 'bolt',
        x: p.x + aim3dX * 16,
        y: p.y + aim3dY * 16,
        z: startZ + aim3dZ * 16,
        absZ: true,
        radius: isFinisher ? 26 : 18,
        angle: boltAngle,
        color: boltColor,
        life: isFinisher ? 0.28 : 0.22,
        maxLife: isFinisher ? 0.28 : 0.22,
        dungeonId: dngScope,
      });

      this.snapshot.projectiles.push({
        id: nextId('prj'),
        ownerId: p.id,
        isEnemy: false,
        kind: p.classId === 'healer' ? 'radiant_bolt' : 'arcane_bolt',
        skillKind: 'bolt',
        element: p.classId === 'healer' ? 'holy' : 'arcane',
        color: boltColor,
        x: p.x + aim3dX * 16,
        y: p.y + aim3dY * 16,
        z: startZ + aim3dZ * 16,
        absZ: true,
        vx: aim3dX * boltSpeed,
        vy: aim3dY * boltSpeed,
        vz: aim3dZ * boltSpeed,
        radius: isFinisher ? 16 : 13,
        damage: d.spellPower * basic.powerScale * critMult * (isFinisher ? 1.28 : 1),
        isCrit: crit,
        life: boltLife,
        maxLife: boltLife,
        pierce: 1,
        hitIds: [],
        dungeonId: dngScope,
      });
      return;
    }

    {
      let aimDx = 0;
      let aimDy = 0;
      if (
        inp.aimTargetX !== undefined &&
        inp.aimTargetY !== undefined &&
        Number.isFinite(inp.aimTargetX) &&
        Number.isFinite(inp.aimTargetY)
      ) {
        aimDx = inp.aimTargetX - p.x;
        aimDy = inp.aimTargetY - p.y;
      }
      if (Math.hypot(aimDx, aimDy) <= 2) {
        aimDx = inp.aimDirX !== undefined ? inp.aimDirX : inp.aimX || p.facingX;
        aimDy = inp.aimDirY !== undefined ? inp.aimDirY : inp.aimY || p.facingY;
      }
      const mLen = Math.hypot(aimDx, aimDy);
      if (mLen > 0.001) {
        p.facingX = aimDx / mLen;
        p.facingY = aimDy / mLen;
      }
    }

    const dngScope = p.activeDungeonId ?? undefined;
    const isVanguard = p.classId === 'vanguard';
    const baseAngle = Math.atan2(p.facingY, p.facingX);
    const isFinisher = comboStep === 2;
    const isShieldBash = isVanguard && comboStep === 1;

    // Step forward subtly on melee swings for crisp weapon feel
    const lungeStep = isFinisher ? 16 : comboStep === 1 ? 12 : 9;
    this.moveWithCollision(p, p.facingX * lungeStep, p.facingY * lungeStep, 12, p.activeDungeonId, p);

    const swingAngle =
      comboStep === 0 ? baseAngle - 0.14 : comboStep === 1 ? baseAngle + 0.14 : baseAngle;
    const reachRadius = isFinisher ? basic.range * (isVanguard ? 1.25 : 1.28) : basic.range;
    const hitX = p.x + p.facingX * (isFinisher ? 24 : 20);
    const hitY = p.y + p.facingY * (isFinisher ? 24 : 20);

    this.pushEffect({
      kind: 'slash',
      skillKind: isShieldBash ? 'shield' : isFinisher && isVanguard ? 'slam' : 'slash',
      comboStep,
      x: hitX,
      y: hitY,
      radius: reachRadius,
      angle: swingAngle,
      color: isFinisher ? (isVanguard ? '#fef08a' : '#f8fafc') : cls.accentColor,
      life: isFinisher ? 0.22 : 0.16,
      maxLife: isFinisher ? 0.22 : 0.16,
      dungeonId: dngScope,
    });

    if (isFinisher) {
      this.pushEffect({
        kind: 'nova',
        skillKind: isVanguard ? 'slam' : 'wave',
        x: hitX,
        y: hitY,
        radius: isVanguard ? reachRadius * 0.85 : 34,
        angle: baseAngle,
        color: isVanguard ? '#fbbf24' : cls.accentColor,
        life: 0.26,
        maxLife: 0.26,
        dungeonId: dngScope,
      });
    } else if (isShieldBash) {
      this.pushEffect({
        kind: 'nova',
        skillKind: 'shield',
        x: hitX,
        y: hitY,
        radius: 28,
        angle: baseAngle,
        color: '#93c5fd',
        life: 0.2,
        maxLife: 0.2,
        dungeonId: dngScope,
      });
    }

    const stepDamageMult = isFinisher ? (isVanguard ? 1.38 : 1.34) : isShieldBash ? 0.92 : 1;
    const basicDmg =
      (d.physicalPower * basic.powerScale + (isVanguard ? d.armor * 0.45 : 0)) *
      critMult *
      stepDamageMult;
    const knock = isVanguard ? (isFinisher ? 24 : 16) : isFinisher ? 18 : 12;

    let hintedHighFlyer = false;
    for (const e of this.snapshot.enemies) {
      if ((e.dungeonId ?? null) !== (p.activeDungeonId ?? null)) continue;
      if (dist(hitX, hitY, e.x, e.y) <= reachRadius) {
        if ((e.z ?? 0) > 68 + (p.z ?? 0)) {
          if (!hintedHighFlyer) {
            hintedHighFlyer = true;
            this.pushEffect({
              kind: 'hit_text',
              x: e.x,
              y: e.y - 20,
              z: this.getEnemyCenterZ(e),
              text: '¡Muy alto! Usa magia a distancia',
              color: '#38bdf8',
              life: 0.9,
              maxLife: 0.9,
              dungeonId: dngScope,
            });
          }
          continue;
        }
        this.damageEnemy(
          e,
          basicDmg,
          crit,
          p.id,
          p.facingX * knock,
          p.facingY * knock
        );
        if (isVanguard) {
          this.applyStatus(e, 'taunt', isShieldBash ? 4.2 : 3.2, 1, p.id);
          if (isShieldBash) {
            this.applyStatus(e, 'chill', 0.9, 1, p.id);
          } else if (isFinisher && !e.isBoss) {
            this.applyStatus(e, 'stun', 0.55, 1, p.id);
          }
        }
      }
    }
  }

  private applyCastCancelPenalty(
    p: PlayerEntity,
    reason: 'switch' | 'cancel' | 'interrupted'
  ): void {
    if (!p.pendingCast) return;
    const prevSk = getSkillById(p.pendingCast.skillId);
    const rate = p.pendingCast.phase === 'ready' ? 0.5 : 0.1;
    const pctLabel = p.pendingCast.phase === 'ready' ? '50%' : '10%';
    const penalty = prevSk ? Math.max(1, Math.ceil(prevSk.manaCost * rate)) : 0;
    const label =
      reason === 'interrupted'
        ? '¡Interrumpido!'
        : reason === 'switch'
        ? 'Cambio'
        : 'Cancelado';
    if (penalty > 0) {
      p.mp = Math.max(0, p.mp - penalty);
      p.mpRegenDelay = 3.8;
      this.pushEffect({
        kind: 'hit_text',
        x: p.x,
        y: p.y - 28,
        text: `${label} -${penalty} MP (${pctLabel})`,
        color: reason === 'interrupted' ? '#f87171' : '#fbbf24',
        life: 1.25,
        maxLife: 1.25,
        dungeonId: p.activeDungeonId ?? undefined,
      });
    }
    p.pendingCast = null;
  }

  public selectSkill(playerId: string, skillId: string): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || p.respawnTimer > 0) return false;
    const sk = getSkillById(skillId);
    if (!sk || sk.classId !== p.classId) return false;

    if (p.activeChannel && p.activeChannel.skillId === sk.id) {
      this.stopChannel(playerId, 'Canalización detenida');
      return false;
    }

    if (p.pendingCast && p.pendingCast.skillId === sk.id) {
      return false;
    }

    const d = getDerivedStats(p);
    if (!p.learnedSkills.includes(sk.id)) {
      this.pushEffect({
        kind: 'hit_text',
        x: p.x,
        y: p.y - 28,
        text: `Habilidad sin aprender: ${sk.name}`,
        color: '#f87171',
        life: 1.2,
        maxLife: 1.2,
        dungeonId: p.activeDungeonId ?? undefined,
      });
      return false;
    }

    const req = sk.requirements;
    if (
      p.level < req.minLevel ||
      d.maxHp < req.minMaxHp ||
      d.maxMp < req.minMaxMp ||
      d.maxEnergy < req.minMaxEnergy
    ) {
      this.pushEffect({
        kind: 'hit_text',
        x: p.x,
        y: p.y - 28,
        text: `Req: Nv.${req.minLevel} · Vida ${req.minMaxHp} · Maná ${req.minMaxMp} · En ${req.minMaxEnergy}`,
        color: '#f87171',
        life: 1.35,
        maxLife: 1.35,
        dungeonId: p.activeDungeonId ?? undefined,
      });
      return false;
    }

    const cd = p.skillCooldowns[sk.id] ?? 0;
    if (cd > 0) {
      this.pushEffect({
        kind: 'hit_text',
        x: p.x,
        y: p.y - 26,
        text: `${sk.name} (${cd.toFixed(1)}s)`,
        color: '#94a3b8',
        life: 0.7,
        maxLife: 0.7,
        dungeonId: p.activeDungeonId ?? undefined,
      });
      return false;
    }

    if (p.activeChannel) {
      this.stopChannel(playerId);
    }

    // If switching away from an active recitation/ready cast, apply cancellation penalty first
    if (p.pendingCast) {
      this.applyCastCancelPenalty(p, 'switch');
    }

    if (p.mp < sk.manaCost) {
      this.pushEffect({
        kind: 'hit_text',
        x: p.x,
        y: p.y - 26,
        text: 'Sin Maná',
        color: '#38bdf8',
        life: 0.8,
        maxLife: 0.8,
        dungeonId: p.activeDungeonId ?? undefined,
      });
      return false;
    }

    if (p.energy < sk.energyCost) {
      this.pushEffect({
        kind: 'hit_text',
        x: p.x,
        y: p.y - 26,
        text: 'Sin Energía',
        color: '#f59e0b',
        life: 0.8,
        maxLife: 0.8,
        dungeonId: p.activeDungeonId ?? undefined,
      });
      return false;
    }

    const drainRate = Math.max(2, Number((d.maxMp * 0.015).toFixed(2)));
    const castTarget = getSkillCastAnchor(sk);
    const mastery = p.skillMastery[sk.id] ?? 0;
    if (mastery >= SKILL_MASTERY_MAX) {
      p.pendingCast = {
        skillId: sk.id,
        phase: 'ready',
        elapsed: 0,
        maxReadyTime: 0,
        manaDrainPerSec: drainRate,
        castTarget,
        element: sk.effectProfile.element,
      };
      return true;
    }

    p.pendingCast = {
      skillId: sk.id,
      phase: 'reciting',
      elapsed: 0,
      maxReadyTime: 0,
      manaDrainPerSec: drainRate,
      castTarget,
      element: sk.effectProfile.element,
    };
    return true;
  }

  public stopChannel(playerId: string, label?: string): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || !p.activeChannel) return false;
    const prevId = p.activeChannel.skillId;
    p.activeChannel = null;
    p.skillCooldowns[prevId] = Math.max(p.skillCooldowns[prevId] ?? 0, 1.2);
    if (label) {
      this.pushEffect({
        kind: 'hit_text',
        x: p.x,
        y: p.y - 26,
        text: label,
        color: '#94a3b8',
        life: 0.9,
        maxLife: 0.9,
        dungeonId: p.activeDungeonId ?? undefined,
      });
    }
    return true;
  }

  public cancelCast(playerId: string): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p) return false;
    if (p.activeChannel) {
      return this.stopChannel(playerId, 'Canalización detenida');
    }
    if (!p.pendingCast) return false;
    this.applyCastCancelPenalty(p, 'cancel');
    return true;
  }

  public completeIncantation(playerId: string, skillId: string): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || p.respawnTimer > 0) return false;
    if (!p.pendingCast || p.pendingCast.skillId !== skillId || p.pendingCast.phase !== 'reciting') {
      return false;
    }
    const sk = getSkillById(skillId);
    if (!sk) return false;
    const d = getDerivedStats(p);

    p.pendingCast = {
      skillId,
      phase: 'ready',
      elapsed: 0,
      maxReadyTime: 0,
      manaDrainPerSec: Math.max(2, Number((d.maxMp * 0.015).toFixed(2))),
      castTarget: getSkillCastAnchor(sk),
      element: sk.effectProfile.element,
    };

    const curMastery = p.skillMastery[sk.id] ?? 0;
    const incantText = getIncantationForMastery(sk, curMastery);
    this.pushEffect({
      kind: 'chant_text',
      x: p.x,
      y: p.y - 34,
      text: incantText ? `«${incantText}»` : `¡${sk.name}!`,
      color: HERO_CLASSES[p.classId].accentColor,
      life: 1.0,
      maxLife: 1.0,
      dungeonId: p.activeDungeonId ?? undefined,
    });
    this.pushEffect({
      kind: 'shield',
      x: p.x,
      y: p.y,
      radius: 38,
      color: '#fbbf24',
      life: 0.45,
      maxLife: 0.45,
      dungeonId: p.activeDungeonId ?? undefined,
    });
    return true;
  }

  public launchReadySpell(
    playerId: string,
    skillId: string,
    targetX: number,
    targetY: number,
    targetZ = 34
  ): boolean {
    const p = this.snapshot.players.find((pl) => pl.id === playerId);
    if (!p || p.respawnTimer > 0) return false;
    if (!p.pendingCast || p.pendingCast.skillId !== skillId || p.pendingCast.phase !== 'ready') {
      return false;
    }
    const sk = getSkillById(skillId);
    if (!sk || sk.classId !== p.classId) return false;

    p.pendingCast = null;

    const d = getDerivedStats(p);
    const cd = p.skillCooldowns[sk.id] ?? 0;
    if (cd > 0 || p.mp < sk.manaCost || p.energy < sk.energyCost) {
      this.pushEffect({
        kind: 'hit_text',
        x: p.x,
        y: p.y - 26,
        text: p.mp < sk.manaCost ? 'Sin Maná' : p.energy < sk.energyCost ? 'Sin Energía' : 'En enfriamiento',
        color: '#f87171',
        life: 0.8,
        maxLife: 0.8,
        dungeonId: p.activeDungeonId ?? undefined,
      });
      return false;
    }

    p.mp -= sk.manaCost;
    p.mpRegenDelay = 3.8;
    p.energy -= sk.energyCost;

    const inp = this.inputs.get(p.id);
    if (Number.isFinite(targetX) && Number.isFinite(targetY)) {
      const dx = targetX - p.x;
      const dy = targetY - p.y;
      const len = Math.hypot(dx, dy);
      if (len > 4) {
        p.facingX = dx / len;
        p.facingY = dy / len;
      } else if (inp) {
        const fx = inp.aimDirX ?? inp.aimX;
        const fy = inp.aimDirY ?? inp.aimY;
        const fLen = Math.hypot(fx, fy);
        if (fLen > 0.01) {
          p.facingX = fx / fLen;
          p.facingY = fy / fLen;
        }
      }
    } else if (inp) {
      const fx = inp.aimDirX ?? inp.aimX;
      const fy = inp.aimDirY ?? inp.aimY;
      const fLen = Math.hypot(fx, fy);
      if (fLen > 0.01) {
        p.facingX = fx / fLen;
        p.facingY = fy / fLen;
      }
    }

    this.pushEffect({
      kind: 'chant_text',
      x: p.x,
      y: p.y - 34,
      text: `¡${sk.name.toUpperCase()}!`,
      color: '#fde047',
      life: 0.95,
      maxLife: 0.95,
      dungeonId: p.activeDungeonId ?? undefined,
    });

    this.grantSkillMasteryXp(p, sk.id, 22 + sk.tier * 8);

    if (sk.effectProfile.isChanneled) {
      p.skillCooldowns[sk.id] = 0;
      const range = Math.max(120, sk.effectProfile.range || 240);
      const tX = Number.isFinite(targetX) ? targetX : p.x + p.facingX * range;
      const tY = Number.isFinite(targetY) ? targetY : p.y + p.facingY * range;
      const tGround = getSimGroundHeightForWorld(tX, tY, p.activeDungeonId);
      const tAbsZ = tGround + (Number.isFinite(targetZ) ? targetZ : 25);
      p.activeChannel = {
        skillId: sk.id,
        elapsed: 0,
        tickAcc: 0,
        manaPerSec: sk.effectProfile.manaPerSec ?? 12,
        targetX: tX,
        targetY: tY,
        targetZ: clamp(tAbsZ, tGround + 2, 1600),
      };
      this.executeChannelTick(p, sk, d);
      return true;
    }

    p.skillCooldowns[sk.id] = sk.cooldown;
    const skillDurWear = sk.tier >= 4 ? 5 : sk.tier === 3 ? 4 : sk.tier === 2 ? 3 : 2;
    this.wearPlayerWeapon(p, skillDurWear);
    this.executeSkillProfile(p, sk, d, targetX, targetY, targetZ);
    return true;
  }

  private executeChannelTick(
    p: PlayerEntity,
    sk: SkillDefinition,
    d: ReturnType<typeof getDerivedStats>
  ) {
    const ch = p.activeChannel;
    if (!ch) return;
    const tickDur = sk.effectProfile.tickRate ?? 0.22;
    const tickCount = Math.floor(ch.elapsed / tickDur);
    if (tickCount > 0 && tickCount % 4 === 0) {
      this.wearPlayerWeapon(p, 1);
    }
    const dngScope = p.activeDungeonId ?? undefined;
    const sameWorld = (dngId: string | undefined | null) =>
      (dngId ?? null) === (p.activeDungeonId ?? null);
    const prof = sk.effectProfile;
    const armorBonusPow = prof.armorScale ? d.armor * prof.armorScale : 0;
    const basePow =
      p.classId === 'knight' || p.classId === 'vanguard'
        ? d.physicalPower + armorBonusPow
        : d.spellPower;
    const crit = Math.random() < d.critChance;
    const critMult = crit ? 1.6 : 1;

    if (prof.kind === 'beam_fire' || prof.kind === 'beam_ice' || prof.kind === 'beam_arcane') {
      const startZ = getSimGroundHeightForWorld(p.x, p.y, p.activeDungeonId) + (p.z ?? 0) + 25;
      const dx = ch.targetX - p.x;
      const dy = ch.targetY - p.y;
      const dz = ch.targetZ - startZ;
      const len3d = Math.hypot(dx, dy, dz) || 1;
      const ux = dx / len3d;
      const uy = dy / len3d;
      const uz = dz / len3d;
      const maxLen = Math.max(140, prof.range);
      const endX = p.x + ux * maxLen;
      const endY = p.y + uy * maxLen;
      const endGround = getSimGroundHeightForWorld(endX, endY, p.activeDungeonId);
      const endZ = clamp(startZ + uz * maxLen, endGround + 2, 1600);

      // Continuous beams are rendered persistently per-caster in threeRenderer.ts from p.activeChannel (zero flicker)

      const tickDmg = basePow * prof.powerMult * critMult;
      for (const e of this.snapshot.enemies) {
        if (e.hp <= 0 || !sameWorld(e.dungeonId)) continue;
        const ez = getSimGroundHeightForWorld(e.x, e.y, p.activeDungeonId) + this.getEnemyCenterZ(e);
        const ex = e.x - p.x;
        const ey = e.y - p.y;
        const ezz = ez - startZ;
        const proj = clamp(ex * ux + ey * uy + ezz * uz, 0, maxLen);
        const cx = p.x + ux * proj;
        const cy = p.y + uy * proj;
        const cz = startZ + uz * proj;
        const hitPad = e.type === 'demon_king' ? 28 : e.isBoss ? 22 : e.isFlying ? 20 : 15;
        if (Math.hypot(e.x - cx, e.y - cy, ez - cz) <= prof.radius + hitPad) {
          this.damageEnemy(e, tickDmg, crit, p.id, ux * 8, uy * 8, sk.id, prof.element);
          if (prof.statusId) {
            this.applyStatus(
              e,
              prof.statusId,
              prof.statusDuration ?? 2.2,
              Math.max(5, basePow * 0.18),
              p.id
            );
          }
        }
      }
      return;
    }

    if (prof.kind === 'channel_heal') {
      this.pushEffect({
        kind: 'heal',
        skillId: sk.id,
        skillKind: 'channel_heal',
        x: p.x,
        y: p.y,
        radius: Math.min(200, prof.radius),
        color: prof.color,
        life: 0.36,
        maxLife: 0.36,
        dungeonId: dngScope,
      });
      const healAmt = Math.max(4, Math.round(d.maxHp * 0.045 + basePow * prof.powerMult * 0.36));
      let healedAny = false;
      for (const ally of this.snapshot.players) {
        if (
          ally.respawnTimer <= 0 &&
          sameWorld(ally.activeDungeonId) &&
          dist(p.x, p.y, ally.x, ally.y) <= prof.radius
        ) {
          ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
          if (prof.curesStatuses) {
            ally.statuses = ally.statuses.filter(
              (s) => s.id !== 'burn' && s.id !== 'poison' && s.id !== 'chill' && s.id !== 'stun'
            );
          }
          this.applyStatus(ally, 'regen', 1.2, Math.max(4, ally.maxHp * 0.025), p.id);
          healedAny = true;
          this.pushEffect({
            kind: 'hit_text',
            x: ally.x,
            y: ally.y - 20,
            text: `+${healAmt}`,
            color: '#34d399',
            life: 0.45,
            maxLife: 0.45,
            dungeonId: dngScope,
          });
        }
      }
      if (healedAny) {
        this.grantSkillMasteryXp(p, sk.id, 11);
      }
      return;
    }

    if (prof.kind === 'channel_whirl') {
      this.pushEffect({
        kind: 'nova',
        skillId: sk.id,
        skillKind: 'channel_whirl',
        x: p.x,
        y: p.y,
        radius: prof.radius,
        color: prof.color,
        life: 0.32,
        maxLife: 0.32,
        dungeonId: dngScope,
      });
      for (const e of this.snapshot.enemies) {
        if (e.hp <= 0 || !sameWorld(e.dungeonId) || (e.z ?? 0) > 74 + (p.z ?? 0)) continue;
        if (dist(p.x, p.y, e.x, e.y) <= prof.radius) {
          const dx = e.x - p.x;
          const dy = e.y - p.y;
          const len = Math.hypot(dx, dy) || 1;
          this.damageEnemy(
            e,
            basePow * prof.powerMult * critMult,
            crit,
            p.id,
            (dx / len) * 10,
            (dy / len) * 10,
            sk.id,
            prof.element
          );
        }
      }
      return;
    }

    if (prof.kind === 'channel_aegis') {
      this.pushEffect({
        kind: 'shield',
        skillId: sk.id,
        skillKind: 'channel_aegis',
        x: p.x,
        y: p.y,
        radius: Math.min(180, prof.radius),
        color: prof.color,
        life: 0.38,
        maxLife: 0.38,
        dungeonId: dngScope,
      });
      let shieldedAny = false;
      for (const ally of this.snapshot.players) {
        if (
          ally.respawnTimer <= 0 &&
          sameWorld(ally.activeDungeonId) &&
          dist(p.x, p.y, ally.x, ally.y) <= prof.radius
        ) {
          const addShield = d.maxHp * 0.055 + d.armor * 0.25 + basePow * prof.powerMult * 0.2;
          ally.shield = Math.min(ally.maxHp * 0.78, ally.shield + addShield);
          this.applyStatus(ally, 'shield', 1.4, 1, p.id);
          if (ally.id === p.id) {
            this.applyStatus(ally, 'fortify', 1.5, 1, p.id);
          }
          shieldedAny = true;
        }
      }
      if (prof.tauntDuration) {
        for (const e of this.snapshot.enemies) {
          if (e.hp > 0 && sameWorld(e.dungeonId) && dist(p.x, p.y, e.x, e.y) <= prof.radius) {
            this.applyStatus(e, 'taunt', prof.tauntDuration, 1, p.id);
          }
        }
      }
      if (shieldedAny) {
        this.grantSkillMasteryXp(p, sk.id, 11);
      }
    }
  }

  private executeSkillProfile(
    p: PlayerEntity,
    sk: SkillDefinition,
    d: ReturnType<typeof getDerivedStats>,
    targetX?: number,
    targetY?: number,
    targetZ = 34
  ) {
    const prof = sk.effectProfile;
    const dngScope = p.activeDungeonId ?? undefined;
    const sameWorld = (dngId: string | undefined | null) =>
      (dngId ?? null) === (p.activeDungeonId ?? null);
    const playerGroundZ = getSimGroundHeightForWorld(p.x, p.y, p.activeDungeonId);
    const startZ = playerGroundZ + (p.z ?? 0) + 25;
    const inp = this.inputs.get(p.id);
    const hasCustomTarget = targetX !== undefined && Number.isFinite(targetX) && targetY !== undefined && Number.isFinite(targetY);
    const effTargetX = hasCustomTarget ? targetX : inp?.aimTargetX;
    const effTargetY = hasCustomTarget ? targetY : inp?.aimTargetY;
    const effTargetZ = hasCustomTarget ? targetZ : (inp?.aimTargetZ ?? 18);
    const hasResolvedTarget =
      effTargetX !== undefined && Number.isFinite(effTargetX) && effTargetY !== undefined && Number.isFinite(effTargetY);
    const rawDx = hasResolvedTarget
      ? effTargetX - p.x
      : inp?.aimDirX !== undefined
      ? inp.aimDirX * 160
      : p.facingX * 135;
    const rawDy = hasResolvedTarget
      ? effTargetY - p.y
      : inp?.aimDirY !== undefined
      ? inp.aimDirY * 160
      : p.facingY * 135;
    const targetGroundZ = hasResolvedTarget
      ? getSimGroundHeightForWorld(effTargetX, effTargetY, p.activeDungeonId)
      : playerGroundZ;
    const cleanTargetRelZ = Number.isFinite(effTargetZ) ? clamp(effTargetZ, 2, 1200) : 18;
    const rawDz = hasResolvedTarget
      ? targetGroundZ + cleanTargetRelZ - startZ
      : inp?.aimDirZ !== undefined
      ? inp.aimDirZ * 160
      : 0;
    const rawDist2d = Math.hypot(rawDx, rawDy);
    const rawDist3d = Math.hypot(rawDx, rawDy, rawDz);
    const aimDirX = rawDist2d > 3 ? rawDx / rawDist2d : p.facingX;
    const aimDirY = rawDist2d > 3 ? rawDy / rawDist2d : p.facingY;
    const aim3dX = rawDist3d > 3 ? rawDx / rawDist3d : p.facingX;
    const aim3dY = rawDist3d > 3 ? rawDy / rawDist3d : p.facingY;
    const aim3dZ = rawDist3d > 3 ? rawDz / rawDist3d : 0;
    p.facingX = aimDirX;
    p.facingY = aimDirY;

    const maxTargetedRange = Math.max(120, prof.range > 0 ? prof.range : 220);
    const clampedDist = Math.min(maxTargetedRange, rawDist2d);
    const castX = p.x + aimDirX * clampedDist;
    const castY = p.y + aimDirY * clampedDist;
    const castZ = clamp(
      startZ + aim3dZ * Math.min(maxTargetedRange, rawDist3d),
      getSimGroundHeightForWorld(castX, castY, p.activeDungeonId) + 2,
      1600
    );

    const angle = Math.atan2(p.facingY, p.facingX);
    const crit = Math.random() < d.critChance;
    const critMult = crit ? 1.7 : 1;
    const armorBonusPow = prof.armorScale ? d.armor * prof.armorScale : 0;
    const basePow =
      p.classId === 'knight' || p.classId === 'vanguard'
        ? d.physicalPower + armorBonusPow
        : d.spellPower;

    const triggerTauntPulse = (rad: number, dur: number) => {
      let tauntedCount = 0;
      for (const e of this.snapshot.enemies) {
        if (e.hp > 0 && sameWorld(e.dungeonId) && dist(p.x, p.y, e.x, e.y) <= rad) {
          this.applyStatus(e, 'taunt', dur, 1, p.id);
          tauntedCount += 1;
        }
      }
      if (tauntedCount > 0) {
        this.pushEffect({
          kind: 'chant_text',
          x: p.x,
          y: p.y - 44,
          text: `¡AGRO (${tauntedCount})!`,
          color: '#ef4444',
          life: 0.9,
          maxLife: 0.9,
          dungeonId: dngScope,
        });
      }
    };

    const pullEnemiesInRadius = (rad: number) => {
      for (const e of this.snapshot.enemies) {
        if (e.hp <= 0 || !sameWorld(e.dungeonId)) continue;
        const dE = dist(p.x, p.y, e.x, e.y);
        if (dE <= rad && dE > 28) {
          const pullDist = Math.min(dE - 26, e.isBoss ? 22 : 68);
          const pdx = ((p.x - e.x) / dE) * pullDist;
          const pdy = ((p.y - e.y) / dE) * pullDist;
          this.moveEnemy(e, pdx, pdy, e.isBoss ? 20 : 12);
        }
      }
    };

    switch (prof.kind) {
      case 'slash': {
        const hx = p.x + p.facingX * 26;
        const hy = p.y + p.facingY * 26;
        this.pushEffect({
          kind: 'slash',
          skillId: sk.id,
          skillKind: 'slash',
          x: hx,
          y: hy,
          radius: prof.radius,
          angle,
          color: prof.color,
          life: 0.34,
          maxLife: 0.34,
          dungeonId: dngScope,
        });
        for (const e of this.snapshot.enemies) {
          if (sameWorld(e.dungeonId) && (e.z ?? 0) <= 72 + (p.z ?? 0) && dist(hx, hy, e.x, e.y) <= prof.range) {
            this.damageEnemy(e, basePow * prof.powerMult * critMult, crit, p.id, p.facingX * 26, p.facingY * 26, sk.id, prof.element);
            if (prof.statusId) this.applyStatus(e, prof.statusId, prof.statusDuration ?? 2.5, Math.max(6, basePow * 0.2), p.id);
            if (prof.tauntDuration) this.applyStatus(e, 'taunt', prof.tauntDuration, 1, p.id);
          }
        }
        break;
      }
      case 'shield': {
        const shieldScale = p.classId === 'vanguard' ? 0.34 : 0.26;
        const armorShield = p.classId === 'vanguard' ? d.armor * 1.15 : 0;
        p.shield = Math.min(p.maxHp * 0.85, p.shield + d.maxHp * shieldScale * (prof.powerMult / 1.4) + armorShield);
        this.applyStatus(p, 'shield', prof.statusDuration ?? 6.0, 1, p.id);
        if (prof.statusId === 'fortify' || p.classId === 'vanguard') {
          this.applyStatus(p, 'fortify', prof.statusDuration ?? 6.5, 1, p.id);
        }
        this.grantSkillMasteryXp(p, sk.id, 18);
        this.pushEffect({
          kind: 'shield',
          skillId: sk.id,
          skillKind: 'shield',
          x: p.x,
          y: p.y,
          radius: p.classId === 'vanguard' ? 68 : 50,
          color: prof.color,
          life: 0.72,
          maxLife: 0.72,
          dungeonId: dngScope,
        });
        if (prof.tauntDuration) {
          this.pushEffect({
            kind: 'nova',
            skillKind: 'slam',
            x: p.x,
            y: p.y,
            radius: Math.max(prof.radius, 175),
            color: '#f59e0b',
            life: 0.55,
            maxLife: 0.55,
            dungeonId: dngScope,
          });
          triggerTauntPulse(Math.max(prof.radius, 175), prof.tauntDuration);
        }
        break;
      }
      case 'dash_strike': {
        const startX = p.x;
        const startY = p.y;
        p.invulnTimer = Math.max(p.invulnTimer, 0.45);
        const steps = 6;
        const stepDist = prof.range / steps;
        const hitSet = new Set<string>();
        for (let i = 0; i < steps; i++) {
          this.moveWithCollision(p, p.facingX * stepDist, p.facingY * stepDist, 12, p.activeDungeonId, p);
          for (const e of this.snapshot.enemies) {
            if (sameWorld(e.dungeonId) && (e.z ?? 0) <= 74 + (p.z ?? 0) && !hitSet.has(e.id) && dist(p.x, p.y, e.x, e.y) <= prof.radius) {
              hitSet.add(e.id);
              this.damageEnemy(e, basePow * prof.powerMult * critMult, crit, p.id, p.facingX * 18, p.facingY * 18, sk.id, prof.element);
              if (prof.tauntDuration) this.applyStatus(e, 'taunt', prof.tauntDuration, 1, p.id);
            }
          }
        }
        if (prof.statusId === 'haste') this.applyStatus(p, 'haste', 3.5, 1, p.id);
        this.pushEffect({
          kind: 'slash',
          skillId: sk.id,
          skillKind: 'dash_strike',
          x: startX,
          y: startY,
          x2: p.x,
          y2: p.y,
          radius: prof.radius,
          angle,
          color: prof.color,
          life: 0.44,
          maxLife: 0.44,
          dungeonId: dngScope,
        });
        break;
      }
      case 'slam': {
        if (prof.pullRadius) pullEnemiesInRadius(prof.pullRadius);
        this.pushEffect({
          kind: 'nova',
          skillId: sk.id,
          skillKind: 'slam',
          pullRadius: prof.pullRadius,
          x: p.x,
          y: p.y,
          radius: prof.radius,
          color: prof.color,
          life: 0.62,
          maxLife: 0.62,
          dungeonId: dngScope,
        });
        for (const e of this.snapshot.enemies) {
          if (sameWorld(e.dungeonId) && (e.z ?? 0) <= 78 + (p.z ?? 0) && dist(p.x, p.y, e.x, e.y) <= prof.radius) {
            this.damageEnemy(e, basePow * prof.powerMult * critMult, crit, p.id, 0, 0, sk.id, prof.element);
            this.applyStatus(e, prof.statusId ?? 'stun', prof.statusDuration ?? 2.0, 1, p.id);
            if (prof.tauntDuration) this.applyStatus(e, 'taunt', prof.tauntDuration, 1, p.id);
          }
        }
        if (prof.tauntDuration) {
          triggerTauntPulse(Math.max(prof.radius, 185), prof.tauntDuration);
        }
        break;
      }
      case 'whirl': {
        if (prof.pullRadius) pullEnemiesInRadius(prof.pullRadius);
        this.pushEffect({
          kind: 'nova',
          skillId: sk.id,
          skillKind: 'whirl',
          pullRadius: prof.pullRadius,
          x: p.x,
          y: p.y,
          radius: prof.radius,
          color: prof.color,
          life: 0.62,
          maxLife: 0.62,
          dungeonId: dngScope,
        });
        for (const e of this.snapshot.enemies) {
          if (sameWorld(e.dungeonId) && (e.z ?? 0) <= 78 + (p.z ?? 0) && dist(p.x, p.y, e.x, e.y) <= prof.radius) {
            const dx = e.x - p.x;
            const dy = e.y - p.y;
            const len = Math.hypot(dx, dy) || 1;
            const pushAmt = prof.pullRadius ? -12 : 26;
            this.damageEnemy(e, basePow * prof.powerMult * critMult, crit, p.id, (dx / len) * pushAmt, (dy / len) * pushAmt, sk.id, prof.element);
            if (prof.statusId) {
              this.applyStatus(e, prof.statusId, prof.statusDuration ?? 3.2, Math.max(5, basePow * 0.22), p.id);
            }
            if (prof.tauntDuration) {
              this.applyStatus(e, 'taunt', prof.tauntDuration, 1, p.id);
            }
          }
        }
        if (prof.tauntDuration) {
          triggerTauntPulse(prof.radius, prof.tauntDuration);
        }
        break;
      }
      case 'wave': {
        const waveSpeed = 385;
        this.pushEffect({
          kind: 'nova',
          skillId: sk.id,
          skillKind: 'wave',
          x: p.x,
          y: p.y,
          z: startZ,
          absZ: true,
          radius: 68,
          angle,
          color: prof.color,
          life: 0.44,
          maxLife: 0.44,
          dungeonId: dngScope,
        });
        this.snapshot.projectiles.push({
          id: nextId('prj'),
          ownerId: p.id,
          skillId: sk.id,
          isEnemy: false,
          kind: 'excalibur_wave',
          skillKind: 'wave',
          element: prof.element ?? 'physical',
          color: prof.color,
          x: p.x + aim3dX * 24,
          y: p.y + aim3dY * 24,
          z: startZ + aim3dZ * 24,
          absZ: true,
          vx: aim3dX * waveSpeed,
          vy: aim3dY * waveSpeed,
          vz: aim3dZ * waveSpeed,
          radius: prof.radius,
          damage: (d.physicalPower * prof.powerMult + d.spellPower * 0.9) * critMult,
          isCrit: crit,
          life: 1.25,
          maxLife: 1.25,
          pierce: 12,
          hitIds: [],
          statusApply: { id: 'burn', duration: 3, potency: Math.max(10, d.physicalPower * 0.25) },
          dungeonId: dngScope,
        });
        break;
      }
      case 'bolt': {
        const boltSpeed = 440;
        this.pushEffect({
          kind: 'nova',
          skillId: sk.id,
          skillKind: 'bolt',
          x: p.x + aim3dX * 18,
          y: p.y + aim3dY * 18,
          z: startZ + aim3dZ * 18,
          absZ: true,
          radius: 26,
          angle,
          color: prof.color,
          life: 0.28,
          maxLife: 0.28,
          dungeonId: dngScope,
        });
        this.snapshot.projectiles.push({
          id: nextId('prj'),
          ownerId: p.id,
          skillId: sk.id,
          isEnemy: false,
          kind: p.classId === 'healer' ? 'radiant_bolt' : 'arcane_bolt',
          skillKind: 'bolt',
          element: prof.element ?? (p.classId === 'healer' ? 'holy' : 'arcane'),
          color: prof.color,
          x: p.x + aim3dX * 16,
          y: p.y + aim3dY * 16,
          z: startZ + aim3dZ * 16,
          absZ: true,
          vx: aim3dX * boltSpeed,
          vy: aim3dY * boltSpeed,
          vz: aim3dZ * boltSpeed,
          radius: prof.radius,
          damage: basePow * prof.powerMult * critMult,
          isCrit: crit,
          life: 1.15,
          maxLife: 1.15,
          pierce: 1,
          hitIds: [],
          statusApply: prof.statusId
            ? {
                id: prof.statusId,
                duration: prof.statusDuration ?? 3.6,
                potency: Math.max(6, basePow * 0.24),
              }
            : undefined,
          dungeonId: dngScope,
        });
        break;
      }
      case 'lance': {
        const lanceSpeed = 415;
        this.pushEffect({
          kind: 'nova',
          skillId: sk.id,
          skillKind: 'lance',
          x: p.x + aim3dX * 18,
          y: p.y + aim3dY * 18,
          z: startZ + aim3dZ * 18,
          absZ: true,
          radius: 28,
          angle,
          color: prof.color,
          life: 0.3,
          maxLife: 0.3,
          dungeonId: dngScope,
        });
        this.snapshot.projectiles.push({
          id: nextId('prj'),
          ownerId: p.id,
          skillId: sk.id,
          isEnemy: false,
          kind: 'frost_lance',
          skillKind: 'lance',
          element: prof.element ?? 'ice',
          color: prof.color,
          x: p.x + aim3dX * 16,
          y: p.y + aim3dY * 16,
          z: startZ + aim3dZ * 16,
          absZ: true,
          vx: aim3dX * lanceSpeed,
          vy: aim3dY * lanceSpeed,
          vz: aim3dZ * lanceSpeed,
          radius: prof.radius,
          damage: basePow * prof.powerMult * critMult,
          isCrit: crit,
          life: 1.22,
          maxLife: 1.22,
          pierce: 3,
          hitIds: [],
          statusApply: {
            id: prof.statusId ?? 'chill',
            duration: prof.statusDuration ?? 3.5,
            potency: Math.max(4, basePow * 0.16),
          },
          dungeonId: dngScope,
        });
        break;
      }
      case 'fireball': {
        const fbSpeed = 345;
        this.pushEffect({
          kind: 'nova',
          skillId: sk.id,
          skillKind: 'fireball',
          x: p.x + aim3dX * 18,
          y: p.y + aim3dY * 18,
          z: startZ + aim3dZ * 18,
          absZ: true,
          radius: 30,
          angle,
          color: prof.color,
          life: 0.32,
          maxLife: 0.32,
          dungeonId: dngScope,
        });
        this.snapshot.projectiles.push({
          id: nextId('prj'),
          ownerId: p.id,
          skillId: sk.id,
          isEnemy: false,
          kind: 'fireball',
          skillKind: 'fireball',
          element: prof.element ?? 'fire',
          color: prof.color,
          x: p.x + aim3dX * 18,
          y: p.y + aim3dY * 18,
          z: startZ + aim3dZ * 18,
          absZ: true,
          vx: aim3dX * fbSpeed,
          vy: aim3dY * fbSpeed,
          vz: aim3dZ * fbSpeed,
          radius: 10,
          damage: basePow * prof.powerMult * critMult,
          isCrit: crit,
          life: 1.32,
          maxLife: 1.32,
          pierce: 1,
          hitIds: [],
          aoeRadius: prof.radius,
          statusApply: {
            id: prof.statusId ?? 'burn',
            duration: prof.statusDuration ?? 3.8,
            potency: Math.max(7, basePow * 0.28),
          },
          dungeonId: dngScope,
        });
        break;
      }
      case 'chain': {
        // Jump 0 follows the exact manual 3D aim ray (no off-crosshair auto-aim snap)
        const rayDx = castX - p.x;
        const rayDy = castY - p.y;
        const rayDz = castZ - startZ;
        const rayLen = Math.hypot(rayDx, rayDy, rayDz) || 1;
        const rux = rayDx / rayLen;
        const ruy = rayDy / rayLen;
        const ruz = rayDz / rayLen;
        const hitIds = new Set<string>();
        let prevX = p.x;
        let prevY = p.y;
        let prevZ = startZ;

        let firstTarget: EnemyEntity | null = null;
        let firstProj = Infinity;
        for (const e of this.snapshot.enemies) {
          if (e.hp <= 0 || !sameWorld(e.dungeonId)) continue;
          const ezAbs =
            getSimGroundHeightForWorld(e.x, e.y, p.activeDungeonId) + this.getEnemyCenterZ(e);
          const ex = e.x - p.x;
          const ey = e.y - p.y;
          const ez = ezAbs - startZ;
          const proj = clamp(ex * rux + ey * ruy + ez * ruz, 0, rayLen);
          const cx = p.x + rux * proj;
          const cy = p.y + ruy * proj;
          const cz = startZ + ruz * proj;
          const hitPad = e.type === 'demon_king' ? 30 : e.isBoss ? 25 : e.isFlying ? 22 : 18;
          if (Math.hypot(e.x - cx, e.y - cy, ezAbs - cz) <= hitPad + 14 && proj < firstProj) {
            firstProj = proj;
            firstTarget = e;
          }
        }

        if (!firstTarget) {
          this.pushEffect({
            kind: 'lightning',
            skillId: sk.id,
            skillKind: 'chain',
            x: prevX,
            y: prevY,
            z: prevZ,
            absZ: true,
            x2: castX,
            y2: castY,
            z2: castZ,
            color: prof.color,
            life: 0.34,
            maxLife: 0.34,
            dungeonId: dngScope,
          });
          break;
        }

        for (let jump = 0; jump < 4; jump++) {
          let best: EnemyEntity | null = jump === 0 ? firstTarget : null;
          if (jump > 0) {
            let bestDist = 210;
            for (const e of this.snapshot.enemies) {
              if (e.hp <= 0 || !sameWorld(e.dungeonId) || hitIds.has(e.id)) continue;
              const ezAbs =
                getSimGroundHeightForWorld(e.x, e.y, p.activeDungeonId) + this.getEnemyCenterZ(e);
              const dE = Math.hypot(prevX - e.x, prevY - e.y, (prevZ - ezAbs) * 0.7);
              if (dE < bestDist) {
                bestDist = dE;
                best = e;
              }
            }
          }
          if (!best) break;
          const bestZ =
            getSimGroundHeightForWorld(best.x, best.y, p.activeDungeonId) +
            this.getEnemyCenterZ(best);
          hitIds.add(best.id);
          this.pushEffect({
            kind: 'lightning',
            skillId: sk.id,
            skillKind: 'chain',
            x: prevX,
            y: prevY,
            z: prevZ,
            absZ: true,
            x2: best.x,
            y2: best.y,
            z2: bestZ,
            color: prof.color,
            life: 0.36,
            maxLife: 0.36,
            dungeonId: dngScope,
          });
          this.damageEnemy(best, basePow * Math.max(0.8, prof.powerMult - jump * 0.16) * critMult, crit, p.id, 0, 0, sk.id, prof.element);
          if (prof.statusId) {
            this.applyStatus(best, prof.statusId, prof.statusDuration ?? 1.4, Math.max(4, basePow * 0.18), p.id);
          }
          prevX = best.x;
          prevY = best.y;
          prevZ = bestZ;
        }
        break;
      }
      case 'gravity': {
        const zx = castX;
        const zy = castY;
        this.pushEffect({
          kind: 'nova',
          skillId: sk.id,
          skillKind: 'gravity',
          x: zx,
          y: zy,
          z: castZ > 45 ? castZ : undefined,
          radius: prof.radius,
          color: prof.color,
          life: 0.55,
          maxLife: 0.55,
          dungeonId: dngScope,
        });
        this.snapshot.zones.push({
          id: nextId('zone'),
          ownerId: p.id,
          skillId: sk.id,
          kind: 'gravity_well',
          x: zx,
          y: zy,
          radius: prof.radius,
          life: 4.2,
          maxLife: 4.2,
          tickTimer: 0.1,
          power: basePow * (prof.powerMult / 1.6),
          dungeonId: dngScope,
        });
        break;
      }
      case 'meteor': {
        const mx = castX;
        const my = castY;
        this.pushEffect({
          kind: 'meteor_impact',
          skillId: sk.id,
          skillKind: 'meteor',
          x: mx,
          y: my,
          z: castZ > 45 ? castZ : undefined,
          radius: prof.radius,
          color: prof.color,
          life: 1.05,
          maxLife: 1.05,
          dungeonId: dngScope,
        });
        for (const e of this.snapshot.enemies) {
          if (sameWorld(e.dungeonId) && dist(mx, my, e.x, e.y) <= prof.radius) {
            this.damageEnemy(e, basePow * prof.powerMult * critMult, crit, p.id, 0, 0, sk.id, prof.element ?? 'fire');
            this.applyStatus(e, prof.statusId ?? 'burn', prof.statusDuration ?? 4.8, Math.max(10, basePow * 0.4), p.id);
          }
        }
        break;
      }
      case 'heal': {
        this.pushEffect({
          kind: 'heal',
          skillId: sk.id,
          skillKind: 'heal',
          x: p.x,
          y: p.y,
          radius: Math.min(180, prof.radius),
          color: prof.color,
          life: 0.85,
          maxLife: 0.85,
          dungeonId: dngScope,
        });
        const healAmt = Math.round(d.maxHp * 0.22 + basePow * prof.powerMult * 0.75);
        let healedCount = 0;
        for (const ally of this.snapshot.players) {
          if (
            ally.respawnTimer <= 0 &&
            sameWorld(ally.activeDungeonId) &&
            dist(p.x, p.y, ally.x, ally.y) <= prof.radius
          ) {
            ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
            if (prof.curesStatuses) {
              const prevLen = ally.statuses.length;
              ally.statuses = ally.statuses.filter(
                (s) => s.id !== 'burn' && s.id !== 'poison' && s.id !== 'chill' && s.id !== 'stun'
              );
              if (ally.statuses.length < prevLen) {
                this.pushEffect({
                  kind: 'hit_text',
                  x: ally.x,
                  y: ally.y - 32,
                  text: '¡Purificado!',
                  color: '#fde68a',
                  life: 0.9,
                  maxLife: 0.9,
                  dungeonId: dngScope,
                });
              }
            }
            healedCount += 1;
            this.pushEffect({
              kind: 'hit_text',
              x: ally.x,
              y: ally.y - 20,
              text: `+${healAmt}`,
              color: '#34d399',
              life: 0.75,
              maxLife: 0.75,
              dungeonId: dngScope,
            });
          }
        }
        if (healedCount > 0) {
          this.grantSkillMasteryXp(p, sk.id, 18 * healedCount);
        }
        break;
      }
      case 'team_shield': {
        this.pushEffect({
          kind: 'shield',
          skillId: sk.id,
          skillKind: 'team_shield',
          x: p.x,
          y: p.y,
          radius: Math.min(185, prof.radius),
          color: prof.color,
          life: 0.85,
          maxLife: 0.85,
          dungeonId: dngScope,
        });
        let shieldedCount = 0;
        for (const ally of this.snapshot.players) {
          if (
            ally.respawnTimer <= 0 &&
            sameWorld(ally.activeDungeonId) &&
            dist(p.x, p.y, ally.x, ally.y) <= prof.radius
          ) {
            const bonusTankShield = p.classId === 'vanguard' ? d.armor * 0.8 : 0;
            ally.shield = Math.min(ally.maxHp * 0.72, ally.shield + d.maxHp * 0.22 + basePow * prof.powerMult * 0.45 + bonusTankShield);
            this.applyStatus(ally, 'shield', 6.5, 1, p.id);
            this.applyStatus(ally, 'regen', 6.0, Math.max(8, ally.maxHp * 0.04), p.id);
            if (prof.statusId === 'fortify' && ally.id === p.id) {
              this.applyStatus(ally, 'fortify', prof.statusDuration ?? 7.5, 1, p.id);
            }
            shieldedCount += 1;
          }
        }
        if (shieldedCount > 0) {
          this.grantSkillMasteryXp(p, sk.id, 16 * shieldedCount);
        }
        if (prof.tauntDuration) {
          this.pushEffect({
            kind: 'nova',
            skillKind: 'team_shield',
            x: p.x,
            y: p.y,
            radius: prof.radius,
            color: prof.color,
            life: 0.55,
            maxLife: 0.55,
            dungeonId: dngScope,
          });
          triggerTauntPulse(prof.radius, prof.tauntDuration);
        }
        break;
      }
      case 'purify': {
        this.pushEffect({
          kind: 'nova',
          skillId: sk.id,
          skillKind: 'purify',
          x: p.x,
          y: p.y,
          radius: prof.radius,
          color: prof.color,
          life: 0.72,
          maxLife: 0.72,
          dungeonId: dngScope,
        });
        let curedCount = 0;
        for (const ally of this.snapshot.players) {
          if (
            ally.respawnTimer <= 0 &&
            sameWorld(ally.activeDungeonId) &&
            dist(p.x, p.y, ally.x, ally.y) <= prof.radius
          ) {
            const prevLen = ally.statuses.length;
            ally.statuses = ally.statuses.filter(
              (s) => s.id !== 'burn' && s.id !== 'poison' && s.id !== 'chill' && s.id !== 'stun'
            );
            const healBonus = Math.round(d.maxHp * 0.14 + basePow * 0.85);
            ally.hp = Math.min(ally.maxHp, ally.hp + healBonus);
            curedCount += 1;
            this.pushEffect({
              kind: 'hit_text',
              x: ally.x,
              y: ally.y - 22,
              text: ally.statuses.length < prevLen ? `¡Purificado! +${healBonus}` : `+${healBonus}`,
              color: '#fde68a',
              life: 0.85,
              maxLife: 0.85,
              dungeonId: dngScope,
            });
          }
        }
        if (curedCount > 0) {
          this.grantSkillMasteryXp(p, sk.id, 16 * curedCount);
        }
        for (const e of this.snapshot.enemies) {
          if (sameWorld(e.dungeonId) && dist(p.x, p.y, e.x, e.y) <= prof.radius) {
            this.damageEnemy(e, basePow * prof.powerMult * critMult, crit, p.id, 0, 0, sk.id, prof.element ?? 'holy');
            this.applyStatus(e, prof.statusId ?? 'burn', prof.statusDuration ?? 3.5, Math.max(6, basePow * 0.25), p.id);
          }
        }
        break;
      }
      case 'sanctuary': {
        const sx = targetX !== undefined ? castX : p.x;
        const sy = targetY !== undefined ? castY : p.y;
        this.pushEffect({
          kind: 'heal',
          skillId: sk.id,
          skillKind: 'sanctuary',
          x: sx,
          y: sy,
          radius: prof.radius,
          color: prof.color,
          life: 0.65,
          maxLife: 0.65,
          dungeonId: dngScope,
        });
        this.snapshot.zones.push({
          id: nextId('zone'),
          ownerId: p.id,
          skillId: sk.id,
          kind: 'sanctuary_circle',
          x: sx,
          y: sy,
          radius: prof.radius,
          life: 5.5,
          maxLife: 5.5,
          tickTimer: 0.1,
          power: basePow * (prof.powerMult / 1.65),
          dungeonId: dngScope,
        });
        break;
      }
      case 'revive_nova': {
        this.pushEffect({
          kind: 'heal',
          skillId: sk.id,
          skillKind: 'revive_nova',
          x: p.x,
          y: p.y,
          radius: prof.radius,
          color: prof.color,
          life: 1.15,
          maxLife: 1.15,
          dungeonId: dngScope,
        });
        let revivedCount = 0;
        for (const ally of this.snapshot.players) {
          if (sameWorld(ally.activeDungeonId) && (dist(p.x, p.y, ally.x, ally.y) <= 320 || ally.respawnTimer > 0)) {
            if (ally.respawnTimer > 0) {
              ally.respawnTimer = 0;
              ally.x = p.x + 24;
              ally.y = p.y;
            }
            ally.hp = ally.maxHp;
            ally.statuses = ally.statuses.filter(
              (s) => s.id !== 'burn' && s.id !== 'poison' && s.id !== 'chill' && s.id !== 'stun'
            );
            ally.shield = Math.min(ally.maxHp * 0.5, ally.shield + ally.maxHp * 0.3);
            this.applyStatus(ally, 'shield', 6, 1, p.id);
            this.applyStatus(ally, 'haste', 5, 1, p.id);
            revivedCount += 1;
            this.pushEffect({
              kind: 'level_up',
              x: ally.x,
              y: ally.y - 22,
              text: `¡${sk.name.toUpperCase()}!`,
              color: '#fde68a',
              life: 1.2,
              maxLife: 1.2,
              dungeonId: dngScope,
            });
          }
        }
        if (revivedCount > 0) {
          this.grantSkillMasteryXp(p, sk.id, 24 * revivedCount);
        }
        for (const e of this.snapshot.enemies) {
          if (sameWorld(e.dungeonId) && dist(p.x, p.y, e.x, e.y) <= prof.radius) {
            this.damageEnemy(e, basePow * prof.powerMult * critMult, crit, p.id, 0, 0, sk.id, prof.element ?? 'holy');
          }
        }
        break;
      }
    }
  }

  private updateEnemy(e: EnemyEntity, dt: number) {
    e.hitFlash = Math.max(0, e.hitFlash - dt);
    e.attackCooldown = Math.max(0, e.attackCooldown - dt);
    if (e.summonCooldown !== undefined && e.summonCooldown > 0) {
      e.summonCooldown = Math.max(0, e.summonCooldown - dt);
    }

    let stunned = false;
    let chilled = false;
    for (const s of e.statuses) {
      s.remaining -= dt;
      if (s.id === 'burn' || s.id === 'poison') {
        const tickDmg = s.potency * dt;
        e.hp -= tickDmg;
        if (Math.floor((s.remaining + dt) * 2) !== Math.floor(s.remaining * 2)) {
          this.pushEffect({
            kind: 'hit_text',
            x: e.x,
            y: e.y - 16,
            text: `${Math.max(1, Math.round(s.potency * 0.5))}`,
            color: s.id === 'burn' ? '#fb923c' : '#4ade80',
            life: 0.45,
            maxLife: 0.45,
            dungeonId: e.dungeonId,
          });
        }
        if (e.hp <= 0) {
          this.damageEnemy(e, 1, false, s.sourceId);
          return;
        }
      } else if (s.id === 'stun') {
        stunned = true;
      } else if (s.id === 'chill') {
        chilled = true;
      }
    }
    if (e.statuses.length > 0) {
      let hasExpiredStatus = false;
      for (let si = 0; si < e.statuses.length; si++) {
        if (e.statuses[si].remaining <= 0) {
          hasExpiredStatus = true;
          break;
        }
      }
      if (hasExpiredStatus) {
        e.statuses = e.statuses.filter((s) => s.remaining > 0);
      }
    }
    e.vx = 0;
    e.vy = 0;
    if (stunned) return;

    const effSpeed = chilled ? e.speed * 0.48 : e.speed;

    const baseAggroRange =
      e.type === 'demon_king'
        ? 460
        : e.isBoss
        ? 400
        : e.isFlying
        ? 360
        : 280;
    let nearest: PlayerEntity | null = null;
    let nearestDist = Infinity;

    // 1. Honor active Taunt lock-on first (forces monsters onto Heavy Knight)
    let tauntSourceId: string | null = null;
    for (let si = 0; si < e.statuses.length; si++) {
      if (e.statuses[si].id === 'taunt') {
        tauntSourceId = e.statuses[si].sourceId ?? null;
        break;
      }
    }
    if (tauntSourceId) {
      const taunter = this.snapshot.players.find((pl) => pl.id === tauntSourceId);
      if (
        taunter &&
        taunter.respawnTimer <= 0 &&
        (taunter.activeDungeonId ?? null) === (e.dungeonId ?? null)
      ) {
        const inTown = this.playerInTownCache.get(taunter.id) ?? false;
        const dx = e.x - taunter.x;
        const dy = e.y - taunter.y;
        const dSq = dx * dx + dy * dy;
        if ((e.dungeonId || !inTown) && dSq <= 680 * 680) {
          nearest = taunter;
          nearestDist = Math.sqrt(dSq);
        }
      }
    }

    // 2. Otherwise pick target using natural Threat / Aggro weighting (Vanguard attracts enemies over squishy allies)
    if (!nearest) {
      let bestWeightedScore = Infinity;
      const eDungeon = e.dungeonId ?? null;
      for (let pi = 0; pi < this.snapshot.players.length; pi++) {
        const p = this.snapshot.players[pi];
        if (p.respawnTimer > 0) continue;
        if ((p.activeDungeonId ?? null) !== eDungeon) continue;
        // Monsters never aggro players standing inside Safe Cities
        if (!e.dungeonId && this.playerInTownCache.get(p.id)) continue;
        const playerPullRange = baseAggroRange * (p.classId === 'vanguard' ? 1.32 : 1.0);
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const dSq = dx * dx + dy * dy;
        if (dSq > playerPullRange * playerPullRange) continue;
        const d = Math.sqrt(dSq);
        const pd = this.playerDerivedCache.get(p.id) ?? getDerivedStats(p);
        const weighted = d / pd.aggroWeight;
        if (weighted < bestWeightedScore) {
          bestWeightedScore = weighted;
          nearestDist = d;
          nearest = p;
        }
      }
    }

    if (!nearest) {
      e.aiState = 'idle';
      const homeDist = dist(e.x, e.y, e.spawnX, e.spawnY);
      if (homeDist > 24) {
        const dx = (e.spawnX - e.x) / homeDist;
        const dy = (e.spawnY - e.y) / homeDist;
        e.facingX = dx;
        e.facingY = dy;
        e.animTimer += dt * 4;
        const prevX = e.x;
        const prevY = e.y;
        this.moveEnemy(e, dx * effSpeed * 0.6 * dt, dy * effSpeed * 0.6 * dt, 12);
        if (dt > 0.0001) {
          e.vx = (e.x - prevX) / dt;
          e.vy = (e.y - prevY) / dt;
        }
      }
      return;
    }

    const dirX = (nearest.x - e.x) / (nearestDist || 1);
    const dirY = (nearest.y - e.y) / (nearestDist || 1);
    e.facingX = dirX;
    e.facingY = dirY;

    if (e.aiState === 'windup') {
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) {
        this.executeEnemyAttack(e, nearest);
        e.aiState = 'recover';
        e.aiTimer = e.isBoss ? 0.55 : 0.45;
      }
      return;
    }

    if (e.aiState === 'recover') {
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) e.aiState = 'chase';
      return;
    }

    if (nearestDist <= e.range && e.attackCooldown <= 0) {
      e.aiState = 'windup';
      e.aiTimer = e.isBoss ? 0.5 : 0.35;
      if (e.isBoss && e.hp < e.maxHp * 0.65 && e.bossPhase === 1) {
        e.bossPhase = 2;
        this.pushEffect({
          kind: 'boss_slam',
          x: e.x,
          y: e.y,
          radius: e.type === 'demon_king' ? 180 : 150,
          color: '#ef4444',
          life: 0.7,
          maxLife: 0.7,
          dungeonId: e.dungeonId,
        });
      } else if (e.type === 'demon_king' && e.hp < e.maxHp * 0.3 && (e.bossPhase ?? 1) < 3) {
        e.bossPhase = 3;
        this.pushEffect({
          kind: 'boss_slam',
          x: e.x,
          y: e.y,
          radius: 210,
          color: '#dc2626',
          life: 0.85,
          maxLife: 0.85,
          dungeonId: e.dungeonId,
        });
        this.pushEffect({
          kind: 'chant_text',
          x: e.x,
          y: e.y - 36,
          text: '¡IRA DEL REY DEMONIO!',
          color: '#ef4444',
          life: 1.6,
          maxLife: 1.6,
          dungeonId: e.dungeonId,
        });
      }
      return;
    }

    const canSummonMinions =
      !e.isSummoned &&
      (e.isBoss || e.isNamedElite || e.type === 'necromancer' || e.type === 'lich') &&
      (e.summonCooldown ?? 0) <= 0;
    if (canSummonMinions) {
      let globalSummoned = 0;
      let localSummoned = 0;
      const eDungeon = e.dungeonId ?? null;
      const allEnemies = this.snapshot.enemies;
      for (let mi = 0; mi < allEnemies.length; mi++) {
        const m = allEnemies[mi];
        if (!m.isSummoned || (m.dungeonId ?? null) !== eDungeon) continue;
        globalSummoned++;
        const mdx = m.x - e.x;
        const mdy = m.y - e.y;
        if (mdx * mdx + mdy * mdy < 340 * 340) localSummoned++;
      }
      if (globalSummoned < 18 && localSummoned < 4) {
        e.summonCooldown = e.type === 'demon_king' ? 16 : e.isBoss ? 19 : 24;
        const summonCount = e.type === 'demon_king' || e.type === 'warden' || e.type === 'dragon' ? 3 : 2;
        const pool: EnemyType[] =
          e.type === 'necromancer' || e.type === 'lich'
            ? ['skeleton', 'archer', 'wraith']
            : e.type === 'warden'
            ? ['goblin', 'gargoyle', 'dark_knight']
            : e.type === 'dragon'
            ? ['wyvern', 'raven']
            : e.type === 'demon_king' || e.type === 'demon'
            ? ['gargoyle', 'necromancer', 'wraith']
            : ['wolf', 'goblin', 'slime'];
        this.pushEffect({
          kind: 'chant_text',
          x: e.x,
          y: e.y - 30,
          text: '¡Invocación Oscura!',
          color: '#c084fc',
          life: 1.1,
          maxLife: 1.1,
          dungeonId: e.dungeonId,
        });
        this.pushEffect({
          kind: 'nova',
          x: e.x,
          y: e.y,
          radius: 75,
          color: '#a855f7',
          life: 0.45,
          maxLife: 0.45,
          dungeonId: e.dungeonId,
        });
        const { map: curMap } = this.getMapForWorld(e.dungeonId);
        for (let i = 0; i < summonCount; i++) {
          const ang = (i / summonCount) * Math.PI * 2 + Math.random() * 0.4;
          const sx = clamp(Math.floor((e.x + Math.cos(ang) * 44) / TILE_SIZE), 2, curMap.width - 3);
          const sy = clamp(Math.floor((e.y + Math.sin(ang) * 44) / TILE_SIZE), 2, curMap.height - 3);
          const t = curMap.tiles[sy * curMap.width + sx];
          const blockedTile =
            isTileSolid(t) ||
            t === TILE_CHEST ||
            (!e.dungeonId && isInTown(sx, sy));
          const finalTx = blockedTile ? Math.floor(e.x / TILE_SIZE) : sx;
          const finalTy = blockedTile ? Math.floor(e.y / TILE_SIZE) : sy;
          const mType = pool[i % pool.length];
          this.snapshot.enemies.push(
            createEnemy(-1, mType, finalTx, finalTy, Math.max(1, e.level - 2), {
              dungeonId: e.dungeonId,
              isSummoned: true,
            })
          );
        }
      }
    }

    e.aiState = 'chase';
    if (nearestDist > e.range * 0.85) {
      e.animTimer += dt * 6;
      const moveNextX = e.x + dirX * effSpeed * dt;
      const moveNextY = e.y + dirY * effSpeed * dt;
      if (
        e.dungeonId ||
        !isInTown(Math.floor(moveNextX / TILE_SIZE), Math.floor(moveNextY / TILE_SIZE))
      ) {
        const prevX = e.x;
        const prevY = e.y;
        this.moveEnemy(e, dirX * effSpeed * dt, dirY * effSpeed * dt, e.isBoss ? 20 : 12);
        if (dt > 0.0001) {
          e.vx = (e.x - prevX) / dt;
          e.vy = (e.y - prevY) / dt;
        }
      }
    } else if (
      (e.type === 'archer' ||
        e.type === 'necromancer' ||
        e.type === 'lich' ||
        e.type === 'wraith' ||
        e.type === 'elemental' ||
        e.type === 'wasp' ||
        e.type === 'raven' ||
        e.type === 'gargoyle' ||
        e.type === 'wyvern' ||
        e.type === 'dragon') &&
      nearestDist < 110
    ) {
      e.animTimer += dt * 5;
      const prevX = e.x;
      const prevY = e.y;
      this.moveEnemy(e, -dirX * effSpeed * 0.7 * dt, -dirY * effSpeed * 0.7 * dt, 12);
      if (dt > 0.0001) {
        e.vx = (e.x - prevX) / dt;
        e.vy = (e.y - prevY) / dt;
      }
    }
  }

  private executeEnemyAttack(e: EnemyEntity, target: PlayerEntity) {
    const dx = target.x - e.x;
    const dy = target.y - e.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = dx / len;
    const ny = dy / len;

    // Rare Named Anime Elites unleash elemental signature spells
    if (e.isNamedElite && e.spellElement && len > 65 && Math.random() < 0.55) {
      e.attackCooldown = 1.65;
      const startZ = (e.z ?? 0) + 32;
      const el = e.spellElement;
      const projKind =
        el === 'fire'
          ? 'fireball'
          : el === 'ice'
          ? 'frost_lance'
          : el === 'lightning'
          ? 'boss_orb'
          : el === 'shadow'
          ? 'necrotic'
          : 'arcane_bolt';
      const elColor =
        el === 'fire'
          ? '#f97316'
          : el === 'ice'
          ? '#38bdf8'
          : el === 'lightning'
          ? '#facc15'
          : el === 'shadow'
          ? '#a855f7'
          : '#34d399';
      const elLabel =
        el === 'fire'
          ? 'Llamarada Carmesí'
          : el === 'ice'
          ? 'Lanza Cero'
          : el === 'lightning'
          ? 'Rayo del Trueno'
          : el === 'shadow'
          ? 'Eclipse Abisal'
          : 'Filo del Huracán';
      this.pushEffect({
        kind: 'chant_text',
        x: e.x,
        y: e.y - 28,
        z: startZ + 12,
        text: `«${elLabel}»`,
        color: elColor,
        life: 1.0,
        maxLife: 1.0,
        dungeonId: e.dungeonId,
      });
      const speed = 255;
      const travelT = Math.max(0.26, len / speed);
      const baseAngle = Math.atan2(ny, nx);
      for (const sp of [-0.18, 0, 0.18]) {
        const a = baseAngle + sp;
        this.snapshot.projectiles.push({
          id: nextId('prj'),
          ownerId: e.id,
          isEnemy: true,
          kind: projKind,
          color: elColor,
          x: e.x + Math.cos(a) * 16,
          y: e.y + Math.sin(a) * 16,
          z: startZ,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          vz: (24 - startZ) / travelT,
          radius: 8,
          damage: e.damage * 1.15,
          isCrit: false,
          life: 1.7,
          maxLife: 1.7,
          pierce: 1,
          hitIds: [],
          dungeonId: e.dungeonId,
        });
      }
      return;
    }

    if (
      e.type === 'slime' ||
      e.type === 'mimic' ||
      e.type === 'wolf' ||
      e.type === 'fenrir' ||
      e.type === 'tiger' ||
      e.type === 'boar' ||
      e.type === 'spider' ||
      e.type === 'scorpion' ||
      e.type === 'goblin' ||
      e.type === 'kobold' ||
      e.type === 'orc' ||
      e.type === 'lizardman' ||
      e.type === 'skeleton' ||
      e.type === 'dark_knight' ||
      e.type === 'golem' ||
      e.type === 'treant'
    ) {
      e.attackCooldown =
        e.type === 'golem' || e.type === 'treant'
          ? 1.65
          : e.type === 'orc' || e.type === 'dark_knight' || e.type === 'mimic'
          ? 1.25
          : e.type === 'wolf' || e.type === 'fenrir' || e.type === 'tiger' || e.type === 'spider'
          ? 0.88
          : 1.05;
      if (len <= e.range + 22) {
        this.damagePlayer(target, e.damage, e);
        if ((e.type === 'spider' || e.type === 'scorpion') && Math.random() < 0.25) {
          this.applyStatus(target, 'poison', 2.2, Math.max(2, e.damage * 0.16), e.id);
        } else if (e.type === 'fenrir' && Math.random() < 0.3) {
          this.applyStatus(target, 'chill', 1.8, 1, e.id);
        }
      }
    } else if (
      e.type === 'archer' ||
      e.type === 'necromancer' ||
      e.type === 'lich' ||
      e.type === 'wraith' ||
      e.type === 'elemental'
    ) {
      e.attackCooldown = e.type === 'lich' ? 1.5 : e.type === 'necromancer' ? 1.7 : 1.42;
      const el = e.spellElement;
      const projKind =
        e.type === 'archer'
          ? 'arrow'
          : e.type === 'elemental'
          ? el === 'fire'
            ? 'fireball'
            : el === 'ice'
            ? 'frost_lance'
            : 'arcane_bolt'
          : 'necrotic';
      const pColor =
        e.type === 'lich'
          ? '#c084fc'
          : e.type === 'wraith'
          ? '#6366f1'
          : e.type === 'elemental'
          ? el === 'fire'
            ? '#f97316'
            : el === 'ice'
            ? '#38bdf8'
            : el === 'lightning'
            ? '#facc15'
            : '#34d399'
          : undefined;
      this.snapshot.projectiles.push({
        id: nextId('prj'),
        ownerId: e.id,
        isEnemy: true,
        kind: projKind,
        color: pColor,
        x: e.x + nx * 14,
        y: e.y + ny * 14,
        z: 24,
        vx: nx * 245,
        vy: ny * 245,
        vz: 0,
        radius: e.type === 'lich' ? 8 : 6,
        damage: e.damage,
        isCrit: false,
        life: 1.5,
        maxLife: 1.5,
        pierce: 1,
        hitIds: [],
        dungeonId: e.dungeonId,
      });
    } else if (e.type === 'raven' || e.type === 'gargoyle' || e.type === 'wasp') {
      e.attackCooldown = e.type === 'raven' || e.type === 'wasp' ? 1.32 : 1.6;
      const startZ = (e.z ?? 64) + 12;
      const speed = e.type === 'raven' || e.type === 'wasp' ? 270 : 250;
      const travelT = Math.max(0.25, len / speed);
      this.snapshot.projectiles.push({
        id: nextId('prj'),
        ownerId: e.id,
        isEnemy: true,
        kind: e.type === 'raven' || e.type === 'wasp' ? 'arrow' : 'necrotic',
        color: e.type === 'wasp' ? '#84cc16' : e.type === 'raven' ? '#a855f7' : '#ef4444',
        x: e.x + nx * 14,
        y: e.y + ny * 14,
        z: startZ,
        vx: nx * speed,
        vy: ny * speed,
        vz: (24 - startZ) / travelT,
        radius: e.type === 'gargoyle' ? 8 : 6,
        damage: e.damage,
        isCrit: false,
        life: 1.6,
        maxLife: 1.6,
        pierce: 1,
        hitIds: [],
        dungeonId: e.dungeonId,
      });
    } else if (e.type === 'wyvern' || e.type === 'dragon') {
      const isDragon = e.type === 'dragon';
      e.attackCooldown = isDragon ? (e.bossPhase === 2 ? 1.15 : 1.55) : 1.48;
      const startZ = (e.z ?? 96) + 14;
      const speed = isDragon ? 265 : 255;
      const travelT = Math.max(0.28, len / speed);
      const baseAngle = Math.atan2(ny, nx);
      const spreads = isDragon
        ? e.bossPhase === 2
          ? [-0.36, -0.18, 0, 0.18, 0.36]
          : [-0.22, 0, 0.22]
        : [-0.14, 0.14];
      for (const sp of spreads) {
        const a = baseAngle + sp;
        this.snapshot.projectiles.push({
          id: nextId('prj'),
          ownerId: e.id,
          isEnemy: true,
          kind: isDragon ? 'boss_orb' : 'fireball',
          color: isDragon ? '#f97316' : '#ef4444',
          x: e.x + Math.cos(a) * 18,
          y: e.y + Math.sin(a) * 18,
          z: startZ,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          vz: (24 - startZ) / travelT,
          radius: isDragon ? 9 : 7,
          damage: e.damage,
          isCrit: false,
          life: 1.85,
          maxLife: 1.85,
          pierce: 1,
          hitIds: [],
          dungeonId: e.dungeonId,
        });
      }
    } else if (e.type === 'warden' || e.type === 'demon_king' || e.type === 'chimera' || e.type === 'demon') {
      const isKing = e.type === 'demon_king';
      const isMajorBoss = isKing || e.type === 'warden' || e.isBoss;
      e.attackCooldown =
        (e.bossPhase ?? 1) >= 3
          ? isKing
            ? 0.78
            : 1.05
          : e.bossPhase === 2
          ? isKing
            ? 0.95
            : 1.15
          : 1.48;
      if (len < 90) {
        this.pushEffect({
          kind: 'boss_slam',
          x: e.x,
          y: e.y,
          radius: isKing ? 130 : isMajorBoss ? 98 : 82,
          color: e.type === 'chimera' ? '#f59e0b' : '#f97316',
          life: 0.45,
          maxLife: 0.45,
          dungeonId: e.dungeonId,
        });
        for (const p of this.snapshot.players) {
          if (
            p.respawnTimer <= 0 &&
            (p.activeDungeonId ?? null) === (e.dungeonId ?? null) &&
            dist(e.x, e.y, p.x, p.y) <= (isKing ? 132 : isMajorBoss ? 98 : 84)
          ) {
            this.damagePlayer(p, e.damage * (isMajorBoss ? 1.25 : 1.1), e);
          }
        }
      } else {
        const baseAngle = Math.atan2(ny, nx);
        const spreads = isKing
          ? (e.bossPhase ?? 1) >= 3
            ? [-0.8, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8]
            : e.bossPhase === 2
            ? [-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6]
            : [-0.4, -0.2, 0, 0.2, 0.4]
          : isMajorBoss
          ? e.bossPhase === 2
            ? [-0.45, -0.22, 0, 0.22, 0.45]
            : [-0.25, 0, 0.25]
          : [-0.18, 0.18];
        for (const sp of spreads) {
          const a = baseAngle + sp;
          this.snapshot.projectiles.push({
            id: nextId('prj'),
            ownerId: e.id,
            isEnemy: true,
            kind: e.type === 'demon' || e.type === 'chimera' ? 'fireball' : 'boss_orb',
            color: e.type === 'chimera' ? '#fb923c' : e.type === 'demon' ? '#ef4444' : undefined,
            x: e.x + Math.cos(a) * 22,
            y: e.y + Math.sin(a) * 22,
            z: isKing ? 44 : 34,
            vx: Math.cos(a) * (isKing ? 235 : 215),
            vy: Math.sin(a) * (isKing ? 235 : 215),
            vz: 0,
            radius: isKing ? 9 : 8,
            damage: e.damage,
            isCrit: false,
            life: 2.0,
            maxLife: 2.0,
            pierce: 1,
            hitIds: [],
            dungeonId: e.dungeonId,
          });
        }
      }
    }
  }

  private updateProjectiles(dt: number) {
    if (this.snapshot.projectiles.length === 0) return;
    const alive: typeof this.snapshot.projectiles = [];
    let enemyMapBuilt = false;

    for (const prj of this.snapshot.projectiles) {
      prj.life -= dt;
      if (prj.life <= 0) continue;

      prj.x += prj.vx * dt;
      prj.y += prj.vy * dt;
      prj.z = (prj.z ?? 26) + (prj.vz ?? 0) * dt;
      const pz = prj.z ?? 26;
      const gH = prj.absZ ? getSimGroundHeightForWorld(prj.x, prj.y, prj.dungeonId) : 0;
      const relZ = pz - gH;

      let consumed = false;
      if (prj.isEnemy) {
        if (!enemyMapBuilt) {
          this.enemyByIdCache.clear();
          for (let ei = 0; ei < this.snapshot.enemies.length; ei++) {
            const en = this.snapshot.enemies[ei];
            this.enemyByIdCache.set(en.id, en);
          }
          enemyMapBuilt = true;
        }
        const attackerEnemy = this.enemyByIdCache.get(prj.ownerId);
        const maxDist = prj.radius + 14;
        const maxDistSq = maxDist * maxDist;
        for (const p of this.snapshot.players) {
          if (
            p.respawnTimer > 0 ||
            (p.activeDungeonId ?? null) !== (prj.dungeonId ?? null) ||
            prj.hitIds.includes(p.id)
          ) {
            continue;
          }
          const dx = prj.x - p.x;
          const dy = prj.y - p.y;
          const xySq = dx * dx + dy * dy;
          if (xySq > maxDistSq) continue;
          const pCenterZ =
            (prj.absZ ? getSimGroundHeightForWorld(p.x, p.y, prj.dungeonId) : 0) +
            (p.z ?? 0) +
            24;
          const dz = (pz - pCenterZ) * 0.65;
          if (xySq + dz * dz <= maxDistSq) {
            prj.hitIds.push(p.id);
            this.damagePlayer(p, prj.damage, attackerEnemy);
            prj.pierce -= 1;
            if (prj.pierce <= 0) {
              consumed = true;
              break;
            }
          }
        }
      } else {
        for (const e of this.snapshot.enemies) {
          if (
            e.hp <= 0 ||
            (e.dungeonId ?? null) !== (prj.dungeonId ?? null) ||
            prj.hitIds.includes(e.id)
          ) {
            continue;
          }
          const hitRad = e.type === 'demon_king' ? 28 : e.isBoss ? 24 : e.isFlying ? 20 : 15;
          const maxDist = prj.radius + hitRad;
          const maxDistSq = maxDist * maxDist;
          const dx = prj.x - e.x;
          const dy = prj.y - e.y;
          const xySq = dx * dx + dy * dy;
          if (xySq > maxDistSq) continue;
          const ez =
            (prj.absZ ? getSimGroundHeightForWorld(e.x, e.y, prj.dungeonId) : 0) +
            this.getEnemyCenterZ(e);
          const dz = pz - ez;
          if (xySq + dz * dz <= maxDistSq) {
            prj.hitIds.push(e.id);
            if (prj.aoeRadius) {
              this.triggerProjectileAoe(prj);
            } else {
              const outcome = this.damageEnemy(
                e,
                prj.damage,
                prj.isCrit,
                prj.ownerId,
                prj.vx * 0.02,
                prj.vy * 0.02,
                prj.skillId,
                prj.element
              );
              if (outcome === 'immune' || outcome === 'absorb') {
                prj.pierce = 0;
                consumed = true;
                break;
              }
              if (prj.statusApply) {
                this.applyStatus(e, prj.statusApply.id, prj.statusApply.duration, prj.statusApply.potency, prj.ownerId);
              }
            }
            prj.pierce -= 1;
            if (prj.pierce <= 0) {
              consumed = true;
              break;
            }
          }
        }
      }
      if (consumed) continue;

      if (relZ < 2) {
        if (prj.aoeRadius) {
          prj.z = gH + 8;
          this.triggerProjectileAoe(prj);
        }
        continue;
      }

      if (
        prj.kind !== 'excalibur_wave' &&
        relZ < 42 &&
        this.isSolidAtWorld(prj.x, prj.y, 4, prj.dungeonId)
      ) {
        if (prj.aoeRadius) {
          this.triggerProjectileAoe(prj);
        }
        continue;
      }

      alive.push(prj);
    }

    this.snapshot.projectiles = alive;
  }

  private triggerProjectileAoe(prj: GameSnapshot['projectiles'][number]) {
    const rad = prj.aoeRadius ?? 70;
    const radSq = rad * rad;
    const pz = prj.z ?? 26;
    this.pushEffect({
      kind: 'nova',
      skillKind: prj.skillKind ?? 'fireball',
      x: prj.x,
      y: prj.y,
      z: pz,
      absZ: prj.absZ,
      radius: rad,
      color: prj.color || '#f97316',
      life: 0.65,
      maxLife: 0.65,
      dungeonId: prj.dungeonId,
    });
    for (const e of this.snapshot.enemies) {
      if (e.hp <= 0 || (e.dungeonId ?? null) !== (prj.dungeonId ?? null)) continue;
      const dx = prj.x - e.x;
      const dy = prj.y - e.y;
      const xySq = dx * dx + dy * dy;
      if (xySq > radSq) continue;
      const ez =
        (prj.absZ ? getSimGroundHeightForWorld(e.x, e.y, prj.dungeonId) : 0) +
        this.getEnemyCenterZ(e);
      const dz = (pz - ez) * 0.7;
      if (xySq + dz * dz <= radSq) {
        this.damageEnemy(e, prj.damage, prj.isCrit, prj.ownerId, 0, 0, prj.skillId, prj.element);
        if (prj.statusApply) {
          this.applyStatus(e, prj.statusApply.id, prj.statusApply.duration, prj.statusApply.potency, prj.ownerId);
        }
      }
    }
  }
}

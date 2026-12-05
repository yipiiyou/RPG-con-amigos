export type HeroClassId = 'knight' | 'vanguard' | 'mage' | 'healer';

export type GameMode = 'solo' | 'local' | 'online';

export type StatusEffectId =
  | 'burn'
  | 'poison'
  | 'stun'
  | 'chill'
  | 'shield'
  | 'haste'
  | 'regen'
  | 'taunt'
  | 'fortify'
  | 'vulnerable';

export type SkillElement =
  | 'physical'
  | 'fire'
  | 'water'
  | 'ice'
  | 'lightning'
  | 'wind'
  | 'earth'
  | 'holy'
  | 'poison'
  | 'shadow'
  | 'arcane';

export interface StatusEffect {
  id: StatusEffectId;
  remaining: number;
  potency: number;
  sourceId: string;
}

export interface Attributes {
  str: number;
  agi: number;
  int: number;
  vit: number;
}

export type StatUpgradeKey = 'hp' | 'mp' | 'energy' | 'str' | 'agi' | 'int' | 'vit';

export type ItemRarity = 'common' | 'magic' | 'rare' | 'epic' | 'legendary' | 'relic';
export type ItemSlot =
  | 'weapon'
  | 'shield'
  | 'helmet'
  | 'shoulders'
  | 'armor'
  | 'gloves'
  | 'belt'
  | 'pants'
  | 'boots'
  | 'ring'
  | 'ring2'
  | 'amulet';

export type EnchantmentAffixId =
  | 'colossus'
  | 'fury'
  | 'arcane'
  | 'swift'
  | 'vampiric'
  | 'thorns'
  | 'deadly'
  | 'eternal';

export interface ItemEnchantment {
  id: EnchantmentAffixId;
  label: string;
  bonusStr?: number;
  bonusAgi?: number;
  bonusInt?: number;
  bonusVit?: number;
  bonusPower?: number;
  bonusArmor?: number;
  bonusHp?: number;
  bonusMp?: number;
  critPct?: number;
  lifeStealPct?: number;
  speedBonus?: number;
}

export interface Item {
  id: string;
  name: string;
  slot: ItemSlot;
  rarity: ItemRarity;
  level: number;
  requiredLevel?: number;
  classRestriction?: HeroClassId | 'all';
  enchantLevel?: number;
  enchantments?: ItemEnchantment[];
  stats: Partial<Attributes>;
  powerBonus: number;
  armorBonus: number;
  description: string;
  spaceCost?: number;
  gridSize?: string;
  itemKind?: 'equipment' | 'potion';
  potionKind?: PotionKind;
  quantity?: number;
  gridX?: number;
  gridY?: number;
  gridW?: number;
  gridH?: number;
  durability?: number;
  maxDurability?: number;
  isHeavyShield?: boolean;
}

export type SkillTier = 1 | 2 | 3 | 4;

export interface SkillRequirements {
  minLevel: number;
  minMaxHp: number;
  minMaxMp: number;
  minMaxEnergy: number;
}

export type SkillEffectKind =
  | 'slash'
  | 'shield'
  | 'dash_strike'
  | 'slam'
  | 'whirl'
  | 'wave'
  | 'bolt'
  | 'lance'
  | 'fireball'
  | 'chain'
  | 'gravity'
  | 'meteor'
  | 'heal'
  | 'team_shield'
  | 'purify'
  | 'sanctuary'
  | 'revive_nova'
  | 'beam_fire'
  | 'beam_ice'
  | 'beam_arcane'
  | 'channel_heal'
  | 'channel_whirl'
  | 'channel_aegis';

export interface SkillEffectProfile {
  kind: SkillEffectKind;
  powerMult: number;
  range: number;
  radius: number;
  color: string;
  element?: SkillElement;
  curesStatuses?: boolean;
  statusId?: StatusEffectId;
  statusDuration?: number;
  tauntDuration?: number;
  pullRadius?: number;
  armorScale?: number;
  isChanneled?: boolean;
  manaPerSec?: number;
  tickRate?: number;
}

export interface SkillDefinition {
  id: string;
  classId: HeroClassId;
  name: string;
  tier: SkillTier;
  tierLabel: string;
  manaCost: number;
  energyCost: number;
  cooldown: number;
  requirements: SkillRequirements;
  description: string;
  isStarter?: boolean;
  effectProfile: SkillEffectProfile;
  /**
   * 11 coherent Spanish incantations indexed by mastery level 0..10.
   * Level 0 is longest (especially for high tiers), Level 10 is up to 10x shorter while preserving meaning.
   */
  incantations: string[];
}

export interface BasicAttackMeta {
  name: string;
  energyCost: number;
  cooldown: number;
  powerScale: number;
  range: number;
  description: string;
}

export interface ClassDefinition {
  id: HeroClassId;
  name: string;
  role: string;
  description: string;
  baseAttributes: Attributes;
  baseHp: number;
  baseMp: number;
  mpRegen: number;
  baseEnergy: number;
  energyRegen: number;
  baseSpeed: number;
  primaryColor: string;
  accentColor: string;
  basicAttack: BasicAttackMeta;
}

export type CastPhase = 'reciting' | 'ready';

export interface PendingCastState {
  skillId: string;
  phase: CastPhase;
  elapsed: number;
  maxReadyTime: number;
  manaDrainPerSec?: number;
  castTarget?: 'hand' | 'weapon';
  element?: SkillElement;
}

export interface ActiveChannelState {
  skillId: string;
  elapsed: number;
  tickAcc: number;
  manaPerSec: number;
  targetX: number;
  targetY: number;
  targetZ: number;
}

export type QuickbarSlotEntry =
  | { kind: 'skill'; skillId: string }
  | { kind: 'potion'; potionKind: PotionKind };

export interface PlayerEntity {
  id: string;
  slotIndex: number;
  name: string;
  classId: HeroClassId;
  x: number;
  y: number;
  z?: number;
  vx: number;
  vy: number;
  vz?: number;
  facingX: number;
  facingY: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  mpRegenDelay?: number;
  energy: number;
  maxEnergy: number;
  shield: number;
  level: number;
  xp: number;
  xpToNext: number;
  statPoints: number;
  masteryPoints: number;
  bonusHpPoints: number;
  bonusMpPoints: number;
  bonusEnergyPoints: number;
  skillMastery: Record<string, number>;
  skillMasteryXp: Record<string, number>;
  learnedSkills: string[];
  quickbar: (QuickbarSlotEntry | null)[];
  pendingCast: PendingCastState | null;
  activeChannel: ActiveChannelState | null;
  gold: number;
  etherCoins: number;
  kills: number;
  deaths: number;
  respawnTimer: number;
  attributes: Attributes;
  equipment: {
    weapon: Item | null;
    shield: Item | null;
    helmet: Item | null;
    shoulders: Item | null;
    armor: Item | null;
    gloves: Item | null;
    belt: Item | null;
    pants: Item | null;
    boots: Item | null;
    ring: Item | null;
    ring2: Item | null;
    amulet: Item | null;
  };
  isBlocking?: boolean;
  inventory: Item[];
  hpPotions: number;
  mpPotions: number;
  energyPotions: number;
  materials: Record<string, number>;
  registeredGuilds: string[];
  discoveredWaystones: string[];
  activeQuests: QuestProgress[];
  completedQuestIds: string[];
  skillCooldowns: Record<string, number>;
  basicCooldown: number;
  basicComboStep?: number;
  jumpCooldown: number;
  potionCooldown: number;
  statuses: StatusEffect[];
  hitFlash: number;
  animTimer: number;
  invulnTimer: number;
  lastSafeCityId: string;
  activeDungeonId?: string | null;
  returnX?: number;
  returnY?: number;
  escapeScrolls: number;
  unlockedRegions?: string[];
}

export type PotionKind = 'hp' | 'mp' | 'energy' | 'escape';

export type HerbKind = 'herb_medicinal' | 'herb_mana' | 'herb_vigor';

export type CraftingMaterialId =
  | 'herb_medicinal'
  | 'herb_mana'
  | 'herb_vigor'
  | 'wolf_fang'
  | 'wolf_pelt'
  | 'goblin_claw'
  | 'cursed_bone'
  | 'golem_core'
  | 'necromancer_dust'
  | 'warden_horn'
  | 'demon_heart'
  | 'raven_feather'
  | 'gargoyle_shard'
  | 'dragon_scale';

export interface CraftingMaterialMeta {
  id: CraftingMaterialId;
  name: string;
  category: 'herb' | 'monster';
  sourceLabel: string;
  color: string;
  description: string;
}

export interface CraftingRecipe {
  id: string;
  name: string;
  category: 'alchemy' | 'forge';
  description: string;
  goldCost: number;
  minForgeLevel?: number;
  ingredients: { materialId: CraftingMaterialId; count: number }[];
  rewardPotions?: Partial<Record<PotionKind, number>>;
  rewardEquipment?: {
    slot: ItemSlot;
    rarity: ItemRarity;
    baseLevel: number;
    customName: string;
    classRestriction?: HeroClassId | 'all';
  };
}

export interface WorldHerb {
  id: string;
  kind: HerbKind;
  x: number;
  y: number;
}

export type EnemyType =
  | 'slime'
  | 'mimic'
  | 'wolf'
  | 'fenrir'
  | 'tiger'
  | 'boar'
  | 'spider'
  | 'scorpion'
  | 'wasp'
  | 'goblin'
  | 'kobold'
  | 'orc'
  | 'lizardman'
  | 'archer'
  | 'skeleton'
  | 'lich'
  | 'dark_knight'
  | 'wraith'
  | 'necromancer'
  | 'golem'
  | 'elemental'
  | 'treant'
  | 'raven'
  | 'gargoyle'
  | 'wyvern'
  | 'dragon'
  | 'chimera'
  | 'demon'
  | 'warden'
  | 'demon_king';

export interface EnemyEntity {
  id: string;
  spawnIndex: number;
  type: EnemyType;
  name: string;
  isBoss: boolean;
  isFlying?: boolean;
  isNamedElite?: boolean;
  eliteTitle?: string;
  spellElement?: 'fire' | 'ice' | 'lightning' | 'shadow' | 'wind';
  x: number;
  y: number;
  z?: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  range: number;
  level: number;
  aiState: 'idle' | 'chase' | 'windup' | 'recover';
  aiTimer: number;
  attackCooldown: number;
  targetPlayerId: string | null;
  spawnX: number;
  spawnY: number;
  statuses: StatusEffect[];
  hitFlash: number;
  animTimer: number;
  bossPhase: number;
  dungeonId?: string;
  immuneElements?: SkillElement[];
  immuneStatuses?: StatusEffectId[];
  resistances?: Partial<Record<SkillElement, number>>;
  isSummoned?: boolean;
  summonCooldown?: number;
}

export type ProjectileKind =
  | 'arcane_bolt'
  | 'frost_lance'
  | 'fireball'
  | 'radiant_bolt'
  | 'excalibur_wave'
  | 'arrow'
  | 'necrotic'
  | 'boss_orb';

export interface Projectile {
  id: string;
  ownerId: string;
  isEnemy: boolean;
  kind: ProjectileKind;
  skillId?: string;
  skillKind?: SkillEffectKind;
  element?: SkillElement;
  color?: string;
  x: number;
  y: number;
  z?: number;
  vx: number;
  vy: number;
  vz?: number;
  absZ?: boolean;
  radius: number;
  damage: number;
  isCrit: boolean;
  life: number;
  maxLife: number;
  pierce: number;
  hitIds: string[];
  aoeRadius?: number;
  statusApply?: {
    id: StatusEffectId;
    duration: number;
    potency: number;
  };
  dungeonId?: string;
}

export interface GroundZone {
  id: string;
  ownerId: string;
  skillId?: string;
  kind: 'gravity_well' | 'sanctuary_circle';
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  power: number;
  dungeonId?: string;
}

export interface VisualEffect {
  id: string;
  kind:
    | 'slash'
    | 'nova'
    | 'heal'
    | 'shield'
    | 'boss_slam'
    | 'lightning'
    | 'beam'
    | 'meteor_impact'
    | 'block'
    | 'shield_break'
    | 'weapon_break'
    | 'resist'
    | 'absorb'
    | 'weak_crit'
    | 'chant_text'
    | 'hit_text'
    | 'level_up'
    | 'region_unlock'
    | 'border_warning';
  skillId?: string;
  skillKind?: SkillEffectKind;
  pullRadius?: number;
  x: number;
  y: number;
  z?: number;
  absZ?: boolean;
  x2?: number;
  y2?: number;
  z2?: number;
  radius?: number;
  angle?: number;
  comboStep?: number;
  text?: string;
  color?: string;
  crit?: boolean;
  life: number;
  maxLife: number;
  dungeonId?: string;
}

export interface GroundLoot {
  id: string;
  x: number;
  y: number;
  item?: Item;
  gold?: number;
  etherCoins?: number;
  potionKind?: PotionKind;
  materialId?: CraftingMaterialId;
  materialCount?: number;
  skillBookId?: string;
  life: number;
  dungeonId?: string;
}

export interface DeathBag {
  id: string;
  ownerId: string;
  ownerName: string;
  x: number;
  y: number;
  items: Item[];
  equipment: {
    weapon: Item | null;
    shield: Item | null;
    helmet: Item | null;
    shoulders?: Item | null;
    armor: Item | null;
    gloves?: Item | null;
    belt?: Item | null;
    pants?: Item | null;
    boots: Item | null;
    ring: Item | null;
    ring2?: Item | null;
    amulet: Item | null;
  };
  hpPotions: number;
  mpPotions: number;
  energyPotions: number;
  escapeScrolls?: number;
  materials: Record<string, number>;
  gold: number;
  createdAt: number;
  dungeonId?: string;
}

export interface PlayerInput {
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  aimZ?: number;
  aimDirX?: number;
  aimDirY?: number;
  aimDirZ?: number;
  aimTargetX?: number;
  aimTargetY?: number;
  aimTargetZ?: number;
  basic: boolean;
  castSkillId: string | null;
  jump: boolean;
  potionHp: boolean;
  potionMp: boolean;
  potionEnergy: boolean;
  potionSmart?: boolean;
  interact: boolean;
  blocking?: boolean;
}

export interface WorldMapData {
  width: number;
  height: number;
  tileSize: number;
  tiles: Uint8Array;
}

export interface WaystoneInfo {
  id: string;
  name: string;
  tx: number;
  ty: number;
  levelRange: string;
}

export interface SafeCityInfo {
  id: string;
  name: string;
  region: string;
  levelRange: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  centerTx: number;
  centerTy: number;
  waystoneId: string;
  shrineTx: number;
  shrineTy: number;
  innName: string;
  accentColor: string;
}

export interface WorldBuilding {
  id: string;
  name: string;
  kind: 'inn' | 'market' | 'guild' | 'sanctum' | 'guild_hall';
  tx: number;
  ty: number;
  w: number;
  h: number;
  roofColor: string;
  roofTrim: string;
  wallColor: string;
  doorTx: number;
  doorTy: number;
  doorSide: 'north' | 'south';
}

export interface QuestProgress {
  questId: string;
  progress: number;
  target: number;
  completed: boolean;
}

export interface QuestDefinition {
  id: string;
  npcId: string;
  name: string;
  description: string;
  minLevel: number;
  kind?: 'kill' | 'gather';
  targetEnemyType: EnemyType | 'any';
  targetMaterialId?: CraftingMaterialId;
  targetMinLevel: number;
  targetCount: number;
  rewardXp: number;
  rewardGold: number;
  rewardEther: number;
  rewardSkillByClass: Record<HeroClassId, string>;
}

export type DungeonZoneId = 'meadows' | 'forest' | 'ashen' | 'ruins' | 'tundra' | 'crimson';

export interface DungeonInstance {
  id: string;
  name: string;
  zoneId: DungeonZoneId;
  zoneName: string;
  tx: number;
  ty: number;
  seed: number;
  level: number;
  floor: number;
  maxFloors: number;
  remainingMobs: number;
  totalMobs: number;
  bossAlive: boolean;
  portalOpen?: boolean;
  entranceTx?: number;
  entranceTy?: number;
  nextPortalTx?: number;
  nextPortalTy?: number;
  bossChestTx?: number;
  bossChestTy?: number;
  bossChestUnlocked?: boolean;
  bossChestOpened?: boolean;
  color: string;
}

export type NpcRole =
  | 'knight_master'
  | 'vanguard_master'
  | 'mage_master'
  | 'healer_master'
  | 'exchange_broker'
  | 'guild_scout'
  | 'guild_registrar'
  | 'chronicle_sage'
  | 'innkeeper'
  | 'armorer'
  | 'villager'
  | 'guard';

export interface NpcDefinition {
  id: string;
  name: string;
  title: string;
  role: NpcRole;
  tx: number;
  ty: number;
  spriteKey: string;
  greeting: string;
  questIds: string[];
  shopClassFilter?: HeroClassId | 'all';
  shopTierFilter: SkillTier[];
  canExchangeCurrency?: boolean;
  canRest?: boolean;
  sellsGear?: boolean;
  cityId?: string;
  buildingId?: string;
  ambientLines?: string[];
  clothColor?: number;
}

export interface GameSnapshot {
  tick: number;
  time: number;
  mode: GameMode;
  demonKingDefeated: boolean;
  players: PlayerEntity[];
  enemies: EnemyEntity[];
  projectiles: Projectile[];
  zones: GroundZone[];
  groundLoot: GroundLoot[];
  deathBags: DeathBag[];
  effects: VisualEffect[];
  dungeons: DungeonInstance[];
  herbs: WorldHerb[];
  openedChests: string[];
  brokenCrates: string[];
  shrineCooldowns: Record<string, number>;
}

export interface ChatMessage {
  id: string;
  sender: string;
  text: string;
  timestamp: number;
  system?: boolean;
}

export interface RoomSummary {
  code: string;
  name: string;
  playerCount: number;
  maxPlayers: number;
  topLevel: number;
}

export type SaveSlotId = 'autosave' | 'slot_1' | 'slot_2' | 'slot_3';

export interface SavedWorldState {
  time: number;
  demonKingDefeated: boolean;
  openedChests: string[];
  brokenCrates: string[];
}

export interface SavedGameRecord {
  slotId: SaveSlotId;
  title: string;
  mode: GameMode;
  heroName: string;
  classId: HeroClassId;
  level: number;
  zoneName: string;
  gold: number;
  etherCoins: number;
  playTimeSec: number;
  players: PlayerEntity[];
  worldState: SavedWorldState;
  updatedAtMs: number;
  source?: 'cloud' | 'local' | 'both';
}

export interface RtcSignalPayload {
  sdp?: {
    type: string;
    sdp?: string;
  };
  candidate?: {
    candidate?: string;
    sdpMid?: string | null;
    sdpMLineIndex?: number | null;
    usernameFragment?: string | null;
  };
}

export interface VoicePeerInfo {
  playerId: string;
  playerName: string;
  classId: HeroClassId;
  muted: boolean;
  deafened: boolean;
}

export type ClientWsMessage =
  | { type: 'room:list' }
  | {
      type: 'room:create';
      roomName: string;
      playerName: string;
      classId: HeroClassId;
      maxPlayers: number;
      savedHero?: PlayerEntity;
      sessionToken?: string;
    }
  | {
      type: 'room:join';
      code: string;
      playerName: string;
      classId: HeroClassId;
      savedHero?: PlayerEntity;
      sessionToken?: string;
    }
  | {
      type: 'room:rejoin';
      code: string;
      sessionToken: string;
      playerName: string;
      classId: HeroClassId;
      savedHero?: PlayerEntity;
    }
  | { type: 'room:leave' }
  | { type: 'player:input'; input: PlayerInput }
  | { type: 'player:upgrade_stat'; stat: StatUpgradeKey }
  | { type: 'player:upgrade_mastery'; skillId: string }
  | { type: 'player:select_skill'; skillId: string }
  | { type: 'player:cancel_cast' }
  | { type: 'player:stop_channel' }
  | { type: 'player:complete_incantation'; skillId: string }
  | { type: 'player:launch_spell'; skillId: string; targetX: number; targetY: number; targetZ?: number }
  | { type: 'player:teleport_waystone'; waystoneId: string }
  | { type: 'player:buy_shop'; kind: 'hp_potion' | 'mp_potion' | 'energy_potion' | 'escape_potion' | 'weapon' | 'armor' | 'ring' }
  | { type: 'player:use_potion'; kind: PotionKind }
  | { type: 'player:set_quickbar_slot'; slotIndex: number; entry: QuickbarSlotEntry | null }
  | { type: 'player:rest' }
  | { type: 'player:equip_inventory'; itemId: string; targetSlot?: ItemSlot }
  | { type: 'player:move_inventory_item'; itemId: string; targetX: number; targetY: number }
  | { type: 'player:unequip_slot'; slot: ItemSlot; targetX?: number; targetY?: number }
  | { type: 'player:use_inventory_potion'; itemId: string }
  | { type: 'player:sell_inventory'; itemId: string }
  | { type: 'player:drop_inventory'; itemId: string }
  | { type: 'player:enchant_equipped'; slot: ItemSlot }
  | { type: 'player:repair_item'; npcId: string; itemId?: string; slot?: ItemSlot }
  | { type: 'player:repair_all'; npcId: string }
  | { type: 'player:buy_npc_item'; npcId: string; itemIndex: number }
  | { type: 'player:register_guild'; npcId: string }
  | { type: 'player:craft_recipe'; npcId: string; recipeId: string }
  | { type: 'player:npc_accept_quest'; npcId: string; questId: string }
  | { type: 'player:npc_complete_quest'; npcId: string; questId: string }
  | { type: 'player:npc_buy_skill'; npcId: string; skillId: string }
  | { type: 'player:exchange_currency'; direction: 'gold_to_ether' | 'ether_to_gold'; amount: number }
  | { type: 'player:trade_player'; targetPlayerId: string; etherCoins: number }
  | { type: 'room:reset_world' }
  | { type: 'chat:send'; text: string }
  | { type: 'rtc:signal'; targetPlayerId: string; signal: RtcSignalPayload }
  | { type: 'rtc:voice_state'; muted: boolean; deafened: boolean }
  | { type: 'ping'; ts: number };

export type ServerWsMessage =
  | { type: 'room:list_result'; rooms: RoomSummary[] }
  | {
      type: 'room:joined';
      code: string;
      roomName: string;
      playerId: string;
      snapshot: GameSnapshot;
      chat: ChatMessage[];
      rejoined?: boolean;
      sessionToken?: string;
    }
  | { type: 'room:error'; message: string }
  | { type: 'room:expired'; code: string; message: string }
  | {
      type: 'state:snapshot';
      snapshot: GameSnapshot;
      chestsOmitted?: boolean;
      selfStaticOmitted?: boolean;
    }
  | { type: 'chat:message'; message: ChatMessage }
  | { type: 'rtc:peers'; peers: VoicePeerInfo[] }
  | { type: 'rtc:signal'; fromPlayerId: string; signal: RtcSignalPayload }
  | { type: 'pong'; ts: number };

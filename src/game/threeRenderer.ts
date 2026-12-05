import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CRAFTING_MATERIALS, POTION_META, RARITY_COLORS } from '../shared/classes.ts';
import { WORLD_NPCS, auditSafeCitiesGuildAndBlacksmith, getQuestById } from '../shared/npcs.ts';
import { getSkillById, getSkillCastAnchor } from '../shared/skills.ts';
import type {
  DungeonInstance,
  EnemyEntity,
  GameSnapshot,
  GroundZone,
  HerbKind,
  PlayerEntity,
  Projectile,
  SkillEffectKind,
  VisualEffect,
  WorldBuilding,
  WorldMapData,
} from '../shared/types.ts';
import {
  DEMON_KING_CITADEL_BOUNDS,
  MAP_HEIGHT,
  MAP_WIDTH,
  MIRROR_LAKE_LOWER,
  MIRROR_LAKE_UPPER,
  OCEAN_WATER_Y,
  SAFE_CITIES,
  TILE_BRIDGE,
  TILE_CHEST,
  TILE_FROST,
  TILE_GRASS,
  TILE_LAVA,
  TILE_MOUNTAIN,
  TILE_PATH,
  TILE_RUIN,
  TILE_SHOP,
  TILE_SHRINE,
  TILE_SIZE,
  TILE_TREE,
  TILE_VOLCANIC,
  TILE_WALL,
  TILE_WATER,
  TILE_WAYSTONE,
  TUNDRA_FROZEN_LAKES,
  VOLCANO_CRATERS,
  WORLD_BUILDINGS,
  WORLD_WAYSTONES,
  createWorldMap,
  generateDungeonLayout,
  getDetailedBiomeAt,
  getGroundHeightAtWorld,
  getSafeCityAt,
  getTerrainElevationAtTile,
  getTerrainHeight,
  getTileDecor,
  getZoneBiomeGround,
  sampleTerrainHeightAndLinearRgb,
} from '../shared/worldMap.ts';
import {
  type ArticulatedActorRig,
  type BorderGateRig,
  type BossChestRig,
  type FirstPersonViewModelRig,
  SIM_TILE_WORLD_UNITS,
  SIM_TO_3D,
  applyHeroEquipmentSockets,
  buildBorderGateMesh,
  buildBossChestMesh,
  buildBuildingMesh,
  buildChestMesh,
  buildDeathBackpackMesh,
  buildDungeonPortalMesh,
  buildDungeonTorchMesh,
  buildEnemyRig,
  buildFirstPersonViewModelRig,
  buildHerbMesh,
  createStylizedHero,
  buildLampMesh,
  buildNpcRig,
  buildOverWaterShrineMesh,
  buildShopStallMesh,
  buildShrineMesh,
  buildSignpostMesh,
  buildWaterfallMesh,
  buildWaystoneMesh,
  buildWindmillMesh,
  disposeGroupMaterials,
  disposeWorldCaches,
  getArmorVisualKey,
  getBootsVisualKey,
  getCachedGeometry,
  getCachedMaterial,
  getHelmetVisualKey,
  getShieldVisualKey,
  getWeaponVisualKey,
  updateHandMagicCircleRig,
} from './threeModels.ts';
import type { FogOfWarManager } from './fogOfWar.ts';
import {
  WORLD_BORDER_GATES,
  WORLD_SIGNPOSTS,
  type RecommendedDestination,
  type WorldBorderGate,
  type WorldSignpost,
  isRegionUnlockedForPlayer,
} from '../shared/progression.ts';
import {
  createFrostParticleTexture,
  createNameHpBarTexture,
  createSkyDomeTexture,
  createSoftParticleTexture,
  createSparkParticleTexture,
  createTextBadgeTexture,
  disposeAllCachedTextures,
  getAtlasPixelTexture,
  getBarkPbrTextures,
  getPixelLeavesTexture,
  getTerrainPbrTextures,
  setProceduralTextureMaxSize,
  setTextureMaxAnisotropy,
  updateOrCreateNameHpBarTexture,
} from './threeTextures.ts';
import {
  VfxPoolManager,
  getSkillSigilElement,
  getSkillSigilPlacement,
  updateCastSigilGroup,
  updateContinuousBeamRig,
  updateGroundZoneVfx,
  updateProjectileVfx,
  updateSkillEffectVfx,
  buildSkillEffectVfx,
  disposeVfxGroup,
} from './threeSkillVfx.ts';
import {
  COMBAT_ELEMENT_PALETTES,
  CombatVfxManager,
  type SkillVfxArchetype,
  classifySkillVFX,
  updateArcSlashRibbonMesh,
} from './combatVFX.ts';
import {
  type GraphicsEngineParams,
  type GraphicsSettings,
  deriveGraphicsEngineParams,
  loadGraphicsSettings,
} from './graphicsSettings.ts';
import type { NpcDefinition } from '../shared/types.ts';

// Reusable scratch math objects (Zero GC inside render loop)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _skyTint = new THREE.Color();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hitPoint = new THREE.Vector3();
const _toTarget = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _enemyCenter = new THREE.Vector3();
const _heroCenter3 = new THREE.Vector3();
const _tmpV3 = new THREE.Vector3();
const _beamStartVec = new THREE.Vector3();
const _beamEndVec = new THREE.Vector3();
const _terrainRgb: [number, number, number] = [0, 0, 0];

const WINDOW_RADIUS = 38; // Dungeon prop window around player
const MAX_TILE_INSTANCES = 9200;
const MAX_VEG_INSTANCES = 22000;
const CHUNK_TILES = 80; // 80 tiles * 2.0 = 160x160 3D units per sector
const CHUNK_GRID_W = Math.ceil(MAP_WIDTH / CHUNK_TILES);
const CHUNK_GRID_H = Math.ceil(MAP_HEIGHT / CHUNK_TILES);
const CHUNK_VISIBLE_RADIUS = 2; // Keep sectors within 2 chunks visible, hide > 2
const EYE_HEIGHT = 1.65;
const TERRAIN_NEAR_SEGS = 84;
const TERRAIN_NEAR_SIZE = 156;
const TERRAIN_FAR_SEGS = 48;
const TERRAIN_FAR_SIZE = 440;
const POINT_LIGHT_POOL_SIZE = 4;

export type CameraViewMode = 'first' | 'third';

export interface CrosshairTargetInfo {
  kind: 'enemy' | 'npc' | 'death_bag' | 'herb' | 'ground_loot';
  id: string;
  label: string;
  hp?: number;
  maxHp?: number;
  isBoss?: boolean;
  distanceTiles: number;
}

interface PlayerEntry {
  rig: ArticulatedActorRig;
  worldSigil: THREE.Group | null;
  hpSprite: THREE.Sprite;
  lastHpKey: string;
  slotTag: string;
  prevBasicCd: number;
  prevPotionCd: number;
  prevSkillCdSum: number;
  prevCastPhase: 'none' | 'reciting' | 'ready';
  lastPendingSkillId: string | null;
  castSkillKind: SkillEffectKind | null;
  castSkillColor: string | null;
  prevLevel: number;
  prevLootCue: number;
  prevHp: number;
  attackTimer: number;
  attackCombo: number;
  castReleaseTimer: number;
  incantCompleteTimer: number;
  potionTimer: number;
  levelTimer: number;
  interactTimer: number;
  hurtTimer: number;
  yawCurrent: number;
  walkBlend: number;
  handSigilFade: number;
  castArchetype: SkillVfxArchetype;
  castElementHex: number;
  castSecondaryHex: number;
  lastSimX: number;
  lastSimY: number;
  renderX: number;
  renderY: number;
  renderZ: number;
  pendingSkillVfxTrigger: boolean;
  auraEmitAcc: number;
}

interface EnemyEntry {
  rig: ArticulatedActorRig;
  hpSprite: THREE.Sprite;
  lastHpKey: string;
  slotTag: string;
  prevAiState: EnemyEntity['aiState'];
  prevHp: number;
  strikeTimer: number;
  hurtTimer: number;
  recoilX: number;
  recoilZ: number;
  seed: number;
  yawCurrent: number;
  walkBlend: number;
  lastSimX: number;
  lastSimY: number;
  renderX: number;
  renderY: number;
  renderZ: number;
  particleAcc: number;
}

interface GpuParticlePool {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  maxCount: number;
  cursor: number;
  pos: Float32Array;
  vel: Float32Array;
  col: Float32Array;
  size: Float32Array;
  age: Float32Array;
  life: Float32Array;
  posAttr: THREE.BufferAttribute;
  colAttr: THREE.BufferAttribute;
  sizeAttr: THREE.BufferAttribute;
  ageAttr: THREE.BufferAttribute;
  lifeAttr: THREE.BufferAttribute;
  staticDirty: boolean;
  aliveCount: number;
}

interface ShockwaveSlot {
  mesh: THREE.Mesh;
  active: boolean;
  age: number;
  maxAge: number;
  maxRadius: number;
}

interface NpcEntry {
  rig: ArticulatedActorRig;
  nameSprite: THREE.Sprite;
  guildIconSprite: THREE.Sprite | null;
  floatingBook: THREE.Object3D | null;
  tx: number;
  ty: number;
  lastGroundY: number;
  cachedBadge: '!' | '?' | null;
  greetTimer: number;
  wasNear: boolean;
  yawCurrent: number;
}

interface LootEntry {
  group: THREE.Group;
  sprite: THREE.Sprite;
  ring?: THREE.Mesh;
  label?: THREE.Sprite;
  renderX: number;
  renderY: number;
  renderZ: number;
  lastSimX: number;
  lastSimY: number;
}

interface EffectEntry {
  obj: THREE.Object3D;
  kind: VisualEffect['kind'];
  worldAnchored?: boolean;
}

interface ChunkStaticBucket {
  buildings: WorldBuilding[];
  waystones: Array<(typeof WORLD_WAYSTONES)[number]>;
  signposts: WorldSignpost[];
  borderGates: WorldBorderGate[];
  shrines: Array<{ key: string; tx: number; ty: number }>;
  chests: Array<{ key: string; tx: number; ty: number }>;
  lamps: Array<{ tx: number; ty: number }>;
  windmills: Array<{ tx: number; ty: number; rotY: number }>;
}

interface WorldChunkEntry {
  key: string;
  cx: number;
  cy: number;
  group: THREE.Group;
  vegMeshes: THREE.InstancedMesh[];
  waystones: THREE.Group[];
  signposts: THREE.Group[];
  borderGates: BorderGateRig[];
  shrines: Array<{ key: string; crystal: THREE.Mesh }>;
  chests: Array<{ key: string; closed: THREE.Group; open: THREE.Group }>;
  windmillBlades: THREE.Object3D[];
  lights: Array<{
    wx: number;
    wy: number;
    wz: number;
    color: number;
    intensity: number;
    distance: number;
  }>;
}

export class ThreePixelWorldRenderer {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;

  private container: HTMLElement;
  private pmremEnv: THREE.WebGLRenderTarget;
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  // L4D2 Flashlight attached to First-Person Camera
  private flashlight: THREE.SpotLight;
  private flashlightTarget: THREE.Object3D;
  public flashlightEnabled = true;

  // First-Person ViewModel Rig attached to Camera
  private fpRig: FirstPersonViewModelRig | null = null;
  private headBobPhase = 0;
  private headBobAmount = 0;

  // Camera perspective & state (YXZ order: yaw=0 looks North -Z)
  public yaw = 0;
  public pitch = -0.04;
  private viewMode: CameraViewMode = 'first';
  private camFocusX = 0;
  private camFocusZ = 0;
  private focusInitialized = false;

  // Map & Terrain instancing + Instanced Dungeon Switching
  private overworldMap: WorldMapData;
  private map: WorldMapData;
  private activeDungeonId: string | null = null;
  private activeDungeonKey: string | null = null;
  private activeDungeonBiome: 'grass' | 'ruin' | 'frost' | 'volcanic' | null = null;
  private activeDungeonPortalPos: { tx: number; ty: number; color: string; open: boolean } | null = null;
  private lastCamTx = -9999;
  private lastCamTy = -9999;

  private tileLayers: Record<string, THREE.InstancedMesh> = {};
  private waterInst?: THREE.InstancedMesh;
  private lavaInst?: THREE.InstancedMesh;
  private sharedLavaMat?: THREE.MeshStandardMaterial;

  // Chunked progressive overworld streaming & cached instancing
  private overworldPropsGroup!: THREE.Group;
  private chunkStaticIndex = new Map<string, ChunkStaticBucket>();
  private worldChunks = new Map<string, WorldChunkEntry>();
  private visibleChunks: WorldChunkEntry[] = [];
  private chunkBuildQueue: Array<{ cx: number; cy: number; key: string }> = [];
  private chunkQueuedSet = new Set<string>();
  private starterChunkCancel: (() => void) | null = null;
  private starterChunksRunning = false;
  private lastChunkCx = -999;
  private lastChunkCy = -999;
  private disposed = false;

  // Dungeon props
  private dungeonChestGroups = new Map<string, { closed: THREE.Group; open: THREE.Group; wx: number; wz: number }>();
  private dungeonBossChest: {
    rig: BossChestRig;
    labelSprite: THREE.Sprite;
    lockedTexture: THREE.CanvasTexture;
    unlockedTexture: THREE.CanvasTexture;
    unlocked: boolean;
    wx: number;
    wz: number;
    fullKey: string;
  } | null = null;
  private dungeonTorchEntries: Array<{ group: THREE.Group; wx: number; wz: number; seed: number }> = [];
  private dungeonExitPortal: { group: THREE.Group; labelSprite: THREE.Sprite; wx: number; wz: number } | null = null;

  // Dynamic entities & anti-stutter spawn streaming
  private playerEntries = new Map<string, PlayerEntry>();
  private enemyEntries = new Map<string, EnemyEntry>();
  private npcEntries: Array<NpcEntry | undefined> = new Array(WORLD_NPCS.length);
  private pendingNpcs: Array<{ npc: NpcDefinition; idx: number }> = [];
  private renderFrameCount = 0;
  private dungeonEntries = new Map<
    string,
    { group: THREE.Group; labelSprite: THREE.Sprite; lastKey: string; color: string }
  >();
  private deathBagEntries = new Map<string, { group: THREE.Group; isMine: boolean }>();
  private lootEntries = new Map<string, LootEntry>();
  private herbEntries = new Map<string, { group: THREE.Group; kind: HerbKind }>();
  private projectileMeshes = new Map<string, THREE.Group>();
  private zoneMeshes = new Map<string, THREE.Group>();
  private effectEntries = new Map<string, EffectEntry>();
  private continuousBeams = new Map<string, THREE.Group>();
  private seenLightFxIds = new Set<string>();
  private lastSnapshot: GameSnapshot | null = null;
  private spellFlashLight: THREE.PointLight;
  private spellFlashTimer = 0;
  private spellFlashMax = 0.45;
  private spellFlashBaseIntensity = 0;
  private castCamKick = 0;

  // 3D Spell Aiming Reticle
  private reticleGroup: THREE.Group;
  private reticleRangeRing: THREE.Mesh;
  private reticleAoeFill: THREE.Mesh;
  private reticleAoeRing: THREE.Mesh;
  private reticleCrosshair: THREE.Mesh;
  private reticleBeam: THREE.Line;

  // Stylized fantasy ARPG atmosphere + sky dome + ambient particles + dynamic point lights
  private skyBiomeColor = new THREE.Color(0x7eb8e8);
  private targetSkyColor = new THREE.Color(0x7eb8e8);
  private skyDome: THREE.Mesh;
  private skyMat: THREE.MeshBasicMaterial;
  private ambientPoints!: THREE.Points;
  private ambientPositions!: Float32Array;
  private ambientSeeds!: Float32Array;
  private ambientMat!: THREE.PointsMaterial;
  private ambientColor = new THREE.Color(0xfde68a);
  private currentBiome:
    | 'meadows'
    | 'forest'
    | 'lakes'
    | 'canyon'
    | 'crystals'
    | 'tundra'
    | 'volcanic'
    | 'abyss'
    | 'grass'
    | 'ruin'
    | 'frost'
    | 'city'
    | 'citadel' = 'city';
  private overworldTerrainGroup!: THREE.Group;
  private terrainNearMesh!: THREE.Mesh;
  private terrainFarMesh!: THREE.Mesh;
  private lastNearSnapX = -99999;
  private lastNearSnapZ = -99999;
  private lastFarSnapX = -99999;
  private lastFarSnapZ = -99999;
  private oceanMesh!: THREE.Mesh;
  private oceanUniforms!: { uTime: { value: number }; uSkyColor: { value: THREE.Color } };
  private auroraMesh!: THREE.Mesh;
  private auroraUniforms!: { uTime: { value: number }; uOpacity: { value: number } };
  private waterfallUniformsList: Array<{ uTime: { value: number } }> = [];
  private mirrorWaterUniforms?: { uTime: { value: number } };
  private readonly handleWebglContextLost = (e: Event) => {
    e.preventDefault();
  };
  private lightPool: THREE.PointLight[] = [];
  private lightBestDistSq = new Float32Array(POINT_LIGHT_POOL_SIZE);
  private lightBestX = new Float32Array(POINT_LIGHT_POOL_SIZE);
  private lightBestY = new Float32Array(POINT_LIGHT_POOL_SIZE);
  private lightBestZ = new Float32Array(POINT_LIGHT_POOL_SIZE);
  private lightBestCol = new Uint32Array(POINT_LIGHT_POOL_SIZE);
  private lightBestInt = new Float32Array(POINT_LIGHT_POOL_SIZE);
  private lightBestRange = new Float32Array(POINT_LIGHT_POOL_SIZE);
  private heroStaffLight!: THREE.PointLight;
  private heroCastLight!: THREE.PointLight;
  private combatVfx!: CombatVfxManager;
  private camShake = 0;
  private sparkPool!: GpuParticlePool;
  private frostPool!: GpuParticlePool;
  private shockwavePool: ShockwaveSlot[] = [];
  private activeProjectileMeta = new Map<
    string,
    { x: number; y: number; z: number; colorHex: number; kind: Projectile['kind']; trailAcc: number }
  >();
  private staticLightSources: Array<{
    wx: number;
    wy: number;
    wz: number;
    color: number;
    intensity: number;
    distance: number;
  }> = [];
  private waterPbrMaps?: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  private lavaPbrMaps?: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  private composer?: EffectComposer;
  private renderPass?: RenderPass;
  private bloomPass?: UnrealBloomPass;
  private bokehPass?: BokehPass;
  private outputPass?: OutputPass;
  private vfxPools!: VfxPoolManager;
  private graphicsSettings: GraphicsSettings;
  private graphicsParams: GraphicsEngineParams;
  private fpsLastWallMs = 0;
  private fpsAccumMs = 0;
  private fpsFrameCount = 0;
  private currentFps = 60;
  private resizeObserver?: ResizeObserver;
  private cachedContainerW = 960;
  private cachedContainerH = 576;
  private resizeDirty = true;
  private scratchIds = new Set<string>();
  private scratchNearbyEnemies: Array<{ e: EnemyEntity; ex: number; ez: number; distSq: number }> = [];
  private cachedOpenedChestsLen = -1;
  private cachedOpenedChestsLast = '';
  private cachedOpenedChestSet = new Set<string>();

  constructor(
    container: HTMLElement,
    map: WorldMapData,
    initialSimX: number,
    initialSimY: number,
    initialGraphics?: GraphicsSettings
  ) {
    this.container = container;
    this.overworldMap = map;
    this.map = map;
    this.graphicsSettings = initialGraphics ?? loadGraphicsSettings();
    this.graphicsParams = deriveGraphicsEngineParams(this.graphicsSettings);
    setProceduralTextureMaxSize(this.graphicsParams.textureMaxSize);

    this.renderer = new THREE.WebGLRenderer({
      antialias: this.graphicsParams.preset !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    this.renderer.setPixelRatio(this.graphicsParams.pixelRatio);
    this.renderer.shadowMap.enabled = this.graphicsParams.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.imageRendering = 'auto';
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleWebglContextLost);

    setTextureMaxAnisotropy(this.renderer.capabilities.getMaxAnisotropy());

    const rect = container.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width || 960));
    const h = Math.max(200, Math.floor(rect.height || 576));
    this.cachedContainerW = w;
    this.cachedContainerH = h;
    this.resizeDirty = false;
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.resizeDirty = true;
      });
      this.resizeObserver.observe(container);
    }
    this.renderer.setSize(w, h, false);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = this.skyBiomeColor;
    this.scene.fog = new THREE.FogExp2(0x7eb8e8, 0.0015);

    this.camera = new THREE.PerspectiveCamera(72, w / h, 0.08, 285);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // 360° Stylized anime sky dome with gradient & mountain horizon
    const skyGeo = new THREE.SphereGeometry(255, 32, 20);
    this.skyMat = new THREE.MeshBasicMaterial({
      map: createSkyDomeTexture(),
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
      color: 0xffffff,
    });
    this.skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    this.skyDome.renderOrder = -10;
    this.scene.add(this.skyDome);

    // Subtle studio environment map for metallic accents without bleaching terrain
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.pmremEnv = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.pmremEnv.texture;
    this.scene.environmentIntensity = 0.32;
    pmrem.dispose();

    // Balanced warm-vs-cool stylized ARPG lighting rig (crisp colors, never washed out)
    this.hemiLight = new THREE.HemisphereLight(0x9ed4ff, 0x3b4d32, 0.42);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1d6, 0.92);
    this.keyLight.castShadow = this.graphicsParams.shadowsEnabled;
    this.keyLight.shadow.mapSize.set(
      this.graphicsParams.shadowMapSize,
      this.graphicsParams.shadowMapSize
    );
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 75;
    const d = 26;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.018;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x5ec8e8, 0.24);
    this.rimLight.position.set(-20, 18, -24);
    this.scene.add(this.rimLight);

    // Pooled dynamic point lights for nearby village lanterns, dungeon torches, chests, portals & bosses
    for (let i = 0; i < POINT_LIGHT_POOL_SIZE; i++) {
      const pl = new THREE.PointLight(0xffb74d, 0, 18, 1.6);
      pl.visible = false;
      this.scene.add(pl);
      this.lightPool.push(pl);
    }

    // Dedicated permanent PointLight for local hero's magical staff crystal (intensity=0 when not holding staff)
    this.heroStaffLight = new THREE.PointLight(0x38bdf8, 0, 11, 1.7);
    this.scene.add(this.heroStaffLight);

    // Dynamic transient spell flash light for major skill impacts
    this.heroCastLight = new THREE.PointLight(0x22d3ee, 0, 12, 1.5);
    this.heroCastLight.visible = false;
    this.scene.add(this.heroCastLight);

    this.spellFlashLight = new THREE.PointLight(0x38bdf8, 0, 26, 1.5);
    this.spellFlashLight.visible = false;
    this.scene.add(this.spellFlashLight);

    this.combatVfx = new CombatVfxManager(this.scene);
    this.vfxPools = new VfxPoolManager(this.scene);

    // Warm Adventurer Lantern aura (gentle in daylight overworld, bright inside dark dungeons)
    this.flashlight = new THREE.SpotLight(0xffe0a3, 0.2, 34, Math.PI / 3.4, 0.72, 1.3);
    this.flashlight.position.set(0.14, -0.06, -0.05);
    this.flashlightTarget = new THREE.Object3D();
    this.flashlightTarget.position.set(0, -0.14, -18);
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Continuous Organic Open-World Terrain, Infinite Ocean, Mirror Lakes, Waterfalls & Sky Aurora
    this.overworldPropsGroup = new THREE.Group();
    this.scene.add(this.overworldPropsGroup);
    this.initOverworldContinuousTerrain();
    this.initTerrainLayers();
    this.indexWorldStaticObjects();
    this.initNpcs(initialSimX, initialSimY);
    this.initAmbientParticles();
    this.initDynamicParticles();

    // 3D Ground Spell Aiming Reticle
    this.reticleGroup = new THREE.Group();
    this.reticleGroup.visible = false;
    this.reticleRangeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.98, 1.0, 48),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      })
    );
    this.reticleRangeRing.rotation.x = -Math.PI / 2;
    this.reticleRangeRing.position.y = 0.05;
    this.reticleGroup.add(this.reticleRangeRing);

    this.reticleAoeFill = new THREE.Mesh(
      new THREE.CircleGeometry(1, 32),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      })
    );
    this.reticleAoeFill.rotation.x = -Math.PI / 2;
    this.reticleAoeFill.position.y = 0.06;
    this.reticleGroup.add(this.reticleAoeFill);

    this.reticleAoeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.02, 32),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    this.reticleAoeRing.rotation.x = -Math.PI / 2;
    this.reticleAoeRing.position.y = 0.07;
    this.reticleGroup.add(this.reticleAoeRing);

    this.reticleCrosshair = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.44, 16),
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      })
    );
    this.reticleCrosshair.rotation.x = -Math.PI / 2;
    this.reticleCrosshair.position.y = 0.08;
    this.reticleGroup.add(this.reticleCrosshair);

    const beamGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.12, 0),
      new THREE.Vector3(0, 0.12, 1),
    ]);
    this.reticleBeam = new THREE.Line(
      beamGeo,
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 })
    );
    this.reticleGroup.add(this.reticleBeam);
    this.scene.add(this.reticleGroup);

    this.snapCameraTo(initialSimX, initialSimY);

    if (this.graphicsParams.bloomEnabled) {
      this.ensureComposer(w, h);
    }
    this.applyGraphicsSettings(this.graphicsSettings);
  }

  private ensureComposer(w: number, h: number) {
    if (this.composer) return;
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(this.graphicsParams.pixelRatio);
    this.composer.setSize(w, h);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(128, Math.floor(w * 0.5)), Math.max(128, Math.floor(h * 0.5))),
      this.graphicsParams.preset === 'medium' ? 0.18 : 0.25,
      0.35,
      0.9
    );
    this.bokehPass = new BokehPass(this.scene, this.camera, {
      focus: 9.5,
      aspect: w / h,
      aperture: 0.000024,
      maxblur: 0.0022,
    });
    this.bokehPass.enabled = this.graphicsParams.bokehEnabled;
    this.outputPass = new OutputPass();
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.bokehPass);
    this.composer.addPass(this.outputPass);
    this.renderer.compile(this.scene, this.camera);
  }

  public applyGraphicsSettings(settings: GraphicsSettings) {
    const prev = this.graphicsParams;
    const next = deriveGraphicsEngineParams(settings);
    this.graphicsSettings = settings;
    this.graphicsParams = next;

    setProceduralTextureMaxSize(next.textureMaxSize);

    if (this.resizeDirty) {
      const rect = this.container.getBoundingClientRect();
      this.cachedContainerW = Math.max(320, Math.floor(rect.width || 960));
      this.cachedContainerH = Math.max(200, Math.floor(rect.height || 576));
      this.resizeDirty = false;
    }
    const w = this.cachedContainerW;
    const h = this.cachedContainerH;

    if (next.bloomEnabled) {
      this.ensureComposer(w, h);
      if (this.bloomPass) {
        this.bloomPass.setSize(Math.max(128, Math.floor(w * 0.5)), Math.max(128, Math.floor(h * 0.5)));
        this.bloomPass.strength = next.preset === 'medium' ? 0.18 : 0.25;
      }
      if (this.bokehPass) {
        this.bokehPass.enabled = next.bokehEnabled;
      }
    }

    this.renderer.setPixelRatio(next.pixelRatio);

    const shadowsOn = next.shadowsEnabled;
    this.renderer.shadowMap.enabled = shadowsOn;
    this.renderer.shadowMap.autoUpdate = true;
    this.keyLight.castShadow = shadowsOn;
    if (this.keyLight.shadow.mapSize.width !== next.shadowMapSize) {
      this.keyLight.shadow.mapSize.set(next.shadowMapSize, next.shadowMapSize);
      this.keyLight.shadow.map?.dispose();
      this.keyLight.shadow.map = null;
    }
    this.renderer.shadowMap.needsUpdate = true;

    if (Math.abs(this.camera.far - 285) > 1) {
      this.camera.far = 285;
      this.camera.updateProjectionMatrix();
    }

    if (this.composer && next.bloomEnabled) {
      this.composer.setPixelRatio(next.pixelRatio);
      this.composer.setSize(w, h);
    }
    if (this.bokehPass) {
      this.bokehPass.enabled = next.bokehEnabled;
    }

    if (this.ambientPoints) {
      this.ambientPoints.visible = next.particleDensity > 0;
      const activeAmb = Math.max(0, Math.floor(this.ambientSeeds.length * next.particleDensity));
      this.ambientPoints.geometry.setDrawRange(0, activeAmb);
    }
    if (this.sparkPool) {
      this.sparkPool.points.visible = next.particleDensity > 0;
    }
    if (this.frostPool) {
      this.frostPool.points.visible = next.particleDensity > 0;
    }

    if (
      prev.vegetationEnabled !== next.vegetationEnabled ||
      prev.farVegetationEnabled !== next.farVegetationEnabled
    ) {
      for (const chunk of this.worldChunks.values()) {
        for (const vm of chunk.vegMeshes) {
          vm.visible = next.vegetationEnabled;
        }
      }
      if (this.activeDungeonId !== null) {
        this.lastCamTx = -9999;
        this.lastCamTy = -9999;
      }
    }
  }

  public getFps(): number {
    return this.currentFps;
  }

  private safeDisposeSpriteMap(sprite: THREE.Sprite | undefined | null) {
    if (!sprite) return;
    const mat = sprite.material as THREE.SpriteMaterial;
    if (mat.map && !mat.map.userData?.isCachedBadge) {
      mat.map.dispose();
    }
    mat.dispose();
  }

  private initOverworldContinuousTerrain() {
    this.overworldTerrainGroup = new THREE.Group();
    this.scene.add(this.overworldTerrainGroup);

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.22,
    });

    // Inject world-space micro-detail, rocky cliff slope striations & stylized lighting wrap
    terrainMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vWorldPos;
          varying vec3 vWorldNorm;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vWorldNorm = normalize(mat3(modelMatrix) * objectNormal);`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vWorldPos;
          varying vec3 vWorldNorm;
          float terrainHash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
          }
          float terrainNoise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(terrainHash(i), terrainHash(i + vec2(1.0, 0.0)), u.x),
              mix(terrainHash(i + vec2(0.0, 1.0)), terrainHash(i + vec2(1.0, 1.0)), u.x),
              u.y
            );
          }`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float n1 = terrainNoise(vWorldPos.xz * 0.42);
          float n2 = terrainNoise(vWorldPos.xz * 1.45);
          float micro = (n1 * 0.65 + n2 * 0.35) - 0.5;
          float slope = 1.0 - clamp(vWorldNorm.y, 0.0, 1.0);
          float cliffMask = smoothstep(0.18, 0.48, slope);
          float strata = sin(vWorldPos.y * 3.4 + n1 * 2.2) * 0.5 + 0.5;
          vec3 cliffRock = mix(vec3(0.30, 0.27, 0.26), vec3(0.46, 0.42, 0.40), strata);
          diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 + micro * 0.14), cliffRock, cliffMask * 0.72);`
        );
    };

    const nearGeo = new THREE.PlaneGeometry(
      TERRAIN_NEAR_SIZE,
      TERRAIN_NEAR_SIZE,
      TERRAIN_NEAR_SEGS,
      TERRAIN_NEAR_SEGS
    );
    nearGeo.rotateX(-Math.PI / 2);
    const nearCount = nearGeo.attributes.position.count;
    const nearPosAttr = nearGeo.attributes.position as THREE.BufferAttribute;
    nearPosAttr.setUsage(THREE.DynamicDrawUsage);
    (nearGeo.attributes.normal as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    const nearColAttr = new THREE.BufferAttribute(new Float32Array(nearCount * 3), 3);
    nearColAttr.setUsage(THREE.DynamicDrawUsage);
    nearGeo.setAttribute('color', nearColAttr);
    this.terrainNearMesh = new THREE.Mesh(nearGeo, terrainMat);
    this.terrainNearMesh.receiveShadow = true;
    this.overworldTerrainGroup.add(this.terrainNearMesh);

    const farGeo = new THREE.PlaneGeometry(
      TERRAIN_FAR_SIZE,
      TERRAIN_FAR_SIZE,
      TERRAIN_FAR_SEGS,
      TERRAIN_FAR_SEGS
    );
    farGeo.rotateX(-Math.PI / 2);
    const farCount = farGeo.attributes.position.count;
    const farPosAttr = farGeo.attributes.position as THREE.BufferAttribute;
    farPosAttr.setUsage(THREE.DynamicDrawUsage);
    (farGeo.attributes.normal as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    const farColAttr = new THREE.BufferAttribute(new Float32Array(farCount * 3), 3);
    farColAttr.setUsage(THREE.DynamicDrawUsage);
    farGeo.setAttribute('color', farColAttr);
    this.terrainFarMesh = new THREE.Mesh(farGeo, terrainMat);
    this.terrainFarMesh.receiveShadow = false;
    this.overworldTerrainGroup.add(this.terrainFarMesh);

    // Infinite Animated Ocean Surface (follows camera X/Z cleanly)
    this.oceanUniforms = {
      uTime: { value: 0 },
      uSkyColor: { value: new THREE.Color(0x5288b5) },
    };
    const oceanMat = new THREE.ShaderMaterial({
      uniforms: this.oceanUniforms,
      transparent: true,
      depthWrite: true,
      vertexShader: `
        uniform float uTime;
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          wp.y += sin(wp.x * 0.18 + uTime * 1.45) * 0.055 + cos(wp.z * 0.22 - uTime * 1.15) * 0.045;
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSkyColor;
        varying vec3 vWorldPos;
        void main() {
          float w1 = sin(vWorldPos.x * 0.34 + uTime * 1.6 + sin(vWorldPos.z * 0.19) * 1.4);
          float w2 = cos(vWorldPos.z * 0.41 - uTime * 1.3 + cos(vWorldPos.x * 0.23) * 1.2);
          float ripple = (w1 + w2) * 0.5;
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - max(dot(viewDir, vec3(0.0, 1.0, 0.0)), 0.0), 3.0);
          vec3 deepSea = vec3(0.04, 0.22, 0.42);
          vec3 shallowSea = vec3(0.08, 0.52, 0.68);
          float glint = smoothstep(0.72, 0.99, ripple);
          vec3 waterCol = mix(deepSea, shallowSea, 0.38 + ripple * 0.22);
          waterCol = mix(waterCol, uSkyColor * 1.15, fresnel * 0.58);
          waterCol += vec3(0.75, 0.92, 1.0) * glint * 0.28;
          float dist = length(cameraPosition.xz - vWorldPos.xz);
          float fogFactor = 1.0 - exp(-0.000003 * dist * dist);
          waterCol = mix(waterCol, uSkyColor, clamp(fogFactor, 0.0, 0.85));
          gl_FragColor = vec4(waterCol, 0.92);
        }
      `,
    });
    const oceanGeo = new THREE.PlaneGeometry(540, 540, 48, 48);
    oceanGeo.rotateX(-Math.PI / 2);
    this.oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    this.oceanMesh.position.y = OCEAN_WATER_Y;
    this.overworldTerrainGroup.add(this.oceanMesh);

    // Mirror Lakes Water Surfaces (Upper & Lower Mirror Lakes in Biome 3)
    this.mirrorWaterUniforms = { uTime: { value: 0 } };
    const mirrorLakeMat = new THREE.ShaderMaterial({
      uniforms: this.mirrorWaterUniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        uniform float uTime;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          wp.y += sin(wp.x * 0.4 + uTime * 1.9) * 0.02;
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          float d = length(vUv - 0.5) * 2.0;
          float ring = sin(d * 28.0 - uTime * 2.2) * 0.5 + 0.5;
          vec3 col = mix(vec3(0.06, 0.48, 0.66), vec3(0.45, 0.88, 0.96), 0.35 + ring * 0.18);
          float foam = smoothstep(0.84, 0.99, d);
          col = mix(col, vec3(0.88, 0.98, 1.0), foam * 0.55);
          gl_FragColor = vec4(col, 0.84);
        }
      `,
    });

    const upperDisc = new THREE.Mesh(
      new THREE.CircleGeometry(MIRROR_LAKE_UPPER.radius * SIM_TILE_WORLD_UNITS, 48),
      mirrorLakeMat
    );
    upperDisc.rotation.x = -Math.PI / 2;
    upperDisc.position.set(
      MIRROR_LAKE_UPPER.cx * SIM_TILE_WORLD_UNITS,
      MIRROR_LAKE_UPPER.waterY,
      MIRROR_LAKE_UPPER.cy * SIM_TILE_WORLD_UNITS
    );
    this.overworldTerrainGroup.add(upperDisc);

    const lowerDisc = new THREE.Mesh(
      new THREE.CircleGeometry(MIRROR_LAKE_LOWER.radius * SIM_TILE_WORLD_UNITS, 48),
      mirrorLakeMat
    );
    lowerDisc.rotation.x = -Math.PI / 2;
    lowerDisc.position.set(
      MIRROR_LAKE_LOWER.cx * SIM_TILE_WORLD_UNITS,
      MIRROR_LAKE_LOWER.waterY,
      MIRROR_LAKE_LOWER.cy * SIM_TILE_WORLD_UNITS
    );
    this.overworldTerrainGroup.add(lowerDisc);

    // 3D Cascading Waterfall connecting Upper Mirror Lake -> Lower Mirror Lake
    const wf = buildWaterfallMesh(48, MIRROR_LAKE_UPPER.waterY - MIRROR_LAKE_LOWER.waterY + 0.6);
    wf.group.position.set(
      MIRROR_LAKE_UPPER.cx * SIM_TILE_WORLD_UNITS,
      MIRROR_LAKE_LOWER.waterY - 0.15,
      (MIRROR_LAKE_UPPER.cy + MIRROR_LAKE_UPPER.radius - 4) * SIM_TILE_WORLD_UNITS
    );
    this.overworldTerrainGroup.add(wf.group);
    this.waterfallUniformsList.push(wf.uniforms);

    // Over-Water Torii Shrine standing on Lower Mirror Lake
    const shrine = buildOverWaterShrineMesh();
    shrine.position.set(
      MIRROR_LAKE_LOWER.cx * SIM_TILE_WORLD_UNITS,
      MIRROR_LAKE_LOWER.waterY - 0.35,
      MIRROR_LAKE_LOWER.cy * SIM_TILE_WORLD_UNITS
    );
    this.overworldTerrainGroup.add(shrine);

    // Reflective Frozen Ice Discs in Tundra (Biome 6)
    const iceMat = new THREE.MeshStandardMaterial({
      color: 0xa5e4ff,
      roughness: 0.08,
      metalness: 0.38,
      transparent: true,
      opacity: 0.86,
      envMapIntensity: 1.6,
    });
    for (const fl of TUNDRA_FROZEN_LAKES) {
      const iceDisc = new THREE.Mesh(
        new THREE.CircleGeometry(fl.r * SIM_TILE_WORLD_UNITS, 40),
        iceMat
      );
      iceDisc.rotation.x = -Math.PI / 2;
      iceDisc.position.set(fl.cx * SIM_TILE_WORLD_UNITS, fl.y + 0.06, fl.cy * SIM_TILE_WORLD_UNITS);
      iceDisc.receiveShadow = true;
      this.overworldTerrainGroup.add(iceDisc);
    }

    // Northern Sky Aurora Borealis Ribbon (glows softly in Tundra)
    this.auroraUniforms = { uTime: { value: 0 }, uOpacity: { value: 0 } };
    const auroraMat = new THREE.ShaderMaterial({
      uniforms: this.auroraUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          p.z += sin(uv.x * 8.0 + uTime * 0.45) * 14.0;
          p.y += cos(uv.x * 5.0 - uTime * 0.35) * 6.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float band = sin(vUv.x * 14.0 + uTime * 0.7) * 0.5 + 0.5;
          float vert = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
          float edge = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
          vec3 c = mix(vec3(0.15, 0.95, 0.65), vec3(0.32, 0.65, 1.0), band);
          gl_FragColor = vec4(c, vert * edge * (0.35 + band * 0.45) * uOpacity);
        }
      `,
    });
    this.auroraMesh = new THREE.Mesh(new THREE.PlaneGeometry(260, 42, 48, 8), auroraMat);
    this.auroraMesh.visible = false;
    this.overworldTerrainGroup.add(this.auroraMesh);
  }

  private computeGridTerrainNormals(
    posArr: Float32Array,
    normArr: Float32Array,
    segs: number,
    size: number
  ) {
    const stride = segs + 1;
    const step = size / segs;
    for (let iz = 0; iz <= segs; iz++) {
      const izPrev = iz > 0 ? iz - 1 : 0;
      const izNext = iz < segs ? iz + 1 : segs;
      const dzSpan = (izNext - izPrev) * step;
      const rowOff = iz * stride;
      const rowPrev = izPrev * stride;
      const rowNext = izNext * stride;
      for (let ix = 0; ix <= segs; ix++) {
        const ixPrev = ix > 0 ? ix - 1 : 0;
        const ixNext = ix < segs ? ix + 1 : segs;
        const dxSpan = (ixNext - ixPrev) * step;
        const hL = posArr[(rowOff + ixPrev) * 3 + 1];
        const hR = posArr[(rowOff + ixNext) * 3 + 1];
        const hU = posArr[(rowPrev + ix) * 3 + 1];
        const hD = posArr[(rowNext + ix) * 3 + 1];
        const nx = (hL - hR) / dxSpan;
        const nz = (hU - hD) / dzSpan;
        const invLen = 1 / Math.hypot(nx, 1, nz);
        const o3 = (rowOff + ix) * 3;
        normArr[o3] = nx * invLen;
        normArr[o3 + 1] = invLen;
        normArr[o3 + 2] = nz * invLen;
      }
    }
  }

  private updateOverworldTerrainWindow(centerWx: number, centerWz: number) {
    if (this.activeDungeonId !== null) return;

    const nearSnapX = Math.round(centerWx / 6) * 6;
    const nearSnapZ = Math.round(centerWz / 6) * 6;
    let nearUpdated = false;

    if (nearSnapX !== this.lastNearSnapX || nearSnapZ !== this.lastNearSnapZ) {
      nearUpdated = true;
      this.lastNearSnapX = nearSnapX;
      this.lastNearSnapZ = nearSnapZ;
      this.terrainNearMesh.position.set(nearSnapX, 0, nearSnapZ);

      const geo = this.terrainNearMesh.geometry;
      const posAttr = geo.attributes.position as THREE.BufferAttribute;
      const normAttr = geo.attributes.normal as THREE.BufferAttribute;
      const colAttr = geo.attributes.color as THREE.BufferAttribute;
      const posArr = posAttr.array as Float32Array;
      const normArr = normAttr.array as Float32Array;
      const colArr = colAttr.array as Float32Array;
      const count = posAttr.count;
      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        const wx = nearSnapX + posArr[i3];
        const wz = nearSnapZ + posArr[i3 + 2];
        const y = sampleTerrainHeightAndLinearRgb(wx, wz, _terrainRgb);
        posArr[i3 + 1] = y;
        colArr[i3] = _terrainRgb[0];
        colArr[i3 + 1] = _terrainRgb[1];
        colArr[i3 + 2] = _terrainRgb[2];
      }
      this.computeGridTerrainNormals(posArr, normArr, TERRAIN_NEAR_SEGS, TERRAIN_NEAR_SIZE);
      posAttr.needsUpdate = true;
      normAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
    }

    const farSnapX = Math.round(centerWx / 20) * 20;
    const farSnapZ = Math.round(centerWz / 20) * 20;
    const isInitialFar = this.lastFarSnapX === -99999;
    if (
      (farSnapX !== this.lastFarSnapX || farSnapZ !== this.lastFarSnapZ) &&
      (!nearUpdated || isInitialFar)
    ) {
      this.lastFarSnapX = farSnapX;
      this.lastFarSnapZ = farSnapZ;
      this.terrainFarMesh.position.set(farSnapX, 0, farSnapZ);

      const geo = this.terrainFarMesh.geometry;
      const posAttr = geo.attributes.position as THREE.BufferAttribute;
      const normAttr = geo.attributes.normal as THREE.BufferAttribute;
      const colAttr = geo.attributes.color as THREE.BufferAttribute;
      const posArr = posAttr.array as Float32Array;
      const normArr = normAttr.array as Float32Array;
      const colArr = colAttr.array as Float32Array;
      const halfNear = TERRAIN_NEAR_SIZE * 0.49;
      const count = posAttr.count;
      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        const wx = farSnapX + posArr[i3];
        const wz = farSnapZ + posArr[i3 + 2];
        const rawY = sampleTerrainHeightAndLinearRgb(wx, wz, _terrainRgb);
        const insideNear =
          Math.abs(wx - this.lastNearSnapX) < halfNear &&
          Math.abs(wz - this.lastNearSnapZ) < halfNear;
        posArr[i3 + 1] = rawY - (insideNear ? 1.4 : 0.14);
        colArr[i3] = _terrainRgb[0];
        colArr[i3 + 1] = _terrainRgb[1];
        colArr[i3 + 2] = _terrainRgb[2];
      }
      this.computeGridTerrainNormals(posArr, normArr, TERRAIN_FAR_SEGS, TERRAIN_FAR_SIZE);
      posAttr.needsUpdate = true;
      normAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
    }
  }

  private initTerrainLayers() {
    // Deep terrace box height prevents floating seams on sloped elevation hills (used inside Dungeons)
    const tileGeo = getCachedGeometry('tile_box', () => new THREE.BoxGeometry(SIM_TILE_WORLD_UNITS, 4.4, SIM_TILE_WORLD_UNITS));
    const fluidGeo = getCachedGeometry('tile_fluid', () => new THREE.BoxGeometry(SIM_TILE_WORLD_UNITS, 0.24, SIM_TILE_WORLD_UNITS));
    const wallGeo = getCachedGeometry('tile_wall', () => new THREE.BoxGeometry(SIM_TILE_WORLD_UNITS, 2.65, SIM_TILE_WORLD_UNITS));
    const wallCapGeo = getCachedGeometry('tile_wallCap', () => new THREE.BoxGeometry(SIM_TILE_WORLD_UNITS * 1.08, 0.22, SIM_TILE_WORLD_UNITS * 1.08));
    const mountainBaseGeo = getCachedGeometry('tile_mtnBase', () => new THREE.ConeGeometry(1.58, 3.9, 10));
    const mountainPeakGeo = getCachedGeometry('tile_mtnPeak', () => new THREE.ConeGeometry(0.92, 2.4, 8));
    const trunkGeo = getCachedGeometry('tile_trunk', () => new THREE.CylinderGeometry(0.18, 0.29, 1.7, 12));
    const oakCrownGeo = getCachedGeometry('tile_oakCrown', () => new THREE.DodecahedronGeometry(1.02, 1));
    const oakCrownSubGeo = getCachedGeometry('tile_oakCrownSub', () => new THREE.DodecahedronGeometry(0.7, 1));
    const pineLowerGeo = getCachedGeometry('tile_pineLower', () => new THREE.ConeGeometry(1.04, 1.4, 12));
    const pineMidGeo = getCachedGeometry('tile_pineMid', () => new THREE.ConeGeometry(0.84, 1.25, 12));
    const pineTopGeo = getCachedGeometry('tile_pineTop', () => new THREE.ConeGeometry(0.58, 1.05, 12));
    const bushGeo = getCachedGeometry('tile_bush', () => new THREE.DodecahedronGeometry(0.56, 1));
    const flowerGeo = getCachedGeometry('tile_flower', () => new THREE.CylinderGeometry(0.22, 0.08, 0.24, 8));
    const rockGeo = getCachedGeometry('tile_rock', () => new THREE.DodecahedronGeometry(0.45, 1));
    const grassTuftGeo = getCachedGeometry('tile_grassTuft', () => new THREE.ConeGeometry(0.16, 0.42, 6));

    const makeTileInst = (
      name: string,
      geo: THREE.BufferGeometry,
      texKind:
        | 'grass'
        | 'path'
        | 'ruin'
        | 'frost'
        | 'volcanic'
        | 'bridge'
        | 'water'
        | 'lava'
        | 'wall'
        | 'mountain',
      opts: {
        color?: number;
        roughness?: number;
        metalness?: number;
        emissive?: number;
        emissiveIntensity?: number;
        transparent?: boolean;
        opacity?: number;
        castShadow?: boolean;
        bumpScale?: number;
        envMapIntensity?: number;
      } = {}
    ) => {
      const mat = getCachedMaterial(`terrain_mat_${name}`, () => {
        const pbr = getTerrainPbrTextures(texKind);
        if (texKind === 'water') {
          this.waterPbrMaps = { map: pbr.map, bumpMap: pbr.bumpMap };
        } else if (texKind === 'lava') {
          this.lavaPbrMaps = { map: pbr.map, bumpMap: pbr.bumpMap };
        }
        return new THREE.MeshStandardMaterial({
          color: opts.color ?? 0xffffff,
          map: pbr.map,
          bumpMap: pbr.bumpMap,
          bumpScale: opts.bumpScale ?? 0.055,
          roughnessMap: pbr.roughnessMap,
          roughness: opts.roughness ?? 0.92,
          metalness: opts.metalness ?? 0.05,
          envMapIntensity: opts.envMapIntensity ?? 1.0,
          emissive:
            opts.emissive !== undefined
              ? new THREE.Color(opts.emissive)
              : new THREE.Color(0x000000),
          emissiveIntensity: opts.emissiveIntensity ?? 0,
          transparent: opts.transparent ?? false,
          opacity: opts.opacity ?? 1,
        });
      });
      if (texKind === 'water' && !this.waterPbrMaps) {
        const pbr = getTerrainPbrTextures('water');
        this.waterPbrMaps = { map: pbr.map, bumpMap: pbr.bumpMap };
      } else if (texKind === 'lava' && !this.lavaPbrMaps) {
        const pbr = getTerrainPbrTextures('lava');
        this.lavaPbrMaps = { map: pbr.map, bumpMap: pbr.bumpMap };
      }
      if (name === 'lava') {
        this.sharedLavaMat = mat as THREE.MeshStandardMaterial;
      }
      const inst = new THREE.InstancedMesh(geo, mat, MAX_TILE_INSTANCES);
      inst.count = 0;
      inst.visible = false; // Dungeon-only until entering a dungeon
      inst.frustumCulled = false;
      inst.receiveShadow = true;
      inst.castShadow = opts.castShadow ?? false;
      this.scene.add(inst);
      this.tileLayers[name] = inst;
      return inst;
    };

    makeTileInst('grass', tileGeo, 'grass', { roughness: 0.88, bumpScale: 0.05 });
    makeTileInst('path', tileGeo, 'path', { roughness: 0.86, bumpScale: 0.055 });
    makeTileInst('ruin', tileGeo, 'ruin', { roughness: 0.84, bumpScale: 0.06 });
    makeTileInst('frost', tileGeo, 'frost', {
      roughness: 0.54,
      metalness: 0.14,
      bumpScale: 0.045,
      envMapIntensity: 1.15,
    });
    makeTileInst('volcanic', tileGeo, 'volcanic', { roughness: 0.9, bumpScale: 0.065 });
    makeTileInst('mountain', tileGeo, 'mountain', { roughness: 0.9, bumpScale: 0.07 });
    makeTileInst('bridge', tileGeo, 'bridge', { roughness: 0.84, bumpScale: 0.05 });
    this.waterInst = makeTileInst('water', fluidGeo, 'water', {
      roughness: 0.2,
      metalness: 0.28,
      transparent: true,
      opacity: 0.88,
      bumpScale: 0.03,
      envMapIntensity: 1.45,
    });
    this.lavaInst = makeTileInst('lava', fluidGeo, 'lava', {
      roughness: 0.36,
      emissive: 0xf97316,
      emissiveIntensity: 1.2,
      bumpScale: 0.05,
    });
    makeTileInst('wall', wallGeo, 'wall', { roughness: 0.86, castShadow: true, bumpScale: 0.06 });

    const wallCapMat = getCachedMaterial('terrain_mat_wallCap', () => {
      const wallPbr = getTerrainPbrTextures('wall');
      return new THREE.MeshStandardMaterial({
        color: 0xd8c8ae,
        map: wallPbr.map,
        bumpMap: wallPbr.bumpMap,
        bumpScale: 0.04,
        roughnessMap: wallPbr.roughnessMap,
        roughness: 0.82,
        metalness: 0.08,
      });
    });

    const mountainBaseMat = getCachedMaterial('terrain_mat_mtnBase', () => {
      const mountainPbr = getTerrainPbrTextures('mountain');
      return new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: mountainPbr.map,
        bumpMap: mountainPbr.bumpMap,
        bumpScale: 0.075,
        roughnessMap: mountainPbr.roughnessMap,
        roughness: 0.88,
        metalness: 0.06,
      });
    });
    const mountainPeakMat = getCachedMaterial('terrain_mat_mtnPeak', () => {
      const mountainPbr = getTerrainPbrTextures('mountain');
      return new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: mountainPbr.map,
        bumpMap: mountainPbr.bumpMap,
        bumpScale: 0.055,
        roughness: 0.78,
        metalness: 0.08,
      });
    });

    const rockMat = getCachedMaterial('terrain_mat_rock', () => {
      const ruinPbr = getTerrainPbrTextures('ruin');
      return new THREE.MeshStandardMaterial({
        color: 0xc4ccd8,
        map: ruinPbr.map,
        bumpMap: ruinPbr.bumpMap,
        bumpScale: 0.05,
        roughness: 0.85,
        metalness: 0.06,
      });
    });

    const barkMat = getCachedMaterial('terrain_mat_bark', () => {
      const barkPbr = getBarkPbrTextures();
      return new THREE.MeshStandardMaterial({
        map: barkPbr.map,
        bumpMap: barkPbr.bumpMap,
        bumpScale: 0.05,
        roughness: 0.88,
        metalness: 0.02,
      });
    });
    const oakLeavesMat = getCachedMaterial('terrain_mat_oakLeaves', () =>
      new THREE.MeshStandardMaterial({
        map: getPixelLeavesTexture('#2e5c2c', '#4a8a3d', '#72b853'),
        roughness: 0.78,
      })
    );
    const pineLeavesMat = getCachedMaterial('terrain_mat_pineLeaves', () =>
      new THREE.MeshStandardMaterial({
        map: getPixelLeavesTexture('#1b4d3e', '#2c6e58', '#48967a'),
        roughness: 0.78,
      })
    );
    const grassTuftMat = getCachedMaterial('terrain_mat_grassTuft', () =>
      new THREE.MeshStandardMaterial({
        map: getPixelLeavesTexture('#3b7032', '#5ca146', '#87c95e'),
        roughness: 0.82,
      })
    );
    const flowerMat = getCachedMaterial('terrain_mat_flower', () =>
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xd97706,
        emissiveIntensity: 0.42,
        roughness: 0.55,
      })
    );

    const addCustomInst = (
      name: string,
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      castShadow = true,
      maxCount = MAX_TILE_INSTANCES
    ) => {
      const inst = new THREE.InstancedMesh(geo, mat, maxCount);
      inst.count = 0;
      inst.visible = false;
      inst.frustumCulled = false;
      inst.receiveShadow = true;
      inst.castShadow = castShadow;
      this.scene.add(inst);
      this.tileLayers[name] = inst;
      return inst;
    };

    addCustomInst('wallCap', wallCapGeo, wallCapMat, false);
    addCustomInst('mountainBase', mountainBaseGeo, mountainBaseMat, true);
    addCustomInst('mountainPeak', mountainPeakGeo, mountainPeakMat, true);
    addCustomInst('treeTrunk', trunkGeo, barkMat, false);
    addCustomInst('oakCrown', oakCrownGeo, oakLeavesMat, false);
    addCustomInst('oakCrownSub', oakCrownSubGeo, oakLeavesMat, false);
    addCustomInst('pineLower', pineLowerGeo, pineLeavesMat, false);
    addCustomInst('pineMid', pineMidGeo, pineLeavesMat, false);
    addCustomInst('pineTop', pineTopGeo, pineLeavesMat, false);
    addCustomInst('bush', bushGeo, oakLeavesMat, false, MAX_VEG_INSTANCES);
    addCustomInst('flower', flowerGeo, flowerMat, false, MAX_VEG_INSTANCES);
    addCustomInst('rock', rockGeo, rockMat, false, MAX_VEG_INSTANCES);
    addCustomInst('grassTuft', grassTuftGeo, grassTuftMat, false, MAX_VEG_INSTANCES);

    // 8-Biome Stylized Landmarks & Props (cached for chunk instancing too)
    const mushStemGeo = getCachedGeometry('tile_mushStem', () => new THREE.CylinderGeometry(0.18, 0.28, 1.35, 10));
    const mushStemMat = getCachedMaterial('terrain_mat_mushStem', () =>
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 })
    );
    const mushCapGeo = getCachedGeometry(
      'tile_mushCap',
      () => new THREE.SphereGeometry(0.85, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)
    );
    const mushCapMat = getCachedMaterial('terrain_mat_mushCap', () =>
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.9,
        roughness: 0.4,
      })
    );
    const lilyPadGeo = getCachedGeometry('tile_lilyPad', () => new THREE.CylinderGeometry(0.58, 0.58, 0.04, 12));
    const lilyPadMat = getCachedMaterial('terrain_mat_lilyPad', () =>
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.55 })
    );
    const crystalGeo = getCachedGeometry('tile_crystal', () => new THREE.OctahedronGeometry(0.65, 0));
    const crystalMat = getCachedMaterial('terrain_mat_crystal', () =>
      new THREE.MeshStandardMaterial({
        color: 0xc084fc,
        emissive: 0x9333ea,
        emissiveIntensity: 1.15,
        roughness: 0.16,
        metalness: 0.25,
      })
    );
    const floatingRockGeo = getCachedGeometry('tile_floatRock', () => new THREE.DodecahedronGeometry(1.15, 0));
    const floatingRuinGeo = getCachedGeometry('tile_floatRuin', () => new THREE.BoxGeometry(1.9, 0.45, 1.4));
    const obsidianGeo = getCachedGeometry('tile_obsidian', () => new THREE.ConeGeometry(0.75, 3.6, 6));
    const obsidianMat = getCachedMaterial('terrain_mat_obsidian', () =>
      new THREE.MeshStandardMaterial({
        color: 0x1c1420,
        emissive: 0x450a0a,
        emissiveIntensity: 0.35,
        roughness: 0.24,
        metalness: 0.55,
      })
    );
    const deadTreeGeo = getCachedGeometry('tile_deadTree', () => new THREE.CylinderGeometry(0.08, 0.24, 2.4, 7));
    const deadTreeMat = getCachedMaterial('terrain_mat_deadTree', () =>
      new THREE.MeshStandardMaterial({ color: 0x271e22, roughness: 0.92 })
    );

    addCustomInst('mushroomStem', mushStemGeo, mushStemMat, false, 1800);
    addCustomInst('mushroomCap', mushCapGeo, mushCapMat, false, 1800);
    addCustomInst('lilyPad', lilyPadGeo, lilyPadMat, false, 1200);
    addCustomInst('crystalCluster', crystalGeo, crystalMat, false, 2400);
    addCustomInst('floatingRock', floatingRockGeo, rockMat, false, 900);
    addCustomInst('floatingRuin', floatingRuinGeo, wallCapMat, false, 900);
    addCustomInst('obsidianSpire', obsidianGeo, obsidianMat, false, 1600);
    addCustomInst('deadTree', deadTreeGeo, deadTreeMat, false, 1600);
  }

  private getOrCreateChunkBucket(tx: number, ty: number): ChunkStaticBucket {
    const cx = Math.max(0, Math.min(CHUNK_GRID_W - 1, Math.floor(tx / CHUNK_TILES)));
    const cy = Math.max(0, Math.min(CHUNK_GRID_H - 1, Math.floor(ty / CHUNK_TILES)));
    const key = `${cx},${cy}`;
    let b = this.chunkStaticIndex.get(key);
    if (!b) {
      b = {
        buildings: [],
        waystones: [],
        signposts: [],
        borderGates: [],
        shrines: [],
        chests: [],
        lamps: [],
        windmills: [],
      };
      this.chunkStaticIndex.set(key, b);
    }
    return b;
  }

  /**
   * Lightweight coordinate bucketing of all world buildings, POIs, chests, lamps and gates.
   * Zero 3D meshes are constructed here — each chunk builds its own objects on demand!
   */
  private indexWorldStaticObjects() {
    const cityAudit = auditSafeCitiesGuildAndBlacksmith();
    for (const row of cityAudit) {
      if (
        !row.hasBlacksmithBuilding ||
        !row.hasGuildHallBuilding ||
        !row.buildingsSeparated ||
        !row.hasBlacksmithNpc ||
        !row.hasGuildMasterNpc ||
        !row.npcsSeparated
      ) {
        console.warn('[WorldAudit] City blacksmith/guild separation issue:', row);
      }
    }

    for (const b of WORLD_BUILDINGS) {
      this.getOrCreateChunkBucket(Math.floor(b.tx + b.w * 0.5), Math.floor(b.ty + b.h * 0.5)).buildings.push(b);
    }
    for (const ws of WORLD_WAYSTONES) {
      this.getOrCreateChunkBucket(ws.tx, ws.ty).waystones.push(ws);
    }
    for (const sign of WORLD_SIGNPOSTS) {
      this.getOrCreateChunkBucket(sign.tx, sign.ty).signposts.push(sign);
    }
    for (const gate of WORLD_BORDER_GATES) {
      this.getOrCreateChunkBucket(gate.tx, gate.ty).borderGates.push(gate);
    }

    const generatedWorld = createWorldMap();
    for (const key of generatedWorld.shrineKeys) {
      const [tx, ty] = key.split(',').map(Number);
      this.getOrCreateChunkBucket(tx, ty).shrines.push({ key, tx, ty });
    }
    for (const key of generatedWorld.chestKeys) {
      const [tx, ty] = key.split(',').map(Number);
      this.getOrCreateChunkBucket(tx, ty).chests.push({ key, tx, ty });
    }

    const lampOffsets: [number, number][] = [
      [4, 4],
      [12, 3],
      [3, 12],
      [22, 3],
      [3, 22],
    ];
    for (const city of SAFE_CITIES) {
      for (const [ox, oy] of lampOffsets) {
        for (const sx of [-1, 1]) {
          for (const sy of [-1, 1]) {
            const tx = city.centerTx + ox * sx;
            const ty = city.centerTy + oy * sy;
            if (this.overworldMap.tiles[ty * this.overworldMap.width + tx] !== TILE_PATH) continue;
            this.getOrCreateChunkBucket(tx, ty).lamps.push({ tx, ty });
          }
        }
      }
    }

    const alba = SAFE_CITIES[0];
    const windmillCoords: [number, number, number][] = [
      [alba.centerTx - 46, alba.centerTy - 38, 0.35],
      [alba.centerTx + 52, alba.centerTy - 34, -0.4],
      [alba.centerTx - 36, alba.centerTy + 48, 0.15],
    ];
    for (const [wtx, wty, rotY] of windmillCoords) {
      this.getOrCreateChunkBucket(wtx, wty).windmills.push({ tx: wtx, ty: wty, rotY });
    }

    // Volcanic Caldera & Arcane Crystal Mine global ambient glow sources
    for (const vc of VOLCANO_CRATERS) {
      this.staticLightSources.push({
        wx: vc.cx * SIM_TILE_WORLD_UNITS,
        wy: vc.lavaY + 3.5,
        wz: vc.cy * SIM_TILE_WORLD_UNITS,
        color: 0xf97316,
        intensity: 6.5,
        distance: 45,
      });
    }
    this.staticLightSources.push({
      wx: 2660 * SIM_TILE_WORLD_UNITS,
      wy: getGroundHeightAtWorld(2660 * SIM_TILE_WORLD_UNITS, 1580 * SIM_TILE_WORLD_UNITS) + 3.2,
      wz: 1580 * SIM_TILE_WORLD_UNITS,
      color: 0xc084fc,
      intensity: 5.0,
      distance: 34,
    });
  }

  /**
   * Builds a single 80x80 tile (160x160 3D unit) sector of terrain props, InstancedMesh vegetation,
   * buildings, lamps, shrines, chests, signposts, and border gates using cached geometries/materials.
   */
  private buildWorldChunk(cx: number, cy: number): WorldChunkEntry {
    const key = `${cx},${cy}`;
    const existing = this.worldChunks.get(key);
    if (existing) return existing;

    const group = new THREE.Group();
    group.name = `chunk_${key}`;
    this.overworldPropsGroup.add(group);

    const vegMeshes: THREE.InstancedMesh[] = [];
    const waystones: THREE.Group[] = [];
    const signposts: THREE.Group[] = [];
    const borderGates: BorderGateRig[] = [];
    const shrines: Array<{ key: string; crystal: THREE.Mesh }> = [];
    const chests: Array<{ key: string; closed: THREE.Group; open: THREE.Group }> = [];
    const windmillBlades: THREE.Object3D[] = [];
    const lights: WorldChunkEntry['lights'] = [];

    // 1. Collect tile instances for this sector
    const minTx = Math.max(0, cx * CHUNK_TILES);
    const maxTx = Math.min(this.overworldMap.width - 1, (cx + 1) * CHUNK_TILES - 1);
    const minTy = Math.max(0, cy * CHUNK_TILES);
    const maxTy = Math.min(this.overworldMap.height - 1, (cy + 1) * CHUNK_TILES - 1);

    const layerData = new Map<string, { matrices: number[]; colors: number[] | null }>();
    const pushInst = (
      layer: string,
      x: number,
      y: number,
      z: number,
      sx = 1,
      sy = 1,
      sz = 1,
      rotY = 0,
      tint?: number
    ) => {
      let bucket = layerData.get(layer);
      if (!bucket) {
        bucket = { matrices: [], colors: tint !== undefined ? [] : null };
        layerData.set(layer, bucket);
      }
      _dummy.position.set(x, y, z);
      _dummy.rotation.set(0, rotY, 0);
      _dummy.scale.set(sx, sy, sz);
      _dummy.updateMatrix();
      const el = _dummy.matrix.elements;
      for (let i = 0; i < 16; i++) bucket.matrices.push(el[i]);

      if (tint !== undefined) {
        if (!bucket.colors) {
          const priorCount = bucket.matrices.length / 16 - 1;
          bucket.colors = new Array(priorCount * 3).fill(1);
        }
        _color.setHex(tint);
        bucket.colors.push(_color.r, _color.g, _color.b);
      } else if (bucket.colors) {
        bucket.colors.push(1, 1, 1);
      }
    };

    const tuftVariations = [0x82c456, 0x67a846, 0x99d668, 0x7ab84e];
    const oakFoliageVariations = [0xffffff, 0xe8f8d8, 0xf7e09c, 0xd8f3dc];
    const mushroomCapColors = [0x38bdf8, 0x2dd4bf, 0x67e8f9, 0xa7f3d0];
    const crystalColors = [0xc084fc, 0x38bdf8, 0xe879f9, 0x818cf8];
    const flowerColors = [0xfde047, 0xf472b6, 0x38bdf8, 0xf87171, 0xa78bfa];
    const buildingBounds = this.chunkStaticIndex.get(key)?.buildings ?? [];
    const tiles = this.overworldMap.tiles;
    const mapW = this.overworldMap.width;
    const mapH = this.overworldMap.height;

    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const tile = tiles[ty * mapW + tx];
        const wx = (tx + 0.5) * SIM_TILE_WORLD_UNITS;
        const wz = (ty + 0.5) * SIM_TILE_WORLD_UNITS;
        const elev = getTerrainHeight(wx, wz);
        const h = Math.abs((tx * 73856093) ^ (ty * 19349663));
        const rotQ = (h & 3) * (Math.PI / 2);
        const dBiome = getDetailedBiomeAt(tx, ty);

        if (tile === TILE_WATER) {
          if (
            dBiome === 'lakes' &&
            h % 19 === 0 &&
            Math.hypot(tx - MIRROR_LAKE_LOWER.cx, ty - MIRROR_LAKE_LOWER.cy) <
              MIRROR_LAKE_LOWER.radius * 0.92
          ) {
            const padScale = 0.8 + ((h >>> 3) & 3) * 0.16;
            pushInst(
              'lilyPad',
              wx,
              MIRROR_LAKE_LOWER.waterY + 0.035,
              wz,
              padScale,
              1,
              padScale,
              rotQ + (h % 5) * 0.4,
              h % 2 === 0 ? 0x22c55e : 0x4ade80
            );
          }
          continue;
        } else if (tile === TILE_LAVA) {
          if (elev > OCEAN_WATER_Y - 0.1) {
            pushInst('lava', wx, elev + 0.04, wz, 1, 0.5, 1, rotQ);
          }
          continue;
        } else if (tile === TILE_BRIDGE) {
          const bridgeTop = Math.max(OCEAN_WATER_Y + 0.28, elev + 0.14) - 2.2;
          pushInst('bridge', wx, bridgeTop, wz);
        } else if (tile === TILE_MOUNTAIN) {
          const mScale = 0.88 + ((h >>> 2) & 7) * 0.14;
          const mTint =
            dBiome === 'volcanic' || dBiome === 'abyss'
              ? 0x4d3a3a
              : dBiome === 'tundra'
              ? 0xaec6df
              : dBiome === 'crystals'
              ? 0x6b5b95
              : dBiome === 'canyon'
              ? 0xb56d49
              : 0x8d8272;
          const peakTint =
            dBiome === 'volcanic' || dBiome === 'abyss'
              ? 0xd94816
              : dBiome === 'tundra'
              ? 0xe8f6ff
              : dBiome === 'crystals'
              ? 0xd8b4fe
              : dBiome === 'canyon'
              ? 0xe3a876
              : 0xe6e1d3;
          const baseEmbed = -0.45;
          pushInst('mountainBase', wx, elev + baseEmbed + 1.85 * mScale, wz, mScale, mScale * 1.12, mScale, rotQ + 0.3, mTint);
          pushInst('mountainPeak', wx, elev + baseEmbed + 3.25 * mScale, wz, mScale, mScale, mScale, rotQ + 0.8, peakTint);
        } else if (tile === TILE_WALL) {
          const insideBuilding = buildingBounds.some(
            (b) => tx >= b.tx && tx < b.tx + b.w && ty >= b.ty && ty < b.ty + b.h
          );
          if (!insideBuilding) {
            const wallBase = elev - 0.25;
            pushInst('wall', wx, wallBase + 1.32, wz, 1, 1, 1, rotQ);
            pushInst('wallCap', wx, wallBase + 2.72, wz, 1, 1, 1, rotQ);
          }
        } else if (tile === TILE_TREE) {
          const scaleJitter = 0.88 + (((tx * 17 + ty * 31) & 7) / 7) * 0.28;
          const rotJ = ((tx * 13 + ty * 7) % 6) * 0.52;
          if (dBiome === 'abyss' || dBiome === 'volcanic') {
            pushInst(
              'deadTree',
              wx,
              elev + 1.05 * scaleJitter,
              wz,
              scaleJitter,
              scaleJitter * 1.1,
              scaleJitter,
              rotJ,
              dBiome === 'abyss' ? 0x2a1f2d : 0x3b2622
            );
          } else {
            const isPine =
              dBiome === 'tundra' ||
              dBiome === 'forest' ||
              dBiome === 'crystals' ||
              (tx + ty) % 3 === 0;
            pushInst('treeTrunk', wx, elev + 0.78 * scaleJitter, wz, scaleJitter, scaleJitter, scaleJitter, rotJ);
            if (isPine) {
              const pTint =
                dBiome === 'tundra'
                  ? 0xdbeafe
                  : dBiome === 'crystals'
                  ? 0xc4b5fd
                  : dBiome === 'canyon'
                  ? 0xc29b61
                  : 0xffffff;
              pushInst('pineLower', wx, elev + 1.68 * scaleJitter, wz, scaleJitter, scaleJitter, scaleJitter, rotJ, pTint);
              pushInst('pineMid', wx, elev + 2.38 * scaleJitter, wz, scaleJitter, scaleJitter, scaleJitter, rotJ + 0.35, pTint);
              pushInst('pineTop', wx, elev + 3.01 * scaleJitter, wz, scaleJitter, scaleJitter, scaleJitter, rotJ + 0.7, pTint);
            } else {
              const oakTint =
                dBiome === 'meadows' && h % 5 === 0
                  ? 0xfbcfe8
                  : oakFoliageVariations[(h >>> 1) % oakFoliageVariations.length];
              pushInst('oakCrown', wx, elev + 2.01 * scaleJitter, wz, scaleJitter, scaleJitter * 0.9, scaleJitter, rotJ, oakTint);
              pushInst(
                'oakCrownSub',
                wx + Math.cos(rotJ) * 0.52 * scaleJitter,
                elev + 2.38 * scaleJitter,
                wz + Math.sin(rotJ) * 0.52 * scaleJitter,
                scaleJitter,
                scaleJitter * 0.9,
                scaleJitter,
                rotJ + 0.8,
                oakTint
              );
            }
          }
        }

        const inCity = Boolean(getSafeCityAt(tx, ty));
        const decor = getTileDecor(tx, ty, tile);

        if (
          !inCity &&
          elev > OCEAN_WATER_Y + 0.25 &&
          (tile === TILE_GRASS || tile === TILE_RUIN || tile === TILE_FROST || tile === TILE_VOLCANIC)
        ) {
          if ((dBiome === 'forest' || dBiome === 'lakes') && h % 37 === 0) {
            const ms = 0.75 + ((h >>> 2) & 3) * 0.18;
            const capTint = mushroomCapColors[(h >>> 4) % mushroomCapColors.length];
            pushInst('mushroomStem', wx, elev + 0.62 * ms, wz, ms, ms, ms, rotQ);
            pushInst('mushroomCap', wx, elev + 1.24 * ms, wz, ms * 1.15, ms, ms * 1.15, rotQ, capTint);
          } else if (dBiome === 'canyon' && h % 53 === 0) {
            const floatY = elev + 7.5 + (h % 8);
            const fs = 0.85 + ((h >>> 3) & 3) * 0.25;
            pushInst('floatingRock', wx, floatY, wz, fs, fs * 0.8, fs, rotQ + 0.3, 0xb87352);
            if (h % 2 === 0) {
              pushInst('floatingRuin', wx, floatY + 0.9 * fs, wz, fs, fs, fs, rotQ + 0.5, 0xd8c8ae);
            }
          } else if ((dBiome === 'crystals' && h % 23 === 0) || (dBiome === 'canyon' && h % 89 === 0)) {
            const cs = 0.75 + ((h >>> 2) & 3) * 0.2;
            const cTint = crystalColors[(h >>> 4) % crystalColors.length];
            pushInst('crystalCluster', wx, elev + 1.15 * cs, wz, cs, cs * 2.5, cs, rotQ + 0.2, cTint);
            pushInst('crystalCluster', wx + 0.42, elev + 0.75 * cs, wz - 0.35, cs * 0.65, cs * 1.6, cs * 0.65, rotQ + 1.1, cTint);
          } else if ((dBiome === 'volcanic' && h % 29 === 0) || (dBiome === 'abyss' && h % 25 === 0)) {
            const os = 0.75 + ((h >>> 3) & 3) * 0.22;
            pushInst('obsidianSpire', wx, elev + 1.45 * os, wz, os, os * 1.35, os, rotQ + 0.4, dBiome === 'abyss' ? 0x2e1a36 : 0x1c1420);
          }
        }

        if (decor === 'bush') {
          const bushTint =
            tile === TILE_FROST
              ? 0x67a3b8
              : tile === TILE_RUIN
              ? 0x5c7d68
              : dBiome === 'crystals'
              ? 0x7c6bb0
              : 0xffffff;
          const bRot = ((tx * 13 + ty * 7) % 8) * 0.78;
          pushInst('bush', wx, elev + 0.32, wz, 1.05, 0.88, 1.05, bRot, bushTint);
          pushInst('bush', wx + 0.34, elev + 0.22, wz - 0.26, 0.72, 0.64, 0.72, bRot + 1.1, bushTint);
        } else if (decor === 'flower') {
          const col = flowerColors[Math.abs(tx * 7 + ty * 13) % flowerColors.length];
          pushInst('flower', wx - 0.35, elev + 0.12, wz + 0.25, 1, 1, 1, 0, col);
          pushInst('flower', wx + 0.32, elev + 0.12, wz - 0.28, 0.85, 1.1, 0.85, 0.4, col);
          pushInst('flower', wx + 0.08, elev + 0.11, wz + 0.38, 0.78, 0.95, 0.78, 0.9, col);
          pushInst('grassTuft', wx - 0.18, elev + 0.15, wz + 0.14, 1.0, 1.0, 1.0, rotQ, tuftVariations[0]);
        } else if (
          !decor &&
          (tile === TILE_GRASS || tile === TILE_RUIN || tile === TILE_FROST || tile === TILE_VOLCANIC)
        ) {
          const nearWater =
            tx > 1 &&
            ty > 1 &&
            tx < mapW - 2 &&
            ty < mapH - 2 &&
            (tiles[ty * mapW + tx + 1] === TILE_WATER ||
              tiles[ty * mapW + tx - 1] === TILE_WATER ||
              tiles[(ty + 1) * mapW + tx] === TILE_WATER ||
              tiles[(ty - 1) * mapW + tx] === TILE_WATER);

          if (!inCity && nearWater && h % 2 === 0 && elev > OCEAN_WATER_Y + 0.05) {
            pushInst('grassTuft', wx - 0.28, elev + 0.26, wz + 0.22, 1.35, 1.85, 1.35, rotQ, 0x4d8c46);
            pushInst('grassTuft', wx + 0.24, elev + 0.22, wz - 0.18, 1.15, 1.55, 1.15, rotQ + 0.7, 0x67a846);
          } else if (!inCity && h % 21 === 0) {
            const rs = 0.65 + ((h >>> 4) & 7) * 0.11;
            const rTint =
              dBiome === 'volcanic' || dBiome === 'abyss'
                ? 0x574845
                : dBiome === 'tundra'
                ? 0xb8cde0
                : dBiome === 'canyon'
                ? 0xb86f4c
                : dBiome === 'crystals'
                ? 0x7c6c94
                : 0x6e786c;
            pushInst(
              'rock',
              wx + ((h & 15) / 15 - 0.5) * 0.8,
              elev + 0.12 * rs,
              wz + (((h >>> 3) & 15) / 15 - 0.5) * 0.8,
              rs * 1.15,
              rs * 0.75,
              rs,
              rotQ + 0.4,
              rTint
            );
          } else if (tile === TILE_GRASS && elev > OCEAN_WATER_Y + 0.35 && h % 3 === 0) {
            const ox = ((h & 7) / 7 - 0.5) * 0.85;
            const oz = (((h >>> 3) & 7) / 7 - 0.5) * 0.85;
            const tTint = dBiome === 'canyon' ? 0xb8964e : tuftVariations[(h >>> 2) % tuftVariations.length];
            pushInst('grassTuft', wx + ox, elev + 0.16, wz + oz, 1.05, 1.05, 1.05, rotQ, tTint);
            if ((h & 1) === 0) {
              pushInst('grassTuft', wx + ox + 0.18, elev + 0.14, wz + oz - 0.16, 0.85, 0.9, 0.85, rotQ + 0.9, tTint);
            }
          } else if (!inCity && tile === TILE_RUIN && h % 7 === 0) {
            const ox = ((h & 7) / 7 - 0.5) * 0.75;
            const oz = (((h >>> 3) & 7) / 7 - 0.5) * 0.75;
            pushInst('grassTuft', wx + ox, elev + 0.14, wz + oz, 0.9, 0.88, 0.9, rotQ, 0x8c7a58);
          } else if (!inCity && tile === TILE_FROST && h % 8 === 0) {
            const ox = ((h & 7) / 7 - 0.5) * 0.75;
            const oz = (((h >>> 3) & 7) / 7 - 0.5) * 0.75;
            pushInst('grassTuft', wx + ox, elev + 0.14, wz + oz, 0.85, 0.82, 0.85, rotQ, 0x8cc6db);
          } else if (!inCity && tile === TILE_VOLCANIC && h % 19 === 0) {
            pushInst('bush', wx, elev + 0.24, wz, 0.72, 0.55, 0.72, rotQ, 0x54382e);
          }
        }
      }
    }

    // Create exact-sized InstancedMeshes sharing cached geometry & material across all chunks
    for (const [layer, data] of layerData) {
      const template = this.tileLayers[layer];
      if (!template) continue;
      const count = data.matrices.length / 16;
      if (count <= 0) continue;
      const inst = new THREE.InstancedMesh(template.geometry, template.material, count);
      inst.instanceMatrix.array.set(data.matrices);
      inst.instanceMatrix.needsUpdate = true;
      if (data.colors) {
        const colAttr = new THREE.InstancedBufferAttribute(new Float32Array(data.colors), 3);
        inst.instanceColor = colAttr;
        colAttr.needsUpdate = true;
      }
      inst.count = count;
      inst.castShadow = template.castShadow;
      inst.receiveShadow = template.receiveShadow;
      inst.computeBoundingSphere();
      if (layer === 'bush' || layer === 'flower' || layer === 'grassTuft' || layer === 'lilyPad') {
        inst.visible = this.graphicsParams.vegetationEnabled;
        vegMeshes.push(inst);
      }
      group.add(inst);
    }

    // 2. Build static POIs assigned to this sector
    const bucket = this.chunkStaticIndex.get(key);
    if (bucket) {
      for (const b of bucket.buildings) {
        const mesh = buildBuildingMesh(b);
        const wx = (b.tx + b.w * 0.5) * SIM_TILE_WORLD_UNITS;
        const wz = (b.ty + b.h * 0.5) * SIM_TILE_WORLD_UNITS;
        const groundY = getGroundHeightAtWorld(wx, wz);
        mesh.position.y = groundY;
        group.add(mesh);

        const doorWx = (b.doorTx + 0.5) * SIM_TILE_WORLD_UNITS;
        const doorWz =
          b.doorSide === 'north'
            ? b.ty * SIM_TILE_WORLD_UNITS - 0.55
            : (b.ty + b.h) * SIM_TILE_WORLD_UNITS + 0.55;
        lights.push({ wx: doorWx, wy: groundY + 2.4, wz: doorWz, color: 0xfbbf24, intensity: 2.3, distance: 13 });
        lights.push({ wx, wy: groundY + 2.75, wz, color: 0xffedd5, intensity: 2.4, distance: 15 });
        if (b.kind === 'guild_hall') {
          lights.push({ wx: doorWx - 4.2, wy: groundY + 2.45, wz: doorWz + 1.0, color: 0xfde68a, intensity: 2.1, distance: 13 });
        }
      }

      for (const ws of bucket.waystones) {
        const g = buildWaystoneMesh(ws.tx, ws.ty, ws.name);
        const wx = (ws.tx + 0.5) * SIM_TILE_WORLD_UNITS;
        const wz = (ws.ty + 0.5) * SIM_TILE_WORLD_UNITS;
        const groundY = getGroundHeightAtWorld(wx, wz);
        g.position.y = groundY;
        waystones.push(g);
        group.add(g);
        lights.push({ wx, wy: groundY + 2.85, wz, color: 0x22d3ee, intensity: 4.2, distance: 20 });
      }

      for (const sign of bucket.signposts) {
        const g = buildSignpostMesh(sign);
        const wx = (sign.tx + 0.5) * SIM_TILE_WORLD_UNITS;
        const wz = (sign.ty + 0.5) * SIM_TILE_WORLD_UNITS;
        const groundY = getGroundHeightAtWorld(wx, wz);
        g.position.set(wx, groundY, wz);
        g.rotation.y = sign.yaw;
        signposts.push(g);
        group.add(g);
        lights.push({ wx, wy: groundY + 3.2, wz, color: 0xfef08a, intensity: 2.2, distance: 14 });
      }

      for (const gate of bucket.borderGates) {
        const rig = buildBorderGateMesh(gate);
        const wx = (gate.tx + 0.5) * SIM_TILE_WORLD_UNITS;
        const wz = (gate.ty + 0.5) * SIM_TILE_WORLD_UNITS;
        const groundY = getGroundHeightAtWorld(wx, wz);
        rig.group.position.set(wx, groundY, wz);
        rig.group.rotation.y = gate.yaw;
        borderGates.push(rig);
        group.add(rig.group);
        lights.push({ wx: wx - 5.5, wy: groundY + 5.2, wz, color: 0xf97316, intensity: 3.2, distance: 18 });
        lights.push({ wx: wx + 5.5, wy: groundY + 5.2, wz, color: 0xf97316, intensity: 3.2, distance: 18 });
      }

      for (const sh of bucket.shrines) {
        const wx = (sh.tx + 0.5) * SIM_TILE_WORLD_UNITS;
        const wz = (sh.ty + 0.5) * SIM_TILE_WORLD_UNITS;
        const groundY = getGroundHeightAtWorld(wx, wz);
        const { group: sg, crystal } = buildShrineMesh(sh.tx, sh.ty);
        sg.position.y = groundY;
        shrines.push({ key: sh.key, crystal });
        group.add(sg);
        lights.push({ wx, wy: groundY + 2.0, wz, color: 0x38bdf8, intensity: 2.8, distance: 15 });
      }

      for (const ch of bucket.chests) {
        const wx = (ch.tx + 0.5) * SIM_TILE_WORLD_UNITS;
        const wz = (ch.ty + 0.5) * SIM_TILE_WORLD_UNITS;
        const groundY = getGroundHeightAtWorld(wx, wz);
        const closed = buildChestMesh(ch.tx, ch.ty, false);
        const open = buildChestMesh(ch.tx, ch.ty, true);
        closed.position.y = groundY;
        open.position.y = groundY;
        open.visible = false;
        chests.push({ key: ch.key, closed, open });
        group.add(closed);
        group.add(open);
      }

      for (const lp of bucket.lamps) {
        const wx = (lp.tx + 0.5) * SIM_TILE_WORLD_UNITS;
        const wz = (lp.ty + 0.5) * SIM_TILE_WORLD_UNITS;
        const groundY = getGroundHeightAtWorld(wx, wz);
        const lamp = buildLampMesh(lp.tx, lp.ty);
        lamp.position.y = groundY;
        group.add(lamp);
        lights.push({ wx, wy: groundY + 2.4, wz, color: 0xfbbf24, intensity: 3.8, distance: 18 });
      }

      for (const wmSpec of bucket.windmills) {
        const wx = (wmSpec.tx + 0.5) * SIM_TILE_WORLD_UNITS;
        const wz = (wmSpec.ty + 0.5) * SIM_TILE_WORLD_UNITS;
        const gy = getGroundHeightAtWorld(wx, wz);
        if (gy <= OCEAN_WATER_Y + 0.2) continue;
        const wm = buildWindmillMesh();
        wm.position.set(wx, gy, wz);
        wm.rotation.y = wmSpec.rotY;
        wm.traverse((c) => {
          if (c.userData.isWindmillBlades) windmillBlades.push(c);
        });
        group.add(wm);
      }
    }

    const entry: WorldChunkEntry = {
      key,
      cx,
      cy,
      group,
      vegMeshes,
      waystones,
      signposts,
      borderGates,
      shrines,
      chests,
      windmillBlades,
      lights,
    };
    this.worldChunks.set(key, entry);
    return entry;
  }

  /**
   * Generates ONLY the player's starting chunk (Aldea del Alba) and its 8 immediate neighbors (3x3 = 9)
   * asynchronously across animation frames while updating a smooth 0% -> 100% progress bar.
   */
  public initStartingChunksAsync(
    startSimX: number,
    startSimY: number,
    onProgress?: (pct: number, label: string) => void
  ): () => void {
    this.starterChunkCancel?.();

    const startTx = Math.floor(startSimX / TILE_SIZE);
    const startTy = Math.floor(startSimY / TILE_SIZE);
    const scx = Math.max(0, Math.min(CHUNK_GRID_W - 1, Math.floor(startTx / CHUNK_TILES)));
    const scy = Math.max(0, Math.min(CHUNK_GRID_H - 1, Math.floor(startTy / CHUNK_TILES)));

    const starterQueue: Array<{ cx: number; cy: number; key: string; dist: number }> = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = scx + dx;
        const cy = scy + dy;
        if (cx < 0 || cy < 0 || cx >= CHUNK_GRID_W || cy >= CHUNK_GRID_H) continue;
        starterQueue.push({ cx, cy, key: `${cx},${cy}`, dist: Math.abs(dx) + Math.abs(dy) });
      }
    }
    starterQueue.sort((a, b) => a.dist - b.dist);

    let cancelled = false;
    let rafId = 0;
    let builtCount = 0;
    const total = Math.max(1, starterQueue.length);
    this.starterChunksRunning = true;
    onProgress?.(6, 'Preparando sector inicial (Aldea del Alba)…');

    const step = () => {
      if (cancelled || this.disposed) {
        this.starterChunksRunning = false;
        return;
      }

      if (builtCount < starterQueue.length) {
        const target = starterQueue[builtCount];
        const chunk = this.buildWorldChunk(target.cx, target.cy);
        chunk.group.visible = true;
        if (!this.visibleChunks.includes(chunk)) {
          this.visibleChunks.push(chunk);
        }
        builtCount++;
        const pct = Math.min(92, 10 + Math.round((builtCount / total) * 82));
        onProgress?.(pct, `Cargando sector ${builtCount}/${total}…`);
        rafId = requestAnimationFrame(step);
        return;
      }

      // Final warm shader pass on starter chunks
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch {
        // Ignore non-fatal shader compile check
      }
      this.starterChunksRunning = false;
      onProgress?.(100, '¡Reino listo!');
    };

    rafId = requestAnimationFrame(step);

    const cancel = () => {
      cancelled = true;
      this.starterChunksRunning = false;
      if (rafId) cancelAnimationFrame(rafId);
    };
    this.starterChunkCancel = cancel;
    return cancel;
  }

  private updateOverworldChunkStreaming(camTx: number, camTy: number) {
    const curCx = Math.max(0, Math.min(CHUNK_GRID_W - 1, Math.floor(camTx / CHUNK_TILES)));
    const curCy = Math.max(0, Math.min(CHUNK_GRID_H - 1, Math.floor(camTy / CHUNK_TILES)));

    // Enqueue nearby sectors up to CHUNK_VISIBLE_RADIUS (2 sectors)
    for (let dy = -CHUNK_VISIBLE_RADIUS; dy <= CHUNK_VISIBLE_RADIUS; dy++) {
      for (let dx = -CHUNK_VISIBLE_RADIUS; dx <= CHUNK_VISIBLE_RADIUS; dx++) {
        const cx = curCx + dx;
        const cy = curCy + dy;
        if (cx < 0 || cy < 0 || cx >= CHUNK_GRID_W || cy >= CHUNK_GRID_H) continue;
        const key = `${cx},${cy}`;
        if (!this.worldChunks.has(key) && !this.chunkQueuedSet.has(key)) {
          this.chunkBuildQueue.push({ cx, cy, key });
          this.chunkQueuedSet.add(key);
        }
      }
    }

    let builtChunkNow = false;
    // Build at most 1 queued sector per frame (prioritizing closest to player)
    if (!this.starterChunksRunning && this.chunkBuildQueue.length > 0) {
      let bestIdx = 0;
      let bestScore = Infinity;
      for (let i = 0; i < this.chunkBuildQueue.length; i++) {
        const q = this.chunkBuildQueue[i];
        const distSq = (q.cx - curCx) * (q.cx - curCx) + (q.cy - curCy) * (q.cy - curCy);
        if (distSq < bestScore) {
          bestScore = distSq;
          bestIdx = i;
        }
      }
      // If FPS is dipping below ~34, only force-build immediate neighbor sectors (distSq <= 2)
      const shouldDeferOuter = this.currentFps < 34 && bestScore > 2 && (this.renderFrameCount & 1) === 1;
      if (!shouldDeferOuter) {
        const [next] = this.chunkBuildQueue.splice(bestIdx, 1);
        if (next) {
          this.chunkQueuedSet.delete(next.key);
          if (!this.worldChunks.has(next.key)) {
            this.buildWorldChunk(next.cx, next.cy);
            builtChunkNow = true;
          }
        }
      }
    }

    // Toggle sector visibility only when player moves across chunk boundaries or a new chunk built
    if (builtChunkNow || curCx !== this.lastChunkCx || curCy !== this.lastChunkCy) {
      this.lastChunkCx = curCx;
      this.lastChunkCy = curCy;
      this.visibleChunks.length = 0;
      for (const chunk of this.worldChunks.values()) {
        const dist = Math.max(Math.abs(chunk.cx - curCx), Math.abs(chunk.cy - curCy));
        const vis = dist <= CHUNK_VISIBLE_RADIUS;
        chunk.group.visible = vis;
        if (vis) {
          this.visibleChunks.push(chunk);
        }
      }
    }
  }

  private initNpcs(initialSimX: number, initialSimY: number) {
    const startWx = initialSimX * SIM_TO_3D;
    const startWz = initialSimY * SIM_TO_3D;
    this.pendingNpcs = WORLD_NPCS.map((npc, idx) => ({ npc, idx })).sort((a, b) => {
      const da = Math.hypot(
        (a.npc.tx + 0.5) * SIM_TILE_WORLD_UNITS - startWx,
        (a.npc.ty + 0.5) * SIM_TILE_WORLD_UNITS - startWz
      );
      const db = Math.hypot(
        (b.npc.tx + 0.5) * SIM_TILE_WORLD_UNITS - startWx,
        (b.npc.ty + 0.5) * SIM_TILE_WORLD_UNITS - startWz
      );
      return da - db;
    });
    // Build only the immediate nearest 4 NPCs at frame 0; stream remaining NPCs smoothly across frames
    const immediate = Math.min(4, this.pendingNpcs.length);
    for (let i = 0; i < immediate; i++) {
      const next = this.pendingNpcs.shift();
      if (next) this.buildQueuedNpc(next.npc, next.idx);
    }
  }

  private buildQueuedNpc(npc: NpcDefinition, idx: number) {
    if (this.npcEntries[idx]) return;
    const rig = buildNpcRig(npc);
    const wx = (npc.tx + 0.5) * SIM_TILE_WORLD_UNITS;
    const wz = (npc.ty + 0.5) * SIM_TILE_WORLD_UNITS;
    const groundY = getGroundHeightAtWorld(wx, wz);
    rig.root.position.set(wx, groundY, wz);
    rig.root.visible = false;

    const badgeText =
      npc.role === 'villager' ? '#e2e8f0' : npc.role === 'guard' ? '#fcd34d' : '#7dd3fc';
    const { texture, aspect } = createTextBadgeTexture(
      npc.name,
      badgeText,
      'rgba(10,14,20,0.86)',
      npc.role === 'villager' ? '#64748b' : npc.role === 'guard' ? '#f59e0b' : '#38bdf8',
      14
    );
    const nameSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false })
    );
    nameSprite.scale.set(0.42 * aspect, 0.42, 1);
    nameSprite.position.set(0, 2.45, 0);
    nameSprite.visible = false;
    rig.root.add(nameSprite);

    let guildIconSprite: THREE.Sprite | null = null;
    let floatingBook: THREE.Object3D | null = null;
    for (let c = 0; c < rig.root.children.length; c++) {
      const ch = rig.root.children[c];
      if (ch.userData?.isGuildFloatingIcon) {
        guildIconSprite = ch as THREE.Sprite;
        guildIconSprite.visible = false;
      } else if (ch.userData?.floatingBook) {
        floatingBook = ch;
      }
    }

    this.scene.add(rig.root);
    this.npcEntries[idx] = {
      rig,
      nameSprite,
      guildIconSprite,
      floatingBook,
      tx: npc.tx,
      ty: npc.ty,
      lastGroundY: groundY,
      cachedBadge: null,
      greetTimer: 0,
      wasNear: false,
      yawCurrent: 0,
    };
  }

  private initAmbientParticles() {
    const count = 180;
    this.ambientPositions = new Float32Array(count * 3);
    this.ambientSeeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      this.ambientPositions[i * 3] = (Math.random() - 0.5) * 44;
      this.ambientPositions[i * 3 + 1] = 0.4 + Math.random() * 6.5;
      this.ambientPositions[i * 3 + 2] = (Math.random() - 0.5) * 44;
      this.ambientSeeds[i] = Math.random() * 100;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.ambientPositions, 3));
    this.ambientMat = new THREE.PointsMaterial({
      size: 0.24,
      map: createSoftParticleTexture(),
      color: this.ambientColor,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.ambientPoints = new THREE.Points(geo, this.ambientMat);
    this.ambientPoints.frustumCulled = false;
    this.scene.add(this.ambientPoints);
  }

  private updateAmbientParticles(dt: number, worldTime: number) {
    if (!this.ambientPoints) return;
    const density = this.graphicsParams.particleDensity;
    if (density <= 0) {
      this.ambientPoints.visible = false;
      return;
    }
    this.ambientPoints.visible = true;
    const activeCount = Math.max(1, Math.floor(this.ambientSeeds.length * density));
    this.ambientPoints.geometry.setDrawRange(0, activeCount);

    let targetHex = 0x86efac; // Fireflies & butterflies in meadows/forest
    let riseSpeed = 0.22;
    if (this.currentBiome === 'frost' || this.currentBiome === 'tundra') {
      targetHex = 0xe0f2fe; // Snowflakes
      riseSpeed = -1.15;
    } else if (this.currentBiome === 'volcanic' || this.currentBiome === 'citadel' || this.currentBiome === 'abyss') {
      targetHex = this.currentBiome === 'abyss' ? 0xf43f5e : 0xfb923c; // Embers / crimson ash
      riseSpeed = 0.95;
    } else if (this.currentBiome === 'crystals' || this.currentBiome === 'ruin') {
      targetHex = 0xc084fc; // Crystal sparkles / arcane motes
      riseSpeed = 0.26;
    } else if (this.currentBiome === 'canyon') {
      targetHex = 0xfde047; // Wind leaves & sunlit motes
      riseSpeed = 0.14;
    } else if (this.currentBiome === 'lakes') {
      targetHex = 0x7dd3fc; // Waterfall mist & droplets
      riseSpeed = 0.34;
    } else if (this.currentBiome === 'city') {
      targetHex = 0xfde68a; // Warm lantern dust
      riseSpeed = 0.18;
    }
    _color.setHex(targetHex);
    this.ambientColor.lerp(_color, Math.min(1, dt * 3));

    const posAttr = this.ambientPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const baseHeight = this.getActiveGroundY(this.camFocusX, this.camFocusZ);
    for (let i = 0; i < activeCount; i++) {
      const seed = this.ambientSeeds[i];
      const idx = i * 3;
      let x = this.ambientPositions[idx] + Math.sin(worldTime * 0.75 + seed) * dt * 0.55;
      let y = this.ambientPositions[idx + 1] + riseSpeed * dt;
      let z = this.ambientPositions[idx + 2] + Math.cos(worldTime * 0.65 + seed * 1.3) * dt * 0.55;

      // Wrap relative to camera focus so particles stay uniformly distributed around player
      const dx = x - this.camFocusX;
      const dz = z - this.camFocusZ;
      if (dx > 22) x -= 44;
      else if (dx < -22) x += 44;
      if (dz > 22) z -= 44;
      else if (dz < -22) z += 44;

      if (y > baseHeight + 7.2) y = baseHeight + 0.3;
      else if (y < baseHeight + 0.2) y = baseHeight + 7.0;

      this.ambientPositions[idx] = x;
      this.ambientPositions[idx + 1] = y;
      this.ambientPositions[idx + 2] = z;
    }
    posAttr.needsUpdate = true;
  }

  private createGpuParticlePool(maxCount: number, texture: THREE.Texture): GpuParticlePool {
    const pos = new Float32Array(maxCount * 3);
    const vel = new Float32Array(maxCount * 3);
    const col = new Float32Array(maxCount * 3);
    const size = new Float32Array(maxCount);
    const age = new Float32Array(maxCount);
    const life = new Float32Array(maxCount);
    for (let i = 0; i < maxCount; i++) {
      pos[i * 3 + 1] = -9999;
      age[i] = 1;
      life[i] = 1;
    }
    const geo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(pos, 3);
    const colAttr = new THREE.BufferAttribute(col, 3);
    const sizeAttr = new THREE.BufferAttribute(size, 1);
    const ageAttr = new THREE.BufferAttribute(age, 1);
    const lifeAttr = new THREE.BufferAttribute(life, 1);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    colAttr.setUsage(THREE.DynamicDrawUsage);
    sizeAttr.setUsage(THREE.DynamicDrawUsage);
    ageAttr.setUsage(THREE.DynamicDrawUsage);
    lifeAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', posAttr);
    geo.setAttribute('aColor', colAttr);
    geo.setAttribute('aSize', sizeAttr);
    geo.setAttribute('aAge', ageAttr);
    geo.setAttribute('aLife', lifeAttr);

    const material = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: texture } },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAge;
        attribute float aLife;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float t = clamp(aAge / max(0.001, aLife), 0.0, 1.0);
          vColor = aColor;
          vAlpha = (1.0 - t) * (1.0 - t);
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (1.0 - 0.45 * t) * (260.0 / max(1.0, -mvPosition.z));
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          if (vAlpha <= 0.005) discard;
          vec4 tex = texture2D(uMap, gl_PointCoord);
          gl_FragColor = vec4(vColor * tex.rgb, tex.a * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const points = new THREE.Points(geo, material);
    points.frustumCulled = false;
    this.scene.add(points);

    return {
      points,
      material,
      maxCount,
      cursor: 0,
      pos,
      vel,
      col,
      size,
      age,
      life,
      posAttr,
      colAttr,
      sizeAttr,
      ageAttr,
      lifeAttr,
      staticDirty: false,
      aliveCount: 0,
    };
  }

  private initDynamicParticles() {
    this.sparkPool = this.createGpuParticlePool(800, createSparkParticleTexture());
    this.frostPool = this.createGpuParticlePool(240, createFrostParticleTexture());

    const swGeo = new THREE.RingGeometry(0.66, 1.0, 32);
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(swGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
      this.shockwavePool.push({ mesh, active: false, age: 0, maxAge: 0.4, maxRadius: 2.2 });
    }
  }

  private emitFromPool(
    pool: GpuParticlePool,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    size: number,
    life: number
  ) {
    const idx = pool.cursor;
    pool.cursor = (idx + 1) % pool.maxCount;
    if (pool.age[idx] >= pool.life[idx]) {
      pool.aliveCount++;
    }
    pool.staticDirty = true;
    const i3 = idx * 3;
    pool.pos[i3] = x;
    pool.pos[i3 + 1] = y;
    pool.pos[i3 + 2] = z;
    pool.vel[i3] = vx;
    pool.vel[i3 + 1] = vy;
    pool.vel[i3 + 2] = vz;
    _color.setHex(colorHex);
    pool.col[i3] = _color.r;
    pool.col[i3 + 1] = _color.g;
    pool.col[i3 + 2] = _color.b;
    pool.size[idx] = size;
    pool.age[idx] = 0;
    pool.life[idx] = life;
  }

  private emitSpark(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    size = 0.28,
    life = 0.45
  ) {
    const density = this.graphicsParams.particleDensity;
    if (density <= 0) return;
    if (density < 1 && Math.random() > density) return;
    this.emitFromPool(this.sparkPool, x, y, z, vx, vy, vz, colorHex, size, life);
  }

  private emitFrost(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    size = 0.32,
    life = 0.6
  ) {
    const density = this.graphicsParams.particleDensity;
    if (density <= 0) return;
    if (density < 1 && Math.random() > density) return;
    this.emitFromPool(this.frostPool, x, y, z, vx, vy, vz, colorHex, size, life);
  }

  private spawnShockwave(x: number, y: number, z: number, colorHex: number, maxRadius = 2.4) {
    if (this.graphicsParams.particleDensity <= 0) return;
    for (let i = 0; i < this.shockwavePool.length; i++) {
      const slot = this.shockwavePool[i];
      if (!slot.active) {
        slot.active = true;
        slot.age = 0;
        slot.maxAge = 0.36;
        slot.maxRadius = maxRadius;
        slot.mesh.position.set(x, y + 0.08, z);
        slot.mesh.scale.setScalar(0.25);
        slot.mesh.visible = true;
        (slot.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
        (slot.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85;
        return;
      }
    }
  }

  private updatePool(pool: GpuParticlePool, dt: number, gravity: number) {
    if (pool.aliveCount <= 0 && !pool.staticDirty) return;
    let anyDirty = false;
    for (let i = 0; i < pool.maxCount; i++) {
      const l = pool.life[i];
      if (pool.age[i] < l) {
        const nextAge = pool.age[i] + dt;
        pool.age[i] = nextAge;
        if (nextAge >= l) {
          pool.aliveCount = Math.max(0, pool.aliveCount - 1);
        }
        const i3 = i * 3;
        pool.vel[i3 + 1] += gravity * dt;
        pool.pos[i3] += pool.vel[i3] * dt;
        pool.pos[i3 + 1] += pool.vel[i3 + 1] * dt;
        pool.pos[i3 + 2] += pool.vel[i3 + 2] * dt;
        anyDirty = true;
      }
    }
    if (anyDirty) {
      pool.posAttr.needsUpdate = true;
      pool.ageAttr.needsUpdate = true;
    }
    if (pool.staticDirty) {
      pool.staticDirty = false;
      pool.colAttr.needsUpdate = true;
      pool.sizeAttr.needsUpdate = true;
      pool.lifeAttr.needsUpdate = true;
    }
  }

  private updateDynamicParticlesAndShockwaves(dt: number, worldTime: number) {
    this.updatePool(this.sparkPool, dt, 0.65);
    this.updatePool(this.frostPool, dt, -0.45);
    this.combatVfx.update(dt, worldTime);
    for (let i = 0; i < this.shockwavePool.length; i++) {
      const slot = this.shockwavePool[i];
      if (!slot.active) continue;
      slot.age += dt;
      const t = slot.age / slot.maxAge;
      if (t >= 1) {
        slot.active = false;
        slot.mesh.visible = false;
      } else {
        const ease = 1 - (1 - t) * (1 - t);
        slot.mesh.scale.setScalar(0.25 + ease * slot.maxRadius);
        (slot.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - t);
      }
    }
  }

  private updateDynamicPointLights(snapshot: GameSnapshot) {
    const poolLen = this.lightPool.length;
    if (poolLen === 0) return;

    const maxDistSq = 34 * 34;
    for (let i = 0; i < poolLen; i++) {
      this.lightBestDistSq[i] = maxDistSq;
      this.lightBestInt[i] = 0;
    }

    const consider = (
      wx: number,
      wy: number,
      wz: number,
      color: number,
      intensity: number,
      distance: number
    ) => {
      const dx = wx - this.camFocusX;
      const dz = wz - this.camFocusZ;
      const distSq = dx * dx + dz * dz;
      const last = poolLen - 1;
      if (distSq >= this.lightBestDistSq[last]) return;

      let insertAt = last;
      while (insertAt > 0 && distSq < this.lightBestDistSq[insertAt - 1]) {
        this.lightBestDistSq[insertAt] = this.lightBestDistSq[insertAt - 1];
        this.lightBestX[insertAt] = this.lightBestX[insertAt - 1];
        this.lightBestY[insertAt] = this.lightBestY[insertAt - 1];
        this.lightBestZ[insertAt] = this.lightBestZ[insertAt - 1];
        this.lightBestCol[insertAt] = this.lightBestCol[insertAt - 1];
        this.lightBestInt[insertAt] = this.lightBestInt[insertAt - 1];
        this.lightBestRange[insertAt] = this.lightBestRange[insertAt - 1];
        insertAt--;
      }
      this.lightBestDistSq[insertAt] = distSq;
      this.lightBestX[insertAt] = wx;
      this.lightBestY[insertAt] = wy;
      this.lightBestZ[insertAt] = wz;
      this.lightBestCol[insertAt] = color;
      this.lightBestInt[insertAt] = intensity;
      this.lightBestRange[insertAt] = distance;
    };

    if (this.activeDungeonId === null) {
      for (let s = 0; s < this.staticLightSources.length; s++) {
        const src = this.staticLightSources[s];
        if (Math.abs(src.wx - this.camFocusX) > 34 || Math.abs(src.wz - this.camFocusZ) > 34) continue;
        consider(src.wx, src.wy, src.wz, src.color, src.intensity, src.distance);
      }
      for (let cIdx = 0; cIdx < this.visibleChunks.length; cIdx++) {
        const chunkLights = this.visibleChunks[cIdx].lights;
        for (let lIdx = 0; lIdx < chunkLights.length; lIdx++) {
          const src = chunkLights[lIdx];
          if (Math.abs(src.wx - this.camFocusX) > 34 || Math.abs(src.wz - this.camFocusZ) > 34) continue;
          consider(src.wx, src.wy, src.wz, src.color, src.intensity, src.distance);
        }
      }

      for (let d = 0; d < snapshot.dungeons.length; d++) {
        const dg = snapshot.dungeons[d];
        const wx = (dg.tx + 0.5) * SIM_TILE_WORLD_UNITS;
        const wz = (dg.ty + 0.5) * SIM_TILE_WORLD_UNITS;
        _color.set(dg.color || '#e879f9');
        consider(wx, getGroundHeightAtWorld(wx, wz) + 2.4, wz, _color.getHex(), 3.6, 18);
      }
    } else {
      for (let t = 0; t < this.dungeonTorchEntries.length; t++) {
        const torch = this.dungeonTorchEntries[t];
        if (Math.abs(torch.wx - this.camFocusX) > 34 || Math.abs(torch.wz - this.camFocusZ) > 34) continue;
        const flicker =
          Math.sin(snapshot.time * 13.5 + torch.seed) * 0.36 +
          Math.cos(snapshot.time * 22.3 + torch.seed * 1.9) * 0.2;
        consider(torch.wx, 1.9, torch.wz, 0xff8c2b, 3.3 + flicker, 15.5);
      }
      for (const pair of this.dungeonChestGroups.values()) {
        if (!pair.closed.visible) continue;
        if (Math.abs(pair.wx - this.camFocusX) > 28 || Math.abs(pair.wz - this.camFocusZ) > 28) continue;
        consider(pair.wx, 1.0, pair.wz, 0xfbbf24, 1.85, 8.5);
      }
      if (this.dungeonBossChest && this.dungeonBossChest.rig.closed.visible) {
        const bc = this.dungeonBossChest;
        consider(bc.wx, 1.5, bc.wz, bc.unlocked ? 0xfbbf24 : 0xef4444, bc.unlocked ? 3.4 : 2.6, 13);
      }
      if (this.activeDungeonPortalPos?.open) {
        const wx = (this.activeDungeonPortalPos.tx + 0.5) * SIM_TILE_WORLD_UNITS;
        const wz = (this.activeDungeonPortalPos.ty + 0.5) * SIM_TILE_WORLD_UNITS;
        _color.set(this.activeDungeonPortalPos.color);
        consider(wx, 2.4, wz, _color.getHex(), 4.2, 20);
      }
    }

    // Dedicated dynamic glow around Bosses
    for (let eIdx = 0; eIdx < snapshot.enemies.length; eIdx++) {
      const en = snapshot.enemies[eIdx];
      if (!en.isBoss || (en.dungeonId ?? null) !== this.activeDungeonId) continue;
      const ex = en.x * SIM_TO_3D;
      const ez = en.y * SIM_TO_3D;
      if (Math.abs(ex - this.camFocusX) > 34 || Math.abs(ez - this.camFocusZ) > 34) continue;
      const bossHex =
        en.type === 'demon_king' || en.spellElement === 'fire'
          ? 0xff4d1c
          : en.spellElement === 'ice'
          ? 0x38bdf8
          : en.spellElement === 'lightning'
          ? 0xfacc15
          : en.spellElement === 'wind'
          ? 0x34d399
          : 0xc084fc;
      consider(ex, this.getActiveGroundY(ex, ez) + (en.z ?? 0) * SIM_TO_3D + 2.0, ez, bossHex, 3.8, 17);
    }

    for (let b = 0; b < snapshot.deathBags.length; b++) {
      const bag = snapshot.deathBags[b];
      if ((bag.dungeonId ?? null) !== this.activeDungeonId) continue;
      const bx = bag.x * SIM_TO_3D;
      const bz = bag.y * SIM_TO_3D;
      consider(bx, this.getActiveGroundY(bx, bz) + 1.0, bz, 0xf59e0b, 2.6, 12);
    }

    const camTx = Math.floor(this.camFocusX / SIM_TILE_WORLD_UNITS);
    const camTy = Math.floor(this.camFocusZ / SIM_TILE_WORLD_UNITS);
    const inSafeCity = this.activeDungeonId === null && getSafeCityAt(camTx, camTy) !== null;
    const activeLightLimit = inSafeCity ? Math.min(poolLen, 2) : poolLen;

    for (let k = 0; k < poolLen; k++) {
      const pl = this.lightPool[k];
      if (k < activeLightLimit && this.lightBestInt[k] > 0) {
        pl.visible = true;
        pl.position.set(this.lightBestX[k], this.lightBestY[k], this.lightBestZ[k]);
        pl.color.setHex(this.lightBestCol[k]);
        pl.intensity = this.lightBestInt[k];
        pl.distance = this.lightBestRange[k];
      } else {
        pl.visible = false;
        pl.intensity = 0;
      }
    }
  }

  public snapCameraTo(simX: number, simY: number) {
    this.camFocusX = simX * SIM_TO_3D;
    this.camFocusZ = simY * SIM_TO_3D;
    this.focusInitialized = true;
    this.lastCamTx = -9999;
    this.lastChunkCx = -999;
    this.lastChunkCy = -999;
    this.lastNearSnapX = -99999;
    this.lastNearSnapZ = -99999;
    this.lastFarSnapX = -99999;
    this.lastFarSnapZ = -99999;
    if (this.activeDungeonId === null && this.overworldTerrainGroup) {
      this.updateOverworldTerrainWindow(this.camFocusX, this.camFocusZ);
    }
  }

  public rotateCamera(dYaw: number, dPitch: number) {
    this.yaw += dYaw;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dPitch, -0.95, 0.75);
  }

  public toggleFlashlight(): boolean {
    this.flashlightEnabled = !this.flashlightEnabled;
    this.flashlight.visible = this.flashlightEnabled;
    return this.flashlightEnabled;
  }

  public setViewMode(mode: CameraViewMode): void {
    this.viewMode = mode;
    if (this.fpRig && mode === 'third') {
      this.fpRig.root.visible = false;
    }
  }

  public getViewMode(): CameraViewMode {
    return this.viewMode;
  }

  public toggleViewMode(): CameraViewMode {
    this.setViewMode(this.viewMode === 'first' ? 'third' : 'first');
    return this.viewMode;
  }

  private isCameraBlockedAt(wx3d: number, wz3d: number): boolean {
    const tx = Math.floor(wx3d / SIM_TILE_WORLD_UNITS);
    const ty = Math.floor(wz3d / SIM_TILE_WORLD_UNITS);
    if (tx < 0 || ty < 0 || tx >= this.map.width || ty >= this.map.height) return true;
    const t = this.map.tiles[ty * this.map.width + tx];
    return t === TILE_WALL || t === TILE_MOUNTAIN;
  }

  private getActiveGroundY(wx: number, wz: number): number {
    if (this.activeDungeonId !== null) return 0;
    const h = getTerrainHeight(wx, wz);
    const tx = Math.floor(wx * 0.5);
    const ty = Math.floor(wz * 0.5);
    if (tx >= 0 && ty >= 0 && tx < this.overworldMap.width && ty < this.overworldMap.height) {
      if (this.overworldMap.tiles[ty * this.overworldMap.width + tx] === TILE_BRIDGE) {
        return Math.max(h, OCEAN_WATER_Y + 0.3);
      }
    }
    return h;
  }

  private clearDungeonProps() {
    for (const pair of this.dungeonChestGroups.values()) {
      this.scene.remove(pair.closed);
      this.scene.remove(pair.open);
      disposeGroupMaterials(pair.closed);
      disposeGroupMaterials(pair.open);
    }
    this.dungeonChestGroups.clear();

    if (this.dungeonBossChest) {
      const bc = this.dungeonBossChest;
      this.scene.remove(bc.rig.closed);
      this.scene.remove(bc.rig.open);
      disposeGroupMaterials(bc.rig.closed);
      disposeGroupMaterials(bc.rig.open);
      bc.rig.sealGroup.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      bc.rig.auraRing.geometry.dispose();
      bc.lockedTexture.dispose();
      bc.unlockedTexture.dispose();
      bc.labelSprite.material.dispose();
      this.dungeonBossChest = null;
    }

    for (const torch of this.dungeonTorchEntries) {
      this.scene.remove(torch.group);
      disposeGroupMaterials(torch.group);
    }
    this.dungeonTorchEntries = [];

    if (this.dungeonExitPortal) {
      this.scene.remove(this.dungeonExitPortal.group);
      disposeGroupMaterials(this.dungeonExitPortal.group);
      (this.dungeonExitPortal.labelSprite.material as THREE.SpriteMaterial).map?.dispose();
      this.dungeonExitPortal.labelSprite.material.dispose();
      this.dungeonExitPortal = null;
    }
  }

  private syncWorldDimension(snapshot: GameSnapshot, leadHero: PlayerEntity | undefined) {
    const targetDngId = leadHero?.activeDungeonId ?? null;
    const dng: DungeonInstance | null = targetDngId
      ? snapshot.dungeons.find((d) => d.id === targetDngId) ?? null
      : null;
    const targetKey = dng ? `${dng.id}:${dng.floor}` : null;

    if (
      dng &&
      dng.portalOpen &&
      dng.nextPortalTx !== undefined &&
      dng.nextPortalTy !== undefined
    ) {
      this.activeDungeonPortalPos = {
        tx: dng.nextPortalTx,
        ty: dng.nextPortalTy,
        color: dng.color || '#e879f9',
        open: true,
      };
    } else {
      this.activeDungeonPortalPos = null;
    }

    if (targetKey === this.activeDungeonKey) {
      return;
    }

    this.clearDungeonProps();

    if (dng) {
      const layout = generateDungeonLayout(dng.seed ?? 1, dng.zoneId, dng.floor, dng.maxFloors);
      this.map = layout.map;
      this.activeDungeonId = dng.id;
      this.activeDungeonKey = targetKey;
      this.activeDungeonBiome = layout.biome;

      for (const k of layout.chestKeys) {
        const [cx, cy] = k.split(',').map(Number);
        const closed = buildChestMesh(cx, cy, false);
        const open = buildChestMesh(cx, cy, true);
        const wx = (cx + 0.5) * SIM_TILE_WORLD_UNITS;
        const wz = (cy + 0.5) * SIM_TILE_WORLD_UNITS;
        closed.position.y = 0;
        open.position.y = 0;
        open.visible = false;
        this.dungeonChestGroups.set(`${dng.id}:${dng.floor}:${k}`, { closed, open, wx, wz });
        this.scene.add(closed);
        this.scene.add(open);
      }

      if (layout.bossChestSpot) {
        const bx = layout.bossChestSpot.tx;
        const by = layout.bossChestSpot.ty;
        const rig = buildBossChestMesh(bx, by);
        const unlocked = Boolean(dng.bossChestUnlocked);
        rig.sealGroup.visible = !unlocked;
        if (unlocked) {
          rig.lockGemMat.color.setHex(0xfef08a);
          rig.lockGemMat.emissive.setHex(0xfbbf24);
          rig.trimMat.emissiveIntensity = 1.25;
          (rig.auraRing.material as THREE.MeshBasicMaterial).color.setHex(0xfbbf24);
        }
        const lockedBadge = createTextBadgeTexture(
          'Cofre del Jefe · Derrota al Jefe para desbloquear',
          '#fecaca',
          'rgba(24,8,12,0.92)',
          '#ef4444',
          14
        );
        const unlockedBadge = createTextBadgeTexture(
          'Cofre del Jefe Desbloqueado',
          '#fef08a',
          'rgba(22,16,6,0.92)',
          '#fbbf24',
          15
        );
        const labelSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: unlocked ? unlockedBadge.texture : lockedBadge.texture,
            transparent: true,
            depthWrite: false,
          })
        );
        const curAspect = unlocked ? unlockedBadge.aspect : lockedBadge.aspect;
        labelSprite.scale.set(0.56 * curAspect, 0.56, 1);
        labelSprite.position.set(0, 2.35, 0);
        rig.closed.add(labelSprite);
        this.scene.add(rig.closed);
        this.scene.add(rig.open);
        this.dungeonBossChest = {
          rig,
          labelSprite,
          lockedTexture: lockedBadge.texture,
          unlockedTexture: unlockedBadge.texture,
          unlocked,
          wx: (bx + 0.5) * SIM_TILE_WORLD_UNITS,
          wz: (by + 0.5) * SIM_TILE_WORLD_UNITS,
          fullKey: `${dng.id}:${dng.floor}:${bx},${by}`,
        };
      }

      // Wall-mounted flickering torches spaced through corridors and boss chambers
      const occupiedProps = new Set<string>(layout.chestKeys);
      if (layout.bossChestSpot) {
        occupiedProps.add(`${layout.bossChestSpot.tx},${layout.bossChestSpot.ty}`);
      }
      const torchCells = new Set<string>();
      const dW = layout.map.width;
      const dH = layout.map.height;
      const tiles = layout.map.tiles;
      for (let ty = 2; ty < dH - 2; ty++) {
        for (let tx = 2; tx < dW - 2; tx++) {
          const t = tiles[ty * dW + tx];
          if (t === TILE_WALL || t === TILE_LAVA || t === TILE_WATER) continue;
          if (occupiedProps.has(`${tx},${ty}`)) continue;
          if (Math.abs(tx - layout.nextPortalTx) <= 2 && Math.abs(ty - layout.nextPortalTy) <= 2) continue;
          const cellKey = `${Math.floor(tx / 6)},${Math.floor(ty / 6)}`;
          if (torchCells.has(cellKey)) continue;
          let ox = 0;
          let oz = 0;
          if (tiles[ty * dW + (tx - 1)] === TILE_WALL) ox = -0.72;
          else if (tiles[ty * dW + (tx + 1)] === TILE_WALL) ox = 0.72;
          else if (tiles[(ty - 1) * dW + tx] === TILE_WALL) oz = -0.72;
          else if (tiles[(ty + 1) * dW + tx] === TILE_WALL) oz = 0.72;
          else continue;

          torchCells.add(cellKey);
          const torchGroup = buildDungeonTorchMesh(tx, ty, ox, oz);
          const wx = (tx + 0.5) * SIM_TILE_WORLD_UNITS + ox;
          const wz = (ty + 0.5) * SIM_TILE_WORLD_UNITS + oz;
          this.scene.add(torchGroup);
          this.dungeonTorchEntries.push({
            group: torchGroup,
            wx,
            wz,
            seed: ((tx * 37 + ty * 91) % 628) / 100,
          });
        }
      }

      const ptx = dng.nextPortalTx ?? layout.nextPortalTx;
      const pty = dng.nextPortalTy ?? layout.nextPortalTy;
      const portalGroup = buildDungeonPortalMesh({ ...dng, tx: ptx, ty: pty });
      portalGroup.position.y = 0;
      const labelTxt =
        dng.floor < dng.maxFloors
          ? `[G] Siguiente Piso (${dng.floor + 1}/${dng.maxFloors})`
          : `[G] Salir de Mazmorra`;
      const { texture, aspect } = createTextBadgeTexture(
        labelTxt,
        '#f8fafc',
        'rgba(10,14,20,0.9)',
        dng.color || '#e879f9',
        15
      );
      const labelSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false })
      );
      labelSprite.scale.set(0.64 * aspect, 0.64, 1);
      labelSprite.position.set(0, 5.1, 0);
      portalGroup.add(labelSprite);
      portalGroup.visible = Boolean(dng.portalOpen);
      this.scene.add(portalGroup);
      this.dungeonExitPortal = {
        group: portalGroup,
        labelSprite,
        wx: (ptx + 0.5) * SIM_TILE_WORLD_UNITS,
        wz: (pty + 0.5) * SIM_TILE_WORLD_UNITS,
      };
    } else {
      this.map = this.overworldMap;
      this.activeDungeonId = null;
      this.activeDungeonKey = null;
      this.activeDungeonBiome = null;
    }

    const showOverworld = this.activeDungeonId === null;
    if (this.overworldTerrainGroup) {
      this.overworldTerrainGroup.visible = showOverworld;
    }
    if (this.overworldPropsGroup) {
      this.overworldPropsGroup.visible = showOverworld;
    }
    for (const inst of Object.values(this.tileLayers)) {
      inst.visible = !showOverworld;
    }
    if (!showOverworld) {
      for (const npcEntry of this.npcEntries) {
        if (npcEntry) npcEntry.rig.root.visible = false;
      }
    } else {
      this.lastNearSnapX = -99999;
      this.lastNearSnapZ = -99999;
      this.lastFarSnapX = -99999;
      this.lastFarSnapZ = -99999;
    }

    this.lastCamTx = -9999;
    this.lastCamTy = -9999;
    if (leadHero) {
      this.snapCameraTo(leadHero.x, leadHero.y);
    }
  }

  public getAimWorld(ndcX: number, ndcY: number): { x: number; y: number } | null {
    _ndc.set(ndcX, ndcY);
    _raycaster.setFromCamera(_ndc, this.camera);
    const hit = _raycaster.ray.intersectPlane(_groundPlane, _hitPoint);
    if (!hit) return null;
    const simX = THREE.MathUtils.clamp(hit.x / SIM_TO_3D, 0, this.map.width * TILE_SIZE);
    const simY = THREE.MathUtils.clamp(hit.z / SIM_TO_3D, 0, this.map.height * TILE_SIZE);
    return { x: simX, y: simY };
  }

  /**
   * Computes the First-Person crosshair aim point in 3D simulation world coordinates (x, y, z).
   * Snaps directly to any enemy (including flying monsters) under the crosshair ray,
   * otherwise uses ground raycast when looking downward or 3D forward ray projection.
   */
  public getFirstPersonAimWorld(
    playerX: number,
    playerY: number
  ): { x: number; y: number; z: number } {
    _ndc.set(0, 0);
    _raycaster.setFromCamera(_ndc, this.camera);
    const origin = _raycaster.ray.origin;
    const dir = _raycaster.ray.direction;

    const enemies = this.lastSnapshot?.enemies ?? [];
    const p3x = playerX * SIM_TO_3D;
    const p3z = playerY * SIM_TO_3D;
    const pGroundY = this.getActiveGroundY(p3x, p3z);
    _heroCenter3.set(p3x, pGroundY + 1.25, p3z);
    const camToHeroAlongRay =
      this.viewMode === 'third'
        ? Math.max(0, _toTarget.subVectors(_heroCenter3, origin).dot(dir))
        : 0;

    let bestEnemy: EnemyEntity | null = null;
    let bestCamDistSq = (52 + camToHeroAlongRay) * (52 + camToHeroAlongRay);
    let bestCenterZ = 24;

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if ((e.dungeonId ?? null) !== this.activeDungeonId) continue;
      const ex = e.x * SIM_TO_3D;
      const ez = e.y * SIM_TO_3D;
      const hdx = ex - p3x;
      const hdz = ez - p3z;
      if (hdx * hdx + hdz * hdz > 3136) continue;
      const groundY = this.getActiveGroundY(ex, ez);
      const centerZ =
        (e.z ?? 0) +
        (e.isFlying ? 18 : e.type === 'demon_king' ? 48 : e.isBoss ? 34 : 24);
      const ey = groundY + centerZ * SIM_TO_3D;
      _enemyCenter.set(ex, ey, ez);

      // Ignore targets behind the camera or behind the hero in third-person view
      _toTarget.subVectors(_enemyCenter, origin);
      if (_toTarget.dot(dir) <= camToHeroAlongRay + 0.15) continue;

      const camDistSq = _toTarget.lengthSq();
      if (camDistSq > bestCamDistSq) continue;

      const hitRadius =
        e.type === 'demon_king'
          ? 1.95
          : e.isBoss
          ? 1.5
          : e.isFlying
          ? 1.32
          : 0.96;
      if (_raycaster.ray.distanceSqToPoint(_enemyCenter) <= hitRadius * hitRadius) {
        bestCamDistSq = camDistSq;
        bestEnemy = e;
        bestCenterZ = centerZ;
      }
    }

    if (bestEnemy) {
      return {
        x: THREE.MathUtils.clamp(bestEnemy.x, 0, this.map.width * TILE_SIZE),
        y: THREE.MathUtils.clamp(bestEnemy.y, 0, this.map.height * TILE_SIZE),
        z: THREE.MathUtils.clamp(bestCenterZ, 6, 280),
      };
    }

    if (dir.y < -0.01) {
      const tStart = Math.max(0.9, camToHeroAlongRay + 0.75);
      const tEnd = camToHeroAlongRay + 26;
      let prevT = tStart;
      for (let t = tStart; t <= tEnd; t += 0.85) {
        const rayX = origin.x + dir.x * t;
        const rayY = origin.y + dir.y * t;
        const rayZ = origin.z + dir.z * t;
        if (rayY <= this.getActiveGroundY(rayX, rayZ) + 0.04) {
          let lo = prevT;
          let hi = t;
          for (let it = 0; it < 3; it++) {
            const mid = (lo + hi) * 0.5;
            const mx = origin.x + dir.x * mid;
            const my = origin.y + dir.y * mid;
            const mz = origin.z + dir.z * mid;
            if (my <= this.getActiveGroundY(mx, mz) + 0.04) hi = mid;
            else lo = mid;
          }
          const simX = (origin.x + dir.x * hi) / SIM_TO_3D;
          const simY = (origin.z + dir.z * hi) / SIM_TO_3D;
          const dist = Math.hypot(simX - playerX, simY - playerY);
          if (dist >= 14 && dist <= 520) {
            return {
              x: THREE.MathUtils.clamp(simX, 0, this.map.width * TILE_SIZE),
              y: THREE.MathUtils.clamp(simY, 0, this.map.height * TILE_SIZE),
              z: 4,
            };
          }
          break;
        }
        prevT = t;
      }
    }

    if (dir.y < -0.025) {
      const playerGroundY = this.getActiveGroundY(playerX * SIM_TO_3D, playerY * SIM_TO_3D);
      _groundPlane.constant = -playerGroundY;
      const hit = _raycaster.ray.intersectPlane(_groundPlane, _hitPoint);
      _groundPlane.constant = 0;
      if (hit) {
        const simX = hit.x / SIM_TO_3D;
        const simY = hit.z / SIM_TO_3D;
        const dist = Math.hypot(simX - playerX, simY - playerY);
        if (dist >= 16 && dist <= 480) {
          return {
            x: THREE.MathUtils.clamp(simX, 0, this.map.width * TILE_SIZE),
            y: THREE.MathUtils.clamp(simY, 0, this.map.height * TILE_SIZE),
            z: 4,
          };
        }
      }
    }

    // Forward 3D projection along crosshair pitch/yaw (supports aiming up at dragons/ravens)
    const projDist3 = camToHeroAlongRay + 11.5;
    const px = origin.x + dir.x * projDist3;
    const py = origin.y + dir.y * projDist3;
    const pz = origin.z + dir.z * projDist3;
    const hitGroundY = this.getActiveGroundY(px, pz);
    const simZ = THREE.MathUtils.clamp((py - hitGroundY) / SIM_TO_3D, 8, 900);
    return {
      x: THREE.MathUtils.clamp(px / SIM_TO_3D, 0, this.map.width * TILE_SIZE),
      y: THREE.MathUtils.clamp(pz / SIM_TO_3D, 0, this.map.height * TILE_SIZE),
      z: simZ,
    };
  }

  /**
   * Returns the normalized 3D crosshair ray direction mapped to simulation axes (x, y = horizontal ground, z = elevation).
   */
  public getCameraRayDir(): { x: number; y: number; z: number } {
    this.camera.getWorldDirection(_camForward);
    return { x: _camForward.x, y: _camForward.z, z: _camForward.y };
  }

  /**
   * Checks what enemy, NPC, or dropped death backpack the FPS crosshair is centered over.
   */
  public getCrosshairTarget(
    snapshot: GameSnapshot,
    primaryId: string | undefined
  ): CrosshairTargetInfo | null {
    const hero = snapshot.players.find((p) => p.id === primaryId);
    if (!hero || hero.respawnTimer > 0) return null;
    const heroDngId = hero.activeDungeonId ?? null;

    this.camera.getWorldDirection(_camForward);
    const camPos = this.camera.position;
    const h3x = hero.x * SIM_TO_3D;
    const h3z = hero.y * SIM_TO_3D;
    const heroGroundY = heroDngId ? 0 : getGroundHeightAtWorld(h3x, h3z);
    _heroCenter3.set(h3x, heroGroundY + (hero.z ?? 0) * SIM_TO_3D + 1.25, h3z);
    const camToHeroAlongRay =
      this.viewMode === 'third'
        ? Math.max(0, _toTarget.subVectors(_heroCenter3, camPos).dot(_camForward))
        : 0;

    let bestScore = Infinity;
    let bestTarget: CrosshairTargetInfo | null = null;

    // 1. Check nearby Death Bags within 14 tiles
    for (const bag of snapshot.deathBags) {
      if ((bag.dungeonId ?? null) !== heroDngId) continue;
      const bx = bag.x * SIM_TO_3D;
      const bz = bag.y * SIM_TO_3D;
      const dx = bx - h3x;
      const dz = bz - h3z;
      const heroDistSq = dx * dx + dz * dz;
      if (heroDistSq > 784) continue;
      const by = (heroDngId ? 0 : getGroundHeightAtWorld(bx, bz)) + 0.42;
      _toTarget.set(bx - camPos.x, by - camPos.y, bz - camPos.z);
      const dist3 = _toTarget.length();
      if (dist3 < 0.3) continue;
      const heroDist3 = Math.sqrt(heroDistSq);
      _toTarget.divideScalar(dist3);
      const dot = _toTarget.dot(_camForward);
      if (dot * dist3 > camToHeroAlongRay + 0.1 && dot > 0.94 && dist3 < bestScore) {
        bestScore = dist3;
        bestTarget = {
          kind: 'death_bag',
          id: bag.id,
          label: `Mochila de ${bag.ownerName}`,
          distanceTiles: heroDist3 / SIM_TILE_WORLD_UNITS,
        };
      }
    }

    // 2. Check nearby Wild Herbs within 7.5 tiles (overworld only)
    if (!heroDngId) {
      for (const h of snapshot.herbs) {
        const hx = h.x * SIM_TO_3D;
        const hz = h.y * SIM_TO_3D;
        const dx = hx - h3x;
        const dz = hz - h3z;
        const heroDistSq = dx * dx + dz * dz;
        if (heroDistSq > 225) continue;
        const hy = getGroundHeightAtWorld(hx, hz) + 0.48;
        _toTarget.set(hx - camPos.x, hy - camPos.y, hz - camPos.z);
        const dist3 = _toTarget.length();
        if (dist3 < 0.25) continue;
        const heroDist3 = Math.sqrt(heroDistSq);
        _toTarget.divideScalar(dist3);
        const dot = _toTarget.dot(_camForward);
        if (dot * dist3 > camToHeroAlongRay + 0.1 && dot > 0.92 && dist3 < bestScore) {
          bestScore = dist3;
          bestTarget = {
            kind: 'herb',
            id: h.id,
            label: CRAFTING_MATERIALS[h.kind].name,
            distanceTiles: heroDist3 / SIM_TILE_WORLD_UNITS,
          };
        }
      }
    }

    // 2b. Check nearby Ground Loot drops within 8 tiles
    for (const loot of snapshot.groundLoot) {
      if ((loot.dungeonId ?? null) !== heroDngId) continue;
      const lx = loot.x * SIM_TO_3D;
      const lz = loot.y * SIM_TO_3D;
      const dx = lx - h3x;
      const dz = lz - h3z;
      const heroDistSq = dx * dx + dz * dz;
      if (heroDistSq > 256) continue;
      const ly = (heroDngId ? 0 : getGroundHeightAtWorld(lx, lz)) + 0.56;
      _toTarget.set(lx - camPos.x, ly - camPos.y, lz - camPos.z);
      const dist3 = _toTarget.length();
      if (dist3 < 0.25) continue;
      const heroDist3 = Math.sqrt(heroDistSq);
      _toTarget.divideScalar(dist3);
      const dot = _toTarget.dot(_camForward);
      if (dot * dist3 > camToHeroAlongRay + 0.1 && dot > 0.92 && dist3 < bestScore) {
        bestScore = dist3;
        const lootLabel = loot.item
          ? loot.item.name
          : loot.skillBookId
          ? `Tomo: ${getSkillById(loot.skillBookId)?.name ?? ''}`
          : loot.potionKind
          ? POTION_META[loot.potionKind].name
          : loot.materialId
          ? CRAFTING_MATERIALS[loot.materialId].name
          : loot.etherCoins
          ? `${loot.etherCoins} Áureo(s)`
          : `${loot.gold ?? 0} Oro`;
        bestTarget = {
          kind: 'ground_loot',
          id: loot.id,
          label: lootLabel,
          distanceTiles: heroDist3 / SIM_TILE_WORLD_UNITS,
        };
      }
    }

    // 3. Check nearby NPCs within 10 tiles (overworld only)
    if (!heroDngId) {
      for (let i = 0; i < WORLD_NPCS.length; i++) {
        const npc = WORLD_NPCS[i];
        const entry = this.npcEntries[i];
        if (!entry || !entry.rig.root.visible) continue;
        const nx = entry.rig.root.position.x;
        const nz = entry.rig.root.position.z;
        const dx = nx - h3x;
        const dz = nz - h3z;
        const heroDistSq = dx * dx + dz * dz;
        if (heroDistSq > 256) continue;
        const ny = entry.rig.root.position.y + 1.25;
        _toTarget.set(nx - camPos.x, ny - camPos.y, nz - camPos.z);
        const dist3 = _toTarget.length();
        if (dist3 < 0.3) continue;
        const heroDist3 = Math.sqrt(heroDistSq);
        _toTarget.divideScalar(dist3);
        const dot = _toTarget.dot(_camForward);
        if (dot * dist3 > camToHeroAlongRay + 0.1 && dot > 0.94 && dist3 < bestScore) {
          bestScore = dist3;
          bestTarget = {
            kind: 'npc',
            id: npc.id,
            label: npc.name,
            distanceTiles: heroDist3 / SIM_TILE_WORLD_UNITS,
          };
        }
      }
    }

    // 4. Check enemies within 26 tiles (including aerial height z)
    for (const e of snapshot.enemies) {
      if ((e.dungeonId ?? null) !== heroDngId) continue;
      const ex = e.x * SIM_TO_3D;
      const ez = e.y * SIM_TO_3D;
      const dx = ex - h3x;
      const dz = ez - h3z;
      const heroDistSq = dx * dx + dz * dz;
      if (heroDistSq > 2704) continue;
      const groundY = heroDngId ? 0 : getGroundHeightAtWorld(ex, ez);
      const centerZ =
        (e.z ?? 0) +
        (e.isFlying ? 18 : e.type === 'demon_king' ? 48 : e.isBoss ? 34 : 24);
      const targetY = groundY + centerZ * SIM_TO_3D;
      _toTarget.set(ex - camPos.x, targetY - camPos.y, ez - camPos.z);
      const dist3 = _toTarget.length();
      if (dist3 < 0.25) continue;
      const heroDist3 = Math.sqrt(heroDistSq);
      _toTarget.divideScalar(dist3);
      const dot = _toTarget.dot(_camForward);
      const minDot = e.isBoss || e.isFlying ? 0.915 : 0.955;
      if (dot * dist3 > camToHeroAlongRay + 0.1 && dot > minDot && dist3 < bestScore) {
        bestScore = dist3;
        bestTarget = {
          kind: 'enemy',
          id: e.id,
          label: `${e.isFlying ? 'Aéreo · ' : ''}${e.name} · Nv.${e.level}`,
          hp: e.hp,
          maxHp: e.maxHp,
          isBoss: e.isBoss,
          distanceTiles: heroDist3 / SIM_TILE_WORLD_UNITS,
        };
      }
    }

    return bestTarget;
  }

  public resize() {
    if (!this.resizeDirty) return;
    this.resizeDirty = false;
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width));
    const h = Math.max(200, Math.floor(rect.height));
    this.cachedContainerW = w;
    this.cachedContainerH = h;
    const pr = this.graphicsParams.pixelRatio;
    if (
      this.renderer.domElement.width !== Math.round(w * pr) ||
      this.renderer.domElement.height !== Math.round(h * pr)
    ) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(pr);
      this.renderer.setSize(w, h, false);
      if (this.composer) {
        this.composer.setPixelRatio(pr);
        this.composer.setSize(w, h);
        if (this.bloomPass) {
          this.bloomPass.setSize(Math.max(128, Math.floor(w * 0.5)), Math.max(128, Math.floor(h * 0.5)));
        }
      }
      const bokehUniforms = this.bokehPass?.uniforms as Record<string, THREE.IUniform> | undefined;
      if (bokehUniforms?.aspect) {
        bokehUniforms.aspect.value = this.camera.aspect;
      }
    }
  }

  private rebuildTerrainWindow(centerTx: number, centerTy: number) {
    const counts: Record<string, number> = {};
    for (const k of Object.keys(this.tileLayers)) counts[k] = 0;

    const addInst = (
      layer: string,
      x: number,
      y: number,
      z: number,
      sx = 1,
      sy = 1,
      sz = 1,
      rotY = 0,
      tint?: number
    ) => {
      const mesh = this.tileLayers[layer];
      if (!mesh) return;
      const idx = counts[layer];
      if (idx >= mesh.instanceMatrix.count) return;
      _dummy.position.set(x, y, z);
      _dummy.rotation.set(0, rotY, 0);
      _dummy.scale.set(sx, sy, sz);
      _dummy.updateMatrix();
      mesh.setMatrixAt(idx, _dummy.matrix);
      if (tint !== undefined) {
        _color.setHex(tint);
        mesh.setColorAt(idx, _color);
      }
      counts[layer] = idx + 1;
    };

    const grassVariations = [0xffffff, 0xf3fae8, 0xe6f5dc, 0xfbf7e4];
    const stoneVariations = [0xffffff, 0xf2f7fc, 0xe8eef5, 0xfbf8f0];
    const frostVariations = [0xffffff, 0xeaf6ff, 0xf2fbff, 0xddf0ff];
    const volcanicVariations = [0xffffff, 0xfbeae5, 0xf3ddd6, 0xf9e5dc];
    const tuftVariations = [0x82c456, 0x67a846, 0x99d668, 0x7ab84e];
    const oakFoliageVariations = [0xffffff, 0xe8f8d8, 0xf7e09c, 0xd8f3dc];
    const mushroomCapColors = [0x38bdf8, 0x2dd4bf, 0x67e8f9, 0xa7f3d0];
    const crystalColors = [0xc084fc, 0x38bdf8, 0xe879f9, 0x818cf8];

    const inDungeon = this.activeDungeonId !== null;
    const vegOn = this.graphicsParams.vegetationEnabled;
    const farVegOn = this.graphicsParams.farVegetationEnabled;
    const minTx = Math.max(0, centerTx - WINDOW_RADIUS);
    const maxTx = Math.min(this.map.width - 1, centerTx + WINDOW_RADIUS);
    const minTy = Math.max(0, centerTy - WINDOW_RADIUS);
    const maxTy = Math.min(this.map.height - 1, centerTy + WINDOW_RADIUS);

    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const tile = this.map.tiles[ty * this.map.width + tx];
        const tileDist = Math.hypot(tx - centerTx, ty - centerTy);
        const allowDetailVeg = vegOn && (farVegOn || tileDist <= 15);
        const wx = (tx + 0.5) * SIM_TILE_WORLD_UNITS;
        const wz = (ty + 0.5) * SIM_TILE_WORLD_UNITS;
        const elev = inDungeon ? 0 : getTerrainHeight(wx, wz);
        const topOffsetY = elev - 2.2;
        const h = Math.abs((tx * 73856093) ^ (ty * 19349663));
        const rotQ = (h & 3) * (Math.PI / 2);
        const dBiome = inDungeon ? null : getDetailedBiomeAt(tx, ty);
        const zoneBiome = inDungeon
          ? this.activeDungeonBiome ?? 'ruin'
          : dBiome === 'tundra'
          ? 'frost'
          : dBiome === 'volcanic' || dBiome === 'abyss'
          ? 'volcanic'
          : dBiome === 'canyon' || dBiome === 'crystals'
          ? 'ruin'
          : 'grass';

        if (tile === TILE_WATER) {
          if (inDungeon) {
            addInst('water', wx, -0.34, wz);
          } else if (
            allowDetailVeg &&
            dBiome === 'lakes' &&
            h % 19 === 0 &&
            Math.hypot(tx - MIRROR_LAKE_LOWER.cx, ty - MIRROR_LAKE_LOWER.cy) <
              MIRROR_LAKE_LOWER.radius * 0.92
          ) {
            const padScale = 0.8 + ((h >>> 3) & 3) * 0.16;
            addInst(
              'lilyPad',
              wx,
              MIRROR_LAKE_LOWER.waterY + 0.035,
              wz,
              padScale,
              1,
              padScale,
              rotQ + (h % 5) * 0.4,
              h % 2 === 0 ? 0x22c55e : 0x4ade80
            );
          }
        } else if (tile === TILE_LAVA) {
          if (inDungeon) {
            addInst('lava', wx, -0.32, wz);
          } else if (elev > OCEAN_WATER_Y - 0.1) {
            addInst('lava', wx, elev + 0.04, wz, 1, 0.5, 1, rotQ);
          }
        } else if (tile === TILE_BRIDGE) {
          const bridgeTop = inDungeon
            ? topOffsetY + 0.02
            : Math.max(OCEAN_WATER_Y + 0.28, elev + 0.14) - 2.2;
          addInst('bridge', wx, bridgeTop, wz);
        } else if (tile === TILE_PATH || tile === TILE_SHRINE || tile === TILE_WAYSTONE || tile === TILE_SHOP) {
          if (inDungeon) {
            addInst('path', wx, topOffsetY, wz, 1, 1, 1, rotQ);
          }
        } else if (tile === TILE_RUIN) {
          if (inDungeon) {
            addInst('ruin', wx, topOffsetY, wz, 1, 1, 1, rotQ, stoneVariations[h % 4]);
          }
        } else if (tile === TILE_FROST) {
          if (inDungeon) {
            addInst('frost', wx, topOffsetY, wz, 1, 1, 1, rotQ, frostVariations[h % 4]);
          }
        } else if (tile === TILE_VOLCANIC) {
          if (inDungeon) {
            addInst('volcanic', wx, topOffsetY, wz, 1, 1, 1, rotQ, volcanicVariations[h % 4]);
          }
        } else if (tile === TILE_MOUNTAIN) {
          if (inDungeon) {
            const bg = zoneBiome;
            const groundLayer =
              bg === 'frost'
                ? 'frost'
                : bg === 'volcanic'
                ? 'volcanic'
                : bg === 'ruin'
                ? 'ruin'
                : 'mountain';
            addInst(groundLayer, wx, topOffsetY, wz, 1, 1, 1, rotQ, stoneVariations[h % 4]);
          }
          const mScale = 0.88 + ((h >>> 2) & 7) * 0.14;
          const mTint =
            dBiome === 'volcanic' || dBiome === 'abyss'
              ? 0x4d3a3a
              : dBiome === 'tundra' || zoneBiome === 'frost'
              ? 0xaec6df
              : dBiome === 'crystals'
              ? 0x6b5b95
              : dBiome === 'canyon'
              ? 0xb56d49
              : 0x8d8272;
          const peakTint =
            dBiome === 'volcanic' || dBiome === 'abyss'
              ? 0xd94816
              : dBiome === 'tundra' || zoneBiome === 'frost'
              ? 0xe8f6ff
              : dBiome === 'crystals'
              ? 0xd8b4fe
              : dBiome === 'canyon'
              ? 0xe3a876
              : 0xe6e1d3;
          const baseEmbed = inDungeon ? 0 : -0.45;
          addInst(
            'mountainBase',
            wx,
            elev + baseEmbed + 1.85 * mScale,
            wz,
            mScale,
            mScale * 1.12,
            mScale,
            rotQ + 0.3,
            mTint
          );
          addInst(
            'mountainPeak',
            wx,
            elev + baseEmbed + 3.25 * mScale,
            wz,
            mScale,
            mScale,
            mScale,
            rotQ + 0.8,
            peakTint
          );
        } else if (tile === TILE_WALL) {
          const insideBuilding =
            !inDungeon &&
            WORLD_BUILDINGS.some(
              (b) => tx >= b.tx && tx < b.tx + b.w && ty >= b.ty && ty < b.ty + b.h
            );
          if (insideBuilding) {
            if (inDungeon) {
              addInst('path', wx, topOffsetY, wz);
            }
          } else {
            const wallBase = inDungeon ? elev : elev - 0.25;
            addInst('wall', wx, wallBase + 1.32, wz, 1, 1, 1, rotQ);
            addInst('wallCap', wx, wallBase + 2.72, wz, 1, 1, 1, rotQ);
          }
        } else if (tile === TILE_TREE) {
          if (inDungeon) {
            const bg = zoneBiome === 'frost' ? 'frost' : 'grass';
            addInst(
              bg,
              wx,
              topOffsetY,
              wz,
              1,
              1,
              1,
              rotQ,
              bg === 'frost' ? frostVariations[h % 4] : grassVariations[h % 4]
            );
          }
          const scaleJitter = 0.88 + (((tx * 17 + ty * 31) & 7) / 7) * 0.28;
          const rotJ = ((tx * 13 + ty * 7) % 6) * 0.52;
          const allowTree = farVegOn || tileDist <= 22 || (tx + ty) % 2 === 0;
          if (!allowTree) {
            // Skip sparse distant trees on low graphics preset
          } else if (!inDungeon && (dBiome === 'abyss' || dBiome === 'volcanic')) {
            addInst(
              'deadTree',
              wx,
              elev + 1.05 * scaleJitter,
              wz,
              scaleJitter,
              scaleJitter * 1.1,
              scaleJitter,
              rotJ,
              dBiome === 'abyss' ? 0x2a1f2d : 0x3b2622
            );
          } else {
            const isPine =
              dBiome === 'tundra' ||
              dBiome === 'forest' ||
              dBiome === 'crystals' ||
              zoneBiome === 'frost' ||
              (tx + ty) % 3 === 0;
            addInst('treeTrunk', wx, elev + 0.78 * scaleJitter, wz, scaleJitter, scaleJitter, scaleJitter, rotJ);
            if (isPine) {
              const pTint =
                dBiome === 'tundra' || zoneBiome === 'frost'
                  ? 0xdbeafe
                  : dBiome === 'crystals'
                  ? 0xc4b5fd
                  : dBiome === 'canyon'
                  ? 0xc29b61
                  : 0xffffff;
              addInst('pineLower', wx, elev + 1.68 * scaleJitter, wz, scaleJitter, scaleJitter, scaleJitter, rotJ, pTint);
              if (farVegOn || tileDist <= 18) {
                addInst('pineMid', wx, elev + 2.38 * scaleJitter, wz, scaleJitter, scaleJitter, scaleJitter, rotJ + 0.35, pTint);
                addInst('pineTop', wx, elev + 3.01 * scaleJitter, wz, scaleJitter, scaleJitter, scaleJitter, rotJ + 0.7, pTint);
              }
            } else {
              const oakTint =
                dBiome === 'meadows' && h % 5 === 0
                  ? 0xfbcfe8 // Warm sakura/blossom trees scattered in Starter Meadows
                  : oakFoliageVariations[(h >>> 1) % oakFoliageVariations.length];
              addInst('oakCrown', wx, elev + 2.01 * scaleJitter, wz, scaleJitter, scaleJitter * 0.9, scaleJitter, rotJ, oakTint);
              if (farVegOn || tileDist <= 18) {
                addInst(
                  'oakCrownSub',
                  wx + Math.cos(rotJ) * 0.52 * scaleJitter,
                  elev + 2.38 * scaleJitter,
                  wz + Math.sin(rotJ) * 0.52 * scaleJitter,
                  scaleJitter,
                  scaleJitter * 0.9,
                  scaleJitter,
                  rotJ + 0.8,
                  oakTint
                );
              }
            }
          }
        } else if (tile === TILE_CHEST) {
          if (inDungeon) {
            const bg = zoneBiome;
            const bgTint =
              bg === 'frost'
                ? frostVariations[h % 4]
                : bg === 'volcanic'
                ? volcanicVariations[h % 4]
                : bg === 'ruin'
                ? stoneVariations[h % 4]
                : grassVariations[h % 4];
            addInst(bg, wx, topOffsetY, wz, 1, 1, 1, rotQ, bgTint);
          }
        } else if (inDungeon) {
          addInst('grass', wx, topOffsetY, wz, 1, 1, 1, rotQ, grassVariations[h % 4]);
        }

        const inCity = !inDungeon && Boolean(getSafeCityAt(tx, ty));
        const decor = inDungeon ? null : getTileDecor(tx, ty, tile);

        // Overworld 8-biome procedural landmarks (Mushrooms, Floating Ruins, Crystal Spires, Obsidian)
        if (
          !inDungeon &&
          !inCity &&
          elev > OCEAN_WATER_Y + 0.25 &&
          (tile === TILE_GRASS || tile === TILE_RUIN || tile === TILE_FROST || tile === TILE_VOLCANIC)
        ) {
          if ((dBiome === 'forest' || dBiome === 'lakes') && h % 37 === 0) {
            const ms = 0.75 + ((h >>> 2) & 3) * 0.18;
            const capTint = mushroomCapColors[(h >>> 4) % mushroomCapColors.length];
            addInst('mushroomStem', wx, elev + 0.62 * ms, wz, ms, ms, ms, rotQ);
            addInst('mushroomCap', wx, elev + 1.24 * ms, wz, ms * 1.15, ms, ms * 1.15, rotQ, capTint);
          } else if (dBiome === 'canyon' && h % 53 === 0) {
            const floatY = elev + 7.5 + (h % 8);
            const fs = 0.85 + ((h >>> 3) & 3) * 0.25;
            addInst('floatingRock', wx, floatY, wz, fs, fs * 0.8, fs, rotQ + 0.3, 0xb87352);
            if (h % 2 === 0) {
              addInst('floatingRuin', wx, floatY + 0.9 * fs, wz, fs, fs, fs, rotQ + 0.5, 0xd8c8ae);
            }
          } else if ((dBiome === 'crystals' && h % 23 === 0) || (dBiome === 'canyon' && h % 89 === 0)) {
            const cs = 0.75 + ((h >>> 2) & 3) * 0.2;
            const cTint = crystalColors[(h >>> 4) % crystalColors.length];
            addInst('crystalCluster', wx, elev + 1.15 * cs, wz, cs, cs * 2.5, cs, rotQ + 0.2, cTint);
            addInst(
              'crystalCluster',
              wx + 0.42,
              elev + 0.75 * cs,
              wz - 0.35,
              cs * 0.65,
              cs * 1.6,
              cs * 0.65,
              rotQ + 1.1,
              cTint
            );
          } else if ((dBiome === 'volcanic' && h % 29 === 0) || (dBiome === 'abyss' && h % 25 === 0)) {
            const os = 0.75 + ((h >>> 3) & 3) * 0.22;
            addInst(
              'obsidianSpire',
              wx,
              elev + 1.45 * os,
              wz,
              os,
              os * 1.35,
              os,
              rotQ + 0.4,
              dBiome === 'abyss' ? 0x2e1a36 : 0x1c1420
            );
          }
        }

        if (decor === 'bush') {
          if (allowDetailVeg) {
            const bushTint =
              tile === TILE_FROST
                ? 0x67a3b8
                : tile === TILE_RUIN
                ? 0x5c7d68
                : dBiome === 'crystals'
                ? 0x7c6bb0
                : 0xffffff;
            const bRot = ((tx * 13 + ty * 7) % 8) * 0.78;
            addInst('bush', wx, elev + 0.32, wz, 1.05, 0.88, 1.05, bRot, bushTint);
            if (farVegOn) {
              addInst('bush', wx + 0.34, elev + 0.22, wz - 0.26, 0.72, 0.64, 0.72, bRot + 1.1, bushTint);
            }
          }
        } else if (decor === 'flower') {
          if (allowDetailVeg) {
            const flowerColors = [0xfde047, 0xf472b6, 0x38bdf8, 0xf87171, 0xa78bfa];
            const col = flowerColors[Math.abs(tx * 7 + ty * 13) % flowerColors.length];
            addInst('flower', wx - 0.35, elev + 0.12, wz + 0.25, 1, 1, 1, 0, col);
            if (farVegOn) {
              addInst('flower', wx + 0.32, elev + 0.12, wz - 0.28, 0.85, 1.1, 0.85, 0.4, col);
              addInst('flower', wx + 0.08, elev + 0.11, wz + 0.38, 0.78, 0.95, 0.78, 0.9, col);
            }
            addInst('grassTuft', wx - 0.18, elev + 0.15, wz + 0.14, 1.0, 1.0, 1.0, rotQ, tuftVariations[0]);
          }
        } else if (
          !decor &&
          (tile === TILE_GRASS || tile === TILE_RUIN || tile === TILE_FROST || tile === TILE_VOLCANIC)
        ) {
          const nearWater =
            !inDungeon &&
            tx > 1 &&
            ty > 1 &&
            tx < this.map.width - 2 &&
            ty < this.map.height - 2 &&
            (this.map.tiles[ty * this.map.width + tx + 1] === TILE_WATER ||
              this.map.tiles[ty * this.map.width + tx - 1] === TILE_WATER ||
              this.map.tiles[(ty + 1) * this.map.width + tx] === TILE_WATER ||
              this.map.tiles[(ty - 1) * this.map.width + tx] === TILE_WATER);

          if (!inCity && nearWater && h % 2 === 0 && elev > OCEAN_WATER_Y + 0.05) {
            if (allowDetailVeg) {
              // Lush shoreline reeds & river cattail grass
              addInst('grassTuft', wx - 0.28, elev + 0.26, wz + 0.22, 1.35, 1.85, 1.35, rotQ, 0x4d8c46);
              if (farVegOn) {
                addInst('grassTuft', wx + 0.24, elev + 0.22, wz - 0.18, 1.15, 1.55, 1.15, rotQ + 0.7, 0x67a846);
              }
            }
          } else if (!inCity && h % 21 === 0) {
            const rs = 0.65 + ((h >>> 4) & 7) * 0.11;
            const rTint =
              dBiome === 'volcanic' || dBiome === 'abyss'
                ? 0x574845
                : dBiome === 'tundra'
                ? 0xb8cde0
                : dBiome === 'canyon'
                ? 0xb86f4c
                : dBiome === 'crystals'
                ? 0x7c6c94
                : 0x6e786c;
            addInst(
              'rock',
              wx + ((h & 15) / 15 - 0.5) * 0.8,
              elev + 0.12 * rs,
              wz + (((h >>> 3) & 15) / 15 - 0.5) * 0.8,
              rs * 1.15,
              rs * 0.75,
              rs,
              rotQ + 0.4,
              rTint
            );
          } else if (allowDetailVeg && tile === TILE_GRASS && elev > OCEAN_WATER_Y + 0.35 && h % (inDungeon ? 7 : 3) === 0) {
            const ox = ((h & 7) / 7 - 0.5) * 0.85;
            const oz = (((h >>> 3) & 7) / 7 - 0.5) * 0.85;
            const tTint =
              dBiome === 'canyon'
                ? 0xb8964e
                : tuftVariations[(h >>> 2) % tuftVariations.length];
            addInst('grassTuft', wx + ox, elev + 0.16, wz + oz, 1.05, 1.05, 1.05, rotQ, tTint);
            if (farVegOn) {
              addInst('grassTuft', wx + ox + 0.18, elev + 0.14, wz + oz - 0.16, 0.85, 0.9, 0.85, rotQ + 0.9, tTint);
              if ((h & 1) === 0 && !inDungeon) {
                addInst('grassTuft', wx - ox * 0.7, elev + 0.13, wz + oz * 0.6, 0.78, 0.85, 0.78, rotQ + 1.8, tTint);
              }
            }
          } else if (allowDetailVeg && !inCity && tile === TILE_RUIN && h % 7 === 0) {
            const ox = ((h & 7) / 7 - 0.5) * 0.75;
            const oz = (((h >>> 3) & 7) / 7 - 0.5) * 0.75;
            addInst('grassTuft', wx + ox, elev + 0.14, wz + oz, 0.9, 0.88, 0.9, rotQ, 0x8c7a58);
          } else if (allowDetailVeg && !inCity && tile === TILE_FROST && h % 8 === 0) {
            const ox = ((h & 7) / 7 - 0.5) * 0.75;
            const oz = (((h >>> 3) & 7) / 7 - 0.5) * 0.75;
            addInst('grassTuft', wx + ox, elev + 0.14, wz + oz, 0.85, 0.82, 0.85, rotQ, 0x8cc6db);
          } else if (allowDetailVeg && !inCity && tile === TILE_VOLCANIC && h % 19 === 0) {
            addInst('bush', wx, elev + 0.24, wz, 0.72, 0.55, 0.72, rotQ, 0x54382e);
          }
        }
      }
    }

    for (const [k, mesh] of Object.entries(this.tileLayers)) {
      mesh.count = counts[k];
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }

  private applyActorHitEmissive(
    rig: ArticulatedActorRig,
    hitFlash: number,
    tintHex: number | null,
    tintStrength: number
  ) {
    for (let i = 0; i < rig.hitMaterials.length; i++) {
      const m = rig.hitMaterials[i];
      if (hitFlash > 0) {
        m.emissive.setHex(0xffffff);
        m.emissiveIntensity = 0.78;
      } else if (tintHex !== null && tintStrength > 0) {
        m.emissive.setHex(tintHex);
        m.emissiveIntensity = tintStrength;
      } else {
        m.emissive.copy(rig.baseEmissives[i]);
        m.emissiveIntensity =
          rig.baseEmissiveIntensities?.[i] ?? (rig.baseEmissives[i].getHex() === 0 ? 0 : 1.0);
      }
    }
  }

  private animateFirstPersonViewModel(
    p: PlayerEntity,
    entry: PlayerEntry,
    dt: number,
    worldTime: number
  ) {
    const armorKey = getArmorVisualKey(p.equipment.armor);
    const weaponKey = getWeaponVisualKey(p.equipment.weapon);
    const shieldKey = getShieldVisualKey(p.equipment.shield);
    if (
      !this.fpRig ||
      this.fpRig.classId !== p.classId ||
      this.fpRig.armorKey !== armorKey ||
      this.fpRig.weaponKey !== weaponKey ||
      this.fpRig.shieldKey !== shieldKey
    ) {
      if (this.fpRig) {
        this.camera.remove(this.fpRig.root);
        disposeGroupMaterials(this.fpRig.root);
      }
      this.fpRig = buildFirstPersonViewModelRig(
        p.classId,
        p.equipment.armor,
        p.equipment.weapon,
        p.equipment.shield
      );
      this.camera.add(this.fpRig.root);
    }

    const vm = this.fpRig;
    vm.root.visible = p.respawnTimer <= 0;
    if (!vm.root.visible) return;

    const speed = Math.hypot(p.vx, p.vy);
    const moving = speed > 4;
    const airborne = (p.z ?? 0) > 2;
    if (moving && !airborne) {
      this.headBobPhase += dt * 9.5;
      this.headBobAmount = THREE.MathUtils.damp(this.headBobAmount, 1, 10, dt);
    } else {
      this.headBobAmount = THREE.MathUtils.damp(this.headBobAmount, 0, 8, dt);
    }

    const bobX = Math.cos(this.headBobPhase * 0.5) * 0.016 * this.headBobAmount;
    const bobY = Math.abs(Math.sin(this.headBobPhase)) * 0.02 * this.headBobAmount;
    const breath = Math.sin(worldTime * 2.4) * 0.006;

    // Rest offsets matching threeModels.ts
    vm.leftArm.position.set(-0.34 - bobX, -0.31 - bobY + breath, -0.44);
    vm.leftArm.rotation.set(0.18, 0.22, -0.1);
    vm.rightArm.position.set(0.36 + bobX, -0.3 - bobY + breath, -0.46);
    vm.rightArm.rotation.set(0.14, -0.16, 0.08);
    vm.root.position.set(0, 0, 0);
    vm.root.rotation.set(0, 0, 0);

    const castPhase = p.pendingCast?.phase ?? 'none';
    const activeSkill = p.pendingCast
      ? getSkillById(p.pendingCast.skillId)
      : p.activeChannel
      ? getSkillById(p.activeChannel.skillId)
      : entry.lastPendingSkillId
      ? getSkillById(entry.lastPendingSkillId)
      : undefined;
    const activeKind = activeSkill?.effectProfile.kind ?? entry.castSkillKind;
    const skillColor = activeSkill?.effectProfile.color ?? entry.castSkillColor ?? undefined;
    const classified = classifySkillVFX(activeSkill, activeKind, skillColor);

    const chSkillColor = p.activeChannel
      ? getSkillById(p.activeChannel.skillId)?.effectProfile.color
      : undefined;

    const castTarget =
      p.pendingCast?.castTarget ?? (activeSkill ? getSkillCastAnchor(activeSkill) : 'hand');
    const useWeaponSigil = castTarget === 'weapon' && Boolean(vm.weaponSigil);

    if (vm.castSigil) {
      vm.castOrb.visible = false;
      if (castPhase === 'reciting') {
        const ch = Math.sin(worldTime * 6.5);
        if (useWeaponSigil) {
          vm.rightArm.rotation.x = 0.44 + ch * 0.06;
          vm.rightArm.position.y = -0.24 + ch * 0.014;
        } else {
          vm.leftArm.rotation.x = 0.52 + ch * 0.08;
          vm.leftArm.position.y = -0.22 + ch * 0.015;
        }
      } else if (castPhase === 'ready') {
        const vib = Math.sin(worldTime * 28) * 0.008;
        const isMartial =
          classified.archetype === 'wave_slash' ||
          classified.archetype === 'dash' ||
          classified.archetype === 'heavy_melee';
        if (isMartial || useWeaponSigil) {
          vm.rightArm.rotation.x = 0.48;
          vm.rightArm.position.set(0.38 + vib, -0.24, -0.38);
          vm.leftArm.rotation.x = 0.42;
          vm.leftArm.position.set(-0.28 + vib, -0.24 + vib, -0.48);
        } else {
          vm.leftArm.rotation.x = 0.66;
          vm.leftArm.position.set(-0.25 + vib, -0.21 + vib, -0.5);
          vm.rightArm.rotation.x = 0.36;
        }
      } else if (p.activeChannel) {
        const pulse = Math.sin(worldTime * 14) * 0.012;
        vm.leftArm.rotation.x = 0.72;
        vm.leftArm.position.set(-0.24 + pulse, -0.2 + pulse, -0.56);
        vm.rightArm.rotation.x = 0.68;
        vm.rightArm.position.set(0.28 - pulse, -0.2 + pulse, -0.56);
      }

      if (entry.handSigilFade > 0.01) {
        if (useWeaponSigil && vm.weaponSigil) {
          updateHandMagicCircleRig(vm.castSigil, worldTime, 0, classified.palette.primaryHex);
          vm.castSigil.visible = false;
          vm.weaponSigil.visible = true;
          vm.weaponSigil.rotation.set(0, 0, 0);
          vm.weaponSigil.scale.setScalar(0.84 + entry.handSigilFade * 0.28);
          updateHandMagicCircleRig(
            vm.weaponSigil,
            worldTime,
            entry.handSigilFade,
            classified.palette.primaryHex
          );
        } else {
          if (vm.weaponSigil) {
            updateHandMagicCircleRig(vm.weaponSigil, worldTime, 0, classified.palette.primaryHex);
            vm.weaponSigil.visible = false;
          }
          vm.castSigil.visible = true;
          vm.castSigil.position.set(-0.22, -0.14, -0.56);
          vm.castSigil.rotation.set(0, 0, 0);
          vm.castSigil.scale.setScalar(0.82 + entry.handSigilFade * 0.28);
          updateHandMagicCircleRig(
            vm.castSigil,
            worldTime,
            entry.handSigilFade,
            classified.palette.primaryHex
          );
        }
      } else {
        updateHandMagicCircleRig(vm.castSigil, worldTime, 0, classified.palette.primaryHex);
        vm.castSigil.visible = false;
        if (vm.weaponSigil) {
          updateHandMagicCircleRig(vm.weaponSigil, worldTime, 0, classified.palette.primaryHex);
          vm.weaponSigil.visible = false;
        }
      }
    } else {
      vm.castOrb.visible = castPhase !== 'none' || Boolean(p.activeChannel);
      if (castPhase === 'reciting') {
        const ch = Math.sin(worldTime * 6.5);
        vm.leftArm.rotation.x = 0.52 + ch * 0.08;
        vm.leftArm.position.y = -0.22 + ch * 0.015;
        vm.castOrb.position.set(-0.22, -0.12 + ch * 0.02, -0.58);
        vm.castOrb.rotation.y = worldTime * 5;
        vm.castOrb.scale.setScalar(0.32 + Math.sin(worldTime * 9) * 0.05);
        (vm.castOrb.material as THREE.MeshBasicMaterial).color.setHex(classified.palette.primaryHex);
      } else if (castPhase === 'ready' || p.activeChannel) {
        const vib = Math.sin(worldTime * 28) * 0.008;
        vm.leftArm.rotation.x = 0.62;
        vm.leftArm.position.set(-0.26 + vib, -0.22 + vib, -0.5);
        vm.rightArm.rotation.x = 0.34;
        vm.castOrb.position.set(0, -0.12, -0.62);
        vm.castOrb.rotation.y = worldTime * 9;
        vm.castOrb.scale.setScalar(0.4 + Math.sin(worldTime * 14) * 0.07);
        (vm.castOrb.material as THREE.MeshBasicMaterial).color.set(
          chSkillColor || classified.palette.primaryCss
        );
      }
    }

    if (
      p.isBlocking &&
      p.equipment.shield &&
      castPhase === 'none' &&
      !p.activeChannel &&
      entry.attackTimer <= 0 &&
      entry.castReleaseTimer <= 0 &&
      entry.potionTimer <= 0
    ) {
      vm.leftArm.position.set(-0.08 + bobX * 0.4, -0.17 + breath * 0.6, -0.39);
      vm.leftArm.rotation.set(0.28, 0.88, -0.22);
      vm.rightArm.position.set(0.4, -0.31 + breath, -0.4);
      vm.rightArm.rotation.set(0.26, -0.24, 0.16);
    }

    let fpRibbonActive = false;
    let fpRibbonProgress = 0;
    let fpRibbonDir: 1 | -1 = 1;
    let fpRibbonTilt = 0.25;
    let fpRibbonScale = 1;
    let fpRibbonPrim = p.classId === 'vanguard' ? 0xfbbf24 : 0xf8fafc;
    let fpRibbonSec = p.classId === 'vanguard' ? 0xd97706 : 0x38bdf8;

    if (entry.attackTimer > 0) {
      const u = 1 - entry.attackTimer / 0.28;
      const swing = Math.sin(u * Math.PI);
      const step = entry.attackCombo % 3;
      if (p.classId === 'knight' || p.classId === 'vanguard') {
        const strikeU = THREE.MathUtils.clamp((u - 0.14) / 0.68, 0, 1);
        if (strikeU > 0 && strikeU < 1 && !(p.classId === 'vanguard' && step === 1)) {
          fpRibbonActive = true;
          fpRibbonProgress = strikeU;
          fpRibbonDir = step === 1 ? -1 : 1;
          fpRibbonTilt = step === 0 ? 0.32 : step === 1 ? -0.34 : 0.04;
          fpRibbonScale = step === 2 ? 1.18 : 1.0;
        }
      }
      if (p.classId === 'knight') {
        if (step === 0) {
          vm.rightArm.rotation.x = 0.28 - swing * 1.18;
          vm.rightArm.rotation.y = -0.2 + swing * 0.98;
          vm.rightArm.rotation.z = 0.25 + swing * 0.55;
          vm.rightArm.position.set(0.36 - swing * 0.22, -0.3 + swing * 0.08, -0.46 - swing * 0.18);
          vm.leftArm.rotation.x += swing * 0.22;
        } else if (step === 1) {
          vm.rightArm.rotation.x = 0.18 - swing * 0.95;
          vm.rightArm.rotation.y = 0.45 - swing * 1.2;
          vm.rightArm.rotation.z = -0.35 - swing * 0.52;
          vm.rightArm.position.set(0.16 + swing * 0.24, -0.28 + swing * 0.06, -0.48 - swing * 0.2);
          vm.leftArm.rotation.x += swing * 0.18;
        } else {
          vm.rightArm.rotation.x = 0.65 - u * 1.65;
          vm.rightArm.rotation.y = -0.15 * swing;
          vm.rightArm.rotation.z = 0.15;
          vm.rightArm.position.set(0.28 - swing * 0.08, -0.22 - u * 0.12, -0.46 - swing * 0.34);
          vm.leftArm.position.z = -0.44 - swing * 0.14;
        }
      } else if (p.classId === 'vanguard') {
        if (step === 0) {
          vm.rightArm.rotation.x = 0.36 - swing * 1.35;
          vm.rightArm.rotation.y = -0.18 + swing * 0.95;
          vm.rightArm.rotation.z = 0.3 + swing * 0.45;
          vm.rightArm.position.set(0.36 - swing * 0.18, -0.28 + swing * 0.06, -0.46 - swing * 0.18);
          vm.leftArm.rotation.x += swing * 0.18;
        } else if (step === 1) {
          vm.leftArm.position.set(-0.16 + swing * 0.08, -0.24 + swing * 0.05, -0.44 - swing * 0.28);
          vm.leftArm.rotation.set(0.35, 0.65 * swing, -0.28 * swing);
          vm.rightArm.rotation.x = 0.32;
          vm.rightArm.position.z = -0.42;
        } else {
          const drop = Math.min(1, u * 1.45);
          vm.rightArm.rotation.x = 0.85 - drop * 1.95;
          vm.rightArm.position.set(0.34 - swing * 0.06, -0.14 - swing * 0.18, -0.46 - swing * 0.24);
          vm.leftArm.rotation.x = 0.48 - drop * 1.1;
          vm.leftArm.position.y = -0.26 - swing * 0.1;
        }
      } else {
        const snap = Math.sin(u * Math.PI);
        vm.rightArm.rotation.x = 0.35 - snap * 0.95;
        vm.rightArm.rotation.y = -0.18 + (step === 1 ? -0.35 : 0.22) * snap;
        vm.rightArm.position.set(0.36 - snap * 0.08, -0.28 + snap * 0.1, -0.46 - snap * (step === 2 ? 0.28 : 0.18));
        vm.leftArm.position.z = -0.44 - snap * 0.16;
        vm.leftArm.rotation.x = 0.4 + snap * 0.55;
      }
    }

    if (entry.castReleaseTimer > 0) {
      const u = 1 - entry.castReleaseTimer / 0.44;
      const swing = Math.sin(u * Math.PI);
      const arch = entry.castArchetype;
      if (arch === 'wave_slash') {
        const strikeU = THREE.MathUtils.clamp((u - 0.12) / 0.7, 0, 1);
        fpRibbonActive = strikeU > 0 && strikeU < 1;
        fpRibbonProgress = strikeU;
        fpRibbonDir = 1;
        fpRibbonTilt = 0.18;
        fpRibbonScale = 1.25;
        fpRibbonPrim = entry.castElementHex;
        fpRibbonSec = entry.castSecondaryHex;
        vm.rightArm.rotation.x = 0.2 - swing * 1.25;
        vm.rightArm.rotation.y = -0.55 + u * 1.7;
        vm.rightArm.rotation.z = 0.78 - u * 1.15;
        vm.rightArm.position.x = 0.42 - u * 0.42;
        vm.rightArm.position.z = -0.46 - swing * 0.24;
      } else if (arch === 'heavy_melee') {
        const strikeU = THREE.MathUtils.clamp((u - 0.22) / 0.62, 0, 1);
        fpRibbonActive = strikeU > 0 && strikeU < 1;
        fpRibbonProgress = strikeU;
        fpRibbonDir = 1;
        fpRibbonTilt = 0.02;
        fpRibbonScale = 1.28;
        fpRibbonPrim = entry.castElementHex;
        fpRibbonSec = entry.castSecondaryHex;
        const drop = Math.min(1, u * 1.45);
        vm.rightArm.rotation.x = 0.88 - drop * 2.05;
        vm.rightArm.position.y = -0.14 - swing * 0.18;
        vm.leftArm.rotation.x = 0.65 - drop * 1.65;
        vm.leftArm.position.y = -0.22 - swing * 0.14;
      } else if (arch === 'dash') {
        vm.rightArm.position.z = -0.46 - swing * 0.36;
        vm.rightArm.rotation.x = -0.58 * swing;
        vm.leftArm.position.z = -0.44 - swing * 0.22;
        vm.root.rotation.z = -0.06 * swing;
      } else if (arch === 'aerial_aoe') {
        vm.leftArm.position.y = -0.2 + swing * 0.22;
        vm.rightArm.position.y = -0.2 + swing * 0.22;
        vm.leftArm.rotation.x = 0.95 * swing;
        vm.rightArm.rotation.x = 0.95 * swing;
      } else if (arch === 'buff_heal') {
        vm.leftArm.position.set(-0.34 - swing * 0.08, -0.24 + swing * 0.12, -0.52);
        vm.rightArm.position.set(0.36 + swing * 0.08, -0.24 + swing * 0.12, -0.52);
        vm.leftArm.rotation.x = 0.55 * swing;
        vm.rightArm.rotation.x = 0.55 * swing;
      } else {
        vm.leftArm.position.z -= swing * 0.26;
        vm.rightArm.position.z -= swing * 0.22;
        vm.leftArm.rotation.x += swing * 0.72;
        vm.rightArm.rotation.x += swing * 0.65;
      }
    }

    if (vm.arcSlashRibbon) {
      updateArcSlashRibbonMesh(
        vm.arcSlashRibbon,
        fpRibbonActive,
        fpRibbonProgress,
        fpRibbonPrim,
        fpRibbonSec,
        fpRibbonDir,
        fpRibbonTilt,
        fpRibbonScale,
        0
      );
    }

    vm.potionFlask.visible = entry.potionTimer > 0;
    if (entry.potionTimer > 0) {
      const u = 1 - entry.potionTimer / 0.55;
      const lift = Math.sin(u * Math.PI);
      vm.leftArm.position.set(-0.18, -0.18 + lift * 0.12, -0.42);
      vm.leftArm.rotation.x = 0.4 + lift * 0.65;
      vm.potionFlask.position.set(-0.14, -0.14 + lift * 0.14, -0.4);
      vm.potionFlask.rotation.z = lift * 0.85;
    }

    if ((p.z ?? 0) > 1) {
      const vzNorm = THREE.MathUtils.clamp((p.vz ?? 0) / 360, -1, 1);
      vm.root.rotation.x += vzNorm * 0.045;
      vm.root.position.y -= vzNorm * 0.028;
    }

    if (entry.hurtTimer > 0) {
      const flinch = entry.hurtTimer / 0.26;
      vm.root.rotation.x = 0.09 * flinch;
      vm.root.rotation.z = 0.07 * flinch;
    }
  }

  private animatePlayerRig(
    p: PlayerEntity,
    entry: PlayerEntry,
    dt: number,
    worldTime: number,
    isPrimaryLocal = false
  ) {
    const isPrimaryFps = isPrimaryLocal && this.viewMode === 'first';
    const rig = entry.rig;
    const skillCdSum = Object.values(p.skillCooldowns).reduce((a, b) => a + b, 0);
    const castPhase: 'none' | 'reciting' | 'ready' = p.pendingCast
      ? p.pendingCast.phase
      : 'none';
    const activeSkillObj = p.pendingCast
      ? getSkillById(p.pendingCast.skillId)
      : p.activeChannel
      ? getSkillById(p.activeChannel.skillId)
      : entry.lastPendingSkillId
      ? getSkillById(entry.lastPendingSkillId)
      : undefined;
    if (p.pendingCast || p.activeChannel) {
      entry.lastPendingSkillId = p.pendingCast?.skillId ?? p.activeChannel?.skillId ?? entry.lastPendingSkillId;
      if (activeSkillObj) {
        entry.castSkillKind = activeSkillObj.effectProfile.kind;
        entry.castSkillColor = activeSkillObj.effectProfile.color;
      }
    }
    const classified = classifySkillVFX(activeSkillObj, entry.castSkillKind, entry.castSkillColor);
    entry.castArchetype = classified.archetype;
    entry.castElementHex = classified.palette.primaryHex;
    entry.castSecondaryHex = classified.palette.secondaryHex;

    const lootCue =
      p.gold +
      p.etherCoins * 10 +
      (p.hpPotions + p.mpPotions + p.energyPotions) * 25 +
      p.learnedSkills.length * 100;

    let snapYawImmediate = false;
    if (p.basicCooldown > entry.prevBasicCd + 0.08) {
      entry.attackTimer = 0.28;
      entry.attackCombo =
        p.basicComboStep !== undefined ? (p.basicComboStep + 2) % 3 : (entry.attackCombo + 1) % 3;
      snapYawImmediate = true;
    }
    if (p.potionCooldown > entry.prevPotionCd + 0.2) {
      entry.potionTimer = 0.55;
    }
    if (
      (entry.prevCastPhase === 'ready' && castPhase === 'none') ||
      skillCdSum > entry.prevSkillCdSum + 0.2
    ) {
      entry.castReleaseTimer = 0.44;
      entry.pendingSkillVfxTrigger = true;
      snapYawImmediate = true;
      if (
        isPrimaryFps &&
        (classified.archetype === 'aerial_aoe' ||
          classified.archetype === 'heavy_melee' ||
          classified.archetype === 'dash')
      ) {
        this.castCamKick = classified.archetype === 'aerial_aoe' ? -0.06 : -0.035;
      }
    }
    if (entry.prevCastPhase === 'reciting' && castPhase === 'ready') {
      entry.incantCompleteTimer = 0.35;
    }
    if (p.level > entry.prevLevel) {
      entry.levelTimer = 0.85;
    }
    if (lootCue > entry.prevLootCue && entry.prevLootCue > 0 && p.level === entry.prevLevel) {
      entry.interactTimer = 0.34;
    }
    if (p.hitFlash > 0.08 || p.hp < entry.prevHp - 1) {
      entry.hurtTimer = 0.26;
    }

    entry.prevBasicCd = p.basicCooldown;
    entry.prevPotionCd = p.potionCooldown;
    entry.prevSkillCdSum = skillCdSum;
    entry.prevCastPhase = castPhase;
    entry.prevLevel = p.level;
    entry.prevLootCue = lootCue;
    entry.prevHp = p.hp;

    entry.attackTimer = Math.max(0, entry.attackTimer - dt);
    entry.potionTimer = Math.max(0, entry.potionTimer - dt);
    entry.castReleaseTimer = Math.max(0, entry.castReleaseTimer - dt);
    entry.incantCompleteTimer = Math.max(0, entry.incantCompleteTimer - dt);
    entry.levelTimer = Math.max(0, entry.levelTimer - dt);
    entry.interactTimer = Math.max(0, entry.interactTimer - dt);
    entry.hurtTimer = Math.max(0, entry.hurtTimer - dt);

    const targetYaw = Math.atan2(p.facingX, p.facingY);
    if (snapYawImmediate) {
      entry.yawCurrent = targetYaw;
    } else {
      let yawDiff = targetYaw - entry.yawCurrent;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      const yawSpeed = castPhase !== 'none' || entry.attackTimer > 0 || entry.castReleaseTimer > 0 ? 36 : 24;
      entry.yawCurrent += yawDiff * (1 - Math.exp(-yawSpeed * dt));
    }

    if (entry.pendingSkillVfxTrigger) {
      entry.pendingSkillVfxTrigger = false;
      const px3 = p.x * SIM_TO_3D;
      const pz3 = p.y * SIM_TO_3D;
      const pyG = this.getActiveGroundY(px3, pz3) + (p.z ?? 0) * SIM_TO_3D;
      const pal = classified.palette;
      const arch = classified.archetype;
      const profRange = activeSkillObj?.effectProfile.range ?? 200;
      const profRadius = activeSkillObj?.effectProfile.radius ?? 90;

      if (arch === 'dash') {
        const sX = entry.lastSimX * SIM_TO_3D;
        const sZ = entry.lastSimY * SIM_TO_3D;
        const moved = Math.hypot(px3 - sX, pz3 - sZ);
        const startX = moved > 0.3 ? sX : px3 - Math.sin(entry.yawCurrent) * 2.4;
        const startZ = moved > 0.3 ? sZ : pz3 - Math.cos(entry.yawCurrent) * 2.4;
        const startY = this.getActiveGroundY(startX, startZ) + (p.z ?? 0) * SIM_TO_3D;
        this.combatVfx.spawnDashAfterimages(
          startX,
          startY,
          startZ,
          px3,
          pyG,
          pz3,
          entry.yawCurrent,
          pal,
          p.classId
        );
      } else if (arch === 'wave_slash') {
        this.combatVfx.spawnCrescentWaveBurst(px3, pyG, pz3, entry.yawCurrent, pal, 1.75);
      } else if (arch === 'aerial_aoe') {
        const aimD = Math.min(Math.max(120, profRange), 210) * SIM_TO_3D;
        const tx3 = px3 + Math.sin(entry.yawCurrent) * aimD;
        const tz3 = pz3 + Math.cos(entry.yawCurrent) * aimD;
        const tyG = this.getActiveGroundY(tx3, tz3);
        this.combatVfx.spawnAerialAoeStrike(
          tx3,
          tyG,
          tz3,
          Math.max(1.4, profRadius * SIM_TO_3D),
          pal,
          isPrimaryLocal
        );
      } else if (arch === 'buff_heal') {
        this.combatVfx.spawnBuffHealAura(
          px3,
          pyG,
          pz3,
          pal,
          Math.max(1.4, Math.min(3.4, profRadius * SIM_TO_3D))
        );
      } else if (arch === 'heavy_melee') {
        this.combatVfx.spawnHeavySlamCrack(px3, pyG, pz3, entry.yawCurrent, pal, isPrimaryLocal);
      }
    }
    entry.lastSimX = p.x;
    entry.lastSimY = p.y;

    rig.bodyGroup.rotation.order = 'YXZ';
    rig.bodyGroup.rotation.set(0, entry.yawCurrent, 0);
    rig.bodyGroup.position.set(0, 0, 0);
    rig.headGroup.rotation.set(0, 0, 0);
    rig.leftLeg.rotation.set(0, 0, 0);
    rig.rightLeg.rotation.set(0, 0, 0);
    rig.leftArm.rotation.set(0, 0, 0);
    rig.rightArm.rotation.set(0, 0, 0);
    rig.leftKnee?.rotation.set(0, 0, 0);
    rig.rightKnee?.rotation.set(0, 0, 0);
    rig.leftElbow?.rotation.set(-0.22, 0, 0);
    rig.rightElbow?.rotation.set(-0.22, 0, 0);

    const speed = Math.hypot(p.vx, p.vy);
    const moving = speed > 4;
    const airborne = (p.z ?? 0) > 2;
    const isStunned = p.statuses.some((s) => s.id === 'stun');
    const isChilled = p.statuses.some((s) => s.id === 'chill');
    const isBurning = p.statuses.some((s) => s.id === 'burn' || s.id === 'poison');
    const isRegen = p.statuses.some((s) => s.id === 'regen');
    const isHaste = p.statuses.some((s) => s.id === 'haste');

    entry.walkBlend = THREE.MathUtils.damp(entry.walkBlend, moving && !airborne ? 1 : 0, 16, dt);
    const wb = entry.walkBlend;

    if (airborne) {
      const airFactor = Math.min(1, (p.z ?? 0) / 28);
      rig.bodyGroup.rotation.x = 0.08 * airFactor;
      rig.bodyGroup.position.y = 0.06 * airFactor;
      rig.leftLeg.rotation.x = -0.35 * airFactor;
      rig.rightLeg.rotation.x = 0.25 * airFactor;
      if (rig.leftKnee) rig.leftKnee.rotation.x = 0.65 * airFactor;
      if (rig.rightKnee) rig.rightKnee.rotation.x = 0.42 * airFactor;
      rig.leftArm.rotation.x = -0.7 * airFactor;
      rig.leftArm.rotation.z = -0.32 * airFactor;
      rig.rightArm.rotation.x = -0.7 * airFactor;
      rig.rightArm.rotation.z = 0.32 * airFactor;
      if (rig.leftElbow) rig.leftElbow.rotation.x = -0.45 * airFactor;
      if (rig.rightElbow) rig.rightElbow.rotation.x = -0.45 * airFactor;
      rig.headGroup.rotation.x = -0.06 * airFactor;
    } else if (wb > 0.01) {
      const dirX = moving ? p.vx / speed : p.facingX;
      const dirY = moving ? p.vy / speed : p.facingY;
      const forwardDot = dirX * p.facingX + dirY * p.facingY;
      const sideDot = dirX * -p.facingY + dirY * p.facingX;
      const walkDir = forwardDot < -0.25 ? -1 : 1;
      const strafeScale = Math.abs(forwardDot) < 0.35 && Math.abs(sideDot) > 0.5 ? 0.72 : 1.0;

      const stride = Math.sin(p.animTimer * 1.45) * walkDir * strafeScale * wb;
      const breath = Math.sin(worldTime * 2.7 + p.slotIndex) * (1 - wb);

      rig.bodyGroup.rotation.x = 0.03 * Math.max(0, forwardDot) * wb;
      rig.bodyGroup.position.y = Math.abs(stride) * 0.045 + breath * 0.02;
      rig.leftLeg.rotation.x = stride * 0.66;
      rig.rightLeg.rotation.x = -stride * 0.66;
      if (rig.leftKnee) rig.leftKnee.rotation.x = (0.14 + Math.max(0, stride) * 0.55) * wb;
      if (rig.rightKnee) rig.rightKnee.rotation.x = (0.14 + Math.max(0, -stride) * 0.55) * wb;
      rig.leftArm.rotation.x = -stride * 0.54 - 0.14 * (1 - wb);
      rig.leftArm.rotation.z = -0.08 * (1 - wb);
      rig.rightArm.rotation.x = stride * 0.54 - 0.24 * (1 - wb);
      rig.rightArm.rotation.z = 0.08 * (1 - wb);
      if (rig.leftElbow) rig.leftElbow.rotation.x = -0.24 - Math.max(0, stride) * 0.32 * wb;
      if (rig.rightElbow) rig.rightElbow.rotation.x = -0.24 - Math.max(0, -stride) * 0.32 * wb;
      rig.headGroup.rotation.y = Math.sin(worldTime * 1.15 + p.slotIndex * 2) * 0.15 * (1 - wb);
      rig.headGroup.rotation.x = breath * 0.03;
    } else {
      const breath = Math.sin(worldTime * 2.7 + p.slotIndex);
      rig.bodyGroup.position.y = breath * 0.025;
      rig.headGroup.rotation.y = Math.sin(worldTime * 1.15 + p.slotIndex * 2) * 0.15;
      rig.headGroup.rotation.x = breath * 0.035;
      rig.leftArm.rotation.x = -0.14 - breath * 0.04;
      rig.leftArm.rotation.z = -0.08;
      rig.rightArm.rotation.x = -0.22 + breath * 0.05;
      rig.rightArm.rotation.z = 0.08;
      if (rig.leftElbow) rig.leftElbow.rotation.x = -0.22 - breath * 0.05;
      if (rig.rightElbow) rig.rightElbow.rotation.x = -0.26 + breath * 0.05;
    }

    // Hand Magic Circle state: stays ON for 100% of casting duration (no 2.5s timeout),
    // dynamically colored by spell element, and fades out strictly on launch/cancel/interrupt.
    const isActivelyCasting = castPhase !== 'none' || Boolean(p.activeChannel);
    if (isActivelyCasting) {
      entry.handSigilFade = THREE.MathUtils.damp(entry.handSigilFade, 1, 14, dt);
    } else {
      const fadeRate = entry.castReleaseTimer > 0 ? 10 : 16;
      entry.handSigilFade = THREE.MathUtils.damp(entry.handSigilFade, 0, fadeRate, dt);
    }

    const castTarget3p =
      p.pendingCast?.castTarget ?? (activeSkillObj ? getSkillCastAnchor(activeSkillObj) : 'hand');
    const useWeaponSigil3p = castTarget3p === 'weapon' && Boolean(rig.weaponSigil);

    if (rig.castSigil) {
      if (rig.castOrb) rig.castOrb.visible = false;
      if (entry.handSigilFade > 0.01) {
        if (useWeaponSigil3p && rig.weaponSigil) {
          updateHandMagicCircleRig(rig.castSigil, worldTime, 0, entry.castElementHex);
          rig.castSigil.visible = false;
          rig.weaponSigil.visible = true;
          rig.weaponSigil.rotation.set(0, 0, 0);
          rig.weaponSigil.scale.setScalar(0.88 + entry.handSigilFade * 0.26);
          updateHandMagicCircleRig(
            rig.weaponSigil,
            worldTime,
            entry.handSigilFade,
            entry.castElementHex
          );
        } else {
          if (rig.weaponSigil) {
            updateHandMagicCircleRig(rig.weaponSigil, worldTime, 0, entry.castElementHex);
            rig.weaponSigil.visible = false;
          }
          rig.castSigil.visible = true;
          rig.castSigil.position.set(0, -0.37, 0.04);
          rig.castSigil.rotation.set(Math.PI / 2, 0, 0);
          rig.castSigil.scale.setScalar(0.88 + entry.handSigilFade * 0.26);
          updateHandMagicCircleRig(
            rig.castSigil,
            worldTime,
            entry.handSigilFade,
            entry.castElementHex
          );
        }
      } else {
        updateHandMagicCircleRig(rig.castSigil, worldTime, 0, entry.castElementHex);
        rig.castSigil.visible = false;
        if (rig.weaponSigil) {
          updateHandMagicCircleRig(rig.weaponSigil, worldTime, 0, entry.castElementHex);
          rig.weaponSigil.visible = false;
        }
      }
    } else if (rig.castOrb) {
      rig.castOrb.visible = castPhase !== 'none';
    }

    if (castPhase === 'reciting') {
      const chantOsc = Math.sin(worldTime * 7.2);
      const chantCos = Math.cos(worldTime * 7.2);
      rig.bodyGroup.position.y = Math.max(rig.bodyGroup.position.y, 0.04 + Math.sin(worldTime * 5.2) * 0.04);
      if (useWeaponSigil3p) {
        rig.rightArm.rotation.x = -1.42 + chantCos * 0.1;
        rig.rightArm.rotation.z = 0.22;
        rig.leftArm.rotation.x = -0.95 + chantOsc * 0.12;
        rig.leftArm.rotation.z = -0.24;
      } else {
        rig.leftArm.rotation.x = -1.7 + chantOsc * 0.14;
        rig.leftArm.rotation.z = -0.36;
        rig.rightArm.rotation.x = -1.75 + chantCos * 0.14;
        rig.rightArm.rotation.z = 0.36;
      }
      if (rig.leftElbow) rig.leftElbow.rotation.x = -0.48;
      if (rig.rightElbow) rig.rightElbow.rotation.x = -0.48;
      rig.headGroup.rotation.x = -0.22 + chantOsc * 0.06;
    } else if (castPhase === 'ready') {
      const urgency =
        p.pendingCast &&
        p.pendingCast.maxReadyTime > 0 &&
        p.pendingCast.maxReadyTime - p.pendingCast.elapsed < 1.6
          ? 0.035
          : p.mp < 25
          ? 0.03
          : 0.008;
      rig.bodyGroup.rotation.x = 0.06;
      rig.bodyGroup.rotation.z = Math.sin(worldTime * 32) * urgency;
      rig.rightArm.rotation.x = useWeaponSigil3p ? -1.45 : -1.25;
      rig.rightArm.rotation.z = 0.1;
      rig.leftArm.rotation.x = useWeaponSigil3p ? -0.65 : -0.78;
      rig.leftArm.rotation.z = -0.26;
      if (rig.leftElbow) rig.leftElbow.rotation.x = -0.36;
      if (rig.rightElbow) rig.rightElbow.rotation.x = -0.32;
      rig.headGroup.rotation.x = -0.05;
    }

    if (p.isBlocking && p.equipment.shield && castPhase === 'none' && !p.activeChannel) {
      rig.bodyGroup.rotation.y -= 0.18;
      rig.bodyGroup.rotation.x += 0.08;
      rig.leftArm.rotation.x = -1.16;
      rig.leftArm.rotation.y = 0.78;
      rig.leftArm.rotation.z = 0.24;
      if (rig.leftElbow) rig.leftElbow.rotation.x = -0.82;
      rig.rightArm.rotation.x = -0.58;
      rig.rightArm.rotation.z = 0.18;
    }

    // Smooth Anticipation -> Explosive Forward Strike -> Recovery + Forward ArcSlashRibbon
    let bodyRibbonActive = false;
    let bodyRibbonProgress = 0;
    let bodyRibbonDir: 1 | -1 = 1;
    let bodyRibbonTilt = 0.28;
    let bodyRibbonScale = 1;
    let bodyRibbonPrim = p.classId === 'vanguard' ? 0xfbbf24 : 0xf8fafc;
    let bodyRibbonSec = p.classId === 'vanguard' ? 0xd97706 : 0x38bdf8;

    if (entry.attackTimer > 0) {
      const u = 1 - entry.attackTimer / 0.28;
      // 3-phase curve: anticipation (0..0.22), explosive strike (0.22..0.58), smooth recovery (0.58..1.0)
      const phaseSwing =
        u < 0.22
          ? -Math.sin((u / 0.22) * (Math.PI / 2)) * 0.32
          : u < 0.58
          ? -0.32 + ((u - 0.22) / 0.36) * 1.32
          : 1.0 - Math.pow((u - 0.58) / 0.42, 1.4);
      const strikeFrac = THREE.MathUtils.clamp((u - 0.18) / 0.55, 0, 1);
      const step = entry.attackCombo % 3;

      if (p.classId === 'knight' || p.classId === 'vanguard') {
        if (strikeFrac > 0 && strikeFrac < 1 && !(p.classId === 'vanguard' && step === 1)) {
          bodyRibbonActive = true;
          bodyRibbonProgress = strikeFrac;
          bodyRibbonDir = step === 1 ? -1 : 1;
          bodyRibbonTilt = step === 0 ? 0.32 : step === 1 ? -0.32 : 0.04;
          bodyRibbonScale = step === 2 ? 1.24 : 1.04;
        }
      }

      if (p.classId === 'knight') {
        if (step === 2) {
          rig.bodyGroup.rotation.x += 0.36 * Math.max(0, phaseSwing);
          rig.bodyGroup.position.y += 0.14 * Math.sin(u * Math.PI);
          rig.rightArm.rotation.x = -0.6 - phaseSwing * 1.55;
          rig.leftArm.rotation.x = -0.95;
        } else {
          const dir = step === 0 ? 1 : -1;
          rig.bodyGroup.rotation.y += dir * (-0.14 + Math.max(-0.2, phaseSwing) * 0.28);
          rig.bodyGroup.rotation.x += 0.24 * Math.max(0, phaseSwing);
          rig.rightArm.rotation.x = -0.45 - phaseSwing * 1.35;
          rig.rightArm.rotation.z = dir * 0.38 * Math.max(0, phaseSwing);
          rig.leftArm.rotation.x = -0.92;
          rig.leftArm.rotation.y = 0.35;
        }
      } else if (p.classId === 'vanguard') {
        if (step === 1) {
          rig.bodyGroup.rotation.x += 0.28 * Math.max(0, phaseSwing);
          rig.leftArm.rotation.x = -1.55 * Math.max(0, phaseSwing);
          rig.leftArm.rotation.y = 0.65 * Math.max(0, phaseSwing);
          rig.rightArm.rotation.x = -0.6;
        } else if (step === 2) {
          rig.bodyGroup.position.y += 0.22 * Math.sin(u * Math.PI);
          rig.bodyGroup.rotation.x += 0.4 * Math.max(0, phaseSwing);
          rig.rightArm.rotation.x = -0.7 - phaseSwing * 1.65;
          rig.leftArm.rotation.x = -1.2 * Math.max(0, phaseSwing);
        } else {
          rig.bodyGroup.rotation.x += 0.26 * Math.max(0, phaseSwing);
          rig.leftArm.rotation.x = -1.15 * Math.max(0, phaseSwing);
          rig.leftArm.rotation.y = 0.45 * Math.max(0, phaseSwing);
          rig.rightArm.rotation.x = -0.55 - phaseSwing * 1.45;
          rig.rightArm.rotation.z = 0.2 * Math.max(0, phaseSwing);
        }
      } else {
        const snap = Math.sin(u * Math.PI);
        rig.bodyGroup.rotation.x += 0.22 * snap;
        rig.rightArm.rotation.x = -1.85 * snap;
        rig.leftArm.rotation.x = -0.75 * snap;
        rig.leftArm.rotation.z = -0.25 * snap;
      }
    }

    if (entry.castReleaseTimer > 0) {
      const u = 1 - entry.castReleaseTimer / 0.44;
      const blast = Math.sin(u * Math.PI);
      const phaseSwing =
        u < 0.2
          ? -Math.sin((u / 0.2) * (Math.PI / 2)) * 0.36
          : u < 0.62
          ? -0.36 + ((u - 0.2) / 0.42) * 1.36
          : 1.0 - Math.pow((u - 0.62) / 0.38, 1.4);
      const arch = entry.castArchetype;

      if (arch === 'dash') {
        rig.bodyGroup.rotation.x += 0.52 * blast;
        rig.rightArm.rotation.x = -1.75 * blast;
        rig.leftArm.rotation.x = 0.72 * blast;
        rig.leftLeg.rotation.x = 0.45 * blast;
        rig.rightLeg.rotation.x = -0.52 * blast;
      } else if (arch === 'wave_slash') {
        const strikeFrac = THREE.MathUtils.clamp((u - 0.14) / 0.62, 0, 1);
        if (strikeFrac > 0 && strikeFrac < 1) {
          bodyRibbonActive = true;
          bodyRibbonProgress = strikeFrac;
          bodyRibbonDir = 1;
          bodyRibbonTilt = 0.16;
          bodyRibbonScale = 1.32;
          bodyRibbonPrim = entry.castElementHex;
          bodyRibbonSec = entry.castSecondaryHex;
        }
        rig.bodyGroup.rotation.y += -0.18 + Math.max(-0.2, phaseSwing) * 0.36;
        rig.bodyGroup.rotation.x += 0.32 * blast;
        rig.rightArm.rotation.x = -0.6 - phaseSwing * 1.55;
        rig.rightArm.rotation.z = 0.55 * blast;
      } else if (arch === 'heavy_melee') {
        const strikeFrac = THREE.MathUtils.clamp((u - 0.35) / 0.5, 0, 1);
        if (strikeFrac > 0 && strikeFrac < 1) {
          bodyRibbonActive = true;
          bodyRibbonProgress = strikeFrac;
          bodyRibbonDir = 1;
          bodyRibbonTilt = 0.02;
          bodyRibbonScale = 1.38;
          bodyRibbonPrim = entry.castElementHex;
          bodyRibbonSec = entry.castSecondaryHex;
        }
        // Short airborne spin leap + descending forward slam
        const airArc = Math.sin(Math.min(1, u * 1.35) * Math.PI);
        rig.bodyGroup.position.y += airArc * 0.44;
        rig.bodyGroup.rotation.y += Math.min(1, u * 1.4) * Math.PI * 2;
        rig.bodyGroup.rotation.x += 0.48 * Math.max(0, phaseSwing);
        rig.rightArm.rotation.x = -0.8 - phaseSwing * 1.75;
        rig.leftArm.rotation.x = -0.7 - phaseSwing * 1.55;
      } else if (arch === 'aerial_aoe') {
        rig.bodyGroup.position.y += blast * 0.24;
        rig.leftArm.rotation.x = -2.7 * blast;
        rig.rightArm.rotation.x = -2.7 * blast;
        rig.headGroup.rotation.x = -0.35 * blast;
      } else if (arch === 'buff_heal') {
        rig.bodyGroup.position.y += blast * 0.16;
        rig.leftArm.rotation.x = -1.65 * blast;
        rig.rightArm.rotation.x = -1.65 * blast;
        rig.leftArm.rotation.z = -0.45 * blast;
        rig.rightArm.rotation.z = 0.45 * blast;
        rig.headGroup.rotation.x = -0.22 * blast;
      } else {
        // Archetype C ('projectile'): extend casting arm forward toward target
        rig.bodyGroup.rotation.x += 0.3 * blast;
        rig.rightArm.rotation.x = -1.55 * blast;
        rig.leftArm.rotation.x = -1.75 * blast;
        rig.leftArm.rotation.z = -0.18 * blast;
      }
    }

    if (rig.arcSlashRibbon) {
      updateArcSlashRibbonMesh(
        rig.arcSlashRibbon,
        bodyRibbonActive && !isPrimaryFps,
        bodyRibbonProgress,
        bodyRibbonPrim,
        bodyRibbonSec,
        bodyRibbonDir,
        bodyRibbonTilt,
        bodyRibbonScale,
        1.08
      );
    }

    if (entry.incantCompleteTimer > 0) {
      const u = 1 - entry.incantCompleteTimer / 0.35;
      rig.bodyGroup.position.y += Math.sin(u * Math.PI) * 0.24;
    }

    if (entry.potionTimer > 0) {
      const u = 1 - entry.potionTimer / 0.55;
      const drink = Math.sin(u * Math.PI);
      rig.leftArm.rotation.x = -2.15 * drink;
      rig.leftArm.rotation.z = 0.45 * drink;
      rig.headGroup.rotation.x = -0.32 * drink;
    }

    if (entry.interactTimer > 0 && entry.attackTimer <= 0 && castPhase === 'none') {
      const u = 1 - entry.interactTimer / 0.34;
      const reach = Math.sin(u * Math.PI);
      rig.leftArm.rotation.x = -1.25 * reach;
      rig.headGroup.rotation.x = 0.22 * reach;
    }

    if (entry.levelTimer > 0) {
      const u = 1 - entry.levelTimer / 0.85;
      const jump = Math.sin(u * Math.PI);
      rig.bodyGroup.position.y += jump * 0.58;
      rig.bodyGroup.rotation.y += u * Math.PI * 2;
      rig.leftArm.rotation.x = -2.45 * jump;
      rig.rightArm.rotation.x = -2.45 * jump;
      rig.leftArm.rotation.z = -0.4 * jump;
      rig.rightArm.rotation.z = 0.4 * jump;
    }

    if (entry.hurtTimer > 0) {
      const flinch = entry.hurtTimer / 0.26;
      rig.bodyGroup.rotation.x -= 0.34 * flinch;
      rig.headGroup.rotation.x -= 0.25 * flinch;
    }
    if (isStunned) {
      rig.headGroup.rotation.z = Math.sin(worldTime * 15) * 0.26;
      rig.headGroup.rotation.y = Math.cos(worldTime * 11) * 0.34;
      rig.bodyGroup.rotation.x += 0.14;
    } else if (isChilled) {
      rig.bodyGroup.rotation.z += Math.sin(worldTime * 36) * 0.04;
    }

    const isFortified = p.statuses.some((s) => s.id === 'fortify');
    let statusTint: number | null = null;
    let statusTintAmt = 0;
    if (entry.potionTimer > 0) {
      statusTint = 0x34d399;
      statusTintAmt = 0.4 * Math.sin((1 - entry.potionTimer / 0.55) * Math.PI);
    } else if (entry.levelTimer > 0) {
      statusTint = 0xfbbf24;
      statusTintAmt = 0.45 * Math.sin((1 - entry.levelTimer / 0.85) * Math.PI);
    } else if (isChilled) {
      statusTint = 0x38bdf8;
      statusTintAmt = 0.35;
    } else if (isBurning) {
      statusTint = 0xf97316;
      statusTintAmt = 0.2 + Math.sin(worldTime * 14) * 0.1;
    } else if (isFortified) {
      statusTint = 0xfbbf24;
      statusTintAmt = 0.18 + Math.sin(worldTime * 8) * 0.07;
    } else if (isRegen) {
      statusTint = 0x34d399;
      statusTintAmt = 0.16 + Math.sin(worldTime * 7) * 0.06;
    } else if (isHaste) {
      statusTint = 0x38bdf8;
      statusTintAmt = 0.14 + Math.sin(worldTime * 10) * 0.05;
    }

    this.applyActorHitEmissive(rig, p.hitFlash, statusTint, statusTintAmt);
  }

  private animateEnemyRig(
    e: EnemyEntity,
    entry: EnemyEntry,
    dt: number,
    worldTime: number
  ) {
    const rig = entry.rig;
    if (entry.prevAiState === 'windup' && e.aiState === 'recover') {
      entry.strikeTimer = 0.32;
    }
    if (e.hitFlash > 0.08 || e.hp < entry.prevHp - 0.5) {
      entry.hurtTimer = 0.24;
      const backScale = e.isBoss ? 0.14 : 0.36;
      const flen = Math.hypot(e.facingX, e.facingY) || 1;
      entry.recoilX = -(e.facingX / flen) * backScale;
      entry.recoilZ = -(e.facingY / flen) * backScale;
    }
    entry.prevHp = e.hp;
    entry.prevAiState = e.aiState;
    entry.strikeTimer = Math.max(0, entry.strikeTimer - dt);
    entry.hurtTimer = Math.max(0, entry.hurtTimer - dt);
    entry.recoilX = THREE.MathUtils.damp(entry.recoilX, 0, 14, dt);
    entry.recoilZ = THREE.MathUtils.damp(entry.recoilZ, 0, 14, dt);

    const targetYaw = Math.atan2(e.facingX, e.facingY);
    let yawDiff = targetYaw - entry.yawCurrent;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    entry.yawCurrent += yawDiff * (1 - Math.exp(-14 * dt));

    rig.bodyGroup.rotation.order = 'YXZ';
    rig.bodyGroup.rotation.set(0, entry.yawCurrent, 0);
    rig.bodyGroup.position.set(entry.recoilX, 0, entry.recoilZ);
    rig.headGroup.rotation.set(0, 0, 0);
    rig.leftLeg.rotation.set(0, 0, 0);
    rig.rightLeg.rotation.set(0, 0, 0);
    rig.leftArm.rotation.set(0, 0, 0);
    rig.rightArm.rotation.set(0, 0, 0);

    const dispSpeed =
      dt > 0.0001 ? Math.hypot(e.x - entry.lastSimX, e.y - entry.lastSimY) / dt : 0;
    entry.lastSimX = e.x;
    entry.lastSimY = e.y;
    const velSpeed = Math.hypot(e.vx, e.vy);
    const speed = Math.max(velSpeed, dispSpeed);
    const moving = speed > 4;
    entry.walkBlend = THREE.MathUtils.damp(entry.walkBlend, moving ? 1 : 0, 14, dt);
    const wb = entry.walkBlend;

    const isStunned = e.statuses.some((s) => s.id === 'stun');
    const isChilled = e.statuses.some((s) => s.id === 'chill');
    const isBurning = e.statuses.some((s) => s.id === 'burn' || s.id === 'poison');

    if (e.isFlying) {
      const hoverAmp = e.type === 'dragon' ? 0.28 : e.type === 'wyvern' ? 0.22 : 0.16;
      const flapFreq =
        e.aiState === 'windup' ? 12.5 : moving ? 8.8 : e.type === 'raven' || e.type === 'wasp' ? 11.5 : 5.4;
      const hover = Math.sin(worldTime * 3.6 + entry.seed) * hoverAmp;
      rig.bodyGroup.position.y = hover;
      rig.bodyGroup.rotation.x = THREE.MathUtils.lerp(0.03, 0.11, wb);
      rig.headGroup.rotation.x = e.aiState === 'windup' ? -0.28 : 0.05;
      rig.headGroup.rotation.y = Math.sin(worldTime * 2.2 + entry.seed) * 0.16;
      rig.leftLeg.rotation.x = 0.34;
      rig.rightLeg.rotation.x = 0.34;
      if (rig.wingsGroup && rig.wingsGroup.children.length >= 2) {
        const flapZ = Math.sin(worldTime * flapFreq + entry.seed) * (e.type === 'wasp' ? 0.62 : 0.48);
        const sweepY = Math.cos(worldTime * flapFreq + entry.seed) * 0.18;
        rig.wingsGroup.children[0].rotation.z = flapZ;
        rig.wingsGroup.children[1].rotation.z = -flapZ;
        rig.wingsGroup.children[0].rotation.y = 0.12 + sweepY;
        rig.wingsGroup.children[1].rotation.y = -0.12 - sweepY;
      }
      if (rig.tailGroup) {
        rig.tailGroup.rotation.x = Math.sin(worldTime * 4.5 + entry.seed) * 0.14;
      }
    } else if (e.type === 'slime') {
      const hopPhase = Math.abs(Math.sin(worldTime * (3.2 + wb * 4.5) + entry.seed));
      const squashY = 0.84 + hopPhase * 0.34;
      const stretchXZ = 1 / Math.sqrt(squashY);
      rig.bodyGroup.scale.set(stretchXZ, squashY, stretchXZ);
      rig.bodyGroup.position.y = hopPhase * (0.1 + wb * 0.24);
      for (let c = 0; c < rig.bodyGroup.children.length; c++) {
        const ch = rig.bodyGroup.children[c];
        if (ch.userData?.slimeCore) {
          ch.rotation.y = worldTime * 1.8;
          ch.rotation.x = worldTime * 1.1;
          ch.position.y = 0.46 + Math.sin(worldTime * 4 + entry.seed) * 0.06;
        }
      }
    } else if (e.type === 'mimic') {
      const hop = Math.abs(Math.sin(e.animTimer * 1.9)) * wb;
      rig.bodyGroup.position.y = hop * 0.18;
      rig.bodyGroup.rotation.z = Math.sin(e.animTimer * 1.9) * 0.09 * wb;
      rig.leftLeg.rotation.x = hop * 0.65;
      rig.rightLeg.rotation.x = -hop * 0.65;
      const snapOpen =
        e.aiState === 'windup'
          ? -0.78
          : entry.strikeTimer > 0
          ? -0.15
          : -0.24 - Math.abs(Math.sin(worldTime * (2.6 + wb * 5.2) + entry.seed)) * 0.32;
      rig.headGroup.rotation.x = snapOpen;
      for (let c = 0; c < rig.bodyGroup.children.length; c++) {
        const ch = rig.bodyGroup.children[c];
        if (ch.userData?.mimicTongue) {
          ch.rotation.y = Math.sin(worldTime * 7.5 + entry.seed) * 0.28;
        }
      }
    } else if (e.type === 'spider' || e.type === 'scorpion') {
      const crawlFreq = worldTime * (3.2 + wb * 11.5);
      rig.bodyGroup.position.y = Math.sin(crawlFreq * 2) * 0.03 * wb;
      rig.bodyGroup.rotation.z = Math.sin(crawlFreq) * 0.04 * wb;
      for (let c = 0; c < rig.bodyGroup.children.length; c++) {
        const ch = rig.bodyGroup.children[c];
        const legIdx = ch.userData?.spiderLegIdx;
        if (typeof legIdx === 'number') {
          const swing = Math.sin(crawlFreq + legIdx * 1.45) * (0.28 * wb + 0.05);
          ch.rotation.y = swing;
          ch.rotation.x = Math.cos(crawlFreq + legIdx * 1.45) * 0.12 * wb;
        }
      }
      if (rig.tailGroup) {
        rig.tailGroup.rotation.x =
          e.aiState === 'windup' ? 0.55 : Math.sin(worldTime * 3.8 + entry.seed) * 0.18;
      }
    } else if (e.type === 'elemental') {
      rig.bodyGroup.position.y = 0.2 + Math.sin(worldTime * 3.4 + entry.seed) * 0.14;
      rig.bodyGroup.rotation.x = 0.08 * wb;
      for (let c = 0; c < rig.bodyGroup.children.length; c++) {
        const ch = rig.bodyGroup.children[c];
        if (ch.userData?.isElemCore) {
          ch.rotation.y = worldTime * 2.1;
          ch.rotation.x = Math.sin(worldTime * 1.5) * 0.25;
        } else if (typeof ch.userData?.orbitShardIdx === 'number') {
          const idx = ch.userData.orbitShardIdx as number;
          const a = worldTime * 1.9 + (idx * Math.PI * 2) / 6;
          ch.position.set(
            Math.cos(a) * 0.62,
            0.95 + Math.sin(worldTime * 3.4 + idx) * 0.16,
            Math.sin(a) * 0.62
          );
          ch.rotation.y = -a;
        }
      }
    } else if (e.type === 'necromancer' || e.type === 'lich' || e.type === 'wraith') {
      rig.bodyGroup.position.y = 0.2 + Math.sin(worldTime * 3.4 + entry.seed) * 0.1;
      rig.bodyGroup.rotation.x = 0.05 * wb;
      rig.leftArm.rotation.x = -0.65 + Math.sin(worldTime * 3 + entry.seed) * 0.18;
      rig.rightArm.rotation.x = -0.9 + Math.cos(worldTime * 3 + entry.seed) * 0.16;
      rig.leftLeg.rotation.x = 0.16;
      rig.rightLeg.rotation.x = 0.26;
    } else if (e.type === 'demon_king' || e.type === 'demon' || e.type === 'warden') {
      rig.bodyGroup.position.y =
        (e.type === 'demon_king' ? 0.15 : 0.04) + Math.sin(worldTime * 3.4 + entry.seed) * 0.08;
      const swing = Math.sin(e.animTimer * 1.3) * 0.54 * wb;
      rig.leftLeg.rotation.x = swing;
      rig.rightLeg.rotation.x = -swing;
      rig.leftArm.rotation.x = -0.35 - swing * 0.5;
      rig.rightArm.rotation.x = -0.45 + swing * 0.4;
      if (rig.wingsGroup && rig.wingsGroup.children.length >= 2) {
        const flapFreq = e.aiState === 'windup' ? 9.5 : 4.2;
        const flapAngle =
          e.aiState === 'windup'
            ? 0.52 + Math.sin(worldTime * flapFreq) * 0.15
            : 0.2 + Math.sin(worldTime * flapFreq) * 0.32;
        rig.wingsGroup.children[0].rotation.y = flapAngle;
        rig.wingsGroup.children[1].rotation.y = -flapAngle;
      }
      if (rig.tailGroup) {
        rig.tailGroup.rotation.y = Math.sin(worldTime * 4.0 + entry.seed) * 0.32;
      }
    } else if (e.type === 'golem' || e.type === 'treant' || e.type === 'dark_knight') {
      const stomp = Math.sin(e.animTimer * 1.15) * wb;
      rig.bodyGroup.rotation.z = stomp * 0.035;
      rig.bodyGroup.position.y = Math.abs(stomp) * 0.05;
      rig.leftLeg.rotation.x = stomp * 0.52;
      rig.rightLeg.rotation.x = -stomp * 0.52;
      rig.leftArm.rotation.x = -stomp * 0.6 - 0.15;
      rig.rightArm.rotation.x = stomp * 0.6 - 0.15;
    } else if (e.type === 'archer') {
      const stride = Math.sin(e.animTimer * 1.45) * 0.65 * wb;
      rig.bodyGroup.position.y = Math.abs(stride) * 0.04;
      rig.leftLeg.rotation.x = stride;
      rig.rightLeg.rotation.x = -stride;
      rig.leftArm.rotation.x = -0.85;
      rig.rightArm.rotation.x = -0.55;
      rig.headGroup.rotation.y = Math.sin(worldTime * 2 + entry.seed) * 0.16 * (1 - wb * 0.5);
    } else if (
      e.type === 'wolf' ||
      e.type === 'fenrir' ||
      e.type === 'tiger' ||
      e.type === 'boar' ||
      e.type === 'chimera'
    ) {
      const gallop = Math.sin(e.animTimer * 2.15) * wb;
      const idleBreath = Math.sin(worldTime * 2.8 + entry.seed) * 0.018 * (1 - wb);
      rig.bodyGroup.position.y = Math.abs(gallop) * 0.065 + idleBreath;
      rig.bodyGroup.rotation.x = gallop * 0.03;
      rig.leftLeg.rotation.x = gallop * 0.82;
      rig.rightLeg.rotation.x = -gallop * 0.68;
      rig.leftArm.rotation.x = -gallop * 0.8;
      rig.rightArm.rotation.x = gallop * 0.72;
      rig.headGroup.rotation.y = Math.sin(worldTime * 2.4 + entry.seed) * 0.14 * (1 - wb * 0.5);
      rig.headGroup.rotation.x = -0.04 * wb + 0.04 * (1 - wb);
      if (rig.tailGroup) {
        rig.tailGroup.rotation.y = Math.sin(worldTime * (4.5 + wb * 6.5) + entry.seed) * 0.38;
        rig.tailGroup.rotation.x = -0.08 + wb * 0.16;
      }
      if (rig.wingsGroup && rig.wingsGroup.children.length >= 2) {
        const flap = Math.sin(worldTime * 5.2 + entry.seed) * 0.24;
        rig.wingsGroup.children[0].rotation.z = flap;
        rig.wingsGroup.children[1].rotation.z = -flap;
      }
    } else {
      const stride = Math.sin(e.animTimer * 1.55) * 0.68 * wb;
      rig.bodyGroup.rotation.x = e.type === 'goblin' || e.type === 'kobold' ? 0.045 * wb : 0;
      rig.bodyGroup.position.y =
        Math.abs(stride) * 0.045 + Math.sin(worldTime * 2.2 + entry.seed) * 0.015 * (1 - wb);
      rig.leftLeg.rotation.x = stride;
      rig.rightLeg.rotation.x = -stride;
      rig.leftArm.rotation.x = -stride * 0.75 - 0.18 * (1 - wb);
      rig.rightArm.rotation.x = stride * 0.75 - 0.24 * (1 - wb);
      rig.headGroup.rotation.y =
        Math.sin(worldTime * 3.1 + entry.seed) *
        (e.type === 'goblin' || e.type === 'kobold' ? 0.22 : 0.12) *
        (1 - wb * 0.5);
      if (rig.tailGroup) {
        rig.tailGroup.rotation.y = Math.sin(worldTime * (3.5 + wb * 5) + entry.seed) * 0.26;
      }
    }

    const flyY3 = (e.z ?? 0) * SIM_TO_3D;
    for (let c = 0; c < rig.root.children.length; c++) {
      const child = rig.root.children[c];
      if (child.userData?.groundShadow) {
        child.position.y = 0.05 - flyY3;
        child.scale.setScalar(Math.max(0.52, 1 - flyY3 * 0.08));
      }
    }

    if (rig.eliteAuraMesh) {
      rig.eliteAuraMesh.position.y = 0.06 - flyY3;
      rig.eliteAuraMesh.rotation.z = worldTime * 1.35;
      rig.eliteAuraMesh.scale.setScalar(1 + Math.sin(worldTime * 4.5 + entry.seed) * 0.06);
    }

    if (e.aiState === 'windup') {
      if (e.type === 'wolf' || e.type === 'fenrir' || e.type === 'tiger' || e.type === 'boar') {
        rig.bodyGroup.rotation.x = 0.22;
        rig.bodyGroup.position.y = -0.08;
        rig.headGroup.rotation.x = -0.25;
      } else if (e.isFlying) {
        rig.bodyGroup.rotation.x = -0.24;
        rig.headGroup.rotation.x = -0.34;
        rig.bodyGroup.position.y += 0.18;
      } else {
        rig.bodyGroup.rotation.x -= 0.28;
        rig.bodyGroup.rotation.z += Math.sin(worldTime * 34) * 0.045;
        rig.rightArm.rotation.x = -2.25;
        rig.rightArm.rotation.z = 0.24;
        rig.leftArm.rotation.x = -1.05;
        rig.headGroup.rotation.x = -0.18;
      }
      if (rig.windupRing) {
        const baseScale =
          e.type === 'demon_king'
            ? 2.15
            : e.type === 'dragon'
            ? 2.0
            : e.type === 'chimera' || e.type === 'demon'
            ? 1.7
            : e.type === 'warden'
            ? 1.55
            : e.type === 'wyvern'
            ? 1.45
            : e.type === 'golem' || e.type === 'treant' || e.type === 'dark_knight'
            ? 1.25
            : e.type === 'gargoyle' || e.type === 'fenrir'
            ? 1.12
            : e.type === 'wolf' || e.type === 'raven' || e.type === 'slime'
            ? 0.86
            : 0.96;
        const pulse = 1 + Math.sin(worldTime * 16) * 0.15;
        rig.windupRing.visible = true;
        rig.windupRing.position.y = 0.06 - flyY3;
        rig.windupRing.scale.setScalar(baseScale * pulse);
      }
    } else if (rig.windupRing) {
      rig.windupRing.visible = false;
    }

    if (entry.strikeTimer > 0) {
      const u = 1 - entry.strikeTimer / 0.32;
      const smash = Math.sin(u * Math.PI);
      if (
        e.type === 'wolf' ||
        e.type === 'fenrir' ||
        e.type === 'tiger' ||
        e.type === 'boar' ||
        e.type === 'chimera'
      ) {
        rig.bodyGroup.position.y += 0.22 * smash;
        rig.bodyGroup.rotation.x -= 0.28 * smash;
        rig.headGroup.rotation.x = 0.3 * smash;
        rig.leftLeg.rotation.x = -0.75 * smash;
        rig.rightLeg.rotation.x = -0.75 * smash;
      } else {
        rig.bodyGroup.rotation.x += 0.44 * smash;
        rig.bodyGroup.position.y += 0.12 * smash;
        rig.rightArm.rotation.x = -2.15 + u * 2.95;
        rig.leftArm.rotation.x = -0.6 + u * 0.9;
        rig.headGroup.rotation.x = 0.22 * smash;
      }
    }

    if (entry.hurtTimer > 0) {
      const flinch = entry.hurtTimer / 0.24;
      rig.bodyGroup.rotation.x -= 0.38 * flinch;
      rig.headGroup.rotation.x -= 0.25 * flinch;
    }
    if (isStunned) {
      rig.headGroup.rotation.z = Math.sin(worldTime * 14 + entry.seed) * 0.28;
      rig.headGroup.rotation.y = Math.cos(worldTime * 11 + entry.seed) * 0.38;
      rig.bodyGroup.rotation.z += Math.sin(worldTime * 9) * 0.09;
      rig.leftArm.rotation.x = 0.25;
      rig.rightArm.rotation.x = 0.25;
    } else if (isChilled) {
      rig.bodyGroup.rotation.z += Math.sin(worldTime * 34) * 0.035;
    }

    const isTaunted = e.statuses.some((s) => s.id === 'taunt');
    let statusTint: number | null = null;
    let statusTintAmt = 0;
    if (e.aiState === 'windup') {
      statusTint = 0xef4444;
      statusTintAmt = 0.3 + Math.sin(worldTime * 18) * 0.15;
    } else if (isChilled) {
      statusTint = 0x38bdf8;
      statusTintAmt = 0.38;
    } else if (isBurning) {
      statusTint = 0xf97316;
      statusTintAmt = 0.26 + Math.sin(worldTime * 15) * 0.12;
    } else if (isTaunted) {
      statusTint = 0xdc2626;
      statusTintAmt = 0.22 + Math.sin(worldTime * 10) * 0.08;
    } else if (e.isNamedElite) {
      const elTint =
        e.spellElement === 'fire'
          ? 0xf97316
          : e.spellElement === 'ice'
          ? 0x38bdf8
          : e.spellElement === 'lightning'
          ? 0xfacc15
          : e.spellElement === 'wind'
          ? 0x34d399
          : 0xa855f7;
      statusTint = elTint;
      statusTintAmt = 0.22 + Math.sin(worldTime * 6) * 0.08;
    }

    this.applyActorHitEmissive(rig, e.hitFlash, statusTint, statusTintAmt);
  }

  public render(
    dt: number,
    snapshot: GameSnapshot,
    localPlayerIds: string[],
    aimWorld: { x: number; y: number; z?: number } | null,
    activeNpcId: string | null = null,
    voiceListening = false
  ) {
    const nowWallMs = performance.now();
    if (this.fpsLastWallMs > 0) {
      const frameDeltaMs = nowWallMs - this.fpsLastWallMs;
      // Ignore tab-switch pauses (>250ms) when measuring display FPS
      if (frameDeltaMs > 0 && frameDeltaMs < 250) {
        this.fpsAccumMs += frameDeltaMs;
        this.fpsFrameCount += 1;
        if (this.fpsAccumMs >= 450) {
          this.currentFps = Math.max(1, Math.round((this.fpsFrameCount * 1000) / this.fpsAccumMs));
          this.fpsAccumMs = 0;
          this.fpsFrameCount = 0;
        }
      }
    }
    this.fpsLastWallMs = nowWallMs;

    this.renderFrameCount = (this.renderFrameCount + 1) & 0x3fffffff;
    this.resize();
    this.lastSnapshot = snapshot;

    // 1. Update First-Person Camera around primary local hero
    const primaryId = localPlayerIds[0];
    const leadHero =
      snapshot.players.find((p) => p.id === primaryId) ??
      snapshot.players.find((p) => localPlayerIds.includes(p.id)) ??
      snapshot.players[0];

    if (leadHero) {
      this.syncWorldDimension(snapshot, leadHero);

      const targetX = leadHero.x * SIM_TO_3D;
      const targetZ = leadHero.y * SIM_TO_3D;

      if (!this.focusInitialized || Math.hypot(targetX - this.camFocusX, targetZ - this.camFocusZ) > 12) {
        this.camFocusX = targetX;
        this.camFocusZ = targetZ;
        this.focusInitialized = true;
      } else {
        this.camFocusX = THREE.MathUtils.damp(this.camFocusX, targetX, 24, dt);
        this.camFocusZ = THREE.MathUtils.damp(this.camFocusZ, targetZ, 24, dt);
      }

      // Soft sky-blue horizon fog & biome atmosphere (FogExp2 density 0.0015 in overworld)
      let cityHere: ReturnType<typeof getSafeCityAt> = null;
      let overworldBiomeNow: string | null = null;
      if (this.activeDungeonId !== null) {
        this.currentBiome = this.activeDungeonBiome ?? 'ruin';
        if (this.currentBiome === 'volcanic') this.targetSkyColor.setHex(0x220c0c);
        else if (this.currentBiome === 'frost') this.targetSkyColor.setHex(0x0c1e33);
        else if (this.currentBiome === 'grass') this.targetSkyColor.setHex(0x0d2118);
        else this.targetSkyColor.setHex(0x111524);
      } else {
        const ltx = Math.floor(leadHero.x / TILE_SIZE);
        const lty = Math.floor(leadHero.y / TILE_SIZE);
        overworldBiomeNow = getDetailedBiomeAt(ltx, lty);
        cityHere = getSafeCityAt(ltx, lty);
        if (cityHere) {
          this.currentBiome = 'city';
          this.targetSkyColor.setHex(0x7eb8e8); // Crisp soft sky blue
        } else if (
          ltx >= DEMON_KING_CITADEL_BOUNDS.x0 &&
          ltx <= DEMON_KING_CITADEL_BOUNDS.x1 &&
          lty >= DEMON_KING_CITADEL_BOUNDS.y0 &&
          lty <= DEMON_KING_CITADEL_BOUNDS.y1
        ) {
          this.currentBiome = 'citadel';
          this.targetSkyColor.setHex(0x4b2438); // Demon Citadel ember twilight
        } else {
          this.currentBiome = overworldBiomeNow as typeof this.currentBiome;
          if (overworldBiomeNow === 'volcanic') this.targetSkyColor.setHex(0x6b433b);
          else if (overworldBiomeNow === 'abyss') this.targetSkyColor.setHex(0x3a284c);
          else if (overworldBiomeNow === 'tundra') this.targetSkyColor.setHex(0x8bb9e3);
          else if (overworldBiomeNow === 'crystals') this.targetSkyColor.setHex(0x5b5899);
          else if (overworldBiomeNow === 'canyon') this.targetSkyColor.setHex(0x9bc0de);
          else if (overworldBiomeNow === 'forest') this.targetSkyColor.setHex(0x78b2dc);
          else if (overworldBiomeNow === 'lakes') this.targetSkyColor.setHex(0x7eb8e8);
          else this.targetSkyColor.setHex(0x85c0ec);
        }
      }
      this.skyBiomeColor.lerp(this.targetSkyColor, Math.min(1, dt * 2.5));
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.copy(this.skyBiomeColor);
        this.scene.fog.density = this.activeDungeonId !== null ? 0.018 : 0.0015;
      }
      this.flashlight.intensity =
        this.activeDungeonId !== null
          ? 1.45
          : this.currentBiome === 'abyss' || this.currentBiome === 'citadel'
          ? 0.65
          : 0.18;

      this.spellFlashTimer = Math.max(0, this.spellFlashTimer - dt);
      if (this.spellFlashTimer > 0) {
        this.spellFlashLight.visible = true;
        this.spellFlashLight.intensity =
          this.spellFlashBaseIntensity * (this.spellFlashTimer / Math.max(0.05, this.spellFlashMax));
      } else {
        this.spellFlashLight.visible = false;
        this.spellFlashLight.intensity = 0;
      }
      this.castCamKick = THREE.MathUtils.damp(this.castCamKick, 0, 14, dt);
      const shakePulse = this.combatVfx.consumeCameraShake();
      if (shakePulse > 0) this.camShake = Math.max(this.camShake, shakePulse);
      this.camShake = THREE.MathUtils.damp(this.camShake, 0, 12, dt);
      const shakeX = this.camShake > 0.002 ? Math.sin(snapshot.time * 58) * this.camShake * 0.45 : 0;
      const shakeY = this.camShake > 0.002 ? Math.cos(snapshot.time * 67) * this.camShake * 0.38 : 0;

      const camGroundY =
        this.activeDungeonId !== null
          ? 0
          : Math.max(this.getActiveGroundY(this.camFocusX, this.camFocusZ), OCEAN_WATER_Y + 0.2);
      const jumpY3 = (leadHero.z ?? 0) * SIM_TO_3D;
      if (leadHero.respawnTimer > 0) {
        this.camera.position.set(this.camFocusX, camGroundY + jumpY3 + 2.75, this.camFocusZ);
        this.camera.rotation.set(-0.48, this.yaw, 0.08, 'YXZ');
        if (this.fpRig) this.fpRig.root.visible = false;
      } else {
        const primaryEntry = this.playerEntries.get(leadHero.id);
        const bobY = (leadHero.z ?? 0) > 2 ? 0 : Math.sin(this.headBobPhase) * 0.032 * this.headBobAmount;
        const hurtKick = primaryEntry ? (primaryEntry.hurtTimer / 0.26) * 0.055 : 0;
        const camPitch = this.pitch + hurtKick + this.castCamKick + shakeY * 0.14;

        if (this.viewMode === 'first') {
          this.camera.position.set(
            this.camFocusX + shakeX * 0.5,
            camGroundY + EYE_HEIGHT + jumpY3 + bobY + shakeY * 0.5,
            this.camFocusZ
          );
          this.camera.rotation.set(camPitch, this.yaw, 0, 'YXZ');
        } else {
          if (this.fpRig) this.fpRig.root.visible = false;
          const cosP = Math.cos(camPitch);
          const fwdX = -Math.sin(this.yaw) * cosP;
          const fwdY = Math.sin(camPitch);
          const fwdZ = -Math.cos(this.yaw) * cosP;
          const rightX = Math.cos(this.yaw);
          const rightZ = -Math.sin(this.yaw);

          const pivotX = this.camFocusX + rightX * 0.45;
          const pivotY = camGroundY + 1.56 + jumpY3 + bobY * 0.35;
          const pivotZ = this.camFocusZ + rightZ * 0.45;

          const maxCamDist = 5.2;
          let camDist = maxCamDist;
          for (let d = 0.7; d <= maxCamDist; d += 0.32) {
            const tx = pivotX - fwdX * d;
            const tz = pivotZ - fwdZ * d;
            if (this.isCameraBlockedAt(tx, tz)) {
              camDist = Math.max(0.75, d - 0.35);
              break;
            }
          }

          const camX = pivotX - fwdX * camDist + shakeX;
          const camZ = pivotZ - fwdZ * camDist;
          const minCamY =
            Math.max(this.getActiveGroundY(camX, camZ), OCEAN_WATER_Y + 0.15) + 0.65;
          const camY = Math.max(minCamY, pivotY - fwdY * camDist + shakeY);
          this.camera.position.set(camX, camY, camZ);
          this.camera.rotation.set(camPitch, this.yaw, 0, 'YXZ');
        }
      }
    }

    const skyGroundY = this.getActiveGroundY(this.camFocusX, this.camFocusZ);
    // Center atmospheric sky dome around player camera so mountains & clouds stay in horizon
    this.skyDome.position.set(this.camFocusX, skyGroundY - 6, this.camFocusZ);
    _skyTint.setRGB(
      Math.min(0.95, 0.42 + this.skyBiomeColor.r * 0.65),
      Math.min(0.95, 0.44 + this.skyBiomeColor.g * 0.65),
      Math.min(0.98, 0.48 + this.skyBiomeColor.b * 0.65)
    );
    this.skyMat.color.copy(_skyTint);

    // Move key directional light with player so shadows stay crisp across 5400x3600 archipelago
    this.keyLight.position.set(this.camFocusX + 18, skyGroundY + 28, this.camFocusZ + 14);
    this.keyLight.target.position.set(this.camFocusX, skyGroundY, this.camFocusZ);
    this.keyLight.target.updateMatrixWorld();

    // Update nearby pooled dynamic point lights & drifting biome particles
    this.updateDynamicPointLights(snapshot);
    this.updateAmbientParticles(dt, snapshot.time);

    // 2. Update continuous open-world terrain + Ocean + Aurora + Streamed Sectors
    const inOverworld = this.activeDungeonId === null;
    const camTx = Math.floor(this.camFocusX / SIM_TILE_WORLD_UNITS);
    const camTy = Math.floor(this.camFocusZ / SIM_TILE_WORLD_UNITS);

    if (inOverworld) {
      this.updateOverworldTerrainWindow(this.camFocusX, this.camFocusZ);
      this.updateOverworldChunkStreaming(camTx, camTy);
      this.oceanMesh.position.set(this.camFocusX, OCEAN_WATER_Y, this.camFocusZ);
      this.oceanUniforms.uTime.value = snapshot.time;
      this.oceanUniforms.uSkyColor.value.copy(this.skyBiomeColor);
      if (this.mirrorWaterUniforms) {
        this.mirrorWaterUniforms.uTime.value = snapshot.time;
      }
      for (let i = 0; i < this.waterfallUniformsList.length; i++) {
        this.waterfallUniformsList[i].uTime.value = snapshot.time;
      }
      const auroraTarget =
        this.currentBiome === 'tundra' ||
        (leadHero && getDetailedBiomeAt(Math.floor(leadHero.x / TILE_SIZE), Math.floor(leadHero.y / TILE_SIZE)) === 'tundra')
          ? 1
          : 0;
      this.auroraUniforms.uTime.value = snapshot.time;
      this.auroraUniforms.uOpacity.value = THREE.MathUtils.damp(
        this.auroraUniforms.uOpacity.value,
        auroraTarget,
        2.5,
        dt
      );
      this.auroraMesh.visible = this.auroraUniforms.uOpacity.value > 0.02;
      if (this.auroraMesh.visible) {
        this.auroraMesh.position.set(this.camFocusX, skyGroundY + 46, this.camFocusZ - 115);
      }
    } else if (camTx !== this.lastCamTx || camTy !== this.lastCamTy) {
      this.lastCamTx = camTx;
      this.lastCamTy = camTy;
      this.rebuildTerrainWindow(camTx, camTy);
    }

    if (this.waterInst && !inOverworld) {
      this.waterInst.position.y = Math.sin(snapshot.time * 2.4) * 0.035;
    }
    if (this.waterPbrMaps) {
      this.waterPbrMaps.map.offset.x = (this.waterPbrMaps.map.offset.x + dt * 0.045) % 1;
      this.waterPbrMaps.map.offset.y = (this.waterPbrMaps.map.offset.y + dt * 0.028) % 1;
      this.waterPbrMaps.bumpMap.offset.copy(this.waterPbrMaps.map.offset);
    }
    if (this.sharedLavaMat) {
      this.sharedLavaMat.emissiveIntensity = 0.8 + Math.sin(snapshot.time * 3.8) * 0.22;
    }
    if (this.lavaPbrMaps) {
      this.lavaPbrMaps.map.offset.x = (this.lavaPbrMaps.map.offset.x + dt * 0.02) % 1;
      this.lavaPbrMaps.map.offset.y = (this.lavaPbrMaps.map.offset.y - dt * 0.015 + 1) % 1;
      this.lavaPbrMaps.bumpMap.offset.copy(this.lavaPbrMaps.map.offset);
    }

    // 3. Spin visible Waystones, Signposts, Windmills, Border Gates & Shrines (Visible chunks only)
    const chestsLen = snapshot.openedChests.length;
    const chestsLast = chestsLen > 0 ? snapshot.openedChests[chestsLen - 1] : '';
    if (chestsLen !== this.cachedOpenedChestsLen || chestsLast !== this.cachedOpenedChestsLast) {
      this.cachedOpenedChestsLen = chestsLen;
      this.cachedOpenedChestsLast = chestsLast;
      this.cachedOpenedChestSet.clear();
      for (let i = 0; i < chestsLen; i++) {
        this.cachedOpenedChestSet.add(snapshot.openedChests[i]);
      }
    }
    const openedSet = this.cachedOpenedChestSet;
    if (inOverworld) {
      for (let cIdx = 0; cIdx < this.visibleChunks.length; cIdx++) {
        const chunk = this.visibleChunks[cIdx];
        for (let i = 0; i < chunk.windmillBlades.length; i++) {
          chunk.windmillBlades[i].rotation.z += dt * 0.9;
        }
        for (const wg of chunk.waystones) {
          wg.children.forEach((c) => {
            if (c.userData.spinCrystal) {
              c.rotation.y = snapshot.time * 1.6;
              c.position.y = 2.75 + Math.sin(snapshot.time * 3) * 0.12;
            }
          });
        }
        for (const sg of chunk.signposts) {
          sg.children.forEach((c) => {
            if (c.userData.spinCrystal) {
              c.rotation.y = snapshot.time * 2.2;
              c.position.y = 3.85 + Math.sin(snapshot.time * 3.2) * 0.08;
            }
          });
        }
        for (const rig of chunk.borderGates) {
          const unlocked = leadHero ? isRegionUnlockedForPlayer(leadHero, rig.gate.toBiome) : false;
          if (rig.unlocked !== unlocked) {
            rig.unlocked = unlocked;
            rig.barrierMesh.visible = !unlocked;
            rig.signSprite.material.map = unlocked ? rig.unlockedSignTex : rig.lockedSignTex;
            rig.signSprite.material.needsUpdate = true;
            rig.barrierMat.map = unlocked ? rig.unlockedBarrierTex : rig.lockedBarrierTex;
            rig.barrierMat.opacity = unlocked ? 0.22 : 0.76;
            rig.barrierMat.needsUpdate = true;
            rig.barrierLight.color.setHex(unlocked ? 0x10b981 : 0xef4444);
            rig.barrierLight.intensity = unlocked ? 2.6 : 4.5;
            for (const cry of rig.crystals) {
              const cm = cry.material as THREE.MeshStandardMaterial;
              cm.color.setHex(unlocked ? 0x34d399 : 0xef4444);
              cm.emissive.setHex(unlocked ? 0x10b981 : 0xdc2626);
            }
          }
          if (rig.barrierMesh.visible && rig.barrierMat.map) {
            rig.barrierMat.map.offset.y = (rig.barrierMat.map.offset.y - dt * 0.12) % 1;
          }
          for (const cry of rig.crystals) {
            cry.rotation.y = snapshot.time * 2.5;
            cry.position.y = 9.3 + Math.sin(snapshot.time * 3.5 + cry.position.x) * 0.12;
          }
          for (const fl of rig.brazierFlames) {
            const flick = 0.9 + Math.sin(snapshot.time * 14 + fl.position.x) * 0.15;
            fl.scale.set(flick, 0.9 + Math.cos(snapshot.time * 18 + fl.position.x) * 0.2, flick);
          }
        }
        for (const sh of chunk.shrines) {
          const onCd = (snapshot.shrineCooldowns[sh.key] ?? 0) > 0;
          sh.crystal.rotation.y = snapshot.time * (onCd ? 0.4 : 2.1);
          sh.crystal.position.y = 1.85 + Math.sin(snapshot.time * 3.4) * 0.1;
          const mat = sh.crystal.material as THREE.MeshStandardMaterial;
          mat.emissiveIntensity = onCd ? 0.15 : 1.5;
        }
        for (const pair of chunk.chests) {
          const opened = openedSet.has(pair.key);
          pair.closed.visible = !opened;
          pair.open.visible = opened;
        }
      }
    } else {
      for (const [key, pair] of this.dungeonChestGroups) {
        const opened = openedSet.has(key);
        pair.closed.visible = !opened;
        pair.open.visible = opened;
      }
      if (this.dungeonBossChest) {
        const bc = this.dungeonBossChest;
        const activeDng = this.activeDungeonId
          ? snapshot.dungeons.find((d) => d.id === this.activeDungeonId)
          : undefined;
        const opened = openedSet.has(bc.fullKey) || Boolean(activeDng?.bossChestOpened);
        const unlocked = Boolean(activeDng?.bossChestUnlocked);
        if (unlocked && !bc.unlocked) {
          bc.unlocked = true;
          bc.rig.sealGroup.visible = false;
          bc.rig.lockGemMat.color.setHex(0xfef08a);
          bc.rig.lockGemMat.emissive.setHex(0xfbbf24);
          bc.rig.trimMat.emissiveIntensity = 1.25;
          (bc.rig.auraRing.material as THREE.MeshBasicMaterial).color.setHex(0xfbbf24);
          const spMat = bc.labelSprite.material as THREE.SpriteMaterial;
          spMat.map = bc.unlockedTexture;
          spMat.needsUpdate = true;
          const img = bc.unlockedTexture.image as HTMLCanvasElement | undefined;
          if (img && img.height > 0) {
            bc.labelSprite.scale.set(0.56 * (img.width / img.height), 0.56, 1);
          }
          for (let k = 0; k < 28; k++) {
            const ang = (k / 28) * Math.PI * 2;
            this.emitSpark(
              bc.wx + Math.cos(ang) * 0.5,
              1.1,
              bc.wz + Math.sin(ang) * 0.5,
              Math.cos(ang) * 3.5,
              1.6 + Math.random() * 2.2,
              Math.sin(ang) * 3.5,
              0xfbbf24,
              0.42,
              0.75
            );
          }
          this.spawnShockwave(bc.wx, 0.3, bc.wz, 0xfbbf24, 3.8);
        }
        bc.rig.closed.visible = !opened;
        bc.rig.open.visible = opened;
        if (!opened) {
          if (!bc.unlocked) {
            bc.rig.sealGroup.rotation.y = snapshot.time * 0.9;
          }
          const auraPulse = 1 + Math.sin(snapshot.time * 3.5) * 0.08;
          bc.rig.auraRing.scale.setScalar(auraPulse);
        }
      }
      for (let t = 0; t < this.dungeonTorchEntries.length; t++) {
        const torch = this.dungeonTorchEntries[t];
        const nearTorch =
          Math.abs(torch.wx - this.camFocusX) < 105 && Math.abs(torch.wz - this.camFocusZ) < 105;
        torch.group.visible = nearTorch;
        if (nearTorch) {
          const flick = 0.9 + Math.sin(snapshot.time * 16 + torch.seed) * 0.16;
          for (let c = 0; c < torch.group.children.length; c++) {
            const ch = torch.group.children[c];
            if (ch.userData?.isTorchFlame) {
              ch.scale.set(flick, 0.88 + Math.cos(snapshot.time * 21 + torch.seed) * 0.24, flick);
            }
          }
        }
      }
    }

    // 5. Async NPC streaming + Total CPU/GPU Freeze beyond 60u (NEVER deleted; <25u nameplates; 2-frame animation budget)
    const NPC_FREEZE_DIST_SQ = 60 * 60;
    const NPC_STREAM_DIST_SQ = 72 * 72;
    const NPC_LABEL_DIST_SQ = 25 * 25;
    const NPC_TALK_DIST_SQ = 5.5 * 5.5;
    const frameBudgetEnd = performance.now() + 2.8;
    let npcsBuiltThisFrame = 0;
    while (this.pendingNpcs.length > 0 && npcsBuiltThisFrame < 2 && performance.now() < frameBudgetEnd) {
      let pickIdx = -1;
      for (let k = 0; k < this.pendingNpcs.length; k++) {
        const cand = this.pendingNpcs[k];
        const dx = (cand.npc.tx + 0.5) * SIM_TILE_WORLD_UNITS - this.camFocusX;
        const dz = (cand.npc.ty + 0.5) * SIM_TILE_WORLD_UNITS - this.camFocusZ;
        if (dx * dx + dz * dz <= NPC_STREAM_DIST_SQ) {
          pickIdx = k;
          break;
        }
      }
      if (pickIdx === -1) break;
      const [next] = this.pendingNpcs.splice(pickIdx, 1);
      if (next) {
        this.buildQueuedNpc(next.npc, next.idx);
        npcsBuiltThisFrame++;
      }
    }

    const refHeroX = leadHero ? leadHero.x * SIM_TO_3D : this.camFocusX;
    const refHeroZ = leadHero ? leadHero.y * SIM_TO_3D : this.camFocusZ;
    const updateLabelsFrame = this.renderFrameCount % 3 === 0;
    const t = snapshot.time;
    const animDt = dt * 2;

    for (let i = 0; i < WORLD_NPCS.length; i++) {
      const npc = WORLD_NPCS[i];
      const entry = this.npcEntries[i];
      if (!entry) continue;
      const rig = entry.rig;
      if (!inOverworld) {
        rig.root.visible = false;
        continue;
      }

      const homeWx = (npc.tx + 0.5) * SIM_TILE_WORLD_UNITS;
      const homeWz = (npc.ty + 0.5) * SIM_TILE_WORLD_UNITS;
      const dxFocus = homeWx - this.camFocusX;
      const dzFocus = homeWz - this.camFocusZ;
      if (dxFocus * dxFocus + dzFocus * dzFocus > NPC_FREEZE_DIST_SQ) {
        rig.root.visible = false;
        continue;
      }

      rig.root.visible = true;

      const dxHero = refHeroX - rig.root.position.x;
      const dzHero = refHeroZ - rig.root.position.z;
      const heroDistSq = dxHero * dxHero + dzHero * dzHero;
      const isTalking = activeNpcId === npc.id;
      const isNear = heroDistSq < NPC_TALK_DIST_SQ;

      // Update floating nameplates/icons strictly within <25 units and throttled every 3 frames
      if (updateLabelsFrame || isTalking || isNear !== entry.wasNear) {
        const showLabel = heroDistSq <= NPC_LABEL_DIST_SQ;
        entry.nameSprite.visible = showLabel;
        if (entry.guildIconSprite) {
          entry.guildIconSprite.visible = showLabel;
        }
        let badge: '!' | '?' | null = null;
        if (showLabel && leadHero && npc.questIds.length > 0) {
          for (let qIdx = 0; qIdx < npc.questIds.length; qIdx++) {
            const qId = npc.questIds[qIdx];
            const active = leadHero.activeQuests.find((q) => q.questId === qId);
            if (active?.completed) {
              badge = '?';
              break;
            }
            const qDef = getQuestById(qId);
            if (
              qDef &&
              !active &&
              !leadHero.completedQuestIds.includes(qId) &&
              leadHero.level >= qDef.minLevel
            ) {
              badge = '!';
            }
          }
        }
        entry.cachedBadge = badge;
        if (rig.questBadge) {
          rig.questBadge.visible = showLabel && badge !== null;
        }
        if (rig.talkRing) {
          rig.talkRing.visible = isTalking || isNear;
        }
      }

      // Staggered Animation Budget: animate visible NPCs every 2 frames (half CPU bone overhead)
      if ((this.renderFrameCount & 1) !== (i & 1)) {
        continue;
      }

      // Ambient villagers gently stroll around their home tile unless speaking
      let posWx = homeWx;
      let posWz = homeWz;
      let strolling = false;
      if (npc.role === 'villager' && !isTalking && !isNear) {
        strolling = true;
        posWx = homeWx + Math.sin(t * 0.42 + npc.tx * 0.7) * 0.72;
        posWz = homeWz + Math.cos(t * 0.36 + npc.ty * 0.5) * 0.72;
        const vx = Math.cos(t * 0.42 + npc.tx * 0.7) * 0.42 * 0.72;
        const vz = -Math.sin(t * 0.36 + npc.ty * 0.5) * 0.36 * 0.72;
        const walkYaw = Math.atan2(vx, vz);
        let diff = walkYaw - entry.yawCurrent;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        entry.yawCurrent += diff * Math.min(1, animDt * 4);
        rig.bodyGroup.rotation.y = entry.yawCurrent;
        rig.root.position.set(posWx, this.getActiveGroundY(posWx, posWz), posWz);
      } else {
        rig.root.position.set(homeWx, entry.lastGroundY, homeWz);
      }

      if (entry.floatingBook) {
        entry.floatingBook.position.y = 1.38 + Math.sin(t * 2.6 + npc.tx * 0.5) * 0.08;
        entry.floatingBook.rotation.y = t * 0.85 + npc.ty;
      }
      if (entry.guildIconSprite && entry.guildIconSprite.visible) {
        entry.guildIconSprite.position.y = 3.06 + Math.sin(t * 2.8 + npc.tx * 0.4) * 0.08;
      }

      if (strolling) {
        const stride = Math.sin(t * 4.2 + npc.tx);
        rig.bodyGroup.position.y = Math.abs(stride) * 0.05;
        rig.leftLeg.rotation.x = stride * 0.5;
        rig.rightLeg.rotation.x = -stride * 0.5;
        rig.leftArm.rotation.set(-stride * 0.42, 0, -0.06);
        rig.rightArm.rotation.set(stride * 0.42, 0, 0.06);
        rig.headGroup.rotation.set(0, Math.sin(t * 1.1 + npc.ty) * 0.14, 0);
      } else {
        rig.leftLeg.rotation.x = 0;
        rig.rightLeg.rotation.x = 0;
        rig.bodyGroup.position.y = Math.sin(t * 2.4 + npc.tx) * 0.03;
        rig.headGroup.rotation.set(
          0,
          npc.role === 'guard'
            ? Math.sin(t * 0.65 + npc.tx) * 0.32
            : Math.sin(t * 0.9 + npc.tx) * 0.18,
          0
        );
        rig.leftArm.rotation.set(-0.12 + Math.sin(t * 2.0 + npc.ty) * 0.05, 0, -0.06);
        rig.rightArm.rotation.set(
          npc.role === 'guard' ? -0.35 : -0.14 - Math.sin(t * 2.0 + npc.tx) * 0.05,
          0,
          0.06
        );
      }

      if (leadHero && heroDistSq < 196 && !strolling) {
        const targetYaw = Math.atan2(dxHero, dzHero);
        let diff = targetYaw - entry.yawCurrent;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        entry.yawCurrent += diff * Math.min(1, animDt * 8);
        rig.bodyGroup.rotation.y = entry.yawCurrent;
        rig.headGroup.rotation.y = 0;
      } else if (npc.role === 'guild_registrar' && !strolling) {
        let diff = 0 - entry.yawCurrent;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        entry.yawCurrent += diff * Math.min(1, animDt * 4);
        rig.bodyGroup.rotation.y = entry.yawCurrent;
      }

      if (isNear && !entry.wasNear) {
        entry.greetTimer = 1.15;
      }
      entry.wasNear = isNear;
      entry.greetTimer = Math.max(0, entry.greetTimer - animDt);

      const badge = entry.cachedBadge;
      if (isTalking) {
        rig.rightArm.rotation.x = -0.82 + Math.sin(t * 6.5) * 0.34;
        rig.rightArm.rotation.z = 0.25 + Math.cos(t * 5.2) * 0.14;
        rig.leftArm.rotation.x = -0.52 + Math.cos(t * 5.5) * 0.24;
        rig.headGroup.rotation.x = Math.sin(t * 5.5) * 0.1;
      } else if (entry.greetTimer > 0) {
        const wave = Math.sin(t * 12);
        rig.rightArm.rotation.x = -2.15 + wave * 0.32;
        rig.rightArm.rotation.z = 0.48 + wave * 0.22;
        rig.headGroup.rotation.x = -0.08 + Math.sin(t * 6) * 0.08;
      } else if (badge && heroDistSq < 144) {
        const cycle = (t + npc.tx * 0.37) % 3.2;
        if (cycle < 1.1) {
          const beckon = Math.sin(cycle * 9);
          rig.rightArm.rotation.x = -1.75 + beckon * 0.28;
          rig.rightArm.rotation.z = 0.32 + beckon * 0.15;
        }
      }

      if (rig.talkRing?.visible) {
        const pulse = 1 + Math.sin(t * (isTalking ? 8 : 4)) * 0.08;
        rig.talkRing.scale.setScalar(pulse);
        (rig.talkRing.material as THREE.MeshBasicMaterial).color.setHex(
          isTalking ? 0xfbbf24 : 0x34d399
        );
      }

      if (rig.questBadge?.visible && badge) {
        rig.questBadge.rotation.y = t * 2.5;
        rig.questBadge.position.y = 2.75 + Math.sin(t * 4) * 0.1;
        const m = rig.questBadge.material as THREE.MeshStandardMaterial;
        m.color.setHex(badge === '?' ? 0x34d399 : 0xfbbf24);
        m.emissive.setHex(badge === '?' ? 0x10b981 : 0xf59e0b);
      }
    }

    // 6. Sync Players + First-Person ViewModel
    this.syncPlayers(snapshot, localPlayerIds, dt, aimWorld);

    // 7. Sync Enemies, Dungeons & Dropped Death Bags
    this.syncDungeons(snapshot);
    this.syncDeathBags(snapshot, localPlayerIds);
    this.syncEnemies(snapshot, dt);

    // 8. Sync Ground Loot & Wild Herbs
    this.syncLoot(snapshot, dt);
    this.syncHerbs(snapshot);

    // 9. Sync Projectiles, Ground Zones, Continuous Beams & Visual Effects
    this.syncProjectiles(snapshot.projectiles, snapshot.time, dt);
    this.syncZones(snapshot.zones, snapshot.time);
    this.syncContinuousBeams(snapshot, localPlayerIds, dt);
    this.syncEffects(snapshot.effects, snapshot.time);

    // 10. Sync 3D Spell Aiming Reticle & Dynamic GPU Particles / Shockwaves
    this.syncAimingReticle(leadHero, aimWorld, snapshot.time);
    this.updateDynamicParticlesAndShockwaves(dt, snapshot.time);

    // 11. Render Frame (Composer with Bloom when enabled, or direct render)
    if (this.composer && this.graphicsParams.bloomEnabled) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private syncPlayers(
    snapshot: GameSnapshot,
    localPlayerIds: string[],
    dt: number,
    aimWorld: { x: number; y: number; z?: number } | null
  ) {
    const activeIds = this.scratchIds;
    activeIds.clear();
    const primaryId = localPlayerIds[0];
    let primaryStaffLightActive = false;
    let remoteBuildsThisFrame = 0;

    for (const p of snapshot.players) {
      activeIds.add(p.id);
      const localSlot = localPlayerIds.indexOf(p.id);
      const isLocalPlayer = localSlot !== -1;
      const isPrimaryLocal = p.id === primaryId;
      const isPrimaryFps = isPrimaryLocal && this.viewMode === 'first';
      const armorKey = getArmorVisualKey(p.equipment.armor);
      const weaponKey = getWeaponVisualKey(p.equipment.weapon);
      const helmetKey = getHelmetVisualKey(p.equipment.helmet);
      const shieldKey = getShieldVisualKey(p.equipment.shield);
      const bootsKey = getBootsVisualKey(p.equipment.boots);
      const slotTag = `${p.classId}:${localSlot}`;
      let entry = this.playerEntries.get(p.id);

      if (!entry || entry.slotTag !== slotTag) {
        if (!entry && !isLocalPlayer && remoteBuildsThisFrame >= 2) {
          // Stream remote city/party heroes smoothly across frames instead of blocking on one frame
          continue;
        }
        if (entry) {
          this.scene.remove(entry.rig.root);
          disposeGroupMaterials(entry.rig.root);
          if (entry.worldSigil) {
            this.vfxPools.releaseCastSigil(entry.worldSigil);
          }
          this.safeDisposeSpriteMap(entry.hpSprite);
        }
        if (!isLocalPlayer) {
          remoteBuildsThisFrame++;
        }
        const rig = createStylizedHero(
          p.classId,
          localSlot,
          p.equipment.armor,
          p.equipment.weapon,
          false,
          p.equipment.helmet,
          p.equipment.shield,
          p.equipment.boots
        );
        const initHpQ = Math.round((p.hp / Math.max(1, p.maxHp)) * 50);
        const { texture, aspect } = createNameHpBarTexture(
          p.name,
          localSlot === 1 ? '#fde68a' : '#e6edf3',
          p.hp / Math.max(1, p.maxHp),
          localSlot === 1 ? '#fbbf24' : '#10b981'
        );
        const hpSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false })
        );
        hpSprite.scale.set(0.62 * aspect, 0.62, 1);
        hpSprite.position.set(0, 2.68, 0);
        rig.root.add(hpSprite);
        this.scene.add(rig.root);
        const initX = p.x * SIM_TO_3D;
        const initZ = p.y * SIM_TO_3D;
        const initY = this.getActiveGroundY(initX, initZ) + (p.z ?? 0) * SIM_TO_3D;
        entry = {
          rig,
          worldSigil: null,
          hpSprite,
          lastHpKey: `${p.name}:${initHpQ}`,
          slotTag,
          prevBasicCd: p.basicCooldown,
          prevPotionCd: p.potionCooldown,
          prevSkillCdSum: Object.values(p.skillCooldowns).reduce((a, b) => a + b, 0),
          prevCastPhase: p.pendingCast ? p.pendingCast.phase : 'none',
          lastPendingSkillId: p.pendingCast?.skillId ?? null,
          castSkillKind: null,
          castSkillColor: null,
          prevLevel: p.level,
          prevLootCue:
            p.gold +
            p.etherCoins * 10 +
            (p.hpPotions + p.mpPotions + p.energyPotions) * 25 +
            p.learnedSkills.length * 100,
          prevHp: p.hp,
          attackTimer: 0,
          attackCombo: 0,
          castReleaseTimer: 0,
          incantCompleteTimer: 0,
          potionTimer: 0,
          levelTimer: 0,
          interactTimer: 0,
          hurtTimer: 0,
          yawCurrent: Math.atan2(p.facingX, p.facingY),
          walkBlend: 0,
          handSigilFade: 0,
          castArchetype: 'projectile',
          castElementHex: COMBAT_ELEMENT_PALETTES.ice.primaryHex,
          castSecondaryHex: COMBAT_ELEMENT_PALETTES.ice.secondaryHex,
          lastSimX: p.x,
          lastSimY: p.y,
          renderX: initX,
          renderY: initY,
          renderZ: initZ,
          pendingSkillVfxTrigger: false,
          auraEmitAcc: 0,
        };
        this.playerEntries.set(p.id, entry);
      } else if (
        entry.rig.armorKey !== armorKey ||
        entry.rig.weaponKey !== weaponKey ||
        entry.rig.helmetKey !== helmetKey ||
        entry.rig.shieldKey !== shieldKey ||
        entry.rig.bootsKey !== bootsKey
      ) {
        // Real-time socket swap without destroying hero rig or snapping walk animation
        applyHeroEquipmentSockets(
          entry.rig,
          p.classId,
          p.equipment.armor,
          p.equipment.weapon,
          false,
          p.equipment.helmet,
          p.equipment.shield,
          p.equipment.boots
        );
      }

      const rig = entry.rig;
      if (p.respawnTimer > 0 || (p.activeDungeonId ?? null) !== this.activeDungeonId) {
        rig.root.visible = false;
        if (entry.worldSigil) {
          this.vfxPools.releaseCastSigil(entry.worldSigil);
          entry.worldSigil = null;
        }
        continue;
      }
      rig.root.visible = true;
      const targetPx3 = p.x * SIM_TO_3D;
      const targetPz3 = p.y * SIM_TO_3D;
      const pyG = this.getActiveGroundY(targetPx3, targetPz3);
      const jumpY3 = (p.z ?? 0) * SIM_TO_3D;
      const targetPy3 = pyG + jumpY3;

      if (
        isLocalPlayer ||
        Math.hypot(targetPx3 - entry.renderX, targetPz3 - entry.renderZ) > 10
      ) {
        entry.renderX = targetPx3;
        entry.renderY = targetPy3;
        entry.renderZ = targetPz3;
      } else {
        entry.renderX = THREE.MathUtils.damp(entry.renderX, targetPx3, 18, dt);
        entry.renderY = THREE.MathUtils.damp(entry.renderY, targetPy3, 20, dt);
        entry.renderZ = THREE.MathUtils.damp(entry.renderZ, targetPz3, 18, dt);
      }
      const px3 = entry.renderX;
      const pz3 = entry.renderZ;
      rig.root.position.set(px3, entry.renderY, pz3);

      this.animatePlayerRig(p, entry, dt, snapshot.time, isPrimaryLocal);
      let rigMatrixUpdated = false;

      if (isPrimaryLocal) {
        if (entry.handSigilFade > 0.02) {
          this.heroCastLight.visible = true;
          this.heroCastLight.color.setHex(entry.castElementHex);
          this.heroCastLight.intensity = entry.handSigilFade * 4.2;
          const activeSk = p.pendingCast
            ? getSkillById(p.pendingCast.skillId)
            : p.activeChannel
            ? getSkillById(p.activeChannel.skillId)
            : undefined;
          const useWep =
            (p.pendingCast?.castTarget ?? (activeSk ? getSkillCastAnchor(activeSk) : 'hand')) ===
            'weapon';
          if (isPrimaryFps && this.fpRig) {
            const fpNode = useWep && this.fpRig.weaponSigil ? this.fpRig.weaponSigil : this.fpRig.castSigil;
            if (fpNode) {
              fpNode.getWorldPosition(_tmpV3);
              this.heroCastLight.position.copy(_tmpV3);
            } else {
              this.heroCastLight.position.set(px3, pyG + jumpY3 + 1.25, pz3);
            }
          } else {
            const rigNode = useWep && rig.weaponSigil ? rig.weaponSigil : rig.castSigil;
            if (rigNode) {
              if (!rigMatrixUpdated) {
                rig.root.updateMatrixWorld(true);
                rigMatrixUpdated = true;
              }
              rigNode.getWorldPosition(_tmpV3);
              this.heroCastLight.position.copy(_tmpV3);
            } else {
              this.heroCastLight.position.set(px3, pyG + jumpY3 + 1.25, pz3);
            }
          }
        } else {
          this.heroCastLight.visible = false;
          this.heroCastLight.intensity = 0;
        }
      }

      // Animate equipped cape drape, staff crystal spin, staff PointLight & high-rarity aura particles
      const heroSpeed = Math.hypot(p.vx, p.vy);
      if (rig.capeMesh) {
        rig.capeMesh.rotation.x =
          0.12 + Math.min(0.42, heroSpeed * 0.0022) + Math.sin(snapshot.time * 4.4 + p.slotIndex) * 0.04;
      }
      if (rig.staffTipAnchor) {
        rig.staffTipAnchor.rotation.y = snapshot.time * 2.5;
        rig.staffTipAnchor.position.y = 0.88 + Math.sin(snapshot.time * 3.8) * 0.045;
      }
      if (isPrimaryLocal && rig.staffTipAnchor) {
        primaryStaffLightActive = true;
        const staffHex = p.classId === 'healer' ? 0x34d399 : 0x38bdf8;
        this.heroStaffLight.color.setHex(staffHex);
        this.heroStaffLight.intensity = 2.1 + (rig.rarityRank ?? 0) * 0.35;
        if (isPrimaryFps) {
          this.camera.getWorldDirection(_camForward);
          this.heroStaffLight.position
            .copy(this.camera.position)
            .addScaledVector(_camForward, 0.72);
          this.heroStaffLight.position.y -= 0.14;
        } else {
          if (!rigMatrixUpdated) {
            rig.root.updateMatrixWorld(true);
            rigMatrixUpdated = true;
          }
          rig.staffTipAnchor.getWorldPosition(_tmpV3);
          this.heroStaffLight.position.copy(_tmpV3);
        }
      }

      // Emit staff crystal sparks and high-rarity equipment aura sparks
      entry.auraEmitAcc += dt;
      if (entry.auraEmitAcc >= 0.065) {
        entry.auraEmitAcc = 0;
        const cdx = px3 - this.camFocusX;
        const cdz = pz3 - this.camFocusZ;
        if (cdx * cdx + cdz * cdz < 1444) {
          if (rig.staffTipAnchor && !isPrimaryFps) {
            if (!rigMatrixUpdated) {
              rig.root.updateMatrixWorld(true);
              rigMatrixUpdated = true;
            }
            rig.staffTipAnchor.getWorldPosition(_tmpV3);
            this.emitSpark(
              _tmpV3.x + (Math.random() - 0.5) * 0.22,
              _tmpV3.y + (Math.random() - 0.5) * 0.18,
              _tmpV3.z + (Math.random() - 0.5) * 0.22,
              (Math.random() - 0.5) * 0.4,
              0.45 + Math.random() * 0.55,
              (Math.random() - 0.5) * 0.4,
              p.classId === 'healer' ? 0x34d399 : 0x38bdf8,
              0.24,
              0.42
            );
          }
          if ((rig.rarityRank ?? 0) >= 2 && !isPrimaryFps) {
            const auraHex =
              rig.rarityRank! >= 5
                ? 0xf43f5e
                : rig.rarityRank === 4
                ? 0xf59e0b
                : rig.rarityRank === 3
                ? 0xc084fc
                : 0x38bdf8;
            const ang = Math.random() * Math.PI * 2;
            this.emitSpark(
              px3 + Math.cos(ang) * 0.42,
              pyG + jumpY3 + 0.3 + Math.random() * 1.35,
              pz3 + Math.sin(ang) * 0.42,
              (Math.random() - 0.5) * 0.28,
              0.55 + Math.random() * 0.5,
              (Math.random() - 0.5) * 0.28,
              auraHex,
              0.22,
              0.52
            );
          }
        }
      }

      // World-space magic seals ONLY for overhead sky spells, targeted ground zones & forward shields
      // (Ground circle under the hero's feet is intentionally eliminated; hand seal uses rig.castSigil / vm.castSigil)
      const showWorldSigil =
        Boolean(p.pendingCast || p.activeChannel || entry.castReleaseTimer > 0);
      if (showWorldSigil) {
        const activeSk = getSkillById(
          p.pendingCast?.skillId ?? p.activeChannel?.skillId ?? entry.lastPendingSkillId ?? ''
        );
        const sKind = activeSk?.effectProfile.kind ?? entry.castSkillKind;
        const sCol = activeSk?.effectProfile.color ?? entry.castSkillColor ?? undefined;
        const placement = getSkillSigilPlacement(sKind);
        const element = getSkillSigilElement(sKind, sCol);
        const isReady = p.pendingCast?.phase === 'ready' || Boolean(p.activeChannel);
        const chargeRatio = p.pendingCast
          ? p.pendingCast.phase === 'ready'
            ? 1
            : Math.min(1, p.pendingCast.elapsed / 2.2)
          : 1;
        const isReleasing = !p.pendingCast && !p.activeChannel && entry.castReleaseTimer > 0;
        const releaseFade = isReleasing ? Math.min(1, entry.castReleaseTimer / 0.42) : 1;
        const scaleBoost = isReleasing ? 1 + (1 - releaseFade) * 0.45 : 1;

        const atTargetGround =
          placement === 'ground' &&
          (sKind === 'sanctuary' || sKind === 'gravity' || sKind === 'purify');
        const isForwardAura =
          placement === 'aura' &&
          (sKind === 'shield' || sKind === 'team_shield' || sKind === 'dash_strike');

        if (placement !== 'sky' && !atTargetGround && !isForwardAura) {
          if (entry.worldSigil) {
            this.vfxPools.releaseCastSigil(entry.worldSigil);
            entry.worldSigil = null;
          }
        } else {
          if (!entry.worldSigil) {
            entry.worldSigil = this.vfxPools.acquireCastSigil();
          }
          const sigil = entry.worldSigil;
          sigil.visible = true;
          const profRange = activeSk?.effectProfile.range ?? 200;
          const profRadius = activeSk?.effectProfile.radius ?? 90;
          const flen = Math.hypot(p.facingX, p.facingY) || 1;
          const fxN = p.facingX / flen;
          const fyN = p.facingY / flen;

          let txSim = p.x + fxN * Math.min(Math.max(90, profRange * 0.72), 200);
          let tySim = p.y + fyN * Math.min(Math.max(90, profRange * 0.72), 200);
          if (p.activeChannel) {
            txSim = p.activeChannel.targetX;
            tySim = p.activeChannel.targetY;
          } else if (isPrimaryLocal && aimWorld) {
            const dx = aimWorld.x - p.x;
            const dy = aimWorld.y - p.y;
            const d = Math.hypot(dx, dy);
            const maxR = Math.max(120, profRange > 0 ? profRange : 220);
            const clampedD = Math.min(maxR, d);
            if (d > 2) {
              txSim = p.x + (dx / d) * clampedD;
              tySim = p.y + (dy / d) * clampedD;
            }
          }
          const tx3 = txSim * SIM_TO_3D;
          const tz3 = tySim * SIM_TO_3D;
          const tyG = this.getActiveGroundY(tx3, tz3);

          if (placement === 'sky') {
            const cx = sKind === 'revive_nova' ? px3 : tx3;
            const cz = sKind === 'revive_nova' ? pz3 : tz3;
            const cgY = sKind === 'revive_nova' ? pyG : tyG;
            const skyH = sKind === 'revive_nova' ? 6.2 : 9.8;
            const skyScale = (sKind === 'meteor' ? 4.4 : 3.4) * scaleBoost;
            sigil.position.set(cx, cgY + skyH, cz);
            sigil.rotation.set(-Math.PI / 2, 0, 0);
            sigil.scale.setScalar(skyScale);
          } else if (atTargetGround) {
            const gScale = Math.max(2.2, profRadius * SIM_TO_3D * 0.95) * scaleBoost;
            sigil.position.set(tx3, tyG + 0.14, tz3);
            sigil.rotation.set(-Math.PI / 2, 0, 0);
            sigil.scale.setScalar(gScale);
          } else if (sKind === 'shield' || sKind === 'team_shield') {
            const yawUse = isPrimaryLocal ? this.yaw : Math.atan2(fxN, fyN);
            const fwdX = isPrimaryLocal ? -Math.sin(this.yaw) : fxN;
            const fwdZ = isPrimaryLocal ? -Math.cos(this.yaw) : fyN;
            sigil.position.set(
              px3 + fwdX * (isPrimaryLocal ? 1.05 : 0.95),
              pyG + jumpY3 + 1.28,
              pz3 + fwdZ * (isPrimaryLocal ? 1.05 : 0.95)
            );
            sigil.rotation.set(0, yawUse, 0);
            sigil.scale.setScalar(1.38 * scaleBoost);
          } else {
            sigil.position.set(px3 - fxN * 0.65, pyG + jumpY3 + 1.15, pz3 - fyN * 0.65);
            sigil.rotation.set(0, Math.atan2(fxN, fyN), 0);
            sigil.scale.setScalar(1.4 * scaleBoost);
          }

          updateCastSigilGroup(
            sigil,
            sCol,
            snapshot.time,
            isReady || isReleasing,
            chargeRatio,
            element,
            releaseFade
          );
        }
      } else if (entry.worldSigil) {
        this.vfxPools.releaseCastSigil(entry.worldSigil);
        entry.worldSigil = null;
      }

      if (isPrimaryFps) {
        // Hide third-person mesh so FPS camera never clips inside character body
        rig.bodyGroup.visible = false;
        entry.hpSprite.visible = false;
        if (rig.shieldMesh) rig.shieldMesh.visible = false;
        this.animateFirstPersonViewModel(p, entry, dt, snapshot.time);
      } else {
        const invulnHide = p.invulnTimer > 0 && Math.floor(p.invulnTimer * 18) % 2 === 0;
        rig.bodyGroup.visible = !invulnHide;
        entry.hpSprite.visible = !isPrimaryLocal;
        if (rig.shieldMesh) {
          rig.shieldMesh.visible = p.shield > 0;
          if (p.shield > 0) {
            rig.shieldMesh.rotation.y = snapshot.time * 0.9;
          }
        }
      }

      if (!isPrimaryFps) {
        const statusText = p.activeChannel
          ? 'CANALIZANDO'
          : p.pendingCast
          ? p.pendingCast.phase === 'ready'
            ? 'LISTO'
            : 'RECITANDO'
          : undefined;
        const hpQ = Math.round((p.hp / Math.max(1, p.maxHp)) * 50);
        const hpKey = `${p.name}:${hpQ}:${statusText ?? ''}`;
        if (hpKey !== entry.lastHpKey) {
          entry.lastHpKey = hpKey;
          const sm = entry.hpSprite.material as THREE.SpriteMaterial;
          const res = updateOrCreateNameHpBarTexture(
            sm.map,
            p.name,
            localSlot === 1 ? '#fde68a' : '#e6edf3',
            p.hp / Math.max(1, p.maxHp),
            localSlot === 1 ? '#fbbf24' : '#10b981',
            statusText
          );
          if (res.replaced) {
            sm.map = res.texture;
            sm.needsUpdate = true;
          }
          const hScale = statusText ? 0.85 : 0.62;
          entry.hpSprite.scale.set(hScale * res.aspect, hScale, 1);
        }
      }
    }

    if (!primaryStaffLightActive) {
      this.heroStaffLight.intensity = 0;
    }

    for (const [id, entry] of this.playerEntries) {
      if (!activeIds.has(id)) {
        this.scene.remove(entry.rig.root);
        disposeGroupMaterials(entry.rig.root);
        if (entry.worldSigil) {
          this.vfxPools.releaseCastSigil(entry.worldSigil);
        }
        this.safeDisposeSpriteMap(entry.hpSprite);
        this.playerEntries.delete(id);
      }
    }
  }

  private syncDeathBags(snapshot: GameSnapshot, localPlayerIds: string[]) {
    const activeIds = this.scratchIds;
    activeIds.clear();
    for (const bag of snapshot.deathBags) {
      if ((bag.dungeonId ?? null) !== this.activeDungeonId) continue;
      const bx = bag.x * SIM_TO_3D;
      const bz = bag.y * SIM_TO_3D;
      const isMine = localPlayerIds.includes(bag.ownerId);
      activeIds.add(bag.id);

      let entry = this.deathBagEntries.get(bag.id);
      if (!entry || entry.isMine !== isMine) {
        if (entry) {
          this.scene.remove(entry.group);
        }
        const group = buildDeathBackpackMesh(bag.ownerName, isMine);
        this.scene.add(group);
        entry = { group, isMine };
        this.deathBagEntries.set(bag.id, entry);
      }

      const bdx = bx - this.camFocusX;
      const bdz = bz - this.camFocusZ;
      entry.group.visible = bdx * bdx + bdz * bdz < 12100;
      if (entry.group.visible) {
        entry.group.position.set(bx, this.getActiveGroundY(bx, bz), bz);
        for (const c of entry.group.children) {
          if (c.userData.isRing) {
            const p = 1 + Math.sin(snapshot.time * 5.2) * 0.14;
            c.scale.setScalar(p);
          } else if (c.userData.isBeam) {
            const m = (c as THREE.Mesh).material as THREE.MeshBasicMaterial;
            m.opacity = (isMine ? 0.2 : 0.08) + Math.sin(snapshot.time * 4) * 0.06;
          } else if (c.userData.isFlare) {
            const fs = 1.9 + Math.sin(snapshot.time * 16) * 0.45;
            c.scale.setScalar(fs);
          }
        }
      }
    }

    for (const [id, entry] of this.deathBagEntries) {
      if (!activeIds.has(id)) {
        this.scene.remove(entry.group);
        entry.group.traverse((c) => {
          if (c instanceof THREE.Mesh) {
            c.geometry.dispose();
            (c.material as THREE.Material).dispose();
          } else if (c instanceof THREE.Sprite) {
            this.safeDisposeSpriteMap(c);
          }
        });
        this.deathBagEntries.delete(id);
      }
    }
  }

  private syncEnemies(snapshot: GameSnapshot, dt: number) {
    const activeOrHibernatedIds = this.scratchIds;
    activeOrHibernatedIds.clear();
    const HIBERNATE_DIST_SQ = 10000;
    const nearbyEnemies = this.scratchNearbyEnemies;
    nearbyEnemies.length = 0;

    for (const e of snapshot.enemies) {
      const isProtected = Boolean(
        e.isBoss || e.type === 'demon_king' || e.type === 'warden' || e.dungeonId
      );
      const sameWorld = (e.dungeonId ?? null) === this.activeDungeonId;
      const ex = e.x * SIM_TO_3D;
      const ez = e.y * SIM_TO_3D;
      const dx = ex - this.camFocusX;
      const dz = ez - this.camFocusZ;
      const distSq = dx * dx + dz * dz;

      if (!sameWorld || distSq > HIBERNATE_DIST_SQ) {
        if (isProtected) {
          const existing = this.enemyEntries.get(e.id);
          if (existing) {
            // Visually hibernate bosses & dungeon/quest targets (>100 units) without destroying rigs/state
            existing.rig.root.visible = false;
            activeOrHibernatedIds.add(e.id);
          }
        }
        continue;
      }

      activeOrHibernatedIds.add(e.id);
      nearbyEnemies.push({ e, ex, ez, distSq });
    }
    nearbyEnemies.sort((a, b) => a.distSq - b.distSq);

    let enemyBuildsThisFrame = 0;
    const spawnDeadline = performance.now() + 2.8;

    for (let i = 0; i < nearbyEnemies.length; i++) {
      const { e, ex, ez } = nearbyEnemies[i];
      const enemyTag = `${e.type}:${e.spellElement ?? 'none'}:${e.isNamedElite ? 1 : 0}`;
      let entry = this.enemyEntries.get(e.id);
      if (!entry || entry.slotTag !== enemyTag) {
        if (!entry && enemyBuildsThisFrame >= 3 && performance.now() >= spawnDeadline) {
          // Defer distant enemy rig creation to next frame to eliminate zone-transition spikes
          continue;
        }
        if (entry) {
          this.scene.remove(entry.rig.root);
          disposeGroupMaterials(entry.rig.root);
          this.safeDisposeSpriteMap(entry.hpSprite);
        }
        enemyBuildsThisFrame++;
        const rig = buildEnemyRig(e.type, e.spellElement, e.isNamedElite);
        if (e.isNamedElite && !e.isBoss) {
          rig.root.scale.setScalar(1.25);
        }
        const eliteTextColor =
          e.spellElement === 'fire'
            ? '#fb923c'
            : e.spellElement === 'ice'
            ? '#7dd3fc'
            : e.spellElement === 'lightning'
            ? '#fde047'
            : e.spellElement === 'wind'
            ? '#6ee7b7'
            : '#d8b4fe';
        const label = e.isBoss
          ? `${e.name} Nv.${e.level}`
          : e.isNamedElite
          ? `★ ${e.name} Nv.${e.level}`
          : `Nv.${e.level}`;
        const color =
          e.type === 'demon_king'
            ? '#fbbf24'
            : e.isBoss
            ? '#fdba74'
            : e.isNamedElite
            ? eliteTextColor
            : '#cbd5e1';
        const barCol =
          e.type === 'demon_king'
            ? '#dc2626'
            : e.isBoss
            ? '#f97316'
            : e.isNamedElite
            ? eliteTextColor
            : '#ef4444';
        const hpQ = Math.round((e.hp / Math.max(1, e.maxHp)) * 50);
        const { texture, aspect } = createNameHpBarTexture(
          label,
          color,
          e.hp / Math.max(1, e.maxHp),
          barCol
        );
        const hpSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false })
        );
        const yHeight =
          (e.type === 'demon_king'
            ? 4.8
            : e.type === 'dragon'
            ? 4.4
            : e.type === 'chimera' || e.type === 'demon'
            ? 3.45
            : e.type === 'wyvern' || e.type === 'warden'
            ? 3.25
            : e.type === 'dark_knight' || e.type === 'lich' || e.type === 'treant'
            ? 2.95
            : e.type === 'gargoyle' || e.type === 'orc' || e.type === 'golem'
            ? 2.78
            : e.type === 'raven' || e.type === 'wasp' || e.type === 'elemental'
            ? 2.15
            : e.type === 'mimic'
            ? 1.75
            : e.type === 'spider' || e.type === 'scorpion'
            ? 1.6
            : e.type === 'slime'
            ? 1.45
            : e.isBoss
            ? 3.45
            : 2.48) + (e.isNamedElite && !e.isBoss ? 0.35 : 0);
        const hScale = e.isBoss ? 0.78 : e.isNamedElite ? 0.68 : 0.56;
        hpSprite.scale.set(hScale * aspect, hScale, 1);
        hpSprite.position.set(0, yHeight, 0);
        rig.root.add(hpSprite);
        this.scene.add(rig.root);
        const initEgY = this.getActiveGroundY(ex, ez) + (e.z ?? 0) * SIM_TO_3D;
        entry = {
          rig,
          hpSprite,
          lastHpKey: `${hpQ}:`,
          slotTag: enemyTag,
          prevAiState: e.aiState,
          prevHp: e.hp,
          strikeTimer: 0,
          hurtTimer: 0,
          recoilX: 0,
          recoilZ: 0,
          seed: (e.spawnIndex * 1.37) % (Math.PI * 2),
          yawCurrent: Math.atan2(e.facingX, e.facingY),
          walkBlend: 0,
          lastSimX: e.x,
          lastSimY: e.y,
          renderX: ex,
          renderY: initEgY,
          renderZ: ez,
          particleAcc: Math.random() * 0.08,
        };
        this.enemyEntries.set(e.id, entry);
      }

      const targetEgY = this.getActiveGroundY(ex, ez) + (e.z ?? 0) * SIM_TO_3D;
      const rdx = ex - entry.renderX;
      const rdz = ez - entry.renderZ;
      if (rdx * rdx + rdz * rdz > 100) {
        entry.renderX = ex;
        entry.renderY = targetEgY;
        entry.renderZ = ez;
      } else {
        entry.renderX = THREE.MathUtils.damp(entry.renderX, ex, 20, dt);
        entry.renderY = THREE.MathUtils.damp(entry.renderY, targetEgY, 22, dt);
        entry.renderZ = THREE.MathUtils.damp(entry.renderZ, ez, 20, dt);
      }
      const rx = entry.renderX;
      const ry = entry.renderY;
      const rz = entry.renderZ;
      entry.rig.root.visible = true;
      entry.rig.root.position.set(rx, ry, rz);
      this.animateEnemyRig(e, entry, dt, snapshot.time);

      // Continuous Elemental Monster Particle Emitters (Fire embers / Ice frost crystals / Arcane sparks)
      const isFireMob =
        e.spellElement === 'fire' ||
        ((e.type === 'golem' || e.type === 'demon_king' || e.type === 'demon') && e.spellElement !== 'ice');
      const isIceMob = e.spellElement === 'ice';
      const hasAmbientEl =
        isFireMob || isIceMob || Boolean(e.spellElement) || e.type === 'elemental' || e.type === 'lich' || e.type === 'wraith' || e.isNamedElite || e.isBoss;
      if (hasAmbientEl) {
        const cdx = rx - this.camFocusX;
        const cdz = rz - this.camFocusZ;
        if (cdx * cdx + cdz * cdz < 1444) {
          entry.particleAcc += dt;
        const emitInterval = e.isBoss ? 0.032 : 0.055;
        if (entry.particleAcc >= emitInterval) {
          entry.particleAcc = 0;
          const spread = e.isBoss ? 0.9 : 0.52;
          const ox = rx + (Math.random() - 0.5) * spread * 2;
          const oz = rz + (Math.random() - 0.5) * spread * 2;
          const oy = ry + 0.3 + Math.random() * (e.isBoss ? 2.0 : 1.0);
          if (isFireMob) {
            this.emitSpark(
              ox,
              oy,
              oz,
              (Math.random() - 0.5) * 0.45,
              1.1 + Math.random() * 0.9,
              (Math.random() - 0.5) * 0.45,
              Math.random() > 0.35 ? 0xf97316 : 0xfde047,
              e.isBoss ? 0.36 : 0.25,
              0.55
            );
          } else if (isIceMob) {
            this.emitFrost(
              ox,
              oy + 0.35,
              oz,
              (Math.random() - 0.5) * 0.4,
              -0.2 + Math.random() * 0.35,
              (Math.random() - 0.5) * 0.4,
              Math.random() > 0.4 ? 0x7dd3fc : 0xe0f2fe,
              e.isBoss ? 0.42 : 0.3,
              0.72
            );
          } else if (e.spellElement) {
            const sHex =
              e.spellElement === 'lightning'
                ? 0xfacc15
                : e.spellElement === 'wind'
                ? 0x34d399
                : 0xc084fc;
            this.emitSpark(
              ox,
              oy,
              oz,
              (Math.random() - 0.5) * 0.5,
              0.6 + Math.random() * 0.6,
              (Math.random() - 0.5) * 0.5,
              sHex,
              0.24,
              0.46
            );
          }
        }
        }
      }

      let statusTag = '';
      if (e.statuses.length > 0) {
        for (let si = 0; si < e.statuses.length; si++) {
          const sid = e.statuses[si].id;
          const tag =
            sid === 'taunt'
              ? 'AGRO'
              : sid === 'burn'
              ? 'ARD'
              : sid === 'poison'
              ? 'VEN'
              : sid === 'stun'
              ? 'ATUR'
              : sid === 'chill'
              ? 'HIELO'
              : '';
          if (tag) statusTag = statusTag ? `${statusTag} ${tag}` : tag;
        }
      }
      const hpQ = Math.round((e.hp / Math.max(1, e.maxHp)) * 50);
      const hpKey = `${hpQ}:${statusTag}`;
      if (hpKey !== entry.lastHpKey) {
        entry.lastHpKey = hpKey;
        const eliteTextColor =
          e.spellElement === 'fire'
            ? '#fb923c'
            : e.spellElement === 'ice'
            ? '#7dd3fc'
            : e.spellElement === 'lightning'
            ? '#fde047'
            : e.spellElement === 'wind'
            ? '#6ee7b7'
            : '#d8b4fe';
        const label = e.isBoss
          ? `${e.name} Nv.${e.level}`
          : e.isNamedElite
          ? `★ ${e.name} Nv.${e.level}`
          : `Nv.${e.level}`;
        const color =
          e.type === 'demon_king'
            ? '#fbbf24'
            : e.isBoss
            ? '#fdba74'
            : e.isNamedElite
            ? eliteTextColor
            : '#cbd5e1';
        const barCol =
          e.type === 'demon_king'
            ? '#dc2626'
            : e.isBoss
            ? '#f97316'
            : e.isNamedElite
            ? eliteTextColor
            : '#ef4444';
        const sm = entry.hpSprite.material as THREE.SpriteMaterial;
        const res = updateOrCreateNameHpBarTexture(
          sm.map,
          label,
          color,
          e.hp / Math.max(1, e.maxHp),
          barCol,
          statusTag || undefined
        );
        if (res.replaced) {
          sm.map = res.texture;
          sm.needsUpdate = true;
        }
        const hScale = (e.isBoss ? 0.78 : e.isNamedElite ? 0.68 : 0.56) * (statusTag ? 1.32 : 1);
        entry.hpSprite.scale.set(hScale * res.aspect, hScale, 1);
      }
    }

    for (const [id, entry] of this.enemyEntries) {
      if (!activeOrHibernatedIds.has(id)) {
        this.scene.remove(entry.rig.root);
        disposeGroupMaterials(entry.rig.root);
        this.safeDisposeSpriteMap(entry.hpSprite);
        this.enemyEntries.delete(id);
      }
    }
  }

  private syncLoot(snapshot: GameSnapshot, dt: number) {
    const activeIds = this.scratchIds;
    activeIds.clear();
    for (const loot of snapshot.groundLoot) {
      if ((loot.dungeonId ?? null) !== this.activeDungeonId) continue;
      const lx = loot.x * SIM_TO_3D;
      const lz = loot.y * SIM_TO_3D;
      const ldx = lx - this.camFocusX;
      const ldz = lz - this.camFocusZ;
      if (ldx * ldx + ldz * ldz > 3364) continue;
      activeIds.add(loot.id);

      let entry = this.lootEntries.get(loot.id);
      if (!entry) {
        const group = new THREE.Group();
        const spriteKey = loot.skillBookId
          ? 'loot_tome'
          : loot.etherCoins
          ? 'loot_ether'
          : loot.gold
          ? 'loot_gold'
          : loot.potionKind
          ? 'loot_potion'
          : loot.materialId
          ? 'loot_tome'
          : loot.item?.slot === 'weapon'
          ? 'loot_weapon'
          : loot.item?.slot === 'shield'
          ? 'loot_shield'
          : loot.item?.slot === 'helmet'
          ? 'loot_helmet'
          : loot.item?.slot === 'shoulders'
          ? 'loot_shoulders'
          : loot.item?.slot === 'armor'
          ? 'loot_armor'
          : loot.item?.slot === 'gloves'
          ? 'loot_gloves'
          : loot.item?.slot === 'belt'
          ? 'loot_belt'
          : loot.item?.slot === 'pants'
          ? 'loot_pants'
          : loot.item?.slot === 'boots'
          ? 'loot_boots'
          : loot.item?.slot === 'amulet'
          ? 'loot_amulet'
          : 'loot_ring';
        const tex = getAtlasPixelTexture(spriteKey);
        const sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: tex ?? undefined, transparent: true })
        );
        sprite.scale.set(0.85, 0.85, 1);
        sprite.position.y = 0.58;
        group.add(sprite);

        let ring: THREE.Mesh | undefined;
        let label: THREE.Sprite | undefined;
        const glowColor = loot.item
          ? RARITY_COLORS[loot.item.rarity]
          : loot.skillBookId
          ? '#c084fc'
          : loot.etherCoins
          ? '#38bdf8'
          : loot.potionKind
          ? POTION_META[loot.potionKind].color
          : loot.materialId
          ? CRAFTING_MATERIALS[loot.materialId].color
          : null;
        if (glowColor) {
          ring = new THREE.Mesh(
            new THREE.RingGeometry(0.32, 0.48, 16),
            new THREE.MeshBasicMaterial({
              color: glowColor,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.72,
              depthWrite: false,
            })
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.y = 0.04;
          group.add(ring);
        }

        const labelText = loot.item
          ? loot.item.enchantLevel
            ? `★ ${loot.item.name}`
            : loot.item.name
          : loot.skillBookId
          ? `Tomo: ${getSkillById(loot.skillBookId)?.name ?? ''}`
          : loot.potionKind
          ? `+ ${POTION_META[loot.potionKind].name}`
          : loot.materialId
          ? `${CRAFTING_MATERIALS[loot.materialId].name}${
              (loot.materialCount ?? 1) > 1 ? ` ×${loot.materialCount}` : ''
            }`
          : null;
        const labelColor = loot.item
          ? RARITY_COLORS[loot.item.rarity]
          : loot.potionKind
          ? POTION_META[loot.potionKind].color
          : loot.materialId
          ? CRAFTING_MATERIALS[loot.materialId].color
          : '#e879f9';
        if (labelText) {
          const { texture, aspect } = createTextBadgeTexture(
            labelText,
            labelColor,
            'rgba(10,14,20,0.88)',
            loot.item?.enchantLevel ? RARITY_COLORS[loot.item.rarity] : undefined,
            13
          );
          label = new THREE.Sprite(
            new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false })
          );
          label.scale.set(0.42 * aspect, 0.42, 1);
          label.position.set(0, 1.25, 0);
          group.add(label);
        }

        this.scene.add(group);
        const initGroundY = this.getActiveGroundY(lx, lz);
        group.position.set(lx, initGroundY, lz);
        entry = {
          group,
          sprite,
          ring,
          label,
          renderX: lx,
          renderY: initGroundY,
          renderZ: lz,
          lastSimX: loot.x,
          lastSimY: loot.y,
        };
        this.lootEntries.set(loot.id, entry);
      }

      const simMoved = Math.hypot(loot.x - entry.lastSimX, loot.y - entry.lastSimY) > 0.25;
      entry.lastSimX = loot.x;
      entry.lastSimY = loot.y;
      const targetGroundY = this.getActiveGroundY(lx, lz) + (simMoved ? 0.52 : 0);
      if (Math.hypot(lx - entry.renderX, lz - entry.renderZ) > 8) {
        entry.renderX = lx;
        entry.renderY = targetGroundY;
        entry.renderZ = lz;
      } else {
        entry.renderX = THREE.MathUtils.damp(entry.renderX, lx, 24, dt);
        entry.renderY = THREE.MathUtils.damp(entry.renderY, targetGroundY, 20, dt);
        entry.renderZ = THREE.MathUtils.damp(entry.renderZ, lz, 24, dt);
      }
      entry.group.position.set(entry.renderX, entry.renderY, entry.renderZ);
      entry.sprite.position.y = 0.56 + Math.sin(snapshot.time * 5 + loot.x) * 0.1;
    }

    for (const [id, entry] of this.lootEntries) {
      if (!activeIds.has(id)) {
        this.scene.remove(entry.group);
        entry.sprite.material.dispose();
        if (entry.ring) (entry.ring.material as THREE.Material).dispose();
        this.safeDisposeSpriteMap(entry.label);
        this.lootEntries.delete(id);
      }
    }
  }

  private syncHerbs(snapshot: GameSnapshot) {
    const activeIds = this.scratchIds;
    activeIds.clear();
    if (this.activeDungeonId === null) {
      for (const h of snapshot.herbs) {
        const hx = h.x * SIM_TO_3D;
        const hz = h.y * SIM_TO_3D;
        const hdx = hx - this.camFocusX;
        const hdz = hz - this.camFocusZ;
        if (hdx * hdx + hdz * hdz > 2916) continue;
        activeIds.add(h.id);

        let entry = this.herbEntries.get(h.id);
        if (!entry || entry.kind !== h.kind) {
          if (entry) {
            this.scene.remove(entry.group);
            disposeGroupMaterials(entry.group);
          }
          const group = buildHerbMesh(h.kind);
          this.scene.add(group);
          entry = { group, kind: h.kind };
          this.herbEntries.set(h.id, entry);
        }

        entry.group.position.set(hx, getGroundHeightAtWorld(hx, hz), hz);
        for (const child of entry.group.children) {
          if (child.userData.isHerbPlant) {
            child.rotation.z = Math.sin(snapshot.time * 2.5 + h.x * 0.03) * 0.08;
          }
        }
      }
    }

    for (const [id, entry] of this.herbEntries) {
      if (!activeIds.has(id)) {
        this.scene.remove(entry.group);
        disposeGroupMaterials(entry.group);
        this.herbEntries.delete(id);
      }
    }
  }

  private syncDungeons(snapshot: GameSnapshot) {
    const inOverworld = this.activeDungeonId === null;
    if (this.dungeonExitPortal) {
      const showExit = !inOverworld && Boolean(this.activeDungeonPortalPos?.open);
      this.dungeonExitPortal.group.visible = showExit;
      if (showExit) {
        for (const child of this.dungeonExitPortal.group.children) {
          if (child.userData.isVortex) {
            child.rotation.z = snapshot.time * 2.6;
            child.rotation.y = Math.sin(snapshot.time * 1.8) * 0.25;
          } else if (child.userData.isCore) {
            const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
            mat.opacity = 0.36 + Math.sin(snapshot.time * 4.5) * 0.14;
          }
        }
      }
    }

    const activeIds = this.scratchIds;
    activeIds.clear();
    for (const d of snapshot.dungeons) {
      activeIds.add(d.id);
      let entry = this.dungeonEntries.get(d.id);
      const labelTxt = `${d.name} · Nv.${d.level}`;

      if (!entry) {
        const group = buildDungeonPortalMesh(d);
        const { texture, aspect } = createTextBadgeTexture(
          labelTxt,
          '#f8fafc',
          'rgba(10,14,20,0.9)',
          d.color,
          15
        );
        const labelSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false })
        );
        labelSprite.scale.set(0.66 * aspect, 0.66, 1);
        labelSprite.position.set(0, 5.2, 0);
        group.add(labelSprite);
        this.scene.add(group);
        entry = { group, labelSprite, lastKey: labelTxt, color: d.color };
        this.dungeonEntries.set(d.id, entry);
      } else if (entry.lastKey !== labelTxt) {
        entry.lastKey = labelTxt;
        const { texture, aspect } = createTextBadgeTexture(
          labelTxt,
          '#f8fafc',
          'rgba(10,14,20,0.9)',
          d.color,
          15
        );
        const sm = entry.labelSprite.material as THREE.SpriteMaterial;
        if (sm.map && !sm.map.userData?.isCachedBadge) {
          sm.map.dispose();
        }
        sm.map = texture;
        sm.needsUpdate = true;
        entry.labelSprite.scale.set(0.66 * aspect, 0.66, 1);
      }

      const wx = (d.tx + 0.5) * SIM_TILE_WORLD_UNITS;
      const wz = (d.ty + 0.5) * SIM_TILE_WORLD_UNITS;
      const isNear = inOverworld && Math.hypot(wx - this.camFocusX, wz - this.camFocusZ) < 95;
      entry.group.visible = isNear;
      if (isNear) {
        entry.group.position.y = getGroundHeightAtWorld(wx, wz);
        for (const child of entry.group.children) {
          if (child.userData.isVortex) {
            child.rotation.z = snapshot.time * 2.4;
            child.rotation.y = Math.sin(snapshot.time * 1.5) * 0.25;
          } else if (child.userData.isCore) {
            const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
            mat.opacity = 0.34 + Math.sin(snapshot.time * 4.5) * 0.14;
          }
        }
      }
    }

    for (const [id, entry] of this.dungeonEntries) {
      if (!activeIds.has(id)) {
        this.scene.remove(entry.group);
        entry.group.traverse((c) => {
          if (c instanceof THREE.Mesh) {
            c.geometry.dispose();
            (c.material as THREE.Material).dispose();
          }
        });
        this.safeDisposeSpriteMap(entry.labelSprite);
        this.dungeonEntries.delete(id);
      }
    }
  }

  private syncProjectiles(projectiles: Projectile[], worldTime: number, dt: number) {
    const activeIds = this.scratchIds;
    activeIds.clear();
    for (const prj of projectiles) {
      if ((prj.dungeonId ?? null) !== this.activeDungeonId) continue;
      activeIds.add(prj.id);
      let group = this.projectileMeshes.get(prj.id);
      if (!group) {
        group = this.vfxPools.acquireProjectile(prj);
        this.projectileMeshes.set(prj.id, group);
      }

      const px = prj.x * SIM_TO_3D;
      const pz = prj.y * SIM_TO_3D;
      const py =
        prj.absZ && prj.z !== undefined
          ? prj.z * SIM_TO_3D
          : this.getActiveGroundY(px, pz) + (prj.z !== undefined ? prj.z * SIM_TO_3D : 1.05);
      group.position.set(px, py, pz);
      updateProjectileVfx(group, prj, worldTime);

      _color.set(prj.color || '#38bdf8');
      const colorHex = _color.getHex();
      let meta = this.activeProjectileMeta.get(prj.id);
      if (!meta) {
        meta = { x: px, y: py, z: pz, colorHex, kind: prj.kind, trailAcc: 0 };
        this.activeProjectileMeta.set(prj.id, meta);
      } else {
        meta.x = px;
        meta.y = py;
        meta.z = pz;
        meta.colorHex = colorHex;
      }

      // Emit crisp elemental particle trail & wisps behind flying spell projectiles
      if (Math.hypot(px - this.camFocusX, pz - this.camFocusZ) < 55) {
        meta.trailAcc += dt;
        if (meta.trailAcc >= 0.022) {
          meta.trailAcc = 0;
          const colLower = (prj.color ?? '').toLowerCase();
          const isFrostProj =
            prj.kind === 'frost_lance' ||
            prj.element === 'ice' ||
            colLower.includes('7dd3fc') ||
            colLower.includes('bae6fd');
          for (let k = 0; k < 2; k++) {
            const vx3 = -(prj.vx * SIM_TO_3D) * 0.16 + (Math.random() - 0.5) * 0.85;
            const vz3 = -(prj.vy * SIM_TO_3D) * 0.16 + (Math.random() - 0.5) * 0.85;
            const vy3 = (Math.random() - 0.35) * 0.85;
            if (isFrostProj) {
              this.emitFrost(px, py, pz, vx3, vy3, vz3, colorHex, 0.3, 0.42);
            } else {
              this.emitSpark(px, py, pz, vx3, vy3, vz3, colorHex, 0.32, 0.38);
            }
          }
          if (prj.kind === 'arrow' || prj.kind === 'fireball' || prj.element === 'poison') {
            this.emitFrost(
              px,
              py,
              pz,
              -(prj.vx * SIM_TO_3D) * 0.08 + (Math.random() - 0.5) * 0.3,
              0.25 + Math.random() * 0.35,
              -(prj.vy * SIM_TO_3D) * 0.08 + (Math.random() - 0.5) * 0.3,
              colorHex,
              0.24,
              0.38
            );
          }
        }
      }
    }

    for (const [id, group] of this.projectileMeshes) {
      if (!activeIds.has(id)) {
        const meta = this.activeProjectileMeta.get(id);
        if (meta && Math.hypot(meta.x - this.camFocusX, meta.z - this.camFocusZ) < 55) {
          const isFire = meta.kind === 'fireball';
          const burstCount = isFire ? 22 : 16;
          for (let b = 0; b < burstCount; b++) {
            const theta = Math.random() * Math.PI * 2;
            const spd = 1.6 + Math.random() * 2.8;
            this.emitSpark(
              meta.x,
              meta.y,
              meta.z,
              Math.cos(theta) * spd,
              0.6 + Math.random() * 2.2,
              Math.sin(theta) * spd,
              meta.colorHex,
              isFire ? 0.38 : 0.28,
              0.44
            );
          }
          const groundY = this.getActiveGroundY(meta.x, meta.z);
          this.spawnShockwave(meta.x, Math.max(groundY, meta.y - 0.4), meta.z, meta.colorHex, isFire ? 3.2 : 2.1);
        }
        this.activeProjectileMeta.delete(id);
        this.vfxPools.releaseProjectile(group);
        this.projectileMeshes.delete(id);
      }
    }
  }

  private syncZones(zones: GroundZone[], worldTime: number) {
    const activeIds = this.scratchIds;
    activeIds.clear();
    for (const z of zones) {
      if ((z.dungeonId ?? null) !== this.activeDungeonId) continue;
      activeIds.add(z.id);
      let g = this.zoneMeshes.get(z.id);
      if (!g) {
        g = this.vfxPools.acquireGroundZone(z);
        this.zoneMeshes.set(z.id, g);
      }
      const zx = z.x * SIM_TO_3D;
      const zz = z.y * SIM_TO_3D;
      g.position.set(zx, this.getActiveGroundY(zx, zz), zz);
      updateGroundZoneVfx(g, z, worldTime);
    }

    for (const [id, g] of this.zoneMeshes) {
      if (!activeIds.has(id)) {
        this.vfxPools.releaseGroundZone(g);
        this.zoneMeshes.delete(id);
      }
    }
  }

  private syncContinuousBeams(
    snapshot: GameSnapshot,
    localPlayerIds: string[],
    dt: number
  ) {
    const activeIds = this.scratchIds;
    activeIds.clear();
    const primaryId = localPlayerIds[0];

    for (const p of snapshot.players) {
      if (p.respawnTimer > 0 || (p.activeDungeonId ?? null) !== this.activeDungeonId || !p.activeChannel) {
        continue;
      }
      const sk = getSkillById(p.activeChannel.skillId);
      const prof = sk?.effectProfile;
      if (
        !sk ||
        !prof ||
        (prof.kind !== 'beam_fire' && prof.kind !== 'beam_ice' && prof.kind !== 'beam_arcane')
      ) {
        continue;
      }

      activeIds.add(p.id);
      _color.set(prof.color || '#38bdf8');
      const colorHex = _color.getHex();
      const radius3d = Math.max(0.24, Math.min(0.95, prof.radius * SIM_TO_3D * 0.55));

      let beamRig = this.continuousBeams.get(p.id);
      if (!beamRig) {
        beamRig = this.vfxPools.acquireBeam(colorHex, radius3d);
        this.continuousBeams.set(p.id, beamRig);
      }

      const isPrimaryLocal = p.id === primaryId;
      const isPrimaryFps = isPrimaryLocal && this.viewMode === 'first';
      const pEntry = this.playerEntries.get(p.id);
      const castTarget = getSkillCastAnchor(sk);
      const px3 = p.x * SIM_TO_3D;
      const pz3 = p.y * SIM_TO_3D;
      const pGround3 = this.getActiveGroundY(px3, pz3);

      if (isPrimaryFps && this.fpRig) {
        this.camera.updateMatrixWorld(true);
        if (castTarget === 'weapon' && this.fpRig.weaponTipSocket) {
          this.fpRig.weaponTipSocket.getWorldPosition(_beamStartVec);
        } else if (this.fpRig.castSigil) {
          this.fpRig.castSigil.getWorldPosition(_beamStartVec);
        } else {
          this.camera.getWorldDirection(_camForward);
          _beamStartVec.copy(this.camera.position).addScaledVector(_camForward, 0.72);
          _beamStartVec.y -= 0.16;
        }
      } else if (pEntry) {
        pEntry.rig.root.updateMatrixWorld(true);
        if (castTarget === 'weapon' && pEntry.rig.weaponTipSocket) {
          pEntry.rig.weaponTipSocket.getWorldPosition(_beamStartVec);
        } else if (pEntry.rig.castSigil) {
          pEntry.rig.castSigil.getWorldPosition(_beamStartVec);
        } else {
          _beamStartVec.set(px3, pGround3 + (p.z ?? 0) * SIM_TO_3D + 1.25, pz3);
        }
      } else {
        _beamStartVec.set(px3, pGround3 + (p.z ?? 0) * SIM_TO_3D + 1.25, pz3);
      }

      const simStartZ = pGround3 / SIM_TO_3D + (p.z ?? 0) + 25;
      const ch = p.activeChannel;
      const dx = ch.targetX - p.x;
      const dy = ch.targetY - p.y;
      const dz = ch.targetZ - simStartZ;
      const len3d = Math.hypot(dx, dy, dz) || 1;
      const ux = dx / len3d;
      const uy = dy / len3d;
      const uz = dz / len3d;
      const maxLen = Math.max(140, prof.range);
      const endSimX = p.x + ux * maxLen;
      const endSimY = p.y + uy * maxLen;
      const endX3 = endSimX * SIM_TO_3D;
      const endZ3 = endSimY * SIM_TO_3D;
      const endGroundSim = this.getActiveGroundY(endX3, endZ3) / SIM_TO_3D;
      const endSimZ = THREE.MathUtils.clamp(simStartZ + uz * maxLen, endGroundSim + 2, 1600);
      _beamEndVec.set(endX3, endSimZ * SIM_TO_3D, endZ3);

      updateContinuousBeamRig(
        beamRig,
        _beamStartVec,
        _beamEndVec,
        colorHex,
        radius3d,
        snapshot.time,
        dt
      );

      if (Math.hypot(_beamEndVec.x - this.camFocusX, _beamEndVec.z - this.camFocusZ) < 55) {
        for (let s = 0; s < 2; s++) {
          this.emitSpark(
            _beamEndVec.x + (Math.random() - 0.5) * 0.4,
            _beamEndVec.y + (Math.random() - 0.5) * 0.4,
            _beamEndVec.z + (Math.random() - 0.5) * 0.4,
            (Math.random() - 0.5) * 2.4,
            0.8 + Math.random() * 1.8,
            (Math.random() - 0.5) * 2.4,
            colorHex,
            0.28,
            0.35
          );
        }
      }
    }

    for (const [id, beamRig] of this.continuousBeams) {
      if (!activeIds.has(id)) {
        this.vfxPools.releaseBeam(beamRig);
        this.continuousBeams.delete(id);
      }
    }
  }

  private syncEffects(effects: VisualEffect[], worldTime: number) {
    const activeIds = this.scratchIds;
    activeIds.clear();
    for (const fx of effects) {
      if ((fx.dungeonId ?? null) !== this.activeDungeonId) continue;
      const fxX = fx.x * SIM_TO_3D;
      const fxZ = fx.y * SIM_TO_3D;
      const fdx = fxX - this.camFocusX;
      const fdz = fxZ - this.camFocusZ;
      if (fdx * fdx + fdz * fdz > 4096) continue;

      activeIds.add(fx.id);
      const progress = Math.max(0, Math.min(1, 1 - fx.life / fx.maxLife));
      let entry = this.effectEntries.get(fx.id);
      const fxGroundY = this.getActiveGroundY(fxX, fxZ);

      if (!entry) {
        let obj: THREE.Object3D;
        let worldAnchored = false;
        const isBadgeFx =
          fx.kind === 'hit_text' ||
          fx.kind === 'level_up' ||
          fx.kind === 'chant_text' ||
          fx.kind === 'block' ||
          fx.kind === 'shield_break' ||
          fx.kind === 'weapon_break' ||
          fx.kind === 'resist' ||
          fx.kind === 'absorb' ||
          fx.kind === 'weak_crit' ||
          fx.kind === 'border_warning' ||
          fx.kind === 'region_unlock';
        if (isBadgeFx) {
          const defaultTxt =
            fx.kind === 'block'
              ? '¡BLOQUEO!'
              : fx.kind === 'shield_break'
              ? '¡ESCUDO ROTO!'
              : fx.kind === 'weapon_break'
              ? '¡ARMA ROTA!'
              : fx.kind === 'resist'
              ? 'RESISTIDO'
              : fx.kind === 'absorb'
              ? 'ABSORBIDO'
              : fx.kind === 'weak_crit'
              ? '¡VULNERABLE!'
              : fx.kind === 'border_warning'
              ? '⚠️ ZONA BLOQUEADA'
              : fx.kind === 'region_unlock'
              ? '¡REGIÓN DESBLOQUEADA!'
              : '';
          const txt = fx.text || defaultTxt;
          const shortTxt =
            fx.kind === 'chant_text' && txt.length > 52 ? txt.slice(0, 50) + '…»' : txt;
          const isAlert =
            fx.kind === 'shield_break' ||
            fx.kind === 'weapon_break' ||
            fx.kind === 'level_up' ||
            fx.kind === 'weak_crit' ||
            fx.kind === 'border_warning' ||
            fx.kind === 'region_unlock';
          const { texture, aspect } = createTextBadgeTexture(
            shortTxt,
            fx.color || (fx.kind === 'region_unlock' ? '#a7f3d0' : fx.kind === 'border_warning' ? '#fca5a5' : '#ffffff'),
            fx.kind === 'region_unlock'
              ? 'rgba(6,36,22,0.92)'
              : fx.kind === 'border_warning'
              ? 'rgba(48,10,12,0.92)'
              : fx.kind === 'level_up'
              ? 'rgba(10,14,20,0.88)'
              : isAlert
              ? 'rgba(30,10,14,0.88)'
              : fx.kind === 'absorb'
              ? 'rgba(8,28,42,0.86)'
              : 'rgba(10,14,20,0.58)',
            fx.kind === 'region_unlock'
              ? '#34d399'
              : fx.kind === 'border_warning'
              ? '#ef4444'
              : fx.kind === 'level_up'
              ? '#fbbf24'
              : fx.kind === 'block'
              ? '#60a5fa'
              : fx.kind === 'absorb'
              ? '#38bdf8'
              : fx.kind === 'weak_crit'
              ? '#f59e0b'
              : isAlert
              ? '#f87171'
              : undefined,
            fx.kind === 'region_unlock' || fx.kind === 'border_warning'
              ? 17
              : fx.crit ? 20 : isAlert ? 18 : 15
          );
          const hScale =
            fx.kind === 'region_unlock' || fx.kind === 'border_warning'
              ? 0.62
              : fx.crit || fx.kind === 'weak_crit'
              ? 0.56
              : isAlert
              ? 0.58
              : 0.44;
          obj = this.vfxPools.acquireBadgeSprite(texture, hScale * aspect, hScale);

          if (
            (fx.kind === 'block' ||
              fx.kind === 'shield_break' ||
              fx.kind === 'border_warning' ||
              fx.kind === 'region_unlock') &&
            !this.seenLightFxIds.has(fx.id)
          ) {
            this.seenLightFxIds.add(fx.id);
            const sparkHex =
              fx.kind === 'region_unlock'
                ? 0x34d399
                : fx.kind === 'border_warning'
                ? 0xef4444
                : fx.kind === 'shield_break'
                ? 0xf87171
                : 0xfbbf24;
            const sparkCount =
              fx.kind === 'region_unlock'
                ? 18
                : fx.kind === 'border_warning'
                ? 12
                : fx.kind === 'shield_break'
                ? 14
                : 8;
            for (let s = 0; s < sparkCount; s++) {
              const ang = (s / sparkCount) * Math.PI * 2 + Math.random() * 0.4;
              this.emitSpark(
                fxX,
                fxGroundY + 1.15,
                fxZ,
                Math.cos(ang) * (1.8 + Math.random() * 2.2),
                1.2 + Math.random() * 1.8,
                Math.sin(ang) * (1.8 + Math.random() * 2.2),
                sparkHex,
                0.35,
                0.42
              );
            }
          }
        } else {
          const vfxGroup = buildSkillEffectVfx(fx, (wx, wz) => this.getActiveGroundY(wx, wz));
          obj = vfxGroup ?? new THREE.Group();
          worldAnchored = Boolean(obj.userData.worldAnchored);
          this.scene.add(obj);

          if (!this.seenLightFxIds.has(fx.id)) {
            this.seenLightFxIds.add(fx.id);
            const sKind = fx.skillKind;
            if (
              fx.kind === 'meteor_impact' ||
              fx.kind === 'lightning' ||
              sKind === 'meteor' ||
              sKind === 'revive_nova' ||
              sKind === 'purify' ||
              sKind === 'slam' ||
              sKind === 'fireball' ||
              sKind === 'shield' ||
              sKind === 'team_shield'
            ) {
              this.spellFlashLight.color.set(
                fx.kind === 'meteor_impact' ? '#f97316' : fx.color || '#38bdf8'
              );
              this.spellFlashLight.position.set(fxX, fxGroundY + 2.5, fxZ);
              this.spellFlashMax = fx.kind === 'meteor_impact' || sKind === 'revive_nova' ? 0.7 : 0.42;
              this.spellFlashTimer = this.spellFlashMax;
              this.spellFlashBaseIntensity =
                fx.kind === 'meteor_impact' || sKind === 'revive_nova' ? 8.5 : 5.2;
            }
          }
        }

        entry = { obj, kind: fx.kind, worldAnchored };
        this.effectEntries.set(fx.id, entry);
      }

      if (
        fx.kind === 'hit_text' ||
        fx.kind === 'level_up' ||
        fx.kind === 'chant_text' ||
        fx.kind === 'block' ||
        fx.kind === 'shield_break' ||
        fx.kind === 'weapon_break' ||
        fx.kind === 'resist' ||
        fx.kind === 'absorb' ||
        fx.kind === 'weak_crit' ||
        fx.kind === 'border_warning' ||
        fx.kind === 'region_unlock'
      ) {
        const baseY =
          fx.absZ && fx.z !== undefined
            ? fx.z * SIM_TO_3D
            : fxGroundY + (fx.z !== undefined ? fx.z * SIM_TO_3D : 0);
        entry.obj.position.set(fxX, baseY + 2.25 + progress * 1.4, fxZ);
        const sp = entry.obj as THREE.Sprite;
        sp.material.opacity = Math.min(1, (1 - progress) * 1.5);
      } else {
        if (!entry.worldAnchored) {
          const baseY =
            fx.absZ && fx.z !== undefined
              ? fx.z * SIM_TO_3D
              : fxGroundY + (fx.z !== undefined ? fx.z * SIM_TO_3D : 0);
          entry.obj.position.set(fxX, baseY, fxZ);
        }
        updateSkillEffectVfx(entry.obj as THREE.Group, fx, progress, worldTime);
      }
    }

    for (const [id, entry] of this.effectEntries) {
      if (!activeIds.has(id)) {
        if (entry.obj instanceof THREE.Sprite) {
          this.vfxPools.releaseBadgeSprite(entry.obj);
        } else {
          this.scene.remove(entry.obj);
          disposeVfxGroup(entry.obj);
        }
        this.effectEntries.delete(id);
        this.seenLightFxIds.delete(id);
      }
    }
  }

  private syncAimingReticle(
    leadLocal: PlayerEntity | undefined,
    aimWorld: { x: number; y: number; z?: number } | null,
    worldTime: number
  ) {
    const activeSkillId =
      leadLocal?.pendingCast?.phase === 'ready'
        ? leadLocal.pendingCast.skillId
        : leadLocal?.activeChannel?.skillId ?? null;

    if (!leadLocal || leadLocal.respawnTimer > 0 || !activeSkillId) {
      this.reticleGroup.visible = false;
      return;
    }

    const sk = getSkillById(activeSkillId);
    if (!sk) {
      this.reticleGroup.visible = false;
      return;
    }

    const prof = sk.effectProfile;
    const reticleHex = prof.color || '#fbbf24';
    (this.reticleRangeRing.material as THREE.MeshBasicMaterial).color.set(reticleHex);
    (this.reticleAoeFill.material as THREE.MeshBasicMaterial).color.set(reticleHex);
    (this.reticleAoeRing.material as THREE.MeshBasicMaterial).color.set(reticleHex);
    (this.reticleCrosshair.material as THREE.MeshBasicMaterial).color.set(reticleHex);
    (this.reticleBeam.material as THREE.LineBasicMaterial).color.set(reticleHex);

    const maxR = Math.max(120, prof.range > 0 ? prof.range : 220);
    let tx: number;
    let ty: number;
    if (aimWorld) {
      const dx = aimWorld.x - leadLocal.x;
      const dy = aimWorld.y - leadLocal.y;
      const d = Math.hypot(dx, dy);
      const clampedD = Math.min(maxR, d);
      tx = d > 2 ? leadLocal.x + (dx / d) * clampedD : leadLocal.x + leadLocal.facingX * 120;
      ty = d > 2 ? leadLocal.y + (dy / d) * clampedD : leadLocal.y + leadLocal.facingY * 120;
    } else {
      const aimDist = Math.min(maxR, prof.range > 0 ? Math.max(100, prof.range * 0.75) : 140);
      const flen = Math.hypot(leadLocal.facingX, leadLocal.facingY) || 1;
      tx = leadLocal.x + (leadLocal.facingX / flen) * aimDist;
      ty = leadLocal.y + (leadLocal.facingY / flen) * aimDist;
    }

    const px3 = leadLocal.x * SIM_TO_3D;
    const pz3 = leadLocal.y * SIM_TO_3D;
    const tx3 = tx * SIM_TO_3D;
    const tz3 = ty * SIM_TO_3D;
    const pyG = this.getActiveGroundY(px3, pz3);
    const tyG = this.getActiveGroundY(tx3, tz3);
    const jumpY3 = (leadLocal.z ?? 0) * SIM_TO_3D;
    const targetAlt3 = aimWorld?.z !== undefined ? Math.max(0.08, aimWorld.z * SIM_TO_3D) : 0.08;
    const range3 = maxR * SIM_TO_3D;

    this.reticleGroup.visible = true;
    this.reticleRangeRing.position.set(px3, pyG + 0.05, pz3);
    this.reticleRangeRing.scale.set(range3, range3, 1);

    const isAoe = [
      'meteor',
      'gravity',
      'sanctuary',
      'fireball',
      'chain',
      'purify',
      'revive_nova',
      'channel_heal',
      'channel_whirl',
      'channel_aegis',
    ].includes(prof.kind);
    this.reticleAoeFill.visible = isAoe;
    this.reticleAoeRing.visible = isAoe;
    if (isAoe) {
      const aoeR = prof.radius * SIM_TO_3D;
      this.reticleAoeFill.position.set(tx3, tyG + 0.06, tz3);
      this.reticleAoeFill.scale.set(aoeR, aoeR, 1);
      this.reticleAoeRing.position.set(tx3, tyG + 0.07, tz3);
      this.reticleAoeRing.scale.set(aoeR, aoeR, 1);
    }

    const cPulse = 1 + Math.sin(worldTime * 10) * 0.16;
    this.reticleCrosshair.position.set(tx3, tyG + targetAlt3, tz3);
    this.reticleCrosshair.scale.set(cPulse, cPulse, 1);

    const posAttr = this.reticleBeam.geometry.getAttribute('position') as THREE.BufferAttribute;
    posAttr.setXYZ(0, px3, pyG + jumpY3 + 1.05, pz3);
    posAttr.setXYZ(1, tx3, tyG + targetAlt3, tz3);
    posAttr.needsUpdate = true;
  }

  public dispose() {
    this.disposed = true;
    this.resizeObserver?.disconnect();
    this.resizeObserver = undefined;
    this.starterChunkCancel?.();
    this.starterChunkCancel = null;
    this.combatVfx.dispose();
    this.vfxPools.dispose();
    this.clearDungeonProps();
    this.worldChunks.clear();
    this.visibleChunks = [];
    this.chunkBuildQueue = [];
    this.chunkQueuedSet.clear();
    this.chunkStaticIndex.clear();
    if (this.fpRig) {
      this.camera.remove(this.fpRig.root);
      disposeGroupMaterials(this.fpRig.root);
      this.fpRig = null;
    }

    for (const entry of this.playerEntries.values()) {
      this.safeDisposeSpriteMap(entry.hpSprite);
    }
    this.playerEntries.clear();

    for (const entry of this.enemyEntries.values()) {
      this.safeDisposeSpriteMap(entry.hpSprite);
    }
    this.enemyEntries.clear();

    for (const entry of this.npcEntries) {
      if (entry) {
        this.safeDisposeSpriteMap(entry.nameSprite);
      }
    }
    this.npcEntries = [];
    this.pendingNpcs = [];

    for (const entry of this.deathBagEntries.values()) {
      entry.group.traverse((c) => {
        if (c instanceof THREE.Mesh) {
          c.geometry.dispose();
          (c.material as THREE.Material).dispose();
        } else if (c instanceof THREE.Sprite) {
          this.safeDisposeSpriteMap(c);
        }
      });
    }
    this.deathBagEntries.clear();

    for (const entry of this.lootEntries.values()) {
      entry.sprite.material.dispose();
      this.safeDisposeSpriteMap(entry.label);
    }
    this.lootEntries.clear();

    for (const entry of this.dungeonEntries.values()) {
      entry.group.traverse((c) => {
        if (c instanceof THREE.Mesh) {
          c.geometry.dispose();
          (c.material as THREE.Material).dispose();
        }
      });
      this.safeDisposeSpriteMap(entry.labelSprite);
    }
    this.dungeonEntries.clear();

    for (const entry of this.herbEntries.values()) {
      this.scene.remove(entry.group);
      disposeGroupMaterials(entry.group);
    }
    this.herbEntries.clear();

    this.projectileMeshes.clear();
    this.zoneMeshes.clear();
    this.continuousBeams.clear();

    for (const entry of this.effectEntries.values()) {
      if (!(entry.obj instanceof THREE.Sprite)) {
        this.scene.remove(entry.obj);
        disposeVfxGroup(entry.obj);
      }
    }
    this.effectEntries.clear();
    this.seenLightFxIds.clear();
    this.activeProjectileMeta.clear();
    this.shockwavePool = [];

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh || obj instanceof THREE.Points) {
        if (obj.geometry && !obj.geometry.userData?.isCachedGeometry) {
          obj.geometry.dispose();
        }
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => {
            if (m && !m.userData?.isCachedMaterial) m.dispose();
          });
        } else if (obj.material && !obj.material.userData?.isCachedMaterial) {
          obj.material.dispose();
        }
      }
    });

    disposeWorldCaches();
    this.bloomPass?.dispose();
    this.bokehPass?.dispose();
    this.outputPass?.dispose();
    this.composer?.dispose();
    this.pmremEnv.dispose();
    disposeAllCachedTextures();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleWebglContextLost);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

const cachedMinimapTerrainMap = new WeakMap<WorldMapData, HTMLCanvasElement>();

const TILE_RGB: Record<number, [number, number, number]> = {
  [TILE_GRASS]: [58, 108, 52],
  [TILE_PATH]: [138, 124, 102],
  [TILE_BRIDGE]: [148, 108, 68],
  [TILE_TREE]: [34, 72, 38],
  [TILE_WALL]: [118, 108, 94],
  [TILE_WATER]: [22, 114, 158],
  [TILE_RUIN]: [64, 84, 106],
  [TILE_FROST]: [138, 182, 214],
  [TILE_VOLCANIC]: [76, 52, 48],
  [TILE_LAVA]: [242, 92, 24],
  [TILE_SHRINE]: [56, 206, 248],
  [TILE_WAYSTONE]: [192, 132, 252],
  [TILE_SHOP]: [251, 191, 36],
  [TILE_CHEST]: [245, 158, 11],
  [TILE_MOUNTAIN]: [124, 118, 108],
};

export function getTerrainMinimapCanvas(map: WorldMapData): HTMLCanvasElement {
  const existing = cachedMinimapTerrainMap.get(map);
  if (existing) {
    return existing;
  }
  const stride = map.width > 1600 ? Math.ceil(map.width / 1080) : 1;
  const cw = Math.ceil(map.width / stride);
  const ch = Math.ceil(map.height / stride);
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const mctx = c.getContext('2d')!;
  const img = mctx.createImageData(cw, ch);
  const data = img.data;

  if (stride === 1) {
    const len = map.width * map.height;
    for (let i = 0; i < len; i++) {
      const rgb = TILE_RGB[map.tiles[i]] ?? TILE_RGB[TILE_GRASS];
      const p = i * 4;
      data[p] = rgb[0];
      data[p + 1] = rgb[1];
      data[p + 2] = rgb[2];
      data[p + 3] = 255;
    }
  } else {
    for (let cy = 0; cy < ch; cy++) {
      const ty = Math.min(map.height - 1, cy * stride);
      for (let cx = 0; cx < cw; cx++) {
        const tx = Math.min(map.width - 1, cx * stride);
        const tile = map.tiles[ty * map.width + tx];
        const wx = (tx + 0.5) * SIM_TILE_WORLD_UNITS;
        const wz = (ty + 0.5) * SIM_TILE_WORLD_UNITS;
        const elev = getTerrainHeight(wx, wz);
        const elevNW = getTerrainHeight(wx - 4, wz - 4);
        const shade = Math.max(0.68, Math.min(1.26, 1.0 + (elev - elevNW) * 0.075));

        let r = 64;
        let g = 138;
        let b = 68;
        if (tile === TILE_WATER || elev < OCEAN_WATER_Y) {
          const depth = Math.max(0, Math.min(1, (OCEAN_WATER_Y - elev) / 3.0));
          const foam = elev > OCEAN_WATER_Y - 0.16 ? 1 : 0;
          r = foam ? 128 : Math.round(32 * (1 - depth * 0.55));
          g = foam ? 216 : Math.round(146 * (1 - depth * 0.45));
          b = foam ? 242 : Math.round(205 * (1 - depth * 0.25));
        } else if (tile === TILE_LAVA) {
          r = 248;
          g = 92;
          b = 24;
        } else if (tile === TILE_PATH || tile === TILE_BRIDGE || tile === TILE_WALL || tile === TILE_SHOP || tile === TILE_WAYSTONE || tile === TILE_SHRINE) {
          const rgb = TILE_RGB[tile] ?? [142, 126, 102];
          r = Math.min(255, Math.round(rgb[0] * shade));
          g = Math.min(255, Math.round(rgb[1] * shade));
          b = Math.min(255, Math.round(rgb[2] * shade));
        } else if (elev < OCEAN_WATER_Y + 0.55) {
          r = Math.min(255, Math.round(224 * shade));
          g = Math.min(255, Math.round(202 * shade));
          b = Math.min(255, Math.round(142 * shade));
        } else {
          const biome = getDetailedBiomeAt(tx, ty);
          if (biome === 'meadows') {
            r = 78;
            g = 174;
            b = 74;
          } else if (biome === 'forest') {
            r = 38;
            g = 114;
            b = 62;
          } else if (biome === 'lakes') {
            r = 62;
            g = 158;
            b = 114;
          } else if (biome === 'canyon') {
            r = 192;
            g = 116;
            b = 72;
          } else if (biome === 'crystals') {
            r = 118;
            g = 78;
            b = 166;
          } else if (biome === 'tundra') {
            r = 212;
            g = 232;
            b = 250;
          } else if (biome === 'volcanic') {
            r = 84;
            g = 48;
            b = 42;
          } else {
            r = 62;
            g = 34;
            b = 62;
          }
          if (elev > 7.5 && biome !== 'volcanic' && biome !== 'abyss') {
            r = Math.round(r * 0.35 + 225 * 0.65);
            g = Math.round(g * 0.35 + 238 * 0.65);
            b = Math.round(b * 0.35 + 250 * 0.65);
          } else if (tile === TILE_TREE) {
            r = Math.round(r * 0.72);
            g = Math.round(g * 0.78);
            b = Math.round(b * 0.74);
          } else if (tile === TILE_MOUNTAIN) {
            r = Math.round(r * 0.8 + 42);
            g = Math.round(g * 0.8 + 42);
            b = Math.round(b * 0.8 + 44);
          }
          r = Math.min(255, Math.round(r * shade));
          g = Math.min(255, Math.round(g * shade));
          b = Math.min(255, Math.round(b * shade));
        }

        const p = (cy * cw + cx) * 4;
        data[p] = r;
        data[p + 1] = g;
        data[p + 2] = b;
        data[p + 3] = 255;
      }
    }
  }
  mctx.putImageData(img, 0, 0);
  cachedMinimapTerrainMap.set(map, c);
  return c;
}

export function drawMinimapOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  map: WorldMapData,
  snapshot: GameSnapshot,
  localPlayerIds: string[],
  cameraYaw: number,
  fog?: FogOfWarManager | null,
  recommendedDest?: RecommendedDestination | null
) {
  ctx.clearRect(0, 0, w, h);

  const leadHero =
    snapshot.players.find((p) => localPlayerIds.includes(p.id)) ?? snapshot.players[0];
  const heroDungeonId = leadHero?.activeDungeonId ?? null;
  const activeDng = heroDungeonId
    ? snapshot.dungeons.find((d) => d.id === heroDungeonId) ?? null
    : null;
  const activeMap = activeDng
    ? generateDungeonLayout(
        activeDng.seed ?? 1,
        activeDng.zoneId,
        activeDng.floor,
        activeDng.maxFloors
      ).map
    : map;

  const terrain = getTerrainMinimapCanvas(activeMap);
  const heroTx = leadHero ? leadHero.x / TILE_SIZE : activeMap.width / 2;
  const heroTy = leadHero ? leadHero.y / TILE_SIZE : activeMap.height / 2;

  const viewW = Math.min(activeMap.width, activeDng ? 60 : 960);
  const viewH = Math.min(activeMap.height, Math.round((viewW * h) / w));
  const srcX = Math.max(0, Math.min(activeMap.width - viewW, heroTx - viewW / 2));
  const srcY = Math.max(0, Math.min(activeMap.height - viewH, heroTy - viewH / 2));

  const scaleToCanvasX = terrain.width / activeMap.width;
  const scaleToCanvasY = terrain.height / activeMap.height;
  ctx.imageSmoothingEnabled = !activeDng;
  ctx.drawImage(
    terrain,
    srcX * scaleToCanvasX,
    srcY * scaleToCanvasY,
    viewW * scaleToCanvasX,
    viewH * scaleToCanvasY,
    0,
    0,
    w,
    h
  );
  ctx.imageSmoothingEnabled = false;

  const sx = w / viewW;
  const sy = h / viewH;

  if (!activeDng) {
    for (const city of SAFE_CITIES) {
      if (
        city.x1 < srcX ||
        city.x0 > srcX + viewW ||
        city.y1 < srcY ||
        city.y0 > srcY + viewH
      ) {
        continue;
      }
      if (fog && city.id !== 'city_alba' && !fog.isTileExplored((city.x0 + city.x1) / 2, (city.y0 + city.y1) / 2)) {
        continue;
      }
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.78)';
      ctx.lineWidth = 1;
      ctx.strokeRect(
        (city.x0 - srcX) * sx,
        (city.y0 - srcY) * sy,
        (city.x1 - city.x0) * sx,
        (city.y1 - city.y0) * sy
      );
    }

    // Separate high-contrast icons for Blacksmith (Herrería) & Adventurers Guild (Gremio)
    for (const b of WORLD_BUILDINGS) {
      if (b.kind !== 'guild' && b.kind !== 'guild_hall') continue;
      if (fog && !fog.isTileExplored(b.tx, b.ty)) continue;
      const bx = (b.tx + b.w * 0.5 - srcX) * sx;
      const by = (b.ty + b.h * 0.5 - srcY) * sy;
      if (bx < -8 || bx > w + 8 || by < -8 || by > h + 8) continue;
      if (b.kind === 'guild') {
        ctx.fillStyle = '#f97316';
        ctx.fillRect(bx - 2.5, by - 2.5, 5, 5);
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx - 2.5, by - 2.5, 5, 5);
      } else {
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#10b981';
        ctx.fillRect(-3, -3, 6, 6);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(-3, -3, 6, 6);
        ctx.restore();
        ctx.fillStyle = '#fde047';
        ctx.fillRect(bx - 1, by - 1, 2, 2);
      }
    }

    for (const ws of WORLD_WAYSTONES) {
      if (fog && !fog.isTileExplored(ws.tx, ws.ty)) continue;
      const wx = (ws.tx - srcX) * sx;
      const wy = (ws.ty - srcY) * sy;
      if (wx < -4 || wx > w + 4 || wy < -4 || wy > h + 4) continue;
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(wx - 2, wy - 2, 4, 4);
    }

    for (const d of snapshot.dungeons) {
      if (fog && !fog.isTileExplored(d.tx, d.ty)) continue;
      const dx = (d.tx - srcX) * sx;
      const dy = (d.ty - srcY) * sy;
      if (dx < -6 || dx > w + 6 || dy < -6 || dy > h + 6) continue;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = d.color || '#e879f9';
      ctx.fillRect(-3.5, -3.5, 7, 7);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(-3.5, -3.5, 7, 7);
      ctx.restore();
    }

    for (const gate of WORLD_BORDER_GATES) {
      if (fog && !fog.isTileExplored(gate.tx, gate.ty)) continue;
      const gx = (gate.tx - srcX) * sx;
      const gy = (gate.ty - srcY) * sy;
      if (gx < -6 || gx > w + 6 || gy < -6 || gy > h + 6) continue;
      const unlocked = leadHero ? isRegionUnlockedForPlayer(leadHero, gate.toBiome) : false;
      ctx.fillStyle = unlocked ? '#10b981' : '#ef4444';
      ctx.fillRect(gx - 2.5, gy - 2.5, 5, 5);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(gx - 2.5, gy - 2.5, 5, 5);
    }

    // Fog of War overlay (Overworld only)
    if (fog) {
      const fScaleX = fog.canvas.width / activeMap.width;
      const fScaleY = fog.canvas.height / activeMap.height;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(
        fog.canvas,
        srcX * fScaleX,
        srcY * fScaleY,
        viewW * fScaleX,
        viewH * fScaleY,
        0,
        0,
        w,
        h
      );
      ctx.imageSmoothingEnabled = false;
    }

    // Recommended destination beacon / edge indicator (Overworld only)
    if (recommendedDest) {
      const rx = (recommendedDest.tx - srcX) * sx;
      const ry = (recommendedDest.ty - srcY) * sy;
      const margin = 10;
      const isInside = rx >= margin && rx <= w - margin && ry >= margin && ry <= h - margin;
      const now = performance.now() * 0.003;
      const pulse = 0.5 + 0.5 * Math.sin(now * 4);

      if (isInside) {
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(rx, ry, 6 + pulse * 5, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(rx, ry, 3 + pulse * 2, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(rx, ry, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        const cx = w * 0.5;
        const cy = h * 0.5;
        const dirX = rx - cx;
        const dirY = ry - cy;
        const angle = Math.atan2(dirY, dirX);

        const halfW = w * 0.5 - margin;
        const halfH = h * 0.5 - margin;
        let edgeX: number;
        let edgeY: number;

        if (Math.abs(Math.cos(angle)) * halfH > Math.abs(Math.sin(angle)) * halfW) {
          edgeX = Math.sign(Math.cos(angle)) * halfW;
          edgeY = edgeX * Math.tan(angle);
        } else {
          edgeY = Math.sign(Math.sin(angle)) * halfH;
          edgeX = edgeY / Math.tan(angle);
        }

        const clampX = cx + edgeX;
        const clampY = cy + edgeY;

        ctx.save();
        ctx.translate(clampX, clampY);
        ctx.rotate(angle);

        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(7, 0);
        ctx.lineTo(-6, -5);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-6, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.restore();
      }
    }
  } else {
    if (activeDng.entranceTx !== undefined && activeDng.entranceTy !== undefined) {
      const ex = (activeDng.entranceTx + 0.5 - srcX) * sx;
      const ey = (activeDng.entranceTy + 0.5 - srcY) * sy;
      ctx.fillStyle = '#34d399';
      ctx.fillRect(ex - 3, ey - 3, 6, 6);
    }
    if (
      activeDng.portalOpen &&
      activeDng.nextPortalTx !== undefined &&
      activeDng.nextPortalTy !== undefined
    ) {
      const px = (activeDng.nextPortalTx + 0.5 - srcX) * sx;
      const py = (activeDng.nextPortalTy + 0.5 - srcY) * sy;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = activeDng.color || '#e879f9';
      ctx.fillRect(-4, -4, 8, 8);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(-4, -4, 8, 8);
      ctx.restore();
    }
  }

  // Dropped Death Bags (High-contrast Amber/White backpack marker)
  for (const bag of snapshot.deathBags) {
    if ((bag.dungeonId ?? null) !== heroDungeonId) continue;
    const bx = (bag.x / TILE_SIZE - srcX) * sx;
    const by = (bag.y / TILE_SIZE - srcY) * sy;
    if (bx < -6 || bx > w + 6 || by < -6 || by > h + 6) continue;
    const isMine = localPlayerIds.includes(bag.ownerId);
    ctx.fillStyle = isMine ? '#f59e0b' : '#cbd5e1';
    ctx.fillRect(bx - 3.5, by - 3.5, 7, 7);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.25;
    ctx.strokeRect(bx - 3.5, by - 3.5, 7, 7);
  }

  for (const e of snapshot.enemies) {
    if ((e.dungeonId ?? null) !== heroDungeonId) continue;
    const ex = (e.x / TILE_SIZE - srcX) * sx;
    const ey = (e.y / TILE_SIZE - srcY) * sy;
    if (ex < -4 || ex > w + 4 || ey < -4 || ey > h + 4) continue;
    ctx.fillStyle =
      e.type === 'demon_king'
        ? '#fbbf24'
        : e.isBoss
        ? '#f97316'
        : e.isNamedElite
        ? '#c084fc'
        : '#ef4444';
    const sz = e.isBoss ? 5 : e.isNamedElite ? 4 : 2.5;
    ctx.fillRect(ex - sz / 2, ey - sz / 2, sz, sz);
    if (e.isNamedElite && !e.isBoss) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1;
      ctx.strokeRect(ex - sz / 2, ey - sz / 2, sz, sz);
    }
  }

  for (const p of snapshot.players) {
    if (p.respawnTimer > 0) continue;
    if ((p.activeDungeonId ?? null) !== heroDungeonId) continue;
    const isLocal = localPlayerIds.includes(p.id);
    const px = (p.x / TILE_SIZE - srcX) * sx;
    const py = (p.y / TILE_SIZE - srcY) * sy;
    if (isLocal) {
      // First-Person FOV view cone
      const dirAngle = Math.atan2(-Math.sin(cameraYaw), -Math.cos(cameraYaw));
      ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.arc(px, py, 16, dirAngle - 0.55, dirAngle + 0.55);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - Math.sin(cameraYaw) * 14, py - Math.cos(cameraYaw) * 14);
      ctx.stroke();
    }
    ctx.fillStyle = isLocal ? '#38bdf8' : '#34d399';
    ctx.fillRect(px - 2.5, py - 2.5, 5, 5);
  }
}

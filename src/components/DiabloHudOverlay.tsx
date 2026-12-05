import {
  AlertTriangle,
  ArrowUp,
  AudioWaveform,
  Backpack,
  BedDouble,
  BookOpen,
  Check,
  Coins,
  Compass,
  Copy,
  Eye,
  Flashlight,
  FlaskConical,
  HelpCircle,
  LogOut,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  Plus,
  RotateCcw,
  Save,
  ScrollText,
  Settings,
  Shield,
  Skull,
  SlidersHorizontal,
  Sparkles,
  Sword,
  User,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { RefObject } from 'react';
import type { CameraViewMode, CrosshairTargetInfo } from '../game/threeRenderer.ts';
import { WORD_DECAY_MS, type VoiceStatusState } from '../game/voiceCaster.ts';
import { HERO_CLASSES, POTION_META } from '../shared/classes.ts';
import type { RecommendedDestination } from '../shared/progression.ts';
import { getIncantationForMastery, getSkillById } from '../shared/skills.ts';
import type {
  DeathBag,
  DungeonInstance,
  GameMode,
  NpcDefinition,
  PlayerEntity,
  PotionKind,
  QuickbarSlotEntry,
  SafeCityInfo,
  StatusEffectId,
} from '../shared/types.ts';
import { SAFE_CITIES, TILE_SIZE } from '../shared/worldMap.ts';
import {
  getActiveInventoryDrag,
  readInventoryDragData,
  setActiveInventoryDrag,
} from './inventoryDrag.ts';

const STATUS_BADGE_META: Record<
  StatusEffectId,
  { label: string; short: string; badgeClass: string; isDebuff: boolean }
> = {
  burn: {
    label: 'Quemadura',
    short: 'Quem.',
    badgeClass: 'bg-orange-950/90 border-orange-400/80 text-orange-200',
    isDebuff: true,
  },
  poison: {
    label: 'Veneno',
    short: 'Ven.',
    badgeClass: 'bg-lime-950/90 border-lime-400/80 text-lime-200',
    isDebuff: true,
  },
  chill: {
    label: 'Escarcha',
    short: 'Frío',
    badgeClass: 'bg-cyan-950/90 border-cyan-400/80 text-cyan-200',
    isDebuff: true,
  },
  stun: {
    label: 'Aturdido',
    short: 'Aturd.',
    badgeClass: 'bg-yellow-950/90 border-yellow-400/80 text-yellow-200',
    isDebuff: true,
  },
  shield: {
    label: 'Escudo',
    short: 'Esc.',
    badgeClass: 'bg-sky-950/90 border-sky-400/80 text-sky-200',
    isDebuff: false,
  },
  haste: {
    label: 'Prisa',
    short: 'Prisa',
    badgeClass: 'bg-amber-950/90 border-amber-400/80 text-amber-200',
    isDebuff: false,
  },
  regen: {
    label: 'Regeneración',
    short: 'Regen',
    badgeClass: 'bg-emerald-950/90 border-emerald-400/80 text-emerald-200',
    isDebuff: false,
  },
  fortify: {
    label: 'Fortificado',
    short: 'Fort.',
    badgeClass: 'bg-indigo-950/90 border-indigo-400/80 text-indigo-200',
    isDebuff: false,
  },
  taunt: {
    label: 'Provocación',
    short: 'Prov.',
    badgeClass: 'bg-rose-950/90 border-rose-400/80 text-rose-200',
    isDebuff: true,
  },
  vulnerable: {
    label: 'Escudo Roto',
    short: 'Vuln.',
    badgeClass: 'bg-amber-950/90 border-amber-400/80 text-amber-200',
    isDebuff: true,
  },
};

export type ActiveDrawerTab = 'grimoire' | 'hero' | 'inventory' | 'quests' | 'online' | null;

interface DiabloHudOverlayProps {
  mode: GameMode;
  player: PlayerEntity;
  localPlayers: PlayerEntity[];
  activeSheetSlot: number;
  onChangeSheetSlot: (slot: number) => void;
  totalOnlinePlayers: number;
  activeRoomName: string;
  activeRoomCode: string | null;
  copiedCode: boolean;
  onCopyCode: () => void;
  currentZone: { name: string; levelRange: string } | null;
  activeDungeon?: DungeonInstance | null;
  safeCityHere: SafeCityInfo | null;
  myDeathBags: DeathBag[];
  crosshairTarget: CrosshairTargetInfo | null;
  nearbyNpc: NpcDefinition | null;
  voiceState: VoiceStatusState;
  flashlightOn: boolean;
  viewMode: CameraViewMode;
  audioEnabled: boolean;
  isFullscreen: boolean;
  activeDrawer: ActiveDrawerTab;
  minimapCanvasRef: RefObject<HTMLCanvasElement | null>;
  minimapW: number;
  minimapH: number;
  onToggleDrawer: (tab: Exclude<ActiveDrawerTab, null>) => void;
  onOpenWorldMap: () => void;
  onOpenOptions: () => void;
  onToggleVoice: () => void;
  onOpenVoiceTest: () => void;
  onToggleFlashlight: () => void;
  onToggleViewMode: () => void;
  onToggleAudio: () => void;
  onToggleFullscreen: () => void;
  onResetWorld: () => void;
  onLeaveGame: () => void;
  onRest: (playerId: string) => void;
  onOpenNpc: (npcId: string) => void;
  onSelectSkill: (playerId: string, skillId: string) => void;
  onCancelCast: (playerId: string) => void;
  onStopChannel?: (playerId: string) => void;
  onUsePotion: (playerId: string, kind: PotionKind) => void;
  onOpenQuickbarMenu: (slotIndex: number) => void;
  onAssignQuickbarSlot?: (
    playerId: string,
    slotIndex: number,
    entry: QuickbarSlotEntry | null
  ) => void;
  onOpenTutorial?: () => void;
  onOpenSaveMenu?: () => void;
  saveToast?: string | null;
  showFps?: boolean;
  fpsDisplay?: number;
  isMobileUi?: boolean;
  recommendedDest?: RecommendedDestination | null;
  cameraYaw?: number;
  regionAlert?: { kind: 'warning' | 'unlock'; text: string } | null;
}

export function DiabloHudOverlay({
  mode,
  player,
  localPlayers,
  activeSheetSlot,
  onChangeSheetSlot,
  totalOnlinePlayers,
  activeRoomName,
  activeRoomCode,
  copiedCode,
  onCopyCode,
  currentZone,
  activeDungeon = null,
  safeCityHere,
  myDeathBags,
  crosshairTarget,
  nearbyNpc,
  voiceState,
  flashlightOn,
  viewMode,
  audioEnabled,
  isFullscreen,
  activeDrawer,
  minimapCanvasRef,
  minimapW,
  minimapH,
  onToggleDrawer,
  onOpenWorldMap,
  onOpenOptions,
  onToggleVoice,
  onOpenVoiceTest,
  onToggleFlashlight,
  onToggleViewMode,
  onToggleAudio,
  onToggleFullscreen,
  onResetWorld,
  onLeaveGame,
  onRest,
  onOpenNpc,
  onSelectSkill,
  onCancelCast,
  onStopChannel,
  onUsePotion,
  onOpenQuickbarMenu,
  onAssignQuickbarSlot,
  onOpenTutorial,
  onOpenSaveMenu,
  saveToast,
  showFps = false,
  fpsDisplay = 60,
  isMobileUi = false,
  recommendedDest = null,
  cameraYaw = 0,
  regionAlert = null,
}: DiabloHudOverlayProps) {
  const cls = HERO_CLASSES[player.classId];
  const hpPct = Math.max(0, Math.min(100, (player.hp / Math.max(1, player.maxHp)) * 100));
  const mpPct = Math.max(0, Math.min(100, (player.mp / Math.max(1, player.maxMp)) * 100));
  const enPct = Math.max(0, Math.min(100, (player.energy / Math.max(1, player.maxEnergy)) * 100));
  const xpPct = Math.max(0, Math.min(100, (player.xp / Math.max(1, player.xpToNext)) * 100));
  const shieldPct = Math.max(0, Math.min(100, (player.shield / Math.max(1, player.maxHp)) * 100));

  const lastSafeCity =
    SAFE_CITIES.find((c) => c.id === player.lastSafeCityId) ?? SAFE_CITIES[0];

  const potionVisuals: Record<
    PotionKind,
    {
      count: number;
      fillHex: string;
      borderHex: string;
      glowClass: string;
      textClass: string;
    }
  > = {
    hp: {
      count: player.hpPotions,
      fillHex: '#dc2626',
      borderHex: 'border-red-500/80 hover:border-red-300',
      glowClass: 'bg-red-950/75',
      textClass: 'text-red-300',
    },
    mp: {
      count: player.mpPotions,
      fillHex: '#2563eb',
      borderHex: 'border-sky-500/80 hover:border-sky-300',
      glowClass: 'bg-sky-950/75',
      textClass: 'text-sky-300',
    },
    energy: {
      count: player.energyPotions,
      fillHex: '#d97706',
      borderHex: 'border-amber-500/80 hover:border-amber-300',
      glowClass: 'bg-amber-950/75',
      textClass: 'text-amber-300',
    },
    escape: {
      count: player.escapeScrolls,
      fillHex: '#a855f7',
      borderHex: 'border-purple-500/80 hover:border-purple-300',
      glowClass: 'bg-purple-950/75',
      textClass: 'text-purple-300',
    },
  };

  const stopMouse = (e: React.MouseEvent) => {
    e.stopPropagation();
  };

  const p2 = mode === 'local' && localPlayers.length > 1 ? localPlayers[1] : null;
  const canRestAtInn = Boolean(safeCityHere && nearbyNpc?.canRest);

  return (
    <div className="absolute inset-0 pointer-events-none z-20 flex flex-col justify-between">
      {/* TOP BAND INSIDE VIEWPORT (Ultra-compact icon-first HUD) */}
      <div className="flex items-start justify-between gap-2 p-1.5 sm:p-2">
        {/* Top-Left Compact Zone & Utility Icons */}
        <div className="flex flex-col gap-1 max-w-[270px]">
          <div className="bg-[#0b111d]/88 border border-[#b98942]/60 rounded px-2 py-1 shadow flex items-center gap-1.5">
            <div className="min-w-0 flex-1">
              <div className="font-pixel text-[10px] text-amber-300 truncate leading-tight">
                {activeDungeon
                  ? activeDungeon.name
                  : safeCityHere
                  ? safeCityHere.name
                  : currentZone
                  ? currentZone.name
                  : 'RPG con amigos'}
              </div>
              <div className="font-mono-num text-[9px] text-[#c9d1d9] truncate leading-tight">
                {activeDungeon
                  ? `Piso ${activeDungeon.floor}/${activeDungeon.maxFloors} · ${
                      activeDungeon.portalOpen
                        ? 'Portal abierto'
                        : `${activeDungeon.remainingMobs} enemigos`
                    }`
                  : currentZone
                  ? currentZone.levelRange
                  : 'Zona Inicial'}
                {mode === 'online' && activeRoomName ? ` · ${activeRoomName}` : ''}
              </div>
            </div>
            {canRestAtInn && safeCityHere && (
              <button
                type="button"
                onMouseDown={stopMouse}
                onClick={() => onRest(player.id)}
                className="pointer-events-auto p-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded cursor-pointer shrink-0"
                title={`Descansar en ${safeCityHere.innName} (Restaura 100%)`}
                aria-label="Descansar"
              >
                <BedDouble className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onMouseDown={stopMouse}
              onClick={onToggleFlashlight}
              className={`pointer-events-auto p-1 rounded border cursor-pointer shrink-0 ${
                flashlightOn
                  ? 'bg-amber-500/20 border-amber-400/75 text-amber-300'
                  : 'bg-[#111622] border-[#30363d] text-[#8b949e]'
              }`}
              title="Farol [L]"
              aria-label="Farol"
            >
              <Flashlight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Local 2P Secondary Compact HUD */}
          {p2 && (
            <div className="bg-[#0b111d]/88 border border-[#b98942]/60 rounded px-2 py-1 space-y-1 pointer-events-auto">
              <div className="flex items-center justify-between gap-2 text-[9.5px]">
                <span className="font-pixel text-amber-300 truncate">
                  J2:{p2.name} · {p2.level}
                </span>
                <div className="flex gap-1 shrink-0">
                  {localPlayers.map((lp, idx) => (
                    <button
                      key={lp.id}
                      type="button"
                      onMouseDown={stopMouse}
                      onClick={() => onChangeSheetSlot(idx)}
                      className={`px-1 py-0.2 rounded font-semibold cursor-pointer ${
                        activeSheetSlot === idx
                          ? 'bg-amber-500 text-[#0d1117]'
                          : 'bg-[#161b22] text-[#8b949e]'
                      }`}
                    >
                      J{idx + 1}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1">
                <div className="h-1 bg-[#161b22] rounded overflow-hidden">
                  <div
                    className="h-full bg-red-500"
                    style={{ width: `${Math.max(0, Math.min(100, (p2.hp / p2.maxHp) * 100))}%` }}
                  />
                </div>
                <div className="h-1 bg-[#161b22] rounded overflow-hidden">
                  <div
                    className="h-full bg-sky-500"
                    style={{ width: `${Math.max(0, Math.min(100, (p2.mp / p2.maxMp) * 100))}%` }}
                  />
                </div>
                <div className="h-1 bg-[#161b22] rounded overflow-hidden">
                  <div
                    className="h-full bg-amber-400"
                    style={{
                      width: `${Math.max(0, Math.min(100, (p2.energy / p2.maxEnergy) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Top-Center Compact Icon Toolbar */}
        <div className="flex flex-col items-center gap-1">
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1 bg-[#0b111d]/88 border border-[#b98942]/55 rounded px-1.5 py-1 shadow-lg">
            <button
              type="button"
              onMouseDown={stopMouse}
              onClick={() => onToggleDrawer('inventory')}
              className={`relative p-1.5 rounded border cursor-pointer ${
                activeDrawer === 'inventory'
                  ? 'bg-amber-500 border-amber-300 text-[#0d1117]'
                  : 'bg-[#111622] border-[#30363d] hover:border-emerald-400 text-emerald-300'
              }`}
              title={`Inventario y Equipo${mode !== 'local' ? ' [I]' : ''}`}
              aria-label="Inventario y Equipo"
            >
              <Backpack className="w-3.5 h-3.5" />
              {player.inventory.length > 0 && (
                <span className="absolute -top-1 -right-1 px-1 rounded-full bg-[#161b22] border border-[#30363d] text-[#e6edf3] text-[8px] font-mono-num font-bold leading-tight">
                  {player.inventory.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onMouseDown={stopMouse}
              onClick={() => onToggleDrawer('hero')}
              className={`relative p-1.5 rounded border cursor-pointer ${
                activeDrawer === 'hero'
                  ? 'bg-amber-500 border-amber-300 text-[#0d1117]'
                  : 'bg-[#111622] border-[#30363d] hover:border-amber-400 text-amber-400'
              }`}
              title="Héroe y Atributos [B]"
              aria-label="Héroe y Atributos"
            >
              <User className="w-3.5 h-3.5" />
              {player.statPoints > 0 && (
                <span className="absolute -top-1 -right-1 px-1 rounded-full bg-emerald-500 text-[#090d14] text-[8px] font-mono-num font-bold leading-tight">
                  +{player.statPoints}
                </span>
              )}
            </button>

            <button
              type="button"
              onMouseDown={stopMouse}
              onClick={() => onToggleDrawer('grimoire')}
              className={`relative p-1.5 rounded border cursor-pointer ${
                activeDrawer === 'grimoire'
                  ? 'bg-amber-500 border-amber-300 text-[#0d1117]'
                  : 'bg-[#111622] border-[#30363d] hover:border-sky-400 text-sky-400'
              }`}
              title={`Grimorio de Conjuros y Voz${mode !== 'local' ? ' [K]' : ''}`}
              aria-label="Grimorio"
            >
              <BookOpen className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onMouseDown={stopMouse}
              onClick={() => onToggleDrawer('quests')}
              className={`relative p-1.5 rounded border cursor-pointer ${
                activeDrawer === 'quests'
                  ? 'bg-amber-500 border-amber-300 text-[#0d1117]'
                  : 'bg-[#111622] border-[#30363d] hover:border-amber-400 text-amber-300'
              }`}
              title="Misiones y Gremio [J]"
              aria-label="Misiones y Gremio"
            >
              <ScrollText className="w-3.5 h-3.5" />
              {player.activeQuests.length > 0 && (
                <span
                  className={`absolute -top-1 -right-1 px-1 rounded-full text-[8px] font-mono-num font-bold leading-tight ${
                    player.activeQuests.some((q) => q.completed)
                      ? 'bg-emerald-500 text-[#090d14]'
                      : 'bg-[#161b22] border border-[#30363d] text-amber-300'
                  }`}
                >
                  {player.activeQuests.length}
                </span>
              )}
            </button>

            {mode === 'online' && (
              <button
                type="button"
                onMouseDown={stopMouse}
                onClick={() => onToggleDrawer('online')}
                className={`relative p-1.5 rounded border cursor-pointer ${
                  activeDrawer === 'online'
                    ? 'bg-amber-500 border-amber-300 text-[#0d1117]'
                    : 'bg-[#111622] border-[#30363d] hover:border-emerald-400 text-emerald-400'
                }`}
                title={`Grupo Online (${totalOnlinePlayers}) [C]`}
                aria-label="Grupo Online"
              >
                <Users className="w-3.5 h-3.5" />
                <span className="absolute -top-1 -right-1 px-1 rounded-full bg-emerald-600 text-white text-[8px] font-mono-num font-bold leading-tight">
                  {totalOnlinePlayers}
                </span>
              </button>
            )}

            <button
              type="button"
              onMouseDown={stopMouse}
              onClick={onOpenWorldMap}
              className="p-1.5 rounded border bg-[#111622] border-[#30363d] hover:border-sky-400 text-sky-400 cursor-pointer"
              title="Mapa del Mundo [M]"
              aria-label="Mapa del Mundo"
            >
              <Compass className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onMouseDown={stopMouse}
              onClick={onToggleViewMode}
              className={`p-1.5 rounded border cursor-pointer ${
                viewMode === 'third'
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                  : 'bg-[#111622] border-[#30363d] hover:border-sky-400 text-sky-300'
              }`}
              title={
                viewMode === 'first'
                  ? 'Vista: 1ª Persona (Pulsa T para 3ª Persona)'
                  : 'Vista: 3ª Persona (Pulsa T para 1ª Persona)'
              }
              aria-label="Cambiar vista 1ª/3ª persona"
            >
              {viewMode === 'first' ? (
                <Eye className="w-3.5 h-3.5" />
              ) : (
                <UserCheck className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onMouseDown={stopMouse}
              onClick={onToggleVoice}
              className={`relative p-1.5 rounded border cursor-pointer ${
                voiceState.error
                  ? 'bg-red-950/90 border-red-400 text-red-200'
                  : voiceState.listening
                  ? 'bg-emerald-600/90 border-emerald-400 text-white'
                  : 'bg-[#111622] border-[#30363d] hover:border-amber-400 text-amber-400'
              }`}
              title={
                voiceState.error
                  ? `Error de voz: ${voiceState.error}`
                  : voiceState.listening
                  ? 'Micrófono activo (clic para pausar)'
                  : 'Activar micrófono'
              }
              aria-label="Micrófono"
            >
              {voiceState.listening ? (
                <Mic className="w-3.5 h-3.5" />
              ) : (
                <MicOff className="w-3.5 h-3.5" />
              )}
              {voiceState.listening && (voiceState.soundDetected || voiceState.speechDetected) && (
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-300" />
              )}
            </button>

            <button
              type="button"
              onMouseDown={stopMouse}
              onClick={onOpenVoiceTest}
              className="p-1.5 rounded border bg-[#111622] border-[#30363d] hover:border-sky-400 text-sky-300 cursor-pointer"
              title="Probar micrófono"
              aria-label="Probar micrófono"
            >
              <AudioWaveform className="w-3.5 h-3.5" />
            </button>

            {mode === 'online' && activeRoomCode && (
              <button
                type="button"
                onMouseDown={stopMouse}
                onClick={onCopyCode}
                className="flex items-center gap-1 px-1.5 py-1 text-[10px] font-mono-num bg-[#111622] border border-[#30363d] hover:border-amber-400 rounded text-[#e6edf3] cursor-pointer"
                title={`Copiar código de sala: ${activeRoomCode}`}
              >
                <span>{activeRoomCode}</span>
                {copiedCode ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3 text-[#8b949e]" />
                )}
              </button>
            )}

            {onOpenSaveMenu && (
              <button
                type="button"
                onMouseDown={stopMouse}
                onClick={onOpenSaveMenu}
                className="p-1.5 bg-[#111622] border border-[#30363d] hover:border-emerald-400 rounded text-emerald-300 cursor-pointer"
                title="Guardar y cargar partida"
                aria-label="Guardar partida"
              >
                <Save className="w-3.5 h-3.5" />
              </button>
            )}

            {onOpenTutorial && (
              <button
                type="button"
                onMouseDown={stopMouse}
                onClick={onOpenTutorial}
                className="p-1.5 bg-[#111622] border border-[#30363d] hover:border-amber-400 rounded text-amber-300 cursor-pointer"
                title="Tutorial"
                aria-label="Tutorial"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onMouseDown={stopMouse}
              onClick={onOpenOptions}
              className="p-1.5 bg-[#111622] border border-[#30363d] hover:border-amber-400 rounded text-amber-400 cursor-pointer"
              title="Opciones y Gráficos [ESC]"
              aria-label="Opciones"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onMouseDown={stopMouse}
              onClick={onToggleAudio}
              className="p-1.5 bg-[#111622] border border-[#30363d] hover:border-[#484f58] rounded text-[#e6edf3] cursor-pointer"
              title={audioEnabled ? 'Silenciar audio' : 'Activar audio'}
              aria-label="Audio"
            >
              {audioEnabled ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-[#8b949e]" />
              )}
            </button>

            <button
              type="button"
              onMouseDown={stopMouse}
              onClick={onToggleFullscreen}
              className="p-1.5 bg-[#111622] border border-[#30363d] hover:border-[#484f58] rounded text-[#e6edf3] cursor-pointer"
              title="Pantalla completa"
              aria-label="Pantalla completa"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onMouseDown={stopMouse}
              onClick={onResetWorld}
              className="p-1.5 bg-[#111622] border border-[#30363d] hover:border-[#484f58] rounded text-[#e6edf3] cursor-pointer"
              title="Reiniciar mundo"
              aria-label="Reiniciar mundo"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onMouseDown={stopMouse}
              onClick={onLeaveGame}
              className="p-1.5 bg-[#21262d] hover:bg-red-950/80 border border-[#30363d] hover:border-red-600 rounded text-red-300 cursor-pointer"
              title="Salir al menú"
              aria-label="Salir al menú"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>

          {!activeDungeon && recommendedDest && (() => {
            const dx = recommendedDest.tx * TILE_SIZE + TILE_SIZE * 0.5 - player.x;
            const dy = recommendedDest.ty * TILE_SIZE + TILE_SIZE * 0.5 - player.y;
            const distMeters = Math.round((Math.hypot(dx, dy) / TILE_SIZE) * 2);
            const fx = -Math.sin(cameraYaw);
            const fy = -Math.cos(cameraYaw);
            const rx = Math.cos(cameraYaw);
            const ry = -Math.sin(cameraYaw);
            const relAngleDeg =
              (Math.atan2(dx * rx + dy * ry, dx * fx + dy * fy) * 180) / Math.PI;
            const worldDeg = (Math.atan2(dx, -dy) * 180) / Math.PI;
            const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
            const cardinal = dirs[((Math.round(worldDeg / 45) % 8) + 8) % 8];
            return (
              <button
                type="button"
                onMouseDown={stopMouse}
                onClick={onOpenWorldMap}
                className={`pointer-events-auto flex items-center gap-2 px-2.5 py-1 rounded border text-[10px] shadow cursor-pointer max-w-[350px] ${
                  recommendedDest.isUnlocked
                    ? 'bg-[#0b1322]/92 border-sky-400/75 text-sky-100 hover:border-amber-300'
                    : 'bg-[#171219]/92 border-amber-500/75 text-amber-100 hover:border-amber-300'
                }`}
                title={`${recommendedDest.subtitle}: ${recommendedDest.title} (${recommendedDest.levelRange})`}
              >
                <span className="w-5 h-5 rounded bg-[#070b12] border border-amber-400/70 flex items-center justify-center shrink-0">
                  <ArrowUp
                    className="w-3.5 h-3.5 text-amber-300 transition-transform duration-75"
                    style={{ transform: `rotate(${relAngleDeg}deg)` }}
                  />
                </span>
                <span className="truncate font-semibold text-[#e6edf3]">
                  {recommendedDest.title}
                </span>
                <span className="font-mono-num text-[9.5px] text-amber-300 shrink-0">
                  {recommendedDest.levelRange}
                </span>
                <span className="font-mono-num text-[9.5px] font-bold text-sky-300 shrink-0">
                  {distMeters}m {cardinal}
                </span>
              </button>
            );
          })()}

          {regionAlert && (
            <div
              className={`px-3 py-1.5 rounded border-2 text-[11px] font-semibold flex items-center gap-2 shadow-xl max-w-[440px] text-center ${
                regionAlert.kind === 'warning'
                  ? 'bg-[#2a0a0d]/95 border-red-500 text-red-100'
                  : 'bg-[#052418]/95 border-emerald-400 text-emerald-100'
              }`}
            >
              {regionAlert.kind === 'warning' ? (
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              ) : (
                <Sparkles className="w-4 h-4 text-emerald-300 shrink-0" />
              )}
              <span>{regionAlert.text}</span>
            </div>
          )}

          {saveToast && (
            <div className="px-2.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-400/70 text-[10.5px] font-semibold text-emerald-200 flex items-center gap-1 shadow">
              <Save className="w-3 h-3 text-emerald-300 shrink-0" />
              <span>{saveToast}</span>
            </div>
          )}

          {player.equipment.weapon && (player.equipment.weapon.durability ?? 1) <= 0 && (
            <div className="px-2 py-0.5 rounded bg-red-950/92 border border-red-400/80 text-[10px] font-semibold text-red-200 flex items-center gap-1 shadow">
              <Sword className="w-3 h-3 text-red-400 shrink-0" />
              <span>¡Arma Rota! (-75% Daño · Repara en Herrería)</span>
            </div>
          )}

          {player.isBlocking && player.equipment.shield && (
            <div className="px-2 py-0.5 rounded bg-sky-950/92 border border-sky-400/80 text-[10px] font-semibold text-sky-200 flex items-center gap-1 shadow">
              <Shield className="w-3 h-3 text-sky-300 shrink-0" />
              <span>
                Escudo en Guardia (100% Bloqueo · {player.equipment.shield.durability ?? 0}/
                {player.equipment.shield.maxDurability ?? 100})
              </span>
            </div>
          )}

          {/* Dropped Death Backpack Compass Banner */}
          {myDeathBags.length > 0 && (() => {
            const bag = myDeathBags[0];
            const dx = bag.x - player.x;
            const dy = bag.y - player.y;
            const distTiles = Math.round(Math.hypot(dx, dy) / TILE_SIZE);
            const angleDeg = (Math.atan2(dx, -dy) * 180) / Math.PI;
            const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
            const dirLabel = dirs[((Math.round(angleDeg / 45) % 8) + 8) % 8];
            return (
              <div className="px-2 py-0.5 rounded bg-[#090d14]/90 border border-amber-400/80 flex items-center gap-1.5 text-[10px] shadow">
                <Backpack className="w-3 h-3 text-amber-400 shrink-0" />
                <span className="font-mono-num font-semibold text-amber-200 whitespace-nowrap">
                  {distTiles}m {dirLabel} ({bag.items.length})
                </span>
              </div>
            );
          })()}

          {voiceState.error && !player.pendingCast && (
            <button
              type="button"
              onMouseDown={stopMouse}
              onClick={onOpenVoiceTest}
              className="pointer-events-auto flex items-center gap-1.5 px-2 py-0.5 text-[10px] rounded border bg-red-950/90 border-red-400/80 text-red-200 shadow cursor-pointer max-w-[300px]"
              title={voiceState.error}
            >
              <MicOff className="w-3 h-3 text-red-400 shrink-0" />
              <span className="truncate">{voiceState.error}</span>
            </button>
          )}
        </div>

        {/* Top-Right: Crisp Pixel Minimap inside viewport */}
        <div className="flex flex-col items-end gap-1 shrink-0">
          <div className="bg-[#0b111d]/88 border border-[#b98942]/60 rounded p-0.5 shadow-lg">
            <canvas
              ref={minimapCanvasRef}
              width={minimapW}
              height={minimapH}
              className="block pixelated rounded-sm"
            />
          </div>
          {!activeDungeon && (
            <div className="flex items-center gap-2 px-1.5 py-0.5 rounded bg-[#0b111d]/85 border border-[#30363d] text-[9px] text-[#c9d1d9] shadow">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 inline-block bg-orange-500 border border-yellow-200" />
                Herrería
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rotate-45 inline-block bg-emerald-500 border border-yellow-300" />
                Gremio
              </span>
            </div>
          )}
          {showFps && (
            <div
              className={`px-2 py-0.5 rounded bg-[#0b111d]/90 border border-[#30363d] font-mono-num text-[10px] font-semibold shadow ${
                fpsDisplay >= 50
                  ? 'text-emerald-300'
                  : fpsDisplay >= 30
                  ? 'text-amber-300'
                  : 'text-red-300'
              }`}
            >
              FPS: {fpsDisplay}
            </div>
          )}
        </div>
      </div>

      {/* CENTER CROSSHAIR & TARGET READOUT */}
      {player.respawnTimer <= 0 && (
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
          <div className="relative flex flex-col items-center">
            {(() => {
              const readyCast = player.pendingCast?.phase === 'ready';
              const tickColor = readyCast
                ? 'bg-amber-300 shadow-[0_0_6px_rgba(251,191,36,0.9)]'
                : crosshairTarget?.kind === 'enemy'
                ? 'bg-red-400 shadow-[0_0_6px_rgba(248,113,113,0.9)]'
                : crosshairTarget
                ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]'
                : 'bg-white/90 shadow-[0_0_4px_rgba(0,0,0,0.85)]';
              return (
                <div className="relative w-6 h-6 flex items-center justify-center">
                  <span className={`w-1 h-1 rounded-full ${tickColor}`} />
                  <span className={`absolute top-0 left-1/2 -translate-x-1/2 w-[2px] h-1.5 rounded-full ${tickColor}`} />
                  <span className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-[2px] h-1.5 rounded-full ${tickColor}`} />
                  <span className={`absolute left-0 top-1/2 -translate-y-1/2 h-[2px] w-1.5 rounded-full ${tickColor}`} />
                  <span className={`absolute right-0 top-1/2 -translate-y-1/2 h-[2px] w-1.5 rounded-full ${tickColor}`} />
                </div>
              );
            })()}

            {crosshairTarget && (
              <div className="mt-2 px-2 py-0.5 rounded bg-[#090d14]/88 border border-white/15 text-center min-w-[110px] max-w-[220px]">
                <div
                  className={`text-[10px] font-semibold truncate ${
                    crosshairTarget.kind === 'enemy'
                      ? crosshairTarget.isBoss
                        ? 'text-amber-300'
                        : 'text-red-300'
                      : crosshairTarget.kind === 'death_bag'
                      ? 'text-amber-300'
                      : crosshairTarget.kind === 'ground_loot'
                      ? 'text-sky-300'
                      : 'text-emerald-300'
                  }`}
                >
                  {crosshairTarget.kind === 'npc'
                    ? `[G] ${crosshairTarget.label}`
                    : crosshairTarget.label}
                </div>
                {crosshairTarget.kind === 'enemy' &&
                  crosshairTarget.hp !== undefined &&
                  crosshairTarget.maxHp !== undefined && (
                    <div className="mt-0.5 h-1 w-full bg-[#161b22] rounded overflow-hidden">
                      <div
                        className="h-full bg-red-500 transition-[width] duration-75"
                        style={{
                          width: `${Math.max(
                            0,
                            Math.min(100, (crosshairTarget.hp / crosshairTarget.maxHp) * 100)
                          )}%`,
                        }}
                      />
                    </div>
                  )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* DEATH / RESPAWN OVERLAY */}
      {player.respawnTimer > 0 && (
        <div className="absolute inset-0 z-30 bg-red-950/65 flex flex-col items-center justify-center p-4 text-center pointer-events-none">
          <div className="bg-[#090d14]/95 border border-red-500/80 rounded-lg px-5 py-3.5 max-w-md space-y-1.5 shadow-2xl">
            <div className="font-pixel text-lg text-red-400">HAS CAÍDO</div>
            <p className="text-xs text-[#e6edf3]">
              Tu mochila ha quedado en el lugar de tu muerte.
            </p>
            <div className="text-sm font-mono-num font-bold text-amber-300">
              {lastSafeCity.name} · {player.respawnTimer.toFixed(1)}s
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM DIABLO-STYLE ORB & COMPACT ICON ACTION BAR */}
      <div className="relative px-2 sm:px-3 pb-1.5 sm:pb-2 flex items-end justify-between gap-2">
        {/* BOTTOM-LEFT: Active Channel / Voice Recitation + Compact Crimson Life Orb + Compact Energy/Gold Plate */}
        <div className="flex flex-col items-start gap-1.5 shrink-0">
          {player.activeChannel && (() => {
            const chSkill = getSkillById(player.activeChannel.skillId);
            return (
              <div className="w-[240px] sm:w-[270px] bg-[#090d14]/92 border border-cyan-400 rounded px-2 py-1.5 shadow pointer-events-auto">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[9px] font-pixel text-cyan-300 truncate">
                    {chSkill?.name ?? player.activeChannel.skillId}
                  </span>
                  <span className="text-[9.5px] font-mono-num font-bold text-sky-200 shrink-0">
                    -{player.activeChannel.manaPerSec}/s
                  </span>
                  <button
                    type="button"
                    onMouseDown={stopMouse}
                    onClick={() => onStopChannel?.(player.id)}
                    className="px-1.5 py-0.5 text-[9px] font-semibold rounded bg-cyan-950/90 border border-cyan-400/80 text-cyan-100 cursor-pointer shrink-0"
                  >
                    Esc
                  </button>
                </div>
              </div>
            );
          })()}

          {player.pendingCast && (() => {
            const pCast = player.pendingCast;
            const sk = getSkillById(pCast.skillId);
            if (!sk) return null;

            if (pCast.phase === 'reciting') {
              const mastery = player.skillMastery[sk.id] ?? 0;
              const chant = getIncantationForMastery(sk, mastery);
              const words = chant ? chant.split(' ').filter(Boolean) : [];
              const prog = voiceState.progressBySkill[sk.id];
              const matched = prog?.matchedWordCount ?? 0;
              const nowMs = Date.now();
              const justMatched =
                prog && matched > 0 && nowMs - prog.lastMatchedAt < 450 ? matched - 1 : -1;
              const decayPct =
                matched > 0 && prog
                  ? Math.max(0, Math.min(100, (prog.decayRemainingMs / WORD_DECAY_MS) * 100))
                  : 0;

              return (
                <div className="w-[290px] sm:w-[340px] bg-[#090d14]/92 border border-[#b98942]/80 rounded px-2.5 py-1.5 shadow-lg pointer-events-auto">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[9px] font-pixel text-sky-300 truncate">
                        {sk.name}
                      </span>
                      <span className="text-[9.5px] font-mono-num font-semibold text-emerald-300 shrink-0">
                        {matched}/{words.length}
                      </span>
                    </div>
                    <button
                      type="button"
                      onMouseDown={stopMouse}
                      onClick={() => onCancelCast(player.id)}
                      className="px-1.5 py-0.5 text-[9px] font-semibold rounded bg-[#161b22] border border-[#30363d] hover:border-red-400 text-[#e6edf3] cursor-pointer shrink-0"
                    >
                      Esc
                    </button>
                  </div>

                  <div className="text-[12px] leading-[1.35] font-medium flex flex-wrap items-baseline gap-x-1 gap-y-0.5">
                    <span className="text-[#8b949e] select-none">«</span>
                    {words.map((w, i) => {
                      const isAccepted = i < matched;
                      const isJustAccepted = isAccepted && i === justMatched;
                      const isNextTarget = i === matched;
                      return (
                        <span
                          key={i}
                          className={`inline-block px-0.5 rounded-sm border-b-2 font-medium whitespace-nowrap transition-colors duration-150 ${
                            isJustAccepted
                              ? 'bg-emerald-400/35 text-white border-emerald-300'
                              : isAccepted
                              ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400'
                              : isNextTarget
                              ? 'bg-sky-500/15 text-sky-200 border-sky-400'
                              : 'bg-transparent text-[#9aa5b1] border-transparent'
                          }`}
                        >
                          {w}
                        </span>
                      );
                    })}
                    <span className="text-[#8b949e] select-none">»</span>
                  </div>

                  <div className="h-1 bg-[#161b22] rounded overflow-hidden mt-1">
                    <div
                      className="h-full bg-sky-400 transition-[width] duration-100"
                      style={{ width: `${decayPct}%` }}
                    />
                  </div>

                  {!voiceState.listening && (
                    <div className="mt-1 flex justify-end">
                      <button
                        type="button"
                        onMouseDown={stopMouse}
                        onClick={onToggleVoice}
                        className="px-2 py-0.5 text-[9px] font-semibold bg-amber-500 hover:bg-amber-400 text-[#0d1117] rounded cursor-pointer shrink-0"
                      >
                        Activar Voz
                      </button>
                    </div>
                  )}
                </div>
              );
            }

            const isUnlimited = pCast.maxReadyTime <= 0;
            const rem = isUnlimited ? 0 : Math.max(0, pCast.maxReadyTime - pCast.elapsed);
            const pct = isUnlimited
              ? 100
              : Math.max(0, Math.min(100, (rem / pCast.maxReadyTime) * 100));
            const drainRate = pCast.manaDrainPerSec ?? 2;

            return (
              <div className="w-[260px] sm:w-[300px] bg-[#0b111d]/92 border border-[#b98942] rounded px-2.5 py-1.5 shadow-lg pointer-events-auto">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[10.5px] font-pixel text-amber-300 truncate">
                    «{sk.name}»
                  </span>
                  {isUnlimited ? (
                    <span className="text-[9.5px] font-mono-num font-bold text-sky-300 shrink-0">
                      LISTO · -{drainRate.toFixed(1)} MP/s
                    </span>
                  ) : (
                    <span
                      className={`text-[10.5px] font-mono-num font-bold shrink-0 ${
                        rem < 1.6 ? 'text-red-400' : 'text-amber-300'
                      }`}
                    >
                      {rem.toFixed(1)}s
                    </span>
                  )}
                </div>
                <div className="h-1 bg-[#161b22] rounded overflow-hidden mt-1">
                  <div
                    className={`h-full transition-[width] duration-75 ${
                      isUnlimited
                        ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-sky-400 animate-pulse'
                        : rem < 1.6
                        ? 'bg-red-500'
                        : 'bg-amber-400'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })()}

          {/* Active Status Effects (Buffs & Debuffs with Live Timers) */}
          {player.statuses.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 max-w-[290px] pointer-events-auto">
              {player.statuses.map((st, sIdx) => {
                const meta = STATUS_BADGE_META[st.id] ?? {
                  label: st.id,
                  short: st.id,
                  badgeClass: 'bg-[#111622]/90 border-[#30363d] text-[#e6edf3]',
                  isDebuff: false,
                };
                return (
                  <div
                    key={`${st.id}_${sIdx}`}
                    className={`flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9.5px] shadow ${meta.badgeClass}`}
                    title={`${meta.label} (${st.remaining.toFixed(1)}s)`}
                  >
                    <span className="font-semibold">{meta.short}</span>
                    <span className="font-mono-num font-bold">
                      {Math.max(0, st.remaining).toFixed(1)}s
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Compact Diablo Crimson Life Orb + Icon Energy/Stats Plate */}
          <div className="flex items-end gap-1.5">
            <div
              className={`relative rounded-full border-2 border-[#b98942] bg-[#16080b] shadow-[0_0_20px_rgba(220,38,38,0.5),inset_0_0_14px_rgba(0,0,0,0.85)] overflow-hidden flex items-center justify-center shrink-0 ${
                isMobileUi ? 'w-[54px] h-[54px]' : 'w-[72px] h-[72px] sm:w-[82px] sm:h-[82px]'
              }`}
              title={`Vida: ${Math.ceil(player.hp)}/${player.maxHp}${player.shield > 0 ? ` · Escudo: +${Math.round(player.shield)}` : ''}`}
            >
              <div
                className="absolute inset-x-0 bottom-0 transition-[height] duration-150"
                style={{
                  height: `${hpPct}%`,
                  background:
                    'linear-gradient(180deg, #f87171 0%, #dc2626 32%, #991b1b 72%, #450a0a 100%)',
                }}
              />
              {player.shield > 0 && (
                <div
                  className="absolute inset-x-0 bottom-0 border-t-2 border-cyan-300/90 bg-cyan-400/20 pointer-events-none"
                  style={{ height: `${Math.min(100, shieldPct)}%` }}
                />
              )}
              <div
                className="absolute inset-1 rounded-full pointer-events-none"
                style={{
                  background:
                    'radial-gradient(circle at 32% 24%, rgba(255,255,255,0.32) 0%, rgba(255,255,255,0.05) 36%, rgba(0,0,0,0.45) 100%)',
                }}
              />
              <div className="relative z-10 text-center px-1 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                <div className="font-mono-num text-[11px] sm:text-xs font-bold text-white leading-tight">
                  {Math.ceil(player.hp)}
                </div>
                <div className="font-mono-num text-[9px] text-red-100/85 leading-tight">
                  /{player.maxHp}
                </div>
                {player.shield > 0 && (
                  <div className="font-mono-num text-[8.5px] font-semibold text-cyan-200 flex items-center justify-center gap-0.5">
                    <Shield className="w-2.5 h-2.5" />
                    {Math.round(player.shield)}
                  </div>
                )}
              </div>
            </div>

            <div
              className={`bg-[#0b111d]/88 border border-[#b98942]/65 rounded px-2 py-1 space-y-1 shadow ${
                isMobileUi ? 'hidden sm:block min-w-[96px]' : 'min-w-[116px]'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 text-[9.5px]">
                <span className="font-pixel text-amber-300 truncate max-w-[78px]">{player.name}</span>
                <span className="font-mono-num font-bold text-[#c9d1d9] shrink-0">
                  {player.level}
                </span>
              </div>
              <div>
                <div
                  className="flex items-center justify-between text-[9px] font-mono-num mb-0.5"
                  title="Energía"
                >
                  <Zap className="w-2.5 h-2.5 text-amber-400" />
                  <span className="text-amber-100">
                    {Math.floor(player.energy)}/{player.maxEnergy}
                  </span>
                </div>
                <div className="h-1.5 bg-[#12161f] border border-amber-500/45 rounded-sm overflow-hidden">
                  <div
                    className="h-full transition-[width] duration-100"
                    style={{
                      width: `${enPct}%`,
                      background: 'linear-gradient(90deg, #b45309 0%, #f59e0b 55%, #fde047 100%)',
                    }}
                  />
                </div>
              </div>
              <div className="flex items-center justify-between gap-1.5 text-[9.5px] font-mono-num">
                <span className="flex items-center gap-0.5 text-amber-300 font-semibold" title="Oro">
                  <Coins className="w-2.5 h-2.5" />
                  {player.gold}
                </span>
                <span className="flex items-center gap-0.5 text-cyan-300" title="Áureos de Éter">
                  <Sparkles className="w-2.5 h-2.5" />
                  {player.etherCoins}
                </span>
                <span className="flex items-center gap-0.5 text-[#8b949e]" title="Enemigos derrotados">
                  <Skull className="w-2.5 h-2.5" />
                  {player.kills}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* BOTTOM-CENTER: COMPACT ICON-FIRST ACTION BAR */}
        <div className="flex-1 max-w-[650px] flex flex-col gap-1 pointer-events-auto">
          <div className="bg-[#0b111d]/90 border border-[#b98942]/75 rounded-lg p-1 shadow-[0_4px_20px_rgba(0,0,0,0.85)] space-y-1">
            <div className="flex items-stretch gap-1">
              {/* 9 Unified Quickbar Slots [1]-[9] */}
              <div className="grid grid-cols-9 gap-0.5 sm:gap-1 flex-1">
                {Array.from({ length: 9 }).map((_, idx) => {
                  const entry = player.quickbar?.[idx] ?? null;
                  const allowPotionDrop = (e: React.DragEvent) => {
                    const drag = getActiveInventoryDrag();
                    if (drag?.source === 'grid' && drag.itemKind === 'potion' && drag.potionKind) {
                      e.preventDefault();
                    }
                  };
                  const handlePotionDrop = (e: React.DragEvent) => {
                    const payload = readInventoryDragData(e.dataTransfer);
                    setActiveInventoryDrag(null);
                    if (
                      payload?.source === 'grid' &&
                      payload.itemKind === 'potion' &&
                      payload.potionKind &&
                      onAssignQuickbarSlot
                    ) {
                      e.preventDefault();
                      onAssignQuickbarSlot(player.id, idx, {
                        kind: 'potion',
                        potionKind: payload.potionKind,
                      });
                    }
                  };

                  if (entry?.kind === 'skill') {
                    const sk = getSkillById(entry.skillId);
                    if (sk) {
                      const cd = player.skillCooldowns[sk.id] ?? 0;
                      const isChanneling = player.activeChannel?.skillId === sk.id;
                      const isSelected = player.pendingCast?.skillId === sk.id;
                      const isReady = isSelected && player.pendingCast?.phase === 'ready';
                      return (
                        <button
                          key={`qb_${idx}`}
                          type="button"
                          onMouseDown={stopMouse}
                          onDragOver={allowPotionDrop}
                          onDrop={handlePotionDrop}
                          onClick={() => onSelectSkill(player.id, sk.id)}
                          disabled={!isChanneling && cd > 0.05}
                          className={`relative h-10 px-1 rounded border flex flex-col items-center justify-center transition-colors cursor-pointer disabled:opacity-45 ${
                            isChanneling
                              ? 'bg-cyan-950/90 border-cyan-300 shadow-[0_0_10px_rgba(34,211,238,0.5)]'
                              : isReady
                              ? 'bg-amber-950/85 border-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.45)]'
                              : isSelected
                              ? 'bg-sky-950/85 border-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.4)]'
                              : 'bg-[#101622] border-[#30363d] hover:border-amber-400/80'
                          }`}
                          title={
                            isChanneling
                              ? `[${idx + 1}] Detener: ${sk.name}`
                              : `[${idx + 1}] ${sk.name} (${sk.manaCost} MP)`
                          }
                        >
                          <span className="absolute top-0.5 left-1 text-[8px] font-mono-num font-bold text-amber-300">
                            {idx + 1}
                          </span>
                          <span className="absolute top-0.5 right-1 text-[8px] font-mono-num text-sky-300">
                            {isChanneling
                              ? 'ON'
                              : cd > 0.05
                              ? `${cd.toFixed(0)}s`
                              : `${sk.manaCost}`}
                          </span>
                          <Sparkles
                            className="w-3.5 h-3.5 mt-1"
                            style={{ color: sk.effectProfile.color || '#38bdf8' }}
                          />
                          <span className="text-[8.5px] font-medium text-[#e6edf3] truncate w-full text-center leading-none mt-0.5">
                            {sk.name}
                          </span>
                        </button>
                      );
                    }
                  }

                  if (entry?.kind === 'potion') {
                    const vis = potionVisuals[entry.potionKind];
                    const meta = POTION_META[entry.potionKind];
                    const isCooling = player.potionCooldown > 0.05;
                    const disabled = vis.count <= 0 || isCooling;
                    return (
                      <button
                        key={`qb_${idx}`}
                        type="button"
                        onMouseDown={stopMouse}
                        onDragOver={allowPotionDrop}
                        onDrop={handlePotionDrop}
                        disabled={disabled}
                        onClick={() => onUsePotion(player.id, entry.potionKind)}
                        className={`relative h-10 px-1 rounded border flex flex-col items-center justify-center transition-colors cursor-pointer disabled:opacity-45 ${vis.glowClass} ${vis.borderHex}`}
                        title={`[${idx + 1}] ${meta.name} · ${meta.description}`}
                      >
                        <span className="absolute top-0.5 left-1 text-[8px] font-mono-num font-bold text-white">
                          {idx + 1}
                        </span>
                        <span className={`absolute bottom-0.5 right-1 text-[8.5px] font-mono-num font-bold ${vis.textClass}`}>
                          {isCooling ? `${player.potionCooldown.toFixed(0)}s` : `×${vis.count}`}
                        </span>
                        <FlaskConical className="w-4 h-4" style={{ color: vis.fillHex }} />
                      </button>
                    );
                  }

                  return (
                    <button
                      key={`qb_empty_${idx}`}
                      type="button"
                      onMouseDown={stopMouse}
                      onDragOver={allowPotionDrop}
                      onDrop={handlePotionDrop}
                      onClick={() => onOpenQuickbarMenu(idx)}
                      className="relative h-10 px-1 rounded border border-dashed border-[#30363d] hover:border-amber-400/80 bg-[#0b0f17] flex items-center justify-center cursor-pointer opacity-70 hover:opacity-100"
                      title={`Asignar ranura [${idx + 1}]`}
                    >
                      <span className="absolute top-0.5 left-1 text-[8px] font-mono-num font-bold text-[#8b949e]">
                        {idx + 1}
                      </span>
                      <Plus className="w-3 h-3 text-[#6e7681]" />
                    </button>
                  );
                })}
              </div>

              {/* Compact Icon-Only Basic Attack & Jump Indicators */}
              <div className="hidden sm:flex items-center gap-1 shrink-0">
                <div
                  className="relative w-10 h-10 rounded border border-[#30363d] bg-[#101622] flex flex-col items-center justify-center"
                  title={`${cls.basicAttack.name} (Clic Izq · ${cls.basicAttack.energyCost} Energía)`}
                >
                  <Sword className="w-3.5 h-3.5 text-amber-300" />
                  <span className="text-[8px] font-mono-num text-[#c9d1d9] mt-0.5">
                    {cls.basicAttack.energyCost}E
                  </span>
                </div>
                {player.equipment.shield && (
                  <div
                    className={`relative w-10 h-10 rounded border flex flex-col items-center justify-center transition-colors ${
                      player.isBlocking
                        ? 'border-sky-300 bg-sky-950/85 shadow-[0_0_10px_rgba(56,189,248,0.5)]'
                        : 'border-[#30363d] bg-[#101622]'
                    }`}
                    title={`Bloquear con Escudo (Mantén Clic Der. · ${player.equipment.shield.durability ?? 0}/${player.equipment.shield.maxDurability ?? 100})`}
                  >
                    <Shield className="w-3.5 h-3.5 text-sky-300" />
                    <span className="text-[8px] font-mono-num text-[#c9d1d9] mt-0.5">
                      {player.equipment.shield.durability ?? 0}
                    </span>
                  </div>
                )}
                <div
                  className="relative w-10 h-10 rounded border border-[#30363d] bg-[#101622] flex flex-col items-center justify-center"
                  title="Saltar (Barra Espaciadora)"
                >
                  <ArrowUp className="w-3.5 h-3.5 text-sky-300" />
                  <span className="text-[8px] font-mono-num text-[#c9d1d9] mt-0.5">
                    {player.jumpCooldown > 0.05 ? `${player.jumpCooldown.toFixed(1)}s` : 'Esp.'}
                  </span>
                </div>
              </div>

              {/* Icon-only Quickbar Assignment Trigger */}
              <button
                type="button"
                onMouseDown={stopMouse}
                onClick={() => onOpenQuickbarMenu(0)}
                className="w-9 h-10 rounded border border-amber-500/60 bg-[#101622] hover:bg-amber-950/60 hover:border-amber-300 text-amber-300 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                title="Configurar barra rápida [H]"
                aria-label="Configurar barra rápida"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>

            {/* Thin Diablo XP Bar */}
            <div
              className="h-1 bg-[#12161f] border border-purple-500/35 rounded-full overflow-hidden"
              title={`EXP ${player.xp.toLocaleString()} / ${player.xpToNext.toLocaleString()} (${Math.round(xpPct)}%)`}
            >
              <div
                className="h-full transition-[width] duration-150"
                style={{
                  width: `${xpPct}%`,
                  background: 'linear-gradient(90deg, #7e22ce 0%, #c084fc 100%)',
                }}
              />
            </div>
          </div>
        </div>

        {/* BOTTOM-RIGHT: Nearby NPC Prompt + Compact Sapphire Mana Orb */}
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          {nearbyNpc && (
            <button
              type="button"
              onMouseDown={stopMouse}
              onClick={() => onOpenNpc(nearbyNpc.id)}
              className="pointer-events-auto flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded border bg-[#090d14]/92 border-emerald-400 hover:bg-emerald-950/85 text-emerald-200 shadow cursor-pointer"
              title={`Hablar con ${nearbyNpc.name} [G]`}
            >
              <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
              <span className="max-w-[120px] truncate">[G] {nearbyNpc.name}</span>
            </button>
          )}

          <div
            className={`relative rounded-full border-2 border-[#b98942] bg-[#051020] shadow-[0_0_20px_rgba(34,211,238,0.42),inset_0_0_14px_rgba(0,0,0,0.85)] overflow-hidden flex items-center justify-center shrink-0 ${
              isMobileUi ? 'w-[54px] h-[54px]' : 'w-[72px] h-[72px] sm:w-[82px] sm:h-[82px]'
            }`}
            title={`Maná: ${Math.floor(player.mp)}/${player.maxMp}`}
          >
            <div
              className="absolute inset-x-0 bottom-0 transition-[height] duration-150"
              style={{
                height: `${mpPct}%`,
                background:
                  'linear-gradient(180deg, #67e8f9 0%, #2563eb 38%, #1d4ed8 72%, #0f172a 100%)',
              }}
            />
            <div
              className="absolute inset-1 rounded-full pointer-events-none"
              style={{
                background:
                  'radial-gradient(circle at 32% 24%, rgba(255,255,255,0.32) 0%, rgba(255,255,255,0.05) 36%, rgba(0,0,0,0.45) 100%)',
              }}
            />
            <div className="relative z-10 text-center px-1 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
              <div className="font-mono-num text-[11px] sm:text-xs font-bold text-white leading-tight">
                {Math.floor(player.mp)}
              </div>
              <div className="font-mono-num text-[9px] text-sky-100/85 leading-tight">
                /{player.maxMp}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

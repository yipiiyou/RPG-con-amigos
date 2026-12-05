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
  HeadphoneOff,
  Headphones,
  HelpCircle,
  LogOut,
  Maximize2,
  Menu,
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
  SlidersHorizontal,
  Sparkles,
  Sword,
  User,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { type RefObject, useEffect, useRef, useState } from 'react';
import type { CameraViewMode, CrosshairTargetInfo } from '../game/threeRenderer.ts';
import { WORD_DECAY_MS, type VoiceStatusState } from '../game/voiceCaster.ts';
import type { VoiceChatUiState } from '../game/voiceChatRtc.ts';
import { POTION_META } from '../shared/classes.ts';
import type { RecommendedDestination } from '../shared/progression.ts';
import { getIncantationForMastery, getSkillById } from '../shared/skills.ts';
import type {
  DeathBag,
  DungeonInstance,
  GameMode,
  NpcDefinition,
  PlayerEntity,
  PotionKind,
  SafeCityInfo,
  StatusEffectId,
} from '../shared/types.ts';
import { SAFE_CITIES, TILE_SIZE } from '../shared/worldMap.ts';
import type { ActiveDrawerTab } from './DiabloHudOverlay.tsx';

const STATUS_SHORT_LABEL: Record<StatusEffectId, { label: string; cls: string }> = {
  burn: { label: 'Quem.', cls: 'border-orange-400/70 text-orange-200 bg-orange-950/85' },
  poison: { label: 'Ven.', cls: 'border-lime-400/70 text-lime-200 bg-lime-950/85' },
  chill: { label: 'Frío', cls: 'border-cyan-400/70 text-cyan-200 bg-cyan-950/85' },
  stun: { label: 'Aturd.', cls: 'border-yellow-400/70 text-yellow-200 bg-yellow-950/85' },
  shield: { label: 'Esc.', cls: 'border-sky-400/70 text-sky-200 bg-sky-950/85' },
  haste: { label: 'Prisa', cls: 'border-amber-400/70 text-amber-200 bg-amber-950/85' },
  regen: { label: 'Regen', cls: 'border-emerald-400/70 text-emerald-200 bg-emerald-950/85' },
  fortify: { label: 'Fort.', cls: 'border-indigo-400/70 text-indigo-200 bg-indigo-950/85' },
  taunt: { label: 'Prov.', cls: 'border-rose-400/70 text-rose-200 bg-rose-950/85' },
  vulnerable: { label: 'Vuln.', cls: 'border-amber-400/70 text-amber-200 bg-amber-950/85' },
};

const POTION_STYLE: Record<PotionKind, { hex: string; border: string; bg: string }> = {
  hp: { hex: '#f87171', border: 'border-red-500/80', bg: 'bg-red-950/75' },
  mp: { hex: '#38bdf8', border: 'border-sky-500/80', bg: 'bg-sky-950/75' },
  energy: { hex: '#fbbf24', border: 'border-amber-500/80', bg: 'bg-amber-950/75' },
  escape: { hex: '#c084fc', border: 'border-purple-500/80', bg: 'bg-purple-950/75' },
};

interface MobileHudOverlayProps {
  mode: GameMode;
  player: PlayerEntity;
  totalOnlinePlayers: number;
  activeRoomCode: string | null;
  copiedCode: boolean;
  onCopyCode: () => void;
  currentZone: { name: string; levelRange: string } | null;
  activeDungeon: DungeonInstance | null;
  safeCityHere: SafeCityInfo | null;
  myDeathBags: DeathBag[];
  crosshairTarget: CrosshairTargetInfo | null;
  nearbyNpc: NpcDefinition | null;
  voiceState: VoiceStatusState;
  voiceChat: VoiceChatUiState;
  flashlightOn: boolean;
  viewMode: CameraViewMode;
  audioEnabled: boolean;
  isFullscreen: boolean;
  showFps: boolean;
  fpsDisplay: number;
  recommendedDest: RecommendedDestination | null;
  cameraYaw: number;
  regionAlert: { kind: 'warning' | 'unlock'; text: string } | null;
  saveToast: string | null;
  controlsHidden: boolean;
  minimapCanvasRef: RefObject<HTMLCanvasElement | null>;
  minimapW: number;
  minimapH: number;
  onJoystickMove: (right: number, back: number) => void;
  onCameraRotate: (dYaw: number, dPitch: number) => void;
  onBasicChange: (down: boolean) => void;
  onBlockChange: (down: boolean) => void;
  onJumpChange: (down: boolean) => void;
  onInteractChange: (down: boolean) => void;
  onSelectSkill: (playerId: string, skillId: string) => void;
  onCancelCast: (playerId: string) => void;
  onStopChannel: (playerId: string) => void;
  onUsePotion: (playerId: string, kind: PotionKind) => void;
  onOpenQuickbarMenu: (slotIndex: number) => void;
  onToggleSpellVoice: () => void;
  onOpenVoiceTest: () => void;
  onToggleRtcMute: () => void;
  onToggleRtcDeafen: () => void;
  onEnableRtcMic: () => void;
  onChangePeerVolume: (playerId: string, volume: number) => void;
  onToggleDrawer: (tab: Exclude<ActiveDrawerTab, null>) => void;
  onOpenWorldMap: () => void;
  onOpenOptions: () => void;
  onOpenSaveMenu: () => void;
  onOpenTutorial: () => void;
  onOpenNpc: (npcId: string) => void;
  onRest: (playerId: string) => void;
  onToggleFlashlight: () => void;
  onToggleViewMode: () => void;
  onToggleAudio: () => void;
  onToggleFullscreen: () => void;
  onResetWorld: () => void;
  onLeaveGame: () => void;
}

export function MobileHudOverlay({
  mode,
  player,
  totalOnlinePlayers,
  activeRoomCode,
  copiedCode,
  onCopyCode,
  currentZone,
  activeDungeon,
  safeCityHere,
  myDeathBags,
  crosshairTarget,
  nearbyNpc,
  voiceState,
  voiceChat,
  flashlightOn,
  viewMode,
  audioEnabled,
  isFullscreen,
  showFps,
  fpsDisplay,
  recommendedDest,
  cameraYaw,
  regionAlert,
  saveToast,
  controlsHidden,
  minimapCanvasRef,
  minimapW,
  minimapH,
  onJoystickMove,
  onCameraRotate,
  onBasicChange,
  onBlockChange,
  onJumpChange,
  onInteractChange,
  onSelectSkill,
  onCancelCast,
  onStopChannel,
  onUsePotion,
  onOpenQuickbarMenu,
  onToggleSpellVoice,
  onOpenVoiceTest,
  onToggleRtcMute,
  onToggleRtcDeafen,
  onEnableRtcMic,
  onChangePeerVolume,
  onToggleDrawer,
  onOpenWorldMap,
  onOpenOptions,
  onOpenSaveMenu,
  onOpenTutorial,
  onOpenNpc,
  onRest,
  onToggleFlashlight,
  onToggleViewMode,
  onToggleAudio,
  onToggleFullscreen,
  onResetWorld,
  onLeaveGame,
}: MobileHudOverlayProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [voiceSheetOpen, setVoiceSheetOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'reset' | 'leave' | null>(null);

  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyPointerIdRef = useRef<number | null>(null);
  const lookPointerRef = useRef<{ id: number; lastX: number; lastY: number } | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const MAX_JOY_RADIUS = 44;

  const hpPct = Math.max(0, Math.min(100, (player.hp / Math.max(1, player.maxHp)) * 100));
  const mpPct = Math.max(0, Math.min(100, (player.mp / Math.max(1, player.maxMp)) * 100));
  const enPct = Math.max(0, Math.min(100, (player.energy / Math.max(1, player.maxEnergy)) * 100));
  const xpPct = Math.max(0, Math.min(100, (player.xp / Math.max(1, player.xpToNext)) * 100));
  const shieldPct = Math.max(0, Math.min(100, (player.shield / Math.max(1, player.maxHp)) * 100));

  const lastSafeCity =
    SAFE_CITIES.find((c) => c.id === player.lastSafeCityId) ?? SAFE_CITIES[0];
  const hasShield = Boolean(player.equipment.shield);
  const canRestAtInn = Boolean(safeCityHere && nearbyNpc?.canRest);
  const readyQuestsCount = player.activeQuests.filter((q) => q.completed).length;
  const hasMenuAlert = player.statPoints > 0 || readyQuestsCount > 0;

  const updateJoystickFromClient = (clientX: number, clientY: number) => {
    const el = joyBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(MAX_JOY_RADIUS, dist);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0.5 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0.5 ? Math.sin(angle) * clamped : 0;
    setKnobOffset({ x: kx, y: ky });
    const norm = clamped / MAX_JOY_RADIUS;
    if (norm < 0.08) {
      onJoystickMove(0, 0);
    } else {
      onJoystickMove(kx / MAX_JOY_RADIUS, ky / MAX_JOY_RADIUS);
    }
  };

  const resetJoystick = () => {
    joyPointerIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onJoystickMove(0, 0);
  };

  const getPotionCount = (kind: PotionKind) =>
    kind === 'hp'
      ? player.hpPotions
      : kind === 'mp'
      ? player.mpPotions
      : kind === 'energy'
      ? player.energyPotions
      : player.escapeScrolls;

  const closeOverlaysAndRun = (fn: () => void) => {
    setMenuOpen(false);
    setVoiceSheetOpen(false);
    setConfirmAction(null);
    fn();
  };

  const showTouchLayer = !controlsHidden && !menuOpen && !voiceSheetOpen;
  const showContextInteract = Boolean(
    !nearbyNpc &&
      crosshairTarget &&
      (crosshairTarget.kind === 'death_bag' ||
        crosshairTarget.kind === 'ground_loot' ||
        crosshairTarget.kind === 'herb')
  );

  useEffect(() => {
    if (!showTouchLayer) {
      joyPointerIdRef.current = null;
      lookPointerRef.current = null;
      setKnobOffset({ x: 0, y: 0 });
      onJoystickMove(0, 0);
      onBasicChange(false);
      onBlockChange(false);
      onJumpChange(false);
      onInteractChange(false);
    }
  }, [showTouchLayer, onJoystickMove, onBasicChange, onBlockChange, onJumpChange, onInteractChange]);

  useEffect(() => {
    if (!showContextInteract) {
      onInteractChange(false);
    }
  }, [showContextInteract, onInteractChange]);

  useEffect(() => {
    return () => {
      onJoystickMove(0, 0);
      onBasicChange(false);
      onBlockChange(false);
      onJumpChange(false);
      onInteractChange(false);
    };
  }, [onJoystickMove, onBasicChange, onBlockChange, onJumpChange, onInteractChange]);

  return (
    <>
      {/* 1. Fullscreen Free-Area Touch Look Pad (active only during free gameplay) */}
      {showTouchLayer && (
        <div
          className="fixed inset-0 z-10 touch-none"
          onPointerDown={(e) => {
            if (lookPointerRef.current !== null) return;
            lookPointerRef.current = {
              id: e.pointerId,
              lastX: e.clientX,
              lastY: e.clientY,
            };
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
          }}
          onPointerMove={(e) => {
            const active = lookPointerRef.current;
            if (!active || active.id !== e.pointerId) return;
            const dx = e.clientX - active.lastX;
            const dy = e.clientY - active.lastY;
            active.lastX = e.clientX;
            active.lastY = e.clientY;
            onCameraRotate(-dx * 0.0078, -dy * 0.006);
          }}
          onPointerUp={(e) => {
            if (lookPointerRef.current?.id === e.pointerId) {
              lookPointerRef.current = null;
            }
          }}
          onPointerCancel={(e) => {
            if (lookPointerRef.current?.id === e.pointerId) {
              lookPointerRef.current = null;
            }
          }}
        />
      )}

      {/* 2. Mobile Top HUD Bar (Compact Status Card + Alerts + Minimap & Touch Menu Triggers) */}
      <div
        className="fixed inset-x-0 top-0 z-20 pointer-events-none flex items-start justify-between gap-1.5 sm:gap-2"
        style={{
          paddingTop: 'max(0.375rem, env(safe-area-inset-top))',
          paddingLeft: 'max(0.375rem, env(safe-area-inset-left))',
          paddingRight: 'max(0.375rem, env(safe-area-inset-right))',
        }}
      >
        {/* Top-Left: Hero Vitals & Active Zone Card */}
        <div className="flex flex-col gap-1 flex-1 min-w-0 max-w-[164px] sm:max-w-[240px]">
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => closeOverlaysAndRun(() => onToggleDrawer('hero'))}
            className="pointer-events-auto text-left bg-[#090d14]/92 border border-[#b98942]/55 rounded-xl px-2.5 py-1.5 shadow-lg active:scale-[0.98] transition-transform"
            aria-label="Abrir atributos del héroe"
          >
            <div className="flex items-center justify-between gap-2 text-[11px] leading-tight">
              <span className="font-semibold text-amber-300 truncate">{player.name}</span>
              <span className="font-mono-num tabular-nums font-bold text-[#e6edf3] shrink-0">
                Nv.{player.level}
                {player.statPoints > 0 ? ` (+${player.statPoints})` : ''}
              </span>
            </div>

            <div className="text-[10px] text-[#9fb0c7] truncate leading-tight mt-0.5">
              {activeDungeon
                ? `${activeDungeon.name} · P${activeDungeon.floor}/${activeDungeon.maxFloors}`
                : safeCityHere
                ? safeCityHere.name
                : currentZone
                ? currentZone.name
                : 'Aldea del Alba'}
            </div>

            {/* HP / Shield, MP, Energy Bars */}
            <div className="mt-1.5 space-y-1">
              <div className="relative h-2 bg-[#161b22] rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-red-700 to-red-400 transition-[width] duration-150"
                  style={{ width: `${hpPct}%` }}
                />
                {player.shield > 0 && (
                  <div
                    className="absolute inset-y-0 left-0 bg-cyan-400/55 border-r border-cyan-200"
                    style={{ width: `${Math.min(100, shieldPct)}%` }}
                  />
                )}
              </div>

              <div className="grid grid-cols-2 gap-1">
                <div className="h-1.5 bg-[#161b22] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-blue-600 to-cyan-400 transition-[width] duration-150"
                    style={{ width: `${mpPct}%` }}
                  />
                </div>
                <div className="h-1.5 bg-[#161b22] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-600 to-yellow-400 transition-[width] duration-150"
                    style={{ width: `${enPct}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-[9.5px] font-mono-num tabular-nums text-[#c9d1d9] leading-none pt-0.5">
                <span className="text-red-200">
                  {Math.ceil(player.hp)}/{player.maxHp}
                </span>
                <span className="text-sky-200">{Math.floor(player.mp)} MP</span>
                <span className="text-amber-300 flex items-center gap-0.5">
                  <Coins className="w-2.5 h-2.5" />
                  {player.gold}
                </span>
              </div>

              <div className="h-0.5 bg-[#161b22] rounded-full overflow-hidden">
                <div
                  className="h-full bg-purple-400 transition-[width] duration-150"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
            </div>
          </button>

          {/* Compact Status Effects */}
          {player.statuses.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {player.statuses.slice(0, 4).map((st, idx) => {
                const meta = STATUS_SHORT_LABEL[st.id] ?? {
                  label: st.id,
                  cls: 'border-[#30363d] text-[#e6edf3] bg-[#090d14]/85',
                };
                return (
                  <span
                    key={`${st.id}_${idx}`}
                    className={`px-1.5 py-0.5 rounded border text-[9px] font-mono-num tabular-nums font-semibold ${meta.cls}`}
                  >
                    {meta.label} {Math.max(0, st.remaining).toFixed(0)}s
                  </span>
                );
              })}
            </div>
          )}

          {/* Broken Weapon / Death Bag / Voice Error */}
          {player.equipment.weapon && (player.equipment.weapon.durability ?? 1) <= 0 && (
            <div className="px-2 py-1 rounded-lg bg-red-950/90 border border-red-400/80 text-[10px] font-semibold text-red-100 flex items-center gap-1">
              <Sword className="w-3 h-3 text-red-300 shrink-0" />
              <span className="truncate">Arma rota (-75% daño)</span>
            </div>
          )}

          {myDeathBags.length > 0 && (() => {
            const bag = myDeathBags[0];
            const dx = bag.x - player.x;
            const dy = bag.y - player.y;
            const distTiles = Math.round(Math.hypot(dx, dy) / TILE_SIZE);
            const angleDeg = (Math.atan2(dx, -dy) * 180) / Math.PI;
            const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
            const dirLabel = dirs[((Math.round(angleDeg / 45) % 8) + 8) % 8];
            return (
              <div className="px-2 py-0.5 rounded-lg bg-[#090d14]/88 border border-amber-400/75 text-[10px] font-mono-num tabular-nums text-amber-200 flex items-center gap-1 w-fit">
                <Backpack className="w-3 h-3 text-amber-300 shrink-0" />
                <span>
                  Mochila: {distTiles}m {dirLabel}
                </span>
              </div>
            );
          })()}

          {voiceState.error && !player.pendingCast && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => closeOverlaysAndRun(onOpenVoiceTest)}
              className="pointer-events-auto px-2 py-1 rounded-lg bg-red-950/90 border border-red-400/80 text-[10px] text-red-200 flex items-center gap-1 text-left"
            >
              <MicOff className="w-3 h-3 shrink-0" />
              <span className="truncate">{voiceState.error}</span>
            </button>
          )}
        </div>

        {/* Top-Right: Direct Touch Menu Triggers + Minimap */}
        <div className="flex items-start gap-1 sm:gap-1.5 shrink-0">
          <div className="flex flex-col items-end gap-1 sm:gap-1.5">
            <div className="flex items-center gap-1 sm:gap-1.5">
              {mode === 'online' && voiceChat.active && (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => {
                    setMenuOpen(false);
                    setVoiceSheetOpen((v) => !v);
                  }}
                  className={`pointer-events-auto min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] px-1.5 sm:px-2 rounded-xl border flex items-center justify-center gap-1 shadow-lg active:scale-95 transition-transform ${
                    voiceChat.muted
                      ? 'bg-red-950/90 border-red-400/80 text-red-200'
                      : 'bg-[#090d14]/92 border-emerald-400/75 text-emerald-300'
                  }`}
                  aria-label="Chat de voz de grupo"
                >
                  {voiceChat.muted ? (
                    <MicOff className="w-4 h-4" />
                  ) : (
                    <Headphones className="w-4 h-4" />
                  )}
                  <span className="text-[10px] font-mono-num tabular-nums font-bold">
                    {voiceChat.peers.length}
                  </span>
                </button>
              )}

              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => closeOverlaysAndRun(() => onToggleDrawer('inventory'))}
                className="pointer-events-auto relative min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] rounded-xl bg-[#090d14]/92 border border-[#b98942]/65 text-emerald-300 flex items-center justify-center shadow-lg active:scale-95 transition-transform"
                aria-label="Abrir Inventario"
              >
                <Backpack className="w-4 h-4 sm:w-5 sm:h-5" />
                {player.inventory.length > 0 && (
                  <span className="absolute top-0.5 right-0.5 px-1 rounded-full bg-[#161b22] border border-[#30363d] text-[8.5px] font-mono-num tabular-nums text-[#e6edf3] leading-tight">
                    {player.inventory.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  setVoiceSheetOpen(false);
                  setConfirmAction(null);
                  setMenuOpen((v) => !v);
                }}
                className={`pointer-events-auto relative min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] rounded-xl bg-[#090d14]/92 border flex items-center justify-center shadow-lg active:scale-95 transition-transform ${
                  hasMenuAlert && !menuOpen
                    ? 'border-emerald-400/85 text-emerald-300'
                    : 'border-[#b98942]/65 text-amber-300'
                }`}
                aria-label="Abrir Menú del Juego"
              >
                {menuOpen ? <X className="w-4 h-4 sm:w-5 sm:h-5" /> : <Menu className="w-4 h-4 sm:w-5 sm:h-5" />}
              </button>
            </div>

            {/* Compact Compass Objective Pill */}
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
              return (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => closeOverlaysAndRun(onOpenWorldMap)}
                  className="pointer-events-auto max-w-[170px] px-2 py-1 rounded-lg bg-[#090d14]/92 border border-sky-400/60 text-[10px] text-sky-100 flex items-center gap-1.5 shadow active:scale-95"
                >
                  <ArrowUp
                    className="w-3 h-3 text-amber-300 shrink-0"
                    style={{ transform: `rotate(${relAngleDeg}deg)` }}
                  />
                  <span className="truncate font-medium">{recommendedDest.title}</span>
                  <span className="font-mono-num tabular-nums text-sky-300 shrink-0">
                    {distMeters}m
                  </span>
                </button>
              );
            })()}
          </div>

          {/* Tappable Compact Minimap */}
          <div className="flex flex-col items-end gap-1 shrink-0">
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => closeOverlaysAndRun(onOpenWorldMap)}
              className="pointer-events-auto bg-[#090d14]/88 border border-[#b98942]/70 rounded-xl p-0.5 shadow-lg active:scale-95 transition-transform"
              aria-label="Abrir Mapa del Mundo"
            >
              <canvas
                ref={minimapCanvasRef}
                width={minimapW}
                height={minimapH}
                className="block pixelated rounded-lg w-[62px] h-[62px] sm:w-[88px] sm:h-[88px]"
              />
            </button>
            {showFps && (
              <span
                className={`px-1.5 py-0.5 rounded bg-[#090d14]/88 border border-[#30363d] font-mono-num tabular-nums text-[9.5px] font-semibold ${
                  fpsDisplay >= 50
                    ? 'text-emerald-300'
                    : fpsDisplay >= 30
                    ? 'text-amber-300'
                    : 'text-red-300'
                }`}
              >
                {fpsDisplay} FPS
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 3. Transient Centered Banners (Region Alert, Save Toast, Active Spell Recitation) */}
      <div className="fixed inset-x-0 top-[96px] z-[25] pointer-events-none flex flex-col items-center gap-1.5 px-3">
        {regionAlert && (
          <div
            className={`px-3 py-1.5 rounded-xl border text-[11px] font-semibold flex items-center gap-2 shadow-xl max-w-sm text-center ${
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
          <div className="px-3 py-1 rounded-xl bg-emerald-950/92 border border-emerald-400/75 text-[11px] font-semibold text-emerald-100 flex items-center gap-1.5 shadow">
            <Save className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
            <span>{saveToast}</span>
          </div>
        )}

        {player.activeChannel && (() => {
          const chSkill = getSkillById(player.activeChannel.skillId);
          return (
            <div className="pointer-events-auto w-full max-w-xs bg-[#090d14]/95 border border-cyan-400 rounded-xl px-3 py-1.5 shadow-lg flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-cyan-200 truncate">
                {chSkill?.name ?? player.activeChannel.skillId}
              </span>
              <span className="text-[10.5px] font-mono-num tabular-nums text-sky-200 shrink-0">
                -{player.activeChannel.manaPerSec}/s
              </span>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => onStopChannel(player.id)}
                className="min-h-[36px] px-2.5 text-xs font-semibold rounded-lg bg-cyan-950 border border-cyan-400 text-cyan-100 shrink-0"
              >
                Detener
              </button>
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
            const decayPct =
              matched > 0 && prog
                ? Math.max(0, Math.min(100, (prog.decayRemainingMs / WORD_DECAY_MS) * 100))
                : 0;

            return (
              <div className="pointer-events-auto w-full max-w-sm bg-[#090d14]/95 border border-[#b98942]/80 rounded-xl px-3 py-2 shadow-xl space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-semibold text-sky-300 truncate">{sk.name}</span>
                    <span className="text-[11px] font-mono-num tabular-nums font-bold text-emerald-300 shrink-0">
                      {matched}/{words.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => onCancelCast(player.id)}
                    className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-[#161b22] border border-[#30363d] text-[#e6edf3]"
                  >
                    Cancelar
                  </button>
                </div>
                <div className="text-xs leading-snug flex flex-wrap gap-x-1 gap-y-0.5">
                  {words.map((w, i) => (
                    <span
                      key={i}
                      className={`px-1 rounded border-b ${
                        i < matched
                          ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400'
                          : i === matched
                          ? 'bg-sky-500/20 text-sky-200 border-sky-400'
                          : 'text-[#9aa5b1] border-transparent'
                      }`}
                    >
                      {w}
                    </span>
                  ))}
                </div>
                <div className="h-1 bg-[#161b22] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-sky-400 transition-[width] duration-100"
                    style={{ width: `${decayPct}%` }}
                  />
                </div>
              </div>
            );
          }

          const isUnlimited = pCast.maxReadyTime <= 0;
          const rem = isUnlimited ? 0 : Math.max(0, pCast.maxReadyTime - pCast.elapsed);
          const pct = isUnlimited
            ? 100
            : Math.max(0, Math.min(100, (rem / pCast.maxReadyTime) * 100));

          return (
            <div className="pointer-events-auto w-full max-w-xs bg-[#090d14]/95 border border-[#b98942] rounded-xl px-3 py-2 shadow-xl space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-amber-300 truncate">«{sk.name}»</span>
                <span className="font-mono-num tabular-nums font-bold text-sky-300 shrink-0">
                  {isUnlimited ? 'LISTO' : `${rem.toFixed(1)}s`}
                </span>
              </div>
              <div className="h-1.5 bg-[#161b22] rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-[width] duration-75"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })()}
      </div>

      {/* 4. Center Crosshair & Target Readout */}
      {player.respawnTimer <= 0 && !menuOpen && (
        <div className="fixed inset-0 z-15 pointer-events-none flex items-center justify-center">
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
              <div className="mt-2 px-2.5 py-1 rounded-lg bg-[#090d14]/88 border border-white/15 text-center min-w-[110px] max-w-[220px]">
                <div
                  className={`text-[10.5px] font-semibold truncate ${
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
                  {crosshairTarget.label}
                </div>
                {crosshairTarget.kind === 'enemy' &&
                  crosshairTarget.hp !== undefined &&
                  crosshairTarget.maxHp !== undefined && (
                    <div className="mt-0.5 h-1 w-full bg-[#161b22] rounded-full overflow-hidden">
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

      {/* Death / Respawn Overlay */}
      {player.respawnTimer > 0 && (
        <div className="fixed inset-0 z-30 bg-red-950/65 flex flex-col items-center justify-center p-4 text-center pointer-events-none">
          <div className="bg-[#090d14]/95 border border-red-500/80 rounded-2xl px-5 py-4 max-w-xs space-y-1.5 shadow-2xl">
            <div className="font-pixel text-base text-red-400">HAS CAÍDO</div>
            <p className="text-xs text-[#e6edf3]">
              Tu mochila ha quedado en el lugar de tu muerte.
            </p>
            <div className="text-sm font-mono-num tabular-nums font-bold text-amber-300">
              {lastSafeCity.name} · {player.respawnTimer.toFixed(1)}s
            </div>
          </div>
        </div>
      )}

      {/* 5. Thumb Zone Controls (Virtual 360 Joystick + Action Arc + Scrollable Quickbar) */}
      {showTouchLayer && (
        <>
          {/* Left 360 Virtual Movement Joystick */}
          <div
            className="fixed z-[25] pointer-events-auto touch-none select-none flex flex-col items-start gap-2"
            style={{
              left: 'max(0.75rem, env(safe-area-inset-left))',
              bottom: 'calc(4.375rem + env(safe-area-inset-bottom))',
            }}
          >
            {canRestAtInn && safeCityHere && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => onRest(player.id)}
                className="min-h-[44px] px-3 rounded-xl bg-emerald-700/92 border border-emerald-300 text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg active:scale-95"
              >
                <BedDouble className="w-4 h-4 shrink-0" />
                <span>Descansar</span>
              </button>
            )}

            <div
              ref={joyBaseRef}
              onPointerDown={(e) => {
                e.stopPropagation();
                joyPointerIdRef.current = e.pointerId;
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
                updateJoystickFromClient(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (joyPointerIdRef.current !== e.pointerId) return;
                e.stopPropagation();
                updateJoystickFromClient(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                if (joyPointerIdRef.current !== e.pointerId) return;
                e.stopPropagation();
                resetJoystick();
              }}
              onPointerCancel={(e) => {
                if (joyPointerIdRef.current !== e.pointerId) return;
                e.stopPropagation();
                resetJoystick();
              }}
              className="relative w-28 h-28 rounded-full bg-[#090d14]/78 border-2 border-[#b98942]/70 shadow-[0_0_20px_rgba(0,0,0,0.65)] flex items-center justify-center touch-none"
              aria-label="Joystick de movimiento"
            >
              <div className="w-12 h-12 rounded-full border border-[#b98942]/30 pointer-events-none" />
              <div
                className="absolute w-12 h-12 rounded-full bg-amber-500/85 border-2 border-amber-200 shadow-lg pointer-events-none"
                style={{
                  transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
                }}
              />
            </div>
          </div>

          {/* Right Ergonomic Thumb Combat Arc */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            className="fixed z-[25] pointer-events-auto flex flex-col items-end gap-2 touch-none select-none"
            style={{
              right: 'max(0.75rem, env(safe-area-inset-right))',
              bottom: 'calc(4.375rem + env(safe-area-inset-bottom))',
            }}
          >
            {/* Contextual Interact / Talk CTA */}
            {nearbyNpc ? (
              <button
                type="button"
                onClick={() => onOpenNpc(nearbyNpc.id)}
                className="min-h-[44px] px-3 rounded-xl border bg-emerald-700/92 border-emerald-300 text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg active:scale-95"
              >
                <MessageSquare className="w-4 h-4 shrink-0" />
                <span className="max-w-[120px] truncate">{nearbyNpc.name}</span>
              </button>
            ) : showContextInteract ? (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onInteractChange(true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  onInteractChange(false);
                }}
                onPointerCancel={() => onInteractChange(false)}
                className="min-h-[44px] px-3 rounded-xl border bg-sky-700/92 border-sky-300 text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg active:scale-95"
              >
                <span>Interactuar</span>
              </button>
            ) : null}

            <div className="flex items-end gap-2">
              <div className="flex flex-col items-end gap-2">
                {/* Spell Voice Mic Trigger */}
                <button
                  type="button"
                  onClick={onToggleSpellVoice}
                  className={`w-12 h-12 rounded-full border-2 flex items-center justify-center shadow-lg active:scale-95 ${
                    voiceState.listening || player.pendingCast
                      ? 'bg-emerald-700/92 border-emerald-300 text-white'
                      : 'bg-[#090d14]/92 border-sky-400/80 text-sky-200'
                  }`}
                  aria-label="Voz de conjuros"
                >
                  {voiceState.listening ? (
                    <Mic className="w-5 h-5" />
                  ) : (
                    <MicOff className="w-5 h-5" />
                  )}
                </button>

                {/* Hold Shield Button */}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // ignore
                    }
                    onBlockChange(true);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    onBlockChange(false);
                  }}
                  onPointerCancel={() => onBlockChange(false)}
                  className={`w-12 h-12 rounded-full border-2 flex flex-col items-center justify-center shadow-lg active:scale-95 touch-none ${
                    player.isBlocking
                      ? 'bg-sky-600/92 border-cyan-200 text-white'
                      : hasShield
                      ? 'bg-[#090d14]/92 border-sky-400/85 text-sky-200'
                      : 'bg-[#090d14]/70 border-[#30363d] text-[#8b949e]'
                  }`}
                  aria-label="Bloquear con escudo"
                >
                  <Shield className="w-4 h-4" />
                  <span className="text-[8.5px] font-bold leading-none mt-0.5">
                    {hasShield ? `${player.equipment.shield?.durability ?? 0}` : 'ESC'}
                  </span>
                </button>
              </div>

              <div className="flex flex-col items-center gap-2">
                {/* Jump Button */}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // ignore
                    }
                    onJumpChange(true);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    onJumpChange(false);
                  }}
                  onPointerCancel={() => onJumpChange(false)}
                  className="w-12 h-12 rounded-full bg-[#090d14]/92 border-2 border-sky-400/80 text-sky-200 flex items-center justify-center shadow-lg active:scale-95 touch-none"
                  aria-label="Saltar"
                >
                  <ArrowUp className="w-5 h-5" />
                </button>

                {/* Primary Attack Button */}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // ignore
                    }
                    onBasicChange(true);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    onBasicChange(false);
                  }}
                  onPointerCancel={() => onBasicChange(false)}
                  className="w-[68px] h-[68px] rounded-full bg-amber-600/92 active:bg-amber-500 border-2 border-amber-200 text-white flex flex-col items-center justify-center shadow-[0_0_20px_rgba(245,158,11,0.45)] active:scale-95 touch-none"
                  aria-label="Ataque básico"
                >
                  <Sword className="w-6 h-6" />
                  <span className="text-[9px] font-bold leading-none mt-0.5">Atacar</span>
                </button>
              </div>
            </div>
          </div>

          {/* Bottom-Center Scrollable Quickbar Strip (44x44px minimum touch hitboxes) */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            className="fixed inset-x-2 z-[25] pointer-events-auto flex justify-center"
            style={{
              bottom: 'max(0.5rem, env(safe-area-inset-bottom))',
            }}
          >
            <div className="max-w-full bg-[#090d14]/94 border border-[#b98942]/65 rounded-2xl p-1 flex items-center gap-1.5 overflow-x-auto shadow-xl">
              {Array.from({ length: 9 }).map((_, idx) => {
                const entry = player.quickbar?.[idx] ?? null;

                if (entry?.kind === 'skill') {
                  const sk = getSkillById(entry.skillId);
                  if (sk) {
                    const cd = player.skillCooldowns[sk.id] ?? 0;
                    const isChanneling = player.activeChannel?.skillId === sk.id;
                    const isSelected = player.pendingCast?.skillId === sk.id;
                    return (
                      <button
                        key={`mqb_${idx}`}
                        type="button"
                        onClick={() => onSelectSkill(player.id, sk.id)}
                        disabled={!isChanneling && cd > 0.05}
                        className={`relative w-11 h-11 rounded-xl border flex flex-col items-center justify-center shrink-0 active:scale-95 disabled:opacity-45 ${
                          isChanneling
                            ? 'bg-cyan-950/90 border-cyan-300'
                            : isSelected
                            ? 'bg-amber-950/90 border-amber-300'
                            : 'bg-[#101622] border-[#30363d]'
                        }`}
                        aria-label={sk.name}
                      >
                        <Sparkles
                          className="w-4 h-4"
                          style={{ color: sk.effectProfile.color || '#38bdf8' }}
                        />
                        <span className="text-[8.5px] font-medium text-[#e6edf3] truncate w-full px-0.5 text-center leading-tight mt-0.5">
                          {sk.name}
                        </span>
                      </button>
                    );
                  }
                }

                if (entry?.kind === 'potion') {
                  const st = POTION_STYLE[entry.potionKind];
                  const count = getPotionCount(entry.potionKind);
                  const isCooling = player.potionCooldown > 0.05;
                  return (
                    <button
                      key={`mqb_${idx}`}
                      type="button"
                      disabled={count <= 0 || isCooling}
                      onClick={() => onUsePotion(player.id, entry.potionKind)}
                      className={`relative w-11 h-11 rounded-xl border flex flex-col items-center justify-center shrink-0 active:scale-95 disabled:opacity-45 ${st.bg} ${st.border}`}
                      aria-label={POTION_META[entry.potionKind].name}
                    >
                      <FlaskConical className="w-4 h-4" style={{ color: st.hex }} />
                      <span className="text-[9.5px] font-mono-num tabular-nums font-bold text-white leading-none mt-0.5">
                        {isCooling ? `${player.potionCooldown.toFixed(0)}s` : `×${count}`}
                      </span>
                    </button>
                  );
                }

                return (
                  <button
                    key={`mqb_empty_${idx}`}
                    type="button"
                    onClick={() => onOpenQuickbarMenu(idx)}
                    className="w-11 h-11 rounded-xl border border-dashed border-[#30363d] bg-[#0b0f17]/80 flex items-center justify-center shrink-0 opacity-75 active:scale-95"
                    aria-label={`Asignar ranura ${idx + 1}`}
                  >
                    <Plus className="w-4 h-4 text-[#6e7681]" />
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => onOpenQuickbarMenu(0)}
                className="w-11 h-11 rounded-xl border border-amber-500/65 bg-[#101622] text-amber-300 flex items-center justify-center shrink-0 active:scale-95"
                aria-label="Configurar barra rápida"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>
        </>
      )}

      {/* 6. Mobile Online Voice Chat Panel (Only when toggled from top bar) */}
      {voiceSheetOpen && mode === 'online' && voiceChat.active && (
        <div
          className="fixed inset-0 z-[35] bg-black/75 flex items-start justify-end p-3 pt-16 touch-none"
          onClick={() => setVoiceSheetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs bg-[#0b1018] border border-[#b98942]/70 rounded-2xl p-3 shadow-2xl space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#21262d]">
              <span className="text-xs font-semibold text-amber-300">
                Chat de Voz ({voiceChat.peers.length})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleRtcMute}
                  className={`min-w-[40px] min-h-[40px] rounded-xl border flex items-center justify-center ${
                    voiceChat.muted
                      ? 'bg-red-950 border-red-400 text-red-200'
                      : 'bg-[#161b22] border-emerald-400/75 text-emerald-300'
                  }`}
                  aria-label="Silenciar micrófono"
                >
                  {voiceChat.muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={onToggleRtcDeafen}
                  className={`min-w-[40px] min-h-[40px] rounded-xl border flex items-center justify-center ${
                    voiceChat.deafened
                      ? 'bg-red-950 border-red-400 text-red-200'
                      : 'bg-[#161b22] border-sky-400/75 text-sky-300'
                  }`}
                  aria-label="Ensordecer audio"
                >
                  {voiceChat.deafened ? (
                    <HeadphoneOff className="w-4 h-4" />
                  ) : (
                    <Headphones className="w-4 h-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setVoiceSheetOpen(false)}
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-[#161b22] border border-[#30363d] text-[#e6edf3] flex items-center justify-center"
                  aria-label="Cerrar voz"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {!voiceChat.micReady && (
              <button
                type="button"
                onClick={onEnableRtcMic}
                className="w-full min-h-[44px] px-3 rounded-xl bg-amber-500/20 border border-amber-400 text-xs font-semibold text-amber-200"
              >
                {voiceChat.micError || 'Tocar para activar micrófono'}
              </button>
            )}

            <div className="space-y-1.5 max-h-56 overflow-y-auto touch-pan-y overscroll-contain">
              {voiceChat.peers.map((peer) => {
                const statusLabel = peer.isSelf
                  ? peer.muted
                    ? 'Mute'
                    : peer.speaking
                    ? 'Hablando'
                    : voiceChat.micReady
                    ? 'Activo'
                    : 'Solo escucha'
                  : peer.deafened
                  ? 'Ensordecido'
                  : peer.muted
                  ? 'Mute'
                  : peer.connectionState === 'connected'
                  ? peer.speaking
                    ? 'Hablando'
                    : 'Conectado'
                  : peer.connectionState === 'failed' || peer.connectionState === 'disconnected'
                  ? 'Reconectando…'
                  : 'Conectando…';

                return (
                  <div
                    key={peer.playerId}
                    className="p-2 rounded-xl bg-[#101622] border border-[#21262d] space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className={`truncate ${peer.speaking ? 'text-emerald-300 font-semibold' : 'text-[#e6edf3]'}`}>
                        {peer.playerName}
                        {peer.isSelf ? ' (Tú)' : ''}
                      </span>
                      <span className="text-[10px] text-[#8b949e] shrink-0">
                        {statusLabel}
                      </span>
                    </div>
                    {!peer.isSelf && (
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round(peer.volume * 100)}
                        onChange={(e) => onChangePeerVolume(peer.playerId, Number(e.target.value) / 100)}
                        className="w-full accent-emerald-400"
                        aria-label={`Volumen de ${peer.playerName}`}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 7. Mobile Unified Navigation & Utilities Drawer */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-[35] bg-black/80 flex items-center justify-center p-3"
          onClick={() => {
            setMenuOpen(false);
            setConfirmAction(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[86dvh] bg-[#0b1018] border border-[#b98942]/75 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#21262d] bg-[#101622]">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-amber-300 truncate">Menú Móvil</h2>
                <p className="text-[11px] text-[#8b949e] truncate">
                  {player.name} · Nv.{player.level} · {player.gold} Oro · {player.etherCoins} Áureos
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setConfirmAction(null);
                }}
                className="min-w-[44px] min-h-[44px] rounded-xl bg-[#0d1117] border border-[#30363d] text-[#e6edf3] flex items-center justify-center"
                aria-label="Cerrar menú"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 space-y-4 overflow-y-auto touch-pan-y">
              {/* Primary Hero & World Menus */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => closeOverlaysAndRun(() => onToggleDrawer('inventory'))}
                  className="min-h-[48px] px-3 py-2 rounded-xl bg-[#101622] border border-[#30363d] text-emerald-300 text-xs font-semibold flex items-center gap-2.5 active:scale-95"
                >
                  <Backpack className="w-4 h-4 shrink-0" />
                  <span className="truncate">Inventario ({player.inventory.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => closeOverlaysAndRun(() => onToggleDrawer('hero'))}
                  className="min-h-[48px] px-3 py-2 rounded-xl bg-[#101622] border border-[#30363d] text-amber-300 text-xs font-semibold flex items-center gap-2.5 active:scale-95"
                >
                  <User className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    Héroe{player.statPoints > 0 ? ` (+${player.statPoints})` : ''}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => closeOverlaysAndRun(() => onToggleDrawer('grimoire'))}
                  className="min-h-[48px] px-3 py-2 rounded-xl bg-[#101622] border border-[#30363d] text-sky-300 text-xs font-semibold flex items-center gap-2.5 active:scale-95"
                >
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span className="truncate">Grimorio</span>
                </button>

                <button
                  type="button"
                  onClick={() => closeOverlaysAndRun(() => onToggleDrawer('quests'))}
                  className="min-h-[48px] px-3 py-2 rounded-xl bg-[#101622] border border-[#30363d] text-amber-200 text-xs font-semibold flex items-center gap-2.5 active:scale-95"
                >
                  <ScrollText className="w-4 h-4 shrink-0" />
                  <span className="truncate">Misiones ({player.activeQuests.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => closeOverlaysAndRun(onOpenWorldMap)}
                  className="min-h-[48px] px-3 py-2 rounded-xl bg-[#101622] border border-[#30363d] text-sky-400 text-xs font-semibold flex items-center gap-2.5 active:scale-95"
                >
                  <Compass className="w-4 h-4 shrink-0" />
                  <span className="truncate">Mapa</span>
                </button>

                <button
                  type="button"
                  onClick={() => closeOverlaysAndRun(onOpenOptions)}
                  className="min-h-[48px] px-3 py-2 rounded-xl bg-[#101622] border border-[#30363d] text-[#e6edf3] text-xs font-semibold flex items-center gap-2.5 active:scale-95"
                >
                  <Settings className="w-4 h-4 shrink-0" />
                  <span className="truncate">Opciones</span>
                </button>

                {mode === 'online' && (
                  <button
                    type="button"
                    onClick={() => closeOverlaysAndRun(() => onToggleDrawer('online'))}
                    className="min-h-[48px] px-3 py-2 rounded-xl bg-[#101622] border border-[#30363d] text-emerald-300 text-xs font-semibold flex items-center gap-2.5 active:scale-95 col-span-2"
                  >
                    <Users className="w-4 h-4 shrink-0" />
                    <span className="truncate">Grupo y Chat ({totalOnlinePlayers})</span>
                  </button>
                )}
              </div>

              {/* Room Code in Online Mode */}
              {mode === 'online' && activeRoomCode && (
                <button
                  type="button"
                  onClick={onCopyCode}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#101622] border border-[#30363d] flex items-center justify-between text-xs text-[#e6edf3]"
                >
                  <span>Código de sala: {activeRoomCode}</span>
                  {copiedCode ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Copy className="w-4 h-4 text-[#8b949e]" />
                  )}
                </button>
              )}

              {/* Quick Utilities */}
              <div className="pt-2 border-t border-[#21262d] grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => closeOverlaysAndRun(onOpenSaveMenu)}
                  className="min-h-[44px] px-3 rounded-xl bg-[#101622] border border-[#30363d] text-emerald-300 text-xs font-medium flex items-center gap-2"
                >
                  <Save className="w-4 h-4 shrink-0" />
                  <span>Guardar</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleViewMode}
                  className="min-h-[44px] px-3 rounded-xl bg-[#101622] border border-[#30363d] text-sky-300 text-xs font-medium flex items-center gap-2"
                >
                  {viewMode === 'first' ? (
                    <Eye className="w-4 h-4 shrink-0" />
                  ) : (
                    <UserCheck className="w-4 h-4 shrink-0" />
                  )}
                  <span>{viewMode === 'first' ? '1ª Persona' : '3ª Persona'}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleFlashlight}
                  className="min-h-[44px] px-3 rounded-xl bg-[#101622] border border-[#30363d] text-amber-300 text-xs font-medium flex items-center gap-2"
                >
                  <Flashlight className="w-4 h-4 shrink-0" />
                  <span>{flashlightOn ? 'Farol ON' : 'Farol OFF'}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleAudio}
                  className="min-h-[44px] px-3 rounded-xl bg-[#101622] border border-[#30363d] text-[#e6edf3] text-xs font-medium flex items-center gap-2"
                >
                  {audioEnabled ? (
                    <Volume2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <VolumeX className="w-4 h-4 shrink-0" />
                  )}
                  <span>{audioEnabled ? 'Audio ON' : 'Audio OFF'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => closeOverlaysAndRun(onOpenVoiceTest)}
                  className="min-h-[44px] px-3 rounded-xl bg-[#101622] border border-[#30363d] text-sky-300 text-xs font-medium flex items-center gap-2"
                >
                  <AudioWaveform className="w-4 h-4 shrink-0" />
                  <span>Probar Voz</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleFullscreen}
                  className="min-h-[44px] px-3 rounded-xl bg-[#101622] border border-[#30363d] text-[#e6edf3] text-xs font-medium flex items-center gap-2"
                >
                  {isFullscreen ? (
                    <Minimize2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <Maximize2 className="w-4 h-4 shrink-0" />
                  )}
                  <span>{isFullscreen ? 'Salir Pantalla' : 'Pantalla Completa'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => closeOverlaysAndRun(onOpenTutorial)}
                  className="min-h-[44px] px-3 rounded-xl bg-[#101622] border border-[#30363d] text-amber-200 text-xs font-medium flex items-center gap-2 col-span-2"
                >
                  <HelpCircle className="w-4 h-4 shrink-0" />
                  <span>Ayuda y Tutorial</span>
                </button>
              </div>

              {/* World Reset / Exit Actions */}
              <div className="pt-2 border-t border-[#21262d] grid grid-cols-2 gap-2">
                {confirmAction === 'reset' ? (
                  <button
                    type="button"
                    onClick={() => closeOverlaysAndRun(onResetWorld)}
                    className="min-h-[44px] px-3 rounded-xl bg-amber-600 text-white text-xs font-semibold"
                  >
                    Confirmar Reinicio
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmAction('reset')}
                    className="min-h-[44px] px-3 rounded-xl bg-[#161b22] border border-[#30363d] text-[#e6edf3] text-xs font-medium flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reiniciar Mundo</span>
                  </button>
                )}

                {confirmAction === 'leave' ? (
                  <button
                    type="button"
                    onClick={() => closeOverlaysAndRun(onLeaveGame)}
                    className="min-h-[44px] px-3 rounded-xl bg-red-600 text-white text-xs font-semibold"
                  >
                    Confirmar Salida
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmAction('leave')}
                    className="min-h-[44px] px-3 rounded-xl bg-[#21262d] border border-red-900/60 text-red-300 text-xs font-medium flex items-center justify-center gap-1.5"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Salir al Menú</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

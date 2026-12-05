import { Cloud, Download, FolderOpen, Mic, Monitor, Play, RefreshCw, Settings, Smartphone, Sparkles, Sword, Users, Wifi, WifiOff, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { HERO_CLASSES } from '../shared/classes.ts';
import type { GameMode, HeroClassId, RoomSummary, SavedGameRecord } from '../shared/types.ts';
import { isNativeCapacitor, type ConnectionStatus } from '../game/onlineClient.ts';
import type { TouchUiPreference } from '../game/uiModeSettings.ts';
import { PixelSpritePreview } from './PixelSpritePreview.tsx';
import { StylizedHeroShowcase } from './StylizedHeroShowcase.tsx';

interface LobbyViewProps {
  mode: GameMode;
  setMode: (m: GameMode) => void;
  p1Name: string;
  setP1Name: (s: string) => void;
  p1Class: HeroClassId;
  setP1Class: (c: HeroClassId) => void;
  p2Name: string;
  setP2Name: (s: string) => void;
  p2Class: HeroClassId;
  setP2Class: (c: HeroClassId) => void;
  roomName: string;
  setRoomName: (s: string) => void;
  joinCode: string;
  setJoinCode: (s: string) => void;
  maxPlayers: number;
  setMaxPlayers: (n: number) => void;
  rooms: RoomSummary[];
  wsStatus: ConnectionStatus;
  onlineError: string | null;
  serverUrl: string;
  onChangeServerUrl: (url: string) => void;
  latestSave: SavedGameRecord | null;
  saveCount: number;
  selectedOnlineHero: SavedGameRecord | null;
  cloudUser: { uid: string; email: string | null; displayName: string | null } | null;
  onOpenSaveModal: () => void;
  onQuickContinue: () => void;
  onClearOnlineHero: () => void;
  onStartLocalOrSolo: () => void;
  onCreateOnlineRoom: () => void;
  onJoinOnlineRoom: (code: string) => void;
  onRefreshRooms: () => void;
  onOpenOptions: () => void;
  onOpenVoiceTest: () => void;
  uiPreference: TouchUiPreference;
  onChangeUiPreference: (pref: TouchUiPreference) => void;
}

const CLASS_ORDER: HeroClassId[] = ['knight', 'vanguard', 'mage', 'healer'];

function StatBar({ label, value, color }: { label: string; value: number; color: string }) {
  const pct = Math.min(100, Math.round((value / 18) * 100));
  return (
    <div className="space-y-0.5">
      <div className="flex justify-between text-[10px] font-mono-num text-[#8b949e]">
        <span>{label}</span>
        <span className="text-[#e6edf3]">{value}</span>
      </div>
      <div className="h-1.5 bg-[#0d1117] rounded overflow-hidden border border-[#30363d]">
        <div className="h-full rounded" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

function ClassSelector({
  label,
  selected,
  onSelect,
}: {
  label: string;
  selected: HeroClassId;
  onSelect: (c: HeroClassId) => void;
}) {
  return (
    <div>
      <div className="text-xs font-semibold text-[#8b949e] mb-2">{label}</div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {CLASS_ORDER.map((id) => {
          const cls = HERO_CLASSES[id];
          const active = selected === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#1f2937] border-amber-400 shadow-[0_0_0_1px_rgba(251,191,36,0.35)]'
                  : 'bg-[#0d1117] border-[#30363d] hover:border-[#484f58]'
              }`}
            >
              <div className="flex items-center gap-2.5 mb-2">
                <div
                  className="w-10 h-10 rounded bg-[#161b22] border flex items-center justify-center shrink-0"
                  style={{ borderColor: active ? cls.primaryColor : '#30363d' }}
                >
                  <PixelSpritePreview spriteKey={`hero_${id}`} size={34} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-pixel text-sm text-[#e6edf3]">{cls.name}</div>
                  <div className="text-[11px] text-[#8b949e] truncate">
                    {cls.role} · {cls.basicAttack.name}
                  </div>
                </div>
              </div>
              <p className="text-xs text-[#8b949e] leading-relaxed mb-2">{cls.description}</p>
              <div className="grid grid-cols-4 gap-1.5">
                <StatBar label="FUE" value={cls.baseAttributes.str} color="#f87171" />
                <StatBar label="AGI" value={cls.baseAttributes.agi} color="#34d399" />
                <StatBar label="INT" value={cls.baseAttributes.int} color="#38bdf8" />
                <StatBar label="VIT" value={cls.baseAttributes.vit} color="#fbbf24" />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function LobbyView(props: LobbyViewProps) {
  const {
    mode,
    setMode,
    p1Name,
    setP1Name,
    p1Class,
    setP1Class,
    p2Name,
    setP2Name,
    p2Class,
    setP2Class,
    roomName,
    setRoomName,
    joinCode,
    setJoinCode,
    maxPlayers,
    setMaxPlayers,
    rooms,
    wsStatus,
    onlineError,
    serverUrl,
    onChangeServerUrl,
    latestSave,
    saveCount,
    selectedOnlineHero,
    cloudUser,
    onOpenSaveModal,
    onQuickContinue,
    onClearOnlineHero,
    onStartLocalOrSolo,
    onCreateOnlineRoom,
    onJoinOnlineRoom,
    onRefreshRooms,
    onOpenOptions,
    onOpenVoiceTest,
    uiPreference,
    onChangeUiPreference,
  } = props;

  const [previewSlot, setPreviewSlot] = useState<0 | 1>(0);
  const [lanUrls, setLanUrls] = useState<string[]>([]);
  const [apkAvailable, setApkAvailable] = useState(false);
  const [draftServerUrl, setDraftServerUrl] = useState(serverUrl);

  useEffect(() => {
    setDraftServerUrl(serverUrl);
  }, [serverUrl]);
  const inspectedSlot: 0 | 1 = mode === 'local' ? previewSlot : 0;
  const inspectedClass = inspectedSlot === 1 ? p2Class : p1Class;
  const inspectedName = inspectedSlot === 1 ? p2Name : p1Name;
  const inspectedClsMeta = HERO_CLASSES[inspectedClass];

  useEffect(() => {
    if (isNativeCapacitor()) return;
    let cancelled = false;
    fetch('/api/network-info')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { lanUrls?: string[] } | null) => {
        if (!cancelled && data && Array.isArray(data.lanUrls)) {
          setLanUrls(data.lanUrls);
        }
      })
      .catch(() => {});
    fetch('/api/apk-info')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { available?: boolean } | null) => {
        if (!cancelled && data?.available) {
          setApkAvailable(true);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#060911]">
      {/* Animated Storm Castle Backdrop */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <img
          src="/assets/aistudio/Imagen_men__RPG_videojuego_de40ea67.png"
          alt="Puerta de fortaleza bajo tormenta"
          className="w-full h-full object-cover object-center animate-lobby-ken-burns select-none"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#060911]/82 via-[#060911]/55 to-[#060911]/95" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#060911]/88 via-[#060911]/35 to-[#060911]/82" />
        <div className="absolute bottom-0 right-0 w-72 h-36 bg-gradient-to-tl from-[#060911] from-25% via-[#060911]/92 via-55% to-transparent" />
      </div>

      <div
        className="relative z-10 max-w-7xl mx-auto px-5 py-6 space-y-6"
        style={{
          paddingTop: 'max(1.5rem, env(safe-area-inset-top))',
          paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))',
          paddingLeft: 'max(1.25rem, env(safe-area-inset-left))',
          paddingRight: 'max(1.25rem, env(safe-area-inset-right))',
        }}
      >
        {/* Top Hero Banner */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-5 border-b border-[#b98942]/50">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs font-mono-num text-amber-400 uppercase tracking-wider flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span>Aventura 3D · Conjuros por Voz · Gremios y Tiendas</span>
            </div>
            <h1 className="font-pixel text-2xl sm:text-4xl text-[#f5efe2] tracking-tight text-balance drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
              RPG con amigos
            </h1>
            <p className="text-xs sm:text-sm text-[#c4d0e0] leading-relaxed drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
              Explora bosques vibrantes, montañas, ruinas con cristales de Brasas y 7 Ciudades Seguras
              con tiendas, gremios y forjas donde mejorar tu equipo junto a tus aliados.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 p-1 bg-[#161b22] border border-[#30363d] rounded-lg">
              <button
                type="button"
                onClick={() => setMode('solo')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'solo'
                    ? 'bg-amber-500 text-[#0d1117]'
                    : 'text-[#8b949e] hover:text-[#e6edf3]'
                }`}
              >
                Un Jugador
              </button>
              <button
                type="button"
                onClick={() => setMode('local')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'local'
                    ? 'bg-amber-500 text-[#0d1117]'
                    : 'text-[#8b949e] hover:text-[#e6edf3]'
                }`}
              >
                Local (2 en 1 PC)
              </button>
              <button
                type="button"
                onClick={() => setMode('online')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'online'
                    ? 'bg-amber-500 text-[#0d1117]'
                    : 'text-[#8b949e] hover:text-[#e6edf3]'
                }`}
              >
                Online (Salas)
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenSaveModal}
              className="flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer bg-[#161b22] border-[#30363d] hover:border-emerald-400 text-emerald-300"
              title="Abrir partidas guardadas y sincronización en la nube"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Guardados ({saveCount})</span>
              {cloudUser && <Cloud className="w-3 h-3 text-sky-300" />}
            </button>

            <button
              type="button"
              onClick={onOpenVoiceTest}
              className="flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer bg-[#161b22] border-[#30363d] hover:border-sky-400 text-sky-300"
              title="Probar señal del micrófono y transcripción voz a texto"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Probar Micro</span>
            </button>

            <div
              className="flex items-center gap-0.5 p-1 bg-[#161b22] border border-[#30363d] rounded-lg"
              title="Cambiar manualmente controles entre PC y Móvil"
            >
              <button
                type="button"
                onClick={() => onChangeUiPreference('pc')}
                className={`flex items-center gap-1 px-2.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  uiPreference === 'pc'
                    ? 'bg-emerald-600 text-white'
                    : 'text-[#8b949e] hover:text-[#e6edf3]'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>PC</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeUiPreference('mobile')}
                className={`flex items-center gap-1 px-2.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  uiPreference === 'mobile'
                    ? 'bg-emerald-600 text-white'
                    : 'text-[#8b949e] hover:text-[#e6edf3]'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Móvil</span>
              </button>
            </div>

            {apkAvailable && !isNativeCapacitor() && (
              <a
                href="/api/download-apk"
                download="rpg-con-mis-amigos.apk"
                className="flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer bg-emerald-950/70 border-emerald-500/70 hover:bg-emerald-900/80 text-emerald-200"
                title="Descargar paquete APK para instalar en celular Android"
              >
                <Download className="w-3.5 h-3.5 text-emerald-300" />
                <span>Descargar APK</span>
              </a>
            )}

            <button
              type="button"
              onClick={onOpenOptions}
              className="flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer bg-[#161b22] border-[#30363d] hover:border-amber-400 text-[#e6edf3]"
              title="Abrir menú de opciones (audio y guía de voz)"
            >
              <Settings className="w-3.5 h-3.5 text-amber-400" />
              <span>Opciones</span>
            </button>
          </div>
        </div>

      {/* Main Interactive Character Workshop Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Live Interactive 3D Stylized Hero Preview */}
        <div className="lg:col-span-5 space-y-4">
          {mode === 'local' && (
            <div className="flex gap-1 p-1 bg-[#161b22] border border-[#30363d] rounded-lg">
              <button
                type="button"
                onClick={() => setPreviewSlot(0)}
                className={`flex-1 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                  previewSlot === 0
                    ? 'bg-amber-500 text-[#0d1117]'
                    : 'text-[#8b949e] hover:text-[#e6edf3]'
                }`}
              >
                Vista 3D Jugador 1 ({p1Name.trim() || 'Héroe 1'})
              </button>
              <button
                type="button"
                onClick={() => setPreviewSlot(1)}
                className={`flex-1 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                  previewSlot === 1
                    ? 'bg-amber-500 text-[#0d1117]'
                    : 'text-[#8b949e] hover:text-[#e6edf3]'
                }`}
              >
                Vista 3D Jugador 2 ({p2Name.trim() || 'Héroe 2'})
              </button>
            </div>
          )}

          <StylizedHeroShowcase
            classId={inspectedClass}
            playerName={inspectedName}
            slotIndex={inspectedSlot}
          />

          <div className="bg-[#0c121e]/94 border border-[#b98942]/50 rounded-xl p-4 space-y-2 shadow-xl">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#f3ede0]">{inspectedClsMeta.name}</span>
              <span className="font-mono-num text-amber-300">
                HP {inspectedClsMeta.baseHp} · MP {inspectedClsMeta.baseMp} · EN {inspectedClsMeta.baseEnergy}
              </span>
            </div>
            <p className="text-xs text-[#9fb0c7] leading-relaxed">{inspectedClsMeta.description}</p>
          </div>
        </div>

        {/* Middle/Right Column: Character Creation + Launch / Online Rooms */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-[#0c121e]/94 border border-[#b98942]/50 rounded-xl p-5 space-y-5 shadow-xl">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#8b949e] mb-1.5">
                  {mode === 'local' ? 'Nombre Jugador 1' : 'Nombre de tu Personaje'}
                </label>
                <input
                  type="text"
                  maxLength={16}
                  value={p1Name}
                  onChange={(e) => setP1Name(e.target.value)}
                  placeholder="Tu nombre"
                  className="w-full px-3 py-2 text-sm bg-[#0d1117] border border-[#30363d] rounded-lg text-[#e6edf3] focus:outline-none focus:border-amber-400"
                />
              </div>

              {mode === 'local' && (
                <div>
                  <label className="block text-xs font-semibold text-[#8b949e] mb-1.5">
                    Nombre Jugador 2
                  </label>
                  <input
                    type="text"
                    maxLength={16}
                    value={p2Name}
                    onChange={(e) => setP2Name(e.target.value)}
                    placeholder="Jugador 2"
                    className="w-full px-3 py-2 text-sm bg-[#0d1117] border border-[#30363d] rounded-lg text-[#e6edf3] focus:outline-none focus:border-amber-400"
                  />
                </div>
              )}
            </div>

            <ClassSelector
              label={mode === 'local' ? 'Clase Jugador 1' : 'Elige tu Clase'}
              selected={p1Class}
              onSelect={(c) => {
                setP1Class(c);
                setPreviewSlot(0);
              }}
            />

            {mode === 'local' && (
              <div className="pt-4 border-t border-[#30363d]">
                <ClassSelector
                  label="Clase Jugador 2"
                  selected={p2Class}
                  onSelect={(c) => {
                    setP2Class(c);
                    setPreviewSlot(1);
                  }}
                />
              </div>
            )}
          </div>

          {mode !== 'online' ? (
            <div className="space-y-3">
              {latestSave && (
                <div className="bg-[#0c121e]/94 border border-emerald-500/60 rounded-xl p-4 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                      <Play className="w-3.5 h-3.5 shrink-0" />
                      <span>Continuar Partida Guardada</span>
                    </div>
                    <div className="text-xs text-[#e6edf3] truncate">
                      {latestSave.title} · <span className="text-amber-300 font-mono-num">Nv.{latestSave.level}</span> ·{' '}
                      <span className="text-[#8b949e]">{latestSave.zoneName}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={onOpenSaveModal}
                      className="px-3 py-2 text-xs font-semibold bg-[#161b22] hover:bg-[#21262d] border border-[#30363d] text-[#c9d1d9] rounded-lg cursor-pointer"
                    >
                      Ver Ranuras
                    </button>
                    <button
                      type="button"
                      onClick={onQuickContinue}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-lg cursor-pointer flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Continuar</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="bg-[#0c121e]/94 border border-[#b98942]/55 rounded-xl p-5 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-[#f3ede0] font-semibold">
                      {mode === 'local' ? (
                        <Users className="w-4 h-4 text-amber-400" />
                      ) : (
                        <Sword className="w-4 h-4 text-amber-400" />
                      )}
                      <span>
                        {mode === 'local'
                          ? 'Cooperativo Local (2 en 1 PC)'
                          : 'Nueva Partida en Solitario'}
                      </span>
                    </div>
                    <p className="text-xs text-[#9fb0c7]">
                      Visita las tiendas y gremios en cada ciudad y lanza conjuros con tu voz.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={onStartLocalOrSolo}
                    className="px-6 py-3 bg-amber-500 hover:bg-amber-400 text-[#0d1117] font-semibold text-sm rounded-lg transition-colors cursor-pointer shrink-0 shadow-[0_0_16px_rgba(245,158,11,0.3)]"
                  >
                    Entrar al Mundo
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-[#0c121e]/94 border border-[#b98942]/50 rounded-xl p-5 space-y-4 shadow-xl">
              {selectedOnlineHero ? (
                <div className="px-3 py-2 rounded-lg bg-emerald-950/35 border border-emerald-500/60 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-emerald-200">
                    Usando héroe guardado:{' '}
                    <strong className="text-white">{selectedOnlineHero.heroName}</strong>{' '}
                    <span className="font-mono-num text-amber-300">
                      (Nv.{selectedOnlineHero.level} · {selectedOnlineHero.gold}g)
                    </span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={onOpenSaveModal}
                      className="px-2 py-1 text-[11px] font-semibold bg-[#161b22] border border-[#30363d] hover:border-sky-400 text-sky-300 rounded cursor-pointer"
                    >
                      Cambiar
                    </button>
                    <button
                      type="button"
                      onClick={onClearOnlineHero}
                      className="p-1 text-[#8b949e] hover:text-red-300 cursor-pointer"
                      title="Empezar con héroe nuevo Nv.1"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ) : saveCount > 0 ? (
                <div className="px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#8b949e]">
                    ¿Quieres llevar tu personaje guardado al modo Online?
                  </span>
                  <button
                    type="button"
                    onClick={onOpenSaveModal}
                    className="px-2.5 py-1 text-[11px] font-semibold bg-[#161b22] border border-[#30363d] hover:border-emerald-400 text-emerald-300 rounded cursor-pointer"
                  >
                    Elegir Héroe Guardado
                  </button>
                </div>
              ) : null}

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold text-sm text-[#e6edf3]">
                  {wsStatus === 'connected' ? (
                    <Wifi className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <WifiOff className="w-4 h-4 text-amber-400" />
                  )}
                  <span>Salas Multijugador Online</span>
                </div>
                <span className="text-xs font-mono-num text-[#8b949e]">
                  {wsStatus === 'connected'
                    ? 'Conectado'
                    : wsStatus === 'connecting'
                    ? 'Conectando...'
                    : 'Sin conexión'}
                </span>
              </div>

              {lanUrls.length > 0 && (
                <div className="px-3 py-2 rounded-lg bg-[#0d1117] border border-emerald-700/50 text-xs text-emerald-200 flex flex-wrap items-center justify-between gap-2">
                  <span>Dirección LAN / Crossplay PC ↔ Xbox:</span>
                  <span className="font-mono-num text-amber-300">{lanUrls.join(' · ')}</span>
                </div>
              )}

              <div className="p-3 rounded-lg bg-[#0d1117] border border-[#30363d] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                  <span className="font-semibold text-[#c9d1d9]">
                    Servidor Crossplay (PC ↔ Móvil ↔ Web)
                  </span>
                  <span className="text-[10.5px] font-mono-num text-[#8b949e]">
                    Nube por defecto · o IP:3000 en LAN
                  </span>
                </div>
                <div className="flex flex-wrap sm:flex-nowrap gap-2">
                  <input
                    type="text"
                    value={draftServerUrl}
                    onChange={(e) => setDraftServerUrl(e.target.value)}
                    placeholder="Auto (mismo servidor web) o IP:3000"
                    className="flex-1 min-w-[180px] px-3 py-1.5 text-xs font-mono-num bg-[#161b22] border border-[#30363d] rounded-lg text-[#e6edf3] focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    onClick={() => onChangeServerUrl(draftServerUrl)}
                    className="px-3 py-1.5 text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white rounded-lg cursor-pointer shrink-0"
                  >
                    Conectar
                  </button>
                  {serverUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftServerUrl('');
                        onChangeServerUrl('');
                      }}
                      className="px-2.5 py-1.5 text-xs font-semibold bg-[#161b22] hover:bg-[#21262d] border border-[#30363d] text-[#c9d1d9] rounded-lg cursor-pointer shrink-0"
                    >
                      Auto
                    </button>
                  )}
                </div>
              </div>

              {onlineError && (
                <div className="p-2.5 text-xs text-red-300 bg-red-950/50 border border-red-800 rounded-lg">
                  {onlineError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-3 border-b border-[#30363d]">
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#8b949e]">Crear Nueva Sala</div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={24}
                      value={roomName}
                      onChange={(e) => setRoomName(e.target.value)}
                      placeholder="Nombre de la sala"
                      className="flex-1 min-w-0 px-3 py-2 text-sm bg-[#0d1117] border border-[#30363d] rounded-lg text-[#e6edf3] focus:outline-none focus:border-amber-400"
                    />
                    <select
                      value={maxPlayers}
                      onChange={(e) => setMaxPlayers(Number(e.target.value))}
                      className="px-2 py-2 text-sm bg-[#0d1117] border border-[#30363d] rounded-lg text-[#e6edf3]"
                      aria-label="Máximo de jugadores"
                    >
                      <option value={2}>2 Jug.</option>
                      <option value={3}>3 Jug.</option>
                      <option value={4}>4 Jug.</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    disabled={wsStatus !== 'connected'}
                    onClick={onCreateOnlineRoom}
                    className="w-full min-h-[44px] py-2 px-4 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-[#0d1117] font-semibold text-sm rounded-lg transition-colors cursor-pointer"
                  >
                    Crear Sala Online
                  </button>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#8b949e]">Unirse con Código</div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={6}
                      value={joinCode}
                      autoCapitalize="characters"
                      autoCorrect="off"
                      spellCheck={false}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="Ej: A7K2M"
                      className="flex-1 min-w-0 min-h-[44px] px-3 py-2 text-sm font-mono-num uppercase bg-[#0d1117] border border-[#30363d] rounded-lg text-[#e6edf3] focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="button"
                      disabled={wsStatus !== 'connected' || !joinCode.trim()}
                      onClick={() => onJoinOnlineRoom(joinCode.trim())}
                      className="min-h-[44px] px-4 py-2 bg-[#21262d] hover:bg-[#30363d] disabled:opacity-50 border border-[#30363d] text-sm font-semibold text-[#e6edf3] rounded-lg transition-colors cursor-pointer"
                    >
                      Unirse
                    </button>
                  </div>
                  <p className="text-[11px] text-[#8b949e]">
                    Comparte el código de 5 letras con tus amigos para jugar juntos en el mismo mundo.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#8b949e]">
                    Salas Públicas Activas ({rooms.length})
                  </span>
                  <button
                    type="button"
                    onClick={onRefreshRooms}
                    className="flex items-center gap-1 text-xs text-[#8b949e] hover:text-[#e6edf3] cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Actualizar
                  </button>
                </div>
                {rooms.length === 0 ? (
                  <div className="text-xs text-[#6e7681] py-3 text-center bg-[#0d1117] border border-[#30363d] rounded-lg">
                    No hay salas activas ahora. Crea una para empezar con tus amigos.
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {rooms.map((r) => (
                      <div
                        key={r.code}
                        className="flex items-center justify-between px-3 py-2 bg-[#0d1117] border border-[#30363d] rounded-lg"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#e6edf3] truncate">
                            {r.name}
                          </div>
                          <div className="text-[11px] font-mono-num text-[#8b949e]">
                            Código {r.code} · {r.playerCount}/{r.maxPlayers} · Nv. máx {r.topLevel}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={r.playerCount >= r.maxPlayers}
                          onClick={() => onJoinOnlineRoom(r.code)}
                          className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded cursor-pointer"
                        >
                          Entrar
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}

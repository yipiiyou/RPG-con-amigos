import {
  Activity,
  AudioWaveform,
  Eye,
  Mic,
  Monitor,
  Sliders,
  Smartphone,
  Sparkles,
  Sun,
  Trees,
  UserCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  type GraphicsPresetId,
  type GraphicsSettings,
  getPresetGraphicsSettings,
} from '../game/graphicsSettings.ts';
import type { CameraViewMode } from '../game/threeRenderer.ts';
import type { TouchUiPreference } from '../game/uiModeSettings.ts';
import type { VoiceDialect } from '../game/voiceCaster.ts';

interface OptionsModalProps {
  audioEnabled: boolean;
  onToggleAudio: () => void;
  audioVolume: number;
  onChangeAudioVolume: (volume: number) => void;
  viewMode: CameraViewMode;
  onChangeViewMode: (mode: CameraViewMode) => void;
  voiceDialect: VoiceDialect;
  onChangeVoiceDialect: (dialect: VoiceDialect) => void;
  voiceListening?: boolean;
  voiceError?: string | null;
  onOpenVoiceTest?: () => void;
  graphicsSettings: GraphicsSettings;
  onChangeGraphicsSettings: (next: GraphicsSettings) => void;
  uiPreference: TouchUiPreference;
  onChangeUiPreference: (pref: TouchUiPreference) => void;
  onClose: () => void;
}

const GRAPHICS_PRESETS: Array<{
  id: GraphicsPresetId;
  label: string;
  sublabel: string;
}> = [
  { id: 'low', label: 'Bajo', sublabel: 'Móvil / 256px' },
  { id: 'medium', label: 'Medio', sublabel: 'Equilibrado' },
  { id: 'high', label: 'Alto', sublabel: 'Máximo detalle' },
];

export function OptionsModal({
  audioEnabled,
  onToggleAudio,
  audioVolume,
  onChangeAudioVolume,
  viewMode,
  onChangeViewMode,
  voiceDialect,
  onChangeVoiceDialect,
  voiceListening,
  voiceError,
  onOpenVoiceTest,
  graphicsSettings,
  onChangeGraphicsSettings,
  uiPreference,
  onChangeUiPreference,
  onClose,
}: OptionsModalProps) {
  const toggleGraphicsFlag = (
    key: 'shadows' | 'bloom' | 'particles' | 'vegetation' | 'showFps'
  ) => {
    onChangeGraphicsSettings({
      ...graphicsSettings,
      [key]: !graphicsSettings[key],
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/78 flex items-center justify-center p-2 sm:p-4 touch-none"
      onTouchStart={(e) => e.stopPropagation()}
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[92dvh] bg-[#0b1018] border-2 border-[#b98942]/70 rounded-xl shadow-[0_20px_60px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#30363d] bg-[#101622] shrink-0">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-amber-400" />
            <h2 className="font-pixel text-sm text-amber-400">Opciones del Juego [ESC]</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#8b949e] hover:text-[#e6edf3] rounded cursor-pointer"
            aria-label="Cerrar opciones"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 sm:p-4 space-y-3 flex-1 min-h-0 overflow-y-auto touch-pan-y overscroll-contain">
          {/* Calidad Gráfica (En Vivo) */}
          <div className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#e6edf3]">
                <Monitor className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Calidad Gráfica</span>
              </div>
              <span className="text-[10px] text-emerald-300">Aplicación en vivo</span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {GRAPHICS_PRESETS.map((preset) => {
                const active = graphicsSettings.preset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onChangeGraphicsSettings(
                        getPresetGraphicsSettings(preset.id, graphicsSettings.showFps)
                      )
                    }
                    className={`px-2 py-1.5 rounded border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500 border-amber-300 text-[#0d1117]'
                        : 'bg-[#161b22] border-[#30363d] text-[#c9d1d9] hover:border-amber-400/70'
                    }`}
                  >
                    <div className="text-xs font-semibold leading-tight">{preset.label}</div>
                    <div
                      className={`text-[10px] leading-tight mt-0.5 ${
                        active ? 'text-[#0d1117]/80' : 'text-[#8b949e]'
                      }`}
                    >
                      {preset.sublabel}
                    </div>
                  </button>
                );
              })}
            </div>

            <p className="text-[10.5px] text-[#8b949e] leading-snug">
              {graphicsSettings.preset === 'low'
                ? 'Modo ligero: sin sombras ni posprocesado, resolución 0.75x, texturas 256px y 20% partículas.'
                : graphicsSettings.preset === 'medium'
                ? 'Modo equilibrado: sombras 1024px, bloom suave, resolución 1.0x y 60% partículas.'
                : 'Modo máximo: sombras 2048px, bloom + profundidad de campo y 100% vegetación/partículas.'}
            </p>

            <div className="pt-2 border-t border-[#21262d] grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => toggleGraphicsFlag('shadows')}
                className={`flex items-center justify-between px-2.5 py-1.5 text-[11px] rounded border cursor-pointer transition-colors ${
                  graphicsSettings.shadows
                    ? 'bg-emerald-950/60 border-emerald-500/70 text-emerald-200'
                    : 'bg-[#161b22] border-[#30363d] text-[#8b949e]'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Sun className="w-3 h-3 shrink-0" />
                  <span>Sombras</span>
                </span>
                <span className="font-mono-num text-[10px]">
                  {graphicsSettings.shadows ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => toggleGraphicsFlag('bloom')}
                className={`flex items-center justify-between px-2.5 py-1.5 text-[11px] rounded border cursor-pointer transition-colors ${
                  graphicsSettings.bloom
                    ? 'bg-sky-950/60 border-sky-500/70 text-sky-200'
                    : 'bg-[#161b22] border-[#30363d] text-[#8b949e]'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span>Bloom</span>
                </span>
                <span className="font-mono-num text-[10px]">
                  {graphicsSettings.bloom ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => toggleGraphicsFlag('particles')}
                className={`flex items-center justify-between px-2.5 py-1.5 text-[11px] rounded border cursor-pointer transition-colors ${
                  graphicsSettings.particles
                    ? 'bg-amber-950/60 border-amber-500/70 text-amber-200'
                    : 'bg-[#161b22] border-[#30363d] text-[#8b949e]'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span>Partículas</span>
                </span>
                <span className="font-mono-num text-[10px]">
                  {graphicsSettings.particles ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => toggleGraphicsFlag('vegetation')}
                className={`flex items-center justify-between px-2.5 py-1.5 text-[11px] rounded border cursor-pointer transition-colors ${
                  graphicsSettings.vegetation
                    ? 'bg-emerald-950/60 border-emerald-500/70 text-emerald-200'
                    : 'bg-[#161b22] border-[#30363d] text-[#8b949e]'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Trees className="w-3 h-3 shrink-0" />
                  <span>Vegetación</span>
                </span>
                <span className="font-mono-num text-[10px]">
                  {graphicsSettings.vegetation ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => toggleGraphicsFlag('showFps')}
                className={`flex items-center justify-between px-2.5 py-1.5 text-[11px] rounded border cursor-pointer transition-colors col-span-2 sm:col-span-2 ${
                  graphicsSettings.showFps
                    ? 'bg-emerald-950/60 border-emerald-500/70 text-emerald-200'
                    : 'bg-[#161b22] border-[#30363d] text-[#8b949e]'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Activity className="w-3 h-3 shrink-0" />
                  <span>Contador de FPS en HUD</span>
                </span>
                <span className="font-mono-num text-[10px]">
                  {graphicsSettings.showFps ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>
          </div>

          {/* Modo de Interfaz (Móvil / PC) */}
          <div className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#e6edf3]">
                <Smartphone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Controles e Interfaz (Móvil / PC)</span>
              </div>
              <p className="text-[11px] text-[#8b949e] mt-0.5 leading-snug">
                Elige manualmente entre controles de PC (teclado y ratón) o controles táctiles de Móvil.
              </p>
            </div>
            <div className="flex rounded border border-[#30363d] bg-[#161b22] p-0.5 shrink-0">
              {(['pc', 'mobile'] as TouchUiPreference[]).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => onChangeUiPreference(opt)}
                  className={`px-3 py-1 text-[11px] font-semibold rounded cursor-pointer transition-colors ${
                    uiPreference === opt
                      ? 'bg-emerald-600 text-white'
                      : 'text-[#8b949e] hover:text-[#e6edf3]'
                  }`}
                >
                  {opt === 'mobile' ? 'Móvil' : 'PC'}
                </button>
              ))}
            </div>
          </div>

          {/* Camera Perspective Selector */}
          <div className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#e6edf3]">
                {viewMode === 'first' ? (
                  <Eye className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                ) : (
                  <UserCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                )}
                <span>Vista de Cámara [T]</span>
              </div>
              <p className="text-[11px] text-[#8b949e] mt-0.5 leading-snug">
                Cambia entre Primera Persona inmersiva o Tercera Persona sobre el hombro.
              </p>
            </div>
            <div className="flex rounded border border-[#30363d] bg-[#161b22] p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => onChangeViewMode('first')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded cursor-pointer transition-colors ${
                  viewMode === 'first'
                    ? 'bg-sky-600 text-white'
                    : 'text-[#8b949e] hover:text-[#e6edf3]'
                }`}
              >
                1ª Persona
              </button>
              <button
                type="button"
                onClick={() => onChangeViewMode('third')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded cursor-pointer transition-colors ${
                  viewMode === 'third'
                    ? 'bg-amber-500 text-[#0d1117]'
                    : 'text-[#8b949e] hover:text-[#e6edf3]'
                }`}
              >
                3ª Persona
              </button>
            </div>
          </div>

          {/* Voice-Only Spell System & Dialect */}
          <div className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#e6edf3]">
              <Mic className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Conjuros Exclusivos por Voz</span>
            </div>
            <p className="text-[11px] text-[#8b949e] leading-relaxed">
              Todos los conjuros y habilidades de combate requieren activación por micrófono en
              tiempo real mientras te mueves libremente:
            </p>
            <ul className="text-[11px] text-[#c9d1d9] space-y-1 bg-[#161b22] border border-[#21262d] rounded p-2.5 leading-snug">
              <li>
                1. Usa 1–9 para pociones o habilidades (configura la barra con [H]; puedes moverte y saltar mientras recitas).
              </li>
              <li>
                2. Recita el encantamiento; conforme subes la maestría del conjuro, el hechizo se acorta manteniendo su sentido.
              </li>
              <li>
                3. Al completarlo, apunta con tu mira y pronuncia el nombre del conjuro antes de 5s.
              </li>
            </ul>
            <div className="pt-1 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[#e6edf3]">
                  Dialecto de Reconocimiento
                </div>
                <div className="text-[10px] text-[#8b949e]">
                  Si el navegador falla al entender tu acento, elige tu región de español.
                </div>
              </div>
              <select
                value={voiceDialect}
                onChange={(e) => onChangeVoiceDialect(e.target.value as VoiceDialect)}
                className="px-2.5 py-1.5 text-xs bg-[#161b22] border border-[#30363d] rounded text-[#e6edf3] focus:outline-none focus:border-amber-400 cursor-pointer shrink-0"
                aria-label="Dialecto de reconocimiento de voz"
              >
                <option value="auto">Automático</option>
                <option value="es-MX">Español (México)</option>
                <option value="es-ES">Español (España)</option>
                <option value="es-AR">Español (Argentina)</option>
                <option value="es-CO">Español (Colombia)</option>
                <option value="es-US">Español (EE.UU.)</option>
              </select>
            </div>

            {onOpenVoiceTest && (
              <div className="pt-2 border-t border-[#21262d] flex items-center justify-between gap-2">
                <div className="text-[10px] text-[#8b949e] min-w-0">
                  {voiceError ? (
                    <span className="text-red-300">{voiceError}</span>
                  ) : voiceListening ? (
                    <span className="text-emerald-300">Micrófono escuchando actualmente</span>
                  ) : (
                    <span>Comprueba tu señal y transcripción en vivo</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onOpenVoiceTest}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-sky-600 hover:bg-sky-500 text-white cursor-pointer shrink-0"
                >
                  <AudioWaveform className="w-3.5 h-3.5" />
                  <span>Probar Micro y Voz</span>
                </button>
              </div>
            )}
          </div>

          {/* Audio Toggle & Volume */}
          <div className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#e6edf3]">
                  {audioEnabled ? (
                    <Volume2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5 text-[#8b949e] shrink-0" />
                  )}
                  <span>Audio y Ambientación Procedural</span>
                </div>
                <p className="text-[11px] text-[#8b949e] mt-0.5 leading-snug">
                  Música ambiental por zona, pisadas, combate, escudos y conjuros sintetizados.
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleAudio}
                className={`px-3 py-1.5 text-xs font-semibold rounded border shrink-0 transition-colors cursor-pointer ${
                  audioEnabled
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : 'bg-[#161b22] border-[#30363d] text-[#8b949e] hover:text-[#e6edf3]'
                }`}
              >
                {audioEnabled ? 'Activo' : 'Silenciado'}
              </button>
            </div>
            <div className="flex items-center gap-3 pt-1 border-t border-[#21262d]">
              <span className="text-[11px] text-[#8b949e] shrink-0">Volumen Maestro</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(audioVolume * 100)}
                onChange={(e) => onChangeAudioVolume(Number(e.target.value) / 100)}
                className="flex-1 accent-amber-400 cursor-pointer"
                aria-label="Volumen maestro"
              />
              <span className="text-[11px] font-mono-num text-amber-300 w-9 text-right shrink-0">
                {Math.round(audioVolume * 100)}%
              </span>
            </div>
          </div>
        </div>

        <div className="px-4 py-3 border-t border-[#30363d] bg-[#101622] flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-[#0d1117] rounded-lg cursor-pointer"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
}

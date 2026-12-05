import {
  Cloud,
  CloudOff,
  Download,
  HardDrive,
  LogIn,
  LogOut,
  Save,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  SAVE_SLOT_IDS,
  SAVE_SLOT_LABELS,
  formatPlayTime,
} from '../game/saveSystem.ts';
import { HERO_CLASSES } from '../shared/classes.ts';
import type { SaveSlotId, SavedGameRecord } from '../shared/types.ts';
import { PixelSpritePreview } from './PixelSpritePreview.tsx';

interface SaveSlotsModalProps {
  context: 'lobby' | 'ingame';
  slots: Record<SaveSlotId, SavedGameRecord | null>;
  selectedOnlineHeroSlotId?: SaveSlotId | null;
  cloudUser: { uid: string; email: string | null; displayName: string | null } | null;
  cloudBusy: boolean;
  cloudError: string | null;
  onSignInGoogle: () => void;
  onSignOutGoogle: () => void;
  onSyncCloud: () => void;
  onSaveToSlot?: (slotId: SaveSlotId, customTitle?: string) => Promise<void> | void;
  onLoadFromSlot: (record: SavedGameRecord) => void;
  onUseForOnline?: (record: SavedGameRecord) => void;
  onDeleteSlot: (slotId: SaveSlotId) => Promise<void> | void;
  onClose: () => void;
}

export function SaveSlotsModal({
  context,
  slots,
  selectedOnlineHeroSlotId,
  cloudUser,
  cloudBusy,
  cloudError,
  onSignInGoogle,
  onSignOutGoogle,
  onSyncCloud,
  onSaveToSlot,
  onLoadFromSlot,
  onUseForOnline,
  onDeleteSlot,
  onClose,
}: SaveSlotsModalProps) {
  const [customTitle, setCustomTitle] = useState('');
  const [busySlot, setBusySlot] = useState<SaveSlotId | null>(null);

  const handleSaveClick = async (slotId: SaveSlotId) => {
    if (!onSaveToSlot) return;
    setBusySlot(slotId);
    try {
      await onSaveToSlot(slotId, customTitle.trim() || undefined);
      setCustomTitle('');
    } finally {
      setBusySlot(null);
    }
  };

  const handleDeleteClick = async (slotId: SaveSlotId) => {
    setBusySlot(slotId);
    try {
      await onDeleteSlot(slotId);
    } finally {
      setBusySlot(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/78 flex items-center justify-center p-2 sm:p-4 cursor-default touch-none"
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92dvh] bg-[#0b1018] border-2 border-[#b98942]/70 rounded-xl shadow-[0_20px_60px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 bg-[#101622] border-b border-[#30363d] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Save className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-pixel text-sm text-amber-300 truncate">
                Partidas Guardadas
              </h2>
              <p className="text-[11px] text-[#8b949e] truncate">
                Guarda tu héroe, inventario, hechizos, misiones y progreso entre PC y Xbox.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded bg-[#0d1117] border border-[#30363d] hover:border-red-400 text-[#e6edf3] cursor-pointer shrink-0"
            aria-label="Cerrar menú de guardado"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Cloud Sync Bar */}
        <div className="px-4 sm:px-5 py-2.5 bg-[#090d14] border-b border-[#21262d] shrink-0 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs min-w-0">
              {cloudUser ? (
                <>
                  <Cloud className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-[#c9d1d9] truncate">
                    Nube activa:{' '}
                    <strong className="text-emerald-300">
                      {cloudUser.displayName || cloudUser.email || 'Cuenta Google'}
                    </strong>
                  </span>
                </>
              ) : (
                <>
                  <CloudOff className="w-4 h-4 text-[#8b949e] shrink-0" />
                  <span className="text-[#8b949e]">
                    Guardado local activo · Inicia sesión con Google para sincronizar entre PC y Xbox
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {cloudUser ? (
                <>
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={onSyncCloud}
                    className="px-2.5 py-1 text-[11px] font-semibold bg-[#161b22] hover:bg-[#21262d] border border-[#30363d] hover:border-sky-400 text-sky-300 rounded cursor-pointer disabled:opacity-50"
                  >
                    {cloudBusy ? 'Sincronizando...' : 'Sincronizar'}
                  </button>
                  <button
                    type="button"
                    onClick={onSignOutGoogle}
                    className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-[#161b22] hover:bg-red-950/60 border border-[#30363d] hover:border-red-400 text-[#c9d1d9] rounded cursor-pointer"
                  >
                    <LogOut className="w-3 h-3" />
                    <span>Salir</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={onSignInGoogle}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white rounded-lg cursor-pointer disabled:opacity-50"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Conectar Google (Nube)</span>
                </button>
              )}
            </div>
          </div>

          {cloudError && (
            <div className="px-2.5 py-1.5 rounded bg-red-950/60 border border-red-500/50 text-[11px] text-red-200">
              {cloudError}
            </div>
          )}

          {context === 'ingame' && onSaveToSlot && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                type="text"
                maxLength={40}
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Nombre opcional del guardado (ej. Antes del Dragón)"
                className="flex-1 min-w-[200px] px-3 py-1.5 text-xs bg-[#161b22] border border-[#30363d] rounded-lg text-[#e6edf3] focus:outline-none focus:border-amber-400"
              />
            </div>
          )}
        </div>

        {/* Save Slots List */}
        <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y overscroll-contain p-3 sm:p-5 space-y-2.5">
          {SAVE_SLOT_IDS.map((slotId) => {
            const rec = slots[slotId];
            const isAuto = slotId === 'autosave';
            const cls = rec ? HERO_CLASSES[rec.classId] : null;
            const isOnlineSelected = Boolean(rec && selectedOnlineHeroSlotId === slotId);
            const isBusy = busySlot === slotId;

            return (
              <div
                key={slotId}
                className={`p-3 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isOnlineSelected
                    ? 'bg-emerald-950/35 border-emerald-400/80'
                    : rec
                    ? 'bg-[#0d1117] border-[#30363d]'
                    : 'bg-[#090d14] border-[#21262d]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-lg bg-[#121826] border border-[#30363d] flex items-center justify-center shrink-0">
                    {rec ? (
                      <PixelSpritePreview spriteKey={`hero_${rec.classId}`} size={34} />
                    ) : (
                      <Save className="w-4 h-4 text-[#484f58]" />
                    )}
                  </div>

                  {rec ? (
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-1.5 py-0.5 text-[9.5px] font-mono-num font-bold rounded bg-[#161b22] border border-[#30363d] text-amber-300">
                          {SAVE_SLOT_LABELS[slotId]}
                        </span>
                        <span className="text-xs font-semibold text-[#e6edf3] truncate">
                          {rec.title}
                        </span>
                        {rec.source === 'both' || rec.source === 'cloud' ? (
                          <span
                            className="inline-flex items-center gap-0.5 text-[10px] text-emerald-300"
                            title="Guardado sincronizado en la nube"
                          >
                            <Cloud className="w-3 h-3" />
                            <span>Nube</span>
                          </span>
                        ) : (
                          <span
                            className="inline-flex items-center gap-0.5 text-[10px] text-[#8b949e]"
                            title="Guardado en este dispositivo"
                          >
                            <HardDrive className="w-3 h-3" />
                            <span>Local</span>
                          </span>
                        )}
                      </div>

                      <div className="text-[11px] font-mono-num text-[#c9d1d9] flex flex-wrap items-center gap-x-2">
                        <span style={{ color: cls?.primaryColor }}>{cls?.name}</span>
                        <span>· Nv.{rec.level}</span>
                        <span>· {rec.zoneName}</span>
                        <span className="text-amber-300">· {rec.gold}g</span>
                        <span className="text-sky-300">· {rec.etherCoins} Áur.</span>
                      </div>

                      <div className="text-[10px] text-[#8b949e] font-mono-num">
                        {new Date(rec.updatedAtMs).toLocaleString()} · Tiempo{' '}
                        {formatPlayTime(rec.playTimeSec)} ·{' '}
                        {rec.mode === 'local'
                          ? '2 Jugadores'
                          : rec.mode === 'online'
                          ? 'Online'
                          : 'Un Jugador'}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-0.5">
                      <div className="text-xs font-semibold text-[#8b949e]">
                        {SAVE_SLOT_LABELS[slotId]} — Vacía
                      </div>
                      <div className="text-[11px] text-[#6e7681]">
                        {isAuto
                          ? 'Se guarda automáticamente cada 45s y al descansar o salir.'
                          : 'Guarda manualmente tu aventura en esta ranura.'}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {context === 'ingame' && onSaveToSlot && !isAuto && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleSaveClick(slotId)}
                      className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-[#0d1117] rounded cursor-pointer disabled:opacity-50"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{rec ? 'Sobrescribir' : 'Guardar'}</span>
                    </button>
                  )}

                  {context === 'ingame' && onSaveToSlot && isAuto && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleSaveClick('autosave')}
                      className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-[#161b22] hover:bg-[#21262d] border border-[#30363d] hover:border-amber-400 text-amber-300 rounded cursor-pointer disabled:opacity-50"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Auto-guardar</span>
                    </button>
                  )}

                  {rec && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onLoadFromSlot(rec)}
                      className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{context === 'lobby' ? 'Cargar Partida' : 'Cargar'}</span>
                    </button>
                  )}

                  {rec && context === 'lobby' && onUseForOnline && (
                    <button
                      type="button"
                      onClick={() => onUseForOnline(rec)}
                      className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded border cursor-pointer ${
                        isOnlineSelected
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-[#161b22] border-[#30363d] hover:border-sky-400 text-sky-300'
                      }`}
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>{isOnlineSelected ? 'Listo p/ Online' : 'Usar en Online'}</span>
                    </button>
                  )}

                  {rec && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDeleteClick(slotId)}
                      className="p-1.5 rounded bg-[#161b22] hover:bg-red-950/70 border border-[#30363d] hover:border-red-500 text-red-300 cursor-pointer disabled:opacity-50"
                      title="Eliminar guardado"
                      aria-label={`Eliminar ${SAVE_SLOT_LABELS[slotId]}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Pinned Footer */}
        <div className="px-4 sm:px-5 py-2.5 bg-[#101622] border-t border-[#30363d] flex flex-wrap items-center justify-between gap-2 shrink-0 text-[11px] text-[#8b949e]">
          <span>
            El auto-guardado se actualiza cada 45s, al descansar en una posada y al salir al menú.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-semibold bg-[#21262d] hover:bg-[#30363d] border border-[#30363d] text-[#e6edf3] rounded-lg cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}

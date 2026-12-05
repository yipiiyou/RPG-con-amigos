import { FlaskConical, Search, Sparkles, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { POTION_META } from '../shared/classes.ts';
import { TIER_COLORS, getSkillById } from '../shared/skills.ts';
import type { PlayerEntity, PotionKind, QuickbarSlotEntry } from '../shared/types.ts';

interface QuickbarAssignModalProps {
  player: PlayerEntity;
  initialSlot: number;
  onAssignSlot: (playerId: string, slotIndex: number, entry: QuickbarSlotEntry | null) => void;
  onClose: () => void;
}

const POTION_CARDS: Array<{
  kind: PotionKind;
  shortName: string;
  accentText: string;
  accentBg: string;
  accentBorder: string;
  fillHex: string;
}> = [
  {
    kind: 'hp',
    shortName: 'Vida',
    accentText: 'text-red-300',
    accentBg: 'bg-red-950/60',
    accentBorder: 'border-red-500/70',
    fillHex: '#ef4444',
  },
  {
    kind: 'mp',
    shortName: 'Maná',
    accentText: 'text-sky-300',
    accentBg: 'bg-sky-950/60',
    accentBorder: 'border-sky-500/70',
    fillHex: '#38bdf8',
  },
  {
    kind: 'energy',
    shortName: 'Energía',
    accentText: 'text-amber-300',
    accentBg: 'bg-amber-950/60',
    accentBorder: 'border-amber-500/70',
    fillHex: '#f59e0b',
  },
  {
    kind: 'escape',
    shortName: 'Retorno',
    accentText: 'text-purple-300',
    accentBg: 'bg-purple-950/60',
    accentBorder: 'border-purple-500/70',
    fillHex: '#a855f7',
  },
];

export function QuickbarAssignModal({
  player,
  initialSlot,
  onAssignSlot,
  onClose,
}: QuickbarAssignModalProps) {
  const [selectedSlot, setSelectedSlot] = useState<number>(
    Math.max(0, Math.min(8, initialSlot))
  );
  const [sourceTab, setSourceTab] = useState<'skills' | 'potions'>('skills');
  const [search, setSearch] = useState('');

  const quickbar = player.quickbar ?? Array(9).fill(null);

  const learnedSkills = useMemo(() => {
    const q = search.trim().toLowerCase();
    return player.learnedSkills
      .map((id) => getSkillById(id))
      .filter((sk): sk is NonNullable<typeof sk> => {
        if (!sk || sk.classId !== player.classId) return false;
        if (!q) return true;
        return (
          sk.name.toLowerCase().includes(q) || sk.description.toLowerCase().includes(q)
        );
      });
  }, [player.learnedSkills, player.classId, search]);

  const getPotionCount = (kind: PotionKind) =>
    kind === 'hp'
      ? player.hpPotions
      : kind === 'mp'
      ? player.mpPotions
      : kind === 'energy'
      ? player.energyPotions
      : player.escapeScrolls;

  const findBoundSlotForSkill = (skillId: string): number =>
    quickbar.findIndex((e) => e?.kind === 'skill' && e.skillId === skillId);

  const findBoundSlotForPotion = (kind: PotionKind): number =>
    quickbar.findIndex((e) => e?.kind === 'potion' && e.potionKind === kind);

  const selectedEntry = quickbar[selectedSlot] ?? null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/78 flex items-center justify-center p-2 sm:p-4 touch-none"
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl h-[min(92dvh,760px)] bg-[#0b1018] border-2 border-[#b98942]/70 rounded-xl shadow-[0_20px_60px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#101622] border-b border-[#30363d] shrink-0">
          <div>
            <h2 className="font-pixel text-sm text-amber-300">
              Barra Rápida [1] – [9]
            </h2>
            <p className="text-[11px] text-[#8b949e]">
              Elige una ranura [1–9] y asígnale un hechizo del Grimorio (por voz) o una poción/piedra del Inventario.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded bg-[#0d1117] border border-[#30363d] hover:border-red-400 text-[#e6edf3] cursor-pointer"
            aria-label="Cerrar menú de barra rápida"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Top 9 Target Slots */}
        <div className="p-3 bg-[#090d14] border-b border-[#21262d] space-y-2 shrink-0">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[#c9d1d9]">
              Ranura seleccionada:{' '}
              <span className="font-mono-num text-amber-300 font-bold">[{selectedSlot + 1}]</span>
            </span>
            {selectedEntry && (
              <button
                type="button"
                onClick={() => onAssignSlot(player.id, selectedSlot, null)}
                className="flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded bg-[#161b22] border border-[#30363d] hover:border-red-400 text-red-300 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>Vaciar [{selectedSlot + 1}]</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-9 gap-1.5">
            {Array.from({ length: 9 }).map((_, idx) => {
              const entry = quickbar[idx] ?? null;
              const isSelected = idx === selectedSlot;
              const sk = entry?.kind === 'skill' ? getSkillById(entry.skillId) : null;
              const potCard =
                entry?.kind === 'potion'
                  ? POTION_CARDS.find((c) => c.kind === entry.potionKind)
                  : null;

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedSlot(idx)}
                  className={`p-2 rounded-lg border text-left transition-colors cursor-pointer min-h-[60px] flex flex-col justify-between ${
                    isSelected
                      ? 'bg-amber-950/75 border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
                      : 'bg-[#101622] border-[#30363d] hover:border-amber-500/60'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono-num">
                    <span className="font-bold text-amber-300">[{idx + 1}]</span>
                    {sk && <span className="text-sky-300">{sk.manaCost}m</span>}
                    {potCard && (
                      <span className={potCard.accentText}>
                        ×{getPotionCount(potCard.kind)}
                      </span>
                    )}
                  </div>
                  {sk ? (
                    <div className="text-[10px] font-semibold text-[#e6edf3] truncate mt-1">
                      {sk.name}
                    </div>
                  ) : potCard ? (
                    <div className={`flex items-center gap-1 text-[10px] font-semibold mt-1 ${potCard.accentText}`}>
                      <FlaskConical className="w-3 h-3 shrink-0" />
                      <span className="truncate">{potCard.shortName}</span>
                    </div>
                  ) : (
                    <div className="text-[10px] text-[#6e7681] mt-1">Vacío</div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Source Tabs: Grimoire vs Inventory Potions */}
        <div className="px-3 pt-2.5 flex items-center gap-2 border-b border-[#21262d] bg-[#0b1018] shrink-0">
          <button
            type="button"
            onClick={() => setSourceTab('skills')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-t border-b-2 cursor-pointer ${
              sourceTab === 'skills'
                ? 'border-sky-400 text-sky-300 bg-[#101622]'
                : 'border-transparent text-[#8b949e] hover:text-[#e6edf3]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Hechizos del Grimorio ({player.learnedSkills.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSourceTab('potions')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-t border-b-2 cursor-pointer ${
              sourceTab === 'potions'
                ? 'border-red-400 text-red-300 bg-[#101622]'
                : 'border-transparent text-[#8b949e] hover:text-[#e6edf3]'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" />
            <span>Pociones del Inventario</span>
          </button>
        </div>

        {/* Source Content */}
        <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y overscroll-contain p-3 space-y-2.5">
          {sourceTab === 'skills' ? (
            <>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8b949e] absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar hechizo aprendido..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#0d1117] border border-[#30363d] rounded text-[#e6edf3] focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {learnedSkills.map((sk) => {
                  const boundIdx = findBoundSlotForSkill(sk.id);
                  const isInSelected = boundIdx === selectedSlot;
                  return (
                    <button
                      key={sk.id}
                      type="button"
                      onClick={() =>
                        onAssignSlot(player.id, selectedSlot, {
                          kind: 'skill',
                          skillId: sk.id,
                        })
                      }
                      className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer space-y-1 ${
                        isInSelected
                          ? 'bg-sky-950/70 border-sky-400'
                          : 'bg-[#101622] border-[#30363d] hover:border-amber-400/80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#e6edf3] truncate">
                          {sk.name}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {boundIdx !== -1 && (
                            <span className="px-1.5 py-0.5 text-[9px] font-mono-num font-bold rounded bg-amber-500 text-[#0d1117]">
                              [{boundIdx + 1}]
                            </span>
                          )}
                          <span
                            className="text-[10px] font-mono-num"
                            style={{ color: TIER_COLORS[sk.tier] }}
                          >
                            {sk.tierLabel}
                          </span>
                        </div>
                      </div>
                      <p className="text-[11px] text-[#8b949e] line-clamp-2 leading-snug">
                        {sk.description}
                      </p>
                      <div className="flex items-center justify-between text-[10px] font-mono-num pt-0.5">
                        <span className="text-sky-300">
                          {sk.manaCost} MP · {sk.cooldown}s CD
                        </span>
                        <span className="text-amber-300 font-semibold">
                          {isInSelected ? `Asignado en [${selectedSlot + 1}]` : `Asignar a [${selectedSlot + 1}]`}
                        </span>
                      </div>
                    </button>
                  );
                })}
                {learnedSkills.length === 0 && (
                  <div className="col-span-full text-xs text-[#8b949e] p-3 bg-[#0d1117] border border-[#30363d] rounded text-center">
                    No se encontraron hechizos aprendidos con ese nombre.
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {POTION_CARDS.map((card) => {
                const meta = POTION_META[card.kind];
                const count = getPotionCount(card.kind);
                const boundIdx = findBoundSlotForPotion(card.kind);
                const isInSelected = boundIdx === selectedSlot;
                return (
                  <button
                    key={card.kind}
                    type="button"
                    onClick={() =>
                      onAssignSlot(player.id, selectedSlot, {
                        kind: 'potion',
                        potionKind: card.kind,
                      })
                    }
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                      isInSelected
                        ? `${card.accentBg} ${card.accentBorder}`
                        : 'bg-[#101622] border-[#30363d] hover:border-amber-400/80'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1.5">
                          <FlaskConical className="w-4 h-4 shrink-0" style={{ color: card.fillHex }} />
                          <span className={`text-xs font-semibold ${card.accentText}`}>
                            {meta.name}
                          </span>
                        </div>
                        {boundIdx !== -1 && (
                          <span className="px-1.5 py-0.5 text-[9px] font-mono-num font-bold rounded bg-amber-500 text-[#0d1117]">
                            [{boundIdx + 1}]
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#8b949e] leading-snug">
                        {meta.description}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-1.5 border-t border-[#21262d] text-[10px] font-mono-num">
                      <span className={count > 0 ? 'text-[#e6edf3] font-bold' : 'text-red-400'}>
                        Stock: ×{count}
                      </span>
                      <span className="text-amber-300 font-semibold">
                        {isInSelected ? `En [${selectedSlot + 1}]` : `Poner en [${selectedSlot + 1}]`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

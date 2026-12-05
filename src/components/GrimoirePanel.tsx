import { AudioWaveform, Lock, Mic, MicOff, Search, Sparkles, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  WORD_DECAY_MS,
  normalizeSpanish,
  type VoiceDialect,
  type VoiceStatusState,
} from '../game/voiceCaster.ts';
import { getDerivedStats } from '../shared/rpgEngine.ts';
import {
  SKILL_MASTERY_MAX,
  TIER_COLORS,
  getIncantationForMastery,
  getSkillById,
  xpForNextSkillMastery,
} from '../shared/skills.ts';
import type {
  PlayerEntity,
  QuickbarSlotEntry,
  SkillDefinition,
} from '../shared/types.ts';

interface GrimoirePanelProps {
  player: PlayerEntity;
  voiceState: VoiceStatusState;
  onToggleVoice: () => void;
  onChangeDialect: (dialect: VoiceDialect) => void;
  onSelectSkill: (playerId: string, skillId: string) => void;
  onCancelCast: (playerId: string) => void;
  onStopChannel?: (playerId: string) => void;
  onOpenVoiceTest?: () => void;
  onAssignQuickbarSlot?: (
    playerId: string,
    slotIndex: number,
    entry: QuickbarSlotEntry | null
  ) => void;
}

export function GrimoirePanel({
  player,
  voiceState,
  onToggleVoice,
  onChangeDialect,
  onSelectSkill,
  onCancelCast,
  onStopChannel,
  onOpenVoiceTest,
  onAssignQuickbarSlot,
}: GrimoirePanelProps) {
  const derived = getDerivedStats(player);
  const [searchTerm, setSearchTerm] = useState('');
  const [tierFilter, setTierFilter] = useState<0 | 1 | 2 | 3 | 4>(0);

  const learnedList = useMemo(() => {
    const out: SkillDefinition[] = [];
    for (const id of player.learnedSkills) {
      const sk = getSkillById(id);
      if (sk && sk.classId === player.classId) out.push(sk);
    }
    return out;
  }, [player.learnedSkills, player.classId]);

  const filteredList = useMemo(() => {
    const q = normalizeSpanish(searchTerm.trim());
    return learnedList.filter((sk) => {
      if (tierFilter !== 0 && sk.tier !== tierFilter) return false;
      if (!q) return true;
      return (
        normalizeSpanish(sk.name).includes(q) ||
        normalizeSpanish(sk.description).includes(q)
      );
    });
  }, [learnedList, searchTerm, tierFilter]);

  return (
    <div className="h-full flex flex-col min-h-0 overflow-hidden gap-2.5">
      {/* Pinned Top Bar: Title, Search, Tier Filter & Mic Controls */}
      <div className="shrink-0 bg-[#121826] border border-[#30363d] rounded-lg p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#30363d]">
          <div className="min-w-0">
            <div className="font-pixel text-xs sm:text-sm text-amber-400">
              Grimorio de Conjuros y Voz [K]
            </div>
            <div className="text-[11px] text-[#8b949e] truncate">
              {learnedList.length}{' '}
              {learnedList.length === 1 ? 'habilidad aprendida' : 'habilidades aprendidas'} ·{' '}
              <span className="text-purple-300">
                Maestría acorta el encantamiento (Nv.10: solo nombre)
              </span>
            </div>
          </div>

          {/* Search & Tier Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#8b949e] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar hechizo..."
                className="pl-7 pr-2 py-1 text-xs bg-[#0d1117] border border-[#30363d] rounded text-[#e6edf3] focus:outline-none focus:border-amber-400 w-36 sm:w-44"
              />
            </div>
            <div className="flex items-center gap-0.5 bg-[#0d1117] border border-[#30363d] rounded p-0.5 text-[10.5px]">
              {([0, 1, 2, 3, 4] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTierFilter(t)}
                  className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                    tierFilter === t
                      ? 'bg-amber-500 text-[#0d1117]'
                      : 'text-[#8b949e] hover:text-[#e6edf3]'
                  }`}
                >
                  {t === 0 ? 'Todos' : `R${t}`}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Compact Mic Control & Live Transcript */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleVoice}
            className={`flex items-center justify-center gap-1.5 py-1 px-2.5 text-xs font-semibold rounded transition-colors cursor-pointer shrink-0 ${
              voiceState.listening
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-amber-500 hover:bg-amber-400 text-[#0d1117]'
            }`}
          >
            {voiceState.listening ? (
              <>
                <Mic className="w-3.5 h-3.5 shrink-0" />
                <span>Micrófono Activo</span>
              </>
            ) : (
              <>
                <MicOff className="w-3.5 h-3.5 shrink-0" />
                <span>Activar Micrófono</span>
              </>
            )}
          </button>

          <select
            value={voiceState.dialect}
            onChange={(e) => onChangeDialect(e.target.value as VoiceDialect)}
            className="px-2 py-1 text-[11px] bg-[#0d1117] border border-[#30363d] rounded text-[#e6edf3] focus:outline-none focus:border-amber-400 cursor-pointer shrink-0"
            aria-label="Acento del micrófono"
          >
            <option value="auto">Auto</option>
            <option value="es-MX">es-MX</option>
            <option value="es-ES">es-ES</option>
            <option value="es-AR">es-AR</option>
            <option value="es-CO">es-CO</option>
            <option value="es-US">es-US</option>
          </select>

          {onOpenVoiceTest && (
            <button
              type="button"
              onClick={onOpenVoiceTest}
              className="flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-[#0d1117] border border-[#30363d] hover:border-sky-400 rounded text-sky-300 cursor-pointer shrink-0"
            >
              <AudioWaveform className="w-3.5 h-3.5" />
              <span>Probar</span>
            </button>
          )}

          <div className="flex-1 min-w-[200px] px-2.5 py-1 bg-[#0d1117] border border-[#30363d] rounded flex items-center gap-2">
            {voiceState.listening ? (
              <>
                <div className="w-14 h-1.5 bg-[#161b22] rounded overflow-hidden shrink-0">
                  <div
                    className="h-full bg-emerald-400 transition-[width] duration-75"
                    style={{ width: `${Math.round(voiceState.micLevel * 100)}%` }}
                  />
                </div>
                <span className="text-[11px] font-mono-num text-[#c9d1d9] truncate">
                  {voiceState.liveTranscript
                    ? `Voz: "${voiceState.liveTranscript}"`
                    : player.pendingCast?.phase === 'ready'
                    ? '¡Di el nombre del conjuro hacia tu mira!'
                    : player.pendingCast?.phase === 'reciting'
                    ? 'Recita el encantamiento (puedes moverte)...'
                    : 'Elige un conjuro para recitar mientras combates.'}
                </span>
              </>
            ) : (
              <span className="text-[10.5px] text-[#8b949e] truncate">
                {voiceState.error
                  ? voiceState.error
                  : '1) Elige conjuro · 2) Recita en movimiento · 3) En 5s di su nombre hacia tu mira.'}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Internal Multi-Column Scrollable Learned Spells Grid */}
      <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y overscroll-contain pr-1">
        {filteredList.length === 0 ? (
          <div className="text-xs text-[#8b949e] text-center py-10 bg-[#0d1117] border border-[#30363d] rounded-lg">
            No se encontraron habilidades aprendidas con ese filtro.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {filteredList.map((sk, idx) => {
              const mastery = player.skillMastery[sk.id] ?? 0;
              const isMaxMastery = mastery >= SKILL_MASTERY_MAX;
              const xpCur = player.skillMasteryXp?.[sk.id] ?? 0;
              const xpNeed = xpForNextSkillMastery(mastery);
              const xpPct = isMaxMastery
                ? 100
                : Math.min(100, (xpCur / Math.max(1, xpNeed)) * 100);
              const incantation = getIncantationForMastery(sk, mastery);
              const baseWords = normalizeSpanish(sk.incantations[0]).split(' ').filter(Boolean).length;
              const curWords = incantation
                ? normalizeSpanish(incantation).split(' ').filter(Boolean).length
                : 0;
              const cd = player.skillCooldowns[sk.id] ?? 0;
              const req = sk.requirements;
              const meetsLevel = player.level >= req.minLevel;
              const meetsHp = derived.maxHp >= req.minMaxHp;
              const meetsMp = derived.maxMp >= req.minMaxMp;
              const meetsEn = derived.maxEnergy >= req.minMaxEnergy;
              const unlocked = meetsLevel && meetsHp && meetsMp && meetsEn;
              const noRes = player.mp < sk.manaCost || player.energy < sk.energyCost;

              const isChanneling = player.activeChannel?.skillId === sk.id;
              const isSelected = player.pendingCast?.skillId === sk.id;
              const isReciting = isSelected && player.pendingCast?.phase === 'reciting';
              const isReady = isSelected && player.pendingCast?.phase === 'ready';

              const prog = voiceState.progressBySkill[sk.id];
              const matchedWords = prog?.matchedWordCount ?? 0;
              const words = incantation ? incantation.split(' ').filter(Boolean) : [];

              return (
                <div
                  key={sk.id}
                  className={`p-2.5 rounded-lg border flex flex-col justify-between transition-colors ${
                    isChanneling
                      ? 'bg-cyan-950/35 border-cyan-400'
                      : isReady
                      ? 'bg-amber-950/35 border-amber-400'
                      : isReciting
                      ? 'bg-sky-950/35 border-sky-400'
                      : !unlocked || cd > 0.05 || noRes
                      ? 'bg-[#0d1117] border-[#21262d] opacity-80'
                      : 'bg-[#0d1117] border-[#30363d]'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {!unlocked && <Lock className="w-3 h-3 text-red-400 shrink-0" />}
                          {idx < 9 && (
                            <span className="text-[10px] font-mono-num font-bold text-amber-400">
                              [{idx + 1}]
                            </span>
                          )}
                          <span className="text-xs font-semibold text-[#e6edf3] truncate">
                            {sk.name}
                          </span>
                          {sk.effectProfile.isChanneled && (
                            <span className="px-1 py-0.5 text-[9px] font-mono-num font-semibold rounded bg-cyan-950/80 border border-cyan-500/50 text-cyan-300 shrink-0">
                              {sk.effectProfile.manaPerSec ?? 12} MP/s
                            </span>
                          )}
                        </div>
                        <div
                          className="text-[10px] font-mono-num"
                          style={{ color: TIER_COLORS[sk.tier] }}
                        >
                          {sk.tierLabel} · {sk.manaCost} MP · {sk.energyCost} EN ·{' '}
                          {cd > 0.05 ? `${cd.toFixed(1)}s` : `${sk.cooldown}s`}
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-0.5 shrink-0 min-w-[66px]">
                        <span
                          className={`text-[10px] font-mono-num font-bold ${
                            isMaxMastery ? 'text-amber-300' : 'text-purple-300'
                          }`}
                        >
                          M.{mastery}/{SKILL_MASTERY_MAX}
                        </span>
                        <div className="w-16 h-1 bg-[#161b22] rounded-full overflow-hidden border border-[#30363d]">
                          <div
                            className={`h-full transition-[width] duration-150 ${
                              isMaxMastery ? 'bg-amber-400' : 'bg-purple-400'
                            }`}
                            style={{ width: `${xpPct}%` }}
                          />
                        </div>
                        <span className="text-[9px] font-mono-num text-[#8b949e]">
                          {isMaxMastery ? 'Sin recitar' : `${Math.floor(xpCur)}/${xpNeed}`}
                        </span>
                      </div>
                    </div>

                    <p className="text-[11px] text-[#8b949e] mb-1.5 leading-snug">{sk.description}</p>

                    <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] font-mono-num mb-1.5">
                      <span className={meetsLevel ? 'text-emerald-400' : 'text-red-400'}>
                        Nv.{req.minLevel}
                      </span>
                      <span className={meetsHp ? 'text-emerald-400' : 'text-red-400'}>
                        Vida {req.minMaxHp}
                      </span>
                      <span className={meetsMp ? 'text-emerald-400' : 'text-red-400'}>
                        Maná {req.minMaxMp}
                      </span>
                      <span className={meetsEn ? 'text-emerald-400' : 'text-red-400'}>
                        Energía {req.minMaxEnergy}
                      </span>
                    </div>
                  </div>

                  <div className="p-2 bg-[#161b22] border border-[#21262d] rounded text-[11px] leading-relaxed space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-mono-num text-[#8b949e]">
                      <span>
                        {isMaxMastery
                          ? `Instantáneo (orig. ${baseWords} pal.)`
                          : `Conjuro (${curWords} pal. / orig. ${baseWords})`}
                      </span>
                      {isMaxMastery && (
                        <span className="flex items-center gap-0.5 text-amber-400">
                          <Sparkles className="w-2.5 h-2.5" /> Máx
                        </span>
                      )}
                    </div>
                    {isMaxMastery ? (
                      <div className="text-[11px] font-semibold text-amber-300">
                        ¡Sin encantamiento! Di solo «{sk.name}» al preparar.
                      </div>
                    ) : (
                      <div className="italic flex flex-wrap items-center gap-x-1 gap-y-1">
                        <span className="text-[#8b949e]">«</span>
                        {words.map((w, wIdx) => {
                          const isAccepted = isReciting && wIdx < matchedWords;
                          const isNext = isReciting && wIdx === matchedWords;
                          return (
                            <span
                              key={wIdx}
                              className={
                                isAccepted
                                  ? 'inline-flex items-center gap-0.5 px-1 rounded-sm bg-emerald-500/25 text-emerald-200 font-bold border-b border-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)] transition-all duration-200'
                                  : isNext
                                  ? 'text-sky-200 underline decoration-sky-400 underline-offset-4 transition-all duration-200'
                                  : 'text-[#c9d1d9] transition-all duration-200'
                              }
                            >
                              {isAccepted && (
                                <span className="text-[9px] not-italic text-emerald-300">✓</span>
                              )}
                              <span>{w}</span>
                            </span>
                          );
                        })}
                        <span className="text-[#8b949e]">»</span>
                      </div>
                    )}

                    {isReciting && matchedWords > 0 && prog && (
                      <div className="h-1 bg-[#0d1117] rounded overflow-hidden border border-[#21262d]">
                        <div
                          className="h-full bg-sky-400 transition-[width] duration-100"
                          style={{
                            width: `${Math.max(
                              0,
                              Math.min(100, (prog.decayRemainingMs / WORD_DECAY_MS) * 100)
                            )}%`,
                          }}
                        />
                      </div>
                    )}

                    <div className="flex gap-1.5">
                      {isChanneling ? (
                        <button
                          type="button"
                          onClick={() =>
                            onStopChannel ? onStopChannel(player.id) : onSelectSkill(player.id, sk.id)
                          }
                          className="flex-1 py-1 text-[11px] font-semibold bg-cyan-600 hover:bg-cyan-500 text-white rounded cursor-pointer"
                        >
                          Detener Canalización
                        </button>
                      ) : !isSelected ? (
                        <button
                          type="button"
                          disabled={!unlocked || cd > 0.05 || noRes}
                          onClick={() => onSelectSkill(player.id, sk.id)}
                          className="flex-1 py-1 text-[11px] font-semibold bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#0d1117] rounded cursor-pointer"
                        >
                          {player.pendingCast
                            ? 'Cambiar (-10% MP)'
                            : isMaxMastery
                            ? 'Preparar (Solo nombre)'
                            : 'Seleccionar'}
                        </button>
                      ) : (
                        <>
                          <div className="flex-1 px-2 py-1 text-[10px] font-mono-num rounded bg-[#0d1117] border border-[#21262d] text-center text-[#c9d1d9]">
                            {isReady
                              ? `Di «${sk.name}»`
                              : voiceState.listening
                              ? 'Recita al micro...'
                              : 'Activa el micro'}
                          </div>
                          <button
                            type="button"
                            onClick={() => onCancelCast(player.id)}
                            className="px-2 py-1 text-[11px] font-semibold bg-[#21262d] hover:bg-red-950/60 border border-[#30363d] text-[#e6edf3] rounded flex items-center gap-1 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                            <span>{isReady ? '-50%' : '-10%'}</span>
                          </button>
                        </>
                      )}
                    </div>

                    {onAssignQuickbarSlot && (
                      <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-[#21262d]">
                        <span className="text-[10px] text-[#8b949e] shrink-0">Barra:</span>
                        <div className="flex items-center gap-0.5 flex-wrap justify-end">
                          {Array.from({ length: 9 }).map((_, sIdx) => {
                            const bound =
                              player.quickbar?.[sIdx]?.kind === 'skill' &&
                              player.quickbar[sIdx]?.skillId === sk.id;
                            return (
                              <button
                                key={sIdx}
                                type="button"
                                onClick={() =>
                                  onAssignQuickbarSlot(
                                    player.id,
                                    sIdx,
                                    bound ? null : { kind: 'skill', skillId: sk.id }
                                  )
                                }
                                className={`w-5 h-5 flex items-center justify-center text-[10px] font-mono-num font-bold rounded border cursor-pointer transition-colors ${
                                  bound
                                    ? 'bg-amber-500 border-amber-300 text-[#0d1117]'
                                    : 'bg-[#0d1117] border-[#30363d] hover:border-amber-400 text-[#c9d1d9]'
                                }`}
                                title={
                                  bound
                                    ? `Quitar de ranura [${sIdx + 1}]`
                                    : `Asignar a ranura [${sIdx + 1}]`
                                }
                              >
                                {sIdx + 1}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pinned Footer Note */}
      <div className="shrink-0 text-[10.5px] text-[#8b949e] text-center py-0.5">
        Consigue nuevos tomos de hechizos derrotando <strong className="text-amber-300">Élites y Jefes</strong>, comprando en <strong className="text-amber-300">Tiendas</strong> o completando <strong className="text-amber-300">Misiones</strong>.
      </div>
    </div>
  );
}

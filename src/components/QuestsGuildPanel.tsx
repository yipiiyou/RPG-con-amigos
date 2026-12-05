import { CheckCircle2, Coins, MapPin, ScrollText, ShieldCheck, Sparkles } from 'lucide-react';
import { WORLD_NPCS, getQuestById } from '../shared/npcs.ts';
import { getSkillById } from '../shared/skills.ts';
import type { PlayerEntity } from '../shared/types.ts';
import { SAFE_CITIES } from '../shared/worldMap.ts';

interface QuestsGuildPanelProps {
  player: PlayerEntity;
}

export function QuestsGuildPanel({ player }: QuestsGuildPanelProps) {
  const completedCount = player.completedQuestIds.length;
  const guildCount = player.registeredGuilds.length;

  return (
    <div className="h-full flex flex-col gap-3 text-xs overflow-y-auto touch-pan-y overscroll-contain pr-1">
      {/* Guild & Quest Tracker Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5 border-b border-[#30363d] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 bg-[#0d1117] border border-emerald-500/60 rounded-lg flex items-center justify-center shrink-0">
            <ScrollText className="w-5 h-5 text-amber-300" />
          </div>
          <div className="min-w-0">
            <div className="font-pixel text-sm text-amber-300 truncate">
              Misiones y Gremio · {player.name}
            </div>
            <div className="text-[11px] text-[#8b949e] flex flex-wrap items-center gap-x-2">
              <span className="text-emerald-300 font-mono-num">
                Gremios: {guildCount}/{SAFE_CITIES.length}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-300 font-mono-num">
                Activas: {player.activeQuests.length}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-sky-300 font-mono-num">
                Completadas: {completedCount}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-Column Layout: Active Quests + Guild Registration */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT (7 cols): Misiones Activas */}
        <div className="lg:col-span-7 p-3 bg-[#0d1117] border border-[#b98942]/45 rounded-lg space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-amber-300 flex items-center gap-1.5">
              <ScrollText className="w-4 h-4" />
              <span>Misiones Activas ({player.activeQuests.length})</span>
            </span>
            <span className="text-[10.5px] text-[#8b949e]">
              Habla con el PNJ indicado [G] para entregar
            </span>
          </div>

          {player.activeQuests.length === 0 ? (
            <div className="p-4 bg-[#121826] border border-dashed border-[#30363d] rounded-lg text-center space-y-1.5">
              <div className="text-xs font-semibold text-[#e6edf3]">
                No tienes misiones activas en curso
              </div>
              <p className="text-[11px] text-[#8b949e] leading-relaxed">
                Visita el edificio del <strong>Gremio de Aventureros</strong> o a los maestros de tu clase en cualquier ciudad segura para aceptar nuevos contratos.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {player.activeQuests.map((aq) => {
                const q = getQuestById(aq.questId);
                if (!q) return null;
                const giver = WORLD_NPCS.find((n) => n.questIds.includes(aq.questId));
                const giverCity = giver?.cityId
                  ? SAFE_CITIES.find((c) => c.id === giver.cityId)
                  : null;
                const rewardSkill = getSkillById(q.rewardSkillByClass[player.classId]);
                const pct = Math.max(
                  0,
                  Math.min(100, Math.round((aq.progress / Math.max(1, aq.target)) * 100))
                );

                return (
                  <div
                    key={aq.questId}
                    className={`p-3 rounded-lg border space-y-2 ${
                      aq.completed
                        ? 'bg-emerald-950/25 border-emerald-500/70'
                        : 'bg-[#121826] border-[#30363d]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-semibold text-[#e6edf3]">{q.name}</span>
                          <span className="text-[10px] font-mono-num text-[#8b949e]">
                            Nv.{q.minLevel}+
                          </span>
                        </div>
                        {giver && (
                          <div className="text-[10.5px] text-sky-300 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span>
                              {giver.name}
                              {giverCity ? ` · ${giverCity.name}` : ''}
                            </span>
                          </div>
                        )}
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[10.5px] font-mono-num font-bold shrink-0 ${
                          aq.completed
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#090d14] border border-[#30363d] text-amber-300'
                        }`}
                      >
                        {aq.completed ? '¡Lista para entregar!' : `${aq.progress}/${aq.target}`}
                      </span>
                    </div>

                    <p className="text-[11px] text-[#9fb0c7] leading-relaxed">{q.description}</p>

                    <div className="h-1.5 bg-[#090d14] rounded overflow-hidden">
                      <div
                        className={`h-full transition-[width] duration-150 ${
                          aq.completed ? 'bg-emerald-400' : 'bg-amber-400'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] font-mono-num pt-0.5">
                      <span className="text-amber-300 flex items-center gap-1">
                        <Coins className="w-3 h-3" />
                        {q.rewardXp.toLocaleString()} EXP · {q.rewardGold} Oro
                      </span>
                      {q.rewardEther > 0 && (
                        <span className="text-sky-300">+{q.rewardEther} Áureos</span>
                      )}
                      {rewardSkill && (
                        <span className="text-purple-300 flex items-center gap-1">
                          <Sparkles className="w-3 h-3" />
                          Conjuro: {rewardSkill.name}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT (5 cols): Gremios Registrados & Historial */}
        <div className="lg:col-span-5 flex flex-col gap-3">
          <div className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-emerald-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                <span>Gremios del Continente</span>
              </span>
              <span className="font-mono-num text-[11px] text-emerald-300">
                {guildCount}/{SAFE_CITIES.length}
              </span>
            </div>
            <p className="text-[10.5px] text-[#8b949e] leading-snug">
              Inscríbete con el Maestro del Gremio de cada ciudad segura para desbloquear sus contratos y recompensas.
            </p>

            <div className="space-y-1.5">
              {SAFE_CITIES.map((city) => {
                const registered = player.registeredGuilds.includes(city.id);
                return (
                  <div
                    key={city.id}
                    className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded border ${
                      registered
                        ? 'bg-emerald-950/35 border-emerald-500/55'
                        : 'bg-[#121826] border-[#30363d]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#e6edf3] truncate">
                        {city.name}
                      </div>
                      <div className="text-[10px] font-mono-num text-[#8b949e]">
                        {city.levelRange}
                      </div>
                    </div>
                    {registered ? (
                      <span className="text-[10.5px] font-semibold text-emerald-300 flex items-center gap-1 shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Registrado</span>
                      </span>
                    ) : (
                      <span className="text-[10px] text-[#6e7681] shrink-0">Sin registro</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Completed Quests Summary */}
          <div className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#e6edf3]">Contratos Completados</span>
              <span className="font-mono-num text-[11px] text-sky-300">{completedCount}</span>
            </div>
            {completedCount === 0 ? (
              <div className="text-[11px] text-[#6e7681]">
                Aún no has entregado ninguna misión.
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                {player.completedQuestIds.map((qId) => {
                  const q = getQuestById(qId);
                  return (
                    <span
                      key={qId}
                      className="px-2 py-1 text-[10px] rounded bg-[#161b22] border border-[#30363d] text-emerald-300"
                    >
                      ✓ {q?.name ?? qId}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

import { AlertTriangle, Sword, User } from 'lucide-react';
import { HERO_CLASSES } from '../shared/classes.ts';
import { getDerivedStats } from '../shared/rpgEngine.ts';
import type { PlayerEntity, StatUpgradeKey } from '../shared/types.ts';
import { PixelSpritePreview } from './PixelSpritePreview.tsx';

interface HeroPanelProps {
  player: PlayerEntity;
  onUpgradeStat: (playerId: string, stat: StatUpgradeKey) => void;
}

export function HeroPanel({ player, onUpgradeStat }: HeroPanelProps) {
  const cls = HERO_CLASSES[player.classId];
  const derived = getDerivedStats(player);

  const expPct = Math.max(
    0,
    Math.min(100, (player.xp / Math.max(1, player.xpToNext)) * 100)
  );

  const resourceUpgrades: Array<{
    key: StatUpgradeKey;
    label: string;
    value: string;
    color: string;
    hint: string;
  }> = [
    {
      key: 'hp',
      label: 'Vida',
      value: `${derived.maxHp}`,
      color: 'text-emerald-400',
      hint: `${player.classId === 'vanguard' ? '+24' : '+20'} Vida Máx y Armadura`,
    },
    {
      key: 'mp',
      label: 'Maná',
      value: `${derived.maxMp}`,
      color: 'text-sky-400',
      hint: '+14 Maná Máx y +0.14/s Regen.',
    },
    {
      key: 'energy',
      label: 'Energía',
      value: `${derived.maxEnergy}`,
      color: 'text-amber-400',
      hint: '+10 Energía Máx y +0.6/s Regen.',
    },
  ];

  const attrUpgrades: Array<{
    key: StatUpgradeKey;
    label: string;
    value: number;
    hint: string;
  }> = [
    {
      key: 'str',
      label: 'FUE',
      value: derived.attr.str,
      hint: '+1 FUE (+2.4 Poder Físico, +0.4 Arm.)',
    },
    {
      key: 'agi',
      label: 'AGI',
      value: derived.attr.agi,
      hint: '+1 AGI (+0.6% Crít., +Vel., +Energ.)',
    },
    {
      key: 'int',
      label: 'INT',
      value: derived.attr.int,
      hint: '+1 INT (+2.6 Poder Mágico, +5 Maná)',
    },
  ];

  return (
    <div className="h-full flex flex-col gap-3 text-xs overflow-y-auto touch-pan-y overscroll-contain pr-1">
      {/* Hero Summary Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5 border-b border-[#30363d] shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 bg-[#0d1117] border border-[#b98942]/75 rounded-lg flex items-center justify-center shrink-0">
            <PixelSpritePreview spriteKey={`hero_${player.classId}`} size={38} />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="font-pixel text-sm sm:text-base text-[#e6edf3] truncate">
                {player.name}
              </span>
              <span className="text-[11px] font-semibold text-amber-300">
                Nv.{player.level}
              </span>
            </div>
            <div className="text-[11px] text-[#8b949e] flex flex-wrap items-center gap-x-2">
              <span>{cls.name}</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-300 font-mono-num">{player.gold} Oro</span>
              <span aria-hidden="true">·</span>
              <span className="text-sky-300 font-mono-num">{player.etherCoins} Áureos</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="w-44 space-y-1">
            <div className="flex items-center justify-between text-[10px] font-mono-num text-[#8b949e]">
              <span>Experiencia</span>
              <span>
                {player.xp.toLocaleString()} / {player.xpToNext.toLocaleString()}
              </span>
            </div>
            <div className="h-1.5 bg-[#161b22] rounded overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-[width] duration-150"
                style={{ width: `${expPct}%` }}
              />
            </div>
          </div>

          {player.statPoints > 0 && (
            <div className="px-2.5 py-1 rounded bg-emerald-950/75 border border-emerald-500/70 text-[11px] font-mono-num font-bold text-emerald-300">
              {player.statPoints} pts por asignar
            </div>
          )}
        </div>
      </div>

      {/* Dedicated Hero Stats & Battle Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        {/* LEFT: Atributos y Recursos */}
        <div className="p-3.5 bg-[#0d1117] border border-[#b98942]/50 rounded-lg space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-amber-300 flex items-center gap-1.5">
              <User className="w-4 h-4" />
              <span>Atributos y Recursos</span>
            </span>
            <span className="text-[11px] font-mono-num text-amber-300">
              {player.statPoints > 0 ? `+${player.statPoints} pts disponibles` : '+2 pts/nivel'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {resourceUpgrades.map((r) => (
              <div
                key={r.key}
                title={r.hint}
                className="px-2.5 py-2 bg-[#161b22] border border-[#30363d] rounded flex items-center justify-between gap-1.5"
              >
                <div className="min-w-0">
                  <div className="text-[10px] text-[#8b949e] truncate">{r.label}</div>
                  <div className={`text-sm font-mono-num font-bold ${r.color}`}>
                    {r.value}
                  </div>
                </div>
                {player.statPoints > 0 && (
                  <button
                    type="button"
                    onClick={() => onUpgradeStat(player.id, r.key)}
                    className="w-6 h-6 flex items-center justify-center text-xs font-mono-num font-bold bg-amber-500 text-[#0d1117] rounded hover:bg-amber-400 cursor-pointer shrink-0"
                    title={r.hint}
                  >
                    +
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {attrUpgrades.map((a) => (
              <div
                key={a.key}
                title={a.hint}
                className="px-2.5 py-2 bg-[#161b22] border border-[#30363d] rounded flex items-center justify-between gap-1.5"
              >
                <div>
                  <div className="text-[10px] font-semibold text-[#8b949e]">{a.label}</div>
                  <div className="text-sm font-mono-num font-bold text-[#e6edf3]">
                    {a.value}
                  </div>
                </div>
                {player.statPoints > 0 && (
                  <button
                    type="button"
                    onClick={() => onUpgradeStat(player.id, a.key)}
                    className="w-6 h-6 flex items-center justify-center text-xs font-mono-num font-bold bg-amber-500 text-[#0d1117] rounded hover:bg-amber-400 cursor-pointer shrink-0"
                    title={a.hint}
                  >
                    +
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] pt-2.5 border-t border-[#21262d]">
            <div className="px-2 py-1.5 bg-[#121826] rounded border border-[#21262d] flex justify-between items-center">
              <span className="text-[#8b949e]">Físico</span>
              <span className="font-mono-num font-semibold text-[#e6edf3]">
                {derived.physicalPower}
              </span>
            </div>
            <div className="px-2 py-1.5 bg-[#121826] rounded border border-[#21262d] flex justify-between items-center">
              <span className="text-[#8b949e]">Magia</span>
              <span className="font-mono-num font-semibold text-sky-300">
                {derived.spellPower}
              </span>
            </div>
            <div className="px-2 py-1.5 bg-[#121826] rounded border border-[#21262d] flex justify-between items-center">
              <span className="text-[#8b949e]">Armadura</span>
              <span className="font-mono-num font-semibold text-[#e6edf3]">
                {derived.armor}
              </span>
            </div>
            <div className="px-2 py-1.5 bg-[#121826] rounded border border-[#21262d] flex justify-between items-center">
              <span className="text-[#8b949e]">Crítico</span>
              <span className="font-mono-num font-semibold text-amber-300">
                {Math.round(derived.critChance * 100)}%
              </span>
            </div>
            <div className="px-2 py-1.5 bg-[#121826] rounded border border-[#21262d] flex justify-between items-center">
              <span className="text-[#8b949e]">Regen Maná</span>
              <span className="font-mono-num font-semibold text-sky-400">
                {derived.mpRegen.toFixed(1)}/s
              </span>
            </div>
            <div className="px-2 py-1.5 bg-[#121826] rounded border border-[#21262d] flex justify-between items-center">
              <span className="text-[#8b949e]">Regen Energ.</span>
              <span className="font-mono-num font-semibold text-amber-400">
                {derived.energyRegen.toFixed(1)}/s
              </span>
            </div>
          </div>
        </div>

        {/* RIGHT: Resumen de Batalla */}
        <div className="p-3.5 bg-[#0d1117] border border-[#30363d] rounded-lg space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[#e6edf3] flex items-center gap-1.5">
              <Sword className="w-4 h-4 text-amber-300" />
              <span>Resumen de Batalla</span>
            </span>
            <span className="font-mono-num text-[11px] text-[#8b949e]">
              {player.kills} bajas totales
            </span>
          </div>
          <p className="text-[11px] text-[#9fb0c7] leading-relaxed">
            {cls.role} · {cls.description}
          </p>

          <div className="grid grid-cols-2 gap-2 text-[11px] pt-1 border-t border-[#21262d]">
            <div className="px-2.5 py-2 bg-[#121826] rounded border border-[#21262d] flex justify-between items-center">
              <span className="text-[#8b949e]">Ataque Básico</span>
              <span className="font-mono-num font-semibold text-amber-300 truncate max-w-[110px]">
                {cls.basicAttack.name}
              </span>
            </div>
            <div className="px-2.5 py-2 bg-[#121826] rounded border border-[#21262d] flex justify-between items-center">
              <span className="text-[#8b949e]">Hechizos Aprendidos</span>
              <span className="font-mono-num font-semibold text-sky-300">
                {player.learnedSkills.length}
              </span>
            </div>
            <div className="px-2.5 py-2 bg-[#121826] rounded border border-[#21262d] flex justify-between items-center">
              <span className="text-[#8b949e]">Velocidad</span>
              <span className="font-mono-num font-semibold text-[#e6edf3]">
                {Math.round(derived.moveSpeed)}
              </span>
            </div>
            <div className="px-2.5 py-2 bg-[#121826] rounded border border-[#21262d] flex justify-between items-center">
              <span className="text-[#8b949e]">Escudo Activo</span>
              <span className="font-mono-num font-semibold text-cyan-300">
                {Math.round(player.shield)}
              </span>
            </div>
          </div>

          {player.equipment.weapon && (player.equipment.weapon.durability ?? 1) <= 0 && (
            <div className="px-2.5 py-2 rounded bg-red-950/70 border border-red-500/60 text-[11px] text-red-200 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
              <span>Arma rota: daño reducido -75% hasta reparar en la Herrería.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

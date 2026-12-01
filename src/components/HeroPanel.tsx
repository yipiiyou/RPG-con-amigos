import { AlertTriangle, Backpack, Shield, Sword, User } from 'lucide-react';
import { useState } from 'react';
import {
  HERO_CLASSES,
  RARITY_COLORS,
  RARITY_LABELS,
  ensureItemDurability,
} from '../shared/classes.ts';
import { getQuestById } from '../shared/npcs.ts';
import { getDerivedStats } from '../shared/rpgEngine.ts';
import type {
  Item,
  ItemSlot,
  PlayerEntity,
  StatUpgradeKey,
} from '../shared/types.ts';
import { SAFE_CITIES } from '../shared/worldMap.ts';
import { ItemHoverTooltip } from './ItemHoverTooltip.tsx';
import { PixelSpritePreview } from './PixelSpritePreview.tsx';

interface HeroPanelProps {
  player: PlayerEntity;
  onUpgradeStat: (playerId: string, stat: StatUpgradeKey) => void;
  onUnequipSlot?: (
    playerId: string,
    slot: ItemSlot,
    targetX?: number,
    targetY?: number
  ) => void;
  onOpenInventory?: () => void;
}

const SLOT_META: Array<{ slot: ItemSlot; label: string; hint: string }> = [
  { slot: 'weapon', label: 'Arma', hint: 'Sin arma equipada' },
  { slot: 'shield', label: 'Escudo', hint: 'Sin escudo equipado' },
  { slot: 'helmet', label: 'Casco', hint: 'Sin casco equipado' },
  { slot: 'shoulders', label: 'Hombreras', hint: 'Sin hombreras equipadas' },
  { slot: 'armor', label: 'Armadura', hint: 'Sin armadura equipada' },
  { slot: 'gloves', label: 'Guantes', hint: 'Sin guantes equipados' },
  { slot: 'belt', label: 'Cinturón', hint: 'Sin cinturón equipado' },
  { slot: 'pants', label: 'Pantalones', hint: 'Sin pantalones equipados' },
  { slot: 'boots', label: 'Botas', hint: 'Sin botas equipadas' },
  { slot: 'ring', label: 'Anillo Izq.', hint: 'Sin anillo equipado' },
  { slot: 'ring2', label: 'Anillo Der.', hint: 'Sin segundo anillo' },
  { slot: 'amulet', label: 'Amuleto', hint: 'Sin amuleto equipado' },
];

export function HeroPanel({
  player,
  onUpgradeStat,
  onUnequipSlot,
  onOpenInventory,
}: HeroPanelProps) {
  const cls = HERO_CLASSES[player.classId];
  const derived = getDerivedStats(player);

  const [tooltipState, setTooltipState] = useState<{
    item: Item;
    x: number;
    y: number;
  } | null>(null);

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

  const getSpriteKeyForSlot = (slot: ItemSlot) =>
    slot === 'ring2' ? 'loot_ring' : `loot_${slot}`;

  return (
    <div className="h-full flex flex-col gap-3 text-xs overflow-y-auto max-h-[76vh] pr-1">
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

      {/* Clean 2-Column Layout with Internal Scroll (zero overlap) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        {/* LEFT COLUMN: All 12 Equipment Slots Stacked Cleanly */}
        <div className="p-3 bg-[#0d1117] border border-[#b98942]/50 rounded-lg flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-amber-300 flex items-center gap-1.5">
              <Shield className="w-4 h-4" />
              Equipo Equipado (12 Ranuras)
            </span>
            {onOpenInventory && (
              <button
                type="button"
                onClick={onOpenInventory}
                className="px-2.5 py-1 text-[11px] font-semibold bg-[#161b22] hover:bg-[#21262d] border border-[#30363d] hover:border-amber-400/70 text-amber-200 rounded flex items-center gap-1.5 cursor-pointer"
              >
                <Backpack className="w-3.5 h-3.5" />
                <span>Ir a Inventario [I]</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 gap-2">
            {SLOT_META.map(({ slot, label, hint }) => {
              const item = player.equipment[slot];
              const dur = item ? ensureItemDurability(item) : null;
              const durVal = dur?.durability ?? 100;
              const maxDurVal = Math.max(1, dur?.maxDurability ?? 100);
              const durPct = dur
                ? Math.max(0, Math.min(100, Math.round((durVal / maxDurVal) * 100)))
                : 100;
              const isBroken = Boolean(dur && durVal <= 0);

              return (
                <div
                  key={slot}
                  onMouseEnter={(e) => {
                    if (item) {
                      setTooltipState({ item, x: e.clientX, y: e.clientY });
                    }
                  }}
                  onMouseMove={(e) => {
                    if (item) {
                      setTooltipState({ item, x: e.clientX, y: e.clientY });
                    }
                  }}
                  onMouseLeave={() => setTooltipState(null)}
                  className={`flex items-center gap-2.5 p-2 rounded border transition-colors ${
                    item
                      ? isBroken
                        ? 'bg-red-950/30 border-red-500/80'
                        : 'bg-[#121826] border-[#30363d] hover:border-amber-400/65'
                      : 'bg-[#090d14] border-dashed border-[#30363d]'
                  }`}
                >
                  <div
                    className="w-9 h-9 bg-[#161b22] border rounded flex items-center justify-center shrink-0"
                    style={{
                      borderColor: isBroken
                        ? '#ef4444'
                        : item
                        ? RARITY_COLORS[item.rarity]
                        : '#30363d',
                    }}
                  >
                    <PixelSpritePreview spriteKey={getSpriteKeyForSlot(slot)} size={26} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    {item && dur ? (
                      <>
                        <div className="flex items-center gap-1.5">
                          <span
                            className="text-xs font-semibold truncate"
                            style={{ color: RARITY_COLORS[item.rarity] }}
                          >
                            {item.name}
                          </span>
                          {(item.enchantLevel ?? 0) > 0 && (
                            <span className="text-[9.5px] font-mono-num px-1 rounded bg-purple-950/80 border border-purple-400/50 text-purple-200 shrink-0">
                              +{item.enchantLevel}
                            </span>
                          )}
                          {isBroken && (
                            <span className="text-[9px] font-bold px-1 rounded bg-red-900/90 text-red-200 flex items-center gap-0.5 shrink-0">
                              <AlertTriangle className="w-2.5 h-2.5" />
                              ROTA
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-[#8b949e] truncate flex items-center justify-between gap-2">
                          <span className="truncate">
                            {label} · {RARITY_LABELS[item.rarity]}
                          </span>
                          <span
                            className={`font-mono-num shrink-0 ${
                              isBroken
                                ? 'text-red-400 font-bold'
                                : durPct <= 25
                                ? 'text-amber-300'
                                : 'text-[#8b949e]'
                            }`}
                          >
                            {dur.durability}/{dur.maxDurability}
                          </span>
                        </div>
                        <div className="h-1 bg-[#090d14] rounded overflow-hidden">
                          <div
                            className={`h-full ${
                              isBroken
                                ? 'bg-red-500'
                                : durPct <= 25
                                ? 'bg-amber-400'
                                : 'bg-emerald-500/80'
                            }`}
                            style={{ width: `${durPct}%` }}
                          />
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="text-xs font-semibold text-[#8b949e]">{label}</div>
                        <div className="text-[10px] text-[#6e7681]">{hint}</div>
                      </>
                    )}
                  </div>
                  {item && onUnequipSlot && (
                    <button
                      type="button"
                      onClick={() => onUnequipSlot(player.id, slot)}
                      className="px-2 py-1 text-[10.5px] bg-[#161b22] hover:bg-[#21262d] border border-[#30363d] text-[#c9d1d9] rounded cursor-pointer shrink-0"
                      title="Guardar en la mochila"
                    >
                      Quitar
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN: Resumen de Batalla on Top + Attributes + Guilds & Quests */}
        <div className="flex flex-col gap-3">
          {/* Resumen de Batalla */}
          <div className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#e6edf3] flex items-center gap-1.5">
                <Sword className="w-3.5 h-3.5 text-amber-300" />
                Resumen de Batalla
              </span>
              <span className="font-mono-num text-[11px] text-[#8b949e]">
                {player.kills} bajas
              </span>
            </div>
            <p className="text-[11px] text-[#9fb0c7] leading-relaxed">
              {cls.role} · {cls.description}
            </p>
            {player.equipment.weapon && (player.equipment.weapon.durability ?? 1) <= 0 && (
              <div className="px-2 py-1 rounded bg-red-950/70 border border-red-500/60 text-[10.5px] text-red-200 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-red-400" />
                <span>Arma rota: daño reducido -75% hasta reparar en la Herrería.</span>
              </div>
            )}
          </div>

          {/* Full Attribute & Derived Stats Breakdown */}
          <div className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg space-y-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#e6edf3] flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-amber-300" />
                  Atributos y Recursos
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

          <div className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#e6edf3]">Gremios Registrados</span>
              <span className="font-mono-num text-emerald-300">
                {player.registeredGuilds.length}/{SAFE_CITIES.length}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SAFE_CITIES.map((city) => {
                const registered = player.registeredGuilds.includes(city.id);
                return (
                  <span
                    key={city.id}
                    className={`px-2 py-1 text-[10.5px] rounded border ${
                      registered
                        ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-200'
                        : 'bg-[#161b22] border-[#30363d] text-[#6e7681]'
                    }`}
                  >
                    {registered ? '✓ ' : ''}
                    {city.name}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#e6edf3]">Misiones Activas</span>
              <span className="font-mono-num text-[11px] text-amber-300">
                {player.activeQuests.length}
              </span>
            </div>
            {player.activeQuests.length === 0 ? (
              <div className="text-[11px] text-[#6e7681] leading-relaxed">
                Habla con maestros y gremios en las ciudades para aceptar misiones y aprender nuevos conjuros.
              </div>
            ) : (
              <div className="space-y-1.5">
                {player.activeQuests.map((aq) => {
                  const q = getQuestById(aq.questId);
                  if (!q) return null;
                  return (
                    <div
                      key={aq.questId}
                      className="flex items-center justify-between px-2.5 py-2 bg-[#161b22] border border-[#30363d] rounded text-[11px]"
                    >
                      <span className="truncate text-[#e6edf3]">{q.name}</span>
                      <span
                        className={`font-mono-num font-semibold shrink-0 ml-2 ${
                          aq.completed ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {aq.completed ? '¡Lista!' : `${aq.progress}/${aq.target}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {tooltipState && (
        <ItemHoverTooltip
          item={tooltipState.item}
          x={tooltipState.x}
          y={tooltipState.y}
          playerClassId={player.classId}
          playerLevel={player.level}
        />
      )}
    </div>
  );
}

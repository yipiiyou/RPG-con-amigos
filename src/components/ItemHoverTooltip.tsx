import { AlertTriangle, FlaskConical, Shield, Sparkles } from 'lucide-react';
import {
  POTION_META,
  RARITY_COLORS,
  RARITY_LABELS,
  ensureItemDurability,
  getItemGoldPrice,
  getItemGridDimensions,
  getItemPowerScore,
  getItemSellGold,
  isHeavyShieldItem,
} from '../shared/classes.ts';
import type { HeroClassId, Item, ItemSlot } from '../shared/types.ts';

interface ItemHoverTooltipProps {
  item: Item;
  x: number;
  y: number;
  playerClassId?: HeroClassId;
  playerLevel?: number;
  showBuyPrice?: boolean;
  equippedCompareItem?: Item | null;
}

export const SLOT_LABELS: Record<ItemSlot, string> = {
  weapon: 'Arma',
  shield: 'Escudo',
  helmet: 'Casco',
  shoulders: 'Hombreras',
  armor: 'Armadura',
  gloves: 'Guantes',
  belt: 'Cinturón',
  pants: 'Pantalones',
  boots: 'Botas',
  ring: 'Anillo Izq.',
  ring2: 'Anillo Der.',
  amulet: 'Amuleto',
};

const CLASS_LABELS: Record<HeroClassId | 'all', string> = {
  knight: 'Caballero',
  vanguard: 'Cab. Pesado',
  mage: 'Mago',
  healer: 'Sanador',
  all: 'Todas las clases',
};

function DiffBadge({ diff }: { diff: number | null }) {
  if (diff === null || diff === 0) return null;
  if (diff > 0) {
    return (
      <span className="ml-1 text-[9.5px] font-bold text-emerald-400">
        +{diff} ▲
      </span>
    );
  }
  return (
    <span className="ml-1 text-[9.5px] font-bold text-red-400">
      {diff} ▼
    </span>
  );
}

export function ItemHoverTooltip({
  item,
  x,
  y,
  playerClassId,
  playerLevel,
  showBuyPrice = false,
  equippedCompareItem,
}: ItemHoverTooltipProps) {
  const isPotion = item.itemKind === 'potion' && Boolean(item.potionKind);
  const potMeta = item.potionKind ? POTION_META[item.potionKind] : null;
  const dims = getItemGridDimensions(item);
  const borderColor = isPotion && potMeta ? potMeta.color : RARITY_COLORS[item.rarity];

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
  const tooltipW = 286;
  const estH = isPotion ? 160 : 285;
  const left = x + 16 + tooltipW > vw - 8 ? Math.max(8, x - tooltipW - 12) : x + 16;
  const top = y + 14 + estH > vh - 8 ? Math.max(8, vh - estH - 12) : y + 14;

  const canEquipClass =
    !item.classRestriction ||
    item.classRestriction === 'all' ||
    !playerClassId ||
    item.classRestriction === playerClassId;
  const reqLv = item.requiredLevel ?? item.level;
  const meetsLevel = playerLevel === undefined || playerLevel >= reqLv;

  const buyPrice = showBuyPrice ? getItemGoldPrice(item) : null;
  const sellGold = getItemSellGold(item);
  const itemScore = isPotion ? 0 : getItemPowerScore(item);
  const eqScore = equippedCompareItem ? getItemPowerScore(equippedCompareItem) : null;
  const scoreDiff = eqScore !== null ? itemScore - eqScore : null;

  const dur = isPotion ? null : ensureItemDurability(item);
  const durVal = dur?.durability ?? 100;
  const maxDurVal = Math.max(1, dur?.maxDurability ?? 100);
  const durPct = dur ? Math.max(0, Math.min(100, Math.round((durVal / maxDurVal) * 100))) : 100;
  const isBroken = Boolean(dur && durVal <= 0);
  const isHeavyShield = !isPotion && item.slot === 'shield' && isHeavyShieldItem(item);

  const cmp = equippedCompareItem ?? null;
  const statRows: Array<{ label: string; val: number; cmpVal: number | null; color: string }> = [
    {
      label: 'Poder',
      val: item.powerBonus,
      cmpVal: cmp ? cmp.powerBonus : null,
      color: 'text-amber-200',
    },
    {
      label: 'Armadura',
      val: item.armorBonus,
      cmpVal: cmp ? cmp.armorBonus : null,
      color: 'text-sky-200',
    },
    {
      label: 'FUE',
      val: item.stats.str ?? 0,
      cmpVal: cmp ? (cmp.stats.str ?? 0) : null,
      color: 'text-red-200',
    },
    {
      label: 'AGI',
      val: item.stats.agi ?? 0,
      cmpVal: cmp ? (cmp.stats.agi ?? 0) : null,
      color: 'text-emerald-200',
    },
    {
      label: 'INT',
      val: item.stats.int ?? 0,
      cmpVal: cmp ? (cmp.stats.int ?? 0) : null,
      color: 'text-cyan-200',
    },
    {
      label: 'VIT',
      val: item.stats.vit ?? 0,
      cmpVal: cmp ? (cmp.stats.vit ?? 0) : null,
      color: 'text-lime-200',
    },
  ].filter((row) => row.val > 0 || (row.cmpVal !== null && row.cmpVal > 0));

  return (
    <div
      className="fixed z-[80] pointer-events-none w-[286px] bg-[#080c14]/98 border-2 rounded-lg p-2.5 shadow-[0_12px_36px_rgba(0,0,0,0.92)] space-y-1.5 text-[11px]"
      style={{ left, top, borderColor }}
    >
      <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-1.5">
        <div className="min-w-0">
          <div className="font-semibold leading-snug flex items-center gap-1" style={{ color: borderColor }}>
            {isPotion ? (
              <FlaskConical className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">
              {item.name}
              {isPotion && (item.quantity ?? 1) > 1 ? ` ×${item.quantity}` : ''}
            </span>
          </div>
          <div className="text-[10px] text-[#8b949e] font-mono-num">
            {isPotion
              ? `Consumible · ${dims.w}×${dims.h} celda`
              : `${RARITY_LABELS[item.rarity]} · ${SLOT_LABELS[item.slot]} · Nv.${item.level}`}
          </div>
        </div>
        {!isPotion && (item.enchantLevel ?? 0) > 0 && (
          <span className="px-1 py-0.5 rounded bg-purple-950/90 border border-purple-400/60 text-[9px] font-mono-num font-bold text-purple-200 shrink-0">
            +{item.enchantLevel}
          </span>
        )}
      </div>

      {isPotion && potMeta ? (
        <div className="space-y-1">
          <p className="text-[#c9d1d9] leading-snug">{potMeta.description}</p>
          <div className="flex items-center justify-between text-[10px] font-mono-num text-[#8b949e] pt-1 border-t border-white/10">
            <span>Cantidad: ×{item.quantity ?? 1}</span>
            <span className="text-amber-300">Valor: {potMeta.goldCost} Oro</span>
          </div>
        </div>
      ) : (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono-num gap-1">
            <span className={canEquipClass ? 'text-[#c9d1d9]' : 'text-red-400 font-semibold'}>
              {CLASS_LABELS[item.classRestriction ?? 'all']}
            </span>
            <span className={meetsLevel ? 'text-emerald-300' : 'text-red-400 font-semibold'}>
              Req. Nv.{reqLv}
            </span>
            <span className="text-[#8b949e]">
              {dims.w}×{dims.h}
            </span>
          </div>

          {isHeavyShield && (
            <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-950/60 border border-amber-500/40 text-[9.5px] text-amber-200">
              <Shield className="w-3 h-3 shrink-0 text-amber-300" />
              <span>Escudo Pesado · +100% Durabilidad y Guardia Reforzada</span>
            </div>
          )}

          {isBroken && (
            <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-950/85 border border-red-500/75 text-[10px] font-bold text-red-300">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>
                {item.slot === 'weapon'
                  ? 'ROTA (-75% Daño y Poder) · Repara en Herrería'
                  : 'DURABILIDAD AGOTADA'}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-0.5 text-[10.5px] font-mono-num bg-[#0e1422] border border-[#222b3a] rounded p-1.5">
            {statRows.map((row) => {
              const diff = row.cmpVal !== null ? row.val - row.cmpVal : null;
              return (
                <div key={row.label} className="flex items-center justify-between">
                  <span className={row.val > 0 ? row.color : 'text-[#6e7681]'}>
                    +{row.val} {row.label}
                  </span>
                  {diff !== null && (
                    <span
                      className={`text-[9.5px] font-bold ${
                        diff > 0
                          ? 'text-emerald-400'
                          : diff < 0
                          ? 'text-red-400'
                          : 'text-[#6e7681]'
                      }`}
                    >
                      {diff > 0 ? `+${diff} ▲` : diff < 0 ? `${diff} ▼` : '='}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {item.enchantments && item.enchantments.length > 0 && (
            <div className="space-y-0.5">
              {item.enchantments.map((enc, idx) => (
                <div key={`${enc.id}_${idx}`} className="text-[10px] text-sky-300 leading-tight">
                  ◆ {enc.label}
                </div>
              ))}
            </div>
          )}

          {dur && (
            <div className="space-y-0.5 pt-0.5">
              <div className="flex items-center justify-between text-[9.5px] font-mono-num">
                <span className="text-[#8b949e]">Durabilidad</span>
                <span
                  className={
                    isBroken
                      ? 'text-red-400 font-bold'
                      : durPct <= 25
                      ? 'text-amber-300 font-semibold'
                      : 'text-emerald-300'
                  }
                >
                  {dur.durability}/{dur.maxDurability} ({durPct}%)
                </span>
              </div>
              <div className="h-1 bg-[#161b22] rounded overflow-hidden">
                <div
                  className={`h-full ${
                    isBroken
                      ? 'bg-red-500'
                      : durPct <= 25
                      ? 'bg-amber-400'
                      : 'bg-emerald-400'
                  }`}
                  style={{ width: `${durPct}%` }}
                />
              </div>
            </div>
          )}

          {equippedCompareItem && (
            <div className="text-[9.5px] text-[#8b949e] truncate">
              Comparando vs: <span className="text-[#c9d1d9]">{equippedCompareItem.name}</span>
            </div>
          )}

          <div className="flex items-center justify-between text-[10px] font-mono-num pt-1 border-t border-white/10">
            {buyPrice ? (
              <span className="text-amber-300 font-semibold">
                Compra: {buyPrice.gold} Oro
                {buyPrice.etherCoins > 0 ? ` · ${buyPrice.etherCoins} Áur.` : ''}
              </span>
            ) : (
              <span className="text-amber-300">Venta: {sellGold} Oro</span>
            )}
            {scoreDiff !== null ? (
              <span className="font-bold text-[#c9d1d9]">
                Índice {itemScore}
                <DiffBadge diff={scoreDiff} />
              </span>
            ) : (
              <span className="text-[#8b949e]">Índice {itemScore}</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

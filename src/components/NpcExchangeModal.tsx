import {
  ArrowLeftRight,
  BedDouble,
  BookOpen,
  Coins,
  FlaskConical,
  Hammer,
  Lock,
  ScrollText,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Swords,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  CRAFTING_MATERIALS,
  CRAFTING_RECIPES,
  MAX_INVENTORY_SPACE,
  POTION_META,
  RARITY_COLORS,
  RARITY_LABELS,
  ensureItemDurability,
  getArmorerShopStock,
  getBlacksmithForgeInfo,
  getEnchantCost,
  getItemGoldPrice,
  getItemRepairCost,
  getPlayerTotalRepairCost,
  getUsedInventorySpace,
} from '../shared/classes.ts';
import {
  EXCHANGE_GOLD_PER_ETHER,
  getNpcShopSkills,
  getQuestById,
} from '../shared/npcs.ts';
import { getSkillById, getSkillPurchaseCost, TIER_COLORS } from '../shared/skills.ts';
import type {
  HeroClassId,
  Item,
  ItemSlot,
  NpcDefinition,
  PlayerEntity,
  PotionKind,
} from '../shared/types.ts';
import { SAFE_CITIES } from '../shared/worldMap.ts';
import { ItemHoverTooltip, SLOT_LABELS } from './ItemHoverTooltip.tsx';
import { PixelSpritePreview } from './PixelSpritePreview.tsx';

interface NpcExchangeModalProps {
  npc: NpcDefinition;
  player: PlayerEntity;
  allPlayers: PlayerEntity[];
  onClose: () => void;
  onRest: () => void;
  onRegisterGuild: (npcId: string) => void;
  onAcceptQuest: (npcId: string, questId: string) => void;
  onCompleteQuest: (npcId: string, questId: string) => void;
  onBuySkill: (npcId: string, skillId: string) => void;
  onBuyNpcItem: (npcId: string, itemIndex: number) => void;
  onBuyPotion: (kind: PotionKind) => void;
  onCraftRecipe: (npcId: string, recipeId: string) => void;
  onEnchantEquipped: (slot: ItemSlot) => void;
  onRepairItem: (
    npcId: string,
    target: { kind: 'equipped'; slot: ItemSlot } | { kind: 'inventory'; itemId: string }
  ) => void;
  onRepairAll: (npcId: string) => void;
  onSellInventoryItem: (itemId: string) => void;
  onExchangeCurrency: (direction: 'gold_to_ether' | 'ether_to_gold', amount: number) => void;
  onTradePlayer: (targetPlayerId: string, etherCoins: number) => void;
}

type ModalTab =
  | 'blacksmith_repair'
  | 'blacksmith_forge'
  | 'merchant_trade'
  | 'merchant_exchange'
  | 'merchant_quests'
  | 'guild_quests'
  | 'guild_skills'
  | 'guild_alchemy';

const CLASS_TAG: Record<HeroClassId | 'all', string> = {
  knight: 'Caballero',
  vanguard: 'Cab. Pesado',
  mage: 'Mago',
  healer: 'Sanador',
  all: 'Todas',
};

const ALL_EQUIP_SLOTS: ItemSlot[] = [
  'weapon',
  'shield',
  'helmet',
  'shoulders',
  'armor',
  'gloves',
  'belt',
  'pants',
  'boots',
  'ring',
  'ring2',
  'amulet',
];

export function NpcExchangeModal({
  npc,
  player,
  allPlayers,
  onClose,
  onRest,
  onRegisterGuild,
  onAcceptQuest,
  onCompleteQuest,
  onBuySkill,
  onBuyNpcItem,
  onBuyPotion,
  onCraftRecipe,
  onEnchantEquipped,
  onRepairItem,
  onRepairAll,
  onSellInventoryItem,
  onExchangeCurrency,
  onTradePlayer,
}: NpcExchangeModalProps) {
  const isAmbient = npc.role === 'villager' || npc.role === 'guard';
  const isBlacksmith = npc.role === 'armorer';
  const isMerchant = npc.role === 'exchange_broker' || npc.role === 'innkeeper';

  const defaultTab: ModalTab = isBlacksmith
    ? 'blacksmith_repair'
    : isMerchant
    ? 'merchant_trade'
    : 'guild_quests';

  const [lineIndex, setLineIndex] = useState(0);
  const [tab, setTab] = useState<ModalTab>(defaultTab);
  const [gearFilter, setGearFilter] = useState<'all' | 'mine'>('mine');
  const [selectedRepair, setSelectedRepair] = useState<
    { kind: 'equipped'; slot: ItemSlot } | { kind: 'inventory'; itemId: string } | null
  >(null);
  const [tradeAmount, setTradeAmount] = useState(1);
  const [hoverTip, setHoverTip] = useState<{
    item: Item;
    x: number;
    y: number;
    showBuy?: boolean;
    compare?: Item | null;
  } | null>(null);

  const shopSkills = getNpcShopSkills(npc, player);
  const armorerStock = isBlacksmith ? getArmorerShopStock(npc.id, player.level) : [];
  const forgeInfo = getBlacksmithForgeInfo(npc.id);
  const totalRepairCost = getPlayerTotalRepairCost(player);
  const otherPlayers = allPlayers.filter((pl) => pl.id !== player.id);
  const ambientLines =
    npc.ambientLines && npc.ambientLines.length > 0 ? npc.ambientLines : [npc.greeting];
  const currentAmbientLine = ambientLines[lineIndex % ambientLines.length];
  const npcCity = npc.cityId ? SAFE_CITIES.find((c) => c.id === npc.cityId) : null;
  const isCityGuildRegistered = !npc.cityId || player.registeredGuilds.includes(npc.cityId);

  const forgeRecipes = CRAFTING_RECIPES.filter((r) => r.category === 'forge');
  const alchemyRecipes = CRAFTING_RECIPES.filter((r) => r.category === 'alchemy');
  const showSkillTomesTab =
    !isBlacksmith &&
    !isMerchant &&
    (npc.role === 'knight_master' ||
      npc.role === 'vanguard_master' ||
      npc.role === 'mage_master' ||
      npc.role === 'healer_master' ||
      npc.role === 'chronicle_sage' ||
      shopSkills.length > 0);
  const showAlchemyTab =
    !isBlacksmith &&
    (npc.role === 'healer_master' ||
      npc.role === 'chronicle_sage' ||
      npc.role === 'innkeeper');

  const roleHeaderLabel = isBlacksmith
    ? 'Herrería · Forja, Mejora y Reparación'
    : isMerchant
    ? npc.role === 'innkeeper'
      ? 'Posada y Provisiones'
      : 'Mercader · Compra, Venta e Intercambio'
    : npc.role === 'guild_registrar'
    ? 'Gremio de Aventureros'
    : 'Maestría y Contratos';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/78 flex items-center justify-center p-1.5 sm:p-4 touch-none"
      onTouchStart={(e) => e.stopPropagation()}
      onClick={onClose}
    >
      <div
        className="bg-[#0b1018] border-2 border-[#b98942]/70 rounded-xl max-w-4xl w-full h-[min(92dvh,780px)] flex flex-col overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.9)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Header */}
        <div className="flex items-start justify-between gap-3 px-4 sm:px-5 py-3 bg-[#101622] border-b border-[#30363d] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-lg bg-[#0d1117] border border-[#30363d] flex items-center justify-center shrink-0">
              <PixelSpritePreview spriteKey={npc.spriteKey} size={36} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-pixel text-sm text-amber-400 truncate">{npc.name}</span>
                <span className="text-[10.5px] text-sky-300 font-semibold">{roleHeaderLabel}</span>
              </div>
              <div className="text-xs text-[#8b949e] flex flex-wrap items-center gap-x-2">
                <span>{npc.title}</span>
                <span aria-hidden="true">·</span>
                <span className="text-amber-300 font-mono-num">{player.gold} Oro</span>
                <span aria-hidden="true">·</span>
                <span className="text-sky-300 font-mono-num">{player.etherCoins} Áureos</span>
              </div>
              <p className="text-[11px] text-[#c9d1d9] mt-0.5 italic truncate">«{npc.greeting}»</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isAmbient && npc.canRest && (
              <button
                type="button"
                onClick={onRest}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
                title="Descansar para restaurar 100% Vida, Maná y Energía"
              >
                <BedDouble className="w-3.5 h-3.5" />
                <span>Descansar (100%)</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded bg-[#0d1117] border border-[#30363d] hover:border-red-400 text-[#e6edf3] cursor-pointer"
              aria-label="Cerrar diálogo"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Ambient Citizen / Guard View */}
        {isAmbient ? (
          <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y overscroll-contain p-3 sm:p-5 space-y-4">
            <div className="p-4 bg-[#0d1117] border border-[#30363d] rounded-lg space-y-3">
              <div className="text-[11px] font-mono-num uppercase tracking-wider text-amber-400">
                {npc.role === 'guard' ? 'Centinela de la Ciudad' : 'Vecino de la Ciudad'}
              </div>
              <p className="text-sm text-[#e6edf3] leading-relaxed italic">«{currentAmbientLine}»</p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#21262d]">
                <span className="text-[11px] text-[#8b949e]">
                  Entra a la Posada, Herrería, Mercado, Gremio o Sagrario de esta ciudad según el servicio que necesites.
                </span>
                {ambientLines.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setLineIndex((i) => (i + 1) % ambientLines.length)}
                    className="px-3 py-1.5 text-xs font-semibold bg-[#21262d] hover:bg-[#30363d] border border-[#30363d] text-[#e6edf3] rounded cursor-pointer"
                  >
                    Otro comentario ({(lineIndex % ambientLines.length) + 1}/{ambientLines.length})
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : isBlacksmith ? (
          /* ================= DEDICATED BLACKSMITH WINDOW ================= */
          <>
            <div className="px-4 sm:px-5 py-2 bg-[#0d1117] border-b border-[#21262d] shrink-0">
              <div className="flex flex-wrap gap-1 p-1 bg-[#161b22] border border-[#30363d] rounded-lg">
                <button
                  type="button"
                  onClick={() => setTab('blacksmith_repair')}
                  className={`flex-1 min-w-[140px] flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                    tab === 'blacksmith_repair'
                      ? 'bg-amber-500 text-[#0d1117]'
                      : 'text-[#8b949e] hover:text-[#e6edf3]'
                  }`}
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>Reparar y Encantar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('blacksmith_forge')}
                  className={`flex-1 min-w-[140px] flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                    tab === 'blacksmith_forge'
                      ? 'bg-amber-500 text-[#0d1117]'
                      : 'text-[#8b949e] hover:text-[#e6edf3]'
                  }`}
                >
                  <Hammer className="w-3.5 h-3.5" />
                  <span>Armería y Forja Nv.{forgeInfo.forgeLevel}</span>
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y overscroll-contain p-3 sm:p-5 space-y-4">
              {tab === 'blacksmith_repair' && (
                <div className="space-y-4">
                  {/* Blacksmith Repair Station */}
                  <div className="p-3 bg-[#0d1117] border border-amber-500/45 rounded-lg space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                        <Wrench className="w-3.5 h-3.5" />
                        <span>Reparación de Equipo · Forja Nivel {forgeInfo.forgeLevel}</span>
                      </div>
                      <button
                        type="button"
                        disabled={totalRepairCost <= 0 || player.gold < totalRepairCost}
                        onClick={() => onRepairAll(npc.id)}
                        className="px-3 py-1 text-[11px] font-mono-num font-bold bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#0d1117] rounded cursor-pointer"
                      >
                        {totalRepairCost > 0
                          ? `Reparar todo el equipo (${totalRepairCost} Oro)`
                          : 'Todo el equipo al 100%'}
                      </button>
                    </div>

                    {(() => {
                      const damagedEntries: Array<{
                        key: string;
                        label: string;
                        item: Item;
                        cost: number;
                        target:
                          | { kind: 'equipped'; slot: ItemSlot }
                          | { kind: 'inventory'; itemId: string };
                      }> = [];

                      for (const s of ALL_EQUIP_SLOTS) {
                        const eq = player.equipment[s];
                        if (eq) {
                          const c = getItemRepairCost(eq);
                          if (c > 0) {
                            damagedEntries.push({
                              key: `eq_${s}`,
                              label: `Equipado · ${SLOT_LABELS[s]}`,
                              item: eq,
                              cost: c,
                              target: { kind: 'equipped', slot: s },
                            });
                          }
                        }
                      }
                      for (const bagIt of player.inventory) {
                        if (bagIt.itemKind === 'potion') continue;
                        const c = getItemRepairCost(bagIt);
                        if (c > 0) {
                          damagedEntries.push({
                            key: `inv_${bagIt.id}`,
                            label: `Mochila · ${SLOT_LABELS[bagIt.slot]}`,
                            item: bagIt,
                            cost: c,
                            target: { kind: 'inventory', itemId: bagIt.id },
                          });
                        }
                      }

                      if (damagedEntries.length === 0) {
                        return (
                          <div className="text-[11px] text-[#8b949e]">
                            Tus armas, escudos y armaduras están en perfecto estado.
                          </div>
                        );
                      }

                      const activeEntry =
                        damagedEntries.find((e) =>
                          selectedRepair?.kind === 'equipped'
                            ? e.target.kind === 'equipped' &&
                              e.target.slot === selectedRepair.slot
                            : selectedRepair?.kind === 'inventory'
                            ? e.target.kind === 'inventory' &&
                              e.target.itemId === selectedRepair.itemId
                            : false
                        ) ?? damagedEntries[0];

                      return (
                        <div className="space-y-2">
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-40 overflow-y-auto">
                            {damagedEntries.map((entry) => {
                              const dur = ensureItemDurability(entry.item);
                              const durVal = dur.durability ?? 100;
                              const maxDurVal = Math.max(1, dur.maxDurability ?? 100);
                              const pct = Math.max(
                                0,
                                Math.min(100, Math.round((durVal / maxDurVal) * 100))
                              );
                              const isSel = activeEntry.key === entry.key;
                              return (
                                <button
                                  key={entry.key}
                                  type="button"
                                  onClick={() => setSelectedRepair(entry.target)}
                                  className={`text-left p-2 rounded border transition-colors cursor-pointer ${
                                    isSel
                                      ? 'bg-amber-950/40 border-amber-400'
                                      : 'bg-[#161b22] border-[#30363d] hover:border-amber-400/60'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1">
                                    <span
                                      className="text-[11px] font-semibold truncate"
                                      style={{ color: RARITY_COLORS[entry.item.rarity] }}
                                    >
                                      {entry.item.name}
                                    </span>
                                    <span className="text-[10px] font-mono-num text-amber-300 shrink-0">
                                      {entry.cost}g
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between text-[9.5px] text-[#8b949e] mt-0.5">
                                    <span>{entry.label}</span>
                                    <span className={durVal <= 0 ? 'text-red-400 font-bold' : ''}>
                                      {durVal}/{maxDurVal}
                                    </span>
                                  </div>
                                  <div className="h-1 bg-[#090d14] rounded overflow-hidden mt-1">
                                    <div
                                      className={`h-full ${
                                        durVal <= 0 ? 'bg-red-500' : 'bg-amber-400'
                                      }`}
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                </button>
                              );
                            })}
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#21262d]">
                            <span className="text-[11px] text-[#c9d1d9] truncate">
                              Seleccionado:{' '}
                              <strong className="text-amber-300">{activeEntry.item.name}</strong>
                            </span>
                            <button
                              type="button"
                              disabled={player.gold < activeEntry.cost}
                              onClick={() => onRepairItem(npc.id, activeEntry.target)}
                              className="px-3 py-1 text-[11px] font-mono-num font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded cursor-pointer shrink-0"
                            >
                              Reparar objeto seleccionado ({activeEntry.cost} Oro)
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Enchant Equipped Gear */}
                  <div className="p-3 bg-[#0d1117] border border-purple-500/40 rounded-lg space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-purple-300">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Encantar Equipo Equipado (+1 a +5)</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      {ALL_EQUIP_SLOTS.map((slot) => {
                        const item = player.equipment[slot];
                        const slotLabel = SLOT_LABELS[slot];
                        const cost = item ? getEnchantCost(item) : null;
                        const maxed = item ? (item.enchantLevel ?? 0) >= 5 : false;
                        const canEnchant =
                          Boolean(item && cost && !maxed) &&
                          player.gold >= (cost?.gold ?? Infinity) &&
                          player.etherCoins >= (cost?.etherCoins ?? Infinity);

                        return (
                          <div
                            key={slot}
                            onMouseEnter={(e) => {
                              if (item) setHoverTip({ item, x: e.clientX, y: e.clientY });
                            }}
                            onMouseMove={(e) => {
                              if (item) setHoverTip({ item, x: e.clientX, y: e.clientY });
                            }}
                            onMouseLeave={() => setHoverTip(null)}
                            className="p-2 bg-[#161b22] border border-[#30363d] hover:border-purple-400/60 rounded flex flex-col justify-between gap-2"
                          >
                            {item ? (
                              <>
                                <div>
                                  <div
                                    className="text-xs font-semibold truncate"
                                    style={{ color: RARITY_COLORS[item.rarity] }}
                                  >
                                    {item.name}
                                  </div>
                                  <div className="text-[10px] text-[#8b949e] truncate">
                                    {slotLabel} · Nivel Encanto: {item.enchantLevel ?? 0}/5
                                  </div>
                                </div>
                                {maxed ? (
                                  <span className="text-[10px] font-semibold text-purple-300 text-center py-1">
                                    Encantamiento Máximo ★+5
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={!canEnchant}
                                    onClick={() => onEnchantEquipped(slot)}
                                    className="w-full py-1 text-[10px] font-mono-num font-bold bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white rounded cursor-pointer"
                                  >
                                    Encantar ({cost?.gold} Oro
                                    {cost && cost.etherCoins > 0 ? ` + ${cost.etherCoins} Áur.` : ''})
                                  </button>
                                )}
                              </>
                            ) : (
                              <div className="text-xs text-[#6e7681]">{slotLabel}: Sin equipo</div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {tab === 'blacksmith_forge' && (
                <div className="space-y-4">
                  {/* Monster-Part Forging Recipes */}
                  <div className="space-y-2.5">
                    <div className="p-2.5 bg-[#0d1117] border border-amber-500/45 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <Hammer className="w-4 h-4 text-amber-400" />
                        <span className="font-semibold text-[#e6edf3]">
                          Nivel de Forja:{' '}
                          <strong className="text-amber-300">Nv. {forgeInfo.forgeLevel}</strong> (
                          {forgeInfo.cityName} · {forgeInfo.recipeLevelRange})
                        </span>
                      </div>
                      <span className="text-[10.5px] text-[#8b949e]">
                        Recetas avanzadas requieren herreros de ciudades de mayor peligro.
                      </span>
                    </div>

                    {forgeRecipes.map((rec) => {
                      const minForge = rec.minForgeLevel ?? 1;
                      const forgeLocked = forgeInfo.forgeLevel < minForge;
                      const hasMaterials = rec.ingredients.every(
                        (ing) => (player.materials[ing.materialId] ?? 0) >= ing.count
                      );
                      const canAfford = !forgeLocked && player.gold >= rec.goldCost && hasMaterials;
                      return (
                        <div
                          key={rec.id}
                          className={`p-3 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            forgeLocked
                              ? 'bg-[#090c12] border-[#21262d] opacity-75'
                              : 'bg-[#0d1117] border-[#30363d]'
                          }`}
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              {forgeLocked && <Lock className="w-3.5 h-3.5 text-red-400 shrink-0" />}
                              <span className="text-xs font-semibold text-amber-300">
                                {rec.name}
                              </span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#161b22] border border-[#30363d] text-[#c9d1d9]">
                                Forja Nv.{minForge}+
                              </span>
                              {forgeLocked && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-950/70 border border-red-500/60 text-red-200 font-semibold">
                                  Requiere Forja Nv.{minForge}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#8b949e]">{rec.description}</div>
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              {rec.ingredients.map((ing) => {
                                const mat = CRAFTING_MATERIALS[ing.materialId];
                                const have = player.materials[ing.materialId] ?? 0;
                                const ok = have >= ing.count;
                                return (
                                  <span
                                    key={ing.materialId}
                                    className={`text-[10px] font-mono-num px-1.5 py-0.5 rounded border ${
                                      ok
                                        ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200'
                                        : 'bg-[#161b22] border-[#30363d] text-[#8b949e]'
                                    }`}
                                  >
                                    {mat.name}: {have}/{ing.count}
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => onCraftRecipe(npc.id, rec.id)}
                            className="px-3 py-1.5 text-xs font-mono-num font-bold bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#0d1117] rounded cursor-pointer shrink-0 flex items-center gap-1"
                          >
                            {forgeLocked && <Lock className="w-3 h-3" />}
                            <span>
                              {forgeLocked ? `Forja Nv.${minForge}` : `Forjar (${rec.goldCost}g)`}
                            </span>
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Class Armorer Stock */}
                  <div className="space-y-2 pt-2 border-t border-[#21262d]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#e6edf3]">
                        <Swords className="w-3.5 h-3.5 text-amber-300" />
                        <span>Equipo de Clase Forjado</span>
                      </div>
                      <div className="flex gap-1 bg-[#0d1117] border border-[#30363d] rounded p-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setGearFilter('mine')}
                          className={`px-2 py-0.5 rounded cursor-pointer ${
                            gearFilter === 'mine' ? 'bg-sky-600 text-white' : 'text-[#8b949e]'
                          }`}
                        >
                          Tu Clase ({CLASS_TAG[player.classId]})
                        </button>
                        <button
                          type="button"
                          onClick={() => setGearFilter('all')}
                          className={`px-2 py-0.5 rounded cursor-pointer ${
                            gearFilter === 'all' ? 'bg-sky-600 text-white' : 'text-[#8b949e]'
                          }`}
                        >
                          Todas las Clases
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {armorerStock.map((it, idx) => {
                        if (
                          gearFilter === 'mine' &&
                          it.classRestriction &&
                          it.classRestriction !== 'all' &&
                          it.classRestriction !== player.classId
                        ) {
                          return null;
                        }
                        const price = getItemGoldPrice(it);
                        const canAfford =
                          player.gold >= price.gold && player.etherCoins >= price.etherCoins;
                        return (
                          <div
                            key={`${it.id}_${idx}`}
                            onMouseEnter={(e) =>
                              setHoverTip({
                                item: it,
                                x: e.clientX,
                                y: e.clientY,
                                showBuy: true,
                                compare: player.equipment[it.slot],
                              })
                            }
                            onMouseMove={(e) =>
                              setHoverTip({
                                item: it,
                                x: e.clientX,
                                y: e.clientY,
                                showBuy: true,
                                compare: player.equipment[it.slot],
                              })
                            }
                            onMouseLeave={() => setHoverTip(null)}
                            className="p-2.5 bg-[#0d1117] border border-[#30363d] hover:border-amber-400/60 rounded-lg flex items-center justify-between gap-3"
                          >
                            <div className="flex items-start gap-2.5 min-w-0 flex-1">
                              <div className="w-8 h-8 bg-[#161b22] border border-[#30363d] rounded flex items-center justify-center shrink-0">
                                <PixelSpritePreview
                                  spriteKey={it.slot === 'ring2' ? 'loot_ring' : `loot_${it.slot}`}
                                  size={24}
                                />
                              </div>
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span
                                    className="text-xs font-semibold"
                                    style={{ color: RARITY_COLORS[it.rarity] }}
                                  >
                                    {it.name}
                                  </span>
                                  {(it.enchantLevel ?? 0) > 0 && (
                                    <span className="text-[10px] font-mono-num px-1 rounded bg-purple-950/70 border border-purple-400/50 text-purple-200">
                                      ★ +{it.enchantLevel}
                                    </span>
                                  )}
                                  <span className="text-[10px] text-[#8b949e]">
                                    {RARITY_LABELS[it.rarity]} · {CLASS_TAG[it.classRestriction ?? 'all']}
                                  </span>
                                </div>
                                <div className="text-[11px] text-[#8b949e]">{it.description}</div>
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={!canAfford}
                              onClick={() => onBuyNpcItem(npc.id, idx)}
                              className="px-3 py-1.5 text-xs font-mono-num font-bold bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#0d1117] rounded shrink-0 cursor-pointer"
                            >
                              {price.gold} Oro
                              {price.etherCoins > 0 ? ` · ${price.etherCoins} Áur.` : ''}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : isMerchant ? (
          /* ================= DEDICATED MERCHANT / INNKEEPER WINDOW ================= */
          <>
            <div className="px-4 sm:px-5 py-2 bg-[#0d1117] border-b border-[#21262d] shrink-0">
              <div className="flex flex-wrap gap-1 p-1 bg-[#161b22] border border-[#30363d] rounded-lg">
                <button
                  type="button"
                  onClick={() => setTab('merchant_trade')}
                  className={`flex-1 min-w-[120px] flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                    tab === 'merchant_trade'
                      ? 'bg-amber-500 text-[#0d1117]'
                      : 'text-[#8b949e] hover:text-[#e6edf3]'
                  }`}
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Compra y Venta</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('merchant_exchange')}
                  className={`flex-1 min-w-[120px] flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                    tab === 'merchant_exchange'
                      ? 'bg-amber-500 text-[#0d1117]'
                      : 'text-[#8b949e] hover:text-[#e6edf3]'
                  }`}
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>Casa de Cambio</span>
                </button>
                {npc.role === 'innkeeper' && (
                  <button
                    type="button"
                    onClick={() => setTab('guild_alchemy')}
                    className={`flex-1 min-w-[110px] flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                      tab === 'guild_alchemy'
                        ? 'bg-amber-500 text-[#0d1117]'
                        : 'text-[#8b949e] hover:text-[#e6edf3]'
                    }`}
                  >
                    <FlaskConical className="w-3.5 h-3.5" />
                    <span>Alquimia</span>
                  </button>
                )}
                {npc.questIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setTab('merchant_quests')}
                    className={`flex-1 min-w-[100px] flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                      tab === 'merchant_quests'
                        ? 'bg-amber-500 text-[#0d1117]'
                        : 'text-[#8b949e] hover:text-[#e6edf3]'
                    }`}
                  >
                    <ScrollText className="w-3.5 h-3.5" />
                    <span>Encargos ({npc.questIds.length})</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y overscroll-contain p-3 sm:p-5 space-y-4">
              {tab === 'merchant_trade' && (
                <div className="space-y-4">
                  {/* Buy Potions & Travel Scrolls */}
                  <div className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg space-y-2.5">
                    <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                      <FlaskConical className="w-3.5 h-3.5" />
                      <span>Provisiones y Pociones</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      {(['hp', 'mp', 'energy', 'escape'] as PotionKind[]).map((pKind) => {
                        const meta = POTION_META[pKind];
                        const ownedCount =
                          pKind === 'hp'
                            ? player.hpPotions
                            : pKind === 'mp'
                            ? player.mpPotions
                            : pKind === 'energy'
                            ? player.energyPotions
                            : player.escapeScrolls;
                        return (
                          <div
                            key={pKind}
                            className="flex items-center justify-between gap-2 px-2.5 py-2 bg-[#161b22] border border-[#30363d] rounded-lg"
                          >
                            <div className="min-w-0">
                              <div
                                className="flex items-center gap-1 text-[11px] font-semibold"
                                style={{ color: meta.color }}
                              >
                                <FlaskConical className="w-3 h-3 shrink-0" />
                                <span className="truncate">{meta.shortLabel}</span>
                              </div>
                              <div className="text-[10px] text-[#8b949e] font-mono-num">
                                Stock: {ownedCount}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={player.gold < meta.goldCost}
                              onClick={() => onBuyPotion(pKind)}
                              className="px-2.5 py-1 text-[11px] font-mono-num font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded cursor-pointer shrink-0"
                              title={`${meta.name}: ${meta.description}`}
                            >
                              {meta.goldCost}g
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sell / Recycle Backpack Equipment */}
                  <div className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#e6edf3]">
                        Vender Objetos de la Mochila ({getUsedInventorySpace(player.inventory)}/
                        {MAX_INVENTORY_SPACE} esp.)
                      </span>
                    </div>
                    {player.inventory.filter((it) => it.itemKind !== 'potion').length === 0 ? (
                      <div className="text-xs text-[#6e7681]">
                        No llevas piezas equipables en la mochila para vender o reciclar.
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto">
                        {player.inventory
                          .filter((it) => it.itemKind !== 'potion')
                          .map((it) => (
                            <button
                              key={it.id}
                              type="button"
                              onMouseEnter={(e) =>
                                setHoverTip({
                                  item: it,
                                  x: e.clientX,
                                  y: e.clientY,
                                  compare: player.equipment[it.slot],
                                })
                              }
                              onMouseMove={(e) =>
                                setHoverTip({
                                  item: it,
                                  x: e.clientX,
                                  y: e.clientY,
                                  compare: player.equipment[it.slot],
                                })
                              }
                              onMouseLeave={() => setHoverTip(null)}
                              onClick={() => {
                                setHoverTip(null);
                                onSellInventoryItem(it.id);
                              }}
                              className="px-2.5 py-1.5 text-[11px] bg-[#161b22] border border-[#30363d] hover:border-amber-400 rounded flex items-center gap-1.5 cursor-pointer"
                            >
                              <span style={{ color: RARITY_COLORS[it.rarity] }}>{it.name}</span>
                              <span className="text-amber-300 font-mono-num">Vender</span>
                            </button>
                          ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {tab === 'merchant_exchange' && (
                <div className="space-y-4">
                  <div className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#e6edf3]">
                        <Coins className="w-4 h-4 text-sky-400" />
                        <span>Casa de Cambio · Moneda de Intercambio (Áureos de Éter)</span>
                      </div>
                      <div className="text-xs font-mono-num">
                        <span className="text-amber-300">{player.gold} Oro</span> ·{' '}
                        <span className="text-sky-300">{player.etherCoins} Áureos</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="p-2.5 bg-[#161b22] border border-[#30363d] rounded space-y-2">
                        <div className="text-xs font-semibold text-sky-300">
                          Comprar Áureos ({EXCHANGE_GOLD_PER_ETHER} Oro = 1 Áureo)
                        </div>
                        <div className="flex gap-1.5">
                          {[1, 5, 10].map((amt) => (
                            <button
                              key={amt}
                              type="button"
                              disabled={player.gold < amt * EXCHANGE_GOLD_PER_ETHER}
                              onClick={() => onExchangeCurrency('gold_to_ether', amt)}
                              className="flex-1 py-1.5 text-xs font-mono-num font-bold bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white rounded cursor-pointer"
                            >
                              +{amt} Áur.
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="p-2.5 bg-[#161b22] border border-[#30363d] rounded flex items-center text-[11px] text-[#8b949e]">
                        El Oro se obtiene abriendo cofres, vendiendo botín y completando misiones del gremio.
                      </div>
                    </div>
                  </div>

                  {/* P2P Trade */}
                  <div className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#e6edf3]">
                        <Users className="w-4 h-4 text-emerald-400" />
                        <span>Intercambio Directo entre Jugadores (Áureos)</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs">
                        <span className="text-[#8b949e]">Cantidad:</span>
                        <input
                          type="number"
                          min={1}
                          max={Math.max(1, player.etherCoins)}
                          value={tradeAmount}
                          onChange={(e) => setTradeAmount(Math.max(1, Number(e.target.value) || 1))}
                          className="w-16 px-2 py-0.5 text-xs font-mono-num bg-[#161b22] border border-[#30363d] rounded text-[#e6edf3]"
                        />
                      </div>
                    </div>

                    {otherPlayers.length === 0 ? (
                      <p className="text-xs text-[#8b949e]">
                        Juega en Cooperativo Local u Online para intercambiar Áureos de Éter con otros aventureros.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {otherPlayers.map((op) => (
                          <div
                            key={op.id}
                            className="flex items-center justify-between px-3 py-2 bg-[#161b22] border border-[#30363d] rounded"
                          >
                            <div className="text-xs">
                              <span className="font-semibold text-[#e6edf3]">{op.name}</span>{' '}
                              <span className="text-[#8b949e] font-mono-num">
                                (Nv.{op.level} · {op.etherCoins} Áureos)
                              </span>
                            </div>
                            <button
                              type="button"
                              disabled={player.etherCoins < tradeAmount}
                              onClick={() => onTradePlayer(op.id, tradeAmount)}
                              className="px-3 py-1 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded cursor-pointer"
                            >
                              Enviar {tradeAmount} Áureo{tradeAmount > 1 ? 's' : ''}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {tab === 'guild_alchemy' && npc.role === 'innkeeper' && (
                <div className="space-y-2.5">
                  {alchemyRecipes.map((rec) => {
                    const hasMaterials = rec.ingredients.every(
                      (ing) => (player.materials[ing.materialId] ?? 0) >= ing.count
                    );
                    const canAfford = player.gold >= rec.goldCost && hasMaterials;
                    return (
                      <div
                        key={rec.id}
                        className="p-3 rounded-lg border bg-[#0d1117] border-[#30363d] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="text-xs font-semibold text-amber-300">{rec.name}</div>
                          <div className="text-[11px] text-[#8b949e]">{rec.description}</div>
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {rec.ingredients.map((ing) => {
                              const mat = CRAFTING_MATERIALS[ing.materialId];
                              const have = player.materials[ing.materialId] ?? 0;
                              const ok = have >= ing.count;
                              return (
                                <span
                                  key={ing.materialId}
                                  className={`text-[10px] font-mono-num px-1.5 py-0.5 rounded border ${
                                    ok
                                      ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200'
                                      : 'bg-[#161b22] border-[#30363d] text-[#8b949e]'
                                  }`}
                                >
                                  {mat.name}: {have}/{ing.count}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onCraftRecipe(npc.id, rec.id)}
                          className="px-3 py-1.5 text-xs font-mono-num font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded cursor-pointer shrink-0"
                        >
                          Preparar ({rec.goldCost}g)
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {tab === 'merchant_quests' && (
                <div className="space-y-2.5">
                  {npc.questIds.map((qId) => {
                    const q = getQuestById(qId);
                    if (!q) return null;
                    const active = player.activeQuests.find((aq) => aq.questId === qId);
                    const done = player.completedQuestIds.includes(qId);
                    const rewardSkill = getSkillById(q.rewardSkillByClass[player.classId]);
                    const lockedLv = player.level < q.minLevel;
                    const lockedGuild = !isCityGuildRegistered;
                    return (
                      <div
                        key={qId}
                        className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-[#e6edf3]">{q.name}</span>
                            <span className="text-[11px] font-mono-num text-[#8b949e]">
                              Nv.{q.minLevel}+
                            </span>
                          </div>
                          <p className="text-xs text-[#8b949e]">{q.description}</p>
                          <div className="text-[11px] font-mono-num text-amber-300">
                            Recompensa: {q.rewardXp.toLocaleString()} EXP · {q.rewardGold} Oro ·{' '}
                            <span className="text-sky-300">{q.rewardEther} Áureos</span>
                            {rewardSkill && (
                              <span className="text-purple-300"> · Enseña: {rewardSkill.name}</span>
                            )}
                          </div>
                          {active && (
                            <div className="text-[11px] font-mono-num text-emerald-400">
                              Progreso: {active.progress}/{active.target}
                            </div>
                          )}
                        </div>
                        <div className="shrink-0">
                          {done ? (
                            <span className="text-xs font-semibold text-emerald-400">Completada</span>
                          ) : active?.completed ? (
                            <button
                              type="button"
                              onClick={() => onCompleteQuest(npc.id, q.id)}
                              className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded cursor-pointer"
                            >
                              Entregar y Aprender
                            </button>
                          ) : active ? (
                            <span className="text-xs font-mono-num text-amber-400">En curso</span>
                          ) : (
                            <button
                              type="button"
                              disabled={lockedLv || lockedGuild}
                              onClick={() => onAcceptQuest(npc.id, q.id)}
                              className="px-3 py-1.5 text-xs font-semibold bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#0d1117] rounded cursor-pointer"
                            >
                              {lockedGuild
                                ? 'Req. Gremio'
                                : lockedLv
                                ? `Req. Nv.${q.minLevel}`
                                : 'Aceptar Misión'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        ) : (
          /* ================= GUILD REGISTRAR / CLASS MASTERS / SAGES WINDOW ================= */
          <>
            {(showSkillTomesTab || showAlchemyTab) && (
              <div className="px-4 sm:px-5 py-2 bg-[#0d1117] border-b border-[#21262d] shrink-0">
                <div className="flex flex-wrap gap-1 p-1 bg-[#161b22] border border-[#30363d] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setTab('guild_quests')}
                    className={`flex-1 min-w-[110px] flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                      tab === 'guild_quests'
                        ? 'bg-amber-500 text-[#0d1117]'
                        : 'text-[#8b949e] hover:text-[#e6edf3]'
                    }`}
                  >
                    <ScrollText className="w-3.5 h-3.5" />
                    <span>Misiones ({npc.questIds.length})</span>
                  </button>
                  {showSkillTomesTab && (
                    <button
                      type="button"
                      onClick={() => setTab('guild_skills')}
                      className={`flex-1 min-w-[110px] flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                        tab === 'guild_skills'
                          ? 'bg-amber-500 text-[#0d1117]'
                          : 'text-[#8b949e] hover:text-[#e6edf3]'
                      }`}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Tomos ({shopSkills.length})</span>
                    </button>
                  )}
                  {showAlchemyTab && (
                    <button
                      type="button"
                      onClick={() => setTab('guild_alchemy')}
                      className={`flex-1 min-w-[110px] flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                        tab === 'guild_alchemy'
                          ? 'bg-amber-500 text-[#0d1117]'
                          : 'text-[#8b949e] hover:text-[#e6edf3]'
                      }`}
                    >
                      <FlaskConical className="w-3.5 h-3.5" />
                      <span>Alquimia</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y overscroll-contain p-3 sm:p-5 space-y-4">
              {npc.role === 'guild_registrar' && npcCity && (
                <div
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border ${
                    isCityGuildRegistered
                      ? 'bg-emerald-950/35 border-emerald-500/60'
                      : 'bg-amber-950/35 border-amber-400/70'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck
                      className={`w-5 h-5 shrink-0 mt-0.5 ${
                        isCityGuildRegistered ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    />
                    <div className="text-xs space-y-0.5">
                      <div className="font-semibold text-[#e6edf3]">
                        Gremio de Aventureros · {npcCity.name}
                      </div>
                      <div className="text-[#8b949e]">
                        {isCityGuildRegistered
                          ? `Ya estás inscrito como aventurero oficial en ${npcCity.name}. Puedes aceptar contratos aquí.`
                          : `Debes registrarte en el Gremio de ${npcCity.name} antes de poder aceptar las misiones de esta ciudad.`}
                      </div>
                    </div>
                  </div>
                  {isCityGuildRegistered ? (
                    <span className="px-3 py-1.5 text-xs font-semibold text-emerald-300 bg-emerald-950/60 border border-emerald-500/50 rounded shrink-0">
                      Registrado ✓
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onRegisterGuild(npc.id)}
                      className="px-3.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded cursor-pointer shrink-0"
                    >
                      Registrarme en el Gremio
                    </button>
                  )}
                </div>
              )}

              {tab === 'guild_quests' && (
                <div className="space-y-2.5">
                  {!isCityGuildRegistered && npcCity && (
                    <div className="p-3 rounded-lg bg-amber-950/35 border border-amber-400/70 text-xs text-amber-200">
                      Aún no estás registrado en el Gremio de <strong>{npcCity.name}</strong>. Ve al edificio{' '}
                      <strong>Gremio de Aventureros</strong> de esta ciudad y habla con el Maestro del Gremio para activar misiones aquí.
                    </div>
                  )}
                  {npc.questIds.length === 0 && (
                    <div className="text-xs text-[#8b949e] py-4 text-center bg-[#0d1117] border border-[#30363d] rounded-lg">
                      No hay contratos nuevos en este momento. Consulta el tablero en el menú [J] Misiones y Gremio.
                    </div>
                  )}
                  {npc.questIds.map((qId) => {
                    const q = getQuestById(qId);
                    if (!q) return null;
                    const active = player.activeQuests.find((aq) => aq.questId === qId);
                    const done = player.completedQuestIds.includes(qId);
                    const rewardSkill = getSkillById(q.rewardSkillByClass[player.classId]);
                    const lockedLv = player.level < q.minLevel;
                    const lockedGuild = !isCityGuildRegistered;

                    return (
                      <div
                        key={qId}
                        className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-[#e6edf3]">{q.name}</span>
                            <span className="text-[11px] font-mono-num text-[#8b949e]">
                              Nv.{q.minLevel}+
                            </span>
                          </div>
                          <p className="text-xs text-[#8b949e]">{q.description}</p>
                          <div className="text-[11px] font-mono-num text-amber-300">
                            Recompensa: {q.rewardXp.toLocaleString()} EXP · {q.rewardGold} Oro ·{' '}
                            <span className="text-sky-300">{q.rewardEther} Áureos</span>
                            {rewardSkill && (
                              <span className="text-purple-300"> · Enseña: {rewardSkill.name}</span>
                            )}
                          </div>
                          {active && (
                            <div className="text-[11px] font-mono-num text-emerald-400">
                              Progreso: {active.progress}/{active.target}
                            </div>
                          )}
                        </div>

                        <div className="shrink-0">
                          {done ? (
                            <span className="text-xs font-semibold text-emerald-400">Completada</span>
                          ) : active?.completed ? (
                            <button
                              type="button"
                              onClick={() => onCompleteQuest(npc.id, q.id)}
                              className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded cursor-pointer"
                            >
                              Entregar y Aprender
                            </button>
                          ) : active ? (
                            <span className="text-xs font-mono-num text-amber-400">En curso</span>
                          ) : (
                            <button
                              type="button"
                              disabled={lockedLv || lockedGuild}
                              onClick={() => onAcceptQuest(npc.id, q.id)}
                              className="px-3 py-1.5 text-xs font-semibold bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#0d1117] rounded cursor-pointer"
                            >
                              {lockedGuild
                                ? 'Req. Gremio'
                                : lockedLv
                                ? `Req. Nv.${q.minLevel}`
                                : 'Aceptar Misión'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {tab === 'guild_skills' && showSkillTomesTab && (
                <div className="space-y-2">
                  {shopSkills.length === 0 ? (
                    <div className="text-xs text-[#8b949e] py-4 text-center bg-[#0d1117] border border-[#30363d] rounded-lg">
                      Ya conoces todas las técnicas disponibles en este rango. Explora zonas más altas o sube de nivel para desbloquear nuevos tomos.
                    </div>
                  ) : (
                    shopSkills.map((sk) => {
                      const cost = getSkillPurchaseCost(sk);
                      const canAfford =
                        player.gold >= cost.gold && player.etherCoins >= cost.etherCoins;
                      return (
                        <div
                          key={sk.id}
                          className="p-2.5 bg-[#0d1117] border border-[#30363d] rounded-lg flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-[#e6edf3] truncate">
                                {sk.name}
                              </span>
                              <span
                                className="text-[10px] font-mono-num"
                                style={{ color: TIER_COLORS[sk.tier] }}
                              >
                                {sk.tierLabel}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#8b949e] truncate">
                              Tomo sellado · Aprende para revelar su descripción y conjuro en el Grimorio
                            </div>
                            <div className="text-[10px] font-mono-num text-[#6e7681]">
                              Req: Nv.{sk.requirements.minLevel} · Vida {sk.requirements.minMaxHp} · Maná{' '}
                              {sk.requirements.minMaxMp} · En {sk.requirements.minMaxEnergy}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => onBuySkill(npc.id, sk.id)}
                            className="px-3 py-1.5 text-xs font-mono-num font-bold bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#0d1117] rounded shrink-0 cursor-pointer"
                          >
                            {cost.gold} Oro · {cost.etherCoins} Áur.
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {tab === 'guild_alchemy' && showAlchemyTab && (
                <div className="space-y-2.5">
                  {alchemyRecipes.map((rec) => {
                    const hasMaterials = rec.ingredients.every(
                      (ing) => (player.materials[ing.materialId] ?? 0) >= ing.count
                    );
                    const canAfford = player.gold >= rec.goldCost && hasMaterials;
                    return (
                      <div
                        key={rec.id}
                        className="p-3 rounded-lg border bg-[#0d1117] border-[#30363d] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="text-xs font-semibold text-amber-300">{rec.name}</div>
                          <div className="text-[11px] text-[#8b949e]">{rec.description}</div>
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {rec.ingredients.map((ing) => {
                              const mat = CRAFTING_MATERIALS[ing.materialId];
                              const have = player.materials[ing.materialId] ?? 0;
                              const ok = have >= ing.count;
                              return (
                                <span
                                  key={ing.materialId}
                                  className={`text-[10px] font-mono-num px-1.5 py-0.5 rounded border ${
                                    ok
                                      ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200'
                                      : 'bg-[#161b22] border-[#30363d] text-[#8b949e]'
                                  }`}
                                >
                                  {mat.name}: {have}/{ing.count}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onCraftRecipe(npc.id, rec.id)}
                          className="px-3 py-1.5 text-xs font-mono-num font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded cursor-pointer shrink-0"
                        >
                          Preparar ({rec.goldCost}g)
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {hoverTip && (
        <ItemHoverTooltip
          item={hoverTip.item}
          x={hoverTip.x}
          y={hoverTip.y}
          playerClassId={player.classId}
          playerLevel={player.level}
          showBuyPrice={hoverTip.showBuy}
          equippedCompareItem={hoverTip.compare}
        />
      )}
    </div>
  );
}

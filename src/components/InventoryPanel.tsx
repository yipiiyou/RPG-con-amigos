import {
  AlertTriangle,
  Backpack,
  FlaskConical,
  GripVertical,
  Shield,
  Sparkles,
  Sword,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  CRAFTING_MATERIALS,
  INVENTORY_GRID_COLS,
  INVENTORY_GRID_ROWS,
  MAX_INVENTORY_SPACE,
  POTION_META,
  RARITY_COLORS,
  RARITY_LABELS,
  canPlaceInGrid,
  ensureItemDurability,
  getItemGridDimensions,
  getItemSellGold,
  getUsedInventorySpace,
} from '../shared/classes.ts';
import type {
  CraftingMaterialId,
  HeroClassId,
  Item,
  ItemSlot,
  PlayerEntity,
  PotionKind,
  QuickbarSlotEntry,
} from '../shared/types.ts';
import { ItemHoverTooltip, SLOT_LABELS } from './ItemHoverTooltip.tsx';
import { PixelSpritePreview } from './PixelSpritePreview.tsx';
import {
  getActiveInventoryDrag,
  readInventoryDragData,
  setActiveInventoryDrag,
  writeInventoryDragData,
} from './inventoryDrag.ts';

interface InventoryPanelProps {
  player: PlayerEntity;
  onEquipInventory?: (playerId: string, itemId: string, targetSlot?: ItemSlot) => void;
  onUnequipSlot?: (
    playerId: string,
    slot: ItemSlot,
    targetX?: number,
    targetY?: number
  ) => void;
  onMoveInventoryItem?: (
    playerId: string,
    itemId: string,
    targetX: number,
    targetY: number
  ) => void;
  onUseInventoryPotion?: (playerId: string, itemId: string) => void;
  onSellInventory?: (playerId: string, itemId: string) => void;
  onDropInventory?: (playerId: string, itemId: string) => void;
  onUsePotion?: (playerId: string, kind: PotionKind) => void;
  onAssignQuickbarSlot?: (
    playerId: string,
    slotIndex: number,
    entry: QuickbarSlotEntry | null
  ) => void;
  onOpenHero?: () => void;
}

const CLASS_SHORT_LABELS: Record<HeroClassId | 'all', string> = {
  knight: 'Caballero',
  vanguard: 'Cab. Pesado',
  mage: 'Mago',
  healer: 'Sanador',
  all: 'Todas',
};

const POTION_STYLE: Record<
  PotionKind,
  { color: string; bg: string; border: string; text: string; short: string }
> = {
  hp: {
    color: '#f87171',
    bg: 'bg-red-950/75',
    border: 'border-red-500/80',
    text: 'text-red-200',
    short: 'Vida',
  },
  mp: {
    color: '#38bdf8',
    bg: 'bg-sky-950/75',
    border: 'border-sky-500/80',
    text: 'text-sky-200',
    short: 'Maná',
  },
  energy: {
    color: '#fbbf24',
    bg: 'bg-amber-950/75',
    border: 'border-amber-500/80',
    text: 'text-amber-200',
    short: 'Energ.',
  },
  escape: {
    color: '#c084fc',
    bg: 'bg-purple-950/75',
    border: 'border-purple-500/80',
    text: 'text-purple-200',
    short: 'Retorno',
  },
};

function slotMatchesDrop(itemSlot: ItemSlot, targetSlot: ItemSlot): boolean {
  if (itemSlot === targetSlot) return true;
  if ((itemSlot === 'ring' || itemSlot === 'ring2') && (targetSlot === 'ring' || targetSlot === 'ring2')) {
    return true;
  }
  return false;
}

export function InventoryPanel({
  player,
  onEquipInventory,
  onUnequipSlot,
  onMoveInventoryItem,
  onUseInventoryPotion,
  onSellInventory,
  onDropInventory,
  onUsePotion,
  onAssignQuickbarSlot,
  onOpenHero,
}: InventoryPanelProps) {
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [hoverCell, setHoverCell] = useState<{ x: number; y: number } | null>(null);
  const [hoverEquipSlot, setHoverEquipSlot] = useState<ItemSlot | null>(null);
  const [tooltipState, setTooltipState] = useState<{
    item: Item;
    x: number;
    y: number;
    compare?: Item | null;
  } | null>(null);

  const selectedItem =
    player.inventory.find((it) => it.id === selectedItemId) ?? player.inventory[0] ?? null;

  useEffect(() => {
    if (selectedItemId && !player.inventory.some((it) => it.id === selectedItemId)) {
      setSelectedItemId(player.inventory[0]?.id ?? null);
    }
  }, [player.inventory, selectedItemId]);

  const usedSpace = getUsedInventorySpace(player.inventory);
  const spacePct = Math.min(100, Math.round((usedSpace / MAX_INVENTORY_SPACE) * 100));
  const isFull = usedSpace >= MAX_INVENTORY_SPACE;

  const canDropAtCell = (gx: number, gy: number): boolean => {
    const drag = getActiveInventoryDrag();
    if (!drag) return false;
    if (gx + drag.gridW > INVENTORY_GRID_COLS || gy + drag.gridH > INVENTORY_GRID_ROWS) {
      return false;
    }
    if (drag.source === 'grid') {
      if (canPlaceInGrid(player.inventory, drag.gridW, drag.gridH, gx, gy, drag.itemId)) {
        return true;
      }
      // Allow drop onto a single overlapping item (auto-swap)
      const overlaps = player.inventory.filter((it) => {
        if (it.id === drag.itemId) return false;
        const dims = getItemGridDimensions(it);
        const ix = it.gridX ?? 0;
        const iy = it.gridY ?? 0;
        return (
          gx < ix + dims.w &&
          gx + drag.gridW > ix &&
          gy < iy + dims.h &&
          gy + drag.gridH > iy
        );
      });
      return overlaps.length === 1;
    }
    if (canPlaceInGrid(player.inventory, drag.gridW, drag.gridH, gx, gy)) {
      return true;
    }
    const overlaps = player.inventory.filter((it) => {
      const dims = getItemGridDimensions(it);
      const ix = it.gridX ?? 0;
      const iy = it.gridY ?? 0;
      return (
        gx < ix + dims.w &&
        gx + drag.gridW > ix &&
        gy < iy + dims.h &&
        gy + drag.gridH > iy
      );
    });
    return overlaps.length === 1 && overlaps[0].itemKind !== 'potion' && slotMatchesDrop(overlaps[0].slot, drag.slot);
  };

  const clearDragState = () => {
    setHoverCell(null);
    setHoverEquipSlot(null);
    setActiveInventoryDrag(null);
  };

  const ownedMaterials = (Object.keys(CRAFTING_MATERIALS) as CraftingMaterialId[]).filter(
    (id) => (player.materials[id] ?? 0) > 0
  );

  const renderEquipSocket = (slot: ItemSlot, compact = false) => {
    const item = player.equipment[slot];
    const dur = item ? ensureItemDurability(item) : null;
    const durVal = dur?.durability ?? 100;
    const maxDurVal = Math.max(1, dur?.maxDurability ?? 100);
    const durPct = dur
      ? Math.max(0, Math.min(100, Math.round((durVal / maxDurVal) * 100)))
      : 100;
    const isBroken = Boolean(dur && durVal <= 0);
    const activeDrag = getActiveInventoryDrag();
    const isCompatibleTarget =
      activeDrag?.source === 'grid' &&
      activeDrag.itemKind === 'equipment' &&
      slotMatchesDrop(activeDrag.slot, slot);
    const isHoverTarget = hoverEquipSlot === slot;

    return (
      <div
        key={slot}
        draggable={Boolean(item)}
        onMouseEnter={(e) => {
          if (item) setTooltipState({ item, x: e.clientX, y: e.clientY });
        }}
        onMouseMove={(e) => {
          if (item) setTooltipState({ item, x: e.clientX, y: e.clientY });
        }}
        onMouseLeave={() => setTooltipState(null)}
        onDragStart={(e) => {
          if (!item) return;
          setTooltipState(null);
          const dims = getItemGridDimensions(item);
          writeInventoryDragData(e.dataTransfer, {
            source: 'equip',
            slot,
            gridW: dims.w,
            gridH: dims.h,
          });
        }}
        onDragEnd={clearDragState}
        onDragOver={(e) => {
          const drag = getActiveInventoryDrag();
          if (!drag || drag.source !== 'grid' || drag.itemKind !== 'equipment') return;
          if (!slotMatchesDrop(drag.slot, slot)) return;
          e.preventDefault();
          if (hoverEquipSlot !== slot) setHoverEquipSlot(slot);
        }}
        onDragLeave={() => {
          if (hoverEquipSlot === slot) setHoverEquipSlot(null);
        }}
        onDrop={(e) => {
          e.preventDefault();
          const payload = readInventoryDragData(e.dataTransfer);
          clearDragState();
          if (!payload || payload.source !== 'grid' || payload.itemKind !== 'equipment') return;
          if (!slotMatchesDrop(payload.slot, slot)) return;
          onEquipInventory?.(player.id, payload.itemId, slot);
        }}
        onDoubleClick={() => {
          if (item && onUnequipSlot) {
            onUnequipSlot(player.id, slot);
          }
        }}
        title={
          item
            ? `${SLOT_LABELS[slot]}: ${item.name} (Doble clic o arrastra a la mochila para quitar)`
            : `${SLOT_LABELS[slot]} (Vacío)`
        }
        style={{
          borderColor:
            isHoverTarget && isCompatibleTarget
              ? '#34d399'
              : isBroken
              ? '#ef4444'
              : item
              ? RARITY_COLORS[item.rarity]
              : isCompatibleTarget
              ? '#fbbf24'
              : '#2b3446',
        }}
        className={`relative rounded-md border flex flex-col items-center justify-center p-1 select-none transition-all ${
          compact ? 'h-12 w-full' : 'h-14 w-full'
        } ${
          item
            ? isBroken
              ? 'bg-red-950/40 cursor-grab active:cursor-grabbing'
              : 'bg-[#121826]/95 cursor-grab active:cursor-grabbing hover:brightness-110'
            : 'bg-[#080c13]/85 border-dashed'
        } ${isHoverTarget && isCompatibleTarget ? 'ring-2 ring-emerald-400 bg-emerald-950/40' : ''}`}
      >
        <span className="absolute top-0.5 left-1 text-[8px] font-semibold uppercase tracking-tight text-[#8b949e] leading-none truncate max-w-[88%]">
          {SLOT_LABELS[slot]}
        </span>
        {item && (item.enchantLevel ?? 0) > 0 && (
          <span className="absolute top-0.5 right-1 text-[8px] font-mono-num font-bold text-purple-300 leading-none">
            +{item.enchantLevel}
          </span>
        )}
        {isBroken && (
          <AlertTriangle className="absolute bottom-1.5 right-1 w-2.5 h-2.5 text-red-400" />
        )}
        <div className={item ? 'mt-2' : 'mt-2 opacity-25'}>
          <PixelSpritePreview
            spriteKey={slot === 'ring2' ? 'loot_ring' : `loot_${slot}`}
            size={compact ? 22 : 26}
          />
        </div>
        {item && dur && (
          <div className="absolute inset-x-1 bottom-0.5 h-1 bg-[#070a10] rounded overflow-hidden">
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
        )}
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col gap-3.5 text-xs overflow-y-auto max-h-[76vh] pr-1">
      {/* Diablo Gothic Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-[#b98942]/40 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 bg-[#0d1117] border border-[#b98942]/80 rounded-lg flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(185,137,66,0.2)]">
            <Backpack className="w-5 h-5 text-amber-400" />
          </div>
          <div className="min-w-0">
            <div className="font-pixel text-sm text-amber-300 truncate">
              Equipo y Mochila · {player.name}
            </div>
            <div className="text-[11px] text-[#8b949e] flex flex-wrap items-center gap-x-2">
              <span className={isFull ? 'text-red-400 font-semibold' : 'text-[#c9d1d9]'}>
                {usedSpace}/{MAX_INVENTORY_SPACE} celdas · {player.inventory.length} objetos
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-300 font-mono-num">{player.gold} Oro</span>
              <span aria-hidden="true">·</span>
              <span className="text-sky-300 font-mono-num">{player.etherCoins} Áureos</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenHero && (
            <button
              type="button"
              onClick={onOpenHero}
              className="px-2.5 py-1.5 text-[11px] font-semibold bg-[#161b22] hover:bg-[#21262d] border border-[#30363d] hover:border-amber-400/70 text-amber-200 rounded flex items-center gap-1.5 cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Atributos [B]</span>
            </button>
          )}
        </div>
      </div>

      {/* SECTION 1: DIABLO-STYLE EQUIPPED PAPERDOLL (12 SLOTS) */}
      <div className="p-3 bg-gradient-to-b from-[#101521] to-[#080b12] border border-[#b98942]/55 rounded-lg space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-amber-300">
            Equipo del Héroe (12 Ranuras)
          </span>
          <span className="text-[10.5px] text-[#8b949e]">
            Arrastra desde o hacia la mochila · Doble clic para equipar/quitar
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-center">
          {/* Col 1: Main Hand & Left Ring & Gloves */}
          <div className="flex flex-col gap-2">
            {renderEquipSocket('shoulders')}
            {renderEquipSocket('gloves')}
            {renderEquipSocket('weapon')}
          </div>

          {/* Col 2: Left Accessory */}
          <div className="flex flex-col gap-2">
            {renderEquipSocket('helmet')}
            {renderEquipSocket('ring')}
            {renderEquipSocket('belt')}
          </div>

          {/* Col 3: Central Hero Silhouette */}
          <div className="hidden sm:flex flex-col items-center justify-center p-2 bg-[#070a10]/90 border border-[#b98942]/35 rounded-lg h-full min-h-[172px] relative overflow-hidden">
            <div
              className="absolute inset-0 pointer-events-none opacity-35"
              style={{
                background:
                  'radial-gradient(circle at 50% 42%, rgba(185,137,66,0.32) 0%, rgba(12,17,29,0) 70%)',
              }}
            />
            <PixelSpritePreview spriteKey={`hero_${player.classId}`} size={76} />
            <span className="mt-1.5 font-pixel text-[10px] text-amber-300 truncate max-w-full">
              {player.name}
            </span>
            <span className="text-[10px] font-mono-num text-[#8b949e]">
              Nv.{player.level}
            </span>
          </div>

          {/* Col 4: Core Chest/Legs/Boots */}
          <div className="flex flex-col gap-2">
            {renderEquipSocket('amulet')}
            {renderEquipSocket('armor')}
            {renderEquipSocket('pants')}
          </div>

          {/* Col 5: Off-hand Shield & Right Ring & Boots */}
          <div className="flex flex-col gap-2">
            {renderEquipSocket('shield')}
            {renderEquipSocket('ring2')}
            {renderEquipSocket('boots')}
          </div>
        </div>
      </div>

      {/* SECTION 2: FULL-WIDTH 10x6 DIABLO BACKPACK GRID */}
      <div className="p-3 bg-[#0d1117] border border-[#b98942]/50 rounded-lg flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-amber-300">
            Mochila ({INVENTORY_GRID_COLS}×{INVENTORY_GRID_ROWS} · {MAX_INVENTORY_SPACE} espacios)
          </span>
          <span className="text-[10.5px] text-[#8b949e]">
            Arrastra sobre otro objeto para intercambiar posiciones · Doble clic para equipar o beber
          </span>
        </div>

        <div className="h-1.5 bg-[#161b22] rounded overflow-hidden">
          <div
            className={`h-full transition-[width] duration-150 ${
              isFull ? 'bg-red-500' : spacePct > 82 ? 'bg-amber-500' : 'bg-sky-500'
            }`}
            style={{ width: `${spacePct}%` }}
          />
        </div>

        <div
          className="grid grid-cols-10 gap-1.5 w-full bg-[#070a10] border-2 border-[#30363d] rounded-lg p-2 select-none"
          style={{
            gridTemplateRows: `repeat(${INVENTORY_GRID_ROWS}, minmax(46px, auto))`,
          }}
        >
          {/* Background Drop Cells */}
          {Array.from({ length: INVENTORY_GRID_COLS * INVENTORY_GRID_ROWS }).map((_, idx) => {
            const gx = idx % INVENTORY_GRID_COLS;
            const gy = Math.floor(idx / INVENTORY_GRID_COLS);
            const activeDrag = getActiveInventoryDrag();
            const isInsideHoverPreview =
              hoverCell &&
              activeDrag &&
              gx >= hoverCell.x &&
              gx < hoverCell.x + activeDrag.gridW &&
              gy >= hoverCell.y &&
              gy < hoverCell.y + activeDrag.gridH;
            const hoverValid = hoverCell ? canDropAtCell(hoverCell.x, hoverCell.y) : false;

            return (
              <div
                key={`cell_${gx}_${gy}`}
                style={{
                  gridColumn: gx + 1,
                  gridRow: gy + 1,
                }}
                onDragOver={(e) => {
                  if (!getActiveInventoryDrag()) return;
                  e.preventDefault();
                  if (!hoverCell || hoverCell.x !== gx || hoverCell.y !== gy) {
                    setHoverCell({ x: gx, y: gy });
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const payload = readInventoryDragData(e.dataTransfer);
                  clearDragState();
                  if (!payload) return;
                  if (payload.source === 'grid' && onMoveInventoryItem) {
                    onMoveInventoryItem(player.id, payload.itemId, gx, gy);
                  } else if (payload.source === 'equip' && onUnequipSlot) {
                    onUnequipSlot(player.id, payload.slot, gx, gy);
                  }
                }}
                className={`aspect-square min-h-[46px] w-full rounded border transition-colors ${
                  isInsideHoverPreview
                    ? hoverValid
                      ? 'bg-emerald-500/30 border-emerald-400/70'
                      : 'bg-red-500/30 border-red-400/70'
                    : 'bg-[#090d14] border-[#1f2633]'
                }`}
              />
            );
          })}

          {/* Inventory Items placed via CSS Grid coordinates */}
          {player.inventory.map((it: Item) => {
            const dims = getItemGridDimensions(it);
            const gx = it.gridX ?? 0;
            const gy = it.gridY ?? 0;
            const isSelected = selectedItem?.id === it.id;
            const isPotion = it.itemKind === 'potion' && Boolean(it.potionKind);
            const potStyle = it.potionKind ? POTION_STYLE[it.potionKind] : null;
            const rarityColor = RARITY_COLORS[it.rarity];
            const compareItem = !isPotion ? player.equipment[it.slot] : null;
            const reqLevel = it.requiredLevel ?? it.level ?? 1;
            const levelLocked = !isPotion && player.level < reqLevel;
            const dur = !isPotion ? ensureItemDurability(it) : null;
            const durVal = dur?.durability ?? 100;
            const maxDurVal = Math.max(1, dur?.maxDurability ?? 100);
            const durPct = dur
              ? Math.max(0, Math.min(100, Math.round((durVal / maxDurVal) * 100)))
              : 100;
            const isBroken = Boolean(dur && durVal <= 0);
            const spriteKey =
              it.slot === 'ring2' ? 'loot_ring' : `loot_${it.slot}`;

            return (
              <div
                key={it.id}
                draggable
                onMouseEnter={(e) =>
                  setTooltipState({ item: it, x: e.clientX, y: e.clientY, compare: compareItem })
                }
                onMouseMove={(e) =>
                  setTooltipState({ item: it, x: e.clientX, y: e.clientY, compare: compareItem })
                }
                onMouseLeave={() => setTooltipState(null)}
                onDragStart={(e) => {
                  setTooltipState(null);
                  setSelectedItemId(it.id);
                  writeInventoryDragData(e.dataTransfer, {
                    source: 'grid',
                    itemId: it.id,
                    itemKind: isPotion ? 'potion' : 'equipment',
                    slot: it.slot,
                    potionKind: it.potionKind,
                    gridW: dims.w,
                    gridH: dims.h,
                    classRestriction: it.classRestriction,
                  });
                }}
                onDragEnd={clearDragState}
                onClick={() => setSelectedItemId(it.id)}
                onDoubleClick={() => {
                  if (isPotion) {
                    if (onUseInventoryPotion) onUseInventoryPotion(player.id, it.id);
                    else if (it.potionKind && onUsePotion) onUsePotion(player.id, it.potionKind);
                  } else if (onEquipInventory && !levelLocked) {
                    onEquipInventory(player.id, it.id);
                  }
                }}
                onDragOver={(e) => {
                  if (!getActiveInventoryDrag()) return;
                  e.preventDefault();
                  const rect = e.currentTarget.getBoundingClientRect();
                  const relX = Math.floor(((e.clientX - rect.left) / rect.width) * dims.w);
                  const relY = Math.floor(((e.clientY - rect.top) / rect.height) * dims.h);
                  const tx = Math.max(0, Math.min(INVENTORY_GRID_COLS - 1, gx + relX));
                  const ty = Math.max(0, Math.min(INVENTORY_GRID_ROWS - 1, gy + relY));
                  setHoverCell({ x: tx, y: ty });
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const rect = e.currentTarget.getBoundingClientRect();
                  const relX = Math.floor(((e.clientX - rect.left) / rect.width) * dims.w);
                  const relY = Math.floor(((e.clientY - rect.top) / rect.height) * dims.h);
                  const tx = Math.max(0, Math.min(INVENTORY_GRID_COLS - 1, gx + relX));
                  const ty = Math.max(0, Math.min(INVENTORY_GRID_ROWS - 1, gy + relY));
                  const payload = readInventoryDragData(e.dataTransfer);
                  clearDragState();
                  if (!payload) return;
                  if (payload.source === 'grid' && onMoveInventoryItem) {
                    onMoveInventoryItem(player.id, payload.itemId, tx, ty);
                  } else if (payload.source === 'equip' && onUnequipSlot) {
                    onUnequipSlot(player.id, payload.slot, tx, ty);
                  }
                }}
                style={{
                  gridColumn: `${gx + 1} / span ${dims.w}`,
                  gridRow: `${gy + 1} / span ${dims.h}`,
                  borderColor: isSelected
                    ? '#fbbf24'
                    : isBroken
                    ? '#ef4444'
                    : isPotion && potStyle
                    ? potStyle.color
                    : rarityColor,
                }}
                className={`z-10 w-full h-full min-h-[46px] rounded border p-1 cursor-grab active:cursor-grabbing flex flex-col justify-between transition-shadow ${
                  isPotion && potStyle
                    ? potStyle.bg
                    : isBroken
                    ? 'bg-red-950/55'
                    : 'bg-[#121826]/95'
                } ${
                  isSelected
                    ? 'ring-2 ring-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.4)]'
                    : 'hover:brightness-110'
                }`}
              >
                <div className="flex items-center justify-between gap-1 leading-none">
                  <GripVertical className="w-2.5 h-2.5 text-white/30 shrink-0" />
                  {!isPotion && (it.enchantLevel ?? 0) > 0 && (
                    <span className="px-1 rounded bg-purple-950/90 text-[8.5px] font-mono-num font-bold text-purple-200">
                      +{it.enchantLevel}
                    </span>
                  )}
                  {levelLocked && (
                    <span className="px-1 rounded bg-red-950/90 text-[8.5px] font-mono-num font-bold text-red-300">
                      Nv.{reqLevel}
                    </span>
                  )}
                </div>

                <div className="flex-1 flex items-center justify-center min-h-0">
                  {isPotion && potStyle ? (
                    <FlaskConical className="w-5 h-5" style={{ color: potStyle.color }} />
                  ) : (
                    <PixelSpritePreview
                      spriteKey={spriteKey}
                      size={dims.w >= 2 || dims.h >= 2 ? 32 : 24}
                    />
                  )}
                </div>

                <div className="space-y-0.5 leading-none">
                  <div className="flex items-center justify-between gap-1">
                    {isPotion ? (
                      <span className="ml-auto text-[10px] font-mono-num font-bold text-white">
                        ×{it.quantity ?? 1}
                      </span>
                    ) : (
                      <span className="text-[8px] font-mono-num text-[#9fb0c7]">
                        {dims.w}×{dims.h}
                      </span>
                    )}
                  </div>
                  {dur && (
                    <div className="h-0.5 w-full bg-[#090d14] rounded overflow-hidden">
                      <div
                        className={`h-full ${
                          isBroken
                            ? 'bg-red-500'
                            : durPct <= 25
                            ? 'bg-amber-400'
                            : 'bg-emerald-400/80'
                        }`}
                        style={{ width: `${durPct}%` }}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 3: Selected Item Inspector */}
      <div className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-amber-300">Objeto Seleccionado</span>
          {selectedItem && selectedItem.itemKind !== 'potion' && (
            <span
              className={`text-[11px] font-mono-num font-semibold ${
                player.level >= (selectedItem.requiredLevel ?? selectedItem.level ?? 1)
                  ? 'text-[#8b949e]'
                  : 'text-red-400'
              }`}
            >
              Req. Nv.{selectedItem.requiredLevel ?? selectedItem.level ?? 1}
            </span>
          )}
        </div>

        {selectedItem ? (
          (() => {
            const isPotion = selectedItem.itemKind === 'potion' && Boolean(selectedItem.potionKind);
            const potKind = selectedItem.potionKind;
            const dims = getItemGridDimensions(selectedItem);
            const meetsClass =
              !selectedItem.classRestriction ||
              selectedItem.classRestriction === 'all' ||
              selectedItem.classRestriction === player.classId;
            const reqLevel = selectedItem.requiredLevel ?? selectedItem.level ?? 1;
            const meetsLevel = isPotion || player.level >= reqLevel;
            const canEquip = meetsClass && meetsLevel;
            const reqClass = CLASS_SHORT_LABELS[selectedItem.classRestriction ?? 'all'];
            const sellGold = getItemSellGold(selectedItem);
            const dur = !isPotion ? ensureItemDurability(selectedItem) : null;

            return (
              <div className="flex flex-col gap-2.5">
                <div className="flex items-start gap-3 p-2.5 bg-[#121826] border border-[#21262d] rounded-lg">
                  <div
                    className="w-11 h-11 bg-[#0d1117] border rounded flex items-center justify-center shrink-0"
                    style={{
                      borderColor:
                        isPotion && potKind
                          ? POTION_STYLE[potKind].color
                          : RARITY_COLORS[selectedItem.rarity],
                    }}
                  >
                    {isPotion && potKind ? (
                      <FlaskConical className="w-5 h-5" style={{ color: POTION_STYLE[potKind].color }} />
                    ) : (
                      <PixelSpritePreview
                        spriteKey={selectedItem.slot === 'ring2' ? 'loot_ring' : `loot_${selectedItem.slot}`}
                        size={30}
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div
                      className="text-xs font-semibold truncate flex items-center gap-1.5"
                      style={{
                        color:
                          isPotion && potKind
                            ? POTION_STYLE[potKind].color
                            : RARITY_COLORS[selectedItem.rarity],
                      }}
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {selectedItem.name}
                        {isPotion ? ` ×${selectedItem.quantity ?? 1}` : ''}
                      </span>
                    </div>
                    <div className="text-[10.5px] font-mono-num text-[#8b949e]">
                      {isPotion
                        ? POTION_META[potKind!].shortLabel
                        : `${RARITY_LABELS[selectedItem.rarity]} · ${SLOT_LABELS[selectedItem.slot]} · ${dims.w}×${dims.h} · ${reqClass}${
                            dur ? ` · Dur. ${dur.durability}/${dur.maxDurability}` : ''
                          }`}
                    </div>
                    <div className="text-[11px] text-[#c9d1d9] leading-snug">
                      {selectedItem.description}
                    </div>
                  </div>
                </div>

                {isPotion && potKind ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={(selectedItem.quantity ?? 0) <= 0 || player.potionCooldown > 0.05}
                      onClick={() => {
                        if (onUseInventoryPotion) onUseInventoryPotion(player.id, selectedItem.id);
                        else if (onUsePotion) onUsePotion(player.id, potKind);
                      }}
                      className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded cursor-pointer shrink-0"
                    >
                      Usar / Beber
                    </button>
                    {onAssignQuickbarSlot && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10.5px] text-[#8b949e] mr-1">
                          Barra Rápida [1–9]:
                        </span>
                        {Array.from({ length: 9 }).map((_, sIdx) => {
                          const bound =
                            player.quickbar?.[sIdx]?.kind === 'potion' &&
                            player.quickbar[sIdx]?.potionKind === potKind;
                          return (
                            <button
                              key={sIdx}
                              type="button"
                              onClick={() =>
                                onAssignQuickbarSlot(
                                  player.id,
                                  sIdx,
                                  bound ? null : { kind: 'potion', potionKind: potKind }
                                )
                              }
                              className={`w-7 h-7 flex items-center justify-center text-[11px] font-mono-num font-bold rounded border cursor-pointer transition-colors ${
                                bound
                                  ? 'bg-amber-500 border-amber-300 text-[#0d1117]'
                                  : 'bg-[#161b22] border-[#30363d] hover:border-amber-400 text-[#c9d1d9]'
                              }`}
                            >
                              {sIdx + 1}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    {onEquipInventory && (
                      <button
                        type="button"
                        disabled={!canEquip}
                        onClick={() => onEquipInventory(player.id, selectedItem.id)}
                        className="flex-1 min-w-[140px] py-2 px-3 text-xs font-semibold bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white rounded flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Sword className="w-3.5 h-3.5" />
                        <span>
                          {!meetsClass
                            ? `Solo ${reqClass}`
                            : !meetsLevel
                            ? `Requiere Nv.${reqLevel}`
                            : 'Equipar'}
                        </span>
                      </button>
                    )}
                    {onSellInventory && (
                      <button
                        type="button"
                        onClick={() => onSellInventory(player.id, selectedItem.id)}
                        className="px-3 py-2 text-xs font-mono-num font-semibold bg-amber-500/90 hover:bg-amber-400 text-[#0d1117] rounded cursor-pointer"
                      >
                        Vender +{sellGold}g
                      </button>
                    )}
                    {onDropInventory && (
                      <button
                        type="button"
                        onClick={() => onDropInventory(player.id, selectedItem.id)}
                        className="px-3 py-2 text-xs font-semibold bg-[#161b22] hover:bg-red-950/70 border border-[#30363d] hover:border-red-500 text-red-300 rounded flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Tirar</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })()
        ) : (
          <div className="text-[11px] text-[#6e7681]">
            Tu mochila está vacía o selecciona un objeto para equipar, vender o asignar.
          </div>
        )}
      </div>

      {/* SECTION 4: Materials Pouch */}
      <div className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-amber-300">Hierbas y Materiales</span>
          <span className="font-mono-num text-[11px] text-[#8b949e]">
            {ownedMaterials.length} tipos
          </span>
        </div>
        {ownedMaterials.length === 0 ? (
          <div className="text-[11px] text-[#6e7681] leading-relaxed">
            Recolecta hierbas con [G] y derrota monstruos para conseguir materiales de forja y alquimia.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {ownedMaterials.map((id) => {
              const mat = CRAFTING_MATERIALS[id];
              return (
                <div
                  key={id}
                  title={mat.description}
                  className="flex items-center justify-between px-2.5 py-1.5 bg-[#161b22] border border-[#30363d] rounded text-[11px]"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold" style={{ color: mat.color }}>
                      {mat.name}
                    </div>
                    <div className="text-[10px] text-[#8b949e] truncate">{mat.description}</div>
                  </div>
                  <span className="font-mono-num text-[#e6edf3] font-bold ml-2 shrink-0">
                    ×{player.materials[id]}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {tooltipState && (
        <ItemHoverTooltip
          item={tooltipState.item}
          x={tooltipState.x}
          y={tooltipState.y}
          playerClassId={player.classId}
          playerLevel={player.level}
          equippedCompareItem={tooltipState.compare}
        />
      )}
    </div>
  );
}

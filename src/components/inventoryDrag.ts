import type { ItemSlot, PotionKind } from '../shared/types.ts';

export type InventoryDragPayload =
  | {
      source: 'grid';
      itemId: string;
      itemKind: 'equipment' | 'potion';
      slot: ItemSlot;
      potionKind?: PotionKind;
      gridW: number;
      gridH: number;
      classRestriction?: string;
    }
  | {
      source: 'equip';
      slot: ItemSlot;
      gridW: number;
      gridH: number;
    };

let activeDragPayload: InventoryDragPayload | null = null;

export function setActiveInventoryDrag(payload: InventoryDragPayload | null): void {
  activeDragPayload = payload;
}

export function getActiveInventoryDrag(): InventoryDragPayload | null {
  return activeDragPayload;
}

export function writeInventoryDragData(
  dt: DataTransfer | null,
  payload: InventoryDragPayload
): void {
  activeDragPayload = payload;
  if (!dt) return;
  dt.effectAllowed = 'move';
  const json = JSON.stringify(payload);
  try {
    dt.setData('application/x-rpg-item', json);
    dt.setData('text/plain', json);
  } catch {
    // Fallback to in-memory payload
  }
}

export function readInventoryDragData(dt: DataTransfer | null): InventoryDragPayload | null {
  if (dt) {
    try {
      const raw = dt.getData('application/x-rpg-item') || dt.getData('text/plain');
      if (raw && raw.startsWith('{')) {
        return JSON.parse(raw) as InventoryDragPayload;
      }
    } catch {
      // Fall back to in-memory payload
    }
  }
  return activeDragPayload;
}

import { MAP_HEIGHT, MAP_WIDTH, SAFE_CITIES, TILE_SIZE } from '../shared/worldMap.ts';

export const FOG_CELL_TILES = 12;
export const FOG_GRID_W = Math.ceil(MAP_WIDTH / FOG_CELL_TILES); // 450
export const FOG_GRID_H = Math.ceil(MAP_HEIGHT / FOG_CELL_TILES); // 300
export const FOG_REVEAL_RADIUS_TILES = 120;

const ALBA_START_TX = SAFE_CITIES[0].centerTx;
const ALBA_START_TY = SAFE_CITIES[0].centerTy;
const ALBA_START_RADIUS_TILES = 85;

const ACTIVE_KEY_PREFIX = 'rpg_con_amigos_fog_v1_';
const SLOT_KEY_PREFIX = 'rpg_con_amigos_fog_slot_v1_';

function sanitizeScope(scope: string): string {
  const clean = scope.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  return clean.slice(0, 64) || 'default';
}

function encodeMaskBase64(bits: Uint8Array): string {
  const byteLen = Math.ceil(bits.length / 8);
  const bytes = new Uint8Array(byteLen);
  for (let i = 0; i < bits.length; i++) {
    if (bits[i]) {
      bytes[i >> 3] |= 1 << (i & 7);
    }
  }
  let binary = '';
  const chunk = 4096;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, Math.min(bytes.length, i + chunk)));
  }
  return btoa(binary);
}

function decodeMaskBase64(b64: string, out: Uint8Array): boolean {
  try {
    const binary = atob(b64);
    out.fill(0);
    const maxBits = Math.min(out.length, binary.length * 8);
    for (let byteIdx = 0; byteIdx < binary.length; byteIdx++) {
      const val = binary.charCodeAt(byteIdx);
      if (val === 0) continue;
      const base = byteIdx * 8;
      for (let bit = 0; bit < 8; bit++) {
        const idx = base + bit;
        if (idx >= maxBits) break;
        if (val & (1 << bit)) out[idx] = 1;
      }
    }
    return true;
  } catch {
    return false;
  }
}

export class FogOfWarManager {
  public readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly explored = new Uint8Array(FOG_GRID_W * FOG_GRID_H);
  private scopeKey = 'default';
  private lastRevealTx = -99999;
  private lastRevealTy = -99999;
  private dirty = false;
  private lastSaveMs = 0;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = FOG_GRID_W;
    this.canvas.height = FOG_GRID_H;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not allocate 2D context for FogOfWarManager');
    }
    this.ctx = ctx;
    this.resetToStarter('default', false);
  }

  public getScopeKey(): string {
    return this.scopeKey;
  }

  public resetToStarter(nextScope?: string, persist = true): void {
    if (nextScope !== undefined) {
      this.scopeKey = sanitizeScope(nextScope);
    }
    this.explored.fill(0);
    this.lastRevealTx = -99999;
    this.lastRevealTy = -99999;
    this.markCircleCells(ALBA_START_TX, ALBA_START_TY, ALBA_START_RADIUS_TILES);
    this.rebuildCanvas();
    this.dirty = true;
    if (persist) this.flush();
  }

  public loadForScope(rawScope: string): void {
    const clean = sanitizeScope(rawScope);
    this.scopeKey = clean;
    this.lastRevealTx = -99999;
    this.lastRevealTy = -99999;
    try {
      const stored = window.localStorage.getItem(`${ACTIVE_KEY_PREFIX}${clean}`);
      if (stored && decodeMaskBase64(stored, this.explored)) {
        // Ensure Aldea del Alba starter zone is always cleared
        this.markCircleCells(ALBA_START_TX, ALBA_START_TY, ALBA_START_RADIUS_TILES);
        this.rebuildCanvas();
        this.dirty = false;
        return;
      }
    } catch {
      // Ignore storage read failure
    }
    this.resetToStarter(clean, true);
  }

  public saveSlotSnapshot(slotId: string): void {
    this.flush();
    try {
      const encoded = encodeMaskBase64(this.explored);
      window.localStorage.setItem(`${SLOT_KEY_PREFIX}${slotId}`, encoded);
    } catch {
      // Ignore quota errors
    }
  }

  public loadSlotSnapshot(slotId: string, rawScope: string): void {
    const clean = sanitizeScope(rawScope);
    this.scopeKey = clean;
    this.lastRevealTx = -99999;
    this.lastRevealTy = -99999;
    try {
      const slotMask = window.localStorage.getItem(`${SLOT_KEY_PREFIX}${slotId}`);
      if (slotMask && decodeMaskBase64(slotMask, this.explored)) {
        this.markCircleCells(ALBA_START_TX, ALBA_START_TY, ALBA_START_RADIUS_TILES);
        this.rebuildCanvas();
        this.dirty = true;
        this.flush();
        return;
      }
    } catch {
      // Ignore storage read failure
    }
    this.loadForScope(clean);
  }

  public deleteSlotSnapshot(slotId: string): void {
    try {
      window.localStorage.removeItem(`${SLOT_KEY_PREFIX}${slotId}`);
    } catch {
      // Ignore storage errors
    }
  }

  public revealAtSimPos(xSim: number, ySim: number): void {
    const tx = Math.max(0, Math.min(MAP_WIDTH - 1, Math.floor(xSim / TILE_SIZE)));
    const ty = Math.max(0, Math.min(MAP_HEIGHT - 1, Math.floor(ySim / TILE_SIZE)));
    if (Math.hypot(tx - this.lastRevealTx, ty - this.lastRevealTy) < 8) {
      if (this.dirty && performance.now() - this.lastSaveMs > 1200) {
        this.flush();
      }
      return;
    }
    this.lastRevealTx = tx;
    this.lastRevealTy = ty;

    const changed = this.markCircleCells(tx, ty, FOG_REVEAL_RADIUS_TILES);
    if (changed) {
      this.punchCanvasCircle(tx, ty, FOG_REVEAL_RADIUS_TILES);
      this.dirty = true;
    }
    if (this.dirty && performance.now() - this.lastSaveMs > 1200) {
      this.flush();
    }
  }

  public isTileExplored(tx: number, ty: number): boolean {
    const cx = Math.max(0, Math.min(FOG_GRID_W - 1, Math.floor(tx / FOG_CELL_TILES)));
    const cy = Math.max(0, Math.min(FOG_GRID_H - 1, Math.floor(ty / FOG_CELL_TILES)));
    return this.explored[cy * FOG_GRID_W + cx] === 1;
  }

  public getExploredPercent(): number {
    let count = 0;
    for (let i = 0; i < this.explored.length; i++) {
      if (this.explored[i]) count++;
    }
    return Math.round((count / this.explored.length) * 100);
  }

  public flush(): void {
    if (!this.dirty) return;
    try {
      const encoded = encodeMaskBase64(this.explored);
      window.localStorage.setItem(`${ACTIVE_KEY_PREFIX}${this.scopeKey}`, encoded);
      this.dirty = false;
      this.lastSaveMs = performance.now();
    } catch {
      // Ignore quota errors
    }
  }

  private markCircleCells(centerTx: number, centerTy: number, radiusTiles: number): boolean {
    const cx = centerTx / FOG_CELL_TILES;
    const cy = centerTy / FOG_CELL_TILES;
    const rCells = radiusTiles / FOG_CELL_TILES;
    const rSq = rCells * rCells;
    const minX = Math.max(0, Math.floor(cx - rCells));
    const maxX = Math.min(FOG_GRID_W - 1, Math.ceil(cx + rCells));
    const minY = Math.max(0, Math.floor(cy - rCells));
    const maxY = Math.min(FOG_GRID_H - 1, Math.ceil(cy + rCells));

    let changed = false;
    for (let gy = minY; gy <= maxY; gy++) {
      const dy = gy + 0.5 - cy;
      const dySq = dy * dy;
      const rowOffset = gy * FOG_GRID_W;
      for (let gx = minX; gx <= maxX; gx++) {
        const dx = gx + 0.5 - cx;
        if (dx * dx + dySq <= rSq) {
          if (this.explored[rowOffset + gx] === 0) {
            this.explored[rowOffset + gx] = 1;
            changed = true;
          }
        }
      }
    }
    return changed;
  }

  private punchCanvasCircle(centerTx: number, centerTy: number, radiusTiles: number): void {
    const gx = centerTx / FOG_CELL_TILES;
    const gy = centerTy / FOG_CELL_TILES;
    const rOuter = (radiusTiles / FOG_CELL_TILES) * 1.12;
    const rInner = (radiusTiles / FOG_CELL_TILES) * 0.72;

    this.ctx.save();
    this.ctx.globalCompositeOperation = 'destination-out';
    const grad = this.ctx.createRadialGradient(gx, gy, rInner, gx, gy, rOuter);
    grad.addColorStop(0, 'rgba(0, 0, 0, 1)');
    grad.addColorStop(0.65, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    this.ctx.fillStyle = grad;
    this.ctx.beginPath();
    this.ctx.arc(gx, gy, rOuter, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();
  }

  private rebuildCanvas(): void {
    const img = this.ctx.createImageData(FOG_GRID_W, FOG_GRID_H);
    const data = img.data;
    const exp = this.explored;

    for (let y = 0; y < FOG_GRID_H; y++) {
      const row = y * FOG_GRID_W;
      for (let x = 0; x < FOG_GRID_W; x++) {
        const idx = row + x;
        const p = idx * 4;
        data[p] = 5;
        data[p + 1] = 9;
        data[p + 2] = 17;

        if (exp[idx] === 1) {
          data[p + 3] = 0;
          continue;
        }

        const cardNear =
          (x > 0 && exp[idx - 1] === 1) ||
          (x + 1 < FOG_GRID_W && exp[idx + 1] === 1) ||
          (y > 0 && exp[idx - FOG_GRID_W] === 1) ||
          (y + 1 < FOG_GRID_H && exp[idx + FOG_GRID_W] === 1);
        if (cardNear) {
          data[p + 3] = 128;
          continue;
        }

        const diagNear =
          (x > 0 && y > 0 && exp[idx - FOG_GRID_W - 1] === 1) ||
          (x + 1 < FOG_GRID_W && y > 0 && exp[idx - FOG_GRID_W + 1] === 1) ||
          (x > 0 && y + 1 < FOG_GRID_H && exp[idx + FOG_GRID_W - 1] === 1) ||
          (x + 1 < FOG_GRID_W && y + 1 < FOG_GRID_H && exp[idx + FOG_GRID_W + 1] === 1);
        data[p + 3] = diagNear ? 192 : 240;
      }
    }
    this.ctx.putImageData(img, 0, 0);
  }
}

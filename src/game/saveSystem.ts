import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase.ts';
import type {
  GameMode,
  GameSnapshot,
  HeroClassId,
  PlayerEntity,
  SaveSlotId,
  SavedGameRecord,
  SavedWorldState,
} from '../shared/types.ts';
import { SAFE_CITIES, TILE_SIZE, getSafeCityAt, getZoneInfo } from '../shared/worldMap.ts';

export const SAVE_SLOT_IDS: SaveSlotId[] = ['autosave', 'slot_1', 'slot_2', 'slot_3'];

export const SAVE_SLOT_LABELS: Record<SaveSlotId, string> = {
  autosave: 'Auto-guardado',
  slot_1: 'Ranura 1',
  slot_2: 'Ranura 2',
  slot_3: 'Ranura 3',
};

const LOCAL_SAVES_KEY = 'rpg_con_amigos_saves_v1';

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((v) => v !== undefined)
      .map((v) => stripUndefinedDeep(v)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      out[k] = stripUndefinedDeep(v);
    }
    return out as T;
  }
  return value;
}

function compactPlayerForSave(p: PlayerEntity): PlayerEntity {
  const clean = stripUndefinedDeep({
    ...p,
    pendingCast: null,
    activeChannel: null,
    statuses: [],
    vx: 0,
    vy: 0,
    vz: 0,
    hitFlash: 0,
    invulnTimer: 0,
    respawnTimer: 0,
  });
  return clean;
}

export function buildSaveRecordFromSnapshot(
  slotId: SaveSlotId,
  snapshot: GameSnapshot,
  localPlayerIds: string[],
  mode: GameMode,
  playTimeSec: number,
  customTitle?: string
): SavedGameRecord | null {
  const locals = snapshot.players.filter((p) => localPlayerIds.includes(p.id));
  const heroes = locals.length > 0 ? locals : snapshot.players.slice(0, 1);
  if (heroes.length === 0) return null;

  const primary = heroes[0];
  const tx = Math.floor(primary.x / TILE_SIZE);
  const ty = Math.floor(primary.y / TILE_SIZE);
  const safeCity = !primary.activeDungeonId ? getSafeCityAt(tx, ty) : null;
  const activeDungeon = primary.activeDungeonId
    ? snapshot.dungeons.find((d) => d.id === primary.activeDungeonId) ?? null
    : null;
  const zoneInfo = getZoneInfo(tx, ty);
  const zoneName = activeDungeon
    ? activeDungeon.name
    : safeCity
    ? safeCity.name
    : zoneInfo?.name || SAFE_CITIES[0].name;

  const defaultTitle =
    slotId === 'autosave'
      ? `Auto · ${primary.name} (Nv.${primary.level})`
      : `${primary.name} · Nv.${primary.level}`;

  const worldState: SavedWorldState = {
    time: Math.max(0, Math.round(snapshot.time)),
    demonKingDefeated: Boolean(snapshot.demonKingDefeated),
    openedChests: snapshot.openedChests.filter((k) => !k.includes(':')).slice(0, 500),
    brokenCrates: snapshot.brokenCrates.filter((k) => !k.includes(':')).slice(0, 500),
  };

  return {
    slotId,
    title: (customTitle?.trim() || defaultTitle).slice(0, 64),
    mode,
    heroName: (primary.name || 'Héroe').slice(0, 24),
    classId: primary.classId,
    level: Math.max(1, Math.floor(primary.level)),
    zoneName: zoneName.slice(0, 80),
    gold: Math.max(0, Math.min(2000000000, Math.floor(primary.gold))),
    etherCoins: Math.max(0, Math.min(100000000, Math.floor(primary.etherCoins))),
    playTimeSec: Math.max(0, Math.round(playTimeSec)),
    players: heroes.slice(0, 4).map(compactPlayerForSave),
    worldState,
    updatedAtMs: Date.now(),
    source: 'local',
  };
}

export function createEmptySlotsMap(): Record<SaveSlotId, SavedGameRecord | null> {
  return {
    autosave: null,
    slot_1: null,
    slot_2: null,
    slot_3: null,
  };
}

export function loadLocalSaveSlots(): Record<SaveSlotId, SavedGameRecord | null> {
  const out = createEmptySlotsMap();
  try {
    const raw = window.localStorage.getItem(LOCAL_SAVES_KEY);
    if (!raw) return out;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return out;
    for (const id of SAVE_SLOT_IDS) {
      const rec = parsed[id];
      if (rec && typeof rec === 'object') {
        const r = rec as SavedGameRecord;
        if (Array.isArray(r.players) && r.players.length > 0) {
          out[id] = { ...r, slotId: id, source: 'local' };
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return out;
}

export function writeLocalSaveSlot(record: SavedGameRecord): void {
  try {
    const all = loadLocalSaveSlots();
    all[record.slotId] = { ...record, source: record.source ?? 'local' };
    window.localStorage.setItem(LOCAL_SAVES_KEY, JSON.stringify(all));
  } catch {
    // ignore quota/private-mode errors
  }
}

export function deleteLocalSaveSlot(slotId: SaveSlotId): void {
  try {
    const all = loadLocalSaveSlots();
    all[slotId] = null;
    window.localStorage.setItem(LOCAL_SAVES_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'number' && Number.isFinite(ts)) return ts;
  return Date.now();
}

export async function loadCloudSaveSlots(
  uid: string
): Promise<Record<SaveSlotId, SavedGameRecord | null>> {
  const out = createEmptySlotsMap();
  const colPath = `users/${uid}/saves`;
  try {
    const snap = await getDocs(collection(db, 'users', uid, 'saves'));
    snap.forEach((docSnap) => {
      const id = docSnap.id as SaveSlotId;
      if (!SAVE_SLOT_IDS.includes(id)) return;
      const d = docSnap.data();
      if (!d || !Array.isArray(d.players) || d.players.length === 0) return;
      out[id] = {
        slotId: id,
        title: typeof d.title === 'string' ? d.title : SAVE_SLOT_LABELS[id],
        mode: d.mode === 'local' || d.mode === 'online' ? d.mode : 'solo',
        heroName: typeof d.heroName === 'string' ? d.heroName : 'Héroe',
        classId: (d.classId as HeroClassId) || 'knight',
        level: typeof d.level === 'number' ? d.level : 1,
        zoneName: typeof d.zoneName === 'string' ? d.zoneName : SAFE_CITIES[0].name,
        gold: typeof d.gold === 'number' ? d.gold : 0,
        etherCoins: typeof d.etherCoins === 'number' ? d.etherCoins : 0,
        playTimeSec: typeof d.playTimeSec === 'number' ? d.playTimeSec : 0,
        players: d.players as PlayerEntity[],
        worldState: (d.worldState as SavedWorldState) ?? {
          time: 0,
          demonKingDefeated: false,
          openedChests: [],
          brokenCrates: [],
        },
        updatedAtMs: toMillis(d.updatedAt),
        source: 'cloud',
      };
    });
    return out;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colPath);
  }
}

export async function saveCloudSlot(uid: string, record: SavedGameRecord): Promise<void> {
  const docPath = `users/${uid}/saves/${record.slotId}`;
  const docRef = doc(db, 'users', uid, 'saves', record.slotId);
  const cleanPlayers = stripUndefinedDeep(record.players.slice(0, 4));
  const cleanWorldState = stripUndefinedDeep({
    time: Math.max(0, Math.round(record.worldState.time || 0)),
    demonKingDefeated: Boolean(record.worldState.demonKingDefeated),
    openedChests: (record.worldState.openedChests || []).slice(0, 500),
    brokenCrates: (record.worldState.brokenCrates || []).slice(0, 500),
  });

  const sharedFields = {
    title: (record.title || SAVE_SLOT_LABELS[record.slotId]).slice(0, 64),
    mode: record.mode,
    heroName: (record.heroName || 'Héroe').slice(0, 24),
    classId: record.classId,
    level: Math.max(1, Math.floor(record.level)),
    zoneName: (record.zoneName || SAFE_CITIES[0].name).slice(0, 80),
    gold: Math.max(0, Math.min(2000000000, Math.floor(record.gold))),
    etherCoins: Math.max(0, Math.min(100000000, Math.floor(record.etherCoins))),
    playTimeSec: Math.max(0, Math.round(record.playTimeSec)),
    players: cleanPlayers,
    worldState: cleanWorldState,
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(docRef);
    if (!existingSnap.exists()) {
      await setDoc(docRef, {
        ownerId: uid,
        slotId: record.slotId,
        ...sharedFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, sharedFields);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
  }
}

export async function deleteCloudSlot(uid: string, slotId: SaveSlotId): Promise<void> {
  const docPath = `users/${uid}/saves/${slotId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'saves', slotId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, docPath);
  }
}

export function mergeSaveSlots(
  localSlots: Record<SaveSlotId, SavedGameRecord | null>,
  cloudSlots: Record<SaveSlotId, SavedGameRecord | null>
): Record<SaveSlotId, SavedGameRecord | null> {
  const merged = createEmptySlotsMap();
  for (const id of SAVE_SLOT_IDS) {
    const loc = localSlots[id];
    const cld = cloudSlots[id];
    if (loc && cld) {
      const winner = cld.updatedAtMs >= loc.updatedAtMs ? cld : loc;
      merged[id] = { ...winner, source: 'both' };
    } else if (cld) {
      merged[id] = { ...cld, source: 'cloud' };
    } else if (loc) {
      merged[id] = { ...loc, source: 'local' };
    }
  }
  return merged;
}

export function getMostRecentSaveSlot(
  slots: Record<SaveSlotId, SavedGameRecord | null>
): SavedGameRecord | null {
  let latest: SavedGameRecord | null = null;
  for (const id of SAVE_SLOT_IDS) {
    const rec = slots[id];
    if (!rec) continue;
    if (!latest || rec.updatedAtMs > latest.updatedAtMs) {
      latest = rec;
    }
  }
  return latest;
}

export function formatPlayTime(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${s}s`;
}

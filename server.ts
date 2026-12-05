import 'dotenv/config';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, type LiveServerMessage, Modality } from '@google/genai';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { RpgSimulation } from './src/shared/rpgEngine.ts';
import { MAP_HEIGHT, MAP_WIDTH, TILE_SIZE } from './src/shared/worldMap.ts';
import type {
  ChatMessage,
  ClientWsMessage,
  GameSnapshot,
  HeroClassId,
  ItemSlot,
  PlayerEntity,
  PlayerInput,
  QuickbarSlotEntry,
  RoomSummary,
  RtcSignalPayload,
  ServerWsMessage,
  StatUpgradeKey,
  VoicePeerInfo,
} from './src/shared/types.ts';

const PORT = Number(process.env.PORT || 3000);
const VALID_CLASSES: HeroClassId[] = ['knight', 'vanguard', 'mage', 'healer'];
const VALID_STATS: StatUpgradeKey[] = ['hp', 'mp', 'energy', 'str', 'agi', 'int', 'vit'];
const VALID_SHOP_ITEMS = ['hp_potion', 'mp_potion', 'energy_potion', 'escape_potion', 'weapon', 'armor', 'ring'] as const;

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const ZERO_INPUT: PlayerInput = {
  moveX: 0,
  moveY: 0,
  aimX: 0,
  aimY: 0,
  aimZ: 0,
  basic: false,
  castSkillId: null,
  jump: false,
  potionHp: false,
  potionMp: false,
  potionEnergy: false,
  potionSmart: false,
  interact: false,
  blocking: false,
};

const RECONNECT_GRACE_MS = 45_000;
const WS_HEARTBEAT_MS = 15_000;
const WS_STALE_TIMEOUT_MS = 32_000;
const WS_BACKPRESSURE_LIMIT = 256 * 1024;

interface ConnectedClient {
  ws: WebSocket;
  playerId: string;
  sessionToken: string;
  playerName: string;
  classId: HeroClassId;
  roomCode: string | null;
  voiceMuted: boolean;
  voiceDeafened: boolean;
  isAlive: boolean;
  lastActiveAt: number;
  lastSentChestsLen: number;
  lastSentLearnedLen: number;
  lastSentCompletedLen: number;
  lastSentWaystonesLen: number;
  lastSentSnapshotTick: number;
}

interface PendingReconnect {
  roomCode: string;
  playerId: string;
  playerName: string;
  classId: HeroClassId;
  sessionToken: string;
  voiceMuted: boolean;
  voiceDeafened: boolean;
  timer: NodeJS.Timeout;
}

interface GameRoom {
  code: string;
  name: string;
  maxPlayers: number;
  sim: RpgSimulation;
  clients: Map<string, ConnectedClient>;
  chat: ChatMessage[];
  lastStepAtMs: number;
  timer: NodeJS.Timeout;
}

const rooms = new Map<string, GameRoom>();
const pendingReconnects = new Map<string, PendingReconnect>();

function pendingKey(roomCode: string, sessionToken: string): string {
  return `${roomCode}:${sessionToken}`;
}

function countPendingForRoom(roomCode: string): number {
  let count = 0;
  for (const entry of pendingReconnects.values()) {
    if (entry.roomCode === roomCode) count++;
  }
  return count;
}

function clearPendingForRoom(roomCode: string) {
  for (const [k, entry] of pendingReconnects.entries()) {
    if (entry.roomCode === roomCode) {
      clearTimeout(entry.timer);
      pendingReconnects.delete(k);
    }
  }
}

function findRoomClientBySessionToken(room: GameRoom, sessionToken: string): ConnectedClient | undefined {
  if (!sessionToken) return undefined;
  for (const c of room.clients.values()) {
    if (c.sessionToken === sessionToken) return c;
  }
  return undefined;
}

function resetClientSyncCounters(client: ConnectedClient) {
  client.lastSentChestsLen = -1;
  client.lastSentLearnedLen = -1;
  client.lastSentCompletedLen = -1;
  client.lastSentWaystonesLen = -1;
  client.lastSentSnapshotTick = -1;
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\r\n\t<>]/g, ' ').trim().slice(0, maxLen);
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function sendMsg(ws: WebSocket, msg: ServerWsMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function slimRemotePlayer(p: PlayerEntity): PlayerEntity {
  return {
    ...p,
    learnedSkills: [],
    skillMastery: {},
    skillMasteryXp: {},
    skillCooldowns: {},
    inventory: [],
    materials: {},
    completedQuestIds: [],
    activeQuests: [],
    discoveredWaystones: [],
  };
}

function buildFilteredSnapshot(
  sim: RpgSimulation,
  viewerId: string,
  viewerDungeonId: string | null,
  opts: {
    forceFull?: boolean;
    omitChests?: boolean;
    omitSelfStatic?: boolean;
  } = {}
): GameSnapshot {
  const snap = sim.snapshot;
  const players = snap.players;
  const worldPlayers = players.filter((p) => (p.activeDungeonId ?? null) === viewerDungeonId);

  const visiblePlayers = players.map((p) => {
    if (p.id !== viewerId) return slimRemotePlayer(p);
    if (!opts.forceFull && opts.omitSelfStatic) {
      return {
        ...p,
        learnedSkills: [],
        completedQuestIds: [],
        discoveredWaystones: [],
      };
    }
    return p;
  });

  const visibleEnemies = snap.enemies.filter((e) => {
    if ((e.dungeonId ?? null) !== viewerDungeonId) return false;
    if (e.isBoss || viewerDungeonId !== null) return true;
    for (const p of worldPlayers) {
      if (Math.hypot(e.x - p.x, e.y - p.y) < 950) return true;
    }
    return false;
  });

  const visibleHerbs =
    viewerDungeonId !== null
      ? []
      : snap.herbs.filter((h) => {
          for (const p of worldPlayers) {
            if (Math.hypot(h.x - p.x, h.y - p.y) < 620) return true;
          }
          return false;
        });

  const visibleGroundLoot =
    viewerDungeonId !== null
      ? snap.groundLoot.filter((l) => (l.dungeonId ?? null) === viewerDungeonId)
      : snap.groundLoot.filter((l) => {
          if (l.dungeonId) return false;
          for (const p of worldPlayers) {
            if (Math.hypot(l.x - p.x, l.y - p.y) < 950) return true;
          }
          return false;
        });

  const activeShrineCooldowns: Record<string, number> = {};
  for (const [sk, cd] of Object.entries(snap.shrineCooldowns)) {
    if (cd > 0) activeShrineCooldowns[sk] = cd;
  }

  return {
    ...snap,
    players: visiblePlayers,
    enemies: visibleEnemies,
    herbs: visibleHerbs,
    projectiles: snap.projectiles.filter((prj) => (prj.dungeonId ?? null) === viewerDungeonId),
    zones: snap.zones.filter((z) => (z.dungeonId ?? null) === viewerDungeonId),
    groundLoot: visibleGroundLoot,
    deathBags: snap.deathBags.filter((b) => (b.dungeonId ?? null) === viewerDungeonId),
    effects: snap.effects.filter((fx) => (fx.dungeonId ?? null) === viewerDungeonId),
    openedChests: !opts.forceFull && opts.omitChests ? [] : snap.openedChests,
    shrineCooldowns: activeShrineCooldowns,
  };
}

function broadcastToRoom(room: GameRoom, msg: ServerWsMessage) {
  const payload = JSON.stringify(msg);
  for (const client of room.clients.values()) {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(payload);
    }
  }
}

function broadcastVoicePeers(room: GameRoom) {
  const peers: VoicePeerInfo[] = [];
  for (const client of room.clients.values()) {
    const p = room.sim.snapshot.players.find((pl) => pl.id === client.playerId);
    peers.push({
      playerId: client.playerId,
      playerName: client.playerName,
      classId: p?.classId ?? client.classId ?? 'knight',
      muted: client.voiceMuted,
      deafened: client.voiceDeafened,
    });
  }
  broadcastToRoom(room, { type: 'rtc:peers', peers });
}

function broadcastRoomSnapshots(room: GameRoom) {
  const snap = room.sim.snapshot;
  const chestsLen = snap.openedChests.length;

  for (const client of room.clients.values()) {
    if (client.ws.readyState !== WebSocket.OPEN) continue;
    if (client.ws.bufferedAmount > WS_BACKPRESSURE_LIMIT) continue;

    const p = snap.players.find((pl) => pl.id === client.playerId);
    const dngId = p?.activeDungeonId ?? null;
    const isTickForward =
      client.lastSentSnapshotTick >= 0 && snap.tick >= client.lastSentSnapshotTick;

    const omitChests = isTickForward && client.lastSentChestsLen === chestsLen;
    const omitSelfStatic =
      Boolean(p) &&
      isTickForward &&
      client.lastSentLearnedLen === p!.learnedSkills.length &&
      client.lastSentCompletedLen === p!.completedQuestIds.length &&
      client.lastSentWaystonesLen === p!.discoveredWaystones.length;

    const msg: ServerWsMessage = {
      type: 'state:snapshot',
      snapshot: buildFilteredSnapshot(room.sim, client.playerId, dngId, {
        omitChests,
        omitSelfStatic,
      }),
      ...(omitChests ? { chestsOmitted: true } : {}),
      ...(omitSelfStatic ? { selfStaticOmitted: true } : {}),
    };

    client.ws.send(JSON.stringify(msg));
    client.lastSentChestsLen = chestsLen;
    client.lastSentSnapshotTick = snap.tick;
    if (p) {
      client.lastSentLearnedLen = p.learnedSkills.length;
      client.lastSentCompletedLen = p.completedQuestIds.length;
      client.lastSentWaystonesLen = p.discoveredWaystones.length;
    }
  }
}

function getRoomSummaries(): RoomSummary[] {
  const list: RoomSummary[] = [];
  for (const room of rooms.values()) {
    const topLevel = room.sim.snapshot.players.reduce((m, p) => Math.max(m, p.level), 1);
    list.push({
      code: room.code,
      name: room.name,
      playerCount: room.clients.size + countPendingForRoom(room.code),
      maxPlayers: room.maxPlayers,
      topLevel,
    });
  }
  return list;
}

function createRoom(roomName: string, maxPlayers: number): GameRoom {
  const code = generateRoomCode();
  const sim = new RpgSimulation('online');
  const safeMax = Math.max(2, Math.min(4, Math.floor(maxPlayers || 4)));

  const room: GameRoom = {
    code,
    name: sanitizeText(roomName, 24) || `Sala ${code}`,
    maxPlayers: safeMax,
    sim,
    clients: new Map(),
    chat: [
      {
        id: `sys_${Date.now()}`,
        sender: 'Sistema',
        text: `Sala ${code} creada en Aldea del Alba. ¡Exploren las zonas y mazmorras juntos!`,
        timestamp: Date.now(),
        system: true,
      },
    ],
    lastStepAtMs: Date.now(),
    timer: setInterval(() => {
      const now = Date.now();
      const dt = Math.min(0.08, Math.max(0.015, (now - room.lastStepAtMs) / 1000));
      room.lastStepAtMs = now;
      sim.step(dt);
      broadcastRoomSnapshots(room);
    }, 62),
  };

  rooms.set(code, room);
  return room;
}

function finalizeRemovePlayer(room: GameRoom, playerId: string, playerName: string, announce: boolean) {
  room.clients.delete(playerId);
  room.sim.removePlayer(playerId);

  if (announce) {
    const sysMsg: ChatMessage = {
      id: `sys_${Date.now()}_${Math.random()}`,
      sender: 'Sistema',
      text: `${playerName} salió de la partida.`,
      timestamp: Date.now(),
      system: true,
    };
    room.chat = [...room.chat.slice(-39), sysMsg];
    broadcastToRoom(room, { type: 'chat:message', message: sysMsg });
  }

  if (room.clients.size === 0 && countPendingForRoom(room.code) === 0) {
    clearInterval(room.timer);
    clearPendingForRoom(room.code);
    rooms.delete(room.code);
  } else if (room.clients.size > 0) {
    broadcastVoicePeers(room);
  }
}

function leaveCurrentRoom(client: ConnectedClient, immediate = true) {
  const code = client.roomCode;
  if (!code) return;
  const room = rooms.get(code);
  client.roomCode = null;
  resetClientSyncCounters(client);
  if (!room) return;

  const pKey = pendingKey(code, client.sessionToken);
  const existingPending = pendingReconnects.get(pKey);
  if (existingPending) {
    clearTimeout(existingPending.timer);
    pendingReconnects.delete(pKey);
  }

  if (immediate) {
    finalizeRemovePlayer(room, client.playerId, client.playerName, true);
    return;
  }

  // Transient disconnect: keep player hero safe in room for RECONNECT_GRACE_MS
  room.clients.delete(client.playerId);
  room.sim.setInput(client.playerId, ZERO_INPUT);
  if (room.clients.size > 0) {
    broadcastVoicePeers(room);
  }

  const timer = setTimeout(() => {
    pendingReconnects.delete(pKey);
    const activeRoom = rooms.get(code);
    if (!activeRoom) return;
    finalizeRemovePlayer(activeRoom, client.playerId, client.playerName, true);
  }, RECONNECT_GRACE_MS);

  pendingReconnects.set(pKey, {
    roomCode: code,
    playerId: client.playerId,
    playerName: client.playerName,
    classId: client.classId,
    sessionToken: client.sessionToken,
    voiceMuted: client.voiceMuted,
    voiceDeafened: client.voiceDeafened,
    timer,
  });
}

function clampAxis(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0;
  return Math.max(-1, Math.min(1, v));
}

function sanitizeCoord(v: unknown, min: number, max: number): number | undefined {
  if (typeof v !== 'number' || !Number.isFinite(v)) return undefined;
  return Math.max(min, Math.min(max, v));
}

function sanitizeInput(raw: unknown): PlayerInput {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawSkill = typeof obj.castSkillId === 'string' ? sanitizeText(obj.castSkillId, 40) : '';
  return {
    moveX: clampAxis(obj.moveX),
    moveY: clampAxis(obj.moveY),
    aimX: clampAxis(obj.aimX),
    aimY: clampAxis(obj.aimY),
    aimZ: clampAxis(obj.aimZ),
    aimDirX: typeof obj.aimDirX === 'number' ? clampAxis(obj.aimDirX) : undefined,
    aimDirY: typeof obj.aimDirY === 'number' ? clampAxis(obj.aimDirY) : undefined,
    aimDirZ: typeof obj.aimDirZ === 'number' ? clampAxis(obj.aimDirZ) : undefined,
    aimTargetX: sanitizeCoord(obj.aimTargetX, 0, MAP_WIDTH * TILE_SIZE),
    aimTargetY: sanitizeCoord(obj.aimTargetY, 0, MAP_HEIGHT * TILE_SIZE),
    aimTargetZ: sanitizeCoord(obj.aimTargetZ, 0, 1200),
    basic: Boolean(obj.basic),
    castSkillId: rawSkill || null,
    jump: Boolean(obj.jump),
    potionHp: Boolean(obj.potionHp),
    potionMp: Boolean(obj.potionMp),
    potionEnergy: Boolean(obj.potionEnergy),
    potionSmart: Boolean(obj.potionSmart),
    interact: Boolean(obj.interact),
    blocking: Boolean(obj.blocking),
  };
}

function getLanUrls(port: number): string[] {
  const urls: string[] = [];
  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === 'IPv4' && !info.internal && !info.address.startsWith('169.254.')) {
        urls.push(`http://${info.address}:${port}`);
      }
    }
  }
  return Array.from(new Set(urls));
}

export interface StartServerOptions {
  port?: number;
  host?: string;
  distDir?: string;
  fallbackRandomPort?: boolean;
}

export interface EmbeddedServerHandle {
  server: http.Server;
  port: number;
  close: () => Promise<void>;
}

export async function startServer(options: StartServerOptions = {}): Promise<EmbeddedServerHandle> {
  const requestedPort = typeof options.port === 'number' ? options.port : PORT;
  const listenHost = options.host || '0.0.0.0';
  let activePort = requestedPort;
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size, voiceReady: Boolean(process.env.GEMINI_API_KEY?.trim()) });
  });

  app.get('/api/network-info', (_req, res) => {
    res.json({ port: activePort, lanUrls: getLanUrls(activePort) });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: getRoomSummaries() });
  });

  const resolveBuiltApkPath = (): string | null => {
    const candidates = [
      path.resolve(process.cwd(), 'release', 'RPG-con-mis-amigos-Android.apk'),
      path.resolve(process.cwd(), 'release', 'rpg-con-mis-amigos.apk'),
      path.resolve(process.cwd(), 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk'),
    ];
    return candidates.find((p) => fs.existsSync(p)) ?? null;
  };

  app.get('/api/apk-info', (_req, res) => {
    const apkPath = resolveBuiltApkPath();
    if (!apkPath) {
      res.json({ available: false, sizeBytes: 0 });
      return;
    }
    const stat = fs.statSync(apkPath);
    res.json({
      available: true,
      filename: 'rpg-con-mis-amigos.apk',
      sizeBytes: stat.size,
      downloadUrl: '/api/download-apk',
    });
  });

  app.get('/api/download-apk', (_req, res) => {
    const apkPath = resolveBuiltApkPath();
    if (!apkPath) {
      res.status(404).json({ error: 'APK no generado todavía.' });
      return;
    }
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.download(apkPath, 'rpg-con-mis-amigos.apk');
  });

  app.post('/api/voice/transcribe', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Falta GEMINI_API_KEY en el servidor (configúrala en Settings > Secrets).',
      });
      return;
    }
    const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64 : '';
    const mimeType =
      typeof req.body?.mimeType === 'string' && req.body.mimeType.startsWith('audio/')
        ? req.body.mimeType
        : 'audio/webm';
    if (!audioBase64 || audioBase64.length > 3_500_000) {
      res.status(400).json({ error: 'Audio inválido o demasiado largo.' });
      return;
    }
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            { inlineData: { mimeType, data: audioBase64 } },
            {
              text: 'Transcribe el audio hablado en español exactamente palabra por palabra. Si no hay voz clara, devuelve una cadena vacía.',
            },
          ],
        },
      });
      res.json({ text: (response.text ?? '').trim() });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al transcribir audio.';
      res.status(502).json({ error: msg });
    }
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 512 * 1024 });
  const voiceWss = new WebSocketServer({ noServer: true, maxPayload: 512 * 1024 });

  server.on('upgrade', (req, socket, head) => {
    const pathname = new URL(req.url || '/', 'http://localhost').pathname;
    if (pathname === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    } else if (pathname === '/ws-voice') {
      voiceWss.handleUpgrade(req, socket, head, (ws) => {
        voiceWss.emit('connection', ws, req);
      });
    } else {
      socket.destroy();
    }
  });

  voiceWss.on('connection', (clientWs) => {
    const ai = createGeminiClient();
    if (!ai) {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(
          JSON.stringify({
            type: 'error',
            code: 'NO_API_KEY',
            message: 'Falta GEMINI_API_KEY en el servidor (Settings > Secrets).',
          })
        );
        clientWs.close();
      }
      return;
    }

    let closed = false;
    const sendToClient = (payload: Record<string, unknown>) => {
      if (!closed && clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    const sessionPromise = ai.live
      .connect({
        model: 'gemini-3.5-transcribe-live',
        config: {
          responseModalities: [Modality.TEXT],
          inputAudioTranscription: {
            languageCodes: [],
          },
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            if (closed) return;
            const content = message.serverContent;
            if (content?.interimInputTranscription?.text) {
              sendToClient({
                type: 'interim',
                text: content.interimInputTranscription.text,
              });
            }
            if (content?.inputTranscription?.text) {
              sendToClient({
                type: 'transcript',
                text: content.inputTranscription.text,
              });
            }
            if (content?.turnComplete) {
              sendToClient({ type: 'turn_complete' });
            }
          },
          onerror: (err: unknown) => {
            const msg = err instanceof Error ? err.message : String(err || 'Error de conexión');
            sendToClient({
              type: 'error',
              code: 'LIVE_ERROR',
              message: `Error en transcripción en vivo: ${msg}`,
            });
          },
          onclose: () => {
            if (!closed && clientWs.readyState === WebSocket.OPEN) {
              sendToClient({ type: 'closed' });
              clientWs.close();
            }
          },
        },
      })
      .then((session) => {
        if (closed) {
          session.close();
          return null;
        }
        sendToClient({ type: 'ready' });
        return session;
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message : String(err || 'Error al iniciar sesión');
        sendToClient({
          type: 'error',
          code: 'CONNECT_FAILED',
          message: `No se pudo iniciar transcripción en vivo: ${msg}`,
        });
        if (!closed && clientWs.readyState === WebSocket.OPEN) {
          clientWs.close();
        }
        return null;
      });

    clientWs.on('message', (data) => {
      if (closed) return;
      let parsed: { type?: string; audio?: string } | null = null;
      try {
        parsed = JSON.parse(data.toString()) as { type?: string; audio?: string };
      } catch {
        return;
      }
      if (!parsed || typeof parsed.audio !== 'string' || parsed.audio.length === 0) return;
      const audioData = parsed.audio;
      void sessionPromise.then((session) => {
        if (!session || closed) return;
        try {
          session.sendRealtimeInput({
            audio: { data: audioData, mimeType: 'audio/pcm;rate=16000' },
          });
        } catch {
          // ignore send on closing socket
        }
      });
    });

    clientWs.on('close', () => {
      closed = true;
      void sessionPromise.then((session) => {
        if (session) {
          try {
            session.close();
          } catch {
            // ignore
          }
        }
      });
    });
  });

  const clientByWs = new Map<WebSocket, ConnectedClient>();
  const heartbeatInterval = setInterval(() => {
    const now = Date.now();
    for (const ws of wss.clients) {
      const c = clientByWs.get(ws);
      if (c && !c.isAlive && now - c.lastActiveAt > WS_STALE_TIMEOUT_MS) {
        ws.terminate();
        continue;
      }
      if (c) c.isAlive = false;
      if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.ping();
        } catch {
          // ignore
        }
      }
    }
  }, WS_HEARTBEAT_MS);

  wss.on('connection', (ws) => {
    const client: ConnectedClient = {
      ws,
      playerId: `p_${Math.random().toString(36).slice(2, 10)}`,
      sessionToken: `srv_${Math.random().toString(36).slice(2, 10)}`,
      playerName: 'Aventurero',
      classId: 'knight',
      roomCode: null,
      voiceMuted: false,
      voiceDeafened: false,
      isAlive: true,
      lastActiveAt: Date.now(),
      lastSentChestsLen: -1,
      lastSentLearnedLen: -1,
      lastSentCompletedLen: -1,
      lastSentWaystonesLen: -1,
      lastSentSnapshotTick: -1,
    };
    clientByWs.set(ws, client);

    ws.on('pong', () => {
      client.isAlive = true;
      client.lastActiveAt = Date.now();
    });

    ws.on('message', (data) => {
      client.isAlive = true;
      client.lastActiveAt = Date.now();
      let msg: ClientWsMessage;
      try {
        msg = JSON.parse(data.toString()) as ClientWsMessage;
      } catch {
        return;
      }

      if (!msg || typeof msg.type !== 'string') return;

      switch (msg.type) {
        case 'ping': {
          sendMsg(ws, { type: 'pong', ts: typeof msg.ts === 'number' ? msg.ts : Date.now() });
          break;
        }
        case 'room:list': {
          sendMsg(ws, { type: 'room:list_result', rooms: getRoomSummaries() });
          break;
        }
        case 'room:create': {
          leaveCurrentRoom(client, true);
          const classId: HeroClassId = VALID_CLASSES.includes(msg.classId) ? msg.classId : 'knight';
          client.classId = classId;
          client.playerName = sanitizeText(msg.playerName, 16) || 'Héroe';
          if (typeof msg.sessionToken === 'string' && msg.sessionToken.trim()) {
            client.sessionToken = sanitizeText(msg.sessionToken, 64) || client.sessionToken;
          }
          const room = createRoom(msg.roomName, msg.maxPlayers);
          room.clients.set(client.playerId, client);
          client.roomCode = room.code;
          resetClientSyncCounters(client);
          if (msg.savedHero && typeof msg.savedHero === 'object') {
            room.sim.addSavedPlayer(
              client.playerId,
              { ...msg.savedHero, name: client.playerName, classId },
              false
            );
          } else {
            room.sim.addPlayer(client.playerId, client.playerName, classId);
          }
          sendMsg(ws, {
            type: 'room:joined',
            code: room.code,
            roomName: room.name,
            playerId: client.playerId,
            sessionToken: client.sessionToken,
            snapshot: buildFilteredSnapshot(room.sim, client.playerId, null, { forceFull: true }),
            chat: room.chat,
          });
          broadcastVoicePeers(room);
          break;
        }
        case 'room:join': {
          const code = sanitizeText(msg.code, 8).toUpperCase();
          const room = rooms.get(code);
          if (!room) {
            sendMsg(ws, { type: 'room:error', message: `No existe ninguna sala con el código "${code}".` });
            return;
          }
          const incomingToken =
            typeof msg.sessionToken === 'string' ? sanitizeText(msg.sessionToken, 64) : '';
          const matchingPending = incomingToken
            ? pendingReconnects.get(pendingKey(code, incomingToken))
            : undefined;
          const matchingActive =
            !matchingPending && incomingToken
              ? findRoomClientBySessionToken(room, incomingToken)
              : undefined;
          const reusedExistingSlot = Boolean(matchingPending || matchingActive);
          const occupiedSlots =
            room.clients.size + countPendingForRoom(code) - (reusedExistingSlot ? 1 : 0);
          if (occupiedSlots >= room.maxPlayers) {
            sendMsg(ws, { type: 'room:error', message: 'La sala está llena.' });
            return;
          }
          leaveCurrentRoom(client, true);
          const classId: HeroClassId = VALID_CLASSES.includes(msg.classId) ? msg.classId : 'knight';
          client.classId = classId;
          client.playerName = sanitizeText(msg.playerName, 16) || 'Héroe';
          if (incomingToken) {
            client.sessionToken = incomingToken;
          }
          if (matchingPending) {
            clearTimeout(matchingPending.timer);
            pendingReconnects.delete(pendingKey(code, incomingToken));
            client.playerId = matchingPending.playerId;
            client.voiceMuted = matchingPending.voiceMuted;
            client.voiceDeafened = matchingPending.voiceDeafened;
          } else if (matchingActive && matchingActive !== client) {
            client.playerId = matchingActive.playerId;
            client.voiceMuted = matchingActive.voiceMuted;
            client.voiceDeafened = matchingActive.voiceDeafened;
            matchingActive.roomCode = null;
            room.clients.delete(matchingActive.playerId);
            resetClientSyncCounters(matchingActive);
            try {
              matchingActive.ws.terminate();
            } catch {
              // ignore
            }
          }
          room.clients.set(client.playerId, client);
          client.roomCode = room.code;
          resetClientSyncCounters(client);
          const existingPlayer = room.sim.snapshot.players.find((pl) => pl.id === client.playerId);
          if (!existingPlayer) {
            if (msg.savedHero && typeof msg.savedHero === 'object') {
              room.sim.addSavedPlayer(
                client.playerId,
                { ...msg.savedHero, name: client.playerName, classId },
                false
              );
            } else {
              room.sim.addPlayer(client.playerId, client.playerName, classId);
            }
          }

          if (!reusedExistingSlot) {
            const sysMsg: ChatMessage = {
              id: `sys_${Date.now()}_${Math.random()}`,
              sender: 'Sistema',
              text: `${client.playerName} se unió a la sala.`,
              timestamp: Date.now(),
              system: true,
            };
            room.chat = [...room.chat.slice(-39), sysMsg];
            broadcastToRoom(room, { type: 'chat:message', message: sysMsg });
          }

          const viewer = room.sim.snapshot.players.find((pl) => pl.id === client.playerId);
          sendMsg(ws, {
            type: 'room:joined',
            code: room.code,
            roomName: room.name,
            playerId: client.playerId,
            sessionToken: client.sessionToken,
            rejoined: reusedExistingSlot,
            snapshot: buildFilteredSnapshot(
              room.sim,
              client.playerId,
              viewer?.activeDungeonId ?? null,
              { forceFull: true }
            ),
            chat: room.chat,
          });
          broadcastVoicePeers(room);
          break;
        }
        case 'room:rejoin': {
          const code = sanitizeText(msg.code, 8).toUpperCase();
          const room = rooms.get(code);
          if (!room) {
            sendMsg(ws, {
              type: 'room:expired',
              code,
              message: `La sala ${code} expiró o fue cerrada.`,
            });
            return;
          }
          const incomingToken = sanitizeText(msg.sessionToken, 64);
          if (incomingToken) {
            client.sessionToken = incomingToken;
          }
          const pKey = pendingKey(code, client.sessionToken);
          const pending = pendingReconnects.get(pKey);
          const activeMatch = !pending
            ? findRoomClientBySessionToken(room, client.sessionToken)
            : undefined;
          const classId: HeroClassId = VALID_CLASSES.includes(msg.classId) ? msg.classId : 'knight';
          client.classId = classId;
          client.playerName =
            sanitizeText(msg.playerName, 16) ||
            pending?.playerName ||
            activeMatch?.playerName ||
            'Héroe';

          if (pending) {
            clearTimeout(pending.timer);
            pendingReconnects.delete(pKey);
            client.playerId = pending.playerId;
            client.voiceMuted = pending.voiceMuted;
            client.voiceDeafened = pending.voiceDeafened;
          } else if (activeMatch && activeMatch !== client) {
            // Take over half-open socket without triggering close-grace or double slot count
            client.playerId = activeMatch.playerId;
            client.voiceMuted = activeMatch.voiceMuted;
            client.voiceDeafened = activeMatch.voiceDeafened;
            activeMatch.roomCode = null;
            room.clients.delete(activeMatch.playerId);
            resetClientSyncCounters(activeMatch);
            try {
              activeMatch.ws.terminate();
            } catch {
              // ignore
            }
          } else if (!activeMatch) {
            const occupied = room.clients.size + countPendingForRoom(code);
            if (occupied >= room.maxPlayers) {
              sendMsg(ws, {
                type: 'room:expired',
                code,
                message: 'La sala alcanzó el límite de jugadores tras tu desconexión.',
              });
              return;
            }
          }

          if (client.roomCode && client.roomCode !== code) {
            leaveCurrentRoom(client, true);
          }

          // Replace stale socket if same playerId still lingered in room.clients
          const priorClient = room.clients.get(client.playerId);
          if (priorClient && priorClient !== client) {
            priorClient.roomCode = null;
            resetClientSyncCounters(priorClient);
            try {
              priorClient.ws.terminate();
            } catch {
              // ignore
            }
          }

          room.clients.set(client.playerId, client);
          client.roomCode = room.code;
          resetClientSyncCounters(client);

          const existingHero = room.sim.snapshot.players.find((pl) => pl.id === client.playerId);
          if (!existingHero) {
            if (msg.savedHero && typeof msg.savedHero === 'object') {
              room.sim.addSavedPlayer(
                client.playerId,
                { ...msg.savedHero, name: client.playerName, classId },
                false
              );
            } else {
              room.sim.addPlayer(client.playerId, client.playerName, classId);
            }
          }

          const viewer = room.sim.snapshot.players.find((pl) => pl.id === client.playerId);
          sendMsg(ws, {
            type: 'room:joined',
            code: room.code,
            roomName: room.name,
            playerId: client.playerId,
            sessionToken: client.sessionToken,
            rejoined: true,
            snapshot: buildFilteredSnapshot(
              room.sim,
              client.playerId,
              viewer?.activeDungeonId ?? null,
              { forceFull: true }
            ),
            chat: room.chat,
          });
          broadcastVoicePeers(room);
          break;
        }
        case 'room:leave': {
          leaveCurrentRoom(client, true);
          break;
        }
        case 'player:input': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room) return;
          room.sim.setInput(client.playerId, sanitizeInput(msg.input));
          break;
        }
        case 'player:upgrade_stat': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room || !VALID_STATS.includes(msg.stat)) return;
          room.sim.upgradeStat(client.playerId, msg.stat);
          break;
        }
        case 'player:upgrade_mastery': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room || typeof msg.skillId !== 'string') return;
          room.sim.upgradeSkillMastery(client.playerId, sanitizeText(msg.skillId, 40));
          break;
        }
        case 'player:select_skill': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room || typeof msg.skillId !== 'string') return;
          room.sim.selectSkill(client.playerId, sanitizeText(msg.skillId, 40));
          break;
        }
        case 'player:cancel_cast': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room) return;
          room.sim.cancelCast(client.playerId);
          break;
        }
        case 'player:stop_channel': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room) return;
          room.sim.stopChannel(client.playerId, 'Canalización detenida');
          break;
        }
        case 'player:complete_incantation': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room || typeof msg.skillId !== 'string') return;
          room.sim.completeIncantation(client.playerId, sanitizeText(msg.skillId, 40));
          break;
        }
        case 'player:launch_spell': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (
            !room ||
            typeof msg.skillId !== 'string' ||
            typeof msg.targetX !== 'number' ||
            typeof msg.targetY !== 'number' ||
            !Number.isFinite(msg.targetX) ||
            !Number.isFinite(msg.targetY)
          ) {
            return;
          }
          const maxW = MAP_WIDTH * TILE_SIZE;
          const maxH = MAP_HEIGHT * TILE_SIZE;
          const tx = Math.max(0, Math.min(maxW, msg.targetX));
          const ty = Math.max(0, Math.min(maxH, msg.targetY));
          const tz =
            typeof msg.targetZ === 'number' && Number.isFinite(msg.targetZ)
              ? Math.max(0, Math.min(420, msg.targetZ))
              : 34;
          room.sim.launchReadySpell(client.playerId, sanitizeText(msg.skillId, 40), tx, ty, tz);
          break;
        }
        case 'player:teleport_waystone': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room || typeof msg.waystoneId !== 'string') return;
          room.sim.teleportToWaystone(client.playerId, sanitizeText(msg.waystoneId, 32));
          break;
        }
        case 'player:buy_shop': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room || !VALID_SHOP_ITEMS.includes(msg.kind)) return;
          room.sim.buyFromTownShop(client.playerId, msg.kind);
          break;
        }
        case 'player:use_potion': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (
            !room ||
            (msg.kind !== 'hp' &&
              msg.kind !== 'mp' &&
              msg.kind !== 'energy' &&
              msg.kind !== 'escape')
          ) {
            return;
          }
          room.sim.usePotion(client.playerId, msg.kind);
          break;
        }
        case 'player:set_quickbar_slot': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (
            !room ||
            typeof msg.slotIndex !== 'number' ||
            !Number.isInteger(msg.slotIndex) ||
            msg.slotIndex < 0 ||
            msg.slotIndex >= 9
          ) {
            return;
          }
          let cleanEntry: QuickbarSlotEntry | null = null;
          if (msg.entry !== null) {
            if (!msg.entry || typeof msg.entry !== 'object') return;
            if (msg.entry.kind === 'skill' && typeof msg.entry.skillId === 'string') {
              cleanEntry = { kind: 'skill', skillId: sanitizeText(msg.entry.skillId, 40) };
            } else if (
              msg.entry.kind === 'potion' &&
              (msg.entry.potionKind === 'hp' ||
                msg.entry.potionKind === 'mp' ||
                msg.entry.potionKind === 'energy' ||
                msg.entry.potionKind === 'escape')
            ) {
              cleanEntry = { kind: 'potion', potionKind: msg.entry.potionKind };
            } else {
              return;
            }
          }
          room.sim.setQuickbarSlot(client.playerId, msg.slotIndex, cleanEntry);
          break;
        }
        case 'player:register_guild': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room || typeof msg.npcId !== 'string') return;
          room.sim.registerGuild(client.playerId, sanitizeText(msg.npcId, 36));
          break;
        }
        case 'player:craft_recipe': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room || typeof msg.npcId !== 'string' || typeof msg.recipeId !== 'string') return;
          room.sim.craftRecipe(
            client.playerId,
            sanitizeText(msg.npcId, 36),
            sanitizeText(msg.recipeId, 40)
          );
          break;
        }
        case 'player:rest': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room) return;
          room.sim.restInSafeCity(client.playerId);
          break;
        }
        case 'player:equip_inventory': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          const validSlots = new Set([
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
          ]);
          if (!room || typeof msg.itemId !== 'string') return;
          const tSlot =
            typeof msg.targetSlot === 'string' && validSlots.has(msg.targetSlot)
              ? (msg.targetSlot as ItemSlot)
              : undefined;
          room.sim.equipInventoryItem(client.playerId, sanitizeText(msg.itemId, 48), tSlot);
          break;
        }
        case 'player:move_inventory_item': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (
            !room ||
            typeof msg.itemId !== 'string' ||
            typeof msg.targetX !== 'number' ||
            typeof msg.targetY !== 'number' ||
            !Number.isInteger(msg.targetX) ||
            !Number.isInteger(msg.targetY)
          ) {
            return;
          }
          room.sim.moveInventoryItem(
            client.playerId,
            sanitizeText(msg.itemId, 48),
            msg.targetX,
            msg.targetY
          );
          break;
        }
        case 'player:unequip_slot': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          const validSlots = new Set([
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
          ]);
          if (!room || typeof msg.slot !== 'string' || !validSlots.has(msg.slot)) {
            return;
          }
          const tx = typeof msg.targetX === 'number' && Number.isInteger(msg.targetX) ? msg.targetX : undefined;
          const ty = typeof msg.targetY === 'number' && Number.isInteger(msg.targetY) ? msg.targetY : undefined;
          room.sim.unequipInventorySlot(client.playerId, msg.slot as ItemSlot, tx, ty);
          break;
        }
        case 'player:use_inventory_potion': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room || typeof msg.itemId !== 'string') return;
          room.sim.useInventoryPotion(client.playerId, sanitizeText(msg.itemId, 48));
          break;
        }
        case 'player:sell_inventory': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room || typeof msg.itemId !== 'string') return;
          room.sim.sellInventoryItem(client.playerId, sanitizeText(msg.itemId, 48));
          break;
        }
        case 'player:drop_inventory': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room || typeof msg.itemId !== 'string') return;
          room.sim.dropInventoryItem(client.playerId, sanitizeText(msg.itemId, 48));
          break;
        }
        case 'player:enchant_equipped': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          const validSlots = new Set([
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
          ]);
          if (!room || typeof msg.slot !== 'string' || !validSlots.has(msg.slot)) {
            return;
          }
          room.sim.enchantEquippedItem(client.playerId, msg.slot as ItemSlot);
          break;
        }
        case 'player:repair_item': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          const validSlots = new Set([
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
          ]);
          if (!room || typeof msg.npcId !== 'string') return;
          const slot =
            typeof msg.slot === 'string' && validSlots.has(msg.slot)
              ? (msg.slot as ItemSlot)
              : undefined;
          const itemId = typeof msg.itemId === 'string' ? sanitizeText(msg.itemId, 48) : undefined;
          room.sim.repairItem(client.playerId, sanitizeText(msg.npcId, 36), { slot, itemId });
          break;
        }
        case 'player:repair_all': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room || typeof msg.npcId !== 'string') return;
          room.sim.repairAllEquipment(client.playerId, sanitizeText(msg.npcId, 36));
          break;
        }
        case 'player:buy_npc_item': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (
            !room ||
            typeof msg.npcId !== 'string' ||
            typeof msg.itemIndex !== 'number' ||
            !Number.isInteger(msg.itemIndex) ||
            msg.itemIndex < 0 ||
            msg.itemIndex > 80
          ) {
            return;
          }
          room.sim.buyNpcGearItem(
            client.playerId,
            sanitizeText(msg.npcId, 36),
            msg.itemIndex
          );
          break;
        }
        case 'player:npc_accept_quest': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room || typeof msg.npcId !== 'string' || typeof msg.questId !== 'string') return;
          room.sim.acceptNpcQuest(
            client.playerId,
            sanitizeText(msg.npcId, 32),
            sanitizeText(msg.questId, 40)
          );
          break;
        }
        case 'player:npc_complete_quest': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room || typeof msg.npcId !== 'string' || typeof msg.questId !== 'string') return;
          room.sim.completeNpcQuest(
            client.playerId,
            sanitizeText(msg.npcId, 32),
            sanitizeText(msg.questId, 40)
          );
          break;
        }
        case 'player:npc_buy_skill': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room || typeof msg.npcId !== 'string' || typeof msg.skillId !== 'string') return;
          room.sim.buyNpcSkill(
            client.playerId,
            sanitizeText(msg.npcId, 32),
            sanitizeText(msg.skillId, 40)
          );
          break;
        }
        case 'player:exchange_currency': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (
            !room ||
            (msg.direction !== 'gold_to_ether' && msg.direction !== 'ether_to_gold') ||
            typeof msg.amount !== 'number' ||
            !Number.isFinite(msg.amount)
          ) {
            return;
          }
          room.sim.exchangeCurrency(client.playerId, msg.direction, msg.amount);
          break;
        }
        case 'player:trade_player': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (
            !room ||
            typeof msg.targetPlayerId !== 'string' ||
            typeof msg.etherCoins !== 'number' ||
            !Number.isFinite(msg.etherCoins)
          ) {
            return;
          }
          room.sim.tradeEtherToPlayer(
            client.playerId,
            sanitizeText(msg.targetPlayerId, 32),
            msg.etherCoins
          );
          break;
        }
        case 'room:reset_world': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room) return;
          room.sim.resetWorld();
          break;
        }
        case 'chat:send': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room) return;
          const text = sanitizeText(msg.text, 140);
          if (!text) return;
          const chatMsg: ChatMessage = {
            id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            sender: client.playerName,
            text,
            timestamp: Date.now(),
          };
          room.chat = [...room.chat.slice(-39), chatMsg];
          broadcastToRoom(room, { type: 'chat:message', message: chatMsg });
          break;
        }
        case 'rtc:voice_state': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room) return;
          client.voiceMuted = Boolean(msg.muted);
          client.voiceDeafened = Boolean(msg.deafened);
          broadcastVoicePeers(room);
          break;
        }
        case 'rtc:signal': {
          if (!client.roomCode) return;
          const room = rooms.get(client.roomCode);
          if (!room || typeof msg.targetPlayerId !== 'string' || !msg.signal || typeof msg.signal !== 'object') {
            return;
          }
          const targetId = sanitizeText(msg.targetPlayerId, 32);
          if (!targetId || targetId === client.playerId) return;
          const targetClient = room.clients.get(targetId);
          if (!targetClient) return;
          const cleanSignal: RtcSignalPayload = {};
          if (
            msg.signal.sdp &&
            typeof msg.signal.sdp === 'object' &&
            typeof msg.signal.sdp.type === 'string' &&
            (msg.signal.sdp.sdp === undefined || typeof msg.signal.sdp.sdp === 'string')
          ) {
            cleanSignal.sdp = {
              type: msg.signal.sdp.type.slice(0, 16),
              sdp: msg.signal.sdp.sdp ? msg.signal.sdp.sdp.slice(0, 32000) : undefined,
            };
          }
          if (
            msg.signal.candidate &&
            typeof msg.signal.candidate === 'object' &&
            typeof msg.signal.candidate.candidate === 'string'
          ) {
            cleanSignal.candidate = {
              candidate: msg.signal.candidate.candidate.slice(0, 1024),
              sdpMid:
                typeof msg.signal.candidate.sdpMid === 'string'
                  ? msg.signal.candidate.sdpMid.slice(0, 64)
                  : null,
              sdpMLineIndex:
                typeof msg.signal.candidate.sdpMLineIndex === 'number' &&
                Number.isInteger(msg.signal.candidate.sdpMLineIndex)
                  ? msg.signal.candidate.sdpMLineIndex
                  : null,
              usernameFragment:
                typeof msg.signal.candidate.usernameFragment === 'string'
                  ? msg.signal.candidate.usernameFragment.slice(0, 64)
                  : null,
            };
          }
          if (!cleanSignal.sdp && !cleanSignal.candidate) return;
          sendMsg(targetClient.ws, {
            type: 'rtc:signal',
            fromPlayerId: client.playerId,
            signal: cleanSignal,
          });
          break;
        }
      }
    });

    ws.on('close', () => {
      clientByWs.delete(ws);
      leaveCurrentRoom(client, false);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    const candidates = [
      options.distDir,
      process.env.APP_DIST_DIR,
      path.resolve(currentDir, '..', 'dist'),
      path.resolve(process.cwd(), 'dist'),
    ].filter((p): p is string => Boolean(p));
    const distPath =
      candidates.find((p) => fs.existsSync(path.join(p, 'index.html'))) ??
      candidates.find((p) => fs.existsSync(p)) ??
      path.resolve(currentDir, '..', 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const listenOnPort = (targetPort: number): Promise<number> =>
    new Promise((resolve, reject) => {
      const onError = (err: NodeJS.ErrnoException) => {
        server.off('listening', onListening);
        if (err.code === 'EADDRINUSE' && options.fallbackRandomPort && targetPort !== 0) {
          listenOnPort(0).then(resolve, reject);
          return;
        }
        reject(err);
      };
      const onListening = () => {
        server.off('error', onError);
        const addr = server.address();
        const boundPort = typeof addr === 'object' && addr ? addr.port : targetPort;
        resolve(boundPort);
      };
      server.once('error', onError);
      server.once('listening', onListening);
      server.listen(targetPort, listenHost);
    });

  activePort = await listenOnPort(requestedPort);
  const lanUrls = getLanUrls(activePort);
  console.log('');
  console.log('===============================================');
  console.log('  RPG con amigos - Servidor listo para jugar');
  console.log(`  Tu PC:     http://localhost:${activePort}`);
  if (lanUrls.length > 0) {
    for (const u of lanUrls) {
      console.log(`  Red LAN:   ${u}  (comparte esta direccion con tus 3 amigos)`);
    }
  }
  console.log('===============================================');
  console.log('');

  return {
    server,
    port: activePort,
    close: async () => {
      clearInterval(heartbeatInterval);
      for (const entry of pendingReconnects.values()) {
        clearTimeout(entry.timer);
      }
      pendingReconnects.clear();
      for (const room of rooms.values()) {
        clearInterval(room.timer);
      }
      rooms.clear();
      wss.close();
      voiceWss.close();
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
    },
  };
}

if (process.env.ELECTRON_EMBEDDED_SERVER !== '1') {
  void startServer();
}

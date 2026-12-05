import type { ClientWsMessage, HeroClassId, PlayerEntity, ServerWsMessage } from '../shared/types.ts';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected';

export interface ActiveRoomSession {
  code: string;
  playerName: string;
  classId: HeroClassId;
  savedHero?: PlayerEntity;
}

const SERVER_URL_STORAGE_KEY = 'rpg_con_amigos_server_url';
const SESSION_TOKEN_STORAGE_KEY = 'rpg_con_amigos_session_token';

function createOrLoadSessionToken(): string {
  const gen = () => `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  if (typeof window === 'undefined') return gen();
  try {
    const existing = window.sessionStorage.getItem(SESSION_TOKEN_STORAGE_KEY);
    if (existing && existing.length >= 8) return existing;
    const fresh = gen();
    window.sessionStorage.setItem(SESSION_TOKEN_STORAGE_KEY, fresh);
    return fresh;
  } catch {
    return gen();
  }
}

export function getSavedServerUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(SERVER_URL_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveServerUrl(raw: string): string {
  const clean = raw.trim();
  if (typeof window !== 'undefined') {
    try {
      if (clean) window.localStorage.setItem(SERVER_URL_STORAGE_KEY, clean);
      else window.localStorage.removeItem(SERVER_URL_STORAGE_KEY);
    } catch {
      // ignore storage failure
    }
  }
  return clean;
}

const DEFAULT_NATIVE_SERVER_URL =
  'https://ais-pre-n3ztvkp7nbjcndmtm23itg-148356987852.us-west1.run.app';

export function isNativeCapacitor(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
}

function getEffectiveServerOverride(customInput?: string): string {
  const explicit = (customInput ?? getSavedServerUrl()).trim();
  if (explicit) return explicit;
  return isNativeCapacitor() ? DEFAULT_NATIVE_SERVER_URL : '';
}

function resolveWsBaseUrl(wsPath: '/ws' | '/ws-voice', customInput?: string): string {
  const override = getEffectiveServerOverride(customInput);
  if (override) {
    let normalized = override;
    if (override.startsWith('http://') || override.startsWith('https://')) {
      const wsProto = override.startsWith('https://') ? 'wss://' : 'ws://';
      normalized = `${wsProto}${override.replace(/^https?:\/\//, '')}`;
    } else if (!override.startsWith('ws://') && !override.startsWith('wss://')) {
      const hasPort = override.includes(':');
      normalized = `ws://${override.replace(/\/+$/, '')}${hasPort ? '' : ':3000'}`;
    }
    const stripped = normalized.replace(/\/+(ws|ws-voice)\/?$/, '').replace(/\/+$/, '');
    return `${stripped}${wsPath}`;
  }
  if (
    typeof window !== 'undefined' &&
    (window.location.protocol === 'http:' || window.location.protocol === 'https:')
  ) {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}${wsPath}`;
  }
  return `ws://127.0.0.1:3000${wsPath}`;
}

export function resolveWsUrl(customInput?: string): string {
  return resolveWsBaseUrl('/ws', customInput);
}

export function resolveVoiceWsUrl(customInput?: string): string {
  return resolveWsBaseUrl('/ws-voice', customInput);
}

export function resolveApiUrl(apiPath: string, customInput?: string): string {
  const cleanPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  const override = getEffectiveServerOverride(customInput);
  if (!override) return cleanPath;
  let httpBase = override;
  if (override.startsWith('ws://')) {
    httpBase = `http://${override.slice(5)}`;
  } else if (override.startsWith('wss://')) {
    httpBase = `https://${override.slice(6)}`;
  } else if (!override.startsWith('http://') && !override.startsWith('https://')) {
    const hasPort = override.includes(':');
    httpBase = `http://${override.replace(/\/+$/, '')}${hasPort ? '' : ':3000'}`;
  }
  const stripped = httpBase.replace(/\/+(ws|ws-voice)\/?$/, '').replace(/\/+$/, '');
  return `${stripped}${cleanPath}`;
}

export class OnlineClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private visibilityProbeTimer: number | null = null;
  private reconnectAttempts = 0;
  private lastInboundAt = 0;
  private manualClose = false;
  private onMessage: (msg: ServerWsMessage) => void;
  private onStatus: (status: ConnectionStatus) => void;
  private customServerUrl = '';
  private readonly sessionToken: string;
  private activeSession: ActiveRoomSession | null = null;
  private listenersAttached = false;

  constructor(
    onMessage: (msg: ServerWsMessage) => void,
    onStatus: (status: ConnectionStatus) => void
  ) {
    this.onMessage = onMessage;
    this.onStatus = onStatus;
    this.customServerUrl = getSavedServerUrl();
    this.sessionToken = createOrLoadSessionToken();
  }

  public getSessionToken(): string {
    return this.sessionToken;
  }

  public setActiveRoomSession(session: ActiveRoomSession) {
    this.activeSession = {
      ...session,
      code: session.code.toUpperCase(),
    };
  }

  public clearActiveRoomSession() {
    this.activeSession = null;
  }

  public setServerUrl(url: string) {
    this.customServerUrl = saveServerUrl(url);
    if (this.ws) {
      this.disconnect();
      this.connect();
    }
  }

  public getServerUrl(): string {
    return this.customServerUrl;
  }

  private onForegroundOrNetwork = () => {
    if (this.manualClose) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (!this.ws || this.ws.readyState === WebSocket.CLOSED || this.ws.readyState === WebSocket.CLOSING) {
      if (this.reconnectTimer !== null) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
      this.reconnectAttempts = 0;
      this.connect();
      return;
    }
    if (this.ws.readyState === WebSocket.OPEN) {
      const probeAt = Date.now();
      this.send({ type: 'ping', ts: probeAt });
      if (this.visibilityProbeTimer !== null) {
        clearTimeout(this.visibilityProbeTimer);
      }
      this.visibilityProbeTimer = window.setTimeout(() => {
        this.visibilityProbeTimer = null;
        if (this.manualClose || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
        if (this.lastInboundAt < probeAt) {
          try {
            this.ws.close();
          } catch {
            // ignore
          }
        }
      }, 2400);
    }
  };

  private attachBrowserListeners() {
    if (this.listenersAttached || typeof window === 'undefined') return;
    this.listenersAttached = true;
    window.addEventListener('online', this.onForegroundOrNetwork);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onForegroundOrNetwork);
    }
  }

  private detachBrowserListeners() {
    if (!this.listenersAttached || typeof window === 'undefined') return;
    this.listenersAttached = false;
    window.removeEventListener('online', this.onForegroundOrNetwork);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onForegroundOrNetwork);
    }
  }

  private startHeartbeat() {
    this.stopHeartbeat();
    this.lastInboundAt = Date.now();
    this.heartbeatTimer = window.setInterval(() => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      const silenceMs = Date.now() - this.lastInboundAt;
      if (silenceMs > 22000) {
        try {
          this.ws.close();
        } catch {
          // ignore
        }
        return;
      }
      this.send({ type: 'ping', ts: Date.now() });
    }, 8000);
  }

  private stopHeartbeat() {
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.visibilityProbeTimer !== null) {
      clearTimeout(this.visibilityProbeTimer);
      this.visibilityProbeTimer = null;
    }
  }

  public connect() {
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }
    this.manualClose = false;
    this.attachBrowserListeners();
    this.onStatus('connecting');

    const url = resolveWsUrl(this.customServerUrl);
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.reconnectAttempts = 0;
      this.onStatus('connected');
      this.startHeartbeat();
      this.send({ type: 'room:list' });
      if (this.activeSession) {
        this.send({
          type: 'room:rejoin',
          code: this.activeSession.code,
          sessionToken: this.sessionToken,
          playerName: this.activeSession.playerName,
          classId: this.activeSession.classId,
          savedHero: this.activeSession.savedHero,
        });
      }
    };

    ws.onmessage = (event) => {
      this.lastInboundAt = Date.now();
      try {
        const parsed = JSON.parse(String(event.data)) as ServerWsMessage;
        this.onMessage(parsed);
      } catch {
        // Ignore malformed packets
      }
    };

    ws.onclose = () => {
      this.stopHeartbeat();
      if (this.ws === ws) {
        this.ws = null;
      }
      this.onStatus('disconnected');
      if (!this.manualClose && this.reconnectTimer === null) {
        const delayMs = Math.min(3500, 650 + this.reconnectAttempts * 650);
        this.reconnectAttempts = Math.min(8, this.reconnectAttempts + 1);
        this.reconnectTimer = window.setTimeout(() => {
          this.reconnectTimer = null;
          this.connect();
        }, delayMs);
      }
    };

    ws.onerror = () => {
      try {
        ws.close();
      } catch {
        // ignore
      }
    };
  }

  public disconnect() {
    this.manualClose = true;
    this.activeSession = null;
    this.detachBrowserListeners();
    this.stopHeartbeat();
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.onStatus('disconnected');
  }

  public send(msg: ClientWsMessage) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    if (msg.type === 'player:input' && this.ws.bufferedAmount > 96 * 1024) {
      return;
    }
    this.ws.send(JSON.stringify(msg));
  }
}

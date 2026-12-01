import type { ClientWsMessage, ServerWsMessage } from '../shared/types.ts';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected';

const SERVER_URL_STORAGE_KEY = 'rpg_con_amigos_server_url';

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

export function resolveWsUrl(customInput?: string): string {
  const override = (customInput ?? getSavedServerUrl()).trim();
  if (override) {
    if (override.startsWith('ws://') || override.startsWith('wss://')) {
      return override.endsWith('/ws') ? override : `${override.replace(/\/+$/, '')}/ws`;
    }
    if (override.startsWith('http://') || override.startsWith('https://')) {
      const wsProto = override.startsWith('https://') ? 'wss://' : 'ws://';
      const rest = override.replace(/^https?:\/\//, '').replace(/\/+$/, '');
      return `${wsProto}${rest}/ws`;
    }
    const hasPort = override.includes(':');
    return `ws://${override.replace(/\/+$/, '')}${hasPort ? '' : ':3000'}/ws`;
  }
  if (typeof window !== 'undefined' && (window.location.protocol === 'http:' || window.location.protocol === 'https:')) {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
  }
  return 'ws://127.0.0.1:3000/ws';
}

export class OnlineClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private manualClose = false;
  private onMessage: (msg: ServerWsMessage) => void;
  private onStatus: (status: ConnectionStatus) => void;
  private customServerUrl = '';

  constructor(
    onMessage: (msg: ServerWsMessage) => void,
    onStatus: (status: ConnectionStatus) => void
  ) {
    this.onMessage = onMessage;
    this.onStatus = onStatus;
    this.customServerUrl = getSavedServerUrl();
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

  public connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.manualClose = false;
    this.onStatus('connecting');

    const url = resolveWsUrl(this.customServerUrl);
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.onStatus('connected');
      this.send({ type: 'room:list' });
    };

    ws.onmessage = (event) => {
      try {
        const parsed = JSON.parse(String(event.data)) as ServerWsMessage;
        this.onMessage(parsed);
      } catch {
        // Ignore malformed packets
      }
    };

    ws.onclose = () => {
      this.onStatus('disconnected');
      this.ws = null;
      if (!this.manualClose && this.reconnectTimer === null) {
        this.reconnectTimer = window.setTimeout(() => {
          this.reconnectTimer = null;
          this.connect();
        }, 2500);
      }
    };

    ws.onerror = () => {
      ws.close();
    };
  }

  public disconnect() {
    this.manualClose = true;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.onStatus('disconnected');
  }

  public send(msg: ClientWsMessage) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }
}

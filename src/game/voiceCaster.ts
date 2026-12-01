import { getIncantationForMastery, getSkillById } from '../shared/skills.ts';
import type { HeroClassId, PendingCastState, SkillDefinition } from '../shared/types.ts';

export type VoiceDialect = 'auto' | 'es-MX' | 'es-ES' | 'es-AR' | 'es-CO' | 'es-US';
export type VoiceEngineMode = 'live' | 'browser';

const NUMBER_WORD_MAP: Record<string, string> = {
  '0': 'cero',
  '1': 'uno',
  '2': 'dos',
  '3': 'tres',
  '4': 'cuatro',
  '5': 'cinco',
  '6': 'seis',
  '7': 'siete',
  '8': 'ocho',
  '9': 'nueve',
  '10': 'diez',
  '11': 'once',
  '12': 'doce',
  '13': 'trece',
  '14': 'catorce',
  '15': 'quince',
  '16': 'dieciseis',
  '17': 'diecisiete',
  '18': 'dieciocho',
  '19': 'diecinueve',
  '20': 'veinte',
  '100': 'cien',
  '1000': 'mil',
};

export function normalizeSpanish(text: string): string {
  const cleaned = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return cleaned
    .split(' ')
    .map((tok) => NUMBER_WORD_MAP[tok] ?? tok)
    .join(' ');
}

function phoneticSpanish(word: string): string {
  if (!word) return '';
  let w = word
    .replace(/ch/g, '\u0001')
    .replace(/h/g, '')
    .replace(/\u0001/g, 'ch')
    .replace(/gu([ei])/g, 'g$1')
    .replace(/qu/g, 'k')
    .replace(/c([ei])/g, 's$1')
    .replace(/c/g, 'k')
    .replace(/z/g, 's')
    .replace(/v/g, 'b')
    .replace(/w/g, 'u')
    .replace(/x/g, 's')
    .replace(/g([ei])/g, 'j$1')
    .replace(/ll/g, 'i')
    .replace(/y/g, 'i')
    .replace(/([a-z])\1+/g, '$1');
  if (w.length > 3 && w.endsWith('s')) {
    w = w.slice(0, -1);
  }
  return w;
}

function editDistance(a: string, b: string, maxCap = 3): number {
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > maxCap) return maxCap + 1;
  const prev = new Array<number>(lb + 1);
  const curr = new Array<number>(lb + 1);
  for (let j = 0; j <= lb; j++) prev[j] = j;
  for (let i = 1; i <= la; i++) {
    curr[0] = i;
    let rowMin = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= lb; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      const val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxCap) return maxCap + 1;
    for (let j = 0; j <= lb; j++) prev[j] = curr[j];
  }
  return prev[lb];
}

export const WORD_DECAY_MS = 2000;

export interface VoiceMatchProgress {
  skillId: string;
  matchedWordCount: number;
  totalWords: number;
  ratio: number;
  decayRemainingMs: number;
  lastMatchedAt: number;
  lastDecayedAt: number;
  justDecayedIndex: number | null;
}

export interface VoiceTranscriptEntry {
  id: string;
  text: string;
  confidence: number;
  timestamp: number;
}

export interface VoiceStatusState {
  supported: boolean;
  engine: VoiceEngineMode;
  liveConnected: boolean;
  deviceId: string;
  listening: boolean;
  audioStarted: boolean;
  soundDetected: boolean;
  speechDetected: boolean;
  micLevel: number; // 0..1
  liveTranscript: string;
  interimTranscript: string;
  transcriptHistory: VoiceTranscriptEntry[];
  lastErrorCode: string | null;
  error: string | null;
  dialect: VoiceDialect;
  resolvedLang: string;
  progressBySkill: Record<string, VoiceMatchProgress>;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives?: number;
  lang: string;
  onaudiostart?: (() => void) | null;
  onsoundstart?: (() => void) | null;
  onsoundend?: (() => void) | null;
  onspeechstart?: (() => void) | null;
  onspeechend?: (() => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

const STOP_WORDS = new Set([
  'de',
  'del',
  'la',
  'el',
  'los',
  'las',
  'y',
  'e',
  'a',
  'al',
  'en',
  'con',
  'por',
  'para',
  'un',
  'una',
  'unos',
  'unas',
  'mi',
  'mis',
  'tu',
  'tus',
  'su',
  'sus',
  'me',
  'te',
  'se',
  'le',
  'nos',
  'lo',
  'este',
  'esta',
  'ese',
  'esa',
  'que',
  'sin',
  'ante',
  'bajo',
  'sobre',
  'hacia',
  'todo',
  'toda',
]);

function wordsMatch(spoken: string, target: string): boolean {
  if (!spoken || !target) return false;
  if (spoken === target) return true;

  const ps = phoneticSpanish(spoken);
  const pt = phoneticSpanish(target);
  if (ps && pt && ps === pt) return true;

  if (target.length >= 4 && spoken.startsWith(target.slice(0, 4))) return true;
  if (spoken.length >= 4 && target.startsWith(spoken.slice(0, 4))) return true;
  if (pt.length >= 4 && ps.startsWith(pt.slice(0, 4))) return true;
  if (ps.length >= 4 && pt.startsWith(ps.slice(0, 4))) return true;

  const maxLen = Math.max(ps.length, pt.length);
  if (maxLen >= 3) {
    const allowed = maxLen >= 10 ? 3 : maxLen >= 6 ? 2 : 1;
    if (editDistance(ps, pt, allowed) <= allowed) return true;
  }

  return false;
}

function downsampleTo16kPcmBase64(input: Float32Array, inputSampleRate: number): {
  base64: string;
  rms: number;
} {
  let sumSq = 0;
  for (let i = 0; i < input.length; i++) {
    sumSq += input[i] * input[i];
  }
  const rms = input.length > 0 ? Math.sqrt(sumSq / input.length) : 0;

  const targetRate = 16000;
  const ratio = inputSampleRate / targetRate;
  const outLength = Math.max(1, Math.floor(input.length / ratio));
  const int16 = new Int16Array(outLength);

  if (Math.abs(ratio - 1) < 0.01) {
    for (let i = 0; i < outLength; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
  } else {
    for (let i = 0; i < outLength; i++) {
      const pos = i * ratio;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const s0 = input[idx] ?? 0;
      const s1 = input[Math.min(idx + 1, input.length - 1)] ?? s0;
      const sample = Math.max(-1, Math.min(1, s0 + (s1 - s0) * frac));
      int16[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
    }
  }

  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return { base64: btoa(binary), rms };
}

export async function transcribeAudioClip(
  audioBlob: Blob
): Promise<{ text?: string; error?: string }> {
  const buf = await audioBlob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  const audioBase64 = btoa(binary);
  const res = await fetch('/api/voice/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      audioBase64,
      mimeType: audioBlob.type || 'audio/webm',
    }),
  });
  const data = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
  if (!res.ok) {
    return { error: data.error || `Error HTTP ${res.status} al transcribir audio.` };
  }
  return { text: data.text ?? '' };
}

interface SpokenToken {
  word: string;
  resultIndex: number;
  wordOffset: number;
  altsForResult?: string[][];
}

export class VoiceIncantationCaster {
  private engine: VoiceEngineMode = 'live';
  private deviceId = '';
  private recognition: SpeechRecognitionLike | null = null;

  // Live server audio capture & WS state
  private liveStream: MediaStream | null = null;
  private liveAudioCtx: AudioContext | null = null;
  private liveProcessor: ScriptProcessorNode | null = null;
  private liveSilenceGain: GainNode | null = null;
  private liveWs: WebSocket | null = null;
  private liveSessionReady = false;
  private liveFatalError = false;
  private liveReconnectTimer: number | null = null;
  private liveReconnectAttempt = 0;
  private liveSlotIndex = 0;
  private liveSlotHistory = new Map<number, string[]>();
  private liveCurrentTurnId: string | null = null;
  private liveCurrentTurnText = '';
  private liveLastTranscriptAt = 0;
  private readyLiveWords: string[] = [];

  private shouldListen = false;
  private permissionBlocked = false;
  private activeSessionId = 0;
  private restartTimer: number | null = null;
  private meterTimer: number | null = null;
  private decayTimer: number | null = null;

  private classId: HeroClassId = 'knight';
  private masteryMap: Record<string, number> = {};
  private pendingCast: PendingCastState | null = null;
  private lastPhaseKey = '';
  private internalTransitionKey = '';

  // Monotonic per-result / per-word tracking
  private skipResultIndex = 0;
  private skipBaselineWords: string[] = [];
  private lastTailWords: string[] = [];
  private consumedByResult = new Map<number, number>();
  private latestResultWordCounts = new Map<number, number>();
  private lastResultsLength = 0;
  private lastResultIsFinal = true;
  private lastLaunchAt = 0;
  private lastAnyAudioEventAt = 0;
  private micPrimed = false;

  // Bridge buffer when player recites last word + spell name in one continuous breath
  private pendingReadyTail: { skillId: string; words: string[]; capturedAt: number } | null = null;

  // Meter state
  private meterTarget = 0;
  private liveRmsLevel = 0;
  private speechActive = false;
  private soundActive = false;
  private consecutiveErrors = 0;
  private dialect: VoiceDialect = 'auto';

  // Word-by-word illumination & 2s decay tracking
  private activeMatchedCount = 0;
  private lastWordProgressAt = 0;
  private lastMatchedAt = 0;
  private lastDecayedAt = 0;
  private justDecayedIndex: number | null = null;

  private onIncantationComplete: (skillId: string) => void;
  private onSpellNameSpoken: (skillId: string) => void;
  private onState: (state: VoiceStatusState) => void;

  private state: VoiceStatusState = {
    supported: true,
    engine: 'live',
    liveConnected: false,
    deviceId: '',
    listening: false,
    audioStarted: false,
    soundDetected: false,
    speechDetected: false,
    micLevel: 0,
    liveTranscript: '',
    interimTranscript: '',
    transcriptHistory: [],
    lastErrorCode: null,
    error: null,
    dialect: 'auto',
    resolvedLang: 'es-MX',
    progressBySkill: {},
  };

  constructor(
    onIncantationComplete: (skillId: string) => void,
    onSpellNameSpoken: (skillId: string) => void,
    onState: (state: VoiceStatusState) => void
  ) {
    this.onIncantationComplete = onIncantationComplete;
    this.onSpellNameSpoken = onSpellNameSpoken;
    this.onState = onState;
    try {
      const savedDialect = localStorage.getItem('rpg_amigos_voice_dialect') as VoiceDialect | null;
      if (savedDialect && ['auto', 'es-MX', 'es-ES', 'es-AR', 'es-CO', 'es-US'].includes(savedDialect)) {
        this.dialect = savedDialect;
        this.state.dialect = savedDialect;
      }
      const savedEngine = localStorage.getItem('rpg_amigos_voice_engine') as VoiceEngineMode | null;
      if (savedEngine === 'live' || savedEngine === 'browser') {
        this.engine = savedEngine;
        this.state.engine = savedEngine;
      }
      const savedDevice = localStorage.getItem('rpg_amigos_voice_device');
      if (typeof savedDevice === 'string') {
        this.deviceId = savedDevice;
        this.state.deviceId = savedDevice;
      }
    } catch {
      // ignore storage errors
    }
    this.state.supported = this.isCurrentEngineSupported();
    this.state.resolvedLang = this.resolveRecognitionLang();
    this.emitState();
  }

  private isCurrentEngineSupported(): boolean {
    if (this.engine === 'live') {
      return (
        typeof navigator !== 'undefined' &&
        Boolean(navigator.mediaDevices?.getUserMedia) &&
        typeof WebSocket !== 'undefined'
      );
    }
    return this.getSpeechCtor() !== null;
  }

  private getSpeechCtor(): (new () => SpeechRecognitionLike) | null {
    if (typeof window === 'undefined') return null;
    const w = window as unknown as Record<string, unknown>;
    return (
      (w.SpeechRecognition as new () => SpeechRecognitionLike) ||
      (w.webkitSpeechRecognition as new () => SpeechRecognitionLike) ||
      null
    );
  }

  private resolveRecognitionLang(): string {
    if (this.dialect !== 'auto') return this.dialect;
    if (typeof navigator !== 'undefined' && navigator.language) {
      const nav = navigator.language;
      if (nav.toLowerCase().startsWith('es')) {
        return nav.includes('-') ? nav : 'es-MX';
      }
    }
    return 'es-MX';
  }

  public getDialect(): VoiceDialect {
    return this.dialect;
  }

  public setDialect(dialect: VoiceDialect) {
    this.dialect = dialect;
    this.state.dialect = dialect;
    this.state.resolvedLang = this.resolveRecognitionLang();
    this.emitState();
    try {
      localStorage.setItem('rpg_amigos_voice_dialect', dialect);
    } catch {
      // ignore
    }
    if (this.engine === 'browser' && this.shouldListen && this.recognition) {
      const Ctor = this.getSpeechCtor();
      if (Ctor) {
        this.activeSessionId++;
        try {
          if (this.recognition.abort) {
            this.recognition.abort();
          } else {
            this.recognition.stop();
          }
        } catch {
          // ignore
        }
        this.recognition = null;
        this.startRecognitionInstance(Ctor);
      }
    }
  }

  public getEngine(): VoiceEngineMode {
    return this.engine;
  }

  public async setEngine(engine: VoiceEngineMode): Promise<void> {
    if (this.engine === engine) return;
    const wasListening = this.shouldListen;
    if (wasListening) {
      this.stop();
    }
    this.engine = engine;
    this.state.engine = engine;
    this.state.supported = this.isCurrentEngineSupported();
    this.state.error = null;
    this.state.lastErrorCode = null;
    this.liveFatalError = false;
    try {
      localStorage.setItem('rpg_amigos_voice_engine', engine);
    } catch {
      // ignore
    }
    this.emitState();
    if (wasListening) {
      await this.start();
    }
  }

  public async setDeviceId(deviceId: string): Promise<void> {
    this.deviceId = deviceId;
    this.state.deviceId = deviceId;
    try {
      localStorage.setItem('rpg_amigos_voice_device', deviceId);
    } catch {
      // ignore
    }
    this.emitState();
    if (this.shouldListen && this.engine === 'live') {
      await this.restart();
    }
  }

  public clearTranscriptHistory() {
    this.state.transcriptHistory = [];
    this.state.interimTranscript = '';
    this.state.liveTranscript = '';
    this.liveCurrentTurnId = null;
    this.liveCurrentTurnText = '';
    this.emitState();
  }

  public async restart(): Promise<void> {
    this.stop();
    this.permissionBlocked = false;
    this.liveFatalError = false;
    this.micPrimed = false;
    await this.start();
  }

  public getState(): VoiceStatusState {
    return {
      ...this.state,
      transcriptHistory: [...this.state.transcriptHistory],
      progressBySkill: { ...this.state.progressBySkill },
    };
  }

  public isListening(): boolean {
    return this.shouldListen;
  }

  public canAutoStart(): boolean {
    return this.isCurrentEngineSupported() && !this.permissionBlocked && !this.liveFatalError;
  }

  private resetSessionCursors(skipToIdx: number, baselineWords: string[] = []) {
    this.skipResultIndex = skipToIdx;
    this.skipBaselineWords = [...baselineWords];
    this.consumedByResult.clear();
  }

  public updatePlayerContext(
    classId: HeroClassId,
    masteryMap: Record<string, number>,
    pendingCast: PendingCastState | null
  ) {
    this.classId = classId;
    this.masteryMap = masteryMap;

    const nextKey = pendingCast ? `${pendingCast.skillId}:${pendingCast.phase}` : '';
    if (nextKey !== this.lastPhaseKey) {
      this.lastPhaseKey = nextKey;

      if (nextKey && nextKey === this.internalTransitionKey) {
        this.internalTransitionKey = '';
      } else {
        this.internalTransitionKey = '';
        if (this.engine === 'live') {
          this.readyLiveWords = [];
          if (!this.lastResultIsFinal) {
            this.resetSessionCursors(this.liveSlotIndex, this.lastTailWords);
          } else {
            this.resetSessionCursors(this.liveSlotIndex, []);
          }
        } else if (this.lastResultsLength > 0 && !this.lastResultIsFinal) {
          this.resetSessionCursors(this.lastResultsLength - 1, this.lastTailWords);
        } else {
          this.resetSessionCursors(this.lastResultsLength, []);
        }
      }

      this.activeMatchedCount = 0;
      this.lastWordProgressAt = 0;
      this.lastMatchedAt = 0;
      this.lastDecayedAt = 0;
      this.justDecayedIndex = null;
      this.state.progressBySkill = {};
      if (!pendingCast) {
        this.pendingReadyTail = null;
      }
      this.pendingCast = pendingCast;

      if (
        pendingCast &&
        pendingCast.phase === 'ready' &&
        this.pendingReadyTail &&
        this.pendingReadyTail.skillId === pendingCast.skillId &&
        Date.now() - this.pendingReadyTail.capturedAt < 1800
      ) {
        const sk = getSkillById(pendingCast.skillId);
        if (sk && this.matchSpellName(sk, this.pendingReadyTail.words)) {
          this.pendingReadyTail = null;
          this.lastLaunchAt = Date.now();
          if (this.engine === 'live') {
            this.readyLiveWords = [];
            this.resetSessionCursors(this.liveSlotIndex, this.lastResultIsFinal ? [] : this.lastTailWords);
          } else {
            this.resetSessionCursors(
              this.lastResultIsFinal ? this.lastResultsLength : Math.max(0, this.lastResultsLength - 1),
              this.lastResultIsFinal ? [] : this.lastTailWords
            );
          }
          this.state.liveTranscript = `¡Lanzado: ${sk.name}!`;
          this.onSpellNameSpoken(sk.id);
        }
      } else if (
        pendingCast &&
        pendingCast.phase === 'ready' &&
        (this.masteryMap[pendingCast.skillId] ?? 0) >= 10
      ) {
        this.state.liveTranscript = '¡Maestría 10! Di solo el nombre del conjuro.';
      }

      this.syncProgressSnapshot();
      this.emitState();
    } else {
      this.pendingCast = pendingCast;
    }
  }

  private getActiveTargetWords(sk: SkillDefinition): string[] {
    const mastery = this.masteryMap[sk.id] ?? 0;
    const phrase = normalizeSpanish(getIncantationForMastery(sk, mastery));
    return phrase.split(' ').filter(Boolean);
  }

  private syncProgressSnapshot(now = Date.now()) {
    if (!this.pendingCast || this.pendingCast.phase !== 'reciting') {
      this.state.progressBySkill = {};
      return;
    }
    const sk = getSkillById(this.pendingCast.skillId);
    if (!sk) {
      this.state.progressBySkill = {};
      return;
    }
    const targetWords = this.getActiveTargetWords(sk);
    const total = Math.max(1, targetWords.length);
    const matched = Math.min(this.activeMatchedCount, total);
    const elapsedSinceWord =
      matched > 0 && this.lastWordProgressAt > 0 ? Math.max(0, now - this.lastWordProgressAt) : 0;
    const decayRemainingMs =
      matched > 0 ? Math.max(0, WORD_DECAY_MS - elapsedSinceWord) : WORD_DECAY_MS;

    this.state.progressBySkill = {
      [sk.id]: {
        skillId: sk.id,
        matchedWordCount: matched,
        totalWords: total,
        ratio: matched / total,
        decayRemainingMs,
        lastMatchedAt: this.lastMatchedAt,
        lastDecayedAt: this.lastDecayedAt,
        justDecayedIndex: this.justDecayedIndex,
      },
    };
  }

  private emitState() {
    this.onState({
      ...this.state,
      transcriptHistory: [...this.state.transcriptHistory],
      progressBySkill: { ...this.state.progressBySkill },
    });
  }

  private startLoops() {
    if (this.decayTimer === null) {
      this.decayTimer = window.setInterval(() => {
        if (!this.pendingCast || this.pendingCast.phase !== 'reciting') return;
        if (this.activeMatchedCount <= 0) return;

        const now = Date.now();
        if (this.lastWordProgressAt > 0 && now - this.lastWordProgressAt >= WORD_DECAY_MS) {
          const decayedIdx = this.activeMatchedCount - 1;
          this.activeMatchedCount = Math.max(0, decayedIdx);
          this.lastWordProgressAt = now;
          this.lastDecayedAt = now;
          this.justDecayedIndex = decayedIdx;
          for (const [idx, len] of this.latestResultWordCounts) {
            this.consumedByResult.set(idx, len);
          }
        }
        this.syncProgressSnapshot(now);
        this.emitState();
      }, 120);
    }

    if (this.meterTimer === null) {
      this.meterTimer = window.setInterval(() => {
        if (!this.shouldListen) return;

        if (this.engine === 'live') {
          const desired = this.liveRmsLevel;
          const nextLevel = this.state.micLevel + (desired - this.state.micLevel) * 0.55;
          const nextSound = desired > 0.045;
          const nextSpeech = desired > 0.095 || Boolean(this.state.interimTranscript);
          const changed =
            Math.abs(nextLevel - this.state.micLevel) > 0.015 ||
            nextSound !== this.state.soundDetected ||
            nextSpeech !== this.state.speechDetected;
          if (changed) {
            this.state.micLevel = Math.min(1, Math.max(0, nextLevel));
            this.state.soundDetected = nextSound;
            this.state.speechDetected = nextSpeech;
            this.emitState();
          }
          return;
        }

        const now = Date.now();
        if (
          this.recognition &&
          !this.speechActive &&
          !this.soundActive &&
          this.lastAnyAudioEventAt > 0 &&
          now - this.lastAnyAudioEventAt > 25000
        ) {
          const Ctor = this.getSpeechCtor();
          if (Ctor) {
            this.lastAnyAudioEventAt = now;
            this.activeSessionId++;
            try {
              if (this.recognition.abort) {
                this.recognition.abort();
              } else {
                this.recognition.stop();
              }
            } catch {
              // ignore
            }
            this.recognition = null;
            this.startRecognitionInstance(Ctor);
            return;
          }
        }

        const t = performance.now() * 0.012;
        const desired = this.speechActive
          ? Math.max(this.meterTarget, 0.55 + Math.sin(t) * 0.25)
          : this.soundActive
          ? Math.max(this.meterTarget, 0.28 + Math.sin(t * 0.8) * 0.1)
          : Math.max(0.04, this.meterTarget);
        this.meterTarget = Math.max(0, this.meterTarget - 0.12);
        const nextLevel = this.state.micLevel + (desired - this.state.micLevel) * 0.45;
        if (Math.abs(nextLevel - this.state.micLevel) > 0.015) {
          this.state.micLevel = Math.min(1, Math.max(0, nextLevel));
          this.emitState();
        }
      }, 75);
    }
  }

  private stopLoops() {
    if (this.decayTimer !== null) {
      clearInterval(this.decayTimer);
      this.decayTimer = null;
    }
    if (this.meterTimer !== null) {
      clearInterval(this.meterTimer);
      this.meterTimer = null;
    }
  }

  public async start(): Promise<void> {
    if (this.engine === 'live') {
      await this.startLiveEngine();
      return;
    }

    const Ctor = this.getSpeechCtor();
    if (!Ctor) {
      this.state.supported = false;
      this.state.lastErrorCode = 'not-supported';
      this.state.error =
        'Tu navegador no soporta Web Speech. Cambia al motor Servidor en Vivo en "Probar Micro".';
      this.emitState();
      return;
    }

    if (this.shouldListen) return;
    this.shouldListen = true;
    this.permissionBlocked = false;
    this.consecutiveErrors = 0;
    this.state.supported = true;
    this.state.lastErrorCode = null;
    this.state.error = null;
    this.state.listening = true;
    this.state.resolvedLang = this.resolveRecognitionLang();
    this.lastAnyAudioEventAt = Date.now();
    this.startLoops();
    this.emitState();

    if (!this.micPrimed && typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const probeStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        for (const track of probeStream.getTracks()) {
          track.stop();
        }
        this.micPrimed = true;
      } catch (err) {
        const errName = (err as { name?: string })?.name ?? '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          this.permissionBlocked = true;
          this.state.lastErrorCode = 'not-allowed';
          this.state.error =
            'Permiso de micrófono denegado. Habilita el micrófono en la barra del navegador o en permisos del sitio.';
          this.stop();
          return;
        }
        if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          this.state.lastErrorCode = 'audio-capture';
          this.state.error = 'No se detectó ningún micrófono conectado al equipo.';
          this.stop();
          return;
        }
      }
    }

    if (!this.shouldListen) return;
    this.startRecognitionInstance(Ctor);
  }

  private async startLiveEngine(): Promise<void> {
    if (this.shouldListen) return;
    if (!this.isCurrentEngineSupported()) {
      this.state.supported = false;
      this.state.lastErrorCode = 'not-supported';
      this.state.error = 'Tu navegador no permite captura de micrófono o WebSocket.';
      this.emitState();
      return;
    }

    this.shouldListen = true;
    this.permissionBlocked = false;
    this.liveFatalError = false;
    this.liveSessionReady = false;
    this.liveReconnectAttempt = 0;
    this.liveSlotIndex = 0;
    this.liveSlotHistory.clear();
    this.liveCurrentTurnId = null;
    this.liveCurrentTurnText = '';
    this.readyLiveWords = [];
    this.resetSessionCursors(0, []);
    this.lastTailWords = [];
    this.latestResultWordCounts.clear();
    this.lastResultIsFinal = true;

    this.state.supported = true;
    this.state.listening = true;
    this.state.liveConnected = false;
    this.state.lastErrorCode = null;
    this.state.error = null;
    this.state.resolvedLang = this.resolveRecognitionLang();
    this.startLoops();
    this.emitState();

    const sessionId = ++this.activeSessionId;

    let stream: MediaStream;
    try {
      const baseConstraints: MediaTrackConstraints = {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      };
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: this.deviceId
            ? { ...baseConstraints, deviceId: { exact: this.deviceId } }
            : baseConstraints,
        });
      } catch (err) {
        const errName = (err as { name?: string })?.name ?? '';
        if (errName === 'OverconstrainedError' && this.deviceId) {
          this.deviceId = '';
          this.state.deviceId = '';
          stream = await navigator.mediaDevices.getUserMedia({ audio: baseConstraints });
        } else {
          throw err;
        }
      }
    } catch (err) {
      const errName = (err as { name?: string })?.name ?? '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        this.permissionBlocked = true;
        this.state.lastErrorCode = 'not-allowed';
        this.state.error =
          'Permiso de micrófono denegado. Habilita el micrófono en la barra del navegador.';
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        this.state.lastErrorCode = 'audio-capture';
        this.state.error = 'No se detectó ningún micrófono conectado al dispositivo.';
      } else {
        this.state.lastErrorCode = 'audio-capture';
        this.state.error = `No se pudo abrir el micrófono (${errName || 'error desconocido'}).`;
      }
      this.stop();
      return;
    }

    if (!this.shouldListen || sessionId !== this.activeSessionId) {
      for (const track of stream.getTracks()) track.stop();
      return;
    }

    this.liveStream = stream;
    this.micPrimed = true;
    this.state.audioStarted = true;

    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    let ctx: AudioContext;
    try {
      ctx = new AudioCtxCtor({ sampleRate: 16000 });
    } catch {
      ctx = new AudioCtxCtor();
    }
    this.liveAudioCtx = ctx;
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }

    if (!this.shouldListen || sessionId !== this.activeSessionId) {
      this.cleanupLiveAudio();
      return;
    }

    const source = ctx.createMediaStreamSource(stream);
    const processor = ctx.createScriptProcessor(2048, 1, 1);
    const silenceGain = ctx.createGain();
    silenceGain.gain.value = 0;

    processor.onaudioprocess = (ev) => {
      if (!this.shouldListen || sessionId !== this.activeSessionId) return;
      const samples = ev.inputBuffer.getChannelData(0);
      const { base64, rms } = downsampleTo16kPcmBase64(samples, ctx.sampleRate);
      this.liveRmsLevel = Math.min(1, Math.max(0, rms * 5.4));

      if (this.liveWs && this.liveWs.readyState === WebSocket.OPEN && this.liveSessionReady) {
        try {
          this.liveWs.send(JSON.stringify({ audio: base64 }));
        } catch {
          // ignore send errors on closing socket
        }
      }
    };

    source.connect(processor);
    processor.connect(silenceGain);
    silenceGain.connect(ctx.destination);
    this.liveProcessor = processor;
    this.liveSilenceGain = silenceGain;

    this.openLiveWebSocket(sessionId);
    this.emitState();
  }

  private openLiveWebSocket(sessionId: number) {
    if (!this.shouldListen || sessionId !== this.activeSessionId || this.liveFatalError) return;
    if (this.liveWs) {
      try {
        this.liveWs.close();
      } catch {
        // ignore
      }
      this.liveWs = null;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws-voice`;
    const ws = new WebSocket(wsUrl);
    this.liveWs = ws;
    this.liveSessionReady = false;
    this.state.liveConnected = false;

    ws.onmessage = (event) => {
      if (sessionId !== this.activeSessionId || !this.shouldListen) return;
      let msg: { type?: string; text?: string; code?: string; message?: string } | null = null;
      try {
        msg = JSON.parse(String(event.data)) as {
          type?: string;
          text?: string;
          code?: string;
          message?: string;
        };
      } catch {
        return;
      }
      if (!msg) return;

      if (msg.type === 'ready') {
        this.liveSessionReady = true;
        this.liveReconnectAttempt = 0;
        this.state.liveConnected = true;
        this.state.error = null;
        this.state.lastErrorCode = null;
        this.emitState();
      } else if (msg.type === 'interim' && typeof msg.text === 'string') {
        this.handleLiveTranscriptChunk(msg.text, false);
      } else if (msg.type === 'transcript' && typeof msg.text === 'string') {
        this.handleLiveTranscriptChunk(msg.text, true);
      } else if (msg.type === 'turn_complete') {
        this.liveCurrentTurnId = null;
        this.liveCurrentTurnText = '';
        this.state.interimTranscript = '';
        this.emitState();
      } else if (msg.type === 'error') {
        this.state.lastErrorCode = msg.code || 'live-error';
        this.state.error = msg.message || 'Error en transcripción de voz en vivo.';
        this.state.liveConnected = false;
        this.liveSessionReady = false;
        if (msg.code === 'NO_API_KEY') {
          const fallbackCtor = this.getSpeechCtor();
          if (fallbackCtor) {
            this.cleanupLiveAudio();
            this.engine = 'browser';
            this.state.engine = 'browser';
            this.state.liveConnected = false;
            this.state.lastErrorCode = null;
            this.state.error = null;
            this.state.supported = true;
            this.state.listening = true;
            this.shouldListen = true;
            this.startLoops();
            this.startRecognitionInstance(fallbackCtor);
            this.emitState();
            return;
          }
          this.liveFatalError = true;
          this.stop();
        } else {
          this.emitState();
        }
      }
    };

    ws.onerror = () => {
      if (sessionId !== this.activeSessionId || !this.shouldListen) return;
      this.state.liveConnected = false;
      this.liveSessionReady = false;
    };

    ws.onclose = () => {
      if (sessionId !== this.activeSessionId) return;
      this.state.liveConnected = false;
      this.liveSessionReady = false;
      if (!this.shouldListen || this.liveFatalError) {
        this.emitState();
        return;
      }
      this.liveReconnectAttempt++;
      const delay = Math.min(4000, 600 * this.liveReconnectAttempt);
      if (this.liveReconnectTimer !== null) clearTimeout(this.liveReconnectTimer);
      this.liveReconnectTimer = window.setTimeout(() => {
        this.liveReconnectTimer = null;
        if (this.shouldListen && sessionId === this.activeSessionId && !this.liveFatalError) {
          this.openLiveWebSocket(sessionId);
        }
      }, delay);
      this.emitState();
    };
  }

  private handleLiveTranscriptChunk(rawText: string, isFinal: boolean) {
    const trimmed = rawText.trim();
    if (!trimmed) return;

    const now = Date.now();
    this.lastAnyAudioEventAt = now;
    const slotIdx = this.liveSlotIndex;
    const normWords = normalizeSpanish(trimmed).split(' ').filter(Boolean);

    this.liveSlotHistory.set(slotIdx, normWords);
    if (this.liveSlotHistory.size > 40) {
      const oldestKey = this.liveSlotHistory.keys().next().value;
      if (typeof oldestKey === 'number' && oldestKey < this.skipResultIndex) {
        this.liveSlotHistory.delete(oldestKey);
        this.latestResultWordCounts.delete(oldestKey);
        this.consumedByResult.delete(oldestKey);
      }
    }

    this.lastResultIsFinal = isFinal;
    this.lastTailWords = normWords;

    if (!isFinal) {
      this.state.interimTranscript = trimmed;
      this.state.liveTranscript = trimmed.slice(-140);
    } else {
      this.state.interimTranscript = '';
      if (
        this.liveCurrentTurnId &&
        now - this.liveLastTranscriptAt < 2800 &&
        this.state.transcriptHistory.some((t) => t.id === this.liveCurrentTurnId)
      ) {
        this.liveCurrentTurnText = `${this.liveCurrentTurnText} ${trimmed}`.trim();
        this.state.transcriptHistory = this.state.transcriptHistory.map((item) =>
          item.id === this.liveCurrentTurnId
            ? { ...item, text: this.liveCurrentTurnText, timestamp: now }
            : item
        );
      } else {
        const entryId = `vt_${now}_${Math.random().toString(36).slice(2, 6)}`;
        this.liveCurrentTurnId = entryId;
        this.liveCurrentTurnText = trimmed;
        this.state.transcriptHistory = [
          ...this.state.transcriptHistory.slice(-14),
          { id: entryId, text: trimmed, confidence: 1, timestamp: now },
        ];
      }
      this.liveLastTranscriptAt = now;
      this.state.liveTranscript = this.liveCurrentTurnText.slice(-140);
    }

    // Build tokens from active slots [skipResultIndex .. liveSlotIndex]
    const freshTokens: SpokenToken[] = [];
    const readyWindowWords: string[] = [...this.readyLiveWords];
    const alreadyConsumedInCurrentSlot = this.consumedByResult.get(slotIdx) ?? 0;

    for (let i = this.skipResultIndex; i <= slotIdx; i++) {
      const words = this.liveSlotHistory.get(i) ?? [];
      this.latestResultWordCounts.set(i, words.length);

      let baseOffset = 0;
      if (i === this.skipResultIndex && this.skipBaselineWords.length > 0) {
        let prefixLen = 0;
        while (
          prefixLen < this.skipBaselineWords.length &&
          prefixLen < words.length &&
          words[prefixLen] === this.skipBaselineWords[prefixLen]
        ) {
          prefixLen++;
        }
        baseOffset = prefixLen;
      }

      const alreadyConsumed = this.consumedByResult.get(i) ?? 0;
      if (alreadyConsumed > words.length && !isFinal) {
        this.consumedByResult.set(i, words.length);
      }
      const startOffset = Math.max(baseOffset, this.consumedByResult.get(i) ?? 0);

      for (let w = startOffset; w < words.length; w++) {
        freshTokens.push({
          word: words[w],
          resultIndex: i,
          wordOffset: w,
        });
      }

      if (i === slotIdx) {
        for (let w = Math.max(baseOffset, alreadyConsumedInCurrentSlot); w < words.length; w++) {
          readyWindowWords.push(words[w]);
        }
      }
    }

    if (isFinal) {
      this.readyLiveWords = readyWindowWords.slice(-28);
    }

    if (this.pendingCast) {
      this.evaluateFreshTokens(
        freshTokens,
        readyWindowWords,
        slotIdx + 1,
        (idx) => this.liveSlotHistory.get(idx) ?? []
      );
    }

    if (isFinal) {
      if (slotIdx === this.skipResultIndex) {
        this.skipBaselineWords = [];
      }
      this.liveSlotIndex = slotIdx + 1;
    }

    this.syncProgressSnapshot();
    this.emitState();
  }

  private cleanupLiveAudio() {
    if (this.liveReconnectTimer !== null) {
      clearTimeout(this.liveReconnectTimer);
      this.liveReconnectTimer = null;
    }
    if (this.liveWs) {
      try {
        this.liveWs.close();
      } catch {
        // ignore
      }
      this.liveWs = null;
    }
    if (this.liveProcessor) {
      try {
        this.liveProcessor.onaudioprocess = null;
        this.liveProcessor.disconnect();
      } catch {
        // ignore
      }
      this.liveProcessor = null;
    }
    if (this.liveSilenceGain) {
      try {
        this.liveSilenceGain.disconnect();
      } catch {
        // ignore
      }
      this.liveSilenceGain = null;
    }
    if (this.liveStream) {
      for (const track of this.liveStream.getTracks()) {
        track.stop();
      }
      this.liveStream = null;
    }
    if (this.liveAudioCtx) {
      this.liveAudioCtx.close().catch(() => {});
      this.liveAudioCtx = null;
    }
    this.liveRmsLevel = 0;
    this.liveSessionReady = false;
    this.state.liveConnected = false;
  }

  private startRecognitionInstance(Ctor: new () => SpeechRecognitionLike) {
    if (!this.shouldListen || this.engine !== 'browser') return;
    const sessionId = ++this.activeSessionId;

    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 5;
    const lang = this.resolveRecognitionLang();
    rec.lang = lang;
    this.state.resolvedLang = lang;

    this.resetSessionCursors(0, []);
    this.lastTailWords = [];
    this.latestResultWordCounts.clear();
    this.lastResultsLength = 0;
    this.lastResultIsFinal = true;

    rec.onaudiostart = () => {
      if (sessionId !== this.activeSessionId) return;
      this.lastAnyAudioEventAt = Date.now();
      this.state.listening = true;
      this.state.audioStarted = true;
      this.state.lastErrorCode = null;
      this.state.error = null;
      this.emitState();
    };

    rec.onsoundstart = () => {
      if (sessionId !== this.activeSessionId) return;
      this.lastAnyAudioEventAt = Date.now();
      this.soundActive = true;
      this.state.soundDetected = true;
      this.meterTarget = Math.max(this.meterTarget, 0.38);
      this.emitState();
    };

    rec.onsoundend = () => {
      if (sessionId !== this.activeSessionId) return;
      this.soundActive = false;
      this.state.soundDetected = false;
      this.emitState();
    };

    rec.onspeechstart = () => {
      if (sessionId !== this.activeSessionId) return;
      this.lastAnyAudioEventAt = Date.now();
      this.speechActive = true;
      this.state.speechDetected = true;
      this.meterTarget = Math.max(this.meterTarget, 0.72);
      this.emitState();
    };

    rec.onspeechend = () => {
      if (sessionId !== this.activeSessionId) return;
      this.speechActive = false;
      this.state.speechDetected = false;
      this.emitState();
    };

    rec.onresult = (ev) => {
      if (sessionId !== this.activeSessionId || !this.shouldListen) return;

      this.consecutiveErrors = 0;
      this.lastAnyAudioEventAt = Date.now();
      this.state.audioStarted = true;
      this.state.lastErrorCode = null;
      this.state.error = null;
      this.meterTarget = 0.92;

      this.lastResultsLength = ev.results.length;
      if (ev.results.length > 0) {
        const tailRes = ev.results[ev.results.length - 1];
        this.lastResultIsFinal = Boolean(tailRes.isFinal);
        this.lastTailWords = normalizeSpanish(tailRes[0]?.transcript ?? '')
          .split(' ')
          .filter(Boolean);
      } else {
        this.lastResultIsFinal = true;
        this.lastTailWords = [];
      }

      const freshTokens: SpokenToken[] = [];
      const readyWindowWords: string[] = [];
      let displayTail = '';
      let interimTail = '';

      for (let i = Math.max(0, ev.resultIndex); i < ev.results.length; i++) {
        const res = ev.results[i];
        const primaryAlt = res[0];
        const rawText = (primaryAlt?.transcript ?? '').trim();
        if (res.isFinal && rawText) {
          const entry: VoiceTranscriptEntry = {
            id: `vt_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
            text: rawText,
            confidence: typeof primaryAlt?.confidence === 'number' ? primaryAlt.confidence : 0,
            timestamp: Date.now(),
          };
          this.state.transcriptHistory = [...this.state.transcriptHistory.slice(-14), entry];
        } else if (!res.isFinal && rawText) {
          interimTail += (interimTail ? ' ' : '') + rawText;
        }
      }
      this.state.interimTranscript = interimTail;

      for (let i = this.skipResultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        const primaryRaw = res[0]?.transcript ?? '';
        const normWords = normalizeSpanish(primaryRaw).split(' ').filter(Boolean);
        this.latestResultWordCounts.set(i, normWords.length);

        let baseOffset = 0;
        if (i === this.skipResultIndex && this.skipBaselineWords.length > 0) {
          let prefixLen = 0;
          while (
            prefixLen < this.skipBaselineWords.length &&
            prefixLen < normWords.length &&
            normWords[prefixLen] === this.skipBaselineWords[prefixLen]
          ) {
            prefixLen++;
          }
          baseOffset = prefixLen;
        }

        const alreadyConsumed = this.consumedByResult.get(i) ?? 0;
        const startOffset = Math.max(baseOffset, alreadyConsumed);

        const altsForResult: string[][] = [];
        for (let altIdx = 1; altIdx < Math.min(res.length, 5); altIdx++) {
          const altWords = normalizeSpanish(res[altIdx]?.transcript ?? '')
            .split(' ')
            .filter(Boolean);
          if (altWords.length > 0) altsForResult.push(altWords);
        }

        for (let w = baseOffset; w < normWords.length; w++) {
          readyWindowWords.push(normWords[w]);
        }
        for (const altWords of altsForResult) {
          const altStart = Math.min(baseOffset, altWords.length);
          for (let w = altStart; w < altWords.length; w++) {
            readyWindowWords.push(altWords[w]);
          }
        }

        if (alreadyConsumed > normWords.length && !res.isFinal) {
          this.consumedByResult.set(i, normWords.length);
        }

        for (let w = startOffset; w < normWords.length; w++) {
          freshTokens.push({
            word: normWords[w],
            resultIndex: i,
            wordOffset: w,
            altsForResult: altsForResult.length > 0 ? altsForResult : undefined,
          });
        }

        if (startOffset >= normWords.length && altsForResult.length > 0) {
          const longestAlt = altsForResult[0];
          for (let w = startOffset; w < longestAlt.length; w++) {
            freshTokens.push({
              word: longestAlt[w],
              resultIndex: i,
              wordOffset: w,
              altsForResult,
            });
          }
        }

        if (primaryRaw.trim()) {
          displayTail += ' ' + primaryRaw.trim();
        }

        if (i === this.skipResultIndex && res.isFinal) {
          this.skipBaselineWords = [];
        }
      }

      if (displayTail.trim()) {
        this.state.liveTranscript = displayTail.trim().slice(-140);
      }

      if (this.pendingCast) {
        this.evaluateFreshTokens(freshTokens, readyWindowWords, ev.results.length, (idx) =>
          normalizeSpanish(ev.results[idx]?.[0]?.transcript ?? '')
            .split(' ')
            .filter(Boolean)
        );
      }

      this.syncProgressSnapshot();
      this.emitState();
    };

    rec.onerror = (ev) => {
      if (sessionId !== this.activeSessionId) return;
      this.state.lastErrorCode = ev.error;

      if (ev.error === 'no-speech' || ev.error === 'aborted') {
        this.consecutiveErrors = 0;
        return;
      }

      this.consecutiveErrors++;
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        this.permissionBlocked = true;
        this.state.error =
          'Permiso de micrófono denegado. Habilita el micrófono en la barra del navegador y pulsa Activar Voz.';
        this.stop();
      } else if (ev.error === 'audio-capture') {
        this.state.error =
          'No se detectó señal de entrada o el micrófono está ocupado/desconectado.';
        this.stop();
      } else if (ev.error === 'language-not-supported') {
        this.dialect = 'es-ES';
        this.state.dialect = 'es-ES';
        this.state.resolvedLang = 'es-ES';
        this.state.error = 'Idioma ajustado automáticamente a Español (es-ES).';
        this.emitState();
      } else if (ev.error === 'network') {
        this.state.error =
          'Error de red en Web Speech. Cambia al motor "Servidor en Vivo" en "Probar Micro".';
        this.emitState();
      } else {
        this.state.error = `Reconocimiento de voz interrumpido (${ev.error}). Reintentando...`;
        this.emitState();
      }
    };

    rec.onend = () => {
      if (sessionId !== this.activeSessionId) return;
      this.speechActive = false;
      this.soundActive = false;
      this.state.speechDetected = false;
      this.state.soundDetected = false;
      if (!this.shouldListen || this.engine !== 'browser') {
        this.state.listening = false;
        this.state.audioStarted = false;
        this.emitState();
        return;
      }
      const delay = this.consecutiveErrors > 1 ? Math.min(1400, 260 * this.consecutiveErrors) : 70;
      if (this.restartTimer !== null) clearTimeout(this.restartTimer);
      this.restartTimer = window.setTimeout(() => {
        this.restartTimer = null;
        if (this.shouldListen && this.engine === 'browser' && sessionId === this.activeSessionId) {
          this.startRecognitionInstance(Ctor);
        }
      }, delay);
    };

    this.recognition = rec;
    try {
      rec.start();
      this.state.listening = true;
      this.emitState();
    } catch {
      if (this.shouldListen) {
        if (this.restartTimer !== null) clearTimeout(this.restartTimer);
        this.restartTimer = window.setTimeout(() => {
          this.restartTimer = null;
          if (this.shouldListen && this.engine === 'browser' && sessionId === this.activeSessionId) {
            this.startRecognitionInstance(Ctor);
          }
        }, 220);
      }
    }
  }

  public stop() {
    this.shouldListen = false;
    this.activeSessionId++;
    this.speechActive = false;
    this.soundActive = false;
    this.state.listening = false;
    this.state.audioStarted = false;
    this.state.soundDetected = false;
    this.state.speechDetected = false;
    this.state.interimTranscript = '';
    this.state.micLevel = 0;
    this.stopLoops();
    if (this.restartTimer !== null) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.recognition) {
      try {
        if (this.recognition.abort) {
          this.recognition.abort();
        } else {
          this.recognition.stop();
        }
      } catch {
        // ignore
      }
      this.recognition = null;
    }
    this.cleanupLiveAudio();
    this.emitState();
  }

  private evaluateFreshTokens(
    tokens: SpokenToken[],
    readyWindowWords: string[],
    resultsLength: number,
    getResultWords: (resultIndex: number) => string[]
  ) {
    if (!this.pendingCast) return;
    const now = Date.now();
    const sk = getSkillById(this.pendingCast.skillId);
    if (!sk || sk.classId !== this.classId) return;

    if (this.pendingCast.phase === 'reciting') {
      if (tokens.length === 0) return;
      const targetWords = this.getActiveTargetWords(sk);
      if (targetWords.length === 0) return;

      const prevCount = this.activeMatchedCount;
      let tIdx = prevCount;
      let lastMatchedToken: SpokenToken | null = null;

      const markConsumed = (tok: SpokenToken) => {
        lastMatchedToken = tok;
        this.consumedByResult.set(
          tok.resultIndex,
          Math.max(this.consumedByResult.get(tok.resultIndex) ?? 0, tok.wordOffset + 1)
        );
      };

      for (let sIdx = 0; sIdx < tokens.length && tIdx < targetWords.length; sIdx++) {
        const tok = tokens[sIdx];
        const sw = tok.word;
        const tw = targetWords[tIdx];
        const merged2 = sIdx + 1 < tokens.length ? sw + tokens[sIdx + 1].word : '';
        const merged3 = sIdx + 2 < tokens.length ? merged2 + tokens[sIdx + 2].word : '';

        if (wordsMatch(sw, tw)) {
          tIdx += 1;
          markConsumed(tok);
        } else if (merged2 && wordsMatch(merged2, tw)) {
          const nextTok = tokens[sIdx + 1];
          tIdx += 1;
          sIdx += 1;
          markConsumed(nextTok);
        } else if (merged3 && wordsMatch(merged3, tw)) {
          const nextTok = tokens[sIdx + 2];
          tIdx += 1;
          sIdx += 2;
          markConsumed(nextTok);
        } else if (tIdx + 1 < targetWords.length && wordsMatch(sw, tw + targetWords[tIdx + 1])) {
          tIdx += 2;
          markConsumed(tok);
        } else if (
          tIdx + 1 < targetWords.length &&
          STOP_WORDS.has(tw) &&
          wordsMatch(sw, targetWords[tIdx + 1])
        ) {
          tIdx += 2;
          markConsumed(tok);
        } else if (
          tok.altsForResult &&
          tok.altsForResult.some((altWords) => {
            const w0 = altWords[tok.wordOffset];
            const wPrev = tok.wordOffset > 0 ? altWords[tok.wordOffset - 1] : undefined;
            const wNext = altWords[tok.wordOffset + 1];
            return (
              (w0 !== undefined && wordsMatch(w0, tw)) ||
              (wPrev !== undefined && wordsMatch(wPrev, tw)) ||
              (wNext !== undefined && wordsMatch(wNext, tw))
            );
          })
        ) {
          tIdx += 1;
          markConsumed(tok);
        } else if (
          sIdx + 1 < tokens.length &&
          tIdx + 1 < targetWords.length &&
          wordsMatch(tokens[sIdx + 1].word, targetWords[tIdx + 1])
        ) {
          const nextTok = tokens[sIdx + 1];
          tIdx += 2;
          sIdx += 1;
          markConsumed(nextTok);
        } else if (
          tIdx + 2 < targetWords.length &&
          sIdx + 1 < tokens.length &&
          wordsMatch(sw, targetWords[tIdx + 1]) &&
          wordsMatch(tokens[sIdx + 1].word, targetWords[tIdx + 2])
        ) {
          const nextTok = tokens[sIdx + 1];
          tIdx += 3;
          sIdx += 1;
          markConsumed(nextTok);
        }
      }

      if (tIdx > prevCount) {
        this.activeMatchedCount = tIdx;
        this.lastWordProgressAt = now;
        this.lastMatchedAt = now;
        this.justDecayedIndex = null;
      }

      if (this.activeMatchedCount >= targetWords.length) {
        const tailWords: string[] = [];
        if (lastMatchedToken) {
          const lm = lastMatchedToken as SpokenToken;
          for (const tk of tokens) {
            if (
              tk.resultIndex > lm.resultIndex ||
              (tk.resultIndex === lm.resultIndex && tk.wordOffset > lm.wordOffset)
            ) {
              tailWords.push(tk.word);
            }
          }
          const resWords = getResultWords(lm.resultIndex);
          this.resetSessionCursors(lm.resultIndex, resWords.slice(0, lm.wordOffset + 1));
        } else {
          this.resetSessionCursors(resultsLength, []);
        }

        if (tailWords.length > 0) {
          this.pendingReadyTail = { skillId: sk.id, words: tailWords, capturedAt: now };
        } else {
          this.pendingReadyTail = null;
        }

        this.readyLiveWords = [...tailWords];
        this.internalTransitionKey = `${sk.id}:ready`;
        this.activeMatchedCount = 0;
        this.lastWordProgressAt = 0;
        this.state.progressBySkill = {};
        this.state.liveTranscript = '¡Encantamiento completado! Di el nombre del conjuro.';
        this.onIncantationComplete(sk.id);
      }
      return;
    }

    if (this.pendingCast.phase === 'ready') {
      if (now - this.lastLaunchAt < 250) return;
      if (readyWindowWords.length > 0 && this.matchSpellName(sk, readyWindowWords)) {
        this.lastLaunchAt = now;
        this.pendingReadyTail = null;
        this.readyLiveWords = [];
        this.resetSessionCursors(resultsLength, []);
        this.internalTransitionKey = '';
        this.state.progressBySkill = {};
        this.state.liveTranscript = `¡Lanzado: ${sk.name}!`;
        this.onSpellNameSpoken(sk.id);
      }
    }
  }

  private matchSpellName(sk: SkillDefinition, spokenWords: string[]): boolean {
    const rawNameWords = normalizeSpanish(sk.name).split(' ').filter(Boolean);
    const sigWords = rawNameWords.filter((w) => !STOP_WORDS.has(w));
    const targetWords = sigWords.length > 0 ? sigWords : rawNameWords;
    if (targetWords.length === 0) return false;

    const windowWords = spokenWords.slice(-Math.max(targetWords.length + 14, 24));
    let tIdx = 0;
    for (let sIdx = 0; sIdx < windowWords.length && tIdx < targetWords.length; sIdx++) {
      const sw = windowWords[sIdx];
      const tw = targetWords[tIdx];
      const merged = sIdx + 1 < windowWords.length ? sw + windowWords[sIdx + 1] : '';

      if (wordsMatch(sw, tw)) {
        tIdx += 1;
      } else if (merged && wordsMatch(merged, tw)) {
        tIdx += 1;
        sIdx += 1;
      }
    }
    return tIdx >= targetWords.length;
  }
}

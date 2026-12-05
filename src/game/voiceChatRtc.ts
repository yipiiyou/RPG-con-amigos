import type { RtcSignalPayload, VoicePeerInfo } from '../shared/types.ts';
import { sharedMic } from './micPipeline.ts';

export interface VoiceChatPeerView extends VoicePeerInfo {
  isSelf: boolean;
  speaking: boolean;
  speakingLevel: number;
  volume: number; // 0..1
  connectionState: string;
}

export interface VoiceChatUiState {
  active: boolean;
  micReady: boolean;
  micError: string | null;
  muted: boolean;
  deafened: boolean;
  peers: VoiceChatPeerView[];
}

interface PeerSession {
  peerId: string;
  pc: RTCPeerConnection;
  makingOffer: boolean;
  ignoreOffer: boolean;
  isSettingRemoteAnswerPending: boolean;
  pendingIce: RTCIceCandidateInit[];
  remoteStream: MediaStream | null;
  audioEl: HTMLAudioElement | null;
  analyserSource: MediaStreamAudioSourceNode | null;
  analyser: AnalyserNode | null;
  analyserBuf: Uint8Array<ArrayBuffer> | null;
  speakingLevel: number;
  speaking: boolean;
  sender: RTCRtpSender | null;
  transceiver: RTCRtpTransceiver | null;
  disconnectTimer: number | null;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
  iceCandidatePoolSize: 4,
};

export class VoiceChatRtcManager {
  private selfId = '';
  private roomPeers: VoicePeerInfo[] = [];
  private sessions = new Map<string, PeerSession>();
  private peerVolumes = new Map<string, number>();

  private active = false;
  private muted = false;
  private deafened = false;
  private micReady = false;
  private micError: string | null = null;
  private chatStream: MediaStream | null = null;
  private vadTimer: number | null = null;
  private selfSpeakingLevel = 0;
  private selfSpeaking = false;

  private sendSignal: (targetPlayerId: string, signal: RtcSignalPayload) => void;
  private sendVoiceState: (muted: boolean, deafened: boolean) => void;
  private onStateChange: (state: VoiceChatUiState) => void;

  constructor(
    sendSignal: (targetPlayerId: string, signal: RtcSignalPayload) => void,
    sendVoiceState: (muted: boolean, deafened: boolean) => void,
    onStateChange: (state: VoiceChatUiState) => void
  ) {
    this.sendSignal = sendSignal;
    this.sendVoiceState = sendVoiceState;
    this.onStateChange = onStateChange;
  }

  public async startRoomVoice(selfId: string, initialPeers: VoicePeerInfo[]): Promise<void> {
    this.selfId = selfId;
    this.active = true;
    this.micError = null;
    // Always rebuild peer sessions cleanly on room join / rejoin so stale RTCPeerConnections never linger
    this.closeAllPeers();
    this.startVadLoop();
    this.syncPeers(initialPeers);
    this.sendVoiceState(this.muted, this.deafened);
    this.emitState();
    void this.ensureChatMicTrack();
  }

  public stopRoomVoice(): void {
    this.active = false;
    this.stopVadLoop();
    this.closeAllPeers();
    this.chatStream = null;
    this.micReady = false;
    this.selfSpeakingLevel = 0;
    this.selfSpeaking = false;
    sharedMic.releaseStream('voiceChat');
    this.emitState();
  }

  public resumeRemoteAudio(): void {
    sharedMic.resumeAudioContext();
    for (const session of this.sessions.values()) {
      if (session.audioEl && session.audioEl.paused && session.remoteStream) {
        this.applySessionAudioVolume(session);
        void session.audioEl.play().catch(() => {});
      }
    }
  }

  public async ensureChatMicTrack(): Promise<boolean> {
    if (!this.active) return false;
    if (this.chatStream && this.chatStream.getAudioTracks().some((t) => t.readyState === 'live')) {
      this.applyLocalMuteToChatTrack();
      this.micReady = true;
      this.micError = null;
      return true;
    }
    try {
      const stream = await sharedMic.acquireStream('voiceChat');
      if (!this.active) {
        sharedMic.releaseStream('voiceChat');
        return false;
      }
      this.chatStream = stream;
      this.micReady = true;
      this.micError = null;
      this.applyLocalMuteToChatTrack();
      await this.attachLocalTrackToAllPeers();
      this.emitState();
      return true;
    } catch (err) {
      const errName = (err as { name?: string })?.name ?? '';
      this.micReady = false;
      this.micError =
        errName === 'NotAllowedError' || errName === 'PermissionDeniedError'
          ? 'Permiso de mic bloqueado (solo escucha)'
          : 'Toca Mic para activar tu voz';
      this.emitState();
      return false;
    }
  }

  private applyLocalMuteToChatTrack() {
    if (!this.chatStream) return;
    const enabled = !this.muted;
    for (const track of this.chatStream.getAudioTracks()) {
      track.enabled = enabled;
    }
  }

  private async attachLocalTrackToAllPeers(): Promise<void> {
    if (!this.chatStream) return;
    const track = this.chatStream.getAudioTracks()[0];
    if (!track) return;

    for (const session of this.sessions.values()) {
      const { pc } = session;
      if (pc.signalingState === 'closed') continue;
      try {
        if (session.transceiver) {
          session.transceiver.direction = 'sendrecv';
          session.sender = session.transceiver.sender;
          await session.sender.replaceTrack(track);
          // Explicitly renegotiate if already stable because some mobile WebViews (iOS Safari)
          // don't fire negotiationneeded reliably when upgrading a recvonly transceiver to sendrecv.
          if (pc.signalingState === 'stable' && !session.makingOffer) {
            void this.renegotiatePeer(session);
          }
        } else if (session.sender) {
          await session.sender.replaceTrack(track);
        } else {
          session.sender = pc.addTrack(track, this.chatStream);
        }
      } catch {
        // ignore if peer closed concurrently
      }
    }
  }

  private async renegotiatePeer(session: PeerSession): Promise<void> {
    const { pc } = session;
    if (!this.active || pc.signalingState === 'closed' || session.makingOffer) return;
    try {
      session.makingOffer = true;
      const offer = await pc.createOffer();
      if (pc.signalingState !== 'stable') return;
      await pc.setLocalDescription(offer);
      if (pc.localDescription) {
        this.sendSignal(session.peerId, {
          sdp: {
            type: pc.localDescription.type,
            sdp: pc.localDescription.sdp,
          },
        });
      }
    } catch {
      // ignore negotiation races
    } finally {
      session.makingOffer = false;
    }
  }

  public setMuted(nextMuted: boolean): void {
    this.muted = nextMuted;
    this.resumeRemoteAudio();
    if (!nextMuted && !this.micReady && this.active) {
      void this.ensureChatMicTrack();
    }
    this.applyLocalMuteToChatTrack();
    this.sendVoiceState(this.muted, this.deafened);
    this.emitState();
  }

  public setDeafened(nextDeafened: boolean): void {
    this.deafened = nextDeafened;
    this.resumeRemoteAudio();
    for (const session of this.sessions.values()) {
      this.applySessionAudioVolume(session);
    }
    this.sendVoiceState(this.muted, this.deafened);
    this.emitState();
  }

  public setPeerVolume(playerId: string, volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    this.peerVolumes.set(playerId, clamped);
    const session = this.sessions.get(playerId);
    if (session) {
      this.applySessionAudioVolume(session);
    }
    this.emitState();
  }

  public syncPeers(peers: VoicePeerInfo[]): void {
    this.roomPeers = peers;
    if (!this.active || !this.selfId) {
      this.emitState();
      return;
    }

    const remoteIds = new Set(
      peers.filter((p) => p.playerId !== this.selfId).map((p) => p.playerId)
    );

    for (const existingId of Array.from(this.sessions.keys())) {
      if (!remoteIds.has(existingId)) {
        this.closePeer(existingId);
      }
    }

    for (const peerId of remoteIds) {
      if (!this.sessions.has(peerId)) {
        this.createPeerSession(peerId);
      }
    }

    this.emitState();
  }

  private scheduleDisconnectRestart(session: PeerSession) {
    if (session.disconnectTimer !== null) return;
    session.disconnectTimer = window.setTimeout(() => {
      session.disconnectTimer = null;
      const st = session.pc.connectionState || session.pc.iceConnectionState;
      if ((st === 'disconnected' || st === 'failed') && typeof session.pc.restartIce === 'function') {
        try {
          session.pc.restartIce();
        } catch {
          // ignore
        }
      }
    }, 3500);
  }

  private clearDisconnectRestart(session: PeerSession) {
    if (session.disconnectTimer !== null) {
      clearTimeout(session.disconnectTimer);
      session.disconnectTimer = null;
    }
  }

  private createPeerSession(peerId: string): PeerSession {
    const pc = new RTCPeerConnection(RTC_CONFIG);
    const session: PeerSession = {
      peerId,
      pc,
      makingOffer: false,
      ignoreOffer: false,
      isSettingRemoteAnswerPending: false,
      pendingIce: [],
      remoteStream: null,
      audioEl: null,
      analyserSource: null,
      analyser: null,
      analyserBuf: null,
      speakingLevel: 0,
      speaking: false,
      sender: null,
      transceiver: null,
      disconnectTimer: null,
    };
    this.sessions.set(peerId, session);

    const liveTrack = this.chatStream?.getAudioTracks().find((t) => t.readyState === 'live') ?? null;
    if (this.chatStream && liveTrack) {
      const transceiver = pc.addTransceiver(liveTrack, {
        direction: 'sendrecv',
        streams: [this.chatStream],
      });
      session.transceiver = transceiver;
      session.sender = transceiver.sender;
    } else {
      try {
        // Keep one single audio m-line that can seamlessly upgrade to sendrecv when mic unlocks
        const transceiver = pc.addTransceiver('audio', { direction: 'recvonly' });
        session.transceiver = transceiver;
        session.sender = transceiver.sender;
      } catch {
        // ignore if unsupported
      }
    }

    pc.onnegotiationneeded = async () => {
      await this.renegotiatePeer(session);
    };

    pc.onicecandidate = ({ candidate }) => {
      if (candidate && candidate.candidate) {
        this.sendSignal(peerId, { candidate: candidate.toJSON() });
      }
    };

    pc.oniceconnectionstatechange = () => {
      const st = pc.iceConnectionState;
      if (st === 'failed' && typeof pc.restartIce === 'function') {
        try {
          pc.restartIce();
        } catch {
          // ignore
        }
      } else if (st === 'disconnected') {
        this.scheduleDisconnectRestart(session);
      } else if (st === 'connected' || st === 'completed') {
        this.clearDisconnectRestart(session);
      }
      this.emitState();
    };

    pc.onconnectionstatechange = () => {
      const st = pc.connectionState;
      if (st === 'failed' && typeof pc.restartIce === 'function') {
        try {
          pc.restartIce();
        } catch {
          // ignore
        }
      } else if (st === 'disconnected') {
        this.scheduleDisconnectRestart(session);
      } else if (st === 'connected') {
        this.clearDisconnectRestart(session);
      }
      this.emitState();
    };

    pc.ontrack = (ev) => {
      const stream = ev.streams[0] ?? new MediaStream([ev.track]);
      this.attachRemoteStream(session, stream);
    };

    return session;
  }

  private attachRemoteStream(session: PeerSession, stream: MediaStream) {
    if (session.remoteStream === stream) return;
    session.remoteStream = stream;

    if (typeof document !== 'undefined') {
      if (!session.audioEl) {
        const audio = document.createElement('audio');
        audio.autoplay = true;
        audio.setAttribute('playsinline', 'true');
        audio.style.display = 'none';
        audio.onloadedmetadata = () => {
          void audio.play().catch(() => {});
        };
        document.body.appendChild(audio);
        session.audioEl = audio;
      }
      session.audioEl.srcObject = stream;
      this.applySessionAudioVolume(session);
      void session.audioEl.play().catch(() => {});
    }

    try {
      if (session.analyserSource) {
        session.analyserSource.disconnect();
        session.analyserSource = null;
      }
      const ctx = sharedMic.getSharedAudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.45;
      source.connect(analyser);
      session.analyserSource = source;
      session.analyser = analyser;
      session.analyserBuf = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    } catch {
      session.analyser = null;
      session.analyserBuf = null;
    }
  }

  private applySessionAudioVolume(session: PeerSession) {
    if (!session.audioEl) return;
    const vol = this.peerVolumes.get(session.peerId) ?? 1;
    session.audioEl.muted = this.deafened || vol <= 0.001;
    session.audioEl.volume = this.deafened ? 0 : Math.max(0, Math.min(1, vol));
  }

  public async handleSignal(fromPlayerId: string, signal: RtcSignalPayload): Promise<void> {
    if (!this.active || !this.selfId || fromPlayerId === this.selfId) return;
    const session = this.sessions.get(fromPlayerId) ?? this.createPeerSession(fromPlayerId);
    const { pc } = session;
    const polite = this.selfId < fromPlayerId;

    try {
      if (signal.sdp && signal.sdp.type) {
        const desc: RTCSessionDescriptionInit = {
          type: signal.sdp.type as RTCSdpType,
          sdp: signal.sdp.sdp,
        };
        const readyForOffer =
          !session.makingOffer &&
          (pc.signalingState === 'stable' || session.isSettingRemoteAnswerPending);
        const offerCollision = desc.type === 'offer' && !readyForOffer;

        session.ignoreOffer = !polite && offerCollision;
        if (session.ignoreOffer) return;

        // Explicit rollback before applying colliding remote offer (critical for iOS Safari WebKit)
        if (offerCollision && polite && pc.signalingState === 'have-local-offer') {
          try {
            await pc.setLocalDescription({ type: 'rollback' });
          } catch {
            // fallback to implicit rollback
          }
        }

        session.isSettingRemoteAnswerPending = desc.type === 'answer';
        await pc.setRemoteDescription(desc);
        session.isSettingRemoteAnswerPending = false;

        // Flush queued ICE candidates once remoteDescription is ready
        while (session.pendingIce.length > 0) {
          const cand = session.pendingIce.shift()!;
          await pc.addIceCandidate(cand).catch(() => {});
        }

        if (desc.type === 'offer') {
          // Ensure transceiver direction matches whether our mic is active before answering
          if (session.transceiver) {
            const hasLiveMic = Boolean(
              this.chatStream?.getAudioTracks().some((t) => t.readyState === 'live')
            );
            session.transceiver.direction = hasLiveMic ? 'sendrecv' : 'recvonly';
          }
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          if (pc.localDescription) {
            this.sendSignal(fromPlayerId, {
              sdp: {
                type: pc.localDescription.type,
                sdp: pc.localDescription.sdp,
              },
            });
          }
        }
      } else if (signal.candidate && signal.candidate.candidate) {
        if (!pc.remoteDescription) {
          session.pendingIce.push(signal.candidate);
        } else {
          try {
            await pc.addIceCandidate(signal.candidate);
          } catch (err) {
            if (!session.ignoreOffer) throw err;
          }
        }
      }
    } catch {
      session.isSettingRemoteAnswerPending = false;
    }
  }

  private closePeer(peerId: string) {
    const session = this.sessions.get(peerId);
    if (!session) return;
    this.sessions.delete(peerId);
    this.clearDisconnectRestart(session);
    if (session.analyserSource) {
      try {
        session.analyserSource.disconnect();
      } catch {
        // ignore
      }
      session.analyserSource = null;
    }
    session.analyser = null;
    session.analyserBuf = null;
    if (session.audioEl) {
      try {
        session.audioEl.pause();
        session.audioEl.srcObject = null;
        session.audioEl.remove();
      } catch {
        // ignore
      }
      session.audioEl = null;
    }
    try {
      session.pc.close();
    } catch {
      // ignore
    }
  }

  private closeAllPeers() {
    for (const peerId of Array.from(this.sessions.keys())) {
      this.closePeer(peerId);
    }
  }

  private startVadLoop() {
    if (this.vadTimer !== null) return;
    this.vadTimer = window.setInterval(() => {
      if (!this.active) return;
      let changed = false;

      const rawSelf = this.muted || !this.micReady ? 0 : sharedMic.getLocalSpeakingLevel();
      const qSelf = Math.round(rawSelf * 6) / 6;
      const nextSelfSpeak = rawSelf > 0.095;
      if (
        nextSelfSpeak !== this.selfSpeaking ||
        Math.abs(qSelf - this.selfSpeakingLevel) >= 0.16
      ) {
        this.selfSpeaking = nextSelfSpeak;
        this.selfSpeakingLevel = qSelf;
        changed = true;
      }

      for (const session of this.sessions.values()) {
        if (!session.analyser || !session.analyserBuf || this.deafened) {
          if (session.speaking) {
            session.speaking = false;
            session.speakingLevel = 0;
            changed = true;
          }
          continue;
        }
        try {
          session.analyser.getByteTimeDomainData(session.analyserBuf);
          let sumSq = 0;
          const len = session.analyserBuf.length;
          for (let i = 0; i < len; i++) {
            const c = (session.analyserBuf[i] - 128) / 128;
            sumSq += c * c;
          }
          const rms = Math.min(1, Math.sqrt(sumSq / Math.max(1, len)) * 5.2);
          const qRms = Math.round(rms * 6) / 6;
          const nextSpeak = rms > 0.095;
          if (
            nextSpeak !== session.speaking ||
            Math.abs(qRms - session.speakingLevel) >= 0.16
          ) {
            session.speaking = nextSpeak;
            session.speakingLevel = qRms;
            changed = true;
          }
        } catch {
          // ignore
        }
      }

      if (changed) {
        this.emitState();
      }
    }, 180);
  }

  private stopVadLoop() {
    if (this.vadTimer !== null) {
      clearInterval(this.vadTimer);
      this.vadTimer = null;
    }
  }

  public getState(): VoiceChatUiState {
    const peers: VoiceChatPeerView[] = this.roomPeers.map((p) => {
      const isSelf = p.playerId === this.selfId;
      const session = this.sessions.get(p.playerId);
      const volume = this.peerVolumes.get(p.playerId) ?? 1;
      const speaking = isSelf
        ? this.selfSpeaking
        : Boolean(session?.speaking && !p.muted && !this.deafened);
      const speakingLevel = isSelf ? this.selfSpeakingLevel : session?.speakingLevel ?? 0;
      const connectionState = isSelf
        ? 'self'
        : session?.pc.connectionState ?? session?.pc.iceConnectionState ?? 'connecting';
      return {
        ...p,
        muted: isSelf ? this.muted : p.muted,
        deafened: isSelf ? this.deafened : p.deafened,
        isSelf,
        speaking,
        speakingLevel,
        volume,
        connectionState,
      };
    });

    return {
      active: this.active,
      micReady: this.micReady,
      micError: this.micError,
      muted: this.muted,
      deafened: this.deafened,
      peers,
    };
  }

  private emitState() {
    this.onStateChange(this.getState());
  }
}

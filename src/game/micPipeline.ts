export type MicConsumerKey = 'voiceChat' | 'spellVoice' | 'voiceTest';

class SharedMicPipeline {
  private masterStream: MediaStream | null = null;
  private masterPromise: Promise<MediaStream> | null = null;
  private activeDeviceId = '';
  private consumers = new Map<MicConsumerKey, MediaStream>();

  private sharedAudioCtx: AudioContext | null = null;
  private localSource: MediaStreamAudioSourceNode | null = null;
  private localAnalyser: AnalyserNode | null = null;
  private localDataBuf: Uint8Array<ArrayBuffer> | null = null;

  public hasActiveMasterStream(): boolean {
    return Boolean(
      this.masterStream &&
        this.masterStream.getAudioTracks().some((t) => t.readyState === 'live')
    );
  }

  public getSharedAudioContext(): AudioContext {
    if (this.sharedAudioCtx && this.sharedAudioCtx.state !== 'closed') {
      if (this.sharedAudioCtx.state === 'suspended') {
        void this.sharedAudioCtx.resume().catch(() => {});
      }
      return this.sharedAudioCtx;
    }
    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtxCtor();
    this.sharedAudioCtx = ctx;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    return ctx;
  }

  public resumeAudioContext(): void {
    if (this.sharedAudioCtx && this.sharedAudioCtx.state === 'suspended') {
      void this.sharedAudioCtx.resume().catch(() => {});
    }
  }

  private setupLocalAnalyser(stream: MediaStream) {
    try {
      const ctx = this.getSharedAudioContext();
      if (this.localSource) {
        try {
          this.localSource.disconnect();
        } catch {
          // ignore
        }
        this.localSource = null;
      }
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.45;
      source.connect(analyser);
      this.localSource = source;
      this.localAnalyser = analyser;
      this.localDataBuf = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    } catch {
      this.localAnalyser = null;
      this.localDataBuf = null;
    }
  }

  public getLocalSpeakingLevel(): number {
    if (!this.localAnalyser || !this.localDataBuf || !this.hasActiveMasterStream()) {
      return 0;
    }
    try {
      this.localAnalyser.getByteTimeDomainData(this.localDataBuf);
      let sumSq = 0;
      const len = this.localDataBuf.length;
      for (let i = 0; i < len; i++) {
        const centered = (this.localDataBuf[i] - 128) / 128;
        sumSq += centered * centered;
      }
      const rms = Math.sqrt(sumSq / Math.max(1, len));
      return Math.min(1, Math.max(0, rms * 5.2));
    } catch {
      return 0;
    }
  }

  private async ensureMasterStream(deviceId = ''): Promise<MediaStream> {
    if (
      this.masterStream &&
      this.masterStream.getAudioTracks().some((t) => t.readyState === 'live') &&
      (deviceId === this.activeDeviceId || !deviceId)
    ) {
      return this.masterStream;
    }

    if (deviceId && deviceId !== this.activeDeviceId && this.masterStream) {
      this.teardownMasterOnly();
    }

    if (this.masterPromise) {
      return this.masterPromise;
    }

    this.masterPromise = (async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        throw new Error('getUserMedia not supported');
      }

      const baseConstraints: MediaTrackConstraints = {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      };

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: deviceId ? { ...baseConstraints, deviceId: { exact: deviceId } } : baseConstraints,
        });
        this.activeDeviceId = deviceId;
      } catch (err) {
        const errName = (err as { name?: string })?.name ?? '';
        if (errName === 'OverconstrainedError' && deviceId) {
          this.activeDeviceId = '';
          try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: baseConstraints });
          } catch {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          }
        } else if (errName === 'OverconstrainedError') {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } else {
          throw err;
        }
      }

      this.masterStream = stream;
      for (const track of stream.getAudioTracks()) {
        track.onended = () => {
          if (this.masterStream === stream) {
            this.teardownMasterOnly();
            // Purge ended consumer clones so next acquireStream gets a fresh mic track
            for (const [k, cs] of this.consumers.entries()) {
              if (!cs.getAudioTracks().some((t) => t.readyState === 'live')) {
                this.consumers.delete(k);
              }
            }
          }
        };
      }
      this.setupLocalAnalyser(stream);
      return stream;
    })().finally(() => {
      this.masterPromise = null;
    });

    return this.masterPromise;
  }

  /**
   * Acquires an independent cloned MediaStream for a given consumer
   * ('voiceChat', 'spellVoice', or 'voiceTest') backed by ONE single hardware getUserMedia stream.
   * Muting, stopping, or restarting one consumer never interrupts the others (crucial on iOS/Android).
   */
  public async acquireStream(
    consumer: MicConsumerKey,
    deviceId = ''
  ): Promise<MediaStream> {
    const existing = this.consumers.get(consumer);
    if (existing && existing.getAudioTracks().some((t) => t.readyState === 'live')) {
      if (!deviceId || deviceId === this.activeDeviceId) {
        return existing;
      }
      this.releaseStream(consumer);
    }

    const master = await this.ensureMasterStream(deviceId);
    const cloned = master.clone();
    for (const track of cloned.getAudioTracks()) {
      track.enabled = true;
    }
    this.consumers.set(consumer, cloned);
    return cloned;
  }

  public releaseStream(consumer: MicConsumerKey): void {
    const existing = this.consumers.get(consumer);
    if (existing) {
      for (const track of existing.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      this.consumers.delete(consumer);
    }

    if (this.consumers.size === 0) {
      this.teardownMasterOnly();
    }
  }

  private teardownMasterOnly(): void {
    if (this.localSource) {
      try {
        this.localSource.disconnect();
      } catch {
        // ignore
      }
      this.localSource = null;
    }
    this.localAnalyser = null;
    this.localDataBuf = null;
    if (this.masterStream) {
      for (const track of this.masterStream.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      this.masterStream = null;
    }
  }
}

export const sharedMic = new SharedMicPipeline();

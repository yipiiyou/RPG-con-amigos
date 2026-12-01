import {
  AlertTriangle,
  CheckCircle2,
  Mic,
  MicOff,
  Radio,
  RotateCcw,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type VoiceDialect,
  type VoiceEngineMode,
  type VoiceStatusState,
  transcribeAudioClip,
} from '../game/voiceCaster.ts';

interface VoiceTestModalProps {
  voiceState: VoiceStatusState;
  onToggleVoice: () => void;
  onRestartVoice: () => void;
  onChangeEngine: (engine: VoiceEngineMode) => void;
  onChangeDeviceId: (deviceId: string) => void;
  onChangeDialect: (dialect: VoiceDialect) => void;
  onClearHistory: () => void;
  onClose: () => void;
}

interface AudioDeviceOption {
  deviceId: string;
  label: string;
}

type MicPermissionStatus = 'checking' | 'granted' | 'prompt' | 'denied' | 'unsupported';

export function VoiceTestModal({
  voiceState,
  onToggleVoice,
  onRestartVoice,
  onChangeEngine,
  onChangeDeviceId,
  onChangeDialect,
  onClearHistory,
  onClose,
}: VoiceTestModalProps) {
  const [hwTesting, setHwTesting] = useState(false);
  const [hwLevel, setHwLevel] = useState(0);
  const [hwPeak, setHwPeak] = useState(0);
  const [hwSignalActive, setHwSignalActive] = useState(false);
  const [hwError, setHwError] = useState<string | null>(null);
  const [devices, setDevices] = useState<AudioDeviceOption[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(voiceState.deviceId || '');
  const [permStatus, setPermStatus] = useState<MicPermissionStatus>('checking');

  // 3-second direct clip transcription test state
  const [clipBusy, setClipBusy] = useState<'idle' | 'recording' | 'transcribing'>('idle');
  const [clipResult, setClipResult] = useState<{ text?: string; error?: string } | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);
  const clipTimerRef = useRef<number | null>(null);
  const clipRecorderRef = useRef<MediaRecorder | null>(null);
  const clipStreamRef = useRef<MediaStream | null>(null);

  const stopHardwareMonitor = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (streamRef.current) {
      for (const t of streamRef.current.getTracks()) {
        t.stop();
      }
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setHwTesting(false);
    setHwLevel(0);
    setHwSignalActive(false);
  }, []);

  const stopClipTest = useCallback(() => {
    if (clipTimerRef.current !== null) {
      clearTimeout(clipTimerRef.current);
      clipTimerRef.current = null;
    }
    if (clipRecorderRef.current && clipRecorderRef.current.state !== 'inactive') {
      try {
        clipRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    clipRecorderRef.current = null;
    if (clipStreamRef.current) {
      for (const t of clipStreamRef.current.getTracks()) {
        t.stop();
      }
      clipStreamRef.current = null;
    }
  }, []);

  const refreshDevices = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const inputs = list
        .filter((d) => d.kind === 'audioinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Micrófono ${idx + 1}`,
        }));
      setDevices(inputs);
    } catch {
      // ignore enumerate error
    }
  }, []);

  const startHardwareMonitor = useCallback(
    async (deviceIdOverride?: string) => {
      stopHardwareMonitor();
      setHwError(null);

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setHwError('Tu navegador no permite medir la señal de entrada del micrófono.');
        setPermStatus('unsupported');
        return;
      }

      try {
        const targetId = deviceIdOverride ?? selectedDeviceId;
        const constraints: MediaStreamConstraints = {
          audio: targetId
            ? {
                deviceId: { exact: targetId },
                echoCancellation: true,
                noiseSuppression: true,
              }
            : {
                echoCancellation: true,
                noiseSuppression: true,
              },
        };
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        streamRef.current = stream;
        setPermStatus('granted');
        await refreshDevices();

        const AudioCtxCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtxCtor();
        audioCtxRef.current = ctx;
        if (ctx.state === 'suspended') {
          await ctx.resume().catch(() => {});
        }

        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.35;
        source.connect(analyser);

        const buf = new Float32Array(analyser.fftSize);
        setHwTesting(true);
        let peakHold = 0;

        const sample = () => {
          if (!streamRef.current) return;
          analyser.getFloatTimeDomainData(buf);
          let sumSq = 0;
          for (let i = 0; i < buf.length; i++) {
            sumSq += buf[i] * buf[i];
          }
          const rms = Math.sqrt(sumSq / buf.length);
          const norm = Math.min(1, Math.max(0, rms * 5.2));
          peakHold = Math.max(norm, peakHold * 0.985);
          setHwLevel(norm);
          setHwPeak(peakHold);
          if (norm > 0.04) {
            setHwSignalActive(true);
          }
          rafRef.current = requestAnimationFrame(sample);
        };
        rafRef.current = requestAnimationFrame(sample);
      } catch (err) {
        const errName = (err as { name?: string })?.name ?? '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          setPermStatus('denied');
          setHwError(
            'Permiso de micrófono denegado. Haz clic en el candado de la barra de direcciones para permitir el micrófono.'
          );
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setHwError('No se detectó ningún micrófono conectado al dispositivo.');
        } else {
          setHwError(
            `No se pudo abrir la entrada de audio (${errName || 'error desconocido'}).`
          );
        }
        stopHardwareMonitor();
      }
    },
    [refreshDevices, selectedDeviceId, stopHardwareMonitor]
  );

  // Live server engine already reads real RMS micLevel from its own single mic stream;
  // automatically stop standalone hwTesting when live listening starts to avoid dual locks.
  useEffect(() => {
    if (voiceState.listening && voiceState.engine === 'live' && hwTesting) {
      stopHardwareMonitor();
    }
  }, [voiceState.listening, voiceState.engine, hwTesting, stopHardwareMonitor]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
        try {
          const res = await navigator.permissions.query({
            name: 'microphone' as PermissionName,
          });
          if (!cancelled) {
            setPermStatus(res.state as MicPermissionStatus);
          }
        } catch {
          if (!cancelled) setPermStatus('prompt');
        }
      } else {
        setPermStatus('prompt');
      }
      await refreshDevices();
    })();
    return () => {
      cancelled = true;
      stopHardwareMonitor();
      stopClipTest();
    };
  }, [refreshDevices, stopHardwareMonitor, stopClipTest]);

  const handleRecordClipTest = async () => {
    if (clipBusy !== 'idle') return;
    setClipResult(null);
    stopHardwareMonitor();
    stopClipTest();

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setClipResult({ error: 'Tu navegador no soporta grabación de audio de prueba.' });
      return;
    }

    try {
      const targetId = selectedDeviceId || voiceState.deviceId;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: targetId
          ? { deviceId: { exact: targetId }, echoCancellation: true, noiseSuppression: true }
          : { echoCancellation: true, noiseSuppression: true },
      });
      clipStreamRef.current = stream;
      setPermStatus('granted');

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      clipRecorderRef.current = recorder;
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = async () => {
        for (const t of stream.getTracks()) t.stop();
        clipStreamRef.current = null;
        clipRecorderRef.current = null;
        setClipBusy('transcribing');
        try {
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          const res = await transcribeAudioClip(blob);
          setClipResult(res);
        } catch (err) {
          setClipResult({
            error: err instanceof Error ? err.message : 'Error al enviar audio al servidor.',
          });
        } finally {
          setClipBusy('idle');
        }
      };

      setClipBusy('recording');
      recorder.start();
      clipTimerRef.current = window.setTimeout(() => {
        clipTimerRef.current = null;
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      }, 3000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo grabar audio del micrófono.';
      setClipResult({ error: msg });
      setClipBusy('idle');
    }
  };

  const liveEngineMonitoring = voiceState.listening && voiceState.engine === 'live';
  const meterActive = hwTesting || liveEngineMonitoring;
  const effectiveLevel = hwTesting ? hwLevel : voiceState.micLevel;
  const levelPct = Math.round(effectiveLevel * 100);
  const peakPct = Math.round(hwPeak * 100);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] bg-[#0b1018] border-2 border-amber-500/60 rounded-xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#101622] border-b border-[#30363d] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Mic className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-pixel text-sm text-amber-300 truncate">
                Prueba de Micrófono y Voz
              </h2>
              <p className="text-[11px] text-[#8b949e] truncate">
                Verifica señal real de entrada, permisos y transcripción en vivo de voz a texto.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded bg-[#0d1117] border border-[#30363d] hover:border-red-400 text-[#e6edf3] cursor-pointer"
            aria-label="Cerrar prueba de micrófono"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
          {/* 1. Status Diagnostic Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="p-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] space-y-1">
              <div className="text-[10px] text-[#8b949e]">Reconocimiento</div>
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                {voiceState.listening ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="text-emerald-300">Activado</span>
                  </>
                ) : (
                  <>
                    <MicOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="text-amber-300">Apagado</span>
                  </>
                )}
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] space-y-1">
              <div className="text-[10px] text-[#8b949e]">Motor de Voz</div>
              <div className="text-xs font-semibold truncate">
                {voiceState.engine === 'live' ? (
                  voiceState.listening ? (
                    voiceState.liveConnected ? (
                      <span className="text-emerald-300">Servidor en vivo</span>
                    ) : (
                      <span className="text-amber-300">Conectando...</span>
                    )
                  ) : (
                    <span className="text-sky-300">Servidor en vivo</span>
                  )
                ) : !voiceState.supported ? (
                  <span className="text-red-400">Web Speech no soportado</span>
                ) : (
                  <span className="text-[#c9d1d9]">Navegador Web Speech</span>
                )}
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] space-y-1">
              <div className="text-[10px] text-[#8b949e]">Señal de Entrada</div>
              <div className="text-xs font-semibold truncate">
                {hwSignalActive || voiceState.soundDetected || voiceState.speechDetected ? (
                  <span className="text-emerald-300">Recibiendo audio</span>
                ) : meterActive || voiceState.audioStarted ? (
                  <span className="text-sky-300">En espera (habla)</span>
                ) : permStatus === 'denied' ? (
                  <span className="text-red-400">Permiso bloqueado</span>
                ) : (
                  <span className="text-[#8b949e]">Sin prueba activa</span>
                )}
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] space-y-1">
              <div className="text-[10px] text-[#8b949e]">Idioma Activo</div>
              <div className="text-xs font-mono-num font-semibold text-sky-300 truncate">
                {voiceState.resolvedLang}
              </div>
            </div>
          </div>

          {/* Error Diagnostics */}
          {(voiceState.error || hwError) && (
            <div className="p-3 rounded-lg bg-red-950/60 border border-red-500/60 flex items-start gap-2.5 text-xs text-red-200">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-1 min-w-0">
                <div className="font-semibold text-red-300">Diagnóstico de fallo detectado</div>
                {hwError && <p className="leading-snug">{hwError}</p>}
                {voiceState.error && <p className="leading-snug">{voiceState.error}</p>}
              </div>
            </div>
          )}

          {/* 2. Hardware Microphone Signal Meter */}
          <div className="p-3.5 rounded-lg bg-[#0d1117] border border-[#30363d] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-sky-400 shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-[#e6edf3]">
                    1. Prueba de Señal del Micrófono (Hardware)
                  </div>
                  <div className="text-[11px] text-[#8b949e]">
                    Mide en tiempo real si tu micrófono físico está enviando sonido.
                  </div>
                </div>
              </div>

              {liveEngineMonitoring ? (
                <span className="px-2.5 py-1 text-[11px] font-semibold rounded bg-emerald-950/70 border border-emerald-500/50 text-emerald-300">
                  Midiendo señal en vivo
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => (hwTesting ? stopHardwareMonitor() : void startHardwareMonitor())}
                  className={`px-3 py-1.5 text-xs font-semibold rounded border cursor-pointer transition-colors ${
                    hwTesting
                      ? 'bg-sky-600 hover:bg-sky-500 border-sky-400 text-white'
                      : 'bg-amber-500 hover:bg-amber-400 border-amber-300 text-[#0d1117]'
                  }`}
                >
                  {hwTesting ? 'Detener Medidor' : 'Probar Señal del Micro'}
                </button>
              )}
            </div>

            {devices.length > 0 && (
              <div className="flex items-center gap-2 text-xs">
                <label
                  htmlFor="voice-test-device"
                  className="text-[11px] text-[#8b949e] shrink-0"
                >
                  Dispositivo:
                </label>
                <select
                  id="voice-test-device"
                  value={selectedDeviceId || voiceState.deviceId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedDeviceId(nextId);
                    onChangeDeviceId(nextId);
                    if (hwTesting) {
                      void startHardwareMonitor(nextId);
                    }
                  }}
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-[#161b22] border border-[#30363d] rounded text-[#e6edf3] focus:outline-none focus:border-amber-400 cursor-pointer"
                >
                  <option value="">Micrófono predeterminado del sistema</option>
                  {devices.map((d) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Real-Time Level Meter */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono-num">
                <span className="text-[#8b949e]">
                  Nivel de entrada:{' '}
                  <strong className="text-[#e6edf3]">{levelPct}%</strong>
                  {hwTesting && (
                    <span className="text-[#6e7681]"> (pico {peakPct}%)</span>
                  )}
                </span>
                <span
                  className={
                    levelPct >= 15
                      ? 'text-emerald-400 font-semibold'
                      : meterActive
                      ? 'text-amber-300'
                      : 'text-[#8b949e]'
                  }
                >
                  {levelPct >= 15
                    ? 'Señal fuerte detectada'
                    : meterActive
                    ? 'Habla cerca del micrófono...'
                    : 'Pulsa "Probar Señal del Micro" o activa transcripción'}
                </span>
              </div>

              <div className="relative h-3.5 bg-[#161b22] border border-[#30363d] rounded overflow-hidden">
                <div
                  className="h-full transition-[width] duration-75"
                  style={{
                    width: `${levelPct}%`,
                    background:
                      levelPct > 70
                        ? 'linear-gradient(90deg, #22c55e 0%, #eab308 75%, #ef4444 100%)'
                        : 'linear-gradient(90deg, #0ea5e9 0%, #22c55e 100%)',
                  }}
                />
                {hwTesting && peakPct > 3 && (
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-amber-300"
                    style={{ left: `${Math.min(99, peakPct)}%` }}
                  />
                )}
              </div>
            </div>
          </div>

          {/* 3. Speech-to-Text Live Transcription Tester */}
          <div className="p-3.5 rounded-lg bg-[#0d1117] border border-[#30363d] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Radio className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-[#e6edf3]">
                    2. Prueba de Transcripción (Voz a Texto)
                  </div>
                  <div className="text-[11px] text-[#8b949e]">
                    Di frases como «golpe firme», «luz sagrada» o «hola prueba» para comprobar el texto reconocido.
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  value={voiceState.engine}
                  onChange={(e) => onChangeEngine(e.target.value as VoiceEngineMode)}
                  className="px-2 py-1.5 text-xs bg-[#161b22] border border-[#30363d] rounded text-[#e6edf3] focus:outline-none focus:border-amber-400 cursor-pointer"
                  aria-label="Motor de reconocimiento de voz"
                >
                  <option value="live">Servidor en Vivo (Recomendado)</option>
                  <option value="browser">Navegador (Web Speech)</option>
                </select>

                {voiceState.engine === 'browser' && (
                  <select
                    value={voiceState.dialect}
                    onChange={(e) => onChangeDialect(e.target.value as VoiceDialect)}
                    className="px-2 py-1.5 text-xs bg-[#161b22] border border-[#30363d] rounded text-[#e6edf3] focus:outline-none focus:border-amber-400 cursor-pointer"
                    aria-label="Dialecto de voz"
                  >
                    <option value="auto">Automático</option>
                    <option value="es-MX">es-MX</option>
                    <option value="es-ES">es-ES</option>
                    <option value="es-AR">es-AR</option>
                    <option value="es-CO">es-CO</option>
                    <option value="es-US">es-US</option>
                  </select>
                )}

                <button
                  type="button"
                  onClick={onToggleVoice}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded border cursor-pointer transition-colors ${
                    voiceState.listening
                      ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-400 text-white'
                      : 'bg-amber-500 hover:bg-amber-400 border-amber-300 text-[#0d1117]'
                  }`}
                >
                  {voiceState.listening ? (
                    <>
                      <Mic className="w-3.5 h-3.5" />
                      <span>Escuchando (Pausar)</span>
                    </>
                  ) : (
                    <>
                      <MicOff className="w-3.5 h-3.5" />
                      <span>Activar Transcripción</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onRestartVoice}
                  className="p-1.5 rounded bg-[#161b22] border border-[#30363d] hover:border-amber-400 text-[#e6edf3] cursor-pointer"
                  title="Reiniciar motor de reconocimiento"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Live Interim Box */}
            <div className="p-3 rounded-lg bg-[#161b22] border border-[#30363d] space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-mono-num text-[#8b949e]">
                <span>TRANSCRIPCIÓN EN VIVO</span>
                <span>
                  {voiceState.speechDetected
                    ? 'Voz detectada'
                    : voiceState.soundDetected
                    ? 'Sonido detectado'
                    : voiceState.listening
                    ? 'Esperando voz...'
                    : 'Transcripción pausada'}
                </span>
              </div>
              <div className="min-h-[28px] text-sm font-semibold text-amber-200 break-words">
                {voiceState.interimTranscript
                  ? voiceState.interimTranscript
                  : voiceState.liveTranscript
                  ? voiceState.liveTranscript
                  : voiceState.listening
                  ? 'Habla ahora para ver tus palabras aquí...'
                  : 'Pulsa "Activar Transcripción" para probar el reconocimiento.'}
              </div>
            </div>

            {/* Quick 3s Clip Test */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-[#161b22] border border-[#21262d]">
              <div className="text-[11px] text-[#8b949e] min-w-0">
                {clipBusy === 'recording' ? (
                  <span className="text-amber-300 font-semibold">
                    Grabando audio (3 segundos)... habla ahora.
                  </span>
                ) : clipBusy === 'transcribing' ? (
                  <span className="text-sky-300 font-semibold">
                    Transcribiendo clip en el servidor...
                  </span>
                ) : clipResult?.error ? (
                  <span className="text-red-300">{clipResult.error}</span>
                ) : clipResult ? (
                  <span className="text-emerald-300">
                    Clip transcrito: <strong>«{clipResult.text || '(sin voz clara)'}»</strong>
                  </span>
                ) : (
                  <span>
                    ¿Quieres verificar un clip directo de 3s? Graba y transcribe al instante.
                  </span>
                )}
              </div>
              <button
                type="button"
                disabled={clipBusy !== 'idle'}
                onClick={() => void handleRecordClipTest()}
                className="px-2.5 py-1 text-xs font-semibold rounded bg-[#0d1117] border border-[#30363d] hover:border-sky-400 text-sky-300 disabled:opacity-50 cursor-pointer shrink-0"
              >
                {clipBusy === 'recording'
                  ? 'Grabando...'
                  : clipBusy === 'transcribing'
                  ? 'Procesando...'
                  : 'Grabar Clip 3s'}
              </button>
            </div>

            {/* Finalized History */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#8b949e]">
                  Frases transcritas ({voiceState.transcriptHistory.length})
                </span>
                {voiceState.transcriptHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearHistory}
                    className="flex items-center gap-1 px-2 py-0.5 text-[10px] rounded bg-[#161b22] border border-[#30363d] hover:border-red-400 text-[#c9d1d9] cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Limpiar</span>
                  </button>
                )}
              </div>

              <div className="max-h-36 overflow-y-auto space-y-1 bg-[#161b22] border border-[#21262d] rounded-lg p-2">
                {voiceState.transcriptHistory.length === 0 ? (
                  <div className="text-[11px] text-[#6e7681] py-2 text-center">
                    Aún no hay frases finalizadas. Habla una frase y haz una breve pausa.
                  </div>
                ) : (
                  [...voiceState.transcriptHistory].reverse().map((item) => {
                    const timeStr = new Date(item.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    });
                    const confPct =
                      item.confidence > 0 ? `${Math.round(item.confidence * 100)}%` : null;
                    return (
                      <div
                        key={item.id}
                        className="flex items-start justify-between gap-2 px-2 py-1.5 rounded bg-[#0d1117] border border-[#21262d] text-xs"
                      >
                        <span className="text-[#e6edf3] break-words">«{item.text}»</span>
                        <span className="text-[10px] font-mono-num text-[#8b949e] shrink-0">
                          {confPct ? `${confPct} · ` : ''}
                          {timeStr}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="text-[11px] text-[#8b949e] leading-relaxed bg-[#161b22]/70 border border-[#21262d] rounded p-2.5">
              <strong>Nota útil:</strong> El modo <strong>Servidor en Vivo</strong> captura el audio
              del micrófono directamente sin depender de Web Speech del navegador, funcionando incluso
              dentro de iframes o navegadores que bloquean la API de voz integrada.
            </div>
          </div>
        </div>

        <div className="px-4 py-3 bg-[#101622] border-t border-[#30363d] flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-[#8b949e]">
            El medidor hardware se cierra automáticamente al salir para dejar el micro libre al juego.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-[#0d1117] rounded-lg cursor-pointer shrink-0"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
}

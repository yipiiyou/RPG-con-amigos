import {
  ChevronDown,
  ChevronUp,
  HeadphoneOff,
  Headphones,
  Mic,
  MicOff,
  Radio,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useState } from 'react';
import type { VoiceChatUiState } from '../game/voiceChatRtc.ts';

interface VoiceChatOverlayProps {
  voiceChat: VoiceChatUiState;
  onToggleMute: () => void;
  onToggleDeafen: () => void;
  onEnableMic: () => void;
  onChangePeerVolume: (playerId: string, volume: number) => void;
  compact?: boolean;
}

export function VoiceChatOverlay({
  voiceChat,
  onToggleMute,
  onToggleDeafen,
  onEnableMic,
  onChangePeerVolume,
  compact = false,
}: VoiceChatOverlayProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [expandedVolumeId, setExpandedVolumeId] = useState<string | null>(null);

  if (!voiceChat.active) return null;

  const stopEvents = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  return (
    <div
      onMouseDown={stopEvents}
      onTouchStart={stopEvents}
      onPointerDown={stopEvents}
      className={`fixed left-1.5 sm:left-2 z-[25] pointer-events-auto bg-[#0b111d]/92 border border-[#b98942]/60 rounded-lg shadow-xl text-[#e6edf3] select-none ${
        compact ? 'top-[54px] w-[190px]' : 'top-[58px] w-[224px]'
      }`}
    >
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-1 px-2 py-1 border-b border-[#21262d] bg-[#101622]/90 rounded-t-lg">
        <div className="flex items-center gap-1.5 min-w-0">
          <Radio className="w-3 h-3 text-emerald-400 shrink-0" />
          <span className="text-[10px] font-semibold text-amber-300 truncate">
            Voz ({voiceChat.peers.length})
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            className={`p-1 rounded border cursor-pointer transition-colors ${
              voiceChat.muted
                ? 'bg-red-950/85 border-red-500/80 text-red-300'
                : 'bg-[#161b22] border-[#30363d] hover:border-emerald-400 text-emerald-300'
            }`}
            title={voiceChat.muted ? 'Activar micrófono (Chat de voz)' : 'Silenciar micrófono (Chat de voz)'}
            aria-label="Silenciar chat de voz"
          >
            {voiceChat.muted ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
          </button>

          <button
            type="button"
            onClick={onToggleDeafen}
            className={`p-1 rounded border cursor-pointer transition-colors ${
              voiceChat.deafened
                ? 'bg-red-950/85 border-red-500/80 text-red-300'
                : 'bg-[#161b22] border-[#30363d] hover:border-sky-400 text-sky-300'
            }`}
            title={voiceChat.deafened ? 'Volver a escuchar sala' : 'Ensordecer sala de voz'}
            aria-label="Ensordecer chat de voz"
          >
            {voiceChat.deafened ? (
              <HeadphoneOff className="w-3 h-3" />
            ) : (
              <Headphones className="w-3 h-3" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="p-1 rounded bg-[#161b22] border border-[#30363d] text-[#8b949e] hover:text-[#e6edf3] cursor-pointer"
            title={collapsed ? 'Mostrar integrantes' : 'Minimizar lista de voz'}
            aria-label="Alternar lista de voz"
          >
            {collapsed ? (
              <ChevronDown className="w-3 h-3" />
            ) : (
              <ChevronUp className="w-3 h-3" />
            )}
          </button>
        </div>
      </div>

      {/* Peer List */}
      {!collapsed && (
        <div className="p-1.5 space-y-1 max-h-[170px] overflow-y-auto touch-pan-y">
          {!voiceChat.micReady && (
            <button
              type="button"
              onClick={onEnableMic}
              className="w-full px-2 py-1 text-[10px] font-semibold rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/70 text-amber-200 text-left truncate cursor-pointer"
              title={voiceChat.micError || 'Toca para activar tu micrófono en el chat de voz'}
            >
              {voiceChat.micError || 'Tocar para activar micrófono'}
            </button>
          )}

          {voiceChat.peers.map((peer) => {
            const initial = (peer.playerName || 'H').charAt(0).toUpperCase();
            const showVol = expandedVolumeId === peer.playerId && !peer.isSelf;
            const ringClass = peer.speaking
              ? 'ring-2 ring-emerald-400 border-emerald-300 shadow-[0_0_8px_rgba(52,211,153,0.9)] bg-emerald-950/75 text-emerald-200'
              : 'border-[#30363d] bg-[#161b22] text-[#c9d1d9]';

            return (
              <div
                key={peer.playerId}
                className="rounded px-1.5 py-1 bg-[#0d1117]/85 border border-[#21262d] space-y-1"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <div
                      className={`w-5 h-5 rounded-full border flex items-center justify-center text-[10px] font-bold shrink-0 transition-all ${ringClass}`}
                    >
                      {initial}
                    </div>
                    <span
                      className={`text-[10.5px] truncate ${
                        peer.speaking ? 'text-emerald-200 font-semibold' : 'text-[#e6edf3]'
                      }`}
                    >
                      {peer.playerName}
                      {peer.isSelf ? ' (Tú)' : ''}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!peer.isSelf && peer.connectionState !== 'connected' && (
                      <span className="text-[9px] text-amber-300/90">
                        {peer.connectionState === 'failed' || peer.connectionState === 'disconnected'
                          ? 'Recon.'
                          : '...'}
                      </span>
                    )}
                    {peer.muted && <MicOff className="w-2.5 h-2.5 text-red-400" />}
                    {peer.deafened && <HeadphoneOff className="w-2.5 h-2.5 text-red-400" />}
                    {!peer.isSelf && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedVolumeId((cur) =>
                            cur === peer.playerId ? null : peer.playerId
                          )
                        }
                        className={`p-0.5 rounded cursor-pointer ${
                          peer.volume <= 0.01
                            ? 'text-red-400'
                            : showVol
                            ? 'text-amber-300'
                            : 'text-[#8b949e] hover:text-[#e6edf3]'
                        }`}
                        title={`Volumen de ${peer.playerName}: ${Math.round(peer.volume * 100)}%`}
                        aria-label={`Volumen de ${peer.playerName}`}
                      >
                        {peer.volume <= 0.01 ? (
                          <VolumeX className="w-3 h-3" />
                        ) : (
                          <Volume2 className="w-3 h-3" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {showVol && (
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(peer.volume * 100)}
                      onChange={(e) =>
                        onChangePeerVolume(peer.playerId, Number(e.target.value) / 100)
                      }
                      className="flex-1 h-1 accent-emerald-400 cursor-pointer"
                      aria-label={`Control de volumen para ${peer.playerName}`}
                    />
                    <span className="font-mono-num text-[9px] text-emerald-300 w-7 text-right">
                      {Math.round(peer.volume * 100)}%
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

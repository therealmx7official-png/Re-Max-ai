import { AlertTriangle, Mic, MicOff, Square, VolumeX, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { VoiceLanguage } from '../types';

interface VoicePanelProps {
  open: boolean;
  language: VoiceLanguage;
  voiceAvailable: boolean;
  onChangeLanguage: (lang: VoiceLanguage) => void;
  onClose: () => void;
}

type VoiceStatus = 'idle' | 'connecting' | 'listening' | 'speaking' | 'error';

export function VoicePanel({
  open,
  language,
  voiceAvailable,
  onChangeLanguage,
  onClose,
}: VoicePanelProps) {
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [userTranscript, setUserTranscript] = useState('');
  const [assistantTranscript, setAssistantTranscript] = useState('');

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);

  const stopSession = useCallback(() => {
    dcRef.current?.close();
    dcRef.current = null;

    pcRef.current?.close();
    pcRef.current = null;

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.srcObject = null;
    }
    setStatus('idle');
    setMuted(false);
  }, []);

  useEffect(() => {
    if (!open) {
      stopSession();
      setErrorMsg(null);
      setUserTranscript('');
      setAssistantTranscript('');
    }
    return () => {
      stopSession();
    };
  }, [open, stopSession]);

  const handleInterrupt = () => {
    const dc = dcRef.current;
    if (dc && dc.readyState === 'open') {
      dc.send(JSON.stringify({ type: 'response.cancel' }));
      dc.send(JSON.stringify({ type: 'output_audio_buffer.clear' }));
      setStatus('listening');
    }
  };

  const handleToggleMute = () => {
    const track = streamRef.current?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = muted;
    setMuted(!muted);
  };

  const startSession = async () => {
    setErrorMsg(null);
    setUserTranscript('');
    setAssistantTranscript('');
    setStatus('connecting');

    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('error');
      setErrorMsg('Your browser does not support microphone capture.');
      return;
    }

    let mediaStream: MediaStream;
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setStatus('error');
      setErrorMsg(
        'Microphone permission was denied. Allow microphone access in your browser settings and try again.'
      );
      return;
    }
    streamRef.current = mediaStream;

    try {
      const tokenRes = await fetch('/api/voice/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language }),
      });

      const tokenJson = (await tokenRes.json().catch(() => ({}))) as {
        clientSecret?: string;
        webrtcUrl?: string;
        message?: string;
      };

      if (!tokenRes.ok || !tokenJson.clientSecret) {
        stopSession();
        setStatus('error');
        setErrorMsg(
          tokenJson.message ||
            'Could not initialize a secure voice session. Check server configuration.'
        );
        return;
      }

      const pc = new RTCPeerConnection();
      pcRef.current = pc;

      if (!audioRef.current) {
        audioRef.current = new Audio();
        audioRef.current.autoplay = true;
      }
      pc.ontrack = (e) => {
        if (audioRef.current) {
          audioRef.current.srcObject = e.streams[0];
        }
      };

      mediaStream.getTracks().forEach((track) => pc.addTrack(track, mediaStream));

      const dc = pc.createDataChannel('oai-events');
      dcRef.current = dc;
      dc.addEventListener('message', (ev) => {
        try {
          const event = JSON.parse(ev.data) as {
            type?: string;
            delta?: string;
            transcript?: string;
          };
          if (event.type === 'response.audio_transcript.delta' && event.delta) {
            setStatus('speaking');
            setAssistantTranscript((prev) => prev + event.delta);
          } else if (event.type === 'response.audio_transcript.done') {
            setStatus('listening');
          } else if (event.type === 'response.created') {
            setAssistantTranscript('');
          } else if (
            event.type === 'conversation.item.input_audio_transcription.completed' &&
            event.transcript
          ) {
            setUserTranscript(event.transcript);
          }
        } catch {
          // Ignore malformed event payloads
        }
      });

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const sdpUrl = tokenJson.webrtcUrl || 'https://api.openai.com/v1/realtime/calls';
      const sdpRes = await fetch(sdpUrl, {
        method: 'POST',
        body: offer.sdp,
        headers: {
          Authorization: `Bearer ${tokenJson.clientSecret}`,
          'Content-Type': 'application/sdp',
        },
      });

      if (!sdpRes.ok) {
        throw new Error('Could not connect live audio channel.');
      }

      const answerSdp = await sdpRes.text();
      await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });
      setStatus('listening');
    } catch (err) {
      stopSession();
      setStatus('error');
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Unable to start voice conversation right now.'
      );
    }
  };

  if (!open) return null;

  const isActive = status === 'connecting' || status === 'listening' || status === 'speaking';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="REMAXai Voice Conversation"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#27332B] bg-[#111513] p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F5F9F7]">
              Voice Conversation
            </h2>
            <p className="text-xs text-[#A1ACA4]">
              Live two-way audio with REMAXai
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close voice panel"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#A1ACA4] hover:bg-white/8 hover:text-[#F5F7F4] cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Language selector */}
        <div className="mt-5 flex items-center gap-2 rounded-xl border border-[#27332B] bg-[#0B0E0D] p-1">
          {([
            { id: 'en', label: 'English' },
            { id: 'bn', label: 'বাংলা (Bangla)' },
          ] as Array<{ id: VoiceLanguage; label: string }>).map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={isActive}
              onClick={() => onChangeLanguage(opt.id)}
              className={`flex-1 rounded-lg py-2 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                language === opt.id
                  ? 'bg-[#B7FF45] text-[#090B0A]'
                  : 'text-[#A1ACA4] hover:text-[#F5F7F4]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Visual state orb */}
        <div className="my-7 flex flex-col items-center gap-3">
          <div
            className={`flex h-24 w-24 items-center justify-center rounded-full border transition-all ${
              status === 'speaking'
                ? 'border-[#B7FF45] bg-[#B7FF45]/20 shadow-[0_0_40px_rgba(34,229,107,0.3)]'
                : status === 'listening'
                  ? 'border-[#B7FF45]/60 bg-[#B7FF45]/10'
                  : 'border-[#27332B] bg-[#161C19]'
            }`}
          >
            <Mic
              className={`h-9 w-9 ${
                isActive ? 'text-[#B7FF45]' : 'text-[#A1ACA4]'
              }`}
            />
          </div>
          <span className="text-sm font-medium text-[#E8EEEC]">
            {status === 'idle' && 'Ready to talk'}
            {status === 'connecting' && 'Connecting secure voice session…'}
            {status === 'listening' && (muted ? 'Microphone muted' : 'Listening…')}
            {status === 'speaking' && 'REMAXai is speaking…'}
            {status === 'error' && 'Voice unavailable'}
          </span>
        </div>

        {!voiceAvailable && status === 'idle' && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Live voice requires <span className="font-mono">OPENAI_API_KEY</span> to be configured in Settings &gt; Secrets on the server.
            </span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs leading-relaxed text-red-100"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {(userTranscript || assistantTranscript) && (
          <div className="mb-4 max-h-36 space-y-2 overflow-y-auto rounded-xl border border-[#27332B] bg-[#0B0E0D] p-3 text-xs">
            {userTranscript && (
              <p className="text-[#A1ACA4]">
                <span className="font-semibold text-[#E8EEEC]">You:</span> {userTranscript}
              </p>
            )}
            {assistantTranscript && (
              <p className="text-[#C7D4CD]">
                <span className="font-semibold text-[#C8FF6B]">REMAXai:</span> {assistantTranscript}
              </p>
            )}
          </div>
        )}

        {/* Controls */}
        <div className="flex items-center justify-center gap-2.5">
          {!isActive ? (
            <button
              type="button"
              onClick={() => void startSession()}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#B7FF45] px-5 text-sm font-semibold text-[#090B0A] transition-colors hover:bg-[#C8FF6B] cursor-pointer"
            >
              <Mic className="h-4 w-4" />
              <span>Start Voice Session</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleToggleMute}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#27332B] bg-[#1A211E] px-4 text-xs font-medium text-[#F5F7F4] hover:bg-[#232C28] cursor-pointer"
              >
                {muted ? <MicOff className="h-4 w-4 text-amber-300" /> : <Mic className="h-4 w-4" />}
                <span>{muted ? 'Unmute' : 'Mute'}</span>
              </button>
              <button
                type="button"
                onClick={handleInterrupt}
                disabled={status !== 'speaking'}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#27332B] bg-[#1A211E] px-4 text-xs font-medium text-[#F5F7F4] hover:bg-[#232C28] disabled:opacity-40 cursor-pointer"
              >
                <VolumeX className="h-4 w-4" />
                <span>Interrupt</span>
              </button>
              <button
                type="button"
                onClick={stopSession}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-red-500/20 border border-red-500/35 px-4 text-xs font-semibold text-red-100 hover:bg-red-500/30 cursor-pointer"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Stop</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

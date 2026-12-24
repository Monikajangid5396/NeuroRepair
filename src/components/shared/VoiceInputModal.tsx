import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, Square, Pause, Play, X, AlertCircle, Trash2, Info } from 'lucide-react';
import { Button } from '../ui/Primitives';
import { formatDuration } from '../../utils/chatHelpers';

interface VoiceInputModalProps {
  open: boolean;
  onClose: () => void;
  onUseRecording: (meta: { durationSec: number; file: File | null }) => void;
}

/**
 * Frontend microphone capture modal.
 * Clearly communicates that speech-to-text transcription requires a configured backend
 * transcription service (POST /api/v1/audio/transcribe) or browser speech support.
 */
export function VoiceInputModal({ open, onClose, onUseRecording }: VoiceInputModalProps) {
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const [state, setState] = useState<'idle' | 'recording' | 'paused' | 'stopped' | 'error'>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const stopTracks = useCallback(() => {
    clearTimer();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const cleanupRecording = useCallback(() => {
    stopTracks();
    mediaRecorderRef.current = null;
    chunksRef.current = [];
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setRecordedBlob(null);
    setElapsedSec(0);
    setErrorMessage('');
    setState('idle');
  }, [audioUrl, stopTracks]);

  useEffect(() => {
    if (!open) {
      cleanupRecording();
    }
    return () => {
      stopTracks();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const startTimer = () => {
    clearTimer();
    timerRef.current = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
  };

  const handleStart = async () => {
    setErrorMessage('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setState('error');
      setErrorMessage('Microphone access is not supported in this browser or preview environment.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      if (typeof MediaRecorder === 'undefined') {
        stopTracks();
        setState('error');
        setErrorMessage('Audio recording is not supported in this browser.');
        return;
      }

      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };
      recorder.onstop = () => {
        const mime = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mime });
        setRecordedBlob(blob);
        setAudioUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });
        stopTracks();
        setState('stopped');
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setElapsedSec(0);
      setState('recording');
      startTimer();
    } catch (err) {
      stopTracks();
      const name = (err as { name?: string })?.name ?? '';
      setState('error');
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setErrorMessage('Microphone permission was denied. Enable it in browser settings to record audio.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setErrorMessage('No microphone was detected on this device.');
      } else {
        setErrorMessage('Could not access the microphone. You can continue typing your message.');
      }
    }
  };

  const handlePauseToggle = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder) return;
    if (state === 'recording' && typeof recorder.pause === 'function') {
      recorder.pause();
      clearTimer();
      setState('paused');
    } else if (state === 'paused' && typeof recorder.resume === 'function') {
      recorder.resume();
      startTimer();
      setState('recording');
    }
  };

  const handleStop = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    } else {
      stopTracks();
      setState('stopped');
    }
  };

  const handleAttach = () => {
    let file: File | null = null;
    if (recordedBlob && recordedBlob.size > 0) {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const ext = recordedBlob.type.includes('mp4') ? 'm4a' : 'webm';
      file = new File([recordedBlob], `voice-note-${stamp}.${ext}`, { type: recordedBlob.type || 'audio/webm' });
    }
    onUseRecording({ durationSec: elapsedSec, file });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Voice input"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--nr-border-strong)] bg-[var(--nr-surface)] overflow-hidden shadow-2xl">
        <div className="px-4 py-3 border-b border-[var(--nr-border)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Mic className="w-4 h-4 text-[var(--nr-accent)]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[var(--nr-fg)]">Voice input</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close voice input"
            className="p-1.5 rounded-lg text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] hover:bg-[var(--nr-surface-hover)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 text-center space-y-4">
          {state === 'error' ? (
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-full bg-[var(--nr-warning-subtle)] text-[var(--nr-warning)] flex items-center justify-center mx-auto">
                <AlertCircle className="w-5 h-5" />
              </div>
              <p className="text-xs text-[var(--nr-fg-secondary)] leading-relaxed">{errorMessage}</p>
            </div>
          ) : (
            <div className="space-y-2">
              <div
                className={`w-14 h-14 rounded-full flex items-center justify-center mx-auto transition-colors ${
                  state === 'recording'
                    ? 'bg-red-500/15 text-[var(--nr-danger)]'
                    : 'bg-[var(--nr-bg-subtle)] text-[var(--nr-fg-muted)]'
                }`}
              >
                <Mic className="w-6 h-6" />
              </div>
              <div className="text-2xl font-semibold tabular-nums text-[var(--nr-fg)]" aria-live="polite">
                {formatDuration(elapsedSec)}
              </div>
              <p className="text-xs text-[var(--nr-fg-muted)]">
                {state === 'idle' && 'Click Start recording only when you are ready. Permission is requested on demand.'}
                {state === 'recording' && 'Recording audio locally...'}
                {state === 'paused' && 'Recording paused'}
                {state === 'stopped' && 'Recording ready — preview or attach to chat'}
              </p>
            </div>
          )}

          {state === 'stopped' && audioUrl && (
            <audio src={audioUrl} controls className="w-full h-10" aria-label="Recorded audio preview" />
          )}

          <div className="flex items-center justify-center gap-2 pt-1">
            {state === 'idle' || state === 'error' ? (
              <Button variant="primary" size="sm" onClick={() => void handleStart()}>
                <Mic className="w-3.5 h-3.5" />
                <span>Start recording</span>
              </Button>
            ) : state === 'recording' || state === 'paused' ? (
              <>
                <Button variant="secondary" size="sm" onClick={handlePauseToggle}>
                  {state === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  <span>{state === 'paused' ? 'Resume' : 'Pause'}</span>
                </Button>
                <Button variant="danger" size="sm" onClick={handleStop}>
                  <Square className="w-3.5 h-3.5" />
                  <span>Stop</span>
                </Button>
              </>
            ) : (
              <>
                <Button variant="secondary" size="sm" onClick={cleanupRecording}>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Discard</span>
                </Button>
                <Button variant="primary" size="sm" onClick={handleAttach}>
                  <span>Attach recording</span>
                </Button>
              </>
            )}
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-[var(--nr-border)] bg-[var(--nr-bg-subtle)] p-2.5 text-left text-[11px] text-[var(--nr-fg-muted)]">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--nr-accent)]" aria-hidden="true" />
            <span>
              Speech-to-text transcription is not connected in mock mode. Recordings stay in browser memory until the backend transcription endpoint is configured.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

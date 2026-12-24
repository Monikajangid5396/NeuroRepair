import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, X, Check, RotateCcw, Upload, AlertCircle, Lock } from 'lucide-react';
import { Button } from '../ui/Primitives';
import { useUiStore } from '../../stores/uiStore';
import { t } from '../../lib/i18n';

interface LiveCameraModalProps {
  open: boolean;
  onClose: () => void;
  onCapture: (file: File) => void;
}

export function LiveCameraModal({ open, onClose, onCapture }: LiveCameraModalProps) {
  const locale = useUiStore((s) => s.locale);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fallbackInputRef = useRef<HTMLInputElement>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [status, setStatus] = useState<'starting' | 'ready' | 'captured' | 'error'>('starting');
  const [errorDetail, setErrorDetail] = useState('');
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      stopStream();
      setStatus('starting');
      setErrorDetail('');

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setStatus('error');
        setErrorDetail(
          locale === 'hi'
            ? 'इस ब्राउज़र या प्रीव्यू विंडो में लाइव कैमरा API समर्थित नहीं है।'
            : 'Live camera access is not supported in this browser or preview window.',
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setStatus('ready');
      } catch (err) {
        const name = (err as { name?: string })?.name ?? '';
        setStatus('error');
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setErrorDetail(
            locale === 'hi'
              ? 'कैमरा अनुमति अस्वीकार कर दी गई है।'
              : 'Camera permission was denied.',
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setErrorDetail(
            locale === 'hi'
              ? 'इस डिवाइस पर कोई कैमरा नहीं मिला।'
              : 'No camera device was detected.',
          );
        } else {
          setErrorDetail(
            locale === 'hi'
              ? 'कैमरा शुरू नहीं किया जा सका। आप डिवाइस से फ़ोटो चुन सकते हैं।'
              : 'Could not start the camera. You can choose a photo from your device instead.',
          );
        }
      }
    },
    [locale, stopStream],
  );

  useEffect(() => {
    if (!open) {
      stopStream();
      if (capturedUrl) {
        URL.revokeObjectURL(capturedUrl);
        setCapturedUrl(null);
      }
      setCapturedBlob(null);
      return;
    }

    void startCamera(facingMode);
    return () => {
      stopStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, facingMode]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleCapture = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const w = video.videoWidth || 1280;
    const h = video.videoHeight || 720;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (facingMode === 'user') {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, w, h);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        if (capturedUrl) URL.revokeObjectURL(capturedUrl);
        const url = URL.createObjectURL(blob);
        setCapturedBlob(blob);
        setCapturedUrl(url);
        setStatus('captured');
        stopStream();
      },
      'image/jpeg',
      0.9,
    );
  };

  const handleRetake = () => {
    if (capturedUrl) {
      URL.revokeObjectURL(capturedUrl);
      setCapturedUrl(null);
    }
    setCapturedBlob(null);
    void startCamera(facingMode);
  };

  const handleUsePhoto = () => {
    if (!capturedBlob) return;
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const file = new File([capturedBlob], `live-photo-${stamp}.jpg`, { type: 'image/jpeg' });
    onCapture(file);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t(locale, 'camera.title')}
    >
      <div className="w-full max-w-lg rounded-2xl border border-[var(--nr-border-strong)] bg-[var(--nr-surface)] overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[var(--nr-border)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-[var(--nr-accent)]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[var(--nr-fg)]">{t(locale, 'camera.title')}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(locale, 'action.close')}
            className="p-1.5 rounded-lg text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] hover:bg-[var(--nr-surface-hover)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Camera viewport */}
        <div className="relative bg-black aspect-[4/3] w-full flex items-center justify-center overflow-hidden">
          <canvas ref={canvasRef} className="hidden" />

          {status === 'captured' && capturedUrl ? (
            <img src={capturedUrl} alt="Captured live photo preview" className="w-full h-full object-contain" />
          ) : status === 'error' ? (
            <div className="px-6 text-center space-y-3 max-w-sm">
              <div className="w-11 h-11 rounded-full bg-white/10 text-amber-300 flex items-center justify-center mx-auto">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-white">{t(locale, 'camera.unavailableTitle')}</p>
                <p className="text-xs text-zinc-300">{errorDetail || t(locale, 'camera.unavailableBody')}</p>
              </div>
              <input
                ref={fallbackInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const picked = e.target.files?.[0];
                  if (picked) {
                    const ext = picked.name.includes('.') ? picked.name.slice(picked.name.lastIndexOf('.')) : '.jpg';
                    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
                    const wrapped = new File([picked], `live-photo-${stamp}${ext}`, {
                      type: picked.type || 'image/jpeg',
                    });
                    onCapture(wrapped);
                    onClose();
                  }
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fallbackInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-white px-3.5 py-2 text-xs font-medium text-zinc-900 hover:bg-zinc-200 transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{t(locale, 'camera.deviceFallback')}</span>
              </button>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
              />
              {status === 'starting' && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-xs text-zinc-200">
                  {locale === 'hi' ? 'कैमरा शुरू हो रहा है...' : 'Starting camera...'}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer controls */}
        <div className="p-4 space-y-3 bg-[var(--nr-surface)]">
          <div className="flex items-center justify-between gap-2">
            {status === 'captured' ? (
              <>
                <Button variant="secondary" size="sm" onClick={handleRetake}>
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t(locale, 'camera.retake')}</span>
                </Button>
                <Button variant="primary" size="sm" onClick={handleUsePhoto}>
                  <Check className="w-3.5 h-3.5" />
                  <span>{t(locale, 'camera.usePhoto')}</span>
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
                  disabled={status !== 'ready'}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{t(locale, 'camera.switch')}</span>
                </Button>

                {status === 'ready' ? (
                  <Button variant="primary" size="sm" onClick={handleCapture}>
                    <Camera className="w-3.5 h-3.5" />
                    <span>{t(locale, 'camera.capture')}</span>
                  </Button>
                ) : (
                  <Button variant="ghost" size="sm" onClick={onClose}>
                    {t(locale, 'action.cancel')}
                  </Button>
                )}
              </>
            )}
          </div>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[var(--nr-fg-muted)]">
            <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>{t(locale, 'camera.privacyNote')}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

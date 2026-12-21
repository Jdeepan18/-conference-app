import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera } from 'lucide-react';

type Detector = { detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

export interface QrScannerProps {
  title?: string;
  hint?: string;
  manualPlaceholder?: string;
  onResult: (raw: string) => void;
  onClose: () => void;
  footer?: React.ReactNode;
}

/** Camera QR scanner. Uses BarcodeDetector where present and falls back to jsQR (Safari, Firefox, iOS). */
export const QrScanner: React.FC<QrScannerProps> = ({
  title = 'Scan QR Code',
  hint = 'Hold the QR code inside the frame.',
  manualPlaceholder = 'Type pass ID (e.g. PH26-0214)',
  onResult,
  onClose,
  footer,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const doneRef = useRef(false);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [manual, setManual] = useState('');

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: number | null = null;
    let cancelled = false;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const finish = (raw: string) => {
      if (doneRef.current || !raw) return;
      doneRef.current = true;
      onResultRef.current(raw);
    };

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Camera is not available here (it needs HTTPS and a supported browser). Enter the pass ID below.');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play().catch(() => {});
        setReady(true);

        const Native = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
        const detector = Native ? new Native({ formats: ['qr_code'] }) : null;

        timer = window.setInterval(async () => {
          if (doneRef.current || video.readyState < 2 || !video.videoWidth) return;
          try {
            if (detector) {
              const codes = await detector.detect(video);
              if (codes.length && codes[0].rawValue) {
                finish(codes[0].rawValue);
                return;
              }
            }
            if (!ctx) return;
            const scale = Math.min(1, 640 / video.videoWidth);
            canvas.width = Math.round(video.videoWidth * scale);
            canvas.height = Math.round(video.videoHeight * scale);
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' });
            if (code?.data) finish(code.data);
          } catch {
            // Ignore single-frame decode errors
          }
        }, 220);
      } catch {
        setError('Camera permission was denied or no camera was found. Allow camera access, or enter the pass ID below.');
      }
    };

    void start();
    return () => {
      cancelled = true;
      if (timer !== null) window.clearInterval(timer);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()} style={{ gap: 14 }} role="dialog" aria-label={title}>
        <div className="ds-sheet-grabber" />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 18 }}>{title}</h3>
          <button
            type="button"
            className="tactile-btn btn-outline"
            style={{ minHeight: 36, padding: '0 12px', fontSize: 12, borderRadius: 999 }}
            onClick={onClose}
          >
            Close
          </button>
        </div>

        {error ? (
          <div style={{ padding: 16, borderRadius: 16, background: 'var(--color-warning-tint)', color: 'var(--color-warning)', fontSize: 13, lineHeight: 1.45 }}>
            {error}
          </div>
        ) : (
          <div className="qr-viewfinder">
            <video ref={videoRef} playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            {!ready && (
              <div className="qr-loading">
                <Camera size={22} /> Starting camera…
              </div>
            )}
            <div className="qr-frame" aria-hidden="true">
              <span className="qr-corner tl" />
              <span className="qr-corner tr" />
              <span className="qr-corner bl" />
              <span className="qr-corner br" />
              {ready && <span className="qr-scanline" />}
            </div>
          </div>
        )}

        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', textAlign: 'center' }}>{hint}</div>

        <form
          style={{ display: 'flex', gap: 8 }}
          onSubmit={(e) => {
            e.preventDefault();
            if (manual.trim()) {
              doneRef.current = true;
              onResultRef.current(manual.trim());
            }
          }}
        >
          <input
            type="text"
            className="ds-input"
            style={{ height: 44, flex: 1, fontSize: 14 }}
            placeholder={manualPlaceholder}
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            aria-label="Enter code manually"
          />
          <button type="submit" className="tactile-btn btn-primary" style={{ minHeight: 44, borderRadius: 999 }}>
            Go
          </button>
        </form>
        {footer}
      </div>
    </div>
  );
};

import { useState, useRef, useCallback, useEffect } from 'react';
import { Camera, Upload, FileText, X, RotateCcw, CheckCircle, AlertCircle, ArrowRight, ArrowLeft, Zap, Crop, ShieldAlert } from 'lucide-react';
import { useApp } from '../../store/context';
import { runOCR, parseReceiptText, convertToLineItems } from '../../utils/ocr';
import { isHeicFile, convertHeicToJpeg } from '../../utils/heic';
import ImageCropper from '../ImageCropper';
import { v4 as uuidv4 } from 'uuid';

type ScanMode = 'choice' | 'camera' | 'crop' | 'processing' | 'done' | 'error';
type PermState = 'unknown' | 'checking' | 'granted' | 'prompt' | 'denied';

export default function ScanStep() {
  const { bill, setBill, setStep, setOcrProgress, setProcessing } = useApp();
  const [mode, setMode] = useState<ScanMode>('choice');
  const [preview, setPreview] = useState<string | null>(null);
  const [rawImageSrc, setRawImageSrc] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [convertingHeic, setConvertingHeic] = useState(false);
  const [camPerm, setCamPerm] = useState<PermState>('unknown');

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  // Probe permission state on mount
  useEffect(() => {
    if (!navigator.permissions) return;
    navigator.permissions
      .query({ name: 'camera' as PermissionName })
      .then(result => {
        setCamPerm(result.state as PermState);
        result.onchange = () => setCamPerm(result.state as PermState);
      })
      .catch(() => {});
  }, []);

  /**
   * KEY FIX: attach stream → video AFTER mode='camera' causes the <video> to
   * mount. We watch `mode` and `videoRef` together: once mode is 'camera' and
   * the video element exists, assign srcObject and call play().
   * Previously this happened before setMode(), so videoRef.current was null.
   */
  useEffect(() => {
    if (mode !== 'camera') return;
    const video = videoRef.current;
    if (!video || !streamRef.current) return;

    video.srcObject = streamRef.current;
    video.play().catch(() => {
      // play() can throw if the element is removed; ignore
    });
  }, [mode]); // re-runs whenever mode flips to 'camera'

  // ─── Camera ────────────────────────────────────────────────────────────

  const startCamera = async () => {
    if (camPerm === 'denied') {
      setErrorMsg(
        'Camera permission was denied. Open your browser site settings for this page, allow camera access, then reload and try again.',
      );
      setMode('error');
      return;
    }

    setCamPerm('checking');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      streamRef.current = stream;
      setCamPerm('granted');
      // Set mode AFTER storing the stream — the useEffect above will attach it
      // to the video element once React has rendered the camera view.
      setMode('camera');
    } catch (err) {
      const name = (err as DOMException).name;
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCamPerm('denied');
        setErrorMsg(
          "Camera access was denied. Open your browser's site settings for this page, allow camera access, then try again.",
        );
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setErrorMsg('No camera found on this device. Please upload a photo instead.');
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setErrorMsg('Camera is already in use by another app. Close it and try again.');
      } else {
        setErrorMsg('Could not start camera. Please upload a photo instead.');
      }
      setMode('error');
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    canvas.getContext('2d')!.drawImage(videoRef.current, 0, 0);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.97);
    stopCamera();
    openCrop(dataUrl);
  };

  // ─── File upload ──────────────────────────────────────────────────────

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (file.type === 'application/pdf') {
      setPreview(URL.createObjectURL(file));
      processFile(file);
      return;
    }

    if (isHeicFile(file)) {
      setConvertingHeic(true);
      setMode('processing');
      setStatusText('Converting HEIC photo…');
      setProgress(8);
      try {
        const jpegBlob = await convertHeicToJpeg(file);
        const dataUrl = await blobToDataUrl(jpegBlob);
        setConvertingHeic(false);
        openCrop(dataUrl);
      } catch {
        setConvertingHeic(false);
        setErrorMsg('Could not convert HEIC photo. Try exporting it as JPEG from your Photos app first.');
        setMode('error');
      }
      return;
    }

    const dataUrl = await fileToDataUrl(file);
    openCrop(dataUrl);
  };

  // ─── Crop ─────────────────────────────────────────────────────────────

  const openCrop = (dataUrl: string) => {
    setRawImageSrc(dataUrl);
    setMode('crop');
  };

  const handleCropConfirm = (croppedDataUrl: string) => {
    setRawImageSrc(null);
    setPreview(croppedDataUrl);
    processImage(croppedDataUrl);
  };

  const handleCropCancel = () => {
    setRawImageSrc(null);
    setMode('choice');
  };

  // ─── OCR processing ───────────────────────────────────────────────────

  const processImage = async (source: string) => {
    setMode('processing');
    setProcessing(true);
    setProgress(5);
    setStatusText('Enhancing image quality…');

    try {
      let enhanced = source;
      try { enhanced = await preprocessDataUrl(source); } catch { /* fall back */ }

      setProgress(15);
      setStatusText('Starting OCR engine…');

      const text = await runOCR(enhanced, (p, s) => {
        const mapped = 15 + Math.round(p * 0.8);
        setProgress(mapped);
        setStatusText(s || '');
        setOcrProgress(mapped, s);
      });

      setProgress(96);
      setStatusText('Parsing receipt items…');
      await delay(250);

      const parsed = parseReceiptText(text);
      const items = convertToLineItems(parsed);

      setBill(b => ({
        ...b,
        items: items.length > 0 ? items : b.items,
        id: b.id || uuidv4(),
      }));

      setProgress(100);
      setStatusText(
        items.length > 0
          ? `Found ${items.length} item${items.length !== 1 ? 's' : ''}!`
          : 'No items detected — you can add them manually.',
      );
      setMode('done');
    } catch {
      setErrorMsg('Failed to read the receipt. You can add items manually.');
      setMode('error');
    } finally {
      setProcessing(false);
    }
  };

  const processFile = async (file: File) => {
    setMode('processing');
    setProcessing(true);
    setProgress(10);
    setStatusText('Starting OCR engine…');
    try {
      const text = await runOCR(file, (p, s) => { setProgress(p); setStatusText(s || ''); });
      const items = convertToLineItems(parseReceiptText(text));
      setBill(b => ({ ...b, items: items.length > 0 ? items : b.items }));
      setProgress(100);
      setMode('done');
    } catch {
      setMode('error');
      setErrorMsg('Could not read this file. Please try an image.');
    } finally {
      setProcessing(false);
    }
  };

  // ─── Reset ────────────────────────────────────────────────────────────

  const reset = () => {
    stopCamera();
    setMode('choice');
    setPreview(null);
    setRawImageSrc(null);
    setProgress(0);
    setStatusText('');
    setErrorMsg('');
    setConvertingHeic(false);
  };

  const skipScan = () => {
    setBill(b => ({
      ...b,
      items: b.items.length > 0 ? b.items : [{ id: uuidv4(), name: 'Item 1', price: 0, quantity: 1, assignedTo: [] }],
    }));
    setStep('items');
  };

  // ─── Render ───────────────────────────────────────────────────────────

  if (mode === 'crop' && rawImageSrc) {
    return <ImageCropper imageSrc={rawImageSrc} onConfirm={handleCropConfirm} onCancel={handleCropCancel} />;
  }

  return (
    <div className="animate-slide-up space-y-5">
      <div>
        <h2 className="section-title">Scan the receipt</h2>
        <p className="section-desc">
          Take a photo or upload an image — including HEIC from iPhone. We'll let you crop it before scanning.
        </p>
      </div>

      {/* ── Choice ───────────────────────────────────────────────────── */}
      {mode === 'choice' && (
        <div className="space-y-3">
          <button
            onClick={startCamera}
            className="card w-full flex items-center gap-4 hover:border-indigo-400 transition-all duration-200 text-left group"
          >
            <div className="w-12 h-12 rounded-xl bg-indigo-500/10 flex items-center justify-center flex-shrink-0 group-hover:bg-indigo-500/20 transition-colors">
              <Camera size={22} className="text-indigo-400" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm" style={{ color: 'var(--text)' }}>Open Camera</div>
              <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {camPerm === 'denied'
                  ? 'Permission denied — tap to see how to fix'
                  : camPerm === 'prompt'
                  ? 'Tap to allow camera access'
                  : 'Take a photo — crop before scanning'}
              </div>
            </div>
            {camPerm === 'denied' ? (
              <ShieldAlert size={16} className="text-amber-400 flex-shrink-0" />
            ) : (
              <ArrowRight size={16} className="ml-auto text-[var(--text-muted)] group-hover:text-indigo-400 transition-colors flex-shrink-0" />
            )}
          </button>

          {camPerm === 'denied' && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-500/10 animate-fade-in">
              <ShieldAlert size={15} className="text-amber-400 flex-shrink-0 mt-0.5" />
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Camera permission is blocked. In your browser, go to{' '}
                <strong style={{ color: 'var(--text)' }}>Site Settings → Camera</strong> and set it to{' '}
                <strong style={{ color: 'var(--text)' }}>Allow</strong>, then reload this page.
              </p>
            </div>
          )}

          <button
            onClick={() => fileInputRef.current?.click()}
            className="card w-full flex items-center gap-4 hover:border-indigo-400 transition-all duration-200 text-left group"
          >
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center flex-shrink-0 group-hover:bg-emerald-500/20 transition-colors">
              <Upload size={22} className="text-emerald-400" />
            </div>
            <div>
              <div className="font-semibold text-sm" style={{ color: 'var(--text)' }}>Upload File</div>
              <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>JPG · PNG · HEIC · PDF</div>
            </div>
            <ArrowRight size={16} className="ml-auto text-[var(--text-muted)] group-hover:text-emerald-400 transition-colors" />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.heic,.heif,.pdf"
            className="hidden"
            onChange={handleFileUpload}
          />

          <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ backgroundColor: 'var(--surface-2)' }}>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-400 uppercase tracking-wider">HEIC</span>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>iPhone HEIC photos supported — converted automatically</span>
          </div>

          <div className="flex items-center gap-3 my-2">
            <div className="flex-1 h-px" style={{ backgroundColor: 'var(--border)' }} />
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>or</span>
            <div className="flex-1 h-px" style={{ backgroundColor: 'var(--border)' }} />
          </div>

          <button onClick={skipScan} className="btn-secondary w-full flex items-center justify-center gap-2 text-sm">
            <FileText size={15} />
            Skip — Enter items manually
          </button>
        </div>
      )}

      {/* ── Camera — fullscreen overlay ──────────────────────────── */}
      {mode === 'camera' && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col">
          {/* Live feed — covers the full screen */}
          <video
            ref={videoRef}
            className="absolute inset-0 w-full h-full object-cover"
            playsInline
            muted
            autoPlay
          />

          {/* Corner frame guides */}
          <div className="absolute inset-0 pointer-events-none">
            {/* top-left */}
            <div className="absolute top-16 left-6 w-8 h-8 border-t-2 border-l-2 border-white/70 rounded-tl-md" />
            {/* top-right */}
            <div className="absolute top-16 right-6 w-8 h-8 border-t-2 border-r-2 border-white/70 rounded-tr-md" />
            {/* bottom-left — above toolbar */}
            <div className="absolute bottom-28 left-6 w-8 h-8 border-b-2 border-l-2 border-white/70 rounded-bl-md" />
            {/* bottom-right */}
            <div className="absolute bottom-28 right-6 w-8 h-8 border-b-2 border-r-2 border-white/70 rounded-br-md" />
          </div>

          {/* Top bar — close button */}
          <div className="relative z-10 flex items-center justify-between px-5 pt-12 pb-3">
            <button
              onClick={reset}
              className="w-10 h-10 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center text-white active:scale-95 transition-transform"
            >
              <X size={20} />
            </button>
            <span className="text-white/70 text-sm font-medium">Point at receipt</span>
            <div className="w-10" /> {/* spacer */}
          </div>

          {/* Bottom bar — hint + shutter */}
          <div className="relative z-10 mt-auto pb-10 pt-4 flex flex-col items-center gap-4">
            <div className="flex items-center gap-2 text-white/60 text-xs">
              <Crop size={12} className="text-indigo-400" />
              You'll crop the photo after capturing
            </div>
            <button
              onClick={capturePhoto}
              className="w-20 h-20 rounded-full bg-white/20 backdrop-blur-sm border-4 border-white flex items-center justify-center active:scale-95 transition-transform shadow-2xl"
            >
              <div className="w-14 h-14 rounded-full bg-white" />
            </button>
          </div>
        </div>
      )}

      {/* ── Processing ───────────────────────────────────────────────── */}
      {mode === 'processing' && (
        <div className="card space-y-5">
          {preview && !convertingHeic && (
            <img src={preview} alt="Receipt" className="w-full max-h-48 object-contain rounded-xl" style={{ backgroundColor: 'var(--surface-2)' }} />
          )}
          {convertingHeic && (
            <div className="flex items-center justify-center h-32 rounded-xl" style={{ backgroundColor: 'var(--surface-2)' }}>
              <div className="text-center space-y-2">
                <div className="text-2xl">📷</div>
                <div className="text-xs font-medium text-indigo-400">Converting HEIC…</div>
              </div>
            </div>
          )}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span style={{ color: 'var(--text-muted)' }}>{statusText || 'Processing…'}</span>
              <span className="font-mono font-medium text-indigo-400">{progress}%</span>
            </div>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${progress}%` }} />
            </div>
            <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
              <Zap size={12} className="text-indigo-400 animate-pulse" />
              Running on your device — no data leaves your browser
            </div>
          </div>
        </div>
      )}

      {/* ── Done ─────────────────────────────────────────────────────── */}
      {mode === 'done' && (
        <div className="card space-y-4">
          {preview && (
            <img src={preview} alt="Receipt" className="w-full max-h-44 object-contain rounded-xl" style={{ backgroundColor: 'var(--surface-2)' }} />
          )}
          <div className="flex items-start gap-3 p-3 rounded-xl bg-emerald-500/10">
            <CheckCircle size={18} className="text-emerald-400 flex-shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-emerald-400">Receipt scanned!</div>
              <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {bill.items.length > 0
                  ? `Found ${bill.items.length} item${bill.items.length > 1 ? 's' : ''}. Review and edit in the next step.`
                  : 'No items detected automatically. You can add them manually.'}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={reset} className="btn-secondary flex items-center gap-2 text-sm">
              <RotateCcw size={14} />
              Rescan
            </button>
            <button onClick={() => setStep('items')} className="btn-primary flex-1 flex items-center justify-center gap-2">
              Review Items
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* ── Error ────────────────────────────────────────────────────── */}
      {mode === 'error' && (
        <div className="card space-y-4">
          <div className="flex items-start gap-3 p-3 rounded-xl bg-red-500/10">
            <AlertCircle size={18} className="text-red-400 flex-shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-red-400">
                {camPerm === 'denied' ? 'Camera permission denied' : 'Something went wrong'}
              </div>
              <div className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-muted)' }}>{errorMsg}</div>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={reset} className="btn-secondary flex items-center gap-2 text-sm">
              <RotateCcw size={14} />
              Back
            </button>
            <button onClick={() => setStep('items')} className="btn-primary flex-1 flex items-center justify-center gap-2">
              Add Manually
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {mode === 'choice' && (
        <button onClick={() => setStep('payers')} className="btn-ghost flex items-center gap-2 text-sm mx-auto">
          <ArrowLeft size={14} />
          Back to participants
        </button>
      )}
    </div>
  );
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = rej;
    r.readAsDataURL(blob);
  });
}

async function preprocessDataUrl(dataUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.max(1, Math.min(3, 2000 / Math.max(img.width, img.height)));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const d = ctx.getImageData(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < d.data.length; i += 4) {
        const gray = 0.299 * d.data[i] + 0.587 * d.data[i + 1] + 0.114 * d.data[i + 2];
        const c = Math.min(255, Math.max(0, (gray - 128) * 1.5 + 128));
        const v = c > 140 ? 255 : c < 90 ? 0 : c;
        d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
      }
      ctx.putImageData(d, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}

const delay = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

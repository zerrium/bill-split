import { useState, useRef, useCallback, useEffect } from 'react';
import { Camera, Upload, FileText, X, RotateCcw, CheckCircle, AlertCircle, ArrowRight, ArrowLeft, Zap } from 'lucide-react';
import { useApp } from '../../store/context';
import { runOCR, parseReceiptText, convertToLineItems, preprocessImage } from '../../utils/ocr';
import { v4 as uuidv4 } from 'uuid';

type ScanMode = 'choice' | 'camera' | 'processing' | 'done' | 'error';

export default function ScanStep() {
  const { bill, setBill, setStep, setOcrProgress, isProcessing, setProcessing } = useApp();
  const [mode, setMode] = useState<ScanMode>('choice');
  const [preview, setPreview] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [isCameraOn, setIsCameraOn] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setIsCameraOn(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setMode('camera');
      setIsCameraOn(true);
    } catch {
      setErrorMsg('Camera access denied or unavailable. Please upload a photo instead.');
      setMode('error');
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(videoRef.current, 0, 0);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
    setPreview(dataUrl);
    stopCamera();
    processImage(dataUrl);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type === 'application/pdf') {
      // For PDF, skip OCR preprocessing and use directly
      const url = URL.createObjectURL(file);
      setPreview(url);
      processFile(file);
      return;
    }

    // For images
    setPreview(URL.createObjectURL(file));
    setMode('processing');
    setStatusText('Enhancing image quality…');
    setProgress(5);

    try {
      const enhanced = await preprocessImage(file);
      processImage(enhanced);
    } catch {
      processFile(file);
    }
  };

  const processImage = async (source: string) => {
    setMode('processing');
    setProcessing(true);
    setProgress(10);
    setStatusText('Starting OCR engine…');

    try {
      const text = await runOCR(source, (p, s) => {
        setProgress(p);
        setStatusText(s || '');
        setOcrProgress(p, s);
      });

      setProgress(95);
      setStatusText('Parsing receipt items…');
      await new Promise(r => setTimeout(r, 300));

      const parsed = parseReceiptText(text);
      const items = convertToLineItems(parsed);

      setBill(b => ({
        ...b,
        items: items.length > 0 ? items : b.items,
        id: b.id || uuidv4(),
      }));

      setProgress(100);
      setStatusText(items.length > 0 ? `Found ${items.length} items!` : 'No items detected — add manually.');
      setMode('done');
    } catch (e) {
      setErrorMsg('Failed to read the receipt. You can add items manually.');
      setMode('error');
    } finally {
      setProcessing(false);
    }
  };

  const processFile = async (file: File) => {
    setMode('processing');
    setProcessing(true);

    try {
      const text = await runOCR(file, (p, s) => {
        setProgress(p);
        setStatusText(s || '');
      });
      const parsed = parseReceiptText(text);
      const items = convertToLineItems(parsed);
      setBill(b => ({ ...b, items: items.length > 0 ? items : b.items }));
      setMode('done');
    } catch {
      setMode('error');
      setErrorMsg('Could not read this file. Please try an image.');
    } finally {
      setProcessing(false);
    }
  };

  const reset = () => {
    setMode('choice');
    setPreview(null);
    setProgress(0);
    setStatusText('');
    setErrorMsg('');
    stopCamera();
  };

  const skipScan = () => {
    setBill(b => ({ ...b, items: b.items.length > 0 ? b.items : [{ id: uuidv4(), name: 'Item 1', price: 0, quantity: 1, assignedTo: [] }] }));
    setStep('items');
  };

  return (
    <div className="animate-slide-up space-y-5">
      <div>
        <h2 className="section-title">Scan the receipt</h2>
        <p className="section-desc">Take a photo or upload an image of the receipt. We'll extract the items automatically.</p>
      </div>

      {/* Choice screen */}
      {mode === 'choice' && (
        <div className="space-y-3">
          <button
            onClick={startCamera}
            className="card w-full flex items-center gap-4 hover:border-indigo-400 transition-all duration-200 text-left group"
          >
            <div className="w-12 h-12 rounded-xl bg-indigo-500/10 flex items-center justify-center flex-shrink-0 group-hover:bg-indigo-500/20 transition-colors">
              <Camera size={22} className="text-indigo-400" />
            </div>
            <div>
              <div className="font-semibold text-sm" style={{ color: 'var(--text)' }}>Open Camera</div>
              <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>Take a photo of your receipt</div>
            </div>
            <ArrowRight size={16} className="ml-auto text-[var(--text-muted)] group-hover:text-indigo-400 transition-colors" />
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="card w-full flex items-center gap-4 hover:border-indigo-400 transition-all duration-200 text-left group"
          >
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center flex-shrink-0 group-hover:bg-emerald-500/20 transition-colors">
              <Upload size={22} className="text-emerald-400" />
            </div>
            <div>
              <div className="font-semibold text-sm" style={{ color: 'var(--text)' }}>Upload File</div>
              <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>Image (JPG, PNG) or PDF</div>
            </div>
            <ArrowRight size={16} className="ml-auto text-[var(--text-muted)] group-hover:text-emerald-400 transition-colors" />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf"
            className="hidden"
            onChange={handleFileUpload}
          />

          <div className="flex items-center gap-3 my-4">
            <div className="flex-1 h-px" style={{ backgroundColor: 'var(--border)' }} />
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>or</span>
            <div className="flex-1 h-px" style={{ backgroundColor: 'var(--border)' }} />
          </div>

          <button
            onClick={skipScan}
            className="btn-secondary w-full flex items-center justify-center gap-2 text-sm"
          >
            <FileText size={15} />
            Skip — Enter items manually
          </button>
        </div>
      )}

      {/* Camera view */}
      {mode === 'camera' && (
        <div className="space-y-4">
          <div className="camera-container relative bg-black" style={{ aspectRatio: '4/3' }}>
            <video ref={videoRef} className="w-full h-full object-cover rounded-2xl" playsInline muted />
            <div className="camera-overlay">
              {/* Corner markers */}
              <div className="camera-corner top-3 left-3 border-t-2 border-l-2 rounded-tl-md" />
              <div className="camera-corner top-3 right-3 border-t-2 border-r-2 rounded-tr-md" />
              <div className="camera-corner bottom-3 left-3 border-b-2 border-l-2 rounded-bl-md" />
              <div className="camera-corner bottom-3 right-3 border-b-2 border-r-2 rounded-br-md" />
            </div>
            <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-4">
              <button onClick={reset} className="w-12 h-12 rounded-full bg-black/50 flex items-center justify-center text-white backdrop-blur-sm">
                <X size={18} />
              </button>
              <button
                onClick={capturePhoto}
                className="w-16 h-16 rounded-full bg-white flex items-center justify-center shadow-lg border-4 border-white/30 active:scale-95 transition-transform"
              >
                <div className="w-12 h-12 rounded-full bg-indigo-500" />
              </button>
            </div>
          </div>
          <p className="text-center text-xs" style={{ color: 'var(--text-muted)' }}>
            Position the receipt within the frame and tap capture
          </p>
        </div>
      )}

      {/* Processing */}
      {mode === 'processing' && (
        <div className="card space-y-5">
          {preview && (
            <img src={preview} alt="Receipt" className="w-full max-h-48 object-contain rounded-xl" style={{ backgroundColor: 'var(--surface-2)' }} />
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
              Running OCR on your device — fully private, no data leaves your browser
            </div>
          </div>
        </div>
      )}

      {/* Done */}
      {mode === 'done' && (
        <div className="card space-y-4">
          {preview && (
            <img src={preview} alt="Receipt" className="w-full max-h-40 object-contain rounded-xl" style={{ backgroundColor: 'var(--surface-2)' }} />
          )}
          <div className="flex items-start gap-3 p-3 rounded-xl bg-emerald-500/10">
            <CheckCircle size={18} className="text-emerald-400 flex-shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-emerald-400">Receipt scanned!</div>
              <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {bill.items.length > 0
                  ? `Found ${bill.items.length} item${bill.items.length > 1 ? 's' : ''}. Review and edit them in the next step.`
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

      {/* Error */}
      {mode === 'error' && (
        <div className="card space-y-4">
          <div className="flex items-start gap-3 p-3 rounded-xl bg-red-500/10">
            <AlertCircle size={18} className="text-red-400 flex-shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-red-400">Scan failed</div>
              <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{errorMsg}</div>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={reset} className="btn-secondary flex items-center gap-2 text-sm">
              <RotateCcw size={14} />
              Try again
            </button>
            <button onClick={() => setStep('items')} className="btn-primary flex-1 flex items-center justify-center gap-2">
              Add Manually
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Back button */}
      {mode === 'choice' && (
        <button onClick={() => setStep('payers')} className="btn-ghost flex items-center gap-2 text-sm mx-auto">
          <ArrowLeft size={14} />
          Back to participants
        </button>
      )}
    </div>
  );
}

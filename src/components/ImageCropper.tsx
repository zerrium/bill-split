import { useEffect, useRef, useState, useCallback } from 'react';
import { Crop, RotateCw, Check, X } from 'lucide-react';

interface CropRect { x: number; y: number; w: number; h: number }
type Handle = 'tl' | 'tr' | 'bl' | 'br' | 't' | 'b' | 'l' | 'r' | 'move' | null;

interface Props {
  imageSrc: string;
  onConfirm: (croppedDataUrl: string) => void;
  onCancel: () => void;
}

const MIN_SIZE = 40;
const HANDLE_RADIUS = 10;

export default function ImageCropper({ imageSrc, onConfirm, onCancel }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  /**
   * LOGICAL dimensions: the coordinate space for all drawing and crop rects.
   * The canvas element's CSS size is set to exactly these values so that
   * getBoundingClientRect() === logical size, giving a 1:1 pointer mapping.
   * We scale up to devicePixelRatio only for the physical canvas buffer.
   */
  const [logicalW, setLogicalW] = useState(0);
  const [logicalH, setLogicalH] = useState(0);

  /** logical display px / original image px — used for crop→original mapping */
  const displayScaleRef = useRef(1);

  const [crop, setCrop] = useState<CropRect>({ x: 0, y: 0, w: 0, h: 0 });
  const cropRef = useRef<CropRect>({ x: 0, y: 0, w: 0, h: 0 });

  const [rotation, setRotation] = useState(0);
  const [dragging, setDragging] = useState<Handle>(null);
  const dragStart = useRef<{ mx: number; my: number; crop: CropRect }>({
    mx: 0, my: 0, crop: { x: 0, y: 0, w: 0, h: 0 },
  });

  // ── Load & init ────────────────────────────────────────────────────────
  useEffect(() => {
    const img = new Image();
    img.onload = () => { imgRef.current = img; initLayout(img, 0); };
    img.src = imageSrc;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageSrc]);

  const initLayout = useCallback((img: HTMLImageElement, rot: number) => {
    const container = containerRef.current;
    if (!container) return;

    // Available space
    const maxW = container.clientWidth;
    const maxH = Math.min(window.innerHeight * 0.58, 540);

    // Effective natural size after rotation
    const natW = rot % 180 !== 0 ? img.naturalHeight : img.naturalWidth;
    const natH = rot % 180 !== 0 ? img.naturalWidth  : img.naturalHeight;

    // Fit inside maxW × maxH, never upscale
    const scale = Math.min(maxW / natW, maxH / natH, 1);
    const lw = Math.round(natW * scale);
    const lh = Math.round(natH * scale);

    displayScaleRef.current = scale;
    setLogicalW(lw);
    setLogicalH(lh);

    // Default crop: 92% of canvas with a small inset
    const inset = Math.round(Math.min(lw, lh) * 0.04);
    const init: CropRect = { x: inset, y: inset, w: lw - inset * 2, h: lh - inset * 2 };
    setCrop(init);
    cropRef.current = init;
  }, []);

  useEffect(() => {
    if (imgRef.current) initLayout(imgRef.current, rotation);
  }, [rotation, initLayout]);

  // ── Draw (HiDPI-aware) ─────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img || logicalW === 0) return;

    const dpr = window.devicePixelRatio || 1;

    // Physical buffer size
    canvas.width  = Math.round(logicalW * dpr);
    canvas.height = Math.round(logicalH * dpr);

    // CSS size = logical size exactly (no auto-scaling by the browser)
    canvas.style.width  = `${logicalW}px`;
    canvas.style.height = `${logicalH}px`;

    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); // all draw calls in logical px

    // Draw rotated image to fill the logical canvas
    ctx.save();
    ctx.translate(logicalW / 2, logicalH / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    const drawW = rotation % 180 !== 0 ? logicalH : logicalW;
    const drawH = rotation % 180 !== 0 ? logicalW : logicalH;
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    const { x, y, w, h } = crop;

    // Dim outside crop region
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.fillRect(0, 0, logicalW, y);
    ctx.fillRect(0, y + h, logicalW, logicalH - y - h);
    ctx.fillRect(0, y, x, h);
    ctx.fillRect(x + w, y, logicalW - x - w, h);

    // Crop border
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);

    // Rule-of-thirds grid
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 0.75;
    for (let i = 1; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(x + (w / 3) * i, y); ctx.lineTo(x + (w / 3) * i, y + h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y + (h / 3) * i); ctx.lineTo(x + w, y + (h / 3) * i); ctx.stroke();
    }

    // Corner handles
    ([[x, y], [x + w, y], [x, y + h], [x + w, y + h]] as [number, number][]).forEach(([cx, cy]) => {
      ctx.beginPath(); ctx.arc(cx, cy, HANDLE_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = 'white'; ctx.fill();
      ctx.strokeStyle = '#6366f1'; ctx.lineWidth = 2; ctx.stroke();
    });

    // Edge midpoint handles
    ([[x + w / 2, y], [x + w / 2, y + h], [x, y + h / 2], [x + w, y + h / 2]] as [number, number][]).forEach(([cx, cy]) => {
      ctx.beginPath(); ctx.arc(cx, cy, HANDLE_RADIUS * 0.7, 0, Math.PI * 2);
      ctx.fillStyle = 'white'; ctx.fill();
      ctx.strokeStyle = '#6366f1'; ctx.lineWidth = 2; ctx.stroke();
    });
  }, [crop, logicalW, logicalH, rotation]);

  // ── Hit-test ──────────────────────────────────────────────────────────
  const getHandle = useCallback((mx: number, my: number, c: CropRect): Handle => {
    const hit = (px: number, py: number, r = HANDLE_RADIUS) => Math.hypot(mx - px, my - py) <= r + 4;
    if (hit(c.x, c.y))             return 'tl';
    if (hit(c.x + c.w, c.y))       return 'tr';
    if (hit(c.x, c.y + c.h))       return 'bl';
    if (hit(c.x + c.w, c.y + c.h)) return 'br';
    if (hit(c.x + c.w / 2, c.y))   return 't';
    if (hit(c.x + c.w / 2, c.y + c.h)) return 'b';
    if (hit(c.x, c.y + c.h / 2))   return 'l';
    if (hit(c.x + c.w, c.y + c.h / 2)) return 'r';
    if (mx > c.x && mx < c.x + c.w && my > c.y && my < c.y + c.h) return 'move';
    return null;
  }, []);

  const clampCrop = (c: CropRect, maxW: number, maxH: number): CropRect => ({
    x: Math.max(0, Math.min(c.x, maxW - MIN_SIZE)),
    y: Math.max(0, Math.min(c.y, maxH - MIN_SIZE)),
    w: Math.max(MIN_SIZE, Math.min(c.w, maxW - Math.max(0, c.x))),
    h: Math.max(MIN_SIZE, Math.min(c.h, maxH - Math.max(0, c.y))),
  });

  // ── Pointer events ─────────────────────────────────────────────────────
  /**
   * Convert pointer client coords → logical canvas coords.
   * Because canvas CSS size === logicalW/H exactly (set in draw effect),
   * the only transform needed is subtracting the element's bounding rect origin.
   * No additional scaling factor required.
   */
  const getPos = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const client = 'touches' in e
      ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
      : { x: (e as React.MouseEvent).clientX, y: (e as React.MouseEvent).clientY };
    return {
      x: client.x - rect.left,
      y: client.y - rect.top,
    };
  }, []);

  const onPointerDown = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    const { x, y } = getPos(e);
    const handle = getHandle(x, y, cropRef.current);
    if (!handle) return;
    setDragging(handle);
    dragStart.current = { mx: x, my: y, crop: { ...cropRef.current } };
  }, [getPos, getHandle]);

  const onPointerMove = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    const { x, y } = getPos(e);

    if (!dragging) {
      const h = getHandle(x, y, cropRef.current);
      const canvas = canvasRef.current;
      if (canvas) {
        const map: Record<string, string> = {
          tl: 'nwse-resize', tr: 'nesw-resize', bl: 'nesw-resize', br: 'nwse-resize',
          t: 'ns-resize', b: 'ns-resize', l: 'ew-resize', r: 'ew-resize', move: 'move',
        };
        canvas.style.cursor = h ? (map[h] ?? 'default') : 'default';
      }
      return;
    }

    const dx = x - dragStart.current.mx;
    const dy = y - dragStart.current.my;
    const orig = dragStart.current.crop;
    let next = { ...orig };

    if (dragging === 'move') {
      next.x = orig.x + dx;
      next.y = orig.y + dy;
    } else {
      if (dragging.includes('l')) { next.x = orig.x + dx; next.w = orig.w - dx; }
      if (dragging.includes('r')) { next.w = orig.w + dx; }
      if (dragging.includes('t')) { next.y = orig.y + dy; next.h = orig.h - dy; }
      if (dragging.includes('b')) { next.h = orig.h + dy; }
    }

    next = clampCrop(next, logicalW, logicalH);
    cropRef.current = next;
    setCrop(next);
  }, [dragging, logicalW, logicalH, getHandle, getPos]);

  const onPointerUp = useCallback(() => setDragging(null), []);

  // ── Confirm: extract crop at full original resolution ──────────────────
  const handleConfirm = () => {
    const img = imgRef.current;
    if (!img) return;

    const dScale = displayScaleRef.current; // logical px / native px
    const { x, y, w, h } = cropRef.current;

    // Output dimensions in native image pixels
    const outW = Math.max(1, Math.round(w / dScale));
    const outH = Math.max(1, Math.round(h / dScale));

    // Full-size rotated image on a temp canvas
    const natW = rotation % 180 !== 0 ? img.naturalHeight : img.naturalWidth;
    const natH = rotation % 180 !== 0 ? img.naturalWidth  : img.naturalHeight;
    const tmp = document.createElement('canvas');
    tmp.width  = natW;
    tmp.height = natH;
    const tctx = tmp.getContext('2d')!;
    tctx.save();
    tctx.translate(natW / 2, natH / 2);
    tctx.rotate((rotation * Math.PI) / 180);
    const drawW = rotation % 180 !== 0 ? natH : natW;
    const drawH = rotation % 180 !== 0 ? natW : natH;
    tctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    tctx.restore();

    // Crop exact pixels from the full-resolution rotated canvas
    const out = document.createElement('canvas');
    out.width  = outW;
    out.height = outH;
    const ctx = out.getContext('2d')!;
    ctx.drawImage(
      tmp,
      Math.round(x / dScale), Math.round(y / dScale), outW, outH,
      0, 0, outW, outH,
    );

    onConfirm(out.toDataURL('image/jpeg', 0.97));
  };

  const cursorMap: Record<string, string> = {
    tl: 'nwse-resize', tr: 'nesw-resize', bl: 'nesw-resize', br: 'nwse-resize',
    t: 'ns-resize', b: 'ns-resize', l: 'ew-resize', r: 'ew-resize', move: 'move',
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col" style={{ backgroundColor: 'rgba(0,0,0,0.93)' }}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 flex-shrink-0">
        <button onClick={onCancel}
          className="w-9 h-9 rounded-xl flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition-colors">
          <X size={18} />
        </button>
        <div className="flex items-center gap-2">
          <Crop size={15} className="text-indigo-400" />
          <span className="text-white font-semibold text-sm">Crop Receipt</span>
        </div>
        <button onClick={handleConfirm}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-500 text-white text-sm font-semibold hover:bg-indigo-600 active:scale-95 transition-all">
          <Check size={15} /> Use
        </button>
      </div>

      <p className="text-center text-xs text-white/40 mb-2 flex-shrink-0 px-4">
        Drag corners or edges to adjust · Drag inside to move
      </p>

      {/* Canvas container — centers canvas at its exact logical size */}
      <div ref={containerRef}
        className="flex-1 flex items-center justify-center overflow-hidden min-h-0 px-3">
        {logicalW > 0 ? (
          <canvas
            ref={canvasRef}
            className="rounded-xl select-none touch-none block"
            style={{ cursor: dragging ? (cursorMap[dragging] ?? 'default') : 'default' }}
            onMouseDown={onPointerDown}
            onMouseMove={onPointerMove}
            onMouseUp={onPointerUp}
            onMouseLeave={onPointerUp}
            onTouchStart={onPointerDown}
            onTouchMove={(e) => { e.preventDefault(); onPointerMove(e); }}
            onTouchEnd={onPointerUp}
          />
        ) : (
          <div className="text-white/40 text-sm animate-pulse">Loading image…</div>
        )}
      </div>

      {/* Rotate toolbar */}
      <div className="flex items-center justify-center gap-3 px-4 py-4 flex-shrink-0">
        <button onClick={() => setRotation(r => (r - 90 + 360) % 360)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 text-white text-sm hover:bg-white/20 transition-colors">
          <RotateCw size={15} className="scale-x-[-1]" />
          Rotate Left
        </button>
        <button onClick={() => setRotation(r => (r + 90) % 360)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 text-white text-sm hover:bg-white/20 transition-colors">
          <RotateCw size={15} />
          Rotate Right
        </button>
      </div>
    </div>
  );
}

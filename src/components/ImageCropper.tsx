import { useEffect, useRef, useState, useCallback } from 'react';
import { Crop, RotateCw, Check, X } from 'lucide-react';

interface CropRect { x: number; y: number; w: number; h: number }
type Handle = 'tl'|'tr'|'bl'|'br'|'t'|'b'|'l'|'r'|'move'|null;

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

  // Display dimensions (canvas size)
  const [displayW, setDisplayW] = useState(0);
  const [displayH, setDisplayH] = useState(0);
  // Scale: canvas px / original image px
  const scaleRef = useRef(1);

  // Crop rect in canvas coordinates
  const [crop, setCrop] = useState<CropRect>({ x: 0, y: 0, w: 0, h: 0 });
  const cropRef = useRef<CropRect>({ x: 0, y: 0, w: 0, h: 0 });

  const [rotation, setRotation] = useState(0);
  const [dragging, setDragging] = useState<Handle>(null);
  const dragStart = useRef<{ mx: number; my: number; crop: CropRect }>({ mx: 0, my: 0, crop: { x:0,y:0,w:0,h:0 } });

  // ─── Load image & init ───────────────────────────────────────────────────
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      initCanvas(img, rotation);
    };
    img.src = imageSrc;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageSrc]);

  const initCanvas = useCallback((img: HTMLImageElement, rot: number) => {
    const container = containerRef.current;
    if (!container) return;

    const maxW = container.clientWidth;
    const maxH = Math.min(window.innerHeight * 0.55, 520);

    // Natural dimensions after rotation
    const naturalW = rot % 180 !== 0 ? img.naturalHeight : img.naturalWidth;
    const naturalH = rot % 180 !== 0 ? img.naturalWidth : img.naturalHeight;

    const scale = Math.min(maxW / naturalW, maxH / naturalH, 1);
    const dw = Math.round(naturalW * scale);
    const dh = Math.round(naturalH * scale);

    scaleRef.current = scale;
    setDisplayW(dw);
    setDisplayH(dh);

    // Default crop: 90% of image with small inset
    const inset = Math.round(Math.min(dw, dh) * 0.05);
    const initCrop: CropRect = {
      x: inset, y: inset,
      w: dw - inset * 2,
      h: dh - inset * 2,
    };
    setCrop(initCrop);
    cropRef.current = initCrop;
  }, []);

  // Re-init when rotation changes
  useEffect(() => {
    if (imgRef.current) initCanvas(imgRef.current, rotation);
  }, [rotation, initCanvas]);

  // ─── Draw ────────────────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img || displayW === 0) return;

    canvas.width = displayW;
    canvas.height = displayH;
    const ctx = canvas.getContext('2d')!;

    // Draw rotated image
    ctx.save();
    ctx.translate(displayW / 2, displayH / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    const dw = rotation % 180 !== 0 ? displayH : displayW;
    const dh = rotation % 180 !== 0 ? displayW : displayH;
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();

    const { x, y, w, h } = crop;

    // Darken outside crop
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.fillRect(0, 0, displayW, y);                   // top
    ctx.fillRect(0, y + h, displayW, displayH - y - h); // bottom
    ctx.fillRect(0, y, x, h);                           // left
    ctx.fillRect(x + w, y, displayW - x - w, h);        // right

    // Crop border
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);

    // Rule-of-thirds grid
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 0.75;
    for (let i = 1; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(x + (w / 3) * i, y);
      ctx.lineTo(x + (w / 3) * i, y + h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y + (h / 3) * i);
      ctx.lineTo(x + w, y + (h / 3) * i);
      ctx.stroke();
    }

    // Corner handles (filled circles)
    const corners: [number, number][] = [
      [x, y], [x + w, y], [x, y + h], [x + w, y + h]
    ];
    corners.forEach(([cx, cy]) => {
      ctx.beginPath();
      ctx.arc(cx, cy, HANDLE_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = 'white';
      ctx.fill();
      ctx.strokeStyle = '#6366f1';
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // Edge midpoint handles (smaller)
    const edges: [number, number][] = [
      [x + w / 2, y], [x + w / 2, y + h],
      [x, y + h / 2], [x + w, y + h / 2],
    ];
    edges.forEach(([cx, cy]) => {
      ctx.beginPath();
      ctx.arc(cx, cy, HANDLE_RADIUS * 0.7, 0, Math.PI * 2);
      ctx.fillStyle = 'white';
      ctx.fill();
      ctx.strokeStyle = '#6366f1';
      ctx.lineWidth = 2;
      ctx.stroke();
    });
  }, [crop, displayW, displayH, rotation]);

  // ─── Hit test ────────────────────────────────────────────────────────────
  const getHandle = useCallback((mx: number, my: number, c: CropRect): Handle => {
    const hit = (px: number, py: number, r = HANDLE_RADIUS) =>
      Math.hypot(mx - px, my - py) <= r + 4;

    if (hit(c.x, c.y)) return 'tl';
    if (hit(c.x + c.w, c.y)) return 'tr';
    if (hit(c.x, c.y + c.h)) return 'bl';
    if (hit(c.x + c.w, c.y + c.h)) return 'br';
    if (hit(c.x + c.w / 2, c.y)) return 't';
    if (hit(c.x + c.w / 2, c.y + c.h)) return 'b';
    if (hit(c.x, c.y + c.h / 2)) return 'l';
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

  // ─── Pointer events (unified mouse + touch) ──────────────────────────────
  const getPos = (e: React.MouseEvent | React.TouchEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const scaleX = displayW / rect.width;
    const scaleY = displayH / rect.height;
    if ('touches' in e) {
      return {
        x: (e.touches[0].clientX - rect.left) * scaleX,
        y: (e.touches[0].clientY - rect.top) * scaleY,
      };
    }
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const onPointerDown = (e: React.MouseEvent | React.TouchEvent) => {
    const { x, y } = getPos(e);
    const handle = getHandle(x, y, cropRef.current);
    if (!handle) return;
    setDragging(handle);
    dragStart.current = { mx: x, my: y, crop: { ...cropRef.current } };
  };

  const onPointerMove = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (!dragging) {
      // Update cursor
      const { x, y } = getPos(e);
      const h = getHandle(x, y, cropRef.current);
      const canvas = canvasRef.current;
      if (canvas) {
        const cursors: Record<string, string> = {
          tl:'nwse-resize', tr:'nesw-resize', bl:'nesw-resize', br:'nwse-resize',
          t:'ns-resize', b:'ns-resize', l:'ew-resize', r:'ew-resize', move:'move',
        };
        canvas.style.cursor = h ? cursors[h] : 'default';
      }
      return;
    }

    const { x: mx, y: my } = getPos(e);
    const dx = mx - dragStart.current.mx;
    const dy = my - dragStart.current.my;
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

    next = clampCrop(next, displayW, displayH);
    cropRef.current = next;
    setCrop(next);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragging, displayW, displayH, getHandle]);

  const onPointerUp = useCallback(() => setDragging(null), []);

  // ─── Confirm: render cropped region onto a new canvas ────────────────────
  const handleConfirm = () => {
    const img = imgRef.current;
    if (!img) return;

    // Map canvas crop coords back to original image coords (accounting for rotation)
    const scale = scaleRef.current;
    const { x, y, w, h } = cropRef.current;

    const out = document.createElement('canvas');
    const outW = Math.round(w / scale);
    const outH = Math.round(h / scale);
    out.width = outW;
    out.height = outH;
    const ctx = out.getContext('2d')!;

    // We need to extract the crop from the *rotated* image.
    // Strategy: re-draw the full rotated image at original scale, then extract crop.
    const fullW = rotation % 180 !== 0 ? img.naturalHeight : img.naturalWidth;
    const fullH = rotation % 180 !== 0 ? img.naturalWidth : img.naturalHeight;

    const tmp = document.createElement('canvas');
    tmp.width = fullW;
    tmp.height = fullH;
    const tctx = tmp.getContext('2d')!;
    tctx.save();
    tctx.translate(fullW / 2, fullH / 2);
    tctx.rotate((rotation * Math.PI) / 180);
    const dw = rotation % 180 !== 0 ? fullH : fullW;
    const dh = rotation % 180 !== 0 ? fullW : fullH;
    tctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    tctx.restore();

    // Crop from full-scale rotated image
    const srcX = Math.round(x / scale);
    const srcY = Math.round(y / scale);
    ctx.drawImage(tmp, srcX, srcY, outW, outH, 0, 0, outW, outH);

    onConfirm(out.toDataURL('image/jpeg', 0.95));
  };

  const cursors: Record<string, string> = {
    tl:'nwse-resize', tr:'nesw-resize', bl:'nesw-resize', br:'nwse-resize',
    t:'ns-resize', b:'ns-resize', l:'ew-resize', r:'ew-resize', move:'move',
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col" style={{ backgroundColor: 'rgba(0,0,0,0.92)' }}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 flex-shrink-0">
        <button
          onClick={onCancel}
          className="w-9 h-9 rounded-xl flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X size={18} />
        </button>
        <div className="flex items-center gap-2">
          <Crop size={15} className="text-indigo-400" />
          <span className="text-white font-semibold text-sm">Crop Receipt</span>
        </div>
        <button
          onClick={handleConfirm}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-500 text-white text-sm font-semibold hover:bg-indigo-600 active:scale-95 transition-all"
        >
          <Check size={15} />
          Use
        </button>
      </div>

      {/* Hint */}
      <p className="text-center text-xs text-white/40 mb-2 flex-shrink-0">
        Drag corners or edges to adjust • Drag inside to move
      </p>

      {/* Canvas area */}
      <div
        ref={containerRef}
        className="flex-1 flex items-center justify-center px-3 overflow-hidden min-h-0"
      >
        {displayW > 0 && (
          <canvas
            ref={canvasRef}
            className="max-w-full max-h-full rounded-xl select-none touch-none"
            style={{
              cursor: dragging ? (cursors[dragging] ?? 'crosshair') : 'default',
              width: displayW,
              height: displayH,
            }}
            onMouseDown={onPointerDown}
            onMouseMove={onPointerMove}
            onMouseUp={onPointerUp}
            onMouseLeave={onPointerUp}
            onTouchStart={onPointerDown}
            onTouchMove={onPointerMove}
            onTouchEnd={onPointerUp}
          />
        )}
        {displayW === 0 && (
          <div className="text-white/40 text-sm animate-pulse">Loading image…</div>
        )}
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-center gap-3 px-4 py-4 flex-shrink-0">
        <button
          onClick={() => setRotation(r => (r - 90 + 360) % 360)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 text-white text-sm hover:bg-white/20 transition-colors"
        >
          <RotateCw size={15} className="scale-x-[-1]" />
          Rotate Left
        </button>
        <button
          onClick={() => setRotation(r => (r + 90) % 360)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 text-white text-sm hover:bg-white/20 transition-colors"
        >
          <RotateCw size={15} />
          Rotate Right
        </button>
      </div>
    </div>
  );
}

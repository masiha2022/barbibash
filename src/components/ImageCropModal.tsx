import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Loader2, X } from 'lucide-react';

export type CropAspect = 'free' | '1:1' | '4:3' | '3:4';

interface ImageCropModalProps {
  src: string;
  title?: string;
  onClose: () => void;
  /** Returns optimized data URL (webp) of the cropped region */
  onApply: (dataUrl: string) => void | Promise<void>;
}

interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function applyAspect(rect: CropRect, aspect: CropAspect, imgW: number, imgH: number): CropRect {
  if (aspect === 'free') return rect;
  const ratio = aspect === '1:1' ? 1 : aspect === '4:3' ? 4 / 3 : 3 / 4;
  let { x, y, w, h } = rect;
  const cx = x + w / 2;
  const cy = y + h / 2;
  // keep area roughly, adjust to ratio
  if (w / h > ratio) {
    w = h * ratio;
  } else {
    h = w / ratio;
  }
  w = Math.min(w, imgW);
  h = Math.min(h, imgH);
  if (w / h > ratio) w = h * ratio;
  else h = w / ratio;
  x = clamp(cx - w / 2, 0, imgW - w);
  y = clamp(cy - h / 2, 0, imgH - h);
  return { x, y, w, h };
}

/**
 * Simple in-browser crop editor (no external deps).
 * Drag the box to move; drag corners to resize; choose aspect; apply → canvas crop as webp.
 */
export function ImageCropModal({ src, title = 'کراپ تصویر', onClose, onApply }: ImageCropModalProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [natural, setNatural] = useState({ w: 0, h: 0 });
  const [display, setDisplay] = useState({ w: 0, h: 0, scale: 1 });
  const [crop, setCrop] = useState<CropRect>({ x: 0, y: 0, w: 100, h: 100 });
  const [aspect, setAspect] = useState<CropAspect>('1:1');
  const [applying, setApplying] = useState(false);
  const dragRef = useRef<{
    mode: 'move' | 'resize';
    corner?: 'nw' | 'ne' | 'sw' | 'se';
    startX: number;
    startY: number;
    origin: CropRect;
  } | null>(null);

  const onImgLoad = useCallback(() => {
    const img = imgRef.current;
    const stage = stageRef.current;
    if (!img || !stage) return;
    const nw = img.naturalWidth || 1;
    const nh = img.naturalHeight || 1;
    setNatural({ w: nw, h: nh });
    const maxW = Math.min(stage.clientWidth || 480, 560);
    const maxH = Math.min(window.innerHeight * 0.55, 420);
    const scale = Math.min(maxW / nw, maxH / nh, 1);
    const dw = Math.round(nw * scale);
    const dh = Math.round(nh * scale);
    setDisplay({ w: dw, h: dh, scale });
    // default crop: centered square ~80%
    const side = Math.min(nw, nh) * 0.8;
    let rect: CropRect = {
      x: (nw - side) / 2,
      y: (nh - side) / 2,
      w: side,
      h: side,
    };
    rect = applyAspect(rect, '1:1', nw, nh);
    setCrop(rect);
  }, []);

  useEffect(() => {
    const onResize = () => onImgLoad();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [onImgLoad]);

  useEffect(() => {
    if (!natural.w) return;
    setCrop((prev) => applyAspect(prev, aspect, natural.w, natural.h));
  }, [aspect, natural.w, natural.h]);

  const toDisplay = (r: CropRect) => ({
    left: r.x * display.scale,
    top: r.y * display.scale,
    width: r.w * display.scale,
    height: r.h * display.scale,
  });

  const onPointerDownMove = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    dragRef.current = {
      mode: 'move',
      startX: e.clientX,
      startY: e.clientY,
      origin: { ...crop },
    };
  };

  const onPointerDownResize = (corner: 'nw' | 'ne' | 'sw' | 'se') => (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    dragRef.current = {
      mode: 'resize',
      corner,
      startX: e.clientX,
      startY: e.clientY,
      origin: { ...crop },
    };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d || !display.scale) return;
    const dx = (e.clientX - d.startX) / display.scale;
    const dy = (e.clientY - d.startY) / display.scale;
    const minSize = Math.min(natural.w, natural.h) * 0.12;

    if (d.mode === 'move') {
      const w = d.origin.w;
      const h = d.origin.h;
      const x = clamp(d.origin.x + dx, 0, natural.w - w);
      const y = clamp(d.origin.y + dy, 0, natural.h - h);
      setCrop({ x, y, w, h });
      return;
    }

    let { x, y, w, h } = d.origin;
    const c = d.corner!;
    if (c.includes('e')) w = d.origin.w + dx;
    if (c.includes('s')) h = d.origin.h + dy;
    if (c.includes('w')) {
      w = d.origin.w - dx;
      x = d.origin.x + dx;
    }
    if (c.includes('n')) {
      h = d.origin.h - dy;
      y = d.origin.y + dy;
    }

    if (aspect !== 'free') {
      const ratio = aspect === '1:1' ? 1 : aspect === '4:3' ? 4 / 3 : 3 / 4;
      if (Math.abs(dx) >= Math.abs(dy)) {
        h = w / ratio;
        if (c.includes('n')) y = d.origin.y + d.origin.h - h;
      } else {
        w = h * ratio;
        if (c.includes('w')) x = d.origin.x + d.origin.w - w;
      }
    }

    if (w < minSize) {
      if (c.includes('w')) x = d.origin.x + d.origin.w - minSize;
      w = minSize;
    }
    if (h < minSize) {
      if (c.includes('n')) y = d.origin.y + d.origin.h - minSize;
      h = minSize;
    }
    x = clamp(x, 0, natural.w - minSize);
    y = clamp(y, 0, natural.h - minSize);
    w = clamp(w, minSize, natural.w - x);
    h = clamp(h, minSize, natural.h - y);
    setCrop({ x, y, w, h });
  };

  const onPointerUp = () => {
    dragRef.current = null;
  };

  const handleApply = async () => {
    if (!natural.w || applying) return;
    setApplying(true);
    try {
      const img = imgRef.current;
      if (!img) throw new Error('تصویر بارگذاری نشده است.');
      const outSize = Math.min(1200, Math.max(crop.w, crop.h));
      const scaleOut = outSize / Math.max(crop.w, crop.h);
      const cw = Math.round(crop.w * scaleOut);
      const ch = Math.round(crop.h * scaleOut);
      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas در دسترس نیست.');
      ctx.fillStyle = 'var(--color-surface)';
      ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, cw, ch);
      const dataUrl = canvas.toDataURL('image/webp', 0.88);
      await onApply(dataUrl);
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : 'خطا در کراپ تصویر');
    } finally {
      setApplying(false);
    }
  };

  const box = toDisplay(crop);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-3 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-2xl max-h-[94vh] overflow-y-auto bg-[var(--color-surface)] rounded-2xl border border-[var(--color-line)] shadow-2xl p-4 sm:p-5 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[var(--color-ink)]">{title}</h3>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-[var(--color-surface-muted)] dark:hover:bg-[var(--color-surface-muted)] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-[11px] text-[var(--color-ink-muted)] leading-relaxed">
          کادر را جابه‌جا کنید یا از گوشه‌ها تغییر اندازه دهید. نسبت تصویر را انتخاب کنید و روی «اعمال کراپ» بزنید.
        </p>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['1:1', 'مربع ۱:۱'],
              ['4:3', '۴:۳'],
              ['3:4', '۳:۴'],
              ['free', 'آزاد'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setAspect(id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer border ${
                aspect === id
                  ? 'bg-[var(--color-berry)] text-white border-[var(--color-berry)]'
                  : 'border-[var(--color-line)] text-[var(--color-ink)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div
          ref={stageRef}
          className="relative mx-auto bg-[var(--color-canvas)] rounded-xl overflow-hidden select-none touch-none"
          style={{ width: display.w || '100%', height: display.h || 240, maxWidth: '100%' }}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={onPointerUp}
        >
          <img
            ref={imgRef}
            src={src}
            alt=""
            crossOrigin="anonymous"
            onLoad={onImgLoad}
            className="block max-w-none"
            style={{ width: display.w, height: display.h }}
            draggable={false}
          />
          {display.scale > 0 && (
            <>
              {/* dim outside crop */}
              <div className="absolute inset-0 pointer-events-none" style={{ boxShadow: 'inset 0 0 0 9999px rgba(0,0,0,0.45)' }} />
              <div
                className="absolute border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] cursor-move"
                style={{
                  left: box.left,
                  top: box.top,
                  width: box.width,
                  height: box.height,
                }}
                onPointerDown={onPointerDownMove}
              >
                {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
                  <span
                    key={corner}
                    onPointerDown={onPointerDownResize(corner)}
                    className="absolute w-3.5 h-3.5 bg-white border border-[var(--color-berry)] rounded-sm cursor-pointer"
                    style={{
                      left: corner.includes('w') ? -5 : undefined,
                      right: corner.includes('e') ? -5 : undefined,
                      top: corner.includes('n') ? -5 : undefined,
                      bottom: corner.includes('s') ? -5 : undefined,
                    }}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[var(--color-line)] text-xs font-semibold cursor-pointer"
          >
            انصراف
          </button>
          <button
            type="button"
            disabled={applying || !natural.w}
            onClick={() => void handleApply()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--color-berry)] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            {applying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            اعمال کراپ
          </button>
        </div>
      </div>
    </div>
  );
}

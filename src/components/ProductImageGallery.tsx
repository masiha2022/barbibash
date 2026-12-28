/**
 * گالری محصول مدرن: سوایپ لمسی + زوم دو انگشتی + دسکتاپ
 * مسیر: src/components/ProductImageGallery.tsx
 *
 * استفاده در ProductDetailModal:
 *   import { ProductImageGallery } from './ProductImageGallery';
 *   ...
 *   <ProductImageGallery
 *     images={gallery}
 *     alt={product.name}
 *     activeIndex={gallery.indexOf(activeImage) >= 0 ? gallery.indexOf(activeImage) : 0}
 *     onActiveChange={(i) => setActiveImage(gallery[i])}
 *     badges={... optional react nodes}
 *   />
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, ZoomIn, X } from 'lucide-react';

export interface ProductImageGalleryProps {
  images: string[];
  alt: string;
  /** controlled index (optional) */
  activeIndex?: number;
  onActiveChange?: (index: number) => void;
  className?: string;
  /** overlay badges top-right */
  badges?: ReactNode;
  aspectRatio?: string;
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

export function ProductImageGallery({
  images,
  alt,
  activeIndex: controlledIndex,
  onActiveChange,
  className = '',
  badges,
  aspectRatio = '4/3',
}: ProductImageGalleryProps) {
  const list = images.length > 0 ? images : ['/images/logo/logo.png'];
  const [internalIndex, setInternalIndex] = useState(0);
  const index = controlledIndex !== undefined ? clamp(controlledIndex, 0, list.length - 1) : internalIndex;

  const setIndex = useCallback(
    (i: number) => {
      const next = clamp(i, 0, list.length - 1);
      if (controlledIndex === undefined) setInternalIndex(next);
      onActiveChange?.(next);
    },
    [controlledIndex, list.length, onActiveChange]
  );

  // Lightbox + zoom state
  const [lightbox, setLightbox] = useState(false);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  // Touch refs
  const trackRef = useRef<HTMLDivElement>(null);
  const startX = useRef(0);
  const startY = useRef(0);
  const deltaX = useRef(0);
  const dragging = useRef(false);
  const pinchStartDist = useRef(0);
  const pinchStartScale = useRef(1);
  const panStart = useRef({ x: 0, y: 0 });
  const lastOffset = useRef({ x: 0, y: 0 });

  const resetZoom = () => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
    lastOffset.current = { x: 0, y: 0 };
  };

  useEffect(() => {
    resetZoom();
  }, [index, lightbox]);

  // Keyboard in lightbox
  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(false);
      if (e.key === 'ArrowLeft') setIndex(index + 1); // RTL: left = next
      if (e.key === 'ArrowRight') setIndex(index - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox, index, setIndex]);

  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      dragging.current = true;
      startX.current = e.touches[0].clientX;
      startY.current = e.touches[0].clientY;
      deltaX.current = 0;
      panStart.current = { ...lastOffset.current };
    } else if (e.touches.length === 2) {
      dragging.current = false;
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartDist.current = Math.hypot(dx, dy);
      pinchStartScale.current = scale;
    }
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      if (pinchStartDist.current > 0) {
        const next = clamp(pinchStartScale.current * (dist / pinchStartDist.current), 1, 4);
        setScale(next);
        if (next === 1) setOffset({ x: 0, y: 0 });
      }
      return;
    }
    if (!dragging.current || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - startX.current;
    const dy = e.touches[0].clientY - startY.current;

    if (scale > 1.05) {
      // pan when zoomed
      setOffset({
        x: panStart.current.x + dx,
        y: panStart.current.y + dy,
      });
      return;
    }
    deltaX.current = dx;
    // slight visual feedback on track
    if (trackRef.current) {
      trackRef.current.style.transform = `translateX(${dx}px)`;
    }
  };

  const onTouchEnd = () => {
    if (scale > 1.05) {
      lastOffset.current = { ...offset };
      dragging.current = false;
      return;
    }
    if (trackRef.current) {
      trackRef.current.style.transform = '';
    }
    const threshold = 50;
    if (deltaX.current > threshold) {
      // swipe right → previous in LTR visual; in RTL gallery we treat as previous index
      setIndex(index - 1);
    } else if (deltaX.current < -threshold) {
      setIndex(index + 1);
    }
    deltaX.current = 0;
    dragging.current = false;
  };

  const openLightbox = () => {
    setLightbox(true);
    resetZoom();
  };

  return (
    <div className={`flex flex-col gap-3 ${className}`} dir="ltr">
      {/* Main stage */}
      <div
        className="relative w-full rounded-2xl overflow-hidden border border-[#F1DBE4] dark:border-[#3A2233] bg-white dark:bg-[#1A1018] touch-pan-y select-none"
        style={{ aspectRatio }}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        <div
          ref={trackRef}
          className="w-full h-full flex transition-transform duration-300 ease-out"
          style={{
            width: `${list.length * 100}%`,
            transform: `translateX(-${(index / list.length) * 100}%)`,
          }}
        >
          {list.map((src, i) => (
            <div
              key={`${src}-${i}`}
              className="relative shrink-0 h-full"
              style={{ width: `${100 / list.length}%` }}
            >
              <img
                src={src}
                alt={`${alt} — ${i + 1}`}
                draggable={false}
                referrerPolicy="no-referrer"
                loading={i === 0 ? 'eager' : 'lazy'}
                decoding="async"
                className="w-full h-full object-contain bg-white dark:bg-[#1A1018]"
                onDoubleClick={openLightbox}
              />
            </div>
          ))}
        </div>

        {badges && (
          <div className="pointer-events-none absolute top-3 right-3 z-10 flex flex-wrap items-start gap-1.5 max-w-[82%] justify-end">
            {badges}
          </div>
        )}

        {/* Nav arrows (desktop / large touch) */}
        {list.length > 1 && (
          <>
            <button
              type="button"
              aria-label="قبلی"
              onClick={() => setIndex(index - 1)}
              className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/90 dark:bg-[#2A1A24]/90 border border-[#F1DBE4] shadow-sm flex items-center justify-center hover:bg-white"
            >
              <ChevronLeft className="w-5 h-5 text-[#2A1320]" />
            </button>
            <button
              type="button"
              aria-label="بعدی"
              onClick={() => setIndex(index + 1)}
              className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/90 dark:bg-[#2A1A24]/90 border border-[#F1DBE4] shadow-sm flex items-center justify-center hover:bg-white"
            >
              <ChevronRight className="w-5 h-5 text-[#2A1320]" />
            </button>
          </>
        )}

        <button
          type="button"
          onClick={openLightbox}
          className="absolute bottom-3 left-3 z-10 flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-black/50 text-white text-[11px] backdrop-blur-sm"
        >
          <ZoomIn className="w-3.5 h-3.5" />
          بزرگ‌نمایی
        </button>

        {list.length > 1 && (
          <div className="absolute bottom-3 right-3 z-10 px-2 py-0.5 rounded-md bg-black/45 text-white text-[11px] tabular-nums">
            {index + 1} / {list.length}
          </div>
        )}
      </div>

      {/* Thumbnails */}
      {list.length > 1 && (
        <div className="grid grid-cols-4 sm:grid-cols-5 gap-2" dir="rtl">
          {list.map((src, i) => (
            <button
              key={`thumb-${i}`}
              type="button"
              onClick={() => setIndex(i)}
              className={`aspect-square rounded-lg overflow-hidden border-2 p-0.5 bg-white transition-colors ${
                index === i ? 'border-[#C62872]' : 'border-[#F1DBE4] hover:border-[#E6A8BD]'
              }`}
            >
              <img
                src={src}
                alt=""
                referrerPolicy="no-referrer"
                loading="lazy"
                className="w-full h-full object-contain"
              />
            </button>
          ))}
        </div>
      )}

      {/* Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-[80] bg-black/92 flex flex-col"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightbox(false)}
        >
          <div className="flex items-center justify-between p-3 text-white">
            <span className="text-sm tabular-nums">
              {index + 1} / {list.length}
            </span>
            <button
              type="button"
              className="p-2 rounded-full hover:bg-white/10"
              onClick={() => setLightbox(false)}
              aria-label="بستن"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div
            className="flex-1 flex items-center justify-center overflow-hidden touch-none"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
          >
            <img
              src={list[index]}
              alt={alt}
              draggable={false}
              referrerPolicy="no-referrer"
              className="max-w-full max-h-full object-contain transition-transform duration-100"
              style={{
                transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
              }}
            />
          </div>

          <p className="text-center text-white/60 text-xs pb-4 px-4">
            سوایپ برای تعویض · دو انگشت برای زوم · دابل‌تپ برای بازگشت
          </p>
        </div>
      )}
    </div>
  );
}

export default ProductImageGallery;

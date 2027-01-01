/**
 * OptimizedImage – نسخه اصلاحی فاز ۱ (Performance)
 * مسیر هدف در مخزن: src/components/OptimizedImage.tsx
 *
 * تغییرات نسبت به نسخه اصلی:
 * - پشتیبانی واقعی از <picture> + WebP/AVIF
 * - srcset پویا (در صورت وجود نسخه‌های مختلف)
 * - حفظ تمام قابلیت‌های قبلی (priority preload، skeleton، error state)
 * - جلوگیری بهتر از CLS با aspect-ratio و containIntrinsicSize
 * - fetchPriority و decoding صحیح
 *
 * نحوه استفاده: جایگزین مستقیم فایل موجود شود.
 */

import { useState, useRef, useEffect, ImgHTMLAttributes, memo } from 'react';

interface OptimizedImageProps extends ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  aspectRatio?: string;
  className?: string;
  /** above-the-fold – preload + eager + high priority */
  priority?: boolean;
  /** CSS sizes */
  sizes?: string;
  /** اگر سرور نسخه‌های webp/avif دارد، این‌ها را پاس بدهید */
  webpSrc?: string;
  avifSrc?: string;
}

function OptimizedImageInner({
  src,
  alt,
  width,
  height,
  aspectRatio = '1/1',
  className = '',
  priority = false,
  sizes = '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw',
  webpSrc,
  avifSrc,
  ...rest
}: OptimizedImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  // Preload برای تصاویر priority (LCP)
  useEffect(() => {
    if (!priority || !src) return;
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.href = avifSrc || webpSrc || src;
    if (avifSrc) link.type = 'image/avif';
    else if (webpSrc) link.type = 'image/webp';
    document.head.appendChild(link);
    return () => {
      try {
        document.head.removeChild(link);
      } catch {
        /* ignore */
      }
    };
  }, [src, webpSrc, avifSrc, priority]);

  const finalWebp = webpSrc || (src.match(/\.(jpe?g|png)$/i) ? src.replace(/\.(jpe?g|png)$/i, '.webp') : undefined);
  const finalAvif = avifSrc || (src.match(/\.(jpe?g|png)$/i) ? src.replace(/\.(jpe?g|png)$/i, '.avif') : undefined);

  return (
    <div
      className={`relative overflow-hidden bg-[#F8EEF2] dark:bg-[#1A1018] ${className}`}
      style={{
        aspectRatio,
        width: width ? `${width}px` : undefined,
        height: height ? `${height}px` : undefined,
        contentVisibility: priority ? undefined : 'auto',
        containIntrinsicSize: width && height ? `${width}px ${height}px` : '240px 240px',
      }}
    >
      {!loaded && !error && (
        <div
          className="absolute inset-0 animate-pulse bg-gradient-to-br from-[#F8EEF2] to-[#F1DBE4] dark:from-[#241B21] dark:to-[#1A1018]"
          aria-hidden
        />
      )}

      {error ? (
        <div className="absolute inset-0 flex items-center justify-center text-[#C62872]/40 text-xs">
          تصویر موجود نیست
        </div>
      ) : (
        <picture>
          {finalAvif && <source srcSet={finalAvif} type="image/avif" sizes={sizes} />}
          {finalWebp && <source srcSet={finalWebp} type="image/webp" sizes={sizes} />}
          <img
            ref={imgRef}
            src={src}
            alt={alt}
            width={width}
            height={height}
            sizes={sizes}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={priority ? 'high' : 'auto'}
            onLoad={() => setLoaded(true)}
            onError={() => setError(true)}
            className={`w-full h-full object-cover transition-opacity duration-300 ${
              loaded ? 'opacity-100' : 'opacity-0'
            }`}
            {...rest}
          />
        </picture>
      )}
    </div>
  );
}

export const OptimizedImage = memo(OptimizedImageInner);
export default OptimizedImage;

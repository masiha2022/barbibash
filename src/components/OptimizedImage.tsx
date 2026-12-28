/**
 * تصویر بهینه‌شده: lazy + placeholder + decoding async + content-visibility
 */
import { useState, useRef, useEffect, ImgHTMLAttributes, memo } from 'react';

interface OptimizedImageProps extends ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  aspectRatio?: string;
  className?: string;
  /** above-the-fold */
  priority?: boolean;
  /** CSS sizes برای srcset آینده */
  sizes?: string;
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
  ...rest
}: OptimizedImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!priority || !src) return;
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.href = src;
    document.head.appendChild(link);
    return () => {
      try {
        document.head.removeChild(link);
      } catch {
        /* ignore */
      }
    };
  }, [src, priority]);

  return (
    <div
      className={`relative overflow-hidden bg-[#F8EEF2] dark:bg-[#1A1018] ${className}`}
      style={{
        aspectRatio,
        width,
        height,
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
      )}
    </div>
  );
}

export const OptimizedImage = memo(OptimizedImageInner);
export default OptimizedImage;

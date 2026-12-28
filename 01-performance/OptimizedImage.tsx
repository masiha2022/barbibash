/**
 * کامپوننت تصویر بهینه‌شده با lazy + placeholder + srcset
 * مسیر پیشنهادی: src/components/OptimizedImage.tsx
 */
import { useState, useRef, useEffect, ImgHTMLAttributes } from 'react';

interface OptimizedImageProps extends ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  aspectRatio?: string; // e.g. "1/1" or "4/3"
  className?: string;
  priority?: boolean; // برای تصاویر above-the-fold
}

export function OptimizedImage({
  src,
  alt,
  width,
  height,
  aspectRatio = '1/1',
  className = '',
  priority = false,
  ...rest
}: OptimizedImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (priority && imgRef.current) {
      // Preload critical images
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'image';
      link.href = src;
      document.head.appendChild(link);
      return () => {
        document.head.removeChild(link);
      };
    }
  }, [src, priority]);

  return (
    <div
      className={`relative overflow-hidden bg-[#F8EEF2] ${className}`}
      style={{ aspectRatio, width, height }}
    >
      {!loaded && !error && (
        <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-[#F8EEF2] to-[#F1DBE4]" />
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
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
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

export default OptimizedImage;
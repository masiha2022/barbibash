import { useEffect, useState } from 'react';
import type { VesselTheme } from '../types';

interface StudioVesselProps {
  theme: VesselTheme;
  imageUrl?: string;
  alt: string;
  sku?: string;
  className?: string;
}

const BACKDROP_MAP: Record<VesselTheme, string> = {
  'emerald-bottle': 'from-[#F6F1F0] via-[#FFFFFF] to-[#EEE3E0]',
  'sage-tin': 'from-[#F7F2F1] via-[#FFFFFF] to-[#EFE5E3]',
  'ivory-jar': 'from-[#F9F5F4] via-[#FFFFFF] to-[#F1E8E6]',
  'blush-jar': 'from-[#F7ECEF] via-[#FFFFFF] to-[#EEDCE1]',
  'amber-dropper': 'from-[#F8F1EC] via-[#FFFFFF] to-[#EFE2D8]',
  'charcoal-bottle': 'from-[#F3EFF0] via-[#FFFFFF] to-[#E6DFE2]',
};

export function StudioVessel({ theme, imageUrl, alt, sku, className = '' }: StudioVesselProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [retried, setRetried] = useState(false);

  useEffect(() => {
    setImgFailed(false);
    setRetried(false);
  }, [imageUrl]);

  const isExternal = Boolean(imageUrl && /^https?:\/\//i.test(imageUrl));
  const resolvedSrc =
    imageUrl && retried
      ? `${imageUrl}${imageUrl.includes('?') ? '&' : '?'}r=1`
      : imageUrl;

  if (resolvedSrc && !imgFailed) {
    return (
      <div
        className={`relative w-full h-full overflow-hidden bg-white flex items-center justify-center p-3 sm:p-4 ${className}`}
      >
        <img
          src={resolvedSrc}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy={isExternal ? 'no-referrer' : undefined}
          onError={() => {
            if (!retried) {
              setRetried(true);
            } else {
              setImgFailed(true);
            }
          }}
          className="w-full h-full object-contain transition-transform duration-300 ease-out group-hover:scale-[1.04]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative w-full h-full overflow-hidden bg-gradient-to-br ${BACKDROP_MAP[theme]} select-none ${className}`}
      role="img"
      aria-label={alt}
    >
      <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-6 text-center">
        <span className="font-serif text-3xl tracking-widest text-[#C62872]">BB</span>
        <span className="text-[11px] font-mono text-[#6C4F5E]">{sku || 'BARBIBASH'}</span>
      </div>
    </div>
  );
}

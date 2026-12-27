import { useEffect, useState } from 'react';
import type { VesselTheme } from '../types';

interface StudioVesselProps {
  theme: VesselTheme;
  imageUrl?: string;
  alt: string;
  sku?: string;
  className?: string;
  /** Prefer 'lazy' on storefront grids; 'eager' for LCP hero items */
  loading?: 'lazy' | 'eager';
  sizes?: string;
}

const BACKDROP_MAP: Record<VesselTheme, string> = {
  'emerald-bottle': 'from-[#F6F1F0] via-[#FFFFFF] to-[#EEE3E0]',
  'sage-tin': 'from-[#F7F2F1] via-[#FFFFFF] to-[#EFE5E3]',
  'ivory-jar': 'from-[#F9F5F4] via-[#FFFFFF] to-[#F1E8E6]',
  'blush-jar': 'from-[#F7ECEF] via-[#FFFFFF] to-[#EEDCE1]',
  'amber-dropper': 'from-[#F8F1EC] via-[#FFFFFF] to-[#EFE2D8]',
  'charcoal-bottle': 'from-[#F3EFF0] via-[#FFFFFF] to-[#E6DFE2]',
};

function buildSrcSet(url: string): string | undefined {
  // Only meaningful for same-origin static paths we can query with width params later;
  // for now provide density descriptors when URL is absolute path without query.
  if (!url || url.startsWith('data:') || url.includes('?')) return undefined;
  // Single source — browsers still benefit from sizes + lazy
  return undefined;
}

export function StudioVessel({
  theme,
  imageUrl,
  alt,
  sku,
  className = '',
  loading = 'lazy',
  sizes = '(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 220px',
}: StudioVesselProps) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  const showImage = Boolean(imageUrl) && !failed;
  const srcSet = imageUrl ? buildSrcSet(imageUrl) : undefined;

  return (
    <div
      className={`relative w-full h-full min-h-[4rem] overflow-hidden bg-gradient-to-br ${BACKDROP_MAP[theme] || BACKDROP_MAP['emerald-bottle']} ${className}`}
    >
      {showImage ? (
        <img
          src={imageUrl}
          alt={alt}
          loading={loading}
          decoding="async"
          sizes={sizes}
          srcSet={srcSet}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="absolute inset-0 w-full h-full object-contain p-1.5 sm:p-2"
        />
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 p-2">
          <span className="text-[10px] font-semibold text-[#8E6E7F] text-center line-clamp-2">{alt}</span>
          <span className="text-[11px] font-mono text-[#6C4F5E]">{sku || 'BARBIBASH'}</span>
        </div>
      )}
    </div>
  );
}

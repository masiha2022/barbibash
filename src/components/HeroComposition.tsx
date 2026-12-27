import { useState } from 'react';

const HERO_IMAGE = '/images/banners/hero.webp';

export function HeroComposition() {
  const [imgFailed, setImgFailed] = useState(false);
  const [retried, setRetried] = useState(false);
  const src = retried ? `${HERO_IMAGE}?r=1` : HERO_IMAGE;

  return (
    <div
      className="absolute inset-0 overflow-hidden bg-[#160D12]"
      aria-hidden="true"
    >
      {!imgFailed && (
        <img
          src={src}
          alt="کمپین فروشگاه تخصصی زیبایی و تناسب اندام باربی باش"
          decoding="async"
          fetchPriority="high"
          onError={() => {
            if (!retried) {
              setRetried(true);
            } else {
              setImgFailed(true);
            }
          }}
          className="w-full h-full object-cover object-[28%_center] animate-slow-zoom"
        />
      )}

      {/* Subtle fallback luxury ambient silk gradient if image fails */}
      {imgFailed && (
        <div className="w-full h-full bg-gradient-to-br from-[#42122A] via-[#210C1B] to-[#4A2037]" />
      )}

      {/* Dreamy rose-blush & lavender ambient light accents */}
      <div className="pointer-events-none absolute -top-20 right-10 w-80 h-80 rounded-full bg-[#F472B6]/35 blur-3xl animate-ambient-glow" />
      <div
        className="pointer-events-none absolute -bottom-24 left-12 w-96 h-96 rounded-full bg-[#C084FC]/28 blur-3xl animate-ambient-glow"
        style={{ animationDelay: '2.5s' }}
      />

      {/* Measured RTL editorial contrast scrim: keeps headline razor-sharp on the right while letting the dreamy rose silk glow on the left */}
      <div className="absolute inset-0 bg-gradient-to-l from-[#1C0915]/92 via-[#2B0F21]/68 to-[#1C0915]/18" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#1C0915]/55 via-transparent to-[#2D1024]/22" />
    </div>
  );
}

/**
 * پس‌زمینه هیرو — سازگار با موبایل (فوکوس تصویر + کنتراست متن)
 */
import { useState } from 'react';

const HERO_IMAGE = '/images/banners/hero.webp';

export function HeroComposition() {
  const [imgFailed, setImgFailed] = useState(false);
  const [retried, setRetried] = useState(false);
  const src = retried ? `${HERO_IMAGE}?r=1` : HERO_IMAGE;

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#160D12]" aria-hidden="true">
      {!imgFailed && (
        <img
          src={src}
          alt=""
          decoding="async"
          fetchPriority="high"
          onError={() => {
            if (!retried) setRetried(true);
            else setImgFailed(true);
          }}
          /* موبایل: فوکوس بالاتر/مرکز تا سوژه پایین نرود */
          className="w-full h-full object-cover object-[center_30%] sm:object-[28%_center] animate-slow-zoom"
        />
      )}

      {imgFailed && (
        <div className="w-full h-full bg-gradient-to-br from-[#42122A] via-[#210C1B] to-[#4A2037]" />
      )}

      <div className="pointer-events-none absolute -top-20 right-10 w-80 h-80 rounded-full bg-[#F472B6]/35 blur-3xl animate-ambient-glow" />
      <div
        className="pointer-events-none absolute -bottom-24 left-12 w-96 h-96 rounded-full bg-[#C084FC]/28 blur-3xl animate-ambient-glow"
        style={{ animationDelay: '2.5s' }}
      />

      {/* کنتراست قوی‌تر روی موبایل برای خوانایی تیتر */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#1C0915]/85 via-[#1C0915]/45 to-[#1C0915]/35 sm:bg-gradient-to-l sm:from-[#1C0915]/92 sm:via-[#2B0F21]/68 sm:to-[#1C0915]/18" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#1C0915]/50 via-transparent to-transparent" />
    </div>
  );
}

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
          /* موبایل: سوژه بیشتر به راست/بالا تا با متن RTL تداخل کمتر */
          className="w-full h-full object-cover object-[70%_20%] sm:object-[28%_center] animate-slow-zoom"
        />
      )}
      {imgFailed && (
        <div className="w-full h-full bg-gradient-to-br from-[#42122A] via-[#210C1B] to-[#4A2037]" />
      )}
      {/* گرادیان قوی‌تر سمت متن (راست در RTL = شروع متن) */}
      <div className="absolute inset-0 bg-gradient-to-l from-[#1C0915]/92 via-[#1C0915]/55 to-[#1C0915]/15 sm:from-[#1C0915]/90 sm:via-[#2B0F21]/55 sm:to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#1C0915]/75 via-transparent to-[#1C0915]/25" />
    </div>
  );
}

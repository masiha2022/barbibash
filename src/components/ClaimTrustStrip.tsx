/**
 * نوار اعتماد — یک ردیف رونده (مارquee) از چپ به راست
 * همه ۵ ادعا به ترتیب دیده می‌شوند
 */
import { memo } from 'react';
import { BadgeCheck, RotateCcw, ShieldCheck, Truck, Sparkles } from 'lucide-react';

const CLAIMS = [
  { icon: ShieldCheck, title: 'بدون عوارض' },
  { icon: RotateCcw, title: 'بدون بازگشت وزن' },
  { icon: BadgeCheck, title: 'ضمانت اصالت' },
  { icon: Sparkles, title: 'بهترین قیمت' },
  { icon: Truck, title: 'ارسال سراسر کشور' },
] as const;

function ClaimPill({
  Icon,
  title,
}: {
  Icon: (typeof CLAIMS)[number]['icon'];
  title: string;
}) {
  return (
    <div className="inline-flex items-center gap-1.5 rounded-full border border-[#F1DBE4] dark:border-[#3A2233] bg-[#FFF7FA] dark:bg-[#190E16] px-3 py-1.5 shrink-0">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#C62872] to-[#F04E98] text-white">
        <Icon className="h-3 w-3" aria-hidden />
      </span>
      <span className="text-[11px] sm:text-xs font-bold text-[#2A1320] dark:text-white whitespace-nowrap">
        {title}
      </span>
    </div>
  );
}

export const ClaimTrustStrip = memo(function ClaimTrustStrip({ className = '' }: { className?: string }) {
  // دو بار تکرار برای حلقه بی‌نهایت نرم
  const track = [...CLAIMS, ...CLAIMS];

  return (
    <section
      className={`border-y border-[#F1DBE4] dark:border-[#3A2233] bg-white dark:bg-[#1E111A] overflow-hidden ${className}`}
      aria-label="مزایای خرید از باربی باش"
    >
      <div className="relative py-2.5 sm:py-3">
        {/* محو لبه‌ها */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-8 sm:w-12 z-10 bg-gradient-to-r from-white dark:from-[#1E111A] to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-8 sm:w-12 z-10 bg-gradient-to-l from-white dark:from-[#1E111A] to-transparent" />

        <div className="claims-marquee flex w-max gap-2.5 sm:gap-3" dir="ltr">
          {track.map(({ icon: Icon, title }, i) => (
            <ClaimPill key={`${title}-${i}`} Icon={Icon} title={title} />
          ))}
        </div>
      </div>

      <style>{`
        @keyframes claims-marquee-ltr {
          0% { transform: translateX(-50%); }
          100% { transform: translateX(0); }
        }
        .claims-marquee {
          animation: claims-marquee-ltr 28s linear infinite;
          will-change: transform;
        }
        .claims-marquee:hover {
          animation-play-state: paused;
        }
        @media (prefers-reduced-motion: reduce) {
          .claims-marquee {
            animation: none;
            flex-wrap: wrap;
            justify-content: center;
            width: 100%;
            max-width: 100%;
            padding: 0 0.75rem;
          }
        }
      `}</style>
    </section>
  );
});

export default ClaimTrustStrip;

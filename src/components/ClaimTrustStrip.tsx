/**
 * موبایل: مارquee از حالت پُر شروع می‌شود — بدون فضای خالی
 * تکنیک: دو کپی یکسان + انیمیشن 0 → -50% (حلقه بی‌نقص)
 * دسکتاپ: گرید ثابت بدون انیمیشن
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

const CLAIMS_DESKTOP = [
  { icon: ShieldCheck, title: 'بدون عوارض', sub: 'فرمول گیاهی انتخاب‌شده' },
  { icon: RotateCcw, title: 'بدون بازگشت وزن', sub: 'همراه برنامه مصرف منظم' },
  { icon: BadgeCheck, title: 'ضمانت اصالت کالا', sub: 'پلمپ و قابل استعلام' },
  { icon: Sparkles, title: 'تضمین بهترین قیمت', sub: 'فروش مستقیم رقابتی' },
  { icon: Truck, title: 'ارسال سراسر کشور', sub: 'ثبت سفارش از واتساپ' },
] as const;

function Pill({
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
      <span className="text-[11px] font-bold text-[#2A1320] dark:text-white whitespace-nowrap">
        {title}
      </span>
    </div>
  );
}

function MarqueeTrack() {
  // دقیقاً ۲ کپی یکسان → وقتی -50% جابه‌جا شد، کپی دوم جای کپی اول را می‌گیرد
  const items = [...CLAIMS, ...CLAIMS];
  return (
    <div className="bb-marquee-track flex w-max gap-2" dir="ltr" aria-hidden={false}>
      {items.map(({ icon: Icon, title }, i) => (
        <Pill key={`${title}-${i}`} Icon={Icon} title={title} />
      ))}
    </div>
  );
}

export const ClaimTrustStrip = memo(function ClaimTrustStrip({ className = '' }: { className?: string }) {
  return (
    <section
      className={`border-y border-[#F1DBE4] dark:border-[#3A2233] bg-white dark:bg-[#1E111A] ${className}`}
      aria-label="مزایای خرید از باربی باش"
    >
      {/* موبایل: شروع از حالت پُر، حرکت پیوسته، بدون گپ */}
      <div className="sm:hidden relative overflow-hidden py-2.5">
        <div className="bb-marquee-viewport">
          <MarqueeTrack />
        </div>

        <style>{`
          .bb-marquee-viewport {
            overflow: hidden;
            width: 100%;
          }
          /* از 0 شروع می‌شود (محتوا همین حالا دیده می‌شود)
             تا -50% (نیمهٔ اول خارج، نیمهٔ دوم دقیقاً جای آن) */
          @keyframes bb-marquee-seamless {
            from { transform: translate3d(0, 0, 0); }
            to   { transform: translate3d(-50%, 0, 0); }
          }
          .bb-marquee-track {
            animation: bb-marquee-seamless 18s linear infinite;
            will-change: transform;
            backface-visibility: hidden;
          }
          /* مکث کوتاه روی لمس/هاور اختیاری */
          .bb-marquee-viewport:active .bb-marquee-track {
            animation-play-state: paused;
          }
          @media (prefers-reduced-motion: reduce) {
            .bb-marquee-track {
              animation: none;
              flex-wrap: wrap;
              justify-content: center;
              width: 100%;
              max-width: 100%;
              padding: 0 0.5rem;
              row-gap: 0.35rem;
            }
          }
        `}</style>
      </div>

      {/* دسکتاپ: ثابت */}
      <div className="hidden sm:block max-w-7xl mx-auto px-6 lg:px-10 py-5">
        <div className="grid grid-cols-3 lg:grid-cols-5 gap-3 lg:gap-4">
          {CLAIMS_DESKTOP.map(({ icon: Icon, title, sub }) => (
            <div
              key={title}
              className="flex items-start gap-3 rounded-2xl border border-[#F8E9F0] dark:border-[#3A2233] bg-[#FFF7FA]/80 dark:bg-[#190E16]/40 px-3.5 py-3"
            >
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#C62872] to-[#F04E98] text-white">
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#2A1320] dark:text-white leading-tight">{title}</p>
                <p className="text-[11px] text-[#6C4F5E] dark:text-[#C0B1B8] mt-0.5 leading-snug">{sub}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
});

export default ClaimTrustStrip;

/**
 * نوار اعتماد ریسپانسیو
 * موبایل: ۲ ردیف (۳+۲) | md: ۳ ستون | lg: ۵ ستون یک ردیف
 */
import { memo } from 'react';
import { BadgeCheck, RotateCcw, ShieldCheck, Truck, Sparkles } from 'lucide-react';

const CLAIMS = [
  { icon: ShieldCheck, title: 'بدون عوارض', sub: 'فرمول گیاهی انتخاب‌شده' },
  { icon: RotateCcw, title: 'بدون بازگشت وزن', sub: 'همراه برنامه مصرف منظم' },
  { icon: BadgeCheck, title: 'ضمانت اصالت کالا', sub: 'پلمپ و قابل استعلام' },
  { icon: Sparkles, title: 'تضمین بهترین قیمت', sub: 'فروش مستقیم رقابتی' },
  { icon: Truck, title: 'ارسال سراسر کشور', sub: 'ثبت سفارش از واتساپ' },
] as const;

export const ClaimTrustStrip = memo(function ClaimTrustStrip({ className = '' }: { className?: string }) {
  return (
    <section
      className={`border-y border-[#F1DBE4] dark:border-[#3A2233] bg-white dark:bg-[#1E111A] content-visibility-auto ${className}`}
      aria-label="مزایای خرید از باربی باش"
    >
      {/* موبایل: ۳ + ۲ */}
      <div className="sm:hidden px-3 py-2.5">
        <div className="grid grid-cols-3 gap-2">
          {CLAIMS.slice(0, 3).map(({ icon: Icon, title }) => (
            <ClaimChip key={title} Icon={Icon} title={title} />
          ))}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 max-w-[72%] mx-auto">
          {CLAIMS.slice(3).map(({ icon: Icon, title }) => (
            <ClaimChip key={title} Icon={Icon} title={title} />
          ))}
        </div>
      </div>

      {/* تبلت و دسکتاپ */}
      <div className="hidden sm:block max-w-7xl mx-auto px-6 lg:px-10 py-5 lg:py-6">
        <div className="grid grid-cols-3 lg:grid-cols-5 gap-3 lg:gap-4">
          {CLAIMS.map(({ icon: Icon, title, sub }) => (
            <div
              key={title}
              className="flex items-start gap-3 rounded-2xl border border-[#F8E9F0] dark:border-[#3A2233] bg-[#FFF7FA]/80 dark:bg-[#190E16]/40 px-3.5 py-3 lg:px-4 lg:py-3.5 transition-colors hover:border-[#E8B4C8]/80"
            >
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#C62872] to-[#F04E98] text-white shadow-sm shadow-[#C62872]/25">
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#2A1320] dark:text-white leading-tight">
                  {title}
                </p>
                <p className="text-[11px] text-[#6C4F5E] dark:text-[#C0B1B8] mt-0.5 leading-snug">
                  {sub}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
});

function ClaimChip({
  Icon,
  title,
}: {
  Icon: (typeof CLAIMS)[number]['icon'];
  title: string;
}) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-xl border border-[#F1DBE4] dark:border-[#3A2233] bg-[#FFF7FA] dark:bg-[#190E16] px-1.5 py-2 text-center">
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#C62872] to-[#F04E98] text-white">
        <Icon className="h-3.5 w-3.5" aria-hidden />
      </span>
      <span className="text-[10px] font-bold text-[#2A1320] dark:text-white leading-tight">{title}</span>
    </div>
  );
}

export default ClaimTrustStrip;

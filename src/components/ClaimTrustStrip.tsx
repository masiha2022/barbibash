/**
 * نوار ادعاهای فروش (هم‌تراز پیام‌های رایج بازار لاغری)
 */
import { memo } from 'react';
import { BadgeCheck, RotateCcw, ShieldCheck, Truck, Sparkles } from 'lucide-react';

const CLAIMS = [
  { icon: ShieldCheck, title: 'بدون عوارض', sub: 'فرمول گیاهی انتخاب‌شده' },
  { icon: RotateCcw, title: 'بدون بازگشت وزن', sub: 'همراه برنامه مصرف منظم' },
  { icon: BadgeCheck, title: 'ضمانت اصالت کالا', sub: 'بسته‌بندی پلمپ و قابل استعلام' },
  { icon: Sparkles, title: 'تضمین بهترین قیمت', sub: 'قیمت رقابتی فروش مستقیم' },
  { icon: Truck, title: 'ارسال سراسر کشور', sub: 'ثبت سفارش از واتساپ' },
] as const;

export const ClaimTrustStrip = memo(function ClaimTrustStrip({ className = '' }: { className?: string }) {
  return (
    <section
      className={`border-y border-[#F1DBE4] dark:border-[#3A2233] bg-white dark:bg-[#1E111A] ${className}`}
      aria-label="مزایای خرید از باربی باش"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-10 py-4 sm:py-5">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {CLAIMS.map(({ icon: Icon, title, sub }) => (
            <div
              key={title}
              className="flex items-start gap-2.5 rounded-xl border border-[#F8E9F0] dark:border-[#3A2233] bg-[#FFF7FA]/80 dark:bg-[#190E16]/40 px-3 py-2.5"
            >
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#C62872] to-[#F04E98] text-white shadow-sm shadow-[#C62872]/30">
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-extrabold text-[#2A1320] dark:text-white leading-tight">
                  {title}
                </p>
                <p className="text-[10px] sm:text-[11px] text-[#6C4F5E] dark:text-[#C0B1B8] mt-0.5 leading-snug">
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

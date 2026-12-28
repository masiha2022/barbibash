/**
 * موبایل: جمله ثابت (به‌جای مارquee متحرک)
 * دسکتاپ: گرید ثابت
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

/** جمله ثابت برای موبایل — بدون انیمیشن و اسکرول */
function MobileFixedSentence() {
  return (
    <div className="px-4 py-2.5 text-center">
      <p className="text-[11px] sm:text-xs font-semibold text-[#2A1320] dark:text-white leading-relaxed">
        بدون عوارض · بدون بازگشت وزن · ضمانت اصالت · بهترین قیمت · ارسال سراسر کشور
      </p>
    </div>
  );
}

export const ClaimTrustStrip = memo(function ClaimTrustStrip({ className = '' }: { className?: string }) {
  return (
    <section
      className={`border-y border-[#F1DBE4] dark:border-[#3A2233] bg-white dark:bg-[#1E111A] ${className}`}
      aria-label="مزایای خرید از باربی باش"
    >
      {/* موبایل: جمله ثابت */}
      <div className="sm:hidden">
        <MobileFixedSentence />
      </div>

      {/* دسکتاپ: گرید */}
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

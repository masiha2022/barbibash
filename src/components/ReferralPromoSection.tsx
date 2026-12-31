/**
 * بخش واضح معرفی طرح معرف + دکمه ثبت‌نام
 * مسیر: src/components/ReferralPromoSection.tsx
 */
import { Gift, Percent, Share2, UserPlus } from 'lucide-react';

interface Props {
  onRegister: () => void;
  onDashboard?: () => void;
  brandName?: string;
}

export function ReferralPromoSection({
  onRegister,
  onDashboard,
  brandName = 'باربی باش',
}: Props) {
  return (
    <section
      className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-10 py-8 sm:py-10"
      aria-labelledby="referral-promo-title"
      dir="rtl"
    >
      <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-[#F1DBE4] dark:border-[#3A2233] bg-gradient-to-l from-[#C62872] via-[#D63A82] to-[#EC4899] text-white shadow-lg shadow-[#C62872]/25">
        <div className="absolute -left-10 -top-10 w-40 h-40 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="absolute -right-8 bottom-0 w-32 h-32 rounded-full bg-black/10 blur-2xl pointer-events-none" />

        <div className="relative p-5 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-center gap-6 lg:gap-10">
          <div className="flex-1 space-y-3">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white/20 rounded-full px-3 py-1 w-fit">
              <Gift className="w-3.5 h-3.5" aria-hidden />
              طرح معرفی دوستان
            </p>
            <h2 id="referral-promo-title" className="text-xl sm:text-2xl lg:text-3xl font-bold leading-snug">
              با هر نفر که معرفی کنید، ۱٪ تخفیف بگیرید
            </h2>
            <p className="text-sm sm:text-[15px] text-white/90 leading-relaxed max-w-xl">
              در {brandName} عضو شوید، کد معرف اختصاصی و پست آماده دریافت کنید و لینک خود را در
              واتساپ، تلگرام یا اینستاگرام به اشتراک بگذارید. هر ثبت‌نام موفق با کد شما = ۱٪ تخفیف بیشتر
              (تا سقف تعیین‌شده).
            </p>

            <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs sm:text-sm">
              <li className="flex items-center gap-2 bg-white/15 rounded-xl px-3 py-2">
                <UserPlus className="w-4 h-4 shrink-0" aria-hidden />
                ثبت‌نام رایگان
              </li>
              <li className="flex items-center gap-2 bg-white/15 rounded-xl px-3 py-2">
                <Share2 className="w-4 h-4 shrink-0" aria-hidden />
                اشتراک لینک شخصی
              </li>
              <li className="flex items-center gap-2 bg-white/15 rounded-xl px-3 py-2">
                <Percent className="w-4 h-4 shrink-0" aria-hidden />
                ۱٪ تخفیف به ازای هر نفر
              </li>
            </ul>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 w-full sm:w-auto lg:w-56 shrink-0">
            <button
              type="button"
              onClick={onRegister}
              className="w-full min-h-[48px] px-5 rounded-xl bg-white text-[#C62872] text-sm font-bold shadow-md hover:bg-[#FFF7FA] active:scale-[0.98] transition"
            >
              ثبت‌نام و دریافت کد معرف
            </button>
            {onDashboard && (
              <button
                type="button"
                onClick={onDashboard}
                className="w-full min-h-[44px] px-5 rounded-xl border-2 border-white/80 text-white text-sm font-semibold hover:bg-white/10 active:scale-[0.98] transition"
              >
                داشبورد و پست من
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default ReferralPromoSection;

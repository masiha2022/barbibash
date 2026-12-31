/**
 * بنر معرفی طرح — مناسب زیر هیرو / بالای محصولات
 */
import { Gift, Percent, Share2, UserPlus } from 'lucide-react';

interface Props {
  onRegister: () => void;
  onLogin: () => void;
  onDashboard: () => void;
  brandName?: string;
}

export function ReferralPromoSection({ onRegister, onLogin, onDashboard, brandName = 'باربی باش' }: Props) {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-10 py-4 sm:py-6" aria-labelledby="referral-promo-title" dir="rtl">
      <div className="rounded-2xl border border-[#F1DBE4] dark:border-[#3A2233] bg-white dark:bg-[#1E111A] overflow-hidden shadow-sm">
        <div className="bg-gradient-to-l from-[#C62872] to-[#EC4899] px-4 py-3 sm:px-6 sm:py-4 text-white">
          <p className="text-[11px] font-semibold opacity-90 flex items-center gap-1.5">
            <Gift className="w-3.5 h-3.5" /> طرح معرفی دوستان
          </p>
          <h2 id="referral-promo-title" className="text-lg sm:text-xl font-bold mt-1">
            هر معرفی موفق = ۱٪ تخفیف برای شما
          </h2>
          <p className="text-xs sm:text-sm text-white/90 mt-1.5 leading-relaxed max-w-2xl">
            در {brandName} ثبت‌نام کنید، کد و پیام تبلیغاتی آماده بگیرید و لینک خود را به اشتراک بگذارید.
            وقتی دوستان‌تان با کد شما عضو شوند، تخفیف شما بیشتر می‌شود.
          </p>
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] sm:text-xs text-[#6C4F5E] dark:text-[#C0B1B8]">
          <div className="flex items-center gap-2 rounded-xl bg-[#FFF7FA] dark:bg-[#190E16] px-3 py-2.5">
            <UserPlus className="w-4 h-4 text-[#C62872] shrink-0" />
            ثبت‌نام و دریافت کد اختصاصی
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-[#FFF7FA] dark:bg-[#190E16] px-3 py-2.5">
            <Share2 className="w-4 h-4 text-[#C62872] shrink-0" />
            ارسال پیام آماده‌شده
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-[#FFF7FA] dark:bg-[#190E16] px-3 py-2.5">
            <Percent className="w-4 h-4 text-[#C62872] shrink-0" />
            ۱٪ تخفیف به ازای هر نفر
          </div>
        </div>

        <div className="px-4 pb-4 sm:px-5 sm:pb-5 flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            onClick={onRegister}
            className="flex-1 min-h-[48px] rounded-xl bg-[#C62872] text-white text-sm font-bold"
          >
            ثبت‌نام و دریافت کد
          </button>
          <button
            type="button"
            onClick={onLogin}
            className="flex-1 min-h-[44px] rounded-xl border border-[#F1DBE4] dark:border-[#3A2233] text-sm font-semibold text-[#2A1320] dark:text-white"
          >
            ورود
          </button>
          <button
            type="button"
            onClick={onDashboard}
            className="flex-1 min-h-[44px] rounded-xl border border-[#C62872] text-[#C62872] text-sm font-semibold"
          >
            داشبورد و پست من
          </button>
        </div>
      </div>
    </section>
  );
}

export default ReferralPromoSection;

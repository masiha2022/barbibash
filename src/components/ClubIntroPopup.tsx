/**
 * پاپ‌آپ معرفی باشگاه مشتریان / طرح معرفی
 * یک‌بار در هر مرورگر (تا وقتی کاربر ببندد)
 */
import { useEffect, useState } from 'react';
import { Gift, X } from 'lucide-react';
import { getSession, hasSeenClubPopup, markClubPopupSeen } from '../utils/referral';

interface Props {
  enabled?: boolean;
  onJoin: () => void;
  /** تأخیر نمایش به میلی‌ثانیه */
  delayMs?: number;
}

export function ClubIntroPopup({ enabled = true, onJoin, delayMs = 12000 }: Props) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    if (hasSeenClubPopup()) return;
    if (getSession()) return; // قبلاً وارد شده
    const t = window.setTimeout(() => setOpen(true), delayMs);
    return () => clearTimeout(t);
  }, [enabled, delayMs]);

  if (!open) return null;

  const close = () => {
    markClubPopupSeen();
    setOpen(false);
  };

  return (
    <div className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4" role="dialog" aria-modal="true">
      <div
        className="relative w-full sm:max-w-sm bg-white dark:bg-[#1E111A] rounded-t-2xl sm:rounded-2xl p-5 shadow-2xl pb-[max(1.25rem,env(safe-area-inset-bottom))]"
        dir="rtl"
      >
        <button type="button" onClick={close} className="absolute top-3 left-3 p-2 rounded-full hover:bg-[#FFF7FA]" aria-label="بستن">
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-[#C62872] mb-2">
          <Gift className="w-5 h-5" />
          <span className="text-xs font-bold">باشگاه مشتریان باربی‌باش</span>
        </div>
        <h2 className="text-lg font-bold text-[#2A1320] dark:text-white mb-2">هر دوست = ۱٪ تخفیف بیشتر</h2>
        <p className="text-sm text-[#6C4F5E] dark:text-[#C0B1B8] leading-relaxed mb-4">
          عضو شوید، کد معرف بگیرید و پیام آماده‌شده را برای دوستان بفرستید. با هر عضویت موفق از لینک شما، تخفیف‌تان
          بیشتر می‌شود.
        </p>
        <button
          type="button"
          onClick={() => {
            markClubPopupSeen();
            setOpen(false);
            onJoin();
          }}
          className="w-full h-12 rounded-xl bg-[#C62872] text-white text-sm font-bold"
        >
          ورود / عضویت در باشگاه
        </button>
        <button type="button" onClick={close} className="w-full mt-2 h-10 text-xs text-[#9A7A88]">
          فعلاً نه
        </button>
      </div>
    </div>
  );
}

export default ClubIntroPopup;

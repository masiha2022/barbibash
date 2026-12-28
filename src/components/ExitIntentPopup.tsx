/**
 * پاپ‌آپ تخفیف / Exit Intent — سازگار با App.tsx و موبایل
 * props هم با نسخه قدیمی و هم با App فعلی کار می‌کند.
 */
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

export interface ExitIntentPopupProps {
  /** شماره فقط رقم (9893...) — از App */
  phone?: string;
  /** فعال بودن پاپ‌آپ */
  enabled?: boolean;
  /** متن تخفیف از App */
  discountText?: string;
  /** درصد (نسخه قدیمی) */
  discountPercent?: number;
  whatsappNumber?: string;
  onClose?: () => void;
  onAccept?: () => void;
}

function openWhatsApp(phoneDigits: string, text: string) {
  const phone = phoneDigits.replace(/\D/g, '');
  const url = `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
  // موبایل: همان تب / intent پایدارتر از window.open+_blank
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  if (isMobile) {
    window.location.href = url;
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

export function ExitIntentPopup({
  phone,
  enabled = true,
  discountText,
  discountPercent = 5,
  whatsappNumber,
  onClose,
  onAccept,
}: ExitIntentPopupProps) {
  const [visible, setVisible] = useState(false);

  const waPhone = (phone || whatsappNumber || '989307167748').replace(/\D/g, '');
  const percentLabel =
    discountText ||
    `${discountPercent}٪ تخفیف ویژه برای سفارش امروز`;

  const close = () => {
    setVisible(false);
    sessionStorage.setItem('exit_intent_shown', '1');
    onClose?.();
  };

  useEffect(() => {
    if (!enabled) return;
    if (sessionStorage.getItem('exit_intent_shown')) return;

    const show = () => {
      if (sessionStorage.getItem('exit_intent_shown')) return;
      setVisible(true);
      sessionStorage.setItem('exit_intent_shown', '1');
    };

    const handleMouseLeave = (e: MouseEvent) => {
      if (e.clientY <= 0) show();
    };

    let removeMouse = () => {};
    if (window.matchMedia('(pointer: fine)').matches) {
      document.addEventListener('mouseleave', handleMouseLeave);
      removeMouse = () => document.removeEventListener('mouseleave', handleMouseLeave);
    }

    // موبایل: بعد از ~25 ثانیه یک‌بار (نه خیلی دیر)
    const mobileTimer = window.setTimeout(() => {
      if (window.innerWidth < 768) show();
    }, 25000);

    return () => {
      removeMouse();
      clearTimeout(mobileTimer);
    };
  }, [enabled]);

  if (!enabled || !visible) return null;

  const accept = () => {
    onAccept?.();
    const msg = `سلام، می‌خوام از پیشنهاد «${percentLabel}» استفاده کنم و سفارش ثبت کنم.`;
    openWhatsApp(waPhone, msg);
    close();
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      onClick={close}
      role="dialog"
      aria-modal="true"
      aria-labelledby="exit-intent-title"
    >
      <div
        className="relative bg-white dark:bg-[#1E111A] rounded-t-2xl sm:rounded-2xl max-w-sm w-full p-6 text-center shadow-2xl pb-[max(1.5rem,env(safe-area-inset-bottom))]"
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={close}
          className="absolute top-3 left-3 p-2 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 min-w-[44px] min-h-[44px] flex items-center justify-center"
          aria-label="بستن"
        >
          <X size={18} />
        </button>

        <div className="text-4xl mb-3" aria-hidden>
          🎁
        </div>
        <h2 id="exit-intent-title" className="text-lg font-bold text-[#2A1320] dark:text-white mb-2">
          یک پیشنهاد ویژه
        </h2>
        <p className="text-sm text-[#6C4F5E] dark:text-[#C0B1B8] leading-relaxed mb-5">
          {percentLabel}
          <br />
          همین الان از واتساپ ثبت سفارش کن تا اعمال شود.
        </p>

        <button
          type="button"
          onClick={accept}
          className="w-full py-3.5 rounded-xl bg-[#C62872] text-white font-semibold text-sm min-h-[48px] touch-manipulation active:scale-[0.98]"
        >
          دریافت پیشنهاد و گفتگو در واتساپ
        </button>

        <button
          type="button"
          onClick={close}
          className="mt-3 w-full py-2 text-xs text-[#9A7A88] hover:underline min-h-[44px]"
        >
          فعلاً نه
        </button>
      </div>
    </div>
  );
}

export default ExitIntentPopup;

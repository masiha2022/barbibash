/**
 * پاپ‌آپ خروج (Exit Intent) – پیشنهاد تخفیف اضافی
 * مسیر پیشنهادی: src/components/ExitIntentPopup.tsx
 */
import { useState, useEffect } from 'react';
import { X } from 'lucide-react';

interface ExitIntentPopupProps {
  discountPercent?: number;
  onClose: () => void;
  onAccept: () => void;
  whatsappNumber?: string;
}

export function ExitIntentPopup({
  discountPercent = 5,
  onClose,
  onAccept,
  whatsappNumber = '989307167748',
}: ExitIntentPopupProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Only show once per session
    if (sessionStorage.getItem('exit_intent_shown')) return;

    const handleMouseLeave = (e: MouseEvent) => {
      if (e.clientY <= 0) {
        setVisible(true);
        sessionStorage.setItem('exit_intent_shown', '1');
      }
    };

    // Desktop only
    if (window.matchMedia('(pointer: fine)').matches) {
      document.addEventListener('mouseleave', handleMouseLeave);
    }

    // Mobile: after 40s idle or back button simulation (simple timeout fallback)
    const mobileTimer = setTimeout(() => {
      if (!sessionStorage.getItem('exit_intent_shown') && window.innerWidth < 768) {
        setVisible(true);
        sessionStorage.setItem('exit_intent_shown', '1');
      }
    }, 45000);

    return () => {
      document.removeEventListener('mouseleave', handleMouseLeave);
      clearTimeout(mobileTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative bg-white rounded-2xl max-w-sm w-full p-6 text-center shadow-2xl"
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 left-3 p-1 rounded-full hover:bg-gray-100"
        >
          <X size={18} />
        </button>

        <div className="text-4xl mb-3">🎁</div>
        <h2 className="text-lg font-bold text-[#2A1320] mb-2">صبر کن!</h2>
        <p className="text-sm text-[#6C4F5E] leading-relaxed mb-4">
          قبل از رفتن، {discountPercent}٪ تخفیف اضافی روی سفارش بعدی‌ات بگیر.
          فقط کافی‌ست همین الان از طریق واتساپ ثبت سفارش کنی.
        </p>

        <button
          type="button"
          onClick={() => {
            onAccept();
            onClose();
            window.open(
              `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
                `سلام، کد تخفیف خروج ${discountPercent}٪ می‌خوام`
              )}`,
              '_blank'
            );
          }}
          className="w-full py-3 rounded-xl bg-[#C62872] text-white font-semibold text-sm
                     hover:bg-[#A91E5C] active:scale-[0.98] transition-all"
        >
          دریافت تخفیف {discountPercent}٪ و ثبت سفارش
        </button>

        <button
          type="button"
          onClick={onClose}
          className="mt-3 text-xs text-[#9A7A88] hover:underline"
        >
          نه ممنون، بعداً
        </button>
      </div>
    </div>
  );
}

export default ExitIntentPopup;
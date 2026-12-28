/**
 * پاپ‌آپ Exit-Intent
 * پوشش پیشنهاد: 34
 * نمایش هنگام قصد خروج کاربر از صفحه (دسکتاپ)
 */
import { useEffect, useState, memo } from 'react';
import { X, MessageCircle } from 'lucide-react';
import { trackEvent } from '../src/utils/tracking';

interface ExitIntentPopupProps {
  phone: string;
  enabled?: boolean;
  discountText?: string;
  onClose?: () => void;
}

export const ExitIntentPopup = memo(function ExitIntentPopup({
  phone,
  enabled = true,
  discountText = '۵٪ تخفیف ویژه برای سفارش امروز',
  onClose,
}: ExitIntentPopupProps) {
  const [show, setShow] = useState(false);
  const [shownOnce, setShownOnce] = useState(false);

  useEffect(() => {
    if (!enabled || shownOnce) return;

    const handleMouseLeave = (e: MouseEvent) => {
      if (e.clientY <= 0 && !shownOnce) {
        setShow(true);
        setShownOnce(true);
        trackEvent('exit_intent_shown');
      }
    };

    // فقط دسکتاپ
    if (window.matchMedia('(pointer: fine)').matches) {
      document.addEventListener('mouseout', handleMouseLeave);
    }

    return () => document.removeEventListener('mouseout', handleMouseLeave);
  }, [enabled, shownOnce]);

  const handleClose = () => {
    setShow(false);
    onClose?.();
  };

  const handleWhatsApp = () => {
    trackEvent('exit_intent_whatsapp_click');
    const msg = encodeURIComponent(
      `سلام، می‌خوام از تخفیف ویژه باربی باش استفاده کنم.\n${discountText}`
    );
    window.open(`https://wa.me/${phone.replace(/\D/g, '')}?text=${msg}`, '_blank');
    handleClose();
  };

  if (!show) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 animate-fade-in"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="exit-intent-title"
    >
      <div
        className="relative w-full max-w-sm bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl p-6 text-center space-y-4 animate-panel-rise"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={handleClose}
          className="absolute top-3 left-3 p-1.5 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800"
          aria-label="بستن"
        >
          <X className="w-5 h-5 text-zinc-500" />
        </button>

        <div className="text-4xl">👋</div>
        <h2
          id="exit-intent-title"
          className="text-lg font-bold text-zinc-900 dark:text-white"
        >
          صبر کن!
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          قبل از رفتن، از{' '}
          <span className="font-semibold text-rose-600">{discountText}</span>{' '}
          استفاده کن.
        </p>

        <button
          onClick={handleWhatsApp}
          className="w-full flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#20bd5a] text-white font-medium py-3 rounded-xl transition-colors"
        >
          <MessageCircle className="w-5 h-5" />
          دریافت تخفیف در واتساپ
        </button>

        <button
          onClick={handleClose}
          className="text-xs text-zinc-400 hover:text-zinc-600"
        >
          نه ممنون، ادامه می‌دم
        </button>
      </div>
    </div>
  );
});

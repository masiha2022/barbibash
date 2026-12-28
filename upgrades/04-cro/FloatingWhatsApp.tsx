import { MessageCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { trackEvent } from '../utils/tracking';

interface FloatingWhatsAppProps {
  phone: string;
  defaultMessage?: string;
  brandName?: string;
  cartCount?: number;
  cartTotal?: number;
}

/**
 * دکمه شناور واتساپ پیشرفته
 * - ردیابی generate_lead
 * - پیام پیش‌فرض هوشمند بر اساس صفحه و سبد
 * - انیمیشن ملایم + pulse
 * - پشتیبانی از safe-area
 */
export function FloatingWhatsApp({
  phone,
  defaultMessage = 'سلام، می‌خوام در مورد محصولات باربی باش مشاوره بگیرم',
  brandName = 'باربی باش',
  cartCount = 0,
  cartTotal = 0,
}: FloatingWhatsAppProps) {
  const [visible, setVisible] = useState(false);
  const [pulse, setPulse] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 1800);
    const pulseTimer = setTimeout(() => setPulse(false), 8000);
    return () => {
      clearTimeout(timer);
      clearTimeout(pulseTimer);
    };
  }, []);

  const handleClick = () => {
    trackEvent('generate_lead', {
      method: 'whatsapp_floating',
      page: window.location.pathname,
      cart_items: cartCount,
      cart_value: cartTotal,
    });

    const source = new URLSearchParams(window.location.search).get('utm_source') || 'website';
    const pageTitle = document.title || brandName;

    let message = defaultMessage;
    if (cartCount > 0) {
      message = `سلام، سبد خرید من شامل ${cartCount} محصول به ارزش تقریبی ${cartTotal.toLocaleString('fa-IR')} تومان است. لطفاً برای نهایی کردن سفارش راهنمایی کنید.`;
    }

    const fullMessage = encodeURIComponent(
      `${message}\n\n📄 صفحه: ${pageTitle}\n🔗 منبع: ${source}\n🌐 دامنه: ${window.location.hostname}`
    );

    const url = `https://wa.me/${phone}?text=${fullMessage}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  if (!visible) return null;

  return (
    <button
      onClick={handleClick}
      aria-label="مشاوره و ثبت سفارش در واتساپ"
      className={`
        fixed bottom-5 left-5 z-[60]
        flex items-center gap-2
        bg-[#25D366] hover:bg-[#20BD5A]
        text-white font-medium
        rounded-full shadow-lg shadow-green-500/30
        px-4 py-3.5
        transition-all duration-300
        hover:scale-105 active:scale-95
        ${pulse ? 'animate-bounce' : ''}
        pb-[max(0.875rem,env(safe-area-inset-bottom))]
      `}
    >
      <MessageCircle className="w-6 h-6" strokeWidth={2} />
      <span className="hidden sm:inline text-sm">
        {cartCount > 0 ? `سفارش (${cartCount})` : 'مشاوره رایگان'}
      </span>
      {cartCount > 0 && (
        <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
          {cartCount}
        </span>
      )}
    </button>
  );
}

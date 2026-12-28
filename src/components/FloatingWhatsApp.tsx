import { MessageCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { trackEvent } from '../utils/tracking';

interface CartLine {
  name: string;
  quantity: number;
  variantLabel?: string;
}

interface FloatingWhatsAppProps {
  phone: string;
  defaultMessage?: string;
  brandName?: string;
  cartCount?: number;
  cartTotal?: number;
  /** لیست محصولات سبد برای نمایش نام و تعداد در پیام */
  cartLines?: CartLine[];
}

/**
 * دکمه شناور واتساپ
 * پیام محاوره‌ای + نام و تعداد محصولات سبد
 */
export function FloatingWhatsApp({
  phone,
  defaultMessage = 'سلام، می‌خوام در مورد محصولات مشاوره بگیرم',
  brandName = 'باربی باش',
  cartCount = 0,
  cartTotal = 0,
  cartLines = [],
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

    let message = defaultMessage;

    if (cartCount > 0 && cartLines.length > 0) {
      const lines = cartLines
        .map((l) => {
          const label = l.variantLabel ? `${l.name} (${l.variantLabel})` : l.name;
          return l.quantity > 1 ? `${label} × ${l.quantity}` : label;
        })
        .join('\n• ');

      const totalText =
        cartTotal > 0 ? `\nجمع حدودی: ${cartTotal.toLocaleString('fa-IR')} تومان` : '';

      message = `سلام، اینارو می‌خوام سفارش بدم:\n• ${lines}${totalText}\nلطفاً راهنمایی کنید.`;
    } else if (cartCount > 0) {
      message = `سلام، سبدم ${cartCount} تا محصول داره. می‌خوام سفارش بدم.`;
    }

    const url = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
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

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
  cartLines?: CartLine[];
}

function toPersianDigits(n: number | string): string {
  return String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function quantityText(q: number): string {
  if (q === 1) return 'یک عدد';
  return `${toPersianDigits(q)} عدد`;
}

/**
 * دکمه شناور واتساپ
 * پیام محاوره‌ای با نام، تعداد و درخواست کارت + هزینه ارسال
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
      const items = cartLines.map((l) => {
        const name = l.variantLabel ? `${l.name} (${l.variantLabel})` : l.name;
        return `${quantityText(l.quantity)} ${name}`;
      });

      let itemsText = '';
      if (items.length === 1) {
        itemsText = items[0];
      } else if (items.length === 2) {
        itemsText = `${items[0]}\nو ${items[1]}`;
      } else {
        itemsText =
          items.slice(0, -1).join('\n') +
          '\nو ' +
          items[items.length - 1];
      }

      const totalText =
        cartTotal > 0
          ? `\nقابل پرداخت: ${toPersianDigits(cartTotal.toLocaleString('fa-IR'))} تومان`
          : '';

      message = `سلام، اینارو می‌خوام سفارش بدم:\n${itemsText}${totalText}\nلطفاً شماره کارت بدید و با هزینه ارسال چقدر واریز کنم.`;
    } else if (cartCount > 0) {
      message = `سلام، سبدم ${toPersianDigits(cartCount)} تا محصول داره. می‌خوام سفارش بدم.\nلطفاً شماره کارت بدید و با هزینه ارسال چقدر واریز کنم.`;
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
        {cartCount > 0 ? `سفارش (${toPersianDigits(cartCount)})` : 'مشاوره رایگان'}
      </span>
      {cartCount > 0 && (
        <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
          {toPersianDigits(cartCount)}
        </span>
      )}
    </button>
  );
}

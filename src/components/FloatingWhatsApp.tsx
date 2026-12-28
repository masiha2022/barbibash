/**
 * دکمه شناور واتساپ — باز شدن پایدار روی موبایل (بدون بستن عجیب مرورگر)
 */
import { MessageCircle } from 'lucide-react';
import { useEffect, useMemo, useState, memo } from 'react';
import { trackEvent } from '../utils/tracking';

interface CartLine {
  name: string;
  quantity: number;
  variantLabel?: string;
  price?: number;
}

interface FloatingWhatsAppProps {
  phone: string;
  defaultMessage?: string;
  brandName?: string;
  cartCount?: number;
  cartTotal?: number;
  cartLines?: CartLine[];
  currentPage?: 'home' | 'product' | 'cart' | 'article' | 'other';
  productName?: string;
}

function toPersianDigits(n: number | string): string {
  return String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function quantityText(q: number): string {
  if (q === 1) return 'یک عدد';
  return `${toPersianDigits(q)} عدد`;
}

function formatPrice(n: number): string {
  return new Intl.NumberFormat('fa-IR').format(n);
}

export const FloatingWhatsApp = memo(function FloatingWhatsApp({
  phone,
  defaultMessage = 'سلام، می‌خوام در مورد محصولات باربی باش مشاوره بگیرم.',
  brandName = 'باربی باش',
  cartCount = 0,
  cartTotal = 0,
  cartLines = [],
  currentPage = 'other',
  productName,
}: FloatingWhatsAppProps) {
  const [visible, setVisible] = useState(false);
  const [pulse, setPulse] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 800);
    const p = setTimeout(() => setPulse(false), 6000);
    return () => {
      clearTimeout(t);
      clearTimeout(p);
    };
  }, []);

  const message = useMemo(() => {
    const lines: string[] = [];

    if (cartCount > 0 && cartLines.length > 0) {
      lines.push(`سلام، می‌خوام سفارش زیر رو از ${brandName} ثبت کنم:`);
      lines.push('');
      cartLines.forEach((item, idx) => {
        const variant = item.variantLabel ? ` (${item.variantLabel})` : '';
        lines.push(
          `${toPersianDigits(idx + 1)}. ${item.name}${variant} — ${quantityText(item.quantity)}`
        );
      });
      if (cartTotal > 0) {
        lines.push('');
        lines.push(`جمع کل تقریبی: ${formatPrice(cartTotal)} تومان`);
      }
      lines.push('');
      lines.push('—');
      lines.push('✓ ضمانت اصالت و پلمپ کارخانه');
      lines.push('✓ ارسال با کد رهگیری');
      return lines.join('\n');
    }

    if (currentPage === 'product' && productName) {
      return `سلام، درباره «${productName}» از ${brandName} راهنمایی می‌خوام.`;
    }

    return defaultMessage;
  }, [
    cartCount,
    cartLines,
    cartTotal,
    brandName,
    currentPage,
    productName,
    defaultMessage,
  ]);

  const cleanPhone = phone.replace(/\D/g, '');
  const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    trackEvent('generate_lead', {
      source: 'floating_whatsapp',
      cart_count: cartCount,
      cart_total: cartTotal,
      page: currentPage,
      product: productName || undefined,
    });

    // روی موبایل بعضی WebViewها target=_blank را می‌بندند؛ هدایت مستقیم پایدارتر است
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    if (isMobile) {
      e.preventDefault();
      window.location.href = waUrl;
    }
  };

  if (!cleanPhone) return null;

  return (
    <a
      href={waUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={handleClick}
      className={`
        fixed z-50
        flex items-center gap-2
        bg-[#25D366] hover:bg-[#20bd5a] active:scale-95
        text-white font-medium
        rounded-full shadow-lg shadow-green-500/30
        transition-all duration-300
        ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'}
        ${pulse ? 'animate-bounce' : ''}
        px-4 py-3 sm:px-5
        touch-manipulation
        left-[max(1.25rem,env(safe-area-inset-left))]
        bottom-[max(1.25rem,env(safe-area-inset-bottom))]
      `}
      aria-label="گفتگو در واتساپ"
    >
      <MessageCircle className="w-6 h-6 shrink-0" aria-hidden />
      <span className="hidden sm:inline text-sm">
        {cartCount > 0 ? `سفارش (${toPersianDigits(cartCount)})` : 'مشاوره رایگان'}
      </span>
      {cartCount > 0 && (
        <span className="sm:hidden absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
          {toPersianDigits(cartCount)}
        </span>
      )}
    </a>
  );
});

export default FloatingWhatsApp;

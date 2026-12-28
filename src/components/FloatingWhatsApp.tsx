import { MessageCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { trackEvent } from '../utils/tracking';

interface FloatingWhatsAppProps {
  phone: string; // e.g. "989123456789"
  defaultMessage?: string;
  brandName?: string;
}

/**
 * دکمه شناور واتساپ پیشرفته
 * - ردیابی generate_lead
 * - پیام پیش‌فرض هوشمند بر اساس صفحه فعلی
 * - انیمیشن ملایم
 */
export function FloatingWhatsApp({
  phone,
  defaultMessage = 'سلام، می‌خوام در مورد محصولات باربی باش مشاوره بگیرم',
  brandName = 'باربی باش',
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
    // ردیابی استاندارد
    trackEvent('generate_lead', {
      method: 'whatsapp_floating',
      page: window.location.pathname,
    });

    // ساخت پیام با منبع
    const source = new URLSearchParams(window.location.search).get('utm_source') || 'website';
    const pageTitle = document.title || brandName;
    const message = encodeURIComponent(
      `${defaultMessage}\n\n📄 صفحه: ${pageTitle}\n🔗 منبع: ${source}`
    );

    const url = `https://wa.me/${phone}?text=${message}`;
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
      `}
    >
      <MessageCircle className="w-6 h-6" strokeWidth={2} />
      <span className="hidden sm:inline text-sm">مشاوره رایگان</span>
    </button>
  );
}

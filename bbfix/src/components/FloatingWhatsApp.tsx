/**
 * مینی‌چت شناور واتساپ — بدون ثبت سفارش از سبد
 */
import { MessageCircle, X } from 'lucide-react';
import { useEffect, useState, memo } from 'react';
import { trackEvent } from '../utils/tracking';
import { buildWhatsAppUrl, handleWhatsAppAnchorClick, digitsOnlyPhone } from '../utils/whatsapp';

interface FloatingWhatsAppProps {
  phone: string;
  brandName?: string;
  /** @deprecated پیام پیش‌فرض خوش‌آمد */
  defaultMessage?: string;
  cartCount?: number;
  cartTotal?: number;
  cartLines?: unknown[];
  currentPage?: string;
  productName?: string;
}

export const FloatingWhatsApp = memo(function FloatingWhatsApp({
  phone,
  brandName = 'باربی باش',
  productName,
}: FloatingWhatsAppProps) {
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 900);
    return () => clearTimeout(t);
  }, []);

  const welcome = 'خوش آمدید، اگر سوالی دارید من درخدمت هستم';
  const prefill = productName
    ? `سلام، درباره «${productName}» از ${brandName} سوال داشتم.`
    : `سلام، از ${brandName} سوال داشتم.`;

  const waUrl = buildWhatsAppUrl(digitsOnlyPhone(phone) || phone, prefill);

  if (!phone) return null;

  return (
    <div
      className={`fixed z-50 transition-all duration-300 ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'
      } left-[max(1rem,env(safe-area-inset-left))] bottom-[max(5.5rem,calc(env(safe-area-inset-bottom)+1rem))] sm:bottom-[max(1.25rem,env(safe-area-inset-bottom))]`}
      dir="rtl"
    >
      {open && (
        <div className="mb-3 w-[min(100vw-2rem,300px)] rounded-2xl bg-white dark:bg-[#1E111A] shadow-xl border border-[#E5E5E5] dark:border-[#3A2233] overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-[#25D366] text-white">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                <MessageCircle className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">پشتیبانی {brandName}</p>
                <p className="text-[10px] text-white/90">معمولاً سریع پاسخ می‌دهیم</p>
              </div>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="p-1 rounded-full hover:bg-white/20" aria-label="بستن">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-3 space-y-2 bg-[#F0F2F5] dark:bg-[#150B13] min-h-[100px]">
            <div className="max-w-[90%] rounded-2xl rounded-tr-sm bg-white dark:bg-[#2A1520] px-3 py-2 text-xs text-[#2A1320] dark:text-white shadow-sm leading-relaxed">
              {welcome}
            </div>
            <p className="text-[10px] text-center text-[#9A7A88] pt-1">برای ادامه گفتگو به واتساپ منتقل می‌شوید</p>
          </div>
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              trackEvent('whatsapp_chat_open');
              handleWhatsAppAnchorClick(e, digitsOnlyPhone(phone) || phone, prefill);
            }}
            className="block w-full text-center py-3 text-sm font-bold text-white bg-[#25D366] hover:bg-[#20bd5a]"
          >
            شروع گفتگو در واتساپ
          </a>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 px-4 py-3 rounded-full bg-[#25D366] hover:bg-[#20bd5a] text-white shadow-lg shadow-green-500/30 active:scale-95 transition touch-manipulation"
        aria-label="چت پشتیبانی"
      >
        <MessageCircle className="w-6 h-6 shrink-0" />
        <span className="hidden sm:inline text-sm font-semibold">پشتیبانی</span>
      </button>
    </div>
  );
});

export default FloatingWhatsApp;

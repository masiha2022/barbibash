import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

/**
 * دکمه بازگشت به بالا — ظاهر شدن بعد از اسکرول ۲۰۰ پیکسل
 */
export function ScrollToTop() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setShow(window.scrollY > 280);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!show) return null;

  return (
    <button
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="بازگشت به بالا"
      className="
        fixed bottom-20 left-5 z-50
        w-11 h-11 rounded-full
        bg-white border border-[#F1DBE4]
        shadow-md hover:shadow-lg
        flex items-center justify-center
        text-[#8B5A6B] hover:text-[#2A1320]
        transition-all duration-200
        hover:scale-105 active:scale-95
      "
    >
      <ArrowUp className="w-5 h-5" />
    </button>
  );
}

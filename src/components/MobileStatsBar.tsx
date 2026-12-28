/**
 * نوار آمار موبایل: فقط آیکون + عدد | تایمر تخفیف — همه در یک سطر
 */
import { memo, useEffect, useState } from 'react';
import { Eye, ShoppingBag } from 'lucide-react';

interface MobileStatsBarProps {
  ordersToday?: number;
  viewersOnline?: number;
  endsAt: string | number;
  discountLabel?: string;
  className?: string;
}

function toPersianDigits(n: number | string): string {
  return String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function pad(n: number) {
  return n.toString().padStart(2, '0');
}

export const MobileStatsBar = memo(function MobileStatsBar({
  ordersToday = 0,
  viewersOnline = 0,
  endsAt,
  discountLabel = 'تخفیف ۲۵٪ تا',
  className = '',
}: MobileStatsBarProps) {
  const [orders, setOrders] = useState(ordersToday);
  const [viewers, setViewers] = useState(viewersOnline);
  const [remaining, setRemaining] = useState(0);

  useEffect(() => setOrders(ordersToday), [ordersToday]);
  useEffect(() => setViewers(viewersOnline), [viewersOnline]);

  useEffect(() => {
    if (viewersOnline <= 0) return;
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      setViewers((v) => Math.max(1, v + (Math.random() > 0.5 ? 1 : -1)));
    }, 14000);
    return () => clearInterval(id);
  }, [viewersOnline]);

  useEffect(() => {
    const end = typeof endsAt === 'string' ? new Date(endsAt).getTime() : endsAt;
    const tick = () => {
      if (document.visibilityState !== 'visible') return;
      setRemaining(Math.max(0, end - Date.now()));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [endsAt]);

  const totalSec = Math.floor(remaining / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const timeFa = toPersianDigits(`${pad(hours)}:${pad(mins)}:${pad(secs)}`);

  return (
    <div
      className={`border-b border-[#F1DBE4] dark:border-[#3A2233] bg-white/95 dark:bg-[#1E111A]/95 ${className}`}
      dir="rtl"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-9 sm:h-10 flex items-center justify-center gap-3 sm:gap-5 text-[11px] sm:text-sm text-[#6C4F5E] dark:text-[#C0B1B8]">
        {/* فقط آیکون + عدد */}
        <span
          className="inline-flex items-center gap-1 tabular-nums"
          title={`${toPersianDigits(orders)} سفارش امروز`}
          aria-label={`${toPersianDigits(orders)} سفارش امروز`}
        >
          <ShoppingBag className="w-3.5 h-3.5 text-[#C62872]" aria-hidden />
          <strong className="text-[#2A1320] dark:text-white font-bold">{toPersianDigits(orders)}</strong>
        </span>

        <span className="text-[#E8D0DA] dark:text-[#3A2233]" aria-hidden>
          ·
        </span>

        <span
          className="inline-flex items-center gap-1 tabular-nums"
          title={`${toPersianDigits(viewers)} نفر در حال مشاهده`}
          aria-label={`${toPersianDigits(viewers)} نفر در حال مشاهده`}
        >
          <Eye className="w-3.5 h-3.5 text-sky-600" aria-hidden />
          <strong className="text-[#2A1320] dark:text-white font-bold">{toPersianDigits(viewers)}</strong>
        </span>

        <span className="text-[#E8D0DA] dark:text-[#3A2233]" aria-hidden>
          ·
        </span>

        {/* مهلت تخفیف */}
        <span className="inline-flex items-center gap-1.5 shrink-0">
          <span className="text-[10px] sm:text-xs text-[#6C4F5E] dark:text-[#C0B1B8] whitespace-nowrap">
            {discountLabel}
          </span>
          <span className="font-mono text-xs sm:text-sm font-bold text-[#C62872] tabular-nums tracking-tight">
            {remaining > 0 ? timeFa : '—'}
          </span>
        </span>
      </div>
    </div>
  );
});

export default MobileStatsBar;

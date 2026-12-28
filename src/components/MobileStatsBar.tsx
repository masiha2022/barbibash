/**
 * نوار آمار ریسپانسیو: موبایل فشرده | دسکتاپ بازتر و وسط‌چین
 * memo + تایمر فقط وقتی تب فعال است (Page Visibility)
 */
import { memo, useEffect, useState } from 'react';
import { Eye, ShoppingBag, Timer } from 'lucide-react';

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
  discountLabel = 'تخفیف',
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
    const onVis = () => tick();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [endsAt]);

  const totalSec = Math.floor(remaining / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const timeFa = toPersianDigits(`${pad(hours)}:${pad(mins)}:${pad(secs)}`);

  return (
    <div
      className={`border-b border-[#F1DBE4] dark:border-[#3A2233] bg-white/90 dark:bg-[#1E111A]/90 backdrop-blur-sm ${className}`}
      dir="rtl"
    >
      <div
        className="
          max-w-7xl mx-auto
          px-2 sm:px-6 lg:px-10
          py-1.5 sm:py-2.5
          flex items-center justify-between sm:justify-center
          gap-1 sm:gap-6 lg:gap-10
          text-[10px] sm:text-sm
          text-[#6C4F5E] dark:text-[#C0B1B8]
        "
      >
        <span className="inline-flex items-center gap-1 sm:gap-1.5 min-w-0">
          <ShoppingBag className="w-3 h-3 sm:w-4 sm:h-4 text-[#C62872] shrink-0" aria-hidden />
          <span className="truncate">
            <strong className="text-[#2A1320] dark:text-white tabular-nums font-bold">
              {toPersianDigits(orders)}
            </strong>
            <span className="hidden xs:inline sm:inline"> سفارش امروز</span>
            <span className="sm:hidden"> سفارش</span>
          </span>
        </span>

        <span className="text-[#E8D0DA] dark:text-[#3A2233] shrink-0 select-none" aria-hidden>
          |
        </span>

        <span className="inline-flex items-center gap-1 sm:gap-1.5 min-w-0">
          <Eye className="w-3 h-3 sm:w-4 sm:h-4 text-sky-600 shrink-0" aria-hidden />
          <span className="truncate">
            <strong className="text-[#2A1320] dark:text-white tabular-nums font-bold">
              {toPersianDigits(viewers)}
            </strong>
            <span className="hidden sm:inline"> در حال مشاهده</span>
            <span className="sm:hidden"> آنلاین</span>
          </span>
        </span>

        <span className="text-[#E8D0DA] dark:text-[#3A2233] shrink-0 select-none" aria-hidden>
          |
        </span>

        <span className="inline-flex items-center gap-1 sm:gap-1.5 shrink-0">
          <Timer className="hidden sm:block w-4 h-4 text-[#C62872]" aria-hidden />
          <span className="text-[9px] sm:text-xs text-[#6C4F5E] dark:text-[#C0B1B8]">
            {discountLabel}
          </span>
          <span className="font-mono text-[11px] sm:text-sm font-bold text-[#C62872] tabular-nums tracking-tight">
            {remaining > 0 ? timeFa : '—'}
          </span>
        </span>
      </div>
    </div>
  );
});

export default MobileStatsBar;

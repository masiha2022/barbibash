/**
 * یک ردیف فشرده موبایل: سفارش امروز | در حال مشاهده | تایمر تخفیف
 * مسیر: src/components/MobileStatsBar.tsx
 *
 * استفاده در App.tsx (جای TrustCounter و CountdownTimer جدا):
 *   <MobileStatsBar
 *     ordersToday={...}
 *     viewersOnline={...}
 *     endsAt={Date.now() + 6 * 60 * 60 * 1000}
 *     discountLabel={settings.globalDiscount ? `تخفیف ${settings.globalDiscount}٪` : 'تخفیف ویژه'}
 *   />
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
      setViewers((v) => Math.max(1, v + (Math.random() > 0.5 ? 1 : -1)));
    }, 12000);
    return () => clearInterval(id);
  }, [viewersOnline]);

  useEffect(() => {
    const end = typeof endsAt === 'string' ? new Date(endsAt).getTime() : endsAt;
    const tick = () => setRemaining(Math.max(0, end - Date.now()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [endsAt]);

  const totalSec = Math.floor(remaining / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const timeFa = toPersianDigits(`${pad(hours)}:${pad(mins)}:${pad(secs)}`);

  return (
    <div
      className={`border-b border-[#F1DBE4] dark:border-[#3A2233] bg-white/90 dark:bg-[#1E111A]/90 ${className}`}
      dir="rtl"
    >
      <div className="max-w-7xl mx-auto px-2 sm:px-4 py-1.5 flex items-center justify-between gap-1 text-[10px] sm:text-xs text-[#6C4F5E] dark:text-[#C0B1B8]">
        {/* سفارش */}
        <span className="inline-flex items-center gap-1 min-w-0 shrink">
          <ShoppingBag className="w-3 h-3 text-[#C62872] shrink-0" aria-hidden />
          <span className="truncate">
            <strong className="text-[#2A1320] dark:text-white tabular-nums">{toPersianDigits(orders)}</strong>
            {' '}سفارش امروز
          </span>
        </span>

        <span className="text-[#E8D0DA] dark:text-[#3A2233] shrink-0" aria-hidden>
          |
        </span>

        {/* بازدید */}
        <span className="inline-flex items-center gap-1 min-w-0 shrink">
          <Eye className="w-3 h-3 text-sky-600 shrink-0" aria-hidden />
          <span className="truncate">
            <strong className="text-[#2A1320] dark:text-white tabular-nums">{toPersianDigits(viewers)}</strong>
            {' '}در حال مشاهده
          </span>
        </span>

        <span className="text-[#E8D0DA] dark:text-[#3A2233] shrink-0" aria-hidden>
          |
        </span>

        {/* تایمر */}
        <span className="inline-flex items-center gap-1 shrink-0 font-medium">
          <span className="text-[9px] sm:text-[10px] text-[#6C4F5E]">{discountLabel}</span>
          <span className="font-mono text-[11px] sm:text-xs font-bold text-[#C62872] tabular-nums">
            {remaining > 0 ? timeFa : '—'}
          </span>
        </span>
      </div>
    </div>
  );
});

export default MobileStatsBar;

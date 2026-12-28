/**
 * شمارنده اعتماد (سفارش امروز / بازدیدکنندگان)
 * پوشش پیشنهادات: 43, 48
 * توجه: اعداد باید از بک‌اند یا مقدار واقعی تغذیه شوند. مقادیر نمایشی فقط نمونه هستند.
 */
import { memo, useEffect, useState } from 'react';
import { ShoppingBag, Eye } from 'lucide-react';

interface TrustCounterProps {
  /** تعداد سفارش واقعی امروز از API */
  ordersToday?: number;
  /** تعداد بازدیدکننده آنلاین تقریبی */
  viewersOnline?: number;
  className?: string;
}

function toPersianDigits(n: number | string): string {
  return String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

export const TrustCounter = memo(function TrustCounter({
  ordersToday = 0,
  viewersOnline = 0,
  className = '',
}: TrustCounterProps) {
  const [displayOrders, setDisplayOrders] = useState(0);

  useEffect(() => {
    if (ordersToday <= 0) return;
    let current = 0;
    const step = Math.max(1, Math.floor(ordersToday / 20));
    const id = setInterval(() => {
      current = Math.min(current + step, ordersToday);
      setDisplayOrders(current);
      if (current >= ordersToday) clearInterval(id);
    }, 40);
    return () => clearInterval(id);
  }, [ordersToday]);

  if (ordersToday <= 0 && viewersOnline <= 0) return null;

  return (
    <div
      className={`flex flex-wrap items-center gap-3 text-xs sm:text-sm ${className}`}
    >
      {ordersToday > 0 && (
        <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-3 py-1">
          <ShoppingBag className="w-3.5 h-3.5" aria-hidden />
          <span>
            <strong>{toPersianDigits(displayOrders)}</strong> سفارش امروز
          </span>
        </div>
      )}
      {viewersOnline > 0 && (
        <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 px-3 py-1">
          <Eye className="w-3.5 h-3.5" aria-hidden />
          <span>
            <strong>{toPersianDigits(viewersOnline)}</strong> نفر در حال مشاهده
          </span>
        </div>
      )}
    </div>
  );
});

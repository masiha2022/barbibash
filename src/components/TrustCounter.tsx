/**
 * شمارنده اعتماد — موبایل: یک خط فشرده
 */
import { memo, useEffect, useState } from 'react';
import { ShoppingBag, Eye } from 'lucide-react';

interface TrustCounterProps {
  ordersToday?: number;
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
  const [orders, setOrders] = useState(ordersToday);
  const [viewers, setViewers] = useState(viewersOnline);

  useEffect(() => {
    setOrders(ordersToday);
  }, [ordersToday]);

  useEffect(() => {
    setViewers(viewersOnline);
  }, [viewersOnline]);

  // نوسان خفیف بازدید برای حس زنده بودن (اختیاری)
  useEffect(() => {
    if (viewersOnline <= 0) return;
    const id = window.setInterval(() => {
      setViewers((v) => Math.max(1, v + (Math.random() > 0.5 ? 1 : -1)));
    }, 12000);
    return () => clearInterval(id);
  }, [viewersOnline]);

  if (orders <= 0 && viewers <= 0) return null;

  return (
    <div
      className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] sm:text-xs text-[#6C4F5E] dark:text-[#C0B1B8] ${className}`}
      dir="rtl"
    >
      {orders > 0 && (
        <span className="inline-flex items-center gap-1">
          <ShoppingBag className="w-3.5 h-3.5 text-[#C62872]" aria-hidden />
          <span>
            <strong className="text-[#2A1320] dark:text-white">{toPersianDigits(orders)}</strong>
            {' '}سفارش امروز
          </span>
        </span>
      )}
      {orders > 0 && viewers > 0 && (
        <span className="text-[#F1DBE4] dark:text-[#3A2233]" aria-hidden>
          |
        </span>
      )}
      {viewers > 0 && (
        <span className="inline-flex items-center gap-1">
          <Eye className="w-3.5 h-3.5 text-sky-600" aria-hidden />
          <span>
            <strong className="text-[#2A1320] dark:text-white">{toPersianDigits(viewers)}</strong>
            {' '}در حال مشاهده
          </span>
        </span>
      )}
    </div>
  );
});

export default TrustCounter;

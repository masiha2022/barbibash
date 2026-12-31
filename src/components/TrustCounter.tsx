/**
 * شمارنده اعتماد — فقط با داده واقعی؛ اگر هر دو صفر باشند رندر نمی‌شود
 */
import { memo } from 'react';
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
  if (ordersToday <= 0 && viewersOnline <= 0) return null;

  return (
    <div
      className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] sm:text-xs text-[var(--color-ink-muted)] ${className}`}
      dir="rtl"
    >
      {ordersToday > 0 && (
        <span className="inline-flex items-center gap-1">
          <ShoppingBag className="w-3.5 h-3.5 text-[var(--color-berry)]" aria-hidden />
          <span>
            <strong className="text-[var(--color-ink)]">{toPersianDigits(ordersToday)}</strong>
            {' '}سفارش امروز
          </span>
        </span>
      )}
      {ordersToday > 0 && viewersOnline > 0 && (
        <span className="text-[var(--color-line)]" aria-hidden>
          |
        </span>
      )}
      {viewersOnline > 0 && (
        <span className="inline-flex items-center gap-1">
          <Eye className="w-3.5 h-3.5 text-[var(--color-berry)]" aria-hidden />
          <span>
            <strong className="text-[var(--color-ink)]">{toPersianDigits(viewersOnline)}</strong>
            {' '}در حال مشاهده
          </span>
        </span>
      )}
    </div>
  );
});

export default TrustCounter;

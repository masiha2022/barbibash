/**
 * نشان موجودی کم — چشمگیر و انیمیشن‌دار
 * پوشش پیشنهادات: 5, 32, 60
 */
import { memo } from 'react';
import { AlertTriangle } from 'lucide-react';

interface LowStockBadgeProps {
  stock: number;
  threshold?: number;
  className?: string;
}

function toPersianDigits(n: number | string): string {
  return String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

export const LowStockBadge = memo(function LowStockBadge({
  stock,
  threshold = 5,
  className = '',
}: LowStockBadgeProps) {
  if (stock <= 0 || stock > threshold) return null;

  const isCritical = stock <= 2;

  return (
    <span
      className={`
        inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] sm:text-xs font-medium
        ${isCritical
          ? 'bg-red-600 text-white animate-pulse shadow-sm shadow-red-500/30'
          : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'}
        ${className}
      `}
      role="status"
      aria-label={`فقط ${stock} عدد باقی مانده`}
    >
      <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden />
      {isCritical ? (
        <span>فقط {toPersianDigits(stock)} عدد!</span>
      ) : (
        <span>فقط {toPersianDigits(stock)} عدد باقی‌مانده</span>
      )}
    </span>
  );
});

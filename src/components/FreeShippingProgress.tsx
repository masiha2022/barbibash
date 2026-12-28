/**
 * نوار پیشرفت ارسال رایگان — واضح و انگیزشی
 * پوشش پیشنهادات: 36, 6
 */
import { memo } from 'react';
import { Truck } from 'lucide-react';

interface FreeShippingProgressProps {
  currentTotal: number;
  threshold: number;
  className?: string;
}

function formatPrice(n: number): string {
  return new Intl.NumberFormat('fa-IR').format(n) + ' تومان';
}

function toPersianDigits(n: number | string): string {
  return String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

export const FreeShippingProgress = memo(function FreeShippingProgress({
  currentTotal,
  threshold,
  className = '',
}: FreeShippingProgressProps) {
  if (threshold <= 0) return null;

  const remaining = Math.max(0, threshold - currentTotal);
  const progress = Math.min(100, (currentTotal / threshold) * 100);
  const achieved = remaining === 0;

  return (
    <div
      className={`rounded-xl border p-3 sm:p-3.5 ${
        achieved
          ? 'bg-emerald-50 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-800'
          : 'bg-rose-50/80 border-rose-100 dark:bg-rose-950/20 dark:border-rose-900/40'
      } ${className}`}
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-2 mb-2">
        <Truck
          className={`w-4 h-4 shrink-0 ${
            achieved ? 'text-emerald-600' : 'text-rose-500'
          }`}
          aria-hidden
        />
        <p className="text-xs sm:text-sm font-medium text-zinc-800 dark:text-zinc-100">
          {achieved ? (
            <span className="text-emerald-700 dark:text-emerald-300">
              ارسال رایگان برای شما فعال شد!
            </span>
          ) : (
            <>
              فقط{' '}
              <span className="font-bold text-rose-600 dark:text-rose-400">
                {formatPrice(remaining)}
              </span>{' '}
              تا ارسال رایگان
            </>
          )}
        </p>
      </div>

      <div className="h-2 rounded-full bg-zinc-200 dark:bg-zinc-700 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out ${
            achieved
              ? 'bg-emerald-500'
              : 'bg-gradient-to-l from-rose-500 to-pink-500'
          }`}
          style={{ width: `${progress}%` }}
        />
      </div>

      {!achieved && (
        <p className="mt-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 text-left">
          {toPersianDigits(Math.round(progress))}٪ تکمیل شده
        </p>
      )}
    </div>
  );
});

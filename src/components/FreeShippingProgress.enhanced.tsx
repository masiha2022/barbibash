/**
 * نوار پیشرفت ارسال رایگان – نسخه تقویت‌شده (قابل مشاهده)
 * مسیر پیشنهادی: جایگزین یا کنار FreeShippingProgress.tsx
 *
 * تغییر قابل مشاهده:
 * - متن واضح‌تر («فقط X تومان تا ارسال رایگان»)
 * - نوار رنگی با انیمیشن
 * - حالت تکمیل‌شده با تیک سبز
 */

import { Truck, Check } from 'lucide-react';

interface Props {
  currentTotal: number;
  threshold: number;
  formatToman: (n: number) => string;
}

export function FreeShippingProgressEnhanced({
  currentTotal,
  threshold,
  formatToman,
}: Props) {
  if (threshold <= 0) return null;

  const remaining = Math.max(0, threshold - currentTotal);
  const percent = Math.min(100, Math.round((currentTotal / threshold) * 100));
  const done = remaining === 0;

  return (
    <div
      className={`
        rounded-xl px-3 py-2.5 text-xs
        border
        ${done
          ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
          : 'bg-[var(--color-surface-muted)] border-[var(--color-line)]'}
      `}
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-2 mb-1.5">
        {done ? (
          <Check className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden />
        ) : (
          <Truck className="w-4 h-4 text-[var(--color-berry)] shrink-0" aria-hidden />
        )}
        <p className="font-semibold text-[var(--color-ink)]">
          {done
            ? 'ارسال این سفارش رایگان است'
            : `فقط ${formatToman(remaining)} تا ارسال رایگان`}
        </p>
      </div>
      <div className="h-2 rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out ${
            done ? 'bg-emerald-500' : 'bg-[var(--color-berry)]'
          }`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export default FreeShippingProgressEnhanced;

/**
 * یک سطر: سفارش · بازدید · تایمر تخفیف
 * اعداد سفارش/بازدید فقط وقتی مقدار واقعی > 0 باشد نمایش داده می‌شوند (بدون عدد جعلی).
 * باکس اعداد با dir=ltr تا در RTL ترتیب HH:MM:SS معکوس نشود.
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

function TimeBox({ value }: { value: string }) {
  return (
    <span
      className="
        inline-flex items-center justify-center
        min-w-[1.65rem] h-6.5 sm:min-w-[2rem] sm:h-8
        px-1 rounded-md
        bg-[var(--color-berry)] text-white
        font-mono text-[11px] sm:text-sm font-bold tabular-nums
        shadow-sm
      "
    >
      {toPersianDigits(value)}
    </span>
  );
}

export const MobileStatsBar = memo(function MobileStatsBar({
  ordersToday = 0,
  viewersOnline = 0,
  endsAt,
  discountLabel = 'تخفیف تا',
  className = '',
}: MobileStatsBarProps) {
  const [remaining, setRemaining] = useState(0);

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
  const hh = pad(Math.floor(totalSec / 3600));
  const mm = pad(Math.floor((totalSec % 3600) / 60));
  const ss = pad(totalSec % 60);

  const showOrders = ordersToday > 0;
  const showViewers = viewersOnline > 0;

  return (
    <div
      className={`
        border-b border-[var(--color-line)]
        bg-[var(--color-surface)]/90 dark:bg-[var(--color-surface)]/80
        px-3 py-1.5 sm:py-2
        ${className}
      `}
      role="status"
      aria-live="polite"
    >
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[11px] sm:text-xs text-[var(--color-ink-muted)]">
        {showOrders && (
          <>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <ShoppingBag className="w-3.5 h-3.5 text-[var(--color-berry)]" aria-hidden />
              <span className="font-bold text-[var(--color-ink)]">{toPersianDigits(ordersToday)}</span>
              <span>سفارش امروز</span>
            </span>
            <span className="text-[var(--color-line-strong)]" aria-hidden>
              |
            </span>
          </>
        )}
        {showViewers && (
          <>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Eye className="w-3.5 h-3.5 text-[var(--color-berry)]" aria-hidden />
              <span className="font-bold text-[var(--color-ink)]">{toPersianDigits(viewersOnline)}</span>
              <span>آنلاین</span>
            </span>
            <span className="text-[var(--color-line-strong)]" aria-hidden>
              |
            </span>
          </>
        )}
        <span className="inline-flex items-center gap-1.5 flex-wrap justify-center">
          <span className="font-medium">{discountLabel}</span>
          <span dir="ltr" className="inline-flex items-center gap-0.5">
            <TimeBox value={hh} />
            <span className="font-bold text-[var(--color-ink-subtle)]">:</span>
            <TimeBox value={mm} />
            <span className="font-bold text-[var(--color-ink-subtle)]">:</span>
            <TimeBox value={ss} />
          </span>
        </span>
      </div>
    </div>
  );
});

export default MobileStatsBar;

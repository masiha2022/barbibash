/**
 * یک سطر:
 * [آیکون+عدد سفارش] · [آیکون+عدد بازدید] · [برچسب] [HH][MM][SS] جعبه‌ای و خوانا
 *
 * Fix: باکس اعداد تایمر با dir="ltr" تا در صفحه RTL ترتیب ساعت:دقیقه:ثانیه معکوس نشود.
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
        min-w-[1.75rem] h-7 sm:min-w-[2rem] sm:h-8
        px-1 rounded-md
        bg-[#C62872] text-white
        font-mono text-[12px] sm:text-sm font-bold tabular-nums
        shadow-sm
      "
    >
      {value}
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
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;

  const hFa = toPersianDigits(pad(h));
  const mFa = toPersianDigits(pad(m));
  const sFa = toPersianDigits(pad(s));

  return (
    <div
      className={`border-b border-[#F1DBE4] dark:border-[#3A2233] bg-white dark:bg-[#1E111A] ${className}`}
      dir="rtl"
    >
      <div className="h-11 sm:h-12 flex items-center justify-center gap-2 sm:gap-3 px-2">
        {/* فقط آیکون + عدد */}
        <span
          className="inline-flex items-center gap-1"
          title="سفارش امروز"
          aria-label={`${toPersianDigits(orders)} سفارش امروز`}
        >
          <ShoppingBag className="w-3.5 h-3.5 text-[#C62872]" aria-hidden />
          <strong className="tabular-nums text-sm font-bold text-[#2A1320] dark:text-white">
            {toPersianDigits(orders)}
          </strong>
        </span>

        <span className="text-[#E8D0DA] dark:text-[#3A2233] text-xs" aria-hidden>
          |
        </span>

        <span
          className="inline-flex items-center gap-1"
          title="در حال مشاهده"
          aria-label={`${toPersianDigits(viewers)} در حال مشاهده`}
        >
          <Eye className="w-3.5 h-3.5 text-sky-600" aria-hidden />
          <strong className="tabular-nums text-sm font-bold text-[#2A1320] dark:text-white">
            {toPersianDigits(viewers)}
          </strong>
        </span>

        <span className="text-[#E8D0DA] dark:text-[#3A2233] text-xs" aria-hidden>
          |
        </span>

        {/* تایمر برجسته جعبه‌ای — dir=ltr تا ترتیب HH:MM:SS حفظ شود */}
        <div
          className="inline-flex items-center gap-1.5"
          aria-label={`${discountLabel} ${hFa}:${mFa}:${sFa}`}
        >
          <span className="text-[10px] sm:text-xs font-semibold text-[#C62872] whitespace-nowrap">
            {discountLabel}
          </span>
          {remaining > 0 ? (
            <span className="inline-flex items-center gap-0.5" dir="ltr">
              <TimeBox value={hFa} />
              <span className="text-[#C62872] font-bold text-xs px-0.5">:</span>
              <TimeBox value={mFa} />
              <span className="text-[#C62872] font-bold text-xs px-0.5">:</span>
              <TimeBox value={sFa} />
            </span>
          ) : (
            <span className="text-xs font-bold text-red-600">پایان یافت</span>
          )}
        </div>
      </div>
    </div>
  );
});

export default MobileStatsBar;

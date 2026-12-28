/**
 * تایمر تخفیف محدود — ایجاد فوریت
 * پوشش پیشنهاد: 31
 */
import { useEffect, useState, memo } from 'react';

interface CountdownTimerProps {
  /** زمان پایان به صورت ISO یا timestamp */
  endsAt: string | number;
  onExpire?: () => void;
  className?: string;
  label?: string;
}

function toPersianDigits(n: number | string): string {
  return String(n).padStart(2, '0').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function calcRemaining(endsAt: string | number) {
  const end = typeof endsAt === 'string' ? new Date(endsAt).getTime() : endsAt;
  const now = Date.now();
  const diff = Math.max(0, end - now);
  const hours = Math.floor(diff / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  const seconds = Math.floor((diff % 60_000) / 1000);
  return { hours, minutes, seconds, expired: diff <= 0 };
}

export const CountdownTimer = memo(function CountdownTimer({
  endsAt,
  onExpire,
  className = '',
  label = 'تخفیف ویژه تا',
}: CountdownTimerProps) {
  const [time, setTime] = useState(() => calcRemaining(endsAt));

  useEffect(() => {
    if (time.expired) {
      onExpire?.();
      return;
    }
    const id = setInterval(() => {
      const next = calcRemaining(endsAt);
      setTime(next);
      if (next.expired) {
        clearInterval(id);
        onExpire?.();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [endsAt, onExpire, time.expired]);

  if (time.expired) return null;

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full bg-rose-600 text-white px-3 py-1.5 text-xs font-medium shadow-sm ${className}`}
      role="timer"
      aria-live="polite"
    >
      <span className="opacity-90">{label}</span>
      <span className="font-mono tracking-wider" dir="ltr">
        {toPersianDigits(time.hours)}:{toPersianDigits(time.minutes)}:
        {toPersianDigits(time.seconds)}
      </span>
    </div>
  );
});

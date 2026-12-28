/**
 * تایمر تخفیف — compact برای نوار بالای موبایل
 * Fix: ترتیب ساعت:دقیقه:ثانیه با dir="ltr" روی باکس‌های اعداد (جلوگیری از معکوس شدن در RTL)
 */
import { useState, useEffect } from 'react';

interface CountdownTimerProps {
  endsAt: string | number;
  className?: string;
  onExpire?: () => void;
  compact?: boolean;
  label?: string;
}

function pad(n: number) {
  return n.toString().padStart(2, '0');
}

function toPersianDigits(n: string | number): string {
  return String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

export function CountdownTimer({
  endsAt,
  className = '',
  onExpire,
  compact = false,
  label,
}: CountdownTimerProps) {
  const [remaining, setRemaining] = useState(() => {
    const end = typeof endsAt === 'string' ? new Date(endsAt).getTime() : endsAt;
    return Math.max(0, end - Date.now());
  });

  useEffect(() => {
    const end = typeof endsAt === 'string' ? new Date(endsAt).getTime() : endsAt;
    const tick = () => {
      const left = Math.max(0, end - Date.now());
      setRemaining(left);
      if (left <= 0 && onExpire) onExpire();
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [endsAt, onExpire]);

  if (remaining <= 0) {
    return (
      <span className={`text-xs text-red-600 font-medium ${className}`}>تخفیف به پایان رسید</span>
    );
  }

  const totalSec = Math.floor(remaining / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  // همیشه LTR تا ترتیب ساعت:دقیقه:ثانیه حفظ شود
  const timeFa = toPersianDigits(`${pad(hours)}:${pad(mins)}:${pad(secs)}`);

  if (compact) {
    return (
      <span className={`inline-flex items-center gap-1 font-mono text-xs font-bold text-[#C62872] ${className}`}>
        {label ? <span className="font-sans font-medium text-[10px] text-[#6C4F5E]">{label}</span> : null}
        <span dir="ltr" className="tabular-nums">{timeFa}</span>
      </span>
    );
  }

  return (
    <div className={`flex items-center justify-center gap-1.5 ${className}`} dir="rtl">
      {label ? (
        <span className="text-[10px] text-[#6C4F5E] dark:text-[#C0B1B8]">{label}</span>
      ) : (
        <span className="text-[10px] text-[#6C4F5E]">پایان تخفیف:</span>
      )}
      {/* dir=ltr اجباری تا در صفحه RTL ترتیب HH:MM:SS معکوس نشود */}
      <div className="flex gap-1 font-mono text-sm font-bold text-[#C62872] tabular-nums" dir="ltr">
        <span className="bg-[#FFF0F5] dark:bg-[#2A1520] px-1.5 py-0.5 rounded">{toPersianDigits(pad(hours))}</span>
        <span>:</span>
        <span className="bg-[#FFF0F5] dark:bg-[#2A1520] px-1.5 py-0.5 rounded">{toPersianDigits(pad(mins))}</span>
        <span>:</span>
        <span className="bg-[#FFF0F5] dark:bg-[#2A1520] px-1.5 py-0.5 rounded">{toPersianDigits(pad(secs))}</span>
      </div>
    </div>
  );
}

export default CountdownTimer;

/**
 * تایمر تخفیف محدود (برای بنر و کارت محصول)
 * مسیر پیشنهادی: src/components/CountdownTimer.tsx
 */
import { useState, useEffect } from 'react';

interface CountdownTimerProps {
  /** ISO date or timestamp of end */
  endsAt: string | number;
  className?: string;
  onExpire?: () => void;
  compact?: boolean;
}

function pad(n: number) {
  return n.toString().padStart(2, '0');
}

export function CountdownTimer({ endsAt, className = '', onExpire, compact = false }: CountdownTimerProps) {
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

  if (compact) {
    return (
      <span className={`font-mono text-xs font-bold text-[#C62872] ${className}`}>
        {pad(hours)}:{pad(mins)}:{pad(secs)}
      </span>
    );
  }

  return (
    <div className={`flex items-center gap-1.5 ${className}`}>
      <span className="text-[10px] text-[#6C4F5E]">پایان تخفیف:</span>
      <div className="flex gap-1 font-mono text-sm font-bold text-[#C62872]">
        <span className="bg-[#FFF0F5] px-1.5 py-0.5 rounded">{pad(hours)}</span>
        <span>:</span>
        <span className="bg-[#FFF0F5] px-1.5 py-0.5 rounded">{pad(mins)}</span>
        <span>:</span>
        <span className="bg-[#FFF0F5] px-1.5 py-0.5 rounded">{pad(secs)}</span>
      </div>
    </div>
  );
}

export default CountdownTimer;
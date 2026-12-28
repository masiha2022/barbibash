/**
 * نوار پیشرفت ارسال رایگان (نسخه بهبودیافته)
 * مسیر پیشنهادی: src/components/FreeShippingProgress.tsx
 */
interface FreeShippingProgressProps {
  currentTotal: number;
  threshold: number;
  formatToman: (n: number) => string;
  className?: string;
}

export function FreeShippingProgress({
  currentTotal,
  threshold,
  formatToman,
  className = '',
}: FreeShippingProgressProps) {
  if (threshold <= 0) return null;

  const remaining = Math.max(0, threshold - currentTotal);
  const percent = Math.min(100, Math.round((currentTotal / threshold) * 100));
  const reached = remaining === 0;

  return (
    <div className={`rounded-xl bg-[#FFF7FA] border border-[#F1DBE4] p-3 ${className}`}>
      <div className="flex items-center justify-between text-xs mb-2">
        {reached ? (
          <span className="text-emerald-600 font-semibold">✓ ارسال رایگان فعال شد!</span>
        ) : (
          <span className="text-[#6C4F5E]">
            فقط <strong className="text-[#C62872]">{formatToman(remaining)}</strong> تا ارسال رایگان
          </span>
        )}
        <span className="text-[10px] text-[#9A7A88]">{percent}٪</span>
      </div>

      <div className="h-2 bg-[#F1DBE4] rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out ${
            reached ? 'bg-emerald-500' : 'bg-[#C62872]'
          }`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export default FreeShippingProgress;
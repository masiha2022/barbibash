/**
 * نوار پیشرفت ارسال رایگان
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
    <div
      className={`rounded-xl bg-[var(--color-surface-muted)] border border-[var(--color-line)] p-3 ${className}`}
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center justify-between text-xs mb-2 gap-2">
        {reached ? (
          <span className="text-[var(--color-success)] font-semibold">✓ ارسال رایگان فعال شد</span>
        ) : (
          <span className="text-[var(--color-ink-muted)]">
            فقط <strong className="text-[var(--color-berry)]">{formatToman(remaining)}</strong> تا ارسال رایگان
          </span>
        )}
        <span className="text-[10px] text-[var(--color-ink-subtle)] tabular-nums">{percent}٪</span>
      </div>
      <div
        className="h-2 bg-[var(--color-line)] rounded-full overflow-hidden"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="پیشرفت ارسال رایگان"
      >
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out ${
            reached ? 'bg-[var(--color-success)]' : 'bg-[var(--color-berry)]'
          }`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export default FreeShippingProgress;

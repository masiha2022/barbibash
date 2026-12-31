/**
 * موبایل: جمله ثابت (به‌جای مارquee متحرک)
 * دسکتاپ: گرید ثابت
 */
import { memo } from 'react';
import { BadgeCheck, RotateCcw, ShieldCheck, Truck, Sparkles } from 'lucide-react';

const CLAIMS = [
  { icon: ShieldCheck, title: 'بدون عوارض' },
  { icon: RotateCcw, title: 'بدون بازگشت وزن' },
  { icon: BadgeCheck, title: 'ضمانت اصالت' },
  { icon: Sparkles, title: 'بهترین قیمت' },
  { icon: Truck, title: 'ارسال سراسر کشور' },
] as const;

export const ClaimTrustStrip = memo(function ClaimTrustStrip({ className = '' }: { className?: string }) {
  const sentence = CLAIMS.map((c) => c.title).join(' · ');

  return (
    <div
      className={`border-b border-[var(--color-line)] bg-[var(--color-surface)]/90 dark:bg-[var(--color-surface)]/80 ${className}`}
      role="region"
      aria-label="وعده‌های فروشگاه"
    >
      {/* Mobile: single static line */}
      <p className="sm:hidden px-3 py-2 text-center text-[11px] font-medium text-[var(--color-ink-muted)] leading-relaxed">
        {sentence}
      </p>

      {/* Desktop: icon grid */}
      <div className="hidden sm:grid max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-2.5 grid-cols-5 gap-2">
        {CLAIMS.map(({ icon: Icon, title }) => (
          <div
            key={title}
            className="flex items-center justify-center gap-1.5 text-[12px] font-medium text-[var(--color-ink-muted)]"
          >
            <Icon className="w-3.5 h-3.5 text-[var(--color-berry)] shrink-0" aria-hidden />
            <span className="truncate">{title}</span>
          </div>
        ))}
      </div>
    </div>
  );
});

export default ClaimTrustStrip;

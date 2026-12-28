/**
 * نشان‌های رنگی انیمیشن‌دار
 * پوشش پیشنهاد: 5
 */
import { memo } from 'react';

type BadgeVariant = 'new' | 'bestseller' | 'sale' | 'popular' | 'limited';

const styles: Record<BadgeVariant, string> = {
  new: 'bg-sky-500 text-white',
  bestseller: 'bg-amber-500 text-white',
  sale: 'bg-rose-600 text-white animate-pulse',
  popular: 'bg-violet-500 text-white',
  limited: 'bg-zinc-800 text-white',
};

const labels: Record<BadgeVariant, string> = {
  new: 'جدید',
  bestseller: 'پرفروش',
  sale: 'تخفیف ویژه',
  popular: 'محبوب',
  limited: 'محدود',
};

interface BadgeProps {
  variant: BadgeVariant;
  className?: string;
  children?: React.ReactNode;
}

export const Badge = memo(function Badge({
  variant,
  className = '',
  children,
}: BadgeProps) {
  return (
    <span
      className={`
        inline-flex items-center px-2 py-0.5 rounded-full
        text-[10px] sm:text-[11px] font-semibold tracking-wide
        ${styles[variant]} ${className}
      `}
    >
      {children || labels[variant]}
    </span>
  );
});

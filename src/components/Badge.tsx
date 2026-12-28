/**
 * نشان‌های انیمیشن‌دار (جدید / پرفروش / تخفیف ویژه)
 * مسیر پیشنهادی: src/components/Badge.tsx
 */
import { ReactNode } from 'react';

type BadgeVariant = 'new' | 'bestseller' | 'discount' | 'popular' | 'lowstock' | 'custom';

interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
  pulse?: boolean;
}

const variantStyles: Record<BadgeVariant, string> = {
  new: 'bg-emerald-500 text-white',
  bestseller: 'bg-[#C62872] text-white',
  discount: 'bg-amber-500 text-white',
  popular: 'bg-violet-500 text-white',
  lowstock: 'bg-red-600 text-white',
  custom: 'bg-gray-700 text-white',
};

export function Badge({ variant = 'custom', children, className = '', pulse = false }: BadgeProps) {
  return (
    <span
      className={`
        inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold
        tracking-wide shadow-sm
        ${variantStyles[variant]}
        ${pulse ? 'animate-pulse' : ''}
        ${className}
      `}
    >
      {children}
    </span>
  );
}

export default Badge;
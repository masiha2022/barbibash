/**
 * نشان محصول — خوانا، متمایز، کمی فانتزی (استاندارد فروشگاهی ۲۰۲۶)
 * Step 1 · زوایای ۳ و ۹ رودمپ ۲۰۰
 *
 * تغییرات نسبت به نسخه قبل:
 * - text-xs (12px) به‌جای text-[10px]
 * - پدینگ بزرگ‌تر و حداقل ارتفاع لمسی‌تر
 * - گرادیان ملایم + سایه رنگی
 * - آیکون اختیاری
 * - ring نازک برای کنتراست روی عکس محصول
 */
import type { ReactNode } from 'react';
import { Flame, Sparkles, Tag, Star, AlertTriangle } from 'lucide-react';

export type BadgeVariant = 'new' | 'bestseller' | 'discount' | 'popular' | 'lowstock' | 'custom';

interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
  pulse?: boolean;
  /** نمایش آیکون پیش‌فرض واریانت */
  showIcon?: boolean;
}

const variantStyles: Record<BadgeVariant, string> = {
  new: 'bg-gradient-to-l from-emerald-500 to-teal-500 text-white shadow-emerald-500/35',
  bestseller: 'bg-gradient-to-l from-[var(--color-berry,#C62872)] to-fuchsia-500 text-white shadow-[var(--color-berry,#C62872)]/40',
  discount: 'bg-gradient-to-l from-amber-500 to-orange-500 text-white shadow-amber-500/40',
  popular: 'bg-gradient-to-l from-violet-500 to-purple-500 text-white shadow-violet-500/35',
  lowstock: 'bg-gradient-to-l from-red-600 to-rose-500 text-white shadow-red-500/40',
  custom: 'bg-gradient-to-l from-zinc-800 to-zinc-600 text-white shadow-zinc-800/30',
};

const variantIcons: Record<BadgeVariant, typeof Flame | null> = {
  new: Sparkles,
  bestseller: Flame,
  discount: Tag,
  popular: Star,
  lowstock: AlertTriangle,
  custom: null,
};

export function Badge({
  variant = 'custom',
  children,
  className = '',
  pulse = false,
  showIcon = true,
}: BadgeProps) {
  const Icon = showIcon ? variantIcons[variant] : null;

  return (
    <span
      className={`
        inline-flex items-center gap-1
        min-h-[22px] sm:min-h-[24px]
        px-2.5 py-1 rounded-full
        text-[11px] sm:text-xs font-extrabold tracking-wide
        shadow-md ring-1 ring-white/25
        backdrop-blur-[2px]
        ${variantStyles[variant]}
        ${pulse ? 'motion-safe:animate-pulse' : ''}
        ${className}
      `}
    >
      {Icon ? <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 opacity-95" aria-hidden /> : null}
      <span className="leading-none">{children}</span>
    </span>
  );
}

export default Badge;

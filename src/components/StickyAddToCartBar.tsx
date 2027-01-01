/**
 * نوار چسبان افزودن به سبد – موبایل (فاز ۵ / CRO)
 * مسیر هدف: src/components/StickyAddToCartBar.tsx  (فایل جدید)
 *
 * تغییر قابل مشاهده:
 * - در صفحه جزئیات محصول روی موبایل، یک نوار پایین صفحه با قیمت + دکمه افزودن ظاهر می‌شود
 * - باعث افزایش تبدیل موبایل می‌شود (الگوی استاندارد ۲۰۲۶)
 *
 * نحوه استفاده در ProductDetailModal / صفحه محصول:
 *   <StickyAddToCartBar
 *     productName={product.name}
 *     price={product.price}
 *     compareAtPrice={product.compareAtPrice}
 *     inStock={product.inStock && product.stock > 0}
 *     formatToman={formatToman}
 *     onAdd={() => handleAdd(product.id)}
 *   />
 */

import { ShoppingCart } from 'lucide-react';

interface StickyAddToCartBarProps {
  productName: string;
  price: number;
  compareAtPrice?: number;
  inStock: boolean;
  formatToman: (n: number) => string;
  onAdd: () => void;
  visible?: boolean;
}

export function StickyAddToCartBar({
  productName,
  price,
  compareAtPrice,
  inStock,
  formatToman,
  onAdd,
  visible = true,
}: StickyAddToCartBarProps) {
  if (!visible) return null;

  const discount =
    compareAtPrice && compareAtPrice > price
      ? Math.round(((compareAtPrice - price) / compareAtPrice) * 100)
      : 0;

  return (
    <div
      className="
        fixed inset-x-0 bottom-0 z-[70]
        sm:hidden
        border-t border-[var(--color-line)]
        bg-white/95 dark:bg-[var(--color-surface)]/95
        backdrop-blur-md
        px-4 py-3
        pb-[max(0.75rem,env(safe-area-inset-bottom))]
        shadow-[0_-4px_20px_rgba(0,0,0,0.08)]
      "
      dir="rtl"
      role="region"
      aria-label="افزودن سریع به سبد"
    >
      <div className="flex items-center gap-3 max-w-lg mx-auto">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] text-[var(--color-ink-muted)] truncate">{productName}</p>
          <div className="flex items-baseline gap-2">
            <span className="text-base font-extrabold text-[var(--color-berry)] tabular-nums">
              {formatToman(price)}
            </span>
            {discount > 0 && (
              <span className="text-[10px] font-bold text-white bg-[var(--color-berry)] px-1.5 py-0.5 rounded">
                ٪{discount}
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          disabled={!inStock}
          onClick={onAdd}
          className="
            shrink-0 min-h-12 px-5 rounded-xl
            bg-[var(--color-berry)] disabled:opacity-40
            text-white text-sm font-bold
            inline-flex items-center gap-2
            active:scale-95 transition
            touch-manipulation
          "
          aria-label={inStock ? `افزودن ${productName} به سبد` : 'ناموجود'}
        >
          <ShoppingCart className="w-4 h-4" aria-hidden />
          {inStock ? 'افزودن' : 'ناموجود'}
        </button>
      </div>
    </div>
  );
}

export default StickyAddToCartBar;

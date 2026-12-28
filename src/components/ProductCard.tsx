/**
 * کارت محصول — memo + تصویر lazy + هاور دسکتاپ بدون layout thrash
 */
import { memo, useCallback } from 'react';
import { ShoppingCart, Heart, Scale } from 'lucide-react';
import { OptimizedImage } from './OptimizedImage';

export interface ProductCardProduct {
  id: string;
  name: string;
  price: number;
  compareAtPrice?: number;
  imageUrl?: string;
  tag?: string;
  tags?: string[];
  stock: number;
  origin?: string;
  packCount?: string;
}

interface ProductCardProps {
  product: ProductCardProduct;
  onAdd: (id: string) => void;
  onOpen: (id: string) => void;
  onToggleWishlist?: (id: string) => void;
  onCompare?: (id: string) => void;
  isWishlisted?: boolean;
  formatToman: (n: number) => string;
  /** اولویت تصویر (۲–۳ کارت اول) */
  priority?: boolean;
}

function toPersianDigits(n: number | string): string {
  return String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function ProductCardInner({
  product,
  onAdd,
  onOpen,
  onToggleWishlist,
  onCompare,
  isWishlisted,
  formatToman,
  priority = false,
}: ProductCardProps) {
  const discount =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;
  const available = product.stock > 0;
  const isLowStock = available && product.stock <= 5;

  const open = useCallback(() => onOpen(product.id), [onOpen, product.id]);
  const add = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (available) onAdd(product.id);
    },
    [onAdd, product.id, available]
  );

  return (
    <article
      className="
        group relative bg-white dark:bg-[#1E111A] rounded-2xl border border-[#F1DBE4] dark:border-[#3A2233]
        overflow-hidden shadow-sm
        transition-[transform,box-shadow,border-color] duration-300 ease-out
        hover:shadow-xl hover:-translate-y-1 hover:border-[#E8B4C8]
        cursor-pointer content-visibility-auto
        will-change-transform
      "
      style={{ containIntrinsicSize: '280px 380px' }}
      onClick={open}
    >
      <div className="relative aspect-square overflow-hidden bg-[#FFF7FA] dark:bg-[#190E16]">
        <OptimizedImage
          src={product.imageUrl || '/images/logo/logo.png'}
          alt={product.name}
          aspectRatio="1/1"
          priority={priority}
          className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
        />

        <div className="absolute top-2.5 right-2.5 z-10 flex flex-col gap-1.5 items-end max-w-[70%]">
          {discount > 0 && (
            <span className="px-2 py-0.5 rounded-md bg-[#C62872] text-white text-[10px] font-bold">
              {toPersianDigits(discount)}٪
            </span>
          )}
          {isLowStock && (
            <span className="px-2 py-0.5 rounded-md bg-amber-500/90 text-white text-[10px] font-bold">
              موجودی کم
            </span>
          )}
          {!available && (
            <span className="px-2 py-0.5 rounded-md bg-[#2A1320]/75 text-white text-[10px] font-bold">
              ناموجود
            </span>
          )}
        </div>

        <div className="absolute top-2.5 left-2.5 z-10 flex flex-col gap-1.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
          {onToggleWishlist && (
            <button
              type="button"
              aria-label="علاقه‌مندی"
              onClick={(e) => {
                e.stopPropagation();
                onToggleWishlist(product.id);
              }}
              className="w-9 h-9 rounded-full bg-white/95 dark:bg-[#2A1A24]/95 border border-[#F1DBE4] flex items-center justify-center shadow-sm"
            >
              <Heart
                className={`w-4 h-4 ${isWishlisted ? 'fill-[#C62872] text-[#C62872]' : 'text-[#6C4F5E]'}`}
              />
            </button>
          )}
          {onCompare && (
            <button
              type="button"
              aria-label="مقایسه"
              onClick={(e) => {
                e.stopPropagation();
                onCompare(product.id);
              }}
              className="w-9 h-9 rounded-full bg-white/95 dark:bg-[#2A1A24]/95 border border-[#F1DBE4] flex items-center justify-center shadow-sm"
            >
              <Scale className="w-4 h-4 text-[#6C4F5E]" />
            </button>
          )}
        </div>
      </div>

      <div className="p-3.5 sm:p-4 space-y-2">
        <h3 className="text-sm sm:text-[15px] font-bold text-[#2A1320] dark:text-white leading-snug line-clamp-2 min-h-[2.5rem]">
          {product.name}
        </h3>
        {(product.origin || product.packCount) && (
          <p className="text-[11px] text-[#8E6E7F] line-clamp-1">
            {[product.origin, product.packCount].filter(Boolean).join(' · ')}
          </p>
        )}
        <div className="flex items-end justify-between gap-2 pt-1">
          <div className="min-w-0">
            <p className="text-base sm:text-lg font-extrabold text-[#C62872] tabular-nums">
              {formatToman(product.price)}
            </p>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <p className="text-[11px] text-[#9A7A88] line-through tabular-nums">
                {formatToman(product.compareAtPrice)}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={!available}
            onClick={add}
            className="shrink-0 w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#C62872] disabled:bg-[#C62872]/40 text-white flex items-center justify-center hover:bg-[#A31D5C] active:scale-95 transition-transform"
            aria-label="افزودن به سبد"
          >
            <ShoppingCart className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
}

export const ProductCard = memo(ProductCardInner);
export default ProductCard;

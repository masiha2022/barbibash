/**
 * کارت محصول — Step 1
 * - برچسب‌های خواناتر (Badge)
 * - دکمه اشتراک (Web Share / کپی لینک)
 * - memo + تصویر lazy + a11y
 */
import { memo, useCallback, useState } from 'react';
import { ShoppingCart, Heart, Scale, Share2, Check } from 'lucide-react';
import { OptimizedImage } from './OptimizedImage';
import { Badge } from './Badge';
import { shareProductLink } from '../utils/share';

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
  shortDescription?: string;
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
  /** بازخورد اختیاری بعد از اشتراک */
  onShareResult?: (result: 'shared' | 'copied' | 'failed') => void;
}

function toPersianDigits(n: number | string): string {
  return String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function mapTagToVariant(tag: string): 'new' | 'bestseller' | 'discount' | 'popular' | 'custom' {
  const t = tag.trim();
  if (t.includes('پرفروش')) return 'bestseller';
  if (t.includes('جدید')) return 'new';
  if (t.includes('تخفیف') || t.includes('ویژه')) return 'discount';
  if (t.includes('محبوب')) return 'popular';
  return 'custom';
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
  onShareResult,
}: ProductCardProps) {
  const [shareState, setShareState] = useState<'idle' | 'done'>('idle');

  const discount =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;
  const available = product.stock > 0;
  const isLowStock = available && product.stock <= 5;
  const tagList =
    product.tags && product.tags.length > 0
      ? product.tags
      : product.tag
        ? [product.tag]
        : [];

  const open = useCallback(() => onOpen(product.id), [onOpen, product.id]);
  const add = useCallback(
    (e: React.MouseEvent | React.KeyboardEvent) => {
      e.stopPropagation();
      if (available) onAdd(product.id);
    },
    [onAdd, product.id, available]
  );

  const share = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      const result = await shareProductLink({
        id: product.id,
        name: product.name,
        text: product.shortDescription,
      });
      onShareResult?.(result);
      if (result === 'shared' || result === 'copied') {
        setShareState('done');
        window.setTimeout(() => setShareState('idle'), 2000);
      }
    },
    [product.id, product.name, product.shortDescription, onShareResult]
  );

  return (
    <article
      className="
        bb-card group relative overflow-hidden
        cursor-pointer content-visibility-auto
        motion-safe:hover:-translate-y-0.5
        focus-within:ring-2 focus-within:ring-[var(--color-berry)] focus-within:ring-offset-2
      "
      style={{ containIntrinsicSize: '280px 380px' }}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      }}
      role="link"
      tabIndex={0}
      aria-label={`${product.name} — ${formatToman(product.price)}`}
    >
      <div className="relative aspect-square overflow-hidden bg-[var(--color-surface-muted)]">
        <OptimizedImage
          src={product.imageUrl || '/images/logo/logo.png'}
          alt={product.name}
          aspectRatio="1/1"
          priority={priority}
          className="w-full h-full transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.03]"
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
        />

        {/* Badges — خوانا و متمایز */}
        <div className="absolute top-2 right-2 flex flex-col gap-1.5 items-end z-10 max-w-[75%]">
          {discount > 0 && (
            <Badge variant="discount" pulse={discount >= 15}>
              ٪{toPersianDigits(discount)} تخفیف
            </Badge>
          )}
          {isLowStock && (
            <Badge variant="lowstock" pulse>
              فقط {toPersianDigits(product.stock)} عدد
            </Badge>
          )}
          {!available && <Badge variant="custom">ناموجود</Badge>}
          {tagList.slice(0, 2).map((t) => (
            <Badge key={t} variant={mapTagToVariant(t)} showIcon>
              {t}
            </Badge>
          ))}
        </div>

        {/* اقدامات سریع: علاقه‌مندی، مقایسه، اشتراک */}
        <div className="absolute top-2 left-2 flex flex-col gap-1.5 z-10 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
          {onToggleWishlist && (
            <button
              type="button"
              aria-label={isWishlisted ? 'حذف از علاقه‌مندی' : 'افزودن به علاقه‌مندی'}
              aria-pressed={isWishlisted}
              onClick={(e) => {
                e.stopPropagation();
                onToggleWishlist(product.id);
              }}
              className="w-11 h-11 sm:w-9 sm:h-9 rounded-full bg-white/95 dark:bg-[var(--color-surface-muted)]/95 border border-[var(--color-line)] flex items-center justify-center shadow-sm cursor-pointer"
            >
              <Heart
                className={`w-4 h-4 ${isWishlisted ? 'fill-[var(--color-berry)] text-[var(--color-berry)]' : 'text-[var(--color-ink-muted)]'}`}
              />
            </button>
          )}
          {onCompare && (
            <button
              type="button"
              aria-label="افزودن به مقایسه"
              onClick={(e) => {
                e.stopPropagation();
                onCompare(product.id);
              }}
              className="w-11 h-11 sm:w-9 sm:h-9 rounded-full bg-white/95 dark:bg-[var(--color-surface-muted)]/95 border border-[var(--color-line)] flex items-center justify-center shadow-sm cursor-pointer"
            >
              <Scale className="w-4 h-4 text-[var(--color-ink-muted)]" />
            </button>
          )}
          <button
            type="button"
            aria-label="اشتراک‌گذاری محصول"
            onClick={share}
            className="w-11 h-11 sm:w-9 sm:h-9 rounded-full bg-white/95 dark:bg-[var(--color-surface-muted)]/95 border border-[var(--color-line)] flex items-center justify-center shadow-sm cursor-pointer"
          >
            {shareState === 'done' ? (
              <Check className="w-4 h-4 text-emerald-600" />
            ) : (
              <Share2 className="w-4 h-4 text-[var(--color-ink-muted)]" />
            )}
          </button>
        </div>
      </div>

      <div className="p-3.5 sm:p-4 space-y-2">
        <h3 className="text-sm sm:text-[15px] font-bold text-[var(--color-ink)] leading-snug line-clamp-2 min-h-[2.5rem]">
          {product.name}
        </h3>
        {(product.origin || product.packCount) && (
          <p className="bb-caption line-clamp-1">
            {[product.origin, product.packCount].filter(Boolean).join(' · ')}
          </p>
        )}
        <div className="flex items-end justify-between gap-2 pt-1">
          <div className="min-w-0">
            <p className="text-base sm:text-lg font-extrabold text-[var(--color-berry)] tabular-nums bb-price">
              {formatToman(product.price)}
            </p>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <p className="text-[11px] text-[var(--color-ink-subtle)] line-through tabular-nums">
                {formatToman(product.compareAtPrice)}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={!available}
            onClick={add}
            className="shrink-0 min-h-11 min-w-11 px-2.5 sm:px-3 rounded-xl bg-[var(--color-berry)] disabled:opacity-40 text-white inline-flex items-center justify-center gap-1.5 hover:bg-[var(--color-berry-hover)] active:scale-95 transition-transform cursor-pointer text-xs font-bold"
            aria-label={available ? `افزودن ${product.name} به سبد` : 'ناموجود'}
          >
            <ShoppingCart className="w-4 h-4 shrink-0" aria-hidden />
            <span className="hidden sm:inline">{available ? 'افزودن' : 'ناموجود'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}

export const ProductCard = memo(ProductCardInner);
export default ProductCard;

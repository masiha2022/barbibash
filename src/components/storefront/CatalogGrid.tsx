/**
 * گرید کاتالوگ محصولات — جدا از App برای کاهش re-render بدنه
 */
import { memo } from 'react';
import { ProductCard } from '../ProductCard';
import type { Product } from '../../types';
import { formatToman, toPersianDigits } from '../../utils/format';

export interface CatalogGridProps {
  products: Product[];
  wishlistIds: string[];
  onOpen: (productId: string) => void;
  onAdd: (productId: string) => void;
  onToggleWishlist: (id: string) => void;
  onCompare?: (id: string) => void;
  compareIds?: string[];
  hasMore: boolean;
  onShowMore: () => void;
  totalFiltered: number;
  emptyMessage?: string;
}

function CatalogGridInner({
  products,
  wishlistIds,
  onOpen,
  onAdd,
  onToggleWishlist,
  onCompare,
  compareIds = [],
  hasMore,
  onShowMore,
  totalFiltered,
  emptyMessage = 'محصولی با این فیلتر یافت نشد.',
}: CatalogGridProps) {
  if (products.length === 0) {
    return (
      <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-8 text-center text-sm text-[var(--color-ink-muted)]">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
        {products.map((product, index) => (
          <ProductCard
            key={product.id}
            product={product}
            onAdd={() => onAdd(product.id)}
            onOpen={() => onOpen(product.id)}
            onToggleWishlist={onToggleWishlist}
            onCompare={onCompare}
            isWishlisted={wishlistIds.includes(product.id)}
            formatToman={formatToman}
            priority={index < 3}
          />
        ))}
      </div>
      {hasMore && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={onShowMore}
            className="px-5 py-2.5 rounded-lg border border-[var(--color-line)] text-sm font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] cursor-pointer"
          >
            نمایش بیشتر ({toPersianDigits(totalFiltered - products.length)} باقی‌مانده)
          </button>
        </div>
      )}
    </div>
  );
}

export const CatalogGrid = memo(CatalogGridInner);

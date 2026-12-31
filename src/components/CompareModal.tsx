import { X } from 'lucide-react';
import type { CategoryInfo, Product } from '../types';
import { formatToman, toPersianDigits } from '../utils/format';
import { StudioVessel } from './StudioVessel';

interface CompareModalProps {
  open: boolean;
  products: Product[];
  allProducts: Product[];
  categories: CategoryInfo[];
  onClose: () => void;
  onToggleProduct: (id: string) => void;
  onAddToCart: (productId: string, variantId: string | undefined, qty: number) => void;
}

export function CompareModal({
  open,
  products,
  allProducts,
  categories,
  onClose,
  onToggleProduct,
  onAddToCart,
}: CompareModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-6 animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="مقایسه محصولات"
    >
      <div
        className="w-full max-w-5xl max-h-[90vh] overflow-y-auto bg-[var(--color-surface)] rounded-xl border border-[var(--color-line)] shadow-2xl p-6 sm:p-8 space-y-6 animate-panel-rise"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--color-line)] pb-4">
          <div>
            <h2 className="text-lg font-bold text-[var(--color-ink)]">مقایسه تخصصی محصولات</h2>
            <p className="text-xs text-[var(--color-ink-muted)] mt-1">
              تا ۳ محصول را برای مقایسه قیمت، کشور سازنده، ترکیبات و مزایا انتخاب کنید.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-[var(--color-surface-muted)] dark:hover:bg-[var(--color-surface-muted)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Selector row */}
        <div className="flex flex-wrap gap-2">
          {allProducts.map((p) => {
            const selected = products.some((x) => x.id === p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onToggleProduct(p.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  selected
                    ? 'border-[var(--color-berry)] bg-[var(--color-berry)] text-white'
                    : 'border-[var(--color-line)] text-[var(--color-ink-muted)] dark:text-[var(--color-ink-subtle)] hover:border-[var(--color-berry)]'
                }`}
              >
                {p.name}
              </button>
            );
          })}
        </div>

        {products.length === 0 ? (
          <p className="py-12 text-center text-sm text-[var(--color-ink-muted)]">
            لطفاً حداقل دو محصول را از بالا انتخاب کنید.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse min-w-[600px] text-xs">
              <thead>
                <tr className="border-b border-[var(--color-line)]">
                  <th className="py-3 px-3 w-36 text-[var(--color-ink-muted)] font-semibold">مشخصات</th>
                  {products.map((p) => (
                    <th key={p.id} className="py-3 px-4 align-top">
                      <div className="space-y-2.5">
                        <div className="w-full aspect-[4/3] max-w-[180px] rounded-lg overflow-hidden border border-[var(--color-line)]">
                          <StudioVessel
                            theme={p.vesselTheme}
                            imageUrl={p.imageUrl}
                            alt={p.name}
                            sku={p.sku}
                          />
                        </div>
                        <p className="text-sm font-bold text-[var(--color-ink)]">{p.name}</p>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-line)] text-[var(--color-ink-muted)]">
                <tr>
                  <td className="py-3 px-3 font-semibold text-[var(--color-ink-muted)]">قیمت نهایی</td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3 px-4 font-bold text-sm text-[var(--color-ink)] tabular-nums">
                      {formatToman(p.price)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-3 font-semibold text-[var(--color-ink-muted)]">دسته‌بندی</td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3 px-4">
                      {categories.find((c) => c.id === p.category)?.shortLabel || p.category}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-3 font-semibold text-[var(--color-ink-muted)]">کشور سازنده</td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3 px-4">{p.origin || '—'}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-3 font-semibold text-[var(--color-ink-muted)]">تعداد / حجم</td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3 px-4">{p.packCount || '—'}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-3 font-semibold text-[var(--color-ink-muted)]">موجودی</td>
                  {products.map((p) => (
                    <td key={p.id} className={`py-3 px-4 font-medium ${p.inStock && p.stock > 0 ? 'text-[var(--color-berry)]' : 'text-[var(--color-danger)]'}`}>
                      {p.inStock && p.stock > 0 ? `موجود (${toPersianDigits(p.stock)})` : 'ناموجود'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-3 font-semibold text-[var(--color-ink-muted)] align-top">مزایای کلیدی</td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3 px-4 align-top">
                      <ul className="space-y-1.5 list-disc pr-4">
                        {p.benefits.slice(0, 4).map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ul>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-3 font-semibold text-[var(--color-ink-muted)]">اقدام</td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3 px-4">
                      <button
                        type="button"
                        disabled={!p.inStock || p.stock <= 0}
                        onClick={() => onAddToCart(p.id, p.variants?.[0]?.id, 1)}
                        className="px-4 py-2 rounded-lg bg-[var(--color-berry)] hover:bg-[var(--color-berry-hover)] disabled:opacity-45 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        افزودن به سبد
                      </button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

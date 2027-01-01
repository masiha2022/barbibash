/**
 * شیت فیلتر موبایل – جایگزین اسکرول افقی شلوغ (فاز ۲ UX)
 * مسیر هدف: src/components/MobileFilterSheet.tsx  (فایل جدید)
 *
 * تغییر قابل مشاهده:
 * - در موبایل به‌جای ردیف طولانی فیلتر، یک دکمه «فیلتر» باز می‌شود
 * - شیت پایین‌صفحه با گزینه‌های دسته / قیمت / موجودی
 * - تجربه تمیزتر و استاندارد فروشگاه‌های ۲۰۲۶
 */

import { useState } from 'react';
import { Filter, X, Check } from 'lucide-react';

export interface FilterOption {
  id: string;
  label: string;
}

interface MobileFilterSheetProps {
  categories: FilterOption[];
  priceBuckets: FilterOption[];
  selectedCategory: string;
  selectedPrice: string;
  onlyInStock: boolean;
  onCategoryChange: (id: string) => void;
  onPriceChange: (id: string) => void;
  onOnlyInStockChange: (v: boolean) => void;
  onReset: () => void;
  resultCount?: number;
}

export function MobileFilterSheet({
  categories,
  priceBuckets,
  selectedCategory,
  selectedPrice,
  onlyInStock,
  onCategoryChange,
  onPriceChange,
  onOnlyInStockChange,
  onReset,
  resultCount,
}: MobileFilterSheetProps) {
  const [open, setOpen] = useState(false);

  const activeCount =
    (selectedCategory && selectedCategory !== 'all' ? 1 : 0) +
    (selectedPrice && selectedPrice !== 'all' ? 1 : 0) +
    (onlyInStock ? 1 : 0);

  return (
    <div className="sm:hidden" dir="rtl">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="
          inline-flex items-center gap-2 h-10 px-3 rounded-full
          border border-[var(--color-line)]
          bg-white dark:bg-[var(--color-surface)]
          text-xs font-semibold
        "
        aria-expanded={open}
      >
        <Filter className="w-3.5 h-3.5" />
        فیلتر
        {activeCount > 0 && (
          <span className="min-w-5 h-5 px-1 rounded-full bg-[var(--color-berry)] text-white text-[10px] flex items-center justify-center">
            {activeCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-0 z-[90] flex flex-col justify-end">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label="بستن فیلتر"
            onClick={() => setOpen(false)}
          />
          <div
            className="
              relative bg-white dark:bg-[var(--color-surface)]
              rounded-t-2xl max-h-[80vh] overflow-y-auto
              shadow-2xl p-4 space-y-4
              pb-[max(1rem,env(safe-area-inset-bottom))]
            "
            role="dialog"
            aria-modal="true"
            aria-label="فیلتر محصولات"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">فیلتر محصولات</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-2 rounded-full hover:bg-[var(--color-surface-muted)]"
                aria-label="بستن"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <section>
              <h3 className="text-xs font-semibold text-[var(--color-ink-muted)] mb-2">دسته‌بندی</h3>
              <div className="flex flex-wrap gap-2">
                {categories.map((c) => {
                  const active = selectedCategory === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onCategoryChange(c.id)}
                      className={`
                        px-3 py-1.5 rounded-full text-xs font-medium border
                        ${active
                          ? 'bg-[var(--color-berry)] text-white border-[var(--color-berry)]'
                          : 'border-[var(--color-line)] text-[var(--color-ink)]'}
                      `}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
            </section>

            <section>
              <h3 className="text-xs font-semibold text-[var(--color-ink-muted)] mb-2">سقف قیمت</h3>
              <div className="flex flex-wrap gap-2">
                {priceBuckets.map((p) => {
                  const active = selectedPrice === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onPriceChange(p.id)}
                      className={`
                        px-3 py-1.5 rounded-full text-xs font-medium border
                        ${active
                          ? 'bg-[var(--color-berry)] text-white border-[var(--color-berry)]'
                          : 'border-[var(--color-line)] text-[var(--color-ink)]'}
                      `}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </section>

            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={onlyInStock}
                onChange={(e) => onOnlyInStockChange(e.target.checked)}
                className="rounded border-[var(--color-line)]"
              />
              فقط کالاهای موجود
            </label>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  onReset();
                }}
                className="flex-1 h-11 rounded-xl border border-[var(--color-line)] text-xs font-semibold"
              >
                حذف فیلترها
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex-1 h-11 rounded-xl bg-[var(--color-berry)] text-white text-xs font-bold inline-flex items-center justify-center gap-1"
              >
                <Check className="w-4 h-4" />
                {typeof resultCount === 'number'
                  ? `مشاهده ${resultCount} محصول`
                  : 'اعمال فیلتر'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default MobileFilterSheet;

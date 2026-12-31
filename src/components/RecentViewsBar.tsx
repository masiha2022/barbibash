import { useEffect, useState } from 'react';
import { Clock, X } from 'lucide-react';

interface RecentProduct {
  id: string;
  name: string;
  imageUrl?: string;
  price: number;
  viewedAt: number;
}

interface RecentViewsBarProps {
  products: Array<{ id: string; name: string; imageUrl?: string; price: number }>;
  onSelect: (id: string) => void;
  maxItems?: number;
}

const STORAGE_KEY = 'barbibash_recent_views';

/**
 * نوار بازدیدهای اخیر (localStorage)
 * کمک به بازگشت کاربر به محصولاتی که قبلاً دیده
 */
export function RecentViewsBar({ products, onSelect, maxItems = 8 }: RecentViewsBarProps) {
  const [recent, setRecent] = useState<RecentProduct[]>([]);
  const [dismissed, setDismissed] = useState(false);

  // بارگذاری از localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: RecentProduct[] = JSON.parse(raw);
        // فقط محصولاتی که هنوز در کاتالوگ هستند
        const valid = parsed
          .filter((r) => products.some((p) => p.id === r.id))
          .slice(0, maxItems);
        setRecent(valid);
      }
    } catch {
      // ignore
    }
  }, [products, maxItems]);

  // تابع اضافه کردن بازدید (باید از صفحه محصول صدا زده شود)
  // این کامپوننت فقط نمایش می‌دهد

  if (dismissed || recent.length < 2) return null;

  return (
    <div className="bg-[var(--color-canvas)] border-b border-[var(--color-line)] py-2.5">
      <div className="max-w-6xl mx-auto px-4 flex items-center gap-3">
        <div className="flex items-center gap-1.5 text-[var(--color-ink-muted)] text-xs font-medium shrink-0">
          <Clock className="w-3.5 h-3.5" />
          <span>بازدیدهای اخیر</span>
        </div>

        <div className="flex gap-2 overflow-x-auto scrollbar-hide flex-1 py-1">
          {recent.map((item) => (
            <button
              key={item.id}
              onClick={() => onSelect(item.id)}
              className="flex items-center gap-2 bg-white border border-[var(--color-line)] rounded-full pl-1 pr-3 py-1
                         hover:border-[var(--color-champagne)] hover:shadow-sm transition-all shrink-0 text-xs"
            >
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="w-7 h-7 rounded-full object-cover"
                  loading="lazy"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-[var(--color-surface-muted)]" />
              )}
              <span className="text-[var(--color-ink)] max-w-[100px] truncate">{item.name}</span>
            </button>
          ))}
        </div>

        <button
          onClick={() => setDismissed(true)}
          className="p-1 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] shrink-0"
          aria-label="بستن"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

/** تابع کمکی برای ثبت بازدید (در ProductDetailModal صدا بزنید) */
export function recordProductView(product: {
  id: string;
  name: string;
  imageUrl?: string;
  price: number;
}) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    let list: RecentProduct[] = raw ? JSON.parse(raw) : [];

    // حذف تکراری
    list = list.filter((p) => p.id !== product.id);

    // اضافه به ابتدا
    list.unshift({
      ...product,
      viewedAt: Date.now(),
    });

    // حداکثر ۱۲ مورد
    list = list.slice(0, 12);

    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

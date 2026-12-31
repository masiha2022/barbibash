import { useMemo, useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import type { Product } from '../types';
import { formatToman, toPersianDigits } from '../utils/format';
import { StudioVessel } from './StudioVessel';

interface RitualBuilderSectionProps {
  products: Product[];
  onOpenProduct: (product: Product) => void;
  onAddMultiple: (items: Product[]) => void;
}

const RITUAL_IMAGE = '/images/banners/ritual.webp';

const RITUALS = [
  {
    id: 'starter',
    label: 'کنترل اشتها و شروع سریع',
    eyebrow: 'برنامه پیشنهادی ۰۱',
    title: 'تعادل اشتها در ۳۰ روز اول',
    desc: 'ترکیب دو محصول پرطرفدار برای شروع منظم، کنترل ریزه‌خواری و کاهش استرس روزهای نخست رژیم.',
    productIds: ['diamond-slim', 'easy-slim'],
  },
  {
    id: 'intense',
    label: 'چربی‌سوزی و انرژی',
    eyebrow: 'برنامه پیشنهادی ۰۲',
    title: 'تمرکز بر متابولیسم و استقامت',
    desc: 'مناسب افرادی که در کنار پیاده‌روی یا تمرین روزانه به‌دنبال حفظ انرژی و نتیجه محسوس‌تر هستند.',
    productIds: ['slim-boost', 'black-slim'],
  },
  {
    id: 'classic',
    label: 'مقایسه گزینه‌های کلاسیک',
    eyebrow: 'برنامه پیشنهادی ۰۳',
    title: 'سه انتخاب محبوب و امتحان‌پس‌داده',
    desc: 'گزینه‌های شناخته‌شده و خوش‌نام مجموعه باربی باش برای انتخاب مطمئن بر اساس تجربه مشتریان.',
    productIds: ['five-s', 'gloria', 'papaya-slim'],
  },
];

export function RitualBuilderSection({
  products,
  onOpenProduct,
  onAddMultiple,
}: RitualBuilderSectionProps) {
  const [activeId, setActiveId] = useState(RITUALS[0].id);
  const [imgFailed, setImgFailed] = useState(false);

  const activeRitual = RITUALS.find((r) => r.id === activeId) || RITUALS[0];

  const ritualProducts = useMemo(() => {
    const matched = activeRitual.productIds
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p));
    if (matched.length > 0) return matched;
    return products.filter((p) => p.inStock && p.stock > 0).slice(0, 2);
  }, [activeRitual, products]);

  const inStockRitual = useMemo(
    () => ritualProducts.filter((p) => p.inStock && p.stock > 0),
    [ritualProducts]
  );

  const totalPrice = useMemo(
    () => inStockRitual.reduce((sum, p) => sum + p.price, 0),
    [inStockRitual]
  );

  if (ritualProducts.length === 0) return null;

  return (
    <section className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 pb-20">
      <div className="relative rounded-2xl overflow-hidden bg-[var(--color-canvas)] border border-[var(--color-surface-muted)] shadow-xl shadow-[var(--color-ink)]/10">
        {/* Background editorial photography */}
        <div className="absolute inset-0" aria-hidden="true">
          {!imgFailed ? (
            <img
              src={RITUAL_IMAGE}
              alt="برنامه پیشنهادی اختصاصی باربی باش"
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-[22%_center]"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[var(--color-surface-muted)] via-[var(--color-canvas)] to-[var(--color-canvas)]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-l from-[var(--color-canvas)]/96 via-[var(--color-canvas)]/86 to-[var(--color-canvas)]/35" />
        </div>

        <div className="relative z-10 p-7 sm:p-11 lg:p-14 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Right editorial controls & copy */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-2.5">
              <p className="text-xs font-medium text-[var(--color-champagne)]">{activeRitual.eyebrow}</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-white leading-snug text-balance">
                {activeRitual.title}
              </h2>
              <p className="text-sm text-[var(--color-line)] leading-[1.85] max-w-lg">
                {activeRitual.desc}
              </p>
            </div>

            {/* Interactive regimen switcher */}
            <div className="flex flex-wrap gap-2">
              {RITUALS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setActiveId(r.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer border ${
                    activeId === r.id
                      ? 'bg-[var(--color-berry)] border-[var(--color-berry)] text-white'
                      : 'bg-white/6 border-white/18 text-[var(--color-line)] hover:bg-white/12'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            {/* Summary & one-click routine add */}
            <div className="pt-4 border-t border-white/14 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[11px] text-[var(--color-ink-subtle)]">
                  جمع کل {toPersianDigits(inStockRitual.length)} محصول موجود این برنامه
                </p>
                <p className="text-xl font-bold text-white tabular-nums mt-0.5">
                  {formatToman(totalPrice)}
                </p>
              </div>
              <button
                type="button"
                disabled={inStockRitual.length === 0}
                onClick={() => onAddMultiple(inStockRitual)}
                className="px-6 py-3 rounded-lg bg-[var(--color-champagne)] hover:bg-[var(--color-champagne)] disabled:opacity-50 text-[var(--color-surface)] text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>افزودن کل برنامه به سبد</span>
              </button>
            </div>
          </div>

          {/* Left crisp product showcase cards */}
          <div className="lg:col-span-6">
            <div
              className={`grid gap-4 ${
                ritualProducts.length === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'
              }`}
            >
              {ritualProducts.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onOpenProduct(p)}
                  className="group bg-white rounded-xl overflow-hidden text-right flex flex-col border border-white/20 shadow-lg shadow-black/30 hover:-translate-y-1 transition-transform duration-200 cursor-pointer"
                >
                  <div className="aspect-[4/3] w-full bg-white border-b border-[var(--color-berry-soft)]">
                    <StudioVessel
                      theme={p.vesselTheme}
                      imageUrl={p.imageUrl}
                      alt={p.name}
                      sku={p.sku}
                    />
                  </div>
                  <div className="p-3.5 space-y-1 flex-1 flex flex-col">
                    <span className="text-[11px] text-[var(--color-ink-subtle)] font-serif">
                      گام {toPersianDigits(`0${idx + 1}`)}
                    </span>
                    <p className="text-xs sm:text-sm font-bold text-[var(--color-ink)] group-hover:text-[var(--color-berry)] transition-colors line-clamp-1">
                      {p.name}
                    </p>
                    <div className="mt-auto pt-2 flex items-center justify-between text-xs">
                      <span className="font-bold text-[var(--color-ink)] tabular-nums">
                        {formatToman(p.price)}
                      </span>
                      <ArrowLeft className="w-3.5 h-3.5 text-[var(--color-berry)]" />
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

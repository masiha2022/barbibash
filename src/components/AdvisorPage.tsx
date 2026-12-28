import { ArrowRight } from 'lucide-react';
import type { Product, StoreSettings } from '../types';
import { WellnessAdvisorSection } from './WellnessAdvisorSection';

interface AdvisorPageProps {
  products: Product[];
  settings: StoreSettings;
  onOpenProduct: (product: Product) => void;
  onAddToCart: (productId: string, variantId: string | undefined, quantity: number) => void;
  onBack: () => void;
}

export function AdvisorPage({
  products,
  settings,
  onOpenProduct,
  onAddToCart,
  onBack,
}: AdvisorPageProps) {
  return (
    <div className="min-h-screen bg-[#FFF7FA] dark:bg-[#150B13]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-8 lg:py-12 space-y-6">
        <div className="space-y-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm text-[#6C4F5E] dark:text-[#C0B1B8] hover:text-[#C62872]"
          >
            <ArrowRight className="w-4 h-4" aria-hidden />
            بازگشت به فروشگاه
          </button>
          <p className="text-xs font-medium text-[#6C4F5E] dark:text-[#C0B1B8]">مشاوره تخصصی</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#2A1320] dark:text-[#FDF2F6]">
            مشاور هوشمند تناسب اندام
          </h1>
          <p className="text-sm text-[#6C4F5E] dark:text-[#C0B1B8] max-w-2xl leading-relaxed">
            بر اساس قد، وزن، هدف و سطح فعالیت، شاخص BMI و نیاز تقریبی کالری، پروتئین و آب محاسبه می‌شود
            و از میان محصولات موجود باربی باش پیشنهاد مناسب ارائه می‌گردد. مکمل جایگزین مشاوره پزشکی نیست.
          </p>
        </div>

        <div className="rounded-2xl border border-[#F1DBE4] dark:border-[#3A2233] bg-white dark:bg-[#1E111A] overflow-hidden p-4 sm:p-6">
          <WellnessAdvisorSection
            products={products}
            settings={settings}
            onOpenProduct={onOpenProduct}
            onAddToCart={onAddToCart}
          />
        </div>
      </div>
    </div>
  );
}

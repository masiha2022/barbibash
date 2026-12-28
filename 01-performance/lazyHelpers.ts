/**
 * Helperهای عملکرد و Code-Splitting
 * پوشش پیشنهادات: 11, 13, 15, 18
 * مسیر پیشنهادی: src/utils/lazyHelpers.ts
 */
import { lazy, ComponentType } from 'react';

/** Lazy load با نام نمایشی برای DevTools */
export function lazyNamed<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  name: string
) {
  const Comp = lazy(factory);
  // @ts-expect-error displayName
  Comp.displayName = `Lazy(${name})`;
  return Comp;
}

/** Intersection Observer ساده برای لود تدریجی */
export function createLazyLoader(
  callback: (entry: IntersectionObserverEntry) => void,
  options?: IntersectionObserverInit
) {
  if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
    return { observe: () => {}, disconnect: () => {} };
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          callback(entry);
          observer.unobserve(entry.target);
        }
      });
    },
    {
      rootMargin: '200px',
      threshold: 0.01,
      ...options,
    }
  );

  return {
    observe: (el: Element) => observer.observe(el),
    disconnect: () => observer.disconnect(),
  };
}

/**
 * مثال استفاده در App.tsx:
 *
 * import { lazyNamed } from './utils/lazyHelpers';
 * import { Suspense } from 'react';
 *
 * const ProductDetailModal = lazyNamed(
 *   () => import('./components/ProductDetailModal').then(m => ({ default: m.ProductDetailModal })),
 *   'ProductDetailModal'
 * );
 * const CompareModal = lazyNamed(
 *   () => import('./components/CompareModal').then(m => ({ default: m.CompareModal })),
 *   'CompareModal'
 * );
 * const AdminPanel = lazyNamed(
 *   () => import('./components/AdminPanel').then(m => ({ default: m.AdminPanel })),
 *   'AdminPanel'
 * );
 * const ArticleModal = lazyNamed(
 *   () => import('./components/ArticleModal').then(m => ({ default: m.ArticleModal })),
 *   'ArticleModal'
 * );
 *
 * // در JSX:
 * <Suspense fallback={<div className="fixed inset-0 bg-black/20 flex items-center justify-center z-50"><div className="w-10 h-10 border-2 border-[#C62872] border-t-transparent rounded-full animate-spin" /></div>}>
 *   {selectedProduct && <ProductDetailModal ... />}
 * </Suspense>
 */
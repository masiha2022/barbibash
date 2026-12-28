/**
 * Helperهای عملکرد و Code-Splitting
 * پوشش پیشنهادات: 11, 13, 15, 18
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

/** مثال استفاده در App.tsx:
 *
 * const ProductDetailModal = lazyNamed(
 *   () => import('./components/ProductDetailModal'),
 *   'ProductDetailModal'
 * );
 * const AdminPanel = lazyNamed(
 *   () => import('./components/AdminPanel'),
 *   'AdminPanel'
 * );
 * const CompareModal = lazyNamed(
 *   () => import('./components/CompareModal'),
 *   'CompareModal'
 * );
 */

/** Intersection Observer ساده برای لود تدریجی */
export function createLazyLoader(
  callback: (entry: IntersectionObserverEntry) => void,
  options?: IntersectionObserverInit
) {
  if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
    return { observe: () => {}, disconnect: () => {} };
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        callback(entry);
        observer.unobserve(entry.target);
      }
    });
  }, {
    rootMargin: '200px',
    threshold: 0.01,
    ...options,
  });

  return {
    observe: (el: Element) => observer.observe(el),
    disconnect: () => observer.disconnect(),
  };
}

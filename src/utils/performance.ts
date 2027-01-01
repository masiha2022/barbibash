/**
 * ابزارهای کمکی Performance – فاز ۱
 * مسیر پیشنهادی: src/utils/performance.ts
 * (فایل جدید – می‌تواند بعداً به پروژه اضافه شود)
 */

/** گزارش ساده Core Web Vitals به کنسول یا analytics */
export function reportWebVitals(onReport?: (metric: { name: string; value: number }) => void) {
  if (typeof window === 'undefined' || !('PerformanceObserver' in window)) return;

  try {
    // LCP
    const lcpObserver = new PerformanceObserver((list) => {
      const entries = list.getEntries();
      const last = entries[entries.length - 1] as PerformanceEntry & { startTime: number };
      const value = last.startTime;
      onReport?.({ name: 'LCP', value });
      console.debug('[CWV] LCP:', Math.round(value), 'ms');
    });
    lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true });

    // CLS
    let clsValue = 0;
    const clsObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { hadRecentInput: boolean; value: number })[]) {
        if (!entry.hadRecentInput) {
          clsValue += entry.value;
        }
      }
      onReport?.({ name: 'CLS', value: clsValue });
    });
    clsObserver.observe({ type: 'layout-shift', buffered: true });

    // INP (تقریبی با event timing)
    const inpObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { duration: number })[]) {
        if (entry.duration > 0) {
          onReport?.({ name: 'INP-approx', value: entry.duration });
        }
      }
    });
    inpObserver.observe({ type: 'event', buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
  } catch (e) {
    console.warn('Web Vitals observer failed', e);
  }
}

/** Preload یک تصویر برای LCP */
export function preloadImage(href: string, type?: string) {
  if (typeof document === 'undefined') return;
  const link = document.createElement('link');
  link.rel = 'preload';
  link.as = 'image';
  link.href = href;
  if (type) link.type = type;
  document.head.appendChild(link);
}

/**
 * Core Web Vitals reporter — optional post-deploy measurement
 * Uses PerformanceObserver when available; sends to gtag if present.
 * Does not invent metrics; only reports observed values.
 */

export type VitalName = 'LCP' | 'INP' | 'CLS' | 'FCP' | 'TTFB';

export interface VitalMetric {
  name: VitalName;
  value: number;
  rating: 'good' | 'needs-improvement' | 'poor';
}

function rate(name: VitalName, value: number): VitalMetric['rating'] {
  const thresholds: Record<VitalName, [number, number]> = {
    LCP: [2500, 4000],
    INP: [200, 500],
    CLS: [0.1, 0.25],
    FCP: [1800, 3000],
    TTFB: [800, 1800],
  };
  const [good, poor] = thresholds[name];
  if (value <= good) return 'good';
  if (value <= poor) return 'needs-improvement';
  return 'poor';
}

function report(metric: VitalMetric) {
  if (typeof window === 'undefined') return;
  const w = window as Window & { gtag?: (...args: unknown[]) => void; dataLayer?: unknown[] };
  if (w.gtag) {
    w.gtag('event', metric.name, {
      event_category: 'Web Vitals',
      value: Math.round(metric.name === 'CLS' ? metric.value * 1000 : metric.value),
      event_label: metric.rating,
      non_interaction: true,
    });
  }
  if (typeof process !== 'undefined' && process.env?.NODE_ENV === 'development') {
    console.log('[WebVitals]', metric.name, metric.value, metric.rating);
  }
}

/** Call once after app mount to observe CWV when the browser supports it. */
export function initWebVitals() {
  if (typeof window === 'undefined' || typeof PerformanceObserver === 'undefined') return;

  try {
    // LCP
    const lcpObs = new PerformanceObserver((list) => {
      const entries = list.getEntries();
      const last = entries[entries.length - 1] as PerformanceEntry & { startTime: number };
      if (last) report({ name: 'LCP', value: last.startTime, rating: rate('LCP', last.startTime) });
    });
    lcpObs.observe({ type: 'largest-contentful-paint', buffered: true });
  } catch { /* unsupported */ }

  try {
    // CLS
    let cls = 0;
    const clsObs = new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as Array<PerformanceEntry & { hadRecentInput?: boolean; value?: number }>) {
        if (!entry.hadRecentInput && typeof entry.value === 'number') cls += entry.value;
      }
      report({ name: 'CLS', value: cls, rating: rate('CLS', cls) });
    });
    clsObs.observe({ type: 'layout-shift', buffered: true });
  } catch { /* unsupported */ }

  try {
    // INP (approx via event timing when available)
    const inpObs = new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as Array<PerformanceEntry & { duration: number; name: string }>) {
        if (entry.duration > 0) {
          report({ name: 'INP', value: entry.duration, rating: rate('INP', entry.duration) });
        }
      }
    });
    inpObs.observe({ type: 'event', buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
  } catch { /* unsupported */ }

  // TTFB from navigation timing
  try {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    if (nav) {
      const ttfb = nav.responseStart - nav.requestStart;
      report({ name: 'TTFB', value: ttfb, rating: rate('TTFB', ttfb) });
    }
  } catch { /* ignore */ }
}

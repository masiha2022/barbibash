/**
 * ردیابی رویدادها — GA4 + سفارشی
 * پوشش پیشنهادات: 76, 91, 92, 98
 */

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

type EventParams = Record<string, string | number | boolean | undefined>;

export function trackEvent(eventName: string, params?: EventParams) {
  try {
    // Google Analytics 4
    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
      window.gtag('event', eventName, params);
    }

    // dataLayer (GTM)
    if (typeof window !== 'undefined' && Array.isArray(window.dataLayer)) {
      window.dataLayer.push({
        event: eventName,
        ...params,
      });
    }

    // Console در حالت توسعه
    if (import.meta.env?.DEV) {
      console.debug('[track]', eventName, params);
    }
  } catch {
    // silent fail
  }
}

/** رویدادهای استاندارد فروشگاه */
export const ShopEvents = {
  viewProduct: (id: string, name: string, price?: number) =>
    trackEvent('view_item', {
      item_id: id,
      item_name: name,
      price,
      currency: 'IRR',
    }),

  addToCart: (id: string, name: string, quantity = 1, price?: number) =>
    trackEvent('add_to_cart', {
      item_id: id,
      item_name: name,
      quantity,
      price,
      currency: 'IRR',
    }),

  beginCheckout: (value: number, itemsCount: number) =>
    trackEvent('begin_checkout', {
      value,
      currency: 'IRR',
      items_count: itemsCount,
    }),

  generateLead: (source: string, extra?: EventParams) =>
    trackEvent('generate_lead', { source, ...extra }),

  search: (query: string) => trackEvent('search', { search_term: query }),

  viewArticle: (id: string, title: string) =>
    trackEvent('view_article', { article_id: id, article_title: title }),

  compareProducts: (ids: string[]) =>
    trackEvent('compare_products', { product_ids: ids.join(',') }),

  useAdvisor: (bmi?: number, goal?: string) =>
    trackEvent('use_advisor', { bmi, goal }),
} as const;

/** UTM helper */
export function getUtmParams(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const params = new URLSearchParams(window.location.search);
  const utm: Record<string, string> = {};
  ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(
    (key) => {
      const val = params.get(key);
      if (val) utm[key] = val;
    }
  );
  return utm;
}

export function storeUtmOnce() {
  if (typeof window === 'undefined') return;
  const utm = getUtmParams();
  if (Object.keys(utm).length > 0) {
    try {
      localStorage.setItem('bb_utm', JSON.stringify(utm));
    } catch {
      /* ignore */
    }
  }
}

export function getStoredUtm(): Record<string, string> {
  try {
    const raw = localStorage.getItem('bb_utm');
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

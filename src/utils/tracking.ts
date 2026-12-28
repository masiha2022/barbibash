/**
 * لایه ردیابی استاندارد برای GA4 و رویدادهای داخلی
 * با حفظ سازگاری با دامنه فعلی
 */

declare global {
  interface Window {
    gtag?: (...args: any[]) => void;
    dataLayer?: any[];
  }
}

export function trackEvent(
  eventName: string,
  params: Record<string, string | number | boolean | undefined> = {}
) {
  // Google Analytics 4
  if (typeof window !== 'undefined' && window.gtag) {
    window.gtag('event', eventName, {
      ...params,
      send_to: 'default',
    });
  }

  // dataLayer (برای GTM در صورت استفاده)
  if (typeof window !== 'undefined' && window.dataLayer) {
    window.dataLayer.push({
      event: eventName,
      ...params,
    });
  }

  // لاگ توسعه
  if (process.env.NODE_ENV === 'development') {
    console.log('[Track]', eventName, params);
  }
}

/** رویدادهای استاندارد پیشنهادی */
export const Events = {
  VIEW_PRODUCT: 'view_item',
  ADD_TO_CART: 'add_to_cart',
  GENERATE_LEAD: 'generate_lead', // کلیک واتساپ
  BEGIN_CHECKOUT: 'begin_checkout',
  SEARCH: 'search',
  SHARE: 'share',
} as const;

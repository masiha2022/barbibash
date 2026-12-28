/**
 * لایه ردیابی استاندارد برای GA4 و رویدادهای داخلی
 * با حفظ سازگاری با دامنه فعلی و خرید واتساپ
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
  if (typeof process !== 'undefined' && process.env?.NODE_ENV === 'development') {
    console.log('[Track]', eventName, params);
  }
}

/** رویدادهای استاندارد پیشنهادی برای funnel کامل */
export const Events = {
  VIEW_PRODUCT: 'view_item',
  VIEW_ITEM_LIST: 'view_item_list',
  ADD_TO_CART: 'add_to_cart',
  REMOVE_FROM_CART: 'remove_from_cart',
  VIEW_CART: 'view_cart',
  BEGIN_CHECKOUT: 'begin_checkout',
  GENERATE_LEAD: 'generate_lead', // کلیک واتساپ / ثبت سفارش
  SEARCH: 'search',
  SHARE: 'share',
  SELECT_ITEM: 'select_item',
  ADD_TO_WISHLIST: 'add_to_wishlist',
  VIEW_PROMOTION: 'view_promotion',
  SELECT_PROMOTION: 'select_promotion',
} as const;

/** ردیابی مشاهده محصول با جزئیات */
export function trackViewProduct(product: {
  id: string;
  name: string;
  price: number;
  category?: string;
}) {
  trackEvent(Events.VIEW_PRODUCT, {
    item_id: product.id,
    item_name: product.name,
    price: product.price,
    item_category: product.category,
    currency: 'IRR',
  });
}

/** ردیابی افزودن به سبد */
export function trackAddToCart(product: {
  id: string;
  name: string;
  price: number;
  quantity?: number;
  category?: string;
}) {
  trackEvent(Events.ADD_TO_CART, {
    item_id: product.id,
    item_name: product.name,
    price: product.price,
    quantity: product.quantity || 1,
    item_category: product.category,
    currency: 'IRR',
  });
}

/** ردیابی شروع چک‌اوت واتساپ */
export function trackBeginCheckout(value: number, itemsCount: number) {
  trackEvent(Events.BEGIN_CHECKOUT, {
    currency: 'IRR',
    value,
    items_count: itemsCount,
  });
}

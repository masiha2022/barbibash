/**
 * لایه Analytics استاندارد – فاز ۲
 * مسیر هدف: src/utils/analytics.ts  (فایل جدید)
 *
 * هدف:
 * - eventهای استاندارد e-commerce (GA4 + سیستم داخلی)
 * - Funnel قابل ردیابی: view_item → add_to_cart → begin_checkout → generate_lead
 * - سازگار با api.trackEvent موجود و GA Measurement ID در تنظیمات
 */

import { api } from '../api';

type GaEventParams = Record<string, string | number | boolean | undefined | object | unknown[]>;

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

function sendGa(eventName: string, params: GaEventParams = {}) {
  if (typeof window === 'undefined') return;
  if (typeof window.gtag === 'function') {
    window.gtag('event', eventName, params);
  } else if (Array.isArray(window.dataLayer)) {
    window.dataLayer.push({ event: eventName, ...params });
  }
}

/** مشاهده محصول */
export function trackViewItem(product: {
  id: string;
  name: string;
  price: number;
  category?: string;
}) {
  api.trackEvent('view', product.id);
  sendGa('view_item', {
    currency: 'IRR',
    value: product.price,
    items: [
      {
        item_id: product.id,
        item_name: product.name,
        item_category: product.category || 'supplement',
        price: product.price,
        quantity: 1,
      },
    ],
  });
}

/** افزودن به سبد */
export function trackAddToCart(product: {
  id: string;
  name: string;
  price: number;
  quantity?: number;
  category?: string;
}) {
  const qty = product.quantity ?? 1;
  api.trackEvent('cart', product.id);
  sendGa('add_to_cart', {
    currency: 'IRR',
    value: product.price * qty,
    items: [
      {
        item_id: product.id,
        item_name: product.name,
        item_category: product.category || 'supplement',
        price: product.price,
        quantity: qty,
      },
    ],
  });
}

/** شروع مسیر خرید (باز شدن سبد / آماده‌سازی واتساپ) */
export function trackBeginCheckout(cart: {
  total: number;
  items: Array<{ id: string; name: string; price: number; quantity: number }>;
}) {
  sendGa('begin_checkout', {
    currency: 'IRR',
    value: cart.total,
    items: cart.items.map((i) => ({
      item_id: i.id,
      item_name: i.name,
      price: i.price,
      quantity: i.quantity,
    })),
  });
}

/** کلیک واتساپ = generate_lead (تبدیل اصلی فروشگاه) */
export function trackGenerateLead(payload: {
  productId?: string;
  productName?: string;
  value?: number;
  source?: string;
}) {
  if (payload.productId) {
    api.trackEvent('whatsapp', payload.productId);
  } else {
    api.trackEvent('whatsapp', payload.source || 'general');
  }
  sendGa('generate_lead', {
    currency: 'IRR',
    value: payload.value ?? 0,
    item_id: payload.productId,
    item_name: payload.productName,
    lead_source: payload.source || 'whatsapp',
  });
}

/** جستجو */
export function trackSearch(query: string) {
  const key = query.trim().slice(0, 80) || '(empty)';
  api.trackEvent('search', key);
  sendGa('search', { search_term: key });
}

/** مشاهده مقاله */
export function trackViewArticle(article: { id: string; title: string }) {
  sendGa('view_item', {
    item_id: `article_${article.id}`,
    item_name: article.title,
    item_category: 'article',
  });
}

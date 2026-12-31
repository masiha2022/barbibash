/**
 * Trust counters for storefront strips.
 * Prefers real data from orders/reviews; falls back to neutral copy without fake numbers.
 */

import type { Order, Review, Product } from '../types';

export interface TrustStats {
  /** Approved review count (real) */
  reviewCount: number;
  /** Distinct products with stock */
  inStockCount: number;
  /** Orders in last 24h if orders array provided */
  ordersLast24h: number | null;
  /** Average rating 1–5 if reviews exist */
  avgRating: number | null;
}

export function computeTrustStats(input: {
  reviews?: Review[];
  products?: Product[];
  orders?: Order[];
}): TrustStats {
  const reviews = (input.reviews || []).filter((r) => r.approved !== false);
  const products = input.products || [];
  const orders = input.orders || [];

  const reviewCount = reviews.length;
  const inStockCount = products.filter((p) => p.inStock && p.published !== false).length;

  let ordersLast24h: number | null = null;
  if (orders.length > 0) {
    const since = Date.now() - 24 * 60 * 60 * 1000;
    ordersLast24h = orders.filter((o) => {
      const t = Date.parse(o.createdAt);
      return Number.isFinite(t) && t >= since;
    }).length;
  }

  let avgRating: number | null = null;
  if (reviews.length > 0) {
    const sum = reviews.reduce((s, r) => s + (r.rating || 0), 0);
    avgRating = Math.round((sum / reviews.length) * 10) / 10;
  }

  return { reviewCount, inStockCount, ordersLast24h, avgRating };
}

/** Human-readable Persian lines — never invents counts */
export function trustStatLines(stats: TrustStats): string[] {
  const lines: string[] = [];
  if (stats.avgRating != null && stats.reviewCount > 0) {
    lines.push(`میانگین رضایت ${stats.avgRating} از ۵ (${stats.reviewCount} نظر)`);
  } else if (stats.reviewCount > 0) {
    lines.push(`${stats.reviewCount} نظر تأییدشده`);
  }
  if (stats.inStockCount > 0) {
    lines.push(`${stats.inStockCount} محصول موجود`);
  }
  if (stats.ordersLast24h != null && stats.ordersLast24h > 0) {
    lines.push(`${stats.ordersLast24h} سفارش در ۲۴ ساعت گذشته`);
  }
  return lines;
}

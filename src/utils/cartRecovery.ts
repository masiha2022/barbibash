/**
 * ریکاوری سبد و تبدیل – فاز ۵
 * مسیر هدف: src/utils/cartRecovery.ts  (فایل جدید)
 *
 * هدف:
 * - ذخیره پایدار سبد + زمان آخرین تغییر
 * - امکان بازیابی بعد از بستن مرورگر
 * - آماده‌سازی پیام واتساپ غنی‌تر
 */

import type { CartItem } from '../types';

const CART_KEY = 'barbibash_cart_v1';
const CART_META_KEY = 'barbibash_cart_meta_v1';

export interface CartMeta {
  updatedAt: string;
  source?: string;
}

export function loadCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCart(items: CartItem[], source?: string) {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
    const meta: CartMeta = {
      updatedAt: new Date().toISOString(),
      source,
    };
    localStorage.setItem(CART_META_KEY, JSON.stringify(meta));
  } catch {
    // ignore quota errors
  }
}

export function loadCartMeta(): CartMeta | null {
  try {
    const raw = localStorage.getItem(CART_META_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CartMeta;
  } catch {
    return null;
  }
}

export function clearCart() {
  try {
    localStorage.removeItem(CART_KEY);
    localStorage.removeItem(CART_META_KEY);
  } catch {
    // ignore
  }
}

/** آیا سبد قدیمی‌تر از N ساعت است؟ (برای نمایش پیام بازیابی) */
export function isCartStale(hours = 24): boolean {
  const meta = loadCartMeta();
  if (!meta?.updatedAt) return false;
  const age = Date.now() - new Date(meta.updatedAt).getTime();
  return age > hours * 60 * 60 * 1000;
}

/**
 * ساخت متن آماده واتساپ از سبد
 */
export function buildWhatsAppCartMessage(opts: {
  items: Array<{ name: string; quantity: number; unitPrice: number; variantLabel?: string }>;
  total: number;
  customerName?: string;
  trackingHint?: string;
  phone?: string;
}): string {
  const lines: string[] = [];
  lines.push('سلام، می‌خواهم سفارش ثبت کنم:');
  lines.push('');
  opts.items.forEach((item, i) => {
    const variant = item.variantLabel ? ` (${item.variantLabel})` : '';
    lines.push(
      `${i + 1}. ${item.name}${variant} × ${item.quantity} = ${(item.unitPrice * item.quantity).toLocaleString('fa-IR')} تومان`
    );
  });
  lines.push('');
  lines.push(`جمع: ${opts.total.toLocaleString('fa-IR')} تومان`);
  if (opts.customerName) lines.push(`نام: ${opts.customerName}`);
  if (opts.trackingHint) lines.push(`کد پیگیری موقت: ${opts.trackingHint}`);
  lines.push('');
  lines.push('لطفاً راهنمایی کنید.');
  return lines.join('\n');
}

/** ساخت لینک wa.me */
export function buildWhatsAppLink(phone: string, text: string): string {
  const cleaned = phone.replace(/\D/g, '');
  return `https://wa.me/${cleaned}?text=${encodeURIComponent(text)}`;
}

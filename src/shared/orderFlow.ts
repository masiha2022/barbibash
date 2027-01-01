/**
 * قرارداد واحد جریان سفارش — منبع حقیقت مشترک UI و Worker
 * هیچ انتقال وضعیت یا قانون مهلت/موجودی خارج از این فایل تعریف نشود.
 */

import type { Order, OrderStatus } from '../types';

export type OrderActor = 'customer' | 'admin' | 'system';

export interface OrderEvent {
  id: string;
  at: string;
  by: OrderActor;
  type: string;
  message: string;
  internal?: boolean;
}

/** اقلام لازم برای رزرو موجودی */
export interface StockLine {
  productId: string;
  quantity: number;
}

export const ORDER_PIPELINE: OrderStatus[] = [
  'pending',
  'confirmed',
  'payment_review',
  'ready_to_ship',
  'shipped',
  'delivered',
];

/** مهلت بارگذاری فیش از لحظهٔ تأیید سفارش (روز) */
export const RECEIPT_WINDOW_DAYS = 7;

/**
 * سفارش‌های pending بدون تأیید ادمین پس از این تعداد روز
 * به‌صورت سیستمی لغو و موجودی رزرو‌شده آزاد می‌شود.
 */
export const PENDING_HOLD_DAYS = 3;

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'در انتظار تأیید',
  confirmed: 'منتظر فیش',
  payment_review: 'بررسی فیش',
  ready_to_ship: 'بسته‌بندی',
  shipped: 'ارسال‌شده',
  delivered: 'تحویل‌شده',
  cancelled: 'لغو‌شده',
};

/**
 * نقشه انتقال وضعیت مجاز (ادمین / سیستم).
 * هر انتقال خارج از این جدول باید توسط Worker رد شود.
 */
export const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['payment_review', 'cancelled'],
  /** confirmed در payment_review = رد فیش برای تعویض توسط مشتری */
  payment_review: ['ready_to_ship', 'confirmed', 'cancelled'],
  ready_to_ship: ['shipped', 'cancelled'],
  shipped: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
};

export function receiptUrls(o: Pick<Order, 'paymentReceiptUrl' | 'paymentReceiptUrls'>): string[] {
  if (Array.isArray(o.paymentReceiptUrls) && o.paymentReceiptUrls.length) {
    return o.paymentReceiptUrls.filter(Boolean).slice(0, 3);
  }
  return o.paymentReceiptUrl ? [o.paymentReceiptUrl] : [];
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  if (from === to) return true;
  return (ALLOWED_TRANSITIONS[from] || []).includes(to);
}

export function daysSince(iso?: string): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return 0;
  return Math.floor((Date.now() - t) / 86_400_000);
}

export function receiptWindowStart(o: Pick<Order, 'confirmedAt' | 'createdAt'>): string {
  return o.confirmedAt || o.createdAt;
}

export function receiptDaysLeft(o: Order): number | null {
  if (o.status !== 'confirmed' && o.status !== 'payment_review') return null;
  return RECEIPT_WINDOW_DAYS - daysSince(receiptWindowStart(o));
}

export function isReceiptWindowOpen(o: Order): boolean {
  if (o.status === 'payment_review') return true;
  if (o.status !== 'confirmed') return false;
  const left = receiptDaysLeft(o);
  return left === null || left > 0;
}

export function customerNextAction(o: Order): string {
  switch (o.status) {
    case 'pending':
      return 'منتظر تأیید فروشگاه. تا قبل از تأیید می‌توانید مشخصات را ویرایش کنید.';
    case 'confirmed': {
      const left = receiptDaysLeft(o);
      if (left !== null && left <= 0) {
        return 'مهلت بارگذاری فیش تمام شده. با پشتیبانی تماس بگیرید.';
      }
      const dayPart = left !== null ? ` (${left} روز مانده)` : '';
      return `فیش واریزی را بارگذاری کنید — تا ۳ تصویر${dayPart}. در صورت رد فیش، تا تأیید می‌توانید تعویض کنید.`;
    }
    case 'payment_review':
      return 'فیش در صف بررسی است. تا اعلام نتیجه اقدامی لازم نیست.';
    case 'ready_to_ship':
      return 'فیش تأیید شد؛ سفارش در حال بسته‌بندی و آماده‌سازی ارسال است.';
    case 'shipped':
      return o.postalTrackingNumber
        ? `ارسال شد · رهگیری: ${o.postalTrackingNumber}`
        : 'مرسوله ارسال شد.';
    case 'delivered':
      return 'تحویل شد. سپاس از خرید شما.';
    case 'cancelled':
      return o.customerMessage || o.cancelReason || 'سفارش لغو شده است.';
    default:
      return '';
  }
}

export function adminNextAction(o: Order): string {
  switch (o.status) {
    case 'pending':
      return 'موجودی را بررسی کنید → تأیید (واتساپ کارت) یا رد با علت';
    case 'confirmed': {
      const n = receiptUrls(o).length;
      const left = receiptDaysLeft(o);
      if (left !== null && left <= 0) return 'مهلت فیش گذشته — رد/انقضا یا تمدید دستی';
      if (n > 0) return `${n} فیش ثبت شده — به صف بررسی بفرستید یا یادآوری کنید`;
      return `منتظر فیش مشتری${left !== null ? ` · ${left} روز مانده` : ''}`;
    }
    case 'payment_review':
      return 'فیش را بررسی کنید → تأیید (بسته‌بندی) یا رد با علت (مشتری تعویض می‌کند)';
    case 'ready_to_ship':
      return 'با مشخصات گیرنده بسته‌بندی کنید و ارسال + کد رهگیری ثبت کنید';
    case 'shipped':
      return o.postalTrackingNumber
        ? 'پس از تحویل، سفارش را تکمیل کنید'
        : 'کد رهگیری را ثبت و پس از تحویل تکمیل کنید';
    case 'delivered':
      return 'بایگانی — اقدامی لازم نیست';
    case 'cancelled':
      return 'لغو شده';
    default:
      return '';
  }
}

export function canCustomerEdit(o: Order): boolean {
  return o.status === 'pending' || o.status === 'confirmed';
}

export function canCustomerUploadReceipt(o: Order): boolean {
  if (o.status === 'payment_review') return true;
  if (o.status === 'confirmed') return isReceiptWindowOpen(o);
  return false;
}

export function canCustomerDelete(o: Order): boolean {
  return o.status === 'pending';
}

export function makeEvent(
  by: OrderActor,
  type: string,
  message: string,
  internal = false
): OrderEvent {
  return {
    id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    at: new Date().toISOString(),
    by,
    type,
    message,
    internal: internal || undefined,
  };
}

export function statusCustomerMessage(status: OrderStatus, extra?: string): string {
  const map: Partial<Record<OrderStatus, string>> = {
    confirmed:
      'سفارش تأیید شد. شماره کارت از واتساپ ارسال شد؛ طی ۷ روز فیش را (تا ۳ تصویر) از حساب کاربری بارگذاری کنید.',
    payment_review: 'فیش دریافت شد و در صف بررسی قرار گرفت.',
    ready_to_ship: 'فیش تأیید شد. سفارش برای بسته‌بندی و ارسال در صف است.',
    shipped: extra ? `سفارش ارسال شد. کد رهگیری: ${extra}` : 'سفارش ارسال شد.',
    delivered: 'سفارش با موفقیت تحویل شد. از خرید شما سپاسگزاریم.',
    cancelled: extra || 'سفارش لغو شد.',
  };
  return map[status] || STATUS_LABEL[status];
}

export function publicTimeline(o: Order): OrderEvent[] {
  const events = Array.isArray(o.timeline) ? o.timeline : [];
  return events.filter((e) => !e.internal);
}

export function packagingSummary(o: Order): string {
  const ship =
    o.shippingMethod === 'tipax' ? 'تیپاکس' : o.shippingMethod === 'courier' ? 'پیک' : 'پست';
  const items = (o.items || [])
    .map((i) => `• ${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ''} × ${i.quantity}`)
    .join('\n');
  return [
    `📦 ${o.trackingCode}`,
    `گیرنده: ${o.customerName}`,
    `موبایل: ${o.phone}`,
    `ارسال: ${ship}${o.shippingNote ? ` · ${o.shippingNote}` : ''}`,
    `آدرس: ${o.city}${o.postalCode ? ` · ${o.postalCode}` : ''}`,
    o.address,
    '',
    'اقلام:',
    items,
    o.notes ? `\nیادداشت: ${o.notes}` : '',
  ]
    .filter((x) => x !== undefined)
    .join('\n');
}

export function pipelineIndex(status: OrderStatus): number {
  if (status === 'cancelled') return -1;
  return ORDER_PIPELINE.indexOf(status);
}

/* -------------------------------------------------------------------------- */
/* رزرو نرم موجودی — قوانین مشترک Worker                                      */
/* -------------------------------------------------------------------------- */

/**
 * آیا با لغو از وضعیت `from` باید موجودی رزرو‌شده آزاد شود؟
 * پس از ready_to_ship موجودی «مصرف‌شده» تلقی می‌شود و دیگر برنمی‌گردد
 * (مگر سیاست انبار جداگانه).
 */
export function shouldReleaseStockOnCancel(from: OrderStatus): boolean {
  return from === 'pending' || from === 'confirmed' || from === 'payment_review';
}

/**
 * رزرو نرم: موجودی قابل‌فروش را کم می‌کند.
 * در صورت کمبود، هیچ تغییری اعمال نمی‌شود و خطا برمی‌گردد.
 *
 * @param getStock خواندن موجودی فعلی محصول
 * @param setStock نوشتن موجودی جدید + inStock
 */
export function reserveStockLines(
  lines: StockLine[],
  getStock: (productId: string) => number | null,
  setStock: (productId: string, next: number) => void
): { ok: true } | { ok: false; error: string; productId?: string } {
  // فاز ۱: اعتبارسنجی همه خطوط بدون mutate
  for (const line of lines) {
    const qty = Math.max(0, Math.floor(Number(line.quantity) || 0));
    if (qty <= 0) continue;
    const available = getStock(line.productId);
    if (available === null) {
      return { ok: false, error: 'یکی از محصولات سبد خرید یافت نشد.', productId: line.productId };
    }
    if (available < qty) {
      return {
        ok: false,
        error: `موجودی کافی نیست (درخواست ${qty}، موجود ${available}).`,
        productId: line.productId,
      };
    }
  }
  // فاز ۲: اعمال رزرو
  for (const line of lines) {
    const qty = Math.max(0, Math.floor(Number(line.quantity) || 0));
    if (qty <= 0) continue;
    const available = getStock(line.productId) ?? 0;
    setStock(line.productId, Math.max(0, available - qty));
  }
  return { ok: true };
}

/**
 * آزادسازی رزرو — فقط یک‌بار برای هر سفارش (باید با stockReleased در Worker گارد شود).
 */
export function releaseStockLines(
  lines: StockLine[],
  getStock: (productId: string) => number | null,
  setStock: (productId: string, next: number) => void
): void {
  for (const line of lines) {
    const qty = Math.max(0, Math.floor(Number(line.quantity) || 0));
    if (qty <= 0) continue;
    const available = getStock(line.productId);
    if (available === null) continue;
    setStock(line.productId, available + qty);
  }
}

export function isPendingHoldExpired(o: Pick<Order, 'status' | 'createdAt'>): boolean {
  return o.status === 'pending' && daysSince(o.createdAt) >= PENDING_HOLD_DAYS;
}

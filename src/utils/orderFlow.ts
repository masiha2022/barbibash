import type { Order, OrderStatus } from '../types';

export type OrderActor = 'customer' | 'admin' | 'system';

export interface OrderEvent {
  id: string;
  at: string;
  by: OrderActor;
  /** کلید رویداد برای منطق */
  type: string;
  /** متن قابل‌نمایش برای مشتری (اگر public) */
  message: string;
  /** فقط ادمین */
  internal?: boolean;
}

export const ORDER_PIPELINE: OrderStatus[] = [
  'pending',
  'confirmed',
  'payment_review',
  'ready_to_ship',
  'shipped',
  'delivered',
];

/** برچسب کوتاه وضعیت — یکسان برای ادمین و مشتری */
export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'در انتظار تأیید',
  confirmed: 'منتظر فیش',
  payment_review: 'بررسی فیش',
  ready_to_ship: 'آماده‌سازی ارسال',
  shipped: 'ارسال‌شده',
  delivered: 'تحویل‌شده',
  cancelled: 'لغو‌شده',
};

export function receiptUrls(o: Pick<Order, 'paymentReceiptUrl' | 'paymentReceiptUrls'>): string[] {
  if (Array.isArray(o.paymentReceiptUrls) && o.paymentReceiptUrls.length) {
    return o.paymentReceiptUrls.filter(Boolean).slice(0, 3);
  }
  return o.paymentReceiptUrl ? [o.paymentReceiptUrl] : [];
}

/** اقدام بعدی مشتری — فقط یک جمله */
export function customerNextAction(o: Order): string {
  switch (o.status) {
    case 'pending':
      return 'منتظر تأیید فروشگاه بمانید. تا قبل از تأیید می‌توانید مشخصات را ویرایش کنید.';
    case 'confirmed':
      return 'فیش واریزی را از بخش سفارش‌ها بارگذاری کنید (تا ۳ تصویر).';
    case 'payment_review':
      return 'فیش در حال بررسی است. نیازی به اقدام مجدد نیست مگر پیام جدیدی دریافت کنید.';
    case 'ready_to_ship':
      return 'سفارش در حال بسته‌بندی است.';
    case 'shipped':
      return o.postalTrackingNumber
        ? `مرسوله ارسال شد. کد رهگیری: ${o.postalTrackingNumber}`
        : 'مرسوله ارسال شد.';
    case 'delivered':
      return 'سفارش تحویل شده است.';
    case 'cancelled':
      return o.customerMessage || o.cancelReason || 'این سفارش لغو شده است.';
    default:
      return '';
  }
}

/** اقدام بعدی ادمین — یک جمله */
export function adminNextAction(o: Order): string {
  switch (o.status) {
    case 'pending':
      return 'موجودی را بررسی و تأیید یا رد کنید.';
    case 'confirmed': {
      const n = receiptUrls(o).length;
      return n > 0
        ? `${n} فیش ثبت شده — در صورت نیاز یادآوری یا رد.`
        : 'منتظر بارگذاری فیش توسط مشتری.';
    }
    case 'payment_review':
      return 'فیش را بررسی و تأیید یا با ذکر علت رد کنید.';
    case 'ready_to_ship':
      return 'بسته‌بندی کنید و پس از تحویل به پست، ارسال را ثبت کنید.';
    case 'shipped':
      return o.postalTrackingNumber
        ? 'منتظر تحویل نهایی؛ در صورت نیاز کد رهگیری را اصلاح کنید.'
        : 'کد رهگیری پستی را ثبت کنید و پس از تحویل، تکمیل کنید.';
    case 'delivered':
      return 'بایگانی — اقدامی لازم نیست.';
    case 'cancelled':
      return 'لغو شده — بایگانی.';
    default:
      return '';
  }
}

/** آیا مشتری مجاز به ویرایش مشخصات است */
export function canCustomerEdit(o: Order): boolean {
  return o.status === 'pending' || o.status === 'confirmed';
}

/** آیا مشتری می‌تواند فیش آپلود/تعویض کند */
export function canCustomerUploadReceipt(o: Order): boolean {
  return o.status === 'confirmed' || o.status === 'payment_review';
}

/** آیا مشتری می‌تواند درخواست را حذف کند */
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

/** پیام استاندارد مشتری هنگام تغییر وضعیت توسط ادمین */
export function statusCustomerMessage(status: OrderStatus, extra?: string): string {
  const map: Partial<Record<OrderStatus, string>> = {
    confirmed: 'سفارش تأیید شد. لطفاً فیش واریزی را بارگذاری کنید.',
    payment_review: 'فیش دریافت شد و در صف بررسی قرار گرفت.',
    ready_to_ship: 'فیش تأیید شد. سفارش در حال آماده‌سازی برای ارسال است.',
    shipped: extra
      ? `سفارش ارسال شد. کد رهگیری: ${extra}`
      : 'سفارش ارسال شد.',
    delivered: 'سفارش با موفقیت تحویل شد. از خرید شما سپاسگزاریم.',
    cancelled: extra || 'سفارش لغو شد.',
  };
  return map[status] || STATUS_LABEL[status];
}

export function publicTimeline(o: Order): OrderEvent[] {
  const events = Array.isArray(o.timeline) ? o.timeline : [];
  return events.filter((e) => !e.internal);
}

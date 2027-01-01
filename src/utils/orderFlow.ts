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
      return 'منتظر تأیید فروشگاه. تا قبل از تأیید می‌توانید مشخصات را ویرایش کنید.';
    case 'confirmed':
      return 'طی ۷ روز فیش واریزی را بارگذاری کنید (تا ۳ تصویر). در صورت رد، امکان تعویض تا تأیید نهایی هست.';
    case 'payment_review':
      return 'فیش در صف بررسی است. تا اعلام نتیجه اقدامی لازم نیست.';
    case 'ready_to_ship':
      return 'فیش تأیید شد؛ سفارش برای بسته‌بندی و ارسال در صف است.';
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

/** اقدام بعدی ادمین — یک جمله */
export function adminNextAction(o: Order): string {
  switch (o.status) {
    case 'pending':
      return 'موجودی؟ تأیید → واتساپ کارت | رد → علت در حساب مشتری';
    case 'confirmed': {
      const n = receiptUrls(o).length;
      return n > 0
        ? `${n} فیش — یادآوری یا انتقال به بررسی`
        : 'منتظر فیش مشتری (مهلت ۷ روز از تأیید)';
    }
    case 'payment_review':
      return 'تأیید فیش → بسته‌بندی | رد با علت → مشتری تعویض می‌کند';
    case 'ready_to_ship':
      return 'بسته‌بندی با مشخصات کامل گیرنده و ثبت ارسال + رهگیری';
    case 'shipped':
      return o.postalTrackingNumber
        ? 'رهگیری ثبت شده — پس از تحویل تکمیل کنید'
        : 'کد رهگیری را ثبت و پس از تحویل تکمیل کنید';
    case 'delivered':
      return 'بایگانی';
    case 'cancelled':
      return 'لغو شده';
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
    confirmed: 'سفارش تأیید شد. شماره کارت از واتساپ ارسال شد؛ طی ۷ روز فیش را (تا ۳ تصویر) بارگذاری کنید.',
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

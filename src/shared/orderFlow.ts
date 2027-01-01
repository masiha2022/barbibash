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
  'awaiting_payment',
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
  confirmed: 'منتظر پرداخت',
  awaiting_payment: 'منتظر پرداخت',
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
  pending: ['awaiting_payment', 'confirmed', 'cancelled'],
  /** confirmed = سازگاری سفارش‌های قدیمی؛ awaiting_payment = منتظر پرداخت */
  confirmed: ['payment_review', 'cancelled'],
  awaiting_payment: ['payment_review', 'cancelled'],
  /** رد فیش → بازگشت به منتظر پرداخت برای تعویض فیش */
  payment_review: ['ready_to_ship', 'awaiting_payment', 'confirmed', 'cancelled'],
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

/** منتظر پرداخت/فیش (شامل confirmed قدیمی) */
export function isAwaitingPayment(status: OrderStatus | string): boolean {
  return status === 'awaiting_payment' || status === 'confirmed';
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
  if (!isAwaitingPayment(o.status) && o.status !== 'payment_review') return null;
  return RECEIPT_WINDOW_DAYS - daysSince(receiptWindowStart(o));
}

export function isReceiptWindowOpen(o: Order): boolean {
  if (o.status === 'payment_review') return true;
  if (!isAwaitingPayment(o.status)) return false;
  const left = receiptDaysLeft(o);
  return left === null || left > 0;
}

export function customerNextAction(o: Order): string {
  switch (o.status) {
    case 'pending':
      return 'منتظر تأیید فروشگاه. تا قبل از تأیید می‌توانید مشخصات را ویرایش کنید.';
    case 'confirmed':
    case 'awaiting_payment': {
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
    case 'confirmed':
    case 'awaiting_payment': {
      const n = receiptUrls(o).length;
      const left = receiptDaysLeft(o);
      if (left !== null && left <= 0) return 'مهلت فیش گذشته — رد/انقضا یا تمدید دستی';
      if (n > 0) return `${n} فیش ثبت شده — به صف بررسی بفرستید یا یادآوری کنید`;
      return `منتظر پرداخت مشتری${left !== null ? ` · ${left} روز مانده` : ''}`;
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

/** آیا هنوز هیچ فیشی روی سفارش ثبت نشده؟ */
export function hasNoReceipt(o: Pick<Order, 'paymentReceiptUrl' | 'paymentReceiptUrls'>): boolean {
  return receiptUrls(o).length === 0;
}

/**
 * ویرایش/حذف تا قبل از ثبت اولین فیش مجاز است.
 * منبع واحد برای UI و Worker.
 */
export function canEditOrDeleteOrder(o: Order): boolean {
  if (o.status === 'cancelled' || o.status === 'delivered' || o.status === 'shipped' || o.status === 'ready_to_ship') {
    return false;
  }
  // پس از هر فیش، قفل
  if (!hasNoReceipt(o)) return false;
  // pending یا منتظر پرداخت (confirmed/awaiting_payment) بدون فیش
  return o.status === 'pending' || isAwaitingPayment(o.status);
}

export function canCustomerEdit(o: Order): boolean {
  return canEditOrDeleteOrder(o);
}

export function canCustomerUploadReceipt(o: Order): boolean {
  // در وضعیت بررسی فیش، نوبت ادمین است — مشتری نباید دوباره آپلود کند
  if (o.status === 'payment_review') return false;
  // confirmed / awaiting_payment (و در صورت برگشت از رد فیش به awaiting_payment)
  if (isAwaitingPayment(o.status)) return isReceiptWindowOpen(o);
  return false;
}

export function canCustomerDelete(o: Order): boolean {
  return canEditOrDeleteOrder(o);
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
      'سفارش تأیید شد. مبلغ را واریز و فیش را (تا ۳ تصویر) از حساب کاربری یا سبد بارگذاری کنید.',
    awaiting_payment:
      'منتظر پرداخت: مبلغ را واریز و تصویر فیش واریزی را ارسال کنید.',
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
  return from === 'pending' || from === 'confirmed' || from === 'awaiting_payment' || from === 'payment_review';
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


/* -------------------------------------------------------------------------- */
/* موتور نوبت‌دهی پینگ‌پونگ — actionOwner / priority / stepper               */
/* -------------------------------------------------------------------------- */

export type ActionOwner = 'customer' | 'admin' | 'none';

export interface OrderActionMeta {
  actionOwner: ActionOwner;
  /** برچسب کوتاه برای بج و کارت */
  actionLabel: string;
  /** توضیح یک‌خطی برای مشتری */
  customerHint: string;
  /** توضیح یک‌خطی برای ادمین */
  adminHint: string;
  /** امتیاز اولویت — عدد بالاتر = بالاتر در لیست */
  priority: number;
}

export interface OrderMessage {
  id: string;
  sender: 'customer' | 'admin';
  text: string;
  createdAt: string;
  readByCustomer?: boolean;
  readByAdmin?: boolean;
}

/** مراحل استپر افقی مشتری (بدون cancelled) */
export const CUSTOMER_STEPPER_STEPS: { id: string; label: string; statuses: OrderStatus[] }[] = [
  { id: 'register', label: 'ثبت سفارش', statuses: ['pending'] },
  { id: 'payment', label: 'پرداخت و فیش', statuses: ['confirmed', 'awaiting_payment', 'payment_review'] },
  { id: 'pack', label: 'تأیید و بسته‌بندی', statuses: ['ready_to_ship'] },
  { id: 'ship', label: 'ارسال با کد رهگیری', statuses: ['shipped', 'delivered'] },
];

function hasUnreadFor(o: Order, who: 'customer' | 'admin'): boolean {
  const msgs = (o as Order & { messages?: OrderMessage[] }).messages;
  if (!Array.isArray(msgs) || msgs.length === 0) return false;
  if (who === 'customer') {
    return msgs.some((m) => m.sender === 'admin' && !m.readByCustomer);
  }
  return msgs.some((m) => m.sender === 'customer' && !m.readByAdmin);
}

function unreadCountFor(o: Order, who: 'customer' | 'admin'): number {
  const msgs = (o as Order & { messages?: OrderMessage[] }).messages;
  if (!Array.isArray(msgs)) return 0;
  if (who === 'customer') {
    return msgs.filter((m) => m.sender === 'admin' && !m.readByCustomer).length;
  }
  return msgs.filter((m) => m.sender === 'customer' && !m.readByAdmin).length;
}

/**
 * منبع حقیقت نوبت اقدام برای هر سفارش.
 * پیام خوانده‌نشده می‌تواند actionOwner را به طرف مقابل بکشد حتی اگر وضعیت پایدار باشد.
 */
export function getOrderActionMeta(o: Order): OrderActionMeta {
  const unreadCust = hasUnreadFor(o, 'customer');
  const unreadAdmin = hasUnreadFor(o, 'admin');
  const nRec = receiptUrls(o).length;

  // پیام خوانده‌نشده اولویت روی وضعیت دارد (چت پینگ‌پونگ)
  if (unreadCust && o.status !== 'cancelled' && o.status !== 'delivered') {
    return {
      actionOwner: 'customer',
      actionLabel: 'نوبت شما: پاسخ به پیام ادمین',
      customerHint: 'پیام جدیدی از فروشگاه دارید — پاسخ دهید.',
      adminHint: 'منتظر پاسخ مشتری به پیام.',
      priority: 90 + unreadCountFor(o, 'customer'),
    };
  }
  if (unreadAdmin && o.status !== 'cancelled' && o.status !== 'delivered') {
    return {
      actionOwner: 'admin',
      actionLabel: 'نوبت ادمین: پاسخ به پیام مشتری',
      customerHint: 'پیام شما ارسال شد؛ منتظر پاسخ فروشگاه باشید.',
      adminHint: 'پیام جدید مشتری — پاسخ دهید.',
      priority: 88 + unreadCountFor(o, 'admin'),
    };
  }

  switch (o.status) {
    case 'pending':
      return {
        actionOwner: 'admin',
        actionLabel: 'نوبت ادمین: تأیید یا رد سفارش',
        customerHint: 'منتظر تأیید فروشگاه. تا قبل از تأیید می‌توانید مشخصات را ویرایش کنید.',
        adminHint: 'موجودی را بررسی کنید → تأیید یا رد با علت.',
        priority: 70,
      };
    case 'confirmed':
    case 'awaiting_payment': {
      const left = receiptDaysLeft(o);
      if (left !== null && left <= 0) {
        return {
          actionOwner: 'admin',
          actionLabel: 'نوبت ادمین: مهلت پرداخت گذشته',
          customerHint: 'مهلت بارگذاری فیش تمام شده. با پشتیبانی در چت سفارش پیام بگذارید.',
          adminHint: 'مهلت فیش گذشته — رد/انقضا یا تمدید.',
          priority: 85,
        };
      }
      if (nRec > 0) {
        return {
          actionOwner: 'admin',
          actionLabel: 'نوبت ادمین: ارسال به صف بررسی فیش',
          customerHint: 'فیش ثبت شد. در صورت نیاز می‌توانید تصویر را عوض کنید.',
          adminHint: `${nRec} فیش ثبت شده — به صف بررسی بفرستید.`,
          priority: 75,
        };
      }
      return {
        actionOwner: 'customer',
        actionLabel: 'نوبت شما: تصویر فیش واریزی را ارسال کنید',
        customerHint:
          left !== null
            ? `مبلغ را واریز و فیش را بارگذاری کنید (تا ۳ تصویر · ${left} روز مانده).`
            : 'مبلغ را واریز و تصویر فیش واریزی را ارسال کنید.',
        adminHint: `منتظر پرداخت مشتری${left !== null ? ` · ${left} روز مانده` : ''}`,
        priority: 80,
      };
    }
    case 'payment_review':
      return {
        actionOwner: 'admin',
        actionLabel: 'نوبت ادمین: بررسی واریزی',
        customerHint: 'فیش در صف بررسی است. تا اعلام نتیجه اقدامی لازم نیست.',
        adminHint: 'فیش را بررسی کنید → تأیید یا رد با علت.',
        priority: 95,
      };
    case 'ready_to_ship':
      return {
        actionOwner: 'admin',
        actionLabel: 'نوبت ادمین: بسته‌بندی و کد رهگیری',
        customerHint: 'فیش تأیید شد؛ سفارش در حال بسته‌بندی است.',
        adminHint: 'بسته‌بندی + ثبت ارسال و کد رهگیری.',
        priority: 72,
      };
    case 'shipped':
      return {
        actionOwner: o.postalTrackingNumber ? 'none' : 'admin',
        actionLabel: o.postalTrackingNumber
          ? 'در انتظار تحویل'
          : 'نوبت ادمین: ثبت کد رهگیری',
        customerHint: o.postalTrackingNumber
          ? `ارسال شد · رهگیری: ${o.postalTrackingNumber}`
          : 'مرسوله در حال ارسال است.',
        adminHint: o.postalTrackingNumber
          ? 'پس از تحویل، سفارش را تکمیل کنید'
          : 'کد رهگیری را ثبت کنید',
        priority: o.postalTrackingNumber ? 20 : 60,
      };
    case 'delivered':
      return {
        actionOwner: 'none',
        actionLabel: 'تکمیل‌شده',
        customerHint: 'تحویل شد. سپاس از خرید شما.',
        adminHint: 'بایگانی',
        priority: 0,
      };
    case 'cancelled':
      return {
        actionOwner: 'none',
        actionLabel: 'لغو‌شده',
        customerHint: o.customerMessage || o.cancelReason || 'سفارش لغو شده است.',
        adminHint: 'لغو شده',
        priority: 0,
      };
    default:
      return {
        actionOwner: 'none',
        actionLabel: STATUS_LABEL[o.status] || String(o.status),
        customerHint: customerNextAction(o),
        adminHint: adminNextAction(o),
        priority: 10,
      };
  }
}

/** اولویت مرتب‌سازی لیست — بالاتر = فوری‌تر */
export function getOrderActionPriority(o: Order): number {
  return getOrderActionMeta(o).priority;
}

export function sortOrdersByActionPriority<T extends Order>(list: T[]): T[] {
  return [...list].sort((a, b) => getOrderActionPriority(b) - getOrderActionPriority(a));
}

/** تعداد سفارش‌هایی که نوبت اقدام با `owner` است */
export function countOrdersNeedingAction(
  orders: Order[],
  owner: 'customer' | 'admin'
): number {
  return orders.filter((o) => getOrderActionMeta(o).actionOwner === owner).length;
}

export function stepperState(status: OrderStatus): {
  activeIndex: number;
  completed: boolean[];
  cancelled: boolean;
} {
  if (status === 'cancelled') {
    return { activeIndex: -1, completed: [false, false, false, false], cancelled: true };
  }
  const idx = (() => {
    switch (status) {
      case 'pending':
        return 0;
      case 'confirmed':
      case 'awaiting_payment':
      case 'payment_review':
        return 1;
      case 'ready_to_ship':
        return 2;
      case 'shipped':
      case 'delivered':
        return 3;
      default:
        return 0;
    }
  })();
  const completed = CUSTOMER_STEPPER_STEPS.map((_, i) => i < idx || (i === idx && status === 'delivered'));
  if (status === 'delivered') {
    return { activeIndex: 3, completed: [true, true, true, true], cancelled: false };
  }
  return {
    activeIndex: idx,
    completed: CUSTOMER_STEPPER_STEPS.map((_, i) => i < idx),
    cancelled: false,
  };
}

export const QUICK_REPLIES_ADMIN = [
  'فیش تأیید شد',
  'لطفاً تصویر واضح‌تر فیش را بفرستید',
  'کد پستی ناقص است',
  'آدرس را کامل‌تر بنویسید',
  'موجودی تأمین شد؛ سفارش تأیید می‌شود',
] as const;

export const QUICK_REPLIES_CUSTOMER = [
  'فیش را بارگذاری کردم',
  'آدرس اصلاح شد',
  'زمان ارسال کی است؟',
  'تصویر جدید فیش ارسال شد',
  'ممنون، منتظر می‌مانم',
] as const;


/* -------------------------------------------------------------------------- */
/* مسیر سریع مشتری قدیمی + واتساپ سفارش                                       */
/* -------------------------------------------------------------------------- */

/** وضعیت‌هایی که نشان‌دهنده سابقه خرید موفق (فیش تأیید یا بعد از آن) است */
export const RETURNING_SUCCESS_STATUSES: OrderStatus[] = [
  'ready_to_ship',
  'shipped',
  'delivered',
];

/** وضعیت استاندارد «منتظر پرداخت» */
export const AWAITING_RECEIPT_STATUS: OrderStatus = 'awaiting_payment';
export const AWAITING_PAYMENT_STATUS: OrderStatus = 'awaiting_payment';

export function isReturningSuccessStatus(status: OrderStatus | string): boolean {
  return (RETURNING_SUCCESS_STATUSES as string[]).includes(status);
}

export function hasReturningCustomerHistory(
  orders: Array<{ phone?: string; status?: string }>,
  phone: string
): boolean {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 7) return false;
  const tail = digits.slice(-10);
  return orders.some((o) => {
    const op = String(o.phone || '').replace(/\D/g, '');
    if (!op) return false;
    const match =
      op === digits ||
      op.endsWith(tail) ||
      digits.endsWith(op.slice(-10)) ||
      op.slice(-7) === digits.slice(-7);
    return match && isReturningSuccessStatus(String(o.status || ''));
  });
}

/** متن ازپیش‌پر برای واتساپ پیگیری سفارش */
export function buildOrderWhatsAppText(
  o: Pick<Order, 'trackingCode' | 'status' | 'customerName' | 'total'>,
  role: 'customer' | 'admin'
): string {
  const label = STATUS_LABEL[o.status as OrderStatus] || o.status;
  if (role === 'admin') {
    return [
      `سلام ${o.customerName || ''} 🌿`,
      `پیگیری سفارش ${o.trackingCode}`,
      `وضعیت فعلی: ${label}`,
      o.total != null ? `مبلغ: ${o.total.toLocaleString('fa-IR')} تومان` : '',
      'باربی‌باش',
    ]
      .filter(Boolean)
      .join('\n');
  }
  return [
    `سلام، پیگیری سفارش ${o.trackingCode}`,
    `وضعیت من در سیستم: ${label}`,
    'لطفاً راهنمایی بفرمایید.',
  ].join('\n');
}

export function whatsAppUrl(phoneDigits: string, text: string): string {
  const n = String(phoneDigits || '').replace(/\D/g, '');
  let p = n;
  if (p.startsWith('0')) p = '98' + p.slice(1);
  if (p.length === 10 && p.startsWith('9')) p = '98' + p;
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`;
}

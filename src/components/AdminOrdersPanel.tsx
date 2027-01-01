/**
 * سفارشات — تأیید/رد مستقیم روی سطر (بدون دکمه «اقدام»)
 */
import { useEffect, useMemo, useState, useCallback } from 'react';
import {
  Search, Phone, MapPin, Receipt, Truck, Check, Ban, X, Download, User, Bell, RefreshCw,
} from 'lucide-react';
import { api, getStoredAdminToken } from '../api';
import type { Order, OrderStatus } from '../types';
import {
  adminNextAction,
  canTransition,
  packagingSummary,
  receiptDaysLeft,
  receiptUrls,
  RECEIPT_WINDOW_DAYS,
  STATUS_LABEL,
  getOrderActionMeta,
  sortOrdersByActionPriority,
  countOrdersNeedingAction,
} from '../utils/orderFlow';
import { formatDateFa, formatToman, toPersianDigits } from '../utils/format';
import { openWhatsApp } from '../utils/whatsapp';
import { OrderChat } from './OrderChat';
import { buildOrderWhatsAppText, whatsAppUrl } from '../utils/orderFlow';

type QueueId = 'pending' | 'confirmed' | 'payment_review' | 'ready_to_ship' | 'shipped' | 'archive';

const QUEUES: Array<{ id: QueueId; title: string; statuses: OrderStatus[] }> = [
  { id: 'pending', title: 'تأیید سفارش', statuses: ['pending'] },
  { id: 'confirmed', title: 'منتظر پرداخت', statuses: ['confirmed', 'awaiting_payment'] },
  { id: 'payment_review', title: 'تأیید فیش', statuses: ['payment_review'] },
  { id: 'ready_to_ship', title: 'بسته‌بندی', statuses: ['ready_to_ship'] },
  { id: 'shipped', title: 'ارسال', statuses: ['shipped'] },
  { id: 'archive', title: 'بایگانی', statuses: ['delivered', 'cancelled'] },
];

const EXPIRE_DAYS = RECEIPT_WINDOW_DAYS;
const MS_DAY = 86400000;

function daysSince(iso: string) {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return 0;
  return Math.floor((Date.now() - t) / MS_DAY);
}

function isExpiredConfirmed(o: Order) {
  const start = o.confirmedAt || o.createdAt;
  return (o.status === 'confirmed' || o.status === 'awaiting_payment') && daysSince(start) >= EXPIRE_DAYS;
}

function normPhone(p: string) {
  let d = String(p || '').replace(/\D/g, '');
  if (d.startsWith('98') && d.length >= 12) d = '0' + d.slice(2);
  if (d.length === 10 && d.startsWith('9')) d = '0' + d;
  return d;
}

function itemsSummary(items: Order['items'] | undefined) {
  const list = items || [];
  if (!list.length) return '—';
  return list.map((i) => `${i.name}×${toPersianDigits(i.quantity)}`).join('، ');
}

function stockRejectMessage(o: Order) {
  return `سلام ${o.customerName} 🌿\nسفارش ${o.trackingCode} بررسی شد.\nمتأسفانه به‌دلیل عدم موجودی فعلاً امکان تأمین وجود ندارد و سفارش رد شد.\nباربی‌باش`;
}

function paymentReminderMessage(o: Order) {
  return `سلام ${o.customerName} 🌿\nیادآوری واریز سفارش ${o.trackingCode}\nمبلغ: ${formatToman(o.total)}\nلطفاً فیش را آپلود کنید.\nدر صورت عدم واریز تا ${EXPIRE_DAYS} روز، سفارش منقضی می‌شود.\nباربی‌باش`;
}


function orderApprovedMessage(
  o: Order,
  card: { number?: string; holder?: string; bank?: string }
) {
  const lines = [
    `سلام ${o.customerName} 🌿`,
    `سفارش ${o.trackingCode} تأیید شد.`,
    `مبلغ قابل واریز: ${formatToman(o.total)}`,
  ];
  if (card.number) {
    lines.push(`شماره کارت: ${card.number}`);
    if (card.holder) lines.push(`به نام: ${card.holder}`);
    if (card.bank) lines.push(`بانک: ${card.bank}`);
  } else {
    lines.push('شماره کارت از پشتیبانی اعلام می‌شود.');
  }
  lines.push(
    `مهلت بارگذاری فیش از حساب کاربری: ${EXPIRE_DAYS} روز (تا ۳ تصویر).`,
    'پس از واریز، فیش را در «حساب من → سفارش‌ها» آپلود کنید.',
    'باربی‌باش'
  );
  return lines.join('\n');
}

function packMessage(o: Order) {
  const items = (o.items || [])
    .map((i) => `• ${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ''} × ${i.quantity}`)
    .join('\n');
  return [
    `📦 بسته‌بندی ${o.trackingCode}`,
    `گیرنده: ${o.customerName}`,
    `موبایل: ${o.phone}`,
    `شهر: ${o.city}`,
    `آدرس: ${o.address}`,
    o.postalCode ? `کدپستی: ${o.postalCode}` : '',
    o.shippingMethod ? `روش ارسال: ${o.shippingMethod}` : '',
    '',
    'اقلام:',
    items,
    '',
    `جمع: ${formatToman(o.total)}`,
  ]
    .filter(Boolean)
    .join('\n');
}

function receiptRejectMessage(o: Order, reason: string) {
  return `سلام ${o.customerName} 🌿\nفیش سفارش ${o.trackingCode} تأیید نشد.\nعلت: ${reason}\nمبلغ صحیح: ${formatToman(o.total)}\nباربی‌باش`;
}

interface Props {
  orders: Order[];
  setOrders: React.Dispatch<React.SetStateAction<Order[]>>;
  onNotify: (msg: string) => void;
  downloadAuthedFile: (path: string, filename: string) => void | Promise<void>;
  orderStatusFilter: string;
  setOrderStatusFilter: (id: string) => void;
  /** اطلاعات کارت برای پیام واتساپ پس از تأیید */
  paymentCardNumber?: string;
  paymentCardHolder?: string;
  paymentBankName?: string;
}

export function AdminOrdersPanel({
  orders, setOrders, onNotify, downloadAuthedFile, orderStatusFilter, setOrderStatusFilter,
  paymentCardNumber = '',
  paymentCardHolder = '',
  paymentBankName = '',
}: Props) {
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [receiptViewer, setReceiptViewer] = useState<{ urls: string[]; index: number } | null>(null);
  const orderReceipts = (o: Order): string[] => {
    const list =
      Array.isArray(o.paymentReceiptUrls) && o.paymentReceiptUrls.length > 0
        ? o.paymentReceiptUrls.filter(Boolean)
        : o.paymentReceiptUrl
          ? [o.paymentReceiptUrl]
          : [];
    return list.slice(0, 3);
  };
  const [customerPhone, setCustomerPhone] = useState<string | null>(null);
  const [rejectReasonId, setRejectReasonId] = useState<string | null>(null);
  const [actionDraft, setActionDraft] = useState<{ orderId: string; kind: 'approve' | 'reject_receipt'; text: string } | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const refreshOrders = useCallback(async () => {
    setRefreshing(true);
    try {
      const list = await api.listOrders();
      setOrders(Array.isArray(list) ? list : []);
      onNotify('لیست سفارش‌ها به‌روز شد');
    } catch (e) {
      onNotify(e instanceof Error ? e.message : 'خطا در بازخوانی سفارش‌ها');
    } finally {
      setRefreshing(false);
    }
  }, [setOrders, onNotify]);

  const queueId: QueueId = useMemo(() => {
    if (QUEUES.some((q) => q.id === orderStatusFilter)) return orderStatusFilter as QueueId;
    return 'pending';
  }, [orderStatusFilter]);

  const displayOrders = useMemo(
    () =>
      orders.map((o) =>
        o.status === 'payment_review' &&
        !o.paymentReceiptUrl &&
        !(Array.isArray(o.paymentReceiptUrls) && o.paymentReceiptUrls.some(Boolean))
          ? { ...o, status: 'awaiting_payment' as OrderStatus }
          : o
      ),
    [orders]
  );

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const q of QUEUES) c[q.id] = displayOrders.filter((o) => q.statuses.includes(o.status)).length;
    return c;
  }, [displayOrders]);

  const [onlyMyAction, setOnlyMyAction] = useState(false);
  const [chatFocusId, setChatFocusId] = useState<string | null>(null);
  const [autoConfirmReturning, setAutoConfirmReturning] = useState(true);
  const [autoPaymentReminder24h, setAutoPaymentReminder24h] = useState(false);
  const [reminderBody, setReminderBody] = useState(
    `لطفاً فیش واریزی سفارش‌های باز خود را از بخش حساب من بارگذاری کنید. مهلت ${EXPIRE_DAYS} روز است.`
  );
  const [reminderBusy, setReminderBusy] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/bootstrap');
        const data = await res.json();
        const s = data.settings || data;
        if (typeof s.autoConfirmReturningCustomers === 'boolean') {
          setAutoConfirmReturning(s.autoConfirmReturningCustomers);
        }
        if (typeof s.autoPaymentReminder24h === 'boolean') {
          setAutoPaymentReminder24h(s.autoPaymentReminder24h);
        }
      } catch { /* */ }
    })();
  }, []);

  const adminActionCount = useMemo(
    () => countOrdersNeedingAction(displayOrders, 'admin'),
    [displayOrders]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const statuses = QUEUES.find((x) => x.id === queueId)!.statuses;
    let list = displayOrders
      .filter((o) => statuses.includes(o.status))
      .filter((o) => {
        if (!q) return true;
        return (
          o.trackingCode?.toLowerCase().includes(q) ||
          o.customerName?.toLowerCase().includes(q) ||
          o.phone?.includes(q)
        );
      });
    if (onlyMyAction) {
      list = list.filter((o) => getOrderActionMeta(o).actionOwner === 'admin');
    }
    return sortOrdersByActionPriority(list);
  }, [displayOrders, queueId, query, onlyMyAction]);

  const customerOrders = useMemo(() => {
    if (!customerPhone) return [];
    const key = normPhone(customerPhone);
    return orders
      .filter((o) => {
        const op = normPhone(o.phone);
        return op === key || op.endsWith(key.slice(-10)) || key.endsWith(op.slice(-10));
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }, [orders, customerPhone]);

  const patch = useCallback(
    async (id: string, body: Partial<Order> & { status?: OrderStatus; internalNote?: string; customerMessage?: string; cancelReason?: string }) => {
      setBusyId(id);
      try {
        const updated = await api.updateOrder(id, body as { status?: OrderStatus; internalNote?: string; customerMessage?: string; cancelReason?: string });
        setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, ...updated, ...body } : o)));
        return updated;
      } finally {
        setBusyId(null);
      }
    },
    [setOrders]
  );


  const submitActionDraft = async () => {
    if (!actionDraft) return;
    const o = orders.find((x) => x.id === actionDraft.orderId);
    if (!o) { setActionDraft(null); return; }
    const msg = actionDraft.text.trim();
    if (!msg) { onNotify('متن پیام خالی است'); return; }
    try {
      if (queueId === 'pending' && actionDraft.kind === 'approve') {
        await patch(o.id, {
          status: 'awaiting_payment',
          confirmedAt: new Date().toISOString(),
          customerMessage: msg,
        } as never);
        openWhatsApp(
          o.phone,
          orderApprovedMessage(o, {
            number: paymentCardNumber,
            holder: paymentCardHolder,
            bank: paymentBankName,
          })
        );
        onNotify(`${o.trackingCode}: تأیید شد — واتساپ کارت باز شد`);
      } else if (queueId === 'payment_review' && actionDraft.kind === 'approve') {
        await patch(o.id, {
          status: 'ready_to_ship',
          customerMessage: msg,
        } as never);
        onNotify(`${o.trackingCode}: فیش تأیید — بسته‌بندی`);
      } else if (queueId === 'payment_review' && actionDraft.kind === 'reject_receipt') {
        await patch(o.id, {
          status: 'awaiting_payment',
          internalNote: `رد فیش: ${msg}`,
          customerMessage: msg,
        } as never);
        onNotify(`${o.trackingCode}: فیش رد شد`);
      }
      setActionDraft(null);
    } catch (e) {
      onNotify(e instanceof Error ? e.message : 'خطا');
    }
  };

  const approve = async (o: Order) => {
    try {
      if (queueId === 'pending') {
        setActionDraft({
          orderId: o.id,
          kind: 'approve',
          text: `سلام ${o.customerName || 'مشتری'} عزیز، سفارش ${o.trackingCode} تأیید شد و در وضعیت منتظر پرداخت است. لطفاً مبلغ را واریز و تصویر فیش را از حساب کاربری بارگذاری کنید.`,
        });
        return;
      } else if (queueId === 'payment_review') {
        setActionDraft({
          orderId: o.id,
          kind: 'approve',
          text: `سلام ${o.customerName || 'مشتری'} عزیز، فیش واریزی سفارش ${o.trackingCode} تأیید شد. سفارش شما برای بسته‌بندی و ارسال در صف قرار گرفت.`,
        });
        return;
      } else if (queueId === 'ready_to_ship') {
        await patch(o.id, { status: 'shipped' });
        onNotify(`${o.trackingCode}: به ارسال رفت`);
      } else if (queueId === 'shipped') {
        await patch(o.id, {
          status: 'delivered',
          customerMessage: 'سفارش با موفقیت تحویل شد. از خرید شما سپاسگزاریم.',
        } as never);
        onNotify(`${o.trackingCode}: تکمیل شد`);
      }
    } catch (e) {
      onNotify(e instanceof Error ? e.message : 'خطا');
    }
  };

  const reject = async (o: Order) => {
    try {
      if (queueId === 'pending') {
        if (!confirm(`رد ${o.trackingCode} (عدم موجودی)؟`)) return;
        const stockMsg =
          'متأسفانه به‌دلیل عدم موجودی کالا، امکان تأمین این سفارش وجود ندارد و سفارش لغو شد. در صورت تمایل می‌توانید سفارش جدید ثبت کنید.';
        await patch(o.id, {
          status: 'cancelled',
          internalNote: 'عدم موجودی',
          cancelReason: 'عدم موجودی',
          customerMessage: stockMsg,
        } as never);
        openWhatsApp(o.phone, stockRejectMessage(o));
        onNotify('رد شد — علت در کارتابل مشتری ثبت شد');
      } else if (queueId === 'confirmed') {
        if (!confirm(`رد/انقضای ${o.trackingCode}؟`)) return;
        await patch(o.id, {
          status: 'cancelled',
          internalNote: 'انقضا یا رد منتظر فیش',
          cancelReason: 'انقضای مهلت / عدم ارسال فیش',
          customerMessage:
            'سفارش به‌دلیل عدم بارگذاری فیش در مهلت مقرر یا رد توسط فروشگاه لغو شد. برای خرید مجدد می‌توانید سفارش جدید ثبت کنید.',
        } as never);
        openWhatsApp(
          o.phone,
          `سلام ${o.customerName}\nسفارش ${o.trackingCode} به‌دلیل عدم واریز لغو شد.\nباربی‌باش`
        );
        onNotify('رد شد');
      } else if (queueId === 'payment_review') {
        setRejectReasonId(o.id);
        setRejectReason('');
      }
    } catch (e) {
      onNotify(e instanceof Error ? e.message : 'خطا');
    }
  };

  const submitReceiptReject = async (o: Order) => {
    const reason = rejectReason.trim();
    if (reason.length < 3) {
      onNotify('علت رد را بنویسید');
      return;
    }
    try {
      await patch(o.id, {
        status: 'awaiting_payment',
        internalNote: `رد فیش: ${reason}`,
        customerMessage: `فیش واریزی رد شد: ${reason}. لطفاً فیش صحیح را دوباره بارگذاری کنید.`,
      } as never);
      openWhatsApp(o.phone, receiptRejectMessage(o, reason));
      onNotify('فیش رد شد — پیام علت باز شد');
      setRejectReasonId(null);
      setRejectReason('');
    } catch (e) {
      onNotify(e instanceof Error ? e.message : 'خطا');
    }
  };

  const remindAll = async () => {
    if (queueId !== 'confirmed') {
      onNotify('یادآوری گروهی فقط در فیلتر «منتظر پرداخت» فعال است');
      return;
    }
    const list = filtered.filter((o) => o.status === 'confirmed' || o.status === 'awaiting_payment');
    if (!list.length) {
      onNotify('سفارشی برای یادآوری نیست');
      return;
    }
    const phones = Array.from(
      new Set(
        list
          .map((o) => String(o.phone || '').replace(/\D/g, '').slice(-10))
          .filter((p) => p.length >= 7)
      )
    );
    if (!phones.length) {
      onNotify('شماره معتبری برای یادآوری یافت نشد');
      return;
    }
    setReminderBusy(true);
    try {
      const token = getStoredAdminToken();
      const res = await fetch('/api/admin/inbox/broadcast', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          title: 'یادآوری تکمیل خرید',
          body: (reminderBody || '').trim().slice(0, 2000) ||
            `لطفاً فیش واریزی سفارش‌های باز خود را از بخش حساب من بارگذاری کنید. مهلت ${EXPIRE_DAYS} روز است.`,
          audience: 'phones',
          targetPhones: phones,
          orderIds: list.map((o) => o.id),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'ارسال ناموفق');
      onNotify(`یادآوری گروهی در صندوق پیام ثبت شد (${toPersianDigits(phones.length)} مخاطب · ${toPersianDigits(list.length)} سفارش)`);
    } catch (e) {
      onNotify(e instanceof Error ? e.message : 'خطا در یادآوری گروهی');
    } finally {
      setReminderBusy(false);
    }
  };


  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1 p-1 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-muted)]/40">
        {QUEUES.map((q) => {
          const active = queueId === q.id;
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => setOrderStatusFilter(q.id)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                active ? 'bg-[var(--color-berry)] text-white' : 'text-[var(--color-ink-muted)]'
              }`}
            >
              {q.title}
              <span className="mr-1 tabular-nums opacity-80">{toPersianDigits(counts[q.id] || 0)}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[140px] max-w-xs">
          <Search className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--color-ink-muted)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="کد / نام / موبایل"
            className="w-full pr-8 pl-2 py-1.5 rounded-lg border border-[var(--color-line)] text-xs"
          />
        </div>
        <button
          type="button"
          onClick={() => void refreshOrders()}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold border border-[var(--color-berry)] text-[var(--color-berry)] bg-white dark:bg-[var(--color-surface)] hover:bg-[var(--color-berry)] hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
          title="بازخوانی لیست سفارش‌ها"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? '…' : 'بازخوانی'}
        </button>
        <button
          type="button"
          onClick={() => setOnlyMyAction((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
            onlyMyAction
              ? 'bg-amber-500 text-white border-amber-500'
              : 'border-[var(--color-line)] text-[var(--color-ink)]'
          }`}
        >
          فقط منتظر اقدام من
          {adminActionCount > 0 && (
            <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] flex items-center justify-center">
              {toPersianDigits(adminActionCount)}
            </span>
          )}
        </button>

        {queueId === 'confirmed' && (
          <div className="w-full basis-full rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-muted)]/50 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-bold text-[var(--color-ink)]">یادآوری گروهی تکمیل خرید (فقط منتظر پرداخت)</p>
              <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoPaymentReminder24h}
                  onChange={async (e) => {
                    const v = e.target.checked;
                    setAutoPaymentReminder24h(v);
                    try {
                      await api.updateSettings({ autoPaymentReminder24h: v } as never);
                      onNotify(v ? 'یادآوری خودکار ۲۴ساعته روشن شد' : 'یادآوری خودکار خاموش شد');
                    } catch (err) {
                      onNotify(err instanceof Error ? err.message : 'خطا در ذخیره تنظیم');
                    }
                  }}
                />
                یادآوری خودکار ۲۴ساعته
              </label>
            </div>
            <textarea
              value={reminderBody}
              onChange={(e) => setReminderBody(e.target.value)}
              rows={2}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] text-[11px]"
              placeholder="متن یادآوری تکمیل خرید…"
            />
            <div className="flex flex-wrap gap-2 items-center">
              <button
                type="button"
                disabled={reminderBusy}
                onClick={() => void remindAll()}
                className="px-2.5 py-1.5 rounded-lg bg-[var(--color-berry)] text-white text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
              >
                <Bell className="w-3.5 h-3.5" /> {reminderBusy ? '…' : 'یادآوری گروهی در صندوق پیام'}
              </button>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--color-ink-muted)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoConfirmReturning}
                  onChange={async (e) => {
                    const v = e.target.checked;
                    setAutoConfirmReturning(v);
                    try {
                      await api.updateSettings({ autoConfirmReturningCustomers: v } as never);
                      onNotify(v ? 'مسیر سریع مشتریان قدیمی روشن شد' : 'مسیر سریع خاموش شد');
                    } catch (err) {
                      onNotify(err instanceof Error ? err.message : 'خطا');
                    }
                  }}
                />
                تأیید خودکار مشتریان قدیمی
              </label>
            </div>
            <p className="text-[10px] text-[var(--color-ink-subtle)] leading-relaxed">
              سفارش‌های منتظر پرداخت بدون فیش پس از {toPersianDigits(EXPIRE_DAYS)} روز به‌صورت خودکار لغو و موجودی رزرو آزاد می‌شود.
            </p>
          </div>
        )}
        <button type="button" onClick={() => void downloadAuthedFile('/api/admin/export/orders.csv', 'orders.csv')} className="px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1">
          <Download className="w-3.5 h-3.5" /> CSV
        </button>
      </div>

      {filtered.length === 0 ? (
        <p className="text-center text-xs text-[var(--color-ink-muted)] py-10">خالی</p>
      ) : (
        <div className="rounded-xl border border-[var(--color-line)] overflow-hidden bg-[var(--color-surface)]">
          
{filtered.map((ord) => {
            const busy = busyId === ord.id;
            const expired = isExpiredConfirmed(ord);
            return (
              <div key={ord.id} className={`border-b border-[var(--color-line)] last:border-0 ${busy ? 'opacity-50 pointer-events-none' : ''}`}>
                {/* سطر اصلی: کد · مشتری · خلاصه · مبلغ · دکمه‌های تأیید/رد */}
                <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 text-xs">
                  <span className="font-mono font-bold shrink-0">{ord.trackingCode}</span>
                  {expired && (
                    <span className="text-[10px] font-bold text-amber-800 bg-amber-100 border border-amber-200 rounded px-1">منقضی</span>
                  )}
                  {!expired && (ord.status === 'confirmed' || ord.status === 'payment_review') && (() => {
                    const left = receiptDaysLeft(ord);
                    if (left === null) return null;
                    return (
                      <span
                        className={`text-[10px] font-bold rounded px-1 border ${
                          left <= 2
                            ? 'text-amber-900 bg-amber-50 border-amber-200'
                            : 'text-[var(--color-ink-muted)] bg-[var(--color-surface-muted)] border-[var(--color-line)]'
                        }`}
                      >
                        {left}ر فیش
                      </span>
                    );
                  })()}
                  <button
                    type="button"
                    className="font-semibold truncate max-w-[110px] hover:underline hover:text-[var(--color-berry)] cursor-pointer shrink-0"
                    onClick={() => setCustomerPhone(ord.phone)}
                  >
                    {ord.customerName}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setChatFocusId(ord.id); }}
                    className="text-[10px] font-bold text-[var(--color-berry)] border border-[var(--color-berry)]/40 rounded-lg px-2 py-1 shrink-0 cursor-pointer"
                  >
                    پیام درون‌برنامه‌ای
                  </button>
                  <a
                    href={whatsAppUrl(ord.phone, buildOrderWhatsAppText(ord, 'admin'))}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[10px] font-bold text-emerald-700 border border-emerald-300 rounded-lg px-2 py-1 shrink-0"
                  >
                    پیگیری در واتساپ
                  </a>

                  {/* جزئیات لازم همان مرحله — فشرده در سطر */}
                  {queueId === 'pending' && (
                    <span className="text-[var(--color-ink-muted)] truncate max-w-[180px] hidden sm:inline">{itemsSummary(ord.items)}</span>
                  )}
                  {(() => {
                    const recs = orderReceipts(ord);
                    if (!recs.length) return null;
                    if (queueId !== 'payment_review' && queueId !== 'confirmed' && queueId !== 'archive')
                      return null;
                    return (
                      <button
                        type="button"
                        onClick={() => setReceiptViewer({ urls: recs, index: 0 })}
                        className="text-[var(--color-berry)] font-bold inline-flex items-center gap-0.5 cursor-pointer shrink-0"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        فیش{recs.length > 1 ? ` (${recs.length})` : ''}
                      </button>
                    );
                  })()}
                  {queueId === 'ready_to_ship' && (
                    <span className="text-[var(--color-ink-muted)] truncate max-w-[160px] hidden lg:inline">
                      {ord.shippingMethod === 'tipax' ? 'تیپاکس' : ord.shippingMethod === 'courier' ? 'پیک' : 'پست'} · {ord.city}
                    </span>
                  )}

                  <span
                    className="text-[10px] text-[var(--color-ink-muted)] truncate max-w-[220px] hidden lg:inline"
                    title={getOrderActionMeta(ord).adminHint}
                  >
                    {getOrderActionMeta(ord).actionLabel}
                  </span>
                  {queueId !== 'ready_to_ship' && (
                    <span className="font-extrabold text-[var(--color-berry)] tabular-nums shrink-0">{formatToman(ord.total)}</span>
                  )}

                  {/* دکمه‌های مستقیم — بدون «اقدام» */}
                  <div className="flex items-center gap-1.5 mr-auto shrink-0">
                    {queueId === 'pending' && (
                      <>
                        <button type="button" onClick={() => void approve(ord)} className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> تأیید
                        </button>
                        <button type="button" onClick={() => void reject(ord)} className="px-2.5 py-1.5 rounded-lg border border-red-300 text-red-700 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1">
                          <Ban className="w-3.5 h-3.5" /> رد
                        </button>
                      </>
                    )}
                    {queueId === 'confirmed' && (
                      <>
                        <button type="button" onClick={(e) => { e.stopPropagation(); setChatFocusId(ord.id); }} className="px-2.5 py-1.5 rounded-lg bg-[var(--color-berry)] text-white text-[11px] font-bold cursor-pointer">
                          پیام درون‌برنامه‌ای
                        </button>
                        <a
                          href={whatsAppUrl(ord.phone, buildOrderWhatsAppText(ord, 'admin'))}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1.5 rounded-lg border border-emerald-500 text-emerald-700 text-[11px] font-bold"
                        >
                          پیگیری در واتساپ
                        </a>
                        <button type="button" onClick={() => void reject(ord)} className="px-2.5 py-1.5 rounded-lg border border-red-300 text-red-700 text-[11px] font-bold cursor-pointer">
                          رد
                        </button>
                      </>
                    )}
                    {queueId === 'payment_review' && (
                      <>
                        <button type="button" onClick={() => void approve(ord)} className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> تأیید
                        </button>
                        <button type="button" onClick={() => void reject(ord)} className="px-2.5 py-1.5 rounded-lg border border-red-300 text-red-700 text-[11px] font-bold cursor-pointer">
                          رد
                        </button>
                      </>
                    )}
                    {queueId === 'ready_to_ship' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const text = packagingSummary(ord);
                            void navigator.clipboard?.writeText(text);
                            onNotify('خلاصه بسته‌بندی کپی شد');
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--color-line)] text-[11px] font-bold cursor-pointer"
                        >
                          کپی مشخصات
                        </button>
                        <button type="button" onClick={() => void approve(ord)} className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1">
                          <Truck className="w-3.5 h-3.5" /> ارسال شد
                        </button>
                      </>
                    )}
                    {queueId === 'shipped' && (
                      <button type="button" onClick={() => void approve(ord)} className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> تحویل
                      </button>
                    )}
                  </div>
                </div>


                {(chatFocusId === ord.id) && (
                  <div className="px-3 pb-3 border-t border-[var(--color-line)] bg-[var(--color-surface-muted)]/50">
                    <div className="flex items-center justify-between pt-2 mb-1">
                      <p className="text-[11px] font-bold text-[var(--color-ink)]">پیام درون‌برنامه‌ای · {ord.trackingCode}</p>
                      <button
                        type="button"
                        className="text-[10px] font-bold text-[var(--color-ink-muted)] cursor-pointer"
                        onClick={() => setChatFocusId(null)}
                      >
                        بستن
                      </button>
                    </div>
                    <OrderChat
                      orderId={ord.id}
                      role="admin"
                      adminToken={getStoredAdminToken()}
                      autoFocus
                      context={{ customerName: ord.customerName, trackingCode: ord.trackingCode }}
                      messages={ord.messages || []}
                      onMessagesChange={(msgs) => {
                        setOrders((prev) =>
                          prev.map((x) => (x.id === ord.id ? { ...x, messages: msgs } : x))
                        );
                        onNotify('پیام ثبت شد');
                      }}
                    />
                  </div>
                )}

                {/* بسته‌بندی: فقط مشخصات گیرنده، اقلام، نحوه ارسال */}
                {queueId === 'ready_to_ship' && (
                  <div className="px-3 pb-3 text-[11px] space-y-1.5 bg-[var(--color-surface-muted)]/40 border-t border-[var(--color-line)]">
                    <div className="flex flex-wrap gap-x-4 gap-y-1 pt-2">
                      <span className="font-bold text-[var(--color-ink)]">{ord.customerName}</span>
                      <span dir="ltr" className="font-mono"><Phone className="w-3 h-3 inline" /> {ord.phone}</span>
                      <span>
                        ارسال:{' '}
                        {ord.shippingMethod === 'tipax'
                          ? 'تیپاکس'
                          : ord.shippingMethod === 'courier'
                            ? 'پیک'
                            : 'پست'}
                        {ord.shippingNote ? ` · ${ord.shippingNote}` : ''}
                      </span>
                    </div>
                    <p>
                      <MapPin className="w-3 h-3 inline" /> {ord.city}
                      {ord.postalCode ? ` · ${ord.postalCode}` : ''} — {ord.address}
                    </p>
                    <p className="text-[var(--color-ink)] font-medium">{itemsSummary(ord.items)}</p>
                    {ord.notes && <p className="text-[var(--color-ink-muted)]">یادداشت مشتری: {ord.notes}</p>}
                  </div>
                )}

                
                {actionDraft && actionDraft.orderId === ord.id && (
                  <div className="px-3 pb-3 space-y-2 border-t border-[var(--color-line)] bg-[var(--color-surface-muted)]/40">
                    <p className="text-[11px] font-bold text-[var(--color-ink)] pt-2">
                      ویرایش پیام قبل از ثبت
                    </p>
                    <textarea
                      value={actionDraft.text}
                      onChange={(e) => setActionDraft({ ...actionDraft, text: e.target.value })}
                      rows={4}
                      className="w-full text-xs px-3 py-2 rounded-lg border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)]"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void submitActionDraft()}
                        className="flex-1 min-h-[40px] rounded-lg bg-[var(--color-berry)] text-white text-[11px] font-bold"
                      >
                        ارسال و ثبت
                      </button>
                      <button
                        type="button"
                        onClick={() => setActionDraft(null)}
                        className="min-h-[40px] px-3 rounded-lg border text-[11px]"
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                )}

                {/* علت رد فیش — فقط وقتی رد زده شده */}
                {rejectReasonId === ord.id && queueId === 'payment_review' && (
                  <div className="px-3 pb-2.5 flex flex-col sm:flex-row gap-2">
                    <input
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="علت رد فیش (اجباری)"
                      className="flex-1 px-3 py-2 rounded-lg border border-[var(--color-line)] text-xs"
                      autoFocus
                    />
                    <button type="button" onClick={() => void submitReceiptReject(ord)} className="px-3 py-2 rounded-lg bg-red-600 text-white text-[11px] font-bold cursor-pointer">
                      ارسال علت و رد
                    </button>
                    <button type="button" onClick={() => setRejectReasonId(null)} className="px-3 py-2 rounded-lg border text-[11px] cursor-pointer">انصراف</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {customerPhone && (
        <div className="fixed inset-0 z-[90] bg-black/50 flex items-end sm:items-center justify-center sm:p-4" onClick={() => setCustomerPhone(null)}>
          <div className="bg-[var(--color-surface)] w-full sm:max-w-md sm:rounded-2xl rounded-t-2xl max-h-[85vh] overflow-auto border" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 bg-[var(--color-surface)] border-b px-4 py-3 flex justify-between">
              <div>
                <p className="text-sm font-extrabold">{customerOrders[0]?.customerName}</p>
                <p className="text-[11px] font-mono" dir="ltr">{customerPhone}</p>
              </div>
              <button type="button" onClick={() => setCustomerPhone(null)} className="p-2 border rounded-lg cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <ul className="p-3 space-y-2 text-xs">
              {customerOrders.map((o) => (
                <li key={o.id} className="border rounded-lg px-2.5 py-2 space-y-2">
                  <div className="flex gap-2 items-center flex-wrap">
                    <span className="font-mono font-bold">{o.trackingCode}</span>
                    <span className="text-[var(--color-ink-muted)]">{STATUS_LABEL[o.status] || o.status}</span>
                    <span className="mr-auto font-bold text-[var(--color-berry)]">{formatToman(o.total)}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setChatFocusId(o.id);
                        setCustomerPhone(null);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[var(--color-berry)] text-white text-[10px] font-bold cursor-pointer"
                    >
                      پیام درون‌برنامه‌ای
                    </button>
                    <a
                      href={whatsAppUrl(o.phone, buildOrderWhatsAppText(o, 'admin'))}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1.5 rounded-lg border border-emerald-500 text-emerald-700 text-[10px] font-bold"
                    >
                      پیگیری در واتساپ
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {receiptViewer && (
        <div
          className="fixed inset-0 z-[100] bg-black/55 flex items-center justify-center p-4"
          onClick={() => setReceiptViewer(null)}
        >
          <div
            className="bg-[var(--color-surface)] rounded-2xl max-w-lg w-full p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center">
              <span className="text-sm font-bold">
                فیش‌های واریزی
                {receiptViewer.urls.length > 1
                  ? ` (${receiptViewer.index + 1} از ${receiptViewer.urls.length})`
                  : ''}
              </span>
              <button
                type="button"
                onClick={() => setReceiptViewer(null)}
                className="p-1.5 border rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={receiptViewer.urls[receiptViewer.index]}
              alt={`فیش ${receiptViewer.index + 1}`}
              className="w-full max-h-[70vh] object-contain rounded-xl border"
            />
            {receiptViewer.urls.length > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-40"
                  disabled={receiptViewer.index <= 0}
                  onClick={() =>
                    setReceiptViewer((v) =>
                      v ? { ...v, index: Math.max(0, v.index - 1) } : v
                    )
                  }
                >
                  قبلی
                </button>
                <div className="flex-1 flex justify-center gap-1.5">
                  {receiptViewer.urls.map((u, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setReceiptViewer((v) => (v ? { ...v, index: i } : v))}
                      className={`w-12 h-12 rounded-lg overflow-hidden border-2 cursor-pointer ${
                        i === receiptViewer.index
                          ? 'border-[var(--color-berry)]'
                          : 'border-transparent opacity-70'
                      }`}
                    >
                      <img src={u} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-40"
                  disabled={receiptViewer.index >= receiptViewer.urls.length - 1}
                  onClick={() =>
                    setReceiptViewer((v) =>
                      v ? { ...v, index: Math.min(v.urls.length - 1, v.index + 1) } : v
                    )
                  }
                >
                  بعدی
                </button>
              </div>
            )}
          </div>
        </div>
      )}


    </div>
  );
}

export default AdminOrdersPanel;

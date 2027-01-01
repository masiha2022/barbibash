/**
 * سفارشات — دکمه‌های مرحله‌ای طبق فرآیند باربی‌باش
 *
 * pending: تأیید | رد (پیام عدم موجودی)
 * confirmed: فقط یادآوری واتساپ (تکی/گروهی) · انقضای ۷ روز
 * payment_review: تأیید فیش | رد با علت
 * ready_to_ship: مشخصات گیرنده + تأیید → shipped
 */
import { useMemo, useState, useCallback } from 'react';
import {
  Search, Phone, MapPin, Receipt, Truck, Check, Ban, X, Copy, Download, User, Bell,
} from 'lucide-react';
import { api } from '../api';
import type { Order, OrderStatus } from '../types';
import { formatDateFa, formatToman, toPersianDigits } from '../utils/format';
import { openWhatsApp } from '../utils/whatsapp';

type QueueId = 'pending' | 'confirmed' | 'payment_review' | 'ready_to_ship' | 'shipped' | 'archive';

const QUEUES: Array<{ id: QueueId; title: string; statuses: OrderStatus[] }> = [
  { id: 'pending', title: 'تأیید سفارش', statuses: ['pending'] },
  { id: 'confirmed', title: 'منتظر فیش', statuses: ['confirmed'] },
  { id: 'payment_review', title: 'تأیید فیش', statuses: ['payment_review'] },
  { id: 'ready_to_ship', title: 'بسته‌بندی', statuses: ['ready_to_ship'] },
  { id: 'shipped', title: 'ارسال', statuses: ['shipped'] },
  { id: 'archive', title: 'بایگانی', statuses: ['delivered', 'cancelled'] },
];

const MS_DAY = 86400000;
const EXPIRE_DAYS = 7;

function daysSince(iso: string) {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return 0;
  return Math.floor((Date.now() - t) / MS_DAY);
}

function isExpiredConfirmed(o: Order) {
  return o.status === 'confirmed' && daysSince(o.createdAt) >= EXPIRE_DAYS;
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
  return (
    `سلام ${o.customerName} 🌿\n` +
    `سفارش ${o.trackingCode} بررسی شد.\n` +
    `متأسفانه به‌دلیل عدم موجودی فعلاً امکان تأمین اقلام این سفارش وجود ندارد و سفارش رد شد.\n` +
    `در صورت تمایل می‌توانید بعداً از فروشگاه باربی‌باش مجدداً ثبت سفارش کنید.\n` +
    `با سپاس`
  );
}

function paymentReminderMessage(o: Order) {
  return (
    `سلام ${o.customerName} 🌿\n` +
    `یادآوری واریز سفارش ${o.trackingCode}\n` +
    `مبلغ: ${formatToman(o.total)}\n` +
    `لطفاً پس از واریز، فیش را از بخش حساب کاربری / پیگیری سفارش آپلود کنید.\n` +
    `در صورت عدم واریز تا یک هفته از زمان تأیید، سفارش به‌صورت خودکار منقضی و رد می‌شود.\n` +
    `باربی‌باش`
  );
}

function receiptRejectMessage(o: Order, reason: string) {
  return (
    `سلام ${o.customerName} 🌿\n` +
    `فیش سفارش ${o.trackingCode} بررسی شد و متأسفانه تأیید نشد.\n` +
    `علت: ${reason}\n` +
    `مبلغ صحیح: ${formatToman(o.total)}\n` +
    `لطفاً فیش اصلاح‌شده را مجدداً ارسال/آپلود کنید.\n` +
    `باربی‌باش`
  );
}

interface Props {
  orders: Order[];
  setOrders: React.Dispatch<React.SetStateAction<Order[]>>;
  onNotify: (msg: string) => void;
  downloadAuthedFile: (path: string, filename: string) => void | Promise<void>;
  orderStatusFilter: string;
  setOrderStatusFilter: (id: string) => void;
}

export function AdminOrdersPanel({
  orders, setOrders, onNotify, downloadAuthedFile, orderStatusFilter, setOrderStatusFilter,
}: Props) {
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [customerPhone, setCustomerPhone] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectForId, setRejectForId] = useState<string | null>(null);

  const queueId: QueueId = useMemo(() => {
    if (QUEUES.some((q) => q.id === orderStatusFilter)) return orderStatusFilter as QueueId;
    return 'pending';
  }, [orderStatusFilter]);

  const activeQueue = QUEUES.find((q) => q.id === queueId)!;

  const displayOrders = useMemo(() => {
    return orders.map((o) => {
      // بدون فیش در صف تأیید فیش نماند
      if (o.status === 'payment_review' && !o.paymentReceiptUrl) {
        return { ...o, status: 'confirmed' as OrderStatus };
      }
      return o;
    });
  }, [orders]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const q of QUEUES) c[q.id] = displayOrders.filter((o) => q.statuses.includes(o.status)).length;
    return c;
  }, [displayOrders]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return displayOrders
      .filter((o) => activeQueue.statuses.includes(o.status))
      .filter((o) => {
        if (!q) return true;
        return (
          o.trackingCode?.toLowerCase().includes(q) ||
          o.customerName?.toLowerCase().includes(q) ||
          o.phone?.includes(q)
        );
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }, [displayOrders, activeQueue, query]);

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
    async (id: string, body: Partial<Order> & { status?: OrderStatus; internalNote?: string }) => {
      if (body.status === 'payment_review') {
        const cur = orders.find((o) => o.id === id);
        if (!cur?.paymentReceiptUrl) {
          onNotify('بدون تصویر فیش نمی‌توان به تأیید فیش رفت');
          return null;
        }
      }
      setBusyId(id);
      try {
        const updated = await api.updateOrder(id, body as { status?: OrderStatus; internalNote?: string });
        setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, ...updated, ...body } : o)));
        return updated;
      } finally {
        setBusyId(null);
      }
    },
    [orders, setOrders, onNotify]
  );

  /** رد به‌دلیل عدم موجودی + پیام واتساپ */
  const rejectOutOfStock = async (o: Order) => {
    if (!confirm(`رد سفارش ${o.trackingCode} به‌دلیل عدم موجودی؟`)) return;
    try {
      await patch(o.id, {
        status: 'cancelled',
        internalNote: 'رد خودکار/ادمین: عدم موجودی',
      });
      openWhatsApp(o.phone, stockRejectMessage(o));
      onNotify('سفارش رد شد — پیام عدم موجودی در واتساپ باز شد');
      setOpenId(null);
    } catch (e) {
      onNotify(e instanceof Error ? e.message : 'خطا');
    }
  };

  const remindPayment = (o: Order) => {
    openWhatsApp(o.phone, paymentReminderMessage(o));
    onNotify(`یادآوری برای ${o.trackingCode} باز شد`);
  };

  const remindAllWaiting = () => {
    const list = displayOrders.filter((o) => o.status === 'confirmed');
    if (!list.length) {
      onNotify('سفارشی در صف منتظر فیش نیست');
      return;
    }
    // گروهی: پیام یکسان برای کپی / اولین واتساپ + لیست شماره‌ها
    const lines = list.map(
      (o) => `${o.trackingCode} | ${o.customerName} | ${o.phone} | ${formatToman(o.total)}`
    );
    const bulk =
      `یادآوری گروهی واریز — باربی‌باش\n` +
      `تعداد: ${list.length}\n\n` +
      lines.join('\n') +
      `\n\nمتن پیام برای هر مشتری:\n` +
      paymentReminderMessage(list[0]);
    void navigator.clipboard.writeText(bulk).then(
      () => onNotify(`لیست ${list.length} مشتری + متن یادآوری کپی شد — می‌توانید گروهی ارسال کنید`),
      () => onNotify('کپی ناموفق')
    );
    // اولین مشتری را هم برای ارسال سریع باز کن
    openWhatsApp(list[0].phone, paymentReminderMessage(list[0]));
  };

  const expireOldConfirmed = async () => {
    const expired = displayOrders.filter(isExpiredConfirmed);
    if (!expired.length) {
      onNotify('سفارش منقضی‌شده‌ای نیست');
      return;
    }
    if (!confirm(`${expired.length} سفارش بیش از ${EXPIRE_DAYS} روز بدون واریز — همه رد شوند؟`)) return;
    for (const o of expired) {
      try {
        await patch(o.id, {
          status: 'cancelled',
          internalNote: `انقضای ${EXPIRE_DAYS} روز بدون واریز`,
        });
        openWhatsApp(
          o.phone,
          `سلام ${o.customerName}\nسفارش ${o.trackingCode} به‌دلیل عدم واریز طی ${EXPIRE_DAYS} روز منقضی و رد شد.\nباربی‌باش`
        );
      } catch {
        /* continue */
      }
    }
    onNotify(`${expired.length} سفارش منقضی و رد شد`);
  };

  const approveReceipt = async (o: Order) => {
    try {
      await patch(o.id, { status: 'ready_to_ship' });
      onNotify(`${o.trackingCode}: فیش تأیید — رفت به بسته‌بندی`);
      setOpenId(null);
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
        status: 'confirmed',
        internalNote: `رد فیش: ${reason}`,
      });
      openWhatsApp(o.phone, receiptRejectMessage(o, reason));
      onNotify('فیش رد شد — پیام علت برای مشتری باز شد');
      setRejectForId(null);
      setRejectReason('');
      setOpenId(null);
    } catch (e) {
      onNotify(e instanceof Error ? e.message : 'خطا');
    }
  };

  const confirmPacked = async (o: Order) => {
    try {
      await patch(o.id, { status: 'shipped' });
      onNotify(`${o.trackingCode}: به بخش ارسال منتقل شد`);
      setOpenId(null);
    } catch (e) {
      onNotify(e instanceof Error ? e.message : 'خطا');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1 p-1 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-muted)]/40 no-print">
        {QUEUES.map((q) => {
          const active = queueId === q.id;
          const n = counts[q.id] || 0;
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => { setOrderStatusFilter(q.id); setOpenId(null); }}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                active ? 'bg-[var(--color-berry)] text-white' : 'text-[var(--color-ink-muted)] hover:bg-[var(--color-surface)]'
              }`}
            >
              {q.title}
              <span className="mr-1 tabular-nums opacity-80">{toPersianDigits(n)}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2 items-center no-print">
        <div className="relative flex-1 min-w-[140px] max-w-xs">
          <Search className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--color-ink-muted)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="کد / نام / موبایل"
            className="w-full pr-8 pl-2 py-1.5 rounded-lg border border-[var(--color-line)] text-xs bg-[var(--color-surface)]"
          />
        </div>
        {queueId === 'confirmed' && (
          <>
            <button type="button" onClick={remindAllWaiting} className="px-2.5 py-1.5 rounded-lg bg-[var(--color-berry)] text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1">
              <Bell className="w-3.5 h-3.5" /> یادآوری گروهی
            </button>
            <button type="button" onClick={() => void expireOldConfirmed()} className="px-2.5 py-1.5 rounded-lg border border-amber-300 text-amber-900 text-[11px] font-bold cursor-pointer">
              انقضای ۷روز+
            </button>
          </>
        )}
        <button type="button" onClick={() => void downloadAuthedFile('/api/admin/export/orders.csv', 'orders.csv')} className="px-2.5 py-1.5 rounded-lg border border-[var(--color-line)] text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1">
          <Download className="w-3.5 h-3.5" /> CSV
        </button>
      </div>

      {queueId === 'confirmed' && (
        <p className="text-[11px] text-[var(--color-ink-muted)] no-print">
          فقط دکمه یادآوری. اگر تا ۷ روز واریز نشود، سفارش منقضی و رد می‌شود.
        </p>
      )}

      {filtered.length === 0 ? (
        <p className="text-center text-xs text-[var(--color-ink-muted)] py-10">خالی</p>
      ) : (
        <div className="rounded-xl border border-[var(--color-line)] overflow-hidden bg-[var(--color-surface)]">
          {filtered.map((ord) => {
            const open = openId === ord.id;
            const expired = isExpiredConfirmed(ord);
            return (
              <div key={ord.id} className={`border-b border-[var(--color-line)] last:border-0 ${open ? 'bg-[var(--color-berry)]/[0.03]' : ''}`}>
                <div className="flex items-center gap-2 px-3 py-2.5 text-xs min-h-[44px]">
                  <button type="button" className="font-mono font-bold shrink-0 cursor-pointer hover:text-[var(--color-berry)]" onClick={() => setOpenId(open ? null : ord.id)}>
                    {ord.trackingCode}
                  </button>
                  {expired && (
                    <span className="text-[10px] font-bold text-amber-800 bg-amber-100 border border-amber-200 rounded px-1.5 py-0.5 shrink-0">منقضی</span>
                  )}
                  <button
                    type="button"
                    className="font-semibold truncate max-w-[120px] sm:max-w-[150px] hover:underline hover:text-[var(--color-berry)] cursor-pointer shrink-0"
                    onClick={() => setCustomerPhone(ord.phone)}
                  >
                    {ord.customerName}
                  </button>
                  <span className="text-[var(--color-ink-muted)] truncate hidden md:inline flex-1 min-w-0">
                    {queueId === 'pending' || queueId === 'ready_to_ship' ? itemsSummary(ord.items) : formatDateFa(ord.createdAt)}
                  </span>
                  <span className="font-extrabold text-[var(--color-berry)] tabular-nums shrink-0">{formatToman(ord.total)}</span>
                  <button type="button" onClick={() => setOpenId(open ? null : ord.id)} className="text-[10px] font-bold px-2 py-1 rounded-md border border-[var(--color-line)] cursor-pointer shrink-0">
                    {open ? 'بستن' : 'اقدام'}
                  </button>
                </div>

                {open && (
                  <div className={`px-3 pb-3 space-y-2 ${busyId === ord.id ? 'opacity-50 pointer-events-none' : ''}`}>
                    {/* —— تأیید سفارش —— */}
                    {queueId === 'pending' && (
                      <div className="space-y-2">
                        <p className="text-[11px] text-[var(--color-ink-muted)]">{itemsSummary(ord.items)}</p>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            onClick={async () => {
                              try {
                                await patch(ord.id, { status: 'confirmed' });
                                onNotify(`${ord.trackingCode}: تأیید شد — منتظر فیش`);
                                setOpenId(null);
                              } catch (e) {
                                onNotify(e instanceof Error ? e.message : 'خطا');
                              }
                            }}
                          >
                            <Check className="w-3.5 h-3.5" /> تأیید
                          </button>
                          <button
                            type="button"
                            className="px-3 py-2 rounded-lg border border-red-300 text-red-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            onClick={() => void rejectOutOfStock(ord)}
                          >
                            <Ban className="w-3.5 h-3.5" /> رد (عدم موجودی)
                          </button>
                        </div>
                      </div>
                    )}

                    {/* —— منتظر فیش: فقط یادآوری —— */}
                    {queueId === 'confirmed' && (
                      <div className="space-y-2">
                        <p className="text-[11px] text-[var(--color-ink-muted)]">
                          {expired
                            ? `بیش از ${toPersianDigits(EXPIRE_DAYS)} روز از تأیید گذشته — پیشنهاد: رد به‌دلیل انقضا`
                            : `روز ${toPersianDigits(daysSince(ord.createdAt) + 1)} از ${toPersianDigits(EXPIRE_DAYS)} · منتظر واریز و آپلود فیش`}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            className="px-3 py-2 rounded-lg bg-[var(--color-berry)] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            onClick={() => remindPayment(ord)}
                          >
                            <Bell className="w-3.5 h-3.5" /> یادآوری واتساپ
                          </button>
                          {expired && (
                            <button
                              type="button"
                              className="px-3 py-2 rounded-lg border border-red-300 text-red-700 text-[11px] font-bold cursor-pointer"
                              onClick={async () => {
                                try {
                                  await patch(ord.id, { status: 'cancelled', internalNote: `انقضای ${EXPIRE_DAYS} روز` });
                                  openWhatsApp(
                                    ord.phone,
                                    `سلام ${ord.customerName}\nسفارش ${ord.trackingCode} به‌دلیل عدم واریز طی ${EXPIRE_DAYS} روز منقضی و رد شد.\nباربی‌باش`
                                  );
                                  onNotify('منقضی و رد شد');
                                  setOpenId(null);
                                } catch (e) {
                                  onNotify(e instanceof Error ? e.message : 'خطا');
                                }
                              }}
                            >
                              رد به‌دلیل انقضا
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* —— تأیید فیش —— */}
                    {queueId === 'payment_review' && (
                      <div className="space-y-2">
                        {ord.paymentReceiptUrl ? (
                          <button type="button" onClick={() => setReceiptUrl(ord.paymentReceiptUrl!)} className="px-3 py-2 rounded-lg border border-[var(--color-berry)] text-[var(--color-berry)] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
                            <Receipt className="w-3.5 h-3.5" /> مشاهده فیش
                          </button>
                        ) : (
                          <p className="text-[11px] text-amber-700">فیش نیست — نباید در این صف باشد</p>
                        )}
                        <p className="text-[11px] text-[var(--color-ink-muted)]">{itemsSummary(ord.items)}</p>
                        <div className="flex flex-wrap gap-1.5">
                          <button type="button" className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer" onClick={() => void approveReceipt(ord)}>
                            <Check className="w-3.5 h-3.5" /> تأیید فیش
                          </button>
                          <button type="button" className="px-3 py-2 rounded-lg border border-red-300 text-red-700 text-[11px] font-bold cursor-pointer" onClick={() => { setRejectForId(ord.id); setRejectReason(''); }}>
                            رد فیش
                          </button>
                        </div>
                        {rejectForId === ord.id && (
                          <div className="flex flex-col sm:flex-row gap-2 pt-1">
                            <input
                              value={rejectReason}
                              onChange={(e) => setRejectReason(e.target.value)}
                              placeholder="علت رد فیش (اجباری)…"
                              className="flex-1 px-3 py-2 rounded-lg border border-[var(--color-line)] text-xs"
                            />
                            <button type="button" className="px-3 py-2 rounded-lg bg-red-600 text-white text-[11px] font-bold cursor-pointer" onClick={() => void submitReceiptReject(ord)}>
                              ارسال علت و رد
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* —— بسته‌بندی: مشخصات گیرنده —— */}
                    {queueId === 'ready_to_ship' && (
                      <div className="space-y-2 text-[11px]">
                        <div className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-muted)]/40 p-2.5 space-y-1">
                          <p className="font-extrabold text-sm flex items-center gap-1"><User className="w-3.5 h-3.5" /> {ord.customerName}</p>
                          <p className="font-mono flex items-center gap-1" dir="ltr"><Phone className="w-3.5 h-3.5" /> {ord.phone}</p>
                          <p className="flex items-start gap-1 text-[var(--color-ink-muted)]">
                            <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>{ord.city} — {ord.address}{ord.postalCode ? ` · کدپستی ${ord.postalCode}` : ''}</span>
                          </p>
                          {ord.notes ? <p className="text-[var(--color-ink-subtle)]">یادداشت: {ord.notes}</p> : null}
                        </div>
                        <p>{itemsSummary(ord.items)}</p>
                        <div className="flex flex-wrap gap-1.5 items-center">
                          <select
                            value={ord.shippingMethod || ''}
                            onChange={async (e) => {
                              const v = e.target.value as 'post' | 'tipax' | 'courier' | '';
                              if (!v) return;
                              try {
                                await api.updateOrder(ord.id, { shippingMethod: v } as { status?: OrderStatus });
                                setOrders((prev) => prev.map((x) => (x.id === ord.id ? { ...x, shippingMethod: v } : x)));
                                onNotify('نحوه ارسال ذخیره شد');
                              } catch (err) {
                                onNotify(err instanceof Error ? err.message : 'خطا');
                              }
                            }}
                            className="px-2 py-1.5 rounded-lg border text-[11px]"
                          >
                            <option value="">نحوه ارسال…</option>
                            <option value="post">پست</option>
                            <option value="tipax">تیپاکس</option>
                            <option value="courier">پیک</option>
                          </select>
                          <button
                            type="button"
                            className="px-3 py-2 rounded-lg bg-blue-600 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            onClick={() => void confirmPacked(ord)}
                          >
                            <Truck className="w-3.5 h-3.5" /> تأیید بسته‌بندی → ارسال
                          </button>
                        </div>
                      </div>
                    )}

                    {queueId === 'shipped' && (
                      <div className="flex flex-wrap gap-2 items-center text-[11px]">
                        <input
                          dir="ltr"
                          placeholder="کد مرسوله"
                          defaultValue={ord.postalTrackingNumber || ''}
                          onBlur={async (e) => {
                            const val = e.target.value.trim();
                            if (val === (ord.postalTrackingNumber || '')) return;
                            try {
                              await patch(ord.id, { postalTrackingNumber: val });
                              onNotify('مرسوله ذخیره شد');
                            } catch (err) {
                              onNotify(err instanceof Error ? err.message : 'خطا');
                            }
                          }}
                          className="px-2 py-1.5 rounded-lg border font-mono text-[11px] w-32"
                        />
                        <button type="button" className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                          onClick={async () => { try { await patch(ord.id, { status: 'delivered' }); onNotify('تحویل شد'); setOpenId(null); } catch (e) { onNotify(e instanceof Error ? e.message : 'خطا'); } }}>
                          تحویل شد
                        </button>
                      </div>
                    )}

                    {queueId === 'archive' && (
                      <p className="text-[11px] text-[var(--color-ink-muted)]">{ord.status === 'delivered' ? 'تحویل‌شده' : 'لغو شده'}</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* پروفایل مشتری */}
      {customerPhone && (
        <div className="fixed inset-0 z-[90] bg-black/50 flex items-end sm:items-center justify-center sm:p-4" onClick={() => setCustomerPhone(null)}>
          <div className="bg-[var(--color-surface)] w-full sm:max-w-md sm:rounded-2xl rounded-t-2xl max-h-[85vh] overflow-auto border border-[var(--color-line)]" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 bg-[var(--color-surface)] border-b px-4 py-3 flex justify-between items-center">
              <div>
                <p className="text-sm font-extrabold">{customerOrders[0]?.customerName || 'مشتری'}</p>
                <p className="text-[11px] font-mono" dir="ltr">{customerPhone}</p>
              </div>
              <button type="button" onClick={() => setCustomerPhone(null)} className="p-2 border rounded-lg cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <ul className="p-3 space-y-1.5 text-xs">
              {customerOrders.map((o) => (
                <li key={o.id} className="flex gap-2 items-center border border-[var(--color-line)] rounded-lg px-2.5 py-2">
                  <span className="font-mono font-bold">{o.trackingCode}</span>
                  <span className="text-[var(--color-ink-muted)]">{o.status}</span>
                  <span className="mr-auto font-bold text-[var(--color-berry)] tabular-nums">{formatToman(o.total)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {receiptUrl && (
        <div className="fixed inset-0 z-[100] bg-black/55 flex items-center justify-center p-4" onClick={() => setReceiptUrl(null)}>
          <div className="bg-[var(--color-surface)] rounded-2xl max-w-lg w-full p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between mb-2">
              <span className="text-sm font-bold">فیش</span>
              <button type="button" onClick={() => setReceiptUrl(null)} className="p-1.5 border rounded-lg cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <img src={receiptUrl} alt="فیش" className="w-full rounded-xl border" />
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminOrdersPanel;

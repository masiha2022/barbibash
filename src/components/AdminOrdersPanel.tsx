/**
 * سفارشات مینیمال — یک سطر برای هر سفارش
 *
 * قوانین:
 * - payment_review فقط وقتی paymentReceiptUrl وجود دارد
 * - قیمت فقط یک‌بار در سطر
 * - کلیک روی نام مشتری → پنل پروفایل (سفارش‌های همان موبایل)
 */
import { useMemo, useState, useCallback } from 'react';
import {
  Search, Package, Phone, MapPin, Receipt, Truck, Check, Ban, X, Copy, Download, User,
} from 'lucide-react';
import { api } from '../api';
import type { Order, OrderStatus } from '../types';
import { formatDateFa, formatToman, toPersianDigits } from '../utils/format';

type QueueId = 'pending' | 'confirmed' | 'payment_review' | 'ready_to_ship' | 'shipped' | 'archive';

const QUEUES: Array<{ id: QueueId; title: string; statuses: OrderStatus[] }> = [
  { id: 'pending', title: 'تأیید سفارش', statuses: ['pending'] },
  { id: 'confirmed', title: 'منتظر فیش', statuses: ['confirmed'] },
  { id: 'payment_review', title: 'تأیید فیش', statuses: ['payment_review'] },
  { id: 'ready_to_ship', title: 'بسته‌بندی', statuses: ['ready_to_ship'] },
  { id: 'shipped', title: 'ارسال', statuses: ['shipped'] },
  { id: 'archive', title: 'بایگانی', statuses: ['delivered', 'cancelled'] },
];

function shipLabel(m?: string) {
  if (m === 'tipax') return 'تیپاکس';
  if (m === 'courier') return 'پیک';
  if (m === 'post') return 'پست';
  return '—';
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

  const queueId: QueueId = useMemo(() => {
    if (QUEUES.some((q) => q.id === orderStatusFilter)) return orderStatusFilter as QueueId;
    return 'pending';
  }, [orderStatusFilter]);

  const activeQueue = QUEUES.find((q) => q.id === queueId)!;

  /** سفارش‌های بدون فیش نباید در صف تأیید فیش بمانند — نمایش اصلاح‌شده */
  const normalizedOrders = useMemo(() => {
    return orders.map((o) => {
      if (o.status === 'payment_review' && !o.paymentReceiptUrl) {
        return { ...o, status: 'confirmed' as OrderStatus };
      }
      return o;
    });
  }, [orders]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const q of QUEUES) {
      c[q.id] = normalizedOrders.filter((o) => q.statuses.includes(o.status)).length;
    }
    return c;
  }, [normalizedOrders]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return normalizedOrders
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
  }, [normalizedOrders, activeQueue, query]);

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

  const customerMeta = useMemo(() => {
    if (!customerOrders.length) return null;
    const last = customerOrders[0];
    const totalSpent = customerOrders
      .filter((o) => o.status !== 'cancelled')
      .reduce((s, o) => s + (o.total || 0), 0);
    return {
      name: last.customerName,
      phone: last.phone,
      city: last.city,
      address: last.address,
      count: customerOrders.length,
      totalSpent,
    };
  }, [customerOrders]);

  const patch = useCallback(
    async (id: string, body: Partial<Order> & { status?: OrderStatus }) => {
      // جلوگیری از رفتن به payment_review بدون فیش
      if (body.status === 'payment_review') {
        const cur = orders.find((o) => o.id === id);
        if (!cur?.paymentReceiptUrl && !(body as Order).paymentReceiptUrl) {
          onNotify('بدون تصویر فیش نمی‌توان به مرحله تأیید فیش رفت');
          return null;
        }
      }
      setBusyId(id);
      try {
        const updated = await api.updateOrder(id, body as { status?: OrderStatus });
        setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, ...updated, ...body } : o)));
        return updated;
      } finally {
        setBusyId(null);
      }
    },
    [orders, setOrders, onNotify]
  );

  const copyPackList = async () => {
    const list = orders.filter((o) => o.status === 'ready_to_ship');
    if (!list.length) {
      onNotify('سفارش آماده‌ارسالی نیست');
      return;
    }
    const text = list
      .map((o, i) => {
        const items = itemsSummary(o.items);
        return `${i + 1}) ${o.trackingCode} | ${o.customerName} | ${o.phone}\n${o.city}، ${o.address}\n${items}`;
      })
      .join('\n—\n');
    try {
      await navigator.clipboard.writeText(text);
      onNotify('لیست بسته‌بندی کپی شد');
    } catch {
      onNotify('کپی ناموفق');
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
              onClick={() => {
                setOrderStatusFilter(q.id);
                setOpenId(null);
              }}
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
        <div className="relative flex-1 min-w-[160px] max-w-xs">
          <Search className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--color-ink-muted)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="کد / نام / موبایل"
            className="w-full pr-8 pl-2 py-1.5 rounded-lg border border-[var(--color-line)] text-xs bg-[var(--color-surface)]"
          />
        </div>
        {queueId === 'ready_to_ship' && (
          <button type="button" onClick={() => void copyPackList()} className="px-2.5 py-1.5 rounded-lg bg-[var(--color-berry)] text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1">
            <Copy className="w-3.5 h-3.5" /> بسته‌بندی
          </button>
        )}
        <button type="button" onClick={() => void downloadAuthedFile('/api/admin/export/orders.csv', 'orders.csv')} className="px-2.5 py-1.5 rounded-lg border border-[var(--color-line)] text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1">
          <Download className="w-3.5 h-3.5" /> CSV
        </button>
      </div>

      {filtered.length === 0 ? (
        <p className="text-center text-xs text-[var(--color-ink-muted)] py-10">خالی</p>
      ) : (
        <div className="rounded-xl border border-[var(--color-line)] overflow-hidden bg-[var(--color-surface)]">
          {filtered.map((ord) => {
            const open = openId === ord.id;
            return (
              <div key={ord.id} className={`border-b border-[var(--color-line)] last:border-0 ${open ? 'bg-[var(--color-berry)]/[0.03]' : ''}`}>
                {/* یک سطر مینیمال */}
                <div className="flex items-center gap-2 px-3 py-2.5 text-xs min-h-[44px]">
                  <button
                    type="button"
                    className="font-mono font-bold text-[var(--color-ink)] shrink-0 cursor-pointer hover:text-[var(--color-berry)]"
                    onClick={() => setOpenId(open ? null : ord.id)}
                    title="جزئیات مرحله"
                  >
                    {ord.trackingCode}
                  </button>
                  <button
                    type="button"
                    className="font-semibold text-[var(--color-ink)] truncate max-w-[120px] sm:max-w-[160px] text-right hover:text-[var(--color-berry)] hover:underline cursor-pointer shrink-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCustomerPhone(ord.phone);
                    }}
                    title="پروفایل مشتری"
                  >
                    {ord.customerName}
                  </button>
                  <span className="text-[var(--color-ink-muted)] truncate hidden sm:inline flex-1 min-w-0">
                    {queueId === 'pending' || queueId === 'ready_to_ship'
                      ? itemsSummary(ord.items)
                      : queueId === 'payment_review'
                        ? 'فیش آماده بررسی'
                        : queueId === 'confirmed'
                          ? 'منتظر واریز'
                          : formatDateFa(ord.createdAt)}
                  </span>
                  <span className="font-extrabold text-[var(--color-berry)] tabular-nums shrink-0 mr-auto sm:mr-0">
                    {formatToman(ord.total)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpenId(open ? null : ord.id)}
                    className="text-[10px] font-bold text-[var(--color-ink-muted)] px-2 py-1 rounded-md border border-[var(--color-line)] cursor-pointer shrink-0"
                  >
                    {open ? 'بستن' : 'اقدام'}
                  </button>
                </div>

                {open && (
                  <div className={`px-3 pb-3 ${busyId === ord.id ? 'opacity-50 pointer-events-none' : ''}`}>
                    <StageActions
                      ord={ord}
                      queueId={queueId}
                      onPatch={patch}
                      onNotify={onNotify}
                      onShowReceipt={(u) => setReceiptUrl(u)}
                      onOpenCustomer={() => setCustomerPhone(ord.phone)}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* پروفایل مشتری */}
      {customerPhone && customerMeta && (
        <div className="fixed inset-0 z-[90] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setCustomerPhone(null)}>
          <div
            className="bg-[var(--color-surface)] w-full sm:max-w-md sm:rounded-2xl rounded-t-2xl max-h-[85vh] overflow-auto shadow-xl border border-[var(--color-line)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 bg-[var(--color-surface)] border-b border-[var(--color-line)] px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-full bg-[var(--color-berry)]/10 flex items-center justify-center">
                  <User className="w-4 h-4 text-[var(--color-berry)]" />
                </div>
                <div>
                  <p className="text-sm font-extrabold">{customerMeta.name}</p>
                  <p className="text-[11px] font-mono text-[var(--color-ink-muted)]" dir="ltr">{customerMeta.phone}</p>
                </div>
              </div>
              <button type="button" onClick={() => setCustomerPhone(null)} className="p-2 rounded-lg border border-[var(--color-line)] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-4 py-3 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-[var(--color-line)] p-2.5">
                  <p className="text-[10px] text-[var(--color-ink-muted)]">تعداد سفارش</p>
                  <p className="font-extrabold text-sm tabular-nums">{toPersianDigits(customerMeta.count)}</p>
                </div>
                <div className="rounded-xl border border-[var(--color-line)] p-2.5">
                  <p className="text-[10px] text-[var(--color-ink-muted)]">جمع خرید</p>
                  <p className="font-extrabold text-sm tabular-nums text-[var(--color-berry)]">{formatToman(customerMeta.totalSpent)}</p>
                </div>
              </div>
              <p className="flex items-start gap-1.5 text-[var(--color-ink-muted)]">
                <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{customerMeta.city} — {customerMeta.address}</span>
              </p>
              <p className="font-bold text-[var(--color-ink)]">سفارش‌ها</p>
              <ul className="space-y-1.5">
                {customerOrders.map((o) => (
                  <li key={o.id} className="flex items-center gap-2 rounded-lg border border-[var(--color-line)] px-2.5 py-2">
                    <span className="font-mono font-bold">{o.trackingCode}</span>
                    <span className="text-[var(--color-ink-muted)] truncate">{o.status}</span>
                    <span className="mr-auto font-bold tabular-nums text-[var(--color-berry)]">{formatToman(o.total)}</span>
                  </li>
                ))}
              </ul>
            </div>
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

function StageActions({
  ord, queueId, onPatch, onNotify, onShowReceipt, onOpenCustomer,
}: {
  ord: Order;
  queueId: QueueId;
  onPatch: (id: string, body: Partial<Order> & { status?: OrderStatus }) => Promise<unknown>;
  onNotify: (m: string) => void;
  onShowReceipt: (url: string) => void;
  onOpenCustomer: () => void;
}) {
  if (queueId === 'pending') {
    return (
      <div className="space-y-2 pt-1">
        <p className="text-[11px] text-[var(--color-ink-muted)] leading-relaxed">{itemsSummary(ord.items)}</p>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            onClick={async () => { try { await onPatch(ord.id, { status: 'confirmed' }); onNotify(`${ord.trackingCode}: تأیید شد`); } catch (e) { onNotify(e instanceof Error ? e.message : 'خطا'); } }}>
            <Check className="w-3.5 h-3.5" /> تأیید موجودی
          </button>
          <button type="button" className="px-3 py-2 rounded-lg border border-red-300 text-red-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            onClick={async () => { if (!confirm('لغو؟')) return; try { await onPatch(ord.id, { status: 'cancelled' }); onNotify('لغو شد'); } catch (e) { onNotify(e instanceof Error ? e.message : 'خطا'); } }}>
            <Ban className="w-3.5 h-3.5" /> لغو
          </button>
          <button type="button" onClick={onOpenCustomer} className="px-3 py-2 rounded-lg border border-[var(--color-line)] text-[11px] font-semibold cursor-pointer">مشتری</button>
        </div>
      </div>
    );
  }

  if (queueId === 'confirmed') {
    return (
      <p className="text-[11px] text-[var(--color-ink-muted)] pt-1">
        منتظر آپلود فیش توسط مشتری. پس از آپلود فیش، سفارش خودکار به «تأیید فیش» می‌آید.
        {!ord.paymentReceiptUrl && (
          <span className="block mt-1 text-amber-700 dark:text-amber-300">هنوز فیشی ثبت نشده — دستی به تأیید فیش منتقل نمی‌شود.</span>
        )}
      </p>
    );
  }

  if (queueId === 'payment_review') {
    if (!ord.paymentReceiptUrl) {
      return (
        <p className="text-[11px] text-amber-700 pt-1">فیش موجود نیست. این سفارش نباید در این صف باشد.</p>
      );
    }
    return (
      <div className="space-y-2 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => onShowReceipt(ord.paymentReceiptUrl!)} className="px-3 py-2 rounded-lg border border-[var(--color-berry)] text-[var(--color-berry)] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
            <Receipt className="w-3.5 h-3.5" /> مشاهده فیش
          </button>
          <span className="text-[11px] text-[var(--color-ink-muted)] truncate max-w-[50%]">{itemsSummary(ord.items)}</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
            onClick={async () => { try { await onPatch(ord.id, { status: 'ready_to_ship' }); onNotify('فیش تأیید شد'); } catch (e) { onNotify(e instanceof Error ? e.message : 'خطا'); } }}>
            <Check className="w-3.5 h-3.5" /> تأیید فیش
          </button>
          <button type="button" className="px-3 py-2 rounded-lg border border-amber-300 text-amber-900 text-[11px] font-bold cursor-pointer"
            onClick={async () => { try { await onPatch(ord.id, { status: 'confirmed' }); onNotify('فیش رد شد'); } catch (e) { onNotify(e instanceof Error ? e.message : 'خطا'); } }}>
            رد فیش
          </button>
        </div>
      </div>
    );
  }

  if (queueId === 'ready_to_ship') {
    return (
      <div className="space-y-2 pt-1 text-[11px]">
        <p className="flex items-center gap-1"><Phone className="w-3.5 h-3.5" /><span dir="ltr">{ord.phone}</span></p>
        <p className="flex items-start gap-1 text-[var(--color-ink-muted)]"><MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />{ord.city} — {ord.address}</p>
        <p className="text-[var(--color-ink)]"><Package className="w-3.5 h-3.5 inline ml-1" />{itemsSummary(ord.items)}</p>
        <div className="flex flex-wrap gap-1.5 items-center">
          <select
            value={ord.shippingMethod || ''}
            onChange={async (e) => {
              const v = e.target.value as 'post' | 'tipax' | 'courier' | '';
              if (!v) return;
              try { await onPatch(ord.id, { shippingMethod: v }); onNotify('ذخیره شد'); }
              catch (err) { onNotify(err instanceof Error ? err.message : 'خطا'); }
            }}
            className="px-2 py-1.5 rounded-lg border border-[var(--color-line)] text-[11px]"
          >
            <option value="">ارسال…</option>
            <option value="post">پست</option>
            <option value="tipax">تیپاکس</option>
            <option value="courier">پیک</option>
          </select>
          <input
            dir="ltr"
            placeholder="کد مرسوله"
            defaultValue={ord.postalTrackingNumber || ''}
            onBlur={async (e) => {
              const val = e.target.value.trim();
              if (val === (ord.postalTrackingNumber || '')) return;
              try { await onPatch(ord.id, { postalTrackingNumber: val }); onNotify('مرسوله ذخیره شد'); }
              catch (err) { onNotify(err instanceof Error ? err.message : 'خطا'); }
            }}
            className="px-2 py-1.5 rounded-lg border border-[var(--color-line)] text-[11px] font-mono w-28"
          />
          <button type="button" className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
            onClick={async () => {
              if (!ord.shippingMethod) { onNotify('نحوه ارسال را انتخاب کنید'); return; }
              try { await onPatch(ord.id, { status: 'shipped' }); onNotify('ارسال شد'); }
              catch (e) { onNotify(e instanceof Error ? e.message : 'خطا'); }
            }}>
            <Truck className="w-3.5 h-3.5" /> ارسال شد
          </button>
        </div>
      </div>
    );
  }

  if (queueId === 'shipped') {
    return (
      <div className="flex flex-wrap gap-2 items-center pt-1 text-[11px]">
        <span>{shipLabel(ord.shippingMethod)} · {ord.postalTrackingNumber || '—'}</span>
        <button type="button" className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer inline-flex items-center gap-1"
          onClick={async () => { try { await onPatch(ord.id, { status: 'delivered' }); onNotify('تحویل شد'); } catch (e) { onNotify(e instanceof Error ? e.message : 'خطا'); } }}>
          <Check className="w-3.5 h-3.5" /> تحویل
        </button>
      </div>
    );
  }

  return (
    <p className="text-[11px] text-[var(--color-ink-muted)] pt-1">{ord.status === 'delivered' ? 'تحویل‌شده' : 'لغو شده'} · {itemsSummary(ord.items)}</p>
  );
}

export default AdminOrdersPanel;

/**
 * صف‌های مرحله‌ای سفارش — یک سطر = یک سفارش
 * در هر مرحله فقط اطلاعات و دکمه‌های لازم همان مرحله
 *
 * pending            → تأیید موجودی
 * confirmed          → منتظر فیش (حداقلی)
 * payment_review     → مبلغ + فیش
 * ready_to_ship      → گیرنده + اقلام بسته‌بندی
 * shipped            → مرسوله + تحویل
 * delivered/cancelled→ بایگانی
 */
import { useMemo, useState, useCallback } from 'react';
import {
  Search, Package, Phone, MapPin, Receipt, Truck, Check, Ban, User, AlertTriangle, X, Copy, Download,
} from 'lucide-react';
import { api } from '../api';
import type { Order, OrderStatus } from '../types';
import { formatDateFa, formatToman, toPersianDigits } from '../utils/format';

type QueueId = 'pending' | 'confirmed' | 'payment_review' | 'ready_to_ship' | 'shipped' | 'archive';

const QUEUES: Array<{ id: QueueId; title: string; hint: string; statuses: OrderStatus[] }> = [
  {
    id: 'pending',
    title: '۱. تأیید سفارش',
    hint: 'اقلام و تعداد را ببینید · موجودی انبار را چک کنید · تأیید یا لغو',
    statuses: ['pending'],
  },
  {
    id: 'confirmed',
    title: '۲. منتظر فیش',
    hint: 'سفارش تأیید شده · منتظر واریز و آپلود فیش توسط مشتری',
    statuses: ['confirmed'],
  },
  {
    id: 'payment_review',
    title: '۳. تأیید فیش',
    hint: 'مبلغ نهایی را با تصویر فیش تطبیق دهید · تأیید یا رد',
    statuses: ['payment_review'],
  },
  {
    id: 'ready_to_ship',
    title: '۴. بسته‌بندی',
    hint: 'نام، موبایل، آدرس و اقلام برای بسته‌بندی · ثبت نحوه ارسال',
    statuses: ['ready_to_ship'],
  },
  {
    id: 'shipped',
    title: '۵. ارسال‌شده',
    hint: 'کد مرسوله · پس از تحویل، وضعیت را به‌روز کنید',
    statuses: ['shipped'],
  },
  {
    id: 'archive',
    title: 'بایگانی',
    hint: 'تحویل‌شده و لغوشده',
    statuses: ['delivered', 'cancelled'],
  },
];

function shipLabel(m?: string) {
  if (m === 'tipax') return 'تیپاکس';
  if (m === 'courier') return 'پیک';
  if (m === 'post') return 'پست';
  return '—';
}

function ItemsTable({ items, emphasizeQty }: { items: Order['items']; emphasizeQty?: boolean }) {
  const list = items || [];
  if (!list.length) return <p className="text-xs text-[var(--color-ink-subtle)]">بدون قلم</p>;
  return (
    <table className="w-full text-right text-xs border border-[var(--color-line)] rounded-lg overflow-hidden">
      <thead>
        <tr className="bg-[var(--color-surface-muted)] text-[10px] text-[var(--color-ink-muted)]">
          <th className="py-1.5 px-2 font-semibold">محصول</th>
          <th className="py-1.5 px-2 font-semibold w-14">تعداد</th>
          <th className="py-1.5 px-2 font-semibold w-24">مبلغ</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-[var(--color-line)] bg-[var(--color-surface)]">
        {list.map((it, i) => (
          <tr key={i}>
            <td className="py-1.5 px-2 font-medium">
              {it.name}
              {it.variantLabel ? <span className="text-[10px] text-[var(--color-ink-muted)]"> · {it.variantLabel}</span> : null}
            </td>
            <td className={`py-1.5 px-2 tabular-nums font-extrabold ${emphasizeQty ? 'text-[var(--color-berry)] text-sm' : ''}`}>
              {toPersianDigits(it.quantity)}
            </td>
            <td className="py-1.5 px-2 tabular-nums">{formatToman(it.unitPrice * it.quantity)}</td>
          </tr>
        ))}
      </tbody>
    </table>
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
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);

  const queueId: QueueId = useMemo(() => {
    const allowed = QUEUES.map((q) => q.id);
    if (allowed.includes(orderStatusFilter as QueueId)) return orderStatusFilter as QueueId;
    // map legacy status filters
    if (orderStatusFilter === 'pending') return 'pending';
    if (orderStatusFilter === 'confirmed') return 'confirmed';
    if (orderStatusFilter === 'payment_review') return 'payment_review';
    if (orderStatusFilter === 'ready_to_ship') return 'ready_to_ship';
    if (orderStatusFilter === 'shipped') return 'shipped';
    if (orderStatusFilter === 'delivered' || orderStatusFilter === 'cancelled' || orderStatusFilter === 'done') return 'archive';
    return 'pending';
  }, [orderStatusFilter]);

  const activeQueue = QUEUES.find((q) => q.id === queueId)!;

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const q of QUEUES) {
      c[q.id] = orders.filter((o) => q.statuses.includes(o.status)).length;
    }
    return c;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders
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
  }, [orders, activeQueue, query]);

  const patch = useCallback(
    async (id: string, body: Partial<Order> & { status?: OrderStatus }) => {
      setBusyId(id);
      try {
        const updated = await api.updateOrder(id, body as { status?: OrderStatus });
        setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, ...updated, ...body } : o)));
        return updated;
      } finally {
        setBusyId(null);
      }
    },
    [setOrders]
  );

  const copyPackList = async () => {
    const list = orders.filter((o) => o.status === 'ready_to_ship');
    if (!list.length) {
      onNotify('سفارش آماده‌ارسالی نیست');
      return;
    }
    const text = list
      .map((o, i) => {
        const items = (o.items || []).map((x) => `${x.name}×${x.quantity}`).join('، ');
        return `${i + 1}) ${o.trackingCode}\n${o.customerName} | ${o.phone}\n${o.city}، ${o.address}\nاقلام: ${items}\nارسال: ${shipLabel(o.shippingMethod)}`;
      })
      .join('\n—\n');
    try {
      await navigator.clipboard.writeText(`لیست بسته‌بندی (${list.length})\n\n${text}`);
      onNotify('لیست بسته‌بندی کپی شد');
    } catch {
      onNotify('کپی ناموفق');
    }
  };

  return (
    <div className="space-y-4">
      {/* Queue switcher */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-muted)]/50 no-print">
        {QUEUES.map((q) => {
          const active = queueId === q.id;
          const n = counts[q.id] || 0;
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => setOrderStatusFilter(q.id)}
              className={`px-3 py-2 rounded-xl text-[11px] sm:text-xs font-bold cursor-pointer transition-all ${
                active
                  ? 'bg-[var(--color-berry)] text-white shadow-md'
                  : 'text-[var(--color-ink-muted)] hover:bg-[var(--color-surface)]'
              }`}
            >
              {q.title}
              <span className={`mr-1.5 tabular-nums ${active ? 'opacity-90' : n > 0 ? 'text-[var(--color-berry)]' : 'opacity-50'}`}>
                {toPersianDigits(n)}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between no-print">
        <p className="text-[11px] text-[var(--color-ink-muted)] leading-relaxed flex-1">{activeQueue.hint}</p>
        <div className="flex flex-wrap gap-2 items-center">
          <div className="relative">
            <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--color-ink-muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="کد / نام / موبایل"
              className="pr-8 pl-2 py-2 rounded-xl border border-[var(--color-line)] text-xs w-44 bg-[var(--color-surface)]"
            />
          </div>
          {queueId === 'ready_to_ship' && (
            <button type="button" onClick={() => void copyPackList()} className="px-3 py-2 rounded-xl bg-[var(--color-berry)] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
              <Copy className="w-3.5 h-3.5" /> لیست بسته‌بندی
            </button>
          )}
          <button type="button" onClick={() => void downloadAuthedFile('/api/admin/export/orders.csv', 'orders.csv')} className="px-3 py-2 rounded-xl border border-[var(--color-line)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--color-line)] py-12 text-center text-sm text-[var(--color-ink-muted)]">
          سفارشی در این صف نیست
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((ord) => (
            <OrderRow
              key={ord.id}
              ord={ord}
              queueId={queueId}
              busy={busyId === ord.id}
              onPatch={patch}
              onNotify={onNotify}
              onShowReceipt={(url) => setReceiptUrl(url)}
            />
          ))}
        </div>
      )}

      {receiptUrl && (
        <div className="fixed inset-0 z-[90] bg-black/55 flex items-center justify-center p-4" onClick={() => setReceiptUrl(null)}>
          <div className="bg-[var(--color-surface)] rounded-2xl max-w-lg w-full p-4 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center">
              <span className="text-sm font-bold">فیش واریزی</span>
              <button type="button" onClick={() => setReceiptUrl(null)} className="p-1.5 rounded-lg border cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <img src={receiptUrl} alt="فیش" className="w-full rounded-xl border border-[var(--color-line)]" />
          </div>
        </div>
      )}
    </div>
  );
}

function OrderRow({
  ord, queueId, busy, onPatch, onNotify, onShowReceipt,
}: {
  ord: Order;
  queueId: QueueId;
  busy: boolean;
  onPatch: (id: string, body: Partial<Order> & { status?: OrderStatus }) => Promise<unknown>;
  onNotify: (m: string) => void;
  onShowReceipt: (url: string) => void;
}) {
  const head = (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs border-b border-[var(--color-line)] pb-2 mb-3">
      <span className="font-mono font-extrabold text-sm text-[var(--color-ink)]">{ord.trackingCode}</span>
      <span className="text-[var(--color-ink-muted)]">{formatDateFa(ord.createdAt)}</span>
      <span className="font-bold">{ord.customerName}</span>
      <span className="font-mono" dir="ltr">{ord.phone}</span>
      <span className="mr-auto font-extrabold text-[var(--color-berry)] tabular-nums text-sm">{formatToman(ord.total)}</span>
    </div>
  );

  return (
    <article className={`rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-3.5 shadow-sm ${busy ? 'opacity-60 pointer-events-none' : ''}`}>
      {head}

      {/* 1. تأیید سفارش */}
      {queueId === 'pending' && (
        <div className="space-y-3">
          <div className="flex items-start gap-2 text-[11px] text-amber-900 dark:text-amber-100 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl px-3 py-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>موجودی هر قلم را در انبار چک کنید، سپس تأیید کنید.</span>
          </div>
          <ItemsTable items={ord.items} emphasizeQty />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              onClick={async () => {
                try {
                  await onPatch(ord.id, { status: 'confirmed' });
                  onNotify(`${ord.trackingCode}: تأیید شد — منتظر فیش`);
                } catch (e) {
                  onNotify(e instanceof Error ? e.message : 'خطا');
                }
              }}
            >
              <Check className="w-4 h-4" /> تأیید سفارش
            </button>
            <button
              type="button"
              className="px-4 py-2.5 rounded-xl border border-red-300 text-red-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              onClick={async () => {
                if (!confirm('لغو سفارش؟')) return;
                try {
                  await onPatch(ord.id, { status: 'cancelled' });
                  onNotify(`${ord.trackingCode}: لغو شد`);
                } catch (e) {
                  onNotify(e instanceof Error ? e.message : 'خطا');
                }
              }}
            >
              <Ban className="w-4 h-4" /> لغو
            </button>
          </div>
        </div>
      )}

      {/* 2. منتظر فیش */}
      {queueId === 'confirmed' && (
        <div className="space-y-2 text-xs text-[var(--color-ink-muted)]">
          <p>منتظر واریز و آپلود فیش توسط مشتری.</p>
          <p className="tabular-nums">مبلغ: <strong className="text-[var(--color-berry)] text-sm">{formatToman(ord.total)}</strong></p>
          <button
            type="button"
            className="px-3 py-2 rounded-xl bg-violet-600 text-white text-xs font-bold cursor-pointer"
            onClick={async () => {
              try {
                await onPatch(ord.id, { status: 'payment_review' });
                onNotify(`${ord.trackingCode}: به بررسی فیش منتقل شد`);
              } catch (e) {
                onNotify(e instanceof Error ? e.message : 'خطا');
              }
            }}
          >
            فیش از واتساپ رسید → بررسی فیش
          </button>
        </div>
      )}

      {/* 3. تأیید فیش */}
      {queueId === 'payment_review' && (
        <div className="space-y-3">
          <div className="rounded-xl border-2 border-[var(--color-berry)]/25 bg-[var(--color-berry)]/5 px-4 py-3 text-center">
            <p className="text-[10px] text-[var(--color-ink-muted)]">مبلغ باید با فیش یکی باشد</p>
            <p className="text-xl font-black text-[var(--color-berry)] tabular-nums">{formatToman(ord.total)}</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <ItemsTable items={ord.items} />
            {ord.paymentReceiptUrl ? (
              <button type="button" className="rounded-xl border border-[var(--color-line)] overflow-hidden cursor-pointer" onClick={() => onShowReceipt(ord.paymentReceiptUrl!)}>
                <img src={ord.paymentReceiptUrl} alt="فیش" className="w-full max-h-48 object-contain bg-[var(--color-surface-muted)]" />
                <span className="block text-center text-[11px] font-bold text-[var(--color-berry)] py-1.5">بزرگ‌نمایی</span>
              </button>
            ) : (
              <div className="rounded-xl border border-dashed border-[var(--color-line)] flex items-center justify-center text-xs text-[var(--color-ink-muted)] min-h-[120px]">
                فیش در سیستم نیست — از واتساپ بررسی کنید
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              onClick={async () => {
                try {
                  await onPatch(ord.id, { status: 'ready_to_ship' });
                  onNotify(`${ord.trackingCode}: فیش OK — آماده بسته‌بندی`);
                } catch (e) {
                  onNotify(e instanceof Error ? e.message : 'خطا');
                }
              }}
            >
              <Check className="w-4 h-4" /> تأیید فیش
            </button>
            <button
              type="button"
              className="px-4 py-2.5 rounded-xl border border-amber-300 text-amber-900 text-xs font-bold cursor-pointer"
              onClick={async () => {
                try {
                  await onPatch(ord.id, { status: 'confirmed' });
                  onNotify(`${ord.trackingCode}: فیش رد شد`);
                } catch (e) {
                  onNotify(e instanceof Error ? e.message : 'خطا');
                }
              }}
            >
              رد فیش
            </button>
          </div>
        </div>
      )}

      {/* 4. بسته‌بندی */}
      {queueId === 'ready_to_ship' && (
        <div className="space-y-3">
          <div className="rounded-xl bg-[var(--color-surface-muted)]/50 border border-[var(--color-line)] p-3 space-y-1.5 text-xs">
            <p className="font-extrabold text-sm flex items-center gap-1.5"><User className="w-4 h-4" /> {ord.customerName}</p>
            <p className="font-mono flex items-center gap-1.5" dir="ltr"><Phone className="w-3.5 h-3.5" /> {ord.phone}</p>
            <p className="flex items-start gap-1.5 text-[var(--color-ink-muted)]">
              <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{ord.city} — {ord.address}{ord.postalCode ? ` · ${ord.postalCode}` : ''}</span>
            </p>
            {ord.notes ? <p className="text-[var(--color-ink-subtle)] border-t border-[var(--color-line)] pt-1.5">یادداشت: {ord.notes}</p> : null}
          </div>
          <div>
            <p className="text-[11px] font-bold mb-1 flex items-center gap-1"><Package className="w-3.5 h-3.5" /> محتویات بسته</p>
            <ItemsTable items={ord.items} emphasizeQty />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              value={ord.shippingMethod || ''}
              onChange={async (e) => {
                const v = e.target.value as 'post' | 'tipax' | 'courier' | '';
                if (!v) return;
                try {
                  await onPatch(ord.id, { shippingMethod: v });
                  onNotify('نحوه ارسال ذخیره شد');
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'خطا');
                }
              }}
              className="px-3 py-2.5 rounded-xl border border-[var(--color-line)] text-xs font-semibold bg-[var(--color-surface)]"
            >
              <option value="">نحوه ارسال…</option>
              <option value="post">پست</option>
              <option value="tipax">تیپاکس</option>
              <option value="courier">پیک</option>
            </select>
            <input
              dir="ltr"
              placeholder="کد مرسوله (اختیاری قبل از ارسال)"
              defaultValue={ord.postalTrackingNumber || ''}
              onBlur={async (e) => {
                const val = e.target.value.trim();
                if (val === (ord.postalTrackingNumber || '')) return;
                try {
                  await onPatch(ord.id, { postalTrackingNumber: val });
                  onNotify('کد مرسوله ذخیره شد');
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'خطا');
                }
              }}
              className="px-3 py-2.5 rounded-xl border border-[var(--color-line)] text-xs font-mono bg-[var(--color-surface)]"
            />
          </div>
          <button
            type="button"
            className="px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            onClick={async () => {
              if (!ord.shippingMethod) {
                onNotify('ابتدا نحوه ارسال را انتخاب کنید');
                return;
              }
              try {
                await onPatch(ord.id, { status: 'shipped' });
                onNotify(`${ord.trackingCode}: ارسال شد`);
              } catch (e) {
                onNotify(e instanceof Error ? e.message : 'خطا');
              }
            }}
          >
            <Truck className="w-4 h-4" /> ارسال شد
          </button>
        </div>
      )}

      {/* 5. ارسال‌شده */}
      {queueId === 'shipped' && (
        <div className="space-y-3 text-xs">
          <p className="flex items-center gap-1.5"><Truck className="w-4 h-4" /> {shipLabel(ord.shippingMethod)} · مرسوله: <span className="font-mono font-bold">{ord.postalTrackingNumber || '—'}</span></p>
          <p>{ord.customerName} · <span dir="ltr">{ord.phone}</span> · {ord.city}</p>
          <input
            dir="ltr"
            placeholder="کد مرسوله"
            defaultValue={ord.postalTrackingNumber || ''}
            onBlur={async (e) => {
              const val = e.target.value.trim();
              if (val === (ord.postalTrackingNumber || '')) return;
              try {
                await onPatch(ord.id, { postalTrackingNumber: val });
                onNotify('کد مرسوله ذخیره شد');
              } catch (err) {
                onNotify(err instanceof Error ? err.message : 'خطا');
              }
            }}
            className="w-full max-w-xs px-3 py-2 rounded-xl border border-[var(--color-line)] font-mono text-xs"
          />
          <button
            type="button"
            className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            onClick={async () => {
              try {
                await onPatch(ord.id, { status: 'delivered' });
                onNotify(`${ord.trackingCode}: تحویل شد`);
              } catch (e) {
                onNotify(e instanceof Error ? e.message : 'خطا');
              }
            }}
          >
            <Check className="w-4 h-4" /> تحویل شد
          </button>
        </div>
      )}

      {/* بایگانی */}
      {queueId === 'archive' && (
        <div className="text-xs text-[var(--color-ink-muted)] space-y-1">
          <p>وضعیت: <strong className="text-[var(--color-ink)]">{ord.status === 'delivered' ? 'تحویل‌شده' : 'لغو شده'}</strong></p>
          <ItemsTable items={ord.items} />
        </div>
      )}
    </article>
  );
}

export default AdminOrdersPanel;

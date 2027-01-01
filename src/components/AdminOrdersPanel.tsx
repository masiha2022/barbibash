/**
 * پنل سفارشات حرفه‌ای — جایگزین بلوک tab === 'orders' در AdminPanel
 *
 * هدف UX:
 * - کارت KPI بالای لیست
 * - فیلتر وضعیت با رنگ و شمارنده
 * - جستجوی کد / نام / موبایل
 * - ردیف‌های خوانا + جزئیات بازشونده
 * - نشان وضعیت رنگی (pill)
 * - موبایل: کارت به‌جای جدول فشرده
 *
 * ادغام: داخل AdminPanel وقتی tab === 'orders' فقط این را رندر کنید.
 */
import { useMemo, useState, useCallback, Fragment } from 'react';
import {
  Download,
  Printer,
  Search,
  Package,
  Phone,
  MapPin,
  ChevronDown,
  ChevronUp,
  Receipt,
  Truck,
  Copy,
  X,
} from 'lucide-react';
import { api } from '../api';
import type { Order, OrderStatus } from '../types';
import { formatDateFa, formatToman, toPersianDigits } from '../utils/format';

export const ORDER_STATUS_OPTIONS: Array<{ id: OrderStatus; label: string; tone: string }> = [
  { id: 'pending', label: 'در انتظار تایید', tone: 'bg-amber-100 text-amber-900 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800' },
  { id: 'confirmed', label: 'منتظر فیش', tone: 'bg-sky-100 text-sky-900 border-sky-200 dark:bg-sky-950/50 dark:text-sky-200 dark:border-sky-800' },
  { id: 'payment_review', label: 'بررسی فیش', tone: 'bg-violet-100 text-violet-900 border-violet-200 dark:bg-violet-950/50 dark:text-violet-200 dark:border-violet-800' },
  { id: 'ready_to_ship', label: 'آماده ارسال', tone: 'bg-indigo-100 text-indigo-900 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-200 dark:border-indigo-800' },
  { id: 'shipped', label: 'ارسال شده', tone: 'bg-blue-100 text-blue-900 border-blue-200 dark:bg-blue-950/50 dark:text-blue-200 dark:border-blue-800' },
  { id: 'delivered', label: 'تحویل شده', tone: 'bg-emerald-100 text-emerald-900 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800' },
  { id: 'cancelled', label: 'لغو شده', tone: 'bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700' },
];

const FILTERS = [
  { id: 'all', label: 'همه' },
  ...ORDER_STATUS_OPTIONS.map((s) => ({ id: s.id, label: s.label.split('—')[0].trim().slice(0, 12) })),
] as const;

function shipLabel(m?: string) {
  if (m === 'tipax') return 'تیپاکس';
  if (m === 'courier') return 'پیک';
  if (m === 'post') return 'پست';
  return '—';
}

function StatusPill({ status }: { status: OrderStatus }) {
  const opt = ORDER_STATUS_OPTIONS.find((x) => x.id === status);
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border ${opt?.tone || 'bg-zinc-100'}`}
    >
      {opt?.label || status}
    </span>
  );
}

interface AdminOrdersPanelProps {
  orders: Order[];
  setOrders: React.Dispatch<React.SetStateAction<Order[]>>;
  onNotify: (msg: string) => void;
  downloadAuthedFile: (path: string, filename: string) => void | Promise<void>;
  orderStatusFilter: string;
  setOrderStatusFilter: (id: string) => void;
}

export function AdminOrdersPanel({
  orders,
  setOrders,
  onNotify,
  downloadAuthedFile,
  orderStatusFilter,
  setOrderStatusFilter,
}: AdminOrdersPanelProps) {
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<{ url: string; code: string; id: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: orders.length };
    for (const s of ORDER_STATUS_OPTIONS) {
      c[s.id] = orders.filter((o) => o.status === s.id).length;
    }
    return c;
  }, [orders]);

  const revenue = useMemo(
    () => orders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + (o.total || 0), 0),
    [orders]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders
      .filter((o) => orderStatusFilter === 'all' || o.status === orderStatusFilter)
      .filter((o) => {
        if (!q) return true;
        return (
          o.trackingCode?.toLowerCase().includes(q) ||
          o.customerName?.toLowerCase().includes(q) ||
          o.phone?.includes(q) ||
          o.city?.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }, [orders, orderStatusFilter, query]);

  const updateOrder = useCallback(
    async (id: string, patch: Partial<Order> & { status?: OrderStatus; shippingMethod?: string }) => {
      setBusyId(id);
      try {
        const updated = await api.updateOrder(id, patch as { status?: OrderStatus });
        setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, ...updated, ...patch } : o)));
        return updated;
      } finally {
        setBusyId(null);
      }
    },
    [setOrders]
  );

  const copyPackingList = async () => {
    const list = orders.filter((o) => o.status === 'ready_to_ship');
    if (list.length === 0) {
      onNotify('سفارش آماده ارسالی نیست');
      return;
    }
    const lines = list.map((o, idx) => {
      const items = (o.items || []).map((i) => `${i.name}×${i.quantity}`).join('، ') || '—';
      const qty = (o.items || []).reduce((s, i) => s + i.quantity, 0);
      return [
        `${idx + 1}) ${o.trackingCode}`,
        `اقلام: ${qty} قلم (${items})`,
        `ارسال: ${shipLabel(o.shippingMethod)}`,
        `گیرنده: ${o.customerName}`,
        `موبایل: ${o.phone}`,
        `آدرس: ${o.city}، ${o.address}`,
        o.postalTrackingNumber ? `مرسوله: ${o.postalTrackingNumber}` : 'مرسوله: —',
      ].join('\n');
    });
    const text = `لیست بسته‌بندی و ارسال (${list.length} سفارش)\n\n${lines.join('\n—\n')}`;
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`${list.length} سفارش آماده ارسال در کلیپ‌بورد کپی شد`);
    } catch {
      onNotify('کپی ناموفق');
      console.log(text);
    }
  };

  return (
    <div className="space-y-4">
      {/* KPI strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 no-print">
        {[
          { label: 'کل سفارش‌ها', value: toPersianDigits(orders.length), accent: 'text-[var(--color-ink)]' },
          { label: 'در انتظار', value: toPersianDigits(counts.pending || 0), accent: 'text-amber-700 dark:text-amber-300' },
          { label: 'آماده ارسال', value: toPersianDigits(counts.ready_to_ship || 0), accent: 'text-indigo-700 dark:text-indigo-300' },
          { label: 'فروش ثبت‌شده', value: formatToman(revenue), accent: 'text-emerald-700 dark:text-emerald-300' },
        ].map((k) => (
          <div
            key={k.label}
            className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] px-3.5 py-3 shadow-sm"
          >
            <p className="text-[10px] font-medium text-[var(--color-ink-muted)]">{k.label}</p>
            <p className={`text-sm sm:text-base font-extrabold tabular-nums mt-0.5 ${k.accent}`}>{k.value}</p>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 no-print">
        <div className="relative">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-ink-muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجو: کد پیگیری، نام، موبایل، شهر…"
            className="w-full pr-10 pl-3 py-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] text-sm focus:outline-none focus:border-[var(--color-berry)] focus:ring-2 focus:ring-[var(--color-berry)]/20"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => {
              const active = orderStatusFilter === f.id;
              const n = f.id === 'all' ? orders.length : counts[f.id] || 0;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setOrderStatusFilter(f.id)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--color-berry)] text-white border-[var(--color-berry)] shadow-sm shadow-[var(--color-berry)]/25'
                      : 'border-[var(--color-line)] bg-[var(--color-surface)] text-[var(--color-ink-muted)] hover:border-[var(--color-berry)]/40'
                  }`}
                >
                  {f.label}
                  <span className={`mr-1 tabular-nums ${active ? 'opacity-90' : 'opacity-70'}`}>
                    {toPersianDigits(n)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-2 rounded-xl border border-[var(--color-line)] text-xs font-semibold inline-flex items-center gap-1.5 bg-[var(--color-surface)] cursor-pointer hover:bg-[var(--color-surface-muted)]"
            >
              <Printer className="w-3.5 h-3.5" />
              چاپ
            </button>
            <button
              type="button"
              onClick={() => void downloadAuthedFile('/api/admin/export/orders.csv', 'barbibash-orders.csv')}
              className="px-3 py-2 rounded-xl border border-[var(--color-line)] text-xs font-semibold inline-flex items-center gap-1.5 bg-[var(--color-surface)] cursor-pointer hover:bg-[var(--color-surface-muted)]"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => void copyPackingList()}
              className="px-3 py-2 rounded-xl bg-[var(--color-berry)] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-95 shadow-sm"
            >
              <Copy className="w-3.5 h-3.5" />
              پیام واحد ارسال
            </button>
          </div>
        </div>
      </div>

      {/* Empty */}
      {filtered.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[var(--color-line)] bg-[var(--color-surface-muted)]/50 py-16 text-center">
          <Package className="w-10 h-10 mx-auto text-[var(--color-ink-muted)] opacity-40 mb-3" />
          <p className="text-sm font-semibold text-[var(--color-ink)]">سفارشی با این فیلتر یافت نشد</p>
          <p className="text-xs text-[var(--color-ink-muted)] mt-1">فیلتر یا عبارت جستجو را تغییر دهید</p>
        </div>
      )}

      {/* Mobile cards */}
      <div className="space-y-3 md:hidden">
        {filtered.map((ord) => {
          const open = expandedId === ord.id;
          return (
            <article
              key={ord.id}
              className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] shadow-sm overflow-hidden"
            >
              <button
                type="button"
                className="w-full text-right p-3.5 flex items-start gap-3 cursor-pointer"
                onClick={() => setExpandedId(open ? null : ord.id)}
              >
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-extrabold text-sm text-[var(--color-ink)]">
                      {ord.trackingCode}
                    </span>
                    <StatusPill status={ord.status} />
                  </div>
                  <p className="text-sm font-bold">{ord.customerName}</p>
                  <p className="text-xs text-[var(--color-ink-muted)] flex items-center gap-1">
                    <Phone className="w-3 h-3" />
                    <span dir="ltr">{ord.phone}</span>
                  </p>
                  <p className="text-sm font-extrabold text-[var(--color-berry)] tabular-nums">
                    {formatToman(ord.total)}
                  </p>
                </div>
                {open ? <ChevronUp className="w-4 h-4 shrink-0 mt-1" /> : <ChevronDown className="w-4 h-4 shrink-0 mt-1" />}
              </button>
              {open && (
                <div className="border-t border-[var(--color-line)] px-3.5 pb-3.5 pt-2 space-y-3 bg-[var(--color-surface-muted)]/30">
                  <OrderDetailsBody
                    ord={ord}
                    busy={busyId === ord.id}
                    onUpdate={updateOrder}
                    onNotify={onNotify}
                    onReceipt={(p) => setReceiptPreview(p)}
                  />
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Desktop table */}
      <div className="hidden md:block rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse min-w-[960px]">
            <thead>
              <tr className="bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface-elevated)] text-[11px] font-bold text-[var(--color-ink-muted)] border-b border-[var(--color-line)]">
                <th className="py-3 px-4 font-bold">کد / تاریخ</th>
                <th className="py-3 px-4 font-bold">مشتری</th>
                <th className="py-3 px-4 font-bold">اقلام</th>
                <th className="py-3 px-4 font-bold">مبلغ</th>
                <th className="py-3 px-4 font-bold">ارسال</th>
                <th className="py-3 px-4 font-bold">فیش</th>
                <th className="py-3 px-4 font-bold">وضعیت</th>
                <th className="py-3 px-3 font-bold w-10" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-line)]">
              {filtered.map((ord) => {
                const open = expandedId === ord.id;
                const itemCount = (ord.items || []).reduce((s, i) => s + i.quantity, 0);
                return (
                  <Fragment key={ord.id}>
                    <tr
                      className={`align-middle transition-colors ${open ? 'bg-[var(--color-berry)]/[0.04]' : 'hover:bg-[var(--color-surface-muted)]/60'}`}
                    >
                      <td className="py-3.5 px-4">
                        <p className="font-mono font-extrabold text-sm">{ord.trackingCode}</p>
                        <p className="text-[10px] text-[var(--color-ink-subtle)] mt-0.5">
                          {formatDateFa(ord.createdAt)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 max-w-[200px]">
                        <p className="font-bold text-sm truncate">{ord.customerName}</p>
                        <p dir="ltr" className="font-mono text-[11px] text-right text-[var(--color-ink-muted)]">
                          {ord.phone}
                        </p>
                        <p className="text-[10px] text-[var(--color-ink-subtle)] mt-0.5 flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 shrink-0" />
                          {ord.city}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums">
                          <Package className="w-3.5 h-3.5 text-[var(--color-ink-muted)]" />
                          {toPersianDigits(itemCount)} قلم
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-extrabold text-sm text-[var(--color-berry)] tabular-nums">
                          {formatToman(ord.total)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="text-xs font-medium inline-flex items-center gap-1">
                          <Truck className="w-3.5 h-3.5 text-[var(--color-ink-muted)]" />
                          {shipLabel(ord.shippingMethod)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        {ord.paymentReceiptUrl ? (
                          <button
                            type="button"
                            onClick={() =>
                              setReceiptPreview({
                                url: ord.paymentReceiptUrl!,
                                code: ord.trackingCode,
                                id: ord.id,
                              })
                            }
                            className="inline-flex items-center gap-1 text-xs font-bold text-[var(--color-berry)] cursor-pointer hover:underline"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            مشاهده
                          </button>
                        ) : (
                          <span className="text-[var(--color-ink-subtle)] text-xs">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusPill status={ord.status} />
                      </td>
                      <td className="py-3.5 px-3">
                        <button
                          type="button"
                          aria-label="جزئیات"
                          onClick={() => setExpandedId(open ? null : ord.id)}
                          className="w-9 h-9 rounded-lg border border-[var(--color-line)] flex items-center justify-center cursor-pointer hover:bg-[var(--color-surface-muted)]"
                        >
                          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      </td>
                    </tr>
                    {open && (
                      <tr className="bg-[var(--color-surface-muted)]/40">
                        <td colSpan={8} className="px-4 py-4">
                          <OrderDetailsBody
                            ord={ord}
                            busy={busyId === ord.id}
                            onUpdate={updateOrder}
                            onNotify={onNotify}
                            onReceipt={(p) => setReceiptPreview(p)}
                          />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2.5 border-t border-[var(--color-line)] text-[11px] text-[var(--color-ink-muted)]">
          نمایش {toPersianDigits(filtered.length)} از {toPersianDigits(orders.length)} سفارش
        </div>
      </div>

      {/* Receipt modal */}
      {receiptPreview && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
          onClick={() => setReceiptPreview(null)}
        >
          <div
            className="bg-[var(--color-surface)] rounded-2xl max-w-lg w-full max-h-[90vh] overflow-auto p-5 space-y-4 shadow-2xl border border-[var(--color-line)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold">فیش {receiptPreview.code}</h3>
              <button
                type="button"
                onClick={() => setReceiptPreview(null)}
                className="w-8 h-8 rounded-lg border border-[var(--color-line)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={receiptPreview.url}
              alt="فیش واریزی"
              className="w-full rounded-xl border border-[var(--color-line)]"
            />
            <div className="flex flex-wrap gap-2 justify-end">
              <button
                type="button"
                className="px-4 py-2 rounded-xl text-xs font-bold border border-[var(--color-line)] cursor-pointer"
                onClick={async () => {
                  try {
                    await updateOrder(receiptPreview.id, { status: 'confirmed' });
                    onNotify(`فیش ${receiptPreview.code} رد شد`);
                    setReceiptPreview(null);
                  } catch (err) {
                    onNotify(err instanceof Error ? err.message : 'خطا');
                  }
                }}
              >
                رد فیش
              </button>
              <button
                type="button"
                className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white cursor-pointer"
                onClick={async () => {
                  try {
                    await updateOrder(receiptPreview.id, { status: 'ready_to_ship' });
                    onNotify(`فیش ${receiptPreview.code} تأیید شد — آماده ارسال`);
                    setReceiptPreview(null);
                  } catch (err) {
                    onNotify(err instanceof Error ? err.message : 'خطا');
                  }
                }}
              >
                تأیید فیش
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function OrderDetailsBody({
  ord,
  busy,
  onUpdate,
  onNotify,
  onReceipt,
}: {
  ord: Order;
  busy: boolean;
  onUpdate: (id: string, patch: Partial<Order> & { status?: OrderStatus; shippingMethod?: string }) => Promise<unknown>;
  onNotify: (msg: string) => void;
  onReceipt: (p: { url: string; code: string; id: string }) => void;
}) {
  return (
    <div className={`grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs ${busy ? 'opacity-60 pointer-events-none' : ''}`}>
      <div className="space-y-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-3">
        <p className="font-bold text-[var(--color-ink)] text-[11px]">آدرس کامل</p>
        <p className="leading-relaxed text-[var(--color-ink-muted)]">
          {ord.city} — {ord.address}
          {ord.postalCode ? ` · کدپستی ${ord.postalCode}` : ''}
        </p>
        {ord.notes && (
          <p className="text-[var(--color-ink-subtle)] border-t border-[var(--color-line)] pt-2">
            یادداشت مشتری: {ord.notes}
          </p>
        )}
        <ul className="space-y-1 border-t border-[var(--color-line)] pt-2">
          {(ord.items || []).map((it, idx) => (
            <li key={idx} className="flex justify-between gap-2">
              <span>
                {it.name}
                {it.variantLabel ? ` (${it.variantLabel})` : ''} × {toPersianDigits(it.quantity)}
              </span>
              <span className="tabular-nums font-semibold">{formatToman(it.unitPrice * it.quantity)}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-3">
        <p className="font-bold text-[11px]">ارسال و مرسوله</p>
        <label className="block space-y-1">
          <span className="text-[10px] text-[var(--color-ink-muted)]">نحوه ارسال</span>
          <select
            value={ord.shippingMethod || ''}
            onChange={async (e) => {
              const v = e.target.value as 'post' | 'tipax' | 'courier' | '';
              if (!v) return;
              try {
                await onUpdate(ord.id, { shippingMethod: v });
                onNotify('نحوه ارسال ذخیره شد');
              } catch (err) {
                onNotify(err instanceof Error ? err.message : 'خطا');
              }
            }}
            className="w-full px-2.5 py-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-muted)] text-xs"
          >
            <option value="">انتخاب…</option>
            <option value="post">پست</option>
            <option value="tipax">تیپاکس</option>
            <option value="courier">پیک</option>
          </select>
        </label>
        <label className="block space-y-1">
          <span className="text-[10px] text-[var(--color-ink-muted)]">کد مرسوله</span>
          <input
            dir="ltr"
            defaultValue={ord.postalTrackingNumber || ''}
            onBlur={async (e) => {
              const val = e.target.value.trim();
              if (val === (ord.postalTrackingNumber || '')) return;
              try {
                await onUpdate(ord.id, { postalTrackingNumber: val });
                onNotify('کد مرسوله ذخیره شد');
              } catch (err) {
                onNotify(err instanceof Error ? err.message : 'خطا');
              }
            }}
            className="w-full px-2.5 py-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-muted)] text-xs font-mono"
            placeholder="کد رهگیری پست/تیپاکس"
          />
        </label>
        {ord.paymentReceiptUrl && (
          <button
            type="button"
            onClick={() =>
              onReceipt({ url: ord.paymentReceiptUrl!, code: ord.trackingCode, id: ord.id })
            }
            className="w-full mt-1 px-3 py-2 rounded-lg border border-[var(--color-berry)]/30 text-[var(--color-berry)] text-xs font-bold cursor-pointer"
          >
            مشاهده فیش واریزی
          </button>
        )}
      </div>

      <div className="space-y-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-3">
        <p className="font-bold text-[11px]">تغییر وضعیت</p>
        <select
          value={ord.status}
          onChange={async (e) => {
            try {
              const next = e.target.value as OrderStatus;
              if ((next === 'ready_to_ship' || next === 'shipped') && !ord.shippingMethod) {
                onNotify('ابتدا نحوه ارسال (پست / تیپاکس / پیک) را مشخص کنید');
                return;
              }
              await onUpdate(ord.id, { status: next });
              const label = ORDER_STATUS_OPTIONS.find((x) => x.id === next)?.label || next;
              onNotify(`${ord.trackingCode}: ${label}`);
              try {
                if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
                  new Notification('باربی باش — سفارش', { body: `${ord.trackingCode}: ${label}` });
                }
              } catch {
                /* ignore */
              }
            } catch (err) {
              onNotify(err instanceof Error ? err.message : 'تغییر وضعیت ناموفق');
            }
          }}
          className="w-full px-2.5 py-2.5 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-muted)] text-xs font-semibold"
        >
          {ORDER_STATUS_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>
        <p className="text-[10px] text-[var(--color-ink-subtle)] leading-relaxed">
          برای «آماده ارسال» و «ارسال شده» حتماً نحوه ارسال ثبت شود.
        </p>
      </div>
    </div>
  );
}

export default AdminOrdersPanel;

/**
 * پنل سفارشات مرحله‌ای (Pipeline)
 * هر سفارش = یک سطر · در هر وضعیت فقط اطلاعات لازم همان مرحله
 *
 * pending/confirmed  → اقلام + چک موجودی برای تأیید سفارش
 * payment_review     → مبلغ + اقلام + تصویر فیش
 * ready_to_ship/shipped → نام، موبایل، آدرس + اقلام برای بسته‌بندی
 */
import { useMemo, useState, useCallback } from 'react';
import {
  Download, Printer, Search, Package, Phone, MapPin, Receipt, Truck, Copy, X, Check, Ban, ChevronLeft, User, AlertTriangle,
} from 'lucide-react';
import { api } from '../api';
import type { Order, OrderStatus } from '../types';
import { formatDateFa, formatToman, toPersianDigits } from '../utils/format';

type Stage = 'confirm_order' | 'review_receipt' | 'pack_ship' | 'done';

function stageOf(status: OrderStatus): Stage {
  if (status === 'pending' || status === 'confirmed') return 'confirm_order';
  if (status === 'payment_review') return 'review_receipt';
  if (status === 'ready_to_ship' || status === 'shipped') return 'pack_ship';
  return 'done';
}

export const ORDER_STATUS_OPTIONS: Array<{ id: OrderStatus; label: string; tone: string }> = [
  { id: 'pending', label: 'در انتظار تایید', tone: 'bg-amber-100 text-amber-900 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800' },
  { id: 'confirmed', label: 'منتظر فیش', tone: 'bg-sky-100 text-sky-900 border-sky-200 dark:bg-sky-950/50 dark:text-sky-200 dark:border-sky-800' },
  { id: 'payment_review', label: 'بررسی فیش', tone: 'bg-violet-100 text-violet-900 border-violet-200 dark:bg-violet-950/50 dark:text-violet-200 dark:border-violet-800' },
  { id: 'ready_to_ship', label: 'آماده ارسال', tone: 'bg-indigo-100 text-indigo-900 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-200 dark:border-indigo-800' },
  { id: 'shipped', label: 'ارسال شده', tone: 'bg-blue-100 text-blue-900 border-blue-200 dark:bg-blue-950/50 dark:text-blue-200 dark:border-blue-800' },
  { id: 'delivered', label: 'تحویل شده', tone: 'bg-emerald-100 text-emerald-900 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800' },
  { id: 'cancelled', label: 'لغو شده', tone: 'bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700' },
];

const PIPELINE_TABS: Array<{ id: string; label: string; statuses: OrderStatus[] | 'all' }> = [
  { id: 'all', label: 'همه', statuses: 'all' },
  { id: 'confirm_order', label: 'تأیید سفارش', statuses: ['pending', 'confirmed'] },
  { id: 'review_receipt', label: 'تأیید فیش', statuses: ['payment_review'] },
  { id: 'pack_ship', label: 'بسته‌بندی / ارسال', statuses: ['ready_to_ship', 'shipped'] },
  { id: 'done', label: 'تحویل / لغو', statuses: ['delivered', 'cancelled'] },
];

function shipLabel(m?: string) {
  if (m === 'tipax') return 'تیپاکس';
  if (m === 'courier') return 'پیک';
  if (m === 'post') return 'پست';
  return '—';
}

function StatusPill({ status }: { status: OrderStatus }) {
  const opt = ORDER_STATUS_OPTIONS.find((x) => x.id === status);
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap ${opt?.tone || ''}`}>
      {opt?.label || status}
    </span>
  );
}

function ItemsBlock({ ord, showStockHint }: { ord: Order; showStockHint?: boolean }) {
  const items = ord.items || [];
  if (!items.length) return <p className="text-xs text-[var(--color-ink-subtle)]">اقلامی ثبت نشده</p>;
  return (
    <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-muted)]/50 overflow-hidden">
      <table className="w-full text-right text-xs">
        <thead>
          <tr className="bg-[var(--color-surface-muted)] text-[10px] text-[var(--color-ink-muted)] border-b border-[var(--color-line)]">
            <th className="py-2 px-2.5 font-semibold">محصول</th>
            <th className="py-2 px-2.5 font-semibold w-16">تعداد</th>
            <th className="py-2 px-2.5 font-semibold w-28">مبلغ جزء</th>
            {showStockHint ? <th className="py-2 px-2.5 font-semibold w-24">موجودی</th> : null}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--color-line)]">
          {items.map((it, idx) => (
            <tr key={idx}>
              <td className="py-2 px-2.5">
                <span className="font-semibold text-[var(--color-ink)]">{it.name}</span>
                {it.variantLabel ? <span className="block text-[10px] text-[var(--color-ink-muted)]">{it.variantLabel}</span> : null}
              </td>
              <td className="py-2 px-2.5 font-extrabold tabular-nums text-[var(--color-berry)]">{toPersianDigits(it.quantity)}</td>
              <td className="py-2 px-2.5 tabular-nums font-medium">{formatToman(it.unitPrice * it.quantity)}</td>
              {showStockHint ? (
                <td className="py-2 px-2.5">
                  <span className="inline-flex items-center gap-1 text-[10px] text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800 rounded-md px-1.5 py-0.5">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    چک انبار
                  </span>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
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
  orders, setOrders, onNotify, downloadAuthedFile, orderStatusFilter, setOrderStatusFilter,
}: AdminOrdersPanelProps) {
  const [query, setQuery] = useState('');
  const [activeRow, setActiveRow] = useState<string | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<{ url: string; code: string; id: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const pipelineTab = useMemo(() => {
    if (orderStatusFilter === 'all') return 'all';
    if (orderStatusFilter === 'pending' || orderStatusFilter === 'confirmed') return 'confirm_order';
    if (orderStatusFilter === 'payment_review') return 'review_receipt';
    if (orderStatusFilter === 'ready_to_ship' || orderStatusFilter === 'shipped') return 'pack_ship';
    if (orderStatusFilter === 'delivered' || orderStatusFilter === 'cancelled') return 'done';
    if (PIPELINE_TABS.some((t) => t.id === orderStatusFilter)) return orderStatusFilter;
    return 'all';
  }, [orderStatusFilter]);

  const setPipelineTab = (id: string) => {
    setOrderStatusFilter(id);
    setActiveRow(null);
  };

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: orders.length };
    for (const tab of PIPELINE_TABS) {
      if (tab.statuses === 'all') continue;
      c[tab.id] = orders.filter((o) => (tab.statuses as OrderStatus[]).includes(o.status)).length;
    }
    return c;
  }, [orders]);

  const revenue = useMemo(
    () => orders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + (o.total || 0), 0),
    [orders]
  );

  const filtered = useMemo(() => {
    const tab = PIPELINE_TABS.find((t) => t.id === pipelineTab) || PIPELINE_TABS[0];
    const q = query.trim().toLowerCase();
    return orders
      .filter((o) => (tab.statuses === 'all' ? true : (tab.statuses as OrderStatus[]).includes(o.status)))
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
  }, [orders, pipelineTab, query]);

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
    if (!list.length) { onNotify('سفارش آماده ارسالی نیست'); return; }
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
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 no-print">
        {[
          { label: 'کل سفارش‌ها', value: toPersianDigits(orders.length) },
          { label: 'نیاز به تأیید سفارش', value: toPersianDigits(counts.confirm_order || 0) },
          { label: 'نیاز به تأیید فیش', value: toPersianDigits(counts.review_receipt || 0) },
          { label: 'فروش ثبت‌شده', value: formatToman(revenue) },
        ].map((k) => (
          <div key={k.label} className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] px-3.5 py-3 shadow-sm">
            <p className="text-[10px] font-medium text-[var(--color-ink-muted)]">{k.label}</p>
            <p className="text-sm sm:text-base font-extrabold tabular-nums mt-0.5 text-[var(--color-ink)]">{k.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 no-print">
        <div className="flex flex-wrap gap-1.5 p-1 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-muted)]/40">
          {PIPELINE_TABS.map((tab) => {
            const active = pipelineTab === tab.id;
            const n = tab.id === 'all' ? orders.length : counts[tab.id] || 0;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPipelineTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-[var(--color-berry)] text-white shadow-md shadow-[var(--color-berry)]/25'
                    : 'text-[var(--color-ink-muted)] hover:bg-[var(--color-surface)]'
                }`}
              >
                {tab.label}
                <span className={`mr-1.5 tabular-nums ${active ? 'opacity-90' : 'opacity-60'}`}>{toPersianDigits(n)}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-ink-muted)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجو: کد، نام، موبایل…"
              className="w-full pr-10 pl-3 py-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] text-sm focus:outline-none focus:border-[var(--color-berry)] focus:ring-2 focus:ring-[var(--color-berry)]/20"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => window.print()} className="px-3 py-2 rounded-xl border border-[var(--color-line)] text-xs font-semibold inline-flex items-center gap-1.5 bg-[var(--color-surface)] cursor-pointer">
              <Printer className="w-3.5 h-3.5" /> چاپ
            </button>
            <button type="button" onClick={() => void downloadAuthedFile('/api/admin/export/orders.csv', 'barbibash-orders.csv')} className="px-3 py-2 rounded-xl border border-[var(--color-line)] text-xs font-semibold inline-flex items-center gap-1.5 bg-[var(--color-surface)] cursor-pointer">
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button type="button" onClick={() => void copyPackingList()} className="px-3 py-2 rounded-xl bg-[var(--color-berry)] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <Copy className="w-3.5 h-3.5" /> لیست بسته‌بندی
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] px-3.5 py-2.5 text-[11px] text-[var(--color-ink-muted)] leading-relaxed no-print">
        {pipelineTab === 'confirm_order' && (
          <span><strong className="text-[var(--color-ink)]">مرحله تأیید سفارش:</strong> جزئیات اقلام را ببینید، موجودی انبار را چک کنید، سپس سفارش را برای واریز تأیید یا لغو کنید.</span>
        )}
        {pipelineTab === 'review_receipt' && (
          <span><strong className="text-[var(--color-ink)]">مرحله تأیید فیش:</strong> مبلغ سفارش، خلاصه اقلام و تصویر فیش را مطابقت دهید؛ سپس تأیید یا رد کنید.</span>
        )}
        {pipelineTab === 'pack_ship' && (
          <span><strong className="text-[var(--color-ink)]">مرحله بسته‌بندی / ارسال:</strong> نام، موبایل و آدرس گیرنده + اقلام را برای بسته‌بندی ببینید؛ نحوه ارسال و کد مرسوله را ثبت کنید.</span>
        )}
        {(pipelineTab === 'all' || pipelineTab === 'done') && (
          <span>روی هر سطر کلیک کنید تا فقط اطلاعات لازم همان مرحله باز شود.</span>
        )}
      </div>

      {filtered.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[var(--color-line)] py-14 text-center">
          <Package className="w-10 h-10 mx-auto text-[var(--color-ink-muted)] opacity-40 mb-3" />
          <p className="text-sm font-semibold">سفارشی در این مرحله نیست</p>
        </div>
      )}

      <div className="space-y-2">
        {filtered.map((ord) => {
          const open = activeRow === ord.id;
          const stage = stageOf(ord.status);
          const qty = (ord.items || []).reduce((s, i) => s + i.quantity, 0);
          return (
            <div
              key={ord.id}
              className={`rounded-2xl border bg-[var(--color-surface)] overflow-hidden transition-shadow ${
                open ? 'border-[var(--color-berry)]/40 shadow-md shadow-[var(--color-berry)]/10' : 'border-[var(--color-line)] shadow-sm hover:border-[var(--color-berry)]/25'
              }`}
            >
              <button
                type="button"
                onClick={() => setActiveRow(open ? null : ord.id)}
                className="w-full text-right px-3.5 py-3 flex flex-wrap items-center gap-x-4 gap-y-2 cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-[140px]">
                  <span className="font-mono font-extrabold text-sm">{ord.trackingCode}</span>
                  <StatusPill status={ord.status} />
                </div>
                <div className="flex items-center gap-1.5 text-sm font-bold min-w-[120px]">
                  <User className="w-3.5 h-3.5 text-[var(--color-ink-muted)] shrink-0" />
                  <span className="truncate max-w-[140px]">{ord.customerName}</span>
                </div>
                <span className="text-xs text-[var(--color-ink-muted)] tabular-nums hidden sm:inline">{formatDateFa(ord.createdAt)}</span>
                <span className="text-xs font-semibold tabular-nums inline-flex items-center gap-1">
                  <Package className="w-3.5 h-3.5 text-[var(--color-ink-muted)]" />
                  {toPersianDigits(qty)} قلم
                </span>
                <span className="text-sm font-extrabold text-[var(--color-berry)] tabular-nums mr-auto">{formatToman(ord.total)}</span>
                <ChevronLeft className={`w-4 h-4 text-[var(--color-ink-muted)] transition-transform ${open ? '-rotate-90' : ''}`} />
              </button>

              {open && (
                <div className={`border-t border-[var(--color-line)] px-3.5 py-4 space-y-4 ${busyId === ord.id ? 'opacity-60 pointer-events-none' : ''}`}>
                  {stage === 'confirm_order' && <StageConfirmOrder ord={ord} onUpdate={updateOrder} onNotify={onNotify} />}
                  {stage === 'review_receipt' && (
                    <StageReviewReceipt ord={ord} onUpdate={updateOrder} onNotify={onNotify} onOpenReceipt={(p) => setReceiptPreview(p)} />
                  )}
                  {stage === 'pack_ship' && <StagePackShip ord={ord} onUpdate={updateOrder} onNotify={onNotify} />}
                  {stage === 'done' && <StageDone ord={ord} />}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-[11px] text-[var(--color-ink-muted)] no-print">
        نمایش {toPersianDigits(filtered.length)} از {toPersianDigits(orders.length)} سفارش
      </p>

      {receiptPreview && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]" onClick={() => setReceiptPreview(null)}>
          <div className="bg-[var(--color-surface)] rounded-2xl max-w-lg w-full max-h-[90vh] overflow-auto p-5 space-y-4 shadow-2xl border border-[var(--color-line)]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold">فیش {receiptPreview.code}</h3>
              <button type="button" onClick={() => setReceiptPreview(null)} className="w-8 h-8 rounded-lg border border-[var(--color-line)] flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <img src={receiptPreview.url} alt="فیش" className="w-full rounded-xl border border-[var(--color-line)]" />
          </div>
        </div>
      )}
    </div>
  );
}

function StageConfirmOrder({
  ord, onUpdate, onNotify,
}: {
  ord: Order;
  onUpdate: (id: string, patch: Partial<Order> & { status?: OrderStatus }) => Promise<unknown>;
  onNotify: (msg: string) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800 px-3 py-2.5 text-[11px] text-amber-950 dark:text-amber-100">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <p>قبل از تأیید، <strong>موجودی هر قلم</strong> را در انبار چک کنید. با تأیید، مشتری برای واریز/ارسال فیش هدایت می‌شود.</p>
      </div>
      <ItemsBlock ord={ord} showStockHint />
      <div className="text-xs text-[var(--color-ink-muted)]">
        جمع جزء: <strong className="text-[var(--color-ink)] tabular-nums">{formatToman(ord.subtotal)}</strong>
        {ord.shippingFee ? <> · ارسال: <strong className="tabular-nums">{formatToman(ord.shippingFee)}</strong></> : null}
        {' · '}نهایی: <strong className="text-[var(--color-berry)] tabular-nums text-sm">{formatToman(ord.total)}</strong>
      </div>
      <div className="flex flex-wrap gap-2 pt-1">
        <button type="button" className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-emerald-700"
          onClick={async () => { try { await onUpdate(ord.id, { status: 'confirmed' }); onNotify(`${ord.trackingCode}: تأیید شد — منتظر فیش`); } catch (e) { onNotify(e instanceof Error ? e.message : 'خطا'); } }}>
          <Check className="w-4 h-4" /> تأیید سفارش (موجودی OK)
        </button>
        {ord.status === 'confirmed' && (
          <button type="button" className="px-4 py-2.5 rounded-xl bg-violet-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            onClick={async () => { try { await onUpdate(ord.id, { status: 'payment_review' }); onNotify(`${ord.trackingCode}: به بررسی فیش منتقل شد`); } catch (e) { onNotify(e instanceof Error ? e.message : 'خطا'); } }}>
            <Receipt className="w-4 h-4" /> فیش دریافت شد → بررسی
          </button>
        )}
        <button type="button" className="px-4 py-2.5 rounded-xl border border-red-200 text-red-700 dark:text-red-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          onClick={async () => { if (!confirm('لغو این سفارش؟')) return; try { await onUpdate(ord.id, { status: 'cancelled' }); onNotify(`${ord.trackingCode}: لغو شد`); } catch (e) { onNotify(e instanceof Error ? e.message : 'خطا'); } }}>
          <Ban className="w-4 h-4" /> لغو سفارش
        </button>
      </div>
    </div>
  );
}

function StageReviewReceipt({
  ord, onUpdate, onNotify, onOpenReceipt,
}: {
  ord: Order;
  onUpdate: (id: string, patch: Partial<Order> & { status?: OrderStatus }) => Promise<unknown>;
  onNotify: (msg: string) => void;
  onOpenReceipt: (p: { url: string; code: string; id: string }) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2 rounded-xl bg-violet-50 dark:bg-violet-950/30 border border-violet-200/80 dark:border-violet-800 px-3 py-2.5 text-[11px] text-violet-950 dark:text-violet-100">
        <Receipt className="w-4 h-4 shrink-0 mt-0.5" />
        <p>مبلغ فیش باید با <strong>مبلغ نهایی سفارش</strong> مطابقت داشته باشد. تصویر فیش را بزرگ ببینید و سپس تأیید یا رد کنید.</p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="space-y-3">
          <div className="rounded-xl border-2 border-[var(--color-berry)]/30 bg-[var(--color-berry)]/5 px-4 py-3 text-center">
            <p className="text-[10px] font-medium text-[var(--color-ink-muted)]">مبلغ قابل تطبیق با فیش</p>
            <p className="text-xl font-black text-[var(--color-berry)] tabular-nums mt-1">{formatToman(ord.total)}</p>
            {ord.discountAmount ? (
              <p className="text-[10px] text-[var(--color-ink-muted)] mt-1">تخفیف: {formatToman(ord.discountAmount)}{ord.couponCode ? ` (${ord.couponCode})` : ''}</p>
            ) : null}
          </div>
          <ItemsBlock ord={ord} />
        </div>
        <div className="space-y-2">
          {ord.paymentReceiptUrl ? (
            <button type="button" onClick={() => onOpenReceipt({ url: ord.paymentReceiptUrl!, code: ord.trackingCode, id: ord.id })}
              className="block w-full rounded-xl border border-[var(--color-line)] overflow-hidden cursor-pointer group">
              <img src={ord.paymentReceiptUrl} alt="فیش واریزی" className="w-full max-h-56 object-contain bg-[var(--color-surface-muted)] group-hover:opacity-95" />
              <span className="block text-center text-[11px] font-bold text-[var(--color-berry)] py-2 border-t border-[var(--color-line)]">بزرگ‌نمایی فیش</span>
            </button>
          ) : (
            <div className="rounded-xl border border-dashed border-[var(--color-line)] py-10 text-center text-xs text-[var(--color-ink-muted)]">تصویر فیش هنوز آپلود نشده</div>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 pt-1">
        <button type="button" className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          onClick={async () => { try { await onUpdate(ord.id, { status: 'ready_to_ship' }); onNotify(`${ord.trackingCode}: فیش تأیید شد — آماده ارسال`); } catch (e) { onNotify(e instanceof Error ? e.message : 'خطا'); } }}>
          <Check className="w-4 h-4" /> تأیید فیش → آماده ارسال
        </button>
        <button type="button" className="px-4 py-2.5 rounded-xl border border-amber-300 text-amber-900 dark:text-amber-200 text-xs font-bold cursor-pointer"
          onClick={async () => { try { await onUpdate(ord.id, { status: 'confirmed' }); onNotify(`${ord.trackingCode}: فیش رد شد — بازگشت به منتظر فیش`); } catch (e) { onNotify(e instanceof Error ? e.message : 'خطا'); } }}>
          رد فیش
        </button>
      </div>
    </div>
  );
}

function StagePackShip({
  ord, onUpdate, onNotify,
}: {
  ord: Order;
  onUpdate: (id: string, patch: Partial<Order> & { status?: OrderStatus; shippingMethod?: string }) => Promise<unknown>;
  onNotify: (msg: string) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-800 px-3 py-2.5 text-[11px] text-indigo-950 dark:text-indigo-100">
        <Truck className="w-4 h-4 shrink-0 mt-0.5" />
        <p>برای بسته‌بندی به <strong>نام، موبایل و آدرس کامل</strong> و <strong>لیست اقلام</strong> نیاز دارید.</p>
      </div>
      <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-muted)]/40 p-3.5 space-y-2">
        <p className="text-[11px] font-bold text-[var(--color-ink)] flex items-center gap-1.5"><User className="w-3.5 h-3.5" /> گیرنده</p>
        <p className="text-sm font-extrabold">{ord.customerName}</p>
        <p className="text-xs font-mono flex items-center gap-1.5" dir="ltr"><Phone className="w-3.5 h-3.5 text-[var(--color-ink-muted)]" />{ord.phone}</p>
        <p className="text-xs leading-relaxed flex items-start gap-1.5 text-[var(--color-ink-muted)]">
          <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{ord.city} — {ord.address}{ord.postalCode ? ` · کدپستی ${ord.postalCode}` : ''}</span>
        </p>
        {ord.notes ? <p className="text-[11px] border-t border-[var(--color-line)] pt-2 text-[var(--color-ink-subtle)]">یادداشت: {ord.notes}</p> : null}
      </div>
      <div>
        <p className="text-[11px] font-bold mb-1.5 flex items-center gap-1.5"><Package className="w-3.5 h-3.5" /> محتویات بسته</p>
        <ItemsBlock ord={ord} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block space-y-1">
          <span className="text-[10px] font-semibold text-[var(--color-ink-muted)]">نحوه ارسال</span>
          <select
            value={ord.shippingMethod || ''}
            onChange={async (e) => {
              const v = e.target.value as 'post' | 'tipax' | 'courier' | '';
              if (!v) return;
              try { await onUpdate(ord.id, { shippingMethod: v }); onNotify('نحوه ارسال ذخیره شد'); }
              catch (err) { onNotify(err instanceof Error ? err.message : 'خطا'); }
            }}
            className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] text-xs font-semibold"
          >
            <option value="">انتخاب کنید…</option>
            <option value="post">پست</option>
            <option value="tipax">تیپاکس</option>
            <option value="courier">پیک</option>
          </select>
        </label>
        <label className="block space-y-1">
          <span className="text-[10px] font-semibold text-[var(--color-ink-muted)]">کد مرسوله</span>
          <input
            dir="ltr"
            defaultValue={ord.postalTrackingNumber || ''}
            onBlur={async (e) => {
              const val = e.target.value.trim();
              if (val === (ord.postalTrackingNumber || '')) return;
              try { await onUpdate(ord.id, { postalTrackingNumber: val }); onNotify('کد مرسوله ذخیره شد'); }
              catch (err) { onNotify(err instanceof Error ? err.message : 'خطا'); }
            }}
            className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] text-xs font-mono"
            placeholder="کد رهگیری"
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-2 pt-1">
        {ord.status === 'ready_to_ship' && (
          <button type="button" className="px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            onClick={async () => {
              if (!ord.shippingMethod) { onNotify('ابتدا نحوه ارسال را مشخص کنید'); return; }
              try { await onUpdate(ord.id, { status: 'shipped' }); onNotify(`${ord.trackingCode}: ارسال شد`); }
              catch (e) { onNotify(e instanceof Error ? e.message : 'خطا'); }
            }}>
            <Truck className="w-4 h-4" /> علامت‌گذاری ارسال‌شده
          </button>
        )}
        {ord.status === 'shipped' && (
          <button type="button" className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            onClick={async () => { try { await onUpdate(ord.id, { status: 'delivered' }); onNotify(`${ord.trackingCode}: تحویل شد`); } catch (e) { onNotify(e instanceof Error ? e.message : 'خطا'); } }}>
            <Check className="w-4 h-4" /> تحویل به مشتری
          </button>
        )}
      </div>
    </div>
  );
}

function StageDone({ ord }: { ord: Order }) {
  return (
    <div className="space-y-2 text-xs text-[var(--color-ink-muted)]">
      <div className="flex flex-wrap gap-3 items-center">
        <StatusPill status={ord.status} />
        <span className="font-mono">{ord.trackingCode}</span>
        <span className="tabular-nums font-bold text-[var(--color-ink)]">{formatToman(ord.total)}</span>
      </div>
      <p>{ord.customerName} · <span dir="ltr">{ord.phone}</span> · {ord.city}</p>
      <ItemsBlock ord={ord} />
    </div>
  );
}

export default AdminOrdersPanel;

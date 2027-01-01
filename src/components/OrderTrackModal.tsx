import { useState } from 'react';
import { PackageSearch, X } from 'lucide-react';
import { api } from '../api';
import type { Order, OrderStatus } from '../types';
import { formatDateFa, formatToman, toPersianDigits } from '../utils/format';

interface OrderTrackModalProps {
  open: boolean;
  onClose: () => void;
}

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'در انتظار تایید و هماهنگی',
  confirmed: 'منتظر پرداخت',
  awaiting_payment: 'منتظر پرداخت',
  payment_review: 'بررسی فیش',
  ready_to_ship: 'بسته‌بندی',
  shipped: 'تحویل پست / ارسال شده',
  delivered: 'تحویل داده شده',
  cancelled: 'لغو شده',
};

const STATUS_STYLE: Record<OrderStatus, string> = {
  pending: 'text-[var(--color-warning)]',
  confirmed: 'text-[var(--color-berry)]',
  awaiting_payment: 'text-[var(--color-berry)]',
  payment_review: 'text-amber-700',
  ready_to_ship: 'text-blue-700',
  shipped: 'text-[var(--color-berry)]',
  delivered: 'text-[var(--color-berry)]',
  cancelled: 'text-[var(--color-danger)]',
};

export function OrderTrackModal({ open, onClose }: OrderTrackModalProps) {
  const [code, setCode] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    trackingCode: string;
    customerName: string;
    city: string;
    status: OrderStatus;
    items: Order['items'];
    subtotal: number;
    shippingFee: number;
    total: number;
    paymentMethod: Order['paymentMethod'];
    createdAt: string;
  } | null>(null);

  if (!open) return null;

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const data = await api.trackOrder(code.trim(), phone.trim() || undefined);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'سفارشی با این مشخصات یافت نشد.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="پیگیری سفارش"
    >
      <div
        className="w-full max-w-lg bg-white rounded-xl border border-[var(--color-line)] shadow-2xl p-6 sm:p-8 space-y-6 animate-panel-rise"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-[var(--color-ink)]">پیگیری وضعیت سفارش</h2>
            <p className="text-xs text-[var(--color-ink-muted)]">
              کد رهگیری سفارش خود را وارد کنید (نمونه آزمایشی: <span className="font-mono">BB-1042</span>)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-[var(--color-surface-muted)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleTrack} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              required
              dir="ltr"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="BB-1042"
              className="px-3.5 py-2.5 text-sm font-mono rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-muted)] focus:bg-white focus:outline-none focus:border-[var(--color-berry)] text-left"
            />
            <input
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="۴ رقم آخر موبایل (اختیاری)"
              className="px-3.5 py-2.5 text-sm font-mono rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-muted)] focus:bg-white focus:outline-none focus:border-[var(--color-berry)] text-left"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-[var(--color-berry)] hover:bg-[var(--color-berry-hover)] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <PackageSearch className="w-4 h-4" />
            <span>{loading ? 'در حال جستجو...' : 'مشاهده وضعیت سفارش'}</span>
          </button>
        </form>

        {error && (
          <p className="p-3 rounded-lg bg-[var(--color-danger)]/10 text-[var(--color-danger)] text-xs">{error}</p>
        )}

        {result && (
          <div className="border-t border-[var(--color-line)] pt-5 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[var(--color-ink-subtle)]">سفارش <span className="font-mono">{result.trackingCode}</span> · {formatDateFa(result.createdAt)}</p>
                <p className="text-sm font-bold text-[var(--color-ink)] mt-1">{result.customerName} · {result.city}</p>
              </div>
              <span className={`text-xs font-semibold ${STATUS_STYLE[result.status]}`}>
                {STATUS_LABELS[result.status]}
              </span>
            </div>

            {(result as { postalTrackingNumber?: string }).postalTrackingNumber && (
              <div className="p-3 rounded-lg bg-[var(--color-berry)]/[0.06] border border-[var(--color-berry)]/20 text-xs flex justify-between items-center">
                <span className="text-[var(--color-ink-muted)]">کد رهگیری مرسوله پستی / تیپاکس:</span>
                <span className="font-mono font-bold text-[var(--color-berry)]">
                  {(result as { postalTrackingNumber?: string }).postalTrackingNumber}
                </span>
              </div>
            )}

            <div className="divide-y divide-[var(--color-line)] bg-[var(--color-surface-muted)] rounded-lg px-4 border border-[var(--color-line)]">
              {result.items.map((item, i) => (
                <div key={i} className="py-3 flex justify-between text-xs text-[var(--color-ink-muted)] gap-3">
                  <span>
                    {item.name} × {toPersianDigits(item.quantity)}
                    {item.variantLabel ? ` (${item.variantLabel})` : ''}
                  </span>
                  <span className="font-semibold tabular-nums shrink-0">{formatToman(item.unitPrice * item.quantity)}</span>
                </div>
              ))}
            </div>

            <div className="flex justify-between text-sm font-bold text-[var(--color-ink)]">
              <span>مبلغ کل سفارش</span>
              <span className="tabular-nums">{formatToman(result.total)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

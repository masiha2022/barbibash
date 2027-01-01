/**
 * کارت سفارش فعال + اقدام فوری در بالای حساب من
 */
import { OrderStepper } from './OrderStepper';
import { getOrderActionMeta, buildOrderWhatsAppText, whatsAppUrl, canCustomerUploadReceipt } from '../shared/orderFlow';
import type { Order, OrderStatus } from '../types';
import { formatToman } from '../utils/format';

export interface ActiveOrderCalloutProps {
  order: Order;
  phone: string;
  supportWhatsApp?: string;
  paymentCardNumber?: string;
  paymentCardHolder?: string;
  onOpenOrders: () => void;
  onReceiptUploaded?: () => void;
}

export function ActiveOrderCallout({
  order,
  phone,
  supportWhatsApp,
  paymentCardNumber,
  paymentCardHolder,
  onOpenOrders,
  onReceiptUploaded,
}: ActiveOrderCalloutProps) {
  const meta = getOrderActionMeta(order);
  const canUpload = canCustomerUploadReceipt(order);

  return (
    <div className="rounded-xl border-2 border-[var(--color-berry)]/50 bg-white dark:bg-[var(--color-surface)] p-4 space-y-3 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold text-[var(--color-berry)]">سفارش فعال</p>
          <p className="font-mono font-bold text-sm">{order.trackingCode}</p>
        </div>
        <p className="text-xs font-bold tabular-nums">{formatToman(order.total)}</p>
      </div>

      <OrderStepper status={order.status as OrderStatus} order={order} />

      <div
        className={[
          'rounded-lg p-3 text-xs space-y-2',
          meta.actionOwner === 'customer'
            ? 'bg-[var(--color-berry)]/10 border border-[var(--color-berry)]/30'
            : 'bg-[var(--color-surface-muted)] border border-[var(--color-line)]',
        ].join(' ')}
      >
        <p className="font-bold text-[var(--color-ink)]">{meta.actionLabel}</p>
        <p className="text-[var(--color-ink-muted)] leading-relaxed">{meta.customerHint}</p>

        {canUpload && paymentCardNumber && (
          <div className="rounded-md bg-white dark:bg-[var(--color-surface)] border border-[var(--color-line)] p-2" dir="ltr">
            <p className="font-mono font-bold text-center text-sm">{paymentCardNumber}</p>
            {paymentCardHolder && (
              <p className="text-center text-[10px] text-[var(--color-ink-muted)]">{paymentCardHolder}</p>
            )}
          </div>
        )}

        {canUpload && (
          <label className="block">
            <span className="text-[11px] font-semibold">آپلود فیش از اینجا</span>
            <input
              type="file"
              accept="image/*"
              className="mt-1 block w-full text-[11px]"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  const reader = new FileReader();
                  const dataUrl = await new Promise<string>((resolve, reject) => {
                    reader.onload = () => resolve(String(reader.result || ''));
                    reader.onerror = () => reject(new Error('file'));
                    reader.readAsDataURL(file);
                  });
                  const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}/receipt`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ phone, receiptDataUrl: dataUrl, slot: 0 }),
                  });
                  const data = await res.json();
                  if (!res.ok || data.error) throw new Error(data.error || 'خطا');
                  onReceiptUploaded?.();
                } catch {
                  /* parent toast optional */
                }
                e.target.value = '';
              }}
            />
          </label>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={onOpenOrders}
            className="px-3 py-1.5 rounded-lg bg-[var(--color-berry)] text-white text-[11px] font-bold cursor-pointer"
          >
            جزئیات سفارش
          </button>
          {supportWhatsApp && (
            <a
              href={whatsAppUrl(
                supportWhatsApp,
                buildOrderWhatsAppText(order, 'customer')
              )}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 rounded-lg border border-emerald-500 text-emerald-700 text-[11px] font-bold"
            >
              پیگیری سریع در واتساپ
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

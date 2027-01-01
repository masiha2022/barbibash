/**
 * کارت سفارش جاری / نیازمند اقدام — اولویت اول داشبورد حساب من
 * تایم‌لاین افقی + باکس تأکید اقدام + CTA بزرگ و درخشان
 */
import { Upload, MessageCircle, ExternalLink, AlertCircle, Package } from 'lucide-react';
import { OrderStepper } from './OrderStepper';
import {
  getOrderActionMeta,
  buildOrderWhatsAppText,
  whatsAppUrl,
  canCustomerUploadReceipt,
} from '../shared/orderFlow';
import type { Order, OrderStatus } from '../types';
import { formatToman, toPersianDigits } from '../utils/format';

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
  const needsCustomerAction = meta.actionOwner === 'customer';
  const itemsPreview =
    (order.items || [])
      .slice(0, 2)
      .map((i) => `${i.name}${i.quantity > 1 ? ` ×${toPersianDigits(i.quantity)}` : ''}`)
      .join(' · ') || '—';

  return (
    <section
      className={[
        'rounded-2xl overflow-hidden border-2 shadow-[var(--bb-shadow-card)]',
        needsCustomerAction
          ? 'border-[var(--color-berry)] bg-white dark:bg-[var(--color-surface)]'
          : 'border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)]',
      ].join(' ')}
      aria-label="سفارش جاری"
    >
      {/* هدر کارت */}
      <div
        className={[
          'px-4 py-3 flex items-center justify-between gap-3',
          needsCustomerAction
            ? 'bg-gradient-to-l from-[var(--color-berry)] to-[var(--color-berry-hover)] text-white'
            : 'bg-[var(--color-surface-muted)] border-b border-[var(--color-line)]',
        ].join(' ')}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={[
              'w-9 h-9 rounded-xl flex items-center justify-center shrink-0',
              needsCustomerAction ? 'bg-white/20' : 'bg-[var(--color-berry)]/10',
            ].join(' ')}
          >
            <Package
              className={`w-4.5 h-4.5 ${needsCustomerAction ? 'text-white' : 'text-[var(--color-berry)]'}`}
            />
          </div>
          <div className="min-w-0">
            <p
              className={[
                'text-[10px] font-bold tracking-wide',
                needsCustomerAction ? 'text-white/90' : 'text-[var(--color-berry)]',
              ].join(' ')}
            >
              {needsCustomerAction ? 'نیازمند اقدام شما' : 'سفارش جاری'}
            </p>
            <p
              className={[
                'font-mono font-bold text-sm truncate',
                needsCustomerAction ? 'text-white' : 'text-[var(--color-ink)]',
              ].join(' ')}
            >
              {order.trackingCode}
            </p>
          </div>
        </div>
        <p
          className={[
            'text-sm font-bold tabular-nums shrink-0',
            needsCustomerAction ? 'text-white' : 'text-[var(--color-ink)]',
          ].join(' ')}
        >
          {formatToman(order.total)}
        </p>
      </div>

      <div className="p-4 space-y-3.5">
        {/* خلاصه اقلام */}
        <p className="text-[11px] text-[var(--color-ink-muted)] leading-relaxed line-clamp-2">
          {itemsPreview}
          {(order.items?.length || 0) > 2 && (
            <span className="text-[var(--color-ink-subtle)]">
              {' '}
              و {toPersianDigits((order.items?.length || 0) - 2)} مورد دیگر
            </span>
          )}
        </p>

        {/* تایم‌لاین افقی تک‌خطی */}
        <OrderStepper status={order.status as OrderStatus} order={order} />

        {/* باکس تأکید اقدام (Action Callout) */}
        <div
          className={[
            'rounded-xl p-3.5 space-y-3',
            needsCustomerAction
              ? 'bg-[var(--color-berry)]/8 border-2 border-[var(--color-berry)]/35 ring-1 ring-[var(--color-berry)]/10'
              : 'bg-[var(--color-surface-muted)] border border-[var(--color-line)]',
          ].join(' ')}
        >
          <div className="flex items-start gap-2">
            {needsCustomerAction && (
              <AlertCircle className="w-4.5 h-4.5 text-[var(--color-berry)] shrink-0 mt-0.5" />
            )}
            <div className="min-w-0 space-y-1">
              <p className="font-bold text-sm text-[var(--color-ink)] leading-snug">{meta.actionLabel}</p>
              <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed">{meta.customerHint}</p>
            </div>
          </div>

          {/* شماره کارت برای واریز */}
          {canUpload && paymentCardNumber && (
            <div className="rounded-lg bg-white dark:bg-[var(--color-surface)] border border-[var(--color-line)] p-3 text-center space-y-0.5">
              <p className="text-[10px] text-[var(--color-ink-muted)]">شماره کارت برای واریز</p>
              <p className="font-mono font-bold text-base tracking-wider text-[var(--color-ink)]" dir="ltr">
                {paymentCardNumber}
              </p>
              {paymentCardHolder && (
                <p className="text-[11px] text-[var(--color-ink-muted)]">{paymentCardHolder}</p>
              )}
            </div>
          )}

          {/* CTA اصلی بزرگ و درخشان */}
          {canUpload && (
            <label className="block cursor-pointer group">
              <span className="sr-only">آپلود تصویر فیش واریزی</span>
              <div className="w-full min-h-[52px] rounded-xl bg-[var(--color-berry)] text-white text-sm font-bold inline-flex items-center justify-center gap-2.5 shadow-[var(--bb-shadow-cta)] group-hover:bg-[var(--color-berry-hover)] group-active:scale-[0.98] transition-all">
                <Upload className="w-5 h-5" />
                آپلود تصویر فیش واریزی
              </div>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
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
                    /* optional toast */
                  }
                  e.target.value = '';
                }}
              />
            </label>
          )}

          {/* دکمه‌های ثانویه */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onOpenOrders}
              className="flex-1 min-h-[44px] px-3 rounded-xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] text-[var(--color-ink)] text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[var(--color-surface-muted)] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              جزئیات سفارش
            </button>
            {supportWhatsApp && (
              <a
                href={whatsAppUrl(supportWhatsApp, buildOrderWhatsAppText(order, 'customer'))}
                target="_blank"
                rel="noreferrer"
                className="flex-1 min-h-[44px] px-3 rounded-xl border border-emerald-500/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-emerald-100 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                پیگیری واتساپ
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default ActiveOrderCallout;

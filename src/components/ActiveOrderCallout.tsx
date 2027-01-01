/**
 * کارت سفارش جاری / نیازمند اقدام
 * آپلود فیش: پیش‌نمایش، فشرده‌سازی، spinner، خطا + تلاش مجدد
 */
import { useRef, useState } from 'react';
import { Upload, MessageCircle, ExternalLink, AlertCircle, Package, Loader2, RotateCcw, CheckCircle2 } from 'lucide-react';
import { OrderStepper } from './OrderStepper';
import {
  getOrderActionMeta,
  buildOrderWhatsAppText,
  whatsAppUrl,
  canCustomerUploadReceipt,
} from '../shared/orderFlow';
import type { Order, OrderStatus } from '../types';
import { formatToman, toPersianDigits } from '../utils/format';
import {
  RECEIPT_ACCEPT,
  compressReceiptToDataUrl,
  isAllowedReceiptFile,
  uploadOrderReceipt,
} from '../utils/receiptImage';

export interface ActiveOrderCalloutProps {
  order: Order;
  phone: string;
  supportWhatsApp?: string;
  paymentCardNumber?: string;
  paymentCardHolder?: string;
  onOpenOrders: () => void;
  onReceiptUploaded?: (order?: Order) => void;
  /** بستن باکس بعد از آپلود موفق فیش */
  onDismiss?: () => void;
}

export function ActiveOrderCallout({
  order,
  phone,
  supportWhatsApp,
  paymentCardNumber,
  paymentCardHolder,
  onOpenOrders,
  onReceiptUploaded,
  onDismiss,
}: ActiveOrderCalloutProps) {
  const meta = getOrderActionMeta(order);
  const canUpload = canCustomerUploadReceipt(order);
  const needsCustomerAction = meta.actionOwner === 'customer';
  const fileRef = useRef<HTMLInputElement>(null);

  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);


  const existingReceipts = (() => {
    const urls = (order as { paymentReceiptUrls?: string[]; paymentReceiptUrl?: string }).paymentReceiptUrls;
    if (Array.isArray(urls) && urls.length) return urls.filter(Boolean).slice(0, 3);
    const one = (order as { paymentReceiptUrl?: string }).paymentReceiptUrl;
    return one ? [one] : [];
  })();
  const isPaymentReview = order.status === 'payment_review';

  const itemsPreview =
    (order.items || [])
      .slice(0, 2)
      .map((i) => `${i.name}${i.quantity > 1 ? ` ×${toPersianDigits(i.quantity)}` : ''}`)
      .join(' · ') || '—';

  const resetFileInput = () => {
    if (fileRef.current) fileRef.current.value = '';
  };

  const processFile = async (file: File | null) => {
    if (!file || uploading) return;
    setError('');
    setDone(false);
    const check = isAllowedReceiptFile(file);
    if (!check.ok) {
      setError(check.error);
      resetFileInput();
      return;
    }
    setPendingFile(file);
    try {
      const localUrl = URL.createObjectURL(file);
      setPreview(localUrl);
    } catch {
      setPreview(null);
    }

    setUploading(true);
    setProgress(8);
    try {
      const dataUrl = await compressReceiptToDataUrl(file, (p) => setProgress(Math.min(70, p)));
      setProgress(75);
      const result = await uploadOrderReceipt({
        orderId: order.id,
        phone,
        dataUrl,
        slot: 0,
      });
      if (!result.success) {
        setError(result.error);
        setUploading(false);
        setProgress(0);
        resetFileInput();
        return;
      }
      setProgress(100);
      setDone(true);
      setUploading(false);
      onReceiptUploaded?.(result.order as Order);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'آپلود ناموفق بود');
      setUploading(false);
      setProgress(0);
      resetFileInput();
    }
  };

  const retry = () => {
    if (pendingFile) void processFile(pendingFile);
    else fileRef.current?.click();
  };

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
            <Package className={`w-4 h-4 ${needsCustomerAction ? 'text-white' : 'text-[var(--color-berry)]'}`} />
          </div>
          <div className="min-w-0">
            <p className={`text-[10px] font-bold ${needsCustomerAction ? 'text-white/90' : 'text-[var(--color-berry)]'}`}>
              {needsCustomerAction ? 'نیازمند اقدام شما' : 'سفارش جاری'}
            </p>
            <p className={`font-mono font-bold text-sm truncate ${needsCustomerAction ? 'text-white' : 'text-[var(--color-ink)]'}`}>
              {order.trackingCode}
            </p>
          </div>
        </div>
        <p className={`text-sm font-bold tabular-nums shrink-0 ${needsCustomerAction ? 'text-white' : 'text-[var(--color-ink)]'}`}>
          {formatToman(order.total)}
        </p>
      </div>

      <div className="p-4 space-y-3.5">
        <p className="text-[11px] text-[var(--color-ink-muted)] leading-relaxed line-clamp-2">{itemsPreview}</p>
        <OrderStepper status={order.status as OrderStatus} order={order} />

        <div
          className={[
            'rounded-xl p-3.5 space-y-3',
            needsCustomerAction
              ? 'bg-[var(--color-berry)]/8 border-2 border-[var(--color-berry)]/35'
              : 'bg-[var(--color-surface-muted)] border border-[var(--color-line)]',
          ].join(' ')}
        >
          <div className="flex items-start gap-2">
            {needsCustomerAction && <AlertCircle className="w-4 h-4 text-[var(--color-berry)] shrink-0 mt-0.5" />}
            <div className="min-w-0 space-y-1">
              <p className="font-bold text-sm text-[var(--color-ink)]">{meta.actionLabel}</p>
              <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed">{meta.customerHint}</p>
            </div>
          </div>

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

          {isPaymentReview && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 dark:bg-emerald-950/30 dark:border-emerald-800 p-3.5 space-y-3">
              <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-200 leading-relaxed text-center">
                فیش واریزی شما ثبت شده و در حال بررسی توسط پشتیبانی است.
              </p>
              {existingReceipts.length > 0 && (
                <div className="flex flex-wrap justify-center gap-2">
                  {existingReceipts.map((url, i) => (
                    <a
                      key={i}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="w-16 h-16 rounded-lg border border-[var(--color-line)] overflow-hidden bg-white"
                      title="مشاهده فیش"
                    >
                      <img src={url} alt={`فیش ${i + 1}`} className="w-full h-full object-cover" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}

          {canUpload && (
            <div className="space-y-2">
              {preview && (
                <div className="relative w-full max-w-[200px] mx-auto rounded-xl overflow-hidden border border-[var(--color-line)] aspect-[3/4] bg-[var(--color-surface-muted)]">
                  <img src={preview} alt="پیش‌نمایش فیش" className="w-full h-full object-cover" />
                  {done && (
                    <div className="absolute inset-0 bg-emerald-600/70 flex items-center justify-center">
                      <CheckCircle2 className="w-10 h-10 text-white" />
                    </div>
                  )}
                </div>
              )}

              {uploading && (
                <div className="flex items-center gap-2 text-xs text-[var(--color-ink)]">
                  <Loader2 className="w-4 h-4 animate-spin text-[var(--color-berry)]" />
                  <span>در حال آپلود… {toPersianDigits(progress)}٪</span>
                  <div className="flex-1 h-1.5 rounded-full bg-[var(--color-line)] overflow-hidden">
                    <div className="h-full bg-[var(--color-berry)] transition-all" style={{ width: `${progress}%` }} />
                  </div>
                </div>
              )}

              {error && (
                <div className="rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 px-3 py-2 space-y-2">
                  <p className="text-xs text-red-700 dark:text-red-300 leading-relaxed">{error}</p>
                  <button
                    type="button"
                    onClick={retry}
                    disabled={uploading}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg border border-red-300 text-red-700 text-[11px] font-bold"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    تلاش مجدد
                  </button>
                </div>
              )}

              {!done && (
                <label className={['block', uploading ? 'pointer-events-none opacity-70' : 'cursor-pointer group'].join(' ')}>
                  <span className="sr-only">آپلود تصویر فیش واریزی</span>
                  <div className="w-full min-h-[52px] rounded-xl bg-[var(--color-berry)] text-white text-sm font-bold inline-flex items-center justify-center gap-2.5 shadow-[var(--bb-shadow-cta)] group-hover:bg-[var(--color-berry-hover)] group-active:scale-[0.98] transition-all">
                    {uploading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        در حال ارسال فیش…
                      </>
                    ) : (
                      <>
                        <Upload className="w-5 h-5" />
                        آپلود تصویر فیش واریزی
                      </>
                    )}
                  </div>
                  <input
                    ref={fileRef}
                    type="file"
                    accept={RECEIPT_ACCEPT}
                    className="sr-only"
                    disabled={uploading}
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      void processFile(f);
                      resetFileInput();
                    }}
                  />
                </label>
              )}

              {done && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-800 p-3.5 space-y-3 text-center">
                  <div className="flex items-center justify-center gap-2 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden />
                    <p className="text-xs font-bold leading-relaxed">
                      تصویر فیش واریزی با موفقیت ثبت شد و در صف بررسی ادمین قرار گرفت
                    </p>
                  </div>
                  <p className="text-[11px] text-emerald-800/80 dark:text-emerald-200/80">
                    وضعیت سفارش: در حال بررسی فیش
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onDismiss?.();
                      onOpenOrders();
                    }}
                    className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
                  >
                    تأیید و بستن
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onOpenOrders}
              className="flex-1 min-h-[44px] px-3 rounded-xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] text-[var(--color-ink)] text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              جزئیات سفارش
            </button>
            {supportWhatsApp && (
              <a
                href={whatsAppUrl(supportWhatsApp, buildOrderWhatsAppText(order, 'customer'))}
                target="_blank"
                rel="noreferrer"
                className="flex-1 min-h-[44px] px-3 rounded-xl border border-emerald-500/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 text-xs font-bold inline-flex items-center justify-center gap-1.5"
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

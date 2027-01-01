import { useEffect, useMemo, useState } from 'react';
import { Check, Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { api } from '../api';
import type { CartItem, Order, Product, StoreSettings } from '../types';
import { formatToman, toPersianDigits } from '../utils/format';
import { getShippingOptions, validateShippingMethod } from '../utils/shippingRules';
import { StudioVessel } from './StudioVessel';
import { FreeShippingProgress } from './FreeShippingProgress';
import { getActiveClubDiscountPercent, getSession, loadPostalProfileFallback, upsertPostalFromCheckout } from '../utils/referral';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  products: Product[];
  settings: StoreSettings;
  onUpdateQty: (productId: string, variantId: string | undefined, nextQty: number) => void;
  onRemoveItem: (productId: string, variantId: string | undefined) => void;
  onClearCart: () => void;
  onOrderCreated?: (order: Order) => void;
}

export function CartDrawer({
  open,
  onClose,
  items,
  products,
  settings,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOrderCreated,
}: CartDrawerProps) {
  const [step, setStep] = useState<'bag' | 'details' | 'done'>('bag');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [notes, setNotes] = useState('');
  const [shippingMethod, setShippingMethod] = useState<'post' | 'tipax' | 'courier'>('post');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; percent: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [orderResult, setOrderResult] = useState<{
    trackingCode: string;
    id: string;
    status?: string;
    total?: number;
    fastTrack?: boolean;
    paymentCardNumber?: string;
    paymentCardHolder?: string;
    paymentBankName?: string;
  } | null>(null);
  const [receiptUploading, setReceiptUploading] = useState(false);
  const [receiptMsg, setReceiptMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    const s = getSession();
    const fb = loadPostalProfileFallback();
    setCustomerName((n) => n || s?.name || fb?.name || '');
    setPhone((p) => p || s?.phone || fb?.phone || '');
    setCity((x) => x || s?.city || fb?.city || '');
    setAddress((x) => x || s?.address || fb?.address || '');
    setPostalCode((x) => x || s?.postalCode || fb?.postalCode || '');
  }, [open]);


  // اگر روش انتخابی با تنظیمات/شهر سازگار نیست → پست
  useEffect(() => {
    const check = validateShippingMethod(shippingMethod, city, settings);
    if (!check.ok && shippingMethod !== 'post') {
      setShippingMethod('post');
    }
  }, [city, shippingMethod, settings]);

  const resolvedItems = useMemo(
    () =>
      items
        .map((item) => {
          const product = products.find((p) => p.id === item.productId);
          if (!product) return null;
          const variant = product.variants?.find((v) => v.id === item.variantId);
          const unitPrice = variant ? variant.price : product.price;
          return {
            ...item,
            product,
            variantLabel: variant?.label || item.variantLabel,
            unitPrice,
            lineTotal: unitPrice * item.quantity,
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [items, products]
  );

  const clubSession = getSession();
  const clubPercent = getActiveClubDiscountPercent();
  const globalPercent = Math.max(0, Number(settings.globalDiscount) || 0);
  const subtotal = resolvedItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const roundToman = (n: number) => Math.round(n / 1000) * 1000;
  const couponPercent = appliedCoupon?.percent || 0;
  const globalAmount = globalPercent ? roundToman((subtotal * globalPercent) / 100) : 0;
  const couponAmount = couponPercent ? roundToman((subtotal * couponPercent) / 100) : 0;
  const clubAmount = clubPercent ? roundToman((subtotal * clubPercent) / 100) : 0;
  const discountAmount = globalAmount + couponAmount + clubAmount;
  const afterDiscount = Math.max(0, subtotal - discountAmount);
  const freeThreshold = settings.freeShippingThreshold;
  const shippingFee =
    afterDiscount === 0 ? 0 : afterDiscount >= freeThreshold ? 0 : settings.shippingFee;
  const total = afterDiscount + shippingFee;

  if (!open) return null;

  const handleApplyCoupon = async () => {
    setCouponMsg(null);
    try {
      const res = await api.validateCoupon(couponInput);
      setAppliedCoupon(res);
      setCouponMsg(`کد ${res.code} (${toPersianDigits(res.percent)}٪) اعمال شد.`);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponMsg(err instanceof Error ? err.message : 'کد تخفیف معتبر نیست.');
    }
  };

  const handleClose = () => {
    setStep('bag');
    setSubmitError(null);
    if (step === 'done') {
      onClearCart();
      setOrderResult(null);
    }
    onClose();
  };

  const submitOrder = async () => {
    setSubmitError(null);
    if (customerName.trim().length < 2 || phone.replace(/\D/g, '').length < 10) {
      setSubmitError('نام و موبایل معتبر الزامی است');
      return;
    }
    if (!city.trim() || address.trim().length < 5) {
      setSubmitError('شهر و آدرس پستی را کامل وارد کنید');
      return;
    }
    const shipCheck = validateShippingMethod(shippingMethod, city, settings);
    if (!shipCheck.ok) {
      setSubmitError(shipCheck.error || 'روش ارسال نامعتبر است');
      return;
    }
    setSubmitting(true);
    try {
      const order = await api.createOrder({
        customerName: customerName.trim(),
        phone: phone.trim(),
        city: city.trim(),
        address: address.trim(),
        postalCode: postalCode.trim() || undefined,
        notes: notes.trim() || undefined,
        shippingMethod,
        shippingNote:
          shippingMethod === 'courier' ? 'هزینه پیک در مقصد به پیک پرداخت شود' : undefined,
        couponCode: appliedCoupon?.code,
        paymentMethod: 'card',
        referralSource: clubSession?.referralCode,
        items: resolvedItems.map((i) => ({
          productId: i.productId,
          variantId: i.variantId,
          quantity: i.quantity,
        })),
      });
      upsertPostalFromCheckout({
        name: customerName.trim(),
        phone: phone.trim(),
        city: city.trim(),
        address: address.trim(),
        postalCode: postalCode.trim() || undefined,
      });
      const ext = order as Order & {
        fastTrack?: boolean;
        paymentCardNumber?: string;
        paymentCardHolder?: string;
        paymentBankName?: string;
      };
      setOrderResult({
        trackingCode: order.trackingCode,
        id: order.id,
        status: order.status,
        total: order.total,
        fastTrack:
          Boolean(ext.fastTrack) ||
          order.status === 'confirmed' ||
          order.status === 'awaiting_payment',
        paymentCardNumber: ext.paymentCardNumber || settings.paymentCardNumber,
        paymentCardHolder: ext.paymentCardHolder || settings.paymentCardHolder,
        paymentBankName: ext.paymentBankName || settings.paymentBankName,
      });
      onOrderCreated?.(order);
      setStep('done');
      api.trackEvent('cart', 'order-request');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'ثبت درخواست ناموفق بود');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex justify-end" dir="rtl">
      <button type="button" className="absolute inset-0 bg-black/40" aria-label="بستن" onClick={handleClose} />
      <div className="relative w-full max-w-md h-full bg-white dark:bg-[var(--color-surface)] shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--color-line)]">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[var(--color-berry)]" />
            <h2 className="text-sm font-bold">
              {step === 'bag' && 'سبد خرید'}
              {step === 'details' && 'تأیید مشخصات و ثبت درخواست'}
              {step === 'done' && 'درخواست ثبت شد'}
            </h2>
          </div>
          <button type="button" onClick={handleClose} className="p-2 rounded-full hover:bg-[var(--color-surface-muted)]" aria-label="بستن">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {step === 'bag' && (
            <>
              {resolvedItems.length === 0 ? (
                <p className="text-sm text-[var(--color-ink-muted)] text-center py-12">سبد خرید خالی است</p>
              ) : (
                <ul className="space-y-3">
                  {resolvedItems.map((item) => (
                    <li key={`${item.productId}-${item.variantId || ''}`} className="flex gap-3 border border-[var(--color-line)] rounded-xl p-3">
                      <div className="w-14 h-14 rounded-lg overflow-hidden bg-[var(--color-surface-muted)] shrink-0">
                        <StudioVessel
                          theme={item.product.vesselTheme || 'emerald-bottle'}
                          imageUrl={item.product.imageUrl || item.product.gallery?.[0]}
                          alt={item.product.name}
                          sku={item.product.sku}
                          className="w-full h-full"
                          loading="lazy"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold truncate">{item.product.name}</p>
                        {item.variantLabel && <p className="text-[10px] text-[var(--color-ink-muted)]">{item.variantLabel}</p>}
                        <p className="text-xs text-[var(--color-berry)] mt-1">{formatToman(item.lineTotal)}</p>
                        <div className="flex items-center gap-2 mt-2">
                          <button type="button" className="w-7 h-7 rounded-lg border border-[var(--color-line)] inline-flex items-center justify-center" onClick={() => onUpdateQty(item.productId, item.variantId, Math.max(0, item.quantity - 1))}>
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-xs tabular-nums w-6 text-center">{toPersianDigits(item.quantity)}</span>
                          <button type="button" className="w-7 h-7 rounded-lg border border-[var(--color-line)] inline-flex items-center justify-center" onClick={() => onUpdateQty(item.productId, item.variantId, item.quantity + 1)}>
                            <Plus className="w-3 h-3" />
                          </button>
                          <button type="button" className="mr-auto text-red-500 p-1" onClick={() => onRemoveItem(item.productId, item.variantId)}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {resolvedItems.length > 0 && (
                <div className="space-y-2 border-t border-[var(--color-line)] pt-3">
                  <FreeShippingProgress
                    currentTotal={afterDiscount}
                    threshold={freeThreshold}
                    formatToman={formatToman}
                  />
                  <div className="flex gap-2">
                    <input value={couponInput} onChange={(e) => setCouponInput(e.target.value)} placeholder="کد تخفیف" className="flex-1 h-10 px-3 rounded-lg border border-[var(--color-line)] text-xs" />
                    <button type="button" onClick={() => void handleApplyCoupon()} className="px-3 rounded-lg border border-[var(--color-line)] text-xs font-semibold inline-flex items-center gap-1">
                      <Tag className="w-3.5 h-3.5" /> اعمال
                    </button>
                  </div>
                  {couponMsg && <p className="text-[11px] text-[var(--color-berry)]">{couponMsg}</p>}
                  <div className="text-xs space-y-1">
                    <div className="flex justify-between"><span>جمع</span><span>{formatToman(subtotal)}</span></div>
                    {globalPercent > 0 && globalAmount > 0 && (
                      <div className="flex justify-between text-emerald-700"><span>تخفیف سراسری ({toPersianDigits(globalPercent)}٪)</span><span>− {formatToman(globalAmount)}</span></div>
                    )}
                    {clubPercent > 0 && (
                      <div className="flex justify-between text-[var(--color-berry)]"><span>تخفیف باشگاه ({toPersianDigits(clubPercent)}٪)</span><span>− {formatToman(clubAmount)}</span></div>
                    )}
                    {couponAmount > 0 && (
                      <div className="flex justify-between"><span>کوپن</span><span>− {formatToman(couponAmount)}</span></div>
                    )}
                    <div className="flex justify-between"><span>ارسال</span><span>{shippingFee === 0 ? 'رایگان' : formatToman(shippingFee)}</span></div>
                    <div className="flex justify-between font-bold text-sm pt-1"><span>قابل پرداخت</span><span>{formatToman(total)}</span></div>
                  </div>
                </div>
              )}
            </>
          )}

          {step === 'details' && (
            <div className="space-y-3">
              <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed">
                مشخصات پستی را بررسی و در صورت نیاز ویرایش کنید. با تأیید، درخواست شما با وضعیت «در انتظار تأیید» ثبت می‌شود.
              </p>
              <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="نام گیرنده *" className="w-full h-11 px-3 rounded-xl border border-[var(--color-line)] text-sm" />
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="موبایل *" inputMode="tel" className="w-full h-11 px-3 rounded-xl border border-[var(--color-line)] text-sm" />
              <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="شهر *" className="w-full h-11 px-3 rounded-xl border border-[var(--color-line)] text-sm" />
              <textarea value={address} onChange={(e) => setAddress(e.target.value)} placeholder="آدرس کامل *" rows={3} className="w-full px-3 py-2 rounded-xl border border-[var(--color-line)] text-sm" />
              <input value={postalCode} onChange={(e) => setPostalCode(e.target.value)} placeholder="کد پستی" className="w-full h-11 px-3 rounded-xl border border-[var(--color-line)] text-sm" />
              <div className="space-y-2">
                <p className="text-xs font-semibold">نحوه ارسال</p>
                {getShippingOptions(city, settings).map((m) => {
                  const enabled = m.enabled;
                  return (
                    <label
                      key={m.id}
                      className={`flex items-start gap-2 text-xs ${enabled ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'}`}
                    >
                      <input
                        type="radio"
                        name="ship"
                        className="mt-0.5"
                        checked={shippingMethod === m.id}
                        disabled={!enabled}
                        onChange={() => {
                          if (enabled) setShippingMethod(m.id);
                        }}
                      />
                      <span>
                        <span className="font-medium">{m.label}</span>
                        {!enabled && m.hint ? (
                          <span className="block text-[10px] text-[var(--color-ink-muted)] mt-0.5">{m.hint}</span>
                        ) : null}
                      </span>
                    </label>
                  );
                })}
                
              </div>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="توضیحات (اختیاری)" rows={2} className="w-full px-3 py-2 rounded-xl border border-[var(--color-line)] text-sm" />
              <div className="rounded-xl bg-[var(--color-surface-muted)] p-3 text-xs space-y-1">
                <p className="font-semibold">{toPersianDigits(resolvedItems.length)} قلم · {formatToman(total)}</p>
                {clubPercent > 0 && <p className="text-[var(--color-berry)]">تخفیف باشگاه: {toPersianDigits(clubPercent)}٪</p>}
              </div>
              {submitError && <p className="text-xs text-red-600">{submitError}</p>}
            </div>
          )}

          {step === 'done' && orderResult && (
            <div className="space-y-3 py-4 px-1">
              <div className="text-center space-y-2">
                <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 inline-flex items-center justify-center mx-auto">
                  <Check className="w-7 h-7" />
                </div>
                <h3 className="text-base font-bold">
                  {orderResult.fastTrack ? 'سفارش ثبت شد — منتظر پرداخت' : 'درخواست شما ثبت شد'}
                </h3>
                <p className="font-mono text-lg font-bold text-[var(--color-berry)]">{orderResult.trackingCode}</p>
                {orderResult.total != null && (
                  <p className="text-sm font-extrabold tabular-nums text-[var(--color-ink)]">
                    مبلغ قابل پرداخت: {formatToman(orderResult.total)}
                  </p>
                )}
              </div>
              {orderResult.fastTrack ? (
                <div className="rounded-xl border-2 border-[var(--color-berry)] bg-[var(--color-berry)]/5 p-3 space-y-3 text-xs text-right">
                  <p className="text-sm font-extrabold text-[var(--color-berry)] text-center">
                    آپلود تصویر فیش واریزی
                  </p>
                  <p className="text-[var(--color-ink-muted)] leading-relaxed text-center">
                    وضعیت سفارش: <strong className="text-[var(--color-ink)]">منتظر پرداخت</strong>
                  </p>
                  {(orderResult.paymentCardNumber || settings.paymentCardNumber) && (
                    <div className="rounded-lg bg-white dark:bg-[var(--color-surface)] border border-[var(--color-line)] p-3 space-y-2">
                      <p className="text-[10px] text-center text-[var(--color-ink-muted)]">شماره کارت</p>
                      <p className="font-mono font-bold text-base text-center tracking-wider" dir="ltr">
                        {orderResult.paymentCardNumber || settings.paymentCardNumber}
                      </p>
                      <button
                        type="button"
                        className="w-full py-2 rounded-lg border border-[var(--color-line)] text-[11px] font-bold cursor-pointer"
                        onClick={() => {
                          const num = orderResult.paymentCardNumber || settings.paymentCardNumber || '';
                          void navigator.clipboard?.writeText(num.replace(/\s/g, ''));
                        }}
                      >
                        کپی شماره کارت
                      </button>
                      {(orderResult.paymentCardHolder || settings.paymentCardHolder) && (
                        <p className="text-center text-[11px] text-[var(--color-ink-muted)]">
                          {orderResult.paymentCardHolder || settings.paymentCardHolder}
                          {(orderResult.paymentBankName || settings.paymentBankName)
                            ? ` · ${orderResult.paymentBankName || settings.paymentBankName}`
                            : ''}
                        </p>
                      )}
                    </div>
                  )}
                  <label className="block cursor-pointer rounded-xl bg-[var(--color-berry)] hover:bg-[var(--color-berry-hover)] text-white p-4 text-center shadow-md shadow-[var(--color-berry)]/30 transition-colors active:scale-[0.99]">
                    <span className="font-bold text-sm block">📷 انتخاب و ارسال تصویر فیش واریزی</span>
                    <span className="text-[10px] opacity-90 block mt-1">ضربه بزنید و عکس فیش را انتخاب کنید</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      disabled={receiptUploading}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file || !orderResult.id) return;
                        setReceiptUploading(true);
                        setReceiptMsg('');
                        try {
                          const reader = new FileReader();
                          const dataUrl = await new Promise<string>((resolve, reject) => {
                            reader.onload = () => resolve(String(reader.result || ''));
                            reader.onerror = () => reject(new Error('خواندن فایل ناموفق'));
                            reader.readAsDataURL(file);
                          });
                          const res = await fetch(`/api/orders/${encodeURIComponent(orderResult.id)}/receipt`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              phone: phone.trim(),
                              receiptDataUrl: dataUrl,
                              slot: 0,
                            }),
                          });
                          const data = await res.json();
                          if (!res.ok || data.error) throw new Error(data.error || 'آپلود ناموفق');
                          setReceiptMsg('فیش ثبت شد و در صف بررسی قرار گرفت.');
                          onClearCart();
                        } catch (err) {
                          setReceiptMsg(err instanceof Error ? err.message : 'خطا در آپلود');
                        } finally {
                          setReceiptUploading(false);
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>
                  {receiptMsg && receiptMsg.includes('ثبت') && (
                    <div className="rounded-xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 p-3.5 space-y-3 text-center">
                      <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300 leading-relaxed">
                        تصویر فیش واریزی با موفقیت ثبت شد و در صف بررسی ادمین قرار گرفت
                      </p>
                      <p className="text-[11px] text-emerald-800/80">وضعیت سفارش: در حال بررسی فیش</p>
                      <button
                        type="button"
                        onClick={() => {
                          onClearCart();
                          setOrderResult(null);
                          setStep('bag');
                          onClose();
                        }}
                        className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer"
                      >
                        تأیید و بستن
                      </button>
                    </div>
                  )}
                  {receiptMsg && !receiptMsg.includes('ثبت') && (
                    <p className="text-[11px] text-center text-red-600">{receiptMsg}</p>
                  )}
                  {receiptUploading && <p className="text-[11px] text-center text-[var(--color-ink-muted)]">در حال ارسال…</p>}
                </div>
              ) : (
                <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed text-center px-2">
                  درخواست در صف تأیید فروشگاه است. پس از تأیید، وضعیت «منتظر پرداخت» می‌شود و می‌توانید فیش را بارگذاری کنید.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="border-t border-[var(--color-line)] p-4 space-y-2">
          {step === 'bag' && resolvedItems.length > 0 && (
            <button
              type="button"
              onClick={() => setStep('details')}
              className="w-full min-h-[48px] rounded-xl bg-[var(--color-berry)] text-white text-sm font-bold"
            >
              ثبت درخواست
            </button>
          )}
          {step === 'details' && (
            <div className="flex gap-2">
              <button type="button" onClick={() => setStep('bag')} className="flex-1 h-12 rounded-xl border border-[var(--color-line)] text-sm font-semibold">
                بازگشت
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void submitOrder()}
                className="flex-[1.4] h-12 rounded-xl bg-[var(--color-berry)] text-white text-sm font-bold disabled:opacity-60"
              >
                {submitting ? '…' : 'تأیید و ثبت درخواست'}
              </button>
            </div>
          )}
          {step === 'done' && (
            <button type="button" onClick={handleClose} className="w-full h-12 rounded-xl bg-[var(--color-berry)] text-white text-sm font-bold">
              بستن
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default CartDrawer;

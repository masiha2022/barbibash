import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../api';
import type { CartItem, Order, Product, StoreSettings } from '../types';
import { formatToman, toPersianDigits } from '../utils/format';
import { StudioVessel } from './StudioVessel';
import { getActiveClubDiscountPercent, getSession } from '../utils/referral';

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
}: CartDrawerProps) {
  const [step, setStep] = useState<'bag' | 'whatsapp'>('bag');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [notes, setNotes] = useState('');

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; percent: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const s = getSession();
    if (s) {
      setCustomerName((n) => n || s.name || '');
      setPhone((p) => p || s.phone || '');
      setCity((x) => x || s.city || '');
      setAddress((x) => x || s.address || '');
      setPostalCode((x) => x || s.postalCode || '');
    }
  }, []);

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
  const remainingForFree = Math.max(0, freeThreshold - afterDiscount);
  const shippingFee =
    afterDiscount === 0 ? 0 : afterDiscount >= freeThreshold ? 0 : settings.shippingFee;
  const total = afterDiscount + shippingFee;
  const freeProgress =
    freeThreshold > 0 ? Math.min(100, Math.round((afterDiscount / freeThreshold) * 100)) : 100;

  const whatsappNumber = (settings.whatsappNumber || '989307167748').replace(/\D/g, '') || '989307167748';

  const whatsappMessage = useMemo(() => {
    // لحن محاوره‌ای + نام و تعداد محصول (درخواست مالک فروشگاه)
    const lines: string[] = ['سلام، اینارو می‌خوام سفارش بدم:', ''];
    resolvedItems.forEach((item) => {
      const variantText = item.variantLabel ? ` (${item.variantLabel})` : '';
      const q = item.quantity;
      const qtyFa =
        q === 1 ? 'یک عدد' : `${toPersianDigits(q)} عدد`;
      lines.push(`${qtyFa} ${item.product.name}${variantText}`);
    });
    lines.push('');
    lines.push(`قابل پرداخت: ${formatToman(total)}`);
    if (globalAmount > 0 && globalPercent > 0) {
      lines.push(`(تخفیف سراسری فروشگاه: ${globalPercent}٪)`);
    }
    if (couponAmount > 0 && appliedCoupon) {
      lines.push(`(کد تخفیف ${appliedCoupon.code}: ${couponPercent}٪)`);
    }
    if (clubAmount > 0 && clubPercent > 0) {
      lines.push(`(تخفیف باشگاه مشتریان: ${clubPercent}٪ — کد عضو: ${clubSession?.referralCode || '—'})`);
    }
    if (shippingFee === 0 && subtotal > 0) {
      lines.push('ارسال: رایگان');
    }
    lines.push('لطفاً شماره کارت بدید و با هزینه ارسال چقدر واریز کنم.');

    const details: string[] = [];
    if (customerName.trim()) details.push(`نام: ${customerName.trim()}`);
    if (phone.trim()) details.push(`موبایل: ${phone.trim()}`);
    if (city.trim()) details.push(`شهر: ${city.trim()}`);
    if (address.trim()) details.push(`آدرس: ${address.trim()}`);
    if (postalCode.trim()) details.push(`کد پستی: ${postalCode.trim()}`);
    if (notes.trim()) details.push(`توضیح: ${notes.trim()}`);
    if (details.length > 0) {
      lines.push('');
      lines.push(...details);
    }

    return lines.join('\n');
  }, [
    resolvedItems,
    subtotal,
    discountAmount,
    globalAmount,
    globalPercent,
    couponAmount,
    couponPercent,
    clubAmount,
    clubPercent,
    clubSession,
    appliedCoupon,
    shippingFee,
    total,
    customerName,
    phone,
    city,
    address,
    notes,
  ]);

  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappMessage)}`;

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
    onClose();
  };

  const handleCopyMessage = () => {
    navigator.clipboard?.writeText(whatsappMessage).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleWhatsappClick = () => {
    api.trackEvent('whatsapp', 'cart-order');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 animate-fade-in"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="سبد خرید"
    >
      <div
        className="w-full max-w-md h-full bg-[var(--color-surface)] shadow-2xl flex flex-col animate-slide-in-drawer"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--color-line)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-4 h-4 text-[var(--color-berry)]" />
            <h2 className="text-base font-bold text-[var(--color-ink)]">
              {step === 'bag'
                ? `سبد خرید (${toPersianDigits(resolvedItems.reduce((s, i) => s + i.quantity, 0))})`
                : 'ارسال سفارش در واتساپ'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="بستن سبد خرید"
            className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-[var(--color-surface-muted)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {resolvedItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16 gap-3">
              <ShoppingBag className="w-8 h-8 text-[var(--color-ink-subtle)]" />
              <p className="text-sm font-medium text-[var(--color-ink-muted)]">
                سبد خرید شما در حال حاضر خالی است
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="mt-2 px-5 py-2.5 rounded-lg border border-[var(--color-line)] text-xs font-semibold cursor-pointer"
              >
                مرور محصولات
              </button>
            </div>
          ) : step === 'whatsapp' ? (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setStep('bag')}
                className="text-xs font-medium text-[var(--color-berry)] hover:underline cursor-pointer"
              >
                بازگشت به اقلام سبد خرید
              </button>

              <p className="p-3.5 rounded-lg bg-[var(--color-surface-muted)] border border-[var(--color-line)] text-xs leading-relaxed text-[var(--color-ink-muted)]">
                فعلاً ثبت نهایی سفارش به‌صورت مستقیم از طریق <strong>ارسال متن سفارش در واتساپ</strong> انجام می‌شود. مشخصات زیر اختیاری است و برای کامل‌تر شدن پیام شما اضافه می‌گردد.
              </p>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--color-ink-muted)]">
                  نام و نام خانوادگی
                </label>
                <input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="مثلاً: سارا محمدی"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-muted)] text-[var(--color-ink)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--color-ink-muted)]">
                    شماره تماس
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="09123456789"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-muted)] text-[var(--color-ink)] text-left font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--color-ink-muted)]">
                    شهر
                  </label>
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="تهران"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-muted)] text-[var(--color-ink)]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--color-ink-muted)]">
                  نشانی پستی
                </label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="آدرس دقیق تحویل سفارش"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-muted)] text-[var(--color-ink)]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--color-ink-muted)]">
                  توضیحات تکمیلی
                </label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="سوال یا زمان مناسب هماهنگی..."
                  className="w-full px-3.5 py-2 text-xs rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-muted)] text-[var(--color-ink)]"
                />
              </div>

              {/* Formatted WhatsApp message preview */}
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    پیش‌نمایش متن سفارش
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyMessage}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-berry)] hover:underline cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'کپی شد' : 'کپی متن'}</span>
                  </button>
                </div>
                <pre className="p-3.5 rounded-lg bg-[var(--color-surface-muted)] border border-[var(--color-line)] text-[11px] leading-relaxed text-[var(--color-ink-muted)] whitespace-pre-wrap font-sans max-h-44 overflow-y-auto">
                  {whatsappMessage}
                </pre>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Temporary WhatsApp-only ordering notice */}
              <div className="p-3 rounded-lg bg-[var(--color-surface-muted)] border border-[var(--color-line)] text-xs leading-relaxed text-[var(--color-ink-muted)]">
                ثبت نهایی سفارش در حال حاضر فقط با ارسال توضیحات سفارش در <strong>واتساپ</strong> انجام می‌شود.
              </div>

              {/* Items */}
              <div className="divide-y divide-[var(--color-line)]">
                {resolvedItems.map((item) => (
                  <div
                    key={`${item.productId}-${item.variantId || 'base'}`}
                    className="py-4 flex gap-3.5"
                  >
                    <div className="w-20 h-16 rounded-lg overflow-hidden shrink-0 border border-[var(--color-line)] bg-white">
                      <StudioVessel
                        theme={item.product.vesselTheme}
                        imageUrl={item.product.imageUrl}
                        alt={item.product.name}
                        sku={item.product.sku}
                      />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-[var(--color-ink)] truncate">
                          {item.product.name}
                        </p>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.productId, item.variantId)}
                          aria-label="حذف از سبد"
                          className="text-[var(--color-ink-subtle)] hover:text-[var(--color-danger)] p-1 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center border border-[var(--color-line)] rounded-md bg-[var(--color-surface-muted)]">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQty(item.productId, item.variantId, item.quantity - 1)
                            }
                            aria-label="کاهش تعداد"
                            className="w-7 h-7 flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center text-xs font-semibold tabular-nums">
                            {toPersianDigits(item.quantity)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQty(
                                item.productId,
                                item.variantId,
                                Math.min(item.product.stock, item.quantity + 1)
                              )
                            }
                            aria-label="افزایش تعداد"
                            className="w-7 h-7 flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="text-sm font-semibold text-[var(--color-ink)] tabular-nums">
                          {formatToman(item.lineTotal)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Coupon code box */}
              <div className="p-3.5 rounded-lg bg-[var(--color-surface-muted)] border border-[var(--color-line)] space-y-2">
                <div className="flex items-center gap-1.5 text-xs text-[var(--color-ink-muted)]">
                  <Tag className="w-3.5 h-3.5" />
                  <span>
                    کد تخفیف (نمونه: <span className="font-mono">WELCOME5</span>)
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    dir="ltr"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="WELCOME5"
                    className="flex-1 px-3 py-1.5 text-xs font-mono rounded-md border border-[var(--color-line)] bg-[var(--color-surface)] text-left uppercase"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="px-3.5 py-1.5 rounded-md border border-[var(--color-berry)] text-[var(--color-berry)] text-xs font-semibold cursor-pointer"
                  >
                    اعمال
                  </button>
                </div>
                {couponMsg && (
                  <p
                    className={`text-[11px] ${
                      appliedCoupon ? 'text-[var(--color-berry)]' : 'text-[var(--color-danger)]'
                    }`}
                  >
                    {couponMsg}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sticky summary footer */}
        {resolvedItems.length > 0 && (
          <div className="px-6 py-5 border-t border-[var(--color-line)] bg-[var(--color-surface-muted)] space-y-3.5">
            {freeThreshold > 0 && (
              <div className="space-y-1.5 pb-1">
                <div className="flex items-center justify-between text-[11px] text-[var(--color-ink-muted)]">
                  <span>
                    {remainingForFree === 0
                      ? 'ارسال این سفارش برای شما رایگان است.'
                      : `${formatToman(remainingForFree)} تا ارسال رایگان`}
                  </span>
                  <span className="tabular-nums font-semibold text-[var(--color-berry)]">
                    {toPersianDigits(freeProgress)}٪
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[var(--color-line)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--color-berry)] transition-all duration-300"
                    style={{ width: `${freeProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5 text-xs sm:text-sm">
              <div className="flex justify-between text-[var(--color-ink-muted)]">
                <span>جمع کل اقلام</span>
                <span className="tabular-nums">{formatToman(subtotal)}</span>
              </div>
              {globalPercent > 0 && globalAmount > 0 && (
                <div className="flex justify-between text-xs text-emerald-700">
                  <span>تخفیف سراسری ({toPersianDigits(globalPercent)}٪)</span>
                  <span className="tabular-nums">− {formatToman(globalAmount)}</span>
                </div>
              )}
              {clubPercent > 0 && (
                <div className="flex justify-between text-xs text-[var(--color-berry)]">
                  <span>تخفیف باشگاه ({toPersianDigits(clubPercent)}٪)</span>
                  <span className="tabular-nums">− {formatToman(clubAmount)}</span>
                </div>
              )}
              {couponAmount > 0 && (
                <div className="flex justify-between text-[var(--color-berry)] font-medium">
                  <span>تخفیف ({appliedCoupon?.code})</span>
                  <span className="tabular-nums">− {formatToman(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[var(--color-ink-muted)]">
                <span>هزینه ارسال</span>
                <span className="tabular-nums">
                  {shippingFee === 0 ? 'رایگان' : formatToman(shippingFee)}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold text-[var(--color-ink)] pt-2 border-t border-[var(--color-line)]">
                <span>مبلغ قابل پرداخت</span>
                <span className="tabular-nums">{formatToman(total)}</span>
              </div>
            </div>

            {step === 'bag' ? (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setStep('whatsapp')}
                  className="w-full py-3 rounded-lg bg-[var(--color-berry)] hover:bg-[var(--color-berry-hover)] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>تکمیل توضیحات و ثبت در واتساپ</span>
                </button>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => {
                    api.trackEvent('whatsapp', 'checkout');
                    try {
                      const gtag = (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag;
                      gtag?.('event', 'generate_lead', { method: 'whatsapp', value: total });
                    } catch { /* ignore */ }
                    handleWhatsappClick();
                  }}
                  className="w-full py-2.5 rounded-lg border border-[var(--color-line)] hover:border-[var(--color-berry)] text-xs font-semibold text-[var(--color-ink)] dark:text-[var(--color-ink)] inline-flex items-center justify-center transition-colors"
                >
                  ارسال سریع فقط لیست اقلام در واتساپ
                </a>
              </div>
            ) : (
              <div className="space-y-2">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => {
                    api.trackEvent('whatsapp', 'checkout');
                    handleWhatsappClick();
                  }}
                  className="w-full min-h-[48px] py-3 rounded-xl bg-[var(--color-berry)] hover:bg-[var(--color-berry-hover)] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors shadow-md shadow-[var(--color-berry)]/25"
                >
                  <MessageCircle className="w-5 h-5" aria-hidden />
                  <span>ثبت سفارش در واتساپ</span>
                </a>
                <p className="text-[10px] text-center text-[var(--color-ink-subtle)] leading-relaxed">
                  بدون پرداخت آنلاین · هماهنگی قیمت نهایی و ارسال با پشتیبانی · ضمانت اصالت
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleCopyMessage}
                    className="py-2 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink)] dark:text-[var(--color-ink-muted)] hover:border-[var(--color-berry)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'کپی شد' : 'کپی متن'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClearCart();
                      setAppliedCoupon(null);
                      setCouponInput('');
                      setStep('bag');
                    }}
                    className="py-2 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-danger)] cursor-pointer"
                  >
                    خالی کردن سبد
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
